// ==========================================
// EXTRA/BISCA_REGOLE.JS - Regole della Bisca e avversari del computer
// Solo calcoli: niente grafica e niente rete (quelle sono in minigame_bisca.js).
// Una carta è un numero da 0 a 39: seme = carta / 10 (0 denari, 1 coppe, 2 spade, 3 bastoni),
// valore = carta % 10 (0 = asso ... 7 = fante, 8 = cavallo, 9 = re).
// ==========================================
(function () {
  const MIN_LIVES = 1;
  const MAX_LIVES = 5;
  const START_LIVES = 3;
  const HAND_SIZES = [5, 4, 3, 2, 1];    // poi si ricomincia da 5
  const ACE = 0;                         // asso di denari: vale più o meno di tutte, lo decide chi lo gioca
  const SUITS = ["Denari", "Coppe", "Spade", "Bastoni"]; // dal più forte al più debole
  const RANKS = ["Asso", "2", "3", "4", "5", "6", "7", "Fante", "Cavallo", "Re"];

  // ----------------------------------------
  // 1. CARTE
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
    const deck = Array.from({ length: 40 }, (_, i) => i);
    for (let i = 39; i > 0; i--) {
      const j = randomInt(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  // Più è alto, più prende. Conta prima il seme e poi il valore, non c'è obbligo di rispondere al seme
  function power(card, high) {
    if (card === ACE) return high ? 100 : -1;
    return (3 - Math.floor(card / 10)) * 10 + (card % 10);
  }

  // Se la gioco adesso passo in testa? Chi gioca dopo può ancora superarla.
  // Con il tavolo vuoto vale solo per l'asso di denari: detto alto, non lo batte nessuno
  function takes(card, trick) {
    if (!trick.length) return card === ACE;
    return trick.every((q) => power(card, true) > power(q.card, q.high));
  }

  const cardName = (card) => `${RANKS[card % 10]} di ${SUITS[Math.floor(card / 10)].toLowerCase()}`;

  // ----------------------------------------
  // 2. PARTITA
  // game = quello che vedono tutti, secret = le carte in mano { holes: { id: [carte] } }
  // phase: "bid" (si dichiara) -> "play" (si gioca) o "flip" (mano da 1: si scoprono tutte)
  //        -> "ace" (chi ha l'asso di denari in fronte sceglie) -> "trick" (presa finita)
  //        -> "over" (mano finita) -> "done" (partita finita)
  // ----------------------------------------
  function newGame(ids, lives = START_LIVES) {
    return {
      lives: Math.max(MIN_LIVES, Math.min(MAX_LIVES, Math.round(lives) || START_LIVES)),
      players: ids.map((id) => ({ id, lives: 0, out: false, place: 0, bid: null, took: 0, left: 0 })),
      hand: 0,
      step: -1,
      cards: 0,
      dealer: randomInt(ids.length),
      turn: -1,
      phase: "new",
      trick: [],
      best: -1,
      played: [],
      result: null
    };
  }

  const alive = (game) => game.players.filter((p) => !p.out);

  function nextSeat(game, from) {
    const n = game.players.length;
    for (let i = 1; i <= n; i++) {
      const seat = (from + i) % n;
      if (!game.players[seat].out) return seat;
    }
    return -1;
  }

  function startHand(game) {
    if (game.hand === 0) game.players.forEach((p) => { p.lives = game.lives; });
    game.hand++;
    if (game.redo) game.redo = false;    // mano annullata: si rifà uguale
    else {
      game.step++;
      if (game.hand > 1) game.dealer = nextSeat(game, game.dealer);
    }
    game.cards = HAND_SIZES[game.step % HAND_SIZES.length];
    const deck = newDeck();
    const holes = {};
    game.players.forEach((p) => {
      p.bid = null;
      p.took = 0;
      p.left = p.out ? 0 : game.cards;
      if (!p.out) holes[p.id] = deck.splice(0, game.cards).sort((a, b) => power(b, true) - power(a, true));
    });
    game.trick = [];
    game.best = -1;
    game.played = [];
    game.result = null;
    game.phase = "bid";
    game.turn = nextSeat(game, game.dealer);
    game.leader = game.turn;
    return { holes };
  }

  // Quello che un giocatore può vedere: le sue carte, ma nella mano da 1 solo quelle degli altri
  function seenBy(game, secret, id) {
    if (game.cards > 1) return { hand: game.hand, cards: (secret.holes[id] || []).slice(), others: {} };
    const others = {};
    Object.keys(secret.holes).forEach((who) => {
      if (who !== id && secret.holes[who].length) others[who] = secret.holes[who][0];
    });
    return { hand: game.hand, cards: [], others };
  }

  const bidSum = (game) => game.players.reduce((sum, p) => sum + (p.bid || 0), 0);

  // Il numero vietato a chi parla per ultimo (-1 = può dire quello che vuole)
  function forbidden(game) {
    if (game.phase !== "bid") return -1;
    if (alive(game).filter((p) => p.bid === null).length !== 1) return -1;
    const n = game.cards - bidSum(game);
    return n >= 0 ? n : -1;
  }

  function bid(game, n) {
    if (game.phase !== "bid" || !Number.isInteger(n) || n < 0 || n > game.cards || n === forbidden(game)) return false;
    game.players[game.turn].bid = n;
    if (alive(game).some((p) => p.bid === null)) {
      game.turn = nextSeat(game, game.turn);
    } else if (game.cards === 1) {
      game.phase = "flip";
      game.turn = -1;
    } else {
      game.phase = "play";
      game.turn = game.leader;
    }
    return true;
  }

  function lay(game, secret, seat, card, high) {
    const p = game.players[seat];
    const hole = secret.holes[p.id];
    hole.splice(hole.indexOf(card), 1);
    p.left--;
    game.played.push(card);
    game.trick.push({ id: p.id, card, high: Boolean(high) });
    game.best = bestOf(game.trick);
  }

  function bestOf(trick) {
    let best = 0;
    trick.forEach((t, i) => {
      if (power(t.card, t.high) > power(trick[best].card, trick[best].high)) best = i;
    });
    return trick.length ? best : -1;
  }

  // Mano da 1: tutti abbassano insieme la carta che avevano in fronte
  function flip(game, secret) {
    if (game.phase !== "flip") return;
    let seat = game.leader;
    let ace = -1;
    alive(game).forEach(() => {
      const card = secret.holes[game.players[seat].id][0];
      if (card === ACE) ace = seat;
      lay(game, secret, seat, card, false);
      seat = nextSeat(game, seat);
    });
    if (ace < 0) endTrick(game);
    else {
      game.phase = "ace";
      game.turn = ace;
    }
  }

  function play(game, secret, card, high) {
    if (game.phase === "ace") {
      const entry = game.trick.find((t) => t.card === ACE);
      entry.high = Boolean(high);
      game.best = bestOf(game.trick);
      endTrick(game);
      return true;
    }
    if (game.phase !== "play") return false;
    const p = game.players[game.turn];
    if (!secret.holes[p.id].includes(card)) return false;
    lay(game, secret, game.turn, card, card === ACE && high);
    if (game.trick.length === alive(game).length) endTrick(game);
    else game.turn = nextSeat(game, game.turn);
    return true;
  }

  function endTrick(game) {
    game.leader = game.players.findIndex((p) => p.id === game.trick[game.best].id);
    game.players[game.leader].took++;
    game.turn = -1;
    game.phase = "trick";
  }

  // Dopo una presa: la prossima, oppure i conti della mano
  function advance(game) {
    if (game.phase !== "trick") return;
    game.trick = [];
    game.best = -1;
    if (alive(game).some((p) => p.left > 0)) {
      game.phase = "play";
      game.turn = game.leader;
    } else {
      endHand(game);
    }
  }

  function endHand(game) {
    const list = alive(game);
    const lost = {};
    list.forEach((p) => {
      lost[p.id] = Math.abs(p.bid - p.took);
      p.lives -= lost[p.id];
    });
    // Se cadono tutti insieme va avanti chi è caduto meno in basso: da solo vince,
    // se sono pari si fa lo spareggio con una vita a testa
    const saved = [];
    if (list.every((p) => p.lives <= 0)) {
      const top = Math.max(...list.map((p) => p.lives));
      list.filter((p) => p.lives === top).forEach((p) => {
        p.lives = 1;
        saved.push(p.id);
      });
    }
    const fallen = list.filter((p) => p.lives <= 0);
    const left = list.length - fallen.length;
    fallen.forEach((p) => {
      p.out = true;
      p.place = left + 1 + fallen.filter((q) => q.lives > p.lives).length;
    });
    fallen.forEach((p) => { p.lives = 0; });
    game.result = { lost, out: fallen.map((p) => p.id), saved: left > 1 ? saved : [] };
    game.phase = "over";
    if (left === 1) {
      alive(game)[0].place = 1;
      game.phase = "done";
    }
  }

  // Il telefono che dava le carte è sparito: la mano si rifà da capo, nessuno perde vite
  function voidHand(game) {
    if (game.phase === "over" || game.phase === "done") return;
    game.players.forEach((p) => {
      p.bid = null;
      p.took = 0;
      p.left = 0;
    });
    game.trick = [];
    game.best = -1;
    game.played = [];
    game.result = null;
    game.turn = -1;
    game.redo = true;
    game.phase = "over";
  }

  // ----------------------------------------
  // 3. AVVERSARI DEL COMPUTER
  // Vedono solo quello che vedrebbe una persona al loro posto: provano tante mani finte
  // con le carte che non conoscono e scelgono la mossa che sbaglia di meno.
  // ----------------------------------------
  // Ogni tanto si distraggono e fanno la seconda scelta
  const SLIPS = { nick: 0.1, pippo: 0.16, crose: 0.1, albi: 0.18, face: 0.2, ema: 0.08, cri: 0.14 };
  const ROUNDS = 70;

  const flex = (card, want) => power(card, want); // l'asso di denari segue quello che serve

  // Mossa semplice usata nelle mani finte. need = prese che mancano, best = forza della carta che sta vincendo
  function quickPlay(hand, need, best, last) {
    const want = need > 0;
    let pick = -1;
    const better = (test, prefer) => {
      let found = -1;
      for (let i = 0; i < hand.length; i++) {
        const v = flex(hand[i], want);
        if (test(v) && (found < 0 || prefer(v, flex(hand[found], want)))) found = i;
      }
      return found;
    };
    const up = (a, b) => a > b;
    const down = (a, b) => a < b;
    const any = () => true;
    if (want) {
      pick = better((v) => v > best, last ? down : up);
      if (pick < 0) pick = better(any, down);
    } else {
      pick = best > -1 ? better((v) => v < best, up) : -1;
      if (pick < 0) pick = better(any, last ? up : down);
    }
    return { at: pick, power: flex(hand[pick], want) };
  }

  // Quante prese ci si può aspettare a occhio con queste carte
  function guess(hand, rivals) {
    let sum = 0;
    hand.forEach((card) => { sum += Math.pow((Math.max(0, power(card, true)) + 1) / 41, rivals * 0.8); });
    return Math.min(hand.length, Math.round(sum));
  }

  // Gioca fino in fondo una mano finta e dice di quanto sbaglia ognuno.
  // seats: [{ hand, need }] in ordine di gioco, trick: { best, who, count }
  function rollout(seats, turn, trick, first) {
    const n = seats.length;
    let { best, who, count } = trick;
    let at = turn;
    let forced = first;
    for (;;) {
      const s = seats[at];
      if (s.hand.length === 0) break;
      const move = forced || quickPlay(s.hand, s.need, count ? best : -2, count === n - 1);
      forced = null;
      s.hand.splice(move.at, 1);
      if (count === 0 || move.power > best) {
        best = move.power;
        who = at;
      }
      count++;
      if (count === n) {
        seats[who].need--;
        at = who;
        count = 0;
        best = -2;
      } else {
        at = (at + 1) % n;
      }
    }
  }

  // Distribuisce a caso le carte che non conosco e valuta ogni mossa possibile
  function judge(game, me, mine, moves, setup) {
    const list = [];
    let seat = game.players.indexOf(me);
    alive(game).forEach(() => {
      list.push(game.players[seat]);
      seat = nextSeat(game, seat);
    });
    const known = new Set([...mine, ...game.played]);
    const rest = [];
    for (let c = 0; c < 40; c++) if (!known.has(c)) rest.push(c);
    const cost = moves.map(() => 0);
    const mustDeal = list.reduce((sum, p, i) => sum + (i ? p.left : 0), 0);
    for (let r = 0; r < ROUNDS; r++) {
      for (let k = 0; k < mustDeal; k++) {
        const j = k + Math.floor(Math.random() * (rest.length - k));
        [rest[k], rest[j]] = [rest[j], rest[k]];
      }
      moves.forEach((move, m) => {
        let at = 0;
        const seats = list.map((p, i) => {
          const hand = i === 0 ? mine.slice() : rest.slice(at, at += p.left);
          const said = p.bid === null ? guess(hand, list.length - 1) : p.bid;
          return { hand, need: said - p.took };
        });
        setup(seats, move, list);
        // Prima di tutto non sbagliare io, poi un pizzico di gusto se sbagliano gli altri
        cost[m] += Math.abs(seats[0].need);
        for (let i = 1; i < seats.length; i++) cost[m] -= Math.abs(seats[i].need) * 0.04;
      });
    }
    return moves.map((move, m) => ({ move, cost: cost[m] / ROUNDS })).sort((a, b) => a.cost - b.cost);
  }

  function choose(ranked, id) {
    const second = ranked[1];
    // La svista vale solo se le due scelte non sono troppo lontane
    if (second && second.cost - ranked[0].cost < 0.6 && Math.random() < (SLIPS[id] || 0.12)) return second.move;
    return ranked[0].move;
  }

  // Mano da 1: vedo le carte degli altri e non la mia
  function foreheadBid(game, seen, ban) {
    let top = -1;
    Object.entries(seen.others).forEach(([id, card]) => {
      const p = game.players.find((q) => q.id === id);
      top = Math.max(top, power(card, p.bid === null ? true : p.bid > 0));
    });
    const known = new Set(Object.values(seen.others));
    let win = 0;
    let all = 0;
    for (let c = 0; c < 40; c++) {
      if (known.has(c)) continue;
      all++;
      if (power(c, true) > top) win++;
    }
    const want = win / all + (Math.random() - 0.5) * 0.16 > 0.5 ? 1 : 0;
    return want === ban ? 1 - want : want;
  }

  // { type: "bid", v } oppure { type: "play", v } con v = carta, +100 se l'asso di denari vale il massimo
  function botMove(game, seen) {
    const me = game.players[game.turn];
    if (game.phase === "ace") return { type: "play", v: me.bid > me.took ? 100 : 0 };
    if (game.phase === "bid") {
      const ban = forbidden(game);
      if (game.cards === 1) return { type: "bid", v: foreheadBid(game, seen, ban) };
      const moves = [];
      for (let n = 0; n <= game.cards; n++) if (n !== ban) moves.push(n);
      const ranked = judge(game, me, seen.cards, moves, (seats, n, list) => {
        seats[0].need = n;
        rollout(seats, list.indexOf(game.players[game.leader]), { best: -2, who: 0, count: 0 }, null);
      });
      return { type: "bid", v: choose(ranked, me.id) };
    }
    const moves = [];
    seen.cards.forEach((card, at) => {
      moves.push({ v: card, at, power: power(card, false) });
      if (card === ACE) moves.push({ v: 100, at, power: power(card, true) });
    });
    if (moves.length === 1) return { type: "play", v: moves[0].v };
    const table = game.trick.length ? game.trick[game.best] : null;
    const ranked = judge(game, me, seen.cards, moves, (seats, move, list) => {
      rollout(seats, 0, {
        best: table ? power(table.card, table.high) : -2,
        who: table ? list.findIndex((p) => p.id === table.id) : 0,
        count: game.trick.length
      }, { at: move.at, power: move.power });
    });
    return { type: "play", v: choose(ranked, me.id).v };
  }

  window.BISCA = {
    MIN_LIVES, MAX_LIVES, START_LIVES, HAND_SIZES, ACE, SUITS, RANKS,
    newGame, startHand, seenBy, bid, forbidden, bidSum, flip, play, advance, voidHand,
    power, takes, cardName, alive, botMove
  };
})();
