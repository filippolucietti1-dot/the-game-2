// ==========================================
// EXTRA/COLOSSEO.JS - Arena di Vallà (stradina di rocce + piazzale col Colosseo + interno)
// Base ed estetica: i minigiochi si agganceranno ai cancelli (vedi sezione 5)
// Mappe e portali stanno in data.js (piazzale_arena e colosseo), qui ci sono grafica e interazioni
// ==========================================
(function () {
  if (!window.EXTRA || typeof MAPS === "undefined" || !MAPS.colosseo || !MAPS.piazzale_arena) return;

  // ----------------------------------------
  // 1. CONFIGURAZIONE E PALETTE
  // ----------------------------------------
  // Facciata contro il muro di fondo: 9x6 caselle (x=7..15, y=3..8), portone al centro in basso
  const FACADE = { col: 7, row: 3, cols: 9, rows: 6 };

  // Ovale di sabbia dentro l'arena (in pixel della mappa colosseo, 23x17 caselle)
  const SAND = { cx: 368, cy: 304, rx: 221, ry: 125 };
  const PODIUM_H = 32;      // altezza del muro attorno alla sabbia
  const STEP_H = 7;         // alzata di ogni gradone
  const RINGS = 6;          // file di gradoni
  const CORRIDOR = { x: 320, w: 96 };

  const STONE = ["#f7eed8", "#f2e8cf", "#e3d6b8", "#d0c09c", "#b5a482", "#968566"];
  const INK = "#1d1e2c";
  const GOLD = "#ffd166";
  const RED = "#c1121f";

  // Cancelli da sinistra a destra: ognuno ospiterà una sfida
  const GATES = [
    { id: "cancello_arena_1", num: "I", sign: "AI LEONI!", col: 7, open: true },
    { id: "cancello_arena_2", num: "II", sign: "POKER", col: 11, open: true },
    { id: "cancello_arena_3", num: "III", sign: "BISCA", col: 15, open: true },
    { id: "cancello_arena_4", num: "IV", sign: "BANKROLL", col: 17, row: 7, open: true }
  ];

  function makeBuffer(w, h) {
    const buf = document.createElement("canvas");
    buf.width = w;
    buf.height = h;
    return buf;
  }

  // Stella a 5 punte (stessa ★ dei menu, ma disegnata per non dipendere dal font)
  function drawStar(c, cx, cy, r, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
  }

  // Stendardo rosso con bordo oro e coda a punta
  function drawBanner(c, x, y, w, h) {
    c.fillStyle = INK;
    c.fillRect(x - 1, y - 1, w + 2, h - 2);
    c.fillStyle = RED;
    c.fillRect(x, y, w, h - 4);
    c.beginPath();
    c.moveTo(x, y + h - 4);
    c.lineTo(x + w / 2, y + h + 2);
    c.lineTo(x + w, y + h - 4);
    c.closePath();
    c.fill();
    c.fillStyle = "#8d0d17";
    c.fillRect(x + w - 2, y + 2, 2, h - 6);
    c.fillStyle = GOLD;
    c.fillRect(x - 2, y - 2, w + 4, 2);
    drawStar(c, x + w / 2, y + h / 2 - 1, Math.min(w, h) * 0.32, GOLD);
  }

  function drawFlame(c, cx, baseY, now, seed, scale = 1) {
    const f = Math.sin(now / 90 + seed) * 1.2 * scale;
    const h = (12 + Math.sin(now / 130 + seed * 2) * 2) * scale;
    [
      { col: "#ef476f", w: 5, k: 1 },
      { col: "#ff9e00", w: 3.8, k: 0.78 },
      { col: "#fff3b0", w: 2, k: 0.45 }
    ].forEach((l) => {
      const w = l.w * scale;
      c.fillStyle = l.col;
      c.beginPath();
      c.moveTo(cx - w, baseY);
      c.quadraticCurveTo(cx - w, baseY - h * l.k * 0.6, cx + f * l.k, baseY - h * l.k);
      c.quadraticCurveTo(cx + w, baseY - h * l.k * 0.6, cx + w, baseY);
      c.closePath();
      c.fill();
    });
  }

  function drawFireGlow(c, cx, cy, radius, now, seed) {
    const a = 0.2 + Math.sin(now / 110 + seed) * 0.04;
    const glow = c.createRadialGradient(cx, cy, 2, cx, cy, radius);
    glow.addColorStop(0, `rgba(255, 170, 60, ${a})`);
    glow.addColorStop(1, "rgba(255, 170, 60, 0)");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.fill();
  }

  // ----------------------------------------
  // 2. FACCIATA ESTERNA (disegnata una volta sola su buffer, poi copiata a caselle)
  // ----------------------------------------
  // Muro curvo a colonne di 1px: le arcate si stringono verso i lati come su un cilindro vero
  function paintCurvedWall(c, opt) {
    const { cx, radius, topY, baseY, curve, bays, tiers, cutTop, dark } = opt;
    const bayAngle = Math.PI / bays;

    for (let x = Math.ceil(cx - radius); x <= Math.floor(cx + radius); x++) {
      const u = (x + 0.5 - cx) / radius;
      if (Math.abs(u) >= 1) continue;
      const theta = Math.asin(u);
      const sag = Math.round(Math.cos(theta) * curve);

      // Luce da sinistra: tonalità a gradini, niente sfumature
      let tone = u < -0.55 ? 1 : u < 0.05 ? 0 : u < 0.45 ? 1 : u < 0.75 ? 2 : 3;
      if (dark) tone = Math.min(4, tone + 2);

      const missing = cutTop ? cutTop(theta) : 0;
      const wallTop = topY + sag + missing;
      const wallBot = baseY + sag;
      c.fillStyle = STONE[tone];
      c.fillRect(x, wallTop, 1, wallBot - wallTop);

      // Posizione dentro l'arcata: 0 al centro, 1 sul pilastro
      const bay = theta / bayAngle;
      const inBay = Math.abs(bay - Math.round(bay)) * 2;

      let y = topY + sag;
      tiers.forEach((t) => {
        const yTop = y;
        y += t.h;
        if (y <= wallTop) return;

        // Pilastro in rilievo tra un'arcata e l'altra
        if (inBay > 0.8 && yTop >= wallTop) {
          c.fillStyle = STONE[Math.max(0, tone - 1)];
          c.fillRect(x, yTop + 4, 1, t.h - 4);
          c.fillStyle = STONE[tone + 1];
          c.fillRect(x, yTop + 7, 1, 1);
          c.fillRect(x, y - 3, 1, 1);
        }

        // Arco (o finestrella quadrata nell'attico)
        const open = t.open;
        if (inBay < open) {
          const k = inBay / open;
          const lift = t.square ? 0 : Math.round(Math.sqrt(1 - k * k) * t.arch);
          const aTop = y - t.archH - lift;
          const aBot = t.square ? y - t.archH + t.square : y - 2;
          if (aTop > wallTop) {
            c.fillStyle = STONE[Math.min(5, tone + 2)];
            c.fillRect(x, aTop - 2, 1, 2);
            c.fillStyle = dark ? "#3a2c22" : "#4a3728";
            c.fillRect(x, aTop, 1, aBot - aTop);
            c.fillStyle = "#2b1f19";
            c.fillRect(x, aTop, 1, Math.min(t.square ? 2 : 5, aBot - aTop));
          }
        }

        // Cornicione tra un piano e l'altro
        if (yTop >= wallTop) {
          c.fillStyle = STONE[Math.max(0, tone - 1)];
          c.fillRect(x, yTop, 1, 2);
          c.fillStyle = STONE[Math.min(5, tone + 2)];
          c.fillRect(x, yTop + 2, 1, 2);
        }
      });

      // Bordo superiore e zoccolo
      c.fillStyle = INK;
      c.fillRect(x, wallTop - 1, 1, 2);
      c.fillStyle = STONE[Math.min(5, tone + 2)];
      c.fillRect(x, wallBot - 4, 1, 3);
      c.fillStyle = INK;
      c.fillRect(x, wallBot - 1, 1, 2);
    }
  }

  // Crollo a blocchi: ogni voce è [x dal centro, quanto muro manca]
  const COLLAPSE = [[58, 8], [65, 17], [72, 26], [78, 37], [86, 45], [92, 55], [98, 63], [112, 69], [123, 78], [131, 86]];

  function paintFacade() {
    const buf = makeBuffer(FACADE.cols * TILE_SIZE, FACADE.rows * TILE_SIZE);
    const c = buf.getContext("2d");
    const cx = 144;
    const R = 138;

    // Ombra a terra
    c.fillStyle = "rgba(0, 0, 0, 0.22)";
    c.beginPath();
    c.ellipse(cx + 4, 171, R + 1, 20, 0, 0, Math.PI * 2);
    c.fill();

    // Interno che si intravede dall'alto: gradoni in ombra dietro il bordo.
    // A destra il muro di fondo scende a scalini, seguendo il crollo.
    c.save();
    c.beginPath();
    c.rect(0, 0, cx + 74, 100);
    c.rect(cx + 74, 26, 18, 74);
    c.rect(cx + 92, 41, 15, 59);
    c.rect(cx + 107, 58, 14, 42);
    c.clip();
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(cx, 28, R, 25, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(cx - R, 28, R * 2, 56);
    ["#b5a482", "#968566", "#7d6d52", "#66573f"].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(cx, 29 + i * 7, R - 2 - i * 8, 24 - i, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(cx, 29 + i * 7, R - 2 - i * 8, 56 - i * 7);
    });
    c.restore();

    // Anello interno, visibile a destra dove quello esterno è crollato
    paintCurvedWall(c, {
      cx: cx - 1, radius: 126, topY: 60, baseY: 160, curve: 17, bays: 15, dark: true,
      tiers: [
        { h: 31, open: 0.55, arch: 6, archH: 15 },
        { h: 33, open: 0.55, arch: 6, archH: 16 },
        { h: 36, open: 0.55, arch: 6, archH: 16 }
      ]
    });

    // Anello esterno a 4 piani, con il crollo "a scaletta" come quello vero
    paintCurvedWall(c, {
      cx, radius: R, topY: 24, baseY: 171, curve: 18, bays: 13,
      tiers: [
        { h: 25, open: 0.34, square: 8, archH: 15 },
        { h: 38, open: 0.62, arch: 9, archH: 19 },
        { h: 39, open: 0.62, arch: 9, archH: 19 },
        { h: 45, open: 0.62, arch: 10, archH: 23 }
      ],
      cutTop: (theta) => {
        const x = Math.sin(theta) * R;
        let missing = 0;
        COLLAPSE.forEach(([fromX, cut]) => {
          if (x >= fromX) missing = cut;
        });
        return missing;
      }
    });

    // Contorno scuro ai lati
    c.fillStyle = INK;
    c.fillRect(cx - R - 1, 24, 2, 149);
    c.fillRect(cx + R - 1, 111, 2, 62);

    // Crepe ed edera
    c.fillStyle = STONE[4];
    [[93, 62], [94, 64], [93, 67], [95, 69], [193, 107], [194, 109], [193, 112]].forEach(([x, y]) => c.fillRect(x, y, 1, 3));
    [[10, 152], [15, 159], [9, 164], [18, 168], [26, 172], [13, 144], [22, 163], [205, 175], [214, 171], [221, 175], [212, 164]].forEach(([x, y], i) => {
      c.fillStyle = "#2d6a3e";
      c.fillRect(x, y, 6, 5);
      c.fillStyle = i % 2 ? "#6abf59" : "#40914c";
      c.fillRect(x + 1, y, 3, 3);
    });

    // Fuochi accesi dentro le arcate a terra
    for (let bay = -5; bay <= 5; bay++) {
      if (Math.abs(bay) < 2) continue;
      const f = Math.cos((bay * Math.PI) / 13);
      const w = 9.5 * f;
      box(c, "rgba(255, 150, 50, 0.38)", cx + Math.sin((bay * Math.PI) / 13) * R - w, 149 + 18 * f, w * 2, 20);
    }
    // Quel che resta delle dorature sui cornicioni
    for (let x = -136; x < 58; x++) {
      const y = 49 + Math.round(Math.sqrt(1 - (x / R) ** 2) * 18);
      const col = x > 30 ? GOLD_DARK : GOLD;
      if (hash2D(x >> 3, 9) % 4) box(c, col, cx + x, y, 1, 2);
      if (hash2D(x >> 3, 4) % 3) box(c, col, cx + x, y + 38, 1, 2);
    }
    // Un fico cresciuto sul crollo e l'edera che scende
    box(c, "#5c3a21", cx + 92, 30, 5, 44);
    box(c, "#5c3a21", cx + 97, 44, 12, 3);
    [[94, 24, 24, 17], [78, 34, 15, 11], [114, 34, 17, 12]].forEach(([dx, y, rx, ry]) => {
      [["#1b3b24", 0, rx + 1, ry + 1], ["#2d6a3e", 0, rx, ry], ["#40914c", 3, rx * 0.7, ry * 0.65]].forEach(([col, off, ew, eh]) => {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(cx + dx - off, y - off, ew, eh, 0, 0, Math.PI * 2);
        c.fill();
      });
      for (let i = 0; i < 6; i++) box(c, "#6abf59", cx + dx - rx * 0.6 + i * rx * 0.2, y - 6 + (i % 3) * 4, 4, 3);
    });
    [[-136, 44, 5, 90], [62, 78, 6, 60], [-60, 44, 3, 44], [112, 108, 4, 62]].forEach(([dx, y, n, len]) => paintIvy(c, cx + dx, y, n, len));

    // Stendardi ai lati dell'insegna
    drawBanner(c, cx - 48, 99, 16, 32);
    drawBanner(c, cx + 32, 99, 16, 32);

    // Portone ad arco sul tile (14, 11)
    const arch = (half, topY, color) => {
      c.fillStyle = color;
      c.fillRect(cx - half, topY, half * 2, 191 - topY);
      c.beginPath();
      c.arc(cx, topY, half, Math.PI, 0);
      c.fill();
    };
    arch(20, 152, INK);
    arch(19, 153, STONE[3]);
    c.fillStyle = STONE[0];
    c.fillRect(cx - 18, 153, 4, 37);
    c.fillRect(cx + 14, 153, 4, 37);
    arch(13, 154, "#1c1412");
    // In fondo al tunnel si vede la sabbia illuminata
    c.fillStyle = "#4a3728";
    c.fillRect(cx - 9, 169, 18, 20);
    c.fillRect(cx - 7, 166, 14, 3);
    c.fillStyle = "#e0b675";
    c.fillRect(cx - 7, 173, 14, 16);
    c.fillRect(cx - 5, 170, 10, 3);
    // Saracinesca alzata
    c.fillStyle = "#6c757d";
    for (let gx = -11; gx <= 10; gx += 4) c.fillRect(cx + gx, 143, 2, 14);
    c.fillRect(cx - 13, 149, 26, 2);
    // Gradino d'ingresso
    c.fillStyle = "#dfd7c8";
    c.fillRect(cx - 18, 188, 36, 4);
    c.fillStyle = "#9e9484";
    c.fillRect(cx - 18, 191, 36, 1);

    // Insegna
    c.fillStyle = INK;
    c.fillRect(cx - 29, 107, 58, 19);
    c.strokeStyle = GOLD;
    c.lineWidth = 1;
    c.strokeRect(cx - 27.5, 108.5, 55, 16);
    c.fillStyle = GOLD;
    c.font = "bold 13px monospace";
    c.textAlign = "center";
    c.fillText("ARENA", cx, 121);

    return buf;
  }

  // ----------------------------------------
  // 2b. PIAZZALE (23x17 caselle): lastricato, muro romano, fontane, leoni e giardini
  // ----------------------------------------
  // Tutto ciò che sta fermo si dipinge una volta sola su due fogli grandi come la mappa:
  // - "sotto": si copia a caselle, prima dei personaggi
  // - "sopra": solo le parti alte (statua, colonne, cipressi...), davanti a chi ci passa dietro
  const PLAZA = { w: 23 * TILE_SIZE, h: 17 * TILE_SIZE, cx: 368 };
  const GOLD_DARK = "#c99a3a";
  const GOLD_LIGHT = "#fff0b8";
  const WATER = { deep: "#1f7a9c", base: "#4cc9f0", foam: "#c8f1fc" };

  // Vasca grande con Nick in mezzo e due fontane piccole nei prati (centro in pixel)
  const BIG_FOUNTAIN = { x: 368, y: 430, w: 86, h: 38 };
  const SMALL_FOUNTAINS = [{ x: 112, y: 253 }, { x: 624, y: 253 }];
  const STATUE = { x: 337, y: 316 };
  const PLAZA_BRAZIERS = [{ x: 9, y: 9 }, { x: 13, y: 9 }];
  const GATE_LIONS = [{ x: 718, y: 316, cut: 288 }, { x: 718, y: 428, cut: 384 }];
  const DECOR = [
    { kind: "rotta", x: 4, y: 10 }, { kind: "colonna", x: 2, y: 12 }, { kind: "rotta", x: 4, y: 15 },
    { kind: "colonna", x: 18, y: 13 }, { kind: "rotta", x: 16, y: 6 }, { kind: "colonna", x: 5, y: 7 },
    { kind: "cipresso", x: 1, y: 5 }, { kind: "cipresso", x: 3, y: 4 }, { kind: "cipresso", x: 5, y: 4 },
    { kind: "cipresso", x: 17, y: 4 }, { kind: "cipresso", x: 19, y: 4 }, { kind: "cipresso", x: 21, y: 4 },
    { kind: "cipresso", x: 1, y: 14 }, { kind: "cipresso", x: 20, y: 14 }
  ];

  function box(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function fillPoly(c, color, points) {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.fill();
  }

  // Vasca a otto lati, schiacciata dalla prospettiva
  function octagon(x, y, w, h, cut) {
    const s = h * 0.35;
    return [[x - w + cut, y - h], [x + w - cut, y - h], [x + w, y - s], [x + w, y + s],
      [x + w - cut, y + h], [x - w + cut, y + h], [x - w, y + s], [x - w, y - s]];
  }

  // Edera a ciuffi che pende: n rami lunghi al massimo len
  function paintIvy(c, x, y, n, len) {
    for (let i = 0; i < n; i++) {
      const l = len * (0.4 + (hash2D(x + i * 7, y) % 60) / 100);
      for (let j = 0; j < l; j += 5) {
        const ox = (hash2D(i * 13 + x, j + y) % 5) - 2;
        box(c, "#2d6a3e", x + i * 6 + ox, y + j, 6, 5);
        box(c, (i + j) % 2 ? "#6abf59" : "#40914c", x + i * 6 + ox + 1, y + j, 3, 3);
      }
    }
  }

  // Fregio a greca alto 9px
  function paintGreca(c, x, y, w, bg, fg) {
    box(c, bg, x, y, w, 9);
    for (let i = 0; i + 12 <= w; i += 12) {
      [[1, 1, 9, 1], [1, 1, 1, 7], [9, 1, 1, 5], [4, 5, 6, 1], [4, 3, 1, 3], [1, 7, 12, 1]]
        .forEach(([dx, dy, rw, rh]) => box(c, fg, x + i + dx, y + dy, rw, rh));
    }
  }

  function paintVase(c, x, y) {
    [[INK, -8, -21, 16, 22], [GOLD, -7, -20, 14, 3], [GOLD_DARK, -4, -17, 8, 3], [GOLD, -7, -14, 14, 8],
      [GOLD_LIGHT, -5, -13, 3, 5], [GOLD_DARK, 4, -14, 3, 8], [GOLD_DARK, -3, -6, 6, 3], [GOLD, -5, -3, 10, 3]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
  }

  // Statuetta dorata di un legionario con la lancia
  function paintGoldSoldier(c, x, y) {
    [[INK, -4, -28, 8, 9], [INK, -8, -20, 16, 12], [INK, -6, -10, 12, 11], [INK, 8, -30, 3, 31],
      [GOLD, -3, -27, 6, 7], [GOLD_LIGHT, -3, -27, 2, 4], [GOLD_DARK, 1, -24, 2, 4], [RED, -3, -28, 6, 2],
      [GOLD_DARK, -1, -20, 2, 1], [GOLD, -7, -19, 14, 4], [GOLD, -5, -15, 10, 7], [GOLD_DARK, 2, -15, 3, 7],
      [GOLD_LIGHT, -4, -18, 3, 6], [GOLD, -7, -15, 2, 5], [GOLD_DARK, 5, -15, 2, 5], [GOLD_DARK, -5, -8, 10, 2],
      [GOLD, -5, -6, 4, 6], [GOLD_DARK, 1, -6, 4, 6], [GOLD, 9, -29, 1, 29]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
  }

  // Leone dorato seduto sul suo basamento
  function paintLion(c, x, y) {
    [["rgba(0, 0, 0, 0.24)", -15, -3, 32, 5], [INK, -14, -15, 28, 16], [STONE[1], -13, -14, 26, 13],
      [STONE[0], -13, -14, 26, 3], [STONE[4], -13, -3, 26, 2], [RED, -8, -9, 16, 4],
      // zampe e petto
      [INK, -10, -34, 20, 20], [GOLD_DARK, -9, -33, 18, 18], [GOLD, -7, -28, 5, 13], [GOLD, 2, -28, 5, 13],
      [GOLD_LIGHT, -7, -17, 5, 2], [GOLD_LIGHT, 2, -17, 5, 2],
      // criniera
      [INK, -12, -49, 24, 21], [INK, -9, -52, 18, 26], ["#a87a28", -11, -48, 22, 19], ["#a87a28", -8, -51, 16, 24]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
    for (let i = 0; i < 5; i++) {
      box(c, GOLD_DARK, x - 10 + i * 5, y - 49 + (i % 2) * 2, 2, 5);
      box(c, GOLD_DARK, x - 10 + i * 5, y - 34, 2, 4);
    }
    // muso
    [[GOLD, -7, -45, 14, 14], [GOLD_LIGHT, -6, -44, 4, 3], [INK, -5, -41, 3, 3], [INK, 2, -41, 3, 3],
      [GOLD_LIGHT, -4, -37, 8, 5], [INK, -2, -37, 4, 2], [INK, -1, -35, 2, 3]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
  }

  // Lastroni irregolari consumati, col bordo che si perde nell'erba, e la strada verso Vallà
  function paintPaving(c) {
    const X0 = 96;
    const Y0 = 224;
    const W = PLAZA.w - X0;
    const H = 288;
    const SLAB_W = 30;
    const SLAB_H = 23;
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const slabs = ["#cfc0a0", "#c2b291", "#d8cbb0", "#b8a785", "#c9b697"].map(rgb);
    const [joint, shade, light, moss] = ["#85754f", "#a08e6c", "#e6dcc3", "#56a142"].map(rgb);

    // Una lastra per ogni cella di una griglia storta: centro spostato a caso, sempre uguale
    const cache = {};
    const slab = (i, j) => {
      const key = `${i},${j}`;
      if (cache[key]) return cache[key];
      const h1 = hash2D(i * 5 + 11, j * 3 + 7);
      const h2 = hash2D(i * 3 + 23, j * 7 + 5);
      const x = (i + 0.18 + (h1 / 100) * 0.64) * SLAB_W;
      const y = (j + 0.18 + (h2 / 100) * 0.64) * SLAB_H;
      const left = 150 + Math.sin(y / 21) * 16 + (h2 % 17);
      const right = 588 + Math.sin(y / 17) * 14 - (h1 % 15);
      const bottom = 492 + Math.sin(x / 47) * 10 - (h2 % 9);
      const road = x > 500 && y > 318 && y < 388;
      const inside = road || (x > left && x < right && y > 230 && y < bottom);
      const nearEdge = !road && (x < left + 26 || x > right - 26 || y > bottom - 20);
      const lost = (nearEdge && h1 % 4 === 0) || h2 === 37 || h2 === 61;
      cache[key] = { x, y, h: h1 + h2, on: inside && !lost };
      return cache[key];
    };

    // Ogni pixel si calcola una volta sola, poi si confronta coi vicini
    const owner = new Array(W * H);
    const gaps = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x + X0;
        const py = y + Y0;
        const gi = Math.floor(px / SLAB_W);
        const gj = Math.floor(py / SLAB_H);
        let first = null;
        let d1 = Infinity;
        let d2 = Infinity;
        for (let j = gj - 1; j <= gj + 1; j++) {
          for (let i = gi - 1; i <= gi + 1; i++) {
            const s = slab(i, j);
            const dx = px - s.x;
            const dy = (py - s.y) * 1.3;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              first = s;
            } else if (d < d2) {
              d2 = d;
            }
          }
        }
        owner[y * W + x] = first;
        gaps[y * W + x] = d2 - d1;
      }
    }
    const at = (x, y) => Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x));
    const buf = makeBuffer(W, H);
    const b = buf.getContext("2d");
    const img = b.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = y * W + x;
        const s = owner[k];
        if (!s.on) continue;
        const up = at(x - 1, y - 2);
        const down = at(x + 1, y + 2);
        let col = slabs[s.h % slabs.length];
        if (gaps[k] < 4 && hash2D(x >> 2, y >> 2) % 9 === 0) col = moss;
        else if (gaps[k] < 2.2) col = joint;
        else if (gaps[down] < 2.2 || owner[down] !== s) col = shade;
        else if (gaps[up] < 2.2 || owner[up] !== s) col = light;
        img.data.set(col, k * 4);
        img.data[k * 4 + 3] = 255;
      }
    }
    b.putImageData(img, 0, 0);
    // Crepe
    b.fillStyle = "#a08e6c";
    for (let i = 0; i < 90; i++) {
      const x = (i * 97 + 31) % W;
      const y = (i * 53 + 61) % H;
      if (!owner[at(x, y)].on || gaps[at(x, y)] < 9) continue;
      b.fillRect(x, y, 4, 1);
      b.fillRect(x + 3, y + 1, 1, 3);
      b.fillRect(x + 4, y + 3, 3, 1);
    }
    c.drawImage(buf, X0, Y0);
  }

  // Muro di fondo: greca rossa e oro, colonne, nicchie con statue, qualche crollo
  function paintBackWall(c) {
    const W = PLAZA.w;
    const top = 14;
    const bottom = 112;
    box(c, "#3f8a35", 0, 0, W, top - 2);
    for (let x = 0; x < W; x += 13) box(c, "#2d6a3e", x, 2 + (hash2D(x, 1) % 5), 7, 6);
    box(c, INK, 0, top - 2, W, bottom - top + 4);
    box(c, STONE[2], 0, top, W, bottom - top);
    for (let r = 0, y = top + 20; y < bottom - 10; y += 12, r++) {
      for (let x = -(r % 2) * 14; x < W; x += 28) {
        box(c, "#cdbd98", x, y, 28, 1);
        box(c, "#cdbd98", x, y, 1, 12);
      }
    }
    box(c, STONE[0], 0, top, W, 4);
    paintGreca(c, 0, top + 5, W, RED, GOLD);
    box(c, GOLD_DARK, 0, top + 15, W, 3);
    box(c, "#8a6a2a", 0, top + 18, W, 1);
    box(c, STONE[4], 0, bottom - 10, W, 10);
    box(c, STONE[0], 0, bottom - 10, W, 2);
    box(c, "rgba(0, 0, 0, 0.2)", 0, bottom + 2, W, 6);

    const arch = (x, r, color, bot) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, 62, r, Math.PI, 0);
      c.fill();
      c.fillRect(x - r, 62, r * 2, bot - 62);
    };
    [[46, true], [94, false], [142, true], [594, true], [642, false], [690, true]].forEach(([x, soldier]) => {
      arch(x, 17, INK, 103);
      arch(x, 16, GOLD, 102);
      box(c, GOLD_DARK, x - 16, 62, 32, 40);
      arch(x, 13, "#4a2230", 102);
      box(c, "#33151f", x - 13, 62, 5, 40);
      if (soldier) paintGoldSoldier(c, x, 101);
      else paintVase(c, x, 101);
    });
    [22, 70, 118, 166, 570, 618, 666, 714].forEach((x) => {
      [[INK, -8, 33, 16, 70], [STONE[1], -7, 34, 14, 68], [STONE[0], -6, 40, 3, 56], [STONE[3], 3, 40, 3, 56],
        [STONE[3], -1, 40, 1, 56], [INK, -10, 32, 20, 8], [GOLD, -9, 33, 18, 5], [GOLD_LIGHT, -9, 33, 18, 1],
        [INK, -10, 95, 20, 9], [GOLD, -9, 96, 18, 6], [GOLD_DARK, -9, 100, 18, 2]]
        .forEach(([color, dx, y, w, h]) => box(c, color, x + dx, y, w, h));
    });

    // Pezzi crollati: si cancella il muro e sotto resta il prato
    [[196, 60, 45], [544, 70, 36], [700, 46, 36]].forEach(([x, depth, w]) => {
      for (let i = 0; i < w; i += 9) {
        const cut = Math.round(depth * (0.4 + (hash2D(x + i, 5) % 60) / 100));
        c.clearRect(x + i, 0, 9, top + cut);
        box(c, INK, x + i, top + cut, 9, 2);
        box(c, STONE[0], x + i, top + cut + 2, 9, 2);
      }
    });
    [[4, 20, 5, 70], [112, 18, 4, 60], [600, 20, 5, 66], [172, 60, 4, 50]].forEach((i) => paintIvy(c, ...i));
  }

  function paintPost(c, x, y) {
    [[INK, -14, -30, 28, 31], [STONE[1], -13, -29, 26, 29], [STONE[0], -13, -29, 26, 9],
      [GOLD, -13, -20, 26, 2], [STONE[3], 6, -18, 7, 18]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
    paintVase(c, x, y - 23);
  }

  // Muretti ai lati; a destra si aprono dove passa la strada per Vallà
  function paintSideWalls(c) {
    const W = PLAZA.w;
    [[0, 114, 520, 0], [W - 22, 114, 306, 1], [W - 22, 398, 520, 1]].forEach(([x, y0, y1, flip]) => {
      box(c, INK, x - 1, y0, 24, y1 - y0);
      box(c, STONE[2], x, y0, 22, y1 - y0);
      box(c, STONE[0], x + (flip ? 0 : 16), y0, 6, y1 - y0);
      box(c, "#cdbd98", x + (flip ? 16 : 0), y0, 6, y1 - y0);
      box(c, GOLD_DARK, x + 10, y0, 2, y1 - y0);
      for (let y = y0 + 10; y < y1; y += 22) box(c, "#c1b089", x, y, 22, 1);
    });
    [180, 260, 340, 420].forEach((y) => paintPost(c, 12, y));
    [180, 250, 492].forEach((y) => paintPost(c, W - 12, y));
    [[2, 200, 3, 46], [4, 350, 3, 60], [W - 18, 200, 3, 40]].forEach((i) => paintIvy(c, ...i));
  }

  function paintBalustrade(c) {
    const W = PLAZA.w;
    box(c, INK, 0, 508, W, 36);
    box(c, STONE[0], 0, 509, W, 6);
    box(c, GOLD_DARK, 0, 515, W, 2);
    box(c, "#5d6b46", 0, 517, W, 18);
    for (let x = 4; x < W; x += 13) {
      box(c, INK, x - 1, 517, 8, 18);
      box(c, STONE[1], x, 517, 6, 18);
      box(c, STONE[0], x - 1, 523, 8, 6);
      box(c, STONE[3], x + 4, 517, 2, 18);
    }
    box(c, STONE[2], 0, 535, W, 9);
    box(c, STONE[0], 0, 535, W, 2);
    for (let x = 16; x < W; x += 88) paintPost(c, x, 540);
  }

  // Bordo di marmo e acqua ferma: gli zampilli si muovono e si disegnano a parte
  function paintBasin(c, x, y, w, h, cut) {
    fillPoly(c, "rgba(0, 0, 0, 0.22)", octagon(x + 2, y + 13, w, h, cut));
    fillPoly(c, INK, octagon(x, y + 10, w, h, cut));
    fillPoly(c, INK, octagon(x, y, w, h, cut));
    fillPoly(c, STONE[3], octagon(x, y + 9, w - 2, h - 2, cut - 1));
    fillPoly(c, STONE[0], octagon(x, y, w - 2, h - 2, cut - 1));
    fillPoly(c, GOLD_DARK, octagon(x, y, w - 6, h - 5, cut - 2));
    fillPoly(c, WATER.deep, octagon(x, y, w - 9, h - 7, cut - 3));
    fillPoly(c, WATER.base, octagon(x, y + 2, w - 10, h - 9, cut - 3));
  }

  function paintSmallFountain(c, x, y) {
    paintBasin(c, x, y, 48, 24, 18);
    // Colonnina, coppa e pigna dorata
    [[INK, -7, -26, 14, 32], [STONE[1], -6, -25, 12, 30], [STONE[0], -5, -25, 3, 30], [STONE[4], 3, -25, 3, 30],
      [INK, -23, -34, 46, 11], [INK, -16, -24, 32, 5], [GOLD, -22, -33, 44, 4], [STONE[1], -21, -29, 42, 5],
      [STONE[3], -15, -24, 30, 4], [WATER.base, -19, -33, 38, 2],
      [INK, -5, -50, 10, 18], [GOLD, -4, -49, 8, 16], [GOLD_DARK, 1, -49, 3, 16], [GOLD_LIGHT, -3, -48, 2, 8]]
      .forEach(([color, dx, dy, w, h]) => box(c, color, x + dx, y + dy, w, h));
    paintIvy(c, x - 45, y + 3, 3, 22);
  }

  // Getti della fontana grande: da quattro bocchette dorate verso la statua
  const BIG_JETS = [[-70, -1], [70, -1], [-56, 21], [56, 21]];

  function paintBigFountain(c) {
    const { x, y, w, h } = BIG_FOUNTAIN;
    paintBasin(c, x, y, w, h, 30);
    box(c, WATER.foam, x - 36, y + 1, 72, 14);
    box(c, WATER.base, x - 34, y + 3, 68, 10);
    c.drawImage(statueBuf, STATUE.x, STATUE.y);
    BIG_JETS.forEach(([dx, dy]) => {
      box(c, INK, x + dx - 4, y + dy - 9, 8, 11);
      box(c, GOLD, x + dx - 3, y + dy - 8, 6, 9);
      box(c, GOLD_LIGHT, x + dx - 3, y + dy - 8, 2, 5);
    });
    paintIvy(c, x - 82, y + 9, 3, 22);
    paintIvy(c, x + 63, y + 12, 3, 18);
  }

  function paintRubble(c) {
    [[118, 282, 22, 13], [142, 288, 15, 10], [122, 294, 14, 9], [132, 272, 14, 11], [158, 298, 10, 7]].forEach(([dx, y, w, h]) => {
      const x = PLAZA.cx + dx;
      box(c, INK, x - 1, y - 1, w + 2, h + 2);
      box(c, STONE[2], x, y, w, h);
      box(c, STONE[0], x, y, w, 3);
      box(c, STONE[4], x, y + h - 2, w, 2);
    });
  }

  let plazaUnder = null;
  let plazaOver = null;

  function paintPlaza() {
    statueBuf = paintStatue();
    plazaUnder = makeBuffer(PLAZA.w, PLAZA.h);
    plazaOver = makeBuffer(PLAZA.w, PLAZA.h);
    const under = plazaUnder.getContext("2d");
    const over = plazaOver.getContext("2d");
    under.imageSmoothingEnabled = false;

    paintPaving(under);
    paintBackWall(under);
    under.drawImage(paintFacade(), FACADE.col * TILE_SIZE, FACADE.row * TILE_SIZE);
    paintRubble(under);
    paintSideWalls(under);

    // cut = dove comincia la base solida: quello che sta più in alto passa davanti ai personaggi
    const objects = DECOR.map((d) => ({
      cut: d.y * TILE_SIZE,
      paint: (c) => {
        if (d.kind === "cipresso") drawCypress(c, d.x * TILE_SIZE, d.y * TILE_SIZE);
        else drawColumn(c, d.x * TILE_SIZE, d.y * TILE_SIZE, d.kind === "rotta");
      }
    }));
    SMALL_FOUNTAINS.forEach((f) => objects.push({ cut: 224, paint: (c) => paintSmallFountain(c, f.x, f.y) }));
    GATE_LIONS.forEach((l) => objects.push({ cut: l.cut, paint: (c) => paintLion(c, l.x, l.y) }));
    objects.push({ cut: 384, paint: paintBigFountain });
    objects.push({ cut: 512, paint: paintBalustrade });
    objects.sort((a, b) => a.cut - b.cut).forEach((o) => {
      o.paint(under);
      over.save();
      over.beginPath();
      over.rect(0, 0, PLAZA.w, o.cut);
      over.clip();
      o.paint(over);
      over.restore();
    });
    TIENI(plazaUnder);
    TIENI(plazaOver);
  }

  // Getto d'acqua: gocce che scorrono su un arco da (x0, y0) a (x1, y1)
  function drawJet(c, x0, y0, x1, y1, height, now, seed) {
    const drops = 14;
    const shift = ((now / 900 + seed) % 1) / drops;
    for (let i = 0; i < drops; i++) {
      const t = i / drops + shift;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * height;
      box(c, i % 3 ? WATER.foam : "#ffffff", x - 1, y, 2, 3);
    }
    const ring = 4 + Math.round(((now / 300 + seed) % 1) * 4);
    box(c, "#ffffff", x1 - ring / 2, y1 + 1, ring, 1);
  }

  function drawRipples(c, x, y, w, h, count, now) {
    for (let i = 0; i < count; i++) {
      const drift = Math.sin(now / 700 + i * 1.9) * 3;
      box(c, WATER.foam, x - w + ((i * 37) % (w * 2 - 8)) + drift, y - h + ((i * 11) % (h * 2)), 8, 1);
    }
  }

  // Acqua, fuochi e corona: si muovono, quindi si disegnano a ogni fotogramma
  function drawPlazaOver(c, camX, camY, now) {
    if (!plazaOver) return;
    c.save();
    c.translate(-camX, -camY);
    const { x, y } = BIG_FOUNTAIN;
    [-54, 54].forEach((dx) => drawRipples(c, x + dx, y + 14, 14, 12, 6, now));
    BIG_JETS.forEach(([dx, dy], i) => {
      const s = Math.sign(dx);
      drawJet(c, x + dx - s * 2, y + dy - 9, x + s * 38, y + dy, 18, now, i * 0.3);
    });
    SMALL_FOUNTAINS.forEach((f, idx) => {
      [-1, 1].forEach((s) => {
        drawRipples(c, f.x + s * 22, f.y + 4, 10, 9, 4, now + idx * 900);
        drawJet(c, f.x + s * 2, f.y - 50, f.x + s * 34, f.y + 3, 24, now, idx * 0.4 + s * 0.2);
        drawJet(c, f.x + s * 21, f.y - 31, f.x + s * 27, f.y + 6, 2, now, idx * 0.6 + s * 0.1);
      });
    });
    c.drawImage(plazaOver, camX, camY, VIEW_W, VIEW_H, camX, camY, VIEW_W, VIEW_H);
    SMALL_FOUNTAINS.forEach((f, idx) => {
      const h = 9 + Math.round(Math.sin(now / 160 + idx) * 2);
      box(c, "#ffffff", f.x - 1, f.y - 50 - h, 2, h);
    });

    // La corona è quella vera del gioco (la Corona d'Oro del 100%), grande il doppio come la statua
    c.translate(STATUE.x - 1, STATUE.y + 11);
    c.scale(2, 2);
    if (typeof drawNickCrown === "function") drawNickCrown(c, 0, 8, true);
    c.restore();
  }

  // Stradina di rocce: lastroni irregolari con terra e muschio nelle fughe
  const ROCK_PATTERNS = [
    [[1, 1, 13, 10], [16, 1, 15, 8], [1, 13, 9, 9], [12, 11, 11, 12], [25, 11, 6, 10], [1, 24, 14, 7], [17, 25, 14, 6]],
    [[1, 2, 9, 12], [12, 1, 10, 9], [24, 1, 7, 13], [11, 12, 12, 9], [1, 16, 8, 8], [1, 26, 12, 5], [15, 23, 16, 8], [25, 16, 6, 5]],
    [[2, 1, 16, 8], [20, 1, 11, 12], [1, 11, 8, 12], [11, 11, 8, 9], [21, 15, 10, 8], [1, 25, 10, 6], [13, 22, 6, 9], [21, 25, 10, 6]]
  ];
  const ROCK_COLORS = [["#adb5bd", "#ced4da", "#7b838c"], ["#9aa1ab", "#bcc3cb", "#6c757d"], ["#b5aa99", "#d5c7a9", "#857a69"]];

  function drawRockRoad(col, row, sx, sy, map) {
    const linked = (dc, dr) => {
      const r = row + dr;
      const k = col + dc;
      // Oltre il bordo della mappa la stradina continua
      if (r < 0 || k < 0 || r >= map.layout.length || k >= map.layout[0].length) return true;
      return ["4", "5", ","].includes(tileAt(map, k, r));
    };
    const n = linked(0, -1);
    const s = linked(0, 1);
    const w = linked(-1, 0);
    const e = linked(1, 0);
    const h = hash2D(col, row);

    drawBiomeBase(col, row, sx, sy, map);
    const x0 = w ? 0 : 3;
    const y0 = n ? 0 : 3;
    ctx.fillStyle = "#7f6a4a";
    ctx.fillRect(sx + x0, sy + y0, TILE_SIZE - x0 - (e ? 0 : 3), TILE_SIZE - y0 - (s ? 0 : 3));

    ROCK_PATTERNS[h % ROCK_PATTERNS.length].forEach(([rx, ry, rw, rh], i) => {
      const [base, light, dark] = ROCK_COLORS[(h + i * 5) % 7 < 3 ? 0 : (h + i) % 3];
      const x = sx + rx;
      const y = sy + ry;
      // Sagoma smussata agli angoli, luce in alto e ombra in basso
      ctx.fillStyle = dark;
      ctx.fillRect(x + 1, y, rw - 2, rh);
      ctx.fillRect(x, y + 1, rw, rh - 2);
      ctx.fillStyle = base;
      ctx.fillRect(x + 1, y, rw - 2, rh - 2);
      ctx.fillRect(x, y + 1, rw - 1, rh - 3);
      ctx.fillStyle = light;
      ctx.fillRect(x + 1, y, rw - 3, 1);
      ctx.fillRect(x, y + 1, 1, Math.max(1, rh - 4));
    });

    // Muschio nelle fughe e ciuffi d'erba sui bordi
    ctx.fillStyle = "#56a142";
    if (h % 3 === 0) ctx.fillRect(sx + 10, sy + 21, 3, 3);
    if (h % 4 === 1) ctx.fillRect(sx + 22, sy + 9, 3, 2);
    ctx.fillStyle = "#488f36";
    if (!n) [4, 15, 26].forEach((gx) => ctx.fillRect(sx + gx + (h % 3), sy + 1, 2, 4));
    if (!s) [7, 19, 27].forEach((gx) => ctx.fillRect(sx + gx - (h % 3), sy + 27, 2, 4));
    if (!w) [6, 20].forEach((gy) => ctx.fillRect(sx + 1, sy + gy + (h % 4), 3, 3));
    if (!e) [9, 23].forEach((gy) => ctx.fillRect(sx + 28, sy + gy - (h % 4), 3, 3));
  }

  // ----------------------------------------
  // 3. INTERNO DELL'ARENA (gradoni, podio, sabbia, corridoio)
  // ----------------------------------------
  const PODIUM_TOP = { cx: SAND.cx, cy: SAND.cy - PODIUM_H, rx: SAND.rx, ry: SAND.ry };

  // Ellisse esterna del gradone i (0 = il più alto)
  function ringShape(i) {
    const k = (RINGS - i) / RINGS;
    return {
      cx: SAND.cx,
      cy: PODIUM_TOP.cy - (RINGS - i) * STEP_H * 0.2,
      rx: SAND.rx + 10 + k * 112,
      ry: SAND.ry + 8 + k * 112
    };
  }

  function ellipsePath(c, e, dy = 0) {
    c.beginPath();
    c.ellipse(e.cx, e.cy + dy, e.rx, e.ry, 0, 0, Math.PI * 2);
  }

  function pointOn(e, angle, dy = 0) {
    return { x: e.cx + Math.cos(angle) * e.rx, y: e.cy + dy + Math.sin(angle) * e.ry };
  }

  function wallFaceY(x) {
    const u = (x - SAND.cx) / SAND.rx;
    return SAND.cy - SAND.ry * Math.sqrt(Math.max(0, 1 - u * u));
  }

  // Disegni a puntini: ogni lettera è un colore, il punto è vuoto
  function paintSprite(c, rows, colors, x, y) {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (!colors[ch]) return;
        c.fillStyle = colors[ch];
        c.fillRect(x + i, y + j, 1, 1);
      });
    });
  }

  // Dietro il cancello del poker: due assi e le pile di fiches
  const SPADE = ["..k..", ".kkk.", "kkkkk", "kk.kk", "..k..", ".kkk."];
  const HEART = [".r.r.", "rrrrr", "rrrrr", ".rrr.", "..r.."];
  function paintPokerRoom(c, cx, base) {
    c.fillStyle = "#0f4d3a";
    c.fillRect(cx - 11, base - 24, 22, 24);
    c.fillStyle = "#176b50";
    c.fillRect(cx - 9, base - 22, 18, 20);
    const card = (x, y, pip, color) => {
      c.fillStyle = INK;
      c.fillRect(x, y + 1, 11, 13);
      c.fillRect(x + 1, y, 9, 15);
      c.fillStyle = "#fffaf0";
      c.fillRect(x + 1, y + 1, 9, 13);
      paintSprite(c, pip, { k: "#1b1d2b", r: "#d62845" }, x + 3, y + 5);
      c.fillStyle = color;
      c.fillRect(x + 2, y + 2, 2, 3);
    };
    card(cx - 10, base - 23, SPADE, "#1b1d2b");
    card(cx - 1, base - 20, HEART, "#d62845");
    const stack = (x, n, color) => {
      for (let i = 0; i < n; i++) {
        const y = base - 3 - i * 2;
        c.fillStyle = INK;
        c.fillRect(x - 1, y - 1, 8, 3);
        c.fillStyle = color;
        c.fillRect(x, y, 6, 1);
        c.fillStyle = "#fffaf0";
        c.fillRect(x + 2, y, 2, 1);
      }
    };
    stack(cx - 9, 3, "#d62845");
    stack(cx + 3, 2, GOLD);
  }

  // Dietro il cancello della corsa: la testa di un leone che ruggisce
  const LION = [
    "......dddddddd......",
    "....ddMMLLLLMMdd....",
    "..ooodMLLLLLLMdooo..",
    "..oiiOLMLLLLMLOiio..",
    "..oiOLLFFFFFFLLOio..",
    ".dMOLFFFFFFFFFFLOMd.",
    ".dMLFbbbFFFFbbbFLMd.",
    "dMLMFFEEbFFbEEFFMLMd",
    "dMLLFFEwFFFFwEFFLLMd",
    "dMMLFFFFFccFFFFFLMMd",
    "dMLLFFFcnnnncFFFLLMd",
    "dMMLFccccnncccFFLMMd",
    ".dMLccRRRRRRRRccLMd.",
    ".dMMcRWRRRRRRWRcMMd.",
    "..dMcRRRTTTTRRRcMd..",
    "..dMMcRWTTTTWRcMMd..",
    "...dMMccRRRRccMMd...",
    "....ddMMccccMMdd....",
    "......ddMMMMdd......",
    "........dddd........"
  ];
  const LION_COLORS = {
    d: "#4a2108", M: "#9a4f16", L: "#cf7a24", F: "#f2b752", c: "#ffe4ad", o: "#4a2108", O: "#f2b752", i: "#d9776b",
    b: "#7a3d10", E: "#1b1420", w: "#fffaf0", n: "#54270f", R: "#6e0f1a", W: "#fffaf0", T: "#e2546b"
  };
  function paintLionDen(c, cx, base) {
    c.fillStyle = "#2a0f12";
    c.fillRect(cx - 11, base - 24, 22, 24);
    c.fillStyle = "#4a1c14";
    c.fillRect(cx - 11, base - 4, 22, 4);
    paintSprite(c, LION, LION_COLORS, cx - 10, base - 22);
  }

  // Dietro il cancello della bisca: il denaro delle carte trevigiane, con spada e bastone incrociati
  const COIN_COLORS = { k: "#1c1720", g: "#efb52f", l: "#ffe08a", d: "#b87a14", r: "#c3272b", m: "#861820", b: "#2f6cc4", w: "#fffaf0" };
  const COIN = [
    "......kkkkkkk......",
    "....kklllggggkk....",
    "...kllgrrrrrggdk...",
    "..klgrrrgggrrrgdk..",
    ".klgrwrrgdgrrwrgdk.",
    ".klrwrrrgdgrrrwrdk.",
    "klgrrggrgdgrggrrgdk",
    "klrrrgdggdggdgrrrdk",
    "klrggggdkkkdggggrdk",
    "kgrgdddkbbbkdddgrdk",
    "kgrggggdkbkdggggrdk",
    "kgrrrgdggdggdgrrrdk",
    "kggrrggrgdgrggrrddk",
    ".kgrwrrrgdgrrrwrdk.",
    ".kggrwrrgdgrrwrddk.",
    "..kggrrrgggrrrddk..",
    "...kggdrrrrrdddk...",
    "....kkdddddddkk....",
    "......kkkkkkk......"
  ];
  function paintTavern(c, cx, base) {
    c.save();
    c.beginPath();
    c.arc(cx, base - 23, 11, Math.PI, 0);
    c.lineTo(cx + 11, base);
    c.lineTo(cx - 11, base);
    c.clip();
    // Fondo caldo da osteria, con la luce della lampada
    c.fillStyle = "#3b1518";
    c.fillRect(cx - 11, base - 34, 22, 34);
    c.fillStyle = "#5c2220";
    c.fillRect(cx - 8, base - 31, 16, 26);
    c.fillStyle = "#7d3427";
    c.fillRect(cx - 5, base - 29, 10, 20);
    // Aste in diagonale dietro il denaro: a sinistra la spada, a destra il bastone
    const bar = (side, colors) => {
      for (let i = 0; i < 23; i++) {
        const x = cx - 1 + side * (10 - Math.round(i * 0.9));
        const y = base - 25 + i;
        c.fillStyle = INK;
        c.fillRect(x - 1, y, 5, 1);
        c.fillStyle = colors(i)[0];
        c.fillRect(x, y, 2, 1);
        c.fillStyle = colors(i)[1];
        c.fillRect(x + 2, y, 1, 1);
      }
    };
    bar(1, (i) => (i < 3 || i > 19 ? ["#efb52f", "#b87a14"] : ["#3d9a5b", "#1f6338"]));
    bar(-1, (i) => (i > 18 ? ["#c3272b", "#861820"] : ["#dcebf7", "#7fa3c7"]));
    paintSprite(c, COIN, COIN_COLORS, cx - 9, base - 22);
    c.restore();
  }

  // Dietro il cancello di Bankroll: un palazzo tra le banconote
  const BANK_COLORS = { k: "#1c1720", w: "#fffaf0", s: "#d9cba8", d: "#a8966c", g: "#59b36a", l: "#d6f5d9", o: "#ffd166" };
  const BANK = [
    ".........k.........",
    ".......kkwkk.......",
    ".....kkwwwwwkk.....",
    "...kkwwwwowwwwkk...",
    ".kkwwwwwoowwwwwwkk.",
    "kwwwwwwwwowwwwwwwwk",
    "kkkkkkkkkkkkkkkkkkk",
    ".kwskddkwskddkwsk..",
    ".kwskddkwskddkwsk..",
    ".kwskddkwskddkwsk..",
    ".kwskddkwskddkwsk..",
    ".kwskddkwskddkwsk..",
    ".kwskddkwskddkwsk..",
    "kkkkkkkkkkkkkkkkkkk",
    "ksssssssssssssssssk",
    "kkkkkkkkkkkkkkkkkkk",
    "kgggggggkkkgggggggk",
    "kgglllggkkkgglllggk",
    "kgggggggkkkgggggggk",
    "kkkkkkkkkkkkkkkkkkk"
  ];
  function paintBank(c, cx, base) {
    c.save();
    c.beginPath();
    c.arc(cx, base - 23, 11, Math.PI, 0);
    c.lineTo(cx + 11, base);
    c.lineTo(cx - 11, base);
    c.clip();
    c.fillStyle = "#1f5a7a";
    c.fillRect(cx - 11, base - 34, 22, 34);
    c.fillStyle = "#2f7da3";
    c.fillRect(cx - 9, base - 30, 18, 22);
    paintSprite(c, BANK, BANK_COLORS, cx - 9, base - 22);
    c.restore();
  }

  const GATE_ART = { I: paintLionDen, II: paintPokerRoom, III: paintTavern, IV: paintBank };

  function paintGate(c, gate) {
    const cx = gate.col * TILE_SIZE + 16;
    const base = Math.round(wallFaceY(cx)) + 3;

    c.fillStyle = INK;
    c.fillRect(cx - 16, base - 25, 32, 26);
    c.beginPath();
    c.arc(cx, base - 24, 16, Math.PI, 0);
    c.fill();
    c.fillStyle = STONE[1];
    c.fillRect(cx - 15, base - 24, 30, 24);
    c.beginPath();
    c.arc(cx, base - 24, 15, Math.PI, 0);
    c.fill();
    c.fillStyle = "#1c1412";
    c.fillRect(cx - 11, base - 23, 22, 23);
    c.beginPath();
    c.arc(cx, base - 23, 11, Math.PI, 0);
    c.fill();
    if (gate.open) GATE_ART[gate.num](c, cx, base);
    // Sbarre di ferro (alzate se il gioco è aperto)
    const barH = gate.open ? 7 : 31;
    for (let gx = -9; gx <= 7; gx += 4) {
      c.fillStyle = "#6c757d";
      c.fillRect(cx + gx, base - 31, 2, barH);
      c.fillStyle = "#adb5bd";
      c.fillRect(cx + gx, base - 31, 1, barH);
    }
    if (!gate.open) {
      c.fillStyle = "#495057";
      c.fillRect(cx - 11, base - 20, 22, 2);
      c.fillRect(cx - 11, base - 9, 22, 2);
    }
    // Targa col nome del gioco, larga quanto la scritta
    c.font = "bold 10px monospace";
    c.textAlign = "center";
    const half = Math.ceil(c.measureText(gate.sign).width / 2) + 4;
    c.fillStyle = INK;
    c.fillRect(cx - half - 1, base - 49, half * 2 + 2, 15);
    c.fillStyle = GOLD;
    c.fillRect(cx - half, base - 48, half * 2, 13);
    c.fillStyle = INK;
    c.fillText(gate.sign, cx, base - 38);
  }

  function paintArena() {
    const map = MAPS.colosseo;
    const W = map.layout[0].length * TILE_SIZE;
    const H = map.layout.length * TILE_SIZE;
    const buf = makeBuffer(W, H);
    const c = buf.getContext("2d");

    // Fuori dalle mura il buffer resta trasparente: si vedono i prati e gli alberi di Vallà
    // Muro perimetrale: cornicione chiaro e fascia di archetti in alto
    const outer = ringShape(0);
    const rim = { cx: outer.cx, cy: outer.cy - 4, rx: outer.rx + 14, ry: outer.ry + 14 };
    c.fillStyle = "rgba(0, 0, 0, 0.22)";
    ellipsePath(c, { ...rim, rx: rim.rx + 5, ry: rim.ry + 6 });
    c.fill();
    c.fillStyle = INK;
    ellipsePath(c, { ...rim, rx: rim.rx + 2, ry: rim.ry + 2 });
    c.fill();
    c.fillStyle = STONE[0];
    ellipsePath(c, rim);
    c.fill();
    c.fillStyle = STONE[4];
    ellipsePath(c, { ...rim, rx: rim.rx - 6, ry: rim.ry - 6 });
    c.fill();

    // Gradoni: ogni fila è un'alzata in ombra + una seduta in luce.
    // A nord si vede l'alzata, a sud la fila alta copre quella sotto.
    c.save();
    for (let i = 0; i < RINGS; i++) {
      const e = ringShape(i);
      c.fillStyle = i === 0 ? "#6b5b45" : STONE[4];
      ellipsePath(c, e);
      c.fill();
      ellipsePath(c, e);
      c.clip();
      c.fillStyle = i % 2 ? STONE[2] : STONE[1];
      ellipsePath(c, e, i === 0 ? 14 : STEP_H);
      c.fill();
      c.strokeStyle = STONE[3];
      c.lineWidth = 1;
      ellipsePath(c, e, (i === 0 ? 14 : STEP_H) + 2);
      c.stroke();
    }
    c.restore();

    // Scalinate che dividono i settori
    STAIR_ANGLES.forEach((a) => {
      for (let i = 0; i < RINGS; i++) {
        const p0 = pointOn(ringShape(i), a, i === 0 ? 14 : STEP_H);
        const p1 = i === RINGS - 1 ? pointOn(PODIUM_TOP, a, -5) : pointOn(ringShape(i + 1), a, STEP_H);
        const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
        const nx = (-(p1.y - p0.y) / len) * 6;
        const ny = ((p1.x - p0.x) / len) * 6;
        for (let s = 0; s < 3; s++) {
          const t0 = s / 3;
          const t1 = (s + 1) / 3;
          const ax = p0.x + (p1.x - p0.x) * t0;
          const ay = p0.y + (p1.y - p0.y) * t0;
          const bx = p0.x + (p1.x - p0.x) * t1;
          const by = p0.y + (p1.y - p0.y) * t1;
          c.fillStyle = s % 2 === i % 2 ? "#a2916f" : "#8a7a5c";
          c.beginPath();
          c.moveTo(ax + nx, ay + ny);
          c.lineTo(bx + nx, by + ny);
          c.lineTo(bx - nx, by - ny);
          c.lineTo(ax - nx, ay - ny);
          c.closePath();
          c.fill();
        }
      }
    });

    // Podio: bordo di marmo, faccia del muro (visibile a nord) e sabbia
    c.fillStyle = INK;
    ellipsePath(c, { ...PODIUM_TOP, rx: SAND.rx + 9, ry: SAND.ry + 9 });
    c.fill();
    c.fillStyle = STONE[0];
    ellipsePath(c, { ...PODIUM_TOP, rx: SAND.rx + 7, ry: SAND.ry + 7 });
    c.fill();
    c.save();
    // Il bordo sud copre la parte bassa della sabbia solo di pochi pixel
    c.beginPath();
    c.rect(0, 0, W, PODIUM_TOP.cy);
    c.ellipse(SAND.cx, SAND.cy, SAND.rx + 7, SAND.ry + 7, 0, 0, Math.PI);
    c.rect(SAND.cx - SAND.rx - 7, PODIUM_TOP.cy, SAND.rx * 2 + 14, PODIUM_H);
    c.clip();
    c.fillStyle = STONE[0];
    ellipsePath(c, { ...SAND, rx: SAND.rx + 7, ry: SAND.ry + 7 });
    c.fill();
    c.fillRect(SAND.cx - SAND.rx - 7, PODIUM_TOP.cy, SAND.rx * 2 + 14, PODIUM_H);
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(SAND.cx, SAND.cy, SAND.rx + 8, SAND.ry + 8, 0, 0, Math.PI);
    c.stroke();

    // Faccia del muro a colonne di 1px
    for (let x = SAND.cx - SAND.rx; x < SAND.cx + SAND.rx; x++) {
      const yb = Math.round(wallFaceY(x + 0.5));
      const u = (x + 0.5 - SAND.cx) / SAND.rx;
      const tone = u < -0.5 ? 3 : u < 0.5 ? 2 : 3;
      const yt = yb - PODIUM_H;
      c.fillStyle = STONE[tone];
      c.fillRect(x, yt, 1, PODIUM_H + 1);
      c.fillStyle = STONE[tone + 1];
      c.fillRect(x, yt, 1, 3);
      c.fillRect(x, yt + 14, 1, 1);
      if ((x + 6) % 24 === 0) c.fillRect(x, yt + 3, 1, 11);
      if ((x + 18) % 24 === 0) c.fillRect(x, yt + 15, 1, 10);
      c.fillStyle = "#9e2a2b";
      c.fillRect(x, yb - 6, 1, 6);
    }

    paintSand(c);

    paintCorridor(c, H);

    // Stendardi sul muro, tra un cancello e l'altro
    [5.6, 9.5, 13.5].forEach((col) => {
      const bx = col * TILE_SIZE;
      drawBanner(c, bx - 7, Math.round(wallFaceY(bx)) - PODIUM_H + 3, 14, 21);
    });

    GATES.forEach((gate) => paintGate(c, gate));
    paintTribune(c);

    return buf;
  }

  function paintSand(c) {
    c.save();
    ellipsePath(c, SAND);
    c.clip();
    c.fillStyle = "#e0b675";
    c.fillRect(SAND.cx - SAND.rx, SAND.cy - SAND.ry, SAND.rx * 2, SAND.ry * 2);

    // Chiazze e granelli (stessi colori della sabbia di Vedelago)
    for (let row = 5; row < 14; row++) {
      for (let col = 4; col < 19; col++) {
        const h = hash2D(col, row);
        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;
        if (h < 45) {
          c.fillStyle = "#d3a55f";
          c.fillRect(x + (h % 12) + 2, y + ((h * 3) % 14) + 4, 12, 3);
        }
        if (h % 4 === 0) {
          c.fillStyle = "#b58445";
          c.fillRect(x + 8, y + 20, 3, 2);
          c.fillRect(x + 21, y + 10, 2, 2);
        }
      }
    }

    // Solchi lasciati dal rastrello lungo il bordo
    c.strokeStyle = "#d3a55f";
    c.lineWidth = 2;
    [18, 32].forEach((d) => {
      ellipsePath(c, { ...SAND, rx: SAND.rx - d, ry: SAND.ry - d });
      c.stroke();
    });

    // Ombra del muro sulla sabbia
    c.fillStyle = "rgba(70, 40, 15, 0.22)";
    c.beginPath();
    c.rect(SAND.cx - SAND.rx, SAND.cy - SAND.ry, SAND.rx * 2, SAND.ry * 2);
    c.ellipse(SAND.cx, SAND.cy + 9, SAND.rx, SAND.ry, 0, 0, Math.PI * 2);
    c.fill("evenodd");

    // Cerchio centrale con la stella della compagnia
    const my = SAND.cy + 8;
    [["#8a5a36", 50], ["#f2e8cf", 47], ["#9e2a2b", 41], ["#d3a55f", 36]].forEach(([col, r]) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(SAND.cx, my, r, r * 0.72, 0, 0, Math.PI * 2);
      c.fill();
    });
    c.save();
    c.translate(SAND.cx, my + 1);
    c.scale(1, 0.75);
    drawStar(c, 0, 0, 30, "#8a5a36");
    drawStar(c, 0, 0, 26, GOLD);
    c.restore();
    c.restore();
  }

  // Tunnel d'ingresso a sud, largo 3 caselle
  function paintCorridor(c, H) {
    const { x, w } = CORRIDOR;
    const top = Math.round(SAND.cy + SAND.ry * Math.sqrt(1 - Math.pow(w / 2 / SAND.rx, 2))) - 2;

    c.fillStyle = INK;
    c.fillRect(x - 12, top - 2, w + 24, H - top + 2);
    c.fillStyle = STONE[1];
    c.fillRect(x - 10, top, 10, H - top);
    c.fillRect(x + w, top, 10, H - top);
    c.fillStyle = STONE[3];
    for (let y = top + 10; y < H; y += 12) {
      c.fillRect(x - 10, y, 10, 1);
      c.fillRect(x + w, y, 10, 1);
    }
    // Raccordo sabbia / lastricato
    c.fillStyle = "#e0b675";
    c.fillRect(x, top - 6, w, 14);

    for (let y = top + 6; y < H; y += 16) {
      for (let tx = 0; tx < w; tx += 16) {
        c.fillStyle = (tx / 16 + Math.floor(y / 16)) % 2 ? "#c9bfa8" : "#dfd7c8";
        c.fillRect(x + tx, y, 16, 16);
        c.fillStyle = "#b5aa92";
        c.fillRect(x + tx, y + 15, 16, 1);
        c.fillRect(x + tx + 15, y, 1, 16);
      }
    }
    c.fillStyle = "rgba(0, 0, 0, 0.16)";
    c.fillRect(x, top, 5, H - top);
    c.fillStyle = "rgba(0, 0, 0, 0.30)";
    c.fillRect(x, H - 32, w, 32);

    // Passatoia rossa verso l'uscita, come gli zerbini delle case
    c.fillStyle = RED;
    c.fillRect(x + 36, H - 58, 24, 58);
    c.fillStyle = GOLD;
    c.fillRect(x + 36, H - 58, 2, 58);
    c.fillRect(x + 58, H - 58, 2, 58);
    c.fillRect(x + 36, H - 58, 24, 2);
    c.font = "bold 12px monospace";
    c.textAlign = "center";
    c.fillStyle = "#ffffff";
    c.fillText("▼", x + w / 2, H - 12);
  }

  // Tribuna d'onore sopra il cancello centrale
  function paintTribune(c) {
    const cx = SAND.cx;
    const y = 72;
    c.fillStyle = INK;
    c.fillRect(cx - 42, y - 2, 84, 58);
    c.fillStyle = STONE[2];
    c.fillRect(cx - 40, y, 80, 54);
    c.fillStyle = "#5a0b12";
    c.fillRect(cx - 34, y + 8, 68, 32);
    c.fillStyle = "#8d0d17";
    for (let x = -34; x < 34; x += 8) c.fillRect(cx + x, y + 8, 4, 32);
    // Tenda a festoni
    for (let x = -40; x < 40; x += 16) {
      c.fillStyle = RED;
      c.fillRect(cx + x, y, 16, 8);
      c.beginPath();
      c.arc(cx + x + 8, y + 8, 8, 0, Math.PI);
      c.fill();
      c.fillStyle = GOLD;
      c.fillRect(cx + x + 7, y + 15, 2, 3);
    }
    c.fillStyle = GOLD;
    c.fillRect(cx - 42, y - 3, 84, 3);
    // Trono vuoto
    c.fillStyle = INK;
    c.fillRect(cx - 9, y + 17, 18, 24);
    c.fillStyle = GOLD;
    c.fillRect(cx - 8, y + 18, 16, 22);
    c.fillStyle = RED;
    c.fillRect(cx - 5, y + 21, 10, 12);
    c.fillStyle = "#c99a3a";
    c.fillRect(cx - 8, y + 34, 16, 3);
    // Colonnine e balaustra
    [-40, 34].forEach((ox) => {
      c.fillStyle = STONE[0];
      c.fillRect(cx + ox, y, 6, 54);
      c.fillStyle = STONE[3];
      c.fillRect(cx + ox + 4, y, 2, 54);
    });
    c.fillStyle = STONE[0];
    c.fillRect(cx - 40, y + 40, 80, 4);
    c.fillStyle = STONE[3];
    c.fillRect(cx - 40, y + 44, 80, 10);
    c.fillStyle = STONE[0];
    for (let x = -36; x < 38; x += 8) c.fillRect(cx + x, y + 45, 4, 8);
  }

  // ----------------------------------------
  // 4. PUBBLICO SUGLI SPALTI (ogni spettatore appartiene alla casella in cui sta seduto)
  // ----------------------------------------
  const STAIR_ANGLES = [-2.72, -2.2, -0.94, -0.42, 0.42, 1.02, 2.12, 2.72];
  const CROWD_SHIRTS = ["#ef476f", "#06d6a0", "#4cc9f0", "#ffd166", "#8b44e8", "#ff8c1a", "#f8f9fa", "#3a86ff"];
  const CROWD_HAIR = ["#2b211b", "#6b4e37", "#171414", "#dee2e6", "#8a5a36"];
  const CROWD_SKIN = ["#ffcdb2", "#ffe2cf", "#dfa07c"];

  function buildCrowd() {
    const byTile = {};
    for (let i = 0; i < RINGS; i++) {
      const e = ringShape(i);
      const seats = Math.round((e.rx + e.ry) / 7);
      for (let s = 0; s < seats; s++) {
        const h = hash2D(s * 7 + 3, i * 13 + 5);
        if (h >= 60) continue;
        const a = -Math.PI + ((s + 0.5) / seats) * Math.PI * 2;
        if (STAIR_ANGLES.some((st) => Math.abs(st - a) < 0.075)) continue;
        const p = pointOn(e, a, (i === 0 ? 14 : STEP_H) + 9);
        const col = Math.floor(p.x / TILE_SIZE);
        const row = Math.floor(p.y / TILE_SIZE);
        const top = ringShape(0);
        if (Math.hypot((p.x - top.cx) / (top.rx - 6), (p.y - top.cy) / (top.ry - 4)) > 1) continue;
        // Niente pubblico sopra tribuna d'onore, targhe dei cancelli e corridoio
        if (Math.abs(p.x - SAND.cx) < (p.y > SAND.cy ? 70 : 58) && (p.y < 152 || p.y > SAND.cy)) continue;
        if (GATES.some((g) => g.row && Math.abs(p.x - g.col * TILE_SIZE - 16) < 44 && Math.abs(p.y - g.row * TILE_SIZE + 18) < 26)) continue;
        const inPodium = Math.pow((p.x - SAND.cx) / (SAND.rx + 14), 2) + Math.pow((p.y - PODIUM_TOP.cy) / (SAND.ry + 13), 2) < 1;
        if (inPodium || (p.y > SAND.cy && Math.hypot((p.x - SAND.cx) / (SAND.rx + 16), (p.y - 14 - SAND.cy) / (SAND.ry + 10)) < 1)) continue;
        const key = `${col},${row}`;
        if (!byTile[key]) byTile[key] = [];
        byTile[key].push({
          ox: Math.max(0, Math.min(22, Math.round(p.x - col * TILE_SIZE) - 5)),
          oy: Math.round(p.y - row * TILE_SIZE),
          shirt: CROWD_SHIRTS[(h + s) % CROWD_SHIRTS.length],
          hair: CROWD_HAIR[(h + i) % CROWD_HAIR.length],
          skin: CROWD_SKIN[h % CROWD_SKIN.length],
          back: a > 0,          // chi sta a sud dà le spalle a noi
          fan: h % 5 === 0,     // i più scatenati saltano
          phase: h * 0.7 + s
        });
      }
    }
    return byTile;
  }

  function drawSpectator(p, sx, sy, now) {
    const wave = Math.sin(now / (p.fan ? 170 : 420) + p.phase);
    const lift = p.fan ? Math.round(Math.max(0, wave) * 3) : wave > 0.6 ? 1 : 0;
    const x = sx + p.ox;
    const y = sy + p.oy - 13 - lift;
    ctx.fillStyle = INK;
    ctx.fillRect(x + 1, y, 8, 7);
    ctx.fillRect(x, y + 7, 10, 6);
    ctx.fillStyle = p.back ? p.hair : p.skin;
    ctx.fillRect(x + 2, y + 1, 6, 6);
    ctx.fillStyle = p.hair;
    ctx.fillRect(x + 2, y + 1, 6, 2);
    ctx.fillStyle = p.shirt;
    ctx.fillRect(x + 1, y + 7, 8, 5);
    if (!p.back) {
      ctx.fillStyle = "#111111";
      ctx.fillRect(x + 3, y + 4, 1, 2);
      ctx.fillRect(x + 6, y + 4, 1, 2);
    }
    if (p.fan && lift > 1) {
      ctx.fillStyle = p.skin;
      ctx.fillRect(x, y + 2, 2, 5);
      ctx.fillRect(x + 8, y + 2, 2, 5);
    }
  }

  // ----------------------------------------
  // 5. AGGANCIO AL MOTORE: CASELLE, OGGETTI ANIMATI E INTERAZIONI
  // ----------------------------------------
  let arenaBuf = null;
  let crowd = null;

  const baseDrawTile = drawTile;
  drawTile = function (ch, col, row, sx, sy, map) {
    if (map.id === "colosseo") {
      const fuori = Math.hypot((col + 0.5) / 11.5 - 1, (row + 0.5) / 8.5 - 1) > 0.82;
      if (fuori) baseDrawTile("#", col, row, sx, sy, map);
      if (!arenaBuf) {
        arenaBuf = TIENI(paintArena());
        crowd = buildCrowd();
      }
      ctx.drawImage(arenaBuf, col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE, sx, sy, TILE_SIZE, TILE_SIZE);
      const seated = crowd[`${col},${row}`];
      if (seated) {
        const now = Date.now();
        seated.forEach((p) => drawSpectator(p, sx, sy, now));
      }
      return;
    }

    if (map.id === "piazzale_arena") {
      if (!plazaUnder) paintPlaza();
      drawBiomeBase(col, row, sx, sy, map);
      ctx.drawImage(plazaUnder, col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE, sx, sy, TILE_SIZE, TILE_SIZE);
      return;
    }

    if (ch === "4") drawRockRoad(col, row, sx, sy, map);
    else baseDrawTile(ch, col, row, sx, sy, map);
  };

  // Le parti alte del piazzale e tutto quello che si muove vanno sopra ai personaggi
  if (window.VISUALS && typeof VISUALS.renderWorldEffects === "function") {
    const baseWorldEffects = VISUALS.renderWorldEffects;
    VISUALS.renderWorldEffects = function (c, map, camX, camY, entities) {
      if (map.id === "piazzale_arena") drawPlazaOver(c, camX, camY, Date.now());
      baseWorldEffects.call(VISUALS, c, map, camX, camY, entities);
    };
  }

  // Torce ai lati del portone
  [10, 12].forEach((x, idx) => {
    EXTRA.upsertEntity("piazzale_arena", {
      id: `torcia_arena_${idx}`,
      type: "prop",
      x,
      y: 8,
      draw(c, sx, sy, now) {
        const cx = sx + (idx === 0 ? 20 : 12);
        c.fillStyle = INK;
        c.fillRect(cx - 3, sy + 4, 6, 14);
        c.fillStyle = "#8a5a36";
        c.fillRect(cx - 2, sy + 6, 4, 11);
        c.fillStyle = GOLD;
        c.fillRect(cx - 3, sy + 4, 6, 2);
        drawFlame(c, cx, sy + 4, now, idx * 2.3, 0.95);
        drawFireGlow(c, cx, sy, 34, now, idx * 2.3);
      }
    });
  });

  // Bandiere al vento in cima alla facciata
  [{ x: 8, ox: 12, top: 10 }, { x: 11, ox: 16, top: 14 }].forEach((f, idx) => {
    EXTRA.upsertEntity("piazzale_arena", {
      id: `bandiera_arena_${idx}`,
      type: "prop",
      x: f.x,
      y: 3,
      draw(c, sx, sy, now) {
        const px = sx + f.ox;
        const py = sy + f.top - 18;
        c.fillStyle = INK;
        c.fillRect(px - 1, py, 3, 46);
        c.fillStyle = "#adb5bd";
        c.fillRect(px, py + 1, 1, 44);
        for (let i = 0; i < 18; i++) {
          const wy = Math.round(Math.sin(now / 200 - i * 0.35 + idx) * (i / 9));
          c.fillStyle = INK;
          c.fillRect(px + 2 + i, py + 1 + wy, 1, 13);
          c.fillStyle = RED;
          c.fillRect(px + 2 + i, py + 2 + wy, 1, 11);
        }
        drawStar(c, px + 11, py + 8 + Math.round(Math.sin(now / 200 - 3.15 + idx)), 4.5, GOLD);
        c.fillStyle = GOLD;
        c.fillRect(px - 1, py - 2, 3, 3);
      }
    });
  });

  // Colonne romane attorno al piazzale (alcune spezzate) e cipressi
  function drawColumn(c, sx, sy, broken) {
    const top = broken ? sy + 4 : sy - 22;
    c.fillStyle = "rgba(0, 0, 0, 0.24)";
    c.fillRect(sx + 5, sy + 27, 25, 4);
    c.fillStyle = INK;
    c.fillRect(sx + 9, top, 14, sy + 24 - top);
    c.fillRect(sx + 5, sy + 22, 22, 8);
    c.fillStyle = STONE[2];
    c.fillRect(sx + 10, top + 1, 12, sy + 22 - top);
    c.fillStyle = STONE[0];
    c.fillRect(sx + 11, top + 1, 3, sy + 22 - top);
    c.fillStyle = STONE[4];
    c.fillRect(sx + 16, top + 1, 1, sy + 22 - top);
    c.fillRect(sx + 20, top + 1, 2, sy + 22 - top);
    c.fillStyle = STONE[1];
    c.fillRect(sx + 6, sy + 23, 20, 3);
    c.fillStyle = STONE[3];
    c.fillRect(sx + 6, sy + 26, 20, 3);
    if (broken) {
      // Punta spezzata e un pezzo caduto lì accanto
      c.fillStyle = INK;
      c.fillRect(sx + 9, top - 3, 6, 4);
      c.fillStyle = STONE[0];
      c.fillRect(sx + 10, top - 2, 4, 4);
      c.fillStyle = INK;
      c.fillRect(sx + 23, sy + 22, 9, 8);
      c.fillStyle = STONE[2];
      c.fillRect(sx + 24, sy + 23, 7, 6);
      c.fillStyle = STONE[0];
      c.fillRect(sx + 24, sy + 23, 7, 2);
    } else {
      // Capitello
      c.fillStyle = INK;
      c.fillRect(sx + 5, top - 6, 22, 8);
      c.fillStyle = STONE[0];
      c.fillRect(sx + 6, top - 5, 20, 3);
      c.fillStyle = STONE[3];
      c.fillRect(sx + 8, top - 2, 16, 3);
    }
  }

  function drawCypress(c, sx, sy) {
    c.fillStyle = "rgba(0, 0, 0, 0.22)";
    c.beginPath();
    c.ellipse(sx + 16, sy + 28, 10, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#5c3a21";
    c.fillRect(sx + 14, sy + 20, 5, 9);
    [["#1b3b24", 9, 29], ["#2d6a3e", 7, 26], ["#40914c", 4, 20]].forEach(([col, w, h], i) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(sx + 16 - i, sy - 4, w, h, 0, 0, Math.PI * 2);
      c.fill();
    });
    c.fillStyle = "#6abf59";
    [[12, -16], [13, -6], [11, 4]].forEach(([ox, oy]) => c.fillRect(sx + ox, sy + oy, 3, 5));
  }

  // Statua di Nick: lo sprite vero del gioco, raddoppiato e scolpito nel marmo
  const MARBLE = {
    "#10111a": "#857b69",                       // contorni interni
    "#111111": "#5e574b",                       // occhi
    [NICK_PROFILE.hairColor]: "#a89e8b",
    [NICK_PROFILE.skinColor]: "#f1ebde",
    [NICK_PROFILE.shirtColor]: "#cdc4b1",
    [NICK_PROFILE.pantsColor]: "#b3a996",
    [NICK_PROFILE.shoeColor]: "#ddd5c4"
  };
  let statueBuf = null;

  function paintStatue() {
    const small = makeBuffer(TILE_SIZE, 40);
    const s = small.getContext("2d");
    drawCharacter(0, 8, "down", NICK_PROFILE.shirtColor, NICK_PROFILE.hairColor, false, 0, NICK_PROFILE.hairStyle, "nick", 0, s);
    const img = s.getImageData(0, 0, small.width, small.height);
    for (let i = 0; i < img.data.length; i += 4) {
      if (img.data[i + 3] < 200) {
        img.data[i + 3] = 0;
        continue;
      }
      const rgb = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
      const hex = parseInt((MARBLE[`#${rgb.toString(16).padStart(6, "0")}`] || "#e3dccd").slice(1), 16);
      img.data[i] = hex >> 16;
      img.data[i + 1] = (hex >> 8) & 255;
      img.data[i + 2] = hex & 255;
      img.data[i + 3] = 255;
    }
    s.putImageData(img, 0, 0);

    const buf = makeBuffer(TILE_SIZE * 2, TILE_SIZE * 4);
    const c = buf.getContext("2d");
    c.imageSmoothingEnabled = false;
    const by = buf.height;

    c.fillStyle = "rgba(0, 0, 0, 0.24)";
    c.fillRect(4, by - 6, 60, 5);
    // Piedistallo a gradini
    c.fillStyle = INK;
    c.fillRect(2, by - 12, 58, 10);
    c.fillRect(8, by - 40, 46, 30);
    c.fillRect(4, by - 45, 54, 8);
    c.fillStyle = STONE[3];
    c.fillRect(3, by - 11, 56, 8);
    c.fillRect(9, by - 38, 44, 27);
    c.fillStyle = STONE[1];
    c.fillRect(3, by - 11, 56, 3);
    c.fillRect(9, by - 38, 5, 27);
    c.fillStyle = STONE[4];
    c.fillRect(48, by - 38, 5, 27);
    c.fillStyle = STONE[0];
    c.fillRect(5, by - 44, 52, 4);
    c.fillStyle = STONE[4];
    c.fillRect(5, by - 40, 52, 2);
    // Targa dorata
    c.fillStyle = INK;
    c.fillRect(14, by - 33, 34, 15);
    c.fillStyle = GOLD;
    c.fillRect(15, by - 32, 32, 13);
    c.fillStyle = INK;
    c.font = "bold 11px monospace";
    c.textAlign = "center";
    c.fillText("NICK", 31, by - 22);
    // Nick di marmo: contorno scuro tutto attorno, poi la figura
    const shape = makeBuffer(TILE_SIZE, 40);
    const o = shape.getContext("2d");
    o.drawImage(small, 0, 0);
    o.globalCompositeOperation = "source-in";
    o.fillStyle = INK;
    o.fillRect(0, 0, TILE_SIZE, 40);
    const nx = -1;
    const ny = by - 45 - 72;
    [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([ox, oy]) => {
      c.drawImage(shape, 0, 0, TILE_SIZE, 40, nx + ox, ny + oy, TILE_SIZE * 2, 80);
    });
    c.drawImage(small, 0, 0, TILE_SIZE, 40, nx, ny, TILE_SIZE * 2, 80);
    return buf;
  }

  // Fontane e statua occupano più caselle: ognuna risponde allo stesso modo
  function addPlazaText(id, tiles, speaker, lines) {
    tiles.forEach(([x, y], idx) => {
      EXTRA.upsertEntity("piazzale_arena", {
        id: `${id}_${idx}`,
        type: "invisible",
        x,
        y,
        interact: (game) => game.say(speaker, lines)
      });
    });
  }

  function tileRect(x0, y0, x1, y1) {
    const tiles = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) tiles.push([x, y]);
    }
    return tiles;
  }

  addPlazaText("fontana_nick", tileRect(9, 12, 13, 14), "FONTANA DI NICK", [
    "Targa: «NICK, RE DI VALLÀ. Partì da solo, tornò con tutta la compagnia».",
    "Sguardo fiero, corona in testa, piedi a mollo. Un vero re."
  ]);
  addPlazaText("fontana_ovest", tileRect(2, 7, 4, 8), "FONTANA", [
    "Sul fondo luccicano un po' di monetine. Meglio lasciarle lì: sono desideri di qualcuno."
  ]);
  addPlazaText("fontana_est", tileRect(18, 7, 20, 8), "FONTANA", [
    "Acqua freschissima. Un cartellino dice: «Non è spritz, abbiamo controllato»."
  ]);

  // Colonne e cipressi: solo decorazione, bloccano il passaggio ma non hanno testo
  DECOR.forEach((d, idx) => {
    EXTRA.upsertEntity("piazzale_arena", { id: `${d.kind}_arena_${idx}`, type: "invisible", x: d.x, y: d.y });
  });

  // Legionari di guardia al passaggio: personaggi normali con elmo e lancia sopra
  [
    { y: 9, lines: ["Alt! Chi va là? ...Ah, siete voi. Passate pure.", "Sto qui in piedi da duemila anni. La pausa caffè, mai vista."] },
    { y: 12, lines: ["Benvenuti all'Arena. I leoni d'oro non mordono.", "Quelli dentro, invece, non garantisco."] }
  ].forEach((guard, idx) => {
    EXTRA.addNpc("piazzale_arena", {
      id: `legionario_arena_${idx}`,
      x: 20,
      y: guard.y,
      dir: "down",
      speaker: "LEGIONARIO",
      shirtColor: RED,
      hairColor: GOLD_DARK,
      hairStyle: "parted",
      lines: guard.lines
    });
    EXTRA.patchEntity("piazzale_arena", `legionario_arena_${idx}`, {
      draw(c, sx, sy) {
        [[INK, 7, -3, 18, 9], [GOLD, 8, -2, 16, 7], [GOLD_LIGHT, 9, -2, 5, 2], [INK, 9, -9, 14, 7], ["#ef476f", 10, -8, 12, 5],
          [INK, 27, -10, 3, 40], ["#8a5a36", 28, -6, 1, 36], ["#dfe6ec", 27, -13, 3, 8]]
          .forEach(([color, dx, dy, w, h]) => box(c, color, sx + dx, sy + dy, w, h));
      }
    });
  });

  // Cartelli: uno a Vallà all'imbocco della stradina, uno davanti al Colosseo
  EXTRA.upsertEntity("valla", {
    id: "cartello_stradina_arena",
    type: "sign",
    x: 8,
    y: 13,
    interact: (game) => {
      game.say("STRADINA DI ROCCE", [
        "Cartello: ARENA -> avanti a Ovest.",
        "Sotto qualcuno ha aggiunto a penna: «portatevi le ginocchiere»."
      ]);
    }
  });

  EXTRA.upsertEntity("piazzale_arena", {
    id: "cartello_arena",
    type: "sign",
    x: 16,
    y: 12,
    interact: (game) => {
      game.say("ARENA DI VALLÀ", [
        "Un Colosseo in mezzo ai campi di Vallà. Il Comune giura che i permessi ci sono.",
        "Entrata libera dal portone. L'uscita con dignità non è garantita."
      ]);
    }
  });

  // Bracieri sulla sabbia e davanti al portone (solo decorazione: niente testo da leggere)
  [
    ...[{ x: 9, y: 6 }, { x: 13, y: 6 }, { x: 7, y: 11 }, { x: 15, y: 11 }].map((b) => ({ ...b, map: "colosseo" })),
    ...PLAZA_BRAZIERS.map((b) => ({ ...b, map: "piazzale_arena" }))
  ].forEach((b, idx) => {
    EXTRA.upsertEntity(b.map, {
      id: `braciere_arena_${idx}`,
      type: "prop",
      x: b.x,
      y: b.y,
      draw(c, sx, sy, now) {
        c.fillStyle = "rgba(0, 0, 0, 0.25)";
        c.fillRect(sx + 6, sy + 27, 20, 4);
        c.fillStyle = INK;
        c.fillRect(sx + 6, sy + 11, 20, 8);
        c.fillRect(sx + 12, sy + 18, 8, 9);
        c.fillRect(sx + 8, sy + 26, 16, 4);
        c.fillStyle = "#8a5a36";
        c.fillRect(sx + 7, sy + 12, 18, 6);
        c.fillRect(sx + 13, sy + 18, 6, 8);
        c.fillRect(sx + 9, sy + 27, 14, 2);
        c.fillStyle = GOLD;
        c.fillRect(sx + 7, sy + 12, 18, 2);
        drawFlame(c, sx + 16, sy + 12, now, idx * 1.7, 1.25);
        drawFireGlow(c, sx + 16, sy + 8, 44, now, idx * 1.7);
      }
    });
  });

  // Cancelli dei minigiochi: I = la corsa "Ai Leoni!" (minigame_corsa.js), II = poker (minigame_poker.js),
  // III = la Bisca (minigame_bisca.js), IV = Bankroll (minigame_bankroll.js). Per una sfida nuova basta
  // EXTRA.setInteract("colosseo", "cancello_arena_1", (game) => { ... })
  const GATE_LINES = {
    I: "Dietro le sbarre qualcuno sta tirando a lucido qualcosa. O qualcuno.",
    II: "Il cancello più importante, proprio sotto al trono vuoto. Qui si farà sul serio.",
    III: "Si sente un rumore strano. Meglio non chiedere.",
    IV: "Qualcuno sta contando dei soldi. Ad alta voce."
  };

  GATES.forEach((gate) => {
    EXTRA.upsertEntity("colosseo", {
      id: gate.id,
      type: "invisible",
      x: gate.col,
      y: gate.row || 5,
      interact: (game) => {
        game.say(`CANCELLO ${gate.num}`, [
          GATE_LINES[gate.num],
          "Per adesso è chiuso. La sfida non è ancora pronta!"
        ]);
      }
    });
  });
})();
