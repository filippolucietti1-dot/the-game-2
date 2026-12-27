// ==========================================
// EXTRA/MINIGAME_CORSA.JS - "Ai Leoni!", la corsa a ostacoli nel Colosseo (Cancello I)
// Si parte in gruppo, si corre, si salta e ci si tuffa. Chi arriva primo vince l'alloro,
// chi arriva ultimo finisce male. Per adesso si gioca contro il computer.
// Le piste stanno in corsa_mappe.js, la fisica e il computer in corsa_motore.js.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.ARENA_ART || !window.CORSA_MOTORE || !window.CORSA_MAPPE) return;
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
  const FLY_T = 4;            // volo della telecamera sulla pista
  const COUNT_T = 3.2;        // 3, 2, 1, VIA!
  const AFTER_ME = 7;         // quanto si aspettano gli altri quando sono arrivato
  const AFTER_FIRST = 30;     // e quanto ho io dopo il primo arrivato
  const LEVELS = [
    { name: "FACILE", skill: [0.1, 0.4], pace: [0.74, 0.8] },
    { name: "NORMALE", skill: [0.3, 0.7], pace: [0.82, 0.9] },
    { name: "DIFFICILE", skill: [0.65, 0.95], pace: [0.92, 0.99] }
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
  const BEST_KEY = "THE_GAME_2_corsa_best";

  // Telecamera: dietro e sopra al corridore
  const HOR = 66;
  const CAM_Z = 5.3;
  const FOCAL = 270;
  const BACK = 8.2;
  const FAR = 68;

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
  let phase = "menu";     // menu | fly | count | race | death | results
  let since = 0;
  let overlay = "";       // "" | "help" | "quit"
  let focusId = "";
  let map = null;
  let race = null;        // { runners, minds, me, t, acc, first, mine, order }
  let death = null;       // { id, def, line, theme }
  const cam = { x: 0, y: -8 };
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

  function readBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(time) {
    if (isOnline()) return false;
    const best = readBest();
    if (best && best <= time) return false;
    try {
      localStorage.setItem(BEST_KEY, time.toFixed(2));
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
    checkpoint: () => tune([659, 988], 70, "square", 0.04),
    cheer: () => noise(1.3, 700, 1100, 0.16),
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
    step: () => { beep(58, 0.16, "triangle", 0.14); noise(0.12, 200, 80, 0.2); }
  };
  const sfx = (name) => { if (SFX[name]) SFX[name](); else beep(500, 0.05); };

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
    map = M.LIST[0].make();
    const ids = lineup();
    const lv = LEVELS[level];
    // Posti di partenza mescolati, su due file
    const spots = ids.map((id, i) => ({ x: ((i % 4) - (Math.min(4, ids.length) - 1) / 2) * 1.7 + (i >= 4 ? 0.7 : 0), y: i >= 4 ? -1.4 : 0.3 }));
    spots.sort(() => Math.random() - 0.5);
    const runners = ids.map((id, i) => E.newRunner(id, spots[i].x, spots[i].y, { cpu: id !== me, pace: id === me ? 1 : rand(...lv.pace), out: false }));
    race = {
      runners,
      me: runners[0],
      minds: runners.map((r) => (r.cpu ? E.newMind(rand(...lv.skill)) : null)),
      t: 0, acc: 0, first: null, mine: null, order: null, record: false
    };
    death = null;
    fx = [];
    toast = null;
    shake = 0;
    excite = 0.2;
    cam.x = 0;
    cam.y = map.finish - 14;
    setPhase("fly");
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
    const near = mine || Math.abs(r.y - race.me.y) < 14;
    if (name === "fall") {
      burst(r.x, r.y, -3.2, "drop", 14);
      if (near) sfx("splash");
      if (mine) say("SPLASH!", "#4cc9f0");
    } else if (name === "hit") {
      burst(r.x, r.y, r.z + 1, "star", 5);
      if (near) sfx(r.kind === "leone" ? "roar" : "hit");
      if (mine) {
        shake = 0.35;
        say({ clava: "BOOM!", leone: "ROOAR!", martello: "SBAM!", botte: "CRASH!" }[r.kind] || "AHIA!", "#ef476f", 0.9);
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
      if (a.time !== null || b.time !== null) return (a.time === null ? 1e9 : a.time) - (b.time === null ? 1e9 : b.time);
      return b.y - a.y;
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
        if (!r.cpu) {
          mine.jump = false;
          mine.dive = false;
        }
      });
      E.bump(race.runners, onEvent);
      race.t += E.STEP;
    }
    const all = race.runners.every((r) => r.time !== null);
    const doneAfterMe = race.mine !== null && race.t - race.mine > AFTER_ME;
    const late = race.first !== null && race.t - race.first > AFTER_FIRST;
    if (race.order === null && (all || doneAfterMe || late)) {
      race.order = ranking();
      race.endAt = clock + (all ? 1.8 : 1);
      if (!all && race.mine === null) say("TEMPO SCADUTO", "#ef476f", 2);
    }
    if (race.order && clock >= race.endAt) finishRace();
  }

  function finishRace() {
    const last = race.order[race.order.length - 1];
    if (race.order.length > 1) {
      death = {
        id: last.id,
        def: A.DEATHS[Math.floor(Math.random() * A.DEATHS.length)],
        line: EPITAPHS[Math.floor(Math.random() * EPITAPHS.length)],
        theme: ["giorno", "tramonto", "notte"][Math.floor(Math.random() * 3)]
      };
      setPhase("death");
    } else showResults();
  }

  function showResults() {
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
    pending.jump = wantJump && (!race.me.air || clock - wantJump > 0.12);
    pending.dive = Boolean(wantDive);
    if (pending.jump) wantJump = false;
    wantDive = false;
    return pending;
  }

  const racing = () => phase === "race" && !overlay;
  const pressJump = () => { wantJump = clock || 0.001; };
  const pressDive = () => { wantDive = true; };

  const btn = (id, label, x, y, w, h, tone, action, extra = {}) => ({ id, label, x, y, w, h, tone, action, ...extra });

  function getButtons() {
    if (overlay === "help") return [btn("ok", "HO CAPITO", 170, 246, 140, 30, "green", () => { overlay = ""; })];
    if (overlay === "quit") {
      return [
        btn("stay", "RESTO", 98, 156, 134, 34, "green", () => { overlay = ""; }),
        btn("leave", "ESCO", 248, 156, 134, 34, "red", () => {
          overlay = "";
          race = null;
          setPhase("menu");
        })
      ];
    }
    if (phase === "menu") {
      const pool = botPool().length;
      return [
        btn("quit", "ESCI", 420, 8, 52, 24, "red", closeCorsa),
        btn("help", "?", 8, 8, 28, 24, "blue", () => { overlay = "help"; }),
        btn("less", "− COMPUTER", 16, 206, 108, 30, "blue", () => { bots--; }, { disabled: bots <= 1 }),
        btn("more", "+ COMPUTER", 130, 206, 108, 30, "blue", () => { bots++; }, { disabled: bots >= pool }),
        btn("level", LEVELS[level].name, 16, 244, 222, 34, "gold", () => { level = (level + 1) % LEVELS.length; }),
        btn("start", "CORRI!", 250, 206, 214, 72, "green", startRace)
      ];
    }
    const quit = btn("quit", "ESCI", 428, 6, 46, 20, "red", askQuit);
    if (phase === "fly") return [quit, btn("skip", "SALTA", 404, 254, 68, 26, "dark", () => setPhase("count"))];
    if (phase === "death") return now() > 1 ? [btn("next", "SALTA", 412, 254, 60, 26, "dark", showResults)] : [];
    if (phase === "results") {
      return now() > 1.2 ? [
        btn("menu", "MENU", 248, 250, 100, 30, "blue", () => {
          race = null;
          setPhase("menu");
        }),
        btn("again", "RIVINCITA", 356, 250, 114, 30, "green", startRace)
      ] : [];
    }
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
      else if (phase === "results") press("menu");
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
        if (!overlay && phase !== "menu" && phase !== "results") askQuit();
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
    return [W / 2 + (x - cam.x) * s, HOR + (CAM_Z - z) * s, s];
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

  // Un blocco di pavimento: faccia sopra, davanti e il fianco che si vede
  function slab(x0, x1, y0, y1, z, depth, top, front, side) {
    const ya = Math.max(y0, near());
    if (y1 <= ya) return;
    if (x0 > cam.x) poly([P(x0, ya, z), P(x0, y1, z), P(x0, y1, z - depth), P(x0, ya, z - depth)], side);
    if (x1 < cam.x) poly([P(x1, ya, z), P(x1, y1, z), P(x1, y1, z - depth), P(x1, ya, z - depth)], side);
    if (y0 > near()) poly([P(x0, y0, z), P(x1, y0, z), P(x1, y0, z - depth), P(x0, y0, z - depth)], front);
    poly([P(x0, ya, z), P(x1, ya, z), P(x1, y1, z), P(x0, y1, z)], top);
  }

  function ground(x, y, rx, color) {
    const p = P(x, y, 0);
    A.ellipse(c, p[0], p[1], rx * p[2], rx * p[2] * 0.34, color);
  }

  function drawFloor(f) {
    const stone = f.y0 >= 129 && f.y0 < 134 || f.y0 < 3;
    const bridge = f.x1 < 3 && f.y0 > 100;
    const odd = Math.floor(f.y0 / 4) % 2;
    const top = bridge ? (odd ? "#a9713c" : "#9c6534") : stone ? (odd ? "#d8cfbe" : "#cbc1ae") : odd ? "#e9c58b" : "#e0b577";
    slab(f.x0, f.x1, f.y0, f.y1, 0, bridge ? 0.4 : 0.9, top, bridge ? "#6b431f" : "#a9713c", bridge ? "#5a371a" : "#8a5a30");
    const ya = Math.max(f.y0, near());
    if (f.y1 <= ya) return;
    line(P(f.x0 + 0.12, ya, 0), P(f.x0 + 0.12, f.y1, 0), "#fdf3d3", 1.2);
    line(P(f.x1 - 0.12, ya, 0), P(f.x1 - 0.12, f.y1, 0), "#fdf3d3", 1.2);
    if (bridge) for (let y = Math.ceil(ya); y < f.y1; y++) line(P(f.x0, y, 0), P(f.x1, y, 0), "#6b431f", 1);
    else if (!stone) {
      // sassolini nella sabbia, sempre negli stessi posti
      for (let i = 0; i < 6; i++) {
        const y = f.y0 + ((i * 1.73 + f.y0 * 0.37) % 4);
        if (y < ya || y > f.y1) continue;
        ground(((i * 2.91 + f.y0 * 1.13) % (f.x1 - f.x0 - 1)) + f.x0 + 0.5, y, 0.12, "rgba(122, 82, 48, 0.45)");
      }
    }
  }

  function drawFence(x, y) {
    if (y < near()) return;
    const a = P(x, y, 0);
    const b = P(x, y, 0.75);
    line(a, b, "#4a2f1c", Math.max(1, 0.2 * a[2]));
    const d = P(x, y + 2, 0.62);
    line(P(x, y, 0.62), d, "#c1121f", Math.max(0.7, 0.09 * a[2]));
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
    const side = x < 0 ? 1 : -1;
    poly([f, [f[0] + side * 1.3 * s, f[1] + 0.25 * s + wave], [f[0], f[1] + 0.8 * s]], i % 2 ? "#c1121f" : "#ffd166");
  }

  function drawWaterAndCrocs() {
    const g = c.createLinearGradient(0, HOR, 0, H);
    g.addColorStop(0, "#6fb6c9");
    g.addColorStop(0.3, "#2f87a8");
    g.addColorStop(1, "#0f4666");
    c.fillStyle = g;
    c.fillRect(-10, HOR, W + 20, H - HOR + 10);
    // Increspature
    const first = Math.floor((cam.y + 5) / 2.5);
    for (let i = first; i < first + 20; i++) {
      for (let k = -3; k <= 3; k++) {
        const x = k * 4.2 + ((i * 1.9) % 4) + Math.sin(clock * 1.4 + i + k) * 0.6;
        const a = P(x, i * 2.5, -3.4);
        if (a[1] > H + 6) continue;
        c.fillStyle = "rgba(210, 248, 255, 0.28)";
        c.fillRect(a[0], a[1], 1.1 * a[2], Math.max(1, 0.07 * a[2]));
      }
    }
    for (const w of map.water) {
      for (let i = 0; i < 9; i++) {
        const y = w.y0 + 2 + i * 3.1;
        if (y < near() + 1 || y > cam.y + 45) continue;
        const x = Math.sin((race ? race.t : clock) * (0.6 + (i % 3) * 0.2) + i * 2.1) * 4.4;
        const dir = Math.cos((race ? race.t : clock) * (0.6 + (i % 3) * 0.2) + i * 2.1) >= 0;
        const p = P(x, y, -3.2);
        A.drawSprite(c, i % 3 === 0 ? "crocOpen" : "crocShut", p[0], p[1] + 0.2 * p[2], (2.6 * p[2]) / 36, { flip: !dir });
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
    sprites[key] = buf;
    return buf;
  }

  function drawRunner(r) {
    const mine = r === race.me;
    // Chi è quasi addosso alla telecamera coprirebbe lo schermo: sfuma e sparisce
    const solid = mine ? 1 : clamp((r.y - cam.y - 4.6) / 1.6, 0, 1);
    if (solid <= 0 || r.y < near() - 1) return;
    const p = P(r.x, r.y, Math.max(-6, r.z));
    const s = p[2];
    const k = (1.75 * s) / 28; // pixel dello schermo per pixel del disegno
    if (r.z >= -0.1 && map.support(r.x, r.y, race.t)) ground(r.x, r.y, 0.42 * (1 - clamp(r.z / 4, 0, 0.6)), "rgba(30, 15, 10, 0.35)");
    if (mine) {
      const q = P(r.x, r.y, 0);
      if (r.z >= -0.1) {
        c.strokeStyle = "rgba(255, 209, 102, 0.95)";
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(q[0], q[1], 0.6 * s, 0.22 * s, 0, 0, TAU);
        c.stroke();
      }
    }
    const moving = Math.hypot(r.vx, r.vy) > 0.8 && !r.air && r.state === "run";
    const frame = moving ? 1 + (Math.floor(r.step) % 2) : r.air ? 2 : 0;
    const img = heroImage(r.id, r.state === "hit" ? "down" : r.face, frame);
    c.save();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = solid;
    if (r.immune > 0 && r.state !== "hit" && Math.floor(clock * 12) % 2) c.globalAlpha = 0.45 * solid;
    c.translate(p[0], p[1]);
    const mid = 14 * k;
    if (r.state === "hit") {
      c.translate(0, -mid);
      c.rotate((0.85 - r.timer) * 13 * (r.vx < 0 ? -1 : 1));
      c.translate(0, mid);
    } else if (r.state === "dive" || r.state === "slide") {
      const side = Math.abs(r.vx) > Math.abs(r.vy) ? Math.sign(r.vx) : 0;
      c.translate(0, -mid * 0.5);
      if (side) c.rotate(side * 1.35);
      else c.scale(1.08, 0.62);
      c.translate(0, mid * 0.5);
    } else if (r.state === "out") c.rotate(r.timer * 5);
    c.drawImage(img, -20 * k, -36 * k, 40 * k, 44 * k);
    c.restore();
    if ((r.state === "out" && r.z <= -3) || solid < 1) return;
    const top = P(r.x, r.y, Math.max(0, r.z) + 2.25);
    if (mine) {
      const bob = Math.sin(clock * 6) * 1.5;
      poly([[top[0] - 5, top[1] - 7 + bob], [top[0] + 5, top[1] - 7 + bob], [top[0], top[1] + bob]], INK);
      poly([[top[0] - 3.4, top[1] - 6 + bob], [top[0] + 3.4, top[1] - 6 + bob], [top[0], top[1] - 1.6 + bob]], GOLD);
    } else if (s > 17) {
      A.text(c, nameOf(r.id).toUpperCase(), top[0] + 0.8, top[1] + 0.8, 7.5, INK);
      A.text(c, nameOf(r.id).toUpperCase(), top[0], top[1], 7.5, "#fdf3d3");
    }
  }

  function drawRaft(q) {
    const x = M.raftX(q, race.t);
    slab(x - q.w / 2, x + q.w / 2, q.y0, q.y1, 0, 0.55, "#b98142", "#6b431f", "#5a371a");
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

  function drawTile(q) {
    const s = M.tileState(q, race.t);
    if (!s.down) {
      const jit = s.warn ? Math.sin(clock * 60 + q.row * 3 + q.col) * 0.05 : 0;
      slab(q.x0 + jit, q.x1 + jit, q.y0, q.y1, 0, 0.5,
        s.warn ? (Math.floor(clock * 8) % 2 ? "#ef8a5a" : "#e6a46c") : (q.row + q.col) % 2 ? "#e4dccb" : "#d3c9b4", "#8f8672", "#7a725f");
      if (s.warn && q.y0 > near()) {
        const mx = (q.x0 + q.x1) / 2;
        line(P(mx - 0.7, q.y0 + 0.4, 0), P(mx + 0.1, q.y0 + 1.5, 0), "#5b3220", 1.2);
        line(P(mx + 0.1, q.y0 + 1.5, 0), P(mx - 0.2, q.y0 + 2.4, 0), "#5b3220", 1.2);
      }
    } else if (s.k < 0.55) {
      const z = -s.k * s.k * 14;
      c.save();
      c.globalAlpha = 1 - s.k / 0.55;
      slab(q.x0, q.x1, q.y0, q.y1, z, 0.5, "#c2b8a2", "#8f8672", "#7a725f");
      c.restore();
    }
  }

  function armPoint(a, d, z) {
    const ang = a.om * race.t + a.ph;
    return { x: a.cx + Math.cos(ang) * d, y: a.cy + Math.sin(ang) * d, z };
  }

  function addArm(a, add) {
    const from = a.double ? -a.len : 0.3;
    const parts = a.double ? 8 : 5;
    for (let i = 0; i < parts; i++) {
      const p0 = armPoint(a, from + ((a.len - from) * i) / parts, 0.36);
      const p1 = armPoint(a, from + ((a.len - from) * (i + 1)) / parts, 0.36);
      add((p0.y + p1.y) / 2, () => {
        if (Math.min(p0.y, p1.y) < near()) return;
        const q0 = P(p0.x, p0.y, p0.z);
        const q1 = P(p1.x, p1.y, p1.z);
        c.lineCap = "round";
        line(q0, q1, INK, 0.5 * q0[2]);
        line(q0, q1, i % 2 ? "#c1121f" : "#f3ead2", 0.34 * q0[2]);
        c.lineCap = "butt";
      });
    }
    (a.double ? [-a.len, a.len] : [a.len]).forEach((d) => {
      const e = armPoint(a, d, 0.38);
      add(e.y - 0.02, () => {
        if (e.y < near()) return;
        const q = P(e.x, e.y, e.z);
        for (let i = 0; i < 8; i++) {
          const g = (i * TAU) / 8 + race.t * 6;
          line(q, [q[0] + Math.cos(g) * 0.62 * q[2], q[1] + Math.sin(g) * 0.55 * q[2]], "#3b3f4a", Math.max(1, 0.14 * q[2]));
        }
        A.ellipse(c, q[0], q[1], 0.44 * q[2], 0.42 * q[2], INK);
        A.ellipse(c, q[0], q[1], 0.36 * q[2], 0.34 * q[2], "#7b838f");
        A.ellipse(c, q[0] - 0.11 * q[2], q[1] - 0.11 * q[2], 0.1 * q[2], 0.1 * q[2], "#dfe4ea");
      });
    });
    add(a.cy, () => {
      if (a.cy < near()) return;
      const lo = P(a.cx, a.cy, 0);
      const hi = P(a.cx, a.cy, 1);
      line(lo, hi, INK, 0.75 * lo[2]);
      line(lo, hi, "#c9962f", 0.55 * lo[2]);
      A.ellipse(c, hi[0], hi[1], 0.36 * lo[2], 0.2 * lo[2], "#ffd166");
    });
  }

  function drawLion(l, x, i) {
    if (l.y < near()) return;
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

  function drawHammer(h) {
    if (h.y < near()) return;
    const p = M.hammerAt(h, race.t);
    const s = P(0, h.y, 0)[2];
    const top = h.top;
    // telaio
    [-3.9, 3.9].forEach((x) => line(P(x, h.y, -4), P(x, h.y, top + 0.3), "#5a371a", 0.5 * s));
    line(P(-4.3, h.y, top), P(4.3, h.y, top), "#6b431f", 0.55 * s);
    // ombra sul ponte: avvisa dov'è il martello
    if (Math.abs(p.x) < 2.3) ground(p.x, h.y, 0.9, "rgba(30, 15, 10, 0.4)");
    const pivot = P(0, h.y, top);
    const head = P(p.x, h.y, p.z);
    line(pivot, head, "#3b2a1a", Math.max(1, 0.2 * s));
    c.save();
    c.translate(head[0], head[1]);
    c.rotate(-p.a);
    c.fillStyle = INK;
    c.fillRect(-1.02 * s, -0.72 * s, 2.04 * s, 1.44 * s);
    c.fillStyle = "#8a5a30";
    c.fillRect(-0.95 * s, -0.65 * s, 1.9 * s, 1.3 * s);
    c.fillStyle = "#59616b";
    c.fillRect(-0.95 * s, -0.65 * s, 0.34 * s, 1.3 * s);
    c.fillRect(0.61 * s, -0.65 * s, 0.34 * s, 1.3 * s);
    c.fillStyle = "#ef476f";
    c.fillRect(-0.3 * s, -0.3 * s, 0.6 * s, 0.6 * s);
    c.restore();
  }

  function drawLog(lane, y) {
    if (y < near()) return;
    const x0 = lane.x - lane.w / 2 + 0.15;
    const x1 = lane.x + lane.w / 2 - 0.15;
    const a = P(x0, y, 0.45);
    const b = P(x1, y, 0.45);
    const r = 0.48 * a[2];
    c.fillStyle = "rgba(30, 15, 10, 0.3)";
    c.fillRect(a[0], P(x0, y, 0)[1] - 0.12 * a[2], b[0] - a[0], 0.3 * a[2]);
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

  // Archi di partenza e arrivo
  function drawArch(y, label, color) {
    if (y < near()) return;
    const s = P(0, y, 0)[2];
    [-4.7, 4.7].forEach((x) => {
      line(P(x, y, 0), P(x, y, 4.2), INK, 0.62 * s);
      line(P(x, y, 0), P(x, y, 4.2), "#e9e1cf", 0.44 * s);
      const t = P(x, y, 4.4);
      A.ellipse(c, t[0], t[1], 0.4 * s, 0.4 * s, GOLD);
    });
    const a = P(-4.5, y, 4.2);
    const b = P(4.5, y, 3.1);
    c.fillStyle = INK;
    c.fillRect(a[0] - 1, a[1] - 1, b[0] - a[0] + 2, b[1] - a[1] + 2);
    c.fillStyle = color;
    c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    A.text(c, label, (a[0] + b[0]) / 2, a[1] + (b[1] - a[1]) * 0.78, Math.max(5, 0.85 * s), "#fdf3d3");
  }

  function drawFlag(x, y, on) {
    if (y < near()) return;
    const a = P(x, y, 0);
    const b = P(x, y, 2);
    line(a, b, "#4a2f1c", Math.max(1, 0.13 * a[2]));
    const s = a[2];
    const side = x < 0 ? 1 : -1;
    poly([b, [b[0] + side * 0.95 * s, b[1] + 0.3 * s + Math.sin(clock * 6 + y) * 0.08 * s], [b[0], b[1] + 0.65 * s]], on ? "#06d6a0" : "#ef476f");
  }

  // Tutto quello che si vede, dal più lontano al più vicino
  function drawWorld() {
    const items = [];
    const lo = cam.y + 1;
    const hi = cam.y + FAR;
    const add = (key, fn) => { if (key > lo && key < hi) items.push({ key, fn }); };
    const visible = (a, b) => b > lo && a < hi;

    map.floors.forEach((f) => { if (visible(f.y0, f.y1)) items.push({ key: f.y1, fn: () => drawFloor(f) }); });
    map.rafts.forEach((q) => { if (visible(q.y0, q.y1)) items.push({ key: q.y1, fn: () => drawRaft(q) }); });
    map.tiles.forEach((q) => { if (visible(q.y0, q.y1)) items.push({ key: q.y1 + 0.001, fn: () => drawTile(q) }); });
    map.walls.forEach((w) => {
      for (let y = w.y0; y < w.y1; y += 2) [-4.9, 4.9].forEach((x) => add(y, () => drawFence(x, y)));
    });
    for (let y = 4, i = 0; y < 204; y += 9, i++) [-7.6, 7.6].forEach((x) => add(y, () => drawColumn(x, y, i)));
    map.arms.forEach((a) => { if (visible(a.cy - a.len, a.cy + a.len)) addArm(a, add); });
    map.lions.forEach((l) => {
      [-6, 6].forEach((x) => add(l.y + 0.9, () => drawDen(x, l.y + 0.9)));
      M.lionXs(l, race.t).forEach((x, i) => { if (Math.abs(x) < 6) add(l.y, () => drawLion(l, x, i)); });
    });
    map.hammers.forEach((h) => add(h.y, () => drawHammer(h)));
    map.logs.forEach((lane) => M.logYs(lane, race.t).forEach((y) => add(y, () => drawLog(lane, y))));
    map.checkpoints.forEach((y, i) => {
      if (i === 0) return;
      const half = y > 60 && y < 70 ? 2.8 : y > 140 && y < 159 ? 2 : 4.6;
      [-half, half].forEach((x) => add(y, () => drawFlag(x, y, race.me.cp >= i)));
    });
    add(1.8, () => drawArch(1.8, "PARTENZA", "#22618f"));
    add(map.finish, () => drawArch(map.finish, "ARRIVO", "#c1121f"));
    race.runners.forEach((r) => add(r.y - 0.05, () => drawRunner(r)));
    fx.forEach((q) => add(q.y - 0.1, () => {
      if (q.y < near()) return;
      const p = P(q.x, q.y, q.z);
      const k = q.age / q.life;
      c.globalAlpha = 1 - k;
      if (q.kind === "star") A.drawStar(c, p[0], p[1], 0.3 * p[2], GOLD);
      else A.ellipse(c, p[0], p[1], (q.kind === "drop" ? 0.13 : 0.24) * p[2], (q.kind === "drop" ? 0.18 : 0.16) * p[2], q.kind === "drop" ? "#d9f6ff" : "#fbeccb");
      c.globalAlpha = 1;
    }));

    items.sort((a, b) => b.key - a.key);
    items.forEach((it) => it.fn());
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
    // Spalti in lontananza
    c.save();
    c.translate(240 - cam.x * 4, HOR);
    c.scale(1.12, 1);
    c.translate(-240, -152);
    A.drawArena(c, "giorno", clock, excite);
    c.restore();
    drawWaterAndCrocs();
    drawWorld();
    // Foschia in fondo
    const haze = c.createLinearGradient(0, HOR - 4, 0, HOR + 30);
    haze.addColorStop(0, "rgba(251, 233, 189, 0)");
    haze.addColorStop(0.25, "rgba(251, 233, 189, 0.45)");
    haze.addColorStop(1, "rgba(251, 233, 189, 0)");
    c.fillStyle = haze;
    c.fillRect(-10, HOR - 4, W + 20, 34);
    c.restore();
  }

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
    A.title(c, "LA CORSA A OSTACOLI DEL COLOSSEO", 240, 74, 11.5, "#fdf3d3");
    drawPanel(16, 86, 448, 110);
    const ids = lineup();
    const step = Math.min(66, 440 / ids.length);
    ids.forEach((id, i) => {
      const x = 240 + (i - (ids.length - 1) / 2) * step;
      const s = A.stride(clock + i * 0.13, 6);
      A.shadow(c, x, 152, 13);
      A.drawHero(c, id, x, 152, 1.7, id === me ? { ...s } : { dir: "down" });
      A.text(c, nameOf(id).toUpperCase(), x, 168, 10, "#fdfcf8", "center", 58);
      A.text(c, id === me ? "TU" : "COMPUTER", x, 178, 8, id === me ? "#06d6a0" : "#b9a9b4", "center", 58);
    });
    const best = readBest();
    A.text(c, best && !isOnline() ? `Il tuo record: ${clockText(best)}` : "Primo al traguardo vince. L'ultimo... ai leoni.", 240, 191, 10.5, "#fdf3d3");
  }

  function drawHelp() {
    drawPanel(34, 26, 412, 214);
    A.title(c, "COME SI CORRE", 240, 52, 18, GOLD);
    [
      "MUOVITI: croce, frecce, o trascina il dito",
      "SALTA: tasto A, spazio, o il bottone giallo",
      "TUFFO: tasto B, X, o il bottone azzurro",
      "Il tuffo serve per arrivare più lontano.",
      "Se cadi riparti dall'ultima bandierina.",
      "Le clave e le botti si saltano.",
      "Le lastre che tremano stanno per cadere.",
      "Chi arriva ultimo non fa una bella fine."
    ].forEach((s, i) => A.text(c, s, 240, 76 + i * 19, 11.5, i < 3 ? "#fdfcf8" : "#fdf3d3", "center", 392));
  }

  function drawHud() {
    const order = ranking();
    const pos = order.indexOf(race.me) + 1;
    // posizione
    drawPanel(6, 6, 66, 34);
    A.text(c, `${pos}°`, 32, 30, 20, pos === 1 ? GOLD : "#fdfcf8");
    A.text(c, `/${race.runners.length}`, 56, 30, 11, "#b9a9b4");
    // strada fatta
    const x0 = 100;
    const x1 = 340;
    c.fillStyle = "rgba(26, 11, 16, 0.75)";
    A.roundRect(c, x0 - 10, 8, x1 - x0 + 20, 18, 9);
    c.fill();
    c.fillStyle = "#59616b";
    c.fillRect(x0, 16, x1 - x0, 2);
    map.checkpoints.slice(1).forEach((y) => c.fillRect(x0 + ((x1 - x0) * y) / map.finish - 0.5, 13, 1.5, 8));
    A.drawStar(c, x1, 17, 6, GOLD);
    order.slice().reverse().forEach((r) => {
      if (r === race.me) return;
      A.drawPortrait(c, r.id, x0 + (x1 - x0) * clamp(r.y / map.finish, 0, 1), 17, 6.5, { ring: "#c9962f" });
    });
    A.drawPortrait(c, me, x0 + (x1 - x0) * clamp(race.me.y / map.finish, 0, 1), 17, 9, { ring: "#06d6a0" });
    // tempo
    drawPanel(356, 6, 66, 20);
    A.text(c, clockText(race.me.time !== null ? race.me.time : race.t), 389, 20, 11.5, "#fdfcf8");
    if (race.first !== null && race.mine === null && !race.order) {
      const left = Math.max(0, Math.ceil(AFTER_FIRST - (race.t - race.first)));
      if (left <= 15) A.title(c, `ANCORA ${left}`, 240, 46, 15, "#ef476f");
    }
    // levetta e bottoni per le dita
    if (stick) {
      A.ellipse(c, stick.ox, stick.oy, 34, 34, "rgba(255, 255, 255, 0.16)");
      A.ellipse(c, stick.ox + stick.x * 20, stick.oy - stick.y * 20, 14, 14, "rgba(255, 255, 255, 0.55)");
    }
    const round = (o, color, label, size) => {
      A.ellipse(c, o.x, o.y, o.r, o.r, "rgba(26, 11, 16, 0.55)");
      A.ellipse(c, o.x, o.y, o.r - 3, o.r - 3, color);
      A.text(c, label, o.x, o.y + size * 0.34, size, "#fdfcf8");
    };
    round(TOUCH.jump, "rgba(196, 133, 26, 0.8)", "SALTA", 11);
    round(TOUCH.dive, "rgba(34, 97, 143, 0.8)", "TUFFO", 9);
  }

  function drawToast() {
    if (!toast || clock > toast.until) return;
    const pop = 1 + Math.max(0, 0.18 - (clock - toast.at)) * 2.5;
    A.title(c, toast.text, 240, 88, 24 * pop, toast.color);
  }

  function drawDeath(t) {
    A.drawArena(c, death.theme, clock, between(t, 0.3, 1.2) * 0.8);
    death.def.cue.forEach(([at, name], i) => once(`cue${i}`, at, () => sfx(name)));
    death.def.draw(c, t, death.id);
    A.title(c, `ULTIMO: ${nameOf(death.id).toUpperCase()}`, 240, 34, 20, "#ef476f");
    if (t > 1.2) A.title(c, death.def.title, 240, 62, 17, GOLD);
    if (t > 3.2) A.pill(c, death.line, 240, 272, 11.5, "#fdf3d3", "rgba(26, 11, 16, 0.92)", "#c9962f");
  }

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
      A.text(c, r.time !== null ? clockText(r.time) : `al ${Math.round(clamp(r.y / map.finish, 0, 1) * 100)}%`, 460, y, 11.5, "#fdf3d3", "right");
    });
    const mine = race.me;
    const note = race.record ? "NUOVO RECORD!" : `${mine.falls} ${mine.falls === 1 ? "caduta" : "cadute"}, ${mine.hits} ${mine.hits === 1 ? "botta" : "botte"}`;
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

    if (phase === "fly" && now() > FLY_T) setPhase("count");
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
    if (phase === "race" && !overlay) stepRace(dt);

    const t = now();
    c.save();
    if (phase === "menu") drawMenu();
    else if (phase === "death") drawDeath(t);
    else if (phase === "results") drawResults(t);
    else {
      // Telecamera
      if (phase === "fly") {
        const k = ease(t / FLY_T);
        cam.y = (map.finish - 14) * (1 - k) + (race.me.y - BACK) * k;
        cam.x = 0;
      } else if (phase === "count") {
        cam.y = race.me.y - BACK;
        cam.x += (race.me.x * 0.6 - cam.x) * Math.min(1, dt * 4);
      } else {
        let who = race.me;
        if (who.time !== null) who = ranking().find((r) => r.time === null) || who;
        if (who.state !== "out") {
          cam.y += (who.y - BACK - cam.y) * Math.min(1, dt * 9);
          cam.x += (who.x * 0.6 - cam.x) * Math.min(1, dt * 5);
        }
      }
      drawScene(dt);
      if (phase === "fly") {
        A.title(c, "COLOSSEO", 240, 92, 30, GOLD);
        A.title(c, "Arriva in fondo prima degli altri", 240, 112, 12, "#fdf3d3");
      } else {
        drawHud();
        if (phase === "count") {
          const n = 3 - Math.floor(t / 0.8);
          once(`n${n}`, (3 - n) * 0.8, () => sfx("tick"));
          if (n > 0) A.title(c, String(n), 240, 110, 56 - ((t % 0.8) / 0.8) * 14, GOLD);
        }
        drawToast();
      }
    }
    c.restore();

    if (overlay) dim(0.6);
    if (overlay === "help") drawHelp();
    if (overlay === "quit") {
      drawPanel(80, 92, 320, 112);
      A.text(c, "IN PAUSA", 240, 118, 17, GOLD);
      A.text(c, "Se esci la gara finisce qui", 240, 138, 11, "#fdf3d3");
    }
    const buttons = getButtons();
    if (!buttons.some((b) => b.id === focusId && !b.disabled)) {
      const first = buttons.find((b) => ["start", "again", "next", "stay", "ok"].includes(b.id)) || buttons.find((b) => !b.disabled && b.id !== "quit");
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
    game.ask("CANCELLO I • AI LEONI!", "Il Colosseo è allagato e pieno di trappole. Si corre: l'ultimo che arriva è la cena.", [
      { text: "Entro nell'arena", action: openCorsa },
      {
        text: "Come si gioca?",
        action: () => game.say("CANCELLO I • AI LEONI!", [
          "Corsa a ostacoli: ti muovi, salti e ti tuffi. Se cadi in acqua riparti dall'ultima bandierina.",
          "Attento a clave rotanti, zattere, leoni, lastre che crollano, martelli e botti.",
          "Chi arriva primo vince l'alloro. Chi arriva ultimo viene giustiziato alla romana."
        ])
      },
      { text: "Magari dopo", action: () => {} }
    ]);
  });

  window.CORSA = {
    open: openCorsa,
    close: closeCorsa,
    isOpen: () => active,
    getState: () => ({ phase, race, map, overlay, focusId, t: now(), cam })
  };
})();
