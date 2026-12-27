// ==========================================
// EXTRA/MINIGAME_POKER.JS - Texas Hold'em nel Colosseo (Cancello II)
// Da soli contro il computer, oppure con gli amici della stanza online.
// Online un solo telefono fa da mazziere: mescola, dà le carte e controlla le mosse.
// Le carte coperte viaggiano cifrate, ognuno può aprire solo le sue. Se il mazziere
// sparisce, un altro telefono prende il suo posto e la mano in corso si annulla.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.POKER || !window.POKER_ART) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const ART = POKER_ART;
  const { W, H, GOLD } = ART;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const TURN_MS = 30000;        // tempo per decidere, solo online
  const LATE_MS = 2500;         // tolleranza per la rete prima di giocare al posto di chi è in ritardo
  const SEAT_BEAT_MS = 5000;    // "sono ancora al tavolo"
  const SEAT_GONE_MS = 15000;   // senza notizie per questo tempo gioca il computer al suo posto
  const INTRO_MS = 2700;        // sipario di inizio partita, prima di dare le carte
  const OLD_TABLE_MS = 10 * 60 * 1000; // una partita ferma da più tempo non si riprende

  const canvas = document.createElement("canvas");
  canvas.id = "pokerCanvas";
  canvas.width = W * ART.SCALE;
  canvas.height = H * ART.SCALE;
  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    display: "none",
    zIndex: "18",
    touchAction: "none"
  });
  bezel.appendChild(canvas);
  const c = canvas.getContext("2d");
  c.scale(ART.SCALE, ART.SCALE);

  let active = false;
  let rafId = null;
  let me = "nick";
  let view = null;              // quello che si vede al tavolo, uguale per tutti
  let mine = { hand: 0, cards: [] }; // le mie due carte
  let host = null;              // pieno solo sul telefono che fa da mazziere
  let net = null;               // pieno solo online
  let notice = "";              // messaggio a tutto schermo (attesa, errore)
  let overlay = "";             // "" | "help" | "quit"
  let raising = false;          // pannello del rilancio aperto
  let raiseTo = 0;
  let sentTurn = "";            // turno per cui ho già scelto
  let turnSeen = { id: "", at: 0 };
  let focusId = "";
  let held = null;              // tasto + o - tenuto premuto
  let fx = newFx();

  function newFx() {
    return {
      dealAt: -9999, flips: [], chips: [], resultAt: 0, winAt: 0, banner: "", bannerAt: -9999, tickAt: 0,
      introAt: -9999, endAt: 0, bits: [], lastT: 0
    };
  }

  const now = () => performance.now();
  const nameOf = (id) => (FRIENDS_DB[id] || NICK_PROFILE).name;
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());

  function beep(freq, dur, type = "square", vol = 0.05) {
    if (typeof playBeep === "function") playBeep(freq, dur, type, vol);
  }

  function tune(notes, gap = 90, type = "square") {
    notes.forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.1, type); }, i * gap));
  }

  // ----------------------------------------
  // 2. MAZZIERE: fa andare avanti la partita
  // ----------------------------------------
  function newHost(old, bots) {
    const h = {
      phase: "lobby",           // "lobby" | "play" | "end"
      stake: POKER.START_STACK, // fiches a testa, le sceglie il mazziere prima di iniziare
      game: null,
      secret: null,
      bots,
      wins: {},
      auto: {},                 // chi non risponde: gioca il computer finché non torna
      misses: {},
      enc: {},
      encFor: {},
      turnNo: 0,
      controller: "",
      timer: null,
      epoch: 1,
      n: 0
    };
    if (old) {
      // Prendo il posto di un mazziere sparito
      h.phase = old.f;
      h.game = old.game;
      h.bots = old.bots;
      h.stake = old.stake || POKER.START_STACK;
      h.wins = old.wins || {};
      if (h.game) POKER.voidHand(h.game);
    }
    return h;
  }

  function humans() {
    if (!net) return [me];
    return IDS.filter((id) => id === me || isSeatAlive(id));
  }

  // Chi può fare il computer: nella Storia solo gli amici già trovati
  function botPool() {
    const busy = humans();
    const free = IDS.filter((id) => !busy.includes(id) && (isOnline() || state.party.includes(id)));
    const inRoom = net ? ONLINE.getOthers() : [];
    return [...free.filter((id) => !inRoom.includes(id)), ...free.filter((id) => inRoom.includes(id))];
  }

  function lobbyBots() {
    return botPool().slice(0, host.bots);
  }

  const isCpu = (id) => !humans().includes(id) || Boolean(host.auto[id]);

  function makeView() {
    const v = {
      f: host.phase,
      host: me,
      bots: host.bots,
      stake: host.stake,
      wins: host.wins,
      seats: humans(),
      cpu: host.game && host.phase !== "lobby" ? host.game.players.map((p) => p.id).filter(isCpu) : lobbyBots()
    };
    if (host.phase !== "lobby" && host.game) {
      v.game = host.game;
      v.limit = net ? TURN_MS : 0;
      v.turnId = `${host.epoch}.${host.game.hand}.${host.turnNo}`;
      if (host.secret && host.game.reveal) {
        v.shown = {};
        // Anche chi è appena finito fuori: si deve vedere con cosa ha perso
        host.game.players.filter((p) => !p.folded).forEach((p) => { v.shown[p.id] = host.secret.holes[p.id]; });
      }
      if (net) {
        v.key = net.myKey;
        v.enc = host.enc;
      }
    }
    return JSON.parse(JSON.stringify(v));
  }

  function publish() {
    if (!host) return;
    if (host.secret && host.secret.holes[me]) mine = { hand: host.game.hand, cards: host.secret.holes[me] };
    receive(makeView());
    if (net) sendTable();
  }

  function later(ms, work) {
    clearTimeout(host.timer);
    const h = host;
    host.timer = setTimeout(() => {
      if (host === h && active) work();
    }, ms);
  }

  function startMatch() {
    if (!host || host.phase !== "lobby") return;
    const ids = [...humans(), ...lobbyBots()];
    if (ids.length < 2) return;
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    host.game = POKER.newGame(ids, host.stake);
    host.phase = "play";
    host.auto = {};
    host.misses = {};
    nextHand();
  }

  async function nextHand() {
    const h = host;
    h.secret = POKER.startHand(h.game);
    h.turnNo++;
    h.enc = {};
    h.encFor = {};
    if (net) await encryptHoles();
    if (host !== h) return;
    publish();
    later(900 + h.game.players.length * 160 + (h.game.hand === 1 ? INTRO_MS : 0), step);
  }

  // Se nessuna persona è più in gioco in questa mano, si va più veloci
  function pace(ms) {
    const watching = POKER.inHand(host.game).some((p) => !isCpu(p.id));
    return watching ? ms : ms * 0.5;
  }

  function step() {
    const game = host.game;
    if (host.phase !== "play") return;
    if (game.phase === "over") {
      host.controller = "";
      nextHand();
    } else if (game.phase === "done") {
      const winner = game.players.find((p) => p.place === 1).id;
      host.wins[winner] = (host.wins[winner] || 0) + 1;
      host.phase = "end";
      publish();
    } else if (game.phase === "between") {
      POKER.advance(game, host.secret);
      host.turnNo++;
      publish();
      waitNext();
    } else {
      askPlayer();
    }
  }

  // Pausa giusta dopo quello che è appena successo, poi si continua
  function waitNext() {
    const game = host.game;
    if (game.phase === "over" || game.phase === "done") {
      later(game.result && game.result.showdown ? 6500 : pace(2800), step);
    } else if (game.phase === "between") {
      later(game.reveal ? 1900 : pace(900), step);
    } else {
      later(pace(350), step);
    }
  }

  function askPlayer() {
    const id = host.game.players[host.game.turn].id;
    if (isCpu(id)) {
      host.controller = "cpu";
      later(pace(800 + Math.random() * 1100), () => {
        const move = POKER.botMove(host.game, host.secret.holes[id]);
        applyMove(move.type, move.amount);
      });
      return;
    }
    host.controller = "human";
    clearTimeout(host.timer);
    if (!net) return; // da soli non c'è fretta
    later(TURN_MS + LATE_MS, () => {
      host.misses[id] = (host.misses[id] || 0) + 1;
      if (host.misses[id] >= 2) host.auto[id] = true;
      applyMove(POKER.legal(host.game).canCheck ? "call" : "fold");
    });
  }

  function applyMove(type, amount) {
    if (!POKER.act(host.game, type, amount)) return;
    host.controller = "";
    host.turnNo++;
    publish();
    waitNext();
  }

  // Mossa di una persona, mia o arrivata dalla rete
  function playerMove(id, turnId, type, amount) {
    if (!host || host.phase !== "play") return;
    if (type === "back") {
      if (!host.auto[id]) return;
      host.auto[id] = false;
      host.misses[id] = 0;
      seatsChanged();
      return;
    }
    const game = host.game;
    if (game.phase !== "bet" || game.players[game.turn].id !== id) return;
    if (turnId !== `${host.epoch}.${game.hand}.${host.turnNo}`) return;
    host.misses[id] = 0;
    applyMove(type, amount);
  }

  // Qualcuno si è seduto, alzato o è sparito
  async function seatsChanged() {
    if (!host) return;
    if (host.phase !== "play") {
      publish();
      return;
    }
    const h = host;
    if (net && h.secret) await encryptHoles();
    if (host !== h) return;
    publish();
    // Se era il suo turno, da adesso decide il computer (o di nuovo lui)
    if (h.controller && h.game.phase === "bet") {
      const should = isCpu(h.game.players[h.game.turn].id) ? "cpu" : "human";
      if (should !== h.controller) askPlayer();
    }
  }

  function changeBots(delta) {
    host.bots = Math.max(0, Math.min(botPool().length, Math.min(host.bots, botPool().length) + delta));
    publish();
  }

  function setStake(stake) {
    if (!host || host.phase !== "lobby") return;
    host.stake = stake;
    publish();
  }

  function backToLobby() {
    host.phase = "lobby";
    host.game = null;
    host.secret = null;
    publish();
  }

  // ----------------------------------------
  // 3. RETE: tavolo, posti e mosse nella stanza
  // ----------------------------------------
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (str) => Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0));

  function isSeatAlive(id) {
    const seat = net.seats[id];
    return Boolean(seat && now() - seat.seenAt < SEAT_GONE_MS);
  }

  async function sharedKey(peerKey) {
    if (!net.shared[peerKey]) {
      const pub = await crypto.subtle.importKey("raw", unb64(peerKey), { name: "ECDH", namedCurve: "P-256" }, false, []);
      net.shared[peerKey] = await crypto.subtle.deriveKey(
        { name: "ECDH", public: pub }, net.keys.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
      );
    }
    return net.shared[peerKey];
  }

  // Ogni giocatore riceve le sue due carte chiuse con una chiave che ha solo il suo telefono
  async function encryptHoles() {
    const h = host;
    const { hand } = h.game;
    const { holes } = h.secret;
    for (const id of Object.keys(holes)) {
      const seat = net && net.seats[id];
      if (id === me || !seat || h.encFor[id] === seat.k) continue;
      try {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new TextEncoder().encode(JSON.stringify({ hand, cards: holes[id] }));
        const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sharedKey(seat.k), data);
        if (!net || host !== h || h.game.hand !== hand) return;
        h.enc[id] = `${b64(iv)}.${b64(box)}`;
        h.encFor[id] = seat.k;
      } catch (err) {
        console.warn("[POKER] Carte non cifrate per", id, err);
      }
    }
  }

  async function openMyCards(v) {
    const box = v.enc && v.enc[me];
    if (!box || !net || box === net.lastBox) return;
    net.lastBox = box;
    try {
      const [iv, data] = box.split(".").map(unb64);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await sharedKey(v.key), data);
      mine = JSON.parse(new TextDecoder().decode(plain));
    } catch (err) {
      console.warn("[POKER] Carte non lette:", err);
    }
  }

  const put = (path, body) => ONLINE.request(`${net.url}/poker/${path}.json`, { method: "PUT", body: JSON.stringify(body) });

  async function sendSeat() {
    const n = net;
    const saved = await put(`posti/${me}`, { s: n.session, k: n.myKey, t: { ".sv": "timestamp" } });
    // L'orologio del telefono può essere sbagliato: vale quello del database
    if (saved && saved.t) n.clock = saved.t - Date.now();
  }

  // Una scrittura alla volta: se intanto il tavolo è cambiato, parte subito l'ultima versione
  async function sendTable() {
    const n = net;
    const h = host;
    if (n.sending) {
      n.sendAgain = true;
      return;
    }
    n.sending = true;
    n.sendAgain = false;
    h.n++;
    let retry = 0;
    try {
      await put("tavolo", { s: n.session, e: h.epoch, n: h.n, d: JSON.stringify(view), t: { ".sv": "timestamp" } });
      n.refused = 0;
    } catch (err) {
      if (err.status === 401) {
        // Un altro telefono ha preso il banco, oppure la scrittura di prima era arrivata lo stesso
        n.refused = (n.refused || 0) + 1;
        if (n.refused > 4) fail("Il tavolo non risponde. Riprova tra poco.");
        else await reloadTable().catch(() => {});
      }
      retry = 1200;
      n.sendAgain = true;
    }
    n.sending = false;
    if (net !== n || !host || !n.sendAgain) return;
    setTimeout(() => {
      if (net === n && host) sendTable();
    }, retry);
  }

  function stopHosting() {
    if (!host) return;
    clearTimeout(host.timer);
    host = null;
  }

  // Legge tutto il tavolo da capo e decide: guardo quello degli altri o faccio io il mazziere?
  async function reloadTable() {
    const n = net;
    const all = (await ONLINE.request(`${n.url}/poker.json`)) || {};
    if (net !== n) return;
    applySnapshot(all);
    const table = all.tavolo;
    if (table && host && table.s === n.session && table.e === host.epoch) {
      host.n = Math.max(host.n, table.n);
      return;
    }
    const owner = table && IDS.find((id) => n.seats[id] && n.seats[id].s === table.s && isSeatAlive(id));
    if (owner && table.s !== n.session) {
      stopHosting();
      useTable(table);
      return;
    }
    // Banco libero: lo prendo io. Se un altro mi anticipa, il database rifiuta la mia scrittura
    const old = table && Date.now() + n.clock - table.t < OLD_TABLE_MS ? JSON.parse(table.d) : null;
    stopHosting();
    host = newHost(old, 0);
    host.epoch = (table ? table.e : 0) + 1;
    n.table = null;
    n.orphanAt = 0;
    publish();
    if (host.phase === "play") later(2500, step);
  }

  function applySnapshot(all) {
    const posti = all.posti || {};
    IDS.forEach((id) => {
      const p = posti[id];
      if (!p || typeof p.k !== "string") delete net.seats[id];
      else {
        const age = Math.max(0, Date.now() + net.clock - p.t);
        net.seats[id] = { s: p.s, k: p.k, seenAt: now() - age };
      }
    });
  }

  function useTable(table) {
    if (!table || typeof table.d !== "string") return;
    if (host) {
      if (table.s === net.session || table.e <= host.epoch) return;
      stopHosting();
    }
    if (net.table && (table.e < net.table.e || (table.e === net.table.e && table.n <= net.table.n))) return;
    let next;
    try {
      next = JSON.parse(table.d);
    } catch (err) {
      return;
    }
    net.table = table;
    net.orphanAt = 0;
    openMyCards(next);
    receive(next);
  }

  function useMove(id, m) {
    if (!host || !m || !net.seats[id] || net.seats[id].s !== m.s) return;
    const key = `${m.g}|${m.a}`;
    if (net.seats[id].lastMove === key) return;
    net.seats[id].lastMove = key;
    playerMove(id, m.g, m.a, m.v > 0 && m.v < 1 ? Math.round(m.v * 1e6) : m.v);
  }

  function onStreamData(e) {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch (err) {
      return;
    }
    if (!net || !msg || typeof msg.path !== "string") return;
    const [kind, id] = msg.path.split("/").filter(Boolean);
    if (!kind) {
      const all = msg.data || {};
      applySnapshot(all);
      if (all.tavolo) useTable(all.tavolo);
      Object.entries(all.mosse || {}).forEach(([who, m]) => useMove(who, m));
    } else if (kind === "tavolo") {
      if (msg.data) useTable(msg.data);
    } else if (kind === "mosse" && id) {
      useMove(id, msg.data);
    } else if (kind === "posti" && IDS.includes(id)) {
      const p = msg.data;
      if (p && typeof p.k === "string") {
        const before = net.seats[id];
        net.seats[id] = { s: p.s, k: p.k, seenAt: now(), lastMove: before && before.s === p.s ? before.lastMove : "" };
        // Tornato con una chiave nuova: gli servono di nuovo le carte
        if (host && before && before.k !== p.k) seatsChanged();
      } else {
        delete net.seats[id];
      }
      pulse();
    }
  }

  function openStream() {
    if (net.stream) net.stream.close();
    const es = new EventSource(`${net.url}/poker.json`);
    net.stream = es;
    es.addEventListener("put", onStreamData);
    es.addEventListener("patch", onStreamData);
    es.onerror = () => {
      if (net && net.stream === es && es.readyState === EventSource.CLOSED) {
        setTimeout(() => { if (net && net.stream === es) openStream(); }, 2500);
      }
    };
  }

  // Ogni secondo: chi c'è ancora? E il mazziere?
  function pulse() {
    if (!net || !net.ready) return;
    if (host) {
      const who = humans().join();
      if (who !== net.lastHumans) {
        net.lastHumans = who;
        // Chi torna al tavolo riprende subito il controllo
        IDS.forEach((id) => { if (!isSeatAlive(id)) { host.auto[id] = false; host.misses[id] = 0; } });
        seatsChanged();
      }
      return;
    }
    const owner = net.table && IDS.find((id) => isSeatAlive(id) && net.seats[id].s === net.table.s);
    if (owner) {
      net.orphanAt = 0;
      return;
    }
    if (!net.orphanAt) net.orphanAt = now();
    // Un po' per volta, così non lo prendono tutti insieme
    const rank = humans().indexOf(me);
    if (now() - net.orphanAt > 700 + rank * 1800 && !net.checking) {
      net.checking = true;
      const n = net;
      reloadTable().catch(() => {}).finally(() => {
        n.checking = false;
        n.orphanAt = 0;
      });
    }
  }

  async function joinTable(room) {
    if (!window.crypto || !crypto.subtle) throw new Error("crypto");
    const keys = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
    const myKey = b64(await crypto.subtle.exportKey("raw", keys.publicKey));
    if (!active) return;
    const n = {
      ...room, keys, myKey, shared: {}, seats: {}, table: null, stream: null, clock: 0,
      sending: false, sendAgain: false, orphanAt: 0, lastBox: "", lastHumans: "", ready: false, timers: []
    };
    net = n;
    await sendSeat();
    if (net !== n) return;
    ONLINE.setAtTable(true);
    await reloadTable();
    if (net !== n) return;
    n.ready = true;
    openStream();
    n.timers.push(setInterval(() => sendSeat().catch(() => {}), SEAT_BEAT_MS), setInterval(pulse, 1000));
  }

  function leaveTable() {
    const n = net;
    if (!n) return;
    net = null;
    n.timers.forEach(clearInterval);
    if (n.stream) n.stream.close();
    ONLINE.setAtTable(false);
    const drop = (path) => {
      try {
        fetch(`${n.url}/poker/${path}.json`, { method: "DELETE", keepalive: true }).catch(() => {});
      } catch (e) {}
    };
    drop(`posti/${me}`);
    drop(`mosse/${me}`);
    // Ultimo ad alzarsi: sparecchia
    const others = IDS.some((id) => id !== me && n.seats[id] && now() - n.seats[id].seenAt < SEAT_GONE_MS);
    if (!others) drop("tavolo");
  }

  async function sendMove(type, amount) {
    const turnId = view.turnId;
    if (host) {
      playerMove(me, turnId, type, amount);
      return;
    }
    for (let i = 0; i < 4 && net && view && (view.turnId === turnId || type === "back"); i++) {
      try {
        // Il database accetta fino a 100.000: oltre (tavolo da 20.000) la cifra va in milioni
        const v = amount > 100000 ? amount / 1e6 : amount || 0;
        await put(`mosse/${me}`, { s: net.session, g: type === "back" ? `back${Date.now()}` : turnId, a: type, v });
        return;
      } catch (err) {
        await new Promise((ok) => setTimeout(ok, 700));
      }
    }
    if (view && view.turnId === turnId) sentTurn = "";
  }

  function fail(text) {
    stopHosting();
    leaveTable();
    view = null;
    notice = text;
  }

  // Telefono riacceso: mi risiedo e guardo a che punto sono
  function wakeUp() {
    if (!active || !net || !net.ready) return;
    const n = net;
    openStream();
    sendSeat().then(() => { if (net === n && !host) return reloadTable(); }).catch(() => {});
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wakeUp(); });
  window.addEventListener("pagehide", () => { if (active && net) closePoker(); });

  // ----------------------------------------
  // 4. COSA È CAMBIATO: animazioni e suoni
  // ----------------------------------------
  const SLOTS = {
    A: { x: 48, y: 146, bx: 112, by: 150 },
    B: { x: 84, y: 70, bx: 136, by: 110 },
    C: { x: 180, y: 42, bx: 196, by: 88 },
    D: { x: 240, y: 42, bx: 240, by: 88 },
    E: { x: 300, y: 42, bx: 284, by: 88 },
    F: { x: 396, y: 70, bx: 344, by: 110 },
    G: { x: 432, y: 146, bx: 368, by: 150 }
  };
  const LAYOUTS = ["", "D", "BF", "BDF", "ACEG", "ABDFG", "ABCEFG"];
  const MY_SLOT = { x: 170, y: 181, bx: 318, by: 180 };
  const BOARD = { x: 163, y: 94, w: 28, h: 39, gap: 31 };
  const POT = { x: 240, y: 144 };

  // Io sto sempre in basso, gli altri in senso orario partendo da sinistra
  function slotOf(id, v = view) {
    const players = v.game.players;
    const n = players.length;
    const base = Math.max(0, players.findIndex((p) => p.id === me));
    const pos = (players.findIndex((p) => p.id === id) - base + n) % n;
    return pos === 0 ? MY_SLOT : SLOTS[LAYOUTS[n - 1][pos - 1]];
  }

  function flyChips(amount, from, to, delay = 0) {
    fx.chips.push({ amount, from, to, at: now() + delay, dur: 380 });
  }

  function receive(next) {
    const prev = view;
    view = next;
    notice = "";
    const g1 = next.game;
    const g0 = prev && prev.game;
    if (!g1) {
      raising = false;
      fx = newFx();
      return;
    }
    if (!prev || !g0 || g0.hand !== g1.hand || (prev.f === "lobby")) {
      fx.chips = [];
      fx.flips = g1.board.map(() => -9999);
      fx.resultAt = 0;
      raising = false;
      const fresh = g1.phase === "bet" && g1.board.length === 0;
      const wait = fresh && g1.hand === 1 && prev && prev.f !== "play" ? INTRO_MS : 0;
      if (wait) startIntro();
      fx.dealAt = fresh ? now() + wait : -9999;
      if (fresh) {
        g1.players.filter((p) => !p.out).forEach((_, i) => setTimeout(() => { if (active) beep(900, 0.02, "triangle", 0.04); }, wait + i * 90));
        if (g0 && g0.sb !== g1.sb && g0.hand < g1.hand) showBanner(`I BUI SALGONO: ${fmt(g1.sb)}/${fmt(g1.sb * 2)}`);
      }
    } else {
      let bets = false;
      g1.players.forEach((p, i) => {
        const o = g0.players[i];
        const slot = slotOf(p.id);
        if (p.total > o.total) {
          bets = true;
          flyChips(p.total - o.total, slot, { x: slot.bx, y: slot.by });
        } else if (p.last !== o.last && (p.last === "CHECK" || p.last === "PASSA")) {
          beep(p.last === "CHECK" ? 300 : 190, 0.05, "triangle", 0.06);
        }
        if (o.bet > 0 && p.bet === 0) flyChips(o.bet, { x: slot.bx, y: slot.by }, POT);
      });
      if (bets) {
        beep(1250, 0.03, "square", 0.03);
        setTimeout(() => { if (active) beep(1500, 0.03, "square", 0.03); }, 70);
      }
      for (let i = g0.board.length; i < g1.board.length; i++) {
        fx.flips[i] = now() + 260 + (i - g0.board.length) * 170;
        setTimeout(() => { if (active) beep(720, 0.03, "triangle", 0.05); }, 300 + (i - g0.board.length) * 170);
      }
      if (g1.result && !g0.result) showResult(g1);
    }
    if (next.f === "end" && !fx.endAt) fx.endAt = now();
    if (next.f === "end" && prev && prev.f !== "end") {
      const first = g1.players.find((p) => p.place === 1).id === me;
      tune(first ? [523, 659, 784, 1046, 784, 1046] : [440, 392, 330], 120);
    }
    if (next.turnId !== turnSeen.id) {
      turnSeen = { id: next.turnId, at: Math.max(now(), fx.introAt + INTRO_MS) };
      raising = false;
      if (isMyTurn()) {
        focusId = "call";
        if (!introOn()) tune([660, 880], 90, "triangle");
      }
    }
  }

  function showResult(game) {
    fx.resultAt = now();
    fx.sparked = false;
    const wait = game.result.showdown ? 900 : 250;
    fx.winAt = fx.resultAt + wait + 380; // quando le fiches arrivano a chi ha vinto
    Object.entries(game.result.gains).forEach(([id, amount]) => flyChips(amount, POT, slotOf(id), wait));
    if (game.result.gains[me]) setTimeout(() => tune([523, 659, 784], 80), wait);
  }

  const introOn = () => now() < fx.introAt + INTRO_MS;

  function startIntro() {
    fx.introAt = now();
    // Rullo di tamburi, poi squilli quando il sipario si apre
    for (let i = 0; i < 9; i++) setTimeout(() => { if (active) beep(110 + (i % 2) * 12, 0.05, "triangle", 0.08); }, 350 + i * 130);
    setTimeout(() => tune([392, 523, 659, 784], 110), INTRO_MS - 850);
  }

  // Scintille e coriandoli
  const BIT_COLORS = [GOLD, "#ef476f", "#06d6a0", "#4cc9f0", "#fdfcf8", "#ff9f1c"];

  function burst(x, y, count, power) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = power * (0.4 + Math.random() * 0.6);
      fx.bits.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.35, g: 130, star: i % 3 === 0,
        size: 1.6 + Math.random() * 1.6, spin: Math.random() * 6, color: i % 2 ? GOLD : BIT_COLORS[i % 6], life: 0.7 + Math.random() * 0.6
      });
    }
  }

  function confetti(count) {
    for (let i = 0; i < count; i++) {
      fx.bits.push({
        x: Math.random() * W, y: -6 - Math.random() * 30, vx: (Math.random() - 0.5) * 30, vy: 45 + Math.random() * 45, g: 6,
        star: false, size: 2.4 + Math.random() * 2, spin: Math.random() * 6, color: BIT_COLORS[i % 6], life: 6
      });
    }
  }

  function updateBits(dt) {
    fx.bits = fx.bits.filter((b) => {
      b.life -= dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += dt * 7;
      return b.life > 0 && b.y < H + 8;
    });
  }

  function showBanner(text) {
    fx.banner = text;
    fx.bannerAt = now();
    tune([392, 494, 587], 100, "triangle");
  }

  // ----------------------------------------
  // 5. COMANDI
  // ----------------------------------------
  const myPlayer = () => view && view.game && view.game.players.find((p) => p.id === me);

  function isMyTurn() {
    if (!view || view.f !== "play" || !view.game || view.game.phase !== "bet") return false;
    const p = view.game.players[view.game.turn];
    return Boolean(p && p.id === me && !view.cpu.includes(me) && sentTurn !== view.turnId);
  }

  function choose(type, amount) {
    // Un tocco partito un attimo prima che toccasse a me non deve valere
    if (!isMyTurn() || now() - turnSeen.at < 300) return;
    sentTurn = view.turnId;
    raising = false;
    sendMove(type, amount);
  }

  const potNow = () => view.game.players.reduce((sum, p) => sum + p.total, 0);

  function setRaise(value) {
    const rules = POKER.legal(view.game);
    if (!rules) return;
    const step = Math.round(value / POKER.CHIP) * POKER.CHIP;
    raiseTo = Math.max(rules.minTo, Math.min(rules.maxTo, step));
  }

  function nudgeRaise(dir) {
    const rules = POKER.legal(view.game);
    if (!rules) return;
    setRaise(raiseTo + dir * view.game.sb);
    beep(dir > 0 ? 760 : 620, 0.02, "triangle", 0.04);
  }

  function getButtons() {
    if (view && introOn()) return [];
    if (overlay === "help") return [btn("close", "HO CAPITO", 180, 254, 120, 28, "green", () => { overlay = ""; })];
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 112, 150, 120, 34, "green", () => { overlay = ""; }),
        btn("quit", "MI ALZO", 248, 150, 120, 34, "red", closePoker)
      ];
    }
    const list = [];
    if (!view) {
      if (notice) list.push(btn("quit", "ESCI", 180, 168, 120, 34, "red", closePoker));
      return list;
    }
    list.push(btn("help", "?", 388, 4, 26, 22, "dark", () => { overlay = "help"; }));
    list.push(btn("exit", "ESCI", 420, 4, 54, 22, "red", askQuit));
    if (view.f === "lobby") return [...lobbyButtons(), ...list];
    if (view.f === "end") {
      const again = host
        ? btn("again", "ALTRA PARTITA", 96, 238, 164, 38, "green", backToLobby)
        : btn("again", `ASPETTA ${nameOf(view.host).toUpperCase()}`, 96, 238, 164, 38, "green", null);
      return [again, btn("quit", "ESCI", 272, 238, 112, 38, "red", closePoker), ...list.slice(0, 1)];
    }
    const p = myPlayer();
    if (p && !p.out && view.cpu.includes(me)) {
      return [btn("back", "SONO TORNATO", 150, 240, 180, 36, "green", () => sendMove("back")), ...list];
    }
    if (!isMyTurn()) return list;
    return [...(raising ? raiseButtons() : turnButtons(p)), ...list];
  }

  function btn(id, label, x, y, w, h, tone, action, sub = "") {
    return { id, label, x, y, w, h, tone, action, sub, disabled: !action };
  }

  function lobbyButtons() {
    if (!host) return [];
    const total = view.seats.length + view.cpu.length;
    const pool = botPool().length;
    return [
      btn("less", "- COMPUTER", 24, 238, 110, 36, "blue", view.cpu.length > 0 ? () => changeBots(-1) : null),
      btn("more", "+ COMPUTER", 142, 238, 110, 36, "blue", view.cpu.length < pool ? () => changeBots(1) : null),
      btn("start", "INIZIA", 268, 238, 188, 36, "green", total >= 2 ? startMatch : null),
      ...POKER.STACKS.map((v, i) =>
        btn(`stake${v}`, fmt(v), 136 + i * 92, 71, 84, 24, view.stake === v ? "gold" : "dark", () => setStake(v)))
    ];
  }

  function turnButtons(p) {
    const game = view.game;
    const rules = POKER.legal(game);
    const all = rules.toCall >= p.stack;
    const onlyAllIn = rules.canRaise && rules.minTo >= rules.maxTo;
    const call = rules.canCheck ? ["CHECK", "non punti niente"] : all ? ["ALL IN", fmt(rules.toCall)] : ["VEDI", fmt(rules.toCall)];
    const verb = game.currentBet === 0 ? "PUNTA" : "RILANCIA";
    return [
      btn("fold", "PASSA", 8, 234, 132, 46, "red", rules.canCheck ? null : () => choose("fold"), "lasci la mano"),
      btn("call", call[0], 146, 234, 188, 46, "green", () => choose("call"), call[1]),
      onlyAllIn
        ? btn("raise", "ALL IN", 340, 234, 132, 46, "gold", () => choose("raise", rules.maxTo), fmt(p.stack))
        : btn("raise", verb, 340, 234, 132, 46, "gold", rules.canRaise ? () => {
          raising = true;
          focusId = "ok";
          setRaise(rules.minTo);
        } : null, rules.canRaise ? `da ${fmt(rules.minTo)}` : "")
    ];
  }

  function raiseButtons() {
    const game = view.game;
    const rules = POKER.legal(game);
    const pot = potNow() + rules.toCall;
    const all = raiseTo >= rules.maxTo;
    return [
      btn("min", "MINIMO", 8, 229, 112, 24, "blue", () => setRaise(rules.minTo)),
      btn("half", "MEZZO PIATTO", 125, 229, 112, 24, "blue", () => setRaise(game.currentBet + pot / 2)),
      btn("pot", "PIATTO", 242, 229, 112, 24, "blue", () => setRaise(game.currentBet + pot)),
      btn("all", "TUTTO", 359, 229, 113, 24, "blue", () => setRaise(rules.maxTo)),
      btn("cancel", "X", 8, 257, 40, 28, "red", () => { raising = false; focusId = "raise"; }),
      btn("minus", "-", 53, 257, 44, 28, "blue", () => nudgeRaise(-1)),
      btn("slider", "", 102, 257, 158, 28, "slider", null),
      btn("plus", "+", 265, 257, 44, 28, "blue", () => nudgeRaise(1)),
      btn("ok", all ? "ALL IN" : game.currentBet === 0 ? "PUNTA" : "RILANCIA", 314, 257, 158, 28, "gold", () => choose("raise", raiseTo))
    ];
  }

  function press(id) {
    const b = getButtons().find((x) => x.id === id);
    if (!b || b.disabled) return;
    beep(620, 0.04);
    b.action();
  }

  function askQuit() {
    // In attesa o quando sono già fuori non perdo niente: esco subito
    const p = myPlayer();
    if (view && view.f === "play" && p && !p.out) overlay = "quit";
    else closePoker();
  }

  function moveFocus(dir) {
    if (raising && !overlay && (dir === "up" || dir === "down")) {
      nudgeRaise(dir === "up" ? 1 : -1);
      return;
    }
    const all = getButtons().filter((b) => !b.disabled);
    if (all.length === 0) return;
    const cur = all.find((b) => b.id === focusId) || all[0];
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    let best = null;
    let bestScore = Infinity;
    all.forEach((b) => {
      const dx = b.x + b.w / 2 - cx;
      const dy = b.y + b.h / 2 - cy;
      const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
      if (b === cur || along < 6) return;
      // Di lato si resta sulla stessa riga: niente salti per sbaglio su ESCI
      if ((dir === "left" || dir === "right") && Math.abs(dy) > 24) return;
      const score = along + (dir === "left" || dir === "right" ? Math.abs(dy) * 3 : Math.abs(dx) * 0.5);
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    });
    if (best) {
      focusId = best.id;
      beep(500, 0.02);
    }
  }

  function handle(action) {
    if (action === "a") {
      if (focusId) press(focusId);
    } else if (action === "b") {
      if (overlay) overlay = "";
      else if (raising) {
        raising = false;
        focusId = "raise";
      } else askQuit();
    } else {
      moveFocus(action);
    }
  }

  const KEYS = {
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    KeyZ: "a", Space: "a", Enter: "a",
    KeyX: "b", KeyB: "b", Escape: "b", Backspace: "b", ShiftLeft: "b", ShiftRight: "b"
  };

  window.addEventListener("keydown", (e) => {
    if (!active) return;
    const action = KEYS[e.code];
    if (!action && e.code !== "KeyM") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!action || (e.repeat && !(raising && (action === "up" || action === "down")))) return;
    handle(action);
  }, true);

  document.querySelectorAll("[data-action]").forEach((el) => {
    const action = el.dataset.action;
    const release = () => {
      el.classList.remove("active");
      held = null;
    };
    el.addEventListener("pointerdown", (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      initAudio();
      if (action === "menu") return;
      el.classList.add("active");
      handle(action);
      if (raising && (action === "up" || action === "down")) held = { dir: action === "up" ? 1 : -1, at: now() + 380 };
    }, true);
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => el.addEventListener(type, () => { if (active) release(); }, true));
  });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  let slidePointer = null;

  function slideTo(x) {
    const rules = view && POKER.legal(view.game);
    if (!rules || !raising) return;
    const k = Math.max(0, Math.min(1, (x - 112) / 138));
    // Curva morbida: le puntate piccole, che sono le più comuni, si scelgono con precisione
    setRaise(rules.minTo + (rules.maxTo - rules.minTo) * k * k);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    e.preventDefault();
    initAudio();
    const pt = toCanvas(e);
    const hit = getButtons().find((b) => pt.x >= b.x - 2 && pt.x <= b.x + b.w + 2 && pt.y >= b.y - 2 && pt.y <= b.y + b.h + 2);
    if (!hit) return;
    if (hit.id === "slider") {
      slidePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      slideTo(pt.x);
      return;
    }
    if (!hit.disabled) focusId = hit.id;
    press(hit.id);
    if (raising && (hit.id === "plus" || hit.id === "minus")) held = { dir: hit.id === "plus" ? 1 : -1, at: now() + 380 };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (active && slidePointer === e.pointerId) slideTo(toCanvas(e).x);
  });
  const endPointer = () => {
    slidePointer = null;
    held = null;
  };
  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
  window.addEventListener("blur", endPointer);

  // ----------------------------------------
  // 6. DISEGNO
  // ----------------------------------------
  const TONES = {
    green: ["#0a9d74", "#06d6a0", "#065f46"], red: ["#b3273f", "#ef476f", "#651427"],
    gold: ["#d99a1c", "#ffd166", "#7a5207"], blue: ["#22618f", "#4cc9f0", "#143a57"], dark: ["#2b2d42", "#8d99ae", "#14151f"]
  };

  function drawButton(b) {
    if (b.tone === "slider") {
      drawSlider(b);
      return;
    }
    const [base, light, dark] = TONES[b.disabled ? "dark" : b.tone];
    c.save();
    if (b.disabled) c.globalAlpha = 0.5;
    c.fillStyle = dark;
    ART.roundRect(c, b.x, b.y + 2, b.w, b.h, 5);
    c.fill();
    c.fillStyle = base;
    ART.roundRect(c, b.x, b.y, b.w, b.h - 2, 5);
    c.fill();
    c.fillStyle = light;
    c.fillRect(b.x + 5, b.y + 1, b.w - 10, 1.5);
    if (b.id === focusId && !b.disabled) {
      c.strokeStyle = "#fdfcf8";
      c.lineWidth = 1.5;
      ART.roundRect(c, b.x, b.y, b.w, b.h - 1, 5);
      c.stroke();
    }
    const size = b.h >= 44 ? 15 : b.h >= 34 ? 13 : b.h >= 28 ? 12 : 10;
    const mid = b.y + b.h / 2 - 1;
    ART.text(c, b.label, b.x + b.w / 2, b.sub ? mid - 1 : mid + size * 0.34, size, "#fdfcf8", "center", b.w - 8);
    if (b.sub) ART.text(c, b.sub, b.x + b.w / 2, mid + 14, 11, "#fdf3d3", "center", b.w - 8);
    c.restore();
  }

  function drawSlider(b) {
    const rules = POKER.legal(view.game);
    const span = Math.max(1, rules.maxTo - rules.minTo);
    const k = Math.sqrt(Math.max(0, raiseTo - rules.minTo) / span);
    c.fillStyle = "#11111e";
    ART.roundRect(c, b.x, b.y, b.w, b.h, 5);
    c.fill();
    ART.text(c, fmt(raiseTo), b.x + b.w / 2, b.y + 13, 14, GOLD);
    c.fillStyle = "#3a3f5c";
    c.fillRect(b.x + 10, b.y + 20, 138, 3);
    c.fillStyle = GOLD;
    c.fillRect(b.x + 10, b.y + 20, 138 * k, 3);
    c.beginPath();
    c.arc(b.x + 10 + 138 * k, b.y + 21.5, 5, 0, Math.PI * 2);
    c.fill();
  }

  function drawPlate(x, y, name, line, hot, color = GOLD) {
    c.fillStyle = "rgba(17, 17, 30, 0.9)";
    ART.roundRect(c, x - 33, y, 66, 23, 4);
    c.fill();
    c.strokeStyle = hot ? "#06d6a0" : "rgba(201, 150, 47, 0.7)";
    c.lineWidth = hot ? 1.5 : 1;
    c.stroke();
    ART.text(c, name, x, y + 9, 9, "#fdfcf8", "center", 62);
    ART.text(c, line, x, y + 19.5, 10.5, color, "center", 62);
  }

  const LAST_TONES = {
    PASSA: "#5c677d", CHECK: "#22618f", VEDE: "#0a7d5c", PUNTA: "#b8790f", RILANCIA: "#b8790f", "ALL IN": "#c1224a"
  };

  function drawPlayer(p, i, t) {
    const game = view.game;
    const slot = slotOf(p.id);
    const bottom = slot === MY_SLOT;
    const isMe = p.id === me;
    const onTurn = game.phase === "bet" && game.turn === i;
    const won = Boolean(game.result && game.result.gains[p.id] && t - fx.resultAt > 500);
    const showCards = view.shown && view.shown[p.id];
    const dealt = Math.max(0, t - fx.dealAt - 90 * i);
    let time = null;
    if (onTurn && view.limit && !view.cpu.includes(p.id)) time = Math.max(0, 1 - (t - turnSeen.at) / view.limit);

    const gone = p.out || (p.folded && game.phase !== "done");
    // Chi vince la mano: raggi dorati e un saltello quando arrivano le fiches
    const party = won ? (t - fx.winAt) / 1000 : -1;
    if (party >= 0) ART.drawRays(c, slot.x, slot.y, 62, t / 1000, Math.max(0, Math.min(1, party * 4, (2.6 - party) * 2)));
    const hop = party >= 0 && party < 1.2 ? Math.abs(Math.sin(party * Math.PI * 2.5)) * 6 * (1 - party / 1.2) : 0;
    ART.drawPortrait(c, p.id, slot.x, slot.y - hop, 15, {
      dim: gone, time, ring: won ? "#06d6a0" : onTurn ? "#fdfcf8" : "#c9962f"
    });
    const place = p.out ? `${p.place}° POSTO` : fmt(p.stack);
    drawPlate(slot.x, slot.y + 15, nameOf(p.id).toUpperCase() + (view.cpu.includes(p.id) ? " CPU" : ""), place, won || onTurn, p.out ? "#8d99ae" : GOLD);

    // Carte. Chi passa continua a vedere le sue, mezze trasparenti: gli altri non vedono più niente
    const leftMine = isMe && p.folded && !p.out && mine.hand === game.hand;
    if (leftMine || (!p.folded && (!p.out || showCards))) {
      const cards = isMe && mine.hand === game.hand ? mine.cards : showCards || [-1, -1];
      const best = game.result && game.result.showdown && t - fx.resultAt > 700 && won ? game.result.best[p.id] : null;
      const loser = Boolean(game.result && game.result.showdown && t - fx.resultAt > 700 && !won);
      cards.forEach((card, k) => {
        const flight = Math.min(1, Math.max(0, dealt - k * 260) / 260);
        if (flight <= 0) return;
        const e = 1 - (1 - flight) * (1 - flight);
        const opts = { glow: Boolean(best && best.includes(card)), dim: leftMine ? 0.45 : loser && !bottom ? 0.8 : 0 };
        let to;
        if (bottom) to = { x: 206 + k * 40, y: 164, w: 38, h: 53 };
        else if (showCards) to = { x: slot.x - 22 + k * 23, y: slot.y - 16, w: 21, h: 29 };
        else to = { x: slot.x + 10 + k * 7, y: slot.y - 13 + k * 2, w: 13, h: 18, angle: k ? 0.16 : -0.06 };
        const x = 240 + (to.x - 240) * e;
        const y = 100 + (to.y - 100) * e - hop;
        const flip = card < 0 ? 0 : bottom ? Math.min(1, Math.max(0, dealt - 560 - k * 120) / 220) : 1;
        ART.drawCard(c, card, x, y, to.w, to.h, { ...opts, angle: to.angle, flip });
      });
    }

    // Ultima mossa
    const color = LAST_TONES[p.last];
    if (color && !p.out && !game.result) {
      if (bottom) ART.pill(c, p.last, slot.x, slot.y - 22, 9, "#fdfcf8", color);
      else ART.pill(c, p.last, slot.x, slot.y + 9, 8, "#fdfcf8", color);
    }
    // Mazziere
    if (game.btn === i && !p.out) {
      const dx = bottom ? slot.x - 26 : slot.x < 240 ? slot.x - 24 : slot.x + 27;
      const dy = bottom ? slot.y - 8 : slot.y - 10;
      c.fillStyle = "#11111e";
      c.beginPath();
      c.arc(dx, dy + 1, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fdfcf8";
      c.beginPath();
      c.arc(dx, dy, 6.3, 0, Math.PI * 2);
      c.fill();
      ART.text(c, "D", dx, dy + 3.2, 9, "#a3222f");
    }
    // Puntata davanti a sé (compare quando le fiches ci sono arrivate)
    const flying = fx.chips.some((f) => f.to.x === slot.bx && f.to.y === slot.by);
    if (p.bet > 0 && !flying) {
      if (slot.y < 50) {
        // Posti in alto: poco spazio sopra le carte del tavolo, il numero va di fianco
        ART.drawChips(c, p.bet, slot.bx - 14, slot.by + 1, 3.6);
        ART.text(c, fmt(p.bet), slot.bx - 4, slot.by + 3, 9.5, "#fdfcf8", "left");
      } else {
        ART.drawChips(c, p.bet, slot.bx, slot.by - 4, 4);
        ART.text(c, fmt(p.bet), slot.bx, slot.by + 9, 9.5, "#fdfcf8");
      }
    }
  }

  function drawBoard(t) {
    const game = view.game;
    const winners = game.result && game.result.showdown ? Object.keys(game.result.gains) : [];
    const best = winners.length > 0 && t - fx.resultAt > 700 ? new Set(winners.flatMap((id) => game.result.best[id])) : null;
    for (let i = 0; i < 5; i++) {
      const x = BOARD.x + i * BOARD.gap;
      c.strokeStyle = "rgba(255, 255, 255, 0.14)";
      c.lineWidth = 1;
      ART.roundRect(c, x, BOARD.y, BOARD.w, BOARD.h, 3);
      c.stroke();
      if (i >= game.board.length) continue;
      const k = (t - (fx.flips[i] || -9999)) / 320;
      if (k < 0) continue;
      const card = game.board[i];
      ART.drawCard(c, card, x, BOARD.y, BOARD.w, BOARD.h, {
        flip: Math.min(1, k), glow: Boolean(best && best.has(card)), dim: Boolean(best && !best.has(card))
      });
    }
  }

  function resultText(game) {
    const list = Object.entries(game.result.gains);
    if (list.length === 1) {
      const [id, amount] = list[0];
      const name = game.result.showdown ? ` • ${game.result.names[id]}` : "";
      return `${nameOf(id).toUpperCase()} VINCE ${fmt(amount)}${name}`;
    }
    return list.map(([id, amount]) => `${nameOf(id).toUpperCase()} +${fmt(amount)}`).join("  ");
  }

  function drawTable(t) {
    const game = view.game;
    drawBoard(t);
    const pot = potNow();
    if (game.result) ART.pill(c, resultText(game), POT.x, POT.y + 2, 10, "#11111e", GOLD);
    else if (pot > 0) ART.pill(c, `PIATTO ${fmt(pot)}`, POT.x, POT.y, 10, GOLD, "rgba(17, 17, 30, 0.75)");
    game.players.forEach((p, i) => drawPlayer(p, i, t));
    if (game.result && fx.winAt && t >= fx.winAt) drawGains(game, (t - fx.winAt) / 1000);

    fx.chips = fx.chips.filter((f) => t < f.at + f.dur);
    fx.chips.forEach((f) => {
      if (t < f.at) return;
      const k = (t - f.at) / f.dur;
      const e = k * k * (3 - 2 * k);
      ART.drawChips(c, f.amount, f.from.x + (f.to.x - f.from.x) * e, f.from.y + (f.to.y - f.from.y) * e - Math.sin(k * Math.PI) * 14, 4);
    });

    // La mia mano, scritta per chi non ricorda le combinazioni
    const p = myPlayer();
    if (p && !p.out && !p.folded && mine.hand === game.hand && t - fx.dealAt > 1100) {
      const seen = game.board.filter((_, i) => t - (fx.flips[i] || -9999) > 300);
      ART.text(c, "HAI", 294, 204, 8, "rgba(253, 252, 248, 0.7)", "left");
      ART.text(c, POKER.handName([...mine.cards, ...seen]), 294, 215, 10, "#fdfcf8", "left", 140);
    }
    drawBar(t);
  }

  // "+3.700" che sale da chi ha vinto
  function drawGains(game, s) {
    Object.entries(game.result.gains).forEach(([id, amount]) => {
      const slot = slotOf(id);
      if (!fx.sparked) burst(slot.x, slot.y, id === me ? 46 : 24, id === me ? 130 : 95);
      if (s > 2) return;
      c.save();
      c.globalAlpha = Math.min(1, (2 - s) * 2);
      const pop = 1 + Math.max(0, 0.25 - s) * 2.4;
      // Ai posti in alto va di fianco, altrimenti coprirebbe le carte sul tavolo
      const x = slot === MY_SLOT ? slot.x - 46 : slot.y < 50 ? slot.x + 62 : Math.max(40, Math.min(W - 40, slot.x));
      const y = slot === MY_SLOT ? 176 - Math.min(1, s) * 14 : slot.y + (slot.y < 50 ? 14 : 52) - Math.min(1, s) * 6;
      ART.pill(c, `+${fmt(amount)}`, x, y, 11 * pop, "#11111e", GOLD);
      c.restore();
    });
    fx.sparked = true;
  }

  function drawBar(t) {
    const game = view.game;
    const left = game.levelTarget - game.levelHands;
    const when = left <= 0 ? "ultima mano" : left === 1 ? "ancora 1 mano" : `ancora ${left} mani`;
    c.fillStyle = "rgba(17, 17, 30, 0.8)";
    ART.roundRect(c, 6, 4, 116, 26, 4);
    c.fill();
    ART.text(c, `BUI ${fmt(game.sb)}/${fmt(game.sb * 2)}`, 12, 15, 10, GOLD, "left", 104);
    ART.text(c, when, 12, 26, 8.5, "#cfd3e6", "left", 104);

    if (isMyTurn()) {
      if (view.limit) {
        const k = Math.max(0, 1 - (t - turnSeen.at) / view.limit);
        c.fillStyle = k > 0.35 ? "#06d6a0" : k > 0.15 ? GOLD : "#ef476f";
        c.fillRect(0, 223, W * k, 3);
        if (k > 0 && k < 0.2 && t - fx.tickAt > 1000) {
          fx.tickAt = t;
          beep(980, 0.03, "triangle", 0.06);
        }
      }
      return;
    }
    const p = myPlayer();
    let line = "";
    if (p && !p.out && view.cpu.includes(me)) line = "";
    else if (game.result && game.phase === "done") line = "Partita finita!";
    else if (game.result) line = "Tra poco si ridanno le carte";
    else if (game.reveal) line = "Tutti all-in: si scoprono le carte";
    else if (game.phase === "bet") {
      const id = game.players[game.turn].id;
      line = id === me ? "Mossa inviata..." : `Tocca ${nameOf(id)[0] === "A" ? "ad" : "a"} ${nameOf(id)}${".".repeat(1 + (Math.floor(t / 400) % 3))}`;
    }
    ART.text(c, line, W / 2, 252, 13, "#fdfcf8");
    if (!p) ART.text(c, "Stai guardando: giocherai la prossima partita", W / 2, 270, 10, "#cfd3e6");
    else if (p.out) ART.text(c, `Sei fuori: ${p.place}° posto. Puoi guardare come va a finire`, W / 2, 270, 10, "#cfd3e6");
    else if (p.folded && !game.result) ART.text(c, "Hai passato: aspetta la prossima mano", W / 2, 270, 10, "#cfd3e6");
  }

  function drawPanel(x, y, w, h, title) {
    c.fillStyle = "rgba(14, 12, 24, 0.93)";
    ART.roundRect(c, x, y, w, h, 8);
    c.fill();
    c.strokeStyle = "#c9962f";
    c.lineWidth = 2;
    c.stroke();
    if (title) ART.text(c, title, x + w / 2, y + 22, 16, GOLD);
  }

  function drawLobby() {
    drawPanel(16, 34, W - 32, 184, "");
    if (net) ART.pill(c, `STANZA ${net.code}`, 60, 17, 11, GOLD, "rgba(17, 17, 30, 0.9)", "#c9962f");
    ART.text(c, "TEXAS HOLD'EM", W / 2, 60, 20, GOLD);
    [[0, 108], [1, 128], [2, 352], [3, 372]].forEach(([s, x]) => ART.drawSuit(c, s, x, 54, 14, s === 1 || s === 2 ? "#ef476f" : "#fdfcf8"));
    // Chi apre il tavolo ha i tre pulsanti, gli altri leggono cosa ha scelto
    if (host) ART.text(c, "FICHES", 100, 87, 11, "#cfd3e6");
    else ART.text(c, `${fmt(view.stake || POKER.START_STACK)} fiches a testa`, W / 2, 86, 12, GOLD);
    ART.text(c, "bui da 200/400 che raddoppiano", W / 2, 192, 8.5, "#cfd3e6");
    const all = [...view.seats, ...view.cpu];
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 60;
      const y = 122;
      const id = all[i];
      if (!id) {
        c.strokeStyle = "rgba(255, 255, 255, 0.25)";
        c.lineWidth = 1.5;
        c.setLineDash([3, 3]);
        c.beginPath();
        c.arc(x, y, 20, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        continue;
      }
      const cpu = view.cpu.includes(id);
      ART.drawPortrait(c, id, x, y, 20, { ring: id === me ? "#06d6a0" : cpu ? "#5c677d" : "#4cc9f0" });
      ART.text(c, nameOf(id).toUpperCase(), x, y + 35, 10, "#fdfcf8", "center", 56);
      ART.text(c, id === me ? "TU" : cpu ? "COMPUTER" : "PRONTO", x, y + 45, 8, id === me ? "#06d6a0" : cpu ? "#8d99ae" : "#4cc9f0", "center", 56);
      if (view.wins[id]) ART.text(c, `VITTORIE ${view.wins[id]}`, x, y + 55, 8, GOLD, "center", 56);
    }
    let hint = "Scegli quanti avversari vuoi e inizia";
    if (net && host) hint = all.length < 2 ? "Aspetta gli amici, o aggiungi il computer" : "Quando ci siete tutti, premi INIZIA";
    if (!host) hint = `Quando ci siete tutti, ${nameOf(view.host)} fa partire la partita`;
    ART.text(c, hint, W / 2, 209, 10.5, "#fdfcf8");
  }

  function drawEnd(t) {
    const s = Math.max(0, (t - fx.endAt) / 1000);
    drawPanel(56, 30, W - 112, 196, "");
    const order = view.game.players.slice().sort((a, b) => a.place - b.place);
    const first = order[0];
    c.save();
    ART.roundRect(c, 57, 31, W - 114, 194, 8);
    c.clip();
    ART.drawRays(c, 240, 74, 130, s, Math.min(1, s * 2));
    c.restore();
    ART.drawStar(c, 150, 78 + Math.sin(t / 400) * 2, 12, GOLD);
    ART.drawStar(c, 330, 78 - Math.sin(t / 400) * 2, 12, GOLD);
    const grow = Math.min(1, s / 0.35);
    ART.drawPortrait(c, first.id, 240, 78, 24 * (0.4 + 0.6 * grow) + Math.sin(Math.min(1, s / 0.7) * Math.PI) * 4, { ring: GOLD });
    // La corona cade dall'alto e rimbalza sulla testa
    const fall = Math.min(1, Math.max(0, s - 0.5) / 0.35);
    const settle = Math.max(0, s - 0.85);
    const bounce = settle > 0 && settle < 0.5 ? Math.abs(Math.sin(settle * Math.PI * 4)) * 7 * (1 - settle * 2) : 0;
    if (s > 0.5) ART.drawCrown(c, 240, -20 + 69 * fall * fall - bounce, 30);
    ART.text(c, first.id === me ? "HAI VINTO TU!" : `VINCE ${nameOf(first.id).toUpperCase()}!`, 240, 122, 17, GOLD);
    order.slice(1).forEach((p, i) => {
      // Gli altri entrano uno alla volta
      const k = Math.min(1, Math.max(0, s - 1 - i * 0.14) / 0.3);
      if (k <= 0) return;
      const x = (i < 3 ? 160 : 320) + (i < 3 ? -1 : 1) * (1 - k) * 60;
      const y = 142 + (i % 3) * 27;
      c.save();
      c.globalAlpha = k;
      ART.drawPortrait(c, p.id, x - 48, y, 10, {});
      ART.text(c, `${p.place}° ${nameOf(p.id)}`, x - 32, y + 4, 12, p.id === me ? "#06d6a0" : "#fdfcf8", "left", 96);
      c.restore();
    });
    // Coriandoli: tanti all'arrivo della corona, poi una pioggia leggera per qualche secondo
    if (s > 0.8 && !fx.crowned) {
      fx.crowned = true;
      burst(240, 60, 60, 170);
      confetti(first.id === me ? 90 : 45);
      beep(1046, 0.16, "triangle", 0.07);
    }
    if (s > 0.8 && s < (first.id === me ? 9 : 5) && t - (fx.rainAt || 0) > 260) {
      fx.rainAt = t;
      confetti(4);
    }
  }

  function drawBits() {
    fx.bits.forEach((b) => {
      c.save();
      c.globalAlpha = Math.min(1, b.life * 3);
      c.translate(b.x, b.y);
      c.rotate(b.spin);
      if (b.star) ART.drawStar(c, 0, 0, b.size * 1.5, b.color);
      else {
        c.fillStyle = b.color;
        c.fillRect(-b.size / 2, -b.size * 0.3, b.size, b.size * 0.6 * Math.abs(Math.cos(b.spin * 1.3)) + 0.5);
      }
      c.restore();
    });
  }

  // Sipario: si chiude, mostra il titolo con una scala reale e si riapre sul tavolo
  function drawIntro(t) {
    const s = (t - fx.introAt) / 1000;
    const end = INTRO_MS / 1000;
    const ease = (k) => k * k * (3 - 2 * k);
    const closing = Math.min(1, s / 0.35);
    const opening = Math.min(1, Math.max(0, s - (end - 0.75)) / 0.75);
    ART.drawCurtain(c, ease(closing) * (1 - ease(opening)));
    const show = Math.min(1, Math.max(0, s - 0.35) / 0.45);
    if (show <= 0 || opening >= 1) return;
    c.save();
    c.globalAlpha = Math.min(1, show * 2) * (1 - Math.min(1, opening * 1.8));
    const spread = 1 - (1 - show) * (1 - show);
    for (let i = 0; i < 5; i++) {
      const k = (i - 2) * spread;
      ART.drawCard(c, (8 + i) * 4 + 1, 240 - 21 + k * 38, 64 + k * k * 5 + (1 - spread) * 40 - opening * 60, 42, 59, {
        angle: k * 0.14, flip: Math.min(1, Math.max(0, s - 0.6 - i * 0.09) / 0.25)
      });
    }
    const pop = s < 1 ? Math.max(0, s - 0.75) / 0.25 : 1 + Math.max(0, 1.15 - s) * 0.8;
    if (pop > 0.05) {
      ART.text(c, "TEXAS HOLD'EM", 241.5, 181.5, 34 * pop, "#3a0a12");
      ART.text(c, "TEXAS HOLD'EM", 240, 180, 34 * pop, GOLD);
    }
    if (s > 1.1) ART.text(c, `${view.game.players.length} GIOCATORI • NE RESTA UNO SOLO`, 240, 204, 13, "#fdf3d3");
    c.restore();
  }

  const HELP = [
    ["Scala reale", "TJQKA", "11111"], ["Scala colore", "56789", "00000"], ["Poker", "KKKK4", "01230"], ["Full", "QQQ77", "01212"],
    ["Colore", "259JA", "33333"], ["Scala", "45678", "01230"], ["Tris", "999K3", "01223"], ["Doppia coppia", "JJ558", "01231"],
    ["Coppia", "AA962", "01230"], ["Carta alta", "A9742", "01231"]
  ];

  function drawHelp() {
    drawPanel(6, 6, W - 12, 244, "CHI VINCE? (dalla più forte)");
    HELP.forEach(([name, ranks, suits], i) => {
      const x = 18 + Math.floor(i / 5) * 230;
      const y = 40 + (i % 5) * 41;
      ART.text(c, `${i + 1}. ${name}`, x, y + 19, 10, "#fdfcf8", "left", 98);
      ranks.split("").forEach((r, k) => {
        ART.drawCard(c, "23456789TJQKA".indexOf(r) * 4 + Number(suits[k]), x + 102 + k * 23, y, 21, 29);
      });
    });
  }

  function drawNotice() {
    drawPanel(70, 84, 340, 128, "");
    const words = notice ? notice.split(" ") : ["Mi", "siedo", "al", "tavolo..."];
    const lines = [""];
    words.forEach((w) => {
      if ((lines[lines.length - 1] + w).length > 44) lines.push("");
      lines[lines.length - 1] += `${w} `;
    });
    lines.forEach((line, i) => ART.text(c, line.trim(), W / 2, 112 + i * 16, 11.5, "#fdfcf8"));
  }

  function loop(t) {
    if (!active) return;
    updateBits(Math.min(0.05, (t - fx.lastT) / 1000 || 0));
    fx.lastT = t;
    // + e - tenuti premuti scorrono da soli
    if (held && raising && isMyTurn() && t > held.at) {
      nudgeRaise(held.dir);
      held.at = t + 75;
    }
    ART.drawRoom(c, t / 1000);
    if (!view) drawNotice();
    else if (view.f === "lobby") drawLobby();
    else if (view.f === "end") drawEnd(t);
    else drawTable(t);

    drawBits();
    if (view && view.f === "play" && t - fx.bannerAt < 2200) {
      c.save();
      c.globalAlpha = Math.min(1, (2200 - (t - fx.bannerAt)) / 300);
      ART.pill(c, fx.banner, W / 2, 112, 16, GOLD, "rgba(17, 17, 30, 0.94)", GOLD);
      c.restore();
    }
    if (overlay) {
      c.fillStyle = "rgba(5, 5, 12, 0.6)";
      c.fillRect(0, 0, W, H);
    }
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      drawPanel(80, 84, 320, 116, "TI ALZI DAL TAVOLO?");
      ART.text(c, net ? "Il computer gioca al posto tuo finché non torni" : "La partita contro il computer finisce qui", W / 2, 128, 11, "#cfd3e6");
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      // Se ci sono solo i tasti in alto non ne sceglie nessuno: premere A a vuoto non deve aprirli
      // Al mio turno parte da VEDI/CHECK, mai da PASSA
      const first = buttons.find((b) => ["start", "call"].includes(b.id) && !b.disabled) || buttons.find((b) => !b.disabled && b.y > 30 && !(view && b.id === "quit"));
      focusId = first ? first.id : "";
    }
    buttons.forEach(drawButton);
    if (view && view.f === "play" && t < fx.introAt + INTRO_MS) drawIntro(t);
    rafId = requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 7. APERTURA E CHIUSURA (mette in pausa game.js senza toccarlo)
  // ----------------------------------------
  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    for (const k in inputDown) inputDown[k] = false;
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openPoker() {
    if (active) return;
    initAudio();
    dialogue.active = false;
    gameStarted = false;
    clearRpgInputs();
    active = true;
    me = window.ONLINE ? ONLINE.getCharacter() : "nick";
    view = null;
    host = null;
    net = null;
    mine = { hand: 0, cards: [] };
    notice = "";
    overlay = "";
    raising = false;
    sentTurn = "";
    turnSeen = { id: "", at: 0 };
    focusId = "";
    fx = newFx();
    IDS.forEach(ART.getPortrait);
    canvas.style.display = "block";
    rafId = requestAnimationFrame(loop);

    const room = window.ONLINE && ONLINE.getRoom();
    if (!room) {
      host = newHost(null, 0);
      host.bots = Math.min(3, botPool().length);
      publish();
      return;
    }
    joinTable(room).catch((err) => {
      if (!active) return;
      console.warn("[POKER]", err);
      fail(err.status === 401
        ? "Il tavolo online non è ancora acceso: nel database mancano le regole del poker."
        : "Non riesco a sedermi al tavolo. Controlla internet e riprova.");
    });
  }

  function closePoker() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(rafId);
    stopHosting();
    leaveTable();
    view = null;
    canvas.style.display = "none";
    clearRpgInputs();
    gameStarted = true;
  }

  // Stanza chiusa o personaggio preso da un altro: il tavolo non ha più senso
  window.addEventListener("online-room-closed", () => { if (net) closePoker(); });

  // ----------------------------------------
  // 8. CANCELLO II
  // ----------------------------------------
  EXTRA.setInteract("colosseo", "cancello_arena_2", (game) => {
    const room = window.ONLINE && ONLINE.getRoom();
    if (!isOnline() && state.party.length === 0) {
      game.say("CANCELLO II", [
        "Un tavolo verde, le carte già mescolate e le sedie vuote.",
        "Da solo contro chi giochi? Torna con almeno un amico della compagnia, oppure entra in ONLINE dal titolo."
      ]);
      return;
    }
    const intro = room
      ? "Sotto il trono c'è un tavolo verde. Chi è nella stanza può sedersi: da 2 a 7 giocatori, con 5.000, 10.000 o 20.000 fiches a testa."
      : "Sotto il trono c'è un tavolo verde. Texas Hold'em: scegli le fiches, vince chi resta l'ultimo.";
    game.ask("CANCELLO II • POKER", intro, [
      { text: "Mi siedo", action: openPoker },
      {
        text: "Come si gioca?",
        action: () => game.say("CANCELLO II • POKER", [
          "Hai 2 carte coperte. Sul tavolo ne arrivano 5 per tutti: prima 3, poi 1, poi 1. Vince la mano migliore fatta con 5 di queste 7 carte.",
          "Ogni volta puoi PASSARE (lasci la mano), VEDERE (metti quanto gli altri) o RILANCIARE. Se nessuno ha puntato puoi fare CHECK, cioè restare gratis.",
          "Due giocatori a turno mettono i BUI, una puntata obbligatoria: si parte da 200 e 400, poi raddoppiano. Chi finisce le fiches è fuori.",
          "Al tavolo il tasto ? ti mostra quale combinazione batte quale."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.POKER_TABLE = { open: openPoker, close: closePoker, isOpen: () => active, getView: () => view, getCards: () => mine };
})();
