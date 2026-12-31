// ==========================================
// EXTRA/JACKERS_MAPPE.JS - Time Jackers: la chiesa col laboratorio e la fabbrica abbandonata
// Ogni stanza è un rettangolo [x, y, larghezza, altezza] in caselle; tutto il resto è muro.
// Porte, scale, postazioni e punti di comparsa sono caselle. "props" = arredi solidi:
// quelli bassi fermano chi cammina ma non i proiettili, quelli alti fermano tutto.
// Nella fabbrica gli arredi bassi sono RIPARI: fermano i colpi, ma chi ci sta attaccato ci spara sopra.
// Qui non c'è grafica: si può provare anche senza schermo.
// ==========================================
(function (root) {
  // ----------------------------------------
  // 1. ARREDI
  // ----------------------------------------
  const LOW = 2;
  const TALL = 3;
  const COVER = 4;
  const PROPS = {
    panca: LOW, altare: LOW, cassa: LOW, tavolo: LOW, scrivania: LOW, divano: LOW, vaso: LOW, banco: LOW, macerie: LOW, auto: LOW,
    colonna: TALL, armadio: TALL, confessionale: TALL, scaffale: TALL, barile: LOW, caldaia: TALL, distributore: TALL, pianta: LOW,
    statua: TALL, candele: LOW, fiori: LOW, acquasantiera: LOW, campana: TALL,
    alambicco: LOW, bidone: LOW, bilancia: LOW, sacchi: LOW, bombola: LOW, pressa: TALL, centrifuga: TALL, essiccatoio: TALL,
    sabbia: LOW, barriera: LOW, pallet: LOW, copertoni: LOW, lamiera: LOW, fusto: LOW, bobina: LOW, nastro: LOW,
    macchinario: TALL, quadro: TALL, cisterna: TALL, sfiato: TALL
  };

  // Ripari che si rompono: quanti danni reggono (gli altri sono eterni)
  const BREAK = { sabbia: 190, cassa: 90, pallet: 70, lamiera: 130, fusto: 22 };
  // Lettere usate nelle piante disegnate ("plan")
  const LEGEND = {
    s: "sabbia", b: "barriera", c: "cassa", p: "pallet", g: "copertoni", l: "lamiera", f: "fusto", o: "bobina", n: "nastro",
    A: "auto", T: "tavolo", W: "scrivania", m: "macerie", M: "macchinario", Q: "quadro", K: "cisterna", V: "sfiato",
    C: "colonna", S: "scaffale", D: "distributore"
  };

  // ----------------------------------------
  // 2. LA CHIESA (piano 0) E IL LABORATORIO (piano -1)
  // ----------------------------------------
  const chiesa = {
    id: "chiesa", size: [36, 24],
    floors: [
      {
        floorIndex: 0, name: "Chiesa",
        rooms: [
          { id: "sagrato", name: "SAGRATO", rect: [1, 17, 34, 6], dark: false },
          { id: "navata", name: "NAVATA", rect: [12, 5, 12, 11], dark: true },
          { id: "altare", name: "ALTARE", rect: [12, 1, 12, 3], dark: true },
          { id: "sacrestia", name: "SACRESTIA", rect: [1, 1, 10, 7], dark: true },
          { id: "canonica", name: "CANONICA", rect: [1, 9, 10, 7], dark: true },
          { id: "cappella", name: "CAPPELLA", rect: [25, 1, 10, 7], dark: true },
          { id: "campanile", name: "CAMPANILE", rect: [25, 9, 10, 7], dark: true }
        ],
        doors: [
          [17, 16], [18, 16], [5, 16], [30, 16], [17, 4], [18, 4], [11, 2], [11, 12],
          [24, 2], [24, 12], [5, 8], [30, 8]
        ],
        props: [
          // navata: banchi ai lati della passatoia e quattro colonne
          ["panca", 13, 7], ["panca", 14, 7], ["panca", 15, 7], ["panca", 20, 7], ["panca", 21, 7], ["panca", 22, 7],
          ["panca", 13, 10], ["panca", 14, 10], ["panca", 15, 10], ["panca", 20, 10], ["panca", 21, 10], ["panca", 22, 10],
          ["panca", 14, 13], ["panca", 15, 13], ["panca", 20, 13], ["panca", 21, 13],
          ["colonna", 16, 5], ["colonna", 19, 5], ["colonna", 16, 15], ["colonna", 19, 15],
          ["altare", 16, 1], ["altare", 17, 1], ["altare", 18, 1], ["altare", 19, 1],
          ["armadio", 7, 1], ["armadio", 9, 1], ["cassa", 1, 6], ["tavolo", 6, 5], ["tavolo", 7, 5],
          ["scrivania", 3, 11], ["scrivania", 4, 11], ["armadio", 1, 9], ["divano", 7, 14], ["divano", 8, 14],
          ["confessionale", 26, 1], ["confessionale", 28, 1], ["confessionale", 5, 1], ["panca", 28, 5], ["panca", 29, 5],
          ["cassa", 33, 9], ["cassa", 32, 9], ["barile", 26, 14], ["colonna", 29, 12],
          ["macerie", 8, 18], ["macerie", 27, 21], ["colonna", 13, 21], ["colonna", 22, 21], ["cassa", 2, 22], ["cassa", 33, 22],
          // statue, candele e fiori
          ["statua", 12, 7], ["statua", 23, 7], ["statua", 12, 14], ["statua", 23, 14], ["statua", 12, 1], ["statua", 23, 1], ["statua", 1, 1],
          ["statua", 30, 1], ["statua", 15, 17], ["statua", 20, 17], ["statua", 9, 22], ["statua", 26, 22],
          ["acquasantiera", 14, 15], ["acquasantiera", 21, 15], ["candele", 15, 1], ["candele", 20, 1], ["candele", 34, 7], ["candele", 10, 1],
          ["fiori", 22, 1], ["fiori", 10, 7], ["fiori", 10, 15], ["fiori", 25, 5], ["fiori", 16, 17], ["fiori", 19, 17], ["campana", 31, 12]
        ],
        // appesi ai muri: non bloccano nessuno
        decor: [
          ["quadro", 13, 4, 0], ["quadro", 15, 4, 1], ["quadro", 20, 4, 2], ["quadro", 22, 4, 3], ["rosone", 14, 0], ["quadro", 13, 0, 4], ["quadro", 22, 0, 0], ["rosone", 21, 0],
          ["quadro", 3, 0, 1], ["quadro", 8, 0, 3], ["quadro", 3, 8, 4], ["quadro", 8, 8, 2], ["quadro", 31, 0, 0], ["quadro", 33, 0, 1], ["quadro", 27, 8, 3], ["quadro", 33, 8, 2],
          ["quadro", 9, 16, 1], ["rosone", 13, 16], ["rosone", 22, 16], ["quadro", 26, 16, 4]
        ]
      },
      {
        floorIndex: -1, name: "Laboratorio",
        rooms: [
          { id: "cripta", name: "CRIPTA", rect: [1, 1, 10, 7], dark: true },
          { id: "erba", name: "ERBA", rect: [1, 9, 10, 14], dark: true },
          { id: "corridoio", name: "CORRIDOIO", rect: [12, 1, 12, 10], dark: true },
          { id: "magazzino", name: "MAGAZZINO", rect: [12, 12, 12, 11], dark: true },
          { id: "cocaina", name: "COCAINA", rect: [25, 9, 10, 14], dark: true },
          { id: "caldaia", name: "CALDAIA", rect: [25, 1, 10, 7], dark: true }
        ],
        doors: [[11, 4], [5, 8], [11, 17], [17, 11], [18, 11], [24, 4], [30, 8], [24, 17]],
        props: [
          ["colonna", 6, 3], ["barile", 1, 6], ["cassa", 9, 6],
          ["colonna", 15, 4], ["colonna", 20, 4], ["cassa", 14, 8], ["cassa", 15, 8], ["barile", 21, 8],
          ["scaffale", 14, 15], ["scaffale", 14, 16], ["scaffale", 21, 15], ["scaffale", 21, 16], ["cassa", 17, 18], ["cassa", 18, 18],
          ["barile", 12, 21], ["barile", 23, 21],
          ["caldaia", 28, 1], ["caldaia", 29, 1], ["barile", 34, 6], ["barile", 26, 6],
          // attrezzatura lungo i muri (le postazioni vere sono tutte in "loot")
          ["essiccatoio", 10, 11], ["essiccatoio", 10, 12], ["bidone", 10, 9], ["sacchi", 10, 22], ["bilancia", 1, 17], ["bombola", 1, 20],
          ["alambicco", 25, 10], ["alambicco", 25, 11], ["alambicco", 34, 12], ["alambicco", 34, 13], ["pressa", 25, 14], ["centrifuga", 25, 20],
          ["sacchi", 28, 22], ["sacchi", 29, 22], ["bilancia", 34, 18], ["bidone", 25, 22], ["bidone", 34, 11], ["bombola", 34, 9],
          ["alambicco", 12, 7], ["alambicco", 23, 6], ["bidone", 23, 10], ["bidone", 12, 10], ["bombola", 23, 1],
          ["sacchi", 15, 22], ["sacchi", 16, 22], ["bilancia", 20, 12], ["pressa", 12, 13], ["centrifuga", 23, 16],
          ["bombola", 34, 1], ["bidone", 33, 1], ["alambicco", 25, 5], ["statua", 1, 1], ["statua", 10, 1], ["candele", 10, 7]
        ],
        decor: [
          ["ventola", 7, 8], ["pannello", 9, 8], ["monitor", 31, 8], ["monitor", 32, 8], ["lavagna", 34, 8],
          ["tubi", 13, 0], ["tubi", 14, 0], ["pannello", 16, 0], ["pericolo", 18, 0], ["ventola", 20, 0], ["tubi", 22, 0], ["tubi", 23, 0],
          ["lavagna", 13, 11], ["pannello", 15, 11], ["pericolo", 20, 11], ["monitor", 22, 11],
          ["tubi", 26, 0], ["tubi", 27, 0], ["ventola", 31, 0], ["pannello", 32, 0], ["quadro", 5, 0, 0], ["quadro", 8, 0, 4]
        ]
      }
    ],
    stairs: [
      { id: "botola", label: "BOTOLA", a: [0, 3, 3], b: [-1, 3, 3] },
      { id: "scala", label: "SCALA", a: [0, 32, 3], b: [-1, 32, 3] }
    ],
    loot: [
      { type: "erba", floorIndex: -1, at: [[3, 12], [8, 12], [3, 16], [8, 16], [3, 20], [8, 20], [5, 14], [6, 14], [5, 18], [6, 18]] },
      { type: "cocaina", floorIndex: -1, at: [[27, 12], [32, 12], [29, 14], [30, 14], [30, 16], [27, 18], [32, 18], [30, 20]] }
    ],
    tiramisu: [
      [0, 14, 2], [0, 3, 14], [0, 33, 14], [0, 4, 20], [0, 31, 20], [0, 18, 9], [0, 5, 3], [0, 33, 6], [0, 18, 18], [0, 9, 10],
      [-1, 18, 3], [-1, 14, 20], [-1, 21, 20], [-1, 2, 10], [-1, 9, 21], [-1, 33, 10], [-1, 26, 21], [-1, 8, 5], [-1, 27, 4]
    ],
    // quanti Tiramisù ci sono sempre su ogni piano
    tiramisuCount: { 0: 6, "-1": 6 },
    // confessionali: qui si mettono i soldi al sicuro
    booths: [[0, 26, 1], [0, 28, 1], [0, 5, 1]],
    // Acqua santa da raccogliere, e quanta ce n'è sempre su ogni piano
    holy: [
      [0, 15, 2], [0, 21, 2], [0, 9, 4], [0, 33, 2], [0, 6, 10], [0, 29, 14], [0, 12, 21], [0, 24, 18],
      [-1, 5, 2], [-1, 32, 2], [-1, 13, 5], [-1, 22, 9], [-1, 19, 14], [-1, 7, 10], [-1, 33, 21], [-1, 26, 10]
    ],
    holyCount: { 0: 3, "-1": 3 },
    spawn: {
      boss: [[-1, 17, 14], [-1, 17, 2], [-1, 30, 10], [-1, 5, 21]],
      players: [[0, 18, 20], [0, 14, 19], [0, 21, 19], [0, 10, 19], [0, 25, 19], [0, 6, 19], [0, 30, 19]],
      hidden: [
        [0, 8, 2], [0, 27, 3], [0, 2, 10], [0, 33, 10], [0, 13, 1], [0, 26, 12],
        [-1, 13, 21], [-1, 22, 13], [-1, 9, 2], [-1, 1, 14], [-1, 34, 15]
      ],
      grates: [[-1, 1, 22], [-1, 34, 22], [-1, 12, 1], [-1, 18, 22]],
      // da dove rientrano i Cristiani al piano di sopra
      church: [
        [0, 1, 18], [0, 34, 18], [0, 1, 14], [0, 34, 14], [0, 12, 5], [0, 23, 5], [0, 14, 22], [0, 21, 22], [0, 6, 22], [0, 30, 22], [0, 2, 7], [0, 27, 7]
      ],
      patrol: [
        [[0, 14, 6], [0, 21, 6], [0, 21, 14], [0, 14, 14]],
        [[-1, 14, 2], [-1, 21, 2], [-1, 18, 14], [-1, 13, 18]],
        [[0, 32, 18], [0, 3, 18]],
        [[-1, 2, 13], [-1, 9, 13], [-1, 9, 19], [-1, 2, 19]],
        [[0, 9, 13], [0, 2, 13], [0, 5, 6], [0, 9, 6]],
        [[-1, 26, 13], [-1, 33, 13], [-1, 33, 19], [-1, 26, 19]]
      ]
    }
  };

  // ----------------------------------------
  // 3. LA FABBRICA ABBANDONATA (tre piani), attrezzata per combattere
  // ----------------------------------------
  const palazzo = {
    id: "palazzo", size: [30, 20], cover: true,
    floors: [
      {
        floorIndex: 0, name: "Piano terra",
        rooms: [
          { id: "portineria", name: "GUARDIOLA", rect: [1, 1, 8, 9] },
          { id: "garage", name: "CARICO MERCI", rect: [10, 1, 11, 9] },
          { id: "cantina", name: "DEPOSITO", rect: [22, 1, 7, 9] },
          { id: "atrio", name: "CAPANNONE", rect: [1, 11, 28, 8] }
        ],
        doors: [[4, 10], [5, 10], [15, 10], [16, 10], [25, 10], [9, 5], [21, 5]],
        // # muro, . pavimento, lettere = vedi LEGEND
        plan: [
          "##############################",
          "#cc.....D#gg......oMf#......K#",
          "#........#.........M.#......K#",
          "#....WW..#Q.AA...s...#..SS...#",
          "#........#........f..#.......#",
          "#......................l...f.#",
          "#....sss.#...........#..ss...#",
          "#........#....ss.AA..#.......#",
          "#Q.....cg#p.bb......M#.....cc#",
          "#........#...........#.......#",
          "####..#########..########.####",
          "#................l..........c#",
          "#...s.....ss........f..p.....#",
          "#...s..C......C......C..s....#",
          "#.....................b.s....#",
          "#........f..c...g.....b......#",
          "#.g....C......C...ss.C.......#",
          "#.........ss.................#",
          "#c.m.........p..o......m.....#",
          "##############################"
        ],
        decor: [
          ["rastrelliera", 6, 0], ["pericolo", 2, 0], ["pannello", 12, 0], ["tubi", 14, 0], ["tubi", 15, 0], ["tubi", 16, 0], ["ventola", 19, 0],
          ["graffito", 24, 0, 0], ["ventola", 26, 0], ["graffito", 2, 10, 1], ["bersaglio", 7, 10], ["rete", 11, 10], ["rete", 12, 10], ["graffito", 18, 10, 2],
          ["pericolo", 20, 10], ["tubi", 22, 10], ["tubi", 23, 10], ["bersaglio", 27, 10]
        ],
        marks: [
          ["strisce", 4, 11], ["strisce", 5, 11], ["strisce", 15, 11], ["strisce", 16, 11], ["strisce", 25, 11], ["olio", 13, 5], ["olio", 19, 5], ["olio", 19, 14],
          ["bossoli", 11, 13], ["bossoli", 5, 12], ["bossoli", 18, 17], ["bossoli", 24, 7], ["crepa", 9, 12], ["crepa", 15, 17], ["crepa", 26, 14], ["lettera", 12, 16, 0],
          ["vetri", 2, 15], ["vetri", 27, 11], ["freccia", 22, 12], ["bossoli", 6, 5]
        ],
        lamps: [[4.5, 5], [15.5, 5], [25.5, 5], [6, 14.5], [15, 14.5], [24, 15]]
      },
      {
        floorIndex: 1, name: "Reparto",
        rooms: [
          { id: "ufficio", name: "CONTROLLO", rect: [1, 1, 9, 6] },
          { id: "riunioni", name: "SALA MAPPE", rect: [11, 1, 8, 6] },
          { id: "mensa", name: "MENSA", rect: [20, 1, 9, 6] },
          { id: "piano", name: "CORRIDOIO", rect: [1, 8, 28, 4] },
          { id: "openspace", name: "OFFICINA", rect: [1, 13, 13, 6] },
          { id: "archivio", name: "MAGAZZINO", rect: [15, 13, 14, 6] }
        ],
        doors: [[5, 7], [14, 7], [15, 7], [24, 7], [6, 12], [21, 12], [22, 12], [14, 16], [10, 3], [19, 3]],
        // # muro, . pavimento, lettere = vedi LEGEND
        plan: [
          "##############################",
          "#c.......Q#......QQ#.........#",
          "#.....WW..#........#.........#",
          "#.............TT.............#",
          "#.........#........#..TT.....#",
          "#.....ss..#.....ss.#c....ss.D#",
          "#........Q#f.......#c.......D#",
          "#####.########..########.#####",
          "#c.........b.......l........c#",
          "#......s...b.......l.....s...#",
          "#......s........s...o....s...#",
          "#g.......f......s...........m#",
          "######.##############..#######",
          "#.c..........Q#.cs..p....b..f#",
          "#......MM.....#..........b...#",
          "#.........s...#..SSS.........#",
          "#.........s.f................#",
          "#.....nnn....p#..SS....ss....#",
          "#o............#..............#",
          "##############################"
        ],
        decor: [
          ["monitor", 4, 0], ["monitor", 5, 0], ["lavagna", 7, 0], ["pannello", 12, 0], ["mappa", 14, 0], ["mappa", 15, 0], ["bersaglio", 21, 0], ["graffito", 23, 0, 1], ["ventola", 26, 0],
          ["pericolo", 3, 7], ["graffito", 9, 7, 2], ["rastrelliera", 17, 7], ["tubi", 21, 7], ["tubi", 22, 7], ["bersaglio", 27, 7],
          ["rastrelliera", 3, 12], ["pannello", 8, 12], ["tubi", 11, 12], ["graffito", 18, 12, 0], ["rete", 24, 12], ["rete", 25, 12], ["pericolo", 28, 12]
        ],
        marks: [
          ["strisce", 5, 8], ["strisce", 14, 8], ["strisce", 15, 8], ["strisce", 24, 8], ["strisce", 6, 11], ["strisce", 21, 11], ["strisce", 22, 11], ["olio", 9, 16], ["olio", 5, 15],
          ["bossoli", 8, 10], ["bossoli", 15, 10], ["bossoli", 17, 4], ["bossoli", 24, 16], ["crepa", 12, 10], ["crepa", 26, 9], ["crepa", 4, 5],
          ["lettera", 18, 9, 1], ["vetri", 13, 2], ["vetri", 23, 2], ["freccia", 3, 9], ["bossoli", 11, 15]
        ],
        lamps: [[5, 4], [15, 4], [24.5, 4], [6, 10], [17.5, 10], [26, 10], [7, 16], [21, 16]]
      },
      {
        floorIndex: 2, name: "Tetto",
        rooms: [
          { id: "terrazza", name: "TETTO", rect: [1, 1, 14, 18] },
          { id: "loft", name: "BASE", rect: [16, 1, 13, 9] },
          { id: "serra", name: "CISTERNE", rect: [16, 11, 13, 8] }
        ],
        doors: [[15, 4], [15, 5], [15, 15], [22, 10], [23, 10]],
        // # muro, . pavimento, lettere = vedi LEGEND
        plan: [
          "##############################",
          "#............f.#.QQ.........f#",
          "#.......pp.....#.............#",
          "#..............#...s.........#",
          "#..bb..............s..TT.....#",
          "#...........................p#",
          "#l...ss..ss.o..#........ss...#",
          "#..............#.............#",
          "#..............#....cc..S....#",
          "#f.............#.m...........#",
          "#....ss..ss....#######..######",
          "#..............#f............#",
          "#cl.........V..#.........b...#",
          "#.....V.b......#..KK..ss.....#",
          "#.......b......#.............#",
          "#............................#",
          "#..............#....ss...KK.o#",
          "#......gg....c.#.............#",
          "#....m......cc.#............f#",
          "##############################"
        ],
        decor: [
          ["tubi", 4, 0], ["tubi", 5, 0], ["graffito", 7, 0, 2], ["pericolo", 11, 0], ["rastrelliera", 20, 0], ["mappa", 22, 0], ["mappa", 23, 0], ["ventola", 27, 0],
          ["tubi", 17, 10], ["tubi", 18, 10], ["pannello", 20, 10], ["pericolo", 25, 10], ["graffito", 27, 10, 0]
        ],
        marks: [
          ["piazzola", 7, 8], ["strisce", 14, 4], ["strisce", 14, 5], ["strisce", 14, 15], ["strisce", 22, 11], ["strisce", 23, 11], ["crepa", 11, 13], ["crepa", 3, 7],
          ["bossoli", 5, 7], ["bossoli", 10, 9], ["bossoli", 20, 3], ["bossoli", 21, 15], ["olio", 19, 14], ["olio", 24, 17], ["vetri", 12, 5], ["vetri", 18, 5], ["lettera", 9, 15, 2],
          ["freccia", 21, 12], ["crepa", 27, 14]
        ],
        lamps: [[4, 14], [12, 7], [20, 6], [26, 6], [20, 15], [26, 14]]
      }
    ],
    stairs: [
      { id: "nord1", label: "SCALE", a: [0, 3, 3], b: [1, 3, 3] },
      { id: "sud1", label: "SCALE", a: [0, 26, 16], b: [1, 26, 16] },
      { id: "nord2", label: "SCALE", a: [1, 26, 3], b: [2, 26, 3] },
      { id: "sud2", label: "SCALE", a: [1, 3, 16], b: [2, 3, 16] }
    ],
    loot: [],
    tiramisu: [
      [0, 15, 5], [0, 23, 8], [0, 18, 14], [0, 2, 9], [0, 27, 13],
      [1, 12, 2], [1, 13, 10], [1, 20, 17], [1, 3, 14], [1, 27, 2],
      [2, 12, 9], [2, 18, 7], [2, 22, 15], [2, 2, 15], [2, 27, 2]
    ],
    tiramisuCount: { 0: 3, 1: 3, 2: 3 },
    spawn: {
      players: [
        [0, 2, 6], [0, 11, 6], [0, 23, 1], [0, 2, 13], [0, 17, 13], [0, 28, 17],
        [1, 2, 5], [1, 12, 5], [1, 21, 2], [1, 3, 10], [1, 23, 9], [1, 12, 18], [1, 28, 18],
        [2, 2, 2], [2, 12, 3], [2, 2, 18], [2, 11, 15], [2, 27, 8], [2, 17, 18], [2, 28, 12]
      ]
    }
  };

  // ----------------------------------------
  // 4. GRIGLIE (da rettangoli a caselle)
  // ----------------------------------------
  // cells: 0 = si cammina, 1 = muro, 2 = arredo basso, 3 = arredo alto
  function build(def) {
    const [w, h] = def.size;
    const map = { def, w, h, floors: {}, order: def.floors.map((f) => f.floorIndex), stairs: {} };
    def.floors.forEach((fl) => {
      const cells = new Uint8Array(w * h).fill(1);
      const room = new Int8Array(w * h).fill(-1);
      const at = (x, y) => y * w + x;
      fl.rooms.forEach((r, i) => {
        const [rx, ry, rw, rh] = r.rect;
        for (let y = ry; y < ry + rh; y++) {
          for (let x = rx; x < rx + rw; x++) {
            cells[at(x, y)] = 0;
            room[at(x, y)] = i;
          }
        }
      });
      fl.doors.forEach(([x, y]) => { cells[at(x, y)] = 0; });
      const props = fl.props || [];
      if (fl.plan) fl.plan.forEach((row, y) => [...row].forEach((k, x) => { if (LEGEND[k]) props.push([LEGEND[k], x, y]); }));
      fl.props = props;
      fl.plan = null; // la pianta si legge una volta sola
      props.forEach(([kind, x, y]) => { cells[at(x, y)] = def.cover && PROPS[kind] === LOW ? COVER : PROPS[kind]; });
      map.floors[fl.floorIndex] = { index: fl.floorIndex, name: fl.name, rooms: fl.rooms, doors: fl.doors, props: fl.props, decor: fl.decor || [], marks: fl.marks || [], lamps: fl.lamps || [], cells, room };
    });
    // Ripari che si possono rompere
    map.covers = [];
    if (def.cover) {
      map.order.forEach((f) => map.floors[f].props.forEach(([kind, x, y]) => {
        if (BREAK[kind]) map.covers.push({ kind, f, cx: x, cy: y, x: x + 0.5, y: y + 0.5, hp: BREAK[kind], max: BREAK[kind], down: 0, shake: 0 });
      }));
    }
    // Le postazioni sono arredi bassi: ci si ferma accanto
    map.stations = [];
    def.loot.forEach((l) => l.at.forEach(([x, y]) => {
      map.floors[l.floorIndex].cells[y * w + x] = LOW;
      map.stations.push({ type: l.type, f: l.floorIndex, x: x + 0.5, y: y + 0.5 });
    }));
    map.booths = (def.booths || []).map(([f, x, y]) => ({ type: "confessione", f, x: x + 0.5, y: y + 0.5 }));
    def.stairs.forEach((s) => {
      map.stairs[s.a.join()] = { to: s.b, label: s.label };
      map.stairs[s.b.join()] = { to: s.a, label: s.label };
    });
    return map;
  }

  root.JACKERS_MAPPE = { chiesa, palazzo, build, PROPS, BREAK, LOW, TALL, COVER };
})(typeof window !== "undefined" ? window : globalThis);
