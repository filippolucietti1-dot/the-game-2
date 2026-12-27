// ==========================================
// EXTRA/ONLINE.JS - Modalità Online: scelta del personaggio e stanze con codice
// Ogni giocatore scrive la sua posizione nella stanza (Firebase REST) e ascolta
// quella degli altri in diretta (EventSource). La Storia e il suo salvataggio
// non vengono mai toccati.
// ==========================================
(function () {
  if (typeof state === "undefined" || typeof g === "undefined" || !window.EXTRA) return;

  // ----------------------------------------
  // 1. CONFIGURAZIONE
  // ----------------------------------------
  // Database della versione 2 (mai quello della versione 1). Le sue regole sono in firebase_rules.json.
  // Se è vuoto le stanze restano spente e si può solo girare da soli.
  const DB_URL = "https://the-game-2-1f77b-default-rtdb.europe-west1.firebasedatabase.app/".replace(/\/+$/, "");

  const HEARTBEAT_MS = 8000;   // "ci sono ancora", anche da fermi
  const GONE_MS = 26000;       // senza notizie per questo tempo = uscito
  const REQUEST_TIMEOUT_MS = 9000;
  const WALK_SPEED = 5.0;      // stesse velocità di game.js
  const RUN_SPEED = 8.5;
  const MAX_CATCHUP_TILES = 8; // se resta più indietro di così, lo riposiziona

  const CAST = [
    { ...NICK_PROFILE, id: "nick", name: "Nick" },
    ...["pippo", "crose", "albi", "face", "ema", "cri"].map((id) => FRIENDS_DB[id])
  ];
  const DIRS = ["up", "down", "left", "right"];
  const sessionId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // Mondo online: storia già finita, quindi zone aperte e nessun amico da cercare
  const WORLD_FLAGS = {
    intro_seen: true,
    pippo_spawned: true,
    boss_defeated: true,
    party_diego_done: true,
    party_parchetto_done: true,
    party_night_done: true
  };

  let active = false;        // siamo nella modalità online
  let character = "nick";
  let room = null;           // codice della stanza, null = da soli
  let connected = false;
  let stream = null;
  let retryTimer = null;
  let heartbeatTimer = null;
  let lastSignature = "";
  let sending = false;
  let sendAgain = false;
  let lastTick = 0;
  const others = {};         // id personaggio -> giocatore remoto

  function castOf(id) {
    return CAST.find((c) => c.id === id) || CAST[0];
  }

  function toast(text, icon = "🌐", tone = "cyan") {
    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") UI_PLUS.toast(text, { icon, tone, duration: 2200 });
  }

  // ----------------------------------------
  // 2. DATABASE (REST)
  // ----------------------------------------
  function isConfigured() {
    return Boolean(DB_URL);
  }

  function playersUrl(code, id = "") {
    return `${DB_URL}/stanze/${code}/giocatori${id ? `/${id}` : ""}.json`;
  }

  async function request(url, opts = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { cache: "no-store", signal: ctrl.signal, ...opts });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function isFresh(entry) {
    return Boolean(entry && typeof entry.t === "number" && Math.abs(Date.now() - entry.t) < GONE_MS);
  }

  // Personaggi già occupati da qualcun altro in una stanza
  async function fetchTaken(code) {
    const data = (await request(playersUrl(code))) || {};
    return CAST.map((c) => c.id).filter((id) => isFresh(data[id]) && data[id].s !== sessionId);
  }

  async function findFreeCode() {
    for (let i = 0; i < 8; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      if ((await fetchTaken(code)).length === 0) return code;
    }
    throw new Error("nessuna stanza libera");
  }

  // ----------------------------------------
  // 3. INVIO DELLA MIA POSIZIONE
  // ----------------------------------------
  function myPosition() {
    return {
      m: state.mapId,
      x: player.isMoving ? player.targetX : state.x,
      y: player.isMoving ? player.targetY : state.y,
      d: state.dir,
      v: player.isMoving && inputDown.b ? 1 : 0
    };
  }

  // Una richiesta alla volta: se intanto mi sono mosso, parte subito quella nuova
  async function sendPosition() {
    if (!room) return;
    if (sending) {
      sendAgain = true;
      return;
    }
    sending = true;
    try {
      const body = JSON.stringify({ s: sessionId, ...myPosition(), t: { ".sv": "timestamp" } });
      await request(playersUrl(room, character), { method: "PUT", body });
    } catch (err) {
      console.warn("[ONLINE] Posizione non inviata:", err);
    } finally {
      sending = false;
      if (sendAgain) {
        sendAgain = false;
        sendPosition();
      }
    }
  }

  function removeMe(id = character) {
    if (!room) return;
    try {
      fetch(playersUrl(room, id), { method: "DELETE", keepalive: true }).catch(() => {});
    } catch (e) {}
  }

  // ----------------------------------------
  // 4. ASCOLTO DEGLI ALTRI
  // ----------------------------------------
  function isValidEntry(p) {
    return Boolean(
      p && typeof p === "object" && typeof p.s === "string" && MAPS[p.m] &&
      Number.isInteger(p.x) && Number.isInteger(p.y) && DIRS.includes(p.d)
    );
  }

  function removeOther(id, announce = true) {
    if (!others[id]) return;
    delete others[id];
    if (announce) toast(`${castOf(id).name} è uscito dalla stanza`, "👋", "gold");
  }

  function placeAt(o, p) {
    o.m = p.m;
    o.x = p.x;
    o.y = p.y;
    o.px = p.x * TILE_SIZE;
    o.py = p.y * TILE_SIZE;
    o.dir = p.d;
    o.queue = [];
    o.moving = false;
    o.progress = 0;
  }

  // Aggiunge le caselle tra l'ultima conosciuta e quella nuova (mai in diagonale)
  function queuePath(o, p) {
    const last = o.queue[o.queue.length - 1] || o;
    let { x, y } = last;
    const distance = Math.abs(p.x - x) + Math.abs(p.y - y);
    if (distance + o.queue.length > MAX_CATCHUP_TILES) {
      placeAt(o, p);
      return;
    }
    // L'ultimo passo segue la direzione in cui guarda
    const horizontalLast = p.d === "left" || p.d === "right";
    const stepX = () => {
      while (x !== p.x) {
        const d = p.x > x ? "right" : "left";
        x += d === "right" ? 1 : -1;
        o.queue.push({ x, y, dir: d, run: Boolean(p.v) });
      }
    };
    const stepY = () => {
      while (y !== p.y) {
        const d = p.y > y ? "down" : "up";
        y += d === "down" ? 1 : -1;
        o.queue.push({ x, y, dir: d, run: Boolean(p.v) });
      }
    };
    if (horizontalLast) { stepY(); stepX(); } else { stepX(); stepY(); }
    o.finalDir = p.d;
    if (o.queue.length === 0) o.dir = p.d;
  }

  function applyEntry(id, p) {
    if (id === character) {
      // Un altro telefono ha preso il mio personaggio nello stesso istante
      if (isValidEntry(p) && p.s !== sessionId) lostCharacter();
      return;
    }
    // Resto del mio personaggio precedente, sta per essere cancellato
    if (p && p.s === sessionId) return;
    if (!castOf(id) || castOf(id).id !== id) return;
    if (!isValidEntry(p)) {
      removeOther(id);
      return;
    }
    let o = others[id];
    if (!o) {
      o = others[id] = { id, step: 0, finalDir: p.d };
      placeAt(o, p);
      toast(`${castOf(id).name} è nella stanza!`, "🌐", "green");
    } else if (o.s !== p.s || o.m !== p.m) {
      placeAt(o, p);
    } else {
      queuePath(o, p);
    }
    o.s = p.s;
    o.seenAt = performance.now();
  }

  function onStreamData(e) {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch (err) {
      return;
    }
    if (!msg || typeof msg.path !== "string") return;
    connected = true;
    if (msg.path === "/") {
      // Fotografia iniziale della stanza: chi non si fa vivo da un po' non conta
      const all = msg.data || {};
      CAST.forEach((c) => {
        if (c.id === character) return;
        if (isFresh(all[c.id])) applyEntry(c.id, all[c.id]);
        else removeOther(c.id);
      });
      return;
    }
    const parts = msg.path.split("/").filter(Boolean);
    if (parts.length === 1) applyEntry(parts[0], msg.data);
  }

  function closeStream() {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    if (stream) stream.close();
    stream = null;
    connected = false;
  }

  function openStream() {
    closeStream();
    if (!room) return;
    const es = new EventSource(playersUrl(room));
    stream = es;
    es.addEventListener("put", onStreamData);
    es.addEventListener("patch", onStreamData);
    es.onopen = () => {
      if (stream === es) connected = true;
    };
    es.onerror = () => {
      if (stream !== es) return;
      connected = false;
      // Se il browser ha rinunciato, riproviamo noi
      if (es.readyState === EventSource.CLOSED) retryTimer = setTimeout(openStream, 2500);
    };
  }

  function openRoom(code) {
    room = code;
    lastSignature = "";
    openStream();
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(sendPosition, HEARTBEAT_MS);
    sendPosition();
  }

  function lostCharacter() {
    const code = room;
    closeRoom();
    openPanel("room", { message: `${castOf(character).name} è già in uso nella stanza ${code}.` });
  }

  // Telefono riacceso: se intanto qualcuno ha preso il mio personaggio, non glielo porto via
  async function resumeRoom() {
    const code = room;
    try {
      const busyIds = await fetchTaken(code);
      if (room !== code) return;
      if (busyIds.includes(character)) {
        lostCharacter();
        return;
      }
    } catch (e) {}
    if (room === code) openRoom(code);
  }

  function closeRoom() {
    closeStream();
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    room = null;
    Object.keys(others).forEach((id) => delete others[id]);
  }

  // ----------------------------------------
  // 5. MOVIMENTO DEGLI ALTRI SULLO SCHERMO
  // ----------------------------------------
  function moveOther(o, dt) {
    if (o.queue.length === 0) return;
    // Se è rimasto indietro accelera un po', così il ritardo non si accumula
    const catchUp = 1 + Math.max(0, o.queue.length - 2) * 0.4;
    let left = dt;
    while (left > 0 && o.queue.length > 0) {
      const next = o.queue[0];
      const speed = (next.run ? RUN_SPEED : WALK_SPEED) * catchUp;
      if (!o.moving) {
        o.moving = true;
        o.progress = 0;
        o.step = 1 - o.step;
        o.dir = next.dir;
      }
      const need = (1 - o.progress) / speed;
      if (left >= need) {
        left -= need;
        o.x = next.x;
        o.y = next.y;
        o.queue.shift();
        o.moving = false;
        o.progress = 0;
      } else {
        o.progress += left * speed;
        left = 0;
      }
    }
    const next = o.moving ? o.queue[0] : o;
    o.px = (o.x + (next.x - o.x) * o.progress) * TILE_SIZE;
    o.py = (o.y + (next.y - o.y) * o.progress) * TILE_SIZE;
    if (o.queue.length === 0) o.dir = o.finalDir;
  }

  function tick(ts) {
    const dt = Math.min((ts - lastTick) / 1000 || 0, 0.1);
    lastTick = ts;
    if (room) {
      const p = myPosition();
      const signature = `${p.m}|${p.x}|${p.y}|${p.d}`;
      if (signature !== lastSignature) {
        lastSignature = signature;
        sendPosition();
      }
      Object.values(others).forEach((o) => {
        moveOther(o, dt);
        if (performance.now() - o.seenAt > GONE_MS) removeOther(o.id);
      });
    }
    if (active) requestAnimationFrame(tick);
  }

  // Letti da game.js mentre disegna la mappa
  function getActors(mapId) {
    return Object.values(others).filter((o) => o.m === mapId).map((o) => ({
      id: o.id,
      kind: "human",
      px: o.px,
      py: o.py,
      dir: o.dir,
      shirtColor: castOf(o.id).shirtColor,
      hairColor: castOf(o.id).hairColor,
      hairStyle: castOf(o.id).hairStyle,
      isMoving: o.moving,
      step: o.step,
      progress: o.progress
    }));
  }

  function drawNames(c, mapId, camX, camY) {
    c.save();
    c.font = "bold 9px monospace";
    c.textAlign = "center";
    Object.values(others).forEach((o) => {
      if (o.m !== mapId) return;
      const name = castOf(o.id).name.toUpperCase();
      const w = Math.ceil(c.measureText(name).width) + 8;
      const x = Math.round(o.px - camX + TILE_SIZE / 2);
      const y = Math.round(o.py - camY - 17);
      c.fillStyle = "rgba(18, 18, 30, 0.82)";
      c.fillRect(x - Math.round(w / 2), y, w, 12);
      c.fillStyle = castOf(o.id).shirtColor;
      c.fillRect(x - Math.round(w / 2), y + 11, w, 1);
      c.fillStyle = "#fdfcf8";
      c.fillText(name, x, y + 9);
    });
    c.restore();
  }

  // ----------------------------------------
  // 6. INGRESSO E USCITA DALLA MODALITÀ ONLINE
  // ----------------------------------------
  function enterWorld() {
    if (active) return;
    active = true;
    state = {
      ...cloneDefaultState(),
      party: Object.keys(FRIENDS_DB),
      flags: { ...WORLD_FLAGS }
    };
    sanitizeSavedPosition();
    document.body.classList.add("online-mode");
    requestAnimationFrame(tick);
  }

  // Ricaricare la pagina riporta al titolo con la Storia esattamente com'era
  function leaveOnline() {
    removeMe();
    closeRoom();
    setTimeout(() => location.reload(), 120);
  }

  function changeCharacter(id) {
    if (id === character) return;
    const old = character;
    character = id;
    lastSignature = "";
    // Cancella il vecchio solo quando nessun invio è più in viaggio
    const dropOld = () => {
      if (sending) setTimeout(dropOld, 60);
      else removeMe(old);
    };
    dropOld();
  }

  window.addEventListener("pagehide", () => removeMe());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && room) resumeRoom();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && room) resumeRoom();
  });

  // In online non si salva, gli amici non seguono e parla il personaggio scelto
  const origSaveGame = window.saveGame;
  window.saveGame = function () {
    if (!active) origSaveGame();
  };

  const origFollowers = window.getFollowerRenderList;
  window.getFollowerRenderList = function () {
    return active ? [] : origFollowers();
  };

  const asMe = (speaker) =>
    active && String(speaker).trim().toLowerCase() === "nick" ? castOf(character).name.toUpperCase() : speaker;
  const origSay = g.say;
  g.say = function (speaker, ...rest) {
    return origSay.call(g, asMe(speaker), ...rest);
  };
  const origAsk = g.ask;
  g.ask = function (speaker, ...rest) {
    return origAsk.call(g, asMe(speaker), ...rest);
  };

  const origHud = window.drawHudBanner;
  window.drawHudBanner = function (map) {
    if (!active) {
      origHud(map);
      return;
    }
    const status = !room ? "DA SOLO" : connected ? `STANZA ${room} • ${1 + Object.keys(others).length}/7` : "RICONNESSIONE...";
    const label = `${map.name} • ${status}`;
    ctx.font = "bold 11px monospace";
    const w = Math.ceil(ctx.measureText(label).width) + 16;
    const color = room && !connected ? "#ef476f" : "#4cc9f0";
    ctx.fillStyle = "rgba(18, 18, 30, 0.78)";
    ctx.fillRect(8, 8, w, 22);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, w, 22);
    ctx.fillStyle = color;
    ctx.fillText(label, 16, 23);
  };

  // ----------------------------------------
  // 7. MENU DI PAUSA IN ONLINE
  // ----------------------------------------
  const menuTitle = document.querySelector("#menu-overlay h2");
  const menuActions = document.getElementById("menu-actions-main");
  const menuBoxTitles = document.querySelectorAll("#menu-overlay .menu-box h3");

  function addMenuButton(text, cls, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pixel-btn online-only ${cls}`;
    btn.textContent = text;
    btn.addEventListener("click", onClick);
    menuActions.appendChild(btn);
  }

  if (menuActions) {
    addMenuButton("CAMBIA PERSONAGGIO", "blue", () => {
      toggleMenu(false);
      openPanel("character");
    });
    addMenuButton("ESCI", "danger", leaveOnline);
  }

  const origToggleMenu = window.toggleMenu;
  window.toggleMenu = function (force) {
    origToggleMenu(force);
    if (!active || !menuOpen) return;
    if (menuTitle) menuTitle.textContent = room ? `STANZA ${room}` : "ONLINE • DA SOLO";
    if (menuBoxTitles[0]) menuBoxTitles[0].firstChild.textContent = "NELLA STANZA (";
    if (menuBoxTitles[1]) menuBoxTitles[1].textContent = "INFO";
    const ids = [character, ...Object.keys(others)];
    partyCountSpan.textContent = String(ids.length);
    menuParty.innerHTML = "";
    ids.forEach((id) => {
      const li = document.createElement("li");
      const o = others[id];
      li.textContent = o ? `${castOf(id).name} • ${MAPS[o.m].name}` : `${castOf(id).name} (tu)`;
      menuParty.appendChild(li);
    });
    menuInventory.innerHTML = room
      ? `<li>Codice da dare agli amici: <strong>${room}</strong></li><li>La Storia resta salvata a parte.</li>`
      : "<li>La Storia resta salvata a parte.</li>";
  };

  // ----------------------------------------
  // 8. PANNELLO: PERSONAGGIO -> STANZA -> CODICE
  // ----------------------------------------
  const bezel = document.querySelector(".screen-bezel");
  let panel = null;
  let panelLoop = 0;
  let screen = "character";   // "character" | "room" | "code"
  let picked = "nick";
  let taken = [];
  let typedCode = "";
  let pendingCode = "";       // stanza scelta, ma il personaggio era occupato
  let message = "";
  let busy = false;
  let hooks = { onStart: null, onCancel: null };

  function button(text, cls, onClick, disabled = false) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pixel-btn ${cls}`;
    btn.textContent = text;
    btn.disabled = disabled || busy;
    btn.addEventListener("click", () => {
      initAudio();
      playBeep(620, 0.05);
      onClick();
    });
    return btn;
  }

  function row(cls, ...children) {
    const el = document.createElement("div");
    el.className = cls;
    children.forEach((c) => el.appendChild(c));
    return el;
  }

  function title(text) {
    const h = document.createElement("h2");
    h.textContent = text;
    return h;
  }

  function buildCharacterScreen() {
    const cards = CAST.map((c) => {
      const isTaken = taken.includes(c.id) || Boolean(active && others[c.id]);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "online-card" + (c.id === picked ? " picked" : "");
      card.dataset.id = c.id;
      card.disabled = isTaken || busy;
      const cv = document.createElement("canvas");
      cv.width = 40;
      cv.height = 44;
      card.appendChild(cv);
      card.appendChild(document.createTextNode(isTaken ? "OCCUPATO" : c.name.toUpperCase()));
      card.addEventListener("click", () => {
        initAudio();
        playBeep(560, 0.04);
        // Secondo tocco sullo stesso personaggio = conferma
        if (picked === c.id) confirmCharacter();
        else {
          picked = c.id;
          panel.querySelectorAll(".online-card").forEach((el) => el.classList.toggle("picked", el === card));
        }
      });
      return card;
    });
    return [
      title("SCEGLI CHI SEI"),
      row("online-cards", ...cards),
      row("menu-actions", button("INDIETRO", "blue", goBack), button("CONFERMA", "", confirmCharacter))
    ];
  }

  function buildRoomScreen() {
    const buttons = isConfigured()
      ? [button("CREA STANZA", "", createRoom), button("ENTRA CON CODICE", "", () => show("code"))]
      : [button("GIRA DA SOLO", "", () => startPlaying(null))];
    if (!isConfigured() && !message) message = "Le stanze non sono ancora accese: intanto puoi girare da solo.";
    return [
      title(`${castOf(picked).name.toUpperCase()}, DOVE VAI?`),
      row("online-choices", ...buttons),
      row("menu-actions", button("INDIETRO", "blue", goBack))
    ];
  }

  function buildCodeScreen() {
    const display = document.createElement("div");
    display.className = "online-code";
    display.textContent = typedCode.padEnd(4, "_").split("").join(" ");
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((n) => button(n, "key", () => typeDigit(n)));
    return [
      title("CODICE DELLA STANZA"),
      display,
      row("online-keys", ...keys),
      row(
        "menu-actions",
        button("INDIETRO", "blue", goBack),
        button("CANCELLA", "danger", eraseDigit, typedCode.length === 0),
        button("ENTRA", "", () => joinRoom(typedCode), typedCode.length !== 4)
      )
    ];
  }

  function renderPanel() {
    if (!panel) return;
    const focused = document.activeElement && panel.contains(document.activeElement)
      ? document.activeElement.textContent
      : "";
    panel.innerHTML = "";
    const build = { character: buildCharacterScreen, room: buildRoomScreen, code: buildCodeScreen }[screen];
    build().forEach((el) => panel.appendChild(el));
    const note = document.createElement("p");
    note.className = "online-note";
    note.textContent = busy ? "Un attimo..." : message;
    panel.insertBefore(note, panel.lastChild);
    const all = getButtons();
    const target = all.find((b) => focused && b.textContent === focused) ||
      (screen === "character" && all.find((b) => b.dataset.id === picked)) || all[0];
    if (target) target.focus({ preventScroll: true });
  }

  function show(next, note = "") {
    screen = next;
    message = note;
    renderPanel();
  }

  function goBack() {
    if (busy) return;
    if (screen === "code") {
      show("room");
    } else if (screen === "room") {
      if (active) leaveOnline();
      else show("character");
    } else if (pendingCode) {
      pendingCode = "";
      taken = [];
      show("room");
    } else if (active) {
      closePanel();
    } else {
      closePanel();
      if (hooks.onCancel) hooks.onCancel();
    }
  }

  function confirmCharacter() {
    if (busy || taken.includes(picked) || others[picked]) return;
    if (active && room) {
      changeCharacter(picked);
      closePanel();
    } else if (active && !pendingCode) {
      character = picked;
      closePanel();
    } else if (pendingCode) {
      joinRoom(pendingCode);
    } else {
      show("room");
    }
  }

  function typeDigit(n) {
    if (busy || typedCode.length >= 4) return;
    typedCode += n;
    renderPanel();
  }

  function eraseDigit() {
    if (busy) return;
    typedCode = typedCode.slice(0, -1);
    renderPanel();
  }

  async function runBusy(work) {
    if (busy) return;
    busy = true;
    message = "";
    renderPanel();
    try {
      await work();
      busy = false;
    } catch (err) {
      console.warn("[ONLINE]", err);
      busy = false;
      message = "Non riesco a collegarmi. Controlla internet e riprova.";
      renderPanel();
    }
  }

  function createRoom() {
    runBusy(async () => {
      const code = await findFreeCode();
      startPlaying(code);
      toast(`Stanza ${code} creata: dai il codice agli amici!`, "🌐", "gold");
    });
  }

  function joinRoom(code) {
    if (!/^[0-9]{4}$/.test(code)) return;
    runBusy(async () => {
      taken = await fetchTaken(code);
      if (taken.length === 0) {
        pendingCode = "";
        busy = false;
        show("code", `Nella stanza ${code} non c'è nessuno. Controlla il codice.`);
      } else if (taken.length >= CAST.length) {
        pendingCode = "";
        busy = false;
        show("code", `La stanza ${code} è piena.`);
      } else if (taken.includes(picked)) {
        pendingCode = code;
        const name = castOf(picked).name;
        picked = CAST.find((c) => !taken.includes(c.id)).id;
        busy = false;
        show("character", `${name} è già preso nella stanza ${code}: scegline un altro.`);
      } else {
        startPlaying(code);
      }
    });
  }

  function startPlaying(code) {
    character = picked;
    pendingCode = "";
    taken = [];
    typedCode = "";
    enterWorld();
    closePanel();
    if (hooks.onStart) hooks.onStart();
    hooks = { onStart: null, onCancel: null };
    if (code) openRoom(code);
  }

  function animateCards(ts) {
    if (!panel) return;
    panel.querySelectorAll(".online-card").forEach((card) => {
      const c = card.querySelector("canvas").getContext("2d");
      const prof = castOf(card.dataset.id);
      const walking = card.dataset.id === picked;
      c.clearRect(0, 0, 40, 44);
      drawCharacter(
        4, 9, "down", prof.shirtColor, prof.hairColor,
        walking, Math.floor(ts / 260) % 2, prof.hairStyle, prof.id, (ts % 260) / 260, c
      );
    });
    panelLoop = requestAnimationFrame(animateCards);
  }

  function openPanel(first = "character", opts = {}) {
    if (!bezel) return;
    if (opts.onStart || opts.onCancel) hooks = { onStart: opts.onStart, onCancel: opts.onCancel };
    if (active) gameStarted = false;
    picked = character;
    busy = false;
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "onlinePanel";
      panel.className = "screen-overlay online-panel";
      bezel.appendChild(panel);
      panelLoop = requestAnimationFrame(animateCards);
    }
    show(first, opts.message || "");
  }

  function closePanel() {
    if (!panel) return;
    cancelAnimationFrame(panelLoop);
    panel.remove();
    panel = null;
    if (active) gameStarted = true;
  }

  // ----------------------------------------
  // 9. COMANDI DEL PANNELLO (TASTIERA, TASTI TOUCH, CONTROLLER)
  // ----------------------------------------
  function getButtons() {
    return Array.from(panel.querySelectorAll("button")).filter((b) => !b.disabled);
  }

  // Sposta la selezione sul bottone più vicino nella direzione premuta
  function moveFocus(dir) {
    const all = getButtons();
    if (all.length === 0) return;
    const cur = all.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) {
      all[0].focus();
      return;
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    let best = null;
    let bestScore = Infinity;
    all.forEach((b) => {
      if (b === cur) return;
      const r = b.getBoundingClientRect();
      const dx = r.left + r.width / 2 - ax;
      const dy = r.top + r.height / 2 - ay;
      const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
      const across = dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx);
      if (along < 6) return;
      const score = along + across * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    });
    if (!best) return;
    best.focus();
    playBeep(500, 0.03);
    if (best.dataset.id) {
      picked = best.dataset.id;
      panel.querySelectorAll(".online-card").forEach((el) => el.classList.toggle("picked", el === best));
    }
  }

  function handleAction(action) {
    if (!panel) return;
    if (DIRS.includes(action)) moveFocus(action);
    else if (action === "a") {
      const cur = document.activeElement;
      if (cur && panel.contains(cur) && !cur.disabled) cur.click();
    } else if (action === "b" || action === "menu") goBack();
  }

  window.addEventListener("keydown", (e) => {
    if (!panel) return;
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    const action = keyMap[e.code];
    if (!digit && !action && e.code !== "Backspace") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (screen === "code" && digit) typeDigit(digit[1]);
    else if (screen === "code" && e.code === "Backspace") eraseDigit();
    else if (action) handleAction(action);
  }, true);

  document.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      if (!panel) return;
      const action = btn.dataset.action;
      if (DIRS.includes(action) && e.pointerType === "touch" && window.__dpadSwipeEnabled) return;
      handleAction(action);
    });
  });
  window.addEventListener("dpad-dir", (e) => {
    if (panel && DIRS.includes(e.detail)) handleAction(e.detail);
  });

  window.ONLINE = {
    openPanel,
    isActive: () => active,
    getCharacter: () => (active ? character : "nick"),
    getActors,
    drawNames
  };
})();
