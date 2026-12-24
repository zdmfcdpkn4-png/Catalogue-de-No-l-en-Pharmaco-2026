/* Le flipper du préparatoire, version salle d'arcade : dix tables, des missions, des patrons de table. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Cœur du jeu (tables, physique, missions, points) séparé du dessin : l'étalon outils/arcade/flipper-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  // Plateau à plat : x de 10 à 328 (axe 169), couloir du lanceur de 332 à 350, y de 18 (haut du dôme) à 560 (sortie).
  const PAS = 1 / 240, RB = 8, AXE = 169, BAS = 572, VMAX = 960;
  const RF = { monte: 20, descend: 14, repos: 0.5, leve: -0.5, long: 60, kick: 400, fronde: 360, serie: 1.2, tilts: 3, tiltPause: 2, filet: 9, attente: 0.9, billes: 3, reserveMax: 2, prime: 10 };
  const PTS = { bouchon: 10, fronde: 5, etiquette: 50, deja: 10, cible: 40, rang: 200, tour: 10, rampe: 200, puits: 100, jackpot: 350, patron: 100, abattu: 600, glace: 60, voie: 30, voies: 150, adresse: 150, serie: 80, porte: 20, bascule: 30, portes: 200 };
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
  const BATS_HAUT = [{ x: 104, y: 30, sens: 1, long: 46, repos: 0.5, leve: -0.5 }, { x: miroir(104), y: 30, sens: -1, long: 46, repos: 0.5, leve: -0.5, d: 1 }];
  const etage = T => Object.assign({ long: ETAGE, haut: BATS_HAUT }, T, { murs: [[[10, -26], [106, 22]], [[328, -26], [232, 22]]].concat(T.murs) });
  const cote = (x, a, long, pas, nb) => Array.from({ length: nb }, (_, i) => [x, a + i * pas, x, a + i * pas + long]);
  const rangee = (y, xs) => xs.map(x => [x - 12, y, x + 12, y]);
  const AUVENT = [[116, 131], [AXE, 112], [222, 131]], AUVENT_P = [[150, 126], [AXE, 112], [188, 126]];
  const TABLES = {
    preparatoire: { theme: 0, murs: [AUVENT_P], bouchons: [[108, 165, 18], [230, 165, 18], [AXE, 228, 18], [AXE, 316, 12]], plots: [[84, 296, 5], [254, 296, 5], [54, 262, 3], [284, 262, 3]], battants: [[10, 262, 51, 262], [328, 262, 287, 262]],
      etiq: [...cote(14, 142, 30, 62, 2), [155, 130, 183, 130], ...cote(324, 142, 30, 62, 2)] },
    reserve: { theme: 1, murs: [AUVENT], bouchons: [[112, 208, 17], [226, 208, 17]], plots: [[144, 268, 5], [194, 268, 5]], tourn: [[149, 268, 189, 268]], bascules: [[AXE, 326, 26]],
      rangs: [cote(20, 150, 39, 45, 2), rangee(135, [138, AXE, 200]), cote(318, 150, 39, 45, 2)] },
    sas: etage({ theme: 2, murs: [...chute(84, 256, 19), ...chute(258, -96)], bouchons: [[112, -132, 17], [212, -166, 17], [AXE, -58, 15], [136, 182, 15], [206, 182, 15]], plots: [], rampes: [MONTEE_G, DESCENTE_D],
      battants: [[10, 240, 65, 240], [328, -106, 273, -106]], bascules: [[AXE, 112, 32]], etiq: [[14, -150, 14, -120], [14, 130, 14, 160], ...cote(324, 150, 30, 58, 2)] }),
    sterilisateur: { theme: 3, murs: [[[134, 198], [140, 145], [152, 124], [AXE, 117], [186, 124], [198, 145], [204, 198]]], bouchons: [[80, 172, 17], [258, 172, 17], [96, 246, 15], [242, 246, 15]], plots: [], battants: [[10, 176, 58, 176], [328, 176, 280, 176]],
      puits: [{ x: AXE, y: 146, vx: 60, vy: 240, charge: 1 }], etiq: [[14, 214, 14, 244], [324, 214, 324, 244]] },
    automate: etage({ theme: 4, murs: [...chute(254, 256, 19), ...chute(97)], bouchons: [[62, -92, 16], [AXE, 196, 17]], plots: [[112, -66, 5]], rampes: [BRETELLE_D, BOUCLE_G], rangs: [rangee(-134, [138, AXE, 200])],
      battants: [[328, 240, 273, 240], [10, 222, 82, 222]], bascules: [[AXE, 112, 32]], patrons: [{ nom: "automate", x: AXE, y: -192, w: 66, h: 30, amp: 82, per: 6.5, pv: 7 }] }),
    froid: { theme: 5, rebond: 0.62, murs: [], bouchons: [[AXE, 262, 16]], plots: [[92, 280, 5], [246, 280, 5]], bascules: [[AXE, 324, 24]], glace: [[78, 150, 15], [260, 150, 15], [122, 210, 15], [216, 210, 15], [AXE, 142, 15]],
      zones: [{ x: 10, y: 112, w: 318, h: 170, ax: 300, ay: 0, per: 7, vent: 1 }] },
    quai: etage({ theme: 6, murs: [...chute(84, 256, 19), ...chute(241), ...chute(258, -96)], bouchons: [[108, -112, 16], [222, -108, 14], [AXE, 196, 17]], plots: [], rampes: [MONTEE_G, BOUCLE_D, DESCENTE_D], rangs: [cote(20, 126, 24, 30, 3)],
      battants: [[10, 240, 65, 240], [328, 222, 256, 222]], bascules: [[AXE, 112, 32]], zones: [{ x: 96, y: 276, w: 146, h: 30, ax: -330, ay: 0 }], patrons: [{ nom: "chariot", x: 176, y: -192, w: 48, h: 22, amp: 88, per: 5.2, pv: 4 }] }),
    nuit: { theme: 7, murs: [AUVENT_P], bouchons: [[AXE, 205, 17]], plots: [[100, 270, 5], [54, 290, 3]], battants: [[10, 290, 51, 290]], ronde: 1, haut: [{ x: 324, y: 262, sens: -1, long: 50, repos: 0.62, leve: -0.42, d: 1 }],
      etiq: [...cote(14, 130, 28, 50, 3), [155, 130, 183, 130], ...cote(324, 130, 28, 50, 2)], puits: [{ x: 92, y: 150, vx: 130, vy: 190, cafe: 1 }] },
    colis: etage({ theme: 8, murs: [...chute(254, 256, 19), ...chute(97)], bouchons: [[52, -84, 15], [40, 170, 14]], plots: [[112, -66, 5], [226, -66, 5]], rampes: [BRETELLE_D, BOUCLE_G], depart: 2,
      battants: [[328, 240, 273, 240], [10, 222, 82, 222]], bascules: [[AXE, 108, 32]],
      patrons: [{ nom: "colis", x: AXE, y: -172, w: 92, h: 38, amp: 58, per: 7, pv: 7, puis: [{ nom: "colis", x: AXE, y: -186, w: 46, h: 26, amp: 88, per: 5.4, pv: 4 }, { nom: "colis", x: AXE, y: 166, w: 46, h: 26, amp: -46, per: 5.4, pv: 4 }] }] }),
    inventaire: etage({ theme: 9, murs: [...chute(254, 256, 19), ...chute(97), ...chute(80, -96)], bouchons: [[228, -128, 16], [126, -170, 15], [AXE, -58, 15]], plots: [], rampes: [MONTEE_D, BOUCLE_G, DESCENTE_G], rangs: [cote(318, -184, 24, 30, 3)], etiq: cote(324, 100, 28, 46, 2),
      battants: [[328, 240, 273, 240], [10, -106, 65, -106]], bascules: [[AXE, 108, 32]], patrons: [{ nom: "chariot", x: AXE, y: 166, w: 48, h: 22, amp: 46, per: 4.8, pv: 3 }], puits: [{ x: 300, y: 70, vx: -60, vy: 120, cafe: 1 }] }),
  };
  // Les missions d'un niveau : [genre, nombre]. Elles avancent toutes en même temps, dans l'ordre que le joueur veut.
  const MISSION = {
    etiq: k => "coller " + k + " étiquettes", rang: k => "vider " + k + (k > 1 ? " rayons" : " rayon"), rampe: k => "prendre la rampe" + (k > 1 ? " " + k + " fois" : ""),
    charge: k => "charger " + k + " billes", jackpot: k => k + (k > 1 ? " jackpots" : " jackpot"), patron: () => "", glace: k => "dégivrer " + k + " flacons", ronde: k => "suivre " + k + " lampes de la ronde",
  };
  const COURT = { etiq: "ÉTIQUETTES", rang: "RAYONS", rampe: "RAMPE", charge: "AUTOCLAVE", jackpot: "JACKPOT", glace: "FLACONS GIVRÉS", ronde: "RONDE" };
  // gout : gouttières des côtés, 0 fermées, 1 à clapet (chacune renvoie la bille une fois), 2 ouvertes.
  const DESSINES = [
    { titre: "Le préparatoire", table: "preparatoire", missions: [["etiq", 4]], temps: 88, g: 780, gout: 0, filet: 14, franc: 1 },
    { titre: "La réserve", nouveau: "Des cartons à renverser : la rangée vide se relève", table: "reserve", missions: [["rang", 2]], temps: 70, g: 800, gout: 0, filet: 12, franc: 1 },
    { titre: "Le sas à deux étages", nouveau: "Quatre batteurs, et une rampe qui monte à l'étage", table: "sas", missions: [["rampe", 1], ["etiq", 3]], temps: 89, g: 810, gout: 0, filet: 14, franc: 1 },
    { titre: "Le stérilisateur", nouveau: "Deux billes dans l'autoclave : multibille !", table: "sterilisateur", missions: [["charge", 2], ["jackpot", 1]], temps: 70, g: 820, gout: 1, filet: 10 },
    { titre: "L'automate grippé", nouveau: "Premier patron de table, à l'étage, derrière ses cartons", table: "automate", missions: [["patron", 1]], temps: 80, g: 830, gout: 1, filet: 9 },
    { titre: "La chambre froide", nouveau: "Flacons givrés à briser, et le ventilateur s'en mêle", table: "froid", missions: [["glace", 9]], temps: 65, g: 840, gout: 1, filet: 9 },
    { titre: "Le quai de livraison", nouveau: "Trois rampes, un tapis roulant, un chariot à l'étage", table: "quai", missions: [["patron", 1], ["rampe", 1]], temps: 75, g: 850, gout: 1, filet: 8 },
    { titre: "La garde de nuit", nouveau: "Lumière coupée, un batteur de plus, une lampe à suivre", table: "nuit", missions: [["ronde", 4]], temps: 80, g: 850, gout: 1, filet: 10 },
    { titre: "Le colis monstre", nouveau: "Deux billes d'entrée, un colis qui finit à deux étages", table: "colis", missions: [["patron", 1]], temps: 86, g: 870, gout: 2, filet: 8 },
    { titre: "L'inventaire général", nouveau: "Trois rampes, deux étages : tout, dans l'ordre voulu", table: "inventaire", missions: [["rang", 1], ["rampe", 1], ["patron", 1]], temps: 80, g: 880, gout: 2, filet: 7 },
  ];
  const CIBLE_PATRON = { automate: "Abattre l'automate", colis: "Ouvrir le colis monstre", chariot: "arrêter le chariot" };
  const TOURNEES = [["la réserve", 1], ["le sas", 2], ["l'automate", 4], ["le froid", 5], ["l'autoclave", 3], ["le quai", 6], ["la nuit", 7], ["le colis", 8], ["l'inventaire", 9]];
  const arr10 = v => Math.round(v / 10) * 10, maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      const k = n - DESSINES.length + 1, t = TOURNEES[(k - 1) % TOURNEES.length], tour = 2 + Math.floor((k - 1) / TOURNEES.length), d = DESSINES[t[1]];   // tournées sans fin, un peu plus dures à chaque fois
      p = Object.assign({}, d, { titre: "Tournée " + tour + " : " + t[0], nouveau: undefined, gout: 2, filet: Math.max(3, 7 - 0.4 * k), g: Math.min(1050, 880 + 10 * k), dur: k,
        missions: d.missions.map(([g, q]) => [g, g === "patron" || g === "charge" ? q : g === "glace" ? Math.min(10, q + Math.ceil(k / 2)) : q + Math.ceil(k / 4)]) });
    }
    p.n = n; p.dur = p.dur || 0; p.T = TABLES[p.table]; p.coef = 1 + n / 2;
    p.objectif = maj1(p.missions.map(([g, k]) => g === "patron" ? CIBLE_PATRON[p.T.patrons[0].nom] : MISSION[g](k)).join(", "));
    return p;
  }

  /* ----- La géométrie d'une table, montée une fois ----- */
  const DOME = { x: 180, y: 110, a: 170, b: 92 };
  const arc = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * i / 28; arc.push([DOME.x + DOME.a * Math.cos(a), DOME.y - DOME.b * Math.sin(a)]); }
  const VOIES = [129, 169, 209], SEPAR = [109, 149, 189, 229];
  const BATTEURS = [{ x: 98, y: 484, sens: 1 }, { x: miroir(98), y: 484, sens: -1, d: 1 }];
  const FRONDES = [{ a: [56, 337], b: [56, 404], c: [91, 436] }, { a: [282, 337], b: [282, 404], c: [247, 436] }];
  FRONDES.forEach((f, i) => { const dx = f.c[0] - f.a[0], dy = f.c[1] - f.a[1], d = Math.hypot(dx, dy), q = i ? 1 : -1; f.n = [-dy / d * q, dx / d * q]; });
  const COMMUNS = [arc, [[10, 110], [10, 470], [72, 566]], [[328, 112], [328, 470], [266, 566]], [[328, 112], [332, 112], [332, 566]], [[350, 110], [350, 566]], [[33, 354], [33, 430], [100, 475.7]], [[305, 354], [305, 430], [238, 475.7]], ...SEPAR.map(x => [[x, 60], [x, 86]])];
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
    const T = p.T, e = T.rebond || 0.45, murs = [], E = T.long || 0, monte = v => E && v[1] <= 112 ? [v[0], v[1] - E].concat(v.slice(2)) : v, communs = COMMUNS.map(L => L.map(monte));
    const poser = L => { for (let i = 1; i < L.length; i++) murs.push(seg(L[i - 1], L[i], 0, e)); };
    communs.forEach(poser); T.murs.forEach(poser); if (!p.gout) BOUCHE.forEach(poser);
    return montees[cle] = { murs, E, communs, porteL: [monte(PORTE.a), monte(PORTE.b)], porte: seg(monte(PORTE.a), monte(PORTE.b), 0, e),
      battants: (T.battants || []).map(m => { const q = seg([m[0], m[1]], [m[2], m[3]], 0, 0.3), d = Math.hypot(m[2] - m[0], m[3] - m[1]); return Object.assign(q, { l: d, tx: (m[2] - m[0]) / d, ty: (m[3] - m[1]) / d, sens: m[4] || 0 }); }), bascules: (T.bascules || []).map(m => ({ x: m[0], y: m[1], l: m[2] })), frondes: FRONDES.map(f => ({ ab: seg(f.a, f.b, 0, e), bc: seg(f.b, f.c, 0, e), ac: seg(f.a, f.c, 0, e), n: f.n })),
      etiq: (T.etiq || []).map(m => seg([m[0], m[1]], [m[2], m[3]], 3, 0.5)), rangs: (T.rangs || []).map(R => R.map(m => seg([m[0], m[1]], [m[2], m[3]], 3, 0.4))),
      rampes: (T.rampes || []).map(rampe), plots: T.plots.concat(SEPAR.map(x => [x, 60 - E, 2]), SEPAR.map(x => [x, 86 - E, 2])) };
  }

  /* ----- Un niveau ----- */
  const PENTE = 0.42;                                                          // inclinaison d'une bascule
  const naitre = (q, dur) => ({ nom: q.nom, x0: q.x, x: q.x, y: q.y, w: q.w, h: q.h, amp: q.amp, per: q.per / (1 + 0.04 * dur), pv: q.pv + Math.floor(dur / 3), max: q.pv + Math.floor(dur / 3), puis: q.puis, vx: 0, t: 0, coupT: -9, mort: 0 });
  function creer(p, graine, reserve) {
    let a = graine || 20270106;
    const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const T = p.T, M = monterTable(p), s = {
      p, T, M, h, t: 0, acc: 0, reste: p.temps, joue: 0, fini: false, reussi: false, g: false, d: false,
      bat: BATTEURS.map(b => Object.assign({ long: RF.long, repos: RF.repos, leve: RF.leve }, b)).concat((T.haut || []).map(b => Object.assign({}, b))).map(b => Object.assign(b, { ang: b.repos, vit: 0 })),
      billes: [], stock: RF.billes + (reserve || 0), vides2: { g: [], d: [] }, avG: false, avD: false, mouT: -9, servir: T.depart || 1, servirT: 0.5, auto: false, charge: 0, tenu: false, attenteL: 0,
      filetT: 0, neuve: true, clapets: [p.gout === 1, p.gout === 1], voies: [false, false, false], voieLum: Math.floor(h() * 3), adresse: false, seriesVoies: 0, secours: false,
      etiq: M.etiq.map(() => false), etiqT: M.etiq.map(() => -9), ronde: 0, rangs: M.rangs.map(R => R.map(() => true)), rangT: M.rangs.map(() => -1), vides: 0,
      tapeT: T.bouchons.map(() => -9), frondeT: [-9, -9], tourn: (T.tourn || []).map(() => ({ v: 0, a: 0, du: 0 })), glace: (T.glace || []).map(() => 2), glaceT: -1,
      battants: M.battants.map(() => ({ a: 0, v: 0, t: -9 })), bascules: M.bascules.map((q, i) => ({ cote: i % 2 ? -1 : 1, a: (i % 2 ? -1 : 1) * PENTE, v: 0, touche: 0 })), portes: M.battants.concat(M.bascules).map(() => false),
      patrons: (T.patrons || []).map(q => naitre(q, p.dur)), charges: 0, lib: 0, libT: 0, multi: false, cafeT: 0,
      faits: p.missions.map(() => 0), pts: 0, surplus: 0, serie: 0, serieT: -9, tilts: 0, tiltT: -9, evts: [], debloques: 0, echappees: 0,
      st: { missions: 0, rampes: 0, patrons: 0, multibilles: 0, serie: 0 },
    };
    if (T.ronde) s.ronde = Math.floor(h() * M.etiq.length);
    return s;
  }
  const bout = b => [b.x + b.sens * Math.cos(b.ang) * b.long, b.y + Math.sin(b.ang) * b.long];
  const evt = (s, k, x, y, v) => { if (s.evts.length < 60) s.evts.push({ k, x, y, v }); };
  // Points : ils font monter le score du niveau, un peu avant la mission, franchement après (les heures supplémentaires).
  function gagner(s, pts) { s.pts += pts; if (s.reussi) s.surplus += pts; }
  const avance = s => s.faits.reduce((a, v, i) => a + Math.min(1, v / s.p.missions[i][1]), 0) / s.faits.length;
  const PLEIN = 1700;                                                          // points d'heures supplémentaires d'une performance exceptionnelle
  const score = s => arr10(s.p.coef * (s.reussi ? 1000 + 2000 * Math.min(1, s.surplus / PLEIN) : Math.min(950, 750 * avance(s) + Math.min(200, s.pts * 0.12))));
  const enJeu = s => s.billes.filter(b => !b.bloquee).length;
  function mission(s, genre, q, x, y) {
    s.p.missions.forEach(([g, k], i) => {
      if (g !== genre || s.faits[i] >= k) return;
      const av = s.faits[i]; s.faits[i] = Math.min(k, av + q);
      if (s.faits[i] >= k) {
        s.st.missions++; s.reste = Math.min(s.reste + RF.prime, s.p.temps + 10); evt(s, "mission", x, y, g);
        if (!s.reussi && s.faits.every((v, j) => v >= s.p.missions[j][1])) { s.reussi = true; s.reste = Math.min(s.reste, 24); s.filetT = Math.max(s.filetT, 5); evt(s, "reussi", x, y); }
      }
    });
  }
  // Les rayons vidés, plus la part de la rangée la plus entamée.
  function rayons(s, x, y) { const i = s.p.missions.findIndex(m => m[0] === "rang"); if (i < 0) return; const v = s.vides + s.rangs.reduce((a, R) => { const k = R.filter(q => !q).length / R.length; return k < 1 ? Math.max(a, k * 0.9) : a; }, 0); if (v > s.faits[i]) mission(s, "rang", v - s.faits[i], x, y); }
  function toucher(s, x, y) { s.serie = s.t - s.serieT < RF.serie ? s.serie + 1 : 1; s.serieT = s.t; if (s.serie > s.st.serie) s.st.serie = s.serie; evt(s, "choc", x, y, s.serie); if (s.serie % 8 === 0) { gagner(s, PTS.serie); evt(s, "serie", x, y, s.serie); } }

  // Contact d'une bille avec une capsule ; C garde la normale et le point touché. Rend true si la bille touchait.
  const C = { nx: 0, ny: 0, cx: 0, cy: 0 };
  function touche(b, x1, y1, x2, y2, r) {
    const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy || 1)));
    const cx = x1 + u * dx, cy = y1 + u * dy, nx = b.x - cx, ny = b.y - cy, d2 = nx * nx + ny * ny, R = RB + r;
    if (d2 >= R * R) return false;
    const d = Math.sqrt(d2) || 1e-6; C.nx = nx / d; C.ny = ny / d; C.cx = cx; C.cy = cy;
    b.x = cx + C.nx * R; b.y = cy + C.ny * R;
    return true;
  }
  const dans = (b, m) => b.x > m.gx && b.x < m.dx && b.y > m.hy && b.y < m.by;
  const cogne = (b, m) => dans(b, m) && touche(b, m.x1, m.y1, m.x2, m.y2, m.r);
  // Rebond d'élasticité e sur une surface qui se déplace à (sx, sy). Rend la vitesse d'approche.
  function rebond(b, e, sx, sy) { const vn = (b.vx - sx) * C.nx + (b.vy - sy) * C.ny; if (vn < 0) { b.vx -= (1 + e) * vn * C.nx; b.vy -= (1 + e) * vn * C.ny; } return -vn; }
  function rond(b, x, y, r) { const nx = b.x - x, ny = b.y - y, R = r + RB, d2 = nx * nx + ny * ny; if (d2 >= R * R || !d2) return false; const d = Math.sqrt(d2); C.nx = nx / d; C.ny = ny / d; C.cx = x + C.nx * r; C.cy = y + C.ny * r; b.x = x + C.nx * R; b.y = y + C.ny * R; return true; }
  const bondir = (b, min) => { const vn = b.vx * C.nx + b.vy * C.ny, so = Math.max(-vn, min); b.vx += (so - vn) * C.nx; b.vy += (so - vn) * C.ny; };

  function servir(s, auto) { s.billes.push({ x: 341, y: 545, vx: 0, vy: 0, lane: true, auto, pret: false, immunT: 0, z: 0 }); s.neuve = true; s.attenteL = 0; s.charge = 0; evt(s, "servie", 341, 540); }
  function lancer(s, b, force) { b.vy = -Math.sqrt((915 + 235 * force) ** 2 * s.p.g / 820 + 2.12 * s.p.g * s.M.E); b.vx = -2 - 4 * s.h(); b.pret = false; evt(s, "lance", 341, 540, force); }

  // Une porte passée : sa lampe s'allume ; toutes passées, un bonus et l'on recommence.
  function porte(s, i, pts, x, y, k) { gagner(s, pts); evt(s, k, x, y, i); if (s.portes[i]) return; s.portes[i] = true; if (s.portes.length > 1 && s.portes.every(Boolean)) { s.portes.fill(false); gagner(s, PTS.portes); evt(s, "portes", x, y); } }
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
      b.vx *= 0.96; b.vy *= 0.96; if (s.t - q.t > 0.25) porte(s, i, PTS.porte, b.x, b.y, "porte"); q.t = s.t;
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

  function perdre(s, b) {
    s.billes.splice(s.billes.indexOf(b), 1);
    if (s.filetT > 0 && !s.fini) { s.servir++; s.servirT = 0.4; s.auto = true; evt(s, "filet", b.x, 540); return; }
    evt(s, "perdue", b.x, 540);
    if (enJeu(s) + s.servir > 0) { if (enJeu(s) + s.servir <= 1) s.multi = false; return; }
    s.multi = false; s.serie = 0;
    if (s.reussi) { s.fini = true; return; }
    s.stock--;
    if (s.stock <= 0) { s.fini = true; s.panne = "plus de bille"; return; }
    s.servir = 1; s.servirT = RF.attente; s.auto = false;
    if (s.p.gout === 1) s.clapets = [true, true];
  }

  // Frappe franche (niveaux marqués franc) : l'objectif ne compte que pour une bille envoyée par un batteur, et un batteur martelé dans le
  // vide ne compte plus. Un appui est vide si aucune bille n'est à portée d'un batteur ; au troisième en VIDE secondes, il est mou.
  const VIDE = 5, VIDES = 3;
  function appuis(s) {
    for (const [c, av] of [["g", "avG"], ["d", "avD"]]) {
      if (s[c] && !s[av] && !s.billes.some(b => b.pret)) { const L = s.vides2[c]; while (L.length && s.t - L[0] > VIDE) L.shift(); if (!s.bat.some(q => s.billes.some(b => !b.lane && !b.rampe && Math.abs(b.x - q.x - q.sens * q.long / 2) < q.long / 2 + 16 && b.y > q.y - 50 && b.y < q.y + 44))) L.push(s.t); }
      s[av] = s[c];
    }
  }
  const martele = (s, c) => s.vides2[c].filter(t => s.t - t < VIDE).length >= VIDES;
  // La bille vaut-elle pour l'objectif ? Sinon, le dire, une fois de temps en temps.
  function vaut(s, b, x, y) { if (!s.p.franc || b.franche) return true; if (s.t - s.mouT > 2.5) { s.mouT = s.t; evt(s, "mou", x, y, martele(s, "g") || martele(s, "d")); } return false; }

  function unPas(s) {
    const dt = PAS, p = s.p, T = s.T, M = s.M;
    s.t += dt; if (p.franc) appuis(s);
    for (const b of s.bat) {
      if (b.lacheT > 0) b.lacheT -= dt; const vise = (b.d ? s.d : s.g) && !(b.lacheT > 0) ? b.leve : b.repos, av = b.ang, w = vise < av ? -RF.monte : vise > av ? RF.descend : 0;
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
    if (active) { s.reste -= dt; s.joue += dt; if (s.filetT > 0) s.filetT -= dt; if (s.reste <= 0) { s.reste = 0; s.fini = true; if (!s.reussi) s.panne = "temps écoulé"; return; } }
    if (s.cafeT > 0) s.cafeT -= dt;
    balancer(s, dt);
    // Tourniquets, rangées à relever, glace à reformer, patrons.
    for (const q of s.tourn) if (q.du > 0) { q.a += q.v * dt; q.v = Math.max(6, q.v * (1 - 0.9 * dt)); if (q.a > Math.PI) { q.a -= Math.PI; q.du--; gagner(s, PTS.tour); if (!q.du) q.a = 0; } }
    s.rangT.forEach((v, i) => { if (v > 0 && s.t > v && !s.billes.some(b => M.rangs[i].some(m => dans(b, m)))) { s.rangs[i].fill(true); s.rangT[i] = -1; evt(s, "releve", M.rangs[i][1].x1, M.rangs[i][1].y1, i); } });
    if (s.glaceT > 0 && s.t > s.glaceT && !s.billes.some(b => T.glace.some(o => Math.hypot(b.x - o[0], b.y - o[1]) < o[2] + 20))) { s.glace.fill(2); s.glaceT = -1; }
    for (const q of s.patrons) if (!q.mort) { q.t += dt; const x = q.x0 + q.amp * Math.sin(q.t * 6.2832 / q.per * (q.pv <= q.max / 2 ? 1.3 : 1)); q.vx = Math.max(-300, Math.min(300, (x - q.x) / dt)); q.x += q.vx * dt; }
    // Libération des billes chargées : l'une après l'autre.
    if (s.lib > 0 && (s.libT -= dt) <= 0) { const b = s.billes.find(b => b.bloquee); s.lib--; s.libT = 0.55; if (b) { b.bloquee = false; b.puits = null; b.vx = (s.h() - 0.5) * 160; b.vy = 230 + 40 * s.h(); b.immunT = 0.7; evt(s, "sort", b.x, b.y); } }

    for (let k = s.billes.length - 1; k >= 0; k--) { const b = s.billes[k]; if (!b) continue; if (b.immunT > 0) b.immunT -= dt; if (b.bloquee) continue; if (b.puits) dansPuits(s, b, dt); else if (b.rampe) surRampe(s, b, dt); else libre(s, b, dt); if (s.fini) return; if (s.billes[k] === b) debloquer(s, b); }
    for (let i = 0; i < s.billes.length; i++) for (let j = i + 1; j < s.billes.length; j++) {        // deux billes se choquent
      const a = s.billes[i], b = s.billes[j]; if (a.bloquee || b.bloquee || a.rampe || b.rampe || a.puits || b.puits || a.lane !== b.lane) continue;
      const nx = b.x - a.x, ny = b.y - a.y, d = Math.hypot(nx, ny); if (d >= 2 * RB || !d) continue;
      const ux = nx / d, uy = ny / d, m = (2 * RB - d) / 2, vn = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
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
    if (b.pret || b.puits || b.bloquee) { b.c1 = b.c2 = b.c3 = b.c4 = b.an = null; return; }
    const pts = s.pts !== b.vuPts; b.vuPts = s.pts;
    const q = !b.rampe && !b.lane && s.bat.find(q => (q.d ? s.d : s.g) && Math.hypot(b.x - q.x, b.y - q.y) < q.long + 24 && b.y < q.y + 12);
    const c1 = cadre(b, "c1", s.t, b.x, b.y, 46), c2 = cadre(b, "c2", s.t, b.x, b.y, 110, pts), c3 = cadre(b, "c3", s.t, b.x, b.y, 110), c4 = cadre(b, "c4", s.t, b.x, b.y, 62);
    if (!b.an || Math.hypot(b.x - b.an[0], b.y - b.an[1]) > 30) b.an = [b.x, b.y, s.t];
    const ferme = s.t - b.an[2] > 1.8;                                         // dernier recours : toujours là après 1,8 s, le batteur relâché n'a pas suffi
    if (!ferme && c1 < (q ? 1.3 : 1.5) && c2 < 1.95 && c3 < 6 && !(q && c4 > 1.55)) return;
    b.c1 = b.c2 = b.c3 = b.c4 = null; s.debloques++;
    if (q && !ferme) { for (const z of s.bat) if (!!z.d === !!q.d) z.lacheT = LACHE; evt(s, "lache", b.x, b.y); return; }
    if (q) for (const z of s.bat) z.lacheT = LACHE;
    if (b.rampe) b.v = b.passe ? 260 : -160; else { b.vx = b.lane ? 0 : (s.h() - 0.5) * 380; b.vy = -360; }
    evt(s, "pousse", b.x, b.y);
  }
  function dansPuits(s, b, dt) {
    const o = s.T.puits[b.puits - 1]; b.x += (o.x - b.x) * Math.min(1, dt * 14); b.y += (o.y - b.y) * Math.min(1, dt * 14);
    if ((b.puitsT -= dt) > 0) return;
    b.puits = null; b.immunT = 0.7; b.vx = o.vx * (o.cafe ? 0.85 + 0.3 * s.h() : (s.h() - 0.5) * 2.4); b.vy = o.vy * (0.9 + 0.2 * s.h()); evt(s, "sort", b.x, b.y);
  }
  function entrerPuits(s, b, i) {
    const o = s.T.puits[i]; b.puits = i + 1; b.puitsT = 0.8; b.vx = b.vy = 0;
    if (o.charge && !s.multi) {
      s.charges++; gagner(s, PTS.puits); mission(s, "charge", 1, o.x, o.y); evt(s, "charge", o.x, o.y, s.charges);
      b.bloquee = true;
      if (s.charges >= 2) { s.charges = 0; s.multi = true; s.st.multibilles++; s.lib = s.billes.filter(q => q.bloquee).length; s.libT = 1; s.servir = 1; s.servirT = 1.4; s.auto = true; s.filetT = Math.max(s.filetT, 9); evt(s, "multi", o.x, o.y); }
      else { s.servir = 1; s.servirT = 0.7; s.auto = false; }
    } else if (o.charge) { gagner(s, PTS.jackpot); mission(s, "jackpot", 1, o.x, o.y); evt(s, "jackpot", o.x, o.y); }
    else if (o.cafe) { gagner(s, PTS.puits); if (s.cafeT <= 0) { s.cafeT = 20; s.reste = Math.min(s.reste + 6, s.p.temps + 10); evt(s, "cafe", o.x, o.y); } else evt(s, "puits", o.x, o.y); }
  }
  function surRampe(s, b, dt) {
    const r = s.M.rampes[b.rampe - 1], q = r.en(b.s), q2 = r.en(Math.min(r.long, b.s + 4));
    b.v += (s.p.g * r.doux * q.ty - 620 * (q2.z - q.z) / 4) * dt;
    if (b.s > r.long * 0.42 && !b.passe) { b.passe = true; gagner(s, PTS.rampe); s.st.rampes++; toucher(s, q.x, q.y); evt(s, "rampe", q.x, q.y); if (vaut(s, b, q.x, q.y)) mission(s, "rampe", 1, q.x, q.y); }
    if (b.passe && b.v < r.mini) b.v = Math.min(r.mini, b.v + 900 * dt);
    b.v = Math.min(b.v, 620); b.s += b.v * dt;
    if (b.s <= 0) { const e = r.en(0); b.x = e.x; b.y = e.y + 4; b.vx = -e.tx * 60 + (s.h() - 0.5) * 30; b.vy = Math.max(70, -b.v); b.rampe = 0; b.z = 0; b.immunT = 0.35; return; }
    if (b.s >= r.long) { const e = r.en(r.long), v = Math.min(b.v, 240); b.x = e.x; b.y = e.y; b.vx = e.tx * v * 0.4; b.vy = e.ty * v; b.rampe = 0; b.z = 0; return; }
    const e = r.en(b.s); b.x = e.x; b.y = e.y; b.z = e.z; b.vx = e.tx * b.v; b.vy = e.ty * b.v;
  }
  function libre(s, b, dt) {
    const T = s.T, M = s.M, E = M.E, ax = b.x, ay = b.y;
    if (b.pret) { b.x = 341; b.y = 545 + 9 * s.charge; b.vx = b.vy = 0; return; }
    b.vy += s.p.g * dt;
    if (T.zones) for (const z of T.zones) if (b.x > z.x && b.x < z.x + z.w && b.y > z.y && b.y < z.y + z.h && !b.lane) { const f = z.per ? Math.sin(s.t * 6.2832 / z.per) : 1; b.vx += z.ax * f * dt; b.vy += z.ay * f * dt; }
    b.vx *= 1 - 0.06 * dt; b.vy *= 1 - 0.06 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.lane) {
      if (b.y > 545 && b.vy >= 0) { b.y = 545; if (b.vy > 60) b.vy *= -0.25; else { b.vx = b.vy = 0; if (!b.pret) { b.pret = true; s.attenteL = 0; } } }
      if (b.x < 321) { b.lane = false; if (s.neuve) { s.neuve = false; if (!s.multi) s.filetT = Math.max(s.filetT, s.p.filet); s.voieLum = Math.floor(s.h() * 3); s.adresse = !b.auto; } }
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
    for (let i = 0; i < 2; i++) {
      const f = M.frondes[i];
      if (cogne(b, f.ab)) rebond(b, 0.45, 0, 0); if (cogne(b, f.bc)) rebond(b, 0.45, 0, 0);
      if (!cogne(b, f.ac)) continue;
      const vn = b.vx * f.n[0] + b.vy * f.n[1];
      if (C.nx * f.n[0] + C.ny * f.n[1] > 0.3 && vn < -50) { const so = Math.max(-vn, RF.fronde); b.vx += (so - vn) * f.n[0]; b.vy += (so - vn) * f.n[1]; gagner(s, PTS.fronde); s.frondeT[i] = s.t; toucher(s, C.cx, C.cy); }
      else rebond(b, 0.45, 0, 0);
    }
    if (!b.lane && s.portes.length) pousser(s, b, ax, ay);
    for (const o of M.plots) if (rond(b, o[0], o[1], o[2])) rebond(b, 0.6, 0, 0);
    for (let i = 0; i < T.bouchons.length; i++) { const o = T.bouchons[i]; if (rond(b, o[0], o[1], o[2])) { bondir(b, RF.kick); gagner(s, PTS.bouchon); s.tapeT[i] = s.t; toucher(s, C.cx, C.cy); } }
    for (let i = 0; i < M.etiq.length; i++) {
      if (!cogne(b, M.etiq[i]) || rebond(b, 0.5, 0, 0) < 40) continue;
      const x = C.cx, y = C.cy; toucher(s, x, y); s.etiqT[i] = s.t;
      if (T.ronde) { if (i !== s.ronde) { gagner(s, PTS.deja); continue; } gagner(s, PTS.etiquette * 2); s.ronde = (i + 1 + Math.floor(s.h() * (M.etiq.length - 1))) % M.etiq.length; mission(s, "ronde", 1, x, y); evt(s, "ronde", x, y); continue; }
      if (s.etiq[i]) { gagner(s, PTS.deja); continue; }
      if (!vaut(s, b, x, y)) { gagner(s, PTS.deja); continue; }
      s.etiq[i] = true; gagner(s, PTS.etiquette); mission(s, "etiq", 1, x, y); evt(s, "etiq", x, y);
      if (s.etiq.every(Boolean)) { s.etiq.fill(false); gagner(s, PTS.rang); evt(s, "lot", x, y); }
    }
    for (let i = 0; i < M.rangs.length; i++) for (let j = 0; j < M.rangs[i].length; j++) {
      if (!s.rangs[i][j] || !cogne(b, M.rangs[i][j]) || rebond(b, 0.4, 0, 0) < 40) continue;
      const x = C.cx, y = C.cy; if (!vaut(s, b, x, y)) { gagner(s, PTS.deja); toucher(s, x, y); continue; }
      s.rangs[i][j] = false; gagner(s, PTS.cible); toucher(s, x, y); evt(s, "cible", x, y);
      rayons(s, x, y);
      if (s.rangs[i].every(v => !v)) { s.rangT[i] = s.t + (s.patrons.some(q => q.nom === "automate" && !q.mort) ? 9 : 2.5); s.vides++; gagner(s, PTS.rang); evt(s, "rang", x, y); rayons(s, x, y); }
    }
    for (let i = 0; i < s.tourn.length; i++) { const m = T.tourn[i]; if (b.x > m[0] && b.x < m[2] && (ay - m[1]) * (b.y - m[1]) < 0) { const q = s.tourn[i]; q.v = Math.min(40, Math.abs(b.vy) / 14); q.du = Math.min(9, 1 + Math.round(Math.abs(b.vy) / 110)); evt(s, "tour", b.x, b.y); } }
    if (T.glace) for (let i = 0; i < T.glace.length; i++) {
      const o = T.glace[i]; if (!s.glace[i] || !rond(b, o[0], o[1], o[2])) continue;
      const v = rebond(b, 0.75, 0, 0); if (v < 60) continue;
      s.glace[i]--; gagner(s, PTS.glace); toucher(s, C.cx, C.cy); evt(s, s.glace[i] ? "fele" : "brise", o[0], o[1]);
      if (!s.glace[i]) { mission(s, "glace", 1, o[0], o[1]); if (s.glace.every(v => !v)) { s.glaceT = s.t + 2.5; gagner(s, PTS.rang); } }
    }
    for (const q of s.patrons) {
      if (q.mort) continue;
      const px = Math.max(q.x - q.w / 2 + 6, Math.min(q.x + q.w / 2 - 6, b.x)), py = Math.max(q.y - q.h / 2 + 6, Math.min(q.y + q.h / 2 - 6, b.y));
      if (!rond(b, px, py, 6)) { if (Math.abs(b.x - q.x) < q.w / 2 - 6 && Math.abs(b.y - q.y) < q.h / 2 - 6) { b.y = q.y + q.h / 2 + RB; b.vy = Math.abs(b.vy); } continue; }
      const v = rebond(b, 0.7, q.vx, 0); if (v < 70 || s.t - q.coupT < 0.18) continue;
      q.coupT = s.t; q.pv--; gagner(s, PTS.patron); toucher(s, C.cx, C.cy);
      const total = s.patrons.reduce((a, z) => a + z.max + (z.puis && !z.ne ? z.puis.reduce((c, w) => c + w.pv, 0) : 0), 0), part = 1 / total;
      if (q.pv > 0) { evt(s, "coup", C.cx, C.cy); mission(s, "patron", part * 0.96, q.x, q.y); continue; }
      q.mort = s.t; q.ne = true; evt(s, "abattu", q.x, q.y);
      if (q.puis) { mission(s, "patron", part * 0.96, q.x, q.y); s.patrons.push(...q.puis.map(z => naitre(z, s.p.dur))); evt(s, "dedouble", q.x, q.y); }
      else if (s.patrons.every(z => z.mort)) { gagner(s, PTS.abattu); s.st.patrons++; mission(s, "patron", 1, q.x, q.y); }
      else mission(s, "patron", part * 0.96, q.x, q.y);
      break;
    }
    // Un patron abattu revient pendant les heures supplémentaires ou tant que d'autres missions restent : il vaut toujours des points.
    if (s.patrons.length && s.patrons.every(z => z.mort && s.t - z.mort > 6)) { const y = s.patrons[0].y; if (!s.billes.some(q => Math.abs(q.y - y) < 40)) s.patrons = T.patrons.map(q => naitre(q, s.p.dur)); }
    if (T.puits && !(b.immunT > 0)) for (let i = 0; i < T.puits.length; i++) { const o = T.puits[i]; if (Math.hypot(b.x - o.x, b.y - o.y) < 11 && Math.hypot(b.vx, b.vy) < 680) { entrerPuits(s, b, i); return; } }
    if (M.rampes.length && !(b.immunT > 0) && !b.lane) for (let i = 0; i < M.rampes.length; i++) {
      const r = M.rampes[i], e = r.entree; if (Math.abs(b.x - e[0]) > 14 || b.y > e[1] || b.y < e[1] - 14 || b.vy > -40) continue;
      b.rampe = i + 1; b.s = 1 + e[1] - b.y; b.v = Math.hypot(b.vx * 0.3, b.vy); b.passe = false; return;
    }
    // Les voies du haut : une lampe par voie ; les trois allumées tendent le filet, puis offrent la bille de secours.
    if (!b.lane && ay < 76 - E && b.y >= 76 - E) for (let i = 0; i < 3; i++) if (Math.abs(b.x - VOIES[i]) < 18) {
      if (s.adresse && i === s.voieLum) { gagner(s, PTS.adresse); s.filetT += 5; evt(s, "adresse", b.x, b.y); }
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
  const coeur = { plan, creer, pas, unPas, secouer, score, avance, enJeu, bout, reserveApres, PAS, RB, RF, PTS, PLEIN, TABLES, DESSINES, BATTEURS, ETAGE };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; return; }
  /* ================= Le dessin ================= */
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";   // chargé une fois pour toutes les tables ; sans l'image, un P
  const { W, N, C: CR, Y, O, P, V, G, R, monter, boucle, texte, trait, vib } = PharmacoSocle, H = 620, HAUT = 52;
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
    { sol: ["#6A300C", "#D08A3A"], mur: "#FFFBF2", vif: "#D8402B", clair: "#F6CF95" }, { sol: ["#26076D", "#9A3BA8"], mur: "#ECD567", vif: "#3E9B76", clair: "#E5B4D9" }];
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
  ];

  const ROND = { x: AXE, y: 391, r: 37 };                                      // le logo de l'unité, au centre du plateau
  function peindre(p, s, r, logo) {                                                  // décor fixe, rampes comprises ; r : pixels par unité
    const T = p.T, M = s.M, th = THEMES[T.theme], E = M.E, S = surplus(E), plat = toile(W * r, (600 + E) * r), f = plat.getContext("2d"); f.scale(r, r); f.translate(0, E);
    let q = f.createLinearGradient(0, 0, 0, 580); q.addColorStop(0, th.sol[0]); q.addColorStop(0.55, th.sol[1]); q.addColorStop(1, th.sol[0]); f.fillStyle = q; f.fillRect(0, 0, W, 600);
    if (E) { q = f.createLinearGradient(0, -E, 0, 0); q.addColorStop(0, th.sol[1]); q.addColorStop(1, th.sol[0]); f.fillStyle = q; f.fillRect(0, -E, W, E + 1); f.save(); f.beginPath(); f.rect(0, -E, W, E + 44); f.clip(); f.translate(0, -E); f.globalAlpha = 0.3; MOTIFS[T.theme](f); f.restore(); f.save(); f.beginPath(); f.rect(0, 44, W, 560); f.clip(); }
    f.globalAlpha = 0.3; MOTIFS[T.theme](f); f.globalAlpha = 1; if (E) f.restore();
    // L'étage : un plancher plus clair, sa bordure hachurée au bord du vide.
    if (E) { f.fillStyle = "rgba(255,255,255,.1)"; f.beginPath(); f.moveTo(10, -E); f.lineTo(328, -E); f.lineTo(328, -26); f.lineTo(232, 24); f.lineTo(106, 24); f.lineTo(10, -26); f.fill(); f.fillStyle = "rgba(4,0,20,.38)"; f.beginPath(); f.moveTo(10, -20); f.lineTo(106, 28); f.lineTo(232, 28); f.lineTo(328, -20); f.lineTo(328, 16); f.lineTo(232, 62); f.lineTo(106, 62); f.lineTo(10, 16); f.fill(); }
    f.strokeStyle = th.clair; f.globalAlpha = 0.55; f.lineWidth = 2; f.beginPath(); f.ellipse(180, 110 - E, 150, 74, 0, Math.PI, 0); f.stroke();   // filets peints
    f.beginPath(); f.moveTo(112, 520); f.lineTo(AXE, 548); f.lineTo(226, 520); f.stroke(); f.globalAlpha = 1;
    // Au centre, le logo de la pharmacotechnie sur son jeton, cerclé de lampes.
    q = f.createRadialGradient(ROND.x, ROND.y, ROND.r, ROND.x, ROND.y, ROND.r + 16); q.addColorStop(0, "rgba(6,0,30,.6)"); q.addColorStop(1, "rgba(6,0,30,0)"); f.fillStyle = q; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r + 16, 0, 6.3); f.fill();
    q = f.createLinearGradient(ROND.x - 40, ROND.y - 40, ROND.x + 40, ROND.y + 40); q.addColorStop(0, "#FFF6CF"); q.addColorStop(0.5, "#C9A53A"); q.addColorStop(1, "#7A5A12"); f.fillStyle = q; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r + 3, 0, 6.3); f.fill(); f.fillStyle = "#FFFBF2"; f.beginPath(); f.arc(ROND.x, ROND.y, ROND.r, 0, 6.3); f.fill();
    if (logo) f.drawImage(logo, ROND.x - ROND.r + 3, ROND.y - ROND.r + 3, 2 * ROND.r - 6, 2 * ROND.r - 6); else texte(f, "P", ROND.x, ROND.y + 2, 48, N);
    f.fillStyle = "rgba(8,2,30,.34)"; f.fillRect(332, 90 - E, 18, 490 + E);
    for (const m of M.battants) { f.strokeStyle = "rgba(255,251,242,.5)"; f.lineWidth = 1.5; f.setLineDash([4, 4]); f.beginPath(); f.arc(m.x1, m.y1, m.l, Math.atan2(m.ty, m.tx) - 1, Math.atan2(m.ty, m.tx) + 1); f.stroke(); f.setLineDash([]); }          // le débattement des portes, peint au sol
    for (const m of M.bascules) { f.fillStyle = "rgba(4,0,20,.3)"; f.strokeStyle = th.mur; f.lineWidth = 1.5; f.beginPath(); f.arc(m.x, m.y, m.l + 4, 0, 6.3); f.fill(); f.stroke(); }
    if (T.zones) for (const z of T.zones) if (!z.vent) { f.fillStyle = "#23262B"; f.fillRect(z.x, z.y, z.w, z.h); f.strokeStyle = "#C9CCD1"; f.lineWidth = 2.5; f.strokeRect(z.x, z.y, z.w, z.h); }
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
    for (const [, L, i] of trie) volume(g, L, 0, i >= COMMUNS.length ? 15 : 13, i === 0 ? 6 : 4.4, teinte(i >= COMMUNS.length || i > 4 ? th.mur : "#8A83A6", -0.55), i >= COMMUNS.length || i > 4 ? th.mur : "#CFCAE0");
    q = g.createLinearGradient(0, Y1, 0, H); q.addColorStop(0, "#4A2016"); q.addColorStop(0.2, "#8C4A2C"); q.addColorStop(1, "#2A0F18"); g.fillStyle = q; g.fillRect(0, Y1 + 6, W, H); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, Y1 + 6, W, 1.2);
    // Les plaques de consignes, de part et d'autre de la sortie.
    texte(g, "PHARMACOTECHNIE", 180, H - 7.5, 8, "rgba(255,251,242,.75)");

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
    const { cv, ctx, xDe, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "Le flipper du préparatoire. Batteur gauche : flèche gauche, touche S ou moitié gauche de l'écran. Batteur droit : flèche droite, touche L ou moitié droite. Lancer la bille : tenir puis relâcher un batteur. Secouer la table, trois fois par niveau : barre d'espace, ou toucher l'afficheur en haut.");
    let clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, decor = null, rDecor = 0, affiche = 0, dit = -1, secousse = 0, msg = "", msgT = -9, msgC = Y, tic = 0, tFin = 0, ventil = 0, horl = 0;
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
    const tactiles = e => {
      auDoigt = true; if (e.cancelable && e.target === cv) e.preventDefault();
      if (e.type === "touchstart") { if (partir()) return; for (const d of e.changedTouches) if (enHaut(d.clientY)) secouerTable(); }
      doigts.clear(); for (const d of e.touches) if (d.target === cv && !enHaut(d.clientY)) doigts.set("t" + d.identifier, xDe(d) < W / 2 ? "g" : "d"); maj();
    };
    const appui = e => { if (auDoigt && e.pointerType === "touch") return; e.preventDefault(); cv.focus({ preventScroll: true }); if (partir()) return; if (enHaut(e.clientY)) return secouerTable(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} doigts.set(e.pointerId, (e.button === 2 || xDe(e) >= W / 2) ? "d" : "g"); maj(); };
    const relache = e => { doigts.delete(e.pointerId); maj(); }, survol = e => { if (e.pointerType === "mouse" && !e.buttons && doigts.has(e.pointerId)) relache(e); };
    const cote = e => { const k = e.key; return k === "ArrowLeft" || k === "s" || k === "S" ? "g" : k === "ArrowRight" || k === "l" || k === "L" ? "d" : null; }, champ = e => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "");
    const enfonce = e => { if (champ(e) || e.ctrlKey || e.metaKey || e.altKey) return; const c = cote(e), autre = e.key === " " || e.key === "ArrowUp" || e.key === "Enter"; if (!c && !autre) return; e.preventDefault(); if (e.repeat) return; if (partir()) return; if (c) { touches[c] = true; maj(); } else if (e.key !== "Enter") secouerTable(); };
    const leve = e => { const c = cote(e); if (c) { touches[c] = false; maj(); } }, lache = () => { doigts.clear(); touches.g = touches.d = false; maj(); }, cache = () => { if (document.hidden) lache(); else rDecor = 0; };
    const ECOUTES = [[cv, "pointerdown", appui], [cv, "pointerup", relache], [cv, "pointercancel", relache], [cv, "lostpointercapture", relache], [cv, "pointermove", survol], [window, "pointerup", relache], [window, "touchend", tactiles], [window, "touchcancel", tactiles], [document, "visibilitychange", cache], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", lache], ...["touchstart", "touchmove", "touchend", "touchcancel"].map(n => [cv, n, tactiles, { passive: false }])];
    ECOUTES.forEach(([c, n, f, o]) => c.addEventListener(n, f, o));
    const retirer = () => ECOUTES.forEach(([c, n, f, o]) => c.removeEventListener(n, f, o));

    /* ----- petites images préparées une fois ----- */
    const sprite = (cle, w, h, f) => { const r = cv.width / W; let v = sprites[cle]; if (!v || v.r !== r) { const c = toile(w * r, h * r), g = c.getContext("2d"); g.scale(r, r); g.translate(w / 2, h / 2); f(g); v = sprites[cle] = { c, r, w, h }; } return v; };
    const poser = (v, x, y, k) => { k = k || 1; ctx.drawImage(v.c, x - v.w / 2 * k, y - v.h / 2 * k, v.w * k, v.h * k); };
    const halo = c => sprite("halo" + c, 80, 80, g => { const q = g.createRadialGradient(0, 0, 2, 0, 0, 40); q.addColorStop(0, c); q.addColorStop(0.35, c + "77"); q.addColorStop(1, c + "00"); g.fillStyle = q; g.fillRect(-40, -40, 80, 80); });
    const eclairer = (x, y, z, c, a, k) => { if (a <= 0.02 || ALLEGE.cran) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; poser(halo(c), px(x, y), py(y, z), (k || 1) * ech(y)); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; };
    const bille = () => sprite("bille", 22, 22, g => {
      let q = g.createRadialGradient(-2.6, -3.4, 0.5, 0, 0, RB + 0.6); q.addColorStop(0, "#FFFFFF"); q.addColorStop(0.28, "#E9E7F1"); q.addColorStop(0.62, "#A9A4BD"); q.addColorStop(0.86, "#5E5878"); q.addColorStop(1, "#2B2542"); g.fillStyle = q; g.beginPath(); g.arc(0, 0, RB + 0.4, 0, 6.3); g.fill();
      g.save(); g.clip(); q = g.createLinearGradient(0, 1, 0, 8); q.addColorStop(0, "rgba(0,0,0,0)"); q.addColorStop(1, th.clair); g.globalAlpha = 0.55; g.fillStyle = q; g.fillRect(-9, 1, 18, 9); g.restore();
      g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(-2.8, -3.8, 2.4, 1.5, -0.6, 0, 6.3); g.fill(); });
    // Un bouchon de flacon serti : jupe d'aluminium, disque de couleur, reflet.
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

    /* ----- les pièces mobiles ----- */
    const ombre = (x, y, r, dx, dy, a) => { ctx.fillStyle = "rgba(4,0,20," + a + ")"; ctx.beginPath(); ctx.ellipse(px(x, y) + dx, py(y) + dy, r, r * 0.8, 0, 0, 6.3); ctx.fill(); };
    function dBille(b) {
      if (b.bloquee || b.puits) { const o = T.puits[(b.puits || 1) - 1]; ctx.globalAlpha = 0.75; poser(bille(), px(o.x, o.y), py(o.y, 1), ech(o.y) * 0.86); ctx.globalAlpha = 1; return; }
      const k = ech(b.y), z = (b.z || 0) + (b.z ? 3 : 7), x = px(b.x, b.y), y = py(b.y, z);
      if (!b.z) ombre(b.x, b.y, 8 * k, 4, 5, 0.42);
      const q = trainee.get(b) || []; if (!calme && !ALLEGE.cran && Math.hypot(b.vx, b.vy) > 260) { ctx.lineCap = "butt"; ctx.globalCompositeOperation = "lighter"; for (let i = 1; i < q.length; i++) { const u = i / q.length; ctx.globalAlpha = u * 0.42; ctx.strokeStyle = s.multi ? P : s.reussi ? Y : th.clair; ctx.lineWidth = 2 * RB * k * (0.25 + 0.6 * u); ctx.beginPath(); ctx.moveTo(q[i - 1][0], q[i - 1][1]); ctx.lineTo(q[i][0], q[i][1]); ctx.stroke(); } ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
      q.push([x, y]); if (q.length > 9) q.shift(); trainee.set(b, q);
      if (!b.z && !ALLEGE.cran) { ctx.save(); ctx.globalAlpha = 0.2; ctx.translate(x, py(b.y) + 9 * k); ctx.scale(1, -0.75); poser(bille(), 0, 0, k * 0.95); ctx.restore(); }          // reflet dans le vernis
      poser(bille(), x, y, k); if (p.franc && b.franche && !b.lane) { ctx.strokeStyle = "#7BE0B0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, (RB + 2.5) * k, 0, 6.3); ctx.stroke(); }   // cerclée de vert : elle compte pour la mission
      T.bouchons.forEach((o, i) => { const u = lueur("b" + i), d = Math.hypot(b.x - o[0], b.y - o[1]); if (u > 0 && d < 90) eclairer(b.x + (o[0] - b.x) / d * 5, b.y + (o[1] - b.y) / d * 5, 8, [O, G, P, Y][(i + T.theme) % 4], u * 0.8, 0.22); });   // le bouchon allumé se voit dans la bille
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
      if (q.nom === "automate") {
        const b = boite(q, z, "#C5D2E6", "#6E85AB", "#17233A"), l = choc > 0 ? R : "#7BE0B0";
        ctx.fillStyle = "#17233A"; ctx.beginPath(); ctx.roundRect(b.tx - 24, b.ty - 9, 48, 17, 5); ctx.fill(); const v = Math.sign(q.vx) * 2.5; ctx.fillStyle = l; for (const c of [-11, 11]) { ctx.beginPath(); ctx.arc(b.tx + c + v, b.ty - 1, choc > 0 ? 3 : 4.4, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = "#17233A"; for (let i = -3; i < 4; i++) ctx.fillRect(b.fx + i * 7 - 2, b.fy - 4, 4, 8);
        ctx.strokeStyle = "#17233A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.tx, b.ty - 13); ctx.lineTo(b.tx, b.ty - 23); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(b.tx, b.ty - 25, 3.4, 0, 6.3); ctx.fill();
      } else if (q.nom === "colis") {
        const g = q.w > 60, b = boite(q, z, "#D9A25C", "#A86E30", "#4A2608"); ctx.fillStyle = "#F4DDB0"; ctx.fillRect(b.tx - (g ? 7 : 4), b.ty - q.h * 0.46, g ? 14 : 8, q.h * 0.92); ctx.fillRect(b.fx - (g ? 7 : 4), b.fy - b.fh / 2 + 1, g ? 14 : 8, b.fh - 2);
        ctx.fillStyle = "#4A2608"; const e = g ? 21 : 12, r = choc > 0 ? 1.6 : g ? 3.6 : 2.4; for (const c of [-e, e]) { ctx.beginPath(); ctx.arc(b.fx + c, b.fy - 1, r, 0, 6.3); ctx.fill(); }
        ctx.strokeStyle = "#4A2608"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.fx - e - 5, b.fy - 7); ctx.lineTo(b.fx - e + 5, b.fy - 4); ctx.moveTo(b.fx + e + 5, b.fy - 7); ctx.lineTo(b.fx + e - 5, b.fy - 4); ctx.stroke(); if (g) texte(ctx, "FRAGILE", b.tx - 24, b.ty + 1, 7, "#A8321E");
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
    function lampes() {
      LAMPES.length = 0;
      for (let i = 0; i < 3; i++) { const vise = s.adresse && i === s.voieLum || s.billes.some(b => b.lane && !b.auto) && s.neuve && i === s.voieLum; lampe(VOIES[i], 74 - E, "r", vise ? O : Y, s.voies[i] ? 1 : vise ? douce() : 0.08); }
      M.etiq.forEach((m, i) => { const hz = m.y1 === m.y2, x = hz ? (m.x1 + m.x2) / 2 : m.x1 < AXE ? m.x1 + 17 : m.x1 - 17, y = hz ? m.y1 + 19 : (m.y1 + m.y2) / 2, on = T.ronde ? i === s.ronde : reste1("etiq") && !s.etiq[i]; lampe(x, y, "f", T.ronde ? Y : s.etiq[i] ? G : Y, T.ronde ? (on ? 1 : 0) : s.etiq[i] ? 0.9 : on ? douce(i) : 0.15, hz ? 0 : m.x1 < AXE ? -1.57 : 1.57); });
      M.rangs.forEach((Q, i) => { const m = Q[1], hz = m.y1 === m.y2, x = hz ? (m.x1 + m.x2) / 2 : m.x1 < AXE ? m.x1 + 22 : m.x1 - 22, y = hz ? m.y1 + 24 : (m.y1 + m.y2) / 2; lampe(x, y, "f", th.vif, reste1("rang") && s.rangs[i].some(Boolean) ? douce(i) : 0.12, hz ? 0 : m.x1 < AXE ? -1.57 : 1.57); });
      M.rampes.forEach(r => { for (let i = 0; i < 3; i++) lampe(r.entree[0], r.entree[1] + 22 + i * 22, "f", O, reste1("rampe") || s.reussi ? douce(-i * 1.1) : 0.12); });
      M.battants.forEach((m, i) => lampe((m.x1 + m.x2) / 2, m.y1 + 20, "r", G, s.portes[i] ? 0.9 : 0.12));
      M.bascules.forEach((m, i) => { const c = s.bascules[i].cote; for (const d of [-1, 1]) lampe(m.x + d * (m.l + 12), m.y + 20, "f", s.portes[M.battants.length + i] ? G : Y, d === c ? douce() : 0.1, d * 2.3); });
      if (T.puits) T.puits.forEach(o => { if (o.charge) for (let i = 0; i < 3; i++) lampe(o.x, o.y + 62 + i * 21, "f", s.multi ? R : Y, douce(-i * 1.1)); else lampe(o.x, o.y + 28, "r", O, s.cafeT <= 0 ? douce() : 0.1); });
      if (p.gout === 1) s.clapets.forEach((v, i) => lampe(i ? 316.5 : 21.5, 392, "r", G, v ? 0.9 : 0));
      lampe(AXE, 524, "g", "#8FC7E8", s.filetT > 0 ? (s.filetT < 3 ? douce() : 1) : 0);
      ctx.save(); ctx.globalAlpha = s.filetT > 0 ? 1 : 0.4; texte(ctx, "FILET", px(AXE, 524), py(524), 6.5, s.filetT > 0 ? N : CR); ctx.restore();
    }
    function lanceur() {
      const y = 555 + 9 * s.charge, x = px(341, y); ctx.strokeStyle = "#D9D5E6"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const yy = y + (582 - y) * i / 8; ctx.lineTo(x + (i % 2 ? 6 : -6), py(yy, 4)); } ctx.stroke(); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(x - 7, py(y, 6) - 2, 14, 5, 2.5); ctx.fill();
      if (s.charge > 0) { const h = 150 * s.charge; ctx.fillStyle = "rgba(10,3,40,.6)"; ctx.beginPath(); ctx.roundRect(x - 3, py(360), 6, 150, 3); ctx.fill(); ctx.fillStyle = s.charge > 0.85 ? R : Y; ctx.beginPath(); ctx.roundRect(x - 3, py(360) + 150 - h, 6, h, 3); ctx.fill(); }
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

    const PATRON = T.patrons ? { automate: "AUTOMATE", colis: "COLIS", chariot: "CHARIOT" }[T.patrons[0].nom] : "";
    const VISER = { etiq: "VISEZ LES ÉTIQUETTES", rang: "VISEZ LES CARTONS", rampe: "VISEZ LA RAMPE", charge: "VISEZ L'AUTOCLAVE", jackpot: "RECHARGEZ L'AUTOCLAVE", patron: "VISEZ LE " + PATRON, glace: "BRISEZ LA GLACE", ronde: "VISEZ LA LAMPE" };
    if (PATRON === "AUTOMATE") VISER.patron = "VISEZ L'AUTOMATE";
    /* ----- l'afficheur : score, message, chrono ; dessous, les missions et les billes ----- */
    function afficheur() {
      ctx.fillStyle = "#0D0230"; ctx.fillRect(0, 0, W, HAUT); let q = ctx.createLinearGradient(0, 0, 0, HAUT); q.addColorStop(0, "rgba(255,255,255,.12)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); ctx.fillStyle = q; ctx.fillRect(0, 0, W, HAUT);
      ctx.fillStyle = "#1D0A52"; ctx.beginPath(); ctx.roundRect(4, 3, 104, 30, 5); ctx.roundRect(112, 3, 198, 30, 5); ctx.roundRect(314, 3, 42, 30, 5); ctx.fill();
      const v = Math.round(affiche / 10) * 10, sc = String(v).padStart(6, " "); for (let i = 0; i < 6; i++) chiffre(ctx, 10 + i * 16, 7, 11, 22, sc[i] === " " ? -1 : +sc[i], v !== dit ? CR : Y);
      const sec = String(Math.min(99, Math.ceil(s.reste))).padStart(2, " "), alerte = s.reste <= 10 && !clos; for (let i = 0; i < 2; i++) chiffre(ctx, 320 + i * 16, 7, 11, 22, sec[i] === " " ? -1 : +sec[i], alerte ? O : s.reussi ? "#7BE0B0" : CR);
      let m, c = Y; const pret = s.billes.some(b => b.pret && !b.auto);
      if (clos) { m = s.reussi ? "TABLE LIBÉRÉE" : s.panne === "temps écoulé" ? "TEMPS ÉCOULÉ" : "PLUS DE BILLE"; c = s.reussi ? "#7BE0B0" : O; }
      else if (horl - msgT < 1.7) { m = msg; c = msgC; }
      else if (s.serie >= 4 && s.t - s.serieT < RF.serie) { m = "SÉRIE × " + s.serie; c = FETE[Math.floor(s.serie / 4) % 4]; }
      else if (pret) m = "TENEZ, PUIS RELÂCHEZ"; else if (s.reussi) { m = "HEURES SUP : ÇA COMPTE"; c = "#7BE0B0"; } else if (s.multi) { m = "MULTIBILLE : JACKPOT"; c = P; }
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
    let or = 0, rose = 0;
    function ambiance(dt) {
      const va = (v, but) => v + (but - v) * Math.min(1, dt * 2.2); or = va(or, s.reussi ? 1 : 0); rose = va(rose, s.multi ? 1 : 0);
      if (or > 0.02) { eclairer(AXE, 300, 0, "#FFC94A", or * 0.34, 6); eclairer(AXE, 120 - E, 0, "#7BE0B0", or * 0.22, 4); }
      if (rose > 0.02 && !ALLEGE.cran) for (const c of [-1, 1]) { const a = calme ? 0.6 : 0.6 + 0.5 * Math.sin(horl * 1.5 + c), x = 180 + c * 152, y = HAUT + 15 - S, bx = 180 + c * 152 - c * 330 * Math.sin(a), by = y + 430 * Math.cos(a * 0.7); ctx.save(); ctx.globalCompositeOperation = "lighter"; const q = ctx.createLinearGradient(x, y, bx, by); q.addColorStop(0, c < 0 ? "rgba(236,119,57,.5)" : "rgba(229,120,217,.5)"); q.addColorStop(1, "rgba(120,60,200,0)"); ctx.globalAlpha = rose * 0.8; ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx - 46, by); ctx.lineTo(bx + 46, by); ctx.fill(); ctx.restore(); }   // deux poursuites balaient le plateau
      const f = lueur("tout"); if (f > 0 && !calme && !ALLEGE.cran) { const u = 1 - f; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = f * 0.6; ctx.strokeStyle = ondeC; ctx.lineWidth = 26 * f + 2; ctx.beginPath(); ctx.ellipse(px(onde[0], onde[1]), py(onde[1]), 20 + 300 * u, 18 + 290 * u, 0, 0, 6.3); ctx.stroke(); ctx.restore(); eclairer(onde[0], onde[1], 0, ondeC, f * 0.7, 4.5); }   // onde de lumière : mission, jackpot, multibille
    }
    let onde = [AXE, 250], ondeC = Y; const eclat = (x, y, c, d) => { const v = lueurs.get("tout"); if (v && horl - v.t < 0.5) return; onde = [x, y]; ondeC = c; allumer("tout", d); };
    function guirlande() {
      const cours = s.multi ? P : s.reussi ? "#7BE0B0" : th.vif, vit = s.multi || s.reussi ? 7.5 : 3.6, nb = Math.round(12 * avance(s));
      const petite = (x, y, c, a) => { if (!vu(y)) return; const X = px(x, y), Yy = py(y), k = ech(y); ctx.fillStyle = "rgba(10,3,40,.7)"; ctx.beginPath(); ctx.arc(X, Yy, 3.2 * k, 0, 6.3); ctx.fill(); ctx.fillStyle = teinte(c, -0.5 + a); ctx.beginPath(); ctx.arc(X, Yy, 2.3 * k, 0, 6.3); ctx.fill(); if (a > 0.2) eclairer(x, y, 0, c, a * 0.55, 0.3); };
      GUIR.forEach(([x, y, u]) => petite(x, y, cours, calme ? 0.7 : 0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(u * 12.6 - horl * vit)), 2)));
      for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6; petite(ROND.x + Math.cos(a) * 45, ROND.y + Math.sin(a) * 45, i < nb ? "#7BE0B0" : Y, i < nb ? 1 : calme ? 0.15 : 0.1 + 0.5 * Math.pow(Math.max(0, Math.sin(i * 0.5236 - horl * 3)), 4)); }     // la couronne se remplit avec la mission
    }

    /* ----- évènements du cœur : étincelles, messages, vibrations ----- */
    const gerbe = (x, y, k, v) => { if (calme) return; for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.4 + Math.random() * 0.8); etincelles.push({ x: px(x, y), y: py(y, 12), vx: Math.cos(a) * w, vy: Math.sin(a) * w - 40, t: 0, c: FETE[i % 5] }); } if (etincelles.length > 90) etincelles.splice(0, etincelles.length - 90); };
    const bulle = (x, y, t, c) => { bulles.push({ x: Math.max(60, Math.min(W - 60, px(x, y))), y: py(y, 20), t: 0, m: t, c: c || Y }); if (bulles.length > 6) bulles.shift(); };
    const JOUE = {
      mou: e => { annoncer(e.v ? "Batteur martelé : mou" : "Frappez la bille d'abord", O); bulle(e.x, e.y, "Ne compte pas", CR); vib("rate"); },
      choc: e => { gerbe(e.x, e.y, Math.min(8, 2 + e.v), 90); if (horl - tic > 0.09) { tic = horl; vib("tic"); } },
      servie: () => {}, lance: () => vib("coup"),
      filet: () => { annoncer("Le filet la rattrape", "#8FC7E8"); vib("ok"); }, perdue: () => { annoncer(s.reussi ? "Bille perdue" : s.stock > 0 ? "Bille perdue" : "Plus de bille", O); vib("rate"); },
      mission: e => { bulle(e.x, e.y, "Mission remplie, +10 s", "#7BE0B0"); vib("ok"); }, reussi: () => { annoncer("Mission accomplie !", "#7BE0B0"); vib("bravo"); gerbe(AXE, 250, 40, 260); eclat(AXE, 391, "#7BE0B0", 1.1); },
      porte: e => { vib("tic"); gerbe(e.x, e.y, 3, 70); }, bascule: () => vib("tic"), portes: e => { annoncer("Toutes les portes : +200", "#7BE0B0"); vib("ok"); gerbe(e.x, e.y, 18, 160); }, etiq: e => bulle(e.x, e.y, "Étiquetée", CR), lot: e => { annoncer("Lot étiqueté : +200"); gerbe(e.x, e.y, 20, 170); }, rang: e => { annoncer("Rayon vidé : +200"); vib("ok"); gerbe(e.x, e.y, 20, 170); },
      cible: e => gerbe(e.x, e.y, 5, 110), rampe: e => { eclat(e.x, e.y, "#8FE0E8", 0.7); annoncer("Rampe : +200", "#8FE0E8"); vib("ok"); }, charge: e => { annoncer("Bille chargée " + e.v + "/2", P); vib("coup"); }, multi: () => { annoncer("Multibille !", P); vib("bravo"); eclat(AXE, 150, P, 1); if (!calme) secousse = 0.25; },
      jackpot: e => { bulle(e.x, e.y, "Jackpot +350", Y); annoncer("Jackpot !", Y); vib("bravo"); gerbe(e.x, e.y, 26, 210); eclat(e.x, e.y, Y, 0.8); }, cafe: e => { bulle(e.x, e.y, "Pause café, +6 s", CR); vib("ok"); }, puits: () => vib("tic"), sort: () => vib("tic"),
      coup: e => { gerbe(e.x, e.y, 8, 140); vib("coup"); }, abattu: e => { eclat(e.x, e.y, O, 0.8); bulle(e.x, e.y, "Abattu !", Y); vib("boum"); gerbe(e.x, e.y, 34, 230); if (!calme) secousse = 0.25; }, dedouble: () => annoncer("Il se dédouble !", O),
      fele: e => gerbe(e.x, e.y, 5, 90), brise: e => { bulle(e.x, e.y, "Dégivré", "#E4F5FF"); gerbe(e.x, e.y, 14, 150); vib("ok"); }, ronde: e => { bulle(e.x, e.y, "Vu !", Y); vib("ok"); gerbe(e.x, e.y, 10, 130); },
      voie: () => {}, adresse: e => { bulle(e.x, e.y, "Lancer d'adresse +150", O); vib("ok"); }, voies: () => annoncer("Filet retendu", "#8FC7E8"), secours: () => { annoncer("Bille de secours !", "#7BE0B0"); vib("bravo"); }, clapet: () => { annoncer("Clapet : renvoyée", "#7BE0B0"); vib("coup"); }, tilt: e => annoncer("Secousse, reste " + e.v, O), pousse: () => { annoncer("Petite secousse", "#8FC7E8"); vib("coup"); if (!calme) secousse = Math.max(secousse, 0.16); }, lache: () => { annoncer("Le batteur se relâche", "#8FC7E8"); vib("tic"); }, serie: e => { bulle(e.x, e.y, "Série × " + e.v + " : +80", P); vib("ok"); }, releve: () => vib("tic"), tour: () => vib("tic"),
    };

    // Une bille hors de l'image (multibille sur deux étages) : un repère au bord, à son aplomb.
    function reperes() {
      for (const b of s.billes) if (!b.lane && !b.bloquee) { const [x, y] = ecran(px(b.x, b.y), py(b.y)), h = y < HAUT + 2; if (!h && y < H + 6) continue; const Yy = h ? HAUT + 20 : H - 20, c = h ? -1 : 1; ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, Yy + c * 15); ctx.lineTo(x - 7, Yy + c * 6); ctx.lineTo(x + 7, Yy + c * 6); ctx.closePath(); ctx.fill(); ctx.stroke(); poser(bille(), x, Yy, 0.7); }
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
        cam += (but - cam) * (1 - Math.exp(-dt * 6));
        ctx.save(); const z = zoom(), k = cv.width / W; if (ALLEGE.cran) cam = Math.round(cam * k) / k; ctx.translate(180, HAUT); ctx.scale(z, z); ctx.translate(-180, -HAUT - cam);
      }
      calque(decor.fond);
      ambiance(dt); zones(dt); lampes(); if (!nuit) guirlande(); lanceur();
      const L = [];
      T.bouchons.forEach((o, i) => { const c = [O, G, P, Y][(i + T.theme) % 4], u = lueur("b" + i), k = ech(o[1]);
        eclairer(o[0], o[1] + 6, 0, c, u * 0.95, 2.6 * o[2] / 18); if (u > 0 && !calme) { ctx.globalAlpha = u * 0.8; ctx.strokeStyle = teinte(c, 0.4); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(px(o[0], o[1]), py(o[1]), (o[2] + 6 + 26 * (1 - u)) * k, (o[2] + 6 + 26 * (1 - u)) * k * 0.9, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
        L.push([o[1], () => { const x = px(o[0], o[1]), y = py(o[1], 6) + u * 2.5, e = k * (1 + u * 0.06); poser(bouchonImg(o[2], c), x, y, e); ctx.save(); ctx.translate(x, y - 10.5 * e); ctx.scale(1, 0.9); if (!calme) ctx.rotate(u * u * (i % 2 ? -1.6 : 1.6)); poser(disqueImg(o[2]), 0, 0, e); ctx.restore(); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(x - o[2] * 0.3 * e, y - (10.5 + o[2] * 0.42) * e, o[2] * 0.3 * e, o[2] * 0.11 * e, -0.5, 0, 6.3); ctx.fill(); LAMPES.push(o[0], o[1], c, u * 0.75, 1.2); }]); });
      T.plots.forEach(o => L.push([o[1], () => { ombre(o[0], o[1], 6, 3, 4, 0.4); for (let z = 0; z < 13; z += 2) ellipse(ctx, o[0], o[1], z, o[2], "#B8482A"); ellipse(ctx, o[0], o[1], 13, o[2], "#FFF3DE"); ellipse(ctx, o[0], o[1], 13.6, o[2] * 0.45, "#A9A4BD"); }]));
      if (T.glace) T.glace.forEach((o, i) => { if (s.glace[i]) L.push([o[1], () => poser(glaceImg(o[2], s.glace[i]), px(o[0], o[1]), py(o[1], 6), ech(o[1]))]); });
      M.etiq.forEach((m, i) => L.push([Math.max(m.y1, m.y2), () => barre(m, 15 - lueur("e" + i) * 4, T.ronde ? (i === s.ronde ? Y : "#5E5878") : s.etiq[i] ? G : CR)]));
      M.rangs.forEach((Q, i) => Q.forEach((m, j) => { const v = hautR[i][j] += ((s.rangs[i][j] ? 1 : 0) - hautR[i][j]) * Math.min(1, dt * 14); L.push([Math.max(m.y1, m.y2), () => barre(m, 17 * v, ["#D9A25C", "#E8BC7C", "#C98B4E"][j % 3], true)]); }));
      M.battants.forEach((m, i) => L.push([Math.max(m.y1, m.y2), () => dBattant(i)])); M.bascules.forEach((m, i) => L.push([m.y + 4, () => dBascule(i)]));
      s.patrons.forEach(q => L.push([q.y + q.h / 2, () => dPatron(q)])); s.tourn.forEach((_, i) => L.push([T.tourn[i][1], () => dTourn(i)]));
      [0, 1].forEach(i => L.push([400, () => dFronde(i)])); s.bat.forEach(b => L.push([b.y + 8, () => dBatteur(b)]));
      s.billes.forEach(b => { if (!b.rampe) L.push([b.bloquee || b.puits ? 0 : b.y + 1, () => dBille(b)]); });
      L.sort((a, b) => a[0] - b[0]); for (const v of L) if (vu(v[0])) v[1]();
      if (decor.piste) { calque(decor.piste); s.billes.forEach(b => { if (b.rampe) dBille(b); }); calque(decor.rails); }
      if (nuit) {                                                              // la nuit : une lumière suit chaque bille
        const g = nuit.getContext("2d"), e = 0.25; g.setTransform(e, 0, 0, e, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(3,2,22,.68)"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out";
        const trou = (x, y, R0, a) => { const q = g.createRadialGradient(x, y, R0 * 0.15, x, y, R0); q.addColorStop(0, "rgba(0,0,0," + a + ")"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - R0, y - R0, 2 * R0, 2 * R0); };
        s.billes.forEach(b => trou(px(b.x, b.y), py(b.y), 105, 1)); trou(180, py(490), 120, 0.75); const m = M.etiq[s.ronde]; trou(px((m.x1 + m.x2) / 2, m.y1), py((m.y1 + m.y2) / 2), 60, 0.9); trou(px(300, 260), py(262), 50, 0.5); T.bouchons.forEach((o, i) => { const u = lueur("b" + i); if (u > 0) trou(px(o[0], o[1]), py(o[1]), 110, u); }); if (or > 0.02) trou(180, 300, 330, or * 0.5); ctx.drawImage(nuit, 0, 0, W, H); guirlande();
      }
      for (let i = 0; i < LAMPES.length; i += 5) eclairer(LAMPES[i], LAMPES[i + 1], 6, LAMPES[i + 2], LAMPES[i + 3], LAMPES[i + 4]);
      for (const e of etincelles) { ctx.globalAlpha = Math.max(0, 1 - e.t / 0.5); ctx.fillStyle = e.c; ctx.beginPath(); ctx.arc(e.x, e.y, 2.2, 0, 6.3); ctx.fill(); }
      ctx.globalAlpha = 1; if (S) { ctx.restore(); reperes(); }
      if (!calme && !ALLEGE.cran) { const q = ctx.createLinearGradient(40, 60, 250, 420); q.addColorStop(0.28, "rgba(255,255,255,0)"); q.addColorStop(0.36, "rgba(255,255,255,.06)"); q.addColorStop(0.47, "rgba(255,255,255,.02)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); ctx.fillStyle = q; ctx.fillRect(0, HAUT, W, H - HAUT); }   // reflet de la vitre
      ctx.lineJoin = "round"; for (const b of bulles) { const u = b.t / 1.1; ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 6, [bx, by] = ecran(b.x, b.y), x = Math.max(m, Math.min(W - m, bx)), y = Math.max(HAUT + 12, Math.min(H - 30, by) - 14 - (calme ? 0 : u * 24)); ctx.strokeStyle = "#12033A"; ctx.lineWidth = 4.5; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); }
      ctx.globalAlpha = 1;
      if (!fiche && !clos && s.billes.some(b => b.pret && !b.auto) && s.charge === 0) { ctx.fillStyle = "rgba(18,3,58,.88)"; ctx.beginPath(); ctx.roundRect(56, py(330) - 24, 238, 48, 16); ctx.fill(); texte(ctx, "Tenez, puis relâchez : la bille part", 175, py(330) - 8, 12.5, Y); texte(ctx, tactile ? "à gauche ou à droite, au choix" : "flèche gauche ou droite, ou clic", 175, py(330) + 10, 11.5, CR); }
      if (clos) { const u = calme ? 1 : Math.min(1, tFin / 0.25); ctx.globalAlpha = u; ctx.fillStyle = "rgba(18,3,58,.9)"; ctx.beginPath(); ctx.roundRect(50, 270, 260, 74, 20); ctx.fill(); ctx.strokeStyle = s.reussi ? "#7BE0B0" : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, s.reussi ? "Table libérée !" : s.panne === "temps écoulé" ? "Temps écoulé" : "Plus de bille", 180, 298, 22, s.reussi ? "#7BE0B0" : O); texte(ctx, s.reussi ? "Mission conforme" : "Mission à " + Math.round(100 * avance(s)) + " %", 180, 324, 13, CR); ctx.globalAlpha = 1; }
      ctx.restore(); afficheur(); if (fiche) dFiche();
    }
    function finir() {
      clos = true; lache(); mem.reserve = reserveApres(s); vib(s.reussi ? "bravo" : "fin"); const st = s.st, pl = (k, a, b) => k + " " + (k > 1 ? b : a), d = [];
      if (!s.reussi) d.push(s.panne === "temps écoulé" ? "temps écoulé" : "plus de bille", "mission à " + Math.round(100 * avance(s)) + " %"); else d.push("mission remplie");
      if (st.rampes) d.push(pl(st.rampes, "rampe", "rampes")); if (st.multibilles) d.push(pl(st.multibilles, "multibille", "multibilles")); if (st.patrons) d.push("patron abattu"); if (st.serie > 2) d.push("série de " + st.serie); if (mem.reserve) d.push(pl(mem.reserve, "bille de secours gardée", "billes de secours gardées"));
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
        pas(s, dt);
        s.tapeT.forEach((v, i) => { if (s.t - v < 0.05) allumer("b" + i, 0.28); }); s.frondeT.forEach((v, i) => { if (s.t - v < 0.05) allumer("fr" + i, 0.22); }); s.etiqT.forEach((v, i) => { if (s.t - v < 0.05) allumer("e" + i, 0.25); });
        for (const e of s.evts) if (JOUE[e.k]) JOUE[e.k](e); s.evts.length = 0;
        const v = score(s); if (v !== dit) { dit = v; if (opt.onScore) try { opt.onScore(v); } catch (e) {} }
        if (s.fini) finir();
      } else tFin += dt;
      affiche += (dit - affiche) * Math.min(1, dt * 9); if (Math.abs(dit - affiche) < 6 || dit < affiche) affiche = Math.max(0, dit);
      for (const e of etincelles) { e.t += dt; e.vy += 420 * dt; e.x += e.vx * dt; e.y += e.vy * dt; } while (etincelles.length && etincelles[0].t > 0.5) etincelles.shift();
      for (const b of bulles) b.t += dt; while (bulles.length && bulles[0].t > 1.1) bulles.shift();
      if (trainee.size > 8) for (const b of trainee.keys()) if (!s.billes.includes(b)) trainee.delete(b);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.vue = () => [cam, S, ecran]; stop.partie = s; stop.allege = ALLEGE;                                                            // pour le banc d'essai seulement
    return stop;
  }

  PharmacoArcadeNiveaux.flipper = {
    stats: [{ cle: "missions", nom: "Missions remplies" }, { cle: "rampes", nom: "Rampes franchies" }, { cle: "patrons", nom: "Patrons abattus" }, { cle: "multibilles", nom: "Multibilles" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    jouer,
    _coeur: coeur,
  };
})();
