// ==========================================
// EXTRA/JACKERS_GRAFICA.JS - Time Jackers: muri con lo spessore, arredi, Cristiani e oggetti
// Il finto 3D è semplice: ogni muro ha un tetto spostato in su e una facciata davanti.
// Pavimenti e muri si disegnano una volta sola per piano, poi si copiano riga per riga
// così chi passa dietro un muro resta coperto.
// ==========================================
(function () {
  if (!window.JACKERS_MAPPE || !window.JACKERS || typeof drawCharacter !== "function") return;

  const T = 28;        // lato di una casella sullo schermo
  const H = 18;        // altezza dei muri
  const S = 2;         // punti veri per ogni punto del gioco
  const TAU = Math.PI * 2;
  const INK = "#0b0b14";
  const GOLD = "#ffd166";
  const M = JACKERS_MAPPE;

  const noise = (x, y, n = 1) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };

  function box(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  // Parallelepipedo visto dall'alto: tetto chiaro, davanti scuro, bordo netto
  function block(c, x, y, w, d, h, top, face) {
    box(c, x - 1, y - h - 1, w + 2, d + h + 2, INK);
    box(c, x, y - h, w, d, top);
    box(c, x, y - h + d, w, h, face);
    box(c, x, y - h, w, 1, "rgba(255,255,255,0.28)");
    box(c, x, y + d - 2, w, 2, "rgba(0,0,0,0.25)");
  }

  function glow(c, x, y, r, color, alpha) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = alpha;
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  }

  // ----------------------------------------
  // 1. ASPETTO DELLE STANZE
  // ----------------------------------------
  // kind: slab = lastre, check = scacchi, wood = assi, metal = lamiere, tile = piastrelle, soil = terra
  const LOOKS = {
    sagrato: { kind: "slab", a: "#4a5068", b: "#434960", neon: "#4cc9f0" },
    navata: { kind: "check", a: "#5a4a72", b: "#46395c", neon: "#c77dff", rug: "#8f2743" },
    altare: { kind: "check", a: "#6d4a63", b: "#583a51", neon: GOLD, rug: "#8f2743" },
    sacrestia: { kind: "wood", a: "#6b4a3a", b: "#5c3e30", neon: "#ff9e00" },
    canonica: { kind: "wood", a: "#5d4a44", b: "#4f3e39", neon: "#ff9e00" },
    cappella: { kind: "check", a: "#3f5b72", b: "#334b5f", neon: "#4cc9f0" },
    campanile: { kind: "slab", a: "#575562", b: "#4c4a57", neon: "#ef476f" },
    cripta: { kind: "slab", a: "#454b52", b: "#3b4047", neon: "#ef476f" },
    erba: { kind: "soil", a: "#3c5a3f", b: "#335037", neon: "#06d6a0" },
    corridoio: { kind: "metal", a: "#4a525c", b: "#424a53", neon: "#ffd166" },
    magazzino: { kind: "metal", a: "#56504a", b: "#4c4741", neon: "#ff9e00" },
    cocaina: { kind: "tile", a: "#8fa3b5", b: "#8296a9", neon: "#4cc9f0" },
    caldaia: { kind: "metal", a: "#5e4640", b: "#523c37", neon: "#ff5d2e" },
    portineria: { kind: "tile", a: "#6a6259", b: "#5f574f", neon: "#ffd166" },
    garage: { kind: "slab", a: "#4b4e55", b: "#44474e", neon: "#ef476f" },
    cantina: { kind: "slab", a: "#54483f", b: "#4a3f37", neon: "#ff9e00" },
    atrio: { kind: "check", a: "#5e5a66", b: "#514d59", neon: "#4cc9f0" },
    ufficio: { kind: "tile", a: "#4d5f6b", b: "#45565f", neon: "#4cc9f0" },
    riunioni: { kind: "wood", a: "#64503f", b: "#574536", neon: "#ffd166" },
    mensa: { kind: "check", a: "#6f6a55", b: "#605b49", neon: "#06d6a0" },
    piano: { kind: "tile", a: "#575b66", b: "#4d515c", neon: "#ef476f" },
    openspace: { kind: "tile", a: "#4f5968", b: "#47505e", neon: "#4cc9f0" },
    archivio: { kind: "wood", a: "#5b4c42", b: "#4e4138", neon: "#ff9e00" },
    terrazza: { kind: "slab", a: "#3d4358", b: "#373d50", neon: "#c77dff" },
    loft: { kind: "wood", a: "#6d5040", b: "#5e4436", neon: "#ff70a6" },
    serra: { kind: "soil", a: "#3e5c45", b: "#36523d", neon: "#06d6a0" }
  };
  const WALLS = {
    chiesa: { 0: ["#353a55", "#666b8d", "#4d5273"], "-1": ["#1f2e35", "#486067", "#35494f"] },
    palazzo: { 0: ["#39333f", "#726570", "#574c56"], 1: ["#333c48", "#67747f", "#4d5963"], 2: ["#2c2f45", "#5f6282", "#474a67"] }
  };

  function paintFloorCell(c, look, x, y) {
    const px = x * T;
    const py = y * T;
    const n = noise(x, y);
    if (look.kind === "check") {
      box(c, px, py, T, T, look.a);
      box(c, px, py, T / 2, T / 2, look.b);
      box(c, px + T / 2, py + T / 2, T / 2, T / 2, look.b);
    } else if (look.kind === "wood") {
      box(c, px, py, T, T, look.a);
      for (let i = 0; i < 4; i++) {
        box(c, px, py + i * 7, T, 1, "rgba(0,0,0,0.28)");
        if ((i + x) % 2) box(c, px, py + i * 7 + 1, T, 6, look.b);
        box(c, px + Math.floor(noise(x, y, i + 2) * 22), py + i * 7, 1, 7, "rgba(0,0,0,0.25)");
      }
    } else if (look.kind === "metal") {
      box(c, px, py, T, T, (x + y) % 2 ? look.a : look.b);
      box(c, px, py, T, 1, "rgba(255,255,255,0.08)");
      box(c, px, py + T - 1, T, 1, "rgba(0,0,0,0.3)");
      [[3, 3], [T - 5, 3], [3, T - 5], [T - 5, T - 5]].forEach(([a, b]) => box(c, px + a, py + b, 2, 2, "rgba(0,0,0,0.25)"));
    } else if (look.kind === "tile") {
      box(c, px, py, T, T, look.a);
      if (n > 0.6) box(c, px, py, T / 2, T / 2, look.b);
      box(c, px, py, T, 1, "rgba(0,0,0,0.2)");
      box(c, px, py + T / 2, T, 1, "rgba(0,0,0,0.12)");
      box(c, px, py, 1, T, "rgba(0,0,0,0.2)");
      box(c, px + T / 2, py, 1, T, "rgba(0,0,0,0.12)");
    } else if (look.kind === "soil") {
      box(c, px, py, T, T, (x + y) % 2 ? look.a : look.b);
      for (let i = 0; i < 4; i++) box(c, px + noise(x, y, i) * 24, py + noise(y, x, i) * 24, 3, 2, i % 2 ? "rgba(0,0,0,0.2)" : "rgba(190,255,190,0.14)");
    } else {
      box(c, px, py, T, T, n > 0.5 ? look.a : look.b);
      box(c, px, py, T, 1, "rgba(0,0,0,0.25)");
      box(c, px + (y % 2 ? 0 : T / 2), py, 1, T, "rgba(0,0,0,0.25)");
      if (n > 0.86) {
        box(c, px + 7, py + 9, 7, 1, "rgba(0,0,0,0.35)");
        box(c, px + 13, py + 10, 1, 6, "rgba(0,0,0,0.35)");
      }
    }
    // macchie e cartacce qua e là
    if (n > 0.93) box(c, px + 8, py + 14, 10, 6, "rgba(0,0,0,0.16)");
  }

  // ----------------------------------------
  // 2. ARREDI
  // ----------------------------------------
  const PAINT = {
    panca(c, x, y) {
      block(c, x, y + 8, T, 6, 9, "#7d5539", "#54371f");
      block(c, x, y + 17, T, 6, 5, "#8f6444", "#5e3f27");
    },
    altare(c, x, y) {
      block(c, x, y + 6, T, 14, 10, "#e9e2d0", "#b9ac92");
      box(c, x, y + 11, T, 3, "#b5305a");
      box(c, x + 12, y - 10, 3, 8, GOLD);
      box(c, x + 9, y - 8, 9, 2, GOLD);
    },
    cassa(c, x, y) {
      block(c, x + 3, y + 7, 22, 17, 13, "#a17a4c", "#75552f");
      box(c, x + 3, y + 1, 22, 2, "#7d5b34");
      box(c, x + 12, y - 6, 3, 30, "rgba(0,0,0,0.2)");
    },
    tavolo(c, x, y) {
      block(c, x + 1, y + 6, 26, 15, 9, "#8a8f9c", "#575b67");
      box(c, x + 6, y + 1, 7, 5, "#e9ecef");
      box(c, x + 17, y + 3, 4, 4, "#ef476f");
    },
    scrivania(c, x, y) {
      block(c, x + 1, y + 6, 26, 15, 9, "#93714f", "#604629");
      box(c, x + 6, y - 9, 14, 11, INK);
      box(c, x + 7, y - 8, 12, 8, "#1c4a5c");
      box(c, x + 8, y - 6, 7, 1, "#4cc9f0");
      box(c, x + 8, y - 4, 4, 1, "#06d6a0");
    },
    divano(c, x, y) {
      block(c, x, y + 5, T, 8, 15, "#6a3d6b", "#4a294c");
      block(c, x, y + 14, T, 10, 6, "#8b5290", "#5d3561");
    },
    vaso(c, x, y) {
      block(c, x + 8, y + 12, 12, 9, 7, "#a3552f", "#743a1e");
    },
    pianta(c, x, y) {
      block(c, x + 2, y + 10, 24, 14, 8, "#4a3426", "#6e4a33");
      plant(c, x + 9, y + 9, 1);
      plant(c, x + 19, y + 12, 0.9);
    },
    banco(c, x, y) {
      block(c, x + 1, y + 6, 26, 16, 10, "#d6dee6", "#98a5b3");
      box(c, x + 5, y - 5, 4, 7, "#a9e4f5");
      box(c, x + 6, y - 8, 2, 3, "#e0fbfc");
      box(c, x + 14, y - 1, 9, 3, "#ffffff");
    },
    macerie(c, x, y) {
      block(c, x + 3, y + 12, 13, 10, 8, "#8b8792", "#5d5a66");
      block(c, x + 14, y + 15, 11, 8, 5, "#9d99a5", "#6b6775");
      box(c, x + 9, y + 1, 2, 6, "#c06c3e");
    },
    barile(c, x, y) {
      box(c, x + 5, y - 3, 18, 27, INK);
      box(c, x + 6, y + 3, 16, 20, "#c79a1c");
      box(c, x + 6, y + 3, 4, 20, "#e8bd3c");
      box(c, x + 6, y + 10, 16, 2, "#7a5b0d");
      box(c, x + 6, y + 17, 16, 2, "#7a5b0d");
      c.fillStyle = "#f3d468";
      c.beginPath();
      c.ellipse(x + 14, y + 2, 8, 4, 0, 0, TAU);
      c.fill();
    },
    auto(c, x, y) {
      block(c, x, y + 5, T, 18, 9, "#8c2f39", "#5e1d26");
      box(c, x + 3, y + 2, T - 6, 7, "#27465a");
      box(c, x + 3, y + 19, 7, 5, INK);
      box(c, x + 18, y + 19, 7, 5, INK);
    },
    colonna(c, x, y) {
      block(c, x + 3, y + 16, 22, 10, 4, "#9a93ab", "#6b6580");
      box(c, x + 5, y - 17, 18, 36, INK);
      box(c, x + 6, y - 16, 16, 34, "#87809b");
      box(c, x + 7, y - 16, 4, 34, "#aaa3bd");
      box(c, x + 17, y - 16, 4, 34, "#655f79");
      block(c, x + 3, y - 14, 22, 9, 4, "#a8a1ba", "#746d8a");
    },
    armadio(c, x, y) {
      block(c, x + 1, y + 13, 26, 11, 27, "#775038", "#5a3a26");
      box(c, x + 13, y - 1, 1, 23, INK);
      box(c, x + 10, y + 9, 2, 3, GOLD);
      box(c, x + 16, y + 9, 2, 3, GOLD);
    },
    confessionale(c, x, y) {
      block(c, x + 1, y + 12, 26, 12, 30, "#6b4630", "#4d3020");
      box(c, x + 5, y - 3, 18, 24, "#5e1d2c");
      for (let i = 0; i < 4; i++) box(c, x + 6 + i * 5, y - 3, 2, 24, "#8b2a41");
      box(c, x + 13, y - 14, 2, 7, GOLD);
      box(c, x + 11, y - 12, 6, 2, GOLD);
    },
    scaffale(c, x, y) {
      block(c, x, y + 13, T, 11, 27, "#6d727e", "#30343f");
      [0, 8, 16].forEach((dy, i) => {
        box(c, x + 1, y + 4 + dy, 26, 2, "#8d93a1");
        ["#ef476f", GOLD, "#4cc9f0", "#a17a4c"].forEach((col, k) => box(c, x + 3 + k * 6, y - 1 + dy + ((k + i) % 2), 4, 5 - ((k + i) % 2), col));
      });
    },
    caldaia(c, x, y) {
      block(c, x + 1, y + 13, 26, 11, 30, "#84473a", "#5e3027");
      box(c, x + 8, y + 6, 12, 10, INK);
      box(c, x + 9, y + 7, 10, 8, "#ff7b2e");
      box(c, x + 11, y + 10, 6, 5, "#ffd166");
    },
    distributore(c, x, y) {
      block(c, x + 2, y + 13, 24, 11, 27, "#c1364f", "#8e2338");
      box(c, x + 5, y - 1, 12, 17, "#bfe9f5");
      ["#ef476f", GOLD, "#06d6a0"].forEach((col, i) => box(c, x + 6, y + 1 + i * 5, 10, 3, col));
      box(c, x + 19, y + 4, 4, 6, INK);
    }
  };

  function plant(c, x, y, k) {
    c.fillStyle = "#1f7a45";
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.1 + (i / 6) * 0.8);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * 7 * k - 2, y + Math.sin(a) * 9 * k, x + Math.cos(a) * 12 * k, y + Math.sin(a) * 15 * k);
      c.quadraticCurveTo(x + Math.cos(a) * 7 * k + 2, y + Math.sin(a) * 6 * k + 2, x, y);
      c.fill();
    }
    c.fillStyle = "#52b788";
    c.fillRect(x - 1, y - 13 * k, 2, 10 * k);
    c.fillRect(x - 5 * k, y - 8 * k, 2, 4 * k);
    c.fillRect(x + 4 * k, y - 9 * k, 2, 4 * k);
  }

  function paintStation(c, type, x, y) {
    if (type === "erba") {
      block(c, x + 1, y + 9, 26, 15, 8, "#4a3426", "#86512f");
      plant(c, x + 8, y + 9, 1.15);
      plant(c, x + 20, y + 9, 1.15);
      plant(c, x + 14, y + 13, 1.25);
    } else {
      block(c, x + 1, y + 6, 26, 17, 10, "#e4ebf2", "#a3b1c0");
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(x + 4, y + 7);
      c.lineTo(x + 11, y - 5);
      c.lineTo(x + 18, y + 7);
      c.fill();
      box(c, x + 7, y + 3, 9, 1, "#cbd6e2");
      box(c, x + 19, y - 1, 6, 5, "#f8f9fa");
      box(c, x + 19, y + 1, 6, 1, "#4cc9f0");
      box(c, x + 20, y + 5, 5, 3, "#f8f9fa");
    }
  }

  // ----------------------------------------
  // 3. UN PIANO INTERO: pavimento e muri su due tele
  // ----------------------------------------
  function makeCanvas(w, h) {
    const cv = document.createElement("canvas");
    cv.width = w * S;
    cv.height = h * S;
    const c = cv.getContext("2d");
    c.scale(S, S);
    return [cv, c];
  }

  function neonSign(c, text, x, y, color) {
    c.font = "bold 11px monospace";
    c.textAlign = "center";
    const w = Math.ceil(c.measureText(text).width) + 14;
    box(c, x - w / 2 - 1, y - 9, w + 2, 17, INK);
    box(c, x - w / 2, y - 8, w, 15, "#161a26");
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.strokeRect(x - w / 2 + 1.5, y - 6.5, w - 3, 12);
    c.shadowColor = color;
    c.shadowBlur = 6;
    c.fillStyle = color;
    c.fillText(text, x, y + 3.5);
    c.shadowBlur = 0;
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.fillText(text, x, y + 3.5);
  }

  function floorArt(map, f) {
    const fl = map.floors[f];
    const wide = map.w * T;
    const tall = map.h * T;
    const isWall = (x, y) => x < 0 || y < 0 || x >= map.w || y >= map.h || fl.cells[y * map.w + x] === 1;
    const [base, b] = makeCanvas(wide, tall);
    const [walls, w] = makeCanvas(wide, tall + H);
    const colors = WALLS[map.def.id][f];
    b.fillStyle = "#07070d";
    b.fillRect(0, 0, wide, tall);

    // Pavimenti (le porte prendono quello della stanza accanto)
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (isWall(x, y)) continue;
        let r = fl.room[y * map.w + x];
        const door = r < 0;
        if (door) r = [[0, -1], [-1, 0], [0, 1], [1, 0]].map(([dx, dy]) => fl.room[(y + dy) * map.w + x + dx]).find((v) => v >= 0);
        paintFloorCell(b, LOOKS[fl.rooms[r].id], x, y);
        if (door) {
          box(b, x * T, y * T, T, T, "rgba(255,209,102,0.10)");
          box(b, x * T, y * T, T, 2, "rgba(255,209,102,0.35)");
          box(b, x * T, y * T + T - 2, T, 2, "rgba(255,209,102,0.35)");
        }
      }
    }
    fl.rooms.forEach((room) => {
      const [rx, ry, rw, rh] = room.rect;
      const look = LOOKS[room.id];
      if (look.rug) {
        // passatoia rossa verso l'altare
        box(b, 17 * T, ry * T, T * 2, rh * T, look.rug);
        box(b, 17 * T + 3, ry * T, 2, rh * T, GOLD);
        box(b, 19 * T - 5, ry * T, 2, rh * T, GOLD);
      }
      b.save();
      b.beginPath();
      b.rect(rx * T, ry * T, rw * T, rh * T);
      b.clip();
      for (let i = 0; i < 2; i++) glow(b, (rx + rw * (0.25 + i * 0.5)) * T, ry * T, T * 4.2, look.neon, 0.24);
      b.restore();
    });

    // Grate da cui escono i Cristiani, scale, ombre dei muri
    (map.def.spawn.grates || []).filter((p) => p[0] === f).forEach(([, x, y]) => {
      box(b, x * T + 2, y * T + 2, T - 4, T - 4, INK);
      for (let i = 0; i < 5; i++) box(b, x * T + 4 + i * 4.4, y * T + 4, 2, T - 8, "#7c8796");
      box(b, x * T + 3, y * T + 13, T - 6, 2, "#9aa6b5");
    });
    Object.entries(map.stairs).forEach(([key, s]) => {
      const [sf, x, y] = key.split(",").map(Number);
      if (sf === f) paintStairs(b, x * T, y * T, map.order.indexOf(s.to[0]) , map.order.indexOf(f), s);
    });
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (isWall(x, y)) continue;
        if (isWall(x, y - 1)) box(b, x * T, y * T, T, 6, "rgba(0,0,0,0.34)");
        if (isWall(x - 1, y)) box(b, x * T, y * T, 5, T, "rgba(0,0,0,0.24)");
        if (fl.cells[y * map.w + x] > 1) box(b, x * T + 2, y * T + T - 6, T + 1, 7, "rgba(0,0,0,0.3)");
      }
    }

    // Muri: tetto spostato in su, facciata dove sotto c'è il pavimento
    w.translate(0, H);
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const px = x * T;
        const py = y * T;
        if (isWall(x, y)) {
          let near = false;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isWall(x + dx, y + dy)) near = true;
          if (!near) continue;
          box(w, px, py - H, T, T, colors[0]);
          if (noise(x, y, 5) > 0.7) box(w, px + 6, py - H + 8, 12, 9, "rgba(0,0,0,0.12)");
          if (!isWall(x, y - 1)) box(w, px, py - H, T, 2, "rgba(255,255,255,0.22)");
          if (!isWall(x - 1, y)) box(w, px, py - H, 2, T, "rgba(255,255,255,0.14)");
          if (!isWall(x + 1, y)) box(w, px + T - 2, py - H, 2, T, "rgba(0,0,0,0.35)");
          if (!isWall(x, y + 1)) {
            box(w, px, py + T - H, T, H, colors[1]);
            box(w, px, py + T - H, T, 2, "rgba(255,255,255,0.3)");
            box(w, px, py + T - 6, T, 6, colors[2]);
            for (let i = 0; i < 2; i++) box(w, px + (i ? 14 : 0), py + T - H + 2 + i * 6, 1, 6, "rgba(0,0,0,0.25)");
            box(w, px, py + T - 1, T, 1, INK);
            const below = fl.room[(y + 1) * map.w + x];
            if (below >= 0) box(w, px, py + T - H + 3, T, 1, LOOKS[fl.rooms[below].id].neon);
          }
        }
      }
    }
    // Insegne sulle facciate
    fl.rooms.forEach((room) => {
      const [rx, ry, rw] = room.rect;
      if (room.id === "erba" || room.id === "cocaina") neonSign(w, room.name, (rx + rw * 0.25) * T, ry * T - 8, LOOKS[room.id].neon);
      // vetrate accese in chiesa e oblò altrove
      const look = LOOKS[room.id];
      for (let x = rx + 1; x < rx + rw - 1; x += 3) {
        if (fl.cells[(ry - 1) * map.w + x] !== 1 || room.id === "erba" || room.id === "cocaina" || room.id === "sagrato") continue;
        box(w, x * T + 7, ry * T - 14, 14, 10, INK);
        box(w, x * T + 8, ry * T - 13, 12, 8, look.neon);
        box(w, x * T + 13, ry * T - 13, 1, 8, INK);
        box(w, x * T + 9, ry * T - 12, 3, 3, "rgba(255,255,255,0.6)");
      }
    });
    if (map.def.id === "chiesa" && f === 0) {
      // Facciata: insegna al neon sopra il portone
      neonSign(w, "† CHIESA DI VALLÀ †", 18 * T, 17 * T - 24, "#ef476f");
    }
    // Arredi, dal fondo verso chi guarda
    const things = fl.props.map(([kind, x, y]) => ({ y, paint: () => PAINT[kind](w, x * T, y * T) }));
    map.stations.filter((s) => s.f === f).forEach((s) => things.push({ y: Math.floor(s.y), paint: () => paintStation(w, s.type, Math.floor(s.x) * T, Math.floor(s.y) * T) }));
    things.sort((p, q) => p.y - q.y).forEach((t) => t.paint());
    return { base, walls };
  }

  function paintStairs(c, px, py, to, from, s) {
    const down = to < from || s.to[0] < 0;
    box(c, px - 2, py - 2, T + 4, T + 4, INK);
    if (s.label === "BOTOLA") {
      box(c, px, py, T, T, "#6d5236");
      box(c, px + 3, py + 3, T - 6, T - 6, "#0d0d15");
      for (let i = 0; i < 4; i++) box(c, px + 8, py + 6 + i * 5, 12, 2, "#a17a4c");
      return;
    }
    for (let i = 0; i < 5; i++) {
      const k = down ? 4 - i : i;
      const v = 70 + k * 30;
      box(c, px, py + i * 5.6, T, 5.6, `rgb(${v},${v},${v + 14})`);
      box(c, px, py + i * 5.6, T, 1, "rgba(255,255,255,0.35)");
    }
  }

  // ----------------------------------------
  // 4. PERSONAGGI
  // ----------------------------------------
  const dirOf = (a) => {
    const x = Math.cos(a);
    const y = Math.sin(a);
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
  };

  function gun(c, x, y, aim, weapon, flash) {
    c.save();
    c.translate(x, y);
    c.rotate(aim);
    if (Math.cos(aim) < 0) c.scale(1, -1);
    if (weapon === 0) {
      box(c, 5, -3, 11, 5, INK);
      box(c, 6, -2, 9, 3, "#adb5bd");
      box(c, 6, 1, 3, 5, "#3a3f4b");
    } else if (weapon === 1) {
      box(c, 2, -3, 18, 6, INK);
      box(c, 3, -2, 12, 4, "#4b5563");
      box(c, 15, -1, 5, 2, "#9aa3b0");
      box(c, 8, 2, 3, 7, "#2b303b");
      box(c, 3, -2, 12, 1, "#4cc9f0");
    } else {
      box(c, 1, -3, 21, 6, INK);
      box(c, 2, -2, 7, 4, "#8d5b3a");
      box(c, 9, -2, 12, 2, "#c0c6cf");
      box(c, 11, 0, 7, 2, "#a06a42");
    }
    if (flash) {
      const tip = weapon === 0 ? 17 : weapon === 1 ? 21 : 23;
      c.fillStyle = "#fff3b0";
      c.beginPath();
      c.moveTo(tip, 0);
      c.lineTo(tip + 5, -5);
      c.lineTo(tip + 14, 0);
      c.lineTo(tip + 5, 5);
      c.fill();
    }
    c.restore();
  }

  // (x, y) = dove poggiano i piedi, sullo schermo
  function drawSurvivor(c, a, x, y, profile) {
    const dir = dirOf(a.aim);
    const phase = a.walk * 1.5;
    if (dir === "up") gun(c, x, y - 11, a.aim, a.weapon, a.flash > 0);
    drawCharacter(Math.round(x) - 16, Math.round(y) - 28, dir, profile.shirtColor, profile.hairColor, a.moving,
      Math.floor(phase) % 2, profile.hairStyle, a.who, a.moving ? phase % 1 : 0, c);
    if (dir !== "up") gun(c, x, y - 11, a.aim, a.weapon, a.flash > 0);
  }

  function woodCross(c, x, y, angle, k = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(k, k);
    box(c, -3, -17, 6, 25, INK);
    box(c, -8, -12, 16, 6, INK);
    box(c, -2, -16, 4, 23, "#a9713f");
    box(c, -7, -11, 14, 4, "#a9713f");
    box(c, -2, -16, 1, 23, "#d19a5e");
    box(c, -7, -11, 14, 1, "#d19a5e");
    c.restore();
  }

  // Mantello bianco a punta, due fessure per gli occhi e la croce tenuta davanti
  function drawFoe(c, a, x, y, band, clock) {
    const dir = dirOf(a.aim);
    const sway = a.moving ? Math.sin(a.walk * 4.7) * 1.6 : Math.sin(clock * 1.6 + a.x) * 0.5;
    const bob = a.moving ? Math.abs(Math.sin(a.walk * 4.7)) * 1.5 : 0;
    const top = y - 27 - bob;
    const side = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    // croce: davanti di norma, alta mentre carica, giù di colpo quando colpisce
    const struck = a.cool > JACKERS.CROSS.wait - JACKERS.CROSS.windup - 0.22 && a.swing <= 0 && a.cool < JACKERS.CROSS.wait - JACKERS.CROSS.windup;
    const reach = struck ? 15 : 7;
    const hx = x + Math.cos(a.aim) * reach;
    const hy = y - 9 + Math.sin(a.aim) * reach * 0.6;
    const cross = () => {
      if (a.swing > 0) woodCross(c, x + side * 5 + 5, top - 7, 0.5, 1.15);
      else woodCross(c, hx, hy, struck ? a.aim + Math.PI / 2 : side * 0.12, 1);
    };
    c.fillStyle = "rgba(0,0,0,0.32)";
    c.beginPath();
    c.ellipse(x, y, 11, 4, 0, 0, TAU);
    c.fill();
    if (dir === "up") cross();
    // mantello
    c.lineJoin = "round";
    c.fillStyle = a.hurt > 0 ? "#ffb3c1" : "#eceaf2";
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x - 6, top + 9);
    c.quadraticCurveTo(x - 12, y - 8, x - 11 + sway, y);
    c.lineTo(x + 11 + sway, y);
    c.quadraticCurveTo(x + 12, y - 8, x + 6, top + 9);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "rgba(70,70,110,0.24)";
    c.fillRect(x - 6 + sway, y - 11, 1.5, 11);
    c.fillRect(x + 1 + sway, y - 13, 1.5, 13);
    c.fillRect(x + 6 + sway, y - 10, 1.5, 10);
    if (band) {
      c.fillStyle = band;
      c.fillRect(x - 9, y - 12, 18, 4);
    }
    // cappuccio a punta
    c.fillStyle = a.hurt > 0 ? "#ffc9d3" : "#fbfafe";
    c.beginPath();
    c.moveTo(x - 8, top + 13);
    c.quadraticCurveTo(x - 8, top + 1, x - side * 2 - sway * 0.8, top - 15);
    c.quadraticCurveTo(x + 8, top + 1, x + 8, top + 13);
    c.quadraticCurveTo(x, top + 17, x - 8, top + 13);
    c.fill();
    c.stroke();
    c.fillStyle = "rgba(70,70,110,0.18)";
    c.beginPath();
    c.moveTo(x + 2, top + 14);
    c.quadraticCurveTo(x + 5, top + 2, x - side * 2 - sway * 0.8, top - 14);
    c.quadraticCurveTo(x + 8, top + 1, x + 7, top + 13);
    c.fill();
    if (dir !== "up") {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(x - 3 + side * 3, top + 6, 1.7, 2.5, 0, 0, TAU);
      c.ellipse(x + 3 + side * 3, top + 6, 1.7, 2.5, 0, 0, TAU);
      c.fill();
      if (a.swing > 0 || struck) {
        c.fillStyle = "#ef476f";
        c.fillRect(x - 3.5 + side * 3, top + 5.5, 1.5, 1.5);
        c.fillRect(x + 2.5 + side * 3, top + 5.5, 1.5, 1.5);
      }
      cross();
    }
  }

  // ----------------------------------------
  // 5. OGGETTI A TERRA E COLPI
  // ----------------------------------------
  function drawCake(c, x, y, t) {
    const up = Math.sin(t * 3 + x) * 2;
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(x, y + 7, 10, 3, 0, 0, TAU);
    c.fill();
    glow(c, x, y, 20, GOLD, 0.3 + Math.sin(t * 3) * 0.08);
    const py = y - 6 + up;
    box(c, x - 11, py - 3, 22, 14, INK);
    box(c, x - 10, py - 2, 20, 4, "#6b3f22");
    for (let i = 0; i < 5; i++) box(c, x - 9 + i * 4, py - 2 + (i % 2), 2, 1, "#8f5a35");
    box(c, x - 10, py + 2, 20, 3, "#fdf0d5");
    box(c, x - 10, py + 5, 20, 2, "#c98a4b");
    box(c, x - 10, py + 7, 20, 3, "#fdf0d5");
    box(c, x - 10, py + 2, 20, 1, "#ffffff");
  }

  function drawPack(c, x, y, t) {
    const up = Math.abs(Math.sin(t * 2.5)) * 2;
    glow(c, x, y, 18, "#06d6a0", 0.35);
    box(c, x - 10, y - 5 - up, 20, 12, INK);
    box(c, x - 9, y - 4 - up, 18, 10, "#2d9c6b");
    box(c, x - 9, y - 4 - up, 18, 2, "#74e0ae");
    box(c, x - 3, y - 4 - up, 6, 10, "#fdf0d5");
    c.fillStyle = "#1c6b48";
    c.font = "bold 9px monospace";
    c.textAlign = "center";
    c.fillText("€", x, y + 4 - up);
  }

  function drawBullet(c, x, y, b) {
    const k = b.w === 2 ? 5 : 9;
    const n = Math.hypot(b.vx, b.vy);
    c.strokeStyle = b.w === 1 ? "#4cc9f0" : b.w === 2 ? "#ff9e00" : "#ffe08a";
    c.lineWidth = b.w === 2 ? 3 : 2.4;
    c.beginPath();
    c.moveTo(x - (b.vx / n) * k, y - (b.vy / n) * k);
    c.lineTo(x, y);
    c.stroke();
    box(c, x - 1, y - 1, 2, 2, "#ffffff");
  }

  // Il Vescovo: un cappuccio enorme con le finiture d'oro e il pastorale
  function drawBoss(c, a, x, y, t) {
    const dir = dirOf(a.aim);
    const s = dir === "left" ? -1 : 1;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.ellipse(x, y + 1, 24, 9, 0, 0, TAU);
    c.fill();
    const alpha = c.globalAlpha;
    glow(c, x, y - 24, 46, "#ef476f", 0.28 + Math.sin(t * 3) * 0.08);
    c.globalAlpha = alpha;
    c.save();
    c.translate(x, y);
    c.scale(1.95, 1.95);
    drawFoe(c, a, 0, 0, "#b5305a", t);
    c.restore();
    // stola e bordo del cappuccio
    const bob = a.moving ? Math.abs(Math.sin(a.walk * 3)) * 2 : 0;
    if (dir !== "up") {
      box(c, x - 11, y - 25 - bob, 4, 20, GOLD);
      box(c, x + 7, y - 25 - bob, 4, 20, GOLD);
      box(c, x - 11, y - 15 - bob, 4, 2, "#b5305a");
      box(c, x + 7, y - 15 - bob, 4, 2, "#b5305a");
    }
    // pastorale: si alza prima del colpo
    c.save();
    c.translate(x + s * 23, y - 14 - bob);
    c.rotate(a.swing > 0 ? -s * 0.7 : a.cool > 1.55 ? s * 0.9 : s * 0.06);
    [[INK, 7], ["#d9a521", 4], ["#ffe9a8", 1.2]].forEach(([col, w]) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(0, 15);
      c.lineTo(0, -38);
      c.arc(s * 7, -38, 7, s > 0 ? Math.PI : 0, s > 0 ? TAU + 1.2 : Math.PI - 1.2 - TAU, s < 0);
      c.stroke();
    });
    c.restore();
    c.lineCap = "butt";
  }

  // Boccetta d'Acqua santa (k = grandezza)
  function drawVial(c, x, y, k = 1) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    box(c, -6, -7, 12, 15, INK);
    box(c, -3, -11, 6, 5, INK);
    box(c, -5, -6, 10, 13, "#bfeaff");
    box(c, -5, -1, 10, 8, "#4cc9f0");
    box(c, -2, -10, 4, 4, "#a17a4c");
    box(c, -1, -3, 2, 8, "#ffffff");
    box(c, -3, -1, 6, 2, "#ffffff");
    c.restore();
  }

  function drawHoly(c, x, y, t) {
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(x, y + 7, 8, 3, 0, 0, TAU);
    c.fill();
    glow(c, x, y - 3, 18, "#4cc9f0", 0.35 + Math.sin(t * 3 + x) * 0.1);
    drawVial(c, x, y - 4 + Math.sin(t * 3 + x) * 2);
  }

  // Bagnato: gocce che girano attorno
  function drawWet(c, x, y, t, big) {
    const r = big ? 24 : 13;
    c.strokeStyle = "rgba(76,201,240,0.85)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.45, 0, 0, TAU);
    c.stroke();
    for (let i = 0; i < 5; i++) {
      const g = t * 2.4 + (i * TAU) / 5;
      const py = y - (big ? 52 : 28) + Math.sin(g) * 5;
      box(c, x + Math.cos(g) * r - 2, py - 2, 4, 6, INK);
      box(c, x + Math.cos(g) * r - 1, py - 1, 2, 4, "#a9e4f5");
    }
  }

  function drawCrown(c, x, y) {
    box(c, x - 9, y - 9, 18, 10, INK);
    box(c, x - 8, y - 3, 16, 3, "#d9a521");
    [-8, -2, 4].forEach((dx) => box(c, x + dx, y - 8, 4, 5, GOLD));
    box(c, x - 1, y - 3, 2, 2, "#ef476f");
  }

  // Cerchio dell'anatema: si riempie, e quando è pieno colpisce
  function drawZone(c, x, y, r, k, t) {
    c.save();
    c.translate(x, y);
    c.fillStyle = "rgba(239,71,111,0.2)";
    c.strokeStyle = "#ef476f";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = "rgba(239,71,111,0.42)";
    c.beginPath();
    c.arc(0, 0, r * k, 0, TAU);
    c.fill();
    c.rotate(t * 0.8);
    c.strokeStyle = "rgba(255,209,102,0.8)";
    c.setLineDash([7, 7]);
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, TAU);
    c.stroke();
    c.restore();
  }

  // Disegni delle armi per l'HUD
  function weaponIcon(c, x, y, weapon) {
    gun(c, x - 11, y, 0, weapon, false);
  }

  window.JACKERS_ART = {
    T, H, S, INK, GOLD, LOOKS, PAINT, floorArt, drawSurvivor, drawFoe, drawCake, drawPack, drawBullet, drawBoss, drawVial, drawHoly, drawWet, drawCrown, drawZone, weaponIcon, woodCross, neonSign, box, block, glow, plant, makeCanvas, dirOf
  };
})();
