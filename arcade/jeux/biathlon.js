/* Le grand tour du préparatoire : le biathlon de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est une course à ses propres règles : sprint (tours de pénalité), poursuite, individuel (secondes ajoutées), départ groupé, relais (balles de secours), éliminatoire.
   Deux temps qui se répondent :
   - la piste, un geste par terrain, comme les nages de la natation. Plat : pousser à gauche puis à droite, quand l'anneau se referme. Côte : la même chose, plus serrée. Double poussée :
     tenir, les bras montent, puis lâcher. Raidillon : deux appuis rapprochés, une pause. Descente : tenir pour se baisser, lâcher en bas. Virage : le doigt place les skis dans la trace.
     Les gestes verts de suite font passer trois paliers (3, 6, 10 : Lancé, Turbo, Comète) : vitesse, multiplicateur, caméra, couleur. Un raté en fait perdre un.
     L'effort est une seule jauge, le cœur : pousser à chaque anneau, surtout à un palier haut, le fait monter ; laisser passer un anneau le repose sans casser la série ;
   - le pas de tir, vu à travers l'œilleton de la carabine : poser bloque la respiration, glisser guide l'anneau, relâcher tire. L'anneau saute à chaque battement du cœur : lever le pied avant
     le pas de tir est la question du jeu. Cibles au rapport officiel, 45 mm couché et 115 mm debout, grossies.
   Chaque pas de tir a son idée (tir) : calme, une cible vaut plus quand le pouls descend ; ordre, cinq cibles numérotées, sans faute, donnent une relance ; or, une cible dorée un court
   instant efface un raté ; duel, cinq cibles avant le voisin et l'on sort devant lui, relancé.
   Le cœur (règles, piste, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/biathlon-etalon.js).
   L'image est une vraie perspective : la piste, les arbres, les skieurs et leur squelette sont placés en mètres, puis projetés par une caméra qui tourne sans jamais sauter. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 600, PAS = 1 / 120;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const mille = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, "\u202f");
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // Les techniques, une par terrain. T : temps entre deux gestes (s) ; Ts : le temps court du pas décalé ; G : la glisse de la double poussée ; e : élan d'une poussée parfaite à l'arrêt, annulé à la vitesse vl ;
  //  k : freinage de la neige et de l'air (par mètre) ; ref : allure des adversaires (m/s) ; eff : ce que chaque poussée demande au cœur.
  const TECH = {
    p: { nom: "Pas de patineur", T: 0.76, e: 2.25, vl: 13, k: 0.045, ref: 6.7, eff: 1 },
    c: { nom: "Montée", T: 0.56, e: 1.72, vl: 12, k: 0.045, ref: 5.1, eff: 1.12 },
    x: { nom: "Pas décalé", T: 0.8, Ts: 0.38, e: 2, vl: 11, k: 0.045, ref: 4.5, eff: 1.2 },
    s: { nom: "Double poussée", T: 0.62, G: 0.8, e: 4.1, vl: 14, k: 0.04, ref: 6.9, eff: 1 },
    d: { nom: "Recherche de vitesse", k: 0.034, ref: 9.6, eff: 0 },
    v: { nom: "Virage", k: 0.02, ref: 9, eff: 0 },
  };
  // Réglages communs. fen : demi-fenêtre du geste vert (s), apres : elle déborde un peu après l'instant juste ; coeur : part de la fenêtre qui fait le geste « pile » ; bon : demi-fenêtre du geste orange ;
  //  vu : jusqu'où l'anneau reste vert après l'instant juste (le doigt met encore un instant à répondre) ; oeuf : freinage baissé ; fenO : demi-fenêtre des gestes de la descente, de l'arrivée et du relais ;
  //  avant : temps (s) avant une descente, une arrivée ou un relais où les poussées s'effacent ; elan : vitesse en plus à chaque palier ; jet : la poussée d'un palier qui se prend ; oubli : anneaux laissés avant de perdre un palier.
  //  Le cœur : repos, haut : pouls visé sans effort et à plein effort ; parPalier ; monte, baisse, baisseTir, baisseCalme : temps de réponse ; rouge, sortie : dans le rouge, l'élan des paliers se perd.
  //  Le tir (unités de la plaque, cibles espacées de 20) : r : rayon ; souffle : ampleur de la respiration ; tremble : saut de la mire à chaque battement ; roulis : balancement du corps ; tenir : tenue minimale pour
  //  que le coup parte ; apneeMax : au-delà la mire se remet à trembler ; rearme, pioche : temps de recharge ; vol : temps que met la balle ; vert, orangeT : pouls sous lesquels une cible vaut trois, puis deux ;
  //  relance : durée (s) et force de l'élan gagné au stand ; or : attente, annonce, ouverture, pause, nombre de fenêtres ; duel : temps moyen du voisin pour ses cinq cibles.
  const REG = {
    g: 9.81, monteeG: 1.15, desc: 2.5, vmin: 1.8, demi: 3.2, bord: 3.9, vlat: 5.2, largeT: 0.78, doigt: 2.7, adh: 3.4,
    fen: 0.1, apres: 1.4, vu: 0.045, coeur: 0.45, bon: 0.2, biais: 0.06, fenO: 0.17, avant: 0.8, elan: [0, 0.08, 0.17, 0.28], jet: 0.1, oubli: 3, oeuf: 0.013, tranche: 0.8,
    repos: 92, haut: 60, parPalier: 18, monte: 3.6, baisse: 5, baisseTir: 17, baisseCalme: 11, traine: 0.3, rouge: 178, sortie: 166, calme: 140, chute: 1.25, vChute: 8.4, loin: 1.9, derape: 0.55, tempo: 1.3, lent: [0.08, 0.05, 0], reinT: 0.8,
    aspire: 4, chutes: 8,   // premier niveau (à partir de 0) où chaque chose arrive
    frein: 5, pose: 0.9, releve: 0.7, anneau: 22, courbeA: 0.06, duree: 30, faute: 5, barriere: 14,
    tir: { c: { nom: "couché", r: 3.1, souffle: 4.6, tremble: 9, roulis: 3.5, vent: 0.6, gain: 0.23 }, d: { nom: "debout", r: 6.2, souffle: 8, tremble: 20, roulis: 9.6, vent: 1, gain: 0.31 } },
    // tenue : le souffle bloqué tient la mire ce temps-là, pas plus (de moins en moins d'un niveau à l'autre) ; use : ensuite elle tremble de plus en plus ; pente : l'ampleur du mouvement de la mire, niveau par niveau ; aide : niveaux où l'anneau verdit encore debout, puis couché quand il y a du vent.
    tenue: [1.7, 0.05, 1.1], use: 2.2, pente: { c: [1, 1.22, 1.55, 1.18, 1.45, 1.5, 1.4, 1.15, 1.6, 1, 1.5, 1.2], d: [1, 1.24, 1.85, 1.25, 1.7, 1.7, 1.4, 1.2, 1.45, 1.25, 1.55, 1.3] }, petit: 0.012, aide: { d: 2, vent: 5 },
    fb: 0.3, apnee: 0.12, apneeT: 0.5, apneeMax: 2, tenir: 0.32, rearme: 0.55, pioche: 1.7, vol: 0.16, mouche: 0.36, eclair: 2.3,
    vert: 132, orangeT: 152, relance: 3, relanceK: 1.24, or: { avant: 1.6, annonce: 0.9, ouvert: 2.8, entre: 3, nb: 2 }, duel: { c: 12.5, d: 13.5 },
  };
  // Les paliers de la série : le nombre de gestes verts de suite qui les ouvre, leur nom, leur couleur, leurs points.
  const PALIERS = [{ nom: "", c: "#FFFBF2", n: 0 }, { nom: "LANCÉ", c: "#7CF06A", n: 3, pts: 14 }, { nom: "TURBO", c: "#FFC02E", n: 6, pts: 20 }, { nom: "COMÈTE", c: "#FF5C7A", n: 10, pts: 30 }];
  // Les adversaires : une forme galénique, ses couleurs, sa coiffe, et une façon de courir (ski : vitesse ; tir : temps passé au pas de tir ; faute : part de cibles manquées).
  const RIVAUX = [
    { nom: "Gélule", a: R, b: C, coiffe: "gelule", ski: 0.96, tir: 8.4, faute: 0.3 }, { nom: "Ampoule", a: B, b: "#FFFFFF", coiffe: "ampoule", ski: 1.04, tir: 11, faute: 0.06 },
    { nom: "Pommade", a: G, b: "#BFE8D3", coiffe: "tube", ski: 1.02, tir: 10.4, faute: 0.12 }, { nom: "Sirop", a: "#B4571F", b: Y, coiffe: "goutte", ski: 1, tir: 9.6, faute: 0.2 },
    { nom: "Comprimé", a: "#ECE6F8", b: "#7A63C9", coiffe: "cachet", ski: 1, tir: 9.8, faute: 0.16 }, { nom: "Granule", a: P, b: "#FFFFFF", coiffe: "pompon", ski: 0.98, tir: 9, faute: 0.24 },
    { nom: "Collyre", a: V, b: C, coiffe: "goutte", ski: 1.03, tir: 10.6, faute: 0.08 }, { nom: "Pastille", a: "#2E8FA8", b: Y, coiffe: "cachet", ski: 0.99, tir: 9.2, faute: 0.2 },
  ];
  const LIEVRE = { nom: "Le lièvre", a: "#35C27C", b: "#D9FFE9", coiffe: "lievre", ski: 1, tir: 11, faute: 0.2, lievre: 1 };
  // Les boucles : [technique, longueur (m), pente (%), virage (degrés, + à droite)].
  const BOUCLES = {
    clairiere: [["p", 38, 0, 10], ["d", 32, -8, 0], ["p", 44, 0, -14]], lisiere: [["p", 44, 1, -12], ["d", 32, -8, 10], ["p", 42, 0, 8]],
    vallon: [["p", 26, 0, 8], ["c", 30, 8, -14], ["d", 34, -8, 0], ["p", 36, 0, 12]], colline: [["p", 24, 0, -8], ["c", 34, 9, 20], ["d", 36, -9, 0], ["p", 36, 0, -10]], bosquet: [["p", 28, 0, 6], ["c", 26, 7, -10], ["d", 32, -8, 8], ["p", 38, 0, 0]],
    belvedere: [["p", 24, 0, 8], ["c", 28, 9, 14], ["v", 38, -8, -46], ["p", 36, 0, 0]], combe: [["p", 26, 0, -8], ["v", 38, -8, 44], ["c", 28, 8, -10], ["p", 36, 0, 0]], epingle: [["p", 22, 0, 0], ["c", 26, 8, 12], ["v", 42, -9, 52], ["p", 38, 0, -8]],
    crete: [["p", 18, 0, 0], ["s", 34, 1, 8], ["c", 28, 9, -12], ["d", 34, -9, 0], ["p", 34, 0, 8]], arete: [["p", 18, 0, 0], ["s", 34, 1, -8], ["v", 38, -8, -44], ["p", 36, 0, 0]], faite: [["p", 18, 0, 6], ["c", 26, 8, 10], ["s", 34, 0, 0], ["d", 32, -8, 0], ["p", 32, 0, -8]],
    stade: [["p", 22, 0, 0], ["s", 32, 0, 24], ["v", 36, -7, -48], ["p", 34, 0, 10]], gradins: [["p", 20, 0, 0], ["c", 26, 8, 14], ["d", 32, -8, 0], ["s", 30, 0, 18], ["p", 26, 0, 0]], sortie: [["p", 22, 0, 8], ["c", 26, 8, -14], ["v", 38, -8, 48], ["p", 36, 0, 0]],
    foret: [["p", 20, 0, -8], ["c", 28, 9, 14], ["v", 38, -9, -46], ["p", 32, 0, 0]], ravin: [["p", 20, 0, 0], ["d", 32, -9, 8], ["c", 28, 9, -12], ["s", 28, 0, 0], ["p", 22, 0, 0]],
    raidillon: [["p", 18, 0, 0], ["x", 32, 13, 10], ["d", 36, -10, 0], ["p", 34, 0, -8]], mur: [["p", 16, 0, 0], ["x", 34, 14, -12], ["v", 42, -9, 50], ["p", 34, 0, 0]], toboggan: [["p", 16, 0, 0], ["c", 24, 9, 0], ["v", 36, -10, 48], ["v", 36, -9, -52], ["p", 32, 0, 0]],
    lacets: [["p", 16, 0, 0], ["c", 26, 8, 34], ["v", 34, -8, -46], ["s", 28, 0, 16], ["p", 26, 0, 0]], bosses: [["p", 16, 0, 0], ["c", 20, 9, 0], ["d", 28, -9, 0], ["x", 24, 12, 0], ["d", 30, -9, 0], ["p", 30, 0, 0]], ligne: [["p", 22, 0, 0], ["s", 30, 0, -12], ["d", 30, -8, 0], ["p", 40, 0, 8]],
  };
  // Les courses. suite : [boucle, ce qui l'attend au bout] ; c : tir couché, d : tir debout, r : relais, a : arrivée. tq : temps à battre (s), étalonné par simulation ; tir : l'idée du pas de tir, ou une par tir ;
  // k : place à obtenir ; av : avance exceptionnelle (s), gm : total des gestes d'une course sans défaut, pour le score seulement ; g : la graine, choisie quand le tirage par défaut était injuste ; grace : secondes de plus laissées par le dernier de chaque tir de l'éliminatoire.
  const COURSES = [
    { titre: "Sprint d'ouverture, un tir", tir: "calme", court: "le sprint", lieu: "matin", genre: "sprint", suite: [["clairiere", "c"], ["lisiere", "a"]], tq: 67, av: 28, gm: 2800 },
    { titre: "Sprint sous la neige", tir: "ordre", court: "le sprint enneigé", lieu: "neige", genre: "sprint", suite: [["vallon", "c"], ["colline", "d"], ["bosquet", "a"]], tq: 130, av: 56, gm: 4900, nouveau: "La côte : la cadence se serre. Et un tir debout" },
    { titre: "Poursuite au soleil rasant", tir: "or", court: "la poursuite", lieu: "soir", genre: "poursuite", suite: [["belvedere", "c"], ["combe", "d"], ["epingle", "a"]], k: 3, tq: 123, av: 47.4, gm: 4810, nouveau: "Le virage : le doigt place les skis dans la trace" },
    { titre: "Individuel des crêtes", tir: "calme", court: "l'individuel", lieu: "crete", genre: "individuel", suite: [["crete", "c"], ["arete", "d"], ["faite", "a"]], k: 3, vent: { f: 2.6 }, tq: 118, av: 43.5, gm: 5350, nouveau: "La double poussée. Au tir, du vent, et 5 s par faute" },
    { titre: "Départ groupé au stade", tir: "duel", court: "le départ groupé", lieu: "stade", genre: "groupe", suite: [["stade", "c"], ["gradins", "d"], ["sortie", "a"]], k: 3, tq: 109, av: 40.5, gm: 4680, nouveau: "L'aspiration : à l'abri d'un dos, puis on déborde" },
    { titre: "Relais de brigade en forêt", tir: "ordre", court: "le relais", lieu: "neige", genre: "relais", suite: [["foret", "c"], ["ravin", "r"], ["colline", "d"], ["epingle", "a"]], k: 2, vent: { f: 5 }, tq: 144, av: 54.1, gm: 5710, nouveau: "Un relais à taper pile, trois balles de secours" },
    { titre: "Éliminatoire aux projecteurs", tir: "duel", court: "l'éliminatoire", lieu: "nuit", genre: "elimine", suite: [["raidillon", "c"], ["stade", "d"], ["gradins", "d"], ["mur", "a"]], k: 2, g: 13, grace: [15, 11, 6], tq: 151, av: 54.3, gm: 6500, nouveau: "Le raidillon : deux appuis, une pause. Dernier éliminé" },
    { titre: "Individuel dans le brouillard", tir: "calme", court: "le brouillard", lieu: "brume", genre: "individuel", suite: [["foret", "c"], ["raidillon", "d"], ["lacets", "d"], ["faite", "a"]], k: 2, g: 3, brume: 1, vent: { f: 6 }, tq: 163, av: 46.8, gm: 7920, nouveau: "Les cibles se voilent : attendez l'éclaircie" },
    { titre: "Poursuite de la combe glacée", tir: "or", court: "la combe glacée", lieu: "glace", genre: "poursuite", suite: [["toboggan", "c"], ["mur", "d"], ["lacets", "d"], ["toboggan", "a"]], k: 2, glace: 1, vent: { f: 6 }, tq: 157, av: 59.7, gm: 6620, nouveau: "Neige dure : ça file, et on peut tomber en virage" },
    { titre: "Individuel du vent qui tourne", tir: "ordre", court: "le vent qui tourne", lieu: "soir", genre: "individuel", suite: [["mur", "c"], ["crete", "c"], ["bosses", "d"], ["combe", "d"], ["ligne", "a"]], k: 2, g: 7, vent: { f: 6.5, T: 8 }, tq: 217, av: 85.7, gm: 8570, nouveau: "Quatre tirs, et un fanion qui change d'avis" },
    { titre: "Relais de nuit sous la neige", tir: "duel", court: "le relais de nuit", lieu: "nuit", genre: "relais", suite: [["lacets", "c"], ["bosses", "r"], ["mur", "d"], ["gradins", "d"], ["sortie", "a"]], k: 1, neige: 1, vent: { f: 7 }, tq: 212, av: 92.8, gm: 7720, nouveau: "Une seule brigade sur la première marche" },
    { titre: "Grande finale, quatre tirs", tir: ["calme", "ordre", "or", "duel"], court: "la grande finale", lieu: "stade", genre: "groupe", suite: [["stade", "c"], ["lacets", "c"], ["mur", "d"], ["toboggan", "d"], ["ligne", "a"]], k: 1, vent: { f: 7, T: 10 }, tq: 198, av: 75.6, gm: 8840, nouveau: "Couché, couché, debout, debout : il faut gagner" },
  ];
  // Ce que chaque niveau apporte au joueur, pour l'étalon (commande « montee ») et les cartes.
  const NEUF = ["patineur, descente, tir calme", "côte, tir debout, ordre", "virage, cible d'or", "double poussée, vent", "aspiration, duel", "relais, balles de secours", "pas décalé, élimination", "brouillard, trois tirs", "glace, chutes", "quatre tirs, vent tournant", "relais de nuit", "tout, quatre tirs"];
  const SUITE = [4, 3, 8, 5, 7, 6, 9, 10, 11];   // au-delà des courses dessinées, le circuit reprend, plus relevé à chaque fois
  const DUR = { circuit: 0.95, apres: 0.985 };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = COURSES.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = COURSES[i], t = Object.assign({}, c); t.n = n; t.i = i;
    if (n >= M) { const tr = n - M; t.titre = "Circuit " + (tr + 1) + " : " + c.court; t.tq = c.tq * DUR.circuit * Math.pow(DUR.apres, tr / 3); t.av = Math.max(8, c.av - c.tq + t.tq); t.k = Math.min(c.k || 2, tr > 4 ? 1 : 2); delete t.nouveau; if (tr % 3 === 0) t.nouveau = "Le circuit reprend, plus relevé, place visée : " + rang(t.k); }
    t.tq = Math.round(t.tq * 10) / 10;
    const temps = virgule(t.tq, t.tq % 1 ? 1 : 0) + " s", nb = t.genre === "relais" ? "brigade" : "";
    t.objectif = !t.k ? "Finir en moins de " + temps + ", devant le lièvre vert" : t.k === 1 ? "Gagner la course" + (nb ? ", à deux relayeurs" : "") : t.genre === "elimine" ? "Survivre aux trois tirs, finir dans les " + t.k + " premiers" : "Finir dans les " + t.k + (nb ? " premières brigades" : " premiers");
    return t;
  }
  const alea = s => { s.graine = (s.graine + 0x6D2B79F5) | 0; let t = Math.imul(s.graine ^ s.graine >>> 15, 1 | s.graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.732;

  /* --- La piste : pente, courbure, altitude, cap, trace et techniques, mètre par mètre --- */
  const PISTES = {}, AVANT = 60, APRES = 170;
  // Le tracé dans le plan, pour l'image : le cap et la place de chaque mètre.
  const placer = T => { const n = T.n; T.X = new Float32Array(n); T.Z = new Float32Array(n); for (let q = 1; q < n; q++) { T.X[q] = T.X[q - 1] + Math.sin(T.cap[q]); T.Z[q] = T.Z[q - 1] + Math.cos(T.cap[q]); } return T; };
  function piste(nom) {
    if (PISTES[nom]) return PISTES[nom];
    const E = BOUCLES[nom], L = E.reduce((a, e) => a + e[1], 0), n = L + AVANT + APRES, p = new Float32Array(n), k = new Float32Array(n), sec = []; let i = AVANT;
    for (const e of E) { sec.push({ k: e[0], a: i - AVANT, b: i - AVANT + e[1], p: e[2] / 100 }); for (let j = 0; j < e[1]; j++, i++) { p[i] = e[2] / 100; k[i] = e[3] / e[1] * Math.PI / 180; } }
    for (let q = i + 24; q < n; q++) { k[q] = 0.008 * Math.sin((q - i) * 0.05); p[q] = 0.03 * Math.sin((q - i) * 0.05); }
    const lisse = (T, r) => { for (; r > 0; r--) { const S = T.slice(); for (let q = 0; q < n; q++) { let a = 0, c = 0; for (let j = -3; j < 4; j++) if (q + j >= 0 && q + j < n) { a += S[q + j]; c++; } T[q] = a / c; } } }; lisse(p, 3); lisse(k, 3);
    const alt = new Float32Array(n), cap = new Float32Array(n), tr = new Float32Array(n), g = nom.length * 1.7; for (let q = 1; q < n; q++) { alt[q] = alt[q - 1] + p[q]; cap[q] = cap[q - 1] + k[q]; }
    // La trace : à la corde et ondulante dans les virages, presque droite ailleurs.
    const vir = d => sec.some(o => o.k === "v" && d > o.a - 3 && d < o.b); for (let q = 0; q < n; q++) { const d = q - AVANT, v = vir(d); tr[q] = v ? borne(k[q] * 42 + 1.05 * Math.sin(d * 0.17 + g), -2.2, 2.2) : 0.5 * Math.sin(d * 0.07 + g) * borne((L - 6 - d) / 14, 0, 1); } lisse(tr, 4);
    // Le temps de passage d'un skieur de référence à chaque mètre : il donne aux adversaires une allure vraie (lente en côte, vive en descente).
    const ref = new Float32Array(L + 1); let v = 5; for (let q = 0, s = 0; q < L; q++) { while (q >= sec[s].b) s++; v += (TECH[sec[s].k].ref - v) * 0.12; ref[q + 1] = ref[q] + 1 / v; }
    return PISTES[nom] = placer({ nom, L, n, p, k, alt, cap, tr, sec, ref });
  }
  // Le tour de pénalité : une boucle plate, toujours à droite.
  const ANNEAU = (() => { const n = 460, z = new Float32Array(n), k = new Float32Array(n).fill(REG.courbeA), cap = new Float32Array(n), tr = new Float32Array(n).fill(0.6); for (let i = 1; i < n; i++) cap[i] = cap[i - 1] + k[i]; return placer({ nom: "anneau", L: 200, n, p: z, k, alt: z, cap, tr, sec: [{ k: "p", a: 0, b: 1e9, p: 0 }], anneau: 1 }); })();
  const lire = (T, t, d) => { const u = borne(d + AVANT, 0, T.n - 1.001), i = Math.floor(u); return t[i] + (t[i + 1] - t[i]) * (u - i); };
  const pisteDe = (s, i) => piste(s.T.suite[Math.min(i, s.T.suite.length - 1)][0]), ici = s => s.pen > 0 ? ANNEAU : pisteDe(s, s.L), dIci = s => s.pen > 0 ? s.dA % 100 : s.d;
  const secA = (T, d) => { let i = 0; while (i < T.sec.length - 1 && d >= T.sec[i].b) i++; return i; };

  // À armes égales : un niveau a sa graine, la même pour tous et à chaque essai (rivaux, vent, ordre des cibles, balancement de la mire).
  function creer(n, graine, elan) {
    const T = tour(n), g0 = Math.floor(graine || T.g || 4001 + n * 97) | 0, s = {
      n, T, D: Math.max(0.8, 1.04 - 0.012 * n), graine: g0, g0, t: 0, acc: 0, tp: 0, phase: "fiche", minuteur: 0, penal: 0, L: 0, d: 0, x: 0, vx: 0, v: 0, doigt: 0, tenu: false, pouls: 96, eff: 0, rouge: false,
      sec: 0, tech: "p", c: 0, cote: 0, premier: true, temps: 0, charge: null, glisseQ: 1, laisse: 0, canon: 0, oeuf: false, entree: false, coude: { t: 0, b: 0, e: 0 }, biais: 0, ecart: 0, q: 0, pile: false, frappes: [], combo: elan ? 2 : 0, pal: 0, mult: 1, multMax: 1, elan: 0, jet: 0, paye: 0, irr: 0,
      gestesN: 0, verts: 0, piles: 0, rates: 0, prec: 0, nPrec: 0, jete: 0, tenuR: 0, tPush: 9, per: 0.76, bras: 1, coup: 0, sautes: 0, abri: null, abriT: 0, rein: 0, tempo: 1 + REG.lent[Math.min(2, n)], derape: 0, dansTrace: false, pen: 0, dA: 0, anneaux: 0, choc: 0, chutes: 0, st: null, equipier: 0, serie: 0, relance: 0, duels: 0,
      msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, arrivee: false, tA: 0, place: 0, elimine: false, stats: { bouchons: 0, sansfaute: 0, serie: 0, metres: 0, victoires: 0, pointe: 0 }, tirs: [], mouches: 0, gains: [], src: {}, pts: 0, reste: 0, tRouge: 0, tete: 0,
    };
    const F = T.suite, nT = F.filter(f => "cd".includes(f[1])).length, K = T.k || 0; s.riv = [];
    // Les adversaires s'étagent autour du temps à battre : le k-ième est celui qu'il faut devancer.
    const nb = T.genre === "relais" ? 4 : T.genre === "elimine" ? nT + 1 : T.genre === "groupe" ? 7 : 5, dep = Math.floor(alea(s) * RIVAUX.length);
    if (!K) s.riv.push(chemin(s, LIEVRE, T.tq, 0, 0));
    for (let i = 0; i < nb; i++) {
      const m = K ? (i < K - 1 ? 1 - 0.026 * (K - 1 - i) : 1 + 0.021 * (i - K + 1)) : 1 + (i - 2) * 0.05, r = RIVAUX[(dep + i * 3) % RIVAUX.length];
      // Poursuite : chacun part avec son avance ; les plus en avance ne sont pas forcément les plus rapides.
      const av = T.genre === "poursuite" ? 2.2 + i * 1.7 : T.genre === "groupe" ? 0.35 + (i >> 1) * 0.42 : 0;
      s.riv.push(chemin(s, r, T.tq * m * (1 + (alea(s) - 0.5) * 0.008), av, i + 1));
    }
    if (T.genre === "groupe") s.x = 1.6;
    s.cible = K ? s.riv.map(r => r.T).sort((a, b) => a - b)[K - 1] : T.tq;
    // L'éliminatoire : à la sortie de chaque tir, l'heure limite est celle du dernier encore en course.
    if (T.genre === "elimine") { s.sorties = []; for (let j = 0, i = 0; i < F.length; i++) if ("cd".includes(F[i][1])) { const L = s.riv.filter(r => r.out === undefined).sort((a, b) => a.etapes[i].fin - b.etapes[i].fin), der = L[L.length - 1], g = der.etapes[i], de = (T.grace || [])[j] || 0; g.t2 += de; g.t3 += de; g.fin += de; s.sorties.push({ i, t: der.etapes[i].fin, r: der }); der.out = j++; der.outT = der.etapes[i].fin; } }
    return s;
  }
  // La course d'un adversaire, écrite d'avance : à chaque étape, l'heure d'arrivée au bout de la boucle, son tir, ses fautes, ses anneaux.
  function chemin(s, r, T, av, i) {
    const q = Object.assign({ T, av, i, etapes: [], ecart: ((i * 0.618) % 1 - 0.5) * 2.2, decal: s.T.genre === "sprint" || s.T.genre === "individuel" ? (r.lievre ? 0 : [-9, 7, 16, -17, 25][(i - 1) % 5]) : 0 }, r), G0 = s.T.genre; let ski = 0, fixe = 0;
    q.pl = s.T.suite.map(([nom, fin]) => {
      const e = { ref: piste(nom).ref[piste(nom).L], fin0: fin, tir: 0, res: [], pen: 0 }; ski += e.ref;
      if (fin === "c" || fin === "d") { let m = 0; for (let j = 0; j < 5; j++) { const f = r.lievre ? j === 3 : alea(s) < q.faute * (fin === "d" ? 1.3 : 0.8); e.res.push(!f); if (f) m++; } e.tir = q.tir * (0.92 + alea(s) * 0.16) + REG.pose + REG.releve - 1; if (G0 === "relais") { const p = Math.min(m, 3); e.tir += p * 2.6; m -= p; } if (G0 !== "individuel") e.pen = m * REG.anneau / 8; e.faute = G0 === "individuel" ? m * REG.faute : 0; e.m = m; }
      fixe += e.tir + e.pen; return e;
    });
    // Leur vitesse à ski est réglée pour que la course dure le temps voulu ; en individuel, leurs fautes comptent dans ce temps.
    const f = Math.max(0.55, (T + av - fixe - q.pl.reduce((a, e) => a + (e.faute || 0), 0)) / ski); q.f = f; let t = -av;
    for (const e of q.pl) { const o = { t0: t, t1: t + e.ref * f, e }; o.t2 = o.t1 + e.tir; o.t3 = o.t2 + e.pen; o.fin = t = o.t3; q.etapes.push(o); }
    // En individuel, le classement compare des temps, fautes comprises : elles s'étalent dans son avance affichée.
    q.retard = 0; if (G0 === "individuel") { let a = 0; for (const o of q.etapes) { o.a0 = a; a += o.e.faute || 0; o.a1 = a; } }
    return q;
  }
  // Où en est un adversaire à l'instant t : étape, distance, ce qu'il fait, et son avancement (comparable à celui du joueur).
  function rival(s, r, t) {
    if (r.outT !== undefined && t > r.outT + 0.5) return { L: 9, d: 0, etat: "sorti", A: -1 };
    const n = r.etapes.length;
    for (let i = 0; i < n; i++) {
      const o = r.etapes[i], pe = o.a0 !== undefined ? o : null, t0 = o.t0 + (pe ? pe.a0 : 0), x = t - (pe ? pe.a0 : 0), T = pisteDe(s, i);
      if (x < o.t1) { const u = Math.max(0, x - o.t0) / r.f, d = inverse(T.ref, u); return { L: i, d, etat: x < o.t0 ? "attend" : "ski", A: i + 0.8 * d / T.L, v: T.ref[Math.min(T.L, Math.floor(d) + 1)] - T.ref[Math.floor(d)] }; }
      if (x < o.t2) { const u = (x - o.t1) / (o.t2 - o.t1); return { L: i, d: T.L, etat: "tir", u, A: i + 0.8 + 0.1 * u }; }
      if (x < o.t3) { const u = (x - o.t2) / (o.t3 - o.t2); return { L: i, d: T.L, etat: "anneau", dA: u * o.e.m * REG.anneau, u, A: i + 0.9 + 0.1 * u }; }
      if (pe && t < o.t3 + pe.a1) { return { L: i, d: T.L, etat: "tir", u: 1, A: i + 0.99 }; }
    }
    return { L: n - 1, d: pisteDe(s, n - 1).L, etat: "fini", A: n };
  }
  const inverse = (T, u) => { let a = 0, b = T.length - 1; if (u >= T[b]) return b; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= u) a = m; else b = m; } return a + (u - T[a]) / Math.max(1e-6, T[b] - T[a]); };
  const moment = s => s.t + s.penal;
  const avance = s => s.phase === "fin" && s.arrivee ? s.T.suite.length : s.L + (s.pen > 0 ? 0.9 + 0.1 * (1 - s.pen / Math.max(1, s.pen0)) : s.phase === "pose" ? 0.8 : s.phase === "tir" ? 0.8 + 0.1 * Math.min(1, s.st.tirs / 5) : s.phase === "releve" ? 0.9 : 0.8 * borne(s.d / pisteDe(s, s.L).L, 0, 1));
  const enCourse = s => s.riv.filter(r => !r.lievre);
  const place = s => { const A = avance(s), t = moment(s); return 1 + enCourse(s).filter(r => s.arrivee ? r.outT === undefined && r.T < s.tA : rival(s, r, t).A > A).length; };
  const defend = (s, r) => r.def === undefined || s.t - r.def > 1.6 ? 0 : Math.sin(Math.PI * (s.t - r.def) / 1.6), xRival = (s, r, T, d) => borne(defend(s, r) * 0.7 * Math.sign(s.x - lire(T, T.tr, d) || 1) + lire(T, T.tr, d) + r.ecart * (s.T.genre === "groupe" && d < 30 && s.L === 0 ? mel(1.35, 0.8, d / 30) : 0.62), -2.8, 2.8);
  // L'endroit où l'on voit un adversaire : contre la montre, chacun est parti à son heure, d'où un décalage.
  // Doublé, il répond : il revient un instant à votre hauteur avant de céder (l'image seule : son temps de course ne change pas).
  const vuRival = (s, r) => { const q = rival(s, r, s.t - r.decal), u = r.rep === undefined ? 1 : (s.t - r.rep) / 2.2; if (u < 1 && q.etat === "ski") q.d += 1.7 * Math.sin(Math.PI * u); return q; };

  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c; };   // c : 1 bien, 0 neutre, -1 faute
  // Le score n'a qu'un total : ce qui s'affiche est ce qui s'ajoute à la barre du haut, dix points au moins, multiplié par la série. Au-delà de 900 (ramenés au niveau 1), chaque geste rapporte un peu moins.
  const coefDe = s => 1 + s.n / 2, ajouter = (s, p, mot) => { p = Math.min(p, 3000 * coefDe(s) - s.pts); if (p <= 0) return; s.pts += p; s.src[mot] = (s.src[mot] || 0) + p; s.gains.push({ p, m: mot }); };
  const effectif = s => s.rouge ? Math.max(1, s.mult / 2) : s.mult;
  const beau = (s, pts, mot, muet) => { const c = coefDe(s), v = pts * effectif(s), p = s.pts / c; s.total = (s.total || 0) + v; const x = v * 900 / s.T.gm * (p > 900 ? Math.exp((900 - p) / 200) : 1) * c + s.reste, g = Math.max(10, Math.round(x / 10) * 10); s.reste = borne(x - g, -10, 10); ajouter(s, g, mot); if (!muet) dire(s, mot, 1); };
  // La série : chaque geste vert de suite compte un, une cible touchée aussi. À 3, 6 et 10, un palier : le multiplicateur (x2, x3, x4), une vraie vitesse en plus et des points. Il se perd un par un.
  const palierDe = s => { let p = 3; while (p && s.combo < PALIERS[p].n) p--; return p; };
  function enchaine(s, k) { s.combo += k; const p = palierDe(s); if (p > s.pal) { s.pal = p; s.mult = 1 + p; s.multMax = Math.max(s.multMax, s.mult); s.jet = 1; s.evt.push("palier"); if (s.paye < p + s.L * 4) { s.paye = p + s.L * 4; beau(s, PALIERS[p].pts, PALIERS[p].nom, 1); } } }
  function lacher(s, k) { const p = s.pal, q = Math.max(0, p - (k === undefined ? 1 : k)); s.combo = PALIERS[q].n; if (q < p) { s.pal = q; s.mult = 1 + q; s.jet = 0; s.evt.push("casse"); } }
  // Le chrono, à l'arrivée : jusqu'à 800 points pour l'avance exceptionnelle (av), dont une bonne part pour les toutes dernières secondes. Au-delà de 2 250, le total se resserre : le haut de la tranche ne s'atteint
  // que sans faute. Le resserrement est pris sur ce seul gain d'arrivée : la somme affichée reste exacte.
  const OR = 2250, serrer = b => { const x = (b - OR) / 440; return b <= OR ? b : x <= 1 ? OR + 250 * (0.4 * x + 0.6 * Math.pow(x, 12)) : OR + 250 + (b - OR - 440) * 0.8; };
  const avanceP = s => { const u = borne((s.cible - s.tA) / s.T.av, 0, 1.15), p = s.pts / coefDe(s); s.brut = p + 560 * Math.pow(u, 2) + 240 * Math.pow(u, 6); return Math.max(10, serrer(s.brut) - p); };
  const partir = s => { if (s.phase === "fiche") { s.phase = "feux"; s.minuteur = 2.1; } };
  /* --- Le pas de tir --- */
  const BX = [-40, -20, 0, 20, 40];
  function ouvrirTir(s) {
    s.graine = (Math.imul(s.g0, 7919) + s.tirs.length * 104729) | 0;   // le même pas de tir, quel que soit ce qui s'est passé avant
    const k = s.T.suite[s.L][1], ve = s.T.vent, q = { k, cfg: REG.tir[k], r: REG.tir[k].r * Math.max(0.78, 1 - REG.petit * s.n), res: [null, null, null, null, null], tirs: 0, max: 5, pioche: s.T.genre === "relais" ? 3 : 0, tt: 0, A: { x: -40 + 9 + 3 * alea(s), y: 13 + 4 * alea(s) }, R: { x: 0, y: 0 }, apnee: false, ta: 0, damp: 0, arme: 0.2, phb: alea(s) * 6.28, phh: 0, ox: 0, oy: 0, vol: null, traces: [], der: 0, poulsIn: s.pouls, irr: s.irr, serie0: 0,
      vs: alea(s) < 0.5 ? -1 : 1, vf: ve ? ve.f * (0.6 + 0.4 * alea(s)) * REG.tir[k].vent : 0, vT: ve && ve.T || 0, vp: alea(s) * 6.28, vent: 0, brp: alea(s) * 6.28, voile: 0 };
    s.st = q; souffler(s, q); majVent(s, q); q.R.x = q.A.x; q.R.y = q.A.y; s.phase = "tir"; q.rates = 0; q.avantRate = 1;
    q.idee = Array.isArray(s.T.tir) ? s.T.tir[s.tirs.length % s.T.tir.length] : s.T.tir; dire(s, IDEES[q.idee], 0);
    if (q.idee === "ordre") { q.ordre = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.floor(alea(s) * (i + 1)), a = q.ordre[i]; q.ordre[i] = q.ordre[j]; q.ordre[j] = a; } q.suivi = true; }
    if (q.idee === "or") q.or = { e: 0, t: REG.or.avant, i: -1, nb: 0, file: [0, 1, 2, 3, 4].map(i => [alea(s), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]) };   // e : 0 attend, 1 annoncé, 2 ouvert, 3 gagné
    if (q.idee === "duel") { const A = avance(s), r = enCourse(s).filter(r => r.outT === undefined || r.outT > s.t).sort((a, b) => Math.abs(rival(s, a, s.t).A - A) - Math.abs(rival(s, b, s.t).A - A))[0], D = REG.duel[k] * (0.88 + 0.24 * alea(s)) * (1 - 0.006 * Math.min(12, s.n)), t = []; for (let i = 0; i < 5; i++) t.push(D * (0.24 + 0.19 * (i + (i < 4 ? (alea(s) - 0.5) * 0.5 : 0)))); q.duel = { r, t, n: 0, etat: 0 }; }
  }
  const IDEES = { calme: "Cœur calme !", ordre: "Dans l'ordre !", or: "L'or efface un raté !", duel: "Duel !" };
  // Ce que vaut une cible : de 1 à 3 selon le pouls. Le prochain de la liste numérotée. La fenêtre de la cible d'or. Le voisin du duel.
  const prix = s => s.pouls <= REG.vert ? 3 : s.pouls <= REG.orangeT ? 2 : 1, suivant = q => q.ordre ? q.ordre.find(i => !q.res[i]) : undefined;
  function majIdee(s, q, dt) {
    const o = q.or, D = q.duel; if (q.clos) return;
    if (o && o.e < 3) { o.t -= dt; if (o.e && q.res[o.i]) { o.e = 0; o.t = REG.or.entre; } else if (o.t <= 0) { if (o.e === 0) { const L = [0, 1, 2, 3, 4].filter(i => !q.res[i]); if (o.nb >= REG.or.nb || !L.length) o.e = 3; else { o.nb++; o.i = o.file.find(i => L.includes(i) && i !== o.der); if (o.i === undefined) o.i = L[0]; o.der = o.i; o.e = 1; o.t = REG.or.annonce; } } else if (o.e === 1) { o.e = 2; o.t = REG.or.ouvert; s.evt.push("dore"); } else { o.e = 0; o.i = -1; o.t = REG.or.entre; } } }
    if (D && !D.etat) { const n = D.t.filter(t => t <= q.tt).length; if (n > D.n) { D.n = n; s.evt.push("voisin"); if (n === 5) { D.etat = -1; dire(s, D.r.nom + " sort devant", -1); } } }
  }
  // Le vent tourne ou change de force d'une balle à l'autre, jamais pendant qu'on vise.
  const souffler = (s, q) => { if (q.vT && alea(s) < 0.4) q.vs = -q.vs; q.vent = q.vf * q.vs * (0.55 + 0.6 * alea(s)); };
  const majVent = (s, q) => { q.voile = s.T.brume ? borne(0.44 + 0.6 * Math.sin(q.brp + q.tt * 1.25), 0, 0.92) : 0; };
  // La mire : la respiration, le cœur, le balancement du corps. La poussée du vent, elle, ne se voit qu'au fanion : elle dévie la balle.
  function majTir(s, dt) {
    const q = s.st, c = q.cfg; q.tt += dt; if (q.arme > 0) q.arme -= dt; majVent(s, q); majIdee(s, q, dt);
    q.damp += ((q.apnee ? 1 : 0) - q.damp) * Math.min(1, dt * 3 / REG.apneeT); if (q.apnee) q.ta += dt;
    // La course se paie ici, de trois façons : cœur haut, l'anneau saute plus fort et plus longtemps ; jambes fatiguées, le corps balance et l'apnée raccourcit ;
    // poussées irrégulières, le cœur bat sans régularité, plus fort, et la respiration reste ample. Tout s'apaise peu à peu.
    const fa = Math.max(0, s.pouls - 118) / 40, fat = borne((s.pouls - 145) / 60, 0, 0.7), niv = REG.pente[q.k][Math.min(s.n, 11)]; q.irr *= Math.exp(-dt / 20); q.tient = Math.max(REG.tenue[2], REG.tenue[0] - REG.tenue[1] * s.n) * (1 - 0.25 * Math.min(1.4, fa)); const use1 = q.apnee ? Math.max(0, q.ta - q.tient) * REG.use : 0, am = niv * (1 + 1.1 * fa) * (1 + use1), ab = c.souffle * niv * (1 + 0.5 * q.irr) * (1 - (1 - REG.apnee) * q.damp), ro = niv * (1 + 0.9 * fa + fat) * (1 + use1) * (1 - 0.5 * q.damp);
    q.phb += dt * 6.2832 * REG.fb * (1 - 0.85 * q.damp); const av = Math.floor(q.phh); q.phh += dt * s.pouls / 60 * (1 + 0.55 * q.irr * Math.sin(q.tt * 2.9 + q.brp)); if (Math.floor(q.phh) !== av) s.evt.push("battement");
    const kick = Math.exp(-(q.phh % 1) / (0.2 + REG.traine * Math.min(1.3, fa + 0.7 * q.irr))),   // cœur haut : l'anneau retombe plus tard, le créneau entre deux battements se resserre
      T = c.tremble * Math.max(0, s.pouls - 80) / 100 * am * (1 + 0.8 * q.irr); q.kick = kick; q.T = T;
    // Le balancement du corps : une danse lente et régulière, qu'on apprend à prévoir ; aucun hasard.
    q.ox = c.roulis * (0.8 * Math.sin(q.tt * 2.05 + q.brp) + 0.3 * Math.sin(q.tt * 4.7 + q.vp)); q.oy = c.roulis * (0.55 * Math.sin(q.tt * 2.75 + q.vp) + 0.2 * Math.sin(q.tt * 5.9 + q.brp));
    q.R.x = q.A.x + ab * (q.k === "d" ? 0.45 : 0.2) * Math.sin(q.phb * 0.5 + 1) + T * 0.35 * kick + q.ox * ro; q.R.y = q.A.y + ab * Math.sin(q.phb) - T * kick + q.oy * ro;
    if (calmeTir(s) && touche(q, q.R.x, q.R.y, 0.95)) q.vert = { t: q.tt, x: q.R.x, y: q.R.y, v: q.vent, nb: q.tirs };   // ce que le doigt a vu juste avant de lever
    if (q.vol) { q.vol.t += dt; if (q.vol.t >= REG.vol) impact(s, q); }
    if (s.phase === "tir" && q.tt > REG.duree && !q.vol) { dire(s, "Temps de tir écoulé", -1); finirTir(s); }
  }
  // calmeTir : le calme entre deux battements, souffle bloqué. L'anneau vert ajoute que la balle toucherait : il ne ment jamais, mais il ne vient plus debout (sauf aux premiers niveaux) ni dans le grand vent, où l'on juge soi-même. touche : une cible serait prise par une balle partie d'ici.
  const touche = (q, x, y, m) => BX.some((b, i) => !q.res[i] && Math.hypot(x + q.vent - b, y) < q.r * (m || 1)), calmeTir = s => { const q = s.st; return !!q && q.apnee && q.damp > 0.8 && q.kick < 0.25 && q.ta < (q.tient || 3); }, aideTir = s => s.st.k === "d" ? s.n < REG.aide.d : !s.T.vent || s.n < REG.aide.vent, anneauVert = s => calmeTir(s) && aideTir(s) && touche(s.st, s.st.R.x, s.st.R.y, 0.95);
  const viser = (s, dx, dy) => { if (s.phase !== "tir" || s.fini) return; const A = s.st.A; A.x = borne(A.x + dx, -62, 62); A.y = borne(A.y + dy, -26, 26); };
  // Le doigt se pose, puis se lève. cote : 0 à gauche, 1 à droite, au plat et en côte.
  function presser(s, cote) {
    if (s.fini) return; if (s.phase === "fiche") { if (s.tp > 0.7) partir(s); return; }
    if (s.phase === "tir") { if (!s.st.apnee && !s.st.clos) { s.st.apnee = true; s.st.ta = 0; } return; }
    if (s.phase === "feux") { s.canon = -1; dire(s, "Attendez le vert", 0); return; }
    if (s.phase === "ski" && s.choc <= 0) { s.tenu = true; geste(s, cote || 0); }
  }
  function relacher(s) {
    s.tenu = false; if (s.fini) return; if (s.phase === "ski") return lever(s); if (s.phase !== "tir" || !s.st.apnee) return; const q = s.st, tenu = q.ta; q.apnee = false; q.ta = 0;
    if (tenu < REG.tenir) { if (tenu > 0.05) dire(s, "Tenez un instant avant de lâcher", 0); return; }
    if (q.arme > 0 || q.vol || q.clos) return;
    const g = q.vert, R = g && g.nb === q.tirs && q.tt - g.t <= 0.1 && !touche(q, q.R.x, q.R.y) ? g : { x: q.R.x, y: q.R.y, v: q.vent };
    q.vol = { t: 0, x: R.x + R.v, y: R.y, x0: R.x, y0: R.y, dans: q.phh % 1, prix: prix(s), or: q.or && q.or.e === 2 ? q.or.i : -1 }; q.tirs++; s.evt.push("coup");
  }
  function impact(s, q) {
    const v = q.vol; q.vol = null; let i = -1, m = 1e9; for (let j = 0; j < 5; j++) if (!q.res[j]) { const d = Math.hypot(v.x - BX[j], v.y); if (d < m) { m = d; i = j; } }
    const r = q.r, ok = m < r + 0.45;   // la balle qui mord le bord compte
    if (ok) {
      const e = m / r, mo = e < REG.mouche, vite = q.tt - q.der < REG.eclair; q.res[i] = { e, mouche: mo, t: s.t }; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.stats.bouchons++; if (mo) s.mouches++;
      const hors = q.ordre && q.suivi && i !== q.ordre[q.res.filter(x => x).length - 1]; if (hors) q.suivi = false;
      beau(s, 12 + 32 * (1 - Math.min(1, e)) + (vite ? 6 : 0) + (q.idee === "calme" ? 9 * (v.prix - 1) : 0), hors ? "Pas dans l'ordre" : mo ? "Plein centre" : vite ? "Tir éclair" : "Touché"); enchaine(s, 1); if (hors) s.msgC = 0; s.evt.push(mo ? "mouche" : "ok");
      if (v.or === i) { q.or.e = 3; s.evt.push("carton"); if (q.rates) { q.max++; q.rates--; s.combo = Math.max(s.combo, q.avantRate); enchaine(s, 0); dire(s, "Raté effacé !", 1); } else { q.joker = 1; dire(s, "Prochain raté effacé", 1); } }
    } else if (q.joker) { q.joker = 0; q.max++; q.traces.push({ x: borne(v.x, -58, 58), y: borne(v.y, -22, 22), t: s.t }); dire(s, "Raté effacé !", 1); s.evt.push("rate"); }
    else { s.serie = 0; q.rates++; q.avantRate = s.combo; q.suivi = false; lacher(s); q.traces.push({ x: borne(v.x, -58, 58), y: borne(v.y, -22, 22), t: s.t }); const dx = v.x - BX[i]; dire(s, i < 0 || m > 13 ? "Dans la neige" : Math.abs(dx) > Math.abs(v.y) ? (dx > 0 ? "Trop à droite" : "Trop à gauche") : v.y < 0 ? "Trop haut" : "Trop bas", -1); s.evt.push("rate"); }
    q.der = q.tt; const reste = q.res.filter(x => !x).length;
    if (!reste || q.tirs >= q.max + q.pioche) return finirTir(s);
    q.arme = q.tirs >= q.max ? REG.pioche : REG.rearme; souffler(s, q); if (q.tirs === q.max && q.pioche) dire(s, "Balles de secours : " + q.pioche, 0);
  }
  function finirTir(s) {
    const q = s.st, m = q.res.filter(x => !x).length; q.clos = true; q.apnee = false; s.tirs.push({ k: q.k, faits: 5 - m, temps: q.tt, pouls: q.poulsIn }); s.phase = "releve"; s.minuteur = REG.releve + 0.35; s.m = m;
    if (!m) { s.stats.sansfaute++; const net = q.ordre && q.suivi, D = q.duel, gagne = D && !D.etat; if (gagne) { D.etat = 1; s.duels++; } if (net || gagne) s.relance = REG.relance; beau(s, 55 + (net || gagne ? 15 : 0), net ? "Dans l'ordre : relance !" : gagne ? "Duel gagné : devant !" : "Cinq sur cinq !"); s.evt.push("carton"); }
    else if (s.T.genre === "individuel") { s.penal += m * REG.faute; dire(s, pl(m, "faute", "fautes") + " : " + m * REG.faute + " s de plus", -1); }
    else dire(s, m > 1 ? m + " ratés : " + m + " tours de pénalité" : "1 raté : un tour de pénalité", -1);
  }
  function quitterTir(s) {
    const m = s.m; if (m && s.T.genre !== "individuel") { s.pen = s.pen0 = m * REG.anneau; s.dA = 0; s.anneaux += m; s.phase = "ski"; s.v = 3; s.x = 0.6; reprendre(s, 0); s.evt.push("anneau"); return; }
    suivante(s);
  }
  function suivante(s) {
    // L'éliminatoire : sorti après l'heure du dernier, on rend son dossard.
    const lim = s.sorties && s.sorties.find(o => o.i === s.L); if (lim && s.t > lim.t) return eliminer(s); if (lim) { dire(s, lim.r.nom + " est éliminé", 1); lim.fait = 1; s.evt.push("carton"); }
    s.L++; s.d = 0; s.pen = 0; s.st = null; s.phase = "ski"; s.v = Math.max(s.v, s.relance > 0 ? 6 : 3); reprendre(s, 0); if (s.relance > 0) dire(s, "Relance !", 1);
  }
  const eliminer = s => { s.elimine = true; s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Dernier sorti : éliminé", -1); s.evt.push("rate"); };

  /* --- Les gestes de la piste --- */
  const secteur = s => ici(s).sec[s.sec], suite = s => ici(s).sec[s.sec + 1], finDe = s => s.pen > 0 ? "p" : s.T.suite[s.L][1];
  const reprendre = (s, i) => { s.sec = i; s.tech = ici(s).sec[i].k; s.c = 0; s.premier = true; s.temps = 0; s.charge = null; s.oeuf = false; s.entree = false; s.laisse = 0; s.coude = { t: 0, b: 0, e: 0 }; };
  const vit = s => s.v * (1 + s.elan), sprint = s => finDe(s) === "a" && s.pen <= 0 && pisteDe(s, s.L).L - s.d < 34;
  const approche = s => s.pen <= 0 && "cd".includes(finDe(s)) && pisteDe(s, s.L).L - s.d < 34;   // le pas de tir est proche : lever le pied ne coûte rien
  // La cadence respire un peu, monte au sprint et avec les niveaux ; jamais un métronome.
  // tempo : l'anneau se cale d'abord sur la cadence du joueur (jusqu'à un tiers plus lente), puis l'emmène un peu plus vite à chaque vert.
  const caler = (s, reste, ec) => { const f = REG.fen * s.D, t = ec - s.biais; if (t > f) s.tempo = Math.min(REG.tempo, mel(s.tempo, s.tempo * (reste + t) / reste, 0.6)); else if (t > -f) s.tempo = Math.max(1, s.tempo * 0.985); };
  const cadence = s => s.tempo * (sprint(s) ? 0.88 : 1) * (1 + 0.05 * Math.sin(s.d * 0.23 + s.L)) * (1 - 0.005 * Math.min(16, s.n));
  // Ce qui attend au bout, dans moins d'une seconde : descente, arrivée ou relais. Les poussées s'effacent, un seul anneau reste.
  function bout(s) { if (s.pen > 0) return null; const T = ici(s), o = suite(s), v = Math.max(3, vit(s)), f = finDe(s); if (s.tech !== "d" && s.tech !== "v" && o && o.k === "d") { const u = (o.a - s.d) / v; if (u < REG.avant) return { t: "entrer", dans: u }; } if (!o && (f === "a" || f === "r") && s.tech !== "d") { const u = (T.L - (f === "a" ? 0.9 : 0) - s.d) / v; if (u < REG.avant) return { t: f === "a" ? "jeter" : "passer", dans: u }; } return null; }
  // Le repère à suivre : ce que le jeu attend, et dans combien de secondes (négatif : passé). Le dessin et l'étalon s'en servent tous les deux.
  function attendu(s) {
    if (s.phase === "feux") return { t: "depart", dans: s.minuteur }; if (s.phase !== "ski" || s.choc > 0) return { t: s.phase };
    if (s.canon === 0 && s.L === 0 && s.d < 6 && s.t < 1) return { t: "depart", dans: -s.t };
    const b = bout(s); if (b) return s.jete && b.t !== "entrer" || s.entree && b.t === "entrer" ? { t: "fait" } : Object.assign(b, { sur: REG.avant }); const k = s.tech, g = TECH[k], ca = cadence(s);
    if (k === "v") return { t: "virage" };
    if (k === "d") { const o = suite(s), v = Math.max(4, vit(s)); return !s.oeuf ? { t: "entrer", dans: Math.min(0, (secteur(s).a - s.d) / v), sur: REG.avant } : o && o.k === "v" ? { t: "tenirV" } : { t: "sortir", dans: (secteur(s).b - s.d) / v, sur: 1.1 }; }
    if (k === "s") return s.charge !== null ? { t: "lacher", dans: g.T * ca - s.charge, sur: g.T * ca } : { t: "poser", dans: s.premier ? -s.c : g.G * ca - s.c, sur: g.G * ca };
    if (s.premier) return { t: "alt", cote: s.cote, dans: -s.c, libre: 1, temps: s.temps }; const P1 = periode(s, ca), m = Math.max(0, Math.round((s.c - P1[0]) / P1[1])); return { t: "alt", cote: s.cote, dans: P1[0] + m * P1[1] - s.c, sur: P1[0], temps: s.temps, saut: m };
  }
  // Quand tombe la prochaine poussée, et tous les combien elle revient si on la laisse passer.
  const periode = (s, ca) => { const g = TECH[s.tech]; return s.tech === "x" ? s.temps ? [g.Ts * ca, (g.T + g.Ts) * ca] : [g.T * ca, (g.T + g.Ts) * ca] : [g.T * ca, g.T * ca]; };
  // Suivre l'anneau, pas un métronome : six intervalles identiques à un centième près, aucun doigt ne sait le faire.
  function mecanique(s) { const F = s.frappes; F.push(s.t); if (F.length > 7) F.shift(); if (F.length < 7) return false; let a = 9, b = 0; for (let i = 1; i < 7; i++) { const d = F[i] - F[i - 1]; a = Math.min(a, d); b = Math.max(b, d); } return b - a < 0.0085; }
  // La qualité d'un geste. L'écran d'un téléphone répond en retard : le juge se recentre peu à peu sur le retard moyen du joueur (60 ms au plus), sans aider l'irrégulier.
  function qualite(s, e0, f0) { const ec = e0 - s.biais, f = (f0 || REG.fen) * s.D * (ec > 0 ? REG.apres : 1), b = Math.max(REG.bon * s.D, f * 1.5); if (Math.abs(e0) < 0.2) s.biais = borne(s.biais + (e0 - s.biais) * 0.15, 0, REG.biais); s.ecart = ec; s.pile = Math.abs(ec) <= f * REG.coeur; s.prec += 1 - borne(Math.abs(ec) / f, 0, 1); s.nPrec++; return Math.abs(ec) <= f ? 1 : Math.abs(ec) <= b ? 0.75 : 0.25; }
  const estVert = (s, dans, f0) => { const f = (f0 || REG.fen) * s.D; return dans <= f && dans >= -Math.max(REG.vu, f * 0.35); };   // l'anneau est vert : un doigt en retard de 80 ms y trouve encore son compte
  // Un geste jugé : vert (1), orange (0,75 : il pousse, sans faire monter ni descendre), raté (un palier de moins).
  function juger(s, q, pts, mot) {
    s.q = q; s.gestesN++; s.irr += ((q >= 1 ? 0 : q > 0.5 ? 0.4 : 1) - s.irr) * 0.16;
    if (q >= 1) { s.verts++; if (s.pile) s.piles++; enchaine(s, 1); beau(s, pts * (s.pile ? 2 : 1), mot || (s.pile ? "Pile !" : "Bien"), !mot); if (!mot) s.msg = ""; }
    else if (q >= 0.7) s.combo = PALIERS[s.pal].n; else { s.rates++; lacher(s); }
    s.evt.push(q >= 1 ? s.pile ? "pile" : "vert" : q >= 0.7 ? "orange" : "rategeste"); return q;
  }
  // Un raté pousse peu, d'autant moins qu'il vient vite après le précédent : marteler ne mène nulle part.
  const maigre = (s, T) => 0.5 * Math.pow(borne(s.c / T, 0, 1), 2), freineur = (s, T) => { if (s.c < 0.7 * T) s.v *= 0.95; };
  function pousser(s, q, part) { const g = TECH[s.tech], u = s.pouls > REG.rouge ? 0.85 : 1; s.v += q * part * u * g.e * (s.relance > 0 ? REG.relanceK : 1) * Math.max(0, 1 - s.v / g.vl); s.eff += g.eff * (1 - Math.exp(-g.T / 1.6)) * (s.tech === "s" ? 1.5 : s.tech === "x" ? 0.72 : 1); s.tPush = 0; s.coup++; s.laisse = 0; s.evt.push("poussee"); }
  function geste(s, cote) {
    const b = bout(s), T = ici(s), ca = cadence(s), g = TECH[s.tech];
    // Départ canon : la première poussée, tout de suite après le vert.
    if (s.canon === 0 && s.t < 1 && s.L === 0) { s.canon = 1; if (s.t < 0.42) { s.pile = s.t < 0.24; s.v = 5.4; s.bras = cote ? 1 : -1; s.cote = 1 - cote; s.premier = false; s.c = 0; pousser(s, 1, 0.5); s.evt.push("canon"); juger(s, 1, 12, "Départ canon !"); return; } }
    if (b && b.t === "entrer") return baisser(s, -b.dans);
    if (b) { if (s.jete) return; s.jete = 1; const q = qualite(s, -b.dans, REG.fenO); juger(s, q, 12, q >= 1 ? b.t === "jeter" ? "Jeté de ski !" : "Relais pile !" : ""); s.jeteQ = q; s.tJete = s.t; return; }
    if (s.tech === "v") return; if (s.tech === "d") return baisser(s, (s.d - secteur(s).a) / Math.max(4, vit(s)));
    if (s.tech === "s") { const ec = s.premier ? 0 : s.c - g.G * ca, fixe = mecanique(s); s.glisseQ = fixe ? 0.3 : ec < -REG.bon ? 0.5 : 1; if (s.glisseQ < 1) { freineur(s, g.G); dire(s, fixe ? "Suivez l'anneau" : "Laissez glisser", -1); } s.charge = 0; s.premier = false; return; }
    // Le pas de patineur : à gauche, puis à droite. Un anneau laissé passer revient, du même côté : on se repose sans rien casser.
    const c = cote ? 1 : 0, meme = !s.premier && c !== s.cote, P1 = periode(s, ca), m = Math.max(0, Math.round((s.c - P1[0]) / P1[1])), ec = s.c - P1[0] - m * P1[1], fixe = mecanique(s); s.bras = c ? 1 : -1; s.per = P1[0];
    if (s.premier) { s.premier = false; s.cote = 1 - c; s.c = 0; s.temps = s.tech === "x" ? 1 : 0; s.evt.push("libre"); return pousser(s, 0.9, 1); }
    if (meme || fixe) { s.pile = false; s.cote = 1 - c; s.ecart = 0; pousser(s, maigre(s, P1[0]) * (fixe ? 0.1 : 1), 1); if (fixe) s.v *= 0.93; freineur(s, P1[0]); s.c = 0; juger(s, 0.25, 0); return dire(s, meme ? "L'autre côté !" : "Suivez l'anneau", -1); }
    const q = qualite(s, ec); if (!m) caler(s, P1[0], ec); if (q < 0.5) freineur(s, P1[0]); pousser(s, q < 0.5 ? maigre(s, P1[0]) : q, 1); juger(s, q, s.tech === "p" ? 5 : 6); if (q < 0.5) dire(s, ec < 0 ? "Trop tôt" : "Trop tard", -1);
    if (q >= 1 && s.rein > 0) { s.rein = 0; s.v += 1.3; s.relance = Math.max(s.relance, 1.1); beau(s, 14, "On déborde !"); s.evt.push("carton"); if (s.devant) s.devant.def = s.t; }
    s.sautes += m; s.cote = 1 - c; s.c = 0; s.temps = s.tech === "x" ? 1 - s.temps : 0;
  }
  // La descente : on se baisse en haut, on se relève en bas.
  function baisser(s, retard) { if (s.oeuf) return; s.oeuf = true; if (s.entree) return; s.entree = true; const q = qualite(s, retard, REG.fenO); if (q >= 1) { s.v += 0.7; juger(s, 1, 12, "Bascule !"); s.evt.push("bascule"); } else if (retard < 0) { s.pile = false; juger(s, 0.75, 0); dire(s, "Un peu tôt", 0); } }
  function lever(s) {
    if (s.phase !== "ski") return; const g = TECH[s.tech];
    if (s.tech === "s" && s.charge !== null) { const q0 = qualite(s, s.charge - g.T * cadence(s)), q = (q0 < 0.5 ? 0.5 * Math.min(1, Math.pow(s.charge / g.T, 2)) : q0) * (s.glisseQ < 1 ? 0.6 : 1); s.charge = null; s.c = 0; pousser(s, q, 1); juger(s, q0 >= 1 && s.glisseQ < 1 ? 0.75 : q0, 11); if (q0 < 0.5) dire(s, s.ecart < 0 ? "Lâché trop tôt" : "Lâché trop tard", -1); s.per = g.G; return; }
    if (s.oeuf && s.tech === "d") { const o = suite(s); s.oeuf = false; if (o && o.k === "v") return; const dm = (secteur(s).b - s.d) / Math.max(4, vit(s)), q = qualite(s, -dm, REG.fenO); if (q >= 1) { s.v += 0.9; s.relance = Math.max(s.relance, 0.8); juger(s, 1, 14, "Relevé pile !"); s.evt.push("relevee"); } else if (dm > 0.35) dire(s, "Restez baissé", 0); }
  }
  // La ligne, sans que le joueur ait à s'en occuper hors des virages : la trace, et à côté d'un dos qu'on rattrape, plutôt de notre côté : le skieur reste visible.
  function ideal(s) {
    const T = ici(s), d = dIci(s), v = Math.max(s.v, 3), x = lire(T, T.tr, d + v * 0.2); if (s.pen > 0) return x; if (finDe(s) === "r" && T.L - s.d < 26) return 0.9;
    const D = []; for (const r of s.riv) { if (r.lievre) continue; const q = vuRival(s, r); if (q.etat !== "ski" || q.L !== s.L) continue; const dz = q.d - s.d; if (dz > -1.6 && dz < 4) D.push([xRival(s, r, T, q.d), Math.abs(dz) < 1.8]); }
    if (!D.length) return x; let m = 1e9, b = x; for (let c = -2.6; c < 2.61; c += 0.3) { const lib = Math.min(...D.map(r => Math.abs(r[0] - c))), k = Math.abs(c - x) + 0.6 * Math.abs(c - s.x) + (D.some(r => r[1] && (r[0] - s.x) * (r[0] - c) < 0) ? 4 : 0) + (lib < 1.05 ? 9 * (1.05 - lib) : 0) + (D.some(r => r[0] > c) ? 2.6 : 0); if (k < m) { m = k; b = c; } } return b;
  }

  /* --- La piste --- */
  function pasSki(s, dt) {
    const T = ici(s), d = dIci(s), p = lire(T, T.p, d), k = lire(T, T.k, d), tr = lire(T, T.tr, d), gl = s.T.glace && !T.anneau ? 1 : 0, t = s.t, fin = finDe(s);
    if (s.choc > 0) { s.choc -= dt; s.v = Math.max(0, s.v - 12 * dt); if (s.choc <= 0) { s.v = 3.2; s.x = borne(s.x, -2.4, 2.4); s.c = 0; s.premier = true; } s.pouls += (110 - s.pouls) / 14 * dt; return; }
    // Le terrain change : la technique aussi. Au plat et en côte, la cadence se poursuit ; ailleurs, le premier geste est libre.
    if (!T.anneau && s.sec < T.sec.length - 1 && s.d >= T.sec[s.sec].b) { const a = s.tech, o = s.oeuf, e = s.entree, c = s.c, pr = s.premier, co = s.cote, te = s.temps; reprendre(s, s.sec + 1); s.cote = co; const n = s.tech; if ("pc".includes(a) && "pcx".includes(n)) { s.c = c; s.premier = pr; } else if (a === "x" && "pc".includes(n)) { s.c = c; s.premier = pr; void te; } else if (n === "d") { s.oeuf = o || s.tenu; s.entree = e || s.oeuf; } if (a === "d" && o && n !== "v") s.tenuR = 0.28; s.evt.push(n === "v" ? "virage" : "terrain"); }
    if (s.tenuR > 0) s.tenuR -= dt;
    if (s.sprinte !== sprint(s)) { s.sprinte = sprint(s); if (s.sprinte) { dire(s, "Sprint !", 1); s.evt.push("sprint"); } }
    s.c += dt; s.tPush += dt; if (s.relance > 0) s.relance -= dt; s.jet = Math.max(0, s.jet - dt);
    if (s.charge !== null) { s.charge += dt; if (s.charge > 2.2 * TECH.s.T) lever(s); }
    // Un anneau, deux, trois laissés passer : la série refroidit, sauf à l'approche du pas de tir, où lever le pied est le bon choix.
    const alt = "pcxs".includes(s.tech) && !s.premier && !bout(s); if (alt && s.charge === null) { const Tt = s.tech === "s" ? TECH.s.G + 0.6 : periode(s, cadence(s))[1], n = Math.floor(s.c / Tt); if (n > s.laisse) { s.laisse = n; if (n >= REG.oubli && n % 2 && !approche(s) && s.pal) { lacher(s); dire(s, "La série refroidit", 0); } } if (s.tech === "x" && s.temps && s.c > TECH.x.Ts + REG.bon + 0.08) { s.temps = 0; s.c -= TECH.x.Ts * cadence(s); } }
    // À l'abri : juste derrière un adversaire, le cœur se repose ; puis on déborde.
    s.abri = null; if (s.pen <= 0) for (const r of s.riv) { if (r.lievre) continue; const q = vuRival(s, r); if (q.etat !== "ski" || q.L !== s.L) continue; const dz = q.d - s.d, dx = xRival(s, r, T, q.d) - s.x; if (dz > 0.8 && dz < 7 && Math.abs(dx) < 1.4) s.abri = r; if (r.dz > 0 && dz <= 0 && Math.abs(dx) < 3.6 && t > 3 && !(t - r.rep < 9)) { r.rep = t; beau(s, 6, "Doublé !"); s.evt.push("double"); } r.dz = dz; }
    if (s.abri && s.T.n >= REG.aspire) { s.devant = s.abri; s.abriT += dt; if (s.abriT > REG.reinT && s.rein <= 0 && !(s.reinA > t) && s.tech !== "d" && s.tech !== "v") { s.rein = 2.6; s.reinA = t + 7; s.evt.push("rein"); } } else s.abriT = Math.max(0, s.abriT - 2 * dt); if (s.rein > 0) s.rein -= dt;
    // L'élan du palier : il monte vite, avec une poussée à chaque palier pris, et retombe doucement ; dans le rouge, ou si l'on ne pousse plus, il s'éteint à moitié.
    const vise = REG.elan[s.pal] * (s.rouge || alt && s.laisse > 1 ? 0.4 : 1) + (s.jet > 0 ? REG.jet : 0); s.elan += borne(vise - s.elan, -0.1 * dt, 0.45 * dt);
    // Le virage : la trace glisse, le bord freine ; chaque tranche de temps est un geste, jugé sur la part passée dans la trace.
    const v1 = s.tech === "v", hors = Math.abs(s.x) > REG.demi, larg = REG.largeT * mel(1, 0.85, Math.min(1, s.n / 12)); s.dansTrace = Math.abs(s.x - tr) < larg && !hors; s.hors = hors;
    if (v1) { const o = s.coude, e = Math.abs(s.x - tr) / larg; if (s.d > secteur(s).a + 4) { o.t += dt; if (e < 1) o.b += dt; o.e += Math.min(2, e) * dt; if (o.t >= REG.tranche) { const u = o.b / o.t, m = o.e / o.t; s.pile = m < 0.42; s.ecart = 0; s.prec += borne(1 - m, 0, 1); s.nPrec++; juger(s, u > 0.8 ? 1 : u > 0.45 ? 0.75 : 0.25, 7); if (u <= 0.45) dire(s, "Suivez la trace", -1); s.tours = (s.tours || 0) + 1; s.coude = { t: 0, b: 0, e: 0 }; } } }
    // La vitesse : la neige et l'air freinent, la pente porte ou retient.
    const g = TECH[s.tech], neige = s.T.lieu === "neige" || s.T.neige ? 1.06 : 1, kf = (s.tech === "d" ? s.oeuf ? REG.oeuf : g.k : v1 ? s.dansTrace ? 0.014 : 0.042 : s.oeuf && s.tenuR <= 0 ? 0.09 : g.k) * neige * (gl ? 0.8 : 1) * (s.abri ? 0.86 : 1) + (hors ? 0.09 : 0);
    s.v = Math.max(REG.vmin, s.v - (kf * s.v * s.v + REG.g * (p < 0 ? p * REG.desc * (s.tech === "d" && !s.oeuf ? 0.7 : 1) : p * REG.monteeG)) * dt);
    if (!v1) { if (s.oeuf && s.tech !== "d" && s.tenuR <= 0 && !bout(s)) s.oeuf = false; }
    // Le côté : hors des virages, le skieur suit sa ligne ; en virage, il va où est le doigt, et la courbe le pousse dehors.
    const f = s.v * s.v * Math.abs(k), adh = REG.adh * (gl ? 0.62 : 1), chasse = v1 && f > adh * 2.2; if (chasse && !s.chasse) s.evt.push("chasse"); s.chasse = chasse;
    const but = v1 ? s.tenu ? borne(s.doigt, -1.2, 1.2) * REG.doigt : s.x : ideal(s), vl = v1 ? REG.vlat * (chasse ? 0.8 : 1) : 2.2, vx = borne((but - s.x) * (v1 ? 9 : 2.4), -vl, vl) - (v1 && (!s.tenu || gl) ? Math.sign(k) * f * (s.tenu ? 0.12 : 0.22) : 0); s.vx += (vx - s.vx) * Math.min(1, (v1 ? 16 : 5) * dt); s.x += s.vx * dt;
    if (Math.abs(s.x) > REG.bord) { s.x = Math.sign(s.x) * REG.bord; if (v1) s.vx = 0; }
    // Le verglas : trop vite et loin de la trace, les skis dérapent ; un avertissement, puis la chute si l'on n'y revient pas.
    if (v1 && s.T.n >= REG.chutes) { const o = s.derape, loin = Math.abs(s.x - tr) > larg * REG.loin && s.v > REG.vChute; s.derape = borne(o + (loin ? dt : -2 * dt), 0, 9); if (o < 0.12 && s.derape >= 0.12) { dire(s, "Ça dérape !", -1); s.evt.push("chasse"); } if (s.derape > REG.derape) { s.derape = 0; s.choc = REG.chute; s.chutes++; lacher(s, 2); s.rates++; dire(s, "Chute !", -1); s.evt.push("chute"); return; } }
    if (hors && !s.avHors && v1) { dire(s, "Poudreuse !", -1); s.evt.push("tape"); } s.avHors = hors;
    // Le cœur : l'effort récent, le palier et la pente fixent où il va ; il y va avec retard. Dans le rouge, l'élan se perd jusqu'à ce qu'il redescende.
    s.eff *= Math.exp(-dt / 1.6); const cible = REG.repos + s.eff * (REG.haut + REG.parPalier * s.pal) + 60 * Math.max(0, p) * s.eff - (s.abri ? 8 : 0) - (s.oeuf ? 8 : 0); s.pouls = borne(s.pouls + (cible - s.pouls) / (cible > s.pouls ? REG.monte : REG.baisse) * dt, 70, 205);
    if (!s.rouge && s.pouls > REG.rouge) { s.rouge = true; dire(s, "Dans le rouge : laissez glisser", -1); s.evt.push("rouge"); } else if (s.rouge && s.pouls < REG.sortie) { s.rouge = false; dire(s, "Le souffle revient", 1); } if (s.rouge) s.tRouge += dt;
    const ds = vit(s) * dt; s.stats.metres += ds; s.stats.pointe = Math.max(s.stats.pointe, vit(s) * 3.6);
    if (s.pen > 0) { s.pen -= ds; s.dA += ds; if (s.pen <= 0) { s.evt.push("sorti"); suivante(s); } return; }
    s.d += ds; if (T.L - s.d < 0 && fin !== "a" && fin !== "r") s.d = T.L; const reste = T.L - s.d;
    if (fin === "c" || fin === "d") { if (reste < 12) { const vm = Math.sqrt(2 * REG.frein * Math.max(0, reste)) + 0.5; if (vit(s) > vm) { s.v = vm / (1 + s.elan); s.freine = true; } s.x += (0 - s.x) * Math.min(1, 2 * dt); }
      if (reste <= 0.05) { s.d = T.L; s.v = 0; s.freine = false; s.phase = "pose"; s.minuteur = REG.pose; s.tenu = false; s.evt.push("pose"); if (s.pouls <= REG.calme) { beau(s, 15, "Entrée au calme"); s.evt.push("ok"); } } }
    else if (fin === "r" && reste <= 0) {
      // Le relais : l'équipier part avec l'élan qu'on lui donne, et un cœur au repos.
      const q = s.jete ? s.jeteQ : 0; s.equipier++; s.L++; s.d = 0; s.x = 0.9; s.pouls = 98; s.eff = 0; s.rouge = false; s.jete = 0; s.v = q >= 1 ? 6.6 : q > 0.5 ? 5.4 : 4.4; reprendre(s, 0); s.evt.push("relais"); if (q < 1) beau(s, 6, "Relais passé");
    } else if (fin === "a" && reste <= 0) {
      s.arrivee = true; s.tA = moment(s) + reste / Math.max(1, vit(s)) - (s.jete && s.jeteQ >= 1 ? 0.15 : 0); s.fini = true; s.phase = "fin"; s.place = place(s); s.reussi = s.tA <= s.cible; if (s.reussi) { const c = coefDe(s); ajouter(s, 1000 * c, "Qualifié"); ajouter(s, Math.max(10, Math.round(avanceP(s) * c / 10) * 10), "Avance " + virgule(s.cible - s.tA, 2) + " s"); } if (s.T.k && s.place === 1) s.stats.victoires = 1; s.evt.push("arrivee");
    }
  }
  function unPas(s) {
    const dt = PAS;
    if (s.phase === "fiche") { s.tp += dt; if (s.tp > 14) partir(s); return; }
    if (s.phase === "feux") { const a = Math.ceil(s.minuteur / 0.7); s.minuteur -= dt; if (Math.ceil(s.minuteur / 0.7) !== a) s.evt.push(s.minuteur > 0 ? "bip" : "go"); if (s.minuteur <= 0) { s.phase = "ski"; s.v = 2.4; reprendre(s, 0); if (s.canon < 0) s.canon = 1; } return; }
    if (s.phase === "fin") return;
    s.t += dt;
    if (moment(s) > s.cible + REG.barriere) { s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Hors délai", -1); return; }
    const lim = s.sorties && s.sorties.find(o => o.i === s.L); if (lim && s.t > lim.t + 0.2) return eliminer(s);
    if (s.phase === "ski") pasSki(s, dt);
    else {
      s.pouls += (74 - s.pouls) / (s.st && s.st.idee === "calme" && !s.st.apnee ? REG.baisseCalme : REG.baisseTir) * dt; s.eff = 0; s.rouge = false;
      if (s.phase === "pose") { s.minuteur -= dt; if (s.minuteur <= 0) ouvrirTir(s); }
      else if (s.phase === "tir") majTir(s, dt);
      else if (s.phase === "releve") { s.minuteur -= dt; s.st.tt += dt; if (s.minuteur <= 0) quitterTir(s); }
    }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score est la somme de ce qui s'est affiché : les gestes de la course (900 environ, fois le coefficient du niveau, pour une course sans défaut), puis à l'arrivée 1 000 pour la
  // qualification et le chrono. Un seul total, celui de la barre du haut ; il ne peut que monter.
  const score = s => s.pts;
  // Où en est la partie, pour les étoiles du bandeau : les points acquis, plus la part déjà méritée de l'arrivée si l'on continue au même rythme (le vrai bilan, sur une copie). À l'arrivée, c'est le score.
  const auBout = (x, a, typ) => x + (1 - a) * (a > 0.02 ? mel(typ, x / a, a) : typ);   // x acquis au bout de la part a de la partie : le total attendu ; typ, celui d'une bonne partie ordinaire
  function enVue(s) {
    if (s.fini || s.phase === "fiche") return s.pts; const c = coefDe(s), a = borne(avance(s) / s.T.suite.length, 0, 1), f = Object.assign({}, s, { pts: auBout(s.pts, a, 600 * c) + 1000 * c, tA: auBout(moment(s), a, s.cible - 0.35 * s.T.av) });
    return s.pts + a * (Math.min(3000 * c, f.pts + avanceP(f) * c) - s.pts);
  }
  // À la fin : ce qui a le plus rapporté, et une seule chose à travailler, celle qui a coûté le plus de secondes (estimées).
  const FAMILLES = [["Tir", /centre|Touché|éclair|ordre|Cinq|Duel|effac|calme/], ["Gestes", /Pile|Bien|canon|Jeté|Relais/], ["Paliers", /LANC|TURBO|COM/], ["Descentes", /Bascule|Relevé/], ["Dépassements", /Doublé|déborde/]];
  function lecon(s) {
    const G1 = FAMILLES.map(([n, x]) => [n, Object.keys(s.src).reduce((a, m) => a + (x.test(m) ? s.src[m] : 0), 0)]).filter(g => g[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(g => g[0] + " +" + mille(g[1]));
    const rates = s.tirs.reduce((a, x) => a + 5 - x.faits, 0) + (s.elimine && s.st && !s.st.clos ? s.st.res.filter(x => !x).length : 0), lent = s.tirs.reduce((a, x) => a + Math.max(0, x.temps - 7), 0), haut = s.tirs.reduce((a, x) => a + Math.max(0, x.pouls - 145), 0), L = [[rates * REG.faute, rates > 1 ? rates + " cibles manquées : lâchez plus au centre" : "1 cible manquée : lâchez plus au centre"], [s.tRouge * 0.8, "Dans le rouge : laissez passer un anneau en côte"], [haut * 0.12, "Levez le pied avant le pas de tir"], [lent * 0.8, "Au tir, plus vite entre deux cibles"], [(s.chutes || 0) * 3, "Sur la glace, revenez dans la trace dès que ça dérape"], [s.rates * 0.8, pl(s.rates, "geste raté", "gestes ratés") + " : touchez quand l'anneau est vert"], [Math.max(0, 0.6 - s.piles / Math.max(1, s.gestesN)) * 6, "Plus au centre : chaque « pile » rapporte plus"], [0.4, "Tenez la Comète plus longtemps"]].sort((a, b) => b[0] - a[0]);
    return { gains: G1, conseil: L[0][1], cout: L[0][0] };
  }

  const COEUR = { creer, reprendre, pas, unPas, score, enVue, tour, presser, relacher, viser, ici, dIci, lire, rival, place, attendu, estVert, cadence, periode, bout, approche, sprint, vit, lecon, prix, suivant, anneauVert, calmeTir, aideTir, touche, xRival, vuRival, piste, ideal, REG, TECH, PALIERS, COURSES, BOUCLES, NEUF, BX, DUR, SUITE };
  /* ================= Le dessin : outils ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const rvb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, MEL = {};
  // Le mélange de deux couleurs, gardé en mémoire par vingtièmes : aucune couleur n'est recalculée pendant la course.
  const mixer = (a, b, f) => { const q = Math.round(borne(f, 0, 1) * 20), k = a + b + q; if (MEL[k]) return MEL[k]; const A = rvb(a), D = rvb(b), u = q / 20; return MEL[k] = "#" + A.map((v, i) => Math.round(v + (D[i] - v) * u).toString(16).padStart(2, "0")).join(""); };
  const NUIT = "#170A3E", ton = (c, f) => mixer(c, f > 0 ? "#FFFFFF" : NUIT, Math.abs(f)), rgba = (c, a) => "rgba(" + rvb(c).join(",") + "," + a + ")";
  const sort = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };   // le hasard fixe d'un élément de décor
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const lin = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const rec = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const poly = (g, L, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]); g.closePath(); g.fill(); };
  const rond = (g, x, y, r, c, bord, l) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.3); if (c) { g.fillStyle = c; g.fill(); } if (bord) { g.strokeStyle = bord; g.lineWidth = l || 1.6; g.stroke(); } };
  const ligne = (g, Q, c, l, bord) => { g.lineCap = g.lineJoin = "round"; for (const [w, cc] of bord ? [[l + 2.6, bord], [l, c]] : [[l, c]]) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); for (let i = 0; i < Q.length; i++) i ? g.lineTo(Q[i][0], Q[i][1]) : g.moveTo(Q[i][0], Q[i][1]); g.stroke(); } };
  const HALOS = {}, halo = c => { if (HALOS[c]) return HALOS[c]; const t = toile(96, 96), g = t.getContext("2d"), q = g.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, rgba(c, 1)); q.addColorStop(0.3, rgba(c, 0.45)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(0, 0, 96, 96); return HALOS[c] = t; };
  const lueur = (g, x, y, r, c, a, ry) => { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a; g.drawImage(halo(c), x - r, y - (ry || r), 2 * r, 2 * (ry || r)); g.restore(); };
  const etiq = (g, t, x, y, px, c, fd, bord) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = g.measureText(t).width + px * 1.3; g.fillStyle = fd || "rgba(38,7,109,.86)"; g.beginPath(); g.roundRect(x - l / 2, y - px * 0.9, l, px * 1.8, px * 0.9); g.fill(); if (bord) { g.strokeStyle = bord; g.lineWidth = 1.5; g.stroke(); } texte(g, t, x, y + 0.5, px, c || C); return l; };
  const PEAU = "#F0C8A4", logo = typeof Image !== "undefined" ? new Image() : {}; if (typeof document !== "undefined") logo.src = ICI + "../../img/menu-pharmacogames.webp";
  // Le logo sur son jeton, peint une fois par bord ; sans l'image, une croix.
  const JETONS = {}, jeton = bord => { const plein = logo.complete && logo.naturalWidth, cle = bord + (plein ? 1 : 0); let c = JETONS[cle]; if (c) return c; c = JETONS[cle] = toile(96, 96); const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.translate(48, 48); q.fillStyle = C; q.beginPath(); q.arc(0, 0, 41, 0, 6.3); q.fill(); if (plein) { q.save(); q.beginPath(); q.arc(0, 0, 40, 0, 6.3); q.clip(); q.drawImage(logo, -41, -41, 82, 82); q.restore(); } else { rec(q, -6, -22, 12, 44, G); rec(q, -22, -6, 44, 12, G); } if (bord) { q.strokeStyle = bord; q.lineWidth = 6; q.beginPath(); q.arc(0, 0, 41, 0, 6.3); q.stroke(); } return c; };
  const disqueLogo = (g, x, y, rx, ry, bord) => { const e = 48 / 41; g.drawImage(jeton(bord), x - rx * e, y - ry * e, rx * 2 * e, ry * 2 * e); };

  /* --- La caméra : une vraie perspective, qui tourne autour du skieur sans jamais sauter --- */
  // Monde en mètres : x vers l'est, y en haut, z vers le nord ; un cap de 0 regarde le nord, positif vers la droite. L'horizon reste à la hauteur hz de l'image.
  function objectif(L) {
    const c = { x: 0, y: 2, z: 0, cap: 0, F: 420, hz: 200, cx: L / 2, s: 0, c: 1, pres: 0.7,
      placer(x, y, z, cap, F, hz, cx) { c.x = x; c.y = y; c.z = z; c.cap = cap; c.F = F; c.hz = hz; c.cx = cx === undefined ? L / 2 : cx; c.s = Math.sin(cap); c.c = Math.cos(cap); },
      prof: (x, z) => (x - c.x) * c.s + (z - c.z) * c.c, cote: (x, z) => (x - c.x) * c.c - (z - c.z) * c.s,
      // Un point du monde : [abscisse, ordonnée, pixels par mètre, profondeur], ou rien s'il est derrière l'œil.
      P(x, y, z) { const d = c.prof(x, z); if (d < c.pres) return null; const k = c.F / d; return [c.cx + c.cote(x, z) * k, c.hz - (y - c.y) * k, k, d]; } };
    return c;
  }

  /* --- Les skieurs : un squelette en mètres (x à droite, y en haut, z devant), des os de longueur fixe, projeté puis habillé --- */
  const OS = { cuisse: 0.45, tibia: 0.45, cheville: 0.1, bras: 0.29, avant: 0.28, dos: 0.5, epaule: 0.2, hanche: 0.1, tete: 0.135, baton: 1.42, ski: 1.05 };
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sou = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nor = a => Math.sqrt(sca(a, a)), uni = a => { const n = nor(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
  // Le genou et le coude : la chaîne à deux os qui va de A à B, pliée du côté de v ; si B est trop loin, le membre se tend vers lui.
  function plier(A, B2, l1, l2, v) {
    let d = sou(B2, A), n = nor(d); const m = l1 + l2 - 0.004; if (n > m) { d = add([0, 0, 0], d, m / n); n = m; } if (n < Math.abs(l1 - l2) + 0.02) { d = add([0, 0, 0], uni(d), Math.abs(l1 - l2) + 0.02); n = nor(d); }
    const u = uni(d), a = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), w = uni(add(v, u, -sca(v, u))); return [add(add(A, u, a), w, h), add(A, d, 1)];
  }
  // Autour du bras (axe u), la direction du coude va de a vers b sans dépasser l'angle max : même quand le bras passe par une position où elle est indécise, le coude ne bascule pas.
  function tourner(a, b, u, max) { const ap = p => add(p, u, -sca(p, u)), B2 = ap(b), nb = nor(B2); if (!a) return nb > 0.01 ? uni(B2) : [0, -1, 0]; let A = ap(a); A = nor(A) > 0.05 ? uni(A) : uni(B2); if (nb < 0.05) return A; const e = uni(B2), c = [u[1] * A[2] - u[2] * A[1], u[2] * A[0] - u[0] * A[2], u[0] * A[1] - u[1] * A[0]], an = borne(Math.atan2(sca(c, e), sca(A, e)), -max, max); return [0, 1, 2].map(i => A[i] * Math.cos(an) + c[i] * Math.sin(an)); }
  // Une pose : quelques nombres, qui se mélangent d'une technique à l'autre ; les articulations en découlent.
  // px, py, pz : le bassin ; dos : inclinaison du buste vers l'avant ; roulis : vers la droite ; tourne : épaules ; f : les deux pieds [x, y, z, cap du ski] ; m : les deux mains ;
  // pl : le bâton est planté (1) ou libre (0) ; ab : angle du bâton libre sous l'horizontale ; regard : la tête par rapport au buste.
  const melV = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)];
  const melP = (a, b, u) => { if (u <= 0) return a; if (u >= 1) return b; const o = {}; for (const k in b) o[k] = typeof b[k] === "number" ? mel(a[k], b[k], u) : b[k].map((q, i) => Array.isArray(q) ? q.map((v, j) => mel(a[k][i][j], v, u)) : mel(a[k][i], q, u)); return o; };
  // cle : une courbe qui passe par des repères [instant, valeur] sans s'arrêter à chacun (pentes bornées : elle ne dépasse jamais un repère).
  const cle = (u, L) => {
    const n = L.length; if (u <= L[0][0]) return L[0][1]; if (u >= L[n - 1][0]) return L[n - 1][1]; let i = 0; while (u > L[i + 1][0]) i++;
    const p = k => (L[k + 1][1] - L[k][1]) / (L[k + 1][0] - L[k][0]), t = k => { if (k <= 0 || k >= n - 1) return 0; const a = p(k - 1), b = p(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, h = L[i + 1][0] - L[i][0], x = (u - L[i][0]) / h, y = 1 - x;
    return y * y * (1 + 2 * x) * L[i][1] + x * x * (3 - 2 * x) * L[i + 1][1] + h * (x * y * y * t(i) - x * x * y * t(i + 1));
  };
  // Le pas de patineur. u : de 0 (la poussée) à 1 (la glisse finie) ; c : la jambe qui pousse (-1 gauche, 1 droite) ; o.force ; o.cote : en côte, court, bas et ouvert ; o.sans : pas de bâtons sur cet appui.
  function patine(u, c, o) {
    o = o || {}; const e = o.cote || 0, a = mel(1, 0.8, e) * (0.72 + 0.28 * (o.force === undefined ? 1 : o.force)), i = c > 0 ? 1 : 0, f = [0, 0], m = [0, 0], g = -c;
    f[i] = [c * cle(u, [[0, 0.17], [0.26, 0.15 + 0.5 * a], [0.5, 0.4], [1, 0.12]]), cle(u, [[0, 0], [0.24, 0], [0.46, 0.17], [0.8, 0.1], [1, 0.05]]), cle(u, [[0, 0], [0.26, -0.3 * a], [0.55, -0.34], [1, -0.04]]), c * cle(u, [[0, mel(0.2, 0.32, e)], [0.26, 0.42 + 0.14 * e], [0.6, 0.3], [1, 0.12]])];
    f[1 - i] = [g * cle(u, [[0, 0.12], [0.3, 0.1], [1, 0.17]]), cle(u, [[0, 0.05], [0.12, 0], [1, 0]]), cle(u, [[0, -0.04], [0.25, 0.16], [1, 0]]), g * cle(u, [[0, 0.12], [0.2, mel(0.2, 0.32, e)], [1, mel(0.2, 0.32, e)]])];
    for (const j of [0, 1]) { const s = j ? 1 : -1, b = o.sans ? 0.35 : 1; m[j] = [s * cle(u, [[0, 0.25], [0.3, 0.3], [0.6, 0.36], [1, 0.25]]), mel(1.02, cle(u, [[0, 1.34], [0.34, 0.88], [0.5, 0.84], [1, 1.34]]), b), mel(0.12, cle(u, [[0, 0.44], [0.34, -0.18], [0.48, -0.32], [0.8, 0.2], [1, 0.44]]), b)]; }
    return { px: g * cle(u, [[0, -0.12], [0.4, 0.07], [1, 0.12]]), py: cle(u, [[0, 0.83], [0.14, 0.76], [0.55, 0.9], [1, 0.83]]) - 0.07 * e, pz: 0, dos: cle(u, [[0, 0.45], [0.24, 0.72], [0.65, 0.4], [1, 0.45]]) + 0.12 * e, roulis: g * cle(u, [[0, -0.06], [0.4, 0.12], [1, 0.06]]), tourne: g * cle(u, [[0, 0], [0.3, 0.16], [1, 0]]), f, m, pl: o.sans ? [0, 0] : [1, 1].map(() => cle(u, [[0, 1], [0.34, 1], [0.55, 0], [0.76, 0], [1, 1]])), ab: [0.62, 0.62], regard: -0.3 };
  }
  // La poussée des deux bâtons ensemble. h : bras qui se lèvent (0 à 1) ; u : après le relâché, de 0 à 1.
  function simultane(h, u) {
    const l = { px: 0, py: mel(0.88, 0.97, h), pz: 0, dos: mel(0.34, 0.12, h), roulis: 0, tourne: 0, f: [[-0.11, 0, 0.03, 0], [0.11, 0, -0.03, 0]], m: [[-0.24, mel(1.02, 1.62, h), mel(0.2, 0.42, h)], [0.24, mel(1.02, 1.62, h), mel(0.2, 0.42, h)]], pl: [0.9 * h, 0.9 * h], ab: [0.7, 0.7], regard: -0.2 };
    if (u === undefined || u >= 1) return l;
    const y = cle(u, [[0, 1.6], [0.3, 0.78], [0.5, 0.72], [1, 1.02]]), z = cle(u, [[0, 0.44], [0.3, -0.05], [0.5, -0.48], [1, 0.2]]);
    return Object.assign(l, { py: cle(u, [[0, 0.95], [0.3, 0.74], [0.55, 0.8], [1, 0.88]]), pz: cle(u, [[0, 0], [0.3, -0.12], [1, 0]]), dos: cle(u, [[0, 0.2], [0.3, 1.18], [0.55, 1.1], [1, 0.34]]), m: [[-0.25, y, z], [0.25, y, z]], pl: [0, 1].map(() => cle(u, [[0, 1], [0.34, 1], [0.46, 0], [1, 0]])), regard: -0.5 });
  }
  const oeuf = b => ({ px: 0, py: 0.6 + 0.012 * b, pz: -0.1, dos: 1.27, roulis: 0, tourne: 0, f: [[-0.15, 0, 0.06, 0], [0.15, 0, 0.02, 0]], m: [[-0.09, 0.86, 0.6], [0.09, 0.84, 0.58]], pl: [0, 0], ab: [0.02, 0.02], regard: -1.02 });
  const virer = p => ({ px: 0, py: 0.72, pz: -0.05, dos: 0.78, roulis: 0.1 * p, tourne: -0.2 * p, f: [[-0.18, 0, 0.1 * p, 0], [0.18, 0, -0.1 * p, 0]], m: [[-0.42, 0.92, 0.36], [0.42, 0.92, 0.36]], pl: [0, 0], ab: [0.36, 0.36], regard: -0.6 });
  const pret = b => ({ px: 0, py: 0.86 + 0.01 * b, pz: -0.04, dos: 0.5, roulis: 0, tourne: 0, f: [[-0.13, 0, 0.05, -0.06], [0.13, 0, -0.05, 0.06]], m: [[-0.27, 1.24 + 0.01 * b, 0.4], [0.27, 1.24 + 0.01 * b, 0.4]], pl: [1, 1], ab: [0.7, 0.7], regard: -0.34 });
  const freine = { px: 0, py: 0.7, pz: -0.14, dos: 0.55, roulis: 0, tourne: 0, f: [[-0.34, 0, 0.1, 0.36], [0.34, 0, 0.1, -0.36]], m: [[-0.4, 0.95, 0.3], [0.4, 0.95, 0.3]], pl: [0, 0], ab: [0.3, 0.3], regard: -0.4 };
  const fente = { px: 0, py: 0.6, pz: -0.05, dos: 0.7, roulis: 0, tourne: 0.1, f: [[-0.1, 0, -0.5, 0], [0.1, 0.02, 0.62, 0]], m: [[-0.34, 0.86, -0.5], [0.34, 0.9, -0.44]], pl: [0, 0], ab: [0.5, 0.5], regard: -0.5 };
  const gagne = b => ({ px: 0, py: 0.94 + 0.02 * b, pz: 0, dos: 0.02, roulis: 0.04 * b, tourne: 0, f: [[-0.17, 0, 0.02, -0.08], [0.17, 0, -0.02, 0.08]], m: [[-0.42, 1.84 + 0.04 * b, 0.12], [0.42, 1.86 - 0.04 * b, 0.12]], pl: [0, 0], ab: [-0.9, -0.9], regard: -0.1 });

  // Au pas de tir. fu : la carabine, du dos (0) aux mains (1) ; pr : les mains sur la carabine (droite, gauche) ; pb : les bâtons posés au sol.
  const prend = { px: 0, py: 0.84, pz: -0.03, dos: 0.36, roulis: 0.05, tourne: -0.35, f: [[-0.19, 0, 0.05, -0.1], [0.19, 0, -0.05, 0.1]], m: [[-0.26, 1.02, 0.34], [0.3, 1.2, -0.1]], pl: [0, 0], ab: [0.9, 0.9], regard: -0.1, fu: 0.55, pr: [1, 0], pb: 0.8 };
  const genou = { px: 0, py: 0.44, pz: -0.3, dos: 0.95, roulis: 0, tourne: -0.1, f: [[-0.24, 0.02, 0.02, -0.35], [0.24, 0.05, -0.62, 0.7]], m: [[-0.25, 0.3, 0.42], [0.2, 0.55, 0.3]], pl: [0, 0], ab: [0.9, 0.9], regard: -0.8, fu: 0.9, pr: [1, 0.35], pb: 1 };
  const couche = b => ({ px: 0, py: 0.19 + 0.006 * b, pz: -0.5, dos: 1.34, roulis: 0, tourne: 0, f: [[-0.3, 0.06, -1.36, -1.35], [0.3, 0.06, -1.36, 1.35]], m: [[-0.1, 0.3, 0.42], [0.12, 0.3, 0.2]], pl: [0, 0], ab: [0.9, 0.9], regard: -1.28, fu: 1, pr: [1, 1], pb: 1 });
  const epaule = b => ({ px: -0.02, py: 0.925 + 0.004 * b, pz: 0, dos: 0.03, roulis: 0, tourne: -0.62, f: [[-0.2, 0, 0.08, -0.12], [0.2, 0, -0.08, 0.2]], m: [[0.02, 1.28, 0.36], [0.12, 1.28, 0.1]], pl: [0, 0], ab: [0.9, 0.9], regard: 0.05, fu: 1, pr: [1, 1], pb: 1 });
  const tombe = { px: 0, py: 0.42, pz: -0.22, dos: 0.35, roulis: 0, tourne: 0.2, f: [[-0.2, 0, 0.38, -0.25], [0.16, 0.05, 0.3, 0.3]], m: [[-0.62, 1.0, 0.16], [0.6, 0.72, -0.12]], pl: [0, 0], ab: [0.1, 0.1], regard: -0.25 };
  // Une pose mise à plat, pour que le corps la suive nombre par nombre (voir maPose), et retour.
  const aplat = p => [p.px, p.py, p.pz, p.dos, p.roulis, p.tourne, ...p.f[0], ...p.f[1], ...p.m[0], ...p.m[1], p.pl[0], p.pl[1], p.ab[0], p.ab[1], p.regard, p.fu || 0, p.pr ? p.pr[0] : 0, p.pr ? p.pr[1] : 0, p.pb || 0];
  const relief = v => ({ px: v[0], py: v[1], pz: v[2], dos: v[3], roulis: v[4], tourne: v[5], f: [v.slice(6, 10), v.slice(10, 14)], m: [v.slice(14, 17), v.slice(17, 20)], pl: [v[20], v[21]], ab: [v[22], v[23]], regard: v[24], fu: v[25], pr: [v[26], v[27]], pb: v[28] });
  // La pointe du bâton, d'après la main : planté, elle touche la neige derrière elle ; libre, il traîne vers l'arrière.
  const pointeDe = (a, pl, ab, sg) => { const L = OS.baton, h = Math.min(L - 0.05, a[1]), z1 = -Math.sqrt(Math.max(0, L * L - h * h - 0.01)), y2 = Math.max(0.05 - a[1], -L * Math.sin(ab)), z2 = -Math.sqrt(Math.max(0, L * L - y2 * y2)); return add(a, uni([sg * 0.1, mel(y2, -h, pl), mel(z2, z1, pl)]), L); };

  // Une main ne traverse pas l'épaule : d'avant en arrière, elle passe par le bas, le long de la hanche. Rend la hauteur permise.
  const passeBas = (p, m) => { const sy = p.py + Math.cos(p.dos) * 0.465, dz = m[2] - p.pz - Math.sin(p.dos) * 0.465, w = dz - 0.02, y0 = sy - 0.33 + w + Math.sqrt(w * w + 0.006), e = m[1] - y0, y = m[1] - (e + Math.sqrt(e * e + 0.0016)) / 2 + 0.012; return mel(y, m[1], doux(-p.ab[0] / 0.5)); };

  // Du corps aux articulations, dans le repère du skieur.
  function squelette(p) {
    const B0 = [p.px, p.py, p.pz], cr = Math.cos(p.roulis), sr = Math.sin(p.roulis), cd = Math.cos(p.dos), sd = Math.sin(p.dos), ct = Math.cos(p.tourne), st = Math.sin(p.tourne);
    const H1 = [sr * cd, cr * cd, sd], D0 = [cr, -sr, 0], Av = [-sr * sd, -cr * sd, cd];   // le long du dos, vers la droite, vers le devant du buste
    const D1 = add(add([0, 0, 0], D0, ct), Av, st), co = add(B0, H1, OS.dos), S = [-1, 1].map(s => add(add(B0, H1, OS.dos * 0.93), D1, s * OS.epaule)), hi = [-1, 1].map(s => add(add(B0, D0, s * OS.hanche), H1, 0.02));
    const j = { B0, H1, D0, D1, Av, co, S, hi, ge: [], pi: [], cp: [], mu: [], ma: [], po: [], bh: [] };
    // La carabine : dans le dos, canon vers le haut ; aux mains, crosse à l'épaule droite. Elle passe de l'un à l'autre par le côté.
    let ar = null; const arme1 = () => { const fu = p.fu || 0, f = (u, h, d) => add(add(add(j.B0, H1, h), D1, u), Av, d), a0 = f(0.1, 0, -0.2), b0 = f(0.03, 0.34, -0.2), d0 = uni(sou(b0, a0)); if (fu < 0.001) return [a0, b0, f(-0.06, 0.9, -0.17), d0]; const a1 = add(S[1], [-0.03, -0.02, 0.03], 1), u = borne(fu, 0, 1), a = melV(a0, a1, u), arc = Math.sin(Math.PI * u), d = uni(add(melV(d0, [0, 0.01, 1], u), [0.5, 0.35, 0], arc)); a[0] += 0.3 * arc; a[1] += 0.12 * arc; return [a, add(a, d, 0.35), add(a, d, 0.91), d]; };
    // Le pied d'appui commande : le bassin descend si la jambe ne l'atteint pas.
    for (const s of [0, 1]) { const f = p.f[s]; if (f[1] > 0.1) continue; const dx = f[0] - hi[s][0], dz = f[2] - hi[s][2], m = OS.cuisse + OS.tibia - 0.01, h = Math.sqrt(Math.max(0.04, m * m - dx * dx - dz * dz)) + OS.cheville + f[1]; if (hi[s][1] > h) { const q = (hi[s][1] - h) * doux((0.1 - f[1]) / 0.08); for (const t of [j.B0, j.co, hi[0], hi[1], S[0], S[1]]) t[1] -= q; } }
    for (const s of [0, 1]) { const f = p.f[s], sg = s ? 1 : -1, [k, a] = plier(hi[s], [f[0], f[1] + OS.cheville, f[2]], OS.cuisse, OS.tibia, [Math.sin(f[3]) * 0.7 + sg * 0.12, 0.1, 1]); j.ge.push(k); j.pi.push(a); j.cp.push(f[3]); }
    j.ar = arme1(); if (p.fu > 0.001 && p.pr) ar = j.ar;
    for (const s of [0, 1]) { const sg = s ? 1 : -1, r = ar && p.pr[1 - s], v0 = [p.m[s][0], passeBas(p, p.m[s]), p.m[s][2]], v = r ? melV(v0, add(ar[0], ar[3], s ? 0.17 : 0.42), r) : v0, q = uni(sou(v, S[s])); let vc = [sg * 0.62 * (1 - q[0] * q[0]), -q[2] - 0.7 * q[0] * q[0], q[1]]; if (p.coude) vc = p.coude[s] = tourner(p.coude[s], vc, q, p.pasC); const [k, a] = plier(S[s], v, OS.bras, OS.avant, vc); j.mu.push(k); j.ma.push(a);
      let t = p.pointe && p.pointe[s]; if (!t) { t = pointeDe(a, p.pl[s], p.ab[s], sg); if (p.suit) t = add(t, p.suit[s], 1); } if (t[1] < 0) t[1] = 0; j.po.push(p.pb ? melV(t, [sg * 0.66, 0.03, -0.95], p.pb) : t); j.bh.push(p.pb ? melV(a, [sg * 0.6, 0.03, 0.45], p.pb) : a); }
    const at = p.dos + p.regard; j.tr = [sr * Math.cos(at), cr * Math.cos(at), Math.sin(at)]; j.tf = uni([Math.sin(p.tourne) * 0.4, -Math.sin(at), Math.cos(at)]); j.cou = add(co, H1, 0.02); j.te = add(add(co, j.tr, 0.185), j.tf, 0.02); return j;
  }
  // Un membre : une forme effilée d'un cercle à l'autre.
  const gaineC = (g, a, b, ra, rb) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.moveTo(a[0] - Math.sin(an) * ra, a[1] + Math.cos(an) * ra); g.arc(a[0], a[1], ra, an + 1.571, an + 4.712); g.arc(b[0], b[1], rb, an - 1.571, an + 1.571); g.closePath(); }, gaine = (g, a, b, ra, rb) => { g.beginPath(); gaineC(g, a, b, ra, rb); };
  const enveloppe = L => { L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const f = Q => { const H1 = []; for (const p of Q) { while (H1.length > 1 && (H1[H1.length - 1][0] - H1[H1.length - 2][0]) * (p[1] - H1[H1.length - 2][1]) - (H1[H1.length - 1][1] - H1[H1.length - 2][1]) * (p[0] - H1[H1.length - 2][0]) <= 0) H1.pop(); H1.push(p); } H1.pop(); return H1; }; return f(L).concat(f(L.slice().reverse())); };
  const bosseC = (g, C1, e) => { const L = []; for (const [x, y, r] of C1) for (let i = 0; i < 9; i++) L.push([x + (r + e) * Math.cos(i * 0.6981), y + (r + e) * Math.sin(i * 0.6981)]); const E = enveloppe(L), n = E.length; for (let i = 0; i < n; i++) { const a = E[i], b = E[(i + 1) % n], X = (a[0] + b[0]) / 2, Yy = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], X, Yy) : g.moveTo(X, Yy); } g.quadraticCurveTo(E[0][0], E[0][1], (E[0][0] + E[1 % n][0]) / 2, (E[0][1] + E[1 % n][1]) / 2); g.closePath(); }, bosse = (g, C1) => { g.beginPath(); bosseC(g, C1, 0); };

  // Dessine un skieur. cam : l'objectif ; o : { x, y, z } du sol sous lui, cap, pente (rad), penche (rad, vers la droite), pose, q : ses couleurs, sol(x, z) : hauteur de la neige, lum : d'où vient la lumière (-1 gauche, 1 droite), loin : voile du lointain.
  const COMBI = {}; // les couleurs dérivées d'une tenue
  const tenue = (q, vc, vo) => { const k = q.a + q.b + (q.moi || 0) + vc + Math.round((vo || 0) * 10); if (COMBI[k]) return COMBI[k]; const v = c => vo ? mixer(c, vc, Math.round(vo * 10) / 10) : c, f = c => { const m = v(c); return { c: m, l: ton(m, 0.24), o: ton(m, -0.34), t: ton(m, -0.62) }; }; return COMBI[k] = { a: f(q.a), a2: f(ton(q.a, -0.16)), b: f(q.b), peau: f(PEAU), noir: f("#2B2547"), gant: f("#3A3560"), acier: f("#5A5F78"), bois: f(q.moi ? "#C98A3E" : "#A8743C"), ski: f(q.moi ? "#F2722B" : q.b), bat: f("#EDEBF8"), doss: f(C), N: v(N) }; };
  function athlete(g, cam, o) {
    const j = o.J || squelette(o.pose), q = o.q, K = tenue(q, o.vc || "#FFFFFF", o.loin), sc = Math.sin(o.cap), cc = Math.cos(o.cap), pe = Math.tan(o.pente || 0), cb = Math.cos(o.penche || 0), sb = Math.sin(o.penche || 0), lum = o.lum || -1;
    const M = (p, plat) => { let x = p[0], y = p[1]; if (!plat) { const X = x * cb + y * sb; y = y * cb - x * sb; x = X; } return [o.x + x * cc + p[2] * sc, o.y + y + p[2] * pe, o.z - x * sc + p[2] * cc]; }, P = (p, plat) => { const m = M(p, plat); return cam.P(m[0], m[1], m[2]); };
    const R0 = cam.P(o.x, o.y, o.z); if (!R0) return null; const k = R0[2]; if (k < (o.simple ? o.seuil || 24 : 15)) { mini(g, P, j, o, K, k); const t = P(j.te); return { k, tete: t, pied: R0, j, M }; } const fin = k > 34 && !(o.simple && (k < 80 || o.seuil > 32)), L = [], S = p => P(p), z = (...a) => a.reduce((s, p) => s + p[3], 0) / a.length;
    // Une pièce : sa profondeur, sa couleur, son contour (chemin), puis ses détails.
    const piece = (d, c, chemin, x0, y0, x1, y1, det, ski) => L.push({ ski, d, c, chemin, b: [x0, y0, x1, y1], det });
    const tige = (A, B2, ra, rb, c, dz, det) => { const a = S(A), b = S(B2); if (!a || !b) return; const ka = a[2], kb = b[2], an = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(an), ny = Math.cos(an), w = Math.max(ra * ka, rb * kb), sg = nx * lum - ny * 0.6 > 0 ? 1 : -1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; piece(z(a, b) + (dz || 0), c, e => gaineC(g, a, b, ra * ka + e, rb * kb + e), mx + nx * w * sg, my + ny * w * sg, mx - nx * w * sg, my - ny * w * sg, det && (() => det(a, b, an, ka))); };
    // Les skis : à plat sur la neige pour l'appui, dans l'axe du pied ; spatule relevée.
    const SK = [0, 1].map(s => { const f = o.pose.f[s], a = f[3], sa = Math.sin(a), ca = Math.cos(a), e = [j.pi[s][0], Math.max(0, j.pi[s][1] - OS.cheville), j.pi[s][2]], Q = (l, w, h) => P([e[0] + sa * l + ca * w, e[1] + 0.012 + (h || 0) + (e[1] > 0.03 ? l * 0.06 : 0), e[2] + ca * l - sa * w], e[1] < 0.02 && !o.penche); return { e, Q, a }; });
    SK.forEach(({ e, Q }, s) => { const w = 0.05, l = OS.ski, A = [Q(-l * 0.86, -w * 0.8), Q(-l * 0.86, w * 0.8), Q(0, w * 1.05), Q(l * 0.86, w * 0.95), Q(l * 0.98, w * 0.62, 0.05), Q(l * 1.06, 0, 0.12), Q(l * 0.98, -w * 0.62, 0.05), Q(l * 0.86, -w * 0.95), Q(0, -w * 1.05)]; if (A.some(p => !p)) return; const c = K.ski, m = Q(0, 0);
      piece(m[3] + 0.5, c, () => { A.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }, A[0][0], A[0][1] - 4, A[4][0], A[4][1] + 6, fin && (() => { const a = Q(-l * 0.5, 0), b = Q(-l * 0.2, 0), d = Q(l * 0.3, 0), f = Q(l * 0.62, 0); if (a && b && d && f) { g.lineCap = "butt"; g.strokeStyle = K.b.c; g.lineWidth = Math.max(1, 0.05 * k * Math.abs(A[2][1] - A[8][1] || 1) / (0.1 * k) + 0.8); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(d[0], d[1]); g.lineTo(f[0], f[1]); g.stroke(); } }), 1); });
    // Les jambes.
    for (const s of [0, 1]) { const f = o.pose.f[s], sa = Math.sin(f[3]), ca = Math.cos(f[3]), a = j.pi[s], t = [a[0] - sa * 0.1, a[1] - 0.045, a[2] - ca * 0.1], b = [a[0] + sa * 0.15, a[1] - 0.05, a[2] + ca * 0.15];
      tige(t, b, 0.05, 0.043, K.noir, -0.03); tige(a, add(a, uni(sou(j.ge[s], a)), 0.12), 0.055, 0.058, K.noir, -0.02, fin && ((p, r, an, kk) => { g.strokeStyle = K.b.c; g.lineWidth = 0.022 * kk; g.beginPath(); const X = mel(p[0], r[0], 0.95), Y1 = mel(p[1], r[1], 0.95), n = 0.052 * kk; g.moveTo(X - Math.sin(an) * n, Y1 + Math.cos(an) * n); g.lineTo(X + Math.sin(an) * n, Y1 - Math.cos(an) * n); g.stroke(); }));
      const bande = (n1, n2) => (p, r, an, kk) => { const dv = s ? 1 : -1, qx = Math.sign(cam.cote(o.x + cc, o.z - sc) - cam.cote(o.x, o.z)) || 1, vue = dv * (cam.prof(o.x + cc, o.z - sc) - cam.prof(o.x, o.z)); const dec = vue < -0.3 ? 0 : qx * dv; if (vue > 0.5) return; const n = [Math.sin(an) * dec, -Math.cos(an) * dec], sg = n[0] * qx * dv < 0 ? -1 : 1; g.lineCap = "butt"; g.strokeStyle = K.b.c; g.lineWidth = 0.03 * kk; g.beginPath(); g.moveTo(p[0] + n[0] * sg * n1 * kk * 0.62, p[1] + n[1] * sg * n1 * kk * 0.62); g.lineTo(r[0] + n[0] * sg * n2 * kk * 0.62, r[1] + n[1] * sg * n2 * kk * 0.62); g.stroke(); };
      tige(j.ge[s], add(a, uni(sou(j.ge[s], a)), 0.1), 0.068, 0.05, K.a2, 0, fin && bande(0.068, 0.05)); tige(j.hi[s], j.ge[s], 0.098, 0.07, K.a2, 0.01, fin && bande(0.098, 0.07)); }
    // Le buste, d'un seul tenant : bassin, taille, cage, épaules.
    const T0 = [j.hi[0], j.hi[1], add(j.B0, j.H1, 0.26), add(add(j.B0, j.H1, 0.36), j.Av, 0.035), add(j.S[0], j.H1, -0.02), add(j.S[1], j.H1, -0.02), add(j.co, j.H1, -0.02)], RT = [0.105, 0.105, 0.115, 0.13, 0.085, 0.085, 0.09], TP = T0.map(S); if (TP.some(p => !p)) return null;
    const c0 = S(add(j.B0, j.H1, 0.25)), an = Math.atan2(TP[6][1] - S(j.B0)[1], TP[6][0] - S(j.B0)[0]), wT = 0.2 * k, sgT = -Math.sin(an) * lum - Math.cos(an) * 0.6 > 0 ? 1 : -1, tx = -Math.sin(an) * wT * sgT, ty = Math.cos(an) * wT * sgT;
    const plan = (u, h, dv) => S(add(add(add(j.B0, j.H1, h), j.D1, u), j.Av, dv)), face = s => { const a = M(j.B0), b = M(add(j.B0, s, 1)); return cam.prof(b[0], b[2]) - cam.prof(a[0], a[2]) + (b[1] - a[1]) * (cam.y - a[1] - 1) / -Math.max(2, R0[3]); };   // négatif : cette face nous regarde
    const dosV = face(add([0, 0, 0], j.Av, -1)) < 0.12, dr = face(j.D1), cotV = dr < 0 ? 1 : -1;
    piece(z(c0), K.a, e => bosseC(g, TP.map((p, i) => [p[0], p[1], RT[i] * p[2]]), e), c0[0] + tx, c0[1] + ty, c0[0] - tx, c0[1] - ty, () => {
      // Le dossard : une chasuble claire sur le haut du buste, bordée ; puis l'ombre du modelé, du côté opposé à la lumière.
      const bas = add(j.B0, j.H1, 0.2), D1 = [[add(bas, j.D1, -0.055), 0.098], [add(bas, j.D1, 0.055), 0.098], [T0[3], 0.127], [add(j.S[0], j.H1, -0.05), 0.082], [add(j.S[1], j.H1, -0.05), 0.082]].map(([p, q1]) => { const v = S(p); return v && [v[0], v[1], q1 * v[2]]; }); if (D1.every(Boolean)) { g.fillStyle = K.b.c; g.beginPath(); bosseC(g, D1, 0); g.fill(); g.fillStyle = K.doss.c; g.beginPath(); bosseC(g, D1, -0.026 * k); g.fill(); }
      if (fin) { const d = g.createLinearGradient(c0[0] + tx, c0[1] + ty, c0[0] - tx, c0[1] - ty); d.addColorStop(0, "rgba(255,255,255,.3)"); d.addColorStop(0.34, "rgba(255,255,255,0)"); d.addColorStop(0.62, "rgba(23,10,62,0)"); d.addColorStop(1, "rgba(23,10,62,.42)"); g.fillStyle = d; g.beginPath(); bosseC(g, TP.map((p, i) => [p[0], p[1], RT[i] * p[2]]), 0); g.fill(); }
      const cote = Math.abs(dr), c1 = cote > 0.55 ? plan(cotV * 0.2, 0.3, 0) : dosV ? plan(0, 0.31, -0.15) : plan(0, 0.31, 0.15), r1 = 0.098 * k; if (c1 && k > 20) { const e = cote > 0.55 ? Math.max(0.5, cote) : Math.max(0.5, Math.sqrt(1 - cote * cote)); g.save(); g.translate(c1[0], c1[1]); g.rotate(an + 1.571); if (q.moi) disqueLogo(g, 0, 0, r1 * e, r1, K.N); else if (fin || k > 60) texte(g, String(q.num || 7), 0, 0, 0.17 * k, K.N); g.restore(); } });
    // Les bras.
    for (const s of [0, 1]) { tige(j.S[s], j.mu[s], 0.068, 0.054, K.a, 0, 0); tige(j.mu[s], j.ma[s], 0.054, 0.04, K.a, 0, fin && ((p, r, a1, kk) => { g.strokeStyle = K.b.c; g.lineWidth = 0.03 * kk; g.lineCap = "butt"; const X = mel(p[0], r[0], 0.66), Y1 = mel(p[1], r[1], 0.66), n = 0.044 * kk; g.beginPath(); g.moveTo(X - Math.sin(a1) * n, Y1 + Math.cos(a1) * n); g.lineTo(X + Math.sin(a1) * n, Y1 - Math.cos(a1) * n); g.stroke(); })); const m = S(j.ma[s]); if (m) piece(m[3] - 0.02, K.gant, e => { g.moveTo(m[0] + 0.058 * m[2] + e, m[1]); g.arc(m[0], m[1], 0.058 * m[2] + e, 0, 6.2832); }, m[0] + lum * 0.05 * k, m[1] - 0.05 * k, m[0] - lum * 0.05 * k, m[1] + 0.05 * k);
      // Le bâton : manche clair, rondelle et pointe.
      const b = S(j.po[s]), mb = S(j.bh[s]); if (mb && b) { const l = Math.max(1.5, 0.026 * k), an1 = Math.atan2(b[1] - mb[1], b[0] - mb[0]), r1 = add(j.po[s], uni(sou(j.bh[s], j.po[s])), 0.09), rp = S(r1); L.push({ d: z(mb, b) + 0.02, trait: 1, l, a: mb, b, rp, an1, k: mb[2] }); } }
    // La tête : bonnet, lunettes, visage.
    const te = S(j.te), ck = S(j.cou); if (te && ck) { const r = OS.tete * te[2], av = S(add(j.te, j.tf, 0.1)), ha = S(add(j.te, j.tr, 0.1)), fx = av ? (av[0] - te[0]) / (0.1 * te[2]) : 0, prof = av ? (av[3] - te[3]) / 0.1 : 0, rot = Math.atan2(ha[0] - te[0], te[1] - ha[1]); tige(j.cou, add(j.te, j.tr, -0.06), 0.062, 0.062, q.moi ? K.b : K.a2, 0.02);
      piece(te[3] - 0.03, K.peau, e => { g.moveTo(te[0] + r + e, te[1]); g.arc(te[0], te[1], r + e, 0, 6.2832); }, te[0] + lum * r, te[1] - r, te[0] - lum * r, te[1] + r, () => coiffer(g, te[0], te[1], r, fx, prof, rot, q, K, lum)); }
    // La carabine : en bandoulière, ou aux mains.
    if (!o.sansArme) { const [a, b, c] = j.ar; tige(b, c, 0.02, 0.015, K.acier, -0.05); tige(a, b, 0.052, 0.034, q.moi ? K.bois : K.bois, -0.06, fin && ((p, r2, an1, kk) => { g.strokeStyle = K.noir.c; g.lineWidth = 0.026 * kk; g.lineCap = "butt"; g.beginPath(); for (const u of [0.55, 0.75]) { const X = mel(p[0], r2[0], u), Y1 = mel(p[1], r2[1], u), n = 0.04 * kk; g.moveTo(X - Math.sin(an1) * n, Y1 + Math.cos(an1) * n); g.lineTo(X + Math.sin(an1) * n, Y1 - Math.cos(an1) * n); } g.stroke(); })); }
    L.sort((a, b) => b.d - a.d); g.lineJoin = "round"; g.lineCap = "round";
    // Le contour de la silhouette d'abord, d'un seul trait sombre ; puis les volumes, chacun éclairé d'un côté.
    const ep = borne(k * 0.034, 0.9, 3.4); g.strokeStyle = K.N; g.lineCap = "butt"; g.lineWidth = Math.max(1.5, 0.026 * k) + ep * 1.5; g.beginPath(); for (const p of L) if (p.trait) { g.moveTo(p.a[0], p.a[1]); g.lineTo(p.b[0], p.b[1]); } g.stroke(); g.fillStyle = K.N; g.beginPath(); for (const p of L) if (!p.trait && !p.ski) p.chemin(ep); g.fill(); g.lineWidth = ep * 2; g.beginPath(); for (const p of L) if (p.ski) p.chemin(); g.stroke();
    for (const p of L) {
      if (p.trait) { g.strokeStyle = K.bat.c; g.lineCap = "butt"; g.lineWidth = p.l; g.beginPath(); g.moveTo(p.a[0], p.a[1]); g.lineTo(p.b[0], p.b[1]); g.stroke(); if (fin) { g.strokeStyle = K.ski.c; g.beginPath(); g.moveTo(mel(p.a[0], p.b[0], 0.14), mel(p.a[1], p.b[1], 0.14)); g.lineTo(mel(p.a[0], p.b[0], 0.34), mel(p.a[1], p.b[1], 0.34)); g.stroke(); if (p.rp) { g.save(); g.translate(p.rp[0], p.rp[1]); g.rotate(p.an1); g.fillStyle = K.noir.c; g.beginPath(); g.ellipse(0, 0, 0.018 * k, 0.05 * k, 0, 0, 6.3); g.fill(); g.restore(); } } g.lineCap = "round"; continue; }
      if (fin && !p.ski) { g.fillStyle = p.c.t; g.beginPath(); p.chemin(Math.max(0.5, ep * 0.34)); g.fill(); } g.beginPath(); p.chemin(0); if (fin) { const d = g.createLinearGradient(p.b[0], p.b[1], p.b[2], p.b[3]); d.addColorStop(0, p.c.l); d.addColorStop(0.3, p.c.c); d.addColorStop(0.58, p.c.c); d.addColorStop(1, p.c.o); g.fillStyle = d; } else g.fillStyle = p.c.c; g.fill(); if (p.det) p.det();
    }
    g.lineCap = "round"; return { k, tete: te, pied: R0, j, M, S, SK };
  }
  // Au loin, quelques traits suffisent : les skis, les jambes, le buste clair, la tête.
  function mini(g, P, j, o, K, k) {
    const tr = (L, w, c) => { g.strokeStyle = c; g.lineWidth = Math.max(0.7, w * k); g.beginPath(); for (const Q of L) Q.forEach((p, i) => { const q = P(p); if (q) i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); }, sk = [0, 1].map(s => { const a = o.pose.f[s][3], e = j.pi[s]; return [[e[0] - Math.sin(a) * 0.9, 0.02, e[2] - Math.cos(a) * 0.9], [e[0] + Math.sin(a) * 1.05, 0.05, e[2] + Math.cos(a) * 1.05]]; }), T = P(j.te); g.lineCap = g.lineJoin = "round";
    tr(sk, 0.09, K.N); tr([0, 1].map(s => [j.hi[s], j.ge[s], j.pi[s]]), 0.2, K.a2.c); tr([[j.B0, j.co]], 0.4, K.N); tr([[j.B0, j.co]], 0.33, K.a.c); tr([[add(j.B0, j.H1, 0.2), add(j.B0, j.H1, 0.42)]], 0.26, K.doss.c); tr([0, 1].map(s => [j.S[s], j.mu[s], j.ma[s]]), 0.12, K.a.c); tr([0, 1].map(s => [j.bh[s], j.po[s]]), 0.03, K.N); if (T) { rond(g, T[0], T[1], 0.15 * T[2], K.N); rond(g, T[0], T[1] - 0.01 * k, 0.125 * T[2], K.b.c); }
  }
  // Le bonnet et les lunettes. fx : le regard vers la droite de l'image (-1 à 1) ; prof : positif quand on voit la nuque ; chaque rival a sa coiffe, prise à sa forme galénique.
  function coiffer(g, x, y, r, fx, prof, rot, q, K, lum) {
    g.save(); g.translate(x, y); g.rotate(rot); const s = fx < 0 ? -1 : 1, f = Math.abs(fx), nuque = prof > 0 ? 1 - f : 0, yAv = mel(-0.12, 0.42, nuque) * r, yAr = 0.46 * r, R1 = r * 1.07, A = K.b, xa = s * R1;
    g.scale(s, 1); void xa;
    // Les lunettes, du côté du visage.
    if (nuque < 0.75) { const x0 = mel(-0.75, 0.2, f) * r, ver = (x, h1, h2, R2) => { g.beginPath(); g.moveTo(x, h1); g.lineTo(R2 * Math.cos(Math.asin(h1 / R2)), h1); g.arc(0, 0, R2, Math.asin(h1 / R2), Math.asin(h2 / R2)); g.lineTo(x, h2); g.closePath(); }; g.fillStyle = K.N; ver(x0 - 0.09 * r, -0.26 * r, 0.36 * r, r * 1.03); g.fill(); g.fillStyle = lin(g, x0, -0.2 * r, r, 0.3 * r, ["#FFD36A", "#FF7A3C", "#B7377E"]); ver(x0, -0.17 * r, 0.27 * r, r * 0.98); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(mel(x0, r, 0.45), -0.04 * r, 0.16 * r, 0.06 * r, -0.4, 0, 6.3); g.fill(); }
    // Le bonnet : une calotte dont le bord descend vers la nuque.
    const cal = () => { g.beginPath(); g.moveTo(R1 * Math.sqrt(1 - (yAv / R1) ** 2), yAv); g.arc(0, 0, R1, Math.asin(yAv / R1), Math.PI - Math.asin(yAr / R1), true); g.quadraticCurveTo(0, mel(yAv, yAr, 0.5) + 0.1 * r, R1 * Math.sqrt(1 - (yAv / R1) ** 2), yAv); g.closePath(); };
    const haut = COIFFES[q.coiffe]; if (haut && haut.avant) haut.avant(g, r, K); cal(); g.strokeStyle = K.N; g.lineWidth = Math.max(0.9, r * 0.13); g.stroke(); g.fillStyle = lin(g, lum * s * R1, -R1, -lum * s * R1, R1 * 0.5, [A.l, A.c, A.c, A.o]); g.fill();
    g.strokeStyle = K.a.c; g.lineWidth = r * 0.26; g.lineCap = "butt"; g.beginPath(); g.moveTo(-R1 * 0.93, yAr - 0.12 * r); g.quadraticCurveTo(0, mel(yAv, yAr, 0.5) - 0.02 * r, R1 * 0.98, yAv - 0.12 * r); g.stroke(); if (haut) haut(g, r, K);
    g.restore();
  }
  const COIFFES = {
    pompon: (g, r, K) => { g.fillStyle = K.doss.c; g.strokeStyle = K.N; g.lineWidth = Math.max(0.8, r * 0.1); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.698, d = r * 0.36; g.arc(-0.12 * r + Math.cos(a) * d * 0.5, -1.26 * r + Math.sin(a) * d * 0.5, d * 0.62, a - 1, a + 1); } g.closePath(); g.stroke(); g.fill(); },
    gelule: (g, r, K) => { g.fillStyle = K.a.c; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.roundRect(-0.5 * r, -1.75 * r, 1 * r, 1.05 * r, 0.5 * r); g.stroke(); g.fill(); },
    ampoule: (g, r, K) => { g.fillStyle = K.a.l; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.moveTo(-0.42 * r, -0.9 * r); g.lineTo(-0.14 * r, -1.35 * r); g.lineTo(-0.2 * r, -1.75 * r); g.lineTo(0.2 * r, -1.75 * r); g.lineTo(0.14 * r, -1.35 * r); g.lineTo(0.42 * r, -0.9 * r); g.closePath(); g.stroke(); g.fill(); },
    tube: (g, r, K) => { g.fillStyle = K.a.c; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.roundRect(-0.34 * r, -1.5 * r, 0.68 * r, 0.62 * r, 0.1 * r); g.stroke(); g.fill(); g.strokeStyle = K.a.o; g.lineWidth = r * 0.07; g.beginPath(); for (const x of [-0.15, 0.02, 0.19]) { g.moveTo(x * r, -1.42 * r); g.lineTo(x * r, -0.98 * r); } g.stroke(); },
    goutte: (g, r, K) => { g.fillStyle = K.b.c; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.moveTo(-0.62 * r, -0.84 * r); g.quadraticCurveTo(-0.3 * r, -1.5 * r, -0.34 * r, -1.95 * r); g.quadraticCurveTo(0.5 * r, -1.6 * r, 0.62 * r, -0.84 * r); g.closePath(); g.stroke(); g.fill(); },
    cachet: (g, r, K) => { g.fillStyle = K.doss.c; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.ellipse(0, -1.12 * r, 0.62 * r, 0.24 * r, 0, 0, 6.3); g.stroke(); g.fill(); g.strokeStyle = K.b.o; g.beginPath(); g.moveTo(-0.6 * r, -1.12 * r); g.lineTo(0.6 * r, -1.12 * r); g.stroke(); },
    lievre: (g, r, K) => { for (const s of [-1, 1]) { g.save(); g.translate(s * 0.36 * r, -0.85 * r); g.rotate(s * 0.22 - 0.16); g.fillStyle = K.a.c; g.strokeStyle = K.N; g.lineWidth = r * 0.1; g.beginPath(); g.ellipse(0, -0.62 * r, 0.24 * r, 0.78 * r, 0, 0, 6.3); g.stroke(); g.fill(); g.fillStyle = K.b.c; g.beginPath(); g.ellipse(0, -0.58 * r, 0.11 * r, 0.52 * r, 0, 0, 6.3); g.fill(); g.restore(); } },
  };
  // L'ombre portée : le squelette couché sur la neige, d'un seul tenant, donc sans recouvrement plus sombre. so : direction et longueur, en mètres par mètre de haut.
  function ombreDe(g, cam, o, so, c) {
    if (o.simple) { const q = cam.P(o.x + so[0] * 0.5, o.y, o.z + so[1] * 0.5); if (!q) return; g.fillStyle = c; g.beginPath(); g.ellipse(q[0], q[1], 0.75 * q[2], Math.max(1.5, 0.75 * q[2] * borne((cam.y - o.y) / Math.max(2.4, q[3]), 0.1, 0.4)), 0, 0, 6.3); g.fill(); return; }
    const j = o.J || squelette(o.pose), sc = Math.sin(o.cap), cc = Math.cos(o.cap), S = p => { const X = p[0], Z = p[2], h = Math.max(0, p[1]), x = o.x + X * cc + Z * sc + h * so[0], z = o.z - X * sc + Z * cc + h * so[1]; return cam.P(x, o.sol ? o.sol(x, z) : o.y, z); }, k0 = cam.P(o.x, o.y, o.z); if (!k0) return; const ec = borne(cam.y - o.y, 0.6, 3) / Math.max(2.4, k0[3]) * 1.25 + 0.2;
    g.fillStyle = c; g.beginPath(); const tr = (A, B2, r) => { const a = S(A), b = S(B2); if (!a || !b) return; const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, w = r * a[2], X = -dy / n * w, Yy = dx / n * w * ec, ex = dx / n * w * 0.5, ey = dy / n * w * 0.5 * ec; const Q = [[a[0] + X - ex, a[1] + Yy - ey], [b[0] + X + ex, b[1] + Yy + ey], [b[0] - X + ex, b[1] - Yy + ey], [a[0] - X - ex, a[1] - Yy - ey]]; let ar = 0; for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) Q.reverse(); Q.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
    for (const s of [0, 1]) { const f = o.pose.f[s], sa = Math.sin(f[3]), ca = Math.cos(f[3]), e = j.pi[s]; tr([e[0] - sa * 0.9, e[1] - 0.1, e[2] - ca * 0.9], [e[0] + sa * 1.1, e[1] - 0.1, e[2] + ca * 1.1], 0.06); tr(e, j.ge[s], 0.07); tr(j.ge[s], j.hi[s], 0.09); tr(j.S[s], j.mu[s], 0.06); tr(j.mu[s], j.ma[s], 0.05); tr(j.bh[s], j.po[s], 0.02); } tr(j.B0, j.co, 0.19); tr(j.co, j.te, 0.09); tr(add(j.te, j.tr, -0.05), add(j.te, j.tr, 0.09), 0.12); g.fill();
  }
  /* --- Les lieux --- */
  // ciel : du haut vers l'horizon ; brume : couleur du lointain et portée (m) ; soleil : [azimut (rad), hauteur (px), rayon, couleur] ; neige : au soleil, courante, à l'ombre, creux ; piste : damée, sa strie ;
  // ombre : direction et longueur des ombres (m par m de haut), leur couleur et leur force ; monts : [couleur éclairée, à l'ombre, roche, hauteur, graine] ; bois : [couleur, graine, hauteur] ;
  // pente : dévers des bas-côtés à gauche et à droite ; semis : [élément, tous les (m), écart à la piste, côté (0 : les deux), chance, étalement] ; teinte : posée sur les éléments.
  const LIEUX = {
    matin: { ciel: ["#2F7FD0", "#7FBDEB", "#FCE9D2"], brume: ["#E3EDF8", 150], soleil: [-1.9, 66, 15, "#FFF3C4"], neige: ["#FFFFFF", "#EEF4FD", "#C9DAF4", "#AFC6EC"], piste: ["#F7FAFF", "#CFDDF3"], ombre: [1.35, 0.6, "#6F92D6", 0.42], monts: [["#FFFFFF", "#A9C4EA", "#7C8DB4", 118, 3], ["#F4F8FF", "#8FB0E0", "#6A7BA6", 72, 8]], bois: [["#7FA7B8", 5, 22], ["#3F7480", 9, 15]], pente: [0.13, 0.05], teinte: ["#FFE7B8", 0.05], nuages: 1,
      semis: [["sapin1", 7, 7, 0, 0.8, 5], ["sapin2", 9, 13, 0, 0.8, 8], ["sapin3", 5, 26, 0, 0.8, 16], ["bouleau", 31, 6.4, 0, 0.6, 2], ["congere", 6, 5.4, 0, 0.8, 2], ["chalet", 83, 17, -1, 1, 3], ["foule1", 52, 5.6, -1, 0.8, 0.4], ["rocher", 37, 7, 0, 0.6, 3]] },
    neige: { ciel: ["#8D93BC", "#B4B9D8", "#DEE0EE"], brume: ["#D5D9EA", 62], neige: ["#F8F9FF", "#E9ECF8", "#C8CEE8", "#B0B8DC"], piste: ["#F3F5FD", "#CBD2EA"], ombre: [0.2, 0.2, "#7F88BE", 0.24], monts: [["#D9DDEE", "#B5BBDA", "#A2A9CE", 78, 13]], bois: [["#A9B1D0", 15, 34], ["#7C89B2", 19, 24]], pente: [0.16, 0.12], teinte: ["#B9C0E2", 0.2], flocons: 1,
      semis: [["sapinN1", 5, 6.4, 0, 0.9, 3], ["sapinN2", 6, 10, 0, 0.9, 5], ["sapinN3", 4.4, 19, 0, 0.9, 12], ["congere", 5, 5.2, 0, 0.9, 2], ["bouleau", 27, 5.8, 0, 0.7, 2], ["foule2", 61, 5.5, -1, 0.8, 0.4]] },
    soir: { ciel: ["#4B2F86", "#D9638A", "#FFC27A"], brume: ["#F2A184", 120], soleil: [-1.15, 26, 24, "#FFF0B4"], neige: ["#FFE9D6", "#F3C9CE", "#C08FC4", "#9C72B6"], piste: ["#FFDCCB", "#D9A2C6"], ombre: [1.5, -0.7, "#6A3F9E", 0.46], monts: [["#FFB38C", "#8E5AA6", "#6B4590", 104, 23], ["#E98C8C", "#6C4696", "#54377F", 62, 28]], bois: [["#8A4F92", 25, 24], ["#4B2E72", 29, 17]], pente: [0.12, -0.02], teinte: ["#6A2F78", 0.34], nuages: 2,
      semis: [["sapin1", 9, 7.4, 0, 0.8, 5], ["sapin2", 11, 14, 0, 0.8, 9], ["sapin3", 7, 28, 0, 0.8, 16], ["rocher", 26, 6.6, 0, 0.7, 3], ["congere", 6, 5.4, 0, 0.8, 2], ["chalet", 97, 19, -1, 1, 3], ["foule1", 58, 5.6, -1, 0.8, 0.4], ["torche", 21, 4.6, -1, 0.8, 0]] },
    crete: { ciel: ["#0F3F9A", "#3F8FE0", "#CFEAFA"], brume: ["#CFE4F8", 260], soleil: [-2.1, 120, 13, "#FFFDE8"], neige: ["#FFFFFF", "#F2F8FF", "#B9D3F6", "#8FB4EC"], piste: ["#FAFDFF", "#C4DAF6"], ombre: [0.5, 0.35, "#4F82DA", 0.46], monts: [["#FFFFFF", "#8FB2EA", "#5A6FA6", 172, 33], ["#FFFFFF", "#6E9AE2", "#4C6199", 118, 38]], bois: [], mer: 1, pente: [-0.34, -0.3], teinte: ["#EAF4FF", 0.03], poudre: 1,
      semis: [["cairn", 34, 5.4, 0, 0.8, 0.6], ["rocher", 11, 5.6, 0, 0.7, 2.6], ["rocher2", 17, 8, 0, 0.7, 4], ["congere", 5, 5.2, 0, 0.9, 2], ["manche", 71, 5.2, -1, 1, 0], ["foule2", 66, 5.4, -1, 0.7, 0.3], ["prieres", 43, 4.9, -1, 1, 0]] },
    stade: { ciel: ["#2C6FC4", "#86BCE8", "#FFEFD6"], brume: ["#E6EAF4", 170], soleil: [-1.7, 84, 14, "#FFF1BE"], neige: ["#FFFFFF", "#F0F3FB", "#CBD6EF", "#B2C1E6"], piste: ["#FBFCFF", "#D0DAF0"], ombre: [0.7, 0.45, "#7186C8", 0.4], monts: [["#FFFFFF", "#B0C4E8", "#8794BC", 92, 43]], bois: [["#86A6B4", 45, 20], ["#4C7A80", 49, 13]], pente: [0.05, 0.04], teinte: ["#FFE2B0", 0.05], nuages: 1, stade: 1,
      semis: [["tribune", 9.4, 8.4, -1, 1, 0], ["tribune", 9.4, 8.4, 1, 1, 0], ["bar", 4.1, 4.75, 0, 1, 0], ["drapeaux", 13, 5.4, 0, 1, 0.2], ["sapin2", 13, 24, 0, 0.8, 8]] },
    nuit: { ciel: ["#070430", "#1B1366", "#4A3FA6"], brume: ["#2A2378", 95], neige: ["#DCE8FF", "#A9BBEE", "#5E68BE", "#454CA2"], piste: ["#C9D8FC", "#8496DC"], ombre: [0.3, 0.3, "#1B1360", 0.5], monts: [["#6F7CD0", "#3A3A92", "#2B2874", 104, 53]], bois: [["#2A2572", 55, 24], ["#17124E", 59, 17]], pente: [0.12, 0.05], teinte: ["#141052", 0.46], nuit: 1, etoiles: 1,
      semis: [["projecteur", 15, 5.6, -1, 1, 0], ["sapin1", 8, 8, 0, 0.8, 4], ["sapin2", 9, 14, 0, 0.8, 8], ["sapin3", 7, 27, 0, 0.8, 14], ["bar", 12.3, 4.75, -1, 0.8, 0], ["foule1", 23, 5.7, -1, 0.9, 0.3], ["torche", 17, 4.6, 1, 0.9, 0], ["congere", 6, 5.4, 0, 0.8, 2]] },
    brume: { ciel: ["#B9C6D4", "#D2DBE4", "#E9EDF1"], brume: ["#DFE5EB", 30], soleil: [-1.5, 70, 22, "#FFFFFF"], neige: ["#FAFBFD", "#EEF1F5", "#D2DAE4", "#C0CBD8"], piste: ["#F6F8FA", "#D0D9E3"], ombre: [0.2, 0.2, "#8FA0B4", 0.2], monts: [], bois: [["#CBD4DE", 65, 38], ["#B5C2CF", 69, 26]], pente: [0.1, 0.06], teinte: ["#C4D0DC", 0.22], nappes: 1,
      semis: [["sapin1", 8, 6.6, 0, 0.8, 3], ["sapin2", 8, 11, 0, 0.8, 6], ["bouleau", 15, 6, 0, 0.7, 3], ["sapin3", 7, 20, 0, 0.8, 10], ["congere", 6, 5.3, 0, 0.8, 2], ["torche", 19, 4.6, 0, 0.8, 0], ["foule2", 57, 5.5, -1, 0.7, 0.3]] },
    glace: { ciel: ["#0A4A86", "#3FA7CE", "#D3F5F6"], brume: ["#C3ECF3", 130], soleil: [-1.8, 96, 12, "#F4FFFF"], neige: ["#FFFFFF", "#E2F7FB", "#9ED8EA", "#66B8D8"], piste: ["#EDFBFD", "#A9DDEC"], ombre: [0.6, 0.4, "#2F8FC0", 0.42], monts: [["#F4FFFF", "#6FC0DE", "#3E86AE", 124, 63], ["#DDF8FB", "#52A9CE", "#357CA6", 70, 68]], bois: [], pente: [0.2, 0.08], teinte: ["#C8F2FA", 0.06], brille: 1,
      semis: [["serac1", 9, 6.6, 0, 0.9, 2.6], ["serac2", 11, 10, 0, 0.9, 5], ["serac3", 13, 19, 0, 0.8, 9], ["glacon", 7, 5.4, 0, 0.8, 1.6], ["rocher2", 33, 8, 0, 0.6, 3], ["foule2", 63, 5.5, -1, 0.7, 0.3], ["drapeaux", 47, 5.2, -1, 1, 0]] },
  };
  /* --- Les éléments du décor : peints une fois, en mètres, l'origine au pied --- */
  const fab = (l, h, f, m) => { const q = m || Math.min(64, 460 / Math.max(l, h)), c = toile(l * q, h * q), g = c.getContext("2d"); g.scale(q, q); g.translate(l / 2, h); g.lineJoin = g.lineCap = "round"; f(g); return { c, l, h }; };
  const HABITS = [O, "#D86FB8", "#8E78E0", Y, "#5AA7DC", G, R, C], PEAUX = ["#F2C9A5", "#D9A074", "#8A5A3C", "#FFDDBF", "#5E3B28"];
  // Un sapin : sept étages de branches qui tombent, la neige posée dessus, l'ombre dessous.
  const conifere = (h, g0, vert, neige) => fab(h * 0.62, h * 1.02, g => {
    rec(g, -h * 0.022, -h * 0.12, h * 0.044, h * 0.12, "#5B3B3A"); const n = 7;
    for (let j = 0; j < n; j++) { const u = j / n, y = -h * (0.07 + 0.8 * u), w = h * 0.3 * Math.pow(1 - u, 0.82) + h * 0.028, t = y - h * (0.24 - 0.06 * u), m = 5 + (j + g0) % 2;
      const bord = (k, dy) => { g.beginPath(); g.moveTo(-w * k * 0.2, t + dy); g.quadraticCurveTo(-w * k * 0.42, y - h * 0.09 + dy, -w * k, y + h * 0.012 + dy); for (let i = 0; i < m; i++) { const a = -w * k + 2 * w * k * i / m, b = -w * k + 2 * w * k * (i + 1) / m, q = h * (0.018 + 0.022 * sort(g0 * 7 + i * 3 + j)); g.quadraticCurveTo((a + b) / 2, y + q * 1.6 + dy, b, y - (i === m - 1 ? -h * 0.012 : h * 0.014) + dy); } g.quadraticCurveTo(w * k * 0.42, y - h * 0.09 + dy, w * k * 0.2, t + dy); g.closePath(); };
      g.fillStyle = ton(vert, -0.42); bord(1.02, h * 0.012); g.fill(); g.fillStyle = lin(g, -w, 0, w, 0, [ton(vert, 0.2), vert, ton(vert, -0.36)]); bord(1, 0); g.fill();
      // La neige sur les branches : plus épaisse à gauche, bleue dessous.
      const s = neige, a = (k, yy) => [w * k, y + yy * h]; g.fillStyle = ton("#B7CBEF", 0.05); g.beginPath(); let p = a(-0.94, 0.004); g.moveTo(p[0], p[1]); for (const [k, yy] of [[-0.62, 0.012], [-0.3, -0.006], [0.02, 0.014 * s], [0.3, -0.012], [0.56, -0.004], [0.8, -0.004]]) { p = a(k * (0.8 + 0.2 * s), yy); g.lineTo(p[0], p[1]); } g.quadraticCurveTo(w * 0.36, y - h * 0.09, w * 0.12, t + h * 0.03); g.lineTo(-w * 0.12, t + h * 0.02); g.quadraticCurveTo(-w * 0.44, y - h * 0.1, -w * 0.94, y + h * 0.004); g.fill();
      g.fillStyle = "#FFFFFF"; g.beginPath(); p = a(-0.94, 0.002); g.moveTo(p[0], p[1]); for (const [k, yy] of [[-0.6, -0.012], [-0.34, -0.026], [-0.06, -0.012], [0.16, -0.04], [0.4, -0.036]]) { p = a(k * (0.8 + 0.2 * s), yy); g.lineTo(p[0], p[1]); } g.quadraticCurveTo(w * 0.2, y - h * 0.09, w * 0.02, t + h * 0.03); g.lineTo(-w * 0.12, t + h * 0.02); g.quadraticCurveTo(-w * 0.44, y - h * 0.1, -w * 0.94, y + h * 0.002); g.fill(); }
    g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-h * 0.02, -h * 0.93); g.lineTo(0, -h * 1.01); g.lineTo(h * 0.022, -h * 0.93); g.closePath(); g.fill();
  });
  const bonhomme = (g, x, h, i, bras) => { const c = HABITS[i % 8], pe = PEAUX[i % 5], j = ["#3A2A70", "#4A5A78", "#5B4038"][i % 3], o = HABITS[(i * 3 + 2) % 8]; rec(g, x - 0.16, -h * 0.46, 0.14, h * 0.46, j); rec(g, x + 0.02, -h * 0.46, 0.14, h * 0.46, ton(j, -0.2)); g.strokeStyle = ton(c, -0.14); g.lineWidth = 0.12; g.beginPath(); if (bras === 1) { g.moveTo(x - 0.2, -h * 0.76); g.lineTo(x - 0.36, -h * 1.05); g.moveTo(x + 0.2, -h * 0.76); g.lineTo(x + 0.34, -h * 1.08); } else if (bras === 2) { g.moveTo(x - 0.2, -h * 0.76); g.lineTo(x - 0.5, -h * 0.86); g.moveTo(x + 0.2, -h * 0.76); g.lineTo(x + 0.3, -h * 0.5); } else { g.moveTo(x - 0.2, -h * 0.76); g.lineTo(x - 0.28, -h * 0.5); g.moveTo(x + 0.2, -h * 0.76); g.lineTo(x + 0.28, -h * 0.5); } g.stroke();
    g.fillStyle = lin(g, x - 0.24, 0, x + 0.24, 0, [ton(c, 0.24), c, ton(c, -0.28)]); g.beginPath(); g.roundRect(x - 0.24, -h * 0.85, 0.48, h * 0.45, 0.13); g.fill(); rec(g, x - 0.17, -h * 0.86, 0.34, 0.09, o); rond(g, x, -h * 0.94, 0.13, pe); g.fillStyle = o; g.beginPath(); g.arc(x, -h * 0.965, 0.145, 3.0, 6.42); g.closePath(); g.fill(); rond(g, x, -h * 0.965 - 0.16, 0.055, C); };
  const foule = (nb, g0, bande) => fab(4.8, 3, g => { for (let r = 0; r < 2; r++) for (let i = 0; i < nb; i++) { g.save(); g.translate(0, r ? 0 : -0.24); bonhomme(g, -2 + 4 * (i + 0.5 * (r ? 0 : 1)) / nb + 0.2 * sort(g0 + i + r * 9), 1.5 + 0.26 * sort(g0 + i * 3 + r), Math.floor(sort(g0 * 3 + i + r * 7) * 40), Math.floor(sort(g0 + i * 5 + r * 3) * 3)); g.restore(); } if (bande) { g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 0.05; g.beginPath(); g.roundRect(-1.7, -1.14, 3.4, 0.6, 0.08); g.fill(); g.stroke(); texte(g, bande, 0, -0.83, 3 / bande.length + 0.09, N); } }, 46);
  const rocher = (l, h, c, g0) => fab(l, h, g => { const a = 0.4 + 0.1 * sort(g0), L = [-l * 0.48, 0, -l * a, -h * 0.44, -l * 0.2, -h * 0.82, l * 0.02, -h * 0.97, l * 0.24, -h * 0.72, l * a, -h * 0.36, l * 0.48, 0]; poly(g, L, c); poly(g, [-l * a, -h * 0.44, -l * 0.2, -h * 0.82, l * 0.02, -h * 0.97, -l * 0.06, -h * 0.5, -l * 0.2, 0, -l * 0.48, 0], ton(c, 0.24)); poly(g, [l * 0.02, -h * 0.97, l * 0.24, -h * 0.72, l * a, -h * 0.36, l * 0.48, 0, l * 0.16, 0, l * 0.1, -h * 0.45], ton(c, -0.28)); g.fillStyle = "#B9CDF0"; g.beginPath(); g.moveTo(-l * a, -h * 0.4); g.lineTo(-l * 0.2, -h * 0.82); g.lineTo(l * 0.02, -h * 0.99); g.lineTo(l * 0.26, -h * 0.7); g.quadraticCurveTo(l * 0.12, -h * 0.72, l * 0.04, -h * 0.6); g.quadraticCurveTo(-l * 0.1, -h * 0.68, -l * 0.18, -h * 0.5); g.closePath(); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-l * a, -h * 0.42); g.lineTo(-l * 0.2, -h * 0.82); g.lineTo(l * 0.02, -h * 0.99); g.lineTo(l * 0.2, -h * 0.76); g.quadraticCurveTo(l * 0.04, -h * 0.76, -l * 0.02, -h * 0.68); g.quadraticCurveTo(-l * 0.14, -h * 0.74, -l * 0.2, -h * 0.58); g.closePath(); g.fill(); });
  const serac = (l, h, g0) => fab(l, h * 1.06, g => { const n = 4; for (let i = 0; i < n; i++) { const x = -l * 0.44 + l * 0.88 * i / n, w = l * 0.88 / n * 1.12, t = -h * (0.5 + 0.48 * sort(g0 + i * 3)), p = l * 0.05 * (sort(g0 + i) - 0.5); g.fillStyle = lin(g, 0, t, 0, 0, ["#F2FEFF", "#8FDCEC", "#3FA3CC"]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + p, t + h * 0.06); g.lineTo(x + w * 0.4 + p, t); g.lineTo(x + w + p, t + h * 0.1); g.lineTo(x + w, 0); g.fill(); poly(g, [x + w * 0.62, 0, x + w * 0.6 + p, t + h * 0.045, x + w + p, t + h * 0.1, x + w, 0], "rgba(20,96,150,.36)"); poly(g, [x + p, t + h * 0.06, x + w * 0.4 + p, t, x + w + p, t + h * 0.1, x + w * 0.6 + p, t + h * 0.12], "#FFFFFF"); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 0.04; g.beginPath(); g.moveTo(x + w * 0.2 + p, t + h * 0.14); g.lineTo(x + w * 0.26, -h * 0.1); g.stroke(); } g.fillStyle = "#EAFAFD"; g.beginPath(); g.moveTo(-l * 0.5, 0); g.quadraticCurveTo(-l * 0.2, -h * 0.16, 0, -h * 0.06); g.quadraticCurveTo(l * 0.24, -h * 0.17, l * 0.5, 0); g.fill(); });
  const SLOGANS = ["ALLEZ LES BLOUSES", "LOT CONFORME !", "ON LIBÈRE !"], BARS = [["PHARMACOTECHNIE", "#5B3FB0"], ["LOT LIBÉRÉ", "#E4642C"], ["À BLOC", "#2F8A6A"], ["ZONE D'ÉLAN", "#2F78C4"]];
  const tribune = g0 => fab(9.5, 7.6, g => { rec(g, -4.7, -7.4, 9.4, 7.4, "#2A1D5E"); for (let r = 6; r >= 0; r--) { const y = -1.4 - r * 0.84; rec(g, -4.7, y, 9.4, 0.84, ton("#43328C", -0.05 * r)); rec(g, -4.7, y, 9.4, 0.08, "#6C58C0"); for (let i = 0; i < 17; i++) { const x = -4.5 + i * 0.55 + (r % 2) * 0.22, q = sort(g0 + i * 3 + r * 17); if (q < 0.08) continue; const c = HABITS[Math.floor(q * 7.99)]; if (sort(g0 * 5 + i + r * 3) < 0.26) { g.strokeStyle = ton(c, -0.1); g.lineWidth = 0.1; g.beginPath(); g.moveTo(x - 0.17, y - 0.2); g.lineTo(x - 0.28, y - 0.7); g.moveTo(x + 0.17, y - 0.2); g.lineTo(x + 0.28, y - 0.72); g.stroke(); } g.fillStyle = ton(c, -0.05 * r); g.beginPath(); g.roundRect(x - 0.2, y - 0.4, 0.4, 0.52, 0.13); g.fill(); rond(g, x, y - 0.5, 0.13, ton(PEAUX[Math.floor(q * 97) % 5], -0.05 * r)); g.fillStyle = HABITS[(i * 3 + r) % 8]; g.beginPath(); g.arc(x, y - 0.53, 0.14, 3, 6.4); g.fill(); } } const [t, c] = BARS[g0 % 4]; rec(g, -4.7, -1.4, 9.4, 1.4, c); rec(g, -4.7, -1.4, 9.4, 0.14, ton(c, 0.4)); texte(g, t, 0, -0.62, 0.72, C); }, 48);
  const ELEMENTS = {
    sapin1: () => conifere(6.2, 1, "#2F7560", 0.8), sapin2: () => conifere(8.4, 4, "#2A6A5C", 0.9), sapin3: () => conifere(9.6, 6, "#2C6468", 0.8), sapinN1: () => conifere(6, 2, "#4E6E86", 1.25), sapinN2: () => conifere(8, 5, "#4A6880", 1.3), sapinN3: () => conifere(9.4, 7, "#5A7694", 1.2),
    bouleau: () => fab(5, 6.6, g => { const br = (x, y, a, l, w, n) => { const X = x + Math.sin(a) * l, Y1 = y - Math.cos(a) * l; g.strokeStyle = n > 2 ? "#E9E3EA" : "#8C7F96"; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y1); g.stroke(); if (n > 2) { g.strokeStyle = "#4A3F5C"; g.lineWidth = 0.05; g.beginPath(); for (let i = 1; i < 6; i++) { const u = i / 6; g.moveTo(mel(x, X, u) - w * 0.4, mel(y, Y1, u)); g.lineTo(mel(x, X, u) + w * 0.1, mel(y, Y1, u) + 0.02); } g.stroke(); } if (n) { br(X, Y1, a - 0.4 - 0.1 * sort(n + x), l * 0.68, w * 0.56, n - 1); br(X, Y1, a + 0.36 + 0.1 * sort(n + y), l * 0.72, w * 0.56, n - 1); } }; br(0, 0, 0.03, 1.9, 0.24, 4); }),
    congere: () => fab(4.6, 0.95, g => { g.fillStyle = "#B4C9EF"; g.beginPath(); g.moveTo(-2.3, 0); g.bezierCurveTo(-1.5, -1, -0.5, -1.05, 0.1, -0.62); g.bezierCurveTo(0.9, -1, 1.7, -0.6, 2.3, 0); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-2.3, 0); g.bezierCurveTo(-1.5, -1, -0.5, -1.05, 0.1, -0.62); g.bezierCurveTo(-0.3, -0.7, -0.7, -0.5, -1, -0.2); g.quadraticCurveTo(-1.6, -0.05, -2.3, 0); g.fill(); g.beginPath(); g.moveTo(0.1, -0.62); g.bezierCurveTo(0.9, -1, 1.7, -0.6, 2.3, 0); g.bezierCurveTo(1.6, -0.4, 1, -0.5, 0.5, -0.3); g.fill(); }),
    rocher: () => rocher(3, 1.7, "#7C7A9C", 3), rocher2: () => rocher(4.4, 3, "#6E7096", 9),
    serac1: () => serac(4.4, 4.6, 3), serac2: () => serac(6, 7.4, 11), serac3: () => serac(8, 10, 23), glacon: () => serac(2.2, 1.3, 31),
    cairn: () => fab(1.5, 1.7, g => { [[0, 0.62, 0.24], [0.05, 0.5, 0.2], [-0.04, 0.4, 0.18], [0.03, 0.28, 0.15], [0, 0.17, 0.12]].reduce((y, [x, r, h], i) => { g.fillStyle = lin(g, -r, 0, r, 0, ["#A9A6C4", "#77749A", "#4C4A74"]); g.beginPath(); g.ellipse(x, y - h, r, h, (i % 2 ? 1 : -1) * 0.08, 0, 6.3); g.fill(); return y - h * 1.62; }, 0); g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(0, -1.54, 0.17, 0.09, 0, 0, 6.3); g.fill(); }, 70),
    chalet: () => fab(8.6, 6.4, g => { poly(g, [-3.2, 0, -3.2, -2.6, 0, -4.9, 3.2, -2.6, 3.2, 0], lin(g, -3.2, 0, 3.2, 0, ["#C98A58", "#A3683E", "#7C4B32"])); g.strokeStyle = "rgba(70,30,30,.3)"; g.lineWidth = 0.05; g.beginPath(); for (let y = 0.4; y < 2.6; y += 0.4) { g.moveTo(-3.2, -y); g.lineTo(3.2, -y); } g.stroke(); rec(g, -3.2, -0.55, 6.4, 0.55, "#8E8AA4"); for (const x of [-2.2, 1.2]) { rec(g, x - 0.1, -2.1, 1.2, 1.2, C); rec(g, x, -2, 1, 1, "#FFD98A"); rec(g, x + 0.46, -2, 0.08, 1, C); rec(g, x - 0.45, -2.1, 0.32, 1.2, R); rec(g, x + 1.13, -2.1, 0.32, 1.2, ton(R, -0.15)); } rec(g, -0.5, -1.8, 1, 1.8, "#5B2F2A"); poly(g, [-4.2, -2.1, 0, -5.4, 4.2, -2.1, 4.1, -1.8, 0, -4.9, -4.1, -1.8], "#6A3F3A"); g.fillStyle = "#B9CDF0"; g.beginPath(); g.moveTo(-4.3, -2.1); g.lineTo(0, -5.5); g.lineTo(4.3, -2.1); g.quadraticCurveTo(4, -2.5, 3.6, -2.9); g.lineTo(0, -5.9); g.lineTo(-3.8, -2.9); g.closePath(); g.fill(); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(-4.3, -2.15); g.quadraticCurveTo(-4.4, -2.8, -3.8, -3); g.lineTo(-0.3, -5.95); g.quadraticCurveTo(0, -6.2, 0.3, -5.95); g.lineTo(3.8, -3); g.quadraticCurveTo(4.4, -2.8, 4.3, -2.15); g.lineTo(0, -5.45); g.closePath(); g.fill(); g.fillStyle = G; g.fillRect(-0.12, -4.4, 0.24, 0.8); g.fillRect(-0.4, -4.12, 0.8, 0.24); }),
    projecteur: () => fab(2.6, 8.4, g => { rec(g, -0.09, -7.8, 0.18, 7.8, lin(g, -0.09, 0, 0.09, 0, ["#8E88D0", "#3A3480"])); rec(g, -0.24, -0.5, 0.48, 0.5, "#241C5E"); g.fillStyle = "#1A1450"; g.beginPath(); g.roundRect(-1.1, -8.2, 2.2, 0.8, 0.12); g.fill(); for (const x of [-0.72, 0, 0.72]) rond(g, x, -7.8, 0.28, "#FFFBE6"); }),
    torche: () => fab(0.7, 1.9, g => { rec(g, -0.05, -1.3, 0.1, 1.3, "#4A3446"); g.fillStyle = "#FF8A2E"; g.beginPath(); g.moveTo(-0.16, -1.3); g.quadraticCurveTo(-0.2, -1.56, 0, -1.86); g.quadraticCurveTo(0.2, -1.56, 0.16, -1.3); g.fill(); g.fillStyle = "#FFF0B0"; g.beginPath(); g.ellipse(0, -1.42, 0.08, 0.15, 0, 0, 6.3); g.fill(); }, 90),
    manche: () => fab(3.4, 4.6, g => { rec(g, -0.05, -4.3, 0.1, 4.3, "#E9E4F6"); for (let i = 0; i < 5; i++) { const a = i * 0.32, b = (i + 1) * 0.32, e = 0.3 - i * 0.045; poly(g, [a, -4.2 - e + i * 0.06, b, -4.14 - e + i * 0.06, b, -4.14 + e + i * 0.04, a, -4.2 + e + i * 0.06], i % 2 ? C : O); } }),
    prieres: () => fab(5.2, 2.8, g => { rec(g, -2.5, -2.5, 0.08, 2.5, "#6B5148"); rec(g, 2.42, -2.6, 0.08, 2.6, "#6B5148"); g.strokeStyle = "#3A2A70"; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-2.46, -2.45); g.quadraticCurveTo(0, -1.5, 2.46, -2.55); g.stroke(); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, x = -2.46 + 4.92 * u, y = -2.45 * (1 - u) * (1 - u) - 3 * u * (1 - u) - 2.55 * u * u; g.fillStyle = [B, C, R, G, Y][i % 5]; g.beginPath(); g.roundRect(x - 0.18, y, 0.36, 0.42, 0.03); g.fill(); } }),
    drapeaux: () => fab(2.8, 4.6, g => { [[-0.9, V], [0, Y], [0.9, O]].forEach(([x, c], i) => { rec(g, x - 0.035, -4.3, 0.07, 4.3, "#EDEBF8"); g.fillStyle = lin(g, x, 0, x + 0.8, 0, [ton(c, 0.2), c, ton(c, -0.2)]); g.beginPath(); g.moveTo(x, -4.3); g.quadraticCurveTo(x + 0.3, -4.5, x + 0.55, -4.25 + 0.05 * i); g.quadraticCurveTo(x + 0.7, -4.1, x + 0.82, -4.2); g.lineTo(x + 0.8, -2.5); g.quadraticCurveTo(x + 0.5, -2.35, x + 0.3, -2.6); g.lineTo(x, -2.5); g.fill(); }); }),
    foule1: () => foule(5, 3, SLOGANS[0]), foule2: () => foule(4, 11, SLOGANS[1]), foule3: () => foule(5, 6), tribune: () => tribune(1), tribune2: () => tribune(6),
  };
  BARS.forEach(([t, c], i) => { ELEMENTS["bar" + i] = () => fab(4.1, 1.1, g => { rec(g, -2.05, -1, 4.1, 0.86, c); rec(g, -2.05, -1, 4.1, 0.1, ton(c, 0.42)); rec(g, -2.05, -0.26, 4.1, 0.12, ton(c, -0.3)); texte(g, t, 0, -0.6, Math.min(0.5, 5 / t.length), C); }, 60); });
  // Chaque élément est gardé en quatre degrés de brume et à la teinte du lieu : au loin, il pâlit sans devenir transparent.
  const PIECES = {}, piece = (n, nom, v) => { const k = n + nom + v; if (PIECES[k]) return PIECES[k]; const b = PIECES[n] || (PIECES[n] = ELEMENTS[n]()), L0 = LIEUX[nom], c = toile(b.c.width, b.c.height), g = c.getContext("2d"); g.drawImage(b.c, 0, 0); g.globalCompositeOperation = "source-atop"; if (L0.teinte && n !== "torche" && n !== "projecteur") { g.globalAlpha = L0.teinte[1]; rec(g, 0, 0, c.width, c.height, L0.teinte[0]); } if (/^trib/.test(n)) { g.globalAlpha = 0.34; rec(g, 0, 0, c.width, c.height * 0.83, "#3B2B86"); } if (v) { g.globalAlpha = [0, 0.28, 0.54, 0.76][v]; rec(g, 0, 0, c.width, c.height, L0.brume[0]); } return PIECES[k] = { c, l: b.l, h: b.h }; };

  /* --- Le lointain : un panorama par lieu, à facettes nettes, qui tourne avec la caméra --- */
  const PL = 1320, PHH = 250, PB = 40, KP = 1.5, PANOS = {};
  function panorama(nom) {
    if (PANOS[nom]) return PANOS[nom]; const L0 = LIEUX[nom], c = toile(PL * KP, (PHH + PB) * KP), g = c.getContext("2d"); g.scale(KP, KP); g.lineJoin = "round"; const base = PHH, br = L0.brume[0]; g.fillStyle = lin(g, 0, base - 230, 0, base, L0.ciel); g.fillRect(0, 0, PL, base + 2); if (L0.soleil) { const so = L0.soleil, x = ((so[0] * 420) % PL + PL) % PL, y = base - so[1]; lueur(g, x, y, so[2] * 7, so[3], 0.55); lueur(g, x, y, so[2] * 3, so[3], 0.6); rond(g, x, y, so[2], "#FFFFF4"); }
    const tour1 = f => { for (const d of [-PL, 0, PL]) { g.save(); g.translate(d, 0); f(); g.restore(); } };   // sans couture d'un bord à l'autre
    if (L0.etoiles) { for (let i = 0; i < 190; i++) rond(g, sort(i * 3) * PL, sort(i * 7) * 190, 0.4 + 0.9 * sort(i), "rgba(255,250,236," + (0.35 + 0.6 * sort(i * 5)) + ")"); for (let k = 0; k < 3; k++) for (let X = 0; X < PL; X += 5) { const y = 120 - k * 22 + 24 * Math.sin(X * 6.283 / PL * (2 + k) + k), f = Math.max(0, Math.sin(X * 6.283 / PL * (3 + k) + k * 2)) * (0.7 + 0.3 * Math.sin(X * 0.21)); if (f < 0.04) continue; const h = 58 + 22 * Math.sin(X * 0.07); g.fillStyle = lin(g, 0, y - h, 0, y + 8, ["rgba(140,90,240,0)", "rgba(96,220,200," + 0.22 * f + ")", "rgba(120,255,190," + 0.42 * f + ")", "rgba(120,255,190,0)"]); g.fillRect(X, y - h, 5.4, h + 8); } }
    // Des nuages à bords francs, plus clairs dessus.
    if (L0.nuages) for (let i = 0; i < 9; i++) { const x = PL * (i + 0.5 * sort(i)) / 9, y = 26 + 96 * sort(i * 3), e = 0.7 + 0.7 * sort(i * 5), so = L0.nuages === 2; tour1(() => { const N0 = [[-46, 4, 15], [-26, -4, 20], [0, -12, 25], [26, -4, 20], [48, 5, 13]]; g.save(); g.translate(x, y); g.scale(e, e * 0.62); for (const [dy, co] of [[6, so ? "#C75A86" : "#C6DCF2"], [0, so ? "#FFB18A" : "#FFFFFF"]]) { g.fillStyle = co; g.beginPath(); for (const [a, b, r] of N0) { g.moveTo(a + r, b + dy); g.arc(a, b + dy, r, 0, 6.3); } g.roundRect(-60, 2 + dy, 120, 15, 8); g.fill(); } g.restore(); }); }
    // Les sommets : une face au soleil, l'autre à l'ombre, des arêtes brisées, la roche qui perce.
    L0.monts.forEach(([cl, om, ro, haut, g0], ran) => { const nb = 8 + ran * 3, M0 = []; for (let i = 0; i < nb; i++) M0.push({ x: PL * (i + 0.6 * (sort(g0 + i) - 0.5)) / nb, h: haut * (0.52 + 0.48 * sort(g0 + i * 5)), l: PL / nb * (0.95 + 0.4 * sort(g0 + i * 7)), i }); M0.sort((a, b) => b.h - a.h);
      const F = c1 => mixer(c1, br, ran ? 0.1 : 0.34); for (const m of M0) tour1(() => { const Q = (s, n) => { const L = []; for (let j = 0; j <= n; j++) { const u = j / n; L.push([m.x + s * m.l * 0.5 * (u + (j && j < n ? 0.13 * (sort(g0 + m.i * 11 + j * 3 + s) - 0.5) : 0)), base - m.h * Math.pow(1 - u, 1.12)]); } return L; }, G1 = Q(-1, 6), D1 = Q(1, 6), ar = []; for (let j = 0; j <= 6; j++) { const u = j / 6; ar.push([m.x + m.l * (0.07 * (j % 2 ? 1 : -0.7) * (j ? 1 : 0) + 0.06 * u), base - m.h * (1 - u)]); }
        poly(g, G1.concat(D1.slice().reverse()).flat(), lin(g, 0, base - m.h, 0, base, [F(cl), F(cl), mixer(F(cl), br, 0.72)])); poly(g, ar.concat(D1.slice().reverse()).flat(), lin(g, 0, base - m.h, 0, base, [F(om), F(om), mixer(F(om), br, 0.72)]));
        for (let j = 0; j < 7; j++) { const u = 0.24 + 0.6 * sort(g0 + m.i + j * 13), s = sort(g0 + j * 7 + m.i) < 0.5 ? -1 : 1, X = m.x + s * m.l * 0.5 * u * (0.2 + 0.66 * sort(j + m.i * 3)), Y0 = base - m.h * (1 - u) * 0.96, w = m.l * (0.03 + 0.05 * sort(j * 5 + m.i)), h = m.h * (0.06 + 0.1 * sort(j * 3 + m.i)); g.globalAlpha = 0.75 * (1 - u * 0.7); poly(g, [X - w * 0.3 * s, Y0 - h, X + w * s, Y0 + h * 0.2, X + w * 0.5 * s, Y0 + h * 0.5, X - w * 0.5 * s, Y0 + h * 0.2], F(s < 0 ? mixer(ro, cl, 0.25) : ro)); g.globalAlpha = 1; } }); });
    if (L0.mer) { for (let r = 0; r < 4; r++) for (let i = 0; i < 15; i++) { const x = PL * (i + 0.5 * (r % 2) + 0.3 * sort(i + r * 7)) / 15, y = base - 30 + r * 12, w = 54 + 26 * sort(i * 3 + r); tour1(() => { for (const [a, b, q] of [[-0.62, 5, 0.5], [0, 0, 0.8], [0.6, 5, 0.52], [-0.28, -5, 0.5], [0.3, -4, 0.45]]) { g.fillStyle = "#A9C6EE"; g.beginPath(); g.ellipse(x + a * w, y + b + 5, w * q * 0.6, 14 * q + 4, 0, 0, 6.3); g.fill(); } for (const [a, b, q] of [[-0.62, 5, 0.5], [0, 0, 0.8], [0.6, 5, 0.52], [-0.28, -5, 0.5], [0.3, -4, 0.45]]) { g.fillStyle = mixer("#FFFFFF", "#D5E5F9", 0.6 - r * 0.2); g.beginPath(); g.ellipse(x + a * w, y + b, w * q * 0.6, 14 * q + 4, 0, 0, 6.3); g.fill(); } }); } }
    // Les bois, en dents serrées.
    L0.bois.forEach(([c1, g0, h], r) => { const y = X => base - h * (0.75 + 0.35 * Math.sin(X * 6.283 / PL * 5 + g0) + 0.25 * Math.sin(X * 6.283 / PL * 11 + g0 * 2)); g.fillStyle = lin(g, 0, base - h * 1.7, 0, base + 6, [c1, mixer(c1, br, 0.5)]); g.beginPath(); g.moveTo(0, base + PB); for (let X = 0, i = 0; X <= PL; X += 4.4, i++) { const a = y(X); g.lineTo(X, a); g.lineTo(X + 2.2, a - (6 + 9 * sort((i % 300) + g0)) * (r ? 1 : 0.7)); } g.lineTo(PL + 4, base + PB); g.closePath(); g.fill(); });
    const v = lin(g, 0, base - 26, 0, base + 2, [rgba(br, 0), rgba(br, 0.7)]); g.fillStyle = v; g.fillRect(0, base - 26, PL, 28); rec(g, 0, base + 1, PL, PB, br); return PANOS[nom] = c;
  }

  /* --- Le monde : la piste vue par l'objectif --- */
  const EX = 1.7, XS = [-64, -34, -18, -10, -6.4, -4.7, -3.9, 3.9, 4.7, 6.4, 10, 18, 34], AVT = 46, NV = 0.55;   // EX : relief accentué à l'image ; XS : les bandes de neige, en travers
  // Le relief des bas-côtés : une berme au bord de la piste, puis le dévers du lieu et ses bosses.
  const releve = (L0, x, S) => { const a = Math.abs(x); if (a < 3.9) return 0; const p = L0.pente[x < 0 ? 0 : 1], b = 0.2 * doux((a - 3.9) / 0.8) * (1 - 0.6 * doux((a - 4.7) / 2)); return b + p * Math.max(0, a - 5) + (a > 5 ? 0.34 * Math.min(1, (a - 5) / 6) * Math.sin(S * 0.13 + x * 0.35) : 0); };
  function Monde(L, H1, nom) {
    const cam = objectif(L), L0 = LIEUX[nom], neige = L0.neige, br = L0.brume[0]; let T = null, OBJ = [], ECH = [];
    const M = { cam, L0, nom, get T() { return T; } };
    const lit = (t, S) => { const u = borne(S + AVANT, 0, T.n - 1.001), i = Math.floor(u); return t[i] + (t[i + 1] - t[i]) * (u - i); };
    // Un point de la piste : S mètres le long, x en travers, e au-dessus de la neige ; rend le point du monde.
    const W3 = M.W3 = (S, x, e) => { const c = lit(T.cap, S); return [lit(T.X, S) + Math.cos(c) * x, lit(T.alt, S) * EX + releve(L0, x, S) + (e || 0), lit(T.Z, S) - Math.sin(c) * x]; };
    const PS = M.PS = (S, x, e) => { const p = W3(S, x, e), q = cam.P(p[0], p[1], p[2]); if (q && cache.length) q[1] += masque(S); return q; };
    // Vue de dos, ce qui passe derrière un sommet est caché : la ligne de crête sert de limite.
    let cache = []; const masque = S => { if (S < cache[0][0]) return 0; for (let i = 1; i < cache.length; i++) if (S <= cache[i][0]) return mel(cache[i - 1][1], cache[i][1], (S - cache[i - 1][0]) / (cache[i][0] - cache[i - 1][0])); return cache[cache.length - 1][1]; };
    // semer : garnit une boucle (une fois).
    M.piste = (T1, garde, reserve) => { T = T1; const k = garde && garde[T1.nom + "/" + nom]; if (k) { OBJ = k; return; } OBJ = []; const fin = T1.L + (T1.anneau ? 0 : 70); L0.semis.forEach(([q, pas, ec, cote, ch, et], r) => { for (let S = -34 + (r * 3.7) % pas, i = 0; S < fin; S += pas, i++) for (const c of cote ? [cote] : [-1, 1]) { const h = r * 31 + i * 7 + c * 3 + T1.nom.length; if (sort(h) > ch) continue; const SS = S + pas * 0.7 * (sort(h * 3) - 0.5) * (et ? 1 : 0), x = c * (ec + et * sort(h * 5)); if (reserve && reserve(SS, x, q)) continue; OBJ.push({ S: SS, x, q: q === "bar" ? "bar" + (i + r) % 4 : q === "tribune" && i % 2 ? "tribune2" : q, e: et ? 0.8 + 0.42 * sort(h * 11) : 1, pair: i & 1 }); } }); if (garde) garde[T1.nom + "/" + nom] = OBJ; };
    M.ajouter = L1 => { OBJ = OBJ.concat(L1); };
    // Les colonnes de neige, échantillonnées une fois par image : [écart latéral, hauteur, profondeur] dans l'œil.
    function sonder(d, dos) {
      ECH.length = 0; let S = d - AVT; const lim = borne(T.L + 74, d + 60, d + 150); while (S < lim) { const c = lit(T.cap, S), X = lit(T.X, S), Z = lit(T.Z, S), y = lit(T.alt, S) * EX, cc = Math.cos(c), sc = Math.sin(c), E = { S, p: [] }; for (const x of XS) { const wx = X + cc * x, wz = Z - sc * x; E.p.push([cam.cote(wx, wz), y + releve(L0, x, S) - cam.y, cam.prof(wx, wz)]); } ECH.push(E); const r = S - d; S += r < -14 ? 4 : r < 15 ? 1.25 : r < 42 ? 3 : 7; }
      cache = []; if (dos > 0) { let m = 1e9; for (const E of ECH) { const p = E.p[6], q = E.p[7], z = (p[2] + q[2]) / 2; if (z < 2) continue; const y = cam.hz - (p[1] + q[1]) / 2 * cam.F / z, dy = y > m ? (m - y) * dos : 0; cache.push([E.S, dy]); E.dy = dy; if (y < m) m = y; } }
    }
    const coupe = (A, out) => { let a = A[A.length - 1]; for (const b of A) { if ((a[2] >= NV) !== (b[2] >= NV)) { const u = (NV - a[2]) / (b[2] - a[2]); out.push([mel(a[0], b[0], u), mel(a[1], b[1], u), NV, a[3] || 0]); } if (b[2] >= NV) out.push(b); a = b; } return out; };
    function bande(g, i, j, c) { const A = []; for (const E of ECH) { const p = E.p[i]; p[3] = E.dy || 0; A.push(p); } for (let n = ECH.length - 1; n >= 0; n--) { const p = ECH[n].p[j]; p[3] = ECH[n].dy || 0; A.push(p); } const Q = coupe(A, []); if (Q.length < 3) return; g.fillStyle = c; g.beginPath(); for (const p of Q) { const k = cam.F / p[2]; g.lineTo(cam.cx + p[0] * k, cam.hz - p[1] * k + p[3]); } g.closePath(); g.fill(); }
    const file = (g, x, a, b, pas) => { let on = false; for (let S = a; S <= b; S += pas) { const q = PS(S, x, 0.004); if (!q || q[3] < 1) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } };
    // Un ruban de neige entre deux écarts, d'un bout à l'autre ; coupé net devant l'œil.
    const ruban = (g, a, b, S0, S1, c) => { const A = [], B2 = []; for (const E of ECH) { if (E.S < S0 || E.S > S1) continue; const p = E.p[6], q = E.p[7], f = x => { const u = (x + 3.9) / 7.8; return [mel(p[0], q[0], u), mel(p[1], q[1], u), mel(p[2], q[2], u), E.dy || 0]; }; A.push(f(a)); B2.unshift(f(b)); } const Q = coupe(A.concat(B2), []); if (Q.length < 3) return; g.fillStyle = c; g.beginPath(); for (const p of Q) { const k = cam.F / p[2]; g.lineTo(cam.cx + p[0] * k, cam.hz - p[1] * k + p[3]); } g.closePath(); g.fill(); };
    M.fond = g => {
      const hz = cam.hz, e = cam.F / 420, an = PL * e, y1 = hz - PHH * e; if (y1 > 0) rec(g, 0, 0, L, y1 + 1, L0.ciel[0]); rec(g, 0, hz + PB * e - 1, L, H1 - hz, neige[1]);
      const P1 = panorama(nom); let x = cam.cx - cam.cap * cam.F; x = (x % an + an) % an - an; for (; x < L; x += an) g.drawImage(P1, x, hz - PHH * e, an + 0.8, (PHH + PB) * e);
    };
    M.sol = (g, d, o) => {
      o = o || {}; const dos = o.dos || 0; sonder(d, dos); const n = neige, cs = L0.pente[0] > 0 ? [mixer(n[1], n[2], 0.3), n[1], mixer(n[1], n[0], 0.5), mixer(n[1], n[2], 0.22), n[1], n[0]] : [n[3], n[2], n[2], mixer(n[1], n[2], 0.5), n[1], n[0]];
      for (let i = 0; i < 6; i++) bande(g, i, i + 1, cs[i]); for (let i = 11; i > 6; i--) bande(g, i, i + 1, i === 7 ? mixer(n[1], n[0], 0.4) : cs[[0, 0, 0, 0, 0, 0, 0, 5, 4, 3, 2, 1][i]]);
      // Le modelé de la neige vierge : des creux bleutés et des dos clairs, à bords doux.
      if (o.sobre < 2 || !o.sobre) { const gal = (S, x, rs, rx) => { let k = 0; const Q = []; for (let i = 0; i < 9; i++) { const a = i * 0.698, q = PS(S + Math.cos(a) * rs, x + Math.sin(a) * rx * (x < 0 ? -1 : 1), 0.01); if (!q || q[3] < 1.4) return; Q.push(q); if (q[0] > -30 && q[0] < L + 30) k = 1; } if (!k) return; for (let i = 0; i < 9; i++) { const a = Q[i], b = Q[(i + 1) % 9], X = (a[0] + b[0]) / 2, Yy = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], X, Yy) : g.moveTo(X, Yy); } g.quadraticCurveTo(Q[0][0], Q[0][1], (Q[0][0] + Q[1][0]) / 2, (Q[0][1] + Q[1][1]) / 2); };
        for (const [v, c] of [[0, rgba(n[3], 0.55)], [1, n[0]]]) { g.fillStyle = c; g.beginPath(); for (let i = Math.floor((d - 24) / 3.4); i < (d + 62) / 3.4; i++) { const s = sort(i * 5) < 0.62 ? -1 : 1, x = 5.6 + 13 * Math.pow(sort(i * 3), 1.4); gal(i * 3.4 + (v ? -0.5 : 0.35), s * (x + (v ? 0.35 : 0)), 1.1 + 1.7 * sort(i * 7), (0.5 + 0.9 * sort(i * 11)) * (v ? 0.7 : 1)); } g.fill(); } }
      bande(g, 6, 7, L0.piste[0]);
      // Les passages de la dameuse : de larges bandes, à peine plus sombres.
      for (const [a, b] of [[-3.9, -3.3], [-1.9, -0.1], [1.7, 3.2]]) { ruban(g, a, b, d - 16, d + 80, mixer(L0.piste[0], L0.piste[1], 0.34)); }
      // Les ombres des arbres, couchées en travers de la piste.
      const om = L0.ombre; if (!L0.nuit && !(o.sobre > 2)) { g.fillStyle = rgba(om[2], om[3] * 0.62); g.beginPath(); for (const q of OBJ) { if (!/^(sap|bou|ser|cha|tri)/.test(q.q) || q.S < d - 22 || q.S > d + 44 || Math.abs(q.x) > 15) continue; const h = (ELEM_H[q.q] || 6) * q.e * 0.9, w = h * 0.17, b = W3(q.S, q.x), X = om[0], Z = om[1], n1 = Math.hypot(X, Z), ux = Z / n1, uz = -X / n1, pt = (u, s) => { const x = b[0] + X * h * u + ux * w * s, z = b[2] + Z * h * u + uz * w * s; return cam.P(x, b[1] + (o.y0 !== undefined ? mel(0, o.y0 - b[1], Math.min(1, u * 1.2)) : 0) + 0.01, z); }, Q = [pt(0, 0.3), pt(0.2, 1), pt(0.24, 0.6), pt(0.5, 0.72), pt(0.54, 0.4), pt(1, 0), pt(0.54, -0.4), pt(0.5, -0.72), pt(0.24, -0.6), pt(0.2, -1), pt(0, -0.3)]; if (Q.some(p => !p || p[3] < 1)) continue; let ar = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], r = Q[(i + 1) % Q.length]; ar += p[0] * r[1] - r[0] * p[1]; } if (ar < 0) Q.reverse(); Q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); } g.fill(); }
      // Le damage : de fines stries dans le sens de la piste ; puis les traces en épi laissées par les patineurs.
      if (!o.sobre) { g.strokeStyle = rgba(L0.piste[1], 0.62); g.lineWidth = 1; g.beginPath(); for (let x = -3.6; x < 3.7; x += 0.36) file(g, x, d - 9, d + (dos > 0.5 ? 14 : 11), 2.2); g.stroke(); }
      g.strokeStyle = rgba(L0.piste[1], 0.95); g.lineCap = "round"; for (const [a, b, w] of [[-12, 7, 2.4], [7, 24, 1.3]]) { g.lineWidth = w; g.beginPath(); for (let S = Math.ceil((d + a) / 1.9) * 1.9; S < d + b; S += 1.9) { const i = Math.round(S / 1.9), s = i % 2 ? 1 : -1, x0 = lit(T.tr, S) * (o.trace ? 0 : 0.6) + 0.5 * (sort(i) - 0.5) + s * 0.24, p = PS(S, x0, 0.006), q = PS(S + 1.7, x0 + s * 0.62, 0.006); if (p && q && p[3] > 1 && q[3] > 1) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } } g.stroke(); }
      // Le lointain se fond dans la brume du lieu.
      const po = L0.brume[1], hf = borne(5200 / po, 18, 170); g.fillStyle = lin(g, 0, cam.hz - 6, 0, cam.hz + hf, [rgba(br, 0.92), rgba(br, 0.4), rgba(br, 0)]); g.fillRect(0, cam.hz - 6, L, hf + 6);
    };
    const voile = z => 1 - Math.exp(-z / L0.brume[1]); M.voile = voile;
    // Les éléments visibles, du plus loin au plus proche ; autres : ce que le jeu ajoute (skieurs, portiques), [profondeur, dessin].
    M.objets = (g, d, zJ, autres, o) => {
      o = o || {}; const V1 = autres || []; const loin1 = Math.min(150, L0.brume[1] * 2, L0.stade ? 92 : 150) * (o.leger ? 0.52 : 1), arr = o.profil ? AVT : 7; for (const q of OBJ) { const dS = q.S - d; if (dS < -arr || dS > loin1 || o.leger && dS > 18 && q.pair) continue; const p = PS(q.S, q.x); if (!p || p[3] < 1.8) continue; if (q.x > 0 && o.profil && p[3] < zJ + 0.4) continue; const E = ELEM_L[q.q] || 4, w = E * q.e * p[2]; if (p[0] + w * 0.6 < 0 || p[0] - w * 0.6 > L || p[2] * q.e * (ELEM_H[q.q] || 2) < 2.4) continue; V1.push([p[3], null, q, p]); }
      V1.sort((a, b) => b[0] - a[0]);
      for (const [z, f, q, p] of V1) { if (f) { f(); continue; } const v = voile(z), P0 = piece(q.q, nom, v < 0.16 ? 0 : v < 0.4 ? 1 : v < 0.64 ? 2 : 3), k = p[2] * q.e, l = P0.l * k, h = P0.h * k; const gr = l > 300 || h > 420, a = z < 3.4 ? borne((z - 1.8) / 1.6, 0, 1) : gr && !o.profil ? borne((z - 4.4) / 1.4, 0, 1) : 1; if (a <= 0) continue; g.globalAlpha = a; g.drawImage(P0.c, p[0] - l / 2, p[1] - h + 0.03 * k, l, h); g.globalAlpha = 1; if (q.q === "projecteur") { lueur(g, p[0], p[1] - 7.8 * k, 2.2 * k + 8, "#FFF6D8", 0.8 * (1 - v)); } else if (q.q === "torche") lueur(g, p[0], p[1] - 1.45 * k, 0.9 * k + 4, "#FF9A3C", 0.7 * (1 - v * 0.6)); }
    };
    // Les nappes de lumière des projecteurs sur la neige.
    M.lumieres = (g, d) => { if (!L0.nuit) return; for (const q of OBJ) if (q.q === "projecteur" && q.S > d - 12 && q.S < d + (L < 200 ? 16 : 44)) { const p = PS(q.S + 1, 0.2, 0.02); if (p && p[3] > 1.6) lueur(g, p[0], p[1], Math.min(250, 5.6 * p[2]), "#DDE6FF", 0.36, Math.max(6, Math.min(250, 5.6 * p[2]) * borne((cam.y - 0) / Math.max(3, p[3]) * 0.9, 0.1, 0.5))); } };
    return M;
  }
  const ELEM_H = { sapin1: 6.2, sapin2: 8.4, sapin3: 9.6, sapinN1: 6, sapinN2: 8, sapinN3: 9.4, bouleau: 5, serac1: 4.6, serac2: 7.4, serac3: 10, chalet: 5, tribune: 4, tribune2: 4 }, ELEM_L = { tribune: 9.5, tribune2: 9.5, chalet: 8.6, foule1: 4.8, foule2: 4.8, serac3: 8, congere: 4.6 };
  /* --- Le pas de tir, vu par le tireur --- */
  const UP = 3.1, ZT = 0.83, HB = 44, TROIS = ["#5CF0A0", "#FFB03A", "#FF5A3C"], NOIR = "#14121C";
  const balleC = (g, x, y, e, c) => { g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = c || "#E2B04A"; g.strokeStyle = N; g.lineWidth = 1.5 / e; g.beginPath(); g.moveTo(-3.4, 8); g.lineTo(-3.4, -4); g.quadraticCurveTo(0, -12, 3.4, -4); g.lineTo(3.4, 8); g.closePath(); g.fill(); g.stroke(); rec(g, -1.8, -4, 1.2, 10, "rgba(255,255,255,.55)"); g.restore(); };
  // Cinq flacons debout dans leur caisson clair : la cible est le bouchon noir, cerclé de blanc ; touché, un volet blanc le scelle et l'étiquette verdit.
  // x, y : le centre ; e : l'échelle ; r : rayon d'un disque (unités de la plaque, disques espacés de 20) ; tourne(i) : avancée de la bascule ; num : numéro du couloir ;
  // deco(i) : l'idée du jour, au strict nécessaire : niv (1 à 3 points), num et vise (son numéro, à lui le tour), or (1 annoncé, 2 ouvert), reste (du temps).
  const ETQ = [P, "#2E8FA8", O, "#7A63C9", G];
  // Le caisson est gardé peint tant que rien n'y bouge : seuls un volet qui bascule, l'or et le cerclage de la cible attendue se dessinent à chaque image.
  let GARDE = {}, nGarde = 0; function caisson(ctx, L0, x, y, e, res, r, tourne, deco, num) {
    const D = [0, 1, 2, 3, 4].map(i => !res[i] && deco && deco(i) || 0), U = res.map((o, i) => o ? tourne ? tourne(i) : 1 : 0); if (D.some(k => k.or) || U.some(u => u > 0 && u < 1)) return caissonVif(ctx, L0, x, y, e, res, r, tourne, deco, num);
    const cle = [L0.neige[0] + L0.ciel[0], r.toFixed(2), num || 0, tourne ? 1 : 0].concat(res.map((o, i) => o ? o.mouche ? 2 : 1 : 0), D.map(k => (k.niv || 0) + "." + (k.num || 0) + (k.vise ? "v" : ""))).join(); let c = GARDE[cle];
    if (!c) { if (nGarde++ > 70) { GARDE = {}; nGarde = 1; } c = GARDE[cle] = toile(368 * 2.4, 186 * 2.4); const g = c.getContext("2d"); g.scale(2.4, 2.4); caissonVif(g, L0, 184, 88, 1, res, r, tourne ? () => 1 : 0, i => D[i] ? Object.assign({}, D[i], { vise: 0, clair: D[i].vise }) : 0, num); }
    ctx.drawImage(c, x - 184 * e, y - 88 * e, 368 * e, 186 * e); D.forEach((k, i) => { if (k.vise) rond(ctx, x + BX[i] * UP * e, y, (r * UP + 8 + (k.bat || 0)) * e, null, "#FFC21A", 4.4 * e); });
  }
  function caissonVif(ctx, L0, x, y, e, res, r, tourne, deco, num) {
    const nu = L0.nuit ? -0.12 : L0.contre ? -0.02 : 0, rp = r * UP; ctx.save(); ctx.translate(x, y); ctx.scale(e, e); ctx.fillStyle = rgba(L0.ombre[2], 0.45); ctx.beginPath(); ctx.ellipse(8, 84, 178, 9, 0, 0, 6.3); ctx.fill(); for (const c of [-122, 122]) { rec(ctx, c - 5, 52, 10, 34, N); rec(ctx, c - 3, 52, 2.4, 34, "rgba(255,255,255,.3)"); }
    ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-169, -47, 338, 110, 13); ctx.fill(); ctx.fillStyle = lin(ctx, 0, -44, 0, 62, [ton("#FFFFFF", nu), ton("#F1ECFB", nu), ton("#CFC5EC", nu)]); ctx.beginPath(); ctx.roundRect(-164.5, -42.5, 329, 101, 9); ctx.fill(); rec(ctx, -160, 53, 320, 4, "rgba(60,40,130,.16)"); for (const c of [-157, 157]) rond(ctx, c, -35, 2.4, "#9C90C6");
    ctx.fillStyle = L0.neige[2]; ctx.beginPath(); ctx.moveTo(-172, -43); for (let i = 0; i <= 12; i++) ctx.lineTo(-172 + i * 28.7, -52 - (i * 7 % 5)); ctx.lineTo(172, -43); for (let i = 12; i >= 0; i--) ctx.quadraticCurveTo(-172 + (i + 0.5) * 28.7, -36 - (i * 5 % 4), -172 + i * 28.7, -43); ctx.fill(); ctx.fillStyle = L0.neige[0]; ctx.beginPath(); ctx.moveTo(-172, -46); for (let i = 0; i <= 12; i++) ctx.lineTo(-172 + i * 28.7, -54 - (i * 7 % 5)); ctx.lineTo(172, -46); ctx.closePath(); ctx.fill();
    if (num) { ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(-17, -84, 34, 29, 7); ctx.fill(); ctx.stroke(); texte(ctx, String(num), 0, -69, 20, N); rec(ctx, -2, -56, 4, 6, N); }
    for (let i = 0; i < 5; i++) {
      const X = BX[i] * UP, o = res[i], u = o ? tourne ? tourne(i) : 1 : 0, k = !o && deco && deco(i) || 0, cl = o ? "#1E9A62" : ETQ[i];
      // Le flacon : épaules de verre, liquide, étiquette.
      ctx.fillStyle = lin(ctx, X - 23, 0, X + 23, 0, ["#FFFFFF", "#E4ECFB", "#A9B2D8"]); ctx.strokeStyle = N; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(X - 12, 4); ctx.lineTo(X - 12, 12); ctx.quadraticCurveTo(X - 23, 16, X - 23, 26); ctx.lineTo(X - 23, 48); ctx.quadraticCurveTo(X - 23, 54, X - 17, 54); ctx.lineTo(X + 17, 54); ctx.quadraticCurveTo(X + 23, 54, X + 23, 48); ctx.lineTo(X + 23, 26); ctx.quadraticCurveTo(X + 23, 16, X + 12, 12); ctx.lineTo(X + 12, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = lin(ctx, X - 21, 0, X + 21, 0, [ton(cl, 0.28), ton(cl, -0.25)]); ctx.beginPath(); ctx.roundRect(X - 21.4, 28, 42.8, 24.6, [2, 2, 6, 6]); ctx.fill(); rec(ctx, X - 18.6, 20, 2.6, 28, "rgba(255,255,255,.75)");
      if (!k.num && !k.niv) { rec(ctx, X - 14, 36, 29, 12, C); if (o) texte(ctx, "SCELLÉ", X + 0.5, 42.6, 6.8, "#1E7A50"); else { rec(ctx, X - 11, 39, 21, 1.8, "rgba(38,7,109,.6)"); rec(ctx, X - 11, 43, 14, 1.8, "rgba(38,7,109,.6)"); } }
      // Le bouchon à viser.
      rond(ctx, X, 0, rp + 6, "#FFFFFF", N, 1.8); rond(ctx, X, 0, rp, k.or === 2 ? "#F2A900" : "#120A2C"); if (!u) { ctx.strokeStyle = "rgba(170,150,240,.55)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(X, 0, rp * 0.66, 3.5, 5.2); ctx.stroke(); }
      if (u > 0) { const b = u < 1 ? Math.abs(Math.sin(u * 1.57)) : 1; ctx.save(); ctx.translate(X, -rp - 1); ctx.scale(1, b); ctx.fillStyle = lin(ctx, 0, 0, 0, rp * 2, ["#FFFFFF", b < 1 ? "#B9B4D6" : "#EFEBFA"]); ctx.strokeStyle = "#1E9A62"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, rp + 1, rp + 1, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); if (u >= 1) { const q = rp * 0.5; ligne(ctx, [[X - q, 0], [X - q * 0.2, q * 0.8], [X + q, -q * 0.7]], "#1E9A62", Math.max(2.2, rp * 0.2)); } if (o.mouche && tourne) rond(ctx, X, 0, rp + 6, null, "#F2A900", 3); }
      if (k.or) { if (k.or === 1) { ctx.setLineDash([6, 5]); rond(ctx, X, 0, rp + 8 + 18 * k.reste, null, "#F2A900", 3.6); ctx.setLineDash([]); } else { rond(ctx, X, 0, rp + 7, null, "rgba(38,7,109,.4)", 5.4); ctx.strokeStyle = "#FFC21A"; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(X, 0, rp + 7, -1.57, -1.57 + 6.283 * k.reste); ctx.stroke(); } }
      if (k.vise) rond(ctx, X, 0, rp + 8 + (k.bat || 0), null, "#FFC21A", 4.4); if (k.num) { rond(ctx, X, 41, 11.5, k.vise || k.clair ? Y : C, N, 1.8); texte(ctx, String(k.num), X, 42, 16, N); } if (k.niv) { ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 16, 35, 32, 13, 6.5); ctx.fill(); for (let j = 0; j < k.niv; j++) rond(ctx, X + (j - (k.niv - 1) / 2) * 9.4, 41.5, 3.7, TROIS[3 - k.niv], N, 1.4); }
    }
    ctx.restore();
  }
  // La carabine, peinte une fois, vue par le tireur : le guidon est au point (0, 0), le canon descend vers nous. Crosse évidée, chargeurs sur le fût, sangle.
  let CAR = null; const CARL = 260, CARH = 540;
  function carabine(debout) {
    const cle = (debout ? "d" : "c") + (logo.naturalWidth ? 1 : 0); if (CAR && CAR.cle === cle) return CAR.c; const k = 2, c = toile(CARL * k, CARH * k), g = c.getContext("2d"); g.scale(k, k); g.translate(CARL / 2, 50); g.lineJoin = g.lineCap = "round";
    const f = (P1, a, b, x0, x1, bord) => { const d = g.createLinearGradient(x0, 0, x1, 0); d.addColorStop(0, ton(a, -0.55)); d.addColorStop(0.3, a); d.addColorStop(0.5, b); d.addColorStop(1, ton(a, -0.4)); g.fillStyle = d; g.beginPath(); P1.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); if (bord !== 0) { g.strokeStyle = NOIR; g.lineWidth = bord || 1.8; g.stroke(); } }, bois = "#B9772F", clair = "#EBB366";
    // Le fût et la crosse : bois clair verni, un évidement au milieu, une bande violette de la maison.
    f([[-13, 128], [13, 128], [30, 250], [46, 350], [60, 488], [-60, 488], [-46, 350], [-30, 250]], bois, clair, -46, 46); g.strokeStyle = "rgba(110,60,20,.4)"; g.lineWidth = 1.2; g.beginPath(); for (const x of [-0.6, -0.2, 0.35, 0.7]) { g.moveTo(24 * x, 240); g.quadraticCurveTo(40 * x + 3, 360, 56 * x, 484); } g.stroke(); f([[-36, 306], [36, 306], [40, 336], [-40, 336]], "#5B43B8", "#8B74E0", -40, 40, 1.2); g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-22, 226); g.lineTo(-32, 300); g.stroke();
    // Les chargeurs, rangés sur le côté du fût.
    for (let i = 0; i < 4; i++) { const y = 156 + i * 17, x = 16 + i * 2.6; g.fillStyle = "#2B2A36"; g.strokeStyle = NOIR; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, y, 15, 13, 2.4); g.fill(); g.stroke(); rec(g, x + 3, y + 3, 9, 2.6, "#C9973F"); }
    // Le canon d'acier, puis la boîte de culasse.
    f([[-5, 34], [5, 34], [11, 210], [-11, 210]], "#3A3C4A", "#A6ABC0", -11, 11); f([[-15, 206], [15, 206], [21, 300], [-21, 300]], "#2E303D", "#80869E", -21, 21); rec(g, -3, 212, 5, 82, "rgba(255,255,255,.2)"); g.fillStyle = NOIR; g.beginPath(); g.roundRect(4, 226, 13, 30, 3); g.fill();
    // La bouche et son volet protège-neige, relevé sur le côté ; le pied du guidon.
    f([[-7, 32], [7, 32], [7.6, 46], [-7.6, 46]], "#23242E", "#6B7086", -7, 7, 1.4); g.save(); g.translate(8, 40); g.rotate(0.5); g.fillStyle = O; g.strokeStyle = NOIR; g.lineWidth = 1.3; g.beginPath(); g.roundRect(0, -5, 15, 9, 3); g.fill(); g.stroke(); g.restore(); f([[-3.4, 26], [3.4, 26], [4.4, 38], [-4.4, 38]], "#23242E", "#5A5F74", -4, 4, 0);
    disqueLogo(g, 0, 372, 15, 15, N);
    // La sangle : au bras du tireur couché, pendante debout.
    g.strokeStyle = NOIR; g.lineWidth = 9; g.beginPath(); if (debout) { g.moveTo(-20, 190); g.quadraticCurveTo(-74, 262, -40, 350); } else { g.moveTo(-18, 178); g.quadraticCurveTo(-58, 214, -96, 292); } g.stroke(); g.strokeStyle = O; g.lineWidth = 5.6; g.stroke(); CAR = { cle, c }; return c;
  }
  // Le fanion : il se tend du côté où souffle le vent, et retombe quand il cesse (o : son ondulation).
  function fanionDe(ctx, x, y, e, v, o) {
    const f = v / 9, l = 46 * e, c = Math.abs(v) < 2 ? "#5CF0A0" : Math.abs(v) < 5.5 ? Y : "#FF7A3C"; ligne(ctx, [[x, y], [x, y - 92 * e]], "#E9E4F6", 2.6 * e, N); const s1 = Math.sign(f) || 1, port = Math.min(1, 0.25 + Math.abs(f) * 1.1), T0 = [], B0 = []; for (let i = 0; i <= 8; i++) { const u = i / 8, X = x + s1 * l * u * port, Yy = y - 90 * e + l * u * (1 - port) * 0.95 + Math.sin(o - u * 5) * 4 * u * e; T0.push([X, Yy]); B0.unshift([X, Yy + 24 * e * (1 - u * 0.35)]); } ctx.beginPath(); T0.concat(B0).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.8 * e; ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.moveTo(T0[2][0], T0[2][1]); ctx.lineTo(T0[4][0], T0[4][1]); ctx.lineTo(B0[4][0], B0[4][1]); ctx.lineTo(B0[6][0], B0[6][1]); ctx.fill();
  }
  // Le champ de tir d'un lieu, peint une fois en deux plans : le lointain, puis la butte, ses arbres et la neige qui descend vers nous. yb : hauteur des cibles.
  const CHAMPS = {}; function champ(nom, debout, yb) {
    const cle = nom + (debout ? "d" : "c"); if (CHAMPS[cle]) return CHAMPS[cle]; for (const k in CHAMPS) delete CHAMPS[k]; const L0 = LIEUX[nom], n = L0.neige, k = 1.6, l = 620, a = toile(l * k, H * k), b = toile(l * k, H * k), hz = yb - 34, g = a.getContext("2d"), q = b.getContext("2d"); g.scale(k, k); q.scale(k, k);
    rec(g, 0, 0, l, hz + 10, L0.ciel[0]); g.drawImage(panorama(nom), 300 * KP, 0, 460 * KP, (PHH + PB) * KP, 0, hz - PHH * 1.35, 460 * 1.35, (PHH + PB) * 1.35);
    // Des arbres derrière la butte, puis la butte elle-même, son dos clair et son pied bleu.
    const arbre = L0.semis.filter(e => /^(sapin|serac|roch|tribune)/.test(e[0])).map(e => e[0]), y0 = yb - 58; for (let i = 0; i < 15; i++) { const x = 20 + i * 41 + 16 * sort(i), E = piece(arbre[i % arbre.length] || "rocher", nom, i % 3 ? 1 : 2), h = (/trib/.test(arbre[i % arbre.length]) ? 13 : 14 + 6 * sort(i * 3)) * E.h, w = h * E.l / E.h; if (x > 190 && x < 430 && !/trib/.test(arbre[i % arbre.length])) continue; q.drawImage(E.c, x - w / 2, y0 + 12 - h, w, h); }
    const cr = X => y0 + 5 * Math.sin(X * 0.021) + 3 * Math.sin(X * 0.053 + 1), forme = d => { q.beginPath(); q.moveTo(0, H); for (let X = 0; X <= l; X += 10) q.lineTo(X, cr(X) + d); q.lineTo(l, H); q.closePath(); }; forme(0); q.fillStyle = n[0]; q.fill(); forme(13); q.fillStyle = mixer(n[1], n[2], 0.35); q.fill(); forme(40); q.fillStyle = mixer(n[1], n[2], 0.75); q.fill();
    for (let i = 0; i < 22; i++) { const x = sort(i * 3) * l, y = y0 + 22 + 60 * sort(i * 5); q.fillStyle = i % 2 ? rgba(n[3], 0.5) : rgba(n[0], 0.6); q.beginPath(); q.ellipse(x, y, 12 + 22 * sort(i), 3 + 3 * sort(i * 7), 0, 0, 6.3); q.fill(); }
    // La neige du champ de tir : des bandes de damage qui s'écartent vers nous, et leurs stries.
    const yp = yb + 78, yh = debout ? yp - 118 : yp - 40, X = (u, y) => l / 2 + u * (y - yh); rec(q, 0, yp, l, H - yp, n[1]); const pas = debout ? 0.34 : 0.62; for (let i = -14; i < 14; i++) { if (i & 1) poly(q, [X(i * pas, yp), yp, X((i + 1) * pas, yp), yp, X((i + 1) * pas, H), H, X(i * pas, H), H], n[0]); } q.strokeStyle = rgba(L0.piste[1], 0.7); q.lineWidth = 1; q.beginPath(); for (let i = -60; i < 60; i++) { q.moveTo(X(i * pas / 4, yp + 6), yp + 6); q.lineTo(X(i * pas / 4, H), H); } q.stroke();
    q.fillStyle = lin(q, 0, yp - 6, 0, yp + 40, [rgba(n[3], 0.8), rgba(n[2], 0)]); q.fillRect(0, yp - 6, l, 46); q.fillStyle = lin(q, 0, yp, 0, H, [rgba(n[2], 0), rgba(n[2], 0.55)]); q.fillRect(0, yp, l, H - yp);
    if (L0.nuit) { q.globalCompositeOperation = "source-atop"; rec(q, 0, 0, l, H, "rgba(12,8,60,.3)"); q.globalCompositeOperation = "source-over"; for (const x of [l / 2 - 40, l / 2 + 40]) lueur(q, x, yb + 20, 190, "#DDE6FF", 0.34, 110); } return CHAMPS[cle] = { a, b, l };
  }
  /* --- Les cibles sous les pouces --- */
  // Une pastille : r : rayon ; u : de 1 (l'anneau est loin) à 0 (il se referme) ; o.vert : c'est maintenant ; o.actif ; o.plein : part remplie (tenir) ; o.appui : enfoncée ; o.signe : son dessin ; o.verdict : [qualité, âge].
  function pastilleC(g, x, y, r, u, o) {
    const a = o.actif, v = o.vert, e = 1 - 0.07 * (o.appui || 0); g.save(); g.translate(x, y); g.scale(e, e); g.lineCap = "round";
    rond(g, 0, 4, r + 2, "rgba(23,10,62,.35)"); rond(g, 0, 0, r + 3, a ? N : "rgba(38,7,109,.5)"); g.fillStyle = a ? lin(g, 0, -r, 0, r, v ? ["#D6FFE6", "#5CF0A0", "#25B56C"] : ["#FFFFFF", "#EFE8FF", "#C3B2F2"]) : "rgba(120,100,190,.42)"; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill();
    if (o.plein !== undefined) { g.save(); g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.clip(); g.fillStyle = v ? "rgba(20,140,80,.4)" : "rgba(236,119,57,.62)"; const h = 2 * r * borne(o.plein, 0, 1); g.fillRect(-r, r - h, 2 * r, h); g.restore(); }
    if (a) { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, r - 4.5, 3.6, 5.2); g.stroke(); } if (o.signe) { g.globalAlpha = a ? 1 : 0.65; o.signe(g, a ? N : C); g.globalAlpha = 1; }
    if (u !== null && u !== undefined && a) { const R1 = r + 4 + 34 * borne(u, 0, 1), c = v ? "#5CF0A0" : Y; rond(g, 0, 0, R1, null, N, 8); rond(g, 0, 0, R1, null, c, 4.6); }
    if (o.verdict && o.verdict[1] < 0.5) { const [q, t] = o.verdict, d = t / 0.5, c = q >= 1 ? "#5CF0A0" : q >= 0.7 ? "#FFB03A" : "#FF5A3C"; g.globalAlpha = 1 - d; rond(g, 0, 0, r + 6 + 22 * doux(d), null, c, 6 * (1 - d) + 1.5); g.globalAlpha = 1 - d * d; rond(g, 0, -r - 14, 12, c, N, 2.2); ligne(g, q >= 1 ? [[-5, -r - 14], [-1, -r - 10], [6, -r - 19]] : q >= 0.7 ? [[-5, -r - 14], [5, -r - 14]] : [[-4, -r - 18], [4, -r - 10]], N, 3); if (q < 0.7) ligne(g, [[4, -r - 18], [-4, -r - 10]], N, 3); g.globalAlpha = 1; }
    g.restore();
  }
  // Les signes, dessinés : ski à gauche, à droite, bras qui montent, corps baissé, jeté, main tendue.
  const SIGNES = {
    ski: s => (g, c) => { g.save(); g.scale(s, 1); ligne(g, [[-9, 13], [10, -12]], c, 6.4); ligne(g, [[10, -12], [14, -14]], c, 4.4); ligne(g, [[-12, -10], [-3, -10]], c, 4); ligne(g, [[-8, -15], [-13, -10], [-8, -5]], c, 4); g.restore(); },
    bras: (g, c) => { for (const x of [-8, 8]) { ligne(g, [[x, 12], [x, -9]], c, 5); ligne(g, [[x - 5, -5], [x, -12], [x + 5, -5]], c, 4.4); } },
    baisse: (g, c) => { ligne(g, [[-11, -8], [0, 0], [11, -8]], c, 5.4); ligne(g, [[-11, 4], [0, 12], [11, 4]], c, 5.4); },
    leve: (g, c) => { ligne(g, [[-11, 8], [0, 0], [11, 8]], c, 5.4); ligne(g, [[-11, -4], [0, -12], [11, -4]], c, 5.4); },
    jete: (g, c) => { ligne(g, [[-14, 9], [13, 9]], c, 5); ligne(g, [[13, 9], [16, 4]], c, 4); ligne(g, [[-8, -7], [8, -7]], c, 4.6); ligne(g, [[3, -13], [10, -7], [3, -1]], c, 4.6); },
    main: (g, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-9, -3, 18, 15, 6); g.fill(); for (let i = 0; i < 4; i++) ligne(g, [[-7 + i * 4.6, 0], [-7 + i * 4.6, -11 + Math.abs(i - 1.5) * 2]], c, 4); },
    lateral: s => (g, c) => { g.save(); g.scale(s, 1); ligne(g, [[-4, -10], [8, 0], [-4, 10]], c, 6); g.restore(); },
  };
  // La seule jauge : le cœur. Un arc de trois couleurs, une aiguille, le palier et ses perles ; le chiffre du pouls ne paraît qu'à l'approche du tir.
  function jaugeC(g, x, y, r, o) {
    const a0 = 2.52, a1 = 6.9, A = v => mel(a0, a1, borne((v - 80) / 112, 0, 1)), p = o.pouls, niv = p > REG.rouge - 10 ? 2 : p > REG.calme ? 1 : 0; rond(g, x, y + 3, r + 11, "rgba(23,10,62,.3)"); rond(g, x, y, r + 10, "#1E0F55", N, 2.4); g.lineCap = "butt";
    for (const [u, v, c] of [[80, REG.calme, "#2FA56C"], [REG.calme, REG.rouge - 10, "#D98A2A"], [REG.rouge - 10, 192, "#C63B2C"]]) { g.strokeStyle = c; g.globalAlpha = 0.5; g.lineWidth = 9; g.beginPath(); g.arc(x, y, r, A(u) + 0.02, A(v) - 0.02); g.stroke(); g.globalAlpha = 1; if (p > u) { g.strokeStyle = [TROIS[0], TROIS[1], TROIS[2]][u === 80 ? 0 : u === REG.calme ? 1 : 2]; g.beginPath(); g.arc(x, y, r, A(u) + 0.02, Math.max(A(u) + 0.021, A(Math.min(v, p)) - (p > v ? 0.02 : 0))); g.stroke(); } }
    const q = A(p); g.save(); g.translate(x + Math.cos(q) * r, y + Math.sin(q) * r); g.rotate(q); g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, 0); g.lineTo(6, -5.6); g.lineTo(6, 5.6); g.closePath(); g.stroke(); g.fill(); g.restore();
    const e = (o.chiffre ? 0.92 : 1.24) * (1 + 0.2 * (o.bat || 0)), yc = o.chiffre ? y - 10 : y; g.save(); g.translate(x, yc); g.scale(e, e); g.fillStyle = TROIS[niv]; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-20, -2, -11, -17, 0, -6.5); g.bezierCurveTo(11, -17, 20, -2, 0, 12); g.stroke(); g.fill(); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(-5.4, -5.6, 2.6, 1.8, -0.7, 0, 6.3); g.fill(); g.restore(); if (o.chiffre) texte(g, String(Math.round(p)), x, y + 14, 16, C);
  }
  function palierC(g, x, y, mult, pal, combo, e) {
    const t = "x" + mult, c = PALIERS[pal].c, l = 46; g.save(); g.translate(x, y); g.scale(e || 1, e || 1); g.fillStyle = N; g.beginPath(); g.roundRect(-l / 2 - 2.4, -14.4, l + 4.8, 30, 15); g.fill(); g.fillStyle = pal ? c : "#EDE6FF"; g.beginPath(); g.roundRect(-l / 2, -12, l, 24, 12); g.fill(); texte(g, t, 0, 0.6, 18, N);
    const a = PALIERS[pal].n, b = pal < 3 ? PALIERS[pal + 1].n : a, nb = b - a; for (let i = 0; i < nb; i++) { const X = (i - (nb - 1) / 2) * 9; rond(g, X, 23, 3.1, i < combo - a ? PALIERS[pal + 1].c : "rgba(38,7,109,.55)", C, 1.1); } g.restore();
  }

  function jouer(el, opt) {
    const { cv, ctx: ecran, liberer } = monter(el, H); let ctx = ecran; cv.style.touchAction = "none"; cv.style.outline = "none";
    const n = opt.niveau || 0, s = creer(n, opt.graine, opt.elan), T = s.T, L0 = LIEUX[T.lieu], mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), son = (f, ...a) => { const Q = window.PharmacoBilan; if (Q && typeof Q[f] === "function") try { Q[f](...a); } catch (_) { } };
    cv.setAttribute("aria-label", "Biathlon : " + T.titre + ". " + T.objectif + ". Sur la piste, touchez à gauche puis à droite (ou flèches gauche et droite) quand l'anneau se referme ; laissez passer un anneau pour reposer le cœur. En descente, tenez le doigt ou la barre d'espace, relâchez en bas. En virage, le doigt ou les flèches placent les skis. Au pas de tir, tenez pour bloquer la respiration, guidez l'anneau, relâchez pour tirer.");
    // La salle montre ses règles illustrées : jamais de fiche ici. Le premier toucher allume les feux, douze secondes d'attente au plus.
    partir(s); let geste1 = false, attente = 0; if (typeof opt.espion === "function") opt.espion(s);
    const Mo = Monde(W, H, T.lieu), cam = Mo.cam, garde1 = {}, moi = { a: "#5B43B8", b: Y, coiffe: "pompon", moi: 1 }, moi2 = { a: "#2F8A78", b: Y, coiffe: "pompon", moi: 1 }, neigeC = !!(L0.flocons || T.neige);
    let tv = 0, clos = false, arrete = false, minuterie = 0, direct = -1, vueE = -1, Tv = null, cleV = "", leger = 0, lent = 0, dtM = 1 / 60, auClavier = false, finir = null, tClos = 0;
    // La caméra : angle autour du skieur (0 : de dos ; un quart de tour : de profil), recul, hauteur, focale, horizon, place du skieur en largeur, part de l'écart latéral suivie.
    // Du recul : le skieur tient au tiers gauche, de trois quarts arrière ; devant lui, deux secondes de piste au moins, le terrain qui vient et les adversaires.
    const VUES = { p: [0.76, 8.5, 2.7, 452, 212, 112, 1], c: [0.62, 8.2, 2.5, 452, 214, 116, 1], x: [0.56, 8, 2.4, 452, 218, 118, 1], s: [0.8, 8.5, 2.6, 452, 212, 112, 1], d: [0.84, 8.9, 2.5, 456, 214, 108, 1], v: [0, 7.6, 3.2, 452, 196, 180, 0.45], chute: [0.05, 7.4, 3, 452, 206, 180, 1], sprint: [0.7, 8.7, 2.7, 452, 210, 114, 1], feux: [2.2, 6.4, 1.9, 480, 236, 180, 1], pose: [1.05, 6.6, 2, 476, 220, 150, 1], fin: [2.3, 6.2, 1.8, 480, 236, 180, 1], anneau: [0.52, 8, 2.8, 452, 210, 124, 1] }, V0 = VUES.feux.slice(); let largeV = 0, camS = 0, secousse = -9;
    const vueDe = () => { if (s.phase === "feux") return s.minuteur < 1.5 && geste1 ? VUES.p : VUES.feux; if (s.phase === "fin") return s.arrivee ? VUES.fin : VUES.p; if (s.phase === "pose" || s.phase === "releve") return VUES.pose; if (s.pen > 0) return VUES.anneau; if (s.choc > 0) return VUES.chute; if (s.t < 0.8 && !s.L) return VUES.p; const o = suite(s), v = Math.max(4, vit(s)); if (o && (o.a - s.d) / v < (o.k === "v" ? 0.85 : 0.35)) return VUES[o.k]; return sprint(s) ? VUES.sprint : VUES[s.tech]; };
    function camera(dt) {
      const c = vueDe(), k = calme ? 1 : 1 - Math.exp(-dt * 2.9); if (calme) { for (let i = 0; i < 7; i++) V0[i] = c[i]; } else { let da = (c[0] - V0[0]) * k; const m = 2.6 * dt; V0[0] += borne(da, -m, m); for (let i = 1; i < 7; i++) V0[i] += (c[i] - V0[i]) * k; }
      const T1 = ici(s), d = dVue(), pr = Math.sin(borne(V0[0], 0, 1.57)), but = calme ? 0 : borne((vit(s) - 5) / 7, 0, 1) * 0.6 + s.pal * 0.13; largeV += (but - largeV) * Math.min(1, 2 * dt); camS = lire(T1, T1.cap, d + 2.2); const f = V0[6], w = Mo.W3(d, s.x * f, 0), cap = camS - V0[0], rec1 = V0[1] * (1 + 0.15 * largeV), sec = calme ? 0 : Math.max(0, 1 - (tv - secousse) / 0.3);
      cam.placer(w[0] - Math.sin(cap) * rec1, w[1] + V0[2] + 0.02 * sec * Math.cos(tv * 60), w[2] - Math.cos(cap) * rec1, cap, V0[3] * (1 - 0.05 * largeV), V0[4], V0[5] - 14 * largeV * pr);
    }
    // Ce qu'on ajoute au décor d'une boucle : les panneaux de technique, les repères du bout.
    const panneauT = {}, panneauDe = (k, nom, c) => panneauT[k] || (panneauT[k] = fab(2.3, 2.9, g => { rec(g, -0.7, -1.4, 0.1, 1.4, "#6B5148"); rec(g, 0.6, -1.4, 0.1, 1.4, "#55403A"); g.fillStyle = "rgba(20,4,40,.28)"; g.beginPath(); g.roundRect(-1.02, -2.72, 2.12, 1.62, 0.16); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(-1.08, -2.8, 2.12, 1.62, 0.16); g.fill(); g.strokeStyle = C; g.lineWidth = 0.08; g.beginPath(); g.roundRect(-0.98, -2.7, 1.92, 1.42, 0.12); g.stroke(); g.save(); g.translate(-0.02, -2.0); g.scale(0.036, 0.036); nom(g, C); g.restore(); }, 60)), COULT = { p: "#5B3FB0", c: "#D9622B", x: "#C63B2C", s: "#2F78C4", d: "#2F8A6A", v: "#B7377E" }, SIGT = { p: SIGNES.ski(1), c: SIGNES.leve, x: (g, c) => { ligne(g, [[-14, 8], [-6, -8]], c, 6); ligne(g, [[-3, 8], [5, -8]], c, 6); rond(g, 13, 0, 3, c); }, s: SIGNES.bras, d: SIGNES.baisse, v: SIGNES.lateral(1) };
    function monter1() { const T1 = ici(s), cle = T1.nom + s.L + (s.pen > 0); if (cle === cleV) return; if (cleV && s.phase === "ski") vueTir = 0.72; cleV = cle; Tv = T1; TRACES[0].length = TRACES[1].length = 0; const f = finDe(s), PN = T1.anneau ? [] : T1.sec.slice(1).map(o => o.a); Mo.piste(T1, garde1, (S, x, q) => PN.some(a => Math.abs(S - a) < 3 && Math.abs(x) < 7 && x < 0 && !/trib/.test(q)) || !T1.anneau && "cd".includes(f) && S > T1.L - 16 && S < T1.L + 26 && Math.abs(x) < 15 && !/trib/.test(q)); }
    const TRACES = [[], []];
    const sol3 = (S, x, e) => Mo.PS(S, x, e || 0.01);
    // Une ligne en travers de la piste, à damier ; une bande peinte.
    function damier(S, c) { for (let i = 0; i < 12; i++) for (let r = 0; r < 2; r++) { const x = -3.9 + i * 0.65, a = sol3(S + r * 0.5, x), b = sol3(S + r * 0.5, x + 0.66), e = sol3(S + r * 0.5 + 0.5, x + 0.66), f = sol3(S + r * 0.5 + 0.5, x); if (!a || !b || !e || !f) continue; poly(ctx, [a[0], a[1], b[0], b[1], e[0], e[1], f[0], f[1]], (i + r) % 2 ? C : c || N); } }
    // Le tapis où l'on se couche.
    function tapis3() { const S = Tv.L, q = [[-1.75, -0.62], [1, -0.62], [1, 0.62], [-1.75, 0.62]].map(([a, x]) => sol3(S + a, x)); if (q.some(p => !p)) return; const L2 = q.flatMap(p => [p[0], p[1]]); poly(ctx, L2, L0.nuit ? "#1E6B52" : "#2F8A6A"); ctx.strokeStyle = "rgba(255,251,242,.55)"; ctx.lineWidth = 2; ctx.beginPath(); for (const x of [-0.5, 0.5]) { const a = sol3(S - 1.65, x), b = sol3(S + 0.9, x); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } } ctx.stroke(); }
    function arche(S, t, c) { const a = sol3(S, -4.5), b = sol3(S, 4.5); if (!a || !b || a[3] < 2.6 || b[3] < 2.2) return; if (Math.min(a[3], b[3]) < 5.6 && V0[0] < 1.05) return; const h = 3.6, ya = a[1] - h * a[2], yb = b[1] - h * b[2], ka = a[2], kb = b[2], al = V0[0] < 1.05 ? borne((Math.min(a[3], b[3]) - 5.6) / 1.4, 0, 1) : 1; ctx.globalAlpha = al; for (const q of [a, b]) { ctx.fillStyle = lin(ctx, q[0] - 0.2 * q[2], 0, q[0] + 0.2 * q[2], 0, [ton(c, 0.35), c, ton(c, -0.4)]); ctx.fillRect(q[0] - 0.2 * q[2], q[1] - h * q[2], 0.4 * q[2], h * q[2]); } const e = 1.05; poly(ctx, [a[0] - 0.2 * ka, ya, b[0] + 0.2 * kb, yb, b[0] + 0.2 * kb, yb + e * kb, a[0] - 0.2 * ka, ya + e * ka], c); poly(ctx, [a[0] - 0.2 * ka, ya, b[0] + 0.2 * kb, yb, b[0] + 0.2 * kb, yb + 0.14 * kb, a[0] - 0.2 * ka, ya + 0.14 * ka], ton(c, 0.4)); const w = Math.abs(b[0] - a[0]); if (w > 26) { ctx.save(); ctx.translate((a[0] + b[0]) / 2, (ya + yb) / 2 + e * (ka + kb) / 4 + 0.05 * ka); const an = Math.atan2(yb - ya, b[0] - a[0]); ctx.rotate(Math.abs(an) < 1.57 ? an : an + Math.PI); texte(ctx, t, 0, 0, Math.min(0.7 * (ka + kb) / 2, w * 1.3 / t.length), C); ctx.restore(); } ctx.globalAlpha = 1; }

    /* --- Les skieurs dans le monde --- */
    const poseDe = (tech, ph, v, bas) => { const m = Math.floor(ph), u = ph - m; return tech === "d" ? oeuf(Math.sin(ph * 6)) : tech === "v" ? virer(0) : tech === "s" ? (u < 0.42 ? melP(simultane(0), simultane(1), doux(u / 0.42)) : simultane(1, (u - 0.42) / 0.58)) : patine(u, m % 2 ? 1 : -1, { cote: tech === "p" ? 0 : 1, force: borne(v / 8, 0.5, 1) }); };
    function poser1(S, x, pose, q, o) { const p = Mo.W3(S, x), z = cam.prof(p[0], p[2]); if (z < 1.2 || !q.moi && z < 3 && V0[0] > 0.6) return null; const cap = lire(Tv, Tv.cap, S), cache = Mo.PS(S, x), dy = cache ? cache[1] - cam.P(p[0], p[1], p[2])[1] : 0; if (dy < -1.6 * cam.F / z) return null; return [z, () => { const a = Object.assign({ x: p[0], y: p[1], z: p[2], cap: cap + (o && o.vire || 0), pente: Math.atan(lire(Tv, Tv.p, S) * EX), pose, J: q.moi || z < 24 ? squelette(pose) : undefined, q, lum: -1, loin: Math.min(0.75, Mo.voile(z) * 0.85), vc: L0.brume[0], simple: !q.moi && (leger > 1 || z > 11), seuil: [24, 32, 46, 58][leger] }, o || {}); if (dy) { ctx.save(); ctx.translate(0, dy); } if (!(leger && z > 15)) ombreDe(ctx, cam, a, L0.ombre, rgba(L0.ombre[2], L0.ombre[3])); const r = athlete(ctx, cam, a); if (dy) ctx.restore(); if (o && o.apres && r) o.apres(r, a, dy); }]; }
    // La pose que le corps vise, h secondes plus tard ; son nom ; et sa raideur : à quelle vitesse le corps y va (1/s).
    function vise1(h) {
      const t1 = s.tPush + h, w = calme ? 0 : 1; if (s.phase === "feux") return [pret(w * Math.sin((tv + h) * 3)), "pret", 9];
      if (s.phase === "fin") return s.arrivee ? tv - photoT < 0.7 ? [fente, "fente", 14] : s.reussi ? [gagne(w * Math.sin((tv + h) * 6)), "fin", 8] : [pret(0), "fini", 7] : [s.st && s.elimine ? epaule(0) : pret(0), "fini", 7];
      // Le pas de tir : on prend la carabine en finissant de glisser, on se couche ou l'on se campe ; après, l'inverse.
      const bas = finDe(s) === "c"; if (s.phase === "pose") { const u = REG.pose - s.minuteur; return bas ? u < 0.2 ? [prend, "prend", 13] : u < 0.42 ? [genou, "genou", 13] : [couche(w * Math.sin((tv + h) * 2)), "couche", 12] : u < 0.3 ? [prend, "prend", 13] : [epaule(w * Math.sin((tv + h) * 2)), "epaule", 11]; }
      if (s.phase === "releve") { const u = LEVE - s.minuteur; return bas ? u < 0.06 ? [couche(0), "couche", 12] : u < 0.3 ? [Object.assign({}, genou, { fu: 0.7 }), "genou", 14] : [Object.assign({}, pret(0), { fu: 0.1 }), "debout", 13] : u < 0.06 ? [epaule(0), "epaule", 11] : u < 0.3 ? [Object.assign({}, prend, { fu: 0.45 }), "range", 12] : [pret(0), "debout", 12]; }
      if (s.phase !== "ski") return [pret(0), "pret", 9]; if (s.freine && t1 > 0.3) return s.v < 3.4 ? [prend, "prend", 10] : [freine, "freine", 10];
      if (s.choc > 0) return s.choc > 0.45 ? [tombe, "tombe", 13] : [pret(0), "remonte", 10]; if (s.jete && tv - jeteV < 0.6) return [fente, "fente", 17]; if (s.oeuf || s.tech === "d" && !s.oeuf && s.tenuR > 0) return [oeuf(w * Math.sin((tv + h) * 11)), "oeuf", 13];
      if (s.tech === "v") return [virer(borne(-s.vx * 0.3 - lire(Tv, Tv.k, s.d) * 9, -1, 1)), "v", 11]; if (s.tech === "d") return [virer(0), "debout", 11];
      if (s.charge !== null) return [simultane(borne((s.charge + h) / (TECH.s.T * 0.95 * s.tempo), 0, 1)), "charge", 13];
      const f = 0.6 + 0.13 * s.pal, T1 = s.tech === "s" ? 0.8 : Math.max(0.4, s.per * 1.02), u = borne(t1 / T1, 0, 1), p = s.tPush > 8 ? pret(0) : s.tech === "s" ? simultane(0, u) : patine(u, s.bras, { cote: s.tech === "p" ? 0 : 1, force: s.q >= 1 ? f + 0.2 : 0.45, sans: s.tech === "x" && !s.temps });
      // Le doigt tarde : la glisse se prolonge, le corps respire et flotte sur ses skis au lieu de se figer.
      const r = Math.max(0, t1 - T1); if (r && w) { const g = 1 - Math.exp(-r * 2.2), o = Math.sin(r * 3.1), q = -s.bras * g; p.py += g * (0.018 * o - 0.02); p.dos += g * (0.05 + 0.035 * Math.sin(r * 3.1 + 0.7)); p.px += q * 0.022 * o; p.roulis += q * 0.035 * o; p.tourne += q * 0.05 * Math.sin(r * 2.2); for (const m of p.m) { m[1] += g * (0.03 * Math.sin(r * 3.1 + 1) - 0.05); m[2] += g * (0.05 * Math.sin(r * 2.4) - 0.06); } }
      return [p, (s.tech === "s" ? "lache" : "pat") + s.coup + s.tech + (s.tPush > 8 ? "" : "."), s.tech === "s" ? 17 : 15];
    }
    // Le corps suit : quand la pose visée change, l'écart qu'elle crée est repris avec la vitesse du moment, puis s'efface comme un ressort amorti. Rien ne saute, et un appui en avance ou en retard ne coupe pas le geste.
    // Le regard et le buste partent d'abord, la carabine en dernier.
    let vX = null, vV, vE, vF, vT = null, cleP = "", raide = 12, elanX = 0, elanV = 0; const VITE = Array(29).fill(1); for (const i of [3, 5, 24]) VITE[i] = 1.3; VITE[25] = 0.75; const plantes = [null, null], suit = [[0, 0, 0], [0, 0, 0]], suitV = [[0, 0, 0], [0, 0, 0]], carre = [0, 0], coudes = [null, null]; let equipe = 0, coupP = -1;
    const amorti = (e, v, w, dt) => { const j = (v + w * e) * dt, x = Math.exp(-w * dt); return [(e + j) * x, (v - w * j) * x]; };
    function poserCorps(p) { vX = aplat(p); vV = vX.map(() => 0); vE = vX.map(() => 0); vF = vX.map(() => 0); vT = vX; plantes[0] = plantes[1] = null; for (const q of [...suit, ...suitV]) q.fill(0); }
    function maPose(dt) {
      if (!(dt > 0)) dt = 1 / 240; if (equipe !== s.equipier) { equipe = s.equipier; poserCorps(pret(0)); cleP = ""; }
      const [p, k, w] = vise1(0), t = aplat(p), n = t.length; if (!vX) { poserCorps(p); cleP = k; }
      if (k !== cleP) { const h = 1 / 60, t2 = aplat(vise1(h)[0]); for (let i = 0; i < n; i++) { vE[i] = vX[i] + vV[i] * dt - t[i]; vF[i] = vV[i] - (t2[i] - t[i]) / h; } cleP = k; raide = w; }
      else for (let i = 0; i < n; i++) { const d = t[i] - vT[i], m = 7 * dt; if (Math.abs(d) > m) vE[i] -= d - Math.sign(d) * m; [vE[i], vF[i]] = amorti(vE[i], vF[i], raide * VITE[i], dt); }
      const x = t.map((v, i) => v + vE[i]); if (x[7] < 0) x[7] = 0; if (x[11] < 0) x[11] = 0; for (const i of [20, 21, 26, 27, 28]) x[i] = borne(x[i], 0, 1);
      // Le corps passe d'un ski sur l'autre : toute la silhouette serpente un peu.
      const ski = s.phase === "ski" && s.choc <= 0, pas1 = ski && "pcx".includes(s.tech) && !s.oeuf && s.tPush < 8, avX = elanX; [elanX, elanV] = (() => { const but = pas1 && !calme ? -s.bras * (0.17 + 0.03 * s.pal) : 0, [e, v] = amorti(elanX - but, elanV, 5.2, dt); return [e + but, v]; })();
      // Les bâtons : plantés, leur pointe reste où elle est dans la neige et c'est la main qui recule ; trop loin derrière, ils se lèvent.
      const v = vit(s), pointe = [null, null], arme1 = ski && !s.oeuf && s.charge === null && (s.tech === "s" || pas1 && !(s.tech === "x" && !s.temps));
      for (const i of [0, 1]) {
        const z = 16 + 3 * i, sg = i ? 1 : -1, L = OS.baton; let q = plantes[i]; const corpsB = { py: x[1], pz: x[2], dos: x[3], ab: [x[22]] }, porte = h => Math.sqrt(Math.max(0.01, L * L - h * h - 0.01)), h0 = passeBas(corpsB, x.slice(z - 2, z + 1)), por = porte(h0), fait = !q && coupP === s.coup;
        if (!q && arme1 && !fait && s.tPush < 0.22 && h0 < 1.4 && x[20 + i] > 0.7 && x[z] - por > -0.75) q = plantes[i] = { z: x[z] - por, x: x[z - 2] + sg * 0.1, t: 0 };
        if (q) {
          q.t += dt; q.z -= v * dt * doux(q.t / 0.1); // La hauteur et le recul de la main se tiennent : on cherche le point où le bâton a sa longueur sans que la main traverse l'épaule.
          let ha = 0.4, hb = 1.45; for (let n1 = 0; n1 < 14; n1++) { const m = (ha + hb) / 2; if (passeBas(corpsB, [0, x[z - 1], q.z + porte(m)]) > m) ha = m; else hb = m; } const h = (ha + hb) / 2, but = q.z + porte(h), sy = x[1] + Math.cos(x[3]) * 0.465, sz = x[2] + Math.sin(x[3]) * 0.465;
          if (!arme1 || coupP !== s.coup && q.t > 0.05 && q.c !== undefined && q.c !== s.coup || q.t > 0.5 || but < x[2] - 0.42 || but > sz + 0.55 || Math.hypot(h - sy, but - sz, 0.1) > 0.6) { const c = pointeDe([x[z - 2], h0, x[z]], x[20 + i], x[22 + i], sg); suit[i] = [q.x - c[0], 0 - c[1], q.z - c[2]]; suitV[i] = [0, 0, -v * 0.5]; plantes[i] = null; }
          else { if (q.c === undefined) q.c = s.coup; vF[z] = (but - vX[z]) / dt - (t[z] - vT[z]) / dt; vF[z] = borne(vF[z], -9, 9); vE[z] = but - t[z]; x[z] = but; pointe[i] = [q.x, 0, q.z]; }
        }
        if (!plantes[i]) for (let a = 0; a < 3; a++) [suit[i][a], suitV[i][a]] = amorti(suit[i][a], suitV[i][a], 13, dt);
      }
      if (arme1 && s.tPush > 0.22 || plantes[0] || plantes[1]) coupP = s.coup;
      // Un ski à plat glisse dans son axe : son cap est celui de sa route, sans dérapage.
      const o = relief(x); for (const i of [0, 1]) { const a = 6 + 4 * i, pose1 = ski && "pcxs".includes(s.tech) && x[a + 1] < 0.02 && v > 1.5; carre[i] = borne(carre[i] + (pose1 ? dt : -dt) * 9, 0, 1); const lat = (x[a] - vX[a] + elanX - avX) / dt, av = Math.max(2, v + (x[a + 2] - vX[a + 2]) / dt); if (carre[i]) o.f[i][3] = mel(x[a + 3], borne(Math.atan2(lat, av), -0.6, 0.6), doux(carre[i])); }
      for (let i = 0; i < n; i++) vV[i] = (x[i] - vX[i]) / dt; vX = x; vT = t; o.pointe = pointe; o.suit = suit; o.coude = coudes; o.pasC = 11 * dt; return o;
    }
    const LEVE = 0.56;   // le dernier instant du relevé : on revoit le skieur, il se lève et range sa carabine
    let photoT = -9, jeteV = -9, dernierMoi = null;
    function acteurs(dt) {
      const L1 = [], t = moment(s), S0 = dVue(), parti = s.phase !== "feux"; NOMS.length = 0;
      if (s.pen <= 0) for (const r of s.riv) { const q = parti ? vuRival(s, r) : T.genre === "groupe" || r.lievre ? { L: 0, d: r.lievre ? 1.6 : -1.5 + (r.i % 3) * 1.6, etat: "attend" } : null; if (!q || q.L !== s.L || q.etat === "tir" || q.etat === "sorti" || q.etat === "anneau" || q.etat === "attend" && parti || q.etat === "fini" && !s.arrivee) continue; const d = q.etat === "fini" ? Tv.L + 6 + r.i * 1.3 : q.d; if (d < S0 - 26 || d > S0 + 110 || Math.abs(d - S0) < 0.01) continue; let x = q.etat === "fini" ? -2.6 + (r.i % 3) : xRival(s, r, Tv, d); const k = Tv.sec[secA(Tv, d)].k, ph = d / (k === "c" || k === "x" ? 3 : k === "s" ? 8 : 5.2) + r.i * 0.37; const dz = d - S0; if (parti && s.phase === "ski" && dz < 1.6 && dz > -6 && q.etat === "ski") { const but = Math.max(-3.5, s.x - 1.75), w = doux((1.6 - dz) / 1.6); if (x > but) x = mel(x, but, w); } if ((s.phase === "pose" || s.phase === "releve" || s.freine) && Math.abs(dz) < 7) x = mel(Math.max(x, 2.5), x, doux((Math.abs(dz) - 4) / 3)); const a = poser1(d, x, !parti ? pret(Math.sin(tv * 3 + r.i)) : q.etat === "fini" ? gagne(calme ? 0 : Math.sin(tv * 5 + r.i)) : poseDe(k, ph, q.v ? 1 / Math.max(0.05, q.v * r.f) : 6), Object.assign({ num: r.i || 1 }, r), { apres: (m, o, dy) => NOMS.push([r, m, d - S0, dy]) }); if (a) L1.push(a); }
      // Au tour de pénalité, d'autres fautifs tournent aussi.
      if (s.pen <= 0 && finDe(s) === "r" && Tv.L - s.d < 60) { const a = poser1(Tv.L + 1.2, 0.9, pret(calme ? 0 : Math.sin(tv * 4)), s.equipier ? moi : moi2, { sansArme: 0 }); if (a) L1.push(a); }
      { const o = suite(s); void o; for (const [i, e] of Tv.anneau ? [] : Tv.sec.entries()) { if (!i || e.a < S0 - 14 || e.a > S0 + 70) continue; const p = Mo.PS(e.a, -4.9); if (!p || p[3] < 2) continue; L1.push([p[3], () => { const E = panneauDe(e.k, SIGT[e.k], COULT[e.k]), k = p[2]; ctx.drawImage(E.c, p[0] - E.l * k / 2, p[1] - E.h * k, E.l * k, E.h * k); }]); } }
      if (!Tv.anneau) { const f = finDe(s), rear = V0[0] < 1.05 || V0[0] > 2; const bout1 = (S, t1, c) => { const p = Mo.PS(S, 0); if (p && p[3] > 1.5 && S > S0 - 12 && S < S0 + 100) L1.push([p[3] + 0.6, () => { if (rear) arche(S, t1, c); }]); }; if (s.L === 0) bout1(0.4, "DÉPART", "#5B3FB0"); if (f === "a") bout1(Tv.L, "ARRIVÉE", "#D9622B"); else if (f === "r") bout1(Tv.L, "RELAIS", "#2F78C4"); else bout1(Tv.L - 1, "PAS DE TIR", "#2F8A6A"); }
      const lean = s.tech === "v" && s.phase === "ski" ? borne(lire(Tv, Tv.k, s.d) * s.v * s.v * 0.05 + s.vx * 0.05, -0.42, 0.42) : 0, tomb = s.choc > 0 ? 1.35 * Math.sin(Math.min(1, (REG.chute - s.choc) * 5) * 1.57) * (s.choc < 0.25 ? s.choc / 0.25 : 1) * -Math.sign(s.x || 1) : 0; penche += (lean + tomb - penche) * Math.min(1, (tomb ? 14 : 8) * dt);
      const corps1 = maPose(dt), a = poser1(S0, s.x + elanX, corps1, s.equipier % 2 ? moi2 : moi, { penche, vire: s.tech === "v" ? borne(Math.atan2(s.vx, Math.max(4, s.v)) * 0.8, -0.5, 0.5) : 0, apres: (m, o, dy) => { dernierMoi = m; tracer(m, o); corps = [m.tete ? m.tete[0] : 180, m.tete ? m.tete[1] + dy : 260, m.pied[0], m.pied[1] + dy, m.k]; s.cadrage = corps; } }); if (a) L1.push(a); return L1;
    }
    let vueTir = 0, apres = 0, vFin = 0; const dVue = () => dIci(s) + apres;   // passé la ligne, il file encore un peu
    let penche = 0, corps = [170, 260, 170, 400, 90]; const NOMS = [];
    // Les skis laissent leur trace ; au palier, elle s'allume à sa couleur.
    function tracer(m, o) { if (s.phase !== "ski" || tv - tracer.t < 0.03) return; tracer.t = tv; for (const i of [0, 1]) { const f = o.pose.f[i], p = m.M([m.j.pi[i][0], 0.01, m.j.pi[i][2] - 0.2], 1); TRACES[i].push(f[1] < 0.03 && s.v > 1.5 ? [p[0], p[1], p[2], tv, s.pal] : null); if (TRACES[i].length > 46) TRACES[i].shift(); } } tracer.t = -9;
    function sillage() {
      const co = s.pal && s.phase === "ski" ? PALIERS[s.pal].c : null, trait1 = (tr, age, w, c, a) => { ctx.strokeStyle = c; ctx.globalAlpha = a; ctx.lineCap = "butt"; ctx.lineJoin = "round"; ctx.beginPath(); let on = false, k = 0; for (const p of tr) { const q = p && tv - p[3] < age && cam.P(p[0], p[1], p[2]); if (!q || q[3] < 1) { on = false; continue; } on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true; k = q[2]; } ctx.lineWidth = Math.max(1.6, w * (k || 60)); ctx.stroke(); };
      for (const tr of TRACES) { trait1(tr, 9, 0.09, L0.piste[1], 1); trait1(tr, 9, 0.03, L0.neige[3], 0.5); if (co) { trait1(tr, 0.8, 0.09, co, 0.18); trait1(tr, 0.5, 0.08, co, 0.3); trait1(tr, 0.28, 0.07, co, 0.75); trait1(tr, 0.16, 0.03, "#FFFFFF", 0.8); } } ctx.globalAlpha = 1; ctx.lineCap = "round";
    }
    // La trace à suivre dans un virage : un ruban clair, vert quand les skis y sont.
    function trace1() { const v = s.tech === "v" ? secteur(s) : suite(s) && suite(s).k === "v" ? suite(s) : null; if (!v || Tv.anneau || v.a - s.d > 34) return; const la = REG.largeT * mel(1, 0.85, Math.min(1, n / 12)), a = Math.max(s.d - 1.5, v.a), G1 = [], D1 = []; for (let S = a; S <= v.b; S += 1.3) { const x = lire(Tv, Tv.tr, S), p = sol3(S, x - la * 0.8), q = sol3(S, x + la * 0.8); if (!p || !q || p[3] < 1.1) continue; G1.push(p); D1.unshift(q); } if (G1.length < 2) return; const on = s.tech === "v" && s.dansTrace, L2 = G1.concat(D1).flatMap(p => [p[0], p[1]]); ctx.globalAlpha = 0.5; poly(ctx, L2, on ? "#5CF0A0" : "#FFE27A"); ctx.globalAlpha = 1; for (const Q of [G1, D1]) ligne(ctx, Q, on ? "#1FA564" : "#E09A1E", 2.6);
      for (let S = Math.ceil(a / 5) * 5; S < v.b; S += 5) { const x = lire(Tv, Tv.tr, S), p = sol3(S, x - 0.26), q = sol3(S + 0.8, x + 0), r = sol3(S, x + 0.26); if (p && q && r && p[3] > 1.5 && p[3] < 34) ligne(ctx, [p, q, r], on ? "#0F7A48" : "#B8741A", Math.max(1.4, 0.07 * p[2])); } }
    // La neige projetée par les carres et les bâtons : des grains dans le monde, clairs et bleutés.
    const GRAINS = [], semer = (nb, x, y, z, vx, vy, vz, e, t) => { if (calme) return; for (let i = 0; i < nb && GRAINS.length < (leger ? 50 : 110); i++) GRAINS.push({ x: x + (Math.random() - 0.5) * 0.2, y: y + 0.03, z: z + (Math.random() - 0.5) * 0.2, vx: vx + (Math.random() - 0.5) * e, vy: vy * (0.4 + Math.random() * 0.9), vz: vz + (Math.random() - 0.5) * e, t: 0, d: t * (0.6 + 0.7 * Math.random()), r: 0.022 + 0.06 * Math.random() * Math.random() }); };
    function gerbe(q) { if (!dernierMoi || calme) return; const i = s.bras > 0 ? 1 : 0, p = dernierMoi.M([dernierMoi.j.pi[i][0], 0, dernierMoi.j.pi[i][2]], 1), c = camS, sg = s.bras, v = s.v * 0.35, nb = Math.round((q >= 1 ? 15 : 6) * (1 + 0.35 * s.pal)); semer(nb, p[0], p[1], p[2], Math.sin(c) * v + Math.cos(c) * sg * 1.6, 1.9 + 0.3 * s.pal, Math.cos(c) * v - Math.sin(c) * sg * 1.6, 1.8, 0.55); for (const m of [0, 1]) { const b = dernierMoi.M(dernierMoi.j.po[m], 1); semer(3, b[0], p[1], b[2], 0, 1.1, 0, 1, 0.35); } }
    function grains(dt) { for (const [c, k] of [[L0.neige[3], 1], ["#FFFFFF", 0]]) { ctx.fillStyle = c; ctx.beginPath(); for (const p of GRAINS) { const q = cam.P(p.x, p.y, p.z); if (!q || q[3] < 1.6) continue; const r = borne(p.r * q[2] * (1 - 0.6 * p.t / p.d), 0.8, 7), X = q[0] + k * r * 0.22, Yy = q[1] + k * r * 0.42; ctx.moveTo(X + r, Yy); ctx.arc(X, Yy, r, 0, 6.3); } ctx.fill(); } for (let i = GRAINS.length - 1; i >= 0; i--) { const p = GRAINS[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 6 * dt; if (p.t > p.d) GRAINS.splice(i, 1); } }
    // Le temps qu'il fait, et la vitesse : flocons, poudre soulevée, nappes de brume, traits d'air aux paliers.
    function meteo() {
      const lat = -Math.sin(V0[0]) * vit(s), nb = neigeC ? leger > 1 ? 34 : 74 : L0.poudre || L0.brille ? 22 : 0; if (nb && !calme) { ctx.fillStyle = L0.nuit ? "rgba(226,234,255,.85)" : "rgba(255,255,255,.92)"; ctx.beginPath(); for (let i = 0; i < nb; i++) { const p = 0.35 + 0.9 * sort(i * 5), x = ((sort(i * 3) * 420 + lat * 26 * p * tv * 0.35 + 14 * Math.sin(tv * 0.9 + i)) % 420 + 420) % 420 - 30, y = ((sort(i * 7) * 600 + (neigeC ? 62 : 20) * p * tv) % 600); const r = (neigeC ? 1.1 : 0.7) + 1.5 * p * sort(i); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.3); } ctx.fill(); }
      if (L0.nappes) for (let i = 0; i < 5; i++) { const x = ((i * 137 + (calme ? 0 : tv * (9 + 5 * i)) + lat * tv * 2) % 620 + 620) % 620 - 130, y = 196 + i * 27; ctx.globalAlpha = 0.34; ctx.drawImage(halo("#F3F6F9"), x - 170, y - 40, 340, 80); ctx.globalAlpha = 1; }
      const f = s.phase === "ski" ? borne((vit(s) - 8) / 5, 0, 1) * 0.5 + (s.pal > 1 ? 0.18 * s.pal : 0) : 0; if (f > 0.08 && !calme && leger < 2) { const pr = Math.sin(borne(V0[0], 0, 1.57)), c = s.pal > 1 ? PALIERS[s.pal].c : "#FFFFFF"; ctx.strokeStyle = rgba(c, borne(0.5 * f, 0, 0.6)); ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 11; i++) { const u = (sort(i) + tv * (1.3 + 0.6 * sort(i * 3))) % 1, y = 90 + 380 * sort(i * 7); if (pr > 0.5) { const x = W + 60 - (W + 160) * u, l = 34 + 46 * f; ctx.moveTo(x, y); ctx.lineTo(x + l, y - 3 * (1 - pr)); } else { const a = i * 0.571 + 0.3, r = 130 + 200 * u; ctx.moveTo(180 + Math.cos(a) * r, 270 + Math.sin(a) * r); ctx.lineTo(180 + Math.cos(a) * (r + 20 + 34 * f), 270 + Math.sin(a) * (r + 20 + 34 * f)); } } ctx.stroke(); }
    }
    function piste1(dt) {
      monter1(); if (s.phase === "fin" && s.arrivee) { apres += vFin * dt; vFin *= Math.exp(-1.5 * dt); } else vFin = vit(s); camera(dt); const d = dVue(), dos = 1 - doux((Math.abs(V0[0]) - 0.35) / 0.4); Mo.fond(ctx); Mo.sol(ctx, d, { dos, sobre: leger, y0: cam.y - V0[2], trace: s.tech === "v" }); Mo.lumieres(ctx, d);
      if (!Tv.anneau && "cd".includes(finDe(s)) && Tv.L - d < 40) tapis3(); if (!Tv.anneau) { if (s.L === 0 && d < 20) damier(0.4, "#5B3FB0"); if (finDe(s) === "a") damier(Tv.L, N); else if (finDe(s) === "r") damier(Tv.L, "#2F78C4"); } trace1(); sillage(); const p = Mo.W3(d, s.x), zJ = cam.prof(p[0], p[2]); Mo.objets(ctx, d, zJ, acteurs(dt), { profil: V0[0] > 0.45, leger: leger > 0 }); grains(dt); noms(); meteo();
      if (L0.nuit) { ctx.fillStyle = "rgba(8,4,44,.16)"; ctx.fillRect(0, 0, W, H); }
    }
    // Un seul nom à la fois : le rival à battre, ou le plus proche.
    function noms() { if (clos || s.phase === "feux" && geste1) return; const v = vise(), L1 = NOMS.filter(q => q[2] > -5 && q[2] < 30).sort((a, b) => (b[0] === v) * 9 - (a[0] === v) * 9 + Math.abs(a[2]) - Math.abs(b[2])); let x0 = -999; for (const [r, m, dz, dy] of L1.slice(0, 2)) { if (!m.tete) continue; const x = m.tete[0], y = m.tete[1] + dy - 0.42 * m.k - 9; if (x < 26 || x > W - 26 || y < HB + 34 || Math.abs(x - x0) < 70 || Math.hypot(x - corps[0], (y - corps[1] + 24) * 1.4) < 78 || ENVOLS.some(o => Math.abs(x - o.x) < 100 && Math.abs(y - o.y + 20) < 60)) continue; x0 = x; etiq(ctx, r.nom, x, y, 10.5, r === v ? N : C, r === v ? Y : "rgba(38,7,109,.82)"); } }

    /* --- Le pas de tir --- */
    let camU = -12, camW = 0, oeX = 180, oeY = 232, retourne = [], eclat = null, ouvert = 0, cinq = -9, ancre = { x: 180, y: 232, r: 80 }, battT = -9;
    const couloirDe = r => [1, -1, 2, -2, 3, -3, 4][(r.i - 1) % 7] || 1, COUL = 5 + (n * 3) % 9;
    const volet = i => { const u = (tv - (retourne[i] || -9)) / 0.16; return u >= 2.6 ? 1 : u < 1 ? Math.max(0.001, u * u) : calme ? 1 : 1 - 0.32 * Math.abs(Math.sin((u - 1) * 1.963)) * (1 - (u - 1) / 1.6) - 0.001; };   // le volet bascule, claque, rebondit une fois et se cale
    function scene(dt) {
      const vide = { A: { x: -30, y: 10 }, R: { x: -30, y: 14 }, res: [null, null, null, null, null], r: 3.4, k: "c", vent: 0, idee: "", traces: [], voile: 0, damp: 0, ta: 0, tirs: 0, max: 5, pioche: 0, cfg: REG.tir.c, tient: 3, tt: 9 }, q = s.st || vide, r = q.r, debout = q.k === "d", YB = debout ? 244 : 228; camU += (q.A.x * 0.5 - camU) * Math.min(1, 7 * dt); camW += (q.A.y * 0.4 - camW) * Math.min(1, 7 * dt);
      const ba = tv - (s.coupT || -9), sec = calme ? 0 : ba < 0.3 ? 5 * Math.exp(-ba / 0.06) * Math.cos(ba * 40) : 0, cx = -camU * UP, cy = -camW * UP, X = u => 180 + u * UP + cx, Yy = u => YB + u * UP + cy, F1 = champ(T.lieu, debout, YB); ctx.save(); ctx.translate(180, YB); ctx.scale(ZT, ZT); ctx.translate(-180, -YB); ctx.translate(0, cy + sec);
      rec(ctx, -60, -110, W + 120, 150, L0.ciel[0]); ctx.drawImage(F1.a, 180 + cx * 0.72 - F1.l / 2, 0, F1.l, H); ctx.drawImage(F1.b, 180 + cx - F1.l / 2, 0, F1.l, H); rec(ctx, -60, H - 2, W + 120, 180, L0.neige[1]);
      // Les couloirs : jalons rouges et bleus, qui filent vers nous.
      const y0 = YB + 78, yh = debout ? y0 - 118 : y0 - 40; for (let c = -1; c < 3; c++) { const xb = 180 + cx + (c - 0.5) * 356, kf = (H - yh) / (y0 + 8 - yh); for (let i = 0; i < 5; i++) { const u = i / 5, k = 1 + (kf - 1) * u * u, x = 180 + (xb - 180) * k, y = y0 + 8 + (H - y0 - 8) * u * u, h = 16 * Math.min(k, 5); if (x < -50 || x > W + 50) continue; ligne(ctx, [[x, y], [x, y - h]], i % 2 ? "#2B6FD0" : R, 2.4 * k, N); rec(ctx, x - 1.2 * k, y - h, 2.4 * k, h * 0.28, C); } }
      // Les voisins : leurs caissons, dont les volets basculent à mesure qu'ils tirent.
      for (const c of [-1, 1]) { const x = 180 + cx + c * 356; if (x < -215 || x > W + 215) continue; const v = enCourse(s).find(v => couloirDe(v) === c); let res = [0, 0, 0, 0, 0]; if (v) { const p = vuRival(s, v), e = v.etapes[Math.min(s.L, v.etapes.length - 1)], fait = p.L > s.L || p.etat === "anneau" && p.L === s.L ? 5 : p.etat === "tir" && p.L === s.L ? Math.floor(p.u * 5.6) : 0; res = res.map((_, i) => i < fait && e.e.res[i]); } caisson(ctx, L0, x, YB, 1, res, r, 0, 0, COUL + c); }
      if (T.vent) for (const a of [-30, 30]) fanionDe(ctx, 180 + a * UP + cx, YB - 48, 0.86, q.vent, calme ? 0 : tv * (3 + Math.abs(q.vent)));
      caisson(ctx, L0, 180 + cx, YB, 1, q.res, r, volet, decoDe(q), q.duel ? 0 : COUL);
      // Les ratés : un impact dans le caisson, ou un trou dans la neige.
      for (const p of q.traces) { const x = 180 + p.x * UP + cx, y = YB + p.y * UP, dans = Math.abs(p.x) < 52 && Math.abs(p.y) < 13; if (dans) { for (let i = 0; i < 6; i++) { const a = i * 1.05 + p.x, l = 6 + (i * 5 % 4); ligne(ctx, [[x + Math.cos(a) * 3, y + Math.sin(a) * 3], [x + Math.cos(a) * l, y + Math.sin(a) * l]], "rgba(40,42,60,.75)", 1.3); } rond(ctx, x, y, 4, "#2A2C3A", "#8A8FA6", 1.6); } else { ctx.fillStyle = L0.neige[3]; ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0, 0, 6.3); ctx.fill(); rond(ctx, x, y, 2.6, "rgba(38,30,80,.7)"); } }
      if (L0.nuit) for (const c of [-1, 1]) { const x = 180 + cx + c * 190; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5; poly(ctx, [x - 8, 70, x + 8, 70, 180 + cx + 170, YB + 82, 180 + cx - 170, YB + 82], lin(ctx, x, 70, 180 + cx, YB + 30, ["rgba(255,244,206,.5)", "rgba(255,244,206,.06)", "rgba(255,244,206,0)"])); ctx.restore(); rec(ctx, x - 2.5, 72, 5, YB - 20, "#3A3480"); lueur(ctx, x, 72, 60, "#FFF6D6", 0.85); rond(ctx, x, 72, 8, "#FFFBE6", N, 2); }
      // Le brouillard passe en nappes devant les cibles.
      if (q.voile > 0.02 || T.brume) { for (let i = 0; i < 6; i++) { const x = 180 + cx * 0.6 + ((i * 97 + tv * (calme ? 3 : 16)) % 620) - 310, y = YB - 30 + (i % 3) * 34; ctx.globalAlpha = 0.25 + 0.66 * q.voile; ctx.drawImage(halo("#EFF3F7"), x - 150, y - 110, 300, 220); } ctx.globalAlpha = 1; ctx.fillStyle = rgba(L0.brume[0], 0.12 + 0.66 * q.voile); ctx.fillRect(-60, -60, W + 120, 520); }
      if (eclat && tv - eclat.t < 0.6) { const u = (tv - eclat.t) / 0.6, x = 180 + eclat.x * UP + cx, y = YB + eclat.y * UP; if (!calme) { lueur(ctx, x, y, 26 + 60 * u, eclat.or ? "#FFCE5A" : eclat.ok ? "#FFFFFF" : "#FF966E", (1 - u) * 0.7); if (!eclat.ok) for (let i = 0; i < 8; i++) { const a = i * 0.785, d = 6 + 26 * doux(u); rond(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d + 22 * u * u, 2.6, "rgba(255,255,255," + (1 - u) + ")"); } } }
      ctx.restore(); if (neigeC && !calme) { ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); for (let i = 0; i < 50; i++) { const p = 0.35 + 0.9 * sort(i * 5), x = ((sort(i * 3) * 420 + (q.vent || 0) * 5 * tv + 14 * Math.sin(tv * 0.9 + i)) % 420 + 420) % 420 - 30, y = (sort(i * 7) * 600 + 60 * p * tv) % 600, d = 1 + 1.6 * p * sort(i); ctx.moveTo(x + d, y); ctx.arc(x, y, d, 0, 6.3); } ctx.fill(); }
      // Le souffle : une buée monte à chaque expiration ; retenu, elle s'arrête.
      if (!calme && !q.clos && s.st) { const ph = ((q.phb / 6.2832) % 1 + 1) % 1, f = 1 - q.damp; for (let i = 0; i < 5; i++) { const u = (ph * 1.0 + i * 0.09) % 1, a = 0.34 * f * Math.sin(Math.PI * u); if (a > 0.02) rond(ctx, 64 + 30 * u + i * 9 + (q.vent || 0) * 5 * u, 520 - 100 * u - i * 6, 9 + 24 * u, "rgba(255,255,255," + a + ")"); } }
      // Au premier plan : le tapis, la carabine et l'œilleton. Ils montent à l'installation et redescendent au départ.
      const monte = q.clos ? 1 - doux((s.minuteur - LEVE) / 0.24) : 1 - doux(q.tt / 0.4), rx = 180 + (X(q.R.x) - 180) * ZT, ry = YB + (Yy(q.R.y) - YB) * ZT - (calme || ba > 0.6 ? 0 : 13 * Math.sin(Math.min(1, ba / 0.05) * 1.571) * Math.exp(-ba / 0.12)); tapis(cx, debout); arme(rx, ry + 340 * monte, q, debout, ba); if (monte < 0.98) { ctx.globalAlpha = 1 - monte; visee(rx, ry, q, debout, dt); ctx.globalAlpha = 1; } if (q.duel && s.st) voisin(180, q.duel, r);
    }
    // Le tapis de tir et, devant, le bourrelet de neige.
    function tapis(cx, debout) {
      const y = debout ? 556 : 520, x = 180 + cx * 0.6, v = L0.nuit ? -0.45 : 0; ctx.fillStyle = L0.neige[2]; ctx.beginPath(); ctx.moveTo(x - 190, y + 8); for (let i = 0; i < 10; i++) ctx.quadraticCurveTo(x - 190 + (i + 0.5) * 38, y - 12 - (i * 5 % 5), x - 190 + (i + 1) * 38, y - 1); ctx.lineTo(x + 190, y + 10); ctx.fill(); ctx.fillStyle = L0.neige[0]; ctx.beginPath(); ctx.moveTo(x - 190, y + 2); for (let i = 0; i < 10; i++) ctx.quadraticCurveTo(x - 190 + (i + 0.5) * 38, y - 13 - (i * 5 % 5), x - 190 + (i + 1) * 38, y - 4); ctx.lineTo(x + 190, y + 2); ctx.fill();
      poly(ctx, [x - 140, y, x + 140, y, x + 250, H + 4, x - 250, H + 4], lin(ctx, 0, y, 0, H, [ton(G, v), ton(G, v - 0.28)])); ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = -4; i < 5; i++) { ctx.moveTo(x + i * 31, y); ctx.lineTo(x + i * 56, H); } ctx.stroke(); ligne(ctx, [[x - 130, y + 7], [x + 130, y + 7]], "rgba(255,251,242,.7)", 3);
      const nb = s.st ? s.st.tirs - (tv - (s.coupT || -9) < 0.85 ? 1 : 0) : 0; for (let i = 0; i < nb; i++) { const X = x + 62 + (i * 37 % 64), Y1 = y + 22 + (i * 23 % 40); ctx.save(); ctx.translate(X, Y1); ctx.rotate(1.1 + i * 1.9); rec(ctx, -3, -6, 8, 17, "rgba(10,30,20,.35)"); ctx.fillStyle = "#E2B04A"; ctx.strokeStyle = NOIR; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-3.4, -8, 6.8, 16, 1.6); ctx.fill(); ctx.stroke(); rec(ctx, -1.6, -6, 1.6, 11, "rgba(255,255,255,.6)"); ctx.restore(); }
    }
    // La carabine, tenue à deux mains : la culasse tirée en arrière d'un geste entre deux tirs, l'étui qui saute, la fumée froide.
    function arme(rx, ry, q, debout, ba) {
      const tun = debout ? 40 : 25.5, dec = tun - 24, bx = 180 + (rx - 180) * 0.4, sh = (bx - rx) / 360, rec1 = calme ? 0 : ba < 0.5 ? 15 * Math.exp(-ba / 0.09) : 0, cab = calme ? 0 : ba < 0.5 ? -0.05 * Math.exp(-ba / 0.08) : 0, bl = ba > 0.1 && ba < 0.5 && !q.clos ? Math.sin(Math.PI * (ba - 0.1) / 0.4) : q.arme > 0 && q.tirs >= q.max && ba > 0.5 ? 0.6 : 0, coul = s.equipier % 2 ? moi2.a : moi.a; ctx.save(); ctx.transform(1, 0, sh + cab, 1, rx, ry + dec + rec1); ctx.scale(0.82, 1);
      const gant = (x, y, c, e, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a || 0); ctx.scale(c * e, e); ctx.fillStyle = lin(ctx, -26, -20, 26, 30, ["#6A6690", "#3A3560", "#221E40"]); ctx.strokeStyle = NOIR; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.roundRect(-26, -18, 44, 42, 16); ctx.fill(); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(4, -20 + i * 10.4, 25, 11, 5.4); ctx.fill(); ctx.stroke(); } rec(ctx, -23, -9, 5, 24, Y); ctx.restore(); };
      const manche = (x, y, x2, y2, l) => { const an = Math.atan2(y2 - y, x2 - x), nx = -Math.sin(an) * l / 2, ny = Math.cos(an) * l / 2, sg = ny < 0 ? 1 : -1; gaine(ctx, [x, y], [x2, y2], l * 0.46, l * 0.56); ctx.strokeStyle = N; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = lin(ctx, x + nx * sg, y + ny * sg, x - nx * sg, y - ny * sg, [ton(coul, 0.28), coul, coul, ton(coul, -0.4)]); ctx.fill(); const u = 0.2, X = mel(x, x2, u), Y1 = mel(y, y2, u); ctx.lineCap = "butt"; ctx.strokeStyle = Y; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X + nx * 0.94, Y1 + ny * 0.94); ctx.lineTo(X - nx * 0.94, Y1 - ny * 0.94); ctx.stroke(); };
      if (debout) manche(-14, 262, -70, 470, 54); else manche(-34, 262, -190, 400, 52); ctx.drawImage(carabine(debout), -CARL / 2, -50, CARL, CARH); gant(-30, 246, 1, 0.92, -0.15);
      // La culasse : une tige et sa boule, tirées vers nous par la main droite.
      const yc = 236 + 34 * bl; ligne(ctx, [[14, yc], [36, yc + 5]], "#9AA0B8", 5, NOIR); rond(ctx, 40, yc + 6, 7, "#3A3C4A", NOIR, 1.8); rond(ctx, 38, yc + 4, 2, "rgba(255,255,255,.6)"); const mx = mel(34, 56, Math.min(1, bl * 2.2)), my = mel(322, yc + 22, Math.min(1, bl * 2.2)); if (debout) manche(mx + 14, my + 12, 200, 380, 54); else manche(mx + 12, my + 16, 150, 480, 54); gant(mx, my, -1, 0.96, 0.25);
      // L'étui saute, tournoie, luit et retombe sur le tapis, où il reste.
      if (ba > 0.13 && ba < 0.9 && s.coupT) { const u = ba - 0.13, y = 236 - 300 * u + 900 * u * u; ctx.save(); ctx.translate(20 + 170 * u, y); ctx.rotate(u * 15); ctx.scale(1.25, 1.25); ctx.fillStyle = lin(ctx, -4, 0, 4, 0, ["#A8741E", "#FFE9A8", "#C98E2C"]); ctx.strokeStyle = NOIR; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(-4, -10, 8, 20, 2); ctx.fill(); ctx.stroke(); rec(ctx, -4.6, 7, 9.2, 3, "#7A5212"); ctx.restore(); }
      if (ba < 0.9 && s.coupT) for (let i = 0; i < 4; i++) { const u = ba / 0.9; rond(ctx, (i - 1.5) * 8 * (1 + u * 2) + (q.vent || 0) * 5 * u, 30 - 34 * u - i * 5 * u, 5 + 17 * u, "rgba(240,244,255," + 0.42 * (1 - u) + ")"); } ctx.restore();
    }
    // La visée : l'œilleton arrière n'est qu'un anneau fin et clair ; au centre le guidon et son anneau. Tout autour, le décor reste net et lumineux.
    function visee(rx, ry, q, debout, dt) {
      const k = Math.min(1, 9 * dt); oeX += (rx - oeX) * k; oeY += (ry - oeY) * k; const x = rx + (rx - oeX) * 0.5, y = ry + (ry - oeY) * 0.5, R1 = (debout ? 74 : 60) * (1 + (calme ? 0 : 0.035 * Math.sin(q.phb || 0) * (1 - q.damp))); rond(ctx, x, y, R1, null, "rgba(38,7,109,.34)", 7); rond(ctx, x, y, R1, null, "rgba(255,251,242,.96)", 3.4);
      const cal = q === s.st && anneauVert(s), tun = debout ? 40 : 25.5, ann = debout ? 29.5 : 15.5; rond(ctx, rx, ry, tun, null, N, 4.2); rond(ctx, rx, ry, tun - 1, null, "rgba(255,255,255,.5)", 1.2); for (const c of [-1, 1]) rec(ctx, rx + c * (tun + ann) / 2 - (tun - ann) / 2, ry - 1.2, tun - ann, 2.4, N); rec(ctx, rx - 1.8, ry + ann, 3.6, tun - ann, N); rond(ctx, rx, ry, ann, null, N, 5); rond(ctx, rx, ry, ann, null, cal ? TROIS[0] : C, 2.6);
      if (cal) for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; ligne(ctx, [[rx + Math.cos(a) * (tun + 6), ry + Math.sin(a) * (tun + 6)], [rx + Math.cos(a) * (tun + 13), ry + Math.sin(a) * (tun + 13)]], TROIS[0], 3.4, N); }
      ancre = { x, y, r: R1 }; if (!s.st || q.clos) return;
      // Le souffle retenu : un filet bleu qui fait le tour de l'anneau et se vide.
      if (q.apnee) { const u = borne(1 - q.ta / (q.tient || 3), 0, 1), c = u > 0.5 ? "#8FE3FF" : u > 0.22 ? TROIS[1] : TROIS[2]; ctx.lineCap = "round"; ctx.strokeStyle = c; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(x, y, R1, -1.571, -1.571 + 6.283 * u); ctx.stroke(); }
      // La cible attendue est hors du champ : un chevron doré dit de quel côté glisser.
      { const o = q.or, i = q.ordre && q.suivi ? suivant(q) : o && (o.e === 1 || o.e === 2) ? o.i : -1, X = i >= 0 ? 180 + (BX[i] - camU) * UP * ZT : 180; if (X < 24 || X > W - 24) { const c = X < 180 ? -1 : 1, xb = 180 + c * 160; ligne(ctx, [[xb - c * 8, y - 14], [xb + c * 5, y], [xb - c * 8, y + 14]], "#FFC21A", 6.5, N); } }
      if (T.vent) { const v = q.vent, n1 = Math.abs(v) / 4, sg = Math.sign(v), c1 = TROIS[Math.abs(v) < 1.6 ? 0 : Math.abs(v) < 4.5 ? 1 : 2], yv = q.duel ? 130 : 84, x = q.duel ? 62 : 180; ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(x - 48, yv - 13, 96, 26, 13); ctx.fill(); if (n1 < 0.25) rond(ctx, x, yv, 5, c1, N, 2); else { const l = 10 + n1 * 11; ligne(ctx, [[x - sg * l, yv], [x + sg * l, yv]], c1, 4.6, N); ligne(ctx, [[x + sg * (l - 7), yv - 7], [x + sg * l, yv], [x + sg * (l - 7), yv + 7]], c1, 4.6, N); ligne(ctx, [[x - sg * l, yv], [x + sg * l, yv]], c1, 4.6); } }
    }
    // L'idée du jour, dessinée sur les cibles.
    function decoDe(q) {
      if (q.clos) return; const bat = calme ? 0 : 2 * Math.sin(tv * 7), o = q.or; if (q.idee === "calme") { const niv = prix(s); return () => ({ niv }); }
      if (q.ordre && q.suivi) { const v = suivant(q); return i => ({ num: q.ordre.indexOf(i) + 1, vise: i === v, bat }); }
      if (o && (o.e === 1 || o.e === 2)) return i => i === o.i ? { or: o.e, reste: borne(o.t / (o.e === 1 ? REG.or.annonce : REG.or.ouvert), 0, 1) } : 0;
    }
    const teteR = (x, y, r1, q) => { rond(ctx, x, y, r1, PEAU, N, 1.4); coiffer(ctx, x, y, r1, 0.7, -0.5, 0, q, tenue(q, "#FFFFFF", 0), -1); };
    // Le voisin du duel : son petit caisson posé sur la butte, sa tête et son nom ; il sort dès ses cinq cibles.
    function voisin(x, D, r) { const y = 112, a = D.etat; caisson(ctx, L0, x, y, 0.36, [0, 1, 2, 3, 4].map(i => i < D.n ? { e: 0.2 } : null), r); const t = a > 0 ? "battu" : a < 0 ? "sorti !" : D.r.nom; ctx.font = "800 12px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 36; ctx.fillStyle = a < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(x - l / 2, y - 45, l, 22, 11); ctx.fill(); teteR(x - l / 2 + 13, y - 33, 7, D.r); texte(ctx, t, x + 9, y - 33, 12, C); }

    /* --- Le tableau : la place, le chrono, le profil de la boucle ; le reste s'efface --- */
    const chrono = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return (m ? m + ":" : "") + String(Math.floor(t % 60)).padStart(m ? 2 : 1, "0") + "," + Math.floor(t * 10 % 10); }, duree = t => (t < 60 ? "" : Math.floor(t / 60) + " min ") + virgule(Math.floor(t * 100 + 1e-6) / 100 % 60, 2) + " s";
    const cerne = (t, x, y, px, c, al) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = al || "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.3; ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); };
    // Le rival à surveiller : celui qui tient la dernière place qualificative, ou celui qui menace la vôtre.
    function vise() { const Li = s.riv[0]; if (Li.lievre) return Li; const t = moment(s), L = enCourse(s).filter(r => r.outT === undefined || s.t < r.outT).sort((a, b) => rival(s, b, t).A - rival(s, a, t).A); return L[Math.min(L.length, T.k) - 1]; }
    // Votre meilleur passage sur cet appareil, rangé par joueur et par niveau : l'écart se lit sous le chrono.
    const CLT = (() => { const k = "pm-biathlon-temps-3"; try { return window.PharmacoAcces && PharmacoAcces.cle ? PharmacoAcces.cle(k) : k; } catch (e) { return k; } })(), lireT = () => { try { return JSON.parse(localStorage.getItem(CLT)) || {}; } catch (e) { return {}; } }, PASSE = [], MIEUX = (L => Array.isArray(L) && L.length > 3 && L.every(p => Array.isArray(p) && p.length > 1 && p.every(Number.isFinite)) ? L : null)(lireT()[s.n]);
    const ombreA = t => { let a = [0, 0]; for (const b of MIEUX) { if (b[1] >= t) return mel(a[0], b[0], (t - a[1]) / Math.max(0.01, b[1] - a[1])); a = b; } return T.suite.length; }, passe = A => { let a = [0, 0]; for (const b of MIEUX) { if (b[0] >= A) return mel(a[1], b[1], (A - a[0]) / Math.max(1e-6, b[0] - a[0])); a = b; } return MIEUX[MIEUX.length - 1][1]; };
    const noter = () => { const A = avance(s); if (!PASSE.length || A - PASSE[PASSE.length - 1][0] >= 0.03) PASSE.push([+A.toFixed(3), +moment(s).toFixed(2)]); }, garderT = () => { if (!s.arrivee || MIEUX && s.tA >= MIEUX[MIEUX.length - 1][1]) return; PASSE.push([T.suite.length, +s.tA.toFixed(2)]); try { const M = lireT(); M[s.n] = PASSE; localStorage.setItem(CLT, JSON.stringify(M)); } catch (e) { } };
    const COULP = { p: "#8E78E0", c: "#EC7739", x: "#D8402B", s: "#4E9BE0", d: "#43B98A", v: "#E07AC2" };
    function tableau() {
      const parti = s.phase !== "feux", pc = place(s), Li = s.riv[0].lievre ? s.riv[0] : null, tc = moment(s), A = avance(s), dl = Li && parti ? rival(s, Li, tc).A - A : 0, bon = T.k ? pc <= T.k : dl <= 0, cb = bon ? TROIS[0] : TROIS[1];
      if (!parti) cerne("Prêt", 12, 22, 21, Y, "left"); else if (Li) { cerne(bon ? "Devant" : "Derrière", 12, 18, 17, cb, "left"); cerne("le lièvre", 12, 34, 10, C, "left"); } else { cerne(rang(pc), 12, 21, 27, cb, "left"); cerne("sur " + Math.max(pc, 1 + enCourse(s).filter(r => r.outT === undefined || s.t < r.outT).length), 13, 41, 10, C, "left"); }
      const lim = s.sorties && s.sorties.find(o => o.i === s.L), la = lim && parti && lim.t - s.t < 22, e = MIEUX && parti && s.phase !== "fin" ? tc - passe(A) : null; cerne(chrono(s.arrivee ? s.tA : tc) + (s.arrivee ? Math.floor((s.tA * 100 + 1e-6) % 10) : ""), W - 10, 19, 23, C, "right"); if (la) cerne("éliminé dans " + Math.max(0, Math.ceil(lim.t - s.t)) + " s", W - 10, 38, 11, lim.t - s.t < 7 ? "#FF9A7A" : Y, "right"); else cerne(T.k ? "objectif " + rang(T.k) : "à battre " + chrono(T.tq), W - 10, 38, 10.5, Y, "right"); if (e !== null && !la) cerne("record " + (e > 0 ? "+" : "\u2212") + virgule(Math.abs(e), 1), W - 10, 52, 10, e > 0 ? TROIS[1] : TROIS[0], "right"); else if (s.penal && !la) cerne("dont " + virgule(s.penal, s.penal % 1 ? 1 : 0) + " s de ratés", W - 10, 52, 10, "#FFB59E", "right");
      // Le profil de la boucle, coloré par technique, avec le pas de tir au bout ; dessous, une perle par boucle.
      const x0 = 108, l = 146, y0 = 6, h = 34, T1 = pisteDe(s, s.L), f = finDe(s); ctx.fillStyle = "rgba(30,15,85,.84)"; ctx.beginPath(); ctx.roundRect(x0 - 6, y0, l + 12, h + 13, 10); ctx.fill(); let a = 1e9, b = -1e9; for (let i = 0; i <= T1.L; i += 4) { const z = lire(T1, T1.alt, i); a = Math.min(a, z); b = Math.max(b, z); } const X = d => x0 + (l - 16) * d / T1.L, Y1 = d => y0 + h - 7 - (h - 15) * (lire(T1, T1.alt, d) - a) / Math.max(3.2, b - a);
      for (const o of T1.sec) { ctx.fillStyle = COULP[o.k]; ctx.beginPath(); ctx.moveTo(X(o.a), y0 + h - 1); for (let d = o.a; d <= o.b; d += 4) ctx.lineTo(X(d), Y1(d)); ctx.lineTo(X(o.b) + 0.5, Y1(o.b)); ctx.lineTo(X(o.b) + 0.5, y0 + h - 1); ctx.fill(); } ctx.fillStyle = "rgba(30,15,85,.5)"; if (s.phase !== "feux") ctx.fillRect(x0, y0 + 2, Math.max(0, X(s.d) - x0), h - 3);
      const xb = x0 + l - 7, yb = Y1(T1.L) - 1; if (f === "a") for (let i = 0; i < 9; i++) rec(ctx, xb - 5 + (i % 3) * 3.6, yb - 6 + Math.floor(i / 3) * 3.6, 3.6, 3.6, i % 2 ? N : C); else if (f === "r") rond(ctx, xb, yb, 5.4, "#4E9BE0", C, 1.6); else { rond(ctx, xb, yb, 6.4, C, N, 1); rond(ctx, xb, yb, 4, R); rond(ctx, xb, yb, 1.5, C); }
      if (parti) for (const r of s.riv) { const q = rival(s, r, tc); if (q.L !== s.L || q.etat !== "ski") continue; rond(ctx, X(q.d), Y1(q.d) - 3, r === vise() ? 4.4 : 3.2, r.a, C, 1.2); } if (MIEUX && parti) { const u = ombreA(tc) - s.L; if (u > 0 && u < 0.8) rond(ctx, X(u / 0.8 * T1.L), Y1(u / 0.8 * T1.L) - 3, 3.6, null, "#CFE6FF", 1.6); } const dm = s.phase === "feux" ? 0 : s.d; rond(ctx, X(dm), Y1(dm) - 4, 5.6, Y, N, 2);
      const nb = T.suite.length; for (let i = 0; i < nb; i++) { const x = 180 + (i - (nb - 1) / 2) * 13, y = y0 + h + 5.6; rond(ctx, x, y, 3.6, i < s.L ? Y : i === s.L ? C : "rgba(255,255,255,.26)", i === s.L ? Y : null, 1.6); }
    }
    // Il change peu : repeint dix fois par seconde, posé comme une image le reste du temps.
    let ban = null, banT = ""; const haut = () => { const k = cv.width / W, cle = Math.floor(tv * 10) + s.phase + cv.width; if (cle !== banT) { banT = cle; if (!ban || ban.width !== cv.width) ban = toile(cv.width, 66 * k); const g = ban.getContext("2d"), av = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ban.width, ban.height); g.setTransform(k, 0, 0, k, 0, 0); ctx = g; ctx.fillStyle = lin(ctx, 0, 0, 0, 66, ["rgba(23,10,62,.42)", "rgba(23,10,62,0)"]); ctx.fillRect(0, 0, W, 66); tableau(); ctx = av; } ctx.drawImage(ban, 0, 0, W, ban.height / k); };
    // L'annonce : la prochaine technique, son signe et son nom, dès qu'elle approche ; puis elle s'efface.
    let annT = -9, annK = ""; function annonce(dt) {
      if (s.phase !== "ski" || clos || Tv.anneau) return; const o = suite(s), v = Math.max(4, vit(s)), f = finDe(s), der = !o && Tv.L - s.d; let k = "", dans = 9; if (o && o.k !== "p") { dans = (o.a - s.d) / v; if (dans < 2.3) k = o.k; } if (!o && "cd".includes(f) && der < 34) { k = "tir"; dans = der / v; } if (!k && s.d < secteur(s).a + 0.6 * v && s.tech !== "p") k = s.tech, dans = 0; if (k !== annK) { annK = k; annT = tv; } if (!k) return;
      const u = Math.min(1, (tv - annT) / 0.18), t = k === "tir" ? "Pas de tir : levez le pied" : TECH[k].nom, y = 84; ctx.save(); ctx.globalAlpha = u; ctx.translate(0, calme ? 0 : -8 * (1 - doux(u))); ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 50, c = k === "tir" ? "#2F8A6A" : COULT[k]; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(180 - l / 2 - 2, y - 17, l + 4, 34, 17); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - 15, l, 30, 15); ctx.fill(); if (dans > 0 && k !== "tir") { ctx.save(); ctx.beginPath(); ctx.roundRect(180 - l / 2, y - 15, l, 30, 15); ctx.clip(); rec(ctx, 180 - l / 2, y - 15, l * borne(1 - dans / 2.3, 0, 1), 30, "rgba(255,255,255,.22)"); ctx.restore(); } ctx.save(); ctx.translate(180 - l / 2 + 18, y); ctx.scale(0.62, 0.62); if (k === "tir") { rond(ctx, 0, 0, 15, C); rond(ctx, 0, 0, 10, R); rond(ctx, 0, 0, 4, C); } else SIGT[k](ctx, C); ctx.restore(); texte(ctx, t, 180 + 14, y + 0.5, 14, C); ctx.restore();
    }
    // Les cibles : à gauche et à droite, ce que le terrain attend.
    const XG = 62, YG = 498, RG = 38; let appuis = [-9, -9], verd = [-9, 0, -1], tenuC = -1;
    function cibles() {
      if (clos || s.phase !== "ski" && s.phase !== "feux" || s.choc > 0) return; const a = attendu(s), V = c => [verd[1], verd[2] === c || verd[2] === 2 ? tv - verd[0] : 9], A = c => s.tenu && (tenuC === c || tenuC === 2) ? 1 : Math.max(0, 1 - (tv - appuis[c]) / 0.16), pose = (c, u, o) => pastilleC(ctx, c ? W - XG : XG, YG, RG, u, Object.assign({ verdict: V(c), appui: A(c) }, o)), f0 = /alt|lacher|poser/.test(a.t) ? 0 : REG.fenO;
      if (a.t === "depart") { const g = s.phase === "ski"; for (const c of [0, 1]) pose(c, g ? null : geste1 ? borne(a.dans / 2.1, 0, 1) : null, { actif: 1, vert: g, signe: SIGNES.ski(c ? 1 : -1) }); return; }
      if (a.t === "alt") { const u = a.libre ? 0.02 : borne(a.dans / Math.max(0.3, a.sur), 0, 1), v = a.libre ? 1 : estVert(s, a.dans); for (const c of [0, 1]) pose(c, c === a.cote ? u : null, { actif: c === a.cote, vert: c === a.cote && v, signe: SIGNES.ski(c ? 1 : -1) }); return; }
      if (a.t === "virage" || a.t === "tenirV") { const tr = lire(Tv, Tv.tr, s.d + s.v * 0.25) - s.x; for (const c of [0, 1]) pose(c, null, { actif: (c ? tr : -tr) > 0.35, signe: SIGNES.lateral(c ? 1 : -1) }); return; }
      if (a.t === "fait") { for (const c of [0, 1]) pose(c, null, {}); return; }
      const S1 = { poser: "bras", lacher: "bras", entrer: "baisse", sortir: "leve", jeter: "jete", passer: "main" }[a.t]; if (!S1) return; const v = a.t === "poser" ? a.dans < 0.03 : estVert(s, a.dans, f0), loin = a.dans > a.sur; const plein = a.t === "lacher" ? 1 - Math.max(0, a.dans) / a.sur : a.t === "sortir" ? 1 : undefined; for (const c of [0, 1]) pose(c, loin ? null : borne(a.dans / a.sur, 0, 1), { actif: 1, vert: v, plein, signe: SIGNES[S1] });
      // Deux pouces ensemble, ou un seul doigt : un trait les relie.
      ctx.setLineDash([2, 8]); ligne(ctx, [[XG + RG + 12, YG], [XG + RG + 24, YG]], "rgba(255,251,242,.8)", 3); ligne(ctx, [[W - XG - RG - 12, YG], [W - XG - RG - 24, YG]], "rgba(255,251,242,.8)", 3); ctx.setLineDash([]);
    }
    let multT = -9, multVu = s.mult, palT = -9, palC = 0, multBas = -9; function bloc() {
      if (clos || s.phase === "feux") return; if (s.mult !== multVu) { if (s.mult > multVu) multT = tv; else multBas = tv; multVu = s.mult; } const bat = calme ? 0 : Math.exp(-(tv - battT) / 0.13), tir = s.phase === "tir" || s.phase === "releve" && s.minuteur > LEVE, e = (calme ? 1 : 1 + 0.45 * Math.exp(-(tv - multT) / 0.13)) * (tv - multBas < 0.3 && !calme ? 0.92 : 1);
      if (tir) { jaugeC(ctx, 46, 388, 27, { pouls: s.pouls, chiffre: 1, bat }); palierC(ctx, 46, 328, s.mult, s.pal, s.combo, e * 0.9); munitions(); } else { jaugeC(ctx, 180, YG + 8, 30, { pouls: s.pouls, chiffre: s.phase === "pose" || approche(s) || s.rouge, bat }); palierC(ctx, 180, YG - 50, s.rouge ? effectif(s) : s.mult, s.pal, s.combo, e); }
    }
    // Les balles, en colonne à droite ; dessous, celles de secours, bleues.
    function munitions() { const q = s.st; if (!q || q.clos) return; const tot = q.max + q.pioche, x = W - 20, y1 = 330, pio = q.arme > 0 && q.tirs >= q.max; ctx.fillStyle = "rgba(38,7,109,.78)"; ctx.beginPath(); ctx.roundRect(x - 13, y1 - 15, 26, tot * 20 + 10, 13); ctx.fill(); for (let i = 0; i < tot; i++) { ctx.globalAlpha = i >= q.tirs ? 1 : 0.22; balleC(ctx, x, y1 + 1 + i * 20, 0.88, i < q.max ? "#E2B04A" : "#8FE3FF"); } ctx.globalAlpha = 1; if (pio) { ctx.strokeStyle = TROIS[1]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y1 + 1 + q.tirs * 20, 13, -1.57, -1.57 + 6.283 * (1 - q.arme / REG.pioche)); ctx.stroke(); } }
    // Les gains : le mot et ses points partent du skieur, ou de la cible, et montent ; ce qui s'affiche est ce qui s'ajoute au score.
    // Les points gagnés : un seul message à la fois, net, sans fondu. Ce qui arrive pendant qu'un message important est affiché s'ajoute à sa somme : le total montré reste exactement le gain.
    const ENVOLS = [];
    function envoler() {
      for (const o of s.gains.splice(0)) {
        const tir = s.phase === "tir" || s.phase === "releve", gros = /^(Pile !|Bien)$/.test(o.m) ? 0 : PALIERS.some(p => p.nom && p.nom === o.m) ? 2 : 1, a = ENVOLS[0]; let x, y; if (clos) { x = borne(corps[0], 80, W - 80); y = Math.max(128, corps[1] - 46); } else if (tir) { x = borne(180 + ((eclat ? eclat.x : 0) - camU) * UP * ZT, 90, W - 90); y = 176; } else { x = borne(corps[0] + (V0[0] > 0.5 ? 34 : 0), 80, W - 80); y = Math.max(128, corps[1] - 40); }
        if (a && (a.t < 0.05 || a.gros > gros && a.t < 0.6)) { a.p += o.p; if (gros > a.gros) { a.m = o.m; a.gros = gros; } } else ENVOLS[0] = { t: 0, p: o.p, m: o.m, x, y, gros };
      }
    }
    function envols(dt) {
      const o = ENVOLS[0]; if (!o) return; o.t += dt; const d = o.gros ? 1.1 : 0.6; if (o.t > d) { ENVOLS.length = 0; return; }
      const e = calme ? 1 : (1 + 0.3 * Math.exp(-o.t / 0.05)) * (o.t > d - 0.09 ? Math.max(0.01, (d - o.t) / 0.09) : 1), px = o.gros ? 18 : 16, v = "+" + mille(o.p), c = PALIERS.some(p => p.nom && p.nom === o.m) ? PALIERS.find(p => p.nom === o.m).c : o.m === "Bien" ? "#D6FFE6" : o.m === "Pile !" ? Y : C;
      ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(o.m).width + ctx.measureText(v).width + 7, mi = l / 2 + 8; ctx.save(); ctx.translate(borne(o.x, mi, W - mi), Math.max(120, o.y - (calme ? 0 : 10 * doux(o.t / 0.3)))); ctx.scale(e, e); cerne(o.m, -l / 2, 0, px, c, "left"); cerne(v, l / 2, 0, px, "#5CF0A0", "right"); ctx.restore();
    }
    const pastille = (t, y, px, fd, c, xc) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 16, ctx.measureText(t).width + 26), x = borne(xc || 180, l / 2 + 6, W - l / 2 - 6); ctx.fillStyle = fd; ctx.beginPath(); ctx.roundRect(x - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, x, y + 1, px, c); };
    // Au palier : une onde à sa couleur, une seule fois, et la teinte du bord de l'image.
    const bords = (c, a) => { for (const [x, y, l, h, x0, y0, x1, y1] of [[0, 0, 34, H, 0, 0, 34, 0], [W - 34, 0, 34, H, W, 0, W - 34, 0], [0, H - 80, W, 80, 0, H, 0, H - 80]]) { ctx.fillStyle = lin(ctx, x0, y0, x1, y1, [rgba(c, a), rgba(c, 0)]); ctx.fillRect(x, y, l, h); } };
    let teint = 0, onde = -9, ondeC = Y, gloire = -9; function eclats(dt) {
      const c = s.pal && s.phase === "ski" ? PALIERS[s.pal].c : null; if (c) palC = c; teint += ((c ? 0.08 + 0.05 * s.pal : 0) - teint) * Math.min(1, 3 * dt); if (teint > 0.02 && palC && !calme && leger < 2) { bords(palC, teint); }
      if (s.rouge) { bords("#D8281E", 0.42); }
      const u = (tv - onde) / 0.8, y = (corps[1] + corps[3]) / 2; if (!calme && u < 1 && u >= 0) { const r = 40 + 190 * doux(u), x = s.phase === "ski" ? corps[0] : 180; for (const [w, k] of [[14, 0.2], [5, 0.7]]) { ctx.strokeStyle = rgba(ondeC, k * (1 - u)); ctx.lineWidth = w * (1 - 0.5 * u); ctx.beginPath(); ctx.ellipse(x, s.phase === "ski" ? y : 300, r, r * 0.62, 0, 0, 6.3); ctx.stroke(); } }
      const gl = (tv - gloire) / 1.9; if (!calme && gl < 1 && gl >= 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,214,130," + 0.09 * Math.sin(Math.PI * Math.min(1, gl * 1.1)) + ")"; ctx.beginPath(); for (let i = 0; i < 9; i++) { const t = i * 0.698 + tv * 0.22; ctx.moveTo(180, 300); ctx.lineTo(180 + Math.cos(t - 0.09) * 430, 300 + Math.sin(t - 0.09) * 430); ctx.lineTo(180 + Math.cos(t + 0.09) * 430, 300 + Math.sin(t + 0.09) * 430); } ctx.fill(); ctx.restore(); }
    }
    function penalite() { if (s.pen <= 0 || s.phase !== "ski") return; const nb = Math.ceil(s.pen / REG.anneau - 1e-6), tot = Math.round(s.pen0 / REG.anneau); pastille(tot > 1 ? "Tour de pénalité " + (tot - nb + 1) + " sur " + tot : "Tour de pénalité", 84, 14, "rgba(190,50,30,.95)", C); ctx.fillStyle = "rgba(38,7,109,.7)"; ctx.beginPath(); ctx.roundRect(110, 101, 140, 7, 3.5); ctx.fill(); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(110, 101, Math.max(7, 140 * (1 - s.pen / s.pen0)), 7, 3.5); ctx.fill(); }
    // La dernière ligne droite : l'écart avec le plus proche.
    function enjeu() { if (!sprint(s) || s.phase !== "ski") return; const t = moment(s), L = (s.riv[0].lievre ? s.riv : enCourse(s)).map(r => [r, rival(s, r, t)]).filter(([, q]) => q.L === s.L && q.etat === "ski").map(([r, q]) => [r, q.d - s.d]).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0], m = L && Math.abs(L[1]) < 30 ? L[0].nom + (L[1] > 0 ? " à " : ", derrière : ") + virgule(Math.abs(L[1]), 1) + " m" : "Dernière ligne droite"; pastille(m, 84, 15, L && L[1] > 0 ? "rgba(190,50,30,.95)" : "rgba(30,120,80,.95)", C); }

    /* --- Les commandes --- */
    const touches = {}, xy = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * W, (e.clientY - q.top) / q.height * H]; }, VG = 143, enTir = () => s.phase === "tir" || s.phase === "pose" || s.phase === "releve", large1 = () => !/^(alt|depart)$/.test(attendu(s).t); let doigt = null, der = null, xDoigt = 180;
    const partir1 = () => { if (geste1) return false; geste1 = true; return s.phase === "feux" && attente < 12; };
    const appuyer = c => { const lg = large1(); tenuC = lg ? 2 : c; appuis[c] = tv; if (lg) appuis[1 - c] = tv; presser(s, c); };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) { if (finir && tv - tClos > 1.8) finir(); return; } if (partir1()) return; const p = xy(e); if (doigt !== null && enTir()) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = e.pointerId; der = p; xDoigt = p[0]; auClavier = false; if (s.phase === "ski") s.doigt = borne((p[0] - 180) / VG, -1.1, 1.1); appuyer(p[0] < 180 ? 0 : 1); };
    const bouge = e => { if (clos) return; const p = xy(e), so = e.pointerType === "mouse"; if (doigt !== e.pointerId && !so) return; if (s.phase === "tir") { if (der) viser(s, (p[0] - der[0]) * s.st.cfg.gain, (p[1] - der[1]) * s.st.cfg.gain); } xDoigt = p[0]; der = p; };
    const enHaut = e => { if (doigt !== e.pointerId) return; doigt = null; if (clos) return; relacher(s); if (e.pointerType !== "mouse") der = null; };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }, enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!(k in FL) && k !== " " && k !== "Enter") return; e.preventDefault(); if (e.repeat || clos) { if (clos && !e.repeat && finir && tv - tClos > 1.8 && !(k in FL)) finir(); return; } touches[k] = tv; auClavier = true; if (partir1()) return; if (s.phase === "ski" || s.phase === "feux") { if (s.tech === "v" && s.phase === "ski") { s.tenu = true; tenuC = 2; return; } appuyer(k === "ArrowLeft" ? 0 : k === "ArrowRight" ? 1 : s.cote); } else if (k === " " || k === "Enter") presser(s); };
    const leve = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!(k in touches)) return; delete touches[k]; if (clos) return; if (s.phase === "tir") { if (k === " " || k === "Enter") relacher(s); } else if (!Object.keys(touches).length) relacher(s); }, lache = () => { for (const k in touches) delete touches[k]; doigt = null; if (!clos && s.phase === "ski") relacher(s); }, non = e => e.preventDefault();
    const EV = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]]; for (const [t, f] of EV) cv.addEventListener(t, f); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { for (const [t, f] of EV) cv.removeEventListener(t, f); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function diriger(dt) {
      const dx = (touches.ArrowRight !== undefined ? 1 : 0) - (touches.ArrowLeft !== undefined ? 1 : 0), dy = (touches.ArrowDown !== undefined ? 1 : 0) - (touches.ArrowUp !== undefined ? 1 : 0);
      if (s.phase === "tir" && auClavier) { const v = k => k === undefined ? 0 : Math.min(38, 9 + (tv - k) * 60), gc = s.st.cfg.gain / 0.31; viser(s, dx * gc * v(dx > 0 ? touches.ArrowRight : touches.ArrowLeft) * dt, dy * gc * v(dy > 0 ? touches.ArrowDown : touches.ArrowUp) * dt); }
      if (s.phase === "ski" && s.tech === "v") { if (auClavier) { s.tenu = true; s.doigt = borne((dx ? s.doigt : s.x / REG.doigt) + dx * 1.7 * dt, -1.1, 1.1); } else if (doigt !== null) { s.tenu = true; s.doigt += (borne((xDoigt - 180) / VG, -1.1, 1.1) - s.doigt) * Math.min(1, 22 * dt); } else s.tenu = false; }
    }

    /* --- Une image --- */
    // Paliers d'allègement, sous 27 images par seconde : moins de stries et de grains, puis moins de pixels ; la taille à l'écran ne change pas. Le seuil reste sous les 30 images d'un téléphone en économie d'énergie.
    const FIN = [9, 9, 1.9, 1.45], finesse = () => { const m = Math.min(FIN[leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } };
    function dessiner(dt) {
      tv += dt; if (leger < 3 && dt < 0.25) { lent = (dtM += (Math.min(dt, 0.1) - dtM) * 0.12) > 0.0372 ? lent + dt : Math.max(0, lent - 2 * dt); if (lent > (leger ? 0.9 : 1.6)) { lent = 0; ++leger; } } finesse(); ctx.lineCap = ctx.lineJoin = "round";
      const auTir = s.phase === "tir" || s.phase === "releve" && s.minuteur > LEVE || s.phase === "fin" && s.st && !s.arrivee && s.elimine; vueTir += ((auTir ? 1 : 0) - vueTir) * Math.min(1, 9 * dt); if (auTir && !ouvert) { ouvert = 1; camU = -12; camW = 0; retourne = []; eclat = null; } if (!auTir) ouvert = 0;
      if (auTir) scene(dt); else { piste1(dt); eclats(dt); }
      // Un voile de neige passe entre la piste et le pas de tir.
      const fl = auTir ? 1 - vueTir : vueTir; if (fl > 0.02) { ctx.fillStyle = rgba(L0.neige[0], Math.min(1, fl * 1.15)); ctx.fillRect(0, 0, W, H); } if (auTir) eclats(dt);
      haut(); if (!clos) { if (!auTir) { if (sprint(s) && s.phase === "ski") enjeu(); else annonce(dt); penalite(); } cibles(); bloc(); } envoler(); envols(dt);
      if (s.phase === "feux" || tv - quitte < 0.8) { const v = s.phase !== "feux", x = 180, y = 128; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 64, y - 24, 128, 48, 24); ctx.fill(); ctx.fillStyle = "#33208A"; ctx.beginPath(); ctx.roundRect(x - 60, y - 20, 120, 40, 20); ctx.fill(); for (let i = 0; i < 3; i++) { const on = v || geste1 && s.minuteur < 2.1 - 0.7 * i; if (on) lueur(ctx, x - 36 + i * 36, y, 24, v ? "#5CF0A0" : "#FF5A3C", 0.6); rond(ctx, x - 36 + i * 36, y, 12, on ? v ? "#5CF0A0" : "#FF5A3C" : "rgba(255,251,242,.18)", N, 2); } if (v && s.L === 0 && s.canon === 0) pastille("Poussez !", 170, 20, "rgba(38,7,109,.92)", C); }
      if (s.attend) pastille(tactile ? "Touchez pour prendre le départ" : "Touchez, ou une flèche, pour partir", 172, 15, "rgba(38,7,109,.92)", Y);
      if (!clos) {
        const tir = s.phase === "tir" || s.phase === "releve"; if (tv - (s.msgV || -9) < 1.15 && s.msg && s.msgC <= 0) pastille(s.msg, (tir ? s.st && s.st.duel ? 162 : T.vent ? 128 : 112 : Math.max(118, corps[1] - 40)) - (calme ? 0 : 6 * (tv - s.msgV)), 15, s.msgC < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.9)", C, tir ? 180 : corps[0]);
        if (s.phase === "tir" && !(opt.memoire && opt.memoire.tirBiathlon > 4)) { const q = s.st, a = q.vol || q.arme > 0 || q.clos ? "" : !q.apnee ? "Tenez !" : anneauVert(s) ? "Vert : lâchez !" : aideTir(s) ? "" : "Lâchez au centre !"; if (a) pastille(a, YG + 70, 16, "rgba(38,7,109,.9)", a[0] === "V" ? TROIS[0] : Y); }
      } else if (s.arrivee && tv - photoT < 1.1) {
        // La photo d'arrivée : un cadre, et l'écart avec le plus proche.
        const m = 26; for (const [x, y, a, b] of [[m, 90, 1, 1], [W - m, 90, -1, 1], [m, H - 60, 1, -1], [W - m, H - 60, -1, -1]]) ligne(ctx, [[x + a * 34, y], [x, y], [x, y + b * 34]], C, 4, N); const v = enCourse(s).filter(r => r.outT === undefined).sort((a, b) => Math.abs(a.T - s.tA) - Math.abs(b.T - s.tA))[0]; if (v) pastille((v.T > s.tA ? "devant " : "derrière ") + v.nom + ", " + virgule(Math.abs(v.T - s.tA), 2) + " s", 112, 17, "rgba(38,7,109,.92)", v.T > s.tA ? TROIS[0] : TROIS[1]);
      } else {
        const B1 = s.lecon || (s.lecon = lecon(s)), y = H - 176, lg = (t, v, y1, c) => { texte(ctx, t, 180, y1, 10.5, "#CFC2F5"); ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(v).width; texte(ctx, v, 180, y1 + 16, Math.min(14, 14 * (W - 60) / l), c); }; ctx.fillStyle = "rgba(38,7,109,.95)"; ctx.beginPath(); ctx.roundRect(16, y, W - 32, 164, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (T.k && s.place === 1 ? "Victoire !" : "Qualifié !") : "Éliminé", 180, y + 22, 25, s.reussi ? "#5CF0A0" : Y); const e = s.tA - s.cible, rc = MIEUX && s.arrivee ? MIEUX[MIEUX.length - 1][1] : 0;
        texte(ctx, s.arrivee ? (T.k ? rang(s.place) + ", " : "") + duree(s.tA) + (rc ? s.tA < rc ? ", record battu de " + virgule(rc - s.tA, 2) + " s" : ", record à " + virgule(s.tA - rc, 2) + " s" : "") : s.elimine ? "Dernier sorti du pas de tir" : "Hors délai", 180, y + 46, 14, C); texte(ctx, s.arrivee ? (e <= 0 ? virgule(-e, 2) + " s d'avance sur la qualification" : "à " + virgule(e, 2) + " s de la qualification") : pl(s.stats.bouchons, "cible touchée", "cibles touchées"), 180, y + 64, 11.5, P);
        if (B1.gains.length) lg("Ce qui a rapporté", B1.gains.join(", "), y + 86, C); lg("La prochaine fois", B1.conseil, y + 126, "#FFE27A");
      }
    }
    let msgA = "", msgTA = -9, dernierT = 0, quitte = -9, battU = 0, carT = 0; const TIR = /^(coup|ok|mouche|rate|carton|dore|voisin|battement)$/;
    const arret = boucle(() => {
      // Temps réel : sur un appareil lent, la course garde son allure ; seul le décor s'allège.
      const t0 = performance.now(), dt = dernierT ? Math.min(0.25, (t0 - dernierT) / 1000) : 1 / 60; dernierT = t0;
      if (!clos) {
        diriger(Math.min(dt, 0.1)); s.attend = !geste1 && s.phase === "feux" && (attente += dt) < 12; if (!s.attend) { const q = s.phase === "tir" ? s.st : 0, ralenti = !calme && (q && q.vol && q.res.filter(x => !x).length === 1 || tv - cinq < 0.35); pas(s, ralenti ? dt * 0.4 : dt); if (s.phase === "feux") geste1 = true; } if (s.msgT !== msgTA || s.msg !== msgA) { msgTA = s.msgT; msgA = s.msg; s.msgV = tv; }
        if (s.phase === "ski") { battU += dt * s.pouls / 60; if (battU >= 1) { battU %= 1; battT = tv; } if ((s.tech === "v" || s.tech === "d") && s.v > 5 && dernierMoi && (carT += dt) > 0.05) { carT = 0; const i = lire(Tv, Tv.k, s.d) > 0 ? 0 : 1, p = dernierMoi.M([dernierMoi.j.pi[i][0], 0, -0.5], 1), v = s.v * 0.3, sg = s.tech === "v" ? -Math.sign(lire(Tv, Tv.k, s.d)) : (i ? 1 : -1); semer(s.tech === "v" ? s.chasse || s.hors ? 5 : 3 : 1, p[0], p[1], p[2], Math.sin(camS) * v + Math.cos(camS) * sg * 1.8, 1.5, Math.cos(camS) * v - Math.sin(camS) * sg * 1.8, 1.2, 0.5); } }
        for (const e of s.evt.splice(0)) {
          const F1 = s.phase === "ski" ? s.tech === "c" || s.tech === "x" ? 1 : s.pal > 1 ? 0.7 : 0.4 : undefined;
          if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e === "ok" && !(s.st && s.phase !== "ski" && s.phase !== "pose") ? "geste" : e, { combo: s.phase === "ski" ? s.combo : s.serie, force: e === "poussee" ? F1 : undefined, cote: e === "poussee" ? s.bras * 0.5 : undefined });
          if (e === "bip") vib("tic"); else if (e === "go") { quitte = tv; vib("ok"); } else if (e === "poussee") gerbe(s.q); else if (e === "vert" || e === "pile" || e === "orange" || e === "rategeste") { const c = s.tech === "p" || s.tech === "c" || s.tech === "x" ? s.bras > 0 ? 1 : 0 : 2; verd = [tv, s.q, c]; vib(e === "pile" ? "ok" : e === "rategeste" ? "rate" : "tic"); if (e === "vert" || e === "pile") son("note", 262 + 24 * Math.min(12, s.combo), 0, 0.07, e === "pile" ? 0.07 : 0.045); }
          else if (e === "palier") { onde = tv; ondeC = PALIERS[s.pal].c; vib("bravo"); son("serie", s.pal * 2); } else if (e === "battement") { battT = tv; son("coeur"); } else if (e === "dore") { son("note", 1319, 0, 0.18, 0.08); vib("tic"); } else if (e === "coup") { s.coupT = tv; vib("coup"); son("note", 1250, 0, 0.03, 0.12, "square"); son("note", 110, 0, 0.09, 0.3, "sawtooth"); }
          else if (e === "ok" || e === "mouche") { if (s.st && s.phase !== "ski" && s.phase !== "pose") { son("note", 2349, 0, 0.05, 0.12, "square"); son("note", 1568, 0.03, 0.12, 0.08, "triangle"); son("serie", s.serie - 1); if (!s.st.res.some(x => !x)) { cinq = tv; if (opt.memoire) opt.memoire.tirBiathlon = 9; } let i = -1, m = -1; s.st.res.forEach((x, j) => { if (x && x.t > m) { m = x.t; i = j; } }); if (i >= 0 && !(retourne[i] > 0)) { retourne[i] = tv; eclat = { t: tv, x: BX[i], y: 0, ok: 1, or: e === "mouche" }; if (opt.memoire) opt.memoire.tirBiathlon = (opt.memoire.tirBiathlon || 0) + 1; } } vib(e === "mouche" ? "bravo" : "ok"); }
          else if (e === "rate") { if (s.st && s.st.traces.length) { const q = s.st.traces[s.st.traces.length - 1]; if (s.t - q.t < 0.1) eclat = { t: tv, x: q.x, y: q.y }; } vib("rate"); } else if (e === "carton") { onde = tv; ondeC = Y; vib("bravo"); } else if (e === "bascule" || e === "canon" || e === "relevee") { gerbe(1); vib("bravo"); } else if (e === "chute") { secousse = tv; vib("boum"); if (dernierMoi) { const p = dernierMoi.M([0, 0, 0], 1); semer(40, p[0], p[1], p[2], 0, 2.4, 0, 4, 0.8); } } else if (e === "tape") { secousse = tv; vib("tic"); } else if (e === "rouge") vib("rate"); else if (e === "arrivee") { photoT = tv; vib(s.reussi ? "bravo" : "fin"); }
        }
        if (s.jete && jeteV < s.tJete - 1 && s.phase === "ski") jeteV = tv; if (!s.jete) jeteV = -9;
        if (s.phase !== "feux" && !s.fini) noter(); if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ fatigue: borne((s.pouls - 110) / 80, 0, 1), vitesse: s.phase === "ski" ? vit(s) : 0 });
        if (opt.onScore) { const v = score(s), en = Math.round(enVue(s) / 10) * 10; if (v !== direct || en !== vueE) { direct = v; vueE = en; opt.onScore(v, en); } }
        if (s.fini) {
          clos = true; garderT(); if (s.reussi) gloire = tv; const e = s.tA - s.cible, st = Object.assign({}, s.stats, { metres: Math.round(s.stats.metres), pointe: Math.round(s.stats.pointe) }), tot = s.tirs.length * 5;
          const detail = (!s.arrivee ? (s.elimine ? "Éliminé au tir " + s.tirs.length : "Hors délai") : (T.k ? rang(s.place) + " en " : "") + duree(s.tA) + ", " + (s.reussi ? virgule(-e, 2) + " s d'avance" : "à " + virgule(e, 2) + " s de la qualification")) + ", " + st.bouchons + " cibles sur " + tot + (s.mouches ? ", " + pl(s.mouches, "plein centre", "pleins centres") : "") + (s.anneaux ? ", " + pl(s.anneaux, "tour de pénalité", "tours de pénalité") : "");
          finir = () => { finir = null; clearTimeout(minuterie); arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: st }); }; tClos = tv; minuterie = setTimeout(() => finir && finir(), 4200);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true }); void TIR; void tactile;
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }

  /* ================= Les règles illustrées : de petites scènes de 160 x 120, avec le monde et le skieur du jeu =================
     Chaque carte montre un geste et son effet ; à 1,2 s (image du mouvement réduit), le bon résultat est à l'écran. */
  const MOI = { a: "#5B43B8", b: Y, coiffe: "pompon", moi: 1 }, passe = (u, a, b) => doux((u - a) / (b - a)), frac = v => v - Math.floor(v);
  // Le doigt : un rond clair cerclé de violet, plus petit quand il appuie, avec sa trace.
  const doigtC = (g, x, y, a, tr) => { if (tr) ligne(g, tr.concat([[x, y]]), "rgba(255,251,242,.85)", 3, "rgba(106,79,208,.7)"); if (a > 0.5) rond(g, x, y, 12.5, "rgba(106,79,208,.4)"); rond(g, x, y, mel(9.5, 6.8, a), C, N, 4.4); rond(g, x, y, mel(9.5, 6.8, a), C, "#8A6CF0", 2.4); };
  const jetonC = (g, ok, x = 145, y = 15) => { rond(g, x, y, 10.5, ok ? "#1E9A62" : R, C, 2.2); ligne(g, ok ? [[x - 4.6, y + 0.4], [x - 1.2, y + 4], [x + 5, y - 3.8]] : [[x - 3.8, y - 3.8], [x + 3.8, y + 3.8]], C, 2.8); if (!ok) ligne(g, [[x + 3.8, y - 3.8], [x - 3.8, y + 3.8]], C, 2.8); };
  // Une petite piste d'essai par pente et par courbe, et le monde qui va avec, gardés.
  const PC = {}, pisteC = (pe, vi) => { const k = pe + "/" + vi; if (PC[k]) return PC[k]; const n = 240 + AVANT + APRES, p = new Float32Array(n).fill(pe / 100), c = new Float32Array(n), alt = new Float32Array(n), cap = new Float32Array(n), tr = new Float32Array(n); for (let q = 1; q < n; q++) { c[q] = vi * 0.016 * Math.sin((q - AVANT) * 0.07); alt[q] = alt[q - 1] + p[q]; cap[q] = cap[q - 1] + c[q]; tr[q] = vi ? 1.15 * Math.sin((q - AVANT) * 0.17) : 0; } return PC[k] = placer({ nom: "c" + k, L: 240, n, p, k: c, alt, cap, tr, sec: [{ k: "p", a: 0, b: 240, p: 0 }] }); }, MC = {}, GC = {};
  // Une scène : o.lieu, d (mètres parcourus), psi (angle de vue), pose, x, pente, vi, autres : [[mètres devant, écart, pose, couleurs], …], trace, k : grossissement.
  function sceneC(g, o) {
    const nom = o.lieu || "matin", M = MC[nom] || (MC[nom] = Monde(160, 120, nom)), T1 = pisteC(o.pente || 0, o.vi || 0), S = 20 + o.d % 120, psi = o.psi === undefined ? 1.16 : o.psi, x = o.x || 0, L0 = LIEUX[nom]; M.piste(T1, GC); const w = M.W3(S, x * (psi < 0.4 ? 0.45 : 1)), cap = lire(T1, T1.cap, S + 2) - psi, dist = 5.4, e = o.k || 1; M.cam.placer(w[0] - Math.sin(cap) * dist, w[1] + (psi < 0.4 ? 2.2 : 1.6), w[2] - Math.cos(cap) * dist, cap, 190 * e, o.hz || (psi < 0.4 ? 34 : 38), o.cx || (psi < 0.4 ? 80 : 66));
    g.save(); g.beginPath(); g.rect(0, 0, 160, 120); g.clip(); M.fond(g); M.sol(g, S, { dos: psi < 0.5 ? 1 : 0, sobre: 3, trace: !!o.vi }); M.lumieres(g, S);
    if (o.trace) { const A = [], D = []; for (let q = S - 1; q < S + 40; q += 1.5) { const t = lire(T1, T1.tr, q), a = M.PS(q, t - 0.62, 0.01), b = M.PS(q, t + 0.62, 0.01); if (a && b) { A.push(a); D.unshift(b); } } if (A.length > 1) { g.globalAlpha = 0.5; poly(g, A.concat(D).flatMap(p => [p[0], p[1]]), o.trace > 1 ? "#5CF0A0" : "#FFE27A"); g.globalAlpha = 1; for (const Q of [A, D]) ligne(g, Q, o.trace > 1 ? "#1FA564" : "#E09A1E", 1.4); } }
    if (o.co) for (const c of [-0.12, 0.12]) { const a = M.PS(S - 3, x + c, 0.01), b = M.PS(S - 0.6, x + c, 0.01); if (a && b) ligne(g, [a, b], o.co, 3); }
    const F = (S1, x1, pose, q, vire) => { const p = M.W3(S1, x1), z = M.cam.prof(p[0], p[2]); return [z, () => { const a = { x: p[0], y: p[1], z: p[2], cap: lire(T1, T1.cap, S1) + (vire || 0), pente: Math.atan(lire(T1, T1.p, S1) * EX), penche: o.penche && q === MOI ? o.penche : 0, pose, q, lum: -1, loin: Math.min(0.6, M.voile(z) * 0.8), vc: L0.brume[0], simple: q !== MOI }; ombreDe(g, M.cam, a, L0.ombre, rgba(L0.ombre[2], L0.ombre[3])); athlete(g, M.cam, a); }]; };
    const A1 = (o.autres || []).map(a => F(S + a[0], a[1], a[2], a[3])); A1.push(F(S, x, o.pose, o.moi || MOI, o.vire)); M.objets(g, S, M.cam.prof(M.W3(S, x)[0], M.W3(S, x)[2]), A1, { profil: psi > 0.45, leger: 1 }); g.restore();
  }
  const cibleC = (g, x, u, o, y = 98) => { g.save(); g.translate(x, y); g.scale(0.42, 0.42); pastilleC(g, 0, 0, 38, u, o); g.restore(); };
  // Le patineur en mesure : T, la cadence ; rend la pose, le côté attendu et ce qu'il reste avant l'anneau.
  const mesure = (s, T) => { const n = Math.floor(s / T), u = s / T - n; return { n, u, c: n % 2 ? 1 : -1 }; }, deuxC = (g, m, T, o) => { o = o || {}; const at = m.c < 0 ? 1 : 0, u = 1 - m.u; for (const c of [0, 1]) cibleC(g, c ? 128 : 32, c === at ? u : null, { actif: c === at, vert: c === at && u * T < 0.1, signe: SIGNES.ski(c ? 1 : -1), verdict: c !== at && s0(m, T) < 0.5 ? [o.q === undefined ? 1 : o.q, s0(m, T)] : 0 }); const pr = m.u < 0.16 ? 1 - at : at, a = m.u < 0.16 ? 1 : 0; doigtC(g, (pr ? 128 : 32) + (a ? 0 : 7), a ? 98 : 106, a); }, s0 = (m, T) => m.u * T;
  // Le caisson vu par l'œilleton : mx, my : la mire ; le reste comme au jeu.
  function tirC(g, lieu, o) { const L0 = LIEUX[lieu], F1 = GC["t" + lieu] || (GC["t" + lieu] = (() => { const c = toile(480, 360), q = c.getContext("2d"), f = champ(lieu, 0, 228); q.scale(3, 3); q.drawImage(f.a, 80 - f.l * 0.3, 52 - 228 * 0.6, f.l * 0.6, H * 0.6); q.drawImage(f.b, 80 - f.l * 0.3, 52 - 228 * 0.6, f.l * 0.6, H * 0.6); return c; })()); g.drawImage(F1, 0, 0, 160, 120); if (o.vent !== undefined) for (const x of [18, 142]) fanionDe(g, x, 40, 0.34, o.vent, o.s * 5); caisson(g, L0, 80, 56, 0.44, o.res || [0, 0, 0, 0, 0], o.r || 4.6, 0, o.deco); if (o.mx !== undefined) { const c = o.vert ? TROIS[0] : C; rond(g, o.mx, o.my, 24, null, "rgba(38,7,109,.4)", 3.6); rond(g, o.mx, o.my, 24, null, C, 1.8); rond(g, o.mx, o.my, 10.5, null, N, 3.6); rond(g, o.mx, o.my, 10.5, null, c, 1.9); for (const a of [0, 1.571, 3.1416, 4.712]) ligne(g, [[o.mx + Math.cos(a) * 11, o.my + Math.sin(a) * 11], [o.mx + Math.cos(a) * 15, o.my + Math.sin(a) * 15]], N, 1.5); } }
  const XB = i => 80 + BX[i] * UP * 0.44, OK5 = (n, o) => [0, 1, 2, 3, 4].map(i => (o || [0, 1, 2, 3, 4]).indexOf(i) < n ? { e: 0.2, mouche: 1 } : 0);
  const coeurC = (g, x, y, p, s) => { g.save(); g.translate(x, y); g.scale(0.56, 0.56); jaugeC(g, 0, 0, 30, { pouls: p, chiffre: 1, bat: Math.exp(-((s * p / 60) % 1) / 0.13) }); g.restore(); }, multC = (g, x, y, m, e) => { g.save(); g.translate(x, y); g.scale((e || 1) * 0.62, (e || 1) * 0.62); palierC(g, 0, 0, m, m - 1, PALIERS[m - 1].n); g.restore(); };
  // Une carte : [titre, texte, dessin(g, s)].
  const R1 = {
    patin: ["Gauche, puis droite", "Un doigt à gauche, un à droite, quand l'anneau se referme.", (g, s) => { const T = 0.8, m = mesure(s + 0.36, T); sceneC(g, { d: s * 6.5, pose: patine(m.u, m.c, { force: 1 }) }); deuxC(g, m, T); jetonC(g, 1); }],
    palier: ["Enchaînez les verts", "3, 6, 10 de suite : plus vite, et jusqu'à x4.", (g, s) => { const T = 0.5, m = mesure(s % 3, T), k = Math.min(3, Math.floor((s % 3) / 0.75)); sceneC(g, { d: s * (6 + 1.6 * k), pose: patine(m.u, m.c, { force: 1 }), co: k ? PALIERS[k].c : 0 }); multC(g, 80, 98, k + 1, 1.5); for (let i = 0; i < 3; i++) rond(g, 116 + i * 13, 99, 4.6, i < k ? PALIERS[i + 1].c : "rgba(38,7,109,.5)", C, 1.2); }],
    descente: ["Descente : tenez", "Baissé en haut, relevé en bas, chaque fois à l'anneau.", (g, s) => { const t = s % 3, u = passe(t, 0.5, 0.75) * (1 - passe(t, 2.3, 2.5)), b = t > 0.5 && t < 2.3; sceneC(g, { d: s * 9, pente: -6, psi: 1.32, pose: melP(patine(0.8, 1), oeuf(Math.sin(s * 9)), u) }); const an = t < 0.5 ? (0.5 - t) / 0.8 : t > 1.5 && t < 2.3 ? (2.3 - t) / 0.8 : null; for (const x of [32, 128]) cibleC(g, x, an, { actif: 1, plein: b ? 1 : undefined, vert: an !== null && an < 0.12, signe: b ? SIGNES.leve : SIGNES.baisse }); doigtC(g, 128, b ? 98 : 104, b ? 1 : 0); jetonC(g, 1); }],
    viser: ["Tenez, visez, lâchez", "Doigt posé : il retient son souffle. L'anneau vert : lâchez.", (g, s) => { const t = s % 3, i = 2, mv = passe(t, 0.2, 0.9), v = t > 0.9 && t < 1.35, f = t > 1.35; tirC(g, "matin", { s, mx: mel(52, XB(i), mv), my: mel(74, 56, mv) + (v || f ? 0 : 3 * Math.sin(s * 7)), vert: v || t > 1.05 && t < 1.7, res: [0, 0, f ? { e: 0.1, mouche: 1 } : 0, 0, 0] }); doigtC(g, mel(60, 88, mv), mel(110, 100, mv), f ? 0 : 1, [[60, 110]]); if (t > 1.05) jetonC(g, 1); }],
    coeur: ["Levez le pied", "Avant le tir, laissez passer un anneau : la mire se calme.", (g, s) => { const T = 0.8, t = s % 3.2, m = mesure(t + 0.1, T), p = mel(172, 122, passe(t, 0.2, 1.6)); sceneC(g, { d: s * 5.5, pose: patine(Math.min(1, t * 0.6 + 0.4), 1) }); for (const c of [0, 1]) cibleC(g, c ? 128 : 32, c ? null : 1 - m.u, { actif: !c, vert: !c && 1 - m.u < 0.13, signe: SIGNES.ski(c ? 1 : -1) }); coeurC(g, 80, 96, p, s); if (t > 1) jetonC(g, 1); }],
    calme: ["Attendez le calme", "Moins le cœur bat, plus la cible vaut : trois points verts.", (g, s) => { const t = s % 3.2, p = mel(166, 118, passe(t, 0, 1.1)), niv = p < REG.vert ? 3 : p < REG.orangeT ? 2 : 1; tirC(g, "matin", { s, deco: () => ({ niv }), mx: XB(2), my: 56 + (4 - niv) * 1.6 * Math.sin(s * 9), vert: niv > 2 }); coeurC(g, 24, 96, p, s); if (niv > 2) jetonC(g, 1); }],
    cote: ["Côte : plus serré", "Mêmes touches, plus vite. Dans le rouge, laissez-en une.", (g, s) => { const T = 0.52, m = mesure(s + 0.2, T); sceneC(g, { lieu: "neige", d: s * 5, pente: 8, psi: 0.8, pose: patine(m.u, m.c, { cote: 1 }) }); deuxC(g, m, T); jetonC(g, 1); }],
    ordre: ["Suivez les numéros", "Dans l'ordre et sans raté : on repart relancé.", (g, s) => { const O1 = [2, 4, 0, 3, 1], t = s % 3, k = Math.min(5, Math.floor(t / 0.5)), i = O1[Math.min(4, k)]; tirC(g, "neige", { s, res: OK5(k, O1), deco: j => ({ num: O1.indexOf(j) + 1, vise: j === i }), mx: XB(i), my: 56, vert: 1, r: 6 }); if (k > 1) jetonC(g, 1); }],
    virage: ["Suivez la trace", "Les skis vont où glisse le doigt. Dans la trace, ça file.", (g, s) => { const d = s * 9, T1 = pisteC(-6, 1), S = 20 + d % 120, x = lire(T1, T1.tr, S), k = lire(T1, T1.tr, S + 2) - x; sceneC(g, { lieu: "soir", d, pente: -6, vi: 1, psi: 0, x, penche: borne(k * 0.5, -0.4, 0.4), vire: borne(k * 0.2, -0.3, 0.3), pose: virer(borne(-k, -1, 1)), trace: 2 }); doigtC(g, 80 + x * 24, 104, 1, [[80 + x * 24 - k * 26, 105]]); jetonC(g, 1); }],
    or: ["La cible d'or", "Touchée à temps, elle efface un raté.", (g, s) => { const t = s % 3, ann = t < 0.6, ouv = t < 1.5, i = 3; tirC(g, "soir", { s, res: [{ e: 0.2 }, 0, 0, ouv ? 0 : { e: 0.1, mouche: 1 }, 0], deco: j => j === i && ouv ? { or: ann ? 1 : 2, reste: ann ? 1 - t / 0.6 : 1 - (t - 0.6) / 1.6 } : 0, mx: mel(70, XB(i), passe(t, 0.3, 1.05)), my: 56, vert: t > 1 }); if (t > 1.15) jetonC(g, 1); }],
    double: ["Double poussée", "Tenez : les bras montent. Lâchez à l'anneau : deux bâtons.", (g, s) => { const t = s % 1.5, h = t < 0.65, u = (t - 0.65) / 0.85; sceneC(g, { lieu: "crete", d: s * 7, psi: 1.24, pose: h ? melP(simultane(0), simultane(1), doux(t / 0.6)) : simultane(1, u) }); for (const x of [32, 128]) cibleC(g, x, h ? 1 - t / 0.65 : 1 - u, { actif: 1, plein: h ? t / 0.65 : undefined, vert: h && t > 0.52, signe: SIGNES.bras }); doigtC(g, 128, h ? 98 : 105, h ? 1 : 0); jetonC(g, 1); }],
    vent: ["Le fanion dit le vent", "Il pousse la balle : visez du côté d'où il vient.", (g, s) => { const t = s % 3, f = t > 1.1; tirC(g, "crete", { s, vent: 6, mx: mel(XB(2), XB(2) - 11, passe(t, 0.2, 0.9)), my: 56, vert: t > 0.9, res: [0, 0, f ? { e: 0.2 } : 0, 0, 0], r: 6 }); if (!f && t > 0.8) ligne(g, [[XB(2) - 11, 56], [XB(2) - 11 + (t - 0.8) * 36, 56]], "#E2B04A", 3, N); if (f) jetonC(g, 1); }],
    fautes: ["5 s par cible ratée", "Pas de tour de pénalité ici : le chrono paie.", (g, s) => { const t = s % 3; tirC(g, "crete", { s, res: [{ e: 0.2 }, { e: 0.2 }, 0, { e: 0.2 }, { e: 0.2 }], mx: XB(2), my: 40 }); const e = 1 + 0.4 * Math.exp(-Math.max(0, t - 0.4) / 0.12); if (t > 0.4) { g.save(); g.translate(80, 98); g.scale(e, e); etiq(g, "+5 s", 0, 0, 17, C, "#BE321E", C); g.restore(); jetonC(g, 0); } }],
    abri: ["À l'abri, débordez", "Derrière un dos, le cœur se repose ; un geste vert double.", (g, s) => { const t = s % 3.4, T = 0.76, m = mesure(s, T), v = passe(t, 1, 1.8); sceneC(g, { lieu: "stade", d: s * 7, psi: 0.62, x: mel(-0.6, 1.2, v), cx: 74, pose: patine(m.u, m.c), autres: [[mel(2.8, -1.2, passe(t, 1, 2.6)), -0.9, patine(frac(m.u + 0.4), -m.c), RIVAUX[0]]] }); coeurC(g, 24, 98, mel(168, 138, passe(t, 0, 1)), s); if (t > 1) { etiq(g, "On déborde !", 100, 100, 11, N, Y); jetonC(g, 1); } }],
    duel: ["Duel au pas de tir", "Vos cinq cibles avant le voisin : on sort devant lui.", (g, s) => { const t = s % 3, k = Math.min(5, Math.floor(t / 0.24)), v = Math.min(4, Math.floor(t / 0.5)); tirC(g, "stade", { s, res: OK5(k), mx: XB(Math.min(4, k)), my: 56, vert: 1 }); caisson(g, LIEUX.stade, 80, 100, 0.26, OK5(v), 4.6, 0); if (k > 4) jetonC(g, 1); }],
    relais: ["Tapez l'équipier", "Au bout de la boucle, un seul anneau : touchez pile.", (g, s) => { const t = s % 3, u = 1.2 - t, m = mesure(s, 0.7); sceneC(g, { lieu: "neige", d: t * 6, psi: 0.9, cx: 60, pose: t < 0.9 ? patine(m.u, m.c) : t < 1.7 ? fente : pret(0), autres: [[Math.max(1.5, 7.2 - t * 5) + (t > 1.4 ? (t - 1.4) * 6 : 0), 0.7, t > 1.4 ? patine(frac(t * 1.4), 1) : pret(0), { a: "#2F8A78", b: Y, coiffe: "pompon", moi: 1 }]] }); for (const x of [32, 128]) cibleC(g, x, t < 1.2 ? u / 1.2 : null, { actif: t < 1.25, vert: Math.abs(u) < 0.14, signe: SIGNES.main, verdict: t > 1.2 ? [1, t - 1.2] : 0 }); if (t > 1.15) jetonC(g, 1); }],
    pioche: ["Trois balles bleues", "Elles rattrapent un raté, mais se chargent à la main.", (g, s) => { const t = s % 3, f = t > 1; tirC(g, "neige", { s, res: [{ e: 0.2 }, { e: 0.2 }, f ? { e: 0.2 } : 0, { e: 0.2 }, { e: 0.2 }], mx: XB(2), my: 56, vert: t > 0.7 }); g.fillStyle = "rgba(38,7,109,.8)"; g.beginPath(); g.roundRect(30, 86, 100, 26, 13); g.fill(); for (let i = 0; i < 8; i++) { g.globalAlpha = i < 5 || i === 5 && f ? 0.3 : 1; balleC(g, 40 + i * 11.4, 100, 0.8, i < 5 ? "#E2B04A" : "#8FE3FF"); } g.globalAlpha = 1; if (f) jetonC(g, 1); }],
    decale: ["Deux touches, pause", "Au raidillon : deux touches rapprochées, puis une pause.", (g, s) => { const P1 = 1.18, t = (s + 0.2) % P1, n = Math.floor((s + 0.2) / P1), a = t < 0.38, u = a ? t / 0.38 : (t - 0.38) / 0.8, c = a ? -1 : 1; sceneC(g, { lieu: "nuit", d: s * 4.4, pente: 11, psi: 0.7, pose: patine(u, c, { cote: 1, sans: !a }) }); void n; for (const k of [0, 1]) { const at = a ? 1 : 0; cibleC(g, k ? 128 : 32, k === at ? 1 - u : null, { actif: k === at, vert: k === at && u > 0.86, signe: SIGNES.ski(k ? 1 : -1) }); } const j = u < 0.2 ? 1 : 0; doigtC(g, (j ? a ? 32 : 128 : a ? 128 : 32), j ? 98 : 105, j); jetonC(g, 1); }],
    elimine: ["Pas le dernier !", "Après chaque tir, le dernier sorti rend son dossard.", (g, s) => { const t = s % 3, m = mesure(s, 0.7); sceneC(g, { lieu: "nuit", d: s * 5, psi: 0.6, cx: 100, pose: patine(m.u, m.c), autres: [[-2.6 - Math.max(0, t - 1) * 1.5, -0.7, t > 1 ? freine : patine(frac(m.u + 0.5), -m.c), RIVAUX[4]]] }); if (t > 1) { etiq(g, "Éliminé", 42, 98, 12, C, "#BE321E", C); jetonC(g, 1); } }],
    brume: ["Attendez l'éclaircie", "Les cibles se voilent : gardez le souffle, tirez au clair.", (g, s) => { const t = s % 3, v = 1 - passe(t, 0.3, 1); tirC(g, "brume", { s, mx: XB(2), my: 56, vert: t > 0.95, res: [0, 0, t > 1.6 ? { e: 0.2 } : 0, 0, 0], r: 6 }); g.fillStyle = rgba("#E9EEF2", 0.86 * v); g.fillRect(0, 0, 160, 120); if (t > 0.95) jetonC(g, 1); }],
    glace: ["Gare au bord", "Hors de la trace, trop vite : la chute. Restez dedans.", (g, s) => { const t = s % 3, ch = t > 1.05, x = mel(0.2, 2.5, passe(t, 0.1, 1.05)); sceneC(g, { lieu: "glace", d: Math.min(t, 1.4) * 9, pente: -6, vi: 1, psi: 0, x, penche: ch ? 1.3 * passe(t, 1.05, 1.25) : 0.2, pose: virer(0.4), trace: 1 }); if (ch) { for (let i = 0; i < 9; i++) rond(g, 122 + Math.cos(i * 0.7) * 27, 98 + Math.sin(i * 0.7) * 10, 4 + i % 3, "#FFFFFF", "#66B8D8", 1); jetonC(g, 0); } }],
    debout: ["Debout, jugez", "Plus d'anneau vert : lâchez quand la cible est au centre.", (g, s) => { const t = s % 3.2, f = t > 1.75, a = f ? 0 : mel(1, 0.12, passe(t, 0.5, 1.5)); tirC(g, "soir", { s, mx: XB(2) + 20 * a * Math.sin(t * 5), my: 56 + 9 * a * Math.sin(t * 7 + 1), r: 8, res: [0, 0, f ? { e: 0.1, mouche: 1 } : 0, 0, 0] }); if (f) jetonC(g, 1); }],
    tourne: ["Le vent change d'avis", "À chaque balle, jamais pendant la visée : lisez le fanion.", (g, s) => { const v = 7 * Math.sin(Math.floor(s / 1.5) * 1.9 + 0.8); tirC(g, "soir", { s, vent: v, mx: XB(2) - v * 1.6, my: 56, r: 6 }); jetonC(g, 1); }],
    gagner: ["Il faut gagner", "Une seule place : la première. Tenez la Comète.", (g, s) => { const m = mesure(s, 0.6), t = s % 3.2; sceneC(g, { lieu: "stade", d: s * 9, psi: 1, cx: 88, co: PALIERS[3].c, pose: t > 2.2 ? gagne(Math.sin(s * 6)) : patine(m.u, m.c, { force: 1 }), autres: [[-2.2 - t * 0.8, -0.9, patine(frac(m.u + 0.5), -m.c), RIVAUX[3]]] }); multC(g, 80, 100, 4, 1.4); jetonC(g, 1); }],
  };
  // À la souris et au clavier, le geste change de nom.
  const CLAVIER = { patin: "Flèches gauche et droite, quand l'anneau se referme.", descente: "Tenez Espace en haut, lâchez en bas, à l'anneau.", viser: "Tenez Espace, visez aux flèches, lâchez au vert.", virage: "Les flèches placent les skis. Dans la trace, ça file.", double: "Tenez Espace : les bras montent. Lâchez à l'anneau." };
  const CARTES = [["patin", "palier", "descente", "viser"], ["cote", "ordre"], ["virage", "debout"], ["double", "vent"], ["abri", "duel"], ["relais", "pioche"], ["decale", "elimine"], ["brume", "calme"], ["glace", "or"], ["tourne", "fautes"], ["gagner", "relais"], ["gagner", "coeur"]];
  function regles(n) { const t = tour(n), sansDoigt = typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches, L = t.n < COURSES.length ? CARTES[t.i] : [CARTES[t.i][0]]; return L.map(k => ({ titre: R1[k][0], texte: sansDoigt && CLAVIER[k] || R1[k][1], dessin: (g, L1, H1, s) => { g.save(); g.scale(L1 / 160, H1 / 120); R1[k][2](g, s); g.restore(); } })); }
  PharmacoArcadeNiveaux.biathlon = {
    // « pointe » est la plus grande vitesse, en km/h ; « serie » la plus longue suite de cibles touchées sans faute.
    stats: [{ cle: "bouchons", nom: "Cibles touchées" }, { cle: "serie", nom: "Plus longue série au tir", max: 1 }, { cle: "sansfaute", nom: "Tirs sans faute" }, { cle: "metres", nom: "Mètres skiés" }, { cle: "victoires", nom: "Courses gagnées" }, { cle: "pointe", nom: "Pointe de vitesse (km/h)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: COEUR,
  };
})();
