// ==========================================
// EXTRA/MORITURI_SFIDE.JS - Le sfide di "Morituri", ognuna è un pezzo a sé
// Per aggiungerne una basta una nuova chiamata a add({ ... }): finisce da sola nella ruota
// e nell'allenamento. Tutto il caso esce da env.rng, così con lo stesso seme la sfida è
// uguale per tutti.
//
// add({
//   id, name, how        nome e istruzione di una riga
//   keys, a              tasti accesi sul telefono e scritta del tasto A
//   touch                "a" tocco ovunque = A | "sides" metà schermo | "dirs" verso il lato toccato | "pick" decide la sfida
//   theme                "giorno" | "tramonto" | "notte"
//   create(env)          -> { dur, update(dt, input, t), draw(c, t), done, result() -> { score, label } }
//   bot(rng, skill, level, seed) -> { score, label }     skill da 0 a 1
// })
// score: più alto è meglio. Chi ha il più basso perde una vita.
// ==========================================
(function () {
  if (!window.MORITURI_ART) return;
  const A = MORITURI_ART;
  const { W, H, GOLD, INK, clamp, ease, between } = A;
  const LIST = [];
  const add = (def) => LIST.push(def);
  const sec = (n) => `${Math.max(0, n).toFixed(2).replace(".", ",")} s`;
  const dec = (n) => n.toFixed(1).replace(".", ",");

  // ----------------------------------------
  // 1. RIFLESSI: estrai il gladio al segnale
  // ----------------------------------------
  const FAKES = ["FERMO...", "ASPETTA...", "QUASI...", "UNA GALLINA!", "NON ANCORA..."];
  add({
    id: "gladio", name: "ESTRAI IL GLADIO", how: "Premi A appena esce ORA! Se anticipi hai perso",
    keys: ["a"], a: "ESTRAI", touch: "a", theme: "tramonto",
    create({ rng, level, me, sfx }) {
      const go = rng.range(2.4, 5.2);
      const fakes = [];
      for (let t = rng.range(0.6, 1.3); t < go - 0.75; t += rng.range(0.9, 1.6)) {
        if (rng() < 0.45 + level * 0.08) fakes.push({ t, word: rng.pick(FAKES) });
      }
      let at = null;       // quando ho premuto
      let foul = false;
      let called = false;
      const seen = new Set();
      const g = {
        dur: go + 2.6, done: false,
        update(dt, input, t) {
          fakes.forEach((f) => {
            if (t >= f.t && !seen.has(f)) {
              seen.add(f);
              sfx("tick");
            }
          });
          if (!called && t >= go) {
            called = true;
            sfx("go");
          }
          if (at === null && input.hit.has("a")) {
            at = t;
            foul = t < go;
            sfx(foul ? "bad" : "slash");
          }
          if (at === null && t > go + 1.4) {
            at = t;
            sfx("bad");
          }
          if (at !== null && t > at + 1.15) g.done = true;
        },
        draw(c, t) {
          const react = at === null ? null : at - go;
          const win = at !== null && !foul && react < 1.4;
          const k = at === null ? 0 : ease((t - at) / 0.14);
          const lost = at !== null && !win;
          // Il gigante a destra
          c.save();
          c.translate(340 - (lost ? k * 60 : 0), 246);
          if (win) c.rotate(ease((t - at - 0.2) / 0.5) * 1.45);
          c.scale(-1, 1);
          A.drawGiant(c, 0, 0, 1.25, lost ? -2.9 + k * 2 : -2.7 + Math.sin(t * 3) * 0.05);
          c.restore();
          // Io a sinistra
          const x = 140 + (win ? k * 250 : 0);
          A.shadow(c, x, 246, 24);
          A.drawHero(c, me, x, 246, 2.2, { dir: "right", squash: lost ? k * 0.75 : 0 });
          if (win) A.drawSword(c, x + 30, 222, 1.3, 1.35);
          else if (!lost) A.drawSword(c, x + 10, 230, 1, 2.6 + Math.sin(t * 5) * 0.04);
          if (win && t - at < 0.3) {
            c.save();
            c.globalAlpha = 1 - (t - at) / 0.3;
            c.strokeStyle = "#ffffff";
            c.lineWidth = 7;
            c.beginPath();
            c.moveTo(150, 226);
            c.quadraticCurveTo(290, 170, 420, 214);
            c.stroke();
            c.restore();
          }
          const fake = fakes.find((f) => t >= f.t && t < f.t + 0.62);
          if (at === null && t < go) {
            A.pill(c, fake ? fake.word : "...", 240, 104, 20, "#fdf3d3", "rgba(26, 11, 16, 0.86)", "#8d99ae");
            if (fake && fake.word === "UNA GALLINA!") A.drawSprite(c, "hen", 190 + (t - fake.t) * 170, 262, 2, { frame: Math.floor(t * 12) });
          }
          if (t >= go && at === null) {
            const z = 1 + Math.max(0, 0.12 - (t - go)) * 5;
            c.fillStyle = `rgba(255, 255, 255, ${Math.max(0, 0.75 - (t - go) * 5)})`;
            c.fillRect(0, 0, W, H);
            A.title(c, "ORA!", 240, 128, 58 * z, "#ff5a3c");
          }
          if (at !== null) {
            if (win) A.title(c, sec(react), 240, 118, 36, react < 0.3 ? "#06d6a0" : GOLD);
            else A.title(c, foul ? "TROPPO PRESTO!" : "TROPPO TARDI!", 240, 116, 28, "#ff6b6b");
          }
        },
        result() {
          if (foul) return { score: -9000, label: "Troppo presto" };
          if (at === null || at - go >= 1.4) return { score: -8000, label: "Addormentato" };
          return { score: -(at - go) * 1000, label: sec(at - go) };
        }
      };
      return g;
    },
    bot(rng, skill) {
      if (rng() < 0.13 * (1 - skill)) return { score: -9000, label: "Troppo presto" };
      const s = clamp(0.47 - skill * 0.2 + rng.gauss() * 0.05, 0.19, 1.2);
      return { score: -s * 1000, label: sec(s) };
    }
  });

  // ----------------------------------------
  // 2. SCHIVARE: pioggia di frecce, con le monete del pubblico
  // ----------------------------------------
  add({
    id: "frecce", name: "PIOGGIA DI FRECCE", how: "Vai a destra e sinistra. Schiva le frecce, raccogli le monete",
    keys: ["left", "right"], a: "...", touch: "sides", theme: "giorno",
    create({ rng, level, me, sfx }) {
      const dur = 9;
      const GROUND = 246;
      const arrows = [];
      for (let t = 0.5, i = 0; t < dur - 0.7; i++) {
        const heat = t / dur;
        const burst = 1 + (rng() < 0.25 + heat * 0.4 ? 1 : 0) + (rng() < heat * 0.4 + level * 0.06 ? 1 : 0);
        const x = rng.range(50, 430);
        for (let k = 0; k < burst; k++) arrows.push({ t, x: clamp(x + k * 34 * (x > 240 ? -1 : 1), 46, 434), aim: k === 0 && i % 3 === 1, live: 0.78 - level * 0.03 });
        t += 0.46 - heat * 0.2 - level * 0.015;
      }
      const coins = Array.from({ length: 6 }, (_, i) => ({ t: 0.8 + i * 1.25 + rng.range(0, 0.4), x: rng.range(60, 420), got: false }));
      let x = 240;
      let dir = "down";
      let hitAt = null;
      let got = 0;
      let landed = 0;
      const g = {
        dur, done: false,
        update(dt, input, t) {
          if (hitAt !== null) {
            if (t > hitAt + 1) g.done = true;
            return;
          }
          const vx = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
          x = clamp(x + vx * 172 * dt, 44, 436);
          dir = vx > 0 ? "right" : vx < 0 ? "left" : "down";
          arrows.forEach((a) => {
            if (a.aim && t >= a.t) {
              a.aim = false;
              a.x = clamp(x + vx * 26, 46, 434);
            }
            if (!a.hit && t >= a.t + a.live) {
              a.hit = true;
              landed++;
              if (landed % 2) sfx("thud");
              if (Math.abs(a.x - x) < 13) {
                hitAt = t;
                a.stuck = true;
                sfx("bad");
              }
            }
          });
          coins.forEach((q) => {
            if (!q.got && t > q.t + 0.5 && t < q.t + 2.9 && Math.abs(q.x - x) < 19) {
              q.got = true;
              got++;
              sfx("coin");
            }
          });
          if (t >= dur) g.done = true;
        },
        draw(c, t) {
          arrows.forEach((a) => {
            const k = (t - a.t) / a.live;
            if (k > 0 && k < 1 && hitAt === null) {
              A.ellipse(c, a.x, GROUND, 5 + k * 9, 2 + k * 3, `rgba(150, 10, 20, ${0.2 + k * 0.45})`);
            }
          });
          coins.forEach((q) => {
            const s = t - q.t;
            if (q.got || s < 0 || s > 2.9 || (s > 2.2 && Math.floor(s * 12) % 2)) return;
            const y = s < 0.5 ? 92 + (s / 0.5) ** 2 * (GROUND - 100) : GROUND - 8;
            A.drawCoin(c, q.x, y, 6, t + q.x);
          });
          A.shadow(c, x, GROUND, 17);
          const run = dir !== "down" && hitAt === null;
          A.drawHero(c, me, x, GROUND, 1.6, { dir: hitAt === null ? dir : "down", ...(run ? A.stride(t, 9) : {}), angle: hitAt === null ? 0 : ease((t - hitAt) / 0.35) * 1.5 });
          arrows.forEach((a) => {
            const k = (t - a.t) / a.live;
            if (k < 0) return;
            if (k < 1) A.drawArrow(c, a.x, 20 + k * k * (GROUND - 20), 1, Math.PI / 2);
            else if (t - a.t - a.live < 1.3 && !a.stuck) A.drawArrow(c, a.x, GROUND + 2, 1, Math.PI / 2 + Math.sin((t - a.t) * 60) * 0.06 * Math.max(0, 1 - (k - 1) * 3));
            else if (a.stuck) A.drawArrow(c, a.x, GROUND - 22, 1, Math.PI / 2 + 0.2);
          });
          A.drawCoin(c, 30, 268, 7, 0);
          A.text(c, `x ${got}`, 42, 273, 15, GOLD, "left");
          if (hitAt !== null) A.title(c, "COLPITO!", 240, 118, 32, "#ff6b6b");
        },
        result() {
          return hitAt === null ? { score: 1000 + got, label: `Salvo, ${got} monete` } : { score: hitAt * 10, label: `Colpito a ${dec(hitAt)} s` };
        }
      };
      return g;
    },
    bot(rng, skill, level) {
      if (rng() < 0.32 + skill * 0.5 - level * 0.04) {
        const n = clamp(Math.round(1.5 + skill * 2.5 + rng.gauss()), 0, 6);
        return { score: 1000 + n, label: `Salvo, ${n} monete` };
      }
      const t = rng.range(2.5, 8.8);
      return { score: t * 10, label: `Colpito a ${dec(t)} s` };
    }
  });

  // ----------------------------------------
  // 3. MIRA: giavellotto in due tocchi
  // ----------------------------------------
  add({
    id: "giavellotto", name: "GIAVELLOTTO", how: "Ferma le due linee al centro del bersaglio. Hai 2 lanci",
    keys: ["a"], a: "LANCIA", touch: "a", theme: "giorno",
    create({ rng, level, me, sfx }) {
      const R = 48;
      const targets = [{ x: rng.range(150, 330), y: 122 }, { x: rng.range(130, 350), y: 116 }];
      const speed = 2.5 + level * 0.28;
      const phase = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)];
      const shots = [];
      let step = "x";      // "x" -> "y" -> "fly"
      let lock = { x: 0, y: 0 };
      let flyAt = 0;
      const n = () => Math.min(shots.length, 1);
      const lineX = (t) => targets[n()].x + Math.sin(t * speed + phase[n() * 2]) * 96;
      const lineY = (t) => targets[n()].y + Math.sin(t * speed * 1.15 + phase[n() * 2 + 1]) * 62;
      const g = {
        dur: 14, done: false,
        update(dt, input, t) {
          if (step === "fly") {
            if (t > flyAt + 0.38 && !lock.scored) {
              lock.scored = true;
              const goal = targets[n()];
              const pts = Math.max(0, 10 * (1 - Math.hypot(lock.x - goal.x, lock.y - goal.y) / R));
              lock.pts = pts;
              sfx(pts > 0 ? "thud" : "bad");
              if (pts > 7.5) sfx("cheer");
            }
            if (t > flyAt + 1.35) {
              shots.push(lock);
              lock = { x: 0, y: 0 };
              step = "x";
              if (shots.length === 2) g.done = true;
            }
            return;
          }
          if (!input.hit.has("a")) return;
          sfx("tick");
          if (step === "x") {
            lock.x = lineX(t);
            step = "y";
          } else {
            lock.y = lineY(t);
            step = "fly";
            flyAt = t;
            sfx("launch");
          }
        },
        draw(c, t) {
          const goal = targets[n()];
          c.fillStyle = INK;
          c.fillRect(goal.x - 32, goal.y + 20, 6, 62);
          c.fillRect(goal.x + 26, goal.y + 20, 6, 62);
          c.fillStyle = "#8a5a36";
          c.fillRect(goal.x - 31, goal.y + 20, 4, 61);
          c.fillRect(goal.x + 27, goal.y + 20, 4, 61);
          A.drawTarget(c, goal.x, goal.y, R);
          c.save();
          c.lineWidth = 3;
          const line = (x1, y1, x2, y2, color) => {
            c.strokeStyle = "rgba(20, 10, 20, 0.6)";
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(x1, y1);
            c.lineTo(x2, y2);
            c.stroke();
            c.strokeStyle = color;
            c.lineWidth = 2.5;
            c.stroke();
          };
          if (step !== "fly") {
            const vx = step === "x" ? lineX(t) : lock.x;
            line(vx, 36, vx, 214, step === "x" ? "#4cc9f0" : "#06d6a0");
            if (step === "y") line(110, lineY(t), 370, lineY(t), "#4cc9f0");
          }
          c.restore();
          const fk = step === "fly" ? clamp((t - flyAt) / 0.38, 0, 1) : 0;
          A.shadow(c, 240, 284, 30);
          A.drawHero(c, me, 240, 284, 2.3, { dir: "up" });
          if (step === "fly") {
            const px = 262 + (lock.x - 262) * fk;
            const py = 236 + (lock.y - 236) * fk - Math.sin(fk * Math.PI) * 26;
            const wob = fk === 1 ? Math.sin(t * 50) * 0.08 * Math.max(0, 1 - (t - flyAt - 0.38) * 3) : 0;
            A.drawArrow(c, px, py, 2.3 - fk * 1.1, -Math.PI / 2 + (lock.x - 262) * 0.003 + wob);
            if (lock.scored) A.title(c, lock.pts > 0 ? dec(lock.pts) : "FUORI!", goal.x, goal.y - 40 - Math.min(1, (t - flyAt - 0.38) * 3) * 12, 26, lock.pts > 7.5 ? "#06d6a0" : lock.pts > 0 ? GOLD : "#ff6b6b");
          } else A.drawArrow(c, 266, 214 + Math.sin(t * 4) * 2, 2.1, -Math.PI / 2);
          for (let i = 0; i < 2; i++) {
            const s = shots[i];
            A.pill(c, s ? dec(s.pts) : `LANCIO ${i + 1}`, 60, 246 + i * 22, 12, s ? GOLD : "#cfd3e6", "rgba(26, 11, 16, 0.85)", i === shots.length ? GOLD : null);
          }
        },
        result() {
          const sum = shots.reduce((a, s) => a + s.pts, 0);
          return { score: sum, label: `${dec(sum)} punti su 20` };
        }
      };
      return g;
    },
    bot(rng, skill) {
      let sum = 0;
      for (let i = 0; i < 2; i++) sum += clamp(3.4 + skill * 5 + rng.gauss() * 1.9, 0, 9.9);
      return { score: sum, label: `${dec(sum)} punti su 20` };
    }
  });

  // ----------------------------------------
  // 4. OCCHIO: conta i leoni
  // ----------------------------------------
  const lionCount = (rng, level) => 5 + rng.int(5) + Math.min(2, level);
  add({
    id: "leoni", name: "CONTA I LEONI", how: "Conta SOLO i leoni che passano, poi scegli il numero giusto",
    keys: ["left", "right", "a"], a: "SCEGLI", touch: "pick", theme: "tramonto",
    create({ rng, level, sfx }) {
      const show = 5.2;
      const total = lionCount(rng, level);
      const others = 5 + rng.int(3) + level;
      const kinds = rng.shuffle([...Array(total).fill("lion"), ...Array.from({ length: others }, () => rng.pick(["sheep", "hen", "bull"]))]);
      const herd = kinds.map((kind, i) => {
        const right = rng() < 0.5;
        const lane = rng.int(4);
        return {
          kind, right, y: 192 + lane * 27 + rng.range(-4, 4), t: 0.1 + (i / kinds.length) * (show - 1.9) + rng.range(0, 0.25),
          v: rng.range(270, 350) + level * 14, s: { lion: 2, sheep: 2.1, hen: 2.2, bull: 2.1 }[kind] * (0.82 + lane * 0.1)
        };
      }).sort((a, b) => a.y - b.y);
      const first = total - rng.int(4);
      const options = [0, 1, 2, 3].map((i) => first + i);
      const boxes = options.map((v, i) => ({ v, x: 96 + i * 96, y: 190 }));
      let focus = 1;
      let pick = null;
      let at = 0;
      const g = {
        dur: show + 4.6 + 1.2, done: false,
        update(dt, input, t) {
          if (t < show) {
            if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) sfx("trot");
            return;
          }
          if (pick === null) {
            if (input.hit.has("left")) focus = Math.max(0, focus - 1);
            if (input.hit.has("right")) focus = Math.min(3, focus + 1);
            const tap = input.taps.map((p) => boxes.findIndex((b) => Math.abs(p.x - b.x) < 46 && Math.abs(p.y - b.y) < 48)).find((i) => i >= 0);
            if (tap !== undefined) focus = tap;
            if (tap !== undefined || input.hit.has("a")) {
              pick = options[focus];
              at = t;
              sfx(pick === total ? "good" : "bad");
            } else if (t > show + 4.6) {
              pick = -1;
              at = t;
              sfx("bad");
            }
          } else if (t > at + 1.15) g.done = true;
        },
        draw(c, t) {
          if (t < show) {
            herd.forEach((b) => {
              const s = t - b.t;
              if (s < 0) return;
              const x = b.right ? -50 + s * b.v : W + 50 - s * b.v;
              if (x < -60 || x > W + 60) return;
              A.shadow(c, x, b.y, 15 * b.s, 0.24);
              A.drawSprite(c, b.kind, x, b.y - Math.abs(Math.sin(s * 14)) * 3, b.s, { frame: Math.floor(s * 11), flip: !b.right });
            });
            return;
          }
          A.title(c, pick === null ? "QUANTI LEONI?" : pick === total ? "GIUSTO!" : `ERANO ${total}!`, 240, 128, 30, pick === null ? GOLD : pick === total ? "#06d6a0" : "#ff6b6b");
          boxes.forEach((b, i) => {
            const on = i === focus;
            const right = pick !== null && b.v === total;
            const wrong = pick !== null && b.v === pick && pick !== total;
            const up = on && pick === null ? -4 : 0;
            A.drawSlab(c, b.x, b.y + up, 80, 74, { colors: right ? ["#b9f3dc", "#3cc79a"] : wrong ? ["#ffc4c4", "#d86a6a"] : undefined });
            if (on && pick === null) {
              c.strokeStyle = GOLD;
              c.lineWidth = 3;
              A.roundRect(c, b.x - 40, b.y + up - 37, 80, 74, 6);
              c.stroke();
            }
            A.text(c, b.v, b.x, b.y + up + 13, 38, "#4a2f1c");
          });
          if (pick === null) {
            const k = 1 - (t - show) / 4.6;
            c.fillStyle = "rgba(26, 11, 16, 0.8)";
            c.fillRect(140, 246, 200, 8);
            c.fillStyle = k > 0.35 ? "#06d6a0" : "#ef476f";
            c.fillRect(141, 247, 198 * k, 6);
          }
        },
        result() {
          if (pick === null || pick < 0) return { score: 0, label: "Nessuna risposta" };
          return pick === total
            ? { score: 1000 - (at - show) * 20, label: `${total}, giusto!` }
            : { score: 500 - Math.abs(pick - total) * 100, label: `Dice ${pick}, erano ${total}` };
        }
      };
      return g;
    },
    bot(rng, skill, level, seed) {
      // Prima estrazione della sfida: serve per sapere quanti leoni sono passati davvero
      const total = lionCount(A.makeRng(seed), level);
      if (rng() < 0.38 + skill * 0.5) return { score: 1000 - rng.range(0.8, 3) * 20, label: `${total}, giusto!` };
      const off = rng() < 0.75 ? 1 : 2;
      const v = total + (rng() < 0.6 ? -off : off);
      return { score: 500 - off * 100, label: `Dice ${v}, erano ${total}` };
    }
  });

  // ----------------------------------------
  // 5. MEMORIA: ripeti i tamburi
  // ----------------------------------------
  const DRUMS = {
    up: { x: 240, y: 112, color: "#1f8fc4", dark: "#135d82", note: 392 },
    left: { x: 128, y: 164, color: "#d62839", dark: "#8f1d2c", note: 262 },
    right: { x: 352, y: 164, color: "#0fa97e", dark: "#0a6b50", note: 330 },
    down: { x: 240, y: 212, color: "#8c4fd1", dark: "#5a2e8c", note: 196 }
  };
  add({
    id: "tamburi", name: "TAMBURI DI GUERRA", how: "Ascolta il ritmo e ripetilo con le frecce o toccando i tamburi",
    keys: ["up", "down", "left", "right"], a: "...", touch: "pick", theme: "notte", quiet: true,
    create({ rng, level, sfx }) {
      const len = 5 + Math.min(3, Math.floor((level + 1) / 2));
      const beat = 0.52 - level * 0.025;
      const seq = [];
      while (seq.length < len) {
        const d = rng.pick(["up", "down", "left", "right"]);
        if (seq.length > 1 && seq[seq.length - 1] === d && seq[seq.length - 2] === d) continue;
        seq.push(d);
      }
      const start = 0.5 + len * beat + 0.25;
      let right = 0;
      let endAt = null;
      let wrong = null;
      let lit = { d: "", t: -9 };
      let played = 0;
      const drum = (d, t) => {
        lit = { d, t };
        sfx("drum", DRUMS[d].note);
      };
      const g = {
        dur: start + 6.5 + 1, done: false,
        update(dt, input, t) {
          if (t < start) {
            while (played < len && t >= 0.5 + played * beat) drum(seq[played++], t);
            return;
          }
          if (endAt !== null) {
            if (t > endAt + 0.95) g.done = true;
            return;
          }
          let d = ["up", "down", "left", "right"].find((k) => input.hit.has(k));
          input.taps.forEach((p) => {
            const near = Object.keys(DRUMS).map((k) => [k, Math.hypot((p.x - DRUMS[k].x) * 0.8, p.y - DRUMS[k].y - 12)]).sort((a, b) => a[1] - b[1])[0];
            if (near[1] < 58) d = near[0];
          });
          if (d) {
            drum(d, t);
            if (d === seq[right]) {
              right++;
              if (right === len) {
                endAt = t;
                sfx("good");
              }
            } else {
              wrong = d;
              endAt = t;
              sfx("bad");
            }
          }
          if (t > start + 6.5) endAt = t;
        },
        draw(c, t) {
          c.fillStyle = "rgba(8, 6, 24, 0.35)";
          c.fillRect(0, 0, W, H);
          ["up", "left", "right", "down"].forEach((d) => {
            const q = DRUMS[d];
            const hit = lit.d === d ? Math.max(0, 1 - (t - lit.t) / 0.32) : 0;
            A.drawDrum(c, q.x, q.y, 1.28, q.color, q.dark, hit);
            A.drawPointer(c, q.x, q.y + hit * 3, 9, d, hit > 0.2 ? "#fffbe9" : wrong === d ? "#ff6b6b" : q.color);
          });
          const mine = t >= start;
          A.pill(c, endAt !== null ? (right === len ? "PERFETTO!" : "SBAGLIATO!") : mine ? "TOCCA A TE!" : "ASCOLTA...", 240, 54, 18, endAt !== null ? (right === len ? "#06d6a0" : "#ff6b6b") : mine ? "#06d6a0" : GOLD, "rgba(26, 11, 16, 0.9)", mine ? "#06d6a0" : GOLD);
          for (let i = 0; i < len; i++) {
            const on = mine ? i < right : i < played;
            A.ellipse(c, 240 + (i - (len - 1) / 2) * 17, 274, 6, 6, INK);
            A.ellipse(c, 240 + (i - (len - 1) / 2) * 17, 274, 4.5, 4.5, on ? (mine ? "#06d6a0" : GOLD) : "#5c5470");
          }
        },
        result() {
          const all = right === len;
          return { score: right * 100 + (all ? 80 - (endAt - start) * 10 : 0), label: all ? `Tutti in ${dec(endAt - start)} s` : `${right} su ${len}` };
        }
      };
      return g;
    },
    bot(rng, skill, level) {
      const len = 5 + Math.min(3, Math.floor((level + 1) / 2));
      const p = 0.86 + skill * 0.12;
      let right = 0;
      while (right < len && rng() < p) right++;
      const s = rng.range(1.7, 3.6) + len * 0.12;
      return right === len ? { score: right * 100 + 80 - s * 10, label: `Tutti in ${dec(s)} s` } : { score: right * 100, label: `${right} su ${len}` };
    }
  });

  // ----------------------------------------
  // 6. VELOCITÀ: martella lo scudo
  // ----------------------------------------
  const SHIELDS = [undefined, ["#135d82", "#1f8fc4", "#0b3a52"], ["#0a6b50", "#0fa97e", "#06402f"], ["#5a2e8c", "#8c4fd1", "#38195c"], ["#7a5207", "#d99a1c", "#4d3404"]];
  add({
    id: "scudo", name: "SPACCA LO SCUDO", how: "Premi A più veloce che puoi! Ogni 10 colpi uno scudo in pezzi",
    keys: ["a"], a: "COLPISCI", touch: "a", theme: "giorno",
    create({ level, me, sfx }) {
      const dur = 5;
      let hits = 0;
      let lastHit = -9;
      let broke = -9;
      let end = null;
      const bits = [];
      const g = {
        dur: dur + 0.9, done: false,
        update(dt, input, t) {
          bits.forEach((b) => {
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.vy += 520 * dt;
            b.a += b.w * dt;
          });
          if (t >= dur) {
            if (end === null) {
              end = t;
              sfx("gong");
            }
            if (t > dur + 0.85) g.done = true;
            return;
          }
          for (let i = 0; i < input.count; i++) {
            hits++;
            lastHit = t;
            const cracked = hits % 10 === 0;
            if (cracked) broke = t;
            sfx(cracked ? "break" : "clank");
            for (let k = 0; k < (cracked ? 18 : 3); k++) {
              if (bits.length > 90) bits.shift();
              const col = SHIELDS[Math.floor((hits - 1) / 10) % 5];
              bits.push({ x: 268, y: 178, vx: -120 + Math.random() * 300, vy: -90 - Math.random() * 190, a: Math.random() * 6, w: -9 + Math.random() * 18, s: cracked ? 5 + Math.random() * 9 : 2 + Math.random() * 3, color: cracked && k % 3 ? (col ? col[1] : "#d62839") : GOLD });
            }
          }
        },
        draw(c, t) {
          const k = Math.max(0, 1 - (t - lastHit) / 0.11);
          const fresh = ease((t - broke) / 0.16);
          A.shadow(c, 292, 252, 48);
          // Chi regge lo scudo
          c.save();
          c.translate(318 + k * 5, 252);
          c.scale(-1, 1);
          A.drawGiant(c, 0, 0, 1.15, -2.9 + Math.sin(t * 6) * 0.1);
          c.restore();
          A.drawShield(c, 282 + k * 7, 186, 74 * (0.7 + fresh * 0.3), 106 * (0.7 + fresh * 0.3), { cracks: (hits % 10) / 10, seed: Math.floor(hits / 10) + 2, angle: k * 0.07, colors: SHIELDS[Math.floor(hits / 10) % 5] });
          A.shadow(c, 160, 252, 26);
          A.drawHero(c, me, 160 + k * 16, 252, 2.4, { dir: "right" });
          A.drawSword(c, 196 + k * 14, 216, 1.6, 0.25 + k * 1.15);
          bits.forEach((b) => {
            c.save();
            c.translate(b.x, b.y);
            c.rotate(b.a);
            c.fillStyle = b.color;
            c.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.7);
            c.restore();
          });
          if (k > 0.3) A.drawStar(c, 252, 178, 16 * k, "#ffffff");
          A.title(c, String(hits), 72, 130, 54 + k * 8, GOLD);
          A.title(c, "COLPI", 72, 150, 13, "#fdf3d3");
          if (end !== null) A.title(c, "STOP!", 240, 116, 40, "#ff5a3c");
        },
        result: () => ({ score: hits, label: `${hits} colpi` })
      };
      return g;
    },
    bot(rng, skill) {
      const n = Math.max(12, Math.round((4.9 + skill * 2.7 + rng.gauss() * 0.5) * 5));
      return { score: n, label: `${n} colpi` };
    }
  });

  // ----------------------------------------
  // 7. TESTA: il numero romano più grande
  // ----------------------------------------
  function roman(n) {
    let out = "";
    [[100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].forEach(([v, s]) => {
      while (n >= v) {
        out += s;
        n -= v;
      }
    });
    return out;
  }
  add({
    id: "romani", name: "NUMERI ROMANI", how: "Scegli il numero più GRANDE, più volte che puoi. Chi sbaglia si blocca",
    keys: ["left", "right"], a: "...", touch: "pick", theme: "giorno",
    create({ rng, level, me, sfx }) {
      const dur = 9;
      const top = 24 + level * 14;
      const pairs = Array.from({ length: 60 }, (_, i) => {
        const max = Math.min(top, 12 + i * 3);
        const a = 1 + rng.int(max);
        let b = a;
        while (b === a) b = rng() < 0.6 ? clamp(a + rng.int(9) - 4, 1, max) : 1 + rng.int(max);
        return [a, b];
      });
      let i = 0;
      let right = 0;
      let wrong = 0;
      let lastT = 0;
      let last = null;     // { side, ok, t }
      const g = {
        dur: dur + 0.8, done: false,
        update(dt, input, t) {
          if (t >= dur) {
            if (t > dur + 0.7) g.done = true;
            return;
          }
          if (last && !last.ok && t < last.t + 0.8) return;
          let side = input.hit.has("left") ? 0 : input.hit.has("right") ? 1 : -1;
          input.taps.forEach((p) => {
            if (p.y > 84) side = p.x < 240 ? 0 : 1;
          });
          if (side < 0) return;
          const ok = pairs[i][side] > pairs[i][1 - side];
          last = { side, ok, t };
          if (ok) {
            right++;
            lastT = t;
          } else wrong++;
          i++;
          sfx(ok ? "good1" : "bad");
        },
        draw(c, t) {
          const stun = last && !last.ok && t < last.t + 0.8;
          const pop = last ? ease((t - last.t) / 0.12) : 1;
          [0, 1].forEach((s) => {
            const x = 128 + s * 224;
            const y = 166 + (1 - pop) * 12;
            A.drawSlab(c, x, y, 178, 96, { colors: stun ? ["#cfc6b8", "#94897a"] : undefined });
            A.text(c, roman(pairs[Math.min(i, 59)][s]), x, y + 14, 42, stun ? "#7d7466" : "#4a2f1c", "center", 160);
            A.drawPointer(c, x, 236, 11, s ? "right" : "left", stun ? "#8d99ae" : GOLD);
          });
          A.shadow(c, 240, 268, 20);
          A.drawHero(c, me, 240, 268, 1.7, { dir: last && t < last.t + 0.25 ? (last.side ? "right" : "left") : "down" });
          if (last && t < last.t + (last.ok ? 0.35 : 0.8)) {
            const x = 128 + last.side * 224;
            A.title(c, last.ok ? "+1" : "NO!", x, 112 - (t - last.t) * 26, 26, last.ok ? "#06d6a0" : "#ff6b6b");
          }
          A.title(c, String(right), 240, 176, 34, "#06d6a0");
          if (t >= dur) A.title(c, "STOP!", 240, 100, 36, "#ff5a3c");
        },
        result: () => ({ score: right * 100 - wrong * 50 - lastT, label: wrong ? `${right} giusti, ${wrong} no` : `${right} giusti` })
      };
      return g;
    },
    bot(rng, skill, level) {
      const right = Math.max(1, Math.round(4.2 + skill * 5 - level * 0.35 + rng.gauss() * 1.1));
      const wrong = rng() < 0.5 - skill * 0.35 ? 1 + rng.int(2) : 0;
      return { score: right * 100 - wrong * 50 - 8.6, label: wrong ? `${right} giusti, ${wrong} no` : `${right} giusti` };
    }
  });

  // ----------------------------------------
  // 8. EQUILIBRIO: la trave sui coccodrilli
  // ----------------------------------------
  add({
    id: "trave", name: "LA TRAVE", how: "Resta in equilibrio con destra e sinistra. Sotto hanno fame",
    keys: ["left", "right"], a: "...", touch: "sides", theme: "tramonto",
    create({ rng, level, me, sfx }) {
      const dur = 8.5;
      const winds = Array.from({ length: 4 }, () => ({ f: rng.range(0.6, 2.3), p: rng.range(0, 6), a: rng.range(0.5, 1) * (rng() < 0.5 ? -1 : 1) }));
      let th = (rng() < 0.5 ? -1 : 1) * 0.06;
      let w = 0;
      let fell = null;
      let tilt = 0;
      const X = (t) => 74 + 332 * clamp(t / dur, 0, 1);
      const g = {
        dur: dur + 0.7, done: false,
        update(dt, input, t) {
          if (fell !== null) {
            if (t > fell + 1.1) g.done = true;
            return;
          }
          if (t >= dur) {
            if (t > dur + 0.6) g.done = true;
            return;
          }
          // Passi piccoli e fissi: stessa difficoltà su telefoni lenti e veloci
          const steps = Math.max(1, Math.round(dt / 0.008));
          const h = dt / steps;
          const push = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
          const wind = winds.reduce((a, q) => a + Math.sin(t * q.f + q.p) * q.a, 0) * (0.55 + (t / dur) * 0.75 + level * 0.09);
          for (let i = 0; i < steps; i++) {
            w += (th * (3.9 + level * 0.3) + wind + push * 6.4) * h;
            w *= 1 - 0.55 * h;
            th += w * h;
          }
          tilt += Math.abs(th) * dt;
          if (Math.abs(th) > 0.85) {
            fell = t;
            sfx("fall");
          }
        },
        draw(c, t) {
          // Fossa piena d'acqua
          c.fillStyle = "#3a2318";
          c.fillRect(40, 192, 400, 96);
          c.fillStyle = "#1d5a63";
          c.fillRect(46, 200, 388, 88);
          c.fillStyle = "#2f8f8f";
          c.fillRect(46, 218, 388, 70);
          c.strokeStyle = "rgba(220, 255, 250, 0.35)";
          c.lineWidth = 1.5;
          for (let i = 0; i < 9; i++) {
            c.beginPath();
            c.ellipse(70 + i * 43, 236 + (i % 3) * 16, 13 + Math.sin(t * 3 + i) * 4, 2.4, 0, 0, Math.PI);
            c.stroke();
          }
          const splash = fell !== null && t > fell + 0.42;
          const x = X(fell === null ? t : fell);
          [[120, 264, 0], [250, 278, 1], [372, 262, 0]].forEach(([cx, cy, flip], i) => {
            const px = fell === null ? cx + Math.sin(t * 0.9 + i * 2) * 22 : cx + (x + (i - 1) * 46 - cx) * ease((t - fell) / 0.5);
            A.drawSprite(c, Math.sin(t * 6 + i * 2) > 0 ? "crocOpen" : "crocShut", px, cy + Math.sin(t * 2 + i) * 2, 2, { flip: Boolean(flip) });
          });
          // Trave
          c.fillStyle = INK;
          c.fillRect(26, 178, 428, 13);
          c.fillStyle = "#a9692f";
          c.fillRect(27, 179, 426, 11);
          c.fillStyle = "#c98a4b";
          c.fillRect(27, 179, 426, 3);
          c.fillStyle = "#7d481c";
          for (let i = 60; i < 440; i += 54) c.fillRect(i, 184, 20, 1.5);
          const fallen = fell === null ? 0 : t - fell;
          if (!splash) {
            const side = Math.sign(th) || 1;
            c.save();
            c.translate(x + (fell === null ? 0 : side * fallen * 80), 180 + fallen * fallen * 420);
            c.rotate(th * (fell === null ? 0.75 : 1) + side * fallen * 5);
            A.drawHero(c, me, 0, 0, 2, { dir: "right", ...(fell === null && t < dur ? A.stride(t, 3) : {}) });
            // Asta per l'equilibrio
            c.fillStyle = INK;
            c.fillRect(-64, -27, 128, 5);
            c.fillStyle = GOLD;
            c.fillRect(-63, -26, 126, 3);
            c.fillStyle = "#e5383b";
            c.fillRect(-64, -28, 8, 7);
            c.fillRect(56, -28, 8, 7);
            c.restore();
          } else if (fallen < 1) {
            for (let i = 0; i < 11; i++) {
              const a = Math.PI + (i / 10) * Math.PI;
              const k = (fallen - 0.42) / 0.55;
              A.ellipse(c, x + Math.cos(a) * 52 * k, 250 + Math.sin(a) * 62 * Math.sin(k * Math.PI), 4, 5, i % 2 ? "#d5f5f2" : "#7fd1cc");
            }
          }
          // Quanto pendi
          c.save();
          c.translate(240, 128);
          c.strokeStyle = "rgba(26, 11, 16, 0.85)";
          c.lineWidth = 11;
          c.beginPath();
          c.arc(0, 0, 66, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85);
          c.stroke();
          [[-0.85, -0.55, "#ef476f"], [-0.55, -0.25, GOLD], [-0.25, 0.25, "#06d6a0"], [0.25, 0.55, GOLD], [0.55, 0.85, "#ef476f"]].forEach(([a, b, color]) => {
            c.strokeStyle = color;
            c.lineWidth = 7;
            c.beginPath();
            c.arc(0, 0, 66, -Math.PI / 2 + a, -Math.PI / 2 + b);
            c.stroke();
          });
          c.rotate(clamp(th, -0.85, 0.85));
          c.fillStyle = "#ffffff";
          c.strokeStyle = INK;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(0, -72);
          c.lineTo(-7, -52);
          c.lineTo(7, -52);
          c.closePath();
          c.stroke();
          c.fill();
          c.restore();
          if (fell !== null) A.title(c, "SPLASH!", 240, 116, 30, "#ff6b6b");
          else if (t >= dur) A.title(c, "CE L'HAI FATTA!", 240, 116, 28, "#06d6a0");
        },
        result() {
          if (fell !== null) return { score: fell, label: `Caduto a ${dec(fell)} s` };
          const deg = (tilt / dur) * 57.3;
          return { score: 1000 - deg, label: `In piedi (${Math.round(deg)}°)` };
        }
      };
      return g;
    },
    bot(rng, skill, level) {
      if (rng() < 0.3 + skill * 0.55 - level * 0.05) {
        const deg = rng.range(7, 20) - skill * 5;
        return { score: 1000 - deg, label: `In piedi (${Math.round(deg)}°)` };
      }
      const t = rng.range(2, 8.2);
      return { score: t, label: `Caduto a ${dec(t)} s` };
    }
  });

  // ----------------------------------------
  // 9. SEGUI CON GLI OCCHI: la moneta nell'anfora
  // ----------------------------------------
  add({
    id: "anfora", name: "DOV'È LA MONETA?", how: "Segui l'anfora con la moneta e poi sceglila, in fretta",
    keys: ["left", "right", "a"], a: "QUESTA", touch: "pick", theme: "tramonto",
    create({ rng, level, sfx }) {
      const n = level >= 3 ? 4 : 3;
      const gap = n === 4 ? 98 : 124;
      const slotX = (i) => 240 + (i - (n - 1) / 2) * gap;
      const coin = rng.int(n);
      const swaps = [];
      let t0 = 1.55;
      const count = 7 + level;
      let prev = "";
      while (swaps.length < count) {
        const a = rng.int(n);
        const b = rng.int(n);
        const key = [a, b].sort().join("");
        if (a === b || key === prev) continue;
        prev = key;
        const d = Math.max(0.2, 0.42 - swaps.length * 0.018 - level * 0.02);
        swaps.push({ a, b, t: t0, d });
        t0 += d + 0.045;
      }
      const start = t0 + 0.15;
      const order = Array.from({ length: n }, (_, i) => i); // order[posto] = anfora
      let done = 0;
      let focus = 1;
      let pick = null;
      let at = 0;
      const g = {
        dur: start + 3.6 + 1.4, done: false,
        update(dt, input, t) {
          while (done < swaps.length && t >= swaps[done].t + swaps[done].d) {
            const { a, b } = swaps[done];
            [order[a], order[b]] = [order[b], order[a]];
            done++;
            sfx("tick");
          }
          if (t < start) return;
          if (pick === null) {
            if (input.hit.has("left")) focus = Math.max(0, focus - 1);
            if (input.hit.has("right")) focus = Math.min(n - 1, focus + 1);
            const tap = input.taps.map((p) => order.findIndex((_, i) => Math.abs(p.x - slotX(i)) < gap / 2 && p.y > 110)).find((i) => i >= 0);
            if (tap !== undefined) focus = tap;
            if (tap !== undefined || input.hit.has("a")) {
              pick = focus;
              at = t;
              sfx(order[pick] === coin ? "good" : "bad");
            } else if (t > start + 3.6) {
              pick = -1;
              at = t;
              sfx("bad");
            }
          } else if (t > at + 1.3) g.done = true;
        },
        draw(c, t) {
          // Tavolo
          c.fillStyle = "rgba(30, 15, 10, 0.3)";
          c.fillRect(20, 262, 440, 12);
          c.fillStyle = INK;
          c.fillRect(24, 224, 432, 40);
          c.fillStyle = "#8a5a36";
          c.fillRect(25, 225, 430, 38);
          c.fillStyle = "#b07a48";
          c.fillRect(25, 225, 430, 14);
          c.fillStyle = "#6d3f18";
          for (let i = 60; i < 450; i += 76) c.fillRect(i, 240, 1.5, 23);
          const sw = swaps[done];
          const moving = sw && t >= sw.t;
          const spots = order.map((amph, slot) => {
            let x = slotX(slot);
            let y = 236;
            let front = 0;
            if (moving && (slot === sw.a || slot === sw.b)) {
              const k = ease((t - sw.t) / sw.d);
              const to = slotX(slot === sw.a ? sw.b : sw.a);
              x += (to - x) * k;
              front = slot === sw.a ? 1 : -1;
              y += Math.sin(k * Math.PI) * 13 * front;
            }
            return { amph, slot, x, y, front };
          }).sort((a, b) => a.front - b.front);
          spots.forEach((s) => {
            const isCoin = s.amph === coin;
            let lift = 0;
            if (t < 1.35 && isCoin) lift = Math.sin(clamp(t / 1.35, 0, 1) * Math.PI) * 42;
            if (pick !== null && (s.slot === pick || isCoin)) lift = ease((t - at) / 0.25) * 44;
            A.shadow(c, s.x, s.y + 1, 24, 0.35);
            if (isCoin && lift > 2) A.drawCoin(c, s.x, s.y - 9, 9, t);
            if (t >= start && pick === null && s.slot === focus) {
              A.ellipse(c, s.x, s.y, 36, 11, "rgba(255, 209, 102, 0.55)");
              A.drawPointer(c, s.x, s.y - 100 + Math.sin(t * 8) * 3, 9, "down", GOLD);
            }
            A.drawAmphora(c, s.x, s.y - lift, 1.55, { angle: lift ? -lift * 0.006 : moving && s.front ? s.front * 0.08 : 0 });
          });
          if (t >= start) {
            const ok = pick !== null && order[pick] === coin;
            A.title(c, pick === null ? "QUALE?" : ok ? "TROVATA!" : "VUOTA!", 240, 112, 30, pick === null ? GOLD : ok ? "#06d6a0" : "#ff6b6b");
          }
        },
        result() {
          if (pick === null || pick < 0) return { score: -50, label: "Non ha scelto" };
          return order[pick] === coin ? { score: 1000 - (at - start) * 100, label: `Trovata in ${dec(at - start)} s` } : { score: 0, label: "Anfora vuota" };
        }
      };
      return g;
    },
    bot(rng, skill, level) {
      if (rng() < 0.45 + skill * 0.5 - level * 0.05) {
        const s = rng.range(0.5, 1.7);
        return { score: 1000 - s * 100, label: `Trovata in ${dec(s)} s` };
      }
      return { score: 0, label: "Anfora vuota" };
    }
  });

  // ----------------------------------------
  // 10. PARATA: scudo dal lato giusto
  // ----------------------------------------
  add({
    id: "parata", name: "ALZA LO SCUDO", how: "Gira lo scudo verso la freccia che arriva: destra, sinistra o su",
    keys: ["left", "right", "up"], a: "...", touch: "dirs", theme: "notte",
    create({ rng, level, me, sfx }) {
      const N = 14;
      const shots = [];
      let t0 = 0.6;
      for (let i = 0; i < N; i++) {
        const heat = i / N;
        const fly = 0.8 - heat * 0.24 - level * 0.025;
        shots.push({ d: rng.pick(["left", "right", "up"]), t: t0, fly });
        t0 += Math.max(0.3, 0.68 - heat * 0.26 - level * 0.02) * (rng() < 0.22 ? 0.72 : 1);
      }
      const last = shots[N - 1];
      const AIM = { left: [-1, 0], right: [1, 0], up: [0, -1] };
      const CX = 240;
      const CY = 196;
      let side = "up";
      let sideAt = -9;
      let parried = 0;
      let hurtAt = -9;
      let okAt = -9;
      let react = 0;
      const g = {
        dur: last.t + last.fly + 0.9, done: false,
        update(dt, input, t) {
          ["left", "right", "up"].forEach((d) => {
            if (input.hit.has(d)) {
              side = d;
              sideAt = t;
              const next = shots.find((s) => !s.over && t >= s.t);
              if (next && next.d === d && next.seen === undefined) next.seen = t - next.t;
            }
          });
          shots.forEach((s) => {
            if (s.over || t < s.t + s.fly) return;
            s.over = true;
            s.ok = side === s.d;
            s.at = t;
            if (s.ok) {
              parried++;
              react += s.seen === undefined ? 0.2 : s.seen;
              okAt = t;
              sfx("clank");
            } else {
              hurtAt = t;
              sfx("hurt");
            }
          });
          if (t > last.t + last.fly + 0.75) g.done = true;
        },
        draw(c, t) {
          const hurt = Math.max(0, 1 - (t - hurtAt) / 0.3);
          if (hurt > 0) {
            c.fillStyle = `rgba(190, 20, 40, ${hurt * 0.3})`;
            c.fillRect(0, 0, W, H);
          }
          A.ellipse(c, CX, 238, 74, 20, "rgba(255, 209, 102, 0.16)");
          A.shadow(c, CX, 238, 26, 0.45);
          const shake = Math.sin(t * 80) * 4 * hurt;
          A.drawHero(c, me, CX + shake, 238, 2.5, { dir: side === "up" ? "up" : side });
          const [ax, ay] = AIM[side];
          const kick = Math.max(0, 1 - (t - okAt) / 0.14) * 7;
          const grow = 0.8 + 0.2 * ease((t - sideAt) / 0.08);
          if (side === "up") A.drawShield(c, CX, CY - 46 + kick, 30 * grow, 74 * grow, { angle: Math.PI / 2 });
          else A.drawShield(c, CX + ax * (50 - kick), CY + 4, 30 * grow, 74 * grow);
          shots.forEach((s) => {
            const [dx, dy] = AIM[s.d];
            const angle = s.d === "left" ? 0 : s.d === "right" ? Math.PI : Math.PI / 2;
            if (!s.over && t >= s.t) {
              const k = (t - s.t) / s.fly;
              const far = (s.d === "up" ? 176 : 236) * (1 - k);
              const near = s.d === "up" ? 58 : 60;
              const px = CX + dx * (far + near);
              const py = CY + dy * (far + near);
              // Avviso sul bordo: si vede da che parte arriva
              if (k < 0.5) A.drawPointer(c, s.d === "up" ? CX : CX + dx * 210, s.d === "up" ? 52 : CY, 13, { left: "right", right: "left", up: "down" }[s.d], `rgba(255, 90, 60, ${1 - k})`);
              A.drawArrow(c, px, py, 1.5, angle);
            } else if (s.over && t < s.at + 0.45) {
              const q = t - s.at;
              if (s.ok) A.drawArrow(c, CX + dx * (62 + q * 120) + (dy ? q * 160 : 0), CY + dy * (60 + q * 90) - q * 60 + q * q * 500, 1.3, angle + q * 14);
              else A.drawArrow(c, CX + dx * 20, CY + dy * 22, 1.3, angle);
            }
          });
          if (t - okAt < 0.18) A.drawStar(c, CX + ax * 64, CY + (side === "up" ? -62 : 4), 15 * (1 - (t - okAt) / 0.18) + 3, "#ffffff");
          for (let i = 0; i < N; i++) {
            const s = shots[i];
            const px = 240 + (i - (N - 1) / 2) * 15;
            A.ellipse(c, px, 272, 5.5, 5.5, INK);
            A.ellipse(c, px, 272, 4, 4, s.over ? (s.ok ? "#06d6a0" : "#ef476f") : "#5c5470");
          }
        },
        result: () => ({ score: parried * 100 - (parried ? (react / parried) * 50 : 0), label: `${parried} parate su ${N}` })
      };
      return g;
    },
    bot(rng, skill, level) {
      let n = 0;
      for (let i = 0; i < 14; i++) if (rng() < 0.68 + skill * 0.29 - level * 0.02) n++;
      return { score: n * 100 - rng.range(0.25, 0.5) * 50, label: `${n} parate su 14` };
    }
  });

  window.MORITURI_SFIDE = { LIST, add, get: (id) => LIST.find((s) => s.id === id) };
})();
