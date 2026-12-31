// ==========================================
// EXTRA/BANKROLL_REGOLE.JS - Regole di Bankroll e avversari del computer
// Solo calcoli: niente grafica e niente rete (quelle sono in minigame_bankroll.js).
// Il giro ha 32 caselle: si parte dal VIA (0) e si va avanti. Ogni mossa lascia in game.events
// l'elenco di quello che è successo, in ordine: chi disegna lo racconta un pezzo alla volta.
// ==========================================
(function () {
  // ----------------------------------------
  // 1. NUMERI
  // Presi da Plato (regole ufficiali e video di una partita): tutto, tranne quello segnato con (*),
  // che è nostro perché su Plato non c'è o non si è ancora visto
  // ----------------------------------------
  const GOALS = [3000, 5000, 7000];
  const ROUNDS = [30, 50, 0];              // 0 = senza limite
  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 4;
  const START_CASH = [1000, 1050, 1100, 1150]; // chi parte dopo ha qualcosa in più
  const SALARY = 200;
  const JAIL_TURNS = 3;
  const BAIL = 150;
  const TRADE_BONUS = 100;
  const SELL_RATE = 0.8;
  const DEBT_LIMIT = -500;                 // sotto questa cifra si è fuori
  const MAX_HOUSES = 3;
  const LINE_RENT = 35;                    // porto, treno, elettricità e aereo: si moltiplica per quanti se ne hanno

  // ----------------------------------------
  // 2. CASELLE
  // ----------------------------------------
  // rent = affitto senza case; extra = quanto si aggiunge con 1, 2 o 3 case; house = costo di una casa
  const city = (name, color, price, rent, extra, house) => ({ kind: "city", name, color, price, rent, extra, house });
  const line = (id, name, price) => ({ kind: "line", id, name, price });
  const spot = (kind, name) => ({ kind, name });
  // Le quattro caselle speciali sono ancora da decidere: per ora non succede niente
  const secret = () => spot("secret", "?");

  const CELLS = [
    spot("start", "VIA"),
    city("RIO", "verde", 100, 10, [30, 90, 160], 50),
    city("DELHI", "verde", 100, 10, [30, 90, 160], 50),
    secret(),
    city("BANGKOK", "azzurro", 130, 15, [40, 120, 300], 70),
    line("porto", "PORTO", 100),
    city("IL CAIRO", "azzurro", 150, 15, [60, 150, 350], 80),
    city("MADRID", "azzurro", 150, 15, [60, 150, 350], 80),
    spot("luck", "FORTUNA"),
    city("GIACARTA", "rosa", 170, 20, [60, 160, 360], 90),
    city("BERLINO", "rosa", 180, 20, [70, 180, 400], 100),
    secret(),
    city("MOSCA", "arancio", 200, 30, [80, 190, 570], 120),
    line("treno", "TRENO", 150),
    city("TORONTO", "arancio", 200, 30, [90, 200, 570], 120),
    city("SEUL", "arancio", 200, 30, [90, 200, 570], 120),
    spot("jail", "PRIGIONE"),
    city("ZURIGO", "smeraldo", 250, 35, [130, 250, 520], 140),
    city("RIAD", "smeraldo", 250, 35, [130, 250, 520], 140),
    secret(),
    city("SYDNEY", "marrone", 300, 40, [150, 300, 750], 170),
    line("luce", "ELETTRICITÀ", 200),
    city("PECHINO", "marrone", 300, 40, [150, 300, 750], 170),
    city("DUBAI", "marrone", 300, 40, [150, 300, 750], 170),
    spot("auction", "ASTA"),
    city("PARIGI", "viola", 350, 45, [140, 350, 650], 200),
    city("HONG KONG", "viola", 350, 50, [140, 350, 650], 200),
    secret(),
    city("RIESE", "rosso", 420, 70, [200, 500, 900], 200),
    line("aereo", "AEREO", 250),
    city("VEDELAGO", "rosso", 420, 70, [200, 500, 900], 200),
    city("VALLÀ", "rosso", 450, 80, [250, 650, 1000], 200)
  ];
  const SIZE = CELLS.length;
  const JAIL = CELLS.findIndex((c) => c.kind === "jail");
  const OWNABLE = CELLS.map((c, i) => i).filter((i) => CELLS[i].price);
  const sameColor = (i) => OWNABLE.filter((k) => CELLS[k].kind === "city" && CELLS[k].color === CELLS[i].color);
  const LINES = OWNABLE.filter((i) => CELLS[i].kind === "line");

  // ----------------------------------------
  // 3. CARTE FORTUNA (*)
  // cash = soldi dalla banca; each = da ognuno degli altri (negativo: a ognuno); to = vai alla casella
  // ----------------------------------------
  const at = (name) => CELLS.findIndex((c) => c.name === name);
  const CARDS = [
    { text: "Hai svaligiato il distributore H24. Legalmente, pare.", cash: 150 },
    { text: "Gratta e vinci del Tabacchino: per una volta si vince.", cash: 200 },
    { text: "La sagra è andata benissimo e la cassa la tenevi tu.", cash: 100 },
    { text: "Trovi 50 $ nella fontana di Vallà. Nessuno ha visto.", cash: 50 },
    { text: "Lo Sceriffo Tex ti fa la multa: divieto di sosta a cavallo.", cash: -100 },
    { text: "Riparazioni alla Villa di Cenere. Chissà come mai.", cash: -150 },
    { text: "Hai perso la scommessa al campetto «Noi».", cash: -50 },
    { text: "Giro di spritz al Bar Diego: offri tu, a tutti.", each: -50 },
    { text: "È il tuo compleanno. Di nuovo. Gli altri pagano.", each: 50 },
    { text: "Torna dritto al VIA e ritira lo stipendio.", to: 0 },
    { text: "Ti hanno beccato sul campanile. In prigione!", to: JAIL },
    { text: "Il treno passa adesso: sali al volo.", to: at("TRENO") },
    { text: "Nostalgia di casa: vai a VALLÀ.", to: at("VALLÀ") }
  ];

  // ----------------------------------------
  // 4. CONTI
  // ----------------------------------------
  const roundTo = (n, step) => Math.round(n / step) * step;
  const houseCost = (i) => CELLS[i].house;
  const ownerOf = (game, i) => (game.own[i] === undefined ? -1 : game.own[i]);
  const housesOn = (game, i) => game.houses[i] || 0;
  const cellsOf = (game, p) => OWNABLE.filter((i) => ownerOf(game, i) === p);
  const hasColor = (game, p, i) => CELLS[i].kind === "city" && sameColor(i).every((k) => ownerOf(game, k) === p);

  // Affitto che si paga adesso fermandosi lì (0 se è libera)
  function rentOf(game, i) {
    const p = ownerOf(game, i);
    if (p < 0) return 0;
    if (CELLS[i].kind === "line") return LINE_RENT * LINES.filter((k) => ownerOf(game, k) === p).length;
    // Tutto il colore: l'affitto base si moltiplica per quante città sono (2 o 3).
    // Con le case si aggiunge solo l'aumento dell'ultima, gli altri non si sommano
    const n = housesOn(game, i);
    const base = CELLS[i].rent * (hasColor(game, p, i) ? sameColor(i).length : 1);
    return base + (n ? CELLS[i].extra[n - 1] : 0);
  }

  const cellValue = (game, i) => CELLS[i].price + (housesOn(game, i) ? housesOn(game, i) * houseCost(i) : 0);
  // Vendita: la proprietà con tutte le sue case, oppure una casa sola. L'80% è di Plato per le
  // proprietà; per le case non è scritto (*), quindi vale lo stesso
  const sellValue = (game, i) => roundTo(cellValue(game, i) * SELL_RATE, 5);
  const houseValue = (i) => roundTo(houseCost(i) * SELL_RATE, 5);
  const netWorth = (game, p) => game.players[p].cash + cellsOf(game, p).reduce((sum, i) => sum + cellValue(game, i), 0);

  // Serve tutto il colore; le case si mettono dove si vuole, anche tre di fila sulla stessa città
  function canBuild(game, p, i) {
    if (!hasColor(game, p, i) || housesOn(game, i) >= MAX_HOUSES) return false;
    return game.players[p].cash >= houseCost(i);
  }

  // Le città di un colore dove c'è almeno una casa non si scambiano
  const canTrade = (game, i) => ownerOf(game, i) >= 0 && (CELLS[i].kind === "line" || sameColor(i).every((k) => !housesOn(game, k)));
  const tradable = (game, p) => cellsOf(game, p).filter((i) => canTrade(game, i));
  const alive = (game) => game.players.map((_, p) => p).filter((p) => !game.players[p].out);

  // ----------------------------------------
  // 5. PARTITA
  // ----------------------------------------
  function randomInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do {
      crypto.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % max;
  }

  function newDeck() {
    const deck = CARDS.map((_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function newGame(ids, goal, rounds) {
    const game = {
      goal,
      rounds,
      round: 1,
      turn: 0,
      // "roll" | "jail" | "buy" | "auction" (scelgo cosa mettere) | "offer" (offrono gli altri)
      // | "accept" (scelgo l'offerta) | "over"
      phase: "roll",
      actor: 0,              // chi deve decidere adesso (nelle offerte dell'Asta non è chi ha il turno)
      players: ids.map((id, p) => ({ id, cash: START_CASH[p], pos: 0, jail: 0, out: false, place: 0 })),
      own: {},
      houses: {},
      deck: newDeck(),
      die: 0,
      auction: null,
      winner: -1,
      events: [],
      step: 0                // cresce a ogni mossa
    };
    game.events.push({ t: "turn", p: 0 });
    return game;
  }

  const tell = (game, t, data) => game.events.push({ t, ...data });

  function pay(game, p, amount, why = "cash") {
    game.players[p].cash += amount;
    tell(game, why, { p, n: amount });
  }

  function release(game, i) {
    delete game.own[i];
    delete game.houses[i];
  }

  // Chi è a terra esce e le sue proprietà tornano libere
  function checkOut(game) {
    alive(game).forEach((p) => {
      const player = game.players[p];
      if (player.cash >= DEBT_LIMIT && netWorth(game, p) > 0) return;
      player.place = alive(game).length;
      player.out = true;
      cellsOf(game, p).forEach((i) => release(game, i));
      tell(game, "out", { p });
    });
  }

  function finish(game, first) {
    const rest = alive(game).filter((p) => p !== first).sort((a, b) => netWorth(game, b) - netWorth(game, a));
    [first, ...rest].forEach((p, i) => { game.players[p].place = i + 1; });
    game.winner = first;
    game.phase = "over";
    game.auction = null;
    tell(game, "over", { p: first });
  }

  // true se la partita è finita
  function checkEnd(game) {
    if (game.phase === "over") return true;
    checkOut(game);
    const left = alive(game);
    if (left.length === 1) {
      finish(game, left[0]);
      return true;
    }
    const rich = left.filter((p) => netWorth(game, p) >= game.goal).sort((a, b) => netWorth(game, b) - netWorth(game, a));
    if (rich.length) {
      finish(game, rich.includes(game.turn) ? game.turn : rich[0]);
      return true;
    }
    return false;
  }

  // noRepeat: niente secondo tiro col 6 (chi esce di prigione riparte al giro dopo)
  function endTurn(game, noRepeat) {
    if (checkEnd(game)) return;
    const player = game.players[game.turn];
    game.auction = null;
    if (game.die === 6 && !noRepeat && !player.out && !player.jail) {
      game.phase = "roll";
      game.actor = game.turn;
      tell(game, "again", { p: game.turn });
      return;
    }
    let next = game.turn;
    do {
      next = (next + 1) % game.players.length;
      if (next === 0) {
        game.round++;
        if (game.rounds && game.round > game.rounds) {
          game.round = game.rounds;
          finish(game, alive(game).sort((a, b) => netWorth(game, b) - netWorth(game, a))[0]);
          return;
        }
      }
    } while (game.players[next].out);
    game.turn = next;
    game.actor = next;
    game.die = 0;
    tell(game, "turn", { p: next });
    const inside = game.players[next];
    game.phase = "roll";
    // In prigione si paga solo appena arrivati: poi i turni si saltano da soli
    if (inside.jail) stayInside(game, next);
  }

  function stayInside(game, p) {
    const player = game.players[p];
    player.jail--;
    tell(game, "stay", { p, n: player.jail });
    endTurn(game);
  }

  function goTo(game, p, target) {
    const player = game.players[p];
    const steps = (target - player.pos + SIZE) % SIZE;
    if (target === JAIL) {
      // In prigione si va dritti: niente stipendio per strada
      player.pos = JAIL;
      tell(game, "fly", { p, to: JAIL });
    } else walk(game, p, steps);
    land(game, p);
  }

  function walk(game, p, steps) {
    const player = game.players[p];
    const from = player.pos;
    player.pos = (from + steps) % SIZE;
    tell(game, "walk", { p, from, n: steps });
    if (from + steps >= SIZE) pay(game, p, SALARY, "salary");
  }

  function land(game, p) {
    const player = game.players[p];
    const i = player.pos;
    const cell = CELLS[i];
    if (cell.price) {
      const owner = ownerOf(game, i);
      if (owner < 0) {
        if (player.cash >= cell.price) {
          game.phase = "buy";
          return;
        }
        tell(game, "poor", { p, i });
      } else if (owner !== p) {
        const n = rentOf(game, i);
        player.cash -= n;
        game.players[owner].cash += n;
        tell(game, "rent", { p, to: owner, n, i });
      }
      endTurn(game);
      return;
    }
    if (cell.kind === "luck") {
      drawLuck(game, p);
      return;
    }
    if (cell.kind === "jail") {
      player.jail = JAIL_TURNS;
      tell(game, "jail", { p });
      game.phase = "jail";
      return;
    }
    if (cell.kind === "auction") {
      const others = alive(game).some((k) => k !== p && tradable(game, k).length);
      if (others && tradable(game, p).length) {
        tell(game, "auction", { p });
        game.phase = "auction";
        return;
      }
      tell(game, "noAuction", { p });
    }
    if (cell.kind === "secret") tell(game, "secret", { p });
    endTurn(game);
  }

  function drawLuck(game, p) {
    if (!game.deck.length) game.deck = newDeck();
    const card = game.deck.pop();
    const { cash, each, to } = CARDS[card];
    tell(game, "card", { p, card });
    if (cash) pay(game, p, cash);
    if (each) {
      const others = alive(game).filter((k) => k !== p);
      others.forEach((k) => pay(game, k, -each));
      pay(game, p, each * others.length);
    }
    if (to !== undefined) {
      if (!checkEnd(game)) goTo(game, p, to);
      return;
    }
    endTurn(game);
  }

  // Chi deve ancora rispondere all'Asta; se hanno risposto tutti tocca a chi ha messo la proprietà
  function nextOffer(game) {
    const { asked, offers } = game.auction;
    const next = alive(game).find((p) => p !== game.turn && !asked.includes(p) && tradable(game, p).length);
    if (next !== undefined) {
      game.phase = "offer";
      game.actor = next;
      return;
    }
    game.actor = game.turn;
    if (Object.keys(offers).length) {
      game.phase = "accept";
      return;
    }
    tell(game, "noTrade", { p: game.turn });
    endTurn(game);
  }

  // ----------------------------------------
  // 6. MOSSE: act cambia la partita e dice se la mossa era valida
  // v: casella (build, unbuild, sell, put, offer), giocatore (accept)
  // ----------------------------------------
  function act(game, type, v, dice = () => randomInt(6) + 1) {
    const p = game.actor;
    const player = game.players[p];
    const mine = (i) => ownerOf(game, i) === p;
    const managing = p === game.turn && ["roll", "jail", "buy"].includes(game.phase);
    const before = game.events;
    game.events = [];
    const done = () => {
      game.step++;
      return true;
    };
    const refuse = () => {
      game.events = before;
      return false;
    };

    // Una mossa arrivata storta dalla rete non deve bloccare la partita
    if (["build", "sell", "unbuild", "put", "offer"].includes(type) && !OWNABLE.includes(v)) return refuse();

    // Nel proprio turno: si costruisce solo prima di tirare il dado, si vende anche dopo
    if (type === "build") {
      if (!managing || game.phase !== "roll" || !canBuild(game, p, v)) return refuse();
      player.cash -= houseCost(v);
      game.houses[v] = housesOn(game, v) + 1;
      tell(game, "build", { p, i: v, n: -houseCost(v) });
      return done();
    }
    if (type === "sell") {
      if (!managing || !mine(v)) return refuse();
      const n = sellValue(game, v);
      release(game, v);
      player.cash += n;
      tell(game, "sell", { p, i: v, n });
      if (netWorth(game, p) <= 0) endTurn(game);
      return done();
    }
    if (type === "unbuild") {
      if (!managing || !mine(v) || !housesOn(game, v)) return refuse();
      game.houses[v]--;
      player.cash += houseValue(v);
      tell(game, "unbuild", { p, i: v, n: houseValue(v) });
      return done();
    }

    if (game.phase === "jail") {
      if (type === "bail") {
        if (player.cash < BAIL) return refuse();
        player.jail = 0;
        pay(game, p, -BAIL, "bail");
        endTurn(game, true);
        return done();
      }
      if (type !== "stay") return refuse();
      endTurn(game);
      return done();
    }
    if (game.phase === "roll") {
      if (type !== "roll") return refuse();
      game.die = dice();
      tell(game, "roll", { p, n: game.die });
      walk(game, p, game.die);
      if (!checkEnd(game)) land(game, p);
      return done();
    }
    if (game.phase === "buy") {
      if (type === "buy") {
        const i = player.pos;
        if (player.cash < CELLS[i].price) return refuse();
        player.cash -= CELLS[i].price;
        game.own[i] = p;
        tell(game, "buy", { p, i, n: -CELLS[i].price });
      } else if (type !== "pass") return refuse();
      endTurn(game);
      return done();
    }
    if (game.phase === "auction") {
      if (type === "pass") {
        tell(game, "noTrade", { p });
        endTurn(game);
        return done();
      }
      if (type !== "put" || !mine(v) || !canTrade(game, v)) return refuse();
      game.auction = { i: v, offers: {}, asked: [] };
      tell(game, "put", { p, i: v });
      nextOffer(game);
      return done();
    }
    if (game.phase === "offer") {
      if (type === "offer") {
        if (!mine(v) || !canTrade(game, v)) return refuse();
        game.auction.offers[p] = v;
        tell(game, "offer", { p, i: v });
      } else if (type === "pass") tell(game, "noOffer", { p });
      else return refuse();
      game.auction.asked.push(p);
      nextOffer(game);
      return done();
    }
    if (game.phase === "accept") {
      const { i, offers } = game.auction;
      if (type === "accept") {
        if (typeof v !== "number" || offers[v] === undefined) return refuse();
        game.own[i] = v;
        game.own[offers[v]] = p;
        tell(game, "trade", { p, to: v, i, j: offers[v] });
        pay(game, p, TRADE_BONUS, "bonus");
        pay(game, v, TRADE_BONUS, "bonus");
      } else if (type === "pass") tell(game, "noTrade", { p });
      else return refuse();
      endTurn(game);
      return done();
    }
    return refuse();
  }

  // Chi abbandona (o non gioca più) è fuori subito: le sue proprietà tornano libere
  function forfeit(game, p) {
    const player = game.players[p];
    if (!player || player.out || game.phase === "over") return false;
    game.events = [];
    player.place = alive(game).length;
    player.out = true;
    player.gone = true; // uscito, non in bancarotta
    cellsOf(game, p).forEach((i) => release(game, i));
    tell(game, "out", { p, gone: true });
    game.step++;
    if (p === game.turn) {
      game.auction = null;
      endTurn(game, true);
      return true;
    }
    if (checkEnd(game) || !game.auction) return true;
    // Era nell'Asta di un altro: la sua offerta sparisce e non lo si aspetta più
    delete game.auction.offers[p];
    if (game.phase === "offer" && game.actor === p) {
      game.auction.asked.push(p);
      nextOffer(game);
    } else if (game.phase === "accept" && !Object.keys(game.auction.offers).length) {
      tell(game, "noTrade", { p: game.turn });
      endTurn(game);
    }
    return true;
  }

  // ----------------------------------------
  // 7. COMPUTER
  // ----------------------------------------
  // Quanto vale per p avere quella casella, contando i colori che si completano
  function worth(game, p, i) {
    if (CELLS[i].kind === "line") return CELLS[i].price + 90 * LINES.filter((k) => k !== i && ownerOf(game, k) === p).length;
    const group = sameColor(i);
    const have = group.filter((k) => k !== i && ownerOf(game, k) === p).length;
    if (have === group.length - 1) return CELLS[i].price * 2.4;
    return CELLS[i].price * (1 + have * 0.35);
  }

  // Guadagno di p se cede "out" e riceve "gain"; toglie qualcosa se aiuta troppo l'altro
  function tradeGain(game, p, out, gain, other) {
    const mine = worth(game, p, gain) - worth(game, p, out);
    const his = worth(game, other, out) - worth(game, other, gain);
    return mine - Math.max(0, his) * 0.6;
  }

  function bestOffer(game, p, target, other) {
    const list = tradable(game, p).map((i) => ({ i, gain: tradeGain(game, p, i, target, other) }));
    return list.sort((a, b) => b.gain - a.gain)[0];
  }

  function botMove(game) {
    const p = game.actor;
    const player = game.players[p];
    const rivals = alive(game).filter((k) => k !== p).sort((a, b) => netWorth(game, b) - netWorth(game, a));
    if (["roll", "jail"].includes(game.phase)) {
      // In rosso: vende quello che gli serve meno, prima che un affitto lo butti fuori
      if (player.cash < -120) {
        const spare = cellsOf(game, p)
          .filter((i) => CELLS[i].kind === "line" || !sameColor(i).some((k) => k !== i && housesOn(game, k)))
          .sort((a, b) => worth(game, p, a) / CELLS[a].price - worth(game, p, b) / CELLS[b].price || CELLS[a].price - CELLS[b].price);
        if (spare.length) return { type: "sell", v: spare[0] };
        const built = cellsOf(game, p).filter((i) => housesOn(game, i)).sort((a, b) => housesOn(game, a) - housesOn(game, b))[0];
        if (built !== undefined) return { type: "unbuild", v: built };
      }
      // Finisce una città prima di passare all'altra: è la terza casa che rende davvero
      const site = OWNABLE.filter((i) => game.phase === "roll" && canBuild(game, p, i) && player.cash - houseCost(i) >= 180)
        .sort((a, b) => housesOn(game, b) - housesOn(game, a) || CELLS[b].price - CELLS[a].price)[0];
      if (site !== undefined) return { type: "build", v: site };
    }
    if (game.phase === "roll") return { type: "roll" };
    if (game.phase === "jail") {
      // Finché ci sono città libere conviene uscire, poi in prigione non si pagano affitti
      const free = OWNABLE.filter((i) => ownerOf(game, i) < 0).length;
      return { type: player.cash >= BAIL + 250 && free > 5 ? "bail" : "stay" };
    }
    if (game.phase === "buy") {
      const i = player.pos;
      const left = player.cash - CELLS[i].price;
      const keen = worth(game, p, i) > CELLS[i].price * 1.3;
      const blocks = rivals.some((k) => worth(game, k, i) > CELLS[i].price * 2);
      return { type: left >= (keen || blocks ? 0 : 90) ? "buy" : "pass" };
    }
    if (game.phase === "auction") {
      // Mette quella che un altro vuole di più e che in cambio può portargli qualcosa di buono
      const list = [];
      tradable(game, p).forEach((i) => rivals.forEach((k) => {
        tradable(game, k).forEach((j) => {
          const gain = tradeGain(game, p, i, j, k);
          if (gain > 0 && tradeGain(game, k, j, i, p) > -40) list.push({ i, gain });
        });
      }));
      list.sort((a, b) => b.gain - a.gain);
      return list.length ? { type: "put", v: list[0].i } : { type: "pass" };
    }
    if (game.phase === "offer") {
      const best = bestOffer(game, p, game.auction.i, game.turn);
      return best && best.gain > -40 ? { type: "offer", v: best.i } : { type: "pass" };
    }
    if (game.phase === "accept") {
      const { i, offers } = game.auction;
      const list = Object.keys(offers).map(Number)
        .map((k) => ({ k, gain: tradeGain(game, p, i, offers[k], k) }))
        .sort((a, b) => b.gain - a.gain);
      return list[0].gain > -60 ? { type: "accept", v: list[0].k } : { type: "pass" };
    }
    return { type: "pass" };
  }

  window.BANKROLL = {
    GOALS, ROUNDS, MIN_PLAYERS, MAX_PLAYERS, SALARY, BAIL, TRADE_BONUS, MAX_HOUSES, JAIL_TURNS, DEBT_LIMIT,
    CELLS, SIZE, JAIL, OWNABLE, CARDS,
    newGame, act, forfeit, botMove, alive, netWorth, cellsOf, tradable, ownerOf, housesOn, sameColor, hasColor,
    rentOf, LINE_RENT, houseCost, sellValue, houseValue, canBuild
  };
})();
