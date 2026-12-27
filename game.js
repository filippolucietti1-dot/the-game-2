// ==========================================
// 1. CONFIGURAZIONE DI BASE
// ==========================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const TILE_SIZE = 32;
const VIEW_W = canvas.width;   // 480
const VIEW_H = canvas.height;  // 288
// Diverso dalla versione 1: i due link stanno sullo stesso sito e condividerebbero il salvataggio
const SAVE_KEY = "compagnia_di_nick_2_save_v1";

let gameStarted = false;
let menuOpen = false;
let lastTime = 0;

// ==========================================
// 2. AUDIO RETRO (Fix iOS Silenzioso, Safari, WhatsApp WebView & Android)
// ==========================================
let audioCtx = null;
let silentUnlockAudio = null;
let iosAudioUnlocked = false;
let silentPlayInFlight = false;
let audioUnlockInFlight = false;
let audioUnlockAt = 0;
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);


function setAudioSessionType(type) {
  try {
    if (typeof navigator !== "undefined" && navigator.audioSession) {
      if (navigator.audioSession.type !== type) {
        navigator.audioSession.type = type;
      }
    }
  } catch (e) {}
}

function getSilentUnlockAudio() {
  if (silentUnlockAudio) return silentUnlockAudio;
  try {
    // Micro-WAV PCM 16-bit silenzioso (0.1s) in data-URI base64 (sincrono su Safari iOS)
    const sr = 22050;
    const samples = 2205;
    const total = 44 + samples * 2;
    const buf = new ArrayBuffer(total);
    const v = new DataView(buf);
    const wr = (off, s) => {
      for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
    };
    wr(0, "RIFF"); v.setUint32(4, 36 + samples * 2, true);
    wr(8, "WAVE"); wr(12, "fmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    wr(36, "data"); v.setUint32(40, samples * 2, true);

    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);

    const el = document.createElement("audio");
    el.src = "data:audio/wav;base64," + btoa(bin);
    el.preload = "auto";
    el.setAttribute("playsinline", "");
    el.setAttribute("webkit-playsinline", "");
    el.volume = 0.01;
    silentUnlockAudio = el;
  } catch (e) {}
  return silentUnlockAudio;
}

function kickWebAudioBuffer(ctxObj) {
  try {
    const b = ctxObj.createBuffer(1, 1, 22050);
    const s = ctxObj.createBufferSource();
    s.buffer = b;
    s.connect(ctxObj.destination);
    s.start(0);
  } catch (e) {}
}

function createFreshAudioContext() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  const ctxObj = new AudioContextCtor();
  ctxObj.onstatechange = () => {
    if (audioCtx === ctxObj && (ctxObj.state === "interrupted" || ctxObj.state === "suspended")) {
      iosAudioUnlocked = false;
    }
  };
  return ctxObj;
}

function initAudio(allowMediaUnlock = false) {
  if (window.AUDIO_MUTED) {
    setAudioSessionType("ambient");
    if (audioCtx && audioCtx.state === "running") {
      audioCtx.suspend().catch(() => {});
    }
    return;
  }

  setAudioSessionType("playback");

  if (!audioCtx || audioCtx.state === "closed") {
    audioCtx = createFreshAudioContext();
  }
  if (!audioCtx) return;

  // Hack anti-tasto-silenzioso: SOLO su iOS/iPadOS e mai dentro pointerdown
  if (IS_IOS && allowMediaUnlock && !iosAudioUnlocked && !silentPlayInFlight) {
    const el = getSilentUnlockAudio();
    if (el) {
      silentPlayInFlight = true;
      try {
        if (el.readyState >= 1) {
          try { el.currentTime = 0; } catch (e) {}
        }
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            iosAudioUnlocked = true;
          }).catch(() => {}).finally(() => {
            silentPlayInFlight = false;
          });
        } else {
          iosAudioUnlocked = true;
          silentPlayInFlight = false;
        }
      } catch (e) {
        silentPlayInFlight = false;
      }
    }
  } else if (!IS_IOS) {
    // Su Android e PC non serve l'hack del tag <audio>
    iosAudioUnlocked = true;
  }

  if (audioUnlockInFlight && Date.now() - audioUnlockAt > 1500) {
    audioUnlockInFlight = false;
  }

  if (audioCtx.state !== "running" && !audioUnlockInFlight) {
    audioUnlockInFlight = true;
    audioUnlockAt = Date.now();
    const wasInterrupted = audioCtx.state === "interrupted";
    audioCtx.resume()
      .then(() => {
        if (audioCtx && audioCtx.state === "running") {
          kickWebAudioBuffer(audioCtx);
        }
      })
      .catch(() => {
        if (wasInterrupted) {
          try { audioCtx.close(); } catch (e) {}
          audioCtx = createFreshAudioContext();
          if (audioCtx) audioCtx.resume().catch(() => {});
        }
      })
      .finally(() => {
        audioUnlockInFlight = false;
      });
  } else if (audioCtx.state === "running" && !iosAudioUnlocked) {
    kickWebAudioBuffer(audioCtx);
  }
}


// Pre-costruisce il WAV e registra sblocco globale in fase capture (prima di tutti i minigiochi)
(function installGlobalAudioUnlock() {
  if (IS_IOS) getSilentUnlockAudio();
  const onGesture = (e) => {
    if (window.AUDIO_MUTED) return;
    const allowMedia = e.type !== "pointerdown";
    if (!audioCtx || audioCtx.state !== "running" || (IS_IOS && !iosAudioUnlocked && allowMedia)) {
      initAudio(allowMedia);
    }
  };
  ["pointerdown", "touchend", "click", "keydown"].forEach((ev) => {
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && IS_IOS) iosAudioUnlocked = false;
  });
})();


function renderBeepNow(freq, duration, type, volume) {
  if (!audioCtx || window.AUDIO_MUTED || audioCtx.state !== "running") return;
  try {
    const now = audioCtx.currentTime;
    const dur = Math.max(0.015, Number(duration) || 0.06);
    const vol = Math.min(0.22, Math.max(0.002, (Number(volume) || 0.05) * 1.45));

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  } catch (e) {}
}

function playBeep(freq = 440, duration = 0.06, type = "square", volume = 0.05) {
  if (!audioCtx || window.AUDIO_MUTED) return;
  if (audioCtx.state === "running") {
    renderBeepNow(freq, duration, type, volume);
  } else if (audioCtx.state === "suspended" && audioUnlockInFlight) {
    const requestedAt = Date.now();
    audioCtx.resume().then(() => {
      if (Date.now() - requestedAt < 250) {
        renderBeepNow(freq, duration, type, volume);
      }
    }).catch(() => {});
  }
}

function playGrassRustle() {
  if (!audioCtx || window.AUDIO_MUTED || audioCtx.state !== "running") return;
  try {
    const now = audioCtx.currentTime;
    const dur = 0.055;
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.value = 1.2;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
  } catch (e) {}
}

function playDoorSfx(enteringInterior) {
  if (enteringInterior) {
    playBeep(260, 0.055, "triangle", 0.045);
    setTimeout(() => playBeep(360, 0.065, "triangle", 0.04), 55);
  } else {
    playBeep(360, 0.055, "triangle", 0.045);
    setTimeout(() => playBeep(250, 0.065, "triangle", 0.04), 55);
  }
}

function playVoiceBlip(speakerName) {
  const s = (speakerName || "").trim().toLowerCase();
  let base = 430;
  let wave = "triangle";

  if (s.includes("nick")) base = 440;
  else if (s.includes("pippo")) base = 480;
  else if (s.includes("crose")) base = 365;
  else if (s.includes("ema")) base = 345;
  else if (s.includes("albi")) base = 515;
  else if (s.includes("face")) base = 495;
  else if (s.includes("cri")) base = 315;
  else if (s.includes("bofur")) base = 285;
  else if (s.includes("neve")) base = 610;
  else if (s.includes("diego") || s.includes("barista")) base = 385;
  else if (s.includes("don") || s.includes("gianni")) base = 325;
  else if (s.includes("sistema")) { base = 640; wave = "square"; }

  const jitter = 0.95 + Math.random() * 0.1;
  playBeep(Math.round(base * jitter), 0.028, wave, wave === "square" ? 0.015 : 0.024);
}


// ==========================================
// 3. STATO DEL GIOCO E SALVATAGGIO
// ==========================================
const defaultState = {
  mapId: "valla",
  x: 37,
  y: 14,
  dir: "down",
  party: [],
  inventory: [],
  flags: {}
};

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(defaultState));
}

let state = cloneDefaultState();
const player = {
  px: state.x * TILE_SIZE,
  py: state.y * TILE_SIZE,
  isMoving: false,
  moveProgress: 0,
  startX: state.x,
  startY: state.y,
  targetX: state.x,
  targetY: state.y,
  walkStep: 0,
  trail: []
};

function resetTrail() {
  player.trail = [];
  for (let i = 0; i < 10; i++) {
    player.trail.push({ x: state.x, y: state.y, dir: state.dir });
  }
}

let saveTimer = null;

function saveGame() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function saveGameDebounced(delayMs = 1000) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveGame, delayMs);
}

// Salva subito se chiudi la scheda o metti l'app in background con un salvataggio in sospeso
window.addEventListener("pagehide", () => {
  if (saveTimer) saveGame();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && saveTimer) saveGame();
});

function isSafeTile(mapId, x, y) {
  const m = MAPS[mapId];
  if (!m || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  const row = m.layout[y];
  if (!row || x < 0 || x >= row.length) return false;
  if (SOLID_CHARS.has(row[x])) return false;
  // Non rimettere il giocatore su una porta/portale o sotto un NPC o un oggetto
  try {
    if (getPortalAt(m, x, y)) return false;
    if (getEntityAt(m, x, y)) return false;
  } catch (e) {}
  return true;
}

// Se la posizione salvata e' fuori mappa o su una tile solida (salvataggio
// corrotto o mappa modificata da un aggiornamento), la sposta sulla tile
// libera piu' vicina nella stessa mappa; in ultima istanza torna allo start.
function sanitizeSavedPosition() {
  if (!MAPS[state.mapId]) {
    state.mapId = defaultState.mapId;
    state.x = defaultState.x;
    state.y = defaultState.y;
    state.dir = defaultState.dir;
  }
  if (!["up", "down", "left", "right"].includes(state.dir)) state.dir = "down";
  if (!isSafeTile(state.mapId, state.x, state.y)) {
    const m = MAPS[state.mapId];
    const h = m.layout.length;
    const w = m.layout[0].length;
    const cx = Math.min(Math.max(Number.isFinite(state.x) ? Math.round(state.x) : 0, 0), w - 1);
    const cy = Math.min(Math.max(Number.isFinite(state.y) ? Math.round(state.y) : 0, 0), h - 1);
    let found = null;
    for (let r = 0; r <= Math.max(w, h) && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (isSafeTile(state.mapId, cx + dx, cy + dy)) {
            found = { x: cx + dx, y: cy + dy };
            break;
          }
        }
      }
    }
    if (found) {
      state.x = found.x;
      state.y = found.y;
    } else {
      state.mapId = defaultState.mapId;
      state.x = defaultState.x;
      state.y = defaultState.y;
    }
  }
  player.px = state.x * TILE_SIZE;
  player.py = state.y * TILE_SIZE;
  player.targetX = state.x;
  player.targetY = state.y;
  player.startX = state.x;
  player.startY = state.y;
  resetTrail();
}

function loadGame() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch (e) {}
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && MAPS[parsed.mapId]) {
        state = {
          mapId: parsed.mapId,
          x: Number.isInteger(parsed.x) ? parsed.x : defaultState.x,
          y: Number.isInteger(parsed.y) ? parsed.y : defaultState.y,
          dir: parsed.dir || "down",
          party: Array.isArray(parsed.party) ? parsed.party : [],
          inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
          flags: parsed.flags && typeof parsed.flags === "object" && !Array.isArray(parsed.flags) ? parsed.flags : {}
        };
      }
    } catch (e) {
      console.warn("Errore salvataggio:", e);
    }
  }
  sanitizeSavedPosition();
}

function resetGame() {
  gameStarted = false;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
  location.reload();
}

// ==========================================
// 4. API HELPER PER DATA.JS
// ==========================================
const dialogue = {
  active: false,
  speaker: "",
  lines: [],
  lineIndex: 0,
  charIndex: 0,
  charTimer: 0,
  choices: [],
  choiceIndex: 0,
  onEnd: null,
  portrait: null
};

const PORTRAITS_DB = {};

function resolvePortrait(speakerName) {
  const s = speakerName.trim().toLowerCase();
  if (PORTRAITS_DB[s]) return { id: s, ...PORTRAITS_DB[s] };
if (s === "nick") return { kind: "human", ...NICK_PROFILE };  if (FRIENDS_DB[s]) return { kind: "human", ...FRIENDS_DB[s] };
  if (s === "diego" || s === "barista") return { id: "diego", kind: "human", shirtColor: "#f8f9fa", hairColor: "#495057", hairStyle: "parted" };
  if (s === "tabaccaio") return { id: "tabaccaio", kind: "human", shirtColor: "#2a9d8f", hairColor: "#2b2d42", hairStyle: "parted" };
  if (s === "bofur") return { id: "bofur", kind: "dog", variant: "bofur" };
  if (s === "neve") return { id: "neve", kind: "dog", variant: "neve" };
  return null;
}

const g = {
  get state() { return state; },
  hasFriend(id) { return state.party.includes(id); },
  recruitFriend(id) {
    if (!state.party.includes(id) && FRIENDS_DB[id]) {
      state.party.push(id);
      if (window.VISUALS && typeof VISUALS.triggerRecruitCelebration === "function") {
        VISUALS.triggerRecruitCelebration();
      }
      playBeep(523, 0.08);
      setTimeout(() => playBeep(659, 0.08), 80);
      setTimeout(() => playBeep(784, 0.14), 160);
      saveGame();
    }
  },
  hasItem(id) { return state.inventory.includes(id); },
  giveItem(id) {
    if (!state.inventory.includes(id)) {
      state.inventory.push(id);
      playBeep(700, 0.08);
      setTimeout(() => playBeep(920, 0.12), 80);
      saveGame();
    }
  },
  removeItem(id) {
    state.inventory = state.inventory.filter((item) => item !== id);
    saveGame();
  },
  getFlag(key) { return state.flags[key]; },
  setFlag(key, val) {
    state.flags[key] = val;
    saveGame();
  },
  say(speaker, lines, onEnd = null) {
    dialogue.active = true;
    dialogue.speaker = speaker;
    dialogue.lines = Array.isArray(lines) ? lines : [lines];
    dialogue.lineIndex = 0;
    dialogue.charIndex = 0;
    dialogue.charTimer = 0;
    dialogue.choices = [];
    dialogue.choiceIndex = 0;
    dialogue.onEnd = onEnd;
    dialogue.portrait = resolvePortrait(speaker);
    playBeep(580, 0.05);
  },
  ask(speaker, question, choices) {
    dialogue.active = true;
    dialogue.speaker = speaker;
    dialogue.lines = [question];
    dialogue.lineIndex = 0;
    dialogue.charIndex = 0;
    dialogue.charTimer = 0;
    dialogue.choices = choices;
    dialogue.choiceIndex = 0;
    dialogue.onEnd = null;
    dialogue.portrait = resolvePortrait(speaker);
    playBeep(580, 0.05);
  }
};

function isChoiceVisible() {
  if (!dialogue.active || dialogue.choices.length === 0) return false;
  const isLastLine = dialogue.lineIndex === dialogue.lines.length - 1;
  const lineFinished = dialogue.charIndex >= dialogue.lines[dialogue.lineIndex].length;
  return isLastLine && lineFinished;
}

function advanceDialogue() {
  const currentLine = dialogue.lines[dialogue.lineIndex];
  if (dialogue.charIndex < currentLine.length) {
    dialogue.charIndex = currentLine.length;
    return;
  }

  if (isChoiceVisible()) {
    const chosen = dialogue.choices[dialogue.choiceIndex];
    dialogue.active = false;
    playBeep(620, 0.06);
    if (chosen && typeof chosen.action === "function") {
      chosen.action();
    }
    return;
  }

  dialogue.lineIndex++;
  if (dialogue.lineIndex >= dialogue.lines.length) {
    const callback = dialogue.onEnd;
    dialogue.active = false;
    dialogue.onEnd = null;
    playBeep(420, 0.05);
    if (typeof callback === "function") {
      callback();
    }
  } else {
    dialogue.charIndex = 0;
    dialogue.charTimer = 0;
    playBeep(520, 0.04);
  }
}

// ==========================================
// 5. TRANSIZIONI TRA MAPPE (PORTALI)
// ==========================================
const transition = {
  active: false,
  alpha: 0,
  phase: "out",
  portal: null
};

function startTransition(portal) {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const fromInterior = INTERIOR_MAPS.has(state.mapId);
  const toInterior = INTERIOR_MAPS.has(portal.toMap);
  transition.active = true;
  transition.alpha = 0;
  transition.phase = "out";
  transition.portal = portal;

  if (fromInterior !== toInterior) {
    playDoorSfx(toInterior);
  } else {
    playBeep(330, 0.07, "triangle", 0.045);
    setTimeout(() => playBeep(440, 0.08, "triangle", 0.04), 65);
  }
}

function updateTransition(dt) {
  const speed = 5.5;
  if (transition.phase === "out") {
    transition.alpha += speed * dt;
    if (transition.alpha >= 1) {
      transition.alpha = 1;
      const p = transition.portal;
      state.mapId = p.toMap;
      state.x = p.toX;
      state.y = p.toY;
      state.dir = p.toDir || "down";
      player.px = state.x * TILE_SIZE;
      player.py = state.y * TILE_SIZE;
      player.isMoving = false;
      resetTrail();
      saveGame();
      transition.phase = "in";
    }
  } else {
    transition.alpha -= speed * dt;
    if (transition.alpha <= 0) {
      transition.alpha = 0;
      transition.active = false;
      transition.portal = null;
    }
  }
}

// ==========================================
// 6. INPUT (TASTIERA + TOUCH IPHONE)
// ==========================================
const inputDown = {
  up: false, down: false, left: false, right: false,
  a: false, b: false, menu: false
};
const inputJustPressed = {
  up: false, down: false, left: false, right: false,
  a: false, b: false, menu: false
};

function clearJustPressed() {
  for (const k in inputJustPressed) {
    inputJustPressed[k] = false;
  }
}

const keyMap = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  KeyZ: "a", Space: "a", Enter: "a",
KeyB: "b", KeyX: "b", ShiftLeft: "b", ShiftRight: "b",  Escape: "menu", KeyM: "menu"
};

window.addEventListener("keydown", (e) => {
   if (window.LEADERBOARD_TYPING) return;
  const action = keyMap[e.code];
  if (!action) return;
  e.preventDefault();
  initAudio();
  if (!inputDown[action]) inputJustPressed[action] = true;
  inputDown[action] = true;
});

window.addEventListener("keyup", (e) => {
  const action = keyMap[e.code];
  if (!action) return;
  inputDown[action] = false;
});

// I tasti arrivano solo alla pagina che ha il "fuoco". Se il gioco sta dentro un'altra pagina,
// un clic sullo schermo o sui bottoni non basta a darglielo (i nostri tocchi annullano quello
// che il browser farebbe da solo): glielo diamo noi.
window.addEventListener("pointerdown", () => {
  if (!document.hasFocus()) window.focus();
}, true);

window.addEventListener("blur", () => {
  for (const k in inputDown) inputDown[k] = false;
  clearJustPressed();
});

document.querySelectorAll("[data-action]").forEach((btn) => {
  const action = btn.dataset.action;
  const isDpad = ["up", "down", "left", "right"].includes(action);

  const press = (e) => {
    if (isDpad && e.pointerType === "touch" && window.__dpadSwipeEnabled) return;
    if (e.cancelable) e.preventDefault();
    initAudio();
    if (e.pointerType === "touch" && typeof btn.setPointerCapture === "function") {
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    }
    if (!inputDown[action]) inputJustPressed[action] = true;
    inputDown[action] = true;
    btn.classList.add("active");
  };

  const release = (e) => {
    if (isDpad && e.pointerType === "touch" && window.__dpadSwipeEnabled) return;
    if (e.type === "pointerleave" && e.pointerType === "touch") return;
    if (e.cancelable) e.preventDefault();
    inputDown[action] = false;
    btn.classList.remove("active");
  };

  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("lostpointercapture", release);
  btn.addEventListener("pointerleave", release);
});

const startOverlay = document.getElementById("start-overlay");
const menuOverlay = document.getElementById("menu-overlay");
const menuInfo = document.getElementById("menu-info");
const menuParty = document.getElementById("menu-party");
const menuInventory = document.getElementById("menu-inventory");
const partyCountSpan = document.getElementById("party-count");

document.getElementById("btn-start").addEventListener("click", () => {
  initAudio();
  playBeep(660, 0.08);
  setTimeout(() => playBeep(880, 0.12), 80);
  startOverlay.classList.add("hidden");
  gameStarted = true;
});

const menuActionsMain = document.getElementById("menu-actions-main");
const menuResetConfirm = document.getElementById("menu-reset-confirm");

function showResetConfirm(show) {
  if (menuActionsMain) menuActionsMain.classList.toggle("hidden", show);
  if (menuResetConfirm) menuResetConfirm.classList.toggle("hidden", !show);
}

document.getElementById("btn-resume").addEventListener("click", () => toggleMenu(false));
document.getElementById("btn-reset").addEventListener("click", () => {
  playBeep(360, 0.05, "triangle", 0.04);
  showResetConfirm(true);
});
document.getElementById("btn-reset-cancel").addEventListener("click", () => {
  playBeep(520, 0.04, "triangle", 0.04);
  showResetConfirm(false);
});
document.getElementById("btn-reset-yes").addEventListener("click", () => {
  playBeep(220, 0.09, "sawtooth", 0.05);
  resetGame();
});

function toggleMenu(forceState) {
  menuOpen = typeof forceState === "boolean" ? forceState : !menuOpen;
  if (menuOpen) {
    showResetConfirm(false);
    const map = MAPS[state.mapId];
    menuInfo.textContent = `Zona attuale: ${map.name}`;
    partyCountSpan.textContent = String(1 + state.party.length);

    menuParty.innerHTML = "<li><strong>Nick</strong> </li>";
    state.party.forEach((fid) => {
      const f = FRIENDS_DB[fid];
      if (f) {
        const li = document.createElement("li");
        li.textContent = f.name;
        menuParty.appendChild(li);
      }
    });

    menuInventory.innerHTML = "";
    if (state.inventory.length === 0) {
      menuInventory.innerHTML = "<li><em>Zaino vuoto</em></li>";
    } else {
      state.inventory.forEach((iid) => {
        const item = ITEMS_DB[iid];
        const li = document.createElement("li");
        if (item && item.description) {
          li.innerHTML = `<strong>${item.name}</strong><br><span style="font-size:10px;color:#b8b8d0">${item.description}</span>`;
        } else {
          li.textContent = item ? item.name : iid;
        }
        menuInventory.appendChild(li);
      });
    }

    menuOverlay.classList.remove("hidden");
  } else {
    menuOverlay.classList.add("hidden");
  }
}

// ==========================================
// 7. LOGICA DI GIOCO (UPDATE)
// ==========================================
function getCurrentMap() {
  return MAPS[state.mapId];
}

function getVisibleEntities(map) {
  return (map.entities || []).filter((ent) => !(ent.hidden && ent.hidden(state)));
}

function getEntityAt(map, x, y) {
  return getVisibleEntities(map).find((ent) => ent.x === x && ent.y === y);
}

function getPortalAt(map, x, y) {
  return (map.portals || []).find((p) => p.x === x && p.y === y);
}

function isBlocked(map, x, y) {
  const rows = map.layout.length;
  const cols = map.layout[0].length;
  if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
  const ch = map.layout[y][x];
  if (SOLID_CHARS.has(ch)) return true;
  if (getEntityAt(map, x, y)) return true;
  return false;
}

function getFacingCoords(steps = 1) {
  let fx = state.x;
  let fy = state.y;
  if (state.dir === "up") fy -= steps;
  else if (state.dir === "down") fy += steps;
  else if (state.dir === "left") fx -= steps;
  else if (state.dir === "right") fx += steps;
  return { x: fx, y: fy };
}

function oppositeDir(dir) {
  if (dir === "up") return "down";
  if (dir === "down") return "up";
  if (dir === "left") return "right";
  return "left";
}

function update(dt) {
  const map = getCurrentMap();

  if (!gameStarted) {
    clearJustPressed();
    return;
  }

  if (transition.active) {
    updateTransition(dt);
    clearJustPressed();
    return;
  }

  if (inputJustPressed.menu && !dialogue.active) {
    playBeep(500, 0.05);
    toggleMenu();
    clearJustPressed();
    return;
  }

  if (menuOpen) {
    if (inputJustPressed.b) toggleMenu(false);
    clearJustPressed();
    return;
  }

  if (window.VISUALS) VISUALS.update(dt, map);

  if (dialogue.active) {
    const currentLine = dialogue.lines[dialogue.lineIndex];
    if (dialogue.charIndex < currentLine.length) {
      dialogue.charTimer += dt;
      let voiced = false;
      while (dialogue.charTimer >= 0.022 && dialogue.charIndex < currentLine.length) {
        dialogue.charTimer -= 0.022;
        const ch = currentLine[dialogue.charIndex];
        dialogue.charIndex++;
        if (!voiced && ch && !/[\s.,!?:;«»"'*]/.test(ch) && dialogue.charIndex % 3 === 1) {
          playVoiceBlip(dialogue.speaker);
          voiced = true;
        }
      }
    }

    if (isChoiceVisible()) {
      if (inputJustPressed.up) {
        dialogue.choiceIndex = (dialogue.choiceIndex - 1 + dialogue.choices.length) % dialogue.choices.length;
        playBeep(640, 0.03);
      } else if (inputJustPressed.down) {
        dialogue.choiceIndex = (dialogue.choiceIndex + 1) % dialogue.choices.length;
        playBeep(640, 0.03);
      }
    }

    if (inputJustPressed.a || (inputJustPressed.b && !isChoiceVisible())) {
      advanceDialogue();
    }

    clearJustPressed();
    return;
  }

  if (inputJustPressed.a && !player.isMoving) {
    const front = getFacingCoords(1);
    let entity = getEntityAt(map, front.x, front.y);

    // Permette di parlare con un NPC attraverso il bancone (K)
    if (!entity && tileAt(map, front.x, front.y) === "K") {
      const behind = getFacingCoords(2);
      const behindEnt = getEntityAt(map, behind.x, behind.y);
      if (behindEnt && behindEnt.type === "npc") {
        entity = behindEnt;
      }
    }

    if (entity) {
      if (entity.type === "npc" || entity.type === "dog") {
        entity.dir = oppositeDir(state.dir);
      }
      if (entity.type === "dog") {
        entity._happyUntil = Date.now() + 2800;
        if (window.VISUALS && typeof VISUALS.triggerDogLove === "function") {
          VISUALS.triggerDogLove(entity.x * TILE_SIZE, entity.y * TILE_SIZE);
        }
      }
      if (typeof entity.interact === "function") {
        entity.interact(g);
      }
    }
  }

  if (!player.isMoving) {
    let moveDir = null;
    if (inputDown.up) moveDir = "up";
    else if (inputDown.down) moveDir = "down";
    else if (inputDown.left) moveDir = "left";
    else if (inputDown.right) moveDir = "right";

    if (moveDir) {
      state.dir = moveDir;
      const target = getFacingCoords(1);
      const portal = getPortalAt(map, target.x, target.y);

      if (portal && typeof portal.checkAccess === "function" && !portal.checkAccess(g)) {
        g.say(portal.blockedSpeaker || "BLOCCATO", portal.blockedLines || ["Non puoi passare di qui."]);
      } else if (!isBlocked(map, target.x, target.y)) {
        player.isMoving = true;
        player.startX = state.x;
        player.startY = state.y;
        player.targetX = target.x;
        player.targetY = target.y;
        player.moveProgress = 0;
        player.walkStep = 1 - player.walkStep;
      }
    }
  }

  if (player.isMoving) {
    const speed = inputDown.b ? 8.5 : 5.0;
    player.moveProgress += speed * dt;

    if (player.moveProgress >= 1) {
      state.x = player.targetX;
      state.y = player.targetY;
      player.px = state.x * TILE_SIZE;
      player.py = state.y * TILE_SIZE;
      player.isMoving = false;

      player.trail.unshift({ x: state.x, y: state.y, dir: state.dir });
      if (player.trail.length > 10) player.trail.pop();

      const portal = getPortalAt(map, state.x, state.y);
      if (portal) {
        // Non salvare sul tile del portale: il salvataggio avviene a destinazione
        startTransition(portal);
      } else {
        saveGameDebounced();
        if (tileAt(map, state.x, state.y) === "E") playGrassRustle();
      }
    } else {
      const startPx = player.startX * TILE_SIZE;
      const startPy = player.startY * TILE_SIZE;
      const targetPx = player.targetX * TILE_SIZE;
      const targetPy = player.targetY * TILE_SIZE;
      player.px = startPx + (targetPx - startPx) * player.moveProgress;
      player.py = startPy + (targetPy - startPy) * player.moveProgress;
    }
  }

  clearJustPressed();
}

// ==========================================
// 8. GRAFICA 16-BIT (EDIFICI DISTINTI + ARREDI MULTI-TILE)
// ==========================================
function tileAt(map, col, row) {
  if (row < 0 || row >= map.layout.length || col < 0 || col >= map.layout[0].length) {
    return "#";
  }
  return map.layout[row][col];
}

function hash2D(col, row) {
  return Math.abs((col * 73856093) ^ (row * 19349663)) % 100;
}

function getInteriorTheme(map) {
  if (map.id === "casetta_riese" || map.id === "casa_cri") return "hell";
  if (map.id === "casa_face") return "west";
  if (map.id === "casa_ema") return "cinema";
  if (map.id === "chiesa_valla") return "church";
  if (map.id === "pale_pippo") return "pale";
  return "normal";
}

function getVallaBuildingStyle(col, row) {
  // Bar Diego (cols 2..5, rows 23..25)
  if (col >= 2 && col <= 5 && row >= 23 && row <= 25) {
    return {
      roof: ["#1e4d6b", "#133247", "#3b7ca3"],
      wall: "#fff3e0", trim: "#5c3a21", shutter: "#9e2a2b", door: "#8a5a36",
      awning: true, sign: "BAR"
    };
  }
  // Tabacchino (cols 14..17, rows 23..25)
  if (col >= 14 && col <= 17 && row >= 23 && row <= 25) {
    return {
      roof: ["#2a7f62", "#1c5742", "#47a887"],
      wall: "#eef7f5", trim: "#457b9d", shutter: "#1d3557", door: "#457b9d",
      sign: "T"
    };
  }
  // Casa di Albi (cols 3..6, rows 4..6)
  if (col >= 3 && col <= 6 && row >= 4 && row <= 6) {
    return {
      roof: ["#7b2cbf", "#5a189a", "#9d4edd"],
      wall: "#f5f3f7", trim: "#6c757d", shutter: "#5a189a", door: "#6c462b",
      chimneyCol: 6
    };
  }
  // Casa di Ema (cols 14..17, rows 4..6)
  if (col >= 14 && col <= 17 && row >= 4 && row <= 6) {
    return {
      roof: ["#2b5853", "#1b3a36", "#42857d"],
      wall: "#f8f4ec", trim: "#5c677d", shutter: "#06d6a0", door: "#5c3a21",
      flowerBox: true
    };
  }
  // Casa di Pippo (cols 21..24, rows 4..6)
  if (col >= 21 && col <= 24 && row >= 4 && row <= 6) {
    return {
      roof: ["#d64545", "#a82c2c", "#eb6b6b"],
      wall: "#f7efe5", trim: "#8d6e63", shutter: "#f77f00", door: "#8a5a36",
      chimneyCol: 21
    };
  }
  // Casa di Crose - La Taverna (cols 34..37, rows 5..7)
  if (col >= 34 && col <= 37 && row >= 5 && row <= 7) {
    return {
      roof: ["#7f4f24", "#582f0e", "#a47148"],
      wall: "#e8dfd1", trim: "#6c584c", shutter: "#9e2a2b", door: "#582f0e",
      stoneBase: true
    };
  }
  // Casa di Nick (cols 36..39, rows 11..13)
  if (col >= 36 && col <= 39 && row >= 11 && row <= 13) {
    return {
      roof: ["#3a6ea5", "#24476b", "#5c94cf"],
      wall: "#f1f5f9", trim: "#475569", shutter: "#1d3557", door: "#6c462b",
      flowerBox: true
    };
  }
  return null;
}

function drawInteriorFloor(col, row, sx, sy, map) {
  const theme = getInteriorTheme(map);
  const h = hash2D(col, row);

  if (theme === "hell") {
    ctx.fillStyle = "#3a2d34";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#2b2026";
    ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
    ctx.fillRect(sx + 15, sy, 1, TILE_SIZE);
    if (h % 7 === 0) {
      ctx.fillStyle = "#7a1c24";
      ctx.fillRect(sx + 10, sy + 10, 4, 2);
    }
  } else if (theme === "west") {
    ctx.fillStyle = "#b07142";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#8a5229";
    ctx.fillRect(sx, sy + 7, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 23, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 31, TILE_SIZE, 1);
    ctx.fillRect(sx + (row % 2 === 0 ? 10 : 22), sy, 1, 15);
  } else if (theme === "cinema") {
    ctx.fillStyle = "#2b192e";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#3b2240";
    ctx.fillRect(sx + 4, sy + 4, 24, 24);
    ctx.fillStyle = "#522f59";
    ctx.fillRect(sx + 14, sy + 14, 3, 3);
  } else if (theme === "church") {
    ctx.fillStyle = (col + row) % 2 === 0 ? "#ebe5d8" : "#dcd4c4";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#c9bfa8";
    ctx.fillRect(sx, sy + 31, TILE_SIZE, 1);
    ctx.fillRect(sx + 31, sy, 1, TILE_SIZE);
  } else if (theme === "pale") {
    if (col <= 5) {
      ctx.fillStyle = (col + row) % 2 === 0 ? "#2d3142" : "#252836";
      ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#3d4259";
      ctx.fillRect(sx + 6, sy + 6, 3, 3);
      ctx.fillRect(sx + 20, sy + 20, 3, 3);
    } else {
      ctx.fillStyle = "#d4a373";
      ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#bc8a5f";
      ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
      ctx.fillRect(sx, sy + 31, TILE_SIZE, 1);
      ctx.fillRect(sx + (row % 2 === 0 ? 12 : 24), sy, 1, 15);
    }
  } else {
    ctx.fillStyle = "#d4a373";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#bc8a5f";
    ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 31, TILE_SIZE, 1);
    ctx.fillRect(sx + (row % 2 === 0 ? 12 : 24), sy, 1, 15);
  }

  // Ombra morbida proiettata dai muri interni (dà subito profondità a tutte le stanze)
  if (tileAt(map, col, row - 1) === "X") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(sx, sy, TILE_SIZE, 5);
    ctx.fillStyle = "rgba(0, 0, 0, 0.10)";
    ctx.fillRect(sx, sy + 5, TILE_SIZE, 3);
  }
  if (tileAt(map, col - 1, row) === "X") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
    ctx.fillRect(sx, sy, 4, TILE_SIZE);
  }
}

function drawInteriorWall(col, row, sx, sy, map) {
  const theme = getInteriorTheme(map);
  const cols = map.layout[0].length;
  const winL = cols >= 11 ? 3 : 2;
  const winR = cols - 1 - winL;
  const isWinCol = row === 0 && (col === winL || col === winR);

  if (theme === "hell") {
    ctx.fillStyle = "#2e1f27";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#1c1218";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 8);
    ctx.fillStyle = "#6e2a35";
    ctx.fillRect(sx, sy + 2, TILE_SIZE, 3);

    if (isWinCol) {
      ctx.fillStyle = "#140b10";
      ctx.fillRect(sx + 6, sy + 6, 20, 15);
      ctx.fillStyle = "#d90429";
      ctx.fillRect(sx + 8, sy + 8, 16, 11);
      ctx.fillStyle = "#ff9e00";
      ctx.fillRect(sx + 10, sy + 10, 12, 7);
      // Sbarre di ferro
      ctx.fillStyle = "#1d141a";
      ctx.fillRect(sx + 12, sy + 8, 2, 11);
      ctx.fillRect(sx + 18, sy + 8, 2, 11);
    }
  } else if (theme === "west") {
    ctx.fillStyle = "#582f0e";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#3f2008";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 8);
    ctx.fillStyle = "#7f4f24";
    ctx.fillRect(sx, sy + 8, TILE_SIZE, 2);
    ctx.fillRect(sx, sy + 16, TILE_SIZE, 2);

    if (isWinCol) {
      ctx.fillStyle = "#3f2008";
      ctx.fillRect(sx + 5, sy + 5, 22, 16);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 7, sy + 7, 18, 12);
      ctx.fillStyle = "#fefae0";
      ctx.fillRect(sx + 8, sy + 8, 6, 5);
      ctx.fillStyle = "#582f0e";
      ctx.fillRect(sx + 15, sy + 7, 2, 12);
      ctx.fillRect(sx + 7, sy + 12, 18, 2);
    }
  } else if (theme === "cinema") {
    ctx.fillStyle = "#1d1122";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#7209b7";
    ctx.fillRect(sx, sy + 27, TILE_SIZE, 3);
    ctx.fillStyle = "#110a14";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 3);

    if (isWinCol) {
      // Applique morbida da sala cinema
      ctx.fillStyle = "rgba(199, 125, 255, 0.22)";
      ctx.beginPath();
      ctx.moveTo(sx + 16, sy + 14);
      ctx.lineTo(sx + 7, sy + 24);
      ctx.lineTo(sx + 25, sy + 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(sx + 13, sy + 8, 6, 10);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 14, sy + 9, 4, 7);
    }
  } else if (theme === "church") {
    ctx.fillStyle = "#d8d0c1";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#b5aa99";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 8);

    // Croce grande centrata dietro l'altare (col === 6, row === 0)
    if (row === 0 && col === 6) {
      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(sx + 13, sy + 2, 6, 26);
      ctx.fillRect(sx + 6, sy + 8, 20, 5);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 15, sy + 4, 2, 22);
      ctx.fillRect(sx + 8, sy + 10, 16, 1);
    } else if (row === 0 && (col === 2 || col === 10)) {
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(sx + 8, sy + 4, 16, 20);
      ctx.fillStyle = "#4cc9f0";
      ctx.fillRect(sx + 10, sy + 6, 12, 16);
      ctx.fillStyle = "#ef476f";
      ctx.fillRect(sx + 13, sy + 9, 6, 10);
    }
  } else if (theme === "pale") {
    // Muro seminterrato con piccole bocche di lupo in alto
    ctx.fillStyle = "#343a4d";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#242838";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 8);
    ctx.fillStyle = "#4a5169";
    ctx.fillRect(sx, sy + 2, TILE_SIZE, 3);

    if (isWinCol) {
      ctx.fillStyle = "#141620";
      ctx.fillRect(sx + 4, sy + 6, 24, 10);
      ctx.fillStyle = "#8ecae6";
      ctx.fillRect(sx + 6, sy + 8, 20, 6);
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(sx + 11, sy + 8, 2, 6);
      ctx.fillRect(sx + 19, sy + 8, 2, 6);
    }
  } else {
    ctx.fillStyle = "#3d405b";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 8);
    ctx.fillStyle = "#5c6082";
    ctx.fillRect(sx, sy + 2, TILE_SIZE, 3);

    if (isWinCol) {
      // Finestra luminosa di casa con davanzale
      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(sx + 5, sy + 5, 22, 16);
      ctx.fillStyle = "#8ecae6";
      ctx.fillRect(sx + 7, sy + 7, 18, 12);
      ctx.fillStyle = "#e0fbfc";
      ctx.fillRect(sx + 8, sy + 8, 6, 5);
      ctx.fillStyle = "#f8f9fa";
      ctx.fillRect(sx + 15, sy + 7, 2, 12);
      ctx.fillRect(sx + 7, sy + 12, 18, 2);
      ctx.fillStyle = "#8d5b3a";
      ctx.fillRect(sx + 4, sy + 20, 24, 2);
    }
  }
}
function drawRoomCorridor(sx, sy, direction) {
  // Stipite muro sopra e sotto l'apertura del corridoio
  ctx.fillStyle = "#1d1122";
  ctx.fillRect(sx, sy, TILE_SIZE, 4);
  ctx.fillRect(sx, sy + TILE_SIZE - 4, TILE_SIZE, 4);

  // Soglia in legno/ottone
  ctx.fillStyle = "#bc8a5f";
  ctx.fillRect(sx + (direction === "right" ? TILE_SIZE - 5 : 0), sy + 4, 5, TILE_SIZE - 8);

  // Passatoia rossa che invita a passare nell'altra stanza
  ctx.fillStyle = "#c1121f";
  ctx.fillRect(sx, sy + 8, TILE_SIZE, TILE_SIZE - 16);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(sx, sy + 8, TILE_SIZE, 2);
  ctx.fillRect(sx, sy + TILE_SIZE - 10, TILE_SIZE, 2);

  // Freccia animata discreta sul tappeto
  const shift = Math.floor(Date.now() / 320) % 2 === 0 ? 1 : -1;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px monospace";
  ctx.fillText(direction === "right" ? "▶" : "◀", sx + 11 + shift, sy + 20);
}

function drawBiomeBase(col, row, sx, sy, map) {
  const h = hash2D(col, row);

  if (map.id === "vedelago") {
    ctx.fillStyle = "#e0b675";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    if (h < 35) {
      ctx.fillStyle = "#d3a55f";
      ctx.fillRect(sx + (h % 12) + 2, sy + ((h * 3) % 14) + 4, 12, 3);
    }
    if (h % 7 === 0) {
      ctx.fillStyle = "#b58445";
      ctx.fillRect(sx + 8, sy + 20, 3, 2);
      ctx.fillRect(sx + 21, sy + 10, 2, 2);
    }
    return;
  }

  if (map.id === "riese") {
    ctx.fillStyle = "#2d2128";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    if (h < 40) {
      ctx.fillStyle = "#3b2c35";
      ctx.fillRect(sx + (h % 14) + 2, sy + ((h * 5) % 14) + 2, 10, 8);
    }
    ctx.fillStyle = "#1f161b";
    ctx.fillRect(sx + 6, sy + 10, 6, 2);
    ctx.fillRect(sx + 18, sy + 22, 8, 2);
    if (h === 15 || h === 52 || h === 88) {
      ctx.fillStyle = "#b51724";
      ctx.fillRect(sx + 13, sy + 15, 5, 2);
      ctx.fillStyle = "#ff6d00";
      ctx.fillRect(sx + 15, sy + 15, 2, 2);
    }
    return;
  }

  ctx.fillStyle = "#62b24c";
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

  if (h < 35) {
    ctx.fillStyle = "#56a142";
    ctx.fillRect(sx + (h % 14) + 2, sy + ((h * 3) % 14) + 2, 10, 8);
  }
  ctx.fillStyle = "#488f36";
  ctx.fillRect(sx + 5 + (h % 5), sy + 9, 2, 4);
  ctx.fillRect(sx + 8 + (h % 5), sy + 11, 2, 3);
  ctx.fillRect(sx + 20, sy + 20 + (h % 4), 2, 4);

  if (h === 12 || h === 47 || h === 83) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx + 14, sy + 14, 4, 4);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 15, sy + 15, 2, 2);
  } else if (h === 29 || h === 66) {
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 9, sy + 21, 3, 3);
  }
}

function drawPavedPlaza(sx, sy) {
  ctx.fillStyle = "#dfd7c8";
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = "#c9bfa8";
  ctx.fillRect(sx + 1, sy + 1, 14, 14);
  ctx.fillRect(sx + 17, sy + 17, 14, 14);
  ctx.fillStyle = "#b5aa92";
  ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
  ctx.fillRect(sx + 15, sy, 1, TILE_SIZE);
}

function drawDirtRoad(col, row, sx, sy, map) {
  const h = hash2D(col, row);
  const nDirt = tileAt(map, col, row - 1) === "d";
  const sDirt = tileAt(map, col, row + 1) === "d";

  ctx.fillStyle = "#b5835a";
  ctx.fillRect(sx, sy + (nDirt ? 0 : 3), TILE_SIZE, TILE_SIZE - (nDirt ? 0 : 3) - (sDirt ? 0 : 3));

  ctx.fillStyle = "#986b43";
  if (!nDirt) ctx.fillRect(sx, sy + 3, TILE_SIZE, 2);
  if (!sDirt) ctx.fillRect(sx, sy + TILE_SIZE - 5, TILE_SIZE, 2);

  ctx.fillStyle = "#8a5a36";
  ctx.fillRect(sx + 5 + (h % 7), sy + 10, 4, 3);
  ctx.fillRect(sx + 18, sy + 19 + (h % 4), 5, 2);
  ctx.fillStyle = "#d4a373";
  ctx.fillRect(sx + 11, sy + 14, 3, 2);
}

function drawConcretePlaza(col, row, sx, sy, map) {
  ctx.fillStyle = "#ced4da";
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

  ctx.fillStyle = "#adb5bd";
  ctx.fillRect(sx, sy + 15, TILE_SIZE, 1);
  ctx.fillRect(sx + 15, sy, 1, TILE_SIZE);

  const nSame = tileAt(map, col, row - 1) === "p" || tileAt(map, col, row - 1) === ",";
  const sSame = tileAt(map, col, row + 1) === "p";
  const wSame = tileAt(map, col - 1, row) === "p";
  const eSame = tileAt(map, col + 1, row) === "p" || tileAt(map, col + 1, row) === "S" || tileAt(map, col + 1, row) === "G";

  ctx.fillStyle = "#6c757d";
  if (!nSame) ctx.fillRect(sx, sy, TILE_SIZE, 3);
  if (!sSame) ctx.fillRect(sx, sy + TILE_SIZE - 3, TILE_SIZE, 3);
  if (!wSame) ctx.fillRect(sx, sy, 3, TILE_SIZE);
  if (!eSame) ctx.fillRect(sx + TILE_SIZE - 3, sy, 3, TILE_SIZE);

  const h = hash2D(col, row);
  if (h % 5 === 0) {
    ctx.fillStyle = "#b8c0c8";
    ctx.fillRect(sx + 6, sy + 6, 4, 4);
  }
}

function drawBasketCourt(col, row, sx, sy, map) {
  const nCourt = tileAt(map, col, row - 1) === "b";
  const sCourt = tileAt(map, col, row + 1) === "b";
  const wCourt = tileAt(map, col - 1, row) === "b";
  const eCourt = tileAt(map, col + 1, row) === "b";

  ctx.fillStyle = "#264653";
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

  const pT = nCourt ? 0 : 4;
  const pB = sCourt ? 0 : 4;
  const pL = wCourt ? 0 : 4;
  const pR = eCourt ? 0 : 4;
  ctx.fillStyle = "#c85a32";
  ctx.fillRect(sx + pL, sy + pT, TILE_SIZE - pL - pR, TILE_SIZE - pT - pB);

  ctx.fillStyle = "#f8f9fa";
  if (!nCourt) ctx.fillRect(sx + pL, sy + 4, TILE_SIZE - pL - pR, 2);
  if (!sCourt) ctx.fillRect(sx + pL, sy + TILE_SIZE - 6, TILE_SIZE - pL - pR, 2);
  if (!wCourt) ctx.fillRect(sx + 4, sy + pT, 2, TILE_SIZE - pT - pB);
  if (!eCourt) ctx.fillRect(sx + TILE_SIZE - 6, sy + pT, 2, TILE_SIZE - pT - pB);

  const isTopHalf = row === 24;
  const isBotHalf = row === 25;

  if ((col === 20 || col === 21) && (isTopHalf || isBotHalf)) {
    const paintY = isTopHalf ? sy + 8 : sy;
    const paintH = 24;
    const paintW = col === 20 ? 26 : 16;
    const paintX = col === 20 ? sx + 6 : sx;

    ctx.fillStyle = "#2a527a";
    ctx.fillRect(paintX, paintY, paintW, paintH);

    ctx.fillStyle = "#f8f9fa";
    if (isTopHalf) ctx.fillRect(paintX, paintY, paintW, 2);
    if (isBotHalf) ctx.fillRect(paintX, paintY + paintH - 2, paintW, 2);
    if (col === 21) ctx.fillRect(paintX + paintW - 2, paintY, 2, paintH);

    if (col === 20) {
      ctx.fillStyle = "#adb5bd";
      if (isTopHalf) {
        ctx.fillRect(sx + 5, sy + 20, 4, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 8, sy + 22, 3, 10);
        ctx.fillStyle = "#ff6b00";
        ctx.fillRect(sx + 11, sy + 29, 7, 3);
      } else {
        ctx.fillRect(sx + 5, sy, 4, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 8, sy, 3, 10);
        ctx.fillStyle = "#e9ecef";
        ctx.fillRect(sx + 12, sy, 5, 5);
      }
    }
  }

  if ((col === 26 || col === 27) && (isTopHalf || isBotHalf)) {
    const paintY = isTopHalf ? sy + 8 : sy;
    const paintH = 24;
    const paintW = col === 27 ? 26 : 16;
    const paintX = col === 26 ? sx + 16 : sx;

    ctx.fillStyle = "#2a527a";
    ctx.fillRect(paintX, paintY, paintW, paintH);

    ctx.fillStyle = "#f8f9fa";
    if (isTopHalf) ctx.fillRect(paintX, paintY, paintW, 2);
    if (isBotHalf) ctx.fillRect(paintX, paintY + paintH - 2, paintW, 2);
    if (col === 26) ctx.fillRect(paintX, paintY, 2, paintH);

    if (col === 27) {
      ctx.fillStyle = "#adb5bd";
      if (isTopHalf) {
        ctx.fillRect(sx + 23, sy + 20, 4, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 21, sy + 22, 3, 10);
        ctx.fillStyle = "#ff6b00";
        ctx.fillRect(sx + 14, sy + 29, 7, 3);
      } else {
        ctx.fillRect(sx + 23, sy, 4, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + 21, sy, 3, 10);
        ctx.fillStyle = "#e9ecef";
        ctx.fillRect(sx + 15, sy, 5, 5);
      }
    }
  }

  if (col === 23) {
    ctx.fillStyle = "#f8f9fa";
    ctx.fillRect(sx + TILE_SIZE - 1, sy + pT, 1, TILE_SIZE - pT - pB);
    if (isTopHalf || isBotHalf) {
      ctx.beginPath();
      if (isTopHalf) ctx.arc(sx + TILE_SIZE, sy + TILE_SIZE, 14, Math.PI, Math.PI * 1.5);
      else ctx.arc(sx + TILE_SIZE, sy, 14, Math.PI * 0.5, Math.PI);
      ctx.strokeStyle = "#f8f9fa";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (col === 24) {
    ctx.fillStyle = "#f8f9fa";
    ctx.fillRect(sx, sy + pT, 1, TILE_SIZE - pT - pB);
    if (isTopHalf || isBotHalf) {
      ctx.beginPath();
      if (isTopHalf) ctx.arc(sx, sy + TILE_SIZE, 14, Math.PI * 1.5, Math.PI * 2);
      else ctx.arc(sx, sy, 14, 0, Math.PI * 0.5);
      ctx.strokeStyle = "#f8f9fa";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawVendingMachine(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(sx + 4, sy + 27, 24, 4);

  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(sx + 4, sy + 2, 24, 27);
  ctx.fillStyle = "#e63946";
  ctx.fillRect(sx + 5, sy + 3, 22, 25);

  ctx.fillStyle = "#2b2d42";
  ctx.fillRect(sx + 7, sy + 5, 13, 9);
  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(sx + 8, sy + 7, 3, 5);
  ctx.fillStyle = "#4cc9f0";
  ctx.fillRect(sx + 12, sy + 7, 3, 5);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(sx + 16, sy + 7, 3, 5);

  ctx.fillStyle = "#1d3557";
  ctx.fillRect(sx + 7, sy + 15, 13, 7);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(sx + 8, sy + 17, 5, 3);
  ctx.fillRect(sx + 14, sy + 17, 5, 3);

  ctx.fillStyle = "#adb5bd";
  ctx.fillRect(sx + 21, sy + 7, 4, 10);
  ctx.fillStyle = "#111111";
  ctx.fillRect(sx + 8, sy + 24, 12, 3);
}

function drawTableWithChairs(col, row, sx, sy, map) {
  const nSame = tileAt(map, col, row - 1) === "k";
  const sSame = tileAt(map, col, row + 1) === "k";
  const wSame = tileAt(map, col - 1, row) === "k";
  const eSame = tileAt(map, col + 1, row) === "k";

  const theme = getInteriorTheme(map);
  const topCol = theme === "hell" ? "#5c2d35" : theme === "west" ? "#8a5229" : "#c68642";
  const trimCol = theme === "hell" ? "#3b181f" : "#6c462b";
  const legCol = "#3f2411";

  const pL = wSame ? 0 : 4;
  const pR = eSame ? 0 : 4;
  const pT = nSame ? 0 : 7;
  const pB = sSame ? 0 : 8;

  if (!nSame) {
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + 10, sy + 1, 12, 6);
    ctx.fillStyle = "#9c6644";
    ctx.fillRect(sx + 11, sy + 2, 10, 3);
  }
  if (!sSame) {
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + 10, sy + TILE_SIZE - 8, 12, 6);
    ctx.fillStyle = "#9c6644";
    ctx.fillRect(sx + 11, sy + TILE_SIZE - 6, 10, 3);
  }
  if (!wSame && nSame === sSame) {
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + 1, sy + 11, 5, 10);
  }
  if (!eSame && nSame === sSame) {
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + TILE_SIZE - 6, sy + 11, 5, 10);
  }

  if (!sSame) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(sx + pL, sy + TILE_SIZE - pB, TILE_SIZE - pL - pR, 4);
  }

  const w = TILE_SIZE - pL - pR;
  const h = TILE_SIZE - pT - pB;
  ctx.fillStyle = legCol;
  ctx.fillRect(sx + pL, sy + pT, w, h);

  const innerT = nSame ? 0 : 2;
  const innerB = sSame ? 0 : 4;
  const innerL = wSame ? 0 : 2;
  const innerR = eSame ? 0 : 2;
  ctx.fillStyle = topCol;
  ctx.fillRect(sx + pL + innerL, sy + pT + innerT, w - innerL - innerR, h - innerT - innerB);

  if (!sSame) {
    ctx.fillStyle = trimCol;
    ctx.fillRect(sx + pL + innerL, sy + TILE_SIZE - pB - 4, w - innerL - innerR, 3);
  }

  const d = hash2D(col, row);
  if (d % 3 === 0) {
    ctx.fillStyle = "#f8f9fa";
    ctx.fillRect(sx + 12, sy + 13, 6, 5);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 14, sy + 14, 2, 2);
  } else if (d % 5 === 0) {
    ctx.fillStyle = "#e9c46a";
    ctx.fillRect(sx + 15, sy + 14, 4, 4);
  }
}

function drawSofaTile(col, row, sx, sy, map) {
  const nSame = tileAt(map, col, row - 1) === "a";
  const sSame = tileAt(map, col, row + 1) === "a";
  const wSame = tileAt(map, col - 1, row) === "a";
  const eSame = tileAt(map, col + 1, row) === "a";

  const theme = getInteriorTheme(map);
  const mainCol = theme === "west" ? "#9e2a2b" : theme === "pale" ? "#3a86ff" : "#457b9d";
  const darkCol = theme === "west" ? "#6b1b1c" : theme === "pale" ? "#1d4ed8" : "#1d3557";
  const lightCol = theme === "west" ? "#c94c4c" : theme === "pale" ? "#60a5fa" : "#70a1c7";

  const isVerticalArm = (nSame || sSame) && !wSame && !eSame;

  if (isVerticalArm) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(sx + 4, sy, 25, TILE_SIZE);

    ctx.fillStyle = lightCol;
    ctx.fillRect(sx + 5, sy, 18, TILE_SIZE);
    ctx.fillStyle = darkCol;
    ctx.fillRect(sx + 21, sy, 8, TILE_SIZE);
    ctx.fillStyle = mainCol;
    ctx.fillRect(sx + 22, sy, 6, TILE_SIZE);

    if (!sSame) {
      ctx.fillStyle = darkCol;
      ctx.fillRect(sx + 5, sy + TILE_SIZE - 6, 24, 6);
    }
    ctx.fillStyle = darkCol;
    ctx.fillRect(sx + 5, sy + 1, 16, 1);
  } else {
    const pL = wSame ? 0 : 3;
    const pR = eSame ? 0 : 3;

    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(sx + pL, sy + 25, TILE_SIZE - pL - pR, 4);

    ctx.fillStyle = darkCol;
    ctx.fillRect(sx + pL, sy + 4, TILE_SIZE - pL - pR, 10);
    ctx.fillStyle = mainCol;
    ctx.fillRect(sx + pL + (wSame ? 0 : 2), sy + 5, TILE_SIZE - pL - pR - (wSame ? 0 : 2) - (eSame ? 0 : 2), 8);

    ctx.fillStyle = lightCol;
    ctx.fillRect(sx + pL, sy + 14, TILE_SIZE - pL - pR, sSame ? 18 : 11);

    if (!sSame) {
      ctx.fillStyle = darkCol;
      ctx.fillRect(sx + pL, sy + 24, TILE_SIZE - pL - pR, 2);
    }

    if (!eSame && sSame) {
      ctx.fillStyle = darkCol;
      ctx.fillRect(sx + 21, sy + 4, 8, 28);
      ctx.fillStyle = mainCol;
      ctx.fillRect(sx + 22, sy + 5, 6, 27);
    } else {
      if (!wSame) {
        ctx.fillStyle = darkCol;
        ctx.fillRect(sx + 2, sy + 10, 5, 16);
      }
      if (!eSame) {
        ctx.fillStyle = darkCol;
        ctx.fillRect(sx + TILE_SIZE - 7, sy + 10, 5, 16);
      }
    }
  }
}



 function drawTVTile(col, row, sx, sy, map) {
  const leftSame = tileAt(map, col - 1, row) === "i";
  const rightSame = tileAt(map, col + 1, row) === "i";
  const isCinema = getInteriorTheme(map) === "cinema";

  if (isCinema && (leftSame || rightSame)) {
    const pL = leftSame ? 0 : 2;
    const pR = rightSame ? 0 : 2;
    const w = TILE_SIZE - pL - pR;

    // Mobile porta-TV scuro + soundbar sotto lo schermo
    ctx.fillStyle = "#2b2118";
    ctx.fillRect(sx + pL, sy + 20, w, 10);
    ctx.fillStyle = "#4a3728";
    ctx.fillRect(sx + pL + (leftSame ? 0 : 2), sy + 22, w - (leftSame ? 0 : 2) - (rightSame ? 0 : 2), 6);
    ctx.fillStyle = "#161822";
    ctx.fillRect(sx + pL + (leftSame ? 0 : 4), sy + 21, w - (leftSame ? 0 : 4) - (rightSame ? 0 : 4), 3);

    // Cornice maxi-TV nera sottile
    ctx.fillStyle = "#11121a";
    ctx.fillRect(sx + pL, sy + 2, w, 19);

    // Pannello schermo acceso
    const sL = leftSame ? 0 : 4;
    const sR = rightSame ? 0 : 4;
    const sW = TILE_SIZE - sL - sR;
    ctx.fillStyle = "#48cae4";
    ctx.fillRect(sx + sL, sy + 4, sW, 14);
    ctx.fillStyle = "#0096c7";
    ctx.fillRect(sx + sL, sy + 14, sW, 4);

    // Riflesso sullo schermo + LED di accensione
    if (!leftSame) {
      ctx.fillStyle = "#caf0f8";
      ctx.fillRect(sx + 6, sy + 6, 12, 4);
      ctx.fillRect(sx + 6, sy + 10, 6, 2);
    }
    if (!rightSame) {
      ctx.fillStyle = "#06d6a0";
      ctx.fillRect(sx + TILE_SIZE - 7, sy + 19, 3, 1.5);
    }
  } else if (leftSame || rightSame) {
    const pL = leftSame ? 0 : 3;
    const pR = rightSame ? 0 : 3;
    const w = TILE_SIZE - pL - pR;
    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + pL, sy + 18, w, 11);
    ctx.fillStyle = "#6c462b";
    ctx.fillRect(sx + pL + (leftSame ? 0 : 2), sy + 20, w - (leftSame ? 0 : 2) - (rightSame ? 0 : 2), 7);

    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + pL, sy + 3, w, 17);
    ctx.fillStyle = "#48cae4";
    ctx.fillRect(sx + pL + (leftSame ? 0 : 2), sy + 5, w - (leftSame ? 0 : 2) - (rightSame ? 0 : 2), 13);
    ctx.fillStyle = "#caf0f8";
    ctx.fillRect(sx + pL + 4, sy + 7, 10, 4);
  } else {
    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + 3, sy + 18, 26, 11);
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + 4, sy + 4, 24, 16);
    ctx.fillStyle = "#48cae4";
    ctx.fillRect(sx + 6, sy + 6, 20, 12);
    ctx.fillStyle = "#caf0f8";
    ctx.fillRect(sx + 8, sy + 8, 6, 4);
  }
}

function drawComputerTile(col, row, sx, sy, map) {
  const wSame = tileAt(map, col - 1, row) === "c";
  const eSame = tileAt(map, col + 1, row) === "c";
  const pL = wSame ? 0 : 2;
  const pR = eSame ? 0 : 2;
  const w = TILE_SIZE - pL - pR;

  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(sx + pL, sy + 13, w, 16);
  ctx.fillStyle = "#8d5b3a";
  ctx.fillRect(sx + pL + (wSame ? 0 : 2), sy + 15, w - (wSame ? 0 : 2) - (eSame ? 0 : 2), 11);

  if (!wSame || eSame) {
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + 7, sy + 3, 18, 13);
    ctx.fillStyle = "#06d6a0";
    ctx.fillRect(sx + 9, sy + 5, 14, 9);
    ctx.fillStyle = "#dee2e6";
    ctx.fillRect(sx + 9, sy + 19, 14, 4);
  }
}

function drawBedTile(col, row, sx, sy, map) {
  const wSame = tileAt(map, col - 1, row) === "L";
  const eSame = tileAt(map, col + 1, row) === "L";
  const theme = getInteriorTheme(map);
  const blanketCol = theme === "hell" ? "#9d0208" : theme === "west" ? "#bc6c25" : "#e63946";

  const pL = wSame ? 0 : 2;
  const pR = eSame ? 0 : 2;
  const w = TILE_SIZE - pL - pR;

  ctx.fillStyle = "#6c462b";
  ctx.fillRect(sx + pL, sy + 3, w, 26);
  ctx.fillStyle = blanketCol;
  ctx.fillRect(sx + pL + (wSame ? 0 : 2), sy + 11, w - (wSame ? 0 : 2) - (eSame ? 0 : 2), 16);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(sx + 5, sy + 5, 22, 7);
}

function drawCinemaSeat(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(sx + 4, sy + 24, 24, 5);
  ctx.fillStyle = "#780000";
  ctx.fillRect(sx + 4, sy + 6, 24, 19);
  ctx.fillStyle = "#c1121f";
  ctx.fillRect(sx + 6, sy + 7, 20, 10);
  ctx.fillStyle = "#e63946";
  ctx.fillRect(sx + 7, sy + 17, 18, 7);
  ctx.fillStyle = "#4a0000";
  ctx.fillRect(sx + 4, sy + 13, 3, 12);
  ctx.fillRect(sx + 25, sy + 13, 3, 12);
}

function drawShelfTile(sx, sy) {
  ctx.fillStyle = "#4a2c16";
  ctx.fillRect(sx, sy + 2, TILE_SIZE, 28);
  ctx.fillStyle = "#6c462b";
  ctx.fillRect(sx + 2, sy + 4, TILE_SIZE - 4, 22);
  ctx.fillStyle = "#2b190c";
  ctx.fillRect(sx + 2, sy + 13, TILE_SIZE - 4, 2);
  ctx.fillRect(sx + 2, sy + 23, TILE_SIZE - 4, 2);

  ctx.fillStyle = "#06d6a0";
  ctx.fillRect(sx + 4, sy + 6, 4, 7);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(sx + 11, sy + 6, 4, 7);
  ctx.fillStyle = "#ef476f";
  ctx.fillRect(sx + 18, sy + 5, 4, 8);
  ctx.fillStyle = "#4cc9f0";
  ctx.fillRect(sx + 24, sy + 6, 4, 7);

  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(sx + 5, sy + 16, 5, 7);
  ctx.fillStyle = "#ff9f1c";
  ctx.fillRect(sx + 14, sy + 16, 5, 7);
  ctx.fillStyle = "#9b5de5";
  ctx.fillRect(sx + 22, sy + 16, 5, 7);
}

function drawKitchenTile(ch, sx, sy) {
  if (ch === "g") {
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + 4, sy + 2, 24, 28);
    ctx.fillStyle = "#f8f9fa";
    ctx.fillRect(sx + 6, sy + 4, 20, 24);
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + 6, sy + 12, 20, 2);
    ctx.fillStyle = "#495057";
    ctx.fillRect(sx + 22, sy + 6, 2, 4);
    ctx.fillRect(sx + 22, sy + 16, 2, 6);
  } else if (ch === "w") {
    ctx.fillStyle = "#dee2e6";
    ctx.fillRect(sx + 1, sy + 4, 30, 24);
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + 5, sy + 8, 22, 16);
    ctx.fillStyle = "#48cae4";
    ctx.fillRect(sx + 7, sy + 10, 18, 12);
    ctx.fillStyle = "#495057";
    ctx.fillRect(sx + 14, sy + 5, 4, 5);
  } else {
    ctx.fillStyle = "#ced4da";
    ctx.fillRect(sx + 1, sy + 4, 30, 24);
    ctx.fillStyle = "#e9ecef";
    ctx.fillRect(sx + 2, sy + 5, 28, 14);
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(sx + 6, sy + 7, 7, 7);
    ctx.fillRect(sx + 18, sy + 7, 7, 7);
    ctx.fillStyle = "#ef476f";
    ctx.fillRect(sx + 8, sy + 9, 3, 3);
    ctx.fillStyle = "#6c757d";
    ctx.fillRect(sx + 2, sy + 20, 28, 7);
  }
}

function drawStairs(ch, col, row, sx, sy, map) {
  const goingDown = ch === "s";
  const isTop = tileAt(map, col, row - 1) !== ch;
  const isLeft = tileAt(map, col - 1, row) !== ch;
  const isRight = tileAt(map, col + 1, row) !== ch;

  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

  const pL = isLeft ? 4 : 0;
  const pR = isRight ? 4 : 0;

  if (isLeft) {
    ctx.fillStyle = "#8d5524";
    ctx.fillRect(sx, sy, 4, TILE_SIZE);
    ctx.fillStyle = "#c68642";
    ctx.fillRect(sx + 1, sy, 2, TILE_SIZE);
  }
  if (isRight) {
    ctx.fillStyle = "#8d5524";
    ctx.fillRect(sx + TILE_SIZE - 4, sy, 4, TILE_SIZE);
    ctx.fillStyle = "#c68642";
    ctx.fillRect(sx + TILE_SIZE - 3, sy, 2, TILE_SIZE);
  }

  for (let i = 0; i < 4; i++) {
    const stepIdx = isTop ? i : i + 4;
    const shade = goingDown ? (220 - stepIdx * 22) : (90 + stepIdx * 18);
    ctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.8)}, ${Math.round(shade * 0.58)})`;
    ctx.fillRect(sx + pL, sy + i * 8, TILE_SIZE - pL - pR, 6);
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(sx + pL, sy + i * 8 + 6, TILE_SIZE - pL - pR, 2);
  }

  if (!isTop && isLeft) {
    ctx.fillStyle = "rgba(0,0,0,0.68)";
    ctx.fillRect(sx + 14, sy + 7, 36, 16);
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 11px monospace";
    ctx.fillText(goingDown ? "▼ GIÙ" : "▲ SU", sx + 16, sy + 19);
  }
}

function drawGymEquipment(ch, col, row, sx, sy, map) {
  if (ch === "x") {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(sx + 16, sy + 28, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + 15, sy + 1, 2, 6);
    ctx.fillStyle = "#9d0208";
    ctx.fillRect(sx + 10, sy + 6, 12, 20);
    ctx.fillStyle = "#d90429";
    ctx.fillRect(sx + 11, sy + 7, 10, 17);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx + 11, sy + 12, 10, 3);
  } else {
    const wSame = tileAt(map, col - 1, row) === "o";
    const eSame = tileAt(map, col + 1, row) === "o";
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(sx + 3, sy + 23, 26, 4);
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + (wSame ? 0 : 4), sy + 15, TILE_SIZE - (wSame ? 0 : 4) - (eSame ? 0 : 4), 3);
    if (!wSame) {
      ctx.fillStyle = "#1d1e2c";
      ctx.fillRect(sx + 3, sy + 9, 4, 15);
      ctx.fillStyle = "#495057";
      ctx.fillRect(sx + 8, sy + 11, 3, 11);
    }
    if (!eSame) {
      ctx.fillStyle = "#1d1e2c";
      ctx.fillRect(sx + 25, sy + 9, 4, 15);
      ctx.fillStyle = "#495057";
      ctx.fillRect(sx + 21, sy + 11, 3, 11);
    }
  }
}

function drawChurchInteriorTile(ch, col, row, sx, sy, map) {
  if (ch === "h") {
    const wSame = tileAt(map, col - 1, row) === "h";
    const eSame = tileAt(map, col + 1, row) === "h";
    const pL = wSame ? 0 : 2;
    const pR = eSame ? 0 : 2;
    const w = TILE_SIZE - pL - pR;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(sx + pL, sy + 22, w, 4);
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + pL, sy + 9, w, 14);
    ctx.fillStyle = "#8d5b3a";
    ctx.fillRect(sx + pL + (wSame ? 0 : 1), sy + 10, w - (wSame ? 0 : 1) - (eSame ? 0 : 1), 5);
    ctx.fillRect(sx + pL + (wSame ? 0 : 1), sy + 17, w - (wSame ? 0 : 1) - (eSame ? 0 : 1), 4);
  } else if (ch === "l") {
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(sx + 2, sy + 25, 28, 5);
    ctx.fillStyle = "#d4a373";
    ctx.fillRect(sx + 2, sy + 8, 28, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx + 3, sy + 6, 26, 12);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 15, sy + 3, 2, 9);
    ctx.fillRect(sx + 12, sy + 5, 8, 2);
    ctx.fillRect(sx + 6, sy + 4, 2, 5);
    ctx.fillRect(sx + 24, sy + 4, 2, 5);
  }
}

function drawTallGrass(sx, sy, foregroundOnly = false, col = 0, row = 0) {
  if (!foregroundOnly) {
    ctx.fillStyle = "#3f8c32";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#2b6e22";
    ctx.fillRect(sx + 2, sy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  const sway = Math.round(Math.sin(Date.now() / 480 + col * 0.9 + row * 0.6) * 1.1);
  const rows = foregroundOnly ? [20, 26] : [6, 13, 20, 26];
  rows.forEach((ry, idx) => {
    const shift = (idx % 2) * 4;
    for (let x = 2 + shift; x < TILE_SIZE - 3; x += 7) {
      ctx.fillStyle = "#1b4d16";
      ctx.fillRect(sx + x, sy + ry - 3, 4, 7);
      ctx.fillStyle = "#2d7a25";
      ctx.fillRect(sx + x + sway, sy + ry - 5, 3, 6);
      ctx.fillStyle = "#70c94f";
      ctx.fillRect(sx + x + 1 + sway, sy + ry - 6, 2, 3);
    }
  });
}

function drawLavaTile(col, row, sx, sy, map) {
  const now = Date.now();
  const nLava = tileAt(map, col, row - 1) === "~";
  const sLava = tileAt(map, col, row + 1) === "~";
  const wLava = tileAt(map, col - 1, row) === "~";
  const eLava = tileAt(map, col + 1, row) === "~";

  const drawLayer = (pad, rad, color) => {
    const pT = nLava ? 0 : pad;
    const pB = sLava ? 0 : pad;
    const pL = wLava ? 0 : pad;
    const pR = eLava ? 0 : pad;
    ctx.fillStyle = color;
    fillCustomRoundedRect(
      sx + pL,
      sy + pT,
      TILE_SIZE - pL - pR,
      TILE_SIZE - pT - pB,
      !nLava && !wLava ? rad : 0,
      !nLava && !eLava ? rad : 0,
      !sLava && !eLava ? rad : 0,
      !sLava && !wLava ? rad : 0
    );
  };

  // Sponda vulcanica scura -> bordo incandescente -> magma vivo
  drawLayer(1, 12, "#3a1216");
  drawLayer(3, 10, "#9d0208");
  drawLayer(5, 8, "#d90429");

  // Correnti lente di lava arancione
  const drift = Math.round(Math.sin(now / 520 + col * 1.1 + row * 0.8) * 2.5);
  ctx.fillStyle = "#ff5400";
  ctx.fillRect(sx + 7 + drift, sy + 9, 12, 4);
  ctx.fillRect(sx + 11 - drift, sy + 20, 11, 4);

  // Bolla di magma che si gonfia e scoppia lentamente
  const h = hash2D(col, row);
  const cycle = Math.floor(now / 150 + h) % 24;
  const bx = sx + 9 + (h % 13);
  const by = sy + 9 + ((h * 3) % 13);
  if (cycle < 4) {
    ctx.fillStyle = "#ff9e00";
    ctx.beginPath();
    ctx.arc(bx, by, 2 + cycle * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(bx - 1, by - 1, 2, 2);
  } else if (cycle === 4) {
    // Anello dello scoppio
    ctx.strokeStyle = "#ffea00";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFlameTile(col, row, sx, sy) {
  const phase = Math.floor(Date.now() / 130 + col * 3 + row * 5) % 4;
  const sway = phase === 1 ? -1 : phase === 3 ? 1 : 0;
  const tall = phase % 2 === 0 ? 2 : 0;

  ctx.fillStyle = "#3d1e1e";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 26, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9d0208";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 25, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e85d04";
  ctx.fillRect(sx + 8 + sway, sy + 14 - tall, 16, 12 + tall);
  ctx.fillRect(sx + 10 + sway, sy + 8 - tall, 12, 8);
  ctx.fillRect(sx + 13 + sway, sy + 4 - tall, 6, 6);

  ctx.fillStyle = "#faa307";
  ctx.fillRect(sx + 10 + sway, sy + 15, 12, 10);
  ctx.fillRect(sx + 12 + sway, sy + 10 - tall, 8, 6);

  ctx.fillStyle = "#ffea00";
  ctx.fillRect(sx + 13 + sway, sy + 17, 6, 8);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(sx + 14 + sway, sy + 21, 4, 4);
}

function drawObsidianRock(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 27, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#16121a";
  ctx.fillRect(sx + 4, sy + 12, 24, 15);
  ctx.fillRect(sx + 7, sy + 6, 18, 8);
  ctx.fillRect(sx + 11, sy + 2, 10, 5);

  ctx.fillStyle = "#322938";
  ctx.fillRect(sx + 6, sy + 13, 18, 12);
  ctx.fillRect(sx + 9, sy + 7, 12, 7);

  ctx.fillStyle = "#5a3e5e";
  ctx.fillRect(sx + 10, sy + 7, 5, 4);
  ctx.fillStyle = "#9d0208";
  ctx.fillRect(sx + 6, sy + 24, 20, 3);
}

function drawCactus(col, row, sx, sy) {
  const h = hash2D(col, row);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 28, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1b4332";
  ctx.fillRect(sx + 12, sy + 4, 8, 24);
  ctx.fillStyle = "#2d6a4f";
  ctx.fillRect(sx + 13, sy + 5, 6, 22);
  ctx.fillStyle = "#52b788";
  ctx.fillRect(sx + 15, sy + 6, 2, 20);

  ctx.fillStyle = "#1b4332";
  ctx.fillRect(sx + 5, sy + 10, 4, 9);
  ctx.fillRect(sx + 7, sy + 15, 6, 4);
  ctx.fillStyle = "#2d6a4f";
  ctx.fillRect(sx + 6, sy + 11, 2, 7);
  ctx.fillRect(sx + 8, sy + 16, 4, 2);

  if (h % 4 !== 0) {
    ctx.fillStyle = "#1b4332";
    ctx.fillRect(sx + 23, sy + 8, 4, 10);
    ctx.fillRect(sx + 19, sy + 14, 6, 4);
    ctx.fillStyle = "#2d6a4f";
    ctx.fillRect(sx + 24, sy + 9, 2, 8);
    ctx.fillRect(sx + 20, sy + 15, 4, 2);
  }

  if (h % 3 === 0) {
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(sx + 14, sy + 2, 4, 3);
  }
}

function drawCanyonRock(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.fillRect(sx + 2, sy + 25, 28, 5);

  ctx.fillStyle = "#6b2d1b";
  ctx.fillRect(sx + 2, sy + 6, 28, 22);
  ctx.fillStyle = "#9c4328";
  ctx.fillRect(sx + 3, sy + 7, 26, 18);
  ctx.fillStyle = "#c4623d";
  ctx.fillRect(sx + 4, sy + 5, 24, 6);
  ctx.fillStyle = "#e08458";
  ctx.fillRect(sx + 6, sy + 6, 18, 3);

  ctx.fillStyle = "#7a331f";
  ctx.fillRect(sx + 4, sy + 15, 24, 2);
  ctx.fillRect(sx + 5, sy + 20, 22, 2);
}

function drawSmallTree(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 27, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#6c462b";
  ctx.fillRect(sx + 13, sy + 19, 6, 9);
  ctx.fillStyle = "#8d5b3a";
  ctx.fillRect(sx + 14, sy + 19, 2, 8);

  ctx.fillStyle = "#1e4620";
  ctx.beginPath();
  ctx.arc(sx + 16, sy + 14, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#388e3c";
  ctx.beginPath();
  ctx.arc(sx + 16, sy + 13, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#66bb6a";
  ctx.beginPath();
  ctx.arc(sx + 14, sy + 10, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffd166";
  ctx.fillRect(sx + 11, sy + 14, 2, 2);
  ctx.fillRect(sx + 19, sy + 11, 2, 2);
}

function drawPicnicTable(col, row, sx, sy, map) {
  const nSame = tileAt(map, col, row - 1) === "Y";
  const sSame = tileAt(map, col, row + 1) === "Y";
  const wSame = tileAt(map, col - 1, row) === "Y";
  const eSame = tileAt(map, col + 1, row) === "Y";

  const pL = wSame ? 0 : 3;
  const pR = eSame ? 0 : 3;

  if (!nSame && !sSame) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(sx + 3, sy + 24, 26, 5);
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + 5, sy + 4, 22, 4);
    ctx.fillRect(sx + 5, sy + 23, 22, 4);
    ctx.fillStyle = "#a47148";
    ctx.fillRect(sx + 6, sy + 5, 20, 2);
    ctx.fillRect(sx + 6, sy + 24, 20, 2);
    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + 3, sy + 9, 26, 13);
    ctx.fillStyle = "#bc804d";
    ctx.fillRect(sx + 4, sy + 10, 24, 11);
    ctx.fillStyle = "#8d5524";
    ctx.fillRect(sx + 4, sy + 13, 24, 1);
    ctx.fillRect(sx + 4, sy + 17, 24, 1);
    return;
  }

  if (!nSame) {
    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + pL + 2, sy + 3, TILE_SIZE - pL - pR - 4, 6);
    ctx.fillStyle = "#a47148";
    ctx.fillRect(sx + pL + 3, sy + 4, TILE_SIZE - pL - pR - 6, 3);

    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + pL, sy + 12, TILE_SIZE - pL - pR, 20);
    ctx.fillStyle = "#bc804d";
    ctx.fillRect(sx + pL + (wSame ? 0 : 2), sy + 14, TILE_SIZE - pL - pR - (wSame ? 0 : 2) - (eSame ? 0 : 2), 18);
    ctx.fillStyle = "#8d5524";
    ctx.fillRect(sx + pL + 2, sy + 20, TILE_SIZE - pL - pR - 4, 1);
    ctx.fillRect(sx + pL + 2, sy + 27, TILE_SIZE - pL - pR - 4, 1);
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(sx + pL, sy + 24, TILE_SIZE - pL - pR, 5);

    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + pL, sy, TILE_SIZE - pL - pR, 20);
    ctx.fillStyle = "#bc804d";
    ctx.fillRect(sx + pL + (wSame ? 0 : 2), sy, TILE_SIZE - pL - pR - (wSame ? 0 : 2) - (eSame ? 0 : 2), 17);
    ctx.fillStyle = "#8d5524";
    ctx.fillRect(sx + pL + 2, sy + 5, TILE_SIZE - pL - pR - 4, 1);
    ctx.fillRect(sx + pL + 2, sy + 12, TILE_SIZE - pL - pR - 4, 1);

    ctx.fillStyle = "#4a2c16";
    ctx.fillRect(sx + pL + 2, sy + 23, TILE_SIZE - pL - pR - 4, 6);
    ctx.fillStyle = "#a47148";
    ctx.fillRect(sx + pL + 3, sy + 24, TILE_SIZE - pL - pR - 6, 3);
  }
}

function drawRoofTile(ch, col, row, sx, sy, map) {
  let base = "#d64545";
  let dark = "#a82c2c";
  let light = "#eb6b6b";

  const custom = map.id === "valla" ? getVallaBuildingStyle(col, row) : null;
  if (custom) {
    [base, dark, light] = custom.roof;
  } else if (ch === "B") {
    base = "#2e5c8a";
    dark = "#1d3e61";
    light = "#4a7eb0";
  } else if (ch === "U") {
    base = "#d99b38";
    dark = "#ab741d";
    light = "#f0ba5d";
  } else if (ch === "H") {
    base = "#4a1942";
    dark = "#2e0f29";
    light = "#a4133c";
  } else if (ch === "J") {
    base = "#6f3f1d";
    dark = "#4a2810";
    light = "#b07142";
  }

  const topSame = tileAt(map, col, row - 1) === ch;
  const botSame = tileAt(map, col, row + 1) === ch;
  const leftSame = tileAt(map, col - 1, row) === ch;
  const rightSame = tileAt(map, col + 1, row) === ch;

  ctx.fillStyle = base;
  ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

  if (ch === "J") {
    ctx.fillStyle = dark;
    for (let x = 6; x < TILE_SIZE; x += 8) {
      ctx.fillRect(sx + x, sy, 2, TILE_SIZE);
    }
    ctx.fillStyle = "#ddb892";
    ctx.fillRect(sx, sy + 8, TILE_SIZE, 3);
  } else {
    ctx.fillStyle = dark;
    for (let y = 6; y < TILE_SIZE; y += 8) {
      ctx.fillRect(sx, sy + y, TILE_SIZE, 2);
    }
    for (let y = 0; y < TILE_SIZE; y += 8) {
      const off = (y / 8) % 2 === 0 ? 8 : 16;
      ctx.fillRect(sx + off, sy + y, 2, 6);
      ctx.fillRect(sx + ((off + 16) % 32), sy + y, 2, 6);
    }
  }

  if (!topSame) {
    ctx.fillStyle = "#1a1420";
    ctx.fillRect(sx, sy, TILE_SIZE, 2);
    ctx.fillStyle = light;
    ctx.fillRect(sx, sy + 2, TILE_SIZE, 4);
  }
  if (!botSame) {
    ctx.fillStyle = dark;
    ctx.fillRect(sx, sy + TILE_SIZE - 5, TILE_SIZE, 3);
    ctx.fillStyle = "#1a1420";
    ctx.fillRect(sx, sy + TILE_SIZE - 2, TILE_SIZE, 2);
  }
  if (!leftSame) {
    ctx.fillStyle = "#1a1420";
    ctx.fillRect(sx, sy, 2, TILE_SIZE);
  }
  if (!rightSame) {
    ctx.fillStyle = "#1a1420";
    ctx.fillRect(sx + TILE_SIZE - 2, sy, 2, TILE_SIZE);
  }

  // Piccoli comignoli per differenziare alcune case
  // Piccoli comignoli con fumo animato per differenziare alcune case
  if (custom && custom.chimneyCol === col && !topSame) {
    ctx.fillStyle = "#5c4d57";
    ctx.fillRect(sx + 10, sy + 2, 10, 12);
    ctx.fillStyle = "#2b2229";
    ctx.fillRect(sx + 9, sy + 1, 12, 3);

    const tBase = Date.now() / 1600 + col * 0.7;
    for (let i = 0; i < 3; i++) {
      const p = (tBase + i / 3) % 1;
      const px = Math.round(sx + 14 + Math.sin(p * Math.PI * 2 + i) * 3.5 + p * 4);
      const py = Math.round(sy - 1 - p * 20);
      const sz = Math.round(3 + p * 4);
      const alpha = Math.sin(p * Math.PI) * 0.48;
      ctx.fillStyle = `rgba(230, 234, 240, ${alpha.toFixed(2)})`;
      ctx.fillRect(px - Math.floor(sz / 2), py - Math.floor(sz / 2), sz, sz);
    }
  }
}

function drawWallTile(ch, col, row, sx, sy, map) {
  const left = tileAt(map, col - 1, row);
  const right = tileAt(map, col + 1, row);
  const above = tileAt(map, col, row - 1);
  const below = tileAt(map, col, row + 1);

  const isHell = ch === "N" || left === "N" || right === "N" || above === "H";
  const isWest = ch === "I" || left === "I" || right === "I" || above === "J";
  const custom = map.id === "valla" ? getVallaBuildingStyle(col, row) : null;

  const wallSet = new Set(["M", "P", "D", "N", "I"]);

  if (isHell) {
    ctx.fillStyle = "#3a3138";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#2b2229";
    ctx.fillRect(sx, sy + 10, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 20, TILE_SIZE, 1);
  } else if (isWest) {
    ctx.fillStyle = "#9c6644";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#7f5539";
    for (let x = 7; x < TILE_SIZE; x += 8) {
      ctx.fillRect(sx + x, sy, 1, TILE_SIZE);
    }
  } else {
    ctx.fillStyle = custom ? custom.wall : "#f4efe6";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
  }

  if (["T", "B", "U", "H", "J"].includes(above)) {
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.fillRect(sx, sy, TILE_SIZE, 6);
  }

  if (!wallSet.has(below)) {
    ctx.fillStyle = isHell ? "#1c151a" : isWest ? "#582f0e" : (custom ? custom.trim : "#9e988e");
    ctx.fillRect(sx, sy + 24, TILE_SIZE, 6);
    ctx.fillStyle = "#18141e";
    ctx.fillRect(sx, sy + 30, TILE_SIZE, 2);
  }

  if (!wallSet.has(left)) {
    ctx.fillStyle = "#18141e";
    ctx.fillRect(sx, sy, 2, TILE_SIZE);
  }
  if (!wallSet.has(right)) {
    ctx.fillStyle = "#18141e";
    ctx.fillRect(sx + TILE_SIZE - 2, sy, 2, TILE_SIZE);
  }

  if (ch === "M" || ch === "N" || ch === "I") {
    if (isHell) {
      const isVillaRave = map.id === "riese" && col >= 21 && col <= 24 && row >= 14 && row <= 15;
      if (isVillaRave) {
        // Finestre di Villa di Cenere che pulsano a ritmo techno (150 BPM)
        const beat = Math.floor(Date.now() / 400);
        const neonPalette = ["#ff006e", "#8338ec", "#00f5d4", "#ff4d6d"];
        const mainCol = neonPalette[(beat + col + row) % neonPalette.length];
        const coreCol = neonPalette[(beat + col + 2) % neonPalette.length];

        ctx.fillStyle = mainCol;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(sx + 5, sy + 5, 22, 19);
        ctx.globalAlpha = 1;

        ctx.fillStyle = "#181219";
        ctx.fillRect(sx + 8, sy + 7, 16, 15);
        ctx.fillStyle = mainCol;
        ctx.fillRect(sx + 10, sy + 9, 12, 11);
        ctx.fillStyle = coreCol;
        ctx.fillRect(sx + 12, sy + 11, 8, 6);
        ctx.fillStyle = "#181219";
        ctx.fillRect(sx + 15, sy + 9, 2, 11);
      } else {
        ctx.fillStyle = "#181219";
        ctx.fillRect(sx + 8, sy + 7, 16, 15);
        ctx.fillStyle = "#e85d04";
        ctx.fillRect(sx + 10, sy + 9, 12, 11);
        ctx.fillStyle = "#ffba08";
        ctx.fillRect(sx + 12, sy + 11, 8, 6);
        ctx.fillStyle = "#181219";
        ctx.fillRect(sx + 15, sy + 9, 2, 11);
      }
    } else if (isWest) {
      ctx.fillStyle = "#4a2810";
      ctx.fillRect(sx + 8, sy + 8, 16, 13);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 10, sy + 10, 12, 9);
      ctx.fillStyle = "#582f0e";
      ctx.fillRect(sx + 15, sy + 10, 2, 9);
      ctx.fillRect(sx + 10, sy + 14, 12, 1);
    } else if (custom && custom.sign === "BAR" && row === 25) {
      ctx.fillStyle = "#3d2616";
      ctx.fillRect(sx + 3, sy + 6, 26, 16);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 5, sy + 8, 22, 12);
      ctx.fillStyle = "#ffe599";
      ctx.fillRect(sx + 7, sy + 10, 7, 5);
    } else {
      ctx.fillStyle = custom ? custom.shutter : "#3a5a40";
      ctx.fillRect(sx + 6, sy + 8, 4, 13);
      ctx.fillRect(sx + 22, sy + 8, 4, 13);
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(sx + 10, sy + 8, 12, 13);
      ctx.fillStyle = "#8ecae6";
      ctx.fillRect(sx + 11, sy + 9, 10, 11);
      ctx.fillStyle = "#e0fbfc";
      ctx.fillRect(sx + 12, sy + 10, 3, 6);
      ctx.fillStyle = "#6c462b";
      ctx.fillRect(sx + 8, sy + 20, 16, 3);

      // Fioriera sotto finestra per alcune case
      if (custom && custom.flowerBox && !wallSet.has(below)) {
        ctx.fillStyle = "#ef476f";
        ctx.fillRect(sx + 10, sy + 18, 3, 3);
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(sx + 15, sy + 18, 3, 3);
        ctx.fillStyle = "#06d6a0";
        ctx.fillRect(sx + 19, sy + 18, 3, 3);
      }
    }
  } else {
    const isOpen = ch === "P";
    const isSaloonDoor = isWest && map.id === "vedelago" && ch === "D" && row === 4 && col === 10;

    if (isSaloonDoor) {
      // Porte basculanti da vero Saloon Far West
      ctx.fillStyle = "#24140a";
      ctx.fillRect(sx + 5, sy + 4, 22, 26);
      ctx.fillStyle = "#4a2810";
      ctx.fillRect(sx + 5, sy + 4, 2, 26);
      ctx.fillRect(sx + 25, sy + 4, 2, 26);
      ctx.fillRect(sx + 5, sy + 4, 22, 2);
      // Due mezze ante in legno con lamelle
      ctx.fillStyle = "#b07142";
      ctx.fillRect(sx + 7, sy + 9, 8, 15);
      ctx.fillRect(sx + 17, sy + 9, 8, 15);
      ctx.fillStyle = "#7f4f24";
      for (let ly = 11; ly <= 21; ly += 3) {
        ctx.fillRect(sx + 8, sy + ly, 6, 1);
        ctx.fillRect(sx + 18, sy + ly, 6, 1);
      }
      // Cerniere metalliche + gradino
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 7, sy + 11, 2, 2);
      ctx.fillRect(sx + 23, sy + 11, 2, 2);
      ctx.fillStyle = "#b08968";
      ctx.fillRect(sx + 4, sy + 28, 24, 4);
    } else {
      ctx.fillStyle = isHell ? "#1a0b12" : "#4a321f";
      ctx.fillRect(sx + 6, sy + 4, 20, 26);

      if (isHell) {
        ctx.fillStyle = isOpen ? "#9d0208" : "#493843";
        ctx.fillRect(sx + 8, sy + 6, 16, 22);
        ctx.fillStyle = isOpen ? "#ffba08" : "#6c5864";
        ctx.fillRect(sx + 12, sy + 9, 8, 6);
      } else if (isWest) {
        ctx.fillStyle = isOpen ? "#b07142" : "#6f4e37";
        ctx.fillRect(sx + 8, sy + 6, 16, 22);
        ctx.fillStyle = isOpen ? "#ffd166" : "#8d6e53";
        ctx.fillRect(sx + 11, sy + 9, 10, 7);
      } else {
        ctx.fillStyle = isOpen ? (custom ? custom.door : "#8a5a36") : "#6b705c";
        ctx.fillRect(sx + 8, sy + 6, 16, 22);
        ctx.fillStyle = isOpen ? "#ffd166" : "#a5a58d";
        ctx.fillRect(sx + 11, sy + 9, 10, 6);
      }

      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 20, sy + 18, 3, 3);
      ctx.fillStyle = isHell ? "#5c4d57" : isWest ? "#b08968" : "#d8d2c5";
      ctx.fillRect(sx + 4, sy + 28, 24, 4);
    }
  }

  // Tendone Bar Diego
  if (custom && custom.awning && row === 24) {
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx, sy + 22, TILE_SIZE, 10);
    for (let x = 0; x < TILE_SIZE; x += 8) {
      ctx.fillStyle = (x / 8) % 2 === 0 ? "#e63946" : "#ffffff";
      ctx.fillRect(sx + x, sy + 23, 8, 8);
    }
  }

  // Insegne Vallà (BAR / Tabacchino "T")
  if (custom && custom.sign === "BAR" && row === 24 && col === 4) {
    ctx.save();
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx - 24, sy + 4, 48, 15);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 23, sy + 5, 46, 13);
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("BAR", sx, sy + 15);
    ctx.restore();
  } else if (custom && custom.sign === "T" && row === 24 && col === 16) {
    ctx.save();
    ctx.fillStyle = "#1d3557";
    ctx.fillRect(sx + 18, sy + 6, 12, 16);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 18, sy + 6, 12, 16);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("T", sx + 24, sy + 18);
    ctx.restore();
  }

  // Insegne Far West a Vedelago (SALOON, SHERIFF, FACE)
  if (map.id === "vedelago" && row === 3 && col === 11) {
    ctx.save();
    ctx.fillStyle = "#3f2008";
    ctx.fillRect(sx - 48, sy + 2, 64, 15);
    ctx.fillStyle = "#6f3f1d";
    ctx.fillRect(sx - 46, sy + 4, 60, 11);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - 46.5, sy + 3.5, 61, 12);
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText("SALOON", sx - 16, sy + 13);
    ctx.restore();
  } else if (map.id === "vedelago" && row === 18 && col === 18) {
    ctx.save();
    ctx.fillStyle = "#3f2008";
    ctx.fillRect(sx - 30, sy + 2, 60, 15);
    ctx.fillStyle = "#582f0e";
    ctx.fillRect(sx - 28, sy + 4, 56, 11);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1;
    ctx.strokeRect(sx - 28.5, sy + 3.5, 57, 12);
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("★ SHERIFF", sx, sy + 13);
    ctx.restore();
  }
}

function drawChurchTile(ch, col, row, sx, sy, map) {
  const isChurch = (c) => c === "C" || c === "P";
  const isTop = !isChurch(tileAt(map, col, row - 1));
  const isBot = !isChurch(tileAt(map, col, row + 1));
  const isLeft = !isChurch(tileAt(map, col - 1, row));
  const isRight = !isChurch(tileAt(map, col + 1, row));
  const isMidX = !isLeft && !isRight;

  if (isTop) {
    // Tetto spiovente a timpano con facciata triangolare centrale
    ctx.fillStyle = "#f2e8cf";
    ctx.fillRect(sx, sy + 18, TILE_SIZE, 14);

    if (isLeft) {
      ctx.fillStyle = "#8c3328";
      ctx.beginPath();
      ctx.moveTo(sx, sy + 20);
      ctx.lineTo(sx + TILE_SIZE, sy + 8);
      ctx.lineTo(sx + TILE_SIZE, sy + 24);
      ctx.lineTo(sx, sy + 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#b5483a";
      ctx.beginPath();
      ctx.moveTo(sx, sy + 18);
      ctx.lineTo(sx + TILE_SIZE, sy + 6);
      ctx.lineTo(sx + TILE_SIZE, sy + 19);
      ctx.lineTo(sx, sy + 22);
      ctx.closePath();
      ctx.fill();
    } else if (isRight) {
      ctx.fillStyle = "#8c3328";
      ctx.beginPath();
      ctx.moveTo(sx, sy + 8);
      ctx.lineTo(sx + TILE_SIZE, sy + 20);
      ctx.lineTo(sx + TILE_SIZE, sy + 24);
      ctx.lineTo(sx, sy + 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#b5483a";
      ctx.beginPath();
      ctx.moveTo(sx, sy + 6);
      ctx.lineTo(sx + TILE_SIZE, sy + 18);
      ctx.lineTo(sx + TILE_SIZE, sy + 22);
      ctx.lineTo(sx, sy + 19);
      ctx.closePath();
      ctx.fill();
    } else {
      // Timpano centrale + croce dorata sulla punta
      ctx.fillStyle = "#b5483a";
      ctx.beginPath();
      ctx.moveTo(sx, sy + 18);
      ctx.lineTo(sx + 16, sy + 4);
      ctx.lineTo(sx + TILE_SIZE, sy + 18);
      ctx.lineTo(sx + TILE_SIZE, sy + 24);
      ctx.lineTo(sx, sy + 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e6d8ba";
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy + 24);
      ctx.lineTo(sx + 16, sy + 12);
      ctx.lineTo(sx + TILE_SIZE - 3, sy + 24);
      ctx.closePath();
      ctx.fill();

      // Croce sul colmo
      ctx.fillStyle = "#1d1e2c";
      ctx.fillRect(sx + 14, sy, 4, 13);
      ctx.fillRect(sx + 10, sy + 3, 12, 4);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 15, sy + 1, 2, 11);
      ctx.fillRect(sx + 11, sy + 4, 10, 2);
    }

    // Cornicione orizzontale
    ctx.fillStyle = "#c9bca1";
    ctx.fillRect(sx, sy + 23, TILE_SIZE, 3);
  } else {
    // Muro principale in pietra chiara
    ctx.fillStyle = "#f2e8cf";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

    // Leggera trama in blocchi di pietra
    ctx.fillStyle = "#e3d6b8";
    ctx.fillRect(sx, sy + 10, TILE_SIZE, 1);
    ctx.fillRect(sx, sy + 21, TILE_SIZE, 1);

    if (isBot) {
      // Zoccolatura in pietra alla base
      ctx.fillStyle = "#b5aa99";
      ctx.fillRect(sx, sy + 25, TILE_SIZE, 5);
      ctx.fillStyle = "#1d1e2c";
      ctx.fillRect(sx, sy + 30, TILE_SIZE, 2);
    }

    // Lesene verticali sui fianchi della facciata
    if (isLeft) {
      ctx.fillStyle = "#d5c7a9";
      ctx.fillRect(sx + 2, sy, 5, TILE_SIZE - (isBot ? 2 : 0));
    }
    if (isRight) {
      ctx.fillStyle = "#d5c7a9";
      ctx.fillRect(sx + TILE_SIZE - 7, sy, 5, TILE_SIZE - (isBot ? 2 : 0));
    }

    if (!isBot && isMidX) {
      // Grande rosone circolare colorato al centro della facciata
      ctx.fillStyle = "#8d7b68";
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b4c7e";
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 16, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4cc9f0";
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 16, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 15, sy + 8, 2, 16);
      ctx.fillRect(sx + 8, sy + 15, 16, 2);
      ctx.fillStyle = "#ef476f";
      ctx.fillRect(sx + 14, sy + 14, 4, 4);
    } else if (!isBot && (isLeft || isRight)) {
      // Finestre ad arco colorate sui lati
      const wx = isLeft ? sx + 12 : sx + 8;
      ctx.fillStyle = "#6c584c";
      ctx.fillRect(wx, sy + 9, 12, 16);
      ctx.beginPath();
      ctx.arc(wx + 6, sy + 9, 6, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#4895ef";
      ctx.fillRect(wx + 2, sy + 10, 8, 13);
      ctx.beginPath();
      ctx.arc(wx + 6, sy + 10, 4, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#ffd166";
      ctx.fillRect(wx + 5, sy + 7, 2, 16);
      ctx.fillRect(wx + 2, sy + 14, 8, 2);
    } else if (isBot && ch === "P") {
      // Portone ad arco a doppia anta con gradino sul sagrato
      ctx.fillStyle = "#8d7b68";
      ctx.fillRect(sx + 4, sy + 8, 24, 22);
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 9, 12, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#5c3a21";
      ctx.fillRect(sx + 7, sy + 10, 18, 18);
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 10, 9, Math.PI, 0);
      ctx.fill();

      // Linea centrale doppia anta + maniglie dorate
      ctx.fillStyle = "#3b2312";
      ctx.fillRect(sx + 15, sy + 3, 2, 25);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 12, sy + 17, 2, 3);
      ctx.fillRect(sx + 18, sy + 17, 2, 3);

      // Gradino d'ingresso in pietra chiara
      ctx.fillStyle = "#dfd7c8";
      ctx.fillRect(sx + 3, sy + 28, 26, 4);
      ctx.fillStyle = "#9e9484";
      ctx.fillRect(sx + 3, sy + 31, 26, 1);
    } else if (isBot && (isLeft || isRight)) {
      // Piccola lanterna calda ai lati del portone
      const lx = isLeft ? sx + 22 : sx + 6;
      ctx.fillStyle = "#2b2d42";
      ctx.fillRect(lx, sy + 10, 4, 8);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(lx + 1, sy + 12, 2, 4);
    }
  }

  // Contorni laterali scuri
  if (isLeft) {
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx, isTop ? sy + 18 : sy, 2, isTop ? 14 : TILE_SIZE);
  }
  if (isRight) {
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + TILE_SIZE - 2, isTop ? sy + 18 : sy, 2, isTop ? 14 : TILE_SIZE);
  }
}

function drawBellTowerTile(col, row, sx, sy, map) {
  let level = 0;
  while (tileAt(map, col, row - level - 1) === "A") level++;
  const isBot = tileAt(map, col, row + 1) !== "A";

  if (level === 0) {
    // Cima del campanile: guglia in tegole rosse + croce dorata
    ctx.fillStyle = "#8c3328";
    ctx.beginPath();
    ctx.moveTo(sx + 2, sy + TILE_SIZE);
    ctx.lineTo(sx + 16, sy + 6);
    ctx.lineTo(sx + TILE_SIZE - 2, sy + TILE_SIZE);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#b5483a";
    ctx.beginPath();
    ctx.moveTo(sx + 4, sy + TILE_SIZE);
    ctx.lineTo(sx + 16, sy + 7);
    ctx.lineTo(sx + 18, sy + TILE_SIZE);
    ctx.closePath();
    ctx.fill();

    // Croce in cima
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + 14, sy, 4, 10);
    ctx.fillRect(sx + 11, sy + 2, 10, 3);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 15, sy + 1, 2, 8);
    ctx.fillRect(sx + 12, sy + 3, 8, 1);

    ctx.fillStyle = "#c9bca1";
    ctx.fillRect(sx + 2, sy + 29, TILE_SIZE - 4, 3);
    return;
  }

  // Corpo torre in pietra
  ctx.fillStyle = "#ede0c4";
  ctx.fillRect(sx + 3, sy, TILE_SIZE - 6, TILE_SIZE);
  ctx.fillStyle = "#d5c7a9";
  ctx.fillRect(sx + 3, sy, 3, TILE_SIZE);
  ctx.fillRect(sx + TILE_SIZE - 6, sy, 3, TILE_SIZE);
  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(sx + 2, sy, 2, TILE_SIZE);
  ctx.fillRect(sx + TILE_SIZE - 4, sy, 2, TILE_SIZE);

  if (level === 1) {
    // Cella campanaria con arco scuro e campana dorata oscillante
    ctx.fillStyle = "#2b2429";
    ctx.fillRect(sx + 9, sy + 9, 14, 18);
    ctx.beginPath();
    ctx.arc(sx + 16, sy + 9, 7, Math.PI, 0);
    ctx.fill();

    // Campana dorata che dondola piano
    const swing = Math.round(Math.sin(Date.now() / 650) * 1.4);
    ctx.fillStyle = "#d99b38";
    ctx.fillRect(sx + 12 + swing, sy + 10, 8, 8);
    ctx.fillRect(sx + 11 + swing, sy + 17, 10, 3);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(sx + 13 + swing, sy + 11, 4, 7);

    // Balaustra / marcapiano
    ctx.fillStyle = "#b5aa99";
    ctx.fillRect(sx + 2, sy + 27, TILE_SIZE - 4, 4);
 } else if (level === 2) {
    // Quadrante orologio del campanile (ora reale del dispositivo)
    const cx = sx + 16;
    const cy = sy + 16;
    ctx.fillStyle = "#3d3a45";
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fdfcf8";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();

    // 4 tacche cardinali (12, 3, 6, 9)
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(cx - 0.5, cy - 6, 1, 1.5);
    ctx.fillRect(cx - 0.5, cy + 4.5, 1, 1.5);
    ctx.fillRect(cx - 6, cy - 0.5, 1.5, 1);
    ctx.fillRect(cx + 4.5, cy - 0.5, 1.5, 1);

    const nowDate = new Date();
    const mins = nowDate.getMinutes() + nowDate.getSeconds() / 60;
    const hrs = (nowDate.getHours() % 12) + mins / 60;
    const hrAng = (hrs / 12) * Math.PI * 2 - Math.PI / 2;
    const minAng = (mins / 60) * Math.PI * 2 - Math.PI / 2;

    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1d1e2c";
    // Lancetta minuti
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minAng) * 5.2, cy + Math.sin(minAng) * 5.2);
    ctx.stroke();
    // Lancetta ore
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hrAng) * 3.5, cy + Math.sin(hrAng) * 3.5);
    ctx.stroke();
    // Perno dorato
    ctx.fillStyle = "#d99b38";
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    ctx.restore();
  } else if (isBot) {
    // Basamento in pietra + porticina chiusa di servizio
    ctx.fillStyle = "#b5aa99";
    ctx.fillRect(sx + 3, sy + 25, TILE_SIZE - 6, 5);
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(sx + 11, sy + 15, 10, 15);
    ctx.beginPath();
    ctx.arc(sx + 16, sy + 15, 5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#1d1e2c";
    ctx.fillRect(sx + 2, sy + 30, TILE_SIZE - 4, 2);
  }
}

function drawTree(sx, sy) {
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 28, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(sx + 12, sy + 19, 8, 11);
  ctx.fillStyle = "#7f5539";
  ctx.fillRect(sx + 13, sy + 19, 3, 10);

  ctx.fillStyle = "#1b3b24";
  ctx.beginPath();
  ctx.arc(sx + 16, sy + 13, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d6a3e";
  ctx.beginPath();
  ctx.arc(sx + 16, sy + 13, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#40914c";
  ctx.beginPath();
  ctx.arc(sx + 15, sy + 11, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#6abf59";
  ctx.beginPath();
  ctx.arc(sx + 13, sy + 8, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawFountainTile(col, row, sx, sy, map) {
  const isLeft = tileAt(map, col - 1, row) !== "F";
  const isRight = tileAt(map, col + 1, row) !== "F";
  const isTop = tileAt(map, col, row - 1) !== "F";
  const isBot = tileAt(map, col, row + 1) !== "F";

  const drawLayer = (pad, rad, color) => {
    const pT = isTop ? pad : 0;
    const pB = isBot ? pad : 0;
    const pL = isLeft ? pad : 0;
    const pR = isRight ? pad : 0;
    ctx.fillStyle = color;
    fillCustomRoundedRect(
      sx + pL,
      sy + pT,
      TILE_SIZE - pL - pR,
      TILE_SIZE - pT - pB,
      isTop && isLeft ? rad : 0,
      isTop && isRight ? rad : 0,
      isBot && isRight ? rad : 0,
      isBot && isLeft ? rad : 0
    );
  };

  // Ombra + bordo vasca in pietra chiara arrotondata
  drawLayer(1, 15, "rgba(0, 0, 0, 0.22)");
  drawLayer(2, 14, "#6c757d");
  drawLayer(3, 13, "#edf2f4");
  drawLayer(6, 10, "#8d99ae");

  // Acqua limpida a due tonalità
  drawLayer(7, 9, "#0077b6");
  drawLayer(9, 7, "#0096c7");

  // Centro condiviso della fontana 2x2 (clippato al tile corrente per 0 giunzioni!)
  const cx = isLeft ? sx + TILE_SIZE : sx;
  const cy = isTop ? sy + TILE_SIZE : sy;
  const now = Date.now();

  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, TILE_SIZE, TILE_SIZE);
  ctx.clip();

  // Onda circolare che si allarga dal pilastro centrale
  const rippleR = 9 + ((now / 75) % 15);
  const rippleAlpha = Math.max(0, 0.65 * (1 - (rippleR - 9) / 15));
  ctx.strokeStyle = `rgba(202, 240, 248, ${rippleAlpha.toFixed(2)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
  ctx.stroke();

  // Basamento centrale a due livelli
  ctx.fillStyle = "#6c757d";
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#dee2e6";
  ctx.beginPath();
  ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#00b4d8";
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Pilastrino interno + zampilli animati nelle 4 direzioni
  ctx.fillStyle = "#adb5bd";
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();

  const jetShift = Math.sin(now / 140) * 1.6;
  ctx.strokeStyle = "#caf0f8";
  ctx.lineWidth = 1.5;
  [
    [-1, -1], [1, -1], [-1, 1], [1, 1]
  ].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 2, cy + dy * 2);
    ctx.lineTo(cx + dx * (10 + jetShift), cy + dy * (10 + jetShift));
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(cx + dx * (11 + jetShift)) - 1, Math.round(cy + dy * (11 + jetShift)) - 1, 2, 2);
  });

  ctx.restore();
}

function fillCustomRoundedRect(x, y, w, h, rTL, rTR, rBR, rBL) {
  ctx.beginPath();
  ctx.moveTo(x + rTL, y);
  ctx.lineTo(x + w - rTR, y);
  if (rTR > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + rTR);
  ctx.lineTo(x + w, y + h - rBR);
  if (rBR > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
  ctx.lineTo(x + rBL, y + h);
  if (rBL > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - rBL);
  ctx.lineTo(x, y + rTL);
  if (rTL > 0) ctx.quadraticCurveTo(x, y, x + rTL, y);
  ctx.closePath();
  ctx.fill();
}

function drawOasisTile(col, row, sx, sy, map) {
  const nW = tileAt(map, col, row - 1) === "W";
  const sW = tileAt(map, col, row + 1) === "W";
  const wW = tileAt(map, col - 1, row) === "W";
  const eW = tileAt(map, col + 1, row) === "W";

  const drawLayer = (pad, rad, color) => {
    const pT = nW ? 0 : pad;
    const pB = sW ? 0 : pad;
    const pL = wW ? 0 : pad;
    const pR = eW ? 0 : pad;
    ctx.fillStyle = color;
    fillCustomRoundedRect(
      sx + pL,
      sy + pT,
      TILE_SIZE - pL - pR,
      TILE_SIZE - pT - pB,
      !nW && !wW ? rad : 0,
      !nW && !eW ? rad : 0,
      !sW && !eW ? rad : 0,
      !sW && !wW ? rad : 0
    );
  };

  // 1. Fascia d'erba rigogliosa sul bordo esterno
  drawLayer(1, 13, "#40916c");
  drawLayer(2, 12, "#52b788");

  // 2. Bagnasciuga di sabbia umida
  drawLayer(4, 10, "#c8965c");

  // 3. Acqua a 3 livelli di profondità (turchese -> azzurro -> blu laguna)
  drawLayer(6, 8, "#48cae4");
  drawLayer(9, 6, "#0096c7");
  drawLayer(13, 4, "#0077b6");

  // 4. Riflessi e onde lente animate
  const now = Date.now();
  const drift = Math.round(Math.sin(now / 520 + col * 1.4 + row * 0.9) * 2.5);
  const shimmer = Math.floor(now / 380 + col + row) % 2 === 0;

  ctx.fillStyle = "#90e0ef";
  ctx.fillRect(sx + 8 + drift, sy + 12, 9, 2);
  ctx.fillRect(sx + 14 - drift, sy + 21, 8, 2);

  if (shimmer) {
    ctx.fillStyle = "#caf0f8";
    ctx.fillRect(sx + 12 + drift, sy + 11, 4, 1);
  }

  // 5. Dettagli naturali sulle sponde (sassolini, canneti e ninfea)
  if (!nW && !wW) {
    // Sassolini chiari sull'angolo Nord-Ovest
    ctx.fillStyle = "#6c757d";
    ctx.fillRect(sx + 3, sy + 5, 5, 3);
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(sx + 4, sy + 5, 3, 2);
    ctx.fillStyle = "#1b4332";
    ctx.fillRect(sx + 10, sy + 1, 2, 4);
    ctx.fillRect(sx + 13, sy + 2, 2, 3);
  }
  if (!sW && !eW) {
    // Ciuffo di canneto sull'angolo Sud-Est
    ctx.fillStyle = "#1b4332";
    ctx.fillRect(sx + 24, sy + 25, 2, 5);
    ctx.fillRect(sx + 27, sy + 23, 2, 6);
    ctx.fillStyle = "#74c69d";
    ctx.fillRect(sx + 25, sy + 24, 2, 4);
  }
  if (wW && eW && !sW) {
    // Piccola ninfea galleggiante con fiorellino rosa
    const bob = Math.round(Math.sin(now / 700) * 1);
    ctx.fillStyle = "#2d6a4f";
    ctx.beginPath();
    ctx.arc(sx + 16, sy + 15 + bob, 4.5, 0.3, Math.PI * 2 - 0.3);
    ctx.lineTo(sx + 16, sy + 15 + bob);
    ctx.fill();
    ctx.fillStyle = "#ff758f";
    ctx.fillRect(sx + 15, sy + 13 + bob, 2, 2);
  }
}

function drawPalmTree(col, row, sx, sy) {
  const lean = col % 2 === 0 ? 1 : -1;
  const sway = Math.sin(Date.now() / 680 + col * 1.7) * 0.9;

  // Zolla d'erba verde alla base + ombra sulla sabbia
  ctx.fillStyle = "#52b788";
  ctx.beginPath();
  ctx.ellipse(sx + 16, sy + 27, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(sx + 16 + lean * 2, sy + 28, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tronco curvo a segmenti
  const segs = [
    { x: 14, y: 24, w: 5, h: 4 },
    { x: 14 + lean * 0.5, y: 20, w: 4.5, h: 4 },
    { x: 15 + lean * 1.2, y: 16, w: 4, h: 4 },
    { x: 15 + lean * 2.0, y: 12, w: 4, h: 4 }
  ];
  segs.forEach((sg, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? "#6c462b" : "#8d5b3a";
    ctx.fillRect(Math.round(sx + sg.x), sy + sg.y, Math.round(sg.w), sg.h);
    ctx.fillStyle = "#a47148";
    ctx.fillRect(Math.round(sx + sg.x) + 1, sy + sg.y, 1, sg.h - 1);
  });

  // Chioma (centro in cima al tronco)
  const cx = sx + 17 + lean * 2 + sway;
  const cy = sy + 11;

  // Noci di cocco sotto le foglie
  ctx.fillStyle = "#4a2810";
  ctx.fillRect(Math.round(cx - 3), cy + 1, 3, 3);
  ctx.fillRect(Math.round(cx + 1), cy + 2, 3, 3);

  // 5 foglie di palma a raggiera (ombra + verde vivo + luce)
  const fronds = [
    { dx: -13, dy: -2, cpx: -7, cpy: -7 },
    { dx: -11, dy: 6,  cpx: -8, cpy: -1 },
    { dx: 13,  dy: -2, cpx: 7,  cpy: -7 },
    { dx: 11,  dy: 6,  cpx: 8,  cpy: -1 },
    { dx: lean * 3, dy: -10, cpx: lean * 2, cpy: -6 }
  ];

  fronds.forEach((f) => {
    ctx.strokeStyle = "#1b4332";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f.cpx, cy + f.cpy, cx + f.dx, cy + f.dy);
    ctx.stroke();

    ctx.strokeStyle = "#40916c";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + f.cpx, cy + f.cpy, cx + f.dx, cy + f.dy);
    ctx.stroke();

    ctx.strokeStyle = "#74c69d";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 0.5);
    ctx.quadraticCurveTo(cx + f.cpx * 0.7, cy + f.cpy * 0.7 - 0.5, cx + f.dx * 0.75, cy + f.dy * 0.75);
    ctx.stroke();
  });
}

const INTERIOR_MAPS = new Set([
  "casa_pippo", "pale_pippo", "bar_valla", "tabacchino_valla",
  "chiesa_valla", "casa_albi", "casa_ema", "cucina_ema",
  "casa_crose", "casa_face", "casetta_riese", "casa_cri","casa_nick"
]);

function drawTile(ch, col, row, sx, sy, map) {
  const isInterior = INTERIOR_MAPS.has(map.id);

  if (isInterior) {
    drawInteriorFloor(col, row, sx, sy, map);
  } else if (ch === "k") {
    drawPavedPlaza(sx, sy);
  } else {
    drawBiomeBase(col, row, sx, sy, map);
  }

  if (ch === "." || ch === "R" || ch === "V" || ch === "=") {
    const above = tileAt(map, col, row - 1);
    if (!isInterior && ["M", "P", "D", "C", "A", "N", "I"].includes(above)) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.fillRect(sx, sy, TILE_SIZE, 5);
    }
    return;
  }

  if (ch === "q") {
    const theme = getInteriorTheme(map);
    ctx.fillStyle = theme === "west" ? "#9e2a2b" : theme === "cinema" || theme === "church" ? "#c1121f" : "#457b9d";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = theme === "church" ? "#ffd166" : "rgba(255,255,255,0.22)";
    if (tileAt(map, col - 1, row) !== "q") ctx.fillRect(sx, sy, 3, TILE_SIZE);
    if (tileAt(map, col + 1, row) !== "q") ctx.fillRect(sx + TILE_SIZE - 3, sy, 3, TILE_SIZE);
    if (tileAt(map, col, row - 1) !== "q") ctx.fillRect(sx, sy, TILE_SIZE, 3);
    if (tileAt(map, col, row + 1) !== "q") ctx.fillRect(sx, sy + TILE_SIZE - 3, TILE_SIZE, 3);
  } else if (ch === "r") {
    ctx.fillStyle = "#4d3840";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#664952";
    ctx.fillRect(sx + 3, sy + 4, 10, 8);
    ctx.fillRect(sx + 17, sy + 18, 11, 9);
    ctx.fillStyle = "#9e2a2b";
    if (tileAt(map, col, row - 1) !== "r") ctx.fillRect(sx, sy, TILE_SIZE, 3);
    if (tileAt(map, col, row + 1) !== "r") ctx.fillRect(sx, sy + TILE_SIZE - 3, TILE_SIZE, 3);
  } else if (ch === "v") {
    ctx.fillStyle = "#c48a4f";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = "#ad743c";
    ctx.fillRect(sx, sy + 7, TILE_SIZE, 2);
    ctx.fillRect(sx, sy + 23, TILE_SIZE, 2);
    if (hash2D(col, row) % 3 === 0) {
      ctx.fillStyle = "#915d2c";
      ctx.fillRect(sx + 12, sy + 15, 4, 2);
    }
  } else if (ch === "d") {
    drawDirtRoad(col, row, sx, sy, map);
  } else if (ch === "p") {
    drawConcretePlaza(col, row, sx, sy, map);
  } else if (ch === "b") {
    drawBasketCourt(col, row, sx, sy, map);
  } else if (ch === "m") {
    drawVendingMachine(sx, sy);
  } else if (ch === "~") {
    drawLavaTile(col, row, sx, sy, map);
  } else if (ch === "f") {
    drawFlameTile(col, row, sx, sy);
  } else if (ch === "O") {
    drawObsidianRock(sx, sy);
  } else if (ch === "*") {
    drawCactus(col, row, sx, sy);
  } else if (ch === "^") {
    drawCanyonRock(sx, sy);
  } else if (ch === "E") {
    drawTallGrass(sx, sy, false, col, row);
  } else if (ch === "t") {
    drawSmallTree(sx, sy);
  } else if (ch === "Y") {
    drawPicnicTable(col, row, sx, sy, map);
  } else if (ch === ",") {
    ctx.fillStyle = "#40454f";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);

    const nRoad = tileAt(map, col, row - 1) === ",";
    const sRoad = tileAt(map, col, row + 1) === ",";
    const wRoad = tileAt(map, col - 1, row) === ",";
    const eRoad = tileAt(map, col + 1, row) === ",";

    ctx.fillStyle = "#adb5bd";
    if (!nRoad) ctx.fillRect(sx, sy, TILE_SIZE, 4);
    if (!sRoad) ctx.fillRect(sx, sy + TILE_SIZE - 4, TILE_SIZE, 4);
    if (!wRoad) ctx.fillRect(sx, sy, 4, TILE_SIZE);
    if (!eRoad) ctx.fillRect(sx + TILE_SIZE - 4, sy, 4, TILE_SIZE);

    const h = hash2D(col, row);
    ctx.fillStyle = "#4d5360";
    ctx.fillRect(sx + 8 + (h % 10), sy + 10, 3, 2);

    ctx.fillStyle = "#e9ecef";
    if (wRoad && eRoad && !sRoad && nRoad) {
      if (col % 2 === 0) ctx.fillRect(sx + 8, sy, 16, 2);
    } else if (nRoad && sRoad && !eRoad && wRoad) {
      if (row % 2 === 0) ctx.fillRect(sx, sy + 8, 2, 16);
    }
  } else if (ch === "Q") {
    drawPavedPlaza(sx, sy);
  } else if (ch === "S") {
    ctx.fillStyle = col % 2 === 0 ? "#38b000" : "#2f9e00";
    ctx.fillRect(sx, sy, TILE_SIZE, TILE_SIZE);
    const nPitch = tileAt(map, col, row - 1) === "S";
    const sPitch = tileAt(map, col, row + 1) === "S";
    const wPitch = tileAt(map, col - 1, row) === "S";
    const ePitch = tileAt(map, col + 1, row) === "S";

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    if (!nPitch) ctx.fillRect(sx, sy + 2, TILE_SIZE, 2);
    if (!sPitch) ctx.fillRect(sx, sy + TILE_SIZE - 4, TILE_SIZE, 2);
    if (!wPitch) {
      ctx.fillRect(sx + 2, sy, 2, TILE_SIZE);
      if (nPitch && sPitch) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx, sy + 4, 6, TILE_SIZE - 8);
      }
    }
    if (!ePitch) {
      ctx.fillRect(sx + TILE_SIZE - 4, sy, 2, TILE_SIZE);
      if (nPitch && sPitch) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + TILE_SIZE - 6, sy + 4, 6, TILE_SIZE - 8);
      }
    }
    if (col === 23) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillRect(sx + 15, sy, 2, TILE_SIZE);
    }
    // Cerchio di centrocampo attorno al punto del Boss Finale (23, 31)
    if (col >= 22 && col <= 24 && row >= 30 && row <= 32) {
      const cx = sx + (23 - col) * TILE_SIZE + 16;
      const cy = sy + (31 - row) * TILE_SIZE + 16;
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, TILE_SIZE, TILE_SIZE);
      ctx.clip();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (ch === "G") {
    const nG = tileAt(map, col, row - 1) === "G";
    const sG = tileAt(map, col, row + 1) === "G";
    const wG = tileAt(map, col - 1, row) === "G";
    const eG = tileAt(map, col + 1, row) === "G";

    // Ombra a terra
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(sx + 2, sy + 26, TILE_SIZE - 4, 4);

    if ((nG || sG) && !wG && !eG) {
      // Tratto verticale della recinzione
      ctx.fillStyle = "rgba(222, 226, 230, 0.35)";
      ctx.fillRect(sx + 13, sy, 6, TILE_SIZE);
      ctx.fillStyle = "#adb5bd";
      for (let my = 2; my < TILE_SIZE; my += 6) {
        ctx.fillRect(sx + 13, sy + my, 6, 1);
      }
      ctx.fillStyle = "#495057";
      ctx.fillRect(sx + 14, sy, 4, TILE_SIZE);
      ctx.fillStyle = "#ced4da";
      ctx.fillRect(sx + 15, sy, 1, TILE_SIZE);
    } else {
      // Rete metallica orizzontale con pali e trama a maglia
      ctx.fillStyle = "rgba(222, 226, 230, 0.25)";
      ctx.fillRect(sx, sy + 6, TILE_SIZE, 19);
      ctx.fillStyle = "rgba(173, 181, 189, 0.7)";
      for (let mx = 3; mx < TILE_SIZE; mx += 6) {
        ctx.fillRect(sx + mx, sy + 7, 1, 17);
      }
      for (let my = 10; my <= 21; my += 5) {
        ctx.fillRect(sx, sy + my, TILE_SIZE, 1);
      }
      // Traversa superiore e inferiore
      ctx.fillStyle = "#6c757d";
      ctx.fillRect(sx, sy + 6, TILE_SIZE, 2);
      ctx.fillRect(sx, sy + 23, TILE_SIZE, 2);
      // Pali metallici laterali
      ctx.fillStyle = "#495057";
      ctx.fillRect(sx + 2, sy + 4, 4, 24);
      ctx.fillRect(sx + 26, sy + 4, 4, 24);
      ctx.fillStyle = "#dee2e6";
      ctx.fillRect(sx + 3, sy + 4, 1, 22);
      ctx.fillRect(sx + 27, sy + 4, 1, 22);
    }
  } else if (ch === "F") {
    drawFountainTile(col, row, sx, sy, map);
  } else if (ch === "C") {
    drawChurchTile(ch, col, row, sx, sy, map);
    } else if (ch === "A") {
  drawBellTowerTile(col, row, sx, sy, map);
 } else if (ch === "#") {
    drawTree(sx, sy);
  } else if (ch === "W") {
    drawOasisTile(col, row, sx, sy, map);
  } else if (ch === "@") {
    drawPalmTree(col, row, sx, sy);
  } else if (["T", "B", "U", "H", "J"].includes(ch)) {
    drawRoofTile(ch, col, row, sx, sy, map);
  } else if (["M", "P", "D", "N", "I"].includes(ch)) {
    if (isInterior) {
      drawRoomCorridor(sx, sy, "right");
    } else if (tileAt(map, col + 1, row) === "C" || tileAt(map, col - 1, row) === "C") {
      drawChurchTile(ch, col, row, sx, sy, map);
    } else {
      drawWallTile(ch, col, row, sx, sy, map);
    }
  } else if (ch === "X") {
    drawInteriorWall(col, row, sx, sy, map);
  } else if (ch === "Z") {
    if (isInterior && col === 0) {
      drawRoomCorridor(sx, sy, "left");
    } else if (isInterior && col === map.layout[0].length - 1) {
      drawRoomCorridor(sx, sy, "right");
    } else {
      ctx.fillStyle = "#c1121f";
      ctx.fillRect(sx + 4, sy + 10, 24, 16);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(sx + 7, sy + 13, 18, 10);
    }
  } else if (ch === "s" || ch === "u") {
    drawStairs(ch, col, row, sx, sy, map);
  } else if (ch === "K") {
    ctx.fillStyle = "#6c462b";
    ctx.fillRect(sx, sy + 5, TILE_SIZE, 23);
    ctx.fillStyle = "#a47148";
    ctx.fillRect(sx + 1, sy + 7, TILE_SIZE - 2, 15);
    ctx.fillStyle = "#d4a373";
    ctx.fillRect(sx + 2, sy + 8, TILE_SIZE - 4, 3);
  } else if (ch === "n") {
    drawShelfTile(sx, sy);
  } else if (ch === "k") {
    drawTableWithChairs(col, row, sx, sy, map);
  } else if (ch === "a") {
    drawSofaTile(col, row, sx, sy, map);
  } else if (ch === "i") {
    drawTVTile(col, row, sx, sy, map);
  } else if (ch === "c") {
    drawComputerTile(col, row, sx, sy, map);
  } else if (ch === "y") {
    drawCinemaSeat(sx, sy);
  } else if (ch === "e" || ch === "w" || ch === "g") {
    drawKitchenTile(ch, sx, sy);
  } else if (ch === "h" || ch === "l") {
    drawChurchInteriorTile(ch, col, row, sx, sy, map);
  } else if (ch === "o" || ch === "x") {
    drawGymEquipment(ch, col, row, sx, sy, map);
  } else if (ch === "L") {
    drawBedTile(col, row, sx, sy, map);
  }
}

function drawDog(px, py, dir, variant, isHappy = false) {
  const hop = isHappy ? Math.abs(Math.sin(Date.now() / 115)) * 2.2 : 0;
  const x = Math.round(px);
  const y = Math.round(py - hop);
  const isBofur = variant === "bofur";

  const bodyCol = "#ffffff";
  const earCol  = isBofur ? "#dee2e6" : "#e9ecef";
  const collar  = isBofur ? "#3a86ff" : "#ef476f";

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(x + 16, Math.round(py) + 26, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = earCol;
  ctx.fillRect(x + 8, y + 21, 4, 5);
  ctx.fillRect(x + 20, y + 21, 4, 5);

  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(x + 7, y + 13, 18, 10);
  ctx.fillStyle = bodyCol;
  ctx.fillRect(x + 8, y + 14, 16, 8);

  const wag = Math.floor(Date.now() / (isHappy ? 85 : 220)) % 2 === 0 ? -1 : 1;

  ctx.fillStyle = bodyCol;
  if (dir === "left") {
    ctx.fillRect(x + 23, y + 12 + wag, 4, 4);
  } else {
    ctx.fillRect(x + 5, y + 12 + wag, 4, 4);
  }

  const headX = dir === "left" ? x + 6 : dir === "right" ? x + 12 : x + 9;
  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(headX - 1, y + 5, 16, 12);
  ctx.fillStyle = bodyCol;
  ctx.fillRect(headX, y + 6, 14, 10);

  ctx.fillStyle = earCol;
  ctx.fillRect(headX - 1, y + 7, 3, 6);
  ctx.fillRect(headX + 12, y + 7, 3, 6);

  ctx.fillStyle = "#111111";
  if (dir !== "up") {
    ctx.fillRect(headX + 3, y + 9, 2, 2);
    ctx.fillRect(headX + 9, y + 9, 2, 2);
    ctx.fillRect(headX + 6, y + 12, 2, 2);
  }
  ctx.fillStyle = collar;
  ctx.fillRect(headX + 2, y + 15, 10, 2);
}

function getCharacterProfile(spriteId) {
  if (!spriteId) return null;
  const cleanId = spriteId.replace(/_pale$/, "");
  if (cleanId === "nick" && typeof NICK_PROFILE !== "undefined") return NICK_PROFILE;
  if (typeof FRIENDS_DB !== "undefined" && FRIENDS_DB[cleanId]) return FRIENDS_DB[cleanId];
  return null;
}

function drawNickCrown(c, x, y, isMoving) {
  const now = Date.now();
  const idleBob = isMoving ? 0 : Math.sin(now / 320) * 0.8;
  const cy = Math.round(y - 4 - idleBob);

  c.save();
  c.fillStyle = "#10111a";
  c.fillRect(x + 10, cy + 2, 12, 6);
  c.fillStyle = "#ffd166";
  c.fillRect(x + 11, cy + 3, 10, 4);
  c.fillRect(x + 11, cy, 2, 4);
  c.fillRect(x + 15, cy - 1, 2, 5);
  c.fillRect(x + 19, cy, 2, 4);
  c.fillStyle = "#ef476f";
  c.fillRect(x + 15, cy + 4, 2, 2);

  if (Math.floor(now / 260) % 4 === 0) {
    c.fillStyle = "#ffffff";
    c.fillRect(x + 21, cy - 2, 2, 4);
    c.fillRect(x + 20, cy - 1, 4, 2);
  }
  c.restore();
}

function drawCharacter(px, py, dir, shirtColor, hairColor, isMoving, step, hairStyle = "parted", spriteId = null, moveProgress = 0, c = ctx) {
  if (spriteId && window.VISUALS && VISUALS.drawCustomSprite(c, spriteId, px, py, dir, isMoving, step, moveProgress)) {
  if (c === ctx && spriteId === "nick" && state.flags && state.flags.nick_crown_equipped) {
    const lift = typeof VISUALS.getCheerLift === "function" ? VISUALS.getCheerLift("nick") : 0;
    drawNickCrown(c, Math.round(px), Math.round(py - lift), isMoving);
  }
  return;
}

  const prof = getCharacterProfile(spriteId);
  const sCol = (prof && prof.shirtColor) || shirtColor;
  const hCol = (prof && prof.hairColor) || hairColor;
  const hStyle = (prof && prof.hairStyle) || hairStyle;
  const skinCol = (prof && prof.skinColor) || "#ffcdb2";
  const beard = (prof && prof.beard) || "none";
  const glasses = (prof && prof.glasses) || "none";
  const hat = (prof && prof.hat) || "none";
  const build = (prof && prof.build) || "normal";
  const hOff = (prof && typeof prof.hOff === "number") ? prof.hOff : 0;
  const outfit = (prof && prof.outfit) || "tshirt";
  const pantsCol = (prof && prof.pantsColor) || "#2b2d42";
  const shoeCol = (prof && prof.shoeColor) || "#f8f9fa";
  const hasChain = Boolean(prof && prof.chain);
  const hasPocketWatch = Boolean(prof && prof.pocketWatch);

const bob = isMoving ? Math.sin(moveProgress * Math.PI) * 2.2 : 0;
  const cheerLift = (c === ctx && spriteId && window.VISUALS && typeof VISUALS.getCheerLift === "function")
    ? VISUALS.getCheerLift(spriteId)
    : 0;
  const x = Math.round(px);
  const y = Math.round(py - bob - cheerLift);  
  const outline = "#10111a";

  // 1. Ombra a terra proporzionata alla corporatura
  const shadowR =
    build === "chubby"    ? 11 :
    build === "muscular"  ? 10 :
    build === "very_slim" ? 7 :
    build === "slim"      ? 8 : 9;
  c.fillStyle = "rgba(0,0,0,0.28)";
  c.beginPath();
  c.ellipse(x + 16, Math.round(py) + 28, shadowR, 4, 0, 0, Math.PI * 2);
  c.fill();

  // 2. Gambe & scarpe
  const legL = isMoving ? (step === 0 ? 2 : -1) : 0;
  const legR = isMoving ? (step === 0 ? -1 : 2) : 0;
  const legTop = y + 21 + Math.min(1, Math.max(-1, hOff));
  const legH = 26 - (legTop - y);

  const legW = build === "very_slim" ? 4 : build === "chubby" ? 6 : 5;
  const legLX = build === "very_slim" ? x + 10 : build === "chubby" ? x + 8 : x + 9;
  const legRX = x + 18;

  c.fillStyle = pantsCol;
  c.fillRect(legLX, legTop + Math.max(0, legL), legW, legH);
  c.fillRect(legRX, legTop + Math.max(0, legR), legW, legH);
  c.fillStyle = shoeCol;
  c.fillRect(legLX, y + 25 + Math.max(0, legL), legW, 3);
  c.fillRect(legRX, y + 25 + Math.max(0, legR), legW, 3);

  // 3. Busto & braccia (t-shirt maniche corte vs camicia maniche lunghe)
  const tY = y + 12 + hOff;
  const tH = Math.max(9, (legTop - tY) + 1);
  const armL = isMoving ? (step === 0 ? -1 : 1) : 0;
  const armR = isMoving ? (step === 0 ? 1 : -1) : 0;
  const isShirt = outfit === "shirt";

  if (build === "muscular") {
    const upperH = Math.ceil(tH * 0.62);
    const lowerH = tH - upperH + 1;

    c.fillStyle = outline;
    c.fillRect(x + 4, tY, 24, upperH);
    c.fillRect(x + 7, tY + upperH - 1, 18, lowerH);

    c.fillStyle = sCol;
    c.fillRect(x + 5, tY + 1, 22, upperH - 1);
    c.fillRect(x + 8, tY + upperH - 1, 16, lowerH - 1);

    c.fillStyle = "rgba(255,255,255,0.16)";
    c.fillRect(x + 5, tY + 1, 22, 2);
    if (dir !== "up") {
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(x + 8, tY + 5, 6, 1);
      c.fillRect(x + 18, tY + 5, 6, 1);
    }

    c.fillStyle = outline;
    c.fillRect(x + 1, tY + 1 + armL, 5, 8);
    c.fillRect(x + 26, tY + 1 + armR, 5, 8);
    if (isShirt) {
      c.fillStyle = sCol;
      c.fillRect(x + 2, tY + 2 + armL, 3, 5);
      c.fillRect(x + 27, tY + 2 + armR, 3, 5);
      c.fillStyle = "rgba(255,255,255,0.25)";
      c.fillRect(x + 2, tY + 6 + armL, 3, 1);
      c.fillRect(x + 27, tY + 6 + armR, 3, 1);
      c.fillStyle = skinCol;
      c.fillRect(x + 2, tY + 7 + armL, 3, 1);
      c.fillRect(x + 27, tY + 7 + armR, 3, 1);
    } else {
      c.fillStyle = sCol;
      c.fillRect(x + 2, tY + 2 + armL, 3, 3);
      c.fillRect(x + 27, tY + 2 + armR, 3, 3);
      c.fillStyle = skinCol;
      c.fillRect(x + 2, tY + 5 + armL, 3, 3);
      c.fillRect(x + 27, tY + 5 + armR, 3, 3);
    }
  } else if (build === "chubby") {
    c.fillStyle = outline;
    c.fillRect(x + 6, tY, 20, 4);
    c.fillRect(x + 4, tY + 2, 24, tH);
    c.fillRect(x + 6, tY + tH, 20, 2);

    c.fillStyle = sCol;
    c.fillRect(x + 7, tY + 1, 18, 3);
    c.fillRect(x + 5, tY + 3, 22, tH - 2);
    c.fillRect(x + 7, tY + tH - 1, 18, 2);

    c.fillStyle = "rgba(255,255,255,0.16)";
    c.fillRect(x + 7, tY + 1, 18, 2);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.fillRect(x + 6, tY + tH - 1, 20, 1);

    c.fillStyle = outline;
    c.fillRect(x + 2, tY + 2 + armL, 4, 7);
    c.fillRect(x + 26, tY + 2 + armR, 4, 7);
    c.fillStyle = sCol;
    c.fillRect(x + 3, tY + 3 + armL, 2, isShirt ? 4 : 2);
    c.fillRect(x + 27, tY + 3 + armR, 2, isShirt ? 4 : 2);
    c.fillStyle = skinCol;
    c.fillRect(x + 3, tY + (isShirt ? 7 : 5) + armL, 2, isShirt ? 1 : 3);
    c.fillRect(x + 27, tY + (isShirt ? 7 : 5) + armR, 2, isShirt ? 1 : 3);
  } else {
    const tW = build === "very_slim" ? 14 : build === "slim" ? 18 : 20;
    const tX = Math.round(x + 16 - tW / 2);

    c.fillStyle = outline;
    c.fillRect(tX, tY, tW, tH);
    c.fillStyle = sCol;
    c.fillRect(tX + 1, tY + 1, tW - 2, tH - 2);

    c.fillStyle = "rgba(255,255,255,0.16)";
    c.fillRect(tX + 1, tY + 1, tW - 2, 2);

    const armW = build === "very_slim" ? 2 : 3;
    const slvH = isShirt ? 5 : 3;
    c.fillStyle = sCol;
    c.fillRect(tX - armW + 1, tY + 2 + armL, armW, slvH);
    c.fillRect(tX + tW - 1, tY + 2 + armR, armW, slvH);
    if (isShirt) {
      c.fillStyle = "rgba(255,255,255,0.28)";
      c.fillRect(tX - armW + 1, tY + 6 + armL, armW, 1);
      c.fillRect(tX + tW - 1, tY + 6 + armR, armW, 1);
    }
    c.fillStyle = skinCol;
    c.fillRect(tX - armW + 1, tY + 2 + slvH + armL, armW, isShirt ? 2 : 3);
    c.fillRect(tX + tW - 1, tY + 2 + slvH + armR, armW, isShirt ? 2 : 3);
  }

  // 4. Dettagli Vestiario (Camicia vs T-Shirt)
  if (dir !== "up") {
    if (isShirt) {
      c.fillStyle = skinCol;
      c.fillRect(x + 15, tY + 1, 2, 2);
      c.fillStyle = "rgba(255,255,255,0.34)";
      c.fillRect(x + 12, tY + 1, 3, 2);
      c.fillRect(x + 17, tY + 1, 3, 2);
      c.fillStyle = "rgba(0,0,0,0.26)";
      c.fillRect(x + 15, tY + 3, 2, Math.max(3, tH - 4));
      c.fillStyle = "#e9ecef";
      c.fillRect(x + 15, tY + 4, 2, 1);
      if (tH >= 9) c.fillRect(x + 15, tY + 7, 2, 1);
    } else {
      c.fillStyle = skinCol;
      c.fillRect(x + 14, tY + 1, 4, 1);
      c.fillStyle = "rgba(255,255,255,0.25)";
      c.fillRect(x + 13, tY + 2, 6, 1);
    }
  }

  // 5. Accessori vestiario (Catenella di Cri & Orologio da taschino di Ema)
  if (hasChain) {
    if (dir === "down") {
      c.fillStyle = "#6c757d";
      c.fillRect(x + 8, legTop + 1, 5, 3);
      c.fillStyle = "#e9ecef";
      c.fillRect(x + 8, legTop, 1, 3);
      c.fillRect(x + 9, legTop + 2, 2, 1);
      c.fillRect(x + 11, legTop + 1, 1, 2);
      c.fillRect(x + 12, legTop, 1, 2);
    } else if (dir === "left" || dir === "right") {
      const cx = dir === "left" ? x + 11 : x + 16;
      c.fillStyle = "#e9ecef";
      c.fillRect(cx, legTop, 1, 3);
      c.fillRect(cx + 1, legTop + 2, 3, 1);
      c.fillRect(cx + 4, legTop, 1, 3);
    } else {
      c.fillStyle = "#dee2e6";
      c.fillRect(x + 8, legTop, 1, 2);
      c.fillRect(x + 9, legTop + 1, 2, 1);
    }
  }

  if (hasPocketWatch && dir !== "up") {
    const wy = legTop - 1;
    if (dir === "down") {
      c.fillStyle = "#d99b38";
      c.fillRect(x + 14, wy, 2, 1);
      c.fillRect(x + 16, wy + 1, 3, 1);
      c.fillRect(x + 19, wy, 2, 1);
      c.fillStyle = "#1d1e2c";
      c.fillRect(x + 20, wy, 4, 4);
      c.fillStyle = "#ffd166";
      c.fillRect(x + 21, wy + 1, 2, 2);
      c.fillStyle = "#ffffff";
      c.fillRect(x + 21, wy + 1, 1, 1);
    } else {
      const wx = dir === "right" ? x + 18 : x + 10;
      c.fillStyle = "#ffd166";
      c.fillRect(wx, wy, 3, 1);
      c.fillStyle = "#1d1e2c";
      c.fillRect(wx + 1, wy + 1, 4, 4);
      c.fillStyle = "#ffd166";
      c.fillRect(wx + 2, wy + 2, 2, 2);
    }
  }

  // 6. Testa (con carnagione personalizzata e guance piene per Ema)
  const hy = y + 2 + hOff;
  c.fillStyle = outline;
  c.fillRect(x + 7, hy, 18, 12);
  if (build === "chubby") {
    c.fillRect(x + 6, hy + 5, 20, 7);
  }
  c.fillStyle = skinCol;
  c.fillRect(x + 8, hy + 1, 16, 10);
  if (build === "chubby") {
    c.fillRect(x + 7, hy + 6, 18, 5);
  }

  // 7. Barba (Ema folta, Pippo & Crose leggera)
  if (beard === "full" && dir !== "up") {
    const bCol = "#4f3827";
    if (dir === "down") {
      c.fillStyle = bCol;
      if (build === "chubby") {
        c.fillRect(x + 7, hy + 8, 18, 3);
        c.fillRect(x + 7, hy + 6, 2, 3);
        c.fillRect(x + 23, hy + 6, 2, 3);
      } else {
        c.fillRect(x + 8, hy + 8, 16, 3);
        c.fillRect(x + 8, hy + 6, 2, 3);
        c.fillRect(x + 22, hy + 6, 2, 3);
      }
      c.fillStyle = skinCol;
      c.fillRect(x + 14, hy + 9, 4, 1);
    } else if (dir === "left") {
      c.fillStyle = bCol;
      c.fillRect(x + 7, hy + 8, 11, 3);
      c.fillRect(x + 15, hy + 6, 3, 3);
    } else if (dir === "right") {
      c.fillStyle = bCol;
      c.fillRect(x + 14, hy + 8, 11, 3);
      c.fillRect(x + 14, hy + 6, 3, 3);
    }
  } else if (beard === "light" && dir !== "up") {
    c.fillStyle = "rgba(35, 24, 18, 0.36)";
    if (dir === "down") {
      c.fillRect(x + 9, hy + 9, 14, 2);
      c.fillRect(x + 8, hy + 8, 1, 2);
      c.fillRect(x + 23, hy + 8, 1, 2);
    } else if (dir === "left") {
      c.fillRect(x + 8, hy + 9, 9, 2);
    } else if (dir === "right") {
      c.fillRect(x + 15, hy + 9, 9, 2);
    }
  }

  // 8. Occhi
  c.fillStyle = "#111111";
  if (dir === "down") {
    c.fillRect(x + 10, hy + 6, 3, 3);
    c.fillRect(x + 19, hy + 6, 3, 3);
    c.fillStyle = "#ffffff";
    c.fillRect(x + 10, hy + 6, 1, 1);
    c.fillRect(x + 19, hy + 6, 1, 1);
  } else if (dir === "left") {
    c.fillRect(x + 9, hy + 6, 3, 3);
  } else if (dir === "right") {
    c.fillRect(x + 20, hy + 6, 3, 3);
  }

  // 9. Occhiali (Pippo, Ema, Albi, Crose)
  if (glasses !== "none" && dir !== "up") {
    const frameCol =
      glasses === "thick" ? "#111118" :
      glasses === "dark"  ? "#222430" :
      glasses === "light" ? "#9aa5b1" :
                            "#5c677d";
    const lensTint = "rgba(215, 240, 255, 0.35)";

    if (dir === "down") {
      c.fillStyle = lensTint;
      c.fillRect(x + 10, hy + 6, 4, 3);
      c.fillRect(x + 18, hy + 6, 4, 3);

      c.strokeStyle = frameCol;
      c.lineWidth = glasses === "thick" ? 1.5 : 1;
      c.strokeRect(x + 9.5, hy + 5.5, 5, 4);
      c.strokeRect(x + 17.5, hy + 5.5, 5, 4);

      c.fillStyle = frameCol;
      c.fillRect(x + 14, hy + 6, 4, glasses === "thick" ? 2 : 1);
    } else if (dir === "left") {
      c.fillStyle = lensTint;
      c.fillRect(x + 9, hy + 6, 3, 3);
      c.strokeStyle = frameCol;
      c.lineWidth = glasses === "thick" ? 1.5 : 1;
      c.strokeRect(x + 8.5, hy + 5.5, 4, 4);
      c.fillStyle = frameCol;
      c.fillRect(x + 13, hy + 6, 5, 1);
    } else if (dir === "right") {
      c.fillStyle = lensTint;
      c.fillRect(x + 20, hy + 6, 3, 3);
      c.strokeStyle = frameCol;
      c.lineWidth = glasses === "thick" ? 1.5 : 1;
      c.strokeRect(x + 19.5, hy + 5.5, 4, 4);
      c.fillStyle = frameCol;
      c.fillRect(x + 14, hy + 6, 5, 1);
    }
  }

  // 10. Capelli & Acconciature
  c.fillStyle = hCol;
  if (hStyle === "afro_curls") {
    c.fillRect(x + 5, hy - 2, 22, 6);
    c.fillRect(x + 7, hy - 4, 18, 3);
    c.fillRect(x + 11, hy - 5, 10, 2);
    c.fillRect(x + 4, hy + 1, 4, 8);
    c.fillRect(x + 24, hy + 1, 4, 8);
    if (dir === "up") {
      c.fillRect(x + 5, hy + 2, 22, 9);
    } else {
      c.fillRect(x + 8, hy + 3, 4, 2);
      c.fillRect(x + 14, hy + 2, 5, 2);
      c.fillRect(x + 20, hy + 3, 4, 2);
    }
    c.fillStyle = "#332b2b";
    c.fillRect(x + 5, hy + 4, 2, 2);
    c.fillRect(x + 25, hy + 4, 2, 2);
    if (hat === "none") {
      c.fillRect(x + 9, hy - 2, 2, 2);
      c.fillRect(x + 15, hy - 3, 2, 2);
      c.fillRect(x + 21, hy - 1, 2, 2);
    }
  } else if (hStyle === "curtain") {
    c.fillRect(x + 5, hy - 1, 22, 5);
    c.fillRect(x + 8, hy - 2, 16, 2);
    c.fillRect(x + 5, hy + 3, 4, 7);
    c.fillRect(x + 23, hy + 3, 4, 7);
    if (dir === "up") {
      c.fillRect(x + 6, hy + 3, 20, 9);
    } else if (dir === "down") {
      c.fillRect(x + 8, hy + 3, 6, 2);
      c.fillRect(x + 18, hy + 3, 6, 2);
    } else {
      c.fillRect(x + 8, hy + 3, 16, 2);
    }
  } else if (hStyle === "curly_fade") {
    c.fillRect(x + 8, hy - 2, 16, 5);
    c.fillRect(x + 9, hy - 3, 4, 2);
    c.fillRect(x + 14, hy - 3, 4, 2);
    c.fillRect(x + 19, hy - 3, 3, 2);
    if (dir === "up") {
      c.fillRect(x + 8, hy + 2, 16, 5);
      c.fillStyle = "#4a4340";
      c.fillRect(x + 8, hy + 7, 16, 3);
    }
  } else if (hStyle === "wavy_light") {
    c.fillRect(x + 7, hy - 1, 18, 5);
    c.fillRect(x + 9, hy - 2, 14, 2);
    if (dir === "up") {
      c.fillRect(x + 7, hy + 3, 18, 8);
    } else {
      c.fillRect(x + 8, hy + 3, 5, 2);
      c.fillRect(x + 14, hy + 3, 5, 2);
      c.fillRect(x + 20, hy + 3, 4, 2);
    }
    c.fillStyle = "#8a684c";
    c.fillRect(x + 11, hy, 4, 2);
    c.fillRect(x + 18, hy, 3, 2);
  } else if (hStyle === "fringe_dark") {
    c.fillRect(x + 7, hy - 1, 18, 5);
    c.fillRect(x + 7, hy + 3, 2, 4);
    c.fillRect(x + 23, hy + 3, 2, 4);
    if (dir === "up") {
      c.fillRect(x + 7, hy + 3, 18, 8);
    } else {
      c.fillRect(x + 8, hy + 3, 16, 2);
    }
  } else if (hStyle === "messy_fringe") {
    c.fillRect(x + 7, hy - 1, 18, 5);
    c.fillRect(x + 9, hy - 3, 5, 2);
    c.fillRect(x + 16, hy - 3, 5, 2);
    c.fillRect(x + 7, hy + 3, 2, 3);
    c.fillRect(x + 23, hy + 3, 2, 3);
    if (dir === "up") {
      c.fillRect(x + 7, hy + 3, 18, 8);
    } else {
      c.fillRect(x + 9, hy + 3, 5, 2);
      c.fillRect(x + 16, hy + 3, 6, 2);
    }
  } else if (hStyle === "fringe_short") {
    c.fillRect(x + 7, hy - 1, 18, 5);
    if (dir === "up") {
      c.fillRect(x + 7, hy + 3, 18, 7);
    } else {
      c.fillRect(x + 9, hy + 3, 9, 2);
    }
  } else if (hStyle === "cap") {
    c.fillStyle = "#1d3557";
    c.fillRect(x + 7, hy - 1, 18, 5);
    c.fillStyle = "#457b9d";
    if (dir === "down") c.fillRect(x + 8, hy + 2, 16, 2);
    else if (dir === "left") c.fillRect(x + 4, hy + 1, 6, 3);
    else if (dir === "right") c.fillRect(x + 22, hy + 1, 6, 3);
    else c.fillRect(x + 8, hy - 1, 16, 7);
  } else if (hStyle === "long") {
    c.fillRect(x + 6, hy - 1, 20, 5);
    c.fillRect(x + 6, hy + 3, 3, 9);
    c.fillRect(x + 23, hy + 3, 3, 9);
    if (dir === "up") c.fillRect(x + 7, hy + 2, 18, 10);
  } else if (hStyle === "bald") {
    c.fillStyle = "#ffe5d4";
    c.fillRect(x + 12, hy + 2, 4, 2);
  } else if (hStyle === "cowboy") {
    c.fillStyle = "#6c462b";
    c.fillRect(x + 4, hy + 1, 24, 3);
    c.fillRect(x + 8, hy - 3, 16, 5);
    c.fillStyle = "#ffd166";
    c.fillRect(x + 8, hy, 16, 1);
  } else if (hStyle === "horns") {
    c.fillRect(x + 7, hy, 18, 4);
    c.fillStyle = "#d90429";
    c.fillRect(x + 8, hy - 4, 3, 4);
    c.fillRect(x + 21, hy - 4, 3, 4);
    if (dir === "up") c.fillRect(x + 8, hy + 2, 16, 8);
  } else if (hStyle === "spiky") {
    c.fillRect(x + 7, hy - 1, 18, 4);
    c.fillRect(x + 9, hy - 3, 4, 3);
    c.fillRect(x + 15, hy - 3, 4, 3);
    c.fillRect(x + 20, hy - 2, 4, 3);
    if (dir === "up") c.fillRect(x + 8, hy + 2, 16, 8);
  } else if (hStyle === "curly") {
    c.fillRect(x + 6, hy - 1, 20, 5);
    c.fillRect(x + 6, hy + 2, 3, 5);
    c.fillRect(x + 23, hy + 2, 3, 5);
    if (dir === "up") c.fillRect(x + 8, hy + 2, 16, 8);
  } else {
    c.fillRect(x + 7, hy - 1, 18, 5);
    if (dir === "up") c.fillRect(x + 8, hy + 2, 16, 8);
  }

  // 11. Cappellino streetwear sopra i ricci (Face)
  if (hat === "cap_curls") {
    c.fillStyle = "#14151f";
    c.fillRect(x + 7, hy - 4, 18, 6);
    c.fillStyle = "#26293a";
    c.fillRect(x + 8, hy - 3, 16, 4);
    if (dir !== "up") {
      c.fillStyle = "#f15bb5";
      c.fillRect(x + 14, hy - 2, 4, 2);
    }
    c.fillStyle = "#14151f";
    if (dir === "down") {
      c.fillRect(x + 7, hy + 1, 18, 2);
      c.fillStyle = "#3a3f58";
      c.fillRect(x + 8, hy + 1, 16, 1);
    } else if (dir === "left") {
      c.fillRect(x + 3, hy, 7, 3);
      c.fillStyle = "#3a3f58";
      c.fillRect(x + 4, hy + 1, 5, 1);
    } else if (dir === "right") {
      c.fillRect(x + 22, hy, 7, 3);
      c.fillStyle = "#3a3f58";
      c.fillRect(x + 23, hy + 1, 5, 1);
    } else {
      c.fillStyle = "#adb5bd";
      c.fillRect(x + 13, hy, 6, 2);
    }
  }
  // 12. Corona d'Oro 100% su Nick (rispetta Z-order, bobbing e salto di esultanza)
if (c === ctx && spriteId === "nick" && state.flags && state.flags.nick_crown_equipped) {
  drawNickCrown(c, x, y, isMoving);
}
}

function drawSign(px, py) {
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(px + 9, py + 27, 14, 4);
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(px + 13, py + 18, 6, 11);
  ctx.fillStyle = "#1d1e2c";
  ctx.fillRect(px + 3, py + 5, 26, 16);
  ctx.fillStyle = "#bc6c25";
  ctx.fillRect(px + 4, py + 6, 24, 14);
  ctx.fillStyle = "#fefae0";
  ctx.fillRect(px + 7, py + 9, 18, 2);
  ctx.fillRect(px + 7, py + 14, 13, 2);
}

function drawGate(px, py, open) {
  const glow = Math.sin(Date.now() / 250) * 0.25 + 0.75;
  ctx.fillStyle = open ? `rgba(6, 214, 160, ${glow})` : `rgba(239, 71, 111, ${glow})`;
  ctx.beginPath();
  ctx.arc(px + 16, py + 16, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1d1e2c";
  ctx.beginPath();
  ctx.arc(px + 16, py + 16, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffd166";
  ctx.fillRect(px + 13, py + 13, 6, 6);
}

function getFollowerRenderList() {
  const list = [];
  state.party.forEach((friendId, idx) => {
    const friend = FRIENDS_DB[friendId];
    if (!friend) return;

    // trail[0] è la casella attuale (o di partenza) di Nick:
    // da fermo l'amico idx sta su trail[idx + 1];
    // mentre Nick cammina si sposta da trail[idx + 1] verso trail[idx].
    const targetNode = player.trail[idx] || player.trail[player.trail.length - 1];
    const fromNode = player.trail[idx + 1] || targetNode;

    let fx = fromNode.x * TILE_SIZE;
    let fy = fromNode.y * TILE_SIZE;
    let fdir = fromNode.dir;

    if (player.isMoving) {
      const p = player.moveProgress;
      fx = (fromNode.x + (targetNode.x - fromNode.x) * p) * TILE_SIZE;
      fy = (fromNode.y + (targetNode.y - fromNode.y) * p) * TILE_SIZE;
    }

    // Orienta l'amico verso la casella davanti a sé (anche da fermo)
    if (targetNode.x > fromNode.x) fdir = "right";
    else if (targetNode.x < fromNode.x) fdir = "left";
    else if (targetNode.y > fromNode.y) fdir = "down";
    else if (targetNode.y < fromNode.y) fdir = "up";

    const actuallyMoving =
      player.isMoving && (fromNode.x !== targetNode.x || fromNode.y !== targetNode.y);

    // Evita il "mucchio di pixel" all'uscita da porte e cambi mappa
    if (!actuallyMoving && Math.abs(fx - player.px) < 4 && Math.abs(fy - player.py) < 4) {
      return;
    }
    if (list.some((other) => Math.abs(other.px - fx) < 4 && Math.abs(other.py - fy) < 4)) {
      return;
    }

    list.push({
      id: friendId,
      kind: "human",
      px: fx,
      py: fy,
      dir: fdir,
      shirtColor: friend.shirtColor,
      hairColor: friend.hairColor,
      hairStyle: friend.hairStyle,
      isMoving: actuallyMoving,
      step: player.walkStep
    });
  });
  return list;
}

function wrapText(text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? current + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawDialogueBox() {
  if (!dialogue.active) return;

  const boxX = 12;
  const boxY = VIEW_H - 88;
  const boxW = VIEW_W - 24;
  const boxH = 78;

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(boxX + 3, boxY + 3, boxW, boxH);

  ctx.fillStyle = "#fdfcf8";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "#1d1e2c";
  ctx.lineWidth = 3;
  ctx.strokeRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);
  ctx.strokeStyle = "#adb5bd";
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX + 5, boxY + 5, boxW - 10, boxH - 10);

  // <--- QUI: targhetta gialla che si allarga/stringe in base al nome
  ctx.font = "bold 11px monospace";
  const tagW = Math.min(boxW - 20, Math.max(84, Math.ceil(ctx.measureText(dialogue.speaker).width) + 16));
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(boxX + 10, boxY - 14, tagW, 18);
  ctx.strokeStyle = "#1d1e2c";
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX + 10, boxY - 14, tagW, 18);

  ctx.fillStyle = "#1d1e2c";
  ctx.fillText(dialogue.speaker, boxX + 18, boxY - 2);

  let textStartX = boxX + 14;
  let textMaxW = boxW - 28;
  if (dialogue.portrait) {
    ctx.fillStyle = "#e9ecef";
    ctx.fillRect(boxX + 12, boxY + 14, 48, 48);

    const drawn = window.VISUALS && VISUALS.drawPortrait(ctx, dialogue.portrait, boxX + 12, boxY + 14, 48);
    if (!drawn) {
      if (dialogue.portrait.kind === "dog") {
        drawDog(boxX + 20, boxY + 23, "down", dialogue.portrait.variant);
      } else {
        drawCharacter(
          boxX + 20,
          boxY + 23,
          "down",
          dialogue.portrait.shirtColor,
          dialogue.portrait.hairColor,
          false,
          0,
          dialogue.portrait.hairStyle
        );
      }
    }

    ctx.strokeStyle = "#1d1e2c";
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 12, boxY + 14, 48, 48);
    textStartX = boxX + 70;
    textMaxW = boxW - 84;
  }

  const fullLine = dialogue.lines[dialogue.lineIndex];
  let lineHeight = 18;
  let startY = boxY + 24;

  ctx.font = "bold 12px monospace";
  let wrappedFull = wrapText(fullLine, textMaxW);

  if (wrappedFull.length > 3) {
    lineHeight = 14;
    startY = boxY + 20;
    ctx.font = "bold 10px monospace";
    wrappedFull = wrapText(fullLine, textMaxW);
  }
  if (wrappedFull.length > 4) {
    lineHeight = 12;
    startY = boxY + 18;
    ctx.font = "bold 9px monospace";
    wrappedFull = wrapText(fullLine, textMaxW);
  }

  ctx.fillStyle = "#111";
  let remaining = dialogue.charIndex >= fullLine.length ? Infinity : dialogue.charIndex;
  wrappedFull.slice(0, 5).forEach((line, i) => {
    if (remaining <= 0) return;
    ctx.fillText(line.slice(0, remaining), textStartX, startY + i * lineHeight);
    remaining -= line.length + 1;
  });

  ctx.font = "bold 12px monospace";

  if (dialogue.charIndex >= fullLine.length && !isChoiceVisible() && Math.floor(Date.now() / 350) % 2 === 0) {
    ctx.fillStyle = "#ef476f";
    ctx.fillText("▼", boxX + boxW - 22, boxY + boxH - 12);
  }

  if (isChoiceVisible()) {
    ctx.font = "bold 12px monospace";
    let maxW = 160;
    dialogue.choices.forEach((c) => {
      const w = ctx.measureText(c.text).width + 36;
      if (w > maxW) maxW = w;
    });
    const cW = Math.min(maxW, VIEW_W - 36);
    const cH = dialogue.choices.length * 24 + 14;
    const cX = boxX + boxW - cW;
    const cY = boxY - cH - 8;

    ctx.fillStyle = "#fdfcf8";
    ctx.fillRect(cX, cY, cW, cH);
    ctx.strokeStyle = "#1d1e2c";
    ctx.lineWidth = 3;
    ctx.strokeRect(cX + 2, cY + 2, cW - 4, cH - 4);

    dialogue.choices.forEach((c, i) => {
      const textY = cY + 22 + i * 24;
      if (i === dialogue.choiceIndex) {
        ctx.fillStyle = "#ef476f";
        ctx.fillText("▶", cX + 10, textY);
      }
      ctx.fillStyle = "#1d1e2c";
      ctx.fillText(c.text, cX + 24, textY);
    });
  }
}

function drawHudBanner(map) {
  const label = `${map.name} • ${1 + state.party.length}/7`;
  ctx.font = "bold 11px monospace";
  const boxW = Math.ceil(ctx.measureText(label).width) + 16;

  ctx.fillStyle = "rgba(18, 18, 30, 0.78)";
  ctx.fillRect(8, 8, boxW, 22);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 1;
  ctx.strokeRect(8, 8, boxW, 22);
  ctx.fillStyle = "#ffd166";
  ctx.fillText(label, 16, 23);
}

function getInteractableInFront(map) {
  const front = getFacingCoords(1);
  let entity = getEntityAt(map, front.x, front.y);

  if (!entity && tileAt(map, front.x, front.y) === "K") {
    const behind = getFacingCoords(2);
    const behindEnt = getEntityAt(map, behind.x, behind.y);
    if (behindEnt && behindEnt.type === "npc") {
      entity = behindEnt;
    }
  }
  return entity && typeof entity.interact === "function" ? entity : null;
}

function drawInteractHint(map) {
  if (dialogue.active || player.isMoving || transition.active) return;
  const entity = getInteractableInFront(map);
  if (!entity) return;

  let verb = "ESAMINA";
  if (entity.type === "npc" || entity.type === "dog") verb = "PARLA";
  else if (entity.type === "sign") verb = "LEGGI";

  const label = `A • ${verb}`;
  ctx.font = "bold 11px monospace";
  const boxW = Math.ceil(ctx.measureText(label).width) + 16;
  const boxX = VIEW_W - boxW - 8;

  ctx.fillStyle = "rgba(18, 18, 30, 0.82)";
  ctx.fillRect(boxX, 8, boxW, 22);
  ctx.strokeStyle = "#06d6a0";
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX, 8, boxW, 22);
  ctx.fillStyle = "#06d6a0";
  ctx.fillText(label, boxX + 8, 23);
}

function render() {
  const map = getCurrentMap();
  const rows = map.layout.length;
  const cols = map.layout[0].length;

  ctx.fillStyle = "#0b0b12";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // <--- QUI: blocca la telecamera sui bordi delle mappe grandi (niente nero attorno)
  const mapW = cols * TILE_SIZE;
  const mapH = rows * TILE_SIZE;
  let camX = Math.round(player.px + TILE_SIZE / 2 - VIEW_W / 2);
  let camY = Math.round(player.py + TILE_SIZE / 2 - VIEW_H / 2);
  if (mapW > VIEW_W) camX = Math.max(0, Math.min(camX, mapW - VIEW_W));
  if (mapH > VIEW_H) camY = Math.max(0, Math.min(camY, mapH - VIEW_H));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = c * TILE_SIZE - camX;
      const sy = r * TILE_SIZE - camY;
      if (sx > VIEW_W || sy > VIEW_H || sx + TILE_SIZE < 0 || sy + TILE_SIZE < 0) continue;
      drawTile(map.layout[r][c], c, r, sx, sy, map);
    }
  }

  const entities = getVisibleEntities(map);
  entities.forEach((ent) => {
    const sx = ent.x * TILE_SIZE - camX;
    const sy = ent.y * TILE_SIZE - camY;
    if (ent.type === "sign") drawSign(sx, sy);
    else if (ent.type === "gate") drawGate(sx, sy, state.party.length >= 6);
  });

  const actors = [];

  entities.forEach((ent) => {
    if (ent.type === "npc") {
      actors.push({
        id: ent.spriteId || ent.id.replace(/_npc$/, ""),
        kind: "human",
        px: ent.x * TILE_SIZE,
        py: ent.y * TILE_SIZE,
        dir: ent.dir || "down",
        shirtColor: ent.shirtColor,
        hairColor: ent.hairColor,
        hairStyle: ent.hairStyle || "parted",
        isMoving: false,
        step: 0
      });
    } else if (ent.type === "dog") {
      actors.push({
        id: ent.variant,
        kind: "dog",
        variant: ent.variant,
        px: ent.x * TILE_SIZE,
        py: ent.y * TILE_SIZE,
        dir: ent.dir || "down",
        isHappy: Boolean(ent._happyUntil && ent._happyUntil > Date.now())
      });
    }
  });

  getFollowerRenderList().forEach((f) => actors.push(f));
  if (window.ONLINE) ONLINE.getActors(map.id).forEach((o) => actors.push(o));

  actors.push({
    id: window.ONLINE ? ONLINE.getCharacter() : "nick",
    kind: "human",
    px: player.px,
    py: player.py,
    dir: state.dir,
    shirtColor: "#3a86ff",
    hairColor: "#3d2b1f",
    hairStyle: "cap",
    isMoving: player.isMoving,
    step: player.walkStep
  });

  actors.sort((a, b) => a.py - b.py);
  actors.forEach((a) => {
    if (a.kind === "dog") {
drawDog(a.px - camX, a.py - camY, a.dir, a.variant, a.isHappy);    } else {
      drawCharacter(
        a.px - camX,
        a.py - camY,
        a.dir,
        a.shirtColor,
        a.hairColor,
        a.isMoving,
        a.step,
        a.hairStyle,
        a.id,
        a.isMoving ? (a.progress ?? player.moveProgress) : 0
      );
    }

    const footCol = Math.floor((a.px + TILE_SIZE / 2) / TILE_SIZE);
    const footRow = Math.floor((a.py + TILE_SIZE - 4) / TILE_SIZE);
    if (tileAt(map, footCol, footRow) === "E") {
      drawTallGrass(footCol * TILE_SIZE - camX, footRow * TILE_SIZE - camY, true, footCol, footRow);
    }
  });

  if (window.VISUALS) VISUALS.renderWorldEffects(ctx, map, camX, camY, entities);
  if (window.ONLINE) ONLINE.drawNames(ctx, map.id, camX, camY);

  drawHudBanner(map);
  if (typeof drawInteractHint === "function") drawInteractHint(map);
  drawDialogueBox();

  if (transition.active) {
    ctx.fillStyle = `rgba(0, 0, 0, ${transition.alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ==========================================
// 9. CICLO PRINCIPALE
// ==========================================
let hasRenderedOnce = false;

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  if (gameStarted || transition.active || !hasRenderedOnce) {
    render();
    hasRenderedOnce = true;
  }

  requestAnimationFrame(gameLoop);
}

loadGame();
// Dopo il caricamento di tutti gli script: gli extra hanno gia' aggiunto portali,
// NPC e modifiche alle mappe, quindi la posizione salvata si ricontrolla con i dati finali.
window.addEventListener("load", sanitizeSavedPosition);
requestAnimationFrame(gameLoop);