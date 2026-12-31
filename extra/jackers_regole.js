// ==========================================
// EXTRA/JACKERS_REGOLE.JS - Time Jackers: armi, punti, Cristiani e giocatori del computer
// Qui c'è tutta la partita senza grafica: step() la manda avanti di un pezzetto di secondo
// e lascia in match.events quello che è successo (spari, colpi, soldi, morti...).
// Tutti i numeri da ritoccare stanno nella sezione 1.
// ==========================================
(function (root) {
  const M = root.JACKERS_MAPPE;
  if (!M) return;

  // ----------------------------------------
  // 1. NUMERI
  // ----------------------------------------
  const HP = 100;
  const SPEED = 4.2;            // caselle al secondo
  const RADIUS = 0.3;           // ingombro contro i muri
  const BODY = 0.44;            // ingombro contro i proiettili
  const DASH = { time: 0.45, speed: 9.2, wait: 3 }; // più lungo che veloce: circa 4 caselle
  const BULLET_SPEED = 17;
  const WEAPONS = [
    { id: "pistola", name: "PISTOLA", dmg: 20, wait: 1 / 3, spread: 1, pellets: 1, range: 7, ammo: Infinity, max: Infinity, onKill: 0, onCake: 0 },
    { id: "mitra", name: "MITRA", dmg: 9, wait: 0.1, spread: 7, pellets: 1, range: 6, ammo: 30, max: 60, onKill: 15, onCake: 20 },
    { id: "pompa", name: "FUCILE A POMPA", dmg: 12, wait: 0.9, spread: 14, pellets: 7, range: 4, ammo: 6, max: 12, onKill: 3, onCake: 4 }
  ];
  const CROSS = { dmg: 50, wait: 1.1, windup: 0.25, reach: 1.5, start: 1.25 };
  // Il Cristiano giocatore: tocco = colpo veloce; tenendo premuto si carica (più lungo, fa più male, piccolo balzo)
  const CHARGE = { tap: 0.18, windup: 0.18, wait: 0.95, full: 0.9, dmg: 25, reach: 0.8, lunge: 7, slow: 0.8 };
  const CAKE = { hp: 35, back: 14 };
  const LOOT = { erba: { time: 1.5, money: 10 }, cocaina: { time: 3, money: 30 }, confessione: { time: 2, money: 0 } };
  const TITHE = 0.2;            // la parte che si tiene il Don al confessionale
  const RAID = 30;              // ultimi secondi: i soldi in tasca valgono solo in chiesa
  const HOLY = { stun: 4, boss: 1.5, r: 2, range: 5.5, speed: 11, start: 1, max: 2, back: 20, wait: 0.6 };
  const BOSS = {
    at: 120, hp: [720, 1000, 1300], speed: 2.5, windup: 0.6, wait: 1.9, reach: 2.2, start: 1.8, body: 0.8,
    rest: 4.4, range: 8, loot: [100, 100, 100],
    // I suoi attacchi da lontano: ognuno si vede in rosso prima di colpire
    zone: { time: 1.15, r: 1.7 },                                          // anatema: un cerchio grande
    hurl: { time: 0.85, speed: 11, r: 0.55, len: 9, dmg: 40, fan: 0.42 },  // croce lanciata (tre, sotto metà vita)
    rain: { time: 0.95, gap: 0.26, n: 5, r: 1.05, dmg: 35, wide: 2.6 }     // pioggia di croci
  };
  // Punti uccisione: non si perdono mai, e a fine partita diventano soldi
  const POINTS = { foe: 1, turned: 3, gold: 5, boss: 10, money: 2 };
  // Il Cristiano d'oro: non insegue, scappa. Si vede in una partita su tre
  const GOLDEN = { odds: 1 / 3, from: 70, to: 175, stay: 25, hp: 120, speed: 4, loot: [50, 50, 50] };
  // La campana della torre: tre rintocchi e i Cristiani si fermano a pregare
  const BELL = { hits: 3, gap: 0.3, forget: 4, pray: 3, wait: 45 };
  const BOUNTY = 1.5;           // stendere chi porta la corona vale così
  // Secondi a terra: chi viene convertito torna prima di tutti
  const BACK = { convert: 1.5, friend: 4, early: 4, cross: 2.5, crossCpu: 8, tutti: 3 };
  const TIME = 240;
  const HATCH = 60;             // secondi da resistere in chiesa prima che si apra il laboratorio
  const BELLS = 100;            // secondi dall'inizio: la chiesa si riempie
  const LAST = 40;              // l'ultimo sopravvissuto deve resistere ancora questo tempo
  const LAB = -1;
  const FOE = {
    // siege = nel primo minuto, da subito a poco prima che apra il laboratorio
    church: { hp: 40, speed: 3.2, siege: [20, 28], count: 12 },
    lab: { hp: 60, speed: 3.7, count: 7, late: 10 },
    turned: { hp: 100, speed: 5, cpu: 4.1, reach: 1.75 }
  };
  // err = quanto sbagliano la mira (radianti), react = dopo quanto sparano, horde = quanti Cristiani
  const LEVELS = [
    { name: "FACILE", err: 0.24, react: 0.75, horde: 0.7, fire: 0.55 },
    { name: "NORMALE", err: 0.15, react: 0.5, horde: 1, fire: 0.75 },
    { name: "DIFFICILE", err: 0.08, react: 0.3, horde: 1.2, fire: 0.95 }
  ];
  // Contro i Cristiani gli amici sparano uguale a tutti i livelli: il livello cambia i rivali e l'orda
  const VS_FOE = { err: 0.13, react: 0.44, fire: 0.8 };
  // Ripari della fabbrica: over = da quanto vicino ci si spara sopra; back = secondi prima che li rimettano a posto
  const COVER = { over: 1.6, back: 30, near: 1.05 };
  // Fusti rossi: si accendono, poi scoppiano (fuse = secondi per scappare)
  const BLAST = { fuse: 0.7, r: 2.1, dmg: 65, cover: 120 };
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ----------------------------------------
  // 2. MAPPA: PASSAGGI, VISTA, STRADE
  // ----------------------------------------
  const cellAt = (map, f, x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return 1;
    return map.floors[f].cells[cy * map.w + cx];
  };
  const roomAt = (map, f, x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return -1;
    return map.floors[f].room[cy * map.w + cx];
  };
  const stairAt = (map, f, x, y) => map.stairs[`${f},${Math.floor(x)},${Math.floor(y)}`];

  // Linea libera: per i proiettili e gli occhi contano solo muri e arredi alti
  function canSee(map, f, x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.2);
    for (let i = 1; i < n; i++) {
      const c = cellAt(map, f, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      if (c === 1 || c === 3) return false;
    }
    return true;
  }

  // Il colpo passa? Un riparo lo ferma, a meno che chi spara non ci stia attaccato
  function clearShot(map, f, x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.2);
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      const c = cellAt(map, f, x, y);
      if (c === 1 || c === 3 || (c === 4 && Math.hypot(Math.floor(x) + 0.5 - x0, Math.floor(y) + 0.5 - y0) > COVER.over)) return false;
    }
    return true;
  }

  // Attaccato a un riparo?
  const inCover = (map, a) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cellAt(map, a.f, a.x + dx * COVER.near * 0.75, a.y + dy * COVER.near * 0.75) === 4);

  const blockedAt = (map, f, x, y) =>
    cellAt(map, f, x - RADIUS, y - RADIUS) || cellAt(map, f, x + RADIUS, y - RADIUS) ||
    cellAt(map, f, x - RADIUS, y + RADIUS) || cellAt(map, f, x + RADIUS, y + RADIUS);

  // Ci si cammina in linea retta? (le scale non si attraversano per sbaglio)
  function canWalk(map, f, x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      if (blockedAt(map, f, x, y) || (i < n && stairAt(map, f, x, y))) return false;
    }
    return true;
  }

  // Strada più corta casella per casella, scale comprese. Restituisce i centri delle caselle
  function findPath(map, f0, x0, y0, f1, x1, y1) {
    const size = map.w * map.h;
    if (!map._prev) {
      map._prev = new Int32Array(size * map.order.length);
      map._queue = new Int32Array(size * map.order.length);
    }
    const key = (f, x, y) => map.order.indexOf(f) * size + Math.floor(y) * map.w + Math.floor(x);
    const prev = map._prev.fill(-2);
    const queue = map._queue;
    const start = key(f0, x0, y0);
    const goal = key(f1, x1, y1);
    let head = 0;
    let tail = 0;
    prev[start] = -1;
    queue[tail++] = start;
    while (head < tail) {
      const k = queue[head++];
      if (k === goal) break;
      const fi = Math.floor(k / size);
      const f = map.order[fi];
      const cell = k % size;
      const x = cell % map.w;
      const y = (cell - x) / map.w;
      const stair = map.stairs[`${f},${x},${y}`];
      const from = prev[k];
      // Su una scala si cambia piano; ci si scende sopra solo arrivando dall'altro piano
      if (stair && (from === -1 || Math.floor(from / size) === fi)) {
        const t = key(...stair.to);
        if (prev[t] === -2) {
          prev[t] = k;
          queue[tail++] = t;
        }
        if (from !== -1) continue;
      }
      const cells = map.floors[f].cells;
      for (let d = 0; d < 4; d++) {
        const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0);
        const ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || cells[ny * map.w + nx]) continue;
        const nk = fi * size + ny * map.w + nx;
        if (prev[nk] !== -2) continue;
        prev[nk] = k;
        queue[tail++] = nk;
      }
    }
    if (prev[goal] === -2) return null;
    const path = [];
    for (let k = goal; k !== -1; k = prev[k]) {
      const cell = k % size;
      path.push({ f: map.order[Math.floor(k / size)], x: (cell % map.w) + 0.5, y: Math.floor(cell / map.w) + 0.5 });
    }
    return path.reverse();
  }

  // Casella libera vicina (per fermarsi accanto a una postazione)
  function freeBeside(map, f, x, y) {
    const spots = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ f, x: x + dx, y: y + dy }));
    return spots.filter((s) => !cellAt(map, f, s.x, s.y));
  }

  // ----------------------------------------
  // 3. PARTITA NUOVA
  // ----------------------------------------
  let serial = 0;

  function makeActor(over) {
    return {
      id: `a${serial++}`, who: null, cpu: true, team: "vivo", x: 0, y: 0, f: 0, aim: Math.PI / 2,
      hp: HP, maxHp: HP, speed: SPEED, weapon: 0, ammo: WEAPONS.map((w) => w.ammo), cool: 0,
      dashT: 0, dashWait: 0, dashX: 0, dashY: 0, dead: false, back: 0, safe: 0, swing: 0,
      money: 0, bank: 0, earned: 0, kills: 0, points: 0, holy: 0, holyWait: 0, stun: 0, charge: 0, power: 0, hitT: 0, pray: false, souls: 0, deaths: 0, converts: 0, onStair: false, moving: false, walk: 0,
      hurt: 0, take: null, flash: 0, brain: { think: Math.random() * 0.3, seen: 0, turn: Math.random() * TAU, side: 1 },
      ...over
    };
  }

  // players: [{ who: "nick", cpu: false }, ...]
  function createMatch({ mode, players, level = 1 }) {
    const map = M.build(mode === "cristiano" ? M.chiesa : M.palazzo);
    const match = {
      mode, map, level: LEVELS[level], t: 0, end: TIME, left: TIME, over: false, winner: null, reason: "",
      actors: [], bullets: [], packs: [], cakes: [], events: [], cakeQueue: [], spawnT: 0, bells: false, open: mode !== "cristiano", last: false,
      holy: [], vials: [], zones: [], lanes: [], crosses: [], bell: null, goldAt: 0, fuses: [], raid: false, boss: null, crown: null
    };
    if (mode === "cristiano") {
      players.forEach((p, i) => {
        const [f, x, y] = map.def.spawn.players[i];
        match.actors.push(makeActor({ ...p, f, x: x + 0.5, y: y + 0.5, aim: -Math.PI / 2, holy: HOLY.start }));
      });
      const tower = map.floors[0].props.find(([kind]) => kind === "campana");
      if (tower) match.bell = { f: 0, x: tower[1] + 0.5, y: tower[2] + 0.5, hits: 0, gap: 0, last: -99, wait: 0, swing: 0 };
      if (Math.random() < GOLDEN.odds) match.goldAt = GOLDEN.from + Math.random() * (GOLDEN.to - GOLDEN.from);
      const part = Math.min(1, match.level.horde);
      const S = map.def.spawn;
      const hidden = S.hidden.slice().sort(() => Math.random() - 0.5).slice(0, Math.round(S.hidden.length * part * 0.85));
      hidden.forEach((s) => addFoe(match, s, { hide: true }));
      S.patrol.slice(0, Math.ceil(S.patrol.length * part)).forEach((route) => addFoe(match, route[0], { route, leg: 0 }));
    } else {
      players.forEach((p) => {
        const a = makeActor({ ...p, dead: true });
        match.actors.push(a);
        respawn(match, a);
        a.safe = 1.5;
      });
    }
    map.order.forEach((f) => { for (let i = 0; i < map.def.tiramisuCount[f]; i++) placeCake(match, f); });
    if (map.def.holy) map.order.forEach((f) => { for (let i = 0; i < map.def.holyCount[f]; i++) placeCake(match, f, "holy"); });
    return match;
  }

  function addFoe(match, [f, x, y], brain = {}) {
    const kind = f === LAB ? FOE.lab : FOE.church;
    const a = makeActor({ team: "cristiano", f, x: x + 0.5, y: y + 0.5, hp: kind.hp, maxHp: kind.hp, speed: kind.speed });
    Object.assign(a.brain, brain);
    match.actors.push(a);
    return a;
  }

  // what: "cakes" (Tiramisù) o "holy" (Acqua santa)
  function placeCake(match, floor, what = "cakes") {
    const used = match[what].map((c) => c.key);
    const free = match.map.def[what === "holy" ? "holy" : "tiramisu"].filter((p) => p[0] === floor && !used.includes(p.join()));
    if (free.length === 0) return;
    const [f, x, y] = free[Math.floor(Math.random() * free.length)];
    match[what].push({ key: [f, x, y].join(), f, x: x + 0.5, y: y + 0.5 });
  }

  // ----------------------------------------
  // 4. CHI È NEMICO DI CHI
  // ----------------------------------------
  function isEnemy(match, a, b) {
    return !a.dead && canHurt(match, a, a.team, a.f, b);
  }

  // Vale anche per un colpo già partito, quando chi l'ha sparato è caduto o ha cambiato squadra
  function canHurt(match, by, team, f, b) {
    if (by === b || b.dead) return false;
    if (match.mode === "tutti") return true;
    if (team !== b.team) return true;
    // In chiesa i sopravvissuti si aiutano, in laboratorio è tutti contro tutti
    return team === "vivo" && f === LAB && b.f === LAB;
  }

  // Ancora in gara: chi è a terra per colpa di un amico tra poco torna, chi è preso dalla croce no
  const inRace = (a) => a.team === "vivo" && !a.turning;

  function visible(match, a, b, range) {
    return a.f === b.f && dist(a, b) <= range && canSee(match.map, a.f, a.x, a.y, b.x, b.y);
  }

  function nearestEnemy(match, a, range, filter) {
    let best = null;
    let bestD = range;
    match.actors.forEach((b) => {
      if (!isEnemy(match, a, b) || b.f !== a.f || (filter && !filter(b))) return;
      const d = dist(a, b);
      if (d < bestD && canSee(match.map, a.f, a.x, a.y, b.x, b.y)) {
        best = b;
        bestD = d;
      }
    });
    return best;
  }

  // Mira da sola per chi gioca coi tasti: quasi giusta, non perfetta
  function autoAim(match, a) {
    const range = a.team === "cristiano" ? 3 : WEAPONS[a.weapon].range + 1.5;
    // prima chi si può colpire davvero, poi chi sta dietro un riparo
    const t = (match.mode === "tutti" && nearestEnemy(match, a, range, (b) => clearShot(match.map, a.f, a.x, a.y, b.x, b.y))) || nearestEnemy(match, a, range);
    if (!t) return null;
    return Math.atan2(t.y - a.y, t.x - a.x) + Math.sin(match.t * 5.3) * 0.05;
  }

  // ----------------------------------------
  // 5. COLPI, MORTI E RITORNI
  // ----------------------------------------
  const emit = (match, type, a, more) => match.events.push({ type, f: a.f, x: a.x, y: a.y, id: a.id, ...more });

  function hurt(match, a, dmg, by, how) {
    if (a.dead || a.safe > 0) return;
    a.hp -= dmg;
    a.hurt = 0.18;
    // Un colpo di striscio tra amici non fa sempre scoppiare la guerra
    if (by.team !== a.team || match.mode === "tutti" || Math.random() < 0.25) {
      a.brain.angry = by;
      a.brain.angryT = 2.5;
    }
    a.brain.hide = false;
    emit(match, "hit", a, { by: by.id, dmg });
    if (a.hp <= 0) kill(match, a, by, how);
  }

  function kill(match, a, by, how) {
    a.dead = true;
    a.hp = 0;
    a.take = null;
    a.swing = 0;
    a.deaths++;
    a.stun = 0;
    a.pray = false;
    a.charge = 0;
    a.power = 0;
    if (by !== a) by.kills++;
    if (by !== a) by.points += match.crown === a.id ? BOUNTY : 1;
    if (match.mode === "cristiano" && by.team === "vivo" && a.team === "cristiano") {
      const n = a.boss ? POINTS.boss : a.gold ? POINTS.gold : a.who ? POINTS.turned : POINTS.foe;
      by.souls += n;
      emit(match, "soul", a, { by: by.id, n });
    }
    if (by.team === "vivo") {
      WEAPONS.forEach((w, i) => { by.ammo[i] = Math.min(w.max, by.ammo[i] + w.onKill); });
    }
    emit(match, "die", a, { by: by.id, how, team: a.team, bounty: match.crown === a.id });
    if (match.mode === "tutti") {
      a.back = BACK.tutti;
      crownLeader(match);
      return;
    }
    if (a.boss || a.gold) {
      // Il bottino si sparge attorno
      const loot = a.boss ? BOSS.loot : GOLDEN.loot;
      loot.forEach((money, i) => {
        const ang = (i * TAU) / loot.length;
        const x = a.x + Math.cos(ang) * 0.9;
        const y = a.y + Math.sin(ang) * 0.9;
        const ok = canWalk(match.map, a.f, a.x, a.y, x, y);
        match.packs.push({ f: a.f, x: ok ? x : a.x, y: ok ? y : a.y, money });
      });
      a.gone = true;
      if (a.boss) match.zones = match.lanes = match.crosses = [];
      emit(match, a.boss ? "bossdown" : "golddown", a, { by: by.id });
      return;
    }
    if (a.team === "vivo") {
      // La croce converte; se è stato un amico si perde il bottino e si riparte dalla chiesa
      if (a.money > 0) match.packs.push({ f: a.f, x: a.x, y: a.y, money: a.money });
      a.money = 0;
      // Finché il laboratorio è chiuso nessuno si converte: ci si rialza in chiesa
      a.turning = how === "croce" && match.open;
      a.back = a.turning ? BACK.convert : how === "croce" ? BACK.early : BACK.friend;
      if (a.turning) by.converts++;
    } else if (a.who) a.back = a.cpu ? BACK.crossCpu : BACK.cross;
    else a.gone = true;
  }

  // Tutti contro Tutti: la corona sta a chi ha più punti; a pari merito non cambia testa
  function crownLeader(match) {
    const best = match.actors.reduce((p, q) => (q.points > p.points ? q : p));
    const now = match.actors.find((a) => a.id === match.crown);
    if (best.points < 2 || (now && now.points >= best.points)) return;
    match.crown = best.id;
    emit(match, "crown", best);
  }

  function farthestSpot(match, a, spots, floors) {
    const score = ([f, x, y]) => {
      let near = 99;
      let crowd = 0;
      match.actors.forEach((b) => {
        if (b === a || b.dead || b.f !== f) return;
        crowd++;
        near = Math.min(near, Math.hypot(b.x - x - 0.5, b.y - y - 0.5));
      });
      return Math.min(near, 9) - (floors ? crowd * 1.5 : 0) + Math.random();
    };
    return spots.map((s) => [score(s), s]).sort((p, q) => q[0] - p[0])[0][1];
  }

  function respawn(match, a) {
    const S = match.map.def.spawn;
    let spot;
    if (match.mode === "tutti") {
      spot = farthestSpot(match, a, S.players, true);
      a.ammo = WEAPONS.map((w) => w.ammo);
      a.weapon = 0;
      a.safe = 1.5;
    } else if (inRace(a)) {
      // Steso da un amico: di nuovo in chiesa, lontano dai cappucci
      spot = farthestSpot(match, a, S.players);
      a.ammo = a.ammo.map((n, i) => Math.max(n, WEAPONS[i].ammo));
      a.weapon = 0;
      a.safe = 2.5;
    } else {
      // Torna da Cristiano: dove c'è ancora qualcuno da prendere
      const alive = match.actors.filter((b) => b.team === "vivo" && !b.dead);
      const inLab = alive.filter((b) => b.f === LAB).length;
      spot = farthestSpot(match, a, inLab >= alive.length / 2 ? S.grates : S.church);
      if (a.turning) {
        a.turning = false;
        a.team = "cristiano";
        a.speed = a.cpu ? FOE.turned.cpu : FOE.turned.speed;
        a.maxHp = FOE.turned.hp;
        emit(match, "convert", a);
      }
      a.safe = 1;
    }
    a.f = spot[0];
    a.x = spot[1] + 0.5;
    a.y = spot[2] + 0.5;
    a.hp = a.maxHp;
    a.dead = false;
    a.onStair = Boolean(stairAt(match.map, a.f, a.x, a.y));
    a.cool = 0.4;
    a.dashT = 0;
    a.brain.path = null;
    a.brain.goal = null;
    emit(match, "respawn", a);
  }

  // ----------------------------------------
  // 6. MOVIMENTO E AZIONI
  // ----------------------------------------
  function slide(map, a, dx, dy) {
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.2) || 1;
    for (let i = 0; i < steps; i++) {
      if (!blockedAt(map, a.f, a.x + dx / steps, a.y)) a.x += dx / steps;
      if (!blockedAt(map, a.f, a.x, a.y + dy / steps)) a.y += dy / steps;
    }
  }

  // Sullo spigolo di una porta si scivola dentro invece di restare incastrati
  function nudge(map, a, mx, my, amount) {
    if (Math.abs(mx) > Math.abs(my) * 3 && blockedAt(map, a.f, a.x + Math.sign(mx) * 0.1, a.y)) {
      const c = Math.floor(a.y) + 0.5;
      if (!cellAt(map, a.f, a.x + Math.sign(mx) * 0.6, c)) slide(map, a, 0, clamp(c - a.y, -amount, amount));
    } else if (Math.abs(my) > Math.abs(mx) * 3 && blockedAt(map, a.f, a.x, a.y + Math.sign(my) * 0.1)) {
      const c = Math.floor(a.x) + 0.5;
      if (!cellAt(map, a.f, c, a.y + Math.sign(my) * 0.6)) slide(map, a, clamp(c - a.x, -amount, amount), 0);
    }
  }

  function shoot(match, a) {
    const w = WEAPONS[a.weapon];
    if (a.ammo[a.weapon] <= 0) {
      a.weapon = 0;
      a.cool = 0.15;
      emit(match, "empty", a);
      return;
    }
    a.ammo[a.weapon]--;
    a.cool = w.wait;
    a.safe = 0;
    a.flash = 0.06;
    const rad = (w.spread * Math.PI) / 180;
    for (let i = 0; i < w.pellets; i++) {
      const off = w.pellets > 1 ? ((i / (w.pellets - 1)) * 2 - 1) * rad + (Math.random() - 0.5) * 0.06 : (Math.random() * 2 - 1) * rad;
      const ang = a.aim + off;
      match.bullets.push({
        by: a, f: a.f, ox: a.x, oy: a.y, x: a.x + Math.cos(ang) * 0.35, y: a.y + Math.sin(ang) * 0.35,
        vx: Math.cos(ang) * BULLET_SPEED, vy: Math.sin(ang) * BULLET_SPEED, left: w.range * (0.94 + Math.random() * 0.12), dmg: w.dmg, w: a.weapon
      });
    }
    emit(match, "shot", a, { w: a.weapon });
  }

  // La croce si alza (windup) e poi scende: chi si è spostato in tempo si salva
  function strike(match, a) {
    emit(match, "swing", a, { power: a.power });
    a.hitT = 0.22;
    const reach = a.boss ? BOSS.reach : (a.who && !a.cpu ? FOE.turned.reach : CROSS.reach) + CHARGE.reach * a.power;
    const dmg = CROSS.dmg + (a.boss ? 0 : Math.round(CHARGE.dmg * a.power));
    a.power = 0;
    match.actors.forEach((b) => {
      if (!isEnemy(match, a, b) || b.f !== a.f || dist(a, b) > reach) return;
      if (dist(a, b) > 0.5 && Math.abs(wrap(Math.atan2(b.y - a.y, b.x - a.x) - a.aim)) > 1.1) return;
      if (b.dashT > 0 || !canSee(match.map, a.f, a.x, a.y, b.x, b.y)) return;
      hurt(match, b, dmg, a, "croce");
    });
  }

  // Acqua santa: vola fin dove si mira (o sul Cristiano più vicino) e blocca chi sta attorno
  function throwHoly(match, a, ctl) {
    let far = clamp(ctl.far || 4, 1.2, HOLY.range);
    let ang = ctl.holyAuto ? null : ctl.aim; // dal pulsante sullo schermo mira da sola
    if (ang === null || ang === undefined) {
      const foe = nearestEnemy(match, a, HOLY.range + 1, (b) => b.team === "cristiano" && b.stun <= 0);
      ang = foe ? Math.atan2(foe.y - a.y, foe.x - a.x) : a.aim;
      if (foe) far = Math.min(HOLY.range, dist(a, foe));
    }
    let d = 0;
    while (d < far) {
      const c = cellAt(match.map, a.f, a.x + Math.cos(ang) * (d + 0.2), a.y + Math.sin(ang) * (d + 0.2));
      if (c === 1 || c === 3) break;
      d += 0.1;
    }
    a.holy--;
    a.holyWait = HOLY.wait;
    a.aim = ang;
    a.safe = 0;
    match.vials.push({ f: a.f, x0: a.x, y0: a.y, x1: a.x + Math.cos(ang) * d, y1: a.y + Math.sin(ang) * d, t: 0, time: Math.max(0.15, d / HOLY.speed), by: a.id });
    emit(match, "throw", a);
  }

  function moveVials(match, dt) {
    match.vials = match.vials.filter((v) => {
      v.t += dt;
      if (v.t < v.time) return true;
      let n = 0;
      match.actors.forEach((b) => {
        if (b.team !== "cristiano" || b.dead || b.f !== v.f || Math.hypot(b.x - v.x1, b.y - v.y1) > HOLY.r + (b.boss ? 0.6 : 0)) return;
        if (!canSee(match.map, v.f, v.x1, v.y1, b.x, b.y)) return;
        b.stun = b.boss ? HOLY.boss : HOLY.stun;
        b.pray = false;
        if (b.boss) {
          // bagnato in tempo, il lancio salta
          b.brain.castT = 0;
          match.lanes = [];
        }
        b.swing = 0;
        b.charge = 0;
        b.power = 0;
        b.dashT = 0;
        b.moving = false;
        n++;
      });
      match.events.push({ type: "splash", f: v.f, x: v.x1, y: v.y1, id: v.by, n });
      return false;
    });
  }

  // Anatema del Vescovo: il cerchio si vede prima, poi colpisce chi è rimasto dentro
  function moveZones(match, dt) {
    match.zones = match.zones.filter((z) => {
      z.t -= dt;
      if (z.t > 0) return true;
      match.events.push({ type: "slam", f: z.f, x: z.x, y: z.y });
      match.actors.forEach((b) => {
        if (b.team === "vivo" && !b.dead && b.f === z.f && b.dashT <= 0 && Math.hypot(b.x - z.x, b.y - z.y) < z.r) hurt(match, b, z.dmg || CROSS.dmg, z.by, "croce");
      });
      return false;
    });
    // Corsie rosse: quando si riempiono parte la croce
    match.lanes = match.lanes.filter((l) => {
      l.t -= dt;
      if (l.t > 0) return true;
      match.crosses.push({ f: l.f, x: l.x, y: l.y, ang: l.ang, left: l.len, by: l.by, hit: l.hit });
      match.events.push({ type: "hurl", f: l.f, x: l.x, y: l.y });
      return false;
    });
    match.crosses = match.crosses.filter((q) => {
      const d = Math.min(q.left, BOSS.hurl.speed * dt);
      q.x += Math.cos(q.ang) * d;
      q.y += Math.sin(q.ang) * d;
      q.left -= d;
      match.actors.forEach((b) => {
        if (b.team !== "vivo" || b.dead || b.f !== q.f || b.dashT > 0 || q.hit.includes(b) || Math.hypot(b.x - q.x, b.y - q.y) > BOSS.hurl.r + 0.15) return;
        q.hit.push(b); // lo stesso lancio non colpisce due volte
        hurt(match, b, BOSS.hurl.dmg, q.by, "croce");
      });
      if (q.left > 0.001) return true;
      match.events.push({ type: "spark", f: q.f, x: q.x, y: q.y });
      return false;
    });
  }

  // ctl: { mx, my, aim (radianti o null), fire, dash, weapon (0-2 o null), holy, far (caselle) }
  function act(match, a, ctl, dt) {
    const map = match.map;
    a.cool = Math.max(0, a.cool - dt);
    a.dashWait = Math.max(0, a.dashWait - dt);
    a.safe = Math.max(0, a.safe - dt);
    a.hurt = Math.max(0, a.hurt - dt);
    a.flash = Math.max(0, a.flash - dt);
    const armed = a.team === "vivo";
    a.holyWait = Math.max(0, a.holyWait - dt);
    a.hitT = Math.max(0, a.hitT - dt);
    if (armed && ctl.holy && a.holyWait <= 0) {
      if (a.holy > 0) throwHoly(match, a, ctl);
      else emit(match, "empty", a);
    }
    if (armed && ctl.weapon !== null && ctl.weapon !== undefined && ctl.weapon !== a.weapon) {
      if (a.ammo[ctl.weapon] > 0) {
        a.weapon = ctl.weapon;
        a.cool = Math.max(a.cool, 0.18);
        emit(match, "swap", a);
      } else emit(match, "empty", a);
    }

    let len = Math.hypot(ctl.mx, ctl.my);
    const mx = len > 1 ? ctl.mx / len : ctl.mx;
    const my = len > 1 ? ctl.my / len : ctl.my;
    len = Math.min(1, len);
    if (ctl.dash && a.dashWait <= 0 && a.dashT <= 0) {
      const ang = len > 0.1 ? Math.atan2(my, mx) : a.aim;
      a.dashX = Math.cos(ang);
      a.dashY = Math.sin(ang);
      a.dashT = DASH.time;
      a.dashWait = DASH.wait;
      emit(match, "dash", a);
    }
    if (ctl.aim !== null && ctl.aim !== undefined) a.aim = ctl.aim;
    else if (len > 0.1 && !ctl.fire && a.swing <= 0 && !a.charge) a.aim = Math.atan2(my, mx);

    const x0 = a.x;
    const y0 = a.y;
    if (a.dashT > 0) {
      const d = Math.min(dt, a.dashT);
      a.dashT = Math.max(0, a.dashT - dt);
      if (len > 0.1) {
        // dura abbastanza da poterlo curvare
        const from = Math.atan2(a.dashY, a.dashX);
        const ang = from + clamp(wrap(Math.atan2(my, mx) - from), -5 * dt, 5 * dt);
        a.dashX = Math.cos(ang);
        a.dashY = Math.sin(ang);
      }
      slide(map, a, a.dashX * DASH.speed * d, a.dashY * DASH.speed * d);
    } else if (a.swing > 0 && a.power > 0) {
      // il colpo caricato parte con un balzo
      slide(map, a, Math.cos(a.aim) * CHARGE.lunge * a.power * dt, Math.sin(a.aim) * CHARGE.lunge * a.power * dt);
    } else if (len > 0.05) {
      const speed = a.speed * (a.swing > 0 ? 0.45 : a.charge > CHARGE.tap ? CHARGE.slow : 1);
      slide(map, a, mx * speed * dt, my * speed * dt);
      nudge(map, a, mx, my, speed * dt);
    }
    const gone = Math.hypot(a.x - x0, a.y - y0);
    a.moving = gone > 0.004;
    if (a.moving) a.walk += gone;

    // Scale: si usano entrandoci, e per tornare indietro bisogna prima scendere
    const stair = stairAt(map, a.f, a.x, a.y);
    if (!stair) a.onStair = false;
    else if (!a.onStair && !a.boss && !a.gold && match.open && Math.hypot(a.x - Math.floor(a.x) - 0.5, a.y - Math.floor(a.y) - 0.5) < 0.4) {
      emit(match, "stairs", a);
      a.f = stair.to[0];
      a.x = stair.to[1] + 0.5;
      a.y = stair.to[2] + 0.5;
      a.onStair = true;
      a.dashT = 0;
      a.brain.path = null;
      a.safe = Math.max(a.safe, 0.6);
      emit(match, "arrive", a);
    }

    if (armed) {
      if (ctl.fire && a.cool <= 0) shoot(match, a);
      collect(match, a, dt);
    } else if (a.swing > 0) {
      a.swing -= dt;
      if (a.swing <= 0) {
        a.swing = 0;
        strike(match, a);
      }
    } else if (a.who && !a.cpu) {
      // Tenuto premuto carica, rilasciato colpisce
      if (ctl.fire && a.cool <= 0) {
        if (!a.charge) emit(match, "raise", a);
        a.charge += dt;
        a.autoAim = Boolean(ctl.auto);
      } else if (a.charge > 0) {
        if (a.autoAim) {
          const ang = autoAim(match, a);
          if (ang !== null) a.aim = ang;
        }
        a.power = clamp((a.charge - CHARGE.tap) / (CHARGE.full - CHARGE.tap), 0, 1);
        a.swing = Math.max(0.05, CHARGE.windup - a.charge);
        if (a.power > 0) a.swing = 0.12;
        a.cool = CHARGE.wait;
        a.charge = 0;
      }
    } else if (ctl.fire && a.cool <= 0) {
      a.swing = a.boss ? BOSS.windup : CROSS.windup;
      a.cool = a.boss ? BOSS.wait : CROSS.wait;
      emit(match, "raise", a);
    }
    pickUp(match, a);
  }

  // Raccolta: fermi accanto a una postazione. Si può sparare, ma non muoversi
  function collect(match, a, dt) {
    if (match.mode !== "cristiano") return;
    const by = (s) => s.f === a.f && Math.hypot(s.x - a.x, s.y - a.y) < 1.2;
    const close = match.map.stations.filter(by).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
    const st = (a.take && close.includes(a.take.st) ? a.take.st : close[0]) || (a.money > 0 && match.map.booths.find(by));
    if (!st || a.moving) {
      a.take = null;
      return;
    }
    if (!a.take || a.take.st !== st) a.take = { st, t: 0 };
    a.take.t += dt;
    const L = LOOT[st.type];
    if (a.take.t >= L.time) {
      a.take.t = 0;
      if (st.type === "confessione") {
        const kept = Math.round(a.money * (1 - TITHE));
        emit(match, "bank", a, { money: kept, tithe: a.money - kept });
        a.bank += kept;
        a.money = 0;
        a.take = null;
        return;
      }
      a.money += L.money;
      a.earned += L.money;
      emit(match, "money", a, { money: L.money, kind: st.type });
      // Il rumore attira chi è vicino
      match.actors.forEach((b) => {
        if (b.team === "cristiano" && b.cpu && !b.dead && b.f === a.f && dist(a, b) < 9) {
          b.brain.hide = false;
          b.brain.prey = a;
          b.brain.preyT = 5;
        }
      });
    }
  }

  function pickUp(match, a) {
    if (a.team !== "vivo") return;
    match.packs = match.packs.filter((p) => {
      if (p.f !== a.f || dist(p, a) > 0.7) return true;
      a.money += p.money;
      a.earned += p.money;
      emit(match, "pack", a, { money: p.money });
      return false;
    });
    if (a.holy < HOLY.max) {
      match.holy = match.holy.filter((h) => {
        if (a.holy >= HOLY.max || h.f !== a.f || dist(h, a) > 0.7) return true;
        a.holy++;
        match.cakeQueue.push({ t: HOLY.back, f: h.f, what: "holy" });
        emit(match, "holy", a);
        return false;
      });
    }
    const full = a.hp >= a.maxHp && WEAPONS.every((w, i) => a.ammo[i] >= w.max);
    if (full) return;
    match.cakes = match.cakes.filter((c) => {
      if (c.f !== a.f || dist(c, a) > 0.7) return true;
      a.hp = Math.min(a.maxHp, a.hp + CAKE.hp);
      WEAPONS.forEach((w, i) => { a.ammo[i] = Math.min(w.max, a.ammo[i] + w.onCake); });
      match.cakeQueue.push({ t: CAKE.back, f: c.f });
      emit(match, "cake", a);
      return false;
    });
  }

  // Un colpo sulla campana: si contano i rintocchi, non i pallini
  function ringBell(match, by) {
    const q = match.bell;
    if (q.gap > 0) return;
    q.gap = BELL.gap;
    q.swing = 1;
    if (match.t - q.last > BELL.forget) q.hits = 0;
    q.last = match.t;
    if (q.wait <= 0) q.hits++;
    const pray = q.hits >= BELL.hits;
    match.events.push({ type: "dong", f: q.f, x: q.x, y: q.y, by: by.id, n: q.hits });
    if (!pray) return;
    q.hits = 0;
    q.wait = BELL.wait;
    match.actors.forEach((b) => {
      if (b.team !== "cristiano" || b.dead || b.boss) return;
      b.stun = Math.max(b.stun, BELL.pray);
      b.pray = true;
      b.swing = b.charge = b.power = b.dashT = 0;
      b.moving = false;
    });
    match.events.push({ type: "pray", f: q.f, x: q.x, y: q.y, by: by.id });
  }

  const setCell = (map, q, v) => { map.floors[q.f].cells[q.cy * map.w + q.cx] = v; };

  function hitCover(match, b) {
    const cx = Math.floor(b.x);
    const cy = Math.floor(b.y);
    const q = match.map.covers.find((k) => k.f === b.f && k.cx === cx && k.cy === cy && k.down <= 0);
    match.events.push({ type: "thud", f: b.f, x: b.x, y: b.y, kind: q ? q.kind : "ferro" });
    if (q) wearCover(match, q, b.dmg, b.by);
  }

  function wearCover(match, q, dmg, by) {
    if (q.down > 0 || q.lit) return;
    q.hp -= dmg;
    q.shake = 0.15;
    if (q.hp > 0) return;
    if (q.kind === "fusto") {
      q.lit = true;
      match.fuses.push({ f: q.f, x: q.x, y: q.y, t: BLAST.fuse, time: BLAST.fuse, r: BLAST.r, by, q });
      match.events.push({ type: "fuse", f: q.f, x: q.x, y: q.y });
      return;
    }
    dropCover(match, q);
  }

  function dropCover(match, q) {
    q.down = COVER.back;
    q.lit = false;
    setCell(match.map, q, 0);
    match.events.push({ type: "crack", f: q.f, x: q.x, y: q.y, kind: q.kind });
  }

  function moveCovers(match, dt) {
    const done = [];
    match.fuses = match.fuses.filter((z) => {
      z.t -= dt;
      if (z.t <= 0) done.push(z);
      return z.t > 0;
    });
    done.forEach((z) => {
      dropCover(match, z.q);
      match.events.push({ type: "blast", f: z.f, x: z.x, y: z.y });
      match.actors.forEach((a) => {
        // lo scoppio passa sopra i ripari, non attraverso i muri
        if (a.dead || a.f !== z.f || Math.hypot(a.x - z.x, a.y - z.y) > z.r || !canSee(match.map, z.f, z.x, z.y, a.x, a.y)) return;
        hurt(match, a, BLAST.dmg, z.by, "botto");
      });
      match.map.covers.forEach((q) => {
        if (q !== z.q && q.f === z.f && Math.hypot(q.x - z.x, q.y - z.y) < z.r) wearCover(match, q, BLAST.cover, z.by);
      });
    });
    match.map.covers.forEach((q) => {
      q.shake = Math.max(0, q.shake - dt);
      if (q.down <= 0) return;
      q.down -= dt;
      if (q.down > 0) return;
      if (match.actors.some((a) => !a.dead && a.f === q.f && Math.hypot(a.x - q.x, a.y - q.y) < 1.1)) {
        q.down = 0.5; // c'è qualcuno sopra: più tardi
        return;
      }
      q.hp = q.max;
      setCell(match.map, q, 4);
    });
  }

  function moveBullets(match, dt) {
    const keep = [];
    match.bullets.forEach((b) => {
      let alive = true;
      const steps = Math.ceil((BULLET_SPEED * dt) / 0.22);
      for (let i = 0; i < steps && alive; i++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        b.left -= (BULLET_SPEED * dt) / steps;
        const c = cellAt(match.map, b.f, b.x, b.y);
        if (c === 1 || c === 3) {
          match.events.push({ type: "spark", f: b.f, x: b.x, y: b.y });
          const q = match.bell;
          if (q && b.f === q.f && Math.floor(b.x) === Math.floor(q.x) && Math.floor(b.y) === Math.floor(q.y)) ringBell(match, b.by);
          alive = false;
          break;
        }
        if (c === 4 && Math.hypot(Math.floor(b.x) + 0.5 - b.ox, Math.floor(b.y) + 0.5 - b.oy) > COVER.over) {
          hitCover(match, b);
          alive = false;
          break;
        }
        const hit = match.actors.find((a) => a.f === b.f && canHurt(match, b.by, "vivo", b.f, a) && Math.hypot(a.x - b.x, a.y - b.y) < (a.boss ? BOSS.body : BODY));
        if (hit) {
          hurt(match, hit, b.dmg, b.by, WEAPONS[b.w].id);
          alive = false;
        } else if (b.left <= 0) alive = false;
      }
      if (alive) keep.push(b);
    });
    match.bullets = keep;
  }

  // ----------------------------------------
  // 7. IL COMPUTER
  // ----------------------------------------
  const IDLE = { mx: 0, my: 0, aim: null, fire: false, dash: false, weapon: null, holy: false, far: 0 };

  // Cammina verso un punto, anche su un altro piano
  function walkTo(match, a, goal, dt) {
    const b = a.brain;
    const map = match.map;
    const key = `${goal.f},${Math.floor(goal.x)},${Math.floor(goal.y)}`;
    b.pathT = (b.pathT || 0) - dt;
    if (!b.path || (b.pathKey !== key && b.pathT <= 0)) {
      b.path = findPath(map, a.f, a.x, a.y, goal.f, goal.x, goal.y);
      b.pathKey = key;
      b.pathT = 0.35 + Math.random() * 0.2;
      b.step = 1;
    }
    const path = b.path;
    if (!path) return { mx: 0, my: 0 };
    while (b.step < path.length - 1 && path[b.step].f === a.f && Math.hypot(path[b.step].x - a.x, path[b.step].y - a.y) < 0.3) b.step++;
    let i = Math.min(b.step, path.length - 1);
    // Taglia gli angoli quando si vede già più avanti
    for (let k = Math.min(path.length - 1, i + 6); k > i; k--) {
      if (path[k].f === a.f && path.slice(i, k).every((p) => p.f === a.f) && canWalk(map, a.f, a.x, a.y, path[k].x, path[k].y)) {
        i = k;
        b.step = k;
        break;
      }
    }
    const p = path[i];
    if (!p || p.f !== a.f) {
      b.path = null;
      // Appena salito e deve tornare indietro: prima si scende dalla scala, poi ci si rientra
      const off = p && a.onStair && freeBeside(map, a.f, Math.floor(a.x) + 0.5, Math.floor(a.y) + 0.5)[0];
      if (off) {
        const k = dist(off, a) || 1;
        return { mx: (off.x - a.x) / k, my: (off.y - a.y) / k };
      }
      return { mx: 0, my: 0 };
    }
    // Incastrato? Si rifà la strada
    b.stuck = a.moving ? 0 : (b.stuck || 0) + dt;
    if (b.stuck > 0.5) {
      b.stuck = 0;
      b.path = null;
    }
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    return d < 0.08 ? { mx: 0, my: 0 } : { mx: (p.x - a.x) / d, my: (p.y - a.y) / d };
  }

  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

  // Da che parte scappare: la direzione libera che lascia più lontane tutte le croci
  function escape(match, a, team = "cristiano") {
    const foes = match.actors.filter((o) => o.team === team && !o.gold && !o.dead && o.f === a.f && dist(o, a) < 6);
    let best = { mx: 0, my: 0 };
    let bestS = -1e9;
    for (let i = 0; i < 12; i++) {
      const mx = Math.cos((i * TAU) / 12);
      const my = Math.sin((i * TAU) / 12);
      const far = canWalk(match.map, a.f, a.x, a.y, a.x + mx * 1.6, a.y + my * 1.6) ? 1.6
        : canWalk(match.map, a.f, a.x, a.y, a.x + mx * 0.6, a.y + my * 0.6) ? 0.6 : 0;
      if (!far) continue;
      const p = { x: a.x + mx * far, y: a.y + my * far };
      const score = foes.reduce((s, o) => s - (o.stun > 0.6 ? 0.2 : 1) / Math.max(0.2, dist(p, o) - (o.boss ? 1.4 : 0.6)), 0) + far * 0.15
        - match.zones.reduce((s, z) => s + (z.f === a.f && Math.hypot(z.x - p.x, z.y - p.y) < z.r + 0.4 ? 2 : 0), 0);
      if (score > bestS) {
        bestS = score;
        best = { mx, my };
      }
    }
    return best;
  }

  function thinkSurvivor(match, a, dt) {
    const b = a.brain;
    const ctl = { ...IDLE };
    const map = match.map;
    b.think -= dt;
    b.angryT = Math.max(0, (b.angryT || 0) - dt);
    b.moodT = (b.moodT || 0) - dt;
    if (b.moodT <= 0) {
      b.moodT = 5 + Math.random() * 5;
      b.greedy = Math.random() < 0.16; // ogni tanto qualcuno prova a derubare gli altri
    }
    if (b.think <= 0) {
      b.think = 0.15 + Math.random() * 0.1;
      const wants = (o) => match.mode === "tutti" || o.team === "cristiano" || (b.angry === o && b.angryT > 0) || (b.greedy && o.money >= 40);
      const foe = nearestEnemy(match, a, 8, wants);
      if (foe !== b.foe) b.seen = 0;
      b.foe = foe;
      chooseGoal(match, a);
    }
    const foe = b.foe && !b.foe.dead && b.foe.f === a.f ? b.foe : null;
    const goal = b.goal;
    let move = goal ? walkTo(match, a, goal, dt) : { mx: 0, my: 0 };

    if (foe) {
      const L = foe.team === "cristiano" ? VS_FOE : match.level;
      const d = dist(a, foe);
      const ang = Math.atan2(foe.y - a.y, foe.x - a.x);
      b.seen += dt;
      b.turn += dt * 2.3;
      ctl.aim = ang + Math.sin(b.turn) * L.err + Math.sin(b.turn * 2.7) * L.err * 0.5;
      ctl.weapon = d < (map.def.cover ? 2.6 : 3.2) && a.ammo[2] > 0 ? 2 : d < 5 && a.ammo[1] > 0 ? 1 : 0;
      ctl.fire = b.seen > L.react && d < WEAPONS[ctl.weapon].range + 0.4 && Math.sin(b.turn * 1.9) < L.fire * 2 - 1 + 0.1;
      const danger = foe.team !== "cristiano" || foe.gold ? 0 : foe.boss ? 4.2 : foe.stun > 0.6 ? 1 : 3.4;
      if (d < danger) {
        // La croce fa male: indietro, sparando
        move = escape(match, a);
        ctl.dash = foe.swing > 0 && d < (foe.boss ? 2.6 : 1.9) && Math.random() < 0.25;
        if (a.holy > 0 && a.holyWait <= 0 && foe.stun <= 0 && Math.random() < dt * 3) {
          const crowd = match.actors.filter((o) => o.team === "cristiano" && !o.dead && o.f === a.f && dist(o, a) < 3.6).length;
          ctl.holy = crowd >= 3 || a.hp <= 50;
          ctl.far = d;
        }
      } else if (foe.team === "vivo" && a.hp > 30 && !(goal && goal.urgent)) {
        b.sideT = (b.sideT || 0) - dt;
        if (b.sideT <= 0) {
          b.sideT = 0.6 + Math.random();
          b.side = -b.side;
        }
        const push = d > 4.5 ? 0.7 : d < 2.5 ? -0.6 : 0;
        move = { mx: Math.cos(ang) * push - Math.sin(ang) * 0.8 * b.side, my: Math.sin(ang) * push + Math.cos(ang) * 0.8 * b.side };
      }
      if (map.def.cover) move = useCover(match, a, foe, ctl, move, dt);
    }
    // Fuori dal cerchio dell'anatema
    if (match.zones.some((z) => z.f === a.f && Math.hypot(z.x - a.x, z.y - a.y) < z.r + 0.2)) move = escape(match, a);
    // Via dai fusti accesi
    const fuse = match.fuses.find((z) => z.f === a.f && dist(z, a) < z.r + 0.3);
    if (fuse) {
      const d = dist(fuse, a) || 1;
      move = { mx: (a.x - fuse.x) / d, my: (a.y - fuse.y) / d };
      if (Math.random() < dt * 4) ctl.dash = true;
    }
    // Fuori dalla corsia della croce lanciata: di lato, dalla parte più vicina
    const lane = match.lanes.concat(match.crosses).find((l) => {
      const along = (a.x - l.x) * Math.cos(l.ang) + (a.y - l.y) * Math.sin(l.ang);
      return l.f === a.f && along > -0.5 && along < (l.len || l.left) + 0.5 && Math.abs((a.y - l.y) * Math.cos(l.ang) - (a.x - l.x) * Math.sin(l.ang)) < BOSS.hurl.r + 0.4;
    });
    if (lane) {
      const s = (a.y - lane.y) * Math.cos(lane.ang) - (a.x - lane.x) * Math.sin(lane.ang) < 0 ? -1 : 1;
      move = { mx: -Math.sin(lane.ang) * s, my: Math.cos(lane.ang) * s };
    }
    ctl.mx = move.mx;
    ctl.my = move.my;
    // Non finire sulle scale mentre si combatte
    if (foe && !a.onStair && stairAt(map, a.f, a.x + ctl.mx * 0.7, a.y + ctl.my * 0.7) && !(goal && goal.f !== a.f)) ctl.mx = ctl.my = 0;
    return ctl;
  }

  // Fabbrica: un po' dietro un riparo, un po' allo scoperto; se l'altro è coperto lo si aggira
  function useCover(match, a, foe, ctl, move, dt) {
    const b = a.brain;
    const map = match.map;
    b.hideT = (b.hideT || 0) - dt;
    if (b.hideT <= 0) {
      b.hiding = !b.hiding && Math.random() < 0.75;
      b.hideT = b.hiding ? 2.5 + Math.random() * 2.5 : 2 + Math.random() * 2;
      b.spot = null;
      b.spotT = 0;
    }
    const clear = clearShot(map, a.f, a.x, a.y, foe.x, foe.y);
    // contro un riparo si spara solo a tratti, per romperlo
    if (!clear) ctl.fire = ctl.fire && Math.sin(b.turn * 0.9) > 0.2;
    if (a.hp <= 30 && b.goal && b.goal.urgent) return move;
    if (b.hiding) {
      b.spotT -= dt;
      if (b.spotT <= 0) {
        b.spotT = 0.6;
        b.spot = coverSpot(match, a, foe);
      }
      if (b.spot) return dist(a, b.spot) < 0.2 ? { mx: 0, my: 0 } : walkTo(match, a, b.spot, dt);
    }
    // chi è fuori tiro si va a cercare, ma non sempre di corsa in faccia
    return clear || (b.side < 0 && b.seen < 3) ? move : walkTo(match, a, foe, dt);
  }

  // La casella più vicina da cui un riparo copre dal nemico
  function coverSpot(match, a, foe) {
    const map = match.map;
    let best = null;
    let bestS = 5.5;
    for (let y = Math.floor(a.y) - 4; y <= a.y + 4; y++) {
      for (let x = Math.floor(a.x) - 4; x <= a.x + 4; x++) {
        const p = { f: a.f, x: x + 0.5, y: y + 0.5 };
        if (cellAt(map, a.f, p.x, p.y) || stairAt(map, a.f, p.x, p.y) || !inCover(map, p)) continue;
        const d = dist(p, foe);
        const s = dist(p, a) + (d < 2.5 ? 3 : 0);
        if (s >= bestS || d > 8 || clearShot(map, a.f, foe.x, foe.y, p.x, p.y) || !clearShot(map, a.f, p.x, p.y, foe.x, foe.y)) continue;
        best = p;
        bestS = s;
      }
    }
    return best;
  }

  function chooseGoal(match, a) {
    const b = a.brain;
    const map = match.map;
    const near = (list, max) => list
      .filter((p) => p.f === a.f && dist(p, a) < max)
      .sort((p, q) => dist(p, a) - dist(q, a))[0];
    const cake = near(match.cakes, a.hp < 45 ? 30 : 5);
    if (cake && (a.hp < 65 || a.ammo[1] < 10)) {
      b.goal = { f: cake.f, x: cake.x, y: cake.y, urgent: a.hp < 45 };
      b.until = 0;
      return;
    }
    if (b.foe && b.foe.gold && !b.foe.dead) {
      b.goal = { f: b.foe.f, x: b.foe.x, y: b.foe.y };
      b.until = 0;
      return;
    }
    const pack = near(match.packs, 9);
    if (pack) {
      b.goal = { f: pack.f, x: pack.x, y: pack.y };
      b.until = 0;
      return;
    }
    if (match.mode === "cristiano") {
      const vial = a.holy < HOLY.max && near(match.holy, 5);
      if (vial) {
        b.goal = { f: vial.f, x: vial.x, y: vial.y };
        b.until = 0;
        return;
      }
      // Durante la retata si torna su, e i soldi si portano al confessionale
      if (a.money <= 0) b.saving = false;
      else if (match.raid || a.money >= (b.enough || (b.enough = 90 + Math.random() * 220))) b.saving = true;
      if (b.saving) {
        if (b.goal && b.goal.booth && match.t < b.until) return;
        const booth = pickOne(map.booths);
        const spots = freeBeside(map, booth.f, booth.x, booth.y);
        b.goal = { ...pickOne(spots), booth, urgent: true };
        b.until = match.t + 20;
        return;
      }
      if (b.goal && b.goal.booth) b.goal = null;
      // Finché i passaggi sono chiusi si gira per la chiesa
      if (!match.open || match.raid) {
        if (b.goal && !b.goal.urgent && match.t < b.until && dist(a, b.goal) > 1) return;
        const [f, x, y] = pickOne(map.def.tiramisu.concat(map.def.spawn.players).filter((p) => p[0] === 0));
        b.goal = { f, x: x + 0.5, y: y + 0.5 };
        b.until = match.t + 6;
        return;
      }
      const ok = b.station && b.goal && b.goal.st === b.station && match.t < b.until;
      if (ok) return;
      // Resta un po' alla stessa postazione, poi cambia
      const st = pickOne(map.stations);
      const spots = freeBeside(map, st.f, st.x, st.y);
      if (spots.length === 0) return;
      b.station = st;
      b.goal = { ...pickOne(spots), st };
      b.until = match.t + 14 + Math.random() * 12;
      return;
    }
    if (!b.goal || b.goal.urgent || match.t > (b.until || 0) || dist(a, b.goal) < 1) {
      const others = match.actors.filter((o) => o !== a && !o.dead);
      const king = others.find((o) => o.id === match.crown);
      const prey = king && Math.random() < 0.35 ? king : pickOne(others);
      const [f, x, y] = pickOne(map.def.spawn.players);
      b.goal = prey && Math.random() < 0.75 ? { f: prey.f, x: prey.x, y: prey.y } : { f, x: x + 0.5, y: y + 0.5 };
      if (cellAt(map, b.goal.f, b.goal.x, b.goal.y)) b.goal = { f, x: x + 0.5, y: y + 0.5 };
      b.until = match.t + 6;
    }
  }

  // Quanto va lontano una croce lanciata prima di un muro
  function clearRun(map, f, x, y, ang, max) {
    let d = 0;
    while (d < max) {
      const k = cellAt(map, f, x + Math.cos(ang) * (d + 0.3), y + Math.sin(ang) * (d + 0.3));
      if (k === 1 || k === 3) break;
      d += 0.1;
    }
    return d;
  }

  // Il Vescovo resta nel laboratorio: cammina piano, colpisce largo e da lontano alterna tre attacchi
  const BOSS_MOVES = {
    zone(match, a, prey) {
      match.zones.push({ f: a.f, x: prey.x, y: prey.y, r: BOSS.zone.r, t: BOSS.zone.time, time: BOSS.zone.time, by: a });
      return 0.5;
    },
    hurl(match, a, prey) {
      const H = BOSS.hurl;
      const ang = Math.atan2(prey.y - a.y, prey.x - a.x);
      const hit = [];
      (a.hp < a.maxHp / 2 ? [-H.fan, 0, H.fan] : [0]).forEach((off) => {
        const len = clearRun(match.map, a.f, a.x, a.y, ang + off, H.len);
        if (len > 0.8) match.lanes.push({ f: a.f, x: a.x, y: a.y, ang: ang + off, len, r: H.r, t: H.time, time: H.time, by: a, hit });
      });
      return H.time;
    },
    rain(match, a, prey) {
      const R = BOSS.rain;
      for (let i = 0; i < R.n; i++) {
        const g = Math.random() * TAU;
        const far = i ? 0.9 + Math.random() * (R.wide - 0.9) : 0;
        const time = R.time + i * R.gap;
        match.zones.push({ f: a.f, x: prey.x + Math.cos(g) * far, y: prey.y + Math.sin(g) * far, r: R.r, t: time, time, by: a, dmg: R.dmg, rain: true });
      }
      return 0.7;
    }
  };

  function thinkBoss(match, a, dt) {
    const b = a.brain;
    const ctl = { ...IDLE };
    b.think -= dt;
    b.moveT = (b.moveT === undefined ? 3 : b.moveT) - dt;
    if (b.castT > 0) {
      // Fermo col braccio alzato finché l'attacco non parte
      b.castT -= dt;
      a.charge = b.castT > 0 ? 0.1 + (1 - b.castT / b.castFull) * 0.8 : 0;
      if (b.castT <= 0) a.hitT = 0.22;
      return ctl;
    }
    if (b.think <= 0 || !b.prey || b.prey.dead || b.prey.f !== a.f || b.prey.team !== "vivo") {
      b.think = 0.5;
      b.prey = match.actors.filter((o) => o.team === "vivo" && !o.dead && o.f === a.f).sort((p, q) => dist(p, a) - dist(q, a))[0];
    }
    const prey = b.prey;
    if (!prey) return ctl;
    const d = dist(a, prey);
    const sees = canSee(match.map, a.f, a.x, a.y, prey.x, prey.y);
    if (b.moveT <= 0 && a.swing <= 0 && sees && d < BOSS.range) {
      b.moveT = BOSS.rest * (a.hp < a.maxHp / 2 ? 0.7 : 1);
      b.last = pickOne(Object.keys(BOSS_MOVES).filter((k) => k !== b.last));
      ctl.aim = Math.atan2(prey.y - a.y, prey.x - a.x);
      b.castT = b.castFull = BOSS_MOVES[b.last](match, a, prey);
      emit(match, "zone", a, { move: b.last });
      return ctl;
    }
    if (d < BOSS.start && sees) {
      if (a.swing <= 0) ctl.aim = Math.atan2(prey.y - a.y, prey.x - a.x);
      ctl.fire = true;
    } else Object.assign(ctl, walkTo(match, a, prey, dt));
    return ctl;
  }

  // Il Cristiano d'oro gira tranquillo finché non vede qualcuno, poi scappa
  function thinkGold(match, a, dt) {
    const b = a.brain;
    const ctl = { ...IDLE };
    a.stay -= dt;
    if (a.stay <= 0) {
      a.gone = a.dead = true;
      emit(match, "goldgone", a);
      return ctl;
    }
    b.think -= dt;
    if (b.think <= 0) {
      b.think = 0.22;
      const near = nearestEnemy(match, a, 6);
      if (near) b.fear = 1.2;
      b.run = near ? escape(match, a, "vivo") : b.run;
    }
    b.fear = Math.max(0, (b.fear || 0) - dt);
    if (b.fear > 0 && b.run) return Object.assign(ctl, b.run);
    if (!b.goal || dist(a, b.goal) < 0.6 || match.t > b.until) {
      const [f, x, y] = pickOne(match.map.def.tiramisu.filter((p) => p[0] === a.f));
      b.goal = { f, x: x + 0.5, y: y + 0.5 };
      b.until = match.t + 7;
    }
    const w = walkTo(match, a, b.goal, dt);
    return Object.assign(ctl, { mx: w.mx * 0.6, my: w.my * 0.6 });
  }

  function thinkFoe(match, a, dt) {
    if (a.boss) return thinkBoss(match, a, dt);
    if (a.gold) return thinkGold(match, a, dt);
    const b = a.brain;
    const ctl = { ...IDLE };
    b.think -= dt;
    b.preyT = Math.max(0, (b.preyT || 0) - dt);
    if (b.think <= 0) {
      b.think = 0.2 + Math.random() * 0.15;
      const seen = nearestEnemy(match, a, b.hide ? 4 : 7.5);
      if (seen) {
        if (b.hide) emit(match, "ambush", a);
        b.hide = false;
        b.prey = seen;
        b.preyT = 4;
      } else if (b.hunter && b.preyT <= 0) {
        // Quelli delle grate e i convertiti sanno già dove andare
        const list = match.actors.filter((o) => o.team === "vivo" && !o.dead)
          .sort((p, q) => (p.f === a.f ? 0 : 50) + dist(p, a) - (q.f === a.f ? 0 : 50) - dist(q, a));
        if (list.length > 0 && (a.who || list[0].f === a.f)) {
          b.prey = list[0];
          b.preyT = 3;
        }
      }
    }
    if (b.hide) return ctl;
    const prey = b.prey && !b.prey.dead && b.prey.team === "vivo" && b.preyT > 0 ? b.prey : null;
    if (prey && (prey.f === a.f || a.who || b.preyT > 2)) {
      const d = dist(a, prey);
      const near = prey.f === a.f && d < CROSS.start && canSee(match.map, a.f, a.x, a.y, prey.x, prey.y);
      if (near) {
        if (a.swing <= 0) ctl.aim = Math.atan2(prey.y - a.y, prey.x - a.x);
        ctl.fire = true;
      } else Object.assign(ctl, walkTo(match, a, prey, dt));
      return ctl;
    }
    // Giro di guardia, o due passi attorno
    if (b.route) {
      const [f, x, y] = b.route[b.leg];
      const goal = { f, x: x + 0.5, y: y + 0.5 };
      if (a.f === f && dist(a, goal) < 0.4) b.leg = (b.leg + 1) % b.route.length;
      Object.assign(ctl, walkTo(match, a, goal, dt));
    } else {
      if (!b.goal || dist(a, b.goal) < 0.5 || match.t > b.until) {
        const room = match.map.floors[a.f].rooms[Math.max(0, roomAt(match.map, a.f, a.x, a.y))].rect;
        const x = room[0] + Math.floor(Math.random() * room[2]) + 0.5;
        const y = room[1] + Math.floor(Math.random() * room[3]) + 0.5;
        b.goal = cellAt(match.map, a.f, x, y) || stairAt(match.map, a.f, x, y) ? null : { f: a.f, x, y };
        b.until = match.t + 5;
      }
      if (b.goal) Object.assign(ctl, walkTo(match, a, b.goal, dt));
    }
    ctl.mx *= 0.55;
    ctl.my *= 0.55;
    return ctl;
  }

  // ----------------------------------------
  // 8. RINFORZI, FINE PARTITA E PASSO DI GIOCO
  // ----------------------------------------
  function reinforce(match, dt) {
    match.spawnT -= dt;
    if (match.spawnT > 0) return;
    match.spawnT = match.open ? 1.6 : 0.7;
    const S = match.map.def.spawn;
    const k = clamp((match.t - HATCH) / (TIME - HATCH), 0, 1);
    const horde = match.level.horde;
    const people = match.actors.filter((a) => a.team === "vivo" && !a.dead);
    [
      { floor: 0, kind: FOE.church, want: match.open ? FOE.church.count : FOE.church.siege[0] + (FOE.church.siege[1] - FOE.church.siege[0]) * (match.t / HATCH), spots: S.church, gap: 5 },
      { floor: LAB, kind: FOE.lab, want: FOE.lab.count + (FOE.lab.late - FOE.lab.count) * k, spots: S.grates.concat([[-1, 4, 4], [-1, 31, 4]]), gap: 4 }
    ].forEach((zone) => {
      if (!people.some((a) => a.f === zone.floor)) return;
      const count = match.actors.filter((a) => !a.who && !a.boss && !a.gold && a.team === "cristiano" && a.f === zone.floor && !a.gone).length;
      if (count >= Math.round(zone.want * horde)) return;
      const spots = zone.spots.filter(([f, x, y]) => people.every((p) => p.f !== f || Math.hypot(p.x - x - 0.5, p.y - y - 0.5) > zone.gap));
      if (spots.length === 0) return;
      // Se si può, sbucano dove nessuno sta guardando
      const unseen = spots.filter(([f, x, y]) => !people.some((p) => p.f === f && canSee(match.map, f, p.x, p.y, x + 0.5, y + 0.5)));
      const foe = addFoe(match, pickOne(unseen.length ? unseen : spots), { hunter: true });
      foe.onStair = true;
      emit(match, "grate", foe);
    });
  }

  function callBoss(match) {
    const a = makeActor({ team: "cristiano", f: LAB, speed: BOSS.speed, boss: true });
    a.hp = a.maxHp = BOSS.hp[LEVELS.indexOf(match.level)];
    const [f, x, y] = farthestSpot(match, a, match.map.def.spawn.boss);
    Object.assign(a, { f, x: x + 0.5, y: y + 0.5 });
    match.actors.push(a);
    match.boss = a;
    emit(match, "boss", a);
  }

  // Compare dove c'è più gente, ma lontano da tutti
  function callGold(match) {
    match.goldAt = 0;
    const alive = match.actors.filter((a) => a.team === "vivo" && !a.dead);
    const floor = alive.filter((a) => a.f === LAB).length * 2 >= alive.length ? LAB : 0;
    const a = makeActor({ team: "cristiano", gold: true, f: floor, hp: GOLDEN.hp, maxHp: GOLDEN.hp, speed: GOLDEN.speed, stay: GOLDEN.stay });
    const [f, x, y] = farthestSpot(match, a, match.map.def.tiramisu.filter((p) => p[0] === floor));
    Object.assign(a, { f, x: x + 0.5, y: y + 0.5 });
    match.actors.push(a);
    emit(match, "gold", a);
  }

  const purse = (a) => a.money + a.bank + a.souls * POINTS.money;

  function ranking(match) {
    const list = match.actors.filter((a) => a.who);
    if (match.mode === "tutti") return list.sort((a, b) => b.points - a.points || a.deaths - b.deaths);
    const alive = (a) => (inRace(a) ? 1 : 0);
    return list.sort((a, b) => alive(b) - alive(a) || (alive(a) ? purse(b) - purse(a) : 0) || b.earned - a.earned);
  }

  function finish(match, reason) {
    match.over = true;
    match.reason = reason;
    if (match.mode === "cristiano" && reason === "tempo") {
      // La retata: chi è ancora di sotto perde quello che ha in tasca
      match.actors.filter((a) => a.who && inRace(a)).forEach((a) => {
        a.seized = a.f === LAB ? a.money : 0;
        a.money -= a.seized;
      });
    }
    const list = ranking(match);
    // Senza un soldo (o senza un colpo a segno) non vince nessuno
    const score = match.mode === "tutti" ? list[0].points : purse(list[0]);
    match.winner = reason === "setta" || !score ? null : list[0];
    match.events.push({ type: "end" });
  }

  // controls: { idAttore: ctl } per chi gioca davvero; gli altri li muove il computer
  function step(match, controls, dt) {
    if (match.over) return;
    match.t += dt;
    match.left = Math.max(0, match.end - match.t);
    match.actors.forEach((a) => {
      if (a.dead) {
        a.back -= dt;
        if (a.back <= 0 && !a.gone) respawn(match, a);
        return;
      }
      let ctl = controls[a.id];
      if (a.stun > 0) {
        // Bagnato d'Acqua santa: fermo dov'è
        a.stun = Math.max(0, a.stun - dt);
        if (a.stun <= 0) a.pray = false;
        ctl = IDLE;
      } else if (!ctl) {
        if (a.who && a.team === "cristiano") a.brain.hunter = true;
        ctl = a.team === "vivo" ? thinkSurvivor(match, a, dt) : thinkFoe(match, a, dt);
      } else if (ctl.fire && (ctl.aim === null || ctl.aim === undefined)) {
        const aim = autoAim(match, a);
        ctl = { ...ctl, auto: true, aim: aim === null && Math.hypot(ctl.mx, ctl.my) > 0.1 ? Math.atan2(ctl.my, ctl.mx) : aim };
      }
      act(match, a, ctl, dt);
    });
    // Nessuno sta esattamente sopra un altro
    const up = match.actors.filter((a) => !a.dead);
    const push = up.map(() => [0, 0]);
    for (let i = 0; i < up.length; i++) {
      for (let j = i + 1; j < up.length; j++) {
        const a = up[i];
        const b = up[j];
        if (a.f !== b.f || a.dashT > 0 || b.dashT > 0) continue;
        const d = dist(a, b);
        const room = a.boss || b.boss ? 1.1 : 0.6; // il Vescovo occupa più posto
        if (d >= room || d === 0) continue;
        const k = ((room - d) / 2) * Math.min(1, dt * 12) / d;
        push[i][0] += (a.x - b.x) * k;
        push[i][1] += (a.y - b.y) * k;
        push[j][0] -= (a.x - b.x) * k;
        push[j][1] -= (a.y - b.y) * k;
      }
    }
    up.forEach((a, i) => {
      const [px, py] = push[i];
      const far = Math.hypot(px, py);
      // chi raccoglie non viene spostato, se no non finisce mai; in mezzo a tanti niente strattoni
      if (!far || a.take) return;
      const cut = Math.min(1, (4 * dt) / far);
      slide(match.map, a, px * cut, py * cut);
    });
    moveBullets(match, dt);
    if (match.map.def.cover) moveCovers(match, dt);
    moveVials(match, dt);
    moveZones(match, dt);
    match.actors = match.actors.filter((a) => !a.gone);
    match.cakeQueue = match.cakeQueue.filter((q) => {
      q.t -= dt;
      if (q.t > 0) return true;
      placeCake(match, q.f, q.what);
      return false;
    });
    if (match.mode === "cristiano") {
      reinforce(match, dt);
      const q = match.bell;
      if (q) {
        q.gap -= dt;
        q.wait -= dt;
        q.swing = Math.max(0, q.swing - dt * 0.45);
      }
      if (match.goldAt && match.t >= match.goldAt) callGold(match);
      if (!match.open && match.t >= HATCH) {
        match.open = true;
        match.events.push({ type: "open" });
        // chi era circondato ha un attimo per correre alle scale
        match.actors.forEach((a) => { if (a.team === "vivo" && !a.dead) a.safe = Math.max(a.safe, 3); });
      }
      if (!match.bells && match.t >= BELLS) {
        match.bells = true;
        match.actors.forEach((a) => { if (a.team === "cristiano" && a.f === 0) a.brain.hunter = true; });
        match.events.push({ type: "bells" });
      }
      if (!match.boss && match.t >= BOSS.at && match.left > RAID) callBoss(match);
      if (!match.raid && match.open && match.left <= RAID) {
        match.raid = true;
        match.events.push({ type: "raid" });
      }
      const people = match.actors.filter((a) => a.who);
      const alive = people.filter(inRace);
      if (alive.length === 0) finish(match, "setta");
      else if (alive.length === 1 && people.length > 1 && !match.last) {
        // Rimasto solo: il tempo si accorcia, ma deve arrivare vivo alla fine
        match.last = true;
        match.end = Math.min(match.end, Math.max(match.t, HATCH) + LAST);
        match.events.push({ type: "last", id: alive[0].id });
      }
    }
    if (!match.over && match.left <= 0) finish(match, "tempo");
  }

  root.JACKERS = {
    WEAPONS, LEVELS, COVER, BLAST, clearShot, inCover, wearCover, POINTS, GOLDEN, BELL, callGold, callBoss, CHARGE, HOLY, BOSS, RAID, BACK, BOUNTY, purse, TIME, HATCH, CROSS, DASH, LOOT, LAB, HP,
    createMatch, step, ranking, inRace, isEnemy, visible, canSee, findPath, cellAt, roomAt, stairAt, freeBeside
  };
})(typeof window !== "undefined" ? window : globalThis);
