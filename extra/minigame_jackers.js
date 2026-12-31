// ==========================================
// EXTRA/MINIGAME_JACKERS.JS - "Time Jackers", lo sparatutto nel bunker del Don
// Due modalità: «Scappa dal Cristiano!» e «Tutti contro Tutti». Per adesso contro il computer.
// Le regole stanno in jackers_regole.js, le mappe in jackers_mappe.js, i disegni in jackers_grafica.js.
// Qui ci sono menu, comandi, telecamera, buio, scritte e risultati.
// ==========================================
(function () {
  if (typeof state === "undefined" || !window.EXTRA || !window.JACKERS || !window.JACKERS_ART) return;
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  // ----------------------------------------
  // 1. COSTANTI E STATO
  // ----------------------------------------
  const J = JACKERS;
  const A = JACKERS_ART;
  const { T, H: WALL, S, INK, GOLD, box } = A;
  const W = VIEW_W;
  const VH = VIEW_H;
  const TAU = Math.PI * 2;
  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const CREAM = "#fdf3d3";
  const GREEN = "#06d6a0";
  const RED = "#ef476f";
  const CYAN = "#4cc9f0";
  const MODES = {
    cristiano: {
      title: "SCAPPA DAL CRISTIANO!", color: RED, best: "THE_GAME_2_jackers_soldi",
      sub: "Resisti in chiesa, scendi nel laboratorio, fai più soldi degli altri",
      help: [
        ["1.", "Resisti un minuto in chiesa: ogni Cristiano steso dà PUNTI."],
        ["2.", "I punti non si perdono: alla fine ognuno vale 2 €."],
        ["3.", "Sotto stai FERMO alle postazioni: erba 10 €, cocaina 30 €."],
        ["4.", "Lì due croci e sei un Cristiano; se è un amico perdi la tasca."],
        ["5.", "CONFESSIONALE in chiesa: soldi al sicuro, 20% al Don."],
        ["6.", "A metà arriva il Vescovo: 300 € e 10 punti. Occhio al rosso!"],
        ["7.", "Ultimi 30 s, RETATA: in tasca vale solo ciò che porti in chiesa."]
      ]
    },
    tutti: {
      title: "TUTTI CONTRO TUTTI", color: CYAN, best: "THE_GAME_2_jackers_uccisioni",
      sub: "Una fabbrica abbandonata, tre piani, quattro minuti: vince chi ne stende di più",
      help: [
        ["1.", "Tutti sparano a tutti. Chi cade torna dopo 3 secondi."],
        ["2.", "RIPARI: fermano i colpi. Se ci stai attaccato spari sopra."],
        ["3.", "Sacchi, casse e lamiere si rompono; i FUSTI ROSSI scoppiano."],
        ["4.", "Mitra e pompa si ricaricano con uccisioni e Tiramisù."],
        ["5.", "Passa sulle scale per cambiare piano. Lo scatto ti salva."],
        ["6.", "Chi è in testa porta la corona: stenderlo vale 1,5 punti."],
        ["7.", "A pari punti vince chi è morto di meno."]
      ]
    }
  };

  // Consigli: nel menu, in pausa e mentre si è a terra
  const TIPS = {
    cristiano: [
      "Nel primo minuto non stare fermo: gira attorno ai banchi e alle colonne.",
      "Un Cristiano vale 1 punto, un amico convertito 3, il Vescovo 10.",
      "L'Acqua santa interrompe il Vescovo mentre sta per lanciare la croce.",
      "Lo scatto passa sotto le croci: usalo quando la alzano.",
      "Il pompa stende tutto il gruppo, ma solo da vicino.",
      "L'Acqua santa rende di più quando ne hai tre addosso.",
      "Raccogliere fa rumore: dopo ogni busta guardati alle spalle.",
      "La cocaina rende il triplo dell'erba, ma ti tiene fermo il doppio.",
      "Sali al confessionale prima di avere troppo in tasca.",
      "Quando suona la sirena parti subito: le scale si affollano.",
      "Il Vescovo segna in rosso dove colpisce: spostati di lato.",
      "Da Cristiano tieni premuto e rilascia quando ti passano davanti."
    ],
    tutti: [
      "Chi porta la corona vale 1,5: segui le uccisioni in alto a destra.",
      "Il pompa vince sulle scale, il mitra nei corridoi.",
      "Appena torni in gioco sei protetto per un attimo: spostati.",
      "Un Tiramisù cura e ricarica: tienine a mente la posizione.",
      "Cambia piano quando sei a corto di vita.",
      "Lo scudo azzurro sopra la testa vuol dire che sei al riparo.",
      "Chi sta dietro un riparo si aggira di lato, oppure gli si rompe il riparo.",
      "Un nemico vicino a un fusto rosso? Spara al fusto.",
      "I ripari distrutti tornano dopo mezzo minuto."
    ]
  };
  const tip = () => TIPS[mode][Math.floor(clock / 6) % TIPS[mode].length];

  const canvas = document.createElement("canvas");
  canvas.id = "jackersCanvas";
  canvas.dataset.nomiVeri = "1"; // online.js non deve scambiare Nick col personaggio scelto
  canvas.width = W * S;
  canvas.height = VH * S;
  Object.assign(canvas.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%", display: "none", zIndex: "18", touchAction: "none"
  });
  bezel.appendChild(canvas);
  const c = canvas.getContext("2d");

  let active = false;
  let raf = null;
  let lastT = 0;
  let clock = 0;
  let mode = "tutti";
  let rivals = 4;
  let level = 1;
  let phase = "menu";      // menu | play | end | results
  let since = 0;
  let overlay = "";        // "" | help | pause
  let focusId = "";
  let me = null;
  let match = null;
  let art = {};            // piano -> { base, walls }
  let shade = {};          // piano -> buio di ogni stanza
  let seen = {};           // piano -> stanze già viste
  let sparks = [];
  let texts = [];
  let rings = [];          // schizzi d'Acqua santa
  let feed = [];
  let toast = null;
  let shake = 0;
  let flashRed = 0;
  let sentences = null;    // frase del Don ai risultati
  const cam = { x: 0, y: 0 };
  const best = {};

  const profile = (who) => FRIENDS_DB[who] || NICK_PROFILE;
  const nameOf = (who) => profile(who).name || "Nick";
  const isOnline = () => Boolean(window.ONLINE && ONLINE.isActive());
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clockText = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
  const coarse = () => window.matchMedia && matchMedia("(pointer: coarse)").matches;

  function setPhase(p) {
    phase = p;
    since = clock;
    focusId = "";
    releaseAll();
  }

  // ----------------------------------------
  // 2. SUONI
  // ----------------------------------------
  function boom(dur, freq, vol, type = "lowpass") {
    if (typeof audioCtx === "undefined" || !audioCtx || window.AUDIO_MUTED || audioCtx.state !== "running" || vol < 0.004) return;
    try {
      const t = audioCtx.currentTime;
      if (!boom.buf || boom.ctx !== audioCtx) {
        boom.ctx = audioCtx;
        boom.buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.5), audioCtx.sampleRate);
        const d = boom.buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = boom.buf;
      const f = audioCtx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.25), t + dur);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch (e) {}
  }

  const beep = (f, d, type, v) => { if (v > 0.003) playBeep(f, d, type, v); };
  const SFX = {
    shot(k, e) {
      if (e.w === 0) boom(0.13, 2600, 0.11 * k);
      else if (e.w === 1) boom(0.07, 3400, 0.075 * k);
      else {
        boom(0.32, 1500, 0.2 * k);
        beep(70, 0.12, "square", 0.05 * k);
      }
    },
    raise: (k) => beep(180, 0.08, "triangle", 0.04 * k),
    swing: (k) => boom(0.16, 900, 0.12 * k, "bandpass"),
    hit: (k) => beep(150, 0.06, "sawtooth", 0.04 * k),
    die(k) {
      beep(220, 0.1, "sawtooth", 0.05 * k);
      setTimeout(() => beep(110, 0.18, "sawtooth", 0.05 * k), 80);
    },
    money(k, e) {
      EXTRA.playJingle(e.money > 10 ? [784, 988, 1318] : [784, 1046], 0.06, "square", 0.035 * k);
    },
    pack: (k) => EXTRA.playJingle([659, 784, 988, 1318], 0.06, "square", 0.04 * k),
    cake: (k) => EXTRA.playJingle([523, 659, 784], 0.07, "triangle", 0.06 * k),
    dash: (k) => boom(0.16, 1800, 0.05 * k, "highpass"),
    stairs: (k) => EXTRA.playJingle([330, 294, 262], 0.06, "triangle", 0.05 * k),
    empty: (k) => beep(900, 0.03, "square", 0.03 * k),
    swap: (k) => beep(520, 0.03, "square", 0.025 * k),
    throw: (k) => boom(0.12, 1400, 0.05 * k, "highpass"),
    holy: (k) => EXTRA.playJingle([784, 1046], 0.06, "triangle", 0.05 * k),
    splash(k) {
      boom(0.3, 3200, 0.11 * k, "highpass");
      EXTRA.playJingle([1318, 1046, 1568], 0.05, "sine", 0.05 * k);
    },
    bank: (k) => EXTRA.playJingle([523, 659, 784, 1046], 0.08, "triangle", 0.07 * k),
    zone: (k) => EXTRA.playJingle([147, 156, 147], 0.12, "sawtooth", 0.05 * k),
    slam(k) {
      boom(0.45, 700, 0.24 * k);
      beep(60, 0.25, "square", 0.06 * k);
    },
    hurl: (k) => boom(0.3, 900, 0.16 * k, "highpass"),
    thud(k, e) {
      if (e.kind === "lamiera" || e.kind === "ferro" || e.kind === "fusto") beep(1400 + Math.random() * 500, 0.04, "triangle", 0.03 * k);
      else boom(0.07, 700, 0.08 * k);
    },
    crack: (k) => boom(0.28, 1100, 0.18 * k),
    fuse: (k) => EXTRA.playJingle([880, 880, 880, 988], 0.13, "square", 0.04 * k),
    blast(k) {
      boom(0.7, 500, 0.32 * k);
      beep(48, 0.4, "square", 0.08 * k);
    },
    dong(k, e) {
      [196, 392, 588].forEach((hz, i) => beep(hz, 1.1 - i * 0.3, "sine", [0.16, 0.07, 0.04][i] * Math.max(k, 0.35)));
    },
    gold: (k) => EXTRA.playJingle([1568, 2093, 1760, 2349], 0.08, "sine", 0.05 * k),
    golddown: (k) => EXTRA.playJingle([784, 988, 1175, 1568, 1976], 0.08, "square", 0.05 * k),
    bossdown: (k) => EXTRA.playJingle([392, 523, 659, 784, 1046], 0.1, "square", 0.06 * k),
    ambush: (k) => EXTRA.playJingle([311, 466], 0.07, "sawtooth", 0.05 * k),
    convert: (k) => EXTRA.playJingle([392, 370, 349, 262], 0.13, "sawtooth", 0.04 * k)
  };

  // ----------------------------------------
  // 3. COMANDI
  // ----------------------------------------
  const btn = (a) => document.querySelector(`[data-action="${a}"]`);
  const menuBtn = btn("menu");
  const menuText = menuBtn ? menuBtn.textContent : "MENU";
  const keys = new Set();
  let stick = null;        // dito (o mouse) sul tasto A: { id, x0, y0, dx, dy }
  let mouse = null;        // { x, y, down } sullo schermo di gioco
  let wantWeapon = null;
  let wantDash = false;
  let wantHoly = "";       // "" | mira (dove punto) | auto (dal pulsante)
  let pad = null;          // levetta destra e grilletto del controller
  let padHeld = false;
  let holyHeld = false;
  let lastAim = null;

  function releaseAll() {
    keys.clear();
    stick = null;
    if (mouse) mouse.down = false;
    wantWeapon = null;
    wantDash = false;
    wantHoly = "";
    lastAim = null;
    for (const k in inputDown) inputDown[k] = false;
    for (const k in EXTRA._overlayLatch) EXTRA._overlayLatch[k] = false;
  }

  function cycleWeapon(step) {
    if (!me || me.team !== "vivo") return;
    let w = wantWeapon === null ? me.weapon : wantWeapon;
    for (let i = 0; i < 3; i++) {
      w = (w + step + 3) % 3;
      if (me.ammo[w] > 0) break;
    }
    wantWeapon = w;
  }

  // Chi stava ancora sparando non deve premere RIGIOCA senza volerlo
  const justEnded = () => phase === "results" && clock - since < 0.7;
  const playing = () => active && phase === "play" && !overlay;

  window.addEventListener("keydown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    if (["Space", "Digit1", "Digit2", "Digit3", "Tab"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape" || e.code === "KeyM") {
      // il gioco sotto non deve sentirlo, se no uscendo si apre il menu di viaggio
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (e.repeat) return;
    if (e.code === "Escape" || e.code === "KeyM") {
      goBack();
      return;
    }
    keys.add(e.code);
    if (!playing()) return;
    if (/^Digit[123]$/.test(e.code)) wantWeapon = Number(e.code.slice(5)) - 1;
    if (e.code === "KeyQ" || e.code === "KeyE") cycleWeapon(1);
    if (e.code === "KeyG" || e.code === "KeyR") wantHoly = "mira";
    if (["Space", "ShiftLeft", "ShiftRight", "KeyX", "KeyB"].includes(e.code)) wantDash = true;
  }, true);
  window.addEventListener("keyup", (e) => keys.delete(e.code), true);

  // Tasto A: un tocco spara al più vicino, tenuto premuto e trascinato mira dove si vuole
  if (btn("a")) btn("a").addEventListener("pointerdown", (e) => {
    if (playing()) stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
  });
  if (btn("b")) btn("b").addEventListener("pointerdown", () => { if (playing()) wantDash = true; });
  if (menuBtn) menuBtn.addEventListener("pointerdown", () => { if (playing()) cycleWeapon(1); });

  function toScreen(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * VH };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!active) return;
    e.preventDefault();
    if (typeof initAudio === "function") initAudio();
    if (justEnded()) return;
    const p = toScreen(e);
    const b = getButtons().find((q) => !q.disabled && p.x >= q.x - 4 && p.x <= q.x + q.w + 4 && p.y >= q.y - 4 && p.y <= q.y + q.h + 4);
    if (b) {
      focusId = b.id;
      press(b.id);
      return;
    }
    if (e.pointerType === "mouse" && playing()) {
      if (e.button === 2) {
        mouse = { ...p, down: Boolean(mouse && mouse.down) };
        wantHoly = "mira";
      } else mouse = { ...p, down: true, hit: true };
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (!active) return;
    if (stick && e.pointerId === stick.id) {
      stick.dx = e.clientX - stick.x0;
      stick.dy = e.clientY - stick.y0;
    } else if (e.pointerType === "mouse") mouse = { ...toScreen(e), down: Boolean(mouse && mouse.down), hit: Boolean(mouse && mouse.hit) };
  });
  ["pointerup", "pointercancel"].forEach((type) => window.addEventListener(type, (e) => {
    if (stick && e.pointerId === stick.id) {
      stick.up = true;
      stick.upAt = clock;
    }
    if (e.pointerType === "mouse" && mouse) mouse.down = false;
  }));
  canvas.addEventListener("wheel", (e) => {
    if (!playing()) return;
    e.preventDefault();
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("blur", () => { if (active) releaseAll(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing()) {
      overlay = "pause";
      releaseAll();
    }
  });

  function readPad() {
    pad = null;
    if (!window.GAMEPAD || !GAMEPAD.isConnected()) return;
    const gp = GAMEPAD.getActive()[0];
    if (!gp) return;
    const v = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
    const rx = gp.axes[2] || 0;
    const ry = gp.axes[3] || 0;
    pad = { aim: Math.hypot(rx, ry) > 0.35 ? Math.atan2(ry, rx) : null, fire: v(7) > 0.4, lx: gp.axes[0] || 0, ly: gp.axes[1] || 0 };
    const shoulder = v(4) > 0.4 || v(5) > 0.4;
    if (shoulder && !padHeld) cycleWeapon(v(5) > 0.4 ? 1 : -1);
    padHeld = shoulder;
    if (v(6) > 0.4 && !holyHeld) wantHoly = "mira";
    holyHeld = v(6) > 0.4;
  }

  function readControls() {
    readPad();
    const ctl = {
      mx: (inputDown.right ? 1 : 0) - (inputDown.left ? 1 : 0),
      my: (inputDown.down ? 1 : 0) - (inputDown.up ? 1 : 0),
      aim: null, fire: false, dash: wantDash, weapon: wantWeapon,
      holy: Boolean(wantHoly), holyAuto: wantHoly === "auto", far: 0
    };
    if (pad && Math.hypot(pad.lx, pad.ly) > 0.25) {
      ctl.mx = pad.lx;
      ctl.my = pad.ly;
    }
    if (mouse && !coarse() && !(pad && pad.aim !== null)) {
      const p = place(me.x, me.y);
      ctl.aim = Math.atan2(mouse.y - (p.y - 11), mouse.x - p.x);
      ctl.fire = mouse.down || Boolean(mouse.hit); // anche un click più corto di un fotogramma
      mouse.hit = false;
      ctl.far = Math.hypot(mouse.y - p.y, mouse.x - p.x) / T;
    }
    if (pad && pad.aim !== null) ctl.aim = pad.aim;
    if (pad && pad.fire) ctl.fire = true;
    if (keys.has("KeyZ") || keys.has("Enter")) {
      if (!ctl.fire && !(pad && pad.aim !== null)) ctl.aim = null; // coi tasti mira da sola
      ctl.fire = true;
    }
    if (stick) {
      ctl.fire = true;
      const far = Math.hypot(stick.dx, stick.dy) > 14;
      ctl.aim = far ? Math.atan2(stick.dy, stick.dx) : null;
      // il tocco non si perde se arriva un attimo prima che l'arma sia pronta
      if (stick.up && (me.cool <= 0 || clock - stick.upAt > 0.25)) stick = null;
    }
    lastAim = ctl.aim;
    wantDash = false;
    wantWeapon = null;
    wantHoly = "";
    return ctl;
  }

  // ----------------------------------------
  // 4. PULSANTI SULLO SCHERMO
  // ----------------------------------------
  function getButtons() {
    if (overlay === "help") return [{ id: "ok", label: "HO CAPITO", x: 170, y: 246, w: 140, h: 30 }];
    if (overlay === "pause") {
      return [
        { id: "stay", label: "CONTINUA", x: 100, y: 160, w: 130, h: 32 },
        { id: "quit", label: "ESCI", x: 250, y: 160, w: 130, h: 32, red: true }
      ];
    }
    if (phase === "menu") {
      return [
        { id: "less", label: "◀", x: 196, y: 108, w: 34, h: 30, disabled: rivals <= 1 },
        { id: "more", label: "▶", x: 290, y: 108, w: 34, h: 30, disabled: rivals >= 6 },
        ...J.LEVELS.map((l, i) => ({ id: `lv${i}`, label: l.name, x: 122 + i * 82, y: 152, w: 76, h: 30, on: level === i })),
        { id: "start", label: "GIOCA", x: 122, y: 200, w: 240, h: 36, main: true },
        { id: "help", label: "COME SI GIOCA", x: 122, y: 246, w: 136, h: 30 },
        { id: "quit", label: "ESCI", x: 266, y: 246, w: 96, h: 30, red: true }
      ];
    }
    if (phase === "results") {
      return [
        { id: "again", label: "RIGIOCA", x: 118, y: 246, w: 118, h: 32, main: true },
        { id: "menu", label: "MENU", x: 246, y: 246, w: 118, h: 32 }
      ];
    }
    if (phase === "play") {
      const list = [{ id: "pause", label: "II", x: 444, y: 6, w: 28, h: 24, quiet: true }];
      if (me && me.team === "vivo") J.WEAPONS.forEach((w, i) => list.push({ id: `w${i}`, x: 150 + i * 62, y: 256, w: 58, h: 28, weapon: i }));
      if (me && me.team === "vivo" && mode === "cristiano") list.push({ id: "holy", x: 344, y: 248, w: 52, h: 36, holy: true });
      return list;
    }
    return [];
  }

  function press(id) {
    if (id !== "pause" && id !== "holy" && !/^w\d$/.test(id)) playBeep(620, 0.04, "square", 0.035);
    if (id === "less") rivals--;
    else if (id === "more") rivals++;
    else if (/^lv/.test(id)) level = Number(id.slice(2));
    else if (id === "start" || id === "again") startMatch();
    else if (id === "help") overlay = "help";
    else if (id === "ok" || id === "stay") {
      overlay = "";
      releaseAll();
    } else if (id === "pause") {
      overlay = "pause";
      releaseAll();
    } else if (id === "menu") setPhase("menu");
    else if (id === "holy") wantHoly = "auto";
    else if (/^w\d$/.test(id)) wantWeapon = Number(id.slice(1));
    else if (id === "quit") {
      if (overlay === "pause") {
        overlay = "";
        match = null;
        setPhase("menu");
      } else close();
    }
    if (id !== "quit" && phase !== "play") savePrefs();
  }

  function goBack() {
    if (overlay) press(overlay === "help" ? "ok" : "stay");
    else if (phase === "play") press("pause");
    else if (phase === "results") press("menu");
    else if (phase === "menu") press("quit");
  }

  // Frecce e tasti A/B nei menu
  function menuKeys() {
    const latch = EXTRA._overlayLatch;
    if (phase === "end" || justEnded()) {
      for (const k in latch) latch[k] = false;
      return;
    }
    const list = getButtons().filter((b) => !b.disabled);
    if (!list.some((b) => b.id === focusId)) {
      const first = list.find((b) => ["start", "again", "ok", "stay"].includes(b.id));
      focusId = first ? first.id : list[0] ? list[0].id : "";
    }
    const cur = list.find((b) => b.id === focusId);
    const go = latch.left ? [-1, 0] : latch.right ? [1, 0] : latch.up ? [0, -1] : latch.down ? [0, 1] : null;
    if (go && cur) {
      const cx = cur.x + cur.w / 2;
      const cy = cur.y + cur.h / 2;
      const next = list.filter((b) => b !== cur).map((b) => {
        const dx = b.x + b.w / 2 - cx;
        const dy = b.y + b.h / 2 - cy;
        const along = dx * go[0] + dy * go[1];
        return { b, along, score: along + Math.abs(dx * go[1] + dy * go[0]) * 2 };
      }).filter((q) => q.along > 8).sort((p, q) => p.score - q.score)[0];
      if (next) {
        focusId = next.b.id;
        playBeep(520, 0.03, "square", 0.025);
      }
    }
    const a = latch.a;
    const b = latch.b;
    for (const k in latch) latch[k] = false;
    if (a && focusId) press(focusId);
    else if (b) goBack();
  }

  // ----------------------------------------
  // 5. PARTITA
  // ----------------------------------------
  function savePrefs() {
    try { localStorage.setItem("THE_GAME_2_jackers_scelte", JSON.stringify({ rivals, level })); } catch (e) {}
  }

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem("THE_GAME_2_jackers_scelte") || "{}");
      if (p.rivals >= 1 && p.rivals <= 6) rivals = p.rivals;
      if (p.level >= 0 && p.level <= 2) level = p.level;
      Object.keys(MODES).forEach((k) => { best[k] = Number(localStorage.getItem(MODES[k].best)) || 0; });
    } catch (e) {}
  }

  function startMatch() {
    const mine = isOnline() ? ONLINE.getCharacter() : "nick";
    const others = IDS.filter((id) => id !== mine).sort(() => Math.random() - 0.5).slice(0, rivals);
    match = J.createMatch({ mode, level, players: [{ who: mine, cpu: false }, ...others.map((who) => ({ who, cpu: true }))] });
    match.events = [];
    me = match.actors[0];
    freeArt();
    shade = {};
    seen = {};
    match.map.order.forEach((f) => {
      shade[f] = match.map.floors[f].rooms.map(() => 1);
      seen[f] = match.map.floors[f].rooms.map(() => false);
    });
    sparks = [];
    texts = [];
    rings = [];
    told = false;
    feed = [];
    shake = 0;
    flashRed = 0;
    setPhase("play");
    snapCam();
    banner = null;
    lastTick = 0;
    say(mode === "cristiano" ? "RESISTI IN CHIESA!" : "TUTTI CONTRO TUTTI!", MODES[mode].color, 2.2);
  }

  function freeArt() {
    Object.values(art).forEach((a) => {
      a.base.width = 0;
      a.walls.width = 0;
    });
    art = {};
  }

  function artOf(f) {
    if (!art[f]) {
      art[f] = A.floorArt(match.map, f);
      // Se il browser azzera la memoria grafica si ridisegna tutto
      const drop = () => { delete art[f]; };
      art[f].base.addEventListener("contextrestored", drop);
      art[f].walls.addEventListener("contextrestored", drop);
    }
    return art[f];
  }

  let banner = null;       // annuncio grande all'apertura del laboratorio
  let lastTick = 0;
  let siren = 0;

  function announce(title, lines, color, secs = 4) {
    toast = null;
    banner = { title, lines, color, until: clock + secs, from: clock };
  }

  function say(text, color, secs = 1.6) {
    toast = { text, color, until: clock + secs, from: clock };
  }

  function burst(e, color, n, power = 2.4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = power * (0.4 + Math.random() * 0.8);
      sparks.push({ f: e.f, x: e.x, y: e.y, z: 0.35, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 2, life: 0.35 + Math.random() * 0.3, color, size: 2 + Math.random() * 2 });
    }
    if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
  }

  let told = false;        // il consiglio del confessionale si dà una volta sola
  let goldSeen = false;    // il Cristiano d'oro si annuncia la prima volta che lo vedo
  let killer = "";         // chi mi ha steso
  const label = (a) => (a ? (a.boss ? "Il Vescovo" : a.who ? nameOf(a.who) : "Un Cristiano") : "Un Cristiano");

  function handle(e) {
    const mine = e.id === me.id;
    const by = e.by ? match.actors.find((a) => a.id === e.by) : null;
    const d = e.f === undefined ? 0 : e.f === me.f ? Math.hypot(e.x - me.x, e.y - me.y) : 99;
    const k = mine ? 1 : clamp(1 - d / 11, 0, 0.75);
    if (SFX[e.type] && k > 0) SFX[e.type](k, e);
    if (e.type === "shot" && mine) shake = Math.max(shake, e.w === 2 ? 0.16 : 0.05);
    else if (e.type === "spark" && d < 10) burst(e, "#ffe08a", 3, 1.6);
    else if (e.type === "hit" && d < 10) {
      burst(e, RED, 4, 2);
      if (mine) {
        flashRed = 0.35;
        shake = Math.max(shake, 0.18);
      } else if (e.by === me.id) texts.push({ f: e.f, x: e.x + (Math.random() - 0.5) * 0.5, y: e.y - 1, text: String(e.dmg), color: GOLD, t: 0 });
    } else if (e.type === "die") {
      const dead = match.actors.find((a) => a.id === e.id);
      if (d < 11) burst(e, e.team === "cristiano" ? "#f4f1ff" : RED, 14, 3.2);
      if (dead && dead.who && by) {
        feed.push({ a: label(by), b: label(dead), how: e.how, t: clock });
        if (feed.length > 3) feed.shift();
      }
      if (mine) {
        shake = 0.4;
        killer = by && by !== me && by.who ? label(by).toUpperCase() : "";
      }
      else if (e.by === me.id && dead && dead.who && !mine) say(e.bounty ? `TAGLIA RISCOSSA: ${label(dead).toUpperCase()}! +1,5` : `${label(dead).toUpperCase()} È FUORI!`, GOLD, 1.4);
    } else if (e.type === "money" || e.type === "pack") {
      if (d < 10) texts.push({ f: e.f, x: e.x, y: e.y - 1.1, text: `+${e.money} €`, color: GREEN, t: 0, big: mine });
      if (mine && e.type === "pack") say("PACCO PRESO!", GREEN, 1.2);
      if (mine && !told && me.money >= 90 && !match.raid) {
        told = true;
        say("METTILI AL SICURO: CONFESSIONALE!", GOLD, 2.6);
      }
    } else if (e.type === "cake" && d < 10) {
      texts.push({ f: e.f, x: e.x, y: e.y - 1.1, text: "TIRAMISÙ! +35", color: GOLD, t: 0, big: mine });
      burst(e, "#fdf0d5", 8, 2);
    } else if (e.type === "empty" && mine) say("COLPI FINITI", RED, 0.8);
    else if (e.type === "ambush" && d < 7) texts.push({ f: e.f, x: e.x, y: e.y - 1.4, text: "!", color: RED, t: 0, big: true });
    else if (e.type === "grate" && d < 10) burst(e, "#9aa6b5", 8, 2);
    else if (e.type === "holy" && mine) texts.push({ f: e.f, x: e.x, y: e.y - 1.1, text: "ACQUA SANTA +1", color: CYAN, t: 0, big: true });
    else if (e.type === "splash" && d < 13) {
      rings.push({ f: e.f, x: e.x, y: e.y, t: 0 });
      burst(e, "#a9e4f5", 16, 3.4);
      if (mine && e.n) texts.push({ f: e.f, x: e.x, y: e.y - 1, text: `${e.n} BLOCCAT${e.n > 1 ? "I" : "O"}!`, color: CYAN, t: 0, big: true });
    } else if (e.type === "bank" && mine) {
      say(`${e.money} € AL SICURO`, GREEN, 1.8);
      texts.push({ f: e.f, x: e.x, y: e.y - 1.1, text: `${e.tithe} € al Don`, color: GOLD, t: 0, big: true });
    } else if (e.type === "slam" && d < 12) {
      burst(e, RED, 18, 3.6);
      if (d < 6) shake = Math.max(shake, 0.25);
    } else if (e.type === "boss") {
      announce("ARRIVA IL VESCOVO!", ["È nel laboratorio. Dove vedi ROSSO, spostati:", "chi lo stende fa cadere 300 € e prende 10 punti."], RED);
      boom(0.5, 300, 0.2);
      EXTRA.playJingle([196, 185, 165, 131], 0.22, "sawtooth", 0.06);
    } else if (e.type === "bossdown") {
      const who = match.actors.find((a) => a.id === e.by);
      say(`IL VESCOVO È CADUTO${who === me ? ": PRENDI I SOLDI!" : ""}`, GOLD, 2.2);
      if (d < 13) burst(e, GOLD, 30, 4);
    } else if (e.type === "raid") {
      announce("RETATA!", ["I soldi in tasca valgono solo se sei IN CHIESA", "quando scade il tempo. Corri!"], CYAN);
    } else if (e.type === "thud") {
      if (d < 10) burst(e, { sabbia: "#cdb583", cassa: "#a17a4c", pallet: "#b88a55" }[e.kind] || "#ffe08a", 2, 1.5);
    } else if (e.type === "crack") {
      if (d < 11) burst(e, { sabbia: "#cdb583", cassa: "#a17a4c", pallet: "#b88a55", fusto: "#ff9e00" }[e.kind] || "#aab4c3", 14, 2.8);
    } else if (e.type === "blast") {
      rings.push({ f: e.f, x: e.x, y: e.y, t: 0, r: J.BLAST.r, fire: true });
      if (d < 13) {
        burst(e, "#ff9e00", 18, 4.4);
        burst(e, "#ffe08a", 12, 3);
        burst(e, "#5a5a66", 10, 2);
      }
      if (d < 8) shake = Math.max(shake, 0.4);
    } else if (e.type === "soul") {
      if (e.by === me.id) texts.push({ f: e.f, x: e.x, y: e.y - 1.5, text: `+${e.n} PUNT${e.n > 1 ? "I" : "O"}`, color: GOLD, t: 0, big: e.n > 1 });
    } else if (e.type === "dong") {
      if (d < 11) burst(e, GOLD, 8, 2.4);
    } else if (e.type === "pray") {
      const who = match.actors.find((a) => a.id === e.by);
      say(who === me ? "DIN DON DAN: TUTTI A PREGARE!" : `${label(who).toUpperCase()} SUONA LA CAMPANA: SI PREGA!`, GOLD, 2.6);
      shake = Math.max(shake, 0.2);
    } else if (e.type === "golddown") {
      say(e.by === me.id ? "PRESO! RACCOGLI L'ORO!" : "IL CRISTIANO D'ORO È CADUTO", GOLD, 2.2);
      if (d < 13) burst(e, GOLD, 30, 4);
    } else if (e.type === "goldgone") {
      if (d < 13) burst(e, GOLD, 24, 3);
      if (goldSeen) say("IL CRISTIANO D'ORO È SVANITO", GOLD, 1.8);
    } else if (e.type === "crown") {
      say(mine ? "HAI LA CORONA: TI CERCANO TUTTI!" : `CORONA A ${label(match.actors.find((a) => a.id === e.id)).toUpperCase()}: VALE 1,5`, GOLD, 1.8);
    } else if (e.type === "open") {
      announce("TUTTI PER SÉ!", ["Accumula più droga che puoi, attento ai cristiani,", "ma anche ai tuoi amici!"], RED, 4.8);
      EXTRA.playSuccess();
      shake = 0.25;
    } else if (e.type === "bells") {
      say("LE CAMPANE! LA CHIESA SI RIEMPIE", RED, 2.6);
      [0, 700, 1400].forEach((ms) => setTimeout(() => { if (active) { beep(196, 0.6, "triangle", 0.09); beep(294, 0.5, "sine", 0.05); } }, ms));
    } else if (e.type === "last") {
      const who = match.actors.find((a) => a.id === e.id);
      say(who === me ? "SEI L'ULTIMO! RESISTI!" : `RESTA SOLO ${label(who).toUpperCase()}`, GOLD, 2.6);
    } else if (e.type === "respawn" && mine) {
      snapCam();
      if (mode === "cristiano" && me.team === "vivo") say(match.open ? "DI NUOVO IN CHIESA!" : "IN PIEDI! RESISTI!", GOLD, 1.8);
    } else if (e.type === "convert" && mine) {
      const key = coarse() ? "A" : "click";
      announce("ORA SEI UN CRISTIANO!", [`Tocca ${key}: colpo veloce. Tieni premuto: lo carichi,`, "arriva più lontano e fa più male. Prendili!"], RED, 3.6);
    }
    else if (e.type === "arrive" && mine) {
      snapCam();
      if (mode === "tutti" || e.f === J.LAB) say(match.map.floors[e.f].name.toUpperCase(), GOLD, 1.2);
    } else if (e.type === "end") {
      setPhase("end");
      const won = match.winner === me;
      say(match.reason === "setta" ? "NON RESTA PIÙ NESSUNO" : "TEMPO SCADUTO!", won ? GOLD : CREAM, 2.4);
      if (won) EXTRA.playSuccess();
      else EXTRA.playError();
      const score = mode === "tutti" ? me.points : J.inRace(me) ? J.purse(me) : 0;
      match.record = score > (best[mode] || 0);
      if (match.record) {
        best[mode] = score;
        try { localStorage.setItem(MODES[mode].best, String(score)); } catch (err) {}
      }
      sentences = me.seized ? `«I carabinieri ti hanno preso ${me.seized} €. A me bastava il 20%.»` : pickSentence(won);
    }
  }

  function pickSentence(won) {
    const list = mode === "cristiano"
      ? (won
        ? ["«Bravo. La metà va in offerte, ovviamente.»", "«Con questi rifacciamo il tetto. O il divano.»", "«Il Signore vede tutto. Io ho visto solo i soldi.»"]
        : match.reason === "setta"
          ? ["«Benvenuti nella setta. La quota è mensile.»", "«Il mantello si lava a trenta gradi.»"]
          : ["«Pazienza, figliolo. La roba però lasciala qui.»", "«Correvi come la perpetua.»"])
      : (won
        ? ["«Vai in pace. Gli altri ci sono già andati.»", "«Mira benedetta, l'ho detto io.»"]
        : ["«Porgi l'altra guancia, ma non così spesso.»", "«Tre Ave Maria e un po' di mira.»"]);
    return list[Math.floor(Math.random() * list.length)];
  }

  // ----------------------------------------
  // 6. TELECAMERA E SCENA
  // ----------------------------------------
  function camTarget() {
    const w = match.map.w * T;
    const h = match.map.h * T;
    let ox = 0;
    let oy = 0;
    // col mouse si guarda un po' più in là, dove si mira
    if (mouse && !coarse() && phase === "play") {
      ox = (mouse.x - W / 2) * 0.12;
      oy = (mouse.y - VH / 2) * 0.12;
    }
    return { x: clamp(me.x * T - W / 2 + ox, -10, w - W + 10), y: clamp(me.y * T - VH / 2 - 8 + oy, -34, h - VH + 34) };
  }

  function snapCam() {
    const p = camTarget();
    cam.x = p.x;
    cam.y = p.y;
  }

  const place = (x, y) => ({ x: x * T - cam.x, y: y * T - cam.y });

  function canSpot(a) {
    if (a === me) return true;
    if (a.f !== me.f) return false;
    const ra = J.roomAt(match.map, a.f, a.x, a.y);
    const rm = J.roomAt(match.map, me.f, me.x, me.y);
    if (ra >= 0 && ra === rm) return true;
    return J.canSee(match.map, me.f, me.x, me.y, a.x, a.y);
  }

  function drawActor(a, x, y) {
    if (a.dashT > 0) {
      for (let i = 3; i > 0; i--) {
        c.globalAlpha = 0.36 - i * 0.09;
        const bx = x - a.dashX * 11 * i;
        const by = y - a.dashY * 11 * i;
        if (a.team === "vivo") A.drawSurvivor(c, a, bx, by, profile(a.who));
        else A.drawFoe(c, a, bx, by, null, clock);
      }
      c.globalAlpha = 1;
    }
    if (a.safe > 0 && a.team === "vivo" && Math.floor(clock * 12) % 2) c.globalAlpha = 0.55;
    if (a === me) {
      c.strokeStyle = GREEN;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, y, 13, 6, 0, 0, TAU);
      c.stroke();
    }
    if (a.team === "vivo") A.drawSurvivor(c, a, x, y, profile(a.who));
    else if (a.boss) {
      // se mi copre lo si vede in trasparenza
      if (me.f === a.f && !me.dead && a.y > me.y && a.y - me.y < 2.6 && Math.abs(a.x - me.x) < 1.2) c.globalAlpha = 0.5;
      A.drawBoss(c, a, x, y, clock);
    } else if (a.gold) A.drawGold(c, a, x, y, clock);
    else if (a.pray) {
      // inginocchiato
      c.save();
      c.translate(x, y);
      c.scale(1, 0.84);
      A.drawFoe(c, a, 0, 0, a.who ? profile(a.who).shirtColor : null, clock);
      c.restore();
    } else A.drawFoe(c, a, x, y, a.who ? profile(a.who).shirtColor : null, clock);
    c.globalAlpha = 1;
    if (a.pray) A.drawPray(c, x, y, clock);
    else if (a.stun > 0) A.drawWet(c, x, y, clock, a.boss);
    if (a.hurt > 0 && a.team === "vivo") {
      c.globalAlpha = 0.5;
      A.glow(c, x, y - 12, 18, RED, 0.6);
      c.globalAlpha = 1;
    }
  }

  function drawTags(a, x, y) {
    if (a.boss) return; // la sua vita sta in alto, grande
    const top = y - (a.team === "vivo" ? 38 : 50);
    if (a.who || a.hp < a.maxHp) {
      const w = a.who ? 30 : 22;
      box(c, x - w / 2 - 1, top - 1, w + 2, 6, INK);
      box(c, x - w / 2, top, w, 4, "#3a2230");
      const k = clamp(a.hp / a.maxHp, 0, 1);
      box(c, x - w / 2, top, w * k, 4, a.team === "cristiano" ? "#e9e4f5" : k > 0.5 ? GREEN : k > 0.25 ? GOLD : RED);
    }
    if (a.who) text(a === me ? "TU" : nameOf(a.who).toUpperCase(), x, top - 4, 9, a === me ? GREEN : "#ffffff");
    if (a.who && match.map.def.cover && J.inCover(match.map, a)) A.drawShield(c, x + 21, top + 2);
    if (a.id === match.crown) A.drawCrown(c, x, top - 14);
    if (a.take) {
      const need = J.LOOT[a.take.st.type].time;
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.arc(x, y - 14, 20, 0, TAU);
      c.stroke();
      c.strokeStyle = a.take.st.type === "erba" ? GREEN : a.take.st.type === "confessione" ? GOLD : CYAN;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(x, y - 14, 20, -Math.PI / 2, -Math.PI / 2 + (a.take.t / need) * TAU);
      c.stroke();
    }
  }

  function drawScene(dt) {
    const map = match.map;
    const f = me.f;
    const { base, walls } = artOf(f);
    const fl = map.floors[f];
    const to = camTarget();
    const k = Math.min(1, dt * 9);
    cam.x += (to.x - cam.x) * k;
    cam.y += (to.y - cam.y) * k;
    const keep = { x: cam.x, y: cam.y };
    if (shake > 0) {
      cam.x += (Math.random() - 0.5) * 9 * Math.min(0.4, shake);
      cam.y += (Math.random() - 0.5) * 9 * Math.min(0.4, shake);
      shake = Math.max(0, shake - dt);
    }
    cam.x = Math.round(cam.x * S) / S;
    cam.y = Math.round(cam.y * S) / S;

    box(c, 0, 0, W, VH, "#07070d");
    blit(base, cam.x, cam.y, 0, 0, W, VH);

    // Buio stanza per stanza
    const room = J.roomAt(map, f, me.x, me.y);
    const here = new Set();
    if (room >= 0) here.add(room);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      // sulla soglia si vedono tutte e due le stanze
      if (room < 0) here.add(J.roomAt(map, f, me.x + dx, me.y + dy));
    });
    fl.rooms.forEach((r, i) => {
      if (here.has(i)) seen[f][i] = true;
      const lit = r.dark === undefined ? 0.5 : r.dark === false && !here.has(i) ? 0.55 : seen[f][i] ? 0.8 : 0.93;
      const want = here.has(i) ? 0 : lit;
      shade[f][i] += (want - shade[f][i]) * Math.min(1, dt * 7);
    });

    // Cose a terra
    match.cakes.forEach((q) => { if (q.f === f && spotted(q)) { const p = place(q.x, q.y); A.drawCake(c, p.x, p.y, clock); } });
    match.packs.forEach((q) => { if (q.f === f && spotted(q)) { const p = place(q.x, q.y); A.drawPack(c, p.x, p.y, clock); } });

    match.holy.forEach((q) => { if (q.f === f && spotted(q)) { const p = place(q.x, q.y); A.drawHoly(c, p.x, p.y, clock); } });
    match.zones.forEach((z) => { if (z.f === f) { const p = place(z.x, z.y); A.drawZone(c, p.x, p.y, z.r * T, 1 - z.t / z.time, clock); } });
    // Resti dei ripari rotti e fusti accesi
    match.map.covers.forEach((q) => { if (q.f === f && q.down > 0) { const p = place(q.cx, q.cy); A.drawCover(c, q, p.x, p.y, clock); } });
    match.fuses.forEach((z) => { if (z.f === f) { const p = place(z.x, z.y); A.drawZone(c, p.x, p.y, z.r * T, 1 - z.t / z.time, clock); } });
    match.lanes.forEach((l) => { if (l.f === f) { const p = place(l.x, l.y); A.drawLane(c, p.x, p.y, l.ang, l.len * T, l.r * T, 1 - l.t / l.time); } });
    const lord = match.boss;
    if (lord && !lord.dead && lord.f === f && lord.swing > 0) {
      const p = place(lord.x, lord.y);
      A.drawCone(c, p.x, p.y, lord.aim, J.BOSS.reach * T, 1 - lord.swing / J.BOSS.windup);
    }
    match.actors.forEach((a) => {
      if (!a.gold || goldSeen || a.dead || a.f !== f || !canSpot(a) || Math.hypot(a.x - me.x, a.y - me.y) > 9) return;
      goldSeen = true;
      say("IL CRISTIANO D'ORO! PRENDILO!", GOLD, 2.4);
    });

    // Fiammelle e bolle: poca roba, solo nelle stanze accese
    const alive = map.floors[f].props.filter(([kind, x, y]) => (kind === "candele" || kind === "alambicco" || kind === "campana") && spotted({ f, x: x + 0.5, y: y + 0.5 }));

    // Riga per riga: muro, poi chi ci sta davanti
    const lit = [];
    const dim = [];
    match.actors.forEach((a) => {
      if (a.dead || a.f !== f || !canSpot(a)) return;
      const r = J.roomAt(map, f, a.x, a.y);
      (a === me || r < 0 || shade[f][r] < 0.45 ? lit : dim).push(a);
    });
    lit.sort((a, b) => a.y - b.y);
    const r0 = Math.max(0, Math.floor(cam.y / T) - 1);
    const r1 = Math.min(map.h - 1, Math.floor((cam.y + VH + WALL) / T));
    const standing = map.covers.filter((q) => q.f === f && q.down <= 0 && q.cy >= r0 && q.cy <= r1 && q.x * T - cam.x > -40 && q.x * T - cam.x < W + 40);
    for (let r = r0; r <= r1; r++) {
      // nella tela dei muri tutto è spostato in giù di WALL
      blit(walls, cam.x, r * T, 0, r * T - WALL - cam.y, W, T + WALL);
      standing.forEach((q) => {
        if (q.cy !== r) return;
        const p = place(q.cx, q.cy);
        box(c, p.x + 2, p.y + T - 6, T + 1, 7, "rgba(0,0,0,0.3)");
        A.drawCover(c, q, p.x, p.y, clock);
        if (q.lit) A.glow(c, p.x + 14, p.y + 6, 26, "#ff5d2e", 0.5 + Math.sin(clock * 30) * 0.4);
      });
      alive.forEach(([kind, x, y]) => {
        if (y !== r) return;
        const px = x * T - cam.x;
        const py = y * T - cam.y;
        if (px < -40 || px > W + 40) return;
        if (kind === "candele") {
          A.glow(c, px + 14, py - 4, 22, "#ff9e00", 0.3 + Math.sin(clock * 5 + x) * 0.05);
          [[5, 9], [10, 12], [15, 10], [20, 13]].forEach(([dx, h], i) => box(c, px + dx + 0.5, py + 6 - h - Math.sin(clock * 9 + i * 2 + x) * 0.8, 2, 4, "#ffd166"));
        } else if (kind === "campana") A.drawBell(c, px, py, match.bell ? match.bell.swing : 0, clock);
        else {
          for (let i = 0; i < 3; i++) {
            const k = (clock * 0.7 + i / 3 + x * 0.3) % 1;
            c.globalAlpha = 1 - k;
            box(c, px + 6 + (i % 2) * 14, py - 9 - k * 12, 2.5, 2.5, i % 2 ? "#ff9fb2" : "#a7f3d8");
          }
          c.globalAlpha = 1;
        }
      });
      lit.forEach((a) => {
        if (Math.floor(a.y) !== r) return;
        const p = place(a.x, a.y);
        drawActor(a, p.x, p.y);
      });
    }

    match.bullets.forEach((b) => {
      if (b.f !== f || !spotted(b)) return;
      const p = place(b.x, b.y);
      A.drawBullet(c, p.x, p.y - 11, b);
    });
    match.vials.forEach((v) => {
      if (v.f !== f) return;
      const k = v.t / v.time;
      const p = place(v.x0 + (v.x1 - v.x0) * k, v.y0 + (v.y1 - v.y0) * k);
      c.save();
      c.translate(p.x, p.y - 10 - Math.sin(k * Math.PI) * 20);
      c.rotate(k * 9);
      A.drawVial(c, 0, 0, 0.9);
      c.restore();
    });
    // Croci del Vescovo: quelle lanciate girano, quelle della pioggia cadono
    match.crosses.forEach((q) => {
      if (q.f !== f) return;
      const p = place(q.x, q.y);
      A.glow(c, p.x, p.y - 10, 24, RED, 0.5);
      A.woodCross(c, p.x, p.y - 10, clock * 16, 1.9);
    });
    match.zones.forEach((z) => {
      if (!z.rain || z.f !== f || z.t > 0.32) return;
      const p = place(z.x, z.y);
      A.woodCross(c, p.x, p.y - 12 - (z.t / 0.32) * 130, Math.PI, 1.7);
    });
    rings.forEach((q) => {
      if (q.f !== f) return;
      const p = place(q.x, q.y);
      c.globalAlpha = 1 - q.t;
      c.fillStyle = q.fire ? "rgba(255,158,0,0.45)" : "rgba(76,201,240,0.3)";
      c.strokeStyle = q.fire ? "#ffe08a" : "#a9e4f5";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.x, p.y, (q.r || J.HOLY.r) * T * (0.4 + q.t * 0.6), 0, TAU);
      c.fill();
      c.stroke();
      c.globalAlpha = 1;
    });
    sparks.forEach((s) => {
      if (s.f !== f) return;
      const p = place(s.x, s.y);
      c.globalAlpha = Math.min(1, s.life * 4);
      box(c, p.x, p.y - s.z * T, s.size, s.size, s.color);
    });
    c.globalAlpha = 1;

    fl.rooms.forEach((r, i) => {
      if (shade[f][i] < 0.02) return;
      const [x, y, w, h] = r.rect;
      c.fillStyle = `rgba(7,7,15,${shade[f][i].toFixed(3)})`;
      c.fillRect(x * T - cam.x, y * T - WALL - cam.y, w * T, h * T);
    });
    // Lampade appese: una su tre ha il contatto che balla
    map.floors[f].lamps.forEach(([x, y], i) => {
      const p = place(x, y);
      if (p.x < -90 || p.x > W + 90 || p.y < -90 || p.y > VH + 90) return;
      const r = J.roomAt(map, f, x, y);
      const bad = i % 3 === 1 && Math.sin(clock * 23 + i) + Math.sin(clock * 7.3 + i * 2) > 0.9;
      if (r >= 0) A.glow(c, p.x, p.y, 78, "#ffd9a0", (bad ? 0.05 : 0.17) * (1 - shade[f][r] * 0.8));
    });
    // Nel buio si intravedono: prima il mantello bianco, poi la croce
    dim.forEach((a) => {
      const p = place(a.x, a.y);
      c.save();
      c.globalAlpha = a.team === "cristiano" ? 0.42 : 0.3;
      if (a.team === "vivo") A.drawSurvivor(c, a, p.x, p.y, profile(a.who));
      else if (a.boss) A.drawBoss(c, a, p.x, p.y, clock);
      else if (a.gold) A.drawGold(c, a, p.x, p.y, clock);
      else A.drawFoe(c, a, p.x, p.y, null, clock);
      c.restore();
    });
    lit.forEach((a) => {
      const p = place(a.x, a.y);
      drawTags(a, p.x, p.y);
    });
    texts.forEach((t) => {
      if (t.f !== f) return;
      const p = place(t.x, t.y);
      c.globalAlpha = clamp(2.4 - t.t * 2.4, 0, 1);
      text(t.text, p.x, p.y - t.t * 22, t.big ? 13 : 10, t.color);
      c.globalAlpha = 1;
    });
    drawAim();
    cam.x = keep.x;
    cam.y = keep.y;
  }

  // Un oggetto si vede solo se la sua stanza è illuminata
  function spotted(q) {
    const r = J.roomAt(match.map, q.f, q.x, q.y);
    return r < 0 || shade[q.f][r] < 0.6;
  }

  function blit(img, sx, sy, dx, dy, w, h) {
    // drawImage non ama i ritagli fuori dalla tela
    const iw = img.width / S;
    const ih = img.height / S;
    const x0 = Math.max(0, sx);
    const y0 = Math.max(0, sy);
    const x1 = Math.min(iw, sx + w);
    const y1 = Math.min(ih, sy + h);
    if (x1 <= x0 || y1 <= y0) return;
    c.drawImage(img, x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S, dx + x0 - sx, dy + y0 - sy, x1 - x0, y1 - y0);
  }

  function drawAim() {
    if (me.dead || phase !== "play" || lastAim === null) return;
    if (mouse && !coarse() && !(pad && pad.aim !== null) && !stick) {
      const { x, y } = mouse;
      c.strokeStyle = INK;
      c.lineWidth = 4;
      cross(x, y);
      c.strokeStyle = me.team === "vivo" ? GOLD : RED;
      c.lineWidth = 2;
      cross(x, y);
      return;
    }
    // Linea di mira quando si trascina il tasto A
    const p = place(me.x, me.y);
    const range = me.team === "vivo" ? J.WEAPONS[me.weapon].range * T : J.CROSS.reach * T;
    c.save();
    c.setLineDash([5, 6]);
    c.strokeStyle = "rgba(255,209,102,0.65)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(p.x + Math.cos(lastAim) * 24, p.y - 11 + Math.sin(lastAim) * 24);
    c.lineTo(p.x + Math.cos(lastAim) * range, p.y - 11 + Math.sin(lastAim) * range);
    c.stroke();
    c.restore();
  }

  function cross(x, y) {
    c.beginPath();
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      c.moveTo(x + dx * 4, y + dy * 4);
      c.lineTo(x + dx * 10, y + dy * 10);
    });
    c.stroke();
  }

  // ----------------------------------------
  // 7. SCRITTE IN PARTITA
  // ----------------------------------------
  function text(str, x, y, size, color, align = "center") {
    c.font = `bold ${size}px monospace`;
    c.textAlign = align;
    c.lineJoin = "round";
    c.lineWidth = Math.max(2.5, size / 4);
    c.strokeStyle = INK;
    c.strokeText(str, x, y);
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  function panel(x, y, w, h, border) {
    box(c, x - 2, y - 2, w + 4, h + 4, INK);
    box(c, x, y, w, h, "rgba(20,20,36,0.95)");
    c.strokeStyle = border;
    c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  // Freccia sul bordo dello schermo verso un punto del piano
  function pointer(x, y, str, color) {
    const p = place(x, y);
    if (p.x > 30 && p.x < W - 30 && p.y > 46 && p.y < VH - 50) {
      const up = Math.sin(clock * 6) * 3;
      c.fillStyle = color;
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x, p.y - 18 + up);
      c.lineTo(p.x - 8, p.y - 30 + up);
      c.lineTo(p.x + 8, p.y - 30 + up);
      c.closePath();
      c.stroke();
      c.fill();
      text(str, p.x, p.y - 34 + up, 10, color);
      return;
    }
    const a = Math.atan2(p.y - VH / 2, p.x - W / 2);
    const q = { x: clamp(p.x, 26, W - 26), y: clamp(p.y, 56, VH - 56) };
    c.save();
    c.translate(q.x, q.y);
    c.rotate(a);
    c.fillStyle = color;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-5, -9);
    c.lineTo(-5, 9);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    const right = q.x > W / 2;
    text(str, clamp(q.x, 50, W - 50), q.y + (q.y > VH / 2 ? -14 : 22), 10, color, right && q.x > W - 60 ? "center" : "center");
  }

  function nearestStair(up) {
    return Object.entries(match.map.stairs).map(([key, s]) => ({ p: key.split(",").map(Number), s }))
      .filter((q) => q.p[0] === me.f && (!up || q.s.to[0] !== me.f))
      .sort((a, b) => Math.hypot(a.p[1] - me.x, a.p[2] - me.y) - Math.hypot(b.p[1] - me.x, b.p[2] - me.y))[0];
  }

  const points = (a) => String(a.points).replace(".", ",");

  // Retata: lampeggianti lenti ai bordi e dove correre
  function drawRaid() {
    [[0, "#ef476f"], [W, "#3a86ff"]].forEach(([x, color], i) => {
      const g = c.createRadialGradient(x, VH / 2, 10, x, VH / 2, 190);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.globalAlpha = 0.16 + 0.14 * Math.sin(clock * 4 + i * Math.PI);
      c.fillStyle = g;
      c.fillRect(0, 0, W, VH);
    });
    c.globalAlpha = 1;
    if (me.team !== "vivo" || me.dead || (banner && clock < banner.until)) return;
    const below = me.f === J.LAB;
    text(below ? "RETATA! TORNA IN CHIESA!" : "RETATA! RESISTI QUI FINO ALLA FINE", 240, 62, 11, below ? RED : GREEN);
  }

  function drawHud() {
    // Tempo al centro
    const low = match.left <= 20;
    panel(207, 5, 66, 24, low ? RED : MODES[mode].color);
    text(clockText(match.left), 240, 23, 16, low && Math.floor(clock * 3) % 2 ? RED : "#ffffff");

    // A sinistra i miei punti e il posto in classifica
    const list = J.ranking(match);
    const pos = list.indexOf(me) + 1;
    const score = mode === "tutti" ? points(me) : `${me.money} €`;
    const word = mode === "tutti" ? "PUNTI" : me.team === "vivo" ? "IN TASCA" : "CONVERTITI";
    panel(6, 5, 122, 24, "#4a4a6a");
    text(word, 12, 21, 9, "#b9b9d6", "left");
    text(me.team === "vivo" || mode === "tutti" ? score : String(me.converts), 122, 22, 14, mode === "tutti" ? GOLD : GREEN, "right");
    if (mode === "cristiano") box(c, 6, 31, 122, me.team === "vivo" && me.bank > 0 ? 44 : 30, "rgba(13,14,22,0.72)");
    text(`${pos}° su ${list.length}`, 12, 42, 10, pos === 1 ? GOLD : CREAM, "left");
    if (mode === "cristiano") {
      const alive = list.filter(J.inRace).length;
      text(`VIVI ${alive}`, 122, 42, 10, alive <= 2 ? RED : CREAM, "right");
      text(`Punti ${me.souls}`, 12, 56, 10, GOLD, "left");
      text(`= ${me.souls * J.POINTS.money} €`, 122, 56, 10, GOLD, "right");
      if (me.team === "vivo" && me.bank > 0) text(`Al sicuro ${me.bank} €`, 12, 70, 10, GREEN, "left");
      const boss = match.boss;
      if (boss && !boss.dead && me.f === J.LAB) {
        box(c, 157, 34, 166, 12, INK);
        box(c, 159, 36, 162, 8, "#3a2230");
        box(c, 159, 36, 162 * clamp(boss.hp / boss.maxHp, 0, 1), 8, boss.stun > 0 ? CYAN : RED);
        text("IL VESCOVO", 240, 43.5, 8, "#ffffff");
      }
      if (match.raid) drawRaid();
    }

    // Chi ha steso chi
    feed.forEach((l, i) => {
      if (clock - l.t > 5) return;
      c.globalAlpha = clamp(5 - (clock - l.t), 0, 1);
      text(`${l.a} ${l.how === "croce" ? "†" : "»"} ${l.b}`, 436, 18 + i * 13, 9, l.how === "croce" ? "#ffb3c1" : CREAM, "right");
      c.globalAlpha = 1;
    });

    // Scatto: barretta sopra le armi
    const dash = 1 - me.dashWait / J.DASH.wait;
    box(c, 149, 246, 184, 6, INK);
    box(c, 150, 247, 182 * dash, 4, dash >= 1 ? CYAN : "#4b6c85");
    if (me.team === "cristiano") {
      panel(180, 256, 120, 28, RED);
      A.woodCross(c, 200, 274, 0.3, 0.8);
      text("CROCE", 250, 273, 12, CREAM);
      const k = clamp(me.charge / J.CHARGE.full, 0, 1);
      if (k > 0) box(c, 184, 278, 112 * k, 3, k >= 1 ? "#ff5d2e" : GOLD);
    }

    // Dove andare
    if (mode === "cristiano" && !me.dead) {
      if (me.team === "vivo" && me.f === 0) {
        const st = nearestStair();
        if (!match.open) {
          box(c, 141, 33, 198, 17, "rgba(13,14,22,0.88)");
          const wait = Math.ceil(J.HATCH - match.t);
          text(`Resisti! Laboratorio tra ${wait}`, 240, 45, 11, wait <= 5 ? RED : GOLD);
        }
        else if (me.money > 0) {
          const q = match.map.booths.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
          if (!me.take) pointer(q.x, q.y, "CONFESSIONALE", GOLD);
        } else if (st && !match.raid) pointer(st.p[1] + 0.5, st.p[2] + 0.5, st.s.label, GREEN);
      } else if (me.team === "vivo" && me.money > 0 && (match.raid || me.money >= 90)) {
        const st = nearestStair();
        if (st && !me.take) pointer(st.p[1] + 0.5, st.p[2] + 0.5, "CHIESA", match.raid ? RED : GOLD);
      } else if (me.team === "vivo" && me.earned === 0) {
        const st = match.map.stations.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
        if (!me.take) pointer(st.x, st.y, st.type.toUpperCase(), st.type === "erba" ? GREEN : CYAN);
      } else if (me.team === "cristiano") {
        const prey = match.actors.filter((a) => a.team === "vivo" && !a.dead).sort((a, b) => (a.f === me.f ? 0 : 99) - (b.f === me.f ? 0 : 99) || Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
        if (prey && prey.f === me.f) pointer(prey.x, prey.y, nameOf(prey.who).toUpperCase(), RED);
        else if (prey) {
          const st = nearestStair();
          if (st) pointer(st.p[1] + 0.5, st.p[2] + 0.5, st.s.label, GOLD);
        }
      }
    }
    if (mode === "tutti") text(match.map.floors[me.f].name, 240, 42, 9, "#b9b9d6");

    if (me.stun > 0) text(`${me.pray ? "PREGHI!" : "BAGNATO!"} ${Math.ceil(me.stun)}`, 240, 120, 16, CYAN);

    if (me.dead) {
      box(c, 0, 0, W, VH, "rgba(40,0,12,0.42)");
      const secs = Math.ceil(Math.max(0, me.back));
      const how = mode === "tutti" ? "Torni" : me.turning ? "Torni da Cristiano" : me.team === "vivo" ? (match.open ? "Riparti dalla chiesa" : "Ti rialzi in chiesa") : "Torni";
      const title = me.turning ? "TI HANNO PRESO" : killer ? `TI HA STESO ${killer}` : "SEI A TERRA";
      text(title, 240, 126, title.length > 18 ? 20 : 26, RED);
      text(`${how} tra ${secs}`, 240, 150, 13, CREAM);
      text(`Consiglio: ${tip()}`, 240, 276, 9, GOLD);
    }
    if (flashRed > 0) {
      c.fillStyle = `rgba(239,71,111,${(flashRed * 0.7).toFixed(3)})`;
      c.fillRect(0, 0, W, VH);
    }
    if (!me.dead && me.hp <= 50 && me.team === "vivo") {
      const v = c.createRadialGradient(W / 2, VH / 2, 110, W / 2, VH / 2, 290);
      v.addColorStop(0, "rgba(239,71,111,0)");
      v.addColorStop(1, `rgba(239,71,111,${0.32 + Math.sin(clock * 5) * 0.1})`);
      c.fillStyle = v;
      c.fillRect(0, 0, W, VH);
    }
  }

  function drawBanner() {
    if (!banner || clock > banner.until || me.dead) return;
    const k = Math.min(1, (clock - banner.from) * 5);
    c.save();
    c.globalAlpha = Math.min(1, (banner.until - clock) * 3) * k;
    box(c, 0, 52, W, 62, "rgba(13,14,22,0.74)");
    box(c, 0, 52, W, 2, banner.color);
    box(c, 0, 112, W, 2, banner.color);
    text(banner.title, 240, 75, 21 + (1 - k) * 10, GOLD);
    banner.lines.forEach((l, i) => text(l, 240, 91 + i * 14, 11.5, CREAM));
    c.restore();
  }

  function drawToast() {
    if (banner && clock < banner.until && !me.dead) return;
    if (!toast || clock > toast.until) return;
    const k = Math.min(1, (clock - toast.from) * 7);
    c.save();
    c.globalAlpha = Math.min(1, (toast.until - clock) * 4);
    c.translate(240, 84);
    c.scale(1.35 - 0.35 * k, 1.35 - 0.35 * k);
    text(toast.text, 0, 0, toast.text.length > 24 ? 16 : 20, toast.color);
    c.restore();
  }

  function drawButton(b) {
    if (b.quiet) {
      box(c, b.x, b.y, b.w, b.h, "rgba(20,20,36,0.8)");
      c.strokeStyle = "#6a6a8c";
      c.lineWidth = 1.5;
      c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      box(c, b.x + 9, b.y + 7, 3, 10, CREAM);
      box(c, b.x + 16, b.y + 7, 3, 10, CREAM);
      return;
    }
    if (b.weapon !== undefined) {
      const on = me.weapon === b.weapon;
      const ammo = me.ammo[b.weapon];
      box(c, b.x, b.y, b.w, b.h, on ? "rgba(70,56,20,0.94)" : "rgba(20,20,36,0.8)");
      c.strokeStyle = on ? GOLD : "#4a4a6a";
      c.lineWidth = on ? 2 : 1;
      c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      c.globalAlpha = ammo > 0 ? 1 : 0.35;
      A.weaponIcon(c, b.x + 20, b.y + 14, b.weapon);
      text(ammo === Infinity ? "∞" : String(ammo), b.x + b.w - 5, b.y + 18, 11, ammo > 0 ? CREAM : RED, "right");
      c.globalAlpha = 1;
      return;
    }
    if (b.holy) {
      box(c, b.x, b.y, b.w, b.h, "rgba(18,44,66,0.9)");
      c.strokeStyle = me.holy > 0 ? CYAN : "#4a4a6a";
      c.lineWidth = 2;
      c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      c.globalAlpha = me.holy > 0 ? 1 : 0.35;
      A.drawVial(c, b.x + 17, b.y + 20, 1.1);
      text(String(me.holy), b.x + b.w - 7, b.y + 24, 14, "#ffffff", "right");
      c.globalAlpha = 1;
      return;
    }
    const focus = b.id === focusId;
    const base = b.disabled ? "#26263a" : b.main ? "#0a8f6d" : b.red ? "#7a2640" : b.on ? "#6b5313" : "#2b2d4a";
    box(c, b.x - 1, b.y - 1, b.w + 2, b.h + 3, INK);
    box(c, b.x, b.y, b.w, b.h, base);
    box(c, b.x, b.y, b.w, 2, "rgba(255,255,255,0.25)");
    box(c, b.x, b.y + b.h - 3, b.w, 3, "rgba(0,0,0,0.3)");
    if (focus || b.on) {
      c.strokeStyle = focus ? "#ffffff" : GOLD;
      c.lineWidth = 2;
      c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    }
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4.5, b.main ? 15 : 12, b.disabled ? "#6a6a80" : "#ffffff");
  }

  // ----------------------------------------
  // 8. MENU, AIUTO, RISULTATI
  // ----------------------------------------
  function backdrop() {
    const grad = c.createLinearGradient(0, 0, 0, VH);
    if (mode === "cristiano") {
      grad.addColorStop(0, "#120d20");
      grad.addColorStop(1, "#3a1530");
    } else {
      grad.addColorStop(0, "#0b1524");
      grad.addColorStop(1, "#173b52");
    }
    c.fillStyle = grad;
    c.fillRect(0, 0, W, VH);
    if (mode === "cristiano") {
      // Chiesa futurista e due file di cappucci
      A.glow(c, 240, 70, 170, RED, 0.35);
      c.fillStyle = "#0c0915";
      c.beginPath();
      c.moveTo(60, VH);
      c.lineTo(60, 120);
      c.lineTo(92, 40);
      c.lineTo(124, 120);
      c.lineTo(356, 120);
      c.lineTo(388, 40);
      c.lineTo(420, 120);
      c.lineTo(420, VH);
      c.fill();
      for (let i = 0; i < 2; i++) {
        const x = i ? 420 : 60;
        const s = i ? -1 : 1;
        for (let k = 0; k < 3; k++) {
          const a = { x: k, aim: Math.PI / 2, moving: false, walk: 0, hurt: 0, swing: 0, cool: 0 };
          c.save();
          c.globalAlpha = 0.5 + k * 0.22;
          c.translate(x - s * (32 - k * 6), 178 + k * 46);
          c.scale(1.5 + k * 0.22, 1.5 + k * 0.22);
          A.drawFoe(c, a, 0, 0, null, clock + k * 2 + i);
          c.restore();
        }
      }
    } else {
      // Palazzi con qualche finestra accesa
      for (let i = 0; i < 9; i++) {
        const h = 90 + ((i * 53) % 90);
        box(c, i * 56 - 10, VH - h, 50, h, i % 2 ? "#0a121d" : "#0d1826");
        for (let y = 0; y < h - 20; y += 16) {
          for (let x = 0; x < 3; x++) if ((i * 7 + x * 5 + y) % 11 < 3) box(c, i * 56 - 2 + x * 14, VH - h + 10 + y, 7, 8, (i + x) % 2 ? "rgba(76,201,240,0.55)" : "rgba(255,209,102,0.5)");
        }
      }
      ["nick", "crose", "albi", "face"].forEach((who, i) => {
        const left = i < 2;
        const a = { who, x: 0, aim: left ? -0.1 : Math.PI + 0.1, weapon: i % 3, moving: false, walk: 0, flash: Math.sin(clock * 3 + i * 2) > 0.93 ? 1 : 0 };
        c.save();
        c.translate(left ? 38 + (i % 2) * 30 : 442 - (i % 2) * 30, 200 + (i % 2) * 62);
        c.scale(1.7, 1.7);
        A.drawSurvivor(c, a, 0, 0, profile(who));
        c.restore();
      });
    }
  }

  function drawMenu() {
    backdrop();
    const m = MODES[mode];
    text("TIME JACKERS", 240, 28, 13, GOLD);
    text(m.title, 240, 58, 25, m.color);
    text(m.sub, 240, 78, 9.5, CREAM);
    text("AMICI DEL COMPUTER", 240, 100, 10, "#b9b9d6");
    text(String(rivals), 260, 130, 20, "#ffffff");
    text(`Consiglio: ${tip()}`, 240, 285, 8.5, "#b9b9d6");
    if (best[mode]) text(mode === "tutti" ? `Record: ${String(best[mode]).replace(".", ",")} punti` : `Record: ${best[mode]} €`, 240, 194, 9, GOLD);
  }

  function drawHelp() {
    box(c, 0, 0, W, VH, "rgba(5,5,12,0.9)");
    text("COME SI GIOCA", 240, 26, 17, GOLD);
    MODES[mode].help.forEach(([n, line], i) => {
      text(n, 34, 47 + i * 15, 10.5, MODES[mode].color, "left");
      text(line, 54, 47 + i * 15, 10.5, CREAM, "left");
    });
    const y = 158;
    box(c, 34, y - 8, 412, 1, "#4a4a6a");
    const rows = coarse()
      ? [["Croce", "ti muovi (anche in diagonale)"], ["A", "tocca = spari al più vicino; tieni e trascina = miri tu"], ["B", "scatto"], ["ARMA", "in alto a destra, oppure tocca l'arma sullo schermo"]]
      : [["WASD", "o frecce: ti muovi"], ["Mouse", "miri, click sinistro spari (tasto Z: mira da sola)"], ["Spazio", "scatto"], ["1 2 3", "o rotellina: cambi arma. Esc: pausa"]];
    if (mode === "cristiano") rows.push(coarse() ? ["Ampolla", "toccala sullo schermo: Acqua santa, li blocca 4 s"] : ["G", "o tasto destro: Acqua santa, li blocca 4 s"]);
    rows.forEach(([k, line], i) => {
      text(k, 34, y + 8 + i * 16, 10.5, GREEN, "left");
      text(line, 88, y + 8 + i * 16, 10.5, "#ffffff", "left");
    });
  }

  function drawResults() {
    backdrop();
    box(c, 0, 0, W, VH, "rgba(5,5,12,0.62)");
    const list = J.ranking(match);
    const won = match.winner === me;
    text(match.reason === "setta" ? "VINCONO I CRISTIANI" : !match.winner ? "NON VINCE NESSUNO" : won ? "HAI VINTO!" : `VINCE ${nameOf(match.winner.who).toUpperCase()}`, 240, 34, 23, won ? GOLD : match.reason === "setta" ? RED : CREAM);
    if (sentences) text(`Il Don: ${sentences}`, 240, 53, 10, "#b9b9d6");
    panel(60, 62, 360, 26 + list.length * 21, "#4a4a6a");
    const cols = mode === "tutti" ? [["PUNTI", 268], ["STESI", 336], ["MORTI", 402]] : [["TOTALE", 240], ["RACCOLTI", 298], ["PUNTI", 352], ["CONVERTITI", 414]];
    cols.forEach(([t, x]) => text(t, x, 77, 8.5, "#b9b9d6", "right"));
    list.forEach((a, i) => {
      const y = 97 + i * 21;
      if (a === me) box(c, 63, y - 13, 354, 19, "rgba(6,214,160,0.18)");
      text(`${i + 1}`, 78, y, 12, i === 0 && match.winner ? GOLD : CREAM);
      c.save();
      c.beginPath();
      c.rect(88, y - 14, 28, 19);
      c.clip();
      const p = profile(a.who);
      drawCharacter(86, y - 8, "down", p.shirtColor, p.hairColor, false, 0, p.hairStyle, a.who, 0, c);
      c.restore();
      text(a === me ? `${nameOf(a.who)} (tu)` : nameOf(a.who), 118, y, 11, a === me ? GREEN : "#ffffff", "left");
      if (mode === "tutti") {
        text(points(a), 268, y, 13, GOLD, "right");
        text(String(a.kills), 336, y, 12, CREAM, "right");
        text(String(a.deaths), 402, y, 12, CREAM, "right");
      } else {
        const alive = J.inRace(a);
        text(alive ? `${J.purse(a)} €` : "† preso", 240, y, alive ? 13 : 10, alive ? GREEN : "#ff9fb2", "right");
        text(`${a.earned} €`, 298, y, 11, CREAM, "right");
        text(`${a.souls}`, 352, y, 11, GOLD, "right");
        text(String(a.converts), 404, y, 11, CREAM, "right");
      }
    });
    if (mode === "cristiano") text(`Punti uccisione: ognuno vale ${J.POINTS.money} €, già contati nel totale`, 240, 102 + list.length * 21, 9, GOLD);
    if (match.record) text("NUOVO RECORD!", 424, 20, 9, GOLD);
  }

  // ----------------------------------------
  // 9. CICLO, APERTURA E CHIUSURA
  // ----------------------------------------
  let hint = "";
  function updateHints() {
    const now = phase === "play" && !overlay ? "play" : "menu";
    const croce = me && me.team === "cristiano" ? "1" : "";
    if (hint === now + croce) return;
    hint = now + croce;
    canvas.dataset.mode = now;
    canvas.dataset.croce = croce;
    canvas.style.cursor = now === "play" ? "none" : "default";
    if (menuBtn) menuBtn.textContent = now === "play" ? "ARMA" : menuText;
  }

  function loop(ts) {
    if (!active) return;
    gameStarted = false; // il mondo sotto resta fermo anche se un'altra finestra lo riaccende
    const real = clamp((ts - lastT) / 1000 || 0, 0, 0.1);
    lastT = ts;
    const dt = overlay ? 0 : real;
    clock += real;

    if (playing()) {
      // Passi piccoli: anche se il telefono va a scatti nessuno attraversa i muri
      const ctl = me.dead ? { mx: 0, my: 0, aim: null, fire: false, dash: false, weapon: null } : readControls();
      if (me.dead) releaseTaps();
      const n = Math.max(1, Math.ceil(dt / 0.034));
      for (let i = 0; i < n && !match.over; i++) {
        J.step(match, { [me.id]: i ? { ...ctl, dash: false, weapon: null, holy: false } : ctl }, dt / n);
      }
      // Gli ultimi secondi prima del laboratorio si sentono
      const wait = Math.ceil(J.HATCH - match.t);
      if (mode === "cristiano" && !match.open && wait <= 5 && wait !== lastTick) {
        lastTick = wait;
        beep(660, 0.08, "square", 0.05);
      }
      if (match.raid && Math.floor(match.t / 0.7) !== siren) {
        siren = Math.floor(match.t / 0.7);
        beep(siren % 2 ? 587 : 440, 0.5, "triangle", 0.035);
      }
      const events = match.events;
      match.events = [];
      events.forEach(handle);
    } else menuKeys();

    if (phase === "end" && clock - since > 2.4) setPhase("results");
    flashRed = Math.max(0, flashRed - dt);
    sparks = sparks.filter((s) => {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z = Math.max(0, s.z + s.vz * dt);
      s.vz -= 9 * dt;
      return s.life > 0;
    });
    texts = texts.filter((t) => (t.t += dt) < 1);
    rings = rings.filter((t) => (t.t += dt * 2.2) < 1);

    c.setTransform(S, 0, 0, S, 0, 0);
    c.imageSmoothingEnabled = false;
    if (phase === "menu") drawMenu();
    else if (phase === "results") drawResults();
    else {
      drawScene(dt);
      drawHud();
      drawToast();
      drawBanner();
    }
    if (overlay === "help") drawHelp();
    if (overlay === "pause") {
      box(c, 0, 0, W, VH, "rgba(5,5,12,0.7)");
      panel(80, 84, 320, 124, GOLD);
      text("IN PAUSA", 240, 116, 20, GOLD);
      text("Se esci la partita finisce qui", 240, 140, 11, CREAM);
      text(`Consiglio: ${tip()}`, 240, 226, 9, GOLD);
    }
    if (phase !== "play" || overlay) {
      if (!getButtons().some((b) => b.id === focusId)) focusId = "";
    }
    if (!(phase === "play" && me.dead && !overlay)) getButtons().forEach(drawButton);
    updateHints();
    raf = requestAnimationFrame(loop);
  }

  function releaseTaps() {
    wantDash = false;
    wantHoly = "";
    wantWeapon = null;
    if (stick && stick.up) stick = null;
  }

  function open(which) {
    if (active) return;
    mode = MODES[which] ? which : "tutti";
    loadPrefs();
    active = true;
    gameStarted = false;
    match = null;
    me = null;
    overlay = "";
    toast = null;
    mouse = null;
    hint = "";
    clock = 0;
    lastT = performance.now();
    canvas.style.display = "block";
    setPhase("menu");
    raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    canvas.style.display = "none";
    canvas.dataset.mode = "";
    if (menuBtn) menuBtn.textContent = menuText;
    freeArt();
    match = null;
    releaseAll();
    // un tasto premuto durante la partita non deve arrivare al gioco sotto
    for (const k in inputJustPressed) inputJustPressed[k] = false;
    gameStarted = true;
  }

  window.addEventListener("online-room-closed", close);

  // look() serve per le prove automatiche
  window.TIME_JACKERS = { open, close, isOpen: () => active, look: () => ({ phase, overlay, match, me, cam, mode }) };
})();
