// ==========================================
// EXTRA/GAMEPAD.JS - Supporto Controller (Xbox, PlayStation, Switch Pro, Backbone)
// Funziona su PC, Android e iPhone (Safari) senza toccare il motore di gioco
// ==========================================
(function () {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
    return;
  }

  const DEADZONE = 0.35;

  const KEY_MAP = {
    ArrowUp: "ArrowUp",
    ArrowDown: "ArrowDown",
    ArrowLeft: "ArrowLeft",
    ArrowRight: "ArrowRight",
    KeyZ: "z",
    KeyX: "x",
    KeyR: "r",
    KeyF: "f",
    KeyM: "m",
    Escape: "Escape",
    Enter: "Enter"
  };

  const heldCodes = new Set();
  let connected = false;
  let hasNotified = false;
  window.GAMEPAD_CONNECTED = false;

  function dispatchKey(type, code) {
    try {
      const ev = new KeyboardEvent(type, {
        code,
        key: KEY_MAP[code] || code,
        bubbles: true,
        cancelable: true,
        repeat: false
      });
      window.dispatchEvent(ev);
    } catch (e) {}
  }

  function releaseAll() {
    if (heldCodes.size === 0) return;
    heldCodes.forEach((code) => dispatchKey("keyup", code));
    heldCodes.clear();
  }

  function isBtnPressed(btn) {
    if (!btn) return false;
    if (typeof btn === "object") {
      return Boolean(btn.pressed || btn.value > 0.45);
    }
    return btn > 0.45;
  }

  function isVisible(id) {
    const el = document.getElementById(id);
    return Boolean(el && el.style.display !== "none" && !el.classList.contains("hidden"));
  }

  function getActiveGamepads() {
    let list;
    try {
      list = navigator.getGamepads();
    } catch (e) {
      return [];
    }
    const out = [];
    if (!list) return out;
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].connected) out.push(list[i]);
    }
    return out;
  }

  function setConnectedState(nextState, padName = "") {
    if (connected === nextState) return;
    connected = nextState;
    window.GAMEPAD_CONNECTED = connected;

    if (!connected) {
      releaseAll();
      if (window.SCREEN_UX && typeof SCREEN_UX.syncBigScreen === "function") {
        SCREEN_UX.syncBigScreen();
      }
      if (hasNotified && window.UI_PLUS && typeof UI_PLUS.toast === "function") {
        UI_PLUS.toast("Controller disconnesso", { icon: "🎮", tone: "gold", duration: 2000 });
      }
      return;
    }

    hasNotified = true;
    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      const label = padName ? "Controller connesso!" : "Controller connesso!";
      UI_PLUS.toast(label, { icon: "🎮", tone: "green", duration: 2400 });
    }
  }

  function poll() {
    const pads = getActiveGamepads();

    if (pads.length === 0) {
      if (connected) setConnectedState(false);
      else releaseAll();
      requestAnimationFrame(poll);
      return;
    }

    if (!connected) {
      setConnectedState(true, pads[0].id || "");
    }

    if (window.LEADERBOARD_TYPING) {
  releaseAll();
  requestAnimationFrame(poll);
  return;
}


    const onTitle = isVisible("start-overlay");
    const inReggae = isVisible("reggaeCanvas");
    const inSaloon = isVisible("saloonCanvas");
    const wanted = new Set();

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      const b = gp.buttons || [];
      const ax = gp.axes || [];

      const lx = ax[0] || 0;
      const ly = ax[1] || 0;
      const rx = inSaloon ? (ax[2] || 0) : 0;
      const ry = inSaloon ? (ax[3] || 0) : 0;

      // Direzioni: D-Pad + Stick sinistro (+ Stick destro per mirare al Saloon)
      if (isBtnPressed(b[12]) || ly < -DEADZONE || ry < -DEADZONE) wanted.add("ArrowUp");
      if (isBtnPressed(b[13]) || ly > DEADZONE  || ry > DEADZONE)  wanted.add("ArrowDown");
      if (isBtnPressed(b[14]) || lx < -DEADZONE || rx < -DEADZONE) wanted.add("ArrowLeft");
      if (isBtnPressed(b[15]) || lx > DEADZONE  || rx > DEADZONE)  wanted.add("ArrowRight");

      // Tasti frontali (layout standard Xbox / PlayStation)
      if (isBtnPressed(b[0])) wanted.add("KeyZ"); // A / Croce -> A (Conferma / Spara / Tira)
      if (isBtnPressed(b[1])) wanted.add("KeyX"); // B / Cerchio -> B (Corri / Indietro / Lento)
      if (isBtnPressed(b[2])) wanted.add("KeyR"); // X / Quadrato -> Ricarica al Saloon
      if (isBtnPressed(b[3])) wanted.add(isVisible("jackersCanvas") ? "KeyQ" : "KeyF"); // Y / Triangolo -> Schermo Grande (cambia arma in Time Jackers)

      // Dorsali nel DJ Set Reggae: 4 corsie a due mani (L2=←, L1=↓, R1=↑, R2=→)
      if (inReggae) {
        if (isBtnPressed(b[6])) wanted.add("ArrowLeft");
        if (isBtnPressed(b[4])) wanted.add("ArrowDown");
        if (isBtnPressed(b[5])) wanted.add("ArrowUp");
        if (isBtnPressed(b[7])) wanted.add("ArrowRight");
      }

      // Select / Share -> Esc (esce da minigiochi/overlay)
      if (isBtnPressed(b[8])) wanted.add("Escape");

      // Start / Options -> avvia sulla schermata titolo, altrimenti apre/chiude Menu
      if (isBtnPressed(b[9])) {
        wanted.add(onTitle ? "Enter" : "KeyM");
      }
    }

    // Rilascia i tasti non più premuti
    heldCodes.forEach((code) => {
      if (!wanted.has(code)) {
        heldCodes.delete(code);
        dispatchKey("keyup", code);
      }
    });

    // Premi i nuovi tasti (fronte di salita)
    if (wanted.size > 0 && typeof initAudio === "function") {
      initAudio();
    }
    wanted.forEach((code) => {
      if (!heldCodes.has(code)) {
        heldCodes.add(code);
        dispatchKey("keydown", code);
      }
    });

    requestAnimationFrame(poll);
  }

  window.addEventListener("gamepadconnected", (e) => {
    setConnectedState(true, e.gamepad ? e.gamepad.id : "");
  });

  window.addEventListener("gamepaddisconnected", () => {
    if (getActiveGamepads().length === 0) {
      setConnectedState(false);
    }
  });

  window.addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseAll();
  });

  window.GAMEPAD = {
    isConnected: () => connected,
    getActive: getActiveGamepads
  };

  requestAnimationFrame(poll);
})();