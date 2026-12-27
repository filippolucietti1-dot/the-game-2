// ==========================================
// EXTRA/CORSA_FOSSA.JS - "La Fossa dei Leoni": tre piani di mattonelle che cadono sotto i piedi
// Non c'è traguardo: vince l'ultimo che resta in piedi. Sopra ci sono le regole (niente disegni,
// si provano anche con Node), sotto il vestito, con gli attrezzi K di minigame_corsa.js.
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE;
  if (!M) return;

  // ----------------------------------------
  // 1. REGOLE
  // ----------------------------------------
  const SIZE = 1.1;                    // raggio di una mattonella (metri)
  const RADIUS = 7;                     // quante mattonelle dal centro al bordo
  const CY = 14;                        // il centro dell'arena
  const LAYERS = [0, -3.3, -6.6];       // quota dei tre piani
  const PIT = -11;                      // il fondo della fossa
  const STEP_X = Math.sqrt(3) * SIZE;
  const STEP_Y = 1.5 * SIZE;
  const GRACE = 1.2;                    // secondi senza crolli dopo il via
  const SUDDEN = 45;                    // dopo tanti secondi le mattonelle cadono anche da sole

  const center = (q, r) => ({ x: STEP_X * (q + r / 2), y: CY + STEP_Y * r });
  const key = (k, q, r) => `${k}_${q}_${r}`;

  // La casella (q, r) che contiene il punto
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

  // Il piano su cui sta (o sta per atterrare) chi è a quota z
  function layerOf(z) {
    for (let k = 0; k < LAYERS.length; k++) if (z >= LAYERS[k] - 0.6) return k;
    return LAYERS.length - 1;
  }

  function make() {
    const tiles = [];
    const index = {};
    LAYERS.forEach((z, k) => {
      for (let q = -RADIUS; q <= RADIUS; q++) {
        for (let r = Math.max(-RADIUS, -q - RADIUS); r <= Math.min(RADIUS, -q + RADIUS); r++) {
          const tile = { k, q, r, z, ...center(q, r), hit: null, gone: false, goneAt: 0 };
          tiles.push(tile);
          index[key(k, q, r)] = tile;
        }
      }
    });

    const map = {
      id: "fossa", name: "LA FOSSA", survive: true,
      size: SIZE, cy: CY, layers: LAYERS, pit: PIT, tiles,
      delay: 0.55, soft: 1, coyote: 0.1,
      fallOut: -9.4, finish: 1e9, end: 40, total: 1,
      checkpoints: [{ x: 0, y: CY, z: 0 }],
      doors: [], walls: [], water: [], arrows: [], emperor: null,
      chariots: [], rams: [], arms: [], lions: [], hammers: [], logs: [], lifts: [],
      pathX: () => 0,
      pointAt: () => ({ x: 0, y: CY }),
      progress: () => 0,
      layerOf
    };

    map.tileAt = (k, x, y) => {
      const [q, r] = hexAt(x, y);
      return index[key(k, q, r)] || null;
    };
    const solidAt = (k, x, y) => {
      const t = map.tileAt(k, x, y);
      return t && !t.gone ? t : null;
    };

    // Il pavimento più alto che sta sotto i piedi
    map.support = function (x, y, t, z = 0) {
      for (let k = 0; k < LAYERS.length; k++) {
        if (LAYERS[k] <= z + 0.6 && solidAt(k, x, y)) return { z: LAYERS[k], vx: 0 };
      }
      return null;
    };
    map.height = () => 0;
    map.fence = (x) => x;
    map.collide = () => {};
    map.hazard = () => null;
    map.caught = () => null;

    // Chi appoggia i piedi su una mattonella la fa partire
    map.touch = function (r, t) {
      if (t < GRACE || r.air || r.state === "out") return null;     // al via un attimo per guardarsi intorno
      const tile = solidAt(layerOf(r.z), r.x, r.y);
      if (!tile || tile.hit !== null) return null;
      tile.hit = t;
      return tile;
    };

    let next = SUDDEN;
    map.tick = function (t) {
      for (let i = 0; i < tiles.length; i++) {
        const q = tiles[i];
        if (q.gone || q.hit === null || t - q.hit < map.delay) continue;
        q.gone = true;
        q.goneAt = t;
      }
      // Partita lunga: l'arena si sbriciola da sola, sempre più in fretta
      if (t < next) return;
      next = t + Math.max(0.04, 0.35 - (t - SUDDEN) * 0.012);
      const left = tiles.filter((q) => !q.gone && q.hit === null);
      if (left.length) left[Math.floor(Math.random() * left.length)].hit = t;
    };

    // Posti di partenza: in cerchio, sul primo piano
    map.spots = (n) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [q, r] = hexAt(Math.cos(a) * 8, CY + Math.sin(a) * 8);
      return center(q, r);
    });

    // Livelli: cambia quanto resiste una mattonella
    map.ease = function (k, less) {
      map.delay = less >= 2 ? 0.8 : less === 1 ? 0.65 : 0.52;
      return map;
    };

    // ---- il computer: va dove c'è più pavimento e salta i buchi ----
    map.think = function (r, mind, t, dt, rng) {
      mind.wait -= dt;
      if (mind.wait > 0 || r.state !== "run") return { x: mind.move.x, y: mind.move.y };
      mind.wait = 0.07 + (1 - mind.skill) * 0.13 + rng() * 0.04;
      const k = layerOf(r.z);
      const worth = (x, y) => {
        const q = solidAt(k, x, y);
        if (!q) return -1;
        return q.hit === null ? 1 : 0.1;
      };
      let best = null;
      let bestScore = -Infinity;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const near = worth(r.x + dx * 1.7, r.y + dy * 1.7);
        const far = worth(r.x + dx * 3.4, r.y + dy * 3.4);
        let score = near * 2.2 + far * 1.2 + worth(r.x + dx * 5.2, r.y + dy * 5.2) * 0.5;
        score += (worth(r.x + dx * 3.4 - dy * 2, r.y + dy * 3.4 + dx * 2) + worth(r.x + dx * 3.4 + dy * 2, r.y + dy * 3.4 - dx * 2)) * 0.4;
        score += (dx * mind.move.x + dy * mind.move.y) * 0.9 + rng() * (0.4 + (1 - mind.skill) * 3);
        if (near < 0 && far > 0) score += 1.6;     // di là si arriva con un salto
        if (score > bestScore) {
          bestScore = score;
          best = { x: dx, y: dy };
        }
      }
      mind.move = best;
      const gap = worth(r.x + best.x * 1.3, r.y + best.y * 1.3) < 0;
      const land = worth(r.x + best.x * 3.1, r.y + best.y * 3.1) > -1;
      const jump = !r.air && ((gap && land && rng() < 0.35 + mind.skill * 0.65) || (land && rng() < mind.skill * 0.07));
      return { x: best.x, y: best.y, jump };
    };

    return map;
  }

  M.LIST.push({ id: "fossa", name: "LA FOSSA", make });

  // ----------------------------------------
  // 2. IL VESTITO (K = gli attrezzi di disegno di minigame_corsa.js)
  // ----------------------------------------
  root.CORSA_FOSSA_TEMA = function (K) {
    const { c, P, poly, line, A, W, H, TAU, INK, GOLD, near } = K;
    const RIM = 23;                     // raggio della fossa
    const hexPoint = (i) => [Math.cos((i / 6) * TAU + TAU / 12), Math.sin((i / 6) * TAU + TAU / 12)];
    const CORNERS = [0, 1, 2, 3, 4, 5].map(hexPoint);
    // per ogni piano: travertino, terracotta, basalto (bordo, lastra, riflesso, fianchi, venature)
    const STYLE = [
      { rim: "#cdb487", top: "#eee2c4", shine: "#fffaeb", side: "#bda984", dark: "#8a7657", vein: "rgba(150, 118, 70, 0.55)", mark: "#b98d3f" },
      { rim: "#ad6238", top: "#d38d5c", shine: "#f0b587", side: "#9c5531", dark: "#6d371f", vein: "rgba(112, 48, 22, 0.5)", mark: "#8a4222" },
      { rim: "#33273d", top: "#5a4a68", shine: "#86709a", side: "#40324b", dark: "#271c31", vein: "rgba(255, 146, 64, 0.65)", mark: "#e5793d" }
    ];
    // un numero tra 0 e 1 sempre uguale per la stessa mattonella, per variare la pietra
    const grain = (q, n) => {
      const v = Math.sin(q.q * 127.1 + q.r * 311.7 + q.k * 74.7 + n * 19.3) * 43758.5453;
      return v - Math.floor(v);
    };

    const shade = (hex, k) => {
      const n = parseInt(hex.slice(1), 16);
      const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
      return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    };

    // Taglia un poligono del mondo [x, y, z] a quello che sta davanti alla telecamera
    function clipped(points) {
      const limit = near() - 1.4;
      const out = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if (a[1] >= limit) out.push(a);
        if ((a[1] >= limit) !== (b[1] >= limit)) {
          const k = (limit - a[1]) / (b[1] - a[1]);
          out.push([a[0] + (b[0] - a[0]) * k, limit, a[2] + (b[2] - a[2]) * k]);
        }
      }
      return out.map((q) => P(q[0], q[1], q[2]));
    }

    function shape(points, fill, edge, width = 1) {
      if (points.length < 3) return;
      poly(points, fill);
      if (!edge) return;
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.beginPath();
      points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.stroke();
    }

    const ring = (a) => [Math.sin(a) * RIM, K.map().cy + Math.cos(a) * RIM];
    const wallQuad = (a0, a1, z0, z1) => {
      const [x0, y0] = ring(a0);
      const [x1, y1] = ring(a1);
      return clipped([[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]]);
    };

    // Cielo, spalti con il pubblico, muro tondo della fossa con celle, torce e stendardi
    function backdrop() {
      const hor = K.hor();
      const sky = c.createLinearGradient(0, 0, 0, hor + 90);
      sky.addColorStop(0, "#2b1b4a");
      sky.addColorStop(0.55, "#a2455a");
      sky.addColorStop(1, "#f29e5c");
      c.fillStyle = sky;
      c.fillRect(-10, -10, W + 20, H + 20);
      c.save();
      // gli spalti restano in alto, a fare da cornice sopra il muro della fossa
      c.translate(240 - K.cam().x * 2.2, Math.max(hor + 34, 92));
      c.scale(1.25, 1);
      c.translate(-240, -152);
      A.drawArena(c, "tramonto", K.clock(), K.excite());
      c.restore();
    }

    function below() {
      const map = K.map();
      const t = K.clock();
      const pit = map.pit;
      const segments = 30;
      // il fondo di sabbia
      const floor = [];
      for (let i = 0; i < 40; i++) {
        const [x, y] = ring((i / 40) * TAU);
        floor.push([x, y, pit]);
      }
      shape(clipped(floor), "#b98552");
      // macchie, sassi e qualche osso
      for (let i = 0; i < 70; i++) {
        const a = i * 2.39996;
        const d = Math.sqrt((i + 0.5) / 70) * (RIM - 1);
        const x = Math.cos(a) * d;
        const y = map.cy + Math.sin(a) * d;
        if (y < near()) continue;
        const p = P(x, y, pit);
        if (p[0] < -40 || p[0] > W + 40) continue;
        if (i % 9 === 0) {
          line([p[0] - 0.45 * p[2], p[1]], [p[0] + 0.45 * p[2], p[1] - 0.14 * p[2]], "#efe6cf", Math.max(1, 0.14 * p[2]));
          A.ellipse(c, p[0] - 0.45 * p[2], p[1], 0.14 * p[2], 0.11 * p[2], "#efe6cf");
          A.ellipse(c, p[0] + 0.45 * p[2], p[1] - 0.14 * p[2], 0.14 * p[2], 0.11 * p[2], "#efe6cf");
        } else A.ellipse(c, p[0], p[1], (0.5 + (i % 3) * 0.3) * p[2], (0.16 + (i % 3) * 0.08) * p[2], i % 2 ? "rgba(122, 76, 40, 0.3)" : "rgba(238, 200, 140, 0.35)");
      }

      // il muro: solo la parte di fronte e i fianchi
      const from = -2.3;
      const step = (-from * 2) / segments;
      for (let i = 0; i < segments; i++) {
        const a0 = from + i * step;
        const a1 = a0 + step;
        const mid = (a0 + a1) / 2;
        const light = 0.72 + 0.28 * Math.cos(mid);
        const q = wallQuad(a0, a1, pit, 2.4);
        shape(q, shade("#b99a72", light * (i % 2 ? 1 : 0.96)));
        // i corsi di pietra, sfalsati
        for (let row = 0; row < 7; row++) {
          const z = pit + row * 1.9;
          const s = wallQuad(a0, a1, z, z + 0.01);
          if (s.length > 2) line(s[0], s[1], "rgba(70, 40, 25, 0.45)", 1);
          const am = a0 + step * (row % 2 ? 0.3 : 0.75);
          const [x, y] = ring(am);
          if (y >= near()) line(P(x, y, z), P(x, y, z + 1.9), "rgba(70, 40, 25, 0.35)", 1);
        }
        // cornice in cima
        shape(wallQuad(a0, a1, 2.4, 3.1), shade("#e9dcbc", light), INK);
        shape(wallQuad(a0, a1, 1.7, 2.4), shade("#8f2433", light));
        const [mx, my] = ring(mid);
        if (my < near() + 1) continue;
        if (i % 4 === 2) {
          // un terrazzino di pietra con un leone che aspetta
          const p = P(mx, my, -2.4);
          const s = p[2];
          poly([[p[0] - 2 * s, p[1]], [p[0] + 2 * s, p[1]], [p[0] + 1.4 * s, p[1] + 0.9 * s], [p[0] - 1.4 * s, p[1] + 0.9 * s]], shade("#8d7254", light));
          line([p[0] - 2.1 * s, p[1]], [p[0] + 2.1 * s, p[1]], shade("#e9dcbc", light), Math.max(1.5, 0.35 * s));
          A.drawSprite(c, Math.sin(t * 0.7 + i * 2) > 0.8 ? "roar" : "lion", p[0], p[1] - 0.15 * s, (3.4 * s) / 30, { frame: Math.floor(t * 2 + i), flip: mid > 0 });
        } else if (i % 4 === 1) {
          // una cella con le sbarre: dentro si vedono gli occhi
          const base = P(mx, my, pit);
          const s = base[2];
          const w = 1.5 * s;
          const h = 3.6 * s;
          c.fillStyle = shade("#e9dcbc", light);
          c.beginPath();
          c.arc(base[0], base[1] - h + w, w + 0.3 * s, Math.PI, 0);
          c.lineTo(base[0] + w + 0.3 * s, base[1]);
          c.lineTo(base[0] - w - 0.3 * s, base[1]);
          c.fill();
          c.fillStyle = "#170a10";
          c.beginPath();
          c.arc(base[0], base[1] - h + w, w, Math.PI, 0);
          c.lineTo(base[0] + w, base[1]);
          c.lineTo(base[0] - w, base[1]);
          c.fill();
          if (Math.sin(t * 1.7 + i) > -0.6) {
            [-0.3, 0.3].forEach((dx) => A.ellipse(c, base[0] + dx * s, base[1] - 1.4 * s, Math.max(0.8, 0.12 * s), Math.max(0.8, 0.09 * s), "#ffd166"));
          }
          for (let b = -2; b <= 2; b++) line([base[0] + b * w * 0.36, base[1] - h + w * 0.2], [base[0] + b * w * 0.36, base[1]], "#6d7686", Math.max(1, 0.14 * s));
        } else if (i % 4 === 3) {
          // torcia
          const p = P(mx, my, -2.2);
          const s = p[2];
          const glow = c.createRadialGradient(p[0], p[1] - s, 1, p[0], p[1] - s, 5 * s);
          glow.addColorStop(0, `rgba(255, 180, 70, ${0.5 + Math.sin(t * 9 + i) * 0.07})`);
          glow.addColorStop(1, "rgba(255, 140, 40, 0)");
          c.fillStyle = glow;
          c.fillRect(p[0] - 5 * s, p[1] - 6 * s, 10 * s, 10 * s);
          line(p, [p[0], p[1] + 1.1 * s], "#3b2414", Math.max(1, 0.25 * s));
          A.drawFlame(c, p[0], p[1], t + i, s / 9);
        } else if (i % 4 === 0) {
          // stendardo con la stella
          const top = P(mx, my, 1.7);
          const s = top[2];
          const w = 1.1 * s;
          const wave = Math.sin(t * 2 + i) * 0.12 * s;
          poly([[top[0] - w, top[1]], [top[0] + w, top[1]], [top[0] + w + wave, top[1] + 3.6 * s], [top[0] + wave, top[1] + 2.9 * s], [top[0] - w + wave, top[1] + 3.6 * s]], "#b3273f");
          line([top[0] - w, top[1]], [top[0] + w, top[1]], GOLD, Math.max(1, 0.2 * s));
          A.drawStar(c, top[0] + wave * 0.5, top[1] + 1.5 * s, 0.55 * s, GOLD);
        }
      }

      // l'ombra del fondo: più si scende più è buio
      const dusk = c.createLinearGradient(0, K.hor() + 40, 0, H);
      dusk.addColorStop(0, "rgba(40, 10, 30, 0)");
      dusk.addColorStop(1, "rgba(40, 10, 30, 0.5)");
      c.fillStyle = dusk;
      c.fillRect(-10, K.hor() + 40, W + 20, H - K.hor());

      // i leoni girano in tondo sotto i piedi
      const lions = [];
      for (let i = 0; i < 9; i++) {
        // quasi tutti nell'anello fuori dalle mattonelle, così si vedono subito
        const radius = i % 3 === 0 ? 7 : 15.5 + (i % 3) * 2.2;
        const turn = i % 2 ? 1 : -1;
        const a = i * 2.1 + turn * t * (0.22 + (i % 3) * 0.05);
        lions.push({ x: Math.cos(a) * radius, y: map.cy + Math.sin(a) * radius, dir: -Math.sin(a) * turn >= 0 ? 1 : -1, i });
      }
      lions.sort((a, b) => b.y - a.y).forEach((l) => {
        if (l.y < near()) return;
        const p = P(l.x, l.y, pit);
        A.ellipse(c, p[0], p[1], 1.6 * p[2], 0.45 * p[2], "rgba(40, 14, 10, 0.4)");
        A.drawSprite(c, Math.sin(t * 0.9 + l.i * 3) > 0.86 ? "roar" : "lion", p[0], p[1], (3.3 * p[2]) / 30, { frame: Math.floor(t * 6 + l.i), flip: l.dir < 0 });
      });
    }

    // Una mattonella: fianchi verso la telecamera, bordo, lastra e disegno
    function tile(q, shadeBy, time) {
      const map = K.map();
      const st = STYLE[q.k];
      const hot = q.hit === null ? 0 : Math.min(1, (time - q.hit) / map.delay);
      const drop = q.gone ? time - q.goneAt : 0;
      const jitter = hot && !q.gone ? Math.sin(time * 70 + q.q * 3) * 0.05 * hot : 0;
      const x = q.x + jitter;
      const z = q.z - drop * drop * 14 - hot * 0.12;
      const r = map.size * 0.95 * (q.gone ? 1 - drop : 1);
      const at = (i, k, dz = 0) => [x + CORNERS[i][0] * r * k, q.y + CORNERS[i][1] * r * k, z + dz];
      const face = (k, dz = 0) => clipped(CORNERS.map((_, i) => at(i, k, dz)));
      const top = face(1);
      if (top.length < 3) return;
      const cam = K.cam();
      const camY = cam.y;
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        const nx = CORNERS[i][0] + CORNERS[j][0];
        const ny = CORNERS[i][1] + CORNERS[j][1];
        // si vede solo il fianco rivolto verso la telecamera
        if (nx * (cam.x - x) + ny * (camY - q.y) <= r * 1.6) continue;
        shape(clipped([at(i, 1), at(j, 1), at(j, 0.94, -0.6), at(i, 0.94, -0.6)]), shade(Math.abs(nx) > 0.5 ? st.dark : st.side, shadeBy), INK);
      }
      const heat = hot > 0 ? (hot < 0.5 ? "#f0a23c" : "#e5432f") : null;
      // tre toni alternati, come un pavimento vero: si capiscono meglio le distanze
      const tone = shadeBy * [1, 0.92, 1.06][(((q.q - q.r) % 3) + 3) % 3];
      shape(top, shade(st.rim, tone), st.dark);
      shape(face(0.86), heat || shade(st.top, tone));
      // smusso: chiaro sui lati lontani, in ombra su quelli vicini
      const s = P(x, Math.max(q.y, near()), z)[2];
      const bevel = (corners, color) => {
        if (q.y - r < near()) return;
        c.strokeStyle = color;
        c.lineWidth = Math.max(1, 0.07 * s);
        c.beginPath();
        corners.forEach((i, n) => {
          const w = at(i, 0.8);
          const p = P(w[0], w[1], w[2]);
          if (n) c.lineTo(p[0], p[1]);
          else c.moveTo(p[0], p[1]);
        });
        c.stroke();
      };
      if (!heat) {
        bevel([0, 1, 2, 3], shade(st.shine, tone));
        bevel([3, 4, 5, 0], shade(st.side, tone));
      }
      if (q.y - r < near()) return;
      if (hot > 0) {
        // le crepe che si allargano
        const mid = P(x, q.y, z);
        c.strokeStyle = "#3a0d0a";
        c.lineWidth = Math.max(1, 0.06 * s * (0.6 + hot));
        c.beginPath();
        [0, 2, 3, 5].forEach((i, n) => {
          if (n > hot * 4) return;
          const mx = P(x + CORNERS[i][0] * r * 0.4 + (n % 2 ? 0.16 : -0.14), q.y + CORNERS[i][1] * r * 0.4, z);
          const end = P(x + CORNERS[i][0] * r * 0.8, q.y + CORNERS[i][1] * r * 0.8, z);
          c.moveTo(mid[0], mid[1]);
          c.lineTo(mx[0], mx[1]);
          c.lineTo(end[0], end[1]);
        });
        c.stroke();
      } else {
        const spot = (dx, dy) => P(x + dx * r, q.y + dy * r, z);
        // venature della pietra (crepe di brace sul basalto) e qualche granello
        c.strokeStyle = st.vein;
        c.lineWidth = Math.max(0.6, 0.035 * s);
        c.beginPath();
        for (let n = 0; n < 2; n++) {
          if (grain(q, n) < 0.3) continue;
          const a = grain(q, n + 2) * TAU;
          const from = spot(Math.cos(a) * 0.62, Math.sin(a) * 0.62);
          const via = spot((grain(q, n + 4) - 0.5) * 0.5, (grain(q, n + 6) - 0.5) * 0.5);
          const to = spot(-Math.cos(a + 0.7) * 0.5, -Math.sin(a + 0.7) * 0.5);
          c.moveTo(from[0], from[1]);
          c.lineTo(via[0], via[1]);
          c.lineTo(to[0], to[1]);
        }
        c.stroke();
        for (let n = 0; n < 3; n++) {
          const p = spot((grain(q, n + 8) - 0.5) * 1.1, (grain(q, n + 11) - 0.5) * 1.1);
          A.ellipse(c, p[0], p[1], Math.max(0.5, 0.06 * s), Math.max(0.4, 0.04 * s), st.vein);
        }
        // un disegno a mosaico: la mattonella al centro e un anello tutto intorno
        const ringNo = Math.max(Math.abs(q.q), Math.abs(q.r), Math.abs(q.q + q.r));
        if (ringNo === 0 || ringNo === 4) {
          shape(face(0.42), shade(st.mark, tone));
          shape(face(0.3), shade(st.top, tone * 1.04));
        }
      }
    }

    // Tutto un piano: prima le mattonelle più lontane.
    // I piani sopra la tua testa sono solo un filo chiaro, per non coprire niente
    function floor(k, ghost, shadeBy, time) {
      const list = K.map().tiles
        .filter((q) => q.k === k && (!q.gone || time - q.goneAt < 0.55) && q.y > near() - 1.5)
        .sort((a, b) => b.y - a.y);
      c.save();
      list.forEach((q) => {
        const p = P(q.x, Math.max(q.y, near()), q.z);
        if (p[0] < -2.2 * p[2] || p[0] > W + 2.2 * p[2] || p[1] < -3 * p[2] || p[1] > H + 3 * p[2]) return;
        if (ghost) {
          if (q.gone) return;
          const r = K.map().size * 0.86;
          shape(clipped(CORNERS.map((v) => [q.x + v[0] * r, q.y + v[1] * r, q.z])), q.hit === null ? "rgba(255, 244, 214, 0.05)" : "rgba(229, 67, 47, 0.14)", "rgba(255, 244, 214, 0.22)");
          return;
        }
        c.globalAlpha = q.gone ? Math.max(0, 1 - (time - q.goneAt) / 0.55) : 1;
        tile(q, shadeBy, time);
      });
      c.restore();
    }

    return { backdrop, below, floor, haze: "242, 158, 92", fall: ["NELLA FOSSA!", "#ef476f"] };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = { make, hexAt, layerOf };
})(typeof window !== "undefined" ? window : globalThis);
