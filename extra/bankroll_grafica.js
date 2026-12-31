// ==========================================
// EXTRA/BANKROLL_GRAFICA.JS - Disegni di Bankroll: tabellone, caselle, schede, dadi, pedine
// Tinte piatte e poche cose sullo schermo: chiaro sopra col prezzo, scuro sotto col nome.
// Le regole stanno in bankroll_regole.js, i comandi in minigame_bankroll.js.
// ==========================================
(function () {
  if (!window.BANKROLL || !window.POKER_ART) return;

  // ----------------------------------------
  // 1. MISURE E COLORI
  // ----------------------------------------
  const ART = POKER_ART;
  const { W, H, GOLD } = ART;
  const SCALE = 3;              // scritte piccole: servono più punti che nel resto del gioco
  const { CELLS, SIZE } = BANKROLL;
  const U = 44;                 // larghezza di una casella
  const V = 32;                 // altezza
  const BOARD_W = U * 9;        // a destra resta la colonna dei giocatori
  const PANEL = { x: 72, y: 62, w: 252, h: 164 }; // il centro del tabellone
  const INK = "#1d1a26";
  const PALE = "#c3d5dd";
  const DARK = "#4d4a52";
  const SLATE = "#8fa3b0";
  // [chiaro, scuro] di ogni gruppo di città
  const COLORS = {
    verde: ["#a9cf6d", "#86b83c"], azzurro: ["#9fd3fa", "#52aef0"], rosa: ["#dc5590", "#a93d6b"], arancio: ["#ffc05c", "#f29a0c"],
    smeraldo: ["#5fd3ae", "#1f936e"], marrone: ["#de9b69", "#935428"], viola: ["#ab7ef0", "#6f3fc0"], rosso: ["#ff8b73", "#f2522f"]
  };
  // Colore di chi gioca, in ordine di turno
  const SEATS = ["#06d6a0", "#3aa0ff", "#ff5d8f", "#ffd166"];

  // ----------------------------------------
  // 2. PENNELLI (il primo parametro è sempre la tela)
  // ----------------------------------------
  function rect(c, x, y, w, h, fill, line) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    if (!line) return;
    c.strokeStyle = INK;
    c.lineWidth = line;
    c.strokeRect(x, y, w, h);
  }

  function poly(c, pts, fill, line = 0) {
    c.beginPath();
    pts.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (!line) return;
    c.strokeStyle = INK;
    c.lineWidth = line;
    c.lineJoin = "round";
    c.stroke();
  }

  function oval(c, x, y, rx, ry, fill, line = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (!line) return;
    c.strokeStyle = INK;
    c.lineWidth = line;
    c.stroke();
  }

  function stroke(c, pts, color, w) {
    c.beginPath();
    pts.forEach(([x, y]) => c.lineTo(x, y));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  function box(c, x, y, w, h, r, fill, line = 0, color = INK) {
    ART.roundRect(c, x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (!line) return;
    c.strokeStyle = color;
    c.lineWidth = line;
    c.stroke();
  }

  const font = (size) => `bold ${size}px 'Trebuchet MS', 'Segoe UI', Verdana, 'DejaVu Sans', sans-serif`;

  // Scritta; se supera maxW si rimpicciolisce
  function text(c, str, x, y, size, color, align = "center", maxW = 0) {
    c.font = font(size);
    if (maxW) {
      const w = c.measureText(str).width;
      if (w > maxW) c.font = font((size * maxW) / w);
    }
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  // Va a capo da sola e resta centrata su y
  function paragraph(c, str, x, y, size, color, maxW) {
    c.font = font(size);
    const lines = [""];
    str.split(" ").forEach((word) => {
      const last = lines[lines.length - 1];
      if (last && c.measureText(`${last} ${word}`).width > maxW) lines.push(word);
      else lines[lines.length - 1] = last ? `${last} ${word}` : word;
    });
    const step = size * 1.35;
    lines.forEach((line, i) => text(c, line, x, y + (i - (lines.length - 1) / 2) * step + size * 0.35, size, color));
  }

  const money = (n) => `${n < 0 ? "-" : ""}${String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ".")} $`;

  // ----------------------------------------
  // 3. FIGURE (larghe 48, alte 28)
  // ----------------------------------------
  const ICONS = {
    treno(c) {
      stroke(c, [[2, 26], [46, 26]], "#6b5a4a", 1.6);
      box(c, 8, 5, 32, 18, 5, "#d62f45", 1);
      rect(c, 12, 8, 10, 7, "#bfe6f5", 0.8);
      rect(c, 26, 8, 10, 7, "#bfe6f5", 0.8);
      rect(c, 8.6, 17.4, 31, 2, GOLD);
      [14, 24, 34].forEach((x) => oval(c, x, 23.5, 2.4, 2.4, "#333333", 1));
    },
    porto(c) {
      rect(c, 2, 23, 44, 5, "#3d8fd1");
      rect(c, 17, 9, 16, 7, "#fdfcf8", 0.9);
      rect(c, 20, 3, 4, 6, "#e63950", 0.9);
      rect(c, 27, 3, 4, 6, "#e63950", 0.9);
      [20, 24.4, 28.8].forEach((x) => oval(c, x, 12.5, 1.2, 1.2, "#3d8fd1"));
      poly(c, [[5, 16], [43, 16], [37, 25], [11, 25]], "#26425f", 1);
    },
    aereo(c) {
      c.save();
      c.translate(24, 14);
      c.rotate(-0.28);
      poly(c, [[-3, 1], [-9, 11], [-4, 11], [7, 1]], "#b9c4d6", 1);
      box(c, -17, -4, 34, 8, 4, "#fdfcf8", 1);
      poly(c, [[-16, -2], [-20, -10], [-15, -10], [-9, -4]], "#e63950", 1);
      poly(c, [[-1, -4], [-6, -11], [-2, -11], [6, -4]], "#b9c4d6", 1);
      [-6, -1, 4, 9].forEach((x) => oval(c, x, -0.8, 1.1, 1.1, "#4a90c2"));
      c.restore();
    },
    luce(c) {
      oval(c, 24, 11, 9.4, 9.4, "#ffc93c", 1);
      poly(c, [[18, 16], [30, 16], [28, 21], [20, 21]], "#ffc93c");
      oval(c, 20.6, 7.6, 2.8, 2.8, "#fff3c9");
      stroke(c, [[21.4, 19.5], [21.4, 13], [24, 15.4], [26.6, 13], [26.6, 19.5]], "#e8891c", 1.6);
      box(c, 19.6, 20.6, 8.8, 2.4, 1, "#8fa3b0");
      box(c, 20.2, 23.2, 7.6, 2.4, 1, "#6f8593");
      box(c, 21.8, 25.6, 4.4, 1.8, 0.9, "#4c5f6b");
    },
    luck(c) {
      stroke(c, [[24, 14], [28, 27]], "#1f7a43", 2);
      [[19, 9.5], [29, 9.5], [19, 18], [29, 18]].forEach(([x, y]) => oval(c, x, y, 5.4, 4.6, "#35b56a", 1));
      oval(c, 24, 13.8, 2.6, 2.6, "#35b56a");
    },
    start(c) {
      poly(c, [[11, 10], [25, 10], [25, 3.5], [38, 14], [25, 24.5], [25, 18], [11, 18]], "#06d6a0");
    },
    jail(c) {
      box(c, 14, 3, 20, 21, 2, "#cfd8e6");
      [18.6, 24, 29.4].forEach((x) => rect(c, x - 1.1, 3, 2.2, 21, "#6d7a94"));
      rect(c, 14, 3, 20, 2.6, "#6d7a94");
      rect(c, 14, 21.4, 20, 2.6, "#6d7a94");
    },
    auction(c) {
      c.save();
      c.translate(24, 10);
      c.rotate(0.65);
      rect(c, -1.8, 3, 3.6, 15, "#b5763a");
      box(c, -9, -6, 18, 9.6, 2, "#8a5426");
      rect(c, -6.4, -6, 2.2, 9.6, GOLD);
      rect(c, 4.2, -6, 2.2, 9.6, GOLD);
      c.restore();
    }
  };

  function drawIcon(c, name, x, y, k) {
    c.save();
    c.translate(x - 24 * k, y);
    c.scale(k, k);
    ICONS[name](c);
    c.restore();
  }

  // Casette verdi e albergo rosso, come nel Monopoly. x, y = centro della base
  function drawHouse(c, x, y, hotel = false) {
    const [wall, roof, door] = hotel ? ["#e2343f", "#b7222d", "#8f1620"] : ["#35b558", "#23893f", "#176a2e"];
    const [w, h, top, ridge] = hotel ? [7.6, 5.2, 8.8, 5] : [3.7, 4.4, 8, 0];
    const eave = w + 1.1;
    const tiles = [[-eave, -h], [-ridge, -top], [ridge, -top], [eave, -h]];
    c.save();
    c.translate(x, y);
    // Bordo bianco: si stacca anche dalle città verdi e rosse
    c.lineJoin = "round";
    c.lineWidth = 1.7;
    c.strokeStyle = "#ffffff";
    c.beginPath();
    [[-w, 0], [-w, -h], ...tiles, [w, -h], [w, 0]].forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.stroke();
    rect(c, -w, -h, w * 2, h, wall);
    poly(c, tiles, roof);
    rect(c, -0.9, -2.6, 1.8, 2.6, door);
    if (hotel) [-5.9, -3.6, 2.2, 4.5].forEach((wx) => rect(c, wx, -3.8, 1.4, 1.6, "#ffd9a0"));
    c.restore();
  }

  // Una o due casette, oppure l'albergo al posto della terza
  function drawHouses(c, n, x, y) {
    if (n >= 3) drawHouse(c, x, y, true);
    else for (let k = 0; k < n; k++) drawHouse(c, x + (k - (n - 1) / 2) * 12.5, y);
  }

  // ----------------------------------------
  // 4. TABELLONE (9 x 9 caselle sul bordo: si parte in basso a sinistra e si sale)
  // ----------------------------------------
  function cellPos(i) {
    if (i < 8) return [0, (8 - i) * V];
    if (i < 16) return [(i - 8) * U, 0];
    if (i < 24) return [8 * U, (i - 16) * V];
    return [(32 - i) * U, 8 * V];
  }

  function cellAt(x, y) {
    if (x < 0 || y < 0 || x >= BOARD_W || y >= H) return -1;
    return CELLS.findIndex((_, i) => {
      const [cx, cy] = cellPos(i);
      return x >= cx && x < cx + U && y >= cy && y < cy + V;
    });
  }

  function paintCell(c, i, ownMap, houseMap) {
    const own = ownMap[i] === undefined ? -1 : ownMap[i];
    const houses = houseMap[i] || 0;
    const cell = CELLS[i];
    const [x, y] = cellPos(i);
    const mid = x + U / 2;
    const w = U - 1.6;
    const h = V - 1.6;
    if (cell.kind === "city") {
      const [light, dark] = COLORS[cell.color];
      rect(c, x + 0.8, y + 0.8, w, h, dark);
      rect(c, x + 0.8, y + 0.8, w, 10.4, light);
      if (own < 0) text(c, money(cell.price), mid, y + 8.9, 8, "#ffffff");
      const words = cell.name === "HONG KONG" && !houses ? ["HONG", "KONG"] : [cell.name];
      if (words.length > 1) words.forEach((word, k) => text(c, word, mid, y + 19.6 + k * 8.2, 7.4, "#ffffff"));
      else text(c, cell.name, mid, y + (houses ? 20 : 24.2), 8.4, "#ffffff", "center", 39.5);
    } else if (cell.kind === "secret") {
      rect(c, x + 0.8, y + 0.8, w, h, "#241f33");
      c.strokeStyle = GOLD;
      c.lineWidth = 1.6;
      c.strokeRect(x + 1.6, y + 1.6, w - 1.6, h - 1.6);
      text(c, "?", mid, y + 22.6, 18, GOLD);
    } else if (cell.kind === "line") {
      rect(c, x + 0.8, y + 0.8, w, h, "#edf5f7");
      drawIcon(c, cell.id, mid, y + 11.2, 0.68);
      text(c, cell.name, mid, y + 9.4, 7.6, "#5c9a1f", "center", 41);
    } else {
      drawIcon(c, cell.kind, mid, y + 1.6, 0.72);
      box(c, x + 1.5, y + 21.4, U - 3, 9.2, 4.6, SLATE);
      text(c, cell.name, mid, y + 28.6, 7.2, "#ffffff", "center", 36);
    }
    if (own < 0) return;
    // Di chi è: come su Plato, al posto del prezzo c'è l'affitto sul colore del proprietario
    const rent = rentNow(i, own, ownMap, houseMap);
    box(c, x + 2, y + 1.4, U - 4, 10.6, 1.5, SEATS[own], 1, "#ffffff");
    text(c, money(rent), mid, y + 9.6, 8.2, "#1d1a26");
    drawHouses(c, houses, mid, y + 30.4);
  }

  const rentNow = (i, own, ownMap, houseMap) => BANKROLL.rentOf({ own: ownMap, houses: houseMap }, i);

  function paintColosseum(c, cx, y) {
    c.save();
    c.translate(cx, y);
    oval(c, 0, 58, 74, 13, "rgba(30, 60, 80, 0.16)");
    [[36, 66, "#d9c9a4", "#7d6a4c"], [17, 63, "#e4d6b4", "#8b7655"], [-2, 60, "#efe4c8", "#9a8462"]].forEach(([top, rx, wall, hole]) => {
      const ry = rx * 0.17;
      c.beginPath();
      c.ellipse(0, top + 20, rx, ry, 0, 0, Math.PI);
      c.lineTo(-rx, top);
      c.lineTo(rx, top);
      c.closePath();
      c.fillStyle = wall;
      c.fill();
      for (let i = -5; i <= 5; i++) {
        const near = Math.cos(i * 0.26);
        const x = Math.sin(i * 0.26) * rx * 0.97;
        const half = near * 3 + 0.6;
        const yy = top + 6 + ry * near;
        c.fillStyle = hole;
        c.beginPath();
        c.ellipse(x, yy + near * 3, half, 3, 0, Math.PI, 0);
        c.lineTo(x + half, yy + 10);
        c.lineTo(x - half, yy + 10);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.ellipse(0, top, rx, ry, 0, 0, Math.PI);
      c.strokeStyle = "#fffaf0";
      c.lineWidth = 2.6;
      c.stroke();
    });
    oval(c, 0, -2, 60, 10.2, "#fffaf0");
    oval(c, 0, -1, 54, 8, "#c9a978");
    oval(c, 0, 1, 44, 5, "#e7c98f");
    [[-34, -22, "#4cc9f0"], [0, -26, "#f2522f"], [34, -22, "#06d6a0"]].forEach(([x, top, color]) => {
      rect(c, x - 0.7, top, 1.4, 24, "#8b7655");
      poly(c, [[x, top], [x + 13, top + 3.6], [x, top + 7.4]], color);
    });
    c.restore();
  }

  // Il tabellone cambia solo quando si compra, si vende o si costruisce: si tiene da parte
  let sheet = null;
  let sheetKey = "";

  function drawBoard(c, own, houses) {
    if (!sheet) {
      sheet = document.createElement("canvas");
      sheet.width = W * SCALE;
      sheet.height = H * SCALE;
      sheet.addEventListener("contextrestored", () => { sheetKey = ""; });
    }
    const key = CELLS.map((_, i) => `${own[i] === undefined ? "" : own[i]}.${houses[i] || 0}`).join();
    if (key !== sheetKey) {
      sheetKey = key;
      const s = sheet.getContext("2d");
      s.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      rect(s, 0, 0, W, H, DARK);
      rect(s, 0, 0, BOARD_W, H, "#ffffff");
      rect(s, BOARD_W, 0, 2.5, H, "#93a7ab");
      CELLS.forEach((_, i) => paintCell(s, i, own, houses));
      box(s, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6, PALE);
    }
    c.drawImage(sheet, 0, 0, W, H);
  }

  // Bordo che pulsa attorno a una casella (dove si è appena arrivati)
  function drawGlow(c, i, t) {
    const [x, y] = cellPos(i);
    c.strokeStyle = `rgba(29, 26, 38, ${0.55 + 0.35 * Math.sin(t / 130)})`;
    c.lineWidth = 2.4;
    c.strokeRect(x + 1.2, y + 1.2, U - 2.4, V - 2.4);
  }

  // Bordo bianco che lampeggia: casella da toccare durante l'asta
  function drawPick(c, i, t) {
    const [x, y] = cellPos(i);
    const on = 0.5 + 0.5 * Math.sin(t / 170);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.strokeRect(x + 2, y + 2, U - 4, V - 4);
    c.strokeStyle = `rgba(255, 255, 255, ${0.35 + 0.65 * on})`;
    c.lineWidth = 2.6;
    c.strokeRect(x + 2, y + 2, U - 4, V - 4);
  }

  // ----------------------------------------
  // 5. PEDINE: stanno sopra la casella, così si capisce bene dove sono
  // ----------------------------------------
  // x, y = piedi della pedina (in basso non deve uscire dallo schermo)
  function track(i) {
    const [x, y] = cellPos(((i % SIZE) + SIZE) % SIZE);
    return [x + 22, Math.min(y + 29, 284)];
  }

  // pos può stare a metà tra due caselle
  function trackAt(pos) {
    const i = Math.floor(pos);
    const f = pos - i;
    const [ax, ay] = track(i);
    if (!f) return [ax, ay];
    const [bx, by] = track(i + 1);
    return [ax + (bx - ax) * f, ay + (by - ay) * f];
  }

  function heading(pos) {
    const k = ((pos % SIZE) + SIZE) % SIZE;
    return k < 8 ? "up" : k < 16 ? "right" : k < 24 ? "down" : "left";
  }

  function drawPawn(c, id, seat, x, y, opts = {}) {
    const prof = FRIENDS_DB[id] || NICK_PROFILE;
    const k = opts.size || 1;
    const s = 0.74 * k;
    if (!opts.flying) {
      oval(c, x, y, 8 * k, 2.8 * k, "rgba(20, 40, 60, 0.22)");
      c.beginPath();
      c.ellipse(x, y, 8.6 * k, 3 * k, 0, 0, Math.PI * 2);
      c.strokeStyle = SEATS[seat];
      c.lineWidth = 2;
      c.stroke();
    }
    c.save();
    c.translate(x, y - (opts.lift || 0));
    if (opts.angle) {
      c.translate(0, -12 * s);
      c.rotate(opts.angle);
      c.translate(0, 12 * s);
    }
    c.scale(s, s);
    c.translate(-16, -30);
    const t = performance.now() / 1000;
    drawCharacter(0, 0, opts.dir || "down", prof.shirtColor, prof.hairColor, Boolean(opts.walk),
      opts.walk ? Math.floor(t * 8) % 2 : 0, prof.hairStyle, id, opts.walk ? (t * 8) % 1 : 0, c);
    c.restore();
    if (opts.mark) {
      const my = Math.max(y - 29 + Math.sin(t * 6) * 1.2, 0);
      poly(c, [[x - 4, my], [x + 4, my], [x, my + 5]], "#f2522f");
    }
  }

  // ----------------------------------------
  // 6. DADI, SCHEDE, PULSANTI
  // ----------------------------------------
  const PIPS = {
    1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]
  };

  // x, y = centro del dado
  function drawDie(c, n, x, y, s, angle = 0, color = "#f2522f") {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    box(c, -s / 2, -s / 2 + s * 0.07, s, s, s * 0.22, "rgba(20, 40, 60, 0.22)");
    box(c, -s / 2, -s / 2, s, s, s * 0.22, "#ffffff");
    PIPS[n].forEach(([a, b]) => oval(c, s * (a * 0.25 - 0.25), s * (b * 0.25 - 0.25), s * 0.09, s * 0.09, color));
    c.restore();
  }

  // Le tre costruzioni della scheda: casetta, bottega, negozio. x, y = centro della base
  function drawBuilding(c, n, x, y, k = 1) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    const quad = (pts, color) => poly(c, pts, color);
    quad([[-19, 0], [0, -9.5], [19, 0], [0, 9.5]], ["#a8cf6b", "#c9d3d8", "#b9835f"][n]);
    quad([[-19, 0], [0, 9.5], [0, 12], [-19, 2.5]], ["#8ab653", "#a9b6bd", "#9a6847"][n]);
    quad([[19, 0], [0, 9.5], [0, 12], [19, 2.5]], ["#7aa446", "#97a5ad", "#865838"][n]);
    if (n === 0) {
      quad([[-12, -10], [0, -4], [0, 6], [-12, 0]], "#f2b9c4");
      quad([[0, -4], [12, -10], [12, 0], [0, 6]], "#dd98a6");
      quad([[0, -4], [12, -10], [6, -19]], "#dd98a6");
      quad([[-15, -10.5], [-6, -24], [6, -19], [0, -3]], "#b0553f");
      quad([[6, -19], [13.5, -9.5], [11, -8.4], [5.2, -16.6]], "#8f4030");
      quad([[-8.5, -5.2], [-4, -3], [-4, 1.6], [-8.5, -0.6]], "#fff3c9");
      quad([[4, -3], [8, -5], [8, 2], [4, 4]], "#7a4a35");
    } else {
      const top = n === 1 ? -15 : -20;
      quad([[-14, top], [0, top + 7], [0, 7], [-14, 0]], n === 1 ? "#f3a53c" : "#f4ead8");
      quad([[0, top + 7], [14, top], [14, 0], [0, 7]], n === 1 ? "#d98724" : "#dccdb2");
      quad([[-14, top], [0, top - 7], [14, top], [0, top + 7]], n === 1 ? "#6d7480" : "#8a6a55");
      quad([[-10.5, top], [0, top - 5], [10.5, top], [0, top + 5]], n === 1 ? "#8b939e" : "#a88670");
      quad([[-11.5, -7], [-2.5, -2.5], [-2.5, 3.6], [-11.5, -0.9]], "#bfe6f2");
      quad([[3, -2.8], [7, -4.8], [7, 2.8], [3, 4.8]], "#5a4334");
      quad([[8.6, -5.6], [12, -7.3], [12, -1.4], [8.6, 0.3]], "#a9d6e4");
      const tent = n === 1 ? "#ffd166" : "#3fb8a5";
      quad([[-14, -10.4], [0, -3.4], [-1.6, 0.2], [-16.4, -7.2]], tent);
      quad([[0, -3.4], [14, -10.4], [16.4, -7.2], [1.6, 0.2]], n === 1 ? "#e6b13e" : "#2e9c8b");
      if (n === 2) {
        rect(c, -17.6, -14, 2, 14, "#8a6a55");
        oval(c, -16.6, -18, 6.4, 6.4, "#f4a6c6");
        oval(c, -18.4, -20, 2.6, 2.6, "#fbc7dc");
      }
    }
    c.restore();
  }

  // Scheda di una proprietà come su Plato: prezzo, affitto, vendita e le tre costruzioni.
  // Quelle già costruite sono piene, le altre sbiadite. Restituisce l'altezza occupata
  const DEED = { x: 106, y: 31, w: 184, h: 212 };
  // hint = una riga che spiega perché adesso non si può comprare o costruire.
  // Se la proprietà è mia prende il posto del costo della casa: sotto ci sono i pulsanti
  function drawDeed(c, i, game, hint = "", mine = false) {
    const cell = CELLS[i];
    const { x, y, w, h } = DEED;
    const isCity = cell.kind === "city";
    const houses = BANKROLL.housesOn(game, i);
    const mid = x + w / 2;
    const cols = [x + 34, mid, x + w - 34];
    box(c, x + 2.5, y + 3, w, h, 7, "#3a3a3a");
    box(c, x, y, w, h, 7, "#ffffff");
    if (isCity) {
      c.save();
      ART.roundRect(c, x, y, w, h, 7);
      c.clip();
      rect(c, x, y, w, 28, COLORS[cell.color][1]);
      c.restore();
    }
    text(c, cell.name, mid, y + 19.5, 14, isCity ? "#ffffff" : "#5c9a1f", "center", w - 14);
    [["Prezzo", cell.price], ["Affitto", BANKROLL.ownerOf(game, i) < 0 ? cell.rent || BANKROLL.LINE_RENT : BANKROLL.rentOf(game, i)], ["Vendita", BANKROLL.sellValue(game, i)]].forEach(([label, n], k) => {
      text(c, label, cols[k], y + 45, 10.5, "#55565c", "center", 56);
      text(c, money(n), cols[k], y + 60, 13, "#2f2f35", "center", 56);
    });
    if (!isCity) {
      drawIcon(c, cell.id, mid, y + 76, 1.9);
      text(c, "Più ne hai di questo tipo, più rendono", mid, y + 147, 8.6, "#7b8088", "center", w - 20);
      if (hint) text(c, hint, mid, y + 164, 9, "#55565c", "center", w - 16);
      return;
    }
    cell.extra.forEach((n, k) => {
      const built = houses === k + 1;
      text(c, `+${money(n)}`, cols[k], y + 79, 9.6, built ? "#2a9d4a" : "#a5a8ad", "center", 56);
      c.save();
      if (houses <= k) c.globalAlpha *= 0.42;
      drawBuilding(c, k, cols[k], y + 116, 1.12);
      c.restore();
    });
    if (hint && mine) {
      text(c, hint, mid, y + 149, 9.6, "#c22338", "center", w - 12);
      return;
    }
    text(c, `Ogni casa costa ${money(cell.house)}`, mid, y + 149, 10.8, "#2f2f35", "center", w - 16);
    if (hint) text(c, hint, mid, y + 164, 9, "#55565c", "center", w - 16);
  }

  // Proprietà in piccolo, per gli elenchi e per l'Asta
  function drawTile(c, i, x, y, w, h, houses = 0) {
    const cell = CELLS[i];
    const isCity = cell.kind === "city";
    box(c, x, y + 1.5, w, h, 4, "rgba(20, 40, 60, 0.2)");
    box(c, x, y, w, h, 4, isCity ? COLORS[cell.color][1] : "#5b7f95");
    const size = Math.max(8, Math.min(14, h * 0.32));
    text(c, cell.name, x + w / 2, y + h / 2 + size * 0.36 + (houses ? Math.min(5, h * 0.2) : 0), size, "#ffffff", "center", w - 5);
    drawHouses(c, houses, x + w / 2, y + h / 2 - size * 0.42 + 1);
  }

  const TONES = { green: "#35a853", grey: SLATE, red: "#d8434f", blue: "#3a86d8", gold: "#e09a14", dark: "#302e35", white: "#ffffff" };

  function drawButton(c, b, focused) {
    const r = Math.min(b.h / 2, 14);
    c.save();
    if (b.disabled) c.globalAlpha = 0.38;
    box(c, b.x, b.y + 2, b.w, b.h, r, "rgba(20, 40, 60, 0.25)");
    box(c, b.x, b.y, b.w, b.h, r, TONES[b.tone] || TONES.grey);
    if (focused && !b.disabled) box(c, b.x - 1.6, b.y - 1.6, b.w + 3.2, b.h + 3.2, r + 1.6, null, 1.8, b.tone === "dark" ? "#ffffff" : INK);
    const size = b.size || Math.min(14, b.h * 0.46);
    text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + size * 0.36, size, b.tone === "white" ? INK : "#ffffff", "center", b.w - 10);
    c.restore();
  }

  // Banconota che vola
  function drawBill(c, x, y, s, spin, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.rotate(Math.sin(spin) * 0.5);
    c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(spin)));
    box(c, -s, -s * 0.5, s * 2, s, 1, "#59b36a");
    box(c, -s + 1, -s * 0.5 + 1, s * 2 - 2, s - 2, 1, null, 0.8, "#d6f5d9");
    oval(c, 0, 0, s * 0.3, s * 0.3, "#d6f5d9");
    c.restore();
  }

  window.BANKROLL_ART = {
    SCALE, U, V, BOARD_W, PANEL, INK, SEATS, COLORS,
    rect, box, oval, poly, text, paragraph, money,
    cellPos, cellAt, drawBoard, drawGlow, drawPick, drawIcon, paintColosseum,
    trackAt, heading, drawPawn, drawDie, DEED, drawDeed, drawBuilding, drawTile, drawButton, drawBill
  };
})();
