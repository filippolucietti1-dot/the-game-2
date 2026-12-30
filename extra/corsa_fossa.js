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
    const { c, P, poly, line, A, W, H, TAU, INK, GOLD, FOCAL, near } = K;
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

    // Un punto sulla parete: angolo lungo il muro, quota e quanto sporge verso il centro
    const onWall = (a, z, out = 0) => [Math.sin(a) * (RIM - out), K.map().cy + Math.cos(a) * (RIM - out), z];
    const onScreen = (a, z, out = 0) => {
      const w = onWall(a, z, out);
      return P(w[0], w[1], w[2]);
    };
    // Un arco largo 2·half e alto h (metri) che segue la curva del muro
    function arch(mid, half, z0, h) {
      const da = half / RIM;
      const points = [onWall(mid + da, z0, 0.05)];
      for (let i = 0; i <= 8; i++) {
        const u = (i / 8) * Math.PI;
        points.push(onWall(mid + da * Math.cos(u), z0 + h - half + half * Math.sin(u), 0.05));
      }
      points.push(onWall(mid - da, z0, 0.05));
      return clipped(points);
    }

    // l'alone delle torce, preparato una volta sola
    let halo = null;
    function glow(x, y, size, alpha) {
      if (!halo) {
        halo = document.createElement("canvas");
        halo.width = halo.height = 96;
        const g = halo.getContext("2d");
        const fill = g.createRadialGradient(48, 48, 2, 48, 48, 48);
        fill.addColorStop(0, "rgba(255, 180, 70, 1)");
        fill.addColorStop(1, "rgba(255, 140, 40, 0)");
        g.fillStyle = fill;
        g.fillRect(0, 0, 96, 96);
        TIENI(halo);
      }
      c.save();
      c.imageSmoothingEnabled = true;
      c.globalAlpha = alpha;
      c.drawImage(halo, x - size / 2, y - size / 2, size, size);
      c.restore();
    }

    // La colonna è tonda: da qualunque lato la si guardi resta dritta, e il leone ci sta sopra in piano
    const COLUMN_TOP = -2.3;
    function lionColumn(mid, light, t, i) {
      const [x, y] = onWall(mid, 0, 2);
      if (y < near() + 1) return;
      const foot = P(x, y, K.map().pit);
      const top = P(x, y, COLUMN_TOP);
      const s = top[2];
      const px = top[0];
      // quanto è schiacciato un cerchio visto da quassù, a quella quota
      const flat = (z) => Math.max(0.12, Math.abs(P(x, y - 0.5, z)[1] - P(x, y + 0.5, z)[1]) / s);
      // un disco spesso: fianco e faccia di sopra
      const disc = (z, r, high, side, face) => {
        const cy = P(x, y, z)[1];
        const ry = r * s * flat(z);
        const h = high * s;
        c.beginPath();
        c.ellipse(px, cy + h, r * s, ry, 0, 0, Math.PI);
        c.lineTo(px - r * s, cy);
        c.ellipse(px, cy, r * s, ry, 0, Math.PI, TAU);
        c.lineTo(px + r * s, cy + h);
        c.closePath();
        c.fillStyle = side;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 1;
        c.stroke();
        c.beginPath();
        c.ellipse(px, cy, r * s, ry, 0, 0, TAU);
        c.fillStyle = face;
        c.fill();
        c.stroke();
      };
      const R = 1.15;
      A.ellipse(c, px, foot[1], 2.3 * s, 2.3 * s * flat(K.map().pit), "rgba(40, 14, 10, 0.35)");
      disc(K.map().pit + 0.7, 1.6, 0.7, shade("#a8946f", light), shade("#d9c9a4", light));
      // il fusto con le scanalature: chiaro a sinistra, in ombra a destra
      const y0 = top[1];
      const h = P(x, y, K.map().pit + 0.7)[1] - y0;
      c.fillStyle = INK;
      c.fillRect(px - R * s - 1, y0, 2 * R * s + 2, h);
      ["#cdbd98", "#efe4c8", "#e4d6b4", "#d3c39d", "#b9a780", "#978562"].forEach((color, n) => {
        c.fillStyle = shade(color, light);
        c.fillRect(px - R * s + (n * R * s) / 3, y0, (R * s) / 3 + 0.5, h);
        if (!n) return;
        c.fillStyle = "rgba(70, 45, 25, 0.35)";
        c.fillRect(px - R * s + (n * R * s) / 3 - 0.06 * s, y0, 0.12 * s, h);
      });
      // l'ombra del capitello sul fusto, poi il capitello
      c.fillStyle = "rgba(50, 25, 15, 0.35)";
      c.fillRect(px - R * s, y0, 2 * R * s, 1.3 * s);
      disc(COLUMN_TOP - 0.55, 1.4, 0.25, shade("#c4953a", light), shade("#e8bd58", light));
      disc(COLUMN_TOP, 1.85, 0.45, shade("#bca981", light), shade("#efe4c8", light));
      A.ellipse(c, px, top[1], 1.35 * s, 1.35 * s * flat(COLUMN_TOP), "rgba(50, 25, 15, 0.35)");
      A.drawSprite(c, Math.sin(t * 0.7 + i * 2) > 0.8 ? "roar" : "lion", px, top[1] + 0.15 * s, (3.6 * s) / 30, { frame: 0, flip: mid > 0 });
    }

    // Cielo, spalti con il pubblico, muro tondo della fossa con celle, torce e stendardi
    function backdrop() {
      const hor = K.hor();
      // sotto il muro c'è solo la fossa: cielo e spalti si disegnano soltanto in alto
      const top = 126;
      c.save();
      c.beginPath();
      c.rect(-10, -10, W + 20, top + 10);
      c.clip();
      const sky = c.createLinearGradient(0, 0, 0, hor + 90);
      sky.addColorStop(0, "#2b1b4a");
      sky.addColorStop(0.55, "#a2455a");
      sky.addColorStop(1, "#f29e5c");
      c.fillStyle = sky;
      c.fillRect(-10, -10, W + 20, top + 10);
      c.save();
      // gli spalti restano in alto, a fare da cornice sopra il muro della fossa
      c.translate(240 - K.cam().x * 2.2, Math.max(hor + 34, 92));
      c.scale(1.25, 1);
      c.translate(-240, -152);
      A.drawArena(c, "tramonto", K.clock(), K.excite());
      c.restore();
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
      shape(clipped(floor), "#96633f");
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
        } else A.ellipse(c, p[0], p[1], (0.5 + (i % 3) * 0.3) * p[2], (0.16 + (i % 3) * 0.08) * p[2], i % 2 ? "rgba(80, 45, 25, 0.3)" : "rgba(214, 170, 115, 0.3)");
      }

      // il muro: solo la parte di fronte e i fianchi
      const from = -2.3;
      const step = (-from * 2) / segments;
      const parts = [];
      for (let i = 0; i < segments; i++) {
        const a0 = from + i * step;
        const a1 = a0 + step;
        const mid = (a0 + a1) / 2;
        parts.push({ i, a0, a1, mid, light: 0.72 + 0.28 * Math.cos(mid) });
      }
      parts.forEach(({ i, a0, a1, light }) => {
        shape(wallQuad(a0, a1, pit, 2.4), shade("#a88a68", light * (i % 2 ? 1 : 0.96)));
        // cornice in cima
        shape(wallQuad(a0, a1, 2.4, 3.1), shade("#e9dcbc", light), INK);
        shape(wallQuad(a0, a1, 1.7, 2.4), shade("#8f2433", light));
      });
      // i corsi di pietra, sfalsati: tutte le righe in un colpo solo
      c.strokeStyle = "rgba(70, 40, 25, 0.4)";
      c.lineWidth = 1;
      c.beginPath();
      const seam = (p, q) => {
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
      };
      parts.forEach(({ a0, a1 }) => {
        for (let row = 0; row < 7; row++) {
          const z = pit + row * 1.9;
          if (onWall(a0, z)[1] >= near() && onWall(a1, z)[1] >= near()) seam(onScreen(a0, z), onScreen(a1, z));
          const am = a0 + step * (row % 2 ? 0.3 : 0.75);
          if (onWall(am, z)[1] >= near()) seam(onScreen(am, z), onScreen(am, z + 1.9));
        }
      });
      c.stroke();

      parts.forEach(({ i, mid, light }) => {
        const [mx, my] = ring(mid);
        if (my < near() + 1) return;
        if (i % 4 === 2) {
          // un leone in piedi su una colonna che sale dal fondo, un passo davanti al muro
          lionColumn(mid, light, t, i);
        } else if (i % 4 === 1) {
          // una cella con le sbarre: dentro si vedono gli occhi
          shape(arch(mid, 1.85, pit, 4.05), shade("#e9dcbc", light), INK);
          shape(arch(mid, 1.5, pit, 3.7), "#170a10");
          const sz = onScreen(mid, pit)[2];
          if (Math.sin(t * 1.7 + i) > -0.6) {
            [-0.35, 0.35].forEach((dx) => {
              const e = onScreen(mid + dx / RIM, pit + 1.4, 0.1);
              A.ellipse(c, e[0], e[1], Math.max(0.8, 0.12 * sz), Math.max(0.8, 0.09 * sz), "#ffd166");
            });
          }
          for (let b = -2; b <= 2; b++) {
            const f = b * 0.36;
            const a = mid + (f * 1.5) / RIM;
            line(onScreen(a, pit, 0.15), onScreen(a, pit + 2.2 + 1.5 * Math.sqrt(1 - f * f), 0.15), "#6d7686", Math.max(1, 0.14 * sz));
          }
        } else if (i % 4 === 3) {
          // torcia, un po' più in là per non finire dietro alla testa del leone
          const p = onScreen(mid + step * 0.4, -2.2, 0.1);
          const sz = p[2];
          glow(p[0], p[1] - sz, 10 * sz, 0.5 + Math.sin(t * 9 + i) * 0.07);
          line(p, [p[0], p[1] + 1.1 * sz], "#3b2414", Math.max(1, 0.25 * sz));
          A.drawFlame(c, p[0], p[1], t + i, sz / 9);
        } else {
          // stendardo con la stella
          const da = 1.1 / RIM;
          const wave = (Math.sin(t * 2 + i) * 0.12) / RIM;
          shape(clipped([onWall(mid - da, 1.7, 0.1), onWall(mid + da, 1.7, 0.1), onWall(mid + da + wave, -1.9, 0.1), onWall(mid + wave, -1.2, 0.1), onWall(mid - da + wave, -1.9, 0.1)]), "#b3273f");
          line(onScreen(mid - da, 1.7, 0.1), onScreen(mid + da, 1.7, 0.1), GOLD, Math.max(1, 0.2 * onScreen(mid, 1.7)[2]));
          const star = onScreen(mid + wave * 0.5, 0.2, 0.15);
          A.drawStar(c, star[0], star[1], 0.55 * star[2], GOLD);
        }
      });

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

    // La faccia di una mattonella (lastra, smussi, venature, mosaico) si prepara una volta sola,
    // vista dall'alto, e poi si ricopia inclinata al posto giusto: costa molto meno
    const UNIT = 56;                    // pixel per metro del disegno preparato
    const faces = new Map();
    function face(k, toneNo, look, mosaic, shadeBy) {
      const id = k * 1000 + toneNo * 100 + look * 4 + (mosaic ? 2 : 0) + Math.round(shadeBy * 100) * 10000;
      let img = faces.get(id);
      if (img) return img;
      const st = STYLE[k];
      const tone = shadeBy * [1, 0.92, 1.06][toneNo];
      const r = SIZE * 0.95;
      const q = { q: look * 3 + 1, r: look * 7 + 2, k };
      img = document.createElement("canvas");
      img.width = img.height = Math.ceil(r * UNIT * 2) + 2;
      const g = img.getContext("2d");
      g.translate(img.width / 2, img.height / 2);
      g.scale(UNIT, -UNIT);             // metri, con l'alto del disegno verso il fondo
      const path = (points) => {
        g.beginPath();
        points.forEach(([x, y], i) => (i ? g.lineTo(x * r, y * r) : g.moveTo(x * r, y * r)));
      };
      const hex = (size, color) => {
        path(CORNERS.map(([x, y]) => [x * size, y * size]));
        g.fillStyle = color;
        g.fill();
      };
      const edge = (points, color, width) => {
        path(points);
        g.strokeStyle = color;
        g.lineWidth = width;
        g.stroke();
      };
      hex(0.86, shade(st.top, tone));
      // smusso: chiaro sui lati lontani, in ombra su quelli vicini
      const corner = (i) => [CORNERS[i][0] * 0.8, CORNERS[i][1] * 0.8];
      edge([0, 1, 2, 3].map(corner), shade(st.shine, tone), 0.07);
      edge([3, 4, 5, 0].map(corner), shade(st.side, tone), 0.07);
      // venature della pietra (crepe di brace sul basalto) e qualche granello
      for (let n = 0; n < 2; n++) {
        if (grain(q, n) < 0.3) continue;
        const a = grain(q, n + 2) * TAU;
        edge([
          [Math.cos(a) * 0.62, Math.sin(a) * 0.62],
          [(grain(q, n + 4) - 0.5) * 0.5, (grain(q, n + 6) - 0.5) * 0.5],
          [-Math.cos(a + 0.7) * 0.5, -Math.sin(a + 0.7) * 0.5]
        ], st.vein, 0.04);
      }
      g.fillStyle = st.vein;
      for (let n = 0; n < 3; n++) {
        g.beginPath();
        g.ellipse((grain(q, n + 8) - 0.5) * 1.1 * r, (grain(q, n + 11) - 0.5) * 1.1 * r, 0.065, 0.05, 0, 0, TAU);
        g.fill();
      }
      if (mosaic) {
        hex(0.42, shade(st.mark, tone));
        hex(0.3, shade(st.top, tone * 1.04));
      }
      faces.set(id, TIENI(img));
      return img;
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
      const hexagon = (k) => clipped(CORNERS.map((_, i) => at(i, k)));
      const top = hexagon(1);
      if (top.length < 3) return;
      const cam = K.cam();
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        const nx = CORNERS[i][0] + CORNERS[j][0];
        const ny = CORNERS[i][1] + CORNERS[j][1];
        // si vede solo il fianco rivolto verso la telecamera
        if (nx * (cam.x - x) + ny * (cam.y - q.y) <= r * 1.6) continue;
        shape(clipped([at(i, 1), at(j, 1), at(j, 0.94, -0.6), at(i, 0.94, -0.6)]), shade(Math.abs(nx) > 0.5 ? st.dark : st.side, shadeBy), INK);
      }
      // tre toni alternati, come un pavimento vero: si capiscono meglio le distanze
      const toneNo = (((q.q - q.r) % 3) + 3) % 3;
      shape(top, shade(st.rim, shadeBy * [1, 0.92, 1.06][toneNo]), st.dark);
      const whole = q.y - r >= near();
      const center = P(x, Math.max(q.y, near()), z);
      const s = center[2];
      if (hot > 0) {
        shape(hexagon(0.86), hot < 0.5 ? "#f0a23c" : "#e5432f");
        if (!whole) return;
        // le crepe che si allargano
        c.strokeStyle = "#3a0d0a";
        c.lineWidth = Math.max(1, 0.06 * s * (0.6 + hot));
        c.beginPath();
        [0, 2, 3, 5].forEach((i, n) => {
          if (n > hot * 4) return;
          const mx = P(x + CORNERS[i][0] * r * 0.4 + (n % 2 ? 0.16 : -0.14), q.y + CORNERS[i][1] * r * 0.4, z);
          const end = P(x + CORNERS[i][0] * r * 0.8, q.y + CORNERS[i][1] * r * 0.8, z);
          c.moveTo(center[0], center[1]);
          c.lineTo(mx[0], mx[1]);
          c.lineTo(end[0], end[1]);
        });
        c.stroke();
      } else if (whole) {
        const ringNo = Math.max(Math.abs(q.q), Math.abs(q.r), Math.abs(q.q + q.r));
        const img = face(q.k, toneNo, Math.floor(grain(q, 14) * 6), ringNo === 0 || ringNo === 4, shadeBy);
        // la trasformazione che inclina il disegno dall'alto come lo vede la telecamera
        const tilt = (s * s) / (FOCAL * UNIT);
        const k = q.gone ? 1 - drop : 1;
        c.save();
        c.imageSmoothingEnabled = true;
        c.transform((s / UNIT) * k, 0, (x - cam.x) * tilt * k, (cam.z - z) * tilt * k, center[0], center[1]);
        c.drawImage(img, -img.width / 2, -img.height / 2);
        c.restore();
      }
    }

    // Una mattonella coperta del tutto dal pavimento che le sta sopra non serve disegnarla
    function hidden(q, from) {
      const map = K.map();
      const cam = K.cam();
      const r = map.size * 0.95;
      for (let i = -1; i < 6; i++) {
        const x = i < 0 ? q.x : q.x + CORNERS[i][0] * r;
        const y = i < 0 ? q.y : q.y + CORNERS[i][1] * r;
        let covered = false;
        for (let j = from; j < q.k && !covered; j++) {
          // lo stesso punto dello schermo, riportato alla quota del piano di sopra
          const k = (cam.z - map.layers[j]) / (cam.z - q.z);
          const above = k > 0 ? map.tileAt(j, cam.x + (x - cam.x) * k, cam.y + (y - cam.y) * k) : null;
          covered = Boolean(above && !above.gone);
        }
        if (!covered) return false;
      }
      return true;
    }

    // Tutto un piano: prima le mattonelle più lontane.
    // I piani sopra la tua testa sono solo un filo chiaro, per non coprire niente; "stood" sono le
    // lastre lassù con qualcuno sopra: quelle si vedono bene, se no sembra che cammini sul tuo piano
    function floor(k, ghost, shadeBy, time, from = k, stood = []) {
      const list = K.map().tiles.filter((q) => q.k === k && (!q.gone || (!ghost && time - q.goneAt < 0.55)) && q.y > near() - 1.5);
      const seen = (q) => {
        const p = P(q.x, Math.max(q.y, near()), q.z);
        return p[0] > -2.2 * p[2] && p[0] < W + 2.2 * p[2] && p[1] > -3 * p[2] && p[1] < H + 3 * p[2];
      };
      if (ghost) {
        // tutti i contorni insieme: un solo tratto per colore
        const r = K.map().size * 0.86;
        const outline = (tiles, fill) => {
          c.beginPath();
          tiles.forEach((q) => {
            const points = clipped(CORNERS.map((v) => [q.x + v[0] * r, q.y + v[1] * r, q.z]));
            points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
            if (points.length) c.closePath();
          });
          c.fillStyle = fill;
          c.fill();
          c.strokeStyle = "rgba(255, 244, 214, 0.22)";
          c.lineWidth = 1;
          c.stroke();
        };
        const shown = list.filter(seen);
        outline(shown.filter((q) => q.hit === null), "rgba(255, 244, 214, 0.05)");
        outline(shown.filter((q) => q.hit !== null), "rgba(229, 67, 47, 0.3)");
        stood.filter((q) => !q.gone).forEach((q) => {
          const points = clipped(CORNERS.map((v) => [q.x + v[0] * r, q.y + v[1] * r, q.z]));
          shape(points, q.hit === null ? "rgba(255, 244, 214, 0.55)" : "rgba(229, 67, 47, 0.72)", "#fff4d6", 2);
        });
        return;
      }
      c.save();
      list.sort((a, b) => b.y - a.y).forEach((q) => {
        if (!seen(q) || (k > from && hidden(q, from))) return;
        c.globalAlpha = q.gone ? Math.max(0, 1 - (time - q.goneAt) / 0.55) : 1;
        tile(q, shadeBy, time);
      });
      c.restore();
    }

    return { backdrop, below, floor, haze: "242, 158, 92", fall: ["NELLA FOSSA!", "#ef476f"] };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = { make, hexAt, layerOf };
})(typeof window !== "undefined" ? window : globalThis);
