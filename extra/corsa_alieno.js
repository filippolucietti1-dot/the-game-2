// ==========================================
// EXTRA/CORSA_ALIENO.JS - "L'Alieno": la finale su una piattaforma nello spazio
// Un alieno gigante vi combatte: pugni dove compare l'ombra, il braccio che spazza, il raggio dagli
// occhi. La piattaforma si rompe pezzo dopo pezzo; l'ultimo in piedi si prende la sua corona.
// Sopra le regole (si provano con Node), sotto i disegni con gli attrezzi K di minigame_corsa.js.
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE || (typeof require === "function" ? require("./corsa_mappe.js") : null);
  if (!M) return;

  // ----------------------------------------
  // 1. REGOLE
  // ----------------------------------------
  const SIZE = 1.1;             // raggio di una mattonella (metri)
  const RADIUS = 4;             // mattonelle dal centro al bordo
  const CY = 11;
  const STEP_X = Math.sqrt(3) * SIZE;
  const STEP_Y = 1.5 * SIZE;
  const HALF = STEP_X * RADIUS + 1;       // mezza larghezza della piattaforma
  const NEAR = CY - STEP_Y * RADIUS - 1;  // bordo vicino e lontano
  const FAR = CY + STEP_Y * RADIUS + 1;
  const FIST = 1.9;             // raggio di un pugno
  const SWEEP = 9;              // metri al secondo del braccio e del raggio
  const RAY = 7.5;
  const PHASE = [15, 32];       // quando l'alieno si arrabbia (secondi)
  const SUDDEN = 52;            // poi la piattaforma cede da sola

  const center = (q, r) => ({ x: STEP_X * (q + r / 2), y: CY + STEP_Y * r });
  function hexAt(x, y) {
    const r = (y - CY) / STEP_Y;
    const q = x / STEP_X - r / 2;
    let rq = Math.round(q);
    let rr = Math.round(r);
    const rs = Math.round(-q - r);
    const dq = Math.abs(rq - q);
    const dr = Math.abs(rr - r);
    const ds = Math.abs(rs + q + r);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return [rq, rr];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function make(random = Math.random) {
    const tiles = [];
    const index = {};
    for (let q = -RADIUS; q <= RADIUS; q++) {
      for (let r = Math.max(-RADIUS, -q - RADIUS); r <= Math.min(RADIUS, -q + RADIUS); r++) {
        const tile = { q, r, ...center(q, r), hit: null, gone: false, goneAt: 0 };
        tiles.push(tile);
        index[`${q}_${r}`] = tile;
      }
    }
    let warn = 1.02;          // quanto avvisa un pugno
    let rhythm = 1;           // più è basso, più picchia spesso
    let next = { fist: 2, sweep: PHASE[0], ray: PHASE[1] + 2, crumble: SUDDEN };
    let now = 0;

    const map = {
      id: "alieno", name: "L'ALIENO", survive: true, boss: true,
      tiles, attacks: [], half: HALF, near: NEAR, far: FAR, cy: CY, size: SIZE, fist: FIST,
      Y0: NEAR + 1,
      cam: { up: 15.5, back: 16.5, hor: -40, hold: 0.25 },
      show: { x: 0, y: FAR - 13.6, z: 8, hor: 51 },
      layers: [0], pit: -12, fallOut: -3,
      coyote: 0.12, soft: 1, pace: 0.85, delay: 0.7,
      finish: 1e9, end: 40, total: 1,
      about: "Scappa dalle ombre, salta braccio e raggio",
      fallText: "NELLO SPAZIO!", fallWord: "NELLO SPAZIO", fallColor: "#4cc9f0", fallSound: "launch",
      checkpoints: [{ x: 0, y: CY, z: 0 }],
      doors: [], walls: [], water: [], arrows: [], emperor: null,
      chariots: [], rams: [], arms: [], lions: [], hammers: [], logs: [], lifts: [],
      mood: null,
      won: null,
      pathX: () => 0,
      pointAt: () => ({ x: 0, y: CY }),
      progress: () => 0,
      layerOf: () => 0,
      height: () => 0,
      fence: (x) => x,
      collide: () => {},
      caught: () => null,
      touch: () => null
    };
    map.phase = () => (now < PHASE[0] ? 1 : now < PHASE[1] ? 2 : 3);
    map.hud = () => `FASE ${map.phase()} DI 3`;

    map.tileAt = (x, y) => {
      const [q, r] = hexAt(x, y);
      return index[`${q}_${r}`] || null;
    };
    const solidAt = (x, y) => {
      const t = map.tileAt(x, y);
      return t && !t.gone ? t : null;
    };
    map.support = function (x, y, t, z = 0) {
      return z >= -0.6 && solidAt(x, y) ? { z: 0, vx: 0 } : null;
    };

    // Dove sta adesso il braccio (x) o il raggio (y); null se non è ancora partito o è già passato
    map.front = function (a, t) {
      const gone = t - a.at;
      if (gone < 0) return null;
      if (a.type === "braccio") {
        const x = a.dir > 0 ? -HALF - 1 + gone * SWEEP : HALF + 1 - gone * SWEEP;
        return Math.abs(x) <= HALF + 1 ? x : null;
      }
      const y = FAR + 1 - gone * RAY;
      return y >= NEAR - 1 ? y : null;
    };

    map.hazard = function (r, t) {
      for (let i = 0; i < map.attacks.length; i++) {
        const a = map.attacks[i];
        if (a.type === "pugno") {
          if (t < a.at || t > a.at + 0.16 || r.z > 1.5) continue;
          const dx = r.x - a.x;
          const dy = r.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < FIST) return { vx: (d > 0.1 ? dx / d : 1) * 7.5, vy: (d > 0.1 ? dy / d : 0) * 7.5, vz: 6, kind: "pugno" };
          continue;
        }
        const f = map.front(a, t);
        if (f === null || r.z > 0.75) continue;
        if (a.type === "braccio" && Math.abs(r.x - f) < 0.55) return { vx: a.dir * 7.5, vy: 0, vz: 4.5, kind: "spazzata" };
        if (a.type === "raggio" && Math.abs(r.y - f) < 0.45) return { vx: 0, vy: -7.5, vz: 4.5, kind: "laser" };
      }
      return null;
    };

    const alive = () => tiles.filter((q) => !q.gone && q.hit === null);

    // Un pugno: di solito sopra a qualcuno, a volte dove capita
    function punch(t, runners) {
      const targets = runners.filter((r) => r.state !== "out" && r.time === null);
      const who = targets.length && random() < 0.7 ? targets[Math.floor(random() * targets.length)] : null;
      const left = alive();
      // mira un po' avanti a chi corre
      const lead = who ? { x: who.x + who.vx * warn * 0.55, y: who.y + who.vy * warn * 0.55 } : null;
      const spot = lead && solidAt(lead.x, lead.y) ? lead : who && solidAt(who.x, who.y) ? { x: who.x, y: who.y } : left[Math.floor(random() * left.length)];
      if (spot) map.attacks.push({ type: "pugno", x: spot.x, y: spot.y, born: t, at: t + warn, broke: false });
    }

    map.tick = function (t, runners = []) {
      now = t;
      const phase = map.phase();
      if (t >= next.fist) {
        punch(t, runners);
        if (random() < [0, 0.3, 0.55][phase - 1]) punch(t, runners);
        next.fist = t + [2.1, 1.75, 1.3][phase - 1] * rhythm;
      }
      if (phase >= 2 && t >= next.sweep) {
        map.attacks.push({ type: "braccio", dir: random() < 0.5 ? 1 : -1, born: t, at: t + 1.1 });
        next.sweep = t + (phase === 2 ? 5.2 : 4.6) * rhythm;
      }
      if (phase >= 3 && t >= next.ray) {
        map.attacks.push({ type: "raggio", born: t, at: t + 1.1 });
        next.ray = t + 6.4 * rhythm;
      }
      // il pugno arriva e spacca la mattonella sotto
      map.attacks.forEach((a) => {
        if (a.type !== "pugno" || a.broke || t < a.at) return;
        a.broke = true;
        const tile = solidAt(a.x, a.y);
        if (tile && tile.hit === null) tile.hit = t;
        // e una di quelle accanto
        const side = random() * Math.PI * 2;
        const other = solidAt(a.x + Math.cos(side) * 1.9, a.y + Math.sin(side) * 1.9);
        if (other && other.hit === null) other.hit = t + 0.15;
      });
      map.attacks = map.attacks.filter((a) => (a.type === "pugno" ? t < a.at + 0.7 : t < a.at + 3.4));
      for (let i = 0; i < tiles.length; i++) {
        const q = tiles[i];
        if (q.gone || q.hit === null || t - q.hit < map.delay) continue;
        q.gone = true;
        q.goneAt = t;
      }
      // partita lunga: si sbriciola dal bordo, sempre più in fretta
      if (t < next.crumble) return;
      next.crumble = t + Math.max(0.12, 0.6 - (t - SUDDEN) * 0.02);
      const ring = (q) => Math.max(Math.abs(q.q), Math.abs(q.r), Math.abs(q.q + q.r));
      const left = alive();
      const outer = Math.max(...left.map(ring), 0);
      const edge = left.filter((q) => ring(q) === outer);
      if (edge.length) edge[Math.floor(random() * edge.length)].hit = t;
    };

    // Posti di partenza: in cerchio
    map.spots = (n) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * 4.4, y: CY + Math.sin(a) * 4 };
    });

    map.ease = function (k, less) {
      warn = less >= 2 ? 1.35 : less === 1 ? 1.02 : 0.82;
      rhythm = less >= 2 ? 1.3 : less === 1 ? 1 : 0.82;
      map.delay = less >= 2 ? 0.95 : less === 1 ? 0.7 : 0.55;
      return map;
    };

    // ---- il computer: scappa dalle ombre, salta braccio e raggio, a volte spinge ----
    map.think = function (r, mind, t, dt, rng, others = []) {
      if (r.state !== "run") return { x: mind.move.x, y: mind.move.y };
      // il salto va deciso al momento giusto, non quando ripensa la strada
      let jump = false;
      map.attacks.forEach((a) => {
        if (a.type === "pugno" || r.air) return;
        const f = map.front(a, t);
        if (f === null) return;
        const gap = a.type === "braccio" ? (r.x - f) * a.dir : f - r.y;
        const speed = a.type === "braccio" ? SWEEP : RAY;
        if (gap > 0 && gap < speed * 0.26) {
          if (a.seen === undefined) a.seen = {};
          if (a.seen[r.id] === undefined) a.seen[r.id] = rng() < 0.45 + mind.skill * 0.5;
          jump = jump || a.seen[r.id];
        }
      });
      mind.wait -= dt;
      if (mind.wait > 0) return { x: mind.move.x, y: mind.move.y, jump };
      mind.wait = 0.08 + (1 - mind.skill) * 0.14 + rng() * 0.04;
      const danger = (x, y) => map.attacks.reduce((sum, a) => {
        // i meno svegli si accorgono tardi
        if (a.type !== "pugno" || t - a.born < 0.12 + (1 - mind.skill) * 0.55 || t > a.at + 0.2) return sum;
        return sum + Math.max(0, FIST + 0.8 - Math.hypot(x - a.x, y - a.y));
      }, 0);
      const worth = (x, y) => {
        const q = solidAt(x, y);
        if (!q) return -2;
        return q.hit === null ? 1 : -0.4;
      };
      let best = null;
      let bestScore = -Infinity;
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const dx = i === 12 ? 0 : Math.cos(a);
        const dy = i === 12 ? 0 : Math.sin(a);
        const x = r.x + dx * 1.9;
        const y = r.y + dy * 1.9;
        let score = worth(r.x + dx, r.y + dy) * 2 + worth(x, y) * 1.4 + worth(r.x + dx * 3.2, r.y + dy * 3.2) * 0.4;
        score -= danger(x, y) * 3.2 + danger(r.x + dx, r.y + dy) * 1.2;
        score -= Math.hypot(x, y - CY) * 0.14;
        score += (dx * mind.move.x + dy * mind.move.y) * 0.5 + rng() * (0.35 + (1 - mind.skill) * 2.2);
        if (score > bestScore) {
          bestScore = score;
          best = { x: dx, y: dy };
        }
      }
      mind.move = best;
      // una spallata a chi sta vicino al vuoto
      let dive = false;
      others.forEach((o) => {
        if (o === r || o.state !== "run" || dive) return;
        const dx = o.x - r.x;
        const dy = o.y - r.y;
        const d = Math.hypot(dx, dy);
        if (d > 2.4 || d < 0.5 || !solidAt(r.x + (dx / d) * 2, r.y + (dy / d) * 2)) return;
        if (!solidAt(o.x + (dx / d) * 1.8, o.y + (dy / d) * 1.8) && rng() < mind.skill * 0.07) {
          dive = true;
          mind.move = best = { x: dx / d, y: dy / d };
        }
      });
      return { x: best.x, y: best.y, jump, dive };
    };

    return map;
  }

  M.LIST.push({ id: "alieno", name: "L'ALIENO", goal: "La finale: batti l'alieno e prenditi la sua corona.", boss: true, make });

  // ----------------------------------------
  // 2. L'ALIENO (a quadretti, come i giganti di Paradiso e Inferno)
  // ----------------------------------------
  const INK = "#1a0b10";
  const TAU = Math.PI * 2;

  // cx/by = centro e base sullo schermo, u = lato di un quadretto
  function painter(c, cx, by, u) {
    const rect = (x, top, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(cx + x * u, by - top * u, w * u + 0.5, h * u + 0.5);
    };
    // un tondo fatto a scalini, con il contorno scuro
    const disc = (x, y, rx, ry, color, edge = 0.8) => {
      const rows = (grow, fill) => {
        const h = ry + grow;
        for (let i = -Math.ceil(h); i < h; i++) {
          const k = (i + 0.5) / h;
          if (Math.abs(k) >= 1) continue;
          const half = Math.round((rx + grow) * Math.sqrt(1 - k * k));
          rect(x - half, y + i + 1, half * 2, 1, fill);
        }
      };
      if (edge) rows(edge, INK);
      rows(0, color);
    };
    // una striscia spessa da un punto all'altro (braccia e antenne)
    const limb = (a, b, from, to, color, edge = 0.8) => {
      const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
      [[edge, INK], [0, color]].forEach(([grow, fill]) => {
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          const size = from + (to - from) * k + grow * 2;
          rect(a[0] + (b[0] - a[0]) * k - size / 2, a[1] + (b[1] - a[1]) * k + size / 2, size, size, fill);
        }
      });
    };
    return { rect, disc, limb };
  }

  function crown(p, x, y, k = 1) {
    const { rect } = p;
    const w = 12 * k;
    rect(x - w / 2 - 0.8, y + 3.6 * k + 0.8, w + 1.6, 3.6 * k + 1.6, INK);
    rect(x - w / 2, y + 3.6 * k, w, 3.6 * k, "#ffd24a");
    [-w / 2, -1.4 * k, w / 2 - 2.8 * k].forEach((dx, i) => {
      const h = i === 1 ? 4.4 * k : 3 * k;
      rect(x + dx - 0.6, y + 3.6 * k + h + 0.6, 2.8 * k + 1.2, h, INK);
      rect(x + dx, y + 3.6 * k + h, 2.8 * k, h, "#ffd24a");
      rect(x + dx + 0.6 * k, y + 3.6 * k + h - 0.6 * k, 1.4 * k, 1.4 * k, "#fff3b0");
    });
    rect(x - 1.2 * k, y + 2.6 * k, 2.4 * k, 1.8 * k, "#e5432f");
  }

  // La testa: mood = "" | "laugh" | "angry" | "dizzy"
  function head(p, t, mood, angry, withCrown) {
    const { rect, disc, limb } = p;
    const bob = Math.round(Math.sin(t * 1.8));
    const skin = angry ? "#b7d34a" : "#7fd468";
    const shade = angry ? "#8da231" : "#57a84d";
    // antenne con le palline che pulsano
    [-1, 1].forEach((s) => {
      const tip = [s * 22, 58 + bob + Math.sin(t * 3 + s) * 1.5];
      limb([s * 9, 49 + bob], tip, 2.4, 1.6, shade, 0.6);
      disc(tip[0], tip[1], 3, 3, angry ? "#ff5a3c" : Math.sin(t * 6 + s) > 0 ? "#ff7ad9" : "#ffb4ec");
    });
    disc(0, 37 + bob, 20, 15, skin);
    disc(0, 27 + bob, 11, 7, skin, 0);
    disc(-12, 44 + bob, 4, 2.5, "#a9e896", 0);
    // gli occhioni
    [-1, 1].forEach((s) => {
      const ex = s * 9;
      const ey = 38 + bob;
      if (mood === "dizzy") {
        disc(ex, ey, 6, 6, "#fdfcf8");
        for (let i = 0; i < 14; i++) {
          const a = i * 0.75 + t * 7 * s;
          const d = i * 0.38;
          rect(ex + Math.cos(a) * d - 0.6, ey + Math.sin(a) * d + 0.6, 1.4, 1.4, INK);
        }
        return;
      }
      disc(ex, ey, 6.5, 7.5, angry ? "#5a0d14" : "#14101f");
      disc(ex + s * 1.5, ey + 1, 4, 5, angry ? "#e5432f" : "#2b2350", 0);
      rect(ex - 3.5, ey + 5, 2.6, 2.6, "#ffffff");
      rect(ex + 1.5, ey - 2, 1.4, 1.4, "#ffffff");
      // le sopracciglia cattive
      if (angry || mood === "angry") {
        for (let i = 0; i < 7; i++) rect(ex - s * 7 + s * i * 2 - (s < 0 ? 2 : 0), ey + 7 + i * 0.8, 2.4, 2.4, INK);
      }
    });
    // la bocca
    if (mood === "laugh") {
      disc(0, 25 + bob, 7, 4.5, "#4a0f20");
      disc(0, 23 + bob, 4, 2, "#e86a8a", 0);
      [-5, -2, 1, 4].forEach((x) => rect(x, 29 + bob, 1.6, 2, "#ffffff"));
    } else if (mood === "dizzy") {
      for (let x = -6; x < 6; x++) rect(x, 25 + bob + Math.sin(x + t * 8), 1.4, 1.4, INK);
    } else {
      rect(-7, 26 + bob, 14, 2, INK);
      [-5, 3].forEach((x) => rect(x, 24.4 + bob, 2, 2.4, "#ffffff"));
    }
    if (withCrown) crown(p, 0, 50.5 + bob, 1.25);
  }

  // Il busto con il collare; le mani stanno a parte, perché vanno a picchiare
  function body(p) {
    const { rect, disc } = p;
    disc(0, 8, 24, 15, "#6d3fb0");
    disc(0, 20, 9, 4, "#57a84d");
    disc(0, 16, 17, 4.5, "#8d5bd6");
    for (let x = -14; x <= 12; x += 5) rect(x, 17.5, 2.6, 2.6, "#ffd24a");
    disc(0, 8, 4, 4, "#4cc9f0");
    rect(-1.6, 9.8, 2, 2, "#ffffff");
    [-1, 1].forEach((s) => disc(s * 22, 16, 7, 6, "#8d5bd6"));
  }

  // Un pugno a tre dita, centrato in (x, y)
  function fist(p, x, y, k, skin) {
    const { disc, rect } = p;
    disc(x, y, 8 * k, 7 * k, skin);
    [-5, 0, 5].forEach((dx) => disc(x + dx * k, y - 5 * k, 2.6 * k, 3.4 * k, skin, 0.6));
    rect(x - 7 * k, y + 1 * k, 14 * k, 1, "rgba(26, 11, 16, 0.35)");
  }

  // La faccia per la presentazione della finale (schermata della ruota)
  function face(c, x, y, u, t) {
    const p = painter(c, x, y + 38 * u, u);
    head(p, t, "", false, true);
  }
  root.CORSA_ALIENO = { face };

  // ----------------------------------------
  // 3. IL VESTITO
  // ----------------------------------------
  root.CORSA_ALIENO_TEMA = function (K) {
    const { c, P, poly, line, A, W, H, near } = K;
    const noise = (n) => {
      const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const hex = (q, r, z, grow = 0) => [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * TAU + TAU / 12;
      return P(q.x + Math.cos(a) * (r + grow), q.y + Math.sin(a) * (r + grow), z);
    });
    const ring = (x, y, rx, fill, edge, width = 2) => {
      const pts = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        const py = y + Math.sin(a) * rx;
        pts.push(P(x + Math.cos(a) * rx, Math.max(near() - 1, py), 0.03));
      }
      if (fill) poly(pts, fill);
      if (!edge) return;
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.beginPath();
      pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
      c.closePath();
      c.stroke();
    };

    function backdrop() {
      const t = K.clock();
      const cam = K.cam();
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#07051a");
      g.addColorStop(0.55, "#171142");
      g.addColorStop(1, "#2c1656");
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      A.ellipse(c, 90 - cam.x * 2, 70, 120, 54, "rgba(140, 70, 190, 0.16)");
      A.ellipse(c, 400 - cam.x * 2, 40, 100, 44, "rgba(60, 120, 200, 0.16)");
      for (let i = 0; i < 90; i++) {
        const x = ((noise(i) * (W + 60) - cam.x * (1 + noise(i + 9) * 3)) % (W + 60) + W + 60) % (W + 60) - 30;
        const y = noise(i + 40) * H;
        const on = 0.55 + Math.sin(t * 2 + i) * 0.45;
        c.fillStyle = `rgba(255, 255, 255, ${0.25 + noise(i + 3) * 0.6 * on})`;
        const s = i % 11 === 0 ? 2.4 : 1.2;
        c.fillRect(x, y, s, s);
      }
      // due dischi volanti di passaggio
      [[14, 34, 1], [-9, 96, 0.6]].forEach(([speed, y, k], i) => {
        const x = (((t * speed + i * 260) % (W + 120)) + W + 120) % (W + 120) - 60;
        const by = y + Math.sin(t * 2 + i * 3) * 3;
        A.ellipse(c, x, by - 4 * k, 8 * k, 6 * k, "#8fe3ff");
        A.ellipse(c, x, by, 20 * k, 6 * k, "#9aa3bd");
        for (let j = -2; j <= 2; j++) A.ellipse(c, x + j * 7 * k, by + 1, 1.4 * k, 1.4 * k, (Math.floor(t * 6) + j) % 2 ? "#ffd166" : "#ef476f");
      });
    }

    // Sotto la piattaforma: la Terra, lontanissima
    function below() {
      const cam = K.cam();
      const x = 372 - cam.x * 3;
      const y = 300;
      A.ellipse(c, x, y, 118, 118, "rgba(90, 180, 255, 0.22)");
      A.ellipse(c, x, y, 108, 108, "#2d6fd1");
      [[-50, -60, 34, 18], [8, -82, 30, 14], [-72, -20, 20, 30], [30, -40, 26, 20], [-20, -30, 14, 10]].forEach(([dx, dy, rx, ry]) => A.ellipse(c, x + dx, y + dy, rx, ry, "#3f9d5a"));
      [[-30, -86, 30, 5], [20, -62, 44, 6], [-60, -44, 28, 5]].forEach(([dx, dy, rx, ry]) => A.ellipse(c, x + dx, y + dy, rx, ry, "rgba(255, 255, 255, 0.55)"));
    }

    // Dove sta l'alieno sullo schermo
    function place() {
      const map = K.map();
      const base = P(0, map.far + 1.2, 0);
      const u = 1.9 * Math.max(0.8, Math.min(2, base[2] / 10.7));
      return { x: base[0], y: base[1], u };
    }

    function moodNow() {
      const map = K.map();
      if (map.won) return "dizzy";
      const m = map.mood;
      return m && K.clock() - m.at < 1.3 ? m.kind : "";
    }

    function alien(at) {
      const map = K.map();
      const t = K.clock();
      const p = painter(c, at.x, at.y, at.u);
      const angry = map.phase() === 3 && !map.won;
      body(p);
      head(p, t, moodNow(), angry, !map.won);
    }

    // Le mani ferme sul bordo lontano (quella che sta picchiando non c'è)
    function hands(at, busy) {
      const p = painter(c, at.x, at.y, at.u);
      const t = K.clock();
      const skin = K.map().phase() === 3 ? "#b7d34a" : "#7fd468";
      [-1, 1].forEach((s) => {
        if (busy[s]) return;
        const hand = [s * 46, 6 + Math.sin(t * 2 + s) * 1.5];
        p.limb([s * 24, 16], hand, 7, 6, "#57a84d");
        fist(p, hand[0], hand[1], 1, skin);
      });
    }

    function tile(q) {
      const map = K.map();
      const time = K.t();
      const hot = q.hit === null ? 0 : Math.min(1, (time - q.hit) / map.delay);
      const drop = q.gone ? time - q.goneAt : 0;
      if (drop > 0.6 || q.y - map.size < near() - 1) return;
      const z = -drop * drop * 16 - hot * 0.15;
      const r = map.size * 0.97 * (1 - drop * 0.8);
      c.save();
      c.globalAlpha = q.gone ? 1 - drop / 0.6 : 1;
      const top = hex(q, r, z);
      const low = hex(q, r * 0.92, z - 0.7);
      // i fianchi davanti
      [[3, 4], [4, 5], [5, 0], [2, 3]].forEach(([i, j]) => poly([top[i], top[j], low[j], low[i]], i === 4 ? "#2a2350" : "#3a3170"));
      poly(top, "#1a1440");
      const toneNo = (((q.q - q.r) % 3) + 3) % 3;
      poly(hex(q, r * 0.93, z), ["#8d93b8", "#7f85ab", "#989ec2"][toneNo]);
      poly(hex(q, r * 0.62, z), hot > 0 ? (Math.sin(time * 30) > 0 ? "#ff7a5c" : "#e5432f") : ["#767ca3", "#6c7299", "#8288ae"][toneNo]);
      if (hot > 0) {
        const mid = P(q.x, q.y, z);
        c.strokeStyle = INK;
        c.lineWidth = 1.5;
        c.beginPath();
        [0, 2, 4].forEach((i) => {
          c.moveTo(mid[0], mid[1]);
          c.lineTo(top[i][0], top[i][1]);
        });
        c.stroke();
      } else if ((q.q * 7 + q.r * 3) % 5 === 0) {
        const mid = P(q.x, q.y, z);
        A.ellipse(c, mid[0], mid[1], 0.18 * mid[2], 0.1 * mid[2], "#4cc9f0");
      }
      c.restore();
    }

    // Il pugno: l'ombra cresce, poi la mano piomba giù e risale
    function punch(a, at, items) {
      const map = K.map();
      const t = K.t();
      const k = Math.max(0, Math.min(1, (t - a.born) / (a.at - a.born)));
      const flash = Math.sin(t * (10 + k * 18)) > 0;
      if (t < a.at) {
        ring(a.x, a.y, map.fist, `rgba(229, 40, 60, ${0.16 + k * 0.3})`, flash ? "#ff5a5a" : "#ffd166");
        ring(a.x, a.y, map.fist * k, "rgba(20, 0, 10, 0.4)", null);
      } else {
        // l'onda d'urto
        const w = (t - a.at) / 0.35;
        if (w < 1) ring(a.x, a.y, map.fist * (1 + w), null, `rgba(255, 244, 214, ${1 - w})`, 3);
      }
      // quanto è alta la mano: aspetta lassù, piomba, resta, torna su
      let z = 8.5;
      if (t >= a.at) z = t < a.at + 0.3 ? 0.7 : 0.7 + (t - a.at - 0.3) * 20;
      else if (a.at - t < 0.22) z = 0.7 + ((a.at - t) / 0.22) * 7.8;
      else z = 8.5 + Math.max(0, 0.35 - (t - a.born)) * 6;
      const side = a.x >= 0 ? 1 : -1;
      items.push({
        key: a.y - 0.05,
        draw: () => {
          if (a.y < near() || (t - a.born < 0.12)) return;
          const tip = P(a.x, a.y, z);
          const shoulder = [at.x + side * 24 * at.u, at.y - 18 * at.u];
          const u = Math.max(at.u, (tip[2] * map.fist) / 9);
          const p = painter(c, tip[0], tip[1], u);
          const from = [(shoulder[0] - tip[0]) / u, (tip[1] - shoulder[1]) / u];
          p.limb(from, [0, 3], 6, 7, "#57a84d");
          fist(p, 0, 2, 1, map.phase() === 3 ? "#b7d34a" : "#7fd468");
        }
      });
    }

    // Il braccio che spazza da un lato all'altro: prima si vede la freccia da dove arriva
    function sweep(a, at, items) {
      const map = K.map();
      const t = K.t();
      const x = map.front(a, t);
      if (t < a.at) {
        if (Math.sin(t * 16) < 0) return;
        const from = -a.dir * (map.half - 0.6);
        [map.cy - 4, map.cy, map.cy + 4].forEach((y) => {
          poly([P(from, y - 0.9, 0.05), P(from + a.dir * 1.6, y, 0.05), P(from, y + 0.9, 0.05)], "#ff5a5a");
        });
        return;
      }
      if (x === null) return;
      const ya = Math.max(near(), map.near);
      poly([P(x - 0.5, ya, 0.02), P(x + 0.5, ya, 0.02), P(x + 0.5, map.far, 0.02), P(x - 0.5, map.far, 0.02)], "rgba(20, 0, 30, 0.35)");
      items.push({
        key: map.cy,
        draw: () => {
          const tip = P(x, ya + 0.6, 0.45);
          const top = P(x, map.far, 0.45);
          line([at.x - a.dir * 24 * at.u, at.y - 16 * at.u], top, INK, 0.8 * top[2] + 4);
          line([at.x - a.dir * 24 * at.u, at.y - 16 * at.u], top, "#57a84d", 0.8 * top[2]);
          // l'avambraccio si allarga venendo verso di te
          const thick = (edge) => [[top[0] - 0.45 * top[2] - edge, top[1]], [top[0] + 0.45 * top[2] + edge, top[1]], [tip[0] + 0.6 * tip[2] + edge, tip[1]], [tip[0] - 0.6 * tip[2] - edge, tip[1]]];
          poly(thick(2), INK);
          poly(thick(0), "#6fc25c");
          const u = (tip[2] * 1.3) / 9;
          fist(painter(c, tip[0], tip[1], u), 0, 0, 1, "#7fd468");
        }
      });
    }

    // Il raggio dagli occhi: una riga di luce che scende verso di te
    function ray(a, at, items) {
      const map = K.map();
      const t = K.t();
      const y = map.front(a, t);
      const eyes = [-1, 1].map((s) => [at.x + s * 9 * at.u, at.y - 38 * at.u]);
      if (t < a.at) {
        const k = 1 - (a.at - t) / 1.1;
        items.push({ key: -1e6, draw: () => eyes.forEach((e) => A.ellipse(c, e[0], e[1], (2 + k * 7) * at.u, (2 + k * 7) * at.u, `rgba(255, 80, 60, ${0.35 + Math.sin(t * 30) * 0.2})`)) });
        return;
      }
      if (y === null || y < near()) return;
      items.push({
        key: y - 0.02,
        draw: () => {
          const l = P(-map.half, y, 0.3);
          const r = P(map.half, y, 0.3);
          line(l, r, "rgba(255, 60, 90, 0.45)", 0.75 * l[2]);
          line(l, r, "#ff3d6e", 0.32 * l[2]);
          line(l, r, "#ffe3ea", 0.12 * l[2]);
          if (y > map.near) eyes.forEach((e, i) => line(e, i ? r : l, "rgba(255, 70, 100, 0.8)", 2.5));
        }
      });
    }

    function scene(runners, drawRunner) {
      const map = K.map();
      const at = place();
      alien(at);
      const busy = {};
      map.attacks.forEach((a) => {
        if (a.type === "pugno") busy[a.x >= 0 ? 1 : -1] = true;
        else if (a.type === "braccio" && K.t() >= a.at - 0.4) busy[-a.dir] = true;
      });
      hands(at, busy);
      map.tiles.slice().sort((a, b) => b.y - a.y).forEach(tile);
      const items = runners.map((r) => ({ key: r.y, draw: () => drawRunner(r) }));
      map.attacks.forEach((a) => (a.type === "pugno" ? punch : a.type === "braccio" ? sweep : ray)(a, at, items));
      items.sort((a, b) => b.key - a.key).forEach((item) => item.draw());
      if (map.won) prize(at, runners);
    }

    // La corona vola dalla testa dell'alieno a quella di chi ha vinto
    function prize(at, runners) {
      const map = K.map();
      const who = runners.find((r) => r.id === map.won.id);
      if (!who) return;
      const k = Math.min(1, (K.clock() - map.won.at) / 1.5);
      const e = k * k * (3 - 2 * k);
      const from = [at.x, at.y - 51 * at.u];
      const head2 = P(who.x, who.y, Math.max(0, who.z) + 1.85);
      const x = from[0] + (head2[0] - from[0]) * e;
      const y = from[1] + (head2[1] - from[1]) * e - Math.sin(e * Math.PI) * 40;
      const u = at.u * 1.25 + (head2[2] * 0.08 - at.u * 1.25) * e;
      crown(painter(c, x, y, u), 0, 0, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + K.clock() * 2;
        A.drawStar(c, x + Math.cos(a) * 24, y - 6 + Math.sin(a) * 13, 3.5, i % 2 ? "#ffd166" : "#fdf3d3");
      }
    }

    return { backdrop, below, scene, haze: "60, 30, 110" };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = { make };
})(typeof window !== "undefined" ? window : globalThis);
