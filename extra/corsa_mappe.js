// ==========================================
// EXTRA/CORSA_MAPPE.JS - Le piste di "Ai Leoni!" (corsa a ostacoli)
// Una mappa è solo un elenco di pavimenti e ostacoli. Tutto quello che si muove dipende
// SOLO dal tempo di gara: è identico per tutti (servirà per l'online) e il computer può
// "guardare avanti". Unità: metri. x = di lato (0 al centro), y = in avanti, z = in alto.
// Per una mappa nuova: un'altra funzione come colosseo() aggiunta in fondo a MAPPE.
// ==========================================
(function (root) {
  const FOOT = 0.22;                    // mezzo piede: si sta su anche col bordo

  const frac = (v) => v - Math.floor(v);

  // Lastre che crollano: 0 = ferma, "warn" trema, "down" è caduta
  function tileState(tile, t) {
    const u = frac(t / tile.period + tile.phase);
    if (u > 0.72) return { down: true, k: (u - 0.72) / 0.28, warn: false };
    return { down: false, k: 0, warn: u > 0.52 };
  }

  const raftX = (r, t) => r.x + Math.sin(t * r.om + r.ph) * r.amp;
  const raftV = (r, t) => Math.cos(t * r.om + r.ph) * r.amp * r.om;

  // I leoni entrano da un lato ed escono dall'altro, a giro
  function lionXs(lane, t) {
    const out = [];
    for (let k = 0; k < lane.n; k++) {
      const u = frac((lane.dir * lane.speed * t + lane.offset + (k * lane.span) / lane.n) / lane.span);
      out.push(u * lane.span - lane.span / 2);
    }
    return out;
  }

  // Martello a pendolo appeso a un telaio
  function hammerAt(h, t) {
    const a = Math.sin(t * h.om + h.ph) * h.swing;
    return { x: Math.sin(a) * h.len, z: h.top - Math.cos(a) * h.len, a, way: Math.cos(t * h.om + h.ph) >= 0 ? 1 : -1 };
  }

  // Botti che rotolano verso la partenza
  function logYs(lane, t) {
    const out = [];
    const span = lane.from - lane.to;
    const n = Math.ceil(span / lane.gap);
    const loop = n * lane.gap;
    for (let k = 0; k < n; k++) {
      const u = (t * lane.speed + lane.offset + k * lane.gap) % loop;
      if (u <= span) out.push(lane.from - u);
    }
    return out;
  }

  function build(def) {
    const map = { rafts: [], tiles: [], arms: [], lions: [], hammers: [], logs: [], walls: [], ...def };

    // Cosa c'è sotto i piedi in (x, y): null se è il vuoto
    map.support = function (x, y, t) {
      for (let i = 0; i < map.floors.length; i++) {
        const f = map.floors[i];
        if (x > f.x0 - FOOT && x < f.x1 + FOOT && y > f.y0 - FOOT && y < f.y1 + FOOT) return { vx: 0 };
      }
      for (let i = 0; i < map.rafts.length; i++) {
        const r = map.rafts[i];
        if (y > r.y0 - FOOT && y < r.y1 + FOOT && Math.abs(x - raftX(r, t)) < r.w / 2 + FOOT) return { vx: raftV(r, t) };
      }
      for (let i = 0; i < map.tiles.length; i++) {
        const q = map.tiles[i];
        if (x > q.x0 - FOOT && x < q.x1 + FOOT && y > q.y0 - FOOT && y < q.y1 + FOOT && !tileState(q, t).down) return { vx: 0 };
      }
      return null;
    };

    // Ostacolo che colpisce il corridore: restituisce la spinta che riceve
    map.hazard = function (r, t) {
      const { x, y, z } = r;
      for (let i = 0; i < map.arms.length; i++) {
        const a = map.arms[i];
        if (Math.abs(y - a.cy) > a.len + 0.5 || z > 0.62) continue;
        const ang = a.om * t + a.ph;
        const dx = x - a.cx;
        const dy = y - a.cy;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const along = dx * ux + dy * uy;
        const off = -dx * uy + dy * ux;
        const reach = a.double ? Math.abs(along) : along;
        if (reach > 0.25 && reach < a.len + 0.2 && Math.abs(off) < 0.46) {
          const s = Math.sign(a.om) * Math.sign(along || 1);
          return { vx: -uy * s * 7.5, vy: ux * s * 7.5, vz: 5.2, kind: "clava" };
        }
      }
      for (let i = 0; i < map.lions.length; i++) {
        const l = map.lions[i];
        if (Math.abs(y - l.y) > 0.62 || z > 0.9) continue;
        const xs = lionXs(l, t);
        for (let k = 0; k < xs.length; k++) {
          if (Math.abs(x - xs[k]) < 1.15) return { vx: l.dir * 8, vy: -2.5, vz: 5, kind: "leone" };
        }
      }
      for (let i = 0; i < map.hammers.length; i++) {
        const h = map.hammers[i];
        if (Math.abs(y - h.y) > 0.7) continue;
        const p = hammerAt(h, t);
        if (Math.abs(x - p.x) < 0.95 && z + 1.2 > p.z - 0.65 && z < p.z + 0.65) return { vx: p.way * 9, vy: -1, vz: 4.5, kind: "martello" };
      }
      for (let i = 0; i < map.logs.length; i++) {
        const lane = map.logs[i];
        if (y > lane.from + 1 || y < lane.to - 1 || z > 0.72 || Math.abs(x - lane.x) > lane.w / 2 + 0.2) continue;
        const ys = logYs(lane, t);
        for (let k = 0; k < ys.length; k++) {
          if (Math.abs(y - ys[k]) < 0.62) return { vx: (x - lane.x) * 1.5, vy: -7.5, vz: 5.2, kind: "botte" };
        }
      }
      return null;
    };

    // Recinti bassi: dove ci sono non si cade di lato
    map.clampX = function (y) {
      for (let i = 0; i < map.walls.length; i++) {
        const w = map.walls[i];
        if (y >= w.y0 && y <= w.y1) return w.half;
      }
      return 0;
    };

    // Dove conviene puntare (serve solo al computer)
    map.guide = function (r, t) {
      for (let i = 0; i < map.rafts.length; i++) {
        const q = map.rafts[i];
        if (q.y1 > r.y + 1.2 && q.y0 < r.y + 7) return { x: raftX(q, t + 0.55), w: 0.7 };
      }
      const s = map.guides.find((g) => r.y >= g.y0 && r.y < g.y1);
      return s ? { x: s.x, w: s.w } : { x: 0, w: 0.06 };
    };

    return map;
  }

  function colosseo() {
    const floors = [];
    // Pezzi lunghi spezzati in tratti da 4 m: si disegnano nell'ordine giusto
    const floor = (y0, y1, half) => {
      for (let y = y0; y < y1 - 0.01; y += 4) floors.push({ x0: -half, x1: half, y0: y, y1: Math.min(y1, y + 4) });
    };
    floor(-4, 46.8, 5);      // piazzale di partenza e clave
    floor(61.6, 65, 3);      // isolotto tra le zattere
    floor(74.8, 106, 5);     // leoni
    floor(128.6, 134.6, 5);  // ripiano dopo le lastre
    floor(134.6, 160, 2.1);  // ponte dei martelli
    floor(160, 200, 5);      // botti e arrivo

    const rafts = [
      { y0: 48.4, y1: 51.6, w: 3.6, x: 0, amp: 2.4, om: 1.0, ph: 0 },
      { y0: 53.0, y1: 56.2, w: 3.6, x: 0, amp: 2.6, om: 1.1, ph: 2.4 },
      { y0: 57.6, y1: 60.4, w: 3.6, x: 0, amp: 2.3, om: 1.25, ph: 4.4 },
      { y0: 66.4, y1: 69.4, w: 3.4, x: 0, amp: 2.8, om: 1.15, ph: 1.2 },
      { y0: 70.8, y1: 73.6, w: 3.4, x: 0, amp: 2.6, om: 1.3, ph: 3.9 }
    ];

    const tiles = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 4; col++) {
        const x0 = -4.8 + col * 2.4;
        const y0 = 106.2 + row * 2.8;
        // Fasi sparse: in ogni fila restano sempre almeno due lastre su quattro
        tiles.push({ x0: x0 + 0.06, x1: x0 + 2.34, y0: y0 + 0.05, y1: y0 + 2.75, phase: frac(col * 0.27 + row * 0.41), period: 4.6, row, col });
      }
    }

    const arms = [
      { cx: -2.1, cy: 19, len: 3.1, om: 1.9, ph: 0.3, double: false },
      { cx: 2.1, cy: 27.5, len: 3.1, om: -2.1, ph: 2.2, double: false },
      { cx: 0, cy: 37, len: 4.3, om: 1.35, ph: 1.1, double: true }
    ];

    const lions = [
      { y: 81, dir: 1, speed: 4.2, offset: 0, span: 22, n: 2 },
      { y: 86.6, dir: -1, speed: 5, offset: 5, span: 22, n: 2 },
      { y: 92.2, dir: 1, speed: 6, offset: 11, span: 22, n: 2 },
      { y: 98.4, dir: -1, speed: 4.6, offset: 2, span: 20, n: 2 }
    ];

    const hammers = [139.6, 145.4, 151.2, 156.8].map((y, i) => ({ y, top: 6.4, len: 5.7, swing: 0.72, om: 1.75 + (i % 2) * 0.25, ph: i * 1.7 }));

    const logs = [
      { x: -3.1, w: 3.2, from: 185, to: 163, speed: 5.2, gap: 12, offset: 0 },
      { x: 0.2, w: 3.0, from: 185, to: 163, speed: 6.2, gap: 14, offset: 5 },
      { x: 3.2, w: 3.0, from: 185, to: 163, speed: 4.6, gap: 10, offset: 9 }
    ];

    return build({
      id: "colosseo", name: "COLOSSEO", finish: 190, end: 198,
      checkpoints: [0, 43.5, 63, 77, 103, 131.5, 161.5],
      floors, rafts, tiles, arms, lions, hammers, logs,
      walls: [{ y0: -4, y1: 45, half: 4.75 }, { y0: 76, y1: 105, half: 4.75 }, { y0: 129.5, y1: 134, half: 4.75 }, { y0: 160.5, y1: 200, half: 4.75 }],
      guides: [{ y0: 104, y1: 129, x: 0, w: 0.15 }, { y0: 131, y1: 160, x: 0, w: 0.9 }],
      water: [{ y0: 46.8, y1: 74.8 }]
    });
  }

  root.CORSA_MAPPE = { LIST: [{ id: "colosseo", name: "COLOSSEO", make: colosseo }], tileState, raftX, lionXs, hammerAt, logYs };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CORSA_MAPPE;
})(typeof window !== "undefined" ? window : globalThis);
