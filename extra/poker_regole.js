// ==========================================
// EXTRA/POKER_REGOLE.JS - Regole del Texas Hold'em e avversari del computer
// Solo calcoli: niente grafica e niente rete (quelle sono in minigame_poker.js).
// Una carta è un numero da 0 a 51: valore = carta >> 2 (0 = due, 12 = asso), seme = carta & 3.
// ==========================================
(function () {
  const START_STACK = 10000;
  const STACKS = [5000, 10000, 20000];   // fiches a testa che può scegliere chi apre il tavolo
  const FIRST_SMALL_BLIND = 200;
  const CHIP = 100;            // la fiche più piccola: puntate e piatti sono sempre multipli di 100

  // ----------------------------------------
  // 1. MAZZO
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
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const j = randomInt(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  // ----------------------------------------
  // 2. VALORE DI UNA MANO (da 5 a 7 carte): più alto è, più vince
  // ----------------------------------------
  const CATEGORY = [
    "Carta alta", "Coppia", "Doppia coppia", "Tris", "Scala",
    "Colore", "Full", "Poker", "Scala colore"
  ];
  const RANK_ONE = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Donna", "Re", "Asso"];
  const RANK_MANY = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "Jack", "Donne", "Re", "Assi"];

  // Carta più alta della scala contenuta nei valori presenti, -1 se non c'è
  function straightHigh(mask) {
    for (let high = 12; high >= 4; high--) {
      const need = 0b11111 << (high - 4);
      if ((mask & need) === need) return high;
    }
    return (mask & 0b1000000001111) === 0b1000000001111 ? 3 : -1; // A-2-3-4-5
  }

  const counts = new Int8Array(13);
  const suitCounts = new Int8Array(4);
  const suitMasks = new Int32Array(4);

  function pack(category, r1 = 0, r2 = 0, r3 = 0, r4 = 0, r5 = 0) {
    return (category << 20) | (r1 << 16) | (r2 << 12) | (r3 << 8) | (r4 << 4) | r5;
  }

  // Le n carte più alte tra quelle presenti nella maschera, saltando i valori già usati
  function kickers(mask, n, skip1 = -1, skip2 = -1) {
    const out = [];
    for (let r = 12; r >= 0 && out.length < n; r--) {
      if (r !== skip1 && r !== skip2 && mask & (1 << r)) out.push(r);
    }
    return out;
  }

  function evaluate(cards) {
    counts.fill(0);
    suitCounts.fill(0);
    suitMasks.fill(0);
    let mask = 0;
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i] >> 2;
      const s = cards[i] & 3;
      counts[r]++;
      suitCounts[s]++;
      suitMasks[s] |= 1 << r;
      mask |= 1 << r;
    }
    let flushMask = 0;
    for (let s = 0; s < 4; s++) if (suitCounts[s] >= 5) flushMask = suitMasks[s];
    if (flushMask) {
      const high = straightHigh(flushMask);
      if (high >= 0) return pack(8, high);
    }
    let quad = -1, trip = -1, trip2 = -1, pair = -1, pair2 = -1;
    for (let r = 12; r >= 0; r--) {
      if (counts[r] === 4) { if (quad < 0) quad = r; }
      else if (counts[r] === 3) { if (trip < 0) trip = r; else if (trip2 < 0) trip2 = r; }
      else if (counts[r] === 2) { if (pair < 0) pair = r; else if (pair2 < 0) pair2 = r; }
    }
    if (quad >= 0) return pack(7, quad, kickers(mask, 1, quad)[0]);
    if (trip >= 0 && (trip2 >= 0 || pair >= 0)) return pack(6, trip, Math.max(trip2, pair));
    if (flushMask) return pack(5, ...kickers(flushMask, 5));
    const straight = straightHigh(mask);
    if (straight >= 0) return pack(4, straight);
    if (trip >= 0) return pack(3, trip, ...kickers(mask, 2, trip));
    if (pair2 >= 0) return pack(2, pair, pair2, kickers(mask, 1, pair, pair2)[0]);
    if (pair >= 0) return pack(1, pair, ...kickers(mask, 3, pair));
    return pack(0, ...kickers(mask, 5));
  }

  // Le 5 carte che formano la mano migliore (per illuminarle sul tavolo)
  function bestFive(cards) {
    let best = null;
    let bestScore = -1;
    const n = cards.length;
    if (n <= 5) return cards.slice();
    for (let a = 0; a < n; a++) {
      for (let b = n === 7 ? a + 1 : a; b < n; b++) {
        const five = cards.filter((_, i) => i !== a && i !== b);
        if (five.length !== 5) continue;
        const score = evaluate(five);
        if (score > bestScore) {
          bestScore = score;
          best = five;
        }
      }
    }
    return best;
  }

  function handName(cards) {
    // Prima del flop ci sono solo 2 carte
    if (cards.length < 5) {
      const [a, b] = cards.map((c) => c >> 2).sort((x, y) => y - x);
      return a === b ? `Coppia di ${RANK_MANY[a]}` : `${RANK_ONE[a]} e ${RANK_ONE[b]}`;
    }
    const score = evaluate(cards);
    const category = score >> 20;
    const r1 = (score >> 16) & 15;
    const r2 = (score >> 12) & 15;
    if (category === 8 && r1 === 12) return "Scala reale";
    const of = (r, names) => (names[r] === "Asso" || names[r] === "8" ? `all'${names[r]}` : `al ${names[r]}`);
    if (category === 8 || category === 4) {
      const top = r1 === 10 ? "alla Donna" : of(r1, RANK_ONE);
      return `${CATEGORY[category]} ${top}`;
    }
    if (category === 7) return `Poker di ${RANK_MANY[r1]}`;
    if (category === 6) return `Full di ${RANK_MANY[r1]} e ${RANK_MANY[r2]}`;
    if (category === 5) return "Colore";
    if (category === 3) return `Tris di ${RANK_MANY[r1]}`;
    if (category === 2) return `Doppia coppia: ${RANK_MANY[r1]} e ${RANK_MANY[r2]}`;
    if (category === 1) return `Coppia di ${RANK_MANY[r1]}`;
    return `Carta alta: ${RANK_ONE[r1]}`;
  }

  // ----------------------------------------
  // 3. PARTITA
  // "game" è tutto pubblico; mazzo e carte coperte stanno a parte in "secret".
  // phase: "bet" (tocca a qualcuno), "between" (giro finito, serve advance),
  //        "over" (mano finita), "done" (partita finita)
  // ----------------------------------------
  function newGame(ids, stack = START_STACK) {
    return {
      players: ids.map((id) => ({
        id, stack, bet: 0, total: 0, startStack: stack,
        folded: true, allIn: false, out: false, place: 0, acted: false, actedAt: 0, last: ""
      })),
      hand: 0,
      btn: -1,
      sbSeat: -1,
      bbSeat: -1,
      sb: FIRST_SMALL_BLIND,
      levelHands: 0,         // mani già giocate con questi bui
      levelTarget: 0,        // dopo quante raddoppiano
      board: [],
      currentBet: 0,
      lastRaise: 0,
      turn: -1,
      reveal: false,         // tutti all-in: le carte si scoprono
      result: null,
      phase: "over"
    };
  }

  const alive = (game) => game.players.filter((p) => !p.out);
  const inHand = (game) => game.players.filter((p) => !p.out && !p.folded);
  const canBet = (game) => inHand(game).filter((p) => !p.allIn);

  function nextSeat(game, from, test) {
    const n = game.players.length;
    for (let i = 1; i <= n; i++) {
      const seat = (from + i + n) % n;
      if (test(game.players[seat])) return seat;
    }
    return -1;
  }

  // In 4 o più i bui raddoppiano ogni giro, in 2 o 3 ogni due: altrimenti salirebbero troppo in fretta
  function lapHands(playersAlive) {
    return playersAlive >= 4 ? playersAlive : playersAlive * 2;
  }

  function putChips(p, amount) {
    const paid = Math.min(amount, p.stack);
    p.stack -= paid;
    p.bet += paid;
    p.total += paid;
    if (p.stack === 0) p.allIn = true;
  }

  function startHand(game) {
    const notOut = (p) => !p.out;
    const left = alive(game).length;
    if (game.hand === 0) {
      game.levelTarget = lapHands(left);
    } else if (game.levelHands >= game.levelTarget) {
      game.sb *= 2;
      game.levelHands = 0;
      game.levelTarget = lapHands(left);
    }
    game.hand++;
    game.levelHands++;
    game.players.forEach((p) => {
      p.bet = 0;
      p.total = 0;
      p.folded = p.out;
      p.allIn = false;
      p.acted = false;
      p.actedAt = 0;
      p.last = "";
      p.startStack = p.stack;
    });
    // Testa a testa il mazziere è chi era grande buio: così nessuno lo paga due volte di fila
    const lastBig = game.players[game.bbSeat];
    if (game.btn < 0) game.btn = randomInt(game.players.length);
    else if (left === 2 && lastBig && !lastBig.out) game.btn = game.bbSeat;
    else game.btn = nextSeat(game, game.btn, notOut);
    game.sbSeat = left === 2 ? game.btn : nextSeat(game, game.btn, notOut);
    game.bbSeat = nextSeat(game, game.sbSeat, notOut);
    putChips(game.players[game.sbSeat], game.sb);
    putChips(game.players[game.bbSeat], game.sb * 2);
    game.players[game.sbSeat].last = "PICCOLO BUIO";
    game.players[game.bbSeat].last = "GRANDE BUIO";
    game.board = [];
    game.currentBet = game.sb * 2;
    game.lastRaise = game.sb * 2;
    game.reveal = false;
    game.result = null;

    const secret = { deck: newDeck(), holes: {} };
    for (let round = 0; round < 2; round++) {
      let seat = game.btn;
      for (let i = 0; i < left; i++) {
        seat = nextSeat(game, seat, notOut);
        const id = game.players[seat].id;
        (secret.holes[id] = secret.holes[id] || []).push(secret.deck.pop());
      }
    }
    giveTurn(game, game.bbSeat);
    return secret;
  }

  // Quanto deve avere davanti p per restare. Se gli altri sono tutti all-in basta pareggiare
  // la loro puntata vera, anche se è più bassa del grande buio.
  function targetBet(game, p) {
    const rivals = inHand(game).filter((q) => q !== p);
    if (rivals.some((q) => !q.allIn)) return game.currentBet;
    return Math.max(0, ...rivals.map((q) => q.bet));
  }

  function mustAct(game, p) {
    if (p.out || p.folded || p.allIn) return false;
    if (p.bet < targetBet(game, p)) return true;
    return !p.acted && canBet(game).length > 1;
  }

  function giveTurn(game, from) {
    game.turn = nextSeat(game, from, (p) => mustAct(game, p));
    if (game.turn >= 0) {
      game.phase = "bet";
      return;
    }
    // Giro finito: la parte di puntata che nessuno ha visto torna indietro
    game.phase = "between";
    const bets = game.players.map((p) => p.bet).sort((a, b) => b - a);
    const top = game.players.find((p) => p.bet === bets[0]);
    if (bets[0] > bets[1]) {
      const extra = bets[0] - bets[1];
      top.bet -= extra;
      top.total -= extra;
      top.stack += extra;
      if (top.stack > 0) top.allIn = false;
    }
    if (canBet(game).length < 2 && inHand(game).length > 1) game.reveal = true;
  }

  // Mosse permesse a chi è di turno
  function legal(game) {
    const p = game.players[game.turn];
    if (game.phase !== "bet" || !p) return null;
    const toCall = Math.min(p.stack, Math.max(0, targetBet(game, p) - p.bet));
    const rivalsCanAct = canBet(game).some((q) => q !== p);
    // Un all-in più piccolo del rilancio minimo non riapre le puntate a chi ha già parlato
    const reopened = !p.acted || game.currentBet - p.actedAt >= game.lastRaise;
    const maxTo = p.bet + p.stack;
    const canRaise = rivalsCanAct && reopened && maxTo > game.currentBet;
    return {
      toCall,
      canCheck: toCall === 0,
      canRaise,
      minTo: Math.min(maxTo, game.currentBet + game.lastRaise),
      maxTo
    };
  }

  // type: "fold" | "call" (anche check) | "raise" (amount = puntata totale davanti a sé)
  function act(game, type, amount = 0) {
    const rules = legal(game);
    if (!rules) return false;
    const seat = game.turn;
    const p = game.players[seat];
    if (type === "fold") {
      p.folded = true;
      p.last = "PASSA";
    } else if (type === "raise" && rules.canRaise) {
      const wanted = Math.round((Number(amount) || 0) / CHIP) * CHIP;
      const to = Math.max(rules.minTo, Math.min(rules.maxTo, wanted));
      const opening = game.currentBet === 0;
      const raise = to - game.currentBet;
      putChips(p, to - p.bet);
      if (raise >= game.lastRaise) game.lastRaise = raise;
      game.currentBet = to;
      p.last = p.allIn ? "ALL IN" : opening ? "PUNTA" : "RILANCIA";
    } else if (type === "call" || type === "raise") {
      putChips(p, rules.toCall);
      p.last = p.allIn ? "ALL IN" : rules.canCheck ? "CHECK" : "VEDE";
    } else {
      return false;
    }
    p.acted = true;
    p.actedAt = game.currentBet;
    if (inHand(game).length === 1) {
      game.turn = -1;
      finishHand(game, null);
    } else {
      giveTurn(game, seat);
    }
    return true;
  }

  // Dopo la fine di un giro: gira le carte sul tavolo oppure va allo scontro finale
  function advance(game, secret) {
    if (game.phase !== "between") return;
    if (game.board.length === 5) {
      finishHand(game, secret);
      return;
    }
    const n = game.board.length === 0 ? 3 : 1;
    secret.deck.pop(); // si scarta una carta, come al tavolo vero
    for (let i = 0; i < n; i++) game.board.push(secret.deck.pop());
    game.players.forEach((p) => {
      p.bet = 0;
      p.acted = false;
      p.actedAt = 0;
      if (!p.folded && !p.allIn) p.last = "";
    });
    game.currentBet = 0;
    game.lastRaise = game.sb * 2;
    giveTurn(game, game.btn);
  }

  // Piatto principale e piatti laterali: [{ amount, ids }]
  function getPots(game) {
    const live = inHand(game);
    const levels = [...new Set(live.map((p) => p.total))].filter((t) => t > 0).sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    levels.forEach((level, i) => {
      const cap = i === levels.length - 1 ? Infinity : level;
      const amount = game.players.reduce((sum, p) => sum + Math.max(0, Math.min(p.total, cap) - prev), 0);
      const ids = live.filter((p) => p.total >= level).map((p) => p.id);
      const same = pots[pots.length - 1];
      if (same && same.ids.length === ids.length) same.amount += amount;
      else pots.push({ amount, ids });
      prev = level;
    });
    return pots;
  }

  function finishHand(game, secret) {
    // Chi ha puntato più di tutti gli altri si riprende la parte che nessuno ha visto
    const totals = game.players.map((p) => p.total).sort((a, b) => b - a);
    const top = game.players.find((p) => p.total === totals[0]);
    if (totals[0] > totals[1]) {
      top.stack += totals[0] - totals[1];
      top.total = totals[1];
      top.bet = Math.min(top.bet, top.total);
    }
    const live = inHand(game);
    const score = {};
    const names = {};
    const best = {};
    if (secret) {
      live.forEach((p) => {
        const cards = [...secret.holes[p.id], ...game.board];
        score[p.id] = evaluate(cards);
        names[p.id] = handName(cards);
        best[p.id] = bestFive(cards);
      });
    }
    const gains = {};
    const pots = getPots(game).map((pot) => {
      let winners = pot.ids;
      if (secret) {
        const max = Math.max(...pot.ids.map((id) => score[id]));
        winners = pot.ids.filter((id) => score[id] === max);
      }
      // Le fiches che avanzano dalla divisione vanno ai primi dopo il mazziere
      const n = game.players.length;
      const seatOf = (id) => (game.players.findIndex((p) => p.id === id) - game.btn - 1 + n) % n;
      winners.sort((a, b) => seatOf(a) - seatOf(b));
      const share = Math.floor(pot.amount / winners.length / CHIP) * CHIP;
      let rest = pot.amount - share * winners.length;
      winners.forEach((id) => {
        const plus = Math.min(rest, CHIP);
        rest -= plus;
        gains[id] = (gains[id] || 0) + share + plus;
      });
      return { amount: pot.amount, winners };
    });
    game.players.forEach((p) => {
      p.stack += gains[p.id] || 0;
      p.bet = 0;
      p.total = 0;
    });
    game.result = { pots, gains, names, best, showdown: Boolean(secret) };
    if (secret) game.reveal = true;
    game.turn = -1;
    game.currentBet = 0;

    // Chi è rimasto senza fiches è fuori; se escono insieme, sta davanti chi ne aveva di più
    const busted = game.players.filter((p) => !p.out && p.stack === 0);
    const leftAfter = alive(game).length - busted.length;
    busted.forEach((p) => {
      p.out = true;
      p.place = leftAfter + 1 + busted.filter((q) => q.startStack > p.startStack).length;
      p.last = "FUORI";
    });
    game.phase = "over";
    if (leftAfter === 1) {
      alive(game)[0].place = 1;
      game.phase = "done";
    }
  }

  // Mano annullata (il telefono che dava le carte è sparito): ognuno si riprende le sue fiches
  function voidHand(game) {
    if (game.phase === "over" || game.phase === "done") return;
    game.players.forEach((p) => {
      p.stack += p.total;
      p.bet = 0;
      p.total = 0;
      p.allIn = false;
      p.last = "";
    });
    game.board = [];
    game.turn = -1;
    game.reveal = false;
    game.result = null;
    game.levelHands = Math.max(0, game.levelHands - 1);
    game.phase = "over";
  }

  // ----------------------------------------
  // 4. AVVERSARI DEL COMPUTER
  // Vedono solo le proprie carte e quelle sul tavolo, come tutti.
  // ----------------------------------------
  // prudente: quanto deve essere buona la mano; aggressivo: quanto rilancia; bluff: quanto ci prova
  const STYLES = {
    nick: { prudente: 1.0, aggressivo: 0.5, bluff: 0.10 },
    pippo: { prudente: 1.12, aggressivo: 0.35, bluff: 0.05 },
    crose: { prudente: 1.05, aggressivo: 0.6, bluff: 0.08 },
    albi: { prudente: 0.92, aggressivo: 0.4, bluff: 0.12 },
    face: { prudente: 0.88, aggressivo: 0.65, bluff: 0.18 },
    ema: { prudente: 1.0, aggressivo: 0.45, bluff: 0.08 },
    cri: { prudente: 0.95, aggressivo: 0.75, bluff: 0.14 }
  };

  // Probabilità di vincere contro carte a caso, giocando tante mani finte
  function equity(hole, board, rivals, rounds = 160) {
    const known = new Set([...hole, ...board]);
    const rest = [];
    for (let c = 0; c < 52; c++) if (!known.has(c)) rest.push(c);
    const need = 5 - board.length + rivals * 2;
    let won = 0;
    for (let i = 0; i < rounds; i++) {
      for (let k = 0; k < need; k++) {
        const j = k + Math.floor(Math.random() * (rest.length - k));
        const swap = rest[k];
        rest[k] = rest[j];
        rest[j] = swap;
      }
      const table = board.concat(rest.slice(0, 5 - board.length));
      const mine = evaluate(hole.concat(table));
      let ties = 1;
      let lost = false;
      for (let r = 0; r < rivals && !lost; r++) {
        const at = 5 - board.length + r * 2;
        const other = evaluate([rest[at], rest[at + 1], ...table]);
        if (other > mine) lost = true;
        else if (other === mine) ties++;
      }
      if (!lost) won += 1 / ties;
    }
    return won / rounds;
  }

  function botMove(game, hole) {
    const rules = legal(game);
    const p = game.players[game.turn];
    const style = STYLES[p.id] || STYLES.nick;
    const rivals = inHand(game).length - 1;
    const pot = game.players.reduce((sum, q) => sum + q.total, 0);
    const big = game.sb * 2;
    const chance = equity(hole, game.board, rivals);
    const luck = Math.random();
    const raiseTo = (to) => {
      const target = Math.max(rules.minTo, to);
      // Se metterebbe quasi tutto, tanto vale andare all-in
      return { type: "raise", amount: target > rules.maxTo * 0.7 ? rules.maxTo : target };
    };
    // 1 = mano nella media per quanti sono rimasti
    const strength = chance * (rivals + 1);

    // Poche fiches: o tutto o niente
    if (game.board.length === 0 && p.stack + p.bet <= big * 8 && rules.toCall > 0) {
      if (strength > 1.22 * style.prudente || rules.toCall <= big / 4) {
        return rules.canRaise ? { type: "raise", amount: rules.maxTo } : { type: "call" };
      }
      return { type: "fold" };
    }

    if (rules.canCheck) {
      const wantsBet = strength > 1.45 * style.prudente && luck < style.aggressivo + 0.25;
      const bluffs = rivals <= 2 && luck < style.bluff;
      if (rules.canRaise && (wantsBet || bluffs)) {
        const size = pot * (0.4 + Math.random() * 0.4);
        return raiseTo(game.currentBet + Math.max(big, size));
      }
      return { type: "call" };
    }

    // Chi punta forte di solito ha qualcosa: più è cara, più serve una mano vera
    const price = rules.toCall / (pot + rules.toCall);
    const pressure = Math.min(0.16, (rules.toCall / (p.stack + rules.toCall)) * 0.22);
    const needed = (price + pressure) * style.prudente;
    if (rules.canRaise && strength > 1.75 * style.prudente && chance > needed + 0.1 && luck < style.aggressivo) {
      return raiseTo(game.currentBet + Math.max(game.lastRaise, (pot + rules.toCall) * (0.5 + Math.random() * 0.4)));
    }
    if (rules.canRaise && rivals === 1 && luck > 1 - style.bluff * 0.4 && rules.toCall < p.stack / 5) {
      return raiseTo(game.currentBet + Math.max(game.lastRaise, pot * 0.7));
    }
    const cheap = game.board.length === 0 && rules.toCall <= big && strength > 0.86 * style.prudente;
    return chance > needed || cheap ? { type: "call" } : { type: "fold" };
  }

  window.POKER = {
    START_STACK, STACKS, CHIP, CATEGORY,
    newGame, startHand, legal, act, advance, voidHand, getPots, lapHands,
    evaluate, bestFive, handName, equity, botMove,
    alive, inHand
  };
})();
