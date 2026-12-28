// ==========================================
// EXTRA/CORSA_MOTORE.JS - Il motore di "Ai Leoni!": correre, saltare, tuffarsi, scivolare, cadere
// Niente disegni qui dentro. Lo stesso passo muove il giocatore, il computer e le "prove"
// che il computer fa per decidere dove andare.
// ==========================================
(function (root) {
  const RUN = 6.6;        // m/s
  const JUMP = 7.6;
  const GRAV = 22;
  const DIVE = 9.6;
  const FALL_OUT = -3.2;  // sotto questa quota sei finito di sotto
  const STEP = 1 / 60;
  // Lo "scudo" serve solo a non essere ripresi appena ci si rialza: non deve far attraversare gli ostacoli
  const UP_AGAIN = 0.25;

  function newRunner(id, x, y, extra = {}) {
    return {
      id, x, y, z: 0, vx: 0, vy: 0, vz: 0,
      state: "run",      // run | dive | slide | hit | out
      timer: 0, immune: 0, air: false, face: "up", step: 0, cp: 0,
      falls: 0, hits: 0, prog: 0, best: 0, time: null, lane: x,
      ...extra
    };
  }

  function respawn(r, map, t) {
    const p = map.checkpoints[r.cp];
    r.x = p.x + Math.max(-1.6, Math.min(1.6, r.lane));
    if (!map.support(r.x, p.y, t)) r.x = p.x;
    r.y = p.y;
    r.z = p.z + 0.9;     // ricompare dall'alto
    r.vx = 0;
    r.vy = 0;
    r.vz = 0;
    r.state = "run";
    r.air = true;
    r.immune = 1.2;
    r.spawn = { x: r.x, y: r.y };   // lo scudo di ripartenza vale finché si resta lì
    r.coy = 0;
    r.ox = null;
    r.oy = null;
  }

  // Le porte: le finte si sfondano, quelle vere sono un muro (da davanti e da dietro)
  function doors(r, map, x0, y0, emit) {
    for (let i = 0; i < map.doors.length; i++) {
      const row = map.doors[i];
      const face = row.y - 0.35;
      const back = row.y + 0.25;
      const fromFront = y0 <= face + 0.05 && r.y > face;
      const fromBack = y0 >= back - 0.05 && r.y < back;
      // chi è già nel vano e si sposta di lato non deve passare dentro la porta accanto
      const sideways = !fromFront && !fromBack && r.y > face && r.y < back;
      if ((!fromFront && !fromBack && !sideways) || r.z > 3) continue;
      const k = row.list.findIndex((d) => r.x >= d.x0 && r.x < d.x1);
      if (k < 0) continue;
      const d = row.list[k];
      // Nelle prove il computer non sa quali sono finte: fa come se non ci fossero
      if (d.broken || r.ghost) continue;
      if (d.fake) {
        d.broken = true;
        r.vx *= 0.6;
        r.vy *= 0.6;
        if (emit) emit("smash", r, { row: i, k });
      } else if (sideways) {
        r.x = x0;
        r.vx = 0;
      } else if (!fromFront) {
        r.y = back;
        r.vy = 0;
      } else {
        r.y = face;
        const bang = r.vy > 3;
        r.vy = bang ? -3.5 : 0;
        r.bumped = `${i}_${k}`;   // il computer si segna che questa è di pietra
        if (bang) {
          r.state = "slide";
          r.timer = 0.3;
          if (emit) emit("thud", r);
        }
      }
    }
  }

  // soft: 1 = botta piena; nei livelli facili meno (è la mappa a dirlo)
  function knock(r, hit, emit, soft = 1) {
    const some = 0.4 + 0.6 * soft;
    r.state = "hit";
    r.timer = 0.85 * some;
    r.immune = r.timer + UP_AGAIN;
    r.spawn = null;
    r.vx = hit.vx * soft;
    r.vy = hit.vy * soft;
    r.vz = hit.vz * some;
    r.air = true;
    r.hits++;
    r.kind = hit.kind;
    if (emit) emit("hit", r);
  }

  // La discesa sulla neve (map.slide): di pancia non ci si ferma. Si sterza con un po' di inerzia,
  // si saltella, e la spinta (il "tuffo") va più veloce ma per un attimo sterza la metà
  function slide(r, inp, ix, dt, grounded, map, emit) {
    const s = map.slide;
    if (r.boost > 0) r.boost -= dt;
    if (r.cool > 0) r.cool -= dt;
    if (r.turbo > 0) r.turbo -= dt;
    // più si scende più si va forte; i computer "lenti" lo sono poco, qui conta come si guida
    const steep = 1 + 0.16 * Math.max(0, Math.min(1, r.y / map.finish));
    let top = s.speed * steep * (s.at ? s.at(r.x, r.y) : 1) * (0.7 + 0.3 * (r.pace || 1)) + (r.boost > 0 ? s.push : 0) + (r.turbo > 0 ? s.turbo : 0);
    if (r.time !== null) top = r.y < map.finish + 5 ? 3 : 0;          // arrivato: si ferma
    r.vy += (top - r.vy) * Math.min(1, (grounded ? 1.8 : 0.4) * dt);
    const grip = s.grip * (grounded ? 1 : 0.5) * (r.boost > 0 ? 0.5 : 1);
    r.vx += (ix * s.side - r.vx) * Math.min(1, grip * dt);
    if (r.time !== null) return;
    // le strisce gialle accelerano, i trampolini lanciano
    for (let i = 0; grounded && s.pads && i < s.pads.length; i++) {
      const q = s.pads[i];
      if (r.x < q.x0 || r.x > q.x1 || r.y < q.y0 || r.y > q.y1) continue;
      if (q.kind === "turbo") {
        if (!(r.turbo > 0) && emit) emit("dive", r);
        r.turbo = 1.1;
        r.vy = Math.max(r.vy, top + s.turbo * 0.6);
      } else if (r.y > q.y1 - 1.4) {
        r.vy = Math.max(r.vy, s.speed * 1.05);
        r.vz = 11;
        r.air = true;
        r.coy = 0;
        if (emit) emit("jump", r);
        return;
      }
    }
    if (inp.jump && (grounded || (r.coy > 0 && r.vz <= 0))) {
      r.coy = 0;
      r.vz = 6.8;
      r.air = true;
      if (emit) emit("jump", r);
    }
    if (inp.dive && !(r.cool > 0)) {
      r.boost = 0.9;
      r.cool = s.cool;
      r.vy += 2.5;
      if (emit) emit("dive", r);
    }
  }

  // inp: { x: -1..1, y: -1..1 (1 = avanti), jump: true una volta, dive: true una volta }
  // emit(nome, corridore, dati) serve a suoni ed effetti: nelle prove del computer manca
  function step(r, inp, t, dt, map, emit) {
    if (r.immune > 0) r.immune -= dt;
    if (r.dazed > 0) r.dazed -= dt;
    // Ripartito e già in cammino: lo scudo finisce subito
    if (r.spawn && Math.hypot(r.x - r.spawn.x, r.y - r.spawn.y) > 0.8) {
      r.immune = 0;
      r.spawn = null;
    }

    if (r.state === "out") {
      r.timer -= dt;
      r.vz -= GRAV * dt * 0.4;
      r.z = Math.max(-6, r.z + r.vz * dt);
      if (r.timer <= 0) {
        respawn(r, map, t);
        if (emit) emit("back", r);
      }
      return;
    }

    const grounded = !r.air;
    // Appena sceso dal bordo il salto vale ancora, per un attimo
    r.coy = grounded ? map.coyote || 0 : Math.max(0, (r.coy || 0) - dt);
    let ix = inp.x || 0;
    let iy = inp.y || 0;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    if (r.time !== null) {
      // Arrivato: rallenta e si gode il pubblico
      ix = 0;
      iy = r.y < map.finish + 4 ? 0.4 : 0;
    }

    if (map.slide && r.state !== "hit") {
      r.state = "run";
      slide(r, inp, ix, dt, grounded, map, emit);
    } else if (r.state === "run") {
      const top = RUN * (r.pace || 1);
      const k = Math.min(1, (grounded ? 13 : 5) * dt);
      r.vx += (ix * top - r.vx) * k;
      r.vy += (iy * top - r.vy) * k;
      if (inp.jump && (grounded || (r.coy > 0 && r.vz <= 0)) && r.time === null) {
        r.coy = 0;
        r.vz = JUMP;
        r.air = true;
        if (emit) emit("jump", r);
      }
      if (inp.dive && r.time === null) {
        const dx = len > 0.2 ? ix : 0;
        const dy = len > 0.2 ? iy : 1;
        const n = Math.hypot(dx, dy);
        const power = Math.max(DIVE, Math.hypot(r.vx, r.vy) + 1);
        r.vx = (dx / n) * power;
        r.vy = (dy / n) * power;
        r.vz = r.air ? Math.max(r.vz, 3) : 4.2;
        r.air = true;
        r.state = "dive";
        r.timer = 0;
        if (emit) emit("dive", r);
      }
    } else if (r.state === "slide") {
      const drag = 6;
      r.vx *= 1 - Math.min(1, drag * dt);
      r.vy *= 1 - Math.min(1, drag * dt);
      r.timer -= dt;
      if (r.timer <= 0) r.state = "run";
    } else if (r.state === "hit") {
      const drag = Math.min(1, (grounded ? 5 : 0.8) * dt);
      r.vx *= 1 - drag;
      // sulla neve anche da intontiti si continua a scivolare
      if (map.slide) r.vy += (map.slide.speed * 0.4 - r.vy) * Math.min(1, 2 * dt);
      else r.vy *= 1 - drag;
      r.timer -= dt;
      if (r.timer <= 0 && grounded) {
        r.state = "run";
        r.immune = UP_AGAIN;
        r.dazed = UP_AGAIN;       // il tempo di fermarsi, se l'Imperatore guarda ancora
      }
    }

    // Dov'era alla fine del passo prima: una spintarella non deve far passare attraverso i muri
    const x0 = r.ox == null ? r.x : r.ox;
    const y0 = r.oy == null ? r.y : r.oy;
    r.vz -= GRAV * dt;
    r.x += r.vx * dt;
    r.y = Math.max(-3.4, Math.min(map.end, r.y + r.vy * dt));
    r.z += r.vz * dt;
    const held = map.fence(r.x, r.y, r.z);
    if (held !== r.x) {
      r.x = held;
      r.vx = 0;
    }
    // chi è preso dalla freccia torna indietro, ma non fino a finire sulle lastre
    if (r.state === "hit" && r.kind === "freccia" && r.y < map.emperor.y0 - 1.6) {
      r.y = map.emperor.y0 - 1.6;
      r.vy = 0;
    }
    map.collide(r, x0, y0, t);
    doors(r, map, x0, y0, emit);
    r.ox = r.x;
    r.oy = r.y;

    const under = r.vz <= 0 ? map.support(r.x, r.y, t, r.z) : null;
    // Si atterra, oppure si segue il pavimento che scende
    const stands = under && ((r.z <= under.z && r.z > under.z - 0.6) || (!r.air && r.z > under.z && r.z - under.z < 0.4));
    if (stands) {
      if (r.air && emit && r.vz < -6) emit("land", r);
      r.z = under.z;
      r.vz = 0;
      r.air = false;
      r.x += under.vx * dt;
      if (under.vy) r.y += under.vy * dt;   // sopra un blocco che si muove
      if (r.state === "dive") {
        r.state = "slide";
        r.timer = 0.34;
      }
    } else r.air = true;

    if (r.z < (map.fallOut || FALL_OUT)) {
      r.state = "out";
      r.timer = 1.15;
      r.falls++;
      if (emit) emit("fall", r);
      return;
    }

    if (r.time === null && r.state !== "hit" && r.z > -0.3) {
      const hit = (r.immune <= 0 && map.hazard(r, t)) || (!(r.dazed > 0) && map.caught(r, t));
      // la freccia dell'Imperatore è sempre piena: se no converrebbe farsi colpire e tirare dritto
      if (hit) {
        knock(r, hit, emit, hit.kind === "freccia" ? 1 : map.soft);
        if (map.slide) {              // non si rimbalza indietro: si gira su sé stessi e si rallenta
          r.vy = map.slide.speed * 0.4;
          r.vx *= 0.6;
          r.vz = Math.min(r.vz, 3.4);
          r.boost = 0;
        }
      }
    }

    const speed = Math.hypot(r.vx, r.vy);
    if (speed > 0.6 && !r.air && r.state === "run") r.step += dt * 9;
    if (Math.abs(r.vx) > Math.abs(r.vy) * 1.4 && Math.abs(r.vx) > 1.5) r.face = r.vx > 0 ? "right" : "left";
    else if (r.vy < -1.5) r.face = "down";
    else r.face = "up";

    r.prog = map.progress(r.x, r.y);
    if (r.prog > r.best) r.best = r.prog;
    const next = map.checkpoints[r.cp + 1];
    if (next && !r.air && r.y >= next.y - 0.4 && r.prog >= map.progress(next.x, next.y) - 0.4 && r.z > -0.1) {
      r.cp++;
      if (emit) emit("checkpoint", r);
    }
    if (r.time === null && r.y >= map.finish && r.z > -0.3) {
      r.time = t;
      if (emit) emit("finish", r);
    }
  }

  // Spintarelle tra corridori (solo contro il computer)
  function bump(runners, emit) {
    for (let i = 0; i < runners.length; i++) {
      const a = runners[i];
      if (a.state === "out") continue;
      for (let j = i + 1; j < runners.length; j++) {
        const b = runners[j];
        if (b.state === "out" || Math.abs(a.z - b.z) > 1) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= 0.72) continue;
        const nx = d > 0.01 ? dx / d : 1;
        const ny = d > 0.01 ? dy / d : 0;
        const push = (0.72 - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const fast = a.state === "dive" ? a : b.state === "dive" ? b : null;
        if (fast) {
          const other = fast === a ? b : a;
          if (other.state === "run" && other.time === null) {
            other.state = "hit";
            other.timer = 0.5;
            other.vx = fast.vx * 0.6;
            other.vy = fast.vy * 0.6;
            other.vz = 3;
            other.air = true;
            if (emit) emit("bump", other);
          }
        }
      }
    }
  }

  // ----------------------------------------
  // IL COMPUTER: prova ogni mossa per quasi un secondo e tiene la migliore
  // ----------------------------------------
  // a = di quanto gira rispetto a dove vuole andare (radianti)
  const MOVES = [
    { a: 0 }, { a: 0.65 }, { a: -0.65 }, { a: 1.5 }, { a: -1.5 }, { stop: true }, { a: Math.PI },
    { a: 0, jump: true }, { a: 0.55, jump: true }, { a: -0.55, jump: true },
    // passetti e rincorsa: servono sul bordo, dove correre dritto vorrebbe dire cadere
    { a: 0, hold: 0.2 }, { a: 0.8, hold: 0.25 }, { a: -0.8, hold: 0.25 }, { a: Math.PI, hold: 0.25 },
    { a: 0, jumpAt: 0.15 }, { a: 0, jumpAt: 0.3 }, { a: 0, jumpAt: 0.45 }
  ];

  // Di pancia contano solo lo sterzo, il saltello (anche in ritardo) e la spinta
  const SLIDE_MOVES = [
    { a: 0 }, { a: 0.3 }, { a: -0.3 }, { a: 0.7 }, { a: -0.7 }, { a: 1.5 }, { a: -1.5 }, { a: 0.7, hold: 0.25 }, { a: -0.7, hold: 0.25 },
    { a: 0, jump: true }, { a: 0.5, jump: true }, { a: -0.5, jump: true }, { a: 0, jumpAt: 0.12 }, { a: 0, jumpAt: 0.24 }, { a: 0, jumpAt: 0.36 },
    { a: 0, dive: true }
  ];

  function command(move, heading) {
    if (move.stop) return { x: 0, y: 0 };
    return { x: Math.cos(heading + move.a), y: Math.sin(heading + move.a) };
  }

  function rate(r, move, t, map, goal, heading) {
    const s = { ...r, ghost: true };
    const dt = 1 / 30;
    const inp = command(move, heading);
    inp.jump = move.jump;
    inp.dive = move.dive;
    let worstHit = 0;
    for (let i = 0; i < 27; i++) {
      if (move.hold && i * dt >= move.hold) {
        inp.x = 0;
        inp.y = 0;
      }
      if (move.jumpAt && !inp.done && i * dt >= move.jumpAt) {
        inp.jump = true;
        inp.done = true;
      }
      step(s, inp, t + i * dt, dt, map, null);
      inp.jump = false;
      inp.dive = false;
      if (s.state === "out" || s.z < -0.35) return -100 + i * 0.5;
      if (s.hits > r.hits && !worstHit) worstHit = 40 - i * 0.6;
    }
    // sulla neve tutti vanno avanti: conta quanta strada si fa e quanto si resta in linea
    const gain = map.slide ? (s.y - r.y) * 0.5 - Math.abs(goal.x - s.x) * 0.45 : Math.hypot(goal.x - r.x, goal.y - r.y) - Math.hypot(goal.x - s.x, goal.y - s.y);
    let score = gain - worstHit;
    if (!s.air) score += 0.4;
    if (move.jump || move.jumpAt) score -= 0.25;
    return score;
  }

  // mind: ricordi del singolo avversario — restituisce il comando da tenere
  function think(r, mind, t, dt, map, rng) {
    mind.wait -= dt;
    if (r.bumped) {
      if (!mind.tried[r.bumped]) {
        mind.tried[r.bumped] = true;
        mind.wait = 0;
      }
      r.bumped = null;
    }
    if (r.state !== "run" || mind.wait > 0) return { x: mind.move.x, y: mind.move.y };
    mind.wait = 0.09 + (1 - mind.skill) * 0.12 + rng() * 0.04;

    // Fermo da troppo tempo: smette di sbagliare finché non riparte
    if (r.best > mind.mark + 1) {
      mind.mark = r.best;
      mind.since = t;
    }
    const stuck = t - mind.since > 5;
    const goal = map.target(r, t, mind);
    const heading = Math.atan2(goal.y - r.y, goal.x - r.x);
    if (!stuck && rng() < (1 - mind.skill) * 0.13) {
      mind.move = command({ a: (rng() - 0.5) * 0.7 }, heading);
      return { x: mind.move.x, y: mind.move.y, jump: rng() < 0.2 };
    }
    let best = null;
    let bestScore = -Infinity;
    (map.slide ? SLIDE_MOVES : MOVES).forEach((m) => {
      const score = rate(r, m, t, map, goal, heading) + rng() * (stuck ? 1.8 : 0.25);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    });
    mind.move = command(best, heading);
    return { x: mind.move.x, y: mind.move.y, jump: best.jump, dive: best.dive };
  }

  const newMind = (skill) => ({
    skill, wait: 0.2 * Math.random(), move: { x: 0, y: 1 }, mark: 0, since: 0,
    branch: Math.floor(Math.random() * 6), door: {}, tried: {}
  });

  root.CORSA_MOTORE = { RUN, STEP, newRunner, respawn, step, bump, think, newMind };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CORSA_MOTORE;
})(typeof window !== "undefined" ? window : globalThis);
