// ==========================================
// EXTRA/BISCA_CARTE.JS - Le 40 carte trevigiane, disegnate semplici: bordi neri,
// pochi colori pieni, il seme sempre grande. Ogni carta è disegnata su un foglio di 100x186
// e poi rimpicciolita da bisca_grafica.js.
// ==========================================
(function () {
  const CW = 100;
  const CH = 186;
  const INK = "#1c1720";
  const PAPER = "#f9f0da";
  const RED = "#c3272b";
  const DARK_RED = "#861820";
  const BLUE = "#23559f";
  const DARK_BLUE = "#153463";
  const GOLD = "#efb52f";
  const LIGHT_GOLD = "#ffe08a";
  const GREEN = "#2f8049";
  const WHITE = "#fffaf0";
  const STEEL = "#a9c4dd";
  const SKIN = "#f5d0a6";
  const SUIT_COLORS = ["#a56200", RED, BLUE, "#1f6e3b"]; // denari, coppe, spade, bastoni
  const LABELS = ["A", "2", "3", "4", "5", "6", "7", "F", "C", "R"];
  const MOTTOS = [
    ["NON VAL SAPER", "A CHI HA", "FORTUNA CONTRA"], ["PER UN PUNTO", "MARTIN PERSE", "LA CAPA"],
    ["NON TI FIDAR", "DI ME SE IL CUOR", "TI MANCA"], ["SE TI PERDI", "TUO DANNO"]
  ];

  // ----------------------------------------
  // 1. STRUMENTI: forme scritte come percorsi SVG
  // ----------------------------------------
  const paths = new Map();
  function path(d) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    return paths.get(d);
  }

  // Forma piena con il bordo d'inchiostro
  function ink(c, d, fill, line = 1.7) {
    const p = path(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (line) {
      c.strokeStyle = INK;
      c.lineWidth = line;
      c.lineJoin = "round";
      c.lineCap = "round";
      c.stroke(p);
    }
  }

  function line(c, d, color = INK, width = 1.2) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke(path(d));
  }

  // Disegna solo dentro la forma d
  function inside(c, d, draw) {
    c.save();
    c.clip(path(d));
    draw();
    c.restore();
  }

  function dot(c, x, y, r, fill, border = 0) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (border) {
      c.strokeStyle = INK;
      c.lineWidth = border;
      c.stroke();
    }
  }

  function oval(c, x, y, rx, ry, fill, border = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (border) {
      c.strokeStyle = INK;
      c.lineWidth = border;
      c.stroke();
    }
  }

  function at(c, x, y, s, angle, draw) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    if (Array.isArray(s)) c.scale(s[0], s[1]);
    else c.scale(s, s);
    draw();
    c.restore();
  }

  // ----------------------------------------
  // 2. SEMI (disegnati alti 100, centrati in 0,0)
  // ----------------------------------------
  const PETAL = "M0 -6 C-11 -13 -11 -26 0 -34 C11 -26 11 -13 0 -6Z";

  function coin(c) {
    dot(c, 0, 0, 48, GOLD, 5);
    dot(c, 0, 0, 38, RED, 3.4);
    for (let i = 0; i < 8; i++) at(c, 0, 0, 1, (i * Math.PI) / 4, () => ink(c, PETAL, LIGHT_GOLD, 0));
    dot(c, 0, 0, 10, BLUE, 3);
  }

  const BOWL = "M-35 -36 C-35 -8 -25 10 -7 14 L7 14 C25 10 35 -8 35 -36Z";
  function cup(c) {
    ink(c, "M-6 12 L6 12 L7 34 C14 38 26 40 28 49 L-28 49 C-26 40 -14 38 -7 34Z", GOLD, 4);
    ink(c, BOWL, RED, 4);
    inside(c, BOWL, () => ink(c, "M-37 -28 C-20 -19 20 -19 37 -28 L36 -14 C20 -5 -20 -5 -36 -14Z", GOLD, 0));
    ink(c, BOWL, null, 4);
    oval(c, 0, -37, 35, 8, DARK_RED, 4);
  }

  function hilt(c) {
    ink(c, "M-4.6 20 L4.6 20 L4 40 L-4 40Z", RED, 3);
    ink(c, "M-25 12 L25 12 L25 20 L-25 20Z", GOLD, 3);
    dot(c, 0, 44, 6.4, GOLD, 3);
  }

  function sword(c) {
    ink(c, "M0 -50 L7.6 -38 L6 14 L-6 14 L-7.6 -38Z", STEEL, 3.4);
    line(c, "M0 -36 L0 8", WHITE, 2.4);
    hilt(c);
  }

  const CAP = "M-6 -31 C-7 -38 -13 -41 -13 -47 C-8 -51 8 -51 13 -47 C13 -41 7 -38 6 -31Z";
  // half = metà lunghezza dell'asta, per allungarla senza deformare i pomoli
  function baton(c, half = 50) {
    const h = half - 18;
    ink(c, `M-6.6 ${-h} L6.6 ${-h} L6.6 ${h} L-6.6 ${h}Z`, GREEN, 3.2);
    [0, Math.PI].forEach((turn) => at(c, 0, 0, 1, turn, () => at(c, 0, -(half - 50), 1, 0, () => ink(c, CAP, GOLD, 3.2))));
    ink(c, "M-7.4 -5 L7.4 -5 L7.4 5 L-7.4 5Z", GOLD, 2.8);
  }

  const EMBLEMS = [coin, cup, sword, baton];

  // s = altezza, (x, y) = centro
  function drawSuit(c, suit, x, y, s, angle = suit === 3 ? 0.42 : suit === 2 ? 0.3 : 0) {
    at(c, x, y, s / 100, angle, () => EMBLEMS[suit](c));
  }

  // ----------------------------------------
  // 3. CARTE DA 2 A 7
  // ----------------------------------------
  const SPOTS = {
    2: [[50, 50], [50, 136]],
    3: [[50, 37], [50, 93], [50, 149]],
    4: [[28, 52], [72, 52], [28, 134], [72, 134]],
    5: [[28, 47], [72, 47], [50, 93], [28, 139], [72, 139]],
    6: [[28, 48], [72, 48], [28, 93], [72, 93], [28, 138], [72, 138]],
    7: [[26, 42], [74, 42], [50, 68], [26, 95], [74, 95], [26, 146], [74, 146]]
  };
  const COIN_SIZE = { 2: 52, 3: 47, 4: 41, 5: 38, 6: 37, 7: 34 };
  const CUP_SIZE = { 2: 62, 3: 50, 4: 52, 5: 41, 6: 40, 7: 34 };

  // Lama curva: le punte si incrociano in alto, le else restano separate in basso.
  // bow = quanto sporge di lato, side = -1 o 1, foot = distanza dell'elsa dal centro
  function curvedSword(c, bow, side, top, bottom, cross, foot) {
    const p = [[50 - side * cross, top], [50 + side * bow * 1.36, top + (bottom - top) * 0.26],
      [50 + side * bow * 1.36, top + (bottom - top) * 0.74], [50 + side * foot, bottom]];
    const point = (t) => {
      const u = 1 - t;
      const mix = (k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k];
      const slope = (k) => 3 * u * u * (p[1][k] - p[0][k]) + 6 * u * t * (p[2][k] - p[1][k]) + 3 * t * t * (p[3][k] - p[2][k]);
      const len = Math.hypot(slope(0), slope(1));
      return { x: mix(0), y: mix(1), nx: -slope(1) / len, ny: slope(0) / len, a: Math.atan2(slope(1), slope(0)) };
    };
    const END = 0.84;
    const ribbon = (from, to) => {
      c.beginPath();
      for (let i = 0; i <= 26; i++) {
        const t = (i / 26) * END;
        const q = point(t);
        const w = 4.3 * Math.min(1, t * 9);
        c.lineTo(q.x + q.nx * w * from, q.y + q.ny * w * from);
      }
      for (let i = 26; i >= 0; i--) {
        const t = (i / 26) * END;
        const q = point(t);
        const w = 4.3 * Math.min(1, t * 9);
        c.lineTo(q.x + q.nx * w * to, q.y + q.ny * w * to);
      }
      c.closePath();
    };
    ribbon(-1, 1);
    c.fillStyle = STEEL;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.lineJoin = "round";
    c.stroke();
    const g = point(END);
    at(c, g.x, g.y, 0.42, g.a - Math.PI / 2, () => {
      c.translate(0, -17);
      hilt(c);
    });
  }

  function drawSwords(c, n) {
    const pairs = Math.floor(n / 2);
    const sets = {
      1: [[31, 16, 176, 14, 4]],
      2: [[35, 13, 176, 15, 16], [17, 28, 168, 9, -6]],
      3: [[35, 12, 176, 16, 21], [24, 24, 170, 12, 6], [11, 36, 164, 7, -8]]
    }[pairs];
    const all = (side) => sets.slice().reverse().forEach(([bow, top, bottom, cross, foot]) => curvedSword(c, bow, side, top, bottom, cross, foot));
    all(1);
    all(-1);
    // In alto passa sopra l'altra lama: l'intreccio
    c.save();
    c.beginPath();
    c.rect(0, 0, CW, 60);
    c.clip();
    all(1);
    c.restore();
    if (n % 2) at(c, 50, n === 3 ? 90 : 92, n === 7 ? 0.86 : 1.12, 0, () => sword(c));
  }

  function drawBatons(c, n) {
    const k = Math.floor(n / 2);
    const tilt = { 1: 0.4, 2: 0.36, 3: 0.33 }[k];
    const size = { 1: 0.8, 2: 0.7, 3: 0.62 }[k];
    const half = { 1: 80, 2: 74, 3: 70 }[k] / size;
    const staff = (side, i) => at(c, 50, 93, size, side * tilt, () => {
      c.translate((i - (k - 1) / 2) * 27, 0);
      baton(c, half);
    });
    for (let i = 0; i < k; i++) staff(-1, i);
    for (let i = 0; i < k; i++) staff(1, i);
    if (n % 2) at(c, 50, 93, size + 0.05, 0, () => baton(c, 78 / (size + 0.05)));
  }

  function drawPips(c, suit, n) {
    if (suit === 2) return drawSwords(c, n);
    if (suit === 3) return drawBatons(c, n);
    const size = (suit === 0 ? COIN_SIZE : CUP_SIZE)[n];
    SPOTS[n].forEach(([x, y]) => drawSuit(c, suit, x, y, size));
  }

  // ----------------------------------------
  // 4. ASSI
  // ----------------------------------------
  function scroll(c, y, lines) {
    const h = 9 + lines.length * 9;
    ink(c, `M9 ${y + 5} L3 ${y + 9} L8 ${y + h / 2 + 3} L3 ${y + h + 3} L16 ${y + h + 1} L16 ${y + 5}Z`, "#d9a441", 1.5);
    ink(c, `M91 ${y + 5} L97 ${y + 9} L92 ${y + h / 2 + 3} L97 ${y + h + 3} L84 ${y + h + 1} L84 ${y + 5}Z`, "#d9a441", 1.5);
    ink(c, `M9 ${y} C30 ${y + 4} 70 ${y - 4} 91 ${y} L91 ${y + h} C70 ${y + h - 4} 30 ${y + h + 4} 9 ${y + h}Z`, WHITE, 1.7);
    c.fillStyle = INK;
    c.font = "bold 8.6px Georgia, 'Times New Roman', serif";
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    lines.forEach((t, i) => c.fillText(t, 50, y + 11.4 + i * 9, 78));
  }

  function leaf(c, x, y, s, a) {
    at(c, x, y, s, a, () => ink(c, "M-6 0 C0 -9 10 -10 17 -4 C12 5 3 6 -6 0Z", GREEN, 1.5));
  }

  function drawAce(c, suit) {
    if (suit === 0) at(c, 50, 82, 0.8, 0, () => coin(c));
    else if (suit === 1) at(c, 50, 82, 1.02, 0, () => cup(c));
    else if (suit === 2) at(c, 50, 78, 1.22, 0, () => sword(c));
    else {
      [[35, 60, -2.4], [66, 76, 0.4], [36, 100, -2.2]].forEach(([x, y, a]) => leaf(c, x, y, 1.4, a));
      const club = "M38 24 C42 14 58 14 62 24 C66 34 61 44 61 54 C62 74 57 96 56 130 C54 135 46 135 44 130 C43 96 38 74 39 54 C39 44 34 34 38 24Z";
      ink(c, club, "#a8713a", 2.4);
      [[46, 42], [55, 62], [47, 84]].forEach(([x, y]) => oval(c, x, y, 3.4, 2.6, "#6b4120"));
    }
    const words = MOTTOS[suit];
    scroll(c, words.length === 3 ? 143 : 148, words);
  }

  // ----------------------------------------
  // 5. FIGURE (busto semplice su un foglio di 100x100: il seme sta sopra, grande)
  // ----------------------------------------
  const CROWN = "M-16 -10 L-20 -30 L-9 -21 L0 -35 L9 -21 L20 -30 L16 -10 C7 -7 -7 -7 -16 -10Z";
  const FACE = "M-13 -11 C-14.5 2 -12 11 -7 16 C-3 19.4 3 19.4 7 16 C12 11 14.5 2 13 -11 C9 -19 -9 -19 -13 -11Z";

  // main = colore del seme, trim = rifiniture
  const LOOKS = [
    { main: "#e0a32c", trim: RED, king: "#7a4320", page: "#8a4a1e", coat: "#fbf6ea", mane: "#b9ab94" },
    { main: RED, trim: GOLD, king: "#efe9db", page: "#5b3218", coat: "#a4693a", mane: "#4a2c18" },
    { main: BLUE, trim: GOLD, king: "#3a313f", page: "#c0622c", coat: "#8b8fa3", mane: "#3d3f52" },
    { main: GREEN, trim: GOLD, king: "#b5531f", page: "#3a313f", coat: "#dcb27a", mane: "#8a5a2a" }
  ];

  function face(c, mouth = true) {
    ink(c, "M-7 10 L7 10 L9 28 L-9 28Z", SKIN, 1.8);
    ink(c, FACE, SKIN, 2);
    [-5.6, 5.6].forEach((x) => dot(c, x, -1, 1.9, INK));
    if (mouth) line(c, "M-4 9 C-2 11 2 11 4 9", INK, 1.7);
  }

  function drawRobe(c, k) {
    const mantle = "M50 58 C30 60 12 70 9 104 L91 104 C88 70 70 60 50 58Z";
    ink(c, mantle, k.main, 2.2);
    ink(c, "M42 66 L58 66 L62 104 L38 104Z", k.trim, 2);
    // Collo di pelliccia
    ink(c, "M24 66 C30 56 42 58 50 66 C58 58 70 56 76 66 C78 76 66 80 50 74 C34 80 22 76 24 66Z", WHITE, 2);
  }

  function drawKing(c, k) {
    drawRobe(c, k);
    at(c, 50, 42, 1.12, 0, () => {
      face(c, false);
      ink(c, "M-13.6 0 C-16 16 -10 29 0 31 C10 29 16 16 13.6 0 C10 6 6 7 0 7 C-6 7 -10 6 -13.6 0Z", k.king, 2);
      line(c, "M-4 14 C-2 15.6 2 15.6 4 14", INK, 1.7);
      ink(c, CROWN, GOLD, 2);
    });
  }

  function drawPage(c, k) {
    ink(c, "M50 62 C30 62 16 72 14 104 L86 104 C84 72 70 62 50 62Z", k.main, 2.2);
    ink(c, "M25 68 L34 64 L74 104 L60 104Z", k.trim, 2);
    ink(c, "M33 62 C40 70 60 70 67 62 L71 71 C60 80 40 80 29 71Z", WHITE, 2);
    at(c, 50, 43, 1.12, 0, () => {
      ink(c, "M-14 -14 C-22 -4 -21 12 -18 20 L18 20 C21 12 22 -4 14 -14Z", k.page, 2);
      face(c);
      ink(c, "M10 -20 C16 -36 32 -38 38 -29 C34 -20 24 -15 12 -14Z", WHITE, 2);
      ink(c, "M-19 -9 C-24 -26 -10 -33 3 -31 C17 -30 23 -20 18 -9 C7 -13 -8 -13 -19 -9Z", k.main, 2);
      line(c, "M-18 -10 C-7 -14 7 -14 17 -10", k.trim, 3.4);
    });
  }

  const HORSE = "M37 34 L42 45 C55 51 62 70 64 104 L24 104 C28 94 29 88 27 83 C22 87 17 90 12 89 C6 88 4 84 5 78 C8 68 13 60 17 52 C19 47 23 43 28 42 L30 31Z";
  function drawKnight(c, k) {
    // Cavaliere dietro, cavallo davanti
    ink(c, "M48 62 C58 56 78 58 86 68 C92 76 93 90 93 104 L46 104Z", k.main, 2.2);
    at(c, 66, 40, 1, 0, () => {
      face(c);
      ink(c, "M-16 -4 C-19 -26 -8 -33 0 -33 C8 -33 19 -26 16 -4 C7 -9 -7 -9 -16 -4Z", STEEL, 2);
      line(c, "M-15 -6.4 C-6 -10.4 6 -10.4 15 -6.4", k.trim === RED ? RED : GOLD, 3.6);
    });
    ink(c, "M38 40 C56 44 70 66 72 104 L58 104 C57 78 50 60 39 50Z", k.mane, 2);
    ink(c, HORSE, k.coat, 2.2);
    dot(c, 23, 59, 2.3, INK);
    dot(c, 10, 79, 1.7, INK);
    line(c, "M13 66 C17 71 21 74 26 75 C38 82 54 82 68 78", INK, 5);
    line(c, "M13 66 C17 71 21 74 26 75 C38 82 54 82 68 78", k.trim, 2.8);
    dot(c, 70, 78, 6, SKIN, 2);
  }

  // Valore e seme grandi in alto, sotto il busto
  function drawFigure(c, suit, rank) {
    const draw = { 7: drawPage, 8: drawKnight, 9: drawKing }[rank];
    c.save();
    c.beginPath();
    c.rect(5, 60, 90, 122);
    c.clip();
    c.translate(-3, 76);
    c.scale(1.06, 1.06);
    draw(c, LOOKS[suit]);
    c.restore();
    index(c, suit, rank, 26, 52, 50);
    drawSuit(c, suit, 71, 36, [45, 54, 62, 62][suit]);
  }

  // ----------------------------------------
  // 6. CARTA INTERA
  // ----------------------------------------
  function paper(c, w, h) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, h);
  }

  function index(c, suit, rank, x, y, size) {
    c.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.lineJoin = "round";
    c.strokeStyle = "#f0e1c0";
    c.lineWidth = size * 0.2;
    if (size < 40) c.strokeText(LABELS[rank], x, y); // stacca il valore dal disegno nelle carte grandi
    c.fillStyle = SUIT_COLORS[suit];
    c.fillText(LABELS[rank], x, y);
  }

  // Disegna la carta su un foglio 100x186 già ritagliato
  function paintCard(c, card) {
    const suit = Math.floor(card / 10);
    const rank = card % 10;
    paper(c, CW, CH);
    c.strokeStyle = "rgba(28, 23, 32, 0.6)";
    c.lineWidth = 1;
    c.strokeRect(5, 4, CW - 10, CH - 8);
    if (rank === 0) drawAce(c, suit);
    else if (rank >= 7) drawFigure(c, suit, rank);
    else drawPips(c, suit, rank + 1);
    if (rank >= 7) return;
    index(c, suit, rank, 14, 25, 25);
    if (rank === 0) return;
    c.save();
    c.translate(CW, CH);
    c.rotate(Math.PI);
    index(c, suit, rank, 14, 25, 25);
    c.restore();
  }

  // Versione per le carte piccole (tavolo e fronte): valore e seme grandi, le figure restano uguali
  function paintSmall(c, card) {
    const suit = Math.floor(card / 10);
    const rank = card % 10;
    paper(c, CW, CH);
    if (rank >= 7) {
      drawFigure(c, suit, rank);
    } else {
      index(c, suit, rank, 50, 82, 94);
      drawSuit(c, suit, 50, 134, suit === 0 ? 74 : 88);
    }
  }

  // Un amico al posto della figura, per il finale. label = "R" o il posto in classifica,
  // drawHead(x, y, r) mette la sua foto, name = nome in basso (il vincitore non ce l'ha)
  function paintFriend(c, suit, label, name, drawHead) {
    paper(c, CW, CH);
    c.strokeStyle = "rgba(28, 23, 32, 0.6)";
    c.lineWidth = 1;
    c.strokeRect(5, 4, CW - 10, CH - 8);
    c.save();
    c.beginPath();
    c.rect(5, 60, 90, 122);
    c.clip();
    c.translate(-3, name ? 68 : 78);
    c.scale(1.06, 1.06);
    drawRobe(c, LOOKS[suit]);
    c.restore();
    drawHead(50, name ? 100 : 114, name ? 31 : 30);
    if (name) {
      ink(c, "M5 152 L95 152 L95 182 L5 182Z", WHITE, 1.8);
      c.fillStyle = INK;
      c.font = "bold 23px Georgia, 'Times New Roman', serif";
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(name, 50, 175, 84);
    }
    c.font = `bold ${name ? 44 : 50}px Georgia, 'Times New Roman', serif`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = SUIT_COLORS[suit];
    c.fillText(label, name ? 30 : 26, 50, 46);
    drawSuit(c, suit, name ? 74 : 72, name ? 35 : 31, [42, 47, 52, 52][suit]);
  }

  // Corona dei re, appoggiata su (x, y) e larga w
  function drawCrown(c, x, y, w) {
    at(c, x, y, w / 40, 0, () => {
      c.translate(0, 9);
      ink(c, CROWN, GOLD, 2);
      [[-20, -31], [0, -36], [20, -31]].forEach(([px, py]) => dot(c, px, py, 3, RED, 1.6));
    });
  }

  // Cartiglio con una scritta, centrato in (x, y)
  function drawScroll(c, x, y, w, h, str, size) {
    const l = -w / 2;
    const r = w / 2;
    const b = h / 2;
    c.save();
    c.translate(x, y);
    [[l, -1], [r, 1]].forEach(([e, s]) => ink(c, `M${e - s * 8} ${-b + 6} L${e + s * 13} ${-b + 6} L${e + s * 6} 6 L${e + s * 13} ${b + 6} L${e - s * 8} ${b + 6}Z`, "#d9a441", 1.2));
    ink(c, `M${l} ${-b} C${l / 2} ${-b + 3} ${r / 2} ${-b - 3} ${r} ${-b} L${r} ${b} C${r / 2} ${b - 3} ${l / 2} ${b + 3} ${l} ${b}Z`, WHITE, 1.3);
    c.fillStyle = INK;
    c.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillText(str, 0, size * 0.34, w - 12);
    c.restore();
  }

  // Dorso: rombi blu con i fiorellini d'oro e un denaro al centro
  function paintBack(c) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, CW, CH);
    ink(c, "M6 6 L94 6 L94 180 L6 180Z", DARK_BLUE, 2);
    inside(c, "M6 6 L94 6 L94 180 L6 180Z", () => {
      for (let row = -1; row < 12; row++) {
        for (let col = -1; col < 7; col++) {
          const x = 6 + col * 17.6 + (row % 2 ? 8.8 : 0);
          const y = 6 + row * 17.4;
          ink(c, `M${x} ${y - 14} L${x + 7} ${y} L${x} ${y + 14} L${x - 7} ${y}Z`, BLUE, 0);
          dot(c, x, y, 2.2, GOLD);
        }
      }
    });
    c.strokeStyle = GOLD;
    c.lineWidth = 2;
    c.strokeRect(10.5, 10.5, 79, 165);
    dot(c, 50, 93, 31, PAPER, 2);
    dot(c, 50, 93, 28, RED, 1.4);
    at(c, 50, 93, 0.48, 0, () => coin(c));
  }

  window.BISCA_CARTE = { CW, CH, INK, PAPER, LABELS, SUIT_COLORS, paintCard, paintSmall, paintBack, paintFriend, drawSuit, drawCrown, drawScroll };
})();
