// ==========================================
// EXTRA/CORSA_GIGANTI.JS - Dio (Paradiso) e il demonio (Inferno): giganti in fondo alla pista
// Alzano le braccia e scagliano le file di blocchi, si agitano quando si va veloci, ridono se
// qualcuno cade e si arrabbiano se ti salvi. Solo disegni: le regole stanno in corsa_blocchi.js.
// ==========================================
(function (root) {
  const INK = "#1a0b10";
  const TAU = Math.PI * 2;
  const LAUGH = 1.6;    // quanto durano la risata e l'arrabbiatura (secondi)
  const ANGER = 1.8;

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  // Dove stanno le mani (in "quadretti": x dal centro, y in alto dal fondo della pista)
  const REST = [25, 13];
  const HIGH = [29, 33];
  const DOWN = [31, 5];

  // Il lancio segue la fila appena nata: prima carica, poi giù, poi si ricompone
  function throwPose(map) {
    const newest = map.waves[map.waves.length - 1];
    const d = newest ? newest.y - map.Y1 : -9;
    if (d > 5.2 || d < 0) return { hand: REST, charge: 0, flash: 0 };
    if (d > 3) {
      const k = clamp((5 - d) / 2);
      return { hand: mix(REST, HIGH, k), charge: k, flash: 0 };
    }
    if (d > 2) {
      const k = clamp(3 - d);
      return { hand: mix(HIGH, DOWN, k), charge: 1 - k, flash: k };
    }
    return { hand: mix(REST, DOWN, clamp(d / 2)), charge: 0, flash: clamp(d / 2) };
  }

  // c = tela, cx/by = centro e base sullo schermo, u = lato di un quadretto
  function painter(c, cx, by, u) {
    const rect = (x, top, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(cx + x * u, by - top * u, w * u + 0.4, h * u + 0.4);
    };
    // un pezzo fatto di rettangoli, con il contorno scuro tutto intorno
    const part = (list, color, edge = 0.7) => {
      list.forEach(([x, top, w, h]) => rect(x - edge, top + edge, w + edge * 2, h + edge * 2, INK));
      list.forEach(([x, top, w, h]) => rect(x, top, w, h, color));
    };
    // lo stesso pezzo a destra e a sinistra
    const both = (list) => list.concat(list.map(([x, top, w, h]) => [-x - w, top, w, h]));
    const glow = (x, y, rx, ry, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(cx + x * u, by - y * u, rx * u, ry * u, 0, 0, TAU);
      c.fill();
    };
    // braccio a quadretti dalla spalla alla mano
    const arm = (from, to, thick, color) => {
      const elbow = [(from[0] + to[0]) / 2 + Math.sign(from[0]) * 4, (from[1] + to[1]) / 2 - 3];
      const pts = [];
      [[from, elbow], [elbow, to]].forEach(([a, b], seg) => {
        for (let i = 0; i <= 4; i++) {
          const [x, y] = mix(a, b, i / 4);
          const size = thick - (seg * 4 + i) * 0.18;
          pts.push([Math.round(x - size / 2), Math.round(y + size / 2), size, size]);
        }
      });
      part(pts, color);
    };
    return { rect, part, both, glow, arm };
  }

  // ---- DIO ----
  function god(p, st) {
    const { rect, part, both, glow, arm } = p;
    const { t, mood, hot, hand, charge, bob } = st;
    const angry = mood === "angry";
    const laugh = mood === "laugh";
    const skin = angry ? "#ef8d72" : "#f2c39a";
    // aura e aureola
    glow(0, 28 + bob, 22 + hot * 5 + Math.sin(t * 3), 20 + hot * 4, angry ? "rgba(255, 150, 90, 0.35)" : "rgba(255, 244, 180, 0.4)");
    part([[-9, 47 + bob, 18, 2], [-12, 46 + bob, 3, 2], [9, 46 + bob, 3, 2]], "#ffd24a", 0.5);
    // tunica
    part([[-19, 13, 38, 16], [-15, 16, 30, 4], [-9, 18, 18, 3]], "#fbf7ea");
    both([[-19, 11, 4, 14], [-11, 9, 2, 12]]).forEach((r) => rect(...r, "#d9d0ba"));
    [[5, 17], [7, 15], [9, 13], [11, 11], [13, 9], [15, 7], [17, 5]].forEach(([x, y]) => rect(x - 1, y, 4, 2, "#e6b54a"));
    // braccia
    [-1, 1].forEach((s) => {
      const h = [s * hand[0], hand[1]];
      arm([s * 15, 13], h, 8, "#fbf7ea");
      part([[h[0] - 4, h[1] + 4, 8, 7]], skin);
      for (let i = 0; i < 4; i++) rect(h[0] - 4 + i * 2.2, h[1] + 6, 1.4, 2.4, skin);
      if (charge > 0) {
        glow(h[0], h[1] + 9, 3 + charge * 4, 3 + charge * 4, "rgba(255, 236, 140, 0.65)");
        glow(h[0], h[1] + 9, 1.5 + charge * 2, 1.5 + charge * 2, "#ffffff");
      }
    });
    // capelli, viso
    part([[-11, 40 + bob, 22, 4], [-13, 37 + bob, 26, 15], [-15, 29 + bob, 30, 8]], "#e9edf6");
    part([[-8, 37 + bob, 16, 15]], skin);
    rect(-8, 37 + bob, 16, 2, "#e9edf6");
    // barba e baffi
    part([[-10, 26 + bob, 20, 8], [-8, 19 + bob, 16, 4], [-6, 15 + bob, 12, 3], [-3, 12 + bob, 6, 3]], "#ffffff");
    [[-6, 20], [-2, 17], [2, 21], [5, 19]].forEach(([x, y]) => rect(x, y + bob, 1, 4, "#c9d1e2"));
    part([[-7, 26 + bob, 6, 3], [1, 26 + bob, 6, 3], [-9, 24 + bob, 3, 2], [6, 24 + bob, 3, 2]], "#f1f4fa", 0.4);
    // bocca
    if (laugh) {
      rect(-4, 23 + bob, 8, 5, INK);
      rect(-3, 23 + bob, 6, 1, "#ffffff");
      rect(-2, 20 + bob, 4, 2, "#d9546a");
    } else if (angry) {
      rect(-3, 22 + bob, 6, 2, INK);
      rect(-4, 21 + bob, 2, 2, INK);
      rect(2, 21 + bob, 2, 2, INK);
    } else rect(-2, 23 + bob, 4, 1.4, "#8a4a4a");
    // naso, occhi, sopracciglia
    part([[-2, 30 + bob, 4, 5]], angry ? "#e0745e" : "#e5a87f", 0.3);
    [-1, 1].forEach((s) => {
      const x = s < 0 ? -7 : 3;
      if (laugh) {
        rect(x, 31 + bob, 1.4, 1.4, INK);
        rect(x + 1.3, 32 + bob, 1.4, 1.4, INK);
        rect(x + 2.6, 31 + bob, 1.4, 1.4, INK);
      } else {
        rect(x, 32 + bob, 4, 2.6, "#ffffff");
        rect(x + 1.2, 32 + bob, 1.8, 2.6, hot > 0.6 || angry ? "#2f7fe0" : "#27313f");
      }
      // sopracciglia: aggrottate quando si arrabbia
      const frown = angry ? 2 : hot > 0.6 ? 1 : 0;
      const bx = s < 0 ? -8 : 2;
      part([[bx, 35 + bob - (s < 0 ? 0 : frown), 3, 2], [bx + 3, 35 + bob - (s < 0 ? frown : 0), 3, 2]], "#ffffff", 0.4);
    });
    // fulmini di rabbia
    if (angry) {
      [-22, 18].forEach((x, i) => {
        const y = 42 + Math.sin(t * 20 + i) * 1.5;
        part([[x, y, 4, 4], [x - 2, y - 3, 4, 4], [x + 1, y - 6, 4, 3], [x - 1, y - 8, 3, 4]], "#fff06a", 0.6);
      });
    }
  }

  // ---- IL DEMONIO ----
  function devil(p, st) {
    const { rect, part, both, glow, arm } = p;
    const { t, mood, hot, hand, charge, bob } = st;
    const angry = mood === "angry";
    const laugh = mood === "laugh";
    const skin = angry ? "#ff3b2f" : "#d62f37";
    const dark = "#8e1620";
    glow(0, 26 + bob, 23 + hot * 5 + Math.sin(t * 7), 20 + hot * 4, angry ? "rgba(255, 210, 60, 0.45)" : "rgba(255, 120, 30, 0.3)");
    // ali
    const flap = Math.sin(t * (2 + hot * 4)) * 2;
    part(both([
      [-24, 30 + flap, 10, 14], [-29, 34 + flap, 7, 10], [-33, 36 + flap, 5, 6],
      [-33, 30 + flap, 2, 6], [-28, 24 + flap, 2, 7], [-22, 18 + flap, 2, 5]
    ]), "#4b0c1c");
    // petto
    part([[-17, 13, 34, 16], [-12, 16, 24, 4], [-6, 19, 12, 4]], skin);
    both([[-10, 11, 8, 1.6], [-2, 9, 1.4, 10]]).forEach((r) => rect(...r, dark));
    part([[-17, 3, 34, 6]], "#2a1118");
    rect(-3, 3, 6, 3, "#ffb52e");
    // braccia
    [-1, 1].forEach((s) => {
      const h = [s * hand[0], hand[1]];
      arm([s * 15, 13], h, 8, skin);
      part([[h[0] - 4, h[1] + 4, 8, 7]], skin);
      for (let i = 0; i < 3; i++) {
        part([[h[0] - 4 + i * 3, h[1] + 7, 2, 3]], skin, 0.4);
        rect(h[0] - 3.5 + i * 3, h[1] + 9, 1, 2.4, INK);
      }
      if (charge > 0) {
        const r = 3 + charge * 4;
        glow(h[0], h[1] + 10, r, r * 1.15, "rgba(255, 140, 30, 0.8)");
        glow(h[0], h[1] + 9, r * 0.55, r * 0.6, "#ffe27a");
      }
    });
    // corna, orecchie, testa
    part(both([[-11, 39 + bob, 5, 5], [-14, 42 + bob, 4, 5], [-14, 45 + bob, 3, 4]]), "#f1dfae");
    part(both([[-13, 31 + bob, 4, 4], [-15, 34 + bob, 3, 4]]), skin);
    part([[-9, 38 + bob, 18, 17], [-7, 22 + bob, 14, 3], [-4, 19 + bob, 8, 2]], skin);
    both([[-9, 30 + bob, 2, 8]]).forEach((r) => rect(...r, dark));
    // attaccatura a punta
    part([[-6, 39 + bob, 12, 2], [-3, 37 + bob, 6, 2], [-1, 35 + bob, 2, 1]], "#22090f", 0.3);
    // occhi gialli e sopracciglia cattive
    [-1, 1].forEach((s) => {
      const x = s < 0 ? -7 : 2;
      if (laugh) {
        rect(x, 30 + bob, 1.6, 1.4, INK);
        rect(x + 1.6, 31 + bob, 1.8, 1.4, INK);
        rect(x + 3.4, 30 + bob, 1.6, 1.4, INK);
      } else {
        if (hot > 0.5 || angry) glow(x + 2.5, 29.8 + bob, 4.5, 3, "rgba(255, 220, 60, 0.5)");
        rect(x, 31 + bob, 5, 2.8, "#ffd93b");
        rect(x + 2, 31 + bob, 1.2, 2.8, INK);
      }
      const bx = s < 0 ? -8 : 2;
      const up = angry ? 2 : 1;
      part([[bx, 34 + bob + (s < 0 ? up : 0), 3, 1.8], [bx + 3, 34 + bob + (s < 0 ? 0 : up), 3, 1.8]], "#22090f", 0.3);
    });
    part([[-1.5, 29 + bob, 3, 3]], dark, 0.3);
    // ghigno con le zanne
    if (laugh) {
      rect(-6, 26 + bob, 12, 7, INK);
      rect(-3, 21 + bob, 6, 2, "#ff6a5a");
      both([[-5, 26, 2, 3]]).forEach(([x, top, w, h]) => rect(x, top + bob, w, h, "#ffffff"));
    } else if (angry) {
      rect(-5, 25 + bob, 10, 4, INK);
      for (let x = -4; x < 4; x += 2) rect(x, 25 + bob, 1, 1.6, "#ffffff");
      both([[-4, 22, 1.6, 1.6]]).forEach(([x, top, w, h]) => rect(x, top + bob, w, h, "#ffffff"));
    } else {
      rect(-6, 25 + bob, 12, 2.4, INK);
      rect(-7, 26 + bob, 2, 2, INK);
      rect(5, 26 + bob, 2, 2, INK);
      both([[-4, 25, 1.6, 2.6]]).forEach(([x, top, w, h]) => rect(x, top + bob, w, h, "#ffffff"));
    }
    // pizzetto
    part([[-3, 19 + bob, 6, 3], [-2, 16 + bob, 4, 2], [-1, 14 + bob, 2, 2]], "#22090f", 0.3);
    // fumo dalle orecchie quando è furioso
    if (angry) {
      [-1, 1].forEach((s) => [0, 1, 2].forEach((i) => {
        const k = (t * 2 + i / 3) % 1;
        glow(s * (16 + k * 9), 34 + k * 12, 2 + k * 3, 2 + k * 3, `rgba(220, 210, 210, ${0.8 - k * 0.7})`);
      }));
    }
  }

  // Disegna il gigante di quella pista, con i piedi nascosti dietro al fondo
  function draw(c, kind, map, P, clock) {
    const base = P(0, map.Y1 + 0.6, 0);
    const u = 1.9 * clamp(base[2] / 9.6, 0.8, 2.05);
    const feel = map.mood;
    const age = feel ? clock - feel.at : 99;
    let mood = feel && age >= 0 && age < (feel.kind === "laugh" ? LAUGH : ANGER) ? feel.kind : "calm";
    const hot = clamp((map.speed / (map.baseSpeed || map.speed) - 1) / 0.9);
    let { hand, charge, flash } = throwPose(map);
    if (mood === "angry") {
      // pugni in aria che tremano
      hand = [27 + Math.sin(clock * 30) * 1.2, 31 + Math.cos(clock * 26) * 1.5];
      charge = 0;
    }
    // La presentazione: spunta dalle nuvole (o dal fumo), carica e scaglia la prima fila
    const show = map.intro;
    let rise = 0;
    if (show !== undefined) {
      const up = clamp((show - 0.2) / 1);
      rise = (1 - up * up * (3 - 2 * up)) * 50;
      const k = clamp((show - 1.3) / 1);
      const down = clamp((show - 2.45) / 0.2);
      hand = down > 0 ? mix(HIGH, DOWN, down) : mix(REST, HIGH, k);
      charge = down > 0 ? 1 - down : k;
      flash = show > 2.5 ? clamp(1 - (show - 2.5) / 0.9) : 0;
      if (show > 3 && kind === "inferno") mood = "laugh";
    }
    const bob = mood === "laugh" ? Math.round(Math.abs(Math.sin(clock * 13)) * 2) : Math.round(Math.sin(clock * 2) * 0.8);
    const shake = mood === "angry" || hot > 0.8 ? Math.sin(clock * 40) * u * 0.4 : 0;

    c.save();
    c.beginPath();
    c.rect(-20, -20, c.canvas.width, base[1] + 20);
    c.clip();
    const p = painter(c, base[0] + shake, base[1] + rise * u, u);
    (kind === "paradiso" ? god : devil)(p, { t: clock, mood, hot, hand, charge, bob });
    c.restore();

    const half = P(map.X, map.Y1, 0)[0] - base[0];
    const heaven = kind === "paradiso";
    // nuvole o fumo alla base: il gigante esce da lì
    for (let i = 0; i < 9; i++) {
      const x = base[0] + (i - 4) * half * 0.27 + Math.sin(clock * 1.3 + i) * 2;
      c.fillStyle = heaven ? "rgba(255, 255, 255, 0.92)" : "rgba(58, 16, 20, 0.85)";
      c.beginPath();
      c.ellipse(x, base[1] - 1, half * 0.19, half * (i % 2 ? 0.1 : 0.13), 0, 0, TAU);
      c.fill();
    }
    return { base, half, flash };
  }

  // Il lampo da cui escono i blocchi: va disegnato sopra al fondo della pista
  function portal(c, kind, seen, clock) {
    const { base, half, flash } = seen;
    if (flash <= 0.02) return;
    const heaven = kind === "paradiso";
    const colors = heaven ? ["rgba(255, 226, 110, 0.45)", "rgba(255, 255, 255, 0.85)"] : ["rgba(255, 110, 20, 0.55)", "rgba(255, 226, 120, 0.85)"];
    c.save();
    c.globalAlpha = flash;
    colors.forEach((color, i) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(base[0], base[1] - 4, half * (1.05 - i * 0.25), (13 - i * 8) * (0.7 + flash * 0.5), 0, 0, TAU);
      c.fill();
    });
    for (let i = 0; i < 10; i++) {
      const k = (clock * 2.4 + i * 0.37) % 1;
      c.fillStyle = i % 2 ? "#ffffff" : heaven ? "#ffd24a" : "#ff8a2a";
      c.fillRect(base[0] + ((i * 37) % 19 - 9) / 9 * half, base[1] - 4 - k * 22, 3, 3);
    }
    c.restore();
  }

  root.CORSA_GIGANTI = { draw, portal };
})(typeof window !== "undefined" ? window : globalThis);
