// ==========================================
// EXTRA/COLOSSEO.JS - Arena di Vallà (stradina di rocce + piazzale col Colosseo + interno)
// Base ed estetica: i minigiochi si agganceranno ai 3 cancelli (vedi sezione 5)
// Mappe e portali stanno in data.js (piazzale_arena e colosseo), qui ci sono grafica e interazioni
// ==========================================
(function () {
  if (!window.EXTRA || typeof MAPS === "undefined" || !MAPS.colosseo || !MAPS.piazzale_arena) return;

  // ----------------------------------------
  // 1. CONFIGURAZIONE E PALETTE
  // ----------------------------------------
  // Facciata al centro del piazzale: 9x6 caselle (x=10..18, y=6..11), portone al centro in basso
  const FACADE = { col: 10, row: 6, cols: 9, rows: 6 };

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
    { id: "cancello_arena_1", num: "I", col: 7, open: true },
    { id: "cancello_arena_2", num: "II", col: 11, open: true },
    { id: "cancello_arena_3", num: "III", col: 15 }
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

    // Blocchi caduti ai piedi del lato crollato
    [[236, 181, 11, 7], [250, 176, 14, 10], [266, 181, 9, 6]].forEach(([bx, by, bw, bh]) => {
      c.fillStyle = INK;
      c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = STONE[2];
      c.fillRect(bx, by, bw, bh);
      c.fillStyle = STONE[0];
      c.fillRect(bx, by, bw, 2);
    });

    // Crepe ed edera
    c.fillStyle = STONE[4];
    [[93, 62], [94, 64], [93, 67], [95, 69], [193, 107], [194, 109], [193, 112]].forEach(([x, y]) => c.fillRect(x, y, 1, 3));
    [[10, 152], [15, 159], [9, 164], [18, 168], [26, 172], [13, 144], [22, 163], [205, 175], [214, 171], [221, 175], [212, 164]].forEach(([x, y], i) => {
      c.fillStyle = "#2d6a3e";
      c.fillRect(x, y, 6, 5);
      c.fillStyle = i % 2 ? "#6abf59" : "#40914c";
      c.fillRect(x + 1, y, 3, 3);
    });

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

  // Lastricato antico: lastroni irregolari consumati, col bordo che si perde nell'erba.
  // Il buffer copre le caselle x=8..20, y=9..16 del piazzale
  const PAVING = { col: 8, row: 9, cols: 13, rows: 8 };
  const SLABS = ["#cfc0a0", "#c2b291", "#d8cbb0", "#b8a785", "#c9b697"];
  const SLAB_W = 30;
  const SLAB_H = 23;

  function paintPaving() {
    const W = PAVING.cols * TILE_SIZE;
    const H = PAVING.rows * TILE_SIZE;
    const buf = makeBuffer(W, H);
    const c = buf.getContext("2d");

    // Una lastra per ogni cella di una griglia storta: centro spostato a caso, sempre uguale
    const cache = {};
    const slab = (i, j) => {
      const key = `${i},${j}`;
      if (cache[key]) return cache[key];
      const h1 = hash2D(i * 5 + 11, j * 3 + 7);
      const h2 = hash2D(i * 3 + 23, j * 7 + 5);
      const x = (i + 0.18 + (h1 / 100) * 0.64) * SLAB_W;
      const y = (j + 0.18 + (h2 / 100) * 0.64) * SLAB_H;
      // Bordi ondulati e diversi su ogni lato
      const left = 34 + Math.sin(y / 21) * 13 + (h2 % 17);
      const right = 362 + Math.sin(y / 17 + 1) * 12 - (h1 % 15);
      const bottom = 219 + Math.sin(x / 47 + 1) * 9 + Math.sin(x / 19) * 5 - (h2 % 9);
      const inside = x > left && x < right && y > 58 && y < bottom;
      const nearEdge = x < left + 24 || x > right - 24 || y > bottom - 18;
      const lost = (nearEdge && h1 % 5 === 0) || h2 === 37;
      cache[key] = { key, x, y, h: h1 + h2, on: inside && !lost };
      return cache[key];
    };

    const nearest = (px, py) => {
      const gi = Math.floor(px / SLAB_W);
      const gj = Math.floor(py / SLAB_H);
      let first = null;
      let d1 = Infinity;
      let d2 = Infinity;
      for (let j = gj - 1; j <= gj + 1; j++) {
        for (let i = gi - 1; i <= gi + 1; i++) {
          const s = slab(i, j);
          const d = Math.hypot(px - s.x, (py - s.y) * 1.3);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            first = s;
          } else if (d < d2) {
            d2 = d;
          }
        }
      }
      return { s: first, gap: d2 - d1 };
    };

    // Ogni pixel si calcola una volta sola, poi si confronta coi vicini
    const grid = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) grid.push(nearest(x, y));
    }
    const at = (x, y) => grid[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const { s, gap } = at(x, y);
        if (!s.on) continue;
        const up = at(x - 1, y - 2);
        const down = at(x + 1, y + 2);
        if (gap < 2.2) c.fillStyle = "#85754f";
        else if (down.gap < 2.2 || down.s !== s) c.fillStyle = "#a08e6c";
        else if (up.gap < 2.2 || up.s !== s) c.fillStyle = "#e6dcc3";
        else c.fillStyle = SLABS[s.h % SLABS.length];
        c.fillRect(x, y, 1, 1);
      }
    }

    // Crepe, scheggiature, muschio e ciuffi d'erba cresciuti tra le lastre
    for (let i = 0; i < 120; i++) {
      const x = (i * 97 + 31) % W;
      const y = (i * 53 + 61) % H;
      const { s, gap } = at(x, y);
      if (!s.on) continue;
      if (gap < 5) {
        c.fillStyle = "#56a142";
        c.fillRect(x, y, 3, 2);
        c.fillStyle = "#488f36";
        c.fillRect(x + 1, y - 2, 1, 3);
      } else if (i % 3 === 0) {
        c.fillStyle = "#a08e6c";
        c.fillRect(x, y, 4, 1);
        c.fillRect(x + 3, y + 1, 1, 3);
        c.fillRect(x + 4, y + 3, 3, 1);
      } else {
        c.fillStyle = "#ab9a77";
        c.fillRect(x, y, 2, 1);
      }
    }
    return buf;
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

  // Dietro il Cancello II si intravede il tavolo da poker sotto la lampada
  function paintPokerRoom(c, cx, base) {
    c.fillStyle = "#4a1d22";
    c.fillRect(cx - 11, base - 24, 22, 24);
    c.fillStyle = "#7d2b22";
    c.fillRect(cx - 7, base - 24, 14, 16);
    c.fillStyle = "#ffe08a";
    c.fillRect(cx - 3, base - 21, 6, 2);
    c.fillStyle = "#5b3220";
    c.fillRect(cx - 10, base - 9, 20, 7);
    c.fillStyle = "#1b9e77";
    c.fillRect(cx - 9, base - 9, 18, 4);
    c.fillStyle = "#fdfaf0";
    c.fillRect(cx - 4, base - 12, 4, 5);
    c.fillRect(cx + 1, base - 12, 4, 5);
    c.fillStyle = "#d62845";
    c.fillRect(cx - 3, base - 11, 2, 2);
    c.fillStyle = "#1b1d2b";
    c.fillRect(cx + 2, base - 11, 2, 2);
  }

  // Dietro il Cancello I il buio, due occhi e una criniera che aspettano
  function paintLionDen(c, cx, base) {
    c.fillStyle = "#3a1712";
    c.fillRect(cx - 11, base - 24, 22, 24);
    c.fillStyle = "#5b2414";
    c.fillRect(cx - 11, base - 5, 22, 5);
    c.fillStyle = "#7d421c";
    c.fillRect(cx - 8, base - 19, 16, 16);
    c.fillRect(cx - 6, base - 21, 12, 19);
    c.fillStyle = "#e0a044";
    c.fillRect(cx - 5, base - 17, 10, 11);
    c.fillStyle = "#f6ddb0";
    c.fillRect(cx - 3, base - 10, 6, 5);
    c.fillStyle = "#ffe08a";
    c.fillRect(cx - 4, base - 15, 3, 3);
    c.fillRect(cx + 1, base - 15, 3, 3);
    c.fillStyle = "#1b1420";
    c.fillRect(cx - 3, base - 14, 1, 2);
    c.fillRect(cx + 2, base - 14, 1, 2);
    c.fillRect(cx - 1, base - 10, 2, 2);
  }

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
    if (gate.open) (gate.num === "I" ? paintLionDen : paintPokerRoom)(c, cx, base);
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
    // Targa col numero romano
    c.fillStyle = INK;
    c.fillRect(cx - 12, base - 48, 24, 13);
    c.fillStyle = GOLD;
    c.fillRect(cx - 11, base - 47, 22, 11);
    c.fillStyle = INK;
    c.font = "bold 10px monospace";
    c.textAlign = "center";
    c.fillText(gate.num, cx, base - 38);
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
    [5.6, 9.5, 13.5, 17.4].forEach((col) => {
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
  let facadeBuf = null;
  let pavingBuf = null;
  let arenaBuf = null;
  let crowd = null;

  function drawPaving(col, row, sx, sy) {
    const pc = col - PAVING.col;
    const pr = row - PAVING.row;
    if (pc < 0 || pr < 0 || pc >= PAVING.cols || pr >= PAVING.rows) return;
    if (!pavingBuf) pavingBuf = paintPaving();
    ctx.drawImage(pavingBuf, pc * TILE_SIZE, pr * TILE_SIZE, TILE_SIZE, TILE_SIZE, sx, sy, TILE_SIZE, TILE_SIZE);
  }

  const baseDrawTile = drawTile;
  drawTile = function (ch, col, row, sx, sy, map) {
    if (map.id === "colosseo") {
      const fuori = Math.hypot((col + 0.5) / 11.5 - 1, (row + 0.5) / 8.5 - 1) > 0.82;
      if (fuori) baseDrawTile("#", col, row, sx, sy, map);
      if (!arenaBuf) {
        arenaBuf = paintArena();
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

    const fc = col - FACADE.col;
    const fr = row - FACADE.row;
    if (map.id === "piazzale_arena" && fc >= 0 && fc < FACADE.cols && fr >= 0 && fr < FACADE.rows) {
      if (!facadeBuf) facadeBuf = paintFacade();
      drawBiomeBase(col, row, sx, sy, map);
      drawPaving(col, row, sx, sy);
      ctx.drawImage(facadeBuf, fc * TILE_SIZE, fr * TILE_SIZE, TILE_SIZE, TILE_SIZE, sx, sy, TILE_SIZE, TILE_SIZE);
      return;
    }

    if (ch === "4") {
      drawRockRoad(col, row, sx, sy, map);
    } else {
      baseDrawTile(ch, col, row, sx, sy, map);
    }
    if (map.id === "piazzale_arena") {
      drawPaving(col, row, sx, sy);
      drawTallParts(col, row, sx, sy);
    }
  };

  // Torce ai lati del portone
  [13, 15].forEach((x, idx) => {
    EXTRA.upsertEntity("piazzale_arena", {
      id: `torcia_arena_${idx}`,
      type: "prop",
      x,
      y: 11,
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
  [{ x: 11, ox: 12, top: 10 }, { x: 14, ox: 16, top: 14 }].forEach((f, idx) => {
    EXTRA.upsertEntity("piazzale_arena", {
      id: `bandiera_arena_${idx}`,
      type: "prop",
      x: f.x,
      y: 6,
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

  const DECOR = [
    { kind: "colonna", x: 9, y: 12 }, { kind: "colonna", x: 19, y: 12 },
    { kind: "rotta", x: 9, y: 16 }, { kind: "colonna", x: 19, y: 16 },
    { kind: "rotta", x: 24, y: 12 }, { kind: "colonna", x: 24, y: 8 }, { kind: "colonna", x: 20, y: 8 },
    { kind: "rotta", x: 3, y: 9 }, { kind: "colonna", x: 4, y: 13 },
    { kind: "cipresso", x: 8, y: 8 }, { kind: "cipresso", x: 2, y: 12 },
    { kind: "cipresso", x: 20, y: 11 }, { kind: "cipresso", x: 26, y: 8 }, { kind: "cipresso", x: 26, y: 13 },
    { kind: "cipresso", x: 11, y: 17 }, { kind: "cipresso", x: 14, y: 18 }, { kind: "cipresso", x: 17, y: 17 }
  ];

  // Gli oggetti alti sporgono sulle caselle sopra la base: quella parte si disegna anche
  // insieme alle caselle, così non sparisce quando la base è fuori dallo schermo
  const tallParts = {};
  function addTallPart(x, y, dx, dy, draw) {
    const key = `${x + dx},${y + dy}`;
    if (!tallParts[key]) tallParts[key] = [];
    tallParts[key].push({ dx, dy, draw });
  }

  function drawTallParts(col, row, sx, sy) {
    const parts = tallParts[`${col},${row}`];
    if (!parts) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.clip();
    parts.forEach((p) => p.draw(ctx, sx - p.dx * TILE_SIZE, sy - p.dy * TILE_SIZE));
    ctx.restore();
  }

  // Statua di Nick: lo sprite vero del gioco, raddoppiato e scolpito nel marmo
  const STATUE = { x: 6, y: 13 };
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
    // Corona d'alloro dorata sopra il ciuffo
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "#c99a3a";
      c.fillRect(14 + i * 6, ny + 20 + (i % 2) * 2, 5, 4);
      c.fillStyle = GOLD;
      c.fillRect(14 + i * 6, ny + 20 + (i % 2) * 2, 4, 2);
    }
    return buf;
  }

  function drawStatue(c, sx, sy) {
    if (!statueBuf) statueBuf = paintStatue();
    c.drawImage(statueBuf, sx, sy + TILE_SIZE - statueBuf.height);
  }

  // Occupa 2 caselle: ognuna ridisegna solo la sua metà, sopra a chi ci passa dietro
  [0, 1].forEach((half) => {
    EXTRA.upsertEntity("piazzale_arena", {
      id: `statua_nick_${half}`,
      type: "prop",
      x: STATUE.x + half,
      y: STATUE.y,
      draw(c, sx, sy) {
        c.beginPath();
        c.rect(sx, sy - TILE_SIZE * 3, TILE_SIZE, TILE_SIZE * 4);
        c.clip();
        drawStatue(c, sx - half * TILE_SIZE, sy);
      },
      interact: (game) => {
        game.say("STATUA DI NICK", [
          "Targa: «A Nick, che quando la compagnia sparisce va a riprendersela uno per uno».",
          "Il ciuffo è venuto identico. Sull'altezza lo scultore è stato generoso."
        ]);
      }
    });
    for (let dy = -3; dy < 0; dy++) addTallPart(STATUE.x, STATUE.y, half, dy, drawStatue);
  });

  DECOR.forEach((d, idx) => {
    const isTree = d.kind === "cipresso";
    const drawDecor = (c, sx, sy) => {
      if (isTree) drawCypress(c, sx, sy);
      else drawColumn(c, sx, sy, d.kind === "rotta");
    };
    addTallPart(d.x, d.y, 0, -1, drawDecor);
    if (isTree) addTallPart(d.x, d.y, 0, -2, drawDecor);
    EXTRA.upsertEntity("piazzale_arena", {
      id: `${d.kind}_arena_${idx}`,
      type: "prop",
      x: d.x,
      y: d.y,
      draw: drawDecor,
      interact: isTree ? undefined : (game) => {
        game.say("COLONNA ROMANA", [
          d.kind === "rotta"
            ? "Spezzata a metà. Tempo, intemperie o qualcuno in retromarcia: non si saprà mai."
            : "Marmo vero, sembra. Se bussi suona un po' di cartongesso."
        ]);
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
    y: 13,
    interact: (game) => {
      game.say("ARENA DI VALLÀ", [
        "Un Colosseo in mezzo ai campi di Vallà. Il Comune giura che i permessi ci sono.",
        "Entrata libera dal portone. L'uscita con dignità non è garantita."
      ]);
    }
  });

  // Bracieri sulla sabbia (solo decorazione: niente testo da leggere)
  [{ x: 9, y: 6 }, { x: 13, y: 6 }, { x: 7, y: 11 }, { x: 15, y: 11 }].forEach((b, idx) => {
    EXTRA.upsertEntity("colosseo", {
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

  // Cancelli dei minigiochi: I = la corsa "Ai Leoni!" (minigame_corsa.js), II = poker (minigame_poker.js), il III è chiuso. Quando arriva una sfida basta
  // EXTRA.setInteract("colosseo", "cancello_arena_1", (game) => { ... })
  const GATE_LINES = {
    I: "Dietro le sbarre qualcuno sta tirando a lucido qualcosa. O qualcuno.",
    II: "Il cancello più importante, proprio sotto al trono vuoto. Qui si farà sul serio.",
    III: "Si sente un rumore strano. Meglio non chiedere."
  };

  GATES.forEach((gate) => {
    EXTRA.upsertEntity("colosseo", {
      id: gate.id,
      type: "invisible",
      x: gate.col,
      y: 5,
      interact: (game) => {
        game.say(`CANCELLO ${gate.num}`, [
          GATE_LINES[gate.num],
          "Per adesso è chiuso. La sfida non è ancora pronta!"
        ]);
      }
    });
  });
})();
