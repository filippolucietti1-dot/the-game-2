// ==========================================
// EXTRA/BISCA_CARTE.JS - Le 40 carte trevigiane, disegnate come una stampa: bordi neri,
// pochi colori pieni, ombre a tratteggio. Ogni carta è disegnata su un foglio di 100x186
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
  const DARK_GOLD = "#b87a14";
  const LIGHT_GOLD = "#ffe08a";
  const GREEN = "#2f8049";
  const DARK_GREEN = "#1a5230";
  const LIGHT_GREEN = "#7cc48a";
  const WHITE = "#fffaf0";
  const STEEL = "#a9c4dd";
  const DARK_STEEL = "#6d8fb3";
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

  // Tratteggio da incisione dentro la forma d
  function hatch(c, d, color, step, slant, box, width = 0.8) {
    inside(c, d, () => {
      c.strokeStyle = color;
      c.lineWidth = width;
      const [x0, y0, x1, y1] = box;
      for (let x = x0 - Math.abs(slant); x < x1 + Math.abs(slant); x += step) {
        c.beginPath();
        c.moveTo(x, y0);
        c.lineTo(x + slant, y1);
        c.stroke();
      }
    });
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
  const PETAL = "M0 -9 C-9 -16 -10 -26 0 -34 C10 -26 9 -16 0 -9Z";
  const LEAFLET = "M0 -20 C-4 -26 -4 -31 0 -37 C4 -31 4 -26 0 -20Z";

  function coin(c) {
    dot(c, 0, 0, 49, GOLD, 4);
    // Bordo zigrinato
    c.strokeStyle = DARK_GOLD;
    c.lineWidth = 2.6;
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      c.beginPath();
      c.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
      c.lineTo(Math.cos(a) * 47, Math.sin(a) * 47);
      c.stroke();
    }
    dot(c, 0, 0, 40, RED, 3);
    // Rosone: otto petali d'oro e otto foglie chiare in mezzo
    for (let i = 0; i < 8; i++) {
      at(c, 0, 0, 1, (i * Math.PI) / 4 + Math.PI / 8, () => ink(c, LEAFLET, WHITE, 1.8));
    }
    for (let i = 0; i < 8; i++) {
      at(c, 0, 0, 1, (i * Math.PI) / 4, () => {
        ink(c, PETAL, GOLD, 2.2);
        line(c, "M0 -13 L0 -27", DARK_GOLD, 1.8);
      });
    }
    dot(c, 0, 0, 11, BLUE, 2.6);
    dot(c, 0, 0, 5, LIGHT_GOLD, 1.8);
    // Luce in alto a sinistra
    c.strokeStyle = "rgba(255, 250, 225, 0.85)";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 44.5, Math.PI * 1.06, Math.PI * 1.42);
    c.stroke();
  }

  const BOWL = "M-35 -36 C-35 -8 -25 10 -7 14 L7 14 C25 10 35 -8 35 -36Z";
  function cup(c) {
    ink(c, "M-6 13 L6 13 L4.5 24 L-4.5 24Z", DARK_GOLD, 2.6);
    ink(c, "M-5 27 L5 27 L7 37 L-7 37Z", GOLD, 2.6);
    ink(c, "M-7 34 C-14 38 -25 39 -28 47 L28 47 C25 39 14 38 7 34Z", GOLD, 2.8);
    inside(c, "M-7 34 C-14 38 -25 39 -28 47 L28 47 C25 39 14 38 7 34Z", () => {
      c.fillStyle = DARK_GOLD;
      c.fill(path("M6 33 C14 40 18 42 19 48 L30 48 L28 38Z"));
    });
    ink(c, "M-30 46 L30 46 L30 50 L-30 50Z", RED, 2.4);
    oval(c, 0, 25, 11, 5, BLUE, 2.6);
    oval(c, -3, 23.6, 3.4, 1.4, "#8fb4e6");
    ink(c, BOWL, RED, 3);
    inside(c, BOWL, () => {
      c.fillStyle = DARK_RED;
      c.fill(path("M12 -40 C16 -14 10 6 0 16 L40 16 L40 -40Z"));
      // Baccellatura d'oro in basso
      [-26, -13, 0, 13, 26].forEach((x, i) => {
        at(c, x * 0.8, 6, 1, x * -0.012, () => ink(c, "M-7 14 C-9 -2 -6 -9 0 -13 C6 -9 9 -2 7 14Z", i > 2 ? DARK_GOLD : GOLD, 2));
      });
      ink(c, "M-37 -31 C-20 -22 20 -22 37 -31 L36 -20 C20 -11 -20 -11 -36 -20Z", GOLD, 2);
      [[-24, -20.5], [-8, -17.6], [8, -17.6], [24, -20.5]].forEach(([x, y], i) => dot(c, x, y, 3, i % 2 ? GREEN : BLUE, 1.4));
    });
    line(c, "M-29 -14 C-28 -4 -24 3 -19 7", "rgba(255, 235, 220, 0.75)", 3);
    ink(c, BOWL, null, 3);
    oval(c, 0, -37, 36, 8.5, GOLD, 3);
    oval(c, 0, -37, 29, 5.4, "#5c0f1c", 1.6);
    oval(c, -7, -36, 14, 2.2, "#a32a3c");
  }

  const GUARD = "M-25 11 C-29 9 -30 16 -24 19 C-16 24 -8 21 0 21 C8 21 16 24 24 19 C30 16 29 9 25 11 C18 16 10 15 0 15 C-10 15 -18 16 -25 11Z";
  function hilt(c) {
    ink(c, "M-4.4 20 L4.4 20 L3.6 39 L-3.6 39Z", RED, 2.4);
    line(c, "M-4 26 L4 23.5 M-4 31 L4 28.5 M-3.6 36 L3.8 33.5", GOLD, 1.7);
    ink(c, GUARD, GOLD, 2.4);
    dot(c, 0, 18, 3.4, BLUE, 1.6);
    dot(c, 0, 44, 6, GOLD, 2.4);
    dot(c, -1.6, 42.4, 1.8, LIGHT_GOLD);
  }

  function sword(c) {
    ink(c, "M0 -50 L7 -39 L5.4 16 L-5.4 16 L-7 -39Z", STEEL, 2.6);
    c.fillStyle = DARK_STEEL;
    c.fill(path("M0 -47 L5.6 -38.6 L4.2 15 L0 15Z"));
    line(c, "M-2.8 -36 L-2.4 12", WHITE, 1.6);
    hilt(c);
  }

  const CAP = "M-6 -31 C-7 -38 -13 -41 -13 -47 C-8 -51 8 -51 13 -47 C13 -41 7 -38 6 -31Z";
  // half = metà lunghezza dell'asta, per allungarla senza deformare i pomoli
  function baton(c, half = 50) {
    const h = half - 18;
    const shaft = `M-6 ${-h} L6 ${-h} L6 ${h} L-6 ${h}Z`;
    ink(c, shaft, GREEN, 2.6);
    c.fillStyle = DARK_GREEN;
    c.fillRect(2, -h, 2.8, h * 2);
    c.fillStyle = LIGHT_GREEN;
    c.fillRect(-4, -h, 2, h * 2);
    [0, Math.PI].forEach((turn) => at(c, 0, 0, 1, turn, () => at(c, 0, -(half - 50), 1, 0, () => {
      ink(c, CAP, GOLD, 2.6);
      line(c, "M-7.6 -45 C-6 -42 -3 -40 -2.4 -35", LIGHT_GOLD, 2);
      ink(c, "M-8 -32 L8 -32 L8 -27 L-8 -27Z", RED, 2);
    })));
    ink(c, "M-8.4 -6 L8.4 -6 L8.4 6 L-8.4 6Z", GOLD, 2.4);
    dot(c, 0, 0, 3.6, RED, 1.6);
  }

  const EMBLEMS = [coin, cup, sword, baton];

  // s = altezza, (x, y) = centro
  function drawSuit(c, suit, x, y, s, angle = suit === 3 ? 0.42 : suit === 2 ? 0.3 : 0) {
    at(c, x, y, s / 100, angle, () => EMBLEMS[suit](c));
  }

  // ----------------------------------------
  // 3. CARTE DA 2 A 7
  // ----------------------------------------
  // Tralcio con foglie e un fiore, riempie i vuoti come nelle carte vere
  function sprig(c, x, y, s, angle = 0) {
    at(c, x, y, s, angle, () => {
      line(c, "M-34 3 C-22 -10 -12 9 0 0 C12 -9 22 10 34 -3", INK, 3.4);
      line(c, "M-34 3 C-22 -10 -12 9 0 0 C12 -9 22 10 34 -3", GREEN, 1.8);
      [[-25, -3, -0.7], [-15, 2, 2.4], [15, -2, -0.7], [25, 3, 2.4]].forEach(([lx, ly, a]) => {
        at(c, lx, ly, 1, a, () => ink(c, "M0 0 C1 -6 6 -9 11 -8 C11 -3 7 1 0 0Z", GREEN, 1.2));
      });
      for (let i = 0; i < 5; i++) at(c, 0, 0, 1, (i * Math.PI * 2) / 5, () => ink(c, "M0 -2 C-5 -5 -4 -10 0 -10 C4 -10 5 -5 0 -2Z", RED, 1.1));
      dot(c, 0, 0, 2.6, GOLD, 1);
      dot(c, -35, 3, 2.4, GOLD, 1);
      dot(c, 35, -3, 2.4, GOLD, 1);
    });
  }

  const SPOTS = {
    2: [[50, 50], [50, 136]],
    3: [[50, 37], [50, 93], [50, 149]],
    4: [[28, 52], [72, 52], [28, 134], [72, 134]],
    5: [[28, 47], [72, 47], [50, 93], [28, 139], [72, 139]],
    6: [[28, 43], [72, 43], [28, 93], [72, 93], [28, 143], [72, 143]],
    7: [[26, 42], [74, 42], [50, 68], [26, 95], [74, 95], [26, 146], [74, 146]]
  };
  const COIN_SIZE = { 2: 52, 3: 47, 4: 41, 5: 39, 6: 38, 7: 34 };
  const CUP_SIZE = { 2: 62, 3: 50, 4: 52, 5: 45, 6: 44, 7: 34 };

  // Lama curva che si assottiglia verso la punta. bow = quanto sporge di lato, side = -1 o 1
  function curvedSword(c, bow, side, top, bottom, cross) {
    const p = [[50 - side * cross, top], [50 + side * bow * 1.36, top + (bottom - top) * 0.26],
      [50 + side * bow * 1.36, top + (bottom - top) * 0.74], [50 - side * cross, bottom]];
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
    ribbon(side > 0 ? 0.1 : -0.75, side > 0 ? 0.75 : -0.1);
    c.fillStyle = BLUE;
    c.fill();
    const g = point(END);
    at(c, g.x, g.y, 0.56, g.a - Math.PI / 2, () => {
      c.translate(0, -17);
      hilt(c);
    });
  }

  function drawSwords(c, n) {
    const pairs = Math.floor(n / 2);
    const sets = { 1: [[31, 16, 171, 14]], 2: [[34, 13, 173, 15], [17, 28, 158, 9]], 3: [[36, 12, 174, 16], [23, 24, 162, 12], [9, 36, 150, 7]] }[pairs];
    const all = (side) => sets.slice().reverse().forEach(([bow, top, bottom, cross]) => curvedSword(c, bow, side, top, bottom, cross));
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
    else if (n === 2) {
      sprig(c, 50, 93, 0.72, Math.PI / 2);
    } else if (n === 4) {
      for (let i = 0; i < 6; i++) at(c, 50, 93, 0.42, (i * Math.PI) / 3, () => ink(c, PETAL, i % 2 ? GOLD : RED, 3));
      dot(c, 50, 93, 4, BLUE, 1.4);
    }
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
    // Intreccio: in basso le aste di sotto passano sopra
    c.save();
    c.beginPath();
    c.rect(0, 97, CW, CH);
    c.clip();
    for (let i = 0; i < k; i++) staff(-1, i);
    c.restore();
    if (n % 2) at(c, 50, 93, size + 0.05, 0, () => baton(c, 78 / (size + 0.05)));
    if (k === 1) {
      sprig(c, 18, 93, 0.5, Math.PI / 2);
      sprig(c, 82, 93, 0.5, Math.PI / 2);
    }
  }

  function drawPips(c, suit, n) {
    if (suit === 2) return drawSwords(c, n);
    if (suit === 3) return drawBatons(c, n);
    if (n === 2 || n === 4) sprig(c, 50, 93, n === 2 ? 1.05 : 1.15);
    if (n === 6) [68, 118].forEach((y) => dot(c, 50, y, 3, suit ? GOLD : BLUE, 1.2));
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

  // Ramo d'alloro, da specchiare
  function laurel(c, x, y, s, side) {
    at(c, x, y, [s * side, s], 0, () => {
      line(c, "M0 40 C24 34 40 8 30 -34", INK, 3.4);
      line(c, "M0 40 C24 34 40 8 30 -34", GREEN, 1.8);
      [[8, 38, 1.9], [18, 31, 1.5], [26, 20, 1.2], [31, 7, 0.9], [33.5, -8, 0.6], [32.5, -22, 0.3]].forEach(([lx, ly, a], i) => {
        at(c, lx, ly, 1, a, () => ink(c, "M0 0 C-7 -3 -8 -11 -3 -16 C2 -12 4 -5 0 0Z", i % 2 ? GREEN : LIGHT_GREEN, 1.3));
        at(c, lx, ly, 1, a - 1.7, () => ink(c, "M0 0 C-5 -3 -6 -9 -2 -13 C2 -9 3 -4 0 0Z", GREEN, 1.3));
      });
    });
  }

  function drawAce(c, suit) {
    if (suit === 0) {
      laurel(c, 50, 84, 1.12, 1);
      laurel(c, 50, 84, 1.12, -1);
      at(c, 50, 74, 0.66, 0, () => coin(c));
      ink(c, "M44 130 L50 122 L56 130 L50 138Z", RED, 1.5);
    } else if (suit === 1) {
      at(c, 50, 74, 0.98, 0, () => cup(c));
      sprig(c, 50, 131, 0.8);
    } else if (suit === 2) {
      laurel(c, 50, 82, 0.98, 1);
      laurel(c, 50, 82, 0.98, -1);
      at(c, 50, 76, 1.24, 0, () => sword(c));
      // Corona infilata nella spada
      at(c, 50, 58, 1, 0, () => crown(c, RED));
    } else {
      // Bastone nodoso con le foglie
      [[34, 58, -2.4], [67, 72, 0.5], [35, 96, -2.2], [65, 108, 0.6], [62, 42, 0.2], [38, 32, -2.6]].forEach(([x, y, a], i) => {
        at(c, x, y, 1.25, a, () => {
          ink(c, "M-6 0 C0 -9 10 -10 17 -4 C12 5 3 6 -6 0Z", i % 2 ? LIGHT_GREEN : GREEN, 1.3);
          line(c, "M-4 0 C3 -2 8 -3 14 -4", INK, 0.8);
        });
      });
      const club = "M38 22 C42 12 58 12 62 22 C66 32 61 42 62 52 C64 66 58 80 57 94 C56 108 57 118 56 130 C54 135 46 135 44 130 C43 118 44 108 43 94 C42 80 36 66 38 52 C39 42 34 32 38 22Z";
      ink(c, club, "#a8713a", 2);
      inside(c, club, () => {
        c.fillStyle = "#7a4a22";
        c.fill(path("M56 8 C62 40 52 80 52 136 L70 136 L70 8Z"));
        line(c, "M43 24 C45 50 46 80 48 122 M50 20 C51 44 50 60 51 84", "#5c3517", 1);
        line(c, "M42 26 C42 40 43 52 44 60", "#e3b27a", 1.8);
      });
      [[45, 40], [56, 58], [46, 78], [54, 100]].forEach(([x, y]) => {
        oval(c, x, y, 4, 3, "#5c3517", 1.2);
        oval(c, x - 0.6, y - 0.4, 1.8, 1.2, "#c98f52");
      });
      ink(c, "M42 112 L58 112 L58 119 L42 119Z", RED, 1.5);
      line(c, "M43 115.5 L57 115.5", GOLD, 1.6);
    }
    const words = MOTTOS[suit];
    scroll(c, words.length === 3 ? 143 : 148, words);
  }

  // ----------------------------------------
  // 5. FIGURE (mezza figura di 100x93, ripetuta capovolta)
  // ----------------------------------------
  const FACE = "M-12 -11 C-13.5 2 -11.5 10 -6.5 15 C-3 18.4 3 18.4 6.5 15 C11.5 10 13.5 2 12 -11 C9 -19 -9 -19 -12 -11Z";

  // Viso visto di fronte, la luce arriva da sinistra
  function face(c, look) {
    ink(c, "M-7 10 L7 10 L9 27 L-9 27Z", "#e3b183", 1.6);
    ink(c, FACE, SKIN, 1.8);
    inside(c, FACE, () => {
      c.fillStyle = "rgba(196, 116, 72, 0.38)";
      c.fill(path("M6 -20 C11 -6 9 8 0 19 L16 19 L16 -20Z"));
      oval(c, -7.4, 5, 3.2, 2.4, "rgba(214, 84, 66, 0.4)");
      oval(c, 7.4, 5, 3.2, 2.4, "rgba(200, 74, 58, 0.45)");
    });
    [-1, 1].forEach((side) => at(c, 0, 0, [side, 1], 0, () => {
      ink(c, "M-9.4 -1.4 C-7.8 -4 -4.4 -4 -2.8 -1.2 C-4.4 0.4 -7.8 0.4 -9.4 -1.4Z", WHITE, 0.9);
      line(c, "M-9.8 -1.8 C-7.8 -4.6 -4.4 -4.6 -2.6 -1.6", INK, 1.3);
      line(c, "M-10.4 -6.4 C-8.2 -8.8 -4.6 -8.6 -2.8 -6.8", look.brow || look.hair, 2);
    }));
    [-5.6, 6.4].forEach((x) => {
      dot(c, x, -1.8, 1.7, look.eye || "#3d2a1c");
      dot(c, x - 0.6, -2.4, 0.6, WHITE);
    });
    line(c, "M1 -4 C1.4 0 3 3 2.2 4.8 C1 6 -1 5.8 -2 4.8", "#8a4a2a", 1.3);
    if (!look.beard) {
      ink(c, "M-4 9.6 C-2 8.4 -0.8 8.8 0 9.2 C0.8 8.8 2 8.4 4 9.6 C2 12 -2 12 -4 9.6Z", RED, 0.8);
    }
  }

  // Baffi e barba, tre tagli diversi
  function beard(c, look) {
    const cuts = {
      round: "M-12.4 0 C-15 14 -10 27 0 29 C10 27 15 14 12.4 0 C10 5 7 7 0 6.6 C-7 7 -10 5 -12.4 0Z",
      long: "M-12.4 0 C-15 14 -9 26 -5 33 C-3 37 3 37 5 33 C9 26 15 14 12.4 0 C10 5 7 7 0 6.6 C-7 7 -10 5 -12.4 0Z",
      fork: "M-12.4 0 C-16 14 -13 27 -7 35 C-4 31 -1 27 0 23 C1 27 4 31 7 35 C13 27 16 14 12.4 0 C10 5 7 7 0 6.6 C-7 7 -10 5 -12.4 0Z"
    };
    const d = cuts[look.beard];
    ink(c, d, look.hair, 1.7);
    inside(c, d, () => {
      line(c, "M-9 8 C-9 16 -6 24 -3 31 M-5 13 C-4 20 -2 26 0 32 M5 13 C4 20 3 26 1 32 M9 8 C9 16 7 24 4 31 M0 14 L0 26", look.dark, 1.2);
      line(c, "M-11 6 C-11 14 -8 22 -5 28", look.light, 1.1);
    });
    ink(c, "M-3.6 10.6 C-1.6 9.8 1.6 9.8 3.6 10.6 C1.8 13 -1.8 13 -3.6 10.6Z", RED, 0.8);
    ink(c, "M0 6.4 C-4 4.6 -9 7 -11.4 11.6 C-7 12 -2.4 11 0 8.8 C2.4 11 7 12 11.4 11.6 C9 7 4 4.6 0 6.4Z", look.hair, 1.2);
  }

  // Capelli ai lati del viso: ricci corti oppure caschetto lungo
  function hairSides(c, look, long) {
    [-1, 1].forEach((side) => at(c, 0, 0, [side, 1], 0, () => {
      const d = long
        ? "M-10 -14 C-19 -8 -20 6 -17 16 C-16 21 -8 21 -7.6 15 C-11 8 -11.4 -2 -10 -14Z"
        : "M-10 -13 C-17 -12 -19 -5 -16.4 -1 C-20 3 -18 9 -14.6 9.4 C-15 13 -11 14 -10 10 C-11.6 4 -11.6 -4 -10 -13Z";
      ink(c, d, look.hair, 1.6);
      line(c, long ? "M-13 -8 C-16 0 -16 8 -13.4 17" : "M-13 -9 C-15 -5 -14 -2 -13 1 M-15 4 C-15 6 -13 7 -12 6", look.dark, 1.1);
      if (long) line(c, "M-11.4 -6 C-13.4 2 -13 9 -10.8 15", look.light, 1);
    }));
  }

  const CROWN = "M-15 6 L-19 -11 L-10.4 -3 L-8 -17 L0 -5 L8 -17 L10.4 -3 L19 -11 L15 6 C7 9.6 -7 9.6 -15 6Z";
  function crown(c, velvet) {
    ink(c, "M-13 2 C-13 -12 13 -12 13 2Z", velvet, 1.5);
    ink(c, CROWN, GOLD, 1.8);
    inside(c, CROWN, () => {
      c.fillStyle = DARK_GOLD;
      c.fill(path("M8 -20 L10 12 L22 12 L22 -20Z M-8 -17 L-4 -9 L-7 4 L-10 -2Z"));
    });
    ink(c, "M-15.4 4 C-7 8 7 8 15.4 4 L15.4 10 C7 14 -7 14 -15.4 10Z", GOLD, 1.7);
    [[-10, 8.6, BLUE], [0, 10, RED], [10, 8.6, BLUE]].forEach(([x, y, f]) => dot(c, x, y, 2, f, 0.9));
    [[-19, -12], [-8, -18.4], [8, -18.4], [19, -12]].forEach(([x, y]) => dot(c, x, y, 2.4, RED, 1.2));
  }

  function plume(c, color, dark) {
    const d = "M0 0 C2 -16 14 -26 27 -22 C36 -19 36 -8 28 -6 C31 -11 28 -15 22 -14 C13 -13 6 -7 0 0Z";
    ink(c, d, color, 1.6);
    line(c, "M2 -4 C8 -14 16 -19 27 -18 M10 -12 L11 -17 M15 -15 L17 -20.6 M20 -16.6 L23 -21.6 M12 -9 L16 -12", dark, 1);
  }

  const LOOKS = [
    // denari
    { main: RED, dark: DARK_RED, trim: GOLD, second: BLUE, second2: DARK_BLUE, velvet: BLUE, coat: ["#f4efe4", "#c9bda8", "#8a7a66"],
      king: { hair: "#7a4320", dark: "#4a2410", light: "#b57440", beard: "round" }, page: { hair: "#d79a3a", dark: "#97601a", light: "#f6cf7c", eye: "#2c5b8f" } },
    // coppe
    { main: BLUE, dark: DARK_BLUE, trim: GOLD, second: RED, second2: DARK_RED, velvet: RED, coat: ["#a4693a", "#74431f", "#3c2414"],
      king: { hair: "#e9e2d2", dark: "#a39a88", light: "#ffffff", beard: "long", brow: "#a39a88" }, page: { hair: "#5b3218", dark: "#341a0a", light: "#935a30" } },
    // spade
    { main: GREEN, dark: DARK_GREEN, trim: GOLD, second: RED, second2: DARK_RED, velvet: RED, coat: ["#575163", "#38334a", "#1d1a28"],
      king: { hair: "#2e2633", dark: "#120d17", light: "#655a70", beard: "fork" }, page: { hair: "#a8421c", dark: "#6b250c", light: "#dd7a44", eye: "#2f6b3c" } },
    // bastoni
    { main: "#d99a22", dark: "#a26a0e", trim: RED, second: GREEN, second2: DARK_GREEN, velvet: GREEN, coat: ["#d8ac72", "#a87a42", "#f7ead0"],
      king: { hair: "#b5531f", dark: "#74300d", light: "#e39058", beard: "round" }, page: { hair: "#2e2633", dark: "#120d17", light: "#655a70" } }
  ];

  // Mano chiusa che regge il seme, poi il seme stesso
  function holding(c, suit, x, y) {
    if (suit === 0) at(c, x, y - 17, 0.36, 0, () => coin(c));
    if (suit === 1) at(c, x, y - 19, 0.42, 0, () => cup(c));
    if (suit === 2) at(c, x, y - 26, 0.76, 0.06, () => sword(c));
    if (suit === 3) at(c, x + 1, y - 18, 0.6, 0.1, () => baton(c, 72));
    const fist = "M-8 -2 C-8 -6 -4 -7 0 -6.6 C5 -7 8 -4 7.6 1 C7.4 6 4 8 -1 8 C-6 8 -8 4 -8 -2Z";
    at(c, x, y, 1, 0, () => {
      ink(c, fist, SKIN, 1.6);
      line(c, "M-7 -1.6 C-3 -3 2 -3 5 -2 M-7 1.8 C-3 0.8 2 0.8 5.4 1.6 M-5.6 5 C-2 4.2 1 4.2 4.4 4.8", "#a3633a", 1);
    });
  }

  function drawKing(c, suit, k) {
    const mantle = "M43 56 C30 60 14 65 8 78 C5 85 5 92 5 100 L92 100 C93 88 90 76 80 70 C68 63 54 60 43 56Z";
    ink(c, mantle, k.main, 1.9);
    hatch(c, mantle, k.dark, 3.4, -7, [4, 60, 30, 100]);
    inside(c, mantle, () => {
      c.fillStyle = k.dark;
      c.fill(path("M66 62 C74 74 72 88 68 100 L96 100 L96 60Z"));
      line(c, "M20 70 C16 80 15 90 15 100 M27 72 C24 82 24 92 24 100", k.dark, 1.5);
    });
    // Veste davanti, con i bottoni e la catena
    const front = "M31 72 L55 72 L60 100 L27 100Z";
    ink(c, front, k.second, 1.7);
    hatch(c, front, k.second2, 4, 0, [26, 70, 62, 100], 1);
    ink(c, "M39.6 74 L46.4 74 L48 100 L38 100Z", k.trim, 1.3);
    [84, 91].forEach((y) => dot(c, 43, y, 1.7, WHITE, 0.9));
    // Collo d'ermellino
    ink(c, "M20 65 C26 57 36 56 43 63 C50 56 60 57 67 65 C70 72 65 79 58 77 C52 74 47 77 43 82 C39 77 34 74 28 77 C21 79 17 72 20 65Z", WHITE, 1.8);
    [[25, 68], [31, 65], [33, 72], [54, 65], [61, 68], [53, 72], [43, 74]].forEach(([x, y]) => ink(c, `M${x} ${y - 2} C${x - 1.6} ${y + 1} ${x - 1} ${y + 3} ${x} ${y + 3.6} C${x + 1} ${y + 3} ${x + 1.6} ${y + 1} ${x} ${y - 2}Z`, INK, 0));
    // Testa
    at(c, 43, 46, 1.02, 0, () => {
      hairSides(c, k.king, false);
      face(c, k.king);
      beard(c, k.king);
      at(c, 0, -19, 0.98, 0, () => crown(c, k.velvet));
    });
    // Braccio e seme
    const sleeve = "M60 92 C62 82 70 77 77 79 C86 80 90 88 86 95 C80 102 66 102 60 92Z";
    ink(c, sleeve, k.second, 1.7);
    hatch(c, sleeve, k.second2, 3.6, 3, [58, 76, 92, 102], 1);
    ink(c, "M71 76 C76 73 84 74 87 78 L85 84 C80 80 75 80 71 82Z", k.trim, 1.5);
    holding(c, suit, 79, 71);
  }

  function drawPage(c, suit, k) {
    // Maniche a sbuffo con i tagli colorati
    const left = "M28 62 C14 60 5 70 6 82 C7 92 12 98 18 100 L32 100 C34 88 33 72 28 62Z";
    ink(c, left, k.main, 1.8);
    inside(c, left, () => {
      [[13, 80, -0.25], [20, 78, -0.12], [27, 80, 0]].forEach(([x, y, a]) => at(c, x, y, 1, a, () => ink(c, "M0 -14 C-3 -6 -3 8 0 18 C3 8 3 -6 0 -14Z", k.second, 1.1)));
    });
    const torso = "M27 62 C36 58 50 58 59 62 C63 74 62 88 60 100 L27 100 C24 88 24 74 27 62Z";
    ink(c, torso, k.second, 1.8);
    hatch(c, torso, k.second2, 4, 0, [24, 58, 64, 100], 1);
    ink(c, "M37 62 L49 62 L48 100 L38 100Z", WHITE, 1.4);
    line(c, "M39 70 L47 75 M47 70 L39 75 M39 78 L47 83 M47 78 L39 83 M39 86 L47 91 M47 86 L39 91", k.main, 1.4);
    // Tracolla
    ink(c, "M26 66 L32 62 L61 90 L60 97Z", k.trim, 1.4);
    // Gorgiera a pieghe
    ink(c, "M25 63 C24 58 28 56 31 58 C32 54 37 54 39 57 C41 54 46 54 48 57 C50 54 55 55 55 58 C59 57 62 60 60 64 C59 68 55 68 53 66 C51 70 46 70 44 67 C42 70 37 70 35 67 C32 70 27 68 25 63Z", WHITE, 1.6);
    line(c, "M31 59 L33 65 M39 58 L39.6 65 M48 58 L47.4 65 M55 59 L53 65", "#8d8474", 1);
    // Testa con il berretto e la piuma
    at(c, 43, 44, 1.03, 0, () => {
      hairSides(c, k.page, true);
      face(c, k.page);
      ink(c, "M-12 -10 C-9 -14 -4 -12 -1 -14 C4 -11 9 -13 12 -9 C13 -18 -13 -19 -12 -10Z", k.page.hair, 1.3);
      at(c, 6, -21, 1.05, 0.62, () => plume(c, WHITE, "#8d8474"));
      const hat = "M-17 -12 C-22 -24 -10 -33 3 -31 C16 -30 21 -20 16 -11 C6 -15 -7 -16 -17 -12Z";
      ink(c, hat, k.main, 1.8);
      hatch(c, hat, k.dark, 3.4, 6, [2, -34, 20, -8], 1.1);
      ink(c, "M-18 -13 C-7 -17.4 7 -17 17 -12 L17.4 -7.6 C7 -12.4 -7 -12.6 -17.6 -8.6Z", k.trim, 1.5);
      dot(c, 10, -15, 2.8, k.second, 1.3);
    });
    const right = "M58 63 C70 61 80 68 84 78 C86 86 82 94 74 95 C64 95 58 84 58 63Z";
    ink(c, right, k.main, 1.8);
    inside(c, right, () => {
      [[66, 77, -0.2], [74, 79, -0.4]].forEach(([x, y, a]) => at(c, x, y, 1, a, () => ink(c, "M0 -13 C-3 -5 -3 7 0 15 C3 7 3 -5 0 -13Z", k.second, 1.1)));
    });
    ink(c, "M72 77 C76 73 85 74 88 78 L86 84 C81 80 76 80 72 83Z", WHITE, 1.4);
    holding(c, suit, 80, 71);
  }

  const HORSE = "M37 39 L41 48 C51 53 58 68 61 100 L23 100 C27 92 28 87 26 82 C22 86 18 89 13 89 C7 89 4 85 5 79 C7 70 13 62 17 54 C19 49 23 46 28 45 L30 36 C33 38 34 41 35 44Z";
  function drawKnight(c, suit, k) {
    const [coat, shadow, mane] = k.coat;
    // Cavaliere dietro
    const body = "M45 58 C54 52 68 52 77 60 C86 68 88 84 88 100 L44 100Z";
    ink(c, body, k.main, 1.8);
    hatch(c, body, k.dark, 3.6, -5, [66, 52, 92, 100], 1);
    line(c, "M62 62 L62 100", k.trim, 3);
    line(c, "M60 62 L60 100 M64 62 L64 100", INK, 0.9);
    ink(c, "M46 60 C50 54 56 54 59 58 C62 54 70 54 74 60 C74 65 68 66 65 63 C62 67 57 67 55 63 C52 66 47 65 46 60Z", WHITE, 1.5);
    at(c, 60, 43, 0.95, 0.03, () => {
      hairSides(c, k.page, false);
      face(c, k.page);
      ink(c, "M-3 6.6 C-6 5.6 -9 7 -10 9.4 C-6 9.8 -2 9 0 7.6 C2 9 6 9.8 10 9.4 C9 7 6 5.6 3 6.6 C1.6 7 -1.6 7 -3 6.6Z", k.page.hair, 0.9);
      at(c, -5, -26, [-1.05, 1.05], -0.62, () => plume(c, k.second, k.second2));
      // Elmo d'oro con la visiera alzata
      const helm = "M-14.6 -8 C-18 -28 -7 -34 0 -34 C7 -34 18 -28 14.6 -8 C6 -12.6 -6 -12.6 -14.6 -8Z";
      ink(c, helm, STEEL, 1.8);
      inside(c, helm, () => {
        c.fillStyle = DARK_STEEL;
        c.fill(path("M4 -36 C9 -26 9 -16 7 -6 L20 -6 L20 -36Z"));
        line(c, "M-9 -27 C-12 -21 -12 -17 -11.6 -13", WHITE, 1.8);
      });
      ink(c, "M-2.4 -34 L2.4 -34 L2 -12 L-2 -12Z", GOLD, 1.3);
      ink(c, "M-16.4 -9.4 C-6 -14.6 6 -14.6 16.4 -9.4 L16 -5 C6 -10 -6 -10 -16 -5Z", GOLD, 1.5);
    });
    // Cavallo davanti
    ink(c, "M38 44 C52 46 64 62 68 100 L56 100 C54 76 48 60 39 53Z", mane, 1.7);
    line(c, "M45 50 C54 58 60 74 62 98 M42 51 C50 60 55 76 57 98", shadow === mane ? coat : shadow, 1.2);
    ink(c, HORSE, coat, 2);
    inside(c, HORSE, () => {
      c.fillStyle = shadow;
      c.fill(path("M34 60 C39 72 37 84 27 88 L23 102 L38 102 C46 86 44 66 38 54Z"));
      c.fill(path("M4 82 C10 86 18 84 25 80 L24 92 L4 92Z"));
    });
    line(c, "M31 58 C37 66 36 78 27 82", INK, 1.2);
    ink(c, HORSE, null, 2);
    ink(c, "M31 41 C24 45 22 51 22 58 C27 54 31 51 34 46Z", mane, 1.4);
    // Occhio, narice, bocca
    ink(c, "M18.6 61 C20.6 57.4 25.4 57.6 27 60.6 C25 63.4 21 63.8 18.6 61Z", WHITE, 1.2);
    dot(c, 22.4, 60.4, 1.9, INK);
    oval(c, 9.4, 79.6, 1.7, 2.2, INK);
    line(c, "M8 85.6 C12 85 15 83.4 17.4 81", INK, 1.4);
    // Briglie
    const strap = (d) => {
      line(c, d, INK, 4);
      line(c, d, k.second, 2.2);
    };
    strap("M11.6 68 C15 72 19 74.6 23.4 75.4");
    strap("M23.4 75.4 C28 67 30 58 31 49");
    strap("M23.4 75.4 C36 84 50 84 62 78");
    dot(c, 23.4, 75.4, 3, GOLD, 1.3);
    dot(c, 30.8, 51, 2.4, GOLD, 1.2);
    at(c, 62, 78, 0.8, 0, () => ink(c, "M-7 -3 C-3 -7 5 -6 7 -1 C7 5 2 7 -3 6 C-7 4 -8 0 -7 -3Z", SKIN, 1.7));
    const arm = "M74 62 C84 64 91 74 90 84 C88 91 78 92 74 86 C72 78 72 70 74 62Z";
    ink(c, arm, k.main, 1.7);
    ink(c, "M74 80 C79 76 87 77 91 81 L89 87 C84 83 79 83 75 86Z", k.trim, 1.4);
    holding(c, suit, 82, 73);
  }

  function drawFigure(c, suit, rank) {
    const draw = { 7: drawPage, 8: drawKnight, 9: drawKing }[rank];
    [0, 1].forEach((turn) => {
      c.save();
      if (turn) {
        c.translate(CW, CH);
        c.rotate(Math.PI);
      }
      c.beginPath();
      c.rect(5, 4, CW - 10, CH / 2 - 4);
      c.clip();
      draw(c, suit, LOOKS[suit]);
      c.restore();
    });
    // Fascia in mezzo, dove la figura si specchia
    ink(c, "M5 89.4 L95 89.4 L95 96.6 L5 96.6Z", GOLD, 1.6);
    for (let i = 0; i < 9; i++) ink(c, `M${10 + i * 10} 90.6 L${13.4 + i * 10} 93 L${10 + i * 10} 95.4 L${6.6 + i * 10} 93Z`, i % 2 ? BLUE : RED, 0.7);
  }

  // ----------------------------------------
  // 6. CARTA INTERA
  // ----------------------------------------
  function paper(c, w, h) {
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.68);
    g.addColorStop(0, "rgba(255, 252, 240, 0.7)");
    g.addColorStop(1, "rgba(196, 158, 98, 0.28)");
    c.fillStyle = g;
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
    index(c, suit, rank, 14, 25, 25);
    if (rank === 0) return;
    c.save();
    c.translate(CW, CH);
    c.rotate(Math.PI);
    index(c, suit, rank, 14, 25, 25);
    c.restore();
  }

  // Versione per le carte piccole (tavolo e fronte): valore grande, sotto il seme o il busto
  function paintSmall(c, card) {
    const suit = Math.floor(card / 10);
    const rank = card % 10;
    paper(c, CW, CH);
    if (rank >= 7) {
      c.save();
      c.beginPath();
      c.rect(4, 78, 92, 104);
      c.clip();
      c.translate(-6, 76);
      c.scale(1.14, 1.14);
      ({ 7: drawPage, 8: drawKnight, 9: drawKing })[rank](c, suit, LOOKS[suit]);
      c.restore();
      index(c, suit, rank, 30, 64, 66);
      drawSuit(c, suit, 75, 40, suit === 0 ? 42 : 58);
    } else {
      index(c, suit, rank, 50, 82, 94);
      drawSuit(c, suit, 50, 134, suit === 0 ? 74 : 88);
    }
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

  window.BISCA_CARTE = { CW, CH, INK, PAPER, LABELS, SUIT_COLORS, paintCard, paintSmall, paintBack, drawSuit };
})();
