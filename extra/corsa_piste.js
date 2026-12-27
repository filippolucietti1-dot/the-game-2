// ==========================================
// EXTRA/CORSA_PISTE.JS - Le piste di Vallà, Vedelago e Riese
// Usano gli stessi pezzi del Colosseo (corsa_mappe.js): cambiano la strada e il vestito
// degli ostacoli, che si sceglie in corsa_temi.js con "look".
// ==========================================
(function (root) {
  const M = root.CORSA_MAPPE || (typeof require === "function" ? require("./corsa_mappe.js") : null);
  if (!M) return;
  const { kit, build, frac } = M;

  const traps = (list, extra) => list.map((q, i) => ({ ...q, ...(typeof extra === "function" ? extra(q, i) : extra) }));

  // ----------------------------------------
  // VALLÀ: traffico, cani, campane, vasi dai balconi
  // ----------------------------------------
  function valla() {
    const { floors, quad, floor, lift, doorRow, shuffleDoors, grid } = kit();

    floor(-5, 5, -4, 6, "stone");
    floor(-5, 5, 6, 30, "stone");                        // 1. piazza con gli irrigatori
    floor(-26, 26, 30, 40, "road");                    // 2. la provinciale
    floor(-7, 7, 40, 43, "stone");
    floor(-6.6, -3.8, 44.6, 48.6, "wood");               // 3. a sinistra i bancali
    floor(-4.6, -1.8, 50.2, 54.2, "wood");
    floor(-6.8, -4, 55.8, 59.8, "wood");
    floor(1.4, 5.8, 43, 61, "stone");                    //    a destra i cani
    floor(-7, 7, 61, 63, "stone");
    floor(-15.5, 7, 63, 69, "stone");                    // 4. marciapiede dei portoni (a sinistra)
    floor(-15.5, -8.5, 69, 72, "stone");
    floor(-15.5, -8.5, 93.6, 97, "stone");               // 5. impalcature, poi
    quad(97, 111, -15.5, -8.5, -15.5, -8.5, "ramp", { z0: 0, z1: 3 });   // 6. la salita dei palloni
    floor(-15.5, -8.5, 111, 114, "stone", { z0: 3 });
    quad(114, 123, -15.5, -8.5, -15.5, -8.5, "ramp", { z0: 3, z1: 0 });
    floor(-15.5, -8.5, 123, 125, "stone");
    floor(-30, 24, 125, 131, "road");                 // 7. la strada dei trattori (a destra)
    floor(2.5, 9.5, 131, 134, "stone");
    quad(134, 142, 4.2, 7.8, 0.2, 3.8, "wood");          // 8. il ponte delle campane
    quad(142, 150, 0.2, 3.8, 6.2, 9.8, "wood");
    quad(150, 158, 6.2, 9.8, 4.2, 7.8, "wood");
    floor(1, 11, 158, 181, "stone");                     // 9. le serrande
    floor(1, 11, 201.6, 205, "stone");                   // 10. il fosso coi bancali
    floor(-20, 32, 205, 233, "road");                 // 11. il traffico
    floor(1, 11, 245, 270, "stone");                     // 13. il sagrato

    const rafts = [
      { y0: 182.6, y1: 185.6, w: 3, x: 6, amp: 3.2, om: 1.6, ph: 0 },
      { y0: 187.4, y1: 190.4, w: 2.9, x: 6, amp: 3.4, om: 1.8, ph: 2.4 },
      { y0: 192.2, y1: 195.2, w: 2.9, x: 6, amp: 3, om: 2, ph: 4.4 },
      { y0: 197, y1: 200, w: 3, x: 6, amp: 3.2, om: 1.7, ph: 1.2 }
    ];
    const lifts = [
      lift(-12, 73.4, 0.4, 0), lift(-10.6, 78.6, 1, 2.2), lift(-12.6, 83.8, 1.2, 4.1), lift(-11.4, 89, 0.8, 1.3)
    ].map((l) => ({ ...l, amp: 0.8 }));
    const tiles = grid(1.2, 233, 4, 4, 2.4, 3, { period: 3, fall: 0.62 });

    return build({
      id: "valla", name: "VALLÀ", finish: 262, end: 268,
      path: [[0, -4], [0, 66], [-12, 66], [-12, 128], [6, 128], [6, 270]],
      forks: [{
        y0: 40.5, y1: 62,
        ways: [
          [[-5.2, 44], [-5.2, 48.2], [-3.2, 52.4], [-5.4, 58], [-5, 62], [-2, 64]],
          [[3.6, 44], [3.6, 61], [1, 64.5]]
        ]
      }],
      checkpoints: [
        { x: 0, y: 0, z: 0 }, { x: 0, y: 28, z: 0 }, { x: 0, y: 41.4, z: 0 }, { x: 0, y: 62.5, z: 0 },
        { x: -12, y: 70.5, z: 0 }, { x: -12, y: 95, z: 0 }, { x: -12, y: 112.5, z: 3 }, { x: -12, y: 124, z: 0 },
        { x: 6, y: 132, z: 0 }, { x: 6, y: 159.5, z: 0 }, { x: 6, y: 179, z: 0 }, { x: 6, y: 203, z: 0 }, { x: 6, y: 231, z: 0 }, { x: 6, y: 246.5, z: 0 }
      ],
      floors, rafts, tiles, lifts,
      liftZone: [71.5, 93], stairs: [...lifts, { x0: -14, x1: -10, y0: 93.6, y1: 97 }],
      // irrigatori: getti che girano
      arms: [
        { cx: -2.4, cy: 11, len: 3.6, om: 2.5, ph: 0, double: false, kind: "getto" },
        { cx: 2.4, cy: 18, len: 3.8, om: -2.7, ph: 2, double: false, kind: "getto" },
        { cx: 0, cy: 25, len: 4.6, om: 1.9, ph: 1, double: true, kind: "getto" }
      ],
      // macchine e trattori
      chariots: [
        { y: 32.2, speed: 10, n: 2, offset: 0, x0: -24, x1: 24, kind: "auto" },
        { y: 35, speed: -8, n: 2, offset: 9, x0: -24, x1: 24, kind: "auto" },
        { y: 37.8, speed: 13, n: 2, offset: 17, x0: -24, x1: 24, kind: "auto" },
        { y: 126.6, speed: -8, n: 2, offset: 0, x0: -30, x1: 24, kind: "trattore", len: 1.8 },
        { y: 129.4, speed: -12, n: 2, offset: 13, x0: -30, x1: 24, kind: "auto" },
        { y: 208.5, speed: 11, n: 2, offset: 0, x0: -20, x1: 32, kind: "auto" },
        { y: 213.5, speed: -9, n: 2, offset: 21, x0: -20, x1: 32, kind: "auto" },
        { y: 218.5, speed: 7, n: 2, offset: 6, x0: -20, x1: 32, kind: "trattore", len: 1.8 },
        { y: 223.5, speed: -13, n: 2, offset: 33, x0: -20, x1: 32, kind: "auto" },
        { y: 228.5, speed: 10, n: 2, offset: 40, x0: -20, x1: 32, kind: "auto" }
      ],
      // Bofur, Neve e le pecore del vicino
      lions: [
        { x: 3.6, y: 47, dir: 1, speed: 6, offset: 0, span: 12, n: 2, kind: "cane" },
        { x: 3.6, y: 52, dir: -1, speed: 7, offset: 4, span: 13, n: 2, kind: "cane" },
        { x: 3.6, y: 57, dir: 1, speed: 5, offset: 8, span: 11, n: 2, kind: "cane" },
        { x: 6, y: 165, dir: 1, speed: 3.2, offset: 0, span: 18, n: 3, kind: "pecora" },
        { x: 6, y: 172, dir: -1, speed: 3.8, offset: 5, span: 18, n: 3, kind: "pecora" }
      ],
      // portoni che sbattono fuori
      rams: [
        { x: -0.5, wall: 69.6, reach: 5.4, w: 1.8, period: 2.2, phase: 0 },
        { x: -3.7, wall: 69.6, reach: 5.4, w: 1.8, period: 2, phase: 0.4 },
        { x: -6.9, wall: 69.6, reach: 5.4, w: 1.8, period: 2.3, phase: 0.75 }
      ].map((r) => ({ ...r, kind: "portone" })),
      // palloni giù per la salita
      logs: [
        { x: -14, w: 2.1, from: 113, to: 97.5, speed: 6.5, gap: 10, offset: 0, kind: "pallone" },
        { x: -12, w: 2.1, from: 113, to: 97.5, speed: 8, gap: 13, offset: 5, kind: "pallone" },
        { x: -10, w: 2.1, from: 113, to: 97.5, speed: 5.5, gap: 9, offset: 3, kind: "pallone" }
      ],
      hammers: [
        { x: 4.2, y: 138, ph: 0 }, { x: 4.4, y: 145, ph: 1.7 }, { x: 7, y: 153.5, ph: 3.4 }
      ].map((h, i) => ({ ...h, top: 6.4, len: 5.7, swing: 0.76, om: 2.1 + (i % 2) * 0.4, kind: "campana" })),
      // tombini che sparano
      spikes: [117, 120].map((y, i) => ({ x0: -15.4, x1: -8.6, y0: y - 0.5, y1: y + 0.7, period: 2.2, phase: i * 0.45, kind: "tombino" })),
      // vasi dai balconi
      boulders: [
        { x0: -5, x1: 5, y0: 7, y1: 29, period: 1, offset: 0.4, seed: 5 },
        { x0: 1, x1: 11, y0: 159, y1: 180, period: 1.3, offset: 0.9, seed: 13 }
      ].map((q) => ({ ...q, kind: "vaso" })),
      // il gran finale sul sagrato: il Bottiglione che stappa
      fizz: { x: 6, from: 266, to: 248, period: 0.68, speed: 7.5, waveSpeed: 6.5, hop: 0.62, high: 2.3, every: 3, twin: true, bottle: 268.5 },
      doors: shuffleDoors([doorRow(168.5, 1, 1), doorRow(176, 1, 2)]),
      walls: [
        { y0: -4, y1: 29, x0: -4.75, x1: 4.75 },
        { y0: 159, y1: 180, x0: 1.25, x1: 10.75 },
        { y0: 246, y1: 270, x0: 1.25, x1: 10.75 }
      ],
      arrows: [
        { x: -3.6, y: 41.6, dx: 0, dy: 1 }, { x: 3.6, y: 41.6, dx: 0, dy: 1 }, { x: 1, y: 66, dx: -1, dy: 0 },
        { x: -12, y: 67, dx: 0, dy: 1 }, { x: -11, y: 128, dx: 1, dy: 0 }, { x: 6, y: 128.5, dx: 0, dy: 1 }
      ],
      water: [{ y0: 43, y1: 61, x: -4 }, { y0: 72, y1: 93, x: -12 }, { y0: 181, y1: 201, x: 6 }],
      bare: [[24, 46], [58, 74], [118, 138], [202, 236]],
      emperor: null
    });
  }

  // ----------------------------------------
  // VEDELAGO: dinamite, tori, miniere e il treno
  // ----------------------------------------
  function vedelago() {
    const { floors, quad, floor, lift, doorRow, shuffleDoors, grid } = kit();

    floor(-5, 5, -4, 6, "wood");
    floor(-5, 5, 6, 28, "dirt");                         // 1. la via del paese
    floor(-5, 17.5, 28, 34, "wood");                     // 2. il portico del saloon (a destra)
    floor(10.5, 17.5, 64, 66.5, "wood");                 // 3. il ponte di assi, poi
    floor(12, 16, 76, 78.4, "dirt");                     // 4. i carrelli della miniera
    floor(-26, 28, 88.4, 97, "dirt");                 // 5. la carica dei tori (a sinistra)
    floor(-9, 1, 97, 130, "dirt");                       // 6. i binari
    quad(130, 144, -8, 0, -8, 0, "ramp", { z0: 0, z1: 5 });
    floor(-7, -1, 144, 147, "wood", { z0: 5 });          // 7. il montacarichi
    floor(-6, 0, 163.6, 166, "wood", { z0: 2.8 });
    floor(-9, 1, 179.4, 200, "dirt");                    // 8. le porte del saloon
    floor(-11, 3, 200, 204, "wood");                     // 9. bivio
    floor(-9.6, -6.8, 204, 228, "wood");
    floor(-1.2, 3, 204, 228, "dirt");
    floor(-11, 3, 228, 232, "wood");
    floor(-9, 1, 232, 270, "dirt");                      // 10. la mandria e l'ultimo treno

    const rafts = [
      { y0: 68, y1: 71, w: 2.9, x: 14, amp: 3.1, om: 1.7, ph: 0.5 },
      { y0: 72.4, y1: 74.8, w: 2.9, x: 14, amp: 3.2, om: 1.9, ph: 3 },
      { y0: 80, y1: 82.8, w: 2.8, x: 14, amp: 3.3, om: 2, ph: 4.6 },
      { y0: 84.4, y1: 87, w: 2.8, x: 14, amp: 3, om: 1.8, ph: 1.6 }
    ];
    const tiles = grid(10.6, 34, 3, 10, 2.3, 3, { period: 3.1, fall: 0.66, a: 0.34, b: 0.23 });
    const lifts = [lift(-4, 149, 4.6, 0), lift(-2, 154.4, 4, 2.3), lift(-4.2, 159.2, 3.4, 4.4), lift(-2.6, 168.6, 1.9, 1.1), lift(-4, 174, 1, 3.5)];

    return build({
      id: "vedelago", name: "VEDELAGO", finish: 264, end: 269,
      path: [[0, -4], [0, 31], [14, 31], [14, 93], [-4, 93], [-4, 270]],
      forks: [{
        y0: 200, y1: 229,
        ways: [
          [[-8.2, 205], [-8.2, 229], [-4, 232]],
          [[0.9, 205], [0.9, 229], [-4, 232]]
        ]
      }],
      checkpoints: [
        { x: 0, y: 0, z: 0 }, { x: 0, y: 26.5, z: 0 }, { x: 14, y: 32, z: 0 }, { x: 14, y: 65, z: 0 },
        { x: 14, y: 89.8, z: 0 }, { x: -4, y: 98.5, z: 0 }, { x: -4, y: 115, z: 0 }, { x: -4, y: 128, z: 0 },
        { x: -4, y: 145.4, z: 5 }, { x: -3, y: 164.8, z: 2.8 }, { x: -4, y: 181, z: 0 }, { x: -4, y: 201.6, z: 0 }, { x: -4, y: 230, z: 0 }, { x: -4, y: 249, z: 0 }
      ],
      floors, rafts, tiles, lifts,
      liftZone: [145, 178], stairs: [...lifts, { x0: -6, x1: 0, y0: 163.6, y1: 166 }, { x0: -6, x1: -2, y0: 179.4, y1: 184 }].sort((a, b) => a.y0 - b.y0),
      // ruote di carro che girano
      arms: [
        { cx: -5.6, cy: 238, len: 3.4, om: 2.4, ph: 0, double: false, kind: "ruota" },
        { cx: -2.4, cy: 245, len: 3.6, om: -2.6, ph: 2, double: false, kind: "ruota" }
      ],
      // tori in carica e il treno
      chariots: [
        { y: 90.6, speed: 9, n: 2, offset: 0, x0: -26, x1: 28, kind: "toro" },
        { y: 92.8, speed: 12, n: 2, offset: 13, x0: -26, x1: 28, kind: "toro" },
        { y: 95, speed: 8, n: 2, offset: 31, x0: -26, x1: 28, kind: "toro" },
        { y: 105, speed: 19, n: 1, offset: 0, x0: -55, x1: 47, kind: "treno", len: 6.5, tall: 3, wide: 1.25 },
        { y: 119, speed: -21, n: 1, offset: 40, x0: -55, x1: 47, kind: "treno", len: 6.5, tall: 3, wide: 1.25 },
        { y: 255, speed: 23, n: 1, offset: 20, x0: -55, x1: 47, kind: "treno", len: 6.5, tall: 3, wide: 1.25 }
      ],
      lions: [
        { x: -4, y: 252, dir: 1, speed: 6.5, offset: 0, span: 18, n: 2, kind: "toro" },
        { x: -4, y: 259, dir: -1, speed: 7.5, offset: 5, span: 18, n: 2, kind: "toro" },
        { x: -4, y: 234.5, dir: 1, speed: 5.5, offset: 9, span: 18, n: 2, kind: "toro" }
      ],
      rams: [
        { x: 2.3, wall: 34.6, reach: 5.4, w: 1.8, period: 2.1, phase: 0.1 },
        { x: 5.6, wall: 34.6, reach: 5.4, w: 1.8, period: 1.9, phase: 0.5 },
        { x: 8.9, wall: 34.6, reach: 5.4, w: 1.8, period: 2.3, phase: 0.8 }
      ].map((r) => ({ ...r, kind: "cannone" })),
      // balle di rovi
      logs: [
        { x: -3.1, w: 2.4, from: 30, to: 8, speed: 6, gap: 13, offset: 0, kind: "rovo" },
        { x: 0.2, w: 2.4, from: 30, to: 8, speed: 7.6, gap: 16, offset: 7, kind: "rovo" },
        { x: 3.3, w: 2.4, from: 30, to: 8, speed: 5, gap: 11, offset: 4, kind: "rovo" },
        { x: -5.6, w: 2.3, from: 146, to: 130.8, speed: 7, gap: 11, offset: 0, kind: "rovo" },
        { x: -2.4, w: 2.3, from: 146, to: 130.8, speed: 5.8, gap: 9, offset: 4, kind: "rovo" }
      ],
      // barili appesi sul ramo stretto del bivio
      hammers: [210, 217, 223.5].map((y, i) => ({ x: -8.2, y, top: 6.4, len: 5.7, swing: 0.72, om: 2.2 + (i % 2) * 0.3, ph: i * 2.1, kind: "barile" })),
      // serpenti che saltano fuori dalle tane
      spikes: [
        { x0: -9, x1: -4, y0: 111, y1: 113, phase: 0 }, { x0: -4, x1: 1, y0: 111, y1: 113, phase: 0.5 },
        { x0: -9, x1: -4, y0: 124, y1: 126, phase: 0.3 }, { x0: -4, x1: 1, y0: 124, y1: 126, phase: 0.8 }
      ].map((q) => ({ ...q, period: 2.1, kind: "serpente" })),
      // candelotti di dinamite
      boulders: [
        { x0: -5, x1: 5, y0: 7, y1: 27, period: 1, offset: 0.4, seed: 7 },
        { x0: -1.6, x1: 3.4, y0: 205, y1: 227, period: 0.9, offset: 0.9, seed: 19 },
        { x0: -9, x1: 1, y0: 182, y1: 199, period: 1.4, offset: 0.2, seed: 31 }
      ].map((q) => ({ ...q, kind: "dinamite" })),
      doors: shuffleDoors([doorRow(185, -9, 2), doorRow(190.5, -9, 1), doorRow(196, -9, 1)]),
      walls: [
        { y0: -4, y1: 27, x0: -4.75, x1: 4.75 },
        { y0: 182, y1: 199.5, x0: -8.75, x1: 0.75 }
      ],
      arrows: [
        { x: -0.6, y: 30.5, dx: 1, dy: 0 }, { x: 14, y: 32, dx: 0, dy: 1 }, { x: 13, y: 93, dx: -1, dy: 0 },
        { x: -5, y: 93.4, dx: 0, dy: 1 }, { x: -8.2, y: 202, dx: 0, dy: 1 }, { x: 0.9, y: 202, dx: 0, dy: 1 }
      ],
      water: [],
      bare: [[24, 38], [86, 112], [116, 122], [250, 260]],
      emperor: null
    });
  }

  // ----------------------------------------
  // RIESE: lava, fuoco, meteore e forconi
  // ----------------------------------------
  function riese() {
    const { floors, quad, floor, lift, doorRow, shuffleDoors, grid } = kit();

    floor(-5, 5, -4, 6, "rock");
    floor(-5, 5, 6, 30, "rock");                         // 1. le catene di fuoco
    floor(-3.5, 3.5, 30, 32, "rock");                    // 2. le zattere di basalto
    floor(-3.5, 3.5, 54, 58, "rock");
    floor(-15.5, 3.5, 58, 64, "bone");                   // 3. il corridoio dei forconi (a sinistra)
    floor(-15.5, -8.5, 64, 96, "rock");                  // 4. le onde di lava
    floor(-17, -5, 96, 100, "bone");                     // 5. bivio: lastre o palle chiodate
    floor(-8.4, -5.6, 100, 127, "grate");
    floor(-17, -5, 127, 131, "bone");
    quad(131, 143, -15.5, -8.5, -15.5, -8.5, "ramp", { z0: 0, z1: 4.5 });
    floor(-15, -9, 143, 146, "rock", { z0: 4.5 });       // 6. si scende sui massi che salgono
    floor(-15, -8, 170.4, 173, "rock");
    floor(-15, 11, 173, 179, "bone");                    // 7. corridoio delle catene (a destra)
    floor(3, 11, 179, 204, "rock");                      // 8. i diavoletti
    floor(2, 12, 204, 224, "bone");                      // 9. le porte dell'inferno
    floor(2.4, 11.6, 224, 226, "rock");
    floor(2.4, 11.6, 247.2, 250, "rock");                // 10. il pavimento che sputa fuoco
    floor(3, 11, 250, 274, "grate");                     // 11. l'ultima colata

    const rafts = [
      { y0: 33.6, y1: 36.6, w: 3, x: 0, amp: 3, om: 1.6, ph: 0 },
      { y0: 38.6, y1: 41.6, w: 2.8, x: 0, amp: 3.2, om: 1.8, ph: 2.2 },
      { y0: 43.6, y1: 46.6, w: 2.8, x: 0, amp: 3.4, om: 2, ph: 4.3 },
      { y0: 48.8, y1: 52.4, w: 3, x: 0, amp: 3, om: 1.7, ph: 1 }
    ];
    const tiles = [
      ...grid(-16.6, 100, 2, 9, 2.6, 3, { period: 3, fall: 0.6, a: 0.45, b: 0.31 }),
      ...grid(2.4, 226, 4, 7, 2.3, 21.2 / 7, { period: 2.9, a: 0.29, b: 0.37, trap: true, beasts: true, fall: 0.7, kind: "fiamma" })
    ];
    const lifts = [lift(-12, 147.6, 4.2, 0.6), lift(-10.4, 153, 3.4, 2.7), lift(-12.6, 158.4, 2.6, 4.8), lift(-11, 164.6, 1.2, 1.6)];

    return build({
      id: "riese", name: "RIESE", finish: 268, end: 273,
      path: [[0, -4], [0, 61], [-12, 61], [-12, 176], [7, 176], [7, 274]],
      forks: [{
        y0: 96.5, y1: 128,
        ways: [
          [[-14, 101], [-14, 127], [-12, 130]],
          [[-7, 101], [-7, 127], [-11, 130]]
        ]
      }],
      checkpoints: [
        { x: 0, y: 0, z: 0 }, { x: 0, y: 30.5, z: 0 }, { x: 0, y: 55.5, z: 0 }, { x: -12, y: 62, z: 0 },
        { x: -12, y: 80, z: 0 }, { x: -12, y: 97.5, z: 0 }, { x: -12, y: 129, z: 0 }, { x: -12, y: 144.4, z: 4.5 },
        { x: -12, y: 171.6, z: 0 }, { x: 7, y: 180.5, z: 0 }, { x: 7, y: 205.5, z: 0 }, { x: 7, y: 225, z: 0 }, { x: 7, y: 248.6, z: 0 }
      ],
      floors, rafts, tiles, lifts,
      liftZone: [144.5, 170], stairs: [...lifts, { x0: -15, x1: -8, y0: 170.4, y1: 175 }],
      // catene di palle di fuoco
      arms: [
        { cx: -2.3, cy: 11, len: 3.6, om: 2.6, ph: 0.3, double: false },
        { cx: 2.3, cy: 17.5, len: 3.8, om: -2.9, ph: 2.2, double: false },
        { cx: 0, cy: 25, len: 4.7, om: 2.1, ph: 1.1, double: true },
        { cx: -4, cy: 176, len: 2.9, om: 3, ph: 0, double: true },
        { cx: 3, cy: 176, len: 2.9, om: -3.2, ph: 1.5, double: true },
        { cx: 7, cy: 258, len: 3.9, om: 2.3, ph: 0.8, double: true }
      ].map((a) => ({ ...a, kind: "fuoco" })),
      // forconi dal muro
      rams: [
        { x: -0.6, wall: 64.6, reach: 5.4, w: 1.8, period: 2.1, phase: 0.6 },
        { x: -3.8, wall: 64.6, reach: 5.4, w: 1.8, period: 1.9, phase: 0.1 },
        { x: -6.9, wall: 64.6, reach: 5.4, w: 1.8, period: 2.2, phase: 0.45 }
      ].map((r) => ({ ...r, kind: "forcone" })),
      // onde di lava (vanno saltate) e palle infuocate
      logs: [
        { x: -12, w: 7, from: 95, to: 66, speed: 7, gap: 10.5, offset: 0, kind: "onda" },
        { x: 7, w: 8, from: 272, to: 251, speed: 6.5, gap: 9.5, offset: 3, kind: "onda" },
        { x: -13.8, w: 2.3, from: 145, to: 131.8, speed: 7, gap: 10, offset: 0, kind: "brace" },
        { x: -10.2, w: 2.3, from: 145, to: 131.8, speed: 5.6, gap: 8.5, offset: 3, kind: "brace" }
      ],
      // getti di fiamme
      spikes: [
        { x0: -15.5, x1: -12, y0: 72, y1: 74, phase: 0 }, { x0: -12, x1: -8.5, y0: 80.5, y1: 82.5, phase: 0.5 },
        { x0: -15.5, x1: -12, y0: 88, y1: 90, phase: 0.25 }
      ].map((q) => ({ ...q, period: 1.8, kind: "fiamme" })),
      hammers: [106, 113, 120.5].map((y, i) => ({ x: -7, y, top: 6.4, len: 5.7, swing: 0.72, om: 2.3 + (i % 2) * 0.3, ph: i * 1.9, kind: "chiodata" })),
      // diavoletti
      lions: [
        { x: 7, y: 185, dir: 1, speed: 6, offset: 0, span: 18, n: 2, kind: "diavolo" },
        { x: 7, y: 190.5, dir: -1, speed: 7.4, offset: 5, span: 18, n: 2, kind: "diavolo" },
        { x: 7, y: 196, dir: 1, speed: 8.6, offset: 11, span: 20, n: 3, kind: "diavolo" },
        { x: 7, y: 201, dir: -1, speed: 6.4, offset: 2, span: 15, n: 2, kind: "diavolo" }
      ],
      jumpers: [{ x: 0, y: 56, span: 10, period: 1.9, phase: 0, kind: "lapillo" }, { x: 7, y: 248.6, span: 11, period: 2.1, phase: 0.5, kind: "lapillo" }],
      boulders: [
        { x0: -5, x1: 5, y0: 7, y1: 29, period: 1, offset: 0.4, seed: 9 },
        { x0: 3, x1: 11, y0: 181, y1: 203, period: 1.1, offset: 0.9, seed: 21 },
        { x0: -15.5, x1: -8.5, y0: 66, y1: 95, period: 1.6, offset: 0.2, seed: 37 }
      ].map((q) => ({ ...q, kind: "meteora" })),
      doors: shuffleDoors([doorRow(210, 2, 2), doorRow(215.5, 2, 1), doorRow(221, 2, 1)]),
      walls: [
        { y0: -4, y1: 29, x0: -4.75, x1: 4.75 },
        { y0: 207, y1: 223, x0: 2.25, x1: 11.75 }
      ],
      arrows: [
        { x: -0.6, y: 60.5, dx: -1, dy: 0 }, { x: -12, y: 62.5, dx: 0, dy: 1 }, { x: -14, y: 98, dx: 0, dy: 1 },
        { x: -7, y: 98, dx: 0, dy: 1 }, { x: -11, y: 176, dx: 1, dy: 0 }, { x: 7, y: 176.5, dx: 0, dy: 1 }
      ],
      water: [],
      bare: [[54, 68], [168, 182]],
      emperor: null
    });
  }

  M.LIST.push(
    { id: "valla", name: "VALLÀ", make: valla },
    { id: "vedelago", name: "VEDELAGO", make: vedelago },
    { id: "riese", name: "RIESE", make: riese }
  );
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})(typeof window !== "undefined" ? window : globalThis);
