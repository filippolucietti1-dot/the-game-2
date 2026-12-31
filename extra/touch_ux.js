// ==========================================
// EXTRA/TOUCH_UX.JS - Step 6
// Etichette dinamiche A/B, attenuazione tasti contestuale & D-Pad touch scorrevole (8 direzioni sul Boss)
// ==========================================
(function () {
  const btns = {
    up: document.querySelector('[data-action="up"]'),
    down: document.querySelector('[data-action="down"]'),
    left: document.querySelector('[data-action="left"]'),
    right: document.querySelector('[data-action="right"]'),
    a: document.querySelector('[data-action="a"]'),
    b: document.querySelector('[data-action="b"]'),
    menu: document.querySelector('[data-action="menu"]')
  };

  const aSpan = btns.a ? btns.a.querySelector("span") : null;
  const bSpan = btns.b ? btns.b.querySelector("span") : null;
  const dpadEl = document.querySelector(".dpad");

  // ----------------------------------------
  // 1. BLOCCO MENU CONTESTUALE SU PRESSIONE LUNGA (iPhone / Android)
  // ----------------------------------------
  document.addEventListener("contextmenu", (e) => {
    if (e.target && e.target.closest("#console-shell")) {
      e.preventDefault();
    }
  });

  // ----------------------------------------
  // 2. RILEVAMENTO CONTESTO ATTIVO E STILE TASTI
  // ----------------------------------------
  function isVisible(id) {
    const el = document.getElementById(id);
    return Boolean(el && el.style.display !== "none" && !el.classList.contains("hidden"));
  }

  function isArcadeDirectTouchActive() {
    return isVisible("basketCanvas") || isVisible("saloonCanvas") || isVisible("reggaeCanvas") || isVisible("pokerCanvas") || isVisible("corsaCanvas");
  }
function isBossDodgeActive() {
    const el = document.getElementById("bossFinalBattle");
    const shooter = document.getElementById("jackersCanvas");
    if (shooter && shooter.dataset.mode === "play") return true; // Time Jackers: 8 direzioni
    return Boolean(el && el.dataset.dodge === "1");
  }
  function getContextProfile() {
    // Cutscene non interattiva (nanna/alba)
    if (document.getElementById("partySleepCutscene")) {
      return { active: [], aLabel: "...", bLabel: "...", focus: [] };
    }

    // Scelta del personaggio e della stanza online
    if (document.getElementById("onlinePanel")) {
      return { active: ["up", "down", "left", "right", "a", "b"], aLabel: "OK", bLabel: "INDIETRO", focus: ["a"] };
    }

    // Time Jackers: in partita A spara, B scatta e MENU diventa ARMA
    if (isVisible("jackersCanvas")) {
      const fighting = document.getElementById("jackersCanvas").dataset.mode === "play";
      return {
        active: ["up", "down", "left", "right", "a", "b"].concat(fighting ? ["menu"] : []),
        aLabel: !fighting ? "OK" : document.getElementById("jackersCanvas").dataset.croce ? "CROCE" : "SPARA",
        bLabel: fighting ? "SCATTO" : "INDIETRO",
        focus: fighting ? [] : ["a"]
      };
    }

    // Schermata titolo o cutscene intro
    if (isVisible("introCanvas")) {
      const onTitle = isVisible("start-overlay");
      if (onTitle) {
        return { active: [], aLabel: "OK", bLabel: "CORRI", focus: [] };
      }
      return { active: ["a", "b"], aLabel: "AVANTI", bLabel: "SALTA", focus: ["a"] };
    }

    // Lettera di dedica in Casa di Nick
    if (document.getElementById("nickDedicationOverlay")) {
      return { active: ["left", "right", "a", "b"], aLabel: "AVANTI", bLabel: "CHIUDI", focus: ["a"] };
    }

        if (document.getElementById("leaderboardOverlay")) {
      return { active: ["left", "right", "a", "b"], aLabel: "NOME", bLabel: "ESCI", focus: ["a"] };
    }


    if (document.getElementById("donTrapOverlay")) {
  return { active: ["left", "right", "a", "b"], aLabel: "SCEGLI", bLabel: "SCAPPA", focus: ["a"] };
}
if (
  document.getElementById("pokemonEasterEgg") ||
  document.getElementById("pippoBsodOverlay") ||
  document.getElementById("villaRaveOverlay") ||
  document.getElementById("treasureChestOverlay")
) {
  return { active: ["a", "b"], aLabel: "AVANTI", bLabel: "CHIUDI", focus: ["a"] };
}

    // Boss Finale (tutti i tasti attivi tranne Menu; B rallenta in arena / torna indietro)
    if (document.getElementById("bossFinalBattle")) {
      return {
        active: ["up", "down", "left", "right", "a", "b"],
        aLabel: "OK",
        bLabel: "IND/LENTO",
        focus: []
      };
    }

    // Minigiochi delle Quest
    if (document.getElementById("croseTerminal")) {
      return { active: ["up", "down", "left", "right", "a", "b"], aLabel: "OK", bLabel: "ESCI", focus: [] };
    }
    if (document.getElementById("croseMinigame")) {
      return { active: ["left", "right", "a", "b"], aLabel: "OK", bLabel: "ESCI", focus: ["left", "right"] };
    }
    if (document.getElementById("albiTvMinigame")) {
      return { active: ["up", "down", "a", "b"], aLabel: "AZIONE", bLabel: "ESCI", focus: ["a"] };
    }
    if (document.getElementById("faceAtelierMinigame")) {
      return { active: ["up", "down", "left", "right", "a", "b"], aLabel: "CUCI", bLabel: "ESCI", focus: [] };
    }
    if (document.getElementById("criRunMinigame")) {
      return { active: ["up", "a", "b"], aLabel: "SALTA", bLabel: "ESCI", focus: ["a"] };
    }
    if (document.getElementById("criPaleMinigame")) {
      return { active: ["left", "right", "down", "a", "b"], aLabel: "PUGNO", bLabel: "ESCI", focus: [] };
    }

    // 3 Minigiochi Arcade (supportano anche tocco diretto sullo schermo)
    // 3 Minigiochi Arcade (l'uscita in partita è sul tasto rosso ESCI sullo schermo)
    // Schermata Risultati: A = RIGIOCA, B = ESCI
    if (
      (isVisible("basketCanvas") && document.getElementById("basketCanvas").dataset.phase === "results") ||
      (isVisible("saloonCanvas") && document.getElementById("saloonCanvas").dataset.phase === "results") ||
      (isVisible("reggaeCanvas") && document.getElementById("reggaeCanvas").dataset.phase === "results")
    ) {
      return { active: ["a", "b"], aLabel: "RIGIOCA", bLabel: "ESCI", focus: ["a"] };
    }
    if (isVisible("basketCanvas")) {
      return { active: ["left", "right", "a"], aLabel: "TIRO", bLabel: "...", focus: ["a"] };
    }
    if (isVisible("saloonCanvas")) {
      return { active: ["up", "down", "left", "right", "a"], aLabel: "SPARA", bLabel: "...", focus: [], softDim: true };
    }
    if (isVisible("reggaeCanvas")) {
      return { active: ["up", "down", "left", "right"], aLabel: "...", bLabel: "...", focus: ["up", "down", "left", "right"] };
    }

    if (isVisible("pokerCanvas")) {
      return { active: ["up", "down", "left", "right", "a", "b"], aLabel: "OK", bLabel: "INDIETRO", focus: ["a"] };
    }

    // Corsa: in gara A salta e B si tuffa
    if (isVisible("corsaCanvas")) {
      const racing = document.getElementById("corsaCanvas").dataset.mode === "race";
      return { active: ["up", "down", "left", "right", "a", "b"], aLabel: racing ? "SALTA" : "OK", bLabel: racing ? "TUFFO" : "INDIETRO", focus: racing ? ["a", "b"] : ["a"] };
    }

    // Menu di pausa aperto
    if (typeof menuOpen !== "undefined" && menuOpen) {
      return { active: ["left", "right", "b", "menu"], aLabel: "OK", bLabel: "CHIUDI", focus: ["b"] };
    }

    // Dialogo attivo
    if (typeof dialogue !== "undefined" && dialogue.active) {
      const choiceOn = typeof isChoiceVisible === "function" && isChoiceVisible();
      if (choiceOn) {
        return { active: ["up", "down", "a"], aLabel: "SCEGLI", bLabel: "...", focus: ["a"] };
      }
      return { active: ["a", "b"], aLabel: "AVANTI", bLabel: "AVANTI", focus: ["a"] };
    }

    // Esplorazione libera RPG
    let aLabel = "OK";
    const focus = [];
    if (
      typeof gameStarted !== "undefined" &&
      gameStarted &&
      typeof getCurrentMap === "function" &&
      typeof getInteractableInFront === "function" &&
      typeof player !== "undefined" &&
      !player.isMoving
    ) {
      const ent = getInteractableInFront(getCurrentMap());
      if (ent) {
        if (ent.type === "npc" || ent.type === "dog") aLabel = "PARLA";
        else if (ent.type === "sign") aLabel = "LEGGI";
        else aLabel = "ESAMINA";
        focus.push("a");
      }
    }

    return {
      active: ["up", "down", "left", "right", "a", "b", "menu"],
      aLabel,
      bLabel: "CORRI",
      focus
    };
  }

  let lastSig = "";

  function applyControlsUI() {
    const prof = getContextProfile();
const is8Way = isBossDodgeActive();    const sig = `${prof.active.join(",")}|${prof.aLabel}|${prof.bLabel}|${prof.focus.join(",")}|${Boolean(prof.softDim)}|${is8Way}`;
    if (sig === lastSig) return;
    lastSig = sig;

    if (dpadEl) dpadEl.classList.toggle("dpad-8way", is8Way);
    if (aSpan) aSpan.textContent = prof.aLabel;
    if (bSpan) bSpan.textContent = prof.bLabel;

    const activeSet = new Set(prof.active);
    const focusSet = new Set(prof.focus);

    Object.keys(btns).forEach((k) => {
      const el = btns[k];
      if (!el) return;
      const isAct = activeSet.has(k);
      el.classList.toggle("btn-dim", !isAct);
      el.classList.toggle("btn-soft-dim", Boolean(prof.softDim && isAct));
      el.classList.toggle("btn-focus", focusSet.has(k));
    });
  }

  setInterval(applyControlsUI, 120);
  applyControlsUI();

  // ----------------------------------------
  // 3. D-PAD SCORREVOLE + MULTI-TOUCH 8-WAY SUL BOSS
  // ----------------------------------------
  if (dpadEl && typeof inputDown !== "undefined" && typeof inputJustPressed !== "undefined") {
    window.__dpadSwipeEnabled = true;
    const DIRS = ["up", "down", "left", "right"];
    const activeTouches = new Map(); // touch.identifier -> { x, y }

    // Popola i 4 angoli .dpad-empty con le micro-frecce diagonali (visibili solo sul Boss via CSS)
    const diagCorners = Array.from(dpadEl.querySelectorAll(".dpad-empty"));
    const DIAG_SYMS = ["↖", "↗", "↙", "↘"];
    if (diagCorners.length === 4) {
      diagCorners.forEach((el, idx) => {
        el.textContent = DIAG_SYMS[idx];
        el.setAttribute("aria-hidden", "true");
      });
    }

    function syncDpadDirs(wanted, showDiag = false) {
      DIRS.forEach((d) => {
        const shouldPress = Boolean(wanted[d]);
        const wasPressed = Boolean(inputDown[d]);
        if (shouldPress && !wasPressed) {
          inputDown[d] = true;
          inputJustPressed[d] = true;
          if (btns[d]) btns[d].classList.add("active");
          window.dispatchEvent(new CustomEvent("dpad-dir", { detail: d }));
        } else if (!shouldPress && wasPressed) {
          inputDown[d] = false;
          if (btns[d]) btns[d].classList.remove("active");
        }
      });

      if (diagCorners.length === 4) {
        diagCorners[0].classList.toggle("diag-active", showDiag && Boolean(wanted.up && wanted.left));
        diagCorners[1].classList.toggle("diag-active", showDiag && Boolean(wanted.up && wanted.right));
        diagCorners[2].classList.toggle("diag-active", showDiag && Boolean(wanted.down && wanted.left));
        diagCorners[3].classList.toggle("diag-active", showDiag && Boolean(wanted.down && wanted.right));
      }
    }

    function computeDirsFromPoint(clientX, clientY, allowDiagonal) {
      const rect = dpadEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      const out = { up: false, down: false, left: false, right: false };
      if (dist < rect.width * 0.13) return out;

      if (allowDiagonal) {
        const ratio = 0.38; // Settori da 45° per 1 pollice scorrevole
        if (dx > dist * ratio) out.right = true;
        else if (dx < -dist * ratio) out.left = true;
        if (dy > dist * ratio) out.down = true;
        else if (dy < -dist * ratio) out.up = true;
      } else {
        if (Math.abs(dx) >= Math.abs(dy)) {
          if (dx > 0) out.right = true;
          else out.left = true;
        } else {
          if (dy > 0) out.down = true;
          else out.up = true;
        }
      }
      return out;
    }

    function recomputeDpad() {
      const allowDiagonal = isBossDodgeActive();
      const combined = { up: false, down: false, left: false, right: false };

      if (activeTouches.size === 0) {
        syncDpadDirs(combined, allowDiagonal);
        return;
      }

      if (!allowDiagonal) {
        let lastPt = null;
        activeTouches.forEach((pt) => { lastPt = pt; });
        const d = computeDirsFromPoint(lastPt.x, lastPt.y, false);
        syncDpadDirs(d, false);
        return;
      }

      const usePerFingerAxis = activeTouches.size > 1;
      activeTouches.forEach((pt) => {
        // Con 1 dito sul Boss: 8 direzioni fluide; con 2 dita: ogni dito attiva la sua freccia e si sommano
        const d = computeDirsFromPoint(pt.x, pt.y, !usePerFingerAxis);
        if (d.up) combined.up = true;
        if (d.down) combined.down = true;
        if (d.left) combined.left = true;
        if (d.right) combined.right = true;
      });

      syncDpadDirs(combined, true);
    }

    dpadEl.addEventListener("touchstart", (e) => {
      if (isArcadeDirectTouchActive()) return;
      const allowDiagonal = isBossDodgeActive();

      let added = false;
      if (!allowDiagonal) {
        if (e.changedTouches.length > 0) {
          const t = e.changedTouches[e.changedTouches.length - 1];
          activeTouches.clear();
          activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
          added = true;
        }
      } else {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
          added = true;
        }
      }

      if (added) {
        if (typeof initAudio === "function") initAudio();
        recomputeDpad();
      }
    }, { passive: true });

    dpadEl.addEventListener("touchmove", (e) => {
      if (activeTouches.size === 0 || isArcadeDirectTouchActive()) return;
      let updated = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (activeTouches.has(t.identifier)) {
          activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
          updated = true;
        }
      }
      if (updated) {
        e.preventDefault();
        recomputeDpad();
      }
    }, { passive: false });

    function clearDpadVisuals() {
      DIRS.forEach((d) => {
        inputDown[d] = false;
        if (btns[d]) btns[d].classList.remove("active");
      });
      diagCorners.forEach((el) => el.classList.remove("diag-active"));
    }

    function endDpadTouch(e) {
      if (activeTouches.size === 0) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouches.delete(e.changedTouches[i].identifier);
      }
      if (e.touches && e.touches.length === 0) {
        activeTouches.clear();
      }
      if (!isArcadeDirectTouchActive()) {
        recomputeDpad();
      } else if (activeTouches.size === 0) {
        clearDpadVisuals();
      }
    }

    dpadEl.addEventListener("touchend", endDpadTouch, { passive: true });
    dpadEl.addEventListener("touchcancel", endDpadTouch, { passive: true });

    window.addEventListener("blur", () => {
      if (activeTouches.size === 0) return;
      activeTouches.clear();
      clearDpadVisuals();
    });
  }
})();