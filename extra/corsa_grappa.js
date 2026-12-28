// ==========================================
// EXTRA/CORSA_GRAPPA.JS - "Il Grappa": la discesa sulla neve, di pancia
// Non ci si può fermare: si sterza, si salta, ci si dà una spinta. A metà la pista si divide in tre:
// la nera (ghiaccio, veloce, crepacci), la rossa (via di mezzo) e l'azzurra (neve fresca, sicura).
// La fisica della scivolata sta in corsa_motore.js (map.slide); la pista è piatta nelle regole e
// la pendenza la fa la telecamera (map.tilt). Sopra le regole (si provano con Node), sotto i disegni.
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE || (typeof require === "function" ? require("./corsa_mappe.js") : null);
  if (!M) return;
  const { kit, build } = M;

  const SPEED = 10.5;                 // metri al secondo sulla neve battuta
  const SURFACE = { ghiaccio: 1.28, neve: 1, fresca: 0.86 };
  const LANES = [[-7.7, -4.3], [-0.2, 4.2], [7.2, 12.8]];   // le tre strade: nera, rossa, azzurra

  // ----------------------------------------
  // 1. LA PISTA
  // ----------------------------------------
  function grappa() {
    const { floors, quad } = kit();
    // un tratto di pista; bank = ha i bordi di neve alta e di lato non si cade
    const road = (y0, y1, a0, a1, b0, b1, kind = "neve", bank = true) => {
      const from = floors.length;
      quad(y0, y1, a0, a1, b0, b1, kind);
      floors.slice(from).forEach((f) => { f.bank = bank; });
    };
    const flat = (y0, y1, x0, x1, kind, bank) => road(y0, y1, x0, x1, x0, x1, kind, bank);

    flat(-4, 40, -5, 5);                                     // partenza
    road(40, 70, -5, 5, -10.5, -1.5);                        // la prima curva
    flat(70, 78, -11, -1);                                   // i crepacci
    flat(81, 94, -11, -1);
    flat(97.2, 104, -11, -1);
    flat(104, 107, -6, -1, "neve", false);                   // mezza pista è franata
    flat(107, 115, -11, -1);
    road(115, 130, -11, -1, -7.5, 3.5);
    road(130, 160, -7.5, 3.5, -3.5, 7.5, "neve", false);     // le mucche: bordi aperti
    flat(160, 170, -3.5, 7.5);
    road(170, 184, -3.5, 7.5, -8, 13);                       // si allarga: ora si sceglie
    flat(184, 196, -8, 13);
    flat(196, 210, -7.7, -4.3, "ghiaccio", false);           // nera
    flat(213, 228, -7.7, -4.3, "ghiaccio", false);
    flat(231, 244, -7.7, -4.3, "ghiaccio", false);
    flat(196, 244, -0.2, 4.2, "neve", false);                // rossa
    flat(196, 244, 7.2, 12.8, "fresca");                     // azzurra
    flat(244, 252, -8, 13);
    road(252, 264, -8, 13, -3, 7);
    flat(264, 320, -3, 7);                                   // palle di neve e cannoni
    road(320, 340, -3, 7, -6, 2, "neve", false);             // la slavina
    flat(343, 356, -6, 2, "neve", false);
    flat(356, 392, -7, 3);                                   // il rifugio

    const solid = (x, y, kind, r = 0.6) => ({ x, y, r, h: 1.5, kind });
    const solids = [
      solid(-1.8, 20, "roccia"), solid(2.6, 29, "abete"), solid(-0.4, 37, "pupazzo"),
      solid(-4.2, 49, "abete"), solid(-7, 57, "roccia"), solid(-3.6, 65, "pupazzo"),
      solid(-8, 88, "roccia"), solid(-3.4, 112, "abete"),
      solid(0, 163, "pupazzo"), solid(4.2, 170, "roccia"),
      solid(-5.1, 220, "roccia", 0.5), solid(-6.9, 238, "roccia", 0.5),          // nera
      solid(1.1, 206, "abete"), solid(3.1, 217, "abete"), solid(0.9, 228, "abete"), solid(3, 238, "abete"),   // rossa
      solid(9, 210, "pupazzo"), solid(11.4, 232, "pupazzo"),                     // azzurra
      solid(0, 257, "roccia"), solid(4.6, 262, "abete"),
      solid(-3.6, 330, "roccia"), solid(0.4, 350, "roccia"), solid(-4.6, 362, "abete"), solid(0.8, 367, "pupazzo")
    ];
    // le creste di roccia che separano le tre strade all'imbocco
    const ridges = [{ x: -2.25, half: 2.05 }, { x: 5.7, half: 1.5 }].map((q) => ({ ...q, y0: 187, full: 196, y1: 205 }));
    const ridgeHalf = (q, y) => (y <= q.y0 || y >= q.y1 ? 0 : q.half * Math.min(1, (y - q.y0) / (q.full - q.y0)));

    const map = build({
      id: "grappa", name: "IL GRAPPA", finish: 372, end: 388,
      path: [[0, -4], [0, 40], [-6, 70], [-6, 115], [2, 160], [2, 320], [-2, 343], [-2, 394]],
      forks: [{
        y0: 160, y1: 246,
        ways: LANES.map(([a, b]) => [[(a + b) / 2, 188], [(a + b) / 2, 244], [2, 253]])
      }],
      checkpoints: [
        [0, 0], [0, 40], [-6, 68], [-6, 99], [-6, 118], [0.7, 150], [2, 172], [2, 248], [2, 266], [2, 318], [-2, 345], [-2, 358]
      ].map(([x, y]) => ({ x, y, z: 0 })),
      floors,
      // le mucche attraversano
      lions: [
        { x: -3, y: 128, dir: 1, speed: 3.4, offset: 0, span: 17, n: 2, kind: "mucca" },
        { x: -0.4, y: 141, dir: -1, speed: 3.9, offset: 6, span: 17, n: 2, kind: "mucca" },
        { x: 1.6, y: 153, dir: 1, speed: 3.6, offset: 11, span: 17, n: 2, kind: "mucca" }
      ],
      // le palle di neve che rotolano di traverso
      chariots: [
        { y: 274, speed: 9, n: 2, offset: 0, x0: -13, x1: 17, kind: "palla", len: 1.1 },
        { y: 286, speed: -10, n: 2, offset: 11, x0: -13, x1: 17, kind: "palla", len: 1.1 }
      ],
      // i cannoni sparaneve che girano
      arms: [
        { cx: 0.6, cy: 298, len: 3.2, om: 2.2, ph: 0, double: false, kind: "neve" },
        { cx: 3.4, cy: 310, len: 3.2, om: -2.4, ph: 2, double: false, kind: "neve" }
      ],
      // la neve che si stacca dall'alto
      boulders: [{ x0: -5.5, x1: 1.5, y0: 322, y1: 354, period: 1, offset: 0.4, seed: 7, kind: "slavina" }],
      walls: [], water: [], arrows: [], emperor: null,
      bare: [[160, 256], [368, 400]]
    });

    map.solids = solids;
    map.ridges = ridges;
    map.lanes = LANES;
    map.tilt = 0.17;                  // la pendenza (solo per gli occhi)
    map.hor = 40;
    map.about = "Giù di pancia: sterza, salta i crepacci e scegli la strada";
    map.slide = { speed: SPEED, side: 6.6, grip: 3.4, push: 4 };
    // su cosa sta scivolando: ghiaccio più veloce, neve fresca più lenta
    map.slide.at = (x, y) => {
      for (let i = 0; i < floors.length; i++) {
        const f = floors[i];
        if (y >= f.y0 && y < f.y1 && x >= f.a0 - 0.3 && x <= f.a1 + 0.3) return SURFACE[f.kind] || 1;
      }
      return 1;
    };

    const edges = (f, y) => {
      const k = Math.max(0, Math.min(1, (y - f.y0) / (f.y1 - f.y0)));
      return [f.a0 + (f.b0 - f.a0) * k, f.a1 + (f.b1 - f.a1) * k];
    };
    map.fence = function (x, y, z) {
      if (z < -0.3) return x;
      for (let i = 0; i < floors.length; i++) {
        const f = floors[i];
        if (!f.bank || y < f.y0 || y >= f.y1) continue;
        const [l, r] = edges(f, y);
        if (x > l - 0.8 && x < r + 0.8) return Math.max(l + 0.15, Math.min(r - 0.15, x));
      }
      return x;
    };

    // Abeti, rocce e pupazzi: ci si sbatte contro
    const hazard = map.hazard;
    map.hazard = function (r, t) {
      for (let i = 0; i < map.solids.length; i++) {
        const s = map.solids[i];
        const dy = r.y - s.y;
        if (dy > 1.2 || dy < -1.2 || r.z > s.h) continue;
        const dx = r.x - s.x;
        if (Math.hypot(dx, dy) < s.r + 0.3) return { vx: (dx < 0 ? -1 : 1) * 7, vy: 0, vz: 4, kind: s.kind };
      }
      return hazard(r, t);
    };
    // e non ci si passa attraverso: si scivola di lato. Le creste all'imbocco spingono nelle strade
    const collide = map.collide;
    map.collide = function (r, ox, oy, t) {
      collide(r, ox, oy, t);
      for (let i = 0; i < map.solids.length; i++) {
        const s = map.solids[i];
        const dy = r.y - s.y;
        const reach = s.r + 0.25;
        if (dy > reach || dy < -reach || r.z > s.h) continue;
        const wide = Math.sqrt(reach * reach - dy * dy);
        const dx = r.x - s.x;
        if (Math.abs(dx) < wide) r.x = s.x + (dx < 0 ? -wide : wide);
      }
      for (let i = 0; i < ridges.length; i++) {
        const q = ridges[i];
        const half = ridgeHalf(q, r.y);
        if (half && r.z < 2 && Math.abs(r.x - q.x) < half) {
          r.x = q.x + (r.x < q.x ? -half : half);
          r.vx = 0;
        }
      }
    };

    // I livelli: in FACILE e NORMALE si scende più piano e con qualche intoppo in meno
    const ease = map.ease;
    map.ease = function (k, less) {
      ease(k, less);
      map.slide.speed = SPEED * (less > 1 ? 0.84 : less === 1 ? 0.93 : 1);
      if (less) map.solids = solids.filter((s, i) => i % (less > 1 ? 3 : 5) !== 1);
      return map;
    };
    return map;
  }

  M.LIST.push({ id: "grappa", name: "IL GRAPPA", goal: "Giù dal Grappa di pancia: non ti puoi fermare.", make: grappa });

  // ----------------------------------------
  // 2. IL VESTITO
  // ----------------------------------------
  root.CORSA_GRAPPA_TEMA = function (K) {
    const { c, P, line, poly, A, W, H, TAU, INK, near } = K;
    const noise = (n) => {
      const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const oval = (p, rx, ry, color) => A.ellipse(c, p[0], p[1], rx * p[2], ry * p[2], color);

    // un abete carico di neve, piantato in p (punto sullo schermo)
    function pine(p, size) {
      const [x, y, s] = p;
      const u = s * size;
      if (x < -3 * u || x > W + 3 * u) return;
      c.fillStyle = "rgba(40, 70, 110, 0.22)";
      c.beginPath();
      c.ellipse(x + 0.3 * u, y, 1.2 * u, 0.3 * u, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#6b4a34";
      c.fillRect(x - 0.16 * u, y - 0.6 * u, 0.32 * u, 0.6 * u);
      [[1.15, 0.4, 1.3], [0.92, 1.15, 1.2], [0.68, 1.85, 1.15]].forEach(([half, base, tall], i) => {
        const tip = y - (base + tall) * u;
        const foot = y - base * u;
        poly([[x - half * u, foot], [x, tip], [x + half * u, foot]], i % 2 ? "#2f6b4a" : "#24573d");
        poly([[x - half * 0.48 * u, tip + tall * 0.48 * u], [x, tip], [x + half * 0.48 * u, tip + tall * 0.48 * u], [x + half * 0.16 * u, tip + tall * 0.4 * u], [x - half * 0.12 * u, tip + tall * 0.55 * u]], "#f4fbff");
      });
    }

    function rock(x, y, r) {
      if (y < near()) return;
      const p = P(x, y, 0);
      const u = p[2] * r / 0.6;
      c.fillStyle = "rgba(40, 70, 110, 0.25)";
      c.beginPath();
      c.ellipse(p[0] + 0.15 * u, p[1], 0.9 * u, 0.25 * u, 0, 0, TAU);
      c.fill();
      const pts = [[-0.8, 0], [-0.65, -0.7], [-0.2, -1.05], [0.35, -0.9], [0.75, -0.45], [0.8, 0]].map(([dx, dy]) => [p[0] + dx * u, p[1] + dy * u]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
      c.closePath();
      c.stroke();
      poly(pts, "#7d8796");
      poly([pts[1], pts[2], pts[3], pts[4], [p[0] + 0.3 * u, p[1] - 0.55 * u], [p[0] - 0.1 * u, p[1] - 0.75 * u], [p[0] - 0.4 * u, p[1] - 0.55 * u]], "#f4fbff");
    }

    function snowman(x, y) {
      if (y < near()) return;
      const p = P(x, y, 0);
      const u = p[2];
      const ball = (z, r) => {
        A.ellipse(c, p[0], p[1] - z * u, r * u + 1.2, r * u + 1.2, INK);
        A.ellipse(c, p[0], p[1] - z * u, r * u, r * u, "#ffffff");
        A.ellipse(c, p[0] + r * 0.3 * u, p[1] - (z - r * 0.25) * u, r * 0.55 * u, r * 0.55 * u, "rgba(160, 195, 225, 0.45)");
      };
      c.fillStyle = "rgba(40, 70, 110, 0.25)";
      c.beginPath();
      c.ellipse(p[0], p[1], 0.75 * u, 0.22 * u, 0, 0, TAU);
      c.fill();
      ball(0.5, 0.55);
      ball(1.28, 0.36);
      [-0.13, 0.13].forEach((dx) => A.ellipse(c, p[0] + dx * u, p[1] - 1.36 * u, 0.055 * u, 0.055 * u, INK));
      poly([[p[0], p[1] - 1.29 * u], [p[0] + 0.34 * u, p[1] - 1.22 * u], [p[0], p[1] - 1.17 * u]], "#ff8a2a");
      line([p[0] - 0.33 * u, p[1] - 0.95 * u], [p[0] + 0.33 * u, p[1] - 0.95 * u], "#c1121f", Math.max(1, 0.14 * u));
      c.fillStyle = INK;
      c.fillRect(p[0] - 0.34 * u, p[1] - 1.66 * u, 0.68 * u, 0.09 * u);
      c.fillRect(p[0] - 0.22 * u, p[1] - 1.98 * u, 0.44 * u, 0.34 * u);
    }

    // La mucca di malga che attraversa
    function cow(l, x, i) {
      if (l.y < near()) return;
      const dir = l.dir;
      const at = (dx, z) => P(x + dx * dir, l.y, z);
      const s = P(x, l.y, 0)[2];
      const step = Math.sin(K.t() * 8 + i * 2);
      oval(P(x, l.y, 0), 1.1, 0.25, "rgba(40, 70, 110, 0.25)");
      [[-0.75, 1], [-0.45, -1], [0.45, -1], [0.75, 1]].forEach(([dx, k]) => line(at(dx, 0.6), at(dx + step * 0.12 * k, 0), INK, Math.max(2, 0.2 * s)));
      oval(at(0, 0.9), 1.12, 0.6, INK);
      oval(at(0, 0.9), 1.04, 0.53, "#fbf6ee");
      oval(at(-0.4, 1.02), 0.34, 0.24, "#6b4434");
      oval(at(0.35, 0.72), 0.28, 0.2, "#6b4434");
      oval(at(1.15, 1.25), 0.42, 0.36, INK);
      oval(at(1.15, 1.25), 0.36, 0.3, "#fbf6ee");
      oval(at(1.32, 1.13), 0.2, 0.15, "#f2a3ac");
      oval(at(1.12, 1.37), 0.06, 0.07, INK);
      [0.92, 1.28].forEach((dx) => line(at(dx, 1.52), at(dx - 0.08, 1.8), "#e8d8a8", Math.max(1, 0.1 * s)));
      // il campanaccio
      oval(at(0.85, 0.82), 0.13, 0.16, "#e0a82e");
      line(at(-1, 1.1), at(-1.3, 0.6 + step * 0.1), "#6b4434", Math.max(1, 0.1 * s));
    }

    function snowball(lane, x) {
      if (lane.y < near()) return;
      const p = P(x, lane.y, 0.85);
      const r = 0.85 * p[2];
      oval(P(x, lane.y, 0), 0.9, 0.22, "rgba(40, 70, 110, 0.3)");
      A.ellipse(c, p[0], p[1], r + 1.5, r + 1.5, INK);
      A.ellipse(c, p[0], p[1], r, r, "#f4fbff");
      A.ellipse(c, p[0] + r * 0.22, p[1] + r * 0.25, r * 0.66, r * 0.66, "#d3e8f7");
      const turn = (x * 1.3) % TAU;
      for (let i = 0; i < 6; i++) {
        const a = turn + (i / 6) * TAU;
        A.ellipse(c, p[0] + Math.cos(a) * r * 0.55, p[1] + Math.sin(a) * r * 0.55, r * 0.1, r * 0.1, "#a9cde8");
      }
    }

    // Il cannone sparaneve: il getto gira come un braccio
    function cannon(a, add, angle) {
      add(a.cy, () => {
        if (a.cy < near()) return;
        const base = P(a.cx, a.cy, 0);
        const top = P(a.cx, a.cy, 0.9);
        line(base, top, "#4a5566", Math.max(3, 0.45 * base[2]));
        A.ellipse(c, top[0], top[1], 0.5 * top[2], 0.42 * top[2], INK);
        A.ellipse(c, top[0], top[1], 0.42 * top[2], 0.35 * top[2], "#ffb52e");
      });
      for (let i = 1; i <= 10; i++) {
        const d = (a.len * i) / 10;
        const x = a.cx + Math.cos(angle) * d;
        const y = a.cy + Math.sin(angle) * d;
        add(y - 0.01, () => {
          if (y < near()) return;
          const wob = Math.sin(K.clock() * 18 + i * 2) * 0.12;
          const p = P(x + wob, y, 0.55 + wob);
          const size = (0.16 + i * 0.022) * p[2];
          A.ellipse(c, p[0], p[1], size + 1, size + 1, "rgba(70, 130, 180, 0.75)");
          A.ellipse(c, p[0], p[1], size, size, "#ffffff");
        });
      }
    }

    // I cartelli all'imbocco: un paletto col nome della pista
    function sign(x, y, label, color) {
      if (y < near()) return;
      const s = P(x, y, 0)[2];
      line(P(x, y, 0), P(x, y, 2.4), INK, Math.max(2, 0.14 * s));
      const p = P(x, y, 2.4);
      const w = 2.1 * s;
      const h = 0.66 * s;
      c.fillStyle = INK;
      c.fillRect(p[0] - w / 2 - 1.5, p[1] - h - 1.5, w + 3, h + 3);
      c.fillStyle = color;
      c.fillRect(p[0] - w / 2, p[1] - h, w, h);
      A.text(c, label, p[0], p[1] - h * 0.25, Math.max(5, 0.48 * s), "#fdfcf8", "center", w - 4);
    }

    // Il rifugio in fondo alla pista
    function hut(x, y) {
      if (y < near()) return;
      const p = P(x, y, 0);
      const u = p[2];
      const at = (dx, z) => [p[0] + dx * u, p[1] - z * u];
      poly([at(-4, 0), at(4, 0), at(4, 2.8), at(-4, 2.8)], "#8a5a36");
      for (let z = 0.45; z < 2.8; z += 0.45) line(at(-4, z), at(4, z), "#6b431f", 1);
      poly([at(-4.9, 2.7), at(0, 5.3), at(4.9, 2.7)], INK);
      poly([at(-4.6, 2.85), at(0, 5.1), at(4.6, 2.85)], "#f4fbff");
      line(at(-4.6, 2.85), at(4.6, 2.85), "#c9dcec", Math.max(1, 0.18 * u));
      poly([at(-0.8, 0), at(0.8, 0), at(0.8, 1.9), at(-0.8, 1.9)], "#4a2f1c");
      [-2.7, 2.7].forEach((dx) => {
        poly([at(dx - 0.7, 0.9), at(dx + 0.7, 0.9), at(dx + 0.7, 2), at(dx - 0.7, 2)], "#ffd97a");
        line(at(dx, 0.9), at(dx, 2), "#6b431f", 1);
      });
      poly([at(-2, 2.1), at(2, 2.1), at(2, 2.8), at(-2, 2.8)], "#a81e32");
      A.text(c, "RIFUGIO", p[0], p[1] - 2.25 * u, Math.max(5, 0.55 * u), "#fdf3d3");
      // il camino che fuma
      poly([at(2, 4), at(2.7, 4), at(2.7, 5.2), at(2, 5.2)], "#7d8796");
      for (let i = 0; i < 4; i++) {
        const k = (K.clock() * 0.5 + i / 4) % 1;
        A.ellipse(c, p[0] + (2.35 + k * 1.2) * u, p[1] - (5.4 + k * 2) * u, (0.25 + k * 0.5) * u, (0.22 + k * 0.4) * u, `rgba(235, 240, 248, ${0.8 - k * 0.75})`);
      }
    }

    function backdrop() {
      const hor = K.hor();
      const cam = K.cam();
      const sky = c.createLinearGradient(0, -10, 0, hor + 40);
      sky.addColorStop(0, "#2f6fc4");
      sky.addColorStop(0.65, "#8cc4f0");
      sky.addColorStop(1, "#e8f4ff");
      c.fillStyle = sky;
      c.fillRect(-10, -10, W + 20, hor + 60);
      A.ellipse(c, 398 - cam.x, 20, 24, 24, "rgba(255, 245, 190, 0.45)");
      A.ellipse(c, 398 - cam.x, 20, 13, 13, "#fff3b0");
      // le montagne lontane, con la neve in cima
      const range = (base, amp, step, color, cap, shift, seed) => {
        for (let i = -2; i < W / step + 3; i++) {
          const x = i * step - ((cam.x * shift) % step) + (noise(i + seed) - 0.5) * step * 0.5;
          const top = base - amp * (0.45 + noise(i * 3 + seed) * 0.55);
          const half = step * (0.9 + noise(i + seed + 9) * 0.5);
          poly([[x - half, base + 4], [x, top], [x + half, base + 4]], color);
          const k = 0.36;
          poly([[x - half * k, top + (base - top) * k], [x, top], [x + half * k, top + (base - top) * k], [x + half * 0.1, top + (base - top) * 0.26], [x - half * 0.12, top + (base - top) * 0.4]], cap);
        }
      };
      range(hor + 6, 34, 96, "#8fa9cc", "#f4fbff", 1.2, 3);
      range(hor + 16, 24, 70, "#6f8db4", "#e3f1fc", 2.6, 17);
    }

    // Sotto la pista: la valle innevata, con i boschi e i paesi laggiù
    function below() {
      const hor = K.hor();
      const cam = K.cam();
      const g = c.createLinearGradient(0, hor + 14, 0, H);
      g.addColorStop(0, "#a9c4de");
      g.addColorStop(0.25, "#cfe0f0");
      g.addColorStop(1, "#8fadcc");
      c.fillStyle = g;
      c.fillRect(-10, hor + 14, W + 20, H - hor);
      // i paesini in fondo alla valle
      for (let i = 0; i < 16; i++) {
        const x = ((i * 67 - cam.x * 3) % (W + 80) + W + 80) % (W + 80) - 40;
        const y = hor + 18 + noise(i + 2) * 12;
        c.fillStyle = "#8a5a36";
        c.fillRect(x, y, 7, 4);
        c.fillStyle = "#b3433a";
        c.fillRect(x - 1, y - 2, 9, 2);
        if (i % 6 === 2) {
          c.fillStyle = "#e9e1cf";
          c.fillRect(x + 9, y - 9, 3, 13);
          poly([[x + 8, y - 9], [x + 10.5, y - 14], [x + 13, y - 9]], "#b3433a");
        }
      }
      // il fianco innevato della montagna, poco sotto la pista
      const map = K.map();
      const from = Math.max(near() - 1.5, -12);
      const far = from + 92;
      for (let i = Math.floor(far / 6); i >= Math.floor(from / 6); i--) {
        const y0 = Math.max(from, i * 6);
        const y1 = i * 6 + 6;
        const a = map.pathX(y0);
        const b = map.pathX(y1);
        poly([P(a - 21, y0, -3), P(b - 21, y1, -3), P(b + 21, y1, -3), P(a + 21, y0, -3)], i % 2 ? "#d5e6f5" : "#d0e2f2");
        [-21, 21].forEach((d) => line(P(a + d, y0, -3), P(b + d, y1, -3), "#8fadcc", 2));
      }
      // ombre e boschetti sui fianchi, che scorrono
      const first = Math.floor((cam.y + 8) / 7);
      for (let i = first + 14; i >= first; i--) {
        for (let k = -5; k <= 5; k++) {
          const x = cam.x + k * 9 + (noise(i * 11 + k) - 0.5) * 7 - (cam.x % 3);
          // dentro il fianco stanno sul fianco, fuori giù nella valle
          const p = P(x, i * 7, Math.abs(x - map.pathX(i * 7)) < 20 ? -3 : -8);
          if (Math.abs(x - map.pathX(i * 7)) < 14) {
            if (noise(i * 5 + k * 13) < 0.3) oval(p, 2.2, 0.45, "rgba(120, 160, 205, 0.2)");
            continue;
          }
          if (p[1] > H + 20 || p[0] < -40 || p[0] > W + 40) continue;
          if (noise(i * 5 + k * 13) < 0.5) oval(p, 2.6, 0.5, "rgba(90, 130, 180, 0.22)");
          else pine(p, 1.1);
        }
      }
    }

    function extra(add) {
      const map = K.map();
      const cam = K.cam();
      // gli abeti lungo la pista
      for (let i = Math.floor((cam.y + 2) / 6); i < (cam.y + 100) / 6; i++) {
        const y = i * 6 + noise(i) * 3;
        const mid = map.pathX(y);
        const fork = y > 164 && y < 252;
        [-1, 1].forEach((side) => {
          if (y > 364 && y < 400) return;
          const off = (fork ? (side < 0 ? 12 : 13.5) : 8.5) + noise(i * 7 + side) * 4;
          add(y, () => pine(P(mid + side * off, y, -3), 1.25 + noise(i + side * 3) * 0.6));
        });
      }
      // i crepacci: pareti di ghiaccio e buio
      [[78, 81, -11, -1], [94, 97.2, -11, -1], [104, 107, -11, -6], [210, 213, -7.7, -4.3], [228, 231, -7.7, -4.3], [340, 343, -6, 2]].forEach(([y0, y1, x0, x1]) => {
        add(y1 + 0.002, () => {
          const ya = Math.max(y0, near() - 1);
          if (ya >= y1) return;
          const q = (a, z, y) => P(a, y, z);
          poly([q(x0, -2.6, ya), q(x1, -2.6, ya), q(x1, -2.6, y1), q(x0, -2.6, y1)], "#123a5e");
          [[0, "#8fd0e8"], [-0.25, "#3f86ab"], [-0.6, "#1f5a82"], [-1.05, "#0b2440"]].forEach(([z, color]) => {
            poly([q(x0, z, y1), q(x1, z, y1), q(x1, -2.6, y1), q(x0, -2.6, y1)], color);
          });
          // i ghiaccioli sul bordo
          for (let i = 0, x = x0 + 0.25; x < x1 - 0.3; i++, x += 0.45) {
            poly([q(x, 0, y1), q(x + 0.3, 0, y1), q(x + 0.15, -0.25 - noise(y0 + i) * 0.4, y1)], "#e8fbff");
          }
          line(q(x0, 0, y1), q(x1, 0, y1), "#ffffff", 2);
          line(q(x0, 0, ya), q(x1, 0, ya), "#4a7aa5", 2);
        });
        // il paletto che avvisa
        [x0 + 0.2, x1 - 0.2].forEach((x) => add(y0 - 3, () => {
          if (y0 - 3 < near()) return;
          line(P(x, y0 - 3, 0), P(x, y0 - 3, 1.1), "#ff7a2a", Math.max(2, 0.14 * P(x, y0 - 3, 0)[2]));
        }));
      });
      map.solids.forEach((s) => add(s.y, () => {
        if (s.kind === "abete") {
          if (s.y >= near()) pine(P(s.x, s.y, 0), 0.9);
        } else if (s.kind === "roccia") rock(s.x, s.y, s.r);
        else snowman(s.x, s.y);
      }));
      // le creste di roccia tra le strade
      map.ridges.forEach((q) => {
        for (let y = q.y0 + 1; y < q.y1; y += 1.7) {
          const half = q.half * Math.min(1, (y - q.y0) / (q.full - q.y0));
          add(y, () => {
            if (half > 1.6) {
              rock(q.x - half * 0.5, y, 0.6);
              rock(q.x + half * 0.5, y + 0.5, 0.66);
            } else rock(q.x, y, Math.max(0.25, half * 0.55));
          });
        }
      });
      // i tre cartelli
      [["NERA", "#20242e"], ["ROSSA", "#c1121f"], ["AZZURRA", "#1f6fc4"]].forEach(([label, color], i) => {
        const [a, b] = map.lanes[i];
        add(183, () => sign((a + b) / 2, 183, label, color));
      });
      add(391, () => hut(-2, 391));
    }

    return {
      backdrop, below, extra,
      column: (x, y, i) => { if (y >= near()) pine(P(x, y, -3), 1.5 + (i % 3) * 0.2); },
      floors: {
        neve: ["#f2f8fe", "#e6f1fb", "#9fc4de", "#7aa6c6"],
        ghiaccio: ["#c3e8f8", "#b2def3", "#5aa4c8", "#3f86ab"],
        fresca: ["#ffffff", "#f6faff", "#b4cde0", "#94b2c8"]
      },
      // i segni sulla neve e i cumuli ai bordi
      detail(f, at, ya) {
        if (f.kind === "ghiaccio") {
          for (let i = 0; i < 3; i++) {
            const y = f.y0 + noise(f.y0 + i) * (f.y1 - f.y0);
            if (y < ya) continue;
            const m = at(y);
            const x = m.l + 0.4 + noise(f.y0 * 3 + i) * (m.r - m.l - 1.4);
            line(P(x, y, 0.01), P(x + 0.7, y + 1.1, 0.01), "#ffffff", 1.6);
          }
        } else {
          [0.33, 0.62].forEach((u, i) => {
            const p = at(ya);
            const q = at(f.y1);
            const bend = noise(f.y0 + i * 5) - 0.5;
            line(P(p.l + (p.r - p.l) * u + bend, ya, 0.01), P(q.l + (q.r - q.l) * u - bend, f.y1, 0.01), "rgba(130, 170, 210, 0.3)", 1.4);
          });
        }
        if (!f.bank) return;
        for (let y = Math.ceil(ya / 1.5) * 1.5; y < f.y1; y += 1.5) {
          const m = at(y);
          [m.l - 0.25, m.r + 0.25].forEach((x) => {
            const p = P(x, y, 0.1);
            A.ellipse(c, p[0], p[1] + 1, 0.55 * p[2], 0.4 * p[2], "#8fb4d6");
            A.ellipse(c, p[0], p[1] - 0.08 * p[2], 0.5 * p[2], 0.34 * p[2], "#ffffff");
          });
        }
      },
      arm: cannon,
      lion: cow,
      chariot: snowball,
      lanes: false,
      rock(x, y, z) {
        if (y < near()) return;
        const p = P(x, y, z);
        A.ellipse(c, p[0], p[1], 0.75 * p[2] + 1.5, 0.66 * p[2] + 1.5, "#4a7aa5");
        A.ellipse(c, p[0], p[1], 0.75 * p[2], 0.66 * p[2], "#ffffff");
        A.ellipse(c, p[0] + 0.2 * p[2], p[1] + 0.18 * p[2], 0.42 * p[2], 0.36 * p[2], "#cfe4f6");
      },
      blast(p) {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          A.ellipse(c, p[0] + Math.cos(a) * 0.9 * p[2], p[1] + Math.sin(a) * 0.45 * p[2], 0.42 * p[2], 0.3 * p[2], "#ffffff");
        }
      },
      haze: "232, 244, 255",
      splash: "#ffffff",
      fall: ["NEL CREPACCIO!", "#4cc9f0"]
    };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = { grappa };
})(typeof window !== "undefined" ? window : globalThis);
