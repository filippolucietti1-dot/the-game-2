// ==========================================
// EXTRA/BISCA_GRAFICA.JS - Disegni della Bisca: tavolo da osteria, vite, carte pronte all'uso
// Stesse coordinate del poker (480x288) ma disegnate al triplo, così le carte trevigiane di
// bisca_carte.js restano nitide anche sullo schermo del computer. Ritratti, scritte, sipario
// e corona sono quelli di poker_grafica.js.
// ==========================================
(function () {
  if (!window.POKER_ART || !window.BISCA_CARTE) return;

  const { W, H, GOLD, roundRect, text } = POKER_ART;
  const CARTE = BISCA_CARTE;
  const { INK } = CARTE;
  const SCALE = 3;

  function makeBuffer(w, h) {
    const buf = document.createElement("canvas");
    buf.width = Math.round(w * SCALE);
    buf.height = Math.round(h * SCALE);
    const c = buf.getContext("2d");
    c.scale(SCALE, SCALE);
    return { buf, c, w, h };
  }

  function disc(c, x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  function oval(c, x, y, rx, ry, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Forma chiusa con il bordo nero, come le stampe delle carte
  function shape(c, points, fill, line = 0.9) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.strokeStyle = INK;
      c.lineWidth = line;
      c.lineJoin = "round";
      c.stroke();
    }
  }

  // ----------------------------------------
  // 1. CARTE (disegnate una volta per misura)
  // ----------------------------------------
  const cache = new Map();

  function buildCard(card, w, h, face) {
    const { buf, c } = makeBuffer(w, h);
    const r = Math.max(1.6, w * 0.08);
    roundRect(c, 0, 0, w, h, r);
    c.fillStyle = INK;
    c.fill();
    roundRect(c, 0.6, 0.6, w - 1.2, h - 1.2, r * 0.8);
    c.clip();
    c.scale(w / CARTE.CW, h / CARTE.CH);
    if (card < 0) CARTE.paintBack(c);
    else if (face) face.paint(c);
    else if (w < 36) CARTE.paintSmall(c, card);
    else CARTE.paintCard(c, card);
    return buf;
  }

  // card = -1 dorso. flip: 0 = coperta, 1 = scoperta (si gira su se stessa)
  // opts.face = { key, paint } al posto di una delle 40 carte
  function drawCard(c, card, x, y, w, h, opts = {}) {
    const flip = opts.flip === undefined ? 1 : opts.flip;
    const front = flip >= 0.5 ? card : -1;
    const face = front >= 0 && opts.face;
    const key = `${face ? face.key : front}|${w}|${h}`;
    if (!cache.has(key)) cache.set(key, TIENI(buildCard(front, w, h, face)));
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (opts.angle) c.rotate(opts.angle);
    c.scale(Math.max(0.04, Math.abs(Math.cos(Math.PI * flip))) * (opts.scale || 1), opts.scale || 1);
    if (opts.dim) c.globalAlpha *= opts.dim;
    if (opts.halo) {
      // Luce morbida tutto intorno (halo = quanto è forte, da 0 a 1)
      const alpha = c.globalAlpha;
      c.fillStyle = opts.glow;
      [5.5, 4, 2.5].forEach((r) => {
        c.globalAlpha = alpha * opts.halo * 0.3;
        roundRect(c, -w / 2 - r, -h / 2 - r, w + r * 2, h + r * 2, w * 0.08 + r);
        c.fill();
      });
      c.globalAlpha = alpha;
    }
    if (!opts.limp) {
      c.fillStyle = "rgba(0, 0, 0, 0.3)";
      roundRect(c, -w / 2 + 1, -h / 2 + 2, w, h, w * 0.08);
      c.fill();
    }
    if (opts.limp) drawLimp(c, cache.get(key), w, h, opts.limp);
    else c.drawImage(cache.get(key), -w / 2, -h / 2, w, h);
    if (opts.glow) {
      c.strokeStyle = opts.glow;
      c.lineWidth = 2.2;
      roundRect(c, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2, w * 0.1);
      c.stroke();
    }
    c.restore();
  }

  // Carta che si affloscia: a strisce, la parte alta si piega di lato e cala. k da 0 a 1, con un piccolo rimbalzo
  function drawLimp(c, img, w, h, k) {
    const bend = k < 0.6 ? (k / 0.6) * 1.18 : 1.18 - 0.18 * ((k - 0.6) / 0.4);
    const n = 54;
    const rows = img.height / n;
    const step = h / n;
    let x = 0;
    let y = h / 2;
    for (let i = n - 1; i >= 0; i--) {
      const up = 1 - (i + 0.5) / n; // 0 in basso, 1 in cima
      const a = up * up * 1.2 * bend;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      // Ogni striscia copre anche un pezzo di quella sotto, così non restano fessure
      const tall = Math.min(2.4, n - i);
      c.drawImage(img, 0, rows * i, img.width, rows * tall, -w / 2, -step, w, step * tall);
      c.restore();
      x += Math.sin(a) * step;
      y -= Math.cos(a) * step;
    }
  }

  // La carta di un amico nel finale: vincitore vestito da re di denari, gli altri con il posto
  function friendFace(id, suit, label, name) {
    const img = POKER_ART.getPortrait(id);
    const ready = img.complete && img.naturalWidth > 0;
    return {
      key: `${id}|${suit}|${label}|${name}|${ready}`,
      paint: (c) => CARTE.paintFriend(c, suit, label, name, (x, y, r) => POKER_ART.drawPortrait(c, id, x, y, r, { ring: INK }))
    };
  }

  // Moneta che gira su se stessa: turn = angolo
  let coin = null;
  function drawCoin(c, x, y, size, turn) {
    if (!coin) {
      const made = makeBuffer(16, 16);
      CARTE.drawSuit(made.c, 0, 8, 8, 15);
      coin = TIENI(made.buf);
    }
    const w = size * Math.max(0.14, Math.abs(Math.cos(turn)));
    c.drawImage(coin, x - w / 2, y - size / 2, w, size);
  }

  // Osteria in penombra, con la lampada accesa solo sul centro. k = quanto è buio
  function drawSpotlight(c, k) {
    const g = c.createRadialGradient(240, 92, 50, 240, 104, 270);
    g.addColorStop(0, "rgba(14, 7, 8, 0)");
    g.addColorStop(0.45, `rgba(14, 7, 8, ${0.5 * k})`);
    g.addColorStop(1, `rgba(14, 7, 8, ${0.9 * k})`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }

  // ----------------------------------------
  // 2. OSTERIA (disegnata una volta sola)
  // ----------------------------------------
  let room = null;

  function bottle(c, x, base, h, glass, label) {
    const w = h * 0.3;
    shape(c, [
      [x - w / 2, base], [x + w / 2, base], [x + w / 2, base - h * 0.55], [x + w * 0.18, base - h * 0.72],
      [x + w * 0.18, base - h], [x - w * 0.18, base - h], [x - w * 0.18, base - h * 0.72], [x - w / 2, base - h * 0.55]
    ], glass, 0.8);
    c.fillStyle = label;
    c.fillRect(x - w / 2 + 0.6, base - h * 0.42, w - 1.2, h * 0.24);
    c.fillStyle = "rgba(255, 255, 255, 0.35)";
    c.fillRect(x - w / 2 + 1, base - h * 0.54, 1, h * 0.1);
  }

  function barrel(c, x, y, r) {
    oval(c, x, y + r * 0.92, r * 1.05, r * 0.22, "rgba(0, 0, 0, 0.4)");
    disc(c, x, y, r + 1.4, INK);
    disc(c, x, y, r, "#5a3a22");
    disc(c, x, y, r * 0.86, "#8a5a34");
    c.save();
    c.beginPath();
    c.arc(x, y, r * 0.86, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = "rgba(40, 20, 10, 0.4)";
    for (let i = -4; i < 5; i++) c.fillRect(x + i * r * 0.22, y - r, 0.9, r * 2);
    c.fillStyle = "#6d4526";
    c.fillRect(x - r, y - r * 0.12, r * 2, r * 0.24);
    c.restore();
    disc(c, x, y + r * 0.45, r * 0.1, INK);
    c.fillStyle = "#c9962f";
    c.fillRect(x - r * 0.07, y + r * 0.4, r * 0.14, r * 0.26);
  }

  // Le due lampade sopra il tavolo
  const LAMPS = [138, 342];

  function lamp(c, x) {
    c.fillStyle = INK;
    c.fillRect(x - 0.7, 0, 1.4, 8);
    shape(c, [[x - 4, 7], [x + 4, 7], [x + 17, 18], [x - 17, 18]], "#1f6b4a", 1);
    c.fillStyle = "rgba(255, 255, 255, 0.25)";
    c.fillRect(x - 5, 9.5, 1.6, 6);
    oval(c, x, 18.4, 16, 2.4, "#ffe9b0");
    oval(c, x, 19.6, 5, 3.4, "#fffbe6");
  }

  function buildRoom() {
    const made = makeBuffer(W, H);
    const c = made.c;
    // Muro scuro: il tavolo chiaro deve staccare
    const wall = c.createLinearGradient(0, 0, 0, 176);
    wall.addColorStop(0, "#1d1216");
    wall.addColorStop(1, "#3c2426");
    c.fillStyle = wall;
    c.fillRect(0, 0, W, 176);
    // Mattoni appena visibili
    for (let row = 0; row < 15; row++) {
      for (let k = -1; k < 21; k++) {
        const n = (row * 7 + k * 13 + 40) % 5;
        c.fillStyle = `rgba(${n < 2 ? "214, 120, 92" : "150, 74, 66"}, ${0.07 + n * 0.022})`;
        c.fillRect(k * 24 + (row % 2) * 12 + 1, 14 + row * 11, 22, 9);
      }
    }
    // Zoccolo di legno dietro al tavolo
    c.fillStyle = "#24140f";
    c.fillRect(0, 130, W, 40);
    for (let x = 0; x < W; x += 20) {
      c.fillStyle = "#331d15";
      c.fillRect(x + 1, 133, 18, 37);
    }
    c.fillStyle = "#5b3722";
    c.fillRect(0, 128, W, 3);
    // Travi del soffitto
    c.fillStyle = "#120a0a";
    c.fillRect(0, 0, W, 6);
    c.fillStyle = "#2f1b14";
    c.fillRect(0, 0, W, 4);
    // Mensole con le bottiglie
    [[4, 44], [430, 44]].forEach(([x, y], side) => {
      const glass = ["#2f6b3c", "#7a1f2e", "#3f7d4a", "#c9a24a"];
      for (let i = 0; i < 4; i++) bottle(c, x + 7 + i * 10.5, y, [22, 19, 23, 17][(i + side) % 4], glass[(i + side) % 4], i % 2 ? "#f4ead2" : "#e3c26d");
      c.fillStyle = INK;
      c.fillRect(x - 2, y, 50, 5);
      c.fillStyle = "#7a4a2b";
      c.fillRect(x - 1, y, 48, 3.4);
    });
    // Pavimento di assi
    const floor = c.createLinearGradient(0, 170, 0, H);
    floor.addColorStop(0, "#4b2f1f");
    floor.addColorStop(1, "#1d120d");
    c.fillStyle = floor;
    c.fillRect(0, 170, W, H - 170);
    c.fillStyle = "#2a1810";
    c.fillRect(0, 168, W, 3);
    barrel(c, 14, 178, 24);
    barrel(c, 468, 178, 24);

    // Tavolo di noce: assi, venature, bordo consumato
    c.fillStyle = "rgba(0, 0, 0, 0.45)";
    roundRect(c, 58, 74, 364, 136, 52);
    c.fill();
    c.fillStyle = "#2b160c";
    roundRect(c, 58, 64, 364, 136, 52);
    c.fill();
    c.fillStyle = "#6b3f24";
    roundRect(c, 58, 60, 364, 134, 52);
    c.fill();
    roundRect(c, 63, 64, 354, 125, 48);
    c.save();
    c.clip();
    const top = c.createRadialGradient(240, 112, 20, 240, 122, 210);
    top.addColorStop(0, "#e0a566");
    top.addColorStop(0.55, "#bf8048");
    top.addColorStop(1, "#8a5430");
    c.fillStyle = top;
    c.fillRect(58, 60, 364, 134);
    for (let i = 0; i < 6; i++) {
      const y = 64 + i * 21;
      c.fillStyle = "rgba(50, 24, 10, 0.55)";
      c.fillRect(60, y, 360, 1.1);
      c.fillStyle = "rgba(255, 220, 170, 0.12)";
      c.fillRect(60, y + 1.1, 360, 0.9);
      c.strokeStyle = "rgba(70, 34, 14, 0.24)";
      c.lineWidth = 0.8;
      for (let k = 0; k < 5; k++) {
        const x = 70 + ((i * 83 + k * 71) % 320);
        c.beginPath();
        c.moveTo(x, y + 6 + (k % 3) * 4);
        c.bezierCurveTo(x + 18, y + 3 + (k % 3) * 4, x + 34, y + 9 + (k % 3) * 4, x + 56, y + 6 + (k % 3) * 4);
        c.stroke();
      }
    }
    // Aloni dei bicchieri
    [[108, 168, 9], [378, 90, 8], [366, 172, 10]].forEach(([x, y, r]) => {
      c.strokeStyle = "rgba(90, 20, 26, 0.3)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y, r, 0.3, Math.PI * 1.9);
      c.stroke();
    });
    c.restore();
    // Due ombre di vino
    glass(c, 372, 176);
    glass(c, 104, 176);
    lamp(c, LAMPS[0]);
    lamp(c, LAMPS[1]);
    // In basso il bordo di legno davanti a me, dove tengo le carte
    c.fillStyle = "#2c1811";
    c.fillRect(0, 199, W, H - 199);
    for (let i = 0; i < 4; i++) {
      const y = 206 + i * 21;
      c.fillStyle = i % 2 ? "#321c14" : "#2a1710";
      c.fillRect(0, y, W, 20);
      c.fillStyle = "rgba(0, 0, 0, 0.4)";
      c.fillRect(0, y + 20, W, 1);
      c.strokeStyle = "rgba(255, 190, 130, 0.05)";
      c.lineWidth = 0.9;
      for (let k = 0; k < 5; k++) {
        const x = ((i * 137 + k * 103) % 500) - 20;
        c.beginPath();
        c.moveTo(x, y + 6 + (k % 3) * 4);
        c.bezierCurveTo(x + 24, y + 3 + (k % 3) * 4, x + 46, y + 9 + (k % 3) * 4, x + 78, y + 6 + (k % 3) * 4);
        c.stroke();
      }
    }
    c.fillStyle = "#0f0706";
    c.fillRect(0, 197, W, 9);
    c.fillStyle = "#9a6236";
    c.fillRect(0, 198, W, 6);
    c.fillStyle = "#d39a5e";
    c.fillRect(0, 198, W, 1.4);
    return made.buf;
  }

  function glass(c, x, y) {
    oval(c, x + 1, y + 2, 7, 2.6, "rgba(0, 0, 0, 0.35)");
    c.fillStyle = "rgba(235, 245, 255, 0.35)";
    c.fillRect(x - 5, y - 13, 10, 15);
    c.fillStyle = "#8f1f35";
    c.fillRect(x - 4.2, y - 8, 8.4, 9);
    oval(c, x, y - 8, 4.2, 1.5, "#b83a52");
    oval(c, x, y + 1.4, 4.4, 1.4, "#701528");
    c.strokeStyle = "rgba(255, 255, 255, 0.6)";
    c.lineWidth = 0.7;
    c.beginPath();
    c.ellipse(x, y - 13, 5, 1.7, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, 0.5)";
    c.fillRect(x - 3.6, y - 11, 1, 9);
  }

  // dark: 0 = lampade accese, 1 = spente (mano da 1)
  function drawRoom(c, t, dark = 0) {
    if (!room) room = TIENI(buildRoom());
    c.drawImage(room, 0, 0, W, H);
    // La luce scende dalle lampade e trema appena
    LAMPS.forEach((x, i) => {
      const k = (0.2 + Math.sin(t * 2.3 + i * 2) * 0.012 + Math.sin(t * 7.1 + i) * 0.006) * (1 - dark);
      if (k <= 0) return;
      const g = c.createRadialGradient(x, 20, 4, x, 40, 175);
      g.addColorStop(0, `rgba(255, 220, 150, ${k * 1.5})`);
      g.addColorStop(0.35, `rgba(255, 214, 140, ${k * 0.7})`);
      g.addColorStop(1, "rgba(255, 214, 140, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - 16, 19);
      c.lineTo(x + 16, 19);
      c.lineTo(x + 150, 197);
      c.lineTo(x - 150, 197);
      c.closePath();
      c.fill();
    });
    if (dark > 0) {
      c.fillStyle = `rgba(10, 5, 10, ${0.72 * dark})`;
      c.fillRect(0, 0, W, H);
    }
  }

  // Faro dal soffitto su un giocatore, k = quanto è acceso
  function drawBeam(c, x, y, k) {
    const from = x + (240 - x) * 0.25;
    const g = c.createLinearGradient(0, 0, 0, y + 22);
    g.addColorStop(0, `rgba(255, 236, 180, ${0.34 * k})`);
    g.addColorStop(1, `rgba(255, 226, 150, ${0.12 * k})`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(from - 5, 0);
    c.lineTo(from + 5, 0);
    c.lineTo(x + 31, y + 18);
    c.ellipse(x, y + 18, 31, 7, 0, 0, Math.PI);
    c.closePath();
    c.fill();
  }

  // Sedia vuota di chi è stato eliminato
  function drawChair(c, x, y) {
    oval(c, x, y + 21, 19, 4, "rgba(0, 0, 0, 0.4)");
    const wood = "#8a5630";
    [[-15, 4], [11, 4]].forEach(([dx, w]) => shape(c, [[x + dx, y - 20], [x + dx + w, y - 20], [x + dx + w, y + 21], [x + dx, y + 21]], wood, 1));
    [-17, -8, 1].forEach((dy) => shape(c, [[x - 11, y + dy], [x + 11, y + dy], [x + 11, y + dy + 5], [x - 11, y + dy + 5]], "#a56a3c", 1));
    shape(c, [[x - 17, y + 11], [x + 17, y + 11], [x + 19, y + 17], [x - 19, y + 17]], "#b97c48", 1);
  }

  // ----------------------------------------
  // 3. VITE
  // ----------------------------------------
  function drawHeart(c, x, y, s, full) {
    POKER_ART.drawSuit(c, 1, x, y, s + 2, INK);
    POKER_ART.drawSuit(c, 1, x, y, s, full ? "#ef476f" : "#4a4355");
  }

  // Cuore che si spezza in due metà: k da 0 (intero) a 1 (cadute)
  function drawBreak(c, x, y, s, k) {
    if (k >= 1) return;
    const e = k * k;
    [-1, 1].forEach((side) => {
      c.save();
      c.globalAlpha *= 1 - e * e;
      c.translate(x + side * (0.06 + k * 0.42) * s, y + e * s * 1.3);
      c.rotate(side * k * 0.7);
      // Taglio a zig zag
      c.beginPath();
      c.moveTo(0, -s);
      [[0.16, -0.32], [-0.14, -0.05], [0.14, 0.2]].forEach(([dx, dy]) => c.lineTo(dx * s, dy * s));
      c.lineTo(0, s);
      c.lineTo(side * s, s);
      c.lineTo(side * s, -s);
      c.closePath();
      c.clip();
      drawHeart(c, 0, 0, s, true);
      c.restore();
    });
  }

  // lost = vite appena perse, k = a che punto sono del rompersi
  function drawLives(c, lives, max, x, y, s = 7, lost = 0, k = 1) {
    const at = (i) => x + (i - (max - 1) / 2) * (s + 2);
    for (let i = 0; i < max; i++) drawHeart(c, at(i), y, s, i < lives);
    for (let i = lives; i < Math.min(max, lives + lost); i++) drawBreak(c, at(i), y, s, k);
  }

  window.BISCA_ART = {
    SCALE, drawCard, friendFace, drawCoin, drawSpotlight, drawSuit: CARTE.drawSuit, drawCrown: CARTE.drawCrown, drawScroll: CARTE.drawScroll, drawRoom,
    drawBeam, drawChair, drawHeart, drawBreak, drawLives, text
  };
})();
