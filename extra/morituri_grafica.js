// ==========================================
// EXTRA/MORITURI_GRAFICA.JS - Disegni di "Morituri": arena, pubblico, animali, morti romane
// Stesse coordinate degli altri minigiochi (480x288), disegnate al doppio della risoluzione.
// Gli animali sono griglie di pixel: un carattere = un pixel, il contorno si calcola da solo.
// ==========================================
(function () {
  if (typeof FRIENDS_DB === "undefined" || !window.POKER_ART) return;

  const W = 480;
  const H = 288;
  const SCALE = 2;
  const GOLD = "#ffd166";
  const INK = "#1d1e2c";
  const TAU = Math.PI * 2;
  const { text, pill, roundRect, drawPortrait, drawStar, drawRays } = POKER_ART;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (k) => {
    const x = clamp(k, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const between = (s, a, b) => clamp((s - a) / (b - a), 0, 1);

  // Numeri casuali ripetibili: con lo stesso seme la sfida è identica su ogni telefono
  function makeRng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (n) => Math.floor(next() * n);
    next.range = (min, max) => min + next() * (max - min);
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.shuffle = (list) => {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };
    next.gauss = () => (next() + next() + next() + next() - 2) / 0.58; // circa media 0 e scarto 1
    return next;
  }

  function makeBuffer(w, h) {
    const buf = document.createElement("canvas");
    buf.width = w * SCALE;
    buf.height = h * SCALE;
    const c = buf.getContext("2d");
    c.scale(SCALE, SCALE);
    return { buf, c };
  }

  function ellipse(c, x, y, rx, ry, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
    c.fill();
  }

  // Testo con ombra scura: si legge su qualsiasi sfondo
  function title(c, str, x, y, size, color = GOLD, maxW) {
    c.save();
    c.lineJoin = "round";
    c.font = `bold ${size}px 'Courier New', Courier, monospace`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.lineWidth = Math.max(3, size / 5);
    c.strokeStyle = "#1a0b10";
    c.strokeText(str, x, y + size * 0.06, maxW);
    c.fillStyle = color;
    c.fillText(str, x, y, maxW);
    c.restore();
  }

  // ----------------------------------------
  // 1. ANIMALI E OGGETTI A PIXEL
  // ----------------------------------------
  const LION_TOP = [
    "................mmmm........",
    "..............mmMMMmmm......",
    ".............mmMMaaMMmm.....",
    "mm...........mMMaaaaaMm.....",
    "mm..........mmMaaaaaaaMm....",
    ".a..........mMMaeaaaeaMm....",
    ".a..........mMMaawwwwaMm....",
    ".aa.aaaaaaaammMawwnnwwMm....",
    "..aaaaaaaaaammMMwwwwwMmm....",
    "...aaaaaaaaaamMMMwwwMMm.....",
    "...aaaaaaaaaaammMMMMMmm.....",
    "...aaaaaaaaaaaammMMMmm......",
    "...aaaaaaaaaaaaaammmm.......",
    "...aaaAAAAAAAaaaaaa.........",
    "...aaaAAAAAAAAaaaaA........."
  ];
  const LION_ROAR = LION_TOP.slice();
  LION_ROAR[7] = ".aa.aaaaaaaammMawwnnwwMm....";
  LION_ROAR[8] = "..aaaaaaaaaammMMtrrrtMmm....";
  LION_ROAR[9] = "...aaaaaaaaaamMMtrrrtMm.....";
  const LION_A = ["..aaaA........AaaaA.........", "..aaA..........aaAaa........", ".aaa............aa.aa.......", ".ww..............ww.ww......"];
  const LION_B = ["...aaaA......AaaaA..........", "...aaAaa......aaaA..........", "....aa.aa....aaaA...........", "....ww.ww....ww............."];
  const LION_PAL = { a: "#e0a044", A: "#b97a2c", m: "#7d421c", M: "#a65c26", w: "#f6ddb0", e: "#1b1420", n: "#5b2a1f", r: "#c1121f", t: "#fdfcf8" };

  const BULL_TOP = [
    ".....................h....h.",
    ".....................hh..hh.",
    ".....................hhbbhh.",
    "b..................bbbbbbbb.",
    "b....bbbbbbbbb...bbbbbebbeb.",
    "bb.bbbbbbbbbbbbbbbbbbbbbbbb.",
    ".bbbbbbbbbbbbbbbbbbbbbggggb.",
    "..bbbbbbbbbbbbbbbbbbbbgngng.",
    "..bbbbbbbbbbbbbbbbbb..gggg..",
    "..bbbbbbbbbbbbbbbbb.........",
    "..bbbBBBBBBBBbbbbbb.........",
    "..bbbBBBBBBBBBbbbb.........."
  ];
  const BULL_A = ["..bbB........Bbbb...........", ".bbB..........bbBb..........", ".kk............kkkk........."];
  const BULL_B = ["..bbbB......Bbbb............", "...bbbb.....bbB.............", "....kkkk...kk..............."];
  const BULL_PAL = { b: "#5a3423", B: "#3e2217", h: "#f3ead2", e: "#ff5a3c", g: "#c9917a", n: "#2a1510", k: "#1b1420" };

  const SHEEP = [
    "............wwww....",
    "...wwwwwwwwwwwwkk...",
    "..wwwWwwwWwwwwkkkk..",
    ".wwwwwwwwwwwwwkekk..",
    ".wwWwwwWwwwWwwkkkk..",
    ".wwwwwwwwwwwwwwkk...",
    ".wwwwWwwwWwwwwww....",
    "..wwwwwwwwwwwww....."
  ];
  const SHEEP_PAL = { w: "#fbf7ee", W: "#d8d2c4", k: "#3b3440", e: "#ffffff" };
  const HEN = [
    ".......r..",
    "......www.",
    "......wewo",
    "w....wwwr.",
    "wwwwwwww..",
    "wwWWwwww..",
    ".wwwwww..."
  ];
  const HEN_PAL = { w: "#f3e3c8", W: "#cfae82", r: "#e5383b", e: "#1b1420", o: "#ffb703" };

  const CROC_SHUT = [
    "......................gg..........",
    "....G.G.G.G.G.G.G....gegg.........",
    "...GgGgGgGgGgGgGgG..gggggggggggn..",
    ".ggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggg",
    ".gyyyyyyyyyyyyyyyyyygtgtgtgtgtgtg.",
    "...gg.......gg......yyyyyyyyyyyy.."
  ];
  const CROC_OPEN = [
    "..........................ggggn...",
    ".......................gggggggggg.",
    "......................gegggggtgtg.",
    "....G.G.G.G.G.G.G....ggggttrt.....",
    "...GgGgGgGgGgGgGgG..ggggrrr.......",
    ".ggggggggggggggggggggggrrr........",
    "gggggggggggggggggggggggrrrt.t.t.t.",
    ".gyyyyyyyyyyyyyyyyyygggggggggggggg",
    "...gg.......gg......yyyyyyyyyyyyy."
  ];
  const CROC_PAL = { g: "#4f8a3c", G: "#2f5a28", y: "#b9c76a", t: "#fdfcf8", r: "#c1121f", n: "#1b1420", e: "#ffd166" };

  const SANDALS = [
    "..bbb.....bbb..",
    ".bbBbb...bbBbb.",
    ".bBbBb...bBbBb.",
    ".BbbbB...BbbbB.",
    ".BBBBB...BBBBB.",
    ".bbbbb...bbbbb.",
    "..bbb.....bbb..",
    ".BBBBB...BBBBB.",
    "..bbb.....bbb.."
  ];
  const SANDAL_PAL = { b: "#e8b878", B: "#8f3b1f" };

  // Trasforma la griglia in un'immagine con il contorno scuro
  function sprite(rows, pal, outline = "#15111c") {
    const w = Math.max(...rows.map((r) => r.length));
    const h = rows.length;
    const buf = document.createElement("canvas");
    buf.width = w + 2;
    buf.height = h + 2;
    const c = buf.getContext("2d");
    const at = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== ".";
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        let color = null;
        if (at(x, y)) color = pal[rows[y][x]];
        else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) color = outline;
        if (!color) continue;
        c.fillStyle = color;
        c.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return buf;
  }

  const SPR = {
    lion: [sprite([...LION_TOP, ...LION_A], LION_PAL), sprite([...LION_TOP, ...LION_B], LION_PAL)],
    roar: [sprite([...LION_ROAR, ...LION_A], LION_PAL), sprite([...LION_ROAR, ...LION_B], LION_PAL)],
    bull: [sprite([...BULL_TOP, ...BULL_A], BULL_PAL), sprite([...BULL_TOP, ...BULL_B], BULL_PAL)],
    sheep: [sprite([...SHEEP, "...kk.......kk......", "...kk.......kk......"], SHEEP_PAL), sprite([...SHEEP, "....kk.....kk.......", ".....kk...kk........"], SHEEP_PAL)],
    hen: [sprite([...HEN, "...o.o...."], HEN_PAL), sprite([...HEN, "..o...o..."], HEN_PAL)],
    crocShut: [sprite(CROC_SHUT, CROC_PAL)],
    crocOpen: [sprite(CROC_OPEN, CROC_PAL)],
    sandals: [sprite(SANDALS, SANDAL_PAL)]
  };

  // (x, y) = centro dei piedi
  function drawSprite(c, name, x, y, s, opts = {}) {
    const frames = SPR[name];
    const img = frames[(opts.frame || 0) % frames.length];
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(x, y);
    if (opts.angle) c.rotate(opts.angle);
    if (opts.flip) c.scale(-1, 1);
    if (opts.alpha !== undefined) c.globalAlpha *= opts.alpha;
    c.drawImage(img, (-img.width / 2) * s, -img.height * s + s, img.width * s, img.height * s);
    c.restore();
  }

  function shadow(c, x, y, rx, alpha = 0.28) {
    ellipse(c, x, y, rx, rx * 0.3, `rgba(30, 15, 10, ${alpha})`);
  }

  // Un personaggio del gioco, ingrandito. (x, y) = piedi
  function drawHero(c, id, x, y, s, opts = {}) {
    const prof = FRIENDS_DB[id] || NICK_PROFILE;
    c.save();
    c.translate(x, y);
    if (opts.angle) c.rotate(opts.angle);
    if (opts.squash) c.scale(1 + opts.squash * 0.5, 1 - opts.squash);
    c.translate(-16 * s, -28 * s);
    c.scale(s, s);
    if (opts.alpha !== undefined) c.globalAlpha *= opts.alpha;
    drawCharacter(0, 0, opts.dir || "down", prof.shirtColor, prof.hairColor, Boolean(opts.walk), opts.step || 0, prof.hairStyle, id, opts.prog || 0, c);
    c.restore();
  }

  // Passo di corsa a partire dal tempo
  const stride = (t, speed = 7) => ({ walk: true, step: Math.floor(t * speed) % 2, prog: (t * speed) % 1 });

  // ----------------------------------------
  // 2. ARENA CON IL PUBBLICO
  // ----------------------------------------
  const THEMES = {
    giorno: { sky: ["#58b4ee", "#bfe6f5", "#fbe9bd"], sand: ["#e9c58b", "#d9a962", "#b98142"], tint: null },
    tramonto: { sky: ["#4b2a63", "#d9583f", "#ffb35c"], sand: ["#e8a667", "#cf7f45", "#97532f"], tint: "rgba(255, 96, 40, 0.13)" },
    notte: { sky: ["#0b0e2b", "#23245a", "#4a3a75"], sand: ["#a98362", "#84614a", "#583e36"], tint: "rgba(16, 14, 64, 0.40)", torch: true }
  };
  const SKIN = ["#ffcdb2", "#e8b08f", "#c98d6b", "#8f5d43", "#ffe2cf"];
  const TOGA = ["#f3ead2", "#c1121f", "#ffd166", "#4cc9f0", "#06d6a0", "#f77f00", "#9d4edd", "#e9ecef", "#ef476f"];
  const HAIR = ["#2b211b", "#6b4e37", "#1b1817", "#b58a5e", "#ced4da"];
  const wallBase = (x) => 150 + 9 * ((x - 240) / 240) ** 2;
  const wallTop = (x) => 113 - 9 * ((x - 240) / 240) ** 2;
  const scenes = {};

  function buildArena(name) {
    const th = THEMES[name];
    const back = makeBuffer(W, H);
    const c = back.c;
    const rng = makeRng(71);

    const sky = c.createLinearGradient(0, 0, 0, 60);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.6, th.sky[1]);
    sky.addColorStop(1, th.sky[2]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, 70);
    if (th.torch) {
      for (let i = 0; i < 40; i++) {
        c.fillStyle = `rgba(255, 255, 240, ${rng.range(0.3, 0.9)})`;
        c.fillRect(rng.int(W), rng.int(26), 1, 1);
      }
    }

    // Corona di archi in cima
    for (let x = -8; x < W; x += 22) {
      const y = 34 - 20 * ((x + 11 - 240) / 240) ** 2;
      c.fillStyle = "#b39b72";
      c.fillRect(x, y - 16, 22, 40);
      c.fillStyle = "#d9c79d";
      c.fillRect(x, y - 18, 22, 4);
      c.fillStyle = "#5b4636";
      c.fillRect(x + 6, y - 8, 10, 16);
      c.beginPath();
      c.arc(x + 11, y - 8, 5, Math.PI, 0);
      c.fill();
    }

    // Gradoni
    for (let r = 0; r < 6; r++) {
      for (let x = 0; x < W; x += 4) {
        const y = rowY(r, x);
        c.fillStyle = r % 2 ? "#cdb98f" : "#bda67b";
        c.fillRect(x, y, 4, 22);
        c.fillStyle = "#8d7753";
        c.fillRect(x, y + 1, 4, 2);
      }
    }

    // Muro del podio
    for (let x = 0; x < W; x += 2) {
      const top = wallTop(x);
      const base = wallBase(x);
      c.fillStyle = "#cbb084";
      c.fillRect(x, top, 2, base - top);
      c.fillStyle = "#f4e6c4";
      c.fillRect(x, top - 4, 2, 6);
      c.fillStyle = "#9c7f55";
      c.fillRect(x, top + 2, 2, 2);
      c.fillStyle = "#a98b60";
      c.fillRect(x, base - 4, 2, 4);
    }
    c.fillStyle = "rgba(105, 78, 48, 0.35)";
    for (let r = 0; r < 3; r++) {
      for (let x = (r % 2) * 14; x < W; x += 28) c.fillRect(x, wallTop(x) + 9 + r * 10, 1, 9);
      for (let x = 0; x < W; x += 2) c.fillRect(x, wallTop(x) + 9 + r * 10, 2, 1);
    }

    // Cancelli e stendardi
    [78, 402].forEach((x) => {
      const base = wallBase(x);
      c.fillStyle = "#8d7753";
      c.fillRect(x - 20, base - 31, 40, 31);
      c.fillStyle = "#f4e6c4";
      c.fillRect(x - 20, base - 33, 40, 3);
      c.fillStyle = "#1c1412";
      c.fillRect(x - 15, base - 24, 30, 24);
      c.beginPath();
      c.arc(x, base - 23, 15, Math.PI, 0);
      c.fill();
      c.fillStyle = "#8b949e";
      for (let i = -12; i <= 12; i += 6) c.fillRect(x + i - 1, base - 35, 2, 35);
      c.fillRect(x - 15, base - 22, 30, 2);
      c.fillRect(x - 15, base - 10, 30, 2);
    });
    [28, 136, 188, 292, 344, 452].forEach((x) => {
      const y = wallTop(x) + 2;
      c.fillStyle = INK;
      c.fillRect(x - 9, y, 18, 27);
      c.fillStyle = "#b3121d";
      c.fillRect(x - 8, y, 16, 24);
      c.beginPath();
      c.moveTo(x - 8, y + 24);
      c.lineTo(x, y + 30);
      c.lineTo(x + 8, y + 24);
      c.fill();
      c.fillStyle = "#7a0c14";
      c.fillRect(x + 4, y, 4, 25);
      c.fillStyle = GOLD;
      c.fillRect(x - 8, y + 2, 16, 2);
      drawStar(c, x, y + 14, 5, GOLD);
    });

    // Palco d'onore con il trono vuoto
    c.fillStyle = "#6d1a22";
    c.fillRect(212, 62, 56, 40);
    c.fillStyle = GOLD;
    c.fillRect(230, 72, 20, 26);
    c.fillStyle = "#8f1d2c";
    c.fillRect(233, 75, 14, 14);
    c.fillStyle = "#c9962f";
    c.fillRect(228, 88, 24, 5);
    c.fillStyle = "#f4e6c4";
    c.fillRect(208, 58, 5, 56);
    c.fillRect(267, 58, 5, 56);
    c.fillRect(204, 98, 72, 6);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? "#fdf3d3" : "#c1121f";
      c.fillRect(204 + i * 8, 52, 8, 10);
      c.beginPath();
      c.arc(208 + i * 8, 62, 4, 0, Math.PI);
      c.fill();
    }

    // Sabbia
    const sand = c.createLinearGradient(0, 148, 0, H);
    sand.addColorStop(0, th.sand[2]);
    sand.addColorStop(0.16, th.sand[1]);
    sand.addColorStop(1, th.sand[0]);
    c.fillStyle = sand;
    c.beginPath();
    c.moveTo(0, wallBase(0));
    for (let x = 0; x <= W; x += 8) c.lineTo(x, wallBase(x));
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.closePath();
    c.fill();
    for (let i = 0; i < 420; i++) {
      const y = rng.range(160, H);
      const s = (y - 140) / 90;
      c.fillStyle = rng() < 0.5 ? "rgba(95, 55, 25, 0.16)" : "rgba(255, 240, 200, 0.20)";
      c.fillRect(rng.int(W), y, 2 * s + 1, s);
    }
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = "rgba(95, 55, 25, 0.13)";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(rng.range(20, 460), rng.range(180, 280), rng.range(30, 80), rng.range(4, 9), 0, 0.2, 2.9);
      c.stroke();
    }

    // Pubblico in due gruppi: saltano sfasati
    const crowd = [makeBuffer(W, 124), makeBuffer(W, 124)];
    for (let r = 0; r < 6; r++) {
      for (let x = 5 + (r % 2) * 5; x < W; x += 10) {
        if (x > 200 && x < 280 && r > 1) continue;
        if (rng() < 0.08) continue;
        const cc = crowd[rng.int(2)].c;
        const y = rowY(r, x) + 1 + rng.int(2);
        cc.fillStyle = "rgba(29, 20, 26, 0.55)";
        cc.fillRect(x - 4, y - 8, 9, 13);
        cc.fillStyle = rng.pick(TOGA);
        cc.fillRect(x - 3, y - 2, 7, 7);
        cc.fillStyle = rng.pick(SKIN);
        cc.fillRect(x - 2, y - 7, 5, 5);
        if (rng() < 0.25) {
          cc.fillRect(x - 5, y - 6, 2, 6);
          cc.fillRect(x + 4, y - 6, 2, 6);
        }
        cc.fillStyle = rng.pick(HAIR);
        cc.fillRect(x - 2, y - 8, 5, 2);
        cc.fillStyle = "#1b1420";
        cc.fillRect(x - 1, y - 5, 1, 1);
        cc.fillRect(x + 1, y - 5, 1, 1);
      }
    }
    const front = makeBuffer(W, H);
    if (th.tint) {
      front.c.fillStyle = th.tint;
      front.c.fillRect(0, 0, W, H);
    }
    return { back: back.buf, crowd: crowd.map((b) => b.buf), front: th.tint ? front.buf : null, torch: th.torch };
  }

  function rowY(r, x) {
    return 41 + r * 12.5 - (20 - r * 2) * ((x - 240) / 240) ** 2;
  }

  // excite = 0 pubblico tranquillo, 1 in delirio
  function drawArena(c, name, t, excite = 0) {
    const s = scenes[name] || (scenes[name] = buildArena(name));
    c.drawImage(s.back, 0, 0, W, H);
    const amp = 0.7 + excite * 3.2;
    const speed = 2.4 + excite * 9;
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    for (let x = W; x >= 0; x -= 16) c.lineTo(x, wallTop(x) - 4);
    c.closePath();
    c.clip();
    c.drawImage(s.crowd[0], 0, -Math.abs(Math.sin(t * speed)) * amp, W, 124);
    c.drawImage(s.crowd[1], 0, -Math.abs(Math.sin(t * speed + 1.4)) * amp, W, 124);
    c.restore();
    if (s.front) c.drawImage(s.front, 0, 0, W, H);
    if (s.torch) [112, 214, 266, 368].forEach((x, i) => drawTorch(c, x, wallTop(x) + 16, t + i * 1.7));
  }

  function drawFlame(c, x, y, t, s = 1) {
    const f = Math.sin(t * 11) * 1.5 + Math.sin(t * 17) * 0.8;
    [["#e5383b", 5, 13], ["#ff8c1a", 3.6, 10], ["#ffe08a", 2, 6]].forEach(([color, w, h]) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x - w * s, y);
      c.quadraticCurveTo(x - w * s, y - h * 0.5 * s, x + f * 0.5 * s, y - (h + f) * s);
      c.quadraticCurveTo(x + w * s, y - h * 0.5 * s, x + w * s, y);
      c.closePath();
      c.fill();
    });
  }

  function drawTorch(c, x, y, t) {
    const glow = c.createRadialGradient(x, y - 8, 2, x, y - 8, 46);
    glow.addColorStop(0, `rgba(255, 176, 70, ${0.42 + Math.sin(t * 9) * 0.06})`);
    glow.addColorStop(1, "rgba(255, 140, 40, 0)");
    c.fillStyle = glow;
    c.fillRect(x - 46, y - 54, 92, 92);
    c.fillStyle = "#4a2f1c";
    c.fillRect(x - 1.5, y - 2, 3, 12);
    c.fillStyle = "#8a5a36";
    c.fillRect(x - 4, y - 4, 8, 3);
    drawFlame(c, x, y - 4, t);
  }

  // Polverone: k va da 0 (nasce) a 1 (sparito)
  function drawDust(c, x, y, size, k, seed = 1) {
    if (k <= 0 || k >= 1) return;
    const rng = makeRng(seed * 977 + 5);
    c.save();
    for (let i = 0; i < 14; i++) {
      const a = rng() * TAU;
      const d = size * (0.25 + rng() * 0.75) * (0.4 + k * 0.8);
      const r = size * (0.2 + rng() * 0.22) * Math.sin(Math.min(1, k * 1.5 + 0.12) * Math.PI * 0.6) * (1 - k * 0.35);
      c.globalAlpha = (1 - k) * 0.95;
      ellipse(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62 - k * size * 0.3, r, r, i % 3 === 0 ? "#fbeccb" : i % 3 === 1 ? "#e6c48f" : "#c99f66");
    }
    c.restore();
  }

  // Nuvola da rissa dei cartoni: polvere che gira, stelle, mani e sandali che volano fuori
  function drawBrawl(c, x, y, size, t, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 5 * (i % 2 ? 1 : -1);
      const d = size * (0.35 + 0.45 * Math.abs(Math.sin(i * 1.7 + t * 6)));
      const r = size * (0.28 + 0.1 * Math.sin(t * 13 + i));
      ellipse(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r + 1.5, r + 1.5, "#8a6238");
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 5 * (i % 2 ? 1 : -1);
      const d = size * (0.35 + 0.45 * Math.abs(Math.sin(i * 1.7 + t * 6)));
      const r = size * (0.28 + 0.1 * Math.sin(t * 13 + i));
      ellipse(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r, r, i % 3 ? "#ecd0a0" : "#fdf1d6");
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t * 7;
      const d = size * (0.95 + 0.25 * Math.sin(t * 9 + i * 2));
      drawStar(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62, 5 + (i % 2) * 2, i % 2 ? "#ffffff" : GOLD);
    }
    c.restore();
  }

  // ----------------------------------------
  // 3. OGGETTI ROMANI
  // ----------------------------------------
  // (x, y) = impugnatura, la lama punta in alto quando angle = 0
  function drawSword(c, x, y, s, angle = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(s, s);
    c.fillStyle = "#15111c";
    c.beginPath();
    c.moveTo(-3.5, -3);
    c.lineTo(-3.5, -24);
    c.lineTo(0, -31);
    c.lineTo(3.5, -24);
    c.lineTo(3.5, -3);
    c.closePath();
    c.fill();
    c.fillStyle = "#dfe6ee";
    c.beginPath();
    c.moveTo(-2.4, -3);
    c.lineTo(-2.4, -24);
    c.lineTo(0, -29);
    c.lineTo(0, -3);
    c.fill();
    c.fillStyle = "#9aa8b8";
    c.beginPath();
    c.moveTo(2.4, -3);
    c.lineTo(2.4, -24);
    c.lineTo(0, -29);
    c.lineTo(0, -3);
    c.fill();
    c.fillStyle = "#15111c";
    c.fillRect(-7, -5, 14, 5);
    c.fillStyle = GOLD;
    c.fillRect(-6, -4, 12, 3);
    c.fillStyle = "#6d3f18";
    c.fillRect(-2, 0, 4, 7);
    ellipse(c, 0, 8.5, 3, 3, "#c9962f");
    c.restore();
  }

  // Scutum: scudo rettangolare rosso con fulmini d'oro. cracks = 0..1
  function drawShield(c, x, y, w, h, opts = {}) {
    c.save();
    c.translate(x, y);
    if (opts.angle) c.rotate(opts.angle);
    c.fillStyle = "#15111c";
    roundRect(c, -w / 2 - 1.5, -h / 2 - 1.5, w + 3, h + 3, w * 0.16);
    c.fill();
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    const col = opts.colors || ["#8f1d2c", "#d62839", "#7a0c14"];
    g.addColorStop(0, col[0]);
    g.addColorStop(0.45, col[1]);
    g.addColorStop(1, col[2]);
    c.fillStyle = g;
    roundRect(c, -w / 2, -h / 2, w, h, w * 0.14);
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = Math.max(1, w * 0.05);
    roundRect(c, -w / 2 + w * 0.06, -h / 2 + w * 0.06, w * 0.88, h - w * 0.12, w * 0.1);
    c.stroke();
    c.beginPath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        c.moveTo(sx * w * 0.12, sy * h * 0.1);
        c.lineTo(sx * w * 0.3, sy * h * 0.2);
        c.lineTo(sx * w * 0.2, sy * h * 0.24);
        c.lineTo(sx * w * 0.36, sy * h * 0.38);
      }
    }
    c.stroke();
    ellipse(c, 0, 0, w * 0.19, w * 0.19, "#7a5207");
    ellipse(c, 0, 0, w * 0.16, w * 0.16, GOLD);
    ellipse(c, -w * 0.04, -w * 0.05, w * 0.06, w * 0.06, "#fff3cf");
    if (opts.cracks) {
      const rng = makeRng(opts.seed || 3);
      c.lineWidth = Math.max(1, w * 0.025);
      for (let i = 0; i < Math.ceil(opts.cracks * 9); i++) {
        let px = rng.range(-0.1, 0.1) * w;
        let py = rng.range(-0.1, 0.1) * h;
        const a = rng() * TAU;
        c.strokeStyle = "#15111c";
        c.beginPath();
        c.moveTo(px, py);
        for (let k = 0; k < 4; k++) {
          px = clamp(px + Math.cos(a + rng.range(-0.6, 0.6)) * w * 0.14, -w * 0.46, w * 0.46);
          py = clamp(py + Math.sin(a + rng.range(-0.6, 0.6)) * h * 0.14, -h * 0.46, h * 0.46);
          c.lineTo(px, py);
        }
        c.stroke();
      }
    }
    c.restore();
  }

  function drawAmphora(c, x, y, s, opts = {}) {
    c.save();
    c.translate(x, y);
    if (opts.angle) c.rotate(opts.angle);
    c.scale(s, s);
    const body = () => {
      c.beginPath();
      c.moveTo(-7, -46);
      c.lineTo(7, -46);
      c.lineTo(5, -38);
      c.bezierCurveTo(20, -32, 19, -12, 6, -3);
      c.lineTo(6, 0);
      c.lineTo(-6, 0);
      c.lineTo(-6, -3);
      c.bezierCurveTo(-19, -12, -20, -32, -5, -38);
      c.closePath();
    };
    c.strokeStyle = "#15111c";
    c.lineWidth = 5.5;
    c.beginPath();
    c.arc(-9, -35, 6.5, 0.9, 4.6);
    c.moveTo(9 + Math.cos(-1.5) * 6.5, -35 + Math.sin(-1.5) * 6.5);
    c.arc(9, -35, 6.5, -1.5, 2.2);
    c.stroke();
    c.strokeStyle = "#a34a22";
    c.lineWidth = 2.6;
    c.stroke();
    body();
    c.lineWidth = 3;
    c.strokeStyle = "#15111c";
    c.stroke();
    const g = c.createLinearGradient(-16, 0, 16, 0);
    g.addColorStop(0, "#a34a22");
    g.addColorStop(0.35, "#e07b3f");
    g.addColorStop(1, "#8a3a18");
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#2a1712";
    c.fillRect(-20, -30, 40, 3);
    c.fillRect(-20, -14, 40, 3);
    for (let i = -18; i < 20; i += 8) {
      c.fillRect(i, -25, 5, 2);
      c.fillRect(i, -25, 2, 7);
      c.fillRect(i, -20, 6, 2);
    }
    c.fillStyle = "rgba(255, 235, 200, 0.28)";
    c.fillRect(-9, -44, 3, 42);
    c.restore();
    c.fillStyle = "#15111c";
    c.fillRect(-9, -49, 18, 5);
    c.fillStyle = "#e07b3f";
    c.fillRect(-8, -48, 16, 3);
    c.restore();
  }

  function drawCoin(c, x, y, r, t = 0) {
    const k = Math.abs(Math.cos(t * 4));
    ellipse(c, x, y, Math.max(1.5, r * k) + 1, r + 1, "#7a5207");
    ellipse(c, x, y, Math.max(1, r * k), r, GOLD);
    if (k > 0.45) {
      c.fillStyle = "#c9962f";
      c.fillRect(x - r * 0.3 * k, y - r * 0.5, r * 0.6 * k, r);
    }
  }

  function drawArrow(c, x, y, s, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(s, s);
    // La punta è in (0, 0) e guarda verso destra
    c.fillStyle = "#15111c";
    c.fillRect(-32, -2, 28, 4);
    c.fillStyle = "#c08a4f";
    c.fillRect(-32, -1, 27, 2);
    c.fillStyle = "#15111c";
    c.beginPath();
    c.moveTo(1.5, 0);
    c.lineTo(-8, -5);
    c.lineTo(-8, 5);
    c.fill();
    c.fillStyle = "#e6edf4";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-7, -3.4);
    c.lineTo(-7, 3.4);
    c.fill();
    c.fillStyle = "#e5383b";
    c.beginPath();
    c.moveTo(-26, 0);
    c.lineTo(-35, -5);
    c.lineTo(-32, 0);
    c.lineTo(-35, 5);
    c.fill();
    c.restore();
  }

  function drawLaurel(c, x, y, s, flat = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s * flat);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + side * (0.35 + i * 0.42);
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 9;
        c.save();
        c.translate(px, py);
        c.rotate(a + side * 1.1);
        ellipse(c, 0, 0, 5.4, 2.9, "#5c4300");
        ellipse(c, 0, 0, 4.5, 2.1, i % 2 ? "#ffd166" : "#f0b429");
        c.restore();
      }
    }
    ellipse(c, 0, 9, 2.6, 2.6, "#c1121f");
    c.restore();
  }

  function drawHeart(c, x, y, s, full = true) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const shape = () => {
      c.beginPath();
      c.moveTo(0, 5);
      c.bezierCurveTo(-8, -1, -5, -7, 0, -3);
      c.bezierCurveTo(5, -7, 8, -1, 0, 5);
      c.closePath();
    };
    shape();
    c.lineWidth = 2.4;
    c.strokeStyle = "#15111c";
    c.stroke();
    c.fillStyle = full ? "#ef476f" : "#3a3546";
    c.fill();
    if (full) ellipse(c, -2.2, -2, 1.1, 1.1, "#ffd6df");
    c.restore();
  }

  // Lastra di pietra con scritta incisa
  function drawSlab(c, x, y, w, h, opts = {}) {
    c.fillStyle = "rgba(20, 10, 10, 0.35)";
    roundRect(c, x - w / 2 + 3, y - h / 2 + 5, w, h, 6);
    c.fill();
    c.fillStyle = "#15111c";
    roundRect(c, x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, 7);
    c.fill();
    const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    const col = opts.colors || ["#f4ead2", "#cbb893"];
    g.addColorStop(0, col[0]);
    g.addColorStop(1, col[1]);
    c.fillStyle = g;
    roundRect(c, x - w / 2, y - h / 2, w, h, 6);
    c.fill();
    c.strokeStyle = "rgba(110, 85, 50, 0.55)";
    c.lineWidth = 1.5;
    roundRect(c, x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 3);
    c.stroke();
  }

  function drawDrum(c, x, y, s, color, dark, hit = 0) {
    c.save();
    c.translate(x, y + hit * 3);
    c.scale(s * (1 + hit * 0.08), s * (1 - hit * 0.05));
    if (hit > 0) ellipse(c, 0, 0, 52 * hit + 12, 26 * hit + 8, `rgba(255, 240, 190, ${0.4 * hit})`);
    c.fillStyle = "#15111c";
    c.beginPath();
    c.ellipse(0, 24, 31, 13, 0, 0, Math.PI);
    c.lineTo(-31, 0);
    c.lineTo(31, 0);
    c.lineTo(31, 24);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 23, 29, 11.5, 0, 0, Math.PI);
    c.lineTo(-29, 0);
    c.lineTo(29, 0);
    c.lineTo(29, 23);
    c.fill();
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(29, 0);
    c.lineTo(29, 23);
    c.quadraticCurveTo(24, 31, 12, 33);
    c.fill();
    c.strokeStyle = "#fdf3d3";
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = -3; i <= 3; i++) {
      c.moveTo(i * 9.4, 8);
      c.lineTo(i * 9.4 + (i % 2 ? 4 : -4), 31 - Math.abs(i) * 2);
    }
    c.stroke();
    ellipse(c, 0, 0, 32, 14, "#15111c");
    ellipse(c, 0, 0, 30, 12.5, GOLD);
    ellipse(c, 0, 0, 27, 10.5, hit > 0.2 ? "#fffbe9" : "#f0dcb4");
    ellipse(c, 0, 1, 14, 5, "rgba(150, 105, 55, 0.25)");
    c.restore();
  }

  // Freccia direzionale piena
  function drawPointer(c, x, y, r, dir, color) {
    c.save();
    c.translate(x, y);
    c.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir]);
    c.beginPath();
    c.moveTo(r, 0);
    c.lineTo(-r * 0.1, -r);
    c.lineTo(-r * 0.1, -r * 0.42);
    c.lineTo(-r, -r * 0.42);
    c.lineTo(-r, r * 0.42);
    c.lineTo(-r * 0.1, r * 0.42);
    c.lineTo(-r * 0.1, r);
    c.closePath();
    c.lineJoin = "round";
    c.lineWidth = r * 0.45;
    c.strokeStyle = "#15111c";
    c.stroke();
    c.fillStyle = color;
    c.fill();
    c.restore();
  }

  function drawTarget(c, x, y, r) {
    ellipse(c, x, y, r + 2, r + 2, "#15111c");
    ["#fdf3d3", "#c1121f", "#fdf3d3", "#c1121f", GOLD].forEach((color, i) => ellipse(c, x, y, r * (1 - i * 0.2), r * (1 - i * 0.2), color));
  }

  // Gladiatore gigante con elmo e clava. (x, y) = piedi
  function drawGiant(c, x, y, s, swing) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const box = (bx, by, bw, bh, color) => {
      c.fillStyle = "#15111c";
      c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = color;
      c.fillRect(bx, by, bw, bh);
    };
    shadow(c, 0, 0, 24, 0.35);
    box(-13, -18, 9, 16, "#d99b72");
    box(4, -18, 9, 16, "#c98a62");
    box(-14, -9, 10, 8, "#c9962f");
    box(3, -9, 10, 8, "#c9962f");
    box(-15, -4, 12, 4, "#5b3220");
    box(3, -4, 12, 4, "#5b3220");
    box(-17, -30, 34, 14, "#8f1d2c");
    for (let i = -16; i < 17; i += 6) {
      c.fillStyle = i % 4 ? GOLD : "#c9962f";
      c.fillRect(i, -29, 3, 12);
    }
    box(-18, -54, 36, 25, "#e0a47c");
    c.fillStyle = "#c98a62";
    c.fillRect(-15, -42, 30, 2);
    c.fillRect(-1, -52, 2, 20);
    c.fillStyle = "#5b3220";
    c.save();
    c.translate(-18, -54);
    c.rotate(0.62);
    c.fillRect(0, -2, 44, 5);
    c.restore();
    box(-29, -53, 11, 24, "#e0a47c");
    box(-30, -54, 14, 11, "#c9962f");
    box(-30, -32, 13, 9, "#8a5a36");
    // Braccio con la clava
    c.save();
    c.translate(22, -48);
    c.rotate(swing);
    box(-6, -6, 12, 26, "#d99b72");
    box(-7, -8, 14, 11, "#c9962f");
    box(-4, 16, 8, 7, "#e0a47c");
    c.translate(0, 21);
    c.rotate(Math.PI);
    box(-3, 0, 6, 14, "#6d3f18");
    c.rotate(Math.PI);
    box(-4, 2, 8, 12, "#6d3f18");
    box(-8, 12, 16, 27, "#8a5a36");
    c.fillStyle = "#dfe6ee";
    [[-9, 17], [5, 22], [-9, 29], [5, 34], [-2, 38]].forEach(([px, py]) => c.fillRect(px, py, 4, 3));
    c.restore();
    // Elmo con cresta
    box(-12, -76, 24, 22, "#c9962f");
    c.fillStyle = "#ffe08a";
    c.fillRect(-11, -75, 5, 20);
    box(-15, -66, 30, 4, GOLD);
    c.fillStyle = "#15111c";
    c.fillRect(-9, -61, 7, 4);
    c.fillRect(2, -61, 7, 4);
    c.fillStyle = "#ff5a3c";
    c.fillRect(-6, -60, 2, 2);
    c.fillRect(5, -60, 2, 2);
    c.fillStyle = "#15111c";
    for (let i = -6; i <= 6; i += 4) c.fillRect(i, -56, 2, 3);
    box(-9, -86, 18, 10, "#e5383b");
    box(-4, -90, 8, 6, "#e5383b");
    c.fillStyle = "#a4161a";
    c.fillRect(3, -86, 6, 10);
    c.restore();
  }

  // Catapulta: arm = 0 carica, 1 scattata. Restituisce dove sta il cucchiaio
  function drawCatapult(c, x, y, s, arm) {
    const a = -2.75 + arm * 1.5;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const beam = (x1, y1, x2, y2, w, color) => {
      c.lineCap = "round";
      c.strokeStyle = "#15111c";
      c.lineWidth = w + 2.5;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    };
    shadow(c, 0, 2, 48, 0.32);
    beam(-40, -10, 38, -10, 6, "#6d3f18");
    beam(20, -10, 8, -44, 5, "#8a5a36");
    beam(-14, -10, 8, -44, 5, "#8a5a36");
    const tipX = 2 + Math.cos(a) * 56;
    const tipY = -14 + Math.sin(a) * 56;
    beam(2, -14, tipX, tipY, 5, "#a9692f");
    ellipse(c, tipX, tipY, 11, 5.5, "#15111c");
    ellipse(c, tipX, tipY - 0.5, 9.5, 4.2, "#8a5a36");
    beam(2, -44, 14, -44, 4, "#d8c08a");
    [-28, 26].forEach((wx) => {
      ellipse(c, wx, -5, 10, 10, "#15111c");
      ellipse(c, wx, -5, 8.5, 8.5, "#8a5a36");
      ellipse(c, wx, -5, 5.5, 5.5, "#5b3220");
      c.fillStyle = GOLD;
      c.fillRect(wx - 1.5, -6.5, 3, 3);
    });
    c.restore();
    return { x: x + tipX * s, y: y + tipY * s };
  }

  // ----------------------------------------
  // 4. LE SEI MORTI ROMANE (s = secondi dall'inizio, durano DEATH_TIME)
  // ----------------------------------------
  const DEATH_TIME = 5.2;
  const MID = 240;
  const FEET = 226;

  function scared(s) {
    return { x: MID + Math.sin(s * 46) * 1.6, dir: Math.floor(s * 2.4) % 2 ? "left" : "right" };
  }

  function leftSandals(c, s, from, x = MID, y = FEET) {
    if (s < from) return;
    drawSprite(c, "sandals", x, y, 2);
    if (s - from < 1.5) {
      for (let i = 0; i < 3; i++) {
        const k = (s - from) / 1.5;
        c.save();
        c.globalAlpha = 1 - k;
        c.strokeStyle = "#fbeccb";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x - 12 + i * 12 + Math.sin(k * 8 + i) * 3, y - 14 - k * 26, 3, 0, 5);
        c.stroke();
        c.restore();
      }
    }
  }

  const DEATHS = [
    {
      id: "leoni", title: "SBRANATO DAI LEONI", cue: [[0.2, "roar"], [1.7, "crunch"], [2.3, "crunch"], [3.7, "burp"]],
      draw(c, s, id) {
        const run = between(s, 0.1, 1.7);
        if (s < 1.7) {
          const v = scared(s);
          shadow(c, MID, FEET, 22);
          drawHero(c, id, v.x, FEET, 2, { dir: v.dir });
        }
        if (s < 1.75) {
          drawSprite(c, "roar", -50 + run * 258, FEET + 4, 2.6, { frame: Math.floor(s * 9) });
          drawSprite(c, "roar", 530 - run * 258, FEET + 8, 2.6, { frame: Math.floor(s * 9) + 1, flip: true });
          drawSprite(c, "roar", 560 - run * 292, FEET - 20, 2.1, { frame: Math.floor(s * 9), flip: true });
        } else if (s < 3.4) {
          drawBrawl(c, MID, FEET - 34, 48, s);
        } else {
          drawDust(c, MID, FEET - 24, 62, between(s, 3.4, 4.2), 3);
          leftSandals(c, s, 3.4);
          drawSprite(c, "lion", 128, FEET + 8, 2.6, { frame: 0 });
          drawSprite(c, "lion", 352, FEET + 8, 2.6, { frame: 0, flip: true });
          if (s > 3.7 && s < 4.7) pill(c, "BURP!", 366, FEET - 62, 14, "#1a0b10", "#fdf3d3", "#1a0b10");
        }
      }
    },
    {
      id: "botola", title: "INGHIOTTITO DALLA BOTOLA", cue: [[1.2, "clank"], [1.7, "fall"], [3.1, "boom"]],
      draw(c, s, id) {
        const open = ease(between(s, 1.2, 1.45));
        const shut = ease(between(s, 3.5, 3.8));
        const k = open * (1 - shut);
        ellipse(c, MID, FEET - 2, 58, 19, "#7a5230");
        ellipse(c, MID, FEET - 2, 54, 16.5, k > 0.05 ? "#120a10" : "#a9743f");
        if (k > 0.05) {
          c.save();
          c.beginPath();
          c.rect(0, 0, W, FEET - 2);
          c.ellipse(MID, FEET - 2, 54, 16.5, 0, 0, Math.PI);
          c.clip();
          const hang = s < 1.75;
          const fall = Math.max(0, s - 1.75);
          if (fall < 0.9) {
            const v = scared(s * 1.4);
            drawHero(c, id, hang ? v.x : MID, FEET - 2 + fall * fall * 420, 2, { dir: hang ? "down" : "up", ...(hang ? stride(s, 16) : {}) });
          }
          c.restore();
          c.fillStyle = "#6d3f18";
          for (const side of [-1, 1]) {
            c.save();
            c.translate(MID + side * 54, FEET - 2);
            c.fillRect(side < 0 ? 0 : -54 * (1 - k), -3, 54 * (1 - k), 5);
            c.restore();
          }
        } else {
          c.strokeStyle = "#5b3220";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(MID, FEET - 18);
          c.lineTo(MID, FEET + 14);
          c.stroke();
          if (s < 1.2) {
            const v = scared(s);
            drawHero(c, id, v.x, FEET, 2, { dir: v.dir });
          }
        }
        if (s > 3.05) drawDust(c, MID, FEET - 14, 44, between(s, 3.05, 4), 8);
        if (s > 2.1 && s < 3.1) pill(c, "aaaaaaah...", MID, FEET - 40 - (s - 2.1) * 12, 13 - (s - 2.1) * 4, "#fdf3d3", "rgba(20, 10, 20, 0.8)");
        if (s > 3.9) {
          // Sbuca un braccio con il pollice in giù
          const up = ease(between(s, 3.9, 4.2)) * 4;
          text(c, "VUOTO A RENDERE", MID, FEET + 34 - up, 11, "#fdf3d3");
        }
      }
    },
    {
      id: "catapulta", title: "SPEDITO IN CATAPULTA", cue: [[0.5, "clank"], [1.6, "launch"], [1.7, "fall"], [4.1, "ding"]],
      draw(c, s, id) {
        const arm = s < 1.6 ? 0 : clamp((s - 1.6) / 0.13, 0, 1) - Math.sin(clamp((s - 1.73) / 0.5, 0, 1) * Math.PI) * 0.08;
        const spoon = drawCatapult(c, 170, FEET + 6, 1.7, arm);
        if (s < 1.62) {
          drawHero(c, id, spoon.x, spoon.y + 2 + Math.sin(s * 40) * 0.8, 1.8, { dir: "right" });
        } else {
          const k = (s - 1.62) / 2.4;
          if (k < 1) {
            const x = spoon.x + (400 - spoon.x) * ease(k * 1.05);
            const y = 150 - Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62) * 138 + k * 4;
            const sc = Math.max(0.12, 1.8 * (1 - k * 0.95));
            for (let i = 1; i < 6; i++) ellipse(c, x - i * 9 * sc, y + i * 6 * sc, 5 * sc, 4 * sc, `rgba(255, 250, 235, ${0.4 - i * 0.06})`);
            drawHero(c, id, x, y, sc, { dir: "down", angle: s * 13 });
          } else {
            const b = between(s, 4.05, 4.6);
            if (b < 1) drawStar(c, 402, 26, 14 * Math.sin(b * Math.PI) + 1, "#ffffff");
          }
        }
        if (s > 4.3) pill(c, "SALUTAMI VEDELAGO!", MID, 176, 13, "#1a0b10", "#fdf3d3", "#1a0b10");
      }
    },
    {
      id: "toro", title: "INCORNATO DAL TORO", cue: [[0.2, "snort"], [0.8, "snort"], [1.9, "boom"], [2, "fall"], [4, "ding"]],
      draw(c, s, id) {
        const run = between(s, 1.1, 1.9);
        const bx = s < 1.1 ? 54 + Math.sin(s * 30) * 1.5 : 54 + run * run * 150 + Math.max(0, s - 1.9) * 420;
        if (s < 1.9) {
          const v = scared(s);
          shadow(c, MID, FEET, 22);
          drawHero(c, id, v.x, FEET, 2, { dir: "left" });
          if (s < 1.3) {
            // Il drappo rosso
            c.fillStyle = "#15111c";
            c.fillRect(MID - 46, FEET - 45, 25, 34);
            c.fillStyle = "#e5383b";
            c.fillRect(MID - 45 + Math.sin(s * 9), FEET - 44, 23, 31);
          }
        } else if (s < 4.1) {
          const k = (s - 1.9) / 2.2;
          drawHero(c, id, MID + 90 * k, FEET - 40 - Math.sin(k * Math.PI) * 190, 2 * (1 - k * 0.5), { dir: "down", angle: s * 11 });
        } else {
          drawStar(c, 330, FEET - 42, 12 * Math.sin(between(s, 4.1, 4.6) * Math.PI) + 0.5, "#ffffff");
        }
        if (bx < 560) {
          drawSprite(c, "bull", bx, FEET + 6, 3, { frame: s < 1.1 ? 0 : Math.floor(s * 12) });
          if (s < 1.1) for (let i = 0; i < 2; i++) ellipse(c, bx + 46 + ((s * 40 + i * 9) % 20), FEET - 18, 4, 3, "rgba(255, 255, 255, 0.55)");
          else drawDust(c, bx - 46, FEET, 24, (s * 3) % 1, Math.floor(s * 3));
        }
        leftSandals(c, s, 2.1);
      }
    },
    {
      id: "gladiatore", title: "SPIACCICATO DAL GLADIATORE", cue: [[0.35, "step"], [0.8, "step"], [1.25, "step"], [2.25, "boom"], [4, "cheer"]],
      draw(c, s, id) {
        const walk = ease(between(s, 0, 1.5));
        const gx = 540 - walk * 178;
        const hitAt = 2.25;
        // La clava parte dietro la testa e scende sulla vittima
        const swing = s < 1.6 ? -2.9 + Math.sin(s * 7) * 0.06 : s < hitAt - 0.13 ? -2.9 - ease(between(s, 1.6, 2.05)) * 0.8 : -3.7 + ease(between(s, hitAt - 0.13, hitAt)) * 2.8;
        const shake = s > hitAt && s < hitAt + 0.4 ? Math.sin(s * 90) * 4 * (1 - (s - hitAt) / 0.4) : 0;
        c.save();
        c.translate(0, shake);
        if (s < hitAt) {
          const v = scared(s);
          shadow(c, MID, FEET, 22);
          drawHero(c, id, v.x, FEET, 2, { dir: "right" });
        } else {
          const flat = between(s, hitAt, hitAt + 0.08);
          drawHero(c, id, MID, FEET + 2, 2, { dir: "down", squash: 0.86 * flat });
          for (let i = 0; i < 4; i++) {
            const a = s * 5 + (i * TAU) / 4;
            drawStar(c, MID + Math.cos(a) * 26, FEET - 16 + Math.sin(a) * 7, 5, i % 2 ? "#ffffff" : GOLD);
          }
        }
        c.save();
        c.translate(gx, FEET + 10 - Math.abs(Math.sin(s * 7)) * 4 * (s < 1.5 ? 1 : 0));
        c.scale(-1, 1);
        drawGiant(c, 0, 0, 1.75, s > 3.1 ? -0.9 - ease(between(s, 3.1, 3.5)) * 2 + Math.sin(s * 8) * 0.12 : swing);
        c.restore();
        drawDust(c, MID, FEET - 6, 56, between(s, hitAt, hitAt + 0.9), 12);
        c.restore();
      }
    },
    {
      id: "coccodrilli", title: "MERENDA PER COCCODRILLI", cue: [[1.3, "fall"], [1.95, "splash"], [2.5, "crunch"], [3, "crunch"], [3.8, "burp"]],
      draw(c, s, id) {
        // Vasca davanti, trampolino a sinistra
        ellipse(c, 290, FEET + 14, 158, 38, "#7a5230");
        ellipse(c, 290, FEET + 14, 150, 33, "#1d5a63");
        ellipse(c, 290, FEET + 10, 138, 24, "#2f8f8f");
        c.strokeStyle = "rgba(220, 255, 250, 0.4)";
        c.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          c.beginPath();
          c.ellipse(210 + i * 40, FEET + 6 + (i % 2) * 14, 14 + Math.sin(s * 3 + i) * 4, 2.5, 0, 0, Math.PI);
          c.stroke();
        }
        c.fillStyle = "#15111c";
        c.fillRect(78, FEET - 57, 112, 9);
        c.fillRect(88, FEET - 50, 10, 58);
        c.fillStyle = "#a9692f";
        c.fillRect(79, FEET - 56, 110, 6);
        c.fillStyle = "#6d3f18";
        c.fillRect(89, FEET - 49, 8, 56);
        const bite = s > 1.95;
        const chomp = Math.floor(s * 7) % 2;
        const croc = (x, y, flip, i) => {
          const open = bite ? (s < 3.4 ? chomp === i % 2 : false) : Math.sin(s * 5 + i * 2) > 0;
          drawSprite(c, open ? "crocOpen" : "crocShut", x, y, 2, { flip });
        };
        const near = ease(between(s, 1.6, 2.2)) * 44;
        croc(212 - 30 + near, FEET + 14, false, 0);
        croc(398 + 30 - near, FEET + 18, true, 1);
        if (s < 1.3) {
          const k = between(s, 0.2, 1.2);
          drawHero(c, id, 112 + k * 62, FEET - 56, 1.9, { dir: k < 1 ? "right" : "down", ...stride(s, 5) });
        } else if (s < 1.95) {
          const k = (s - 1.3) / 0.65;
          drawHero(c, id, 176 + k * 114, FEET - 56 - Math.sin(k * Math.PI) * 34 + k * k * 66, 1.9, { dir: "down", angle: k * 5 });
        } else if (s < 2.4) {
          const k = (s - 1.95) / 0.45;
          for (let i = 0; i < 12; i++) {
            const a = Math.PI + (i / 11) * Math.PI;
            ellipse(c, 290 + Math.cos(a) * 58 * k, FEET + 4 + Math.sin(a) * 66 * Math.sin(k * Math.PI), 4, 5, i % 2 ? "#d5f5f2" : "#7fd1cc");
          }
        } else if (s < 3.4) {
          drawBrawl(c, 290, FEET - 4, 30, s, 0.95);
        }
        if (s >= 3.4) {
          for (let i = 0; i < 6; i++) ellipse(c, 268 + i * 9, FEET + 4 - ((s * 18 + i * 7) % 22), 2.4, 2.4, "rgba(225, 255, 250, 0.7)");
          drawSprite(c, "sandals", 290, FEET + 8 + Math.sin(s * 4) * 1.5, 1.8);
        }
        if (s > 3.8 && s < 4.8) pill(c, "BURP!", 410, FEET - 26, 14, "#1a0b10", "#fdf3d3", "#1a0b10");
      }
    }
  ];

  // ----------------------------------------
  // 5. ICONE DELLE SFIDE (ruota, allenamento). r = raggio
  // ----------------------------------------
  const ICONS = {
    gladio: (c, x, y, r) => drawSword(c, x - r * 0.45, y + r * 0.55, r / 20, 0.75),
    frecce: (c, x, y, r) => [-0.45, 0.05, 0.55].forEach((k, i) => drawArrow(c, x + r * k, y + r * (0.6 - i * 0.12), r / 26, Math.PI / 2)),
    giavellotto: (c, x, y, r) => {
      drawTarget(c, x, y, r * 0.68);
      drawArrow(c, x, y, r / 24, 2.5);
    },
    leoni: (c, x, y, r) => drawSprite(c, "lion", x, y + r * 0.6, r / 15),
    tamburi: (c, x, y, r) => drawDrum(c, x, y - r * 0.25, r / 42, "#d62839", "#8f1d2c"),
    scudo: (c, x, y, r) => drawShield(c, x, y, r * 0.95, r * 1.35, { cracks: 0.8, seed: 5 }),
    romani: (c, x, y, r) => {
      drawSlab(c, x, y, r * 1.5, r * 1.05);
      text(c, "XIV", x, y + r * 0.22, r * 0.62, "#5b3220");
    },
    trave: (c, x, y, r) => {
      c.save();
      c.translate(x, y + r * 0.35);
      c.rotate(-0.16);
      c.fillStyle = "#15111c";
      c.fillRect(-r * 0.85, -r * 0.11, r * 1.7, r * 0.24);
      c.fillStyle = "#a9692f";
      c.fillRect(-r * 0.8, -r * 0.06, r * 1.6, r * 0.13);
      c.restore();
      drawHero(c, "nick", x, y + r * 0.36, r / 24, { angle: -0.2 });
    },
    anfora: (c, x, y, r) => drawAmphora(c, x, y + r * 0.72, r / 34),
    parata: (c, x, y, r) => {
      drawShield(c, x + r * 0.2, y, r * 0.8, r * 1.15);
      drawArrow(c, x - r * 0.2, y, r / 30, 0);
    }
  };

  function drawIcon(c, id, x, y, r) {
    if (ICONS[id]) ICONS[id](c, x, y, r);
  }

  window.MORITURI_ART = {
    W, H, SCALE, GOLD, INK, TAU, DEATHS, DEATH_TIME,
    clamp, ease, between, makeRng, text, pill, title, roundRect, ellipse, stride, shadow,
    drawPortrait, drawStar, drawRays, drawArena, drawSprite, drawHero, drawDust, drawBrawl, drawFlame, drawTorch,
    drawSword, drawShield, drawAmphora, drawCoin, drawArrow, drawLaurel, drawHeart, drawSlab, drawDrum, drawPointer,
    drawTarget, drawGiant, drawIcon
  };
})();
