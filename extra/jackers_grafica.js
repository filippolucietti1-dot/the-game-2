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
    portineria: { kind: "metal", a: "#5a564e", b: "#504c45", neon: "#ffd166" },
    garage: { kind: "slab", a: "#4b4e55", b: "#44474e", neon: "#ff9e00" },
    cantina: { kind: "slab", a: "#54483f", b: "#4a3f37", neon: "#ff9e00" },
    atrio: { kind: "slab", a: "#56535a", b: "#4c4950", neon: "#ff9e00" },
    ufficio: { kind: "tile", a: "#4d5f6b", b: "#45565f", neon: "#4cc9f0" },
    riunioni: { kind: "metal", a: "#56514a", b: "#4c4842", neon: "#ffd166" },
    mensa: { kind: "tile", a: "#6b6552", b: "#605a49", neon: "#06d6a0" },
    piano: { kind: "metal", a: "#50565f", b: "#474d56", neon: "#ef476f" },
    openspace: { kind: "slab", a: "#4b525c", b: "#434a54", neon: "#4cc9f0" },
    archivio: { kind: "slab", a: "#554c46", b: "#4b433e", neon: "#ff9e00" },
    terrazza: { kind: "slab", a: "#3d4358", b: "#373d50", neon: "#c77dff" },
    loft: { kind: "metal", a: "#59524a", b: "#4f4942", neon: "#ff70a6" },
    serra: { kind: "metal", a: "#465652", b: "#3d4c48", neon: "#06d6a0" }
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
    statua(c, x, y) {
      // santo di marmo sul piedistallo, con l'aureola
      block(c, x + 4, y + 14, 20, 10, 8, "#b8b2c6", "#7e7891");
      box(c, x + 7, y - 14, 14, 21, INK);
      box(c, x + 8, y - 9, 12, 15, "#dcd8e6");
      box(c, x + 8, y - 9, 3, 15, "#f6f4fb");
      box(c, x + 16, y - 9, 4, 15, "#aaa4ba");
      box(c, x + 12, y - 5, 1, 11, "#aaa4ba");
      box(c, x + 9, y - 19, 10, 11, INK);
      box(c, x + 10, y - 18, 8, 9, "#efecf6");
      box(c, x + 15, y - 18, 3, 9, "#c4bed2");
      box(c, x + 11, y - 14, 2, 1, "#6b6580");
      box(c, x + 15, y - 14, 2, 1, "#6b6580");
      box(c, x + 11, y - 3, 6, 3, "#f6f4fb");
      c.strokeStyle = GOLD;
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(x + 14, y - 20, 6.5, 2.4, 0, 0, TAU);
      c.stroke();
    },
    candele(c, x, y) {
      block(c, x + 2, y + 13, 24, 9, 8, "#5c5148", "#3b332d");
      [[5, 9], [10, 12], [15, 10], [20, 13]].forEach(([dx, h]) => {
        box(c, x + dx - 1, y + 9 - h, 5, h + 1, INK);
        box(c, x + dx, y + 10 - h, 3, h - 1, "#fdf3d3");
      });
    },
    fiori(c, x, y) {
      block(c, x + 8, y + 13, 12, 9, 8, "#c9a227", "#8b6d12");
      [["#ff70a6", 6, 0], ["#fdf3d3", 12, -4], ["#ef476f", 18, 0], ["#ffd166", 9, -7], ["#c77dff", 16, -7]].forEach(([col, dx, dy]) => {
        box(c, x + dx - 1, y + dy - 1, 7, 7, INK);
        box(c, x + dx, y + dy, 5, 5, col);
        box(c, x + dx + 2, y + dy + 2, 1, 1, "#ffffff");
      });
      box(c, x + 12, y + 3, 2, 3, "#2d9c6b");
    },
    acquasantiera(c, x, y) {
      block(c, x + 10, y + 16, 8, 7, 12, "#9a93ab", "#6b6580");
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(x + 14, y + 4, 12, 6.5, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#c4bed2";
      c.beginPath();
      c.ellipse(x + 14, y + 3.5, 11, 5.5, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#4cc9f0";
      c.beginPath();
      c.ellipse(x + 14, y + 3.5, 8, 3.5, 0, 0, TAU);
      c.fill();
      box(c, x + 9, y + 2, 5, 1, "#e0fbfc");
    },
    campana(c, x, y) {
      box(c, x + 1, y - 20, 4, 43, INK);
      box(c, x + 23, y - 20, 4, 43, INK);
      box(c, x + 2, y - 19, 2, 41, "#8a6242");
      box(c, x + 24, y - 19, 2, 41, "#8a6242");
      block(c, x, y - 14, T, 4, 4, "#a17a4c", "#6b4a2c");
      // il bronzo dondola: lo disegna drawBell
    },
    alambicco(c, x, y) {
      block(c, x + 1, y + 9, 26, 14, 10, "#3c4654", "#252c37");
      [["#06d6a0", 7], ["#ef476f", 21]].forEach(([col, dx]) => {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x + dx, y + 1, 6.4, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(200,235,245,0.75)";
        c.beginPath();
        c.arc(x + dx, y + 1, 5.2, 0, TAU);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(x + dx, y + 1, 5.2, 0.1, Math.PI - 0.1);
        c.fill();
        box(c, x + dx - 2, y - 10, 4, 6, "#c8ebf5");
      });
      c.strokeStyle = "#c8ebf5";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x + 7, y - 10);
      c.quadraticCurveTo(x + 14, y - 17, x + 21, y - 10);
      c.stroke();
      box(c, x + 12, y + 1, 4, 3, "#ff9e00");
    },
    bidone(c, x, y) {
      box(c, x + 5, y - 3, 18, 27, INK);
      box(c, x + 6, y + 3, 16, 20, "#2f6f9f");
      box(c, x + 6, y + 3, 4, 20, "#5b9bc9");
      box(c, x + 6, y + 9, 16, 1, "#1b4767");
      box(c, x + 6, y + 18, 16, 1, "#1b4767");
      c.fillStyle = "#7fb7dd";
      c.beginPath();
      c.ellipse(x + 14, y + 2, 8, 4, 0, 0, TAU);
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.moveTo(x + 14, y + 9);
      c.lineTo(x + 19, y + 17);
      c.lineTo(x + 9, y + 17);
      c.fill();
      box(c, x + 13.3, y + 12, 1.6, 3, INK);
    },
    bilancia(c, x, y) {
      block(c, x + 1, y + 8, 26, 15, 9, "#5a6472", "#39414d");
      box(c, x + 4, y - 4, 13, 9, INK);
      box(c, x + 5, y - 3, 11, 3, "#dfe6ee");
      box(c, x + 5, y + 1, 11, 3, "#1f2530");
      box(c, x + 7, y + 2, 6, 1, "#06d6a0");
      box(c, x + 19, y - 1, 6, 5, "#ffffff");
      box(c, x + 19, y + 1, 6, 1, "#c5d2de");
    },
    sacchi(c, x, y) {
      [[2, 14, "#c8b48a"], [14, 15, "#b8a277"], [8, 5, "#d9c79f"]].forEach(([dx, dy, col]) => {
        box(c, x + dx - 1, y + dy - 1, 14, 11, INK);
        box(c, x + dx, y + dy, 12, 9, col);
        box(c, x + dx, y + dy, 12, 2, "rgba(255,255,255,0.3)");
        box(c, x + dx + 4, y + dy + 3, 4, 3, "#2d9c6b");
      });
    },
    bombola(c, x, y) {
      [[4, "#c1364f"], [15, "#d9dee6"]].forEach(([dx, col]) => {
        box(c, x + dx - 1, y - 9, 11, 33, INK);
        box(c, x + dx, y - 4, 9, 27, col);
        box(c, x + dx + 1, y - 4, 2, 27, "rgba(255,255,255,0.4)");
        box(c, x + dx + 3, y - 8, 3, 4, "#aab4c3");
      });
    },
    pressa(c, x, y) {
      block(c, x + 1, y + 13, 26, 11, 27, "#5c6675", "#39414d");
      box(c, x + 5, y - 1, 18, 18, INK);
      box(c, x + 6, y, 16, 5, "#c3ccd9");
      box(c, x + 12, y + 5, 4, 4, "#8a95a5");
      box(c, x + 8, y + 11, 12, 5, "#ffffff");
      box(c, x + 21, y - 10, 3, 3, "#ef476f");
    },
    centrifuga(c, x, y) {
      block(c, x + 1, y + 13, 26, 11, 25, "#dfe6ee", "#a3b1c0");
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x + 14, y + 10, 8, 0, TAU);
      c.fill();
      c.fillStyle = "#4cc9f0";
      c.beginPath();
      c.arc(x + 14, y + 10, 6, 0, TAU);
      c.fill();
      box(c, x + 10, y + 6, 4, 3, "#e0fbfc");
      box(c, x + 5, y - 8, 7, 3, "#06d6a0");
      box(c, x + 19, y - 8, 3, 3, "#ef476f");
    },
    essiccatoio(c, x, y) {
      box(c, x + 1, y - 18, 3, 42, INK);
      box(c, x + 24, y - 18, 3, 42, INK);
      box(c, x, y - 18, T, 4, "#8a6242");
      box(c, x, y + 1, T, 3, "#8a6242");
      [4, 11, 18].forEach((dx) => [-14, 4].forEach((dy) => {
        box(c, x + dx, y + dy, 6, 13, INK);
        box(c, x + dx + 1, y + dy, 4, 11, "#3f8f57");
        box(c, x + dx + 2, y + dy + 1, 1, 9, "#7fcf8f");
      }));
    },
    // --- fabbrica: ripari e macchine
    sabbia(c, x, y, worn) {
      const bag = (dx, dy, col) => {
        box(c, x + dx - 1, y + dy, 15, 8, INK);
        box(c, x + dx, y + dy - 1, 13, 10, INK);
        box(c, x + dx, y + dy, 13, 8, col);
        box(c, x + dx + 1, y + dy, 11, 2, "rgba(255,255,255,0.28)");
        box(c, x + dx, y + dy + 6, 13, 2, "rgba(0,0,0,0.22)");
        box(c, x + dx + 6, y + dy + 2, 1, 4, "rgba(0,0,0,0.25)");
      };
      bag(0, 15, "#b39a68");
      bag(14, 15, "#a68d5c");
      bag(7, 8, "#c4ab78");
      if (worn < 0.55) return;
      bag(-1, 7, "#bda470");
      bag(15, 7, "#b39a68");
      bag(7, 0, "#cdb583");
    },
    barriera(c, x, y) {
      block(c, x, y + 13, T, 10, 14, "#b9b7bd", "#8d8a94");
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? "#e9e7ec" : "#d8504f";
        c.beginPath();
        c.moveTo(x + i * 7 + 2, y + 12);
        c.lineTo(x + i * 7 + 7, y + 12);
        c.lineTo(x + i * 7 + 5, y + 18);
        c.lineTo(x + i * 7, y + 18);
        c.fill();
      }
      box(c, x + 5, y + 19, 3, 2, "rgba(0,0,0,0.35)");
      box(c, x + 18, y + 20, 5, 1, "rgba(0,0,0,0.35)");
    },
    pallet(c, x, y) {
      for (let i = 0; i < 3; i++) {
        box(c, x + 1, y + 14 - i * 7, 26, 9, INK);
        box(c, x + 2, y + 15 - i * 7, 24, 3, "#b88a55");
        [2, 12, 22].forEach((dx) => box(c, x + dx, y + 18 - i * 7, 4, 4, "#8a6238"));
      }
      box(c, x + 2, y - 3, 24, 4, INK);
      for (let i = 0; i < 4; i++) box(c, x + 2 + i * 6, y - 2, 5, 3, "#c99a62");
    },
    copertoni(c, x, y) {
      [[8, 18], [20, 18], [14, 10]].forEach(([dx, dy]) => {
        c.fillStyle = INK;
        c.beginPath();
        c.ellipse(x + dx, y + dy, 9, 7, 0, 0, TAU);
        c.fill();
        c.fillStyle = "#3d3f49";
        c.beginPath();
        c.ellipse(x + dx, y + dy - 1, 7.6, 5.4, 0, 0, TAU);
        c.fill();
        c.fillStyle = "#14151c";
        c.beginPath();
        c.ellipse(x + dx, y + dy - 1, 3.6, 2.4, 0, 0, TAU);
        c.fill();
        box(c, x + dx - 4, y + dy - 6, 7, 1, "rgba(255,255,255,0.3)");
      });
    },
    lamiera(c, x, y, worn) {
      box(c, x + 3, y + 2, 3, 22, INK);
      box(c, x + 22, y + 2, 3, 22, INK);
      box(c, x, y - 1, T, 22, INK);
      for (let i = 0; i < 7; i++) box(c, x + 1 + i * 3.8, y, 3.2, 20, i % 2 ? "#8c98a6" : "#a9b5c2");
      box(c, x + 1, y + 13, 9, 7, "#b06a3c");
      box(c, x + 19, y, 6, 5, "#b06a3c");
      if (worn < 0.55) [[7, 6], [17, 11], [21, 5]].forEach(([dx, dy]) => box(c, x + dx, y + dy, 3, 3, INK));
    },
    fusto(c, x, y) {
      box(c, x + 5, y - 3, 18, 27, INK);
      box(c, x + 6, y + 3, 16, 20, "#c8323f");
      box(c, x + 6, y + 3, 4, 20, "#ec6a6f");
      box(c, x + 6, y + 8, 16, 1, "#7e1b27");
      box(c, x + 6, y + 18, 16, 1, "#7e1b27");
      c.fillStyle = "#e8565f";
      c.beginPath();
      c.ellipse(x + 14, y + 2, 8, 4, 0, 0, TAU);
      c.fill();
      // fiammella: è quello che scoppia
      box(c, x + 10, y + 10, 9, 7, INK);
      box(c, x + 12, y + 12, 5, 4, "#ff9e00");
      box(c, x + 13.5, y + 10.5, 2, 3, "#ffd166");
    },
    bobina(c, x, y) {
      box(c, x + 6, y + 2, 16, 17, INK);
      box(c, x + 7, y + 3, 14, 15, "#c06c3e");
      for (let i = 0; i < 5; i++) box(c, x + 7, y + 4 + i * 3, 14, 1, "#8d4726");
      [[19, "#a17a4c"], [1, "#b88a55"]].forEach(([dy, col]) => {
        c.fillStyle = INK;
        c.beginPath();
        c.ellipse(x + 14, y + dy, 13, 5.5, 0, 0, TAU);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x + 14, y + dy - 0.5, 12, 4.5, 0, 0, TAU);
        c.fill();
      });
      box(c, x + 12, y, 4, 2, INK);
    },
    nastro(c, x, y) {
      block(c, x, y + 11, T, 12, 11, "#2d3038", "#5a6472");
      for (let i = 0; i < 4; i++) box(c, x + 1 + i * 7, y + 1, 2, 10, "#444955");
      box(c, x + 9, y - 2, 10, 8, INK);
      box(c, x + 10, y - 1, 8, 6, "#a17a4c");
      box(c, x + 4, y + 15, 4, 4, GOLD);
    },
    macchinario(c, x, y) {
      block(c, x + 1, y + 13, 26, 11, 30, "#5f7f6d", "#41594c");
      box(c, x + 5, y - 2, 18, 11, INK);
      box(c, x + 6, y - 1, 16, 9, "#2a3a33");
      c.fillStyle = "#aab4c3";
      c.beginPath();
      c.arc(x + 14, y + 3.5, 4, 0, TAU);
      c.fill();
      box(c, x + 13, y + 2.5, 2, 2, INK);
      [["#06d6a0", 6], [GOLD, 11], ["#ef476f", 16]].forEach(([col, dx]) => box(c, x + dx, y + 12, 3, 3, col));
      for (let i = 0; i < 4; i++) box(c, x + 2 + i * 7, y + 19, 4, 3, i % 2 ? INK : GOLD);
    },
    quadro(c, x, y) {
      block(c, x + 2, y + 14, 24, 10, 28, "#7f8b9b", "#5c6675");
      box(c, x + 6, y - 1, 16, 20, INK);
      box(c, x + 7, y, 14, 18, "#4b5563");
      for (let i = 0; i < 6; i++) box(c, x + 9 + (i % 2) * 6, y + 2 + Math.floor(i / 2) * 5, 4, 3, i === 3 ? "#ef476f" : "#06d6a0");
      box(c, x + 13, y - 8, 2, 6, GOLD);
    },
    cisterna(c, x, y) {
      box(c, x + 1, y - 17, 26, 41, INK);
      box(c, x + 2, y - 11, 24, 34, "#6f8f8a");
      box(c, x + 2, y - 11, 6, 34, "#97b5b0");
      box(c, x + 21, y - 11, 5, 34, "#4e6965");
      c.fillStyle = "#a9c4bf";
      c.beginPath();
      c.ellipse(x + 14, y - 11, 12, 5, 0, 0, TAU);
      c.fill();
      [0, 13].forEach((dy) => box(c, x + 2, y + dy, 24, 1, "rgba(0,0,0,0.35)"));
      box(c, x + 11, y + 4, 7, 6, "#ffd166");
      box(c, x + 13, y + 5, 3, 3, INK);
      box(c, x + 18, y + 14, 4, 9, "#b06a3c");
    },
    sfiato(c, x, y) {
      block(c, x + 1, y + 11, 26, 13, 22, "#8d97a5", "#636d7b");
      for (let i = 0; i < 4; i++) box(c, x + 4, y + 5 + i * 4, 20, 2, INK);
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(x + 14, y - 5, 9, 4.5, 0, 0, TAU);
      c.fill();
      box(c, x + 7, y - 6, 14, 1.5, "#c3ccd9");
      box(c, x + 13, y - 9, 1.5, 8, "#c3ccd9");
    },
    distributore(c, x, y) {
      block(c, x + 2, y + 13, 24, 11, 27, "#c1364f", "#8e2338");
      box(c, x + 5, y - 1, 12, 17, "#bfe9f5");
      ["#ef476f", GOLD, "#06d6a0"].forEach((col, i) => box(c, x + 6, y + 1 + i * 5, 10, 3, col));
      box(c, x + 19, y + 4, 4, 6, INK);
    }
  };

  // Quadri, rosoni e strumenti appesi: (x, y) = casella di muro, il pezzo sta sulla facciata
  const PICTURES = [
    (c) => { // santo con aureola
      box(c, 0, 0, 18, 18, "#3b2a5c");
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(9, 7, 5.5, 0, TAU);
      c.fill();
      box(c, 7, 5, 4, 5, "#f1c7a3");
      box(c, 5, 10, 8, 8, "#4c7fb8");
      box(c, 8, 11, 2, 7, "#fdf3d3");
    },
    (c) => { // il campanile di Vallà al tramonto
      box(c, 0, 0, 18, 18, "#f08a5d");
      box(c, 0, 0, 18, 6, "#b83b5e");
      box(c, 2, 4, 4, 3, "#ffe08a");
      box(c, 0, 13, 18, 5, "#2d6a4f");
      box(c, 10, 5, 4, 9, "#efe3cf");
      box(c, 11, 2, 2, 3, "#8b3a2b");
      box(c, 11, 7, 2, 2, "#5b3a29");
    },
    (c) => { // il Don col Tiramisù
      box(c, 0, 0, 18, 18, "#274c3f");
      box(c, 6, 3, 6, 6, "#f1c7a3");
      box(c, 6, 2, 6, 2, "#ced4da");
      box(c, 4, 9, 10, 9, "#17181f");
      box(c, 8, 9, 2, 2, "#ffffff");
      box(c, 5, 13, 8, 2, "#6b3f22");
      box(c, 5, 15, 8, 2, "#fdf0d5");
    },
    (c) => { // ultima cena a spritz
      box(c, 0, 0, 18, 18, "#5b4636");
      for (let i = 0; i < 5; i++) {
        box(c, 1 + i * 3.4, 5, 2.6, 3, "#f1c7a3");
        box(c, 1 + i * 3.4, 8, 2.6, 3, ["#ef476f", "#4cc9f0", GOLD, "#06d6a0", "#c77dff"][i]);
        box(c, 1.6 + i * 3.4, 10, 1.4, 2, "#ff7b2e");
      }
      box(c, 0, 12, 18, 6, "#fdf3d3");
      box(c, 0, 12, 18, 1, "#ffffff");
    },
    (c) => { // la croce tra i raggi
      box(c, 0, 0, 18, 18, "#1d3557");
      c.fillStyle = "rgba(255,209,102,0.45)";
      for (let i = 0; i < 8; i++) {
        c.beginPath();
        c.moveTo(9, 8);
        c.arc(9, 8, 13, (i * TAU) / 8, (i * TAU) / 8 + 0.35);
        c.fill();
      }
      box(c, 8, 2, 2, 14, "#fdf3d3");
      box(c, 4, 6, 10, 2, "#fdf3d3");
    }
  ];

  // La campana vera e propria: swing va da 1 (appena colpita) a 0
  function drawBell(c, x, y, swing, t) {
    c.save();
    c.translate(x + 14, y - 11);
    c.rotate(Math.sin(t * 11) * 0.5 * swing);
    c.translate(-x - 14, 11 - y);
    c.fillStyle = "#c79a1c";
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x + 11, y - 10);
    c.quadraticCurveTo(x + 7, y + 2, x + 4.5, y + 9);
    c.lineTo(x + 23.5, y + 9);
    c.quadraticCurveTo(x + 21, y + 2, x + 17, y - 10);
    c.closePath();
    c.fill();
    c.stroke();
    box(c, x + 10, y - 6, 2, 12, "#f3d468");
    box(c, x + 6, y + 6, 16, 2, "#8b6d12");
    box(c, x + 12, y + 10, 4, 4, INK);
    c.restore();
  }

  function paintDecor(c, kind, cx, cy, variant) {
    const x = cx * T;
    const y = cy * T + T - H; // inizio della facciata
    if (kind === "quadro") {
      c.save();
      box(c, x + 2, y - 8, 24, 24, INK);
      box(c, x + 3, y - 7, 22, 22, "#d9a521");
      box(c, x + 3, y - 7, 22, 1, "#ffe9a8");
      box(c, x + 4, y - 6, 20, 20, "#8b6d12");
      c.beginPath();
      c.rect(x + 5, y - 5, 18, 18);
      c.clip();
      c.translate(x + 5, y - 5);
      PICTURES[variant % PICTURES.length](c);
      c.restore();
    } else if (kind === "rosone") {
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x + 14, y + 4, 12, 0, TAU);
      c.fill();
      for (let i = 0; i < 8; i++) {
        c.fillStyle = ["#ef476f", GOLD, "#4cc9f0", "#c77dff"][i % 4];
        c.beginPath();
        c.moveTo(x + 14, y + 4);
        c.arc(x + 14, y + 4, 10.5, (i * TAU) / 8 + 0.06, ((i + 1) * TAU) / 8 - 0.06);
        c.fill();
      }
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x + 14, y + 4, 3.6, 0, TAU);
      c.fill();
      c.fillStyle = "#fdf3d3";
      c.beginPath();
      c.arc(x + 14, y + 4, 2.4, 0, TAU);
      c.fill();
    } else if (kind === "tubi") {
      [[1, "#c06c3e"], [7, "#7f8b9b"], [12, "#4f8f6b"]].forEach(([dy, col]) => {
        box(c, x, y + dy - 1, T, 5, INK);
        box(c, x, y + dy, T, 3, col);
        box(c, x, y + dy, T, 1, "rgba(255,255,255,0.35)");
      });
      box(c, x + 12, y - 1, 4, 17, "#39414d");
    } else if (kind === "ventola") {
      box(c, x + 4, y - 5, 20, 20, INK);
      box(c, x + 5, y - 4, 18, 18, "#6d7885");
      c.fillStyle = "#1a2028";
      c.beginPath();
      c.arc(x + 14, y + 5, 7.5, 0, TAU);
      c.fill();
      c.fillStyle = "#aab4c3";
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(x + 14, y + 5);
        c.arc(x + 14, y + 5, 6.5, (i * TAU) / 4, (i * TAU) / 4 + 0.75);
        c.fill();
      }
    } else if (kind === "pannello") {
      box(c, x + 3, y - 4, 22, 19, INK);
      box(c, x + 4, y - 3, 20, 17, "#4b5563");
      ["#06d6a0", GOLD, "#ef476f", "#06d6a0", "#4cc9f0", GOLD].forEach((col, i) => box(c, x + 6 + (i % 3) * 6, y - 1 + Math.floor(i / 3) * 5, 3, 3, col));
      box(c, x + 6, y + 9, 16, 2, "#1f2530");
    } else if (kind === "monitor") {
      box(c, x + 2, y - 5, 24, 18, INK);
      box(c, x + 3, y - 4, 22, 16, "#0b2b33");
      c.strokeStyle = "#06d6a0";
      c.lineWidth = 1.5;
      c.beginPath();
      [[4, 6], [8, 6], [10, 0], [13, 9], [16, 3], [19, 6], [24, 6]].forEach(([a, b], i) => (i ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)));
      c.stroke();
      box(c, x + 5, y - 2, 6, 1, "#4cc9f0");
    } else if (kind === "lavagna") {
      box(c, x + 1, y - 6, 26, 20, "#8a6242");
      box(c, x + 3, y - 4, 22, 16, "#1f4a3d");
      c.strokeStyle = "rgba(255,255,255,0.8)";
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i <= 6; i++) {
        const g = (i * TAU) / 6;
        c.lineTo(x + 10 + Math.cos(g) * 4, y + 3 + Math.sin(g) * 4);
      }
      c.moveTo(x + 14, y + 3);
      c.lineTo(x + 20, y);
      c.moveTo(x + 16, y + 8);
      c.lineTo(x + 23, y + 8);
      c.stroke();
    } else if (kind === "graffito") {
      const [word, col] = [["ZONA ROSSA", "#ef476f"], ["QUI COMANDO IO", "#06d6a0"], ["VALLÀ 1 RIESE 0", "#4cc9f0"]][variant % 3];
      c.save();
      c.translate(x + 14, y + 9);
      c.rotate(-0.06);
      c.font = "bold 9px monospace";
      c.textAlign = "center";
      c.lineWidth = 3;
      c.strokeStyle = "rgba(0,0,0,0.55)";
      c.strokeText(word, 0, 0);
      c.fillStyle = col;
      c.fillText(word, 0, 0);
      box(c, -12, 1, 1, 5, col);
      box(c, 9, 1, 1, 4, col);
      c.restore();
    } else if (kind === "bersaglio") {
      [[10, INK], [9, "#fdf3d3"], [6.5, "#ef476f"], [4, "#fdf3d3"], [1.8, "#ef476f"]].forEach(([r, col]) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x + 14, y + 4, r, 0, TAU);
        c.fill();
      });
      [[9, 0], [17, 7], [15, 2], [20, -2]].forEach(([dx, dy]) => box(c, x + dx, y + dy, 2, 2, INK));
    } else if (kind === "rastrelliera") {
      box(c, x, y - 5, T, 19, INK);
      box(c, x + 1, y - 4, 26, 17, "#6b4a2c");
      [-1, 4, 9].forEach((dy, i) => {
        box(c, x + 4, y + dy, 19 - i * 3, 2, "#aab4c3");
        box(c, x + 17 - i * 3, y + dy, 6, 3, "#2a2d36");
        box(c, x + 10, y + dy + 2, 2, 2, "#2a2d36");
      });
    } else if (kind === "rete") {
      // telo mimetico
      box(c, x, y - 6, T, 20, INK);
      box(c, x, y - 5, T, 18, "#55663f");
      for (let i = 0; i < 9; i++) box(c, x + noise(x, i) * 22, y - 5 + noise(i, x) * 14, 7, 4, ["#3e4d2e", "#7a7a4a", "#6c5a3a"][i % 3]);
    } else if (kind === "mappa") {
      box(c, x, y - 6, T, 20, INK);
      box(c, x + 1, y - 5, 26, 18, "#d9cba3");
      box(c, x + 4, y - 2, 8, 6, "rgba(90,70,40,0.45)");
      box(c, x + 14, y + 2, 9, 7, "rgba(90,70,40,0.45)");
      c.strokeStyle = "#ef476f";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x + 6, y + 9);
      c.lineTo(x + 13, y);
      c.lineTo(x + 21, y + 4);
      c.stroke();
      box(c, x + 19, y + 2, 4, 4, "#ef476f");
    } else if (kind === "pericolo") {
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x + 14, y - 8);
      c.lineTo(x + 26, y + 14);
      c.lineTo(x + 2, y + 14);
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.moveTo(x + 14, y - 4);
      c.lineTo(x + 23, y + 12);
      c.lineTo(x + 5, y + 12);
      c.fill();
      box(c, x + 13, y + 1, 2, 6, INK);
      box(c, x + 13, y + 8, 2, 2, INK);
    }
  }

  // Segni per terra: non bloccano nessuno
  function paintMark(c, kind, cx, cy, variant) {
    const x = cx * T;
    const y = cy * T;
    if (kind === "strisce") {
      c.save();
      c.beginPath();
      c.rect(x, y + 8, T, 12);
      c.clip();
      box(c, x, y + 8, T, 12, "rgba(20,20,26,0.55)");
      c.fillStyle = "rgba(255,190,60,0.6)";
      for (let i = -1; i < 4; i++) {
        c.beginPath();
        c.moveTo(x + i * 10, y + 20);
        c.lineTo(x + i * 10 + 5, y + 20);
        c.lineTo(x + i * 10 + 14, y + 8);
        c.lineTo(x + i * 10 + 9, y + 8);
        c.fill();
      }
      c.restore();
    } else if (kind === "olio") {
      c.fillStyle = "rgba(10,10,18,0.45)";
      [[12, 14, 13, 7], [22, 19, 7, 4]].forEach(([dx, dy, a, b]) => {
        c.beginPath();
        c.ellipse(x + dx, y + dy, a, b, 0.2, 0, TAU);
        c.fill();
      });
      box(c, x + 7, y + 11, 8, 1, "rgba(160,200,255,0.3)");
    } else if (kind === "bossoli") {
      for (let i = 0; i < 9; i++) box(c, x + 2 + noise(cx, cy, i) * 23, y + 3 + noise(cy, cx, i) * 21, i % 2 ? 3 : 1.5, i % 2 ? 1.5 : 3, "#d9a521");
    } else if (kind === "crepa") {
      c.strokeStyle = "rgba(0,0,0,0.45)";
      c.lineWidth = 1.5;
      c.beginPath();
      [[2, 5], [10, 9], [13, 17], [22, 19], [27, 26]].forEach(([dx, dy], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
      c.moveTo(x + 13, y + 17);
      c.lineTo(x + 7, y + 25);
      c.moveTo(x + 10, y + 9);
      c.lineTo(x + 18, y + 4);
      c.stroke();
    } else if (kind === "vetri") {
      for (let i = 0; i < 7; i++) {
        const dx = noise(cx, cy, i) * 22;
        const dy = noise(cy, cx, i) * 20;
        c.fillStyle = i % 2 ? "rgba(190,230,245,0.65)" : "rgba(140,190,215,0.5)";
        c.beginPath();
        c.moveTo(x + dx, y + dy);
        c.lineTo(x + dx + 5, y + dy + 2);
        c.lineTo(x + dx + 2, y + dy + 5);
        c.fill();
      }
    } else if (kind === "freccia") {
      c.fillStyle = "rgba(253,243,211,0.3)";
      c.fillRect(x + 2, y + 11, 14, 6);
      c.beginPath();
      c.moveTo(x + 16, y + 6);
      c.lineTo(x + 26, y + 14);
      c.lineTo(x + 16, y + 22);
      c.fill();
    } else if (kind === "lettera") {
      c.fillStyle = "rgba(253,243,211,0.28)";
      c.font = "bold 40px monospace";
      c.textAlign = "center";
      c.fillText("ABC"[variant], x + 14, y + 28);
    } else if (kind === "piazzola") {
      // piazzola per l'elicottero
      c.strokeStyle = "rgba(255,190,60,0.5)";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x + T, y + T / 2, T * 2.1, 0, TAU);
      c.stroke();
      c.fillStyle = "rgba(253,243,211,0.4)";
      c.fillRect(x + T - 24, y - 14, 9, 56);
      c.fillRect(x + T + 15, y - 14, 9, 56);
      c.fillRect(x + T - 16, y + 10, 32, 9);
    }
  }

  // Riparo che si può rompere: intero, malconcio o a pezzi per terra
  function drawCover(c, q, x, y, t) {
    if (q.down > 0) {
      const col = { sabbia: "#a68d5c", cassa: "#8a6238", pallet: "#a17a4c", lamiera: "#7f8b9b", fusto: "#4a2a2a" }[q.kind];
      if (q.kind === "fusto") {
        c.fillStyle = "rgba(0,0,0,0.4)";
        c.beginPath();
        c.ellipse(x + 14, y + 15, 15, 9, 0, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 7; i++) box(c, x + noise(q.cx, q.cy, i) * 22, y + 6 + noise(q.cy, q.cx, i) * 16, 4 + (i % 3) * 2, 3, i % 2 ? col : "rgba(0,0,0,0.35)");
      return;
    }
    const jolt = q.shake > 0 ? Math.sin(t * 60) * 1.2 : 0;
    PAINT[q.kind](c, x + jolt, y, q.hp / q.max);
    if (q.hp < q.max * 0.55 && q.kind !== "sabbia" && q.kind !== "lamiera") {
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x + 8, y - 2);
      c.lineTo(x + 13, y + 6);
      c.lineTo(x + 10, y + 11);
      c.lineTo(x + 19, y + 20);
      c.stroke();
    }
  }

  // Piccolo scudo: sei attaccato a un riparo
  function drawShield(c, x, y) {
    [[INK, 0], ["#4cc9f0", 1.3]].forEach(([col, k]) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - 5 + k, y - 5 + k);
      c.lineTo(x + 5 - k, y - 5 + k);
      c.lineTo(x + 5 - k, y + 1);
      c.lineTo(x, y + 6 - k);
      c.lineTo(x - 5 + k, y + 1);
      c.fill();
    });
    box(c, x - 0.7, y - 3, 1.4, 6, "#ffffff");
  }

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

    fl.marks.forEach(([kind, x, y, variant]) => paintMark(b, kind, x, y, variant || 0));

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
        if (fl.cells[y * map.w + x] > 1 && !map.covers.some((q) => q.f === f && q.cx === x && q.cy === y)) box(b, x * T + 2, y * T + T - 6, T + 1, 7, "rgba(0,0,0,0.3)");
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
    const hung = new Set(fl.decor.map(([, x, y]) => `${x},${y}`));
    fl.rooms.forEach((room) => {
      const [rx, ry, rw] = room.rect;
      if (room.id === "erba" || room.id === "cocaina") neonSign(w, room.name, (rx + rw * 0.25) * T, ry * T - 8, LOOKS[room.id].neon);
      // vetrate accese in chiesa e oblò altrove
      const look = LOOKS[room.id];
      for (let x = rx + 1; x < rx + rw - 1; x += 3) {
        if (fl.cells[(ry - 1) * map.w + x] !== 1 || hung.has(`${x},${ry - 1}`) || room.id === "erba" || room.id === "cocaina" || room.id === "sagrato") continue;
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
    fl.decor.forEach(([kind, x, y, variant]) => { if (isWall(x, y) && !isWall(x, y + 1)) paintDecor(w, kind, x, y, variant || 0); });
    // Arredi, dal fondo verso chi guarda
    const things = fl.props.filter(([, x, y]) => !map.covers.some((q) => q.f === f && q.cx === x && q.cy === y)).map(([kind, x, y]) => ({ y, paint: () => PAINT[kind](w, x * T, y * T) }));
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
    const cloth = a.gold ? ["#f2c230", "#ffe07a"] : ["#eceaf2", "#fbfafe"];
    const dir = dirOf(a.aim);
    const sway = a.moving ? Math.sin(a.walk * 4.7) * 1.6 : Math.sin(clock * 1.6 + a.x) * 0.5;
    const bob = a.moving ? Math.abs(Math.sin(a.walk * 4.7)) * 1.5 : 0;
    const top = y - 27 - bob;
    const side = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    // croce: davanti di norma, alta mentre carica, giù di colpo quando colpisce
    const struck = a.hitT > 0 && a.swing <= 0;
    const raised = a.swing > 0 || a.charge > 0;
    const reach = struck ? 15 : 7;
    const hx = x + Math.cos(a.aim) * reach;
    const hy = y - 9 + Math.sin(a.aim) * reach * 0.6;
    const cross = () => {
      if (raised) {
        const k = Math.min(1, (a.charge || 0) / JACKERS.CHARGE.full);
        const jolt = k >= 1 ? Math.sin(clock * 40) * 0.8 : 0;
        if (k > 0.2) glow(c, x + side * 5 + 5, top - 10, 12 + k * 16, k >= 1 ? "#ff5d2e" : GOLD, 0.35 + k * 0.45);
        woodCross(c, x + side * 5 + 5 + jolt, top - 7 - k * 3, 0.5 + side * k * 0.35, 1.15 + k * 0.3);
      }
      else woodCross(c, hx, hy, struck ? a.aim + Math.PI / 2 : side * 0.12, 1);
    };
    c.fillStyle = "rgba(0,0,0,0.32)";
    c.beginPath();
    c.ellipse(x, y, 11, 4, 0, 0, TAU);
    c.fill();
    if (dir === "up") cross();
    // mantello
    c.lineJoin = "round";
    c.fillStyle = a.hurt > 0 ? "#ffb3c1" : cloth[0];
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
    c.fillStyle = a.hurt > 0 ? "#ffc9d3" : cloth[1];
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
      if (raised || struck) {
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
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(x, y + 7, 10, 3, 0, 0, TAU);
    c.fill();
    glow(c, x, y, 20, GOLD, 0.3 + Math.sin(t * 2) * 0.06);
    const py = y - 6;
    box(c, x - 11, py - 3, 22, 14, INK);
    box(c, x - 10, py - 2, 20, 4, "#6b3f22");
    for (let i = 0; i < 5; i++) box(c, x - 9 + i * 4, py - 2 + (i % 2), 2, 1, "#8f5a35");
    box(c, x - 10, py + 2, 20, 3, "#fdf0d5");
    box(c, x - 10, py + 5, 20, 2, "#c98a4b");
    box(c, x - 10, py + 7, 20, 3, "#fdf0d5");
    box(c, x - 10, py + 2, 20, 1, "#ffffff");
  }

  function drawPack(c, x, y, t) {
    const up = 0;
    glow(c, x, y, 18, "#06d6a0", 0.35 + Math.sin(t * 2) * 0.06);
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
    c.rotate(a.swing > 0 ? -s * 0.7 : a.hitT > 0 ? s * 0.9 : s * 0.06);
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
    glow(c, x, y - 3, 18, "#4cc9f0", 0.35 + Math.sin(t * 2) * 0.06);
    drawVial(c, x, y - 4);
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

  // Cristiano d'oro: bagliore e scintille
  function drawGold(c, a, x, y, t) {
    glow(c, x, y - 16, 30, GOLD, 0.5 + Math.sin(t * 4) * 0.1);
    drawFoe(c, a, x, y, "#fff6d0", t);
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.9 + i / 4) % 1;
      const px = x + Math.sin(i * 2.4 + Math.floor(t * 0.9 + i / 4)) * 14;
      const py = y - 6 - i * 9;
      const s = Math.sin(k * Math.PI) * 4;
      box(c, px - s, py - 0.75, s * 2, 1.5, "#ffffff");
      box(c, px - 0.75, py - s, 1.5, s * 2, "#ffffff");
    }
  }

  // In preghiera: aureola e note che salgono
  function drawPray(c, x, y, t) {
    c.strokeStyle = GOLD;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y - 44 + Math.sin(t * 3) * 1.5, 9, 3.2, 0, 0, TAU);
    c.stroke();
    const k = (t * 0.7) % 1;
    c.save();
    c.globalAlpha *= 1 - k;
    box(c, x + 12, y - 26 - k * 14, 2, 8, "#fdf3d3");
    box(c, x + 9, y - 20 - k * 14, 5, 3, "#fdf3d3");
    c.restore();
  }

  // Corsia della croce lanciata: si riempie, poi la croce parte
  function drawLane(c, x, y, ang, len, r, k) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.fillStyle = "rgba(239,71,111,0.2)";
    c.fillRect(0, -r, len, r * 2);
    c.fillStyle = "rgba(239,71,111,0.42)";
    c.fillRect(0, -r, len * k, r * 2);
    c.strokeStyle = "#ef476f";
    c.lineWidth = 2;
    c.strokeRect(0, -r, len, r * 2);
    c.fillStyle = "rgba(255,209,102,0.85)";
    for (let d = 20; d < len - 8; d += 34) {
      c.beginPath();
      c.moveTo(d, -6);
      c.lineTo(d + 9, 0);
      c.lineTo(d, 6);
      c.fill();
    }
    c.restore();
  }

  // Spicchio del colpo da vicino del Vescovo
  function drawCone(c, x, y, ang, r, k) {
    c.save();
    c.fillStyle = "rgba(239,71,111,0.2)";
    c.strokeStyle = "#ef476f";
    c.lineWidth = 2;
    [r, r * k].forEach((q, i) => {
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, Math.max(1, q), ang - 1.1, ang + 1.1);
      c.closePath();
      c.fill();
      if (!i) c.stroke();
    });
    c.restore();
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
    T, H, S, INK, GOLD, drawCover, drawShield, LOOKS, PAINT, floorArt, drawSurvivor, drawFoe, drawCake, drawPack, drawBullet, drawBoss, drawVial, drawHoly, drawWet, drawCrown, drawZone, drawLane, drawCone, drawBell, drawGold, drawPray, weaponIcon, woodCross, neonSign, box, block, glow, plant, makeCanvas, dirOf
  };
})();
