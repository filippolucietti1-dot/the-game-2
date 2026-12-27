// ==========================================
// EXTRA/CORSA_MAPPE.JS - Le piste di "Ai Leoni!" (corsa a ostacoli)
// Una mappa è un elenco di pavimenti e ostacoli. Tutto quello che si muove dipende SOLO dal
// tempo di gara: è identico per tutti (servirà per l'online) e il computer può "guardare avanti".
// Unità: metri. x = di lato, y = in avanti, z = in alto.
// Per una mappa nuova: un'altra funzione come colosseo() aggiunta in fondo a LIST.
// ==========================================
(function (root) {
  const FOOT = 0.22;                    // mezzo piede: si sta su anche col bordo
  const BODY = 0.25;                    // quanto è largo un corridore contro le cose solide

  const frac = (v) => v - Math.floor(v);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Numero "a caso" ma sempre uguale per lo stesso n
  const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);

  // Lastre che crollano: ferme, poi tremano, poi cadono
  function tileState(tile, t) {
    const u = frac(t / tile.period + tile.phase);
    const fall = tile.fall || 0.72;
    if (u > fall) return { down: true, k: (u - fall) / (1 - fall), warn: false };
    return { down: false, k: 0, warn: u > fall - 0.2 };
  }

  const raftX = (r, t) => r.x + Math.sin(t * r.om + r.ph) * r.amp;
  const raftV = (r, t) => Math.cos(t * r.om + r.ph) * r.amp * r.om;

  // I leoni entrano da un lato ed escono dall'altro, a giro
  function lionXs(lane, t) {
    const out = [];
    for (let k = 0; k < lane.n; k++) {
      const u = frac((lane.dir * lane.speed * t + lane.offset + (k * lane.span) / lane.n) / lane.span);
      out.push(lane.x + u * lane.span - lane.span / 2);
    }
    return out;
  }

  // Martello a pendolo appeso a un telaio
  function hammerAt(h, t) {
    const a = Math.sin(t * h.om + h.ph) * h.swing;
    return { x: h.x + Math.sin(a) * h.len, z: h.top - Math.cos(a) * h.len, a, way: Math.cos(t * h.om + h.ph) >= 0 ? 1 : -1 };
  }

  // Botti che rotolano giù, verso chi sale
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

  // Ariete: quanto sporge dal muro (0 = dentro, 1 = tutto fuori). Trema un attimo prima
  function ramState(r, t) {
    const u = frac(t / r.period + r.phase);
    if (u < 0.5) return { ext: 0, warn: u > 0.32 };
    if (u < 0.6) return { ext: (u - 0.5) / 0.1, warn: false, hot: true };
    if (u < 0.8) return { ext: 1, warn: false, hot: true };
    return { ext: 1 - (u - 0.8) / 0.2, warn: false };
  }

  // Punte che escono dal pavimento
  function spikeState(s, t) {
    const u = frac(t / s.period + s.phase);
    return { up: u > 0.68, warn: u > 0.5 && u <= 0.68 };
  }

  // Massi della catapulta: il prossimo colpo di una zona, dove e tra quanto
  function boulderAt(z, t) {
    const k = Math.floor((t + z.offset) / z.period);
    const due = (k + 1) * z.period - z.offset;          // quando tocca terra
    const x = z.x0 + 1 + hash(k + z.seed) * (z.x1 - z.x0 - 2);
    const y = z.y0 + 1 + hash(k * 3 + z.seed + 7) * (z.y1 - z.y0 - 2);
    return { x, y, left: due - t };
  }

  // Appena caduto: il colpo precedente fa ancora male per un attimo
  function boulderHit(z, t) {
    const k = Math.floor((t + z.offset) / z.period);
    const since = t + z.offset - k * z.period;
    if (since > 0.22 || k < 1) return null;
    return boulderAt(z, k * z.period - z.offset - 0.001);
  }

  // Montacarichi dei sotterranei: vanno su e giù
  const liftZ = (l, t) => l.base + Math.sin(t * l.om + l.ph) * l.amp;

  // Bighe lanciate a tutta velocità, a giro
  function chariotXs(lane, t) {
    const out = [];
    for (let k = 0; k < lane.n; k++) {
      const u = frac((lane.speed * t + lane.offset + (k * (lane.x1 - lane.x0)) / lane.n) / (lane.x1 - lane.x0));
      out.push(lane.x0 + u * (lane.x1 - lane.x0));
    }
    return out;
  }

  // Coccodrilli che saltano da una parte all'altra: u va da 0 a 1 mentre è in aria
  function jumperAt(j, t) {
    const u = frac(t / j.period + j.phase) / 0.45;
    if (u > 1) return { up: false, warn: frac(t / j.period + j.phase) > 0.8 };
    const side = Math.floor(t / j.period + j.phase) % 2 ? -1 : 1;
    return { up: true, x: j.x + side * j.span * (u - 0.5), z: -2.5 + Math.sin(u * Math.PI) * 3.6, side, u };
  }

  // L'Imperatore: si può correre finché guarda altrove. Quando si gira, fermi tutti
  function emperorAt(e, t) {
    const k = Math.floor(t / e.period);
    const u = t / e.period - k;
    const turn = 0.36 + hash(k + 5) * 0.24;             // ogni volta si gira in un momento diverso
    if (u < turn) return { look: false, warn: false };
    if (u < turn + 0.13) return { look: false, warn: true };
    return { look: true, warn: false, since: (u - turn - 0.13) * e.period };
  }

  // Il Bottiglione di Vallà: stappa un tappo su una delle tre corsie (in difficile anche due) e ogni
  // tanto spara un'onda di schiuma larga quanto la strada. Tutto dipende solo dal tempo di gara.
  const FIZZ_LANES = [-3.1, 0, 3.1];
  function fizzShot(f, k) {
    if (k % f.every === f.every - 1) return { k, at: k * f.period, wave: true };
    const a = Math.floor(hash(k + 11) * 3);
    const lanes = [a];
    if (f.twin && hash(k * 5 + 3) < 0.35) lanes.push((a + 1 + Math.floor(hash(k + 17) * 2)) % 3);
    return { k, at: k * f.period, wave: false, lanes };
  }

  // Dov'è il colpo al tempo t (null se non è partito o è già finito). I tappi rimbalzano:
  // quando sono in alto ci si passa sotto
  function fizzAt(f, shot, t) {
    const age = t - shot.at;
    const y = f.from - age * (shot.wave ? f.waveSpeed : f.speed);
    if (age < 0 || y < f.to) return null;
    return { y, age, z: shot.wave ? 0 : 0.5 + Math.abs(Math.cos((age * Math.PI) / f.hop)) * f.high };
  }

  // I colpi in volo adesso
  function fizzShots(f, t) {
    const out = [];
    const life = (f.from - f.to) / Math.min(f.speed, f.waveSpeed);
    for (let k = Math.max(1, Math.ceil((t - life) / f.period)); k * f.period <= t; k++) {
      const shot = fizzShot(f, k);
      const pos = fizzAt(f, shot, t);
      if (pos) out.push({ ...shot, ...pos });
    }
    return out;
  }

  // Il prossimo colpo e quanto manca: serve per avvisare prima
  function fizzNext(f, t) {
    const k = Math.max(1, Math.floor(t / f.period) + 1);
    return { ...fizzShot(f, k), left: k * f.period - t };
  }

  function build(def) {
    const map = {
      rafts: [], tiles: [], arms: [], lions: [], hammers: [], logs: [], lifts: [], chariots: [], jumpers: [],
      rams: [], spikes: [], boulders: [], doors: [], walls: [], arrows: [], water: [], emperor: null, fizz: null, forks: [], ...def
    };

    // ---- la strada ideale: serve per sapere chi è avanti ----
    const segs = [];
    let total = 0;
    for (let i = 1; i < map.path.length; i++) {
      const [ax, ay] = map.path[i - 1];
      const [bx, by] = map.path[i];
      const len = Math.hypot(bx - ax, by - ay);
      segs.push({ ax, ay, dx: (bx - ax) / len, dy: (by - ay) / len, len, s: total });
      total += len;
    }
    map.total = total;

    map.progress = function (x, y) {
      // Nei bivi conta solo quanto sei avanti, non quale ramo hai preso
      if (map.forks.some((f) => y > f.y0 && y < f.y1)) x = map.pathX(y);
      let best = Infinity;
      let out = 0;
      for (let i = 0; i < segs.length; i++) {
        const g = segs[i];
        const along = clamp((x - g.ax) * g.dx + (y - g.ay) * g.dy, 0, g.len);
        const d = Math.hypot(x - g.ax - g.dx * along, y - g.ay - g.dy * along);
        if (d < best) {
          best = d;
          out = g.s + along;
        }
      }
      return out;
    };

    map.pointAt = function (s) {
      const g = segs.find((q) => s < q.s + q.len) || segs[segs.length - 1];
      const along = clamp(s - g.s, 0, g.len);
      return { x: g.ax + g.dx * along, y: g.ay + g.dy * along, s };
    };

    // x della strada alla quota y (per la telecamera che vola sulla pista)
    map.pathX = function (y) {
      for (let i = 0; i < segs.length; i++) {
        const g = segs[i];
        if (g.dy < 0.01) continue;
        const along = (y - g.ay) / g.dy;
        if (along >= 0 && along <= g.len) return g.ax + g.dx * along;
      }
      return y < 0 ? map.path[0][0] : map.path[map.path.length - 1][0];
    };

    // ---- cosa c'è sotto i piedi ----
    const onFloor = (f, x, y) => {
      if (y <= f.y0 - FOOT || y >= f.y1 + FOOT) return null;
      const k = clamp((y - f.y0) / (f.y1 - f.y0), 0, 1);
      const left = f.a0 + (f.b0 - f.a0) * k;
      const right = f.a1 + (f.b1 - f.a1) * k;
      if (x <= left - FOOT || x >= right + FOOT) return null;
      return { z: f.z0 + (f.z1 - f.z0) * k, k };
    };

    map.support = function (x, y, t) {
      let found = null;
      for (let i = 0; i < map.floors.length; i++) {
        const f = map.floors[i];
        const on = onFloor(f, x, y);
        if (!on || (found && on.z <= found.z)) continue;
        found = { z: on.z, vx: 0 };
      }
      if (found) return found;
      for (let i = 0; i < map.rafts.length; i++) {
        const r = map.rafts[i];
        if (y > r.y0 - FOOT && y < r.y1 + FOOT && Math.abs(x - raftX(r, t)) < r.w / 2 + FOOT) return { z: 0, vx: raftV(r, t) };
      }
      for (let i = 0; i < map.lifts.length; i++) {
        const l = map.lifts[i];
        if (x > l.x0 - FOOT && x < l.x1 + FOOT && y > l.y0 - FOOT && y < l.y1 + FOOT) return { z: liftZ(l, t), vx: 0 };
      }
      for (let i = 0; i < map.tiles.length; i++) {
        const q = map.tiles[i];
        // La botola con la belva resta solida: è il leone che ti butta via
        if (x > q.x0 - FOOT && x < q.x1 + FOOT && y > q.y0 - FOOT && y < q.y1 + FOOT && (q.beast || !tileState(q, t).down)) return { z: 0, vx: 0 };
      }
      return null;
    };

    // Quota del pavimento, anche quando si è in aria
    map.height = function (x, y) {
      let z = 0;
      for (let i = 0; i < map.floors.length; i++) {
        const on = onFloor(map.floors[i], x, y);
        if (on && on.z > z) z = on.z;
      }
      return z;
    };

    // ---- ostacolo che colpisce il corridore: restituisce la spinta che riceve ----
    map.hazard = function (r, t) {
      const { x, y, z } = r;
      for (let i = 0; i < map.arms.length; i++) {
        const a = map.arms[i];
        if (Math.abs(y - a.cy) > a.len + 0.5 || Math.abs(x - a.cx) > a.len + 0.5 || z > 0.68) continue;
        const ang = a.om * t + a.ph;
        const dx = x - a.cx;
        const dy = y - a.cy;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const along = dx * ux + dy * uy;
        const off = -dx * uy + dy * ux;
        const reach = a.double ? Math.abs(along) : along;
        if (reach > 0.25 && reach < a.len + 0.25 && Math.abs(off) < 0.5) {
          const s = Math.sign(a.om) * Math.sign(along || 1);
          return { vx: -uy * s * 9, vy: ux * s * 9, vz: 5.4, kind: a.kind || "clava" };
        }
      }
      for (let i = 0; i < map.lions.length; i++) {
        const l = map.lions[i];
        if (Math.abs(y - l.y) > 0.66 || z > 0.95) continue;
        const xs = lionXs(l, t);
        for (let k = 0; k < xs.length; k++) {
          // oltre i 6 m dalla corsia è nella tana: non si vede e non morde
          if (Math.abs(xs[k] - l.x) < 6 && Math.abs(x - xs[k]) < 1.2) return { vx: l.dir * 9, vy: -3, vz: 5.2, kind: l.kind || "leone" };
        }
      }
      for (let i = 0; i < map.hammers.length; i++) {
        const h = map.hammers[i];
        if (Math.abs(y - h.y) > 0.75) continue;
        const p = hammerAt(h, t);
        if (Math.abs(x - p.x) < 1 && z + 1.2 > p.z - 0.65 && z < p.z + 0.65) return { vx: p.way * 10, vy: -1.5, vz: 4.8, kind: h.kind || "martello" };
      }
      for (let i = 0; i < map.logs.length; i++) {
        const lane = map.logs[i];
        if (y > lane.from + 1 || y < lane.to - 1 || Math.abs(x - lane.x) > lane.w / 2 + 0.2) continue;
        const ys = logYs(lane, t);
        for (let k = 0; k < ys.length; k++) {
          if (Math.abs(y - ys[k]) < 0.65 && z - map.height(lane.x, ys[k]) < 0.75) return { vx: clamp((x - lane.x) * 2, -3, 3), vy: -6.5, vz: 4.5, kind: lane.kind || "botte" };
        }
      }
      for (let i = 0; i < map.rams.length; i++) {
        const a = map.rams[i];
        if (Math.abs(x - a.x) > a.w / 2 + 0.25 || y > a.wall + 0.3 || y < a.wall - a.reach - 1 || z > 1.4) continue;
        const s = ramState(a, t);
        if (s.hot && y > a.wall - a.reach * s.ext - 0.4) return { vx: 0, vy: -11, vz: 4.5, kind: a.kind || "ariete" };
      }
      for (let i = 0; i < map.spikes.length; i++) {
        const q = map.spikes[i];
        if (z > 0.55 || x < q.x0 - 0.1 || x > q.x1 + 0.1 || y < q.y0 - 0.1 || y > q.y1 + 0.1) continue;
        if (spikeState(q, t).up) return { vx: -r.vx * 0.4, vy: -r.vy * 0.5 - 2, vz: 7, kind: q.kind || "punte" };
      }
      const f = map.fizz;
      if (f && y > f.to - 1 && y < f.from + 1) {
        const shots = fizzShots(f, t);
        for (let i = 0; i < shots.length; i++) {
          const s = shots[i];
          if (s.wave) {
            if (Math.abs(y - s.y) < 0.5 && z < 0.6) return { vx: 0, vy: -8, vz: 5, kind: "schiuma" };
            continue;
          }
          if (Math.abs(y - s.y) > 0.65 || z + 1.2 < s.z - 0.5 || z > s.z + 0.5) continue;
          for (let k = 0; k < s.lanes.length; k++) {
            const off = x - (f.x + FIZZ_LANES[s.lanes[k]]);
            if (Math.abs(off) < 1.1) return { vx: clamp(off * 4, -4, 4), vy: -7, vz: 4.5, kind: "tappo" };
          }
        }
      }
      for (let i = 0; i < map.boulders.length; i++) {
        const q = map.boulders[i];
        if (y < q.y0 - 2 || y > q.y1 + 2 || z > 1.6) continue;
        const b = boulderHit(q, t);
        if (b && Math.hypot(x - b.x, y - b.y) < (q.r || 1.35)) {
          const d = Math.hypot(x - b.x, y - b.y) || 1;
          return { vx: ((x - b.x) / d) * 7, vy: ((y - b.y) / d) * 7, vz: 6, kind: q.kind || "masso" };
        }
      }
      for (let i = 0; i < map.tiles.length; i++) {
        const q = map.tiles[i];
        if (!q.beast || z > 1.1 || x < q.x0 || x > q.x1 || y < q.y0 || y > q.y1) continue;
        const s = tileState(q, t);
        if (s.down && s.k < 0.6) return { vx: x < (q.x0 + q.x1) / 2 ? -6 : 6, vy: -5, vz: 6.5, kind: q.kind || "leone" };
      }
      for (let i = 0; i < map.chariots.length; i++) {
        const l = map.chariots[i];
        if (Math.abs(y - l.y) > (l.wide || 0.82) || z > (l.tall || 1.1)) continue;
        const xs = chariotXs(l, t);
        for (let k = 0; k < xs.length; k++) {
          // la biga (senza "kind") è più lunga: il cavallo sta davanti
          const mid = l.kind ? xs[k] : xs[k] + Math.sign(l.speed) * 0.4;
          if (Math.abs(x - mid) < (l.len || (l.kind ? 1.3 : 1.7))) return { vx: Math.sign(l.speed) * 9, vy: (y - l.y) * 4, vz: 6, kind: l.kind || "biga" };
        }
      }
      for (let i = 0; i < map.jumpers.length; i++) {
        const j = map.jumpers[i];
        if (Math.abs(y - j.y) > 0.85) continue;
        const p = jumperAt(j, t);
        if (p.up && Math.abs(x - p.x) < 1.2 && z + 1.2 > p.z - 0.4 && z < p.z + 0.6) return { vx: p.side * 8, vy: -3, vz: 4.5, kind: j.kind || "coccodrillo" };
      }
      return null;
    };

    // Chi si muove mentre l'Imperatore guarda si prende una freccia. Sta a parte dagli altri
    // ostacoli: lo scudo dopo una botta qui non protegge
    map.caught = function (r, t) {
      const e = map.emperor;
      if (!e || r.y <= e.y0 || r.y >= e.y1) return null;
      const g = emperorAt(e, t);
      if (g.look && g.since > (map.grace || 0.18) && (Math.hypot(r.vx, r.vy) > 1.2 || r.z > 0.15)) return { vx: 0, vy: -10, vz: 4.5, kind: "freccia" };
      return null;
    };

    // Le cose dure: muri degli arieti, pali delle clave, fianchi di rampe e montacarichi.
    // ox, oy = dove stava il corridore un attimo prima: serve a capire da che lato ci sbatte
    const ramWalls = () => map.rams.map((a) => ({ x0: a.x - 1.4 - BODY, x1: a.x + 1.4 + BODY, y0: a.wall - 0.6 - BODY, y1: a.wall + 0.2 + BODY, top: 2.2 }));
    let walls = ramWalls();
    const raised = map.floors.filter((f) => f.kind === "ramp" || f.z0 > 1 || f.z1 > 1);
    map.collide = function (r, ox, oy, t) {
      for (let i = 0; i < walls.length; i++) {
        const b = walls[i];
        if (r.z > b.top || r.x <= b.x0 || r.x >= b.x1 || r.y <= b.y0 || r.y >= b.y1) continue;
        if (oy > b.y0 && (ox <= b.x0 || ox >= b.x1)) {
          r.x = ox <= b.x0 ? b.x0 : b.x1;
          r.vx = 0;
        } else {
          r.y = oy >= b.y1 ? b.y1 : b.y0;
          r.vy = 0;
        }
      }
      for (let i = 0; i < map.arms.length; i++) {
        const a = map.arms[i];
        const dx = r.x - a.cx;
        const dy = r.y - a.cy;
        const d = Math.hypot(dx, dy);
        if (d >= 0.55 || r.z > 1) continue;
        // chi ci va dritto contro scivola di lato
        const nx = d > 0.02 ? dx / d : 1;
        const ny = d > 0.02 ? dy / d : 0;
        r.x = a.cx + nx * 0.55 + (Math.abs(nx) < 0.25 ? (nx < 0 ? -0.04 : 0.04) : 0);
        r.y = a.cy + ny * 0.55;
      }
      // Chi arriva troppo basso su una rampa o un ripiano ci sbatte contro, non lo attraversa
      const hard = (top, x0, x1, y0, y1) => r.z < top - 0.7 && r.z > top - 2.6 && r.x > x0 && r.x < x1 && r.y > y0 && r.y < y1 &&
        !(ox > x0 && ox < x1 && oy > y0 && oy < y1);
      let stop = false;
      for (let i = 0; i < raised.length && !stop; i++) {
        const f = raised[i];
        if (r.y <= f.y0 || r.y >= f.y1) continue;
        const k = (r.y - f.y0) / (f.y1 - f.y0);
        stop = hard(f.z0 + (f.z1 - f.z0) * k, f.a0 + (f.b0 - f.a0) * k, f.a1 + (f.b1 - f.a1) * k, f.y0, f.y1);
      }
      for (let i = 0; i < map.lifts.length && !stop; i++) {
        const l = map.lifts[i];
        stop = hard(liftZ(l, t), l.x0, l.x1, l.y0, l.y1);
      }
      if (stop) {
        r.x = ox;
        r.y = oy;
        r.vx = 0;
        r.vy = 0;
      }
    };

    // Recinti bassi: dove ci sono non si cade di lato
    map.fence = function (x, y, z) {
      for (let i = 0; i < map.walls.length; i++) {
        const w = map.walls[i];
        if (y >= w.y0 && y <= w.y1 && z > -0.3 && x > w.x0 - 1 && x < w.x1 + 1) return clamp(x, w.x0, w.x1);
      }
      return x;
    };

    // ---- dove punta il computer ----
    map.target = function (r, t, mind) {
      // Bivio: ognuno ha scelto la sua strada
      for (let i = 0; i < map.forks.length; i++) {
        const f = map.forks[i];
        if (r.y < f.y0 || r.y > f.y1) continue;
        const way = f.ways[mind.branch % f.ways.length];
        const p = way.find((q) => q[1] > r.y + 1.6) || way[way.length - 1];
        return { x: p[0], y: p[1] };
      }
      // Porte: ne prova una, e se è di pietra si ricorda e cambia
      for (let i = 0; i < map.doors.length; i++) {
        const row = map.doors[i];
        if (r.y < row.y - 6 || r.y > row.y + 0.4) continue;
        let pick = mind.door[i];
        const open = row.list.findIndex((d) => d.broken);
        if (open >= 0) pick = open;
        else if (pick === undefined || mind.tried[`${i}_${pick}`]) {
          const left = row.list.map((d, k) => k).filter((k) => !mind.tried[`${i}_${k}`]);
          pick = left[Math.floor(Math.random() * left.length)] || 0;
        }
        mind.door[i] = pick;
        const d = row.list[pick];
        return { x: (d.x0 + d.x1) / 2, y: row.y + 1.5 };
      }
      const s = map.progress(r.x, r.y);
      // Montacarichi: mira al prossimo ripiano
      if (map.lifts.length && r.y > map.liftZone[0] && r.y < map.liftZone[1]) {
        const next = map.stairs.find((q) => q.y1 > r.y + 1.6);
        if (next) return { x: (next.x0 + next.x1) / 2, y: next.y0 + 2.2 };
      }
      // Zattere: mira a quella che ha davanti
      for (let i = 0; i < map.rafts.length; i++) {
        const q = map.rafts[i];
        if (q.y1 > r.y + 1.2 && q.y0 < r.y + 6.5) return { x: raftX(q, t + 0.5), y: q.y1 };
      }
      // Non taglia le curve: prima arriva all'angolo
      let ahead = s + 7;
      const turn = map.corners.find((c) => c > s + 1.2);
      if (turn !== undefined) ahead = Math.min(ahead, turn + 1);
      const p = map.pointAt(ahead);
      return { x: p.x, y: p.y };
    };

    // Livelli più facili (FACILE e NORMALE), per chi gioca con le mani e non con i calcoli:
    // tutto più lento (k), meno ostacoli (less 1 o 2), botte più leggere, un attimo per saltare
    // anche dal bordo, pedane più larghe. Il primo tratto è ancora più tranquillo.
    // Va chiamata subito dopo make(), prima di correre.
    map.ease = function (k, less) {
      if (!less) return map;
      map.soft = less > 1 ? 0.4 : 0.55;     // quanto ti sposta una botta
      map.coyote = less > 1 ? 0.18 : 0.13;  // secondi in cui puoi ancora saltare dopo il bordo
      map.grace = less > 1 ? 0.6 : 0.42;    // quanto è lento l'Imperatore a punirti
      const warm = map.checkpoints[1].y;
      const at = (y) => (y < warm ? k * 0.8 : k);
      const thin = (list, keep) => list.filter((q, i) => keep.includes(i));
      // Un muro d'arieti o un ponte di martelli ne hanno uno o due in meno
      if (map.rams.length > 2) map.rams = thin(map.rams, less > 1 ? [0, 2] : [0, 2, 3]);
      if (map.hammers.length > 2) map.hammers = thin(map.hammers, less > 1 ? [0, 2] : [0, 1, 3]);
      walls = ramWalls();
      map.arms.forEach((a) => {
        a.om *= at(a.cy);
        a.double = false;
      });
      map.lions.forEach((l) => {
        l.speed *= at(l.y);
        if (l.n > 1) l.n--;
      });
      map.chariots.forEach((l) => {
        l.speed *= at(l.y);
        if (l.n > 1) l.n--;
      });
      map.hammers.forEach((h) => { h.om *= at(h.y); });
      map.logs.forEach((l) => {
        l.speed *= at(l.to);
        l.gap *= 1 + less * 0.6;
      });
      map.jumpers.forEach((j) => { j.period /= at(j.y) / less; });
      map.rams.forEach((a) => {
        a.period /= at(a.wall);
        a.reach *= 1 - less * 0.17;     // sporge meno: in fondo resta un corridoio
      });
      map.spikes.forEach((q) => { q.period *= (1 + less * 0.4) / at(q.y0); });
      map.boulders.forEach((q) => { q.period *= (1 + less) / at(q.y0); });
      map.tiles.forEach((q) => {
        q.period /= at(q.y0);
        q.fall = 1 - (1 - (q.fall || 0.72)) * (less > 1 ? 0.45 : 0.65);   // restano su di più
      });
      // Pedane più larghe e più vicine; quelle che si muovono si muovono meno
      const pad = less * 0.35;
      map.rafts.forEach((r) => {
        r.om *= at(r.y0);
        r.amp *= k;
        r.w += pad * 2;
        r.y0 -= pad * 0.6;
        r.y1 += pad * 0.6;
      });
      map.lifts.forEach((l) => {
        l.om *= at(l.y0);
        l.amp *= k;
        l.x0 -= pad;
        l.x1 += pad;
        l.y0 -= pad * 0.6;
        l.y1 += pad * 0.6;
      });
      map.floors.forEach((f) => {
        if (f.kind === "ramp" || f.a1 - f.a0 > 5.5) return;
        f.a0 -= pad;
        f.a1 += pad;
        f.b0 -= pad;
        f.b1 += pad;
        if (f.a0 === f.b0) {             // le pedane dritte si allungano un po' anche davanti e dietro
          f.y0 -= pad * 0.5;
          f.y1 += pad * 0.5;
        }
      });
      if (map.emperor) map.emperor.period /= k;
      if (map.fizz) {
        const f = map.fizz;
        f.period *= (1 + less * 0.25) / k;
        f.speed *= k;
        f.waveSpeed *= k;
        f.twin = false;
      }
      return map;
    };

    map.corners = segs.slice(1).filter((g, i) => Math.abs(g.dx - segs[i].dx) > 0.5).map((g) => g.s);
    return map;
  }

  // Pezzi con cui si montano le piste
  function kit() {
    const floors = [];
    const mix = (a, b, k) => a + (b - a) * k;
    // Un pezzo di pavimento, anche storto (a0-a1 vicino, b0-b1 in fondo) e in salita.
    // Quelli lunghi sono spezzati in tratti di 3 m: si disegnano nell'ordine giusto
    const quad = (y0, y1, a0, a1, b0, b1, kind, extra = {}) => {
      const n = Math.max(1, Math.ceil((y1 - y0) / 3.01));
      const z0 = extra.z0 || 0;
      const z1 = extra.z1 === undefined ? z0 : extra.z1;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const j = (i + 1) / n;
        floors.push({
          kind,
          y0: mix(y0, y1, k), y1: mix(y0, y1, j),
          a0: mix(a0, b0, k), a1: mix(a1, b1, k), b0: mix(a0, b0, j), b1: mix(a1, b1, j),
          z0: mix(z0, z1, k), z1: mix(z0, z1, j)
        });
      }
    };
    const floor = (x0, x1, y0, y1, kind = "sand", extra) => quad(y0, y1, x0, x1, x0, x1, kind, extra);

    // Ripiano che va su e giù, centrato in x
    const lift = (x, y0, base, ph, extra = {}) => ({ x0: x - 1.8, x1: x + 1.8, y0, y1: y0 + 3.2, base, amp: 1, om: 2, ph, ...extra });

    // Quattro porte affiancate da x0; "finte" dice quante si sfondano
    const doorRow = (y, x0, fakes) => ({
      y,
      list: [0, 1, 2, 3].map((k) => ({ x0: x0 + k * 2.5, x1: x0 + (k + 1) * 2.5, fake: k < fakes, broken: false }))
    });
    // Ogni gara le porte buone cambiano posto
    const shuffleDoors = (rows) => {
      rows.forEach((row) => {
        const flags = row.list.map((d) => d.fake);
        for (let i = flags.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [flags[i], flags[j]] = [flags[j], flags[i]];
        }
        row.list.forEach((d, i) => { d.fake = flags[i]; });
      });
      return rows;
    };

    // Griglia di lastre che crollano (o di botole, con trap e beast)
    const grid = (x0, y0, cols, rows, w, h, opts = {}) => {
      const out = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = x0 + col * w;
          const y = y0 + row * h;
          out.push({
            x0: x + 0.07, x1: x + w - 0.07, y0: y + 0.07, y1: y + h - 0.07,
            phase: frac(col * (opts.a || 0.27) + row * (opts.b || 0.41)), period: opts.period || 3, fall: opts.fall || 0.68,
            row, col, trap: Boolean(opts.trap), beast: Boolean(opts.beasts) && (col + row * 2) % 3 === 0, kind: opts.kind
          });
        }
      }
      return out;
    };

    return { floors, quad, floor, lift, doorRow, shuffleDoors, grid };
  }

  function colosseo() {
    const { floors, quad, floor, lift, doorRow, shuffleDoors } = kit();

    // 1. Piazzale, clave e massi
    floor(-5, 5, -4, 6, "stone");
    floor(-5, 5, 6, 34);
    // 2. Corridoio degli arieti (si va a destra)
    floor(-5, 15.5, 34, 40, "stone");
    // 3. Le botole dei sotterranei: qualcuna si spalanca, da qualcuna salta su un leone
    floor(8.5, 15.5, 61.5, 65, "stone");
    // 4. Zattere
    floor(10, 14, 75, 77.8);
    floor(8.5, 15.5, 87.4, 90, "stone");
    // 5. La via delle bighe (si torna a sinistra), con due buchi da saltare
    floor(3.3, 15.5, 90, 96);
    floor(-2.8, 2.3, 90, 96);
    floor(-13, -4, 90, 96);
    // 6. I leoni
    floor(-13, -3, 96, 120);
    // 7. Bivio: a sinistra lungo e a salti, a destra corto e pieno di punte
    floor(-14, -2.6, 120, 124, "stone");
    floor(-12, -9.4, 125.8, 130, "wood");
    floor(-14.4, -11.2, 131.8, 135.8, "wood");
    floor(-11.8, -9.2, 137.6, 141.6, "wood");
    floor(-13.8, -11.2, 143.4, 146.8, "wood");
    floor(-6, -3.4, 124, 148.4, "stone");
    floor(-14, -2.6, 148.4, 154, "stone");
    // 8. Le porte
    floor(-13, -3, 154, 168);
    // 9. La salita delle botti
    floor(-12, -4, 168, 182, "ramp", { z0: 0, z1: 5 });
    // 10. I montacarichi: si scende saltando da uno all'altro
    floor(-11, -5, 182, 185, "stone", { z0: 5 });
    floor(-3.6, 0.6, 204.2, 206.6, "stone", { z0: 2.8 });
    floor(0.5, 8, 220, 226, "stone");
    // 11. Il ponte dei martelli, a serpente
    quad(226, 233, 2.3, 5.7, -3.7, -0.3, "wood");
    quad(233, 240, -3.7, -0.3, -0.7, 2.7, "wood");
    quad(240, 247, -0.7, 2.7, -1.8, 1.8, "wood");
    floor(-4.8, 4.8, 247, 250, "stone");
    // 13. Il giudizio dell'Imperatore e l'arrivo
    floor(-5, 5, 262, 292);

    const rafts = [
      { y0: 66.4, y1: 69.2, w: 3.3, x: 12, amp: 2.6, om: 1.45, ph: 0 },
      { y0: 70.8, y1: 73.6, w: 3.3, x: 12, amp: 2.7, om: 1.6, ph: 2.6 },
      { y0: 79.2, y1: 82, w: 3.2, x: 12, amp: 2.8, om: 1.65, ph: 4.2 },
      { y0: 83.6, y1: 86.2, w: 3.2, x: 12, amp: 2.6, om: 1.8, ph: 1.1 }
    ];

    const tiles = [];
    // Botole (3 per fila): una su tre nasconde una belva
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 3; col++) {
        const x0 = 8.5 + col * (7 / 3);
        const y0 = 40 + row * (21.5 / 7);
        tiles.push({
          x0: x0 + 0.06, x1: x0 + 7 / 3 - 0.06, y0: y0 + 0.06, y1: y0 + 21.5 / 7 - 0.06,
          phase: frac(col * 0.37 + row * 0.29), period: 3.1, fall: 0.77, row, col, trap: true, beast: (col + row * 2) % 4 === 0
        });
      }
    }
    // 12. Le lastre che crollano, prima del giudizio
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x0 = -4.8 + col * 2.4;
        const y0 = 250 + row * 3;
        tiles.push({ x0: x0 + 0.08, x1: x0 + 2.32, y0: y0 + 0.08, y1: y0 + 2.92, phase: frac(col * 0.27 + row * 0.41), period: 2.9, fall: 0.62, row, col });
      }
    }

    const arms = [
      { cx: -2.3, cy: 11.5, len: 3.6, om: 2.6, ph: 0.3, double: false },
      { cx: 2.3, cy: 18, len: 3.8, om: -2.9, ph: 2.2, double: false },
      { cx: 0, cy: 25.5, len: 4.7, om: 2.1, ph: 1.1, double: true }
    ];

    const rams = [
      { x: -2, wall: 40.6, reach: 5.4, w: 1.8, period: 2.2, phase: 0.6 },
      { x: 1.1, wall: 40.6, reach: 5.4, w: 1.8, period: 2.2, phase: 0.05 },
      { x: 4.2, wall: 40.6, reach: 5.4, w: 1.8, period: 2, phase: 0.45 },
      { x: 7.1, wall: 40.6, reach: 5.4, w: 1.8, period: 1.9, phase: 0.8 }
    ];

    const jumpers = [
      { x: 12, y: 76.4, span: 9, period: 1.9, phase: 0 },
      { x: 12, y: 88.6, span: 10, period: 2.1, phase: 0.5 }
    ];

    // In mezzo passa una biga sola; "wide" stretto lascia un filo di spazio tra una corsia e l'altra
    const chariots = [
      { y: 91, speed: 6.2, n: 2, offset: 0, x0: -22, x1: 22, wide: 0.7 },
      { y: 93, speed: 7.4, n: 1, offset: 11, x0: -22, x1: 22, wide: 0.7 },
      { y: 95, speed: 5.6, n: 2, offset: 5, x0: -22, x1: 22, wide: 0.7 }
    ];

    const lions = [
      { x: -8, y: 99.6, dir: 1, speed: 5.6, offset: 0, span: 20, n: 2 },
      { x: -8, y: 103.8, dir: -1, speed: 7, offset: 5, span: 21, n: 2 },
      { x: -8, y: 108, dir: 1, speed: 8.4, offset: 11, span: 22, n: 3 },
      { x: -8, y: 112.2, dir: -1, speed: 6, offset: 2, span: 16, n: 2 },
      { x: -8, y: 116.4, dir: 1, speed: 7.6, offset: 8, span: 19, n: 2 }
    ];

    const spikes = [127.5, 132.8, 138.1, 143.4].map((y, i) => ({ x0: -6, x1: -3.4, y0: y, y1: y + 2.1, period: 1.9, phase: i * 0.31 }));

    const logs = [
      { x: -10.7, w: 2.2, from: 183, to: 168.8, speed: 6, gap: 12, offset: 0 },
      { x: -8, w: 2.2, from: 183, to: 168.8, speed: 7.4, gap: 15, offset: 6 },
      { x: -5.3, w: 2.2, from: 183, to: 168.8, speed: 5.2, gap: 11, offset: 3 }
    ];

    const lifts = [lift(-7.2, 187.4, 4.6, 0), lift(-5.2, 193, 4, 2.1), lift(-3.2, 198.6, 3.5, 4.2), lift(0.5, 208.8, 2, 1), lift(2.6, 214.4, 1.2, 3.3)];

    const hammers = [
      { x: 2.2, y: 228.8 }, { x: -0.8, y: 233 }, { x: -0.5, y: 238 }, { x: 0.6, y: 243.5 }
    ].map((h, i) => ({ ...h, top: 6.4, len: 5.7, swing: 0.76, om: 2.2 + (i % 2) * 0.4, ph: i * 1.7 }));

    // Massi a sorpresa della catapulta: l'ombra compare poco prima
    const boulders = [
      { x0: -5, x1: 5, y0: 7, y1: 32, period: 0.95, offset: 0.4, seed: 3 },
      { x0: -13, x1: -3, y0: 97, y1: 119, period: 1.3, offset: 1.1, seed: 11 },
      { x0: -13.8, x1: -9.4, y0: 126, y1: 147, period: 1.6, offset: 0.7, seed: 17 },
      { x0: 0.5, x1: 8, y0: 220, y1: 225.5, period: 1.2, offset: 0.2, seed: 23 }
    ];

    // Tre file di porte: quasi tutte sono solo dipinte, sotto c'è il muro
    const doors = shuffleDoors([doorRow(156.5, -13, 2), doorRow(161, -13, 1), doorRow(165.5, -13, 1)]);
    lifts.forEach((l) => { l.amp = 1; l.om = 2; });

    return build({
      id: "colosseo", name: "COLOSSEO", finish: 284, end: 290,
      path: [[0, -4], [0, 37], [12, 37], [12, 93], [-8, 93], [-8, 182], [-1.5, 205], [4, 220], [4, 226], [0, 240], [0, 292]],
      forks: [{
        y0: 120, y1: 149,
        ways: [
          [[-10.7, 123.5], [-10.7, 128.5], [-12.8, 134], [-10.5, 139.8], [-12.5, 145.4], [-9, 151]],
          [[-4.7, 124], [-4.7, 149], [-7, 153]]
        ]
      }],
      // bandierine: si riparte da qui
      checkpoints: [
        { x: 0, y: 0, z: 0 }, { x: 0, y: 31.5, z: 0 }, { x: 12, y: 38, z: 0 }, { x: 12, y: 63.3, z: 0 },
        { x: 12, y: 89, z: 0 }, { x: -8.5, y: 93, z: 0 }, { x: -8, y: 122, z: 0 }, { x: -8, y: 151, z: 0 },
        { x: -8, y: 167.2, z: 0 }, { x: -8, y: 183, z: 5 }, { x: -1.5, y: 205.2, z: 2.8 }, { x: 4.2, y: 221.6, z: 0 },
        { x: 0, y: 248, z: 0 }, { x: 0, y: 263, z: 0 }
      ],
      floors, rafts, tiles, arms, rams, jumpers, chariots, lions, spikes, logs, lifts, hammers, boulders, doors,
      liftZone: [183, 219.5],
      // tratti senza colonne, e dove disegnare i solchi delle ruote
      bare: [[28, 46], [82, 102]],
      ruts: [[-13, -4], [-2.2, 2], [3.8, 9]],
      stairs: [...lifts, { x0: -3.6, x1: 0.6, y0: 204.2, y1: 206.6 }, { x0: 2, x1: 6, y0: 220, y1: 224 }].sort((a, b) => a.y0 - b.y0),
      emperor: { x: 0, y0: 265, y1: 283, period: 4.4 },
      walls: [
        { y0: -4, y1: 29, x0: -4.75, x1: 4.75 },
        { y0: 96.5, y1: 119.5, x0: -12.75, x1: -3.25 },
        { y0: 154.5, y1: 167.5, x0: -12.75, x1: -3.25 },
        { y0: 262.5, y1: 292, x0: -4.75, x1: 4.75 }
      ],
      // frecce dipinte per terra: x, y, direzione
      arrows: [
        { x: -0.6, y: 36.5, dx: 1, dy: 0 }, { x: 11.6, y: 38, dx: 0, dy: 1 }, { x: 11.4, y: 93, dx: -1, dy: 0 },
        { x: -9, y: 92.5, dx: 0, dy: 1 }, { x: -10.7, y: 122, dx: 0, dy: 1 }, { x: -4.7, y: 122, dx: 0, dy: 1 }
      ],
      water: [{ y0: 63, y1: 90, x: 12 }, { y0: 124, y1: 148, x: -9 }, { y0: 186, y1: 217, x: -3 }, { y0: 250, y1: 262, x: 0 }]
    });
  }

  root.CORSA_MAPPE = {
    LIST: [{ id: "colosseo", name: "COLOSSEO", make: colosseo }],
    kit, build, frac,
    tileState, raftX, lionXs, hammerAt, logYs, ramState, spikeState, boulderAt, boulderHit, liftZ, chariotXs, jumperAt, emperorAt, fizzShots, fizzNext, FIZZ_LANES
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CORSA_MAPPE;
})(typeof window !== "undefined" ? window : globalThis);
