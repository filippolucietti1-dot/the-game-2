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

    // Un colore più scuro (k < 1) o più chiaro (k > 1)
    const shade = (hex, k) => {
      const n = parseInt(hex.slice(1), 16);
      return `rgb(${[16, 8, 0].map((b) => Math.round(clamp(((n >> b) & 255) * k, 0, 255))).join(", ")})`;
    };

    // Un solido visto un po' dall'alto: profilo [dx, z] davanti, spesso "deep" metri all'indietro
    function solid(x, y, dir, profile, deep, color) {
      const face = profile.map(([dx, z]) => P(x + dx * dir, y, z));
      const back = profile.map(([dx, z]) => P(x + dx * dir, y + deep, z));
      poly(back, shade(color, 0.55));
      const low = Math.min(...profile.map((q) => q[1]));
      for (let i = 0; i < face.length; i++) {
        const j = (i + 1) % face.length;
        // il fondo non si vede mai dall'alto, e disegnarlo coprirebbe un fianco
        if (profile[i][1] === low && profile[j][1] === low) continue;
        const flat = Math.abs(profile[i][1] - profile[j][1]) < Math.abs(profile[i][0] - profile[j][0]);
        poly([face[i], face[j], back[j], back[i]], shade(color, flat ? 1.22 : 0.7));
      }
      poly(face, color);
      face.forEach((p, i) => line(p, face[(i + 1) % face.length], INK, 1));
    }

    function wheel(x, y, z, r, spin, hub = "#cfd6de") {
      const p = P(x, y, z);
      const R = r * p[2];
      A.ellipse(c, p[0], p[1], R, R, INK);
      A.ellipse(c, p[0], p[1], R * 0.72, R * 0.72, "#3b3f4a");
      A.ellipse(c, p[0], p[1], R * 0.45, R * 0.45, hub);
      for (let i = 0; i < 3; i++) {
        const g = spin + (i * TAU) / 3;
        line(p, [p[0] + Math.cos(g) * R * 0.66, p[1] + Math.sin(g) * R * 0.66], hub, Math.max(1, R * 0.14));
      }
    }

    function puffs(x, y, z, dir, color, n = 3) {
      for (let i = 0; i < n; i++) {
        const k = (K.t() * 2.2 + i / n) % 1;
        oval(P(x - dir * k * 1.3, y, z + k * 0.6), 0.14 + k * 0.3, 0.13 + k * 0.26, `rgba(${color}, ${0.6 - k * 0.55})`);
      }
    }

    // ----------------------------------------
    // VALLÀ
    // ----------------------------------------
    const CARS = ["#e5383b", "#4cc9f0", "#ffd166", "#e9edf2", "#06d6a0", "#9d4edd"];
    const MODELS = ["berlina", "furgone", "berlina", "ape"];

    function car(lane, x) {
      const dir = Math.sign(lane.speed);
      const y = lane.y - 0.45;
      const at = (dx, z) => P(x + dx * dir, y, z);
      const s = P(x, y, 0)[2];
      const spin = K.t() * Math.abs(lane.speed) * 2.4 * dir;
      const seed = Math.abs(Math.round(lane.y * 3 + lane.offset));
      const glass = "#bfe6f5";
      ground(x, lane.y, lane.kind === "trattore" ? 1.9 : 1.7, "rgba(10, 10, 20, 0.4)");
      // scie: fanno capire da che parte va
      [0.55, 0.95].forEach((z, i) => line(at(-1.7 - i * 0.2, z), at(-2.6 - i * 0.4, z), "rgba(255, 255, 255, 0.45)", 1.5));

      if (lane.kind === "trattore") {
        const red = "#c1121f";
        puffs(x + 0.95 * dir, y, 2.25, dir, "90, 90, 100");
        wheel(x - 0.85 * dir, y + 0.95, 0.78, 0.74, spin, "#c9962f");
        wheel(x + 1.15 * dir, y + 0.95, 0.46, 0.42, spin, "#c9962f");
        solid(x, y, dir, [[-0.45, 0.6], [-0.45, 1.35], [1.45, 1.25], [1.65, 1.0], [1.65, 0.6]], 0.9, red);
        for (let i = 0; i < 4; i++) line(at(1.0 + i * 0.14, 0.72), at(1.0 + i * 0.14, 1.1), "#4a0a10", Math.max(1, 0.05 * s));
        oval(at(1.62, 1.12), 0.1, 0.11, "#fff3b0");
        line(at(0.95, 1.25), at(0.95, 2.15), "#2b2d42", 0.15 * s);
        // il guidatore col cappello di paglia
        solid(x, y + 0.2, dir, [[-0.95, 1.25], [-0.95, 1.85], [-0.45, 1.85], [-0.35, 1.25]], 0.4, "#2a6f97");
        oval(at(-0.62, 2.02), 0.22, 0.22, "#e8b08f");
        oval(at(-0.62, 2.2), 0.42, 0.09, "#e9c46a");
        oval(at(-0.62, 2.3), 0.2, 0.13, "#e9c46a");
        line(at(-0.25, 1.55), at(0.02, 1.85), INK, 0.1 * s);
        // la cabina
        [-1.15, 0.15].forEach((dx) => line(at(dx, 1.3), at(dx, 2.6), "#2b2d42", 0.11 * s));
        solid(x, y - 0.05, dir, [[-1.35, 2.55], [-1.3, 2.75], [0.3, 2.75], [0.38, 2.55]], 1, red);
        // parafango e ruote davanti
        solid(x, y - 0.1, dir, [[-1.75, 0.95], [-1.45, 1.55], [-0.35, 1.55], [-0.05, 0.95], [-0.3, 0.95], [-0.55, 1.35], [-1.25, 1.35], [-1.5, 0.95]], 0.45, red);
        wheel(x - 0.9 * dir, y - 0.12, 0.78, 0.8, spin, "#ffd166");
        for (let i = 0; i < 9; i++) {
          const g = spin + (i * TAU) / 9;
          const q = P(x - 0.9 * dir, y - 0.12, 0.78);
          line([q[0] + Math.cos(g) * 0.66 * q[2], q[1] + Math.sin(g) * 0.66 * q[2]], [q[0] + Math.cos(g) * 0.82 * q[2], q[1] + Math.sin(g) * 0.82 * q[2]], "#3b3f4a", Math.max(1.5, 0.12 * q[2]));
        }
        wheel(x + 1.15 * dir, y - 0.08, 0.45, 0.45, spin * 1.6, "#ffd166");
        return;
      }

      const model = MODELS[seed % MODELS.length];
      const color = model === "ape" ? (seed % 2 ? "#4f9d69" : "#5aa9c9") : CARS[seed % CARS.length];
      puffs(x - 1.45 * dir, y, 0.4, dir, "150, 150, 160", 2);
      [-0.85, 0.85].forEach((dx) => wheel(x + dx * dir, y + 0.85, 0.36, 0.33, spin));

      if (model === "furgone") {
        solid(x, y, dir, [[-1.38, 0.35], [-1.38, 1.85], [0.55, 1.85], [0.95, 1.6], [1.38, 1.0], [1.38, 0.35]], 0.9, "#eef1f4");
        poly([at(-1.34, 0.72), at(-1.34, 1.02), at(1.34, 1.02), at(1.34, 0.72)], color);
        poly([at(0.45, 1.12), at(0.45, 1.68), at(0.86, 1.52), at(1.18, 1.12)], glass);
        oval(at(0.66, 1.3), 0.14, 0.14, "#e8b08f");
        line(at(-0.35, 0.45), at(-0.35, 1.75), "rgba(0, 0, 0, 0.3)", 1);
        line(at(0.35, 0.45), at(0.35, 1.75), "rgba(0, 0, 0, 0.3)", 1);
        oval(at(-0.82, 1.45), 0.2, 0.2, color);
      } else if (model === "ape") {
        // cassone con le cassette dell'uva
        solid(x, y, dir, [[-1.35, 0.55], [-1.35, 1.0], [0.1, 1.0], [0.1, 0.55]], 0.85, color);
        [[-1.2, "#a9692f"], [-0.55, "#8a5a30"]].forEach(([dx, wood]) => {
          solid(x + dx * dir, y + 0.12, dir, [[0, 1.0], [0, 1.35], [0.52, 1.35], [0.52, 1.0]], 0.5, wood);
          [0.12, 0.27, 0.42].forEach((k) => oval(at(dx + k, 1.43), 0.11, 0.1, "#6a2c91"));
        });
        solid(x, y - 0.02, dir, [[0.18, 0.4], [0.18, 1.72], [0.75, 1.78], [1.08, 1.45], [1.3, 0.85], [1.3, 0.4]], 0.9, color);
        poly([at(0.34, 1.08), at(0.34, 1.6), at(0.72, 1.62), at(0.98, 1.36), at(1.08, 1.08)], glass);
        oval(at(0.62, 1.28), 0.16, 0.17, "#e8b08f");
        oval(at(0.62, 1.46), 0.19, 0.09, "#3a5a40");
        oval(at(1.28, 0.75), 0.09, 0.11, "#fff3b0");
      } else {
        solid(x, y, dir, [[-1.38, 0.32], [-1.38, 0.98], [-0.95, 1.04], [0.85, 1.04], [1.38, 0.84], [1.38, 0.32]], 0.9, color);
        solid(x, y + 0.06, dir, [[-0.95, 1.04], [-0.55, 1.6], [0.42, 1.6], [0.95, 1.04]], 0.76, color);
        poly([at(-0.74, 1.09), at(-0.46, 1.48), at(-0.05, 1.48), at(-0.05, 1.09)], glass);
        poly([at(0.07, 1.09), at(0.07, 1.48), at(0.38, 1.48), at(0.72, 1.09)], glass);
        line(at(-0.62, 1.16), at(-0.4, 1.42), "#ffffff", 1);
        oval(at(0.3, 1.22), 0.14, 0.14, "#e8b08f");
        line(at(0.02, 0.42), at(0.02, 1.02), "rgba(0, 0, 0, 0.3)", 1);
        line(at(-0.3, 0.86), at(-0.08, 0.86), INK, 1.5);
        line(at(-1.34, 0.64), at(1.34, 0.62), shade(color, 1.35), Math.max(1, 0.06 * s));
      }
      // fari, paraurti e ruote davanti
      line(at(1.4, 0.36), at(1.4, 0.56), "#cfd6de", 0.14 * s);
      line(at(-1.4, 0.36), at(-1.4, 0.56), "#cfd6de", 0.14 * s);
      oval(at(1.34, 0.72), 0.1, 0.13, "#fff3b0");
      oval(at(-1.34, 0.76), 0.08, 0.13, "#ff3b3b");
      [-0.85, 0.85].forEach((dx) => wheel(x + dx * dir, y - 0.04, 0.37, 0.37, spin));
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
      // il batacchio che spunta sotto, e l'anello a cui è appesa
      A.ellipse(c, 0, 0.93 * s, 0.24 * s, 0.24 * s, INK);
      A.ellipse(c, 0, 0.93 * s, 0.17 * s, 0.17 * s, "#8a6420");
      A.ellipse(c, -0.05 * s, 0.88 * s, 0.05 * s, 0.05 * s, "#e0b860");
      c.strokeStyle = INK;
      c.lineWidth = 0.3 * s;
      c.beginPath();
      c.arc(0, -0.88 * s, 0.24 * s, 0, TAU);
      c.stroke();
      c.strokeStyle = "#c9962f";
      c.lineWidth = 0.14 * s;
      c.stroke();
      // il corpo di bronzo, più chiaro da una parte
      const shape = () => {
        c.beginPath();
        c.moveTo(-1.05 * s, 0.68 * s);
        c.bezierCurveTo(-0.62 * s, 0.42 * s, -0.66 * s, -0.12 * s, -0.55 * s, -0.42 * s);
        c.bezierCurveTo(-0.42 * s, -0.98 * s, 0.42 * s, -0.98 * s, 0.55 * s, -0.42 * s);
        c.bezierCurveTo(0.66 * s, -0.12 * s, 0.62 * s, 0.42 * s, 1.05 * s, 0.68 * s);
        c.quadraticCurveTo(0, 0.98 * s, -1.05 * s, 0.68 * s);
        c.closePath();
      };
      const metal = c.createLinearGradient(-s, 0, s, 0);
      metal.addColorStop(0, "#a87618");
      metal.addColorStop(0.28, "#f3cd68");
      metal.addColorStop(0.55, "#cf9b31");
      metal.addColorStop(1, "#7d540c");
      shape();
      c.fillStyle = metal;
      c.fill();
      // le fasce in rilievo e il bordo
      c.save();
      c.clip();
      [[-0.34, 0.07], [-0.21, 0.04], [0.36, 0.05]].forEach(([y, w]) => {
        c.strokeStyle = "rgba(90, 56, 4, 0.75)";
        c.lineWidth = w * s;
        c.beginPath();
        c.moveTo(-1.1 * s, y * s);
        c.quadraticCurveTo(0, (y + 0.17) * s, 1.1 * s, y * s);
        c.stroke();
        c.strokeStyle = "rgba(255, 232, 160, 0.7)";
        c.lineWidth = Math.max(1, 0.025 * s);
        c.beginPath();
        c.moveTo(-1.1 * s, (y - w / 2 - 0.02) * s);
        c.quadraticCurveTo(0, (y + 0.15 - w / 2) * s, 1.1 * s, (y - w / 2 - 0.02) * s);
        c.stroke();
      });
      c.strokeStyle = "#8a5c0e";
      c.lineWidth = 0.22 * s;
      c.beginPath();
      c.moveTo(-1.1 * s, 0.68 * s);
      c.quadraticCurveTo(0, 0.98 * s, 1.1 * s, 0.68 * s);
      c.stroke();
      c.restore();
      shape();
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1, 0.09 * s);
      c.stroke();
      c.strokeStyle = "rgba(255, 244, 200, 0.85)";
      c.lineWidth = Math.max(1, 0.1 * s);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(-0.3 * s, -0.56 * s);
      c.quadraticCurveTo(-0.43 * s, -0.1 * s, -0.47 * s, 0.16 * s);
      c.stroke();
      c.lineCap = "butt";
      c.restore();
    }

    // Pallone da basket: una sfera vera, con le cuciture che girano mentre rotola
    function basketball(p, R, spin) {
      const [px, py] = p;
      const r = R * p[2];
      const lit = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.08, px - r * 0.1, py - r * 0.1, r * 1.15);
      lit.addColorStop(0, "#ffc06a");
      lit.addColorStop(0.45, "#ee7b1d");
      lit.addColorStop(1, "#8f350a");
      c.fillStyle = lit;
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
      const cos = Math.cos(spin);
      const sin = Math.sin(spin);
      c.strokeStyle = "#2a1206";
      c.lineWidth = Math.max(0.8, r * 0.085);
      // ogni cucitura è un giro di punti sulla sfera: si disegna solo la parte verso di noi
      const seam = (point) => {
        c.beginPath();
        let pen = false;
        for (let i = 0; i <= 36; i++) {
          const [x, y, z] = point((i / 36) * TAU);
          if (y * cos - z * sin > 0.04) {
            pen = false;
            continue;
          }
          const X = px + x * r;
          const Y = py - (y * sin + z * cos) * r;
          if (pen) c.lineTo(X, Y);
          else c.moveTo(X, Y);
          pen = true;
        }
        c.stroke();
      };
      seam((a) => [0, Math.cos(a), Math.sin(a)]);
      seam((a) => [Math.cos(a), Math.sin(a), 0]);
      [-1, 1].forEach((side) => seam((a) => {
        const x = side * (0.56 + 0.24 * Math.cos(2 * a));
        const k = Math.sqrt(1 - x * x);
        return [x, Math.cos(a) * k, Math.sin(a) * k];
      }));
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1, r * 0.1);
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.stroke();
      A.ellipse(c, px - r * 0.38, py - r * 0.46, r * 0.2, r * 0.13, "rgba(255, 244, 220, 0.75)");
    }

    function balls(lane, y) {
      const z = K.map().height(lane.x, y);
      [-0.52, 0.52].forEach((dx, i) => {
        const hop = Math.abs(Math.sin(y * 1.3 + i * 1.4)) * 0.16;
        ground(lane.x + dx, y, 0.5 - hop * 0.6, "rgba(40, 14, 4, 0.35)");
        basketball(P(lane.x + dx, y, z + 0.5 + hop), 0.5, -y * 1.7 + i * 2.1);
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

    function tree(x, y, i) {
      const s = P(x, y, 0)[2];
      line(P(x, y, -4), P(x, y, 1.5), INK, 0.62 * s);
      line(P(x, y, -4), P(x, y, 1.5), "#6b431f", 0.48 * s);
      line(P(x - 0.1, y, -3.8), P(x - 0.1, y, 1.3), "#8a5a30", 0.14 * s);
      const balls = [[0, 2.2, 1.3], [-0.75, 1.75, 0.85], [0.8, 1.85, 0.9], [-0.25, 2.95, 0.9]];
      balls.forEach(([dx, z, r]) => oval(P(x + dx, y, z), r + 0.1, r * 0.9 + 0.1, INK));
      balls.forEach(([dx, z, r]) => oval(P(x + dx, y, z), r, r * 0.9, "#2f6b3a"));
      balls.forEach(([dx, z, r]) => oval(P(x + dx - r * 0.2, y, z + r * 0.22), r * 0.68, r * 0.58, "#40916c"));
      balls.forEach(([dx, z, r]) => oval(P(x + dx - r * 0.34, y, z + r * 0.38), r * 0.28, r * 0.22, "#74c69d"));
      if (i % 2) [[-0.5, 2.1], [0.55, 2.5], [0.2, 1.7], [-0.1, 2.9]].forEach(([dx, z]) => oval(P(x + dx, y, z), 0.13, 0.13, "#e5383b"));
    }

    function house(x, y, i) {
      const wall = ["#e9c46a", "#f1dcc0", "#e8a37a", "#cfe0c3"][i % 4];
      const deep = 2.4;
      // il fianco che si vede è quello dalla parte della telecamera
      const cam = K.cam().x;
      const side = cam > x + 1.6 ? 1 : cam < x - 1.6 ? -1 : 0;
      const face = (points, fill) => {
        poly(points, fill);
        points.forEach((p, k) => line(p, points[(k + 1) % points.length], INK, 1));
      };
      // una finestra su un muro: "at" dice dov'è il punto (largo u, alto v) su quel muro
      const pane = (at, lit) => {
        face([at(0, 0), at(0, 0.95), at(0.8, 0.95), at(0.8, 0)], "#2a2233");
        poly([at(0.09, 0.08), at(0.09, 0.87), at(0.71, 0.87), at(0.71, 0.08)], lit ? "#ffd166" : "#5b84a6");
        line(at(0.4, 0.02), at(0.4, 0.93), "#fdf3d3", 1);
        line(at(-0.07, -0.05), at(0.87, -0.05), "#2f6b3a", Math.max(1.5, 0.14 * P(x, y, 0)[2]));
      };
      const roof = (dir) => face([P(x, y - 0.1, 2.75), P(x, y + deep, 2.75), P(x + dir * 1.9, y + deep, 1.3), P(x + dir * 1.9, y - 0.1, 1.3)], dir === side ? "#cf5f43" : "#a44f36");
      face([P(x - 1.6, y + deep, -4), P(x - 1.6, y + deep, 1.3), P(x + 1.6, y + deep, 1.3), P(x + 1.6, y + deep, -4)], shade(wall, 0.55));
      roof(side ? -side : -1);
      if (side) {
        const sx = x + side * 1.6;
        face([P(sx, y, -4), P(sx, y, 1.3), P(sx, y + deep, 1.3), P(sx, y + deep, -4)], shade(wall, 0.76));
        [-0.2, -2.1].forEach((z, k) => pane((u, v) => P(sx, y + 0.8 + u, z + v), (i + k) % 3 === 1));
      }
      roof(side || 1);
      face([P(x - 1.6, y, -4), P(x - 1.6, y, 1.3), P(x + 1.6, y, 1.3), P(x + 1.6, y, -4)], wall);
      face([P(x - 1.9, y - 0.1, 1.3), P(x, y - 0.1, 2.75), P(x + 1.9, y - 0.1, 1.3)], "#b5563a");
      line(P(x - 0.9, y - 0.12, 1.95), P(x + 0.9, y - 0.12, 1.95), "rgba(0, 0, 0, 0.2)", 1);
      solid(x + 0.7, y + 0.6, 1, [[0, 1.9], [0, 3], [0.45, 3], [0.45, 1.9]], 0.4, "#8f3b1f");
      [[-1.15, -0.2], [0.35, -0.2], [-1.15, -2.1], [0.35, -2.1]].forEach(([dx, z], k) => pane((u, v) => P(x + dx + u, y - 0.02, z + v), (i + k) % 3 === 0));
    }

    function lamp(x, y) {
      const s = P(x, y, 0)[2];
      line(P(x, y, -4), P(x, y, 3.2), INK, 0.3 * s);
      line(P(x, y, -4), P(x, y, 3.2), "#3d405b", 0.18 * s);
      oval(P(x, y, 3.35), 0.85, 0.8, "rgba(255, 243, 176, 0.25)");
      oval(P(x, y, 3.35), 0.42, 0.42, INK);
      oval(P(x, y, 3.35), 0.33, 0.33, "#fff3b0");
      poly([P(x - 0.55, y, 3.65), P(x, y, 4.05), P(x + 0.55, y, 3.65)], "#3d405b");
    }

    // Ai lati della strada si alternano case, alberi e lampioni
    function street(x, y, i) {
      const kind = (i + (x > K.map().pathX(y) ? 2 : 0)) % 4;
      if (kind === 0) house(x < K.map().pathX(y) ? x - 1.4 : x + 1.4, y, i);
      else if (kind === 2) lamp(x, y);
      else tree(x, y, i + kind);
    }

    // Nuvole che passano
    function clouds(colors, speed, list) {
      list.forEach(([x, y, r], i) => {
        const cx = ((x + K.clock() * speed - K.cam().x * 0.8) % 560 + 560) % 560 - 40;
        [[0, 0, 1], [-0.9, 0.2, 0.65], [0.95, 0.22, 0.7], [0.25, -0.35, 0.7]].forEach(([dx, dy, k]) => {
          A.ellipse(c, cx + dx * r, y + dy * r + 2, r * k, r * k * 0.55, colors[1]);
        });
        [[0, 0, 1], [-0.9, 0.2, 0.65], [0.95, 0.22, 0.7], [0.25, -0.35, 0.7]].forEach(([dx, dy, k]) => {
          A.ellipse(c, cx + dx * r, y + dy * r, r * k, r * k * 0.55, colors[0]);
        });
      });
    }

    // ---- il gran finale: il Bottiglione sul sagrato ----
    function cork(x, y, z, turn) {
      const p = P(x, y, z);
      const u = p[2];
      c.save();
      c.translate(p[0], p[1]);
      c.rotate(turn);
      const shape = () => {
        c.beginPath();
        c.moveTo(-0.55 * u, 0.62 * u);
        c.lineTo(-0.5 * u, -0.05 * u);
        c.bezierCurveTo(-1.02 * u, -0.1 * u, -0.86 * u, -0.72 * u, 0, -0.72 * u);
        c.bezierCurveTo(0.86 * u, -0.72 * u, 1.02 * u, -0.1 * u, 0.5 * u, -0.05 * u);
        c.lineTo(0.55 * u, 0.62 * u);
        c.quadraticCurveTo(0, 0.82 * u, -0.55 * u, 0.62 * u);
        c.closePath();
      };
      const lit = c.createLinearGradient(-0.9 * u, 0, 0.9 * u, 0);
      lit.addColorStop(0, "#c08a4c");
      lit.addColorStop(0.35, "#f0cc8e");
      lit.addColorStop(1, "#94602c");
      shape();
      c.fillStyle = lit;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1, 0.1 * u);
      c.stroke();
      // i buchetti del sughero e il filo d'oro
      [[-0.28, 0.2], [0.18, 0.42], [0.3, 0.08], [-0.45, -0.38], [0.42, -0.34], [-0.1, 0.52]].forEach(([dx, dy]) => A.ellipse(c, dx * u, dy * u, 0.07 * u, 0.05 * u, "#8a5a2a"));
      c.strokeStyle = GOLD;
      c.lineWidth = Math.max(1, 0.08 * u);
      c.beginPath();
      c.moveTo(-0.66 * u, -0.42 * u);
      c.quadraticCurveTo(0, -0.22 * u, 0.66 * u, -0.42 * u);
      c.moveTo(-0.22 * u, -0.7 * u);
      c.lineTo(-0.3 * u, -0.04 * u);
      c.moveTo(0.22 * u, -0.7 * u);
      c.lineTo(0.3 * u, -0.04 * u);
      c.stroke();
      c.restore();
    }

    // Onda di schiuma: bolle una vicino all'altra, alte quanto la botta
    function foam(x0, x1, y, seed) {
      const t = K.clock();
      // il velo di vino sotto le bolle
      if (y - 0.6 > K.near()) poly([P(x0, y - 0.55, 0.02), P(x0, y + 0.6, 0.02), P(x1, y + 0.6, 0.02), P(x1, y - 0.55, 0.02)], "rgba(247, 222, 130, 0.7)");
      // bolle di tutte le misure, fitte: prima quelle dietro e più alte
      [[0.35, 0.44, 0.36, "#f3dc9a"], [0.05, 0.26, 0.3, "#fbeebc"], [-0.3, 0.1, 0.22, "#fffaea"]].forEach(([dy, z, size, color], row) => {
        for (let x = x0 + 0.2 + row * 0.13, i = 0; x < x1 - 0.1; x += size * 1.25, i++) {
          const n = (i * 13 + row * 7 + seed * 3) % 7;
          const big = size * (0.7 + n * 0.11);
          const p = P(x, y + dy, z + Math.sin(t * 11 + i * 2.1 + row) * 0.07 + (n % 3) * 0.04);
          oval(p, big + 0.035, big * 0.85 + 0.035, "rgba(160, 118, 30, 0.55)");
          oval(p, big, big * 0.85, color);
          if (n > 2) oval(P(x - big * 0.3, y + dy, z + big * 0.35), big * 0.26, big * 0.22, "#ffffff");
        }
      });
      // goccioline che schizzano
      for (let i = 0; i < 9; i++) {
        const k = (t * 2.3 + i * 0.37 + seed * 0.2) % 1;
        oval(P(x0 + 0.6 + i * ((x1 - x0 - 1.2) / 8), y, 0.55 + Math.sin(k * Math.PI) * 0.45), 0.09, 0.09, `rgba(255, 250, 225, ${1 - k})`);
      }
    }

    const STAND = 2.6;      // quanto è alto il palco della bottiglia

    // La bottiglia gigante: si inclina verso la corsia che sta per colpire e trema prima di stappare
    function bottle(f, aim, shake) {
      const base = P(f.x, f.bottle, STAND);
      const u = base[2];
      ground(f.x, f.bottle, 2.6, "rgba(30, 15, 10, 0.4)");
      // il palco di assi che la tiene alta sopra lo striscione d'arrivo
      const at = (dx, z) => P(f.x + dx, f.bottle, z);
      [-2, 0, 2].forEach((dx) => line(at(dx, 0), at(dx, STAND), "#5a371a", 0.45 * u));
      line(at(-2, 0.2), at(0, STAND - 0.3), "#6b431f", 0.22 * u);
      line(at(0, STAND - 0.3), at(2, 0.2), "#6b431f", 0.22 * u);
      line(at(-2.4, STAND - 0.15), at(2.4, STAND - 0.15), INK, 0.62 * u);
      line(at(-2.35, STAND - 0.15), at(2.35, STAND - 0.15), "#a9713c", 0.46 * u);
      c.save();
      c.translate(base[0] + Math.sin(K.clock() * 60) * shake * 0.12 * u, base[1]);
      c.rotate(aim);
      const body = () => {
        c.beginPath();
        c.moveTo(-1.7 * u, 0);
        c.lineTo(-1.7 * u, -3.6 * u);
        c.bezierCurveTo(-1.7 * u, -4.7 * u, -0.58 * u, -4.7 * u, -0.56 * u, -5.7 * u);
        c.lineTo(-0.56 * u, -6.7 * u);
        c.lineTo(0.56 * u, -6.7 * u);
        c.lineTo(0.56 * u, -5.7 * u);
        c.bezierCurveTo(0.58 * u, -4.7 * u, 1.7 * u, -4.7 * u, 1.7 * u, -3.6 * u);
        c.lineTo(1.7 * u, 0);
        c.quadraticCurveTo(0, 0.45 * u, -1.7 * u, 0);
        c.closePath();
      };
      const glass = c.createLinearGradient(-1.7 * u, 0, 1.7 * u, 0);
      glass.addColorStop(0, "#1d4a2a");
      glass.addColorStop(0.3, "#4f9a58");
      glass.addColorStop(0.55, "#2f6b3a");
      glass.addColorStop(1, "#14321d");
      body();
      c.fillStyle = glass;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1, 0.14 * u);
      c.stroke();
      // stagnola d'oro sul collo
      c.fillStyle = GOLD;
      c.fillRect(-0.56 * u, -6.7 * u, 1.12 * u, 1.05 * u);
      c.fillStyle = "#c9962f";
      c.fillRect(0.2 * u, -6.7 * u, 0.36 * u, 1.05 * u);
      c.fillRect(-0.56 * u, -5.78 * u, 1.12 * u, 0.13 * u);
      A.ellipse(c, 0, -6.72 * u, 0.62 * u, 0.2 * u, INK);
      A.ellipse(c, 0, -6.74 * u, 0.5 * u, 0.13 * u, "#3a2410");
      // l'etichetta
      c.fillStyle = "#fdf3d3";
      c.fillRect(-1.62 * u, -3 * u, 3.24 * u, 1.9 * u);
      c.fillStyle = "#c1121f";
      c.fillRect(-1.62 * u, -2.92 * u, 3.24 * u, 0.14 * u);
      c.fillRect(-1.62 * u, -1.32 * u, 3.24 * u, 0.14 * u);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = INK;
      c.font = `bold ${Math.max(5, 0.62 * u)}px monospace`;
      c.fillText("PROSECCO", 0, -2.38 * u);
      c.fillStyle = "#c1121f";
      c.font = `bold ${Math.max(4, 0.46 * u)}px monospace`;
      c.fillText("DI VALLÀ", 0, -1.7 * u);
      // riflesso sul vetro
      c.fillStyle = "rgba(220, 255, 220, 0.4)";
      c.fillRect(-1.3 * u, -3.55 * u, 0.22 * u, 0.45 * u);
      c.fillRect(-1.3 * u, -1.0 * u, 0.22 * u, 0.8 * u);
      // il tappo nel collo, che si gonfia prima del botto
      if (shake > 0) {
        const out = shake * 0.35;
        A.ellipse(c, 0, -(6.95 + out) * u, 0.55 * u, 0.36 * u, INK);
        A.ellipse(c, 0, -(6.97 + out) * u, 0.45 * u, 0.28 * u, "#e3bc7c");
      }
      c.restore();
    }

    function fizz(f, add) {
      const m = K.map();
      if (K.cam().y + 75 < f.to) return;
      const t = K.t();
      const lanes = K.M.FIZZ_LANES;
      const shots = K.M.fizzShots(f, t);
      const next = K.M.fizzNext(f, t);
      const warnFor = Math.min(0.7, f.period * 0.75);
      const warn = next.left < warnFor ? 1 - next.left / warnFor : 0;
      // avviso per terra: dove arriva il prossimo colpo
      add(f.from + 3, () => {
        if (!warn) return;
        const strip = (x0, x1, color) => {
          const y0 = Math.max(f.to, K.near());
          const y1 = m.finish;
          if (y1 > y0) poly([P(x0, y0, 0.02), P(x0, y1, 0.02), P(x1, y1, 0.02), P(x1, y0, 0.02)], color);
        };
        if (next.wave) {
          strip(f.x - 4.75, f.x + 4.75, `rgba(255, 209, 102, ${blink(9) ? 0.4 : 0.18})`);
          return;
        }
        next.lanes.forEach((i) => strip(f.x + lanes[i] - 1.2, f.x + lanes[i] + 1.2, `rgba(193, 18, 31, ${0.12 + warn * 0.3})`));
      });
      // la bottiglia, dietro l'arrivo
      const target = next.wave ? 0 : lanes[next.lanes[0]];
      add(f.bottle, () => {
        if (f.bottle < K.near()) return;
        bottle(f, next.wave ? 0 : target * 0.045, warn);
      });
      shots.forEach((s) => {
        if (s.y < K.near()) return;
        if (s.wave) {
          add(s.y, () => foam(f.x - 4.75, f.x + 4.75, s.y, s.k));
          return;
        }
        s.lanes.forEach((i) => {
          const x = f.x + lanes[i];
          add(s.y, () => {
            ground(x, s.y, 0.9, "rgba(30, 15, 10, 0.35)");
            cork(x, s.y, s.z, Math.sin(s.age * 7 + i) * 0.55);
          });
          // lo spruzzo dal collo appena stappato
          if (s.age < 0.35) add(f.bottle - 0.3, () => {
            for (let n = 0; n < 7; n++) {
              const a = (n - 3) * 0.45;
              oval(P(f.x + Math.sin(a) * (1 + s.age * 7), f.bottle - 0.3, STAND + 6.6 + Math.cos(a) * (0.6 + s.age * 5)), 0.3, 0.3, `rgba(255, 244, 200, ${0.9 - s.age * 2.4})`);
            }
          });
        });
      });
    }

    const valla = {
      fizz,
      fall: ["NEL FOSSO!", "#4cc9f0"],
      haze: "219, 235, 196",
      splash: "#cfeffb",
      floors: {
        stone: ["#cfd2d6", "#c1c5cb", "#878d96", "#6f757d"],
        road: ["#4a4e57", "#444851", "#2b2d42", "#24263a"],
        wood: ["#b98142", "#a9713c", "#6b431f", "#5a371a"],
        ramp: ["#d98c6a", "#c97b5a", "#8a4a30", "#76402a"]
      },
      detail(f, at, ya) {
        if (f.kind === "stone") {
          // le fughe del marciapiede
          for (let y = Math.ceil(ya / 1.5) * 1.5; y < f.y1; y += 1.5) {
            const m = at(y);
            line(P(m.l, y, m.z), P(m.r, y, m.z), "rgba(111, 117, 127, 0.55)", 1);
          }
          return;
        }
        if (f.kind !== "road") return;
        // le strisce pedonali dove passi tu
        const path = K.map().pathX;
        if (Math.abs(path(f.y0) - path(f.y1)) < 0.5) {
          for (let y = Math.ceil(ya / 1.1) * 1.1; y + 0.55 < f.y1; y += 1.1) {
            const mid = path(y);
            const z = at(y).z + 0.01;
            poly([P(mid - 2, y, z), P(mid + 2, y, z), P(mid + 2, y + 0.55, z), P(mid - 2, y + 0.55, z)], "rgba(248, 249, 250, 0.8)");
          }
        }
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
        sky("#4aa8e8", "#a8dcf5", "#f4ecc9");
        A.ellipse(c, 70 - shift * 0.2, 16, 13, 13, "rgba(255, 224, 138, 0.45)");
        A.ellipse(c, 70 - shift * 0.2, 16, 9, 9, "#ffe08a");
        clouds(["#ffffff", "#cfe6f2"], 3, [[140, 13, 17], [300, 24, 12], [460, 10, 15]]);
        ridge([[-40, 26], [60, 46], [150, 30], [260, 50], [360, 34], [470, 48], [540, 22]], "#8fbf7a", shift * 0.5);
        for (let i = -1; i < 11; i++) {
          const x = i * 52 - shift + ((i * 17) % 11);
          const h = 18 + ((i * 13 + 40) % 17);
          const wall = ["#e9c46a", "#f1dcc0", "#e8a37a", "#d9d2c5"][(i + 8) % 4];
          // il fianco guarda verso il centro dello schermo
          const dir = x + 20 < W / 2 ? 1 : -1;
          const edge = dir > 0 ? x + 40 : x;
          poly([[edge, HOR - h], [edge + dir * 8, HOR - h - 4], [edge + dir * 8, HOR], [edge, HOR]], shade(wall, 0.72));
          poly([[x + 20, HOR - h - 13], [x + 20 + dir * 8, HOR - h - 17], [edge + dir * 11, HOR - h - 4], [edge + dir * 3, HOR - h]], "#cf5f43");
          c.fillStyle = wall;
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
          const n = Math.abs(i * 7 + k * 3) % 5;
          const u = p[2];
          if (n === 0) {
            // ciuffi d'erba
            c.fillStyle = "#2f6b3a";
            [0, 0.3, 0.6].forEach((dx, j) => c.fillRect(p[0] + dx * u, p[1] - (j === 1 ? 0.5 : 0.32) * u, Math.max(1, 0.12 * u), (j === 1 ? 0.5 : 0.32) * u));
          } else if (n === 2) {
            // margherite e papaveri
            [[0, 0, "#fdfcf8"], [0.55, -0.14, "#ef476f"], [1.05, 0.04, "#ffd166"]].forEach(([dx, dy, color]) => {
              c.fillStyle = color;
              c.fillRect(p[0] + dx * u, p[1] + dy * u - 0.14 * u, Math.max(1.5, 0.18 * u), Math.max(1.5, 0.14 * u));
            });
          }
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
      column: street,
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
      if (i % 5 === 3) {
        // il serbatoio dell'acqua
        [-0.9, 0.9].forEach((dx) => line(P(x + dx, y, -4), P(x + dx * 0.7, y, 1.6), "#3d2112", 0.24 * s));
        line(P(x - 0.85, y, -2), P(x + 0.75, y, 0.2), "#3d2112", 0.12 * s);
        solid(x, y - 0.3, 1, [[-1.25, 1.5], [-1.25, 3.4], [1.25, 3.4], [1.25, 1.5]], 0.9, "#a9692f");
        [1.9, 2.9].forEach((z) => line(P(x - 1.25, y - 0.32, z), P(x + 1.25, y - 0.32, z), "#3b3f4a", Math.max(1, 0.12 * s)));
        solid(x, y - 0.35, 1, [[-1.45, 3.4], [0, 4.4], [1.45, 3.4]], 1, "#6b431f");
      } else if (i % 2) {
        const arms = [[[0, -4], [0, 3.4]], [[0, 1.2], [-0.9, 1.2]], [[-0.9, 1.2], [-0.9, 2.4]], [[0, 0.4], [0.8, 0.4]], [[0.8, 0.4], [0.8, 1.7]]];
        c.lineCap = "round";
        [[INK, 1.3], ["#2f6b3a", 1], ["#52b788", 0.26]].forEach(([color, k], pass) => {
          arms.forEach(([a, b], n) => {
            const w = (n === 0 ? 0.58 : 0.36) * s * k;
            const off = pass === 2 ? -0.08 : 0;
            line(P(x + a[0] + off, y, a[1]), P(x + b[0] + off, y, b[1]), color, w);
          });
        });
        c.lineCap = "butt";
        oval(P(x, y, 3.75), 0.2, 0.16, "#ef476f");
      } else {
        line(P(x, y, -4), P(x, y, 4), INK, 0.34 * s);
        line(P(x, y, -4), P(x, y, 4), "#6b431f", 0.22 * s);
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
      haze: "232, 172, 118",
      splash: "#e8c39a",
      floors: {
        dirt: ["#d99a5b", "#cc8b4f", "#8a5327", "#76441f"],
        wood: ["#a9713c", "#9c6534", "#6b431f", "#5a371a"],
        ramp: ["#c98a55", "#b97a46", "#7a4a22", "#6a3f1c"]
      },
      backdrop() {
        const shift = K.cam().x * 2;
        sky("#5a2a6b", "#e0603f", "#ffc163");
        clouds(["rgba(255, 170, 110, 0.75)", "rgba(150, 60, 90, 0.6)"], 2, [[90, 12, 20], [240, 24, 13], [450, 16, 17]]);
        A.ellipse(c, 350 - shift * 0.3, HOR - 20, 30, 30, "rgba(255, 224, 138, 0.3)");
        A.ellipse(c, 350 - shift * 0.3, HOR - 20, 22, 22, "#ffe08a");
        // gli avvoltoi
        for (let i = 0; i < 3; i++) {
          const g = K.clock() * 0.5 + i * 2.1;
          const vx = 175 - shift * 0.3 + Math.cos(g) * (34 + i * 9);
          const vy = 17 + Math.sin(g) * 6 + i * 3;
          const flap = Math.sin(K.clock() * 5 + i) * 2;
          line([vx - 5, vy - flap], [vx, vy], INK, 1.4);
          line([vx, vy], [vx + 5, vy - flap], INK, 1.4);
        }
        ridge([[-60, 20], [0, 20], [14, 48], [66, 48], [82, 16], [150, 16], [166, 36], [196, 36], [208, 12], [300, 12], [318, 56], [372, 56], [392, 20], [460, 20], [474, 40], [520, 40], [540, 14]], "#8a3b32", shift * 0.4);
        ridge([[-60, 10], [70, 14], [96, 30], [132, 30], [150, 8], [250, 6], [270, 22], [296, 22], [312, 6], [420, 10], [444, 26], [486, 26], [540, 8]], "#63282e", shift);
      },
      below() {
        plain(["#c97b4a", "#8a4a2c", "#3d1d18"]);
        patches(-6, 3, null, (p, i, k) => {
          c.fillStyle = (i + k) % 2 ? "rgba(70, 30, 20, 0.45)" : "rgba(230, 150, 90, 0.25)";
          c.fillRect(p[0], p[1], 2.4 * p[2], Math.max(1, 0.3 * p[2]));
          const n = Math.abs(i * 5 + k * 3) % 7;
          const u = p[2];
          if (n === 0) {
            // sassi
            A.ellipse(c, p[0], p[1], 0.7 * u, 0.34 * u, "#5a2c22");
            A.ellipse(c, p[0] - 0.15 * u, p[1] - 0.1 * u, 0.45 * u, 0.2 * u, "#a9603f");
          } else if (n === 3) {
            // cespugli secchi
            for (let j = -3; j <= 3; j++) line([p[0], p[1]], [p[0] + j * 0.18 * u, p[1] - (0.6 - Math.abs(j) * 0.08) * u], "#c9a45c", 1);
          }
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
      poly([P(x - 1.05, y, -4), P(x, y, top + 0.2), P(x + 1.05, y, -4)], INK);
      poly([P(x - 0.9, y, -4), P(x, y, top), P(x + 0.9, y, -4)], "#2a1418");
      poly([P(x - 0.3, y, -4), P(x, y, top), P(x + 0.5, y, -4)], "#4a2028");
      line(P(x + 0.9, y, -4), P(x, y, top), "#ff6b35", Math.max(1, 0.07 * s));
      if (i % 3 === 0) {
        const p = P(x, y, top);
        A.drawFlame(c, p[0], p[1], K.clock() + i, s / 14);
      } else if (i % 4 === 1) {
        // un teschio infilzato
        oval(P(x, y, top + 0.3), 0.42, 0.4, INK);
        oval(P(x, y, top + 0.32), 0.34, 0.32, "#e9dcc3");
        [-0.14, 0.14].forEach((dx) => oval(P(x + dx, y, top + 0.34), 0.09, 0.1, blink(2) ? "#ff3b3b" : "#3b1f1a"));
      }
    }

    // Scintille che salgono
    function embers() {
      for (let i = 0; i < 34; i++) {
        const k = (K.clock() * (0.11 + (i % 5) * 0.022) + i * 0.173) % 1;
        const x = ((i * 97.3 + Math.sin(K.clock() * 1.3 + i) * 14 - K.cam().x * 6) % W + W) % W;
        c.fillStyle = `rgba(255, ${140 + (i % 3) * 45}, 60, ${0.85 * (1 - k)})`;
        const d = i % 4 === 0 ? 2.5 : 1.5;
        c.fillRect(x, H - k * (H - 30), d, d);
      }
    }

    const riese = {
      fall: ["FRITTO!", "#ff8c1a"],
      haze: "255, 186, 104",
      air: embers,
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
          } else if ((i + k * 5) % 11 === 0) {
            A.ellipse(c, p[0], p[1], 1.1 * p[2], 0.42 * p[2], "#2a1014");
            A.ellipse(c, p[0], p[1] - 0.12 * p[2], 0.75 * p[2], 0.24 * p[2], "#4a2028");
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
