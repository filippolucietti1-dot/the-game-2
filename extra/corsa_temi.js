// ==========================================
// EXTRA/CORSA_TEMI.JS - Il vestito delle piste di Vallà, Vedelago e Riese
// Ogni tema dice com'è il cielo, cosa c'è di sotto, di che colore è la strada e come si
// disegnano gli ostacoli. Quello che non dice resta come al Colosseo (minigame_corsa.js).
// K = gli attrezzi di disegno che passa il gioco (vedi minigame_corsa.js)
// ==========================================
(function () {
  window.CORSA_TEMI = function (K) {
    const { c, P, line, poly, block, slab, ground, A, M, W, H, HOR, TAU, INK, GOLD } = K;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const oval = (p, rx, ry, color) => A.ellipse(c, p[0], p[1], rx * p[2], ry * p[2], color);
    const blink = (speed) => Math.floor(K.clock() * speed) % 2 === 0;

    function sky(top, mid, low) {
      const g = c.createLinearGradient(0, -10, 0, HOR);
      g.addColorStop(0, top);
      g.addColorStop(0.6, mid);
      g.addColorStop(1, low);
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, HOR + 12);
    }

    function plain(stops) {
      const g = c.createLinearGradient(0, HOR, 0, H);
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
      c.fillStyle = g;
      c.fillRect(-10, HOR, W + 20, H - HOR + 10);
    }

    // Macchie sparse sul fondo (campi, rocce, croste di lava), in prospettiva
    function patches(depth, step, color, draw) {
      const cam = K.cam();
      const first = Math.floor((cam.y + 5) / step);
      const column = Math.round(cam.x / 4.2);
      for (let i = first; i < first + 18; i++) {
        for (let k = column - 4; k <= column + 4; k++) {
          const x = k * 4.2 + ((i * 1.9) % 4);
          const p = P(x, i * step, depth);
          if (p[1] > H + 10) continue;
          draw(p, i, k, color);
        }
      }
    }

    // Profilo di colline o rocce all'orizzonte, che scorre piano
    function ridge(points, color, shift) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-60, HOR + 2);
      points.forEach(([x, y]) => c.lineTo(x - shift, HOR - y));
      c.lineTo(W + 60, HOR + 2);
      c.fill();
    }

    // Corpo di una bestiola di profilo
    function critter(x, y, dir, t, body, head, extra) {
      const s = P(x, y, 0)[2];
      const at = (dx, z) => P(x + dx * dir, y, z);
      ground(x, y, 0.8, "rgba(30, 15, 10, 0.3)");
      [-0.45, -0.2, 0.3, 0.55].forEach((dx, i) => line(at(dx, 0.5), at(dx + Math.sin(t * 12 + i * 1.6) * 0.18, 0.02), body, Math.max(1, 0.15 * s)));
      oval(at(0, 0.66), 0.66, 0.34, body);
      oval(at(0.66, 0.98), 0.32, 0.3, head);
      if (extra) extra(at, s);
    }

    // ----------------------------------------
    // VALLÀ
    // ----------------------------------------
    const CARS = ["#e5383b", "#4cc9f0", "#ffd166", "#f8f9fa", "#06d6a0", "#9d4edd"];

    function car(lane, x) {
      const s = P(x, lane.y, 0)[2];
      const dir = Math.sign(lane.speed);
      const at = (dx, z) => P(x + dx * dir, lane.y, z);
      ground(x, lane.y, 1.6, "rgba(10, 10, 20, 0.35)");
      const tractor = lane.kind === "trattore";
      const color = tractor ? "#c1121f" : CARS[Math.abs(Math.round(lane.y * 7 + lane.offset)) % CARS.length];
      if (tractor) {
        poly([at(-0.4, 0.6), at(-0.4, 1.35), at(1.5, 1.25), at(1.6, 0.6)], color);
        poly([at(-1.1, 1.2), at(-1.1, 2.3), at(0, 2.3), at(0.2, 1.2)], "#2b2d42");
        line(at(-1.25, 2.3), at(0.15, 2.3), color, 0.18 * s);
        line(at(1, 1.25), at(1, 1.9), "#2b2d42", 0.14 * s);
        [[-0.85, 0.72, 0.72], [1.15, 0.42, 0.42]].forEach(([dx, z, r]) => {
          oval(at(dx, z), r, r, INK);
          oval(at(dx, z), r * 0.5, r * 0.5, GOLD);
        });
      } else {
        poly([at(-1.35, 0.35), at(-1.35, 0.95), at(-0.8, 1), at(-0.45, 1.5), at(0.5, 1.5), at(0.9, 0.98), at(1.35, 0.85), at(1.35, 0.35)], color);
        poly([at(-0.68, 1.02), at(-0.4, 1.4), at(-0.02, 1.4), at(-0.02, 1.02)], "#bfe6f5");
        poly([at(0.1, 1.02), at(0.1, 1.4), at(0.46, 1.4), at(0.76, 1.02)], "#bfe6f5");
        line(at(-1.35, 0.62), at(1.35, 0.6), "rgba(0, 0, 0, 0.25)", Math.max(1, 0.07 * s));
        [-0.82, 0.85].forEach((dx) => {
          oval(at(dx, 0.34), 0.34, 0.34, INK);
          oval(at(dx, 0.34), 0.15, 0.15, "#cfd6de");
        });
        oval(at(1.34, 0.68), 0.1, 0.13, "#fff3b0");
      }
    }

    function dog(l, x, i) {
      const dark = i % 2 === 0;
      critter(x, l.y, l.dir, K.t() + i, dark ? "#6b4e37" : "#f1e9da", dark ? "#8a6a4a" : "#fdfcf8", (at, s) => {
        // muso, orecchie, coda
        oval(at(0.95, 0.9), 0.17, 0.13, dark ? "#d9b99b" : "#e9ddc8");
        oval(at(1.08, 0.94), 0.06, 0.06, INK);
        oval(at(0.74, 1.06), 0.05, 0.05, INK);
        line(at(0.55, 1.2), at(0.42, dark ? 0.85 : 1.5), dark ? "#3e2217" : "#d8cbb2", Math.max(1, 0.13 * s));
        line(at(-0.6, 0.8), at(-0.95, 1.2 + Math.sin(K.t() * 14 + i) * 0.12), dark ? "#6b4e37" : "#f1e9da", Math.max(1, 0.12 * s));
      });
    }

    function sheep(l, x, i) {
      const p = P(x, l.y, 0);
      ground(x, l.y, 0.9, "rgba(30, 15, 10, 0.3)");
      A.drawSprite(c, "sheep", p[0], p[1], (2.2 * p[2]) / 22, { frame: Math.floor(K.t() * 7 + i), flip: l.dir < 0 });
    }

    function bull(x, y, dir, i, size = 2.7) {
      const p = P(x, y, 0);
      ground(x, y, 1.2, "rgba(30, 15, 10, 0.35)");
      A.drawSprite(c, "bull", p[0], p[1], (size * p[2]) / 30, { frame: Math.floor(K.t() * 10 + i), flip: dir < 0 });
      const d = P(x - dir * 1.6, y, 0.3);
      A.drawDust(c, d[0], d[1], 0.7 * d[2], (K.t() * 3 + i * 0.4) % 1, 3);
    }

    function bell(h, p, s, head) {
      c.save();
      c.translate(head[0], head[1]);
      c.rotate(-p.a);
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(-1.12 * s, 0.75 * s);
      c.quadraticCurveTo(-0.7 * s, 0.45 * s, -0.62 * s, -0.35 * s);
      c.quadraticCurveTo(0, -1.2 * s, 0.62 * s, -0.35 * s);
      c.quadraticCurveTo(0.7 * s, 0.45 * s, 1.12 * s, 0.75 * s);
      c.fill();
      c.fillStyle = "#c9962f";
      c.beginPath();
      c.moveTo(-0.98 * s, 0.66 * s);
      c.quadraticCurveTo(-0.6 * s, 0.4 * s, -0.53 * s, -0.33 * s);
      c.quadraticCurveTo(0, -1.03 * s, 0.53 * s, -0.33 * s);
      c.quadraticCurveTo(0.6 * s, 0.4 * s, 0.98 * s, 0.66 * s);
      c.fill();
      c.fillStyle = "#f4d58d";
      c.fillRect(-0.36 * s, -0.45 * s, 0.14 * s, 0.9 * s);
      A.ellipse(c, 0, 0.85 * s, 0.2 * s, 0.2 * s, "#6e4a06");
      c.restore();
    }

    function balls(lane, y) {
      const z = K.map().height(lane.x, y);
      const hop = Math.abs(Math.sin(y * 1.3)) * 0.12;
      [-0.5, 0.5].forEach((dx) => {
        const p = P(lane.x + dx, y, z + 0.48 + hop);
        oval(p, 0.52, 0.52, INK);
        oval(p, 0.46, 0.46, "#f77f00");
        const g = y * 2.4 + dx;
        line([p[0] - 0.44 * p[2], p[1] + Math.sin(g) * 0.2 * p[2]], [p[0] + 0.44 * p[2], p[1] + Math.sin(g) * 0.2 * p[2]], "#3b1f0b", 1);
        line([p[0] + Math.cos(g) * 0.2 * p[2], p[1] - 0.44 * p[2]], [p[0] + Math.cos(g) * 0.2 * p[2], p[1] + 0.44 * p[2]], "#3b1f0b", 1);
      });
    }

    function pot(x, y, z) {
      const at = (dx, dz) => P(x + dx, y, z + dz);
      poly([at(-0.55, 0.55), at(0.55, 0.55), at(0.38, -0.45), at(-0.38, -0.45)], "#c1652f");
      line(at(-0.65, 0.55), at(0.65, 0.55), "#9c4a1d", Math.max(1.5, 0.2 * at(0, 0)[2]));
      [[-0.3, 0.95, "#ef476f"], [0.05, 1.15, "#ffd166"], [0.35, 0.9, "#ef476f"]].forEach(([dx, dz, color]) => {
        line(at(dx * 0.5, 0.6), at(dx, dz), "#2f6b3a", 1.5);
        oval(at(dx, dz), 0.17, 0.17, color);
      });
    }

    function jet(a, add, angle) {
      const len = a.double ? [-a.len, a.len] : [a.len];
      len.forEach((l) => {
        const parts = 9;
        for (let i = 1; i <= parts; i++) {
          const d = (l * i) / parts;
          const x = a.cx + Math.cos(angle) * d;
          const y = a.cy + Math.sin(angle) * d;
          add(y, () => {
            if (y < K.near()) return;
            const wob = Math.sin(K.t() * 18 + i) * 0.07;
            const p = P(x, y, 0.55 + wob - (i / parts) * 0.2);
            oval(p, 0.2 + i * 0.022, 0.17 + i * 0.015, "rgba(140, 215, 255, 0.8)");
            oval([p[0], p[1] - 0.06 * p[2], p[2]], 0.09, 0.07, "#e8fbff");
          });
        }
      });
      add(a.cy, () => {
        if (a.cy < K.near()) return;
        line(P(a.cx, a.cy, 0), P(a.cx, a.cy, 0.75), "#59616b", 0.4 * P(a.cx, a.cy, 0)[2]);
        oval(P(a.cx, a.cy, 0.78), 0.32, 0.2, "#cfd6de");
      });
    }

    function lamp(x, y, i) {
      if (i % 2) {
        const s = P(x, y, 0)[2];
        line(P(x, y, -4), P(x, y, 1.4), "#6b431f", 0.45 * s);
        oval(P(x, y, 2.2), 1.2, 1.05, "#2f6b3a");
        oval(P(x - 0.4, y, 2.6), 0.7, 0.6, "#40916c");
      } else {
        const s = P(x, y, 0)[2];
        line(P(x, y, -4), P(x, y, 3.2), "#2b2d42", 0.22 * s);
        oval(P(x, y, 3.35), 0.38, 0.38, "#fff3b0");
        line(P(x - 0.45, y, 3.75), P(x + 0.45, y, 3.75), "#2b2d42", Math.max(1, 0.18 * s));
      }
    }

    const valla = {
      fall: ["NEL FOSSO!", "#4cc9f0"],
      splash: "#cfeffb",
      floors: {
        stone: ["#cfd2d6", "#c1c5cb", "#878d96", "#6f757d"],
        road: ["#4a4e57", "#444851", "#2b2d42", "#24263a"],
        wood: ["#b98142", "#a9713c", "#6b431f", "#5a371a"],
        ramp: ["#d98c6a", "#c97b5a", "#8a4a30", "#76402a"]
      },
      detail(f, at, ya) {
        if (f.kind !== "road") return;
        // strisce tra le corsie
        K.map().chariots.forEach((lane) => {
          [-1.3, 1.3].forEach((d) => {
            const y = lane.y + d;
            if (y < ya || y >= f.y1) return;
            const m = at(y);
            for (let x = m.l + 0.6; x < m.r - 0.8; x += 2) line(P(x, y, m.z), P(x + 1, y, m.z), "rgba(248, 249, 250, 0.75)", Math.max(1, 0.08 * P(x, y, m.z)[2]));
          });
        });
      },
      backdrop() {
        const shift = K.cam().x * 2;
        sky("#5bb8f0", "#a8dcf5", "#f4ecc9");
        ridge([[-40, 26], [60, 46], [150, 30], [260, 50], [360, 34], [470, 48], [540, 22]], "#8fbf7a", shift * 0.5);
        for (let i = -1; i < 11; i++) {
          const x = i * 52 - shift + ((i * 17) % 11);
          const h = 18 + ((i * 13 + 40) % 17);
          c.fillStyle = ["#e9c46a", "#f1dcc0", "#e8a37a", "#d9d2c5"][(i + 8) % 4];
          c.fillRect(x, HOR - h, 40, h);
          poly([[x - 3, HOR - h], [x + 20, HOR - h - 13], [x + 43, HOR - h]], "#b5563a");
          c.fillStyle = "#3d5a73";
          for (let k = 0; k < 3; k++) c.fillRect(x + 6 + k * 12, HOR - h + 7, 5, 7);
        }
        // il campanile
        const x = 318 - shift;
        c.fillStyle = "#e9d8b4";
        c.fillRect(x, HOR - 58, 22, 58);
        poly([[x - 2, HOR - 58], [x + 11, HOR - 76], [x + 24, HOR - 58]], "#8f3b1f");
        c.fillStyle = INK;
        c.fillRect(x + 6, HOR - 50, 10, 13);
        A.ellipse(c, x + 11, HOR - 43, 3.5, 4.5, GOLD);
        A.ellipse(c, x + 11, HOR - 26, 6, 6, "#fdfcf8");
        line([x + 11, HOR - 26], [x + 11, HOR - 30], INK, 1);
        line([x + 11, HOR - 26], [x + 14, HOR - 26], INK, 1);
      },
      below() {
        plain(["#a5c77c", "#6f9e4f", "#3f6b34"]);
        patches(-4, 3.2, null, (p, i, k) => {
          c.fillStyle = (i + k) % 3 === 0 ? "rgba(201, 170, 80, 0.55)" : (i + k) % 3 === 1 ? "rgba(52, 96, 45, 0.45)" : "rgba(140, 186, 92, 0.5)";
          c.fillRect(p[0], p[1], 2.8 * p[2], Math.max(1, 0.35 * p[2]));
        });
        // i fossi, dove si cade
        K.map().water.forEach((w) => {
          block({ y0: w.y0, y1: w.y1, a0: w.x - 6, a1: w.x + 6, b0: w.x - 6, b1: w.x + 6, z0: -3.4, z1: -3.4 }, () => 0.01, "#3a86a8", "#3a86a8", "#3a86a8");
          for (let y = w.y0 + 1; y < w.y1; y += 2.4) {
            if (y < K.near() + 1) continue;
            const x = w.x + Math.sin(K.clock() * 0.9 + y) * 4;
            const p = P(x, y, -3.2);
            c.fillStyle = "rgba(210, 248, 255, 0.45)";
            c.fillRect(p[0], p[1], 1.2 * p[2], Math.max(1, 0.08 * p[2]));
            if (Math.floor(y) % 3 === 0) A.drawSprite(c, "hen", p[0] + 2 * p[2], p[1], (0.9 * p[2]) / 11, { flip: Math.cos(K.clock() * 0.9 + y) < 0 });
          }
        });
      },
      column: lamp,
      raft: ["#c99a5b", "#7a4a22", "#6b431f"],
      tile: ["#d9b98a", "#cda877", "#8a6238", "#76502c"],
      arm: jet,
      lion: (l, x, i) => (l.kind === "pecora" ? sheep(l, x, i) : dog(l, x, i)),
      chariot: car,
      lanes: false,
      hammer: bell,
      log: balls,
      rock: pot,
      ramWall: ["#f1c27d", "#c99355", "#b58048"],
      ramBody: ["#2f6b3a", "#40916c"],
      ramHead(p, r) {
        A.ellipse(c, p[0], p[1], r + 1.5, r + 1.5, INK);
        c.fillStyle = "#2f6b3a";
        c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
        c.fillStyle = "#40916c";
        c.fillRect(p[0] - r * 0.7, p[1] - r * 0.7, r * 1.4, r * 1.4);
        A.ellipse(c, p[0] + r * 0.4, p[1], r * 0.14, r * 0.14, GOLD);
      },
      spikes(q, s) {
        for (let x = q.x0 + 1; x < q.x1; x += 1.7) {
          const y = (q.y0 + q.y1) / 2;
          if (y < K.near()) return;
          const p = P(x, y, 0);
          oval(p, 0.55, 0.2, "#59616b");
          oval(p, 0.4, 0.14, s.warn && blink(9) ? "#4cc9f0" : "#3b3f4a");
          if (s.up) {
            for (let i = 0; i < 6; i++) {
              const z = i * 0.42;
              oval(P(x + Math.sin(K.t() * 20 + i) * 0.1, y, z), 0.3 - i * 0.02, 0.28, "rgba(170, 228, 255, 0.85)");
            }
          }
        }
      }
    };

    // ----------------------------------------
    // VEDELAGO
    // ----------------------------------------
    function train(lane, x) {
      const s = P(x, lane.y, 0)[2];
      const dir = Math.sign(lane.speed);
      const at = (dx, z) => P(x + dx * dir, lane.y, z);
      ground(x, lane.y, 7, "rgba(10, 5, 5, 0.35)");
      // due vagoni e la locomotiva davanti
      [[-6.4, -2.6, "#8a5a30"], [-2.3, 1.5, "#6b431f"]].forEach(([a, b, color]) => {
        poly([at(a, 0.5), at(a, 2.4), at(b, 2.4), at(b, 0.5)], color);
        line(at(a, 2.4), at(b, 2.4), INK, 0.2 * s);
        for (let k = a + 0.5; k < b - 0.6; k += 1.1) poly([at(k, 1.45), at(k, 2.05), at(k + 0.7, 2.05), at(k + 0.7, 1.45)], "#ffd98a");
      });
      poly([at(1.8, 0.5), at(1.8, 2.8), at(3.2, 2.8), at(3.2, 0.5)], "#2b2d42");
      poly([at(3.2, 0.5), at(3.2, 1.8), at(5.6, 1.8), at(5.6, 0.5)], "#1b1c2b");
      poly([at(5.6, 0.2), at(5.6, 1.1), at(6.5, 0.2)], "#c1121f");
      line(at(4.9, 1.8), at(4.9, 2.9), "#1b1c2b", 0.45 * s);
      line(at(4.6, 2.95), at(5.2, 2.95), "#c1121f", 0.22 * s);
      oval(at(5.55, 1.35), 0.22, 0.22, "#fff3b0");
      [-5.6, -3.4, -1.5, 0.7, 2.5, 3.9, 5].forEach((dx) => {
        oval(at(dx, 0.45), 0.45, 0.45, INK);
        oval(at(dx, 0.45), 0.2, 0.2, "#c1121f");
      });
      for (let i = 0; i < 4; i++) {
        const k = (K.t() * 1.6 + i / 4) % 1;
        oval(at(4.9 - k * 3, 3.1 + k * 1.8), 0.3 + k * 0.6, 0.28 + k * 0.5, `rgba(235, 230, 225, ${0.8 - k * 0.7})`);
      }
    }

    // Binari e semafori: lampeggiano quando sta per passare
    function tracks(add) {
      K.map().chariots.filter((l) => l.kind === "treno").forEach((lane) => {
        add(lane.y + 1.6, () => {
          if (lane.y - 1.5 < K.near()) return;
          const s = P(-4, lane.y, 0)[2];
          // sul canyon i binari stanno su un ponte di travi
          [[-32, -9.2], [1.2, 24]].forEach(([a, b]) => {
            for (let x = a + 1; x < b; x += 4) line(P(x, lane.y, -0.3), P(x, lane.y, -6), "#3b2414", Math.max(1, 0.3 * s));
            line(P(a, lane.y - 0.9, -0.3), P(b, lane.y - 0.9, -0.3), "#4a2f1c", Math.max(2, 0.35 * s));
          });
          for (let x = -32; x <= 24; x += 1.2) line(P(x, lane.y - 1, 0.01), P(x, lane.y + 1, 0.01), "#4a2f1c", Math.max(1, 0.3 * s));
          [-0.65, 0.65].forEach((d) => line(P(-32, lane.y + d, 0.03), P(24, lane.y + d, 0.03), "#9aa5b1", Math.max(1, 0.14 * P(0, lane.y + d, 0)[2])));
        });
        const coming = M.chariotXs(lane, K.t()).some((x) => {
          const d = (-4 - x) * Math.sign(lane.speed);
          return d > -8 && d < Math.abs(lane.speed) * 1.8;
        });
        [-10, 2].forEach((x) => add(lane.y - 1.6, () => {
          if (lane.y - 1.6 < K.near()) return;
          const s = P(x, lane.y - 1.6, 0)[2];
          line(P(x, lane.y - 1.6, 0), P(x, lane.y - 1.6, 2.3), "#2b2d42", 0.2 * s);
          oval(P(x, lane.y - 1.6, 2.5), 0.3, 0.3, coming && blink(8) ? "#ff3b3b" : "#5a2020");
        }));
      });
    }

    function tumbleweed(lane, y) {
      [-0.55, 0.55].forEach((dx) => weed(lane.x + dx, y + dx * 0.15, lane));
    }

    function weed(x, y, lane) {
      const z = K.map().height(lane.x, y);
      const p = P(x, y, z + 0.6);
      const r = 0.6 * p[2];
      ground(x, y, 0.7, "rgba(30, 15, 10, 0.3)", z);
      c.strokeStyle = "#8a6238";
      c.lineWidth = Math.max(1, r * 0.09);
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        c.ellipse(p[0], p[1], r * (0.95 - (i % 3) * 0.12), r * (0.4 + (i % 4) * 0.17), i * 0.9 + y * 2.2, 0, TAU);
        c.stroke();
      }
    }

    function dynamite(x, y, z) {
      const at = (dx, dz) => P(x + dx, y, z + dz);
      [-0.3, 0, 0.3].forEach((dx) => line(at(dx, -0.4), at(dx, 0.45), "#c1121f", 0.27 * at(0, 0)[2]));
      line(at(-0.5, 0), at(0.5, 0), "#2b2d42", Math.max(1.5, 0.16 * at(0, 0)[2]));
      line(at(0, 0.45), at(0.25, 0.9), "#d9b98a", 1.5);
      A.drawStar(c, at(0.25, 0.9)[0], at(0.25, 0.9)[1], 0.25 * at(0, 0)[2] * (blink(14) ? 1 : 0.7), GOLD);
    }

    function cactus(x, y, i) {
      const s = P(x, y, 0)[2];
      if (i % 2) {
        line(P(x, y, -4), P(x, y, 3.4), "#2f6b3a", 0.55 * s);
        line(P(x, y, 1.2), P(x - 0.9, y, 1.2), "#2f6b3a", 0.34 * s);
        line(P(x - 0.9, y, 1.2), P(x - 0.9, y, 2.4), "#2f6b3a", 0.34 * s);
        line(P(x, y, 0.4), P(x + 0.8, y, 0.4), "#40916c", 0.3 * s);
        line(P(x + 0.8, y, 0.4), P(x + 0.8, y, 1.7), "#40916c", 0.3 * s);
      } else {
        line(P(x, y, -4), P(x, y, 4), "#5a371a", 0.24 * s);
        line(P(x - 0.8, y, 3.6), P(x + 0.8, y, 3.6), "#5a371a", Math.max(1, 0.16 * s));
        oval(P(x - 0.6, y, 3.75), 0.09, 0.12, "#9fd3e0");
        oval(P(x + 0.6, y, 3.75), 0.09, 0.12, "#9fd3e0");
      }
    }

    function hangingBarrel(h, p, s, head) {
      c.save();
      c.translate(head[0], head[1]);
      c.rotate(-p.a);
      c.fillStyle = INK;
      A.roundRect(c, -0.85 * s, -0.92 * s, 1.7 * s, 1.84 * s, 0.4 * s);
      c.fill();
      c.fillStyle = "#a9692f";
      A.roundRect(c, -0.76 * s, -0.84 * s, 1.52 * s, 1.68 * s, 0.36 * s);
      c.fill();
      c.fillStyle = "#3b3f4a";
      [-0.55, 0.4].forEach((k) => c.fillRect(-0.8 * s, k * s, 1.6 * s, 0.16 * s));
      c.restore();
    }

    // Ruote di carro in cima a una stanga che gira
    function wagonWheel(a, add, angle) {
      (a.double ? [-a.len, a.len] : [a.len]).forEach((l) => {
        for (let i = 1; i <= 6; i++) {
          const at = (k) => [a.cx + Math.cos(angle) * l * k, a.cy + Math.sin(angle) * l * k];
          const p0 = at((i - 1) / 6);
          const p1 = at(i / 6);
          add((p0[1] + p1[1]) / 2, () => {
            if (Math.min(p0[1], p1[1]) < K.near()) return;
            const q = P(p0[0], p0[1], 0.55);
            line(q, P(p1[0], p1[1], 0.55), "#6b431f", 0.28 * q[2]);
          });
        }
        const x = a.cx + Math.cos(angle) * l;
        const y = a.cy + Math.sin(angle) * l;
        add(y, () => {
          if (y < K.near()) return;
          ground(x, y, 0.7, "rgba(30, 15, 10, 0.3)");
          const p = P(x, y, 0.65);
          const r = 0.68 * p[2];
          A.ellipse(c, p[0], p[1], r, r, INK);
          A.ellipse(c, p[0], p[1], r * 0.86, r * 0.86, "#b98142");
          A.ellipse(c, p[0], p[1], r * 0.62, r * 0.62, "#3d2112");
          for (let i = 0; i < 4; i++) {
            const g = (i * Math.PI) / 4 + K.t() * 7;
            line([p[0] - Math.cos(g) * r * 0.75, p[1] - Math.sin(g) * r * 0.75], [p[0] + Math.cos(g) * r * 0.75, p[1] + Math.sin(g) * r * 0.75], "#d9a566", Math.max(1, r * 0.12));
          }
          A.ellipse(c, p[0], p[1], r * 0.2, r * 0.2, "#3b3f4a");
        });
      });
      add(a.cy, () => {
        if (a.cy >= K.near()) line(P(a.cx, a.cy, 0), P(a.cx, a.cy, 0.9), "#3d2112", 0.5 * P(a.cx, a.cy, 0)[2]);
      });
    }

    const vedelago = {
      fall: ["NEL CANYON!", "#ffb35c"],
      splash: "#e8c39a",
      floors: {
        dirt: ["#d99a5b", "#cc8b4f", "#8a5327", "#76441f"],
        wood: ["#a9713c", "#9c6534", "#6b431f", "#5a371a"],
        ramp: ["#c98a55", "#b97a46", "#7a4a22", "#6a3f1c"]
      },
      backdrop() {
        const shift = K.cam().x * 2;
        sky("#5a2a6b", "#e0603f", "#ffc163");
        A.ellipse(c, 350 - shift * 0.3, HOR - 20, 22, 22, "#ffe08a");
        ridge([[-60, 20], [0, 20], [14, 48], [66, 48], [82, 16], [150, 16], [166, 36], [196, 36], [208, 12], [300, 12], [318, 56], [372, 56], [392, 20], [460, 20], [474, 40], [520, 40], [540, 14]], "#8a3b32", shift * 0.4);
        ridge([[-60, 10], [70, 14], [96, 30], [132, 30], [150, 8], [250, 6], [270, 22], [296, 22], [312, 6], [420, 10], [444, 26], [486, 26], [540, 8]], "#63282e", shift);
      },
      below() {
        plain(["#c97b4a", "#8a4a2c", "#3d1d18"]);
        patches(-6, 3, null, (p, i, k) => {
          c.fillStyle = (i + k) % 2 ? "rgba(70, 30, 20, 0.45)" : "rgba(230, 150, 90, 0.25)";
          c.fillRect(p[0], p[1], 2.4 * p[2], Math.max(1, 0.3 * p[2]));
        });
        // il torrente laggiù
        for (let y = K.cam().y + 6; y < K.cam().y + 60; y += 3) {
          const x = 3 + Math.sin(y * 0.09) * 9;
          const p = P(x, y, -7);
          c.fillStyle = "rgba(90, 170, 200, 0.55)";
          c.fillRect(p[0], p[1], 3.6 * p[2], Math.max(2, 1.2 * p[2]));
        }
      },
      column: cactus,
      extra: tracks,
      arm: wagonWheel,
      raft: ["#7b828c", "#4a4f58", "#3b3f47"],
      tile: ["#b98142", "#a9713c", "#6b431f", "#5a371a"],
      lion: (l, x, i) => bull(x, l.y, l.dir, i),
      chariot: (lane, x) => (lane.kind === "treno" ? train(lane, x) : bull(x, lane.y, Math.sign(lane.speed), lane.offset, 3)),
      lanes: false,
      hammer: hangingBarrel,
      log: tumbleweed,
      rock: dynamite,
      blast(p) {
        A.ellipse(c, p[0], p[1], 1.3 * p[2], 0.9 * p[2], "rgba(255, 140, 26, 0.85)");
        A.drawStar(c, p[0], p[1], 1.2 * p[2], "#ffd166");
        A.drawStar(c, p[0], p[1], 0.6 * p[2], "#fff6d5");
      },
      ramWall: ["#a9713c", "#7a4a22", "#6b431f"],
      ramBody: ["#2b2d42", "#3b3f4a"],
      ramHead(p, r) {
        A.ellipse(c, p[0], p[1], r + 1.5, r + 1.5, INK);
        A.ellipse(c, p[0], p[1], r, r, "#3b3f4a");
        A.ellipse(c, p[0], p[1], r * 0.62, r * 0.62, "#0e0f17");
        A.ellipse(c, p[0] - r * 0.45, p[1] - r * 0.45, r * 0.16, r * 0.16, "#cfd6de");
      },
      spikes(q, s) {
        for (let x = q.x0 + 0.7; x < q.x1; x += 1.25) {
          const y = (q.y0 + q.y1) / 2;
          if (y < K.near()) return;
          const p = P(x, y, 0);
          oval(p, 0.4, 0.15, s.warn && blink(9) ? "#c1121f" : "#3b2a1a");
          if (!s.up && !s.warn) continue;
          const h = s.up ? 1.15 : 0.3;
          let prev = p;
          for (let i = 1; i <= 5; i++) {
            const next = P(x + Math.sin(i * 1.7 + K.t() * 12 + x) * 0.2, y, (h * i) / 5);
            line(prev, next, i % 2 ? "#4f8a3c" : "#7fb24a", Math.max(1.5, 0.24 * p[2]));
            prev = next;
          }
          oval(prev, 0.2, 0.16, "#4f8a3c");
          if (s.up) line(prev, [prev[0] + 0.3 * p[2], prev[1] + 0.05 * p[2]], "#e5383b", 1);
        }
      }
    };

    // ----------------------------------------
    // RIESE
    // ----------------------------------------
    function fireball(p, r) {
      A.ellipse(c, p[0], p[1], r * 1.35 * p[2], r * 1.25 * p[2], "rgba(229, 56, 59, 0.55)");
      A.ellipse(c, p[0], p[1], r * p[2], r * p[2], "#ff8c1a");
      A.ellipse(c, p[0] - r * 0.2 * p[2], p[1] - r * 0.2 * p[2], r * 0.45 * p[2], r * 0.45 * p[2], "#ffe08a");
    }

    function fireChain(a, add, angle) {
      (a.double ? [-a.len, a.len] : [a.len]).forEach((l) => {
        for (let i = 1; i <= 5; i++) {
          const d = (l * i) / 5;
          const x = a.cx + Math.cos(angle) * d;
          const y = a.cy + Math.sin(angle) * d;
          add(y, () => {
            if (y >= K.near()) fireball(P(x, y, 0.42), 0.24 + Math.sin(K.t() * 16 + i) * 0.03);
          });
        }
      });
      add(a.cy, () => {
        if (a.cy < K.near()) return;
        line(P(a.cx, a.cy, 0), P(a.cx, a.cy, 1), "#3b3f4a", 0.6 * P(a.cx, a.cy, 0)[2]);
        fireball(P(a.cx, a.cy, 1.1), 0.22);
      });
    }

    function devil(l, x, i) {
      critter(x, l.y, l.dir, K.t() + i, "#a4161a", "#d62839", (at, s) => {
        [[0.5, 1.2, 0.4, 1.55], [0.82, 1.2, 0.98, 1.55]].forEach(([a, b, d, e]) => line(at(a, b), at(d, e), "#f3ead2", Math.max(1, 0.1 * s)));
        oval(at(0.76, 1.03), 0.07, 0.07, "#ffd166");
        line(at(-0.6, 0.75), at(-1.05, 1.25), "#a4161a", Math.max(1, 0.09 * s));
        poly([at(-1.2, 1.2), at(-1.05, 1.48), at(-0.9, 1.2)], "#d62839");
      });
    }

    function spikedBall(h, p, s, head) {
      for (let i = 0; i < 9; i++) {
        const g = (i * TAU) / 9 + p.a;
        poly([[head[0] + Math.cos(g - 0.22) * 0.75 * s, head[1] + Math.sin(g - 0.22) * 0.75 * s],
          [head[0] + Math.cos(g) * 1.2 * s, head[1] + Math.sin(g) * 1.2 * s],
          [head[0] + Math.cos(g + 0.22) * 0.75 * s, head[1] + Math.sin(g + 0.22) * 0.75 * s]], "#cfd6de");
      }
      A.ellipse(c, head[0], head[1], 0.88 * s, 0.88 * s, INK);
      A.ellipse(c, head[0], head[1], 0.78 * s, 0.78 * s, "#59616b");
      A.ellipse(c, head[0] - 0.25 * s, head[1] - 0.25 * s, 0.2 * s, 0.2 * s, "#9aa5b1");
    }

    // Onde di lava (da saltare) e braci
    function lava(lane, y) {
      const z = K.map().height(lane.x, y);
      if (lane.kind === "brace") {
        [-0.55, 0.55].forEach((dx) => fireball(P(lane.x + dx, y + dx * 0.15, z + 0.5), 0.52));
        return;
      }
      const x0 = lane.x - lane.w / 2;
      const n = Math.ceil(lane.w / 0.7);
      for (let i = 0; i <= n; i++) {
        const x = x0 + (i * lane.w) / n;
        const hop = Math.sin(K.t() * 9 + i * 1.8 + y) * 0.1;
        const p = P(x, y, z + 0.22 + hop);
        oval(p, 0.55, 0.42, "#c1121f");
        oval([p[0], p[1] - 0.12 * p[2], p[2]], 0.4, 0.28, "#ff8c1a");
        oval([p[0], p[1] - 0.24 * p[2], p[2]], 0.2, 0.12, "#ffe08a");
      }
    }

    function meteor(x, y, z) {
      for (let i = 3; i >= 1; i--) oval(P(x + i * 0.22, y, z + i * 0.55), 0.55 - i * 0.1, 0.55 - i * 0.1, `rgba(255, 140, 26, ${0.7 - i * 0.17})`);
      const p = P(x, y, z);
      oval(p, 0.86, 0.82, "#ff8c1a");
      oval(p, 0.68, 0.64, "#3b1f1a");
      oval([p[0] - 0.2 * p[2], p[1] - 0.2 * p[2], p[2]], 0.2, 0.16, "#8a4a3a");
    }

    function stalagmite(x, y, i) {
      const s = P(x, y, 0)[2];
      const top = i % 2 ? 3.6 : 2.2;
      poly([P(x - 0.9, y, -4), P(x, y, top), P(x + 0.9, y, -4)], "#2a1418");
      poly([P(x - 0.3, y, -4), P(x, y, top), P(x + 0.5, y, -4)], "#4a2028");
      if (i % 3 === 0) {
        const p = P(x, y, top);
        A.drawFlame(c, p[0], p[1], K.clock() + i, s / 14);
      }
    }

    const riese = {
      fall: ["FRITTO!", "#ff8c1a"],
      splash: "#ffb347",
      floors: {
        rock: ["#5a4a55", "#4f404b", "#332730", "#291f27"],
        bone: ["#c9bfae", "#b9ae9c", "#7d7264", "#6a6055"],
        grate: ["#4a4e57", "#424650", "#24263a", "#1d1e2c"],
        ramp: ["#6b5560", "#5d4953", "#3d2e36", "#32252c"]
      },
      detail(f, at, ya) {
        // crepe rosse nel basalto, sbarre nelle grate
        if (f.kind === "grate") {
          for (let y = Math.ceil(ya / 0.75) * 0.75; y < f.y1; y += 0.75) {
            const m = at(y);
            line(P(m.l, y, m.z), P(m.r, y, m.z), "#ff6b35", 1);
          }
        } else if (f.kind === "rock") {
          for (let i = 0; i < 3; i++) {
            const y = f.y0 + ((i * 1.3 + f.y0 * 0.61) % Math.max(0.5, f.y1 - f.y0 - 0.6));
            if (y < ya) continue;
            const m = at(y);
            const x = m.l + 0.6 + ((i * 2.7 + f.y0) % Math.max(1, m.r - m.l - 1.8));
            line(P(x, y, m.z), P(x + 0.5, y + 0.4, m.z), "#ff6b35", 1);
            line(P(x + 0.5, y + 0.4, m.z), P(x + 1, y + 0.2, m.z), "#ff6b35", 1);
          }
        }
      },
      backdrop() {
        const shift = K.cam().x * 2;
        sky("#14060c", "#5a0f16", "#c1361f");
        const x = 250 - shift * 0.4;
        poly([[x - 130, HOR], [x - 24, HOR - 52], [x + 24, HOR - 52], [x + 130, HOR]], "#1d0a10");
        A.ellipse(c, x, HOR - 52, 24, 5, "#ff8c1a");
        poly([[x - 6, HOR - 52], [x + 7, HOR - 52], [x + 17, HOR - 22], [x + 8, HOR - 4], [x + 6, HOR - 26]], "#ff6b35");
        for (let i = 0; i < 5; i++) {
          const k = (K.clock() * 0.2 + i / 5) % 1;
          A.ellipse(c, x + Math.sin(i * 2) * 10 + k * 26, HOR - 58 - k * 18, 8 + k * 16, 6 + k * 9, `rgba(60, 30, 36, ${0.8 - k * 0.7})`);
        }
        ridge([[-60, 14], [-10, 34], [20, 12], [66, 40], [92, 10], [140, 20], [170, 6], [330, 8], [356, 30], [386, 12], [430, 44], [470, 14], [500, 30], [540, 12]], "#2a1014", shift);
      },
      below() {
        plain(["#ffb347", "#e5491f", "#6e0f12"]);
        patches(-4, 2.8, null, (p, i, k) => {
          if ((i * 3 + k) % 4 === 0) {
            const b = (K.clock() * 0.8 + i * 0.37 + k * 0.21) % 1;
            A.ellipse(c, p[0], p[1], (0.2 + b * 0.5) * p[2], (0.1 + b * 0.22) * p[2], `rgba(255, 224, 138, ${0.9 - b * 0.8})`);
          } else {
            c.fillStyle = "rgba(60, 12, 14, 0.55)";
            c.fillRect(p[0], p[1], (1.4 + ((i + k) % 3) * 0.5) * p[2], Math.max(1, 0.3 * p[2]));
          }
        });
      },
      column: stalagmite,
      raft: ["#5a4a55", "#ff6b35", "#3d2e36"],
      tile: ["#8a7a80", "#7a6a72", "#3d2e36", "#32252c"],
      trap: ["#4a4e57", "#24263a", "#1d1e2c"],
      arm: fireChain,
      lion: devil,
      lanes: false,
      hammer: spikedBall,
      log: lava,
      rock: meteor,
      blast(p) {
        A.ellipse(c, p[0], p[1], 1.5 * p[2], 0.8 * p[2], "rgba(255, 107, 53, 0.85)");
        A.drawStar(c, p[0], p[1], 1.1 * p[2], "#ffe08a");
      },
      ramWall: ["#4a2028", "#32151b", "#290f14"],
      ramBody: ["#3b3f4a", "#59616b"],
      ramHead(p, r) {
        // il forcone
        c.strokeStyle = INK;
        [[-0.7, "#c1121f"], [0, "#c1121f"], [0.7, "#c1121f"]].forEach(([k]) => {
          line([p[0] + k * r, p[1]], [p[0] + k * r, p[1] + r * 1.1], INK, Math.max(2, r * 0.34));
          line([p[0] + k * r, p[1]], [p[0] + k * r, p[1] + r * 1.1], "#cfd6de", Math.max(1, r * 0.2));
          poly([[p[0] + k * r - r * 0.18, p[1] + r], [p[0] + k * r, p[1] + r * 1.55], [p[0] + k * r + r * 0.18, p[1] + r]], "#e5383b");
        });
        line([p[0] - r * 0.9, p[1]], [p[0] + r * 0.9, p[1]], "#9aa5b1", Math.max(2, r * 0.3));
      },
      spikes(q, s) {
        for (let x = q.x0 + 0.55; x < q.x1; x += 0.8) {
          [q.y0 + 1.5, q.y0 + 0.5].forEach((y) => {
            if (y < K.near()) return;
            const p = P(x, y, 0);
            oval(p, 0.3, 0.12, s.warn && blink(9) ? "#ffd166" : "#1a0b10");
            if (s.up) A.drawFlame(c, p[0], p[1], K.t() * 2 + x, p[2] / 11);
            else if (s.warn) A.drawFlame(c, p[0], p[1], K.t() * 2 + x, p[2] / 45);
          });
        }
      },
      jumper(j, s) {
        if (s.up) {
          fireball(P(s.x, j.y, s.z), 0.66);
          fireball(P(s.x - s.side * 0.8, j.y, s.z - 0.35), 0.3);
        } else if (s.warn) {
          const side = Math.floor(K.t() / j.period + j.phase + 1) % 2 ? -1 : 1;
          for (let i = 0; i < 3; i++) fireball(P(j.x - side * j.span * 0.5 + (i - 1) * 0.5, j.y, -2.4 + Math.abs(Math.sin(K.clock() * 9 + i)) * 1.6), 0.16);
        }
      },
      beast(q, s) {
        const x = (q.x0 + q.x1) / 2;
        const y = (q.y0 + q.y1) / 2;
        if (y < K.near()) return;
        const p = P(x, y, 0);
        const up = Math.sin(clamp(s.k / 0.75, 0, 1) * Math.PI);
        A.drawFlame(c, p[0] - 0.4 * p[2], p[1], K.t() * 2, (up * p[2]) / 9);
        A.drawFlame(c, p[0] + 0.4 * p[2], p[1], K.t() * 2 + 1, (up * p[2]) / 10);
        A.drawFlame(c, p[0], p[1], K.t() * 2 + 2, (up * p[2]) / 7);
      }
    };

    return { colosseo: {}, valla, vedelago, riese };
  };
})();
