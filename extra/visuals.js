// ==========================================
// EXTRA/VISUALS.JS - Spritesheet/Ritratti PNG + Luci, Particelle & Micro-Animazioni
// ==========================================
(function () {
  // ----------------------------------------
  // 1. CONFIGURAZIONE ASSET ESTERNI (Opzione B + C)
  // ----------------------------------------
  const ASSETS_CONFIG = {
    spritesDir: "assets_light/sprites/",
    portraitsDir: "assets_light/portraits/",
    spriteFormat: "lpc_full",
    sprites: [],
    portraits: ["nick", "pippo", "crose", "ema", "albi", "face", "cri"]
  };

  const loadedSprites = {};
  const loadedPortraits = {};

  function preloadImage(mapObj, id, src) {
    const img = new Image();
    img.src = src;
    mapObj[id] = { img, ready: false, failed: false };
    img.onload = () => { mapObj[id].ready = true; };
    img.onerror = () => { mapObj[id].failed = true; };
  }

  ASSETS_CONFIG.sprites.forEach((id) => {
    preloadImage(loadedSprites, id, `${ASSETS_CONFIG.spritesDir}${id}.png`);
  });

  ASSETS_CONFIG.portraits.forEach((id) => {
    preloadImage(loadedPortraits, id, `${ASSETS_CONFIG.portraitsDir}${id}.png`);
  });

  // ----------------------------------------
  // 2. STATO PARTICELLE, BIOMI, ESULTANZA & CUORICINI
  // ----------------------------------------
  let currentMapId = null;
  let biomeParticles = [];
  let dustPuffs = [];
  let sandPrints = [];
  let leafBits = [];
  let tumbleweeds = [];
  let dogHearts = [];
  let cheerStars = [];

  let dustTimer = 0;
  let prevCamX = null;
  let prevCamY = null;
  let lastFootX = null;
  let lastFootY = null;
  let lastPrintKey = "";

  const cheer = {
    active: false,
    elapsed: 0,
    order: [],
    burstDone: []
  };

  const OVERWORLD_MAPS = new Set(["valla", "vedelago", "riese", "piazzale_arena"]);

  const ZONE_BANNER_META = {
    valla: {
      title: "VALLÀ",
      sub: "Il paese della compagnia",
      accent: "#06d6a0"
    },
    vedelago: {
      title: "VEDELAGO",
      sub: "Deserto del Far West",
      accent: "#f4a261"
    },
    riese: {
      title: "RIESE",
      sub: "Terre dell'Inferno",
      accent: "#ef476f"
    },
    piazzale_arena: {
      title: "ARENA",
      sub: "Il Colosseo di Vallà",
      accent: "#ffd166"
    }
  };

  const zoneBanner = {
    timer: 0,
    duration: 2.6,
    title: "",
    sub: "",
    accent: "#ffd166"
  };

  function triggerZoneBanner(mapId) {
    const meta = ZONE_BANNER_META[mapId];
    if (!meta) return;

    const stormOn =
      mapId === "valla" &&
      typeof state !== "undefined" &&
      Array.isArray(state.party) &&
      state.party.length >= 6 &&
      !(state.flags && state.flags.boss_defeated);

    zoneBanner.title = meta.title;
    zoneBanner.sub = stormOn ? "Tempesta sul Campo Sportivo..." : meta.sub;
    zoneBanner.accent = stormOn ? "#c77dff" : meta.accent;
    zoneBanner.timer = zoneBanner.duration;
  }

  function makeBiomeParticle(mapId, randomY = true) {
    if (mapId === "riese") {
      return {
        x: Math.random() * VIEW_W,
        y: randomY ? Math.random() * VIEW_H : VIEW_H + Math.random() * 20,
        vx: (Math.random() - 0.5) * 14,
        vy: -(16 + Math.random() * 26),
        size: Math.random() < 0.35 ? 3 : 2,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() < 0.5 ? "#ffba08" : "#ff5400"
      };
    }
    if (mapId === "vedelago") {
      return {
        x: randomY ? Math.random() * VIEW_W : -10 - Math.random() * 30,
        y: Math.random() * VIEW_H,
        vx: 38 + Math.random() * 36,
        vy: 4 + Math.random() * 10,
        size: Math.random() < 0.4 ? 5 : 3,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() < 0.5 ? "rgba(255, 225, 175, 0.5)" : "rgba(218, 165, 95, 0.45)"
      };
    }
    // Vallà: foglioline e petali leggeri
    const colors = ["#ffffff", "#ffd166", "#a7e887", "#fff3b0"];
    return {
      x: Math.random() * VIEW_W,
      y: randomY ? Math.random() * VIEW_H : -10 - Math.random() * 20,
      vx: 8 + Math.random() * 12,
      vy: 10 + Math.random() * 12,
      size: Math.random() < 0.5 ? 2 : 3,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  }

  function makeTumbleweed(randomX = true) {
    return {
      x: randomX ? Math.random() * VIEW_W : -22 - Math.random() * 140,
      y: 36 + Math.random() * (VIEW_H - 72),
      vx: 26 + Math.random() * 18,
      vy: (Math.random() - 0.5) * 4,
      r: 5.5 + Math.random() * 2.5,
      rot: Math.random() * Math.PI * 2,
      hopPhase: Math.random() * Math.PI * 2
    };
  }

  function resetBiomeParticles(mapId) {
    biomeParticles = [];
    dustPuffs = [];
    sandPrints = [];
    leafBits = [];
    tumbleweeds = [];
    dogHearts = [];
    cheerStars = [];
    prevCamX = null;
    prevCamY = null;
    lastFootX = typeof state !== "undefined" ? state.x : null;
    lastFootY = typeof state !== "undefined" ? state.y : null;
    lastPrintKey = "";

    if (INTERIOR_MAPS.has(mapId)) return;

    const count = mapId === "riese" ? 28 : mapId === "vedelago" ? 24 : 18;
    for (let i = 0; i < count; i++) {
      biomeParticles.push(makeBiomeParticle(mapId, true));
    }

    if (mapId === "vedelago") {
      tumbleweeds.push(makeTumbleweed(true), makeTumbleweed(false));
    }
  }

  function spawnDustPuff(wx, wy) {
    dustPuffs.push({
      x: wx + 12 + (Math.random() - 0.5) * 8,
      y: wy + 25 + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 10,
      vy: -6 - Math.random() * 8,
      life: 0.34,
      maxLife: 0.34,
      r: 3 + Math.random() * 2
    });
  }

  function spawnSandPrint(col, row, dir) {
    sandPrints.push({
      x: col * TILE_SIZE + 16,
      y: row * TILE_SIZE + 25,
      dir,
      life: 2.3,
      maxLife: 2.3
    });
    if (sandPrints.length > 20) sandPrints.shift();
  }

  function spawnGrassSplash(wx, wy) {
    const colors = ["#2d7a25", "#70c94f", "#a7e887", "#3f8c32"];
    for (let i = 0; i < 6; i++) {
      leafBits.push({
        x: wx + 16 + (Math.random() - 0.5) * 12,
        y: wy + 22 + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 58,
        vy: -(32 + Math.random() * 34),
        size: Math.random() < 0.5 ? 2 : 3,
        color: colors[i % colors.length],
        life: 0.38 + Math.random() * 0.14,
        maxLife: 0.52
      });
    }
  }

  function spawnCheerStars(wx, wy) {
    const colors = ["#ffd166", "#ffffff", "#06d6a0", "#ff9f1c"];
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.88 + (i / 6) * Math.PI * 0.76 + (Math.random() - 0.5) * 0.2;
      const spd = 34 + Math.random() * 28;
      cheerStars.push({
        x: wx + 16 + (Math.random() - 0.5) * 8,
        y: wy + 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        color: colors[i % colors.length],
        life: 0.62 + Math.random() * 0.22,
        maxLife: 0.84
      });
    }
  }

  function triggerRecruitCelebration() {
    cheer.active = true;
    cheer.elapsed = 0;
    cheer.order = ["nick", ...(Array.isArray(state.party) ? state.party : [])];
    cheer.burstDone = cheer.order.map(() => false);
  }

  function getCheerLift(spriteId) {
    if (!cheer.active || !spriteId) return 0;
    const idx = cheer.order.indexOf(spriteId);
    if (idx < 0) return 0;
    const t = cheer.elapsed - idx * 0.11;
    if (t < 0 || t > 0.44) return 0;
    return Math.sin((t / 0.44) * Math.PI) * 9.5;
  }

  function triggerDogLove(wx, wy) {
    dogHearts.push(
      {
        x: wx + 16,
        y: wy + 2,
        vy: -18,
        phase: Math.random() * Math.PI * 2,
        scale: 1,
        delay: 0,
        life: 1.35,
        maxLife: 1.35
      },
      {
        x: wx + 22,
        y: wy + 6,
        vy: -15,
        phase: Math.random() * Math.PI * 2,
        scale: 0.75,
        delay: 0.26,
        life: 1.15,
        maxLife: 1.15
      }
    );
  }

  // ----------------------------------------
  // 3. DISEGNO SPRITESHEET PNG (Opzione B)
  // ----------------------------------------
  function drawCustomSprite(c, id, px, py, dir, isMoving, step, moveProgress = 0) {
    const entry = loadedSprites[id];
    if (!entry || !entry.ready || !entry.img.naturalWidth) return false;

    const img = entry.img;
    const fmt = ASSETS_CONFIG.spriteFormat;
    let sx = 0, sy = 0, sw = 64, sh = 64;
    let drawW = 42, drawH = 42;

    if (fmt === "lpc_full" || fmt === "lpc_walk") {
      sw = 64;
      sh = 64;
      const baseRow = fmt === "lpc_full" ? 8 : 0;
      const dirRow = { up: 0, left: 1, down: 2, right: 3 }[dir] ?? 2;
      const col = isMoving ? 1 + (Math.floor(step * 4 + moveProgress * 4) % 8) : 0;
      sx = col * sw;
      sy = (baseRow + dirRow) * sh;
      drawW = 46;
      drawH = 46;
    } else if (fmt === "rpgmaker") {
      sw = Math.floor(img.naturalWidth / 3);
      sh = Math.floor(img.naturalHeight / 4);
      const dirRow = { down: 0, left: 1, right: 2, up: 3 }[dir] ?? 0;
      const col = !isMoving || moveProgress > 0.78 ? 1 : (step === 0 ? 0 : 2);
      sx = col * sw;
      sy = dirRow * sh;
      drawW = 36;
      drawH = Math.round(36 * (sh / sw));
    } else {
      // grid4x4
      sw = Math.floor(img.naturalWidth / 4);
      sh = Math.floor(img.naturalHeight / 4);
      const dirRow = { down: 0, left: 1, right: 2, up: 3 }[dir] ?? 0;
      const col = isMoving ? (Math.floor(step * 2 + moveProgress * 2) % 4) : 0;
      sx = col * sw;
      sy = dirRow * sh;
      drawW = 36;
      drawH = Math.round(36 * (sh / sw));
    }

    const x = Math.round(px);
    const y = Math.round(py);
    const cheerLift = (c === ctx) ? getCheerLift(id) : 0;

    c.save();
    // Ombra morbida sotto i piedi
    c.fillStyle = "rgba(0,0,0,0.28)";
    c.beginPath();
    c.ellipse(x + 16, y + 28, 9, 4, 0, 0, Math.PI * 2);
    c.fill();

    c.imageSmoothingEnabled = false;
    const dx = Math.round(x + 16 - drawW / 2);
    const dy = Math.round(y + 30 - drawH - cheerLift);
    c.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
    c.restore();
    return true;
  }

  // ----------------------------------------
  // 4. RITRATTI DIALOGO: PNG O PRIMO PIANO 16-BIT (Opzione C)
  // ----------------------------------------
  function drawPortrait(c, portrait, x, y, size) {
    if (!portrait) return false;

    c.save();
    c.beginPath();
    c.rect(x, y, size, size);
    c.clip();

    // A) Se esiste un ritratto PNG personalizzato, usa quello
    const entry = portrait.id ? loadedPortraits[portrait.id] : null;
    if (entry && entry.ready && entry.img.naturalWidth) {
      const img = entry.img;
      const minSide = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = Math.floor((img.naturalWidth - minSide) / 2);
      const sy = Math.floor((img.naturalHeight - minSide) / 2);
      c.imageSmoothingEnabled = img.naturalWidth > 128;
      c.drawImage(img, sx, sy, minSide, minSide, x, y, size, size);
      c.restore();
      return true;
    }

    // B) Ritratto procedurale in primo piano (busto + occhi che sbattono + bocca che parla)
    const now = Date.now();
    const blink = (now % 4200) > 4060;
    const curLine = dialogue.lines[dialogue.lineIndex] || "";
    const isTalking = dialogue.active && dialogue.charIndex < curLine.length;
    const mouthOpen = isTalking && Math.floor(now / 95) % 2 === 0;

    // Sfondo graduato del ritratto
    const bg = c.createLinearGradient(x, y, x, y + size);
    bg.addColorStop(0, "#dbe7f0");
    bg.addColorStop(1, "#b8c7d9");
    c.fillStyle = bg;
    c.fillRect(x, y, size, size);

    if (portrait.kind === "dog") {
      const isBofur = portrait.variant === "bofur";
      const earCol = isBofur ? "#dee2e6" : "#e9ecef";
      const collar = isBofur ? "#3a86ff" : "#ef476f";

      // Corpo e collare
      c.fillStyle = "#1d1e2c";
      c.fillRect(x + 10, y + 36, 28, 14);
      c.fillStyle = "#ffffff";
      c.fillRect(x + 12, y + 38, 24, 12);
      c.fillStyle = collar;
      c.fillRect(x + 12, y + 36, 24, 4);

      // Orecchie
      c.fillStyle = "#1d1e2c";
      c.fillRect(x + 7, y + 13, 8, 16);
      c.fillRect(x + 33, y + 13, 8, 16);
      c.fillStyle = earCol;
      c.fillRect(x + 9, y + 15, 5, 12);
      c.fillRect(x + 34, y + 15, 5, 12);

      // Muso
      c.fillStyle = "#1d1e2c";
      c.fillRect(x + 11, y + 10, 26, 27);
      c.fillStyle = "#ffffff";
      c.fillRect(x + 13, y + 12, 22, 23);

      // Occhi e nasino
      c.fillStyle = "#111111";
      if (blink) {
        c.fillRect(x + 16, y + 21, 4, 2);
        c.fillRect(x + 28, y + 21, 4, 2);
      } else {
        c.fillRect(x + 16, y + 18, 4, 5);
        c.fillRect(x + 28, y + 18, 4, 5);
        c.fillStyle = "#ffffff";
        c.fillRect(x + 17, y + 19, 2, 2);
        c.fillRect(x + 29, y + 19, 2, 2);
      }
      c.fillStyle = "#1d1e2c";
      c.fillRect(x + 21, y + 25, 6, 4);
      if (mouthOpen) {
        c.fillStyle = "#ef476f";
        c.fillRect(x + 22, y + 30, 4, 4);
      }
      c.restore();
      return true;
    }

    const shirt = portrait.shirtColor || "#457b9d";
    const hair = portrait.hairColor || "#2b2d42";
    const style = portrait.hairStyle || "parted";

    // Spalle / Maglietta
    c.fillStyle = "#1d1e2c";
    c.fillRect(x + 6, y + 35, 36, 15);
    c.fillStyle = shirt;
    c.fillRect(x + 8, y + 37, 32, 13);
    c.fillStyle = "rgba(255,255,255,0.2)";
    c.fillRect(x + 8, y + 37, 32, 3);

    // Collo
    c.fillStyle = "#e6b095";
    c.fillRect(x + 19, y + 32, 10, 6);

    // Testa
    c.fillStyle = "#1d1e2c";
    c.fillRect(x + 10, y + 9, 28, 25);
    c.fillStyle = "#ffcdb2";
    c.fillRect(x + 12, y + 11, 24, 21);
    // Leggera ombra viso in basso
    c.fillStyle = "#f2b89b";
    c.fillRect(x + 12, y + 29, 24, 3);
    // Guance
    c.fillStyle = "rgba(239, 71, 111, 0.22)";
    c.fillRect(x + 13, y + 24, 4, 2);
    c.fillRect(x + 31, y + 24, 4, 2);

    // Capelli / Cappelli
    c.fillStyle = hair;
    if (style === "cap") {
      c.fillStyle = "#1d3557";
      c.fillRect(x + 10, y + 6, 28, 9);
      c.fillStyle = "#457b9d";
      c.fillRect(x + 11, y + 12, 28, 4);
      c.fillStyle = "#ffd166";
      c.fillRect(x + 21, y + 8, 6, 3);
    } else if (style === "spiky") {
      c.fillRect(x + 10, y + 7, 28, 7);
      c.fillRect(x + 12, y + 3, 6, 5);
      c.fillRect(x + 21, y + 2, 6, 6);
      c.fillRect(x + 29, y + 4, 6, 5);
    } else if (style === "curly") {
      c.fillRect(x + 8, y + 6, 32, 9);
      c.fillRect(x + 8, y + 12, 5, 10);
      c.fillRect(x + 35, y + 12, 5, 10);
    } else if (style === "long") {
      c.fillRect(x + 8, y + 7, 32, 8);
      c.fillRect(x + 8, y + 13, 5, 18);
      c.fillRect(x + 35, y + 13, 5, 18);
    } else if (style === "bald") {
      c.fillStyle = "#ffe5d4";
      c.fillRect(x + 18, y + 13, 8, 3);
    } else if (style === "cowboy") {
      c.fillStyle = "#6c462b";
      c.fillRect(x + 5, y + 10, 38, 5);
      c.fillRect(x + 12, y + 3, 24, 8);
      c.fillStyle = "#ffd166";
      c.fillRect(x + 12, y + 9, 24, 2);
    } else if (style === "horns") {
      c.fillRect(x + 10, y + 8, 28, 7);
      c.fillStyle = "#d90429";
      c.fillRect(x + 11, y + 2, 5, 7);
      c.fillRect(x + 32, y + 2, 5, 7);
    } else {
      // parted
      c.fillRect(x + 10, y + 7, 28, 8);
      c.fillRect(x + 10, y + 13, 4, 4);
      c.fillRect(x + 34, y + 13, 4, 4);
    }

    // Occhi
    c.fillStyle = "#111111";
    if (blink) {
      c.fillRect(x + 16, y + 21, 4, 2);
      c.fillRect(x + 28, y + 21, 4, 2);
    } else {
      c.fillRect(x + 16, y + 18, 4, 5);
      c.fillRect(x + 28, y + 18, 4, 5);
      c.fillStyle = "#ffffff";
      c.fillRect(x + 17, y + 19, 2, 2);
      c.fillRect(x + 29, y + 19, 2, 2);
    }

    // Bocca (animata mentre scorre il testo)
    if (mouthOpen) {
      c.fillStyle = "#7a1c24";
      c.fillRect(x + 21, y + 26, 6, 4);
      c.fillStyle = "#ef476f";
      c.fillRect(x + 22, y + 28, 4, 2);
    } else {
      c.fillStyle = "#5c3a21";
      c.fillRect(x + 21, y + 27, 6, 2);
    }

    c.restore();
    return true;
  }

  // ----------------------------------------
  // 5. UPDATE EFFETTI (PARTICELLE, IMPRONTE, FOGLIE, TUMBLEWEED, ESULTANZA)
  // ----------------------------------------
  function update(dt, map) {
    if (!map) return;

    if (currentMapId !== map.id) {
      const prevMapId = currentMapId;
      currentMapId = map.id;
      resetBiomeParticles(map.id);

      // Mostra il banner SOLO passando tra i 3 paesi esterni (Vallà, Vedelago, Riese)
      if (prevMapId && OVERWORLD_MAPS.has(prevMapId) && OVERWORLD_MAPS.has(map.id)) {
        triggerZoneBanner(map.id);
      } else {
        zoneBanner.timer = 0;
      }
    }

    if (zoneBanner.timer > 0) {
      zoneBanner.timer = Math.max(0, zoneBanner.timer - dt);
    }

    // Esultanza a onda al reclutamento di un amico
    if (cheer.active) {
      cheer.elapsed += dt;
      cheer.order.forEach((id, idx) => {
        if (!cheer.burstDone[idx] && cheer.elapsed >= idx * 0.11) {
          cheer.burstDone[idx] = true;
          let wx = player.px;
          let wy = player.py;
          if (idx > 0 && player.trail && player.trail.length > 0) {
            const node = player.trail[idx] || player.trail[player.trail.length - 1];
            if (node) {
              wx = node.x * TILE_SIZE;
              wy = node.y * TILE_SIZE;
            }
          }
          spawnCheerStars(wx, wy);
        }
      });
      if (cheer.elapsed > cheer.order.length * 0.11 + 0.55) {
        cheer.active = false;
      }
    }

    // Impronte sulla sabbia di Vedelago (spuntano sulla casella appena lasciata)
    if (map.id === "vedelago" && player.isMoving && player.moveProgress >= 0.35 && !dialogue.active) {
      const key = `${player.startX},${player.startY},${player.targetX},${player.targetY}`;
      if (key !== lastPrintKey) {
        lastPrintKey = key;
        const ch = tileAt(map, player.startX, player.startY);
        if (ch === "V" || ch === "v") {
          spawnSandPrint(player.startX, player.startY, state.dir);
        }
      }
    }

    // Foglioline che schizzano fuori quando cammini nell'erba alta ('E')
    if (!player.isMoving && (state.x !== lastFootX || state.y !== lastFootY)) {
      lastFootX = state.x;
      lastFootY = state.y;
      if (tileAt(map, state.x, state.y) === "E") {
        spawnGrassSplash(player.px, player.py);
      }
    }

    // Polvere sotto le scarpe quando si corre con B
    if (player.isMoving && inputDown.b && !dialogue.active) {
      dustTimer += dt;
      if (dustTimer >= 0.085) {
        dustTimer = 0;
        spawnDustPuff(player.px, player.py);
      }
    } else {
      dustTimer = 0.085;
    }

    for (let i = dustPuffs.length - 1; i >= 0; i--) {
      const p = dustPuffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        dustPuffs.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += 5 * dt;
      }
    }

    for (let i = sandPrints.length - 1; i >= 0; i--) {
      sandPrints[i].life -= dt;
      if (sandPrints[i].life <= 0) sandPrints.splice(i, 1);
    }

    for (let i = leafBits.length - 1; i >= 0; i--) {
      const l = leafBits[i];
      l.life -= dt;
      if (l.life <= 0) {
        leafBits.splice(i, 1);
      } else {
        l.vy += 175 * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
      }
    }

    for (let i = cheerStars.length - 1; i >= 0; i--) {
      const s = cheerStars[i];
      s.life -= dt;
      if (s.life <= 0) {
        cheerStars.splice(i, 1);
      } else {
        s.vy += 90 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
    }

    for (let i = dogHearts.length - 1; i >= 0; i--) {
      const h = dogHearts[i];
      if (h.delay > 0) {
        h.delay -= dt;
        continue;
      }
      h.life -= dt;
      if (h.life <= 0) {
        dogHearts.splice(i, 1);
      } else {
        h.y += h.vy * dt;
      }
    }

    // Cespugli rotolanti nel deserto di Vedelago
    if (map.id === "vedelago") {
      for (let i = 0; i < tumbleweeds.length; i++) {
        const tw = tumbleweeds[i];
        tw.x += tw.vx * dt;
        tw.y += tw.vy * dt;
        tw.rot += dt * 4.2;
        tw.hopPhase += dt * 6.5;
        if (tw.x > VIEW_W + 24 || tw.y < 10 || tw.y > VIEW_H - 10) {
          tumbleweeds[i] = makeTumbleweed(false);
        }
      }
    }

    // Aggiornamento particelle ambientali del bioma
    const now = Date.now() / 1000;
    for (let i = 0; i < biomeParticles.length; i++) {
      const p = biomeParticles[i];
      const wobble = map.id === "vedelago" ? 0 : Math.sin(now * 2.2 + p.phase) * 14;
      p.x += (p.vx + wobble) * dt;
      p.y += p.vy * dt;

      if (map.id === "riese" && p.y < -8) {
        biomeParticles[i] = makeBiomeParticle(map.id, false);
      } else if (map.id === "vedelago" && p.x > VIEW_W + 12) {
        biomeParticles[i] = makeBiomeParticle(map.id, false);
      } else if (map.id !== "riese" && map.id !== "vedelago" && (p.y > VIEW_H + 8 || p.x > VIEW_W + 12)) {
        biomeParticles[i] = makeBiomeParticle(map.id, false);
      }
    }
  }

  // ----------------------------------------
  // 6. HELPER DISEGNO EFFETTI (CUORE PIXEL, TUMBLEWEED, LUCI)
  // ----------------------------------------
  function drawSoftGlow(c, cx, cy, radius, colorInner, colorOuter) {
    const gRad = c.createRadialGradient(cx, cy, 2, cx, cy, radius);
    gRad.addColorStop(0, colorInner);
    gRad.addColorStop(1, colorOuter);
    c.fillStyle = gRad;
    c.beginPath();
    c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.fill();
  }

  function drawPixelHeart(c, cx, cy, scale, alpha) {
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.translate(Math.round(cx), Math.round(cy));
    c.scale(scale, scale);

    // Contorno scuro + corpo rosso acceso + riflesso bianco
    c.fillStyle = "#1d1e2c";
    c.fillRect(-5, -4, 4, 4);
    c.fillRect(1, -4, 4, 4);
    c.fillRect(-6, -2, 12, 4);
    c.fillRect(-4, 2, 8, 2);
    c.fillRect(-2, 4, 4, 2);

    c.fillStyle = "#ef476f";
    c.fillRect(-4, -3, 3, 3);
    c.fillRect(1, -3, 3, 3);
    c.fillRect(-5, -1, 10, 3);
    c.fillRect(-3, 2, 6, 2);
    c.fillRect(-1, 4, 2, 1);

    c.fillStyle = "#ffffff";
    c.fillRect(-3, -2, 2, 1);
    c.restore();
  }

  function drawTumbleweed(c, tw) {
    const hop = Math.abs(Math.sin(tw.hopPhase)) * 5.5;
    const tx = Math.round(tw.x);
    const ty = Math.round(tw.y - hop);

    // Ombra sulla sabbia
    const shScale = Math.max(0.5, 1 - hop / 14);
    c.fillStyle = "rgba(0, 0, 0, 0.2)";
    c.beginPath();
    c.ellipse(tx, Math.round(tw.y + tw.r - 1), tw.r * shScale, 2.5 * shScale, 0, 0, Math.PI * 2);
    c.fill();

    // Cespuglio intrecciato che ruota
    c.save();
    c.translate(tx, ty);
    c.rotate(tw.rot);

    c.strokeStyle = "#5c3a21";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, tw.r, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "#8d5b3a";
    c.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * -tw.r, Math.sin(a) * -tw.r);
      c.lineTo(Math.cos(a) * tw.r, Math.sin(a) * tw.r);
      c.stroke();
    }

    c.fillStyle = "#bc8a5f";
    c.fillRect(-3, -2, 2, 2);
    c.fillRect(2, -3, 2, 2);
    c.fillRect(-1, 2, 2, 2);
    c.restore();
  }

  function drawOverworldBorderArrows(c, map, camX, camY, now) {
    if (!OVERWORLD_MAPS.has(map.id) || !Array.isArray(map.portals)) return;
    const rows = map.layout.length;
    const cols = map.layout[0].length;
    const shift = Math.sin(now / 260) * 2.5;

    c.save();
    c.font = "bold 12px monospace";
    c.textAlign = "center";
    c.textBaseline = "middle";

    map.portals.forEach((p) => {
      if (!OVERWORLD_MAPS.has(p.toMap)) return;

      let sym = null;
      let ox = 0;
      let oy = 0;
      if (p.x === cols - 1) { sym = "▶"; ox = shift; }
      else if (p.x === 0) { sym = "◀"; ox = -shift; }
      else if (p.y === 0) { sym = "▲"; oy = -shift; }
      else if (p.y === rows - 1) { sym = "▼"; oy = shift; }
      if (!sym) return;

      const sx = p.x * TILE_SIZE - camX;
      const sy = p.y * TILE_SIZE - camY;
      if (sx > VIEW_W || sy > VIEW_H || sx + TILE_SIZE < 0 || sy + TILE_SIZE < 0) return;

      const unlocked = typeof p.checkAccess !== "function" || (typeof g !== "undefined" && p.checkAccess(g));
      const cx = Math.round(sx + 16 + ox);
      const cy = Math.round(sy + 16 + oy);

      c.fillStyle = unlocked ? "rgba(12, 14, 24, 0.52)" : "rgba(12, 14, 24, 0.30)";
      c.beginPath();
      c.arc(cx, cy, 8.5, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#10111a";
      c.fillText(sym, cx + 1, cy + 1);
      c.fillStyle = unlocked ? "#ffd166" : "rgba(220, 225, 235, 0.45)";
      c.fillText(sym, cx, cy);
    });

    c.restore();
  }

  function drawZoneBanner(c) {
    if (zoneBanner.timer <= 0 || dialogue.active || transition.active) return;

    const elapsed = zoneBanner.duration - zoneBanner.timer;
    let alpha = 1;
    let slideY = 0;

    if (elapsed < 0.32) {
      const p = elapsed / 0.32;
      alpha = p;
      slideY = (1 - p) * -10;
    } else if (zoneBanner.timer < 0.55) {
      alpha = zoneBanner.timer / 0.55;
    }

    const bw = 236;
    const bh = 38;
    const bx = Math.round((VIEW_W - bw) / 2);
    const by = Math.round(58 + slideY);

    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));

    c.fillStyle = "rgba(0, 0, 0, 0.42)";
    c.fillRect(bx + 3, by + 3, bw, bh);

    c.fillStyle = "rgba(14, 16, 28, 0.90)";
    c.fillRect(bx, by, bw, bh);

    c.strokeStyle = zoneBanner.accent;
    c.lineWidth = 2;
    c.strokeRect(bx, by, bw, bh);

    c.fillStyle = zoneBanner.accent;
    c.fillRect(bx + 6, by + 4, bw - 12, 1.5);

    c.textAlign = "center";
    c.font = "bold 13px monospace";
    c.fillStyle = "#ffffff";
    c.fillText(`★ ${zoneBanner.title} ★`, VIEW_W / 2, by + 20);

    c.font = "bold 9px monospace";
    c.fillStyle = zoneBanner.accent;
    c.fillText(zoneBanner.sub, VIEW_W / 2, by + 32);

    c.restore();
  }

  // ----------------------------------------
  // 7. RENDER EFFETTI MONDO
  // ----------------------------------------
  function renderWorldEffects(c, map, camX, camY, entities) {
    const now = Date.now();
    const isInterior = INTERIOR_MAPS.has(map.id);
    const theme = getInteriorTheme(map);

    // Parallasse leggera delle particelle (e tumbleweed) quando si muove la telecamera
    if (prevCamX !== null && !isInterior) {
      const dCamX = camX - prevCamX;
      const dCamY = camY - prevCamY;
      biomeParticles.forEach((p) => {
        p.x = (p.x - dCamX * 0.65 + VIEW_W * 2) % VIEW_W;
        p.y = (p.y - dCamY * 0.65 + VIEW_H * 2) % VIEW_H;
      });
      if (map.id === "vedelago") {
        tumbleweeds.forEach((tw) => {
          tw.x -= dCamX * 0.78;
          tw.y -= dCamY * 0.78;
        });
      }
    }
    prevCamX = camX;
    prevCamY = camY;

    c.save();

    // 0. Impronte sulla sabbia di Vedelago
    sandPrints.forEach((fp) => {
      const sx = Math.round(fp.x - camX);
      const sy = Math.round(fp.y - camY);
      if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) return;
      const alpha = (fp.life / fp.maxLife) * 0.42;
      c.fillStyle = `rgba(115, 72, 34, ${alpha.toFixed(2)})`;
      if (fp.dir === "left" || fp.dir === "right") {
        c.fillRect(sx - 4, sy - 2, 4, 2);
        c.fillRect(sx + 1, sy + 1, 4, 2);
      } else {
        c.fillRect(sx - 4, sy - 1, 3, 4);
        c.fillRect(sx + 1, sy + 1, 3, 4);
      }
    });

    // 1. Nuvole di polvere sotto le scarpe & schizzi d'erba alta
    dustPuffs.forEach((p) => {
      const alpha = (p.life / p.maxLife) * 0.55;
      const col = map.id === "vedelago" ? `rgba(235, 200, 145, ${alpha})`
                : map.id === "riese"    ? `rgba(180, 130, 135, ${alpha})`
                :                         `rgba(240, 240, 240, ${alpha})`;
      c.fillStyle = col;
      c.beginPath();
      c.arc(p.x - camX, p.y - camY, p.r, 0, Math.PI * 2);
      c.fill();
    });

    leafBits.forEach((l) => {
      const alpha = Math.max(0, l.life / l.maxLife);
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = l.color;
      c.fillRect(Math.round(l.x - camX), Math.round(l.y - camY), l.size, l.size);
      c.restore();
    });

    // 1b. Monete da 1€ e oggetti luccicanti raccolti sulla mappa
    entities.forEach((ent) => {
      if (ent.type !== "coin") return;
      const sx = ent.x * TILE_SIZE - camX;
      const sy = ent.y * TILE_SIZE - camY;
      if (sx > VIEW_W || sy > VIEW_H || sx + TILE_SIZE < 0 || sy + TILE_SIZE < 0) return;

      const phase = now / 260 + ent.x * 0.7 + ent.y * 0.5;
      const bob = Math.sin(phase) * 2.2;
      const spinW = Math.max(2.5, Math.abs(Math.cos(phase)) * 7);

      c.fillStyle = "rgba(0,0,0,0.28)";
      c.beginPath();
      c.ellipse(sx + 16, sy + 24, 6, 2.5, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "rgba(255, 209, 102, 0.28)";
      c.beginPath();
      c.arc(sx + 16, sy + 16 + bob, 10, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#1d1e2c";
      c.beginPath();
      c.ellipse(sx + 16, sy + 16 + bob, spinW + 1.2, 8.2, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#ffd166";
      c.beginPath();
      c.ellipse(sx + 16, sy + 16 + bob, spinW, 7, 0, 0, Math.PI * 2);
      c.fill();

      if (spinW > 3.5) {
        c.fillStyle = "#e9ecef";
        c.beginPath();
        c.ellipse(sx + 16, sy + 16 + bob, spinW * 0.55, 4.2, 0, 0, Math.PI * 2);
        c.fill();
      }

      if (Math.floor(now / 220 + ent.x + ent.y) % 4 === 0) {
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 20, sy + 8 + bob, 2, 6);
        c.fillRect(sx + 18, sy + 10 + bob, 6, 2);
      }
    });

    // 1c. Oggetti/prop personalizzati con funzione draw() propria
    entities.forEach((ent) => {
      if (typeof ent.draw !== "function") return;
      const sx = ent.x * TILE_SIZE - camX;
      const sy = ent.y * TILE_SIZE - camY;
      if (sx > VIEW_W || sy > VIEW_H || sx + TILE_SIZE < 0 || sy + TILE_SIZE < 0) return;
      c.save();
      ent.draw(c, sx, sy, now);
      c.restore();
    });

    // 1d. Frecce animate sui confini tra Vallà, Vedelago e Riese
    drawOverworldBorderArrows(c, map, camX, camY, now);

    // 1e. Stelline esultanza reclutamento & cuoricini Bofur/Neve
    cheerStars.forEach((s) => {
      const alpha = Math.max(0, s.life / s.maxLife);
      const sx = Math.round(s.x - camX);
      const sy = Math.round(s.y - camY);
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = s.color;
      c.fillRect(sx - 1, sy - 3, 2, 6);
      c.fillRect(sx - 3, sy - 1, 6, 2);
      c.restore();
    });

    dogHearts.forEach((h) => {
      if (h.delay > 0) return;
      const p = 1 - h.life / h.maxLife;
      const alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
      const sway = Math.sin(now / 180 + h.phase) * 3.5;
      drawPixelHeart(c, h.x - camX + sway, h.y - camY, h.scale, alpha);
    });

    // 2. Luci e scintillii sui tile visibili
    const rows = map.layout.length;
    const cols = map.layout[0].length;
    const startR = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const endR = Math.min(rows - 1, Math.ceil((camY + VIEW_H) / TILE_SIZE) + 1);
    const startC = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endC = Math.min(cols - 1, Math.ceil((camX + VIEW_W) / TILE_SIZE) + 1);

    const pulse = Math.sin(now / 380) * 0.5 + 0.5;
    const flicker = Math.sin(now / 110) * 0.04;

    for (let r = startR; r <= endR; r++) {
      for (let col = startC; col <= endC; col++) {
        const ch = map.layout[r][col];
        const sx = col * TILE_SIZE - camX;
        const sy = r * TILE_SIZE - camY;

        if (ch === "F" || ch === "W") {
          if ((Math.floor(now / 260) + col * 3 + r * 5) % 4 === 0) {
            c.fillStyle = "rgba(255, 255, 255, 0.75)";
            c.fillRect(sx + 8 + ((col * 7) % 14), sy + 8 + ((r * 11) % 14), 3, 2);
          }
        } else if (ch === "~" || ch === "f") {
          c.fillStyle = ch === "f"
            ? `rgba(255, 140, 0, ${0.14 + pulse * 0.08})`
            : `rgba(255, 60, 0, ${0.09 + pulse * 0.05})`;
          c.beginPath();
          c.arc(sx + 16, sy + 16, ch === "f" ? 24 : 20, 0, Math.PI * 2);
          c.fill();
        } else if (isInterior && ch === "i") {
          if (theme === "cinema") {
            drawSoftGlow(c, sx + 16, sy + 36, 56, `rgba(110, 210, 255, ${0.16 + pulse * 0.05})`, "rgba(110, 210, 255, 0)");
          } else {
            drawSoftGlow(c, sx + 16, sy + 22, 34, "rgba(120, 220, 255, 0.14)", "rgba(120, 220, 255, 0)");
          }
        } else if (isInterior && ch === "c") {
          drawSoftGlow(c, sx + 16, sy + 16, 28, "rgba(6, 214, 160, 0.14)", "rgba(6, 214, 160, 0)");
        } else if (isInterior && ch === "l") {
          drawSoftGlow(c, sx + 16, sy + 10, 48, `rgba(255, 209, 102, ${0.26 + flicker})`, "rgba(255, 209, 102, 0)");
        }
      }
    }

    // Fasci di luce dalle vetrate della Chiesa di Vallà
    if (map.id === "chiesa_valla") {
      [2, 10].forEach((col) => {
        const vx = col * TILE_SIZE - camX + 16;
        const vy = -camY + 24;
        const beam = c.createLinearGradient(vx, vy, vx, vy + 95);
        beam.addColorStop(0, "rgba(144, 224, 239, 0.22)");
        beam.addColorStop(1, "rgba(144, 224, 239, 0)");
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(vx - 8, vy);
        c.lineTo(vx + 8, vy);
        c.lineTo(vx + 22, vy + 95);
        c.lineTo(vx - 22, vy + 95);
        c.closePath();
        c.fill();
      });
    }

    // 3. Tinta atmosferica del bioma o vignetta degli interni
    if (map.id === "vedelago") {
      c.fillStyle = "rgba(255, 165, 60, 0.10)";
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (map.id === "riese") {
      c.fillStyle = `rgba(180, 15, 25, ${0.09 + pulse * 0.04})`;
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (isInterior) {
      const darkEdge = theme === "cinema" ? 0.44 : theme === "hell" ? 0.36 : 0.22;
      const vig = c.createRadialGradient(
        VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32,
        VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.68
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, `rgba(6, 6, 14, ${darkEdge})`);
      c.fillStyle = vig;
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // 4. Particelle ambientali & cespugli rotolanti a Vedelago
    if (map.id === "vedelago") {
      tumbleweeds.forEach((tw) => drawTumbleweed(c, tw));
    }

    biomeParticles.forEach((p) => {
      c.fillStyle = p.color;
      if (map.id === "vedelago") {
        c.fillRect(Math.round(p.x), Math.round(p.y), p.size * 2, 1.5);
      } else {
        c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    });

    // 5. Fumetti sopra gli NPC vicini (o con questMarker: "!")
    if (!dialogue.active && !transition.active) {
      const bob = Math.round(Math.sin(now / 260) * 2);
      entities.forEach((ent) => {
        if (ent.type !== "npc" && ent.type !== "dog") return;
        const dist = Math.abs(ent.x - state.x) + Math.abs(ent.y - state.y);
        const marker = ent.questMarker || (dist <= 2 ? "..." : null);
        if (!marker) return;

        const bx = ent.x * TILE_SIZE - camX + 6;
        const by = ent.y * TILE_SIZE - camY - 14 + bob;
        const isQuest = marker === "!";

        c.fillStyle = isQuest ? "#ffd166" : "#fdfcf8";
        c.fillRect(bx, by, 20, 13);
        c.strokeStyle = "#1d1e2c";
        c.lineWidth = 1.5;
        c.strokeRect(bx, by, 20, 13);

        c.fillStyle = "#1d1e2c";
        c.fillRect(bx + 8, by + 13, 4, 2);

        c.fillStyle = isQuest ? "#d90429" : "#1d1e2c";
        c.font = "bold 10px monospace";
        c.textAlign = "center";
        c.fillText(marker, bx + 10, by + 10);
      });
    }

    // 6. Riquadro Quest attiva sull'HUD (subito sotto il nome della mappa)
    if (!dialogue.active && !transition.active && window.EXTRA && typeof EXTRA.getActiveQuest === "function") {
      const q = EXTRA.getActiveQuest();
      if (q && q.short) {
        const text = `★ ${q.short}`;
        c.font = "bold 10px monospace";
        c.textAlign = "left";
        const boxW = Math.min(VIEW_W - 16, Math.ceil(c.measureText(text).width) + 14);
        c.fillStyle = "rgba(18, 18, 30, 0.78)";
        c.fillRect(8, 34, boxW, 19);
        c.strokeStyle = "#06d6a0";
        c.lineWidth = 1;
        c.strokeRect(8, 34, boxW, 19);
        c.fillStyle = "#e8fff8";
        c.fillText(text, 15, 47);
      }
    }

    // 7. Banner cambio paese (solo tra Vallà, Vedelago e Riese)
    drawZoneBanner(c);

    c.restore();
  }

  window.VISUALS = {
    config: ASSETS_CONFIG,
    registerSprite(id, src) { preloadImage(loadedSprites, id, src); },
    registerPortrait(id, src) { preloadImage(loadedPortraits, id, src); },
    triggerRecruitCelebration,
    getCheerLift,
    triggerDogLove,
    drawCustomSprite,
    drawPortrait,
    update,
    renderWorldEffects
  };
})();