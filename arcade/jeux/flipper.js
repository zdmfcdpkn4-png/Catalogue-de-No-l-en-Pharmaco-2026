/* Le flipper du préparatoire, version salle d'arcade : dix tables, des missions, des patrons de table. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Cœur du jeu (tables, physique, missions, points) séparé du dessin : l'étalon outils/arcade/flipper-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  // Plateau à plat : x de 10 à 328 (axe 169), couloir du lanceur de 332 à 350, y de 18 (haut du dôme) à 560 (sortie).
  const PAS = 1 / 240, RB = 8, AXE = 169, BAS = 572, VMAX = 960;
  const RF = { monte: 20, descend: 14, repos: 0.5, leve: -0.5, long: 60, kick: 400, fronde: 360, serie: 1.2, tilts: 3, tiltPause: 2, filet: 9, attente: 0.9, billes: 3, reserveMax: 2, prime: 10 };
  const PTS = { bouchon: 10, fronde: 5, etiquette: 50, deja: 10, cible: 40, rang: 200, tour: 10, rampe: 200, puits: 100, jackpot: 350, patron: 100, abattu: 600, glace: 60, voie: 30, voies: 150, adresse: 150, serie: 80, porte: 20, bascule: 30, portes: 200, combo: 50, comboMax: 800, super: 1750 };
  const miroir = x => 2 * AXE - x;

  /* ----- Les tables ----- */
  // murs : lignes brisées pleines. bouchons [x, y, r]. plots [x, y, r]. etiq : cibles fixes [x1, y1, x2, y2]. rangs : rangées de cibles
  // qui tombent puis se relèvent. rampes : chemin en hauteur [x, y]…, chute d'entrée au premier point. puits : la bille y est retenue.
  // tourn : tourniquet [x1, y1, x2, y2]. zones : tapis et courants d'air. patrons : obstacles mobiles à abattre. glace : flacons givrés.
  // battants : portes à charnière [x1, y1, x2, y2, sens], charnière au premier point, que la bille pousse ; sens 1 : passage du seul côté de la
  // normale (-dy, dx). bascules : planchettes [x, y, demi-longueur] qui penchent d'un côté, puis de l'autre après chaque bille.
  const chute = (x, y, l) => { y = y || 236; l = l || 15; return [[[x - l, y + 6], [x - l, y - 30]], [[x + l, y + 6], [x + l, y - 30]]]; };
  // Tables à deux étages : tout ce qui touche au dôme monte de ETAGE, un second jeu de batteurs garde l'étage, les rampes relient les deux.
  // doux : part de la pesanteur sentie sur la rampe ; mini : vitesse que l'élévateur garantit une fois la rampe franchie.
  const ETAGE = 330, sym = (P, o) => Object.assign(P.map(([x, y]) => [miroir(x), y]), o || { doux: P.doux, mini: P.mini }), voie = (P, doux, mini) => Object.assign(P, { doux, mini });
  const MONTEE_G = voie([[84, 256], [68, 200], [46, 120], [38, 10], [46, -80], [78, -140], [124, -158], [158, -140], [169, -104]], 0.3, 280), MONTEE_D = sym(MONTEE_G);
  const BRETELLE_D = voie([[254, 256], [268, 200], [294, 120], [304, 10], [306, -66], [300, -83], [286, -90], [272, -84], [266, -70], [266, -50]], 0.3, 260);      // montée courte : elle rend la bille au batteur de l'étage
  const BOUCLE_D = voie([[241, 236], [243, 180], [256, 138], [269, 119], [285, 113], [301, 120], [311, 142], [316, 220], [308, 290], [293.5, 354]], 0.72, 160), BOUCLE_G = sym(BOUCLE_D);
  const DESCENTE_D = voie([[258, -96], [259, -148], [267, -168], [285, -177], [303, -168], [311, -148], [313, -70], [296, 10], [250, 58], [196, 76]], 0.72, 160), DESCENTE_G = sym(DESCENTE_D);
  const VOIE_G = voie([[AXE, 236], [AXE, 186], [158, 138], [122, 106], [72, 108], [40, 148], [31, 230], [44.5, 354]], 0.6, 200);           // deux voies depuis la même entrée : l'aiguillage choisit
  const PONT = voie([[110, 236], [108, 185], [115, 138], [151, 106], [211, 97], [271, 108], [309, 150], [321, 220], [319, 300], [293.5, 354]], 0.6, 200);
  const CROIX_G = voie([[112, 256], [116, 200], [142, 130], [198, 60], [256, -10], [292, -76], [290, -124], [262, -146], [234, -134], [226, -108]], 0.3, 280), CROIX_D = sym(CROIX_G);      // deux montées qui se croisent
  const BATS_HAUT = [{ x: 104, y: 30, sens: 1, long: 46, repos: 0.5, leve: -0.5 }, { x: miroir(104), y: 30, sens: -1, long: 46, repos: 0.5, leve: -0.5, d: 1 }];
  const etage = T => Object.assign({ long: ETAGE, haut: BATS_HAUT }, T, { murs: [[[10, -26], [106, 22]], [[328, -26], [232, 22]]].concat(T.murs) });
  const cote = (x, a, long, pas, nb) => Array.from({ length: nb }, (_, i) => [x, a + i * pas, x, a + i * pas + long]);
  const rangee = (y, xs) => xs.map(x => [x - 12, y, x + 12, y]);
  const AUVENT = [[116, 131], [AXE, 112], [222, 131]], AUVENT_P = [[150, 126], [AXE, 112], [188, 126]];
  const TABLES = {
    preparatoire: { theme: 0, murs: [AUVENT_P], bouchons: [[133, 178, 18], [205, 178, 18], [AXE, 236, 18]], plots: [[78, 292, 5], [260, 292, 5]],
      etiq: [...cote(14, 138, 37, 62, 2), [155, 130, 183, 130], ...cote(324, 138, 37, 62, 2)] },
    reserve: { theme: 1, murs: [AUVENT], bouchons: [[112, 208, 17], [226, 208, 17]], plots: [[144, 268, 5], [194, 268, 5]], tourn: [[149, 268, 189, 268]], bascules: [[AXE, 326, 26]],
      rangs: [cote(20, 150, 39, 45, 2), rangee(135, [138, AXE, 200]), cote(318, 150, 39, 45, 2)] },
    sas: etage({ theme: 2, murs: [...chute(84, 256, 19), ...chute(258, -96)], bouchons: [[112, -132, 17], [212, -166, 17], [AXE, -58, 15], [136, 182, 15], [206, 182, 15]], plots: [], rampes: [MONTEE_G, DESCENTE_D],
      battants: [[10, 240, 65, 240], [328, -106, 273, -106]], etiq: [[14, -150, 14, -120], [14, 130, 14, 160], ...cote(324, 150, 30, 58, 2)] }),
    sterilisateur: { theme: 3, murs: [[[134, 198], [140, 145], [152, 124], [AXE, 117], [186, 124], [198, 145], [204, 198]]], bouchons: [[80, 172, 17], [258, 172, 17], [96, 246, 15], [242, 246, 15]], plots: [], battants: [[10, 176, 58, 176], [328, 176, 280, 176]],
      puits: [{ x: AXE, y: 146, vx: 60, vy: 240, charge: 1 }], multi: { mode: "billes", k: 2, plus: 1 }, trappe: [303, 130], etiq: [[14, 214, 14, 244], [324, 214, 324, 244]] },
    automate: etage({ theme: 4, murs: [...chute(254, 256, 19), ...chute(97)], bouchons: [[62, -92, 16], [AXE, 196, 17]], plots: [[112, -66, 5]], rampes: [BRETELLE_D, BOUCLE_G], rangs: [rangee(-134, [138, AXE, 200])],
      battants: [[328, 240, 273, 240], [10, 222, 82, 222]], patrons: [{ nom: "automate", x: AXE, y: -192, w: 66, h: 30, amp: 82, per: 6.5, pv: 5 }] }),
    froid: { theme: 5, rebond: 0.62, murs: [], bouchons: [[AXE, 262, 16]], plots: [[92, 280, 5], [246, 280, 5]], bascules: [[AXE, 324, 24]], glace: [[78, 150, 15], [260, 150, 15], [122, 210, 15], [216, 210, 15], [AXE, 142, 15]],
      zones: [{ x: 10, y: 112, w: 318, h: 170, ax: 300, ay: 0, per: 7, vent: 1 }] },
    quai: etage({ theme: 6, murs: [...chute(84, 256, 19), ...chute(241), ...chute(258, -96)], bouchons: [[108, -112, 16], [222, -108, 14], [AXE, 196, 17]], plots: [], rampes: [MONTEE_G, BOUCLE_D, DESCENTE_D], rangs: [cote(20, 126, 24, 30, 3)], multi: { mode: "rampes", k: 3, plus: 2, ajout: 2 }, trappe: [AXE, -228],
      battants: [[10, 240, 65, 240], [328, 222, 256, 222]], zones: [{ x: 96, y: 276, w: 146, h: 30, ax: -330, ay: 0 }, { x: 96, y: 96, w: 146, h: 30, ax: 330, ay: 0 }], patrons: [{ nom: "chariot", x: 176, y: -192, w: 48, h: 22, amp: 88, per: 5.2, pv: 4 }] }),
    nuit: { theme: 7, murs: [AUVENT_P], bouchons: [[AXE, 205, 17]], plots: [[100, 270, 5], [54, 290, 3]], battants: [[10, 290, 51, 290]], ronde: 1, haut: [{ x: 324, y: 262, sens: -1, long: 50, repos: 0.62, leve: -0.42, d: 1 }],
      etiq: [...cote(14, 130, 28, 50, 3), [155, 130, 183, 130], ...cote(324, 130, 28, 50, 2)], puits: [{ x: 92, y: 150, vx: 130, vy: 190, cafe: 1 }] },
    colis: etage({ theme: 8, murs: [...chute(254, 256, 19), ...chute(97)], bouchons: [[52, -84, 15], [40, 170, 14]], plots: [[112, -66, 5], [226, -66, 5]], rampes: [BRETELLE_D, BOUCLE_G], depart: 2, multi: { mode: "patron", ajout: 1 }, trappe: [303, -160],
      bascules: [[AXE, 108, 32]],
      patrons: [{ nom: "colis", x: AXE, y: -172, w: 92, h: 38, amp: 58, per: 7, pv: 7, puis: [{ nom: "colis", x: AXE, y: -186, w: 46, h: 26, amp: 88, per: 5.4, pv: 4 }, { nom: "colis", x: AXE, y: 166, w: 46, h: 26, amp: -46, per: 5.4, pv: 4 }] }] }),
    inventaire: etage({ theme: 9, murs: [...chute(97), ...chute(80, -96)], bouchons: [[222, -128, 16], [126, -170, 15], [AXE, -58, 15]], plots: [], rampes: [BOUCLE_G, DESCENTE_G], rangs: [cote(318, -184, 24, 30, 3)], etiq: cote(324, 100, 28, 46, 2),
      battants: [[10, -106, 65, -106]], patrons: [{ nom: "chariot", x: AXE, y: 146, w: 48, h: 22, amp: 46, per: 4.8, pv: 3 }], puits: [{ x: 262, y: 222, vx: -60, vy: 190, tube: 1 }, { x: 284, y: -196, vx: -110, vy: 170, tube: 0 }] }),
    // Niveaux 11 à 20 : une idée forte par table.
    aimant: { theme: 10, murs: [], bouchons: [[88, 178, 16], [250, 178, 16], [AXE, 262, 14]], plots: [], etiq: [[14, 134, 14, 166], [324, 134, 324, 166]], multi: { mode: "billes", k: 2, plus: 1 }, trappe: [AXE, 214],
      puits: [{ x: AXE, y: 146, vx: 90, vy: 270, aimant: 56 }, { x: 52, y: 250, vx: 60, vy: 240, aimant: 42, charge: 1 }, { x: 286, y: 250, vx: -70, vy: -470, aimant: 42 }] },
    aiguillage: { theme: 11, murs: chute(AXE, 236, 19), bouchons: [[104, 178, 15], [234, 178, 15]], plots: [], rampes: [VOIE_G, sym(VOIE_G)], aiguille: 1, leviers: [[14, 238, 14, 276], [324, 136, 324, 174]], haut: [{ x: 324, y: 262, sens: -1, long: 50, repos: 0.62, leve: -0.42, d: 1 }],
      battants: [[10, 206, 60, 206]], multi: { mode: "rampes", k: 3, plus: 2, ajout: 2 }, trappe: [92, 262] },
    centrifugeuse: etage({ theme: 12, murs: [...chute(254, 256, 19), ...chute(97)], bouchons: [[44, -196, 14], [AXE, 196, 17]], plots: [], rampes: [BRETELLE_D, BOUCLE_G], carrousel: { x: 156, y: -148, r: 58, w: 2.4, n: 4 }, battants: [[328, 240, 273, 240], [10, 222, 82, 222]], bascules: [[AXE, 112, 32]] }),
    tourniquet: { theme: 13, murs: [AUVENT_P, [[62, 160], [62, 266]], [[276, 160], [276, 266]]], bouchons: [[128, 176, 15], [210, 176, 15]], plots: [[144, 262, 5], [194, 262, 5], [62, 157, 3], [276, 157, 3]], tourn: [[10, 212, 62, 212], [149, 262, 189, 262], [276, 212, 328, 212]], etiq: [[155, 130, 183, 130]] },
    pesee: { theme: 14, pesee: 1, murs: [], bouchons: [[AXE, 268, 15]], plots: [[250, 268, 5]], glace: [[70, 154, 15], [268, 154, 15], [AXE, 146, 15], [118, 210, 15], [220, 210, 15]], haut: [{ x: 14, y: 262, sens: 1, long: 50, repos: 0.62, leve: -0.42 }] },
    coffre: etage({ theme: 15, murs: [[[131, -132], [138, -185], [150, -207], [AXE, -214], [188, -207], [200, -185], [207, -132]], ...chute(84, 256, 19), ...chute(241)], bouchons: [[76, -176, 15], [262, -176, 16], [AXE, 196, 17]], plots: [], rampes: [sym(BRETELLE_D), BOUCLE_D], battants: [[10, 240, 65, 240], [328, 222, 256, 222]], bascules: [[AXE, 112, 32]],
      puits: [{ x: AXE, y: -184, vx: 60, vy: 250, tresor: 1 }], multi: { mode: "patron", ajout: 2 }, trappe: [298, -110], patrons: [{ nom: "coffre", x: AXE, y: -140, w: 58, h: 18, amp: 0, per: 5, pv: 8 }] }),
    matieres: { theme: 16, murs: [AUVENT_P], bouchons: [[64, 200, 16], [AXE, 190, 15]], plots: [[96, 150, 6], [98, 254, 6], [40, 268, 6], [244, 170, 5], [286, 214, 5], [244, 258, 5]], etiq: [...cote(14, 134, 32, 58, 2), [155, 130, 183, 130], [150, 256, 188, 256], ...cote(324, 134, 32, 58, 2)],
      matieres: [{ x: 10, w: 106, mat: "gomme" }, { x: 116, w: 106, mat: "verre" }, { x: 222, w: 106, mat: "bois" }] },
    pont: { theme: 17, murs: chute(110), bouchons: [[190, 200, 16], [250, 168, 15]], plots: [[AXE, 290, 5]], rampes: [PONT], pont: { per: 6 }, puits: [{ x: 110, y: 196, vx: 70, vy: 300, fosse: 1 }], battants: [[10, 222, 94, 222]], haut: [{ x: 324, y: 262, sens: -1, long: 50, repos: 0.62, leve: -0.42, d: 1 }], etiq: [[14, 134, 14, 166]] },
    rush: etage({ theme: 18, murs: [...chute(112, 256, 19), ...chute(226, 256, 19)], bouchons: [[AXE, -132, 18], [66, -92, 14], [272, -92, 14], [AXE, 170, 17], [52, 160, 14], [286, 160, 14]], plots: [], rampes: [CROIX_G, CROIX_D], depart: 2, battants: [[10, 240, 93, 240], [328, 240, 245, 240]], multi: { mode: "rampes", k: 2, plus: 1, ajout: 3, sauve: 15 }, trappe: [AXE, -228] }),
    finale: etage({ theme: 19, murs: [...chute(254, 256, 19), ...chute(97), ...chute(80, -96)], bouchons: [[120, -84, 14]], plots: [], rampes: [BRETELLE_D, BOUCLE_G, DESCENTE_G], carrousel: { x: AXE, y: 196, r: 42, w: -2.8, n: 3 }, battants: [[328, 240, 273, 240], [10, -106, 65, -106]], bascules: [[AXE, 104, 32]], haut: BATS_HAUT.concat([{ x: 14, y: 296, sens: 1, long: 34, repos: 0.6, leve: -0.4 }, { x: 324, y: 296, sens: -1, long: 34, repos: 0.6, leve: -0.4, d: 1 }]),
      puits: [{ x: 290, y: -178, vx: -90, vy: 220, aimant: 42 }], patrons: [{ nom: "automate", x: 164, y: -190, w: 66, h: 30, amp: 62, per: 6, pv: 7 }], multi: { mode: "patron", ajout: 3, sauve: 12 }, trappe: [AXE, -234] }),
  };
  // multi : ce qui déclenche la multibille. billes : k billes logées dans le puits ; rampes : k rampes d'une bille frappée ; patron : le patron
  // s'ouvre. plus : ce que coûte en plus la suivante ; ajout : billes libérées. trappe : la cible du super jackpot (et la cage, pour les rampes).
  // aimant : rayon où le puits attire. aiguille et leviers : la cible frappée bascule la rampe vers l'autre voie. carrousel : plateau tournant à
  // plots. pesee : billes lourde, légère, grosse, à tour de rôle. tresor : puits derrière la porte du coffre. matieres : bandes de sol. pont : rampe
  // mobile, fosse dessous quand elle est levée.
  // La structure, propre à chaque table. dome : rond, à pans ou en toit. voies : x des couloirs du haut. fr : frondes (deux, gauche, droite, plots, non).
  // ecart : batteurs plus serrés (+) ou plus écartés (-). haut : la bille entre par un distributeur qui se promène en haut, au lieu du lanceur.
  // logo : [x, y, r]. sol : [matière, couleur]. son : [note de base, timbre, gamme]. vedette : ce que l'afficheur annonce.
  const V3 = [129, 169, 209], V2 = [139, 199], G5 = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], GM = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], GT = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36, 36], GE = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
  const STRUCT = {
    preparatoire: { dome: "rond", voies: V3, fr: "deux", ecart: 0, logo: [AXE, 391, 37], sol: ["lino", "#FFFFFF"], son: [392, "triangle", G5], vedette: "La grappe de bouchons" },
    reserve: { dome: "pans", voies: V2, fr: "plots", ecart: -3, haut: 1, logo: [AXE, 408, 30], sol: ["lames", "#3A1B0C"], son: [262, "square", G5], vedette: "Les cartons qui tombent" },
    sas: { dome: "toit", voies: [], fr: "deux", ecart: 0, logo: [AXE, 391, 34], sol: ["carreaux", "#DFFBFF"], son: [440, "sine", GT], vedette: "La rampe vers l'étage" },
    sterilisateur: { dome: "rond", voies: V3, fr: "deux", ecart: 2, logo: [AXE, 400, 33], sol: ["brosse", "#FFD9E0"], son: [330, "sawtooth", GM], vedette: "Le cratère à billes" },
    automate: { dome: "pans", voies: V2, fr: "droite", ecart: 0, haut: 1, logo: [AXE, 372, 34], sol: ["tole", "#DCE6F5"], son: [220, "square", GM], vedette: "Le robot mobile" },
    froid: { dome: "rond", voies: [], fr: "non", ecart: -2, logo: [AXE, 398, 38], sol: ["givre", "#FFFFFF"], son: [587, "sine", G5], vedette: "Le ventilateur et la glace" },
    quai: { dome: "toit", voies: V3, fr: "deux", ecart: 0, logo: [AXE, 398, 33], sol: ["bitume", "#F4E9A0"], son: [196, "sawtooth", G5], vedette: "Les tapis roulants" },
    nuit: { dome: "rond", voies: V2, fr: "plots", ecart: 2, haut: 1, logo: [AXE, 330, 30], sol: ["etoiles", "#8F8AE8"], son: [294, "sine", GM], vedette: "La lampe dans le noir" },
    colis: { dome: "pans", voies: [], fr: "deux", ecart: -3, logo: [AXE, 400, 31], sol: ["kraft", "#5A2C0A"], son: [247, "triangle", G5], vedette: "Le colis qui se dédouble" },
    inventaire: { dome: "toit", voies: V3, fr: "gauche", ecart: 0, haut: 1, logo: [AXE, 385, 38], sol: ["quadrille", "#FFE3FB"], son: [349, "triangle", GT], vedette: "Le tube pneumatique" },
    aimant: { dome: "rond", voies: V2, fr: "deux", ecart: 0, logo: [AXE, 398, 32], sol: ["ondes", "#BFD8FF"], son: [165, "sine", GE], vedette: "Les trois aimants" },
    aiguillage: { dome: "pans", voies: [], fr: "plots", ecart: 2, logo: [AXE, 402, 30], sol: ["hexa", "#CFFFF0"], son: [370, "square", GT], vedette: "La rampe à deux sorties" },
    centrifugeuse: { dome: "rond", voies: V3, fr: "non", ecart: 0, haut: 1, logo: [AXE, 380, 36], sol: ["cercles", "#FFFFFF"], son: [277, "sawtooth", GE], vedette: "Le plateau tournant" },
    tourniquet: { dome: "toit", voies: [], fr: "deux", ecart: -3, logo: [AXE, 386, 36], sol: ["chevrons", "#FFE1EA"], son: [494, "square", G5], vedette: "Les couloirs à palettes" },
    pesee: { dome: "pans", voies: V2, fr: "plots", ecart: 0, haut: 1, logo: [AXE, 396, 34], sol: ["millimetre", "#FFFBD0"], son: [208, "triangle", GM], vedette: "Lourde, légère, grosse" },
    coffre: { dome: "rond", voies: V3, fr: "gauche", ecart: 0, logo: [AXE, 372, 32], sol: ["losange", "#C8CEDA"], son: [147, "square", GM], vedette: "La porte blindée" },
    matieres: { dome: "toit", voies: V2, fr: "non", ecart: 2, logo: [AXE, 390, 40], sol: ["terrazzo", "#ECD567"], son: [415, "sine", GE], vedette: "Gomme, verre et bois" },
    pont: { dome: "pans", voies: [], fr: "droite", ecart: 0, haut: 1, logo: [AXE, 400, 34], sol: ["grille", "#FBE0A6"], son: [233, "sawtooth", GT], vedette: "Le pont qui se lève" },
    rush: { dome: "rond", voies: V3, fr: "deux", ecart: 3, logo: [AXE, 404, 30], sol: ["rayures", "#FFD24A"], son: [523, "square", GT], vedette: "Cinq billes en jeu" },
    finale: { dome: "toit", voies: V2, fr: "non", ecart: 0, haut: 1, logo: [AXE, 392, 37], sol: ["petales", "#FFD24A"], son: [262, "triangle", GT], vedette: "Six batteurs" },
  };
  // Les missions d'un niveau : [genre, nombre]. Elles avancent toutes en même temps, dans l'ordre que le joueur veut.
  const MISSION = {
    etiq: k => "coller " + k + " étiquettes", rang: k => "vider " + k + (k > 1 ? " rayons" : " rayon"), rampe: k => "prendre la rampe" + (k > 1 ? " " + k + " fois" : ""),
    charge: k => "loger " + k + " billes dans le trou", jackpot: k => k + (k > 1 ? " jackpots" : " jackpot"), patron: () => "", glace: k => "dégivrer " + k + " flacons", ronde: k => "suivre " + k + " lampes de la ronde",
    aimant: k => "se faire attirer " + k + " fois", gauche: k => "livrer " + k + (k > 1 ? " billes" : " bille") + " à gauche", droite: k => k + " à droite", manege: k => "toucher " + k + " plots tournants", tour: k => "faire " + k + " tours de tourniquet",
  };
  const COURT = { etiq: "ÉTIQUETTES", rang: "RAYONS", rampe: "RAMPE", charge: "BILLES LOGÉES", jackpot: "JACKPOT", glace: "FLACONS GIVRÉS", ronde: "RONDE", aimant: "AIMANTS", gauche: "GAUCHE", droite: "DROITE", manege: "PLOTS", tour: "TOURS" };
  // offert : une bille tout juste lancée, que rien n'a encore frappée, compte aussi ; seul le batteur martelé reste refusé.
  // pv : touches du premier patron, à la place de celles de la table ; etalon : butin de ce niveau seul ; tournee : chrono de la même table dans les tournées.
  // gout : gouttières des côtés, 0 fermées, 1 à clapet (chacune renvoie la bille une fois), 2 ouvertes.
  const DESSINES = [
    { titre: "Le préparatoire", table: "preparatoire", missions: [["etiq", 4]], temps: 140, g: 765, gout: 0, filet: 22, franc: 1 },
    { titre: "La réserve", nouveau: "Des cartons à renverser : la rangée vide se relève", table: "reserve", missions: [["rang", 2]], temps: 110, g: 760, gout: 0, filet: 12, franc: 1 },
    { titre: "Le sas à deux étages", nouveau: "Quatre batteurs, et une rampe qui monte à l'étage", table: "sas", missions: [["rampe", 1], ["etiq", 3]], temps: 145, g: 785, gout: 0, filet: 20, franc: 1 },
    { titre: "Le stérilisateur", nouveau: "Un trou qui garde la bille : la deuxième libère tout", table: "sterilisateur", missions: [["charge", 2]], temps: 100, g: 790, gout: 1, filet: 20, franc: 1, offert: 1 },
    { titre: "L'automate grippé", nouveau: "Premier patron de table, à l'étage, derrière ses cartons", table: "automate", missions: [["patron", 1]], temps: 165, g: 800, gout: 1, filet: 20, franc: 1 },
    { titre: "La chambre froide", nouveau: "Flacons givrés à briser, et le ventilateur s'en mêle", table: "froid", missions: [["glace", 7]], temps: 140, g: 805, gout: 1, filet: 20, franc: 1 },
    { titre: "Le quai de livraison", nouveau: "Trois rampes, un tapis roulant, un chariot à l'étage", table: "quai", missions: [["patron", 1], ["rampe", 1]], temps: 115, tournee: 68, g: 810, gout: 1, filet: 20, franc: 1, pv: 3, etalon: [2200, 0.3] },
    { titre: "La garde de nuit", nouveau: "Lumière coupée, un batteur de plus, une lampe à suivre", table: "nuit", missions: [["ronde", 3]], temps: 125, g: 800, gout: 1, filet: 20, franc: 1 },
    { titre: "Le colis monstre", nouveau: "Deux billes d'entrée, un colis qui finit à deux étages", table: "colis", missions: [["patron", 1]], temps: 165, g: 815, gout: 1, filet: 18, franc: 1 },
    { titre: "L'inventaire général", nouveau: "Trois rampes, deux étages : tout, dans l'ordre voulu", table: "inventaire", missions: [["rang", 1], ["rampe", 1], ["patron", 1]], temps: 100, g: 845, gout: 1, filet: 11, franc: 1 },
    { titre: "L'agitateur magnétique", nouveau: "Trois aimants : ils attrapent, gardent, relancent", table: "aimant", missions: [["aimant", 13]], temps: 72, g: 860, gout: 1, filet: 10, franc: 1 },
    { titre: "L'aiguillage des tubulures", nouveau: "Une rampe, deux sorties : une cible les échange", table: "aiguillage", missions: [["gauche", 2], ["droite", 2]], temps: 85, g: 860, gout: 1, filet: 11, franc: 1 },
    { titre: "La centrifugeuse", nouveau: "Un plateau tourne à l'étage et emporte la bille", table: "centrifugeuse", missions: [["manege", 10], ["rampe", 1]], temps: 85, g: 860, gout: 1, filet: 10, franc: 1 },
    { titre: "Le tourniquet du vestiaire", nouveau: "La vitesse pure paie : lancez les palettes à fond", table: "tourniquet", missions: [["tour", 65]], temps: 75, g: 870, gout: 1, filet: 9, franc: 1 },
    { titre: "Le banc de pesée", nouveau: "Bille lourde, légère ou grosse : annoncée au lanceur", table: "pesee", missions: [["glace", 8]], temps: 74, g: 860, gout: 1, filet: 10, franc: 1 },
    { titre: "Le coffre du préparatoire", nouveau: "Une porte blindée à faire céder, un trésor derrière", table: "coffre", missions: [["patron", 1], ["jackpot", 1]], temps: 88, g: 870, gout: 1, filet: 13, franc: 1 },
    { titre: "Le banc des matières", nouveau: "Caoutchouc vif, verre qui glisse, bois qui amortit", table: "matieres", missions: [["etiq", 6]], temps: 85, g: 870, gout: 1, filet: 9, franc: 1 },
    { titre: "Le monte-charge", nouveau: "La rampe se lève et se baisse : attendez le bon moment", table: "pont", missions: [["rampe", 2]], temps: 85, g: 870, gout: 1, filet: 10, franc: 1 },
    { titre: "Le coup de feu", nouveau: "Jusqu'à cinq billes en jeu, longtemps rattrapées", table: "rush", missions: [["jackpot", 5]], temps: 76, g: 880, gout: 2, filet: 14, franc: 1 },
    { titre: "La grande libération", nouveau: "Six batteurs, et tout ce qui précède", table: "finale", missions: [["rampe", 2], ["aimant", 1], ["patron", 1]], temps: 89, g: 880, gout: 2, filet: 12, franc: 1 },
  ];
  const CIBLE_PATRON = { automate: "Abattre l'automate", colis: "Ouvrir le colis monstre", chariot: "arrêter le chariot", coffre: "Ouvrir le coffre" };
  const TOURNEES = ["le préparatoire", "la réserve", "le sas", "l'autoclave", "l'automate", "le froid", "le quai", "la nuit", "le colis", "l'inventaire", "l'aimant", "l'aiguillage", "la rotation", "le tourniquet", "la pesée", "le coffre", "les matières", "le monte-charge", "le coup de feu", "la libération"].map((x, i) => [x, i]);
  const arr10 = v => Math.round(v / 10) * 10, maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      const k = n - DESSINES.length + 1, t = TOURNEES[(k - 1) % TOURNEES.length], tour = 2 + Math.floor((k - 1) / TOURNEES.length), d = DESSINES[t[1]];   // tournées sans fin, un peu plus dures à chaque fois
      p = Object.assign({}, d, { pv: undefined, etalon: undefined, temps: d.tournee || d.temps, titre: "Tournée " + tour + " : " + t[0], nouveau: undefined, gout: 2, filet: Math.max(5, 9 - 0.2 * k), g: Math.min(1020, d.g + 4 * k), dur: Math.ceil(k / 3),
        missions: d.missions.map(([g, q]) => [g, g === "patron" || g === "charge" ? q : g === "glace" ? Math.min(10, q + Math.ceil(k / 5)) : g === "tour" || g === "manege" ? q + k : q + Math.ceil(k / 10)]) });
    }
    p.n = n; p.base = n < DESSINES.length ? n : TOURNEES[(n - DESSINES.length) % TOURNEES.length][1]; p.combos = p.base > 2; p.dur = p.dur || 0; p.sup = Math.min(40, 22 + 1.5 * n); p.T = TABLES[p.table]; p.S = STRUCT[p.table]; p.coef = 1 + n / 2;
    p.objectif = p.table === "finale" ? p.missions[0][1] + " rampes, " + (p.missions[1][1] > 1 ? p.missions[1][1] + " fois " : "") + "l'aimant, et abattre l'automate" : maj1(p.missions.map(([g, k]) => g === "patron" ? CIBLE_PATRON[p.T.patrons[0].nom] : MISSION[g](k)).join(", "));
    return p;
  }

  /* ----- La géométrie d'une table, montée une fois ----- */
  const DOME = { x: 180, y: 110, a: 170, b: 92 };
  const arc = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * i / 28; arc.push([DOME.x + DOME.a * Math.cos(a), DOME.y - DOME.b * Math.sin(a)]); }
  const pan = L => L.map(d => { const a = d * Math.PI / 180; return [DOME.x + DOME.a * Math.cos(a), DOME.y - DOME.b * Math.sin(a)]; });
  const DOMES = { rond: arc, pans: pan([0, 30, 64, 116, 150, 180]), toit: pan([0, 22, 48, 90, 132, 158, 180]) };                  // inscrits dans l'arc : la bille n'en sort jamais
  const separ = V => V.length === 3 ? [109, 149, 189, 229] : V.length === 2 ? [109, 169, 229] : [];
  const BATTEURS = [{ x: 98, y: 484, sens: 1 }, { x: miroir(98), y: 484, sens: -1, d: 1 }];
  const FRONDES = [{ a: [56, 337], b: [56, 404], c: [91, 436] }, { a: [282, 337], b: [282, 404], c: [247, 436] }];
  FRONDES.forEach((f, i) => { const dx = f.c[0] - f.a[0], dy = f.c[1] - f.a[1], d = Math.hypot(dx, dy), q = i ? 1 : -1; f.n = [-dy / d * q, dx / d * q]; });
  const communsDe = S => { const d = S.ecart; return [DOMES[S.dome], [[10, 110], [10, 470], [72, 566]], [[328, 112], [328, 470], [266, 566]], [[328, 112], [332, 112], [332, 566]], [[350, 110], [350, 566]], [[33, 354], [33, 430], [100 + d, 475.7]], [[305, 354], [305, 430], [238 - d, 475.7]], ...separ(S.voies).map(x => [[x, 60], [x, 86]])]; };
  // Le bas des guides est tangent au dessus des pivots des batteurs : le moindre ressaut y arrêtait une bille lente.
  const BOUCHE = [[[10, 336], [33, 354]], [[328, 336], [305, 354]]];         // gouttières fermées : la bille glisse vers le batteur
  const PORTE = { a: [330, 112], b: [339, 77] };                             // porte à sens unique du lanceur
  const seg = (a, b, r, e) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], r: r || 0, e: e || 0, gx: Math.min(a[0], b[0]) - RB - (r || 0), dx: Math.max(a[0], b[0]) + RB + (r || 0), hy: Math.min(a[1], b[1]) - RB - (r || 0), by: Math.max(a[1], b[1]) + RB + (r || 0) });
  // Une rampe : le chemin lissé (Catmull-Rom), son abscisse curviligne et sa hauteur.
  function rampe(P) {
    const pts = [];
    for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      for (let j = 0; j < 8; j++) { const u = j / 8, f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); pts.push([f(0), f(1)]); } }
    pts.push(P[P.length - 1].slice());
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const long = L[L.length - 1], haut = s => { const u = s / long; return u < 0.24 ? 34 * (u / 0.24) * (2 - u / 0.24) : u > 0.82 ? 34 - 26 * (u - 0.82) / 0.18 : 34; };
    return { pts, L, long, haut, entree: P[0], doux: P.doux || 0.72, mini: P.mini || 90, en: s => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const u = Math.max(0, Math.min(1, (s - L[i - 1]) / (L[i] - L[i - 1]))), a = pts[i - 1], b = pts[i], d = L[i] - L[i - 1]; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tx: (b[0] - a[0]) / d, ty: (b[1] - a[1]) / d, z: haut(s) }; } };
  }
  const montees = {};
  function monterTable(p) {
    const cle = p.table + (p.gout ? 1 : 0); if (montees[cle]) return montees[cle];
    const T = p.T, e = T.rebond || 0.45, murs = [], E = T.long || 0, monte = v => E && v[1] <= 112 ? [v[0], v[1] - E].concat(v.slice(2)) : v, SEPAR = separ(p.S.voies), communs = communsDe(p.S).map(L => L.map(monte)), fr = p.S.fr, PL = [[70, 368, 5], [92, 428, 5]];
    const poser = L => { for (let i = 1; i < L.length; i++) murs.push(seg(L[i - 1], L[i], 0, e)); };
    communs.forEach(poser); T.murs.forEach(poser); if (!p.gout) BOUCHE.forEach(poser);
    return montees[cle] = { murs, E, communs, porteL: [monte(PORTE.a), monte(PORTE.b)], porte: seg(monte(PORTE.a), monte(PORTE.b), 0, e),
      battants: (T.battants || []).map(m => { const q = seg([m[0], m[1]], [m[2], m[3]], 0, 0.3), d = Math.hypot(m[2] - m[0], m[3] - m[1]); return Object.assign(q, { l: d, tx: (m[2] - m[0]) / d, ty: (m[3] - m[1]) / d, sens: m[4] || 0 }); }), leviers: (T.leviers || []).map(m => seg([m[0], m[1]], [m[2], m[3]], 3, 0.5)), bascules: (T.bascules || []).map(m => ({ x: m[0], y: m[1], l: m[2] })), frondes: FRONDES.filter((f, i) => fr === "deux" || fr === (i ? "droite" : "gauche")).map(f => ({ ab: seg(f.a, f.b, 0, e), bc: seg(f.b, f.c, 0, e), ac: seg(f.a, f.c, 0, e), n: f.n, i: FRONDES.indexOf(f) })),
      etiq: (T.etiq || []).map(m => seg([m[0], m[1]], [m[2], m[3]], 3, 0.5)), rangs: (T.rangs || []).map(R => R.map(m => seg([m[0], m[1]], [m[2], m[3]], 3, 0.4))),
      rampes: (T.rampes || []).map(rampe), plots: T.plots.concat(fr === "plots" || fr === "droite" ? PL : [], fr === "plots" || fr === "gauche" ? PL.map(o => [miroir(o[0]), o[1], o[2]]) : [], SEPAR.map(x => [x, 60 - E, 2]), SEPAR.map(x => [x, 86 - E, 2])) };
  }

  /* ----- Un niveau ----- */
  const PENTE = 0.42;                                                          // inclinaison d'une bascule
  const naitre = (q, dur) => ({ nom: q.nom, x0: q.x, x: q.x, y: q.y, w: q.w, h: q.h, amp: q.amp, per: q.per / (1 + 0.04 * dur), pv: q.pv + Math.floor(dur / 3), max: q.pv + Math.floor(dur / 3), puis: q.puis, vx: 0, t: 0, coupT: -9, mort: 0 });
  function creer(p, graine, reserve) {
    let a = graine || 20270106;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const T = p.T, M = monterTable(p), s = {
      p, T, M, h, t: 0, acc: 0, reste: p.temps, joue: 0, fini: false, reussi: false, g: false, d: false,
      bat: BATTEURS.map(b => Object.assign({ long: RF.long, repos: RF.repos, leve: RF.leve }, b, { x: b.x + b.sens * p.S.ecart })).concat((T.haut || []).map(b => Object.assign({}, b))).map(b => Object.assign(b, { ang: b.repos, vit: 0 })),
      billes: [], stock: RF.billes + (reserve || 0), vides2: { g: [], d: [] }, avG: false, avD: false, mouT: -9, servir: T.depart || 1, servirT: 0.5, auto: false, charge: 0, tenu: false, attenteL: 0,
      filetT: 0, neuve: true, clapets: [p.gout === 1, p.gout === 1], voies: p.S.voies.map(() => false), voieLum: Math.floor(h() * p.S.voies.length), adresse: false, seriesVoies: 0, secours: false,
      etiq: M.etiq.map(() => false), etiqT: M.etiq.map(() => -9), ronde: 0, rangs: M.rangs.map(R => R.map(() => true)), rangT: M.rangs.map(() => -1), vides: 0,
      tapeT: T.bouchons.map(() => -9), frondeT: [-9, -9], tourn: (T.tourn || []).map(() => ({ v: 0, a: 0, du: 0 })), glace: (T.glace || []).map(() => 2), glaceT: -1,
      battants: M.battants.map(() => ({ a: 0, v: 0, t: -9 })), bascules: M.bascules.map((q, i) => ({ cote: i % 2 ? -1 : 1, a: (i % 2 ? -1 : 1) * PENTE, v: 0, touche: 0 })), portes: M.battants.concat(M.bascules).map(() => false),
      patrons: (T.patrons || []).map(q => naitre(p.pv ? Object.assign({}, q, { pv: p.pv }) : q, p.dur)), charges: 0, lib: 0, libT: 0, multi: false, cafeT: 0,
      mult: 1, qui: null, file: 0, fileT: 0, src: [AXE, 300], besoin: T.multi ? T.multi.k || 0 : 0, rampesM: 0, jack: 0, superT: 0, retours: 0, coups: { g: [], d: [] }, leveeT: { g: -9, d: -9 },
      distV: 0, servies: Math.floor(h() * 3), aig: 0, levT: -9, manegeA: 0, manegeT: -9, pontBas: true,
      combo: { n: 0, t: 0, vise: [] }, tirs: T.pesee ? T.glace.map((_, i) => "g" + i) : T.matieres ? T.matieres.map((_, i) => "m" + i) : p.combos ? M.rampes.map((_, i) => "r" + i).concat(M.battants.map((_, i) => "b" + i), (T.tourn || []).map((_, i) => "t" + i), (T.puits || []).map((q, i) => q.fosse ? "" : "p" + i).filter(Boolean)) : [],
      faits: p.missions.map(() => 0), pts: 0, surplus: 0, sc: 0, primes: 0, avanceP: 0, sc0: 0, serie: 0, serieT: -9, tilts: 0, tiltT: -9, evts: [], debloques: 0, echappees: 0,
      st: { missions: 0, rampes: 0, patrons: 0, multibilles: 0, serie: 0, jackpots: 0 },
    };
    if (T.ronde) s.ronde = Math.floor(h() * M.etiq.length);
    return s;
  }
  const bout = b => [b.x + b.sens * Math.cos(b.ang) * b.long, b.y + Math.sin(b.ang) * b.long];
  const evt = (s, k, x, y, v) => { if (s.evts.length < 60) s.evts.push({ k, x, y, v }); };
  // Points : ils font monter le score du niveau, un peu avant la mission, franchement après (les heures supplémentaires).
  // Le multiplicateur de table suit les billes en jeu ; il ne vaut que pour une bille vraiment frappée. fort : combo ou jackpot, qui compte tout le niveau.
  // Rend ce que le score du haut gagne vraiment : c'est ce nombre, et lui seul, que la table affiche.
  function gagner(s, pts, fort) { if (s.qui && s.qui.franche) pts *= s.mult; s.pts += pts; if (s.reussi || fort) s.surplus += pts; return verser(s, pts >= 50 ? 100 : 20); }
  const avance = s => s.faits.reduce((a, v, i) => a + Math.min(1, v / s.p.missions[i][1]), 0) / s.faits.length;
  // Échelle commune : 1 000 à l'objectif, argent 1 875, or 2 250, platine 2 450, 3 000 au plus. Le butin (points gagnés après la mission, combos et
  // jackpots de tout le niveau) monte vite puis de moins en moins ; ETALON : [butin d'une unité, exposant], réglé par l'étalon
  // (exposant sous 1 aux tables où la multibille se mérite : sinon elle écrase tout le reste).
  const ETALON = [[480, 0.8], [710, 1], [500, 0.65], [11510, 0.5], [830, 0.5], [520, 0.65], [4320, 0.5], [610, 0.65], [2920, 0.5], [940, 0.65], [11970, 0.5], [30680, 0.5], [540, 0.5], [1140, 0.5], [3990, 0.5], [13460, 0.5], [1620, 0.5], [970, 0.5], [37330, 0.65], [47230, 0.8]], unite = p => p.etalon || ETALON[p.base];
  const palier = g => 1150 * (1 - Math.exp(-g)) + 170 * g, AVANCE = 250;
  const PART4 = [1, 1, 1, 1, 1, 1, 1, 0.9, 0.62]; // passé la troisième étoile (2 000), la part des points qui compte encore, par niveau : la quatrième se mérite
  const freinee = (n, y) => y > 2000 ? 2000 + (y - 2000) * (PART4[n] || 1) : y;
  // Ce que vaut la partie, avant arrondi : tant que la mission n'est pas remplie, les neuf dixièmes de ce que vaudrait la table finie à cet instant, au prorata de la mission (une table manquée de peu vaut presque une table réussie de peu), et les chocs un peu ; ensuite la mission, l'avance sur le chrono et le butin.
  const avanceDe = (s, r) => AVANCE * Math.max(0, Math.min(1, 1.25 * r / s.p.temps)), PART = 0.9;
  const vaudrait = s => { const a = avance(s), v = freinee(2 * s.p.coef - 2, 1000 + (s.reussi ? s.avanceP : avanceDe(s, s.reste)) + palier(Math.pow(s.surplus / unite(s.p)[0], unite(s.p)[1]))); return s.p.coef * (s.reussi ? v : PART * a * v + (1 - a) * 280 * (1 - Math.exp(-s.pts * 0.12 / 280))); };
  // Le score avance à l'unité près ; un choc qui rapporte vaut au moins 10 points, repris sur la suite (touche : l'avance permise, plus large pour un tir annoncé que pour un simple bouchon).
  function verser(s, touche) {
    const c = s.p.coef, e = vaudrait(s) - s.sc; let g = Math.floor(e + 1e-6); if (g < 10) g = touche && e > -touche * c ? 10 : 0;
    g = Math.max(0, Math.min(g, 3000 * c - s.sc)); s.sc += g; return g;
  }
  const score = s => s.sc, net = s => s.sc - s.primes;                          // net : le score sans les primes de mission, pour l'étiquette d'un tir qui la remplit
  const enJeu = s => s.billes.filter(b => !b.bloquee).length;
  function mission(s, genre, q, x, y) {
    s.p.missions.forEach(([g, k], i) => {
      if (g !== genre || s.faits[i] >= k) return;
      const av = s.faits[i]; s.faits[i] = Math.min(k, av + q); if (!s.reussi) verser(s);
      if (s.faits[i] >= k) {
        s.st.missions++; s.reste = Math.min(s.reste + RF.prime, s.p.temps + 10); if (!s.faits.every((v, j) => v >= s.p.missions[j][1])) evt(s, "mission", x, y, g);
        if (!s.reussi && s.faits.every((v, j) => v >= s.p.missions[j][1])) {
          // La prime entière de la mission, l'avance sur le chrono, puis la même prolongation pour tous, plus longue à chaque niveau.
          let o = Math.max(0, Math.ceil(1000 * s.p.coef) - s.sc); const r = s.reste - RF.prime; s.reussi = true; s.sc += o; s.avanceP = avanceDe(s, r); let a = verser(s); s.primes += o + a; if (!o) { o = a; a = 0; }
          s.reste = s.p.sup; s.filetT = Math.max(s.filetT, 5); evt(s, "reussi", x, y, [o, a]);
        }
      }
    });
  }
  // Les rayons vidés, plus la part de la rangée la plus entamée.
  function rayons(s, x, y) { const i = s.p.missions.findIndex(m => m[0] === "rang"); if (i < 0) return; const v = s.vides + s.rangs.reduce((a, R) => { const k = R.filter(q => !q).length / R.length; return k < 1 ? Math.max(a, k * 0.9) : a; }, 0); if (v > s.faits[i]) mission(s, "rang", v - s.faits[i], x, y); }
  function toucher(s, x, y) { s.serie = s.t - s.serieT < RF.serie ? s.serie + 1 : 1; s.serieT = s.t; if (s.serie > s.st.serie) s.st.serie = s.serie; evt(s, "choc", x, y, s.serie); if (s.serie % 8 === 0) { evt(s, "serie", x, y, [s.serie, gagner(s, PTS.serie)]); } }

  // Contact d'une bille avec une capsule ; C garde la normale et le point touché. Rend true si la bille touchait.
  const C = { nx: 0, ny: 0, cx: 0, cy: 0 };
  function touche(b, x1, y1, x2, y2, r) {
    const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy || 1)));
    const cx = x1 + u * dx, cy = y1 + u * dy, nx = b.x - cx, ny = b.y - cy, d2 = nx * nx + ny * ny, R = (b.r || RB) + r;
    if (d2 >= R * R) return false;
    const d = Math.sqrt(d2) || 1e-6; C.nx = nx / d; C.ny = ny / d; C.cx = cx; C.cy = cy;
    b.x = cx + C.nx * R; b.y = cy + C.ny * R;
    return true;
  }
  const dans = (b, m) => { const r = b.r ? b.r - RB : 0; return b.x > m.gx - r && b.x < m.dx + r && b.y > m.hy - r && b.y < m.by + r; };
  const cogne = (b, m) => dans(b, m) && touche(b, m.x1, m.y1, m.x2, m.y2, m.r);
  // Rebond d'élasticité e sur une surface qui se déplace à (sx, sy). Rend la vitesse d'approche.
  function rebond(b, e, sx, sy) { if (b.e) e = Math.min(0.95, e * b.e); const vn = (b.vx - sx) * C.nx + (b.vy - sy) * C.ny; if (vn < 0) { b.vx -= (1 + e) * vn * C.nx; b.vy -= (1 + e) * vn * C.ny; } return -vn; }
  function rond(b, x, y, r) { const nx = b.x - x, ny = b.y - y, R = r + (b.r || RB), d2 = nx * nx + ny * ny; if (d2 >= R * R || !d2) return false; const d = Math.sqrt(d2); C.nx = nx / d; C.ny = ny / d; C.cx = x + C.nx * r; C.cy = y + C.ny * r; b.x = x + C.nx * R; b.y = y + C.ny * R; return true; }
  const bondir = (b, min) => { const vn = b.vx * C.nx + b.vy * C.ny, so = Math.max(-vn, min); b.vx += (so - vn) * C.nx; b.vy += (so - vn) * C.ny; };

  const POIDS = { lourde: { gr: 1.14, e: 0.72 }, legere: { gr: 0.74, e: 1.2 }, grosse: { r: 10.5 } }, ORDRE = ["lourde", "legere", "grosse"];
  function servir(s, auto) { if (s.p.S.haut) s.billes.push({ x: AXE, y: 42 - s.M.E, vx: 0, vy: 0, lane: true, haut: true, auto, pret: true, immunT: 0, z: 0 }); else s.billes.push({ x: 341, y: 545, vx: 0, vy: 0, lane: true, auto, pret: false, immunT: 0, z: 0 }); s.neuve = true; s.attenteL = 0; s.charge = 0; if (s.T.pesee) { const b = s.billes[s.billes.length - 1]; b.type = ORDRE[s.servies++ % 3]; evt(s, "type", 341, 540, b.type); } evt(s, "servie", 341, 540); }
  // La bille entre en jeu : le filet se tend, une voie s'allume.
  function entrer(s, b) { b.lane = false; if (b.type) Object.assign(b, POIDS[b.type]); if (s.neuve) { s.neuve = false; if (!s.multi) s.filetT = Math.max(s.filetT, s.p.filet); s.voieLum = Math.floor(s.h() * s.voies.length); s.adresse = !b.auto; } }
  function lancer(s, b, force) {
    if (b.haut) { b.pret = false; b.haut = false; b.vx = s.distV * 0.5; b.vy = 40 + 260 * force; entrer(s, b); evt(s, "lance", b.x, b.y, force); return; }
    b.vy = -Math.sqrt((915 + 235 * force) ** 2 * s.p.g / 820 + 2.12 * s.p.g * s.M.E); b.vx = -2 - 4 * s.h(); b.pret = false; evt(s, "lance", 341, 540, force); }

  // Une porte passée : sa lampe s'allume ; toutes passées, un bonus et l'on recommence.
  function porte(s, i, pts, x, y, k) { gagner(s, pts); evt(s, k, x, y, i); if (s.portes[i]) return; s.portes[i] = true; if (s.portes.length > 1 && s.portes.every(Boolean)) { s.portes.fill(false); evt(s, "portes", x, y, gagner(s, PTS.portes)); } }
  // Portes à charnière : la bille les pousse et passe ; une porte à sens unique la retient de l'autre côté.
  function pousser(s, b, ax, ay) {
    const M = s.M;
    for (let i = 0; i < M.battants.length; i++) {
      const m = M.battants[i], u = (b.x - m.x1) * m.tx + (b.y - m.y1) * m.ty; if (u < -4 || u > m.l + 4) continue;
      const d = -(b.x - m.x1) * m.ty + (b.y - m.y1) * m.tx; if (d > RB + 4 || d < -RB - 4) continue;
      const q = s.battants[i], vn = -b.vx * m.ty + b.vy * m.tx;
      if (m.sens && d > 0 && vn < 0) { if (cogne(b, m)) rebond(b, m.e, 0, 0); continue; }
      if (d * vn < 0 && Math.abs(vn) > 30) q.v = Math.sign(vn) * Math.max(Math.abs(q.v), Math.min(17, 5 + Math.abs(vn) / 45));
      const d0 = -(ax - m.x1) * m.ty + (ay - m.y1) * m.tx; if (d0 * d >= 0 && d) continue;
      b.vx *= 0.96; b.vy *= 0.96; if (s.t - q.t > 0.25) { porte(s, i, PTS.porte, b.x, b.y, "porte"); if (b.vy < 0) tir(s, b, "b" + i, b.x, b.y); } q.t = s.t;
    }
    for (let i = 0; i < M.bascules.length; i++) {
      const m = M.bascules[i], q = s.bascules[i]; if (Math.abs(b.x - m.x) > m.l + 14 || Math.abs(b.y - m.y) > m.l + 14) continue;
      const c = Math.cos(q.a) * m.l, d = Math.sin(q.a) * m.l; if (!touche(b, m.x - c, m.y - d, m.x + c, m.y + d, 3)) continue;
      rebond(b, 0.25, -q.v * (C.cy - m.y), q.v * (C.cx - m.x)); if (!q.touche) q.touche = s.t;
    }
  }
  function balancer(s, dt) {
    for (const q of s.battants) if (q.a || q.v) { q.v += (-70 * q.a - 3.4 * q.v) * dt; q.a += q.v * dt; if (Math.abs(q.a) > 1.45) { q.a = Math.sign(q.a) * 1.45; q.v *= -0.3; } if (Math.abs(q.a) < 0.004 && Math.abs(q.v) < 0.05) q.a = q.v = 0; }
    for (let i = 0; i < s.bascules.length; i++) {
      const m = s.M.bascules[i], q = s.bascules[i], av = q.a, but = q.cote * PENTE; q.a = av < but ? Math.min(but, av + 8 * dt) : Math.max(but, av - 8 * dt); q.v = (q.a - av) / dt;
      if (q.touche && (s.t - q.touche > 1.2 || !s.billes.some(b => !b.rampe && Math.hypot(b.x - m.x, b.y - m.y) < m.l + 13))) { q.touche = 0; q.cote = -q.cote; porte(s, s.battants.length + i, PTS.bascule, m.x, m.y, "bascule"); }
    }
  }

  /* ----- Multibille, jackpots, combos ----- */
  function multibille(s, x, y, ajout) {
    s.multi = true; s.st.multibilles++; s.jack = 0; s.superT = 0; s.filetT = Math.max(s.filetT, s.T.multi.sauve || 9); s.auto = true; s.besoin += s.T.multi.plus || 0;
    if (ajout) { s.file = ajout; s.fileT = 0.7; s.src = [x, y]; }
    evt(s, "multi", x, y);
  }
  // Simple, double, triple, puis la trappe s'allume : super jackpot. Une bille martelée ne touche rien.
  function jackpot(s, b, x, y) {
    if (!b.franche) { vaut(s, { franche: false }, x, y, true); return; }
    s.jack++; s.st.jackpots++; const n0 = net(s); gagner(s, PTS.jackpot * Math.min(3, s.jack), true); mission(s, "jackpot", 1, x, y); evt(s, "jackpot", x, y, [net(s) - n0, Math.min(3, s.jack)]);
    if (s.jack >= 3 && s.T.trappe && !(s.superT > 0)) { s.superT = 10; evt(s, "superOn", s.T.trappe[0], s.T.trappe[1]); }
  }
  // Un tir réussi allume les suivants : les prendre à temps double la valeur du combo.
  function tir(s, b, id, x, y) {
    const c = s.combo; if (!b.franche || s.tirs.length < 2) return;
    if (c.t > 0 && c.vise.includes(id)) { c.n++; evt(s, "combo", x, y, [c.n, gagner(s, Math.min(PTS.comboMax, PTS.combo * Math.pow(2, c.n - 1)), true)]); } else c.n = 1;
    if (s.T.glace || s.T.matieres) { c.t = 3.4; c.vise = s.tirs.filter((v, i) => v !== id && !(s.T.glace && !s.glace[i])); return; }      // un autre flacon, une autre matière
    const i = s.tirs.indexOf(id), L = s.tirs.length; c.t = 3.4; c.vise = [s.tirs[(i + 1) % L]]; if (L > 2) c.vise.push(s.tirs[(i + 2) % L]);
  }

  function perdre(s, b) {
    s.billes.splice(s.billes.indexOf(b), 1);
    if (s.filetT > 0 && !s.fini) { s.servir++; s.servirT = 0.4; s.auto = true; evt(s, "filet", b.x, 540); return; }
    evt(s, "perdue", b.x, 540);
    if (enJeu(s) + s.servir + s.file > 0) return;
    s.multi = false; s.serie = 0;
    if (s.reussi) { s.fini = true; return; }
    s.stock--;
    if (s.stock <= 0) { s.fini = true; s.panne = "plus de bille"; return; }
    s.servir = 1; s.servirT = RF.attente; s.auto = false;
    if (s.p.gout === 1) s.clapets = [true, true];
  }

  // Frappe franche (niveaux marqués franc) : l'objectif ne compte que pour une bille envoyée par un batteur, et un batteur martelé dans le
  // vide ne compte plus. Un appui est vide si aucune bille n'est à portée d'un batteur ; au troisième en VIDE secondes, il est mou.
  const VIDE = 6.5, VIDES = 3, RAFALE = 1.6, RAFALES = 5, TAMPON = 0.12;
  function appuis(s) {
    for (const [c, av] of [["g", "avG"], ["d", "avD"]]) {
      if (s[c] && !s[av]) { s.leveeT[c] = s.t; if (!s.billes.some(b => b.pret)) { const K = s.coups[c]; while (K.length && s.t - K[0] > RAFALE) K.shift(); K.push(s.t); } }
      if (s[c] && !s[av] && !s.billes.some(b => b.pret)) { const L = s.vides2[c]; while (L.length && s.t - L[0] > VIDE) L.shift(); if (!s.bat.some(q => s.billes.some(b => !b.lane && !b.rampe && Math.abs(b.x - q.x - q.sens * q.long / 2) < q.long / 2 + 16 && b.y > q.y - 50 && b.y < q.y + 44))) L.push(s.t); }
      s[av] = s[c];
    }
  }
  const martele = (s, c) => s.vides2[c].filter(t => s.t - t < VIDE).length >= VIDES || s.coups[c].filter(t => s.t - t < RAFALE).length >= RAFALES;
  // La bille vaut-elle pour l'objectif ? Sinon, le dire, une fois de temps en temps.
  function vaut(s, b, x, y, fort) { if (!(s.p.franc || fort) || b.franche || s.p.offert && b.franche === undefined) return true; if (s.t - s.mouT > 2.5) { s.mouT = s.t; evt(s, "mou", x, y, martele(s, "g") || martele(s, "d")); } return false; }

  function unPas(s) {
    const dt = PAS, p = s.p, T = s.T, M = s.M;
    s.t += dt; appuis(s);
    for (const b of s.bat) {
      if (b.lacheT > 0) b.lacheT -= dt; const vise = ((b.d ? s.d : s.g) || s.t - s.leveeT[b.d ? "d" : "g"] < TAMPON) && !(b.lacheT > 0) ? b.leve : b.repos, av = b.ang, w = vise < av ? -RF.monte : vise > av ? RF.descend : 0;
      let n = av + w * dt; if ((w < 0 && n < vise) || (w > 0 && n > vise)) n = vise;
      b.vit = (n - av) / dt; b.ang = n;
    }
    // Le lanceur : une bille à la fois dans le couloir. Tenir puis relâcher un batteur arme et tire ; sans geste, elle part toute seule.
    if (s.servir > 0 && (s.servirT -= dt) <= 0 && !s.billes.some(b => b.lane)) { s.servir--; servir(s, s.auto || s.billes.length > 0); s.servirT = 0.8; }
    const presse = s.g || s.d;
    for (const b of s.billes) if (b.lane && b.pret) {
      s.attenteL += dt;
      if (b.auto) { if (s.attenteL > 0.5) lancer(s, b, 0.2 + 0.6 * s.h()); }
      else if (presse && s.arme) s.charge = Math.min(1, s.charge + dt / 0.8);
      else if (s.charge > 0) { lancer(s, b, s.charge); s.charge = 0; }
      else if (s.attenteL > 6) lancer(s, b, 0.5);
      if (!presse) s.arme = true;
    } else if (b.lane) s.arme = !presse;
    // Le chrono ne court que si une bille est en jeu.
    let active = false; for (const b of s.billes) if (!b.lane && !b.bloquee) active = true;
    if (active) { s.reste -= dt; s.joue += dt; if (s.filetT > 0 && (s.filetT -= dt) <= 0 && s.multi) evt(s, "filetfin", AXE, 524); if (s.reste <= 0) { s.reste = 0; s.fini = true; if (!s.reussi) s.panne = "temps écoulé"; return; } }
    if (s.cafeT > 0) s.cafeT -= dt;
    let nb = 0, enRampe = false; for (const b of s.billes) if (!b.lane && !b.bloquee) { nb++; if (b.rampe) enRampe = true; } s.mult = Math.max(1, Math.min(4, nb)); s.qui = null;
    if (s.multi && nb <= 1 && !s.file && !s.lib && !s.servir && !s.billes.some(b => b.lane)) { s.multi = false; s.superT = 0; evt(s, "finmulti", AXE, 300); }
    if (s.superT > 0 && (s.superT -= dt) <= 0) { s.jack = 0; evt(s, "superOff", AXE, 300); }
    if (s.combo.t > 0 && !enRampe && (s.combo.t -= dt) <= 0) s.combo.n = 0;
    if (s.file > 0 && (s.fileT -= dt) <= 0) { s.file--; s.fileT = 0.55; s.billes.push({ x: s.src[0], y: s.src[1], vx: (s.h() - 0.5) * 260, vy: 120 + 80 * s.h(), immunT: 0.7, z: 0 }); evt(s, "sort", s.src[0], s.src[1]); }
    balancer(s, dt);
    if (T.carrousel) s.manegeA += T.carrousel.w * (s.multi ? 1.4 : 1) * dt;
    if (T.pont) { const bas = Math.sin(s.t * 6.2832 / T.pont.per) > -0.25; if (bas !== s.pontBas) { s.pontBas = bas; evt(s, "pont", 110, 220, bas); } }
    // Tourniquets, rangées à relever, glace à reformer, patrons.
    for (const q of s.tourn) if (q.du > 0) { q.a += q.v * dt; q.v = Math.max(6, q.v * (1 - 0.9 * dt)); if (q.a > Math.PI) { q.a -= Math.PI; q.du--; gagner(s, Math.round(PTS.tour * (q.v > 26 ? 3 : q.v > 16 ? 2 : 1))); if (q.vaut) mission(s, "tour", 1, q.x, q.y); if (!q.du) q.a = 0; } }
    s.rangT.forEach((v, i) => { if (v > 0 && s.t > v && !s.billes.some(b => M.rangs[i].some(m => dans(b, m)))) { s.rangs[i].fill(true); s.rangT[i] = -1; evt(s, "releve", M.rangs[i][1].x1, M.rangs[i][1].y1, i); } });
    if (s.glaceT > 0 && s.t > s.glaceT && !s.billes.some(b => T.glace.some(o => Math.hypot(b.x - o[0], b.y - o[1]) < o[2] + 20))) { s.glace.fill(2); s.glaceT = -1; }
    for (const q of s.patrons) if (!q.mort) { q.t += dt; const x = q.x0 + q.amp * Math.sin(q.t * 6.2832 / q.per * (q.pv <= q.max / 2 ? 1.3 : 1)); q.vx = Math.max(-300, Math.min(300, (x - q.x) / dt)); q.x += q.vx * dt; }
    // Libération des billes chargées : l'une après l'autre.
    if (s.lib > 0 && (s.libT -= dt) <= 0) { const b = s.billes.find(b => b.bloquee); s.lib--; s.libT = 0.55; if (b) { b.bloquee = false; b.puits = null; b.vx = (s.h() - 0.5) * 160; b.vy = 230 + 40 * s.h(); b.immunT = 0.7; evt(s, "sort", b.x, b.y); } }

    for (let k = s.billes.length - 1; k >= 0; k--) { const b = s.billes[k]; if (!b) continue; s.qui = b; if (b.immunT > 0) b.immunT -= dt; if (b.bloquee) continue; if (b.puits) dansPuits(s, b, dt); else if (b.rampe) surRampe(s, b, dt); else libre(s, b, dt); if (s.fini) return; if (s.billes[k] === b) debloquer(s, b); }
    s.qui = null;
    for (let i = 0; i < s.billes.length; i++) for (let j = i + 1; j < s.billes.length; j++) {        // deux billes se choquent
      const a = s.billes[i], b = s.billes[j]; if (a.bloquee || b.bloquee || a.rampe || b.rampe || a.puits || b.puits || a.lane !== b.lane) continue;
      const nx = b.x - a.x, ny = b.y - a.y, d = Math.hypot(nx, ny); const D = (a.r || RB) + (b.r || RB); if (d >= D || !d) continue;
      const ux = nx / d, uy = ny / d, m = (D - d) / 2, vn = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      a.x -= ux * m; a.y -= uy * m; b.x += ux * m; b.y += uy * m;
      if (vn < 0) { const q = -0.96 * vn; a.vx -= q * ux; a.vy -= q * uy; b.vx += q * ux; b.vy += q * uy; }
    }
  }
  // Déblocage, deux secondes au plus. Le geste du joueur ne remet jamais ce compte à zéro : tapoter le batteur prolongeait le blocage.
  // Petit cadre : la bille ne bouge presque plus. Grand cadre : elle tourne en rond, sans marquer (ou en marquant depuis longtemps).
  // Bille gardée sur un batteur tenu levé : c'est le batteur qui se relâche un instant. Ailleurs, une petite secousse.
  const cadre = (b, k, t, x, y, cote, neuf) => { const c = b[k]; if (!c || neuf || Math.max(c[1], x) - Math.min(c[0], x) > cote || Math.max(c[3], y) - Math.min(c[2], y) > cote) { b[k] = [x, x, y, y, t]; return 0; } c[0] = Math.min(c[0], x); c[1] = Math.max(c[1], x); c[2] = Math.min(c[2], y); c[3] = Math.max(c[3], y); return t - c[4]; };
  const LACHE = 0.34;
  function debloquer(s, b) {
    if (b.pret || b.puits || b.bloquee) { b.c1 = b.c2 = b.c3 = b.c4 = b.an = b.an2 = null; return; }
    const pts = s.pts !== b.vuPts; b.vuPts = s.pts;
    const q = !b.rampe && !b.lane && s.bat.find(q => (q.d ? s.d : s.g) && Math.hypot(b.x - q.x, b.y - q.y) < q.long + 24 && b.y < q.y + 12);
    const c1 = cadre(b, "c1", s.t, b.x, b.y, 46), c2 = cadre(b, "c2", s.t, b.x, b.y, 110, pts), c3 = cadre(b, "c3", s.t, b.x, b.y, 110), c4 = cadre(b, "c4", s.t, b.x, b.y, 62);
    // Dernier recours : les positions du dernier instant, dix par seconde ; toutes à moins de 30 px de la plus ancienne, la bille n'avance pas.
    const seuil = s.billes.length > 1 ? 1.4 : 1.55, H = b.an || (b.an = []); if (!H.length || s.t - H[H.length - 1][2] >= 0.1) { H.push([b.x, b.y, s.t]); while (H.length > 1 && s.t - H[1][2] >= seuil) H.shift(); }
    if (!b.an2 || Math.hypot(b.x - b.an2[0], b.y - b.an2[1]) > 30) b.an2 = [b.x, b.y, s.t];                                  // et, en plus, son point d'ancrage : les deux critères se complètent
    const ferme = s.t >= (b.suite || 0) && (s.t - b.an2[2] > seuil || s.t - H[0][2] >= seuil && H.every(h => Math.hypot(h[0] - H[0][0], h[1] - H[0][1]) <= 30));
    if (!ferme && c1 < (q ? 1.3 : 1.5) && c2 < 1.95 && c3 < 6 && !(q && c4 > 1.55)) return;
    b.c1 = b.c2 = b.c3 = b.c4 = null; s.debloques++; if (ferme) b.suite = s.t + 0.25;               // nouvelle poussée dans un quart de seconde au plus tôt, jamais à chaque pas (elle clouait la bille au dôme)
    if (q && !ferme) { for (const z of s.bat) if (!!z.d === !!q.d) z.lacheT = LACHE; evt(s, "lache", b.x, b.y); return; }
    const pres = q || !b.lane && s.bat.find(z => Math.hypot(b.x - z.x, b.y - z.y) < z.long + 16 && b.y < z.y + 12);
    if (pres) for (const z of s.bat) z.lacheT = 0.6;
    if (b.rampe) b.v = b.passe ? 260 : -160; else if (pres) { b.vx = pres.sens * (230 + 90 * s.h()); b.vy = -70; } else {          // sur un batteur : vers son bout, la fronde barre le haut
      const dehors = !b.lane && ferme && s.t - (b.der || -9) < 0.6; b.der = s.t;                // la première poussée n'a pas suffi : franchement de côté, vers le large
      b.vx = b.lane ? 0 : dehors ? (b.x < AXE ? 1 : -1) * 460 : (s.h() - 0.5) * 380; b.vy = dehors ? -60 : b.y < 60 - s.M.E ? 160 : -360; }
    evt(s, "pousse", b.x, b.y);
  }
  function dansPuits(s, b, dt) {
    const o = s.T.puits[b.puits - 1]; b.x += (o.x - b.x) * Math.min(1, dt * 14); b.y += (o.y - b.y) * Math.min(1, dt * 14);
    if ((b.puitsT -= dt) > 0) return;
    if (o.tube !== undefined) { const q = s.T.puits[o.tube]; b.puits = null; b.immunT = 0.8; b.x = q.x; b.y = q.y; b.vx = q.vx * (0.8 + 0.4 * s.h()); b.vy = q.vy; evt(s, "sort", b.x, b.y); return; }
    b.puits = null; b.immunT = 0.7; b.vx = o.vx * (o.cafe ? 0.85 + 0.3 * s.h() : (s.h() - 0.5) * 2.4); b.vy = o.vy * (0.9 + 0.2 * s.h()); evt(s, "sort", b.x, b.y);
  }
  function entrerPuits(s, b, i) {
    const o = s.T.puits[i]; b.puits = i + 1; b.puitsT = 0.8; b.vx = b.vy = 0;
    if (o.fosse) { gagner(s, PTS.voie); evt(s, "fosse", o.x, o.y); return; }
    tir(s, b, "p" + i, o.x, o.y);
    if (o.tube !== undefined) { b.puitsT = 1.1; gagner(s, PTS.puits); evt(s, "tube", o.x, o.y); return; }
    if (o.aimant) { evt(s, "aimant", o.x, o.y); if (vaut(s, b, o.x, o.y)) { gagner(s, PTS.puits); mission(s, "aimant", 1, o.x, o.y); } if (!o.charge) return; }
    if (o.tresor) { if (s.multi) jackpot(s, b, o.x, o.y); else evt(s, "tresor", o.x, o.y, gagner(s, PTS.jackpot)); return; }
    if (o.charge && !s.multi) {
      if (!vaut(s, b, o.x, o.y)) return;
      s.charges++; const n0 = net(s); gagner(s, PTS.puits); mission(s, "charge", 1, o.x, o.y); evt(s, "charge", o.x, o.y, [s.charges, s.besoin, net(s) - n0]);
      b.bloquee = true;
      if (s.charges >= s.besoin) { s.charges = 0; multibille(s, o.x, o.y, 0); s.lib = s.billes.filter(q => q.bloquee).length; s.libT = 1; s.servir = 1; s.servirT = 1.4; }
      else { s.servir = 1; s.servirT = 0.7; s.auto = false; }
    } else if (o.charge) jackpot(s, b, o.x, o.y);
    else if (o.cafe) { gagner(s, PTS.puits); if (s.cafeT <= 0) { s.cafeT = 20; s.reste = Math.min(s.reste + 6, s.p.temps + 10); evt(s, "cafe", o.x, o.y); } else evt(s, "puits", o.x, o.y); }
  }
  function surRampe(s, b, dt) {
    const r = s.M.rampes[b.rampe - 1], q = r.en(b.s), q2 = r.en(Math.min(r.long, b.s + 4));
    b.v += (s.p.g * r.doux * q.ty - 620 * (q2.z - q.z) / 4) * dt;
    if (b.s > r.long * 0.42 && !b.passe) { b.passe = true; const n0 = net(s); gagner(s, PTS.rampe); s.st.rampes++; if (!s.reussi && vaut(s, b, q.x, q.y)) mission(s, s.T.aiguille ? (b.rampe === 1 ? "gauche" : "droite") : "rampe", 1, q.x, q.y); evt(s, "rampe", q.x, q.y, net(s) - n0); toucher(s, q.x, q.y); tir(s, b, "r" + (b.rampe - 1), q.x, q.y);
      const m = s.T.multi; if (m && s.multi && m.mode !== "billes") jackpot(s, b, q.x, q.y);
      else if (m && m.mode === "rampes" && !s.multi && b.franche) { s.rampesM++; evt(s, "verrou", q.x, q.y, [s.rampesM, s.besoin]); if (s.rampesM >= s.besoin) { s.rampesM = 0; multibille(s, s.T.trappe[0], s.T.trappe[1], m.ajout); } } }
    if (b.passe && b.v < r.mini) b.v = Math.min(r.mini, b.v + 900 * dt);
    b.v = Math.min(b.v, 620); b.s += b.v * dt;
    if (b.s <= 0) { const e = r.en(0); b.x = e.x; b.y = e.y + 4; b.vx = -e.tx * 60 + (s.h() - 0.5) * 30; b.vy = Math.max(70, -b.v); b.rampe = 0; b.z = 0; b.immunT = 0.35; return; }
    if (b.s >= r.long) { const e = r.en(r.long), v = Math.min(b.v, 240); b.x = e.x; b.y = e.y; b.vx = e.tx * v * 0.4; b.vy = e.ty * v; b.rampe = 0; b.z = 0; return; }
    const e = r.en(b.s); b.x = e.x; b.y = e.y; b.z = e.z; b.vx = e.tx * b.v; b.vy = e.ty * b.v;
  }
  function libre(s, b, dt) {
    const T = s.T, M = s.M, E = M.E, ax = b.x, ay = b.y;
    if (b.pret && b.haut) { const x = AXE + 74 * Math.sin(s.t * 1.7); s.distV = 74 * 1.7 * Math.cos(s.t * 1.7); b.x = x; b.y = 42 - E; b.vx = b.vy = 0; return; }
    if (b.pret) { b.x = 341; b.y = 545 + 9 * s.charge; b.vx = b.vy = 0; return; }
    b.vy += s.p.g * (b.gr || 1) * dt;
    if (T.zones) for (const z of T.zones) if (b.x > z.x && b.x < z.x + z.w && b.y > z.y && b.y < z.y + z.h && !b.lane) { const f = z.per ? Math.sin(s.t * 6.2832 / z.per) : 1; b.vx += z.ax * f * dt; b.vy += z.ay * f * dt; }
    if (T.matieres && !b.lane && b.y > 96 && b.y < 330) { const z = T.matieres.find(z => b.x >= z.x && b.x < z.x + z.w); b.e = z && z.mat === "gomme" ? 1.7 : z && z.mat === "bois" ? 0.55 : 0; const f = z && z.mat === "bois" ? 1.5 : z && z.mat === "verre" ? -0.25 : 0; b.vx *= 1 - f * dt; b.vy *= 1 - f * dt; } else if (T.matieres) b.e = 0;
    b.vx *= 1 - 0.06 * dt; b.vy *= 1 - 0.06 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.lane) {
      if (b.y > 545 && b.vy >= 0) { b.y = 545; if (b.vy > 60) b.vy *= -0.25; else { b.vx = b.vy = 0; if (!b.pret) { b.pret = true; s.attenteL = 0; } } }
      if (b.x < 321) entrer(s, b);
    }
    for (const q of s.bat) {
      if (Math.abs(b.x - q.x) > q.long + 18 || Math.abs(b.y - q.y) > q.long + 18) continue;
      const e = bout(q);
      // batteur effilé : 8 au pivot, 5 au bout
      const dx = e[0] - q.x, dy = e[1] - q.y, u = Math.max(0, Math.min(1, ((b.x - q.x) * dx + (b.y - q.y) * dy) / (q.long * q.long)));
      if (!touche(b, q.x, q.y, e[0], e[1], 8 - 3 * u)) continue;
      if (q.vit < 0) b.franche = !martele(s, q.d ? "d" : "g"); const w = q.vit * q.sens; rebond(b, 0.3, -w * (C.cy - q.y), w * (C.cx - q.x));
    }
    for (const m of M.murs) if (cogne(b, m)) rebond(b, m.e, 0, 0);
    if (!b.lane && cogne(b, M.porte)) rebond(b, 0.45, 0, 0);
    for (const f of M.frondes) {
      const i = f.i;
      if (cogne(b, f.ab)) rebond(b, 0.45, 0, 0); if (cogne(b, f.bc)) rebond(b, 0.45, 0, 0);
      if (!cogne(b, f.ac)) continue;
      const vn = b.vx * f.n[0] + b.vy * f.n[1];
      if (C.nx * f.n[0] + C.ny * f.n[1] > 0.3 && vn < -50) { const so = Math.max(-vn, RF.fronde); b.vx += (so - vn) * f.n[0]; b.vy += (so - vn) * f.n[1]; gagner(s, PTS.fronde); s.frondeT[i] = s.t; toucher(s, C.cx, C.cy); }
      else rebond(b, 0.45, 0, 0);
    }
    if (!b.lane && s.portes.length) pousser(s, b, ax, ay);
    for (const o of M.plots) if (rond(b, o[0], o[1], o[2])) rebond(b, 0.6, 0, 0);
    for (let i = 0; i < T.bouchons.length; i++) { const o = T.bouchons[i]; if (rond(b, o[0], o[1], o[2])) { bondir(b, RF.kick * (s.multi ? 1.12 : 1)); gagner(s, PTS.bouchon); s.tapeT[i] = s.t; toucher(s, C.cx, C.cy); } }
    for (let i = 0; i < M.etiq.length; i++) {
      if (!cogne(b, M.etiq[i]) || rebond(b, 0.5, 0, 0) < 40) continue;
      const x = C.cx, y = C.cy; toucher(s, x, y); s.etiqT[i] = s.t;
      if (T.ronde) { if (i !== s.ronde || !vaut(s, b, x, y)) { gagner(s, PTS.deja); continue; } const n0 = net(s); gagner(s, PTS.etiquette * 2); s.ronde = (i + 1 + Math.floor(s.h() * (M.etiq.length - 1))) % M.etiq.length; mission(s, "ronde", 1, x, y); evt(s, "ronde", x, y, net(s) - n0); continue; }
      if (T.matieres && s.tirs.length) tir(s, b, "m" + T.matieres.findIndex(z => x >= z.x && x <= z.x + z.w), x, y);
      if (s.etiq[i]) { gagner(s, PTS.deja); continue; }
      if (!vaut(s, b, x, y)) { gagner(s, PTS.deja); continue; }
      s.etiq[i] = true; const n0 = net(s); gagner(s, PTS.etiquette); mission(s, "etiq", 1, x, y); evt(s, "etiq", x, y, net(s) - n0);
      if (s.etiq.every(Boolean)) { s.etiq.fill(false); evt(s, "lot", x, y, gagner(s, PTS.rang)); }
    }
    for (const m of M.leviers) if (cogne(b, m) && rebond(b, 0.5, 0, 0) > 40 && s.t - s.levT > 0.4) { s.levT = s.t; s.aig = 1 - s.aig; toucher(s, C.cx, C.cy); gagner(s, PTS.cible); evt(s, "levier", C.cx, C.cy, s.aig); }
    if (T.carrousel) {                                                         // le plateau entraîne la bille, ses plots la frappent
      const o = T.carrousel, dx = b.x - o.x, dy = b.y - o.y, w = o.w * (s.multi ? 1.4 : 1);
      if (dx * dx + dy * dy < o.r * o.r) { const k = 2.2 * dt; b.vx += (-w * dy - b.vx) * k; b.vy += (w * dx - b.vy) * k; }
      if (Math.abs(dx) < o.r + 12 && Math.abs(dy) < o.r + 12) for (let i = 0; i < o.n; i++) { const a = s.manegeA + i * 6.2832 / o.n, R0 = o.r - 14, X = o.x + Math.cos(a) * R0, Y0 = o.y + Math.sin(a) * R0; if (!rond(b, X, Y0, 7)) continue; rebond(b, 0.7, -w * Math.sin(a) * R0, w * Math.cos(a) * R0); bondir(b, 210); if (s.t - s.manegeT < 0.12) continue; s.manegeT = s.t; toucher(s, C.cx, C.cy); if (vaut(s, b, C.cx, C.cy)) { gagner(s, PTS.voie); mission(s, "manege", 1, C.cx, C.cy); evt(s, "plot", C.cx, C.cy); } }
    }
    for (let i = 0; i < M.rangs.length; i++) for (let j = 0; j < M.rangs[i].length; j++) {
      if (!s.rangs[i][j] || !cogne(b, M.rangs[i][j]) || rebond(b, 0.4, 0, 0) < 40) continue;
      const x = C.cx, y = C.cy; if (!vaut(s, b, x, y)) { gagner(s, PTS.deja); toucher(s, x, y); continue; }
      s.rangs[i][j] = false; gagner(s, PTS.cible); toucher(s, x, y); evt(s, "cible", x, y);
      rayons(s, x, y);
      if (s.rangs[i].every(v => !v)) { s.rangT[i] = s.t + (s.patrons.some(q => q.nom === "automate" && !q.mort) ? 9 : 2.5); s.vides++; const n0 = net(s); gagner(s, PTS.rang); rayons(s, x, y); evt(s, "rang", x, y, net(s) - n0); }
    }
    for (let i = 0; i < s.tourn.length; i++) { const m = T.tourn[i]; if (b.x > m[0] && b.x < m[2] && (ay - m[1]) * (b.y - m[1]) < 0) { const q = s.tourn[i]; q.v = Math.min(40, Math.abs(b.vy) / 14); q.vaut = !!b.franche; q.x = b.x; q.y = b.y; q.du = Math.min(9, 1 + Math.round(Math.abs(b.vy) / 110)); evt(s, "tour", b.x, b.y); if (b.vy < 0) tir(s, b, "t" + i, b.x, b.y); } }
    if (T.glace) for (let i = 0; i < T.glace.length; i++) {
      const o = T.glace[i]; if (!s.glace[i] || !rond(b, o[0], o[1], o[2])) continue;
      const v = rebond(b, 0.75, 0, 0); if (v < 60 || !vaut(s, b, C.cx, C.cy)) continue;
      s.glace[i] = b.type === "lourde" ? 0 : s.glace[i] - 1; const n0 = net(s), brise = !s.glace[i]; gagner(s, PTS.glace);
      if (brise) { mission(s, "glace", 1, o[0], o[1]); if (s.glace.every(v => !v)) { s.glaceT = s.t + 2.5; gagner(s, PTS.rang); } }
      evt(s, brise ? "brise" : "fele", o[0], o[1], net(s) - n0); toucher(s, C.cx, C.cy); if (T.pesee) tir(s, b, "g" + i, o[0], o[1]);
    }
    for (const q of s.patrons) {
      if (q.mort) continue;
      const px = Math.max(q.x - q.w / 2 + 6, Math.min(q.x + q.w / 2 - 6, b.x)), py = Math.max(q.y - q.h / 2 + 6, Math.min(q.y + q.h / 2 - 6, b.y));
      if (!rond(b, px, py, 6)) { if (Math.abs(b.x - q.x) < q.w / 2 - 6 && Math.abs(b.y - q.y) < q.h / 2 - 6) { b.y = q.y + q.h / 2 + RB; b.vy = Math.abs(b.vy); } continue; }
      const v = rebond(b, 0.7, q.vx, 0); if (v < 70 || s.t - q.coupT < 0.18 || !vaut(s, b, C.cx, C.cy)) continue;
      q.coupT = s.t; q.pv--; toucher(s, C.cx, C.cy); const n0 = net(s); gagner(s, PTS.patron);
      const total = s.patrons.reduce((a, z) => a + z.max + (z.puis && !z.ne ? z.puis.reduce((c, w) => c + w.pv, 0) : 0), 0), part = 1 / total;
      if (q.pv > 0) { const x = C.cx, y = C.cy; mission(s, "patron", part * 0.96, q.x, q.y); evt(s, "coup", x, y, net(s) - n0); continue; }
      q.mort = s.t; q.ne = true;
      if (q.puis) { mission(s, "patron", part * 0.96, q.x, q.y); s.patrons.push(...q.puis.map(z => naitre(z, s.p.dur))); evt(s, "dedouble", q.x, q.y); if (T.multi && T.multi.mode === "patron" && !s.multi) multibille(s, q.x, q.y, T.multi.ajout); }
      else if (s.patrons.every(z => z.mort)) { gagner(s, PTS.abattu); s.st.patrons++; mission(s, "patron", 1, q.x, q.y); if (T.multi && T.multi.mode === "patron" && !q.puis && !T.patrons[0].puis && !s.multi) multibille(s, q.x, q.y + 24, T.multi.ajout); }
      else mission(s, "patron", part * 0.96, q.x, q.y);
      evt(s, "abattu", q.x, q.y, net(s) - n0); break;
    }
    // Un patron abattu revient pendant les heures supplémentaires ou tant que d'autres missions restent : il vaut toujours des points.
    if (s.patrons.length && !(T.multi && T.multi.mode === "patron" && s.multi) && s.patrons.every(z => z.mort && s.t - z.mort > 6)) { const y = s.patrons[0].y; if (!s.billes.some(q => Math.abs(q.y - y) < 40)) { s.retours++; s.patrons = T.patrons.map(q => naitre(q, s.p.dur + 3 * s.retours)); } }
    if (s.superT > 0 && b.franche && b.vy < -60 && Math.hypot(b.x - T.trappe[0], b.y - T.trappe[1]) < 17) { s.superT = 0; s.jack = 0; s.st.jackpots++; evt(s, "super", T.trappe[0], T.trappe[1], gagner(s, PTS.super, true)); }
    if (T.puits && !(b.immunT > 0)) for (const o of T.puits) if (o.aimant) { const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d < o.aimant && d > 1) { const f = 2600 * (1 - d / o.aimant) + 700; b.vx += dx / d * f * dt; b.vy += dy / d * f * dt; b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; } }
    if (T.puits && !(b.immunT > 0)) for (let i = 0; i < T.puits.length; i++) { const o = T.puits[i]; if (Math.hypot(b.x - o.x, b.y - o.y) < 11 && Math.hypot(b.vx, b.vy) < 680) { entrerPuits(s, b, i); return; } }
    if (M.rampes.length && !(b.immunT > 0) && !b.lane) for (let i = 0; i < M.rampes.length; i++) {
      if (T.aiguille && i !== s.aig || T.pont && !s.pontBas) continue; const r = M.rampes[i], e = r.entree; if (Math.abs(b.x - e[0]) > 14 || b.y > e[1] || b.y < e[1] - 14 || b.vy > -40) continue;
      b.rampe = i + 1; b.s = 1 + e[1] - b.y; b.v = Math.hypot(b.vx * 0.3, b.vy); b.passe = false; return;
    }
    // Les voies du haut : une lampe par voie ; les trois allumées tendent le filet, puis offrent la bille de secours.
    if (!b.lane && ay < 76 - E && b.y >= 76 - E) for (let i = 0; i < s.voies.length; i++) if (Math.abs(b.x - s.p.S.voies[i]) < (s.voies.length === 2 ? 28 : 18)) {
      if (s.adresse && i === s.voieLum) { s.filetT += 5; evt(s, "adresse", b.x, b.y, gagner(s, PTS.adresse)); }
      s.adresse = false; gagner(s, PTS.voie); evt(s, "voie", b.x, b.y);
      if (!s.voies[i]) { s.voies[i] = true; if (s.voies.every(Boolean)) { s.voies.fill(false); s.seriesVoies++; gagner(s, PTS.voies); s.filetT = Math.max(s.filetT, 8); if (s.p.gout === 1) s.clapets = [true, true]; if (!s.secours) { s.secours = true; s.stock = Math.min(RF.billes + RF.reserveMax, s.stock + 1); evt(s, "secours", b.x, b.y); } else evt(s, "voies", b.x, b.y); } }
    }
    if (b.y > 130 - E) s.adresse = false;
    // Gouttières à clapet : la bille est renvoyée une fois.
    if (!b.lane && b.y > 415 && b.y < 470 && b.vy > 0) { const i = b.x < 33 ? 0 : b.x > 305 ? 1 : -1; if (i >= 0 && s.clapets[i]) { s.clapets[i] = false; b.vy = -820; b.vx = 0; evt(s, "clapet", b.x, b.y); } }
    // Filets de sécurité : une bille ne sort jamais du plateau.
    if (!b.lane && b.y < 470) { const x = Math.max(10 + RB, Math.min(328 - RB, b.x)); if (Math.abs(x - b.x) > 3 && b.y > 112 - E) s.echappees++; if (b.y > 112 - E) b.x = x; }
    if (b.y < 110 - E) { const ex = (b.x - DOME.x) / (DOME.a - RB), ey = (b.y - DOME.y + E) / (DOME.b - RB), d = Math.hypot(ex, ey); if (d > 1.02) { b.x = DOME.x + ex / d * (DOME.a - RB); b.y = DOME.y - E + ey / d * (DOME.b - RB); } }
    const v = Math.hypot(b.vx, b.vy), vm = b.lane ? 1300 + E * 0.8 : VMAX; if (v > vm) { b.vx *= vm / v; b.vy *= vm / v; }
    if (b.y > BAS && !b.lane) perdre(s, b);
    else if (!(b.x > -20 && b.x < 380 && b.y > -20 - E && b.y < 700)) { s.echappees++; s.billes.splice(s.billes.indexOf(b), 1); s.servir++; s.servirT = 0.3; s.auto = true; }
  }
  // Secouer la table : les batteurs retombent et les billes reçoivent une bourrade. Trois fois par niveau, sans effet sous les batteurs.
  function secouer(s) {
    if (s.fini || s.tilts >= RF.tilts || s.t - s.tiltT < RF.tiltPause) return false;
    s.tilts++; s.tiltT = s.t; s.g = s.d = false;
    for (const b of s.billes) if (!b.lane && !b.rampe && !b.puits && !b.bloquee && b.y < 490) { b.vx += (s.h() - 0.5) * 320; b.vy = Math.min(b.vy, 0) - 300;}
    evt(s, "tilt", AXE, 300, RF.tilts - s.tilts);
    return true;
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const reserveApres = s => s.reussi ? Math.max(0, Math.min(RF.reserveMax, s.stock - RF.billes)) : 0;
  const coeur = { AVANCE, palier, ETALON, vaudrait, plan, creer, pas, unPas, secouer, multibille, score, avance, enJeu, bout, reserveApres, PAS, RB, RF, PTS, unite, TABLES, STRUCT, DESSINES, BATTEURS, ETAGE };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }
  /* ================= Le dessin ================= */
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";   // chargé une fois pour toutes les tables ; sans l'image, un P
  const { W, N, C: CR, Y, O, P, V, G, R, monter, boucle, texte, trait, vib } = PharmacoSocle, HAUT = 52, BANDE = 604;
  // La bande du bas porte les deux touches des batteurs : elle prend la hauteur que l'écran laisse libre, et 54 au moins. Le plateau finit à BANDE.
  let H = 658;
  function hauteurPour(el) {
    const av = el.previousElementSibling, vv = window.visualViewport, barre = av && av.classList.contains("eg-jbar") ? av.offsetHeight : 0;
    if (!document.documentElement.classList.contains("eg-plein")) return 658;
    return Math.max(658, Math.min(716, Math.floor(W * ((vv ? vv.height : window.innerHeight) - barre - 14) / ((vv ? vv.width : window.innerWidth) - 12))));
  }
  const { picto } = PharmacoSocle;
  // Plateau en légère perspective : le haut est plus loin. k : échelle à cette profondeur ; z : hauteur au-dessus du plateau.
  const KT = 0.86, Y0 = 60, Y1 = 598;
  const ech = y => 1 / (1 + (1 - (y - 14) / 552) * (1 / KT - 1));
  const px = (x, y) => 180 + (x - 180) * ech(y), py = (y, z) => { const k = ech(y); return Y0 + (Y1 - Y0) * (k - KT) / (1 - KT) - (z || 0) * k * 0.62; };
  // Hauteur d'image ajoutée au-dessus par une table longue ; la caméra glisse dessus.
  const surplus = E => E ? Math.round(py(18) - py(18 - E)) : 0;
  const THEMES = [
    { sol: ["#2F1580", "#6A45C4"], mur: "#ECD567", vif: "#EC7739", clair: "#B9A6F0" }, { sol: ["#5B2F1A", "#B06F38"], mur: "#F3DDB4", vif: "#3E9B76", clair: "#F0B775" },
    { sol: ["#0C4351", "#22869A"], mur: "#FFFBF2", vif: "#EC7739", clair: "#8FE0E8" }, { sol: ["#4E0D2B", "#A92F50"], mur: "#ECD567", vif: "#8FC7E8", clair: "#F0A0B4" },
    { sol: ["#1F2C44", "#50698E"], mur: "#EC7739", vif: "#ECD567", clair: "#A9BEDB" }, { sol: ["#1F5E95", "#8CC4E6"], mur: "#FFFFFF", vif: "#E5B4D9", clair: "#E4F5FF" },
    { sol: ["#36401A", "#85943F"], mur: "#ECD567", vif: "#EC7739", clair: "#D5E08F" }, { sol: ["#0B0930", "#2B2670"], mur: "#8FC7E8", vif: "#ECD567", clair: "#7D78D0" },
    { sol: ["#6A300C", "#D08A3A"], mur: "#FFFBF2", vif: "#D8402B", clair: "#F6CF95" }, { sol: ["#26076D", "#9A3BA8"], mur: "#ECD567", vif: "#3E9B76", clair: "#E5B4D9" },
    { sol: ["#101C3E", "#3A63A8"], mur: "#E8604C", vif: "#D8402B", clair: "#9CC4F5" }, { sol: ["#0B3A33", "#2B9A80"], mur: "#ECD567", vif: "#EC7739", clair: "#A6F0DA" },
    { sol: ["#2E3444", "#8A94AB"], mur: "#8FC7E8", vif: "#6A45C4", clair: "#DDE6F5" }, { sol: ["#541034", "#D4557E"], mur: "#FFFBF2", vif: "#3E9B76", clair: "#FFC4D6" },
    { sol: ["#34340F", "#A8A048"], mur: "#FFFBF2", vif: "#6A45C4", clair: "#EFEBA6" }, { sol: ["#1A1D24", "#59616F"], mur: "#F0C75A", vif: "#D8402B", clair: "#C8CEDA" },
    { sol: ["#2C1E48", "#7D66AE"], mur: "#ECD567", vif: "#EC7739", clair: "#D8C8F6" }, { sol: ["#4E3108", "#C8923A"], mur: "#8FC7E8", vif: "#1F5E95", clair: "#FBE0A6" },
    { sol: ["#4E1006", "#DE5C30"], mur: "#ECD567", vif: "#FFFBF2", clair: "#FFC9A0" }, { sol: ["#100736", "#5236A8"], mur: "#FFD24A", vif: "#EC7739", clair: "#CDBBFF" }];
  const FETE = [O, Y, P, V, CR];
  const teinte = (c, f) => { const n = parseInt(c.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; };
  const SEG = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F];
  function chiffre(ctx, x, y, w, h, n, coul) {
    const e = 2.4, m = h / 2, T = [[x + e, y, w - 2 * e, e], [x + w - e, y + e, e, m - 1.5 * e], [x + w - e, y + m + e / 2, e, m - 1.5 * e], [x + e, y + h - e, w - 2 * e, e], [x, y + m + e / 2, e, m - 1.5 * e], [x, y + e, e, m - 1.5 * e], [x + e, y + m - e / 2, w - 2 * e, e]];
    T.forEach((r, i) => { ctx.fillStyle = n >= 0 && SEG[n] >> i & 1 ? coul : "rgba(255,251,242,.07)"; ctx.fillRect(r[0], r[1], r[2], r[3]); });
  }
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Une ligne posée sur le plateau et montée en volume : flancs sombres empilés, dessus clair.
  function volume(g, L, z0, z1, larg, flanc, dessus, ferme) {
    const ligne = z => { g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(px(x, y), py(y, z)) : g.moveTo(px(x, y), py(y, z))); if (ferme) g.closePath(); };
    g.lineJoin = g.lineCap = "round"; g.lineWidth = larg; g.strokeStyle = flanc;
    for (let z = z0; z < z1; z += 1.4) { ligne(z); g.stroke(); if (ferme) { g.fillStyle = flanc; g.fill(); } }
    ligne(z1); g.strokeStyle = dessus; if (ferme) { g.fillStyle = dessus; g.fill(); } g.stroke();
    g.lineWidth = Math.max(0.8, larg * 0.28); g.strokeStyle = "rgba(255,255,255,.55)"; ligne(z1 + 1); g.stroke();
  }
  const ellipse = (g, x, y, z, r, coul) => { const k = ech(y); g.fillStyle = coul; g.beginPath(); g.ellipse(px(x, y), py(y, z), r * k, r * k * 0.9, 0, 0, 6.3); g.fill(); };

  /* ----- Le dessin peint sur le plateau, à plat (la perspective est donnée ensuite, ligne par ligne) ----- */
  const MOTIFS = [
    g => { for (let i = 0; i < 16; i++) { g.save(); g.translate(AXE, 226); g.rotate(i * Math.PI / 8); g.fillStyle = [O, Y, P, "#8F78E0"][i % 4]; g.beginPath(); g.moveTo(34, 0); g.bezierCurveTo(70, -5, 112, -26, 112, 0); g.bezierCurveTo(112, 26, 70, 5, 34, 0); g.fill(); g.restore(); } },
    g => { g.lineWidth = 5; for (let y = 120; y < 330; y += 42) { g.strokeStyle = "#E8C08A"; g.beginPath(); g.moveTo(34, y); g.lineTo(304, y); g.stroke(); for (let x = 44; x < 296; x += 32) { g.fillStyle = ["#C98B4E", "#E2AF6D", "#9C6232"][(x + y) % 3]; g.fillRect(x, y - 27, 25, 24); g.fillStyle = "#FFFBF2"; g.fillRect(x + 6, y - 19, 12, 7); } } },
    g => { for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? "#ECD567" : "#BFF3F5"; g.lineWidth = 11; g.beginPath(); g.moveTo(70 + i * 5, 340 - i * 38); g.lineTo(AXE, 292 - i * 38); g.lineTo(268 - i * 5, 340 - i * 38); g.stroke(); } },
    g => { for (let i = 5; i > 0; i--) { g.fillStyle = i % 2 ? "#F3C05C" : "#7C1A3C"; g.beginPath(); g.arc(AXE, 160, i * 26, 0, 6.3); g.fill(); } g.strokeStyle = "#FFD9E0"; g.lineWidth = 7; g.lineCap = "round"; for (let i = -2; i < 3; i++) { g.beginPath(); for (let y = 0; y < 90; y += 4) g.lineTo(AXE + i * 38 + Math.sin(y / 11 + i) * 9, 390 - y); g.stroke(); } },
    g => { for (const [x, y, r, d] of [[100, 200, 58, 12], [226, 168, 44, 10], [212, 292, 62, 14]]) { g.fillStyle = "#8FA9CE"; g.beginPath(); for (let i = 0; i < d * 4; i++) { const a = i * 6.2832 / d / 4, q = i % 4 < 2 ? r : r * 0.83; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); g.fillStyle = "#2B3B58"; g.beginPath(); g.arc(x, y, r * 0.42, 0, 6.3); g.fill(); } },
    g => { g.strokeStyle = "#FFFFFF"; g.lineCap = "round"; for (const [x, y, r] of [[AXE, 205, 78], [70, 300, 34], [270, 305, 38], [70, 130, 26], [268, 128, 26]]) for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 3); g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(0, 0); g.lineTo(r, 0); for (const q of [0.45, 0.72]) { g.moveTo(r * q, 0); g.lineTo(r * (q + 0.18), r * 0.2); g.moveTo(r * q, 0); g.lineTo(r * (q + 0.18), -r * 0.2); } g.stroke(); g.restore(); } },
    g => { g.fillStyle = "#4A5522"; g.fillRect(96, 100, 146, 330); g.fillStyle = "#FFFBF2"; for (let y = 110; y < 420; y += 46) g.fillRect(163, y, 11, 27); g.fillStyle = Y; for (let y = 116; y < 420; y += 30) { g.beginPath(); g.moveTo(38, y); g.lineTo(66, y - 14); g.lineTo(66, y); g.lineTo(38, y + 14); g.fill(); g.beginPath(); g.moveTo(272, y); g.lineTo(300, y - 14); g.lineTo(300, y); g.lineTo(272, y + 14); g.fill(); } },
    g => { g.fillStyle = "#F6EFC4"; g.beginPath(); g.arc(AXE, 220, 66, 0, 6.3); g.fill(); g.fillStyle = "#1D1956"; g.beginPath(); g.arc(196, 202, 58, 0, 6.3); g.fill(); g.fillStyle = "#FFFFFF"; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(24 + i * 97 % 290, 104 + i * 61 % 330, 0.8 + i % 3 * 0.8, 0, 6.3); g.fill(); } },
    g => { g.save(); g.translate(AXE, 235); g.rotate(-0.12); g.fillStyle = "#B06A24"; g.fillRect(-100, -84, 200, 168); g.fillStyle = "#F4DDB0"; g.fillRect(-16, -84, 32, 168); g.fillRect(-100, -14, 200, 28); g.fillStyle = "#FFFBF2"; g.fillRect(-88, 28, 62, 42); g.fillStyle = N; for (let i = 0; i < 14; i++) g.fillRect(-82 + i * 3.7, 34, i % 3 + 0.8, 24); g.restore(); },
    g => { [O, G, Y, P].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(AXE, 240); g.arc(AXE, 240, 118, i * Math.PI / 2 + 0.78, (i + 1) * Math.PI / 2 + 0.78); g.fill(); }); g.fillStyle = CR; g.fillRect(124, 180, 90, 120); g.fillStyle = N; for (let i = 0; i < 5; i++) { g.fillRect(150, 197 + i * 21, 52, 5); g.fillRect(134, 193 + i * 21, 10, 11); } },
    // Niveaux 11 à 20.
    g => { for (const [x, y, r] of [[AXE, 146, 74], [52, 250, 52], [286, 250, 52]]) for (let i = 1; i < 5; i++) { g.strokeStyle = i % 2 ? "#BFD8FF" : "#E8604C"; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, r * i / 4, r * i / 5, 0, 0, 6.3); g.stroke(); } g.lineWidth = 20; g.lineCap = "butt"; g.strokeStyle = "#E8604C"; g.beginPath(); g.arc(AXE, 350, 40, Math.PI, 0); g.stroke(); g.fillStyle = "#FFFBF2"; g.fillRect(119, 350, 20, 18); g.fillRect(199, 350, 20, 18); },
    g => { g.lineCap = "round"; for (const [c, w] of [["#0B3A33", 26], ["#8FE8CF", 18], ["#DFFFF5", 5]]) { g.strokeStyle = c; g.lineWidth = w; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(AXE, 330); g.lineTo(AXE, 250); g.bezierCurveTo(AXE, 190, AXE + d * 100, 220, AXE + d * 100, 150); g.lineTo(AXE + d * 100, 100); g.stroke(); } } },
    g => { g.save(); g.translate(156, 182); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = i % 2 ? "#E6EDF9" : "#5E6A86"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 120, 0, Math.PI / 6); g.fill(); } g.fillStyle = "#2E3444"; g.beginPath(); g.arc(0, 0, 30, 0, 6.3); g.fill(); g.restore(); },
    g => { g.fillStyle = "#FFE1EA"; for (const x of [36, 302]) for (let y = 120; y < 330; y += 30) { g.beginPath(); g.moveTo(x - 14, y + 16); g.lineTo(x, y); g.lineTo(x + 14, y + 16); g.lineTo(x + 14, y + 24); g.lineTo(x, y + 9); g.lineTo(x - 14, y + 24); g.fill(); } g.strokeStyle = "#FFE1EA"; g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.save(); g.translate(AXE, 212); g.rotate(i * Math.PI / 4 + 0.4); g.beginPath(); g.moveTo(-58, 0); g.lineTo(58, 0); g.stroke(); g.restore(); } },
    g => { g.strokeStyle = "#FFFBE0"; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.moveTo(AXE, 120); g.lineTo(AXE, 330); g.moveTo(120, 332); g.lineTo(218, 332); g.moveTo(66, 160); g.lineTo(272, 136); g.stroke(); g.lineWidth = 4; for (const [x, y] of [[66, 160], [272, 136]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 34, y + 84); g.lineTo(x + 34, y + 84); g.closePath(); g.stroke(); g.fillStyle = "#6C6820"; g.beginPath(); g.arc(x, y + 84, 36, 0, Math.PI); g.fill(); } },
    g => { g.fillStyle = "#2A2F38"; g.beginPath(); g.roundRect(68, 120, 202, 202, 16); g.fill(); g.strokeStyle = "#F0C75A"; g.lineWidth = 9; g.beginPath(); g.arc(AXE, 220, 58, 0, 6.3); g.stroke(); for (let i = 0; i < 8; i++) { g.save(); g.translate(AXE, 220); g.rotate(i * Math.PI / 4); g.fillStyle = "#F0C75A"; g.fillRect(22, -5, 62, 10); g.restore(); } g.beginPath(); g.arc(AXE, 220, 22, 0, 6.3); g.fill(); },
    () => {},
    g => { g.strokeStyle = "#FFF0C8"; g.lineWidth = 7; for (const x of [86, 134]) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 340); g.stroke(); } g.lineWidth = 5; for (let y = 112; y < 340; y += 26) { g.beginPath(); g.moveTo(86, y); g.lineTo(134, y); g.stroke(); } g.fillStyle = "#1F5E95"; g.beginPath(); g.arc(228, 250, 52, 0, 6.3); g.fill(); g.fillStyle = "#FBE0A6"; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(228 - 26, 250 + d * 8); g.lineTo(228, 250 + d * 38); g.lineTo(228 + 26, 250 + d * 8); g.fill(); } },
    g => { g.save(); g.translate(AXE, 230); for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.fillStyle = i % 2 ? "#FFD24A" : "#FF9A5C"; g.beginPath(); g.moveTo(0, -20); g.lineTo(168, -26); g.lineTo(168, 0); g.closePath(); g.fill(); } g.fillStyle = "#FFF6DC"; g.beginPath(); g.arc(0, 0, 46, 0, 6.3); g.fill(); g.strokeStyle = "#4E1006"; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 0); g.lineTo(20, 12); g.stroke(); g.restore(); },
    g => { g.save(); g.translate(AXE, 214); for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.fillStyle = [O, Y, P, "#8F78E0"][i % 4]; g.beginPath(); g.moveTo(40, 0); g.bezierCurveTo(80, -7, 140, -24, 146, 0); g.bezierCurveTo(140, 24, 80, 7, 40, 0); g.fill(); } g.strokeStyle = "#FFD24A"; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.stroke(); g.restore(); },
  ];

  // Vingt matières de sol, peintes en transparence sous le motif de la table.
  const SOLS = {
    lino: g => { for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(i * 73 % 340, i * 131 % 600, 1.1 + i % 3 * 0.5, 0, 6.3); g.fill(); } }, lames: g => { for (let x = 0; x < 350; x += 22) { g.fillRect(x, 0, 1.6, 600); for (let y = x * 7 % 130; y < 600; y += 130) g.fillRect(x, y, 22, 1.6); } },
    carreaux: g => { for (let k = 0; k < 600; k += 34) { g.fillRect(0, k, 350, 2); if (k < 350) g.fillRect(k, 0, 2, 600); } }, brosse: g => { for (let y = 0; y < 600; y += 3) g.fillRect(y * 37 % 60, y, 340 - y * 53 % 90, 1); },
    tole: g => { for (let y = 0; y < 600; y += 16) for (let x = y % 32 ? 8 : 0; x < 350; x += 16) { g.save(); g.translate(x, y); g.rotate((x + y) % 32 ? 0.785 : -0.785); g.fillRect(-5, -1.3, 10, 2.6); g.restore(); } }, givre: g => { g.lineWidth = 1.2; for (let i = 0; i < 60; i++) { const x = i * 83 % 340, y = i * 47 % 600; for (let j = 0; j < 3; j++) { const a = i + j * 1.05; g.beginPath(); g.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } } },
    bitume: g => { for (let i = 0; i < 620; i++) g.fillRect(i * 71 % 345, i * 113 % 600, 1.6, 1.6); }, etoiles: g => { for (let i = 0; i < 60; i++) { const x = i * 97 % 340, y = i * 59 % 600, r = 2 + i % 3; g.beginPath(); g.moveTo(x, y - r * 2); g.lineTo(x + r * 0.5, y); g.lineTo(x, y + r * 2); g.lineTo(x - r * 0.5, y); g.fill(); } },
    kraft: g => { for (let x = 0; x < 350; x += 5) g.fillRect(x, 0, 1.4, 600); }, quadrille: g => { for (let k = 0; k < 600; k += 17) { g.fillRect(0, k, 350, 1); if (k < 350) g.fillRect(k, 0, 1, 600); } },
    ondes: g => { g.lineWidth = 1.6; for (let y = 0; y < 600; y += 15) { g.beginPath(); for (let x = 0; x <= 350; x += 7) g.lineTo(x, y + 4 * Math.sin(x / 15 + y)); g.stroke(); } }, hexa: g => { g.lineWidth = 1.6; for (let y = 0; y < 620; y += 26) for (let x = y / 26 % 2 ? 15 : 0; x < 360; x += 30) { g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(x + 17 * Math.sin(i * 1.047), y + 17 * Math.cos(i * 1.047)); g.stroke(); } },
    cercles: g => { g.lineWidth = 1.4; for (let y = 0; y < 620; y += 44) for (let x = 0; x < 360; x += 44) for (const r of [8, 16]) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); } }, chevrons: g => { g.lineWidth = 2; for (let y = 0; y < 620; y += 16) { g.beginPath(); for (let x = 0, i = 0; x < 360; x += 16, i++) g.lineTo(x, y + (i % 2 ? 9 : 0)); g.stroke(); } },
    millimetre: g => { for (let k = 0; k < 600; k += 8) { const w = k % 40 ? 0.6 : 1.8; g.fillRect(0, k, 350, w); if (k < 350) g.fillRect(k, 0, w, 600); } }, losange: g => { g.lineWidth = 1.5; for (let k = -600; k < 360; k += 26) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 600, 600); g.moveTo(k + 600, 0); g.lineTo(k, 600); g.stroke(); } },
    terrazzo: g => { for (let i = 0; i < 190; i++) { g.save(); g.translate(i * 79 % 345, i * 127 % 600); g.rotate(i); g.beginPath(); g.moveTo(-4, 2); g.lineTo(0, -4); g.lineTo(5, 1); g.lineTo(1, 4); g.fill(); g.restore(); } }, grille: g => { g.lineWidth = 3; for (let y = 0; y < 600; y += 20) for (let x = 0; x < 350; x += 20) g.strokeRect(x + 4, y + 4, 12, 12); },
    rayures: g => { g.lineWidth = 9; for (let k = -600; k < 360; k += 40) { g.beginPath(); g.moveTo(k, 600); g.lineTo(k + 600, 0); g.stroke(); } }, petales: g => { for (let y = 0; y < 620; y += 42) for (let x = y / 42 % 2 ? 21 : 0; x < 360; x += 42) for (let i = 0; i < 6; i++) { g.save(); g.translate(x, y); g.rotate(i * 1.047); g.beginPath(); g.ellipse(8, 0, 6, 2.2, 0, 0, 6.3); g.fill(); g.restore(); } },
  };
  const rondDe = p => ({ x: p.S.logo[0], y: p.S.logo[1], r: p.S.logo[2] });                                      // le logo de l'unité, jamais tout à fait au même endroit
  function peindre(p, s, r, logo) {                                                  // décor fixe, rampes comprises ; r : pixels par unité
    const T = p.T, M = s.M, ROND = rondDe(p), th = THEMES[T.theme], E = M.E, S = surplus(E), plat = toile(W * r, (600 + E) * r), f = plat.getContext("2d"); f.scale(r, r); f.translate(0, E);
    let q = f.createLinearGradient(0, 0, 0, 580); q.addColorStop(0, th.sol[0]); q.addColorStop(0.55, th.sol[1]); q.addColorStop(1, th.sol[0]); f.fillStyle = q; f.fillRect(0, 0, W, 600);
    if (E) { q = f.createLinearGradient(0, -E, 0, 0); q.addColorStop(0, th.sol[1]); q.addColorStop(1, th.sol[0]); f.fillStyle = q; f.fillRect(0, -E, W, E + 1); f.save(); f.beginPath(); f.rect(0, -E, W, E + 44); f.clip(); f.translate(0, -E); f.globalAlpha = 0.3; MOTIFS[T.theme](f); f.restore(); f.save(); f.beginPath(); f.rect(0, 44, W, 560); f.clip(); }
    f.globalAlpha = 0.3; MOTIFS[T.theme](f); f.globalAlpha = 1; if (E) f.restore();
    f.save(); f.globalAlpha = 0.2; f.fillStyle = f.strokeStyle = p.S.sol[1]; if (E) { f.save(); f.translate(0, -E); SOLS[p.S.sol[0]](f); f.restore(); f.beginPath(); f.rect(0, 40, W, 560); f.clip(); } SOLS[p.S.sol[0]](f); f.restore();
    // L'étage : un plancher plus clair, sa bordure hachurée au bord du vide.
    if (E) { f.fillStyle = "rgba(255,255,255,.1)"; f.beginPath(); f.moveTo(10, -E); f.lineTo(328, -E); f.lineTo(328, -26); f.lineTo(232, 24); f.lineTo(106, 24); f.lineTo(10, -26); f.fill(); f.fillStyle = "rgba(4,0,20,.38)"; f.beginPath(); f.moveTo(10, -20); f.lineTo(106, 28); f.lineTo(232, 28); f.lineTo(328, -20); f.lineTo(328, 16); f.lineTo(232, 62); f.lineTo(106, 62); f.lineTo(10, 16); f.fill(); }
    f.strokeStyle = th.clair; f.globalAlpha = 0.55; f.lineWidth = 2; f.beginPath(); DOMES[p.S.dome].forEach(([x, y]) => f.lineTo(180 + (x - 180) * 0.88, 110 + (y - 110) * 0.8 - E)); f.stroke();   // filets peints
    f.beginPath(); f.moveTo(112, 520); f.lineTo(AXE, 548); f.lineTo(226, 520); f.stroke(); f.globalAlpha = 1;
    // Au centre, le logo de la pharmacotechnie sur son jeton, cerclé de lampes.
    q = f.createRadialGradient(ROND.x, ROND.y, ROND.r, ROND.x, ROND.y, ROND.r + 16); q.addColorStop(0, "rgba(6,0,30,.6)"); q.addColorStop(1, "rgba(6,0,30,0)"); f.fillStyle = q; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r + 16, 0, 6.3); f.fill();
    q = f.createLinearGradient(ROND.x - 40, ROND.y - 40, ROND.x + 40, ROND.y + 40); q.addColorStop(0, "#FFF6CF"); q.addColorStop(0.5, "#C9A53A"); q.addColorStop(1, "#7A5A12"); f.fillStyle = q; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r + 3, 0, 6.3); f.fill(); f.fillStyle = "#FFFBF2"; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r, 0, 6.3); f.fill();
    if (logo) f.drawImage(logo, ROND.x - ROND.r + 3, ROND.y - ROND.r + 3, 2 * ROND.r - 6, 2 * ROND.r - 6); else texte(f, "P", ROND.x, ROND.y + 2, 48, N);
    f.fillStyle = "rgba(8,2,30,.34)"; f.fillRect(332, 90 - E, 18, 490 + E);
    if (p.S.haut) { f.save(); f.beginPath(); f.rect(332, 90 - E, 18, 490 + E); f.clip(); f.strokeStyle = th.mur; f.globalAlpha = 0.5; f.lineWidth = 6; for (let y = 60 - E; y < 600; y += 22) { f.beginPath(); f.moveTo(326, y + 18); f.lineTo(356, y); f.stroke(); } f.restore(); }          // couloir condamné : la bille entre par le haut
    for (const m of M.battants) { f.strokeStyle = "rgba(255,251,242,.5)"; f.lineWidth = 1.5; f.setLineDash([4, 4]); f.beginPath(); f.arc(m.x1, m.y1, m.l, Math.atan2(m.ty, m.tx) - 1, Math.atan2(m.ty, m.tx) + 1); f.stroke(); f.setLineDash([]); }          // le débattement des portes, peint au sol
    for (const m of M.bascules) { f.fillStyle = "rgba(4,0,20,.3)"; f.strokeStyle = th.mur; f.lineWidth = 1.5; f.beginPath(); f.arc(m.x, m.y, m.l + 4, 0, 6.3); f.fill(); f.stroke(); }
    if (T.zones) for (const z of T.zones) if (!z.vent) { f.fillStyle = "#23262B"; f.fillRect(z.x, z.y, z.w, z.h); f.strokeStyle = "#C9CCD1"; f.lineWidth = 2.5; f.strokeRect(z.x, z.y, z.w, z.h); }
    if (T.matieres) for (const m of T.matieres) {                             // trois sols qui se reconnaissent à l'œil : damier de caoutchouc, verre poli, lattes de bois
      f.save(); f.beginPath(); f.rect(m.x, 96, m.w, 234); f.clip();
      if (m.mat === "gomme") { f.fillStyle = "#C8462E"; f.fillRect(m.x, 96, m.w, 234); f.fillStyle = "#8E2A1A"; for (let y = 0; y < 13; y++) for (let x = y % 2; x < 7; x += 2) { f.beginPath(); f.arc(m.x + 8 + x * 16, 104 + y * 18, 5.5, 0, 6.3); f.fill(); } }
      else if (m.mat === "verre") { q = f.createLinearGradient(m.x, 96, m.x + m.w, 330); q.addColorStop(0, "#E6FAFF"); q.addColorStop(0.45, "#8FD0EC"); q.addColorStop(0.55, "#D6F5FF"); q.addColorStop(1, "#6FB4DA"); f.fillStyle = q; f.fillRect(m.x, 96, m.w, 234); f.strokeStyle = "rgba(255,255,255,.75)"; f.lineWidth = 7; for (let i = -1; i < 4; i++) { f.beginPath(); f.moveTo(m.x + i * 52, 330); f.lineTo(m.x + i * 52 + 90, 96); f.stroke(); } }
      else { f.fillStyle = "#B57A3E"; f.fillRect(m.x, 96, m.w, 234); for (let i = 0; i < 7; i++) { f.fillStyle = i % 2 ? "#A06830" : "#C98D4E"; f.fillRect(m.x + i * 15.2, 96, 14, 234); f.fillStyle = "rgba(70,35,8,.5)"; f.fillRect(m.x + i * 15.2, 96 + (i * 73) % 200, 14, 2); } }
      f.restore(); f.strokeStyle = "#FFFBF2"; f.lineWidth = 2; f.strokeRect(m.x, 96, m.w, 234); }
    if (T.carrousel) { const o = T.carrousel; q = f.createRadialGradient(o.x, o.y, o.r - 4, o.x, o.y, o.r + 7); q.addColorStop(0, "#0A0418"); q.addColorStop(0.35, "#E9E4F2"); q.addColorStop(1, "rgba(60,50,90,0)"); f.fillStyle = q; f.beginPath(); f.arc(o.x, o.y, o.r + 7, 0, 6.3); f.fill(); }
    if (T.puits) for (const o of T.puits) if (o.aimant) for (let i = 3; i > 0; i--) { f.fillStyle = i % 2 ? "rgba(216,64,43,.34)" : "rgba(143,199,232,.34)"; f.beginPath(); f.arc(o.x, o.y, o.aimant * i / 3, 0, 6.3); f.fill(); }
    if (T.trappe) { const [x, y] = T.trappe; q = f.createRadialGradient(x, y, 4, x, y, 19); q.addColorStop(0, "#0A0418"); q.addColorStop(0.7, "#24143F"); q.addColorStop(0.78, "#F0D27A"); q.addColorStop(1, "#7A5A12"); f.fillStyle = q; f.beginPath(); f.arc(x, y, 19, 0, 6.3); f.fill(); }
    if (T.puits) for (const o of T.puits) { q = f.createRadialGradient(o.x, o.y, 2, o.x, o.y, 16); q.addColorStop(0, "#050010"); q.addColorStop(0.72, "#1A0A30"); q.addColorStop(0.76, "#E9E4F2"); q.addColorStop(1, "#7C7690"); f.fillStyle = q; f.beginPath(); f.arc(o.x, o.y, 15.5, 0, 6.3); f.fill(); }
    f.globalCompositeOperation = "source-over"; q = f.createRadialGradient(130, 150 - E, 10, 169, 250 - E / 2, 330 + E / 2); q.addColorStop(0, "rgba(255,255,255,.2)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); q.addColorStop(1, "rgba(5,0,25,.5)"); f.fillStyle = q; f.fillRect(0, -E, W, 600 + E);

    const haute = () => { const c = toile(W * r, (H + S) * r), g = c.getContext("2d"); g.scale(r, r); g.translate(0, S); return [c, g]; }, [fond, g] = haute();
    q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, "#1B0A42"); q.addColorStop(0.5, "#0E0428"); q.addColorStop(1, "#1B0A42"); g.fillStyle = q; g.fillRect(0, -S, W, H + S);
    // La caisse : flancs de bois verni, tablier du bas.
    for (const c of [-1, 1]) { const x = v => 180 + c * v; q = g.createLinearGradient(x(180), 0, x(150), 0); q.addColorStop(0, "#2A0F18"); q.addColorStop(0.6, "#7A3B24"); q.addColorStop(1, "#3A1610"); g.fillStyle = q; const kh = KT + (HAUT - S - Y0) / (Y1 - Y0) * (1 - KT); g.beginPath(); g.moveTo(x(180), HAUT - S); g.lineTo(x(180), H); g.lineTo(x(172), H); g.lineTo(x(172 * (S ? kh : KT)), HAUT - S); g.fill(); }
    // Flou sans filtre (lent, et absent des Safari anciens) : le dessin est fait en petit, puis agrandi.
    const flou = (e, mode, f) => { const c = toile(W * e, (H + S) * e), h = c.getContext("2d"); h.scale(e, e); h.translate(0, S); f(h); g.save(); g.globalCompositeOperation = mode; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, -S, W, H + S); g.restore(); };
    // Deux projecteurs dans les coins du fronton, d'où vient la lumière du plateau.
    for (const c of [-1, 1]) { const x = 180 + c * 152, y = HAUT + 15 - S; q = g.createRadialGradient(x, y, 1, x, y, 26); q.addColorStop(0, "rgba(255,246,214,.95)"); q.addColorStop(0.25, th.clair); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - 26, y - 15, 52, 42); g.fillStyle = "#3A3358"; g.beginPath(); g.ellipse(x + c * 3, y - 4, 11, 7, c * 0.6, 0, 6.3); g.fill(); g.fillStyle = "#FFF9E2"; g.beginPath(); g.ellipse(x - c * 1, y, 8, 5, c * 0.6, 0, 6.3); g.fill(); }
    // Le plateau, déformé ligne à ligne : la perspective vaut pour tout ce qui y est peint.
    g.save(); g.beginPath(); M.communs[0].forEach(([x, y], i) => i ? g.lineTo(px(x, y), py(y)) : g.moveTo(px(x, y), py(y))); g.lineTo(px(10, 470), py(470)); g.lineTo(px(10, 580), py(580)); g.lineTo(px(350, 580), py(580)); g.closePath(); g.clip();
    const pasY = 1; let a = 12 - E; for (let sy = py(12 - E); sy < Y1 + 16; sy += pasY) { const kk = KT + (sy + pasY - Y0) / (Y1 - Y0) * (1 - KT), b = 14 + 552 * (1 - (1 / kk - 1) / (1 / KT - 1)), k = ech((a + b) / 2); g.drawImage(plat, 0, (a + E) * r, W * r, Math.max(0.5, (b - a) * r), 180 - 180 * k, sy, W * k, pasY + 0.4); a = b; }
    g.restore();
    // Leurs faisceaux, posés sur le plateau.
    flou(0.07, "lighter", g => { if (T.theme !== 7) for (const c of [-1, 1]) { const x = 180 + c * 152; g.save(); g.translate(0, -S); q = g.createRadialGradient(x, HAUT + 15, 10, x - c * 60, 300, 330); q.addColorStop(0, "rgba(255,240,200,.24)"); q.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(x, HAUT + 12); g.lineTo(180 - c * 30, 470); g.lineTo(180 - c * 150, 380); g.fill(); g.restore(); } });
    // Ombres portées des parois, puis les parois en volume.
    const lignes = M.communs.concat(p.gout ? [] : BOUCHE, T.murs);
    flou(0.3, "source-over", g => { g.strokeStyle = "rgba(4,0,20,.5)"; g.lineWidth = 7; g.lineJoin = g.lineCap = "round"; for (const L of lignes) { g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(px(x, y) + 4, py(y) + 5) : g.moveTo(px(x, y) + 4, py(y) + 5)); g.stroke(); }
    for (const R0 of M.rampes) { g.lineWidth = 24; g.strokeStyle = "rgba(4,0,20,.36)"; g.beginPath(); R0.pts.forEach(([x, y], i) => i ? g.lineTo(px(x, y) + 9, py(y) + 12) : g.moveTo(px(x, y), py(y))); g.stroke(); }
    });
    const trie = lignes.map((L, i) => [Math.max(...L.map(v => v[1])), L, i]).sort((u, v) => u[0] - v[0]);
    for (const [, L, i] of trie) volume(g, L, 0, i >= M.communs.length ? 15 : 13, i === 0 ? 6 : 4.4, teinte(i >= M.communs.length || i > 4 ? th.mur : "#8A83A6", -0.55), i >= M.communs.length || i > 4 ? th.mur : "#CFCAE0");
    q = g.createLinearGradient(0, Y1, 0, H); q.addColorStop(0, "#4A2016"); q.addColorStop(0.2, "#8C4A2C"); q.addColorStop(1, "#2A0F18"); g.fillStyle = q; g.fillRect(0, Y1 + 6, W, H); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, Y1 + 6, W, 1.2);
    // Les plaques de consignes, de part et d'autre de la sortie.
    texte(g, "PHARMACOTECHNIE", AXE, H - 9, 8, "rgba(255,251,242,.75)");

    let piste = null, rails = null;
    if (M.rampes.length) {
      let t, l; [piste, t] = haute(); [rails, l] = haute();
      for (const R0 of M.rampes) {
        const n = 60, B = [[], []];
        for (let i = 0; i <= n; i++) { const e = R0.en(R0.long * i / n), w = 13; for (const c of [0, 1]) { const x = e.x + (c ? 1 : -1) * e.ty * -w, y = e.y + (c ? 1 : -1) * e.tx * w; B[c].push([px(x, y), py(y, e.z - 4), py(y, e.z + 5)]); } }
        q = t.createLinearGradient(0, 90 - S, 0, 420); q.addColorStop(0, "rgba(210,240,255,.5)"); q.addColorStop(0.5, "rgba(150,205,240,.34)"); q.addColorStop(1, "rgba(210,240,255,.5)"); t.fillStyle = q;
        t.beginPath(); B[0].forEach((v, i) => i ? t.lineTo(v[0], v[1]) : t.moveTo(v[0], v[1])); B[1].slice().reverse().forEach(v => t.lineTo(v[0], v[1])); t.fill();
        t.strokeStyle = "rgba(255,255,255,.35)"; t.lineWidth = 1; for (let i = 3; i < n; i += 4) { t.beginPath(); t.moveTo(B[0][i][0], B[0][i][1]); t.lineTo(B[1][i][0], B[1][i][1]); t.stroke(); }
        // la chute métallique de l'entrée
        t.fillStyle = "#D9DCE6"; t.beginPath(); t.moveTo(B[0][0][0], py(R0.entree[1] + 6)); t.lineTo(B[1][0][0], py(R0.entree[1] + 6)); t.lineTo(B[1][3][0], B[1][3][1]); t.lineTo(B[0][3][0], B[0][3][1]); t.fill();
        for (const c of [0, 1]) for (const [w, coul] of [[3.4, "rgba(20,5,60,.55)"], [2.4, th.vif], [0.8, "rgba(255,255,255,.85)"]]) { l.lineWidth = w; l.strokeStyle = coul; l.lineJoin = l.lineCap = "round"; l.beginPath(); B[c].forEach((v, i) => i ? l.lineTo(v[0], v[2]) : l.moveTo(v[0], v[2])); l.stroke(); }
      }
    }
    return { fond, piste, rails, S };
  }

  // Allègement de l'image sur un appareil lent, gardé d'un niveau à l'autre le temps de la page. 0 : tout ; 1 : ni halos, ni traînée, ni
  // reflets, ni projecteurs, définition réduite ; 2 : définition minimale. fige : plus de changement.
  const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.5, 1];
  function jouer(el, opt) {
    const p = plan(opt.niveau), mem = opt.memoire || {}, s = creer(p, Math.floor(Math.random() * 1e9), mem.reserve || 0), T = p.T, M = s.M, th = THEMES[T.theme];
    H = hauteurPour(el);
    const { cv, ctx, xDe, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "Le flipper du préparatoire. Batteur gauche : flèche gauche, touche S ou moitié gauche de l'écran. Batteur droit : flèche droite, touche L ou moitié droite. Lancer la bille : tenir puis relâcher un batteur. Secouer la table, trois fois par niveau : barre d'espace, ou toucher l'afficheur en haut.");
    let clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, decor = null, rDecor = 0, dit = -1, secousse = 0, msg = "", msgT = -9, msgC = Y, tic = 0, tFin = 0, ventil = 0, horl = 0;
    // Caméra des tables longues : cam de 0 (le bas) à -S (l'étage), et un léger rapprochement en montant.
    const E = M.E, S = surplus(E); let cam = 0;
    const zoom = () => S && !ALLEGE.cran ? 1 - 0.12 * cam / S : 1, ecran = (X, Y) => [180 + (X - 180) * zoom(), HAUT + (Y - HAUT - cam) * zoom()];
    const vu = y => { if (!S) return true; const v = ecran(0, py(y))[1]; return v > HAUT - 40 && v < H + 60; };           // hors de l'image, une pièce n'est pas dessinée
    const etincelles = [], bulles = [], lueurs = new Map(), trainee = new Map(), sprites = {}, hautR = M.rangs.map(Q => Q.map(() => 1));
    const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0; let logoVu = false;
    const annoncer = (m, c) => { msg = m.toUpperCase(); msgT = horl; msgC = c || Y; };
    const allumer = (cle, d) => { const v = lueurs.get(cle); if (!v || horl - v.t > 0.34) lueurs.set(cle, { t: horl, d: d || 0.3 }); };            // jamais plus de trois allumages par seconde
    const lueur = cle => { const v = lueurs.get(cle); return v && !calme ? Math.max(0, 1 - (horl - v.t) / v.d) : 0; };

    /* ----- commandes : au doigt, on relit à chaque évènement la liste des doigts posés, jamais un compte d'appuis ----- */
    const doigts = new Map(), touches = { g: false, d: false };
    const maj = () => { let g = touches.g, d = touches.d; doigts.forEach(c => { if (c === "g") g = true; else d = true; }); if (fiche || clos) { s.g = s.d = false; return; } if ((g && !s.g) || (d && !s.d)) vib("tic"); s.g = g; s.d = d; };
    const partir = () => { if (fiche && ficheT > 0.6) { fiche = false; doigts.clear(); touches.g = touches.d = false; vib("tic"); return true; } return fiche; };
    const secouerTable = () => { if (fiche || clos) return; if (secouer(s)) { vib("coup"); if (!calme) secousse = 0.3; } };
    let auDoigt = false; const enHaut = y => { const r = cv.getBoundingClientRect(); return (y - r.top) / r.height * H < HAUT; };
    // La zone sensible dépasse le dessin : toute la moitié de l'écran, sous la toile comprise. Les boutons de la page gardent leur toucher.
    const autour = n => n !== cv && !(n && n.closest && n.closest("button,a,input,select,textarea,label,[role=dialog],[role=button],.eg-jbar")), dessous = y => y > cv.getBoundingClientRect().bottom - 8;
    const tactilesPage = e => { if (e.target !== cv) tactiles(e); };
    const tactiles = e => {
      auDoigt = true; if (e.cancelable && (e.target === cv || autour(e.target) && [...e.changedTouches].some(d => dessous(d.clientY)))) e.preventDefault();
      if (e.type === "touchstart" && e.target === cv) { if (partir()) return; for (const d of e.changedTouches) if (enHaut(d.clientY)) secouerTable(); }
      doigts.clear(); for (const d of e.touches) if ((d.target === cv || autour(d.target) && dessous(d.clientY)) && !enHaut(d.clientY)) doigts.set("t" + d.identifier, xDe(d) < W / 2 ? "g" : "d"); maj();
    };
    const appui = e => { if (auDoigt && e.pointerType === "touch") return; e.preventDefault(); cv.focus({ preventScroll: true }); if (partir()) return; if (enHaut(e.clientY)) return secouerTable(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} doigts.set(e.pointerId, (e.button === 2 || xDe(e) >= W / 2) ? "d" : "g"); maj(); };
    const relache = e => { doigts.delete(e.pointerId); maj(); }, survol = e => { if (e.pointerType === "mouse" && !e.buttons && doigts.has(e.pointerId)) relache(e); };
    const cote = e => { const k = e.key; return k === "ArrowLeft" || k === "s" || k === "S" ? "g" : k === "ArrowRight" || k === "l" || k === "L" ? "d" : null; }, champ = e => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "");
    const enfonce = e => { if (champ(e) || e.ctrlKey || e.metaKey || e.altKey) return; const c = cote(e), autre = e.key === " " || e.key === "ArrowUp" || e.key === "Enter"; if (!c && !autre) return; e.preventDefault(); if (e.repeat) return; if (partir()) return; if (c) { touches[c] = true; maj(); } else if (e.key !== "Enter") secouerTable(); };
    const leve = e => { const c = cote(e); if (c) { touches[c] = false; maj(); } }, lache = () => { doigts.clear(); touches.g = touches.d = false; maj(); }, cache = () => { if (document.hidden) lache(); else rDecor = 0; };
    const ECOUTES = [[cv, "pointerdown", appui], [cv, "pointerup", relache], [cv, "pointercancel", relache], [cv, "lostpointercapture", relache], [cv, "pointermove", survol], [window, "pointerup", relache], [window, "touchend", tactiles], [window, "touchcancel", tactiles], [document, "visibilitychange", cache], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", lache], ...["touchstart", "touchmove", "touchend", "touchcancel"].map(n => [cv, n, tactiles, { passive: false }]), [document, "touchstart", tactilesPage, { passive: false }], [document, "touchmove", tactilesPage, { passive: false }]];
    ECOUTES.forEach(([c, n, f, o]) => c.addEventListener(n, f, o));
    const retirer = () => ECOUTES.forEach(([c, n, f, o]) => c.removeEventListener(n, f, o));

    /* ----- petites images préparées une fois ----- */
    const sprite = (cle, w, h, f) => { const r = cv.width / W; let v = sprites[cle]; if (!v || v.r !== r) { const c = toile(w * r, h * r), g = c.getContext("2d"); g.scale(r, r); g.translate(w / 2, h / 2); f(g); v = sprites[cle] = { c, r, w, h }; } return v; };
    const poser = (v, x, y, k) => { k = k || 1; ctx.drawImage(v.c, x - v.w / 2 * k, y - v.h / 2 * k, v.w * k, v.h * k); };
    const halo = c => sprite("halo" + c, 80, 80, g => { const q = g.createRadialGradient(0, 0, 2, 0, 0, 40); q.addColorStop(0, c); q.addColorStop(0.35, c + "77"); q.addColorStop(1, c + "00"); g.fillStyle = q; g.fillRect(-40, -40, 80, 80); });
    const eclairer = (x, y, z, c, a, k) => { if (a <= 0.02 || ALLEGE.cran) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; poser(halo(c), px(x, y), py(y, z), (k || 1) * ech(y)); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; };
    const bille = () => sprite("bille", 22, 22, g => {
      let q = g.createRadialGradient(-2.6, -3.4, 0.5, 0, 0, RB + 0.6); q.addColorStop(0, "#FFFFFF"); q.addColorStop(0.28, "#E9E7F1"); q.addColorStop(0.62, "#A9A4BD"); q.addColorStop(0.86, "#5E5878"); q.addColorStop(1, "#2B2542"); g.fillStyle = "rgba(12,3,40,.75)"; g.beginPath(); g.arc(0, 0, RB + 1.5, 0, 6.3); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(0, 0, RB + 0.4, 0, 6.3); g.fill();
      g.save(); g.clip(); q = g.createLinearGradient(0, 1, 0, 8); q.addColorStop(0, "rgba(0,0,0,0)"); q.addColorStop(1, th.clair); g.globalAlpha = 0.55; g.fillStyle = q; g.fillRect(-9, 1, 18, 9); g.restore();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(-2.8, -3.8, 2.4, 1.5, -0.6, 0, 6.3); g.fill(); });
    // Un bouchon de flacon serti : jupe d'aluminium, disque de couleur, reflet.
    const NOMS_B = { lourde: "LOURDE", legere: "LÉGÈRE", grosse: "GROSSE" }, TEINTE_B = { lourde: "#2B2F3C", legere: "#FFD9E8", grosse: "#ECD567" };
    const bouchonImg = (r, c) => sprite("bc" + r + c, 70, 76, g => {
      let q = g.createRadialGradient(4, 12, r * 0.6, 4, 12, r * 1.5); q.addColorStop(0, "rgba(4,0,20,.6)"); q.addColorStop(1, "rgba(4,0,20,0)"); g.fillStyle = q; g.fillRect(-35, -30, 70, 70);
      const e = (y, a, coul) => { g.fillStyle = coul; g.beginPath(); g.ellipse(0, y, a, a * 0.9, 0, 0, 6.3); g.fill(); };
      e(6, r + 1, "#2B2440"); q = g.createLinearGradient(-r, 0, r, 0); q.addColorStop(0, "#6D6886"); q.addColorStop(0.3, "#FFFFFF"); q.addColorStop(0.55, "#B5B0C8"); q.addColorStop(1, "#514B6A"); for (let y = 5; y > -8; y--) e(y, r, q);
      e(-8, r, "#ECEAF4"); g.lineWidth = 0.8; g.strokeStyle = "rgba(40,30,80,.35)"; for (let i = 0; i < 28; i++) { const a = i * 6.283 / 28; g.beginPath(); g.moveTo(Math.cos(a) * r, -8 + Math.sin(a) * r * 0.9); g.lineTo(Math.cos(a) * r * 0.86, -8 + Math.sin(a) * r * 0.78); g.stroke(); }
e(-9, r * 0.86, teinte(c, -0.35)); e(-10.5, r * 0.84, c); });
    // Le disque au logo, posé à part : il tourne quand le bouchon est touché.
    const disqueImg = r => sprite("dq" + r, 2 * r + 4, 2 * r + 4, g => { const a = r * 0.74; g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, a, 0, 6.3); g.fill(); if (logoVu) g.drawImage(LOGO, -a + 0.6, -a + 0.6, 2 * a - 1.2, 2 * a - 1.2); else texte(g, "P", 0, 1, r, N); });
    const glaceImg = (r, etat) => sprite("gl" + r + etat, 56, 60, g => {
      let q = g.createRadialGradient(3, 9, r * 0.5, 3, 9, r * 1.5); q.addColorStop(0, "rgba(4,10,50,.5)"); q.addColorStop(1, "rgba(4,10,50,0)"); g.fillStyle = q; g.fillRect(-28, -28, 56, 56);
      for (let y = 6; y > -9; y -= 1.5) { g.fillStyle = "rgba(150,205,240,.42)"; g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(Math.cos(i * 0.898 + 0.3) * r, y + Math.sin(i * 0.898 + 0.3) * r * 0.9); g.fill(); }
      g.fillStyle = O; g.beginPath(); g.roundRect(-4.5, -11, 9, 13, 2); g.fill(); g.fillStyle = "#FFFFFF"; g.fillRect(-3, -14, 6, 4); g.fillRect(-4.5, -6, 9, 4);
      q = g.createLinearGradient(-r, -20, r, 6); q.addColorStop(0, "rgba(255,255,255,.85)"); q.addColorStop(0.45, "rgba(200,235,255,.35)"); q.addColorStop(1, "rgba(255,255,255,.6)"); g.fillStyle = q; g.strokeStyle = "#FFFFFF"; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(Math.cos(i * 0.898 + 0.3) * r, -9 + Math.sin(i * 0.898 + 0.3) * r * 0.9); g.closePath(); g.fill(); g.stroke();
      if (etat === 1) { g.strokeStyle = "#1F5E95"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-r * 0.7, -14); g.lineTo(-2, -9); g.lineTo(-5, 0); g.moveTo(-2, -9); g.lineTo(5, -13); g.lineTo(r * 0.8, -8); g.moveTo(5, -13); g.lineTo(6, -20); g.stroke(); } });

    /* ----- les deux touches des batteurs, au dessin du pavé commun, dans la bande du bas ----- */
    const uH = (H - 658) / 58, TOUCHES = [{ c: "g", x: 36 + 10 * uH, d: 1 }, { c: "d", x: 302 + 12 * uH, d: -1 }].map(o => Object.assign(o, { y: 631 + 28 * uH, r: 21 + 12 * uH, lum: 0, haut: 0 }));
    function dTouches(dt) {
      const pret = !fiche && !clos && s.billes.some(b => b.pret && !b.auto), appris = p.n > 0 || !s.neuve && !pret;
      for (const o of TOUCHES) {
        const bas = s[o.c], lance = pret && o.c === "d", bat = !appris && !bas && !calme ? Math.sin(horl * 4) : 0, k = o.r / 34; o.lum += ((bas ? 1 : lance ? 0.45 : 0) - o.lum) * Math.min(1, dt * (bas ? 22 : 7)); o.haut += ((bas ? 1 : 0) - o.haut) * Math.min(1, dt * 26);
        if (o.lum > 0.02) { ctx.save(); ctx.beginPath(); ctx.rect(0, BANDE, W, H - BANDE); ctx.clip(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = o.lum * 0.55; const v = halo(Y); ctx.drawImage(v.c, o.x - 2 * o.r, o.y - 2 * o.r, 4 * o.r, 4 * o.r); ctx.restore(); }
        const dessin = (g, t) => { g.lineCap = "round"; if (lance) { ressort(g, t); return; } g.scale(o.d * t / 40, t / 40); g.rotate(0.45 - 0.95 * o.haut); g.strokeStyle = N; g.lineWidth = 11; g.beginPath(); g.moveTo(-12, 0); g.lineTo(13, 0); g.stroke(); g.strokeStyle = O; g.lineWidth = 6; g.beginPath(); g.moveTo(-12, 0); g.lineTo(13, 0); g.stroke(); g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(-12, 0, 2.6, 0, 6.3); g.fill(); };
        const ressort = (g, t) => { g.scale(t / 40, t / 40); const y = -4 + 9 * s.charge; g.strokeStyle = N; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(i % 2 ? 8 : -8, y + (17 - y) * i / 6); g.stroke(); g.fillStyle = O; g.beginPath(); g.roundRect(-11, y - 4, 22, 5, 2.5); g.fill(); g.fillStyle = "#6D6886"; g.beginPath(); g.arc(0, y - 11, 6.5, 0, 6.3); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(-2, y - 13, 2, 0, 6.3); g.fill(); };
        ctx.globalAlpha = appris && !bas && !lance ? 0.82 : 1;
        PharmacoSocle.pave.bouton(ctx, o.x, o.y, o.r, { couleur: "jaune", picto: dessin, jauge: lance && s.charge > 0 ? s.charge : undefined }, bas, { ech: 1 + 0.035 * bat }); ctx.globalAlpha = 1;
        if (!tactile) { const q = o.r * 0.74; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(o.x + o.d * q, o.y - q, 9, 0, 6.3); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 1.2; ctx.stroke(); ctx.strokeStyle = CR; ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); const X = o.x + o.d * q, Yy = o.y - q, z = -o.d; ctx.moveTo(X - z * 4.5, Yy); ctx.lineTo(X + z * 4.5, Yy); ctx.moveTo(X + z * 1.2, Yy - 3.4); ctx.lineTo(X + z * 4.5, Yy); ctx.lineTo(X + z * 1.2, Yy + 3.4); ctx.stroke(); }
        const L = !appris ? [o.c === "g" ? "GAUCHE" : "DROITE"] : []; if (lance) L.push(s.charge > 0 ? "LÂCHEZ" : "TENEZ");
        L.forEach((m, i) => texte(ctx, m, o.x + o.d * (o.r + 11), o.y - 4 + (i - (L.length - 1) / 2) * 15 * Math.max(0.9, k), 12.5 * Math.max(0.9, k), lance && i === L.length - 1 ? Y : CR, o.d > 0 ? "left" : "right"));
      }
    }

    /* ----- les pièces mobiles ----- */
    const ombre = (x, y, r, dx, dy, a) => { ctx.fillStyle = "rgba(4,0,20," + a + ")"; ctx.beginPath(); ctx.ellipse(px(x, y) + dx, py(y) + dy, r, r * 0.8, 0, 0, 6.3); ctx.fill(); };
    function dBille(b) {
      if (TUBE && b.puits) return;
      if (b.bloquee || b.puits) { const o = T.puits[(b.puits || 1) - 1], L = s.billes.filter(z => z.bloquee), i = L.indexOf(b), d = b.bloquee && L.length > 1 ? 5.5 : 0, a = i * 6.283 / Math.max(1, L.length); poser(bille(), px(o.x + Math.cos(a) * d, o.y), py(o.y + Math.sin(a) * d, 1), ech(o.y) * (d ? 0.66 : 0.86)); return; }
      const k = ech(b.y), z = (b.z || 0) + (b.z ? 3 : 7), x = px(b.x, b.y), y = py(b.y, z);
      if (!b.z) ombre(b.x, b.y, 8 * k, 4, 5, 0.42);
      const q = trainee.get(b) || []; if (!calme && !ALLEGE.cran && Math.hypot(b.vx, b.vy) > 260) { ctx.lineCap = "butt"; ctx.globalCompositeOperation = "lighter"; for (let i = 1; i < q.length; i++) { const u = i / q.length; ctx.globalAlpha = u * 0.42; ctx.strokeStyle = s.mult > 1 ? TRAINES[s.mult] : s.reussi ? Y : th.clair; ctx.lineWidth = 2 * RB * k * (0.25 + 0.6 * u); ctx.beginPath(); ctx.moveTo(q[i - 1][0], q[i - 1][1]); ctx.lineTo(q[i][0], q[i][1]); ctx.stroke(); } ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
      q.push([x, y]); if (q.length > 9) q.shift(); trainee.set(b, q);
      if (!b.z && !ALLEGE.cran) { ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(x, py(b.y) + 9 * k); ctx.scale(1, -0.75); poser(bille(), 0, 0, k * 0.95); ctx.restore(); }          // reflet dans le vernis
      const kb = (b.r || (b.type === "grosse" ? 9 : RB)) / RB; poser(bille(), x, y, k * kb); if (b.type) { ctx.globalAlpha = b.type === "lourde" ? 0.62 : 0.5; ctx.fillStyle = TEINTE_B[b.type]; ctx.beginPath(); ctx.arc(x, y, RB * k * kb, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; if (b.type === "lourde") texte(ctx, "kg", x, y + 0.5, 7.5 * k, Y); }
      if ((p.franc || s.multi) && b.franche && !b.lane) { ctx.strokeStyle = "#7BE0B0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, (RB + 2.5) * k, 0, 6.3); ctx.stroke(); }   // cerclée de vert : elle compte pour la mission
      T.bouchons.forEach((o, i) => { const u = lueur("b" + i), d = Math.hypot(b.x - o[0], b.y - o[1]); if (u > 0 && d < 90) eclairer(b.x + (o[0] - b.x) / d * 5, b.y + (o[1] - b.y) / d * 5, 8, [O, G, P, Y][(i + T.theme) % 4], u * 0.8, 0.22); });   // le bouchon allumé se voit dans la bille
    }
    // Le plateau tournant, ses secteurs et ses plots ; les aimants et leurs ondes lentes ; l'aiguillage et ses leviers ; le pont mobile.
    function dCarrousel() {
      const o = T.carrousel, k = ech(o.y), X = px(o.x, o.y), Yy = py(o.y, 2); ctx.save(); ctx.translate(X, Yy); ctx.scale(k, k * 0.92); ctx.rotate(s.manegeA);
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? "#E9EEF8" : th.vif; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, o.r - 3, i * 0.7854, (i + 1) * 0.7854); ctx.fill(); } ctx.fillStyle = "#26076D"; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.3); ctx.fill(); ctx.fillStyle = "#FFFBF2"; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 6.3); ctx.fill(); ctx.restore();
      const u = s.t - s.manegeT < 0.2 ? 1 : 0; for (let i = 0; i < o.n; i++) { const a = s.manegeA + i * 6.2832 / o.n, x = o.x + Math.cos(a) * (o.r - 14), y = o.y + Math.sin(a) * (o.r - 14); ombre(x, y, 8, 3, 4, 0.35); for (let z = 3; z < 15; z += 2.4) ellipse(ctx, x, y, z, 7, "#8F2A1A"); ellipse(ctx, x, y, 15, 7, u ? "#FFF6CF" : "#FFF3DE"); ellipse(ctx, x, y, 15.8, 3.6, O); }
    }
    function dAimants() { for (const o of T.puits) if (o.aimant) { const k = ech(o.y), X = px(o.x, o.y), Yy = py(o.y); ctx.lineWidth = 2; for (let i = 0; i < 2; i++) { const u = calme ? 0.4 + i * 0.4 : 1 - ((horl * 0.55 + i * 0.5) % 1); ctx.globalAlpha = 0.6 * Math.sin(Math.PI * u); ctx.strokeStyle = "#DCEBFF"; ctx.beginPath(); ctx.ellipse(X, Yy, (12 + (o.aimant - 12) * u) * k, (12 + (o.aimant - 12) * u) * k * 0.92, 0, 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineWidth = 7 * k; ctx.lineCap = "butt"; ctx.strokeStyle = "#D8402B"; ctx.beginPath(); ctx.arc(X, Yy - 1, 19 * k, Math.PI, 0); ctx.stroke(); ctx.fillStyle = "#F4F2FA"; for (const d of [-1, 1]) ctx.fillRect(X + d * 19 * k - 3.5 * k, Yy - 1, 7 * k, 7 * k); } }
    function dAiguille() {
      const e = M.rampes[0].entree, x = px(e[0], e[1] - 54), y = py(e[1] - 54, 34), d = s.aig ? 1 : -1; ctx.fillStyle = "rgba(10,3,40,.9)"; ctx.beginPath(); ctx.arc(x, y, 15, 0, 6.3); ctx.fill(); ctx.strokeStyle = th.mur; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(d * 1.1); ctx.fillStyle = "#7BE0B0"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, -1); ctx.lineTo(3, -1); ctx.lineTo(3, 9); ctx.lineTo(-3, 9); ctx.lineTo(-3, -1); ctx.lineTo(-7, -1); ctx.fill(); ctx.restore();
    }
    function dPont() {                                                         // levée, la rampe découvre la fosse ; le feu dit quand passer
      const r = M.rampes[0].entree, x = px(r[0], r[1]), y = py(r[1]), c = Math.sin(s.t * 6.2832 / T.pont.per), h = Math.max(0, Math.min(1, (-0.25 - c) * 6 + (s.pontBas ? 0 : 0.4))); const k = ech(r[1]);
      ctx.fillStyle = "#3A4A66"; ctx.beginPath(); ctx.moveTo(x - 14 * k, y - 2 - 34 * h); ctx.lineTo(x + 14 * k, y - 2 - 34 * h); ctx.lineTo(x + 13 * k, y - 30 - 26 * h); ctx.lineTo(x - 13 * k, y - 30 - 26 * h); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x - 13 * k, y - 3 - 34 * h); ctx.lineTo(x + 13 * k, y - 3 - 34 * h); ctx.stroke(); ctx.setLineDash([]);
      const X = x + 32, ok = s.pontBas; ctx.fillStyle = "rgba(10,3,40,.9)"; ctx.beginPath(); ctx.roundRect(X - 8, y - 32, 16, 30, 5); ctx.fill(); for (const [dy, on, coul] of [[-24, !ok, "#FF7A5C"], [-10, ok, "#7BE0B0"]]) { ctx.fillStyle = on ? coul : "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(X, y + dy, 5, 0, 6.3); ctx.fill(); } if (ok) { ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(X - 2.5, y - 10); ctx.lineTo(X - 0.5, y - 8); ctx.lineTo(X + 2.8, y - 12.5); ctx.stroke(); }
    }
    const TRAINES = [Y, Y, "#7BE0E8", P, "#FFD24A"];
    const plaquette = (t, x, y, c) => { ctx.fillStyle = "rgba(10,3,40,.88)"; ctx.beginPath(); ctx.roundRect(x - 21, y - 6, 42, 12, 6); ctx.fill(); texte(ctx, t, x, y + 0.5, 8.5, c || Y); };
    // Le verrou : les billes prises se voient derrière leur grille, avec le compte. Et la trappe du super jackpot, qui s'illumine.
    function verrou() {
      const m = T.multi; if (!m) return;
      const grille = (x, y, r) => { ctx.strokeStyle = "#E9E4F2"; ctx.lineWidth = 1.6; const k = ech(y), X = px(x, y), Yy = py(y, 3); for (const d of [-0.5, 0, 0.5]) { const h = Math.sqrt(1 - d * d) * r * k; ctx.beginPath(); ctx.moveTo(X + d * r * k, Yy - h * 0.9); ctx.lineTo(X + d * r * k, Yy + h * 0.9); ctx.stroke(); } };
      if (m.mode === "billes" && !s.multi) { const o = T.puits.find(o => o.charge); if (s.charges) grille(o.x, o.y, 13); plaquette(s.charges + " SUR " + s.besoin, px(o.x, o.y), py(o.y + 27)); }
      const [x, y] = T.trappe, X = px(x, y), Yy = py(y), k = ech(y);
      if (m.mode === "rampes") { const nb = s.multi ? s.file : m.ajout; for (let i = 0; i < nb; i++) poser(bille(), X + (i - (nb - 1) / 2) * 13 * k, Yy, 0.72 * k); if (nb) grille(x, y, 15); if (!s.multi) plaquette(s.rampesM + " SUR " + s.besoin, X, Yy + 23 * k); }
      if (s.superT > 0) { const a = calme ? 0.8 : 0.55 + 0.45 * Math.sin(horl * 5); eclairer(x, y, 4, "#FFD24A", a, 1.5); ctx.globalAlpha = 0.45 + 0.5 * a; ctx.fillStyle = "#FFD24A"; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 5 : 12) * k, z = -1.571 + i * 0.628; ctx.lineTo(X + Math.cos(z) * r, Yy + Math.sin(z) * r); } ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = "#FFF6CF"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Yy, 21 * k, -1.571, -1.571 + 6.283 * s.superT / 10); ctx.stroke(); }
    }
    function dBatteur(b) {
      const e = bout(b), nx = -(e[1] - b.y) / b.long, ny = (e[0] - b.x) / b.long, c = b.long < 50 ? th.vif : O;
      const forme = (z, d) => { const A = Math.atan2(ny, nx); ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = A + Math.PI * i / 8, x = b.x + Math.cos(a) * (8 - d), y = b.y + Math.sin(a) * (8 - d); ctx.lineTo(px(x, y), py(y, z)); } for (let i = 0; i <= 8; i++) { const a = A + Math.PI + Math.PI * i / 8, x = e[0] + Math.cos(a) * (5 - d), y = e[1] + Math.sin(a) * (5 - d); ctx.lineTo(px(x, y), py(y, z)); } ctx.closePath(); };
      ctx.save(); ctx.translate(4, 6); forme(0, 0); ctx.fillStyle = "rgba(4,0,20,.42)"; ctx.fill(); ctx.restore();
      ctx.fillStyle = "#3A1B12"; for (let z = 1; z < 12; z += 2.2) { forme(z, 0); ctx.fill(); }
      forme(12, 0); ctx.fillStyle = "#FFF3DE"; ctx.fill(); forme(13, 2.2);
      const q = ctx.createLinearGradient(0, py(b.y, 13) - 9, 0, py(b.y, 13) + 14); q.addColorStop(0, teinte(c, 0.45)); q.addColorStop(0.5, c); q.addColorStop(1, teinte(c, -0.3)); ctx.fillStyle = q; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.3; ctx.lineCap = "round"; for (let i = 1; i < 5; i++) { const u = 0.2 + i * 0.13, x = b.x + (e[0] - b.x) * u, y = b.y + (e[1] - b.y) * u; ctx.beginPath(); ctx.moveTo(px(x + nx * 3, y + ny * 3), py(y + ny * 3, 13)); ctx.lineTo(px(x - nx * 1.2, y - ny * 1.2), py(y - ny * 1.2, 13)); ctx.stroke(); }
      ellipse(ctx, b.x, b.y, 14, 4.2, "#D9D5E6"); ellipse(ctx, b.x, b.y, 14.6, 2, "#6D6886");
    }
    function dFronde(i) {
      const f = FRONDES[i], u = lueur("fr" + i), cx = (f.a[0] + f.b[0] + f.c[0]) / 3, cy = (f.a[1] + f.b[1] + f.c[1]) / 3, r = v => [v[0] + (cx - v[0]) * 0.14, v[1] + (cy - v[1]) * 0.14];
      volume(ctx, [r(f.a), r(f.b), r(f.c)], 0, 12, 4, teinte(th.vif, -0.55), u > 0 ? teinte(th.vif, 0.3 * u) : th.vif, true);
      const m = [(f.a[0] + f.c[0]) / 2 + f.n[0] * 7 * u, (f.a[1] + f.c[1]) / 2 + f.n[1] * 7 * u];
      volume(ctx, [f.a, m, f.c], 6, 9, 3, "#8F2A1A", "#FFF3DE"); for (const v of [f.a, f.b, f.c]) { ellipse(ctx, v[0], v[1], 0, 4, "#2B2440"); ellipse(ctx, v[0], v[1], 13, 3.6, "#E4E1EE"); }
      eclairer(cx, cy, 12, th.vif, u * 0.7, 1);
    }
    function barre(m, z, c, fente) {
      if (fente) { ctx.strokeStyle = "rgba(5,0,20,.75)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px(m.x1, m.y1), py(m.y1)); ctx.lineTo(px(m.x2, m.y2), py(m.y2)); ctx.stroke(); }
      if (z > 1) volume(ctx, [[m.x1, m.y1], [m.x2, m.y2]], 0, z, 5.4, teinte(c, -0.42), teinte(c, 0.12));
    }
    function boite(q, z, dessus, face, bord) {                                  // un pavé : face avant et dessus
      const x1 = q.x - q.w / 2, x2 = q.x + q.w / 2, y1 = q.y - q.h / 2, y2 = q.y + q.h / 2, F = (x, y, h) => [px(x, y), py(y, h)], quad = (L, c) => { ctx.fillStyle = c; ctx.beginPath(); L.forEach(v => ctx.lineTo(v[0], v[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      ctx.fillStyle = "rgba(4,0,20,.4)"; ctx.beginPath(); ctx.roundRect(px(x1, y1) + 6, py(y1) + 8, (x2 - x1) * ech(q.y), py(y2) - py(y1), 6); ctx.fill();
      ctx.lineJoin = "round"; ctx.lineWidth = 1.6; ctx.strokeStyle = bord;
      quad([F(x1, y2, 0), F(x2, y2, 0), F(x2, y2, z), F(x1, y2, z)], face); quad([F(x1, y1, z), F(x2, y1, z), F(x2, y2, z), F(x1, y2, z)], dessus);
      return { fx: px(q.x, y2), fy: py(y2, z / 2), tx: px(q.x, q.y), ty: py(q.y, z), k: ech(q.y), fh: z * 0.62 * ech(y2) };
    }
    function dPatron(q) {
      if (q.mort) return; const choc = Math.max(0, 1 - (s.t - q.coupT) / 0.3), z = 30 - choc * 7;
      if (q.nom === "coffre") {
        const b = boite(q, 24, "#8D96A6", "#4A515E", "#15181F"), u = 1 - q.pv / q.max; ctx.strokeStyle = "#F0C75A"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(b.fx, b.fy, 5.5, 0, 6.3); ctx.stroke(); for (let i = 0; i < 4; i++) { const a = i * 1.571 + u * 6; ctx.beginPath(); ctx.moveTo(b.fx, b.fy); ctx.lineTo(b.fx + Math.cos(a) * 9, b.fy + Math.sin(a) * 6); ctx.stroke(); } ctx.fillStyle = "#F0C75A"; for (const c of [-24, 24]) for (const d of [-4, 4]) { ctx.beginPath(); ctx.arc(b.fx + c, b.fy + d, 1.7, 0, 6.3); ctx.fill(); }
        if (u > 0.3) { ctx.strokeStyle = "#15181F"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(b.tx - 20, b.ty - 7); ctx.lineTo(b.tx - 12, b.ty); ctx.lineTo(b.tx - 17, b.ty + 6); if (u > 0.6) { ctx.moveTo(b.tx + 22, b.ty - 7); ctx.lineTo(b.tx + 12, b.ty + 1); ctx.lineTo(b.tx + 18, b.ty + 7); } ctx.stroke(); }
      } else if (q.nom === "automate") {
        const b = boite(q, z, "#C5D2E6", "#6E85AB", "#17233A"), l = choc > 0 ? R : "#7BE0B0";
        ctx.fillStyle = "#17233A"; ctx.beginPath(); ctx.roundRect(b.tx - 24, b.ty - 9, 48, 17, 5); ctx.fill(); const v = Math.sign(q.vx) * 2.5; ctx.fillStyle = l; for (const c of [-11, 11]) { ctx.beginPath(); ctx.arc(b.tx + c + v, b.ty - 1, choc > 0 ? 3 : 4.4, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = "#17233A"; for (let i = -3; i < 4; i++) ctx.fillRect(b.fx + i * 7 - 2, b.fy - 4, 4, 8);
        ctx.strokeStyle = "#17233A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.tx, b.ty - 13); ctx.lineTo(b.tx, b.ty - 23); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(b.tx, b.ty - 25, 3.4, 0, 6.3); ctx.fill();
      } else if (q.nom === "colis") {
        const g = q.w > 60, b = boite(q, z, "#D9A25C", "#A86E30", "#4A2608"); ctx.fillStyle = "#F4DDB0"; ctx.fillRect(b.tx - (g ? 7 : 4), b.ty - q.h * 0.46, g ? 14 : 8, q.h * 0.92); ctx.fillRect(b.fx - (g ? 7 : 4), b.fy - b.fh / 2 + 1, g ? 14 : 8, b.fh - 2);
        ctx.fillStyle = "#4A2608"; const e = g ? 21 : 12, r = choc > 0 ? 1.6 : g ? 3.6 : 2.4; for (const c of [-e, e]) { ctx.beginPath(); ctx.arc(b.fx + c, b.fy - 1, r, 0, 6.3); ctx.fill(); }
        ctx.strokeStyle = "#4A2608"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.fx - e - 5, b.fy - 7); ctx.lineTo(b.fx - e + 5, b.fy - 4); ctx.moveTo(b.fx + e + 5, b.fy - 7); ctx.lineTo(b.fx + e - 5, b.fy - 4); ctx.stroke(); if (g) { texte(ctx, "FRAGILE", b.tx - 24, b.ty + 1, 7, "#A8321E"); ctx.fillStyle = "#24143F"; ctx.beginPath(); ctx.arc(b.tx + 26, b.ty, 10, 0, 6.3); ctx.fill(); if (!s.multi) poser(bille(), b.tx + 26, b.ty, 0.8); ctx.strokeStyle = "#F0D27A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.tx + 26, b.ty, 10, 0, 6.3); ctx.stroke(); }
      } else {
        const b = boite(q, 12, "#9FA6B5", "#5A6070", "#1D2029"), bx = b.tx, by = b.ty; ctx.fillStyle = "#1D2029"; for (const c of [-17, 17]) { ctx.beginPath(); ctx.arc(b.fx + c, b.fy + 6, 4, 0, 6.3); ctx.fill(); }
        [[-12, O], [3, G], [15, P]].forEach(([dx, c], i) => { ctx.fillStyle = teinte(c, -0.35); ctx.fillRect(bx + dx - 7, by - 6 - choc * 2 * i, 12, 11); ctx.fillStyle = c; ctx.fillRect(bx + dx - 7, by - 12 - choc * 2 * i, 12, 7); ctx.fillStyle = CR; ctx.fillRect(bx + dx - 4, by - 3 - choc * 2 * i, 6, 4); });
      }
      const l = Math.max(30, q.w * 0.7), x = px(q.x, q.y) - l / 2, y = py(q.y - q.h / 2, z) - 12; ctx.fillStyle = "rgba(10,3,40,.85)"; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, l + 4, 7, 3.5); ctx.fill(); ctx.fillStyle = q.pv <= q.max / 2 ? O : "#7BE0B0"; ctx.beginPath(); ctx.roundRect(x, y, Math.max(3, l * q.pv / q.max), 3, 1.5); ctx.fill();
    }
    function dTourn(i) {
      const m = T.tourn[i], q = s.tourn[i], h = Math.cos(q.a) * 11, x1 = px(m[0] + 3, m[1]), x2 = px(m[2] - 3, m[1]), y = py(m[1], 12); ctx.fillStyle = Math.sin(q.a) * h > 0 ? th.vif : Y; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.rect(x1, y - Math.abs(h), x2 - x1, Math.abs(h) * 2 + 1.5); ctx.fill(); ctx.stroke();
      if (Math.abs(h) > 6) texte(ctx, "LOT", (x1 + x2) / 2, y + 0.5, 9, N); ctx.strokeStyle = "#E4E1EE"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1 - 4, y); ctx.lineTo(x2 + 4, y); ctx.stroke();
    }
    // Porte à charnière : un vantail vitré à bande de sécurité, tourné autour de sa charnière. Bascule : une planchette sur son axe.
    function dBattant(i) {
      const m = M.battants[i], q = s.battants[i], a = Math.atan2(m.ty, m.tx) + q.a, e = [m.x1 + Math.cos(a) * (m.l - 2), m.y1 + Math.sin(a) * (m.l - 2)], u = v => [m.x1 + (e[0] - m.x1) * v, m.y1 + (e[1] - m.y1) * v];
      ctx.strokeStyle = "rgba(4,0,20,.4)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px(m.x1, m.y1) + 5, py(m.y1) + 6); ctx.lineTo(px(e[0], e[1]) + 5, py(e[1]) + 6); ctx.stroke();
      const pan = (v, w, z0, z1, c) => { const A = u(v), B = u(w); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(px(A[0], A[1]), py(A[1], z0)); ctx.lineTo(px(B[0], B[1]), py(B[1], z0)); ctx.lineTo(px(B[0], B[1]), py(B[1], z1)); ctx.lineTo(px(A[0], A[1]), py(A[1], z1)); ctx.fill(); };
      pan(0, 1, 2, 24, "rgba(200,235,255,.45)"); for (let j = 0; j < 6; j++) pan(j / 6, (j + 1) / 6, 9, 16, j % 2 ? N : Y);
      volume(ctx, [[m.x1, m.y1], e], 23, 25, 2.6, "#5E5878", s.t - q.t < 0.4 ? "#7BE0B0" : "#F4F2FA");
      for (let z = 0; z < 27; z += 3) ellipse(ctx, m.x1, m.y1, z, 3.4, "#8A83A6"); ellipse(ctx, m.x1, m.y1, 27, 3.4, "#FFFFFF");
    }
    function dBascule(i) {
      const m = M.bascules[i], q = s.bascules[i], c = Math.cos(q.a) * m.l, d = Math.sin(q.a) * m.l;
      ctx.strokeStyle = "rgba(4,0,20,.45)"; ctx.lineWidth = 8; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px(m.x - c, m.y - d) + 5, py(m.y - d) + 7); ctx.lineTo(px(m.x + c, m.y + d) + 5, py(m.y + d) + 7); ctx.stroke();
      volume(ctx, [[m.x - c, m.y - d], [m.x + c, m.y + d]], 3, 14, 7, teinte(th.vif, -0.55), th.vif);
      for (const v of [-0.7, 0.7]) ellipse(ctx, m.x + c * v, m.y + d * v, 15, 2.4, "#FFFBF2");
      ellipse(ctx, m.x, m.y, 14, 6.5, "#6D6886"); ellipse(ctx, m.x, m.y, 16, 5.6, "#F4F2FA"); ellipse(ctx, m.x, m.y, 17, 2, "#6D6886");
    }
    // Une lampe sous le plateau : pastille ou flèche, éteinte ou allumée, avec son halo.
    const LAMPES = [];
    function lampe(x, y, forme, c, a, ang) {
      if (!vu(y)) return;
      const k = ech(y), X = px(x, y), Yy = py(y); ctx.save(); ctx.translate(X, Yy); ctx.scale(k, k * 0.92); if (ang) ctx.rotate(ang); ctx.beginPath();
      if (forme === "f") { ctx.moveTo(0, -9); ctx.lineTo(7, 3); ctx.lineTo(3, 3); ctx.lineTo(3, 9); ctx.lineTo(-3, 9); ctx.lineTo(-3, 3); ctx.lineTo(-7, 3); ctx.closePath(); } else ctx.arc(0, 0, forme === "g" ? 9 : 5.5, 0, 6.3);
      ctx.fillStyle = teinte(c, -0.62 + 0.62 * a + 0.35 * a); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255," + (0.35 + 0.5 * a) + ")"; ctx.stroke(); ctx.restore();
      if (a > 0.15) LAMPES.push(x, y, c, a * 0.6, forme === "g" ? 0.8 : 0.55);
    }
    const douce = d => calme ? 0.85 : 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(horl * 6.5 + (d || 0) * 1.3), 1.5);        // un battement par seconde, décalé d'une lampe à l'autre : la lumière court
    const reste1 = g => { const i = p.missions.findIndex(m => m[0] === g); return i >= 0 && s.faits[i] < p.missions[i][1]; };
    // Vers quoi jouer maintenant : au plus deux cibles, dans l'ordre super jackpot, combo, jackpot, mission.
    function cibles() {
      if (s.superT > 0) return ["s"]; if (s.combo.t > 0 && s.combo.vise.length) return T.matieres ? M.etiq.map((m, i) => { const z = T.matieres[+s.combo.vise[0][1]], x = (m.x1 + m.x2) / 2; return x >= z.x && x <= z.x + z.w ? "e" + i : 0; }).filter(Boolean) : s.combo.vise;
      if (s.multi && T.multi) return T.multi.mode === "billes" ? ["p" + T.puits.findIndex(o => o.charge)] : p.table === "coffre" ? ["p0"] : ["r0", "r1"];
      const m = p.missions.find((x, i) => s.faits[i] < x[1]), g = m ? m[0] : M.rampes.length ? "rampe" : "";
      if (g === "etiq") return s.etiq.map((v, i) => v ? 0 : "e" + i).filter(Boolean).slice(0, 2); if (g === "ronde") return ["e" + s.ronde];
      if (g === "rang") return s.rangs.map((R0, i) => R0.some(Boolean) ? "g" + i : 0).filter(Boolean).slice(0, 2);
      if (T.aiguille) return s.aig === (g === "gauche" ? 0 : 1) ? ["r" + s.aig] : ["l0", "l1"]; if (g === "aimant") return (T.puits || []).map((o, i) => o.aimant ? "p" + i : 0).filter(Boolean).slice(0, 2);
      if (g === "jackpot" && T.multi && T.multi.mode !== "billes") return T.multi.mode === "patron" && p.table === "coffre" ? ["p0"] : ["r0", "r1"];
      return g === "rampe" ? ["r0", "r1"] : g === "charge" || g === "jackpot" ? ["p0"] : [];
    }
    let VISES = []; const FONDU = {}; const fondu = (id, base) => { const v = FONDU[id] || 0; return Math.max(base, v * (calme ? 0.85 : 0.45 + 0.55 * Math.sin(horl * 5.5))); };
    function lampes(dt) {
      LAMPES.length = 0; VISES = cibles(); for (const id of VISES) if (!(id in FONDU)) FONDU[id] = 0; for (const id in FONDU) FONDU[id] += ((VISES.includes(id) ? 1 : 0) - FONDU[id]) * Math.min(1, dt * 5);
      for (let i = 0; i < s.voies.length; i++) { const vise = s.adresse && i === s.voieLum || s.billes.some(b => b.lane && !b.auto) && s.neuve && i === s.voieLum; lampe(p.S.voies[i], 74 - E, "r", vise ? O : Y, s.voies[i] ? 1 : vise ? douce() : 0.08); }
      M.etiq.forEach((m, i) => { const hz = m.y1 === m.y2, x = hz ? (m.x1 + m.x2) / 2 : m.x1 < AXE ? m.x1 + 17 : m.x1 - 17, y = hz ? m.y1 + 19 : (m.y1 + m.y2) / 2, on = T.ronde ? i === s.ronde : reste1("etiq") && !s.etiq[i]; lampe(x, y, "f", T.ronde ? Y : s.etiq[i] ? G : Y, T.ronde ? (on ? 1 : 0) : s.etiq[i] ? 0.9 : fondu("e" + i, on ? 0.32 : 0.12), hz ? 0 : m.x1 < AXE ? -1.57 : 1.57); });
      M.rangs.forEach((Q, i) => { const m = Q[1], hz = m.y1 === m.y2, x = hz ? (m.x1 + m.x2) / 2 : m.x1 < AXE ? m.x1 + 22 : m.x1 - 22, y = hz ? m.y1 + 24 : (m.y1 + m.y2) / 2; lampe(x, y, "f", th.vif, fondu("g" + i, 0.14), hz ? 0 : m.x1 < AXE ? -1.57 : 1.57); });
      M.rampes.forEach((r, j) => { for (let i = 0; i < 3; i++) lampe(r.entree[0], r.entree[1] + 22 + i * 22, "f", s.combo.t > 0 ? "#7BE0B0" : O, fondu("r" + j, 0.12)); });
      M.battants.forEach((m, i) => { const a = fondu("b" + i, 0); if (a > 0.05) lampe((m.x1 + m.x2) / 2, m.y1 + 24, "f", "#7BE0B0", a); else lampe((m.x1 + m.x2) / 2, m.y1 + 20, "r", G, s.portes[i] ? 0.9 : 0.12); });
      M.bascules.forEach((m, i) => { const c = s.bascules[i].cote; for (const d of [-1, 1]) lampe(m.x + d * (m.l + 12), m.y + 20, "f", s.portes[M.battants.length + i] ? G : Y, d === c ? douce() : 0.1, d * 2.3); });
      M.leviers.forEach((m, i) => lampe(m.x1 < AXE ? m.x1 + 18 : m.x1 - 18, (m.y1 + m.y2) / 2, "f", "#7BE0B0", fondu("l" + i, 0.2), m.x1 < AXE ? -1.57 : 1.57));
      if (T.puits) T.puits.forEach((o, i) => { if (o.fosse) return; if (o.tube !== undefined) { lampe(o.x, o.y + 32, "f", "#8FE0E8", fondu("p" + i, 0.16)); return; } if (o.aimant || o.tresor) { lampe(o.x, o.y + (o.tresor ? 62 : 34), "f", o.charge ? P : Y, fondu("p" + i, 0.12)); return; } if (o.charge) for (let i = 0; i < 3; i++) lampe(o.x, o.y + 66 + i * 21, "f", s.multi ? R : Y, fondu("p0", 0.12)); else lampe(o.x, o.y + 28, "r", O, s.cafeT <= 0 ? douce() : 0.1); });
      if (p.gout === 1) s.clapets.forEach((v, i) => lampe(i ? 316.5 : 21.5, 392, "r", G, v ? 0.9 : 0));
      lampe(AXE, 524, "g", "#8FC7E8", s.filetT > 0 ? (s.filetT < 3 ? douce() : 1) : 0);
      ctx.save(); ctx.globalAlpha = s.filetT > 0 ? 1 : 0.4; texte(ctx, "FILET", px(AXE, 524), py(524), 6.5, s.filetT > 0 ? N : CR); ctx.restore();
    }
    // Le distributeur : un chariot suspendu sous le dôme, qui va et vient et lâche la bille.
    function distributeur() {
      const b = s.billes.find(b => b.haut), y = 34 - E, x = b ? b.x : AXE; ctx.strokeStyle = "rgba(233,228,242,.8)"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px(92, y), py(y, 8)); ctx.lineTo(px(246, y), py(y, 8)); ctx.stroke(); if (!b) return;
      const X = px(x, y), Yy = py(y, 6); ctx.fillStyle = "#2B2440"; ctx.beginPath(); ctx.roundRect(X - 15, Yy - 9, 30, 13, 4); ctx.fill(); ctx.fillStyle = th.vif; ctx.beginPath(); ctx.roundRect(X - 13, Yy - 9, 26, 9, 3); ctx.fill(); ctx.strokeStyle = "#E4E1EE"; ctx.lineWidth = 3; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X + d * 8, Yy + 4); ctx.quadraticCurveTo(X + d * 14, Yy + 13, X + d * (7 + 5 * s.charge), Yy + 21); ctx.stroke(); }
      ctx.fillStyle = "rgba(255,255,255,.5)"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(X, Yy + 38 + i * 11, 1.8, 0, 6.3); ctx.fill(); }
      if (s.charge > 0) { ctx.fillStyle = "rgba(10,3,40,.7)"; ctx.beginPath(); ctx.roundRect(X - 22, Yy - 19, 44, 6, 3); ctx.fill(); ctx.fillStyle = s.charge > 0.85 ? R : Y; ctx.beginPath(); ctx.roundRect(X - 22, Yy - 19, 44 * s.charge, 6, 3); ctx.fill(); }
    }
    // Le tube pneumatique : la navette file d'une bouche à l'autre.
    const TUBE = T.puits && T.puits[0].tube !== undefined ? rampe([[T.puits[0].x, T.puits[0].y], [292, 190], [314, 130], [316, 0], [316, -120], [306, -170], [T.puits[1].x, T.puits[1].y]]) : null;
    function tube() {
      const P = []; for (let i = 0; i <= 40; i++) { const e = TUBE.en(TUBE.long * i / 40); P.push([px(e.x, e.y), py(e.y, 20)]); } ctx.lineCap = ctx.lineJoin = "round"; for (const [w, c] of [[25, "rgba(20,5,60,.5)"], [22, "rgba(214,240,255,.42)"], [3, "rgba(255,255,255,.55)"]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); P.forEach(v => ctx.lineTo(v[0] - (w === 3 ? 6 : 0), v[1])); ctx.stroke(); }
      ctx.strokeStyle = th.mur; ctx.lineWidth = 3; for (let i = 5; i < 40; i += 7) { const [x, y] = P[i], [x2, y2] = P[i + 1], a = Math.atan2(y2 - y, x2 - x) + 1.571; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); ctx.lineTo(x - Math.cos(a) * 12, y - Math.sin(a) * 12); ctx.stroke(); }
      for (const b of s.billes) if (b.puits) { const u = 1 - Math.max(0, b.puitsT) / 1.1, e = TUBE.en(TUBE.long * (b.puits === 1 ? u : 1 - u)); poser(bille(), px(e.x, e.y), py(e.y, 20), ech(e.y) * 0.95); }
    }
    function lanceur() {
      if (p.S.haut) return distributeur();
      const y = 555 + 9 * s.charge, x = px(341, y); ctx.strokeStyle = "#D9D5E6"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const yy = y + (582 - y) * i / 8; ctx.lineTo(x + (i % 2 ? 6 : -6), py(yy, 4)); } ctx.stroke(); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(x - 7, py(y, 6) - 2, 14, 5, 2.5); ctx.fill();
      if (s.charge > 0) { const h = 150 * s.charge; ctx.fillStyle = "rgba(10,3,40,.6)"; ctx.beginPath(); ctx.roundRect(x - 3, py(360), 6, 150, 3); ctx.fill(); ctx.fillStyle = s.charge > 0.85 ? R : Y; ctx.beginPath(); ctx.roundRect(x - 3, py(360) + 150 - h, 6, h, 3); ctx.fill(); }
      if (s.charge > 0) picto(ctx, "force", x - 16, py(360) + 144, 12, CR, { fond: true, vif: true });
      // la porte à sens unique
      const ouverte = s.billes.some(b => b.lane && b.y < 170 - E); volume(ctx, [M.porteL[0], ouverte ? [331, 80 - E] : M.porteL[1]], 2, 10, 2.6, "#5E5878", ouverte ? "#7BE0B0" : "#E4E1EE");
    }
    function zones(dt) {
      if (!T.zones) return;
      for (const z of T.zones) {
        const f = z.per ? Math.sin(s.t * 6.2832 / z.per) : 1; ventil += f * z.ax * dt * 0.16; ctx.lineCap = ctx.lineJoin = "round";
        if (!z.vent) { ctx.save(); ctx.beginPath(); ctx.moveTo(px(z.x, z.y), py(z.y)); ctx.lineTo(px(z.x + z.w, z.y), py(z.y)); ctx.lineTo(px(z.x + z.w, z.y + z.h), py(z.y + z.h)); ctx.lineTo(px(z.x, z.y + z.h), py(z.y + z.h)); ctx.clip(); ctx.strokeStyle = Y; ctx.lineWidth = 3; const d = ((calme ? 0 : ventil) % 24 + 24) % 24, c = Math.sign(z.ax); for (let x = z.x - 24 + d; x < z.x + z.w + 24; x += 24) { ctx.beginPath(); ctx.moveTo(px(x - 5 * c, z.y + 6), py(z.y + 6)); ctx.lineTo(px(x + 5 * c, z.y + z.h / 2), py(z.y + z.h / 2)); ctx.lineTo(px(x - 5 * c, z.y + z.h - 6), py(z.y + z.h - 6)); ctx.stroke(); } ctx.restore(); continue; }
        ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = z.y + 10 + i * 13, w = z.w + 60, x = z.x - 30 + (((ventil * (calme ? 0 : 1) * (0.7 + i % 3 * 0.3) + i * 97) % w) + w) % w, l = 20 * f; if (x < z.x + 14 || x > z.x + z.w - 14) continue; ctx.globalAlpha = Math.abs(f) * 0.45; ctx.beginPath(); ctx.moveTo(px(Math.max(z.x + 4, Math.min(z.x + z.w - 4, x - l)), y), py(y, 14)); ctx.lineTo(px(x, y), py(y, 14)); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
    }

    const PATRON = T.patrons ? { automate: "AUTOMATE", colis: "COLIS", chariot: "CHARIOT", coffre: "COFFRE" }[T.patrons[0].nom] : "";
    const VISER = { etiq: "VISEZ LES ÉTIQUETTES", rang: "VISEZ LES CARTONS", rampe: "VISEZ LA RAMPE", charge: "VISEZ LE TROU", get jackpot() { return p.table === "coffre" ? "VISEZ LE TRÉSOR" : p.table !== "rush" ? "RECHARGEZ L'AUTOCLAVE" : s.multi ? "VISEZ LES RAMPES" : "RECHARGEZ LA CAGE"; }, patron: "VISEZ LE " + PATRON, glace: "BRISEZ LA GLACE", ronde: "VISEZ LA LAMPE", aimant: "VISEZ LES AIMANTS", gauche: "LIVREZ À GAUCHE", droite: "LIVREZ À DROITE", manege: "VISEZ LES PLOTS", tour: "LANCEZ LES TOURNIQUETS" };
    if (PATRON === "AUTOMATE") VISER.patron = "VISEZ L'AUTOMATE";
    /* ----- l'afficheur : score, message, chrono ; dessous, les missions et les billes ----- */
    function panneau() {
      if (s.mult > 1) { const n = s.mult, c = TRAINES[n]; texte(ctx, "×" + n, 26, 19, 24, c); for (let i = 0; i < n; i++) poser(bille(), 53 + i * 13, 12, 0.62); if (!(s.combo.n > 1 && s.combo.t > 0)) texte(ctx, s.superT > 0 ? "SUPER" : s.multi ? "JACKPOT " + Math.min(3, s.jack + 1) + "/3" : "BILLES", 73, 25, 9.5, CR); }
      else if (!(s.combo.n > 1 && s.combo.t > 0)) { texte(ctx, "SÉRIE", 11, 12, 9.5, CR, "left"); const k = s.t - s.serieT < RF.serie ? s.serie : 0; texte(ctx, String(k), 101, 12, 12, k ? Y : "rgba(255,251,242,.4)", "right"); for (let i = 0; i < 8; i++) { ctx.fillStyle = i < (k % 8 || (k ? 8 : 0)) ? FETE[Math.floor((k - 1) / 8) % 4] : "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(10 + i * 11.6, 21, 9.5, 7, 2); ctx.fill(); } }
      if (s.combo.n > 1 && s.combo.t > 0) { const x = s.mult > 1 ? 73 : 56; texte(ctx, "COMBO ×" + s.combo.n, x, s.mult > 1 ? 24 : 14, s.mult > 1 ? 9.5 : 14, "#7BE0B0"); ctx.fillStyle = "#7BE0B0"; ctx.beginPath(); ctx.roundRect(10, 28.5, Math.max(2, 92 * Math.min(1, s.combo.t / 3.4)), 2.5, 1.2); ctx.fill(); }
    }
    function afficheur() {
      ctx.fillStyle = "#0D0230"; ctx.fillRect(0, 0, W, HAUT); let q = ctx.createLinearGradient(0, 0, 0, HAUT); q.addColorStop(0, "rgba(255,255,255,.12)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); ctx.fillStyle = q; ctx.fillRect(0, 0, W, HAUT);
      ctx.fillStyle = "#1D0A52"; ctx.beginPath(); ctx.roundRect(4, 3, 104, 30, 5); ctx.roundRect(112, 3, 198, 30, 5); ctx.roundRect(314, 3, 42, 30, 5); ctx.fill();
      panneau();
      const sec = String(Math.min(99, Math.ceil(s.reste))).padStart(2, " "), alerte = s.reste <= 10 && !clos; for (let i = 0; i < 2; i++) chiffre(ctx, 320 + i * 16, 7, 11, 22, sec[i] === " " ? -1 : +sec[i], alerte ? O : s.reussi ? "#7BE0B0" : CR);
      let m, c = Y; const pret = s.billes.some(b => b.pret && !b.auto);
      if (horl < 2.6 && !clos) { m = p.S.vedette.toUpperCase(); c = TRAINES[4]; }
      else if (clos) { m = s.reussi ? "TABLE LIBÉRÉE" : s.panne === "temps écoulé" ? "TEMPS ÉCOULÉ" : "PLUS DE BILLE"; c = s.reussi ? "#7BE0B0" : O; }
      else if (horl - msgT < 1.7) { m = msg; c = msgC; }
      else if (s.serie >= 4 && s.t - s.serieT < RF.serie) { m = "SÉRIE × " + s.serie; c = FETE[Math.floor(s.serie / 4) % 4]; }
      else if (s.billes.some(b => b.lane && b.type)) { const b = s.billes.find(b => b.lane); m = "BILLE " + NOMS_B[b.type]; c = Y; } else if (pret) m = "TENEZ, PUIS RELÂCHEZ"; else if (s.superT > 0) { m = "SUPER JACKPOT : L'ÉTOILE"; c = "#FFD24A"; } else if (s.reussi && !s.multi) { m = "HEURES SUP : ÇA COMPTE"; c = "#7BE0B0"; } else if (s.multi) { m = T.multi.mode === "billes" || p.table === "coffre" ? "MULTIBILLE : LE TROU" : "MULTIBILLE : LES RAMPES"; c = P; }
      else m = Math.floor(horl / 4) % 3 === 2 && s.tilts < RF.tilts ? (tactile ? "SECOUER : ICI (" : "SECOUER : ESPACE (") + (RF.tilts - s.tilts) + ")" : VISER[(p.missions.find((x, i) => s.faits[i] < x[1]) || [""])[0]] || "";
      ctx.save(); ctx.beginPath(); ctx.rect(114, 4, 194, 28); ctx.clip(); ctx.font = "800 15px 'Courier New',monospace"; ctx.fillStyle = c; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(m, 211, 19, 186); ctx.fillStyle = "rgba(18,3,58,.45)"; for (let y = 5; y < 33; y += 2.5) ctx.fillRect(114, y, 194, 0.8); ctx.restore();
      let x = 6; p.missions.forEach(([g, k], i) => { const f = s.faits[i], fini = f >= k, t = (g === "patron" ? PATRON : COURT[g]) + (g === "patron" ? "" : " " + Math.floor(f + 1e-6) + "/" + k), large = p.missions.length > 2 ? 84 : 128; ctx.fillStyle = "rgba(255,251,242,.13)"; ctx.beginPath(); ctx.roundRect(x, 36, large, 13, 6.5); ctx.fill(); const u = Math.min(1, f / k); if (u > 0) { ctx.fillStyle = fini ? "#2E7D5E" : "#6B4AC0"; ctx.beginPath(); ctx.roundRect(x, 36, Math.max(13, large * u), 13, 6.5); ctx.fill(); } ctx.font = "800 9.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.fillStyle = CR; ctx.textAlign = "center"; ctx.fillText((fini ? "✓ " : "") + t, x + large / 2, 43, large - 8); x += large + 5; });
      const nb = Math.max(0, s.stock - (s.billes.length || s.servir ? 1 : 0)); texte(ctx, "+", 300, 42.5, 10, CR, "right"); for (let i = 0; i < 4; i++) { if (i < nb) poser(bille(), 309 + i * 13, 42.5, 0.62); else { ctx.strokeStyle = "rgba(255,251,242,.25)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(309 + i * 13, 42.5, 4.6, 0, 6.3); ctx.stroke(); } }
      if (alerte && s.reste > 0) { ctx.fillStyle = O; ctx.fillRect(314, 33.5, 42 * s.reste / 10, 1.6); }
    }
    function dFiche() {
      ctx.fillStyle = "rgba(12,3,48,.78)"; ctx.fillRect(0, 0, W, H); trait(ctx, 3); ctx.fillStyle = CR; ctx.beginPath(); ctx.roundRect(22, 78, 316, 462, 20); ctx.fill(); ctx.stroke(); texte(ctx, "Le flipper du préparatoire", 180, 106, 19, N);
      const L = [["Deux batteurs", tactile ? "Touchez à gauche, à droite" : "Flèches gauche et droite, ou S et L"], ["Le lanceur", "Tenez un batteur, puis relâchez"], ["La mission", p.franc ? "Bille frappée (cerclée de vert), sans marteler" : "Remplissez-la avant la fin du chrono"], ["Pour scorer plus", "Finir vite, lancer d'adresse, séries de 8"], ["Bille coincée ?", tactile ? "Touchez l'afficheur : 3 secousses" : "Barre d'espace : 3 secousses"]];
      L.forEach(([a, b], i) => { const y = 154 + i * 66; ctx.fillStyle = [O, Y, G, P, V][i]; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(58, y, 23, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.save(); ctx.translate(58, y); ctx.lineCap = "round";
        if (i === 0) { ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-14, 3); ctx.lineTo(-3, 9); ctx.moveTo(14, 3); ctx.lineTo(3, 9); ctx.stroke(); poser(bille(), 0, -6, 0.8); } else if (i === 1) { ctx.lineWidth = 2.4; ctx.beginPath(); for (let j = 0; j < 7; j++) ctx.lineTo(j % 2 ? 6 : -6, 15 - j * 2.6); ctx.stroke(); poser(bille(), 0, -9, 0.8); } else if (i === 2) { ctx.fillStyle = CR; ctx.beginPath(); ctx.roundRect(-10, -13, 20, 26, 3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-1, 5); ctx.lineTo(6, -5); ctx.stroke(); } else if (i === 3) { ctx.fillStyle = CR; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 0); ctx.lineTo(6, 3); ctx.stroke(); } else { ctx.lineWidth = 2.6; ctx.strokeRect(-8, -11, 16, 22); for (const c of [-1, 1]) { ctx.beginPath(); ctx.arc(c * 8, 0, 6, c > 0 ? -0.8 : 2.35, c > 0 ? 0.8 : 3.95); ctx.stroke(); } }
        ctx.restore(); texte(ctx, a, 94, y - 9, 16, N, "left"); ctx.font = "800 12.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.fillStyle = "#4A3A86"; ctx.textAlign = "left"; ctx.fillText(b, 94, y + 11, 232); });
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(70, 484, 220, 40, 20); ctx.fill(); texte(ctx, ficheT < 0.6 ? "…" : tactile ? "Touchez pour jouer" : "Cliquez pour jouer", 180, 505, 16, Y);
    }

    /* ----- l'éclairage : guirlande du dôme et des côtés, couronne du logo, projecteurs. Chaque lampe bat au plus une fois et demie par seconde. ----- */
    const GUIR = []; for (let i = 1; i < 14; i++) { const a = Math.PI * i / 14; GUIR.push([DOME.x + 159 * Math.cos(a), DOME.y - 80 * Math.sin(a) - E, i / 14]); } if (E) for (let i = 0; i < 6; i++) GUIR.push([17, -210 + i * 34, 1.1 + i / 14], [321, -210 + i * 34, -0.1 - i / 14]); for (let i = 0; i < 7; i++) GUIR.push([17, 292 + i * 25 - (i > 1 ? 0 : 6), 1.1 + i / 14], [321, 292 + i * 25 - (i > 1 ? 0 : 6), -0.1 - i / 14]);
    const ROND = rondDe(p); let or = 0, rose = 0;
    function ambiance(dt) {
      const va = (v, but) => v + (but - v) * Math.min(1, dt * 2.2); or = va(or, s.reussi ? 1 : 0); rose = va(rose, s.multi ? 1 : 0);
      if (or > 0.02) { eclairer(AXE, 300, 0, "#FFC94A", or * 0.34, 6); eclairer(AXE, 120 - E, 0, "#7BE0B0", or * 0.22, 4); }
      if (rose > 0.02 && !ALLEGE.cran) for (const c of [-1, 1]) { const a = calme ? 0.6 : 0.6 + 0.5 * Math.sin(horl * 1.5 + c), x = 180 + c * 152, y = HAUT + 15 - S, bx = 180 + c * 152 - c * 330 * Math.sin(a), by = y + 430 * Math.cos(a * 0.7); ctx.save(); ctx.globalCompositeOperation = "lighter"; const q = ctx.createLinearGradient(x, y, bx, by); q.addColorStop(0, c < 0 ? "rgba(236,119,57,.5)" : "rgba(229,120,217,.5)"); q.addColorStop(1, "rgba(120,60,200,0)"); ctx.globalAlpha = rose * 0.8; ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx - 46, by); ctx.lineTo(bx + 46, by); ctx.fill(); ctx.restore(); }   // deux poursuites balaient le plateau
      const f = lueur("tout"); if (f > 0 && !calme && !ALLEGE.cran) { const u = 1 - f; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = f * 0.6; ctx.strokeStyle = ondeC; ctx.lineWidth = 26 * f + 2; ctx.beginPath(); ctx.ellipse(px(onde[0], onde[1]), py(onde[1]), 20 + 300 * u, 18 + 290 * u, 0, 0, 6.3); ctx.stroke(); ctx.restore(); eclairer(onde[0], onde[1], 0, ondeC, f * 0.7, 4.5); }   // onde de lumière : mission, jackpot, multibille
    }
    let onde = [AXE, 250], ondeC = Y; const eclat = (x, y, c, d) => { const v = lueurs.get("tout"); if (v && horl - v.t < 0.5) return; onde = [x, y]; ondeC = c; allumer("tout", d); };
    function guirlande() {
      const cours = s.mult > 1 ? TRAINES[s.mult] : s.reussi ? "#7BE0B0" : th.vif, vit = s.multi || s.reussi ? 7.5 : 3.6, nb = Math.round(12 * avance(s));
      const petite = (x, y, c, a) => { if (!vu(y)) return; const X = px(x, y), Yy = py(y), k = ech(y); ctx.fillStyle = "rgba(10,3,40,.7)"; ctx.beginPath(); ctx.arc(X, Yy, 3.2 * k, 0, 6.3); ctx.fill(); ctx.fillStyle = teinte(c, -0.5 + a); ctx.beginPath(); ctx.arc(X, Yy, 2.3 * k, 0, 6.3); ctx.fill(); if (a > 0.2) eclairer(x, y, 0, c, a * 0.55, 0.3); };
      GUIR.forEach(([x, y, u]) => petite(x, y, cours, calme ? 0.7 : 0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(u * 12.6 - horl * vit)), 2)));
      for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; petite(ROND.x + Math.cos(a) * 45, ROND.y + Math.sin(a) * 45, i < nb ? "#7BE0B0" : Y, i < nb ? 1 : calme ? 0.15 : 0.1 + 0.5 * Math.pow(Math.max(0, Math.sin(i * 0.5236 - horl * 3)), 4)); }     // la couronne se remplit avec la mission
    }

    /* ----- évènements du cœur : étincelles, messages, vibrations ----- */
    const gerbe = (x, y, k, v) => { if (calme) return; for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.4 + Math.random() * 0.8); etincelles.push({ x: px(x, y), y: py(y, 12), vx: Math.cos(a) * w, vy: Math.sin(a) * w - 40, t: 0, c: FETE[i % 5] }); } if (etincelles.length > 90) etincelles.splice(0, etincelles.length - 90); };
    const bulle = (x, y, t, c) => { bulles.push({ x: Math.max(60, Math.min(W - 60, px(x, y))), y: py(y, 20), t: 0, m: t, c: c || Y }); if (bulles.length > 6) bulles.shift(); };
    const son = k => { try { const B = window.PharmacoBilan, [f, type, g] = p.S.son; if (B && B.note) B.note(f * Math.pow(2, g[Math.max(0, Math.min(10, k | 0))] / 12), 0, 0.17, type === "sine" ? 0.13 : type === "triangle" ? 0.11 : 0.05, type); } catch (e) {} }; let gel = 0, dernier = 0; const geler = d => { if (!calme) gel = Math.max(gel, d); };        // micro-arrêt sur les grands moments
    const JOUE = {
      type: e => annoncer("Bille " + NOMS_B[e.v].toLowerCase(), Y), tube: () => { annoncer("Pneumatique", "#8FE0E8"); vib("ok"); for (let i = 0; i < 4; i++) setTimeout(() => { if (!clos) son(i * 2); }, i * 170); }, aimant: () => { vib("tic"); son(1); }, fosse: () => { annoncer("Rampe levée : raté", O); vib("rate"); }, tresor: e => { bulle(e.x, e.y, "Trésor +" + e.v, Y); vib("bravo"); gerbe(e.x, e.y, 26, 200); }, levier: e => { annoncer(e.v ? "Voie de droite" : "Voie de gauche", "#7BE0B0"); vib("ok"); son(2); }, pont: () => {}, plot: e => gerbe(e.x, e.y, 5, 110),
      mou: e => { annoncer(e.v ? "Un seul coup, au bon moment" : "Renvoyez-la d'un batteur", O); bulle(e.x, e.y, e.v ? "Batteur martelé : sans force" : "D'abord un coup de batteur", CR); vib("rate"); },
      choc: e => { gerbe(e.x, e.y, Math.min(8, 2 + e.v), 90); if (horl - tic > 0.09) { tic = horl; vib("tic"); if (e.v < 9) son(e.v - 1); } },
      servie: () => {}, lance: () => vib("coup"),
      filet: () => { annoncer(s.multi ? "Bille sauvée" : "Le filet la rattrape", "#8FC7E8"); vib("ok"); }, perdue: () => { annoncer(s.reussi ? "Bille perdue" : s.stock > 0 ? "Bille perdue" : "Plus de bille", O); vib("rate"); },
      mission: e => { bulle(e.x, e.y, "Mission remplie, +10 s", "#7BE0B0"); vib("ok"); }, reussi: e => { annoncer("Mission accomplie" + (e.v[0] ? " +" + e.v[0] : ""), "#7BE0B0"); if (e.v[1]) bulle(AXE, 300, "Avance et premiers tirs +" + e.v[1], "#7BE0B0"); vib("bravo"); gerbe(AXE, 250, 40, 260); eclat(AXE, 391, "#7BE0B0", 1.1); },
      porte: e => { vib("tic"); gerbe(e.x, e.y, 3, 70); }, bascule: () => vib("tic"), portes: e => { annoncer("Toutes les portes : +" + e.v, "#7BE0B0"); vib("ok"); gerbe(e.x, e.y, 18, 160); }, etiq: e => bulle(e.x, e.y, "Étiquetée +" + e.v, CR), lot: e => { annoncer("Lot étiqueté : +" + e.v); gerbe(e.x, e.y, 20, 170); }, rang: e => { annoncer("Rayon vidé : +" + e.v); vib("ok"); gerbe(e.x, e.y, 20, 170); },
      cible: e => gerbe(e.x, e.y, 5, 110), rampe: e => { eclat(e.x, e.y, "#8FE0E8", 0.7); annoncer("Rampe : +" + e.v, "#8FE0E8"); vib("ok"); }, charge: e => { annoncer("Bille logée, " + e.v[0] + " sur " + e.v[1] + " : +" + e.v[2], P); vib("coup"); son(e.v[0] * 2); }, verrou: e => { if (e.v[0] < e.v[1]) annoncer("Rampe " + e.v[0] + " sur " + e.v[1], P); }, multi: () => { annoncer("Multibille !", P); vib("bravo"); eclat(AXE, 150, P, 1); if (!calme) secousse = 0.25; },
      jackpot: e => { const n = ["", "Jackpot", "Double jackpot", "Triple jackpot"][e.v[1]]; bulle(e.x, e.y, "+" + e.v[0], Y); annoncer(n + " +" + e.v[0], Y); vib("bravo"); gerbe(e.x, e.y, 26, 210); eclat(e.x, e.y, Y, 0.8); son(3 + 2 * e.v[1]); geler(0.045); },
      superOn: () => { annoncer("Super jackpot : l'étoile !", "#FFD24A"); vib("ok"); son(8); }, superOff: () => annoncer("Étoile éteinte", CR),
      super: e => { bulle(e.x, e.y, "+" + e.v, "#FFD24A"); annoncer("Super jackpot +" + e.v, "#FFD24A"); vib("boum"); gerbe(e.x, e.y, 44, 280); eclat(e.x, e.y, "#FFD24A", 1.1); for (let i = 0; i < 4; i++) setTimeout(() => { if (!clos) son(5 + i); }, i * 90); geler(0.05); if (!calme) secousse = 0.2; },
      combo: e => { bulle(e.x, e.y, "Combo ×" + e.v[0] + "  +" + e.v[1], "#7BE0B0"); vib("ok"); son(e.v[0]); }, filetfin: () => annoncer("Filet retiré : gardez-les", O), finmulti: () => annoncer("Fin de la multibille", CR), cafe: e => { bulle(e.x, e.y, "Pause café, +6 s", CR); vib("ok"); }, puits: () => vib("tic"), sort: () => vib("tic"),
      coup: e => { bulle(e.x, e.y, "+" + e.v, Y); gerbe(e.x, e.y, 8, 140); vib("coup"); }, abattu: e => { eclat(e.x, e.y, O, 0.8); bulle(e.x, e.y, "Abattu ! +" + e.v, Y); vib("boum"); geler(0.045); gerbe(e.x, e.y, 34, 230); if (!calme) secousse = 0.25; }, dedouble: () => annoncer("Il se dédouble !", O),
      fele: e => gerbe(e.x, e.y, 5, 90), brise: e => { bulle(e.x, e.y, "Dégivré +" + e.v, "#E4F5FF"); gerbe(e.x, e.y, 14, 150); vib("ok"); }, ronde: e => { bulle(e.x, e.y, "Vu ! +" + e.v, Y); vib("ok"); gerbe(e.x, e.y, 10, 130); },
      voie: () => {}, adresse: e => { bulle(e.x, e.y, "Lancer d'adresse +" + e.v, O); vib("ok"); }, voies: () => annoncer("Filet retendu", "#8FC7E8"), secours: () => { annoncer("Bille de secours !", "#7BE0B0"); vib("bravo"); }, clapet: () => { annoncer("Clapet : renvoyée", "#7BE0B0"); vib("coup"); }, tilt: e => annoncer("Secousse, reste " + e.v, O), pousse: () => { annoncer("Petite secousse", "#8FC7E8"); vib("coup"); if (!calme) secousse = Math.max(secousse, 0.16); }, lache: () => { annoncer("Le batteur se relâche", "#8FC7E8"); vib("tic"); }, serie: e => { bulle(e.x, e.y, "Série × " + e.v[0] + " : +" + e.v[1], P); vib("ok"); son(Math.floor(e.v[0] / 8) + 2); }, releve: () => vib("tic"), tour: () => vib("tic"),
    };

    // Moteur sonore commun de la salle (arcade/son.js) : facultatif, et muet tant que la borne porte « attente » dans arcade/sons.js.
    const NOMS_S = { plot: "cible", etiq: "cible", cible: "cible", fele: "cible", brise: "cible", ronde: "cible", levier: "cible", coup: "cible", rampe: "rampe", tube: "rampe", mission: "mission", reussi: "mission", jackpot: "jackpot", tresor: "jackpot", super: "superjackpot", multi: "multibille", abattu: "patron", perdue: "perdue", charge: "loge", verrou: "loge", superOn: "etoile", portes: "prime", lot: "prime", rang: "prime", adresse: "prime", serie: "prime", porte: "bascule", releve: "bascule", pont: "bascule", fosse: "puits", pousse: "secousse", filetfin: "finmulti" }; for (const k of ["lance", "servie", "puits", "sort", "tour", "bascule", "aimant", "tilt", "filet", "voies", "combo", "cafe", "secours", "clapet", "dedouble", "finmulti"]) NOMS_S[k] = k;
    const FORCES = { batteur: 0.4, bande: 0.4, cible: 0.6, bumper: 0.7, jackpot: 0.9, multibille: 1, patron: 1 };
    // Série éteinte : rien plutôt que zéro, qui ferait retomber la musique d'un coup au lieu de la laisser redescendre.
    const sonner = (nom, x) => { if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(nom, { combo: s.serie && s.t - s.serieT < RF.serie ? s.serie : undefined, force: FORCES[nom] || 0.6, cote: Math.max(-1, Math.min(1, (x - AXE) / 159)) }); };
    let levG = false, levD = false, alerte = false;
    function sons() {
      if (!window.PharmacoArcadeSon) return; const lancer = s.billes.some(b => b.pret);
      if (s.g && !levG && !lancer) sonner("batteur", 60); if (s.d && !levD && !lancer) sonner("batteur", 278); levG = s.g; levD = s.d;
      for (const e of s.evts) { const k = e.k !== "choc" ? NOMS_S[e.k] : s.tapeT.some(v => s.t - v < 0.05) ? "bumper" : s.frondeT.some(v => s.t - v < 0.05) ? "bande" : ""; if (k) sonner(k, e.x); }
      if (!alerte && !s.reussi && !s.fini && s.reste < 10) { alerte = true; sonner("danger", AXE); }
      PharmacoArcadeSon.etat({ chrono: s.fini || s.reussi ? 99 : s.reste });
    }

    // Une bille hors de l'image (multibille sur deux étages) : un repère au bord, à son aplomb.
    function reperes() {
      for (const b of s.billes) if (!b.lane && !b.bloquee) { const [x, y] = ecran(px(b.x, b.y), py(b.y)), h = y < HAUT + 2; if (!h && y < BANDE + 6) continue; const Yy = h ? HAUT + 20 : BANDE - 20, c = h ? -1 : 1; ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, Yy + c * 15); ctx.lineTo(x - 7, Yy + c * 6); ctx.lineTo(x + 7, Yy + c * 6); ctx.closePath(); ctx.fill(); ctx.stroke(); poser(bille(), x, Yy, 0.7); }
    }
    const calque = c => { if (!S) return ctx.drawImage(c, 0, 0, W, H); const k = c.width / W, y = Math.max(0, Math.floor((S + cam) * k)), h = Math.min(c.height - y, Math.ceil(H * k) + 1); ctx.drawImage(c, 0, y, c.width, h, 0, y / k - S, W, h / k); };
    let pleine = 0, posee = -1;
    const nuit = T.theme === 7 ? toile(90, 155) : null;
    function dessiner(dt) {
      const rm = DEFINITION[ALLEGE.cran]; if (cv.width !== posee) pleine = cv.width;                  // définition voulue par le socle, relue après un changement de taille
      const vise = Math.min(pleine, Math.round(W * rm)); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise;
      const r = cv.width / W;
      if (!LOGO.complete && horl < 0.8 && !decor) { ctx.fillStyle = th.sol[0]; ctx.fillRect(0, 0, W, H); return; }        // le logo arrive : le décor, long à peindre, ne l'est qu'une fois
      if (logoOk() !== logoVu) { logoVu = logoOk(); rDecor = 0; for (const k in sprites) delete sprites[k]; }
      if (r !== rDecor) { decor = peindre(p, s, r, logoVu ? LOGO : null); rDecor = r; imgs = cumul = 0; avant = 0; chauffe = 1.2; }
      ctx.fillStyle = th.sol[0]; ctx.fillRect(0, 0, W, H);                      // fond plein à chaque image : un décor purgé par le navigateur ne laisse pas de traînées
      ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 70) * secousse * 12, Math.cos(horl * 61) * secousse * 8);
      if (S) {                                                                 // la caméra suit la bille la plus basse, un peu en avance sur elle
        let v = null; for (const b of s.billes) if (!b.bloquee && (!v || b.y > v.y)) v = b;
        const but = v ? Math.max(-S, Math.min(0, py(v.y + (v.lane ? 0 : Math.max(-60, Math.min(60, v.vy * 0.12)))) - HAUT - 265)) : 0;
        cam += (but - cam) * (1 - Math.exp(-dt * (s.mult > 1 ? (but > cam ? 7 : 2.6) : 6)));
        ctx.save(); const z = zoom(), k = cv.width / W; if (ALLEGE.cran) cam = Math.round(cam * k) / k; ctx.translate(180, HAUT); ctx.scale(z, z); ctx.translate(-180, -HAUT - cam);
      }
      calque(decor.fond);
      ambiance(dt); zones(dt); if (T.carrousel && vu(T.carrousel.y)) dCarrousel(); if (T.puits) dAimants(); lampes(dt); verrou(); if (T.pont) dPont(); if (!nuit) guirlande(); lanceur();
      const L = [];
      T.bouchons.forEach((o, i) => { const c = [O, G, P, Y][(i + T.theme) % 4], u = lueur("b" + i), k = ech(o[1]);
        eclairer(o[0], o[1] + 6, 0, s.mult > 1 ? TRAINES[s.mult] : c, u * 0.95, 2.6 * o[2] / 18); if (u > 0 && !calme) { ctx.globalAlpha = u * 0.8; ctx.strokeStyle = teinte(c, 0.4); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(px(o[0], o[1]), py(o[1]), (o[2] + 6 + 26 * (1 - u)) * k, (o[2] + 6 + 26 * (1 - u)) * k * 0.9, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
        L.push([o[1], () => { const x = px(o[0], o[1]), y = py(o[1], 6) + u * 2.5, e = k * (1 + u * 0.06); poser(bouchonImg(o[2], c), x, y, e); ctx.save(); ctx.translate(x, y - 10.5 * e); ctx.scale(1, 0.9); if (!calme) ctx.rotate(u * u * (i % 2 ? -1.6 : 1.6)); poser(disqueImg(o[2]), 0, 0, e); ctx.restore(); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(x - o[2] * 0.3 * e, y - (10.5 + o[2] * 0.42) * e, o[2] * 0.3 * e, o[2] * 0.11 * e, -0.5, 0, 6.3); ctx.fill(); LAMPES.push(o[0], o[1], c, u * 0.75, 1.2); }]); });
      M.plots.filter(o => o[2] > 2).forEach(o => L.push([o[1], () => { ombre(o[0], o[1], 6, 3, 4, 0.4); for (let z = 0; z < 13; z += 2) ellipse(ctx, o[0], o[1], z, o[2], "#B8482A"); ellipse(ctx, o[0], o[1], 13, o[2], "#FFF3DE"); ellipse(ctx, o[0], o[1], 13.6, o[2] * 0.45, "#A9A4BD"); }]));
      if (T.glace) T.glace.forEach((o, i) => { if (s.glace[i]) L.push([o[1], () => poser(glaceImg(o[2], s.glace[i]), px(o[0], o[1]), py(o[1], 6), ech(o[1]))]); });
      M.etiq.forEach((m, i) => L.push([Math.max(m.y1, m.y2), () => barre(m, 15 - lueur("e" + i) * 4, T.ronde ? (i === s.ronde ? Y : "#5E5878") : s.etiq[i] ? G : CR)]));
      M.leviers.forEach(m => L.push([Math.max(m.y1, m.y2), () => barre(m, 17, s.t - s.levT < 0.3 ? "#FFF6CF" : "#7BE0B0")]));
      M.rangs.forEach((Q, i) => Q.forEach((m, j) => { const v = hautR[i][j] += ((s.rangs[i][j] ? 1 : 0) - hautR[i][j]) * Math.min(1, dt * 14); L.push([Math.max(m.y1, m.y2), () => barre(m, 17 * v, ["#D9A25C", "#E8BC7C", "#C98B4E"][j % 3], true)]); }));
      M.battants.forEach((m, i) => L.push([Math.max(m.y1, m.y2), () => dBattant(i)])); M.bascules.forEach((m, i) => L.push([m.y + 4, () => dBascule(i)]));
      s.patrons.forEach(q => L.push([q.y + q.h / 2, () => dPatron(q)])); s.tourn.forEach((_, i) => L.push([T.tourn[i][1], () => dTourn(i)]));
      M.frondes.forEach(f => L.push([400, () => dFronde(f.i)])); s.bat.forEach(b => L.push([b.y + 8, () => dBatteur(b)]));
      s.billes.forEach(b => { if (!b.rampe) L.push([b.bloquee || b.puits ? 0 : b.y + 1, () => dBille(b)]); });
      L.sort((a, b) => a[0] - b[0]); for (const v of L) if (vu(v[0])) v[1]();
      if (decor.piste) { calque(decor.piste); s.billes.forEach(b => { if (b.rampe) dBille(b); }); calque(decor.rails); if (T.aiguille) dAiguille(); }
      if (TUBE) tube();
      if (nuit) {                                                              // la nuit : une lumière suit chaque bille
        const g = nuit.getContext("2d"), e = 0.25; g.setTransform(e, 0, 0, e, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(3,2,22,.68)"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out";
        const trou = (x, y, R0, a) => { const q = g.createRadialGradient(x, y, R0 * 0.15, x, y, R0); q.addColorStop(0, "rgba(0,0,0," + a + ")"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - R0, y - R0, 2 * R0, 2 * R0); };
        s.billes.forEach(b => trou(px(b.x, b.y), py(b.y), 105, 1)); trou(180, py(490), 120, 0.75); const m = M.etiq[s.ronde]; trou(px((m.x1 + m.x2) / 2, m.y1), py((m.y1 + m.y2) / 2), 60, 0.9); trou(px(300, 260), py(262), 50, 0.5); T.bouchons.forEach((o, i) => { const u = lueur("b" + i); if (u > 0) trou(px(o[0], o[1]), py(o[1]), 110, u); }); if (or > 0.02) trou(180, 300, 330, or * 0.5); ctx.drawImage(nuit, 0, 0, W, H); guirlande();
      }
      for (let i = 0; i < LAMPES.length; i += 5) eclairer(LAMPES[i], LAMPES[i + 1], 6, LAMPES[i + 2], LAMPES[i + 3], LAMPES[i + 4]);
      for (const e of etincelles) { ctx.globalAlpha = Math.max(0, 1 - e.t / 0.5); ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(e.x, e.y, 2.2, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1; if (S) { ctx.restore(); if (cam < -2) { const k = decor.fond.width / W; ctx.drawImage(decor.fond, 0, (S + BANDE) * k, decor.fond.width, (H - BANDE) * k, 0, BANDE, W, H - BANDE); } reperes(); }
      if (!calme && !ALLEGE.cran) { const q = ctx.createLinearGradient(40, 60, 250, 420); q.addColorStop(0.28, "rgba(255,255,255,0)"); q.addColorStop(0.36, "rgba(255,255,255,.06)"); q.addColorStop(0.47, "rgba(255,255,255,.02)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); ctx.fillStyle = q; ctx.fillRect(0, HAUT, W, H - HAUT); }   // reflet de la vitre
      ctx.lineJoin = "round"; for (const b of bulles) { const u = b.t / 1.1; ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 6, [bx, by] = ecran(b.x, b.y), x = Math.max(m, Math.min(W - m, bx)), y = Math.max(HAUT + 12, Math.min(H - 30, by) - 14 - (calme ? 0 : u * 24)); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 4.5; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); }
      ctx.globalAlpha = 1;
      if (!fiche && !clos && s.billes.some(b => b.pret && !b.auto) && s.charge === 0) { ctx.fillStyle = "rgba(18,3,58,.88)"; ctx.beginPath(); ctx.roundRect(56, py(330) - 24, 238, 48, 16); ctx.fill(); texte(ctx, p.S.haut ? "Tenez, puis relâchez : la bille tombe" : "Tenez, puis relâchez : la bille part", 175, py(330) - 8, 12.5, Y); texte(ctx, tactile ? "touche de droite, ou de gauche" : "flèche droite, ou gauche", 175, py(330) + 10, 11.5, CR); }
      if (clos) { const u = calme ? 1 : Math.min(1, tFin / 0.25); ctx.globalAlpha = u; ctx.fillStyle = "rgba(18,3,58,.9)"; ctx.beginPath(); ctx.roundRect(50, 270, 260, 74, 20); ctx.fill(); ctx.strokeStyle = s.reussi ? "#7BE0B0" : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, s.reussi ? "Table libérée !" : s.panne === "temps écoulé" ? "Temps écoulé" : "Plus de bille", 180, 298, 22, s.reussi ? "#7BE0B0" : O); texte(ctx, s.reussi ? "Mission conforme" : "Mission à " + Math.round(100 * avance(s)) + " %", 180, 324, 13, CR); ctx.globalAlpha = 1; }
      ctx.restore(); dTouches(dt); afficheur(); if (fiche) dFiche();
    }
    function finir() {
      clos = true; sonner("fin", AXE); lache(); mem.reserve = reserveApres(s); vib(s.reussi ? "bravo" : "fin"); const st = s.st, pl = (k, a, b) => k + " " + (k > 1 ? b : a), d = [];
      if (!s.reussi) d.push(s.panne === "temps écoulé" ? "temps écoulé" : "plus de bille", "mission à " + Math.round(100 * avance(s)) + " %"); else d.push("mission remplie");
      if (st.rampes) d.push(pl(st.rampes, "rampe", "rampes")); if (st.multibilles) d.push(pl(st.multibilles, "multibille", "multibilles")); if (st.jackpots) d.push(pl(st.jackpots, "jackpot", "jackpots")); if (st.patrons) d.push("patron abattu"); if (st.serie > 2) d.push("série de " + st.serie); if (mem.reserve) d.push(pl(mem.reserve, "bille de secours gardée", "billes de secours gardées"));
      const t = d.join(", "); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, 1500);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins. Si l'image n'y gagne rien (téléphone bridé à 30 images
    // par seconde pour économiser sa batterie), le cran est rendu et l'on n'y touche plus. Le décor à peindre et l'onglet masqué ne comptent pas.
    let avant = 0, imgs = 0, cumul = 0, avantCran = 0, chauffe = 0;          // chauffe : la première seconde prépare les petites images, elle ne compte pas
    const cadence = d => {
      if (ALLEGE.fige || !decor || clos || d > 0.5 || document.hidden) { imgs = cumul = 0; return; }
      if (chauffe > 0) { chauffe -= d; return; }
      imgs++; cumul += d; if (cumul < 2) return;
      const ips = imgs / cumul; imgs = cumul = 0;
      if (avantCran && ips < avantCran * 1.12) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; }
      avantCran = 0; if (ips >= 40) return;
      if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true;
    };
    const arret = boucle(borne => {
      // Temps réel, et non le pas borné à 50 ms de la boucle commune : sous 20 images par seconde, la partie ralentirait.
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : borne, dt = d > 0.5 ? borne : d; avant = ici; cadence(d);
      horl += dt; secousse -= dt;
      if (fiche) ficheT += dt; else if (!clos && decor) {
        if (gel > 0) gel -= dt; else pas(s, dt);
        const sec = Math.ceil(s.reste); if (sec <= 5 && sec > 0 && sec !== dernier) { dernier = sec; try { if (window.PharmacoBilan) PharmacoBilan.coeur(); } catch (e) {} }
        s.tapeT.forEach((v, i) => { if (s.t - v < 0.05) allumer("b" + i, 0.28); }); s.frondeT.forEach((v, i) => { if (s.t - v < 0.05) allumer("fr" + i, 0.22); }); s.etiqT.forEach((v, i) => { if (s.t - v < 0.05) allumer("e" + i, 0.25); });
        sons(); s.evts.sort((a, b) => (a.k === "reussi") - (b.k === "reussi")); for (const e of s.evts) if (JOUE[e.k]) JOUE[e.k](e); s.evts.length = 0;
        const v = score(s); if (v !== dit) { dit = v; if (opt.onScore) try { opt.onScore(v); } catch (e) {} }
        if (s.fini) finir();
      } else tFin += dt;
      for (const e of etincelles) { e.t += dt; e.vy += 420 * dt; e.x += e.vx * dt; e.y += e.vy * dt; } while (etincelles.length && etincelles[0].t > 0.5) etincelles.shift();
      for (const b of bulles) b.t += dt; while (bulles.length && bulles[0].t > 1.1) bulles.shift();
      if (trainee.size > 8) for (const b of trainee.keys()) if (!s.billes.includes(b)) trainee.delete(b);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.vue = () => [cam, S, ecran, px, py, TOUCHES, BANDE]; stop.partie = s; stop.allege = ALLEGE;                                                            // pour le banc d'essai seulement
    return stop;
  }

  /* ================= Les règles illustrées, une ou plusieurs cartes par niveau (contrat : regles(n)) =================
     Scènes de 160 x 120, en boucle, qui ne dépendent que du temps s. À s = 1,2 l'effet du geste est à l'image. */
  const SCENES = (() => {
    const VERT = "#2E9B6B", va = (s, a, b) => Math.max(0, Math.min(1, (s - a) / (b - a))), doux = u => u * u * (3 - 2 * u), mel = (a, b, u) => a + (b - a) * u;
    // Point à la fraction u d'une ligne brisée, lissée.
    const sur = (P, u) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = u * L[L.length - 1]; let i = 1; while (i < L.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [mel(P[i - 1][0], P[i][0], k), mel(P[i - 1][1], P[i][1], k)]; };
    const arcs = (P, k) => { k = k || 10; const R = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const u = j / k, f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u); R.push([f(0), f(1)]); } } R.push(P[P.length - 1]); return R; };
    const rond = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
    const ligne = (g, P, c, l, tirets) => { g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = "round"; g.setLineDash(tirets || []); g.beginPath(); P.forEach(v => g.lineTo(v[0], v[1])); g.stroke(); g.setLineDash([]); };
    const FONDS = {}, fond = (G0, th) => { G0.fillStyle = th.sol[1]; G0.fillRect(0, 0, 160, 120); const cle = th.sol[0]; if (!FONDS[cle]) { FONDS[cle] = toile(160, 120); degrade(FONDS[cle].getContext("2d"), th); } G0.drawImage(FONDS[cle], 0, 0, 160, 120); };          // peint une fois par table ; l'aplat reste si l'image se perd
    const degrade = (g, th) => { let q = g.createLinearGradient(0, 0, 0, 120); q.addColorStop(0, teinte(th.sol[1], 0.08)); q.addColorStop(1, th.sol[0]); g.fillStyle = q; g.fillRect(0, 0, 160, 120); q = g.createRadialGradient(70, 30, 5, 80, 60, 110); q.addColorStop(0, "rgba(255,255,255,.22)"); q.addColorStop(1, "rgba(5,0,25,.32)"); g.fillStyle = q; g.fillRect(0, 0, 160, 120); };
    const etage = (g, y) => { g.fillStyle = "rgba(255,255,255,.17)"; g.fillRect(0, 0, 160, y); g.fillStyle = "rgba(4,0,20,.42)"; g.fillRect(0, y, 160, 9); g.fillStyle = "#FFFBF2"; g.fillRect(0, y - 2.5, 160, 2.5); };
    const bille = (g, x, y, vert, r) => { r = r || 8; rond(g, x + 3, y + 5, r, "rgba(4,0,20,.35)"); const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.5, x, y, r); q.addColorStop(0, "#FFFFFF"); q.addColorStop(0.35, "#E4E1EE"); q.addColorStop(0.75, "#8B85A3"); q.addColorStop(1, "#2B2542"); rond(g, x, y, r, q); if (vert) { g.strokeStyle = "#7BE0B0"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, r + 2.8, 0, 6.3); g.stroke(); } };
    const trajet = (g, P) => { ligne(g, P, "rgba(255,255,255,.75)", 2, [1, 6]); };
    const doigt = (g, x, y, a) => { if (a > 0) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10 + 6 * a, 0, 6.3); g.stroke(); } rond(g, x + 1.5, y + 3 * (1 - a) + 1, 12 - 3 * a, "rgba(4,0,20,.35)"); g.fillStyle = "#FFFBF2"; g.strokeStyle = "#7B4FD0"; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 2 * (1 - a), 12 - 3 * a, 0, 6.3); g.fill(); g.stroke(); };
    // Un batteur, comme sur la table : flanc sombre, bord crème, dessus de couleur. a : 0 au repos, 1 levé.
    const batteur = (g, x, y, sens, a, l, c) => { l = l || 38; c = c || O; const w = mel(0.5, -0.5, a), X = x + sens * Math.cos(w) * l, Yy = y + Math.sin(w) * l; const f = (d, r1, r2, coul) => { g.fillStyle = g.strokeStyle = coul; const n = 10; g.beginPath(); const A = Math.atan2(Yy - y, X - x) + Math.PI / 2; for (let i = 0; i <= n; i++) { const t = A + Math.PI * i / n; g.lineTo(x + Math.cos(t) * r1, y + d + Math.sin(t) * r1); } for (let i = 0; i <= n; i++) { const t = A + Math.PI + Math.PI * i / n; g.lineTo(X + Math.cos(t) * r2, Yy + d + Math.sin(t) * r2); } g.fill(); }; f(9, 8, 5.5, "rgba(4,0,20,.3)"); f(5, 8, 5.5, "#3A1B12"); f(0, 8, 5.5, "#FFF3DE"); f(0, 5.6, 3.4, c); rond(g, x, y, 3, "#E4E1EE"); return [X, Yy]; };
    const deux = (g, a, b) => { batteur(g, 36, 88, 1, a); batteur(g, 124, 88, -1, b); };
    const plaque = (g, x, y, w, h, c) => { g.fillStyle = "rgba(4,0,20,.35)"; g.fillRect(x + 3, y + 4, w, h + 3); g.fillStyle = teinte(c, -0.45); g.beginPath(); g.roundRect(x, y, w, h + 5, 2.5); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 2.5); g.fill(); };
    const carton = (g, x, y, a, w) => { w = w || 30; g.fillStyle = "rgba(5,0,20,.6)"; g.fillRect(x - w / 2, y + 14, w, 4); if (a < 1) { const h = 20 * (1 - a), Yy = y + 16 - h; g.fillStyle = "#9C6232"; g.fillRect(x - w / 2, Yy, w, h); g.fillStyle = "#E8BC7C"; g.fillRect(x - w / 2, Yy - 5, w, 6); g.fillStyle = "#F4DDB0"; g.fillRect(x - 3, Yy - 5, 6, h + 5); } };
    const mur = (g, x, th) => { g.fillStyle = "rgba(4,0,20,.35)"; g.fillRect(x + 6, 0, 6, 120); g.fillStyle = teinte(th.mur, -0.45); g.fillRect(x, 0, 8, 120); g.fillStyle = th.mur; g.fillRect(x, 0, 4, 120); };
    const signe = (g, x, y, bon, a) => { a = a === undefined ? 1 : a; if (a <= 0) return; const r = 12 * (0.6 + 0.4 * a); rond(g, x, y, r + 2, "#FFFBF2"); rond(g, x, y, r, bon ? VERT : "#C7362B"); g.save(); g.translate(x, y); g.scale(r / 12, r / 12); ligne(g, bon ? [[-5, 0], [-1.5, 4.5], [6, -4.5]] : [[-4.5, -4.5], [4.5, 4.5]], "#FFFFFF", 3.4); if (!bon) ligne(g, [[4.5, -4.5], [-4.5, 4.5]], "#FFFFFF", 3.4); g.restore(); };
    const choc = (g, x, y, u, c) => { if (u <= 0 || u >= 1) return; for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r = 8 + 16 * u; ligne(g, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * (r + 6 * (1 - u)), y + Math.sin(a) * (r + 6 * (1 - u))]], c || Y, 3 * (1 - u) + 0.5); } };
    const rampe = (g, P, th, l) => { l = l || 20; ligne(g, P.map(v => [v[0] + 5, v[1] + 8]), "rgba(4,0,20,.3)", l); ligne(g, P, th.vif, l + 3); ligne(g, P, teinte(th.sol[1], 0.55), l - 2); };
    const fleche = (g, x, y, ang, c, k) => { g.save(); g.translate(x, y); g.rotate(ang); g.scale(k || 1, k || 1); g.fillStyle = c; g.strokeStyle = "rgba(20,5,60,.6)"; g.lineWidth = 1; g.beginPath(); [[0, -10], [8, 1], [3.5, 1], [3.5, 9], [-3.5, 9], [-3.5, 1], [-8, 1]].forEach(v => g.lineTo(v[0], v[1])); g.closePath(); g.fill(); g.stroke(); g.restore(); };
    const jauge = (g, x, y, l, u) => { g.fillStyle = "rgba(10,3,40,.85)"; g.beginPath(); g.roundRect(x - l / 2 - 2, y - 2, l + 4, 9, 4.5); g.fill(); if (u > 0) { g.fillStyle = u <= 0.5 ? O : "#7BE0B0"; g.beginPath(); g.roundRect(x - l / 2, y, Math.max(5, l * u), 5, 2.5); g.fill(); } };
    const boite = (g, x, y, w, h, z, dessus, face, bord) => { g.fillStyle = "rgba(4,0,20,.35)"; g.fillRect(x - w / 2 + 6, y + 6, w, h + z); g.lineWidth = 1.8; g.lineJoin = "round"; g.strokeStyle = bord; g.fillStyle = face; g.beginPath(); g.rect(x - w / 2, y + h, w, z); g.fill(); g.stroke(); g.fillStyle = dessus; g.beginPath(); g.rect(x - w / 2, y, w, h); g.fill(); g.stroke(); };
    const robot = (g, x, y, touche) => { boite(g, x, y, 52, 24, 13, "#C5D2E6", "#6E85AB", "#17233A"); g.fillStyle = "#17233A"; g.beginPath(); g.roundRect(x - 19, y + 4, 38, 15, 5); g.fill(); for (const c of [-9, 9]) rond(g, x + c, y + 11.5, touche ? 3 : 4.5, touche ? R : "#7BE0B0"); for (let i = -2; i < 3; i++) g.fillRect(x + i * 8 - 2, y + 27, 4, 7); };
    const chariot = (g, x, y) => { boite(g, x, y, 54, 14, 7, "#9FA6B5", "#5A6070", "#1D2029"); for (const c of [-18, 18]) rond(g, x + c, y + 24, 4.5, "#1D2029"); [[-17, O], [0, G], [17, P]].forEach(([d, c]) => { g.fillStyle = teinte(c, -0.35); g.fillRect(x + d - 7, y - 2, 14, 13); g.fillStyle = c; g.fillRect(x + d - 7, y - 9, 14, 8); g.fillStyle = CR; g.fillRect(x + d - 4, y + 2, 8, 5); }); };
    const colis = (g, x, y, k) => { boite(g, x, y, 60 * k, 26 * k, 16 * k, "#D9A25C", "#A86E30", "#4A2608"); g.fillStyle = "#F4DDB0"; g.fillRect(x - 5 * k, y + 1, 10 * k, 42 * k - 2); for (const c of [-1, 1]) rond(g, x + c * 16 * k, y + 33 * k, 3.4 * k, "#4A2608"); };
    const trou = (g, x, y, r) => { rond(g, x, y, r + 4, "#E9E4F2"); rond(g, x, y, r + 1.5, "#7C7690"); rond(g, x, y, r, "#050010"); };
    const flacon = (g, x, y, etat) => { g.fillStyle = "rgba(4,10,50,.3)"; g.beginPath(); g.ellipse(x + 5, y + 17, 23, 13, 0, 0, 6.3); g.fill(); g.fillStyle = O; g.beginPath(); g.roundRect(x - 7, y - 10, 14, 22, 3); g.fill(); g.fillStyle = "#FFFFFF"; g.fillRect(x - 5, y - 16, 10, 6); g.fillRect(x - 7, y - 2, 14, 7); g.fillStyle = "rgba(200,235,255,.55)"; g.strokeStyle = "#FFFFFF"; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(x + Math.cos(i * 0.898 + 0.3) * 23, y + Math.sin(i * 0.898 + 0.3) * 22); g.closePath(); g.fill(); g.stroke(); if (etat) ligne(g, [[x - 19, y - 8], [x - 5, y - 2], [x - 9, y + 10], [x - 5, y - 2], [x + 8, y - 9], [x + 19, y - 1]], "#1F5E95", 2.6); };

    return {
      lancer: (g, s, th) => { s %= 2.8; fond(g, th); const t = va(s, 0.25, 0.95) * (s < 1 ? 1 : 0), P = arcs([[133, 88], [133, 40], [118, 16], [84, 12], [46, 30], [34, 62]]), u = s < 1 ? 0 : doux(va(s, 1, 2.3)), y = 88 + 12 * t;
        g.fillStyle = "rgba(8,2,30,.45)"; g.fillRect(119, 26, 28, 94); ligne(g, [[119, 40], [119, 120]], th.mur, 4); ligne(g, [[147, 24], [147, 120]], th.mur, 4); trajet(g, P);
        const ress = [], h = u > 0 ? 100 : y + 11; for (let i = 0; i <= 8; i++) ress.push([133 + (i % 2 ? 8 : -8), mel(h, 120, i / 8)]); ligne(g, ress, "#D9D5E6", 2.6); g.fillStyle = O; g.beginPath(); g.roundRect(122, h - 4, 22, 6, 3); g.fill();
        const b = u > 0 ? sur(P, u) : [133, y]; bille(g, b[0], b[1]); doigt(g, 56, 84, s > 0.25 && s < 1 ? 1 : 0); if (s >= 0.25 && s < 1) { g.strokeStyle = Y; g.lineWidth = 4; g.beginPath(); g.arc(56, 84, 19, -1.57, -1.57 + 6.28 * t); g.stroke(); } else if (s >= 1 && s < 1.8) fleche(g, 56, 56, 0, "#FFFBF2", 1.1); },
      frapper: (g, s, th) => { s %= 3.6; const d = s >= 1.8, u = s % 1.8, m = v => d ? 160 - v : v; fond(g, th); g.fillStyle = "rgba(255,255,255," + (u > 0.75 && u < 1.35 ? 0.2 : 0.05) + ")"; g.fillRect(d ? 80 : 0, 0, 80, 120); ligne(g, [[80, 4], [80, 116]], "rgba(255,255,255,.4)", 1.5, [4, 5]);
        const a = va(u, 0.75, 0.82) * (1 - va(u, 1.35, 1.5)); deux(g, d ? 0 : a, d ? a : 0); const M = [[62, 82], [104, 14]].map(v => [m(v[0]), v[1]]), b = u < 0.78 ? [m(mel(40, 62, u / 0.78)), mel(14, 86, (u / 0.78) ** 2)] : sur(M, va(u, 0.78, 1.5)); trajet(g, M); bille(g, b[0], b[1]); doigt(g, m(24), 60, u > 0.72 && u < 1.35 ? 1 : 0); },
      franc: (g, s, th) => { s %= 2.4; fond(g, th); g.fillStyle = "rgba(4,0,20,.35)"; g.fillRect(80, 0, 80, 120); ligne(g, [[80, 0], [80, 120]], "#FFFBF2", 2.5); const a = va(s, 0.7, 0.77) * (1 - va(s, 1.3, 1.45)), k = Math.sin(s * 5.236 * 4) > 0 ? 1 : 0; batteur(g, 14, 86, 1, a, 34); batteur(g, 96, 86, 1, k * 0.35, 34, "#8B85A3");
        const b = s < 0.72 ? [38, mel(8, 86, (s / 0.72) ** 2)] : [mel(38, 62, va(s, 0.72, 1.6)), mel(82, 6, va(s, 0.72, 1.6))]; bille(g, b[0], b[1], s > 0.72); bille(g, 122, 60 + 12 * Math.abs(Math.sin(s * 5.236)), false); doigt(g, 20, 60, s > 0.68 && s < 1.3 ? 1 : 0); doigt(g, 98, 60, k); for (let i = 0; i < 3; i++) ligne(g, [[84 + i * 14, 38 - (i === 1 ? 4 : 0)], [86 + i * 12, 44 - (i === 1 ? 3 : 0)]], "#FFFBF2", 2.4); signe(g, 18, 18, true); signe(g, 142, 18, false); },
      etiquettes: (g, s, th) => { s %= 2.6; fond(g, th); mur(g, 0, th); const c = s > 0.95, A = [[112, 104], [22, 44]], B = [[22, 44], [92, 14]]; plaque(g, 5, 26, 9, 34, c ? "#3E9B76" : "#FFFFFF"); plaque(g, 5, 76, 9, 34, "#FFFFFF"); trajet(g, A); if (!c) fleche(g, 34, 28, -1.57, Y); const b = c ? sur(B, doux(va(s, 0.95, 2.4))) : sur(A, va(s, 0.2, 0.95)); batteur(g, 150, 108, -1, s < 0.6 ? 1 : 0, 34); bille(g, b[0], b[1], true); choc(g, 18, 44, va(s, 0.95, 1.5)); if (c) signe(g, 48, 72, true, va(s, 0.95, 1.1)); },
      rayon: (g, s, th) => { s %= 3; fond(g, th); const T = [0.3, 0.62, 0.93], X = [36, 80, 124], P = [[14, 100], [36, 46], [58, 84], [80, 46], [102, 84], [124, 46], [150, 104]], Q = [0, 0.3, 0.46, 0.62, 0.78, 0.93, 1.7]; g.fillStyle = "rgba(4,0,20,.3)"; g.fillRect(14, 38, 132, 7); X.forEach((x, i) => carton(g, x, 20, va(s, T[i], T[i] + 0.16), 38)); let i = 1; while (i < 6 && Q[i] < s) i++; const u = va(s, Q[i - 1], Q[i]); trajet(g, P); if (s < 1.7) bille(g, mel(P[i - 1][0], P[i][0], u), mel(P[i - 1][1], P[i][1], u), true); X.forEach((x, k) => choc(g, x, 40, va(s, T[k], T[k] + 0.45))); if (s > 1.05) signe(g, 80, 92, true, va(s, 1.05, 1.17)); },
      monter: (g, s, th) => { s %= 2.8; fond(g, th); etage(g, 46); const P = arcs([[98, 90], [116, 62], [122, 34], [106, 16], [80, 18]]); batteur(g, 118, 34, -1, 0, 0.1); rampe(g, P, th); const T = [[40, 96], [98, 90]].concat(P); fleche(g, 84, 98, 1.2, O, 0.9); const u = va(s, 0.35, 1.55), b = u > 0 ? (s > 1.55 ? [mel(80, 50, va(s, 1.55, 2.1)), mel(18, 30, va(s, 1.55, 2.1))] : sur(T, u)) : [44, 88]; batteur(g, 16, 92, 1, va(s, 0.32, 0.38) * (1 - va(s, 0.8, 1))); bille(g, b[0], b[1], true); if (s > 1.55) signe(g, 24, 22, true, va(s, 1.55, 1.7)); else fleche(g, 24, 24, 0, Y, 1.3); },
      quatre: (g, s, th) => { s %= 2.4; fond(g, th); etage(g, 56); const a = va(s, 0.7, 0.78) * (1 - va(s, 1.5, 1.65)); batteur(g, 46, 26, 1, a, 28); batteur(g, 126, 26, -1, 0, 28); batteur(g, 46, 88, 1, a, 34); batteur(g, 134, 88, -1, 0, 34); if (a > 0.5) { fleche(g, 58, 42, 0, Y, 0.8); fleche(g, 62, 108, 0, Y, 0.8); } const bh = s < 0.74 ? [mel(74, 62, s / 0.74), mel(-6, 22, (s / 0.74) ** 2)] : sur([[62, 20], [100, -10]], va(s, 0.74, 1.4)), bb = s < 0.74 ? [mel(80, 66, s / 0.74), mel(58, 86, (s / 0.74) ** 2)] : sur([[66, 84], [106, 62], [120, 70]], va(s, 0.74, 1.9)); bille(g, bh[0], bh[1], false, 6.5); bille(g, bb[0], bb[1], false, 6.5); ligne(g, [[18, 70], [40, 28]], "rgba(255,255,255,.7)", 2, [3, 5]); ligne(g, [[18, 78], [38, 88]], "rgba(255,255,255,.7)", 2, [3, 5]); doigt(g, 16, 72, s > 0.66 && s < 1.5 ? 1 : 0); },
      charger: (g, s, th) => { s %= 3.4; fond(g, th); ligne(g, [[52, 62], [54, 26], [80, 10], [106, 26], [108, 62]], teinte(th.mur, -0.4), 8); ligne(g, [[52, 59], [54, 23], [80, 7], [106, 23], [108, 59]], th.mur, 6); trou(g, 80, 38, 13); const n = s < 0.55 ? 0 : s < 1.1 ? 1 : 2; if (s < 1.9) { if (n > 0) bille(g, 75, 38, false, 6.5); if (n > 1) bille(g, 85, 38, false, 6.5); if (n < 2) { const u = n ? va(s, 0.6, 1.1) : va(s, 0.05, 0.55), b = sur([[n ? 118 : 42, 112], [80, 38]], u); bille(g, b[0], b[1]); } } else { const u = va(s, 1.9, 3); for (const k of [-1, 1]) { const b = sur([[80, 38], [80 + k * 20, 78], [80 + k * 46, 116]], u); bille(g, b[0], b[1]); } choc(g, 80, 38, va(s, 1.9, 2.4)); } for (let i = 0; i < 2; i++) { rond(g, 70 + i * 20, 84, 7, "#12033A"); rond(g, 70 + i * 20, 84, 5, i < n ? "#7BE0B0" : "rgba(255,255,255,.2)"); } if (s < 1.2) fleche(g, 80, 104, 0, Y); },
      jackpot: (g, s, th) => { s %= 2.8; fond(g, th); ligne(g, [[52, 62], [54, 26], [80, 10], [106, 26], [108, 62]], teinte(th.mur, -0.4), 8); ligne(g, [[52, 59], [54, 23], [80, 7], [106, 23], [108, 59]], th.mur, 6); if (s > 0.95) { const q = g.createRadialGradient(80, 38, 6, 80, 38, 60); q.addColorStop(0, "rgba(255,220,90,.85)"); q.addColorStop(1, "rgba(255,220,90,0)"); g.globalAlpha = 1 - va(s, 1.4, 2.6); g.fillStyle = q; g.fillRect(20, 0, 120, 98); g.globalAlpha = 1; } trou(g, 80, 38, 13); const b = sur([[34, 108], [80, 38]], va(s, 0.15, 0.95)); bille(g, b[0], b[1], false, s > 0.95 ? 7 : 8); bille(g, 126, 92 - 26 * Math.sin(va(s, 0, 2.8) * 3.14)); trajet(g, [[34, 108], [80, 38]]); choc(g, 80, 38, va(s, 0.95, 1.6)); texte(g, "×3", 24, 98, 19, Y); if (s > 0.95) for (const [x, y, k] of [[36, 34, 0], [124, 30, 0.1], [80, 82, 0.2]]) { const z = va(s, 0.95 + k, 1.15 + k); if (z <= 0) continue; g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = Y; g.strokeStyle = "#7A5A12"; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5.5 : 12, a = -1.57 + i * 0.628; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.restore(); } },
      automate: (g, s, th) => { s %= 2.8; fond(g, th); const t = va(s, 1.05, 1.4), x = 80 + 10 * Math.sin(s * 2.244), touche = s > 1.05 && s < 1.5; robot(g, x, 14 - (touche ? 2 : 0), touche); jauge(g, x, 3, 44, s > 1.05 ? 0.7 : 1); for (const [k, a] of [[38, 1], [80, 0], [122, 1]]) carton(g, k, 58, a ? 0 : va(s, 0.4, 0.56), 36); const b = s < 0.42 ? sur([[56, 112], [80, 82]], va(s, 0.1, 0.42)) : s < 0.65 ? sur([[80, 82], [72, 98]], va(s, 0.42, 0.65)) : s < 1.05 ? sur([[72, 98], [84, 60]], va(s, 0.65, 1.05)) : sur([[84, 60], [104, 112]], va(s, 1.05, 2)); bille(g, b[0], b[1]); choc(g, 80, 74, va(s, 0.4, 0.75)); choc(g, 84, 54, t, Y); },
      flacons: (g, s, th) => { s %= 2.8; fond(g, th); const n = s < 0.4 ? 0 : s < 1.12 ? 1 : 2; for (const x of [28, 132]) flacon(g, x, 34, 0); if (n < 2) flacon(g, 80, 42, n); else { const u = va(s, 1.12, 1.9); g.fillStyle = "rgba(225,245,255,.9)"; for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 10 + 34 * u; g.save(); g.globalAlpha = 1 - u; g.translate(80 + Math.cos(a) * r, 42 + Math.sin(a) * r * 0.8); g.rotate(a + u * 3); g.beginPath(); g.moveTo(-6, 4); g.lineTo(0, -7); g.lineTo(6, 3); g.fill(); g.restore(); } signe(g, 80, 38, true, va(s, 1.12, 1.25)); } const b = s < 0.4 ? sur([[50, 112], [68, 68]], va(s, 0, 0.4)) : s < 0.76 ? sur([[68, 68], [62, 104]], va(s, 0.4, 0.76)) : s < 1.12 ? sur([[62, 104], [80, 72]], va(s, 0.76, 1.12)) : sur([[80, 72], [108, 114]], va(s, 1.12, 2)); bille(g, b[0], b[1]); choc(g, 72, 62, va(s, 0.4, 0.75), "#FFFFFF"); },
      vent: (g, s, th) => { s %= 2.6; fond(g, th); g.save(); g.translate(20, 44); rond(g, 0, 0, 18, "#23405E"); rond(g, 0, 0, 15, "#DDEFFB"); g.rotate(s * 9.67); g.fillStyle = "#5E88AD"; for (let i = 0; i < 4; i++) { g.rotate(1.5708); g.beginPath(); g.ellipse(7, 0, 7, 3.6, 0.5, 0, 6.3); g.fill(); } rond(g, 0, 0, 3, "#23405E"); g.restore(); for (let i = 0; i < 5; i++) { const x = 44 + (s * 90 + i * 37) % 100; ligne(g, [[x, 26 + i * 11], [Math.min(154, x + 20), 26 + i * 11]], "rgba(255,255,255,.75)", 2.4); } ligne(g, [[70, 4], [70, 112]], "rgba(255,255,255,.35)", 2, [2, 6]); const P = arcs([[70, 2], [74, 30], [98, 66], [128, 112]]); trajet(g, P); const b = sur(P, va(s, 0.1, 2) ** 1.1); bille(g, b[0], b[1]); fleche(g, 112, 40, 1.57, Y, 1.3); },
      chariot: (g, s, th) => { s %= 2.8; fond(g, th); ligne(g, [[14, 52], [146, 52]], "rgba(4,0,20,.35)", 7); const x = 80 - 40 * Math.cos((s + 0.15) * 2.244), t = s > 1.1 ? 0.55 : 0.8, xc = 80 - 40 * Math.cos(1.25 * 2.244); fleche(g, 14, 32, -1.57, "#FFFBF2", 0.8); fleche(g, 146, 32, 1.57, "#FFFBF2", 0.8); chariot(g, x, 26); jauge(g, x, 6, 44, t); const b = s < 1.1 ? sur([[70, 112], [xc, 60]], va(s, 0.4, 1.1)) : sur([[xc, 60], [xc - 30, 114]], va(s, 1.1, 2.1)); trajet(g, [[70, 112], [xc, 60]]); bille(g, b[0], b[1]); choc(g, xc, 50, va(s, 1.1, 1.6)); },
      rampes: (g, s, th) => { s %= 3; fond(g, th); [30, 80, 130].forEach((x, i) => { const P = arcs([[x - 12, 96], [x - 12, 50], [x, 32], [x + 12, 50], [x + 12, 96]], 8); rampe(g, P, th, 14); }); const i = Math.floor(s), u = s % 1, X = [30, 80, 130]; if (s > 2.1) for (const k of [-1, 1]) { const v = va(s, 2.1, 3); bille(g, 80 + k * (14 + 30 * v), 60 + 50 * v * v, false, 6.5); } X.forEach((x, k) => { if (s > k + 0.12) signe(g, x, 16, true, va(s, k + 0.12, k + 0.27)); fleche(g, x - 12, 110, 0, Y, 0.7); }); const x = X[i], b = sur(arcs([[x - 12, 96], [x - 12, 50], [x, 32], [x + 12, 50], [x + 12, 96]], 8), doux(u)); bille(g, b[0], b[1], false, 6.5); },
      lampe: (g, s) => { s %= 3; g.fillStyle = "#0B0930"; g.fillRect(0, 0, 160, 120); const L = [[34, 24], [80, 16], [126, 24]], k = s < 1.35 ? 0 : 2; const q = g.createRadialGradient(L[k][0], L[k][1] + 14, 4, L[k][0], L[k][1] + 14, 52); q.addColorStop(0, "rgba(255,236,150,.85)"); q.addColorStop(1, "rgba(255,236,150,0)"); g.fillStyle = q; g.fillRect(0, 0, 160, 120); L.forEach((v, i) => { plaque(g, v[0] - 17, v[1], 34, 9, i === k ? Y : "#5E5878"); rond(g, v[0], v[1] + 27, 6, i === k ? "#FFF6CF" : "#2B2670"); }); const A = [[100, 112], [34, 44]], B = [[34, 44], [70, 104]], C = [[70, 104], [126, 44]], b = s < 1.05 ? sur(A, va(s, 0.25, 1.05)) : s < 1.9 ? sur(B, va(s, 1.05, 1.9)) : sur(C, va(s, 1.9, 2.75)); trajet(g, s < 1.9 ? A : C); bille(g, b[0], b[1]); choc(g, 34, 34, va(s, 1.05, 1.5)); if (s > 1.05 && s < 2.2) signe(g, 34, 66, true, va(s, 1.05, 1.17)); if (s > 2.75) choc(g, 126, 34, va(s, 2.75, 3.2)); },
      petit: (g, s, th) => { s %= 2.6; fond(g, th); mur(g, 152, th); const a = va(s, 0.75, 0.83) * (1 - va(s, 1.5, 1.65)); g.strokeStyle = Y; g.lineWidth = 2.5; g.setLineDash([5, 5]); g.beginPath(); g.arc(128, 40, 31, 0, 6.3); g.stroke(); g.setLineDash([]); batteur(g, 148, 42, -1, a, 32, th.vif); batteur(g, 128, 94, -1, a, 36); batteur(g, 24, 94, 1, 0, 36); const b = s < 0.8 ? [mel(134, 124, s / 0.8), mel(4, 42, (s / 0.8) ** 2)] : sur([[124, 38], [40, 12]], va(s, 0.8, 1.7)); trajet(g, [[124, 38], [40, 12]]); bille(g, b[0], b[1]); doigt(g, 82, 56, s > 0.7 && s < 1.5 ? 1 : 0); },
      colis: (g, s, th) => { s %= 3; fond(g, th); etage(g, 56); const u = doux(va(s, 0.72, 1.12)); if (u <= 0) colis(g, 80, 8, 1); else { colis(g, mel(72, 46, u), mel(12, 8, u), 0.72); colis(g, mel(88, 112, u), mel(12, 74, u), 0.72); bille(g, 80, mel(36, 104, va(s, 0.8, 2) ** 1.5), false, 7); } const b = s < 0.72 ? sur([[56, 112], [76, 62]], va(s, 0.1, 0.72)) : sur([[76, 62], [40, 114]], va(s, 0.72, 1.7)); bille(g, b[0], b[1]); choc(g, 78, 50, va(s, 0.72, 1.2)); if (s > 0.72) { fleche(g, 100, 28, 0, Y, 1); fleche(g, 72, 88, 3.14, Y, 1); } },
      tout: (g, s, th) => { s %= 3; fond(g, th); const X = [28, 80, 132]; g.fillStyle = "rgba(255,251,242,.16)"; X.forEach(x => { g.beginPath(); g.roundRect(x - 24, 12, 48, 98, 8); g.fill(); }); carton(g, 28, 34, va(s, 0.35, 0.5), 32); rampe(g, arcs([[69, 66], [69, 40], [80, 26], [91, 40], [91, 66]], 8), th, 11); g.save(); g.translate(132, 36); g.scale(0.76, 0.76); chariot(g, 0, 8); g.restore(); X.forEach((x, i) => { const t = 0.35 + i * 0.38; rond(g, x, 90, 13, "rgba(10,3,40,.5)"); if (s > t) signe(g, x, 90, true, va(s, t, t + 0.12)); }); const i = s < 0.35 ? 0 : s < 0.73 ? 1 : 2, u = [va(s, 0, 0.35), va(s, 0.35, 0.73), va(s, 0.73, 1.11)][i], b = [[[10, 70], [28, 60]], [[69, 66], [91, 66]], [[112, 72], [130, 66]]][i]; if (s < 1.3) bille(g, mel(b[0][0], b[1][0], u), i === 1 ? 66 - 34 * Math.sin(3.14 * u) : mel(b[0][1], b[1][1], u), false, 6); },
      secouer: (g, s, th) => { s %= 2.6; const a = s > 0.7 && s < 1.6 ? Math.sin(s * 11) * 3 : 0; fond(g, th); g.fillStyle = "#0D0230"; g.fillRect(0, 0, 160, 26); g.fillStyle = "#1D0A52"; g.beginPath(); g.roundRect(44, 5, 72, 16, 4); g.fill(); for (let i = 0; i < 3; i++) rond(g, 64 + i * 16, 13, 4.5, i === 2 && s > 0.7 ? "rgba(255,255,255,.2)" : O); g.save(); g.translate(a, 0); batteur(g, 36, 98, 1, 0); batteur(g, 124, 98, -1, 0); g.restore(); const b = s < 0.7 ? [80, mel(46, 92, s / 0.7)] : sur([[80, 92], [64, 58], [44, 48], [40, 84]], va(s, 0.7, 2)); trajet(g, [[80, 40], [80, 116]]); bille(g, b[0], b[1]); if (s > 0.7 && s < 1.7) for (const d of [-1, 1]) for (const k of [0, 8]) ligne(g, [[80 + d * (68 + k), 50 - k / 2], [80 + d * (73 + k), 62], [80 + d * (68 + k), 74 + k / 2]], "#FFFBF2", 3); if (s > 1.05) signe(g, 80, 72, true, va(s, 1.05, 1.17)); doigt(g, 96, 20, s > 0.62 && s < 1.2 ? 1 : 0); },
      combo: (g, s, th) => { s %= 3; fond(g, th); const P1 = arcs([[34, 92], [32, 46], [48, 22], [66, 42], [66, 84]]); rampe(g, P1, th, 16); ligne(g, [[104, 34], [104, 74]], teinte(th.mur, -0.4), 7); ligne(g, [[104, 31], [104, 71]], th.mur, 5); ligne(g, [[146, 34], [146, 74]], teinte(th.mur, -0.4), 7); ligne(g, [[146, 31], [146, 71]], th.mur, 5); const o = va(s, 1.45, 1.6) * (1 - va(s, 1.8, 2.3)); ligne(g, [[107, 50], [mel(143, 118, o), mel(50, 26, o)]], "#DDEFFB", 6); ligne(g, [[107, 50], [mel(143, 118, o), mel(50, 26, o)]], N, 1.6, [4, 5]); const un = s < 0.85; fleche(g, 34, 106, 0, un ? "#7BE0B0" : "rgba(255,255,255,.3)", 1.1); fleche(g, 125, 88, 0, un ? "rgba(255,255,255,.3)" : "#7BE0B0", 1.4); const b = s < 0.85 ? sur(P1, doux(va(s, 0.1, 0.85))) : s < 1.15 ? sur([[66, 84], [84, 104]], va(s, 0.85, 1.15)) : sur([[84, 104], [125, 74], [125, 8]], va(s, 1.15, 1.9)); if (s < 2.2) bille(g, b[0], b[1], true, 7); g.fillStyle = "rgba(10,3,40,.85)"; g.beginPath(); g.roundRect(66, 2, 36, 20, 10); g.fill(); texte(g, s < 1.5 ? "×2" : "×4", 84, 12.5, 15, "#7BE0B0"); },
      etoile: (g, s, th) => { s %= 3; fond(g, th); trou(g, 80, 36, 16); g.strokeStyle = "#F0D27A"; g.lineWidth = 3; g.beginPath(); g.arc(80, 36, 19, 0, 6.3); g.stroke(); for (let i = 0; i < 3; i++) { rond(g, 20, 34 + i * 24, 9, "#12033A"); rond(g, 20, 34 + i * 24, 6.5, s > 0.1 + i * 0.2 ? Y : "rgba(255,255,255,.2)"); } const on = s > 0.55, et = (x, y, k, a) => { g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = a; g.fillStyle = "#FFD24A"; g.strokeStyle = "#7A5A12"; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, z = -1.571 + i * 0.628; g.lineTo(Math.cos(z) * r, Math.sin(z) * r); } g.closePath(); g.fill(); g.stroke(); g.restore(); }; if (on) { const q = g.createRadialGradient(80, 36, 8, 80, 36, 46); q.addColorStop(0, "rgba(255,220,90,.7)"); q.addColorStop(1, "rgba(255,220,90,0)"); g.fillStyle = q; g.fillRect(34, 0, 92, 84); et(80, 36, va(s, 0.55, 0.7), 1); } trajet(g, [[116, 112], [80, 36]]); const b = sur([[116, 112], [80, 36]], va(s, 0.6, 1.3)); bille(g, b[0], b[1], true); choc(g, 80, 36, va(s, 1.3, 1.8)); if (s > 1.3) for (const [x, y, d] of [[122, 28, 0], [46, 78, 0.1], [128, 74, 0.2]]) et(x, y, 0.8 * va(s, 1.3 + d, 1.5 + d) || 0.01, 1); },
      // Niveaux 11 à 20, une scène par idée.
      aimant: (g, s, th) => { s %= 3; fond(g, th); for (let i = 0; i < 3; i++) { const u = 1 - ((s * 0.66 + i / 3) % 1); g.globalAlpha = 0.7 * Math.sin(3.14 * u); g.strokeStyle = "#FFFFFF"; g.lineWidth = 2; g.beginPath(); g.arc(80, 44, 14 + 34 * u, 0, 6.3); g.stroke(); } g.globalAlpha = 1; trou(g, 80, 44, 11); g.lineCap = "butt"; g.strokeStyle = "#D8402B"; g.lineWidth = 10; g.beginPath(); g.arc(80, 44, 22, 3.14, 0); g.stroke(); g.fillStyle = "#FFFBF2"; g.fillRect(53, 43, 10, 9); g.fillRect(97, 43, 10, 9); const P = arcs([[134, 114], [128, 84], [108, 60], [80, 44]]); trajet(g, P); const b = s < 0.9 ? sur(P, va(s, 0.1, 0.9)) : s < 2 ? [80, 44] : sur([[80, 44], [40, 114]], va(s, 2, 2.8)); bille(g, b[0], b[1], true, s > 0.9 && s < 2 ? 7 : 8); if (s > 0.9 && s < 2) signe(g, 124, 30, true, va(s, 0.9, 1.05)); },
      aiguillage: (g, s, th) => { s %= 3.2; fond(g, th); const d = s < 0.75 ? -1 : 1, A = k => arcs([[80, 96], [80, 66], [80 + k * 10, 40], [80 + k * 38, 26], [80 + k * 56, 52], [80 + k * 56, 100]]); for (const k of [-d, d]) { g.globalAlpha = k === d ? 1 : 0.35; rampe(g, A(k), th, 14); } g.globalAlpha = 1; rond(g, 80, 62, 12, "#12033A"); fleche(g, 80, 62, d * 1.1, "#7BE0B0", 0.85); plaque(g, 4, 62, 9, 34, "#7BE0B0"); const b = s < 0.7 ? sur([[56, 116], [22, 80]], va(s, 0.1, 0.7)) : s < 1.15 ? sur([[22, 80], [80, 108]], va(s, 0.7, 1.15)) : sur(A(1), doux(va(s, 1.15, 2.5))); bille(g, b[0], b[1], true, 7); choc(g, 18, 80, va(s, 0.7, 1.15)); if (s > 0.75 && s < 1.6) fleche(g, 128, 14, 1.57, Y, 0.9); if (s > 2.5) signe(g, 136, 84, true, va(s, 2.5, 2.65)); },
      manege: (g, s, th) => { s %= 3; fond(g, th); const a = s * 2.094, X = 80, Yy = 56; rond(g, X + 4, Yy + 6, 45, "rgba(4,0,20,.35)"); rond(g, X, Yy, 45, "#FFFFFF"); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#E9EEF8" : th.vif; g.beginPath(); g.moveTo(X, Yy); g.arc(X, Yy, 42, a + i * 0.7854, a + (i + 1) * 0.7854); g.fill(); } for (let i = 0; i < 4; i++) { const z = a + i * 1.5708, x = X + Math.cos(z) * 30, y = Yy + Math.sin(z) * 30; rond(g, x + 2, y + 3, 7, "rgba(4,0,20,.35)"); rond(g, x, y, 7, "#8F2A1A"); rond(g, x, y - 3, 7, "#FFF3DE"); rond(g, x, y - 3, 3.5, O); } g.strokeStyle = Y; g.lineWidth = 3.5; g.beginPath(); g.arc(X, Yy, 53, -0.9, 0.5); g.stroke(); fleche(g, X + 53 * Math.cos(0.62), Yy + 53 * Math.sin(0.62), 3.7, Y, 0.8); const b = s < 1.05 ? sur([[30, 116], [58, 80]], va(s, 0.3, 1.05)) : sur([[58, 80], [16, 58]], va(s, 1.05, 1.7)); bille(g, b[0], b[1], true); choc(g, 62, 76, va(s, 1.05, 1.6)); },
      tourner: (g, s, th) => { s %= 2.8; fond(g, th); for (const x of [50, 110]) { ligne(g, [[x, 26], [x, 100]], teinte(th.mur, -0.4), 7); ligne(g, [[x, 23], [x, 97]], th.mur, 5); } const v = s > 0.6 ? 1 - va(s, 0.6, 2.7) : 0, a = s > 0.6 ? 18 * (1 - Math.exp(-(s - 0.6) * 1.6)) : 0, h = Math.cos(a) * 15; g.fillStyle = Math.sin(a) * h > 0 ? th.vif : Y; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.rect(55, 54 - Math.abs(h), 50, Math.abs(h) * 2 + 2); g.fill(); g.stroke(); if (Math.abs(h) > 8) texte(g, "LOT", 80, 55, 12, N); ligne(g, [[48, 54], [112, 54]], "#F4F2FA", 2.5); trajet(g, [[80, 116], [80, 4]]); if (s < 1.25) bille(g, 80, mel(124, -8, va(s, 0.15, 1.2)), true); if (s > 0.6) for (let i = 0; i < 3; i++) if (v > i * 0.3) fleche(g, 134, 84 - i * 24, 0, Y, 1); },
      peser: (g, s, th) => { s %= 3; fond(g, th); const T = [[28, 8, "#2B2F3C", 0.62, 1.7, "kg"], [80, 8, "#FFD9E8", 0.5, 0.62, ""], [132, 13, "#ECD567", 0.5, 1, ""]]; for (const [x, r, c, a, v] of T) { const u = (s / 3 * 2) % 1, y = v > 1.5 ? 92 - 26 * Math.abs(Math.sin(u * 6.283)) : v < 0.8 ? 92 - 66 * Math.abs(Math.sin(u * 3.1416)) : 92 - r + 8 - 40 * Math.abs(Math.sin(u * 3.1416)); g.fillStyle = "rgba(4,0,20,.3)"; g.fillRect(x - 21, 104, 44, 6); g.fillStyle = "#FFFBF2"; g.fillRect(x - 21, 101, 42, 4); bille(g, x, y, false, r); g.globalAlpha = a; rond(g, x, y, r, c); g.globalAlpha = 1; if (v > 1.5) texte(g, "kg", x, y + 0.5, 8.5, Y); } ligne(g, [[54, 8], [54, 112]], "rgba(255,255,255,.4)", 1.5, [4, 5]); ligne(g, [[106, 8], [106, 112]], "rgba(255,255,255,.4)", 1.5, [4, 5]); fleche(g, 28, 24, 3.14, "#FFFBF2", 1.1); fleche(g, 80, 14, 0, "#FFFBF2", 0.9); },
      coffre: (g, s, th) => { s %= 3; fond(g, th); ligne(g, [[36, 74], [40, 28], [80, 8], [120, 28], [124, 74]], teinte(th.mur, -0.4), 9); ligne(g, [[36, 71], [40, 25], [80, 5], [120, 25], [124, 71]], th.mur, 6); const ouvert = s > 1.05, u = va(s, 1.05, 1.5); trou(g, 80, 36, 13); if (ouvert) { const q = g.createRadialGradient(80, 36, 4, 80, 36, 40); q.addColorStop(0, "rgba(255,220,90,.9)"); q.addColorStop(1, "rgba(255,220,90,0)"); g.fillStyle = q; g.fillRect(40, 0, 80, 76); rond(g, 80, 36, 9, Y); rond(g, 80, 36, 6, "#FFF6CF"); for (const d of [-1, 1]) { const v = va(s, 1.2, 2.8); bille(g, 80 + d * (18 + 40 * v), 62 + 60 * v * v, false, 6.5); } } g.globalAlpha = 1 - u; boite(g, 80, 54 + 14 * u, 74, 9, 17, "#8D96A6", "#4A515E", "#15181F"); g.strokeStyle = "#F0C75A"; g.lineWidth = 3; g.beginPath(); g.arc(80, 72 + 14 * u, 6, 0, 6.3); g.stroke(); if (s > 0.5) ligne(g, [[52, 55], [60, 63], [54, 72], [62, 79]], "#15181F", 2.4); g.globalAlpha = 1; const b = s < 0.5 ? sur([[60, 116], [66, 90]], va(s, 0.1, 0.5)) : s < 0.75 ? sur([[66, 90], [70, 108]], va(s, 0.5, 0.75)) : s < 1.05 ? sur([[70, 108], [82, 90]], va(s, 0.75, 1.05)) : sur([[82, 90], [106, 118]], va(s, 1.05, 1.7)); bille(g, b[0], b[1], true); choc(g, 82, 80, va(s, 1.05, 1.6)); choc(g, 64, 80, va(s, 0.5, 0.8)); },
      matieres: (g, s) => { s %= 3; g.fillStyle = "#C8462E"; g.fillRect(0, 0, 53, 120); for (let i = 0; i < 22; i++) rond(g, 7 + (i % 3) * 18 + (Math.floor(i / 3) % 2) * 8, 8 + Math.floor(i / 3) * 16, 5, "#8E2A1A"); const q = g.createLinearGradient(53, 0, 107, 120); q.addColorStop(0, "#E6FAFF"); q.addColorStop(0.5, "#8FD0EC"); q.addColorStop(1, "#D6F5FF"); g.fillStyle = q; g.fillRect(53, 0, 54, 120); ligne(g, [[62, 112], [98, 8]], "rgba(255,255,255,.8)", 7); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#A06830" : "#C98D4E"; g.fillRect(107 + i * 13.3, 0, 13.3, 120); } g.fillStyle = "#FFFBF2"; g.fillRect(52, 0, 2.5, 120); g.fillRect(106, 0, 2.5, 120); g.fillStyle = "rgba(4,0,20,.55)"; g.fillRect(0, 104, 160, 16); const u = (s / 1.5) % 1, h = [74, 38, 16]; bille(g, 27, 96 - h[0] * Math.abs(Math.sin(u * 3.1416)), false); bille(g, mel(64, 96, 0.5 - 0.5 * Math.cos(s * 4.19)), 96, false); bille(g, 133, 96 - h[2] * Math.abs(Math.sin(u * 3.1416)), false); fleche(g, 27, 14, 0, "#FFFBF2", 1.1); fleche(g, 80, 52, 1.57, N, 1); fleche(g, 133, 62, 3.14, "#FFFBF2", 0.8); },
      pont: (g, s, th) => { s %= 3.2; fond(g, th); const bas = s > 0.8 && s < 2.8, h = bas ? 0 : s <= 0.8 ? 1 - va(s, 0.6, 0.8) : va(s, 2.8, 3); const P = arcs([[52, 84], [54, 50], [78, 26], [112, 34], [118, 74], [116, 112]]); trou(g, 52, 78, 11); rampe(g, P.slice(8), th, 16); g.save(); g.translate(55, 58); g.rotate(-1.1 * h); rampe(g, [[0, 0], [-3, 30]], th, 16); g.restore(); g.fillStyle = "#12033A"; g.beginPath(); g.roundRect(6, 24, 24, 46, 7); g.fill(); rond(g, 18, 36, 8, bas ? "rgba(255,255,255,.16)" : "#FF7A5C"); rond(g, 18, 58, 8, bas ? "#7BE0B0" : "rgba(255,255,255,.16)"); if (bas) ligne(g, [[14, 58], [17, 61.5], [23, 54]], N, 2.6); else ligne(g, [[14, 32], [22, 40]], N, 2.6); const b = s < 0.95 ? [52, 112] : sur([[52, 112], [52, 84]].concat(P.slice(3)), doux(va(s, 0.95, 2.5))); bille(g, b[0], b[1], true, 7.5); if (s < 0.95) fleche(g, 76, 104, -1.57, "rgba(255,255,255,.35)", 0.8); else if (s < 1.7) fleche(g, 76, 100, 0, "#7BE0B0", 1); },
      cinq: (g, s, th) => { s %= 3; fond(g, th); batteur(g, 36, 96, 1, Math.sin(s * 6.283) > 0.5 ? 1 : 0); batteur(g, 124, 96, -1, Math.sin(s * 6.283 + 2.5) > 0.5 ? 1 : 0); for (let i = 0; i < 5; i++) { const u = ((s / 3) * 2 + i / 5) % 1, x = 80 + 56 * Math.sin(i * 2.3 + u * 2), y = 76 - 62 * Math.sin(u * 3.1416); bille(g, x, y, i % 2 === 0, 7); } g.fillStyle = "rgba(10,3,40,.85)"; g.beginPath(); g.roundRect(56, 26, 48, 28, 13); g.fill(); texte(g, "×4", 80, 41, 21, "#FFD24A"); ligne(g, [[52, 112], [108, 112]], "#8FC7E8", 4, [2, 7]); },
      tube: (g, s, th) => { s %= 3; fond(g, th); etage(g, 56); const P = arcs([[52, 98], [96, 98], [132, 82], [138, 48], [120, 24], [70, 24]]); trou(g, 52, 98, 11); trou(g, 70, 24, 11); for (const [w, c] of [[24, "rgba(20,5,60,.55)"], [20, "rgba(214,240,255,.55)"]]) ligne(g, P, c, w); for (const i of [12, 24, 36]) rond(g, P[i][0], P[i][1], 11.5, th.mur), rond(g, P[i][0], P[i][1], 9, "rgba(190,225,245,1)"); const b = s < 0.5 ? sur([[14, 116], [52, 98]], va(s, 0.1, 0.5)) : s < 1.9 ? sur(P, doux(va(s, 0.5, 1.9))) : sur([[70, 24], [28, 46]], va(s, 1.9, 2.5)); bille(g, b[0], b[1], false, 7.5); fleche(g, 104, 62, 0, Y, 1.1); if (s > 1.9) signe(g, 24, 20, true, va(s, 1.9, 2.05)); },
      tapis: (g, s, th) => { s %= 2.8; fond(g, th); chariot(g, 80 + 34 * Math.sin(s * 2.244), 18); g.fillStyle = "#23262B"; g.fillRect(12, 62, 136, 26); g.strokeStyle = "#C9CCD1"; g.lineWidth = 2.5; g.strokeRect(12, 62, 136, 26); g.save(); g.beginPath(); g.rect(13, 63, 134, 24); g.clip(); const d = (s * 60) % 24; for (let x = -10; x < 170; x += 24) ligne(g, [[x + 6 - d + 24, 67], [x - 3 - d + 24, 75], [x + 6 - d + 24, 83]], Y, 3.4); g.restore(); ligne(g, [[118, 116], [118, 4]], "rgba(255,255,255,.35)", 2, [2, 6]); const P = arcs([[118, 116], [114, 88], [86, 66], [74, 46]]); trajet(g, P); const b = s < 1.3 ? sur(P, va(s, 0.2, 1.3)) : sur([[74, 46], [44, 116]], va(s, 1.3, 2.3)); bille(g, b[0], b[1], true); fleche(g, 26, 104, -1.57, "#FFFBF2", 1); choc(g, 74, 40, va(s, 1.3, 1.8)); },
    };
  })();
  // Le texte suit les nombres du niveau : les tournées en changent.
  function regles(n) {
    const p = plan(n), th = THEMES[p.T.theme], nb = g => (p.missions.find(m => m[0] === g) || [0, 0])[1], pv = () => (p.pv || p.T.patrons[0].pv) + Math.floor(p.dur / 3), c = (titre, texte, scene) => ({ titre, texte, dessin: (ctx, L, H, s) => { ctx.scale(L / 160, H / 120); ctx.beginPath(); ctx.rect(0, 0, 160, 120); ctx.clip(); SCENES[scene](ctx, s, th); } });
    const C = {
      preparatoire: () => [c("Lancez la bille", "Gardez le doigt posé, puis levez-le : la bille part.", "lancer"), c("Frappez au bon moment", "Touchez du côté où la bille arrive.", "frapper"), c("Ne martelez pas", "Un seul coup : la bille devient verte et elle compte.", "franc"), c("Collez " + nb("etiq") + " étiquettes", "Avec la bille verte, touchez les plaques blanches.", "etiquettes")],
      reserve: () => [c("Videz " + nb("rang") + " rayons", "Un rayon est vide quand tous ses cartons sont tombés.", "rayon"), c("Secouez la table", "Touchez l'afficheur du haut (ou Espace) : trois secousses.", "secouer")],
      sas: () => [c("Montez par la rampe", "Frappez vers les flèches : la bille monte à l'étage.", "monter"), c("Jouez les 4 batteurs", "Un doigt lève les deux batteurs du même côté.", "quatre")],
      sterilisateur: () => [c("Logez 2 billes", "Le trou du haut garde la première. La deuxième libère tout !", "charger")],
      automate: () => [c("Frappez l'automate", "Renversez ses cartons, puis touchez-le " + pv() + " fois.", "automate"), c("Enchaînez les tirs", "Suivez la flèche verte : le combo double à chaque tir.", "combo")],
      froid: () => [c("Brisez " + nb("glace") + " flacons", "Deux coups chacun : il se fend, puis il casse.", "flacons"), c("Méfiez-vous du vent", "Il pousse la bille, puis il change de sens.", "vent")],
      quai: () => [c("Contrez les tapis", "Ils poussent la bille de côté. Le chariot : " + pv() + " touches.", "tapis"), c("Franchissez 3 rampes", "La cage s'ouvre : deux billes de plus en jeu.", "rampes")],
      nuit: () => [c("Suivez la lampe", "Touchez la plaque éclairée, " + nb("ronde") + " fois. Elle change.", "lampe"), c("Servez-vous du petit", "Un batteur de plus, à droite : même doigt.", "petit")],
      colis: () => [c("Ouvrez le colis", "Il se coupe en deux et lâche une bille de plus.", "colis"), c("Visez l'étoile", "Après trois jackpots, elle s'allume : super jackpot !", "etoile")],
      inventaire: () => [c("Faites les trois", nb("rang") > 1 ? nb("rang") + " rayons, " + nb("rampe") + " rampes et le chariot, en tout ordre." : "Un rayon, une rampe, le chariot, dans l'ordre voulu.", "tout"), c("Prenez le tube", "La bille entre en bas et ressort à l'étage, ou l'inverse.", "tube")],
      aimant: () => [c("Visez les aimants", "Ils attrapent la bille verte : " + nb("aimant") + " prises à faire.", "aimant"), c("Logez 2 billes", "L'aimant de gauche les garde, puis multibille !", "charger")],
      aiguillage: () => [c("Changez de voie", "Frappez une plaque verte : la rampe change de côté.", "aiguillage"), c("Franchissez 3 rampes", "La cage s'ouvre : deux billes de plus en jeu.", "rampes")],
      centrifugeuse: () => [c("Touchez les plots", "Le plateau tourne et emporte la bille : " + nb("manege") + " touches.", "manege"), c("Montez à l'étage", "La rampe y mène, et elle compte pour la mission.", "monter")],
      tourniquet: () => [c("Lancez les palettes", "Tirez fort : plus elles tournent vite, plus ça paie.", "tourner")],
      pesee: () => [c("Pesez votre bille", "Lourde, légère, grosse. La lourde casse du premier coup.", "peser"), c("Brisez " + nb("glace") + " flacons", "Deux flacons différents à la suite : combo !", "flacons")],
      coffre: () => [c("Forcez le coffre", pv() + " coups sur la porte : deux billes de plus sortent.", "coffre"), c("Visez le trésor", "Le trou derrière la porte donne le jackpot.", "jackpot")],
      matieres: () => [c("Sentez le sol", "Rouge : ça rebondit. Verre : ça glisse. Bois : ça freine.", "matieres"), c("Collez " + nb("etiq") + " étiquettes", "Deux par matière. Changez vite de matière : combo !", "etiquettes")],
      pont: () => [c("Attendez le pont", "Feu vert, rampe baissée : tirez. Sinon, c'est le trou.", "pont")],
      rush: () => [c("Gardez 5 billes en jeu", "Deux rampes les libèrent, le filet reste longtemps.", "cinq"), c("Visez l'étoile", "Après trois jackpots, elle s'allume : super jackpot !", "etoile")],
      finale: () => [c("Libérez le lot", nb("rampe") + " rampes, l'aimant, et l'automate de l'étage.", "automate"), c("Jouez 6 batteurs", "Un doigt lève tous ceux de son côté.", "quatre")],
    }[p.table]();
    return n < DESSINES.length ? C : C.slice(0, 1);
  }

  PharmacoArcadeNiveaux.flipper = {
    stats: [{ cle: "missions", nom: "Missions remplies" }, { cle: "rampes", nom: "Rampes franchies" }, { cle: "patrons", nom: "Patrons abattus" }, { cle: "multibilles", nom: "Multibilles" }, { cle: "jackpots", nom: "Jackpots" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    jouer, regles,
    _coeur: coeur,
  };
})();
