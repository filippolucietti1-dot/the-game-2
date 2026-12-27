// ==========================================
// EXTRA/CORSA_MOTORE.JS - Il motore di "Ai Leoni!": correre, saltare, tuffarsi, cadere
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

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function newRunner(id, x, y, extra = {}) {
    return {
      id, x, y, z: 0, vx: 0, vy: 0, vz: 0,
      state: "run",      // run | dive | slide | hit | out
      timer: 0, immune: 0, air: false, face: "up", step: 0, cp: 0,
      falls: 0, hits: 0, best: y, time: null, lane: x,
      ...extra
    };
  }

  function respawn(r, map) {
    const y = map.checkpoints[r.cp];
    r.x = clamp(r.lane, -1.8, 1.8);
    if (!map.support(r.x, y, 0)) r.x = 0;
    r.y = y;
    r.z = 0.9;           // ricompare dall'alto
    r.vx = 0;
    r.vy = 0;
    r.vz = 0;
    r.state = "run";
    r.immune = 1.2;
  }

  // inp: { x: -1..1, y: -1..1 (1 = avanti), jump: true una volta, dive: true una volta }
  // emit(nome, corridore) serve a suoni ed effetti: nelle prove del computer manca
  function step(r, inp, t, dt, map, emit) {
    if (r.immune > 0) r.immune -= dt;

    if (r.state === "out") {
      r.timer -= dt;
      r.vz -= GRAV * dt * 0.4;
      r.z = Math.max(-6, r.z + r.vz * dt);
      if (r.timer <= 0) {
        respawn(r, map);
        if (emit) emit("back", r);
      }
      return;
    }

    const grounded = !r.air;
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

    if (r.state === "run") {
      const top = RUN * (r.pace || 1);
      const k = Math.min(1, (grounded ? 16 : 6) * dt);
      r.vx += (ix * top - r.vx) * k;
      r.vy += (iy * top - r.vy) * k;
      if (inp.jump && grounded && r.time === null) {
        r.vz = JUMP;
        r.air = true;
        if (emit) emit("jump", r);
      }
      if (inp.dive && r.time === null) {
        const dx = len > 0.2 ? ix : 0;
        const dy = len > 0.2 ? iy : 1;
        const n = Math.hypot(dx, dy);
        r.vx = (dx / n) * DIVE;
        r.vy = (dy / n) * DIVE;
        r.vz = r.air ? Math.max(r.vz, 3) : 4.2;
        r.air = true;
        r.state = "dive";
        r.timer = 0;
        if (emit) emit("dive", r);
      }
    } else if (r.state === "slide") {
      r.vx *= 1 - Math.min(1, 6 * dt);
      r.vy *= 1 - Math.min(1, 6 * dt);
      r.timer -= dt;
      if (r.timer <= 0) r.state = "run";
    } else if (r.state === "hit") {
      const drag = Math.min(1, (grounded ? 5 : 0.8) * dt);
      r.vx *= 1 - drag;
      r.vy *= 1 - drag;
      r.timer -= dt;
      if (r.timer <= 0 && grounded) r.state = "run";
    }

    r.vz -= GRAV * dt;
    r.x += r.vx * dt;
    r.y = Math.max(-3.4, Math.min(map.end, r.y + r.vy * dt));
    r.z += r.vz * dt;
    const half = map.clampX(r.y);
    if (half && Math.abs(r.x) > half && r.z > -0.3) {
      r.x = Math.sign(r.x) * half;
      r.vx = 0;
    }

    const below = r.z <= 0 && r.z > -0.55 && r.vz <= 0 ? map.support(r.x, r.y, t) : null;
    if (below) {
      if (r.air && emit && r.vz < -6) emit("land", r);
      r.z = 0;
      r.vz = 0;
      r.air = false;
      r.x += below.vx * dt;
      if (r.state === "dive") {
        r.state = "slide";
        r.timer = 0.34;
      }
    } else r.air = true;

    if (r.z < FALL_OUT) {
      r.state = "out";
      r.timer = 1.15;
      r.falls++;
      if (emit) emit("fall", r);
      return;
    }

    if (r.time === null && r.immune <= 0 && r.z > -0.3) {
      const hit = map.hazard(r, t);
      if (hit) {
        r.state = "hit";
        r.timer = 0.85;
        r.immune = 1.45;
        r.vx = hit.vx;
        r.vy = hit.vy;
        r.vz = hit.vz;
        r.air = true;
        r.hits++;
        r.kind = hit.kind;
        if (emit) emit("hit", r);
      }
    }

    if (Math.hypot(r.vx, r.vy) > 0.6 && !r.air && r.state === "run") r.step += dt * 9;
    if (Math.abs(r.vx) > Math.abs(r.vy) * 1.4 && Math.abs(r.vx) > 1.5) r.face = r.vx > 0 ? "right" : "left";
    else if (r.vy < -1.5) r.face = "down";
    else r.face = "up";

    if (r.y > r.best) r.best = r.y;
    while (r.cp + 1 < map.checkpoints.length && r.y >= map.checkpoints[r.cp + 1] && r.z > -0.1 && !r.air) {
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
  // IL COMPUTER: prova ogni mossa per meno di un secondo e tiene la migliore
  // ----------------------------------------
  const MOVES = [
    { x: 0, y: 1 }, { x: -0.7, y: 0.75 }, { x: 0.7, y: 0.75 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -1 },
    { x: 0, y: 1, jump: true }, { x: -0.6, y: 0.8, jump: true }, { x: 0.6, y: 0.8, jump: true },
    // passetti e rincorsa: servono sul bordo, dove correre dritto vorrebbe dire cadere
    { x: 0, y: 1, hold: 0.2 }, { x: -0.7, y: 0.7, hold: 0.25 }, { x: 0.7, y: 0.7, hold: 0.25 },
    { x: 0, y: 1, jumpAt: 0.17 }, { x: 0, y: 1, jumpAt: 0.34 }
  ];

  function rate(r, move, t, map) {
    const s = { ...r };
    const dt = 1 / 30;
    const inp = { x: move.x, y: move.y, jump: move.jump };
    let worstHit = 0;
    for (let i = 0; i < 28; i++) {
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
      if (s.state === "out" || s.z < -0.35) return -100 + i * 0.5 + (s.y - r.y) * 0.1;
      if (s.hits > r.hits && !worstHit) worstHit = 40 - i * 0.6;
    }
    const g = map.guide(s, t + 28 * dt);
    let score = s.y - r.y - worstHit - Math.abs(s.x - g.x) * g.w;
    if (!s.air) score += 0.4;
    if (move.jump || move.jumpAt) score -= 0.25;
    return score;
  }

  // mind: { skill 0..1, wait, move, stuck, mark } — restituisce il comando da tenere
  function think(r, mind, t, dt, map, rng) {
    mind.wait -= dt;
    if (r.state !== "run") return { x: mind.move.x, y: mind.move.y };
    if (mind.wait > 0) return { x: mind.move.x, y: mind.move.y };
    mind.wait = 0.09 + (1 - mind.skill) * 0.12 + rng() * 0.04;

    // Fermo da troppo tempo: smette di sbagliare finché non riparte
    if (r.best > mind.mark + 1) {
      mind.mark = r.best;
      mind.since = t;
    }
    const stuck = t - mind.since > 5;
    if (!stuck && rng() < (1 - mind.skill) * 0.13) {
      mind.move = { x: (rng() - 0.5) * 0.5, y: 1 };
      return { x: mind.move.x, y: mind.move.y, jump: rng() < 0.2 };
    }
    let best = null;
    let bestScore = -Infinity;
    MOVES.forEach((m) => {
      const score = rate(r, m, t, map) + rng() * (stuck ? 1.5 : 0.25);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    });
    mind.move = { x: best.x, y: best.y };
    return { x: best.x, y: best.y, jump: best.jump };
  }

  const newMind = (skill) => ({ skill, wait: 0.2 * Math.random(), move: { x: 0, y: 1 }, mark: 0, since: 0 });

  root.CORSA_MOTORE = { RUN, STEP, newRunner, respawn, step, bump, think, newMind };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CORSA_MOTORE;
})(typeof window !== "undefined" ? window : globalThis);
