// ==========================================
// EXTRA/LEADERBOARD.JS - Classifiche Online Arcade 16-Bit (Firebase REST)
// Supporta: Basket 45s, Basket 10 Tiri, Saloon Vedelago, DJ Set Reggae, Speedrun Boss
// + Importazione automatica dei record passati salvati in locale
// ==========================================
(function () {
  // 1. INCOLLA QUI L'URL DEL TUO FIREBASE REALTIME DATABASE (senza "/" finale)
  // VERSIONE 2: classifiche online spente, per non mescolare i punteggi con quelli della versione 1.
  // Per accenderle, metti qui l'URL di un database separato.
  const DB_URL = "TUO-PROGETTO".replace(/\/+$/, "");

  const NICK_KEY = "the_game_lb_nick_v1";
  const SYNCED_KEY = "the_game_lb_legacy_synced_v1";
  const CACHE_TTL_MS = 20000;
  const MAX_SCORE = 999999;

  // sort: "desc" = punteggio più alto vince; "asc" = tempo minore (secondi) vince
  const GAMES = [
    {
      id: "basket_45",
      flag: "basket_best_45",
      sort: "desc",
      title: "CAMPETTO NOI • 45s",
      short: "BASKET 45s",
      accent: "#ff9f1c",
      bgTop: "#1a1328",
      bgBot: "#2c1b2e"
    },
    {
      id: "basket_10",
      flag: "basket_best_10",
      sort: "desc",
      title: "CAMPETTO NOI • 10 TIRI",
      short: "BASKET 10T",
      accent: "#ffd166",
      bgTop: "#17172a",
      bgBot: "#292238"
    },
    {
      id: "saloon",
      flag: "saloon_best_score",
      sort: "desc",
      title: "SALOON DI VEDELAGO",
      short: "SALOON",
      accent: "#e76f51",
      bgTop: "#1e110d",
      bgBot: "#331c13"
    },
    {
      id: "reggae",
      flag: "reggae_best_score",
      sort: "desc",
      title: "DJ SET • CASETTA RIESE",
      short: "REGGAE DJ",
      accent: "#06d6a0",
      bgTop: "#0e1918",
      bgBot: "#1b1428"
    },
    {
      id: "boss_speedrun",
      flag: "boss_best_time_sec",
      sort: "asc",
      title: "SPEEDRUN • BOSS FINALE",
      short: "BOSS RUN",
      accent: "#c77dff",
      bgTop: "#140824",
      bgBot: "#280e46"
    }
  ];

  const cache = {};
  GAMES.forEach((gm) => {
    cache[gm.id] = { entries: [], fetchedAt: 0, loading: false, pendingForce: false, error: null };
  });

  window.LEADERBOARD_TYPING = false;
  let promptedLegacyThisSession = false;

  const bgStars = Array.from({ length: 30 }, (_, i) => ({
    x: (i * 83 + 17) % 480,
    y: (i * 47 + 13) % 288,
    s: i % 4 === 0 ? 2 : 1,
    spd: 1.5 + (i % 4)
  }));

  function getGameMeta(gameId) {
    return GAMES.find((x) => x.id === gameId) || GAMES[0];
  }

  function isTimeGame(gameId) {
    return getGameMeta(gameId).sort === "asc";
  }

  function formatValue(gameId, rawVal) {
    const n = Math.max(0, Math.floor(Number(rawVal) || 0));
    if (!isTimeGame(gameId)) return `${n} PT`;
    const mins = Math.floor(n / 60);
    const secs = String(n % 60).padStart(2, "0");
    return mins > 0 ? `${mins}m ${secs}s` : `${n}s`;
  }

  function isBetter(gameId, candidate, currentBest) {
    const c = Math.floor(Number(candidate) || 0);
    if (c <= 0 || c > MAX_SCORE) return false;
    const cur = Math.floor(Number(currentBest) || 0);
    if (cur <= 0) return true;
    return isTimeGame(gameId) ? c < cur : c > cur;
  }

  function isConfigured() {
    return Boolean(DB_URL && !DB_URL.includes("TUO-PROGETTO"));
  }

  function sanitizeDisplayName(raw) {
    const clean = String(raw || "")
      .trim()
      .replace(/[^a-zA-Z0-9àèéìòùÀÈÉÌÒÙ _-]/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 10);
    // Richiede almeno una lettera o una cifra per evitare collisioni su "player"
    if (!/[a-zA-Z0-9àèéìòùÀÈÉÌÒÙ]/.test(clean)) return "";
    return clean;
  }

  function toPlayerKey(name) {
    const clean = String(name || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 12);
    return clean || "player";
  }

  function getPlayerName() {
    try {
      return sanitizeDisplayName(localStorage.getItem(NICK_KEY) || "");
    } catch (e) {
      return "";
    }
  }

  function setPlayerName(raw) {
    const clean = sanitizeDisplayName(raw);
    if (!clean) return "";
    try {
      localStorage.setItem(NICK_KEY, clean);
    } catch (e) {}
    return clean;
  }

  function getLocalBest(gameId) {
    const gm = GAMES.find((x) => x.id === gameId);
    if (!gm || !gm.flag) return 0;
    let val = 0;
    if (typeof state !== "undefined" && state && state.flags) {
      val = Number(state.flags[gm.flag] || 0);
    } else if (typeof g !== "undefined" && typeof g.getFlag === "function") {
      val = Number(g.getFlag(gm.flag) || 0);
    }
    return Number.isFinite(val) ? Math.floor(val) : 0;
  }

  function countLocalRecords() {
    return GAMES.reduce((acc, gm) => acc + (getLocalBest(gm.id) > 0 ? 1 : 0), 0);
  }

  // ----------------------------------------
  // 2. LETTURA, INVIO & SYNC RECORD PASSATI (FIREBASE REST)
  // ----------------------------------------
  async function fetchBoard(gameId, force = false) {
    const slot = cache[gameId];
    if (!slot) return [];

    if (!isConfigured()) {
      slot.error = "Spenta nella versione 2";
      return [];
    }

    const now = Date.now();
    if (!force && slot.entries.length > 0 && now - slot.fetchedAt < CACHE_TTL_MS) {
      return slot.entries;
    }
    if (slot.loading) {
      if (force) slot.pendingForce = true;
      return slot.entries;
    }

    slot.loading = true;
    slot.pendingForce = false;
    slot.error = null;

    try {
      const res = await fetch(`${DB_URL}/scores/${gameId}.json`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const list = [];
      if (data && typeof data === "object") {
        Object.keys(data).forEach((key) => {
          const item = data[key];
          if (item && typeof item.score === "number" && item.score > 0 && item.name) {
            list.push({
              key,
              name: String(item.name).slice(0, 10),
              score: Math.floor(item.score),
              updatedAt: Number(item.updatedAt || 0)
            });
          }
        });
      }

      const asc = isTimeGame(gameId);
      list.sort((a, b) => (asc ? (a.score - b.score) : (b.score - a.score)) || (a.updatedAt - b.updatedAt));
      slot.entries = list;
      slot.fetchedAt = Date.now();
      slot.error = null;
      return list;
    } catch (err) {
      console.error("[LEADERBOARD] Errore fetch:", err);
      slot.error = err && err.message && err.message.startsWith("HTTP") ? err.message : "Offline";
      return slot.entries;
    } finally {
      slot.loading = false;
      if (slot.pendingForce) {
        slot.pendingForce = false;
        return fetchBoard(gameId, true);
      }
    }
  }

    async function pushScore(gameId, score, playerName, opts = {}) {
    const gm = GAMES.find((x) => x.id === gameId);
    const cleanScore = Math.floor(Number(score) || 0);
    if (!gm || cleanScore <= 0 || cleanScore > MAX_SCORE || !isConfigured()) return "error";

    const key = toPlayerKey(playerName);
    const url = `${DB_URL}/scores/${gameId}/${key}.json`;

    try {
      const curRes = await fetch(url, { cache: "no-store" });
      if (curRes.ok) {
        const cur = await curRes.json();
        if (cur && typeof cur.score === "number" && cur.score > 0 && !isBetter(gameId, cleanScore, cur.score)) {
          await fetchBoard(gameId, true);
          return "skipped";
        }
      }

      const putRes = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playerName,
          score: cleanScore,
          updatedAt: Date.now()
        })
      });

      if (!putRes.ok) throw new Error(`HTTP ${putRes.status}`);

      const updated = await fetchBoard(gameId, true);
      if (!opts.silent && window.UI_PLUS && typeof UI_PLUS.toast === "function") {
        const rank = updated.findIndex((e) => e.key === key) + 1;
        const formatted = formatValue(gameId, cleanScore);
        const msg = rank === 1
          ? `👑 #1 IN CLASSIFICA (${gm.short}): ${formatted}!`
          : `Record online salvato (#${rank}): ${formatted}!`;
        UI_PLUS.toast(msg, { icon: "🏆", tone: rank === 1 ? "gold" : "green", duration: 2800 });
      }
      return "saved";
    } catch (err) {
      await fetchBoard(gameId, true);
      return "error";
    }
  }

  async function syncLocalRecords(playerName, opts = {}) {
    const name = sanitizeDisplayName(playerName || getPlayerName());
    if (!name || !isConfigured()) return 0;

    let uploaded = 0;
    let hadError = false;
    for (const gm of GAMES) {
      if (opts.skipGameId && gm.id === opts.skipGameId) continue;
      const best = getLocalBest(gm.id);
      if (best > 0) {
        const res = await pushScore(gm.id, best, name, { silent: true });
        if (res === "saved") uploaded++;
        else if (res === "error") hadError = true;
      }
    }

    if (!hadError) {
      try {
        localStorage.setItem(SYNCED_KEY, "1");
      } catch (e) {}
    }

    if (opts.notify && uploaded > 0 && window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      const lbl = uploaded === 1
        ? "1 record passato caricato in classifica!"
        : `${uploaded} record passati caricati in classifica!`;
      UI_PLUS.toast(lbl, { icon: "🏆", tone: "green", duration: 2800 });
    }
    return uploaded;
  }


  function submit(gameId, score) {
    const matchScore = Math.floor(Number(score) || 0);

    if (!isConfigured()) {
      fetchBoard(gameId, true);
      return;
    }

    const existingName = getPlayerName();
    if (existingName) {
      if (matchScore > 0) {
        pushScore(gameId, matchScore, existingName);
      } else {
        fetchBoard(gameId, true);
      }
      return;
    }

    fetchBoard(gameId, true);

    const localBest = getLocalBest(gameId);
    const firstTimeBest = matchScore > 0 && localBest > 0
      ? (isTimeGame(gameId) ? Math.min(matchScore, localBest) : Math.max(matchScore, localBest))
      : Math.max(matchScore, localBest);
    if (firstTimeBest <= 0) return;

    const legacyCount = countLocalRecords();
    const formatted = formatValue(gameId, firstTimeBest);
    const sub = legacyCount > 1
      ? `Record: ${formatted}! Metti il tuo nome (carico anche i vecchi record):`
      : `Nuovo risultato: ${formatted}! Come ti chiami?`;

    // Si apre prima che scada resultsLockT (0.45s) così non parte una nuova partita sotto
    setTimeout(() => {
      askNickname(async (chosen) => {
        if (!chosen) return;
                const firstRes = await pushScore(gameId, firstTimeBest, chosen);
        if (firstRes !== "error") {
          await syncLocalRecords(chosen, { skipGameId: gameId, notify: false });
        }

      }, sub);
    }, 120);
  }

  window.addEventListener("load", () => {
    setTimeout(() => {
      const name = getPlayerName();
      if (!name || !isConfigured() || countLocalRecords() === 0) return;
      let already = false;
      try { already = localStorage.getItem(SYNCED_KEY) === "1"; } catch (e) {}
      if (!already) {
        syncLocalRecords(name, { notify: false });
      }
    }, 1200);
  });

  // ----------------------------------------
  // 3. HELPER GRAFICI PIXEL-ART (CORONA, MEDAGLIE, TROFEO, BOTTONI)
  // ----------------------------------------
  function drawPixelCrown(c, x, y, now = 0) {
    const bob = now ? Math.round(Math.sin(now / 260) * 0.8) : 0;
    const cy = Math.round(y + bob);
    c.fillStyle = "#11111e";
    c.fillRect(x, cy + 2, 11, 7);
    c.fillStyle = "#ffd166";
    c.fillRect(x + 1, cy + 3, 9, 5);
    c.fillRect(x + 1, cy + 1, 2, 3);
    c.fillRect(x + 4, cy, 3, 4);
    c.fillRect(x + 8, cy + 1, 2, 3);
    c.fillStyle = "#ef476f";
    c.fillRect(x + 5, cy + 5, 1, 2);
    c.fillStyle = "#ffffff";
    c.fillRect(x + 2, cy + 4, 1, 2);
  }

  function drawPixelMedal(c, x, y, rankIdx, now = 0) {
    if (rankIdx === 0) {
      drawPixelCrown(c, x, y - 1, now);
      return;
    }
    const palette = rankIdx === 1
      ? { rim: "#94a3b8", main: "#e2e8f0", hi: "#ffffff", rib: "#3a86ff" }
      : { rim: "#8d5524", main: "#f4a261", hi: "#ffd166", rib: "#e63946" };

    c.fillStyle = palette.rib;
    c.fillRect(x + 3, y, 2, 3);
    c.fillRect(x + 6, y, 2, 3);
    c.fillStyle = "#11111e";
    c.fillRect(x + 2, y + 2, 7, 7);
    c.fillStyle = palette.rim;
    c.fillRect(x + 3, y + 3, 5, 5);
    c.fillStyle = palette.main;
    c.fillRect(x + 3, y + 3, 4, 4);
    c.fillStyle = palette.hi;
    c.fillRect(x + 4, y + 4, 1, 1);
  }

  function drawPixelTrophy(c, x, y) {
    c.fillStyle = "#ffd166";
    c.fillRect(x + 2, y + 1, 8, 5);
    c.fillRect(x, y + 2, 2, 3);
    c.fillRect(x + 10, y + 2, 2, 3);
    c.fillRect(x + 5, y + 6, 2, 3);
    c.fillRect(x + 3, y + 9, 6, 2);
    c.fillStyle = "#ffffff";
    c.fillRect(x + 3, y + 2, 2, 3);
  }

  function drawSparkle(c, x, y, now, seed = 0) {
    if (Math.floor(now / 240 + seed) % 3 !== 0) return;
    c.fillStyle = "#ffffff";
    c.fillRect(x, y - 2, 1, 5);
    c.fillRect(x - 2, y, 5, 1);
  }

  function drawPixelButton(c, x, y, w, h, label, bg, hi, shadow, textCol, hover = false) {
    c.fillStyle = "#080912";
    c.fillRect(x, y + 2, w, h);
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    c.fillStyle = hi;
    c.fillRect(x + 1, y + 1, w - 2, 2);
    c.fillStyle = shadow;
    c.fillRect(x + 1, y + h - 3, w - 2, 2);
    c.strokeStyle = hover ? "#ffffff" : "#11111e";
    c.lineWidth = hover ? 2 : 1.5;
    c.strokeRect(x, y, w, h);

    c.textAlign = "center";
    c.font = "bold 9.5px monospace";
    c.fillStyle = textCol;
    c.fillText(label, x + w / 2, y + Math.floor(h / 2) + 3.5);
  }

  function drawLoadingDots(c, cx, cy, accent, now) {
    const step = Math.floor(now / 180) % 4;
    for (let i = 0; i < 3; i++) {
      const lit = i === step;
      c.fillStyle = lit ? accent : "#33415c";
      c.fillRect(cx - 14 + i * 12, cy - 2, 6, 6);
    }
  }

  // ----------------------------------------
  // 4. MODALE RETRO PER INSERIRE IL NICKNAME (PC + iPhone + Android)
  // ----------------------------------------
  function askNickname(onDone = null, subtitle = "Inserisci il tuo nome per la classifica:") {
    const old = document.getElementById("lb-nick-modal");
    if (old) old.remove();

    window.LEADERBOARD_TYPING = true;

    const wrap = document.createElement("div");
    wrap.id = "lb-nick-modal";
        const compactMobile = window.innerHeight < 500;

    Object.assign(wrap.style, {
      position: "fixed",
      inset: "0",
      background: "rgba(6, 8, 18, 0.90)",
      zIndex: "9999",
      display: "flex",
      alignItems: compactMobile ? "flex-start" : "center",
      justifyContent: "center",
      padding: compactMobile ? "6px 10px" : "10px",
      overflowY: "auto",
      fontFamily: "monospace",
      touchAction: "auto"
    });

    const box = document.createElement("div");
    Object.assign(box.style, {
      width: "min(340px, 94vw)",
      background: "linear-gradient(180deg, #1b2038 0%, #121526 100%)",
      border: "3px solid #ffd166",
      outline: "2px solid #0b0d17",
      borderRadius: "6px",
      padding: compactMobile ? "8px 12px" : "12px 14px",
      color: "#fdfcf8",
      textAlign: "center",
      boxShadow: "0 10px 28px rgba(0,0,0,0.78), inset 0 0 0 1px rgba(255,209,102,0.25)"
    });


    box.innerHTML =
      `<div style="color:#ffd166;font-weight:bold;font-size:13px;letter-spacing:1px;margin-bottom:5px;text-shadow:1px 1px 0 #090a14;">★ CLASSIFICA COMPAGNIA ★</div>` +
      `<div style="font-size:10.5px;color:#cbd5e1;line-height:1.35;margin-bottom:9px;">${subtitle}</div>` +
      `<input id="lb-nick-input" type="text" maxlength="10" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" placeholder="Es. Nick, Crose..." ` +
        `style="width:88%;padding:6px 8px;font-family:monospace;font-size:16px;font-weight:bold;text-align:center;letter-spacing:1px;` +
        `background:#090b16;color:#06d6a0;border:2px solid #4cc9f0;border-radius:4px;outline:none;box-shadow:inset 0 2px 6px rgba(0,0,0,0.6);margin-bottom:4px;` +
        `user-select:text;-webkit-user-select:text;touch-action:auto;">` +
      `<div id="lb-nick-count" style="font-size:9px;color:#64748b;margin-bottom:9px;">Max 10 caratteri</div>` +
      `<div style="display:flex;gap:8px;justify-content:center;">` +
        `<button id="lb-nick-save" type="button" style="flex:1;padding:7px;font-family:monospace;font-weight:bold;font-size:11px;background:#06d6a0;color:#0f172a;border:2px solid #e2e8f0;border-radius:4px;box-shadow:0 2px 0 #047857;cursor:pointer;">✓ SALVA</button>` +
        `<button id="lb-nick-cancel" type="button" style="flex:1;padding:7px;font-family:monospace;font-weight:bold;font-size:11px;background:#ef476f;color:#ffffff;border:2px solid #e2e8f0;border-radius:4px;box-shadow:0 2px 0 #9f1239;cursor:pointer;">✕ ANNULLA</button>` +
      `</div>`;

    wrap.appendChild(box);
    document.body.appendChild(wrap);

    // Impedisce ai tocchi sulla modale di attivare bottoni o canvas sotto
    ["pointerdown", "touchstart"].forEach((ev) => {
      wrap.addEventListener(ev, (e) => e.stopPropagation());
    });

    const input = box.querySelector("#lb-nick-input");
    const countEl = box.querySelector("#lb-nick-count");
    const btnSave = box.querySelector("#lb-nick-save");
    const btnCancel = box.querySelector("#lb-nick-cancel");
    input.value = getPlayerName();

    function updateCounter() {
      const len = input.value.trim().length;
      countEl.textContent = `${len}/10 caratteri`;
      countEl.style.color = len > 0 ? "#94a3b8" : "#64748b";
    }
    updateCounter();
    input.addEventListener("input", updateCounter);

    function closeModal(savedName) {
      window.LEADERBOARD_TYPING = false;
      wrap.remove();
      if (typeof onDone === "function") onDone(savedName);
    }

    function confirmSave() {
      const saved = setPlayerName(input.value);
      if (!saved) {
        input.style.borderColor = "#ef476f";
        countEl.textContent = "Inserisci almeno 1 lettera o numero!";
        countEl.style.color = "#ef476f";
        input.focus();
        return;
      }
      if (typeof initAudio === "function") initAudio();
      if (typeof playBeep === "function") playBeep(784, 0.07, "triangle", 0.045);
      closeModal(saved);
    }

    btnSave.addEventListener("click", confirmSave);
    btnCancel.addEventListener("click", () => closeModal(null));

    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.code === "Enter") {
        e.preventDefault();
        confirmSave();
      } else if (e.code === "Escape") {
        e.preventDefault();
        closeModal(null);
      }
    });

    setTimeout(() => {
      input.focus();
      try { input.select(); } catch (e) {}
    }, 30);
  }

  // ----------------------------------------
  // 5. PANNELLO COMPATTATO TOP 5 PER LE SCHERMATE RISULTATI
  // ----------------------------------------
  function drawSideBoard(c, gameId, x, y, w, h) {
    const gm = getGameMeta(gameId);
    const slot = cache[gameId];
    const myName = getPlayerName();
    const myKey = toPlayerKey(myName);
    const now = performance.now();

    c.save();

    const bg = c.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, "rgba(14, 16, 30, 0.94)");
    bg.addColorStop(1, "rgba(8, 10, 20, 0.94)");
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);

    c.strokeStyle = gm.accent;
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.strokeStyle = "rgba(255, 255, 255, 0.12)";
    c.lineWidth = 1;
    c.strokeRect(x + 2, y + 2, w - 4, h - 4);

    c.fillStyle = "rgba(255, 255, 255, 0.06)";
    c.fillRect(x + 2, y + 2, w - 4, 20);
    c.fillStyle = gm.accent;
    c.fillRect(x + 2, y + 21, w - 4, 1.5);

    drawPixelTrophy(c, x + 10, y + 6);
    c.fillStyle = "#ffd166";
    c.font = "bold 10.5px monospace";
    c.textAlign = "left";
    c.fillText("TOP 5 AMICI", x + 28, y + 16);

    c.textAlign = "right";
    c.fillStyle = gm.accent;
    c.font = "bold 8.5px monospace";
    c.fillText("ONLINE", x + w - 8, y + 15);

    const listTop = y + 27;
    const footerH = 22;
    const bodyMidY = listTop + (h - 27 - footerH) / 2;

    if (!slot || (slot.loading && slot.entries.length === 0)) {
      drawLoadingDots(c, x + w / 2, bodyMidY - 8, gm.accent, now);
      c.textAlign = "center";
      c.fillStyle = "#94a3b8";
      c.font = "bold 9.5px monospace";
      c.fillText("Connessione...", x + w / 2, bodyMidY + 12);
    } else if (slot.error && slot.entries.length === 0) {
      c.textAlign = "center";
      c.fillStyle = "#ef476f";
      c.font = "bold 10px monospace";
      c.fillText(slot.error, x + w / 2, bodyMidY - 4);
      c.fillStyle = "#94a3b8";
      c.font = "bold 8.5px monospace";
      c.fillText("Record salvato in locale", x + w / 2, bodyMidY + 11);
    } else if (slot.entries.length === 0) {
      c.textAlign = "center";
      c.fillStyle = "#cbd5e1";
      c.font = "bold 10px monospace";
      c.fillText("Nessun punteggio!", x + w / 2, bodyMidY - 2);
      c.fillStyle = gm.accent;
      c.font = "bold 9px monospace";
      c.fillText("Sii il primo in cima!", x + w / 2, bodyMidY + 12);
    } else {
      const top = slot.entries.slice(0, 5);
      const rowH = 22;

      top.forEach((row, idx) => {
        const ry = listTop + idx * rowH;
        const isMe = Boolean(myName) && row.key === myKey;

        if (isMe) {
          c.fillStyle = "rgba(6, 214, 160, 0.22)";
          c.fillRect(x + 5, ry, w - 10, rowH - 3);
          c.fillStyle = "#06d6a0";
          c.fillRect(x + 5, ry, 2.5, rowH - 3);
        } else if (idx === 0) {
          c.fillStyle = "rgba(255, 209, 102, 0.14)";
          c.fillRect(x + 5, ry, w - 10, rowH - 3);
        } else if (idx === 1) {
          c.fillStyle = "rgba(226, 232, 240, 0.08)";
          c.fillRect(x + 5, ry, w - 10, rowH - 3);
        } else if (idx === 2) {
          c.fillStyle = "rgba(244, 162, 97, 0.09)";
          c.fillRect(x + 5, ry, w - 10, rowH - 3);
        }

        if (idx < 3) {
          drawPixelMedal(c, x + 9, ry + 5, idx, now);
        } else {
          c.font = "bold 10px monospace";
          c.textAlign = "center";
          c.fillStyle = "#64748b";
          c.fillText(`${idx + 1}.`, x + 15, ry + 13);
        }

        const nameCol = isMe ? "#06d6a0" : idx === 0 ? "#ffd166" : idx === 1 ? "#f1f5f9" : idx === 2 ? "#f4a261" : "#cbd5e1";
        c.font = "bold 10.5px monospace";
        c.textAlign = "left";
        c.fillStyle = nameCol;
        c.fillText(row.name, x + 25, ry + 13);

        c.textAlign = "right";
        c.fillStyle = isMe ? "#ffffff" : idx === 0 ? "#fff3b0" : "#ffd166";
        c.fillText(formatValue(gameId, row.score), x + w - 9, ry + 13);

        if (idx === 0) {
          drawSparkle(c, x + w - 6, ry + 4, now, 2);
        }
      });
    }

    const fy = y + h - footerH + 2;
    c.fillStyle = "rgba(255, 209, 102, 0.14)";
    c.fillRect(x + 5, fy, w - 10, footerH - 6);
    c.strokeStyle = "rgba(255, 209, 102, 0.45)";
    c.lineWidth = 1;
    c.strokeRect(x + 5, fy, w - 10, footerH - 6);

    c.textAlign = "center";
    c.font = "bold 8.5px monospace";
    c.fillStyle = "#ffd166";
    c.fillText(
      myName ? `✎ ${myName}  •  [N / TOCCA]` : "✎ IMPOSTA NOME [N / TOCCA]",
      x + w / 2,
      fy + 11
    );

    c.restore();
  }

  // ----------------------------------------
  // 6. OVERLAY CLASSIFICA COMPLETA 16-BIT
  // ----------------------------------------
  function openOverlay(initialGameId = "basket_45") {
    if (!window.EXTRA || typeof EXTRA.createOverlay !== "function") return;
    const overlay = EXTRA.createOverlay("leaderboardOverlay", 28);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let tabIdx = Math.max(0, GAMES.findIndex((x) => x.id === initialGameId));
    let closed = false;
    let openT = 0;
    let lastTs = performance.now();
    let hoverTarget = null;

    fetchBoard(GAMES[tabIdx].id, true);

    if (!getPlayerName() && countLocalRecords() > 0 && !promptedLegacyThisSession && isConfigured()) {
      promptedLegacyThisSession = true;
      setTimeout(() => {
        if (closed) return;
        askNickname(async (saved) => {
          if (!saved) return;
          await syncLocalRecords(saved, { notify: true });
          fetchBoard(GAMES[tabIdx].id, true);
        }, "Hai già dei record salvati! Metti il tuo nome per caricarli subito in classifica:");
      }, 120);
    }

        function openNameFlow() {
      const prevName = getPlayerName();
      const prevKey = prevName ? toPlayerKey(prevName) : "";
      askNickname(async (saved) => {
        if (!saved) return;
        if (toPlayerKey(saved) !== prevKey && countLocalRecords() > 0) {
          await syncLocalRecords(saved, { notify: true });
        }
        fetchBoard(GAMES[tabIdx].id, true);
      });
    }


    function closeBoard() {
      if (closed) return;
      closed = true;
      overlay.close();
      if (typeof playBeep === "function") playBeep(440, 0.04, "triangle", 0.035);
    }

    function selectTab(nextIdx) {
      tabIdx = (nextIdx + GAMES.length) % GAMES.length;
      if (typeof playBeep === "function") playBeep(580, 0.03, "square", 0.03);
      fetchBoard(GAMES[tabIdx].id, true);
    }

    const BTN_RECTS = [
      { x: 14,  y: 250, w: 174, h: 24 },
      { x: 196, y: 250, w: 132, h: 24 },
      { x: 336, y: 250, w: 130, h: 24 }
    ];

    function hitTest(cx, cy) {
      if (cy >= 33 && cy <= 58 && cx >= 12 && cx <= W - 12) {
        const tabW = (W - 24) / GAMES.length;
        const idx = Math.floor((cx - 12) / tabW);
        if (idx >= 0 && idx < GAMES.length) return { kind: "tab", idx };
      }
      for (let i = 0; i < BTN_RECTS.length; i++) {
        const b = BTN_RECTS[i];
        if (cx >= b.x && cx <= b.x + b.w && cy >= b.y - 2 && cy <= b.y + b.h + 2) {
          return { kind: "btn", idx: i };
        }
      }
      return null;
    }

    function toCoords(e) {
      const r = overlay.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * W,
        y: ((e.clientY - r.top) / r.height) * H
      };
    }

    overlay.canvas.addEventListener("pointermove", (e) => {
      if (closed || e.pointerType !== "mouse" || window.LEADERBOARD_TYPING) return;
      const pt = toCoords(e);
      hoverTarget = hitTest(pt.x, pt.y);
      overlay.canvas.style.cursor = hoverTarget ? "pointer" : "default";
    });

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed || window.LEADERBOARD_TYPING || openT < 0.18) return;
      e.preventDefault();
      const pt = toCoords(e);
      const hit = hitTest(pt.x, pt.y);
      if (!hit) return;

      if (hit.kind === "tab") {
        selectTab(hit.idx);
      } else if (hit.idx === 0) {
        openNameFlow();
      } else if (hit.idx === 1) {
        fetchBoard(GAMES[tabIdx].id, true);
        if (typeof playBeep === "function") playBeep(660, 0.04, "triangle", 0.035);
      } else if (hit.idx === 2) {
        closeBoard();
      }
    });

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      openT += dt;

      if (!window.LEADERBOARD_TYPING && openT > 0.18) {
        if (overlay.justPressed("left")) selectTab(tabIdx - 1);
        else if (overlay.justPressed("right")) selectTab(tabIdx + 1);
        else if (overlay.justPressed("a")) openNameFlow();
        else if (overlay.justPressed("b")) {
          closeBoard();
          return;
        }
      }
      overlay.endFrame();

      const gm = GAMES[tabIdx];
      const slot = cache[gm.id];
      const myName = getPlayerName();
      const myKey = toPlayerKey(myName);

      const bg = oc.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, gm.bgTop);
      bg.addColorStop(1, gm.bgBot);
      oc.fillStyle = bg;
      oc.fillRect(0, 0, W, H);

      bgStars.forEach((st) => {
        const alpha = 0.18 + 0.35 * (0.5 + 0.5 * Math.sin((ts / 1000) * st.spd + st.x));
        oc.fillStyle = `rgba(255, 250, 224, ${alpha.toFixed(2)})`;
        oc.fillRect(st.x, st.y, st.s, st.s);
      });

      oc.strokeStyle = gm.accent;
      oc.lineWidth = 3;
      oc.strokeRect(4, 4, W - 8, H - 8);
      oc.strokeStyle = "rgba(255, 255, 255, 0.14)";
      oc.lineWidth = 1;
      oc.strokeRect(8, 8, W - 16, H - 16);

      oc.fillStyle = "rgba(10, 12, 24, 0.85)";
      oc.fillRect(9, 9, W - 18, 22);
      drawPixelTrophy(oc, 16, 14);

      oc.font = "bold 11.5px monospace";
      oc.textAlign = "left";
      oc.fillStyle = "#10121e";
      oc.fillText("HALL OF FAME • LA COMPAGNIA", 35, 24);
      oc.fillStyle = "#ffd166";
      oc.fillText("HALL OF FAME • LA COMPAGNIA", 34, 23);

      const badgeTxt = myName ? `★ ${myName}` : "NOME NON IMPOSTATO";
      oc.font = "bold 9.5px monospace";
      const badgeW = Math.ceil(oc.measureText(badgeTxt).width) + 12;
      oc.fillStyle = myName ? "rgba(6, 214, 160, 0.18)" : "rgba(239, 71, 111, 0.18)";
      oc.fillRect(W - 14 - badgeW, 12, badgeW, 15);
      oc.strokeStyle = myName ? "#06d6a0" : "#ef476f";
      oc.lineWidth = 1;
      oc.strokeRect(W - 14 - badgeW, 12, badgeW, 15);
      oc.textAlign = "right";
      oc.fillStyle = myName ? "#06d6a0" : "#ff85a1";
      oc.fillText(badgeTxt, W - 20, 23);

      const tabW = (W - 28) / GAMES.length;
      GAMES.forEach((item, idx) => {
        const tx = 14 + idx * tabW;
        const isAct = idx === tabIdx;
        const isHov = hoverTarget && hoverTarget.kind === "tab" && hoverTarget.idx === idx;

        oc.fillStyle = isAct ? item.accent : isHov ? "#273052" : "#161b30";
        oc.fillRect(tx + 2, 35, tabW - 4, isAct ? 25 : 21);

        if (isAct) {
          oc.fillStyle = "rgba(255, 255, 255, 0.32)";
          oc.fillRect(tx + 3, 36, tabW - 6, 2);
        }

        oc.strokeStyle = isAct ? "#ffffff" : isHov ? item.accent : "#33415c";
        oc.lineWidth = isAct ? 2 : 1;
        oc.strokeRect(tx + 2, 35, tabW - 4, isAct ? 24 : 21);

        oc.textAlign = "center";
        oc.font = "bold 9px monospace";
        oc.fillStyle = isAct ? "#10121e" : "#cbd5e1";
        oc.fillText(item.short, tx + tabW / 2, 49);
      });

      const boxX = 14, boxY = 58, boxW = W - 28, boxH = 186;
      oc.fillStyle = "rgba(10, 12, 22, 0.90)";
      oc.fillRect(boxX, boxY, boxW, boxH);
      oc.strokeStyle = gm.accent;
      oc.lineWidth = 2;
      oc.strokeRect(boxX, boxY, boxW, boxH);

      oc.fillStyle = "rgba(255, 255, 255, 0.05)";
      oc.fillRect(boxX + 2, boxY + 2, boxW - 4, 15);
      oc.font = "bold 8.5px monospace";
      oc.fillStyle = "#94a3b8";
      oc.textAlign = "left";
      oc.fillText("POS", boxX + 12, boxY + 13);
      oc.fillText(`GIOCATORE  —  ${gm.title}`, boxX + 52, boxY + 13);
      oc.textAlign = "right";
      oc.fillText(isTimeGame(gm.id) ? "TEMPO" : "RECORD", boxX + boxW - 14, boxY + 13);

      if (slot.loading && slot.entries.length === 0) {
        drawLoadingDots(oc, W / 2, 146, gm.accent, ts);
        oc.textAlign = "center";
        oc.fillStyle = "#cbd5e1";
        oc.font = "bold 11px monospace";
        oc.fillText("Caricamento classifica...", W / 2, 168);
      } else if (slot.error && slot.entries.length === 0) {
        oc.textAlign = "center";
        oc.fillStyle = "#ef476f";
        oc.font = "bold 12px monospace";
        oc.fillText(isConfigured() ? `Impossibile caricare (${slot.error})` : slot.error, W / 2, 146);
        oc.fillStyle = "#94a3b8";
        oc.font = "bold 9.5px monospace";
        oc.fillText(isConfigured() ? "Controlla connessione o DB_URL in extra/leaderboard.js" : "I tuoi record restano salvati qui", W / 2, 166);
      } else if (slot.entries.length === 0) {
        drawPixelTrophy(oc, W / 2 - 6, 122);
        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 12px monospace";
        oc.fillText("CLASSIFICA ANCORA VUOTA!", W / 2, 154);
        oc.fillStyle = "#94a3b8";
        oc.font = "bold 10px monospace";
        oc.fillText(
          isTimeGame(gm.id)
            ? "Batti il Boss Finale per segnare il primo tempo!"
            : "Gioca una partita per conquistare la corona #1!",
          W / 2,
          172
        );
      } else {
        const myIdx = myName ? slot.entries.findIndex((e) => e.key === myKey) : -1;
        let rowsToDraw = slot.entries.slice(0, 8).map((row, i) => ({ row, rank: i }));
        if (myIdx >= 8) {
          rowsToDraw = slot.entries.slice(0, 7).map((row, i) => ({ row, rank: i }));
          rowsToDraw.push({ row: slot.entries[myIdx], rank: myIdx, pinnedMe: true });
        }

        rowsToDraw.forEach(({ row, rank, pinnedMe }, slotIdx) => {
          const ry = boxY + 20 + slotIdx * 20;
          const isMe = Boolean(myName) && row.key === myKey;

          if (pinnedMe) {
            oc.fillStyle = "rgba(255, 255, 255, 0.2)";
            oc.fillRect(boxX + 10, ry - 2, boxW - 20, 1);
          }

          if (isMe) {
            oc.fillStyle = "rgba(6, 214, 160, 0.22)";
            oc.fillRect(boxX + 6, ry, boxW - 12, 18);
            oc.fillStyle = "#06d6a0";
            oc.fillRect(boxX + 6, ry, 3, 18);
          } else if (rank === 0) {
            oc.fillStyle = "rgba(255, 209, 102, 0.16)";
            oc.fillRect(boxX + 6, ry, boxW - 12, 18);
            oc.fillStyle = "#ffd166";
            oc.fillRect(boxX + 6, ry, 3, 18);
          } else if (rank === 1) {
            oc.fillStyle = "rgba(226, 232, 240, 0.09)";
            oc.fillRect(boxX + 6, ry, boxW - 12, 18);
          } else if (rank === 2) {
            oc.fillStyle = "rgba(244, 162, 97, 0.10)";
            oc.fillRect(boxX + 6, ry, boxW - 12, 18);
          } else if (slotIdx % 2 === 0) {
            oc.fillStyle = "rgba(255, 255, 255, 0.03)";
            oc.fillRect(boxX + 6, ry, boxW - 12, 18);
          }

          if (rank < 3) {
            drawPixelMedal(oc, boxX + 14, ry + 4, rank, ts);
          } else {
            oc.font = "bold 10.5px monospace";
            oc.textAlign = "left";
            oc.fillStyle = isMe ? "#06d6a0" : "#64748b";
            oc.fillText(`#${rank + 1}`, boxX + 13, ry + 13);
          }

          const nameCol = isMe ? "#06d6a0" : rank === 0 ? "#ffd166" : rank === 1 ? "#f8fafc" : rank === 2 ? "#f4a261" : "#cbd5e1";
          oc.font = "bold 11.5px monospace";
          oc.textAlign = "left";
          oc.fillStyle = nameCol;
          const displayName = row.name + (isMe ? " ★" : "");
          oc.fillText(displayName, boxX + 52, ry + 13);

          const scoreStr = formatValue(gm.id, row.score);
          const nameEnd = boxX + 52 + oc.measureText(displayName).width + 8;
          const scoreStart = boxX + boxW - 16 - oc.measureText(scoreStr).width - 8;
          if (scoreStart > nameEnd + 10) {
            oc.fillStyle = "rgba(148, 163, 184, 0.25)";
            for (let dx = nameEnd; dx < scoreStart; dx += 6) {
              oc.fillRect(dx, ry + 11, 2, 1);
            }
          }

          oc.textAlign = "right";
          oc.fillStyle = isMe ? "#ffffff" : rank === 0 ? "#fff3b0" : "#ffd166";
          oc.fillText(scoreStr, boxX + boxW - 16, ry + 13);

          if (rank === 0) {
            drawSparkle(oc, boxX + boxW - 11, ry + 4, ts, 1);
          }
        });
      }

      const btnSpecs = [
        { label: myName ? "[A] CAMBIA NOME" : "[A] IMPOSTA NOME", bg: "#3a86ff", hi: "#74b0ff", sh: "#1d4ed8", col: "#ffffff" },
        { label: "↻ AGGIORNA", bg: "#ffd166", hi: "#fff3b0", sh: "#c99700", col: "#11111e" },
        { label: "[B] ESCI", bg: "#ef476f", hi: "#ff85a1", sh: "#9f1239", col: "#ffffff" }
      ];
      btnSpecs.forEach((sp, i) => {
        const r = BTN_RECTS[i];
        const isHov = hoverTarget && hoverTarget.kind === "btn" && hoverTarget.idx === i;
        drawPixelButton(oc, r.x, r.y, r.w, r.h, sp.label, sp.bg, sp.hi, sp.sh, sp.col, isHov);
      });

      oc.fillStyle = "rgba(0, 0, 0, 0.08)";
      for (let sy = 0; sy < H; sy += 4) {
        oc.fillRect(0, sy, W, 1);
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  window.LEADERBOARD = {
    submit,
    syncLocalRecords,
    fetchBoard,
    drawSideBoard,
    openOverlay,
    askNickname,
    getPlayerName,
    setPlayerName
  };
})();
