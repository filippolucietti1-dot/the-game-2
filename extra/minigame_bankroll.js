// ==========================================
// EXTRA/MINIGAME_BANKROLL.JS - Bankroll nel Colosseo (Cancello IV)
// Si gira il mondo comprando città e si vive di affitti: vince chi arriva prima al patrimonio scelto.
// Da soli contro il computer (la partita lasciata a metà si riprende) o online; le quattro caselle "?" sono ancora vuote.
// Ogni mossa produce un elenco di fatti (game.events): qui si raccontano uno alla volta, e solo
// quando sono finiti tocca al prossimo.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.BANKROLL || !window.BANKROLL_ART) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const ART = POKER_ART;          // ritratti, sipario, corona, raggi
  const B = BANKROLL_ART;
  const { W, H, GOLD } = ART;
  const { CELLS, SIZE } = BANKROLL;
  const { PANEL, BOARD_W, SEATS, INK, money } = B;
  const MID = PANEL.x + PANEL.w / 2;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const INTRO_MS = 2300;
  const INK2 = "#2c3440";         // scritte scure sul centro chiaro
  const SOFT = "#5f6d78";

  const canvas = document.createElement("canvas");
  canvas.id = "bankrollCanvas";
  canvas.width = W * B.SCALE;
  canvas.height = H * B.SCALE;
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
  let phase = "lobby";            // "lobby" | "play" | "end"
  let setup = { goal: 3000, rounds: 30, bots: 3 };
  let game = null;                // la partita vera, già avanti rispetto a quello che si vede
  let shown = null;               // quello che si vede: si aggiorna un fatto alla volta
  let queue = [];                 // fatti ancora da raccontare
  let now1 = null;                // il fatto in corso: { e, at, dur }
  let overlay = "";               // "" | "help" | "quit" | "mine" (le mie proprietà) | "deed" (scheda)
  let deed = -1;                  // casella della scheda aperta
  // Il timer delle scelte. Chi lo lascia scadere ha meno tempo il turno dopo,
  // e torna pieno appena fa una mossa
  const TURN_MS = 25000;
  const AUCTION_MS = 90000;
  const SLOWER = [1, 0.72, 0.48];
  const KICK_AFTER = 3;           // online: dopo tanti turni persi, al successivo si esce
  const LATE_MS = 2500;           // online: tolleranza per la rete prima di muovere al posto di un altro
  const AWAY_MS = 15000;          // online: se il suo telefono non c'è non si aspetta di più
  let clock = null;               // { key, dur, left, last, sec, done }
  let idleTurns = [];             // per ogni giocatore, turni di fila lasciati scadere
  let lateOn = [];                // l'ultimo turno in cui l'ha fatto
  // Online (bankroll_rete.js): un telefono fa andare avanti la partita, gli altri la guardano
  let net = null;
  let view = null;                // l'ultima vista arrivata dall'altro telefono
  let notice = "";                // il tavolo online non risponde
  let match = 0;                  // numero della partita
  let log = [];                   // ultimi fatti, numerati, per chi guarda
  let seq = 0;                    // numero dell'ultimo fatto pubblicato
  let seen = 0;                   // numero dell'ultimo fatto visto
  let remote = null;              // il tempo dell'altra persona che deve decidere
  let sent = null;                // mossa mandata, in attesa di risposta: { step, at }
  let table = null;               // l'asta in corso: { p, i, offers, no, done }
  let botAt = 0;                  // quando il computer farà la sua mossa
  let focusId = "";
  let bits = [];                  // banconote e coriandoli
  let floats = [];                // "+200 $" accanto a chi incassa o paga
  let introAt = -9999;
  let endAt = 0;
  let lastT = 0;
  let wins = {};

  const now = () => performance.now();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (k) => k * k * (3 - 2 * k);
  const nameOf = (id) => (FRIENDS_DB[id] || NICK_PROFILE).name;
  const who = (p) => nameOf(game.players[p].id);
  const mySeat = () => (game ? game.players.findIndex((p) => p.id === me && !p.cpu) : -1);
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());

  function beep(freq, dur, type = "square", vol = 0.05) {
    if (typeof playBeep === "function") playBeep(freq, dur, type, vol);
  }

  function tune(notes, gap = 90, type = "square") {
    notes.forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.1, type); }, i * gap));
  }

  // Nella Storia il computer può fare solo gli amici già trovati
  const botPool = () => IDS.filter((id) => id !== me && (isOnline() || state.party.includes(id)));

  // Chi fa andare avanti la partita: da soli questo telefono, online uno solo di quelli al tavolo
  const hosting = () => !net || net.isHost();

  // Le persone sedute: chi non apre il tavolo le legge dalla vista
  function people() {
    if (!net) return [me];
    if (!hosting()) return (view && view.people) || [me];
    return [me, ...net.humans().filter((id) => id !== me)].slice(0, BANKROLL.MAX_PLAYERS);
  }

  // Il computer prende prima gli amici che non sono nella stanza
  function lobbyBots() {
    if (!hosting()) return (view && view.bots) || [];
    const here = people();
    const inRoom = net ? ONLINE.getOthers() : [];
    const free = botPool().filter((id) => !here.includes(id));
    const ordered = [...free.filter((id) => !inRoom.includes(id)), ...free.filter((id) => inRoom.includes(id))];
    return ordered.slice(0, Math.max(0, Math.min(setup.bots, BANKROLL.MAX_PLAYERS - here.length)));
  }

  // ----------------------------------------
  // 2. PARTITA
  // ----------------------------------------
  function startMatch() {
    if (!hosting()) return;
    const here = people();
    const ids = [...here, ...lobbyBots()];
    if (ids.length < BANKROLL.MIN_PLAYERS) return;
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    game = BANKROLL.newGame(ids, setup.goal, setup.rounds);
    game.players.forEach((player) => { player.cpu = !here.includes(player.id); });
    match = Date.now();
    log = [];
    idleTurns = [];
    lateOn = [];
    openScene();
    take();
  }

  // Si apre il sipario su una partita appena cominciata
  function openScene() {
    phase = "play";
    overlay = "";
    queue = [];
    now1 = null;
    table = null;
    bits = [];
    floats = [];
    clock = null;
    remote = null;
    sent = null;
    sync();
    shown.turn = -1;
    introAt = now();
    tune([392, 494, 587, 784, 587, 784], 110, "triangle");
  }

  // Allinea quello che si vede alla partita vera
  function sync(die = 0) {
    shown = {
      die,
      turn: game.turn,
      round: game.round,
      cash: game.players.map((p) => p.cash),
      pos: game.players.map((p) => p.pos),
      jail: game.players.map((p) => p.jail),
      out: game.players.map((p) => p.out),
      own: { ...game.own },
      houses: { ...game.houses }
    };
  }

  // Prende i fatti dell'ultima mossa e li mette in coda (e, online, li manda agli altri)
  function take() {
    const news = game.events.map((e) => ({ ...e, round: game.round }));
    game.events = [];
    queue.push(...news);
    botAt = 0;
    if (!net) {
      saveMatch();
      return;
    }
    news.forEach((e) => log.push({ ...e, q: ++seq }));
    log = log.slice(-60);
    publish();
  }

  // Da soli: a ogni mossa la partita si salva su questo telefono (mai nel salvataggio della Storia),
  // così si ritrova anche se la pagina si chiude. Se sono fuori o è finita non serve più
  const SAVED_KEY = "THE_GAME_2_bankroll_partita";

  function saveMatch(done = false) {
    const p = mySeat();
    const keep = !done && p >= 0 && !game.players[p].out;
    try {
      if (keep) localStorage.setItem(SAVED_KEY, JSON.stringify({ me, size: SIZE, setup, wins, idleTurns, lateOn, game }));
      else localStorage.removeItem(SAVED_KEY);
    } catch (e) {}
  }

  // La partita lasciata a metà, se è mia e se quelli al tavolo possono ancora giocare
  function savedMatch() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVED_KEY)); } catch (e) {}
    const mine = window.ONLINE ? ONLINE.getCharacter() : "nick";
    if (!s || s.me !== mine || s.size !== SIZE || !s.setup || !s.game || !Array.isArray(s.game.players)) return null;
    const mate = (p) => p.id === mine || (IDS.includes(p.id) && (isOnline() || state.party.includes(p.id)));
    return s.game.players.some((p) => p.id === mine && !p.cpu && !p.out) && s.game.players.every(mate) ? s : null;
  }

  function resumeMatch(s) {
    setup = { ...setup, ...s.setup };
    wins = s.wins || {};
    idleTurns = s.idleTurns || [];
    lateOn = s.lateOn || [];
    game = s.game;
    phase = "play";
    clock = null;
    botAt = 0;
    catchUp();
    // Ricorda di chi è il turno prima di far partire il tempo
    if (game.phase === "roll") queue.push({ t: "turn", p: game.turn, round: game.round });
  }

  function move(type, v, auto) {
    if (!game) return;
    if (!hosting()) {
      sendRemote(type, v);
      return;
    }
    const p = game.actor;
    const mine = p === mySeat();
    if (!BANKROLL.act(game, type, v)) return;
    if (mine && !auto) idleTurns[p] = 0;
    take();
  }

  // La mia mossa va al telefono che fa andare avanti la partita
  function sendRemote(type, v) {
    if (sent) return;
    const mine = { step: game.step, at: now() };
    sent = mine;
    net.move(`${match}.${game.step}`, type, v || 0).then((ok) => {
      if (!ok && sent === mine) sent = null;
    });
  }

  const turnKey = () => `${game.round}:${game.turn}`;

  // Quanto tempo ha p: meno se nei turni prima l'ha lasciato scadere
  function timeFor(p) {
    const missed = (idleTurns[p] || 0) - (game.turn === p && lateOn[p] === turnKey() ? 1 : 0);
    const base = ["auction", "offer", "accept"].includes(game.phase) ? AUCTION_MS : TURN_MS;
    return base * SLOWER[Math.max(0, Math.min(missed, SLOWER.length - 1))];
  }

  // Tempo scaduto: si tira da soli, non si compra, si resta dentro e nell'asta si passa.
  // Online chi salta troppi turni di fila alla volta dopo è fuori
  function expire(p) {
    if (game.turn === p && lateOn[p] !== turnKey()) {
      if (net && (idleTurns[p] || 0) >= KICK_AFTER) {
        if (BANKROLL.forfeit(game, p)) take();
        return;
      }
      idleTurns[p] = (idleTurns[p] || 0) + 1;
      lateOn[p] = turnKey();
    }
    move({ roll: "roll", jail: "stay" }[game.phase] || "pass", undefined, true);
  }

  // Il tempo passato dall'ultimo giro: limitato, così con la pagina nascosta non scappa
  const elapsed = (from, t) => (from ? Math.max(0, Math.min(document.hidden && net ? 2000 : 250, t - from)) : 0);

  // Scorre solo quando tocca a me decidere. Contro il computer l'aiuto e "Lasci la partita?" lo fermano
  function tickClock(t) {
    if (!myTurn()) {
      if (clock) clock.last = 0;
      return;
    }
    const key = `${game.step}:${game.phase}`;
    if (!clock || clock.key !== key) {
      const dur = timeFor(mySeat());
      clock = { key, dur, left: dur, last: t, sec: 4, done: false };
    }
    if (net || (overlay !== "help" && overlay !== "quit")) clock.left -= elapsed(clock.last, t);
    clock.last = t;
    const sec = Math.ceil(clock.left / 1000);
    if (sec > 0 && sec < clock.sec) {
      clock.sec = sec;
      beep(880, 0.05, "square");
    }
    if (clock.left > 0 || clock.done) return;
    clock.done = true;
    overlay = "";
    // Se la partita la fa andare avanti un altro telefono, è lui che muove per me
    if (hosting()) expire(mySeat());
  }

  // Il tempo di un'altra persona: lo conta chi fa andare avanti la partita
  function tickRemote(t) {
    const p = game.actor;
    const key = `${game.step}:${game.phase}`;
    if (!remote || remote.key !== key) remote = { key, left: timeFor(p) + LATE_MS, last: t };
    if (!net.alive(game.players[p].id)) remote.left = Math.min(remote.left, AWAY_MS);
    remote.left -= elapsed(remote.last, t);
    remote.last = t;
    if (remote.left > 0) return;
    remote = null;
    expire(p);
  }

  const introOn = () => now() - introAt < INTRO_MS;
  const idle = () => phase === "play" && !now1 && queue.length === 0 && !introOn();
  const myTurn = () => idle() && game.phase !== "over" && game.actor === mySeat() && !sent;

  // Se io sono fuori gli altri vanno più veloci
  function pace() {
    // Online solo quando sono rimasti i computer, così nessuno resta indietro
    if (net) return game.players.some((x) => !x.cpu && !x.out) ? 1 : 0.45;
    const p = mySeat();
    return p >= 0 && game.players[p].out ? 0.45 : 1;
  }

  function stepMatch(t) {
    if (phase !== "play" || introOn()) return;
    if (now1) {
      if (t - now1.at < now1.dur) return;
      settle(now1.e);
      now1 = null;
    }
    if (queue.length) {
      const e = queue.shift();
      // I soldi delle carte si sono già visti volare: basta aggiornare i conti
      if (e.t === "cash") {
        begin(e);
        if (!queue.length) sync(0);
        return;
      }
      now1 = { e, at: t, dur: DURATION[e.t](e) * pace(), beat: -1 };
      begin(e);
      return;
    }
    if (game.phase === "over") {
      phase = "end";
      overlay = "";
      endAt = t;
      if (!net) saveMatch(true);
      const id = game.players[game.winner].id;
      wins[id] = (wins[id] || 0) + 1;
      tune(game.winner === mySeat() ? [523, 659, 784, 1047, 784, 1047, 1319] : [392, 370, 349, 330], 130, "triangle");
      return;
    }
    if (sent && (game.step !== sent.step || t - sent.at > 6000)) sent = null;
    if (game.actor === mySeat()) {
      tickClock(t);
      return;
    }
    if (!hosting()) return;
    if (!game.players[game.actor].cpu) {
      tickRemote(t);
      return;
    }
    if (!botAt) {
      botAt = t + ({ roll: 120, offer: 900, accept: 1700 }[game.phase] || 700) * pace();
      return;
    }
    if (t < botAt) return;
    const m = BANKROLL.botMove(game);
    move(m.type, m.v);
  }

  // ----------------------------------------
  // 2b. ONLINE
  // ----------------------------------------
  function makeView() {
    const inLobby = phase === "lobby";
    return {
      f: inLobby ? "lobby" : "play",
      host: me,
      setup,
      people: people(),
      bots: inLobby ? lobbyBots() : [],
      m: match,
      q: seq,
      ev: inLobby ? [] : log,
      // Il mazzo delle carte fortuna non si manda: chi subentra lo rimescola
      g: inLobby || !game ? null : { ...game, events: [], deck: [] },
      idle: idleTurns,
      late: lateOn
    };
  }

  function publish() {
    if (net && net.isHost()) net.publish(makeView());
  }

  // Il tavolo dell'asta ricostruito dalla partita, per chi arriva a metà
  function rebuildTable() {
    const a = game.auction;
    table = a ? {
      p: game.turn, i: a.i, offers: { ...a.offers }, done: null,
      no: Object.fromEntries(a.asked.filter((k) => a.offers[k] === undefined).map((k) => [k, true]))
    } : null;
  }

  // Salta il racconto e mostra la partita com'è adesso
  function catchUp() {
    queue = [];
    now1 = null;
    sync(game.die);
    rebuildTable();
  }

  // Comincio a guardare una partita (nuova, o già avviata)
  function enter(v) {
    match = v.m;
    game = { ...v.g, events: [] };
    seen = v.q;
    idleTurns = v.idle || [];
    lateOn = v.late || [];
    introAt = -9999;
    if (game.step === 0) {
      openScene();
      queue = v.ev.slice();
      return;
    }
    phase = "play";
    overlay = "";
    bits = [];
    floats = [];
    clock = null;
    sent = null;
    catchUp();
    if (game.phase === "over") {
      phase = "end";
      endAt = now();
    }
  }

  // Sono chi guarda: arriva la partita come sta sull'altro telefono
  function receive(v) {
    view = v;
    notice = "";
    if (v.f === "lobby") {
      setup = { ...v.setup };
      if (phase === "lobby") return;
      phase = "lobby";
      game = null;
      table = null;
      queue = [];
      now1 = null;
      clock = null;
      sent = null;
      overlay = "";
      return;
    }
    if (!v.g) return;
    if (v.m !== match || !game || phase === "lobby") {
      enter(v);
      return;
    }
    const news = v.ev.filter((e) => e.q > seen);
    const lost = news.length > 0 && news[0].q > seen + 1;
    seen = v.q;
    game = { ...v.g, events: [] };
    idleTurns = v.idle || [];
    lateOn = v.late || [];
    if (phase === "end") return;
    // Rimasto indietro (telefono in tasca): niente replay
    if (lost || queue.length + news.length > 16) catchUp();
    else queue.push(...news);
  }

  // Da adesso la partita la faccio andare avanti io
  function takeOver(old) {
    remote = null;
    sent = null;
    botAt = 0;
    view = null;
    notice = "";
    // Una partita finita o abbandonata da tutti non si riprende (a meno che la stessi guardando)
    const watching = Boolean(old && game && old.m === match);
    const alive = Boolean(old && old.g && old.g.phase !== "over" && old.g.players.some((x) => !x.cpu && !x.out && net.alive(x.id)));
    if (old && old.f === "play" && old.g && (watching || alive)) {
      if (old.m !== match || !game || phase === "lobby") enter(old);
      else game = { ...old.g, events: [] };
      log = old.ev;
      seq = old.q;
      seen = old.q;
      idleTurns = old.idle || [];
      lateOn = old.late || [];
      // Chi si è alzato mentre nessuno faceva andare avanti la partita
      old.g.players.map((x) => x.id).filter((id) => !net.seated(id)).forEach(remoteLeft);
    } else {
      if (old) setup = { ...old.setup };
      phase = "lobby";
      game = null;
    }
    publish();
  }

  // Un'altra persona ha mosso
  function remoteMove(id, m) {
    if (!game || phase !== "play" || m.g !== `${match}.${game.step}`) return;
    const p = game.players.findIndex((x) => x.id === id && !x.cpu);
    if (p < 0 || p !== game.actor || !BANKROLL.act(game, m.a, m.v)) return;
    idleTurns[p] = 0;
    remote = null;
    take();
  }

  // Si è alzato apposta: è fuori
  function remoteLeft(id) {
    if (phase !== "play" || !game) {
      publish();
      return;
    }
    const p = game.players.findIndex((x) => x.id === id && !x.cpu);
    if (p >= 0 && BANKROLL.forfeit(game, p)) {
      remote = null;
      take();
    }
  }

  function joinTable(room) {
    const table_ = BANKROLL_RETE.join(room, me, {
      view: (v) => { if (net === table_) receive(v); },
      host: (old) => { if (net === table_) takeOver(old); },
      move: (id, m) => { if (net === table_) remoteMove(id, m); },
      left: (id) => { if (net === table_) remoteLeft(id); },
      seats: () => { if (net === table_ && phase === "lobby") publish(); },
      fail: (err) => {
        if (net !== table_) return;
        console.warn("[BANKROLL]", err);
        notice = err.status === 401
          ? "Il tavolo online non è ancora acceso: nel database mancano le regole di Bankroll."
          : "Non riesco a sedermi al tavolo. Controlla internet e riprova.";
        net.leave(null);
        game = null;
        phase = "lobby";
      }
    });
    net = table_;
  }

  // Con la pagina nascosta il disegno si ferma: chi fa andare avanti la partita non deve fermare gli altri
  setInterval(() => {
    if (!active || !net || !net.isHost() || !document.hidden || phase !== "play" || !game) return;
    introAt = -9999;
    if (now1 || queue.length) catchUp();
    stepMatch(now());
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && active && net) net.wake(); });
  window.addEventListener("online", () => { if (active && net) net.wake(); });
  window.addEventListener("pagehide", () => { if (active && net) closeBankroll(); });

  // ----------------------------------------
  // 3. RACCONTO: quanto dura ogni fatto, cosa succede quando comincia e quando finisce
  // ----------------------------------------
  // Una casella di cammino; i viaggi lunghi delle carte vanno più in fretta
  const stepMs = (e) => (e.n > 6 ? 85 : 190);
  const DURATION = {
    turn: (e) => (e.p === mySeat() ? 650 : 380), roll: () => 1050, walk: (e) => e.n * stepMs(e) + 120, fly: () => 1100,
    salary: () => 650, bail: () => 800, buy: () => 1100, build: () => 750, unbuild: () => 750, sell: () => 850,
    rent: () => 2000, poor: () => 1100, jail: () => 1300, stay: () => 1100, card: () => 3900,
    auction: () => 1500, put: () => 1100, offer: () => 750, noOffer: () => 600, trade: () => 1900, bonus: () => 450, noTrade: () => 1200, noAuction: () => 1100,
    secret: () => 800, again: () => 850, out: (e) => (e.gone ? 1600 : 500), over: () => 300
  };
  // Questi si possono saltare con un tocco
  const SKIP = ["card", "rent", "auction", "trade", "put", "offer", "noOffer", "jail", "stay", "secret", "poor", "noAuction", "noTrade"];

  function floatCash(p, n) {
    floats.push({ p, n, at: now() });
    if (p === mySeat() && n) tune(n > 0 ? [660, 880] : [330, 247], 70, "triangle");
  }

  function begin(e) {
    if (["turn", "again"].includes(e.t)) table = null;
    if (e.t === "auction") tune([330, 0, 330, 494], 130, "square");
    if (e.t === "put") {
      table = { p: e.p, i: e.i, offers: {}, no: {}, done: null };
      tune([392, 523], 90, "triangle");
    }
    if (e.t === "offer" && table) {
      table.offers[e.p] = e.i;
      tune([523, 659], 70, "triangle");
    }
    if (e.t === "noOffer" && table) {
      table.no[e.p] = true;
      beep(220, 0.08, "triangle");
    }
    if (e.t === "turn") {
      shown.turn = e.p;
      shown.round = e.round;
      if (e.p === mySeat()) tune([523, 784], 100, "triangle");
    }
    if (e.t === "roll") shown.die = e.n;
    if (["salary", "cash", "bail", "bonus"].includes(e.t)) {
      shown.cash[e.p] += e.n;
      floatCash(e.p, e.n);
      if (e.t === "bail") shown.jail[e.p] = 0;
      // Passando dal VIA: monete che suonano e banconote che saltano fuori dalla casella
      if (e.t === "salary") {
        tune([988, 1319, 1568], 60, "square");
        for (let i = 0; i < 7; i++) bits.push({ cash: true, x: 22, y: 266, vx: 8 + Math.random() * 60, vy: -90 - Math.random() * 60, life: 0.8 + Math.random() * 0.3, size: 5, spin: Math.random() * 6 });
      }
    }
    if (e.t === "buy") {
      shown.cash[e.p] += e.n;
      shown.own[e.i] = e.p;
      floatCash(e.p, e.n);
      tune([523, 659, 784], 70);
      const [x, y] = B.trackAt(e.i);
      burst(x, y - 10, 9, SEATS[e.p]);
    }
    if (e.t === "build") {
      shown.cash[e.p] += e.n;
      shown.houses[e.i] = (shown.houses[e.i] || 0) + 1;
      floatCash(e.p, e.n);
      tune([220, 330, 440], 90);
    }
    if (e.t === "unbuild") {
      shown.cash[e.p] += e.n;
      shown.houses[e.i]--;
      floatCash(e.p, e.n);
      tune([440, 330, 220], 90);
    }
    if (e.t === "sell") {
      shown.cash[e.p] += e.n;
      delete shown.own[e.i];
      delete shown.houses[e.i];
      floatCash(e.p, e.n);
      tune([659, 494], 90, "triangle");
    }
    if (e.t === "rent") {
      shown.cash[e.p] -= e.n;
      floatCash(e.p, -e.n);
      if (e.p !== mySeat()) tune([392, 523, 659], 80, "triangle");
    }
    if (e.t === "card") tune([587, 740, 880], 80, "triangle");
    if (e.t === "jail") tune([196, 165, 131], 140);
    if (e.t === "fly") tune([660, 440, 660, 440, 660, 440], 150, "square"); // la sirena
    if (e.t === "stay") beep(150, 0.12, "square");
    if (e.t === "out") tune([330, 294, 247, 196], 170, "sawtooth");
    if (e.t === "again") tune([784, 988], 80);
    if (e.t === "trade") tune([523, 659, 784, 1047], 110, "triangle");
    if (e.t === "out") {
      shown.out[e.p] = true;
      Object.keys(shown.own).forEach((i) => {
        if (shown.own[i] !== e.p) return;
        delete shown.own[i];
        delete shown.houses[i];
      });
    }
    if (e.t === "secret") tune([440, 415], 120, "triangle");
  }

  function settle(e) {
    if (e.t === "walk") shown.pos[e.p] = (e.from + e.n) % SIZE;
    if (e.t === "fly") shown.pos[e.p] = e.to;
    if (e.t === "jail") shown.jail[e.p] = BANKROLL.JAIL_TURNS;
    if (e.t === "stay") shown.jail[e.p] = e.n;
    if (e.t === "rent") {
      shown.cash[e.to] += e.n;
      floatCash(e.to, e.n);
    }
    if (e.t === "trade") {
      shown.own[e.i] = e.to;
      shown.own[e.j] = e.p;
      if (table) table.done = e;
    }
    if (!queue.length) sync(e.t === "roll" ? e.n : 0);
  }

  // Patrimonio di quello che si vede adesso
  function shownWorth(p) {
    return BANKROLL.netWorth({ players: shown.cash.map((cash) => ({ cash })), own: shown.own, houses: shown.houses }, p);
  }

  const plateY = (p) => 34 + p * 49;

  function burst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 70;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 45, life: 0.7 + Math.random() * 0.4, size: 2 + Math.random() * 2.2, spin: a, color });
    }
  }

  function updateBits(dt, t) {
    bits = bits.filter((b) => {
      b.life -= dt;
      b.vy += (b.rain ? 18 : 170) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += dt * 6;
      return b.life > 0 && b.y < H + 12;
    });
    floats = floats.filter((f) => t - f.at < 1500);
  }

  // ----------------------------------------
  // 4. COMANDI
  // ----------------------------------------
  function btn(id, label, x, y, w, h, tone, action, extra = {}) {
    return { id, label, x, y, w, h, tone, action, disabled: !action, ...extra };
  }

  const canManage = () => myTurn() && ["roll", "jail", "buy"].includes(game.phase);

  function getButtons() {
    if (phase === "play" && introOn()) return [];
    if (waiting()) return [btn("quit", "ESCI", 190, 222, 100, 28, "red", closeBankroll)];
    if (overlay === "help") return [btn("close", "HO CAPITO", 180, 252, 120, 26, "green", () => { overlay = ""; })];
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 112, 150, 120, 32, "green", () => { overlay = ""; }),
        btn("quit", "ESCO", 248, 150, 120, 32, "red", closeBankroll)
      ];
    }
    if (phase === "lobby") return lobbyButtons();
    if (phase === "end") {
      if (now() - endAt < 1800) return [];
      // Online la partita nuova la apre chi ha aperto il tavolo
      if (!hosting()) return [btn("quit", "ESCI", 184, 246, 112, 32, "red", closeBankroll)];
      return [
        btn("again", "ALTRA PARTITA", 96, 246, 164, 32, "green", () => {
          phase = "lobby";
          publish();
        }),
        btn("quit", "ESCI", 272, 246, 112, 32, "red", closeBankroll)
      ];
    }
    const side = [
      btn("help", "?", 404, 262, 20, 20, "dark", () => { overlay = "help"; }, { size: 10 }),
      btn("exit", "ESCI", 428, 262, 46, 20, "dark", askQuit, { size: 9 })
    ];
    if (overlay === "deed") return [...deedButtons(), ...side];
    if (overlay === "mine") return [...mineButtons(), ...side];
    return [...turnButtons(), ...side];
  }

  // Online, finché non so com'è messo il tavolo
  const waiting = () => Boolean(notice || (net && !net.isHost() && !view));

  function lobbyButtons() {
    const corner = [
      btn("help", "?", 394, 14, 26, 22, "dark", () => { overlay = "help"; }),
      btn("quit", "ESCI", 424, 14, 48, 22, "red", closeBankroll, { size: 9.5 })
    ];
    if (!hosting()) return corner;
    const here = people().length;
    const pool = botPool().filter((id) => !people().includes(id)).length;
    const most = Math.min(pool, BANKROLL.MAX_PLAYERS - here);
    const label = (r) => (r ? `${r} TURNI` : "SENZA FINE");
    const set = (key, value) => () => {
      setup[key] = value;
      publish();
    };
    // Online si può anche giocare senza computer
    const counts = net ? [0, 1, 2, 3] : [1, 2, 3];
    const picked = Math.max(0, Math.min(setup.bots, most));
    const w = net ? 58 : 80;
    return [
      ...BANKROLL.GOALS.map((g, i) => btn(`goal${g}`, money(g), 164 + i * 86, 76, 80, 24, setup.goal === g ? "gold" : "grey", set("goal", g))),
      ...BANKROLL.ROUNDS.map((r, i) => btn(`rounds${r}`, label(r), 164 + i * 86, 108, 80, 24, setup.rounds === r ? "gold" : "grey", set("rounds", r), { size: 9.5 })),
      ...counts.map((n, i) => btn(`bots${n}`, String(n), 164 + i * (w + 6), 140, w, 24, picked === n ? "gold" : "grey", n <= most ? set("bots", n) : null)),
      btn("start", "INIZIA", 140, 238, 200, 34, "green", here + lobbyBots().length >= BANKROLL.MIN_PLAYERS ? startMatch : null),
      ...corner
    ];
  }

  // Pulsanti del centro, secondo quello che devo decidere
  function turnButtons() {
    if (!myTurn()) return [];
    const p = mySeat();
    const player = game.players[p];
    const own = BANKROLL.cellsOf(game, p);
    const site = game.phase === "roll" && own.some((i) => BANKROLL.canBuild(game, p, i));
    const mine = (x, y, w) => (own.length
      ? [btn("mine", site ? "COSTRUISCI" : "LE MIE CITTÀ", x, y, w, 22, site ? "gold" : "grey", () => { overlay = "mine"; }, { size: 9 })]
      : []);
    if (game.phase === "roll") {
      return own.length
        ? [btn("roll", "TIRA", 160, 189, 88, 28, "green", () => move("roll")), ...mine(254, 192, 64)]
        : [btn("roll", "TIRA", 160, 189, 114, 28, "green", () => move("roll"))];
    }
    if (game.phase === "jail") {
      return [
        btn("bail", `PAGA ${money(BANKROLL.BAIL)}`, 202, 168, 110, 28, "blue", player.cash >= BANKROLL.BAIL ? () => move("bail") : null, { size: 11 }),
        btn("wait", "RESTO DENTRO", 84, 168, 110, 28, "grey", () => move("stay"), { size: 11 }),
        ...mine(143, 203, 110)
      ];
    }
    if (game.phase === "buy") {
      return [
        btn("pass", "PASSO", 116, 204, 78, 26, "grey", () => move("pass"), { size: 11 }),
        btn("buy", "COMPRA", 202, 204, 78, 26, "blue", () => move("buy"), { size: 11 }),
        ...mine(143, 249, 110)
      ];
    }
    if (game.phase === "auction") {
      return [...tiles(BANKROLL.tradable(game, p), "put", (i) => move("put", i)), passBtn()];
    }
    if (game.phase === "offer") {
      return [...tiles(BANKROLL.tradable(game, p), "offer", (i) => move("offer", i), 122, 100), passBtn()];
    }
    if (game.phase === "accept") {
      const list = Object.keys(game.auction.offers).map(Number);
      return [
        ...list.map((k) => btn(`accept${k}`, "SCAMBIO", seatX(k) - 34, 194, 68, 24, "green", () => move("accept", k), { size: 9.5 })),
        passBtn()
      ];
    }
    return [];
  }

  // Come su Plato: nell'asta si passa col pulsante rosso in alto a destra
  const passBtn = () => btn("pass", "PASSO", 262, 68, 56, 20, "red", () => move("pass"), { size: 9.5 });

  // Caselle del tabellone che si possono toccare durante l'asta, col pulsante che premono
  function auctionCells() {
    if (overlay || !myTurn()) return [];
    if (game.phase === "auction" || game.phase === "offer") {
      const id = game.phase === "auction" ? "put" : "offer";
      return BANKROLL.tradable(game, mySeat()).map((i) => ({ i, id: `${id}${i}` }));
    }
    if (game.phase !== "accept") return [];
    return Object.keys(game.auction.offers).map((k) => ({ i: game.auction.offers[k], id: `accept${k}` }));
  }

  // Elenco di proprietà da toccare: al massimo 24, quindi le righe si stringono se sono tante
  function tiles(list, id, pick, from = 100, room = 94) {
    const rows = Math.ceil(list.length / 5);
    const h = rows > 4 ? 17 : 22;
    const gap = rows > 4 ? 3 : 4.5;
    const top = from + Math.max(0, (room - rows * (h + gap)) / 2);
    return list.map((i, k) => {
      const row = Math.floor(k / 5);
      const inRow = Math.min(5, list.length - row * 5);
      return btn(`${id}${i}`, "", MID - (inRow * 48.5 - 3.5) / 2 + (k % 5) * 48.5, top + row * (h + gap), 45, h, "tile", () => pick(i), { cell: i });
    });
  }

  function mineButtons() {
    const list = BANKROLL.cellsOf(game, mySeat());
    return [
      ...tiles(list, "own", (i) => openDeed(i, "mine")),
      btn("close", "INDIETRO", 148, 201, 100, 21, "grey", () => { overlay = ""; }, { size: 9 })
    ];
  }

  let deedFrom = "";
  function openDeed(i, from = "") {
    deed = i;
    deedFrom = from;
    overlay = "deed";
  }

  // Perché adesso non posso comprare o costruire
  function deedHint(i) {
    const owner = BANKROLL.ownerOf(game, i);
    const p = mySeat();
    if (owner < 0) return "È libera: si compra quando ci finisci sopra";
    if (owner !== p) return `È di ${who(owner)}`;
    if (CELLS[i].kind !== "city" || BANKROLL.housesOn(game, i) >= BANKROLL.MAX_HOUSES) return "";
    const missing = BANKROLL.sameColor(i).filter((k) => BANKROLL.ownerOf(game, k) !== p).map((k) => CELLS[k].name);
    if (missing.length) return `Per costruire ti manca${missing.length > 1 ? "no" : ""} ${missing.join(" e ")}`;
    if (!canManage()) return "";
    if (game.phase !== "roll") return "Si costruisce solo prima di tirare il dado";
    return game.players[p].cash < BANKROLL.houseCost(i) ? `${BANKROLL.housesOn(game, i) === 2 ? "L'albergo" : "Una casa"} costa ${money(BANKROLL.houseCost(i))}: non ti bastano` : "";
  }

  function deedButtons() {
    const p = mySeat();
    const close = (x, w) => btn("close", "CHIUDI", x, 204, w, 26, "grey", () => { overlay = deedFrom; }, { size: 10 });
    if (!canManage() || BANKROLL.ownerOf(game, deed) !== p) return [close(159, 78)];
    const sell = (label, x, y, w, h, size) => btn("sell", label, x, y, w, h, "red", () => {
      move("sell", deed);
      overlay = "";
    }, { size });
    const all = money(BANKROLL.sellValue(game, deed));
    if (CELLS[deed].kind !== "city") return [sell(`VENDI  +${all}`, 113, 204, 100, 26, 9.5), close(219, 64)];
    const houses = BANKROLL.housesOn(game, deed);
    const build = btn("build", houses < BANKROLL.MAX_HOUSES ? `${houses === 2 ? "ALBERGO" : "CASA"}  -${money(BANKROLL.houseCost(deed))}` : "AL MASSIMO", 200, 188, 83, 23, "blue",
      game.phase === "roll" && BANKROLL.canBuild(game, p, deed) ? () => move("build", deed) : null, { size: 9 });
    const undo = btn("unbuild", `TOGLI ${houses === 3 ? "ALBERGO" : "CASA"}  +${money(BANKROLL.houseValue(deed))}`, 113, 188, 83, 23, "gold", houses ? () => move("unbuild", deed) : null, { size: 8 });
    return [undo, build, sell(`${houses ? "VENDI TUTTO" : "VENDI"}  +${all}`, 113, 215, 83, 23, 8), { ...close(200, 83), y: 215, h: 23, size: 9 }];
  }

  function press(id) {
    const b = getButtons().find((x) => x.id === id);
    if (!b || b.disabled) return;
    beep(620, 0.04);
    b.action();
  }

  function askQuit() {
    const p = mySeat();
    if (phase === "play" && p >= 0 && !game.players[p].out) overlay = "quit";
    else closeBankroll();
  }

  // Le scene da leggere finiscono prima se si tocca lo schermo o si preme A
  function skip() {
    if (!now1 || !SKIP.includes(now1.e.t)) return;
    const t = now();
    if (t - now1.at > 350) now1.dur = Math.min(now1.dur, t - now1.at);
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
      const score = along + (dir === "left" || dir === "right" ? Math.abs(dy) * 3 : Math.abs(dx) * 0.8);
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
      if (now1 && SKIP.includes(now1.e.t) && !overlay) skip();
      else if (focusId) press(focusId);
    } else if (action === "b") {
      if (overlay === "deed") overlay = deedFrom;
      else if (overlay) overlay = "";
      else askQuit();
    } else moveFocus(action);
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
    if (hit) {
      if (!hit.disabled) focusId = hit.id;
      press(hit.id);
      return;
    }
    if (phase !== "play" || introOn() || overlay === "help" || overlay === "quit") return;
    const i = B.cellAt(x, y);
    // Nell'asta la casella vale come il suo pulsante
    const pick = auctionCells().find((a) => a.i === i);
    if (pick) {
      press(pick.id);
      return;
    }
    // Negli altri momenti si apre la sua scheda
    if (i >= 0 && CELLS[i].price) {
      beep(560, 0.03);
      if (overlay === "deed" && deed === i) overlay = "";
      else openDeed(i);
    } else if (overlay === "deed" || overlay === "mine") {
      if (i >= 0) overlay = "";
    } else skip();
  });

  // ----------------------------------------
  // 5. DISEGNO
  // ----------------------------------------
  const title = (str, y, size = 15, color = INK2) => B.text(c, str, MID, y, size, color, "center", PANEL.w - 16);

  function drawColosseum() {
    B.paintColosseum(c, MID, 97, 1);
  }

  // Ritratto col bordo del suo colore
  const face = (p, x, y, r, dim = false) => ART.drawPortrait(c, game.players[p].id, x, y, r, { ring: SEATS[p], dim });

  // Il centro racconta il fatto in corso
  const SCENES = {
    turn(e) {
      drawColosseum();
      title(e.p === mySeat() ? "TOCCA A TE" : `TOCCA A ${who(e.p).toUpperCase()}`, 209, 14);
    },
    roll(e, k) {
      const spin = clamp(k / 0.62);
      const n = spin < 1 ? 1 + (Math.floor(k * 34) * 5 + e.p) % 6 : e.n;
      const hop = Math.abs(Math.sin(spin * Math.PI * 2.5)) * (1 - spin) * 46;
      if (now1.beat !== n && spin < 1) {
        now1.beat = n;
        beep(300 + n * 40, 0.02);
      }
      B.drawDie(c, n, MID, 140 - hop, 58 * (spin === 1 ? 1 + 0.12 * (1 - clamp((k - 0.62) / 0.15)) : 1), (1 - spin) * 9);
      title(e.p === mySeat() ? "TIRI IL DADO" : `TIRA ${who(e.p).toUpperCase()}`, 203, 12, SOFT);
    },
    walk(e) {
      drawColosseum();
      if (e.n === shown.die) B.drawDie(c, e.n, MID, 202, 24);
    },
    fly(e) {
      drawColosseum();
      title("IN PRIGIONE!", 209, 15, "#c22338");
    },
    salary(e) { drawBig(e.p, "PASSA DAL VIA", `+${money(e.n)}`, "#2a9d4a"); },
    bail(e) { drawBig(e.p, "PAGA: ESCE AL PROSSIMO GIRO", money(e.n), "#c22338"); },
    buy(e) { drawDeal(e, e.p === mySeat() ? "È TUA!" : `COMPRA ${who(e.p).toUpperCase()}`); },
    build(e) { drawDeal(e, shown.houses[e.i] === 3 ? "NUOVO ALBERGO!" : "NUOVA CASA!"); },
    unbuild(e) { drawDeal(e, shown.houses[e.i] === 2 ? "ALBERGO VENDUTO" : "CASA VENDUTA"); },
    sell(e) { drawDeal(e, `VENDE ${who(e.p).toUpperCase()}`); },
    rent(e, k) {
      const mine = e.p === mySeat();
      const go = clamp((k - 0.14) / 0.56);
      B.drawTile(c, e.i, MID - 46, 72, 92, 38, shown.houses[e.i] || 0);
      const shake = go > 0 && go < 1 ? Math.sin(k * 90) * 1.2 : 0;
      face(e.p, 118 + shake, 150, 23);
      face(e.to, 278, 150, 23 + (go > 0.3 && go < 1 ? Math.abs(Math.sin(k * 40)) * 1.5 : 0));
      // Le banconote passano di mano: più è caro, più sono
      const count = Math.min(12, 3 + Math.floor(e.n / 60));
      for (let i = 0; i < count; i++) {
        const m = clamp((go * (count + 5) - i) / 5);
        if (m > 0 && m < 1) B.drawBill(c, 134 + 128 * ease(m), 150 - Math.sin(m * Math.PI) * (20 + (i % 3) * 7), 8, i + m * 8);
      }
      const paid = Math.round(e.n * go / 5) * 5;
      B.text(c, go < 1 ? `-${money(paid)}` : `-${money(e.n)}`, 118, 192, 12.5, "#c22338");
      B.text(c, go < 1 ? `+${money(paid)}` : `+${money(e.n)}`, 278, 192, 12.5, "#2a9d4a");
      title(mine ? `Paghi l'affitto a ${who(e.to)}` : e.to === mySeat() ? `${who(e.p)} ti paga l'affitto` : `${who(e.p)} paga l'affitto a ${who(e.to)}`, 214, 11, SOFT);
    },
    poor(e) { drawBig(e.p, CELLS[e.i].name, "NON BASTANO I SOLDI", SOFT, 13); },
    jail(e, k) { drawJail(e.p, "IN PRIGIONE!", `Fermo per ${BANKROLL.JAIL_TURNS} turni`, 1 - ease(clamp(k / 0.22))); },
    stay(e) { drawJail(e.p, who(e.p).toUpperCase(), e.n ? `Resta dentro: ancora ${e.n} ${e.n === 1 ? "turno" : "turni"}` : "Al prossimo turno esce"); },
    card(e, k) { drawLuckStage(e); },
    auction(e, k) {
      const hit = Math.abs(Math.sin(clamp(k / 0.55) * Math.PI * 2));
      c.save();
      c.translate(MID, 142);
      c.rotate(-0.5 * hit);
      B.drawIcon(c, "auction", 0, -52, 2.1);
      c.restore();
      title("ASTA!", 174, 20);
      title(`${money(BANKROLL.TRADE_BONUS)} a testa a chi si scambia una proprietà`, 199, 10.5, SOFT);
    },
    put(e, k) { drawTable(1 - ease(clamp(k / 0.35))); },
    offer() { drawTable(0); },
    noOffer() { drawTable(0); },
    bonus() { drawTable(0); },
    trade(e, k) { drawTable(0, e, ease(clamp((k - 0.15) / 0.5))); },
    noTrade() {
      if (table) drawTable(0);
      else drawIconScene("auction", "ASTA", "Nessuno scambio");
    },
    noAuction() { drawIconScene("auction", "ASTA", "Non c'è niente da scambiare"); },
    secret() {
      B.box(c, MID - 34, 90, 68, 68, 10, "#241f33", 2.4, GOLD);
      B.text(c, "?", MID, 141, 48, GOLD);
      title("Ancora non succede niente", 192, 11.5, SOFT);
    },
    again(e) {
      B.drawDie(c, 6, MID, 132, 50);
      title(e.p === mySeat() ? "SEI! TIRI ANCORA" : `SEI! ${who(e.p).toUpperCase()} RITIRA`, 196, 14);
    },
    out(e) {
      drawColosseum();
      if (e.gone) title(`${who(e.p).toUpperCase()} NON GIOCA PIÙ`, 209, 13, "#c22338");
    },
    over() { drawColosseum(); }
  };

  // La carta fortuna: esce dal mazzo, si gira (verde bene, rosso male, blu ti sposti),
  // poi i soldi volano dalla carta al tuo posto, o al contrario
  const LUCK = { x: MID - 62, y: 66, w: 124, h: 156 };
  function luckKind(card) {
    const { cash, each, to } = card;
    if (to !== undefined) return CELLS[to].kind === "jail" ? "bad" : "move";
    return (cash || each) > 0 ? "good" : "bad";
  }
  const TONE = { good: ["#2a9d4a", "#e8f8ec"], bad: ["#c22338", "#fdeaec"], move: ["#3a86d8", "#e8f1fc"] };
  function cardBack(x, y, w, h) {
    B.box(c, x, y, w, h, 9, "#35b56a", 2.4, "#ffffff");
    B.box(c, x + 6, y + 6, w - 12, h - 12, 6, null, 1.4, "rgba(255,255,255,0.7)");
    B.drawIcon(c, "luck", x + w / 2, y + h / 2 - 24, 1);
  }
  function cardFace(e, t) {
    const card = BANKROLL.CARDS[e.card];
    const kind = luckKind(card);
    const [main, pale] = TONE[kind];
    const { x, y, w, h } = LUCK;
    B.box(c, x, y, w, h, 9, "#ffffff", 2.4, main);
    B.box(c, x + 5, y + 5, w - 10, 62, 6, pale);
    B.text(c, kind === "good" ? "FORTUNA!" : kind === "bad" ? "SFORTUNA..." : "SI PARTE!", MID, y + 18, 11.5, main);
    const cy = y + 45;
    if (card.to !== undefined) {
      if (kind === "bad") {
        for (let i = -18; i <= 18; i += 9) B.rect(c, MID + i - 1.6, cy - 19, 3.2, 36, "#6d7a94");
        B.rect(c, MID - 24, cy - 21, 48, 3.5, "#6d7a94");
        B.rect(c, MID - 24, cy + 16, 48, 3.5, "#6d7a94");
      } else if (CELLS[card.to].id === "treno") B.drawIcon(c, "treno", MID + Math.sin(t / 260) * 8, cy - 20, 1.1);
      else if (CELLS[card.to].kind === "start") B.drawIcon(c, "start", MID + Math.sin(t / 260) * 6, cy - 17, 1.25);
      else B.drawTile(c, card.to, MID - 34, cy - 16, 68, 32, 0);
    } else if (kind === "good") {
      // un mazzetto di banconote che cresce
      for (let i = 0; i < 5; i++) if (t > i * 90) B.drawBill(c, MID + (i % 2 ? 5 : -5), cy + 14 - i * 6.2, 16, 0);
    } else {
      // banconote che scappano via
      for (let i = 0; i < 4; i++) {
        const p = ((t / 900 + i / 4) % 1);
        B.drawBill(c, MID - 34 + i * 23, cy - 12 + p * 30, 11, t / 120 + i * 2, 1 - p * 0.8);
      }
    }
    B.paragraph(c, card.text, MID, y + 96, 9.6, INK2, w - 14);
    const n = card.cash || card.each;
    const sub = n ? `${n > 0 ? "+" : ""}${money(n)}` : kind === "bad" ? "IN PRIGIONE" : `Vai ${CELLS[card.to].kind === "city" ? "a" : "al"} ${CELLS[card.to].name}`;
    B.text(c, sub, MID, y + h - (card.each ? 17 : 10), n ? 19 : 12.5, main);
    if (card.each) B.text(c, n > 0 ? "da ognuno" : "a ognuno", MID, y + h - 6, 8.5, main);
  }
  function drawLuckStage(e) {
    const t = now() - now1.at;
    const kind = luckKind(BANKROLL.CARDS[e.card]);
    const { x, y, w, h } = LUCK;
    if (kind === "good" && t > 900) ART.drawRays(c, MID, 144, 150, t / 1800, clamp((t - 900) / 300) * 0.55);
    // il mazzo resta dietro finche' la carta non e' girata
    if (t < 900) {
      const out = ease(clamp((t - 250) / 350));
      for (let i = 2; i >= 0; i--) cardBack(MID - 34 + i * 3, 100 - i * 3, 68, 88);
      const flip = clamp((t - 600) / 300);
      const gx = MID - 34 + (x - (MID - 34)) * out, gy = 100 + (y - 100) * out;
      const gw = 68 + (w - 68) * out, gh = 88 + (h - 88) * out;
      const sx = Math.max(0.04, Math.abs(Math.cos(flip * Math.PI)));
      c.save();
      c.translate(MID, 0);
      c.scale(sx, 1);
      c.translate(-MID, 0);
      if (flip < 0.5) cardBack(gx, gy, gw, gh);
      else cardFace(e, 0);
      c.restore();
      return;
    }
    const shake = kind === "bad" && t < 1300 ? Math.sin(t / 22) * 3 * (1 - (t - 900) / 400) : 0;
    c.save();
    c.translate(shake, 0);
    cardFace(e, t - 900);
    c.restore();
  }
  // Le banconote passano dalla carta al tuo posto (o al contrario), sopra a tutto
  function drawLuckFlight() {
    const e = now1 && now1.e;
    if (!e || e.t !== "card") return;
    const card = BANKROLL.CARDS[e.card];
    const n = card.cash || card.each;
    if (!n) return;
    const t = now() - now1.at - 2100;
    const mine = [417, plateY(e.p) + 22];
    const from = [MID, 140];
    const others = BANKROLL.alive(game).filter((k) => k !== e.p).map((k) => [417, plateY(k) + 22]);
    const paths = card.each ? others.map((o) => (n > 0 ? [o, mine] : [mine, o])) : [n > 0 ? [from, mine] : [mine, from]];
    paths.forEach(([a, b]) => {
      for (let i = 0; i < 7; i++) {
        const m = clamp((t - i * 70) / 520);
        if (m > 0 && m < 1) B.drawBill(c, a[0] + (b[0] - a[0]) * ease(m), a[1] + (b[1] - a[1]) * ease(m) - Math.sin(m * Math.PI) * (26 + (i % 3) * 9), 9, i + m * 9);
      }
    });
    if (t > 560 && !now1.paid) {
      now1.paid = true;
      tune(n > 0 ? [988, 1319, 1568, 1760] : [392, 330, 247], 80, "square");
    }
  }

  // Il tavolo dell'asta: in alto la proprietà in gioco, sotto un posto per ogni avversario.
  // drop = quanto manca all'arrivo della proprietà; deal, m = scambio in corso
  const rivals = () => BANKROLL.alive(game).filter((k) => k !== table.p);
  const seatX = (k) => MID + (rivals().indexOf(k) - (rivals().length - 1) / 2) * 80;

  function drawTable(drop, deal = null, m = 0) {
    if (!table) {
      drawColosseum();
      return;
    }
    const { p, i, offers, no, done } = table;
    const over = now1 && now1.e.t === "noTrade";
    const head = done || (deal && m === 1) ? "AFFARE FATTO!" : over ? "NESSUNO SCAMBIO"
      : idle() && game.phase === "accept" ? (p === mySeat() ? "QUALE PRENDI?" : `${who(p).toUpperCase()} SCEGLIE...`)
        : p === mySeat() ? "METTI ALL'ASTA" : `${who(p).toUpperCase()} METTE ALL'ASTA`;
    B.text(c, head, 82, 82, 11.5, head === "AFFARE FATTO!" ? "#2a9d4a" : INK2, "left", 172);
    face(p, MID - 52, 111, 15);
    drawSlot(MID - 30, 94, 84, 34);
    B.rect(c, 90, 138, 216, 1.2, "rgba(20, 40, 60, 0.14)");
    const deciding = idle() && game.phase === "offer" ? game.actor : -1;
    const winner = done ? done.to : deal ? deal.to : -1;
    // Il computer fa finta di pensarci: la luce passa da un'offerta all'altra
    const list = Object.keys(offers).map(Number);
    const eye = idle() && game.phase === "accept" && p !== mySeat() ? list[Math.floor(now() / 260) % list.length] : -1;
    rivals().forEach((k) => {
      const x = seatX(k);
      const off = no[k] || (winner >= 0 && k !== winner);
      face(k, x, 156, 12.5, off);
      if (eye === k) B.box(c, x - 36, 169, 72, 28, 6, "#ffd166");
      drawSlot(x - 33, 172, 66, 22);
      if (deciding === k) title3(".".repeat(1 + Math.floor(now() / 260) % 3), x, 187);
      if (no[k]) B.text(c, "PASSA", x, 186.5, 9, SOFT);
      if (offers[k] !== undefined && !(k === winner)) {
        c.save();
        if (off) c.globalAlpha *= 0.4;
        B.drawTile(c, offers[k], x - 33, 172, 66, 22, 0);
        c.restore();
      }
    });
    const up = [MID - 30, 94, 84, 34];
    if (winner < 0) {
      B.drawTile(c, i, up[0], up[1] - drop * 40, up[2], up[3], 0);
      return;
    }
    // Le due proprietà si scambiano di posto
    const q = done ? 1 : m;
    const down = [seatX(winner) - 33, 172, 66, 22];
    const mid = (a, b) => a.map((v, n) => v + (b[n] - v) * q);
    const bow = Math.sin(q * Math.PI) * 26;
    const [ax, ay, aw, ah] = mid(up, down);
    const [bx, by, bw, bh] = mid(down, up);
    B.drawTile(c, i, ax + bow, ay, aw, ah, 0);
    B.drawTile(c, offers[winner], bx - bow, by, bw, bh, 0);
    if (q === 1) title(`+${money(BANKROLL.TRADE_BONUS)} a testa`, 213, 11.5, "#2a9d4a");
  }

  const title3 = (str, x, y) => B.text(c, str, x, y, 16, SOFT);

  function drawSlot(x, y, w, h) {
    B.box(c, x, y, w, h, 4, "rgba(255, 255, 255, 0.55)");
    c.save();
    c.setLineDash([4, 3]);
    B.box(c, x, y, w, h, 4, null, 1, "#8fa3b0");
    c.restore();
  }

  function drawBig(p, head, big, color, size = 24) {
    face(p, MID, 106, 24);
    title(head, 156, 12, SOFT);
    title(big, 188, size, color);
  }

  function drawDeal(e, head) {
    const cell = CELLS[e.i];
    title(head, 92, 14);
    B.drawTile(c, e.i, MID - 52, 108, 104, 50, ["build", "unbuild"].includes(e.t) ? shown.houses[e.i] : 0);
    title(`${e.n > 0 ? "+" : ""}${money(e.n)}`, 192, 18, e.n > 0 ? "#2a9d4a" : "#c22338");
    if (e.t === "buy" && cell.kind === "city" && BANKROLL.sameColor(e.i).every((k) => shown.own[k] === e.p)) title(`Tutto il colore: affitto x${BANKROLL.sameColor(e.i).length} e può costruire!`, 213, 10, "#b3541e");
  }

  // up = quanto devono ancora scendere le sbarre (0 = chiuse)
  function drawJail(p, head, sub, up = 0) {
    face(p, MID, 118, 26);
    const y = -up * 46;
    for (let x = -24; x <= 24; x += 12) B.rect(c, MID + x - 1.6, 86 + y, 3.2, 64, "#6d7a94");
    B.rect(c, MID - 32, 84 + y, 64, 4, "#6d7a94");
    B.rect(c, MID - 32, 148 + y, 64, 4, "#6d7a94");
    title(head, 180, 15, "#c22338");
    title(sub, 201, 10.5, SOFT);
  }

  function drawIconScene(icon, head, sub) {
    B.drawIcon(c, icon, MID, 84, 2.2);
    title(head, 176, 15);
    title(sub, 199, 11.5, SOFT);
  }

  // Cosa c'è al centro quando aspetta una mossa
  function drawChoice() {
    const p = game.actor;
    const mine = p === mySeat();
    const player = game.players[p];
    if (!mine && table) {
      drawTable(0);
      return;
    }
    if (!mine) {
      drawColosseum();
      title(game.phase === "auction" ? `${who(p)} sceglie cosa mettere all'asta...` : `${who(p)} ci pensa...`, 209, 11.5, SOFT);
      return;
    }
    if (game.phase === "roll") {
      drawColosseum();
      B.drawDie(c, 5, 138, 203, 28);
    }
    if (game.phase === "jail") {
      drawJailFace(p);
      title(`Sei fermo per ${player.jail} turni`, 144, 13);
      title(`Paghi ${money(BANKROLL.BAIL)} per uscire al prossimo giro?`, 160, 10.5, SOFT);
    }
    if (game.phase === "buy") drawColosseum();
    if (game.phase === "auction") {
      B.text(c, "COSA METTI ALL'ASTA?", 82, 82, 12, INK2, "left", 172);
      B.text(c, "Toccala qui o sul tabellone", 82, 95, 8.8, SOFT, "left", 172);
    }
    if (game.phase === "offer") {
      face(game.turn, 92, 84, 12);
      B.drawTile(c, game.auction.i, 110, 72, 78, 25, 0);
      B.text(c, "all'asta", 194, 88, 9.5, SOFT, "left", 62);
      title("Cosa offri in cambio?", 115, 12);
    }
    if (game.phase === "accept") drawTable(0);
  }

  function drawJailFace(p) {
    face(p, MID, 100, 20);
    for (let x = -18; x <= 18; x += 9) B.rect(c, MID + x - 1.3, 75, 2.6, 50, "#6d7a94");
    B.rect(c, MID - 25, 74, 50, 3, "#6d7a94");
    B.rect(c, MID - 25, 124, 50, 3, "#6d7a94");
  }

  function drawPlates(t) {
    B.text(c, "Vince chi arriva", 439, 13, 7.4, "#cfd3d8");
    B.text(c, `a ${money(game.goal)}`, 439, 25, 10, "#8ddb3c");
    game.players.forEach((player, p) => {
      const y = plateY(p);
      const on = shown.turn === p && !shown.out[p];
      if (on) B.box(c, 401, y, 76, 46, 8, "rgba(255, 255, 255, 0.15)");
      face(p, 417, y + 22.5, 11.5, shown.out[p]);
      if (shown.jail[p] && !shown.out[p]) for (let x = -7; x <= 7; x += 7) B.rect(c, 417 + x - 0.8, y + 11, 1.6, 23, "#cfd8e6");
      if (shown.out[p]) {
        B.text(c, player.gone ? "USCITO" : "BANCAROTTA", 432, y + 25.5, 8, "#ff6b6b", "left", 44);
        return;
      }
      B.text(c, money(shown.cash[p]), 433, y + 21, 9.6, shown.cash[p] < 0 ? "#ff8b8b" : "#ffffff", "left", 42);
      B.text(c, money(shownWorth(p)), 433, y + 33, 8.2, "#8ddb3c", "left", 42);
      // La barretta del tempo, come su Plato: gialla, poi rossa
      if (p === mySeat() && clock && myTurn()) {
        const left = clamp(clock.left / clock.dur);
        B.box(c, 405, y + 39, 68, 4.5, 2.2, "rgba(0, 0, 0, 0.35)");
        if (left > 0.03) B.box(c, 405, y + 39, 68 * left, 4.5, 2.2, left > 0.25 ? "#ffd166" : "#ff6b6b");
      }
    });
    // Le cifre che salgono: verdi se entrano, rosse se escono
    floats.forEach((f) => {
      const k = (t - f.at) / 1500;
      c.save();
      c.globalAlpha = clamp((1 - k) * 2.5);
      const label = `${f.n > 0 ? "+" : ""}${money(f.n)}`;
      B.box(c, 404, plateY(f.p) - 5 - k * 7, 70, 14, 7, f.n > 0 ? "#2a9d4a" : "#c22338");
      B.text(c, label, 439, plateY(f.p) + 5.4 - k * 7, 9.4, "#ffffff", "center", 62);
      c.restore();
    });
    B.text(c, game.rounds ? `Turni rimasti: ${game.rounds - shown.round + 1}` : `Turno ${shown.round}`, 439, 246, 7.8, "#cfd3d8");
  }

  function drawPawns(t) {
    const e = now1 && now1.e;
    const k = now1 ? clamp((t - now1.at) / now1.dur) : 0;
    // In ordine di posto, così in gruppo si vedono tutti; chi si muove per ultimo, davanti
    const moving = e && (e.t === "walk" || e.t === "fly") ? e.p : -1;
    const order = BANKROLL.alive({ players: shown.out.map((out) => ({ out })) }).sort((a, b) => (a === moving) - (b === moving));
    order.forEach((p) => {
      const { id } = game.players[p];
      if (e && e.t === "walk" && e.p === p) {
        const pos = e.from + Math.min(e.n, (t - now1.at) / stepMs(e) / pace());
        const step = Math.floor(pos);
        if (now1.beat !== step) {
          now1.beat = step;
          beep(420 + (step % 2) * 60, 0.02, "triangle");
        }
        const [x, y] = B.trackAt(pos);
        B.drawPawn(c, id, p, x, y, { dir: B.heading(pos), walk: pos < e.from + e.n, lift: Math.abs(Math.sin((pos % 1) * Math.PI)) * 3, mark: true });
        return;
      }
      if (e && e.t === "fly" && e.p === p) {
        const [ax, ay] = B.trackAt(shown.pos[p]);
        const [bx, by] = B.trackAt(e.to);
        const m = ease(k);
        B.drawPawn(c, id, p, ax + (bx - ax) * m, ay + (by - ay) * m, { flying: true, lift: Math.sin(m * Math.PI) * 60, angle: m * Math.PI * 4 });
        return;
      }
      // Chi sta sulla stessa casella si mette di fianco
      const mates = order.filter((q) => shown.pos[q] === shown.pos[p]).sort((a, b) => a - b);
      const i = mates.indexOf(p);
      const [x, y] = B.trackAt(shown.pos[p]);
      const n = mates.length;
      const off = (i - (n - 1) / 2) * (n === 2 ? 18 : 9.5);
      B.drawPawn(c, id, p, x + off, y, { size: n > 2 ? 0.9 : 1, mark: p === shown.turn && !queue.length });
    });
  }

  function drawBits(t) {
    bits.forEach((b) => {
      if (b.cash) {
        B.drawBill(c, b.x, b.y, b.size, b.spin, Math.min(1, b.life * 2));
        return;
      }
      c.save();
      c.globalAlpha = Math.min(1, b.life * 3);
      c.translate(b.x, b.y);
      c.rotate(b.spin);
      c.fillStyle = b.color;
      c.fillRect(-b.size / 2, -b.size / 2, b.size, b.size);
      c.restore();
    });
  }

  function drawPlay(t) {
    B.drawBoard(c, shown.own, shown.houses);
    const e = now1 && now1.e;
    const spot = overlay === "deed" ? deed : e && ["buy", "rent", "build", "unbuild", "sell", "poor"].includes(e.t) ? e.i : idle() && game.phase === "buy" ? game.players[game.turn].pos : -1;
    if (spot >= 0) B.drawGlow(c, spot, t);
    auctionCells().forEach((a) => B.drawPick(c, a.i, t));
    c.save();
    ART.roundRect(c, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6);
    c.clip();
    if (overlay === "deed") drawColosseum();
    else if (overlay === "mine") {
      title("LE TUE PROPRIETÀ", 78, 13);
      title(!canManage() ? "Toccane una per vedere la scheda" : game.phase === "roll" ? "Toccane una per costruire o vendere" : "Toccane una per vendere (si costruisce prima di tirare)", 91, 8.8, SOFT);
    } else if (e) SCENES[e.t](e, clamp((t - now1.at) / now1.dur));
    else if (introOn()) drawColosseum();
    else if (game.phase !== "over") drawChoice();
    c.restore();
    drawPawns(t);
    drawLuckFlight();
    // La scheda sta sopra a tutto il tabellone, che si scurisce
    const card = overlay === "deed" ? deed : !overlay && myTurn() && game.phase === "buy" ? game.players[game.turn].pos : -1;
    if (card >= 0) {
      c.fillStyle = "rgba(24, 22, 30, 0.5)";
      c.fillRect(0, 0, B.BOARD_W, H);
      const mine = BANKROLL.ownerOf(game, card) === mySeat();
      B.drawDeed(c, card, game, overlay === "deed" ? deedHint(card) : "", mine);
    }
    drawPlates(t);
  }

  function dim(alpha) {
    c.fillStyle = `rgba(16, 20, 30, ${alpha})`;
    c.fillRect(0, 0, W, H);
  }

  const EMPTY = { own: {}, houses: {} };

  function drawLobby() {
    B.drawBoard(c, EMPTY.own, EMPTY.houses);
    dim(0.72);
    B.box(c, 40, 56, 400, 170, 12, "#ffffff");
    c.save();
    c.shadowColor = "rgba(0, 0, 0, 0.5)";
    c.shadowBlur = 8;
    B.text(c, "BANKROLL", W / 2, 38, 27, "#ffffff");
    c.restore();
    if (net) {
      B.box(c, 8, 14, 92, 22, 7, "#2b2933");
      B.text(c, `STANZA ${net.code}`, 54, 29, 10, "#ffd166");
    }
    if (waiting()) {
      B.paragraph(c, notice || "Mi siedo al tavolo...", W / 2, 130, 12, INK2, 340);
      return;
    }
    if (hosting()) {
      [["VINCE CHI HA", 92], ["DURATA", 124], [net ? "COMPUTER" : "AVVERSARI", 156]].forEach(([label, y]) => B.text(c, label, 60, y, 10.5, SOFT, "left"));
    } else {
      B.text(c, `Vince chi arriva a ${money(setup.goal)}`, W / 2, 96, 13, INK2);
      B.text(c, setup.rounds ? `Durata: ${setup.rounds} turni` : "Si gioca senza fine", W / 2, 116, 11, SOFT);
      const full = !people().includes(me);
      B.text(c, full ? "Il tavolo è pieno: questa partita la guardi" : `Quando ci siete tutti, ${nameOf(view.host)} fa partire la partita`, W / 2, 146, 10.5, "#c22338");
    }
    const ids = [...people(), ...lobbyBots()];
    ids.forEach((id, i) => {
      const x = W / 2 + (i - (ids.length - 1) / 2) * 74;
      const human = people().includes(id);
      ART.drawPortrait(c, id, x, 189, 14, { ring: id === me ? "#35a853" : human ? "#3a86d8" : "#8fa3b0" });
      B.text(c, id === me ? "TU" : nameOf(id).toUpperCase(), x, 219, 8.6, INK2);
      if (net && !human) B.text(c, "PC", x - 24, 193, 8.6, SOFT);
      if (wins[id]) B.text(c, `${wins[id]} V`, x + 27, 193, 8.6, "#e09a14");
    });
  }

  function drawIntro(t) {
    const s = (t - introAt) / 1000;
    const opening = clamp((s - (INTRO_MS / 1000 - 0.7)) / 0.7);
    ART.drawCurtain(c, ease(clamp(s / 0.35)) * (1 - ease(opening)));
    const show = clamp((s - 0.35) / 0.3);
    if (show <= 0 || opening >= 1) return;
    c.save();
    c.globalAlpha = show * (1 - Math.min(1, opening * 1.8));
    const pop = 1 + (1 - show) * 0.6;
    B.text(c, "BANKROLL", W / 2 + 2, 130, 44 * pop, "#3a0a12");
    B.text(c, "BANKROLL", W / 2, 128, 44 * pop, GOLD);
    B.text(c, `Vince chi arriva a ${money(game.goal)}`, W / 2, 158, 14, "#fdf3d3");
    game.players.forEach((player, p) => face(p, W / 2 + (p - (game.players.length - 1) / 2) * 60, 200, 18));
    c.restore();
  }

  // Finale: il vincitore al centro sotto una pioggia di banconote, gli altri in fila sotto
  function drawEnd(t) {
    const s = (t - endAt) / 1000;
    B.drawBoard(c, shown.own, shown.houses);
    dim(clamp(s / 0.5) * 0.78);
    const { winner, players } = game;
    ART.drawRays(c, W / 2, 104, 190, s * 0.5, clamp((s - 0.4) / 0.6) * 0.8);
    if (s > 0.5 && bits.length < 26 && Math.random() < 0.2) {
      // Solo ai lati: in mezzo ci sono le scritte
      const x = Math.random() * 56;
      bits.push({ cash: true, rain: true, x: Math.random() < 0.5 ? x : W - x, y: -10, vx: (Math.random() - 0.5) * 6, vy: 34 + Math.random() * 40, life: 9, size: 6 + Math.random() * 3, spin: Math.random() * 6 });
    }
    drawBits(t);
    const pop = ease(clamp(s / 0.5));
    if (pop <= 0) return;
    face(winner, W / 2, 96, 38 * pop);
    const fall = clamp((s - 0.6) / 0.45);
    if (fall > 0) ART.drawCrown(c, W / 2, -20 + 64 * fall * fall, 40);
    c.save();
    c.globalAlpha = clamp((s - 1) / 0.4);
    const mine = winner === mySeat();
    B.text(c, mine ? "HAI VINTO!" : `VINCE ${who(winner).toUpperCase()}!`, W / 2, 162, 24, GOLD, "center", 400);
    const rich = BANKROLL.netWorth(game, winner) >= game.goal;
    const alone = players.some((x) => x.gone) ? "Gli altri sono fuori" : "Gli altri sono in bancarotta";
    const why = rich ? "Obiettivo raggiunto" : BANKROLL.alive(game).length === 1 ? alone : "Il più ricco alla fine dei turni";
    B.text(c, `${why}: ${money(BANKROLL.netWorth(game, winner))}`, W / 2, 178, 10.5, "#e8e4ee");
    const rest = players.map((_, p) => p).filter((p) => p !== winner).sort((a, b) => players[a].place - players[b].place);
    rest.forEach((p, i) => {
      const x = W / 2 + (i - (rest.length - 1) / 2) * 118;
      face(p, x - 30, 212, 13, players[p].out);
      B.text(c, `${players[p].place}° ${who(p)}`, x - 11, 210, 9.6, "#ffffff", "left", 66);
      B.text(c, players[p].out ? (players[p].gone ? "uscito" : "bancarotta") : money(BANKROLL.netWorth(game, p)), x - 11, 222, 9, players[p].out ? "#ff8b8b" : "#8ddb3c", "left", 66);
    });
    c.restore();
  }

  function drawHelp() {
    B.box(c, 20, 10, W - 40, 236, 12, "#ffffff");
    B.text(c, "COME FUNZIONA", W / 2, 32, 15, INK2);
    [
      ["VINCERE", ["Arriva per primo al patrimonio scelto: soldi più valore delle", "proprietà e delle case. Se finiscono i turni vince il più ricco."]],
      ["DADO", ["Ne tiri uno. Col 6 tiri ancora. Se passi dal VIA prendi 200 $.", "Case e albergo si costruiscono solo prima di tirare."]],
      ["CITTÀ", ["Se è libera puoi comprarla, poi chi ci arriva ti paga. Con tutto", "il colore l'affitto sale e puoi costruire: 2 case e poi l'albergo."]],
      ["SERVIZI", ["Porto, treno, elettricità e aereo: più ne hai, più rendono."]],
      ["ASTA", ["Metti in gioco una tua proprietà: gli altri offrono una delle loro.", "Se scambi, 100 $ a testa."]],
      ["PRIGIONE", ["Tre turni fermo, oppure paghi subito 150 $ ed esci al giro dopo."]],
      ["FUORI", ["Se scendi sotto i -500 $, oppure se soldi, proprietà e case messi", "insieme arrivano a zero. Vendendo recuperi l'80% del prezzo."]],
      ["TEMPO", ["25 secondi a scelta, 90 nell'asta. Se scade, il gioco tira e passa per te.", "Online, dopo 3 turni persi di fila, al successivo sei fuori."]]
    ].reduce((y, [head, lines]) => {
      B.text(c, head, 34, y, 9.4, "#c22338", "left");
      lines.forEach((line, i) => B.text(c, line, 112, y + i * 11.5, 9.4, INK2, "left", 336));
      return y + lines.length * 11.5 + 4.5;
    }, 53);
  }

  function loop(t) {
    if (!active) return;
    // Il browser a volte azzera il canvas: la scala si rimette a ogni fotogramma
    c.setTransform(B.SCALE, 0, 0, B.SCALE, 0, 0);
    updateBits(Math.min(0.05, (t - lastT) / 1000 || 0), t);
    lastT = t;
    // Online la partita non si ferma per nessuno
    if (net || (overlay !== "quit" && overlay !== "help")) stepMatch(t);
    else {
      // In pausa: la scena riprende da dov'era
      const gone = Math.min(100, t - pausedAt);
      if (now1) now1.at += gone;
      if (botAt) botAt += gone;
    }
    pausedAt = t;
    if (phase === "lobby") drawLobby();
    else if (phase === "end") drawEnd(t);
    else {
      drawPlay(t);
      drawBits(t);
    }
    if (overlay === "help" || overlay === "quit") dim(0.6);
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      B.box(c, 80, 88, 320, 112, 12, "#ffffff");
      B.text(c, "LASCI LA PARTITA?", W / 2, 116, 16, INK2);
      B.text(c, net ? "Quello che hai costruito andrà perso" : "La partita resta qui: la riprendi al cancello", W / 2, 135, 10.5, SOFT);
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      // I tasti piccoli di lato non si scelgono da soli: premere A a vuoto non deve aprirli
      const main = buttons.filter((b) => !b.disabled && !["help", "exit", "quit"].includes(b.id));
      const first = (overlay === "mine" ? null : main.find((b) => ["start", "stay", "buy", "close"].includes(b.id))) || main[0];
      focusId = first ? first.id : "";
    }
    buttons.forEach((b) => {
      if (b.tone !== "tile") {
        B.drawButton(c, b, b.id === focusId);
        return;
      }
      B.drawTile(c, b.cell, b.x, b.y, b.w, b.h, BANKROLL.housesOn(game, b.cell));
      if (b.id === focusId) B.box(c, b.x - 1.6, b.y - 1.6, b.w + 3.2, b.h + 3.2, 5, null, 1.8);
    });
    if (phase === "play" && introOn()) drawIntro(t);
    rafId = requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 6. APERTURA E CHIUSURA (mette in pausa game.js senza toccarlo)
  // ----------------------------------------
  let pausedAt = 0;

  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    for (const k in inputDown) inputDown[k] = false;
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openBankroll(saved = null) {
    if (active) return;
    initAudio();
    dialogue.active = false;
    gameStarted = false;
    clearRpgInputs();
    active = true;
    me = window.ONLINE ? ONLINE.getCharacter() : "nick";
    phase = "lobby";
    game = null;
    shown = null;
    queue = [];
    now1 = null;
    overlay = "";
    focusId = "";
    bits = [];
    floats = [];
    wins = {};
    introAt = -9999;
    net = null;
    view = null;
    notice = "";
    match = 0;
    log = [];
    seq = 0;
    seen = 0;
    remote = null;
    sent = null;
    IDS.forEach(ART.getPortrait);
    const room = window.ONLINE && window.BANKROLL_RETE && ONLINE.getRoom();
    setup.bots = room ? 0 : Math.min(3, botPool().length);
    if (room) joinTable(room);
    else if (saved) resumeMatch(saved);
    canvas.style.display = "block";
    rafId = requestAnimationFrame(loop);
  }

  function closeBankroll() {
    if (!active) return;
    if (net) {
      // Se la partita la facevo andare avanti io, lascio agli altri la situazione senza di me
      if (net.isHost() && phase === "play" && game && mySeat() >= 0 && BANKROLL.forfeit(game, mySeat())) take();
      net.leave(net.isHost() ? makeView() : null);
      net = null;
    }
    active = false;
    cancelAnimationFrame(rafId);
    canvas.style.display = "none";
    clearRpgInputs();
    gameStarted = true;
  }

  // Stanza chiusa mentre si gioca: si torna al titolo, quindi anche il gioco si chiude
  window.addEventListener("online-room-closed", closeBankroll);

  // ----------------------------------------
  // 7. CANCELLO IV
  // ----------------------------------------
  EXTRA.setInteract("colosseo", "cancello_arena_4", (g) => {
    if (!isOnline() && state.party.length === 0) {
      g.say("CANCELLO IV", [
        "Un tabellone grande come una piazza, un dado e un sacco di banconote.",
        "Da solo contro chi giochi? Torna con almeno un amico della compagnia, oppure entra in ONLINE dal titolo."
      ]);
      return;
    }
    const room = window.ONLINE && ONLINE.getRoom();
    const intro = `Un giro del mondo in 32 caselle: compri, costruisci e fai pagare gli altri. ${room ? "Chi è nella stanza può sedersi: da 2 a 4 giocatori." : "Da solo si gioca contro il computer."}`;
    const saved = room ? null : savedMatch();
    const worth = saved && BANKROLL.netWorth(saved.game, saved.game.players.findIndex((p) => p.id === saved.me));
    const sit = saved
      ? [
        { text: `Riprendo la partita (${money(worth)})`, action: () => openBankroll(saved) },
        { text: "Ne comincio un'altra", action: () => openBankroll() }
      ]
      : [{ text: "Gioca", action: () => openBankroll() }];
    g.ask("CANCELLO IV • BANKROLL", saved ? "Il tabellone è ancora lì, e nessuno ha toccato i tuoi soldi." : intro, [
      ...sit,
      {
        text: "Come si gioca?",
        action: () => g.say("CANCELLO IV • BANKROLL", [
          "Tiri un dado e vai avanti. Se la città è libera puoi comprarla: da lì in poi chi ci arriva ti paga l'affitto.",
          "Con tutte le città di un colore l'affitto raddoppia (o triplica, se sono 3) e puoi costruire: due case e poi un albergo.",
          "Vince chi arriva per primo al patrimonio scelto all'inizio. Chi scende sotto i -500 $ è fuori."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.BANKROLL_TABLE = { open: () => openBankroll(), close: closeBankroll, isOpen: () => active, getGame: () => game };
})();
