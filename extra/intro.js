// ==========================================
// THE GAME - Schermata Titolo & Introduzione Animata
// ==========================================
(function () {
  const bezel = document.querySelector(".screen-bezel");
  const startOverlay = document.getElementById("start-overlay");
  const oldStartBtn = document.getElementById("btn-start");
  if (!bezel || !startOverlay || !oldStartBtn) return;

  // Rimuove il vecchio click diretto di game.js clonando il bottone
  const startBtn = oldStartBtn.cloneNode(true);
  oldStartBtn.replaceWith(startBtn);

  // Nasconde i testi statici di index.html: disegniamo tutto sul canvas animato
  const titleEl = startOverlay.querySelector("h1");
  const subEl = startOverlay.querySelector(".subtitle");
  if (titleEl) titleEl.style.display = "none";
  if (subEl) subEl.style.display = "none";

  startOverlay.style.background = "transparent";
  startOverlay.style.justifyContent = "flex-end";
  startOverlay.style.paddingBottom = "14px";
  startOverlay.style.zIndex = "15";

  // Bottone secondario per rivedere l'intro se l'ha già vista
  const replayBtn = document.createElement("button");
  replayBtn.textContent = "RIVEDI INTRO";
  replayBtn.className = "pixel-btn";
  replayBtn.style.background = "#3a86ff";
  replayBtn.style.color = "#ffffff";
  replayBtn.style.fontSize = "10px";
  replayBtn.style.padding = "5px 12px";
  replayBtn.style.display = "none";

  // Accanto alla Storia: modalità Online (extra/online.js)
  const onlineBtn = document.createElement("button");
  onlineBtn.id = "btn-online";
  onlineBtn.textContent = "ONLINE";
  onlineBtn.className = "pixel-btn cyan";
  const modeRow = document.createElement("div");
  modeRow.className = "menu-actions";
  startBtn.replaceWith(modeRow);
  modeRow.append(startBtn, onlineBtn, replayBtn);

  // Canvas dedicato all'intro sopra #gameCanvas
  const introCanvas = document.createElement("canvas");
  introCanvas.id = "introCanvas";
  introCanvas.width = 480;
  introCanvas.height = 288;
  Object.assign(introCanvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    display: "block",
    zIndex: "12",
    imageRendering: "pixelated"
  });
  bezel.insertBefore(introCanvas, startOverlay);

  const ictx = introCanvas.getContext("2d");
  const W = 480;
  const H = 288;

  // Stato interno dell'intro
  let mode = "title"; // "title" | "online" | "cutscene" | "fadeout" | "done"
  let time = 0;
  let lastTs = 0;
  let fadeAlpha = 0;
  let shakeTime = 0;
  let flashAlpha = 0;

  // Stelle per lo sfondo notturno
  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 73 + 19) % W,
    y: (i * 41 + 11) % 175,
    size: i % 5 === 0 ? 2 : 1,
    speed: 1.5 + (i % 4)
  }));

  // I 7 protagonisti
  const CAST = [
    { id: "nick",  name: "Nick",  shirt: "#3a86ff", hair: "#3d2b1f", style: "cap",    homeX: 224, homeY: 164 },
    { id: "pippo", name: "Pippo", shirt: "#ff9f1c", hair: "#2b2d42", style: "parted", homeX: 184, homeY: 170 },
    { id: "crose", name: "Crose", shirt: "#e63946", hair: "#3d2b1f", style: "spiky",  homeX: 264, homeY: 170 },
    { id: "ema",   name: "Ema",   shirt: "#06d6a0", hair: "#1a1a1d", style: "curly",  homeX: 144, homeY: 176 },
    { id: "albi",  name: "Albi",  shirt: "#9b5de5", hair: "#5c4033", style: "cap",    homeX: 304, homeY: 176 },
    { id: "face",  name: "Face",  shirt: "#f15bb5", hair: "#222222", style: "spiky",  homeX: 104, homeY: 182 },
    { id: "cri",   name: "Cri",   shirt: "#00bbf9", hair: "#4a3728", style: "parted", homeX: 344, homeY: 182 }
  ];

  // Le 5 scene della storia (puoi modificare tutti i testi qui!)
  const SCENES = [
    {
      speaker: "NARRATORE",
      lines: [
        "Vallà. Una sera come tante, tranquilla sotto le stelle...",
        "O almeno così sembrava fino a pochi minuti fa."
      ],
      onEnter: () => playJingle([330, 392, 494], 0.14, "triangle")
    },
    {
      speaker: "LA COMPAGNIA",
      lines: [
        "Sette amici inseparabili: il the.",
      ],
      onEnter: () => playJingle([440, 523, 659, 784], 0.09, "square")
    },
    {
      speaker: "???",
      lines: [
        "All'improvviso, un'ombra misteriosa cala sulla compagnia.",
        "Un lampo squarcia il cielo... e il legame della compagnia viene spezzato!"
      ],
      onEnter: () => {
        flashAlpha = 1;
        shakeTime = 0.55;
        playJingle([220, 185, 147, 110], 0.14, "sawtooth");
      }
    },
    {
      speaker: "NARRATORE",
      lines: [
        "I tuoi sei amici vengono sbalzati via!",
        "E tu rimani solo!"
      ],
      onEnter: () => {
        flashAlpha = 0.5;
        shakeTime = 0.35;
        playJingle([392, 311, 261], 0.12, "triangle");
      }
    },
    {
      speaker: "THE GAME",
      lines: [
        "Tocca a te, Nick. Ritrova tutti i tuoi amici, supera le loro sfide e riunisci la banda!",
        "Diamo il via all'avventura!!!"
      ],
      onEnter: () => playJingle([523, 659, 784, 1046], 0.11, "square")
    }
  ];

  let sceneIdx = 0;
  let lineIdx = 0;
  let charIdx = 0;
  let charTimer = 0;
  let sceneTime = 0;

  function playJingle(notes, step = 0.1, type = "square") {
    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (mode === "cutscene" || mode === "title") {
          playBeep(freq, step + 0.04, type, 0.04);
        }
      }, i * (step * 1000));
    });
  }

  function updateStartButtons() {
    const seen = Boolean(state.flags && state.flags.intro_seen);
    startBtn.textContent = seen ? "CONTINUA STORIA" : "STORIA";
    replayBtn.style.display = seen ? "inline-block" : "none";
  }

  function startCutscene() {
    startOverlay.classList.add("hidden");
    mode = "cutscene";
    sceneIdx = 0;
    lineIdx = 0;
    charIdx = 0;
    charTimer = 0;
    sceneTime = 0;
    flashAlpha = 0;
    shakeTime = 0;
    if (SCENES[0].onEnter) SCENES[0].onEnter();
  }

  function finishIntro(showWakeUpMsg) {
    if (mode === "fadeout" || mode === "done") return;
    const wasAlreadySeen = Boolean(state.flags && state.flags.intro_seen);
    mode = "fadeout";
    fadeAlpha = 0;
    if (!state.flags) state.flags = {};
    state.flags.intro_seen = true;
    saveGame();

    setTimeout(() => {
      mode = "done";
      introCanvas.style.display = "none";
      startOverlay.classList.add("hidden");
      gameStarted = true;
if (showWakeUpMsg && !wasAlreadySeen && typeof g !== "undefined") {        g.say("NICK", [
          "Ma che razza di sogno... no, aspetta: qui non c'è davvero nessuno in giro!",
          "Meglio andare subito a cercare gli altri, chissà dove possono essere"
        ]);
      }
    }, 450);
  }

  function advanceIntro() {
    if (mode !== "cutscene") return;
    const currentText = SCENES[sceneIdx].lines[lineIdx];

    if (charIdx < currentText.length) {
      charIdx = currentText.length;
      return;
    }

    lineIdx++;
    if (lineIdx < SCENES[sceneIdx].lines.length) {
      charIdx = 0;
      charTimer = 0;
      playBeep(520, 0.04);
      return;
    }

    sceneIdx++;
    if (sceneIdx >= SCENES.length) {
      playBeep(660, 0.12);
      finishIntro(true);
    } else {
      lineIdx = 0;
      charIdx = 0;
      charTimer = 0;
      sceneTime = 0;
      if (SCENES[sceneIdx].onEnter) SCENES[sceneIdx].onEnter();
    }
  }

  // Click sui bottoni della schermata titolo
  startBtn.addEventListener("click", () => {
    initAudio();
    playBeep(660, 0.08);
    setTimeout(() => playBeep(880, 0.12), 80);

    if (state.flags && state.flags.intro_seen) {
      startOverlay.classList.add("hidden");
      finishIntro(false);
    } else {
      startCutscene();
    }
  });

  replayBtn.addEventListener("click", () => {
    initAudio();
    playBeep(660, 0.08);
    startCutscene();
  });

  onlineBtn.addEventListener("click", () => {
    if (!window.ONLINE || mode !== "title") return;
    initAudio();
    playBeep(660, 0.08);
    mode = "online";
    startOverlay.classList.add("hidden");
    ONLINE.openPanel("character", {
      onCancel: () => {
        mode = "title";
        startOverlay.classList.remove("hidden");
      },
      onStart: () => {
        mode = "done";
        introCanvas.style.display = "none";
      }
    });
  });

  // Controlli da tastiera (Schermata titolo + filmato introduttivo)
  window.addEventListener("keydown", (e) => {
    if (mode === "title") {
      if (["ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
        (e.code === "ArrowRight" ? onlineBtn : startBtn).focus();
      } else if (["Space", "Enter", "KeyZ"].includes(e.code) && !e.repeat) {
        if (document.activeElement === replayBtn) return;
        e.preventDefault();
        (document.activeElement === onlineBtn ? onlineBtn : startBtn).click();
      }
      return;
    }

    if (mode !== "cutscene") return;
    if (["Space", "Enter", "KeyZ"].includes(e.code)) {
      e.preventDefault();
      if (e.repeat) return;
      initAudio();
      advanceIntro();
    } else if (["KeyB", "KeyX", "ShiftLeft", "ShiftRight"].includes(e.code)) {
      e.preventDefault();
      finishIntro(true);
    }
  });

  introCanvas.addEventListener("pointerdown", (e) => {
    if (mode !== "cutscene") return;
    e.preventDefault();
    initAudio();
    advanceIntro();
  });

  const btnA = document.querySelector('[data-action="a"]');
  const btnB = document.querySelector('[data-action="b"]');
  if (btnA) {
    btnA.addEventListener("pointerdown", () => {
      if (mode === "cutscene") {
        initAudio();
        advanceIntro();
      }
    });
  }
  if (btnB) {
    btnB.addEventListener("pointerdown", () => {
      if (mode === "cutscene") {
        initAudio();
        finishIntro(true);
      }
    });
  }

  // ==========================================
  // DISEGNO PERSONAGGI & SFONDI INTRO
  // ==========================================
  function drawMiniChar(px, py, charData, bob = 0, scale = 1, alpha = 1, showName = false) {
    ictx.save();
    ictx.globalAlpha = alpha;
    ictx.translate(Math.round(px), Math.round(py - bob));
    ictx.scale(scale, scale);

    if (typeof drawCharacter === "function") {
      drawCharacter(
        0, 0, "down",
        charData.shirt, charData.hair,
        false, 0, charData.style,
        charData.id, 0, ictx
      );
    }

    if (showName && charData.name) {
      const ly = Math.round(30 + bob);
      ictx.font = "bold 9px monospace";
      ictx.textAlign = "center";
      const tw = Math.ceil(ictx.measureText(charData.name).width);
      const pw = tw + 6;
      const lx = Math.round(16 - pw / 2);

      ictx.fillStyle = "rgba(15, 16, 30, 0.84)";
      ictx.fillRect(lx, ly, pw, 11);
      ictx.strokeStyle = "rgba(255, 209, 102, 0.55)";
      ictx.lineWidth = 1;
      ictx.strokeRect(lx + 0.5, ly + 0.5, pw - 1, 10);
      ictx.fillStyle = "#fdfcf8";
      ictx.fillText(charData.name, 16, ly + 8);
    }

    ictx.restore();
  }

  function drawSkyAndTown(stormy = false, dawn = false) {
    const grad = ictx.createLinearGradient(0, 0, 0, H);
    if (stormy) {
      grad.addColorStop(0, "#190814");
      grad.addColorStop(0.65, "#4a0e22");
      grad.addColorStop(1, "#1e0c18");
    } else if (dawn) {
      grad.addColorStop(0, "#1d2d50");
      grad.addColorStop(0.55, "#4a4063");
      grad.addColorStop(1, "#d97757");
    } else {
      grad.addColorStop(0, "#0b1026");
      grad.addColorStop(0.65, "#19264d");
      grad.addColorStop(1, "#2a3b69");
    }
    ictx.fillStyle = grad;
    ictx.fillRect(0, 0, W, H);

    // Stelle scintillanti
    if (!stormy) {
      stars.forEach((st) => {
        const blink = Math.sin(time * st.speed + st.x) * 0.45 + 0.55;
        ictx.fillStyle = `rgba(255, 250, 224, ${blink})`;
        ictx.fillRect(st.x, st.y, st.size, st.size);
      });
    }

    // Luna
    if (!stormy && !dawn) {
      ictx.fillStyle = "#fefae0";
      ictx.beginPath();
      ictx.arc(412, 52, 18, 0, Math.PI * 2);
      ictx.fill();
      ictx.fillStyle = "#121a38";
      ictx.beginPath();
      ictx.arc(420, 48, 16, 0, Math.PI * 2);
      ictx.fill();
    }

    // Sagoma paese di Vallà sullo sfondo (case, chiesa, alberi)
    const silCol = stormy ? "#12060e" : "#12182b";
    ictx.fillStyle = silCol;
    ictx.fillRect(0, 178, W, 110);

    // Alberi & casette
    const buildings = [
      { x: 18, w: 46, h: 34 },
      { x: 84, w: 54, h: 42 },
      { x: 210, w: 52, h: 66, church: true },
      { x: 318, w: 56, h: 38 },
      { x: 400, w: 50, h: 44 }
    ];
    buildings.forEach((b) => {
      ictx.fillStyle = silCol;
      ictx.fillRect(b.x, 178 - b.h, b.w, b.h);
      // Tetto a punta
      ictx.beginPath();
      ictx.moveTo(b.x - 4, 178 - b.h);
      ictx.lineTo(b.x + b.w / 2, 178 - b.h - (b.church ? 24 : 14));
      ictx.lineTo(b.x + b.w + 4, 178 - b.h);
      ictx.fill();

      if (b.church) {
        ictx.fillStyle = "#ffd166";
        ictx.fillRect(b.x + b.w / 2 - 1, 178 - b.h - 34, 2, 10);
        ictx.fillRect(b.x + b.w / 2 - 4, 178 - b.h - 31, 8, 2);
      } else if (!stormy) {
        // Finestre illuminate calde
        ictx.fillStyle = "#ffd166";
        ictx.fillRect(b.x + 10, 178 - b.h + 10, 8, 8);
        ictx.fillRect(b.x + b.w - 18, 178 - b.h + 10, 8, 8);
      }
    });

    // Prato notturno in primo piano
    ictx.fillStyle = stormy ? "#1d0f1a" : "#1d3b2b";
    ictx.fillRect(0, 184, W, 104);
    ictx.fillStyle = stormy ? "#2b1626" : "#284f39";
    ictx.fillRect(0, 184, W, 4);
  }

  function drawLogo(yCenter, scale = 1) {
    ictx.save();
    ictx.translate(W / 2, yCenter);
    ictx.scale(scale, scale);

    // Cornice badge dietro al titolo
    ictx.fillStyle = "rgba(15, 16, 32, 0.78)";
    ictx.fillRect(-146, -34, 292, 62);
    ictx.strokeStyle = "#ffd166";
    ictx.lineWidth = 3;
    ictx.strokeRect(-146, -34, 292, 62);
    ictx.strokeStyle = "#ef476f";
    ictx.lineWidth = 1.5;
    ictx.strokeRect(-141, -29, 282, 52);

    // Scritta THE GAME con ombra pixelata
    ictx.textAlign = "center";
    ictx.font = "bold 40px monospace";
    ictx.fillStyle = "#11111e";
    ictx.fillText("THE GAME", 3, 9);
    ictx.fillStyle = "#ef476f";
    ictx.fillText("THE GAME", 1, 7);
    ictx.fillStyle = "#ffd166";
    ictx.fillText("THE GAME", 0, 5);

    // Riflesso bianco periodico
    const shine = Math.sin(time * 2.2);
    if (shine > 0.75) {
      ictx.fillStyle = "rgba(255,255,255,0.45)";
      ictx.fillRect(-130 + ((shine - 0.75) * 1000), -26, 18, 46);
    }

    // Sottotitolo
    ictx.font = "bold 10px monospace";
    ictx.fillStyle = "#06d6a0";
    ictx.fillText("★ VALLÀ • VEDELAGO • RIESE ★", 0, 22);

    ictx.restore();
  }

  function drawShadowBoss(x, y, pulse) {
    ictx.save();
    ictx.translate(x, y);

    // Alone oscuro
    ictx.fillStyle = `rgba(217, 4, 41, ${0.2 + pulse * 0.15})`;
    ictx.beginPath();
    ictx.arc(0, 0, 38 + pulse * 6, 0, Math.PI * 2);
    ictx.fill();

    // Sagoma oscura minacciosa
    ictx.fillStyle = "#0b070c";
    ictx.beginPath();
    ictx.arc(0, -6, 22, Math.PI, 0);
    ictx.lineTo(28, 28);
    ictx.lineTo(14, 18);
    ictx.lineTo(0, 30);
    ictx.lineTo(-14, 18);
    ictx.lineTo(-28, 28);
    ictx.closePath();
    ictx.fill();

    // Occhi rossi luminosi
    ictx.fillStyle = "#ff002b";
    ictx.fillRect(-11, -10, 7, 4);
    ictx.fillRect(4, -10, 7, 4);
    ictx.fillStyle = "#ffea00";
    ictx.fillRect(-9, -9, 3, 2);
    ictx.fillRect(6, -9, 3, 2);

    ictx.restore();
  }

  function wrapIntroText(text, maxW) {
    const words = text.split(" ");
    const out = [];
    let cur = "";
    words.forEach((w) => {
      const test = cur ? cur + " " + w : w;
      if (ictx.measureText(test).width > maxW && cur) {
        out.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    });
    if (cur) out.push(cur);
    return out;
  }

  function drawIntroDialogue() {
    const sc = SCENES[sceneIdx];
    const boxX = 12;
    const boxY = H - 82;
    const boxW = W - 24;
    const boxH = 72;

    ictx.fillStyle = "rgba(0,0,0,0.45)";
    ictx.fillRect(boxX + 3, boxY + 3, boxW, boxH);

    ictx.fillStyle = "#fdfcf8";
    ictx.fillRect(boxX, boxY, boxW, boxH);
    ictx.strokeStyle = "#1d1e2c";
    ictx.lineWidth = 3;
    ictx.strokeRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);

    // Targhetta speaker
    ictx.fillStyle = "#ffd166";
    ictx.fillRect(boxX + 10, boxY - 13, 140, 17);
    ictx.strokeStyle = "#1d1e2c";
    ictx.lineWidth = 2;
    ictx.strokeRect(boxX + 10, boxY - 13, 140, 17);
    ictx.fillStyle = "#1d1e2c";
    ictx.font = "bold 11px monospace";
    ictx.textAlign = "left";
    ictx.fillText(sc.speaker, boxX + 16, boxY - 1);

    // Testo macchina da scrivere
    const full = sc.lines[lineIdx];
    const visible = full.slice(0, charIdx);
    ictx.font = "bold 12px monospace";
    ictx.fillStyle = "#111";
    const wrapped = wrapIntroText(visible, boxW - 28);
    wrapped.slice(0, 3).forEach((ln, i) => {
      ictx.fillText(ln, boxX + 14, boxY + 22 + i * 17);
    });

    if (charIdx >= full.length && Math.floor(time * 3) % 2 === 0) {
      ictx.fillStyle = "#ef476f";
      ictx.fillText("▼", boxX + boxW - 22, boxY + boxH - 11);
    }

    // Indicatore discreto in alto a destra
    ictx.fillStyle = "rgba(15, 16, 30, 0.65)";
    ictx.fillRect(W - 142, 8, 134, 20);
    ictx.fillStyle = "#e2e8f0";
    ictx.font = "bold 10px monospace";
    ictx.fillText("A: AVANTI • B: SALTA", W - 136, 21);
  }

  // ==========================================
  // RENDER & UPDATE DELL'INTRO
  // ==========================================
  function tick(ts) {
    if (mode === "done") return;
    const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
    lastTs = ts;
    time += dt;

    if (mode === "title" || mode === "online") {
      drawSkyAndTown(false, false);
      const logoBob = Math.sin(time * 2.2) * 3;
      drawLogo(68 + logoBob, 1);

      // I 7 amici schierati al centro che saltellano leggermente
      CAST.forEach((c, idx) => {
        const hop = Math.max(0, Math.sin(time * 4 - idx * 0.5)) * 3;
        drawMiniChar(c.homeX, c.homeY - 24, c, hop, 1, 1, true);
      });
    } else if (mode === "cutscene") {
      sceneTime += dt;
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);

      const full = SCENES[sceneIdx].lines[lineIdx];
      if (charIdx < full.length) {
        charTimer += dt;
        while (charTimer >= 0.024 && charIdx < full.length) {
          charTimer -= 0.024;
          charIdx++;
        }
      }

      ictx.save();
      if (shakeTime > 0) {
        ictx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
      }

      if (sceneIdx === 0) {
        // Scena 1: Vallà tranquilla di notte
        drawSkyAndTown(false, false);
        drawMiniChar(224, 152, CAST[0], Math.sin(time * 3) * 1.5, 1, 1);
      } else if (sceneIdx === 1) {
        // Scena 2: Arrivano uno a uno tutti e 7 gli amici
        drawSkyAndTown(false, false);
        CAST.forEach((c, idx) => {
          const appearAt = idx * 0.22;
          if (sceneTime >= appearAt) {
            const age = sceneTime - appearAt;
            const drop = age < 0.25 ? (1 - age / 0.25) * 20 : 0;
            const hop = Math.max(0, Math.sin(time * 5 - idx)) * 2.5;
            drawMiniChar(c.homeX, c.homeY - 32 - drop, c, hop, 1, Math.min(1, age * 4), true);
          }
        });
      } else if (sceneIdx === 2) {
        // Scena 3: Cielo tempestoso + Ombra misteriosa
        drawSkyAndTown(true, false);
        const bossY = Math.min(82, 20 + sceneTime * 120);
        drawShadowBoss(W / 2, bossY, Math.sin(time * 6) * 0.5 + 0.5);
        CAST.forEach((c, idx) => {
          const tremble = Math.sin(time * 28 + idx) * 1.5;
          drawMiniChar(c.homeX + tremble, c.homeY - 12, c, 0, 1, 1);
        });
      } else if (sceneIdx === 3) {
        // Scena 4: Onda d'urto e dispersione dei 6 amici (sabbia a destra, fiamme a sinistra)
        drawSkyAndTown(true, false);
        const progress = Math.min(1, sceneTime / 1.3);

        // Onda d'urto circolare
        if (sceneTime < 1.2) {
          ictx.strokeStyle = `rgba(255, 77, 109, ${1 - sceneTime / 1.2})`;
          ictx.lineWidth = 4;
          ictx.beginPath();
          ictx.arc(W / 2, 160, 20 + sceneTime * 220, 0, Math.PI * 2);
          ictx.stroke();
        }

        // Particelle tema Far West (destra) e Inferno (sinistra)
        for (let p = 0; p < 8; p++) {
          ictx.fillStyle = "#ff5400";
          ictx.fillRect(28 + ((p * 23) % 70), 70 + ((p * 37 + time * 40) % 90), 5, 5);
          ictx.fillStyle = "#e0b675";
          ictx.fillRect(380 + ((p * 19) % 75), 75 + ((p * 29 + time * 30) % 85), 5, 5);
        }

        // Nick resta al centro con [!]
        drawMiniChar(224, 152, CAST[0], 0, 1, 1);
        if (sceneTime > 0.4) {
          ictx.fillStyle = "#ffd166";
          ictx.fillRect(235, 128, 10, 18);
          ictx.fillStyle = "#ef476f";
          ictx.font = "bold 14px monospace";
          ictx.textAlign = "center";
          ictx.fillText("!", 240, 142);
        }

        // I 6 amici volano via verso i bordi
        CAST.slice(1).forEach((c, idx) => {
          const dirX = idx % 2 === 0 ? -1 : 1;
          const vx = c.id === "cri" ? -260 : c.id === "face" ? 260 : dirX * 210;
          const vy = c.id === "cri" || c.id === "face" ? -90 : -35;
          const alpha = Math.max(0, 1 - progress * 1.15);
          drawMiniChar(c.homeX + vx * progress, c.homeY - 12 + vy * progress, c, 0, 1, alpha);
        });
      } else if (sceneIdx === 4) {
        // Scena 5: Alba nuova, Nick determinato + Logo THE GAME
        drawSkyAndTown(false, true);
        const popScale = Math.min(1, 0.55 + sceneTime * 1.2);
        drawLogo(66, popScale);
        drawMiniChar(224, 150, CAST[0], Math.sin(time * 4) * 2, 1.1, 1);
      }

      if (flashAlpha > 0) {
        ictx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ictx.fillRect(0, 0, W, H);
      }
      ictx.restore();

      drawIntroDialogue();
    } else if (mode === "fadeout") {
      fadeAlpha = Math.min(1, fadeAlpha + dt * 2.4);
      ictx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha})`;
      ictx.fillRect(0, 0, W, H);
    }

    requestAnimationFrame(tick);
  }

  updateStartButtons();
  requestAnimationFrame(tick);
})();