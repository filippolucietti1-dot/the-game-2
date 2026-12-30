// ==========================================
// EXTRA/POKER_GRAFICA.JS - Disegni del tavolo da poker: sala, carte, fiches, posti
// Coordinate come negli altri minigiochi (480x288), ma disegnate al doppio della
// risoluzione così carte e numeri si leggono bene anche sul telefono.
// ==========================================
(function () {
  if (typeof FRIENDS_DB === "undefined") return;

  const W = 480;
  const H = 288;
  const SCALE = 2;
  const TABLE = { x: 240, y: 118, rx: 186, ry: 82 };
  const GOLD = "#ffd166";
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const SUIT_COLORS = ["#1b1d2b", "#d62845", "#1f6fd6", "#12805c"]; // picche, cuori, quadri, fiori: 4 colori per non confondersi

  function makeBuffer(w, h) {
    const buf = document.createElement("canvas");
    buf.width = w * SCALE;
    buf.height = h * SCALE;
    const c = buf.getContext("2d");
    c.scale(SCALE, SCALE);
    return { buf, c, w, h };
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function ellipse(c, x, y, rx, ry, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }

  // ----------------------------------------
  // 1. SEMI E CARTE
  // ----------------------------------------
  // s = altezza del simbolo, (x, y) = centro
  function drawSuit(c, suit, x, y, s, color = SUIT_COLORS[suit]) {
    const u = s / 10;
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    c.fillStyle = color;
    c.beginPath();
    if (suit === 0) {
      c.moveTo(0, -5);
      c.bezierCurveTo(1, -2.6, 4.8, -1, 4.6, 1.6);
      c.bezierCurveTo(4.4, 3.8, 1.6, 3.8, 0.5, 2.2);
      c.lineTo(1.7, 5);
      c.lineTo(-1.7, 5);
      c.lineTo(-0.5, 2.2);
      c.bezierCurveTo(-1.6, 3.8, -4.4, 3.8, -4.6, 1.6);
      c.bezierCurveTo(-4.8, -1, -1, -2.6, 0, -5);
    } else if (suit === 1) {
      c.moveTo(0, 5);
      c.bezierCurveTo(-1.4, 2.6, -4.9, 0.8, -4.9, -1.9);
      c.bezierCurveTo(-4.9, -5.2, -1, -5.4, 0, -2.7);
      c.bezierCurveTo(1, -5.4, 4.9, -5.2, 4.9, -1.9);
      c.bezierCurveTo(4.9, 0.8, 1.4, 2.6, 0, 5);
    } else if (suit === 2) {
      c.moveTo(0, -5.2);
      c.lineTo(4, 0);
      c.lineTo(0, 5.2);
      c.lineTo(-4, 0);
    } else {
      c.arc(0, -2.6, 2.4, 0, Math.PI * 2);
      c.moveTo(-0.2, 1.1);
      c.arc(-2.6, 1.1, 2.4, 0, Math.PI * 2);
      c.moveTo(5, 1.1);
      c.arc(2.6, 1.1, 2.4, 0, Math.PI * 2);
      c.moveTo(0.4, 0);
      c.lineTo(1.7, 5);
      c.lineTo(-1.7, 5);
      c.lineTo(-0.4, 0);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  const cardCache = new Map();

  function buildCard(card, w, h) {
    const { buf, c } = makeBuffer(w, h);
    const r = Math.max(2, w * 0.1);
    roundRect(c, 0, 0, w, h, r);
    c.fillStyle = "#1b1d2b";
    c.fill();
    if (card < 0) {
      // Dorso: rosso Colosseo con la stella dell'arena
      roundRect(c, 0.75, 0.75, w - 1.5, h - 1.5, r * 0.8);
      c.fillStyle = "#f4ead2";
      c.fill();
      roundRect(c, w * 0.09, w * 0.09, w - w * 0.18, h - w * 0.18, r * 0.5);
      c.fillStyle = "#a3222f";
      c.fill();
      c.save();
      c.clip();
      c.strokeStyle = "#c4404a";
      c.lineWidth = 0.8;
      for (let i = -h; i < w + h; i += w * 0.16) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + h, h);
        c.moveTo(i, 0);
        c.lineTo(i - h, h);
        c.stroke();
      }
      c.restore();
      ellipse(c, w / 2, h / 2, w * 0.25, w * 0.25, "#7d1722");
      drawStar(c, w / 2, h / 2, w * 0.2, GOLD);
      return buf;
    }
    const rank = RANKS[card >> 2];
    const suit = card & 3;
    roundRect(c, 0.75, 0.75, w - 1.5, h - 1.5, r * 0.8);
    c.fillStyle = "#fdfaf0";
    c.fill();
    c.fillStyle = "#e9e1cc";
    c.fillRect(r, h - 2, w - r * 2, 1);
    c.fillStyle = SUIT_COLORS[suit];
    c.textBaseline = "alphabetic";
    c.textAlign = "center";
    if (w < 24) {
      // Carta piccola: solo valore e seme, grandi
      c.font = `bold ${Math.round(h * 0.46)}px Arial, sans-serif`;
      c.fillText(rank, w / 2, h * 0.47, w - 4);
      drawSuit(c, suit, w / 2, h * 0.73, h * 0.36);
      return buf;
    }
    c.font = `bold ${Math.round(h * 0.38)}px Arial, sans-serif`;
    c.fillText(rank, w * 0.31, h * 0.37, w * 0.48);
    drawSuit(c, suit, w * 0.31, h * 0.52, h * 0.19);
    drawSuit(c, suit, w * 0.64, h * 0.71, h * 0.4);
    return buf;
  }

  // card = -1 dorso. flip: 0 = coperta, 1 = scoperta (si gira su se stessa)
  function drawCard(c, card, x, y, w, h, opts = {}) {
    const flip = opts.flip === undefined ? 1 : opts.flip;
    const face = flip >= 0.5 ? card : -1;
    const key = `${face}|${w}|${h}`;
    if (!cardCache.has(key)) cardCache.set(key, TIENI(buildCard(face, w, h)));
    const squeeze = Math.max(0.04, Math.abs(Math.cos(Math.PI * flip)));
    c.save();
    c.translate(x + w / 2, y + h / 2);
    if (opts.angle) c.rotate(opts.angle);
    c.scale(squeeze, 1);
    if (opts.dim) c.globalAlpha *= opts.dim === true ? 0.42 : opts.dim;
    c.fillStyle = "rgba(0, 0, 0, 0.28)";
    roundRect(c, -w / 2 + 1, -h / 2 + 2, w, h, w * 0.1);
    c.fill();
    c.drawImage(cardCache.get(key), -w / 2, -h / 2, w, h);
    if (opts.glow) {
      c.strokeStyle = GOLD;
      c.lineWidth = 2;
      roundRect(c, -w / 2 - 0.5, -h / 2 - 0.5, w + 1, h + 1, w * 0.1);
      c.stroke();
    }
    c.restore();
  }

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

  // ----------------------------------------
  // 2. FICHES
  // ----------------------------------------
  const CHIP_COLORS = [
    [5000, "#ffb703", "#8a5a00"], [1000, "#7b2cbf", "#3c1361"], [500, "#1b9e77", "#0b5a42"], [100, "#e63950", "#7d1222"]
  ];

  function drawChip(c, x, y, color, dark, r = 5) {
    ellipse(c, x, y + 1.6, r, r * 0.56, dark);
    ellipse(c, x, y, r, r * 0.56, color);
    c.fillStyle = "#fdfcf8";
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      c.fillRect(x + Math.cos(a) * r * 0.78 - 0.6, y + Math.sin(a) * r * 0.42 - 0.5, 1.3, 1);
    }
    ellipse(c, x, y, r * 0.5, r * 0.27, dark);
  }

  function chipsFor(amount) {
    const chips = [];
    let left = amount;
    CHIP_COLORS.forEach(([value, color, dark]) => {
      while (left >= value && chips.length < 15) {
        left -= value;
        chips.push([color, dark]);
      }
    });
    return chips;
  }

  // Pila di fiches: più è alta la puntata, più è alta la pila (al massimo 3 colonne da 5)
  function drawChips(c, amount, x, y, r = 5) {
    const chips = chipsFor(amount);
    const columns = Math.ceil(chips.length / 5);
    chips.forEach(([color, dark], i) => {
      const col = Math.floor(i / 5);
      drawChip(c, x + (col - (columns - 1) / 2) * (r * 2 + 1), y - (i % 5) * 2.2, color, dark, r);
    });
  }

  // ----------------------------------------
  // 3. SALA E TAVOLO (disegnati una volta sola)
  // ----------------------------------------
  let room = null;

  function buildRoom() {
    const made = makeBuffer(W, H);
    const c = made.c;
    // Parete di pietra sotto le gradinate
    c.fillStyle = "#2a2130";
    c.fillRect(0, 0, W, H);
    for (let row = 0; row < 12; row++) {
      for (let col = -1; col < 13; col++) {
        const x = col * 40 + (row % 2) * 20;
        const y = row * 18;
        c.fillStyle = ["#3a2d3c", "#372a39", "#3f3140"][(row * 7 + col * 3 + 21) % 3];
        c.fillRect(x + 1, y + 1, 38, 16);
        c.fillStyle = "rgba(255, 220, 180, 0.05)";
        c.fillRect(x + 1, y + 1, 38, 2);
      }
    }
    // Archi scuri e drappi rossi
    [-6, 414].forEach((x) => {
      c.fillStyle = "#5b4a45";
      roundRect(c, x, -40, 72, 118, 34);
      c.fill();
      c.fillStyle = "#17111d";
      roundRect(c, x + 6, -40, 60, 112, 28);
      c.fill();
    });
    for (let x = 76; x < 404; x += 41) {
      c.fillStyle = "#7d1722";
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 41, 0);
      c.quadraticCurveTo(x + 20.5, 46, x, 0);
      c.fill();
      c.fillStyle = "#a3222f";
      c.beginPath();
      c.moveTo(x + 3, 0);
      c.lineTo(x + 38, 0);
      c.quadraticCurveTo(x + 20.5, 36, x + 3, 0);
      c.fill();
      c.fillStyle = GOLD;
      c.fillRect(x + 19.5, 22, 2, 4);
    }
    // Pavimento e ombra del tavolo
    const floor = c.createLinearGradient(0, 176, 0, H);
    floor.addColorStop(0, "#4b3a35");
    floor.addColorStop(1, "#1c1520");
    c.fillStyle = floor;
    c.fillRect(0, 176, W, H - 176);
    c.fillStyle = "rgba(0, 0, 0, 0.18)";
    for (let x = -200; x < W + 200; x += 46) {
      c.beginPath();
      c.moveTo(x, 176);
      c.lineTo(x + 2, 176);
      c.lineTo(240 + (x - 240) * 1.7 + 3, H);
      c.lineTo(240 + (x - 240) * 1.7, H);
      c.fill();
    }
    const { x, y, rx, ry } = TABLE;
    ellipse(c, x, y + 14, rx + 6, ry + 6, "rgba(0, 0, 0, 0.45)");
    // Bordo di legno con filo d'oro
    ellipse(c, x, y + 7, rx + 2, ry + 2, "#3a1f14");
    ellipse(c, x, y, rx + 2, ry + 2, "#5b3220");
    ellipse(c, x, y - 1, rx - 1, ry - 1, "#7a4528");
    ellipse(c, x, y, rx - 7, ry - 7, "#3a1f14");
    ellipse(c, x, y, rx - 9, ry - 9, "#c9962f");
    ellipse(c, x, y, rx - 11, ry - 11, "#0c4a37");
    // Panno verde più chiaro al centro, come sotto una lampada
    const felt = c.createRadialGradient(x, y - 12, 10, x, y, rx);
    felt.addColorStop(0, "#22926a");
    felt.addColorStop(0.6, "#15704f");
    felt.addColorStop(1, "#0d4f3a");
    ellipse(c, x, y, rx - 13, ry - 13, felt);
    c.strokeStyle = "rgba(255, 209, 102, 0.35)";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(x, y, rx - 40, ry - 28, 0, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 0.13;
    drawStar(c, x, y, 34, GOLD);
    c.globalAlpha = 1;
    // Banda in basso per i comandi
    c.fillStyle = "rgba(14, 12, 24, 0.86)";
    c.fillRect(0, 224, W, H - 224);
    c.fillStyle = "#c9962f";
    c.fillRect(0, 223, W, 1);
    return made.buf;
  }

  function drawTorch(c, x, y, t) {
    const flick = Math.sin(t * 11 + x) * 1.2 + Math.sin(t * 17 + x * 2) * 0.8;
    const glow = c.createRadialGradient(x, y - 6, 2, x, y - 6, 52);
    glow.addColorStop(0, "rgba(255, 170, 70, 0.34)");
    glow.addColorStop(1, "rgba(255, 170, 70, 0)");
    c.fillStyle = glow;
    c.fillRect(x - 54, y - 60, 108, 108);
    c.fillStyle = "#6b4a2b";
    c.fillRect(x - 2, y, 4, 18);
    c.fillStyle = "#c9962f";
    c.fillRect(x - 5, y - 2, 10, 4);
    [["#ef476f", 7, 13], ["#ff9f1c", 5, 10], ["#ffe08a", 2.6, 6]].forEach(([color, w, h]) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x - w, y - 2);
      c.quadraticCurveTo(x - w, y - h * 0.7, x + flick, y - h - 4 - flick);
      c.quadraticCurveTo(x + w, y - h * 0.7, x + w, y - 2);
      c.fill();
    });
  }

  function drawRoom(c, t) {
    if (!room) room = TIENI(buildRoom());
    c.drawImage(room, 0, 0, W, H);
    drawTorch(c, 30, 50, t);
    drawTorch(c, 450, 50, t);
  }

  // ----------------------------------------
  // 4. RITRATTI E TARGHETTE
  // ----------------------------------------
  const portraits = {};

  function getPortrait(id) {
    if (!portraits[id]) {
      const img = new Image();
      img.src = `assets_light/portraits/${id}.png`;
      portraits[id] = img;
    }
    return portraits[id];
  }

  // time: da 1 a 0, quanto manca alla fine del turno (null = nessun cerchio)
  function drawPortrait(c, id, x, y, r, opts = {}) {
    const prof = FRIENDS_DB[id] || NICK_PROFILE;
    const img = getPortrait(id);
    c.save();
    if (opts.dim) c.globalAlpha *= 0.45;
    ellipse(c, x, y + 2, r + 2.5, r + 2.5, "rgba(0, 0, 0, 0.35)");
    ellipse(c, x, y, r + 2, r + 2, opts.ring || "#c9962f");
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = prof.shirtColor;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    if (img.complete && img.naturalWidth) {
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(img, x - r, y - r, r * 2, r * 2);
    }
    c.restore();
    if (opts.time !== undefined && opts.time !== null) {
      c.lineWidth = 3;
      c.strokeStyle = "#1b1d2b";
      c.beginPath();
      c.arc(x, y, r + 2, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = opts.time > 0.35 ? "#06d6a0" : opts.time > 0.15 ? GOLD : "#ef476f";
      c.beginPath();
      c.arc(x, y, r + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * opts.time);
      c.stroke();
    }
    c.restore();
  }

  function text(c, str, x, y, size, color, align = "center", maxW) {
    c.font = `bold ${size}px 'Courier New', Courier, monospace`;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    if (maxW) c.fillText(str, x, y, maxW);
    else c.fillText(str, x, y);
  }

  function pill(c, str, x, y, size, color, bg, border) {
    c.font = `bold ${size}px 'Courier New', Courier, monospace`;
    const w = c.measureText(str).width + 10;
    const h = size + 6;
    c.fillStyle = bg;
    roundRect(c, x - w / 2, y - h / 2, w, h, 4);
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = 1;
      c.stroke();
    }
    text(c, str, x, y + size * 0.34, size, color);
  }

  // Targhetta chiara per le fiches in gioco: numero grande e scuro, stacca sia dal panno sia dalle targhette dei nomi
  const TAG_FONT = "Arial, sans-serif";

  function drawTag(c, str, left, y, size, label = "") {
    const labelFont = `bold ${size * 0.6}px ${TAG_FONT}`;
    c.font = labelFont;
    const labelW = label ? c.measureText(label).width + 4 : 0;
    c.font = `bold ${size}px ${TAG_FONT}`;
    const w = tagWidth(c, str, size) + labelW;
    const h = size + 4;
    c.fillStyle = "rgba(0, 0, 0, 0.4)";
    roundRect(c, left, y - h / 2 + 1.5, w, h, 4);
    c.fill();
    c.fillStyle = "#fff3cf";
    roundRect(c, left, y - h / 2, w, h, 4);
    c.fill();
    c.strokeStyle = "#11111e";
    c.lineWidth = 1.2;
    c.stroke();
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.fillStyle = "#11111e";
    c.fillText(str, left + 5 + labelW, y + size * 0.36);
    if (label) {
      c.font = labelFont;
      c.fillStyle = "#7a4528";
      c.fillText(label, left + 5, y + size * 0.36);
    }
    return w;
  }

  function tagWidth(c, str, size) {
    c.font = `bold ${size}px ${TAG_FONT}`;
    return c.measureText(str).width + 10;
  }

  // Puntata di un giocatore: pila di fiches e targhetta di fianco, centrate su (x, y)
  function drawBet(c, amount, str, x, y) {
    const r = 3.8;
    const size = 13.5;
    const pileW = Math.ceil(chipsFor(amount).length / 5) * (r * 2 + 1);
    const left = x - (pileW + 1 + tagWidth(c, str, size)) / 2;
    drawChips(c, amount, left + pileW / 2, y + 4, r);
    drawTag(c, str, left + pileW + 1, y, size);
  }

  // Piatto: stessa targhetta, un po' più grande e con la scritta
  function drawPot(c, str, x, y) {
    const size = 15;
    c.font = `bold ${size * 0.6}px ${TAG_FONT}`;
    const labelW = c.measureText("PIATTO").width + 4;
    drawTag(c, str, x - (tagWidth(c, str, size) + labelW) / 2, y, size, "PIATTO");
  }

  // ----------------------------------------
  // 5. ANIMAZIONI: sipario, raggi, corona
  // ----------------------------------------
  let curtain = null;

  // Metà sinistra del sipario; la destra è la stessa allo specchio
  function buildCurtain() {
    const w = W / 2 + 8;
    const made = makeBuffer(w, H);
    const c = made.c;
    const fold = 22;
    for (let x = 0; x < w; x += fold) {
      const g = c.createLinearGradient(x, 0, x + fold, 0);
      g.addColorStop(0, "#5a0f1a");
      g.addColorStop(0.35, "#b3273f");
      g.addColorStop(0.6, "#a3222f");
      g.addColorStop(1, "#5a0f1a");
      c.fillStyle = g;
      c.fillRect(x, 0, fold + 1, H);
    }
    const shade = c.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.45)");
    shade.addColorStop(0.3, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, H);
    c.fillStyle = "#c9962f";
    c.fillRect(w - 5, 0, 4, H);
    c.fillRect(0, H - 14, w, 5);
    c.fillStyle = GOLD;
    c.fillRect(w - 4, 0, 1.5, H);
    for (let x = 4; x < w; x += 8) c.fillRect(x, H - 9, 3, 7);
    return made;
  }

  // closed: 0 = tutto aperto, 1 = chiuso
  function drawCurtain(c, closed) {
    if (!curtain) {
      curtain = buildCurtain();
      TIENI(curtain.buf);
    }
    const { buf, w } = curtain;
    const x = -w + (w - 4) * closed;
    c.drawImage(buf, x, 0, w, H);
    c.save();
    c.translate(W, 0);
    c.scale(-1, 1);
    c.drawImage(buf, x, 0, w, H);
    c.restore();
  }

  // Raggi dorati che girano dietro a chi vince
  function drawRays(c, x, y, r, t, alpha = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(t * 0.5);
    const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    g.addColorStop(0, `rgba(255, 224, 138, ${0.6 * alpha})`);
    g.addColorStop(1, "rgba(255, 209, 102, 0)");
    c.fillStyle = g;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, a, a + Math.PI / 10);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawCrown(c, x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s / 20, s / 20);
    c.fillStyle = "#7a5207";
    c.fillRect(-10, 3, 20, 5);
    c.beginPath();
    c.moveTo(-10, 6);
    c.lineTo(-12, -7);
    c.lineTo(-5, -1);
    c.lineTo(0, -10);
    c.lineTo(5, -1);
    c.lineTo(12, -7);
    c.lineTo(10, 6);
    c.closePath();
    c.fill();
    c.save();
    c.translate(0, -0.6);
    c.scale(0.86, 0.86);
    c.fillStyle = GOLD;
    c.fill();
    c.restore();
    c.fillStyle = "#ffb703";
    c.fillRect(-9, 3, 18, 3.5);
    [[-12, -8, "#ef476f"], [0, -11, "#4cc9f0"], [12, -8, "#ef476f"]].forEach(([px, py, color]) => ellipse(c, px, py, 1.9, 1.9, color));
    c.restore();
  }

  window.POKER_ART = {
    W, H, SCALE, TABLE, GOLD,
    roundRect, drawSuit, drawCard, drawChips, drawRoom, drawPortrait, drawStar, text, pill, drawBet, drawPot, getPortrait,
    drawCurtain, drawRays, drawCrown
  };
})();
