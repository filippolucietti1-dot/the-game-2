// ==========================================
// EXTRA/BANKROLL_RETE.JS - Bankroll online: tavolo, posti e mosse nella stanza
// Come il poker e la bisca: un solo telefono fa andare avanti la partita e la pubblica,
// gli altri la guardano e mandano le loro mosse. Se quel telefono sparisce, un altro prende il suo posto.
// Qui non ci sono carte coperte, quindi non serve cifrare niente.
// ==========================================
(function () {
  if (!window.ONLINE) return;

  const IDS = ["nick", "pippo", "crose", "albi", "face", "ema", "cri"];
  const SEAT_BEAT_MS = 5000;           // "sono ancora al tavolo"
  const SEAT_GONE_MS = 15000;          // senza notizie per questo tempo il telefono non c'è più
  const MUTE_MS = 17000;               // i miei battiti tornano indietro ogni 5 secondi: se non arrivano il filo è caduto
  const OLD_TABLE_MS = 10 * 60 * 1000; // una partita ferma da più tempo non si riprende

  const now = () => performance.now();

  // room: { code, session, url } di ONLINE.getRoom()
  // on.view(vista)   guardo la partita di un altro
  // on.host(vecchia) da adesso la faccio andare avanti io (vecchia = dov'era rimasta, o null)
  // on.move(chi, m)  mossa di un altro (solo se la faccio andare avanti io)
  // on.left(chi)     qualcuno si è alzato (solo se la faccio andare avanti io)
  // on.seats()       è cambiato chi è seduto
  // on.fail(errore)  il tavolo non risponde
  function join(room, me, on) {
    const n = {
      seats: {}, table: null, stream: null, clock: 0, hosting: false, epoch: 0, count: 0, out: null,
      sending: false, again: false, refused: 0, orphanAt: 0, checking: false, ready: false, gone: false,
      lastSeats: "", timers: [], heardAt: 0
    };
    const base = `${room.url}/bankroll`;
    // POST che vale come PUT: il browser non deve chiedere prima il permesso e la mossa arriva subito
    const put = (path, body) =>
      ONLINE.request(`${base}/${path}.json?x-http-method-override=PUT`, { method: "POST", body: JSON.stringify(body) });

    const alive = (id) => id === me || Boolean(n.seats[id] && now() - n.seats[id].seenAt < SEAT_GONE_MS);
    const humans = () => IDS.filter(alive);

    async function sendSeat() {
      const saved = await put(`posti/${me}`, { s: room.session, t: { ".sv": "timestamp" } });
      // L'orologio del telefono può essere sbagliato: vale quello del database
      if (saved && saved.t) n.clock = saved.t - Date.now();
    }

    // Una scrittura alla volta: se intanto il tavolo è cambiato, parte subito l'ultima versione
    async function send() {
      if (n.gone || !n.hosting || !n.out) return;
      if (n.sending) {
        n.again = true;
        return;
      }
      n.sending = true;
      n.again = false;
      n.count++;
      let retry = 0;
      try {
        await put("tavolo", { s: room.session, e: n.epoch, n: n.count, d: JSON.stringify(n.out), t: { ".sv": "timestamp" } });
        n.refused = 0;
      } catch (err) {
        if (err.status === 401) {
          // Un altro telefono ha preso il posto, oppure la scrittura di prima era arrivata lo stesso
          n.refused++;
          if (n.refused > 4) on.fail(err);
          else await reload().catch(() => {});
        }
        retry = 1200;
        n.again = true;
      }
      n.sending = false;
      if (n.gone || !n.hosting || !n.again) return;
      setTimeout(send, retry);
    }

    function publish(view) {
      n.out = view;
      send();
    }

    function readSeat(id, p) {
      if (!p || typeof p.s !== "string") {
        delete n.seats[id];
        return;
      }
      const old = n.seats[id];
      const age = Math.max(0, Date.now() + n.clock - p.t);
      n.seats[id] = { s: p.s, seenAt: now() - age, move: old && old.s === p.s ? old.move : "" };
    }

    // Tutti i posti insieme. Chi non c'è più si è alzato mentre non sentivo: se la partita è mia va detto
    function readSeats(all) {
      const before = IDS.filter((id) => id !== me && n.seats[id]);
      IDS.forEach((id) => readSeat(id, all[id]));
      if (n.hosting) before.filter((id) => !n.seats[id]).forEach((id) => on.left(id));
    }

    function readTable(table) {
      if (!table || typeof table.d !== "string") return;
      if (n.hosting) {
        if (table.s === room.session || table.e <= n.epoch) return;
        n.hosting = false; // un altro ha preso il posto
      }
      if (n.table && (table.e < n.table.e || (table.e === n.table.e && table.n <= n.table.n))) return;
      let view;
      try {
        view = JSON.parse(table.d);
      } catch (err) {
        return;
      }
      n.table = table;
      n.orphanAt = 0;
      on.view(view);
    }

    function readMove(id, m) {
      if (!n.hosting || !m || !n.seats[id] || n.seats[id].s !== m.s) return;
      const key = `${m.g}|${m.a}|${m.v}`;
      if (n.seats[id].move === key) return;
      n.seats[id].move = key;
      on.move(id, m);
    }

    // Legge tutto il tavolo da capo e decide: guardo quello di un altro o lo faccio andare avanti io?
    async function reload() {
      const all = (await ONLINE.request(`${base}.json`)) || {};
      if (n.gone) return;
      readSeats(all.posti || {});
      const table = all.tavolo;
      if (table && n.hosting && table.s === room.session && table.e === n.epoch) {
        n.count = Math.max(n.count, table.n);
        return;
      }
      const owner = table && table.s !== room.session && IDS.find((id) => n.seats[id] && n.seats[id].s === table.s && alive(id));
      if (owner) {
        n.hosting = false;
        readTable(table);
        return;
      }
      // Nessuno lo fa andare avanti: lo faccio io. Se un altro mi anticipa, il database rifiuta la mia scrittura
      let old = null;
      if (table && Date.now() + n.clock - table.t < OLD_TABLE_MS) {
        try { old = JSON.parse(table.d); } catch (err) {}
      }
      n.hosting = true;
      n.epoch = (table ? table.e : 0) + 1;
      n.count = 0;
      n.table = null;
      n.orphanAt = 0;
      on.host(old);
    }

    function onData(e) {
      n.heardAt = now();
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch (err) {
        return;
      }
      if (n.gone || !msg || typeof msg.path !== "string") return;
      const [kind, id] = msg.path.split("/").filter(Boolean);
      if (!kind) {
        const all = msg.data || {};
        if (all.tavolo) readTable(all.tavolo);
        readSeats(all.posti || {});
        Object.entries(all.mosse || {}).forEach(([who, m]) => readMove(who, m));
      } else if (kind === "tavolo") {
        if (msg.data) readTable(msg.data);
      } else if (kind === "mosse" && id) {
        readMove(id, msg.data);
      } else if (kind === "posti" && IDS.includes(id)) {
        const sat = Boolean(n.seats[id]);
        readSeat(id, msg.data);
        // Il posto cancellato vuol dire che si è alzato apposta (un telefono bloccato resta lì)
        if (sat && !msg.data && id !== me && n.hosting) on.left(id);
        pulse();
      }
    }

    function openStream() {
      if (n.stream) n.stream.close();
      const es = new EventSource(`${base}.json`);
      n.stream = es;
      n.heardAt = now();
      es.addEventListener("put", onData);
      es.addEventListener("patch", onData);
      es.onerror = () => {
        if (!n.gone && n.stream === es && es.readyState === EventSource.CLOSED) {
          setTimeout(() => { if (!n.gone && n.stream === es) openStream(); }, 2500);
        }
      };
    }

    // Ogni secondo: chi c'è ancora? E chi fa andare avanti la partita?
    function pulse() {
      if (n.gone || !n.ready) return;
      // Cambiando rete il filo può restare muto senza nessun errore: se ne apre un altro
      if (now() - n.heardAt > MUTE_MS) openStream();
      const who = humans().join();
      if (who !== n.lastSeats) {
        n.lastSeats = who;
        on.seats();
      }
      if (n.hosting) return;
      const owner = n.table && IDS.find((id) => alive(id) && n.seats[id] && n.seats[id].s === n.table.s);
      if (owner) {
        n.orphanAt = 0;
        return;
      }
      if (!n.orphanAt) n.orphanAt = now();
      // Un po' per volta, così non lo prendono tutti insieme
      const rank = humans().indexOf(me);
      if (now() - n.orphanAt > 700 + rank * 1800 && !n.checking) {
        n.checking = true;
        reload().catch(() => {}).finally(() => {
          n.checking = false;
          n.orphanAt = 0;
        });
      }
    }

    // Mossa mia da mandare a chi fa andare avanti la partita
    async function move(turn, type, v) {
      for (let i = 0; i < 4 && !n.gone; i++) {
        try {
          await put(`mosse/${me}`, { s: room.session, g: turn, a: type, v });
          return true;
        } catch (err) {
          await new Promise((ok) => setTimeout(ok, 700));
        }
      }
      return false;
    }

    // Mi alzo. Se facevo andare avanti io la partita lascio l'ultima versione, poi il posto
    function leave(lastView) {
      if (n.gone) return;
      n.gone = true;
      n.timers.forEach(clearInterval);
      if (n.stream) n.stream.close();
      ONLINE.setAtTable(false);
      const call = (path, opts) => {
        try {
          return fetch(`${base}/${path}.json${opts.method === "POST" ? "?x-http-method-override=PUT" : ""}`, { keepalive: true, ...opts }).catch(() => {});
        } catch (e) {
          return Promise.resolve();
        }
      };
      const others = humans().some((id) => id !== me);
      const last = n.hosting && lastView && others
        ? call("tavolo", { method: "POST", body: JSON.stringify({ s: room.session, e: n.epoch, n: n.count + 1, d: JSON.stringify(lastView), t: { ".sv": "timestamp" } }) })
        : Promise.resolve();
      last.then(() => {
        call(`posti/${me}`, { method: "DELETE" });
        call(`mosse/${me}`, { method: "DELETE" });
        // Ultimo ad alzarsi: sparecchia
        if (!others) call("tavolo", { method: "DELETE" });
      });
    }

    // Telefono riacceso: mi risiedo e guardo a che punto sono
    function wake() {
      if (n.gone || !n.ready) return;
      openStream();
      sendSeat().then(() => { if (!n.gone) return reload(); }).catch(() => {});
    }

    async function start() {
      await sendSeat();
      if (n.gone) return;
      ONLINE.setAtTable("bankroll");
      await reload();
      if (n.gone) return;
      n.ready = true;
      openStream();
      n.timers.push(setInterval(() => sendSeat().catch(() => {}), SEAT_BEAT_MS), setInterval(pulse, 1000));
      pulse();
    }

    start().catch((err) => { if (!n.gone) on.fail(err); });

    return { code: room.code, publish, move, leave, wake, alive, humans, seated: (id) => id === me || Boolean(n.seats[id]), isHost: () => n.hosting, isReady: () => n.ready };
  }

  window.BANKROLL_RETE = { join };
})();
