// ==========================================
// 1. NICK E I 6 AMICI RECLUTABILI (Personalizzati!)
// ==========================================
const NICK_PROFILE = {
  id: "nick",
  name: "Nick",
  shirtColor: "#262b36",
  hairColor: "#261f1b",
  hairStyle: "messy_fringe",
  skinColor: "#ffcdb2",
  beard: "none",
  glasses: "none",
  hat: "none",
  build: "normal",
  hOff: 0,
  outfit: "tshirt",
  pantsColor: "#171921",
  shoeColor: "#e9ecef"
};

const FRIENDS_DB = {
  pippo: {
    id: "pippo", name: "Pippo",
    shirtColor: "#2bb3ff", hairColor: "#2b211b", hairStyle: "fringe_short",
    skinColor: "#ffcdb2", beard: "light", glasses: "dark", hat: "none",
    build: "very_slim", hOff: -1,
    outfit: "tshirt", pantsColor: "#5c636a", shoeColor: "#f1f3f5"
  },
  cri: {
    id: "cri", name: "Cri",
    shirtColor: "#23252e", hairColor: "#1b1817", hairStyle: "curly_fade",
    skinColor: "#ffcdb2", beard: "none", glasses: "none", hat: "none",
    build: "muscular", hOff: 0,
    outfit: "shirt", pantsColor: "#3a3f4b", shoeColor: "#141418",
    chain: true
  },
  face: {
    id: "face", name: "Face",
    shirtColor: "#f15bb5", hairColor: "#171414", hairStyle: "afro_curls",
    skinColor: "#ffcdb2", beard: "none", glasses: "none", hat: "cap_curls",
    build: "very_slim", hOff: 1,
    outfit: "shirt", pantsColor: "#1c2541", shoeColor: "#141418"
  },
  ema: {
    id: "ema", name: "Ema",
    shirtColor: "#18b882", hairColor: "#6b4e37", hairStyle: "wavy_light",
    skinColor: "#ffcdb2", beard: "full", glasses: "thin", hat: "none",
    build: "chubby", hOff: -1,
    outfit: "tshirt", pantsColor: "#1f2229", shoeColor: "#e9ecef",
    pocketWatch: true
  },
  albi: {
    id: "albi", name: "Albi",
    shirtColor: "#ff8c1a", hairColor: "#201917", hairStyle: "fringe_dark",
    skinColor: "#ffe2cf", beard: "none", glasses: "dark", hat: "none",
    build: "slim", hOff: -1,
    outfit: "tshirt", pantsColor: "#1f2229", shoeColor: "#ffffff"
  },
  crose: {
    id: "crose", name: "Crose",
    shirtColor: "#8b44e8", hairColor: "#161418", hairStyle: "curtain",
    skinColor: "#dfa07c", beard: "light", glasses: "thick", hat: "none",
    build: "muscular", hOff: -2,
    outfit: "shirt", pantsColor: "#22242d", shoeColor: "#141418"
  }
};

const ITEMS_DB = {};

// ==========================================
// 3. LEGENDA CARATTERI PER LE MAPPE
//    ESTERNI VALLÀ:
//    . = Erba bassa               E = Erba alta Pokémon
//    , = Strada asfaltata         d = Stradina sterrata
//    Q = Piazza / Dehor           p = Spiazzo di cemento
//    b = Campo da basket "Noi"    S = Campo da calcio
//    t = Alberello parchetto (X)  Y = Tavolino esterno (X)
//    m = Distributore sigarette/Kinder Bueno (X)
//    # = Albero grande (X)        G = Rete campo sportivo (X)
//    F = Fontana (X)              C = Chiesa muro esterno (X)
//    W = Acqua / Oasi (X)         T = Tetto rosso (X)
//    B = Tetto blu Bar (X)        U = Tetto ocra (X)
//    M = Muro casa (X)            P = Porta aperta (portale)
//    D = Porta chiusa (X)
//
//    INTERNI & ARREDAMENTO:
//    = = Pavimento interno        q = Tappeto / Passatoia
//    X = Muro interno (X)         Z = Zerbino / Passaggio uscita
//    s = Scale in discesa         u = Scale in salita
//    K = Bancone (X)              n = Scaffale / Macchina caffè (X)
//    k = Tavolino con sedie (X)   L = Letto (X)
//    a = Divano (X)               i = TV / Schermo cinema (X)
//    c = Computer / Scrivania (X) y = Poltrona cinema (X)
//    e = Piano cucina/fornelli(X) w = Lavandino cucina (X)
//    g = Frigorifero (X)          h = Panca Chiesa (X)
//    l = Altare Chiesa (X)        o = Pesi palestra (X)
//    x = Sacco da boxe (X)
//
//    RIESE (INFERNO) & VEDELAGO (FAR WEST):
//    R = Terreno vulcanico        r = Sentiero di cenere
//    ~ = Lava (X)                 f = Fiamma (X)
//    O = Roccia ossidiana (X)     H = Tetto infernale (X)
//    N = Muro infernale (X)
//    V = Sabbia deserto           v = Pista polverosa
//    * = Cactus (X)               ^ = Roccia canyon (X)
//    J = Tetto Far West (X)       I = Muro legno West (X)
//
//    ARENA (COLOSSEO):
//    1 = Muri e gradoni (X)       2 = Sabbia dell'arena
//    3 = Corridoio d'ingresso     4 = Stradina di rocce
//    5 = Lastricato antico del piazzale
//
// (X) = Casella solida su cui non si può camminare
// ==========================================
const SOLID_CHARS = new Set([
  "#", "t", "Y", "m", "W", "T", "B", "U", "M", "D", "C", "A", "F", "G",
  "X", "K", "n", "k", "L", "a", "i", "c", "y", "e", "w", "g", "h", "l", "o", "x",
  "~", "f", "O", "H", "N", "*", "^", "J", "I", "@", "1"
]);

// ==========================================
// 4. MAPPE DEL MONDO, INTERNI E DIALOGHI
// ==========================================
const MAPS = {

  // ----------------------------------------
  // MAPPA 1: VALLÀ (44 x 35)
  // ----------------------------------------
  valla: {
    id: "valla",
    name: "Vallà",
    layout: [
      "##########,,################################", // 00  (2) Riese a x=10,11 (NORD)
      "#..EEEE...,,..EEE..........EEEE...EEEEEEEEE#", // 01
      "#.EEEEE#..,,..EEE..........EEEE...EEEEEEEEE#", // 02
      "#.EEEE....,,...............EEEE....EEEEEEE.#", // 03
      "#..UUUU...,,..TTTT...TTTT..EEEE....EEEEEEE.#", // 04  [11] Albi(3..6) | [7] Ema(14..17) | [8] Pippo(21..24)
      "#..MMMM...,,..MMMM...MMMM.........TTTT.EEE.#", // 05  [9] Casa Crose (34..37)
      "#..MPMM...,,..MPMM...MPMM.........MMMM.EEE.#", // 06  Porte: Albi(4,6), Ema(15,6), Pippo(22,6)
      "#.Y,,,,,,,,,,,,,,,,,,,,,,,,,,,....MPMM.....#", // 07  Tavolino Y (2,7) | Porta Crose(35,7)
      "#..,,,,,,,,,,,,,,,,,,,,,,,,,,,dddddd.......#", // 08  Stradina sterrata -> Crose
      "#.EEEEE...,,.....,,t.......t,,.............#", // 09  [6] Parchetto
      "#.EEEEE...,,.....,,...YYY...,,.............#", // 10  [6] Tavolino 3x2 (22..24, 10..11)
      "#.EEEE....,,.....,,...YYY...,,......TTTT...#", // 11  [10] Nick (36..39)
      "#.EEEE....,,.....,,.t.....t.,,......MMMM...#", // 12
      "#.EE......,,.....,,t.......t,,......MDMM...#", // 13  Porta Nick (37,13)
      "4444444444,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,", // 14  (1) Vedelago a EST (x=43) | Stradina di rocce verso l'Arena a OVEST (x=0)
      "4444444444,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,", // 15
      "#..EEEE...,,...........AFF..,,.....EEEEEE..#", // 16  [3] Fontana (24..25, 16..17) + Cima Campanile (23,16)
      "#.EEEEE...,,........CCCAFF..,,.....EEEEEE..#", // 17  Tetto Chiesa (20..22) + Cella Campanile (23,17)
      "#.EEEEE...,,...QQQQQCCCA....,,....EEEEEEE..#", // 18  [2] Piazza | [1] Facciata Chiesa + Orologio Campanile
      "#.EEEEE...,,...QQQQQCPCA....,,...##..EEE...#", // 19  Porta Chiesa (21,19) + Base Campanile (23,19)
      "#.EEEEE...,,...QQQQQQQQQ....,,.......EEE...#", // 20  Piazza + Sagrato davanti alla Chiesa
      "#.EEEE....,,,,,,,,,,,,,,,,,,,,......EEEEE..#", // 21
      "#.EEEE....,,,,,,,,,,,,,,,,,,,,......EEEEE..#", // 22
      "#.BBBBQQQ.,,..UUUU..bbbbbbbb,,.....EEEEEE..#", // 23  [5] Diego (2..5) + Dehor (6..8) | [4] Tabacchino (14..17) | Basket "Noi" (20..27)
      "#.MMMMkQk.,,..MMMM..bbbbbbbb,,.....EEEEEE..#", // 24  Tavolini esterni Diego a (6,24) e (8,24)
      "#.MPMMQQQ.,,..MPMMm.bbbbbbbb,,.....EEEEEE..#", // 25  Porte: Diego(3,25) | Tabacchino(15,25) | Dist. m(18,25)
      "#..,,,,,,,,,........bbbbbbbb,,......EEEEE..#", // 26  Collegamento strada -> Bar Diego & Dehor
      "#.........,,,,,,,,,,,,,,,,,,,,......EEEEE..#", // 27
      "#.........,,,,,,,,,,,,,,,,,,,,......EEEEE..#", // 28
      "#.EEEE.....pppppppGGGG..GGGGG......EEEEEE..#", // 29  Spiazzo cemento + Campo calcio
      "#.EEEEE....pppppppGSSSSSSSSSG......EEEEEE..#", // 30
      "#.EEEEE....pppppppSSSSSSSSSSG..###.EEEEEE..#", // 31
      "#..EEE.....pppppppGSSSSSSSSSG......EEEEE...#", // 32
      "#..EEE..##.pppppppGGGGGGGGGGG..##..EEEEE...#", // 33
      "############################################"  // 34
    ],
    portals: [
      { x: 22, y: 6,  toMap: "casa_pippo",       toX: 6, toY: 7,  toDir: "up" },
      { x: 3,  y: 25, toMap: "bar_valla",        toX: 6, toY: 6,  toDir: "up" },
      { x: 15, y: 25, toMap: "tabacchino_valla", toX: 4, toY: 4,  toDir: "up" },
{ x: 21, y: 19, toMap: "chiesa_valla",     toX: 6, toY: 11, toDir: "up" },      { x: 4,  y: 6,  toMap: "casa_albi",        toX: 5, toY: 6,  toDir: "up" },
      { x: 15, y: 6,  toMap: "casa_ema",         toX: 6, toY: 7,  toDir: "up" },
      { x: 35, y: 7,  toMap: "casa_crose",       toX: 2, toY: 6,  toDir: "up" },

      // Uscita OVEST verso il Piazzale dell'Arena (stradina di rocce)
      { x: 0,  y: 14, toMap: "piazzale_arena",   toX: 21, toY: 10, toDir: "left" },
      { x: 0,  y: 15, toMap: "piazzale_arena",   toX: 21, toY: 11, toDir: "left" },

      // (1) Uscita EST verso Vedelago (Far West)
      {
        x: 43, y: 14,
        toMap: "vedelago", toX: 1, toY: 10, toDir: "right",
        checkAccess: (g) => g.hasFriend("pippo"),
        blockedSpeaker: "STRADA PER VEDELAGO",
        blockedLines: ["Cartello: VEDELAGO -> avanti a Est.", "Meglio non uscire da Vallà tutto da solo! Controlla prima cosa sta succedendo in paese."]
      },
      {
        x: 43, y: 15,
        toMap: "vedelago", toX: 1, toY: 11, toDir: "right",
        checkAccess: (g) => g.hasFriend("pippo"),
        blockedSpeaker: "STRADA PER VEDELAGO",
        blockedLines: ["Cartello: VEDELAGO -> avanti a Est.", "Meglio non uscire da Vallà tutto da solo! Controlla prima cosa sta succedendo in paese."]
      },

      // (2) Uscita NORD verso Riese (Inferno)
      {
        x: 10, y: 0,
        toMap: "riese", toX: 13, toY: 20, toDir: "up",
        checkAccess: (g) => g.hasFriend("pippo"),
        blockedSpeaker: "STRADA PER RIESE",
        blockedLines: ["Cartello: RIESE -> proseguendo a Nord.", "Non conviene avventurarsi fuori paese da solo! Indaga prima qui a Vallà."]
      },
      {
        x: 11, y: 0,
        toMap: "riese", toX: 14, toY: 20, toDir: "up",
        checkAccess: (g) => g.hasFriend("pippo"),
        blockedSpeaker: "STRADA PER RIESE",
        blockedLines: ["Cartello: RIESE -> proseguendo a Nord.", "Non conviene avventurarsi fuori paese da solo! Indaga prima qui a Vallà."]
      }
    ],
    entities: [
      {
        id: "cartello_piazza",
        type: "sign",
        x: 17, y: 18,
        interact: (g) => {
          g.say("PIAZZA DI VALLÀ", [
            "Sei nel centro di Vallà! Davanti a te c'è la Chiesa e dietro la Fontana.",
            "A EST (verso casa di Nick) si va a Vedelago. A NORD-OVEST si esce verso Riese.",
            "A SUD ci sono il Bar Diego, il Tabacchino, il campo «Noi» e il Campo Sportivo."
          ]);
        }
      },
      {
        id: "cartello_parchetto",
        type: "sign",
        x: 23, y: 13,
        interact: (g) => {
          g.say("IL PARCHETTO", [
            "Il mitico parchetto di Vallà, tra gli alberelli e il tavolone centrale.",
            "Appena a nord ci sono casa di Pippo e casa di Ema."
          ]);
        }
      },
      // Tavolino 3x2 del Parchetto
      ...[22, 23, 24].flatMap((tx) =>
        [10, 11].map((ty) => ({
          id: `tavolino_parchetto_${tx}_${ty}`,
          type: "invisible",
          x: tx,
          y: ty,
          interact: (g) => {
            g.say("TAVOLINO DEL PARCHETTO", [
              "Il grande tavolino di legno al centro del parchetto!",
              "Ci sono ancora i segni di mille pomeriggi passati a cazzeggiare qui."
            ]);
          }
        }))
      ),
      {
        id: "tavolino_dehor_1",
        type: "invisible",
        x: 6, y: 24,
        interact: (g) => {
          g.say("DEHOR DEL BAR DIEGO", [
            "Un tavolino all'aperto proprio a fianco al Bar Diego. Ottimo per l'aperitivo!"
          ]);
        }
      },
      {
        id: "tavolino_dehor_2",
        type: "invisible",
        x: 8, y: 24,
        interact: (g) => {
          g.say("DEHOR DEL BAR DIEGO", [
            "Tavolino all'ombra fuori dal Bar Diego. Qualcuno ha lasciato un sottobicchiere sul legno."
          ]);
        }
      },
      {
        id: "tavolino_albi_esterno",
        type: "invisible",
        x: 2, y: 7,
        interact: (g) => {
          g.say("TAVOLINO IN FONDO ALLA VIA", [
            "Un tavolino piazzato proprio in fondo alla stradina davanti a casa di Albi.",
            "Ottimo punto di ritrovo all'aperto!"
          ]);
        }
      },
      {
        id: "distributore_tabacchino",
        type: "invisible",
        x: 18, y: 25,
        interact: (g) => {
          g.say("DISTRIBUTORE H24", [
            "Il distributore automatico fuori dal Tabacchino!",
            "Ha dentro di tutto: sigarette nello scomparto in alto e Kinder Bueno White in prima fila!"
          ]);
        }
      },
      {
        id: "cartello_noi",
        type: "sign",
        x: 19, y: 26,
        interact: (g) => {
          g.say("CAMPO DA BASKET «NOI»", [
            "Il mitico campetto da basket «Noi»!",
            "Asfalto caldo, due canestri e sfide infinite sotto il sole di Vallà."
          ]);
        }
      },
      {
        id: "cancello_finale",
        type: "gate",
        x: 23, y: 31,
        interact: (g) => {
          if (g.state.party.length < 6) {
            const mancanti = 6 - g.state.party.length;
            g.say("CAMPO SPORTIVO", [
              "Qui al centro del campo da calcio si sente un'energia assurda...",
              `Il Boss Finale comparirà solo quando sarete tutti e 7! Ti mancano ancora ${mancanti} amici.`
            ]);
          } else {
            g.say("CAMPO SPORTIVO ", [
              "Siete tutti e 7 insieme! Nick, Pippo, Crose, Ema, Albi, Face e Cri!",
              "(Qui costruiremo lo scontro finale col Boss usando il Potere dell'Amicizia!)"
            ]);
          }
        }
      },
      ...[
        { x: 24, y: 16 }, { x: 25, y: 16 },
        { x: 24, y: 17 }, { x: 25, y: 17 }
      ].map((pos, idx) => ({
        id: `fontana_${idx}`,
        type: "invisible",
        x: pos.x,
        y: pos.y,
        interact: (g) => {
          g.say("FONTANA DI VALLÀ", [
            "L'acqua zampilla fresca dietro alla chiesa.",
            "Quest'acqua puzza un po'... mmmhh che strano"
          ]);
        }
      })),
      {
        id: "porta_nick",
        type: "invisible",
        x: 37, y: 13,
        interact: (g) => {
          g.say("CASA DI NICK", [
            "È casa tua (qui a Est)! Ci penseremo più avanti se aprirla, oggi bisogna riunire la compagnia!"
          ]);
        }
      },
      {
        id: "crose_npc",
        type: "npc",
        x: 36, y: 8,
        dir: "left",
        shirtColor: FRIENDS_DB.crose.shirtColor,
        hairColor: FRIENDS_DB.crose.hairColor,
        hairStyle: FRIENDS_DB.crose.hairStyle,
        hidden: (s) => !s.flags.unlock_crose || s.party.includes("crose"),
        interact: (g) => {
          g.say("CROSE", [
            "Bella Nick! Sono qui fuori dalla mia Taverna. Puoi anche entrare a dare un'occhiata!",
            "Appena decidiamo la mia micro-quest dovrai sudare per convincermi!"
          ], () => {
            g.ask("CROSE", "Intanto vuoi testare come ti seguo in fila?", [
              {
                text: "Sì, unisciti ora",
                action: () => {
                  g.recruitFriend("crose");
                  g.say("SISTEMA", ["Crose si è unito alla compagnia!"]);
                }
              },
              {
                text: "Aspetto la quest vera",
                action: () => g.say("CROSE", ["Ci sta, io resto qui!"])
              }
            ]);
          });
        }
      },
      {
        id: "ema_npc",
        type: "npc",
        x: 18, y: 6,
        dir: "down",
        shirtColor: FRIENDS_DB.ema.shirtColor,
        hairColor: FRIENDS_DB.ema.hairColor,
        hairStyle: FRIENDS_DB.ema.hairStyle,
        hidden: (s) => !s.flags.unlock_ema || s.party.includes("ema"),
        interact: (g) => {
          g.say("EMA", [
            "Ehilà Nick! Entra pure a vedere il salone cinema e a salutare Bofur e Neve in casa mia!",
            "Appena inseriamo la mia quest mi aggrego subito!"
          ]);
        }
      },
      {
        id: "albi_npc",
        type: "npc",
        x: 7, y: 6,
        dir: "down",
        shirtColor: FRIENDS_DB.albi.shirtColor,
        hairColor: FRIENDS_DB.albi.hairColor,
        hairStyle: FRIENDS_DB.albi.hairStyle,
       hidden: (s) => !s.flags.unlock_albi || s.party.includes("albi"),
        interact: (g) => {
          g.say("ALBI", [
            "Oh Nick! Sei arrivato fino a casa mia a Ovest!",
            
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 2: CASA DI PIPPO (Piano Terra - Scale 2x2)
  // ----------------------------------------
  casa_pippo: {
    id: "casa_pippo",
    name: "Casa di Pippo",
    layout: [
      "XXXXXXXXXXXXX",
      "X=LL==cc=ss=X",
      "X========ss=X",
      "X===========X",
      "X=aa====kk==X",
      "X=qq====kk==X",
      "X=ii========X",
      "X===========X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 6, y: 8, toMap: "valla", toX: 22, toY: 7, toDir: "down" },
      // Scale 2x2 per scendere alla Pale
      ...[
        { x: 9, y: 1 }, { x: 10, y: 1 },
        { x: 9, y: 2 }, { x: 10, y: 2 }
      ].map((pos) => ({
        x: pos.x,
        y: pos.y,
        toMap: "pale_pippo",
        toX: 8,
        toY: 2,
        toDir: "left"
      }))
    ],
    entities: [
      ...[6, 7].map((cx) => ({
        id: `pc_pippo_${cx}`,
        type: "invisible",
        x: cx,
        y: 1,
        interact: (g) => {
          g.say("PC DI PIPPO", [
            "Sullo schermo c'è aperto Visual Studio Code con la mappa di Vallà...",
            "Sembra che qualcuno stia programmando questo gioco!"
          ]);
        }
      })),
      {
      id: "pippo_npc",
      type: "npc",
      x: 5, y: 2,
      dir: "down",
      shirtColor: FRIENDS_DB.pippo.shirtColor,
      hairColor: FRIENDS_DB.pippo.hairColor,
      hairStyle: FRIENDS_DB.pippo.hairStyle,
      hidden: (s) => !s.flags.unlock_pippo || s.party.includes("pippo"),
      interact: (g) => {
        g.say("PIPPO", ["Ehi Nick!"]);
      }
    }
    ]
  },

  // ----------------------------------------
  // MAPPA 2B: LA PALE (Seminterrato Casa Pippo)
  // ----------------------------------------
  pale_pippo: {
    id: "pale_pippo",
    name: "La Pale (Pippo)",
    layout: [
      "XXXXXXXXXXXXX",
      "X=oo==ii=uu=X",
      "X========uu=X",
      "X=x=========X",
      "X=======aaa=X",
      "X=oo========X",
      "X=======kk==X",
      "X=======kk==X",
      "X===========X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      ...[
        { x: 9, y: 1 }, { x: 10, y: 1 },
        { x: 9, y: 2 }, { x: 10, y: 2 }
      ].map((pos) => ({
        x: pos.x,
        y: pos.y,
        toMap: "casa_pippo",
        toX: 8,
        toY: 2,
        toDir: "left"
      }))
    ],
    entities: [
      {
        id: "sacco_pale",
        type: "invisible",
        x: 2, y: 3,
        interact: (g) => {
          g.say("SACCO DA BOXE", [
            "Un sacco da boxe bello vissuto! Sotto i guantoni c'è scritto «No pain, no gain»."
          ]);
        }
      },
      ...[2, 3].flatMap((ox) =>
        [1, 5].map((oy) => ({
          id: `pesi_pale_${ox}_${oy}`,
          type: "invisible",
          x: ox,
          y: oy,
          interact: (g) => {
            g.say("ANGOLO PESI", [
              "Bilancieri e manubri pronti per l'allenamento. Qui si spinge forte!"
            ]);
          }
        }))
      ),
      ...[8, 9, 10].map((ax) => ({
        id: `divano_pale_${ax}`,
        type: "invisible",
        x: ax,
        y: 4,
        interact: (g) => {
          g.say("ZONA CHILL DELLA PALE", [
            "Dopo due serie di panca ci si butta sul divano davanti alla TV. Equilibrio perfetto!"
          ]);
        }
      }))
    ]
  },

  // ----------------------------------------
  // MAPPA 3: BAR DIEGO [5]
  // ----------------------------------------
  bar_valla: {
    id: "bar_valla",
    name: "Bar Diego",
    layout: [
      "XXXXXXXXXXXXX",
      "X=nnnnnnnnn=X",
      "X===========X",
      "X==KKKKKKK==X",
      "X===========X",
      "X==kk===kk==X",
      "X===========X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 6, y: 7, toMap: "valla", toX: 3, toY: 26, toDir: "down" }
    ],
    entities: [
      
      {
      id: "barista",
      type: "npc",
      x: 6, y: 2,
      dir: "down",
      shirtColor: "#f8f9fa",
      hairColor: "#495057",
      hairStyle: "parted",
      interact: (g) => {
        g.say("DIEGO", [
          "Ehi Nick! Solito caffè o sei passato solo per fare un saluto?",
          "Oggi c'è un silenzio strano in giro per Vallà..."
        ]);
      }
    }
    ]
  },

  // ----------------------------------------
  // MAPPA 4: TABACCHINO [4]
  // ----------------------------------------
  tabacchino_valla: {
    id: "tabacchino_valla",
    name: "Tabacchino",
    layout: [
      "XXXXXXXXX",
      "X=nnnnn=X",
      "X=======X",
      "X==KKK==X",
      "X=======X",
      "X===Z===X",
      "XXXXXXXXX"
    ],
    portals: [
      { x: 4, y: 5, toMap: "valla", toX: 15, toY: 26, toDir: "down" }
    ],
    entities: [
      {
        id: "tabaccaio",
        type: "npc",
        x: 4, y: 2,
        dir: "down",
        shirtColor: "#2a9d8f",
        hairColor: "#2b2d42",
        hairStyle: "parted",
        interact: (g) => {
          g.say("TABACCAIO", [
            "Buongiorno Nick! Cerchi gratta e vinci, ricariche o hai già svaligiato il distributore di Kinder Bueno White fuori?"
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 5: CHIESA DI VALLÀ [1]
  // ----------------------------------------
  chiesa_valla: {
    id: "chiesa_valla",
    name: "Chiesa di Vallà",
    layout: [
      "XXXXXXXXXXXXX",
      "X===========X",
      "X=====l=====X",
      "X=====q=====X",
      "X=hh==q==hh=X",
      "X=====q=====X",
      "X=hh==q==hh=X",
      "X=====q=====X",
      "X=hh==q==hh=X",
      "X=====q=====X",
      "X=hh==q==hh=X",
      "X=====q=====X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
{ x: 6, y: 12, toMap: "valla", toX: 21, toY: 20, toDir: "down" }    ],
    entities: [
      {
        id: "altare_chiesa",
        type: "invisible",
        x: 6, y: 2,
        interact: (g) => {
          g.say("ALTARE", [
            "Le candele tremolano silenziose sotto la croce nella Chiesa di Vallà.",
            
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 6: CASA DI ALBI [11]
  // ----------------------------------------
  casa_albi: {
    id: "casa_albi",
    name: "Casa di Albi",
    layout: [
      "XXXXXXXXXXX",
      "X===iii===X",
      "X===qqq===X",
      "X===aaa===X",
      "X=========X",
      "X=kk====L=X",
      "X=========X",
      "X====Z====X",
      "XXXXXXXXXXX"
    ],
    portals: [
      { x: 5, y: 7, toMap: "valla", toX: 4, toY: 7, toDir: "down" }
    ],
    entities: [
      ...[4, 5, 6].map((tx) => ({
        id: `tv_albi_${tx}`,
        type: "invisible",
        x: tx,
        y: 1,
        interact: (g) => {
          g.say("TV DI ALBI", [
            "Uno schermo gigante acceso davanti al divano! Perfetto per partite e serate film."
          ]);
        }
      }))
    ]
  },

  // ----------------------------------------
  // MAPPA 7: CASA DI EMA - SALONE CINEMA [7]
  // ----------------------------------------
  // ----------------------------------------
  // MAPPA 7: CASA DI EMA - SALONE CINEMA [7]
  // ----------------------------------------
  casa_ema: {
    id: "casa_ema",
    name: "Salone di Ema",
    layout: [
      "XXXXXXXXXXXXX",
      "X===iiiii===X",
      "X==qqqqqqq==X",
      "X==qqqqqqq==X",
      "X==aaaaaaa==X",
      "X========qqqP",
      "X========qqqP",
      "X===========X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 6,  y: 8, toMap: "valla",      toX: 15, toY: 7, toDir: "down" },
      { x: 12, y: 5, toMap: "cucina_ema", toX: 1,  toY: 4, toDir: "right" },
      { x: 12, y: 6, toMap: "cucina_ema", toX: 1,  toY: 5, toDir: "right" }
    ],
    entities: [
      {
        id: "bofur_cane",
        type: "dog",
        variant: "bofur",
        x: 2, y: 6,
        dir: "right",
        interact: (g) => {
          g.say("BOFUR", [
            "Bau bau! *Bofur è tutto bianco e scodinzola felicissimo davanti al divanone del salone!*"
          ]);
        }
      },
      ...[4, 5, 6, 7, 8].map((cx, idx) => ({
        id: `schermo_ema_${idx}`,
        type: "invisible",
        x: cx, y: 1,
        interact: (g) => {
          g.say("MAXI-TV DI EMA", [
            "Una TV gigantesca degna di un vero cinema! Sulla destra c'è il corridoio con la passatoia che porta in Cucina."
          ]);
        }
      })),
      ...[3, 4, 5, 6, 7, 8, 9].map((ax, idx) => ({
        id: `divano_ema_${idx}`,
        type: "invisible",
        x: ax, y: 4,
        interact: (g) => {
          g.say("DIVANONE DI EMA", [
            "Un divano enorme e comodissimo davanti alla maxi-TV: ci stiamo tutti e 7 larghi per una serata film!"
          ]);
        }
      }))
    ]
  },

  // ----------------------------------------
  // MAPPA 7B: CUCINA DI EMA
  // ----------------------------------------
  cucina_ema: {
    id: "cucina_ema",
    name: "Cucina di Ema",
    layout: [
      "XXXXXXXXXXX",
      "Xgeweeewe=X",
      "Xe========X",
      "Xw========X",
      "Zqq===kkk=X",
      "Zqq===kkk=X",
      "Xe========X",
      "Xg========X",
      "XXXXXXXXXXX"
    ],
    portals: [
      { x: 0, y: 4, toMap: "casa_ema", toX: 11, toY: 5, toDir: "left" },
      { x: 0, y: 5, toMap: "casa_ema", toX: 11, toY: 6, toDir: "left" }
    ],
    entities: [
      {
        id: "neve_cane",
        type: "dog",
        variant: "neve",
        x: 9, y: 2,
        dir: "left",
        interact: (g) => {
          g.say("NEVE", [
            "Arf! *Neve ti guarda sperando che cada qualcosa dal grande tavolo della cucina!*"
          ]);
        }
      },
      ...[6, 7, 8].flatMap((kx) =>
        [4, 5].map((ky) => ({
          id: `tavolino_cucina_ema_${kx}_${ky}`,
          type: "invisible",
          x: kx,
          y: ky,
          interact: (g) => {
            g.say("TAVOLO DELLA CUCINA", [
              "Un grande tavolo comodo nella cucina di Ema, con fornelli, lavandino e frigo a portata di mano."
            ]);
          }
        }))
      )
    ]
  },

  // ----------------------------------------
  // MAPPA 8: LA TAVERNA - CASA DI CROSE [9]
  // ----------------------------------------
  casa_crose: {
    id: "casa_crose",
    name: "La Taverna (Crose)",
    layout: [
      "XXXXXXXXXXXXX",
      "Xkkkk====aaaX",
      "Xkkkk======aX",
      "X==========aX",
      "X====qqq====X",
      "X===========X",
      "X==========cX",
      "X=Z==iii====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 2, y: 7, toMap: "valla", toX: 35, toY: 8, toDir: "down" }
    ],
    entities: [
      ...[1, 2, 3, 4].flatMap((tx) =>
        [1, 2].map((ty) => ({
          id: `tavolo_taverna_${tx}_${ty}`,
          type: "invisible",
          x: tx,
          y: ty,
          interact: (g) => {
            g.say("TAVOLO DELLA TAVERNA", [
              "L'enorme tavolo nell'angolo in alto a sinistra della Taverna! Quante cene e partite qui sopra."
            ]);
          }
        }))
      ),
      ...[5, 6, 7].map((vx) => ({
        id: `tv_taverna_${vx}`,
        type: "invisible",
        x: vx,
        y: 7,
        interact: (g) => {
          g.say("TV DELLA TAVERNA", [
            "La grande TV piazzata in basso al centro della Taverna!"
          ]);
        }
      })),
      {
        id: "pc_taverna",
        type: "invisible",
        x: 11, y: 6,
        interact: (g) => {
          g.say("COMPUTER DI CROSE", [
            "Il PC nell'angolo a destra della Taverna!"
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 9: VEDELAGO - FAR WEST (30 x 22)
  // ----------------------------------------
  vedelago: {
    id: "vedelago",
    name: "Vedelago (Far West)",
    layout: [
      "^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^",
      "^^VV*VVVVVVVVVVVVVV*VVVVVVVV^^",
      "^^VVVVVVJJJJJVVVVVVVVJJJJVVV^^",
      "^^VV*VVVIIIIIVVV*VVVVIIIIVVV^^",
      "^^VVVVVVIIDIIVVVVVVVVIPIIVVV^^",
      "^^VVVVVVvvvvvvvvvvvvvvvvvVVV^^",
      "^^VV*VVVvvVVVV*VVVVVVVvvVV*V^^",
      "^^VVVVVVvvVVVVVVVVVVVVvvVVVV^^",
      "^^VV^^VVvvVVV^^^VVVVVVvvVVVV^^",
      "^^VVVVVVvvVVVVVVVV*VVVvvV*VV^^",
      "vvvvvvvvvvVVVVVVVVVVVVvvvvvv^^",
      "vvvvvvvvvvVVVVVVVVVVVVvvvvvv^^",
      "^^VVVVVVvvVVV*VV@VVVVVVVVVvv^^",
      "^^VV*VVVvvVVVVVVVWWW@VVVVVvv^^",
      "^^VVVVVVvvVVVVVVVWWWVV*VVVvv^^",
      "^^VVVVVVvvVVVVVVVVVVVVVVVVvv^^",
      "^^VV^VVVvvvvvvvvvvvvvvvvvvvv^^",
      "^^VVVVVVVV*VVVVVJJJJVVVVVVVV^^",
      "^^VVVV*VVVVVVVVVIIIIVV*VVVVV^^",
      "^^VVVVVVVVVV*VVVIIDIVVVVV*VV^^",
      "^^VVVVVVVVVVVVVVVVVVVVVVVVVV^^",
      "^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^"
    ],
    portals: [
      { x: 0, y: 10, toMap: "valla", toX: 42, toY: 14, toDir: "left" },
      { x: 0, y: 11, toMap: "valla", toX: 42, toY: 15, toDir: "left" },
      { x: 22, y: 4, toMap: "casa_face", toX: 5, toY: 6, toDir: "up" }
    ],
    entities: [
      {
        id: "cartello_vedelago",
        type: "sign",
        x: 7, y: 9,
        interact: (g) => {
          g.say("VEDELAGO - FAR WEST", [
            "Benvenuti nella polverosa Vedelago! Tra cactus, canyon e saloon.",
            "A Nord-Est trovi Casa di Face (la porta è aperta, puoi entrare!).",
            "Seguendo la pista a Ovest si rientra subito a Vallà."
          ]);
        }
      },
      {
        id: "porta_saloon_vedelago",
        type: "invisible",
        x: 10, y: 4,
        interact: (g) => {
          g.say("SALOON DI VEDELAGO", [
            "Le porte basculanti sono sprangate: c'è un cartello con scritto «Chiuso per siesta da cowboy»."
          ]);
        }
      },
      {
        id: "porta_banca_vedelago",
        type: "invisible",
        x: 18, y: 19,
        interact: (g) => {
          g.say("UFFICIO DELLO SCERIFFO", [
            "La porta dell'ufficio è chiusa a chiave: lo Sceriffo Tex è proprio qui fuori di pattuglia!"
          ]);
        }
      },
      {
        id: "face_npc",
        type: "npc",
        x: 25, y: 5,
        dir: "left",
        shirtColor: FRIENDS_DB.face.shirtColor,
        hairColor: FRIENDS_DB.face.hairColor,
        hairStyle: FRIENDS_DB.face.hairStyle,
        hidden: (s) => !s.flags.unlock_face || s.party.includes("face"),
        interact: (g) => {
          g.say("FACE", [
            "Yeehaw! Siete arrivati fino nel Far West di Vedelago a prendermi!"
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 10: CASA DI FACE (Tema Far West)
  // ----------------------------------------
  casa_face: {
    id: "casa_face",
    name: "Casa di Face (Far West)",
    layout: [
      "XXXXXXXXXXX",
      "X=LL====c=X",
      "X===qqq===X",
      "X==kk==aa=X",
      "X==kk=qqq=X",
      "X=========X",
      "X=========X",
      "X====Z====X",
      "XXXXXXXXXXX"
    ],
    portals: [
      { x: 5, y: 7, toMap: "vedelago", toX: 22, toY: 5, toDir: "down" }
    ],
    entities: [
      {
        id: "tavolo_face_pc",
        type: "invisible",
        x: 8, y: 1,
        interact: (g) => {
          g.say("SCRIVANIA DI FACE", [
            "Un cappello da cowboy e una mappa del tesoro polverosa appoggiati sul legno rustico."
          ]);
        }
      },
      ...[3, 4].flatMap((tx) =>
        [3, 4].map((ty) => ({
          id: `tavolo_face_${tx}_${ty}`,
          type: "invisible",
          x: tx,
          y: ty,
          interact: (g) => {
            g.say("TAVOLO DI FACE", [
              "Un bel tavolone di legno massiccio in stile saloon!"
            ]);
          }
        }))
      )
    ]
  },

  // ----------------------------------------
  // MAPPA 11: RIESE - INFERNO (28 x 22)
  // ----------------------------------------
  riese: {
    id: "riese",
    name: "Riese (Inferno)",
    layout: [
      "OOOOOOOOOOOOOOOOOOOOOOOOOOOO",
"ORfRRRRRRRRRRRRRRRRRRRRRfRRO",
      "ORRRRHHHHRRRRRRRRRRHHHHRRRRO",
      "ORRRRNNNNRRRRRRRRRRNNNNRRRRO",
      "ORRRRNPNNRRRRRRRRRRNPNNRRRRO",
      "ORRfRrrrrrrrrrrrrrrrrrrRRfRO",
      "ORRRRrrRRRRRRRRRRfRRRrrRRRRO",
      "ORRORrrRR~~~~~~RRRRRRrrRORRO",
      "ORRRRrrR~~~~~~~~RfRRRrrRRRRO",
      "ORfRRrrR~~~~~~~~RRRRRrrRRRRO",
      "ORRRRrrRR~~~~~~RRfRRRrrRRRRO",
      "ORRRRrrRRRRRRRRRRRRRRrrRRRRO",
      "ORRRRrrrrrrrrrrrrrrrrrrRRRRO",
      "ORRfRRRRRRRRRrrRRRRRRHHHHRRO",
      "ORRRRfRRRRRRRrrRRRRRRNNNNRRO",
      "ORROORRRRRRRRrrRRRRRRNDNNRRO",
      "ORRRRRRfRRRRRrrRfRRRrrrRRRRO",
      "ORRRRRRRRRRRRrrrrrrrrRRRRRRO",
      "ORR~~~RRRRRfRrrRRRRRRRRRRRRO",
      "ORR~~~RRRRRRRrrRRRRRfRRRORRO",
      "ORRRRRRfRRRRRrrRRRRRRRRRRRRO",
      "OOOOOOOOOOOOOrrOOOOOOOOOOOOO"
    ],
    portals: [
      { x: 13, y: 21, toMap: "valla",         toX: 10, toY: 1, toDir: "down" },
      { x: 14, y: 21, toMap: "valla",         toX: 11, toY: 1, toDir: "down" },
      { x: 6,  y: 4,  toMap: "casetta_riese", toX: 6,  toY: 6, toDir: "up" },
      { x: 20, y: 4,  toMap: "casa_cri",      toX: 4,  toY: 4, toDir: "up" }
    ],
    entities: [
      {
        id: "cartello_riese",
        type: "sign",
        x: 12, y: 19,
        interact: (g) => {
          g.say("RIESE - INFERNO", [
            "Benvenuti all'Inferno di Riese! Occhio alle fiamme e al lago di lava centrale.",
            "A Nord-Ovest c'è «Casetta Riese», a Nord-Est trovi «Casa di Cri» (entrambe aperte!).",
            "Scendendo a Sud si torna subito a Vallà."
          ]);
        }
      },
      {
        id: "cartello_casetta_riese",
        type: "sign",
        x: 9, y: 4,
        interact: (g) => {
          g.say("CASETTA RIESE", [
            "Targa bruciacchiata: «Casetta Riese — Entrata libera (a vostro rischio e pericolo)»."
          ]);
        }
      },
      {
        id: "cartello_casa_cri",
        type: "sign",
        x: 23, y: 4,
        interact: (g) => {
          g.say("CASA DI CRI", [
            "Campanello rovente con scritto: «Casa di Cri — Entra pure!»."
          ]);
        }
      },
      {
        id: "porta_palazzo_riese",
        type: "invisible",
        x: 22, y: 15,
        interact: (g) => {
          g.say("VILLA DI CENERE", [
            "Dalle finestre rosse esce musica altissima, ma nessuno apre!"
          ]);
        }
      },
      {
        id: "cri_npc",
        type: "npc",
        x: 17, y: 9,
        dir: "left",
        shirtColor: FRIENDS_DB.cri.shirtColor,
        hairColor: FRIENDS_DB.cri.hairColor,
        hairStyle: FRIENDS_DB.cri.hairStyle,
        hidden: (s) => !s.flags.unlock_cri || s.party.includes("cri"),
        interact: (g) => {
          g.say("CRI", [
            "Bella ragazzi! Avete visto che clima tranquillo c'è qui a Riese tra lava e fiamme?",
            "Puoi entrare sia in Casa mia lì a nord-est sia in «Casetta Riese» a nord-ovest! Appena scriviamo la mia quest vengo con voi!"
          ]);
        }
      }
    ]
  },

  // ----------------------------------------
  // MAPPA 12: CASETTA RIESE (Solo un grande tavolo 3x2, nessun NPC)
  // ----------------------------------------
  casetta_riese: {
    id: "casetta_riese",
    name: "Casetta Riese",
    layout: [
      "XXXXXXXXXXXXX",
      "X===========X",
      "X===========X",
      "X====kkk====X",
      "X====kkk====X",
      "X===========X",
      "X===========X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 6, y: 7, toMap: "riese", toX: 6, toY: 5, toDir: "down" }
    ],
    entities: [
      ...[5, 6, 7].flatMap((tx) =>
        [3, 4].map((ty) => ({
          id: `tavolo_casetta_riese_${tx}_${ty}`,
          type: "invisible",
          x: tx,
          y: ty,
          interact: (g) => {
            g.say("TAVOLO DI CASETTA RIESE", [
              "Il tavolo di casetta riese e Steff a fare da guardia, quante idee che sono nate qui dentro!"
            ]);
          }
        }))
      )
    ]
  },

  // ----------------------------------------
  // MAPPA 13: CASA DI CRI (Piccola: solo letto e tavolo)
  // ----------------------------------------
  casa_cri: {
    id: "casa_cri",
    name: "Casa di Cri (Inferno)",
    layout: [
      "XXXXXXXXX",
      "X=LL====X",
      "X=======X",
      "X===kk==X",
      "X=======X",
      "X===Z===X",
      "XXXXXXXXX"
    ],
    portals: [
      { x: 4, y: 5, toMap: "riese", toX: 20, toY: 5, toDir: "down" }
    ],
    entities: [
      ...[4, 5].map((tx) => ({
        id: `tavolo_cri_${tx}`,
        type: "invisible",
        x: tx,
        y: 3,
        interact: (g) => {
          g.say("TAVOLO DI CRI", [
            "Una stanza piccola ed essenziale: solo un letto e questo tavolo rovente."
          ]);
        }
      }))
    ]
  }
  ,

  // ----------------------------------------
  // MAPPA 14: CASA DI NICK (Bacheca Trofei & Dedica)
  // ----------------------------------------
  casa_nick: {
    id: "casa_nick",
    name: "Casa di Nick",
    layout: [
      "XXXXXXXXXXXXX",
"XLL=======ccX",
      "X===========X",
      "X====qqq====X",
      "X=aa=qqq=kk=X",
      "X====qqq====X",
      "X=ii========X",
      "X=====Z=====X",
      "XXXXXXXXXXXXX"
    ],
    portals: [
      { x: 6, y: 7, toMap: "valla", toX: 37, toY: 14, toDir: "down" }
    ],
    entities: []
  },

  // ----------------------------------------
  // MAPPA 15: PIAZZALE DELL'ARENA (23 x 17 - Colosseo contro il muro di fondo, grafica in extra/colosseo.js)
  // ----------------------------------------
  piazzale_arena: {
    id: "piazzale_arena",
    name: "Piazzale dell'Arena",
    layout: [
      "11111111111111111111111", // 00  Muro romano
      "11111111111111111111111", // 01
      "11111111111111111111111", // 02
      "11111111111111111111111", // 03  Colosseo (7..15, 3..8)
      "1......111111111......1", // 04
      "1......111111111......1", // 05
      "1......111111111......1", // 06
      "1.111..111111111..111.1", // 07  Fontane piccole (2..4 e 18..20, 7..8)
      "1.111..1111P11111.111.1", // 08  Portone (11,8), macerie (15..16, 8..9)
      "1..............11.....1", // 09
      "1......................", // 10  Uscita verso Vallà a EST (x=22)
      "1......................", // 11
      "1........11111........1", // 12  Fontana di Nick (9..13, 12..14)
      "1........11111........1", // 13
      "1........11111........1", // 14
      "1.....................1", // 15
      "11111111111111111111111"  // 16  Balaustra
    ],
    portals: [
      { x: 11, y: 8,  toMap: "colosseo", toX: 11, toY: 15, toDir: "up" },
      { x: 22, y: 10, toMap: "valla",    toX: 1,  toY: 14, toDir: "right" },
      { x: 22, y: 11, toMap: "valla",    toX: 1,  toY: 15, toDir: "right" }
    ],
    entities: []
  },

  // ----------------------------------------
  // MAPPA 16: ARENA DI VALLÀ (interno del Colosseo, 23 x 17 - grafica in extra/colosseo.js)
  // ----------------------------------------
  colosseo: {
    id: "colosseo",
    name: "Arena di Vallà",
    layout: [
      "11111111111111111111111", // 00  Gradoni e pubblico tutto attorno
      "11111111111111111111111", // 01
      "11111111111111111111111", // 02
      "11111111111111111111111", // 03
      "11111111111111111111111", // 04
      "11111111111211111111111", // 05  Cancelli I (7,5) | II (11,5) | III (15,5)
      "11111112222222221111111", // 06
      "11111122222222222111111", // 07
      "11111222222222222211111", // 08
      "11111222222222222211111", // 09  Centro: cerchio con la stella
      "11111222222222222211111", // 10
      "11111122222222222111111", // 11
      "11111111222222211111111", // 12
      "11111111113331111111111", // 13  Corridoio d'ingresso (10..12)
      "11111111113331111111111", // 14
      "11111111113331111111111", // 15
      "11111111113331111111111"  // 16  Uscita verso il piazzale
    ],
    portals: [
      { x: 10, y: 16, toMap: "piazzale_arena", toX: 11, toY: 9, toDir: "down" },
      { x: 11, y: 16, toMap: "piazzale_arena", toX: 11, toY: 9, toDir: "down" },
      { x: 12, y: 16, toMap: "piazzale_arena", toX: 11, toY: 9, toDir: "down" }
    ],
    entities: []
  },

  // ----------------------------------------
  // MAPPA 17: BUNKER DEL DON (sotto la Chiesa, 15 x 9 - grafica e porte in extra/bunker_don.js)
  // ----------------------------------------
  bunker_don: {
    id: "bunker_don",
    name: "Bunker del Don",
    layout: [
      "XXXXXXXXXXXXXXX", // 00  Qui conta solo dove si cammina (=)
      "XXXXXXXXXXXXXXX", // 01  Porte blindate: colonne 7-9 e 11-13
      "X=============X", // 02
      "XXXX=======XXXX", // 03  Divano a sinistra, dispensa a destra
      "XX=XX======XXXX", // 04  Il Don (2,4)
      "X==========XXXX", // 05
      "X=============X", // 06
      "X======Z======X", // 07  Scaletta per la Chiesa
      "XXXXXXXXXXXXXXX"  // 08
    ],
    portals: [
      { x: 7, y: 7, toMap: "chiesa_valla", toX: 10, toY: 2, toDir: "down" }
    ],
    entities: []
  }
};