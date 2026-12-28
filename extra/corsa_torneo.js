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

  // La ruota: una pista tra quelle non ancora giocate
  function spin(tour, count, random = Math.random) {
    const choices = Array.from({ length: count }, (_, i) => i).filter((i) => !tour.used.includes(i));
    const at = Math.floor(random() * choices.length);
    tour.map = choices[at];
    tour.used.push(tour.map);
    tour.spin = { choices, at, turns: 4, lean: (random() - 0.5) * 0.7 };
    return tour.spin;
  }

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
    fossa: "#6b4a34", paradiso: "#3f97dd", inferno: "#4a1030"
  };
  const TAU = Math.PI * 2;
  const INK = "#1a0b10";

  const title = (tour) => (isFinal(tour) ? "FINALE" : `TURNO ${tour.round + 1} DI ${tour.cuts.length}`);
  const goal = (tour) => (need(tour) === 1 ? "Ne resta uno solo" : `Passano in ${need(tour)} su ${tour.alive.length}`);

  function drawWheel(K, tour, maps, t) {
    const { c, A, W } = K;
    const s = tour.spin;
    const turned = angle(s, t);
    const n = s.choices.length;
    const slice = TAU / n;
    const x = W / 2;
    const y = 167;
    const R = 88;
    const stopped = t >= SPIN;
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

  // Tra un turno e l'altro: chi passa e chi va fuori
  function drawBoard(K, tour, t) {
    const { c, A, W } = K;
    const b = tour.board;
    A.drawArena(c, "tramonto", K.clock(), b.mine ? 0.8 : 0.2);
    K.dim(0.4);
    A.title(c, b.mine ? "PASSI IL TURNO!" : "SEI ELIMINATO", W / 2, 30, 24, b.mine ? "#06d6a0" : "#ef476f");
    A.title(c, `TURNO ${b.round + 1} DI ${tour.cuts.length}`, W / 2, 49, 11.5, "#fdf3d3");
    K.drawPanel(80, 56, 320, 14 + b.rows.length * 24);
    b.rows.forEach((r, i) => {
      // le righe entrano una alla volta, dalla prima
      const k = Math.max(0, Math.min(1, (t - 0.1 - i * 0.12) * 5));
      if (!k) return;
      const y = 78 + i * 24;
      c.save();
      c.globalAlpha = k;
      c.fillStyle = r.id === tour.me ? "rgba(6, 214, 160, 0.28)" : r.pass ? "rgba(255, 255, 255, 0.06)" : "rgba(239, 71, 111, 0.16)";
      c.fillRect(86, y - 15, 308, 22);
      A.text(c, `${i + 1}°`, 104, y, 12, i === 0 ? "#ffd166" : "#fdf3d3");
      A.drawPortrait(c, r.id, 134, y - 4, 9.5, { ring: r.pass ? "#06d6a0" : "#ef476f" });
      A.text(c, K.nameOf(r.id).toUpperCase(), 152, y, 12, "#fdfcf8", "left", 90);
      if (r.time !== null && r.time !== undefined) A.text(c, K.clockText(r.time), 306, y, 11, "#b9a9b4", "right");
      c.fillStyle = r.pass ? "#0a9d74" : "#b3273f";
      A.roundRect(c, 322, y - 13, 66, 18, 5);
      c.fill();
      A.text(c, r.pass ? "PASSA" : "FUORI", 355, y, 11, "#fdfcf8");
      c.restore();
    });
  }

  function crown(K, x, y, k) {
    const { c } = K;
    const poly = (pts, color) => {
      c.fillStyle = color;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(x + px * k, y + py * k) : c.moveTo(x + px * k, y + py * k)));
      c.closePath();
      c.fill();
    };
    const gold = [[-22, 0], [-25, -24], [-12, -12], [0, -30], [12, -12], [25, -24], [22, 0]];
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    gold.forEach(([px, py], i) => (i ? c.lineTo(x + px * k, y + py * k) : c.moveTo(x + px * k, y + py * k)));
    c.closePath();
    c.stroke();
    poly(gold, "#ffd166");
    poly([[-22, -7], [22, -7], [22, 0], [-22, 0]], "#c4851a");
    [[-25, -24], [0, -30], [25, -24]].forEach(([px, py]) => K.A.ellipse(c, x + px * k, y + py * k, 3.5 * k, 3.5 * k, "#fff3b0"));
    [[-12, "#4cc9f0"], [0, "#ef476f"], [12, "#4cc9f0"]].forEach(([px, color]) => K.A.ellipse(c, x + px * k, y - 3.5 * k, 3 * k, 3 * k, color));
  }

  // L'incoronazione
  function drawCrown(K, tour, t) {
    const { c, A, W } = K;
    const id = tour.champion;
    const mine = id === tour.me;
    const x = W / 2;
    const clock = K.clock();
    A.drawArena(c, "tramonto", clock, 1);
    K.dim(0.3);
    A.drawRays(c, x, 150, 230, clock, 0.6);
    A.title(c, mine ? "HAI VINTO IL TORNEO!" : "IL CAMPIONE!", x, 36, 26, "#ffd166");
    // il piedistallo
    c.fillStyle = INK;
    c.fillRect(x - 62, 219, 124, 30);
    c.fillStyle = "#f4eee0";
    c.fillRect(x - 60, 221, 120, 28);
    A.text(c, "I", x, 243, 18, "#8a5a36");
    const settled = Math.min(1, Math.max(0, (t - 0.5) / 1.3));
    const hop = settled >= 1 ? Math.abs(Math.sin(clock * 4)) * 4 : 0;
    A.drawHero(c, id, x, 220 - hop, 3.4, settled >= 1 ? { dir: "down", ...A.stride(clock, 4) } : { dir: "down" });
    // la corona scende dall'alto e si posa sulla testa
    crown(K, x, 70 + (123 - 70) * settled * settled - hop, 0.95);
    A.title(c, K.nameOf(id).toUpperCase(), x, 270, 20, "#fdfcf8");
    // coriandoli
    if (settled >= 1) {
      const colors = ["#ffd166", "#06d6a0", "#ef476f", "#4cc9f0", "#fdfcf8"];
      for (let i = 0; i < 60; i++) {
        const v = Math.abs(Math.sin(i * 91.7)) % 1;
        const px = (i * 67 + Math.sin(clock * 2 + i) * 12) % W;
        const py = ((clock * (30 + v * 40) + i * 41) % 300) - 8;
        c.fillStyle = colors[i % colors.length];
        c.fillRect((px + W) % W, py, 3, 5 - (i % 3));
      }
    }
  }

  const api = { SPIN, HOLD, rounds, cuts, create, need, isFinal, spin, angle, under, close, decide, title, goal, drawWheel, drawBoard, drawCrown };
  root.CORSA_TORNEO = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
