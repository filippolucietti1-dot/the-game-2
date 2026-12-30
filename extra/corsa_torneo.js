// ==========================================
// EXTRA/CORSA_TORNEO.JS - Il Torneo di "Ai Leoni!": la ruota sceglie la pista, a ogni turno
// gli ultimi vengono eliminati e chi vince la finale viene incoronato.
// Sopra le regole (si provano con Node), sotto i disegni con gli attrezzi K.
// ==========================================
(function (root) {
  // ----------------------------------------
  // 1. REGOLE
  // ----------------------------------------
  const MAX_ROUNDS = 3;
  const SPIN = 4.2;       // quanto gira la ruota (secondi)
  const HOLD = 2.4;       // quanto resta ferma prima di partire

  // In due 1 turno, in tre 2, da quattro in su 3
  const rounds = (players) => Math.max(1, Math.min(MAX_ROUNDS, players - 1));

  // Quanti escono a ogni turno: divisi il più possibile alla pari, qualcuno in più all'inizio
  function cuts(players) {
    const n = rounds(players);
    const out = players - 1;
    return Array.from({ length: n }, (_, i) => Math.floor(out / n) + (i < out % n ? 1 : 0));
  }

  // ids[0] sono io. level = { skill: [da, a], pace: [da, a] }: ognuno tiene la sua bravura
  function create(ids, level, random = Math.random) {
    const pick = ([a, b]) => a + random() * (b - a);
    const skill = {};
    const pace = {};
    ids.forEach((id, i) => {
      skill[id] = pick(level.skill);
      pace[id] = i === 0 ? 1 : pick(level.pace);
    });
    return { ids: ids.slice(), me: ids[0], alive: ids.slice(), cuts: cuts(ids.length), round: 0, skill, pace, used: [], map: null, spin: null, board: null, champion: null };
  }

  const need = (tour) => tour.alive.length - tour.cuts[tour.round];
  const isFinal = (tour) => tour.round === tour.cuts.length - 1;

  // La ruota: una pista tra quelle non ancora giocate. "boss" è la finale: non gira con le altre,
  // e all'ultimo turno si gioca sempre quella
  function spin(tour, count, random = Math.random, boss = -1) {
    const last = boss >= 0 && isFinal(tour);
    const choices = last ? [boss] : Array.from({ length: count }, (_, i) => i).filter((i) => i !== boss && !tour.used.includes(i));
    const at = Math.floor(random() * choices.length);
    tour.map = choices[at];
    tour.used.push(tour.map);
    tour.spin = { choices, at, boss: last, turns: 4, lean: (random() - 0.5) * 0.7 };
    return tour.spin;
  }

  // Con la finale non c'è niente da estrarre: si aspetta meno
  const spinTime = (s) => (s.boss ? 1.6 : SPIN);

  // Quanto è girata la ruota dopo t secondi (in cima c'è la freccia)
  function angle(s, t) {
    const slice = (Math.PI * 2) / s.choices.length;
    const end = Math.PI * 2 * s.turns - (s.at + 0.5 + s.lean) * slice;
    const k = Math.min(1, Math.max(0, t / SPIN));
    return end * (1 - Math.pow(1 - k, 3));
  }

  // Lo spicchio che sta sotto la freccia
  function under(s, turned) {
    const full = Math.PI * 2;
    const slice = full / s.choices.length;
    return Math.floor((((-turned % full) + full) % full) / slice) % s.choices.length;
  }

  // Fine turno: order = classifica [{ id, time, prog }]. Passano i primi
  function close(tour, order) {
    const keep = need(tour);
    const passed = order.slice(0, keep).map((r) => r.id);
    tour.board = {
      round: tour.round,
      mine: passed.includes(tour.me),
      rows: order.map((r, i) => ({ id: r.id, time: r.time, prog: r.prog, pass: i < keep }))
    };
    tour.alive = tour.alive.filter((id) => passed.includes(id));
    tour.round++;
    if (tour.alive.length === 1) tour.champion = tour.alive[0];
    return tour.board;
  }

  // Se sono fuori e voglio solo sapere chi vince: a sorte, con i più bravi avvantaggiati
  function decide(tour, random = Math.random) {
    const weight = tour.alive.map((id) => 0.2 + tour.skill[id]);
    let roll = random() * weight.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < weight.length - 1 && roll > weight[k]) roll -= weight[k++];
    tour.champion = tour.alive[k];
    tour.alive = [tour.champion];
    return tour.champion;
  }

  // ----------------------------------------
  // 2. DISEGNI
  // K = { c, A, W, nameOf, clockText, drawPanel, dim, clock }
  // ----------------------------------------
  const COLORS = {
    colosseo: "#c9962f", valla: "#3f8f5a", vedelago: "#c46a2d", riese: "#b3271b",
    fossa: "#6b4a34", paradiso: "#3f97dd", inferno: "#4a1030", grappa: "#2f7f8f"
  };
  const TAU = Math.PI * 2;
  const INK = "#1a0b10";

  const title = (tour) => (isFinal(tour) ? "FINALE" : `TURNO ${tour.round + 1} DI ${tour.cuts.length}`);
  const goal = (tour) => (need(tour) === 1 ? "Ne resta uno solo" : `Passano in ${need(tour)} su ${tour.alive.length}`);

  // La finale: al posto della ruota si affaccia l'alieno
  function drawBoss(K, tour, t) {
    const { c, A, W } = K;
    c.fillStyle = "#0b0824";
    c.fillRect(-10, -10, W + 20, 308);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(255, 255, 255, ${0.3 + 0.5 * Math.abs(Math.sin(K.clock() * 1.5 + i))})`;
      c.fillRect((i * 97) % W, (i * 53) % 288, i % 9 ? 1.4 : 2.6, i % 9 ? 1.4 : 2.6);
    }
    A.drawRays(c, W / 2, 160, 210, K.clock(), 0.35);
    const rise = Math.min(1, t / 1.4);
    if (typeof CORSA_ALIENO !== "undefined") CORSA_ALIENO.face(c, W / 2, 130 + (1 - rise) * 180, 1.9, K.clock());
    A.title(c, title(tour), W / 2, 34, 28, "#ffd166");
    A.title(c, goal(tour), W / 2, 54, 12, "#fdf3d3");
    A.title(c, "BATTI L'ALIENO!", W / 2, 262, 24, "#7fd468");
  }

  function drawWheel(K, tour, maps, t) {
    const { c, A, W } = K;
    const s = tour.spin;
    const turned = angle(s, t);
    const n = s.choices.length;
    const slice = TAU / n;
    const x = W / 2;
    const y = 167;
    const R = 88;
    const stopped = t >= spinTime(s);
    if (s.boss) {
      drawBoss(K, tour, t);
      return;
    }
    A.drawArena(c, "tramonto", K.clock(), stopped ? 0.8 : 0.35);
    K.dim(0.45);
    if (stopped) A.drawRays(c, x, y, 190, K.clock(), 0.45);
    A.title(c, title(tour), x, 30, 24, "#ffd166");
    A.title(c, goal(tour), x, 50, 12, "#fdf3d3");

    A.ellipse(c, x, y, R + 9, R + 9, INK);
    A.ellipse(c, x, y, R + 6, R + 6, "#c9962f");
    s.choices.forEach((index, i) => {
      const map = maps[index];
      const from = -Math.PI / 2 + i * slice + turned;
      c.fillStyle = COLORS[map.id] || "#59616b";
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, R, from, from + slice);
      c.closePath();
      c.fill();
      if (stopped && i === s.at && Math.floor(t * 4) % 2) {
        c.fillStyle = "rgba(255, 255, 255, 0.3)";
        c.fill();
      }
      c.strokeStyle = "#ffe9a8";
      c.lineWidth = 2;
      c.stroke();
      c.save();
      c.translate(x, y);
      c.rotate(from + slice / 2);
      // le scritte nella metà sinistra si girano, per non leggerle al contrario
      const flip = Math.cos(from + slice / 2) < 0;
      if (flip) c.rotate(Math.PI);
      A.text(c, map.name, flip ? -R * 0.6 : R * 0.6, 4, 11, "#fdfcf8", "center", R * 0.68);
      c.restore();
    });
    // le borchie sul cerchio
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + turned;
      A.ellipse(c, x + Math.cos(a) * (R + 3), y + Math.sin(a) * (R + 3), 2.2, 2.2, i % 2 ? "#fff3b0" : "#8a5a36");
    }
    A.ellipse(c, x, y, 17, 17, INK);
    A.ellipse(c, x, y, 14, 14, "#ffd166");
    A.drawStar(c, x, y, 9, "#8a5a36");
    // la freccia in cima
    c.fillStyle = "#ef476f";
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - 13, y - R - 16);
    c.lineTo(x + 13, y - R - 16);
    c.lineTo(x, y - R + 9);
    c.closePath();
    c.stroke();
    c.fill();
    if (stopped) A.title(c, `${maps[tour.map].name}!`, x, 277, 20, "#ffd166");
  }

  // ---- L'incoronazione ----
  const CLIMB = 0.5;      // il campione sale la scalinata
  const DROP = 1.7;       // la corona comincia a scendere
  const LAND = 2.7;       // si posa: da qui trombe, fuochi e coriandoli
  const CONFETTI = ["#ffd166", "#06d6a0", "#ef476f", "#4cc9f0", "#fdfcf8"];

  const part = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const soft = (k) => k * k * (3 - 2 * k);
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
    return v - Math.floor(v);
  };

  function shape(c, pts, fill, edge, w = 2) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w * 2;
      c.stroke();
    }
    c.fillStyle = fill;
    c.fill();
  }

  const box = (c, x, y, w, h, fill, edge = INK) => {
    if (edge) {
      c.fillStyle = edge;
      c.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    }
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };

  // La corona: cinque punte, velluto rosso, fascia di gemme e un luccichio
  function crown(K, x, y, k, clock) {
    const { c, A } = K;
    const at = (pts) => pts.map(([px, py]) => [x + px * k, y + py * k]);
    shape(c, at([[-18, -6], [-14, -22], [0, -27], [14, -22], [18, -6]]), "#a81e32", INK, 1.5);
    const gold = [[-22, 0], [-27, -23], [-18, -13], [-13, -28], [-6, -14], [0, -34], [6, -14], [13, -28], [18, -13], [27, -23], [22, 0]];
    shape(c, at(gold), "#ffd166", INK, 2);
    shape(c, at([[0, -34], [6, -14], [13, -28], [18, -13], [27, -23], [22, 0], [2, 0]]), "#efb234");
    shape(c, at([[-23, -10], [23, -10], [22, 2], [-22, 2]]), "#c4851a", INK, 1.2);
    shape(c, at([[-22, -9], [22, -9], [22, -7], [-22, -7]]), "#ffe9a8");
    [[-27, -23], [-13, -28], [0, -34], [13, -28], [27, -23]].forEach(([px, py]) => {
      A.ellipse(c, x + px * k, y + py * k, 3.6 * k, 3.6 * k, INK);
      A.ellipse(c, x + px * k, y + py * k, 2.7 * k, 2.7 * k, "#fff3b0");
    });
    [[-15, "#4cc9f0"], [-7.5, "#06d6a0"], [0, "#ef476f"], [7.5, "#06d6a0"], [15, "#4cc9f0"]].forEach(([px, color], i) => {
      const big = i === 2 ? 3.6 : 2.6;
      A.ellipse(c, x + px * k, y - 3.5 * k, big * k, big * k, INK);
      A.ellipse(c, x + px * k, y - 3.5 * k, (big - 0.8) * k, (big - 0.8) * k, color);
      c.fillStyle = "#ffffff";
      c.fillRect(x + (px - 1) * k, y - 4.8 * k, 1.2 * k, 1.2 * k);
    });
    // il luccichio passa da una punta all'altra
    const spot = [[-13, -28], [13, -28], [0, -34], [-27, -23], [27, -23]][Math.floor(clock * 2) % 5];
    const glint = Math.sin((clock * 2 % 1) * Math.PI) * 8 * k;
    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x + spot[0] * k - glint, y + spot[1] * k);
    c.lineTo(x + spot[0] * k + glint, y + spot[1] * k);
    c.moveTo(x + spot[0] * k, y + spot[1] * k - glint);
    c.lineTo(x + spot[0] * k, y + spot[1] * k + glint);
    c.stroke();
  }

  function firework(c, t, n) {
    const age = t - n * 0.55;
    if (age < 0 || age > 1.3) return;
    const x = n % 2 ? 80 + hash(n) * 90 : 310 + hash(n) * 90;
    const y = 72 + hash(n + 7) * 46;
    const color = CONFETTI[n % 4];
    if (age < 0.3) {
      // il razzo che sale
      c.fillStyle = "#ffe9a8";
      c.fillRect(x - 1, y + (0.3 - age) * 260, 2, 9);
      return;
    }
    const k = age - 0.3;
    c.save();
    c.globalAlpha = Math.max(0, 1 - k);
    const open = 1 - Math.pow(1 - Math.min(1, k * 1.6), 2);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      const r = (i % 2 ? 56 : 36) * open;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r + k * k * 22;
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px - Math.cos(a) * 9 * (1 - k), py - Math.sin(a) * 9 * (1 - k));
      c.lineTo(px, py);
      c.stroke();
      c.fillStyle = i % 3 ? color : "#ffffff";
      c.fillRect(px - 2, py - 2, 4, 4);
    }
    c.restore();
  }

  function column(K, x, clock) {
    const { c, A } = K;
    box(c, x - 14, 82, 28, 150, "#e9e1cf");
    c.fillStyle = "#cbc1ae";
    [-8, 0, 8].forEach((d) => c.fillRect(x + d - 1, 86, 3, 142));
    c.fillStyle = "#ffffff";
    c.fillRect(x - 12, 84, 3, 146);
    box(c, x - 20, 74, 40, 9, "#ffd166");
    box(c, x - 18, 228, 36, 9, "#ffd166");
    // il braciere
    shape(c, [[x - 17, 62], [x + 17, 62], [x + 10, 73], [x - 10, 73]], "#8a5a36", INK, 1.5);
    A.drawFlame(c, x, 62, clock + x, 2);
    // lo stendardo con l'alloro
    const sway = Math.sin(clock * 2 + x) * 2;
    shape(c, [[x - 12, 96], [x + 12, 96], [x + 12 + sway, 168], [x + sway, 156], [x - 12 + sway, 168]], "#a81e32", INK, 1.5);
    box(c, x - 15, 93, 30, 4, "#ffd166");
    A.drawLaurel(c, x + sway * 0.5, 126, 0.55, 0.9);
    A.drawStar(c, x + sway * 0.5, 126, 5, "#ffd166");
  }

  // Un araldo con la tromba. side = -1 a sinistra, 1 a destra; up = quanto l'ha alzata
  function herald(K, x, y, side, up, clock) {
    const { c, A } = K;
    const toward = -side;
    A.shadow(c, x, y, 13);
    [-6, 2].forEach((d) => {
      box(c, x + d, y - 14, 4, 12, "#f0bf95");
      box(c, x + d - 1, y - 4, 6, 3, "#6b4a34");
    });
    box(c, x - 9, y - 34, 18, 21, "#7a2a8a");
    c.fillStyle = "#ffd166";
    c.fillRect(x - 9, y - 22, 18, 3);
    c.fillRect(x - 2, y - 34, 4, 12);
    box(c, x - 7, y - 49, 14, 13, "#f0bf95");
    box(c, x - 8, y - 52, 16, 5, "#4a2a1a");
    c.fillStyle = "#4a8a3a";
    [-7, -3, 1, 5].forEach((d) => c.fillRect(x + d, y - 49, 3, 2));
    c.fillStyle = INK;
    c.fillRect(x + toward * 3 - 1, y - 44, 2, 2);
    // la tromba con il drappo
    const from = [x + toward * 5, y - 39];
    const to = [from[0] + toward * 30, from[1] + 6 - up * 24];
    const flag = [from[0] + toward * 15, from[1] + 3 - up * 12];
    box(c, flag[0] - 6, flag[1] + 2, 12, 14, "#a81e32");
    A.drawStar(c, flag[0], flag[1] + 9, 4, "#ffd166");
    [[INK, 6], ["#ffd166", 3]].forEach(([color, w]) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(from[0], from[1]);
      c.lineTo(to[0], to[1]);
      c.stroke();
    });
    A.ellipse(c, to[0], to[1], 5.5, 6.5, INK);
    A.ellipse(c, to[0], to[1], 4, 5, "#ffd166");
    box(c, x + toward * 3 - 3, y - 36, 7, 5, "#f0bf95");
    // le note che escono
    if (up >= 1) {
      for (let i = 0; i < 2; i++) {
        const k = (clock * 1.3 + i * 0.5) % 1;
        const nx = to[0] + toward * (6 + k * 14);
        const ny = to[1] - 6 - k * 18;
        c.save();
        c.globalAlpha = 1 - k;
        c.fillStyle = "#fff3b0";
        c.fillRect(nx, ny - 8, 2, 9);
        c.fillRect(nx + 2, ny - 8, 4, 2);
        A.ellipse(c, nx - 1, ny + 1, 3, 2.4, "#fff3b0");
        c.restore();
      }
    }
  }

  function stage(K) {
    const { c, A } = K;
    // tre gradini di marmo con il tappeto rosso
    [[86, 252, 308, 40], [118, 237, 244, 15], [152, 222, 176, 15]].forEach(([x, y, w, h]) => {
      box(c, x, y, w, h, "#d8cfbb");
      c.fillStyle = "#f7f1e2";
      c.fillRect(x, y, w, 4);
      c.fillStyle = "#b9ae97";
      for (let i = x + 22; i < x + w - 8; i += 44) c.fillRect(i, y + 6, 2, Math.min(h, 36) - 8);
    });
    box(c, 210, 222, 60, 70, "#b3273f", null);
    c.fillStyle = "#e0485c";
    [222, 237, 252].forEach((y) => c.fillRect(210, y, 60, 4));
    c.fillStyle = "#ffd166";
    c.fillRect(212, 222, 3, 70);
    c.fillRect(265, 222, 3, 70);
    A.ellipse(c, 240, 223, 34, 5, "rgba(26, 11, 16, 0.35)");
  }

  // Il mantello dietro al campione
  function cape(c, x, y, k, clock) {
    const wave = Math.sin(clock * 3) * 4;
    const pts = [[x - 27, y - 48], [x + 27, y - 48], [x + 62 * k + wave * 0.6, y - 3], [x + 40 * k, y + 4 + wave * 0.4],
      [x + 14, y - 2], [x - 14, y + 4 - wave * 0.4], [x - 40 * k, y - 2], [x - 62 * k + wave * 0.6, y + 2]];
    shape(c, pts, "#b3273f", INK, 2);
    shape(c, [[x - 24, y - 45], [x - 14, y - 45], [x - 30 * k + wave * 0.4, y - 1], [x - 47 * k, y - 4]], "#8d1a2e");
    shape(c, [[x + 24, y - 45], [x + 14, y - 45], [x + 30 * k + wave * 0.4, y - 1], [x + 47 * k, y - 4]], "#8d1a2e");
    c.strokeStyle = "#ffd166";
    c.lineWidth = 2.5;
    c.beginPath();
    pts.slice(2).forEach(([px, py], i) => (i ? c.lineTo(px, py - 3) : c.moveTo(px, py - 3)));
    c.stroke();
  }

  function curtains(c, open) {
    const w = 250 * (1 - soft(open)) + 24;
    [[-1, 0], [1, 480]].forEach(([side, edge]) => {
      const x = side < 0 ? edge : edge - w;
      c.fillStyle = "#8d1a2e";
      c.fillRect(x, 0, w, 288);
      c.fillStyle = "#b3273f";
      for (let i = 6; i < w - 4; i += 22) c.fillRect(x + i, 0, 9, 288);
      c.fillStyle = "#ffd166";
      c.fillRect(side < 0 ? x + w - 4 : x, 0, 4, 288);
    });
    // la mantovana in alto, a festoni
    c.fillStyle = "#8d1a2e";
    c.fillRect(0, 0, 480, 9);
    for (let i = 0; i < 10; i++) {
      c.beginPath();
      c.ellipse(24 + i * 48, 8, 25, 9, 0, 0, Math.PI);
      c.fillStyle = "#b3273f";
      c.fill();
      c.strokeStyle = "#ffd166";
      c.lineWidth = 2;
      c.stroke();
    }
  }

  function drawCrown(K, tour, t) {
    const { c, A } = K;
    const id = tour.champion;
    const mine = id === tour.me;
    const clock = K.clock();
    const landed = t >= LAND;

    A.drawArena(c, "notte", clock, 1);
    K.dim(0.38);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(255, 255, 255, ${0.3 + 0.6 * Math.abs(Math.sin(clock * 2 + i))})`;
      c.fillRect(hash(i) * 480, hash(i + 50) * 70, 2, 2);
    }
    // il fascio di luce sul campione
    const lit = part(t, 0.3, 1.2);
    c.save();
    c.globalAlpha = lit;
    shape(c, [[214, 0], [266, 0], [322, 224], [158, 224]], "rgba(255, 236, 170, 0.16)");
    shape(c, [[228, 0], [252, 0], [288, 224], [192, 224]], "rgba(255, 244, 200, 0.14)");
    c.restore();
    if (landed) A.drawRays(c, 240, 165, 200, clock, 0.4 * part(t, LAND, LAND + 0.6));

    for (let n = Math.max(0, Math.floor(t / 0.55) - 3); n <= t / 0.55; n++) if (n * 0.55 > LAND - 0.3 || n === 1) firework(c, t, n);

    column(K, 42, clock);
    column(K, 438, clock);
    stage(K);

    // gli araldi: alzano le trombe quando la corona si posa
    const up = soft(part(t, LAND - 0.3, LAND + 0.1));
    herald(K, 108, 251, -1, up, clock);
    herald(K, 372, 251, 1, up, clock);

    // gli altri del torneo fanno festa ai lati
    const seats = [[77, 251], [403, 251], [43, 251], [437, 251], [146, 279], [325, 279]];
    tour.ids.filter((other) => other !== id).forEach((other, i) => {
      const [x, y] = seats[i % seats.length];
      const side = x < 240 ? -1 : 1;
      const jump = landed ? Math.abs(Math.sin(clock * 6 + i * 1.7)) * 8 : 0;
      A.shadow(c, x, y, 11);
      A.drawHero(c, other, x, y - jump, 1.35, landed ? { dir: "down", ...A.stride(clock + i * 0.21, 6) } : { dir: side < 0 ? "right" : "left" });
    });

    // il campione sale di spalle, si gira e riceve la corona
    const climb = part(t, CLIMB, DROP - 0.2);
    const turned = t > DROP - 0.1;
    const feet = 270 - 48 * climb - (climb < 1 ? Math.abs(Math.sin(climb * Math.PI * 3)) * 6 : 0);
    const hop = t > LAND + 0.4 ? Math.abs(Math.sin(clock * 4)) * 3 : 0;
    if (turned) cape(c, 240, feet - hop, soft(part(t, DROP - 0.1, DROP + 0.5)), clock);
    const pose = !turned ? { dir: "up", ...A.stride(clock, 7) } : landed ? { dir: "down", ...A.stride(clock, 4) } : { dir: "down" };
    A.drawHero(c, id, 240, feet - hop, 3.2, pose);

    // la corona scende dentro la luce e si posa sulla testa
    if (t > DROP) {
      const k = soft(part(t, DROP, LAND));
      const y = 36 + (128 - 36) * k - hop;
      if (!landed) {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + clock * 3;
          A.drawStar(c, 240 + Math.cos(a) * 38, y - 14 + Math.sin(a) * 16, 3.5, "#fff3b0");
        }
      }
      crown(K, 240, y, 1.05, clock);
    }
    // il lampo quando si posa
    const flash = part(t, LAND, LAND + 0.08) * (1 - part(t, LAND + 0.08, LAND + 0.45));
    if (flash > 0) {
      c.fillStyle = `rgba(255, 250, 225, ${flash * 0.8})`;
      c.fillRect(0, 0, 480, 288);
    }

    // coriandoli che girano
    if (landed) {
      for (let i = 0; i < 80; i++) {
        const fall = (t - LAND) * (34 + hash(i) * 46) - hash(i + 3) * 170;
        if (fall < 0) continue;
        const x = (hash(i + 9) * 480 + Math.sin(clock * 2 + i) * 14 + 480) % 480;
        const y = (fall % 310) - 12;
        const flip = Math.abs(Math.sin(clock * 7 + i));
        c.fillStyle = CONFETTI[i % CONFETTI.length];
        c.fillRect(x, y, 4, 1 + flip * 5);
      }
    }
    curtains(c, part(t, 0, 0.8));

    // il cartiglio con il titolo e la targa col nome
    const show = soft(part(t, LAND, LAND + 0.4));
    if (show > 0) {
      const half = 176 * show;
      [-1, 1].forEach((side) => shape(c, [[240 + side * (half - 6), 20], [240 + side * (half + 24), 20], [240 + side * (half + 12), 34], [240 + side * (half + 24), 48], [240 + side * (half - 6), 48]], "#8d1a2e", INK, 1.5));
      box(c, 240 - half, 15, half * 2, 30, "#b3273f");
      c.fillStyle = "#ffd166";
      c.fillRect(240 - half, 17, half * 2, 2);
      c.fillRect(240 - half, 41, half * 2, 2);
      if (show > 0.9) A.title(c, mine ? "HAI VINTO IL TORNEO!" : "IL CAMPIONE!", 240, 38, 22, "#ffd166");
    }
    if (t > DROP) {
      box(c, 178, 250, 124, 30, "#c4851a");
      box(c, 182, 254, 116, 22, "#ffd166", null);
      [[186, 265], [294, 265]].forEach(([x, y]) => A.ellipse(c, x, y, 2.5, 2.5, "#8a5a36"));
      A.text(c, K.nameOf(id).toUpperCase(), 240, 271, 16, "#4a2a0a", "center", 96);
    }
  }

  // ---- Tra un turno e l'altro: la classifica sulle colonne ----
  // Le colonne salgono dall'ultimo al primo, poi arriva il verdetto: timbro verde a chi passa,
  // timbro rosso e nuvola nera a chi va a casa
  const RISE = 0.3;       // parte la prima colonna
  const STEP = 0.2;       // una dopo l'altra
  const FLOOR = 220;
  const riseAt = (rank, count) => RISE + (count - 1 - rank) * STEP;
  const verdictAt = (count) => RISE + count * STEP + 0.35;

  // In alto la strada del torneo: un tondo per turno, l'ultimo è la finale
  function path(K, tour, y) {
    const { c, A } = K;
    const n = tour.cuts.length;
    const gap = 62;
    const x = 240 - ((n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const px = x + i * gap;
      const done = i < tour.round;
      const next = i === tour.round;
      if (i < n - 1) {
        c.fillStyle = INK;
        c.fillRect(px + 8, y - 2.5, gap - 16, 5);
        c.fillStyle = done ? "#ffd166" : "#6b5a66";
        c.fillRect(px + 8, y - 1, gap - 16, 2);
      }
      const r = 9 + (next ? Math.sin(K.clock() * 5) * 1.2 : 0);
      A.ellipse(c, px, y, r + 2, r + 2, INK);
      A.ellipse(c, px, y, r, r, done ? "#ffd166" : next ? "#b3273f" : "#4a3a46");
      if (done) {
        c.strokeStyle = "#4a2a0a";
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(px - 4, y);
        c.lineTo(px - 1, y + 3.5);
        c.lineTo(px + 4.5, y - 3.5);
        c.stroke();
      } else if (i === n - 1) crown(K, px, y + 5, 0.26, K.clock());
      else A.text(c, `${i + 1}`, px, y + 4, 11, "#fdfcf8");
    }
  }

  // Una colonna di marmo alta h, con il capitello e il numero del posto
  function pillar(K, x, w, h, rank, mood) {
    const { c, A } = K;
    if (h < 3) return;
    const top = FLOOR - h;
    const tone = mood === "out" ? ["#7b5a66", "#8f6b77", "#5c3f4b"] : mood === "pass" && rank === 0 ? ["#f2c14e", "#ffe08a", "#b8861f"] : ["#d8cfbb", "#f7f1e2", "#a99e86"];
    box(c, x - w / 2, top, w, h, tone[0]);
    c.fillStyle = tone[1];
    c.fillRect(x - w / 2 + 2, top, 4, h);
    c.fillStyle = tone[2];
    for (let px = x - w / 2 + 12; px < x + w / 2 - 6; px += 10) c.fillRect(px, top + 6, 2, h - 6);
    c.fillRect(x + w / 2 - 6, top, 6, h);
    box(c, x - w / 2 - 3, top - 2, w + 6, 6, tone[1]);
    if (h > 19) {
      const y = top + 15;
      A.ellipse(c, x, y, 11, 9, INK);
      A.ellipse(c, x, y, 9.5, 7.5, rank === 0 ? "#ffd166" : "#fdf3d3");
      A.text(c, `${rank + 1}°`, x, y + 4, 10.5, "#4a2a0a");
    }
  }

  function stormCloud(K, x, y, clock) {
    const { c, A } = K;
    // la pioggia cade dalla nuvola fin sulla testa
    c.fillStyle = "#8fd3ff";
    for (let i = 0; i < 7; i++) {
      const k = (clock * 1.6 + hash(i + x)) % 1;
      c.fillRect(x - 13 + i * 4.4, y + 5 + k * 26, 1.5, 5);
    }
    [[-11, 2, 8], [0, -3, 11], [12, 1, 9], [2, 3, 12]].forEach(([dx, dy, r]) => A.ellipse(c, x + dx, y + dy, r + 1.5, r * 0.75 + 1.5, INK));
    [[-11, 2, 8], [0, -3, 11], [12, 1, 9], [2, 3, 12]].forEach(([dx, dy, r]) => A.ellipse(c, x + dx, y + dy, r, r * 0.75, "#6d6a80"));
    A.ellipse(c, x - 2, y - 6, 6, 3, "#8b889e");
    if ((clock * 1.3 + x) % 1 < 0.12) shape(c, [[x + 2, y + 6], [x - 4, y + 17], [x, y + 16], [x - 3, y + 26], [x + 7, y + 13], [x + 2, y + 14], [x + 7, y + 6]], "#ffe066", INK, 1);
  }

  // Il timbro che si schianta storto: verde "PASSA" o rosso "FUORI"
  function stamp(K, x, y, k, size, pass) {
    const { c, A } = K;
    c.save();
    c.translate(x, y);
    c.rotate(pass ? 0.12 : -0.16);
    c.scale(k, k);
    const w = size * 4.4;
    c.fillStyle = INK;
    A.roundRect(c, -w / 2 - 2, -size * 0.95 - 2, w + 4, size * 1.45 + 4, 5);
    c.fill();
    c.fillStyle = pass ? "#0a9d74" : "#d92b45";
    A.roundRect(c, -w / 2, -size * 0.95, w, size * 1.45, 4);
    c.fill();
    c.strokeStyle = pass ? "#c9ffe9" : "#ffd7dc";
    c.lineWidth = 1;
    A.roundRect(c, -w / 2 + 2.5, -size * 0.95 + 2.5, w - 5, size * 1.45 - 5, 3);
    c.stroke();
    A.text(c, pass ? "PASSA" : "FUORI", 0, size * 0.2, size, "#ffffff");
    c.restore();
  }

  function drawBoard(K, tour, t) {
    const { c, A, W } = K;
    const b = tour.board;
    const n = b.rows.length;
    const clock = K.clock();
    const verdict = verdictAt(n);
    const after = t - verdict;
    const said = after >= 0;
    const slot = Math.min(84, 462 / n);
    const wide = Math.min(48, slot - 14);
    const left = W / 2 - ((n - 1) * slot) / 2;

    // il colpo del timbro fa tremare un attimo la scena
    const jolt = said && after < 0.25 ? Math.sin(after * 110) * 2.5 * (1 - after / 0.25) : 0;
    c.save();
    c.translate(0, jolt);
    A.drawArena(c, "tramonto", clock, said && b.mine ? 1 : 0.3);
    K.dim(0.46);
    if (said) A.drawRays(c, left, 150, 130, clock, 0.4 * part(after, 0, 0.5));

    // il pavimento di marmo
    box(c, -4, FLOOR, W + 8, 7, "#d8cfbb");
    c.fillStyle = "#f7f1e2";
    c.fillRect(0, FLOOR, W, 2);
    box(c, -4, FLOOR + 8, W + 8, 64, "rgba(26, 11, 16, 0.72)", null);

    // la linea del taglio, tra l'ultimo che passa e il primo che esce
    const keep = b.rows.filter((r) => r.pass).length;
    if (said && keep < n) {
      const x = left + (keep - 0.5) * slot;
      const down = soft(part(after, 0, 0.3));
      for (let y = 74; y < 74 + (FLOOR - 74) * down; y += 11) box(c, x - 1.5, y, 3, 6, "#ff4d5e");
    }

    b.rows.forEach((r, i) => {
      const x = left + i * slot;
      const k = soft(part(t, riseAt(i, n), riseAt(i, n) + 0.35));
      if (!k) return;
      const mine = r.id === tour.me;
      const out = said && !r.pass;
      const full = n > 1 ? 74 - i * (50 / (n - 1)) : 60;
      // chi esce sprofonda un po' con la sua colonna
      const h = full * k - (out ? Math.min(8, full - 16) * soft(part(after, 0.1, 0.4)) : 0);
      if (mine) {
        const glow = c.createRadialGradient(x, FLOOR - h, 4, x, FLOOR - h, 56);
        glow.addColorStop(0, "rgba(6, 214, 160, 0.55)");
        glow.addColorStop(1, "rgba(6, 214, 160, 0)");
        c.fillStyle = glow;
        c.fillRect(x - 56, FLOOR - h - 56, 112, 112);
      }
      pillar(K, x, wide, h, i, out ? "out" : said ? "pass" : "");

      // il personaggio: saltella se passa, si affloscia se esce
      const size = n > 5 ? 1.7 : 1.9;
      const hop = said && r.pass ? Math.abs(Math.sin(clock * 6 + i * 1.3)) * 7 : 0;
      const feet = FLOOR - h - 2 - hop;
      A.shadow(c, x, FLOOR - h - 1, 13);
      const squash = out ? 0.16 * soft(part(after, 0.1, 0.35)) : 0;
      A.drawHero(c, r.id, x, feet, size, out ? { dir: "down", squash } : said ? { dir: "down", ...A.stride(clock + i * 0.2, 5) } : { dir: "down" });
      const headY = feet - 27 * size;

      if (out) stormCloud(K, x, headY - 16 + (1 - soft(part(after, 0.15, 0.5))) * -50, clock);

      // nome e tempo sotto il pavimento
      A.text(c, K.nameOf(r.id).toUpperCase(), x, 238, n > 5 ? 10 : 11.5, mine ? "#06d6a0" : "#fdfcf8", "center", slot - 6);
      const how = r.time !== null && r.time !== undefined ? K.clockText(r.time) : `al ${Math.max(0, Math.min(99, Math.round((r.prog / K.total()) * 100)))}%`;
      A.text(c, how, x, 249, 8.5, "#b9a9b4", "center", slot - 6);

      // il cartellino TU, sempre sopra a tutto
      if (mine) {
        const y = headY - (out ? 38 : said ? 16 : 10) + Math.sin(clock * 6) * 2;
        box(c, x - 11, y - 10, 22, 13, "#06d6a0");
        shape(c, [[x - 4, y + 4], [x + 4, y + 4], [x, y + 9]], "#06d6a0", INK, 1);
        A.text(c, "TU", x, y, 9.5, "#06251c");
      }
    });

    // i timbri per ultimi, così stanno sopra alle colonne vicine
    // prima i verdi, uno dopo l'altro, poi i rossi
    b.rows.forEach((r, i) => {
      const from = r.pass ? 0.05 + i * 0.07 : 0.18 + keep * 0.07 + (i - keep) * 0.14;
      const k = part(after, from, from + 0.16);
      if (k) stamp(K, left + i * slot, FLOOR - (r.pass ? 6 : 7), 3 - 2 * soft(k), r.pass ? (n > 5 ? 9.5 : 11) : (n > 5 ? 10.5 : 12), r.pass);
    });

    // il titolo: prima si aspetta, poi il verdetto
    if (!said) A.title(c, "CLASSIFICA", W / 2, 34, 26, "#ffd166");
    else {
      const k = soft(part(after, 0, 0.25));
      c.save();
      c.translate(W / 2, 34);
      c.scale(2 - k, 2 - k);
      A.title(c, b.mine ? "PASSI IL TURNO!" : "SEI ELIMINATO", 0, 0, 26, b.mine ? "#06d6a0" : "#ef476f", 440);
      c.restore();
    }
    path(K, tour, 53);

    // coriandoli se passo
    if (said && b.mine) {
      for (let i = 0; i < 46; i++) {
        const fall = after * (50 + hash(i) * 60) - hash(i + 3) * 90;
        if (fall < 0 || fall > 290) continue;
        const x = (hash(i + 9) * 480 + Math.sin(clock * 2 + i) * 12 + 480) % 480;
        c.fillStyle = CONFETTI[i % CONFETTI.length];
        c.fillRect(x, fall - 8, 4, 1 + Math.abs(Math.sin(clock * 7 + i)) * 5);
      }
    }
    c.restore();
  }

  const api = { SPIN, spinTime, HOLD, LAND, rounds, cuts, create, need, isFinal, spin, angle, under, close, decide, title, goal, drawWheel, drawBoard, drawCrown, riseAt, verdictAt };
  root.CORSA_TORNEO = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
