// ==========================================
// EXTRA/MINIGAME_BISCA.JS - La Bisca nel Colosseo (Cancello III)
// Si dichiara quante prese si faranno, chi sbaglia perde vite, ne resta uno solo.
// Da soli contro il computer, oppure con gli amici della stanza online.
// Online funziona come il poker: un solo telefono dà le carte e controlla le mosse,
// le carte viaggiano cifrate e se quel telefono sparisce un altro prende il suo posto.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.BISCA || !window.BISCA_ART) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const ART = POKER_ART;          // ritratti, scritte, sipario, corona
  const CARDS = BISCA_ART;        // carte trevigiane, osteria, vite
  const { W, H, GOLD } = ART;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const TURN_MS = 30000;        // tempo per decidere, solo online
  const LATE_MS = 2500;         // tolleranza per la rete prima di giocare al posto di chi è in ritardo
  const SEAT_BEAT_MS = 5000;    // "sono ancora al tavolo"
  const SEAT_GONE_MS = 15000;   // senza notizie per questo tempo gioca il computer al suo posto
  const BANNER_MS = 1900;       // scritta grande all'inizio della mano
  const INTRO_MS = 2700;        // sipario di inizio partita, prima di dare le carte
  const OLD_TABLE_MS = 10 * 60 * 1000; // una partita ferma da più tempo non si riprende
  const HIGH = 100;             // asso di denari giocato come carta più alta: carta + 100
  // I motti scritti da secoli sugli assi trevigiani
  const MOTTOS = {
    0: "Non val saper a chi ha fortuna contra", 10: "Per un punto Martin perse la capa",
    20: "Non ti fidar di me se il cuor ti manca", 30: "Se ti perdi tuo danno"
  };

  const canvas = document.createElement("canvas");
  canvas.id = "biscaCanvas";
  canvas.width = W * CARDS.SCALE;
  canvas.height = H * CARDS.SCALE;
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

  let active = false;
  let rafId = null;
  let me = "nick";
  let view = null;              // quello che si vede al tavolo, uguale per tutti
  let mine = noCards();         // quello che vedo solo io
  let host = null;              // pieno solo sul telefono che dà le carte
  let net = null;               // pieno solo online
  let notice = "";              // messaggio a tutto schermo (attesa, errore)
  let overlay = "";             // "" | "help" | "quit"
  let askAce = false;           // sto scegliendo se l'asso di denari prende o lascia
  let sentTurn = "";            // turno per cui ho già scelto
  let turnSeen = { id: "", at: 0 };
  let focusId = "";
  let fx = newFx();

  function noCards() {
    return { hand: 0, cards: [], others: {} };
  }

  function newFx() {
    return {
      dealAt: -9999, said: {}, laid: [], sweep: null, trickAt: 0, resultAt: 0, handX: {}, turnMine: -9999, aceAt: -9999, dark: 0, motto: "", mottoAt: -9999,
      banner: "", bannerAt: -9999, tickAt: 0, introAt: -9999, endAt: 0, bits: [], cues: {}, lastT: 0
    };
  }

  const now = () => performance.now();
  const nameOf = (id) => (FRIENDS_DB[id] || NICK_PROFILE).name;
  const toName = (id) => `${nameOf(id)[0] === "A" ? "ad" : "a"} ${nameOf(id)}`;
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());

  function beep(freq, dur, type = "square", vol = 0.05) {
    if (typeof playBeep === "function") playBeep(freq, dur, type, vol);
  }

  function tune(notes, gap = 90, type = "square") {
    notes.forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.1, type); }, i * gap));
  }

  // Memoria del telefono o del computer: partita da riprendere. Mai nel salvataggio della Storia
  const SAVED_KEY = "THE_GAME_2_bisca_partita";

  function remember(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function recall(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }

  // ----------------------------------------
  // 2. CHI DÀ LE CARTE: fa andare avanti la partita
  // ----------------------------------------
  function newHost(old, bots) {
    const h = {
      phase: "lobby",           // "lobby" | "play" | "end"
      lives: BISCA.START_LIVES, // vite a testa, le sceglie chi apre il tavolo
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
      // Prendo il posto di un telefono sparito
      h.phase = old.f;
      h.game = old.game;
      h.bots = old.bots;
      h.lives = old.lives || BISCA.START_LIVES;
      h.wins = old.wins || {};
      if (h.game) BISCA.voidHand(h.game);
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
      lives: host.lives,
      wins: host.wins,
      seats: humans(),
      cpu: host.game && host.phase !== "lobby" ? host.game.players.map((p) => p.id).filter(isCpu) : lobbyBots()
    };
    if (host.phase !== "lobby" && host.game) {
      v.game = host.game;
      v.limit = net ? TURN_MS : 0;
      v.turnId = `${host.epoch}.${host.game.hand}.${host.turnNo}`;
      if (net) {
        v.key = net.myKey;
        v.enc = host.enc;
      }
    }
    return JSON.parse(JSON.stringify(v));
  }

  function publish() {
    if (!host) return;
    if (host.secret && mine.hand !== host.game.hand) mine = BISCA.seenBy(host.game, host.secret, me);
    receive(makeView());
    if (net) sendTable();
    else saveMatch();
  }

  // Da soli: a ogni mossa la partita si salva qui, così si ritrova dopo una pagina ricaricata.
  // Finita o persa non serve più. In attesa di iniziare non si tocca: può essercene una da riprendere
  function saveMatch() {
    if (host.phase === "lobby") return;
    const p = myPlayer();
    const { lives, wins, bots, game, secret } = host;
    remember(SAVED_KEY, host.phase === "play" && p && !p.out ? { me, lives, wins, bots, game, secret } : null);
  }

  // La partita lasciata a metà, se è mia e se quelli al tavolo possono ancora giocare
  function savedMatch() {
    const s = recall(SAVED_KEY);
    const who = window.ONLINE ? ONLINE.getCharacter() : "nick";
    if (!s || s.me !== who || !s.game || !Array.isArray(s.game.players) || !s.secret || !s.secret.holes) return null;
    const mate = (p) => p.id === who || (IDS.includes(p.id) && (isOnline() || state.party.includes(p.id)));
    return s.game.players.some((p) => p.id === who && !p.out) && s.game.players.every(mate) ? s : null;
  }

  function resumeMatch(s) {
    host = newHost(null, s.bots);
    Object.assign(host, { phase: "play", lives: s.lives, wins: s.wins || {}, game: s.game, secret: s.secret });
    publish();
    later(1800, step);
  }

  // Quando restano solo i computer si può andare dritti al finale
  const onlyBots = () => Boolean(host && host.phase === "play" && !host.skipping && host.game.phase !== "done" && !BISCA.alive(host.game).some((p) => !isCpu(p.id)));

  function skipToEnd() {
    if (!onlyBots()) return;
    const h = host;
    const { game } = h;
    clearTimeout(h.timer);
    h.skipping = true;
    h.controller = "";
    // Un pezzetto per fotogramma, così lo schermo non si blocca
    const work = () => {
      if (host !== h || !active) return;
      const stop = now() + 9;
      while (game.phase !== "done" && now() < stop) {
        if (game.phase === "over") h.secret = BISCA.startHand(game);
        else if (game.phase === "flip") BISCA.flip(game, h.secret);
        else if (game.phase === "trick") BISCA.advance(game);
        else {
          const move = BISCA.botMove(game, BISCA.seenBy(game, h.secret, game.players[game.turn].id));
          if (move.type === "bid") BISCA.bid(game, move.v);
          else BISCA.play(game, h.secret, move.v % HIGH, move.v >= HIGH);
        }
      }
      if (game.phase !== "done") {
        setTimeout(work, 0);
        return;
      }
      h.skipping = false;
      h.turnNo++;
      step();
    };
    work();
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
    host.game = BISCA.newGame(ids, host.lives);
    host.phase = "play";
    host.auto = {};
    host.misses = {};
    mine = noCards();
    nextHand();
  }

  async function nextHand() {
    const h = host;
    h.secret = BISCA.startHand(h.game);
    h.turnNo++;
    h.enc = {};
    h.encFor = {};
    if (net) await encryptSeen();
    if (host !== h) return;
    publish();
    later(1500 + h.game.cards * 130 + (h.game.hand === 1 ? INTRO_MS : 0), step);
  }

  // Se nessuna persona è più in gioco, si va più veloci
  function pace(ms) {
    const { players, result } = host.game;
    const watching = players.some((p) => !isCpu(p.id) && (!p.out || (result && result.out.includes(p.id))));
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
    } else if (game.phase === "flip" || game.phase === "trick") {
      if (game.phase === "flip") BISCA.flip(game, host.secret);
      else BISCA.advance(game);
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
    const phase = game.phase;
    if (phase === "over" || phase === "done") later(pace(4600), step);
    else if (phase === "flip") later(pace(1500), step);
    else if (phase === "trick") later(pace((game.cards === 1 ? 4700 : 1700) + (game.trick.some((q) => q.card === BISCA.ACE) ? 600 : 0)), step);
    else if (phase === "play" && game.played.length === 0) later(pace(1300), step); // si leggono le dichiarazioni
    else later(pace(300), step);
  }

  // Ultima carta in mano: non c'è niente da scegliere, va giù da sola (tranne l'asso di denari)
  function lastCard(id) {
    const game = host.game;
    if (game.phase !== "play") return -1;
    const hole = host.secret.holes[id];
    return hole.length === 1 && hole[0] !== BISCA.ACE ? hole[0] : -1;
  }

  function askPlayer() {
    const id = host.game.players[host.game.turn].id;
    const only = lastCard(id);
    if (only >= 0) {
      host.controller = "auto";
      later(pace(650), () => applyMove("play", only));
      return;
    }
    if (isCpu(id)) {
      host.controller = "cpu";
      later(pace(750 + Math.random() * 900), () => botPlays(id));
      return;
    }
    host.controller = "human";
    clearTimeout(host.timer);
    if (!net) return; // da soli non c'è fretta
    later(TURN_MS + LATE_MS, () => {
      host.misses[id] = (host.misses[id] || 0) + 1;
      if (host.misses[id] >= 2) host.auto[id] = true;
      botPlays(id);
    });
  }

  function botPlays(id) {
    const move = BISCA.botMove(host.game, BISCA.seenBy(host.game, host.secret, id));
    applyMove(move.type, move.v);
  }

  function applyMove(type, v) {
    const { game, secret } = host;
    const done = type === "bid" ? BISCA.bid(game, v) : BISCA.play(game, secret, v % HIGH, v >= HIGH);
    if (!done) return;
    host.controller = "";
    host.turnNo++;
    publish();
    waitNext();
  }

  // Mossa di una persona, mia o arrivata dalla rete
  function playerMove(id, turnId, type, v) {
    if (!host || host.phase !== "play" || host.skipping) return;
    if (type === "back") {
      if (!host.auto[id]) return;
      host.auto[id] = false;
      host.misses[id] = 0;
      seatsChanged();
      return;
    }
    const game = host.game;
    if (game.turn < 0 || game.players[game.turn].id !== id) return;
    if (turnId !== `${host.epoch}.${game.hand}.${host.turnNo}`) return;
    host.misses[id] = 0;
    applyMove(type, v);
  }

  // Qualcuno si è seduto, alzato o è sparito
  async function seatsChanged() {
    if (!host || host.skipping) return; // alla fine del salto il tavolo si pubblica comunque
    if (host.phase !== "play") {
      publish();
      return;
    }
    const h = host;
    if (net && h.secret) await encryptSeen();
    if (host !== h) return;
    publish();
    // Se era il suo turno, da adesso decide il computer (o di nuovo lui)
    if ((h.controller === "cpu" || h.controller === "human") && h.game.turn >= 0) {
      const should = isCpu(h.game.players[h.game.turn].id) ? "cpu" : "human";
      if (should !== h.controller) askPlayer();
    }
  }

  function changeBots(delta) {
    host.bots = Math.max(0, Math.min(botPool().length, Math.min(host.bots, botPool().length) + delta));
    publish();
  }

  function setLives(lives) {
    if (!host || host.phase !== "lobby") return;
    host.lives = lives;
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

  // Ogni giocatore riceve quello che può vedere chiuso con una chiave che ha solo il suo telefono:
  // le sue carte, oppure nella mano da 1 le carte degli altri (mai la sua)
  async function encryptSeen() {
    const h = host;
    const { hand } = h.game;
    for (const id of humans()) {
      const seat = net && net.seats[id];
      if (id === me || !seat || h.encFor[id] === seat.k) continue;
      try {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new TextEncoder().encode(JSON.stringify(BISCA.seenBy(h.game, h.secret, id)));
        const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await sharedKey(seat.k), data);
        if (!net || host !== h || h.game.hand !== hand) return;
        h.enc[id] = `${b64(iv)}.${b64(box)}`;
        h.encFor[id] = seat.k;
      } catch (err) {
        console.warn("[BISCA] Carte non cifrate per", id, err);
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
      console.warn("[BISCA] Carte non lette:", err);
    }
  }

  // POST che vale come PUT: il browser non deve chiedere prima il permesso e la mossa arriva subito
  const put = (path, body) =>
    ONLINE.request(`${net.url}/bisca/${path}.json?x-http-method-override=PUT`, { method: "POST", body: JSON.stringify(body) });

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
    const all = (await ONLINE.request(`${n.url}/bisca.json`)) || {};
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
    playerMove(id, m.g, m.a, m.v);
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
    const es = new EventSource(`${net.url}/bisca.json`);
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
    ONLINE.setAtTable("bisca");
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
        fetch(`${n.url}/bisca/${path}.json`, { method: "DELETE", keepalive: true }).catch(() => {});
      } catch (e) {}
    };
    drop(`posti/${me}`);
    drop(`mosse/${me}`);
    // Ultimo ad alzarsi: sparecchia
    const others = IDS.some((id) => id !== me && n.seats[id] && now() - n.seats[id].seenAt < SEAT_GONE_MS);
    if (!others) drop("tavolo");
  }

  async function sendMove(type, v = 0) {
    const turnId = view.turnId;
    if (host) {
      playerMove(me, turnId, type, v);
      return;
    }
    for (let i = 0; i < 4 && net && view && (view.turnId === turnId || type === "back"); i++) {
      try {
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
  window.addEventListener("pagehide", () => { if (active && net) closeBisca(); });

  // ----------------------------------------
  // 4. COSA È CAMBIATO: animazioni e suoni
  // ----------------------------------------
  // side: da che parte della faccia sta il numero delle prese (verso il centro)
  const SLOTS = {
    A: { x: 36, y: 153, side: 1 },
    B: { x: 87, y: 81, side: 1 },
    C: { x: 180, y: 58, side: 1 },
    D: { x: 240, y: 58, side: 1 },
    E: { x: 300, y: 58, side: -1 },
    F: { x: 393, y: 81, side: -1 },
    G: { x: 444, y: 153, side: -1 }
  };
  const LAYOUTS = ["", "D", "BF", "BDF", "ACEG", "ABDFG", "ABCEFG"];
  const MY_SLOT = { x: 40, y: 230, side: 1 };
  const FACE = 20;                                 // raggio delle facce
  const ROW = { y: 106, w: 29, h: 54, gap: 33 };   // carte giocate, in fila al centro
  const HAND = { y: 207, w: 42, h: 78, gap: 48 };  // le mie carte
  const FRONT = { w: 24, h: 44 };                  // carta in fronte
  const SECRET = { x: 90, y: 207, w: 42, h: 78 };  // la mia, che non posso vedere

  // Io sto sempre in basso, gli altri in senso orario partendo da sinistra
  function slotOf(id, v = view) {
    const players = v.game.players;
    const n = players.length;
    const base = Math.max(0, players.findIndex((p) => p.id === me));
    const pos = (players.findIndex((p) => p.id === id) - base + n) % n;
    return pos === 0 ? MY_SLOT : SLOTS[LAYOUTS[n - 1][pos - 1]];
  }

  function rowX(i) {
    const n = view.game.players.filter((p) => !p.out || (view.game.result && view.game.result.out.includes(p.id))).length;
    return 240 - (n * ROW.gap - (ROW.gap - ROW.w)) / 2 + i * ROW.gap;
  }

  // Mano da 1: le carte degli altri le so già, la mia resta coperta e si gira per ultima
  const SUSPENSE_MS = 1100;
  const TURN_CARD_MS = 380;

  function receive(next) {
    const prev = view;
    view = next;
    notice = "";
    const g1 = next.game;
    const g0 = prev && prev.game;
    if (!g1) {
      askAce = false;
      fx = newFx();
      return;
    }
    if (!g0 || g0.hand !== g1.hand || prev.f === "lobby") {
      const fresh = g1.phase === "bid" && g1.players.every((p) => p.bid === null);
      const wait = fresh && g1.hand === 1 && prev && prev.f !== "play" ? INTRO_MS : 0;
      if (!host) mine = noCards(); // le mie carte nuove arrivano cifrate tra un attimo
      fx.said = {};
      fx.laid = g1.trick.map(() => -9999);
      fx.sweep = null;
      fx.handX = {};
      fx.turnMine = -9999;
      fx.aceAt = -9999;
      fx.resultAt = 0;
      fx.sparked = false;
      if (wait) startIntro();
      fx.dealAt = fresh ? now() + wait + 500 : -9999;
      if (fresh) {
        for (let i = 0; i < g1.cards; i++) setTimeout(() => { if (active) beep(900, 0.02, "triangle", 0.04); }, wait + 500 + i * 130);
        setTimeout(() => {
          if (active && view && view.game && view.game.hand === g1.hand) {
            showBanner(g1.cards === 1 ? "CARTA IN FRONTE!" : `MANO DA ${g1.cards} CARTE`);
          }
        }, wait);
      }
    } else {
      g1.players.forEach((p, i) => {
        if (p.bid === null || g0.players[i].bid !== null) return;
        fx.said[p.id] = now();
        beep(420 + p.bid * 90, 0.07, "triangle", 0.07);
      });
      if (g1.trick.length > g0.trick.length) {
        if (g1.cards === 1 && g1.trick.some((q) => q.id === me)) {
          const wait = g1.trick.length * 130 + 300;
          fx.turnMine = now() + wait + SUSPENSE_MS;
          for (let i = 0; i < 8; i++) setTimeout(() => { if (active) beep(120 + i * 7, 0.05, "triangle", 0.05 + i * 0.006); }, wait + i * 130);
          setTimeout(() => { if (active) beep(660, 0.09, "triangle", 0.08); }, wait + SUSPENSE_MS + 150);
        }
        for (let i = g0.trick.length; i < g1.trick.length; i++) {
          const wait = (i - g0.trick.length) * 130;
          fx.laid[i] = now() + wait;
          setTimeout(() => { if (active) beep(230, 0.05, "triangle", 0.09); }, wait + 200);
          const motto = MOTTOS[g1.trick[i].card];
          if (motto) {
            fx.motto = motto;
            fx.mottoAt = (g1.cards === 1 && g1.trick[i].id === me ? fx.turnMine : now() + wait) + 300;
          }
        }
      }
      // L'asso di denari si fa sentire quando tocca il tavolo, o quando nella mano da 1 si sceglie quanto vale
      const ace = g1.trick.findIndex((q) => q.card === BISCA.ACE);
      if (ace >= 0 && g1.phase !== "ace" && (ace >= g0.trick.length || g0.phase === "ace")) {
        playAce(g1.trick[ace].high, ace >= g0.trick.length ? fx.laid[ace] + 300 : Math.max(now() + 150, fx.turnMine + TURN_CARD_MS + 250));
      }
      if (g1.phase === "trick" && g0.phase !== "trick") {
        const wait = Math.max(fx.aceAt + 800 - now(), g0.phase === "flip" ? g1.trick.length * 130 + 500 : 420, fx.turnMine + TURN_CARD_MS + 350 - now());
        fx.trickAt = now() + wait;
        const won = g1.trick[g1.best].id === me;
        setTimeout(() => tune(won ? [587, 784] : [330, 392], 80, "triangle"), wait);
      }
      if (g0.trick.length && !g1.trick.length) {
        fx.sweep = { cards: g0.trick, to: slotOf(g0.trick[g0.best].id), at: now() };
        fx.laid = [];
      }
      if (g1.result && !g0.result) showResult(g1);
    }
    if (next.f === "end" && !fx.endAt) {
      fx.endAt = now();
      overlay = "";
    }
    if (next.turnId !== turnSeen.id) {
      // Prima si guardano le carte che arrivano, poi si sceglie
      // e i numeri si toccano solo quando la scritta "MANO DA..." è sparita
      const dealt = g1.phase === "bid" ? fx.dealAt + Math.max(g1.cards * 130 + 350, BANNER_MS - 500) : 0;
      const shown = g1.phase === "ace" ? fx.turnMine + TURN_CARD_MS + 200 : 0;
      turnSeen = { id: next.turnId, at: Math.max(now(), fx.introAt + INTRO_MS, dealt, shown) };
      askAce = false;
      if (isMyTurn()) {
        focusId = "";
        if (!introOn()) setTimeout(() => tune([660, 880], 90, "triangle"), shown ? Math.max(0, turnSeen.at - now()) : 0);
      }
    }
  }

  // Asso di denari: alto è un colpo sul tavolo con lampo d'oro e monete, basso si affloscia
  function playAce(high, at) {
    fx.aceAt = at;
    const wait = at - now();
    if (high) {
      setTimeout(() => { if (active) beep(62, 0.28, "triangle", 0.2); }, wait);
      setTimeout(() => { if (active) beep(95, 0.12, "square", 0.05); }, wait);
      setTimeout(() => tune([784, 988, 1175, 1568], 60, "triangle"), wait + 60);
    } else [294, 277, 262, 196].forEach((f, i) => setTimeout(() => { if (active) beep(f, i === 3 ? 0.3 : 0.12, "triangle", 0.08); }, wait + 80 + i * 140));
    setTimeout(() => {
      const i = active && view && view.game ? view.game.trick.findIndex((q) => q.card === BISCA.ACE) : -1;
      if (i < 0) return;
      const x = rowX(i) + ROW.w / 2;
      if (high) for (let k = 0; k < 14; k++) fx.bits.push(coinBit(x, ROW.y + 24, (Math.random() - 0.5) * 260, -70 - Math.random() * 120));
    }, wait);
  }

  // Secondi dal risultato: quando si spezzano i cuori e quanto ci mettono a cadere
  const BREAK_AT = 0.45;
  const BREAK_S = 0.75;

  function showResult(game) {
    fx.resultAt = now() + 350;
    fx.sparked = false;
    const lost = game.result.lost[me];
    setTimeout(() => {
      if (lost === 0) tune([523, 659, 784], 80);
      else if (lost > 0) tune([330, 262, 196], 110, "sawtooth");
    }, 400);
    // Il rumore dei cuori che si spezzano
    if (Object.values(game.result.lost).some((n) => n > 0)) {
      [[190, 0], [120, 70]].forEach(([freq, more]) => setTimeout(() => { if (active) beep(freq, 0.07, "square", 0.05); }, 350 + BREAK_AT * 1000 + more));
    }
    if (game.result.saved.length > 1) setTimeout(() => { if (active) showBanner("SPAREGGIO: UNA VITA A TESTA!"); }, 2300);
  }

  const introOn = () => now() < fx.introAt + INTRO_MS;

  function startIntro() {
    fx.introAt = now();
    for (let i = 0; i < 9; i++) setTimeout(() => { if (active) beep(110 + (i % 2) * 12, 0.05, "triangle", 0.08); }, 350 + i * 130);
    setTimeout(() => tune([392, 494, 587, 784], 110), INTRO_MS - 850);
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

  function myCards() {
    const game = view && view.game;
    if (!game || mine.hand !== game.hand) return [];
    return mine.cards.filter((card) => !game.played.includes(card));
  }

  function isMyTurn() {
    if (!view || view.f !== "play" || !view.game || view.game.turn < 0) return false;
    const { game } = view;
    if (game.players[game.turn].id !== me || view.cpu.includes(me) || sentTurn === view.turnId) return false;
    if (game.phase !== "play") return true;
    // L'ultima carta va giù da sola
    const hand = myCards();
    return hand.length > 1 || hand[0] === BISCA.ACE;
  }

  function choose(type, v) {
    // Un tocco partito un attimo prima che toccasse a me non deve valere
    if (!isMyTurn() || now() - turnSeen.at < 300) return;
    if (type === "play" && v === BISCA.ACE && !askAce && view.game.phase === "play") {
      askAce = true;
      focusId = "high";
      return;
    }
    sentTurn = view.turnId;
    askAce = false;
    sendMove(type, v);
  }

  function btn(id, label, x, y, w, h, tone, action, sub = "") {
    return { id, label, x, y, w, h, tone, action, sub, disabled: !action };
  }

  function getButtons() {
    if (view && introOn()) return [];
    if (overlay === "help") {
      return [btn("close", "HO CAPITO", 175, 254, 130, 28, "green", () => { overlay = ""; })];
    }
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 112, 150, 120, 34, "green", () => { overlay = ""; }),
        btn("quit", "MI ALZO", 248, 150, 120, 34, "red", closeBisca)
      ];
    }
    const list = [];
    if (!view) {
      if (notice) list.push(btn("quit", "ESCI", 180, 168, 120, 34, "red", closeBisca));
      return list;
    }
    list.push(btn("help", "?", 388, 4, 26, 22, "dark", () => { overlay = "help"; }));
    list.push(btn("exit", "ESCI", 420, 4, 54, 22, "red", askQuit));
    if (view.f === "lobby") return [...lobbyButtons(), ...list];
    if (view.f === "end") {
      if (!endReady()) return [];
      const again = host
        ? btn("again", "ALTRA PARTITA", 96, 238, 164, 38, "green", backToLobby)
        : btn("again", `ASPETTA ${nameOf(view.host).toUpperCase()}`, 96, 238, 164, 38, "green", null);
      return [again, btn("quit", "ESCI", 272, 238, 112, 38, "red", closeBisca), ...list.slice(0, 1)];
    }
    const p = myPlayer();
    if (p && !p.out && view.cpu.includes(me)) {
      return [btn("back", "SONO TORNATO", 150, 164, 180, 30, "green", () => sendMove("back")), ...list];
    }
    if (p && p.out && onlyBots() && now() - fx.bannerAt > BANNER_MS && !(view.game.result && view.game.result.out.includes(me))) {
      return [btn("skip", "SALTA ALLA FINE", 175, 254, 170, 28, "green", skipToEnd), ...list];
    }
    if (!isMyTurn() || now() < turnSeen.at) return list;
    if (view.game.phase === "bid") return [...bidButtons(), ...list];
    if (view.game.phase === "ace") return [...aceButtons(), ...list];
    return [...(askAce ? aceButtons() : []), ...handButtons(), ...list];
  }

  function lobbyButtons() {
    if (!host) return [];
    const total = view.seats.length + view.cpu.length;
    const pool = botPool().length;
    const list = [
      btn("start", "INIZIA", 268, 238, 188, 36, "green", total >= 2 ? startMatch : null),
      btn("less", "- COMPUTER", 24, 238, 110, 36, "blue", view.cpu.length > 0 ? () => changeBots(-1) : null),
      btn("more", "+ COMPUTER", 142, 238, 110, 36, "blue", view.cpu.length < pool ? () => changeBots(1) : null)
    ];
    for (let v = BISCA.MIN_LIVES; v <= BISCA.MAX_LIVES; v++) {
      list.push(btn(`lives${v}`, String(v), 146 + (v - 1) * 54, 70, 46, 26, view.lives === v ? "gold" : "dark", () => setLives(v)));
    }
    return list;
  }

  function bidButtons() {
    const { game } = view;
    const ban = BISCA.forbidden(game);
    const w = 36;
    const gap = 6;
    const left = 240 - ((game.cards + 1) * (w + gap) - gap) / 2;
    return Array.from({ length: game.cards + 1 }, (_, n) =>
      btn(`bid${n}`, String(n), left + n * (w + gap), 126, w, 36, "gold", n === ban ? null : () => choose("bid", n)));
  }

  function aceButtons() {
    return [
      btn("high", "LA PIÙ ALTA", 92, 172, 144, 27, "green", () => choose("play", HIGH)),
      btn("low", "LA PIÙ BASSA", 244, 172, 144, 27, "red", () => choose("play", BISCA.ACE))
    ];
  }

  // Le carte in mano sono pulsanti: si toccano e vanno sul tavolo
  function handButtons() {
    const hand = myCards();
    return hand.map((card, i) => btn(`card${card}`, "", handX(i, hand.length), HAND.y, HAND.w, HAND.h, "card", () => choose("play", card)));
  }

  const handX = (i, n) => 240 - (n * HAND.gap - (HAND.gap - HAND.w)) / 2 + i * HAND.gap;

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
    else closeBisca();
  }

  function moveFocus(dir) {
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
    if (view && view.f === "play" && introOn()) return;
    if (action === "a") {
      if (focusId) press(focusId);
    } else if (action === "b") {
      if (overlay) overlay = "";
      else if (askAce) {
        askAce = false;
        focusId = `card${BISCA.ACE}`;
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
    if (!action || e.repeat) return;
    handle(action);
  }, true);

  document.querySelectorAll("[data-action]").forEach((el) => {
    const action = el.dataset.action;
    el.addEventListener("pointerdown", (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      initAudio();
      if (action === "menu") return;
      el.classList.add("active");
      handle(action);
    }, true);
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => el.addEventListener(type, () => {
      if (active) el.classList.remove("active");
    }, true));
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    e.preventDefault();
    initAudio();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const hit = getButtons().find((b) => x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 2 && y <= b.y + b.h + 2);
    if (!hit) return;
    if (!hit.disabled) focusId = hit.id;
    press(hit.id);
  });

  // ----------------------------------------
  // 6. DISEGNO
  // ----------------------------------------
  const TONES = {
    green: ["#0a9d74", "#06d6a0", "#065f46"], red: ["#b3273f", "#ef476f", "#651427"],
    gold: ["#d99a1c", "#ffd166", "#7a5207"], blue: ["#22618f", "#4cc9f0", "#143a57"], dark: ["#2b2d42", "#8d99ae", "#14151f"]
  };
  const ease = (k) => k * k * (3 - 2 * k);
  const clamp = (k) => Math.max(0, Math.min(1, k));

  function drawButton(b) {
    if (b.tone === "card") return; // le carte le disegna drawMyHand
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
    const size = b.label.length === 1 && b.h > 25 ? 19 : b.h >= 34 ? 13 : b.h >= 28 ? 12 : 10;
    ART.text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 - 1 + size * 0.34, size, "#fdfcf8", "center", b.w - 8);
    if (b.disabled && b.id.startsWith("bid")) {
      // Numero vietato: barrato
      c.strokeStyle = "#ef476f";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(b.x + 7, b.y + b.h - 8);
      c.lineTo(b.x + b.w - 7, b.y + 6);
      c.stroke();
    }
    c.restore();
  }

  // La presa è decisa ma sullo schermo non si vede ancora: i numeri non devono anticiparla
  const pending = () => view.game.phase === "trick" && now() <= fx.trickAt;
  const tookBy = (p) => p.took - (pending() && view.game.trick[view.game.best].id === p.id ? 1 : 0);

  // Mancano più prese delle carte che restano (quella appena giocata conta ancora)
  function tooLate(p) {
    const { game } = view;
    const open = (game.phase !== "trick" || pending()) && game.trick.some((q) => q.id === p.id) ? 1 : 0;
    return p.bid - tookBy(p) > p.left + open;
  }

  // Quante prese ha detto e quante ne ha fatte: verde se è giusto così, rosso se ha già sbagliato
  function bidTone(p) {
    const took = tookBy(p);
    if (took === p.bid) return ["#06d6a0", "#08382c"];
    if (took > p.bid || tooLate(p)) return ["#ef476f", "#fdfcf8"];
    return ["#fff3cf", "#11111e"];
  }

  // Targhetta accanto alla faccia: prima quante prese dice, poi quante ne ha fatte
  function drawBadge(p, x, y, t) {
    if (p.bid === null) return;
    const pop = 1 + Math.max(0, 1 - (t - (fx.said[p.id] || -9999)) / 260) * 0.9;
    const bidding = view.game.phase === "bid";
    const [bg, fg] = bidding ? ["#fff3cf", "#11111e"] : bidTone(p);
    c.save();
    c.translate(x, y);
    c.scale(pop, pop);
    c.fillStyle = "#11111e";
    ART.roundRect(c, -18.5, -13.5, 37, 28, 5);
    c.fill();
    c.fillStyle = bg;
    ART.roundRect(c, -17, -12, 34, 25, 4);
    c.fill();
    ART.text(c, bidding ? "DICE" : "PRESE", 0, -4.6, 7.5, fg);
    ART.text(c, bidding ? String(p.bid) : `${tookBy(p)}/${p.bid}`, 0, 9.6, bidding ? 18 : 16.5, fg);
    c.restore();
  }

  function drawPlate(p, x, y, hot, s) {
    c.fillStyle = "rgba(17, 11, 14, 0.94)";
    ART.roundRect(c, x - 31, y, 62, 23, 5);
    c.fill();
    if (hot) {
      c.strokeStyle = "#06d6a0";
      c.lineWidth = 1.5;
      c.stroke();
    }
    ART.text(c, nameOf(p.id).toUpperCase() + (view.cpu.includes(p.id) ? " CPU" : ""), x, y + 10, 10, "#fdfcf8", "center", 58);
    const lost = s >= 0 ? view.game.result.lost[p.id] : 0;
    if (p.out && !(lost && s < 1.5)) {
      ART.text(c, `${p.place}° POSTO`, x, y + 19.5, 9.5, "#8d99ae", "center", 58);
      return;
    }
    CARDS.drawLives(c, p.lives, view.game.lives, x, y + 17, 7, lost, clamp((s - BREAK_AT) / BREAK_S));
  }

  function drawPlayer(p, i, t) {
    const { game } = view;
    const slot = slotOf(p.id);
    const bottom = slot === MY_SLOT;
    const onTurn = game.turn === i && !(game.phase === "ace" && t < turnSeen.at); // non svela l'asso prima che si giri
    const { result } = game;
    // Prima che compaia il risultato i cuori sono ancora interi
    const s = result && result.lost[p.id] !== undefined ? Math.max(0, (t - fx.resultAt) / 1000) : -1;
    const lost = s >= 0 ? result.lost[p.id] : 0;
    const exact = s > 0 && lost === 0;
    const took = game.phase === "trick" && t > fx.trickAt && game.trick[game.best].id === p.id;
    let time = null;
    if (onTurn && view.limit && !view.cpu.includes(p.id)) time = Math.max(0, 1 - (t - turnSeen.at) / view.limit);
    const shake = lost > 0 && s > BREAK_AT && s < BREAK_AT + 0.4 ? Math.sin(s * 60) * 3 * (1 - (s - BREAK_AT) / 0.4) : 0;
    const hop = exact && s < 1 ? Math.abs(Math.sin(s * Math.PI * 2)) * 5 * (1 - s) : 0;
    if (fx.dark > 0 && !p.out && !bottom) CARDS.drawBeam(c, slot.x, slot.y, fx.dark);
    if (exact) ART.drawRays(c, slot.x, slot.y, 54, t / 1000, clamp(Math.min(s * 4, (2.4 - s) * 2)));
    if (!p.out && !bottom && game.cards > 1) drawFan(p, i, slot, t);
    // Chi è eliminato scivola via e resta la sedia
    const gone = p.out ? (s < 0 ? 1 : clamp((s - 1.5) / 0.6)) : 0;
    if (gone > 0) CARDS.drawChair(c, slot.x, slot.y);
    if (gone < 1) {
      c.save();
      c.globalAlpha = 1 - gone;
      ART.drawPortrait(c, p.id, slot.x + shake, slot.y - hop + gone * 16, FACE, {
        time, ring: exact || took ? "#06d6a0" : lost && s > 0 ? "#ef476f" : onTurn ? "#fdfcf8" : "#c9962f"
      });
      c.restore();
    }
    drawPlate(p, slot.x, slot.y + FACE + 2, onTurn || took || exact, s);
    // Le mie prese sono già scritte grandi in basso a destra
    if (!bottom && (!p.out || (s >= 0 && s < 1.5))) drawBadge(p, slot.x + slot.side * 41, slot.y + 4, t);
    if (!p.out && !bottom && game.cards === 1) drawFront(p, i, slot, t);

    // Chi dà le carte parla per ultimo
    if (game.dealer === i && !p.out) {
      const dx = slot.x - slot.side * 19;
      const dy = slot.y + 14;
      c.fillStyle = "#11111e";
      c.beginPath();
      c.arc(dx, dy + 1, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fdfcf8";
      c.beginPath();
      c.arc(dx, dy, 6.4, 0, Math.PI * 2);
      c.fill();
      ART.text(c, "M", dx, dy + 3, 9, "#a3222f");
    }

    if (s > 0 && s < 3.6) {
      const up = ease(clamp(s / 0.35));
      const y = slot.y - 21 - up * 4;
      c.save();
      c.globalAlpha = Math.min(1, (3.6 - s) * 3) * up;
      if (lost && s < BREAK_AT + BREAK_S) CARDS.drawBreak(c, slot.x, slot.y, 27 * (1.25 - 0.25 * up), clamp((s - BREAK_AT) / BREAK_S));
      if (p.out) ART.pill(c, "FUORI!", slot.x, y, 12, "#fdfcf8", "#b3273f", "#11111e");
      else if (lost) {
        ART.pill(c, `-${lost}  `, slot.x, y, 13, "#fdfcf8", "#b3273f", "#11111e");
        CARDS.drawHeart(c, slot.x + 9, y, 9, true);
      } else ART.pill(c, "ESATTO!", slot.x, y, 11, "#08382c", "#06d6a0", "#11111e");
      c.restore();
    }
  }

  // Mano da 1: la carta in fronte
  function drawFront(p, i, slot, t) {
    const { game } = view;
    const since = t - fx.dealAt - i * 60;
    const k = clamp(since / 300);
    if (k <= 0 || p.left === 0) return;
    const known = mine.hand === game.hand ? mine.others[p.id] : undefined;
    const card = known === undefined ? -1 : known;
    const x = 240 + (slot.x - FRONT.w / 2 - 240) * ease(k);
    const y = 110 + (slot.y - 8 - FRONT.h - 110) * ease(k);
    CARDS.drawCard(c, card, x, y, FRONT.w, FRONT.h, { flip: card < 0 ? 0 : clamp((since - 420) / 220) });
  }

  // Le carte coperte degli altri spuntano da dietro la faccia
  function drawFan(p, i, slot, t) {
    const since = t - fx.dealAt - i * 25;
    for (let n = 0; n < p.left; n++) {
      const k = clamp((since - n * 130) / 260);
      if (k <= 0) continue;
      const mid = n - (p.left - 1) / 2;
      const x = 240 + (slot.x + slot.side * 27 + mid * 4.4 - 6 - 240) * ease(k);
      const y = 110 + (slot.y - 27 + Math.abs(mid) * 0.9 - 110) * ease(k);
      CARDS.drawCard(c, -1, x, y, 12, 22, { angle: mid * 0.13 });
    }
  }

  function drawMyHand(t) {
    const { game } = view;
    const p = myPlayer();
    if (!p || p.out) return;
    if (game.cards === 1) {
      if (p.left && t > fx.dealAt) {
        const k = ease(clamp((t - fx.dealAt) / 300));
        const glow = 0.45 + Math.sin(t / 320) * 0.25;
        CARDS.drawCard(c, -1, 240 + (SECRET.x - 240) * k, 90 + (SECRET.y - 90) * k, SECRET.w, SECRET.h, { glow: GOLD, halo: glow });
        if (k === 1) {
          const y = SECRET.y + SECRET.h / 2;
          c.fillStyle = "#11111e";
          c.beginPath();
          c.arc(SECRET.x + SECRET.w / 2, y, 17, 0, Math.PI * 2);
          c.fill();
          ART.text(c, "?", SECRET.x + SECRET.w / 2, y + 9.5, 29, GOLD);
        }
        ART.text(c, "Questa ce l'hai in fronte:", 258, 243, 11.5, "#fdfcf8");
        ART.text(c, "la vedono tutti tranne te", 258, 259, 11, "#cfd3e6");
      }
      return;
    }
    const hand = myCards();
    const myTurn = isMyTurn() && game.phase === "play" && !overlay;
    hand.forEach((card, i) => {
      const since = t - fx.dealAt - i * 130;
      const k = ease(clamp(since / 300));
      if (since <= 0) return;
      const goal = handX(i, hand.length);
      if (fx.handX[card] === undefined) fx.handX[card] = goal;
      fx.handX[card] += (goal - fx.handX[card]) * 0.2;
      const chosen = myTurn && (askAce ? card === BISCA.ACE : focusId === `card${card}`);
      const lift = chosen ? 6 : 0;
      const x = 240 - HAND.w / 2 + (fx.handX[card] - 240 + HAND.w / 2) * k;
      const y = 90 + (HAND.y - lift - 90) * k;
      CARDS.drawCard(c, card, x, y, HAND.w, HAND.h, {
        flip: clamp((since - 260) / 220), dim: myTurn && askAce && !chosen ? 0.5 : 0,
        glow: chosen ? "#fdfcf8" : ""
      });
    });
  }

  function drawTrick(t) {
    const { game } = view;
    if (fx.sweep) {
      // La presa vola verso chi l'ha vinta
      const k = (t - fx.sweep.at) / 380;
      if (k >= 1) fx.sweep = null;
      else {
        fx.sweep.cards.forEach((q, i) => {
          const x = rowX(i) + (fx.sweep.to.x - ROW.w / 2 - rowX(i)) * ease(k);
          const y = ROW.y + (fx.sweep.to.y - ROW.h / 2 - ROW.y) * ease(k);
          CARDS.drawCard(c, q.card, x, y, ROW.w, ROW.h, { scale: 1 - k * 0.55 });
        });
      }
    }
    // Chi sta vincendo si illumina solo quando la sua carta è arrivata
    const last = (q) => game.cards === 1 && q.id === me; // la mia carta in fronte, ancora coperta
    const landed = game.trick.map((q, i) => (last(q) ? t > fx.turnMine + TURN_CARD_MS : t - (fx.laid[i] || -9999) > 300));
    let best = -1;
    game.trick.forEach((q, i) => {
      if (!landed[i]) return;
      if (best < 0 || BISCA.power(q.card, q.high) > BISCA.power(game.trick[best].card, game.trick[best].high)) best = i;
    });
    // Secondi da quando l'asso di denari ha detto quanto vale
    const aceAt = game.trick.findIndex((q) => q.card === BISCA.ACE);
    const aceS = aceAt >= 0 && game.phase !== "ace" ? (t - fx.aceAt) / 1000 : -1;
    const slam = aceS >= 0 && game.trick[aceAt].high ? aceS : -1;
    if (slam >= 0 && slam < 1.6) {
      const x = rowX(aceAt) + ROW.w / 2;
      const y = ROW.y + ROW.h / 2;
      ART.drawRays(c, x, y, 70 + 50 * clamp(slam / 0.25), slam * 1.2, clamp((1.6 - slam) / 0.7));
      if (slam < 0.5) {
        c.strokeStyle = `rgba(255, 224, 138, ${1 - slam / 0.5})`;
        c.lineWidth = 5 * (1 - slam / 0.5) + 0.5;
        c.beginPath();
        c.ellipse(x, y + 8, 24 + slam * 260, 16 + slam * 130, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    game.trick.forEach((q, i) => {
      const k = clamp((t - (fx.laid[i] || -9999)) / 300);
      const from = slotOf(q.id);
      const x = rowX(i);
      const lead = i === best;
      const waiting = game.phase === "ace" && q.card === BISCA.ACE && landed[i];
      const turn = last(q) ? clamp((t - fx.turnMine) / TURN_CARD_MS) : 1;
      // Nell'attesa la mia carta si solleva piano
      const rise = last(q) && turn < 1 ? clamp((t - fx.turnMine + SUSPENSE_MS) / SUSPENSE_MS) : 0;
      const isAce = i === aceAt && game.phase !== "ace";
      const limp = isAce && !q.high ? clamp(aceS / 0.55) : 0;
      // L'asso alto arriva dall'alto e picchia, le altre carte sul tavolo saltano
      const big = isAce && q.high && aceS < 0 ? clamp(1 + aceS / 0.25) : slam >= 0 && isAce ? clamp(1 - slam / 0.12) : 0;
      const jump = slam >= 0 && slam < 0.35 && !isAce ? Math.sin((slam / 0.35) * Math.PI) * 7 : 0;
      const fx0 = from !== MY_SLOT ? from.x : game.cards > 1 ? 240 : SECRET.x + SECRET.w / 2;
      CARDS.drawCard(c, q.card, fx0 - ROW.w / 2 + (x - fx0 + ROW.w / 2) * ease(k), from.y - 30 + (ROW.y - from.y + 30) * ease(k) - (lead ? 3 : 0) - jump, ROW.w, ROW.h, {
        glow: waiting ? "#4cc9f0" : limp ? "" : lead ? GOLD : rise > 0 ? "#fdfcf8" : "", limp,
        halo: slam >= 0 && isAce ? clamp(1.6 - slam) : rise * 0.8, flip: turn, scale: 1 + rise * 0.18 + big * 0.5,
        dim: game.phase === "trick" && t > fx.trickAt && !lead ? 0.65 : 0
      });
      if (k < 1) return;
      ART.text(c, nameOf(q.id).toUpperCase(), x + ROW.w / 2, ROW.y + ROW.h + 8.5, 8, lead || fx.dark > 0.5 ? "#fff3cf" : "#2b160c", "center", ROW.gap - 1);
      if (q.card === BISCA.ACE && landed[i] && !waiting) ART.pill(c, q.high ? "ALTO" : "BASSO", x + ROW.w / 2, ROW.y + ROW.h - 6, 7.5, "#fdfcf8", q.high ? "#0a7d5c" : "#b3273f");
    });
    if (game.phase === "trick" && t > fx.trickAt) {
      ART.drawCrown(c, rowX(game.best) + ROW.w - 2, ROW.y - 1 + Math.sin(t / 160) * 0.8, 12);
    }
  }

  function drawInfo() {
    const { game } = view;
    const sum = BISCA.bidSum(game);
    c.fillStyle = "rgba(17, 13, 16, 0.88)";
    ART.roundRect(c, 6, 4, 112, 26, 4);
    c.fill();
    ART.text(c, game.cards === 1 ? "MANO DA 1" : `MANO DA ${game.cards}`, 12, 15, 10, GOLD, "left", 100);
    ART.text(c, `dichiarate ${sum} su ${game.cards}`, 12, 26, 8.5, "#cfd3e6", "left", 102);
  }

  // Riquadro in basso a destra: come sto andando io
  function drawMyScore(t) {
    const { game } = view;
    const p = myPlayer();
    if (!p || p.out || game.phase === "over" || game.phase === "done") return;
    const x = 424;
    if (p.bid === null) {
      ART.text(c, "Il seme più forte", x, 216, 8.5, "#cfd3e6", "center", 98);
      [0, 1, 2, 3].forEach((s) => {
        CARDS.drawSuit(c, s, x - 36 + s * 24, 234, 19);
        if (s < 3) ART.text(c, ">", x - 24 + s * 24, 238, 11, GOLD);
      });
      ART.text(c, "poi conta il numero", x, 258, 8.5, "#cfd3e6", "center", 98);
      return;
    }
    const need = p.bid - tookBy(p);
    const waiting = game.cards === 1 && (game.phase !== "trick" || pending()); // la mia carta è ancora coperta
    const [bg] = bidTone(p);
    ART.text(c, "LE TUE PRESE", x, 218, 9.5, "#cfd3e6", "center", 98);
    ART.text(c, `${tookBy(p)} SU ${p.bid}`, x, 242, 23, waiting ? "#fff3cf" : bg, "center", 98);
    const line = waiting ? "vediamo..." : need > 0 && p.left === 0 && game.phase === "trick" && !pending() ? "hai sbagliato!" : need === 0 ? (p.left ? "basta così!" : "giusto!") : need < 0 ? `${-need} di troppo` : tooLate(p) ? "non ci arrivi più" : need === 1 ? "ne manca 1" : `ne mancano ${need}`;
    ART.text(c, line, x, 258, 10, "#fdfcf8", "center", 98);
  }

  function drawStatus(t) {
    const { game } = view;
    const p = myPlayer();
    const myTurn = isMyTurn();
    if (myTurn && view.limit) {
      const k = Math.max(0, 1 - (t - turnSeen.at) / view.limit);
      c.fillStyle = k > 0.35 ? "#06d6a0" : k > 0.15 ? GOLD : "#ef476f";
      c.fillRect(0, 198, W * k, 3);
      if (k > 0 && k < 0.2 && t - fx.tickAt > 1000) {
        fx.tickAt = t;
        beep(980, 0.03, "triangle", 0.06);
      }
    }
    if (game.phase === "bid" && t > fx.dealAt + 400) {
      if (myTurn && t > turnSeen.at && t - fx.bannerAt > BANNER_MS) {
        ART.text(c, "QUANTE PRESE FAI?", 241, 118, 14, "#2b160c");
        ART.text(c, "QUANTE PRESE FAI?", 240, 117, 14, "#fff3cf");
        const ban = BISCA.forbidden(game);
        if (ban >= 0) ART.pill(c, `${ban} è vietato: la somma farebbe ${game.cards}`, 240, 176, 9.5, "#fdfcf8", "rgba(17, 13, 16, 0.85)");
      } else if (!myTurn && game.turn >= 0 && t - fx.bannerAt > BANNER_MS) {
        const id = game.players[game.turn].id;
        const dots = ".".repeat(1 + (Math.floor(t / 400) % 3));
        ART.pill(c, id === me ? "Mossa inviata..." : `${nameOf(id)} ci pensa${dots}`, 240, 140, 12, "#fdfcf8", "rgba(17, 13, 16, 0.85)");
      }
    } else if (game.result && t > fx.resultAt && t - fx.bannerAt > 2200) {
      const lost = game.result.lost[me];
      let line = "MANO FINITA";
      if (p && lost === 0) line = `Hai detto ${p.bid} e ne hai fatte ${p.took}: ESATTO!`;
      else if (p && lost > 0) line = `Hai detto ${p.bid} e ne hai fatte ${p.took}: perdi ${lost} ${lost === 1 ? "vita" : "vite"}`;
      ART.pill(c, line, 240, 142, 11, lost === 0 ? "#08382c" : "#fdfcf8", lost === 0 ? "#06d6a0" : lost > 0 ? "#b3273f" : "#11111e", "#11111e");
      if (game.phase === "done") ART.pill(c, "PARTITA FINITA!", 240, 166, 11, "#11111e", GOLD, "#11111e");
    }

    // Una riga sotto le carte giocate
    if (askAce || (myTurn && game.phase === "ace")) {
      if (game.phase === "ace" && t > turnSeen.at) ART.pill(c, "HAI L'ASSO DI DENARI! QUANTO VALE?", 240, 216, 11, "#11111e", GOLD, "#11111e");
    } else if (t > fx.mottoAt && t - fx.mottoAt < 2300 && game.trick.length) {
      ART.pill(c, `«${fx.motto}»`, 240, 182, 10, "#7a1f2e", "#fff3cf", "#7a4a2b");
    } else if (myTurn && game.phase === "play") {
      ART.pill(c, "TOCCA A TE: SCEGLI UNA CARTA", 240, 182, 10.5, "#11111e", GOLD, "#11111e");
    } else if ((game.phase === "play" || game.phase === "ace") && game.turn >= 0 && game.players[game.turn].id !== me) {
      const id = game.players[game.turn].id;
      ART.pill(c, `Tocca ${toName(id)}${game.phase === "ace" ? ": ha l'asso di denari" : ""}`, 240, 182, 10, "#fdfcf8", "rgba(17, 13, 16, 0.85)");
    }

    // Chi non gioca più
    if (!p) ART.text(c, "Stai guardando: giocherai la prossima partita", 240, 246, 11, "#cfd3e6");
    else if (p.out && !(game.result && game.result.out.includes(me))) {
      ART.text(c, `Sei fuori: ${p.place}° posto. Puoi guardare come va a finire`, 260, 240, 10, "#cfd3e6");
      if (host && host.skipping) ART.pill(c, "Finiscono la partita senza di te...", 240, 128, 13, GOLD, "rgba(17, 13, 16, 0.94)", GOLD);
    }
  }

  function drawTable(t) {
    const { game } = view;
    game.players.forEach((p, i) => drawPlayer(p, i, t));
    drawInfo();
    drawTrick(t);
    drawMyHand(t);
    drawMyScore(t);
    drawStatus(t);
    if (game.result && t > fx.resultAt && !fx.sparked) {
      fx.sparked = true;
      Object.entries(game.result.lost).forEach(([id, lost]) => {
        const slot = slotOf(id);
        if (lost === 0) burst(slot.x, slot.y, id === me ? 40 : 14, id === me ? 125 : 80);
      });
    }
  }

  function drawPanel(x, y, w, h, title) {
    c.fillStyle = "rgba(24, 14, 12, 0.94)";
    ART.roundRect(c, x, y, w, h, 8);
    c.fill();
    c.strokeStyle = "#c9962f";
    c.lineWidth = 2;
    c.stroke();
    if (title) ART.text(c, title, x + w / 2, y + 22, 16, GOLD);
  }

  function drawLobby() {
    drawPanel(16, 34, W - 32, 184, "");
    if (net) ART.pill(c, `STANZA ${net.code}`, 60, 17, 11, GOLD, "rgba(17, 13, 16, 0.9)", "#c9962f");
    ART.text(c, "BISCA", W / 2, 60, 22, GOLD);
    [[0, 148], [1, 178], [2, 302], [3, 332]].forEach(([s, x]) => CARDS.drawSuit(c, s, x, 53, s === 0 ? 22 : 25));
    // Chi apre il tavolo ha i cinque pulsanti, gli altri leggono cosa ha scelto
    if (host) ART.text(c, "VITE", 112, 87, 12, "#cfd3e6");
    else {
      ART.text(c, view.lives === 1 ? "Una vita a testa" : `${view.lives} vite a testa`, 200, 87, 12, GOLD);
      CARDS.drawLives(c, view.lives, view.lives, 310, 83, 10);
    }
    const all = [...view.seats, ...view.cpu];
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 60;
      const y = 124;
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
    let hint = "Scegli vite e avversari, poi inizia";
    if (net && host) hint = all.length < 2 ? "Aspetta gli amici, o aggiungi il computer" : "Quando ci siete tutti, premi INIZIA";
    if (!host) hint = `Quando ci siete tutti, ${nameOf(view.host)} fa partire la partita`;
    ART.text(c, hint, W / 2, 231, 10.5, "#fdfcf8");
  }

  // Finale: gli sconfitti vengono buttati sul tavolo uno alla volta, poi cala la carta grande e
  // si gira: chi ha vinto è il re di denari. L'ultimo paga da bere.
  const KING = { x: 240, y: 87, w: 88, h: 163 };
  const FALLEN = { w: 48, h: 89, y: 112 };

  // Quando succede ogni cosa, in secondi dall'inizio del finale
  function endTimes(count) {
    const drop = 0.6 + (count - 1) * 0.24 + 0.45;
    return { drop, flip: drop + 0.85, crown: drop + 1.45, title: drop + 1.75, stamp: drop + 2.3, ready: drop + 2.6 };
  }

  const endReady = () => now() - fx.endAt > endTimes(view.game.players.length).ready * 1000;

  function drawEnd(t) {
    const s = Math.max(0, (t - fx.endAt) / 1000);
    const order = view.game.players.slice().sort((a, b) => a.place - b.place);
    const first = order[0];
    const mineWin = first.id === me;
    const at = endTimes(order.length);
    // Ogni suono e ogni pioggia di monete parte una volta sola
    const cue = (name, when, action) => {
      if (s < when || fx.cues[name]) return;
      fx.cues[name] = true;
      if (s < when + 0.5) action();
    };
    CARDS.drawSpotlight(c, clamp(s / 0.5));
    if (s > at.crown) ART.drawRays(c, KING.x, KING.y, 165, s * 0.35, clamp((s - at.crown) / 0.6) * 0.75);

    // Dall'ultimo al secondo: i migliori restano più vicini al re
    order.slice(1).reverse().forEach((p, i) => {
      const when = 0.6 + i * 0.24;
      const k = clamp((s - when) / 0.32);
      if (k <= 0) return;
      const n = order.length - 2 - i; // non il posto: due eliminati insieme arrivano a pari merito
      const side = n % 2 ? 1 : -1;
      const x = KING.x + side * (82 + Math.floor(n / 2) * 54);
      const e = 1 - (1 - k) * (1 - k);
      const tilt = side * (0.05 + Math.floor(n / 2) * 0.03);
      const cy = FALLEN.y + Math.floor(n / 2) * 4;
      CARDS.drawCard(c, 1, KING.x + (x - KING.x) * e - FALLEN.w / 2, -60 + (cy + 60) * e - FALLEN.h / 2, FALLEN.w, FALLEN.h, {
        angle: tilt + (1 - e) * side * 2.4, scale: 1.35 - 0.35 * e, glow: p.id === me ? "#06d6a0" : "",
        face: CARDS.friendFace(p.id, Math.min(3, p.place - 1), `${p.place}°`, nameOf(p.id))
      });
      cue(`fallen${p.id}`, when + 0.3, () => beep(150 - i * 6, 0.07, "triangle", 0.09));
      if (p.place !== order[order.length - 1].place || s < at.stamp) return;
      // Targhetta sopra la carta di chi è arrivato ultimo
      const hit = clamp((s - at.stamp) / 0.16);
      c.save();
      c.translate(x, cy - FALLEN.h / 2 - 9);
      c.rotate(tilt - 0.12);
      c.scale(2 - hit, 2 - hit);
      c.globalAlpha = hit;
      c.fillStyle = "#b3273f";
      ART.roundRect(c, -27, -12, 54, 24, 3);
      c.fill();
      c.strokeStyle = "#fdfcf8";
      c.lineWidth = 1.2;
      ART.roundRect(c, -25, -10, 50, 20, 2);
      c.stroke();
      ART.text(c, "PAGA", 0, -1.2, 9, "#fdfcf8");
      ART.text(c, "DA BERE", 0, 7.4, 9, "#fdfcf8");
      c.restore();
      cue("stamp", at.stamp + 0.1, () => beep(95, 0.12, "square", 0.06));
    });

    // La carta grande cala coperta, aspetta un attimo e si gira
    if (s > at.drop) {
      const k = clamp((s - at.drop) / 0.35);
      const y = -190 + (KING.y - KING.h / 2 + 190) * k * k;
      CARDS.drawCard(c, 1, KING.x - KING.w / 2, y, KING.w, KING.h, {
        flip: ease(clamp((s - at.flip) / 0.45)), scale: 1 + Math.sin(clamp((s - at.flip) / 0.45) * Math.PI) * 0.06,
        glow: s > at.flip + 0.3 ? GOLD : "", halo: s > at.crown ? 0.6 + Math.sin(t / 320) * 0.25 : 0,
        face: CARDS.friendFace(first.id, 0, "R", "")
      });
      cue("drop", at.drop + 0.35, () => beep(80, 0.16, "triangle", 0.14));
      cue("roll", at.drop + 0.45, () => tune([196, 196, 196, 220, 220], 75, "triangle"));
      cue("flip", at.flip + 0.2, () => beep(660, 0.08, "triangle", 0.07));
    }
    if (s > at.crown) {
      // La corona cade sulla testa e rimbalza
      const fall = clamp((s - at.crown) / 0.32);
      const settle = s - at.crown - 0.32;
      const bounce = settle > 0 && settle < 0.45 ? Math.abs(Math.sin((settle / 0.45) * Math.PI * 2)) * 8 * (1 - settle / 0.45) : 0;
      CARDS.drawCrown(c, KING.x, -30 + 113 * fall * fall - bounce, 42);
      cue("crown", at.crown + 0.32, () => {
        tune(mineWin ? [523, 659, 784, 1046, 784, 1046] : [523, 659, 784], 110);
        burst(KING.x, 70, 26, 150);
        coins(mineWin ? 34 : 18);
      });
    }
    if (s > at.title) {
      const k = ease(clamp((s - at.title) / 0.3));
      c.save();
      c.translate(KING.x, 179);
      c.scale(k, 1);
      CARDS.drawScroll(c, 0, 0, 212, 27, mineWin ? "HAI VINTO TU!" : `VINCE ${nameOf(first.id).toUpperCase()}!`, 19);
      c.restore();
    }
    // Poi qualche moneta ogni tanto, senza coprire la scena
    if (s > at.title && s < at.title + (mineWin ? 9 : 4) && t - (fx.rainAt || 0) > 420) {
      fx.rainAt = t;
      const side = Math.random() * 130;
      fx.bits.push(coinBit(Math.random() < 0.5 ? side : W - side, -8, 0, 40));
    }
  }

  const coinBit = (x, y, vx, vy) => ({ x, y, vx, vy, g: 190, coin: true, size: 8 + Math.random() * 5, spin: Math.random() * 6, life: 6 });

  // Fontana di denari dalla testa del vincitore
  function coins(count) {
    for (let i = 0; i < count; i++) fx.bits.push(coinBit(KING.x, 62, (Math.random() - 0.5) * 330, -90 - Math.random() * 130));
  }

  function drawBits() {
    fx.bits.forEach((b) => {
      if (b.coin) {
        CARDS.drawCoin(c, b.x, b.y, b.size, b.spin);
        return;
      }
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

  // Sipario: si chiude, mostra il titolo con i quattro assi e si riapre sul tavolo
  function drawIntro(t) {
    const s = (t - fx.introAt) / 1000;
    const end = INTRO_MS / 1000;
    const closing = Math.min(1, s / 0.35);
    const opening = clamp((s - (end - 0.75)) / 0.75);
    ART.drawCurtain(c, ease(closing) * (1 - ease(opening)));
    const show = clamp((s - 0.35) / 0.45);
    if (show <= 0 || opening >= 1) return;
    c.save();
    c.globalAlpha = Math.min(1, show * 2) * (1 - Math.min(1, opening * 1.8));
    const spread = 1 - (1 - show) * (1 - show);
    [30, 20, 9, 10, 0].forEach((card, i) => {
      const k = (i - 2) * spread;
      CARDS.drawCard(c, card, 240 - 21 + k * 42, 54 + k * k * 5 + (1 - spread) * 40 - opening * 60, 42, 78, {
        angle: k * 0.14, flip: clamp((s - 0.6 - i * 0.09) / 0.25)
      });
    });
    const pop = s < 1 ? Math.max(0, s - 0.75) / 0.25 : 1 + Math.max(0, 1.15 - s) * 0.8;
    if (pop > 0.05) {
      ART.text(c, "BISCA", 241.5, 187.5, 40 * pop, "#3a0a12");
      ART.text(c, "BISCA", 240, 186, 40 * pop, GOLD);
    }
    const { lives, players } = view.game;
    if (s > 1.1) ART.text(c, `${players.length} GIOCATORI • ${lives} ${lives === 1 ? "VITA" : "VITE"} A TESTA`, 240, 210, 13, "#fdf3d3");
    c.restore();
  }

  function drawHelp() {
    drawPanel(6, 6, W - 12, 244, "COME FUNZIONA");
    const row = (y, title, lines) => {
      ART.text(c, title, 20, y, 11, GOLD, "left", 100);
      lines.forEach((line, i) => ART.text(c, line, 122, y + i * 13, 10, "#fdfcf8", "left", 338));
    };
    ART.text(c, "SEMI", 20, 56, 11, GOLD, "left");
    BISCA.SUITS.forEach((name, s) => {
      const x = 134 + s * 86;
      CARDS.drawSuit(c, s, x, 50, 22);
      ART.text(c, name.toUpperCase(), x, 72, 8.5, "#cfd3e6");
      if (s < 3) ART.text(c, ">", x + 43, 55, 15, GOLD);
    });
    row(92, "CARTE", ["Prima conta il seme, poi il valore:", "Re, Cavallo, Fante, 7, 6, 5, 4, 3, 2, Asso.", "Puoi giocare quella che vuoi."]);
    row(136, "ASSO DENARI", ["Quando lo giochi scegli tu: batte tutte,", "oppure perde contro tutte."]);
    row(168, "PRESE", ["Dici quante ne farai. L'ultimo a parlare non può", "far tornare i conti: qualcuno sbaglia sempre."]);
    row(200, "VITE", ["Ne perdi una per ogni presa di differenza."]);
    row(219, "IN FRONTE", ["Con una carta sola vedi quelle degli altri,", "la tua no."]);
  }

  function drawNotice() {
    drawPanel(70, 84, 340, 128, "");
    const words = (notice || "Mi siedo al tavolo...").split(" ");
    const lines = [""];
    words.forEach((w) => {
      if ((lines[lines.length - 1] + w).length > 44) lines.push("");
      lines[lines.length - 1] += `${w} `;
    });
    lines.forEach((line, i) => ART.text(c, line.trim(), W / 2, 112 + i * 16, 11.5, "#fdfcf8"));
  }

  function loop(t) {
    if (!active) return;
    // Il browser a volte azzera il canvas: la scala si rimette a ogni fotogramma
    c.setTransform(CARDS.SCALE, 0, 0, CARDS.SCALE, 0, 0);
    updateBits(Math.min(0.05, (t - fx.lastT) / 1000 || 0));
    fx.lastT = t;
    // Mano da 1: si abbassano le luci finché non si sa chi ha preso
    const night = view && view.f === "play" && view.game.cards === 1 && !view.game.result && t > fx.dealAt - 300 && !(view.game.phase === "trick" && t > fx.trickAt + 500);
    fx.dark = clamp(fx.dark + (night ? 0.03 : -0.05));
    // Quando si spezza un cuore il tavolo trema un attimo
    const hit = view && view.f === "play" && view.game.result && Object.values(view.game.result.lost).some((n) => n > 0) ? (t - fx.resultAt) / 1000 - BREAK_AT : -1;
    c.save();
    const slam = view && view.f === "play" && view.game.trick.some((q) => q.card === BISCA.ACE && q.high) && view.game.phase !== "ace" ? (t - fx.aceAt) / 1000 : -1;
    if (slam > 0 && slam < 0.25) c.translate(0, Math.sin(slam * 75) * 2.5 * (1 - slam / 0.25));
    if (hit > 0 && hit < 0.3) c.translate(Math.sin(hit * 75) * 2 * (1 - hit / 0.3), 0);
    CARDS.drawRoom(c, t / 1000, fx.dark);
    if (!view) drawNotice();
    else if (view.f === "lobby") drawLobby();
    else if (view.f === "end") drawEnd(t);
    else drawTable(t);
    c.restore();
    if (slam > 0 && slam < 0.4) {
      // Lampo d'oro, morbido: si vede ma non acceca
      const k = 1 - slam / 0.4;
      const x = rowX(view.game.trick.findIndex((q) => q.card === BISCA.ACE)) + ROW.w / 2;
      const g = c.createRadialGradient(x, ROW.y + 27, 8, x, ROW.y + 27, 300);
      g.addColorStop(0, `rgba(255, 236, 170, ${0.7 * k})`);
      g.addColorStop(0.4, `rgba(255, 200, 90, ${0.3 * k})`);
      g.addColorStop(1, "rgba(255, 180, 60, 0)");
      c.save();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    drawBits();
    if (view && view.f === "play" && t - fx.bannerAt < BANNER_MS) {
      c.save();
      c.globalAlpha = Math.min(1, (BANNER_MS - (t - fx.bannerAt)) / 300);
      ART.pill(c, fx.banner, W / 2, 128, 17, GOLD, "rgba(17, 13, 16, 0.94)", GOLD);
      c.restore();
    }
    if (overlay) {
      c.fillStyle = "rgba(5, 5, 12, 0.6)";
      c.fillRect(0, 0, W, H);
    }
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      drawPanel(80, 84, 320, 116, "TI ALZI DAL TAVOLO?");
      ART.text(c, net ? "Il computer gioca al posto tuo finché non torni" : "La partita resta qui: la riprendi al cancello", W / 2, 128, 11, "#cfd3e6");
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      // Se ci sono solo i tasti in alto non ne sceglie nessuno: premere A a vuoto non deve aprirli
      const first = buttons.find((b) => !b.disabled && b.y > 30 && !(view && b.id === "quit"));
      focusId = first ? first.id : "";
    }
    if (!(t - fx.bannerAt < BANNER_MS && view && view.f === "play" && view.game.phase === "bid" && !overlay)) buttons.forEach(drawButton);
    if (view && view.f === "play" && introOn()) drawIntro(t);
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

  function openBisca(saved = null) {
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
    mine = noCards();
    notice = "";
    overlay = "";
    askAce = false;
    sentTurn = "";
    turnSeen = { id: "", at: 0 };
    focusId = "";
    fx = newFx();
    IDS.forEach(ART.getPortrait);
    canvas.style.display = "block";
    rafId = requestAnimationFrame(loop);

    const room = window.ONLINE && ONLINE.getRoom();
    if (!room) {
      if (saved) {
        resumeMatch(saved);
        return;
      }
      host = newHost(null, 0);
      host.bots = Math.min(3, botPool().length);
      publish();
      return;
    }
    joinTable(room).catch((err) => {
      if (!active) return;
      console.warn("[BISCA]", err);
      fail(err.status === 401
        ? "Il tavolo online non è ancora acceso: nel database mancano le regole della bisca."
        : "Non riesco a sedermi al tavolo. Controlla internet e riprova.");
    });
  }

  function closeBisca() {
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
  window.addEventListener("online-room-closed", () => { if (net) closeBisca(); });

  // ----------------------------------------
  // 8. CANCELLO III
  // ----------------------------------------
  EXTRA.setInteract("colosseo", "cancello_arena_3", (game) => {
    const room = window.ONLINE && ONLINE.getRoom();
    if (!isOnline() && state.party.length === 0) {
      game.say("CANCELLO III", [
        "Un tavolo da osteria, due ombre di rosso e un mazzo di trevigiane.",
        "Da solo contro chi giochi? Torna con almeno un amico della compagnia, oppure entra in ONLINE dal titolo."
      ]);
      return;
    }
    const intro = room
      ? "Un tavolo da osteria e un mazzo di trevigiane. Chi è nella stanza può sedersi: da 2 a 7 giocatori."
      : "Un tavolo da osteria e un mazzo di trevigiane. Dici quante prese fai: se sbagli, perdi vite.";
    const saved = room ? null : savedMatch();
    const left = saved && saved.game.players.find((p) => p.id === saved.me).lives;
    const sit = saved
      ? [
        { text: `Riprendo la partita (${left} ${left === 1 ? "vita" : "vite"})`, action: () => openBisca(saved) },
        { text: "Ne comincio un'altra", action: () => openBisca() }
      ]
      : [{ text: "Mi siedo", action: () => openBisca() }];
    game.ask("CANCELLO III • BISCA", saved ? "Le tue carte sono ancora sul tavolo, nessuno ha sbirciato." : intro, [
      ...sit,
      {
        text: "Come si gioca?",
        action: () => game.say("CANCELLO III • BISCA", [
          "Si danno 5 carte, poi 4, 3, 2, 1, e si ricomincia. Prima di giocare ognuno dice quante prese farà. L'ultimo a parlare non può far tornare i conti.",
          "La carta più alta prende. Conta prima il seme: denari, coppe, spade, bastoni. Poi il valore, dal re all'asso. Puoi giocare la carta che vuoi.",
          "L'asso di denari è speciale: quando lo giochi decidi tu se batte tutte o se perde contro tutte.",
          "Hai detto 3 e ne hai fatte 1? Perdi 2 vite. Chi le finisce è fuori, vince l'ultimo che resta.",
          "Nella mano da una carta te la metti in fronte: vedi quelle degli altri ma non la tua. Buona fortuna."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.BISCA_TABLE = { open: () => openBisca(), close: closeBisca, isOpen: () => active, getView: () => view, getCards: () => mine };
})();
