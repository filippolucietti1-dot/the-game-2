// ==========================================
// EXTRA/MINIGAME_MORITURI.JS - "Morituri" nel Colosseo (Cancello I)
// Sfide brevissime estratte da una ruota, uguali per tutti: il peggiore perde una vita,
// chi le finisce viene giustiziato alla romana, l'ultimo in piedi vince.
// Per adesso si gioca contro il computer. Le sfide stanno in morituri_sfide.js.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.MORITURI_ART || !window.MORITURI_SFIDE) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const A = MORITURI_ART;
  const S = MORITURI_SFIDE;
  const { W, H, GOLD, INK, clamp, ease, between } = A;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const INTRO_T = 3.2;
  const WHEEL_T = 3;
  const BRIEF_T = 3.4;
  const RESULT_T = 5.5;
  const MAX_LEVEL = 5;
  const EPITAPHS = [
    "Aveva detto: «tanto è facile».",
    "Lascia un paio di sandali quasi nuovi.",
    "Il pubblico chiede se c'è il bis.",
    "Il Don sta già arrivando.",
    "Ai posteri l'ardua sentenza. Al leone il resto.",
    "Era arrivato per lo spritz.",
    "Veni, vidi... e basta.",
    "Il Comune declina ogni responsabilità.",
    "Alea iacta est. Male, ma iacta.",
    "In cassa ha lasciato da pagare due caffè."
  ];

  const canvas = document.createElement("canvas");
  canvas.id = "morituriCanvas";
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
  let bots = 3;
  let phase = "menu";     // menu | train | intro | wheel | brief | play | results | death | end | trainEnd
  let since = 0;          // clock all'inizio della fase
  let overlay = "";       // "" | "help" | "quit"
  let focusId = "";
  let match = null;
  let round = null;       // { def, seed, level, game, t0, results }
  let training = null;    // { id, level } quando sono in allenamento
  let trainLevel = 0;
  let trainPage = 0;
  let deathShow = null;   // { list, i, def, from }
  let deathBag = [];
  let bits = [];
  const cues = new Set();

  const now = () => clock - since;
  const nameOf = (id) => (FRIENDS_DB[id] || NICK_PROFILE).name;
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());
  const mine = () => match && match.players.find((p) => p.id === me);
  const alive = () => match.players.filter((p) => p.lives > 0);

  function setPhase(p) {
    phase = p;
    since = clock;
    focusId = "";
    cues.clear();
    clearInput();
  }

  // Esegue qualcosa una volta sola quando la fase arriva a quel secondo
  function once(key, at, work) {
    if (now() < at || cues.has(key)) return;
    cues.add(key);
    work();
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

  // Soffio di rumore filtrato: folla, polvere, acqua, colpi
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
    tick: () => beep(620, 0.03, "square", 0.03),
    go: () => tune([880, 1175], 50),
    good: () => tune([659, 880, 1175], 65),
    good1: () => beep(880, 0.06),
    bad: () => tune([220, 165], 110, "sawtooth", 0.045),
    coin: () => tune([988, 1319], 55, "square", 0.04),
    thud: () => beep(140, 0.05, "triangle", 0.08),
    clank: () => { beep(1250, 0.04, "square", 0.03); beep(310, 0.05, "triangle", 0.07); },
    slash: () => { noise(0.18, 3200, 900, 0.2); beep(1500, 0.05, "sawtooth", 0.03); },
    launch: () => noise(0.35, 500, 2600, 0.2),
    break: () => { noise(0.28, 1800, 300, 0.3); beep(180, 0.12, "square", 0.05); },
    trot: () => beep(95, 0.03, "triangle", 0.06),
    hurt: () => { beep(150, 0.12, "sawtooth", 0.05); noise(0.12, 700, 250, 0.15); },
    gong: () => { beep(131, 0.7, "triangle", 0.1); beep(196, 0.5, "sine", 0.06); },
    drum: (note) => { beep(note, 0.2, "triangle", 0.12); beep(note / 2, 0.24, "sine", 0.1); },
    cheer: () => noise(1.3, 700, 1100, 0.16),
    boo: () => noise(1.1, 420, 200, 0.18),
    roar: () => { noise(0.8, 260, 110, 0.4); beep(92, 0.55, "sawtooth", 0.06); },
    crunch: () => { noise(0.12, 900, 300, 0.3); setTimeout(() => { if (active) noise(0.12, 800, 260, 0.3); }, 170); },
    burp: () => { beep(98, 0.22, "sawtooth", 0.06); setTimeout(() => { if (active) beep(74, 0.28, "sawtooth", 0.06); }, 130); },
    fall: () => [900, 760, 630, 520, 420, 330, 250].forEach((f, i) => setTimeout(() => { if (active) beep(f, 0.09, "sine", 0.06); }, i * 80)),
    boom: () => { noise(0.5, 300, 60, 0.5); beep(65, 0.35, "triangle", 0.14); },
    ding: () => beep(1760, 0.3, "sine", 0.06),
    snort: () => noise(0.25, 900, 500, 0.22),
    step: () => { beep(58, 0.16, "triangle", 0.14); noise(0.12, 200, 80, 0.2); },
    splash: () => noise(0.6, 1500, 400, 0.32)
  };
  const sfx = (name, arg) => { if (SFX[name]) SFX[name](arg); };

  // ----------------------------------------
  // 3. PARTITA
  // ----------------------------------------
  // Nella Storia combattono solo gli amici già trovati
  function botPool() {
    return IDS.filter((id) => id !== me && (isOnline() || state.party.includes(id)));
  }

  function lineup() {
    return [me, ...botPool().slice(0, bots)];
  }

  const newSeed = () => (Math.random() * 4294967296) >>> 0;

  function startMatch() {
    const ids = lineup();
    const lives = ids.length >= 5 ? 2 : 3;
    match = {
      maxLives: lives,
      round: 0,
      bag: [],
      // Gli avversari non sono tutti uguali: in ogni partita c'è chi è forte e chi no
      players: ids.map((id) => ({ id, cpu: id !== me, skill: 0.15 + Math.random() * 0.75, lives, place: 0 })),
      deaths: 0
    };
    training = null;
    bits = [];
    setPhase("intro");
    sfx("gong");
  }

  // Le sfide escono tutte una volta prima di ripetersi
  function drawChallenge() {
    if (match.bag.length === 0) {
      const last = round && round.def.id;
      match.bag = A.makeRng(newSeed()).shuffle(S.LIST.map((d) => d.id));
      if (match.bag[match.bag.length - 1] === last) match.bag.unshift(match.bag.pop());
    }
    return match.bag.pop();
  }

  function nextRound() {
    match.round++;
    const def = S.get(drawChallenge());
    const rng = A.makeRng(newSeed());
    const others = rng.shuffle(S.LIST.filter((d) => d !== def)).slice(0, 9);
    const wheel = rng.shuffle([def, ...others]);
    round = {
      def, seed: newSeed(), level: Math.min(MAX_LEVEL, Math.floor((match.round - 1) / 2)),
      wheel, slot: wheel.indexOf(def), wobble: rng.range(-0.3, 0.3), game: null, results: null
    };
    setPhase("wheel");
  }

  function startTraining(id) {
    training = { id, level: trainLevel };
    round = { def: S.get(id), seed: newSeed(), level: trainLevel, game: null, results: null };
    setPhase("brief");
  }

  function startPlay() {
    round.game = round.def.create({ rng: A.makeRng(round.seed), level: round.level, me, sfx });
    setPhase("play");
    sfx("gong");
  }

  function botResult(skill) {
    return round.def.bot(A.makeRng(newSeed()), skill, round.level, round.seed);
  }

  function endPlay() {
    const mineRes = round.game ? round.game.result() : null;
    if (training) {
      round.results = [
        { id: me, ...mineRes },
        ...[["COMPUTER SCARSO", 0.15], ["COMPUTER MEDIO", 0.5], ["COMPUTER FORTE", 0.9]].map(([name, skill]) => ({ name, ...botResult(skill) }))
      ].sort((a, b) => b.score - a.score);
      setPhase("trainEnd");
      return;
    }
    const list = alive().map((p) => ({ id: p.id, before: p.lives, ...(p.cpu ? botResult(p.skill) : mineRes) }));
    list.sort((a, b) => b.score - a.score);
    const worst = list[list.length - 1].score;
    const tie = list.every((r) => Math.abs(r.score - worst) < 1e-6);
    list.forEach((r) => { r.lost = !tie && Math.abs(r.score - worst) < 1e-6; });
    round.results = list;
    round.tie = tie;
    // Chi esce insieme prende lo stesso posto
    const left = list.filter((r) => !(r.lost && r.before === 1)).length;
    list.forEach((r) => {
      if (!r.lost) return;
      const p = match.players.find((q) => q.id === r.id);
      p.lives--;
      if (p.lives === 0) p.place = left + 1;
    });
    setPhase("results");
  }

  function afterResults() {
    const dead = round.results.filter((r) => r.lost && r.before === 1).map((r) => r.id);
    if (dead.length) showDeaths(dead, "match");
    else nextRound();
  }

  function pickDeath() {
    if (deathBag.length === 0) deathBag = A.makeRng(newSeed()).shuffle(A.DEATHS);
    return deathBag.pop();
  }

  function showDeaths(list, from) {
    deathShow = { list, i: 0, from, def: null, line: "" };
    nextDeath();
  }

  function nextDeath() {
    if (deathShow.i >= deathShow.list.length) {
      if (deathShow.from === "train") setPhase("train");
      else if (alive().length <= 1) finishMatch();
      else nextRound();
      return;
    }
    deathShow.id = deathShow.list[deathShow.i++];
    deathShow.def = pickDeath();
    deathShow.line = EPITAPHS[Math.floor(Math.random() * EPITAPHS.length)];
    deathShow.theme = ["giorno", "tramonto", "notte"][Math.floor(Math.random() * 3)];
    setPhase("death");
  }

  function finishMatch() {
    const w = alive()[0];
    if (w) w.place = 1;
    bits = [];
    setPhase("end");
    sfx("cheer");
    tune(w && w.id === me ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587, 784], 110);
  }

  // Sono morto e non voglio guardare: gli altri finiscono in un attimo
  function skipToEnd() {
    let guard = 0;
    while (alive().length > 1 && guard++ < 200) {
      match.round++;
      round = { def: S.get(drawChallenge()), seed: newSeed(), level: Math.min(MAX_LEVEL, Math.floor((match.round - 1) / 2)) };
      const list = alive().map((p) => ({ p, score: botResult(p.skill).score }));
      const worst = Math.min(...list.map((r) => r.score));
      const lost = list.filter((r) => r.score - worst < 1e-6);
      if (lost.length === list.length) continue;
      lost.forEach((r) => { r.p.lives--; });
      const left = alive().length;
      lost.forEach((r) => { if (r.p.lives === 0) r.p.place = left + 1; });
    }
    finishMatch();
  }

  // ----------------------------------------
  // 4. COMANDI
  // ----------------------------------------
  const input = { held: {}, hit: new Set(), taps: [], count: 0 };
  const holders = {};       // da dove arriva ogni direzione tenuta premuta: tasti, croce, dita

  function clearInput() {
    input.hit.clear();
    input.taps = [];
    input.count = 0;
  }

  function releaseAll() {
    Object.keys(holders).forEach((k) => delete holders[k]);
    input.held = {};
  }

  function refreshHeld() {
    input.held = {};
    Object.values(holders).forEach((a) => { input.held[a] = true; });
  }

  function pressPlay(action, source) {
    input.hit.add(action);
    if (action === "a") input.count++;
    if (source) {
      holders[source] = action;
      refreshHeld();
    }
  }

  function release(source) {
    if (!(source in holders)) return;
    delete holders[source];
    refreshHeld();
  }

  const btn = (id, label, x, y, w, h, tone, action, extra = {}) => ({ id, label, x, y, w, h, tone, action, ...extra });

  function getButtons() {
    if (overlay === "help") return [btn("ok", "HO CAPITO", 170, 244, 140, 30, "green", () => { overlay = ""; })];
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 98, 156, 134, 34, "green", () => { overlay = ""; }),
        btn("leave", "ESCO", 248, 156, 134, 34, "red", () => {
          overlay = "";
          if (training) {
            setPhase("train");
          } else {
            match = null;
            setPhase("menu");
          }
        })
      ];
    }
    const quit = btn("quit", "ESCI", 428, 6, 46, 20, "red", askQuit);
    if (phase === "menu") {
      const pool = botPool().length;
      return [
        btn("quit", "ESCI", 420, 8, 52, 24, "red", closeMorituri),
        btn("help", "?", 8, 8, 28, 24, "blue", () => { overlay = "help"; }),
        btn("less", "− COMPUTER", 16, 206, 108, 30, "blue", () => { bots--; }, { disabled: bots <= 1 }),
        btn("more", "+ COMPUTER", 130, 206, 108, 30, "blue", () => { bots++; }, { disabled: bots >= pool }),
        btn("train", "ALLENAMENTO", 16, 244, 222, 34, "gold", () => setPhase("train")),
        btn("start", "INIZIA!", 250, 206, 214, 72, "green", startMatch)
      ];
    }
    if (phase === "train") {
      const page = S.LIST.slice(trainPage * 10, trainPage * 10 + 10);
      const pages = Math.ceil(S.LIST.length / 10);
      const list = page.map((d, i) => btn(`t_${d.id}`, d.name, 10 + (i % 5) * 93, 44 + Math.floor(i / 5) * 98, 88, 92, "card", () => startTraining(d.id), { icon: d.id }));
      list.push(btn("back", "INDIETRO", 10, 246, 104, 32, "dark", () => setPhase("menu")));
      list.push(btn("speed", `VELOCITÀ ${trainLevel + 1}`, 122, 246, 116, 32, "blue", () => { trainLevel = (trainLevel + 1) % (MAX_LEVEL + 1); }));
      list.push(btn("deaths", "UNA MORTE", 246, 246, 112, 32, "red", () => showDeaths([A.makeRng(newSeed()).pick(IDS)], "train")));
      if (pages > 1) list.push(btn("page", `PAG. ${trainPage + 1}/${pages}`, 366, 246, 104, 32, "gold", () => { trainPage = (trainPage + 1) % pages; }));
      return list;
    }
    if (phase === "trainEnd") {
      return [
        btn("other", "ALTRA SFIDA", 90, 240, 144, 34, "blue", () => setPhase("train")),
        btn("again", "RIPROVA", 246, 240, 144, 34, "green", () => startTraining(training.id))
      ];
    }
    if (phase === "results") {
      const list = [quit];
      if (now() > 1.7) {
        const p = mine();
        if (p.lives <= 0 && alive().length > 1 && !round.results.some((r) => r.id === me)) {
          list.push(btn("skip", "SALTA ALLA FINE", 84, 250, 164, 30, "gold", skipToEnd));
          list.push(btn("next", "AVANTI", 260, 250, 136, 30, "green", afterResults));
        } else list.push(btn("next", "AVANTI", 172, 250, 136, 30, "green", afterResults));
      }
      return list;
    }
    if (phase === "death") return now() > 1 ? [btn("next", "SALTA", 412, 254, 60, 26, "dark", nextDeath)] : [];
    if (phase === "end") {
      return now() > 1.6 ? [
        btn("menu", "MENU", 248, 246, 100, 34, "blue", () => {
          match = null;
          setPhase("menu");
        }),
        btn("again", "RIVINCITA", 356, 246, 114, 34, "green", startMatch)
      ] : [];
    }
    // Sono già morto: posso non guardare il resto
    if (phase === "wheel" && mine().lives <= 0) return [quit, btn("skip", "SALTA ALLA FINE", 340, 250, 132, 30, "gold", skipToEnd)];
    return [quit]; // intro, ruota, istruzioni, sfida
  }

  function press(id) {
    const b = getButtons().find((q) => q.id === id);
    if (!b || b.disabled) return;
    beep(660, 0.04);
    b.action();
  }

  function askQuit() {
    overlay = "quit";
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

  // true quando i tasti servono alla sfida e non ai bottoni
  const inGame = () => phase === "play" && !overlay;

  function handle(action) {
    if (action === "a") {
      if (focusId && focusId !== "quit") press(focusId);
      else if (focusId === "quit" && phase === "menu") press("quit");
    } else if (action === "b") {
      if (overlay) overlay = "";
      else if (phase === "menu") closeMorituri();
      else if (phase === "train") setPhase("menu");
      else if (phase === "trainEnd") setPhase("train");
      else if (phase === "death") {
        if (now() > 1) nextDeath();
      } else if (phase === "end") press("menu");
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
    if (inGame() && action !== "b") pressPlay(action, `key_${e.code}`);
    else handle(action);
  }, true);
  window.addEventListener("keyup", (e) => {
    if (!active) return;
    release(`key_${e.code}`);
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
      if (inGame() && action !== "b") pressPlay(action, `pad_${action}`);
      else handle(action);
    }, true);
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => el.addEventListener(type, () => {
      if (!active) return;
      el.classList.remove("active");
      release(`pad_${action}`);
    }, true));
  });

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
    if (!inGame()) return;
    const mode = round.def.touch;
    if (mode === "a") pressPlay("a");
    else if (mode === "sides") pressPlay(pt.x < W / 2 ? "left" : "right", `finger_${e.pointerId}`);
    else if (mode === "dirs") pressPlay(pt.y < 128 && Math.abs(pt.x - W / 2) < 130 ? "up" : pt.x < W / 2 ? "left" : "right");
    else input.taps.push(pt);
  });
  // Il dito che scivola dall'altra parte cambia direzione
  canvas.addEventListener("pointermove", (e) => {
    const key = `finger_${e.pointerId}`;
    if (!active || !(key in holders)) return;
    holders[key] = toCanvas(e).x < W / 2 ? "left" : "right";
    refreshHeld();
  });
  ["pointerup", "pointercancel"].forEach((type) => window.addEventListener(type, (e) => { if (active) release(`finger_${e.pointerId}`); }));
  window.addEventListener("blur", () => { if (active) releaseAll(); });
  document.addEventListener("visibilitychange", () => {
    if (!active || !document.hidden) return;
    releaseAll();
    if (["play", "brief", "wheel"].includes(phase) && !overlay) askQuit(); // telefono bloccato a metà sfida: pausa
  });

  // ----------------------------------------
  // 5. DISEGNO
  // ----------------------------------------
  const TONES = {
    green: ["#0a9d74", "#06d6a0", "#065f46"], red: ["#b3273f", "#ef476f", "#651427"],
    gold: ["#c4851a", "#ffd166", "#6e4a06"], blue: ["#22618f", "#4cc9f0", "#143a57"],
    dark: ["#3b3040", "#8d99ae", "#1a1420"], card: ["#5a2a2c", "#c9962f", "#2a1014"]
  };

  function drawButton(b) {
    const [base, light, dark] = TONES[b.disabled ? "dark" : b.tone];
    const on = b.id === focusId && !b.disabled;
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
    if (b.icon) {
      A.ellipse(c, b.x + b.w / 2, b.y + 36, 29, 29, on ? "#f2c879" : "#e0b36a");
      A.ellipse(c, b.x + b.w / 2, b.y + 36, 26, 26, "#f7e2b4");
      A.drawIcon(c, b.icon, b.x + b.w / 2, b.y + 36, 22);
      wrap(b.label, b.x + b.w / 2, b.y + 76, 9, b.w - 6, 10, "#fdf3d3");
    } else {
      const size = b.h >= 60 ? 26 : b.h >= 34 ? 14 : b.h >= 28 ? 12 : 11;
      A.text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 - 1 + size * 0.34, size, "#fdfcf8", "center", b.w - 8);
    }
    c.restore();
  }

  // Testo su più righe, centrato
  function wrap(str, x, y, size, maxW, lineH, color) {
    c.font = `bold ${size}px 'Courier New', Courier, monospace`;
    const lines = [""];
    str.split(" ").forEach((word) => {
      const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (c.measureText(next).width > maxW && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = next;
    });
    lines.forEach((l, i) => A.text(c, l, x, y + i * lineH, size, color, "center", maxW));
    return lines.length;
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

  function drawLives(x, y, lives, max, s = 1, lostK = 0) {
    for (let i = 0; i < max; i++) {
      const px = x + (i - (max - 1) / 2) * 13 * s;
      const breaking = lostK > 0 && i === lives;
      if (breaking && lostK < 1) {
        // Il cuore perso si gonfia e cade
        A.drawHeart(c, px, y, s, false);
        c.save();
        c.globalAlpha = 1 - lostK;
        A.drawHeart(c, px, y + lostK * lostK * 16, s * (1 + Math.sin(lostK * Math.PI) * 0.7), true);
        c.restore();
      } else A.drawHeart(c, px, y, s, i < lives);
    }
  }

  function drawSeats(ids, y, info) {
    const step = Math.min(66, 440 / ids.length);
    ids.forEach((id, i) => {
      const x = 240 + (i - (ids.length - 1) / 2) * step;
      A.drawPortrait(c, id, x, y, 20, { ring: id === me ? "#06d6a0" : "#c9962f" });
      A.text(c, nameOf(id).toUpperCase(), x, y + 34, 10, "#fdfcf8", "center", 58);
      info(id, x, y + 45);
    });
  }

  function drawMenu(t) {
    A.drawArena(c, "tramonto", clock, 0.25);
    dim(0.35);
    A.drawSword(c, 72, 64, 1.25, 0.9);
    A.drawSword(c, 408, 64, 1.25, -0.9);
    A.title(c, "MORITURI", 240, 52, 46, GOLD);
    A.title(c, "CHI PERDE MUORE. ALLA ROMANA.", 240, 74, 11.5, "#fdf3d3");
    drawPanel(16, 86, 448, 110);
    const ids = lineup();
    drawSeats(ids, 118, (id, x, y) => A.text(c, id === me ? "TU" : "COMPUTER", x, y, 8, id === me ? "#06d6a0" : "#b9a9b4", "center", 58));
    A.text(c, `${ids.length} gladiatori, ${ids.length >= 5 ? 2 : 3} vite a testa, ${S.LIST.length} sfide nella ruota`, 240, 186, 10.5, "#fdf3d3");
    if (window.ONLINE && ONLINE.getRoom()) A.pill(c, "Contro gli amici arriva presto: per ora c'è il computer", 240, 90, 9, GOLD, "#1a0b10", "#c9962f");
  }

  function drawTrain() {
    A.drawArena(c, "tramonto", clock, 0);
    dim(0.62);
    A.title(c, "ALLENAMENTO", 240, 30, 24, GOLD);
  }

  // Saracinesca che si alza sui gladiatori schierati
  function drawIntro(t) {
    A.drawArena(c, "tramonto", clock, between(t, 1.2, 2) * 0.9);
    const ids = match.players.map((p) => p.id);
    const gap = Math.min(64, 400 / ids.length);
    ids.forEach((id, i) => {
      const x = 240 + (i - (ids.length - 1) / 2) * gap;
      A.shadow(c, x, 250, 19);
      A.drawHero(c, id, x, 250 - Math.abs(Math.sin(t * 7 + i)) * 5 * between(t, 1.5, 1.9), 1.9);
      A.drawSword(c, x + 20, 226, 0.8, 0.35);
    });
    const up = ease(between(t, 0.35, 1.5));
    const y = -up * (H + 30);
    c.save();
    c.translate(0, y);
    c.fillStyle = "#0e080d";
    c.globalAlpha = 0.55 * (1 - up);
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
    const bar = (x, yy, w, h) => {
      c.fillStyle = INK;
      c.fillRect(x, yy, w, h);
      c.fillStyle = "#59616b";
      c.fillRect(x + 1.5, yy, w - 3, h);
      c.fillStyle = "#9aa5b1";
      c.fillRect(x + 2.5, yy, 2.5, h);
    };
    for (let yy = 26; yy < H; yy += 58) {
      c.fillStyle = INK;
      c.fillRect(0, yy, W, 13);
      c.fillStyle = "#59616b";
      c.fillRect(0, yy + 1.5, W, 10);
      c.fillStyle = "#8b949e";
      c.fillRect(0, yy + 2.5, W, 2.5);
    }
    for (let x = 12; x < W; x += 44) {
      bar(x, -10, 13, H + 8);
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x, H - 4);
      c.lineTo(x + 13, H - 4);
      c.lineTo(x + 6.5, H + 20);
      c.fill();
      for (let yy = 26; yy < H; yy += 58) A.ellipse(c, x + 6.5, yy + 6.5, 3.5, 3.5, "#c9962f");
    }
    c.restore();
    const pop = clamp((t - 1) / 0.22, 0, 1) * (1 + Math.max(0, 1.4 - t) * 0.35);
    if (pop > 0.05 && t < INTRO_T - 0.1) {
      A.title(c, "MORITURI", 240, 116, 56 * pop, GOLD);
      if (t > 1.5) A.pill(c, `${ids.length} ENTRANO, UNO SOLO ESCE`, 240, 146, 13, "#fdf3d3", "rgba(26, 11, 16, 0.9)", "#c9962f");
    }
    once("clank", 0.35, () => sfx("break"));
    once("cheer", 1.4, () => sfx("cheer"));
  }

  const SLICES = ["#8f1d2c", "#c9962f", "#135d82", "#e0a458", "#5a2e8c", "#c1121f", "#0a6b50", "#d99a1c", "#22618f", "#a34a22"];

  function drawWheel(t) {
    A.drawArena(c, "giorno", clock, 0.15 + between(t, 2.2, 2.4) * 0.6);
    dim(0.38);
    const n = round.wheel.length;
    const arc = A.TAU / n;
    const k = between(t, 0.15, 2.25);
    const spin = 1 - (1 - k) ** 3;
    const angle = -Math.PI / 2 - (round.slot + 0.5 + round.wobble) * arc - A.TAU * 4 * (1 - spin);
    const cx = 240;
    const cy = 168;
    const r = 96;
    const notch = Math.floor(angle / arc);
    if (notch !== round.notch && k > 0 && k < 1) sfx("tick");
    round.notch = notch;
    A.ellipse(c, cx, cy + 7, r + 12, r + 12, "rgba(10, 4, 8, 0.5)");
    A.ellipse(c, cx, cy, r + 11, r + 11, INK);
    A.ellipse(c, cx, cy, r + 9, r + 9, "#8a5a36");
    A.ellipse(c, cx, cy, r + 2, r + 2, INK);
    round.wheel.forEach((d, i) => {
      const a = angle + i * arc;
      c.fillStyle = SLICES[i % SLICES.length];
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, r, a, a + arc);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(29, 30, 44, 0.8)";
      c.lineWidth = 2;
      c.stroke();
      c.save();
      c.translate(cx, cy);
      c.rotate(a + arc / 2);
      c.translate(r * 0.7, 0);
      c.rotate(Math.PI / 2);
      A.ellipse(c, 0, 0, 20, 20, "rgba(29, 30, 44, 0.45)");
      A.ellipse(c, 0, 0, 18, 18, "#f7e2b4");
      A.drawIcon(c, d.id, 0, 0, 15);
      c.restore();
    });
    for (let i = 0; i < 20; i++) {
      const a = angle + (i * A.TAU) / 20;
      A.ellipse(c, cx + Math.cos(a) * (r + 5.5), cy + Math.sin(a) * (r + 5.5), 2.2, 2.2, i % 2 ? GOLD : "#fdf3d3");
    }
    A.ellipse(c, cx, cy, 20, 20, INK);
    A.ellipse(c, cx, cy, 17, 17, "#c9962f");
    A.drawStar(c, cx, cy, 11, "#fdf3d3");
    // Lancetta: un gladio che punta la fetta estratta
    A.drawSword(c, cx, cy - r - 34, 1.05, Math.PI + (k < 1 && k > 0 ? Math.sin(t * 60) * 0.05 * (1 - k) : 0));

    // Chi è ancora vivo, ai lati della ruota
    match.players.forEach((p, i) => {
      const left = i % 2 === 0;
      const row = Math.floor(i / 2);
      const x = left ? 46 : 434;
      const y = 62 + row * 56;
      A.drawPortrait(c, p.id, x, y, 16, { ring: p.id === me ? "#06d6a0" : "#c9962f", dim: p.lives <= 0 });
      if (p.lives > 0) drawLives(x, y + 27, p.lives, match.maxLives, 0.75);
      else A.pill(c, "MORTO", x, y + 27, 9, "#ff8c8c", "rgba(26, 11, 16, 0.92)", "#ef476f");
    });
    A.pill(c, `SFIDA ${match.round}`, 240, 16, 13, "#fdf3d3", "rgba(26, 11, 16, 0.92)", "#c9962f");
    if (k >= 1) {
      once("land", 0, () => {
        sfx("good");
        for (let i = 0; i < 26; i++) spark(cx, cy - r, 190);
      });
      const pop = 1 + Math.max(0, 0.15 - (t - 2.25)) * 2;
      A.title(c, round.def.name, 240, 178, 30 * pop, GOLD, 440);
    }
  }

  function drawKeyHint(def, x, y) {
    // I tasti che servono, disegnati
    const keys = def.keys;
    const w = keys.length * 26;
    keys.forEach((k, i) => {
      const px = x - w / 2 + 13 + i * 26;
      if (k === "a") {
        A.ellipse(c, px, y + 1.5, 11, 11, "#651427");
        A.ellipse(c, px, y, 11, 11, "#ef476f");
        A.text(c, "A", px, y + 4.5, 13, "#fdfcf8");
      } else {
        c.fillStyle = "#14151f";
        A.roundRect(c, px - 11, y - 9, 22, 22, 4);
        c.fill();
        c.fillStyle = "#4a4f6d";
        A.roundRect(c, px - 11, y - 11, 22, 22, 4);
        c.fill();
        A.drawPointer(c, px, y, 6, k, "#fdfcf8");
      }
    });
  }

  function drawBrief(t) {
    A.drawArena(c, round.def.theme, clock, 0.2);
    dim(0.45);
    const k = ease(t / 0.25);
    c.save();
    c.translate(240, 132);
    c.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k);
    c.globalAlpha = k;
    c.translate(-240, -132);
    drawPanel(44, 40, 392, 156);
    A.ellipse(c, 100, 112, 42, 42, "#c9962f");
    A.ellipse(c, 100, 112, 39, 39, "#f7e2b4");
    A.drawIcon(c, round.def.id, 100, 112, 32);
    A.text(c, round.def.name, 288, 76, 21, GOLD, "center", 270);
    const lines = wrap(round.def.how, 288, 98, 12.5, 266, 16, "#fdfcf8");
    drawKeyHint(round.def, 288, 112 + lines * 16);
    A.text(c, round.def.touch === "a" ? "oppure tocca lo schermo" : round.def.touch === "sides" ? "oppure tieni premuto a destra o sinistra" : "oppure tocca lo schermo dal lato giusto", 288, 184, 9, "#b9a9b4", "center", 270);
    c.restore();
    const left = BRIEF_T - t;
    if (left < 1.8) {
      const n = Math.max(1, Math.ceil(left / 0.6));
      const f = 1 - ((left / 0.6) % 1);
      A.title(c, String(n), 240, 250, 44 + (1 - f) * 18, "#ff5a3c");
      once(`n${n}`, 0, () => beep(n === 1 ? 660 : 440, 0.08));
    } else if (round.level > 0) A.pill(c, `VELOCITÀ ${round.level + 1}`, 240, 224, 12, "#fdf3d3", "rgba(26, 11, 16, 0.9)", "#ef476f");
  }

  function drawPlay(t) {
    const g = round.game;
    A.drawArena(c, round.def.theme, clock, 0.35 + 0.35 * Math.min(1, t / g.dur));
    g.draw(c, t);
    c.fillStyle = "rgba(26, 11, 16, 0.88)";
    c.fillRect(0, 0, W, 30);
    A.drawPortrait(c, me, 17, 15, 10, { ring: "#06d6a0" });
    if (match && !training) drawLives(54, 16, mine().lives, match.maxLives, 0.9);
    else A.text(c, "PROVA", 34, 19, 11, "#fdf3d3", "left");
    A.text(c, round.def.name, 240, 19, 13, GOLD, "center", 230);
    const left = clamp(1 - t / g.dur, 0, 1);
    c.fillStyle = "#3a1c26";
    c.fillRect(0, 28, W, 4);
    c.fillStyle = left > 0.35 ? "#06d6a0" : left > 0.15 ? GOLD : "#ef476f";
    c.fillRect(0, 28, W * left, 4);
  }

  function drawResults(t) {
    A.drawArena(c, "giorno", clock, t > 1.2 ? 0.8 : 0.2);
    dim(0.5);
    A.title(c, round.def.name, 240, 28, 18, GOLD, 360);
    const list = round.results;
    const rowH = Math.min(34, 200 / list.length);
    const top = 44 + (200 - rowH * list.length) / 2;
    list.forEach((r, i) => {
      // Entrano dall'ultimo al primo, così la suspense resta fino in fondo
      const show = ease((t - 0.1 - i * 0.07) / 0.2);
      if (show <= 0) return;
      const y = top + i * rowH;
      const x = 54 + (1 - show) * 60;
      const bad = r.lost && t > 1;
      const shake = bad && t < 1.4 ? Math.sin(t * 70) * 3 : 0;
      c.save();
      c.globalAlpha = show;
      c.translate(shake, 0);
      c.fillStyle = bad ? "rgba(140, 20, 38, 0.95)" : i === 0 ? "rgba(92, 66, 12, 0.95)" : "rgba(26, 11, 16, 0.9)";
      A.roundRect(c, x, y, 372, rowH - 3, 5);
      c.fill();
      if (r.id === me) {
        c.strokeStyle = "#06d6a0";
        c.lineWidth = 1.5;
        c.stroke();
      }
      const mid = y + (rowH - 3) / 2;
      A.drawPortrait(c, r.id, x + 22, mid, Math.min(12, rowH / 2 - 3.5), { ring: r.id === me ? "#06d6a0" : "#c9962f" });
      A.text(c, nameOf(r.id).toUpperCase(), x + 44, mid + 4.5, 13, "#fdfcf8", "left", 80);
      A.text(c, r.label, x + 212, mid + 4.5, 12.5, i === 0 ? GOLD : "#fdf3d3", "center", 160);
      drawLives(x + 336, mid + 1, r.lost ? (t > 1 ? r.before - 1 : r.before) : r.before, match.maxLives, 0.9, r.lost ? clamp((t - 1) / 0.6, 0, 1) : 0);
      c.restore();
    });
    once("hit", 1, () => {
      if (round.tie) sfx("ding");
      else {
        sfx("break");
        sfx(round.results.some((r) => r.lost && r.id === me) ? "boo" : "cheer");
      }
    });
    if (round.tie && t > 1) A.pill(c, "PAREGGIO: NON MUORE NESSUNO", 240, 36, 12, "#06d6a0", "rgba(26, 11, 16, 0.95)", "#06d6a0");
  }

  function drawDeath(t) {
    const d = deathShow.def;
    A.drawArena(c, deathShow.theme, clock, t > 1.5 ? 1 : 0.5);
    d.draw(c, t, deathShow.id);
    const pop = clamp(t / 0.2, 0, 1);
    c.fillStyle = "rgba(26, 11, 16, 0.88)";
    c.fillRect(0, 0, W, 40);
    A.drawPortrait(c, deathShow.id, 24, 20, 14, { ring: "#ef476f" });
    A.text(c, `${nameOf(deathShow.id).toUpperCase()}: ${d.title}`, 252, 25, 16 * pop + 0.1, GOLD, "center", 400);
    if (t > 2.6) {
      c.save();
      c.globalAlpha = between(t, 2.6, 3);
      c.font = "bold 12px 'Courier New', Courier, monospace";
      A.pill(c, deathShow.line, 208, 272, 11, "#fdf3d3", "rgba(26, 11, 16, 0.9)", "#c9962f");
      c.restore();
    }
    d.cue.forEach(([at, name], i) => once(`cue${i}`, at, () => sfx(name)));
    once("cheer", 2.7, () => sfx("cheer"));
  }

  function drawEnd(t) {
    const w = match.players.find((p) => p.place === 1) || mine();
    A.drawArena(c, "tramonto", clock, 1);
    dim(0.2);
    A.drawRays(c, 128, 168, 150, clock, 0.5);
    // Podio
    c.fillStyle = INK;
    c.fillRect(70, 234, 116, 54);
    c.fillStyle = "#e3d6b8";
    c.fillRect(72, 236, 112, 52);
    c.fillStyle = "#f7eed8";
    c.fillRect(66, 230, 124, 8);
    A.text(c, "I", 128, 272, 28, "#8f1d2c");
    const jump = Math.abs(Math.sin(t * 4.5)) * 9;
    A.drawHero(c, w.id, 128, 230 - jump, 3.1);
    const drop = ease(between(t, 0.4, 0.9));
    A.drawLaurel(c, 128, 148 - jump - (1 - drop) * 150, 2.15, 0.5);
    A.title(c, w.id === me ? "HAI VINTO!" : `VINCE ${nameOf(w.id).toUpperCase()}!`, 240, 38, 32, GOLD, 440);
    A.title(c, w.id === me ? "Gli altri sono ancora dentro ai leoni" : "Ti sei battuto bene. Più o meno.", 240, 58, 12, "#fdf3d3");
    const list = match.players.slice().sort((a, b) => a.place - b.place);
    const rowH = Math.min(26, 152 / list.length);
    drawPanel(248, 70, 222, rowH * list.length + 16);
    list.forEach((p, i) => {
      const y = 78 + i * rowH + rowH / 2;
      A.text(c, `${p.place}°`, 272, y + 4, 13, p.place === 1 ? GOLD : "#cfc3ca");
      A.drawPortrait(c, p.id, 300, y, Math.min(10, rowH / 2 - 2.5), { ring: p.id === me ? "#06d6a0" : "#c9962f" });
      A.text(c, nameOf(p.id).toUpperCase(), 318, y + 4, 13, p.id === me ? "#06d6a0" : "#fdfcf8", "left", 90);
      if (p.place === 1) drawLives(436, y, p.lives, match.maxLives, 0.8);
      else A.text(c, "R.I.P.", 436, y + 4, 11, "#ff6b6b");
    });
    if (Math.random() < 0.3 && bits.length < 90) {
      bits.push({ x: Math.random() * W, y: -6, vx: -20 + Math.random() * 40, vy: 40 + Math.random() * 50, g: 14, life: 5, size: 4 + Math.random() * 4, color: ["#ffd166", "#ef476f", "#06d6a0", "#4cc9f0", "#fdf3d3"][Math.floor(Math.random() * 5)], spin: Math.random() * 6, turn: -5 + Math.random() * 10 });
    }
  }

  function drawTrainEnd(t) {
    A.drawArena(c, round.def.theme, clock, 0.3);
    dim(0.5);
    A.title(c, round.def.name, 240, 34, 22, GOLD, 440);
    drawPanel(54, 50, 372, 176);
    round.results.forEach((r, i) => {
      const y = 78 + i * 40;
      const isMe = r.id === me;
      if (isMe) {
        c.fillStyle = "rgba(6, 214, 160, 0.18)";
        A.roundRect(c, 62, y - 18, 356, 36, 5);
        c.fill();
        A.drawPortrait(c, me, 84, y, 13, { ring: "#06d6a0" });
      } else A.text(c, `${i + 1}°`, 84, y + 5, 15, "#cfc3ca");
      A.text(c, isMe ? "TU" : r.name, 106, y + 5, 13, isMe ? "#06d6a0" : "#fdfcf8", "left", 130);
      A.text(c, r.label, 330, y + 5, 13, isMe ? "#06d6a0" : GOLD, "center", 170);
    });
    once("end", 0.05, () => sfx(round.results[0].id === me ? "cheer" : "ding"));
  }

  function drawHelp() {
    drawPanel(24, 14, 432, 224);
    A.text(c, "COME SI GIOCA", 240, 40, 18, GOLD);
    [
      ["La ruota estrae una sfida di pochi secondi,", "uguale per tutti."],
      ["Chi fa peggio perde una vita. Se siete pari", "tutti, non la perde nessuno."],
      ["Finite le vite ti giustiziano davanti al pubblico.", "L'ultimo in piedi vince la corona d'alloro."],
      ["Ogni due sfide si va un po' più veloci.", "In ALLENAMENTO le provi una alla volta."]
    ].forEach((pair, i) => {
      const y = 66 + i * 43;
      A.drawStar(c, 50, y + 4, 7, GOLD);
      pair.forEach((l, k) => A.text(c, l, 66, y + 2 + k * 15, 11.5, "#fdfcf8", "left", 380));
    });
  }

  function spark(x, y, power) {
    const a = Math.random() * A.TAU;
    const v = power * (0.4 + Math.random() * 0.8);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 300, life: 0.9, size: 3 + Math.random() * 4, color: Math.random() < 0.5 ? GOLD : "#fff3cf", spin: 0, turn: 8 });
  }

  function drawBits(dt) {
    bits = bits.filter((b) => b.life > 0 && b.y < H + 10);
    bits.forEach((b) => {
      b.life -= dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += b.turn * dt;
      c.save();
      c.globalAlpha = Math.min(1, Math.max(0, b.life * 3));
      c.translate(b.x, b.y);
      c.rotate(b.spin);
      c.fillStyle = b.color;
      c.fillRect(-b.size / 2, -b.size * 0.3, b.size, b.size * 0.6);
      c.restore();
    });
  }

  // ----------------------------------------
  // 6. CICLO DI GIOCO
  // ----------------------------------------
  function loop(ts) {
    if (!active) return;
    const dt = overlay ? 0 : clamp((ts - lastT) / 1000 || 0, 0, 0.1);
    lastT = ts;
    clock += dt;
    let t = now();

    if (phase === "play" && !overlay) {
      round.game.update(dt, input, t);
      clearInput();
      if (round.game.done || t > round.game.dur + 2) endPlay();
    } else if (phase === "intro" && t > INTRO_T) nextRound();
    else if (phase === "wheel" && t > WHEEL_T) {
      // Se sono già morto guardo solo il risultato degli altri
      if (mine().lives > 0) setPhase("brief");
      else endPlay();
    } else if (phase === "brief" && t > BRIEF_T) startPlay();
    else if (phase === "results" && t > RESULT_T) afterResults();
    else if (phase === "death" && t > A.DEATH_TIME) nextDeath();
    t = now();

    c.save();
    if (phase === "menu") drawMenu(t);
    else if (phase === "train") drawTrain();
    else if (phase === "intro") drawIntro(t);
    else if (phase === "wheel") drawWheel(t);
    else if (phase === "brief") drawBrief(t);
    else if (phase === "play") drawPlay(t);
    else if (phase === "results") drawResults(t);
    else if (phase === "death") drawDeath(t);
    else if (phase === "end") drawEnd(t);
    else if (phase === "trainEnd") drawTrainEnd(t);
    c.restore();
    drawBits(dt);

    if (overlay) dim(0.6);
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      drawPanel(80, 92, 320, 112);
      A.text(c, "IN PAUSA", 240, 118, 17, GOLD);
      A.text(c, training ? "Vuoi scegliere un'altra sfida?" : "Se esci la partita finisce qui", 240, 138, 11, "#fdf3d3");
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      const first = buttons.find((b) => ["start", "again", "next", "stay"].includes(b.id)) || buttons.find((b) => !b.disabled && b.id !== "quit");
      focusId = first ? first.id : "";
    }
    buttons.forEach(drawButton);
    updateHints();
    rafId = requestAnimationFrame(loop);
  }

  // Dice a touch_ux.js e music.js quali tasti accendere e se tacere
  function updateHints() {
    const play = inGame();
    const keys = play ? round.def.keys.join(",") : "up,down,left,right,a,b";
    const a = play ? round.def.a : "OK";
    const quiet = play && round.def.quiet ? "1" : "";
    if (canvas.dataset.keys !== keys) canvas.dataset.keys = keys;
    if (canvas.dataset.a !== a) canvas.dataset.a = a;
    if (canvas.dataset.quiet !== quiet) canvas.dataset.quiet = quiet;
  }

  // ----------------------------------------
  // 7. APERTURA E CHIUSURA (mette in pausa game.js senza toccarlo)
  // ----------------------------------------
  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    for (const k in inputDown) inputDown[k] = false;
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openMorituri() {
    if (active) return;
    initAudio();
    dialogue.active = false;
    gameStarted = false;
    clearRpgInputs();
    active = true;
    me = window.ONLINE ? ONLINE.getCharacter() : "nick";
    bots = clamp(bots, 1, Math.max(1, botPool().length));
    match = null;
    round = null;
    training = null;
    overlay = "";
    bits = [];
    lastT = performance.now();
    releaseAll();
    setPhase("menu");
    canvas.style.display = "block";
    updateHints();
    rafId = requestAnimationFrame(loop);
  }

  function closeMorituri() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(rafId);
    releaseAll();
    canvas.style.display = "none";
    clearRpgInputs();
    gameStarted = true;
  }

  // Stanza chiusa o personaggio preso da un altro
  window.addEventListener("online-room-closed", closeMorituri);

  // ----------------------------------------
  // 8. CANCELLO I
  // ----------------------------------------
  EXTRA.setInteract("colosseo", "cancello_arena_1", (game) => {
    if (!isOnline() && state.party.length === 0) {
      game.say("CANCELLO I", [
        "Dietro le sbarre qualcosa ruggisce. E sembra avere fame.",
        "Da solo non c'è gusto: torna con almeno un amico della compagnia, oppure entra in ONLINE dal titolo."
      ]);
      return;
    }
    game.ask("CANCELLO I • MORITURI", "Sfide a sorpresa, una dopo l'altra. Chi perde tutte le vite finisce ai leoni. O peggio.", [
      { text: "Entro nell'arena", action: openMorituri },
      {
        text: "Come si gioca?",
        action: () => game.say("CANCELLO I • MORITURI", [
          "Una ruota estrae una sfida di pochi secondi, uguale per tutti: riflessi, mira, memoria, equilibrio...",
          "Chi fa peggio perde una vita. Chi le finisce viene giustiziato alla romana. L'ultimo in piedi vince.",
          "Con ALLENAMENTO puoi provare le sfide una alla volta, senza rischiare i sandali."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.MORITURI = { open: openMorituri, close: closeMorituri, isOpen: () => active, getState: () => ({ phase, match, round, overlay, focusId, t: now() }) };
})();
