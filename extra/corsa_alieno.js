// ==========================================
// EXTRA/CORSA_ALIENO.JS - "L'Alieno": le regole della finale su una piattaforma nello spazio
// Un alieno gigante vi combatte in tre fasi con attacchi sempre diversi: pugni, meteore, il braccio
// che spazza, il battimani, gli omini verdi, l'onda d'urto, il raggio che gira, il disco volante che
// risucchia. Il pavimento si rompe, ogni tanto i dischetti lo riportano; vince l'ultimo in piedi.
// Qui niente disegni (si prova con Node): la grafica sta in corsa_alieno_arte.js.
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE || (typeof require === "function" ? require("./corsa_mappe.js") : null);
  if (!M) return;

  // ----------------------------------------
  // 1. LA PIATTAFORMA
  // ----------------------------------------
  const SIZE = 1.15;                    // raggio di una mattonella (metri)
  const CY = 11;
  const RX = 9.4;                       // mezza larghezza e mezza profondità dell'ovale
  const RY = 6.4;
  const STEP_X = Math.sqrt(3) * SIZE;
  const STEP_Y = 1.5 * SIZE;
  const PHASE = [17, 36];               // quando l'alieno cambia fase (secondi)
  const SUDDEN = 60;                    // poi niente più pezzi nuovi e la piattaforma cede
  const ARM = 6.2;                      // metri al secondo del braccio che spazza

  const center = (q, r) => ({ x: STEP_X * (q + r / 2), y: CY + STEP_Y * r });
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
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  // ----------------------------------------
  // 2. GLI ATTACCHI
  // Ognuno ha: born (quando compare l'avviso), at (quando colpisce), end (quando sparisce),
  // hit(r, t) = la botta che dà adesso, fear(x, y, t) = quanto è pericoloso un punto (per i computer),
  // jump = si salta.
  // ----------------------------------------
  const push = (dx, dy, force, vz, kind) => {
    const d = Math.hypot(dx, dy) || 1;
    return { vx: (dx / d) * force, vy: (dy / d) * force, vz, kind };
  };

  // Un cerchio che viene giù dall'alto: il pugno e le meteore
  const drop = (kind, x, y, born, at, radius, force) => ({
    type: kind, x, y, radius, born, at, end: at + 0.75, broke: false,
    hit(r, t) {
      if (t < this.at || t > this.at + 0.16 || r.z > 1.5) return null;
      return dist(r.x, r.y, this.x, this.y) < this.radius ? push(r.x - this.x || 0.1, r.y - this.y, force, 4.6, kind) : null;
    },
    fear(px, py, t) {
      return t > this.at + 0.2 ? 0 : Math.max(0, this.radius + 0.7 - dist(px, py, this.x, this.y));
    }
  });

  // Il braccio che attraversa la piattaforma da un lato
  const sweep = (dir, born, at) => ({
    type: "braccio", dir, born, at, end: at + (RX * 2 + 3) / ARM, jump: true,
    front(t) { return t < this.at ? null : this.dir * (-RX - 1.5 + (t - this.at) * ARM); },
    hit(r, t) {
      const f = this.front(t);
      return f !== null && r.z < 0.6 && Math.abs(r.x - f) < 0.45 ? { vx: this.dir * 3.8, vy: 0, vz: 3.8, kind: "spazzata" } : null;
    },
    fear() { return 0; },
    soon(r, t) {
      const f = this.front(t + 0.2);
      return f !== null && (r.x - this.front(Math.max(this.at, t))) * this.dir > -0.4 && (r.x - f) * this.dir < 0.6;
    }
  });

  // Le due manone che si chiudono su una fascia: bisogna andare più avanti o più indietro
  const clap = (y, born, at) => ({
    type: "battimani", y, half: 1.35, born, at, end: at + 0.9, broke: false,
    hit(r, t) {
      if (t < this.at || t > this.at + 0.18 || r.z > 2) return null;
      return Math.abs(r.y - this.y) < this.half ? { vx: 0, vy: (r.y >= this.y ? 1 : -1) * 4.2, vz: 4.8, kind: "battimani" } : null;
    },
    fear(px, py, t) {
      return t > this.at + 0.2 ? 0 : Math.max(0, this.half + 0.5 - Math.abs(py - this.y)) * 1.2;
    }
  });

  // Il colpo a due pugni sul bordo lontano: un anello che si allarga, da saltare
  const wave = (born, at) => ({
    type: "onda", x: 0, y: CY + RY + 0.6, born, at, end: at + 2.8, jump: true, broke: false,
    radius(t) { return t < this.at ? null : (t - this.at) * 6; },
    hit(r, t) {
      const q = this.radius(t);
      if (q === null || r.z > 0.55) return null;
      return Math.abs(dist(r.x, r.y, this.x, this.y) - q) < 0.35 ? push(r.x - this.x, r.y - this.y, 3.8, 3.8, "scossa") : null;
    },
    fear() { return 0; },
    soon(r, t) {
      const q = this.radius(t + 0.2);
      if (q === null) return false;
      const d = dist(r.x, r.y, this.x, this.y);
      return d < q + 0.5 && d > (this.radius(t) || 0) - 0.4;
    }
  });

  // Il raggio che gira come una lancetta, da un disco volante in mezzo
  const spinner = (dir, phase, born, at) => ({
    type: "lancetta", x: 0, y: CY, dir, born, at, end: at + 4.4, jump: true,
    angle(t) { return phase + this.dir * Math.max(0, t - this.at) * 1.35; },
    off(px, py, t) {
      const a = this.angle(t);
      const dx = px - this.x;
      const dy = py - this.y;
      // una sola lancetta: conta solo il lato dove punta
      if (dx * Math.cos(a) + dy * Math.sin(a) < 0.5) return 9;
      return Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
    },
    hit(r, t) {
      if (t < this.at || t > this.end - 0.3 || r.z > 0.55 || this.off(r.x, r.y, t) > 0.34) return null;
      const a = this.angle(t) + this.dir * Math.PI / 2;
      return { vx: Math.cos(a) * 3.8, vy: Math.sin(a) * 3.8, vz: 3.8, kind: "laser" };
    },
    fear(px, py, t) { return t < this.at ? Math.max(0, 0.9 - this.off(px, py, this.at)) : 0; },
    soon(r, t) { return t + 0.18 > this.at && t < this.end - 0.3 && this.off(r.x, r.y, t + 0.18) < 0.75; }
  });

  // Il disco volante che risucchia: ti tira sotto, e alla fine chi è lì viene sparato via
  const beam = (x, y, born, at) => ({
    type: "risucchio", x, y, born, at, end: at + 3.3, pull: 6.5, core: 1.5,
    hit(r, t) {
      if (t < this.at + 2.6 || t > this.at + 2.78 || r.z > 2) return null;
      return dist(r.x, r.y, this.x, this.y) < this.core ? push(r.x - this.x || 0.2, r.y - this.y || -0.5, 4.5, 7.5, "risucchio") : null;
    },
    fear(px, py, t) {
      return t > this.at + 2.8 ? 0 : Math.max(0, this.core + 2 - dist(px, py, this.x, this.y)) * 0.8;
    }
  });

  // Gli omini verdi: saltano giù da un disco, ti inseguono e scoppiano
  const imp = (x, y, born, at) => ({
    type: "omino", x, y, born, at, end: at + 5.2, popAt: null, fell: false, dir: 1,
    hit(r, t) {
      if (this.popAt !== null || t < this.at + 0.5 || r.z > 0.7) return null;
      if (dist(r.x, r.y, this.x, this.y) > 0.62) return null;
      this.popAt = t;
      this.end = t + 0.5;
      // chi lo prende col tuffo lo calcia via
      return r.state === "dive" ? null : push(r.x - this.x || 0.2, r.y - this.y, 3.5, 3.8, "omino");
    },
    fear(px, py) { return this.popAt !== null ? 0 : Math.max(0, 2.2 - dist(px, py, this.x, this.y)) * 0.9; }
  });

  const KINDS = [
    ["pugni", "meteore", "braccio"],
    ["battimani", "omini", "onda", "pugni", "braccio", "meteore"],
    ["lancetta", "risucchio", "battimani", "omini", "onda", "pugni", "meteore", "braccio"]
  ];
  // la prima cosa che si vede in ogni fase è quella nuova
  const OPENING = ["pugni", "battimani", "lancetta"];

  // Quanto è cattivo l'alieno: secondi di avviso, respiro tra un attacco e l'altro, quanto reggono
  // le mattonelle, forza dei colpi, spallate dei computer, da che fase il pugno allarga il buco,
  // attacchi doppi nella terza fase, quante meteore
  const LEVELS = [
    { warn: 1.6, calm: 1.3, delay: 1.25, force: 1, shove: 0.004, wide: 3, doubles: false, meteors: 6 },   // FACILE
    { warn: 1.35, calm: 1.1, delay: 1, force: 1.3, shove: 0.012, wide: 2, doubles: false, meteors: 7 },   // NORMALE
    { warn: 1.1, calm: 0.95, delay: 0.85, force: 1.4, shove: 0.025, wide: 2, doubles: true, meteors: 9 }  // DIFFICILE
  ];

  // ----------------------------------------
  // 3. LA MAPPA
  // ----------------------------------------
  function make(random = Math.random) {
    const tiles = [];
    const index = {};
    for (let r = -5; r <= 5; r++) {
      for (let q = -10; q <= 10; q++) {
        const p = center(q, r);
        if ((p.x / RX) ** 2 + ((p.y - CY) / RY) ** 2 > 1.04) continue;
        const tile = { q, r, ...p, hit: null, gone: false, goneAt: 0, backAt: null };
        tiles.push(tile);
        index[`${q}_${r}`] = tile;
      }
    }

    let level = LEVELS[1];
    let now = 0;
    let phase = 1;
    let nextAttack = 3;
    let nextRepair = 8;
    let nextCrumble = SUDDEN;
    let queue = [OPENING[0]];     // i prossimi attacchi della fase, mescolati
    let last = "";

    const map = {
      id: "alieno", name: "L'ALIENO", survive: true, boss: true,
      tiles, attacks: [], events: [], size: SIZE, cy: CY, rx: RX, ry: RY, near: CY - RY - 0.6, far: CY + RY + 0.6,
      Y0: CY - RY,
      // la stessa inquadratura di sempre: dall'alto, con l'alieno oltre il bordo lontano
      cam: { up: 15.5, back: 16.5, hor: -29, hold: 0.25 },
      show: { x: 0, y: CY + RY + 0.6 - 13.6, z: 8, hor: 66 },
      layers: [0], pit: -14, fallOut: -3,
      coyote: 0.18, soft: 1, pace: 0.85, delay: 1.15,
      finish: 1e9, end: 40, total: 1,
      about: "Scappa, salta e resta in piedi più di tutti",
      fallText: "NELLO SPAZIO!", fallWord: "NELLO SPAZIO", fallColor: "#4cc9f0", fallSound: "launch",
      checkpoints: [{ x: 0, y: CY, z: 0 }],
      doors: [], walls: [], water: [], arrows: [], emperor: null,
      chariots: [], rams: [], arms: [], lions: [], hammers: [], logs: [], lifts: [],
      mood: null,
      won: null,
      pathX: () => 0,
      pointAt: () => ({ x: 0, y: CY }),
      progress: () => 0,
      layerOf: () => 0,
      height: () => 0,
      fence: (x) => x,
      collide: () => {},
      caught: () => null,
      touch: () => null
    };
    map.phase = () => phase;
    map.hud = () => `FASE ${phase} DI 3`;

    map.tileAt = (x, y) => {
      const [q, r] = hexAt(x, y);
      return index[`${q}_${r}`] || null;
    };
    // un pezzo in arrivo conta solo quando è al suo posto
    const solidAt = (x, y) => {
      const t = map.tileAt(x, y);
      return t && !t.gone && !(t.backAt !== null && now < t.backAt) ? t : null;
    };
    map.solidAt = solidAt;
    map.support = function (x, y, t, z = 0) {
      return z >= -0.6 && solidAt(x, y) ? { z: 0, vx: 0 } : null;
    };

    map.hazard = function (r, t) {
      for (let i = 0; i < map.attacks.length; i++) {
        const hit = map.attacks[i].hit(r, t);
        // il livello decide quanto forte ti sbatte
        if (hit) return { ...hit, vx: hit.vx * level.force, vy: (hit.vy || 0) * level.force };
      }
      return null;
    };

    const standing = () => tiles.filter((q) => !q.gone && q.hit === null);
    const somewhere = () => {
      const list = standing();
      return list.length ? list[Math.floor(random() * list.length)] : { x: 0, y: CY };
    };
    // di solito punta a qualcuno, mirando un po' avanti; se no, dove capita
    function aim(runners, lead) {
      const alive = runners.filter((r) => r.state !== "out" && r.time === null);
      if (!alive.length || random() < 0.2) return somewhere();
      const who = alive[Math.floor(random() * alive.length)];
      const p = { x: who.x + who.vx * lead, y: who.y + who.vy * lead };
      return solidAt(p.x, p.y) ? p : solidAt(who.x, who.y) ? { x: who.x, y: who.y } : somewhere();
    }

    // Uno degli attacchi: li mette in scena e dice quanto aspettare prima del prossimo
    function start(kind, t, runners) {
      const add = (a) => map.attacks.push(a);
      map.events.push({ kind: "attack", type: kind });
      if (kind === "pugni") {
        // tre colpi in fila, uno dietro l'altro
        for (let i = 0; i < 3; i++) {
          const p = aim(runners, 0.45);
          add(drop("pugno", p.x, p.y, t + i * 0.65, t + i * 0.65 + level.warn, 1.6, 4.5));
        }
        return 2.5;
      }
      if (kind === "meteore") {
        for (let i = 0; i < level.meteors; i++) {
          const p = i % 3 === 0 ? aim(runners, 0.5) : somewhere();
          add(drop("meteora", p.x, p.y, t + i * 0.25, t + i * 0.25 + level.warn, 1.05, 4));
        }
        return 2.6;
      }
      if (kind === "braccio") {
        const dir = random() < 0.5 ? 1 : -1;
        add(sweep(dir, t, t + level.warn));
        // a DIFFICILE, arrabbiato, poi torna dall'altra parte
        const back = level.doubles && phase === 3;
        if (back) add(sweep(-dir, t + 2.4, t + 2.4 + level.warn));
        return back ? 4.6 : 3;
      }
      if (kind === "battimani") {
        const p = aim(runners, 0.4);
        add(clap(p.y, t, t + level.warn + 0.15));
        const two = level.doubles && phase === 3;
        if (two) add(clap(p.y > CY ? p.y - 3.4 : p.y + 3.4, t + 0.9, t + 0.9 + level.warn + 0.15));
        return two ? 2.8 : 2.2;
      }
      if (kind === "onda") {
        add(wave(t, t + level.warn + 0.1));
        if (level.doubles && phase === 3) add(wave(t + 1, t + 1 + level.warn + 0.1));
        return 3.2;
      }
      if (kind === "lancetta") {
        add(spinner(random() < 0.5 ? 1 : -1, random() * Math.PI * 2, t, t + level.warn + 0.3));
        return 4.2;
      }
      if (kind === "risucchio") {
        const p = aim(runners, 0);
        add(beam(clamp(p.x, -4.5, 4.5), clamp(p.y, CY - 2.5, CY + 2.5), t, t + level.warn));
        return 3.4;
      }
      // gli omini
      const n = level.doubles && phase === 3 ? 4 : 2 + (level.warn < 1.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const p = somewhere();
        add(imp(p.x, p.y, t + i * 0.2, t + i * 0.2 + level.warn));
      }
      return 2.5;
    }

    function nextKind() {
      if (!queue.length) {
        queue = KINDS[phase - 1].slice().sort(() => random() - 0.5);
        if (queue[0] === last) queue.push(queue.shift());
      }
      last = queue.shift();
      return last;
    }

    // I dischetti riportano dei pezzi caduti
    function repair(t, count) {
      const list = tiles.filter((q) => q.gone && t - q.goneAt > 1.5);
      list.sort((a, b) => a.goneAt - b.goneAt);
      const back = list.slice(0, count);
      back.forEach((q, i) => {
        q.gone = false;
        q.hit = null;
        q.backAt = t + 1 + i * 0.06;
      });
      if (back.length) map.events.push({ kind: "repair", n: back.length });
    }

    function smash(x, y, t, delay = 0) {
      const tile = solidAt(x, y);
      if (tile && tile.hit === null) tile.hit = t + delay;
    }

    map.tick = function (t, runners = []) {
      const dt = Math.max(0, t - now);
      now = t;
      // nuova fase: l'alieno ruggisce e il pavimento torna tutto intero
      const want = t < PHASE[0] ? 1 : t < PHASE[1] ? 2 : 3;
      if (want !== phase) {
        phase = want;
        queue = [OPENING[phase - 1]];
        repair(t, tiles.length);
        map.events.push({ kind: "phase", n: phase });
        nextAttack = t + 2.2;
      }
      if (t >= nextAttack) nextAttack = t + start(nextKind(), t, runners) * level.calm;
      if (t >= nextRepair && t < SUDDEN) {
        nextRepair = t + 6 + random() * 2.5;
        repair(t, 3 + Math.floor(random() * 2));
      }
      for (let i = 0; i < map.attacks.length; i++) {
        const a = map.attacks[i];
        // pugni e meteore spaccano dove arrivano
        if ((a.type === "pugno" || a.type === "meteora") && !a.broke && t >= a.at) {
          a.broke = true;
          smash(a.x, a.y, t);
          // il pugno arrabbiato si porta via anche il pezzo accanto
          if (a.type === "pugno" && phase >= level.wide) {
            const side = random() * Math.PI * 2;
            smash(a.x + Math.cos(side) * 2, a.y + Math.sin(side) * 2, t, 0.12);
          }
          map.events.push({ kind: "impact", type: a.type, x: a.x, y: a.y });
        }
        if ((a.type === "battimani" || a.type === "onda") && !a.broke && t >= a.at) {
          a.broke = true;
          map.events.push({ kind: "impact", type: a.type, x: a.x || 0, y: a.y });
        }
        if (a.type === "risucchio" && t >= a.at && t < a.at + 2.6) {
          runners.forEach((r) => {
            if (r.state === "out" || r.time !== null) return;
            const d = dist(r.x, r.y, a.x, a.y);
            if (d > a.pull || d < 0.2) return;
            const k = 2.6 * dt * (1 - d / (a.pull * 1.4));
            r.x += ((a.x - r.x) / d) * k;
            r.y += ((a.y - r.y) / d) * k;
          });
        }
        if (a.type === "omino" && a.popAt === null && t >= a.at + 0.45) {
          // corre verso il più vicino; se finisce nel vuoto, cade
          let who = null;
          runners.forEach((r) => {
            if (r.state !== "out" && r.time === null && (!who || dist(r.x, r.y, a.x, a.y) < dist(who.x, who.y, a.x, a.y))) who = r;
          });
          if (who) {
            const d = dist(who.x, who.y, a.x, a.y) || 1;
            a.dir = who.x >= a.x ? 1 : -1;
            a.x += ((who.x - a.x) / d) * 2.5 * dt;
            a.y += ((who.y - a.y) / d) * 2.5 * dt;
          }
          if (!solidAt(a.x, a.y)) {
            a.popAt = t;
            a.fell = true;
            a.end = t + 0.7;
          } else if (t > a.end - 0.5) a.popAt = t;
        }
      }
      map.attacks = map.attacks.filter((a) => t < a.end);
      for (let i = 0; i < tiles.length; i++) {
        const q = tiles[i];
        if (q.backAt !== null && t > q.backAt + 0.5) q.backAt = null;
        if (q.gone || q.hit === null || t - q.hit < map.delay) continue;
        q.gone = true;
        q.goneAt = t;
      }
      // partita lunga: si sbriciola dal bordo, sempre più in fretta
      if (t < nextCrumble) return;
      nextCrumble = t + Math.max(0.1, 0.4 - (t - SUDDEN) * 0.02);
      const left = standing();
      const out = (q) => (q.x / RX) ** 2 + ((q.y - CY) / RY) ** 2;
      left.sort((a, b) => out(b) - out(a));
      if (left.length) left[Math.floor(random() * Math.min(5, left.length))].hit = t;
    };

    // Posti di partenza: in cerchio
    map.spots = (n) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * 5, y: CY + Math.sin(a) * 3.4 };
    });

    map.ease = function (k, less) {
      level = LEVELS[clamp(2 - less, 0, 2)];
      map.delay = level.delay;
      return map;
    };

    // ---- il computer: sta lontano dai pericoli, salta quello che si salta, a volte spinge ----
    map.think = function (r, mind, t, dt, rng, others = []) {
      if (r.state !== "run") return { x: mind.move.x, y: mind.move.y };
      // il salto va deciso al momento giusto, non quando ripensa la strada
      let jump = false;
      map.attacks.forEach((a) => {
        if (!a.jump || r.air || !a.soon(r, t)) return;
        if (!a.seen) a.seen = {};
        if (a.seen[r.id] === undefined) a.seen[r.id] = rng() < 0.4 + mind.skill * 0.55;
        jump = jump || a.seen[r.id];
      });
      mind.wait -= dt;
      if (mind.wait > 0) return { x: mind.move.x, y: mind.move.y, jump };
      mind.wait = 0.08 + (1 - mind.skill) * 0.14 + rng() * 0.04;
      const danger = (x, y) => map.attacks.reduce((sum, a) => {
        // i meno svegli si accorgono tardi
        if (t - a.born < 0.12 + (1 - mind.skill) * 0.55) return sum;
        return sum + a.fear(x, y, t);
      }, 0);
      const worth = (x, y) => {
        const q = solidAt(x, y);
        if (!q) return -2;
        return q.hit === null ? 1 : -0.4;
      };
      let best = null;
      let bestScore = -Infinity;
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const dx = i === 12 ? 0 : Math.cos(a);
        const dy = i === 12 ? 0 : Math.sin(a);
        const x = r.x + dx * 1.9;
        const y = r.y + dy * 1.9;
        let score = worth(r.x + dx, r.y + dy) * 2 + worth(x, y) * 1.4 + worth(r.x + dx * 3.2, r.y + dy * 3.2) * 0.4;
        score -= danger(x, y) * 3 + danger(r.x + dx, r.y + dy) * 1.2;
        score -= Math.hypot(x / 1.4, y - CY) * 0.14;
        score += (dx * mind.move.x + dy * mind.move.y) * 0.5 + rng() * (0.35 + (1 - mind.skill) * 2.2);
        if (score > bestScore) {
          bestScore = score;
          best = { x: dx, y: dy };
        }
      }
      mind.move = best;
      // una spallata a chi sta vicino al vuoto
      let dive = false;
      others.forEach((o) => {
        if (o === r || o.state !== "run" || dive) return;
        const dx = o.x - r.x;
        const dy = o.y - r.y;
        const d = Math.hypot(dx, dy);
        if (d > 2.4 || d < 0.5 || !solidAt(r.x + (dx / d) * 2, r.y + (dy / d) * 2)) return;
        if (t > 12 && !solidAt(o.x + (dx / d) * 1.8, o.y + (dy / d) * 1.8) && rng() < mind.skill * level.shove) {
          dive = true;
          mind.move = best = { x: dx / d, y: dy / d };
        }
      });
      return { x: best.x, y: best.y, jump, dive };
    };

    return map;
  }

  M.LIST.push({ id: "alieno", name: "L'ALIENO", goal: "La finale: batti l'alieno e prenditi la sua corona.", boss: true, make });

  if (typeof module !== "undefined" && module.exports) module.exports = { make, PHASE, SUDDEN };
})(typeof window !== "undefined" ? window : globalThis);
