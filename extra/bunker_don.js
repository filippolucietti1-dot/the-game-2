// ==========================================
// EXTRA/BUNKER_DON.JS - La botola nella Chiesa di Vallà e il bunker del Don
// Un rifugio antiatomico diventato chill room: divano, lucine, stereo e fumo.
// Le due porte blindate portano ai due minigiochi di Time Jackers.
// ==========================================
(function () {
  if (typeof MAPS === "undefined" || !window.EXTRA || !MAPS.chiesa_valla || typeof drawTile !== "function") return;

  // ----------------------------------------
  // 1. MAPPA, PASSAGGI E PORTE
  // ----------------------------------------
  const ID = "bunker_don";
  const HATCH = { x: 10, y: 1 };
  const DOORS = [
    { col: 8, mode: "cristiano", lines: ["SCAPPA DAL", "CRISTIANO!"], color: "#ef476f" },
    { col: 12, mode: "tutti", lines: ["TUTTI CONTRO", "TUTTI"], color: "#4cc9f0" }
  ];

  MAPS[ID] = {
    id: ID,
    name: "Bunker del Don",
    // Qui conta solo dove si cammina (=): il disegno è tutto nella sezione 2
    layout: [
      "XXXXXXXXXXXXXXX",
      "XXXXXXXXXXXXXXX",
      "X=============X",
      "XXXX=======XXXX",
      "XX=XX======XXXX",
      "X==========XXXX",
      "X=============X",
      "X======Z======X",
      "XXXXXXXXXXXXXXX"
    ],
    portals: [{ x: 7, y: 7, toMap: "chiesa_valla", toX: HATCH.x, toY: 2, toDir: "down" }],
    entities: []
  };
  INTERIOR_MAPS.add(ID);
  EXTRA.upsertPortal("chiesa_valla", { ...HATCH, toMap: ID, toX: 7, toY: 6, toDir: "up" });

  DOORS.forEach((d) => {
    [-1, 0, 1].forEach((dx) => EXTRA.upsertEntity(ID, {
      id: `porta_${d.mode}_${dx + 1}`,
      type: "invisible",
      x: d.col + dx,
      y: 1,
      interact: () => { if (window.TIME_JACKERS) TIME_JACKERS.open(d.mode); }
    }));
  });

  const DON_LINES = [
    ["Oh! Chiudi la botola, che esce il fumo.", "L'hanno costruito nel '62 per la bomba. La bomba non è mai arrivata, io sì."],
    ["Di sopra faccio il Don. Qua sotto sono in ferie.", "E comunque è incenso. Incenso di Vedelago."],
    ["Quelli col cappuccio bianco? Una setta. Gente fissata, mi ha occupato la chiesa.", "Se ti prendono con la croce due volte, diventi uno di loro. Io ti ho avvisato."],
    ["Il Tiramisù lo faccio io. Mascarpone, savoiardi e un segreto.", "Il segreto è che cura le ferite. Non chiedere come."]
  ];
  let donTurn = 0;

  EXTRA.addNpc(ID, {
    id: "don_bunker_npc",
    speaker: "IL DON",
    x: 2,
    y: 4,
    dir: "down",
    shirtColor: "#1b1d26",
    hairColor: "#ced4da",
    hairStyle: "bald",
    interact: (game) => {
      const lines = DON_LINES[donTurn % DON_LINES.length];
      donTurn++;
      game.say("IL DON", lines, () => {
        game.ask("IL DON", "Allora, da che porta passi?", [
          { text: "Come funzionano le due porte?", action: () => game.say("IL DON", [
            "A sinistra «Scappa dal Cristiano!»: resisti in chiesa, scendi nel laboratorio e fai più soldi degli altri.",
            "I soldi portali su al confessionale: io li tengo al sicuro. Una piccola offerta, il venti per cento.",
            "A destra «Tutti contro Tutti»: un palazzo di tre piani, quattro minuti, e vince chi ne stende di più."
          ]) },
          { text: "Ci penso, Don", action: () => game.say("IL DON", ["Con calma. Qua sotto il tempo non passa."]) }
        ]);
      });
    }
  });

  // ----------------------------------------
  // 2. DISEGNO DEL BUNKER (una volta sola, poi a pezzi)
  // ----------------------------------------
  const INK = "#0d0e16";
  let art = null;

  function box(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  function framed(c, x, y, w, h, color) {
    box(c, x - 1, y - 1, w + 2, h + 2, INK);
    box(c, x, y, w, h, color);
    box(c, x, y, w, 2, "rgba(255,255,255,0.22)");
    box(c, x, y + h - 2, w, 2, "rgba(0,0,0,0.3)");
  }

  function paintDoor(c, d) {
    const x = d.col * 32 - 32;
    // telaio a strisce gialle e nere, porta d'acciaio col volante
    box(c, x + 2, 6, 92, 58, INK);
    for (let i = 0; i < 12; i++) {
      box(c, x + 4 + i * 7.4, 8, 3.7, 4, "#ffd166");
      if (i < 7) {
        box(c, x + 4, 12 + i * 7.4, 4, 3.7, "#ffd166");
        box(c, x + 88, 12 + i * 7.4, 4, 3.7, "#ffd166");
      }
    }
    framed(c, x + 11, 15, 74, 49, "#5d6675");
    box(c, x + 47, 32, 2, 32, INK);
    [[15, 19], [79, 19], [15, 58], [79, 58]].forEach(([a, b]) => box(c, x + a, b, 3, 3, "#aab4c3"));
    box(c, x + 14, 40, 14, 4, "#3f4754");
    box(c, x + 68, 40, 14, 4, "#3f4754");
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x + 48, 52, 8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#c3ccd9";
    c.lineWidth = 2.5;
    c.stroke();
    box(c, x + 40, 51, 16, 2, "#c3ccd9");
    box(c, x + 47, 44, 2, 16, "#c3ccd9");
    // insegna
    framed(c, x + 6, 12, 84, 26, "#141624");
    c.strokeStyle = d.color;
    c.lineWidth = 1;
    c.strokeRect(x + 8.5, 14.5, 79, 21);
    c.font = "bold 10px monospace";
    c.textAlign = "center";
    c.fillStyle = d.color;
    d.lines.forEach((l, i) => c.fillText(l, x + 48, 23 + i * 10));
  }

  function paintBunker() {
    const cv = document.createElement("canvas");
    cv.width = 480;
    cv.height = 288;
    const c = cv.getContext("2d");
    // cemento armato
    box(c, 0, 0, 480, 288, "#2a2d36");
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 15; x++) {
        const solid = y < 2 || y === 8 || x === 0 || x === 14;
        const px = x * 32;
        const py = y * 32;
        if (solid) {
          box(c, px, py, 32, 32, y < 2 ? "#5b606c" : "#343843");
          if (y < 2) {
            box(c, px, py, 32, 1, "rgba(255,255,255,0.10)");
            box(c, px, py, 1, 32, "rgba(0,0,0,0.22)");
            box(c, px + 7, py + 8, 2, 2, "rgba(0,0,0,0.35)");
            box(c, px + 23, py + 8, 2, 2, "rgba(0,0,0,0.35)");
          }
        } else {
          box(c, px, py, 32, 32, (x + y) % 2 ? "#454954" : "#41454f");
          box(c, px, py, 32, 1, "rgba(0,0,0,0.25)");
          box(c, px, py, 1, 32, "rgba(0,0,0,0.25)");
          if ((x * 7 + y * 13) % 9 === 0) box(c, px + 9, py + 13, 12, 1, "rgba(0,0,0,0.35)");
        }
      }
    }
    box(c, 0, 58, 480, 6, "#3d414c");
    box(c, 32, 64, 416, 7, "rgba(0,0,0,0.32)");
    box(c, 30, 64, 2, 192, INK);
    box(c, 448, 64, 2, 192, INK);
    box(c, 30, 255, 420, 2, INK);
    // tubi sul muro
    [[4, "#8c5a3c"], [11, "#6f7a88"]].forEach(([y, col]) => {
      box(c, 0, y - 3 - 1, 480, 6, INK);
      box(c, 0, y - 3, 480, 4, col);
      box(c, 0, y - 3, 480, 1, "rgba(255,255,255,0.3)");
      for (let x = 20; x < 480; x += 74) box(c, x, y - 5, 5, 8, "#474d59");
    });
    DOORS.forEach((d) => paintDoor(c, d));
    // simbolo del rifugio e scritta sbiadita tra le porte
    c.fillStyle = "#ffd166";
    c.beginPath();
    c.arc(336, 33, 13, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = INK;
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      c.beginPath();
      c.moveTo(336, 33);
      c.arc(336, 33, 11, a - 0.5, a + 0.5);
      c.fill();
    }
    c.fillStyle = "#ffd166";
    c.beginPath();
    c.arc(336, 33, 3, 0, Math.PI * 2);
    c.fill();
    c.font = "bold 8px monospace";
    c.textAlign = "center";
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.fillText("1962", 336, 55);

    // --- angolo chill ---
    c.save();
    c.translate(0, -32);
    // tappeto
    framed(c, 38, 182, 148, 72, "#7a2f52");
    c.strokeStyle = "#ffd166";
    c.lineWidth = 2;
    c.strokeRect(43, 187, 138, 62);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? "#ffd166" : "#4cc9f0";
      c.beginPath();
      c.moveTo(58 + i * 21, 210);
      c.lineTo(66 + i * 21, 218);
      c.lineTo(58 + i * 21, 226);
      c.lineTo(50 + i * 21, 218);
      c.fill();
    }
    // divano sfondato (il Don ci sta seduto in mezzo)
    framed(c, 34, 142, 92, 22, "#5b3a6b");
    framed(c, 34, 162, 92, 24, "#76508a");
    box(c, 64, 162, 1, 22, "rgba(0,0,0,0.4)");
    box(c, 96, 162, 1, 22, "rgba(0,0,0,0.4)");
    framed(c, 32, 154, 8, 32, "#4a2d58");
    framed(c, 120, 154, 8, 32, "#4a2d58");
    box(c, 104, 168, 10, 5, "#3a2247");
    box(c, 106, 170, 3, 6, "#e9d8a6"); // l'imbottitura che esce
    // tavolino con posacenere, accendino e cartine
    framed(c, 133, 172, 26, 15, "#8a6242");
    c.fillStyle = "#c9d1dc";
    c.beginPath();
    c.ellipse(142, 178, 6, 3.5, 0, 0, Math.PI * 2);
    c.fill();
    box(c, 141, 172, 2, 6, "#ffffff");
    box(c, 141, 171, 2, 2, "#ff7b2e");
    box(c, 151, 175, 4, 6, "#06d6a0");
    // poster
    framed(c, 6, 74, 20, 28, "#1b6b45");
    box(c, 6, 83, 20, 9, "#ffd166");
    box(c, 6, 92, 20, 10, "#b5305a");
    // --- magazzino e stereo ---
    for (let s = 0; s < 3; s++) {
      const x = 353 + s * 32;
      framed(c, x, 140, 31, 62, "#30343f");
      for (let r = 0; r < 3; r++) {
        box(c, x + 1, 156 + r * 19, 29, 3, "#8d93a1");
        for (let k = 0; k < 4; k++) {
          const col = ["#ef476f", "#ffd166", "#06d6a0", "#a9b4c4"][(k + r * 2 + s) % 4];
          box(c, x + 3 + k * 7, 146 + r * 19, 5, 10, col);
          box(c, x + 3 + k * 7, 150 + r * 19, 5, 3, "rgba(255,255,255,0.6)");
        }
      }
    }
    framed(c, 353, 203, 95, 19, "#1c1e29");
    [364, 436].forEach((x) => {
      c.fillStyle = "#4b5160";
      c.beginPath();
      c.arc(x, 212, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x, 212, 3, 0, Math.PI * 2);
      c.fill();
    });
    // scaletta per risalire
    framed(c, 226, 256, 28, 32, "#22252f");
    box(c, 231, 256, 3, 32, "#c49a5c");
    box(c, 246, 256, 3, 32, "#c49a5c");
    for (let i = 0; i < 4; i++) box(c, 231, 260 + i * 7, 18, 3, "#e0b878");
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.font = "bold 8px monospace";
    c.fillText("CHIESA", 240, 298);
    c.restore();
    cv.addEventListener("contextrestored", () => { art = null; });
    return cv;
  }

  function paintHatch(c, sx, sy) {
    box(c, sx + 2, sy + 4, 28, 25, INK);
    box(c, sx + 4, sy + 6, 24, 21, "#6d5236");
    box(c, sx + 7, sy + 9, 18, 15, "#07070d");
    box(c, sx + 11, sy + 10, 2, 14, "#c49a5c");
    box(c, sx + 19, sy + 10, 2, 14, "#c49a5c");
    [12, 16, 20].forEach((y) => box(c, sx + 11, sy + y, 10, 2, "#e0b878"));
    // il coperchio aperto, appoggiato al muro
    box(c, sx + 3, sy - 9, 26, 13, INK);
    box(c, sx + 4, sy - 8, 24, 11, "#8a6845");
    box(c, sx + 4, sy - 4, 24, 1, "#5c4229");
    box(c, sx + 14, sy - 6, 5, 2, "#c3ccd9");
  }

  // ----------------------------------------
  // 3. AGGANCIO AL DISEGNO DEL GIOCO
  // ----------------------------------------
  const baseDrawTile = drawTile;
  drawTile = function (ch, col, row, sx, sy, map) {
    if (map.id === ID) {
      if (!art) art = paintBunker();
      ctx.drawImage(art, col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE, sx, sy, TILE_SIZE, TILE_SIZE);
      return;
    }
    baseDrawTile(ch, col, row, sx, sy, map);
    // Dopo l'ultima casella, così il coperchio non viene coperto dal muro
    if (map.id === "chiesa_valla" && col === HATCH.x && row === HATCH.y) paintHatch(ctx, sx, sy);
  };

  if (window.VISUALS && typeof VISUALS.renderWorldEffects === "function") {
    const baseEffects = VISUALS.renderWorldEffects;
    VISUALS.renderWorldEffects = function (c, map, camX, camY, entities) {
      baseEffects(c, map, camX, camY, entities);
      const t = performance.now() / 1000;
      if (map.id === "chiesa_valla") {
        // un filo di fumo esce dalla botola
        for (let i = 0; i < 4; i++) {
          const k = (t * 0.35 + i / 4) % 1;
          c.fillStyle = `rgba(214, 226, 214, ${(0.3 * (1 - k)).toFixed(3)})`;
          c.beginPath();
          c.arc(HATCH.x * 32 + 16 - camX + Math.sin(t + i * 2) * 5, HATCH.y * 32 + 14 - camY - k * 34, 3 + k * 6, 0, Math.PI * 2);
          c.fill();
        }
        return;
      }
      if (map.id !== ID) return;
      // lucine appese
      const cols = ["#ef476f", "#ffd166", "#06d6a0", "#4cc9f0"];
      for (let i = 0; i < 15; i++) {
        const x = 34 + i * 29.5 - camX;
        const y = 70 + Math.sin((i / 3.5) * Math.PI) * 4 - camY;
        const on = Math.sin(t * 2.2 + i * 1.7) > -0.3;
        c.globalAlpha = on ? 0.28 : 0.08;
        c.fillStyle = cols[i % 4];
        c.beginPath();
        c.arc(x, y, 8, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = on ? 1 : 0.5;
        c.fillRect(x - 1.5, y - 1.5, 3, 4);
      }
      c.globalAlpha = 1;
      // fumo sopra il divano e lucette dello stereo
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.16 + i / 9) % 1;
        c.fillStyle = `rgba(206, 220, 208, ${(0.2 * Math.sin(k * Math.PI)).toFixed(3)})`;
        c.beginPath();
        c.arc(142 + Math.sin(t * 0.6 + i * 2.1) * (8 + k * 34) - camX, 140 - k * 74 - camY, 5 + k * 15, 0, Math.PI * 2);
        c.fill();
      }
      for (let i = 0; i < 7; i++) {
        const h = 3 + Math.abs(Math.sin(t * 5 + i * 1.3)) * 9;
        c.fillStyle = i > 4 ? "#ef476f" : "#06d6a0";
        c.fillRect(379 + i * 6 - camX, 186 - h - camY, 4, h);
      }
      // luce d'emergenza sopra le porte
      const pulse = 0.1 + Math.max(0, Math.sin(t * 2)) * 0.12;
      DOORS.forEach((d) => {
        const x = d.col * 32 + 16 - camX;
        const grad = c.createRadialGradient(x, 70 - camY, 4, x, 70 - camY, 80);
        grad.addColorStop(0, d.color);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        c.globalAlpha = pulse;
        c.fillStyle = grad;
        c.fillRect(x - 80, 64 - camY, 160, 90);
        c.globalAlpha = 1;
      });
    };
  }

  // Un avviso la prima volta che si entra in chiesa
  let told = false;
  setInterval(() => {
    if (told || typeof gameStarted === "undefined" || !gameStarted || state.mapId !== "chiesa_valla") return;
    told = true;
    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") UI_PLUS.toast("Dalla botola vicino all'altare esce del fumo...", { icon: "💨", tone: "cyan", duration: 3200 });
  }, 700);
})();
