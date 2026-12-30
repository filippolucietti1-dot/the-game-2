// ==========================================
// EXTRA/CORSA_ALIENO_ARTE.JS - come si vede la finale contro l'alieno (le regole in corsa_alieno.js)
// Tutto disegnato pixel per pixel: i pezzi dell'alieno sono volumi con luce e ombra, calcolati una
// volta e tenuti da parte. Qui anche lo spazio, la piattaforma e gli effetti dei suoi attacchi.
// ==========================================
(function (root) {
  const INK = "#140a1e";
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (k) => k * k * (3 - 2 * k);
  const noise = (n) => {
    const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
    return v - Math.floor(v);
  };

  // ----------------------------------------
  // 1. IL PENNELLO A PIXEL
  // ----------------------------------------
  const COLORS = {};
  function rgb(hex) {
    if (!COLORS[hex]) COLORS[hex] = [1, 3, 5, 7].map((i) => (i < hex.length ? parseInt(hex.slice(i, i + 2), 16) : 255));
    return COLORS[hex];
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const LIGHT = [-0.48, 0.62, 0.62];

  // Un foglio in unità dell'alieno (y verso l'alto), S pixel per unità
  function sheet(x0, y0, x1, y1, S = 2) {
    const w = Math.max(1, Math.ceil((x1 - x0) * S) + 2);
    const h = Math.max(1, Math.ceil((y1 - y0) * S) + 2);
    const data = new Uint8ClampedArray(w * h * 4);
    const X = (x) => (x - x0) * S + 1;
    const Y = (y) => (y1 - y) * S + 1;
    let canvas = null;
    const put = (i, j, col) => {
      if (i < 0 || j < 0 || i >= w || j >= h) return;
      const p = (j * w + i) * 4;
      data[p] = col[0];
      data[p + 1] = col[1];
      data[p + 2] = col[2];
      data[p + 3] = col[3];
    };
    // il contorno: i pixel appena fuori da una sagoma
    function outline(mask, bx, by, bw, bh, color) {
      const col = rgb(color);
      for (let j = 0; j < bh; j++) {
        for (let i = 0; i < bw; i++) {
          if (mask[j * bw + i] > 0) continue;
          if ((i > 0 && mask[j * bw + i - 1] > 0) || (i < bw - 1 && mask[j * bw + i + 1] > 0) ||
            (j > 0 && mask[(j - 1) * bw + i] > 0) || (j < bh - 1 && mask[(j + 1) * bw + i] > 0)) put(bx + i, by + j, col);
        }
      }
    }
    const box = (left, top, right, bottom) => {
      const bx = Math.max(0, Math.floor(left) - 2);
      const by = Math.max(0, Math.floor(top) - 2);
      return [bx, by, Math.max(1, Math.min(w, Math.ceil(right) + 3) - bx), Math.max(1, Math.min(h, Math.ceil(bottom) + 3) - by)];
    };

    const api = { w, h, S, X, Y };

    // Un corpo pieno fatto di ovali [x, y, rx, ry, giro] e "salsicce" {a, b, r1, r2},
    // illuminato dall'alto a sinistra con i toni di "ramp" (dal più scuro al più chiaro)
    api.blob = function (parts, ramp, opt = {}) {
      let left = w, top = h, right = 0, bottom = 0;
      const shapes = parts.map((p) => {
        if (Array.isArray(p)) {
          const [x, y, rx, ry, rot = 0] = p;
          const s = { cx: X(x), cy: Y(y), rx: rx * S, ry: ry * S, cos: Math.cos(-rot), sin: Math.sin(-rot), depth: Math.min(rx, ry) * S };
          const r = Math.max(s.rx, s.ry);
          left = Math.min(left, s.cx - r);
          right = Math.max(right, s.cx + r);
          top = Math.min(top, s.cy - r);
          bottom = Math.max(bottom, s.cy + r);
          return s;
        }
        const s = { cap: true, ax: X(p.a[0]), ay: Y(p.a[1]), bx: X(p.b[0]), by: Y(p.b[1]), r1: p.r1 * S, r2: (p.r2 === undefined ? p.r1 : p.r2) * S };
        const r = Math.max(s.r1, s.r2);
        left = Math.min(left, s.ax - r, s.bx - r);
        right = Math.max(right, s.ax + r, s.bx + r);
        top = Math.min(top, s.ay - r, s.by - r);
        bottom = Math.max(bottom, s.ay + r, s.by + r);
        return s;
      });
      const [bx, by, bw, bh] = box(left, top, right, bottom);
      const H = new Float32Array(bw * bh);
      for (let j = 0; j < bh; j++) {
        const py = by + j + 0.5;
        for (let i = 0; i < bw; i++) {
          const px = bx + i + 0.5;
          let sum = 0;
          for (let k = 0; k < shapes.length; k++) {
            const s = shapes[k];
            let v = 0;
            if (s.cap) {
              const dx = s.bx - s.ax;
              const dy = s.by - s.ay;
              const t = clamp(((px - s.ax) * dx + (py - s.ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
              const r = s.r1 + (s.r2 - s.r1) * t;
              const d = Math.hypot(px - s.ax - dx * t, py - s.ay - dy * t) / r;
              if (d < 1) v = Math.sqrt(1 - d * d) * r;
            } else {
              const dx = px - s.cx;
              const dy = py - s.cy;
              const u = (dx * s.cos + dy * s.sin) / s.rx;
              const q = (-dx * s.sin + dy * s.cos) / s.ry;
              const d = u * u + q * q;
              if (d < 1) v = Math.sqrt(1 - d) * s.depth;
            }
            if (v > 0) sum += v * v * v * v;
          }
          if (sum > 0) H[j * bw + i] = Math.sqrt(Math.sqrt(sum));
        }
      }
      const cols = ramp.map(rgb);
      const rim = opt.rim ? rgb(opt.rim) : null;
      const last = cols.length - 1;
      for (let j = 0; j < bh; j++) {
        for (let i = 0; i < bw; i++) {
          const at = j * bw + i;
          if (H[at] <= 0) continue;
          const gx = ((i < bw - 1 ? H[at + 1] : 0) - (i > 0 ? H[at - 1] : 0)) / 2;
          const gy = ((j > 0 ? H[at - bw] : 0) - (j < bh - 1 ? H[at + bw] : 0)) / 2;
          const len = Math.sqrt(gx * gx + gy * gy + 1);
          const d = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) / len;
          const v = d + BAYER[((by + j) & 3) * 4 + ((bx + i) & 3)] * 0.13;
          let tone = v < 0.1 ? 0 : v < 0.4 ? 1 : v < 0.68 ? 2 : v < 0.93 ? 3 : 4;
          let col = cols[Math.min(last, tone)];
          // la luce di rimbalzo sul lato in ombra
          if (rim && gx < -0.9 && d < 0.22 && gy < 0.6) col = rim;
          put(bx + i, by + j, col);
        }
      }
      if (opt.edge !== false) outline(H, bx, by, bw, bh, opt.edge || INK);
      return api;
    };

    function fill(test, left, top, right, bottom, color, edge) {
      const [bx, by, bw, bh] = box(left, top, right, bottom);
      const mask = new Uint8Array(bw * bh);
      const col = rgb(color);
      for (let j = 0; j < bh; j++) {
        for (let i = 0; i < bw; i++) {
          if (!test(bx + i + 0.5, by + j + 0.5)) continue;
          mask[j * bw + i] = 1;
          put(bx + i, by + j, col);
        }
      }
      if (edge) outline(mask, bx, by, bw, bh, edge === true ? INK : edge);
      return api;
    }

    api.oval = function (x, y, rx, ry, color, edge = false, rot = 0) {
      const cx = X(x), cy = Y(y), a = rx * S, b = ry * S, cos = Math.cos(-rot), sin = Math.sin(-rot), r = Math.max(a, b);
      return fill((px, py) => {
        const dx = px - cx, dy = py - cy;
        const u = (dx * cos + dy * sin) / a, v = (-dx * sin + dy * cos) / b;
        return u * u + v * v <= 1;
      }, cx - r, cy - r, cx + r, cy + r, color, edge);
    };

    api.poly = function (points, color, edge = false) {
      const p = points.map((q) => [X(q[0]), Y(q[1])]);
      const xs = p.map((q) => q[0]);
      const ys = p.map((q) => q[1]);
      return fill((px, py) => {
        let inside = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
          if ((p[i][1] > py) !== (p[j][1] > py) && px < ((p[j][0] - p[i][0]) * (py - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
        }
        return inside;
      }, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), color, edge);
    };

    // Una riga spessa "size" pixel che passa per i punti dati
    api.line = function (points, color, size = 1) {
      const col = rgb(color);
      for (let k = 0; k < points.length - 1; k++) {
        const ax = X(points[k][0]), ay = Y(points[k][1]), bx = X(points[k + 1][0]), by = Y(points[k + 1][1]);
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
        for (let i = 0; i <= n; i++) {
          const px = Math.round(ax + ((bx - ax) * i) / n - size / 2);
          const py = Math.round(ay + ((by - ay) * i) / n - size / 2);
          for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) put(px + a, py + b, col);
        }
      }
      return api;
    };

    api.dot = function (x, y, color, size = 1) {
      const col = rgb(color);
      const px = Math.round(X(x) - size / 2);
      const py = Math.round(Y(y) - size / 2);
      for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) put(px + a, py + b, col);
      return api;
    };

    api.canvas = function () {
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const image = new ImageData(data, w, h);
        canvas.getContext("2d").putImageData(image, 0, 0);
        TIENI(canvas, image);
      }
      return canvas;
    };

    // Lo appoggia sullo schermo: l'origine delle unità va in (x, y), una unità vale "unit" punti
    api.put = function (c, x, y, unit, opt = {}) {
      const k = unit / S;
      const soft = c.imageSmoothingEnabled;
      c.imageSmoothingEnabled = false;
      c.save();
      c.translate(x, y);
      if (opt.rot) c.rotate(opt.rot);
      if (opt.flip) c.scale(-1, 1);
      if (opt.sy) c.scale(1, opt.sy);
      if (opt.alpha !== undefined) c.globalAlpha *= opt.alpha;
      c.drawImage(api.canvas(), -X(0) * k, -Y(0) * k, w * k, h * k);
      c.restore();
      c.imageSmoothingEnabled = soft;
    };
    return api;
  }

  const CACHE = new Map();
  const ARMS = new Map();     // cambiano spesso: a parte, per non buttare via teste e mani
  function cached(key, make, store = CACHE) {
    let v = store.get(key);
    if (!v) {
      v = make();
      store.set(key, v);
      if (store.size > 220) store.delete(store.keys().next().value);
    }
    return v;
  }

  // ----------------------------------------
  // 2. L'ALIENO
  // Le misure sono in "unità": la testa sta intorno a y 38, il busto intorno a y 8, le mani a ±46.
  // ----------------------------------------
  const SKIN = ["#163c35", "#27694a", "#46a353", "#76d262", "#c4f48c"];
  const FURY = ["#43161d", "#8a2b2c", "#c9502f", "#ef8a36", "#ffd56b"];   // nella terza fase si accende
  const ARMOR = ["#1b1138", "#33206a", "#52339c", "#7a53cc", "#b79df4"];
  const METAL = ["#1f2038", "#444a70", "#727aa3", "#a5adce", "#e3e8fb"];
  const GOLDS = ["#5e3410", "#a86a17", "#e2a21f", "#ffd24a", "#fff3b0"];
  const RIM = "#8b5cf6";

  function crownSheet() {
    return cached("crown", () => {
      const s = sheet(-17, -3, 17, 17, 2);
      // le punte
      [[-12, 9], [-6, 12], [0, 15], [6, 12], [12, 9]].forEach(([x, top]) => {
        s.poly([[x - 3.6, 3], [x, top], [x + 3.6, 3]], GOLDS[3], true);
        s.poly([[x, top], [x + 3.6, 3], [x + 0.6, 3]], GOLDS[2]);
        s.blob([[x, top, 1.9, 1.9]], x === 0 ? ["#5a0d20", "#a3123a", "#e5325a", "#ff6b86", "#ffd1da"] : GOLDS);
      });
      s.blob([{ a: [-13, 1.5], b: [13, 1.5], r1: 3.2 }], GOLDS);
      s.line([[-13, 3.4], [13, 3.4]], GOLDS[4]);
      s.blob([[0, 1.5, 2.6, 2.6]], ["#5a0d20", "#a3123a", "#e5325a", "#ff6b86", "#ffd1da"]);
      [-8, 8].forEach((x) => s.blob([[x, 1.5, 1.8, 1.8]], ["#0b3a57", "#11719c", "#26b5dd", "#7ee3ff", "#e3fbff"]));
      return s;
    });
  }

  // La testa. mood: "" | "attack" | "laugh" | "angry" | "dizzy"
  function headSheet(mood, fury, blink) {
    return cached(`head|${mood}|${fury}|${blink}`, () => {
      const s = sheet(-30, 16, 30, 64, 2);
      const skin = fury ? FURY : SKIN;
      // il testone: due lobi del cervello, gli zigomi, il mento a punta
      s.blob([[0, 40, 21, 15.5], [-8.5, 47, 11, 9.5], [8.5, 47, 11, 9.5], [-12, 35, 9, 7], [12, 35, 9, 7], [0, 29.5, 11.5, 9], [0, 24, 6, 5]], skin, { rim: RIM });
      // le pieghe del cervello e le macchie
      const crease = skin[1];
      s.line([[0.2, 56], [-0.6, 52], [0.4, 48.5], [0, 45.5]], crease);
      s.line([[-15, 46], [-11.5, 49], [-8, 48], [-5, 51]], crease);
      s.line([[15, 46], [11.5, 49], [8, 48], [5, 51]], crease);
      s.line([[-17.5, 41], [-15, 44], [-11, 44]], crease);
      s.line([[17.5, 41], [15, 44], [11, 44]], crease);
      [[14, 52, 1.6], [17, 48, 1], [11, 54.5, 0.9], [-16, 37, 1], [18, 40, 1.2]].forEach(([x, y, r]) => s.oval(x, y, r, r, crease));
      [[-10, 51.5], [-12.5, 49.5], [-7, 53]].forEach(([x, y]) => s.dot(x, y, skin[4], 2));
      // il naso
      s.dot(-1.6, 31, INK, 2).dot(1.6, 31, INK, 2);
      s.line([[-2.2, 32.2], [0, 33], [2.2, 32.2]], skin[1]);

      [-1, 1].forEach((k) => {
        const x = k * 9.6;
        const y = 38.2;
        const rot = k * 0.34;
        // l'orbita
        s.oval(x, y, 8.6, 6.4, skin[1], false, rot);
        if (mood === "dizzy") {
          s.oval(x, y, 7, 6, "#fdfcf8", true);
          const spiral = [];
          for (let i = 0; i < 40; i++) {
            const a = i * 0.45 * k;
            spiral.push([x + Math.cos(a) * i * 0.14, y + Math.sin(a) * i * 0.13]);
          }
          s.line(spiral, INK, 1);
          return;
        }
        if (mood === "laugh") {
          // occhi chiusi dal ridere
          s.oval(x, y, 7.4, 5.2, skin[2], false, rot);
          s.line([[x - 6, y - 1], [x - 3, y + 2.4], [x, y + 3.2], [x + 3, y + 2.4], [x + 6, y - 1]], INK, 3);
          return;
        }
        s.oval(x, y, 7.6, 5.4, "#0d0820", true, rot);
        if (blink) {
          s.oval(x, y, 7.6, 5.4, skin[2], true, rot);
          s.line([[x - 6.4, y - k * 2.2], [x, y - 1.2], [x + 6.4, y + k * 2.2]], INK, 2);
          return;
        }
        if (mood === "attack" || mood === "angry") {
          const hot = mood === "attack" ? ["#7a0f2a", "#e5325a", "#ffb03a"] : ["#4a0a18", "#a3123a", "#ff5a3c"];
          s.oval(x - k * 0.6, y - 0.4, 5.6, 4, hot[0], false, rot);
          s.oval(x - k * 1.2, y - 0.6, 3.6, 2.8, hot[1]);
          s.oval(x - k * 1.4, y - 0.6, 1.2, 2.4, hot[2]);
        } else {
          s.oval(x - k * 0.6, y - 0.8, 5.6, 3.6, "#2a1c5e", false, rot);
          s.oval(x - k * 1, y - 1.6, 3.6, 2, "#5b3fb8", false, rot);
        }
        s.oval(x - 2.8, y + 2, 2, 1.5, "#ffffff", false, -0.5);
        s.dot(x + 2.6, y - 1.8, "#8fe3ff", 2);
        s.dot(x - 0.4, y + 3.2, "#ffffff", 1);
        // la palpebra di sopra
        if (mood === "angry" || fury) {
          s.poly([[x - k * 9, y + 2.2], [x + k * 8.5, y + 7.6], [x + k * 8.5, y + 9.4], [x - k * 9, y + 5.2]], skin[2], true);
        }
      });

      // la bocca
      if (mood === "laugh") {
        s.poly([[-9, 28.2], [-4, 27], [4, 27], [9, 28.2], [6, 22.5], [0, 20.5], [-6, 22.5]], "#3d0b1c", true);
        s.oval(0, 22.6, 4, 2, "#e86a8a");
        [-7, -4, -1, 2, 5].forEach((x) => s.poly([[x, 27.4], [x + 1.2, 25], [x + 2.4, 27.4]], "#fdf6e3"));
      } else if (mood === "angry" || (fury && mood !== "dizzy")) {
        s.poly([[-8, 27.5], [8, 27.5], [6, 22.8], [-6, 22.8]], "#3d0b1c", true);
        for (let i = 0; i < 5; i++) {
          s.poly([[-7.5 + i * 3, 27.3], [-6 + i * 3, 24.8], [-4.5 + i * 3, 27.3]], "#fdf6e3");
          if (i < 4) s.poly([[-6 + i * 3, 23], [-4.5 + i * 3, 25.3], [-3 + i * 3, 23]], "#e9dcc0");
        }
      } else if (mood === "dizzy") {
        const wave = [];
        for (let x = -7; x <= 7; x += 1) wave.push([x, 25 + Math.sin(x * 1.3) * 1.3]);
        s.line(wave, INK, 2);
        s.oval(4, 22.6, 2, 2.6, "#e86a8a", true);
      } else {
        // il ghigno storto, con i due denti
        s.line([[-8, 26.6], [-4, 25], [1, 25], [5, 26.2], [8.5, 28.4]], INK, 2);
        s.poly([[-4.4, 25], [-3.2, 22.6], [-2, 25]], "#fdf6e3", true);
        s.poly([[2.4, 25.2], [3.8, 23], [5, 25.8]], "#fdf6e3", true);
      }
      return s;
    });
  }

  // Il busto corazzato con il collo e le spalle
  function bodySheet(fury) {
    return cached(`body|${fury}`, () => {
      const s = sheet(-40, -16, 40, 36, 2);
      const skin = fury ? FURY : SKIN;
      // il collare alto dietro la testa
      s.poly([[-25, 34], [-18, 24], [-9, 27], [0, 22], [9, 27], [18, 24], [25, 34], [22, 12], [-22, 12]], ARMOR[1], true);
      s.line([[-24, 33], [-18, 24], [-9, 27]], GOLDS[3], 2);
      s.line([[24, 33], [18, 24], [9, 27]], GOLDS[2], 2);
      // il collo
      s.blob([{ a: [0, 16], b: [0, 27], r1: 7.5, r2: 6 }], skin, { rim: RIM });
      [20, 23].forEach((y) => s.line([[-5.6, y], [0, y - 1.2], [5.6, y]], skin[1]));
      // il busto
      s.blob([[0, 4, 24, 17], [-9, 11, 13, 10], [9, 11, 13, 10], [0, -6, 17, 10]], ARMOR, { rim: "#3ab0d8" });
      // le piastre
      s.line([[-19, 13], [-9, 6], [0, 5]], ARMOR[0], 2);
      s.line([[19, 13], [9, 6], [0, 5]], ARMOR[0], 2);
      s.line([[-19, 14.4], [-9, 7.4], [0, 6.4]], ARMOR[3]);
      [-2, -7].forEach((y) => {
        s.line([[-17, y + 1], [0, y - 2], [17, y + 1]], ARMOR[0], 2);
        s.line([[-17, y + 2.2], [0, y - 0.8], [17, y + 2.2]], ARMOR[3]);
      });
      // il bordo d'oro del collo
      s.line([[-12, 18], [-6, 15], [0, 14], [6, 15], [12, 18]], GOLDS[1], 4);
      s.line([[-12, 18.6], [-6, 15.6], [0, 14.6], [6, 15.6], [12, 18.6]], GOLDS[3], 2);
      // la sede del cuore luminoso
      s.blob([[0, 8, 7.4, 7.4]], GOLDS);
      s.oval(0, 8, 5, 5, "#0d2b45", true);
      [-13, -9, 9, 13].forEach((x) => s.blob([[x, 12, 1.3, 1.3]], GOLDS));
      // gli spallacci con le punte
      [-1, 1].forEach((k) => {
        s.poly([[k * 22, 20], [k * 33, 30], [k * 29, 17]], METAL[3], true);
        s.poly([[k * 27, 16], [k * 37, 20], [k * 30, 11]], METAL[2], true);
        s.blob([[k * 24, 15, 11, 8.5, k * -0.45]], ARMOR, { rim: "#3ab0d8" });
        s.line([[k * 14.5, 14], [k * 24, 9.5], [k * 33, 9]], GOLDS[2], 2);
        s.blob([[k * 26, 16.5, 2, 2]], GOLDS);
      });
      return s;
    });
  }

  // Le mani. "kind": hand = artigli appoggiati, fist = pugno, palm = aperta (a destra; specchiata = sinistra)
  function handSheet(kind, fury) {
    return cached(`${kind}|${fury}`, () => {
      const skin = fury ? FURY : SKIN;
      const s = sheet(-18, -18, 18, 18, 2);
      const claw = (x, y, dx, dy) => s.poly([[x - 1.6 + dy * 0.2, y], [x + dx, y + dy], [x + 1.6 + dy * 0.2, y]], "#2a1638", true);
      const cuff = (x, y, rx, ry) => {
        s.blob([[x, y, rx, ry]], METAL);
        s.line([[x - rx + 1, y], [x + rx - 1, y]], GOLDS[3], 2);
      };
      if (kind === "hand") {
        cuff(0, 8, 7.5, 4);
        [-6.5, 0, 6.5].forEach((x, i) => {
          claw(x * 1.25, -10 - (i === 1 ? 1.5 : 0), x * 0.1, -5);
          s.blob([{ a: [x * 0.7, 0], b: [x * 1.25, -9.5 - (i === 1 ? 1.5 : 0)], r1: 3.6, r2: 3 }], skin, { rim: RIM });
        });
        s.blob([[0, 2, 10, 7.5]], skin, { rim: RIM });
        s.blob([{ a: [-7, 2], b: [-13, -4], r1: 3.6, r2: 2.6 }], skin);
        claw(-13.4, -5.4, -2, -4);
        [-3.3, 3.3].forEach((x) => s.line([[x * 0.7, 3], [x * 1.1, -3]], skin[1]));
      } else if (kind === "fist") {
        cuff(0, 11, 9, 4.5);
        s.blob([[0, 1, 13, 10.5]], skin, { rim: RIM });
        [-9, -3, 3, 9].forEach((x) => s.blob([[x, -6, 4, 5.6]], skin, { rim: RIM }));
        [-9, -3, 3, 9].forEach((x) => s.line([[x - 2, -5], [x + 2, -5]], skin[1]));
        s.blob([{ a: [-12, 3], b: [-1, -1.5], r1: 4, r2: 3.2 }], skin);
        claw(1.4, -2.4, 3.4, -1.6);
      } else {
        cuff(-12, -4, 4.5, 7.5);
        const fingers = [[13, 11], [16, 3], [15, -5]];
        fingers.forEach(([x, y]) => {
          claw(x, y, 3.6, y > 6 ? 2.6 : y < 0 ? -2.6 : 0);
          s.blob([{ a: [-1, y * 0.35], b: [x, y], r1: 4, r2: 2.8 }], skin, { rim: RIM });
        });
        s.blob([[-3, -1, 10, 11]], skin, { rim: RIM });
        s.blob([{ a: [-4, -8], b: [6, -14], r1: 3.8, r2: 2.6 }], skin);
        claw(6.6, -14.4, 4, -2);
        s.line([[-8, 2], [-2, -2], [4, -3]], skin[1]);
        s.line([[-6, -5], [0, -7]], skin[1]);
      }
      return s;
    });
  }

  // Un braccio da un punto all'altro dello schermo: la manica corazzata, il gomito, l'avambraccio
  function armSheet(from, elbow, to, r, fury) {
    const q = (v) => Math.round(v / 4) * 4;
    const pts = [from, elbow, to].map((p) => [q(p[0]), q(p[1])]);
    const rad = [q(r[0]) || 3, q(r[1]) || 3, q(r[2]) || 3];
    return cached(`arm|${pts.join("|")}|${rad}|${fury}`, () => {
      const skin = fury ? FURY : SKIN;
      const max = Math.max(...rad) + 3;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => -p[1]);
      // il foglio è in punti dello schermo (y capovolta perché nel foglio va in su)
      const s = sheet(Math.min(...xs) - max, Math.min(...ys) - max, Math.max(...xs) + max, Math.max(...ys) + max, 1);
      const a = [pts[0][0], -pts[0][1]];
      const b = [pts[1][0], -pts[1][1]];
      const e = [pts[2][0], -pts[2][1]];
      s.blob([{ a, b, r1: rad[0], r2: rad[1] }], ARMOR, { rim: "#3ab0d8" });
      // gli anelli della corazza lungo la manica
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const bands = Math.floor(len / (rad[0] * 1.9));
      for (let i = 1; i <= bands; i++) {
        const k = i / (bands + 1);
        const rr = (rad[0] + (rad[1] - rad[0]) * k) * 0.9;
        const at = (side, shift) => [a[0] + dx * k - uy * rr * side + ux * shift, a[1] + dy * k + ux * rr * side + uy * shift];
        const bow = rr * 0.34;
        s.line([at(-1, 0), at(-0.45, bow), at(0.45, bow), at(1, 0)], ARMOR[0], 2);
        s.line([at(-0.95, 2.2), at(-0.45, bow + 2.2), at(0.45, bow + 2.2), at(0.95, 2.2)], ARMOR[3], 1);
      }
      s.blob([{ a: b, b: e, r1: rad[1] * 0.85, r2: rad[2] }], skin, { rim: RIM });
      s.blob([[b[0], b[1], rad[1] * 1.08, rad[1] * 1.08]], METAL);
      s.blob([[b[0], b[1], rad[1] * 0.45, rad[1] * 0.45]], GOLDS);
      return s;
    }, ARMS);
  }

  // La faccia per la presentazione della finale (schermata della ruota)
  function face(c, x, y, u, t) {
    const bob = Math.sin(t * 1.8) * u * 0.8;
    const top = y + bob;
    bodySheet(false).put(c, x, top + 40 * u, u);
    antennae(c, x, top + 38 * u, u, t, false);
    headSheet("", false, t % 3.4 > 3.25).put(c, x, top + 38 * u, u);
    crownSheet().put(c, x, top + 38 * u - 54 * u, u * 0.9);
    [-1, 1].forEach((s) => {
      const hy = y + (36 + Math.sin(t * 2 + s) * 1.5) * u;
      armSheet([x + s * 25 * u, y + 27 * u], [x + s * 44 * u, y + 42 * u], [x + s * 46 * u, hy - 8 * u], [8 * u, 6.6 * u, 5.4 * u], false).put(c, 0, 0, 1);
      handSheet("hand", false).put(c, x + s * 46 * u, hy, u * 0.95, { flip: s > 0 });
    });
  }

  function antennae(c, x, y, u, t, fury) {
    [-1, 1].forEach((s) => {
      const tip = [x + s * (22 + Math.sin(t * 2.3 + s) * 2) * u, y - (60 + Math.sin(t * 3 + s * 2) * 1.6) * u];
      const base = [x + s * 10 * u, y - 50 * u];
      const mid = [x + s * 21 * u, y - 52 * u];
      [[INK, 3.4 * u], [fury ? FURY[2] : SKIN[2], 1.7 * u]].forEach(([color, width]) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(base[0], base[1]);
        c.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]);
        c.stroke();
      });
      const on = 0.5 + Math.sin(t * 6 + s * 2) * 0.5;
      const color = fury ? "255, 90, 60" : "255, 122, 217";
      glow(c, tip[0], tip[1], (6 + on * 4) * u, color, 0.55);
      c.fillStyle = INK;
      c.beginPath();
      c.arc(tip[0], tip[1], 3.6 * u, 0, TAU);
      c.fill();
      c.fillStyle = `rgb(${color})`;
      c.beginPath();
      c.arc(tip[0], tip[1], 2.6 * u, 0, TAU);
      c.fill();
      c.fillStyle = "#fff";
      c.fillRect(tip[0] - 1.6 * u, tip[1] - 1.6 * u, 1.2 * u, 1.2 * u);
    });
  }

  function glow(c, x, y, r, color, alpha) {
    if (r <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color}, ${alpha})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  root.CORSA_ALIENO = { face };

  // ----------------------------------------
  // 3. LO SPAZIO (dipinto una volta)
  // ----------------------------------------
  const hash3 = (x, y, z) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const mix = (a, b, k) => a + (b - a) * k;
  function value(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
    return mix(
      mix(mix(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), fx), mix(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), fx), fy),
      mix(mix(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), fx), mix(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), fx), fy),
      fz);
  }
  const fbm = (x, y, z) => value(x, y, z) * 0.55 + value(x * 2.1, y * 2.1, z * 2.1) * 0.3 + value(x * 4.3, y * 4.3, z * 4.3) * 0.15;

  function paint(w, h, pixel) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    const img = g.createImageData(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const col = pixel(i, j, BAYER[(j & 3) * 4 + (i & 3)]);
        if (!col) continue;
        const p = (j * w + i) * 4;
        img.data[p] = col[0];
        img.data[p + 1] = col[1];
        img.data[p + 2] = col[2];
        img.data[p + 3] = col[3] === undefined ? 255 : col[3];
      }
    }
    g.putImageData(img, 0, 0);
    return TIENI(cv, img);
  }

  const SKY_W = 600, SKY_H = 300;
  // un valore che cambia piano: si calcola ogni 4 punti e in mezzo si sfuma
  function coarse(w, h, f) {
    const gw = (w >> 2) + 2;
    const grid = new Float32Array(gw * ((h >> 2) + 2));
    for (let j = 0; j < (h >> 2) + 2; j++) for (let i = 0; i < gw; i++) grid[j * gw + i] = f(i * 4, j * 4);
    return (i, j) => {
      const at = (j >> 2) * gw + (i >> 2);
      const fx = (i & 3) / 4;
      return mix(mix(grid[at], grid[at + 1], fx), mix(grid[at + gw], grid[at + gw + 1], fx), (j & 3) / 4);
    };
  }

  function skyPicture() {
    const top = [6, 4, 24], bottom = [34, 17, 74];
    const cloudA = coarse(SKY_W, SKY_H, (i, j) => fbm(i / 90, j / 70, 1.5));
    const cloudB = coarse(SKY_W, SKY_H, (i, j) => fbm(i / 70 + 9, j / 60, 4.5));
    const cv = paint(SKY_W, SKY_H, (i, j, d) => {
      const k = j / SKY_H;
      const col = [0, 1, 2].map((n) => top[n] + (bottom[n] - top[n]) * k);
      // le nebulose, a scalini
      const a = Math.max(0, cloudA(i, j) - 0.46) * 3.4;
      const b = Math.max(0, cloudB(i, j) - 0.5) * 3.2;
      const step = (v) => Math.max(0, Math.floor((v + d * 0.22) * 5) / 5);
      const pa = step(a * (0.4 + 0.6 * Math.max(0, 1 - Math.abs(j - 70 - i * 0.12) / 130)));
      const pb = step(b * Math.max(0, 1 - Math.abs(i - 430) / 260));
      col[0] += pa * 92 + pb * 4;
      col[1] += pa * 18 + pb * 78;
      col[2] += pa * 96 + pb * 112;
      return col;
    });
    const g = cv.getContext("2d");
    for (let i = 0; i < 520; i++) {
      const x = Math.floor(noise(i) * SKY_W);
      const y = Math.floor(noise(i + 600) * SKY_H);
      g.fillStyle = ["#ffffff", "#bcd4ff", "#ffe2b0", "#d9b8ff"][Math.floor(noise(i + 7) * 4)];
      g.globalAlpha = 0.25 + noise(i + 50) * 0.7;
      g.fillRect(x, y, 1, 1);
      if (i % 37 === 0) {
        g.globalAlpha = 0.45;
        g.fillRect(x - 2, y, 5, 1);
        g.fillRect(x, y - 2, 1, 5);
      }
    }
    return TIENI(cv);
  }

  // Un pianeta: per ogni punto della sfera il colore e poi la luce
  function sphere(R, margin, air, surface) {
    const size = (R + margin) * 2;
    return paint(size, size, (i, j, d) => {
      const x = i + 0.5 - size / 2;
      const y = size / 2 - j - 0.5;
      const r = Math.hypot(x, y);
      if (r > R) {
        const k = 1 - (r - R) / margin;
        if (!air || k <= 0) return null;
        return [air[0], air[1], air[2], Math.floor((k * k + d * 0.08) * 6) * 30];
      }
      const nx = x / R, ny = y / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const col = surface(nx, ny, nz);
      const light = -nx * 0.5 + ny * 0.62 + nz * 0.6;
      const tone = light + d * 0.14;
      const k = tone < 0 ? 0.26 : tone < 0.25 ? 0.46 : tone < 0.55 ? 0.72 : tone < 0.85 ? 0.95 : 1.12;
      const edge = air && nz < 0.34 ? (0.34 - nz) * 2 : 0;
      return [0, 1, 2].map((n) => col[n] * k * (1 - edge) + (air ? air[n] * edge : 0));
    });
  }

  function earthPicture() {
    return sphere(132, 12, [110, 196, 255], (x, y, z) => {
      const land = fbm(x * 2.6 + 3, y * 2.6, z * 2.6);
      const cloud = fbm(x * 3.4 + 20, y * 6.5, z * 3.4);
      let col = land > 0.56 ? (land > 0.67 ? [150, 122, 74] : fbm(x * 9, y * 9, z * 9) > 0.5 ? [62, 152, 80] : [44, 126, 76]) : land > 0.535 ? [64, 164, 210] : [30, 92, 184];
      if (Math.abs(y) > 0.9) col = [226, 240, 250];
      if (cloud > 0.62) col = [240, 246, 255];
      else if (cloud > 0.57) col = col.map((v) => (v + 235) / 2);
      return col;
    });
  }

  function moonPicture() {
    return sphere(17, 1, null, (x, y, z) => {
      const v = fbm(x * 3.2 + 7, y * 3.2, z * 3.2);
      return v > 0.6 ? [118, 112, 134] : v < 0.4 ? [198, 192, 208] : [164, 158, 178];
    });
  }

  function ringPicture() {
    const R = 21;
    const planet = sphere(R, 1, null, (x, y, z) => {
      const band = fbm(x * 0.8, y * 7 + 30, z * 0.8);
      return band > 0.58 ? [236, 170, 110] : band < 0.42 ? [160, 82, 96] : [208, 124, 96];
    });
    const cv = document.createElement("canvas");
    cv.width = 110;
    cv.height = 70;
    const g = cv.getContext("2d");
    const ring = (from, to) => {
      [[46, 12, "rgba(255, 222, 170, 0.85)", 3], [39, 10, "rgba(190, 140, 190, 0.8)", 3], [33, 8, "rgba(120, 90, 150, 0.6)", 2]].forEach(([rx, ry, color, width]) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.ellipse(55, 35, rx, ry, -0.3, from, to);
        g.stroke();
      });
    };
    ring(Math.PI, TAU);
    g.drawImage(planet, 55 - planet.width / 2, 35 - planet.height / 2);
    ring(0, Math.PI);
    return TIENI(cv);
  }

  // ----------------------------------------
  // 4. COSE CHE VOLANO
  // ----------------------------------------
  function ufoSheet() {
    return cached("ufo", () => {
      const s = sheet(-22, -10, 22, 14, 2);
      s.blob([[0, 5, 9, 8.5]], ["#0b3a57", "#11719c", "#26b5dd", "#8fe8ff", "#f0feff"]);
      // il pilota
      s.oval(0, 6, 3.6, 3.2, "#76d262", true);
      s.dot(-1.6, 6.4, INK, 2).dot(1.6, 6.4, INK, 2);
      s.dot(-5, 10, "#ffffff", 2);
      s.blob([[0, 0, 20, 5.4]], METAL, { rim: "#3ab0d8" });
      s.blob([[0, -3.6, 9, 3.4]], METAL);
      s.line([[-18, 0.6], [-9, 2.6], [0, 3.2], [9, 2.6], [18, 0.6]], METAL[4]);
      return s;
    });
  }

  function impSheet(step, fury) {
    return cached(`imp|${step}|${fury}`, () => {
      const s = sheet(-12, -2, 12, 24, 2);
      const skin = fury ? FURY : SKIN;
      [-1, 1].forEach((k) => {
        const up = (k > 0) === (step === 1) ? 2 : 0;
        s.blob([{ a: [k * 3, 6], b: [k * 4.6, up + 0.8], r1: 2, r2: 1.8 }], skin);
        s.blob([[k * 5, up + 0.8, 2.6, 1.4]], ARMOR);
        s.blob([{ a: [k * 3, 8], b: [k * 8.5, 9 + up], r1: 1.6, r2: 1.3 }], skin);
        s.line([[k * 4, 18], [k * 6, 22]], INK, 2);
        s.blob([[k * 6, 22, 1.7, 1.7]], ["#5a1040", "#a32578", "#e54fb0", "#ff8fd8", "#ffe0f4"]);
      });
      s.blob([[0, 7.6, 4.4, 4]], ARMOR);
      s.blob([[0, 14.6, 8, 6.6]], skin, { rim: RIM });
      s.oval(-3, 15, 2.8, 3.2, "#0d0820", true, -0.25).oval(3, 15, 2.8, 3.2, "#0d0820", true, 0.25);
      s.dot(-3.8, 16.2, "#ffffff", 2).dot(2.2, 16.2, "#ffffff", 2);
      s.line([[-2.4, 10.8], [0, 10], [2.4, 10.8]], INK);
      return s;
    });
  }

  function rockSheet(n) {
    return cached(`rock|${n}`, () => {
      const s = sheet(-10, -10, 10, 10, 2);
      const tones = ["#241430", "#4b2b46", "#73474f", "#a26a58", "#d89a6a"];
      s.blob([[0, 0, 6.6, 6], [2.6 - n, 2.4, 4.4, 3.8], [-3 + n, -2, 4.4, 4]], tones, { rim: "#ff7a2a" });
      s.oval(-1.4, 1, 1.8, 1.5, tones[1]).oval(2.6, -2, 1.2, 1.1, tones[1]);
      s.line([[-4, -3], [-1, -1], [1, -3.6]], "#ffb03a");
      return s;
    });
  }

  // ----------------------------------------
  // 5. IL VESTITO DELLA MAPPA
  // ----------------------------------------
  root.CORSA_ALIENO_TEMA = function (K) {
    const { c, P, poly, line, A, W, H, near } = K;
    let art = null;
    let fx = [];                // botti, schegge: { type, x, y, at }
    const bg = () => art || (art = { sky: skyPicture(), earth: earthPicture(), moon: moonPicture(), ring: ringPicture() });

    function blit(cv, x, y, k = 1) {
      const soft = c.imageSmoothingEnabled;
      c.imageSmoothingEnabled = false;
      c.drawImage(cv, x - (cv.width * k) / 2, y - (cv.height * k) / 2, cv.width * k, cv.height * k);
      c.imageSmoothingEnabled = soft;
    }

    function ufo(x, y, k, t, seed = 0) {
      ufoSheet().put(c, x, y, k);
      for (let i = -3; i <= 3; i++) {
        const on = (Math.floor(t * 7) + i + seed + 9) % 3;
        c.fillStyle = INK;
        c.fillRect(x + i * 5 * k - 1.6 * k, y - 0.4 * k + Math.abs(i) * -0.2 * k, 3 * k, 3 * k);
        c.fillStyle = ["#ffd166", "#ef476f", "#4cc9f0"][on];
        c.fillRect(x + i * 5 * k - 0.9 * k, y + 0.3 * k + Math.abs(i) * -0.2 * k, 1.7 * k, 1.7 * k);
      }
    }

    function backdrop() {
      const t = K.clock();
      const cam = K.cam();
      const b = bg();
      const soft = c.imageSmoothingEnabled;
      c.imageSmoothingEnabled = false;
      c.fillStyle = "#06041a";
      c.fillRect(-10, -10, W + 20, H + 20);
      c.drawImage(b.sky, -(SKY_W - W) / 2 - cam.x * 2, -6);
      c.imageSmoothingEnabled = soft;
      // le stelle che brillano
      for (let i = 0; i < 26; i++) {
        const x = noise(i + 900) * (W + 40) - 20 - cam.x * 3;
        const y = noise(i + 940) * H * 0.85;
        const on = Math.max(0, Math.sin(t * (1.4 + noise(i) * 2) + i * 2.4));
        if (on < 0.2) continue;
        const r = 1 + on * (i % 5 === 0 ? 4 : 2);
        c.fillStyle = `rgba(230, 240, 255, ${on * 0.9})`;
        c.fillRect(x - r, y - 0.5, r * 2, 1);
        c.fillRect(x - 0.5, y - r, 1, r * 2);
      }
      blit(b.ring, 58 - cam.x * 4, 62 + Math.sin(t * 0.3) * 2);
      blit(b.moon, 436 - cam.x * 5, 46 + Math.sin(t * 0.4 + 2) * 2);
      // una stella cadente ogni tanto
      const phase = (t % 5.5) / 0.8;
      if (phase < 1) {
        const n = Math.floor(t / 5.5);
        const x = 40 + noise(n) * 380 + phase * 110;
        const y = 10 + noise(n + 3) * 70 + phase * 48;
        for (let i = 0; i < 14; i++) {
          c.fillStyle = `rgba(255, 244, 214, ${(1 - i / 14) * (1 - phase * 0.6)})`;
          c.fillRect(x - i * 3.4, y - i * 1.5, 3, 1.4);
        }
      }
      // la flotta che passa sullo sfondo
      [[13, 30, 0.42, 0], [-8, 104, 0.3, 1], [10, 128, 0.24, 2]].forEach(([speed, y, k, i]) => {
        const span = W + 160;
        const x = (((t * speed + i * 230) % span) + span) % span - 80;
        ufo(x, y + Math.sin(t * 2 + i * 3) * 3, k, t, i);
      });
      // gli asteroidi che girano piano
      [[34, 150, 1.5], [448, 128, 1.1], [412, 206, 2], [18, 232, 1.8], [96, 22, 0.8]].forEach(([x, y, k], i) => {
        rockSheet(i % 3).put(c, x - cam.x * (3 + k), y + Math.sin(t * 0.7 + i * 1.7) * 4, k, { rot: t * (i % 2 ? 0.25 : -0.18) + i, alpha: 0.85 });
      });
    }

    // Sotto la piattaforma: la Terra
    function below() {
      const cam = K.cam();
      blit(bg().earth, 384 - cam.x * 3, 326);
    }

    // Dove sta l'alieno sullo schermo
    function place() {
      const map = K.map();
      const base = P(0, map.far + 1.2, 0);
      const u = 1.9 * clamp(base[2] / 10.7, 0.8, 2);
      return { x: base[0], y: base[1], u };
    }

    function moodNow(attacking) {
      const map = K.map();
      if (map.won) return "dizzy";
      const m = map.mood;
      if (m && K.clock() - m.at < 1.3) return m.kind;
      return attacking ? "attack" : "";
    }

    // ---- la posa delle braccia: cambia con quello che sta facendo ----
    function poses() {
      const map = K.map();
      const t = K.t();
      const time = K.clock();
      const pose = {};
      [-1, 1].forEach((s) => {
        pose[s] = { x: s * 46, y: 4 + Math.sin(time * 2 + s) * 1.5, kind: "hand", elbow: [s * 44, -2], busy: false };
      });
      const set = (s, x, y, kind, ex, ey) => Object.assign(pose[s], { x, y, kind, elbow: [ex, ey] });
      let attacking = false;
      map.attacks.forEach((a) => {
        const before = t < a.at;
        if (before) attacking = true;
        const k = smooth(clamp((t - a.born) / 0.35, 0, 1));
        if (a.type === "pugno") pose[a.x >= 0 ? 1 : -1].busy = true;
        else if (a.type === "braccio" && t >= a.at - 0.35) pose[-a.dir].busy = true;
        else if (a.type === "battimani") pose[-1].busy = pose[1].busy = true;
        else if (a.type === "meteora" && t < a.at + 0.1) {
          // chiama giù le meteore con tutte e due le mani aperte
          [-1, 1].forEach((s) => set(s, s * (46 + k * 2), 4 + k * 36 + Math.sin(time * 14 + s) * 1.5, "palm", s * 48, 8 + k * 6));
        } else if (a.type === "onda") {
          // alza i pugni e li sbatte giù
          if (before) {
            const up = smooth(clamp((t - a.born) / (a.at - a.born - 0.18), 0, 1));
            const fall = clamp((a.at - t) / 0.18, 0, 1);
            [-1, 1].forEach((s) => set(s, s * (46 - up * 18), 4 + up * 54 * fall, "fist", s * 48, 10 + up * 22 * fall));
          } else if (t < a.at + 0.5) {
            [-1, 1].forEach((s) => set(s, s * 30, 0, "fist", s * 46, 8));
          }
        } else if (a.type === "lancetta" || a.type === "risucchio" || a.type === "omino") {
          const s = a.type === "lancetta" ? a.dir : a.x >= 0 ? 1 : -1;
          if (a.type === "omino" && t > a.at + 0.4) return;
          set(s, s * (46 + k * 4), 4 + k * 30 + Math.sin(time * 9) * 2, "palm", s * 48, 2 + k * 6);
        }
      });
      return { pose, attacking };
    }

    function arm(at, s, hand, fury) {
      const u = at.u;
      const spot = (x, y) => [at.x + x * u, at.y - y * u];
      const from = spot(s * 25, 13);
      const elbow = spot(hand.elbow[0], hand.elbow[1]);
      const to = spot(hand.kind === "hand" ? hand.x : hand.x - s * 6, hand.kind === "hand" ? hand.y + 8 : hand.y);
      armSheet(from, elbow, to, [8 * u, 6.6 * u, 5.4 * u], fury).put(c, 0, 0, 1);
    }

    function alien(at) {
      const map = K.map();
      const t = K.clock();
      const u = at.u;
      const fury = map.phase() === 3 && !map.won;
      const { pose, attacking } = poses();
      const bob = Math.round(Math.sin(t * 1.8) * 1.2) * u * 0.8;
      // l'aura
      glow(c, at.x, at.y - 30 * u, (fury ? 78 : 62) * u, fury ? "255, 70, 60" : "140, 80, 240", fury ? 0.3 + Math.sin(t * 9) * 0.08 : 0.24);
      if (fury) {
        for (let i = 0; i < 14; i++) {
          const k = (t * (0.7 + noise(i) * 0.6) + noise(i + 5)) % 1;
          c.fillStyle = `rgba(255, ${Math.floor(200 - k * 150)}, 60, ${1 - k})`;
          const s = (3 - k * 2) * u;
          c.fillRect(at.x + (noise(i + 11) - 0.5) * 70 * u, at.y - (8 + k * 62) * u, s, s);
        }
      }
      bodySheet(fury).put(c, at.x, at.y, u);
      // il cuore che pulsa
      const beat = 0.5 + Math.sin(t * (fury ? 9 : 4)) * 0.5;
      const core = fury ? "255, 100, 60" : "76, 201, 240";
      glow(c, at.x, at.y - 8 * u, (9 + beat * 7) * u, core, 0.7);
      c.fillStyle = `rgb(${core})`;
      c.beginPath();
      c.arc(at.x, at.y - 8 * u, (2.8 + beat) * u, 0, TAU);
      c.fill();
      c.fillStyle = "#fff";
      c.fillRect(at.x - 1.8 * u, at.y - 10 * u, 1.6 * u, 1.6 * u);

      const mood = moodNow(attacking);
      const lean = map.won ? Math.sin(t * 3) * 0.12 : mood === "laugh" ? Math.sin(t * 14) * 0.03 : 0;
      const hop = mood === "laugh" ? Math.abs(Math.sin(t * 12)) * 2 * u : 0;
      const hx = at.x + lean * 46 * u;
      const hy = at.y + bob - hop;
      antennae(c, hx, hy, u, t, fury);
      headSheet(mood, fury, mood === "" && t % 3.4 > 3.25).put(c, hx, hy, u, { rot: lean });
      // la luce degli occhi quando attacca
      if (mood === "attack") {
        [-1, 1].forEach((s) => glow(c, hx + s * 8.6 * u, hy - 37.6 * u, 9 * u, "255, 70, 70", 0.35 + Math.sin(t * 20) * 0.12));
      }
      if (!map.won) crownSheet().put(c, hx, hy - 54.5 * u, u * 0.92, { rot: lean + Math.sin(t * 1.8) * 0.02 });
      else {
        for (let i = 0; i < 5; i++) {
          const a = t * 4 + (i / 5) * TAU;
          A.drawStar(c, hx + Math.cos(a) * 24 * u, hy - 58 * u + Math.sin(a) * 6 * u, 3.4 * u, "#ffd166");
        }
      }
      [-1, 1].forEach((s) => {
        const hand = pose[s];
        if (hand.busy) return;
        arm(at, s, hand, fury);
        const art2 = handSheet(hand.kind, fury);
        // la mano aperta nasce rivolta a destra
        art2.put(c, at.x + hand.x * u, at.y - hand.y * u, u * 0.95, hand.kind === "palm" ? { flip: s < 0, rot: -s * 0.7 } : { flip: s > 0 });
        if (hand.kind !== "hand") glow(c, at.x + hand.x * u, at.y - hand.y * u, 20 * u, fury ? "255, 90, 60" : "190, 120, 255", 0.3);
      });
    }

    // ---- la piattaforma ----
    const hex = (q, r, z, dx = 0) => [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * TAU + TAU / 12;
      return P(q.x + Math.cos(a) * r + dx, q.y + Math.sin(a) * r, z);
    });
    const edgeLine = (pts, from, to, color, width) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(pts[from % 6][0], pts[from % 6][1]);
      for (let i = from + 1; i <= to; i++) c.lineTo(pts[i % 6][0], pts[i % 6][1]);
      c.stroke();
    };
    const TOPS = ["#7b83ad", "#737ba5", "#828ab4"];
    const INNER = ["#646b95", "#5d648d", "#6b729d"];

    // I motori che la tengono su
    function thrusters() {
      const map = K.map();
      const t = K.clock();
      [[-0.66, -0.45], [-0.22, -0.82], [0.22, -0.82], [0.66, -0.45]].forEach(([fx2, fy], i) => {
        const x = fx2 * map.rx;
        const y = map.cy + fy * map.ry;
        if (y < near() + 0.4) return;
        const a = P(x, y, -0.7);
        const s = a[2];
        const len = (1.5 + Math.sin(t * 17 + i * 2) * 0.25) * s;
        glow(c, a[0], a[1] + len * 0.6, len, "76, 180, 255", 0.45);
        poly([[a[0] - 0.42 * s, a[1] + 0.35 * s], [a[0] + 0.42 * s, a[1] + 0.35 * s], [a[0], a[1] + len + 0.35 * s]], "rgba(90, 190, 255, 0.85)");
        poly([[a[0] - 0.2 * s, a[1] + 0.35 * s], [a[0] + 0.2 * s, a[1] + 0.35 * s], [a[0], a[1] + len * 0.6 + 0.35 * s]], "#e6fbff");
        poly([[a[0] - 0.55 * s, a[1] - 0.25 * s], [a[0] + 0.55 * s, a[1] - 0.25 * s], [a[0] + 0.4 * s, a[1] + 0.4 * s], [a[0] - 0.4 * s, a[1] + 0.4 * s]], "#3a3a66");
      });
    }

    function tile(q) {
      const map = K.map();
      const time = K.t();
      const clock = K.clock();
      if (q.y - map.size < near() - 1) return;
      const hot = q.hit === null ? 0 : clamp((time - q.hit) / map.delay, 0, 1);
      const gone = q.gone ? time - q.goneAt : 0;
      if (gone > 0.7) return;
      // sta tornando: scende dall'alto portata da un dischetto
      const coming = q.backAt === null ? 0 : clamp(q.backAt - time, 0, 1.4);
      const lift = smooth(clamp(coming, 0, 1)) * 5;
      let z = -gone * gone * 14 - hot * 0.12 + lift;
      const shake = hot > 0 && !q.gone ? Math.sin(time * 55 + q.q) * 0.04 : 0;
      const r = map.size * 0.985 * (1 - gone * 0.6);
      if (coming > 0) {
        // il posto dove andrà, in ologramma
        const spot = hex(q, map.size * 0.9, 0);
        c.globalAlpha = 0.35 + Math.sin(clock * 12) * 0.2;
        poly(spot, "rgba(76, 220, 255, 0.35)");
        edgeLine(spot, 0, 6, "#8ff0ff", 1.5);
        c.globalAlpha = 1;
      }
      c.save();
      if (q.gone) c.globalAlpha = 1 - gone / 0.7;
      const top = hex(q, r, z, shake);
      const low = hex(q, r * 0.9, z - 0.75, shake);
      const s = top[0][2];
      // i fianchi davanti, con la striscia di luce
      [[2, 3, "#2b2552"], [3, 4, "#383067"], [4, 5, "#453b7c"], [5, 0, "#2b2552"]].forEach(([i, j, color]) => poly([top[i], top[j], low[j], low[i]], color));
      const mid = (i) => [(top[i][0] + low[i][0]) / 2, (top[i][1] + low[i][1]) / 2];
      line(mid(3), mid(4), hot > 0 ? "#ff5a3c" : "#3fd2ff", Math.max(1, s * 0.07));
      line(mid(4), mid(5), hot > 0 ? "#ff5a3c" : "#2aa8d8", Math.max(1, s * 0.07));
      edgeLine(low, 2, 6, INK, 1);
      poly(top, "#14102c");
      const tone = (((q.q - q.r) % 3) + 3) % 3;
      const face2 = hex(q, r * 0.93, z, shake);
      poly(face2, TOPS[tone]);
      // smusso: chiaro dietro, scuro davanti
      edgeLine(face2, 0, 3, "#c9d0f2", Math.max(1, s * 0.05));
      edgeLine(face2, 3, 6, "#494f74", Math.max(1, s * 0.07));
      const inner = hex(q, r * 0.64, z, shake);
      if (hot > 0) {
        const flash = Math.sin(time * (14 + hot * 26)) > 0;
        poly(inner, flash ? "#ff8a5c" : "#c9303c");
        const m = P(q.x + shake, q.y, z);
        [0, 2, 4].forEach((i) => {
          const bend = [(m[0] + face2[i][0]) / 2 + (noise(q.q + i) - 0.5) * s * 0.4, (m[1] + face2[i][1]) / 2 + (noise(q.r + i) - 0.5) * s * 0.3];
          line(m, bend, INK, 2);
          line(bend, face2[i], INK, 1.4);
        });
        glow(c, m[0], m[1], s * 1.5, "255, 80, 60", 0.3 + hot * 0.25);
        c.fillStyle = "#ffd166";
        for (let i = 0; i < 3; i++) {
          const k = (clock * 2.4 + i * 0.37 + noise(q.q * 3 + i)) % 1;
          c.fillRect(m[0] + (noise(i + q.r) - 0.5) * s * 1.2, m[1] - k * s * 0.9, 2, 2);
        }
      } else {
        poly(inner, INNER[tone]);
        edgeLine(inner, 0, 3, "#4a5078", 1);
        edgeLine(inner, 3, 6, "#98a0c8", 1);
        const m = P(q.x, q.y, z);
        const kind = ((q.q * 7 + q.r * 3) % 9 + 9) % 9;
        if (kind === 0) {
          // il faretto
          const on = 0.6 + Math.sin(clock * 3 + q.q) * 0.4;
          glow(c, m[0], m[1], s * 0.6, "76, 201, 240", 0.45 * on);
          A.ellipse(c, m[0], m[1], 0.2 * s, 0.12 * s, "#123a58");
          A.ellipse(c, m[0], m[1], 0.13 * s, 0.075 * s, on > 0.6 ? "#b8f6ff" : "#4cc9f0");
        } else if (kind === 3 || kind === 6) {
          // le feritoie
          [-0.16, 0, 0.16].forEach((d) => line(P(q.x - 0.3, q.y + d, z), P(q.x + 0.3, q.y + d, z), "#3a4064", Math.max(1, s * 0.055)));
        }
        // i bulloni
        c.fillStyle = "#3f456a";
        [0, 1, 2, 3, 4, 5].forEach((i) => {
          c.fillRect((face2[i][0] * 4 + inner[i][0]) / 5 - 1, (face2[i][1] * 4 + inner[i][1]) / 5 - 1, 2, 2);
        });
      }
      // le luci rosse sull'orlo
      if ((q.x / map.rx) ** 2 + ((q.y - map.cy) / map.ry) ** 2 > 0.74 && (q.q + q.r) % 2 === 0) {
        const m = P(q.x * 1.035, map.cy + (q.y - map.cy) * 1.035, z + 0.05);
        const on = Math.floor(clock * 2.5 + q.q) % 2 === 0;
        if (on) glow(c, m[0], m[1], s * 0.45, "255, 90, 90", 0.6);
        c.fillStyle = on ? "#ff8a7a" : "#7a2436";
        c.fillRect(m[0] - 1.5, m[1] - 1.5, 3, 3);
      }
      if (q.backAt !== null && coming <= 0) {
        c.globalAlpha = clamp(1 - (time - q.backAt) * 2.5, 0, 1);
        poly(face2, "#d8fbff");
      }
      c.restore();
      if (coming > 0.05) {
        const above = P(q.x, q.y, lift + 1.5);
        const floor = P(q.x, q.y, z);
        poly([[above[0] - 3, above[1]], [above[0] + 3, above[1]], [floor[0] + s * 0.7, floor[1]], [floor[0] - s * 0.7, floor[1]]], "rgba(120, 230, 255, 0.22)");
        ufo(above[0], above[1], s / 30, clock, q.q);
      }
    }

    // ---- disegni appoggiati sul pavimento ----
    const circle = (x, y, rad, z = 0.04, n = 28) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      return P(x + Math.cos(a) * rad, Math.max(near() - 1, y + Math.sin(a) * rad), z);
    });
    const stroke = (pts, color, width, close = true) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
      if (close) c.closePath();
      c.stroke();
    };

    // Il mirino di dove arriva un colpo dall'alto
    function target(a, k, flash) {
      poly(circle(a.x, a.y, a.radius), `rgba(255, 45, 80, ${0.14 + k * 0.28})`);
      stroke(circle(a.x, a.y, a.radius), INK, 3.6);
      stroke(circle(a.x, a.y, a.radius), flash ? "#ff5a6a" : "#ffd166", 2);
      poly(circle(a.x, a.y, a.radius * k), "rgba(20, 0, 20, 0.42)");
      const spin = K.clock() * 2;
      for (let i = 0; i < 4; i++) {
        const q = (i / 4) * TAU + spin;
        const at = (d) => P(a.x + Math.cos(q) * a.radius * d, a.y + Math.sin(q) * a.radius * d, 0.05);
        line(at(1.25 - k * 0.2), at(0.75), "#fdf3d3", 2);
      }
    }

    function decals() {
      const map = K.map();
      const t = K.t();
      const clock = K.clock();
      map.attacks.forEach((a) => {
        if (t < a.born) return;
        const k = clamp((t - a.born) / (a.at - a.born), 0, 1);
        const flash = Math.sin(t * (12 + k * 20)) > 0;
        if (a.type === "pugno" || a.type === "meteora") {
          if (t < a.at) target(a, k, flash);
        } else if (a.type === "braccio" && t < a.at) {
          // le frecce che scorrono dal lato da cui arriva
          const from = -a.dir * (map.rx - 0.4);
          for (let j = 0; j < 3; j++) {
            const x = from + a.dir * ((j * 1.5 + clock * 6) % 4.5);
            [-3.8, 0, 3.8].forEach((dy) => {
              const y = map.cy + dy;
              const pts = [P(x, y - 1, 0.05), P(x + a.dir * 0.9, y, 0.05), P(x, y + 1, 0.05)];
              stroke(pts, INK, 5, false);
              stroke(pts, flash ? "#ff5a6a" : "#ffd166", 2.6, false);
            });
          }
        } else if (a.type === "battimani" && t < a.at + 0.1) {
          const band = [P(-map.rx, a.y - a.half, 0.04), P(map.rx, a.y - a.half, 0.04), P(map.rx, a.y + a.half, 0.04), P(-map.rx, a.y + a.half, 0.04)];
          poly(band, `rgba(255, 45, 80, ${0.16 + k * 0.26})`);
          for (let x = -map.rx; x < map.rx - 1; x += 2) {
            const d = (clock * 3) % 2;
            poly([P(x + d, a.y - a.half, 0.05), P(x + d + 0.7, a.y - a.half, 0.05), P(x + d + 1.3, a.y + a.half, 0.05), P(x + d + 0.6, a.y + a.half, 0.05)], "rgba(255, 210, 100, 0.2)");
          }
          stroke([band[0], band[1]], flash ? "#ff5a6a" : "#ffd166", 2.4, false);
          stroke([band[3], band[2]], flash ? "#ff5a6a" : "#ffd166", 2.4, false);
        } else if (a.type === "onda") {
          const ring = (rad, color, width) => {
            let part = [];
            for (let i = 0; i <= 60; i++) {
              const q = Math.PI + (i / 60) * Math.PI;
              const x = a.x + Math.cos(q) * rad;
              const y = a.y + Math.sin(q) * rad;
              const on = (x / map.rx) ** 2 + ((y - map.cy) / map.ry) ** 2 < 1.15 && y > near();
              if (on) part.push(P(x, y, 0.1));
              if ((!on || i === 60) && part.length > 1) stroke(part, color, width, false);
              if (!on) part = [];
            }
          };
          const q = a.radius(t);
          if (q === null) {
            for (let j = 1; j <= 3; j++) ring(j * 1.3 * k + 0.6, `rgba(255, 210, 100, ${0.3 + (flash ? 0.45 : 0.15)})`, 2);
          } else {
            const s = P(0, map.cy, 0)[2];
            ring(q - 0.5, "rgba(120, 220, 255, 0.3)", s * 0.3);
            ring(q, INK, s * 0.34);
            ring(q, "#8ff0ff", s * 0.24);
            ring(q, "#ffffff", s * 0.09);
          }
        } else if (a.type === "lancetta") {
          const beamTo = (angle) => {
            const dx = Math.cos(angle), dy = Math.sin(angle);
            const len = 1 / Math.hypot(dx / map.rx, dy / map.ry);
            return [a.x + dx * len, Math.max(near(), a.y + dy * len)];
          };
          if (t < a.at) {
            const end = beamTo(a.angle(a.at));
            for (let j = 0; j < 9; j++) {
              const d = (j + (clock * 3) % 1) / 9;
              const p = P(a.x + (end[0] - a.x) * d, a.y + (end[1] - a.y) * d, 0.08);
              c.fillStyle = flash ? "#ff5a6a" : "#ffd166";
              c.fillRect(p[0] - 2, p[1] - 2, 4, 4);
            }
            // le freccette che dicono da che parte gira
            const turn = [];
            for (let j = 0; j <= 8; j++) {
              const q = a.angle(a.at) + a.dir * (j / 8) * 1.1;
              turn.push(P(a.x + Math.cos(q) * 3.4, a.y + Math.sin(q) * 3.4, 0.08));
            }
            stroke(turn, "#fdf3d3", 2, false);
            const q = a.angle(a.at) + a.dir * 1.4;
            const tip = P(a.x + Math.cos(q) * 3.4, a.y + Math.sin(q) * 3.4, 0.08);
            c.fillStyle = "#fdf3d3";
            c.beginPath();
            c.arc(tip[0], tip[1], 3.4, 0, TAU);
            c.fill();
          } else if (t < a.end - 0.3) {
            const angle = a.angle(t);
            const end = beamTo(angle);
            const from = P(a.x, a.y, 0.35);
            const to = P(end[0], end[1], 0.35);
            // la scia
            for (let j = 1; j <= 4; j++) {
              const old = beamTo(angle - a.dir * j * 0.07);
              line(from, P(old[0], old[1], 0.35), `rgba(255, 60, 140, ${0.22 - j * 0.045})`, from[2] * 0.4);
            }
            line(from, to, "rgba(255, 50, 120, 0.4)", from[2] * 0.62);
            line(from, to, "#ff2e74", from[2] * 0.3);
            line(from, to, "#ffe6f0", from[2] * 0.11);
            glow(c, to[0], to[1], from[2] * 0.9, "255, 90, 150", 0.8);
          }
        } else if (a.type === "risucchio" && t < a.at + 2.8) {
          const fill = clamp((t - a.at) / 2.6, 0, 1);
          poly(circle(a.x, a.y, a.core), `rgba(190, 90, 255, ${0.22 + fill * 0.3})`);
          stroke(circle(a.x, a.y, a.core), flash ? "#e0b0ff" : "#ff7ad9", 2.4);
          poly(circle(a.x, a.y, a.core * fill), "rgba(255, 230, 120, 0.45)");
          // le strisce che vengono tirate dentro
          for (let j = 0; j < 14; j++) {
            const q = (j / 14) * TAU + clock * 0.7;
            const d = a.pull * (1 - ((clock * 0.9 + noise(j)) % 1) * 0.7);
            const from = P(a.x + Math.cos(q) * d, Math.max(near(), a.y + Math.sin(q) * d), 0.08);
            const to = P(a.x + Math.cos(q + 0.16) * (d - 0.8), Math.max(near(), a.y + Math.sin(q + 0.16) * (d - 0.8)), 0.08);
            line(from, to, "rgba(220, 170, 255, 0.75)", 1.8);
          }
        }
      });
      // le botte appena arrivate
      fx.forEach((f) => {
        const age = clock - f.at;
        if (f.type !== "pugno" && f.type !== "meteora") return;
        const big = f.type === "pugno" ? 1 : 0.6;
        const w = age / 0.45;
        if (w < 1) {
          stroke(circle(f.x, f.y, (0.6 + w * 2.6) * big), `rgba(255, 244, 214, ${1 - w})`, 4 * (1 - w) + 1);
          poly(circle(f.x, f.y, 1.6 * big * (1 - w)), `rgba(255, 200, 100, ${0.8 * (1 - w)})`);
        }
      });
    }

    // ---- quello che sta in aria, da mettere in ordine di profondità con i corridori ----
    function airborne(at, items) {
      const map = K.map();
      const t = K.t();
      const clock = K.clock();
      const fury = map.phase() === 3;
      map.attacks.forEach((a) => {
        if (t < a.born) return;
        if (a.type === "pugno") {
          // quanto è alta la mano: aspetta lassù, piomba, resta, torna su
          let z = 8.5 + Math.max(0, 0.35 - (t - a.born)) * 8;
          if (t >= a.at) z = t < a.at + 0.3 ? 0.55 : 0.55 + (t - a.at - 0.3) * 20;
          else if (a.at - t < 0.22) z = 0.55 + ((a.at - t) / 0.22) * 7.9;
          const side = a.x >= 0 ? 1 : -1;
          if (a.y < near() || t - a.born < 0.1) return;
          items.push({
            key: a.y - 0.05,
            draw: () => {
              const tip = P(a.x, a.y, z);
              const u = Math.max(at.u, (tip[2] * a.radius) / 14);
              const from = [at.x + side * 25 * at.u, at.y - 13 * at.u];
              const wrist = [tip[0], tip[1] - 10 * u];
              const elbow = [(from[0] + wrist[0]) / 2 + side * 28, Math.min(from[1], wrist[1]) - 14];
              armSheet(from, elbow, wrist, [8 * at.u, 6.6 * at.u, 6 * u], fury).put(c, 0, 0, 1);
              handSheet("fist", fury).put(c, tip[0], tip[1], u, { flip: side > 0 });
              if (t > a.at - 0.22 && t < a.at + 0.05) {
                for (let i = -2; i <= 2; i++) line([tip[0] + i * 7 * u, tip[1] - 20 * u], [tip[0] + i * 7 * u, tip[1] - (38 - Math.abs(i) * 6) * u], "rgba(255, 244, 214, 0.55)", 2);
              }
            }
          });
        } else if (a.type === "meteora" && t < a.at) {
          const left = a.at - t;
          if (left > 0.7 || a.y < near()) return;
          items.push({
            key: a.y - 0.04,
            draw: () => {
              const pos = (l) => P(a.x + l * 4, a.y, 0.4 + l * 13);
              const now = pos(left);
              const s = now[2];
              for (let j = 5; j >= 1; j--) {
                const p = pos(left + j * 0.035);
                A.ellipse(c, p[0], p[1], s * 0.34 * (1 - j / 7), s * 0.34 * (1 - j / 7), ["#fff3b0", "#ffd166", "#ff8a2a", "#e5432f", "rgba(150, 50, 120, 0.7)"][j - 1]);
              }
              glow(c, now[0], now[1], s * 0.9, "255, 140, 50", 0.75);
              rockSheet(Math.floor(noise(a.x) * 3)).put(c, now[0], now[1], s / 14, { rot: clock * 7 });
            }
          });
        } else if (a.type === "braccio") {
          if (t < a.at - 0.35) return;
          const x = a.front(Math.max(a.at, t));
          const ya = Math.max(near(), map.near);
          const rise = clamp((a.at - t) / 0.35, 0, 1) * 4;
          if (t >= a.at) {
            const q = clamp(x, -map.rx - 0.5, map.rx + 0.5);
            poly([P(q - 0.7, ya, 0.02), P(q + 0.7, ya, 0.02), P(q + 0.7, map.far, 0.02), P(q - 0.7, map.far, 0.02)], "rgba(20, 0, 34, 0.4)");
          }
          if (t > a.end - 0.2) return;
          items.push({
            key: map.cy,
            draw: () => {
              const tip = P(x, ya + 1, 0.55 + rise);
              const mid = P(x, map.far - 1.5, 0.7 + rise);
              const from = [at.x - a.dir * 25 * at.u, at.y - 13 * at.u];
              const u = (tip[2] * 1.5) / 13;
              armSheet(from, mid, [tip[0], tip[1] - 9 * u], [8 * at.u, mid[2] * 0.6, tip[2] * 0.66], fury).put(c, 0, 0, 1);
              handSheet("fist", fury).put(c, tip[0], tip[1], u, { flip: a.dir < 0, rot: -a.dir * 0.35 });
              if (t >= a.at) {
                for (let i = 0; i < 6; i++) {
                  const p = P(x - a.dir * (0.6 + ((clock * 5 + i * 0.4) % 1.6)), ya + 0.5 + i * ((map.far - ya) / 7), 0.3 + noise(i) * 0.5);
                  line(p, [p[0] - a.dir * p[2] * 0.9, p[1]], "rgba(255, 244, 214, 0.6)", 2);
                }
              }
            }
          });
        } else if (a.type === "battimani") {
          if (a.y < near() - 1) return;
          // le manone aspettano ai lati e poi si chiudono
          const rush = clamp(1 - (a.at - t) / 0.3, 0, 1);
          const after = clamp((t - a.at - 0.35) / 0.5, 0, 1);
          const wind = smooth(clamp((t - a.born) / 0.5, 0, 1));
          const d = map.rx + 0.6 + wind * 0.8 - rush * rush * (map.rx - 0.2) + after * (map.rx + 1);
          items.push({
            key: a.y - 0.03,
            draw: () => {
              [-1, 1].forEach((s) => {
                const tip = P(s * d, a.y, 0.9);
                const u = (tip[2] * 2.3) / 18;
                const from = [at.x + s * 25 * at.u, at.y - 13 * at.u];
                const wrist = [tip[0] + s * 13 * u, tip[1] + 3 * u];
                armSheet(from, [wrist[0] + s * 26, (from[1] + wrist[1]) / 2 - 8], wrist, [8 * at.u, 6.6 * at.u, 4.4 * u], fury).put(c, 0, 0, 1);
                handSheet("palm", fury).put(c, tip[0], tip[1], u, { flip: s > 0 });
              });
              if (t >= a.at && t < a.at + 0.3) {
                const k = (t - a.at) / 0.3;
                const m = P(0, a.y, 1);
                glow(c, m[0], m[1], m[2] * (2 + k * 5), "255, 244, 214", 0.9 * (1 - k));
                for (let i = 0; i < 12; i++) {
                  const q = (i / 12) * TAU;
                  line([m[0] + Math.cos(q) * m[2] * k * 2, m[1] + Math.sin(q) * m[2] * k * 1.4], [m[0] + Math.cos(q) * m[2] * (0.8 + k * 3), m[1] + Math.sin(q) * m[2] * (0.6 + k * 2)], `rgba(255, 244, 214, ${1 - k})`, 2.4);
                }
                line(P(-map.rx, a.y, 0.6), P(map.rx, a.y, 0.6), `rgba(255, 220, 130, ${1 - k})`, m[2] * 0.5 * (1 - k));
              }
            }
          });
        } else if (a.type === "lancetta") {
          const k = smooth(clamp((t - a.born) / 0.6, 0, 1));
          const out = smooth(clamp((t - a.end + 0.35) / 0.35, 0, 1));
          items.push({
            key: a.y - 0.02,
            draw: () => {
              const p = P(a.x, a.y, 2.3 + (1 - k) * 8 + out * 8 + Math.sin(clock * 5) * 0.12);
              const floor = P(a.x, a.y, 0.3);
              if (t >= a.at && !out) {
                line([p[0], p[1] + 4], floor, "rgba(255, 50, 120, 0.55)", floor[2] * 0.34);
                line([p[0], p[1] + 4], floor, "#ffe6f0", floor[2] * 0.1);
              }
              ufo(p[0], p[1], p[2] / 17, clock * 2);
              glow(c, p[0], p[1] + p[2] * 0.3, p[2] * 0.5, "255, 80, 140", t < a.at ? 0.4 + k * 0.5 : 0.8);
            }
          });
        } else if (a.type === "risucchio") {
          const k = smooth(clamp((t - a.born) / 0.6, 0, 1));
          const out = smooth(clamp((t - a.at - 2.9) / 0.4, 0, 1));
          items.push({
            key: a.y - 0.02,
            draw: () => {
              const p = P(a.x, a.y, 4.6 + (1 - k) * 7 + out * 9 + Math.sin(clock * 5) * 0.15);
              const floor = P(a.x, a.y, 0);
              if (t >= a.at && t < a.at + 2.8) {
                const wide = a.core * floor[2];
                const g = c.createLinearGradient(0, p[1], 0, floor[1]);
                g.addColorStop(0, "rgba(230, 180, 255, 0.55)");
                g.addColorStop(1, "rgba(180, 90, 255, 0.08)");
                poly([[p[0] - p[2] * 0.4, p[1]], [p[0] + p[2] * 0.4, p[1]], [floor[0] + wide, floor[1]], [floor[0] - wide, floor[1]]], g);
                for (let j = 0; j < 4; j++) {
                  const q = (clock * 0.9 + j / 4) % 1;
                  c.strokeStyle = `rgba(255, 220, 255, ${0.7 * (1 - q)})`;
                  c.lineWidth = 2;
                  c.beginPath();
                  c.ellipse(floor[0], floor[1] + (p[1] - floor[1]) * q, wide * (1 - q * 0.7), wide * (1 - q * 0.7) * 0.34, 0, 0, TAU);
                  c.stroke();
                }
                if (t >= a.at + 2.6) glow(c, floor[0], floor[1] - floor[2], floor[2] * 3, "255, 240, 255", 0.95);
              }
              ufo(p[0], p[1], p[2] / 15, clock * 3);
            }
          });
        } else if (a.type === "omino") {
          if (a.y < near()) return;
          items.push({
            key: a.y,
            draw: () => {
              const drop = clamp(1 - (t - a.at) / 0.45, 0, 1);
              if (t < a.at) return;
              const sink = a.fell ? Math.max(0, t - a.popAt) : 0;
              const hop = a.popAt === null && drop === 0 ? Math.abs(Math.sin(t * 11 + a.born)) * 0.18 : 0;
              const p = P(a.x, a.y, drop * drop * 6 + hop - sink * sink * 14);
              const floor = P(a.x, a.y, 0);
              const u = p[2] / 17;
              if (!a.fell) A.ellipse(c, floor[0], floor[1], 0.45 * floor[2], 0.18 * floor[2], "rgba(10, 0, 20, 0.45)");
              if (a.popAt !== null && !a.fell) {
                const q = clamp((t - a.popAt) / 0.5, 0, 1);
                glow(c, p[0], p[1] - 10 * u, (10 + q * 22) * u, "150, 255, 120", 1 - q);
                for (let i = 0; i < 10; i++) {
                  const ang = (i / 10) * TAU;
                  A.ellipse(c, p[0] + Math.cos(ang) * q * 22 * u, p[1] - 10 * u + Math.sin(ang) * q * 15 * u + q * q * 12 * u, 3 * u * (1 - q), 3 * u * (1 - q), i % 2 ? "#76d262" : "#c4f48c");
                }
                return;
              }
              // poco prima di scoppiare lampeggia
              const fuse = a.end - t < 1.2 && Math.sin(t * 26) > 0;
              if (fuse) glow(c, p[0], p[1] - 12 * u, 18 * u, "255, 80, 60", 0.9);
              impSheet(Math.floor(t * 9) % 2, fuse).put(c, p[0], p[1], u, { flip: a.dir < 0 });
            }
          });
        }
      });
      // le schegge
      fx.forEach((f) => {
        const age = clock - f.at;
        if ((f.type !== "pugno" && f.type !== "meteora") || age > 0.8 || f.y < near()) return;
        items.push({
          key: f.y - 0.06,
          draw: () => {
            const n = f.type === "pugno" ? 14 : 7;
            for (let i = 0; i < n; i++) {
              const q = (i / n) * TAU + noise(i + f.x);
              const v = 2 + noise(i * 3 + f.y) * 3;
              const z = Math.max(0, age * (4 + noise(i) * 5) - age * age * 12);
              const p = P(f.x + Math.cos(q) * v * age, f.y + Math.sin(q) * v * age * 0.6, z);
              const s = p[2] * (0.1 + noise(i + 2) * 0.1) * (1 - age / 0.8);
              c.save();
              c.translate(p[0], p[1]);
              c.rotate(age * 9 + i);
              c.fillStyle = INK;
              c.fillRect(-s - 1, -s - 1, s * 2 + 2, s * 2 + 2);
              c.fillStyle = i % 3 === 0 ? "#ffb03a" : i % 3 === 1 ? "#9aa2cc" : "#646b95";
              c.fillRect(-s, -s, s * 2, s * 2);
              c.restore();
            }
          }
        });
      });
    }

    function scene(runners, drawRunner) {
      const map = K.map();
      const at = place();
      fx = fx.filter((f) => K.clock() - f.at < 1 && K.clock() >= f.at);
      alien(at);
      thrusters();
      map.tiles.slice().sort((a, b) => b.y - a.y).forEach(tile);
      decals();
      const items = runners.map((r) => ({ key: r.y, draw: () => drawRunner(r) }));
      airborne(at, items);
      items.sort((a, b) => b.key - a.key).forEach((item) => item.draw());
      if (map.won) prize(at, runners);
    }

    // La corona vola dalla testa dell'alieno a quella di chi ha vinto
    function prize(at, runners) {
      const map = K.map();
      const t = K.clock();
      const age = t - map.won.at;
      const who = runners.find((r) => r.id === map.won.id);
      // i coriandoli
      for (let i = 0; i < 70; i++) {
        const k = (age * (0.25 + noise(i) * 0.3) + noise(i + 3)) % 1;
        c.fillStyle = ["#ffd166", "#ef476f", "#4cc9f0", "#76d262", "#fdf3d3"][i % 5];
        c.globalAlpha = clamp(age, 0, 1);
        c.fillRect(noise(i + 8) * W + Math.sin(t * 3 + i) * 7, k * (H + 20) - 10, 3, 3 + Math.sin(t * 9 + i) * 2);
      }
      c.globalAlpha = 1;
      if (!who) return;
      const e = smooth(clamp(age / 1.5, 0, 1));
      const from = [at.x, at.y - 54 * at.u];
      const head = P(who.x, who.y, Math.max(0, who.z) + 2.05);
      const x = from[0] + (head[0] - from[0]) * e;
      const y = from[1] + (head[1] - from[1]) * e - Math.sin(e * Math.PI) * 40;
      const u = at.u * 0.92 + (head[2] * 0.04 - at.u * 0.92) * e;
      glow(c, x, y - 8 * u, 40, "255, 220, 110", 0.6);
      crownSheet().put(c, x, y, u, { rot: (1 - e) * age * 6 });
      for (let i = 0; i < 8; i++) {
        const q = (i / 8) * TAU + t * 2;
        A.drawStar(c, x + Math.cos(q) * 24, y - 8 + Math.sin(q) * 13, 3.5, i % 2 ? "#ffd166" : "#fdf3d3");
      }
    }

    // Dal gioco: è appena arrivata una botta
    function event(e) {
      if (e.kind === "impact") fx.push({ type: e.type, x: e.x, y: e.y, at: K.clock() });
    }

    return { backdrop, below, scene, event, haze: "60, 30, 110" };
  };
})(typeof window !== "undefined" ? window : globalThis);
