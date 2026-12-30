// ==========================================
// EXTRA/BISCA_GRAFICA.JS - Disegni della Bisca: le 40 carte trevigiane e il tavolo da osteria
// Stesse misure del poker (480x288 disegnati al doppio). Ritratti, scritte, sipario e
// corona sono quelli di poker_grafica.js.
// ==========================================
(function () {
  if (!window.POKER_ART) return;

  const { W, H, SCALE, GOLD, roundRect, text } = POKER_ART;
  const INK = "#1d1a26";
  const PAPER = "#fbf4e1";
  const RED = "#c8322b";
  const YELLOW = "#f0b429";
  const BLUE = "#2b5fa8";
  const GREEN = "#2f8f4e";
  const SUIT_COLORS = ["#a86a00", RED, BLUE, "#1f7a3e"]; // denari, coppe, spade, bastoni
  const LABELS = ["A", "2", "3", "4", "5", "6", "7", "F", "C", "R"];
  const CARD_W = 42;            // misure con cui sono disegnate le carte, poi si scalano
  const CARD_H = 78;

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

  function stroke(c, path, color, width) {
    c.beginPath();
    path();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.stroke();
  }

  // ----------------------------------------
  // 1. SEMI: s = altezza, (x, y) = centro
  // ----------------------------------------
  function drawCoin(c, x, y, s) {
    const r = s / 2;
    disc(c, x, y, r, INK);
    disc(c, x, y, r * 0.9, YELLOW);
    disc(c, x, y, r * 0.7, RED);
    // Raggi del sole
    c.fillStyle = YELLOW;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68);
      c.lineTo(x + Math.cos(a + 0.42) * r * 0.36, y + Math.sin(a + 0.42) * r * 0.36);
      c.lineTo(x + Math.cos(a - 0.42) * r * 0.36, y + Math.sin(a - 0.42) * r * 0.36);
      c.fill();
    }
    disc(c, x, y, r * 0.38, INK);
    disc(c, x, y, r * 0.3, "#ffe08a");
  }

  function drawCup(c, x, y, s) {
    const u = s / 14;
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    // Piede, stelo, coppa
    shape(c, [[-4.4, 6.6], [4.4, 6.6], [3, 4.4], [1, 3.6], [1, 1], [-1, 1], [-1, 3.6], [-3, 4.4]], YELLOW);
    c.beginPath();
    c.moveTo(-5.4, -5.4);
    c.bezierCurveTo(-5.4, 0.6, -3, 2.2, 0, 2.2);
    c.bezierCurveTo(3, 2.2, 5.4, 0.6, 5.4, -5.4);
    c.closePath();
    c.fillStyle = RED;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.9;
    c.stroke();
    c.fillStyle = YELLOW;
    c.fillRect(-4.7, -3.2, 9.4, 1.5);
    oval(c, 0, -5.4, 5.7, 1.7, INK);
    oval(c, 0, -5.4, 4.8, 1, BLUE);
    c.fillStyle = "rgba(255, 255, 255, 0.55)";
    c.fillRect(-3.4, -1.2, 1.1, 2);
    c.restore();
  }

  // Spada corta dritta, per i simboli piccoli
  function drawSword(c, x, y, s, angle = 0) {
    const u = s / 16;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(u, u);
    shape(c, [[0, -8], [1.7, -5.6], [1.5, 3], [-1.5, 3], [-1.7, -5.6]], "#7fb0e8");
    c.fillStyle = "#e3f0ff";
    c.fillRect(-0.4, -5.6, 0.8, 8.2);
    shape(c, [[-4.4, 2.6], [4.4, 2.6], [4.4, 4.2], [-4.4, 4.2]], YELLOW);
    shape(c, [[-0.9, 4.2], [0.9, 4.2], [0.9, 6.8], [-0.9, 6.8]], RED);
    disc(c, 0, 7.2, 1.4, INK);
    disc(c, 0, 7.2, 0.8, YELLOW);
    c.restore();
  }

  function drawClub(c, x, y, s, angle = 0) {
    const u = s / 16;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(u, u);
    shape(c, [[-2.6, -7], [0, -8.2], [2.6, -7], [3, -3.6], [1.3, 7.4], [-1.3, 7.4], [-3, -3.6]], GREEN);
    c.fillStyle = "#7bd08f";
    c.fillRect(-1.6, -6, 1, 9);
    [[1.2, -4.6], [-0.2, -1.4], [0.6, 2]].forEach(([px, py]) => disc(c, px, py, 0.8, "#14532b"));
    shape(c, [[-2, 4.4], [2, 4.4], [1.7, 6], [-1.7, 6]], YELLOW, 0.6);
    c.restore();
  }

  function drawSuit(c, suit, x, y, s, angle = 0) {
    if (suit === 0) drawCoin(c, x, y, s * 0.94);
    else if (suit === 1) drawCup(c, x, y, s);
    else if (suit === 2) drawSword(c, x, y, s * 1.12, angle);
    else drawClub(c, x, y, s * 1.08, angle);
  }

  // ----------------------------------------
  // 2. CARTE DA 2 A 7
  // ----------------------------------------
  const SPOTS = {
    2: [[21, 23], [21, 55]],
    3: [[21, 17], [21, 39], [21, 61]],
    4: [[13, 23], [29, 23], [13, 55], [29, 55]],
    5: [[13, 21], [29, 21], [21, 39], [13, 57], [29, 57]],
    6: [[13, 18], [29, 18], [13, 39], [29, 39], [13, 60], [29, 60]],
    7: [[13, 17], [29, 17], [21, 28.5], [13, 40], [29, 40], [13, 61], [29, 61]]
  };

  // Spade trevigiane: lame curve che si intrecciano a mandorla
  function longSword(c, bow, side) {
    const x0 = 21 + side * (5 - bow * 0.12);
    const path = () => {
      c.moveTo(x0, 69);
      c.bezierCurveTo(21 - side * bow * 1.3, 56, 21 - side * bow * 1.3, 22, x0, 9);
    };
    stroke(c, path, INK, 4.2);
    stroke(c, path, BLUE, 2.7);
    stroke(c, path, "#a9cdf5", 0.9);
    [[9, 1], [69, -1]].forEach(([y, dir]) => {
      disc(c, x0, y, 2.5, INK);
      disc(c, x0, y, 1.7, dir > 0 ? RED : YELLOW);
    });
  }

  function straightSword(c) {
    const path = () => {
      c.moveTo(21, 14);
      c.lineTo(21, 60);
    };
    stroke(c, path, INK, 4.4);
    stroke(c, path, "#7fb0e8", 2.9);
    stroke(c, path, "#e3f0ff", 0.9);
    shape(c, [[15.5, 55], [26.5, 55], [26.5, 57.4], [15.5, 57.4]], YELLOW);
    shape(c, [[19.8, 57.4], [22.2, 57.4], [22.2, 63], [19.8, 63]], RED);
    disc(c, 21, 64, 2.4, INK);
    disc(c, 21, 64, 1.6, YELLOW);
  }

  // Bastoni trevigiani: aste lunghe incrociate a traliccio
  function staff(c, x1, y1, x2, y2) {
    const path = () => {
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
    };
    stroke(c, path, INK, 4.4);
    stroke(c, path, GREEN, 3);
    stroke(c, path, "#8fdba0", 0.8);
    const at = (k) => [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k];
    [0, 1].forEach((k) => {
      disc(c, ...at(k), 2.6, INK);
      disc(c, ...at(k), 1.8, YELLOW);
    });
    const [mx, my] = at(0.5);
    disc(c, mx, my, 2.7, INK);
    disc(c, mx, my, 1.9, RED);
  }

  function drawPips(c, suit, n) {
    if (suit === 2) {
      const bows = { 1: [15], 2: [17, 9], 3: [18.5, 12, 5.5] }[Math.floor(n / 2)];
      bows.forEach((bow) => longSword(c, bow, 1));
      bows.forEach((bow) => longSword(c, bow, -1));
      if (n % 2) straightSword(c);
      return;
    }
    if (suit === 3) {
      const gap = 6.4;
      const k = Math.floor(n / 2);
      for (let i = 0; i < k; i++) {
        const d = (i - (k - 1) / 2) * gap;
        staff(c, 11 + d * 0.62, 10 - d * 0.2, 31 + d * 0.62, 68 - d * 0.2);
      }
      for (let i = 0; i < k; i++) {
        const d = (i - (k - 1) / 2) * gap;
        staff(c, 31 + d * 0.62, 10 + d * 0.2, 11 + d * 0.62, 68 + d * 0.2);
      }
      if (n % 2) staff(c, 21, 11, 21, 67);
      return;
    }
    const size = suit === 0 ? [15.6, 14.4, 12.6][Math.max(0, n - 5)] : [n === 5 ? 15.5 : 18, 15.5, 12.6][Math.max(0, n - 5)];
    SPOTS[n].forEach(([x, y]) => drawSuit(c, suit, x, y, size));
    if (n === 2 || n === 4) {
      // Tralcio di vite in mezzo, che riempie il vuoto
      stroke(c, () => { c.moveTo(9, 39); c.bezierCurveTo(15, 34, 27, 44, 33, 39); }, GREEN, 1.4);
      [[13, 37], [21, 39], [29, 41]].forEach(([x, y], i) => disc(c, x, y, 1.7, [RED, YELLOW, BLUE][i]));
    }
  }

  // ----------------------------------------
  // 3. ASSI E FIGURE
  // ----------------------------------------
  function ribbon(c, y) {
    shape(c, [[5, y - 3.2], [9, y - 3.6], [9, y + 3], [5, y + 3.8], [6.6, y]], "#d8a13a", 0.7);
    shape(c, [[37, y - 3.2], [33, y - 3.6], [33, y + 3], [37, y + 3.8], [35.4, y]], "#d8a13a", 0.7);
    shape(c, [[8, y - 4.4], [34, y - 4.4], [34, y + 2.8], [8, y + 2.8]], "#fff8df", 0.8);
    c.fillStyle = "#6b5b45";
    [[10, 6], [17, 4], [22, 7], [30, 2]].forEach(([x, w]) => c.fillRect(x, y - 2.6, w, 1));
    [[11, 3], [15, 8], [24, 5], [30, 1.6]].forEach(([x, w]) => c.fillRect(x, y, w, 1));
  }

  function drawAce(c, suit) {
    if (suit === 0) {
      // Il sole grande, con i petali attorno
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        c.save();
        c.translate(21, 33);
        c.rotate(a);
        shape(c, [[13, -2.6], [17.4, 0], [13, 2.6]], i % 2 ? RED : BLUE, 0.7);
        c.restore();
      }
      drawCoin(c, 21, 33, 27);
      ribbon(c, 62);
      return;
    }
    if (suit === 1) drawCup(c, 21, 33, 40);
    else if (suit === 2) {
      drawSword(c, 21, 33, 46);
      POKER_ART.drawCrown(c, 21, 28, 13);
    } else {
      drawClub(c, 21, 33, 45);
      [[13, 20], [29, 26], [12.6, 40], [29, 44]].forEach(([x, y], i) => {
        oval(c, x, y, 3, 1.9, INK);
        oval(c, x, y, 2.3, 1.3, i % 2 ? "#7bd08f" : GREEN);
      });
    }
    ribbon(c, 64);
  }

  const ROBES = [[RED, YELLOW], [BLUE, RED], [GREEN, YELLOW], [YELLOW, RED]];
  const HAIR = ["#5b3a1e", "#c98a2b", "#2b2230", "#8a4b22"];

  function face(c, x, y, hair, beard) {
    disc(c, x, y, 6.2, INK);
    disc(c, x, y, 5.4, "#f2c79c");
    // Capelli ai lati, guance, occhi e bocca
    c.fillStyle = hair;
    c.fillRect(x - 6.2, y - 2.4, 2.2, 7.4);
    c.fillRect(x + 4, y - 2.4, 2.2, 7.4);
    if (beard) {
      c.beginPath();
      c.moveTo(x - 5, y + 1.4);
      c.quadraticCurveTo(x, y + 12.5, x + 5, y + 1.4);
      c.quadraticCurveTo(x, y + 4, x - 5, y + 1.4);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.6;
      c.stroke();
    } else {
      disc(c, x - 3, y + 1.6, 1, "#e99a80");
      disc(c, x + 3, y + 1.6, 1, "#e99a80");
    }
    c.fillStyle = INK;
    c.fillRect(x - 2.8, y - 1, 1.5, 1.3);
    c.fillRect(x + 1.3, y - 1, 1.5, 1.3);
    c.fillRect(x - 0.3, y, 0.7, 1.8);
    c.fillStyle = RED;
    c.fillRect(x - 1.3, y + 2.8, 2.6, 0.9);
  }

  function robe(c, x, y, main, trim) {
    shape(c, [[x - 6, y], [x + 6, y], [x + 13, y + 6], [x + 14, y + 26], [x - 14, y + 26], [x - 13, y + 6]], main);
    shape(c, [[x - 3, y], [x + 3, y], [x + 4, y + 26], [x - 4, y + 26]], trim, 0.7);
    for (let i = 0; i < 4; i++) disc(c, x, y + 4 + i * 4.4, 0.9, INK);
    c.fillStyle = trim;
    c.fillRect(x - 12.4, y + 8, 5, 1.6);
    c.fillRect(x + 7.4, y + 8, 5, 1.6);
  }

  // Mezza figura: la carta si legge uguale anche capovolta
  function drawHalf(c, suit, rank) {
    const [main, trim] = ROBES[suit];
    const hair = HAIR[suit];
    if (rank === 7) {
      // Fante: berretto con la piuma
      robe(c, 19, 23, main, trim);
      face(c, 19, 17, hair, false);
      shape(c, [[12, 13.6], [26, 13.6], [24.6, 8.6], [14.6, 7.6]], trim);
      stroke(c, () => { c.moveTo(24, 10); c.quadraticCurveTo(31, 6, 30, 13.5); }, INK, 3);
      stroke(c, () => { c.moveTo(24, 10); c.quadraticCurveTo(31, 6, 30, 13.5); }, "#fff8df", 1.7);
    } else if (rank === 8) {
      // Cavallo: cavaliere dietro, testa del cavallo davanti
      robe(c, 24, 23, main, trim);
      face(c, 24, 16.5, hair, false);
      shape(c, [[17, 13], [31, 13], [30, 8.4], [24, 6.4], [18, 8.4]], main);
      c.fillStyle = trim;
      c.fillRect(17.4, 11.4, 13.2, 1.6);
      const coat = ["#f1ece0", "#8a5a34", "#5c5563", "#d9b27a"][suit];
      shape(c, [[8, 21], [10, 17.4], [12.4, 20.6], [17, 25], [20, 40], [7, 40], [9, 33], [5, 35.4], [3.6, 32], [6, 26]], coat);
      stroke(c, () => { c.moveTo(12, 21); c.quadraticCurveTo(18, 28, 18.6, 39); }, INK, 2.6);
      stroke(c, () => { c.moveTo(12, 21); c.quadraticCurveTo(18, 28, 18.6, 39); }, hair, 1.6);
      disc(c, 9.4, 25, 0.9, INK);
      stroke(c, () => { c.moveTo(5.6, 30.6); c.lineTo(11, 29); c.lineTo(15, 35); }, RED, 1.1);
    } else {
      // Re: corona e barba
      robe(c, 19, 24, main, trim);
      shape(c, [[8, 28], [14, 24], [24, 24], [30, 28], [28, 31], [19, 28.6], [10, 31]], "#fff8df", 0.8);
      [[12, 28], [16, 26.4], [22, 26.4], [26, 28]].forEach(([x, y]) => disc(c, x, y, 0.7, INK));
      face(c, 19, 18, hair, true);
      shape(c, [[11.6, 14], [26.4, 14], [27.6, 6.4], [23, 9.6], [19, 4.8], [15, 9.6], [10.4, 6.4]], YELLOW);
      disc(c, 19, 11.6, 1.3, RED);
      disc(c, 14.6, 12, 0.9, BLUE);
      disc(c, 23.4, 12, 0.9, BLUE);
    }
    drawSuit(c, suit, rank === 8 ? 34 : 32.4, rank === 8 ? 29 : 27, suit === 0 ? 12.5 : 15.5, suit > 1 ? 0.16 : 0);
  }

  function drawFigure(c, suit, rank) {
    [0, 1].forEach((side) => {
      c.save();
      if (side) {
        c.translate(CARD_W, CARD_H);
        c.rotate(Math.PI);
      }
      c.beginPath();
      c.rect(3, 3, CARD_W - 6, CARD_H / 2 - 3);
      c.clip();
      drawHalf(c, suit, rank);
      c.restore();
    });
    c.fillStyle = INK;
    c.fillRect(3.4, 38.1, CARD_W - 6.8, 1.8);
    c.fillStyle = YELLOW;
    c.fillRect(3.4, 38.6, CARD_W - 6.8, 0.8);
  }

  // ----------------------------------------
  // 4. CARTA INTERA, PICCOLA, DORSO
  // ----------------------------------------
  const cache = new Map();

  function buildCard(card, w, h) {
    const { buf, c } = makeBuffer(w, h);
    const r = Math.max(1.6, w * 0.08);
    roundRect(c, 0, 0, w, h, r);
    c.fillStyle = INK;
    c.fill();
    roundRect(c, 0.7, 0.7, w - 1.4, h - 1.4, r * 0.8);
    c.fillStyle = PAPER;
    c.fill();
    c.save();
    c.clip();
    if (card < 0) {
      // Dorso: quadretti blu da mazzo d'osteria, con il cerchio dell'arena
      c.fillStyle = "#1f4a86";
      c.fillRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
      const q = w * 0.86 / 6;
      for (let y = 0; y * q < h; y++) {
        for (let x = 0; x < 6; x++) {
          if ((x + y) % 2) continue;
          c.fillStyle = "#3d74bd";
          c.fillRect(w * 0.07 + x * q, w * 0.07 + y * q, q, Math.min(q, h - w * 0.14 - y * q));
        }
      }
      disc(c, w / 2, h / 2, w * 0.27, PAPER);
      disc(c, w / 2, h / 2, w * 0.23, "#8f1f2b");
      POKER_ART.drawStar(c, w / 2, h / 2, w * 0.18, GOLD);
      c.restore();
      return buf;
    }
    const suit = Math.floor(card / 10);
    const rank = card % 10;
    if (w < 36) {
      // Piccola: valore grande e seme sotto, si legge anche sul telefono
      c.fillStyle = SUIT_COLORS[suit];
      c.font = `bold ${Math.round(h * 0.42)}px Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(LABELS[rank], w / 2, h * 0.43, w - 4);
      drawSuit(c, suit, w / 2, h * 0.71, h * (suit === 0 ? 0.36 : 0.42));
      c.restore();
      return buf;
    }
    c.scale(w / CARD_W, h / CARD_H);
    roundRect(c, 2.6, 2.6, CARD_W - 5.2, CARD_H - 5.2, 2);
    c.strokeStyle = "rgba(29, 26, 38, 0.35)";
    c.lineWidth = 0.6;
    c.stroke();
    if (rank === 0) drawAce(c, suit);
    else if (rank >= 7) drawFigure(c, suit, rank);
    else drawPips(c, suit, rank + 1);
    // Valore nei due angoli, su un fondino chiaro
    (rank === 0 ? [0] : [0, 1]).forEach((side) => {
      c.save();
      if (side) {
        c.translate(CARD_W, CARD_H);
        c.rotate(Math.PI);
      }
      c.fillStyle = PAPER;
      roundRect(c, 1.6, 1.6, 9, 11.4, 2);
      c.fill();
      c.fillStyle = SUIT_COLORS[suit];
      c.font = "bold 11px Arial, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(LABELS[rank], 6, 11);
      c.restore();
    });
    c.restore();
    return buf;
  }

  // card = -1 dorso. flip: 0 = coperta, 1 = scoperta (si gira su se stessa)
  function drawCard(c, card, x, y, w, h, opts = {}) {
    const flip = opts.flip === undefined ? 1 : opts.flip;
    const front = flip >= 0.5 ? card : -1;
    const key = `${front}|${w}|${h}`;
    if (!cache.has(key)) cache.set(key, TIENI(buildCard(front, w, h)));
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (opts.angle) c.rotate(opts.angle);
    c.scale(Math.max(0.04, Math.abs(Math.cos(Math.PI * flip))) * (opts.scale || 1), opts.scale || 1);
    if (opts.dim) c.globalAlpha *= opts.dim;
    c.fillStyle = "rgba(0, 0, 0, 0.3)";
    roundRect(c, -w / 2 + 1, -h / 2 + 2, w, h, w * 0.08);
    c.fill();
    c.drawImage(cache.get(key), -w / 2, -h / 2, w, h);
    if (opts.glow) {
      c.strokeStyle = opts.glow;
      c.lineWidth = 2.2;
      roundRect(c, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2, w * 0.1);
      c.stroke();
    }
    c.restore();
  }

  // ----------------------------------------
  // 5. OSTERIA (disegnata una volta sola)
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

  function buildRoom() {
    const made = makeBuffer(W, H);
    const c = made.c;
    // Muro d'intonaco caldo, più scuro ai lati
    const wall = c.createRadialGradient(240, 40, 30, 240, 60, 300);
    wall.addColorStop(0, "#b98348");
    wall.addColorStop(0.55, "#8a5830");
    wall.addColorStop(1, "#46291a");
    c.fillStyle = wall;
    c.fillRect(0, 0, W, 176);
    // Mattoni a vista dove l'intonaco è caduto
    [[14, 96], [430, 100], [128, 22], [352, 30]].forEach(([x, y], k) => {
      for (let i = 0; i < 7; i++) {
        c.fillStyle = ["#a24b34", "#8f3f2c", "#b0593f"][(i + k) % 3];
        c.fillRect(x + (i % 3) * 13 + (Math.floor(i / 3) % 2) * 6, y + Math.floor(i / 3) * 6, 12, 5);
      }
    });
    // Travi del soffitto
    c.fillStyle = "#2e1a11";
    c.fillRect(0, 0, W, 7);
    c.fillStyle = "#4a2c1b";
    c.fillRect(0, 0, W, 4);
    for (let x = 22; x < W; x += 72) {
      c.fillStyle = "#2e1a11";
      c.fillRect(x, 0, 14, 13);
      c.fillStyle = "#5b3722";
      c.fillRect(x + 1, 0, 11, 11);
    }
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
    c.fillStyle = "#54301b";
    roundRect(c, 58, 60, 364, 134, 52);
    c.fill();
    roundRect(c, 63, 64, 354, 125, 48);
    c.save();
    c.clip();
    const top = c.createRadialGradient(240, 112, 20, 240, 122, 210);
    top.addColorStop(0, "#c98a50");
    top.addColorStop(0.55, "#a2673a");
    top.addColorStop(1, "#6d4023");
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
    // Banda in basso per le proprie carte
    c.fillStyle = "rgba(18, 11, 10, 0.88)";
    c.fillRect(0, 200, W, H - 200);
    c.fillStyle = "#c9962f";
    c.fillRect(0, 199, W, 1);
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

  function drawRoom(c, t) {
    if (!room) room = TIENI(buildRoom());
    c.drawImage(room, 0, 0, W, H);
    // Luce della lampada che trema appena
    const k = 0.16 + Math.sin(t * 2.3) * 0.012 + Math.sin(t * 7.1) * 0.006;
    const g = c.createRadialGradient(240, 96, 10, 240, 110, 190);
    g.addColorStop(0, `rgba(255, 214, 140, ${k})`);
    g.addColorStop(1, "rgba(255, 214, 140, 0)");
    c.fillStyle = g;
    c.fillRect(50, 0, 380, 198);
  }

  // ----------------------------------------
  // 6. VITE
  // ----------------------------------------
  function drawHeart(c, x, y, s, full) {
    POKER_ART.drawSuit(c, 1, x, y, s + 2, INK);
    POKER_ART.drawSuit(c, 1, x, y, s, full ? "#ef476f" : "#4a4355");
  }

  function drawLives(c, lives, max, x, y, s = 7) {
    for (let i = 0; i < max; i++) drawHeart(c, x + (i - (max - 1) / 2) * (s + 2), y, s, i < lives);
  }

  window.BISCA_ART = { LABELS, SUIT_COLORS, drawCard, drawSuit, drawRoom, drawHeart, drawLives, text };
})();
