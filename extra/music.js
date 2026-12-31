// ==========================================
// EXTRA/MUSIC.JS - Colonna Sonora Chiptune per Zona + Tasto Audio 3 Stati
// ==========================================
(function () {
  const MUTE_KEY = "the_game_audio_muted_v1";
  const MODE_KEY = "the_game_audio_mode_v2";
  const VALID_MODES = ["all", "sfx", "mute"];

  function loadInitialMode() {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (VALID_MODES.includes(saved)) return saved;
      return localStorage.getItem(MUTE_KEY) === "1" ? "mute" : "all";
    } catch (e) {
      return "all";
    }
  }

  let audioMode = loadInitialMode(); // "all" | "sfx" | "mute"
  window.AUDIO_MUTED = audioMode === "mute";
  window.MUSIC_MUTED = audioMode !== "all";

  // Frequenze note (Hz)
  const N = {
    C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50,
    G2: 98.00, Ab2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47,
    C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61,
    Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23,
    Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46,
    Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
    C6: 1046.50
  };

  // Tracce da 32 step (crome)
  const TRACKS = {
    intro: {
      bpm: 94,
      leadWave: "triangle",
      bassWave: "sine",
      leadVol: 0.055,
      bassVol: 0.045,
      lead: [
        "A4", null, "C5", "E5", "A5", null, "E5", null,
        "G4", null, "B4", "D5", "G5", null, "D5", null,
        "F4", null, "A4", "C5", "F5", null, "C5", null,
        "E4", null, "Ab4", "B4", "E5", null, null, null
      ],
      bass: [
        "A2", null, null, null, "E3", null, null, null,
        "G2", null, null, null, "D3", null, null, null,
        "F2", null, null, null, "C3", null, null, null,
        "E2", null, null, null, "B2", null, null, null
      ]
    },

    valla: {
      bpm: 118,
      leadWave: "square",
      bassWave: "triangle",
      leadVol: 0.032,
      bassVol: 0.055,
      lead: [
        "C5", null, "E5", "G5", "A5", null, "G5", "E5",
        "F5", null, "E5", "D5", "C5", null, "G4", null,
        "A4", null, "C5", "F5", "E5", null, "D5", "C5",
        "D5", null, "E5", "D5", "G4", null, null, null
      ],
      bass: [
        "C3", null, "G2", null, "A2", null, "E2", null,
        "F2", null, "C3", null, "C3", null, "G2", null,
        "F2", null, "C3", null, "C3", null, "A2", null,
        "G2", null, "D3", null, "G2", null, "B2", null
      ]
    },

    interior: {
      bpm: 96,
      leadWave: "triangle",
      bassWave: "sine",
      leadVol: 0.048,
      bassVol: 0.042,
      lead: [
        "F4", null, "A4", null, "C5", null, "A4", null,
        "G4", null, "Bb4", null, "D5", null, "C5", null,
        "A4", null, "C5", "D5", "C5", null, "A4", null,
        "G4", null, "A4", "G4", "F4", null, null, null
      ],
      bass: [
        "F2", null, null, null, "C3", null, null, null,
        "G2", null, null, null, "C3", null, null, null,
        "D3", null, null, null, "A2", null, null, null,
        "Bb2", null, "C3", null, "F2", null, null, null
      ]
    },

    vedelago: {
      bpm: 124,
      leadWave: "triangle",
      bassWave: "triangle",
      leadVol: 0.055,
      bassVol: 0.055,
      lead: [
        "D5", null, null, "F5", "A5", null, "G5", "F5",
        "D5", null, null, null, "C5", null, "A4", null,
        "D5", null, "F5", "G5", "A5", null, "C6", "A5",
        "G5", null, "F5", "E5", "D5", null, null, null
      ],
      bass: [
        "D2", "D2", "A2", null, "D2", "D2", "A2", null,
        "D2", "D2", "A2", null, "C2", "C2", "G2", null,
        "Bb2", "Bb2", "F2", null, "A2", "A2", "E2", null,
        "G2", null, "A2", null, "D2", null, "A2", null
      ]
    },

    riese: {
      bpm: 130,
      leadWave: "square",
      bassWave: "sawtooth",
      leadVol: 0.030,
      bassVol: 0.036,
      lead: [
        "E4", null, "F4", null, "G4", null, "F4", "E4",
        "B4", null, null, "A4", "G4", null, "F4", null,
        "E4", null, "G4", "B4", "C5", null, "B4", "A4",
        "G4", null, "F4", "E4", "Eb4", null, null, null
      ],
      bass: [
        "E2", null, "E2", "F2", "E2", null, "G2", "F2",
        "E2", null, "E2", "F2", "G2", null, "F2", null,
        "C2", null, "C2", "D2", "E2", null, "F2", null,
        "B2", null, "B2", null, "B2", null, "E2", null
      ]
    },

    storm: {
      bpm: 112,
      leadWave: "triangle",
      bassWave: "sawtooth",
      leadVol: 0.046,
      bassVol: 0.034,
      lead: [
        "C5", null, null, "Eb5", "G5", null, null, null,
        "Ab5", null, "G5", null, "F5", null, "Eb5", null,
        "D5", null, null, "F5", "G5", null, "D5", null,
        "Eb5", null, "D5", "C5", "B4", null, null, null
      ],
      bass: [
        "C2", null, "C2", null, "G2", null, "C2", null,
        "Ab2", null, "Ab2", null, "Eb2", null, "Ab2", null,
        "F2", null, "F2", null, "G2", null, "G2", null,
        "G2", null, "F2", null, "G2", null, null, null
      ]
    },

    boss: {
      bpm: 148,
      leadWave: "square",
      bassWave: "sawtooth",
      leadVol: 0.034,
      bassVol: 0.040,
      lead: [
        "D5", "D5", "F5", "A5", "G5", "F5", "E5", "D5",
        "Bb5", null, "A5", "G5", "A5", null, "F5", null,
        "G5", "G5", "Bb5", "A5", "G5", "F5", "E5", "F5",
        "A5", null, "G5", "E5", "D5", null, "Cs5", null
      ],
      bass: [
        "D2", "D3", "D2", "D3", "D2", "D3", "F2", "G2",
        "Bb2", "Bb2", "A2", "G2", "A2", "A2", "F2", "E2",
        "G2", "G3", "G2", "G3", "F2", "F3", "E2", "E3",
        "A2", "A2", "A2", "G2", "F2", "E2", "A2", "Cs3"
      ]
    },

    minigame: {
      bpm: 138,
      leadWave: "square",
      bassWave: "triangle",
      leadVol: 0.030,
      bassVol: 0.052,
      lead: [
        "G4", "B4", "D5", null, "G5", null, "Fs5", "D5",
        "E5", null, "C5", null, "D5", null, "B4", null,
        "C5", "E5", "G5", null, "Fs5", null, "E5", "D5",
        "E5", "Fs5", "G5", null, "D5", null, null, null
      ],
      bass: [
        "G2", null, "D3", null, "G2", null, "B2", null,
        "C3", null, "G2", null, "D3", null, "A2", null,
        "C3", null, "E3", null, "D3", null, "A2", null,
        "G2", null, "D3", null, "G2", null, "D3", null
      ]
    },

    // Poker al Colosseo: giro lento da locale notturno
    poker: {
      bpm: 88,
      leadWave: "triangle",
      bassWave: "sine",
      leadVol: 0.042,
      bassVol: 0.055,
      lead: [
        "A4", null, null, "C5", "E5", null, "Eb5", "D5",
        "C5", null, "A4", null, null, null, "G4", null,
        "F4", null, null, "A4", "D5", null, "C5", "A4",
        "Ab4", null, "B4", null, "E4", null, null, null
      ],
      bass: [
        "A2", null, "C3", null, "E3", null, "C3", null,
        "F2", null, "A2", null, "G2", null, "B2", null,
        "D2", null, "F2", null, "A2", null, "F2", null,
        "E2", null, "Ab2", null, "B2", null, "E2", null
      ]
    },

    // Bisca al Colosseo: valzerino da osteria con la fisarmonica
    bisca: {
      bpm: 108,
      leadWave: "sawtooth",
      bassWave: "triangle",
      leadVol: 0.016,
      bassVol: 0.06,
      lead: [
        "G4", null, "B4", "D5", null, "B4", "C5", null, "A4", "F4", null, null,
        "A4", null, "C5", "E5", null, "C5", "D5", null, "B4", "G4", null, null,
        "B4", null, "D5", "G5", null, "D5", "E5", null, "C5", "A4", null, null,
        "D5", null, "C5", "A4", null, "Fs4", "G4", null, null, "D4", null, null
      ],
      bass: [
        "G2", "D3", "D3", "G2", "D3", "D3", "D2", "A2", "A2", "D2", "A2", "A2",
        "A2", "E3", "E3", "A2", "E3", "E3", "G2", "D3", "D3", "G2", "D3", "D3",
        "G2", "D3", "D3", "B2", "D3", "D3", "C3", "E3", "E3", "A2", "E3", "E3",
        "D2", "A2", "A2", "D2", "A2", "A2", "G2", "D3", "D3", "G2", null, null
      ]
    },

    // Bankroll al Colosseo: passeggiata allegra da giro del mondo
    bankroll: {
      bpm: 112,
      leadWave: "triangle",
      bassWave: "triangle",
      leadVol: 0.03,
      bassVol: 0.06,
      lead: [
        "E4", null, "G4", null, "C5", null, "B4", "A4",
        "G4", null, null, "E4", "G4", null, null, null,
        "F4", null, "A4", null, "D5", null, "C5", "A4",
        "B4", null, null, "G4", "D4", null, null, null,
        "E4", null, "G4", null, "C5", null, "E5", "D5",
        "C5", null, null, "A4", "C5", null, null, null,
        "F4", null, "A4", "C5", "B4", null, "G4", null,
        "C5", null, "G4", null, "C5", null, null, null
      ],
      bass: [
        "C3", null, "G2", null, "C3", null, "G2", null,
        "E2", null, "G2", null, "C3", null, "G2", null,
        "D2", null, "A2", null, "D2", null, "F2", null,
        "G2", null, "D3", null, "G2", null, "B2", null,
        "C3", null, "G2", null, "C3", null, "G2", null,
        "A2", null, "E2", null, "A2", null, "E2", null,
        "F2", null, "A2", null, "G2", null, "B2", null,
        "C3", null, "G2", null, "C3", null, null, null
      ]
    },

    // Ai Leoni! al Colosseo: marcia di trombe e tamburi
    corsa: {
      bpm: 126,
      leadWave: "sawtooth",
      bassWave: "triangle",
      leadVol: 0.02,
      bassVol: 0.075,
      lead: [
        "D4", null, "D4", "D4", "A4", null, null, "G4",
        "F4", null, "E4", null, "D4", null, null, null,
        "F4", null, "F4", "G4", "A4", null, "C5", null,
        "Bb4", null, "A4", "G4", "A4", null, null, null
      ],
      bass: [
        "D2", null, "D2", "D2", "D2", null, "A2", null,
        "Bb2", null, "Bb2", "Bb2", "A2", null, "A2", null,
        "D2", null, "D2", "D2", "F2", null, "C2", null,
        "G2", null, "G2", "G2", "A2", null, "A2", "A2"
      ]
    },

    party: {
      bpm: 132,
      leadWave: "square",
      bassWave: "triangle",
      leadVol: 0.032,
      bassVol: 0.055,
      lead: [
        "C5", "E5", "G5", "C6", "A5", "G5", "E5", "G5",
        "F5", "A5", "G5", "F5", "E5", "D5", "C5", null,
        "D5", "F5", "A5", "G5", "F5", "E5", "D5", "G5",
        "E5", "G5", "C6", "B5", "C6", null, null, null
      ],
      bass: [
        "C3", null, "G2", "C3", "A2", null, "E2", "A2",
        "F2", null, "C3", "F2", "C3", null, "G2", null,
        "D3", null, "A2", "D3", "G2", null, "D3", "G2",
        "C3", null, "G2", "B2", "C3", null, "G2", null
      ]
    },

    chill: {
      bpm: 84,
      leadWave: "triangle",
      bassWave: "sine",
      leadVol: 0.048,
      bassVol: 0.052,
      lead: [
        "E4", null, "G4", null, "B4", null, "A4", null,
        "G4", null, null, "E4", "D4", null, null, null,
        "C4", null, "E4", null, "G4", null, "F4", "E4",
        "D4", null, "E4", null, "B3", null, null, null
      ],
      bass: [
        "E2", null, null, null, "B2", null, null, null,
        "G2", null, null, null, "D3", null, null, null,
        "C2", null, null, null, "G2", null, null, null,
        "B2", null, null, null, "E2", null, null, null
      ]
    }
  };

  // Volume bilanciato per risultare chiaro anche sugli speaker piccoli degli smartphone
  const BUS_GAIN = 1.75;
  let musicBus = null;
  let activeTrackId = null;
  let stepIdx = 0;
  let nextNoteTime = 0;

  function ensureMusicBus() {
    if (typeof audioCtx === "undefined" || !audioCtx || audioCtx.state === "closed") return null;
    if (!musicBus || musicBus.ctx !== audioCtx) {
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 3400;

      const gain = audioCtx.createGain();
      gain.gain.value = 0.0001;

      filter.connect(gain);
      gain.connect(audioCtx.destination);
      musicBus = { ctx: audioCtx, input: filter, gain, fadeUntil: 0 };
      activeTrackId = null;
    }
    return musicBus;
  }

  function fadeBusTo(targetGain, durSec) {
    const bus = ensureMusicBus();
    if (!bus || typeof audioCtx === "undefined" || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const gParam = bus.gain.gain;
      const cur = Math.max(0.0001, gParam.value);
      gParam.cancelScheduledValues(now);
      gParam.setValueAtTime(cur, now);
      gParam.linearRampToValueAtTime(Math.max(0.0001, targetGain), now + durSec);
      bus.fadeUntil = now + durSec + 0.05;
    } catch (e) {}
  }

  function isVisible(id) {
    const el = document.getElementById(id);
    return Boolean(el && el.style.display !== "none" && !el.classList.contains("hidden"));
  }

  function resolveTrackId() {
    if (window.AUDIO_MUTED || window.MUSIC_MUTED || document.hidden) return null;

    if (isVisible("reggaeCanvas")) return null;
    if (isVisible("pokerCanvas")) return "poker";
    if (isVisible("biscaCanvas")) return "bisca";
    if (isVisible("bankrollCanvas")) return "bankroll";
    if (isVisible("corsaCanvas")) return document.getElementById("corsaCanvas").dataset.quiet === "1" ? null : "corsa";
    const bossEl = document.getElementById("bossFinalBattle");
    if (bossEl) {
      if (bossEl.dataset.state === "credits") return "party";
      if (bossEl.dataset.state === "gameover") return null;
      return "boss";
    }

    if (
      document.getElementById("villaRaveOverlay") ||
      document.getElementById("pokemonEasterEgg") ||
      document.getElementById("pippoBsodOverlay") ||
      document.getElementById("treasureChestOverlay") ||
      document.getElementById("partySleepCutscene")
    ) {
      return null;
    }

    if (
      document.getElementById("albiTvMinigame") ||
      document.getElementById("croseMinigame") ||
      document.getElementById("faceAtelierMinigame") ||
      document.getElementById("criRunMinigame") ||
      document.getElementById("criPaleMinigame") ||
      isVisible("basketCanvas") ||
      isVisible("saloonCanvas")
    ) {
      return "minigame";
    }

    if (isVisible("introCanvas")) return "intro";

const uiOverlayOpen = Boolean(
  document.getElementById("leaderboardOverlay") ||
  document.getElementById("nickDedicationOverlay") ||
  document.getElementById("donTrapOverlay") ||
  document.getElementById("croseTerminal")
);
if ((typeof gameStarted === "undefined" || !gameStarted) && !uiOverlayOpen) return null;
    if (typeof state === "undefined" || !state) return null;

    const mapId = state.mapId;
    if (state.flags && state.flags.vision_mode === "chill") return "chill";
    if (state.flags && state.flags.boss_defeated && (mapId === "bar_valla" || state.flags.vision_mode === "drunk")) {
      return "party";
    }
    if (mapId === "vedelago" || mapId === "casa_face") return "vedelago";
    if (mapId === "riese" || mapId === "casetta_riese" || mapId === "casa_cri") return "riese";
    if (typeof INTERIOR_MAPS !== "undefined" && INTERIOR_MAPS.has(mapId)) return "interior";

    if (
      mapId === "valla" &&
      Array.isArray(state.party) &&
      state.party.length >= 6 &&
      !(state.flags && state.flags.boss_defeated)
    ) {
      return "storm";
    }

    return "valla";
  }

  function scheduleTone(freq, startTime, dur, wave, vol) {
    const bus = ensureMusicBus();
    if (!bus || !freq) return;
    try {
      const tStart = Math.max(audioCtx.currentTime + 0.005, startTime);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, tStart);

      gain.gain.setValueAtTime(0.0001, tStart);
      gain.gain.linearRampToValueAtTime(vol, tStart + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, tStart + dur);

      osc.connect(gain);
      gain.connect(bus.input);
      osc.start(tStart);
      osc.stop(tStart + dur + 0.02);
    } catch (e) {}
  }

  function tickScheduler() {
    const wanted = resolveTrackId();

    if (!wanted) {
      if (activeTrackId !== null) {
        activeTrackId = null;
        fadeBusTo(0.0001, 0.14);
      }
      return;
    }

    if (typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") {
      return;
    }

    const bus = ensureMusicBus();
    if (!bus) return;

    const now = audioCtx.currentTime;
    if (wanted !== activeTrackId) {
      const switchingTrack = activeTrackId !== null;
      activeTrackId = wanted;
      stepIdx = 0;

      const gParam = bus.gain.gain;
      const cur = Math.max(0.0001, gParam.value);
      gParam.cancelScheduledValues(now);
      gParam.setValueAtTime(cur, now);

      if (switchingTrack) {
        gParam.linearRampToValueAtTime(0.0001, now + 0.10);
        gParam.linearRampToValueAtTime(BUS_GAIN, now + 0.28);
        bus.fadeUntil = now + 0.32;
        nextNoteTime = now + 0.12;
      } else {
        gParam.linearRampToValueAtTime(BUS_GAIN, now + 0.20);
        bus.fadeUntil = now + 0.24;
        nextNoteTime = now + 0.04;
      }
    } else if (now > bus.fadeUntil && bus.gain.gain.value < BUS_GAIN * 0.8) {
      // Paracadute Safari: evita che il bus resti muto dopo un suspend/resume
      try {
        bus.gain.gain.cancelScheduledValues(now);
        bus.gain.gain.setValueAtTime(BUS_GAIN, now);
      } catch (e) {}
    }

    // Evita burst di note sovrapposte se Android/Safari frena setInterval
    if (nextNoteTime < now - 0.06) {
      nextNoteTime = now + 0.02;
    }

    const track = TRACKS[activeTrackId];
    if (!track) return;

    const stepSec = 60 / track.bpm / 2;
    const duck = (typeof menuOpen !== "undefined" && menuOpen) ||
                 (typeof dialogue !== "undefined" && dialogue.active)
                 ? 0.55 : 1.0;

    let scheduled = 0;
    while (nextNoteTime < now + 0.14 && scheduled < 4) {
      const leadNote = track.lead[stepIdx % track.lead.length];
      const bassNote = track.bass[stepIdx % track.bass.length];

      if (leadNote && N[leadNote]) {
        scheduleTone(N[leadNote], nextNoteTime, stepSec * 0.88, track.leadWave, track.leadVol * duck);
      }
      if (bassNote && N[bassNote]) {
        scheduleTone(N[bassNote], nextNoteTime, stepSec * 0.92, track.bassWave, track.bassVol * duck);
      }

      nextNoteTime += stepSec;
      stepIdx = (stepIdx + 1) % track.lead.length;
      scheduled++;
    }
  }

  const MODE_META = {
    all:  { icon: "🔊", label: "Audio: Musica + Effetti", aria: "Audio completo (tocca per solo effetti)", tone: "green" },
    sfx:  { icon: "🔔", label: "Audio: Solo Effetti",     aria: "Solo effetti sonori (tocca per muto)",   tone: "cyan"  },
    mute: { icon: "🔇", label: "Audio: Disattivato",      aria: "Audio muto (tocca per riattivare)",      tone: "gold"  }
  };

  function updateMuteButton() {
    const btn = document.getElementById("btn-mute");
    if (!btn) return;
    const meta = MODE_META[audioMode] || MODE_META.all;
    btn.textContent = meta.icon;
    btn.title = meta.label;
    btn.classList.toggle("sfx-only", audioMode === "sfx");
    btn.classList.toggle("muted", audioMode === "mute");
    btn.setAttribute("aria-label", meta.aria);
  }

  function setAudioMode(mode, notify = false) {
    audioMode = VALID_MODES.includes(mode) ? mode : "all";
    window.AUDIO_MUTED = audioMode === "mute";
    window.MUSIC_MUTED = audioMode !== "all";

    try {
      localStorage.setItem(MODE_KEY, audioMode);
      localStorage.setItem(MUTE_KEY, window.AUDIO_MUTED ? "1" : "0");
    } catch (e) {}
    updateMuteButton();

    if (window.MUSIC_MUTED && activeTrackId !== null) {
      activeTrackId = null;
      fadeBusTo(0.0001, 0.14);
    }

    if (typeof initAudio === "function") {
      initAudio(true);
    }

    if (notify && window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      const meta = MODE_META[audioMode];
      UI_PLUS.toast(meta.label, { icon: meta.icon, tone: meta.tone, duration: 1500 });
    }
  }

  function cycleAudioMode() {
    const nextIdx = (VALID_MODES.indexOf(audioMode) + 1) % VALID_MODES.length;
    setAudioMode(VALID_MODES[nextIdx], true);
    if (audioMode !== "mute" && typeof playBeep === "function") {
      setTimeout(() => playBeep(audioMode === "all" ? 660 : 520, 0.055, "triangle", 0.04), 60);
    }
  }

  function setMuted(muted) {
    setAudioMode(muted ? "mute" : "all", false);
  }

  const muteBtn = document.getElementById("btn-mute");
  if (muteBtn) {
    muteBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      cycleAudioMode();
    });
  }
  updateMuteButton();

  document.addEventListener("visibilitychange", () => {
    if (typeof audioCtx === "undefined" || !audioCtx) return;
    if (document.hidden) {
      activeTrackId = null;
      if (audioCtx.state === "running") audioCtx.suspend().catch(() => {});
    } else if (!window.AUDIO_MUTED) {
      // Prova il resume diretto (senza toccare il lock globale di initAudio)
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    }
  });

  setInterval(tickScheduler, 50);

  window.MUSIC = {
    setMode: (m) => setAudioMode(m, false),
    getMode: () => audioMode,
    cycleMode: cycleAudioMode,
    setMuted,
    isMuted: () => Boolean(window.AUDIO_MUTED),
    getTrack: () => activeTrackId
  };
})();
