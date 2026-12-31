// ==========================================
// EXTRA/BANKROLL_MONDI.JS - I quattro mondi di Bankroll: Paradiso, Inferno, Torre e Tre Porte
// Solo disegni: portali, i due tabelloni piccoli con Dio e il demonio (corsa_giganti.js), la torre
// e le stanze con le due porte. Le regole stanno in bankroll_regole.js, i tempi in minigame_bankroll.js.
// I fondali non cambiano: si preparano una volta e si tengono da parte.
// ==========================================
(function () {
  if (!window.BANKROLL || !window.BANKROLL_ART) return;

  // ----------------------------------------
  // 1. PENNELLI
  // ----------------------------------------
  const ART = POKER_ART;
  const B = BANKROLL_ART;
  const { W, H } = ART;
  const { box, oval, poly, rect, text, money, BOARD_W, SEATS, SCALE } = B;
  const { WORLDS, FLOORS } = BANKROLL;
  const INK = "#1d1a26";
  const TAU = Math.PI * 2;
  const MID = BOARD_W / 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (k) => k * k * (3 - 2 * k);
  const lerp = (a, b, k) => a + (b - a) * k;
  // Numeri a caso ma sempre uguali, per crepe, mattoni e scintille
  const chance = (n) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };

  function lin(c, x0, y0, x1, y1, ...colors) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function rad(c, x, y, r, ...colors) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function line(c, pts, color, w) {
    c.beginPath();
    pts.forEach(([x, y]) => c.lineTo(x, y));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  // Figura fatta di curve: [x, y] = punto di partenza, poi [cx, cy, x, y]
  function shape(c, parts, fill, w = 0, color = INK) {
    c.beginPath();
    c.moveTo(...parts[0]);
    parts.slice(1).forEach((p) => (p.length === 2 ? c.lineTo(...p) : c.quadraticCurveTo(...p)));
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (!w) return;
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineJoin = "round";
    c.stroke();
  }

  function star(c, x, y, r, fill, points = 5, inner = 0.45, spin = 0) {
    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + spin + (i * Math.PI) / points;
      const d = i % 2 ? r * inner : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  const sparkle = (c, x, y, r, color) => star(c, x, y, r, color, 4, 0.22);

  // Scritta col bordo: si legge su ogni fondo
  function label(c, str, x, y, size, color, edge = INK, w = 3, maxW = 0) {
    text(c, str, x, y, size, color, "center", maxW);
    c.lineJoin = "round";
    c.lineWidth = w;
    c.strokeStyle = edge;
    c.strokeText(str, x, y);
    c.fillText(str, x, y);
  }

  const LOBES = [[-15, 3, 9], [-5, -4, 11.5], [8, -2, 10], [17, 4, 7.5]];
  function cloud(c, x, y, k, tone = ["#a9cdf0", "#ffffff"], alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.scale(k, k);
    [[2.4, tone[0]], [0, tone[1]]].forEach(([dy, color]) => {
      LOBES.forEach(([a, b, r]) => oval(c, a, b + dy, r, r, color));
      box(c, -23, 2 + dy, 47, 9.5, 4.7, color);
    });
    c.restore();
  }

  function flame(c, x, y, k, t, seed = 0) {
    const w = Math.sin(t * 9 + seed * 2.1) * 1.6;
    const h = 1 + Math.sin(t * 7 + seed) * 0.12;
    c.save();
    c.translate(x, y);
    c.scale(k, k * h);
    [["#e8401c", 1], ["#ff8a2a", 0.7], ["#ffe066", 0.4]].forEach(([color, s]) => {
      shape(c, [[-7 * s, 0], [-9 * s, -8 * s, -3 * s + w * 0.4, -12 * s], [-1 * s + w * 0.6, -16 * s, w, -22 * s], [6 * s + w * 0.5, -14 * s, 6 * s, -9 * s], [9 * s, -4 * s, 7 * s, 0], [0, 3 * s, -7 * s, 0]], color);
    });
    c.restore();
  }

  // Un solo fondale alla volta: si rifà quando si cambia mondo o se il browser azzera la tela
  let still = null;
  let stillKey = "";
  function backdrop(c, key, paint) {
    if (!still) {
      still = document.createElement("canvas");
      still.width = BOARD_W * SCALE;
      still.height = H * SCALE;
      still.addEventListener("contextrestored", () => { stillKey = ""; });
    }
    if (key !== stillKey) {
      stillKey = key;
      const s = still.getContext("2d");
      s.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      s.clearRect(0, 0, BOARD_W, H);
      paint(s);
    }
    c.drawImage(still, 0, 0, BOARD_W, H);
  }

  // La colonna dei giocatori resta quella del tabellone
  function side(c) {
    rect(c, BOARD_W, 0, W - BOARD_W, H, "#4d4a52");
    rect(c, BOARD_W, 0, 2.5, H, "#93a7ab");
  }

  // ----------------------------------------
  // 2. PORTALI
  // ----------------------------------------
  const TONES = {
    paradiso: ["#8a6a12", "#d9a826", "#ffd95e", "#fff6cf"],
    inferno: ["#3b0d18", "#9c1f33", "#f0506a", "#ffd0c4"],
    torre: ["#0c2c4d", "#1d66a8", "#46a6ee", "#cdeaff"],
    porte: ["#2a0f45", "#5e2a94", "#9b5de5", "#ead8ff"]
  };
  const NAMES = {
    paradiso: ["IL PARADISO", "Ogni casella dove ti fermi ti dà soldi"],
    inferno: ["L'INFERNO", "Ogni casella dove ti fermi ti toglie soldi"],
    torre: ["LA TORRE", "Sali finché vuoi, ma con l'1 cadi"],
    porte: ["LE TRE PORTE", "Le trappole le nascondono gli altri"]
  };

  function vortex(c, x, y, r, t, tone, clip) {
    const col = TONES[tone];
    const n = r > 90 ? 30 : 12;
    c.save();
    if (clip) {
      c.beginPath();
      clip();
      c.clip();
    }
    oval(c, x, y, r, r, col[0]);
    for (let ring = 0; ring < 3; ring++) {
      const size = r * [1, 0.72, 0.44][ring];
      for (let a = 0; a < 6; a++) {
        const base = t * (2.4 + ring * 1.1) + (a * Math.PI) / 3 + ring * 0.5;
        const at = (q, off) => [x + Math.cos(base + off + q * 1.9) * size * (1 - q), y + Math.sin(base + off + q * 1.9) * size * (1 - q)];
        const pts = [];
        for (let k = 0; k <= n; k++) pts.push(at(k / n, 0));
        for (let k = n; k >= 0; k--) pts.push(at(k / n, 0.42));
        poly(c, pts, col[1 + ring]);
      }
    }
    oval(c, x, y, r * 0.09, r * 0.09, col[3]);
    c.restore();
  }

  // Il portale copre tutto tranne un buco attorno a x, y: k = 0 chiuso, 1 aperto
  function iris(c, x, y, k, t, tone) {
    if (k >= 1) return;
    const r = Math.max(0.1, 440 * ease(k));
    c.save();
    c.beginPath();
    c.rect(0, 0, BOARD_W, H);
    c.clip();
    vortex(c, MID, H / 2, 300, t, tone, () => {
      c.rect(-900, -900, 2400, 2400);
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU, true);
    });
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.strokeStyle = TONES[tone][3];
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }

  // Il cartello con nome e regola appena si arriva. k = 0..1 comparsa
  function banner(c, id, k) {
    if (k <= 0) return;
    const [name, rule] = NAMES[id];
    const tone = TONES[id];
    c.save();
    c.globalAlpha *= clamp(k);
    c.translate(MID, 143);
    c.scale(0.85 + 0.15 * ease(clamp(k)), 0.85 + 0.15 * ease(clamp(k)));
    box(c, -146, -34, 292, 72, 14, "rgba(20, 16, 28, 0.94)", 2.6, tone[2]);
    box(c, -141, -29, 282, 62, 10, null, 1, tone[1]);
    text(c, name, 0, 2, 23, tone[3], "center", 260);
    text(c, rule, 0, 22, 11, "#ffffff", "center", 262);
    c.restore();
  }

  // ----------------------------------------
  // 3. LE QUATTRO CASELLE SUL TABELLONE (44 x 32)
  // ----------------------------------------
  const CELL = {
    paradiso(c) {
      rect(c, 0, 0, 44, 32, lin(c, 0, 0, 0, 32, "#4d9fe8", "#bfe6ff"));
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i + 0.5) * (Math.PI / 7);
        poly(c, [[22, 24], [22 + Math.cos(a - 0.09) * 40, 24 + Math.sin(a - 0.09) * 40], [22 + Math.cos(a + 0.09) * 40, 24 + Math.sin(a + 0.09) * 40]], "rgba(255, 244, 190, 0.6)");
      }
      cloud(c, 7, 19, 0.42);
      cloud(c, 37, 18, 0.42);
      gates(c, 22, 22, 0.72);
    },
    inferno(c) {
      rect(c, 0, 0, 44, 32, rad(c, 22, 24, 30, "#ff8a2a", "#a11b22", "#2a070c"));
      [[6, 0.55, 1], [13, 0.75, 2], [31, 0.75, 3], [38, 0.55, 4]].forEach(([x, k, s]) => flame(c, x, 24, k, 0.4, s));
      c.save();
      c.translate(22, 13);
      c.scale(0.72, 0.72);
      devilHead(c);
      c.restore();
    },
    torre(c) {
      rect(c, 0, 0, 44, 32, lin(c, 0, 0, 0, 32, "#2f6fc4", "#a9dcff"));
      cloud(c, 8, 14, 0.36);
      cloud(c, 37, 9, 0.32);
      [["#ee5233", 6], ["#f2b51d", 11], ["#8a4fd0", 16]].forEach(([color, y], i) => {
        rect(c, 14.5 - i, y, 15 + i * 2, 6, "#e9dcc0");
        rect(c, 14.5 - i, y, 15 + i * 2, 1.7, color);
        [18.4, 24].forEach((x) => box(c, x, y + 2.6, 1.8, 2.8, 0.9, "#37415e"));
      });
      for (let i = 0; i < 4; i++) rect(c, 14 + i * 4.4, 3.6, 2.6, 2.8, "#e9dcc0");
      rect(c, 21.6, -1, 0.9, 5, "#7a5a3a");
      poly(c, [[22.4, 0], [28, 1.4], [22.4, 3]], "#ffd166");
    },
    porte(c) {
      rect(c, 0, 0, 44, 32, lin(c, 0, 0, 0, 32, "#5e2a94", "#2a0f45"));
      [5, 17, 29].forEach((x, i) => {
        shape(c, [[x - 1, 24], [x - 1, 9], [x + 5, 0.5, x + 11, 9], [x + 11, 24]], "#e3b44a");
        shape(c, [[x + 0.6, 24], [x + 0.6, 9.6], [x + 5, 3, x + 9.4, 9.6], [x + 9.4, 24]], ["#a86bf0", "#36b6c0", "#e4577a"][i]);
        text(c, "?", x + 5, 19, 9.5, "#ffffff");
      });
    }
  };

  function drawCell(c, id, name, x, y) {
    c.save();
    c.beginPath();
    c.rect(x + 0.8, y + 0.8, 42.4, 30.4);
    c.clip();
    c.translate(x, y);
    CELL[id](c);
    rect(c, 0, 22.4, 44, 10, "rgba(20, 14, 28, 0.82)");
    text(c, name, 22, 29.6, 7.2, TONES[id][3], "center", 40);
    c.restore();
    c.strokeStyle = "#ffd166";
    c.lineWidth = 1.5;
    c.strokeRect(x + 1.5, y + 1.5, 41, 29);
  }

  // Tondino sul ritratto di chi è in un altro mondo
  function badge(c, id, x, y, r = 6) {
    oval(c, x, y, r, r, TONES[id][0]);
    oval(c, x, y, r - 1, r - 1, TONES[id][2]);
    if (id === "paradiso") cloud(c, x, y, r * 0.034);
    else flame(c, x, y + r * 0.6, r * 0.062, performance.now() / 1000);
  }

  // ----------------------------------------
  // 4. FIGURE DELLE CASELLE (circa 30 x 28, centrate)
  // ----------------------------------------
  function gates(c, x, y, k) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    oval(c, 0, -10, 15, 16, "rgba(255, 246, 200, 0.75)");
    [-13, 10].forEach((px) => {
      rect(c, px, -17, 4, 20, lin(c, px, 0, px + 4, 0, "#ffffff", "#c9d8ea"));
      rect(c, px - 1, -19, 6, 2.4, "#ffd24a");
      oval(c, px + 2, -21, 2, 2, "#ffd24a");
    });
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 4; i++) line(c, [[s * (1.4 + i * 2.4), 2], [s * (1.4 + i * 2.4), -15 + i * 2]], "#e6a91c", 1.1);
      line(c, [[s * 1, -15.5], [s * 9.5, -9]], "#ffc93c", 1.5);
      line(c, [[s * 1, -5], [s * 9.5, -5]], "#ffc93c", 1.2);
    });
    c.restore();
  }

  function devilHead(c) {
    [-1, 1].forEach((s) => shape(c, [[s * 5, -7], [s * 13, -9, s * 11, -17], [s * 15, -8, s * 9, -2]], "#f3e2c0", 1, "#4a0a10"));
    shape(c, [[-9, -4], [-9, -11, 0, -11], [9, -11, 9, -4], [9, 5, 0, 11], [-9, 5, -9, -4]], "#e23a3f", 1, "#4a0a10");
    [-1, 1].forEach((s) => {
      poly(c, [[s * 1.6, -2], [s * 7, -5], [s * 6, 0]], "#ffe066");
      oval(c, s * 4.6, -2, 1, 1.2, INK);
    });
    shape(c, [[-5, 3], [0, 7, 5, 3], [0, 10, -5, 3]], "#4a0a10");
  }

  const FIGURES = {
    NUVOLA(c, t) { cloud(c, 0, Math.sin(t * 1.6) * 0.8, 0.72, ["#8fbdec", "#ffffff"]); },
    ARPA(c) {
      shape(c, [[-9, 12], [-11, -4, -8, -11], [-2, -14, 2, -8], [6, -3, 11, -9], [12, -5, 9, -3], [3, 0, -1, -5], [-4, -9, -6, -6], [-7, 0, -5, 9], [4, 9, 9, -3], [12, -4], [9, 11, -5, 13]], lin(c, -10, -12, 10, 12, "#fff0a8", "#f2b01e", "#b8740c"), 0.9, "#8a5a08");
      for (let i = 0; i < 5; i++) line(c, [[-4 + i * 2.5, -5.5 + (i > 2 ? 2 : i)], [-4 + i * 2.5, 8.6 - i * 1.9]], "#a8874a", 0.6);
      oval(c, -8.4, -11, 2, 2, "#ffe48a", 0.6);
    },
    ALI(c, t) {
      const f = Math.sin(t * 2.4) * 0.08;
      [-1, 1].forEach((s) => {
        c.save();
        c.scale(s, 1);
        c.rotate(f);
        [["#9fc4ea", 0.8], ["#ffffff", 0]].forEach(([color, dy]) => {
          shape(c, [[1, 3 + dy], [2, -8 + dy, 14, -11 + dy], [13, -7 + dy, 12, -5 + dy], [14, -5 + dy, 13, -1 + dy], [12, 1 + dy, 11, 1 + dy], [11, 4 + dy, 8, 5 + dy], [6, 8 + dy, 1, 7 + dy]], color, dy ? 0 : 0.8, "#7fa6d2");
        });
        line(c, [[4, 3], [11, -5]], "#c6dcf4", 0.9);
        line(c, [[4, 5], [10, 0]], "#c6dcf4", 0.9);
        c.restore();
      });
      oval(c, 0, 4, 2.2, 3.4, "#ffd24a", 0.6);
    },
    COLOMBA(c, t) {
      const f = Math.sin(t * 5) * 2;
      shape(c, [[-13, 6], [-8, 3, -6, -1], [-2, -5, 4, -3], [6, -8, 10, -6], [12, -4, 10, -1], [9, 7, 0, 8], [-6, 8, -13, 6]], "#ffffff", 0.8, "#86a7cc");
      shape(c, [[-5, 1], [-9, -9 - f, -3, -13 - f], [2, -9 - f, 4, 1], [0, 4, -5, 1]], lin(c, 0, -13, 0, 4, "#ffffff", "#cfe2f7"), 0.8, "#86a7cc");
      poly(c, [[10.6, -4.4], [14, -3.2], [10.4, -2]], "#ff9f1c");
      oval(c, 8.4, -4.4, 0.9, 0.9, INK);
      line(c, [[13, -3], [15, 2]], "#4c9a3b", 0.8);
      [[13.2, -0.4], [15.8, 0.4], [14, 2.6]].forEach(([x, y]) => oval(c, x, y, 1.5, 0.9, "#6cc04a"));
    },
    VENTO(c, t) {
      [[-7, 16, 0], [0, 21, 1.3], [7, 14, 2.4]].forEach(([y, w, s]) => {
        const dx = Math.sin(t * 3 + s) * 2;
        c.beginPath();
        c.moveTo(-13 + dx, y);
        c.lineTo(-13 + dx + w, y);
        c.arc(-13 + dx + w, y - 3, 3, Math.PI / 2, -Math.PI * 0.85, true);
        c.strokeStyle = "#ffffff";
        c.lineWidth = 3.6;
        c.lineCap = "round";
        c.stroke();
        c.strokeStyle = "#2f7fe0";
        c.lineWidth = 2;
        c.stroke();
      });
    },
    AUREOLA(c, t) {
      oval(c, 0, 0, 15, 11, rad(c, 0, 0, 15, "rgba(255, 225, 110, 0.75)", "rgba(255, 225, 110, 0)"));
      [["#a86f08", 4.6, 1], ["#ffc93c", 3.6, 0], ["#fff3b8", 1.1, -0.9]].forEach(([color, w, dy]) => {
        c.beginPath();
        c.ellipse(0, dy, 11, 5.2, 0, 0, TAU);
        c.strokeStyle = color;
        c.lineWidth = w;
        c.stroke();
      });
      const a = t * 2;
      sparkle(c, Math.cos(a) * 11, Math.sin(a) * 5.2, 5, "#ffffff");
    },
    STELLA(c, t) {
      star(c, 0, 1.2, 13, "#a86f08");
      star(c, 0, 0, 13, lin(c, 0, -12, 0, 12, "#fff3a8", "#ffb81c"));
      star(c, 0, 0, 7.4, "rgba(255, 255, 255, 0.45)");
      sparkle(c, -6, -7, 3 + Math.sin(t * 4) * 1.6, "#ffffff");
    },
    BRACE(c, t) {
      flame(c, 0, 6, 0.8, t, 1);
      [[-9, 8, 5.4], [8, 8, 5.8], [0, 9, 6.4], [-4, 4, 4], [5, 4.4, 3.8]].forEach(([x, y, r], i) => {
        oval(c, x, y, r, r * 0.8, "#1d0a0d");
        oval(c, x, y - 0.6, r * 0.62, r * 0.42, ["#ff7a1f", "#ffb02e", "#ff5a1f"][(i + Math.floor(t * 3)) % 3]);
      });
    },
    FORCONE(c, t) {
      flame(c, -8, 11, 0.42, t, 2);
      flame(c, 8, 11, 0.42, t, 5);
      const metal = lin(c, -10, 0, 10, 0, "#fff0dc", "#c9b8a8", "#7d6a66");
      c.save();
      c.rotate(0.12);
      rect(c, -1.3, -2, 2.6, 16, metal);
      shape(c, [[-9.5, -13], [-11.5, -2, 0, -1], [11.5, -2, 9.5, -13], [7.2, -9], [7, -4.4, 0, -4], [-7, -4.4, -7.2, -9]], metal, 0.7, "#2a0d10");
      shape(c, [[-1.6, -3], [-1.6, -11], [-3.4, -10], [0, -15.5], [3.4, -10], [1.6, -11], [1.6, -3]], metal, 0.7, "#2a0d10");
      c.restore();
    },
    CALDAIA(c, t) {
      [-7, 0, 7].forEach((x, i) => flame(c, x, 13, 0.4, t, i * 3));
      shape(c, [[-13, -4], [-14, 9, -5, 9], [5, 9], [14, 9, 13, -4]], lin(c, -13, 0, 13, 0, "#57434d", "#241820", "#0f080c"), 0.9, "#000000");
      oval(c, 0, -4, 13, 3.6, "#6b5560", 0.9);
      oval(c, 0, -4, 11, 2.6, "#ff8a1f");
      [[-6, 1.1], [0, 2.3], [6, 0.2]].forEach(([x, s]) => {
        const k = (t * 0.9 + s) % 1;
        c.save();
        c.globalAlpha *= 1 - k;
        oval(c, x, -5 - k * 9, 1.4 + k * 1.4, 1.4 + k * 1.4, "#ffd35c");
        c.restore();
      });
      line(c, [[-9, 1], [-8, 5]], "rgba(255, 255, 255, 0.35)", 1.4);
    },
    CATENE(c) {
      const link = (x, y, a) => {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        [["#2a2026", 4.2], ["#aab2bf", 2.6], ["#e9eef6", 0.8]].forEach(([color, w]) => {
          c.beginPath();
          c.ellipse(0, 0, 4.6, 2.9, 0, 0, TAU);
          c.strokeStyle = color;
          c.lineWidth = w;
          c.stroke();
        });
        c.restore();
      };
      link(-11, -8, 0.5);
      link(-5.4, -4, 0.8);
      link(-1.4, 1, 1);
      oval(c, 6, 7.4, 7.6, 7.4, rad(c, 3.6, 4.6, 11, "#9aa2b0", "#3d3d48", "#15121a"), 0.8);
      oval(c, 3.4, 4.2, 1.8, 1.4, "rgba(255, 255, 255, 0.7)");
    },
    TESCHIO(c, t) {
      const glow = 0.5 + 0.5 * Math.sin(t * 4);
      box(c, -5.6, 4, 11.2, 8, 2.4, "#d9cda8", 0.8);
      oval(c, 0, -2, 11, 10, lin(c, 0, -12, 0, 8, "#fffbe8", "#d9cda8"), 0.8);
      [-1, 1].forEach((s) => {
        oval(c, s * 4.4, -1, 3.3, 3.6, "#2a0d10");
        oval(c, s * 4.4, -0.6, 1.2 + glow * 0.6, 1.2 + glow * 0.6, "#ff5a1f");
      });
      poly(c, [[0, 2], [-1.8, 5.4], [1.8, 5.4]], "#2a0d10");
      [-2.8, 0, 2.8].forEach((x) => line(c, [[x, 8], [x, 11.4]], "#6e5f42", 0.8));
    },
    LAVA(c, t) {
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.8 + i * 0.21) % 1;
        const a = -Math.PI / 2 + (i - 2) * 0.35;
        oval(c, Math.cos(a) * k * 15, -4 + Math.sin(a) * k * 13 + k * k * 9, 1.6, 1.6, i % 2 ? "#ffd93b" : "#ff7a1f");
      }
      poly(c, [[-15, 12], [-5, -5], [5, -5], [15, 12]], lin(c, -15, 0, 15, 0, "#7a4148", "#2e1216"), 0.8);
      shape(c, [[-5, -5], [0, -8, 5, -5], [3, 0, 5, 5], [2, 3, 1, 8], [-1, 2, -3, 4], [-2, -2, -5, -5]], "#ff8a1f");
      shape(c, [[-3, -5], [0, -6.6, 3, -5], [1, -1, 1, 3], [-1, -1, -3, -5]], "#ffe066");
    }
  };

  const STARTS = {
    // Scala che sale fra le nuvole
    paradiso(c) {
      for (let i = 0; i < 5; i++) {
        const w = 26 - i * 3.6;
        rect(c, -w / 2, 9 - i * 4.4, w, 4.6, i % 2 ? "#eef4fc" : "#ffffff");
        rect(c, -w / 2, 12.4 - i * 4.4, w, 1.3, "#b9cfe8");
      }
      cloud(c, -12, 10, 0.4);
      cloud(c, 12, 10, 0.4);
    },
    // Bocca di pietra col fuoco dentro
    inferno(c, t) {
      shape(c, [[-14, 13], [-15, -13, 0, -13], [15, -13, 14, 13]], lin(c, 0, -13, 0, 13, "#8a5055", "#3d191d"), 0.9);
      shape(c, [[-9, 13], [-10, -7, 0, -7], [10, -7, 9, 13]], "#1a0508");
      [-5, 0, 5].forEach((x, i) => flame(c, x, 13, 0.55, t, i * 2));
      [-6, -2, 2, 6].forEach((x) => poly(c, [[x - 1.8, -5.6], [x + 1.8, -5.6], [x, -1.4]], "#f3e2c0"));
    }
  };
  const EXITS = {
    paradiso(c) { gates(c, 0, 9, 1.08); },
    // La porta di luce per tornare su
    inferno(c, t) {
      shape(c, [[-11, 13], [-12, -13, 0, -13], [12, -13, 11, 13]], lin(c, 0, -13, 0, 13, "#8a5055", "#3d191d"), 0.9);
      shape(c, [[-7.4, 13], [-8, -8.6, 0, -8.6], [8, -8.6, 7.4, 13]], lin(c, 0, -9, 0, 13, "#ffffff", "#bfe6ff"));
      const dy = Math.sin(t * 5) * 1.2;
      poly(c, [[-4.6, 2 + dy], [0, -4 + dy], [4.6, 2 + dy], [1.8, 2 + dy], [1.8, 8 + dy], [-1.8, 8 + dy], [-1.8, 2 + dy]], "#2a9d4a");
    }
  };

  // ----------------------------------------
  // 5. PARADISO E INFERNO: tabellone piccolo di 14 caselle (5 x 4 sul bordo, dal basso a sinistra)
  // ----------------------------------------
  const CW = BOARD_W / 5;
  const CH = H / 4;
  const RING = [[0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [3, 3], [2, 3], [1, 3]];
  const HALL = { x: CW + 3, y: CH + 3, w: CW * 3 - 6, h: CH * 2 - 6 };
  const LAST = RING.length - 1;

  // Piedi della pedina; pos può stare a metà tra due caselle
  function spotAt(pos) {
    const i = clamp(Math.floor(pos), 0, LAST);
    const f = pos - i;
    const [ax, ay] = RING[i];
    const [bx, by] = RING[Math.min(LAST, i + 1)];
    return [lerp(ax, bx, f) * CW + CW / 2, lerp(ay, by, f) * CH + CH - 9];
  }

  function headingAt(pos) {
    const i = clamp(Math.floor(pos), 0, LAST - 1);
    const dx = RING[i + 1][0] - RING[i][0];
    return dx > 0 ? "right" : dx < 0 ? "left" : RING[i + 1][1] < RING[i][1] ? "up" : "down";
  }

  const LOOK = {
    paradiso: {
      tile: ["#ffffff", "#fdf5de", "#ecd9a6"], frame: "#dba52a", inner: "#fff3c4", shadow: "rgba(40, 80, 140, 0.35)",
      band: ["#ffe58f", "#f0b21f"], jump: ["#a5dcff", "#3d9be8"], end: ["#ffd24a", "#d98e0c"], ink: "#4a3408", name: "#7a6232"
    },
    inferno: {
      tile: ["#6b3338", "#431a1f", "#22090d"], frame: "#120406", inner: "#8d474c", shadow: "rgba(0, 0, 0, 0.55)",
      band: ["#d23a49", "#7d1524"], jump: ["#ffb13d", "#e0531f"], end: ["#8b98ad", "#48536b"], ink: "#ffeedd", name: "#ffc9b8"
    }
  };

  function paintWorld(c, id) {
    const good = id === "paradiso";
    const look = LOOK[id];
    if (good) {
      rect(c, 0, 0, BOARD_W, H, lin(c, 0, 0, 0, H, "#4f9fe6", "#a5d6fb", "#ffeec4"));
      for (let i = 0; i < 26; i++) cloud(c, chance(i) * BOARD_W, chance(i + 50) * H, 0.4 + chance(i + 90) * 0.5, ["#cfe6fb", "#ffffff"], 0.8);
    } else {
      rect(c, 0, 0, BOARD_W, H, "#ff7a1f");
      for (let i = 0; i < 60; i++) oval(c, chance(i) * BOARD_W, chance(i + 50) * H, 6 + chance(i + 9) * 16, 3 + chance(i + 7) * 6, ["#ffd04a", "#ff9d2e", "#e8401c"][i % 3]);
    }
    WORLDS[id].forEach((cell, i) => {
      const x = RING[i][0] * CW + 2.2;
      const y = RING[i][1] * CH + 2.2;
      const w = CW - 4.4;
      const h = CH - 4.4;
      const end = i === 0 || i === LAST;
      box(c, x, y + 2.4, w, h, 7, look.shadow);
      box(c, x, y, w, h, 7, lin(c, 0, y, 0, y + h, ...look.tile));
      c.save();
      ART.roundRect(c, x, y, w, h, 7);
      c.clip();
      // Venature del marmo, crepe della roccia
      for (let k = 0; k < 3; k++) {
        const sx = x + chance(i * 7 + k) * w;
        const pts = [[sx, y + h]];
        for (let q = 1; q < 5; q++) pts.push([sx + (chance(i * 31 + k * 5 + q) - 0.5) * 26, y + h - q * (good ? 13 : 7)]);
        line(c, pts, good ? "rgba(190, 160, 90, 0.2)" : "rgba(10, 2, 4, 0.7)", good ? 1.1 : 1.8);
        if (!good) line(c, pts.slice(0, 4), "rgba(255, 110, 30, 0.75)", 0.7);
      }
      rect(c, x, y, w, 17, lin(c, 0, y, 0, y + 17, ...(end ? look.end : cell.jump ? look.jump : look.band)));
      rect(c, x, y + 1.4, w, 2, "rgba(255, 255, 255, 0.35)");
      rect(c, x, y + 16.4, w, 1.2, look.frame);
      c.restore();
      box(c, x, y, w, h, 7, null, 1.8, look.frame);
      box(c, x + 1.7, y + 1.7, w - 3.4, h - 3.4, 5.6, null, 0.8, look.inner);
      const head = cell.jump ? (cell.jump > 0 ? `AVANTI ${cell.jump}` : `INDIETRO ${-cell.jump}`) : cell.cash ? `${cell.cash > 0 ? "+" : ""}${money(cell.cash)}` : i ? "FINALMENTE" : "SI PARTE";
      text(c, head, x + w / 2, y + 12.9, cell.cash ? 12 : 9.8, look.ink, "center", w - 8);
      text(c, cell.name, x + w / 2, y + h - 5.4, 8.4, look.name, "center", w - 10);
    });
    // Il centro: cielo aperto o caverna
    const { x, y, w, h } = HALL;
    box(c, x - 1.5, y - 1.5, w + 3, h + 3, 11, good ? "#dba52a" : "#120406");
    c.save();
    ART.roundRect(c, x, y, w, h, 9);
    c.clip();
    if (good) rect(c, x, y, w, h, lin(c, 0, y, 0, y + h, "#2f7fd6", "#8ccbfa", "#fff0c8"));
    else {
      rect(c, x, y, w, h, rad(c, MID, y + h, 170, "#d9421c", "#6e1518", "#1c0609"));
      for (let i = 0; i < 15; i++) {
        const sx = x + (i / 14) * w;
        const len = 9 + chance(i + 3) * 20;
        poly(c, [[sx - 10, y], [sx + 10, y], [sx + (chance(i) - 0.5) * 5, y + len]], i % 2 ? "#1c0709" : "#2c0d10");
      }
      [[x, 1], [x + w, -1]].forEach(([sx, s]) => poly(c, [[sx, y + h], [sx, y + 40], [sx + s * 14, y + 62], [sx + s * 10, y + 90], [sx + s * 30, y + h]], "#250a0d"));
    }
    c.restore();
  }

  // st: hot = casella accesa; mood = umore del gigante; t = secondi
  function drawWorld(c, id, t, st = {}) {
    const good = id === "paradiso";
    side(c);
    backdrop(c, id, (s) => paintWorld(s, id));
    if (!good) {
      // La lava respira fra una casella e l'altra
      c.save();
      c.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2.2);
      RING.forEach(([a, b]) => box(c, a * CW + 1, b * CH + 1, CW - 2, CH - 2, 8, null, 1.8, "#fff08a"));
      c.restore();
    }
    WORLDS[id].forEach((cell, i) => {
      const [x, y] = [RING[i][0] * CW + CW / 2, RING[i][1] * CH + 38];
      c.save();
      c.translate(x, y);
      c.scale(1.12, 1.12);
      (i === 0 ? STARTS[id] : i === LAST ? EXITS[id] : FIGURES[cell.name])(c, t + i * 0.7);
      c.restore();
    });
    const { x, y, w, h } = HALL;
    c.save();
    ART.roundRect(c, x, y, w, h, 9);
    c.clip();
    if (good) {
      ART.drawRays(c, MID, 112, 170, t * 0.22, 0.6);
      [[104, 96, 0.8], [292, 104, 0.7]].forEach(([a, b, k], i) => cloud(c, a + Math.sin(t * 0.5 + i * 2) * 6, b, k, ["#bcdcf8", "#ffffff"], 0.9));
    } else for (let i = 0; i < 18; i++) {
      const k = (t * (0.18 + chance(i) * 0.25) + chance(i + 40)) % 1;
      const r = 1.9 * (1 - k) + 0.5;
      oval(c, x + chance(i + 7) * w + Math.sin(t * 2 + i) * 4, y + h - k * h, r, r, i % 2 ? "#ff8a2a" : "#ffe066");
    }
    c.restore();
    if (window.CORSA_GIGANTI) {
      const map = { waves: [], mood: st.mood || null, speed: 1, baseSpeed: 1, Y1: 0, X: 1 };
      c.save();
      c.beginPath();
      c.rect(x - 1, CH - 6, w + 2, h + 8);
      c.clip();
      CORSA_GIGANTI.draw(c, id, map, (a) => [MID + a * 62, 178, 10], t);
      c.restore();
    }
    // Davanti al gigante: nuvole, oppure onde di lava
    c.save();
    ART.roundRect(c, x, y, w, h, 9);
    c.clip();
    if (good) {
      for (let i = 0; i < 6; i++) cloud(c, x + 10 + i * 43 + Math.sin(t * 0.7 + i * 1.7) * 5, y + h - 25 + (i % 2) * 7, 0.92, ["#bcdcf8", "#ffffff"]);
      rect(c, x, y + h - 21, w, 22, "#ffffff");
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.09 + chance(i + 5)) % 1;
        c.save();
        c.translate(x + chance(i) * w + Math.sin(t * 1.4 + i) * 9, y + k * h);
        c.rotate(Math.sin(t * 1.4 + i) * 0.7);
        shape(c, [[-5, 0], [0, -3, 5, 0], [0, 2.4, -5, 0]], "#ffffff", 0.5, "#a9c8e8");
        c.restore();
      }
    } else {
      [["#7d1410", 30, 0.055, 1.6], ["#e8401c", 25, 0.07, -2.2], ["#ff9d2e", 20, 0.06, 2.8]].forEach(([color, up, f, v]) => {
        const pts = [[x, y + h]];
        for (let k = 0; k <= 26; k++) pts.push([x + (k * w) / 26, y + h - up + Math.sin(k * w / 26 * f + t * v) * 2.6]);
        pts.push([x + w, y + h]);
        poly(c, pts, color);
      });
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.6 + chance(i + 20)) % 1;
        const r = Math.sin(k * Math.PI) * 3.4;
        oval(c, x + 16 + chance(i + 11) * (w - 32), y + h - 14, r, r * 0.7, "#ffe066");
      }
    }
    c.restore();
    if (st.hot >= 0) {
      const [a, b] = RING[st.hot];
      const on = 0.6 + 0.4 * Math.sin(t * 9);
      c.save();
      c.shadowColor = good ? "#ffffff" : "#ffd93b";
      c.shadowBlur = 24;
      box(c, a * CW + 2.6, b * CH + 2.6, CW - 5.2, CH - 5.2, 7, null, 3, good ? `rgba(42, 157, 74, ${on})` : `rgba(255, 224, 102, ${on})`);
      c.restore();
    }
    // Luccichii sulle caselle
    if (good) for (let i = 0; i < 9; i++) {
      const k = (t * 0.5 + chance(i + 60)) % 1;
      const seed = i + Math.floor(t * 0.5 + chance(i + 60)) * 17;
      sparkle(c, chance(seed) * BOARD_W, chance(seed + 5) * H, Math.sin(k * Math.PI) * 4.4, "rgba(255, 255, 255, 0.95)");
    }
  }

  // Cartellino scuro sotto il gigante
  function chip(c, str, x, y, color = "#ffffff", size = 10.5) {
    text(c, str, x, -50, size, color);
    const w = c.measureText(str).width + 20;
    box(c, x - w / 2, y - size - 2.4, w, size + 8, (size + 8) / 2, "rgba(20, 16, 28, 0.88)", 1, "rgba(255, 255, 255, 0.35)");
    text(c, str, x, y, size, color);
  }

  // ----------------------------------------
  // 6. LA TORRE
  // ----------------------------------------
  const FLOOR_COLORS = [["#8fd05a", "#4f8f2a"], ["#5cb8f5", "#2470b8"], ["#a97af0", "#5f35ad"], ["#f277a6", "#b03468"], ["#ffc04a", "#d17f08"], ["#ff7a5c", "#c0301c"]];
  const STOREY = 37;
  const GROUND = 268;
  const TX = 24;                 // bordo sinistro della torre
  const TW = 128;
  const floorY = (i) => GROUND - i * STOREY; // pavimento del piano i (0 = terra)
  // Dove sta in piedi la pedina: terra, poi i balconi
  const perch = (floor) => (floor <= 0 ? [188, GROUND + 6] : [TX + TW + 18, floorY(floor) + STOREY - 5]);

  function paintTower(c) {
    rect(c, 0, 0, BOARD_W, H, lin(c, 0, 0, 0, GROUND, "#2a5fb4", "#6fb2ee", "#c9e8ff", "#ffe6bd"));
    oval(c, 336, 236, 60, 60, rad(c, 336, 236, 60, "rgba(255, 244, 200, 0.95)", "rgba(255, 236, 170, 0)"));
    // Colline e il paese in lontananza
    shape(c, [[0, 250], [60, 214, 150, 238], [250, 210, 396, 240], [396, 288], [0, 288]], "#8fb8a0");
    shape(c, [[0, 262], [110, 232, 220, 254], [320, 236, 396, 256], [396, 288], [0, 288]], "#6fa36a");
    for (let i = 0; i < 11; i++) {
      const x = 176 + i * 20;
      const h = 7 + chance(i) * 6;
      const y = 252 - Math.sin(i * 0.5) * 3;
      rect(c, x, y - h, 13, h, ["#f3e3c4", "#e9cfa8", "#f6ead2"][i % 3]);
      poly(c, [[x - 1.5, y - h], [x + 6.5, y - h - 5], [x + 14.5, y - h]], "#c8674a");
    }
    rect(c, 300, 222, 7, 30, "#f3e3c4");
    poly(c, [[298, 222], [303.5, 208], [309, 222]], "#8a5a4a");
    shape(c, [[0, GROUND], [120, GROUND - 7, 240, GROUND], [330, GROUND + 5, 396, GROUND - 2], [396, H], [0, H]], lin(c, 0, GROUND - 6, 0, H, "#6fc24e", "#3f8a34"));
    // Ombra della torre sul prato
    oval(c, TX + TW / 2 + 14, GROUND + 5, 88, 7, "rgba(20, 60, 30, 0.35)");
    FLOORS.forEach((_, i) => {
      const y = floorY(i + 1);
      const grow = (5 - i) * 1.2;    // più larga in basso
      const x = TX - grow;
      const w = TW + grow;
      rect(c, x, y, w, STOREY, lin(c, x, 0, x + w, 0, "#fff3dc", "#eadbbb", "#c9b38a", "#a68e66"));
      // Mattoni sparsi
      for (let k = 0; k < 11; k++) {
        const bx = x + 3 + chance(i * 20 + k) * (w - 18);
        const by = y + 6 + Math.floor(chance(i * 20 + k + 9) * 5) * 6;
        rect(c, bx, by, 11, 4.6, k % 2 ? "rgba(120, 90, 50, 0.16)" : "rgba(255, 255, 255, 0.3)");
      }
      // Cornice del piano
      rect(c, x - 3, y + STOREY - 4.4, w + 6, 4.4, lin(c, x, 0, x + w, 0, "#fffaf0", "#e0cda4", "#b39a6c"));
      rect(c, x - 3, y + STOREY - 0.8, w + 6, 1.2, "rgba(80, 55, 25, 0.5)");
    });
    // Merli in cima
    const top = floorY(6);
    rect(c, TX - 5, top - 5, TW + 10, 6, lin(c, TX, 0, TX + TW, 0, "#fffaf0", "#e0cda4", "#b39a6c"));
    for (let k = 0; k < 8; k++) rect(c, TX - 5 + k * 18.3, top - 13, 9.8, 9, lin(c, TX, 0, TX + TW, 0, "#fff3dc", "#d9c69c", "#a68e66"));
    // Balconi
    for (let i = 1; i <= 6; i++) {
      const y = perch(i)[1];
      const x = TX + TW;
      if (i > 1) poly(c, [[x, y + 4], [x + 24, y + 4], [x, y + 15]], "#9a8058");
      rect(c, x - 2, y + 0.6, 40, 4.4, lin(c, x, 0, x + 38, 0, "#fffaf0", "#cdb788"));
      rect(c, x - 2, y + 4.4, 40, 1.3, "rgba(80, 55, 25, 0.5)");
    }
    // Portone e cespugli
    shape(c, [[TX + 52, GROUND], [TX + 52, GROUND - 14], [TX + 64, GROUND - 27, TX + 76, GROUND - 14], [TX + 76, GROUND]], "#6b4426", 1.2, "#3d2411");
    [[10, 6], [22, 4], [184, 4], [372, 5], [386, 7]].forEach(([x, r]) => {
      oval(c, x, GROUND + 2, r * 1.5, r, "#2f7a35");
      oval(c, x - 1, GROUND, r * 1.1, r * 0.8, "#4fa648");
    });
  }

  // st: floor = piano raggiunto; shake = tremolio; empty = già presi o persi
  function drawTower(c, t, st) {
    side(c);
    c.save();
    c.beginPath();
    c.rect(0, 0, BOARD_W, H);
    c.clip();
    const shake = st.shake ? Math.sin(t * 55) * st.shake : 0;
    c.translate(shake, 0);
    backdrop(c, "torre", paintTower);
    [[210, 14, 0.7, 5], [40, 8, 0.5, 3.4], [330, 238, 0.5, 4]].forEach(([x, y, k, v], i) => cloud(c, ((x + t * v + 40) % 470) - 40, y, k, ["#c4def6", "#ffffff"], i === 1 ? 0.75 : 0.9));
    // Uccellini
    for (let i = 0; i < 3; i++) {
      const x = ((t * 15 + i * 23 + 210) % 440) - 20;
      const y = 26 + i * 8 + Math.sin(t * 2 + i) * 3;
      const f = Math.sin(t * 11 + i) * 2.4;
      line(c, [[x - 4, y - f], [x, y], [x + 4, y - f]], "#2c3a55", 1.1);
    }
    FLOORS.forEach((cash, i) => {
      const y = floorY(i + 1);
      const lit = st.floor > i;
      const here = st.floor === i + 1;
      const [light, dark] = FLOOR_COLORS[i];
      if (i) {
        // Finestre: si accendono quando si passa
        [TX + 8, TX + 108].forEach((x) => {
          if (lit) oval(c, x + 5.5, y + 20, 15, 15, rad(c, x + 5.5, y + 20, 15, "rgba(255, 220, 110, 0.65)", "rgba(255, 220, 110, 0)"));
          shape(c, [[x, y + 30], [x, y + 16], [x + 5.5, y + 8, x + 11, y + 16], [x + 11, y + 30]], lit ? "#ffe07a" : "#33456e", 1.3, "#7a6238");
          line(c, [[x + 5.5, y + 12], [x + 5.5, y + 30]], "#7a6238", 0.8);
          line(c, [[x, y + 21], [x + 11, y + 21]], "#7a6238", 0.8);
        });
      }
      // Lo stendardo col premio
      const wave = Math.sin(t * 2 + i) * 0.8;
      const [bx, bw, by] = [TX + 26, 76, y + 6];
      if (i) {
        rect(c, bx - 3, by - 2, bw + 6, 2, "#7a5a3a");
        shape(c, [[bx, by], [bx + bw, by], [bx + bw, by + 23 + wave], [bx + bw / 2, by + 27 - wave, bx, by + 23 + wave]], lin(c, bx, 0, bx + bw, 0, dark, light, light, dark), here ? 2 : 0.8, here ? "#fff6c4" : "rgba(30, 20, 40, 0.5)");
        text(c, money(cash), bx + bw / 2, by + 16.6, 15, "#ffffff");
      } else {
        box(c, bx + 2, y + 2, bw - 4, 14, 3, lin(c, bx, 0, bx + bw, 0, dark, light, light, dark), here ? 2 : 0.8, here ? "#fff6c4" : "rgba(30, 20, 40, 0.5)");
        text(c, money(cash), bx + bw / 2, y + 13, 11.6, "#ffffff");
      }
    });
    // Lo scrigno in cima e la bandiera
    const [cx, cy] = [TX + 64, floorY(6) - 5];
    ART.drawRays(c, cx, cy - 6, 34, t * 0.8, st.empty ? 0.2 : 0.75);
    line(c, [[TX + 18, cy], [TX + 18, cy - 33]], "#6b4426", 2);
    const f = Math.sin(t * 4) * 2;
    shape(c, [[TX + 19, cy - 33], [TX + 30, cy - 36 + f, TX + 41, cy - 30 + f], [TX + 41, cy - 20 + f], [TX + 30, cy - 25 + f, TX + 19, cy - 21]], "#e8443a", 0.8, "#8f1f18");
    box(c, cx - 12, cy - 9, 24, 11, 2, lin(c, 0, cy - 9, 0, cy + 2, "#b5702c", "#7a4518"), 1);
    for (let i = 0; i < 5; i++) oval(c, cx - 8 + i * 4, cy - 10 - (i % 2) * 1.6, 2.6, 2.4, "#ffd24a", 0.5);
    shape(c, [[cx - 12, cy - 13], [cx - 11, cy - 21, cx, cy - 21], [cx + 11, cy - 21, cx + 12, cy - 13]], lin(c, 0, cy - 21, 0, cy - 12, "#d08a3c", "#8f5520"), 1);
    rect(c, cx - 2, cy - 7, 4, 5, "#ffd24a", 0.6);
    c.restore();
  }

  // Il riquadro a destra della torre
  const CARD = { x: 214, y: 12, w: 172, h: 208 };
  function towerCard(c, headline, color, held) {
    const { x, y, w, h } = CARD;
    const mid = x + w / 2;
    box(c, x, y + 3, w, h, 12, "rgba(20, 40, 80, 0.3)");
    box(c, x, y, w, h, 12, "#ffffff", 2, "#1d66a8");
    c.save();
    ART.roundRect(c, x + 1, y + 1, w - 2, h - 2, 11);
    c.clip();
    rect(c, x, y, w, 26, lin(c, 0, y, 0, y + 26, "#46a6ee", "#1d66a8"));
    c.restore();
    text(c, "LA TORRE", mid, y + 19, 15, "#ffffff");
    text(c, "Ogni tiro sali di un piano.", mid, y + 41, 9.4, "#5f6d78");
    text(c, "Se esce 1 cadi e perdi tutto!", mid, y + 53, 9.4, "#d8434f");
    box(c, x + 18, y + 61, w - 36, 60, 9, "#c3d5dd");
    text(c, headline, mid, y + 139, held === null ? 13 : 10.5, color, "center", w - 16);
    if (held !== null) text(c, money(held), mid, y + 157, 18, held ? "#2a9d4a" : "#5f6d78");
  }

  // Fumetto di chi fa il tifo
  function bubble(c, x, y, str, k, color = "#d8434f") {
    if (k <= 0) return;
    const s = ease(clamp(k));
    text(c, str, x, -50, 10, color);
    const w = c.measureText(str).width + 14;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    box(c, -w / 2, -20, w, 16, 6, "#ffffff", 1.2);
    poly(c, [[-4, -5], [4, -5], [0, 1]], "#ffffff");
    text(c, str, 0, -8.4, 10, color);
    c.restore();
  }

  // ----------------------------------------
  // 7. LE TRE PORTE: una stanza per ogni fila
  // ----------------------------------------
  // [parete chiara, parete scura, soffitto, tappeto, porta chiara, porta scura]
  const ROOMS = [
    ["#8d5fd6", "#4a2a86", "#2a1450", "#d8434f", "#b98af5", "#6b35b8"],
    ["#3aa7b5", "#14616f", "#0a3640", "#e09a14", "#6fdbe0", "#1c8391"],
    ["#d95a78", "#8a2140", "#4a0d20", "#3a5fc0", "#ff94aa", "#b52d50"]
  ];
  const DOOR = { w: 78, h: 120, base: 206 };
  const doorX = [104, 292];   // centro delle due porte

  function paintRoom(c, row) {
    const [light, dark, roof, rug] = ROOMS[row];
    const [l, r, t, b] = [38, 358, 26, 206];
    rect(c, 0, 0, BOARD_W, H, roof);
    // Soffitto a cassettoni, pareti ai lati e di fondo
    poly(c, [[0, 0], [BOARD_W, 0], [r, t], [l, t]], lin(c, 0, 0, 0, t, "#150a24", roof));
    poly(c, [[0, 0], [l, t], [l, b], [0, 250]], lin(c, 0, 0, l, 0, roof, dark));
    poly(c, [[BOARD_W, 0], [r, t], [r, b], [BOARD_W, 250]], lin(c, BOARD_W, 0, r, 0, roof, dark));
    rect(c, l, t, r - l, b - t, rad(c, MID, 100, 190, light, light, dark));
    // Tappezzeria a rombi
    c.save();
    c.beginPath();
    c.rect(l, t, r - l, b - t);
    c.clip();
    for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) star(c, l + x * 20 + (y % 2) * 10, t + 12 + y * 20, 4.6, "rgba(255, 255, 255, 0.11)", 4, 0.5);
    c.restore();
    // Cornici dorate e zoccolo di legno
    rect(c, l, t, r - l, 6, lin(c, 0, t, 0, t + 6, "#fff0b0", "#c98a1c"));
    rect(c, l, b - 18, r - l, 18, lin(c, 0, b - 18, 0, b, "#8a5a34", "#4a2c16"));
    rect(c, l, b - 19.6, r - l, 2, "#e3b44a");
    for (let x = l + 6; x < r - 10; x += 26) box(c, x, b - 14, 20, 10, 2, null, 1, "rgba(0, 0, 0, 0.35)");
    // Pavimento a scacchi in prospettiva
    c.save();
    c.beginPath();
    [[l, b], [r, b], [BOARD_W, 250], [BOARD_W, H], [0, H], [0, 250]].forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.clip();
    rect(c, 0, b, BOARD_W, H - b, "#efe2cf");
    const rows = [206, 212, 220, 231, 246, 266, 292];
    const wide = (y) => (y - 60) / 146;
    for (let j = 0; j < 6; j++) for (let i = -9; i < 9; i++) {
      if ((i + j) % 2) continue;
      const [y0, y1] = [rows[j], rows[j + 1]];
      poly(c, [[MID + i * 26 * wide(y0), y0], [MID + (i + 1) * 26 * wide(y0), y0], [MID + (i + 1) * 26 * wide(y1), y1], [MID + i * 26 * wide(y1), y1]], dark);
    }
    rect(c, 0, b, BOARD_W, H - b, lin(c, 0, b, 0, H, "rgba(20, 8, 30, 0.45)", "rgba(20, 8, 30, 0)"));
    // Tappeto
    poly(c, [[MID - 34, b], [MID + 34, b], [MID + 62, H], [MID - 62, H]], "#e3b44a");
    poly(c, [[MID - 30, b], [MID + 30, b], [MID + 55, H], [MID - 55, H]], rug);
    c.restore();
    // Archi di pietra attorno alle porte
    doorX.forEach((x) => {
      const { w, h, base } = DOOR;
      const arch = (g, fill) => shape(c, [[x - w / 2 - g, base], [x - w / 2 - g, base - h + 34], [x - w / 2 - g, base - h - g, x, base - h - g], [x + w / 2 + g, base - h - g, x + w / 2 + g, base - h + 34], [x + w / 2 + g, base]], fill);
      arch(11, "rgba(0, 0, 0, 0.3)");
      arch(9, lin(c, x - 48, 0, x + 48, 0, "#fff6e0", "#e0cda4", "#a68e66"));
      arch(2.4, "#c98a1c");
      arch(0, "#12081c");
      poly(c, [[x - 9, base - h - 14], [x + 9, base - h - 14], [x + 6, base - h + 3], [x - 6, base - h + 3]], "#f3e2bd", 0.8);
      star(c, x, base - h - 6, 4.6, "#e09a14");
    });
    // Cornice del quadro
    box(c, MID - 31, 56, 62, 74, 7, lin(c, MID - 31, 56, MID + 31, 130, "#fff0b0", "#d99a20", "#8f5c0c"), 1.2);
    box(c, MID - 25, 62, 50, 62, 4, rad(c, MID, 90, 40, "#4a4358", "#1d1828"));
  }

  function leaf(c, row, x, open) {
    // Anta che gira sul cardine esterno: open 0 chiusa, 1 spalancata
    const [, , , , light, dark] = ROOMS[row];
    const { w, h, base } = DOOR;
    const s = x < MID ? 1 : -1;
    const k = Math.cos(open * 1.42);
    c.save();
    c.translate(x - (s * w) / 2, base);
    c.transform(s * k, -s * 0.12 * open * s, 0, 1, 0, 0);
    shape(c, [[0, 0], [0, -h + 34], [0, -h, w / 2, -h], [w, -h, w, -h + 34], [w, 0]], lin(c, 0, 0, w, 0, dark, light, dark), 1.4);
    const panel = (py, ph) => {
      box(c, 11, py, 24, ph, 4, "rgba(0, 0, 0, 0.18)", 0.9, "rgba(255, 255, 255, 0.35)");
      box(c, w - 35, py, 24, ph, 4, "rgba(0, 0, 0, 0.18)", 0.9, "rgba(255, 255, 255, 0.35)");
    };
    panel(-48, 38);
    panel(-88, 34);
    [-92, -52, -8].forEach((y) => rect(c, 0, y, 15, 3.4, "#e3b44a", 0.6));
    oval(c, w - 9, -50, 4, 4, "#ffd24a", 0.9);
    oval(c, w - 10, -51.4, 1.2, 1.2, "#ffffff");
    c.restore();
  }

  function torch(c, x, y, t, seed) {
    oval(c, x, y - 12, 26, 26, rad(c, x, y - 12, 26, "rgba(255, 190, 80, 0.5)", "rgba(255, 190, 80, 0)"));
    poly(c, [[x - 4.4, y], [x + 4.4, y], [x + 1.8, y + 16], [x - 1.8, y + 16]], "#7a4a24", 0.9);
    rect(c, x - 5.6, y - 2, 11.2, 3.4, "#e3b44a", 0.7);
    flame(c, x, y - 1, 0.78, t, seed);
  }

  // st: row; open = [sinistra, destra] quanto sono aperte; trap = lato con la trappola (se si vede)
  function drawRoom(c, t, st) {
    const { row, open = [0, 0], trap = -1, by, hint = 0 } = st;
    side(c);
    backdrop(c, `porte${row}`, (s) => paintRoom(s, row));
    doorX.forEach((x, k) => {
      const { w, h, base } = DOOR;
      if (open[k] > 0) {
        c.save();
        shape(c, [[x - w / 2, base], [x - w / 2, base - h + 34], [x - w / 2, base - h, x, base - h], [x + w / 2, base - h, x + w / 2, base - h + 34], [x + w / 2, base]], k === trap ? "#1c050b" : "#fff3c4");
        c.clip();
        if (k === trap) {
          rect(c, x - w / 2, base - h, w, h, rad(c, x, base - 50, 80, "#b0203a", "#3a0812", "#120206"));
          for (let i = 0; i < 6; i++) poly(c, [[x - 39 + i * 13, base], [x - 32.5 + i * 13, base - 26 * ease(open[k])], [x - 26 + i * 13, base]], lin(c, 0, base - 26, 0, base, "#ffffff", "#7d8798"), 0.9);
        } else {
          rect(c, x - w / 2, base - h, w, h, rad(c, x, base - 60, 80, "#ffffff", "#ffe48a", "#f0a81c"));
          ART.drawRays(c, x, base - 60, 90, t * 0.9, 0.8);
          for (let i = 0; i < 6; i++) box(c, x - 27 + (i % 3) * 18, base - 9 - Math.floor(i / 3) * 8, 17, 7.4, 1.4, "#59b36a", 0.8, "#2a7a3c");
        }
        c.restore();
      }
      if (open[k] < 1.01) leaf(c, row, x, open[k] || 0);
      if (!open[k]) {
        const by_ = base - h + 27 + Math.sin(t * 3 + k * 1.6) * 1.6;
        oval(c, x, by_ - 1, 11, 11, "rgba(18, 8, 28, 0.55)");
        text(c, "?", x, by_ + 5.6, 18, hint ? "#ffe066" : "#ffffff");
      }
    });
    torch(c, 157, 92, t, 1);
    torch(c, 239, 92, t, 4);
    if (by) {
      ART.drawPortrait(c, by.id, MID, 88 + (by.laugh ? Math.abs(Math.sin(t * 16)) * -3 : 0), 19, { ring: SEATS[by.seat] });
      text(c, by.name.toUpperCase(), MID, 119.6, 8.2, "#ffe9b0", "center", 46);
    }
  }

  // I tre tondi in alto: chi ha messo la trappola e com'è andata (1 bene, -1 trappola, 0 da fare)
  function doorSteps(c, steps, now) {
    box(c, MID - 62, 3, 124, 26, 13, "rgba(20, 14, 30, 0.88)", 1, "rgba(255, 255, 255, 0.3)");
    steps.forEach((s, i) => {
      const x = MID - 40 + i * 40;
      if (i) rect(c, x - 27, 15, 14, 1.8, s.done || i <= now ? "#ffd166" : "#6a6076");
      if (i === now) oval(c, x, 16, 12.4, 12.4, "#ffd166");
      ART.drawPortrait(c, s.id, x, 16, 9, { ring: SEATS[s.seat], dim: !s.done && i !== now });
      if (!s.done) return;
      oval(c, x + 8, 23, 5.4, 5.4, s.done > 0 ? "#2a9d4a" : "#d8434f", 0.8);
      if (s.done > 0) line(c, [[x + 5.6, 23], [x + 7.4, 25], [x + 10.6, 20.8]], "#ffffff", 1.5);
      else {
        line(c, [[x + 6, 21], [x + 10, 25]], "#ffffff", 1.5);
        line(c, [[x + 10, 21], [x + 6, 25]], "#ffffff", 1.5);
      }
    });
  }

  // Il guantone a molla della trappola: k = quanto è uscito
  function glove(c, x, y, tx, ty, k) {
    if (k <= 0) return;
    const [gx, gy] = [lerp(x, tx, k), lerp(y, ty, k)];
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push([lerp(x, gx, i / 12) + (i % 2 ? 4 : -4), lerp(y, gy, i / 12) + (i % 2 ? -3 : 3)]);
    line(c, pts, "#3b3b46", 3.4);
    line(c, pts, "#c9d0dc", 1.8);
    c.save();
    c.translate(gx, gy);
    c.rotate(Math.atan2(ty - y, tx - x));
    box(c, -13, -7, 9, 14, 2, "#ffffff", 1);
    oval(c, 4, 0, 12, 10.4, rad(c, 1, -4, 16, "#ff8a7a", "#e0303a", "#9c1420"), 1.2);
    oval(c, 1, -8.6, 6, 4.4, "#e0303a", 1);
    c.restore();
  }

  window.BANKROLL_MONDI = {
    TONES, NAMES, FLOOR_COLORS, CARD, DOOR, HALL, doorX,
    side, vortex, iris, banner, drawCell, badge, cloud, flame, star, sparkle, label, bubble, chip, shape, line, lin, rad,
    drawWorld, spotAt, headingAt, drawTower, towerCard, perch, drawRoom, doorSteps, glove
  };
})();
