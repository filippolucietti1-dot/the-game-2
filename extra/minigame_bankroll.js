// ==========================================
// EXTRA/MINIGAME_BANKROLL.JS - Bankroll nel Colosseo (Cancello IV)
// Si gira il mondo comprando città e si vive di affitti: vince chi arriva prima al patrimonio scelto.
// Da soli contro il computer (la partita lasciata a metà si riprende) o online. Quattro caselle portano in un
// altro mondo: lì si cambia proprio posto (place), con i disegni di bankroll_mondi.js.
// Ogni mossa produce un elenco di fatti (game.events): qui si raccontano uno alla volta, e solo
// quando sono finiti tocca al prossimo.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.BANKROLL || !window.BANKROLL_ART || !window.BANKROLL_MONDI) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const ART = POKER_ART;          // ritratti, sipario, corona, raggi
  const B = BANKROLL_ART;
  const M = BANKROLL_MONDI;       // i quattro mondi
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
  canvas.dataset.nomiVeri = "1";  // online.js non deve scambiare la mia pedina con quella di Nick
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
  const TRAP_MS = 12000;          // per nascondere una trappola basta poco: gli altri aspettano
  const SLOWER = [1, 0.72, 0.48];
  const QUICK_MS = 7000;          // Torre e Tre Porte: chi l'ha già lasciato scadere in questo turno non fa aspettare gli altri
  const KICK_AFTER = 3;           // online: dopo tanti turni persi, al successivo si esce
  const LATE_MS = 6000;           // online: tolleranza (rete lenta, scene saltate solo da me) prima di muovere al posto di un altro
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
  let place = { id: "board", from: "board", at: -9999 }; // cosa si vede: il tabellone o uno dei mondi, e da quando
  let stage = null;               // Torre o Tre Porte in corso: { kind, p, floor } o { kind, p, sum, rows: [{ by, hid, pick, good }] }
  let away = null;                // chi è appena uscito da Paradiso o Inferno: { p, id, pos, sum }
  let room = { row: 0, at: -9999 }; // la stanza delle porte che si vede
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
    place = { id: "board", from: "board", at: -9999 };
    stage = null;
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
      world: game.players.map((p) => (p.world ? { ...p.world } : null)),
      own: { ...game.own },
      houses: { ...game.houses }
    };
    const { trial } = game;
    if (trial) {
      stage = { ...trial, p: game.turn, die: stage && stage.die };
      // Dove sono le trappole non lo si tiene nemmeno da parte
      if (trial.rows) stage.rows = trial.rows.map(({ by, trap, pick }) => ({ by, hid: trap >= 0, pick, good: pick >= 0 && pick !== trap }));
    }
    const inside = shown.world[game.turn];
    goPlace(game.phase === "over" ? "board" : trial ? trial.kind : inside ? inside.id : "board");
  }

  // Si passa da un posto all'altro attraverso il portale
  const SWAP_MS = 800;
  function goPlace(id, p = shown.turn) {
    if (place.id === id) return;
    // p = chi ci va: il portale si chiude attorno a lui
    place = { id, from: place.id, at: now(), p };
    tune(id === "board" ? [784, 587, 440] : [440, 587, 784], 70, "sine");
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
    if (mine && !auto) awake(p);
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
  // Come si segna un tempo scaduto: nel proprio turno, o nascondendo una trappola in quello di un altro
  const lateKey = (p) => `${game.turn === p ? "" : "t"}${turnKey()}`;
  function awake(p) {
    idleTurns[p] = 0;
    lateOn[p] = "";
  }

  // Quanto tempo ha p: meno se nei turni prima l'ha lasciato scadere
  function timeFor(p) {
    const missed = (idleTurns[p] || 0) - (lateOn[p] === turnKey() ? 1 : 0);
    const base = ["auction", "offer", "accept"].includes(game.phase) ? AUCTION_MS : game.phase === "trap" ? TRAP_MS : TURN_MS;
    const time = base * SLOWER[Math.max(0, Math.min(missed, SLOWER.length - 1))];
    return lateOn[p] === lateKey(p) && ["trap", "door", "tower"].includes(game.phase) ? Math.min(QUICK_MS, time) : time;
  }

  // Tempo scaduto: si tira da soli, non si compra, si resta dentro e nell'asta si passa.
  // Sulla Torre ci si ferma, alle Tre Porte sceglie il caso.
  // Online chi salta troppi turni di fila alla volta dopo è fuori
  function expire(p) {
    if (game.turn === p && lateOn[p] !== turnKey()) {
      if (net && (idleTurns[p] || 0) >= KICK_AFTER) {
        if (BANKROLL.forfeit(game, p)) take();
        return;
      }
      idleTurns[p] = (idleTurns[p] || 0) + 1;
      lateOn[p] = turnKey();
    } else if (game.turn !== p) lateOn[p] = lateKey(p);
    const { trial } = game;
    move({ roll: "roll", jail: "stay", tower: trial && trial.floor ? "stay" : "roll" }[game.phase] || "pass", undefined, true);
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
    if (net || (!["help", "worlds", "quit"].includes(overlay))) clock.left -= elapsed(clock.last, t);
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
  const idle = () => phase === "play" && !now1 && queue.length === 0 && !introOn() && now() - place.at > SWAP_MS * 0.8;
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
      if (!now1.mid && MIDWAY[now1.e.t] && t - now1.at >= now1.dur * MIDWAY[now1.e.t].at) midway();
      if (t - now1.at < now1.dur) return;
      if (!now1.mid && MIDWAY[now1.e.t]) midway();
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
      // Se cambia posto, il racconto aspetta che il portale si riapra
      const next = placeFor(e);
      const wait = next && next !== place.id ? SWAP_MS * 0.6 : 0;
      if (next) goPlace(next);
      now1 = { e, at: t + wait, dur: DURATION[e.t](e) * pace(), beat: -1, mid: false };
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
      botAt = t + ({ roll: 120, offer: 900, accept: 1700, trap: 150, door: 600 }[game.phase] || 700) * pace();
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
    place.at = -9999;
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
    awake(p);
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
  const mineOrHuman = (p) => !game.players[p].cpu;
  // Una casella di cammino; i viaggi lunghi delle carte vanno più in fretta
  const stepMs = (e) => (e.n > 6 ? 85 : 190);
  const DURATION = {
    turn: (e) => (e.p === mySeat() ? 650 : 380), roll: () => 1050, walk: (e) => e.n * stepMs(e) + 120, fly: () => 1400,
    salary: () => 1400, bail: () => 1050, buy: () => 1100, build: () => 750, unbuild: () => 750, sell: () => 850,
    rent: () => 2000, poor: () => 1100, jail: () => 1700, stay: () => 1100, card: () => 3900,
    auction: () => 1500, put: () => 1100, offer: () => 750, noOffer: () => 600, trade: () => 2400, bonus: () => 450, noTrade: () => 1200, noAuction: () => 1100,
    // Negli altri mondi; quando gioca il computer si va più svelti
    enter: (e) => (mineOrHuman(e.p) ? 3500 : 2600), leave: (e) => (mineOrHuman(e.p) ? 1900 : 1400),
    wwalk: (e) => e.n * 210 + 150, wjump: () => 1200, wcash: () => 950,
    climb: () => 1400, fall: () => 2600, prize: () => 1200, trap: () => 550, door: (e) => (mineOrHuman(e.p) ? 2900 : 2100),
    again: () => 850, out: (e) => (e.gone ? 1600 : 500), over: () => 300
  };
  // Questi si possono saltare con un tocco
  const SKIP = ["fly", "salary", "card", "rent", "auction", "trade", "put", "offer", "noOffer", "jail", "stay", "poor", "noAuction", "noTrade", "enter", "leave", "door", "trap", "fall"];

  // Dove si vede un fatto (null = dove si è già). In un mondo si entra a metà di "enter"
  function placeFor(e) {
    if (e.t === "turn") return shown.world[e.p] ? shown.world[e.p].id : "board";
    return ["leave", "out", "over"].includes(e.t) ? "board" : null;
  }

  // Quello che succede nel mezzo di un fatto, non all'inizio né alla fine
  const MIDWAY = {
    enter: {
      at: 0.4,
      run(e) {
        if (BANKROLL.WORLDS[e.w]) shown.world[e.p] = { id: e.w, pos: 0, sum: 0 };
        else stage = e.w === "torre" ? { kind: e.w, p: e.p, floor: 0 } : { kind: e.w, p: e.p, sum: 0, rows: e.by.map((by) => ({ by, hid: false, pick: -1, good: false })) };
        room = { row: 0, at: -9999 };
        goPlace(e.w, e.p);
      }
    },
    door: {
      at: 0.46,
      run(e) {
        shown.cash[e.p] += e.n;
        floatCash(e.p, e.n);
        if (!e.good) {
          shown.cash[e.to] -= e.n;
          floatCash(e.to, -e.n);
          beep(90, 0.18, "sawtooth", 0.07);
        }
        if (stage && stage.rows) {
          Object.assign(stage.rows[e.row], { pick: e.side, good: e.good });
          stage.sum += e.n;
        }
        const x = M.doorX[e.side];
        if (e.good) for (let i = 0; i < 9; i++) bits.push({ cash: true, x, y: 150, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 90, life: 1, size: 6, spin: Math.random() * 6 });
      }
    },
    climb: {
      at: 0.8,
      run(e) {
        if (stage) Object.assign(stage, { floor: e.floor, die: e.n });
        const [x, y] = M.perch(e.floor);
        burst(x, y, 9, M.FLOOR_COLORS[e.floor - 1][0]);
        tune([523 + e.floor * 60, 784 + e.floor * 60], 70, "triangle");
      }
    },
    fall: { at: 0.62, run() { if (stage) stage.die = 1; beep(70, 0.3, "sawtooth", 0.08); } },
    jail: { at: 0.2, run() { beep(110, 0.12, "square", 0.07); beep(70, 0.2, "sawtooth", 0.06); } }
  };

  function midway() {
    now1.mid = true;
    MIDWAY[now1.e.t].run(now1.e);
  }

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
    if (["salary", "cash", "bail", "bonus", "wcash", "prize"].includes(e.t)) {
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
      // Se era in un altro mondo non ci resta la sua pedina
      if (shown.world[e.p]) away = { p: e.p, ...shown.world[e.p] };
      shown.world[e.p] = null;
      Object.keys(shown.own).forEach((i) => {
        if (shown.own[i] !== e.p) return;
        delete shown.own[i];
        delete shown.houses[i];
      });
    }
    if (e.t === "enter") tune([330, 392, 494, 587, 740], 110, "sine");
    if (e.t === "wjump") tune(e.to > e.from ? [523, 659, 784, 988] : [494, 392, 311, 233], 90, "triangle");
    if (e.t === "wcash") {
      const w = shown.world[e.p];
      if (w) w.sum += e.n;
      laughAt = now() / 1000;
    }
    if (e.t === "wjump" && e.to < e.from) laughAt = now() / 1000;
    if (e.t === "leave") {
      if (shown.world[e.p]) away = { p: e.p, ...shown.world[e.p] };
      shown.world[e.p] = null;
      if (e.n) tune(e.n > 0 ? [523, 659, 784, 1047] : [392, 330, 262], 100, "triangle");
    }
    if (e.t === "trap") {
      showRoom(e.row);
      if (stage && stage.rows) stage.rows[e.row].hid = true;
      beep(260, 0.06, "square");
    }
    if (e.t === "door") {
      showRoom(e.row);
      tune([330, 294], 160, "sine");
    }
  }

  function settle(e) {
    if (e.t === "walk") shown.pos[e.p] = (e.from + e.n) % SIZE;
    if (e.t === "fly") shown.pos[e.p] = e.to;
    if (e.t === "wwalk" && shown.world[e.p]) shown.world[e.p].pos = e.from + e.n;
    if (e.t === "wjump" && shown.world[e.p]) shown.world[e.p].pos = e.to;
    if (e.t === "fall" && stage) stage.floor = 0;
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

  let laughAt = -99;              // quando ha riso il gigante (secondi)

  function showRoom(row) {
    if (room.row !== row) room = { row, at: now() };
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
    if (overlay === "help") {
      return [
        btn("close", "HO CAPITO", 116, 252, 120, 26, "green", () => { overlay = ""; }),
        btn("worlds", "I 4 PORTALI", 244, 252, 120, 26, "gold", () => { overlay = "worlds"; })
      ];
    }
    if (overlay === "worlds") return [btn("close", "HO CAPITO", 180, 252, 120, 26, "green", () => { overlay = ""; })];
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
    if (game.phase === "roll" && player.world) {
      return own.length
        ? [btn("roll", "TIRA", 116, 180, 96, 29, "green", () => move("roll")), ...mine(218, 184, 66)]
        : [btn("roll", "TIRA", 141, 180, 114, 29, "green", () => move("roll"))];
    }
    if (game.phase === "tower") {
      const { x, w } = M.CARD;
      const up = () => move("roll");
      if (!game.trial.floor) return [btn("roll", "TIRA E SALI", x + 21, 180, w - 42, 30, "green", up)];
      return [
        btn("roll", "SALGO", x + 10, 180, 72, 30, "green", up, { size: 12 }),
        btn("stop", "MI FERMO", x + 90, 180, 72, 30, "gold", () => move("stay"), { size: 11 })
      ];
    }
    if (game.phase === "trap" || game.phase === "door") {
      const tone = game.phase === "trap" ? "red" : "blue";
      return [["left", "SINISTRA"], ["right", "DESTRA"]].map(([id, label], k) => btn(id, label, M.doorX[k] - 44, 214, 88, 28, tone, () => move("accept", k), { size: 11.5 }));
    }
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
    const gap = rows > 3 ? 3 : 4.5;
    const h = Math.min(22, room / rows - gap);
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

  // Vendere una proprietà non si può annullare: si preme due volte
  const SURE_MS = 3000;
  let sure = { i: -1, at: -9999 };

  function deedButtons() {
    const p = mySeat();
    const close = (x, w) => btn("close", "CHIUDI", x, 204, w, 26, "grey", () => { overlay = deedFrom; }, { size: 10 });
    // Mentre si vede la casa che spunta i pulsanti restano lì, spenti: chi tocca due volte non chiude la scheda
    const busy = !canManage() && game.phase === "roll" && game.actor === p && Boolean(sent || (now1 && ["build", "unbuild"].includes(now1.e.t) && now1.e.p === p));
    if (!(canManage() || busy) || BANKROLL.ownerOf(game, deed) !== p) return [close(159, 78)];
    const act = (id, label, x, y, w, h, tone, action, size) => btn(id, label, x, y, w, h, tone, busy ? null : action, { size, busy });
    const asked = sure.i === deed && now() - sure.at < SURE_MS;
    const sell = (label, x, y, w, h, size) => act("sell", asked ? "SICURO? VENDI" : label, x, y, w, h, "red", () => {
      if (!asked) {
        sure = { i: deed, at: now() };
        return;
      }
      sure = { i: -1, at: -9999 };
      move("sell", deed);
      overlay = "";
    }, size);
    const all = money(BANKROLL.sellValue(game, deed));
    if (CELLS[deed].kind !== "city") return [sell(`VENDI  +${all}`, 113, 204, 100, 26, 9.5), close(219, 64)];
    const houses = BANKROLL.housesOn(game, deed);
    const build = act("build", houses < BANKROLL.MAX_HOUSES ? `${houses === 2 ? "ALBERGO" : "CASA"}  -${money(BANKROLL.houseCost(deed))}` : "AL MASSIMO", 200, 188, 83, 23, "blue",
      game.phase === "roll" && BANKROLL.canBuild(game, p, deed) ? () => move("build", deed) : null, 9);
    const undo = act("unbuild", `TOGLI ${houses === 3 ? "ALBERGO" : "CASA"}  +${money(BANKROLL.houseValue(deed))}`, 113, 188, 83, 23, "gold", houses ? () => move("unbuild", deed) : null, 8);
    return [undo, build, sell(`${houses ? "VENDI TUTTO" : "VENDI"}  +${all}`, 113, 215, 83, 23, 8), { ...close(200, 83), y: 215, h: 23, size: 9 }];
  }

  // Un tocco dato per saltare una scena non deve premere il pulsante che compare in quel momento
  const FRESH_MS = 280;
  let choiceKey = "";
  let choiceAt = -9999;
  function watchChoice() {
    const key = phase === "play" && myTurn() ? `${game.step}:${game.phase}` : "";
    if (key && key !== choiceKey) choiceAt = now();
    choiceKey = key;
  }

  function press(id) {
    const b = getButtons().find((x) => x.id === id);
    if (!b || b.disabled) return;
    if (phase === "play" && !overlay && !["help", "exit", "quit"].includes(id) && now() - choiceAt < FRESH_MS) return;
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
    if (t - now1.at < 350) return;
    // Portali e porte: prima si salta al momento importante, poi alla fine
    const jump = ["enter", "door"].includes(now1.e.t) && !now1.mid ? now1.dur * MIDWAY[now1.e.t].at : 0;
    if (jump) now1.at = Math.min(now1.at, t - jump);
    else now1.dur = Math.min(now1.dur, t - now1.at);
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
    if (phase !== "play" || introOn() || ["help", "worlds", "quit"].includes(overlay)) return;
    if (place.id !== "board" && !overlay) {
      // Alle Tre Porte si può toccare direttamente la porta
      const { w, h, base } = M.DOOR;
      const side = M.doorX.findIndex((dx) => Math.abs(x - dx) < w / 2 && y < base && y > base - h);
      if (side >= 0 && myTurn() && ["trap", "door"].includes(game.phase)) press(["left", "right"][side]);
      else skip();
      return;
    }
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
    fly(e, k) {
      drawChase(e.p, k);
      title("IN PRIGIONE!", 210, 16, "#c22338");
    },
    salary(e, k) { drawFinishLine(e, k); },
    bail(e, k) {
      const up = ease(clamp((k - 0.12) / 0.4));
      drawJail(e.p, `${money(e.n)}`, "Paga: esce al prossimo giro", up);
      if (up === 1) M.sparkle(c, MID + 26, 94, 7 * Math.sin(clamp((k - 0.52) / 0.4) * Math.PI), GOLD);
    },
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
    jail(e, k) {
      // Le sbarre cadono di colpo, la cella trema, poi scatta il lucchetto
      const fall = clamp(k / 0.2);
      drawSiren(k * 7, 0.42 * (1 - clamp((k - 0.5) / 0.3)));
      const jolt = k > 0.2 && k < 0.36 ? 1 - (k - 0.2) / 0.16 : 0;
      c.save();
      c.translate(Math.sin(k * 320) * 3 * jolt, Math.abs(Math.sin(k * 260)) * 3 * jolt);
      drawJail(e.p, "IN PRIGIONE!", `Fermo per ${BANKROLL.JAIL_TURNS} turni`, 1 - fall * fall);
      if (fall === 1) {
        const dust = clamp((k - 0.2) / 0.3);
        if (dust < 1) for (let i = 0; i < 10; i++) B.oval(c, MID + (i - 4.5) * 9 * (1 + dust), 153 - Math.sin(i * 2.4 + 1) * 5 * dust, 5 * (1 - dust) + 1, 4 * (1 - dust) + 1, `rgba(120, 130, 145, ${0.55 * (1 - dust)})`);
        // Scintille dove il ferro batte per terra, poi un lampo quando scatta il lucchetto
        const spark = clamp((k - 0.2) / 0.16);
        if (spark < 1) for (let i = 0; i < 8; i++) {
          const a = Math.PI * (1.08 + i * 0.12);
          M.line(c, [[MID + Math.cos(a) * (30 + spark * 26), 150 + Math.sin(a) * (4 + spark * 26)], [MID + Math.cos(a) * (36 + spark * 34), 150 + Math.sin(a) * (8 + spark * 32)]], i % 2 ? "#ffffff" : GOLD, 2.2 * (1 - spark));
        }
        drawPadlock(MID, 122, clamp((k - 0.34) / 0.14), clamp((k - 0.5) / 0.08));
        const click = clamp((k - 0.57) / 0.2);
        if (click > 0 && click < 1) {
          c.globalAlpha = 1 - click;
          B.box(c, MID - 12 - click * 20, 109 - click * 20, 24 + click * 40, 24 + click * 40, 12 + click * 20, null, 2.6, GOLD);
          for (let i = 0; i < 6; i++) M.sparkle(c, MID + Math.cos(i * 1.05) * (14 + click * 24), 121 + Math.sin(i * 1.05) * (14 + click * 24), 5, i % 2 ? "#ffffff" : GOLD);
          c.globalAlpha = 1;
        }
      }
      c.restore();
    },
    stay(e, k) {
      drawJail(e.p, who(e.p).toUpperCase(), e.n ? `Resta dentro: ancora ${e.n} ${e.n === 1 ? "turno" : "turni"}` : "Al prossimo turno esce");
      // I giorni segnati sul muro: quello di adesso si barra mentre si guarda
      for (let i = 0; i < BANKROLL.JAIL_TURNS; i++) {
        const x = MID + 52 + i * 15;
        const cut = BANKROLL.JAIL_TURNS - e.n - 1 - i;
        B.rect(c, x, 106, 3.4, 24, "#5f6d78");
        const q = cut > 0 ? 1 : cut === 0 ? clamp((k - 0.2) / 0.25) : 0;
        if (q) M.line(c, [[x - 5, 127], [x - 5 + 14 * q, 127 - 18 * q]], "#c22338", 2.8);
      }
    },
    card(e, k) { drawLuckStage(e); },
    auction(e, k) {
      const hit = Math.abs(Math.sin(clamp(k / 0.55) * Math.PI * 2));
      c.save();
      c.translate(MID, 142);
      c.rotate(-0.5 * hit);
      B.drawIcon(c, "auction", 0, -52, 2.1);
      c.restore();
      const wave = (clamp(k / 0.55) * 2) % 1;
      if (k > 0.14 && k < 0.6) {
        c.beginPath();
        c.ellipse(MID - 22, 150, 10 + wave * 34, 3 + wave * 8, 0, 0, Math.PI * 2);
        c.strokeStyle = `rgba(224, 154, 20, ${1 - wave})`;
        c.lineWidth = 2.4;
        c.stroke();
      }
      title("ASTA!", 174, 20);
      title(`${money(BANKROLL.TRADE_BONUS)} a testa a chi si scambia una proprietà`, 199, 10.5, SOFT);
    },
    put(e, k) { drawTable(1 - ease(clamp(k / 0.35))); },
    offer() { drawTable(0); },
    noOffer() { drawTable(0); },
    bonus() {
      if (table && table.done) drawHandshake(table.done, 1);
      else drawTable(0);
    },
    trade(e, k) { drawHandshake(e, k); },
    noTrade() {
      if (table) drawTable(0);
      else drawIconScene("auction", "ASTA", "Nessuno scambio");
    },
    noAuction() { drawIconScene("auction", "ASTA", "Non c'è niente da scambiare"); },
    enter(e, k) { drawPortal(e, k); },
    leave(e, k) { drawReturn(e, k); },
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
    B.box(c, x + w / 2 - 34, y + h / 2 - 34, 68, 68, 34, "#e8f8ec");
    B.drawIcon(c, "luck", x + w / 2, y + h / 2 - 30, 2);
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
  const HALO = { good: "255, 209, 102", bad: "194, 35, 56", move: "58, 134, 216" };
  function drawLuckStage(e) {
    const t = now() - now1.at;
    const kind = luckKind(BANKROLL.CARDS[e.card]);
    const { x, y, w, h } = LUCK;
    // Il quadrifoglio vola fin qui (drawLuckFlight), si apre e diventa la carta, che si gira
    const grow = ease(clamp((t - 420) / 200));
    if (!grow) {
      drawColosseum();
      return;
    }
    const open = clamp((t - 820) / 260);
    const age = t - 900;
    // Dietro la carta: luce d'oro se va bene, rossa se va male, blu se si parte
    if (open > 0) {
      B.oval(c, MID, 144, 126, 100, M.rad(c, MID, 144, 126, `rgba(${HALO[kind]}, ${0.55 * open * (0.88 + 0.12 * Math.sin(t / 160))})`, `rgba(${HALO[kind]}, 0)`));
      if (kind === "good") ART.drawRays(c, MID, 144, 150, t / 1800, open * 0.8);
      drawLuckAir(kind, age, open);
    }
    const flip = clamp((t - 620) / 280);
    const lift = Math.sin(flip * Math.PI);
    const land = Math.sin(clamp((t - 900) / 180) * Math.PI);
    const shake = kind === "bad" && age > 0 && age < 400 ? Math.sin(t / 22) * 3 * (1 - age / 400) : 0;
    const size = grow * (1 + 0.05 * lift - 0.045 * land);
    c.save();
    c.translate(MID + shake, y + h / 2 + (age > 0 ? Math.sin(age / 420) * 1.3 : 0));
    c.rotate(lift * 0.07 + (age > 0 ? Math.sin(age / 640) * 0.014 : 0));
    c.scale(size * Math.max(0.04, Math.abs(Math.cos(flip * Math.PI))), size);
    c.translate(-MID, -y - h / 2);
    B.box(c, x + 3, y + 5, w, h, 9, "rgba(30, 50, 70, 0.2)");
    if (flip < 0.5) cardBack(x, y, w, h);
    else cardFace(e, Math.max(0, age));
    // Un riflesso attraversa la carta appena girata
    const sweep = clamp((age - 60) / 480);
    if (sweep > 0 && sweep < 1) {
      ART.roundRect(c, x, y, w, h, 9);
      c.clip();
      const sx = x - 60 + (w + 100) * sweep;
      c.beginPath();
      [[sx, y], [sx + 26, y], [sx - 14, y + h], [sx - 40, y + h]].forEach(([px, py]) => c.lineTo(px, py));
      c.fillStyle = "rgba(255, 255, 255, 0.6)";
      c.fill();
    }
    c.restore();
  }
  // Ai lati della carta: stelline che salgono, nuvole con la pioggia o scie di viaggio
  function drawLuckAir(kind, age, open) {
    const s = age / 1000;
    const sides = [PANEL.x + 34, PANEL.x + PANEL.w - 34];
    if (kind === "good") {
      for (let i = 0; i < 12; i++) {
        const q = (((s * 0.55 + i / 12) % 1) + 1) % 1;
        M.sparkle(c, sides[i % 2] + Math.sin(i * 7.3) * 23, 218 - q * 140, 6.5 * Math.sin(q * Math.PI), i % 3 ? GOLD : "#35b56a");
      }
      return;
    }
    if (kind === "move") {
      for (let i = 0; i < 9; i++) {
        const q = (((s * 0.9 + i / 9) % 1) + 1) % 1;
        const lx = PANEL.x - 30 + q * (PANEL.w + 40);
        M.line(c, [[lx, 80 + ((i * 53) % 132)], [lx + 24, 80 + ((i * 53) % 132)]], `rgba(255, 255, 255, ${0.95 * open})`, 2.6);
      }
      return;
    }
    const flash = age > 0 && age < 460 && Math.floor(age / 90) % 2 === 0;
    sides.forEach((x, j) => {
      for (let i = 0; i < 6; i++) {
        const q = (((s * 1.5 + i / 6 + j * 0.09) % 1) + 1) % 1;
        M.line(c, [[x - 20 + i * 8, 110 + q * 80], [x - 22 + i * 8, 118 + q * 80]], `rgba(74, 112, 160, ${0.75 * (1 - q) * open})`, 1.8);
      }
      if (flash) M.shape(c, [[x + 3, 108], [x - 9, 134], [x - 1, 134], [x - 7, 158], [x + 11, 127], [x + 3, 127], [x + 10, 108]], "#ffe066", 1.2);
      M.cloud(c, x, 100 + Math.sin(s * 2 + j) * 2, 1.25, ["#4c566b", "#8a95ab"], open);
    });
  }
  // Dalla casella FORTUNA al centro: gira, cresce, poi i quattro petali scoppiano
  function drawClover(t) {
    const k = ease(clamp(t / 430));
    const [x, y] = [22 + (MID - 22) * k, 14 + (144 - 14) * k - Math.sin(k * Math.PI) * 26];
    for (let i = 1; i < 7; i++) {
      const q = ease(clamp(t / 430 - i * 0.05));
      if (t < 430) M.sparkle(c, 22 + (MID - 22) * q, 14 + 130 * q - Math.sin(q * Math.PI) * 26 + Math.sin(i * 9) * 7, 6 - i * 0.7, i % 2 ? "#7be08f" : "#ffd166");
    }
    if (t < 430) {
      c.save();
      c.translate(x, y);
      c.rotate(k * Math.PI * 2);
      B.drawIcon(c, "luck", 0, -14 * (0.7 + k * 2), 0.7 + k * 2);
      c.restore();
      return;
    }
    const out = clamp((t - 430) / 270);
    c.save();
    c.globalAlpha = 1 - out;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3;
      const d = 40 + out * 80;
      if (i % 3) M.sparkle(c, MID + Math.cos(a) * d, 144 + Math.sin(a) * d, 7, GOLD);
      else B.oval(c, MID + Math.cos(a) * d, 144 + Math.sin(a) * d, 9, 7.5, "#35b56a", 1);
    }
    c.restore();
  }

  // Le banconote passano dalla carta al tuo posto (o al contrario), sopra a tutto
  function drawLuckFlight() {
    const e = now1 && now1.e;
    if (!e || e.t !== "card") return;
    const card = BANKROLL.CARDS[e.card];
    const n = card.cash || card.each;
    const fly = now() - now1.at;
    if (fly < 700) drawClover(fly);
    if (!n) return;
    const t = now() - now1.at - 2100;
    const mine = [417, plateY(e.p) + 22];
    const from = [MID, 140];
    const others = shown.out.map((out, k) => k).filter((k) => !shown.out[k] && k !== e.p).map((k) => [417, plateY(k) + 22]);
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
  // drop = quanto manca all'arrivo della proprietà
  const rivals = () => BANKROLL.alive(game).filter((k) => k !== table.p);
  const seatX = (k) => MID + (rivals().indexOf(k) - (rivals().length - 1) / 2) * 80;

  function drawTable(drop) {
    if (!table) {
      drawColosseum();
      return;
    }
    const { p, i, offers, no } = table;
    const over = now1 && now1.e.t === "noTrade";
    const head = over ? "NESSUNO SCAMBIO"
      : idle() && game.phase === "accept" ? (p === mySeat() ? "QUALE PRENDI?" : `${who(p).toUpperCase()} SCEGLIE...`)
        : p === mySeat() ? "METTI ALL'ASTA" : `${who(p).toUpperCase()} METTE ALL'ASTA`;
    B.text(c, head, 82, 82, 11.5, INK2, "left", 172);
    face(p, MID - 52, 111, 15);
    drawSlot(MID - 30, 94, 84, 34);
    B.rect(c, 90, 138, 216, 1.2, "rgba(20, 40, 60, 0.14)");
    const deciding = idle() && game.phase === "offer" ? game.actor : -1;
    // Il computer fa finta di pensarci: la luce passa da un'offerta all'altra
    const list = Object.keys(offers).map(Number);
    const eye = idle() && game.phase === "accept" && p !== mySeat() ? list[Math.floor(now() / 260) % list.length] : -1;
    rivals().forEach((k) => {
      const x = seatX(k);
      face(k, x, 156, 12.5, no[k]);
      if (eye === k) B.box(c, x - 36, 169, 72, 28, 6, "#ffd166");
      drawSlot(x - 33, 172, 66, 22);
      if (deciding === k) title3(".".repeat(1 + Math.floor(now() / 260) % 3), x, 187);
      if (no[k]) B.text(c, "PASSA", x, 186.5, 9, SOFT);
      if (offers[k] !== undefined) B.drawTile(c, offers[k], x - 33, 172, 66, 22, 0);
    });
    B.drawTile(c, i, MID - 30, 94 - drop * 40, 84, 34, 0);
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

  // Lampeggiante della polizia ai due lati del centro
  function drawSiren(k, alpha) {
    if (alpha <= 0) return;
    const red = Math.floor(k * 2) % 2;
    [[PANEL.x, red ? "255, 60, 70" : "60, 110, 255"], [PANEL.x + PANEL.w, red ? "60, 110, 255" : "255, 60, 70"]].forEach(([x, rgb]) => {
      B.rect(c, PANEL.x, PANEL.y, PANEL.w, PANEL.h, M.rad(c, x, 112, 150, `rgba(${rgb}, ${alpha})`, `rgba(${rgb}, 0)`));
    });
  }

  function drawPadlock(x, y, k, shut) {
    if (k <= 0) return;
    const s = 1.7 - 0.7 * ease(k);
    c.save();
    c.globalAlpha *= k;
    c.translate(x, y);
    c.scale(s, s);
    c.beginPath();
    c.arc(0, -7 - (1 - shut) * 4, 6, Math.PI, 0);
    c.lineTo(6, -2);
    c.moveTo(-6, -7 - (1 - shut) * 4);
    c.lineTo(-6, -2);
    c.strokeStyle = "#8d97ab";
    c.lineWidth = 3;
    c.stroke();
    B.box(c, -10, -4, 20, 15, 3, M.lin(c, 0, -4, 0, 11, "#ffd95e", "#d98e0c"), 1.1);
    B.oval(c, 0, 2, 2.2, 2.2, INK);
    B.rect(c, -0.9, 2, 1.8, 5, INK);
    c.restore();
  }

  // Passaggio dal VIA: la pedina taglia il nastro del traguardo e volano i soldi
  function drawFinishLine(e, k) {
    const run = clamp(k / 0.72);
    const x = MID - 104 + 208 * run;
    const cut = run > 0.5;
    const ground = 178;
    if (cut) ART.drawRays(c, MID, 130, 130, now() / 900, clamp((run - 0.5) / 0.15) * 0.75);
    B.rect(c, PANEL.x, ground - 1, PANEL.w, 9, "#a9bfc9");
    for (let i = 0; i < 13; i++) B.rect(c, PANEL.x + 4 + i * 20, ground + 2.6, 11, 1.8, "#ffffff");
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) B.rect(c, MID - 8 + i * 4, ground - 0.6 + j * 4.2, 4, 4.2, (i + j) % 2 ? INK : "#ffffff");
    // Due bandierine che sventolano in cima ai pali
    [-47, 47].forEach((dx, s) => {
      const wave = Math.sin(now() / 110 + s * 2) * 2.4;
      M.line(c, [[MID + dx, 86], [MID + dx, 69]], "#7d8b96", 1.6);
      M.shape(c, [[MID + dx, 69], [MID + dx + (s ? 14 : -14), 73 + wave], [MID + dx, 78]], s ? "#f2522f" : GOLD, 0.8);
    });
    [-50, 44].forEach((dx) => {
      B.box(c, MID + dx, 88, 6, ground - 88, 2, M.lin(c, MID + dx, 0, MID + dx + 6, 0, "#19e3ae", "#04976f"), 1);
      B.oval(c, MID + dx + 3, 86, 4.4, 4.4, GOLD, 1);
    });
    for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) B.rect(c, MID - 49 + i * 7, 91 + j * 7, 7, 7, (i + j) % 2 ? INK : "#ffffff");
    B.box(c, MID - 26, 86, 52, 24, 6, "#06d6a0", 1.4);
    B.text(c, "VIA", MID, 103, 15, "#ffffff");
    // Il nastro: teso, poi in due pezzi che cadono
    const drop = clamp((run - 0.5) / 0.3);
    if (!cut) B.rect(c, MID - 44, 152, 88, 4, "#f2522f");
    else [-1, 1].forEach((s) => M.line(c, [[MID + s * 44, 154], [MID + s * (22 + drop * 14), 158 + drop * 12], [MID + s * (6 + drop * 26), 154 + drop * 24]], "#f2522f", 3.4));
    if (run < 1) {
      for (let i = 0; i < 3; i++) M.line(c, [[x - 22 - i * 5, 150 + i * 9], [x - 34 - i * 7, 150 + i * 9]], "rgba(255, 255, 255, 0.85)", 1.8);
      B.drawPawn(c, game.players[e.p].id, e.p, x, ground + 2, { dir: "right", walk: true, size: 1.9, lift: Math.max(Math.abs(Math.sin(run * 20)) * 4, Math.sin(clamp((run - 0.46) / 0.3) * Math.PI) * 17) });
    }
    if (cut && now1.beat !== 1) {
      now1.beat = 1;
      burst(MID, 146, 14, GOLD);
      [-47, 47].forEach((dx) => [SEATS[e.p], "#f2522f", "#ffffff"].forEach((tone) => burst(MID + dx, 92, 5, tone)));
      for (let i = 0; i < 6; i++) bits.push({ cash: true, x: MID, y: 150, vx: -75 + i * 30, vy: -95 - Math.random() * 40, life: 0.9, size: 7, spin: i });
      tune([1319, 1568], 60, "square");
    }
    const pop = clamp((k - 0.36) / 0.16);
    if (pop > 0) M.label(c, `+${money(e.n)}`, MID, 215 - (1 - ease(pop)) * 14, 12 + 13 * ease(pop) + Math.sin(clamp((k - 0.5) / 0.14) * Math.PI) * 4, "#2a9d4a", "#ffffff", 4);
  }

  // Lo scambio: le due proprietà si incrociano sopra una stretta di mano, poi il timbro
  function drawHand(x, y, s, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, 1);
    B.box(c, -66, -9, 50, 18, 4, M.lin(c, 0, -9, 0, 9, "#ffffff", color), 1.2);
    B.box(c, -66, -6.5, 50, 15.5, 4, color);
    B.box(c, -21, -10.5, 7, 21, 2, "#ffffff", 1.2);
    B.box(c, -15, -8, 19, 16, 6, "#f2c39a", 1.2);
    for (let i = 0; i < 3; i++) B.box(c, -2, -7.4 + i * 4.8, 10, 4.8, 2.4, "#f2c39a", 1);
    B.box(c, -9, -11, 14, 5.4, 2.6, "#f2c39a", 1);
    c.restore();
  }

  function drawHandshake(e, k) {
    const [ax, bx] = [118, 278];
    const near = ease(clamp(k / 0.17));
    const m = ease(clamp((k - 0.26) / 0.34));
    const done = clamp((k - 0.66) / 0.09);
    const hit = clamp((k - 0.17) / 0.2);
    const slam = k > 0.75 && k < 0.87 ? 1 - (k - 0.75) / 0.12 : 0;
    c.save();
    c.translate(0, Math.sin(k * 260) * 2.6 * slam);
    ART.drawRays(c, MID, 98, 120, now() / 900, clamp((k - 0.17) / 0.12) * 0.7);
    const shake = k > 0.17 && k < 0.62 ? Math.sin((k - 0.17) * 58) * 5.5 * (1 - (k - 0.17) / 0.6) : 0;
    const reach = 30 * (1 - near);
    drawHand(MID - 1 - reach, 98 + shake, 1, SEATS[e.p]);
    drawHand(MID + 1 + reach, 98 + shake, -1, SEATS[e.to]);
    // Le mani si toccano: un colpo di luce
    if (hit > 0 && hit < 1) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      M.line(c, [[MID + Math.cos(a) * (15 + hit * 13), 98 + Math.sin(a) * (15 + hit * 13)], [MID + Math.cos(a) * (18 + hit * 22), 98 + Math.sin(a) * (18 + hit * 22)]], i % 2 ? "#ffffff" : GOLD, 3.2 * (1 - hit));
    }
    // I due sono contenti: saltellano quando l'affare è fatto
    const hop = done === 1 ? Math.abs(Math.sin((k - 0.75) * 26)) * 5 * (1 - (k - 0.75) / 0.25) : 0;
    face(e.p, ax, 96 - hop, 22);
    face(e.to, bx, 96 - hop, 22);
    const [w, h] = [84, 34];
    const swap = (i, from, to, arc) => {
      const x = from + (to - from) * m;
      const y = 148 + Math.sin(m * Math.PI) * arc;
      const lift = Math.sin(m * Math.PI);
      if (m > 0 && m < 1) for (let j = 0; j < 5; j++) M.sparkle(c, x - Math.sign(to - from) * (28 + j * 11), y + Math.sin(j * 5 + k * 30) * 11, 6 - j, j % 2 ? "#ffffff" : GOLD);
      c.save();
      c.translate(x, y);
      c.rotate(lift * 0.09 * Math.sign(to - from));
      c.scale(1 + lift * 0.14, 1 + lift * 0.14);
      if (lift > 0.02) B.box(c, -w / 2 + 3, -h / 2 + 5 + lift * 5, w, h, 5, `rgba(30, 50, 70, ${0.2 * lift})`);
      B.drawTile(c, i, -w / 2, -h / 2, w, h, 0);
      // Appena arriva dal nuovo padrone si illumina del suo colore
      const lit = clamp((k - 0.6) / 0.16);
      if (lit > 0 && lit < 1) {
        c.globalAlpha = 1 - lit;
        B.box(c, -w / 2 - lit * 6, -h / 2 - lit * 6, w + lit * 12, h + lit * 12, 6, null, 3, GOLD);
      }
      c.restore();
    };
    swap(e.i, ax, bx, -9);
    swap(e.j, bx, ax, 26);
    if (done > 0) {
      const big = 2.3 - 1.3 * done * done;
      const puff = clamp((k - 0.75) / 0.15);
      if (puff > 0 && puff < 1) for (let i = 0; i < 12; i++) B.oval(c, MID + (i - 5.5) * 15 * (1 + puff * 0.22), 190 + (i % 2 ? 13 : -13) * (1 + puff * 0.5), 6 * (1 - puff) + 1, 5 * (1 - puff) + 1, `rgba(255, 255, 255, ${0.9 * (1 - puff)})`);
      c.save();
      c.translate(MID, 190);
      c.rotate(-0.05);
      c.scale(big, big);
      c.globalAlpha = done;
      B.box(c, -76, -13, 152, 24, 5, M.lin(c, 0, -13, 0, 11, "#3cc463", "#1f8a3d"), 2, "#ffffff");
      B.text(c, "AFFARE FATTO!", 0, 5, 14.5, "#ffffff");
      c.restore();
      if (done === 1) title(`+${money(BANKROLL.TRADE_BONUS)} a testa`, 219, 11.5, "#2a9d4a");
    }
    c.restore();
    // Suoni e coriandoli, una volta sola (nel premio che segue l'affare è già chiuso)
    if (e !== now1.e) return;
    if (hit > 0 && !(now1.beat > 0)) {
      now1.beat = 1;
      beep(180, 0.07, "triangle", 0.09);
    }
    if (done === 1 && now1.beat === 1) {
      now1.beat = 2;
      beep(120, 0.12, "square", 0.07);
      [ax, bx].forEach((x, i) => [GOLD, SEATS[i ? e.to : e.p], "#ffffff"].forEach((tone) => burst(x, 88, 6, tone)));
    }
  }

  // Si apre un portale: sotto gira il vortice, sopra il nome del mondo
  function drawPortal(e, k) {
    const open = ease(clamp((k - 0.05) / 0.12));
    if (!open) return;
    const t = now() / 1000;
    c.save();
    c.globalAlpha = open;
    B.oval(c, MID, 125, 58, 58, M.rad(c, MID, 125, 58, M.TONES[e.w][2], "rgba(255, 255, 255, 0)"));
    c.restore();
    M.vortex(c, MID, 125, 45 * open, t, e.w);
    for (let i = 0; i < 8; i++) {
      const q = (t * 0.9 + i / 8) % 1;
      const a = i * 2.4 + t * 2;
      M.sparkle(c, MID + Math.cos(a) * (66 - q * 52), 125 + Math.sin(a) * (66 - q * 52), 4.6 * (1 - q) + 1, M.TONES[e.w][3]);
    }
    title("SI APRE UN PORTALE!", 193, 14.5);
    title(e.p === mySeat() ? `Vai ${WHERE[e.w]}` : `${who(e.p)} va ${WHERE[e.w]}`, 212, 11, SOFT);
  }

  const WHERE = { paradiso: "in Paradiso", inferno: "all'Inferno", torre: "sulla Torre", porte: "alle Tre Porte" };
  const BACK_HEAD = { paradiso: "FUORI DAL PARADISO", inferno: "VIA DALL'INFERNO", torre: "GIÙ DALLA TORRE", porte: "PASSATE LE TRE PORTE" };
  function drawReturn(e, k) {
    title(BACK_HEAD[e.w], 88, 13, SOFT);
    if (e.n > 0) ART.drawRays(c, MID, 126, 90, now() / 1500, clamp(k / 0.2) * 0.6);
    face(e.p, MID, 126, 25);
    const n = e.n ? Math.round((e.n * ease(clamp((k - 0.1) / 0.35))) / 5) * 5 : 0;
    title(`${n > 0 ? "+" : ""}${money(n)}`, 186, 28, e.n > 0 ? "#2a9d4a" : e.n < 0 ? "#c22338" : SOFT);
    const name = e.p === mySeat() ? "" : `${who(e.p)}: `;
    title(name + (e.w === "torre" && !e.n ? "è uscito 1, niente soldi" : e.n > 0 ? "guadagnati in tutto" : e.n < 0 ? "persi in tutto" : "pari e patta"), 208, 11, SOFT);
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
    drawJailCell(p, up);
    title(head, 180, 15, "#c22338");
    title(sub, 201, 10.5, SOFT);
  }
  function drawJailCell(p, up = 0) {
    // La cella: muro di mattoni, buio dentro, un po' di luce dalla finestrella
    const [x, y, w, h] = [MID - 40, 82, 80, 70];
    B.box(c, x - 6, y - 5, w + 12, h + 9, 5, "#a9b4c2", 1.2);
    c.save();
    ART.roundRect(c, x, y, w, h, 3);
    c.clip();
    B.rect(c, x, y, w, h, M.lin(c, 0, y, 0, y + h, "#3b4458", "#596580"));
    for (let j = 0; j < 7; j++) {
      B.rect(c, x, y + j * 10, w, 1, "rgba(20, 26, 40, 0.45)");
      for (let i = 0; i < 6; i++) B.rect(c, x + i * 16 + (j % 2) * 8, y + j * 10, 1, 10, "rgba(20, 26, 40, 0.45)");
    }
    c.beginPath();
    [[x + 64, y + 5], [x + 76, y + 5], [x + 46, y + h], [x + 4, y + h]].forEach(([px, py]) => c.lineTo(px, py));
    c.fillStyle = "rgba(255, 236, 170, 0.16)";
    c.fill();
    B.rect(c, x + 63, y + 4, 13, 9, "#ffe9a8");
    [66.4, 71].forEach((dx) => B.rect(c, x + dx, y + 4, 1.4, 9, "#4a5468"));
    face(p, MID, 118, 26);
    // Le sbarre, lucide da un lato
    const dy = -up * 78;
    for (let i = -36; i <= 36; i += 12) B.rect(c, MID + i - 1.9, y + dy, 3.8, h, M.lin(c, MID + i - 1.9, 0, MID + i + 1.9, 0, "#dfe6ef", "#66738c"));
    [y + 6, y + h - 8].forEach((by) => B.rect(c, x, by + dy, w, 4, M.lin(c, 0, by + dy, 0, by + dy + 4, "#dfe6ef", "#66738c")));
    c.restore();
  }

  // La volante corre a sirene accese, il paese le scorre dietro
  function drawChase(p, k) {
    const t = now();
    const run = t / 1000;
    c.save();
    c.beginPath();
    c.rect(PANEL.x, PANEL.y, PANEL.w, 118);
    c.clip();
    for (let i = 0; i < 9; i++) {
      const x = PANEL.x - 40 + ((((i * 40 - run * 95) % 360) + 360) % 360);
      const tall = [26, 38, 22, 62, 30, 24, 44, 28, 34][i];
      B.rect(c, x, 164 - tall, 30, tall, "#b3ccd6");
      M.shape(c, i === 3 ? [[x + 4, 164 - tall], [x + 15, 130 - tall], [x + 26, 164 - tall]] : [[x - 3, 164 - tall], [x + 15, 153 - tall], [x + 33, 164 - tall]], "#9dbbc7");
      for (let j = 0; j < 2; j++) B.rect(c, x + 6 + j * 12, 170 - tall, 6, 7, "#d9eaf0");
    }
    c.restore();
    B.rect(c, PANEL.x, 164, PANEL.w, 24, "#6b7682");
    B.rect(c, PANEL.x, 164, PANEL.w, 2, "#8d99a5");
    for (let i = 0; i < 8; i++) B.rect(c, PANEL.x - 40 + ((((i * 40 - run * 330) % 320) + 320) % 320), 176, 20, 2.6, "#ffffff");
    drawSiren(k * 5, 0.42);
    // Entra di corsa da sinistra, resta un attimo al centro e scappa via a destra
    const x = MID - 190 * (1 - ease(clamp(k / 0.28))) + 220 * Math.pow(clamp((k - 0.72) / 0.28), 2);
    for (let i = 0; i < 4; i++) M.line(c, [[x - 62 - i * 6, 140 + i * 10], [x - 84 - ((t / 9 + i * 13) % 24), 140 + i * 10]], "rgba(255, 255, 255, 0.9)", 2.2);
    for (let i = 0; i < 4; i++) {
      const q = (run * 2.6 + i / 4) % 1;
      B.oval(c, x - 54 - q * 34, 180 - q * 9, 4 + q * 7, 3 + q * 5, `rgba(222, 230, 236, ${0.75 * (1 - q)})`);
    }
    c.save();
    c.translate(x, 160 + Math.sin(t / 45) * 1.1);
    c.rotate(Math.sin(t / 90) * 0.012);
    c.scale(2.05, 2.05);
    drawPoliceCar(p, 0, 0, 1, t);
    c.restore();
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
    c.save();
    c.translate(MID, 99);
    c.scale(0.72, 0.72);
    c.translate(-MID, -117);
    drawJailCell(p);
    c.restore();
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
      if (shown.world[p]) M.badge(c, shown.world[p].id, 426, y + 32, 6.4);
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
      if (e && e.t === "enter" && e.p === p) {
        // Il portale gli si apre sotto i piedi e lo risucchia
        const q = clamp((k - 0.12) / 0.24);
        const i = shown.pos[p];
        const [cx, cy] = B.cellPos(i);
        M.vortex(c, cx + B.U / 2, cy + B.V / 2, 21 * ease(clamp(k / 0.1)), t / 1000, e.w);
        if (q < 1) B.drawPawn(c, id, p, cx + B.U / 2, cy + 29 - q * 6, { size: Math.max(0.05, 1 - ease(q)), angle: q * 9, flying: q > 0, lift: Math.sin(q * Math.PI) * 14 });
        return;
      }
      if (shown.world[p]) {
        // È in un altro mondo: qui resta il suo ritratto sul portale
        const [cx, cy] = B.cellPos(shown.pos[p]);
        M.vortex(c, cx + B.U / 2, cy + 13, 13.5, t / 1000, shown.world[p].id);
        const twins = order.filter((q) => shown.world[q] && shown.world[q].id === shown.world[p].id);
        face(p, cx + B.U / 2 + (twins.indexOf(p) - (twins.length - 1) / 2) * 11, cy + 13, 8.4);
        return;
      }
      if (e && e.t === "fly" && e.p === p) {
        const [ax, ay] = B.trackAt(shown.pos[p]);
        const [bx, by] = B.trackAt(e.to);
        const m = ease(k);
        drawPoliceCar(p, clamp(ax + (bx - ax) * m, 28, 368), Math.max(36, ay + (by - ay) * m + Math.sin(m * Math.PI) * 22), bx < ax ? -1 : 1, t);
        return;
      }
      // Chi sta sulla stessa casella si mette di fianco
      const mates = order.filter((q) => shown.pos[q] === shown.pos[p]).sort((a, b) => a - b);
      const i = mates.indexOf(p);
      const [x, y] = B.trackAt(shown.pos[p]);
      const n = mates.length;
      const off = (i - (n - 1) / 2) * (n === 2 ? 18 : 9.5);
      const back = e && e.t === "leave" && e.p === p ? ease(clamp((k + 0.05) / 0.25)) : 1;
      B.drawPawn(c, id, p, x + off, y, { size: (n > 2 ? 0.9 : 1) * Math.max(0.05, back), lift: Math.sin(back * Math.PI) * 24, angle: (1 - back) * 7, flying: back < 1, mark: p === shown.turn && !queue.length });
      if (shown.jail[p]) {
        for (let q = -8; q <= 8; q += 5.3) B.rect(c, x + off + q - 0.7, y - 25, 1.5, 26, "#5d6980");
        B.rect(c, x + off - 9.4, y - 26, 19, 2, "#5d6980");
      }
    });
  }

  // Lo porta via la macchina della polizia
  function drawPoliceCar(p, x, y, dir, t) {
    c.save();
    c.translate(x, y - 8);
    c.scale(1.35 * dir, 1.35);
    const on = Math.floor(t / 90) % 2;
    B.oval(c, 0, 10, 20, 3, "rgba(20, 40, 60, 0.25)");
    B.oval(c, 0, -12, 17, 13, M.rad(c, 0, -12, 15, on ? "rgba(255, 60, 70, 0.6)" : "rgba(60, 110, 255, 0.6)", "rgba(255, 255, 255, 0)"));
    M.shape(c, [[-10, -2], [-8, -9], [6, -9], [11, -2]], "#bfe6f5", 1);
    c.save();
    c.scale(dir, 1);
    face(p, -2 * dir, -5, 5.6);
    c.restore();
    B.box(c, -19, -2, 38, 9.4, 3.4, "#ffffff", 1);
    B.rect(c, -19, 1.4, 38, 3, "#2456c4");
    B.rect(c, -4.4, -11.6, 4, 2.8, on ? "#ff3c46" : "#7a1f26");
    B.rect(c, -0.4, -11.6, 4, 2.8, on ? "#1d3474" : "#4c82ff");
    B.oval(c, 18, 1, 1.6, 2, "#ffe066");
    [-11, 11].forEach((wx) => {
      B.oval(c, wx, 7.6, 4, 4, "#26242c");
      B.oval(c, wx, 7.6, 1.7, 1.7, "#c9d0dc");
    });
    c.restore();
  }

  // Cerchio che si allarga su una casella
  function drawRing(i, k, color) {
    if (k <= 0 || k >= 1) return;
    const [x, y] = B.cellPos(i);
    c.save();
    c.globalAlpha = 1 - k;
    B.box(c, x + 1 - k * 9, y + 1 - k * 9, B.U - 2 + k * 18, B.V - 2 + k * 18, 4 + k * 8, null, 3.6 - k * 2, color);
    c.restore();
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
    // Le schede e l'elenco delle proprietà si guardano sempre sul tabellone
    const k = overlay === "deed" || overlay === "mine" ? 1 : clamp((t - place.at) / SWAP_MS);
    const scene = overlay === "deed" || overlay === "mine" ? "board" : k < 0.45 ? place.from : place.id;
    if (scene === "board") drawTable0(t);
    else {
      c.save();
      (scene === "torre" ? drawTowerPlace : scene === "porte" ? drawDoorsPlace : drawWorldPlace)(t, scene);
      c.restore();
    }
    if (k < 1) {
      const tone = place.id === "board" ? place.from : place.id;
      const p = k < 0.45 && place.p >= 0 ? place.p : Math.max(0, shown.turn);
      const [x, y] = scene === "board" ? B.trackAt(shown.pos[p]) : scene === "torre" ? M.perch(0) : scene === "porte" ? [MID, 236] : shown.world[p] ? M.spotAt(shown.world[p].pos) : [MID, 155];
      M.iris(c, x, y - 12, k < 0.45 ? 1 - k / 0.45 : (k - 0.45) / 0.55, t / 1000, tone === "board" ? "torre" : tone);
    }
    drawPlates(t);
  }

  function drawTable0(t) {
    B.drawBoard(c, shown.own, shown.houses);
    const e = now1 && !overlay && (place.id === "board" || now1.e.t === "enter") ? now1.e : null;
    const k = now1 ? clamp((t - now1.at) / now1.dur) : 0;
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
    } else if (e && SCENES[e.t]) SCENES[e.t](e, k);
    else if (introOn() || game.phase === "over" || !SCENES_CHOICE.includes(game.phase)) drawColosseum();
    else drawChoice();
    c.restore();
    if (e && e.t === "salary") [0, 0.25].forEach((d) => drawRing(0, (k - d) / 0.6, "#06d6a0"));
    if (e && e.t === "jail") drawRing(BANKROLL.JAIL, (k - 0.2) / 0.5, "#c22338");
    if (e && e.t === "trade") [[e.i, e.to], [e.j, e.p]].forEach(([i, p]) => [0.6, 0.72].forEach((d) => drawRing(i, (k - d) / 0.26, SEATS[p])));
    if (e && e.t === "leave") drawRing(shown.pos[e.p], k / 0.35, M.TONES[e.w][2]);
    drawPawns(t);
    drawLuckFlight();
    // La scheda sta sopra a tutto il tabellone, che si scurisce
    const card = overlay === "deed" ? deed : !overlay && myTurn() && game.phase === "buy" ? game.players[game.turn].pos : -1;
    if (card < 0) return;
    c.fillStyle = "rgba(24, 22, 30, 0.5)";
    c.fillRect(0, 0, B.BOARD_W, H);
    B.drawDeed(c, card, game, overlay === "deed" ? deedHint(card) : "", BANKROLL.ownerOf(game, card) === mySeat());
  }

  // Le fasi che si decidono guardando il centro del tabellone
  const SCENES_CHOICE = ["roll", "jail", "buy", "auction", "offer", "accept"];

  // ----------------------------------------
  // 5b. NEGLI ALTRI MONDI
  // ----------------------------------------
  // Il fatto in corso, se si racconta in questo posto
  const factAt = (id) => (now1 && place.id === id ? now1.e : null);
  const progress = (t) => (now1 ? clamp((t - now1.at) / now1.dur) : 0);

  // Il cartello col nome, appena arrivati
  function drawBanner(e, k, id) {
    if (e && e.t === "enter" && now1.mid) M.banner(c, id, Math.min((k - 0.5) / 0.07, (1 - k) / 0.06));
  }

  // Il dado che rimbalza: spin 0..1, poi si ferma sul numero
  function tumble(n, spin, x, y, size, hop = 22) {
    const shownN = spin < 1 ? 1 + (Math.floor(spin * 21) * 5) % 6 : n;
    if (now1 && now1.beat !== shownN && spin < 1) {
      now1.beat = shownN;
      beep(300 + shownN * 40, 0.02);
    }
    B.drawDie(c, shownN, x, y - Math.abs(Math.sin(spin * Math.PI * 2)) * hop * (1 - spin), size, (1 - spin) * 8);
  }

  // Banconote da un punto all'altro: k = 0..1
  function streamBills(from, to, k, count = 6) {
    for (let i = 0; i < count; i++) {
      const m = clamp((k * (count + 6) - i) / 6);
      if (m <= 0 || m >= 1) continue;
      B.drawBill(c, from[0] + (to[0] - from[0]) * ease(m), from[1] + (to[1] - from[1]) * ease(m) - Math.sin(m * Math.PI) * 30 + (i % 3) * 3, 8.5, m * 9 + i);
    }
  }

  function drawWorldPlace(t, id) {
    const e = factAt(id);
    const k = progress(t);
    const good = id === "paradiso";
    const who_ = shown.world.map((w, p) => (w && w.id === id ? { p, ...w } : null)).filter(Boolean);
    if (away && away.id === id && !shown.world[away.p] && place.id !== id) who_.push(away);
    const main = who_.find((x) => x.p === shown.turn) || who_[who_.length - 1] || { p: 0, pos: 0, sum: 0 };
    const landed = !e || ["wcash", "again", "turn"].includes(e.t);
    const lava = e && e.t === "wjump";
    M.drawWorld(c, id, t / 1000, { hot: lava ? e.from : landed && main.pos ? main.pos : -1, mood: t / 1000 - laughAt < 1.6 ? { kind: "laugh", at: laughAt } : null });
    M.chip(c, `${good ? "Raccolti" : "Persi"}: ${money(Math.abs(main.sum))}`, M.HALL.x + 50, M.HALL.y + 17, good ? "#ffe58f" : "#ffb3a6", 9.6);
    // Chi si muove sta davanti; chi è sulla stessa casella si mette di fianco
    who_.sort((a, b) => (a.p === shown.turn) - (b.p === shown.turn)).forEach((x) => {
      let pos = x.pos;
      const opts = { size: 1.5, mark: x.p === shown.turn };
      let [px, py] = M.spotAt(pos);
      if (e && e.p === x.p && e.t === "wwalk") {
        pos = e.from + clamp((t - now1.at) / (210 * pace()), 0, e.n);
        const step = Math.floor(pos);
        if (now1.beat !== step) {
          now1.beat = step;
          beep(good ? 620 + step * 22 : 300 - step * 8, 0.03, "triangle");
        }
        [px, py] = M.spotAt(pos);
        Object.assign(opts, { dir: M.headingAt(pos), walk: pos < e.from + e.n, lift: Math.abs(Math.sin((pos % 1) * Math.PI)) * 7 });
      } else if (e && e.p === x.p && e.t === "wjump") {
        // Il vento lo solleva, la lava lo scaglia indietro
        const q = ease(clamp((k - 0.4) / 0.5));
        const [ax, ay] = M.spotAt(e.from);
        const [bx, by] = M.spotAt(e.to);
        [px, py] = [ax + (bx - ax) * q, ay + (by - ay) * q];
        if (q > 0 && q < 1) Object.assign(opts, { flying: true, lift: Math.sin(q * Math.PI) * 44, angle: good ? Math.sin(q * 6) * 0.35 : q * Math.PI * 4 });
        for (let i = 0; i < 6 && q < 1; i++) {
          if (good) M.line(c, [[px - 32 - i * 6, py - 12 - (opts.lift || 0) * 0.8 + (i - 3) * 6], [px - 18, py - 12 - (opts.lift || 0) * 0.8 + (i - 3) * 6]], "rgba(255, 255, 255, 0.85)", 2);
          else M.flame(c, ax + (i - 2.5) * 12, ay + 5, 0.9 * Math.sin(clamp(k / 0.7) * Math.PI) + 0.05, t / 1000, i);
        }
      } else {
        const mates = who_.filter((o) => o.pos === x.pos).map((o) => o.p).sort((a, b) => a - b);
        px += (mates.indexOf(x.p) - (mates.length - 1) / 2) * 24;
      }
      B.drawPawn(c, game.players[x.p].id, x.p, px, py, opts);
    });
    const mine = main.p === mySeat();
    if (e && e.t === "roll") tumble(e.n, clamp(k / 0.62), MID, 188, 40);
    else if (e && e.t === "turn") M.chip(c, mine ? "TOCCA A TE" : `TOCCA A ${who(main.p).toUpperCase()}`, MID, 200, GOLD, 12);
    else if (e && e.t === "again") M.chip(c, mine ? "SEI! TIRI ANCORA" : `SEI! ${who(main.p).toUpperCase()} RITIRA`, MID, 200, GOLD, 12);
    else if (lava) M.chip(c, good ? "IL VENTO TI SPINGE AVANTI!" : "LAVA! SI TORNA INDIETRO", MID, 200, good ? "#a5dcff" : "#ffb13d", 11.5);
    else if (e && e.t === "wwalk") B.drawDie(c, shown.die || 1, MID, 190, 26);
    else if (e && e.t === "wcash") {
      const [x, y] = M.spotAt(main.pos);
      const plate = [417, plateY(e.p) + 22];
      streamBills(good ? [x, y - 20] : plate, good ? plate : [x, y - 6], k * 1.25);
      // Il cartellino copre la cifra della casella e cresce
      const up = 0.6 + 0.4 * ease(clamp(k / 0.25));
      c.save();
      c.translate(x, y - 51);
      c.scale(up, up);
      B.box(c, -38, -13, 76, 25, 8, good ? "#2a9d4a" : "#c22338", 2, "#ffffff");
      B.text(c, `${e.n > 0 ? "+" : ""}${money(e.n)}`, 0, 6, 17, "#ffffff");
      c.restore();
    } else if (idle() && game.actor !== mySeat()) M.chip(c, `${who(game.actor)} ci pensa...`, MID, 200, "#ffffff", 10.5);
    drawBanner(e, k, id);
  }

  // ---------- LA TORRE ----------
  const CHEERS = [["SALI!", "#2a9d4a"], ["FERMATI!", "#d8434f"], ["DAI!", "#2a9d4a"], ["SALI!!", "#2a9d4a"], ["ATTENTO!", "#d8434f"]];

  function drawTowerPlace(t) {
    const e = factAt("torre");
    const k = progress(t);
    const s = stage && stage.kind === "torre" ? stage : { p: 0, floor: 0 };
    const mine = s.p === mySeat();
    const { x, w } = M.CARD;
    const cx = x + w / 2;
    let floor = s.floor;
    let [px, py] = M.perch(floor);
    const opts = { size: 1.42, mark: true };
    let shake = 0;
    let head = ["In mano", "#5f6d78"];
    let held = floor ? BANKROLL.FLOORS[floor - 1] : 0;
    const spin = e && e.t === "climb" ? clamp(k / 0.4) : e && e.t === "fall" ? clamp(k / 0.26) : 1;
    if (e && e.t === "climb") {
      // Un salto da un balcone a quello sopra
      const hop = clamp((k - 0.48) / 0.32);
      const [ax, ay] = M.perch(e.floor - 1);
      const [bx, by] = M.perch(e.floor);
      const q = ease(hop);
      px = ax + (bx - ax) * q + Math.sin(q * Math.PI) * 9;
      py = ay + (by - ay) * q;
      if (hop > 0 && hop < 1) Object.assign(opts, { flying: true, lift: Math.sin(hop * Math.PI) * 13 });
    }
    if (e && e.t === "fall") {
      const q = clamp((k - 0.34) / 0.28);
      const [ax, ay] = M.perch(e.floor);
      const ground = M.perch(0)[1];
      shake = k > 0.26 && k < 0.42 ? 2.4 : k > 0.62 && k < 0.7 ? 3 : 0;
      floor = q > 0 ? 0 : e.floor;
      px = ax + Math.sin(q * 2.4) * 22;
      py = ay + (ground - ay) * q * q;
      held = q > 0 ? 0 : held;
      if (k > 0.26) head = ["È USCITO 1!", "#d8434f"];
      if (q > 0) Object.assign(opts, { flying: true, angle: q < 1 ? q * 15 : Math.PI / 2, lift: q < 1 ? 0 : -5, mark: false });
    }
    if (e && e.t === "prize") head = ["PRESI!", "#2a9d4a"];
    M.drawTower(c, t / 1000, { floor, shake, empty: Boolean(e && e.t === "prize" && s.floor === BANKROLL.FLOORS.length) });
    B.drawPawn(c, game.players[s.p].id, s.p, px, py, opts);
    if (e && e.t === "fall" && k > 0.62) {
      // Polvere e stelline
      const q = clamp((k - 0.62) / 0.26);
      for (let i = 0; i < 9; i++) B.oval(c, px + Math.cos(i * 0.8) * 40 * q, py - Math.abs(Math.sin(i * 1.7)) * 16 * q, 8 * (1 - q) + 1, 6 * (1 - q) + 1, `rgba(240, 236, 220, ${0.9 * (1 - q)})`);
      for (let i = 0; i < 4; i++) M.star(c, px + Math.cos(t / 170 + i * 1.57) * 17, py - 21 + Math.sin(t / 170 + i * 1.57) * 5, 4, GOLD);
    }
    M.towerCard(c, head[0], head[1], held);
    const one = e && e.t === "fall" && spin === 1;
    if (spin < 1) tumble(e.n, spin, cx, 103, 42, 9);
    else B.drawDie(c, e && ["climb", "fall"].includes(e.t) ? e.n : s.die || 6, cx, 103, one ? 42 + Math.sin(clamp((k - 0.26) / 0.1) * Math.PI) * 10 : 42);
    if (!(myTurn() && game.phase === "tower")) {
      const str = e && e.t === "fall" && k > 0.34 ? "CADUTA!" : e && e.t === "prize" ? `+${money(e.n)}` : mine ? "" : `${who(s.p)} ${floor ? "sale ancora?" : "prova a salire"}`;
      if (str) B.text(c, str, cx, 200, ["CADUTA!", "+"].some((q) => str.startsWith(q)) ? 19 : 11, e && e.t === "fall" ? "#d8434f" : e && e.t === "prize" ? "#2a9d4a" : SOFT, "center", w - 20);
    }
    if (e && e.t === "prize") streamBills([px, py - 18], [417, plateY(e.p) + 22], k * 1.2, 9);
    // Gli altri fanno il tifo da sotto
    const fans = BANKROLL.alive({ players: shown.out.map((out) => ({ out })) }).filter((p) => p !== s.p);
    fans.forEach((p, i) => {
      const fx = cx + (i - (fans.length - 1) / 2) * 54;
      const jump = e && ["fall", "prize"].includes(e.t) && k > 0.62 ? Math.abs(Math.sin(t / 90 + i)) * 4 : 0;
      face(p, fx, 262 - jump, 14);
      if (e && e.t === "fall" && k > 0.62) M.bubble(c, fx, 246 - jump, i === 1 ? "NOOO!" : "AHAH!", (k - 0.62 - i * 0.04) / 0.08);
      else if (!e && idle() && s.floor) {
        const beat = t / 1500 + i * 0.37;
        const [str, color] = CHEERS[(Math.floor(beat) * 3 + i * 2 + s.floor) % CHEERS.length];
        M.bubble(c, fx, 246, str, Math.min((beat % 1) * 8, (0.72 - (beat % 1)) * 8), color);
      }
    });
    drawBanner(e, k, "torre");
  }

  // ---------- LE TRE PORTE ----------
  function drawDoorsPlace(t) {
    const e = factAt("porte");
    const k = progress(t);
    const s = stage && stage.kind === "porte" ? stage : null;
    if (!s) return;
    const hiding = s.rows.findIndex((r) => !r.hid);
    const next = s.rows.findIndex((r) => r.pick < 0);
    if (!e || !["trap", "door"].includes(e.t)) showRoom(hiding >= 0 ? hiding : next >= 0 ? next : s.rows.length - 1);
    const { row } = room;
    const r = s.rows[row];
    const act = e && e.t === "door" ? e : null;
    const open = [0, 0];
    let trap = -1;
    let [px, py] = [MID, 262];
    const opts = { size: 2, dir: "up", mark: !act };
    let zoom = 0;
    M.side(c);
    if (act) {
      const dx = M.doorX[act.side];
      const walk = ease(clamp(k / 0.28));
      open[act.side] = ease(clamp((k - 0.3) / 0.14));
      if (!act.good) trap = act.side;
      px = MID + (dx - MID) * walk;
      py = 262 - 44 * walk;
      opts.size = 2 - 0.35 * walk;
      if (walk < 1 && walk > 0) Object.assign(opts, { walk: true, dir: walk < 0.7 ? (dx > MID ? "right" : "left") : "up" });
      const hit = clamp((k - 0.46) / 0.24);
      if (!act.good && hit > 0) {
        // La trappola lo ributta in mezzo alla stanza
        const q = 1 - (1 - hit) * (1 - hit);
        px = dx + (MID - dx) * q * 0.8;
        py = 218 + 26 * q;
        if (hit < 1) Object.assign(opts, { flying: true, angle: (dx > MID ? -1 : 1) * hit * Math.PI * 2, lift: Math.sin(hit * Math.PI) * 38 });
      }
      if (k > 0.84 && row < s.rows.length - 1) {
        // Ci si infila nella porta: la stanza ingrandisce fino a quella dopo
        zoom = ease((k - 0.84) / 0.16);
        px += (dx - px) * zoom;
        py += (200 - py) * zoom;
      }
    }
    c.save();
    c.beginPath();
    c.rect(0, 0, BOARD_W, H);
    c.clip();
    if (zoom) {
      const dx = M.doorX[act.side];
      c.translate(dx, 150);
      c.scale(1 + zoom * 2.4, 1 + zoom * 2.4);
      c.translate(-dx, -150);
    }
    const laugh = act && !act.good && k > 0.46;
    M.drawRoom(c, t / 1000, { row, open, trap, by: { id: game.players[r.by].id, seat: r.by, name: who(r.by), laugh }, hint: myTurn() && ["trap", "door"].includes(game.phase) });
    if (laugh && k < 0.72) {
      const out = Math.sin(clamp((k - 0.44) / 0.28) * Math.PI);
      const dx = M.doorX[act.side];
      M.glove(c, dx, 168, dx + (MID - dx) * 0.62, 196, out);
    }
    B.drawPawn(c, game.players[s.p].id, s.p, px, py, opts);
    if (act && k > 0.46) {
      const up = ease(clamp((k - 0.46) / 0.14));
      if (!act.good) streamBills([px, py - 24], [MID, 96], clamp((k - 0.46) / 0.36), 6);
      M.label(c, `${act.n > 0 ? "+" : ""}${money(act.n)}`, M.doorX[act.side], 122 - up * 12, 12 + up * 14, act.good ? "#2a9d4a" : "#ff5a5a", "#ffffff", 5);
      M.bubble(c, MID, 70, act.good ? "NOOO!" : "AHAH!", Math.min((k - 0.5) / 0.05, (0.84 - k) / 0.05), act.good ? INK2 : "#d8434f");
    }
    c.restore();
    // Da una stanza all'altra: un velo che si toglie
    const veil = Math.max(zoom, 1 - clamp((t - room.at) / 320));
    if (veil > 0) {
      c.fillStyle = `rgba(20, 8, 30, ${veil})`;
      c.fillRect(0, 0, BOARD_W, H);
    }
    M.doorSteps(c, s.rows.map((x) => ({ id: game.players[x.by].id, seat: x.by, done: x.pick < 0 ? 0 : x.good ? 1 : -1 })), row);
    M.chip(c, `Finora ${s.sum > 0 ? "+" : ""}${money(s.sum)}`, 348, 20, s.sum > 0 ? "#8ddb3c" : s.sum < 0 ? "#ff9aa8" : "#ffffff", 9.6);
    M.chip(c, `Porta ${row + 1} di ${s.rows.length}`, 44, 20, "#ffffff", 9.6);
    // Cosa sta succedendo, in basso
    const mine = game.actor === mySeat();
    let str = "";
    if (e && e.t === "trap") str = e.p === mySeat() ? "TRAPPOLA NASCOSTA!" : `${who(e.p).toUpperCase()} HA NASCOSTO LA TRAPPOLA`;
    else if (idle() && game.phase === "trap") str = mine ? `Dove nascondi la trappola per ${who(s.p)}?` : `${who(game.actor)} nasconde la trappola...`;
    else if (idle() && game.phase === "door") str = mine ? `Quale porta apri? ${money(BANKROLL.DOOR_PRIZE)} oppure la trappola` : `${who(game.actor)} sceglie una porta...`;
    if (str) M.chip(c, str, MID, 281, "#ffffff", 10.5);
    drawBanner(e, k, "porte");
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

  // Seconda pagina: i quattro portali
  function drawWorldsHelp() {
    const { WORLDS, FLOORS, DOOR_PRIZE, TRAP_COST } = BANKROLL;
    B.box(c, 20, 10, W - 40, 236, 12, "#ffffff");
    B.text(c, "I QUATTRO PORTALI", W / 2, 32, 15, INK2);
    [
      ["paradiso", ["Un tabellone piccolo da finire: tiri quando tocca a te,", `e ogni casella dove ti fermi ti dà soldi. All'uscita ${money(WORLDS.paradiso[WORLDS.paradiso.length - 1].cash)}.`]],
      ["inferno", ["Come il Paradiso, ma ogni casella ti toglie soldi.", "Se finisci nella lava torni indietro."]],
      ["torre", [`A ogni tiro sali di un piano, da ${money(FLOORS[0])} fino a ${money(FLOORS[FLOORS.length - 1])}.`, "Ti fermi quando vuoi, ma se esce 1 cadi e non prendi niente."]],
      ["porte", [`Ogni volta due porte: quella giusta dà ${money(DOOR_PRIZE)}, l'altra ha la trappola`, `di un avversario e gli paghi ${money(TRAP_COST)}. Se tocca a un altro, la nascondi tu.`]]
    ].forEach(([id, lines], i) => {
      const y = 44 + i * 46;
      B.box(c, 30, y, W - 60, 42, 8, "#eef3f6");
      M.drawCell(c, id, CELLS.find((x) => x.id === id).name, 38, y + 5);
      B.text(c, M.NAMES[id][0], 94, y + 12.6, 9.6, "#c22338", "left");
      lines.forEach((line, k) => B.text(c, line, 94, y + 24.4 + k * 11.4, 9.2, INK2, "left", 348));
    });
    B.text(c, "Mentre sei in un altro mondo gli affitti delle tue città li prendi lo stesso.", W / 2, 238, 9, SOFT);
  }

  function loop(t) {
    if (!active) return;
    // Il browser a volte azzera il canvas: la scala si rimette a ogni fotogramma
    c.setTransform(B.SCALE, 0, 0, B.SCALE, 0, 0);
    updateBits(Math.min(0.05, (t - lastT) / 1000 || 0), t);
    lastT = t;
    // Online la partita non si ferma per nessuno
    if (net || (!["help", "worlds", "quit"].includes(overlay))) stepMatch(t);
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
    if (["help", "worlds", "quit"].includes(overlay)) dim(0.6);
    if (overlay === "worlds") drawWorldsHelp(t);
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      B.box(c, 80, 88, 320, 112, 12, "#ffffff");
      B.text(c, "LASCI LA PARTITA?", W / 2, 116, 16, INK2);
      B.text(c, net ? "Quello che hai costruito andrà perso" : "La partita resta qui: la riprendi al cancello", W / 2, 135, 10.5, SOFT);
    }
    watchChoice();
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && (!b.disabled || b.busy))) {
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
    const intro = `Un giro del mondo in 32 caselle: compri, costruisci e fai pagare gli altri. E quattro portali su altri mondi. ${room ? "Chi è nella stanza può sedersi: da 2 a 4 giocatori." : "Da solo si gioca contro il computer."}`;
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
