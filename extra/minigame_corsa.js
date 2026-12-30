// ==========================================
// EXTRA/MINIGAME_CORSA.JS - "Ai Leoni!", la corsa a ostacoli (Cancello I del Colosseo)
// Si parte in gruppo, si corre, si salta e ci si tuffa. Chi arriva primo vince l'alloro,
// chi arriva ultimo finisce male. Per adesso si gioca contro il computer.
// Le piste stanno in corsa_mappe.js e corsa_piste.js, il loro vestito in corsa_temi.js,
// la fisica e il computer in corsa_motore.js.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.ARENA_ART || !window.CORSA_MOTORE || !window.CORSA_MAPPE || !window.CORSA_TEMI) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const A = ARENA_ART;
  const E = CORSA_MOTORE;
  const M = CORSA_MAPPE;
  const { W, H, GOLD, INK, TAU, clamp, ease, between } = A;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const FLY_T = 6;            // volo della telecamera sulla pista
  const COUNT_T = 3.2;        // 3, 2, 1, VIA!
  const SHOW_T = 5;           // presentazione di Fossa, Paradiso e Inferno
  const AFTER_ME = 10;         // quanto si aspettano gli altri quando sono arrivato
  const AFTER_FIRST = 60;     // e quanto ho io dopo il primo arrivato
  const LEVELS = [
    // skill e pace = quanto sono bravi i computer; ease e less = quanto è dura la pista
    { name: "FACILE", skill: [0.1, 0.4], pace: [0.74, 0.8], ease: 0.5, less: 2 },
    { name: "NORMALE", skill: [0.3, 0.7], pace: [0.82, 0.9], ease: 0.65, less: 1 },
    { name: "DIFFICILE", skill: [0.65, 0.95], pace: [0.92, 0.99], ease: 1, less: 0 }
  ];
  const EPITAPHS = [
    "Aveva detto: «tanto è facile».",
    "Lascia un paio di sandali quasi nuovi.",
    "Il pubblico chiede se c'è il bis.",
    "Il Don sta già arrivando.",
    "Era arrivato per lo spritz.",
    "Veni, vidi... e basta.",
    "Il Comune declina ogni responsabilità.",
    "Alea iacta est. Male, ma iacta.",
    "In cassa ha lasciato da pagare due caffè."
  ];
  // e quando escono in due o più
  const EPITAPHS_MANY = [
    "Avevano detto: «tanto è facile».",
    "Lasciano un mucchio di sandali quasi nuovi.",
    "Il pubblico chiede se c'è il bis.",
    "Il Don sta già arrivando.",
    "Erano arrivati per lo spritz.",
    "Vennero, videro... e basta.",
    "Il Comune declina ogni responsabilità.",
    "Alea iacta est. Male, ma iacta.",
    "In cassa hanno lasciato da pagare i caffè."
  ];
  const BEST_KEY = "THE_GAME_2_corsa_best";

  // Telecamera: dietro e sopra al corridore
  const HOR = 66;
  const CAM_Z = 5.3;
  const FOCAL = 270;
  const BACK = 8.2;
  const FAR = 130;        // fin dove si disegna: abbastanza lontano che niente compaia di colpo

  const canvas = document.createElement("canvas");
  canvas.id = "corsaCanvas";
  canvas.dataset.nomiVeri = "1"; // online.js non deve scambiare Nick col personaggio scelto
  canvas.width = W * A.SCALE;
  canvas.height = H * A.SCALE;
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
  c.scale(A.SCALE, A.SCALE);

  let active = false;
  let rafId = null;
  let lastT = 0;
  let clock = 0;          // secondi di gioco: si ferma quando c'è la domanda "esci?"
  let me = "nick";
  let bots = 4;
  let level = 1;
  let phase = "menu";     // menu | wheel | fly | count | race | death | results | board | crown
  let tour = null;        // il Torneo in corso (vedi corsa_torneo.js); null = pista singola
  const T = CORSA_TORNEO;
  let since = 0;
  let overlay = "";       // "" | "quit"
  let focusId = "";
  let map = null;
  let theme = {};
  let pick = 0;           // pista scelta nel menu; una in più = a caso
  let race = null;        // { runners, minds, me, t, acc, first, mine, order }
  let death = null;       // { id, def, line, theme }
  const cam = { x: 0, y: -8, z: CAM_Z };
  // Nel finale con l'Imperatore la telecamera si abbassa: l'orizzonte scende e lui ci sta, grande
  const HOR_END = 150;
  const DROP_END = 2.3;
  let finale = 0;         // 0 = corsa normale, 1 = davanti all'Imperatore
  let hor = HOR;
  let drop = 0;
  let shake = 0;
  let excite = 0;
  let toast = null;       // { text, color, until }
  let fx = [];            // schizzi, polvere, stelline (in coordinate del mondo)
  const cues = new Set();

  const now = () => clock - since;
  const nameOf = (id) => (FRIENDS_DB[id] || NICK_PROFILE).name;
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());
  const rand = (a, b) => a + Math.random() * (b - a);
  const clockText = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

  function setPhase(p) {
    phase = p;
    since = clock;
    focusId = "";
    cues.clear();
    releaseAll();
  }

  function once(key, at, work) {
    if (now() < at || cues.has(key)) return;
    cues.add(key);
    work();
  }

  // Un record per pista e per livello (quello senza numero è DIFFICILE, la pista intera)
  const bestKey = (id) => (id === "colosseo" ? BEST_KEY : `${BEST_KEY}_${id}`) + (LEVELS[level].ease < 1 ? `_l${level}` : "");
  const pickName = () => (M.LIST[pick] ? M.LIST[pick].name : "A CASO");

  function readBest(id) {
    try {
      return Number(localStorage.getItem(bestKey(id))) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(time) {
    if (isOnline()) return false;
    const best = readBest(map.id);
    if (best && best <= time) return false;
    try {
      localStorage.setItem(bestKey(map.id), time.toFixed(2));
    } catch (e) {}
    return true;
  }

  // ----------------------------------------
  // 2. SUONI
  // ----------------------------------------
  function beep(freq, dur, type = "square", vol = 0.05) {
    if (typeof playBeep === "function") playBeep(freq, dur, type, vol);
  }

  function tune(notes, gap = 80, type = "square", vol = 0.05) {
    notes.forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.11, type, vol); }, i * gap));
  }

  // Soffio di rumore filtrato: folla, acqua, colpi
  function noise(dur, from, to, vol) {
    if (typeof audioCtx === "undefined" || !audioCtx || window.AUDIO_MUTED || audioCtx.state !== "running") return;
    try {
      const t = audioCtx.currentTime;
      const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + dur);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + dur * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    } catch (e) {}
  }

  const SFX = {
    tick: () => beep(620, 0.08, "square", 0.05),
    go: () => tune([880, 1175, 1568], 55),
    jump: () => tune([330, 494], 40, "square", 0.035),
    dive: () => noise(0.22, 600, 2200, 0.16),
    land: () => beep(110, 0.05, "triangle", 0.07),
    hit: () => { beep(160, 0.12, "sawtooth", 0.06); noise(0.14, 900, 250, 0.22); },
    bump: () => beep(140, 0.05, "triangle", 0.08),
    splash: () => noise(0.6, 1500, 400, 0.3),
    smash: () => { noise(0.25, 1800, 300, 0.3); beep(180, 0.1, "square", 0.05); },
    gong: () => { beep(131, 0.7, "triangle", 0.1); beep(196, 0.5, "sine", 0.06); },
    checkpoint: () => tune([659, 988], 70, "square", 0.04),
    cheer: () => noise(1.3, 700, 1100, 0.16),
    boato: () => { noise(1.8, 450, 1500, 0.34); tune([392, 523, 659, 784, 1047], 70, "square", 0.04); },
    finish: () => tune([523, 659, 784, 1047], 100),
    lose: () => tune([220, 165], 130, "sawtooth", 0.045),
    roar: () => { noise(0.8, 260, 110, 0.4); beep(92, 0.55, "sawtooth", 0.06); },
    crunch: () => { noise(0.12, 900, 300, 0.3); setTimeout(() => { if (active) noise(0.12, 800, 260, 0.3); }, 170); },
    burp: () => { beep(98, 0.22, "sawtooth", 0.06); setTimeout(() => { if (active) beep(74, 0.28, "sawtooth", 0.06); }, 130); },
    fall: () => [900, 760, 630, 520, 420, 330, 250].forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.09, "sine", 0.06); }, i * 80)),
    boom: () => { noise(0.5, 300, 60, 0.5); beep(65, 0.35, "triangle", 0.14); },
    clank: () => { beep(1250, 0.04, "square", 0.03); beep(310, 0.05, "triangle", 0.07); },
    slash: () => { noise(0.18, 3200, 900, 0.2); beep(1500, 0.05, "sawtooth", 0.03); },
    launch: () => noise(0.35, 500, 2600, 0.2),
    snort: () => noise(0.25, 900, 500, 0.22),
    step: () => { beep(58, 0.16, "triangle", 0.14); noise(0.12, 200, 80, 0.2); },
    pop: () => { beep(230, 0.07, "square", 0.12); noise(0.16, 1500, 500, 0.16); }
  };
  const sfx = (name) => { if (SFX[name]) SFX[name](); else beep(500, 0.05); };

  // Per ogni colpo: la scritta e il suono
  const HITS = {
    clava: ["BOOM!"], leone: ["ROOAR!", "roar"], martello: ["SBAM!"], botte: ["CRASH!"], ariete: ["STONK!"],
    biga: ["TRAVOLTO!"], coccodrillo: ["GNAM!"], punte: ["AHI!"], masso: ["PATAPAM!", "boom"], freccia: ["TI HA VISTO!", "slash"],
    cane: ["BAU BAU!"], pecora: ["BEEEE!"], auto: ["CRASH!", "boom"], trattore: ["SBAM!", "boom"], getto: ["SPRUZZ!", "splash"],
    campana: ["DONG!", "gong"], pallone: ["BOING!"], vaso: ["CRASH!", "smash"], portone: ["SBAM!"], tombino: ["FLUSH!", "splash"],
    toro: ["MUUUU!", "roar"], treno: ["CIUF CIUF!", "boom"], rovo: ["AHIA!"], barile: ["SBAM!"], serpente: ["SSSS!", "slash"],
    dinamite: ["KABOOM!", "boom"],
    pugno: ["SPIACCICATO!", "boom"], spazzata: ["SPAZZATO VIA!", "boom"], laser: ["ZAP!", "launch"],
    battimani: ["CIAC!", "boom"], scossa: ["CHE SCOSSA!", "boom"], risucchio: ["VOLA!", "launch"], omino: ["PUM!", "smash"],
    abete: ["STONK!"], roccia: ["SBAM!"], pupazzo: ["PUF!"], mucca: ["MUUUU!", "roar"], palla: ["PATAPUM!", "boom"], neve: ["BRRR!", "splash"], slavina: ["PUF!", "splash"],
    tappo: ["STAPPATO!", "boom"], schiuma: ["SPLASH!", "splash"], ruota: ["SBAM!"], cannone: ["BOOM!", "boom"], fuoco: ["SCOTTA!", "launch"], diavolo: ["EHEHEH!"],
    chiodata: ["AHI!", "clank"], onda: ["SCOTTA!", "splash"], brace: ["SCOTTA!", "launch"], meteora: ["BOOM!", "boom"],
    forcone: ["AHI!", "slash"], fiamme: ["SCOTTA!", "launch"], lapillo: ["SCOTTA!", "launch"], fiamma: ["SCOTTA!", "launch"]
  };

  // ----------------------------------------
  // 3. GARA
  // ----------------------------------------
  // Nella Storia corrono solo gli amici già trovati
  function botPool() {
    return IDS.filter((id) => id !== me && (isOnline() || state.party.includes(id)));
  }

  function lineup() {
    return [me, ...botPool().slice(0, bots)];
  }

  function startRace() {
    const chosen = tour ? M.LIST[tour.map] : M.LIST[pick];
    map = (chosen || M.LIST[Math.floor(Math.random() * M.LIST.length)]).make();
    theme = THEMES[map.id] || {};
    const ids = tour ? tour.alive.slice() : lineup();
    const lv = LEVELS[level];
    map.ease(lv.ease, lv.less);
    if (map.survive) {
      startSurvival(ids, lv);
      return;
    }
    // Posti di partenza mescolati, su due file
    const spots = ids.map((id, i) => ({ x: ((i % 4) - (Math.min(4, ids.length) - 1) / 2) * 1.7 + (i >= 4 ? 0.7 : 0), y: i >= 4 ? -1.4 : 0.3 }));
    spots.sort(() => Math.random() - 0.5);
    const runners = ids.map((id, i) => E.newRunner(id, spots[i].x, spots[i].y, { cpu: id !== me, pace: id === me ? 1 : paceOf(id, lv), out: false }));
    race = {
      runners,
      me: runners[0],
      minds: runners.map((r) => (r.cpu ? E.newMind(skillOf(r.id, lv)) : null)),
      t: 0, acc: 0, first: null, mine: null, order: null, record: false
    };
    death = null;
    fx = [];
    toast = null;
    shake = 0;
    excite = 0.2;
    cam.x = 0;
    cam.y = map.finish - 14;
    cam.z = CAM_Z;
    setPhase("fly");
  }

  // Nel Torneo ognuno tiene la sua bravura da un turno all'altro
  const paceOf = (id, lv) => (tour ? tour.pace[id] : rand(...lv.pace));
  const skillOf = (id, lv) => (tour ? tour.skill[id] : rand(...lv.skill));

  // ---- Il Torneo ----
  function startTour() {
    tour = T.create(lineup(), LEVELS[level]);
    spinWheel();
  }

  function spinWheel() {
    race = null;
    toast = null;
    T.spin(tour, M.LIST.length, Math.random, M.LIST.findIndex((d) => d.boss));
    tour.slot = -1;
    setPhase("wheel");
  }

  function toMenu() {
    tour = null;
    race = null;
    setPhase("menu");
  }

  // Finito il turno: chi passa, e se ne resta uno solo si incorona
  function endRound() {
    T.close(tour, race.order);
    if (tour.champion) crownChampion();
    else {
      setPhase("board");
    }
  }

  function crownChampion() {
    setPhase("crown");
    tune([262, 330, 392, 523], 180, "triangle", 0.06);   // sale la scalinata
  }

  // ---- La Fossa: niente traguardo, resta l'ultimo ----
  // telecamera alta e guardando in giù: tu stai un po' sotto il centro e vedi il pavimento tutto intorno
  const PIT_UP = 14;        // quanto sta in alto sopra al tuo piano
  const PIT_BACK = 15;
  const PIT_HOR = -70;      // orizzonte sopra lo schermo

  function startSurvival(ids, lv) {
    const spots = map.spots(ids.length);
    spots.sort(() => Math.random() - 0.5);
    const runners = ids.map((id, i) => E.newRunner(id, spots[i].x, spots[i].y, { cpu: id !== me, pace: (id === me ? 1 : paceOf(id, lv)) * (map.pace || 0.72), out: false }));
    race = {
      runners,
      me: runners[0],
      minds: runners.map((r) => (r.cpu ? { skill: skillOf(r.id, lv), wait: 0, move: { x: 0, y: 0 } } : null)),
      t: 0, acc: 0, first: null, mine: null, order: null, record: false
    };
    death = null;
    fx = [];
    toast = null;
    shake = 0;
    excite = 0.2;
    cam.x = race.me.x * 0.6;
    cam.y = race.me.y - pitCam().back;
    cam.z = pitCam().up;
    setPhase("fly");
    sfx(map.blocks ? "gong" : "roar");
  }

  const pitCam = () => map.cam || { up: PIT_UP, back: PIT_BACK, hor: PIT_HOR };

  // Dove guarda la telecamera di gioco: segue te, o chi è rimasto, e scende di piano con lui.
  // "hold" tiene l'inquadratura un po' ferma verso il bordo pericoloso, per vederlo arrivare;
  // se no, venendo verso il basso dello schermo arretra ancora un po', per farti vedere dove vai
  function pitAim(who) {
    const view = pitCam();
    const look = view.hold ? who.y + (map.Y0 + 4 - who.y) * view.hold : who.y + clamp(who.vy, -6, 0) * 0.45;
    return { x: who.x * 0.75, y: look - view.back, z: map.layers[map.layerOf(who.z)] + view.up };
  }

  // La presentazione: nella Fossa si guarda un piano alla volta, dal fondo; in Paradiso e
  // Inferno si parte dal gigante che lancia la prima fila
  const showLevel = (t) => (t < 1.5 ? 2 : t < 2.7 ? 1 : 0);
  function showCamera(t) {
    const goal = pitAim(race.me);
    const view = pitCam();
    const mix = (a, b, k) => a + (b - a) * k;
    if (map.blocks || map.boss) {
      const k = ease(between(t, 3.2, SHOW_T - 0.2));
      const near = map.boss ? map.show : { x: 0, y: map.Y1 + 0.6 - 14, z: 8, hor: 51 };
      return { x: mix(near.x, goal.x, k), y: mix(near.y, goal.y, k), z: mix(near.z, goal.z, k), hor: mix(near.hor, view.hor, k) };
    }
    const k = ease(between(t, 2.4, SHOW_T - 0.2));
    // l'altezza scende un piano alla volta
    const level = map.layers[2] + (map.layers[1] - map.layers[2]) * ease(between(t, 1.2, 1.9)) + (map.layers[0] - map.layers[1]) * ease(between(t, 2.4, 3.1));
    return {
      x: mix(Math.sin(t * 1.1) * 5, goal.x, k),
      y: mix(goal.y - 9 + t * 0.8, goal.y, k),
      z: level + mix(21, view.up, k),
      hor: view.hor
    };
  }
  // alive = il turno è finito e lui era ancora in piedi: ha il suo tempo ma non sta cadendo
  const upright = (r) => r.time === null || r.alive;
  const standing = () => race.runners.filter(upright);

  // Un passo della Fossa per tutti quelli ancora in piedi
  function survivalStep(mine, emit) {
    race.runners.forEach((r, i) => {
      if (r.time !== null) return;
      const inp = r.cpu ? map.think(r, race.minds[i], race.t, E.STEP, Math.random, race.runners) : mine;
      E.step(r, inp, race.t, E.STEP, map, emit);
      if (r.state === "out") r.time = race.t;      // fuori: ha resistito fin qui
      else if (!r.cpu && map.saved && map.saved(r, race.t, E.STEP) && emit) emit("saved", r);
      if (!r.cpu) pressed(mine);
      if (r.time === null && map.touch(r, race.t) && !r.cpu && emit) beep(190, 0.05, "square", 0.03);
    });
    E.bump(standing(), emit);
    map.tick(race.t, race.runners);
    // quello che succede nella finale: rumori, scosse, scritte
    if (map.events) map.events.splice(0).forEach((e) => { if (emit) onBoss(e); });
    // blocchi sfondati col tuffo: schegge e rumore
    if (map.broken) {
      map.broken.splice(0).forEach((b) => {
        if (!emit) return;
        burst(b.x, b.y, 1, "wood", 14);
        sfx("smash");
      });
    }
    race.t += E.STEP;
    // Ne è rimasto uno solo (nel Torneo: quanti ne passano): il turno è finito
    const alive = standing();
    const keep = tour ? T.need(tour) : 1;
    if (race.order === null && alive.length <= keep) {
      alive.forEach((r) => {
        r.time = race.t;
        r.alive = true;
      });
      race.order = ranking();
      race.endAt = clock + 1.8;
      // finale contro l'alieno: si resta a guardare la corona che passa a chi ha vinto
      if (map.boss && keep === 1 && emit) {
        map.won = { id: race.order[0].id, at: clock };
        map.attacks.length = 0;
        race.endAt = clock + 3.6;
        sfx("boato");
      }
      if (emit) {
        if (keep > 1) say(race.me.alive ? "QUALIFICATO!" : "ELIMINATO!", race.me.alive ? "#06d6a0" : "#ef476f", 2);
        else say(race.order[0] === race.me ? "HAI VINTO!" : "FINE!", GOLD, 2);
      }
    }
  }

  const ATTACK_SOUND = {
    pugni: () => sfx("tick"), meteore: () => noise(0.9, 2400, 300, 0.06), braccio: () => noise(0.8, 200, 900, 0.07),
    battimani: () => tune([220, 196], 140, "sawtooth"), omini: () => tune([660, 880, 1100], 70), onda: () => noise(1, 120, 500, 0.08),
    lancetta: () => tune([300, 450, 600, 750], 90, "sawtooth", 0.04), risucchio: () => noise(2.6, 200, 1800, 0.06)
  };
  function onBoss(e) {
    if (theme.event) theme.event(e);
    if (e.kind === "attack") ATTACK_SOUND[e.type]();
    else if (e.kind === "impact") {
      // "shake" si conta in secondi: oltre mezzo secondo lo schermo balla troppo
      if (e.type === "pugno") shake = Math.max(shake, 0.18);
      sfx(e.type === "meteora" ? "tick" : "boom");
    } else if (e.kind === "repair") tune([523, 659, 784], 60, "triangle", 0.04);
    else if (e.kind === "phase") {
      say(e.n === 3 ? "FASE 3: È FURIOSO!" : "FASE 2!", e.n === 3 ? "#ff5a3c" : "#ff7ad9", 2);
      shake = 0.4;
      sfx("roar");
    }
  }

  function stepSurvival(dt) {
    race.acc += dt;
    const mine = myInput();
    while (race.acc >= E.STEP && !race.order) {
      race.acc -= E.STEP;
      survivalStep(mine, onEvent);
    }
    if (race.order && clock >= race.endAt) finishRace();
  }

  // Sei già fuori e non vuoi guardare: la partita finisce subito
  function skipSurvival() {
    for (let i = 0; i < 20000 && !race.order; i++) survivalStep(pending, null);
    finishRace();
  }

  function say(text, color = GOLD, dur = 1.3) {
    toast = { text, color, at: clock, until: clock + dur };
  }

  function burst(x, y, z, kind, n) {
    for (let i = 0; i < n; i++) {
      fx.push({
        kind, x: x + rand(-0.4, 0.4), y: y + rand(-0.3, 0.3), z,
        vx: rand(-2.5, 2.5), vy: rand(-1.5, 1.5), vz: kind === "drop" ? rand(3, 8) : rand(1, 4),
        life: rand(0.4, 0.9), age: 0
      });
    }
  }

  // Quello che succede a un corridore: suoni ed effetti (solo vicino a me si sentono)
  function onEvent(name, r) {
    const mine = r === race.me;
    // i giganti di Paradiso e Inferno: ridono se uno cade, si arrabbiano se ti salvi
    if (map.blocks && (name === "saved" || (name === "fall" && !(map.mood && map.mood.kind === "angry" && clock - map.mood.at < 1.8)))) {
      map.mood = { kind: name === "fall" ? "laugh" : "angry", at: clock };
    }
    const near = mine || Math.abs(r.y - race.me.y) < 14;
    if (map.boss && (name === "fall" || (name === "hit" && r.kind === "pugno"))) map.mood = { kind: "laugh", at: clock };
    if (name === "fall" && map.survive) {
      excite = 1;
      sfx(map.fallSound || "roar");
      if (mine) {
        shake = 0.4;
        say(map.fallText || "NELLA FOSSA!", map.fallColor || "#ef476f", 2);
      } else say(`${nameOf(r.id).toUpperCase()} ${map.fallWord || "NELLA FOSSA"}`, "#fdf3d3", 1.2);
    } else if (name === "saved") {
      excite = 1;
      sfx("boato");
      burst(r.x, r.y, r.z + 1, "star", 10);
      say("SALVATO!", "#06d6a0", 1.8);
    } else if (name === "fall") {
      burst(r.x, r.y, -3.2, "drop", 14);
      if (near) sfx("splash");
      if (mine) say(...(theme.fall || ["SPLASH!", "#4cc9f0"]));
    } else if (name === "smash") {
      burst(r.x, r.y + 0.6, 1.2, "wood", 12);
      if (near) sfx("smash");
    } else if (name === "thud") {
      burst(r.x, r.y + 0.4, 1.2, "star", 3);
      if (mine) {
        sfx("bump");
        shake = 0.2;
        say("È DI PIETRA!", "#ef476f", 0.9);
      }
    } else if (name === "hit") {
      burst(r.x, r.y, r.z + 1, "star", 5);
      const info = HITS[r.kind] || ["AHIA!"];
      if (near) sfx(info[1] || "hit");
      if (mine) {
        shake = 0.35;
        say(info[0], "#ef476f", 0.9);
      }
      excite = Math.min(1, excite + 0.25);
    } else if (name === "bump") {
      burst(r.x, r.y, 1, "star", 3);
      if (near) sfx("bump");
    } else if (name === "jump") {
      if (mine) sfx("jump");
    } else if (name === "dive") {
      if (mine) sfx("dive");
    } else if (name === "land") {
      burst(r.x, r.y, 0.05, "dust", 4);
      if (mine) sfx("land");
    } else if (name === "checkpoint") {
      if (mine) {
        sfx("checkpoint");
        say("CHECKPOINT", "#06d6a0");
      }
    } else if (name === "finish") {
      excite = 1;
      if (race.first === null) race.first = r.time;
      if (mine) {
        race.mine = r.time;
        race.record = saveBest(r.time);
        sfx("finish");
        const pos = race.runners.filter((q) => q.time !== null).length;
        say(pos === 1 ? "PRIMO!" : `ARRIVATO ${pos}°`, pos === 1 ? GOLD : "#fdf3d3", 2.5);
      } else if (near) sfx("cheer");
    }
  }

  function ranking() {
    return race.runners.slice().sort((a, b) => {
      // Nella Fossa sta davanti chi ha resistito di più (chi è ancora in piedi davanti a tutti)
      if (map.survive) return (b.time === null ? 1e9 : b.time) - (a.time === null ? 1e9 : a.time) || b.z - a.z;
      if (a.time !== null || b.time !== null) return (a.time === null ? 1e9 : a.time) - (b.time === null ? 1e9 : b.time);
      return b.prog - a.prog;
    });
  }

  function stepRace(dt) {
    race.acc += dt;
    const mine = myInput();
    while (race.acc >= E.STEP) {
      race.acc -= E.STEP;
      race.runners.forEach((r, i) => {
        const inp = r.cpu ? E.think(r, race.minds[i], race.t, E.STEP, map, Math.random) : mine;
        E.step(r, inp, race.t, E.STEP, map, onEvent);
        if (!r.cpu) pressed(mine);
      });
      E.bump(race.runners, onEvent);
      race.t += E.STEP;
    }
    const all = race.runners.every((r) => r.time !== null);
    const doneAfterMe = race.mine !== null && race.t - race.mine > AFTER_ME;
    const late = race.first !== null && race.t - race.first > AFTER_FIRST;
    const full = tour !== null && race.runners.filter((r) => r.time !== null).length >= T.need(tour);
    if (race.order === null && (all || full || doneAfterMe || late)) {
      race.order = ranking();
      race.endAt = clock + (all || full ? 1.8 : 1);
      if (full) {
        const through = race.mine !== null && race.order.indexOf(race.me) < T.need(tour);
        const last = T.need(tour) === 1;
        say(through ? (last ? "HAI VINTO!" : "QUALIFICATO!") : (last ? "FINE!" : "ELIMINATO!"), through ? "#06d6a0" : "#ef476f", 2);
      } else if (!all && race.mine === null) say("TEMPO SCADUTO", "#ef476f", 2);
    }
    if (race.order && clock >= race.endAt) finishRace();
  }

  function finishRace() {
    // Nel Torneo escono tutti quelli sotto il taglio, nella gara singola solo l'ultimo
    const out = tour ? race.order.slice(T.need(tour)) : race.order.slice(-1);
    if (race.order.length > 1 && out.length) {
      const lines = out.length > 1 ? EPITAPHS_MANY : EPITAPHS;
      death = {
        ids: out.map((r) => r.id),
        // dalla Fossa si finisce per forza dai leoni
        def: map.id === "fossa" ? A.DEATHS.find((d) => d.id === "leoni") : A.DEATHS[Math.floor(Math.random() * A.DEATHS.length)],
        line: lines[Math.floor(Math.random() * lines.length)],
        theme: ["giorno", "tramonto", "notte"][Math.floor(Math.random() * 3)]
      };
      setPhase("death");
    } else showResults();
  }

  function showResults() {
    if (tour) {
      endRound();
      return;
    }
    setPhase("results");
    const won = race.order[0].id === me;
    sfx("cheer");
    tune(won ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587, 784], 110);
  }

  // ----------------------------------------
  // 4. COMANDI: tasti, croce, dita sullo schermo, controller
  // ----------------------------------------
  const holders = {};       // direzioni tenute premute: tasti e controller
  let stick = null;         // { id, ox, oy, x, y } levetta creata col dito sul campo
  let pad = null;           // { id, x, y } croce sullo schermo, anche in diagonale
  let wantJump = false;
  let wantDive = false;

  function releaseAll() {
    Object.keys(holders).forEach((k) => delete holders[k]);
    stick = null;
    pad = null;
    wantJump = false;
    wantDive = false;
    paintPad(0, 0);
  }

  const pending = { x: 0, y: 0, jump: false, dive: false };

  function myInput() {
    const has = (a) => Object.values(holders).includes(a);
    let x = (has("right") ? 1 : 0) - (has("left") ? 1 : 0);
    let y = (has("up") ? 1 : 0) - (has("down") ? 1 : 0);
    const analog = stick && (stick.x || stick.y) ? stick : pad;
    if (analog) {
      x = analog.x;
      y = analog.y;
    }
    pending.x = x;
    pending.y = y;
    // Un salto premuto un attimo prima di toccare terra vale lo stesso
    pending.jump = wantJump && (!race.me.air || race.me.coy > 0 || clock - wantJump > 0.12);
    pending.dive = Boolean(wantDive);
    return pending;
  }

  // Il tasto si considera usato solo quando la fisica fa davvero un passo: sugli schermi molto veloci
  // ci sono fotogrammi senza passi, e lì la pressione andava persa
  function pressed(mine) {
    if (mine.jump) wantJump = false;
    if (mine.dive) wantDive = false;
    mine.jump = false;
    mine.dive = false;
  }

  const racing = () => phase === "race" && !overlay;
  const pressJump = () => { wantJump = clock || 0.001; };
  const pressDive = () => { wantDive = true; };

  const btn = (id, label, x, y, w, h, tone, action, extra = {}) => ({ id, label, x, y, w, h, tone, action, ...extra });

  function getButtons() {
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 98, 156, 134, 34, "green", () => { overlay = ""; }),
        btn("leave", "ESCO", 248, 156, 134, 34, "red", () => {
          overlay = "";
          toMenu();
        })
      ];
    }
    if (phase === "menu") {
      const pool = botPool().length;
      return [
        btn("quit", "ESCI", 420, 8, 52, 24, "red", closeCorsa),
        btn("less", "− COMPUTER", 16, 206, 108, 30, "blue", () => { bots--; }, { disabled: bots <= 1 }),
        btn("more", "+ COMPUTER", 130, 206, 108, 30, "blue", () => { bots++; }, { disabled: bots >= pool }),
        btn("level", LEVELS[level].name, 16, 244, 92, 34, "gold", () => { level = (level + 1) % LEVELS.length; }),
        btn("map", `PISTA: ${pickName()}`, 114, 244, 124, 34, "blue", () => { pick = (pick + 1) % (M.LIST.length + 1); }),
        btn("tour", `TORNEO: ${T.rounds(lineup().length)} ${T.rounds(lineup().length) === 1 ? "TURNO" : "TURNI"}`, 250, 206, 214, 34, "gold", startTour),
        btn("start", "CORRI SU QUESTA PISTA", 250, 244, 214, 34, "green", startRace)
      ];
    }
    const quit = btn("quit", "ESCI", 428, 6, 46, 20, "red", askQuit);
    if (phase === "fly") return [quit, btn("skip", "SALTA", 404, 254, 68, 26, "dark", () => setPhase("count"))];
    if (phase === "death") return now() > 1 ? [btn("next", "SALTA", 412, 254, 60, 26, "dark", showResults)] : [];
    if (phase === "results") {
      return now() > 1.2 ? [
        btn("menu", "MENU", 248, 250, 100, 30, "blue", toMenu),
        btn("again", "RIVINCITA", 356, 250, 114, 30, "green", startRace)
      ] : [];
    }
    if (phase === "wheel") return now() > T.spinTime(tour.spin) + 0.3 ? [quit, btn("go", "VIA!", 388, 254, 82, 28, "green", startRace)] : [quit];
    if (phase === "board") {
      if (now() < 1.2) return [];
      return [
        btn("menu", "MENU", 8, 254, 70, 28, "blue", toMenu),
        tour.board.mine
          ? btn("next", "PROSSIMO TURNO", 300, 252, 170, 30, "green", spinWheel)
          : btn("champ", "CHI VINCE?", 300, 252, 170, 30, "gold", () => { T.decide(tour); crownChampion(); })
      ];
    }
    if (phase === "crown") {
      return now() > T.LAND + 0.8 ? [
        btn("menu", "MENU", 8, 254, 70, 28, "blue", toMenu),
        btn("again", "NUOVO TORNEO", 344, 254, 128, 28, "green", startTour)
      ] : [];
    }
    if (phase === "race" && map.survive && race.me.time !== null && !race.order) return [quit, btn("end", "VAI ALLA FINE", 356, 254, 118, 28, "gold", skipSurvival)];
    return [quit];
  }

  // I due bottoni grandi per chi tocca lo schermo
  const TOUCH = { jump: { x: 432, y: 244, r: 30 }, dive: { x: 368, y: 260, r: 23 } };

  function press(id) {
    const b = getButtons().find((q) => q.id === id);
    if (!b || b.disabled) return;
    beep(660, 0.04);
    b.action();
  }

  function askQuit() {
    overlay = "quit";
    releaseAll();
    focusId = "stay";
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
      const side = dir === "left" || dir === "right";
      if (side && Math.abs(dy) > 40) return;
      const score = along + (side ? Math.abs(dy) * 3 : Math.abs(dx) * 0.6);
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

  // Fuori dalla corsa i tasti muovono tra i bottoni
  function handle(action) {
    if (action === "a") {
      if (focusId && (focusId !== "quit" || phase === "menu")) press(focusId);
    } else if (action === "b") {
      if (overlay) overlay = "";
      else if (phase === "menu") closeCorsa();
      else if (phase === "results" || phase === "board" || phase === "crown") press("menu");
      else if (phase === "death") press("next");
      else askQuit();
    } else moveFocus(action);
  }

  const KEYS = {
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    KeyZ: "a", Space: "a", Enter: "a",
    KeyX: "b", KeyB: "b", ShiftLeft: "b", ShiftRight: "b",
    Escape: "quit", Backspace: "quit"
  };

  window.addEventListener("keydown", (e) => {
    if (!active) return;
    const action = KEYS[e.code];
    if (!action && e.code !== "KeyM") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!action) {
      // M (START sul controller) mette in pausa la gara
      if (racing() || phase === "fly" || phase === "count") askQuit();
      return;
    }
    if (racing() || (phase === "count" && !overlay)) {
      if (action === "quit") askQuit();
      else if (action === "a") { if (!e.repeat) pressJump(); }
      else if (action === "up" && map.slide) { if (!e.repeat) pressDive(); }
      else if (action === "b") { if (!e.repeat) pressDive(); }
      else holders[`key_${e.code}`] = action;
    } else if (!e.repeat) handle(action === "quit" ? "b" : action);
  }, true);
  window.addEventListener("keyup", (e) => {
    if (!active) return;
    delete holders[`key_${e.code}`];
  }, true);

  // SALTA e TUFFO sono i tasti A e B della console
  document.querySelectorAll('[data-action="a"], [data-action="b"], [data-action="menu"]').forEach((el) => {
    const action = el.dataset.action;
    el.addEventListener("pointerdown", (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      initAudio();
      el.classList.add("active");
      if (action === "menu") {
        if (!overlay && !["menu", "results", "board", "crown"].includes(phase)) askQuit();
      } else if (racing()) {
        if (action === "a") pressJump();
        else pressDive();
      } else handle(action);
    }, true);
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => el.addEventListener(type, () => {
      if (active) el.classList.remove("active");
    }, true));
  });

  // La croce della console: si può strisciare il dito e andare anche in diagonale
  const dpad = document.querySelector(".dpad");
  const DIRS = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];

  function paintPad(x, y) {
    if (!dpad) return;
    const on = { up: y > 0.1, down: y < -0.1, left: x < -0.1, right: x > 0.1 };
    dpad.querySelectorAll("[data-action]").forEach((el) => {
      if (on[el.dataset.action]) el.classList.add("active");
      else if (active) el.classList.remove("active");
    });
  }

  function readPad(e) {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = (r.top + r.height / 2) - e.clientY;
    if (Math.hypot(dx, dy) < r.width * 0.1) return [0, 0];
    return DIRS[(Math.round(Math.atan2(dy, dx) / (TAU / 8)) + 8) % 8];
  }

  if (dpad) {
    dpad.addEventListener("pointerdown", (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      initAudio();
      const [x, y] = readPad(e);
      if (racing() || phase === "count") {
        pad = { id: e.pointerId, x, y };
        paintPad(x, y);
      } else if (x || y) handle(Math.abs(x) >= Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "up" : "down");
    }, true);
    window.addEventListener("pointermove", (e) => {
      if (!active || !pad || pad.id !== e.pointerId) return;
      const [x, y] = readPad(e);
      pad.x = x;
      pad.y = y;
      paintPad(x, y);
    }, true);
  }

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    e.preventDefault();
    initAudio();
    const pt = toCanvas(e);
    const hit = getButtons().find((b) => pt.x >= b.x - 2 && pt.x <= b.x + b.w + 2 && pt.y >= b.y - 2 && pt.y <= b.y + b.h + 2);
    if (hit) {
      if (!hit.disabled && hit.id !== "quit") focusId = hit.id;
      press(hit.id);
      return;
    }
    if (!racing() && !(phase === "count" && !overlay)) return;
    const inCircle = (o) => Math.hypot(pt.x - o.x, pt.y - o.y) <= o.r + 6;
    if (inCircle(TOUCH.jump)) pressJump();
    else if (inCircle(TOUCH.dive)) pressDive();
    else if (pt.x < W * 0.6) stick = { id: e.pointerId, ox: pt.x, oy: pt.y, x: 0, y: 0 };
    else pressJump();
  });
  window.addEventListener("pointermove", (e) => {
    if (!active || !stick || stick.id !== e.pointerId) return;
    const pt = toCanvas(e);
    let dx = pt.x - stick.ox;
    let dy = pt.y - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > 34) {
      // la levetta segue il dito
      stick.ox += (dx / d) * (d - 34);
      stick.oy += (dy / d) * (d - 34);
      dx = (dx / d) * 34;
      dy = (dy / d) * 34;
    }
    stick.x = d < 7 ? 0 : clamp(dx / 26, -1, 1);
    stick.y = d < 7 ? 0 : clamp(-dy / 26, -1, 1);
  });
  ["pointerup", "pointercancel"].forEach((type) => window.addEventListener(type, (e) => {
    if (!active) return;
    if (stick && stick.id === e.pointerId) stick = null;
    if (pad && pad.id === e.pointerId) {
      pad = null;
      paintPad(0, 0);
    }
  }, true));
  window.addEventListener("blur", () => { if (active) releaseAll(); });
  document.addEventListener("visibilitychange", () => {
    if (!active || !document.hidden) return;
    releaseAll();
    if (["fly", "count", "race"].includes(phase) && !overlay) askQuit(); // telefono bloccato a metà gara: pausa
  });

  // ----------------------------------------
  // 5. LA PISTA IN PROSPETTIVA
  // ----------------------------------------
  // Dal mondo (metri) allo schermo. s = quanti pixel vale un metro a quella distanza
  function P(x, y, z) {
    const s = FOCAL / Math.max(1.5, y - cam.y);
    // map.tilt = pendenza solo per gli occhi: quello che è lontano scende (la discesa sul Grappa)
    const slope = map && map.tilt ? map.tilt * (y - cam.y - 8) : 0;
    return [W / 2 + (x - cam.x) * s, hor + (cam.z - drop - z + slope) * s, s];
  }

  function poly(points, fill) {
    c.fillStyle = fill;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.fill();
  }

  function line(a, b, color, w) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  const near = () => cam.y + 3.4;
  const floorNear = () => cam.y + 2.2;

  // Un blocco di pavimento, anche storto o in salita: faccia sopra, davanti e il fianco che si vede.
  // f = { y0, y1, a0, a1 (bordi vicini), b0, b1 (bordi lontani), z0, z1 }
  function block(f, depth, top, front, side) {
    const ya = Math.max(f.y0, floorNear());
    if (f.y1 <= ya) return;
    const k = (ya - f.y0) / (f.y1 - f.y0);
    const l = f.a0 + (f.b0 - f.a0) * k;
    const r = f.a1 + (f.b1 - f.a1) * k;
    const z = f.z0 + (f.z1 - f.z0) * k;
    const nl = P(l, ya, z);
    const nr = P(r, ya, z);
    const fl = P(f.b0, f.y1, f.z1);
    const fr = P(f.b1, f.y1, f.z1);
    const lowN = z - depth(z);
    const lowF = f.z1 - depth(f.z1);
    if ((l + f.b0) / 2 > cam.x) poly([nl, fl, P(f.b0, f.y1, lowF), P(l, ya, lowN)], side);
    if ((r + f.b1) / 2 < cam.x) poly([nr, fr, P(f.b1, f.y1, lowF), P(r, ya, lowN)], side);
    if (f.y0 > floorNear()) poly([nl, nr, P(r, ya, lowN), P(l, ya, lowN)], front);
    poly([nl, nr, fr, fl], top);
  }

  const slab = (x0, x1, y0, y1, z, thick, top, front, side) =>
    block({ y0, y1, a0: x0, a1: x1, b0: x0, b1: x1, z0: z, z1: z }, () => thick, top, front, side);

  function ground(x, y, rx, color, z = 0) {
    const p = P(x, y, z);
    A.ellipse(c, p[0], p[1], rx * p[2], rx * p[2] * 0.34, color);
  }

  const FLOORS = {
    sand: ["#e9c58b", "#e0b577", "#a9713c", "#8a5a30"],
    stone: ["#d8cfbe", "#cbc1ae", "#8f8672", "#7a725f"],
    wood: ["#a9713c", "#9c6534", "#6b431f", "#5a371a"],
    ramp: ["#d9b380", "#c99f6c", "#8a5a30", "#76492a"]
  };

  function drawFloor(f) {
    const [even, odd, front, side] = (theme.floors && theme.floors[f.kind]) || FLOORS[f.kind] || FLOORS.sand;
    const alt = Math.floor(f.y0 / 3) % 2;
    // Le salite sono piene fino all'acqua, il resto è una lastra
    const solid = f.kind === "ramp" || f.z0 > 1;
    block(f, (z) => (solid ? z + 1 : f.kind === "wood" ? 0.4 : 0.9), alt ? odd : even, front, side);
    const ya = Math.max(f.y0, floorNear());
    if (f.y1 <= ya) return;
    const at = (y) => {
      const k = (y - f.y0) / (f.y1 - f.y0);
      return { l: f.a0 + (f.b0 - f.a0) * k, r: f.a1 + (f.b1 - f.a1) * k, z: f.z0 + (f.z1 - f.z0) * k };
    };
    const p = at(ya);
    const q = at(f.y1);
    line(P(p.l, ya, p.z), P(q.l, f.y1, q.z), INK, 1.4);
    line(P(p.r, ya, p.z), P(q.r, f.y1, q.z), INK, 1.4);
    line(P(p.l + 0.12, ya, p.z), P(q.l + 0.12, f.y1, q.z), "#fdf3d3", 1.2);
    line(P(p.r - 0.12, ya, p.z), P(q.r - 0.12, f.y1, q.z), "#fdf3d3", 1.2);
    if (theme.detail) theme.detail(f, at, ya);
    if (f.kind === "wood" || f.kind === "ramp") {
      const gap = f.kind === "ramp" ? 1.5 : 1;
      for (let y = Math.ceil(ya / gap) * gap; y < f.y1; y += gap) {
        const m = at(y);
        line(P(m.l, y, m.z), P(m.r, y, m.z), front, 1);
      }
    } else if (f.kind === "sand") {
      // sassolini, sempre negli stessi posti
      for (let i = 0; i < 6; i++) {
        const y = f.y0 + ((i * 1.73 + f.y0 * 0.37) % (f.y1 - f.y0));
        if (y < ya) continue;
        const m = at(y);
        ground(((i * 2.91 + f.y0 * 1.13) % (m.r - m.l - 1)) + m.l + 0.5, y, 0.12, "rgba(122, 82, 48, 0.45)", m.z);
      }
    }
  }

  // Frecce dipinte per terra, per capire dove si gira
  function drawArrowMark(a) {
    if (a.y < near() + 1) return;
    const pt = (along, across) => P(a.x + a.dx * along - a.dy * across, a.y + a.dy * along + a.dx * across, 0);
    poly([pt(1.2, 0), pt(0, 0.9), pt(0, 0.35), pt(-1.1, 0.35), pt(-1.1, -0.35), pt(0, -0.35), pt(0, -0.9)], "rgba(193, 18, 31, 0.8)");
  }

  function drawFence(x, y, horizontal = false) {
    if (y < near()) return;
    const a = P(x, y, 0);
    const b = P(x, y, 0.75);
    line(a, b, "#4a2f1c", Math.max(1, 0.2 * a[2]));
    if (!horizontal) line(P(x, y, 0.62), P(x, y + 2, 0.62), "#c1121f", Math.max(0.7, 0.09 * a[2]));
    A.ellipse(c, b[0], b[1], 0.13 * a[2], 0.13 * a[2], GOLD);
  }

  // Colonne che spuntano dall'acqua ai lati: danno il senso della velocità
  function drawColumn(x, y, i) {
    if (y < near()) return;
    const s = P(x, y, 0)[2];
    const base = P(x, y, -4);
    const top = P(x, y, 2.4);
    const w = 0.8 * s;
    c.fillStyle = "#b9ad99";
    c.fillRect(base[0] - w / 2, top[1], w, base[1] - top[1]);
    c.fillStyle = "#e9e1cf";
    c.fillRect(base[0] - w / 2, top[1], w * 0.38, base[1] - top[1]);
    c.fillStyle = "#f4eee0";
    c.fillRect(base[0] - w * 0.72, top[1] - 0.25 * s, w * 1.44, 0.3 * s);
    const f = P(x, y, 3.6);
    line(top, f, "#4a2f1c", Math.max(1, 0.1 * s));
    const wave = Math.sin(clock * 5 + i) * 0.14 * s;
    const side = x < cam.x ? 1 : -1;
    poly([f, [f[0] + side * 1.3 * s, f[1] + 0.25 * s + wave], [f[0], f[1] + 0.8 * s]], i % 2 ? "#c1121f" : "#ffd166");
  }

  function drawWaterAndCrocs() {
    const g = c.createLinearGradient(0, hor, 0, H);
    g.addColorStop(0, "#6fb6c9");
    g.addColorStop(0.3, "#2f87a8");
    g.addColorStop(1, "#0f4666");
    c.fillStyle = g;
    c.fillRect(-10, hor, W + 20, H - hor + 10);
    // Increspature
    const first = Math.floor((cam.y + 5) / 2.5);
    const column = Math.round(cam.x / 4.2);
    for (let i = first; i < first + 20; i++) {
      for (let k = column - 4; k <= column + 4; k++) {
        const x = k * 4.2 + ((i * 1.9) % 4) + Math.sin(clock * 1.4 + i + k) * 0.6;
        const a = P(x, i * 2.5, -3.4);
        if (a[1] > H + 6) continue;
        c.fillStyle = "rgba(210, 248, 255, 0.28)";
        c.fillRect(a[0], a[1], 1.1 * a[2], Math.max(1, 0.07 * a[2]));
      }
    }
    const t = race ? race.t : clock;
    for (const w of map.water) {
      for (let i = 0; i * 3.1 + 2 < w.y1 - w.y0; i++) {
        const y = w.y0 + 2 + i * 3.1;
        if (y < near() + 1 || y > cam.y + 45) continue;
        const speed = 0.6 + (i % 3) * 0.2;
        const x = w.x + Math.sin(t * speed + i * 2.1) * 4.4;
        const p = P(x, y, -3.2);
        A.drawSprite(c, i % 3 === 0 ? "crocOpen" : "crocShut", p[0], p[1] + 0.2 * p[2], (2.6 * p[2]) / 36, { flip: Math.cos(t * speed + i * 2.1) < 0 });
      }
    }
  }

  // ----------------------------------------
  // 6. PERSONAGGI E OSTACOLI
  // ----------------------------------------
  const sprites = {};

  // Il personaggio del gioco disegnato una volta sola, senza la sua ombra
  function heroImage(id, dir, frame) {
    const key = `${id}_${dir}_${frame}`;
    if (sprites[key]) return sprites[key];
    const buf = document.createElement("canvas");
    buf.width = 40 * 4;
    buf.height = 44 * 4;
    const g = buf.getContext("2d");
    g.scale(4, 4);
    const ellipseFn = g.ellipse;
    let skipped = false;
    g.ellipse = function (...args) {
      if (!skipped) {
        skipped = true;
        return;
      }
      ellipseFn.apply(this, args);
    };
    const prof = FRIENDS_DB[id] || NICK_PROFILE;
    drawCharacter(4, 8, dir, prof.shirtColor, prof.hairColor, frame > 0, frame === 2 ? 1 : 0, prof.hairStyle, id, frame > 0 ? 0.35 : 0, g);
    g.ellipse = ellipseFn;
    sprites[key] = TIENI(buf);
    return buf;
  }

  // La sagoma tutta bianca di un disegno: fa il contorno del tuo personaggio
  const outlines = new WeakMap();
  function outlineOf(img) {
    let buf = outlines.get(img);
    if (buf) return buf;
    buf = document.createElement("canvas");
    buf.width = img.width;
    buf.height = img.height;
    const g = buf.getContext("2d");
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fdfcf8";
    g.fillRect(0, 0, buf.width, buf.height);
    outlines.set(img, TIENI(buf));
    return buf;
  }

  // Il cartellino "TU": si disegna dopo tutto il resto, così non lo copre nessuno
  function drawYou() {
    const r = race.me;
    if (r.state === "out" || r.y < near() - 1 || (map.won && map.won.id === r.id)) return;   // lì arriva la corona
    if (map.intro !== undefined && map.intro < (map.blocks || map.boss ? 4.3 : 3.4)) return;   // prima si guarda la pista
    const top = P(r.x, r.y, (map.survive ? r.z : Math.max(0, r.z)) + 2.25);
    const label = phase === "race" ? "TU" : `TU SEI ${nameOf(r.id).toUpperCase()}`;
    const size = phase === "race" ? 9 : 11;
    c.save();
    c.font = `bold ${size}px monospace`;
    const w = c.measureText(label).width + 10;
    const x = clamp(top[0], w / 2 + 4, W - w / 2 - 4);
    const y = clamp(top[1] + Math.sin(clock * 6) * 1.5, 46, H - 20);
    poly([[x - 7, y - 8], [x + 7, y - 8], [x, y + 2]], INK);
    c.fillStyle = INK;
    A.roundRect(c, x - w / 2 - 1.5, y - size - 12.5, w + 3, size + 8, 5);
    c.fill();
    c.fillStyle = "#06d6a0";
    A.roundRect(c, x - w / 2, y - size - 11, w, size + 5, 4);
    c.fill();
    poly([[x - 4.5, y - 7], [x + 4.5, y - 7], [x, y - 0.5]], "#06d6a0");
    c.fillStyle = INK;
    c.textAlign = "center";
    c.fillText(label, x, y - 9);
    c.restore();
  }

  // ghost = ripassata leggera dopo tutto il resto: dove si vede già non cambia niente
  function drawRunner(r, ghost = false, above = false) {
    const mine = r === race.me;
    // Chi è quasi addosso alla telecamera coprirebbe lo schermo: sfuma e sparisce
    const solid = mine ? 1 : clamp((r.y - cam.y - 4.6) / 1.6, 0, 1);
    if (solid <= 0 || r.y < near() - 1) return;
    const p = P(r.x, r.y, map.survive ? r.z : Math.max(-6, r.z));
    const s = p[2];
    const k = (1.75 * s) / 28; // pixel dello schermo per pixel del disegno
    // Chi ti passa davanti diventa trasparente: il tuo personaggio si vede sempre
    let veil = 1;
    const you = race.me;
    if (!mine && r.y < you.y && r.y > you.y - 4) {
      const q = P(you.x, you.y, you.z);
      if (Math.abs(q[0] - p[0]) < 0.55 * (s + q[2])) veil = 0.35;
    }
    const under = map.support(r.x, r.y, race.t, r.z);
    if (!ghost && under && r.z >= under.z - 0.1) {
      ground(r.x, r.y, 0.42 * (1 - clamp((r.z - under.z) / 4, 0, 0.6)), "rgba(30, 15, 10, 0.35)", under.z);
      if (mine) {
        const q = P(r.x, r.y, under.z);
        c.beginPath();
        c.ellipse(q[0], q[1], 0.75 * s, 0.28 * s, 0, 0, TAU);
        c.fillStyle = "rgba(6, 214, 160, 0.4)";
        c.fill();
        c.strokeStyle = "#06d6a0";
        c.lineWidth = 2.5;
        c.stroke();
      }
    }
    const moving = Math.hypot(r.vx, r.vy) > 0.8 && !r.air && r.state === "run";
    const frame = moving ? 1 + (Math.floor(r.step) % 2) : r.air ? 2 : 0;
    const img = heroImage(r.id, r.state === "hit" ? "down" : r.face, frame);
    c.save();
    c.imageSmoothingEnabled = false;
    if (ghost) veil = 0.42;
    if (above) veil = Math.min(veil, 0.75);
    c.globalAlpha = solid * veil;
    if (r.immune > 0 && r.state !== "hit" && Math.floor(clock * 12) % 2) c.globalAlpha = 0.45 * solid * veil;
    c.translate(p[0], p[1]);
    const mid = 14 * k;
    let lying = false;
    if (r.state === "hit") {
      c.translate(0, -mid);
      c.rotate((0.85 - r.timer) * 13 * (r.vx < 0 ? -1 : 1));
      c.translate(0, mid);
    } else if (map.slide && r.state === "run") {
      if (!r.air && r.vy > 2) {
        for (let i = 0; i < (r.boost > 0 ? 6 : 3); i++) {
          const k = (clock * 3 + i * 0.37 + r.lane) % 1;
          A.ellipse(c, (i % 2 ? 1 : -1) * (6 + k * 9) * (s / 24) - r.vx * k * s * 0.05, 1 + k * 0.25 * s, (1.5 + k * 2.5) * (s / 24), (1.2 + k * 2) * (s / 24), `rgba(255, 255, 255, ${0.95 - k * 0.8})`);
        }
      }
      c.rotate(r.vx * 0.05);
      drawBelly(img, k, r.id, mine && !ghost);
      lying = true;
    } else if (r.state === "dive" || r.state === "slide") {
      const side = Math.abs(r.vx) > Math.abs(r.vy) ? Math.sign(r.vx) : 0;
      c.translate(0, -mid * 0.5);
      if (side) c.rotate(side * 1.35);
      else c.scale(1.08, 0.62);
      c.translate(0, mid * 0.5);
    } else if (r.state === "out") c.rotate(r.timer * 5);
    if (mine && !ghost && !lying) {
      const white = outlineOf(img);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        c.drawImage(white, -20 * k + dx * 1.3, -36 * k + dy * 1.3, 40 * k, 44 * k);
      }
    }
    if (!lying) c.drawImage(img, -20 * k, -36 * k, 40 * k, 44 * k);
    c.restore();
    if (ghost || (r.state === "out" && r.z <= -3) || solid < 1) return;
    const top = P(r.x, r.y, (map.survive ? r.z : Math.max(0, r.z)) + 2.25);
    if (!mine && s > 17 && finale < 0.3) {
      A.text(c, nameOf(r.id).toUpperCase(), top[0] + 0.8, top[1] + 0.8, 7.5, INK);
      A.text(c, nameOf(r.id).toUpperCase(), top[0], top[1], 7.5, "#fdf3d3");
    }
    if (above) A.pill(c, "▲ SOPRA", top[0], top[1] - 17, 7.5, "#fff4d6", "rgba(26, 11, 16, 0.85)", "#4cc9f0");
  }

  // Di pancia sulla neve, visto da dietro: suole in primo piano, schiena, braccia in avanti e la testa
  // del suo disegno (con capelli, cappelli e occhiali di ognuno). Misure in pixel del disegno, k = ingrandimento
  function drawBelly(img, k, id, mine) {
    const prof = getCharacterProfile(id) || FRIENDS_DB[id] || NICK_PROFILE;
    const shirt = prof.shirtColor || "#2b2d42";
    const pants = prof.pantsColor || "#2b2d42";
    const shoe = prof.shoeColor || "#f8f9fa";
    const skin = prof.skinColor || "#ffcdb2";
    const shape = (pts, color) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)));
      c.closePath();
      c.strokeStyle = mine ? "#ffffff" : INK;
      c.lineWidth = mine ? 3.4 : 2;
      c.lineJoin = "round";
      c.stroke();
      c.fillStyle = color;
      c.fill();
    };
    const parts = [];
    [-1, 1].forEach((d) => {
      // braccio teso in avanti, con la mano
      parts.push([[[d * 6, -14], [d * 15, -19], [d * 17, -15.5], [d * 8, -9]], shirt]);
      parts.push([[[d * 14.5, -20], [d * 18.5, -20.5], [d * 19.5, -16.5], [d * 16, -15]], skin]);
      parts.push([[[d * 1, -8], [d * 6.5, -8], [d * 7.5, -3], [d * 2, -3]], pants]);
      parts.push([[[d * 2, -3.5], [d * 8, -3.5], [d * 8, 0.5], [d * 2.5, 0.5]], shoe]);
    });
    parts.push([[[-6.5, -7], [6.5, -7], [8.5, -15], [-8.5, -15]], shirt]);
    parts.forEach(([pts, color]) => shape(pts, color));
    // la suola delle scarpe
    c.fillStyle = INK;
    [-7, 3].forEach((x) => c.fillRect(x * k, -1.3 * k, 4 * k, 1.2 * k));
    // la testa: le prime 21 righe del disegno
    const head = [0, 0, img.width, (img.height * 21) / 44];
    if (mine) {
      const white = outlineOf(img);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]]) {
        c.drawImage(white, ...head, -20 * k + dx * 1.3, -33 * k + dy * 1.3, 40 * k, 21 * k);
      }
    }
    c.drawImage(img, ...head, -20 * k, -33 * k, 40 * k, 21 * k);
  }

  function drawRaft(q) {
    const x = M.raftX(q, race.t);
    const [top, front, side] = theme.raft || ["#b98142", "#6b431f", "#5a371a"];
    slab(x - q.w / 2, x + q.w / 2, q.y0, q.y1, 0, 0.55, top, front, side);
    for (let y = q.y0 + 0.55; y < q.y1 - 0.2; y += 0.6) {
      if (y < near()) continue;
      line(P(x - q.w / 2, y, 0), P(x + q.w / 2, y, 0), "#7a4a22", 1);
    }
    // corde ai bordi
    if (q.y1 > near()) {
      line(P(x - q.w / 2 + 0.3, Math.max(q.y0, near()), 0), P(x - q.w / 2 + 0.3, q.y1, 0), "#fbe3b0", 1.3);
      line(P(x + q.w / 2 - 0.3, Math.max(q.y0, near()), 0), P(x + q.w / 2 - 0.3, q.y1, 0), "#fbe3b0", 1.3);
    }
  }

  // Lastre che crollano e botole dei sotterranei
  function drawTile(q) {
    const s = M.tileState(q, race.t);
    const jit = s.warn ? Math.sin(clock * 60 + q.row * 3 + q.col) * 0.05 : 0;
    const flash = Math.floor(clock * 8) % 2;
    const mx = (q.x0 + q.x1) / 2;
    const my = (q.y0 + q.y1) / 2;
    if (q.trap) {
      // il buco sotto la botola
      slab(q.x0, q.x1, q.y0, q.y1, -0.02, 0.8, "#1a0b10", "#3b2a1a", "#2a1a10");
      if (!s.down) {
        const [lid, lidF, lidS] = theme.trap || ["#a9713c", "#6b431f", "#5a371a"];
        slab(q.x0 + jit, q.x1 + jit, q.y0, q.y1, 0, 0.3, s.warn ? (flash ? "#d96a3c" : "#b97a44") : lid, lidF, lidS);
        if (q.y0 > near()) {
          [0.33, 0.66].forEach((k) => {
            const x = q.x0 + (q.x1 - q.x0) * k + jit;
            line(P(x, q.y0, 0), P(x, q.y1, 0), "#6b431f", 1);
          });
          const ring = P(mx + jit, my, 0);
          c.strokeStyle = "#3b3f4a";
          c.lineWidth = Math.max(1, 0.1 * ring[2]);
          c.beginPath();
          c.ellipse(ring[0], ring[1], 0.3 * ring[2], 0.12 * ring[2], 0, 0, TAU);
          c.stroke();
        }
      } else if (q.y0 > near()) {
        // i due sportelli ribaltati
        const open = clamp(s.k * 6, 0, 1) * (1 - clamp((s.k - 0.85) * 6.6, 0, 1));
        line(P(q.x0, q.y0, 0), P(q.x0, q.y0, open * 0.9), "#6b431f", Math.max(1, 0.18 * P(q.x0, q.y0, 0)[2]));
        line(P(q.x1, q.y0, 0), P(q.x1, q.y0, open * 0.9), "#6b431f", Math.max(1, 0.18 * P(q.x1, q.y0, 0)[2]));
      }
      return;
    }
    if (!s.down) {
      const [ta, tb, tf, ts] = theme.tile || ["#e4dccb", "#d3c9b4", "#8f8672", "#7a725f"];
      slab(q.x0 + jit, q.x1 + jit, q.y0, q.y1, 0, 0.5, s.warn ? (flash ? "#ef8a5a" : "#e6a46c") : (q.row + q.col) % 2 ? ta : tb, tf, ts);
      if (s.warn && q.y0 > near()) {
        line(P(mx - 0.7, q.y0 + 0.4, 0), P(mx + 0.1, q.y0 + 1.5, 0), "#5b3220", 1.2);
        line(P(mx + 0.1, q.y0 + 1.5, 0), P(mx - 0.2, q.y0 + 2.4, 0), "#5b3220", 1.2);
      }
    } else {
      const [ta, tb, tf, ts] = theme.tile || ["#e4dccb", "#d3c9b4", "#8f8672", "#7a725f"];
      const color = (q.row + q.col) % 2 ? ta : tb;
      // dove stava resta il segno: tornerà lì
      if (q.y0 > near()) {
        const edge = [P(q.x0 + 0.1, q.y0 + 0.1, 0), P(q.x1 - 0.1, q.y0 + 0.1, 0), P(q.x1 - 0.1, q.y1 - 0.1, 0), P(q.x0 + 0.1, q.y1 - 0.1, 0)];
        c.save();
        c.setLineDash([4, 3]);
        edge.forEach((p, i) => line(p, edge[(i + 1) % 4], "rgba(253, 243, 211, 0.75)", 1.2));
        c.restore();
      }
      c.save();
      if (s.k < 0.6) {
        // cade a pezzi
        c.globalAlpha = 1 - s.k / 0.6;
        const z = -s.k * s.k * 12;
        const gap = s.k * 0.7;
        slab(q.x0 - gap * 0.3, mx - gap, q.y0, q.y1, z, 0.5, color, tf, ts);
        slab(mx + gap, q.x1 + gap * 0.3, q.y0, q.y1, z - s.k, 0.5, color, tf, ts);
      } else if (s.k > 0.84) {
        // risale
        const up = (s.k - 0.84) / 0.16;
        c.globalAlpha = 0.25 + up * 0.55;
        slab(q.x0, q.x1, q.y0, q.y1, -(1 - up) * 2.6, 0.5, color, tf, ts);
      }
      c.restore();
    }
  }

  // Il leone che salta fuori dalla botola
  function drawBeast(q) {
    const s = M.tileState(q, race.t);
    if (!s.down || s.k > 0.75) return;
    if (theme.beast) {
      theme.beast(q, s);
      return;
    }
    const y = (q.y0 + q.y1) / 2;
    if (y < near()) return;
    const up = Math.sin(clamp(s.k / 0.75, 0, 1) * Math.PI);
    const x = (q.x0 + q.x1) / 2;
    const p = P(x, y, -1.3 + up * 1.7);
    const floor = P(x, y, 0)[1];
    c.save();
    c.beginPath();
    c.rect(-50, -50, W + 100, floor + 50);
    c.clip();
    A.drawSprite(c, "roar", p[0], p[1], (2.6 * p[2]) / 30, { frame: 0, flip: q.col > 1 });
    c.restore();
  }

  function drawLift(l) {
    const z = M.liftZ(l, race.t);
    // funi che salgono fino all'argano
    if (l.y1 > near()) [l.x0 + 0.25, l.x1 - 0.25].forEach((x) => line(P(x, l.y1, z), P(x, l.y1, z + 4.5), "#8a6238", Math.max(0.8, 0.09 * P(x, l.y1, z)[2])));
    slab(l.x0, l.x1, l.y0, l.y1, z, 0.55, "#c08a4a", "#6b431f", "#5a371a");
    if (l.y0 <= near()) return;
    for (let y = l.y0 + 0.8; y < l.y1; y += 0.8) line(P(l.x0, y, z), P(l.x1, y, z), "#8a5a30", 1);
    line(P(l.x0 + 0.15, l.y0, z), P(l.x1 - 0.15, l.y0, z), "#59616b", Math.max(1, 0.18 * P(l.x0, l.y0, z)[2]));
    line(P((l.x0 + l.x1) / 2, l.y0, z - 0.55), P((l.x0 + l.x1) / 2, l.y0, -4), "#3b2a1a", Math.max(1, 0.35 * P(l.x0, l.y0, 0)[2]));
  }

  function armPoint(a, d, z) {
    const ang = a.om * race.t + a.ph;
    return { x: a.cx + Math.cos(ang) * d, y: a.cy + Math.sin(ang) * d, z };
  }

  function addArm(a, add) {
    if (theme.arm) {
      theme.arm(a, add, a.om * race.t + a.ph);
      return;
    }
    // Trave da arena: tronco con fasce di ferro e spuntoni, mazza chiodata in punta
    const from = a.double ? -a.len : 0.3;
    const parts = a.double ? 8 : 5;
    const midY = (i) => armPoint(a, from + ((a.len - from) * (i + 0.5)) / parts, 0.36).y;
    for (let i = 0; i < parts; i++) {
      const p0 = armPoint(a, from + ((a.len - from) * i) / parts, 0.36);
      const p1 = armPoint(a, from + ((a.len - from) * (i + 1)) / parts, 0.36);
      const mid = (p0.y + p1.y) / 2;
      // l'ombra va sotto a tutta la trave, quindi si disegna prima
      add(mid + 1.2, () => {
        if (Math.min(p0.y, p1.y) < near()) return;
        const g0 = P(p0.x, p0.y, 0);
        line(g0, P(p1.x, p1.y, 0), "rgba(60, 30, 10, 0.25)", 0.3 * g0[2]);
      });
      add(mid, () => {
        if (Math.min(p0.y, p1.y) < near()) return;
        const q0 = P(p0.x, p0.y, p0.z);
        const q1 = P(p1.x, p1.y, p1.z);
        const k = q0[2];
        c.lineCap = "round";
        line(q0, q1, INK, 0.52 * k);
        line(q0, q1, "#7a4a26", 0.39 * k);
        line([q0[0], q0[1] - 0.09 * k], [q1[0], q1[1] - 0.09 * q1[2]], "#b9804a", 0.12 * k);
        c.lineCap = "butt";
      });
      // La fascia di ferro con lo spuntone sta sulla giuntura e si disegna dopo tutti e due
      // i pezzi che unisce: se no, girando, il pezzo davanti la copriva a metà
      const joint = from + ((a.len - from) * (i + 1)) / parts;
      if (i === parts - 1 || Math.abs(joint) < 0.6) continue;
      add(Math.min(mid, midY(i + 1)) - 0.01, () => {
        if (Math.min(p0.y, p1.y) < near()) return;
        const q0 = P(p0.x, p0.y, p0.z);
        const q1 = P(p1.x, p1.y, p1.z);
        const k = q1[2];
        const d = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
        const nx = (-(q1[1] - q0[1]) / d) * 0.25 * k;
        const ny = ((q1[0] - q0[0]) / d) * 0.25 * k;
        c.lineCap = "round";
        line([q1[0] - nx, q1[1] - ny], [q1[0] + nx, q1[1] + ny], INK, 0.22 * k);
        line([q1[0] - nx * 0.85, q1[1] - ny * 0.85], [q1[0] + nx * 0.85, q1[1] + ny * 0.85], "#6d7686", 0.13 * k);
        c.lineCap = "butt";
        spike([q1[0] - 0.11 * k, q1[1] - 0.2 * k], [q1[0], q1[1] - 0.58 * k], [q1[0] + 0.11 * k, q1[1] - 0.2 * k]);
      });
    }
    (a.double ? [-a.len, a.len] : [a.len]).forEach((d) => {
      const e = armPoint(a, d, 0.4);
      // la mazza va sempre sopra la punta della trave, anche quando gira verso il fondo
      add(Math.min(e.y, midY(d < 0 ? 0 : parts - 1)) - 0.02, () => {
        if (e.y < near()) return;
        const q = P(e.x, e.y, e.z);
        const k = q[2];
        const at = (g, r) => [q[0] + Math.cos(g) * r * k, q[1] + Math.sin(g) * r * 0.95 * k];
        for (let i = 0; i < 8; i++) {
          const g = (i * TAU) / 8 + race.t * 6;
          spike(at(g - 0.3, 0.38), at(g, 0.74), at(g + 0.3, 0.38));
        }
        A.ellipse(c, q[0], q[1], 0.49 * k, 0.47 * k, INK);
        A.ellipse(c, q[0], q[1], 0.43 * k, 0.41 * k, "#454c5a");
        A.ellipse(c, q[0] - 0.07 * k, q[1] - 0.07 * k, 0.29 * k, 0.28 * k, "#697284");
        A.ellipse(c, q[0] - 0.15 * k, q[1] - 0.15 * k, 0.09 * k, 0.09 * k, "#eef2f7");
      });
    });
    // il perno: un mozzicone di colonna di marmo con il cappello d'oro
    add(a.cy, () => {
      if (a.cy < near()) return;
      const lo = P(a.cx, a.cy, 0);
      const hi = P(a.cx, a.cy, 1);
      const k = lo[2];
      const x = lo[0];
      const h = lo[1] - hi[1];
      A.ellipse(c, x, lo[1], 0.58 * k, 0.2 * k, INK);
      A.ellipse(c, x, lo[1] - 0.04 * k, 0.51 * k, 0.16 * k, "#c9bea5");
      c.fillStyle = INK;
      c.fillRect(x - 0.38 * k, hi[1], 0.76 * k, h - 0.04 * k);
      c.fillStyle = "#efe8d6";
      c.fillRect(x - 0.33 * k, hi[1], 0.66 * k, h - 0.08 * k);
      c.fillStyle = "#c3b8a0";
      c.fillRect(x + 0.13 * k, hi[1], 0.2 * k, h - 0.08 * k);
      [-0.19, -0.03].forEach((dx) => {
        c.fillStyle = "#d6ccb4";
        c.fillRect(x + dx * k, hi[1] + 0.16 * k, Math.max(1, 0.05 * k), h - 0.3 * k);
      });
      c.fillStyle = INK;
      c.fillRect(x - 0.44 * k, hi[1] - 0.02 * k, 0.88 * k, 0.22 * k);
      c.fillStyle = GOLD;
      c.fillRect(x - 0.4 * k, hi[1] + 0.01 * k, 0.8 * k, 0.15 * k);
      A.ellipse(c, x, hi[1], 0.44 * k, 0.17 * k, INK);
      A.ellipse(c, x, hi[1] - 0.02 * k, 0.38 * k, 0.13 * k, "#ffe08a");
      A.ellipse(c, x, hi[1] - 0.12 * k, 0.14 * k, 0.13 * k, INK);
      A.ellipse(c, x, hi[1] - 0.13 * k, 0.1 * k, 0.09 * k, "#c1121f");
    });
  }

  // Spuntone di ferro con il bordo scuro
  function spike(a, tip, b) {
    poly([a, tip, b], "#e3e8ee");
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(tip[0], tip[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  // Muro con il buco da cui esce l'ariete
  function addRam(a, add) {
    const s = M.ramState(a, race.t);
    const jit = s.warn ? Math.sin(clock * 55) * 0.08 : 0;
    add(a.wall - 0.55, () => {
      const y = a.wall - 0.6;
      if (y < near()) return;
      see(y, () => {
        const [wt, wf, ws] = theme.ramWall || ["#d8cfbe", "#a99d86", "#8f8672"];
        slab(a.x - 1.4, a.x + 1.4, y, y + 0.8, 2.2, 3.2, wt, wf, ws);
        const hole = P(a.x, y, 0.75);
        A.ellipse(c, hole[0], hole[1], 0.85 * hole[2], 0.8 * hole[2], s.warn && Math.floor(clock * 10) % 2 ? "#c1121f" : "#1a0b10");
      });
    });
    const tip = a.wall + 0.2 - a.reach * s.ext;
    const parts = 5;
    for (let i = 0; i < parts; i++) {
      const y0 = tip + ((a.wall + 0.3 - tip) * i) / parts;
      const y1 = tip + ((a.wall + 0.3 - tip) * (i + 1)) / parts;
      add((y0 + y1) / 2, () => {
        if (y0 < near()) return;
        const p = P(a.x + jit, y0, 0.75);
        const q = P(a.x + jit, y1, 0.75);
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const nx = d > 0.01 ? -(q[1] - p[1]) / d : 1;
        const ny = d > 0.01 ? (q[0] - p[0]) / d : 0;
        const rp = 0.44 * p[2];
        const rq = 0.44 * q[2];
        const side = (pt, r, k) => [pt[0] + nx * r * k, pt[1] + ny * r * k];
        const [ba, bb] = theme.ramBody || ["#7a4a26", "#a9692f"];
        if (i === parts - 1) A.ellipse(c, q[0], q[1], rq, rq, ba);
        poly([side(p, rp, 1), side(q, rq, 1), side(q, rq, -1), side(p, rp, -1)], ba);
        // la luce prende il lato che guarda in su
        const up = ny < 0 ? 1 : -1;
        poly([side(p, rp, 0.7 * up), side(q, rq, 0.7 * up), side(q, rq, 0.2 * up), side(p, rp, 0.2 * up)], bb);
        line(side(p, rp, 1), side(q, rq, 1), INK, 1.5);
        line(side(p, rp, -1), side(q, rq, -1), INK, 1.5);
        line(side(p, rp, 1.08), side(p, rp, -1.08), "#3b3f4a", Math.max(1, 0.13 * p[2]));
      });
    }
    add(tip - 0.05, () => {
      if (tip < near()) return;
      const p = P(a.x + jit, tip, 0.75);
      const r = 0.72 * p[2];
      if (theme.ramHead) {
        theme.ramHead(p, r);
        return;
      }
      ramFace(p, r);
    });
  }

  // Testa di montone in bronzo, vista di fronte: corna arrotolate, occhi cattivi e muso
  function ramFace(p, r) {
    const X = (v) => p[0] + v * r;
    const Y = (v) => p[1] + v * r;
    A.ellipse(c, p[0], p[1], 0.86 * r + 1.5, 0.86 * r + 1.5, INK);
    A.ellipse(c, p[0], p[1], 0.86 * r, 0.86 * r, "#59616b");
    c.beginPath();
    c.moveTo(X(-0.6), Y(-0.6));
    c.quadraticCurveTo(X(0), Y(-0.95), X(0.6), Y(-0.6));
    c.lineTo(X(0.4), Y(0.45));
    c.quadraticCurveTo(X(0.36), Y(0.98), X(0), Y(0.98));
    c.quadraticCurveTo(X(-0.36), Y(0.98), X(-0.4), Y(0.45));
    c.closePath();
    c.fillStyle = "#c07a2c";
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.stroke();
    poly([[X(-0.3), Y(-0.66)], [X(0.3), Y(-0.66)], [X(0.14), Y(0.45)], [X(-0.14), Y(0.45)]], "#e3a447");
    c.lineCap = "round";
    [-1, 1].forEach((side) => {
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const g = -2.3 + t * 5.1;
        const rad = 0.64 - 0.42 * t;
        pts.push([X(side * (0.68 + Math.cos(g) * rad)), Y(-0.1 + Math.sin(g) * rad)]);
      }
      const wide = (i) => Math.max(1, r * (0.36 - 0.25 * (i / 14)));
      for (let i = 0; i < 14; i++) line(pts[i], pts[i + 1], INK, wide(i) + 2.5);
      for (let i = 0; i < 14; i++) line(pts[i], pts[i + 1], i % 3 === 2 ? "#c9b07a" : "#f3e6c2", wide(i));
    });
    c.lineCap = "butt";
    [-1, 1].forEach((side) => {
      line([X(side * 0.46), Y(-0.36)], [X(side * 0.1), Y(-0.14)], INK, Math.max(1, 0.13 * r));
      A.ellipse(c, X(side * 0.27), Y(-0.08), 0.11 * r, 0.09 * r, "#2a0d10");
      A.ellipse(c, X(side * 0.26), Y(-0.08), 0.05 * r, 0.05 * r, "#ff4d3d");
      A.ellipse(c, X(side * 0.14), Y(0.66), 0.08 * r, 0.11 * r, "#3a1c0c");
    });
    line([X(-0.18), Y(0.84)], [X(0.18), Y(0.84)], "#3a1c0c", Math.max(1, 0.07 * r));
  }

  function drawSpikes(q) {
    const s = M.spikeState(q, race.t);
    if (theme.spikes) {
      theme.spikes(q, s);
      return;
    }
    for (let row = 1; row >= 0; row--) {
      const y = q.y0 + 0.4 + row * 1.25;
      if (y < near()) continue;
      for (let i = 0; i < 4; i++) {
        const x = q.x0 + 0.32 + (i * (q.x1 - q.x0 - 0.64)) / 3;
        const p = P(x, y, 0);
        A.ellipse(c, p[0], p[1], 0.2 * p[2], 0.08 * p[2], s.warn && Math.floor(clock * 9) % 2 ? "#c1121f" : "#3b2a1a");
        const h = s.up ? 1 : s.warn ? 0.18 : 0;
        if (!h) continue;
        poly([[p[0] - 0.17 * p[2], p[1]], P(x, y, h), [p[0] + 0.17 * p[2], p[1]]], "#cfd6de");
        line(p, P(x, y, h), "#59616b", 1);
      }
    }
  }

  // Massi della catapulta: prima l'ombra che cresce, poi il colpo
  function addBoulder(q, add) {
    const b = M.boulderAt(q, race.t);
    const k = clamp(1 - b.left / q.period, 0, 1);
    add(b.y + 1.2, () => {
      if (b.y < near()) return;
      ground(b.x, b.y, 0.35 + k * 1, `rgba(30, 10, 10, ${0.15 + k * 0.3})`);
      const p = P(b.x, b.y, 0);
      c.strokeStyle = `rgba(193, 18, 31, ${0.35 + k * 0.6})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(p[0], p[1], 1.35 * p[2], 1.35 * p[2] * 0.34, 0, 0, TAU);
      c.stroke();
    });
    const rock = (x, y, z) => {
      if (theme.rock) {
        theme.rock(x, y, z);
        return;
      }
      const p = P(x, y, z);
      A.ellipse(c, p[0], p[1], 0.85 * p[2], 0.8 * p[2], INK);
      A.ellipse(c, p[0], p[1], 0.74 * p[2], 0.69 * p[2], "#7b7268");
      A.ellipse(c, p[0] - 0.22 * p[2], p[1] - 0.22 * p[2], 0.26 * p[2], 0.2 * p[2], "#a89d8f");
    };
    if (b.left < 0.45) add(b.y - 0.1, () => { if (b.y >= near()) rock(b.x, b.y, 0.6 + (b.left / 0.45) * 13); });
    const hit = M.boulderHit(q, race.t);
    if (hit) add(hit.y - 0.1, () => {
      if (hit.y < near()) return;
      rock(hit.x, hit.y, 0.35);
      const p = P(hit.x, hit.y, 0.3);
      if (theme.blast) theme.blast(p);
      else A.drawDust(c, p[0], p[1], 1.6 * p[2], 0.35, q.seed);
    });
  }

  // Quello che sta tra la telecamera e il tuo corridore si fa trasparente,
  // poco alla volta: un cambio di colpo sembra un pezzo che sparisce
  const see = (y, work) => {
    const past = race.me.y - y - 0.2;
    if (past <= 0) return work();
    c.save();
    c.globalAlpha *= Math.max(0.28, 1 - past * 0.45);
    work();
    c.restore();
  };

  function drawDoorRow(row) {
    if (row.y < near()) return;
    const s = P(0, row.y, 0)[2];
    row.list.forEach((d) => {
      const tl = P(d.x0 + 0.12, row.y, 2.5);
      const br = P(d.x1 - 0.12, row.y, 0);
      const w = br[0] - tl[0];
      const h = br[1] - tl[1];
      if (!d.broken) {
        c.fillStyle = INK;
        c.fillRect(tl[0] - 1, tl[1] - 1, w + 2, h + 1);
        c.fillStyle = "#a9692f";
        c.fillRect(tl[0], tl[1], w, h);
        c.fillStyle = "#8a5a30";
        for (let i = 1; i < 4; i++) c.fillRect(tl[0] + (w * i) / 4, tl[1], Math.max(1, w * 0.03), h);
        c.fillStyle = "#59616b";
        c.fillRect(tl[0], tl[1] + h * 0.18, w, h * 0.09);
        c.fillRect(tl[0], tl[1] + h * 0.72, w, h * 0.09);
        A.ellipse(c, tl[0] + w * 0.78, tl[1] + h * 0.48, w * 0.06, w * 0.06, GOLD);
      } else {
        // schegge per terra
        [0.15, 0.4, 0.7, 0.9].forEach((k, i) => {
          line([tl[0] + w * k, br[1] - 1], [tl[0] + w * k + (i % 2 ? 6 : -6) * (s / 30), br[1] - h * 0.12], "#a9692f", Math.max(1, s * 0.1));
        });
      }
    });
    const x0 = row.list[0].x0;
    for (let i = 0; i <= 4; i++) {
      const x = x0 + i * 2.5;
      line(P(x, row.y, 0), P(x, row.y, 2.9), INK, 0.42 * s);
      line(P(x, row.y, 0), P(x, row.y, 2.9), "#d8cfbe", 0.3 * s);
    }
    line(P(x0, row.y, 2.75), P(x0 + 10, row.y, 2.75), "#cbc1ae", 0.45 * s);
  }

  function drawLion(l, x, i) {
    if (l.y < near()) return;
    if (theme.lion) {
      theme.lion(l, x, i);
      return;
    }
    const p = P(x, l.y, 0);
    ground(x, l.y, 1.1, "rgba(30, 15, 10, 0.3)");
    const close = race.me.y > l.y - 9 && race.me.y < l.y + 2;
    A.drawSprite(c, close ? "roar" : "lion", p[0], p[1], (2.7 * p[2]) / 30, { frame: Math.floor(race.t * 9 + i), flip: l.dir < 0 });
  }

  // Ai lati della corsia dei leoni ci sono i cancelli da cui escono
  function drawDen(x, y) {
    if (y < near()) return;
    const p = P(x, y, 0);
    const s = p[2];
    const w = 2 * s;
    const h = 2 * s;
    c.fillStyle = "#cbc1ae";
    c.beginPath();
    c.arc(p[0], p[1] - h * 0.55, w / 2 + 0.25 * s, Math.PI, 0);
    c.lineTo(p[0] + w / 2 + 0.25 * s, p[1]);
    c.lineTo(p[0] - w / 2 - 0.25 * s, p[1]);
    c.fill();
    c.fillStyle = "#1a0b10";
    c.beginPath();
    c.arc(p[0], p[1] - h * 0.55, w / 2, Math.PI, 0);
    c.lineTo(p[0] + w / 2, p[1]);
    c.lineTo(p[0] - w / 2, p[1]);
    c.fill();
    for (let i = -2; i <= 2; i++) line([p[0] + i * w * 0.18, p[1] - h * 0.95], [p[0] + i * w * 0.18, p[1]], "#59616b", Math.max(0.6, 0.07 * s));
  }

  // Biga lanciata di traverso: cavallo davanti, carro e auriga dietro
  function drawChariot(lane, x) {
    if (lane.y < near()) return;
    if (theme.chariot) {
      theme.chariot(lane, x);
      return;
    }
    const dir = Math.sign(lane.speed);
    const s = P(x, lane.y, 0)[2];
    const run = race.t * 13 + lane.offset;
    ground(x + dir * 0.35, lane.y, 1.8, "rgba(30, 15, 10, 0.3)");
    const dust = P(x - dir * 1.75, lane.y, 0.25);
    A.drawDust(c, dust[0], dust[1], 0.85 * s, (race.t * 3 + lane.offset) % 1, 4);
    const base = P(x, lane.y, 0);
    // da qui si disegna in metri: x in avanti (verso dove corre), y in su
    c.save();
    c.translate(base[0], base[1]);
    c.scale(dir * s, -s);
    c.lineJoin = "round";
    c.lineCap = "round";
    // due cavalli: quello dietro è bianco, quello davanti baio
    horse(0.34, 0.13, run + 1.9, ["#d9d4c7", "#b9b2a2", "#8f8776"]);
    horse(0, 0, run, ["#8a4f2a", "#6b3a1f", "#241610"]);
    // timone e redini
    stroke([[-0.35, 0.78], [0.75, 0.95]], INK, 0.13);
    stroke([[-0.35, 0.78], [0.75, 0.95]], "#8a5a30", 0.07);
    c.strokeStyle = "#3b2414";
    c.lineWidth = 0.035;
    c.beginPath();
    c.moveTo(-0.45, 1.6);
    c.quadraticCurveTo(0.6, 1.2, 1.83, 1.78);
    c.stroke();
    charioteer(run);
    // il carro: sponda curva, alta davanti
    const car = () => {
      c.beginPath();
      c.moveTo(-1.38, 0.52);
      c.lineTo(-1.4, 1.0);
      c.bezierCurveTo(-0.95, 0.98, -0.75, 1.5, -0.32, 1.55);
      c.bezierCurveTo(-0.08, 1.57, -0.1, 0.95, -0.2, 0.52);
      c.closePath();
    };
    car();
    const paint = c.createLinearGradient(0, 1.55, 0, 0.5);
    paint.addColorStop(0, "#e0354a");
    paint.addColorStop(1, "#7d1526");
    c.fillStyle = paint;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.07;
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(-1.36, 1.0);
    c.bezierCurveTo(-0.95, 0.98, -0.75, 1.5, -0.32, 1.53);
    c.bezierCurveTo(-0.16, 1.54, -0.14, 1.2, -0.18, 0.95);
    c.stroke();
    stroke([[-1.34, 0.6], [-0.24, 0.6]], GOLD, 0.06);
    disc(-0.42, 1.08, 0.17, GOLD);
    disc(-0.42, 1.08, 0.11, "#a81e32");
    disc(-0.42, 1.08, 0.045, "#ffe08a");
    // la ruota a sei raggi
    const wx = -0.88;
    const wz = 0.52;
    disc(wx, wz, 0.55, INK);
    disc(wx, wz, 0.49, "#b98528");
    disc(wx, wz, 0.38, "#3a2a1c");
    for (let i = 0; i < 6; i++) {
      const g = -race.t * 11 + (i * Math.PI) / 3;
      stroke([[wx, wz], [wx + Math.cos(g) * 0.41, wz + Math.sin(g) * 0.41]], "#e6b54a", 0.075);
    }
    c.strokeStyle = "rgba(255, 232, 160, 0.85)";
    c.lineWidth = 0.035;
    c.beginPath();
    c.arc(wx, wz, 0.45, 0.9, 2.5);
    c.stroke();
    disc(wx, wz, 0.14, INK);
    disc(wx, wz, 0.1, GOLD);
    disc(wx - 0.02, wz + 0.02, 0.035, "#fff3c4");
    c.restore();

    // ---- pezzi ----
    function stroke(points, color, w) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      points.forEach(([px, pz], i) => (i ? c.lineTo(px, pz) : c.moveTo(px, pz)));
      c.stroke();
    }
    function disc(px, pz, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(px, pz, r, 0, TAU);
      c.fill();
    }
    // una zampa al galoppo: coscia, stinco e zoccolo
    function leg(hx, hz, phase, front, color) {
      const a = Math.sin(phase) * 0.75 + (front ? 0.12 : -0.08);
      const fold = Math.max(0, Math.cos(phase)) * 1.25;
      const b = front ? a - fold : a * 0.35 - 0.3 + fold * 0.7;
      const len = hz - 0.07;
      const knee = [hx + Math.sin(a) * len * 0.5, hz - Math.cos(a) * len * 0.5];
      const foot = [knee[0] + Math.sin(b) * len * 0.52, knee[1] - Math.cos(b) * len * 0.52];
      stroke([[hx, hz], knee], INK, 0.27);
      stroke([knee, foot], INK, 0.17);
      stroke([[hx, hz], knee], color, 0.19);
      stroke([knee, foot], color, 0.1);
      stroke([[foot[0] - 0.02, foot[1]], [foot[0] + 0.09, foot[1]]], "#1b1420", 0.12);
    }
    function horse(ox, oz, phase, [coat, shadow, hair]) {
      c.save();
      c.translate(ox, oz + Math.abs(Math.sin(phase)) * 0.08);
      const sway = Math.sin(phase * 1.3) * 0.1;
      // zampe dall'altra parte, poi la coda
      leg(0.52, 0.98, phase + 3.6, false, shadow);
      leg(1.38, 0.98, phase + 2.2, true, shadow);
      const tail = () => {
        c.beginPath();
        c.moveTo(0.38, 1.3);
        c.bezierCurveTo(0, 1.55 + sway, -0.15, 1.05, -0.38, 0.95 + sway);
        c.bezierCurveTo(-0.05, 0.78, 0.12, 1.05, 0.36, 1.05);
        c.closePath();
      };
      tail();
      c.fillStyle = hair;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.06;
      c.stroke();
      // corpo, collo e testa in un pezzo solo
      c.beginPath();
      c.moveTo(0.35, 1.24);
      c.bezierCurveTo(0.45, 1.5, 0.78, 1.42, 1.02, 1.36);   // groppa e schiena
      c.bezierCurveTo(1.22, 1.34, 1.34, 1.8, 1.62, 2.02);   // collo
      c.lineTo(1.72, 2.08);
      c.bezierCurveTo(1.9, 2.04, 2.02, 1.86, 2.18, 1.66);   // fronte e naso
      c.bezierCurveTo(2.2, 1.52, 2.06, 1.48, 1.96, 1.56);   // muso
      c.quadraticCurveTo(1.82, 1.66, 1.74, 1.66);
      c.bezierCurveTo(1.66, 1.42, 1.68, 1.16, 1.5, 0.94);   // gola e petto
      c.bezierCurveTo(1.3, 0.74, 0.86, 0.86, 0.66, 0.78);   // pancia
      c.bezierCurveTo(0.4, 0.72, 0.26, 1.02, 0.35, 1.24);
      c.closePath();
      c.fillStyle = coat;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.07;
      c.stroke();
      // ombre sotto la pancia e sulla coscia
      stroke([[0.72, 0.87], [1.02, 0.86], [1.36, 0.93]], shadow, 0.11);
      c.strokeStyle = shadow;
      c.lineWidth = 0.06;
      c.beginPath();
      c.arc(0.66, 1.08, 0.24, -0.9, 1.1);
      c.stroke();
      // orecchie, occhio, narice
      c.fillStyle = coat;
      c.beginPath();
      c.moveTo(1.6, 2.02);
      c.lineTo(1.64, 2.27);
      c.lineTo(1.75, 2.07);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.05;
      c.stroke();
      disc(1.84, 1.87, 0.055, "#fdfcf8");
      disc(1.855, 1.865, 0.035, INK);
      disc(2.1, 1.6, 0.035, INK);
      // criniera al vento
      c.fillStyle = hair;
      c.beginPath();
      c.moveTo(1.7, 2.12);
      [[1.36, 2.08], [1.45, 1.94], [1.14, 1.82], [1.33, 1.74], [0.98, 1.56], [1.22, 1.52], [1.02, 1.36], [1.26, 1.45], [1.45, 1.78]].forEach(([px, pz], i) => c.lineTo(px + (i % 2 ? 0 : sway * 0.5), pz));
      c.closePath();
      c.fill();
      // finimenti rossi e oro, e il pennacchio
      stroke([[1.22, 1.38], [1.45, 1.18], [1.6, 1.12]], "#a81e32", 0.11);
      disc(1.55, 1.12, 0.07, GOLD);
      stroke([[1.78, 2.02], [1.86, 1.72], [2.02, 1.52]], "#a81e32", 0.055);
      stroke([[1.86, 1.72], [1.73, 1.68]], "#a81e32", 0.055);
      disc(1.86, 1.72, 0.045, GOLD);
      stroke([[1.72, 2.1], [1.66, 2.34]], "#c1121f", 0.13);
      disc(1.65, 2.37, 0.09, "#e0354a");
      // zampe davanti a tutto
      leg(0.62, 1.0, phase + 4.4, false, coat);
      leg(1.45, 1.0, phase + 1.3, true, coat);
      c.restore();
    }
    function charioteer(phase) {
      const wave = Math.sin(phase * 1.2) * 0.12;
      // mantello rosso che svolazza
      c.beginPath();
      c.moveTo(-0.72, 1.9);
      c.bezierCurveTo(-1.15, 2.05 + wave, -1.4, 1.7, -1.82, 1.72 - wave);
      c.bezierCurveTo(-1.55, 1.45, -1.25, 1.5 + wave, -0.82, 1.3);
      c.closePath();
      c.fillStyle = "#c1121f";
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.06;
      c.stroke();
      // busto con la corazza
      stroke([[-0.82, 1.15], [-0.66, 1.82]], INK, 0.46);
      stroke([[-0.82, 1.15], [-0.66, 1.82]], "#f3ead2", 0.36);
      stroke([[-0.76, 1.42], [-0.67, 1.78]], "#b98528", 0.36);
      stroke([[-0.73, 1.56], [-0.68, 1.74]], "#e6b54a", 0.14);
      // testa con l'elmo e la cresta
      disc(-0.58, 2.1, 0.23, INK);
      disc(-0.58, 2.1, 0.18, "#e8b08f");
      disc(-0.5, 2.1, 0.03, INK);
      c.fillStyle = "#b98528";
      c.beginPath();
      c.arc(-0.6, 2.14, 0.22, 0, Math.PI);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.05;
      c.stroke();
      stroke([[-0.82, 2.14], [-0.34, 2.15]], "#e6b54a", 0.07);
      c.strokeStyle = INK;
      c.lineWidth = 0.19;
      c.beginPath();
      c.arc(-0.64, 2.2, 0.27, 0.4, 2.85);
      c.stroke();
      c.strokeStyle = "#d62839";
      c.lineWidth = 0.12;
      c.stroke();
      // braccio con le redini
      stroke([[-0.66, 1.68], [-0.42, 1.48], [-0.45, 1.6]], INK, 0.2);
      stroke([[-0.66, 1.68], [-0.42, 1.48], [-0.45, 1.6]], "#e8b08f", 0.12);
    }
  }

  // Solchi delle ruote sulla via delle bighe
  function drawLanes() {
    map.chariots.forEach((lane) => {
      if (lane.y < near()) return;
      (map.ruts || []).forEach(([x0, x1]) => {
        [-0.5, 0.5].forEach((d) => line(P(x0, lane.y + d, 0), P(x1, lane.y + d, 0), "rgba(122, 72, 40, 0.55)", Math.max(1, 0.12 * P(x0, lane.y, 0)[2])));
      });
    });
  }

  function drawJumper(j) {
    const s = M.jumperAt(j, race.t);
    if (j.y < near()) return;
    if (theme.jumper) {
      theme.jumper(j, s);
      return;
    }
    if (s.up) {
      const p = P(s.x, j.y, s.z);
      const tilt = (s.u - 0.5) * 1.6 * s.side;
      A.drawSprite(c, s.u < 0.7 ? "crocOpen" : "crocShut", p[0], p[1], (2.9 * p[2]) / 36, { flip: s.side < 0, angle: tilt });
    } else if (s.warn) {
      // schizzi dove sta per saltare fuori
      const side = Math.floor(race.t / j.period + j.phase + 1) % 2 ? -1 : 1;
      for (let i = 0; i < 4; i++) {
        const p = P(j.x - side * j.span * 0.5 + (i - 1.5) * 0.4, j.y, -2.4 + Math.abs(Math.sin(clock * 9 + i)) * 1.6);
        A.ellipse(c, p[0], p[1], 0.14 * p[2], 0.2 * p[2], "#d9f6ff");
      }
    }
  }

  function drawHammer(h) {
    if (h.y < near()) return;
    const p = M.hammerAt(h, race.t);
    const s = P(h.x, h.y, 0)[2];
    const top = h.top;
    // telaio: travi di legno, oppure (nell'arena) colonne di marmo
    if (theme.hammer) {
      [-3.9, 3.9].forEach((x) => line(P(h.x + x, h.y, -4), P(h.x + x, h.y, top + 0.3), "#5a371a", 0.5 * s));
      line(P(h.x - 4.3, h.y, top), P(h.x + 4.3, h.y, top), "#6b431f", 0.55 * s);
    } else hammerFrame(h, s);
    // ombra sul ponte: avvisa dov'è il martello
    if (map.support(p.x, h.y, race.t)) ground(p.x, h.y, 0.9, "rgba(30, 15, 10, 0.4)");
    const head = P(p.x, h.y, p.z);
    if (theme.hammer) {
      line(P(h.x, h.y, top), head, "#3b2a1a", Math.max(1, 0.2 * s));
      theme.hammer(h, p, s, head);
      return;
    }
    mallet(P(h.x, h.y, top), head, p, s, Math.abs(Math.cos(race.t * h.om + h.ph)));
  }

  // Due colonne scanalate con il capitello d'oro e la trave fasciata di ferro
  function hammerFrame(h, s) {
    const top = h.top;
    const box = (x0, x1, z0, z1, color) => {
      const a = P(h.x + x0, h.y, z1);
      const b = P(h.x + x1, h.y, z0);
      c.fillStyle = INK;
      c.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2);
      c.fillStyle = color;
      c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    };
    [-3.9, 3.9].forEach((x) => {
      box(x - 0.36, x + 0.36, -4, top - 0.2, "#e9e1cd");
      [[-0.22, "#fbf6e8"], [0.02, "#cfc4a8"], [0.22, "#b8ad92"]].forEach(([dx, color]) => line(P(h.x + x + dx, h.y, -3.8), P(h.x + x + dx, h.y, top - 0.4), color, Math.max(1, 0.09 * s)));
      box(x - 0.5, x + 0.5, top - 0.45, top - 0.2, GOLD);
    });
    box(-4.5, 4.5, top - 0.2, top + 0.42, "#7a4a26");
    line(P(h.x - 4.4, h.y, top + 0.28), P(h.x + 4.4, h.y, top + 0.28), "#b9804a", Math.max(1, 0.1 * s));
    [-3.9, -1.7, 1.7, 3.9].forEach((x) => box(x - 0.13, x + 0.13, top - 0.24, top + 0.46, "#6d7686"));
  }

  // La mazza dell'arena: catena, testa di legno con le facce di ferro borchiate
  function mallet(from, head, p, s, fast) {
    // scia: si vede quando corre, dalla parte da cui arriva
    if (fast > 0.45) {
      c.lineCap = "round";
      [-0.45, 0, 0.45].forEach((dz, i) => {
        const x = head[0] - p.way * (1.2 + (i % 2) * 0.2) * s;
        line([x, head[1] + dz * s], [x - p.way * fast * (0.9 - Math.abs(dz)) * s, head[1] + (dz - 0.12) * s], `rgba(255, 255, 255, ${(fast - 0.45) * 1.1})`, Math.max(1, 0.09 * s));
      });
      c.lineCap = "butt";
    }
    // catena: anelli uno di fronte e uno di taglio
    const links = 13;
    const ang = Math.atan2(head[1] - from[1], head[0] - from[0]);
    const step = Math.hypot(head[0] - from[0], head[1] - from[1]) / links;
    for (let i = 0; i < links; i++) {
      const k = (i + 0.5) / links;
      const x = from[0] + (head[0] - from[0]) * k;
      const y = from[1] + (head[1] - from[1]) * k;
      c.beginPath();
      c.ellipse(x, y, step * 0.66, step * (i % 2 ? 0.14 : 0.4), ang, 0, TAU);
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1.5, 0.15 * s);
      c.stroke();
      c.strokeStyle = "#8d97a8";
      c.lineWidth = Math.max(0.8, 0.07 * s);
      c.stroke();
    }
    A.ellipse(c, from[0], from[1], 0.26 * s, 0.26 * s, INK);
    A.ellipse(c, from[0], from[1], 0.18 * s, 0.18 * s, GOLD);
    c.save();
    c.translate(head[0], head[1]);
    c.rotate(-p.a);
    c.scale(s, s);
    c.lineJoin = "round";
    const shape = (points, fill) => {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.08;
      c.stroke();
    };
    // manico di legno fasciato di cuoio: la catena si aggancia in cima
    shape([[-0.16, -1.45], [0.16, -1.45], [0.16, -0.5], [-0.16, -0.5]], "#8a5428");
    [-1.22, -1.02, -0.82].forEach((y) => line([-0.14, y], [0.14, y + 0.09], "#3b2414", 0.08));
    shape([[-0.25, -1.56], [0.25, -1.56], [0.25, -1.38], [-0.25, -1.38]], "#e6b54a");
    // la testa: un blocco d'acciaio con le due facce più larghe
    const steel = c.createLinearGradient(0, -0.6, 0, 0.6);
    steel.addColorStop(0, "#aab4c4");
    steel.addColorStop(0.4, "#667084");
    steel.addColorStop(1, "#2f3442");
    shape([[-0.62, -0.5], [0.62, -0.5], [0.62, 0.5], [-0.62, 0.5]], steel);
    line([-0.55, -0.34], [0.55, -0.34], "rgba(235, 242, 252, 0.65)", 0.07);
    const iron = c.createLinearGradient(0, -0.72, 0, 0.72);
    iron.addColorStop(0, "#d5dde8");
    iron.addColorStop(0.35, "#848ea2");
    iron.addColorStop(1, "#3a404e");
    [-1, 1].forEach((d) => {
      shape([[d * 0.56, -0.72], [d * 0.9, -0.72], [d * 1.04, -0.5], [d * 1.04, 0.5], [d * 0.9, 0.72], [d * 0.56, 0.72]], iron);
      line([d * 0.64, -0.66], [d * 0.64, 0.66], "#e6b54a", 0.09);
      [-0.45, 0, 0.45].forEach((y) => {
        A.ellipse(c, d * 0.84, y, 0.09, 0.09, INK);
        A.ellipse(c, d * 0.84 - 0.02, y - 0.02, 0.055, 0.055, "#f4f7fb");
      });
    });
    // fascia d'oro con lo stemma
    shape([[-0.14, -0.56], [0.14, -0.56], [0.14, 0.56], [-0.14, 0.56]], "#e6b54a");
    A.ellipse(c, 0, 0, 0.3, 0.3, INK);
    A.ellipse(c, 0, 0, 0.24, 0.24, "#ffe08a");
    A.ellipse(c, 0, 0, 0.16, 0.16, "#a81e32");
    A.drawStar(c, 0, 0, 0.13, "#ffe08a");
    c.restore();
  }

  function drawLog(lane, y) {
    if (y < near()) return;
    if (theme.log) {
      theme.log(lane, y);
      return;
    }
    const z = map.height(lane.x, y);
    const a = P(lane.x - lane.w / 2 + 0.1, y, z + 0.45);
    const b = P(lane.x + lane.w / 2 - 0.1, y, z + 0.45);
    const r = 0.48 * a[2];
    c.fillStyle = "rgba(30, 15, 10, 0.3)";
    c.fillRect(a[0], a[1] + 0.33 * a[2], b[0] - a[0], 0.3 * a[2]);
    c.fillStyle = INK;
    A.roundRect(c, a[0] - 1, a[1] - r - 1, b[0] - a[0] + 2, r * 2 + 2, r * 0.6);
    c.fill();
    c.fillStyle = "#a9692f";
    A.roundRect(c, a[0], a[1] - r, b[0] - a[0], r * 2, r * 0.6);
    c.fill();
    // doghe che girano
    const spin = (race.t * lane.speed) / 0.48;
    for (let i = 0; i < 5; i++) {
      const g = spin + (i * TAU) / 5;
      if (Math.cos(g) <= 0) continue;
      c.fillStyle = "#6d3f18";
      c.fillRect(a[0] + 2, a[1] + Math.sin(g) * r * 0.85, b[0] - a[0] - 4, Math.max(1, r * 0.14));
    }
    c.fillStyle = "#3b3f4a";
    [0.14, 0.82].forEach((k) => c.fillRect(a[0] + (b[0] - a[0]) * k, a[1] - r, Math.max(1.5, (b[0] - a[0]) * 0.05), r * 2));
    c.fillStyle = "rgba(255, 235, 190, 0.35)";
    c.fillRect(a[0] + 2, a[1] - r * 0.6, b[0] - a[0] - 4, Math.max(1, r * 0.18));
  }

  // L'Imperatore, grande, sopra la strada: di spalle si corre, di faccia si sta fermi
  function emperorFigure(x, y, mood) {
    const skin = "#e8b08f";
    const hair = "#6b4e37";
    const look = mood === "look";
    // schienale del trono
    c.fillStyle = INK;
    A.roundRect(c, x - 49, y - 36, 98, 96, 14);
    c.fill();
    c.fillStyle = "#8f1d2c";
    A.roundRect(c, x - 46, y - 33, 92, 93, 12);
    c.fill();
    A.ellipse(c, x - 46, y - 33, 6, 6, GOLD);
    A.ellipse(c, x + 46, y - 33, 6, 6, GOLD);
    // toga
    poly([[x - 44, y + 60], [x - 27, y + 20], [x + 27, y + 20], [x + 44, y + 60]], INK);
    poly([[x - 41, y + 60], [x - 25, y + 22], [x + 25, y + 22], [x + 41, y + 60]], "#fdfcf8");
    poly([[x - 25, y + 22], [x - 11, y + 22], [x + 22, y + 60], [x + 3, y + 60]], "#c1121f");
    // testa
    A.ellipse(c, x, y - 4, 29, 30, INK);
    A.ellipse(c, x, y - 4, 27, 28, mood === "back" ? hair : skin);
    if (mood === "back") {
      A.ellipse(c, x - 28, y - 3, 4.5, 8, skin);
      A.ellipse(c, x + 28, y - 3, 4.5, 8, skin);
    } else if (mood === "turn") {
      A.ellipse(c, x - 11, y - 6, 18, 27, hair);
      A.ellipse(c, x + 13, y - 5, 4.5, 4.5, INK);
      line([x + 7, y + 13], [x + 20, y + 11], INK, 3);
    } else {
      A.ellipse(c, x, y - 24, 24, 9, hair);
      [-11, 11].forEach((dx) => {
        A.ellipse(c, x + dx, y - 5, 8.5, 6.5, "#fdfcf8");
        A.ellipse(c, x + dx, y - 5, 4.8, 4.8, "#d00018");
        A.ellipse(c, x + dx, y - 5, 1.8, 1.8, INK);
      });
      line([x - 22, y - 18], [x - 4, y - 12], INK, 4);
      line([x + 22, y - 18], [x + 4, y - 12], INK, 4);
      A.ellipse(c, x, y + 13, 9, 5, INK);
    }
    A.drawLaurel(c, x, y - 23, 1.85, 0.6);
    // lo sguardo che ti cerca
    if (look) [-11, 11].forEach((dx) => A.ellipse(c, x + dx, y - 5, 12, 10, "rgba(255, 30, 40, 0.3)"));
  }

  const emperorMood = () => {
    const g = M.emperorAt(map.emperor, race.t);
    return g.look ? "look" : g.warn ? "turn" : "back";
  };
  const MOODS = { back: ["CORRI!", "#06d6a0"], turn: ["SI GIRA...", GOLD], look: ["FERMO!", "#ef476f"] };

  // La sua tribuna sta appoggiata sull'orizzonte: sul drappo c'è scritto cosa fare
  function drawThrone() {
    const mood = emperorMood();
    const [word, color] = MOODS[mood];
    c.fillStyle = `rgba(20, 8, 14, ${0.56 * finale})`;
    c.fillRect(-10, -10, W + 20, hor + 10);
    emperorFigure(240, hor - 90, mood);
    c.fillStyle = INK;
    c.fillRect(138, hor - 43, 204, 45);
    c.fillStyle = "#d8cfbe";
    c.fillRect(140, hor - 41, 200, 7);
    c.fillStyle = "#3a0f18";
    c.fillRect(146, hor - 34, 188, 34);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.strokeRect(147.5, hor - 32.5, 185, 31);
    A.title(c, word, 240, hor - 8, 26, color, 176);
  }

  // Lo striscione dell'arrivo non c'è: coprirebbe l'Imperatore
  // Strisce a terra che segnano da dove comincia lo sguardo dell'Imperatore
  function drawEmperorZone() {
    const y = map.emperor.y0;
    if (y < near()) return;
    for (let i = 0; i < 10; i++) slab(-5 + i, -4 + i, y, y + 0.7, 0.01, 0.01, i % 2 ? "#c1121f" : "#fdf3d3", "#c1121f", "#c1121f");
  }

  // La partenza è dipinta per terra: uno striscione coprirebbe la vista del primo ostacolo
  function drawStartLine(y) {
    if (y < near()) return;
    const mid = map.pathX(y);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 16; i++) {
        const color = (i + row) % 2 ? "#1a0b10" : "#fdf3d3";
        slab(mid - 4.8 + i * 0.6, mid - 4.2 + i * 0.6, y + row * 0.45, y + 0.45 + row * 0.45, 0.01, 0.01, color, color, color);
      }
    }
  }

  // L'arco d'arrivo
  function drawArch(y, label, color) {
    if (y < near()) return;
    const mid = map.pathX(y);
    const s = P(mid, y, 0)[2];
    if (map.emperor) {
      for (let i = 0; i < 16; i++) {
        const color = i % 2 ? "#1a0b10" : "#fdf3d3";
        slab(mid - 4.8 + i * 0.6, mid - 4.2 + i * 0.6, y, y + 0.6, 0.01, 0.01, color, color, color);
      }
      return;
    }
    [mid - 5.35, mid + 5.35].forEach((x) => {
      line(P(x, y, 0), P(x, y, 4.2), INK, 0.62 * s);
      line(P(x, y, 0), P(x, y, 4.2), "#e9e1cf", 0.44 * s);
      const t = P(x, y, 4.4);
      A.ellipse(c, t[0], t[1], 0.4 * s, 0.4 * s, GOLD);
    });
    const a = P(mid - 5.15, y, 4.2);
    const b = P(mid + 5.15, y, 3.1);
    c.fillStyle = INK;
    c.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2);
    c.fillStyle = color;
    c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    A.text(c, label, (a[0] + b[0]) / 2, a[1] + (b[1] - a[1]) * 0.78, Math.max(5, 0.85 * s), "#fdf3d3");
  }

  function drawFlag(x, y, z, on) {
    if (y < near()) return;
    const a = P(x, y, z);
    const b = P(x, y, z + 2);
    line(a, b, "#4a2f1c", Math.max(1, 0.13 * a[2]));
    const s = a[2];
    const side = x < cam.x ? 1 : -1;
    poly([b, [b[0] + side * 0.95 * s, b[1] + 0.3 * s + Math.sin(clock * 6 + y) * 0.08 * s], [b[0], b[1] + 0.65 * s]], on ? "#06d6a0" : "#ef476f");
  }

  // Tutto quello che si vede, dal più lontano al più vicino
  function drawWorld() {
    const items = [];
    const lo = cam.y + 1;
    const hi = cam.y + FAR;
    const add = (key, fn) => { if (key > lo && key < hi) items.push({ key, fn }); };
    const visible = (a, b) => b > lo && a < hi;
    const put = (list, key, fn) => list.forEach((q) => { if (visible(q.y0, q.y1)) items.push({ key: key(q), fn: () => fn(q) }); });

    put(map.floors, (f) => f.y1, drawFloor);
    put(map.rafts, (q) => q.y1, drawRaft);
    put(map.tiles, (q) => q.y1 + 0.001, drawTile);
    put(map.lifts, (l) => l.y1, drawLift);
    map.tiles.forEach((q) => { if (q.beast) add((q.y0 + q.y1) / 2, () => drawBeast(q)); });
    map.walls.forEach((w) => {
      for (let y = w.y0; y < w.y1; y += 2) [w.x0 - 0.15, w.x1 + 0.15].forEach((x) => add(y, () => drawFence(x, y)));
    });
    // Colonne (o quello che dice il tema) lungo la strada, tranne nei corridoi di traverso
    for (let y = 4, i = 0; y < map.end + 8; y += 9, i++) {
      if (map.bare.some(([a, b]) => y > a && y < b)) continue;
      if (map.emperor && y > map.emperor.y0 - 16) continue;   // davanti all'Imperatore niente colonne
      const mid = map.pathX(y);
      const wide = map.forks.some((f) => y > f.y0 - 4 && y < f.y1 + 6) ? 9.5 : 8;
      [-wide, wide].forEach((dx) => add(y, () => (theme.column || drawColumn)(mid + dx, y, i)));
    }
    if (theme.extra) theme.extra(add);
    if (map.fizz && theme.fizz) theme.fizz(map.fizz, add);
    map.arrows.forEach((a) => add(a.y, () => drawArrowMark(a)));
    if (theme.lanes !== false && map.chariots.length) add(Math.max(...map.chariots.map((l) => l.y)) + 0.9, drawLanes);
    map.arms.forEach((a) => { if (visible(a.cy - a.len, a.cy + a.len)) addArm(a, add); });
    map.rams.forEach((a) => { if (visible(a.wall - a.reach, a.wall + 1)) addRam(a, add); });
    map.spikes.forEach((q) => add(q.y0 + 0.2, () => drawSpikes(q)));
    map.boulders.forEach((q) => { if (visible(q.y0, q.y1)) addBoulder(q, add); });
    map.doors.forEach((row) => add(row.y, () => see(row.y, () => drawDoorRow(row))));
    map.lions.forEach((l) => {
      if (map.id === "colosseo") [-6, 6].forEach((dx) => add(l.y + 0.9, () => drawDen(l.x + dx, l.y + 0.9)));
      M.lionXs(l, race.t).forEach((x, i) => { if (Math.abs(x - l.x) < 6) add(l.y, () => drawLion(l, x, i)); });
    });
    map.chariots.forEach((lane) => M.chariotXs(lane, race.t).forEach((x) => add(lane.y, () => drawChariot(lane, x))));
    map.jumpers.forEach((j) => add(j.y, () => drawJumper(j)));
    map.hammers.forEach((h) => add(h.y, () => see(h.y, () => drawHammer(h))));
    map.logs.forEach((lane) => M.logYs(lane, race.t).forEach((y) => add(y, () => drawLog(lane, y))));
    map.checkpoints.forEach((q, i) => {
      if (i === 0) return;
      // una bandierina per lato, sul bordo del pavimento
      let left = q.x;
      let right = q.x;
      while (right - q.x < 5 && map.support(right + 0.5, q.y, 0)) right += 0.5;
      while (q.x - left < 5 && map.support(left - 0.5, q.y, 0)) left -= 0.5;
      [left, right].forEach((x) => add(q.y, () => drawFlag(x, q.y, q.z, race.me.cp >= i)));
    });
    add(1.8, () => drawStartLine(1.8));
    if (map.emperor) add(map.emperor.y0 + 0.7, drawEmperorZone);
    add(map.finish, () => see(map.finish, () => drawArch(map.finish, "ARRIVO", "#c1121f")));
    // si vede da lontano, anche oltre il resto
    race.runners.forEach((r) => add(r.y - 0.05, () => drawRunner(r)));
    fx.forEach((q) => add(q.y - 0.1, () => {
      if (q.y < near()) return;
      const p = P(q.x, q.y, q.z);
      const k = q.age / q.life;
      c.globalAlpha = 1 - k;
      if (q.kind === "star") A.drawStar(c, p[0], p[1], 0.3 * p[2], GOLD);
      else if (q.kind === "wood") {
        c.fillStyle = "#a9692f";
        c.fillRect(p[0], p[1], 0.35 * p[2], 0.14 * p[2]);
      } else A.ellipse(c, p[0], p[1], (q.kind === "drop" ? 0.13 : 0.24) * p[2], (q.kind === "drop" ? 0.18 : 0.16) * p[2], q.kind === "drop" ? theme.splash || "#d9f6ff" : "#fbeccb");
      c.globalAlpha = 1;
    }));

    items.sort((a, b) => b.key - a.key);
    items.forEach((it) => it.fn());
  }

  // La Fossa: un piano alla volta, dal più basso. I piani sopra di te si vedono appena
  function drawPitWorld() {
    const who = upright(race.me) ? race.me : standing()[0] || race.me;
    const mineLevel = map.intro !== undefined && !map.blocks ? showLevel(map.intro) : map.layerOf(who.z);
    if (theme.scene) theme.scene(standing(), drawRunner, who);
    for (let k = theme.scene ? -1 : map.layers.length - 1; k >= 0; k--) {
      const depth = k - mineLevel;
      const here = race.runners.filter((r) => upright(r) && map.layerOf(r.z) === k);
      // chi sta su un piano sopra al tuo va riconosciuto subito: lastra sotto i piedi e cartellino
      const above = depth < 0 && phase === "race" && !theme.scene;
      const stood = above ? here.map((r) => map.tileAt(k, r.x, r.y)).filter(Boolean) : [];
      theme.floor(k, depth < 0, depth > 0 ? 1 - depth * 0.24 : 1, race.t, mineLevel, stood);
      here.sort((a, b) => b.y - a.y).forEach((r) => drawRunner(r, false, above));
    }
    // chi sta precipitando nella fossa
    race.runners.forEach((r) => {
      if (upright(r)) return;
      const since = race.t - r.time;
      if (since > 1) return;
      const p = P(r.x, r.y, Math.max(map.pit, map.fallOut - since * 6));
      const k = (1.75 * p[2]) / 28;
      c.save();
      c.globalAlpha = 1 - since;
      c.translate(p[0], p[1]);
      c.rotate(since * 9);
      c.drawImage(heroImage(r.id, "down", 2), -20 * k, -36 * k, 40 * k, 44 * k);
      c.restore();
    });
    fx.forEach((q) => {
      if (q.y < near()) return;
      const p = P(q.x, q.y, q.z);
      c.globalAlpha = 1 - q.age / q.life;
      if (q.kind === "star") A.drawStar(c, p[0], p[1], 0.3 * p[2], GOLD);
      else A.ellipse(c, p[0], p[1], 0.24 * p[2], 0.16 * p[2], "#fbeccb");
      c.globalAlpha = 1;
    });
  }

  function drawScene(dt) {
    fx.forEach((q) => {
      q.age += dt;
      q.vz -= 16 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
    });
    fx = fx.filter((q) => q.age < q.life);
    shake = Math.max(0, shake - dt);
    excite += (0.15 - excite) * Math.min(1, dt * 0.8);

    c.save();
    if (shake > 0) c.translate(rand(-4, 4) * shake, rand(-4, 4) * shake);
    // Spalti in lontananza: scorrono poco quando la strada gira
    if (theme.backdrop) {
      theme.backdrop();
      theme.below();
    } else {
      c.save();
      c.translate(240 - cam.x * 1.6, hor);
      c.scale(1.2, 1);
      c.translate(-240, -152);
      A.drawArena(c, "giorno", clock, excite);
      c.restore();
      drawWaterAndCrocs();
    }
    if (finale > 0.02) drawThrone();
    if (map.survive) drawPitWorld();
    else drawWorld();
    if (race.me.state !== "out" && !(map.survive && (!upright(race.me) || map.intro !== undefined))) drawRunner(race.me, true);
    // Foschia in fondo
    const mist = theme.haze || "251, 233, 189";
    const haze = c.createLinearGradient(0, hor - 4, 0, hor + 34);
    haze.addColorStop(0, `rgba(${mist}, 0)`);
    haze.addColorStop(0.3, `rgba(${mist}, 0.62)`);
    haze.addColorStop(1, `rgba(${mist}, 0)`);
    c.fillStyle = haze;
    if (!map.survive) c.fillRect(-10, hor - 4, W + 20, 38);   // viste dall'alto non hanno un fondo da sfumare
    if (theme.air) theme.air();   // quello che sta in aria (le scintille di Riese)
    drawYou();
    c.restore();
  }

  const TOOLS = {
    c, P, line, poly, block, slab, ground, A, M, W, H, HOR, TAU, INK, GOLD, FOCAL, near,
    cam: () => cam, map: () => map, t: () => race.t, clock: () => clock, hor: () => hor, excite: () => excite
  };
  const THEMES = CORSA_TEMI(TOOLS);
  if (window.CORSA_FOSSA_TEMA) THEMES.fossa = CORSA_FOSSA_TEMA(TOOLS);
  if (window.CORSA_GRAPPA_TEMA) THEMES.grappa = CORSA_GRAPPA_TEMA(TOOLS);
  if (window.CORSA_ALIENO_TEMA) THEMES.alieno = CORSA_ALIENO_TEMA(TOOLS);
  if (window.CORSA_BLOCCHI_TEMA) ["paradiso", "inferno"].forEach((id) => { THEMES[id] = CORSA_BLOCCHI_TEMA(TOOLS, id); });

  // ----------------------------------------
  // 7. SCRITTE, MENU E PREMIAZIONE
  // ----------------------------------------
  const TONES = {
    green: ["#0a9d74", "#06d6a0", "#065f46"], red: ["#b3273f", "#ef476f", "#651427"],
    gold: ["#c4851a", "#ffd166", "#6e4a06"], blue: ["#22618f", "#4cc9f0", "#143a57"],
    dark: ["#3b3040", "#8d99ae", "#1a1420"]
  };

  function drawButton(b) {
    const [base, light, dark] = TONES[b.disabled ? "dark" : b.tone];
    const on = b.id === focusId && !b.disabled && !(phase === "race" || phase === "fly" || phase === "count");
    c.save();
    if (b.disabled) c.globalAlpha = 0.5;
    c.fillStyle = dark;
    A.roundRect(c, b.x, b.y + 2, b.w, b.h, 5);
    c.fill();
    c.fillStyle = base;
    A.roundRect(c, b.x, b.y, b.w, b.h - 2, 5);
    c.fill();
    c.fillStyle = light;
    c.fillRect(b.x + 5, b.y + 1, b.w - 10, 1.5);
    if (on) {
      c.strokeStyle = "#fdfcf8";
      c.lineWidth = 2;
      A.roundRect(c, b.x, b.y, b.w, b.h - 1, 5);
      c.stroke();
    }
    const size = b.h >= 60 ? 28 : b.h >= 34 ? 14 : b.h >= 28 ? 12 : 11;
    A.text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 - 1 + size * 0.34, size, "#fdfcf8", "center", b.w - 8);
    c.restore();
  }

  function drawPanel(x, y, w, h) {
    c.fillStyle = "rgba(26, 11, 16, 0.9)";
    A.roundRect(c, x, y, w, h, 8);
    c.fill();
    c.strokeStyle = "#c9962f";
    c.lineWidth = 2;
    c.stroke();
  }

  function dim(a) {
    c.fillStyle = `rgba(18, 7, 12, ${a})`;
    c.fillRect(0, 0, W, H);
  }

  function drawMenu() {
    A.drawArena(c, "tramonto", clock, 0.25);
    dim(0.3);
    A.title(c, "AI LEONI!", 240, 52, 44, GOLD);
    A.title(c, "8 PISTE E LA FINALE CONTRO L'ALIENO", 240, 74, 11.5, "#fdf3d3");
    drawPanel(16, 86, 448, 110);
    const ids = lineup();
    const step = Math.min(66, 440 / ids.length);
    ids.forEach((id, i) => {
      const x = 240 + (i - (ids.length - 1) / 2) * step;
      const s = A.stride(clock + i * 0.13, 6);
      A.shadow(c, x, 152, 13);
      A.drawHero(c, id, x, 152, 1.7, { dir: "down", ...s });
      A.text(c, nameOf(id).toUpperCase(), x, 168, 10, "#fdfcf8", "center", 58);
      A.text(c, id === me ? "TU" : "COMPUTER", x, 178, 8, id === me ? "#06d6a0" : "#b9a9b4", "center", 58);
    });
    const best = M.LIST[pick] ? readBest(M.LIST[pick].id) : 0;
    const chosen = M.LIST[pick];
    const goal = chosen && chosen.id === "fossa" ? "Le mattonelle cadono: vince l'ultimo che resta in piedi." : (chosen && chosen.goal) || "Primo al traguardo vince. L'ultimo... ai leoni.";
    A.text(c, best && !isOnline() ? `Il tuo record su ${pickName()}: ${clockText(best)}` : goal, 240, 191, 10.5, "#fdf3d3");
  }

  function drawHud() {
    const order = ranking();
    const pos = order.indexOf(race.me) + 1;
    // posizione
    drawPanel(6, 6, 66, 34);
    A.text(c, `${pos}°`, 32, 30, 20, pos === 1 ? GOLD : "#fdfcf8");
    A.text(c, `/${race.runners.length}`, 56, 30, 11, "#b9a9b4");
    // strada fatta (davanti all'Imperatore si toglie: serve pulito)
    if (finale < 0.5) {
      const x0 = 100;
      const x1 = 340;
      c.fillStyle = "rgba(26, 11, 16, 0.75)";
      A.roundRect(c, x0 - 10, 8, x1 - x0 + 20, 18, 9);
      c.fill();
      c.fillStyle = "#59616b";
      c.fillRect(x0, 16, x1 - x0, 2);
      const along = (prog) => x0 + (x1 - x0) * clamp(prog / goal, 0, 1);
      const goal = map.progress(map.pathX(map.finish), map.finish);
      map.checkpoints.slice(1).forEach((q) => c.fillRect(along(map.progress(q.x, q.y)) - 0.5, 13, 1.5, 8));
      A.drawStar(c, x1, 17, 6, GOLD);
      order.slice().reverse().forEach((r) => {
        if (r === race.me) return;
        A.drawPortrait(c, r.id, along(r.prog), 17, 6.5, { ring: "#c9962f" });
      });
      A.drawPortrait(c, me, along(race.me.prog), 17, 9, { ring: "#06d6a0" });
    }
    // tempo
    drawPanel(356, 6, 66, 20);
    A.text(c, clockText(race.me.time !== null ? race.me.time : race.t), 389, 20, 11.5, "#fdfcf8");
    if (tour && finale < 0.5) drawNeed(6, 44);
    if (race.first !== null && race.mine === null && !race.order) {
      const left = Math.max(0, Math.ceil(AFTER_FIRST - (race.t - race.first)));
      if (left <= 15) A.title(c, `ANCORA ${left}`, finale > 0.5 ? 390 : 240, 46, 15, "#ef476f");
    }
    drawTouch();
  }

  function drawNeed(x, y) {
    drawPanel(x, y, 100, 20);
    const n = T.need(tour);
    A.text(c, n === 1 ? "NE RESTA UNO" : `PASSANO IN ${n}`, x + 50, y + 14, 10, "#06d6a0", "center", 92);
  }

  function drawPitHud() {
    const left = standing().length;
    drawPanel(6, 6, 100, 24);
    A.text(c, `IN PIEDI ${left}/${race.runners.length}`, 56, 22, 11, upright(race.me) ? GOLD : "#fdfcf8", "center", 92);
    if (tour) drawNeed(6, map.blocks || map.boss ? 62 : 34);
    // sulle piste a blocchi il centro resta libero: in fondo c'è il gigante
    const tall = map.blocks || map.boss;
    const px = tall ? 6 : 190;
    const py = tall ? 34 : 6;
    drawPanel(px, py, 100, 24);
    A.text(c, !upright(race.me) ? "SEI FUORI" : map.hud ? map.hud() : `PIANO ${map.layerOf(race.me.z) + 1} DI ${map.layers.length}`, px + 50, py + 16, 11, upright(race.me) ? "#fdfcf8" : "#ef476f", "center", 92);
    drawPanel(356, 6, 66, 20);
    A.text(c, clockText(race.me.time !== null ? race.me.time : race.t), 389, 20, 11.5, "#fdfcf8");
    if (race.me.time === null) drawTouch();
  }

  // levetta e bottoni per le dita
  function drawTouch() {
    if (stick) {
      A.ellipse(c, stick.ox, stick.oy, 34, 34, "rgba(255, 255, 255, 0.16)");
      A.ellipse(c, stick.ox + stick.x * 20, stick.oy - stick.y * 20, 14, 14, "rgba(255, 255, 255, 0.55)");
    }
    // col mouse (quindi al computer) sotto il nome c'è scritto il tasto
    const keys = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    const round = (o, color, label, size, key) => {
      A.ellipse(c, o.x, o.y, o.r, o.r, "rgba(26, 11, 16, 0.55)");
      A.ellipse(c, o.x, o.y, o.r - 3, o.r - 3, color);
      A.text(c, label, o.x, o.y + size * (keys ? -0.15 : 0.34), size, "#fdfcf8");
      if (keys) A.text(c, key, o.x, o.y + 10, 7.5, GOLD, "center", o.r * 2 - 8);
    };
    round(TOUCH.jump, "rgba(196, 133, 26, 0.8)", "SALTA", 11, "SPAZIO");
    round(TOUCH.dive, "rgba(34, 97, 143, 0.8)", map.slide ? "SPINTA" : "TUFFO", 9, map.slide ? "X o ↑" : "X");
    // la spinta si ricarica: lo spicchio scuro dice quanto manca
    const wait = map.slide ? Math.max(0, race.me.cool || 0) / map.slide.cool : 0;
    if (wait > 0) {
      c.beginPath();
      c.moveTo(TOUCH.dive.x, TOUCH.dive.y);
      c.arc(TOUCH.dive.x, TOUCH.dive.y, TOUCH.dive.r - 3, -Math.PI / 2, -Math.PI / 2 + TAU * wait);
      c.closePath();
      c.fillStyle = "rgba(10, 10, 20, 0.6)";
      c.fill();
    }
  }

  const nearEmperor = () => {
    const e = map.emperor;
    const r = race.me;
    return Boolean(e && r.time === null && r.state !== "out" && r.y > e.y0 - 10 && r.y <= e.y1);
  };

  // Negli ultimi metri è "un, due, tre, stella": suoni, frecce dal cielo e bordo rosso
  function drawEmperorCall() {
    if (!nearEmperor()) return;
    const e = map.emperor;
    const g = M.emperorAt(e, race.t);
    const k = Math.floor(race.t / e.period);
    if (g.warn) once(`w${k}`, 0, () => sfx("tick"));
    if (g.look) once(`l${k}`, 0, () => sfx("gong"));
    if (g.look) {
      for (let i = 0; i < 9; i++) {
        const fall = (g.since * 2.4 + i * 0.37) % 1;
        const ay = e.y0 + 2 + ((i * 7.3) % (e.y1 - e.y0 - 3));
        const ax = ((i * 3.7) % 9) - 4.5;
        if (ay < near()) continue;
        line(P(ax + 0.3, ay, 4 - fall * 3.6), P(ax, ay, 3 - fall * 3), "#3b2a1a", Math.max(1, 0.07 * P(ax, ay, 0)[2]));
      }
      c.strokeStyle = "rgba(193, 18, 31, 0.9)";
      c.lineWidth = 8;
      c.strokeRect(0, 0, W, H);
    }
    A.title(c, "UN, DUE, TRE... STELLA!", 240, 14, 11, "#fdf3d3");
  }

  // Il treno fischia un attimo prima
  function drawTrainCall() {
    const r = race.me;
    map.chariots.forEach((lane, i) => {
      if (lane.kind !== "treno" || r.time !== null || lane.y - r.y > 11 || r.y - lane.y > 1.5) return;
      const coming = M.chariotXs(lane, race.t).some((x) => {
        const d = (r.x - x) * Math.sign(lane.speed);
        return d > -6 && d < Math.abs(lane.speed) * 1.6;
      });
      if (!coming) return;
      once(`train${i}_${Math.floor((race.t * Math.abs(lane.speed) + lane.offset) / (lane.x1 - lane.x0))}`, 0, () => tune([370, 370], 180, "sawtooth", 0.05));
      if (Math.floor(clock * 7) % 2) A.title(c, lane.speed > 0 ? "▶▶ IL TRENO!" : "IL TRENO! ◀◀", 240, 112, 19, "#ffd166");
    });
  }

  function drawToast() {
    if (!toast || clock > toast.until) return;
    const pop = 1 + Math.max(0, 0.18 - (clock - toast.at)) * 2.5;
    // davanti all'Imperatore le scritte stanno di lato, per non coprirlo
    const aside = finale > 0.5;
    A.title(c, toast.text, aside ? 90 : 240, aside ? 96 : map.blocks || map.boss ? 126 : 88, (aside ? 17 : 24) * pop, toast.color, aside ? 160 : undefined);
  }

  function drawDeath(t) {
    const { ids, def } = death;
    A.drawArena(c, death.theme, clock, between(t, 0.3, 1.2) * 0.8);
    def.cue.forEach(([at, name], i) => once(`cue${i}`, at, () => sfx(name)));
    def.draw(c, t, ids);
    drawFallen(t, ids, def.hit);
    // il modo in cui è finita arriva addosso e si ferma
    if (t > 1.2) {
      const k = ease(between(t, 1.2, 1.45));
      c.save();
      c.translate(240, 59);
      c.scale(2.2 - 1.2 * k, 2.2 - 1.2 * k);
      c.globalAlpha = k;
      A.title(c, ids.length > 1 ? def.many : def.title, 0, 0, 18, GOLD, 440);
      c.restore();
    }
    if (t > 3.2) A.pill(c, death.line, 240, 272, 11.5, "#fdf3d3", "rgba(26, 11, 16, 0.92)", "#c9962f");
  }

  // In cima chi esce, con faccia e nome: quando tocca a lui ci si stampa sopra una croce
  function drawFallen(t, ids, hit) {
    const head = 92;
    const chip = 98;
    const gap = 5;
    let x = 240 - (head + ids.length * (chip + gap)) / 2;
    const y = 9 - 44 * (1 - ease(between(t, 0, 0.35)));
    const plate = (px, w, fill, edge) => {
      c.fillStyle = INK;
      A.roundRect(c, px - 2, y - 2, w + 4, 31, 8);
      c.fill();
      c.fillStyle = edge;
      A.roundRect(c, px, y, w, 27, 7);
      c.fill();
      c.fillStyle = fill;
      A.roundRect(c, px + 2, y + 2, w - 4, 23, 5);
      c.fill();
    };
    plate(x, head, "#b3273f", "#ffd166");
    A.title(c, ids.length > 1 ? "ELIMINATI" : tour ? "ELIMINATO" : "ULTIMO", x + head / 2, y + 18, 12.5, "#fdfcf8", head - 10);
    x += head + gap;
    ids.forEach((id, i) => {
      const at = hit + i * 0.14;
      plate(x, chip, t > at ? "#4a1420" : "#2a1a24", "#c9962f");
      A.drawPortrait(c, id, x + 15, y + 13.5, 10, { ring: "#ef476f" });
      A.text(c, nameOf(id).toUpperCase(), x + 29, y + 18, 11.5, "#fdfcf8", "left", chip - 34);
      if (t > at) {
        once(`cross${i}`, at, () => sfx("clank"));
        const k = 2.8 - 1.8 * ease(between(t, at, at + 0.16));
        c.save();
        c.translate(x + 15, y + 13.5);
        c.scale(k, k);
        c.lineCap = "round";
        [[INK, 6], ["#ff4d5e", 3.5]].forEach(([color, w]) => {
          c.strokeStyle = color;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(-8, -8);
          c.lineTo(8, 8);
          c.moveTo(8, -8);
          c.lineTo(-8, 8);
          c.stroke();
        });
        c.restore();
      }
      x += chip + gap;
    });
  }

  // attrezzi per le schermate del Torneo
  const KIT = { c, A, W, nameOf, clockText, drawPanel, dim, clock: () => clock, total: () => (race && map.total) || 1 };

  function drawResults(t) {
    A.drawArena(c, "tramonto", clock, 0.9);
    dim(0.25);
    A.drawRays(c, 122, 118, 150, clock, 0.5);
    const order = race.order;
    const won = order[0].id === me;
    A.title(c, won ? "HAI VINTO!" : `VINCE ${nameOf(order[0].id).toUpperCase()}`, 240, 34, 26, GOLD);
    // Podio
    const places = [{ x: 122, h: 66, n: 0 }, { x: 54, h: 44, n: 1 }, { x: 190, h: 30, n: 2 }];
    places.forEach(({ x, h, n }) => {
      const r = order[n];
      if (!r) return;
      const up = ease(between(t, 0.15 + (2 - n) * 0.25, 0.65 + (2 - n) * 0.25));
      const top = 230 - h * up;
      c.fillStyle = INK;
      c.fillRect(x - 33, top - 1, 66, 232 - top);
      c.fillStyle = n === 0 ? "#f4eee0" : "#cbc1ae";
      c.fillRect(x - 32, top, 64, 230 - top);
      A.text(c, ["I", "II", "III"][n], x, top + 24, 17, "#8a5a36");
      const hop = n === 0 ? Math.abs(Math.sin(clock * 5)) * 7 : 0;
      A.drawHero(c, r.id, x, top - hop, 2, n === 0 ? { dir: "down", ...A.stride(clock, 5) } : { dir: "down" });
      if (n === 0) A.drawLaurel(c, x, top - hop - 62, 0.95, 0.6);
      A.text(c, nameOf(r.id).toUpperCase(), x, 242, 10, "#fdfcf8", "center", 62);
    });
    // Classifica
    drawPanel(236, 48, 234, 24 + order.length * 22);
    order.forEach((r, i) => {
      const y = 68 + i * 22;
      if (r.id === me) {
        c.fillStyle = "rgba(6, 214, 160, 0.25)";
        c.fillRect(242, y - 14, 222, 20);
      }
      A.text(c, `${i + 1}°`, 258, y, 12, i === 0 ? GOLD : "#fdf3d3");
      A.drawPortrait(c, r.id, 286, y - 4, 9, { ring: "#c9962f" });
      A.text(c, nameOf(r.id).toUpperCase(), 302, y, 11.5, "#fdfcf8", "left", 70);
      A.text(c, r.time !== null ? clockText(r.time) : `al ${Math.round(clamp(r.prog / map.total, 0, 1) * 100)}%`, 460, y, 11.5, "#fdf3d3", "right");
    });
    const mine = race.me;
    const note = map.survive ? `Hai resistito ${clockText(mine.time)}` : race.record ? "NUOVO RECORD!" : `${mine.falls} ${mine.falls === 1 ? "caduta" : "cadute"}, ${mine.hits} ${mine.hits === 1 ? "botta" : "botte"}`;
    A.text(c, note, 122, 270, 11.5, race.record ? GOLD : "#fdf3d3");
  }

  // ----------------------------------------
  // 8. CICLO DI GIOCO
  // ----------------------------------------
  function loop(ts) {
    if (!active) return;
    const dt = overlay ? 0 : clamp((ts - lastT) / 1000 || 0, 0, 0.1);
    lastT = ts;
    clock += dt;

    if (phase === "fly" && now() > (map.survive ? SHOW_T : FLY_T)) setPhase("count");
    else if (phase === "count" && now() > COUNT_T - 0.8) {
      // Il VIA resta scritto mentre si corre già
      const keep = { ...holders };
      const s = stick;
      const p = pad;
      setPhase("race");
      Object.assign(holders, keep);
      stick = s;
      pad = p;
      say("VIA!", "#06d6a0", 0.8);
      sfx("go");
    } else if (phase === "death" && now() > A.DEATH_TIME) showResults();
    else if (phase === "crown" && now() >= T.LAND) {
      // la corona si posa: gong, boato e trombe
      once("land", T.LAND, () => {
        sfx("gong");
        sfx("boato");
        tune(tour.champion === me ? [523, 523, 523, 659, 784, 659, 784, 1047] : [392, 392, 494, 587, 784], 140, "square", 0.06);
      });
    } else if (phase === "board") {
      // un colpo per ogni colonna che sale, poi il verdetto
      const n = tour.board.rows.length;
      for (let i = 0; i < n; i++) once(`rise${i}`, T.riseAt(i, n), () => beep(220 + (n - i) * 70, 0.09, "square", 0.05));
      once("verdict", T.verdictAt(n), () => {
        sfx("boom");
        sfx(tour.board.mine ? "boato" : "lose");
      });
    } else if (phase === "wheel") {
      // un "tic" a ogni spicchio che passa sotto la freccia
      const slot = T.under(tour.spin, T.angle(tour.spin, now()));
      if (slot !== tour.slot) {
        tour.slot = slot;
        sfx("tick");
      }
      if (now() >= T.spinTime(tour.spin)) once("stop", T.spinTime(tour.spin), () => sfx(tour.spin.boss ? "roar" : "finish"));
      if (now() > T.spinTime(tour.spin) + T.HOLD) startRace();
    }
    if (phase === "race" && !overlay) {
      if (map.survive) stepSurvival(dt);
      else stepRace(dt);
    }

    const t = now();
    // Il browser può azzerare la tela (intoppo della scheda grafica, scheda lasciata in secondo
    // piano): l'ingrandimento va rimesso a ogni fotogramma, se no si disegna in un angolo e
    // il resto si riempie di scie
    c.setTransform(A.SCALE, 0, 0, A.SCALE, 0, 0);
    c.save();
    if (phase === "menu") drawMenu();
    else if (phase === "death") drawDeath(t);
    else if (phase === "results") drawResults(t);
    else if (phase === "wheel") T.drawWheel(KIT, tour, M.LIST, t);
    else if (phase === "board") T.drawBoard(KIT, tour, t);
    else if (phase === "crown") T.drawCrown(KIT, tour, t);
    else {
      // Telecamera
      if (phase !== "race") finale = 0;
      let show = null;
      map.intro = undefined;
      if (map.survive && phase === "fly") {
        map.intro = t;
        show = showCamera(t);
        cam.x = show.x;
        cam.y = show.y;
        cam.z = show.z;
        if (map.blocks) once("throw", 2.6, () => sfx("boom"));
        else if (map.boss) once("growl", 1.2, () => sfx("roar"));
        else {
          once("floor1", 1.5, () => sfx("tick"));
          once("floor0", 2.7, () => sfx("tick"));
        }
      } else if (map.survive) {
        const goal = pitAim(upright(race.me) ? race.me : standing()[0] || race.me);
        const k = phase === "count" ? 1 : Math.min(1, dt * 7);
        cam.x += (goal.x - cam.x) * k;
        cam.y += (goal.y - cam.y) * k;
        cam.z += (goal.z - cam.z) * Math.min(1, dt * 3);
      } else if (phase === "fly") {
        const k = ease(t / FLY_T);
        cam.y = (map.finish - 14) * (1 - k) + (race.me.y - BACK) * k;
        cam.x = map.pathX(cam.y + BACK) * (1 - k) + race.me.x * 0.6 * k;
        cam.z = CAM_Z + map.height(map.pathX(cam.y + BACK), cam.y + BACK);
      } else if (phase === "count") {
        cam.y = race.me.y - BACK;
        cam.x += (race.me.x * 0.6 - cam.x) * Math.min(1, dt * 4);
        cam.z = CAM_Z;
      } else {
        let who = race.me;
        if (who.time !== null) who = ranking().find((r) => r.time === null) || who;
        if (who.state !== "out") {
          // Guarda un po' avanti lungo la strada: così si vede dove gira
          const ahead = map.pointAt(who.prog + 8);
          const under = map.support(who.x, who.y, race.t);
          cam.y += (who.y - BACK - cam.y) * Math.min(1, dt * 9);
          // sulle strade larghe non lo perde mai di vista
          const aim = clamp(who.x * 0.62 + ahead.x * 0.38, who.x - 4, who.x + 4);
          cam.x += (aim - cam.x) * Math.min(1, dt * 5);
          if (under) cam.z += (CAM_Z + under.z - cam.z) * Math.min(1, dt * 3.5);
          // davanti all'Imperatore l'inquadratura cambia piano piano
          const there = map.emperor && who.y > map.emperor.y0 - 9 ? 1 : 0;
          finale += (there - finale) * Math.min(1, dt * 3);
        }
      }
      const tilt = finale * finale * (3 - 2 * finale);
      hor = show ? show.hor : map.survive ? pitCam().hor : (map.hor || HOR) + (HOR_END - HOR) * tilt;
      drop = DROP_END * tilt;
      drawScene(dt);
      if (phase === "fly") {
        // sotto, quando in alto c'è il gigante
        const y = map.blocks || map.boss ? 246 : 92;
        const about = { fossa: "Le mattonelle cadono: resta in piedi", paradiso: "Dio lancia i blocchi: non farti buttare giù", inferno: "Il demonio lancia i blocchi: occhio alla lava" }[map.id] || map.about || "Arriva in fondo prima degli altri";
        // quando la telecamera torna sui corridori la scritta lascia il posto
        c.save();
        if (map.blocks || map.boss) c.globalAlpha = 1 - between(t, 3.4, 3.9);
        A.title(c, map.name, 240, y, 30, GOLD);
        A.title(c, tour ? `${T.title(tour)}: ${T.goal(tour).toLowerCase()}` : about, 240, y + 20, 12, "#fdf3d3");
        c.restore();
      } else {
        if (map.survive) drawPitHud();
        else {
          drawHud();
          drawEmperorCall();
          drawTrainCall();
        }
        if (phase === "count") {
          const n = 3 - Math.floor(t / 0.8);
          once(`n${n}`, (3 - n) * 0.8, () => sfx("tick"));
          if (n > 0) A.title(c, String(n), 240, 74, 46 - ((t % 0.8) / 0.8) * 12, GOLD);
          if (tour) A.pill(c, `${T.title(tour)}: ${T.goal(tour).toLowerCase()}`, 200, 272, 11.5, "#fdf3d3", "rgba(26, 11, 16, 0.92)", "#c9962f");
        }
        drawToast();
      }
    }
    c.restore();

    if (overlay) dim(0.6);
    if (overlay === "quit") {
      drawPanel(80, 92, 320, 112);
      A.text(c, "IN PAUSA", 240, 118, 17, GOLD);
      A.text(c, tour ? "Se esci il torneo finisce qui" : "Se esci la gara finisce qui", 240, 138, 11, "#fdf3d3");
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      const first = buttons.find((b) => ["start", "again", "next", "stay", "ok", "go", "champ"].includes(b.id)) || buttons.find((b) => !b.disabled && b.id !== "quit");
      focusId = first ? first.id : "";
    }
    buttons.forEach(drawButton);
    updateHints();
    rafId = requestAnimationFrame(loop);
  }

  // Dice a touch_ux.js e music.js quali tasti accendere e se tacere
  function updateHints() {
    const running = (phase === "race" || phase === "count") && !overlay;
    const mode = running ? "race" : "menu";
    const quiet = phase === "death" ? "1" : "";
    if (canvas.dataset.mode !== mode) canvas.dataset.mode = mode;
    if (canvas.dataset.quiet !== quiet) canvas.dataset.quiet = quiet;
    const push = map && map.slide ? "SPINTA" : "TUFFO";
    if (canvas.dataset.push !== push) canvas.dataset.push = push;
  }

  // ----------------------------------------
  // 9. APERTURA E CHIUSURA (mette in pausa game.js senza toccarlo)
  // ----------------------------------------
  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    for (const k in inputDown) inputDown[k] = false;
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openCorsa() {
    if (active) return;
    initAudio();
    dialogue.active = false;
    gameStarted = false;
    clearRpgInputs();
    active = true;
    me = window.ONLINE ? ONLINE.getCharacter() : "nick";
    bots = clamp(bots, 1, Math.max(1, botPool().length));
    race = null;
    overlay = "";
    lastT = performance.now();
    setPhase("menu");
    canvas.style.display = "block";
    updateHints();
    rafId = requestAnimationFrame(loop);
  }

  function closeCorsa() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(rafId);
    releaseAll();
    canvas.style.display = "none";
    clearRpgInputs();
    gameStarted = true;
  }

  // Stanza chiusa o personaggio preso da un altro
  window.addEventListener("online-room-closed", closeCorsa);

  // ----------------------------------------
  // 10. CANCELLO I
  // ----------------------------------------
  EXTRA.setInteract("colosseo", "cancello_arena_1", (game) => {
    if (!isOnline() && state.party.length === 0) {
      game.say("CANCELLO I", [
        "Dietro le sbarre qualcosa ruggisce. E sembra avere fame.",
        "Da solo non c'è gusto: torna con almeno un amico della compagnia, oppure entra in ONLINE dal titolo."
      ]);
      return;
    }
    game.ask("CANCELLO I • AI LEONI!", "Corse a ostacoli piene di trappole. L'ultimo che arriva è la cena.", [
      { text: "Entro nell'arena", action: openCorsa },
      {
        text: "Come si gioca?",
        action: () => game.say("CANCELLO I • AI LEONI!", [
          "Corsa a ostacoli: ti muovi, salti e ti tuffi. Se cadi in acqua riparti dall'ultima bandierina.",
          "Otto piste: Colosseo, Vallà, Vedelago, Riese, La Fossa, Paradiso, Inferno e Il Grappa. In più L'Alieno, la finale del Torneo.",
          "Chi arriva primo vince l'alloro. Chi arriva ultimo viene giustiziato alla romana.",
          "Nel Torneo la ruota sceglie la pista, a ogni turno gli ultimi escono e chi vince la finale è incoronato."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.CORSA = {
    open: openCorsa,
    close: closeCorsa,
    isOpen: () => active,
    getState: () => ({ phase, race, map, tour, overlay, focusId, t: now(), cam })
  };
})();
