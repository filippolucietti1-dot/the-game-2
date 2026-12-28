// ==========================================
// EXTRA/CORSA_BLOCCHI.JS - "Paradiso" e "Inferno": file di blocchi che arrivano dal fondo (Block Dash)
// I bassi si saltano, quelli crepati si sfondano col tuffo, sopra ci si può salire. Chi finisce
// oltre il bordo è fuori, vince l'ultimo. Le due piste funzionano allo stesso modo, cambia il vestito.
// Sopra le regole (niente disegni, si provano con Node), sotto i disegni con gli attrezzi K.
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE;
  if (!M) return;

  // ----------------------------------------
  // 1. REGOLE
  // ----------------------------------------
  const COLS = 7;               // colonne di blocchi
  const WIDE = 2;               // larghezza di una colonna (metri)
  const X = (COLS * WIDE) / 2;  // mezza piattaforma
  const Y0 = 2;                 // bordo vicino: da qui si cade
  const Y1 = 20;                // bordo lontano
  const DEEP = 1.6;             // spessore di un blocco
  const HEIGHT = { low: 1, high: 2.2, crack: 2.2 };
  const R = 0.34;               // mezzo corridore
  const SPAWN = Y1 + 5;

  const colX = (i) => -X + i * WIDE;

  function make(id) {
    const blocks = [];
    const waves = [];
    let base = 3;
    let extra = 0;
    let last = 0;
    let count = 0;

    const map = {
      id, survive: true, blocks, waves,
      X, Y0, Y1, deep: DEEP,
      layers: [0], pit: -10, fallOut: -3,
      coyote: 0.12, soft: 1, pace: 0.8,
      finish: 1e9, end: 40, total: 1,
      cam: { up: 17, back: 18, hor: -58, hold: 0.25 },   // l'orizzonte basso lascia posto al gigante in fondo
      checkpoints: [{ x: 0, y: Y0 + 7, z: 0 }],
      doors: [], walls: [], water: [], arrows: [], emperor: null,
      chariots: [], rams: [], arms: [], lions: [], hammers: [], logs: [], lifts: [],
      broken: [],               // blocchi appena sfondati, per schegge e rumore
      speed: base,
      pathX: () => 0,
      pointAt: () => ({ x: 0, y: Y0 + 7 }),
      progress: () => 0,
      layerOf: () => 0,
      height: () => 0,
      fence: (x) => x,
      hazard: () => null,
      caught: () => null,
      touch: () => null
    };

    map.support = function (x, y, t, z = 0) {
      let best = Math.abs(x) <= X + 0.1 && y >= Y0 - 0.15 && y <= Y1 + 0.15 ? { z: 0, vx: 0 } : null;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken || b.drop > 0 || b.h > z + 0.6) continue;
        if (x < b.x0 - 0.12 || x > b.x1 + 0.12 || y < b.y - 0.18 || y > b.y + DEEP + 0.18) continue;
        if (!best || b.h > best.z) best = { z: b.h, vx: 0, vy: -map.speed };
      }
      return best;
    };

    // I blocchi spingono: non stendono, ma trascinano
    map.collide = function (r, x0, y0) {
      if (r.z < -0.5) return;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken || b.drop > 0 || r.z >= b.h - 0.55) continue;
        if (r.x <= b.x0 - R || r.x >= b.x1 + R || r.y <= b.y - R || r.y >= b.y + DEEP + R) continue;
        if (b.kind === "crack" && r.state === "dive") {
          b.broken = true;
          r.vx *= 0.5;
          r.vy *= 0.5;
          map.broken.push({ x: (b.x0 + b.x1) / 2, y: b.y });
          continue;
        }
        const side = Math.min(r.x - (b.x0 - R), b.x1 + R - r.x);
        const front = y0 <= b.y - R + 0.3 || (side > 0.45 && r.y < b.y + DEEP / 2);
        if (front) {
          r.y = b.y - R;
          if (r.vy > -map.speed) r.vy = -map.speed;
        } else if (y0 >= b.y + DEEP + R - 0.2) {
          r.y = b.y + DEEP + R;
          if (r.vy < 0) r.vy = 0;
        } else {
          r.x = r.x < (b.x0 + b.x1) / 2 ? b.x0 - R : b.x1 + R;
          r.vx = 0;
        }
      }
    };

    // Il salvataggio all'ultimo: oltre il bordo in aria (anche sopra al blocco che ti butta giù), poi di
    // nuovo coi piedi sulla piattaforma. Dà true in quel momento: col tuffo basta un attimo fuori
    map.saved = function (r, t, dt) {
      const outside = r.y < Y0 - 0.2 || Math.abs(r.x) > X + 0.1;
      if (outside && r.air) r.over = (r.over || 0) + dt;
      if (r.over && r.state === "dive") r.overDive = true;
      if (outside || r.air) return false;
      const done = r.over > (r.overDive ? 0.06 : 0.45);
      r.over = 0;
      r.overDive = false;
      return done;
    };

    // Una nuova fila: più passa il tempo, meno buchi
    function wave(y, t) {
      count++;
      const open = Math.max(1, (t < 12 ? 4 : t < 28 ? 3 : t < 48 ? 2 : 1) + extra);
      const cells = Array(COLS).fill("high");
      const free = Array.from({ length: COLS }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, open);
      free.forEach((col, n) => {
        const roll = Math.random();
        // la prima fila insegna: buchi e blocchi bassi
        if (count === 1) cells[col] = n % 2 ? "gap" : "low";
        else cells[col] = roll < 0.46 ? "low" : roll < 0.76 ? "gap" : "crack";
      });
      const list = [];
      cells.forEach((kind, col) => {
        if (kind === "gap") return;
        const b = { x0: colX(col) + 0.03, x1: colX(col + 1) - 0.03, y, h: HEIGHT[kind], kind, broken: false, drop: 0 };
        blocks.push(b);
        list.push(b);
      });
      waves.push({ n: count, y, cells });
    }

    map.tick = function (t) {
      const dt = Math.max(0, t - last);
      last = t;
      // sempre più veloci; dopo un minuto non si scherza più
      map.speed = base + Math.min(t, 60) * 0.045 + Math.max(0, t - 60) * 0.12;
      const move = map.speed * dt;
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        b.y -= move;
        // oltre il bordo il blocco precipita
        if (b.y + DEEP < Y0 + 0.2) b.drop += dt;
        if (b.drop > 0.9 || (b.broken && b.y < SPAWN - 40)) blocks.splice(i, 1);
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].y -= move;
        if (waves[i].y + DEEP < Y0 - 1) waves.splice(i, 1);
      }
      const gap = 9 - Math.min(1, t / 50) * 2.5;
      const newest = waves[waves.length - 1];
      if (!newest || newest.y <= SPAWN - gap) wave(newest ? newest.y + gap : SPAWN, t);
    };

    map.spots = (n) => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 1.9, y: Y0 + 8.5 + (i % 2) * 1.1 }));

    // Livelli: cambiano la velocità e, in FACILE, c'è un buco in più
    map.ease = function (k, less) {
      base = less >= 2 ? 2.5 : less === 1 ? 3 : 3.5;
      extra = less >= 2 ? 1 : 0;
      map.speed = base;
      map.baseSpeed = base;
      map.mood = null;
      // la prima fila è già in vista al via
      blocks.length = 0;
      waves.length = 0;
      count = 0;
      wave(Y1 - 3, 0);
      return map;
    };

    // ---- il computer: guarda la fila che arriva e sceglie da dove passare ----
    map.think = function (r, mind, t, dt, rng) {
      mind.wait -= dt;
      if (mind.wait > 0) return { x: mind.move.x, y: mind.move.y };
      mind.wait = 0.04 + (1 - mind.skill) * 0.08 + rng() * 0.03;
      const home = Y0 + 10;
      let ix = 0;
      let iy = Math.max(-1, Math.min(1, (home - r.y) * 0.45));
      let jump = false;
      let dive = false;
      const up = r.z > 0.7;     // è già salito su un blocco
      const next = waves.find((w) => w.y + DEEP > r.y - 0.2 && !(up && w.y < r.y));
      if (next) {
        const dist = next.y - r.y;
        const here = Math.max(0, Math.min(COLS - 1, Math.floor((r.x + X) / WIDE)));
        const seen = next.n * 2 + (up ? 1 : 0);      // ci ripensa se sale o scende
        if (mind.wave !== seen) {
          let best = Infinity;
          for (let i = 0; i < COLS; i++) {
            const kind = next.cells[i];
            const cost = Math.abs(colX(i) + 1 - r.x) * 0.55 + { gap: 0, low: 0.8, crack: 1.4, high: up ? 2 : 9 }[kind] + rng() * (1 - mind.skill) * 5;
            if (cost < best) {
              best = cost;
              mind.col = i;
            }
          }
          mind.wave = seen;
        }
        if (dist < 5 + mind.skill * 4) {
          const aim = colX(mind.col) + 1;
          ix = Math.max(-1, Math.min(1, (aim - r.x) * 1.6));
          const kind = next.cells[here];
          const climb = kind === "low" || (kind === "high" && up);
          if (climb && !r.air && dist < 0.7 + map.speed * 0.16 && rng() < 0.55 + mind.skill * 0.45) {
            jump = true;
            iy = 1;
          } else if (kind === "crack" && !r.air && dist < 1.5 && here === mind.col && rng() < 0.5 + mind.skill * 0.5) {
            dive = true;
            ix = 0;
            iy = 1;
          } else if (kind === "high" && !up && dist < 2.2) iy = Math.abs(aim - r.x) > 0.7 && r.y > Y0 + 5 ? -0.5 : Math.min(iy, 0);
          else if (r.air && dist < 2) iy = 1;
          // davanti a un blocco non si avanza: ci si sposta di lato
          if (kind === "high" && !up && dist < 3.5 && Math.abs(aim - r.x) > 0.5) ix = Math.sign(aim - r.x);
        }
      }
      if (Math.abs(r.x) > X - 0.8) ix = -Math.sign(r.x);
      if (r.y < Y0 + 2.5) iy = 1;
      mind.move = { x: ix, y: iy };
      return { x: ix, y: iy, jump, dive };
    };

    map.hud = () => `VELOCITÀ ${(map.speed / base).toFixed(1)}×`;
    return map;
  }

  const WORLDS = [
    {
      id: "paradiso", name: "PARADISO", deathId: null,
      fallText: "GIÙ DAL PARADISO!", fallWord: "TRA LE NUVOLE", fallColor: "#ffffff", fallSound: "splash",
      goal: "Arrivano i blocchi: salta, tuffati e non farti buttare giù."
    },
    {
      id: "inferno", name: "INFERNO", deathId: null,
      fallText: "NELLA LAVA!", fallWord: "NELLA LAVA", fallColor: "#ff8a2a", fallSound: "splash",
      goal: "Arrivano i blocchi: salta, tuffati e non farti buttare nella lava."
    }
  ];
  WORLDS.forEach((w) => M.LIST.push({ id: w.id, name: w.name, goal: w.goal, make: () => Object.assign(make(w.id), w) }));

  // ----------------------------------------
  // 2. IL VESTITO
  // ----------------------------------------
  const LOOK = {
    paradiso: {
      floor: ["#fbf6e9", "#ece3cc"], seam: "#c6b48a", side: "#cbbb93", dark: "#a8946a", trim: "#e6b54a", vein: "rgba(150, 130, 100, 0.4)",
      block: ["#fffaf0", "#e4d8bb", "#c3b28a"], band: "#e6b54a", crack: ["#eda878", "#cd7c4d", "#a85c34"], fissure: "#4a1c0a"
    },
    inferno: {
      floor: ["#4d3d52", "#41333f"], seam: "#1b1019", side: "#33222f", dark: "#1f121c", trim: "#ff7a2a", vein: "#ff8a2a",
      block: ["#c4b7c9", "#998aa2", "#75667f"], band: "#ff7a2a", crack: ["#f08056", "#cf4f30", "#9c331f"], fissure: "#ffe08a"
    }
  };

  root.CORSA_BLOCCHI_TEMA = function (K, id) {
    const { c, P, poly, line, A, W, H, TAU, INK, near } = K;
    const look = LOOK[id];
    const heaven = id === "paradiso";

    // un numero tra 0 e 1 sempre uguale
    const noise = (n) => {
      const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
      return v - Math.floor(v);
    };

    function quad(a, b, d, e, fill, edge = INK) {
      const limit = near() - 1.5;
      const pts = [a, b, d, e];
      const out = [];
      for (let i = 0; i < 4; i++) {
        const p = pts[i];
        const q = pts[(i + 1) % 4];
        if (p[1] >= limit) out.push(p);
        if ((p[1] >= limit) !== (q[1] >= limit)) {
          const k = (limit - p[1]) / (q[1] - p[1]);
          out.push([p[0] + (q[0] - p[0]) * k, limit, p[2] + (q[2] - p[2]) * k]);
        }
      }
      if (out.length < 3) return;
      const s = out.map((p) => P(p[0], p[1], p[2]));
      poly(s, fill);
      if (!edge) return;
      c.strokeStyle = edge;
      c.lineWidth = 1;
      c.beginPath();
      s.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.stroke();
    }

    function cloud(x, y, s, alpha) {
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = "#ffffff";
      c.beginPath();
      [[0, 0, 1], [-1.1, 0.25, 0.7], [1.1, 0.2, 0.75], [0.4, -0.45, 0.7], [-0.5, -0.35, 0.6], [2, 0.45, 0.45], [-2, 0.45, 0.45]].forEach(([dx, dy, r]) => {
        c.moveTo(x + dx * s + r * s, y + dy * s);
        c.ellipse(x + dx * s, y + dy * s, r * s, r * s * 0.62, 0, 0, TAU);
      });
      c.fill();
      c.restore();
    }

    const drift = (x, speed) => (((x + speed) % (W + 140)) + W + 140) % (W + 140) - 70;

    function backdrop() {
      const t = K.clock();
      const cam = K.cam();
      const g = c.createLinearGradient(0, 0, 0, H);
      const stops = heaven
        ? [[0, "#3f8fe0"], [0.4, "#a9dbff"], [0.75, "#ffe9c2"], [1, "#f6c6d8"]]
        : [[0, "#14060f"], [0.16, "#5a1119"], [0.3, "#c23a10"], [0.65, "#f26a14"], [1, "#8a1f0c"]];
      stops.forEach(([k, color]) => g.addColorStop(k, color));
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      const slide = -cam.x * 2;
      if (heaven) {
        A.ellipse(c, 410 + slide * 0.3, 40, 34, 34, "rgba(255, 240, 180, 0.4)");
        A.ellipse(c, 410 + slide * 0.3, 40, 17, 17, "#fff3b0");
        // tempietti su isole di nuvole
        [[60, 56, 1], [300, 34, 0.6], [446, 92, 0.85]].forEach(([x0, y, k]) => {
          const x = x0 + slide;
          c.fillStyle = "#f4ecd9";
          c.fillRect(x - 20 * k, y + 2 * k, 40 * k, 4 * k);
          for (let i = 0; i < 5; i++) c.fillRect(x - 17 * k + i * 8 * k, y - 16 * k, 4 * k, 18 * k);
          poly([[x - 23 * k, y - 16 * k], [x + 23 * k, y - 16 * k], [x, y - 29 * k]], "#f4ecd9");
          line([x - 23 * k, y - 16 * k], [x + 23 * k, y - 16 * k], "#c9a45a", 1.5);
          cloud(x, y + 11 * k, 17 * k, 1);
        });
      } else {
        const ridge = (baseY, amp, color, seed) => {
          const pts = [[-10, baseY + 30]];
          for (let x = -10; x <= W + 30; x += 30) pts.push([x + slide * 0.4, baseY - noise(x + seed) * amp]);
          pts.push([W + 10, baseY + 30]);
          poly(pts, color);
        };
        ridge(48, 34, "#2a0b14", 1);
        [70, 214, 392].forEach((x0, i) => {
          const x = x0 + slide * 0.4;
          line([x, 20], [x + 5, 58], "#ff7a1a", 5);
          line([x, 20], [x + 5, 58], "#ffe08a", 1.5 + Math.sin(t * 5 + i));
        });
        ridge(66, 18, "#170610", 9);
      }
    }

    // Sotto la piattaforma: mare di nuvole o lago di lava
    function below() {
      const t = K.clock();
      const cam = K.cam();
      for (let i = 0; i < 26; i++) {
        const depth = noise(i + 3);
        const x = drift(noise(i) * (W + 140) - cam.x * (4 + depth * 6), (heaven ? 9 : 3) * t * (0.4 + depth));
        const y = (heaven ? 74 : 112) + noise(i + 11) * (H - 90) + ((cam.y * (3 + depth * 4)) % 34);
        const size = 10 + depth * 22;
        if (heaven) cloud(x, y, size, 0.45 + depth * 0.4);
        else {
          A.ellipse(c, x, y, size * 1.3, size * 0.4, i % 3 ? "rgba(255, 190, 60, 0.55)" : "rgba(70, 10, 8, 0.6)");
          const pop = (t * 0.7 + noise(i + 5) * 4) % 4;
          if (pop < 1) A.ellipse(c, x + size * 0.4, y - pop * 5, 2 + pop * 3, 2 + pop * 2, `rgba(255, 224, 138, ${1 - pop})`);
        }
      }
    }

    function platform() {
      const map = K.map();
      const { X: x, Y0: y0, Y1: y1 } = map;
      const depth = -2.2;
      quad([-x, y0, 0], [-x, y1, 0], [-x, y1, depth], [-x, y0, depth], look.dark);
      quad([x, y0, 0], [x, y1, 0], [x, y1, depth], [x, y0, depth], look.dark);
      quad([-x, y0, 0], [x, y0, 0], [x, y0, depth], [-x, y0, depth], look.side);
      for (let i = 0; i <= 7; i++) quad([-x + i * 2 - 0.12, y0 - 0.01, 0], [-x + i * 2 + 0.12, y0 - 0.01, 0], [-x + i * 2 + 0.12, y0 - 0.01, depth], [-x + i * 2 - 0.12, y0 - 0.01, depth], look.dark, null);
      for (let j = 8; j >= 0; j--) {
        const y = y0 + j * 2;
        if (y + 2 < near() - 1.5) continue;
        for (let i = 0; i < 7; i++) {
          const a = -x + i * 2;
          quad([a, y, 0], [a + 2, y, 0], [a + 2, y + 2, 0], [a, y + 2, 0], look.floor[(i + j) % 2], look.seam);
          const n = i * 13 + j * 7;
          if (noise(n) < (heaven ? 0.7 : 0.45) && y + 0.3 > near()) line(P(a + 0.3 + noise(n + 1), y + 0.25, 0), P(a + 0.6 + noise(n + 2), y + 1.7, 0), look.vein, 1);
        }
      }
      // il bordo pericoloso, a strisce
      for (let i = 0; i < 14; i++) quad([-x + i, y0, 0.01], [-x + i + 1, y0, 0.01], [-x + i + 1, y0 + 0.45, 0.01], [-x + i, y0 + 0.45, 0.01], i % 2 ? look.trim : "#a81e32");
    }

    // Colonne (Paradiso) o bracieri (Inferno) ai lati, fuori dalla piattaforma
    function posts() {
      const map = K.map();
      const t = K.clock();
      [20, 14, 8].forEach((y, i) => {
        [-1, 1].forEach((side) => {
          const x = side * (map.X + 1.9);
          if (y < near()) return;
          const base = P(x, y, -2);
          const top = P(x, y, heaven ? 3.4 : 1.4);
          const s = top[2];
          line(base, top, heaven ? "#d9cba6" : "#2a1c26", (heaven ? 0.85 : 0.55) * s);
          if (heaven) {
            line([base[0] - 0.2 * s, base[1]], [top[0] - 0.2 * s, top[1]], "#fbf6e9", 0.28 * s);
            c.fillStyle = "#e6b54a";
            c.fillRect(top[0] - 0.7 * s, top[1] - 0.35 * s, 1.4 * s, 0.4 * s);
            cloud(base[0], base[1], 0.9 * s, 0.95);
          } else {
            c.fillStyle = "#5b3a2a";
            c.fillRect(top[0] - 0.55 * s, top[1] - 0.25 * s, 1.1 * s, 0.35 * s);
            A.drawFlame(c, top[0], top[1] - 0.2 * s, t + i * 2 + side, s / 8);
          }
        });
      });
    }

    function block(b, me) {
      const map = K.map();
      const cam = K.cam();
      // nella presentazione la prima fila non c'è finché il gigante non la scaglia
      if (map.intro !== undefined && map.intro < 2.55) return;
      const thrown = map.intro !== undefined ? Math.max(0, 3 - map.intro) * 14 : 0;
      const fall = b.drop * b.drop * 9 - thrown;
      const z0 = -fall;
      const z1 = b.h - fall;
      const y = b.y;
      const back = y + map.deep;
      if (back < near()) return;
      const col = b.kind === "crack" ? look.crack : look.block;
      let alpha = 1 - b.drop / 0.9;
      // in arrivo dal nulla
      if (y > map.Y1) alpha *= Math.max(0, 1 - (y - map.Y1) / 2.5);
      // quelli già passati si vedono appena, per non nascondere il pavimento dietro di te
      if (me && back < me.y - 0.8) alpha *= 0.55;
      // se ti copre diventa trasparente
      if (me && back < me.y && me.z < b.h - 0.3) {
        const p = P(me.x, me.y, me.z + 0.8);
        const lt = P(b.x0, y, z1);
        const rb = P(b.x1, y, z0);
        if (p[0] > lt[0] - 8 && p[0] < rb[0] + 8 && p[1] > lt[1] - 8 && p[1] < rb[1] + 8) alpha *= 0.45;
      }
      if (alpha <= 0.02) return;
      c.save();
      c.globalAlpha = alpha;
      // l'ombra davanti dice dove sta per passare
      if (!b.drop && y >= map.Y0 && y <= map.Y1) quad([b.x0, y - 0.6, 0.02], [b.x1, y - 0.6, 0.02], [b.x1, y, 0.02], [b.x0, y, 0.02], "rgba(25, 10, 25, 0.22)", null);
      if (b.x0 > cam.x) quad([b.x0, y, z0], [b.x0, back, z0], [b.x0, back, z1], [b.x0, y, z1], col[2]);
      if (b.x1 < cam.x) quad([b.x1, y, z0], [b.x1, back, z0], [b.x1, back, z1], [b.x1, y, z1], col[2]);
      quad([b.x0, y, z0], [b.x1, y, z0], [b.x1, y, z1], [b.x0, y, z1], col[1]);
      quad([b.x0, y, z1], [b.x1, y, z1], [b.x1, back, z1], [b.x0, back, z1], col[0]);
      if (y >= near()) {
        const at = (u, v) => P(b.x0 + (b.x1 - b.x0) * u, y, z0 + (z1 - z0) * v);
        if (b.kind === "crack") {
          c.strokeStyle = look.fissure;
          c.lineWidth = Math.max(1.2, 0.08 * at(0, 0)[2]);
          c.beginPath();
          [[0.5, 1, 0.35, 0.62], [0.35, 0.62, 0.6, 0.38], [0.6, 0.38, 0.45, 0], [0.35, 0.62, 0.08, 0.45], [0.6, 0.38, 0.92, 0.55], [0.6, 0.38, 0.8, 0.12]].forEach(([u0, v0, u1, v1]) => {
            const p = at(u0, v0);
            const q = at(u1, v1);
            c.moveTo(p[0], p[1]);
            c.lineTo(q[0], q[1]);
          });
          c.stroke();
        } else {
          const v = b.h > 1.5 ? [0.68, 0.82] : [0.5, 0.72];
          quad([b.x0 + 0.12, y - 0.01, z0 + b.h * v[0]], [b.x1 - 0.12, y - 0.01, z0 + b.h * v[0]], [b.x1 - 0.12, y - 0.01, z0 + b.h * v[1]], [b.x0 + 0.12, y - 0.01, z0 + b.h * v[1]], look.band, null);
          if (b.h > 1.5) {
            line(at(0.5, 0.04), at(0.5, 0.64), col[2], 1);
            line(at(0.04, 0.34), at(0.96, 0.34), col[2], 1);
          }
        }
        // riga di luce sullo spigolo
        line(at(0.03, 0.97), at(0.97, 0.97), "rgba(255, 255, 255, 0.55)", 1);
      }
      c.restore();
    }

    // Blocchi e corridori insieme, dal più lontano al più vicino
    function scene(runners, drawRunner, who) {
      const map = K.map();
      const giant = root.CORSA_GIGANTI && root.CORSA_GIGANTI.draw(c, id, map, P, K.clock());
      platform();
      posts();
      if (giant) root.CORSA_GIGANTI.portal(c, id, giant, K.clock());
      const cam = K.cam();
      const items = map.blocks.filter((b) => !b.broken).map((b) => ({ key: b.y, side: Math.abs((b.x0 + b.x1) / 2 - cam.x), draw: () => block(b, who) }));
      runners.forEach((r) => {
        // chi sta in piedi su un blocco va disegnato dopo di lui
        const under = map.blocks.find((b) => !b.broken && r.z >= b.h - 0.6 && r.x > b.x0 - 0.3 && r.x < b.x1 + 0.3 && r.y > b.y - 0.3 && r.y < b.y + map.deep + 0.3);
        items.push({ key: under ? under.y - 0.01 : r.y, side: 0, draw: () => drawRunner(r) });
      });
      items.sort((a, b) => b.key - a.key || b.side - a.side).forEach((item) => item.draw());
    }

    return { backdrop, below, scene, haze: heaven ? "255, 236, 200" : "242, 106, 20" };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = { make };
})(typeof window !== "undefined" ? window : globalThis);
