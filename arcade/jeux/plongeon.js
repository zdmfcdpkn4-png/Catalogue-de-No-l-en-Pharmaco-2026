/* Le plongeon de haute pureté : la borne de plongeon de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Avant chaque plongeon, une liste de figures, de la plus sûre à la plus osée ; chacune a sa propre suite de gestes, jouée au pavé commun de la salle :
   bouton jaune « Saute » au creux de l'appel, croix pour la position (bas groupé, droite carpé, haut tendu, gauche dos à l'eau), jaune « Ouvre », orange « Vrille », bleu « Entrée ».
   Une fonction neuve arrive tous les niveaux ou presque, puis se mêle aux autres ; le nombre de gestes et la durée grandissent.
   Un seul compte de points, celui de la salle : chaque geste réussi rapporte aussitôt, puis la note du jury. L'objectif d'un niveau est sa base, 1 000 x (1 + n / 2).
   Le cœur (règles, vol, jury, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/plongeon-etalon.js).
   L'image est une vraie perspective à deux points de fuite : tout est placé en mètres, puis projeté ; les verticales restent droites. */
(() => {
  const { W, monter, boucle, texte, vib, pave, picto, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, PI = Math.PI, RAD = PI / 180;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e", mille = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, " ");

  /* ================= Le cœur ================= */
  // Réglages. g : pesanteur ralentie, pour qu'un vol se lise ; fen, bon : demi-fenêtres (s) du geste parfait et du geste correct ;
  // per : durée d'un balancement de l'appel ; sens : degrés d'erreur à l'entrée par seconde d'erreur, selon la difficulté de la figure (1 à 5) ;
  // retard : retard moyen (s) d'un écran tactile, retiré de l'heure du doigt ; df : largeur des fenêtres selon la difficulté ; etire : allongement du vol au plus, pour qu'une longue suite reste lisible (jamais d'arrêt).
  // part : ce qu'un plongeon rapporte en l'air (20 x coefficient, partagés entre les gestes) et au jury (trois notes sur dix x coefficient) ; parfait : total sans faute des figures les plus dures, série comprise à part.
  const REG = {
    g: 4.6, fen: 0.075, bon: 0.31, per: 1.15, rebonds: 6, choix: 10, choixVite: 5, sens: [105, 125, 150, 175, 200], df: [1.12, 1.04, 0.95, 0.88, 0.82], etire: 1.3, pile: 0.88, retard: 0.035, pure: 7,
    eau: 1.35, jury: 2.6, eauVite: 0.85, juryVite: 0.75, plusTemps: 3, plusMax: 18, plat: 40, part: 20, parfait: 2500, serie: 150,
  };
  // Les figures. n : tours ; p : g groupé, c carpé, t tendu ; r : 1 en avant, -1 en arrière ; df : difficulté en pastilles ;
  // seq : la suite de gestes, propre à chaque figure. a sauter ; s tourner le dos à l'eau, avant le saut ; g croix en bas (groupé), c croix à droite (carpé), t croix en haut (tendu),
  // r même position resserrée à la marque d'un tour, o ouvrir, v vrille (une demie par appui), e entrée, corps droit ; x, ajouté par la règle du vent : croix contre la rafale.
  const F = (nom, n, p, r, df, seq) => ({ nom, n, p, r, df, seq, d: seq[0] === "s" ? -1 : 1 });
  const FIG = {
    goutte: F("La goutte", 0.5, "t", 1, 1, "at"), bouchon: F("Le bouchon", 1, "g", 1, 2, "ago"), trombone: F("Le trombone", 0.5, "c", 1, 2, "aco"), mortier: F("Le mortier", 1, "g", 1, 3, "atgo"),
    pipette: F("La pipette", 0.5, "t", 1, 1, "ate"), gelule: F("La gélule", 1.5, "g", 1, 2, "agoe"), compte: F("Le compte-gouttes", 1.5, "c", 1, 2, "acoe"), pilon: F("Le pilon", 1.5, "g", 1, 3, "atgoe"), spatule: F("La spatule", 1.5, "c", 1, 4, "atcoe"),
    burette: F("La burette", 0.5, "t", 1, 2, "ave"), tire: F("Le tire-bouchon", 0.5, "t", 1, 3, "atvve"), reflux: F("Le reflux", 1.5, "g", -1, 3, "agove"), retour: F("Le retour de lot", 1.5, "c", 1, 4, "acove"), vortex: F("Le vortex", 1.5, "g", 1, 5, "agovve"),
    agitateur: F("L'agitateur", 2, "g", 1, 2, "agro"), dose: F("La double dose", 2.5, "g", 1, 3, "agroe"), essoreuse: F("L'essoreuse", 2.5, "c", 1, 4, "acroe"), centri: F("La centrifugeuse", 3.5, "g", 1, 5, "agrroe"), melangeur: F("Le mélangeur", 2.5, "g", 1, 5, "agrove"),
    siphon: F("Le siphon", 1.5, "g", -1, 2, "sagoe"), cornue: F("La cornue", 1.5, "c", -1, 3, "sacove"), serpentin: F("Le serpentin", 2.5, "g", -1, 4, "sagroe"), alambic: F("L'alambic", 2.5, "c", 1, 5, "sacrove"), hotte: F("La hotte tournante", 1.5, "g", 1, 5, "sagovve"),
    ampoule: F("L'ampoule", 2, "g", 1, 2, "agoco"), autoclave: F("L'autoclave", 2.5, "g", 1, 3, "agocoe"), sas: F("Le sas", 2.5, "c", 1, 4, "acogoe"), chaine: F("La chaîne de lots", 2.5, "g", 1, 5, "agocove"), grand: F("Le grand préparatoire", 2.5, "c", -1, 5, "sacogove"),
  };
  const LISTES = {
    un: ["goutte", "bouchon", "trombone", "mortier"], trois: ["pipette", "gelule", "compte", "pilon", "spatule"], vrille: ["gelule", "burette", "reflux", "retour", "vortex"], duo: ["compte", "burette", "tire", "reflux", "retour"],
    tube: ["gelule", "agitateur", "burette", "dose", "essoreuse"], vent: ["gelule", "compte", "dose", "reflux", "essoreuse"], dos: ["siphon", "gelule", "cornue", "serpentin", "alambic"], finale: ["dose", "cornue", "serpentin", "vortex", "melangeur"],
    enchaine: ["ampoule", "autoclave", "sas", "chaine", "grand"], duo2: ["siphon", "cornue", "melangeur", "sas", "alambic"], haut3: ["siphon", "essoreuse", "cornue", "vortex"], haut10: ["cornue", "autoclave", "melangeur", "alambic"], haut20: ["sas", "alambic", "chaine", "grand"],
    sortVrille: ["cornue", "vortex", "melangeur", "alambic", "hotte"], sortVent: ["siphon", "serpentin", "cornue", "autoclave", "melangeur"], sortChaine: ["autoclave", "sas", "chaine", "grand"],
  };
  // Le coefficient de chaque figure d'une liste, en part de la plus dure : oser rapporte jusqu'à un dixième de plus.
  const PRIX = { 4: [0.9, 0.935, 0.97, 1], 5: [0.91, 0.935, 0.96, 0.98, 1] };
  const NOMS_P = { g: "groupé", c: "carpé", t: "tendu" };
  const dit = f => { const v = f.seq.split("v").length - 1; return (f.n === 0.5 ? "plongeon " : f.n === 1 ? "1 tour " : Math.floor(f.n) + (f.n % 1 ? (f.n > 2 ? " tours ½ " : " tour ½ ") : " tours ")) + (f.d > 0 ? (f.r > 0 ? "avant" : "renversé") : (f.r > 0 ? "retourné" : "arrière")) + (/g.*c|c.*g/.test(f.seq) ? ", enchaîné" : v ? (v > 1 ? ", 1 vrille" : ", ½ vrille") : " " + NOMS_P[f.p]); };
  // Les adversaires des finales : des formes galéniques, leur bonnet, et leur façon de plonger (irr : irrégularité).
  const RIVAUX = [{ nom: "Gélule", a: R, b: C, irr: 0.12 }, { nom: "Sirop", a: "#C4622A", b: Y, irr: 0.2 }, { nom: "Comprimé", a: "#8E86C4", b: C, irr: 0.05 }, { nom: "Ampoule", a: "#3E8FD0", b: "#FFFFFF", irr: 0.16 }, { nom: "Collyre", a: G, b: C, irr: 0.09 }];
  // Les niveaux. h : hauteur du départ (m) ; app : tremplin, dalle ou rocher ; nb : plongeons ; prof : fond annoncé (m) ; l : la liste de figures ;
  // jeu : la règle du niveau ; bt : les boutons du pavé (j jaune, o orange, b bleu) ; fen : largeur des fenêtres, réglée par l'étalon ; k : place à obtenir ; neuf : la fonction qui arrive.
  const NIVEAUX = [
    { titre: "Tremplin de 1 m : l'initiation", court: "le tremplin de 1 m", lieu: "ecole", app: "tremplin", h: 1, prof: 4, nb: 4, l: "un", bt: "j", fen: .5, tol: 3.1, neuf: "saut, position, ouverture" },
    { titre: "Tremplin de 3 m : le bain-marie", court: "le bain-marie", lieu: "bain", app: "tremplin", h: 3, prof: 5, nb: 5, l: "trois", bt: "jb", fen: .55, tol: 1.8, neuf: "entrée corps droit", nouveau: "Bouton bleu : le corps droit, juste avant l'eau" },
    { titre: "Plateforme de 10 m : la vrille", court: "la plateforme de 10 m", lieu: "olympique", app: "dalle", h: 10, prof: 5, nb: 5, l: "vrille", bt: "job", fen: .52, tol: 1.5, neuf: "vrille", nouveau: "Bouton orange : une demi-vrille à chaque appui" },
    { titre: "Synchronisé sur le toit de la PUI", court: "le synchronisé", lieu: "toit", app: "tremplin", h: 5, prof: 5, nb: 6, jeu: "synchro", l: "duo", bt: "job", fen: .5, tol: 1.05, neuf: "à deux", nouveau: "À deux : chaque geste en même temps que l'autre" },
    { titre: "L'éprouvette géante, à la montre", court: "l'éprouvette géante", lieu: "eprouvette", app: "tremplin", h: 5, prof: 9, nb: 99, jeu: "chrono", duree: 60, l: "tube", bt: "job", fen: .45, tol: .8, neuf: "tours resserrés", nouveau: "Resserrez à chaque tour, et 60 s au chrono" },
    { titre: "Haut vol de 18 m : la falaise", court: "la falaise", lieu: "falaise", app: "rocher", h: 18, prof: 14, nb: 6, jeu: "vent", l: "vent", bt: "job", fen: .52, tol: .74, neuf: "rafale à contrer", nouveau: "Le vent : poussez la croix contre la rafale" },
    { titre: "La grotte bleue", court: "la grotte bleue", lieu: "grotte", app: "rocher", h: 10, prof: 12, nb: 7, jeu: "lumiere", l: "dos", bt: "job", fen: .58, tol: .9, neuf: "départ dos à l'eau", nouveau: "Croix à gauche avant le saut : départ dos à l'eau" },
    { titre: "Finale de nuit : 10 m", court: "la finale de nuit", lieu: "nuit", app: "dalle", h: 10, prof: 5, nb: 9, l: "finale", bt: "job", k: 3, fen: .55, tol: .76, neuf: "cinq adversaires", nouveau: "Cinq adversaires, trois places : dosez le risque" },
    { titre: "Le couchant : deux positions", court: "le couchant", lieu: "couchant", app: "rocher", h: 20, prof: 14, nb: 9, l: "enchaine", bt: "job", fen: .55, tol: .84, neuf: "deux positions par vol", nouveau: "Deux positions : ouvrez, puis repliez-vous" },
    { titre: "Synchronisé de nuit : 10 m", court: "le duo de nuit", lieu: "nuit", app: "dalle", h: 10, prof: 5, nb: 9, jeu: "synchro", l: "duo2", bt: "job", k: 2, fen: .55, tol: .82, nouveau: "Tout à deux, dos à l'eau compris : deux places" },
    { titre: "La tournée des hauteurs", court: "les trois hauteurs", lieu: "olympique", app: "tremplin", h: 3, hs: [3, 10, 20, 3, 10, 20, 3, 10, 20, 20], prof: 14, nb: 10, jeu: "tournee", l: "haut10", bt: "job", fen: .55, tol: .85, neuf: "hauteur changeante", nouveau: "Une hauteur différente à chaque plongeon" },
    { titre: "Grande finale au tirage au sort", court: "la grande finale", lieu: "nuit", app: "dalle", h: 10, prof: 5, nb: 10, jeu: "sort", l: "finale", bt: "job", k: 1, fen: .55, tol: .86, neuf: "règle tirée au sort", nouveau: "Vrille, vent ou deux positions : tiré au sort" },
  ];
  const SUITE = [5, 7, 6, 4, 8, 9, 10, 11];   // au-delà des niveaux dessinés, la tournée reprend, plus relevée à chaque fois
  const DUR = { sens: 0.03, plafond: 1.7, suite: 0.92, mini: 0.4 };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = NIVEAUX[i], t = Object.assign({}, c), sup = Math.max(0, n - M + 1);
    t.n = n; t.i = i; t.c = 1 + n / 2; t.obj = 1000 * t.c; t.dur = Math.min(DUR.plafond, 1 + DUR.sens * n);
    if (sup) { t.titre = "Reprise " + sup + " : " + c.court; { const u = Math.max(DUR.mini, Math.pow(DUR.suite, sup)); t.fen = c.fen * u; t.tol = c.tol * u; } if (t.k) t.k = Math.min(t.k, 2); delete t.nouveau; delete t.neuf; if (sup % 3 === 1) t.nouveau = "La tournée reprend, plus relevée : " + c.court; }
    // Le coefficient de la figure la plus dure, pour qu'un niveau sans faute vaille le même multiple de sa base partout. Contre la montre, la base est de douze plongeons environ.
    t.co = REG.parfait * t.c / ((t.duree ? 12.3 : t.nb) * (REG.part + 30)) / (t.jeu === "lumiere" ? 1.25 : 1); t.bs = REG.serie * t.c / ((t.duree ? 13 : t.nb) - 1);
    t.objectif = t.k === 1 ? "Gagner le concours, en " + t.nb + " plongeons" : t.k ? "Finir dans les " + t.k + " premiers, en " + t.nb + " plongeons" : "Réunir " + mille(t.obj) + " points en " + (t.duree ? t.duree + " secondes" : t.nb + " plongeons");
    return t;
  }
  const melange = g => () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  // À armes égales : tout ce qui se tire (élan, tempo, rafales, règle du jour, points des adversaires) dépend du niveau et du rang du plongeon, jamais de la partie ni du joueur.
  function creer(n, graine) {
    const T = tour(n), gr = Math.floor(graine || 0) + n * 7919 + 127, al = melange(gr), s = {
      n, T, al, gr, t: 0, acc: 0, tp: 0, phase: "choix", i: 0, h: T.h, app: T.app, cartes: [], prix: [], sel: 0, conseil: 0, fig: null, co: 0, tier: 0, av: 0, jeu: null, total: 0, score: 0, du: 0, serie: 0, reste: T.duree || 0, plus: 0, vol: null, notes: [], dernier: null,
      evt: [], appuis: [], temps: [], pertes: {}, fini: false, reussi: false, place: 0, stats: { plongeons: 0, pures: 0, serie: 0, tours: 0, meilleur: 0, hauteur: 0 },
    };
    if (T.k) {
      // Les adversaires, dans la même unité que le joueur : celui qu'il faut dépasser finit à la base du niveau ; les autres s'étagent autour.
      const dep = Math.floor(al() * 5); s.riv = [0, 1, 2, 3, 4].map(i => { const r = RIVAUX[(dep + i * 2) % 5], but = T.obj * (i < T.k - 1 ? 1 + 0.22 * (T.k - 1 - i) : 1 - 0.13 * (i - T.k + 1)) - 10, pts = []; for (let j = 0; j < T.nb; j++) pts.push(1 + (al() - 0.5) * 2 * r.irr); const som = pts.reduce((a, b) => a + b, 0); let c = 0, d = 0; return Object.assign({ pts: pts.map(x => { c += x / som * but; const v = Math.round(c / 10) * 10 - d; d += v; return v; }) }, r); });
    }
    s.cible = T.obj; tirer(s); return s;
  }
  const cumul = (r, j) => r.pts.slice(0, j).reduce((a, b) => a + b, 0), place = (s, j) => s.riv ? 1 + s.riv.filter(r => cumul(r, j) >= Math.max(10, s.score)).length : 0;
  // La liste du plongeon, selon la hauteur et la règle du niveau, et le conseil du jury : la figure la plus sûre qui suffit à tenir la marque, jamais trop dure pour le dernier plongeon réussi.
  function tirer(s) {
    const T = s.T; s.al = melange(s.gr + 104729 * (s.i + 1)); if (T.hs) { s.h = T.hs[s.i % T.hs.length]; s.app = s.h < 6 ? "tremplin" : "dalle"; }
    s.jeu = T.jeu === "sort" ? ["vrille", "vent", "chaine"][(s.i + Math.floor(s.i / 3) + s.n % 3) % 3] : T.jeu === "tournee" ? null : T.jeu;
    s.cartes = LISTES[T.jeu === "sort" ? { vrille: "sortVrille", vent: "sortVent", chaine: "sortChaine" }[s.jeu] : T.hs ? "haut" + s.h : T.l].map(k => FIG[k]); s.prix = s.cartes.map((f, i) => Math.round(T.co * PRIX[s.cartes.length][i] * 2) / 2); s.phase = "choix"; s.tp = 0;
    const il = T.duree ? T.obj / 9 : Math.max(0, T.obj * 1.15 - s.score) / (T.nb - s.i), i = s.prix.findIndex(c => c * 30 >= il), m = s.dernier ? s.dernier.trois / 3 : 7, plaf = m > 6.5 ? s.cartes.length - 2 : m > 3.5 ? 2 : 1; s.conseil = borne(i < 0 ? 4 : i, 0, Math.min(plaf, s.cartes.length - 2)); s.sel = s.conseil;
  }
  const dire = (s, k, o) => s.evt.push(Object.assign({ k }, o));
  // Le seul compte de points : ce qui s'ajoute ici est ce que la salle affiche, à l'unité ; l'évènement porte exactement ce que le score du haut a gagné.
  function gagner(s, x, quoi, i) { if (x <= 0) return 0; s.total += x; const n = Math.min(3000 * s.T.c, Math.floor(s.total + 1e-6)), d = n - s.score; s.score = n; if (d) dire(s, "gain", { v: d, quoi, i }); return d; }
  function choisir(s, i, seul) {   // seul : personne n'a choisi à temps, le conseil du jury est pris
    if (s.phase !== "choix") return; if (!seul) noter(s, false, true); s.tier = borne(i, 0, s.cartes.length - 1); s.sel = s.tier; s.fig = s.cartes[s.tier]; s.co = s.prix[s.tier]; s.phase = "appel"; s.tp = 0; s.dos = -1; s.trop = 0; s.gains = 0;
    // L'appel : un balancement après l'autre ; l'anneau se referme à chaque creux. En duo, le partenaire part au deuxième. Dans la grotte, un seul creux sur plusieurs est doré.
    s.per = REG.per * (s.jeu === "synchro" ? 1 : 0.84 + 0.32 * s.al()) * (s.app === "tremplin" ? 1 : 1.1) * (s.T.jeu === "chrono" ? 0.85 : 1); s.prem = s.per * (s.jeu === "synchro" ? 0.8 : 0.85 + 0.6 * s.al()); s.or = s.jeu === "lumiere" ? 1 + Math.floor(s.al() * 2) : -1; s.suite = suiteDe(s); s.k0 = s.suite.indexOf("a") + 1; s.u = s.al() * 2 - 1; s.part = s.jeu === "synchro" ? programme(s.suite.slice(s.k0), s.fig, dureeVol(s.h, s.app, 0.9), s.u) : null; dire(s, "choisi");
  }
  // La suite de gestes de la figure à ce niveau : la rafale s'ajoute avant l'entrée, ou à la fin.
  const suiteDe = (s, f) => { const q = (f || s.fig).seq; return s.jeu !== "vent" ? q : q.endsWith("e") ? q.slice(0, -1) + "xe" : q + "x"; };
  const creux = (s, i) => s.prem + i * s.per, prochain = s => Math.max(0, Math.ceil((s.tp + s.av - s.prem - s.per * 0.35) / s.per));
  const fenetre = s => REG.fen * s.T.fen * (s.fig ? REG.df[s.fig.df - 1] : 1);
  const qual = (s, e) => { e = Math.abs(e); const f = fenetre(s), b = REG.bon * s.T.tol * (s.fig ? REG.df[s.fig.df - 1] : 1); return e <= f ? 1 - (1 - REG.pile) * Math.pow(e / f, 1.2) : e >= b ? 0 : REG.pile * Math.pow(1 - (e - f) / (b - f), 1.2); };   // dans la fenêtre, le geste est parfait ; plus près du cœur, il rapporte encore un peu
  // Ce que vaut un geste en points, de 0 à 1 : dans le vert, presque tout ; au-delà, de moins en moins ; pile, un peu plus.
  const ligne = (L, x) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return mel(L[i - 1][1], L[i][1], (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };
  const valeur = q => ligne([[0, 0], [0.55, 0.82], [REG.pile, 0.9], [1, 1]], q);
  // La sévérité des juges : un plongeon fait tout en vert vaut plus de neuf ; au-dessus, la justesse seule ; un geste manqué fait tomber la note.
  const JUGE = [[0, 0], [0.2, 0.36], [0.4, 0.66], [0.58, 0.9], [0.76, 0.93], [0.9, 0.96], [1, 1]];
  // Un geste parfait ne coûte presque rien à l'entrée ; au-delà, chaque dixième de seconde penche le corps.
  const mort = (s, e) => { const f = fenetre(s), a = Math.abs(e); return Math.sign(e) * (0.25 * Math.min(a, f) + Math.max(0, a - f)); };
  // Le programme du vol : l'instant de chaque geste, d'après le temps qu'il faut pour le lire et le faire. Un vol trop court pour la suite s'étire un peu.
  const PREMIER = { g: 0.44, c: 0.46, t: 0.46, v: 0.52, x: 0.7, e: 0.6 }, ECART = { o: 0.5, r: 0.48, v: 0.44, c: 0.46, g: 0.45, t: 0.45, x: 0.6, e: 0.42 };
  const dureeVol = (h, app, q) => { const v0 = (app === "tremplin" ? 3.6 : 2.5) * (0.88 + 0.12 * q); return (v0 + Math.sqrt(v0 * v0 + 2 * REG.g * Math.max(0.2, h - 0.15))) / REG.g; };
  function programme(seq, f, T0, u) {   // u, de -1 à 1 : le tempo du jour, un peu différent à chaque plongeon
    const L = seq.split("").map(k => ({ k, t: 0 })), der = seq[seq.length - 1], mini = L.map((a, i) => i ? ECART[a.k] : PREMIER[a.k]), S = mini.reduce((a, b) => a + b, 0), marge = der === "e" ? 0.1 : 0.42;
    const Tf = Math.max(T0, Math.min(T0 * REG.etire, S + marge)), but = der === "e" ? Tf - marge : Math.min(Tf - marge, S + (Tf - marge - S) * 0.8), reste = but - S, po = L.map((a, i) => i ? (a.k === "o" || a.k === "r" ? 2 : 1) : 0.45), sp = po.reduce((a, b) => a + b, 0); let t = 0;
    L.forEach((a, i) => { t += reste > 0 ? mini[i] + reste * po[i] / sp : mini[i] * but / S; a.t = t; });
    if (reste > 0) { const n = der === "e" ? L.length - 1 : L.length, f1 = n ? L[n - 1].t : 0, haut = n < L.length ? L[n].t - 0.38 : Tf - 0.52, bas = Math.min(f1, S - (n < L.length ? mini[n] : 0)) * 0.95, v = u || 0, vise = v > 0 ? mel(f1, Math.max(f1, haut), v) : mel(f1, bas, -v); for (let i = 0; i < n; i++) L[i].t *= vise / f1; }
    L.forEach((a, i) => { a.lim = i < L.length - 1 ? Math.min(0.33, (L[i + 1].t - a.t) * 0.64) : 9; });
    let plie = -1, G0 = 0, p = "g"; for (const a of L) { if (a.k === "g" || a.k === "c") { p = a.k; if (plie < 0) plie = a.t; } if (a.k === "r") a.p = p; if (a.k === "o" && plie >= 0) { G0 += a.t - plie; plie = -1; } }
    const k = { g: 0.3, c: 0.42, t: 0.55 }[f.p], A = 2 * PI * f.n; return { plan: L, Tf, A, k, w: A / (G0 + k * (Tf - G0)) };
  }
  // Le même vol, fait sans une faute : où en est le corps à l'instant t. Sert au partenaire, aux dessins de la liste et aux règles.
  function ideal(V, t) {
    let th = 0, gr = 0, gp = "g", tau = 0, vr = 0, ten = 0, al = 0, dern = -1, plie = -1, pt = 0; for (const a of V.plan) if (a.k === "o") dern = a.t;
    const av = (a, b, v) => { const d = Math.min(t, b) - a; if (d > 0) th += d * v; };
    for (const a of V.plan) { if ((a.k === "g" || a.k === "c") && plie < 0) { av(pt, a.t, V.w * V.k); pt = plie = a.t; if (t >= a.t) gp = a.k; } if (a.k === "o" && plie >= 0) { av(plie, a.t, V.w); if (t >= plie) gr = Math.max(borne((t - plie) / 0.15, 0, 1) * borne(1 - (t - a.t) / 0.17, 0, 1), 0); pt = a.t; plie = -1; } if (a.k === "t") ten = doux((t - a.t) / 0.16); if (a.k === "v" && t > a.t) { const u = (t - a.t) / 0.5; tau += PI * doux(u); if (u < 1) vr = Math.sin(PI * u); } if (a.k === "e") al = doux((t - a.t + 0.02) / 0.1); }
    if (t > pt) th = dern < 0 ? V.A * t / V.Tf : t > dern ? mel(th, V.A, (t - dern) / Math.max(0.05, V.Tf - dern)) : th + (t - pt) * V.w * V.k;
    return { t, Tf: V.Tf, th: Math.min(th, V.A), gr, gp, tau, vr, ten, al, but: t > dern, tl: dern, eps: 0 };
  }
  // Ce que rapporte un geste, tout de suite : sa part des points en l'air.
  const NOMS_E = { s: "dos", g: "tient", c: "carpe", r: "marque", t: "tend", v: "vrille", x: "cote", o: "lache", e: "aligne" };
  const payer = (s, q, i) => { const x = valeur(q) * REG.part * s.co * (s.vol && s.vol.or ? 1.25 : 1) / s.suite.length; s.gains += x; return gagner(s, x, "geste", i); };
  // Le départ. q : qualité de l'impulsion ; dec : décalage avec le partenaire, en synchronisé.
  function partir(s, seul) {
    const sync = s.jeu === "synchro", i = sync ? 1 : prochain(s), e = seul ? 9 : s.tp + s.av - creux(s, i), q0 = qual(s, e), mec = !seul && q0 > PEU && mecanique(s), q = mec ? PEU : q0, f = s.fig, P0 = s.part ? Object.assign({}, s.part, { plan: s.part.plan.map(a => Object.assign({}, a)) }) : programme(s.suite.slice(s.k0), f, dureeVol(s.h, s.app, q), s.u), dec = sync && !seul ? borne(e, -0.3, 0.3) : 0, oubli = s.k0 > 1 && s.dos < 0;
    for (const a of P0.plan) { a.t -= dec; if (a.k === "x") a.cote = s.al() < 0.5 ? 0 : 1; }
    s.vol = Object.assign(P0, { t: 0, ip: 0, x0: 0.15, vx: (1.7 + 0.03 * s.h) / P0.Tf, y0: s.h + 0.95, th: 0, gr: 0, gp: "g", pli: 0, ouvert: false, eps: 0, derive: -48 * (1 - q) * (1 - q) - (oubli ? 12 : 0), flou: /e/.test(s.suite) ? 24 : 0, dv: 0, vt: -9, tau: 0, vr: 0, ten: -9, al: -9, tl: -1, d: f.d < 0 && !oubli ? -1 : 1, qs: f.d < 0 ? (oubli ? 0 : 1) : undefined, imp: q, eImp: e, dec, or: s.or >= 0 && i === s.or && q > 0.15, coupe: s.jeu === "lumiere" ? 0.34 : 0, sens: REG.sens[f.df - 1] * s.T.dur });
    s.vol.but = !P0.plan.some(a => a.k === "o"); s.phase = "vol"; s.tp = 0; dire(s, "depart", { q, or: s.vol.or, e, mec }); payer(s, q, s.k0 - 1);
  }
  const attenduVol = s => s.vol && s.vol.plan[s.vol.ip];
  // La commande du pavé qu'attend un geste : J, O, B les boutons jaune, orange, bleu ; h, d, b, g la croix.
  const commande = a => ({ s: "g", a: "J", g: "b", c: "d", t: "h", o: "J", v: "O", e: "B" })[a.k] || (a.k === "r" ? (a.p === "c" ? "d" : "b") : a.cote ? "d" : "g");
  // Un geste est jugé une fois : sa qualité, son effet sur le corps, ses points, et ce qu'il coûtera à l'entrée.
  function juger(s, a, e, juste) {
    const v = s.vol, q0 = juste === false ? 0 : qual(s, e), mec = q0 > PEU && mecanique(s), q = mec ? PEU : q0, sg = e < 0 ? -1 : 1, k = a.k; a.q = q; a.e = e; a.fait = v.t; v.ip++;
    if (k === "g" || k === "c") { v.pli = 1; v.gp = k; v.ouvert = false; v.derive -= (1 - q) * 14; } else if (k === "r") v.derive -= (1 - q) * 10; else if (k === "t") { v.ten = v.t; v.derive += sg * (1 - q) * 9; }
    else if (k === "v") { v.dv++; v.vt = v.t; v.derive += sg * (1 - q) * 8; } else if (k === "x") v.derive += (juste === false ? 28 : (1 - q) * 16) * (a.cote ? -1 : 1);
    else if (k === "o") { v.pli = 0; v.ouvert = true; const der = !v.plan.slice(v.ip).some(x => x.k === "o"); v.eps += mort(s, e) * v.sens * (der && !v.plan.slice(v.ip).length ? 1 : 0.55); if (der) { v.but = true; v.tl = v.t; } a.der = der; } else if (k === "e") { v.flou = 0; v.al = v.t; v.eps += mort(s, e) * v.sens * 0.8; }
    dire(s, NOMS_E[k], { q, e, i: v.ip - 1, juste: juste !== false, der: a.der, mec }); payer(s, q, s.k0 + v.ip - 1);
  }
  // Un geste oublié : le corps le montre, la figure continue.
  function manquer(s, a) {
    const v = s.vol, k = a.k; a.q = 0; a.e = 9; a.fait = v.t; v.ip++; if (k === "g" || k === "c" || k === "r" || k === "e") v.derive -= k === "r" ? 10 : 14; else if (k === "t" || k === "v") v.derive += 9; else if (k === "x") v.derive += 20 * (a.cote ? -1 : 1);
    else if (k === "o") { v.eps += v.pli ? 34 : -34; v.pli = 0; v.ouvert = true; if (!v.plan.slice(v.ip).some(x => x.k === "o")) { v.but = true; v.tl = v.t; } } dire(s, "rate", { quoi: k, i: v.ip - 1 });
  }
  // Un bouton sert encore si la suite l'attend ; sinon il est éteint au pavé, et l'appuyer ne coûte rien.
  const utile = (s, k) => s.phase === "appel" ? k === "J" : s.phase === "vol" && ("hdbg".includes(k) || s.vol.plan.some((a, i) => i >= s.vol.ip && commande(a) === k));
  // Marteler n'est pas plonger. Quatre signes : trois appuis inutiles parmi les sept derniers du saut et du vol ; un seul, si les autres
  // tombent en moyenne à plus d'un quart de seconde de leur instant (deux fois l'écart d'un joueur maladroit) ; un rythme de machine entre eux, dont un inutile ; ou une cadence lente (plus de 0,6 s),
  // tenue sans jamais la casser d'un plongeon à l'autre. Les gestes ne valent alors presque rien, jusqu'à ce que le joueur regarde de nouveau, et l'écran le dit : « Lisez les signes ».
  // Les appuis du jury et du choix ne sont jamais comptés comme inutiles : ils disent seulement si la cadence lente a continué. Qui tape vite pour passer le jury n'y perd rien.
  // Un appui : [heure, inutile, numéro du plongeon, hors du saut et du vol, écart à l'instant juste].
  function noter(s, vain, repos, e) { const x = [s.t + s.av, vain ? 1 : 0, s.i, repos ? 1 : 0, Math.abs(e || 0)], L = s.appuis, B = s.temps; B.push(x); if (B.length > 7) B.shift(); if (!repos) { L.push(x); if (L.length > 7) L.shift(); } }
  const ecarts = (L, k) => L.slice(1).map((x, i) => k && x[2] !== L[i][2] ? 0 : x[0] - L[i][0]).filter(d => d > 0).sort((a, b) => a - b);
  function mecanique(s) {
    const v = s.appuis.reduce((a, x) => a + x[1], 0); if (v > 2) return true; const J = s.appuis.filter(x => !x[1]); if (v && J.length > 2 && J.reduce((a, x) => a + x[4], 0) / J.length > 0.24) return true;
    const D = ecarts(s.appuis, 1); if (v && D.length > 2 && D[D.length - 1] < 1.35 * D[0] + 0.02) return true;
    const B = ecarts(s.temps), m = (B[2] + B[3]) / 2; return B.length > 5 && B[0] > 0.6 && B[5] < 2.3 * m && s.temps.some(x => x[1] || x[3]) && B.every(d => Math.abs(d - m * Math.max(1, Math.round(d / m))) < 0.2 * m);
  }
  const PEU = 0.1;
  // Un appui au pavé. Une commande qui ne sert à rien à ce moment est en trop : la première est pardonnée, les suivantes se paient à la note.
  function faire(s, k) {
    if (s.fini) return; if (s.phase === "eau" || s.phase === "jury") noter(s, false, true); if (s.phase === "appel" || s.phase === "vol") { const ph = s.phase, a = ph === "vol" && attenduVol(s); const bon = ph === "appel" ? k === "J" || k === "g" && s.k0 > 1 && s.dos < 0 : a && commande(a) === k && s.vol.t + s.av - a.t > -0.45; noter(s, !bon, false, bon && ph === "vol" ? s.vol.t + s.av - a.t : bon && k === "J" ? s.tp + s.av - creux(s, s.jeu === "synchro" ? 1 : prochain(s)) : 0); } if (s.phase === "appel") { if (k === "J") partir(s); else if (k === "g" && s.k0 > 1 && s.dos < 0) { s.dos = s.tp; dire(s, "dos", { q: 1, e: 0, i: -2 }); payer(s, 1, 0); } return; }
    if (s.phase !== "vol") return; const a = attenduVol(s); if (!a) return; if (!utile(s, k)) return; const e = s.vol.t + s.av - a.t, bon = commande(a) === k;
    if (bon && e > -0.45) return juger(s, a, e); if (a.k === "x" && (k === "g" || k === "d") && e > -0.4) return juger(s, a, e, false); s.trop++; dire(s, "autre", { voulu: bon ? 0 : 1 });
  }
  // La note d'un juge : quatre parts visibles (impulsion, figure, ouverture, entrée), très baissée à plat, un peu quand deux gestes manquent (figure non reconnue).
  const COURBE = [[0, 10], [5, 9.6], [10, 8.5], [20, 6.2], [35, 3.4], [55, 1.4], [90, 0.4]];
  const entree = e => { e = Math.abs(e); for (let i = 1; i < COURBE.length; i++) if (e <= COURBE[i][0]) return mel(COURBE[i - 1][1], COURBE[i][1], (e - COURBE[i - 1][0]) / (COURBE[i][0] - COURBE[i - 1][0])); return 0.4; };
  function entrer(s) {
    const v = s.vol, f = s.fig, reste = v.plan.slice(v.ip), bombe = reste.some(a => a.k === "o") && v.pli; for (const a of reste) { a.q = 0; a.e = 9; if (a.k === "o" && !bombe) v.eps -= 40; } v.but = true;
    const eps = bombe ? 90 : borne(v.eps + v.derive + v.flou, -88, 88), E = bombe ? 0.4 : entree(eps), moy = r => { const L = v.plan.filter(a => r.test(a.k)).map(a => a.q); if (v.qs !== undefined && r.test("s")) L.push(v.qs); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : -1; }, sync = s.jeu === "synchro";
    const parts = [["Impulsion", v.imp, sync ? 3.5 : 2.5], ["Figure", moy(/[sgcrtvx]/), 3], ["Ouverture", moy(/o/), sync ? 1.5 : 2], ["Entrée", E / 10, 2.5]].filter(p => p[1] >= 0), sp = parts.reduce((a, p) => a + p[2], 0), plat = bombe || Math.abs(eps) > REG.plat, manques = v.plan.filter(a => a.q < 0.12).length + (v.imp < 0.12 ? 1 : 0), demi = plat || manques > 1, trop = Math.max(0, s.trop - 1);
    const reduc = (plat ? 0.7 : demi ? 0.85 : 1) * Math.max(0.25, 1 - 0.15 * trop), dure = x => 10 * ligne(JUGE, borne(x, 0, 1)) * reduc, base = dure(parts.reduce((a, p) => a + p[1] * p[2], 0) / sp);
    // Cinq juges, chacun son œil : l'un regarde surtout l'impulsion, l'autre la figure, l'ouverture, l'entrée, le dernier l'ensemble. Au centième, sans tirage.
    const oeil = n => { const p = parts.find(q => q[0] === n); return p ? dure(p[1]) : base; }; s.notes = ["Impulsion", "Figure", "Ouverture", "Entrée", ""].map(n => Math.round(borne(base * 0.82 + oeil(n) * 0.18, 0, 10) * 100) / 100); const tri = s.notes.slice().sort((a, b) => a - b), trois = Math.round((tri[1] + tri[2] + tri[3]) * 100) / 100;
    const pure = !bombe && Math.abs(eps) <= REG.pure, co = s.co * (v.or ? 1.25 : 1); s.serie = pure ? s.serie + 1 : 0; const bonus = pure && s.serie > 1 ? s.T.bs : 0;
    s.du = trois * co + bonus; const pts = s.gains + s.du, st = s.stats; st.plongeons++; for (const a of [{ k: "a", q: v.imp, e: v.eImp }].concat(v.plan)) { const L = s.pertes[a.k] = s.pertes[a.k] || [0, 0]; L[0] += 1 - valeur(a.q); L[1] += (1 - a.q) * (a.e > 1 ? 0 : a.e); } if (pure) st.pures++; st.serie = Math.max(st.serie, s.serie); st.tours += f.n; st.meilleur = Math.max(st.meilleur, Math.floor(pts)); st.hauteur = Math.max(st.hauteur, s.h);
    if (s.T.jeu === "chrono" && pure && s.plus < REG.plusMax) { s.plus += REG.plusTemps; s.reste += REG.plusTemps; }
    s.dernier = { eps, bombe, pure, plat, manques, demi, trop, pts, co, bonus, trois, base, parts: parts.map(p => ({ nom: p[0], q: p[1], max: p[2] / sp * 10 })), gicle: bombe ? 1.25 : borne(Math.pow(Math.abs(eps) / 62, 0.8), 0.06, 1.15) }; s.phase = "eau"; s.tp = 0; dire(s, "entre", s.dernier);
  }
  const vite = s => s.T.jeu === "chrono";
  // Les points du jury tombent une fois les cartons levés ; aussitôt, contre la montre.
  const regler = s => { if (s.du) { const x = s.du; s.du = 0; s.dernier.gain = gagner(s, x, "note"); } };
  function petit(s, dt) {
    s.t += dt; s.tp += dt; if (s.T.duree && s.phase !== "fin" && (s.i || s.phase !== "choix")) s.reste = Math.max(0, s.reste - dt);
    if (s.phase === "choix") { if (s.tp >= (vite(s) ? REG.choixVite : REG.choix)) choisir(s, s.conseil, true); }
    else if (s.phase === "appel") {
      // Personne ne touche : le partenaire part et vous emporte, ou l'arbitre siffle le départ. Le plongeon est manqué, jamais bloqué.
      if (s.tp >= (s.jeu === "synchro" ? creux(s, 1) + 0.55 : creux(s, REG.rebonds - 1) + 0.4)) { dire(s, "siffle"); partir(s, true); }
    } else if (s.phase === "vol") {
      const v = s.vol; v.t += dt; for (let a; (a = attenduVol(s));) { if (v.t > a.t + a.lim) manquer(s, a); else break; }
      // Replié, il tourne vite ; ouvert, il finit son angle jusqu'à l'eau.
      v.gr += borne((v.pli && !v.ouvert ? 1 : 0) - v.gr, -dt / 0.17, dt / 0.15);
      const rem = Math.max(0.03, v.Tf - v.t), wo = v.but ? borne((v.A + (v.eps + v.derive + v.flou) * RAD - v.th) / rem, -3, Math.max(9, v.w * 1.8)) : v.w * v.k; v.th += mel(wo, v.w, v.gr * v.gr) * dt;
      { const u = (v.t - v.vt) / 0.5; v.tau = PI * (v.dv - (v.dv && u < 1 ? 1 - doux(u) : 0)); v.vr = u < 1 ? Math.sin(PI * borne(u, 0, 1)) : 0; }
      if (v.t >= v.Tf) entrer(s);
    } else if (s.phase === "eau") { if (vite(s) && s.tp > 0.12) regler(s); if (s.tp >= (vite(s) ? REG.eauVite : REG.eau)) { s.phase = "jury"; s.tp = 0; dire(s, "jury"); } }
    else if (s.phase === "jury") { if (s.tp > 1.05) regler(s); if (s.tp >= (vite(s) ? REG.juryVite : REG.jury)) suivant(s); }
  }
  function suivant(s) {
    regler(s); s.i++; if (s.i < s.T.nb && !(s.T.duree && s.reste <= 0)) { tirer(s); dire(s, "tour"); return; }
    s.fini = true; s.phase = "fin"; s.place = place(s, s.T.nb); s.reussi = s.score >= s.T.obj; dire(s, "fin");
  }
  // Un toucher pendant le jury passe au plongeon suivant, une fois les notes lues.
  const passer = s => { if (s.phase === "jury" && s.tp > (vite(s) ? 0.3 : 1.4)) { noter(s, false, true); suivant(s); return true; } return false; };
  // Pas fixes sur le temps réel : un appareil lent ne ralentit pas le jeu.
  function pas(s, dt) { s.acc += Math.min(0.5, dt); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; petit(s, PAS); } }
  const score = s => s.score;
  // Ce que le jeu attend maintenant ; cmd : la commande du pavé ; dans : secondes avant le geste parfait. Sert aux repères, au banc et à l'étalon.
  function attendu(s) {
    if (s.phase === "choix") return { t: "choix" };
    if (s.phase === "appel") { const i = s.jeu === "synchro" ? 1 : prochain(s), dans = creux(s, i) - s.tp - s.av; return s.k0 > 1 && s.dos < 0 ? { t: "geste", k: "s", cmd: "g", dans, i: -2, libre: 1 } : { t: "appel", k: "a", cmd: "J", dans, i, or: i === s.or }; }
    if (s.phase === "vol") { const a = attenduVol(s); return a ? { t: "geste", k: a.k, cmd: commande(a), dans: a.t - s.vol.t - s.av, cote: a.cote, i: s.vol.ip } : { t: "rien" }; }
    return { t: s.phase };
  }
  /* ================= Le dessin : outils ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), teinte = (c, k) => { const q = hex(c), v = k < 0 ? 0 : 255; k = Math.abs(k); return "#" + q.map(x => Math.round(x + (v - x) * k).toString(16).padStart(2, "0")).join(""); }, voile = (c, a) => "rgba(" + hex(c).join() + "," + a + ")";
  const lin = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(i / (L.length - 1), c)); return q; };
  const poly = (g, L, c) => { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } };
  const rond = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } }, ell = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } };
  const boite = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const teinteVers = (c, d, k) => { const a = hex(c), b = hex(d); return "#" + a.map((x, i) => Math.round(mel(x, b[i], k)).toString(16).padStart(2, "0")).join(""); };
  const HALOS = {}, lueur = (g, x, y, r, c, a) => { if (a <= 0.01) return; const h = HALOS[c] || (HALOS[c] = (() => { const t = toile(96, 96), k = t.getContext("2d"), q = k.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, voile(c, 1)); q.addColorStop(0.3, voile(c, 0.4)); q.addColorStop(1, voile(c, 0)); k.fillStyle = q; k.fillRect(0, 0, 96, 96); return t; })()); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.min(1, a); g.drawImage(h, x - r, y - r, 2 * r, 2 * r); g.restore(); };
  // Bruit de valeur en octaves : roche, nuages, carreaux.
  function bruit(g) {
    const h = melange(g), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = h();
    const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (m, n) => T[((m & 63) + ((n & 63) << 6)) & 4095]; return mel(mel(q(i, j), q(i + 1, j), a), mel(q(i, j + 1), q(i + 1, j + 1), a), b); };
    return (x, y, o) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < (o || 4); i++) { s += a * v(x, y); t += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return s / t; };
  }
  // Les vaguelettes (pentes en x et en z, hauteur) et le réseau de lumière du fond : deux motifs sans couture de 256 et 128 de côté.
  let PENTES = null, CAUST = null;
  function pentes() {
    if (PENTES) return PENTES; const n = 256, h = melange(77), X = new Float32Array(n * n), Z = new Float32Array(n * n), Q = new Float32Array(n * n), S = new Float32Array(n), O0 = []; for (let i = 0; i < n; i++) S[i] = Math.sin(i / n * 6.283185);
    for (let i = 0; i < 24; i++) { const f = 2 + Math.floor(Math.pow(h(), 1.6) * 22), a = (h() - 0.5) * 2.4, kx = Math.round(f * Math.sin(a)), kz = Math.max(1, Math.round(f * Math.cos(a))); O0.push([kx, kz, Math.floor(h() * n), 1 / Math.pow(Math.hypot(kx, kz), 1.25)]); }
    let m = 0, mq = 0; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { let a = 0, b = 0, c = 0; for (const o of O0) { const p = o[0] * x + o[1] * z + o[2], co = S[(p + 64) & 255] * o[3]; a += co * o[0]; b += co * o[1]; c += S[p & 255] * o[3]; } const i = z * n + x; X[i] = a; Z[i] = b; Q[i] = c; m += b * b; mq += c * c; }
    m = 1 / Math.sqrt(m / n / n); mq = 1 / Math.sqrt(mq / n / n); for (let i = 0; i < n * n; i++) { X[i] *= m; Z[i] *= m; Q[i] *= mq; } return PENTES = { X, Z, Q };
  }
  function caustiques() {
    if (CAUST) return CAUST; const n = 128, D = new Float32Array(n * n), h = melange(5), G0 = []; for (let i = 0; i < 24; i++) G0.push([h() * n, h() * n]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = x + 4 * Math.sin(y / n * 12.566) + 2.4 * Math.sin(x / n * 18.85), py = y + 4 * Math.cos(x / n * 12.566); let a = 1e9, b = 1e9;
      for (const q of G0) { let dx = Math.abs(px - q[0]) % n, dy = Math.abs(py - q[1]) % n; dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      D[y * n + x] = Math.pow(borne(1 - (Math.sqrt(b) - Math.sqrt(a)) / 11, 0, 1), 1.7);
    }
    return CAUST = D;
  }

  /* ================= Les lieux ================= */
  // Couleurs de l'eau et du sol (rouge, vert, bleu) ; pf : fond (m) ; zp : bord lointain du bassin ; zs : fin de la plage ; zb : mur du fond ; yc : plafond ; mer : pas de bassin ;
  // reflet : part du lointain réfléchi ; feu : couleur de la lumière ; soleil : abscisse à l'écran ; brume : voile sous l'eau ; amb : teinte du lieu sur ce qui s'y trouve.
  const LIEUX = {
    ecole: { eau: [20, 172, 204], fond: [176, 238, 242], prof: [0, 104, 146], sol: [222, 210, 240], joint: 0.16, pf: 4, zp: 7, zs: 11, zb: 17, yc: 11, feu: "#FFECCB", caust: 95, mou: 0.45, brume: 0.05, rangs: 3 },
    bain: { eau: [22, 158, 130], fond: [184, 236, 196], prof: [4, 88, 82], sol: [186, 132, 92], joint: 0.2, pf: 5, zp: 7, zs: 10.5, zb: 15, yc: 11, feu: "#FFC67C", caust: 90, mou: 0.6, brume: 0.07, rangs: 2, vapeur: 1, amb: ["#8A4418", 0.12] },
    olympique: { eau: [0, 130, 208], fond: [140, 214, 248], prof: [0, 62, 136], sol: [126, 146, 194], joint: 0.12, pf: 5, zp: 8.5, zs: 12, zb: 26, yc: 19, feu: "#E6F0FF", caust: 80, mou: 0.75, brume: 0.045, rangs: 9 },
    toit: { eau: [4, 146, 226], fond: [166, 230, 252], prof: [0, 82, 172], sol: [240, 232, 220], joint: 0.12, pf: 5, zp: 7, zs: 10.5, zb: 60, dehors: 1, feu: "#FFF6D6", soleil: 292, caust: 135, mou: 0.2, brume: 0.045, rangs: 2 },
    falaise: { mer: 1, eau: [8, 118, 150], fond: [22, 160, 170], prof: [2, 60, 104], pf: 14, zp: 60, zs: 1e4, dehors: 1, feu: "#FFF6D6", soleil: 286, caust: 60, brume: 0.075, houle: 1, clair: 0.18 },
    couchant: { mer: 1, eau: [70, 62, 118], fond: [150, 90, 120], prof: [30, 24, 72], pf: 14, zp: 60, zs: 1e4, dehors: 1, feu: "#FFC27A", soleil: 236, caust: 30, brume: 0.085, houle: 1, soir: 1, clair: 0.1, amb: ["#4A1F5E", 0.3] },
    grotte: { mer: 1, eau: [0, 92, 178], fond: [40, 206, 255], prof: [0, 26, 84], pf: 12, zp: 60, zs: 1e4, zb: 15, feu: "#8FE9FF", caust: 120, brume: 0.075, houle: 0.35, lumineux: 1, clair: 0, amb: ["#0A2C74", 0.36] },
    nuit: { eau: [0, 112, 226], fond: [84, 198, 255], prof: [0, 46, 146], sol: [58, 44, 122], joint: 0.12, pf: 5, zp: 8.5, zs: 12, zb: 60, dehors: 1, nuit: 1, feu: "#FFF2C6", caust: 85, mou: 0.9, brume: 0.05, rangs: 9, amb: ["#1E2C86", 0.16] },
  };
  const PUBLIC = ["#EC7739", "#B9A6F0", "#E5B4D9", "#ECD567", "#8FC7E8", "#3E9B76", "#FAF6EC", "#D8402B"], PEAUX = ["#F6D2B0", "#E8B48A", "#C98B5E", "#8A5636", "#FFDFC4"], CHEV = ["#3A2016", "#6B3A1E", "#1D1424", "#C9772E", "#E6C36A", "#8C8798"];
  const TEX = {}, tex = (k, wm, hm, ppm, peindre) => { if (TEX[k]) return TEX[k]; const c = toile(wm * ppm, hm * ppm), g = c.getContext("2d"); g.scale(ppm, ppm); peindre(g, wm, hm, ppm); return TEX[k] = { c, w: wm, h: hm }; };
  const mots = (g, t, x, y, px, c, al) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(t, x, y); };
  // Les mots du décor grandissent avec la caméra : peints une fois par taille, puis étirés, au lieu de refaire une police à chaque image.
  const MOTS = new Map(), motsD = (g, t, x, y, px, c, al) => {
    if (px < 1.5) return; if (!motsD.ok) { if (document.fonts && !document.fonts.check("800 16px 'Bricolage Grotesque'") && performance.now() < 20000) return mots(g, t, x, y, px, c, al); motsD.ok = 1; } const b = Math.min(128, Math.pow(2, Math.ceil(Math.log2(Math.max(8, px * 2))))), k = t + c + b; let q = MOTS.get(k); if (!q) { if (MOTS.size > 160) MOTS.clear(); const p = toile(1, 1).getContext("2d"); p.font = "800 " + b + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = p.measureText(t).width, m = toile(l + b * 0.4, b * 1.5); mots(m.getContext("2d"), t, m.width / 2, m.height / 2, b, c); q = { m, b, l }; MOTS.set(k, q); }
    const e = px / q.b, w = q.m.width * e, h = q.m.height * e, d = al === "left" ? q.l * e / 2 : al === "right" ? -q.l * e / 2 : 0; g.drawImage(q.m, x + d - w / 2, y - h / 2, w, h);
  };
  // Un rang de public : 24 m de têtes, de blouses et de charlottes ; assis, ou bras levés.
  const rang3 = (v, debout) => tex("public" + v + (debout ? "d" : ""), 24, 1.7, 38, g => {
    const h = melange(31 + v * 17); let x = 0.3;
    while (x < 23.6) {
      const c = PUBLIC[Math.floor(h() * 8)], pe = PEAUX[Math.floor(h() * 5)], y = 0.78 + h() * 0.1 - (debout ? 0.1 : 0), r = 0.17 + h() * 0.02, lev = debout && h() < 0.62, u = h();
      g.lineCap = "round"; if (lev) { g.strokeStyle = teinte(pe, -0.1); g.lineWidth = 0.1; g.beginPath(); g.moveTo(x - 0.2, y + 0.42); g.lineTo(x - 0.3 - h() * 0.08, y - 0.3 - h() * 0.2); g.moveTo(x + 0.2, y + 0.42); g.lineTo(x + 0.3 + h() * 0.08, y - 0.3 - h() * 0.2); g.stroke(); }
      g.fillStyle = lin(g, x, y, x, y + 1, [teinte(c, 0.12), teinte(c, -0.42)]); g.beginPath(); g.roundRect(x - 0.28, y + 0.2, 0.56, 1, [0.2, 0.2, 0, 0]); g.fill();
      rond(g, x, y, r, lin(g, x - r, y - r, x + r, y + r, [teinte(pe, 0.2), teinte(pe, -0.2)])); g.fillStyle = u < 0.3 ? "#BFE3F5" : CHEV[Math.floor(h() * 6)]; g.beginPath(); g.arc(x, y - 0.02, r * 1.08, PI * 1.02, PI * 1.98); g.quadraticCurveTo(x, y - (u < 0.3 ? 0.02 : 0.1), x - r * 1.05, y - 0.03); g.fill();
      g.fillStyle = "#2A1240"; g.fillRect(x - 0.075, y + 0.005, 0.035, 0.035); g.fillRect(x + 0.04, y + 0.005, 0.035, 0.035); if (u > 0.86) { g.fillStyle = "#EAF6FF"; g.beginPath(); g.roundRect(x - 0.11, y + 0.05, 0.22, 0.1, 0.03); g.fill(); } else { g.strokeStyle = "#7A2B2B"; g.lineWidth = 0.022; g.beginPath(); g.arc(x, y + 0.05, 0.05, 0.3, 2.8); g.stroke(); }
      x += 0.62 + h() * 0.16;
    }
  });
  const guirlande = (g, x0, x1, y, creux0, n) => { const p = (x1 - x0) / n; g.strokeStyle = "#1F5C49"; g.lineWidth = 0.1; g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(x0 + i * p, y); g.quadraticCurveTo(x0 + (i + 0.5) * p, y + creux0 * 2, x0 + (i + 1) * p, y); } g.stroke(); for (let i = 0; i < n * 7; i++) { const u = (i % 7 + 0.5) / 7, c = ["#FFD66E", "#FF785A", "#BEAAFF", "#78E6BE"][i % 4], X = x0 + (Math.floor(i / 7) + u) * p, Y1 = y + creux0 * 4 * u * (1 - u) + 0.1; lueur(g, X, Y1, 0.5, c, 0.7); rond(g, X, Y1, 0.09, "#FFF8E2"); } };
  // Les murs du fond, 44 m de large ; le bas du mur est au ras de la plage.
  const MURS = {
    ecole: (g, w, h) => {
      g.fillStyle = lin(g, 0, 0, 0, h, ["#CDBCEE", "#F1EAFB", "#C9BCE6"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(90,70,160,.16)"; g.lineWidth = 0.03; g.beginPath(); for (let y = h; y > h - 3; y -= 0.3) { g.moveTo(0, y); g.lineTo(w, y); } for (let x = 0; x < w; x += 0.6) { g.moveTo(x, h - 3); g.lineTo(x, h); } g.stroke(); g.fillStyle = "#7C63C4"; g.fillRect(0, h - 3.2, w, 0.24);
      // De hautes baies cintrées, le matin de décembre derrière, et leur lumière sur le mur.
      for (let i = 0; i < 9; i++) { const x = 0.8 + i * 4.9, l = 3.7, y0 = h - 9.6, b = h - 3.7; if (i === 4) { boite(g, x - 0.2, h - 8.6, 4.2, 3.4, 0.3, "#26076D"); mots(g, "PISCINE DE LA", x + 1.9, h - 7.6, 0.46, "#FFFBF2"); mots(g, "PHARMACO-", x + 1.9, h - 6.8, 0.6, "#ECD567"); mots(g, "TECHNIE", x + 1.9, h - 6.1, 0.6, "#ECD567"); continue; } g.save(); g.beginPath(); g.roundRect(x, y0, l, b - y0, [1.8, 1.8, 0.1, 0.1]); g.clip(); g.fillStyle = lin(g, 0, y0, 0, b, ["#8EC4F2", "#FFE7C2", "#FFD3A0"]); g.fillRect(x, y0, l, b - y0); const a = melange(i + 3); for (let k = 0; k < 5; k++) { const X = x + a() * l, H1 = 1 + a() * 1.6; poly(g, [[X, b - H1 - 0.6], [X + 0.8, b], [X - 0.8, b]], k % 2 ? "#5E8F8A" : "#7FAEA6"); poly(g, [[X, b - H1 - 0.6], [X + 0.4, b - H1 * 0.55], [X - 0.3, b - H1 * 0.5]], "#F7FBFF"); } for (let k = 0; k < 26; k++) rond(g, x + a() * l, y0 + a() * (b - y0), 0.05, "rgba(255,255,255,.9)"); g.restore(); g.strokeStyle = "#FFFFFF"; g.lineWidth = 0.2; g.beginPath(); g.roundRect(x, y0, l, b - y0, [1.8, 1.8, 0.1, 0.1]); g.moveTo(x + l / 2, y0); g.lineTo(x + l / 2, b); g.moveTo(x, y0 + 2.6); g.lineTo(x + l, y0 + 2.6); g.stroke(); g.fillStyle = "rgba(60,40,120,.28)"; g.fillRect(x - 0.1, b + 0.1, l + 0.2, 0.14); }
      guirlande(g, 0, w, h - 10.2, 0.45, 9);
    },
    bain: (g, w, h) => {
      g.fillStyle = lin(g, 0, 0, 0, h, ["#3C1A12", "#8E4E2E", "#5A2C1C"]); g.fillRect(0, 0, w, h); const a = melange(8); for (let y = 0; y < h; y += 0.42) for (let x = (Math.round(y / 0.42) % 2) * 0.45 - 0.45; x < w; x += 0.9) { g.fillStyle = "rgba(" + (a() < 0.5 ? "255,190,130," : "30,8,4,") + a() * 0.14 + ")"; g.fillRect(x + 0.03, y + 0.03, 0.84, 0.36); }
      // Des cuves de cuivre, leurs cerclages et leurs manomètres, éclairées par des lampes d'atelier.
      for (let i = 0; i < 9; i++) { const x = 0.5 + i * 4.9, l = 3.4, y0 = h - 6.6; ell(g, x + l / 2, h - 0.1, l * 0.6, 0.25, "rgba(20,6,2,.5)"); g.fillStyle = lin(g, x, 0, x + l, 0, ["#4A2010", [0.25, "#FFCB92"], [0.5, "#C9753C"], "#4A2010"]); g.beginPath(); g.roundRect(x, y0, l, 6.5, [1.6, 1.6, 0.3, 0.3]); g.fill(); for (const y of [1.6, 3.4, 5.4]) { g.fillStyle = "rgba(50,18,8,.55)"; g.fillRect(x, y0 + y, l, 0.16); g.fillStyle = "rgba(255,226,180,.6)"; g.fillRect(x, y0 + y - 0.05, l, 0.05); } rond(g, x + l / 2, y0 + 2.5, 0.48, "#3A1C12"); rond(g, x + l / 2, y0 + 2.5, 0.38, "#FFF6E0"); g.strokeStyle = "#D8402B"; g.lineWidth = 0.07; g.beginPath(); g.moveTo(x + l / 2, y0 + 2.5); g.lineTo(x + l / 2 + 0.24, y0 + 2.3); g.stroke(); g.fillStyle = lin(g, x + l + 0.5, 0, x + l + 0.85, 0, ["#54301E", "#F2CFA0", "#54301E"]); g.fillRect(x + l + 0.5, 0, 0.35, h); lueur(g, x + l + 0.7, h - 8.4, 2.6, "#FFC46E", 0.75); ell(g, x + l + 0.7, h - 8.4, 0.3, 0.36, "#FFF3CF"); poly(g, [[x + l + 0.2, h - 8.5], [x + l + 1.2, h - 8.5], [x + l + 0.9, h - 9], [x + l + 0.5, h - 9]], "#2B120C"); }
      boite(g, 18.6, h - 8.3, 5.2, 1.5, 0.2, "#26076D"); mots(g, "BAIN-MARIE N° 3", 21.2, h - 7.85, 0.48, "#ECD567"); mots(g, "37 °C", 21.2, h - 7.25, 0.46, "#FFFBF2"); guirlande(g, 0, w, h - 10, 0.4, 9);
    },
    olympique: (g, w, h) => {
      g.fillStyle = lin(g, 0, 0, 0, h, ["#0D1442", "#2A3A86", "#16205A"]); g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2.2) { g.fillStyle = "rgba(255,255,255," + (x % 4.4 < 1 ? 0.05 : 0.02) + ")"; g.fillRect(x, 0, 1.1, h); }
      for (let i = 0; i < 5; i++) { const x = 1.5 + i * 8.8, c = ["#3A7BD5", "#EC7739", "#3E9B76", "#B9A6F0", "#D8402B"][i]; lueur(g, x + 3, h - 11.6, 5, c, 0.5); boite(g, x, h - 13.4, 6, 3.4, 0.2, "#070C26"); boite(g, x + 0.2, h - 13.2, 5.6, 3, 0.1, lin(g, 0, h - 13.2, 0, h - 10.2, [teinte(c, 0.3), teinte(c, -0.2)])); mots(g, ["ENTRÉE PURE", "10 MÈTRES", "ZÉRO GOUTTE", "LOT CONFORME", "PLONGEON"][i], x + 3, h - 11.7, 0.6, "#FFFFFF"); }
      guirlande(g, 0, w, h - 15.4, 0.7, 7);
    },
  };
  // Le lointain des lieux ouverts : une image de 360 x 340, dont le bas est l'horizon.
  const CIELS = {};
  function ciel(nom) {
    if (CIELS[nom]) return CIELS[nom]; const L = LIEUX[nom], k = 1.4, w = Math.round(W * k), h = Math.round(340 * k), c = toile(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), D = im.data, b = bruit(nom.length * 7 + 3), sx = L.soleil || 80, se = L.soir ? 30 : 150;
    const R0 = L.nuit ? [[64, 44, 128], [22, 14, 74], [8, 4, 38]] : L.soir ? [[255, 196, 120], [226, 112, 120], [84, 50, 130]] : [[214, 238, 250], [110, 184, 238], [40, 112, 204]];
    for (let j = 0; j < h; j++) {
      const E = (h - j) / k, u = Math.min(1, E / 260), q0 = u < 0.35 ? 0 : 1, f = u < 0.35 ? u / 0.35 : (u - 0.35) / 0.65, pr = 1 + 16 / (E + 13), v = 34 / (E * 0.05 + 1);
      for (let i = 0; i < w; i++) {
        const X = i / k, dx = X - sx, ds = Math.sqrt(dx * dx + (E - se) * (E - se) * 1.4), n = b((X - 180) * 0.011 * pr + 40, v, 5), m = b((X - 180) * 0.011 * pr + 40 - borne(dx / 300, -0.06, 0.06), v - 0.12, 4), co = doux((n - (L.nuit ? 0.56 : 0.5)) / 0.18) * borne(E / 16, 0, 1), l = borne(0.55 + (n - m) * 4.5, 0, 1), a = L.nuit ? 0 : Math.exp(-ds / (L.soir ? 80 : 60)) * 0.7, q = (j * w + i) * 4;
        const om = L.nuit ? [40, 28, 92] : L.soir ? [110, 60, 116] : [170, 196, 222], cl = L.nuit ? [96, 80, 160] : L.soir ? [255, 178, 128] : [255, 255, 255], op = co * (L.nuit ? 0.5 : 0.9);
        for (let z = 0; z < 3; z++) { let val = mel(R0[q0][z], R0[q0 + 1][z], f); val += ([255, L.soir ? 226 : 250, L.soir ? 150 : 226][z] - val) * a; D[q + z] = mel(val, mel(om[z], cl[z], l), op); } D[q + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0); g.scale(k, k); const H0 = 340, crete = (g0, bas, amp, fr, c1, c2) => { g.fillStyle = lin(g, 0, H0 - bas - amp, 0, H0, [c1, c2]); g.beginPath(); g.moveTo(0, H0); for (let X = 0; X <= W; X += 2) g.lineTo(X, H0 - bas - amp * b(X * fr + g0, g0, 4)); g.lineTo(W, H0); g.fill(); };
    if (L.nuit) { const a = melange(4); for (let i = 0; i < 130; i++) rond(g, a() * W, a() * 320, 0.3 + a() * 0.9, "rgba(255,255,255," + (0.3 + a() * 0.7) + ")"); lueur(g, 292, 120, 70, "#FFF2C6", 0.5); rond(g, 292, 120, 17, "#FFF6D8"); rond(g, 299, 115, 15, "#1B1152"); }
    else { lueur(g, sx, H0 - se, L.soir ? 90 : 80, L.soir ? "#FFB45E" : "#FFF3C0", 0.8); rond(g, sx, H0 - se, L.soir ? 19 : 15, "#FFFBE2"); }
    if (nom === "falaise") { crete(3, 4, 40, 0.014, "#8FB4C8", "#C6DDE4"); crete(17, 2, 26, 0.022, "#5E8F8E", "#9CC0B4"); g.fillStyle = "#FFFFFF"; poly(g, [[96, H0 - 1], [96, H0 - 22], [109, H0 - 3]], "#FFFFFF"); poly(g, [[94, H0 - 3], [94, H0 - 17], [86, H0 - 3]], "#F4D9C4"); boite(g, 84, H0 - 3, 28, 4, 2, "#7A3B2A"); }
    if (nom === "couchant") { crete(5, 6, 34, 0.018, "#B25E84", "#F09A7C"); crete(33, 0, 24, 0.03, "#5A3370", "#A4586F"); }
    if (nom === "toit") {
      // La ville sous le toit de la PUI : trois plans d'immeubles, le clocher, l'hélisurface.
      const a = melange(12); [["#A9C4DE", "#C9DDEC", 46, 30], ["#7E9CC4", "#A8C0DC", 30, 26], ["#5C6FA8", "#8A9CCB", 15, 24]].forEach(([c1, c2, bas, amp], i) => { let x = -6; while (x < W) { const l = 14 + a() * 24, y = bas + a() * amp; g.fillStyle = lin(g, x, 0, x + l, 0, [c2, c1]); g.fillRect(x, H0 - y, l + 0.5, y); g.fillStyle = "rgba(255,246,200," + (0.35 + i * 0.12) + ")"; for (let yy = H0 - y + 4; yy < H0 - 2; yy += 6) for (let xx = x + 3; xx < x + l - 3; xx += 5) if (a() < 0.55) g.fillRect(xx, yy, 2.2, 3); if (a() < 0.4) { g.fillStyle = c1; g.fillRect(x + l * 0.4, H0 - y - 7, 2, 7); } x += l; } });
      poly(g, [[62, H0 - 40], [70, H0 - 104], [78, H0 - 40]], "#6A5AA0"); g.fillStyle = "#8475BC"; g.fillRect(61, H0 - 44, 18, 44); rond(g, 70, H0 - 34, 4.5, "#FFF6D8");
    }
    return CIELS[nom] = c;
  }
  // Un pan de roche : relief calculé, bord irrégulier à droite (ou en bas pour une voûte).
  const roche = (k, w, h, ppm, c1, c2, g0, bord, mousse) => tex(k, w, h, ppm, g => {
    const W1 = Math.ceil(w * ppm), H1 = Math.ceil(h * ppm), im = g.createImageData(W1, H1), D = im.data, b = bruit(g0), A = hex(c1), Z = hex(c2);
    for (let j = 0; j < H1; j++) for (let i = 0; i < W1; i++) {
      const x = i / ppm, y = j / ppm, d = bord(x, y, b); if (d <= 0) continue; const s = y + 0.5 * b(x * 0.5, y * 0.4, 2), n = b(x * 0.55 + g0, s * 1.1, 5), m = b(x * 0.55 + g0 + 0.09, s * 1.1 + 0.11, 5), l = borne(0.42 + (n - m) * 5 + Math.max(0, 0.5 - d) * 0.5, 0, 1), fi = b(x * 1.6, y * 0.28 + g0, 3), q = (j * W1 + i) * 4, cr = Math.abs(fi - 0.5) < 0.018 ? 0.62 : 1, mo = mousse ? doux((b(x * 0.4 + 9, y * 0.4, 4) - 0.56) / 0.1) * mousse[3] : 0;
      for (let z = 0; z < 3; z++) { const v = mel(A[z], Z[z], l) * cr; D[q + z] = mo ? mel(v, mousse[z] * (0.6 + 0.5 * l), mo) : v; } D[q + 3] = 255 * borne(d * ppm * 0.8, 0, 1);
    }
    const t = toile(W1, H1); t.getContext("2d").putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(t, 0, 0); g.restore();
  });

  /* --- Ce que l'eau et la plage réfléchissent : une petite carte du lointain --- */
  // En salle, elle couvre 40 m x 20 m du mur du fond ; dehors, 360 px de large sur la hauteur du ciel.
  const CARTES = {};
  function miroir(nom) {
    if (CARTES[nom]) return CARTES[nom]; const L = LIEUX[nom], w = 256, h = 160, c = toile(w, h), g = c.getContext("2d", { willReadFrequently: true });
    if (L.dehors) { g.drawImage(ciel(nom), 0, 0, w, h); if (L.rangs > 4) { g.fillStyle = "#1B1254"; g.fillRect(0, h - 40, w, 40); const a = melange(3); for (let i = 0; i < 420; i++) { g.fillStyle = voile(PUBLIC[i % 8], 0.7); g.fillRect(a() * w, h - 38 + a() * 30, 2, 2); } for (let i = 0; i < 5; i++) lueur(g, 20 + i * 54, h - 74, 30, "#FFF2C6", 1); } }
    else if (nom === "grotte") { g.fillStyle = lin(g, 0, 0, 0, h, ["#020822", "#0A2A66"]); g.fillRect(0, 0, w, h); lueur(g, 170, 110, 70, "#8FE9FF", 1); lueur(g, 60, 130, 26, "#FFC46E", 0.8); }
    else { g.fillStyle = lin(g, 0, 0, 0, h, [nom === "bain" ? "#2B120C" : nom === "ecole" ? "#B7A6DE" : "#0B1238", nom === "bain" ? "#6E3A22" : nom === "ecole" ? "#E9E0F8" : "#24347A"]); g.fillRect(0, 0, w, h); const m = tex("mur" + nom, 44, L.yc + 1, 28, MURS[nom]); const e = 6.4, hm = m.h * 8; g.drawImage(m.c, 0, h - hm, m.w * e, hm); for (let y = 0; y < h - hm; y += 14) for (let x = 6; x < w; x += 30) { g.fillStyle = L.feu; g.globalAlpha = 0.95; g.fillRect(x, y + 4, 16, 4); } g.globalAlpha = 1; if (L.rangs > 4) { const a = melange(3); for (let i = 0; i < 700; i++) { g.fillStyle = voile(PUBLIC[i % 8], 0.75); g.fillRect(a() * w, h - 56 + a() * 50, 2, 3); } } }
    { const p = toile(48, 40), q = p.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(c, 0, 0, 48, 40); g.globalAlpha = 0.8; g.imageSmoothingQuality = "high"; g.drawImage(p, 0, 0, 48, 40, 0, 0, w, h); g.globalAlpha = 1; }
    return CARTES[nom] = { d: g.getImageData(0, 0, w, h).data, w, h };
  }

  /* --- La surface vue d'en haut, et la plage : un calcul par pixel, à demi-définition --- */
  // c : la caméra (x, y, recul D, horizon hy, focale F) ; o : l'image de travail ; ondes : impacts [x, âge, force] ; rend l'image posée de y0 à y1.
  const FO = 420;
  function nappe(o, nom, c, t, y0, y1, ondes) {
    const FO = c.F, M = LIEUX[nom], { X, Z, Q } = pentes(), K = caustiques(), A = miroir(nom), R0 = A.d, w = o.w, n = Math.min(o.h, Math.ceil((y1 - y0) / o.pas)), D = o.im.data, sx = W / w, sy = o.pas, ea = M.eau, fo = M.fond, pr = M.prof, so = M.sol || fo, feu = hex(M.feu), pas1 = t * 11, pas2 = t * 17, kc = t * 7, ke = t * 5, mw = A.w, mh = A.h - 1, mer = M.mer, g1 = M.soleil, I0 = ondes[0], I1 = ondes[1]; let q = 0;
    for (let j = 0; j < n; j++) {
      const r = Math.max(0.7, y0 + (j + 0.5) * sy - c.hy), dz = FO * c.y / r, z = dz - c.D, m = dz / FO, dist = Math.sqrt(c.y * c.y + dz * dz), se = c.y / dist, ce = dz / dist / 1.33, tg = ce / Math.sqrt(1 - ce * ce), off = M.pf * tg, F0 = 0.03 + 0.92 * Math.pow(1 - se, 3.4), a1 = 1 / (1 + m * 6), a3 = 1 / (1 + m * 32), jo = 1 / (1 + m * 14), pente = r / FO, ab = 1 - Math.exp(-M.pf * (1 + tg * 0.5) * 0.13), lum = 0.7 + 0.3 * Math.min(1, 9 / (dz + 2)), bz = z < M.zp, plage = !mer && !bz;
      const eb = M.dehors ? pente * 0.84 * mh : pente * (M.zb ? M.zb - Math.min(z, M.zb - 1) : 20) * 8, ex = M.dehors ? 0 : (M.zb + c.D) * 6.4 / FO, x0 = M.dehors ? 0 : (c.x + 16) * 6.4 - 180 * ex, ht = mer ? M.houle : 0, vz1 = Math.floor(z * 26 + pas1) & 255, vz2 = Math.floor(z * 71 - pas2) & 255, vz3 = Math.floor(z * 6 + t * 4) & 255, vz4 = Math.floor(z * 19) & 255; let px = sx * 0.5;
      for (let i = 0; i < w; i++, px += sx, q += 4) {
        const rx = px - 180, wx = c.x + rx * m; let nx, nz, R1, V1, B1, fr;
        if (plage || (!mer && (wx < -1.5 || wx > 15))) {
          const a = (vz4 << 8) | ((wx * 19) & 255), gr = Q[a], ux = wx * 1.25 - Math.floor(wx * 1.25), uz = z * 1.25 - Math.floor(z * 1.25); let lu = 0.95 + gr * 0.03; if (ux < 0.05 || uz < 0.05) lu -= M.joint * jo; const bd = plage ? z - M.zp : wx < 0 ? -1.5 - wx : wx - 15; if (bd < 0.34) lu *= bd < 0.05 ? 0.6 : 1.12; R1 = so[0] * lu * lum; V1 = so[1] * lu * lum; B1 = so[2] * lu * lum; nx = X[a] * 0.1; nz = Z[a] * 0.1; fr = F0 * M.mou;
        } else {
          const a = (vz1 << 8) | ((wx * 26 + pas2 * 0.4) & 255), b = (vz2 << 8) | ((wx * 71 + pas1) & 255); nx = X[a] * 0.6 * a1 + X[b] * 0.5 * a3; nz = Z[a] * 0.6 * a1 + Z[b] * 0.5 * a3; let ec = 0;
          if (ht) { const e = (vz3 << 8) | ((wx * 5 + t * 2) & 255); nx += X[e] * 0.8 * ht; nz += Z[e] * 0.9 * ht; const cr = Q[e] * ht + Q[a] * 0.45 - 1.75; if (cr > 0) ec = Math.min(0.75, cr * 1.5) * (0.55 + 0.45 * Q[b]) * a1 * ht; }
          // Les ondes d'un plongeon et leur mousse.
          for (let k = 0; k < 2; k++) { const I = k ? I1 : I0; if (!I) continue; const dx = wx - I[0], d = Math.sqrt(dx * dx + z * z), av = I[1] * 2.1; if (d < av + 0.5) { const am = I[2] * Math.exp(-I[1] * 0.75) * Math.sin(d * 7 - I[1] * 15) * Math.min(1, (av + 0.5 - d) * 2) * 1.5 / (1 + d * 0.5); nx += am * dx / (d + 0.1); nz += am * z / (d + 0.1); const fm = 1 - d / (0.5 + I[2] * 1.7 * Math.min(1, 0.4 + I[1] * 1.4)); if (fm > 0) { const e2 = fm * 2.2 * Math.exp(-I[1] * 0.55) * (0.65 + 0.4 * Q[a] + 0.3 * Q[b]); if (e2 > ec) ec = e2; } } }
          if (mer) {
            const cl = 0.4 + 0.22 * nz + 0.12 * Q[a], cc = cl < 0 ? 0 : cl > 1 ? 1 : cl; R1 = pr[0] + (ea[0] - pr[0]) * cc; V1 = pr[1] + (ea[1] - pr[1]) * cc; B1 = pr[2] + (ea[2] - pr[2]) * cc;
            // La grotte s'éclaire par le dessous ; ailleurs, l'eau pâlit près de la roche.
            const dl = M.lumineux ? 1 / (1 + ((wx - 3) * (wx - 3) * 0.05 + (z - 6) * (z - 6) * 0.03)) : wx < 0.5 ? M.clair * 3 / (1 + (0.5 - wx)) : M.clair / (1 + wx * 0.2), kq = M.lumineux ? K[(((z * 9 + kc) & 127) << 7) | ((wx * 9 + ke) & 127)] * 0.5 : 0; const kk = dl * (0.75 + kq + nz * 0.12); R1 += (fo[0] - R1) * kk; V1 += (fo[1] - V1) * kk; B1 += (fo[2] - B1) * kk;
          } else {
            const fx = wx + rx / FO * off + nx * 0.1, fz = z + off + nz * 0.1; let lu = 1; const ux = fx - Math.floor(fx), uz = fz - Math.floor(fz); if (ux < 0.045 || uz < 0.045) lu -= 0.16 * jo; const cx = fx - 2.2, cz = fz - 1.6, dc = Math.sqrt(cx * cx + cz * cz); if (dc < 2.3 && (dc > 1.95 || dc < 0.5)) lu *= 0.62; if (fz > M.zp) lu *= 0.8;
            const c1 = K[(((fz * 15 + kc) & 127) << 7) | ((fx * 15 + ke) & 127)], c2 = K[(((fz * 12 - ke) & 127) << 7) | ((fx * 12 - kc) & 127)], ca = (c1 < c2 ? c1 : c2) * 1.7 * M.caust, eR = ea[0] * 0.55 + pr[0] * 0.45, eV = ea[1] * 0.55 + pr[1] * 0.45, eB = ea[2] * 0.55 + pr[2] * 0.45;
            R1 = (fo[0] * lu + ca) * (1 - ab) + eR * ab; V1 = (fo[1] * lu + ca) * (1 - ab) + eV * ab; B1 = (fo[2] * lu + ca) * (1 - ab) + eB * ab; if (M.nuit) { const gl = 0.78 + 0.5 / (1 + (M.zp - z) * (M.zp - z) * 0.12); R1 *= gl; V1 *= gl; B1 *= gl; }
          }
          if (ec > 0) { if (ec > 0.92) ec = 0.92; const s = M.lumineux || M.nuit ? 0.86 : 1; R1 += ((M.soir ? 255 : 250 * s) - R1) * ec; V1 += ((M.soir ? 214 : 254 * s) - V1) * ec; B1 += ((M.soir ? 200 : 255) - B1) * ec; } fr = F0 + nz * 0.05 * a1;
        }
        // Le lointain réfléchi, puis l'éclat du soleil ou des lampes.
        let e = eb + nz * (M.dehors ? 9 : 7); if (e < 0) e = -e; if (e > mh) e = mh; let bx = (M.dehors ? px * 0.711 : x0 + px * ex) + nx * 7; bx = bx < 0 ? 0 : bx > mw - 1 ? mw - 1 : bx; const k = ((mh - (e | 0)) * mw + (bx | 0)) * 4; fr = fr < 0.02 ? 0.02 : fr > 0.92 ? 0.92 : fr; R1 += (R0[k] - R1) * fr; V1 += (R0[k + 1] - V1) * fr; B1 += (R0[k + 2] - B1) * fr;
        if (g1 && !plage) { const gx = (px - g1 - nx * 34) / (M.soir ? 26 : 52), gz = (nz * 1.5 - (M.soir ? 0.6 : 1.9)) / 1.1, g2 = 1 - gx * gx - gz * gz; if (g2 > 0) { const s = g2 * g2 * (M.soir ? 1.1 : 0.75) * a1; R1 += feu[0] * s; V1 += feu[1] * s; B1 += feu[2] * s; } }
        D[q] = R1; D[q + 1] = V1; D[q + 2] = B1; D[q + 3] = 255;
      }
    }
    o.g.putImageData(o.im, 0, 0, 0, 0, w, n); return n;
  }
  /* --- Sous l'eau : le plafond qui luit, le mur du bassin, le fond --- */
  function dessous(o, nom, c, t, y0, y1) {
    const FO = c.F, M = LIEUX[nom], { X, Z, Q } = pentes(), K = caustiques(), w = o.w, pas = o.pas * 1, n = Math.min(o.h, Math.ceil((y1 - y0) / pas)), D = o.im.data, sx = W / w, ea = M.eau, fo = M.fond, pr = M.prof, feu = hex(M.feu), cy = Math.min(-0.02, c.y), zw = M.zp + c.D, kc = t * 7, ke = t * 5; let q = 0;
    for (let j = 0; j < n; j++) {
      const py = y0 + (j + 0.5) * pas, r = py - c.hy, haut = r < 0, dp = haut ? -cy : cy + M.pf, dzp = FO * dp / Math.max(1, Math.abs(r)), mur = dzp > zw, dz = mur ? zw : dzp, m = dz / FO, f = 1 - Math.exp(-dz * M.brume - 0.12), z = dz - c.D, vy = cy - r * m, u = borne(py / H, 0, 1), jo = 1 / (1 + m * 9), al = dzp / dp;
      const NR = mel(ea[0], pr[0], u * 0.9), NV = mel(ea[1], pr[1], u * 0.9), NB = mel(ea[2], pr[2], u * 0.9); let px = sx * 0.5;
      for (let i = 0; i < w; i++, px += sx, q += 4) {
        const rx = px - 180, wx = c.x + rx * m; let R1, V1, B1, ff = f;
        if (mur) {
          if (M.mer) { R1 = NR; V1 = NV; B1 = NB; ff = 1; } else { let lu = 0.86; const ux = wx - Math.floor(wx), uy = vy * 2 - Math.floor(vy * 2); if (ux < 0.05 || uy < 0.08) lu -= 0.12; const ca = K[(((vy * 13 + kc) & 127) << 7) | ((wx * 13 + ke) & 127)] * M.caust * 0.9 * (1 + vy / M.pf); R1 = fo[0] * lu + ca; V1 = fo[1] * lu + ca; B1 = fo[2] * lu + ca; }
        } else if (haut) {
          // La fenêtre de lumière au-dessus du plongeur, puis le miroir sombre de la surface vue de dessous.
          const a = (((z * 24 + t * 10) & 255) << 8) | ((wx * 24 + t * 6) & 255), wo = Z[a] * 0.35 + X[a] * 0.2, rr = Math.abs(rx) / FO * al, an = Math.sqrt(al * al + rr * rr) + wo * 0.5, fe = an < 0.95 ? 1 : an > 1.75 ? 0 : (1.75 - an) / 0.8, s = Q[a] > 1.1 ? (Q[a] - 1.1) * 0.8 * (0.3 + fe) : 0;
          R1 = mel(NR * 0.9, mel(fo[0], feu[0], 0.55), fe) + 200 * s; V1 = mel(NV, mel(fo[1], feu[1], 0.5), fe) + 200 * s; B1 = mel(NB, mel(fo[2], feu[2], 0.4), fe) + 180 * s; ff = f * 0.7;
        } else {
          let lu = 0.95; if (M.mer) { const g0 = Q[(((z * 11) & 255) << 8) | ((wx * 11) & 255)]; lu = 0.5 + 0.14 * g0; } else { const ux = wx - Math.floor(wx), uz = z - Math.floor(z); if (ux < 0.045 || uz < 0.045) lu -= 0.14 * jo; const cx = wx - 2.2, cz = z - 1.6, dc = Math.sqrt(cx * cx + cz * cz); if (dc < 2.3 && (dc > 1.95 || dc < 0.5)) lu *= 0.62; }
          const c1 = K[(((z * 15 + kc) & 127) << 7) | ((wx * 15 + ke) & 127)], c2 = K[(((z * 12 - ke) & 127) << 7) | ((wx * 12 - kc) & 127)], ca = (c1 < c2 ? c1 : c2) * 2.2 * M.caust; R1 = fo[0] * lu * 0.8 + ca; V1 = fo[1] * lu * 0.85 + ca; B1 = fo[2] * lu * 0.9 + ca;
        }
        D[q] = R1 + (NR - R1) * ff; D[q + 1] = V1 + (NV - V1) * ff; D[q + 2] = B1 + (NB - B1) * ff; D[q + 3] = 255;
      }
    }
    o.g.putImageData(o.im, 0, 0, 0, 0, w, n); return n;
  }

  /* ================= Le plongeur ================= */
  // Un squelette en trois dimensions : les angles du corps dans son plan de rotation, puis la vrille, le salto et l'angle de vue.
  // Pose : h pli des hanches, k pli des genoux, a bras (0 le long du corps, pi au-dessus de la tête), c coudes, l bras écartés sur les côtés,
  // p pointes de pied, n tête penchée, b second bras s'il diffère du premier : [a, c] ; jh écart des jambes, k1 et k2 pli de plus de chaque genou (la foulée) ;
  // ik : 1 quand les mains tiennent le tibia, à la hauteur ikp (0 genou, 1 cheville).
  const POSES = {
    debout: { h: 0, k: 0, a: 0.1, c: 0.15, l: 0.08, p: 0, n: 0 }, elan: { h: 0.75, k: 1.05, a: -0.7, c: 0.1, l: 0.05, p: 0, n: 0.1 }, pointe: { h: 0.02, k: 0.05, a: 2.95, c: 0.05, l: 0.05, p: 0.7, n: -0.1 },
    g: { h: 2.5, k: 2.42, a: 1.05, c: 0.75, l: 0, p: 1, n: 0.75, ik: 1, ikp: 0.5 }, c: { h: 2.5, k: 0, a: 2.2, c: 0.1, l: 0, p: 1, n: 0.55, ik: 1, ikp: 0.8 }, t: { h: 0.12, k: 0.05, a: 0.55, c: 2, l: 0, p: 1, n: 0.1 },
    ange: { h: -0.12, k: 0, a: 1.6, c: 0, l: 0.92, p: 1, n: -0.25 }, fleche: { h: 0, k: 0, a: 3.1, c: 0, l: 0, p: 1, n: 0 }, pieds: { h: 0, k: 0, a: 0.05, c: 0, l: 0.04, p: 1, n: 0 }, vrille: { h: 0, k: 0, a: 2.7, c: 1.7, l: 0, p: 1, n: 0, b: [0.7, 1.9] },
    impulsion: { h: 0.5, k: 0.35, a: 2.7, c: 0.2, l: 0.1, p: 1, n: -0.05, jh: 0.75, k2: 1.35 }, dos: { h: 0.5, k: 0.75, a: 1.9, c: 0.3, l: 0.7, p: 0.4, n: 0.4 }, bascule: { h: -0.45, k: 0.7, a: 2.9, c: 0.3, l: 0.25, p: 0.7, n: -0.3 }, casse: { h: 0.75, k: 0.25, a: 2.7, c: 0.3, l: 0.25, p: 0.7, n: 0.3 },
    ecarte: { h: -0.04, k: 0.02, a: 2.55, c: 0.15, l: 0.42, p: 1, n: -0.12 }, regard: { h: 0.42, k: 0.12, a: -0.25, c: 0.2, l: 0.1, p: 0, n: 0.75 },
    plat: { h: -0.25, k: 0.5, a: 1.9, c: 0.3, l: 0.75, p: 0.4, n: -0.5 }, nage: { h: 0.2, k: 0.25, a: 1.1, c: 0.4, l: 0.6, p: 1, n: -0.2 }, joie: { h: 0, k: 0.1, a: 2.8, c: 0.2, l: 0.25, p: 1, n: -0.2 }, flotte: { h: 0.1, k: 0.2, a: 1.4, c: 0.3, l: 0.85, p: 0.6, n: -0.1 },
  };
  const melPose = (A, B0, u) => { const q = {}; for (const k of ["h", "k", "a", "c", "l", "p", "n"]) q[k] = mel(A[k], B0[k], u); for (const k of ["jh", "k1", "k2", "ik"]) q[k] = mel(A[k] || 0, B0[k] || 0, u); q.ikp = A.ikp || B0.ikp || 0.5; const a = A.b || [A.a, A.c], b = B0.b || [B0.a, B0.c]; q.b = [mel(a[0], b[0], u), mel(a[1], b[1], u)]; return q; };
  const E = 1.12, TRONC = 0.5, CUISSE = 0.44, TIBIA = 0.44, PIED = 0.21, BRAS = 0.29, AVANT = 0.29;
  function squelette(A) {
    const p = A.pose, h2 = p.h / 2, Tu = [Math.sin(h2), Math.cos(h2)], Tf = [Math.cos(h2), -Math.sin(h2)], dir = f => [Math.sin(f), -Math.cos(f)];
    const plus = (q, d, l, s) => [q[0] + d[0] * l, q[1] + d[1] * l, s === undefined ? q[2] : s], S = { bras: [], jambe: [] }, ep = [Tu[0] * TRONC, Tu[1] * TRONC, 0];
    for (const m of [-1, 1]) {
      const hj = h2 + m * (p.jh || 0) * 0.7, kj = p.k + ((m < 0 ? p.k1 : p.k2) || 0), ha = [0, 0, m * 0.078], ge = plus(ha, dir(hj), CUISSE, m * 0.082), ch = plus(ge, dir(hj - kj), TIBIA, m * 0.07), pi = plus(ch, dir(hj - kj + mel(1.45, 0.08, p.p)), PIED); S.jambe.push([ha, ge, ch, pi]);
      const q = m > 0 && p.b ? p.b : [p.a, p.c], sh = [ep[0], ep[1], m * 0.158], d3 = (a, l0) => { const s = [-Math.cos(a) * Tu[0] + Math.sin(a) * Tf[0], -Math.cos(a) * Tu[1] + Math.sin(a) * Tf[1], m * (l0 - (a > 2.4 ? (1 - p.l) * 0.32 : 0.05))], k = [s[0] * (1 - p.l), s[1] * (1 - p.l), s[2] * (1 - p.l) + m * p.l], n = Math.hypot(k[0], k[1], k[2]) || 1; return k.map(x => x / n); };
      const d1 = d3(q[0], 0.12); let co = sh.map((x, i) => x + d1[i] * BRAS); const d2 = d3(q[0] + q[1], -0.02); let ma = co.map((x, i) => x + d2[i] * AVANT);
      // Au-dessus de la tête, les mains se joignent ; en groupé et en carpé, elles tiennent vraiment les tibias (cinématique inverse, coude vers l'extérieur).
      if (q[0] > 2.6 && q[1] < 0.6) { const u = doux((q[0] - 2.6) / 0.4) * (1 - Math.min(1, p.l * 3)); ma[2] = mel(ma[2], m * 0.012, u); }
      if (p.ik > 0.02) { const d = dir(hj - kj), T0 = [ge[0] + d[0] * TIBIA * p.ikp - d[1] * 0.06, ge[1] + d[1] * TIBIA * p.ikp + d[0] * 0.06, m * 0.09], v = T0.map((x, i) => x - sh[i]), D0 = Math.hypot(v[0], v[1], v[2]), L = borne(D0, 0.12, BRAS + AVANT - 0.012), e = v.map(x => x / D0), a = (BRAS * BRAS - AVANT * AVANT + L * L) / (2 * L), hh = Math.sqrt(Math.max(0, BRAS * BRAS - a * a)), o = [-Tf[0] * 0.35, -Tf[1] * 0.35, m], w = o[0] * e[0] + o[1] * e[1] + o[2] * e[2], pe = o.map((x, i) => x - w * e[i]), np = Math.hypot(pe[0], pe[1], pe[2]) || 1, c2 = sh.map((x, i) => x + e[i] * a + pe[i] / np * hh), m2 = sh.map((x, i) => x + e[i] * L); co = co.map((x, i) => mel(x, c2[i], p.ik)); ma = ma.map((x, i) => mel(x, m2[i], p.ik)); }
      // Les os gardent leur longueur, même entre deux tenues : le coude, puis la main, reviennent à leur distance.
      const os = (a, b, l) => { const v = b.map((x, i) => x - a[i]), n = Math.hypot(v[0], v[1], v[2]) || 1; return a.map((x, i) => x + v[i] / n * l); }; co = os(sh, co, BRAS); ma = os(co, ma, AVANT); if (p.sens) { const [a, b] = p.sens[m > 0 ? 1 : 0]; co = sh.map((x, i) => x + a[i] * BRAS); ma = co.map((x, i) => x + b[i] * AVANT); } S.bras.push([sh, co, ma]);
    }
    if (A.local) return S;
    const nu = [Tu[0] * Math.cos(p.n) + Tf[0] * Math.sin(p.n), Tu[1] * Math.cos(p.n) + Tf[1] * Math.sin(p.n)]; S.tete = [ep[0] + Tu[0] * 0.09 + nu[0] * 0.17, ep[1] + Tu[1] * 0.09 + nu[1] * 0.17, 0]; S.cou = ep; S.bassin = [0, 0, 0];
    // Le centre de gravité vient à l'origine.
    let gx = Tu[0] * TRONC * 0.55 * 0.58, gy = Tu[1] * TRONC * 0.55 * 0.58; for (const j of S.jambe) { gx += (j[0][0] + j[1][0]) * 0.5 * 0.13 + (j[1][0] + j[2][0]) * 0.5 * 0.08; gy += (j[0][1] + j[1][1]) * 0.5 * 0.13 + (j[1][1] + j[2][1]) * 0.5 * 0.08; }
    const ct = Math.cos(A.tau || 0), st = Math.sin(A.tau || 0), c0 = Math.cos(A.th), s0 = Math.sin(A.th), cp = Math.cos(A.psi), sp = Math.sin(A.psi), d = A.d;
    const vec = v => { const f = v[0] * ct + v[2] * st, s = v[2] * ct - v[0] * st, X0 = (f * c0 + v[1] * s0) * d, Y0 = -f * s0 + v[1] * c0, Z0 = s * d; return [X0 * cp + Z0 * sp, Y0, Z0 * cp - X0 * sp]; }, pt = v => { const q = vec([v[0] - gx, v[1] - gy, v[2]]); return [q[0] * E, q[1] * E, q[2] * E]; };
    const R1 = { rond: borne(p.h / 2.5, -0.3, 1), tete: pt(S.tete), cou: pt(S.cou), bassin: pt(S.bassin), bras: S.bras.map(b => b.map(pt)), jambe: S.jambe.map(b => b.map(pt)), av: vec([Tf[0], Tf[1], 0]), haut: vec([Tu[0], Tu[1], 0]), cote: vec([0, 0, 1]), nuque: vec([nu[0], nu[1], 0]), face: vec([Math.cos(h2 + p.n), -Math.sin(h2 + p.n), 0]) };
    R1.bas = Math.min(...R1.jambe.map(j => Math.min(j[2][1], j[3][1]))) - 0.05; if (A.mains) R1.bas = Math.min(R1.bas, ...R1.bras.map(b => b[2][1] - 0.09)); return R1;
  }
  let LOGO = null, LOGO_PX = null; const logoOk = () => LOGO && LOGO.complete && LOGO.naturalWidth > 0;
  // Le logo en 64 points de côté, lu une fois ; faux si la page n'a pas le droit de lire l'image (le médaillon reste alors blanc).
  const logoPx = () => { if (LOGO_PX !== null || !logoOk()) return LOGO_PX; try { const c = toile(64, 64), q = c.getContext("2d"); q.fillStyle = "#FFFFFF"; q.fillRect(0, 0, 64, 64); q.drawImage(LOGO, 0, 0, 64, 64); LOGO_PX = q.getImageData(0, 0, 64, 64).data; } catch (_) { LOGO_PX = false; } return LOGO_PX; };
  /* --- Le corps en volume : un petit rendu en trois dimensions ---
     Le corps est fait de cônes arrondis (cuisse, mollet, bras, deux colonnes pour le buste, tête...). Chaque point de l'image reçoit la surface la plus proche de l'œil : sa profondeur et sa pente ;
     les chairs voisines se fondent. L'ordre des membres est donc juste sous tous les angles, et l'ombre vient de la lumière du lieu, jamais du sens du membre. Un trait marine suit le contour et les membres qui passent devant. */
  const V3 = { l: 0, h: 0, Z: null, X: null, Y: null, M: null, G: null, T: null, c: null, g: null, im: null, px: null, cle: "", w: 0, hh: 0, ms: 2, q: 1, vus: 0 }, LOIN = 1e9;
  function reserver(w, h) {
    if (V3.c && w <= V3.l && h <= V3.h) return; const l = Math.max(V3.l, Math.ceil(w / 64) * 64), m = Math.max(V3.h, Math.ceil(h / 64) * 64), n = l * m; Object.assign(V3, { l, h: m, Z: new Float32Array(n), X: new Float32Array(n), Y: new Float32Array(n), M: new Uint8Array(n), G: new Uint8Array(n), T: new Float32Array(n), c: toile(l, m) }); V3.g = V3.c.getContext("2d"); V3.im = V3.g.createImageData(l, m); V3.px = new Uint32Array(V3.im.data.buffer);
  }
  // La lumière du lieu : d'où elle vient, la couleur de l'ombre, le reflet de l'eau par-dessous, le liseré du ciel. Une table donne l'éclairement de chaque pente.
  const LUEURS = { ecole: ["#B9A6D8", "#7FE3F0"], bain: ["#A67C92", "#6FD8B4"], olympique: ["#8C86C8", "#4FB4F0"], toit: ["#A9A4DC", "#7FD4FA"], eprouvette: ["#B2A2DC", "#8FDCF8"], falaise: ["#A29CD0", "#6CC8DC"], grotte: ["#6A70B8", "#3FA8F0"], nuit: ["#7C70C0", "#4C9CF4"], couchant: ["#A0709C", "#F0A07C"] };
  let LIEU = "ecole"; const TABLES = new Map(), NT = 48;
  function table(mouille) {
    const k = LIEU + mouille; let t = TABLES.get(k); if (t) return t; t = new Float32Array(NT * NT * 6); const [o, e] = LUEURS[LIEU].map(hex), L = [-0.46, -0.72, -0.52], n0 = Math.hypot(...L), l = L.map(x => x / n0), dm = [l[0], l[1], l[2] - 1], nm = Math.hypot(...dm), m = dm.map(x => x / nm);
    for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
      let x = i / (NT - 1) * 2 - 1, y = j / (NT - 1) * 2 - 1; const r = Math.hypot(x, y); if (r > 0.999) { x *= 0.999 / r; y *= 0.999 / r; } const z = -Math.sqrt(Math.max(0, 1 - x * x - y * y)), d = x * l[0] + y * l[1] + z * l[2], u = doux((d + 0.22) / 0.84), cr = doux((d - 0.74) / 0.26), eau = Math.max(0, y) * Math.max(0, y) * 0.34, bord = Math.pow(1 + z, 2.6) * Math.max(0, -y * 0.7 + 0.3) * 0.3, sp = Math.pow(Math.max(0, x * m[0] + y * m[1] + z * m[2]), mouille ? 26 : 12) * (mouille ? 0.42 : 0.1), a = (j * NT + i) * 6;
      for (let c = 0; c < 3; c++) { t[a + c] = mel(o[c] / 255 * 0.74, 1.03 + 0.09 * cr, u); t[a + 3 + c] = eau * e[c] + bord * 205 + sp * 255; }
    } TABLES.set(k, t); return t;
  }
  // Un cône arrondi, de a (rayon ra) à b (rb), en points d'image ; m : matières [avant la coupe, après], coupe ; gr : le groupe de chairs avec lequel il se fond ; s : largeur du fondu.
  function cone(ax, ay, az, ra, bx, by, bz, rb, m, m2, coupe, gr, s) {
    const { l: LW, Z, X, Y, M, G, T } = V3, w = V3.w, h = V3.hh, dx = bx - ax, dy = by - ay, dz = bz - az, rr = ra - rb, m0 = dx * dx + dy * dy + dz * dz, d2 = m0 - rr * rr, k2 = d2 - dz * dz, plein = d2 > 1e-3 && k2 > 1e-3, R = Math.max(ra, rb), y0 = Math.max(0, Math.floor(Math.min(ay - ra, by - rb))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay + ra, by + rb))), zmin = Math.min(az - ra, bz - rb) - s;
    for (let y = y0; y <= y1; y++) {
      // Les colonnes utiles de cette ligne : la part de l'axe à moins d'un rayon.
      let u0 = 0, u1 = 1; if (Math.abs(dy) > 0.5) { const a = (y - R - ay) / dy, b = (y + R - ay) / dy; u0 = Math.max(0, Math.min(a, b)); u1 = Math.min(1, Math.max(a, b)); if (u0 > u1) continue; } const xa = ax + dx * u0, xb = ax + dx * u1, x0 = Math.max(0, Math.floor(Math.min(xa, xb) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(xa, xb) + R)), oy = y - ay, py = y - by;
      for (let x = x0; x <= x1; x++) {
        const i = y * LW + x, z0 = Z[i]; if (z0 < zmin) continue; const ox = x - ax, m1 = dx * ox + dy * oy - dz * az; let z = LOIN, nx = 0, ny = 0, tt = -1;
        if (plein) { const m5 = ox * ox + oy * oy + az * az, k1 = -d2 * az - m1 * dz + dz * rr * ra, k0 = d2 * m5 - m1 * m1 + 2 * m1 * rr * ra - m0 * ra * ra, q = k1 * k1 - k0 * k2; if (q >= 0) { const t = (-Math.sqrt(q) - k1) / k2, v = m1 - ra * rr + t * dz; if (v > 0 && v < d2) { z = t; const a = d2 * ox - dx * v, b = d2 * oy - dy * v, c = d2 * (t - az) - dz * v, n = Math.sqrt(a * a + b * b + c * c) || 1; nx = a / n; ny = b / n; tt = v / d2; } } }
        if (tt < 0) { const h1 = ra * ra - ox * ox - oy * oy; if (h1 > 0) { const t = az - Math.sqrt(h1); if (t < z) { z = t; nx = ox / ra; ny = oy / ra; tt = 0; } } const px = x - bx, h2 = rb * rb - px * px - py * py; if (h2 > 0) { const t = bz - Math.sqrt(h2); if (t < z) { z = t; nx = px / rb; ny = py / rb; tt = 1; } } if (tt < 0) continue; }
        if (z0 < LOIN && s > 0 && (G[i] === gr || G[i] < 2 && gr < 6 || gr < 2 && G[i] < 6)) { const e = (z0 - z) / s; if (e <= -1) continue; if (e < 1) { const a = 0.5 + 0.5 * e; if (z < z0) Z[i] = z; X[i] += (nx - X[i]) * a; Y[i] += (ny - Y[i]) * a; if (a > 0.5) { M[i] = tt < coupe ? m : m2; G[i] = gr; T[i] = tt - coupe; } continue; } } else if (z >= z0) continue;
        Z[i] = z; X[i] = nx; Y[i] = ny; M[i] = tt < coupe ? m : m2; G[i] = gr; T[i] = tt - coupe;
      }
    }
  }
  // Le trait : autour du corps, et là où un membre passe nettement devant ce qui est derrière lui. O : l'encre de chaque point.
  let ENCRE = new Float32Array(0);
  function trait3(ax, ay, az, ra, bx, by, bz, rb, lw, gr) {
    const { l: LW, Z, G } = V3, w = V3.w, h = V3.hh, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-6, R = Math.max(ra, rb) + lw + 0.5, y0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + R));
    for (let y = y0; y <= y1; y++) {
      let u0 = 0, u1 = 1; if (Math.abs(dy) > 0.5) { const a = (y - R - ay) / dy, b = (y + R - ay) / dy; u0 = Math.max(0, Math.min(a, b)); u1 = Math.min(1, Math.max(a, b)); if (u0 > u1) continue; } const xa = ax + dx * u0, xb = ax + dx * u1, x0 = Math.max(0, Math.floor(Math.min(xa, xb) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(xa, xb) + R));
      for (let x = x0; x <= x1; x++) {
        const ox = x - ax, oy = y - ay; let u = (ox * dx + oy * dy) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = ox - dx * u, ey = oy - dy * u, r = ra + (rb - ra) * u, d2 = ex * ex + ey * ey, lim = r + lw + 0.5; if (d2 >= lim * lim || r > 2 && d2 < (r - 2) * (r - 2)) continue; const i = y * LW + x, z = Z[i]; let c = lim - Math.sqrt(d2); if (c > 1) c = 1; if (z < LOIN) { const e = (z - az - (bz - az) * u - r * (G[i] === gr ? 2.6 : 0.75)) / (r * 0.35); if (e <= 0) continue; if (e < 1) c *= e; } if (c > ENCRE[i]) ENCRE[i] = c;
      }
    }
  }
  // Dessine un plongeur. A : pose, th (salto), tau (vrille), d (sens du regard), psi (angle de vue), x, y à l'écran, k (points par mètre), t (tenue), mine, nu (bonnet perdu).
  function plongeur(g, A) {
    const S = squelette(A), tr = g.getTransform ? g.getTransform() : { a: 1, b: 0 }, dens = Math.hypot(tr.a, tr.b) || 1, sc = Math.min(dens, (A.leger ? 90 : 160) * V3.q / A.k), k = A.k * sc, u = k * E, T = A.t, lw = Math.max(0.9, Math.min(1.9, A.k * 0.022) * sc);
    const cle = [A.th, A.tau, A.psi, A.d, k, T.maillot, A.mine, !!A.nu, !!A.mouille, LIEU, LOGO_PX ? 1 : 0].concat(Object.values(A.pose)).join(); if (cle !== V3.cle) { V3.cle = cle; const t0 = performance.now(); volume3(S, A, k, u, T, lw); const d = performance.now() - t0; if (A.k > 40) { V3.ms += (d - V3.ms) * 0.08; V3.vus++; } }
    // La finesse suit l'appareil : plus grande s'il est rapide, un peu moindre s'il peine ; jamais d'aller et retour.
    if (V3.ms > 5 && V3.q > 0.55) { V3.q *= 0.8; V3.ms = 2.5; V3.vus = 1e9; } else if (V3.vus > 90 && V3.vus < 1e8) { if (V3.ms < 1.5) V3.q = 1.4; V3.vus = 1e9; }
    g.drawImage(V3.c, 0, 0, V3.w, V3.hh, A.x - V3.ox / sc, A.y - V3.oy / sc, V3.w / sc, V3.hh / sc); return S;
  }
  function volume3(S, A, k, u, T, lw) {
    // Les os, en points d'image, l'œil devant : x à droite, y en bas, z au loin.
    const P0 = q => [q[0] * k, -q[1] * k, q[2] * k], ax = [S.haut, S.av, S.cote].map(v => [v[0] * u, -v[1] * u, v[2] * u]), B0 = P0(S.bassin), bu = (h, f, c) => [0, 1, 2].map(i => B0[i] + ax[0][i] * h + ax[1][i] * f + ax[2][i] * c), mi = (a, b, v) => [mel(a[0], b[0], v), mel(a[1], b[1], v), mel(a[2], b[2], v)], L = [], C1 = [];
    // Matières : 1 peau, 2 maillot du buste, 3 maillot des cuisses, 4 tête, 5 cheveux. Groupes : 0 buste, 1 cou, 2 et 3 bras, 4 et 5 jambes, 6 tête.
    const os = (a, ra, b, rb, m, gr, o) => { o = o || {}; const q = [a, ra * u, b, rb * u, m, o.m2 || m, o.coupe === undefined ? 9 : o.coupe, gr, (o.s || 0) * u]; L.push(q); if (!o.nu) C1.push(q); };
    const c = S.rond, dos = -0.055 * Math.max(0, c) + 0.03 * Math.min(0, c) * -1, nuq = [S.nuque[0], -S.nuque[1], S.nuque[2]], fa = [S.face[0], -S.face[1], S.face[2]], co = [S.cote[0], -S.cote[1], S.cote[2]], te = P0(S.tete), tp = (h, f, s) => te.map((x, i) => x + (nuq[i] * h + fa[i] * f + co[i] * s) * u);
    for (const m of [-1, 1]) {
      os(bu(0, 0, m * 0.05), 0.1, bu(0.13, dos * 0.7, m * 0.045), 0.088, 2, 0); os(bu(0.13, dos * 0.7, m * 0.045), 0.088, bu(0.25, dos, m * 0.05), 0.088, 2, 0); os(bu(0.25, dos, m * 0.05), 0.088, bu(0.405, dos * 0.35, m * 0.076), 0.105, 2, 0); os(bu(0.405, dos * 0.35, m * 0.076), 0.105, bu(0.49, 0, m * 0.105), 0.062, 2, 0); os(bu(0.4, 0.052, m * 0.06), 0.064, bu(0.385, 0.046, m * 0.088), 0.058, 2, 0, { nu: 1, s: 0.06 }); os(bu(-0.035, -0.052, m * 0.05), 0.076, bu(0.03, -0.045, m * 0.05), 0.07, 2, 0, { s: 0.06 });
      os(bu(0.505, -0.012, m * 0.085), 0.042, bu(0.585, -0.004, m * 0.012), 0.044, 2, 0, { nu: 1 });
    }
    os(bu(0.27, 0.022 + dos * 0.8, 0), 0.084, bu(0.43, 0.026, 0), 0.084, 2, 0, { nu: 1, s: 0.05 });
    os(bu(0.49, 0, -0.12), 0.054, bu(0.49, 0, 0.12), 0.054, 2, 0, { nu: 1 }); os(bu(0.52, 0, 0), 0.052, mi(P0(S.cou), te, 0.72), 0.046, 1, 1, { s: 0.03 });
    S.bras.forEach((b, i) => {
      const [e, o, w] = b.map(P0), gr = 2 + i, v = o.map((x, j) => (w[j] - x) / AVANT), dir = l => w.map((x, j) => x + v[j] * l), pli = [0, 1, 2].map(j => (e[j] - o[j]) / BRAS), pc = dirV(v, pli), pouce = [0, 1, 2].map(j => (ax[1][j] - v[j] * scal(ax[1], v) / scal(v, v)));
      os(e, 0.07, mi(e, o, 0.22), 0.058, 1, gr, { s: 0.05 }); os(mi(e, o, 0.22), 0.058, mi(e, o, 0.55), 0.05, 1, gr); os(mi(e, o, 0.55), 0.05, o, 0.038, 1, gr); os(o, 0.038, mi(o, w, 0.28).map((x, j) => x + pc[j] * 0.006), 0.044, 1, gr); os(mi(o, w, 0.28).map((x, j) => x + pc[j] * 0.006), 0.044, w, 0.027, 1, gr);
      const np = Math.sqrt(scal(pouce, pouce)) || 1, tr = l => pouce.map(x => x / np * u * l); os(w, 0.027, dir(0.08), 0.036, 1, gr); os(dir(0.08), 0.036, dir(0.18), 0.016, 1, gr); os(dir(0.03), 0.02, dir(0.1).map((x, j) => x + tr(0.052)[j]), 0.013, 1, gr, { s: 0.012, nu: 1 });
    });
    S.jambe.forEach((j, i) => {
      const [h, ge, ch, pi] = j.map(P0), gr = 4 + i, d = ge.map((x, n) => (ch[n] - x) / TIBIA), cu = h.map((x, n) => (x - ge[n]) / CUISSE), ar = dirV(d, cu), ta = ch.map((x, n) => x - (pi[n] - x) * 0.16);
      os(h, 0.101, mi(h, ge, 0.38), 0.095, 3, gr, { s: 0.07 }); os(mi(h, ge, 0.38), 0.095, ge, 0.055, 3, gr, { m2: 1, coupe: 0.12 }); os(ge, 0.055, mi(ge, ch, 0.3).map((x, n) => x + ar[n] * 0.02), 0.064, 1, gr); os(mi(ge, ch, 0.3).map((x, n) => x + ar[n] * 0.02), 0.064, mi(ge, ch, 0.72), 0.04, 1, gr); os(mi(ge, ch, 0.72), 0.04, ch, 0.032, 1, gr);
      os(ta, 0.035, mi(ch, pi, 0.45), 0.038, 1, gr); os(mi(ch, pi, 0.45), 0.038, pi, 0.021, 1, gr);
    });
    os(tp(0, 0, 0), 0.134, tp(0.012, -0.012, 0), 0.134, 4, 6, { s: 0.03 }); os(tp(-0.055, 0.03, 0), 0.094, tp(-0.075, 0.05, 0), 0.078, 4, 6, { s: 0.05 }); os(tp(-0.005, 0.132, 0), 0.016, tp(-0.03, 0.142, 0), 0.021, 1, 6, { nu: 1, s: 0.012 }); for (const m of [-1, 1]) os(tp(-0.005, -0.004, m * 0.128), 0.026, tp(-0.035, 0.002, m * 0.122), 0.018, 1, 6, { nu: 1, s: 0.008 });
    if (A.nu) for (const m of [-1, 0, 1]) os(tp(0.11, -0.02, m * 0.05), 0.035, tp(0.19, -0.05 + 0.02 * m, m * 0.1), 0.01, 5, 6, { s: 0.01 });
    // La fenêtre d'image, puis les surfaces, puis le trait.
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of L) for (const [p, r] of [[q[0], q[1]], [q[2], q[3]]]) { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); } const bo = Math.ceil(lw + 2); x0 = Math.floor(x0) - bo; y0 = Math.floor(y0) - bo; const w = V3.w = Math.ceil(x1 - x0) + bo, h = V3.hh = Math.ceil(y1 - y0) + bo; V3.ox = -x0; V3.oy = -y0; reserver(w, h);
    const { l: LW, Z, X, Y, M, G, px } = V3; if (ENCRE.length < Z.length) ENCRE = new Float32Array(Z.length); for (let y = 0; y < h; y++) { const a = y * LW; Z.fill(LOIN, a, a + w); ENCRE.fill(0, a, a + w); }
    for (const q of L) cone(q[0][0] - x0, q[0][1] - y0, q[0][2], q[1], q[2][0] - x0, q[2][1] - y0, q[2][2], q[3], q[4], q[5], q[6], q[7], q[8]); for (const q of C1) trait3(q[0][0] - x0, q[0][1] - y0, q[0][2], q[1], q[2][0] - x0, q[2][1] - y0, q[2][2], q[3], lw, q[7]);
    // Les couleurs : la matière, ses détails (encolure, bretelles, liseré, logo, visage), puis la lumière de sa pente.
    const tb = table(!!A.mouille), cp = hex(T.peau), cm = hex(T.maillot), cb = hex(T.bonnet), cl = hex(T.lisere || Y), cn = hex(N), logo = T.logo ? logoPx() : null, bx = B0[0] - x0, by = B0[1] - y0, bz = B0[2], iu = 1 / (u * u), [H1, F1, K1] = ax, tx = te[0] - x0, ty = te[1] - y0, tz = te[2], oh = A.mine === "oh", ca = [0, 1, 2].map(i => nuq[i] * 0.88 - fa[i] * 0.47), nca = Math.hypot(ca[0], ca[1], ca[2]), pas = 1.3 / u, cou = "#7A2B2B", rouge = hex(cou), brun = hex("#5A3218");
    for (let y = 0; y < h; y++) for (let x = 0, i = y * LW; x < w; x++, i++) {
      let en = ENCRE[i]; const z = Z[i]; if (z >= LOIN) { px[i] = en > 0 ? (Math.round(en * 255) << 24 | cn[2] << 16 | cn[1] << 8 | cn[0]) >>> 0 : 0; continue; }
      if (en < 1) { let v = 0; if (Z[i - 1] >= LOIN) v++; if (Z[i + 1] >= LOIN) v++; if (Z[i - LW] >= LOIN) v++; if (Z[i + LW] >= LOIN) v++; if (v) en = Math.max(en, v > 1 ? 0.8 : 0.5); }
      let r0, v0, b0, m = M[i], sombre = 1; if (m === 1) { r0 = cp[0]; v0 = cp[1]; b0 = cp[2]; }
      else if (m === 2) {
        const dx = x - bx, dy = y - by, dz = z - bz, hh = (dx * H1[0] + dy * H1[1] + dz * H1[2]) * iu, f = (dx * F1[0] + dy * F1[1] + dz * F1[2]) * iu, s = (dx * K1[0] + dy * K1[1] + dz * K1[2]) * iu, as = Math.abs(s), col = (f > 0 ? 0.425 : 0.385) + 6 * s * s, d = hh > col && Math.abs(as - 0.098) < 0.034 && hh < 0.6 ? -Math.min(hh - col + 0.02, 0.034 - Math.abs(as - 0.098)) : hh - col;
        if (d > 0 || as > 0.15 - 0.02 * hh && hh > 0.3) { r0 = cp[0]; v0 = cp[1]; b0 = cp[2]; if (d > 0 && d < pas) { const q = d / pas; r0 = mel(cl[0], r0, q); v0 = mel(cl[1], v0, q); b0 = mel(cl[2], b0, q); } } else if (d > -0.018) { r0 = cl[0]; v0 = cl[1]; b0 = cl[2]; } else { r0 = cm[0]; v0 = cm[1]; b0 = cm[2]; }
        const af = Math.abs(f), q = (hh - 0.265) * (hh - 0.265) + s * s; if (af > 0.03 && q < 0.0092) { const e = Math.sqrt(q); if (e > 0.083) { const a = Math.min(1, (0.0959 - e) / pas); r0 = mel(r0, cl[0], a); v0 = mel(v0, cl[1], a); b0 = mel(b0, cl[2], a); } else { const sg = f > 0 ? 1 : -1, li = Math.max(0, Math.min(63, Math.round((s * sg / 0.083 * 0.5 + 0.5) * 63))), lj = Math.max(0, Math.min(63, Math.round((0.5 - (hh - 0.265) / 0.083 * 0.5) * 63))), a = (lj * 64 + li) * 4; if (logo) { r0 = logo[a]; v0 = logo[a + 1]; b0 = logo[a + 2]; } else r0 = v0 = b0 = 250; } } if (q > 0.0092 || af < 0.03) { const v1 = as < 0.016 && hh > -0.03 && hh < 0.4 ? 0.2 * (1 - as / 0.016) : 0, v2 = f > 0 ? 0.2 * Math.max(0, 1 - Math.abs(hh - 0.335 - 1.6 * (as - 0.07) * (as - 0.07)) / 0.014) * (as < 0.13 ? 1 : 0) : 0.14 * Math.max(0, 1 - Math.abs(as - 0.07 - 0.35 * (0.42 - hh)) / 0.014) * (hh > 0.3 && hh < 0.44 ? 1 : 0), v3 = f > 0 ? 0.12 * Math.max(0, 1 - Math.abs(as - 0.062) / 0.012) * (hh > 0.03 && hh < 0.28 ? 1 : 0) : 0; sombre = 1 - Math.max(v1, v2, v3); }
      } else if (m === 3) { const e = T3(i); if (e > -0.035 && M[i] === 3 && e < 0) { r0 = cl[0]; v0 = cl[1]; b0 = cl[2]; } else { r0 = cm[0] * 0.94; v0 = cm[1] * 0.94; b0 = cm[2] * 0.94; } }
      else if (m === 5) { r0 = brun[0]; v0 = brun[1]; b0 = brun[2]; }
      else {
        let a = x - tx, b = y - ty, e = z - tz; const n = Math.sqrt(a * a + b * b + e * e) || 1; a /= n; b /= n; e /= n; const f = a * fa[0] + b * fa[1] + e * fa[2], hh = a * nuq[0] + b * nuq[1] + e * nuq[2], s = a * co[0] + b * co[1] + e * co[2], bn = (a * ca[0] + b * ca[1] + e * ca[2]) / nca, as = Math.abs(s);
        r0 = cp[0]; v0 = cp[1]; b0 = cp[2]; if (bn > 0.16) { const q = A.nu ? brun : as < 0.17 && bn > 0.24 ? cm : cb; r0 = q[0]; v0 = q[1]; b0 = q[2]; if (!A.nu) { if (as > 0.15 && as < 0.21 && bn > 0.24) r0 = v0 = b0 = 252; if (bn < 0.24) { const e = bn < 0.2 ? 0.62 : 0.86; r0 *= e; v0 *= e; b0 *= e; } } }
        else if (f > 0) {
          const nt = 0.13 * u, li = (q, c1, a1) => { const w1 = Math.max(0, Math.min(1, q)) * (a1 || 1); r0 = mel(r0, c1[0], w1); v0 = mel(v0, c1[1], w1); b0 = mel(b0, c1[2], w1); }, ej = (as - 0.36) / (oh ? 0.19 : 0.155), ek = (hh - 0.0) / (oh ? 0.25 : 0.2), o1 = Math.sqrt(ej * ej + ek * ek); li((0.55 - Math.hypot((as - 0.56) / 0.3, (hh + 0.33) / 0.24)) * 2, [240, 120, 100], 0.4);
          if (o1 < 1.3) { li((1.18 - o1) * 0.17 * nt, cn); li((1 - o1) * 0.17 * nt, [255, 255, 255]); const p1 = Math.hypot((as - 0.34) / 0.088, (hh - 0.0) / 0.11); li((1 - p1) * 0.09 * nt, cn); li((1 - Math.hypot((s - 0.31 * Math.sign(s) + 0.03) / 0.034, (hh - 0.045) / 0.038)) * 0.036 * nt, [255, 255, 255]); }
          li((0.022 - Math.abs(hh - 0.25 - 0.25 * (0.09 - (as - 0.36) * (as - 0.36)) - (oh ? 0.05 : 0)) ) * nt * (as > 0.18 && as < 0.55 ? 1 : 0), brun); if (oh) li((1 - Math.hypot(s / 0.14, (hh + 0.52) / 0.15)) * 0.14 * nt, rouge); else if (as < 0.3) li((0.03 - Math.abs(hh + 0.56 - 1.5 * s * s)) * nt, rouge);
        }
      }
      let ix = (X[i] * 0.5 + 0.5) * (NT - 1) + 0.5 | 0, iy = (Y[i] * 0.5 + 0.5) * (NT - 1) + 0.5 | 0; const q = (iy * NT + ix) * 6; r0 = r0 * tb[q] * sombre + tb[q + 3]; v0 = v0 * tb[q + 1] * sombre + tb[q + 4]; b0 = b0 * tb[q + 2] * sombre + tb[q + 5]; if (en > 0) { r0 += (cn[0] - r0) * en; v0 += (cn[1] - v0) * en; b0 += (cn[2] - b0) * en; }
      px[i] = (255 << 24 | (b0 > 255 ? 255 : b0) << 16 | (v0 > 255 ? 255 : v0) << 8 | (r0 > 255 ? 255 : r0)) >>> 0;
    }
    if (V3.w < V3.l) V3.g.clearRect(w, 0, 2, h + 2); if (h < V3.h) V3.g.clearRect(0, h, w + 2, 2); V3.g.putImageData(V3.im, 0, 0, 0, 0, w, h);
  }
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], T3 = i => V3.T[i];
  // La part de b qui s'écarte de l'axe v : le côté du creux du genou ou du coude, à l'échelle d'un mètre du corps.
  const dirV = (v, b) => { const n = scal(v, b) / (scal(v, v) || 1), q = b.map((x, i) => x - v[i] * n), l = Math.sqrt(scal(q, q)), e = Math.sqrt(scal(v, v)); return l < 1e-3 * e ? [0, 0, 0] : q.map(x => x / l * e * Math.min(1, l / e * 3)); };
  const TENUES = { moi: { maillot: "#EC7739", bonnet: Y, peau: "#F3CDA8", lisere: Y, logo: 1 }, duo: { maillot: "#7A5CD0", bonnet: P, peau: "#D9A074", lisere: P, logo: 1 } };

  /* ================= Les règles illustrées ================= */
  // Les signes de la partition sont ceux du pavé : une touche violette et sa flèche pour la croix, un rond jaune, orange ou bleu et son dessin pour les boutons.
  // a saute, o ouvre, v vrille, e entrée ; g, c, t bas, droite, haut ; s gauche, avant le saut ; r même flèche, resserrée ; x contre la rafale.
  const BOUTONS = { J: ["Saute", "jaune", "#ECD567", "#8F6A08"], O: ["Vrille", "orange", "#F0803C", "#8A3414"], B: ["Entrée", "bleu", "#7DBFEF", "#1F5F96"] }, TON = { a: "J", o: "J", v: "O", e: "B" }, CIEL = "#9FD8FF";
  const COMMUNS = { a: "sauter", o: "ouvrir", v: "vriller" };   // signes de la salle ; l'entrée tête la première garde le sien
  function glyphe(g, k, r, c, cote, p) {
    g.save(); g.strokeStyle = g.fillStyle = c; g.lineWidth = Math.max(1.4, r * 0.26); g.lineCap = g.lineJoin = "round";
    const fl = (dx, dy, l) => { g.beginPath(); g.moveTo(-dx * l, -dy * l); g.lineTo(dx * l, dy * l); g.moveTo(dx * l - (dx + dy) * l * 0.72, dy * l - (dy - dx) * l * 0.72); g.lineTo(dx * l, dy * l); g.lineTo(dx * l - (dx - dy) * l * 0.72, dy * l - (dy + dx) * l * 0.72); g.stroke(); }, d = { g: [0, 1], c: [1, 0], t: [0, -1], s: [-1, 0] };
    if (d[k]) fl(d[k][0], d[k][1], r * 0.6); else if (k === "r") { fl(d[p || "g"][0], d[p || "g"][1], r * 0.4); g.lineWidth *= 0.72; for (const m of [0, PI]) { g.beginPath(); g.arc(0, 0, r * 0.86, m - 0.3 * PI, m + 0.3 * PI); g.stroke(); } }
    else if (k === "x") { fl(cote === undefined || cote ? 1 : -1, 0, r * 0.62); g.lineWidth *= 0.7; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(-r * 0.5, q * r * 0.72); g.lineTo(r * 0.5, q * r * 0.72); } g.stroke(); }
    else if (COMMUNS[k]) picto(g, COMMUNS[k], 0, 0, r * 2.5, c, { vif: true });
    else if (k === "e") { g.beginPath(); g.moveTo(0, -r * 0.86); g.lineTo(0, r * 0.34); g.moveTo(-r * 0.36, 0); g.lineTo(0, r * 0.36); g.lineTo(r * 0.36, 0); g.stroke(); g.beginPath(); g.moveTo(-r * 0.8, r * 0.72); g.quadraticCurveTo(-r * 0.4, r * 0.42, 0, r * 0.72); g.quadraticCurveTo(r * 0.4, r * 1.02, r * 0.8, r * 0.72); g.stroke(); } g.restore();
  }
  // Un pion de la partition ; o : cote de la rafale, p position resserrée, fait : couleur du verdict, pale : pas encore son tour.
  function pion(g, k, x, y, r, o) {
    o = o || {}; const b = BOUTONS[TON[k]], fond = o.fait || (b ? b[2] : k === "x" ? CIEL : "#D9CCFA"); g.save(); g.translate(x, y); if (o.pale) g.globalAlpha *= o.pale; if (b) rond(g, 0, 0, r, fond); else boite(g, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.42, fond); g.strokeStyle = o.bord || N; g.lineWidth = o.trait || Math.max(1, r * 0.13); g.stroke(); glyphe(g, k, r * 0.72, N, o.cote, o.p); g.restore();
  }
  // Une suite de lettres et, pour chaque resserrage, la position en cours.
  const avecPos = q => { let p = "g"; return q.split("").map(k => { if (k === "g" || k === "c") p = k; return { k, p }; }); };
  const picB = k => (g, taille) => glyphe(g, k, taille * 0.42, N), boutonsDe = (bt, enVol) => bt.split("").map(q => { const b = BOUTONS[{ j: "J", o: "O", b: "B" }[q]]; return { mot: b[0], couleur: b[1], picto: picB({ j: enVol ? "o" : "a", o: "v", b: "e" }[q]), etat: "pret" }; });
  // La pose en vol, d'après l'état du corps : gr replié, gp comment, ten tendu, vr vrille en cours, al mains jointes, but plus rien à ouvrir depuis tl, eps écart à venir.
  function poseVol(q, f, tv) {
    tv = tv || q.t; let o = melPose(POSES.pointe, POSES.ange, borne(q.t * 3 - 0.6, 0, 0.35)); const tl = q.tl < 0 ? q.Tf * 0.12 : q.tl;
    if (q.but) { const u = borne((q.t - tl) / Math.max(0.2, q.Tf - tl), 0, 1); o = melPose(POSES.ange, f.n % 1 ? melPose(POSES.ecarte, POSES.fleche, q.al) : POSES.pieds, doux((u - 0.12) / 0.42)); const e = Math.abs(q.eps || 0); if (e > 32) { const base = Math.sin(f.r * (2 * PI * f.n + (q.eps || 0) * RAD)) > 0 ? POSES.plat : POSES.dos, p = Object.assign({}, base, { a: 1.9 + 0.5 * Math.sin(tv * 21), l: 0.65 + 0.2 * Math.cos(tv * 17), k: 0.5 + 0.35 * Math.sin(tv * 19) }); o = melPose(o, p, borne((e - 32) / 22, 0, 1) * doux(u * 2)); } }
    if (q.ten > 0) o = melPose(o, f.n % 1 ? POSES.fleche : POSES.t, q.ten * 0.94); if (q.vr > 0) o = melPose(o, POSES.vrille, Math.min(1, q.vr * 1.7)); return q.gr > 0 ? melPose(o, POSES[q.gp], doux(q.gr)) : o;
  }
  // Des cartes de 160 x 120 que la salle affiche et anime (arcade/regles.js) : le plongeur du jeu, le doigt, l'anneau, l'effet obtenu. s : secondes, en boucle.
  const VERT = "#5CF0A0";
  const FONDS = {
    ecole: ["#E9E0F8", "#FFE3B8", "#22B0CC", "#0A6C94"], bain: ["#5A2C1C", "#C9753C", "#2AA486", "#0A5E54"], olympique: ["#141E5A", "#3A50A8", "#1C8CDA", "#0A4A94"], toit: ["#4C9CE4", "#D6EEFA", "#1C9CE4", "#0C5CB0"], eprouvette: ["#E6DEF8", "#B9A9E2", "#48BCE8", "#0E5CAC"],
    falaise: ["#3A8CD8", "#D6EEFA", "#127A98", "#064468"], grotte: ["#040A26", "#1C4C92", "#0E78C4", "#062C6C"], nuit: ["#0A0530", "#3A2A86", "#1C78DC", "#08348C"], couchant: ["#7A3C86", "#FFB878", "#6E4A86", "#2C1C4C"],
  };
  let eauC = FONDS.ecole;   // les couleurs du fond en cours de dessin, pour voiler ce qui passe sous l'eau
  function fondCarte(g, lieu, L, h, ye, s) {
    const F0 = eauC = FONDS[lieu]; LIEU = lieu; g.fillStyle = lin(g, 0, 0, 0, ye, [F0[0], F0[1]]); g.fillRect(0, 0, L, h);
    if (lieu === "ecole") for (let i = 0; i < 4; i++) { boite(g, 8 + i * 40, 14, 26, 44, [13, 13, 2, 2], "#A9D2F2"); g.strokeStyle = "#FFFFFF"; g.lineWidth = 2.4; g.stroke(); } else if (lieu === "bain") for (let i = 0; i < 4; i++) { boite(g, 4 + i * 42, 26, 30, ye - 26, [14, 14, 2, 2], lin(g, 4 + i * 42, 0, 34 + i * 42, 0, ["#6A3018", "#FFCB92", "#6A3018"])); }
    else if (lieu === "olympique" || lieu === "nuit") { if (lieu === "nuit") for (const x of [26, 80, 134]) { poly(g, [[x - 3, 12], [x + 3, 12], [x + 26, ye], [x - 26, ye]], "rgba(255,244,206,.12)"); boite(g, x - 10, 6, 20, 9, 2, "#FFFBE8"); } for (let j = 0; j < 3; j++) for (let i = 0; i < 21; i++) rond(g, i * 8 + (j % 2) * 4, ye - 24 + j * 8, 3, voile(PUBLIC[(i * 3 + j * 5) % 8], 0.55)); }
    else if (lieu === "toit") { rond(g, 114, 13, 8, "#FFFBE2"); for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? "#9CB6D8" : "#B7CBE4"; g.fillRect(i * 15, ye - 16 - (i * 7) % 19, 16, 40); } } else if (lieu === "falaise" || lieu === "couchant") { rond(g, 88, lieu === "falaise" ? 16 : ye - 9, 10, "#FFFBE2"); poly(g, [[94, ye], [112, ye - 11], [130, ye - 5], [160, ye - 13], [160, ye]], lieu === "falaise" ? "#7FA8A4" : "#8C4A78"); }
    else if (lieu === "grotte") { ell(g, 84, ye - 4, 14, 26, "#5FC2EE"); for (let i = 0; i < 9; i++) poly(g, [[i * 18 - 6, 0], [i * 18 + 14, 0], [i * 18 + 4, 10 + (i * 7) % 15]], "#0A1540"); } else for (const y of [34, 68]) { g.fillStyle = "#FFFFFF"; g.fillRect(0, y, L, 3); for (let i = 0; i < 8; i++) boite(g, 6 + i * 21, y - 15, 11, 15, 3, voile(["#EC7739", "#3E9B76", "#8FC7E8", "#ECD567"][(i + y) % 4], 0.75)); }
    if (ye < h) { g.fillStyle = lin(g, 0, ye, 0, h, [F0[2], F0[3]]); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= L; x += 8) g.lineTo(x, ye + 1.3 * Math.sin(x * 0.13 + s * 2.4)); g.lineTo(L, h); g.fill(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.2; g.beginPath(); for (let x = 0; x <= L; x += 8) g[x ? "lineTo" : "moveTo"](x, ye + 1.3 * Math.sin(x * 0.13 + s * 2.4)); g.stroke(); }
  }
  const corps = (g, pose, th, x, y, k, o) => plongeur(g, Object.assign({ pose: POSES[pose] || pose, th, tau: 0, d: 1, psi: 0.4, x, y, k, t: TENUES.moi }, o));
  // Le doigt : rond clair cerclé de violet ; posé, il rapetisse, jaunit et rayonne.
  function doigtC(g, x, y, bas) { ell(g, x + 1.5, y + (bas ? 2 : 6), bas ? 9 : 10, bas ? 8 : 7, "rgba(20,4,60,.3)"); if (bas) { g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.stroke(); } rond(g, x, y - (bas ? 0 : 3), bas ? 8.5 : 11.5, bas ? Y : C); g.strokeStyle = "#5B3FB0"; g.lineWidth = 3; g.stroke(); }
  function anneauC(g, x, y, r, dans, c) { const bon = dans < 0.12 && dans > -0.22; if (dans < -0.25 || dans > 1) return; for (const [R1, q, w] of [[r, bon ? "#3BE58A" : C, 2.4], [r + 34 * Math.max(0, dans), bon ? "#3BE58A" : c, 3.6]]) { g.beginPath(); g.arc(x, y, R1, 0, 6.3); g.strokeStyle = N; g.lineWidth = w + 2.6; g.stroke(); g.strokeStyle = q; g.lineWidth = w; g.stroke(); } }
  function avisC(g, x, y, bien, r) { r = r || 10; rond(g, x, y, r, bien ? "#1E8A56" : "#C93A22"); g.strokeStyle = "#FFFFFF"; g.lineWidth = r * 0.26; g.lineCap = g.lineJoin = "round"; g.stroke(); g.beginPath(); if (bien) { g.moveTo(x - r * 0.42, y + r * 0.02); g.lineTo(x - r * 0.1, y + r * 0.36); g.lineTo(x + r * 0.46, y - r * 0.34); } else { g.moveTo(x - r * 0.36, y - r * 0.36); g.lineTo(x + r * 0.36, y + r * 0.36); g.moveTo(x + r * 0.36, y - r * 0.36); g.lineTo(x - r * 0.36, y + r * 0.36); } g.stroke(); }
  // Une gerbe : u de 0 à 1, f sa force ; toujours les mêmes gouttes.
  function gerbeC(g, x, y, u, f) { if (u <= 0 || u >= 1) return; const n = Math.round(6 + 20 * f); for (let i = 0; i < n; i++) { const a = -PI / 2 + ((i + 0.5) / n - 0.5) * 2.3, v = f * (26 + (i * 37 % 23)), px = x + Math.cos(a) * v * 1.3 * u, py = y + Math.sin(a) * v * 2.5 * u + 62 * f * u * u; if (py < y + 3) { rond(g, px, py, 1.3 + (i * 13 % 5) * 0.55 * f, "#2E9AD0"); rond(g, px - 0.4, py - 0.5, 0.9 + (i * 13 % 5) * 0.4 * f, "#FFFFFF"); } } g.strokeStyle = "rgba(255,255,255," + (1 - u) + ")"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 2, 5 + 26 * u * (0.5 + f), 2 + 4 * u, 0, 0, 6.3); g.stroke(); }
  const plancheC = (g, x, y, l, fl, c) => { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(x * 0.6, y, x + l, y + fl); g.lineTo(x + l, y + fl + 4.5); g.quadraticCurveTo(x * 0.6, y + 4.5, 0, y + 4.5); g.closePath(); g.fillStyle = c || "#DDF1FB"; g.fill(); g.strokeStyle = N; g.lineWidth = 1.8; g.stroke(); };
  // Sous la surface, le corps se voile.
  const plonge = (g, L, h, ye, f) => { f(); g.globalAlpha = 0.58; g.fillStyle = lin(g, 0, ye, 0, h, [eauC[2], eauC[3]]); g.fillRect(0, ye, L, h - ye); g.globalAlpha = 1; };
  // Le podium des finales : le plongeur monte de marche en marche ; places : combien de marches qualifient.
  function podiumC(g, L, h, s, lieu, places, duo) {
    fondCarte(g, lieu, L, h, h + 5, s); const M = [[80, 50], [40, 34], [120, 24]], place1 = places === 1 ? 0 : places === 2 ? 1 : 2, u = doux((s % 3 - 0.35) / 0.6), a = M[place1];
    M.forEach(([x, hh], i) => { const ok1 = i < places; boite(g, x - 19, h - hh, 38, hh + 4, 4, lin(g, x - 19, 0, x + 19, 0, ok1 ? ["#FFE99A", "#D9A62A"] : ["#C9C2DE", "#8D84AC"])); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); mots(g, String(i + 1), x, h - hh + 13, 15, N); if (i !== place1) { const c = [["#D8402B", C], ["#3E8FD0", "#FFFFFF"], ["#3E9B76", C]][i], y = h - hh; boite(g, x - 7, y - 30, 14, 29, 7, c[1]); g.save(); boite(g, x - 7, y - 30, 14, 29, 7); g.clip(); g.fillStyle = c[0]; g.fillRect(x - 7, y - 30, 14, 13); g.restore(); boite(g, x - 7, y - 30, 14, 29, 7); g.strokeStyle = N; g.lineWidth = 1.8; g.stroke(); rond(g, x - 2.6, y - 17, 1.3, N); rond(g, x + 2.6, y - 17, 1.3, N); } });
    const y = h - a[1] - 26 - 50 * (1 - u) - 3 * Math.abs(Math.sin(s * 5)) * (u >= 1 ? 1 : 0); if (duo) corps(g, "joie", 0, a[0] - 9, y, 21, { t: TENUES.duo, psi: 1 }); corps(g, "joie", 0, a[0] + (duo ? 8 : 0), y, 21, { psi: 1 }); if (u >= 1) avisC(g, a[0] + (a[0] < 60 ? -28 : 27), y - 14, true, 9);
  }
  const DESSINS = {
    choix(g, L, h, s, lieu) {
      fondCarte(g, lieu, L, h, h + 5, s); const t = s % 3, bas = t > 0.75 && t < 1.7; [["at", "x 8,5", 1], ["aco", "x 11", 2], ["agroe", "x 15", 4]].forEach(([q, co, df], k) => { const se = k === 1 && t > 0.75, y = 6 + k * 37, c = DFC[df - 1]; boite(g, 6, y, 148, 33, 8, se ? "#FFF6D0" : "#FFFDF6"); g.strokeStyle = se ? Y : c; g.lineWidth = se ? 4.5 : 2; g.stroke(); boite(g, 10, y + 4, 26, 25, 5, "#9FD0EE"); corps(g, ["ange", "c", "g"][k], [1.9, s * 3, s * 4.4][k], 23, y + 17, 12.5, { leger: 1 }); avecPos(q).forEach((z, j) => pion(g, z.k, 47 + j * 15.5, y + 11, 6.8, { p: z.p })); for (let j = 0; j < 5; j++) rond(g, 45 + j * 9, y + 25, 3, j < df ? c : "#CFC4E6"); mots(g, co, 136, y + 17, 12.5, c); });
      doigtC(g, 100, mel(96, 66, doux(t / 0.7)), bas);
    },
    // Le balancement : l'anneau se ferme quand la planche est au creux, le bouton jaune s'enfonce ; duo : le partenaire part au même instant ; dos : la croix à gauche d'abord ; or : l'anneau bleu passe, l'anneau doré compte.
    appel(g, L, h, s, lieu, o) {
      o = o || {}; const T = 3.2, t = s % T, q = o.or ? 1.95 : 1.45, u = t - q, bas = u > 0, c = bas ? 0 : (1 - Math.cos((t - q + 0.9) / 0.9 * 2 * PI + PI)) / 2, fl = bas ? 5 * Math.exp(-u * 4) * Math.cos(u * 20) : 7 * c, X = o.duo ? [34, 82] : [48]; cadre(g, L, h, s, lieu, 70);
      if (o.or && t > 0.95) poly(g, [[88, 0], [102, 0], [118, 56], [74, 56]], "rgba(255,214,110,.42)");
      const tour1 = o.dos ? doux((t - 0.4) / 0.3) : 0, P0 = melPose(POSES.pointe, POSES.elan, bas ? 1 - doux(u / 0.16) : c), k = 17, S = squelette({ pose: P0, th: 0, d: 1, psi: 0.4 }).bas, v = Math.min(1.1, Math.max(0, u));
      X.forEach((x, i) => { plancheC(g, x - 18, 50, 26, fl, i ? "#B9A6F0" : "#DDF1FB"); corps(g, P0, 0, x + 26 * v * (o.dos ? 1 : 1), 50 + (bas ? 0 : fl) + S * k - (bas ? 34 * v - 12 * v * v : 0), k, { t: i ? TENUES.duo : TENUES.moi, psi: tour1 > 0 && tour1 < 1 ? mel(0.4, PI - 0.4, tour1) : 0.4, d: tour1 >= 1 ? -1 : 1 }); });
      if (o.or) { if (t < 1.05) anneauC(g, 134, 28, 11, (0.95 - t) * 0.5, "#5E8FD8"); else if (u < 0.2) anneauC(g, 134, 28, 11, -u * 0.5, "#FFC21E"); } else if (u < 0.2) anneauC(g, 134, 28, 11, -u * 0.5, Y); if (u > 0.12 && u < 1.3) avisC(g, 134, 28, true, 10); if (o.or && t > 0.98 && t < 1.25) avisC(g, 134, 28, false, 7);
      pied(g, s, { T, boutons: boutonsDe(o.bt || "job"), suite: (o.dos ? [{ t: 0.35, d: 0.35, cran: 3 }] : []).concat([{ t: q, d: 0.4, b: 0 }]) });
    },
    // Trois positions, trois flèches.
    position(g, L, h, s, lieu) {
      const T = 3.6, t = s % T, i = Math.floor(t / 1.2), u = t - i * 1.2, q = ["g", "c", "t"][i]; cadre(g, L, h, s, lieu, 70); corps(g, melPose(POSES.ange, i < 2 ? POSES[q] : POSES.fleche, doux((u - 0.22) / 0.16) * (1 - doux((u - 1.05) / 0.12))), 1.2 + (i < 2 ? doux((u - 0.22) / 0.8) * 4 : 0), 46, 29, 24); pion(g, q, 98, 28, 13); mots(g, NOMS_P[q], 134, 29, 12, N);
      pied(g, s, { T, boutons: boutonsDe("j", 1), suite: [{ t: 0.2, d: 0.75, cran: 2 }, { t: 1.4, d: 0.75, cran: 1 }, { t: 2.6, d: 0.75, cran: 0 }] });
    },
    // Un vrai vol du jeu, sans faute : le corps, sa partition et le pavé vont ensemble. o : fig, bt, duo, vent.
    vol(g, L, h, s, lieu, o) {
      const f = FIG[o.fig], seq = (o.vent ? f.seq.replace(/e$/, "xe") : f.seq).replace(/^s?a/, ""), V = VOLS[o.fig + (o.vent || "")] || (VOLS[o.fig + (o.vent || "")] = programme(seq, f, 1.9, 0)), T = V.Tf + 1.1, t = s % T, ye = 58, u = t / V.Tf, k = 16, yv = 17 + 40 * u * u - 6 * Math.sin(PI * Math.min(1, u)) + Math.max(0, u - 1) * 60; cadre(g, L, h, s, lieu, ye); const q = ideal(V, Math.min(t, V.Tf)); let i = 0; while (i < V.plan.length && t > V.plan[i].t) i++;
      if (o.vent) { g.strokeStyle = "#FFFFFF"; g.lineCap = "round"; g.lineWidth = 2.4; const a = V.plan.find(z => z.k === "x").t; g.globalAlpha = borne(1 - (t - a) * 3, 0, 1); g.beginPath(); for (let j = 0; j < 5; j++) { const x = 90 - ((s * 80 + j * 31) % 100); g.moveTo(x, 8 + j * 10); g.lineTo(x + 16, 8 + j * 10); } g.stroke(); g.globalAlpha = 1; }
      plonge(g, L, 64, ye, () => { for (const [x, te] of o.duo ? [[20, TENUES.moi], [58, TENUES.duo]] : [[36, TENUES.moi]]) if (yv < 90) corps(g, poseVol(q, f), f.r * q.th, x, yv, k, { tau: q.tau * f.r, d: f.d, psi: 0.4 * f.d, t: te, leger: 1 }); }); gerbeC(g, 36, ye, (t - V.Tf) / 0.7, 0.13); if (o.duo) { gerbeC(g, 20, ye, (t - V.Tf) / 0.7, 0.13); gerbeC(g, 58, ye, (t - V.Tf) / 0.7, 0.13); }
      const Q = avecPos(seq), n = Q.length, dx = Math.min(21, 76 / n), x0 = 118 - dx * (n - 1) / 2; Q.forEach((z, j) => pion(g, z.k, x0 + j * dx, 22, j === i ? 10 : Math.min(8, dx * 0.48), { p: z.p, fait: j < i ? "#FFD34D" : 0, pale: j > i ? 0.75 : 0, bord: j === i ? "#FFFFFF" : N, trait: j === i ? 2.4 : 1 })); if (t > V.Tf + 0.15) avisC(g, 118, 44, true, 9); else if (i < n) { const w = V.plan[i].t - t; if (w < 0.7) { g.strokeStyle = w < 0.08 ? "#FFD34D" : C; g.lineWidth = 2.4; g.beginPath(); g.arc(x0 + i * dx, 22, 11 + 20 * Math.max(0, w), 0, 6.3); g.stroke(); } }
      const B0 = o.bt || "job", N0 = { J: "j", O: "o", B: "b" }; pied(g, s, { T, boutons: boutonsDe(B0, 1), suite: V.plan.map((a, j) => { const c = commande(a), d = Math.min(0.32, (j < n - 1 ? V.plan[j + 1].t : V.Tf + 0.3) - a.t - 0.06), z = { t: a.t, d }; if (N0[c]) z.b = B0.indexOf(N0[c]); else z.cran = "hdbg".indexOf(c); return z; }) });
    },
    serie(g, L, h, s, lieu) { const ye = 80, t = s % 3.6; fondCarte(g, lieu, L, h, ye, s); plonge(g, L, h, ye, () => { for (let i = 0; i < 3; i++) { const v = t - i * 0.45, y = 20 + 84 * v * v; if (v > 0 && y < 170) corps(g, "fleche", PI, 28 + i * 52, y, 22); } }); for (let i = 0; i < 3; i++) { const v = t - i * 0.45, x = 28 + i * 52; gerbeC(g, x, ye, (v - 0.75) / 0.6, 0.13); if (v > 0.25) avisC(g, x, 102, true, 7 + 2.4 * i); } },
    tube(g, L, h, s, lieu, sec) {
      fondCarte(g, lieu, L, h, h + 5, s); const x = 44, ye = 62, r = 24; boite(g, x - r, 50, 2 * r, 74, [0, 0, 8, 8], "rgba(255,255,255,.55)"); g.fillStyle = lin(g, 0, ye, 0, h, ["#58C8EE", "#0E5CAC"]); g.fillRect(x - r, ye, 2 * r, h); const un = (v, y0) => { const y = y0 + 58 * v * v; if (v > 0 && y < 150) { g.save(); if (y > 20) { g.beginPath(); g.rect(0, 0, L, ye); g.rect(x - r, ye, 2 * r, h); g.clip(); } corps(g, "fleche", PI, x, y, 22); g.restore(); } };
      if (sec) { const t = s % 2.4; un(t, 14); gerbeC(g, x, ye, (t - 0.8) / 0.7, 0.14); if (t > 0.75) avisC(g, 88, 30, true, 9); const u = doux((t - 0.75) / 0.3); if (u > 0) { boite(g, 82, 66 - 8 * u, 70, 32, 16, "#1E8A56"); mots(g, "+ 3 s", 117, 83 - 8 * u, 20, "#FFFFFF"); } }
      else { for (let i = 0; i < 3; i++) un((s * 1.05 + i * 0.75) % 2.25, -14); gerbeC(g, x, ye, (s * 1.05 % 0.75) / 0.6, 0.14); const X = 116, Y1 = 60; rond(g, X, Y1, 30, "#FFFDF6"); g.beginPath(); g.moveTo(X, Y1); g.arc(X, Y1, 26, -PI / 2, -PI / 2 + 2 * PI * (1 - (s % 3) / 3.4)); g.closePath(); g.fillStyle = O; g.fill(); rond(g, X, Y1, 16, "#FFFDF6"); mots(g, "60 s", X, Y1 + 1, 13, N); rond(g, X, Y1, 30); g.strokeStyle = N; g.lineWidth = 3.4; g.stroke(); boite(g, X - 5, Y1 - 39, 10, 8, 2, N); }
      g.strokeStyle = "#FFFFFF"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - r, 48); g.lineTo(x - r, h); g.moveTo(x + r, 48); g.lineTo(x + r, h); g.stroke(); g.lineWidth = 1.4; g.beginPath(); for (let y = 70; y < h; y += 9) { g.moveTo(x + r - 9, y); g.lineTo(x + r - 2, y); } g.stroke(); g.lineWidth = 2.6; g.beginPath(); g.ellipse(x, 48, r, 5, 0, 0, 6.3); g.stroke();
    },
    oser(g, L, h, s, lieu) { fondCarte(g, lieu, L, h, h + 5, s); const t = s % 3, bas = t > 0.7 && t < 1.3, u = doux((t - 0.95) / 0.8), c = DFC[4]; boite(g, 10, 14, 52, 80, 8, "#FFFDF6"); g.strokeStyle = bas ? Y : c; g.lineWidth = bas ? 5 : 3; g.stroke(); boite(g, 10, 14, 52, 15, [8, 8, 0, 0], c); for (let j = 0; j < 5; j++) rond(g, 18 + j * 9, 21.5, 2.8, "#FFFFFF"); corps(g, "c", s * 5, 36, 53, 21); mots(g, "x 30", 36, 77, 14, c); const R0 = [["#D8402B", 0.72], ["#3E8FD0", 0.6], ["#3E9B76", 0.5]]; R0.forEach(([q, v], i) => boite(g, 80 + i * 18, 106 - 84 * v, 13, 84 * v, 3, q)); const hh = 84 * mel(0.32, 0.95, u); boite(g, 137, 106 - hh, 15, hh, 3, O); g.strokeStyle = "#FFFFFF"; g.lineWidth = 2; g.stroke(); poly(g, [[144.5, 6 + 62 * (1 - u)], [152, 16 + 62 * (1 - u)], [137, 16 + 62 * (1 - u)]], "#3BE58A"); g.fillStyle = C; g.fillRect(74, 106, 82, 3); doigtC(g, 40, mel(112, 97, doux(t / 0.65)), bas); },
    hauteurs(g, L, h, s, lieu) { const ye = 104; fondCarte(g, lieu, L, h, ye, s); const q = Math.floor(s / 1.2 + 0.001) % 3, u = (s / 1.2 + 0.001) % 1; [[3, 92, 24], [10, 74, 74], [20, 46, 124]].forEach(([m, y, x], i) => { const on = i === q; boite(g, x - 20, y, 7, ye - y + 4, 1, "#8E99C4"); boite(g, x - 21, y, 40, 5, 2, on ? Y : "#DDF1FB"); g.strokeStyle = N; g.lineWidth = on ? 2.4 : 1.4; g.stroke(); if (on) { const P0 = melPose(POSES.pointe, POSES.elan, 0.5 + 0.5 * Math.cos(u * 6.28)); corps(g, P0, 0, x + 5, y + squelette({ pose: P0, th: 0, d: 1, psi: 0.4 }).bas * 19, 19); } boite(g, x - 9, y + 8, 28, 15, 5, N); mots(g, m + " m", x + 5, y + 16, 10.5, Y); }); },
    sort(g, L, h, s, lieu) { fondCarte(g, lieu, L, h, h + 5, s); const q = Math.floor(s / 1.1 + 0.05) % 3; for (let i = 0; i < 3; i++) { const x = 6 + i * 51, on = i === q, y = on ? 22 : 30; boite(g, x, y, 46, 66, 8, on ? "#FFFDF6" : "#CFC7E8"); g.strokeStyle = on ? Y : N; g.lineWidth = on ? 5 : 2; g.stroke(); const X = x + 23, Y1 = y + 35; if (i === 0) { corps(g, "vrille", PI, X, Y1, 22, { tau: on ? s * 7 : 0.6 }); g.strokeStyle = "#7A3FE0"; g.lineWidth = 2.6; for (const d of [-10, 10]) { g.beginPath(); g.ellipse(X, Y1 + d, 15, 4, 0, 0.3, 4.6); g.stroke(); } } else if (i === 1) { g.strokeStyle = "#2E7CC0"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); for (let j = 0; j < 4; j++) { const d = on ? (s * 30 + j * 9) % 14 : j * 3; g.moveTo(x + 6 + d, y + 14 + j * 13); g.lineTo(x + 20 + d, y + 14 + j * 13); } g.stroke(); corps(g, "fleche", PI - 0.4, X + 5, Y1, 20); } else { corps(g, "g", on ? s * 6 : 0.6, X, y + 19, 20); corps(g, "c", on ? s * 6 : 0.4, X, y + 48, 18); } } poly(g, [[29 + q * 51, 17], [21 + q * 51, 6], [37 + q * 51, 6]], O); },
  };
  // Une scène en haut, le pavé en bas, qui joue tout seul : la même main, les mêmes signes qu'en partie.
  const VOLS = {}, cadre = (g, L, h, s, lieu, ye) => { fondCarte(g, lieu, L, h, ye, s); g.fillStyle = "#2A1266"; g.fillRect(0, 60, L, h - 60); }, pied = (g, s, o) => pave.demo(g, s, Object.assign({ x: 24, y: 61, l: 111, directions: 4 }, o));
  const carteR = (titre, texte1, d, lieu, ...a) => ({ titre, texte: texte1, dessin: (g, L, h, s) => DESSINS[d](g, L, h, s, lieu, ...a) });
  const podium = (titre, texte1, lieu, places, duo) => ({ titre, texte: texte1, dessin: (g, L, h, s) => podiumC(g, L, h, s, lieu, places, duo) });
  const CARTES_N = [
    [carteR("Choisissez la figure", "Plus de pastilles : plus de gestes et de points.", "choix", "ecole"), carteR("Sautez au creux", "L'anneau se ferme : bouton jaune.", "appel", "ecole", { bt: "j" }), carteR("Prenez la position", "La croix : bas groupé, droite carpé, haut tendu.", "position", "ecole"), carteR("Ouvrez à temps", "Suivez les signes, puis bouton jaune : Ouvre.", "vol", "ecole", { fig: "bouchon", bt: "j" })],
    [carteR("Entrez bien droit", "Bouton bleu, juste avant l'eau.", "vol", "bain", { fig: "gelule", bt: "jb" }), carteR("Faites une série", "Chaque entrée pure de suite rapporte un bonus.", "serie", "bain")],
    [carteR("Vrillez", "Bouton orange : une demi-vrille par appui.", "vol", "olympique", { fig: "tire" }), carteR("Enchaînez", "Position, ouverture, vrille, entrée : dans l'ordre.", "vol", "olympique", { fig: "retour" })],
    [carteR("Partez à deux", "Sautez au deuxième creux, avec l'autre.", "appel", "toit", { duo: 1 }), carteR("Restez ensemble", "Chaque geste en même temps que l'autre.", "vol", "toit", { fig: "gelule", duo: 1 })],
    [carteR("Resserrez chaque tour", "La même flèche encore, à chaque tour fini.", "vol", "eprouvette", { fig: "dose" }), carteR("Battez la montre", "60 secondes ; une entrée bien droite en rend 3.", "tube", "eprouvette", 1)],
    [carteR("Contrez la rafale", "La croix contre le vent, dans le sens de la flèche.", "vol", "falaise", { fig: "gelule", vent: "x" })],
    [carteR("Tournez le dos à l'eau", "Croix à gauche avant le saut, puis bouton jaune.", "appel", "grotte", { dos: 1 }), carteR("Attendez l'anneau doré", "Il mène dans la lumière : plus de points.", "appel", "grotte", { or: 1 })],
    [podium("Montez sur le podium", "Finissez dans les trois premiers.", "nuit", 3), carteR("Osez pour remonter", "En retard ? Une figure plus dure rapporte plus.", "oser", "nuit")],
    [carteR("Changez de position", "Ouvrez, repliez-vous autrement, ouvrez encore.", "vol", "couchant", { fig: "autoclave" })],
    [carteR("Tout à deux", "Mêmes figures, dos à l'eau compris.", "vol", "nuit", { fig: "cornue", duo: 1 }), podium("Visez les deux marches", "Finissez premier ou deuxième, à deux.", "nuit", 2, 1)],
    [carteR("Regardez la hauteur", "3, 10 ou 20 m : la liste change avec elle.", "hauteurs", "olympique")],
    [carteR("Suivez le tirage", "Vrille, vent ou deux positions : le jury décide.", "sort", "nuit"), podium("Gagnez le concours", "Une seule place compte : la première.", "nuit", 1)],
  ];
  function regles(n) {
    if (!LOGO && typeof Image !== "undefined") { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; }
    const t = tour(n), L = CARTES_N[t.i]; if (t.n < NIVEAUX.length) return L; return t.k === 1 ? [podium("Gagnez encore", "Les adversaires sont plus forts : visez la première place.", t.lieu, 1)] : t.k ? [podium("Restez dans les deux", "Les adversaires sont plus forts : 1er ou 2e.", t.lieu, 2, t.jeu === "synchro")] : L.slice(0, 1);
  }

  /* ================= La partie ================= */
  const DITS = {
    pure: ["Entrée limpide !", "Zéro particule visible", "Conforme : lot libéré", "Eau de haute pureté", "Pas une goutte au jury"], bien: ["Belle entrée", "Bon pour la libération", "Dosage presque exact", "Le jury opine du bonnet"],
    moyen: ["Quelques gouttes au jury", "Reconstitution un peu agitée", "Le jury essuie ses lunettes"], peu: ["Rotation incomplète : lot à reprendre", "Il manquait un quart de tour"], trop: ["Un quart de tour de trop", "Centrifugé trop longtemps"],
    ventre: ["Le plat du jour", "Trop d'éclaboussures : lot isolé", "Le jury demande des surblouses"], dos: ["Étiquette au dos", "Atterrissage côté notice", "Le bassin a perdu 3 litres"], bombe: ["Bombe effervescente !", "Un comprimé géant à dissoudre", "Dissolution immédiate"],
  };
  // Les paliers du combo (entrées pures de suite) : la couleur de la traînée, de l'eau et de l'étiquette.
  const PALIERS = ["#FFFFFF", "#FFFFFF", "#FFD34D", "#FF9A3C", "#FF7AC0", "#B58CFF"], palier = k => PALIERS[borne(k, 0, 5)], HB = 36;   // HB : hauteur du bandeau
  // Le mot de chaque geste, écrit aux deux premiers essais ; ensuite le signe suffit.
  const GESTES = { a: "Saute au creux", s: "Dos à l'eau", g: "Bas : groupé", c: "Droite : carpé", t: "Haut : tendu", r: "Encore : resserrez", v: "Vrille", x: "Contre le vent", o: "Ouvre", e: "Entrée, corps droit" };
  const CARNET = {};   // la meilleure note de chaque figure, tant que la page reste ouverte
  const VERDICT = q => q >= REG.pile ? "#FFD34D" : q > 0.5 ? "#5CF0A0" : q > 0.12 ? "#FF9A3C" : "#FF6B52", DFC = ["#3E9B76", "#3E9B76", "#C98A12", "#D8662B", "#C2333A"];
  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), MEM = opt.memoire || {}, SU = MEM.su || (MEM.su = {}), NOTES = CARNET, s = creer(opt.niveau), T = s.T, NOM = T.lieu, LI = LIEUX[NOM] || {}, TUBE = NOM === "eprouvette";
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), VITE = vite(s);
    if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le plongeon de haute pureté. " + T.titre + ". Choisissez une figure avec les flèches haut et bas puis Espace, ou les touches 1 à 5. J ou Espace : saute, puis ouvre. " + (T.bt === "job" ? "K : vrille. L : entrée. " : T.bt === "jb" ? "K : entrée. " : "") + "Flèches : bas groupé, droite carpé, haut tendu.");
    // Le pavé commun de la salle. Sous la liste et le jury, il est caché : le doigt choisit ou passe, seul le clavier du pavé reste écouté.
    let parDoigt = false; const BTS = T.bt.split("").map(q => ({ j: "J", o: "O", b: "B" })[q]), pad = pave({ cv, H, directions: 4, boutons: boutonsDe(T.bt), filtre: () => clos || parDoigt && s.phase !== "appel" && s.phase !== "vol" && s.phase !== "eau" }); if (opt.espion) opt.espion(s, pad);
    let combo = 0, bris = null, rejeu = null, corpsDuo = null, tpDep = 0, xPlace = -0.35, der = null, dep = null, ech = 1, souffleN = 0, pasN = -1, tx = 180, ty = 200, projX = 180, projY = 300; const trace = [], film = [], filmDuo = []; let tpAppel = 0;
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, lent = 0, eco = false, maigre = 0, avant = performance.now(), msg = null, gloire = -9, secousse = 0, vent = 0, souffle = 0, eauT = -1, comment = "", passeur = 0;
    const gouttes = [], bulles = [], ondes = [null, null], buee = [], h1 = melange(9), grains = []; for (let i = 0; i < 40; i++) grains.push([h1(), h1(), 0.5 + h1(), h1() * 6.3]);
    const im = (w, p) => { const c = toile(w, Math.ceil(H / p)), g = c.getContext("2d"); return { c, g, w, h: c.height, pas: p, im: g.createImageData(w, c.height) }; }; let eauA = im(180, 2), eauB = im(120, 3); const eauV = im(132, 2.75);   // eauV : pendant l'élan et le vol, l'eau file, une définition moindre suffit
    const AM = LI.amb, amb = AM ? c => teinteVers(c, AM[0], AM[1]) : c => c, TN = q => AM ? Object.assign({}, q, { maillot: amb(q.maillot), peau: amb(q.peau), bonnet: amb(q.bonnet) }) : q, MOI = TN(TENUES.moi), DUO = TN(TENUES.duo);

    /* --- La caméra --- */
    const cam = { x: 1.4, y: 3, D: 8, hy: 190, F: 420 }, but = { x: 1.4, y: 3, D: 8, hy: 190, F: 420 };
    const KZ = z => cam.F / Math.max(0.4, z + cam.D), X3 = (x, z) => 180 + (x - cam.x) * KZ(z || 0), Y3 = (y, z) => cam.hy - (y - cam.y) * KZ(z || 0), PT = (x, y, z) => [X3(x, z), Y3(y, z)];
    const poser = (t, x, yb, z, a) => { const k = KZ(z), X = X3(x, z), y = Y3(yb + t.h, z); if (X > W || X + t.w * k < 0 || y > H || y + t.h * k < 0) return; if (a !== undefined) ctx.globalAlpha = a; ctx.drawImage(t.c, X, y, t.w * k, t.h * k); ctx.globalAlpha = 1; };
    const quad = (L, c) => poly(ctx, L.map(p => PT(p[0], p[1], p[2])), c);
    // Une boîte : face avant, dessus ou dessous selon l'œil, côté droit ou gauche.
    const caisse = (x0, x1, y0, y1, z0, z1, f, d, c) => { if (cam.y > y1) quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], d); if (cam.y < y0) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], teinte(f, -0.45)); if (cam.x > x1) quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c || teinte(f, -0.25)); if (cam.x < x0) quad([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], c || teinte(f, -0.25)); quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], f); };

    /* --- Le plongeur dans le monde --- */
    // L'élan tient dans le temps d'appel qui existe déjà : la course finit au premier creux, celui où l'anneau se ferme. Trois départs : la course et son saut d'appel,
    // le départ dos à l'eau (il marche, pivote, talons dans le vide), l'équilibre sur les mains (plongeon tendu ou figure la plus dure, sur dalle ou rocher).
    const TREMP = () => s.app === "tremplin", genre = f => f.d < 0 ? "dos" : !TREMP() && (f.df > 4 || f.p === "t") && f.r > 0 ? "mains" : "course";
    const pliure = tp => { if (!TREMP()) return 0; const u = tp / s.prem, force = 0.5 + 0.04 * Math.min(3, s.h); if (u < 1) return u < 0.93 ? 0.035 + (u < 0.62 ? 0.03 * Math.abs(Math.sin(u * 16)) : -0.03) : mel(0.03, force, doux((u - 0.93) / 0.07)); const w = ((tp - s.prem) / s.per) % 1; return w < 0.16 ? force * Math.cos(w / 0.16 * PI * 0.75) : w > 0.86 ? force * doux((w - 0.86) / 0.14) : -0.07 * Math.sin((w - 0.16) * 30) * (1 - w); };
    const flechi = () => rejeu && rejeu.tv < 0 ? pliure(tpDep + rejeu.tv) : s.phase === "appel" ? pliure(s.tp) : (s.phase === "vol" || rejeu) && TREMP() ? 0.42 * Math.exp(-(rejeu ? rejeu.tv : s.vol.t) * 2.6) * Math.cos((rejeu ? rejeu.tv : s.vol.t) * 23 + 0.5) : TREMP() ? 0.03 : 0;
    const planche = x => s.h - flechi() * Math.pow(borne((x + 2.1) / 2.1, 0, 1), 1.6);
    const foulee = (f, v) => ({ h: 0.22 * v + 0.05, k: 0.12, a: -0.75 * Math.sin(f) * v, c: 0.55 + 0.5 * v, l: 0.03, p: 0.35, n: 0, b: [0.75 * Math.sin(f) * v, 0.55 + 0.5 * v], jh: 0.62 * Math.sin(f) * v, k1: 0.95 * Math.max(0, -Math.cos(f)) * v, k2: 0.95 * Math.max(0, Math.cos(f)) * v });
    // La place et la pose pendant l'appel ; air : hauteur au-dessus de la planche.
    function elan(f, tp, x0) {
      const u = tp / s.prem, g = genre(f), M = { x: -0.35, th: 0, d: 1, pose: POSES.debout, air: 0 }, w = u < 1 ? 0 : ((tp - s.prem) / s.per) % 1, saut = u < 1 ? 0 : Math.sin(PI * borne((w - 0.16) / 0.7, 0, 1)), flex = u < 1 ? doux((u - 0.86) / 0.14) : 1 - doux(w / 0.16) + doux((w - 0.86) / 0.14);
      if (g === "course") {
        if (u < 0.6) { const v = u / 0.6, e = v * (0.55 + 0.45 * v), L = -1.4 - x0; M.x = x0 + L * e; M.pose = foulee(v * PI * Math.max(2, Math.round(Math.abs(L) / 0.55)), Math.min(1, v * 5)); M.pas = Math.floor(v * Math.max(2, Math.round(Math.abs(L) / 0.55))); }
        else if (u < 0.94) { const v = (u - 0.6) / 0.34; M.x = mel(-1.4, -0.35, v); M.air = 1.75 * v * (1 - v) * (TREMP() ? 1 : 0.55); M.pose = v < 0.6 ? melPose(foulee(0, 1), POSES.impulsion, doux(v / 0.35)) : melPose(POSES.impulsion, POSES.pointe, doux((v - 0.6) / 0.4)); }
        else { M.pose = melPose(POSES.pointe, POSES.elan, flex); M.air = saut * (TREMP() ? 0.42 : 0.12); }
      } else if (g === "dos") {
        if (u < 0.42) { const v = u / 0.42; M.x = mel(x0, -0.3, v); M.pose = foulee(v * PI * 3, Math.min(1, v * 6) * (1 - doux((v - 0.85) / 0.15))); M.pas = Math.floor(v * 3); } else { M.x = -0.3; const pv = doux((u - 0.42) / 0.24); if (pv < 1) M.psi = mel(0.4, PI - 0.4, pv); else M.d = -1; const lv = u < 1 ? Math.sin(PI * borne((u - 0.62) / 0.34, 0, 1)) : saut; M.pose = u > 0.62 ? melPose(melPose(POSES.debout, POSES.pointe, lv), POSES.elan, flex) : POSES.debout; M.air = saut * (TREMP() ? 0.3 : 0.05); }
      } else {
        const v = doux((u - 0.3) / 0.34); M.x = mel(x0, -0.28, doux(u / 0.3)); M.th = PI * v; M.mains = v > 0.02; M.pose = u < 0.3 ? foulee(u * 20, Math.min(1, u * 9) * (1 - doux((u - 0.24) / 0.06))) : melPose(melPose({ h: 1.5, k: 0.9, a: 2.6, c: 0.1, l: 0, p: 0.4, n: 0.2 }, POSES.fleche, doux((v - 0.35) / 0.6)), { h: 0.3, k: 0.35, a: 2.5, c: 0.75, l: 0, p: 1, n: -0.3 }, flex * 0.85); M.th += 0.035 * Math.sin(tv * 5) * v;
      } return M;
    }
    // Le vol affiché : mêmes durée, départ et arrivée que le cœur, mais une pesanteur plus franche, donc un vrai sommet et une chute qui accélère.
    const loi = v => v.loi || (v.loi = (() => { const g = REG.g * (TREMP() ? 1.35 : s.app === "dalle" ? 1.24 : 1.17), T0 = v.Tf; return { g, v0: (g * T0 * T0 / 2 - (s.h - 0.15)) / T0 }; })());
    const gravite = (v, t) => { const l = loi(v); return [v.x0 - 0.35 + v.vx * t, v.y0 + l.v0 * t - l.g * t * t / 2]; }, vite0 = v => loi(v).g * v.Tf - loi(v).v0, vy = () => { const v = s.vol, l = v && loi(v); return !v ? 0 : s.phase === "vol" ? l.v0 - l.g * v.t : 0; };
    // La force de la chute, de 0 à 1 : elle vient de la vitesse, et pèse d'autant plus que le plongeoir est haut.
    const chute = () => s.phase === "vol" && !rejeu ? borne((-vy() - 2.2) / 7.5, 0, 1) * borne(0.22 + s.h / 15, 0, 1) : 0;
    const etatVol = v => ({ t: v.t, Tf: v.Tf, gr: v.gr, gp: v.gp, ten: doux((v.t - v.ten) / 0.14) * (v.ten >= 0 ? 1 : 0), vr: v.vr, al: v.al >= 0 ? doux((v.t - v.al + 0.03) / 0.09) : 0, but: v.but, tl: v.tl, eps: v.eps + v.derive + v.flou });
    let memo = { x: 0, y: 0, th: 0, pose: POSES.debout };
    // Où est le plongeur, et comment : de l'élan au bain, puis à la surface.
    function moi() {
      const f = s.fig || { n: 0.5, d: 1, r: 1, p: "c" };
      if (s.phase === "choix") {
        // Il regarde l'eau, orteils au bord, puis recule jusqu'à sa marque d'élan.
        const r = 0.02 * Math.sin(tv * 2.4), t = s.tp, L = TREMP() ? -3.5 : -3.2, v = borne((t - 0.95) / 1.3, 0, 1); xPlace = mel(-0.2, L, doux(v)); const re = doux((t - 0.1) / 0.35) * (1 - doux((t - 0.8) / 0.25)); return { pied: planche(xPlace), x: xPlace, th: 0, d: 1, pose: v > 0 && v < 1 ? foulee(-v * PI * 5, 0.5) : melPose(Object.assign({}, POSES.debout, { k: 0.04 + r, h: 0.03 + r, a: 0.12 + r * 2 }), POSES.regard, re) };
      }
      if (s.phase === "appel") { const E0 = elan(f, s.tp, xPlace); return Object.assign(E0, { pied: planche(E0.x) + E0.air, psi: E0.psi }); }
      if (s.phase === "vol") { const v = s.vol, [x, y] = gravite(v, v.t), k = dep ? 1 - doux(v.t / 0.34) : 0; const p = poseVol(etatVol(v), f, tv); const off = dep && dep.mains ? PI * (1 - doux(v.t / (v.Tf * 0.45))) : 0, tour1 = ech < 0.99 ? 0.75 * (1 - ech) / 0.5 : 0; return memo = { x: x + (dep ? dep.dx * k : 0), y: y + (dep ? dep.dy * k : 0), th: f.r * v.th + off, d: f.d, tau: v.tau * (f.r > 0 ? 1 : -1), psi: 0.4 + tour1, pose: p, oh: v.but && Math.abs(v.eps + v.derive + v.flou) > 32 }; }
      const D = s.dernier || {}, v = s.vol, e = D.bombe ? 0 : D.eps || 0, ve = vite0(v), dm = D.bombe ? 1.5 : 1 + 2.1 * Math.cos(e * RAD) * Math.min(1.15, 0.7 + s.h * 0.05), duree0 = VITE ? REG.eauVite : REG.eau, t = s.phase === "eau" ? s.tp : duree0 + s.tp, x0 = gravite(v, v.Tf)[0], rem = doux((t - 0.62) / (VITE ? 0.6 : 1)), tour0 = f.n % 1 !== 0 && !D.bombe ? PI : 0, base = v.A + (D.bombe ? 0 : e * RAD), fond = 1.1 - (dm + 1.1) * (1 - Math.exp(-t * ve / (dm + 1.1)));
      // Trop ou trop peu tourné : les jambes basculent ; sur le dos : les pieds ressortent les premiers.
      const plein = Math.round((base + tour0) / (2 * PI)) * 2 * PI, surf = -0.42 + 0.04 * Math.sin(tv * 2.2), gr = D.bombe ? 1 - doux((t - 0.25) / 0.4) : 0, q0 = D.genre, dr = q0 === "dos" && !VITE ? 1 - doux((t - duree0 - 0.75) / 0.45) : 0, p0 = D.bombe ? melPose(POSES.nage, POSES.g, gr) : q0 === "ventre" ? POSES.plat : q0 === "dos" ? POSES.dos : q0 === "trop" ? melPose(POSES.fleche, POSES.bascule, 1 - doux(t / 0.5)) : q0 === "peu" ? melPose(POSES.fleche, POSES.casse, 1 - doux(t / 0.5)) : f.n % 1 ? POSES.fleche : POSES.pieds, fin = D.gicle > 0.6 ? POSES.flotte : POSES.joie, ps = melPose(melPose(p0, POSES.nage, rem), s.phase === "fin" && s.reussi ? POSES.joie : fin, doux((t - duree0 + 0.15) / 0.4)); if (s.phase !== "eau") { ps.a += 0.18 * Math.sin(tv * 6); if (dr > 0) { ps.jh = 0.5 * Math.sin(tv * 13) * dr; ps.k = 0.25; } }
      return { x: x0 + v.vx * 0.35 * (1 - Math.exp(-t * 2)) + rem * 0.45, y: mel(fond, surf, rem) + dr * rem * 0.12, th: mel(f.r * base, f.r * plein, rem) + dr * rem * PI, d: f.d, psi: s.phase === "eau" ? undefined : 0.9, tau: mel(v.tau, Math.ceil(v.tau / 2 / PI - 0.01) * 2 * PI, rem) * (f.r > 0 ? 1 : -1), pose: ps, nu: D.gicle > 0.6 && t > 0.3, oh: D.gicle > 0.6 && t < 1.6 };
    }
    // La fluidité : le corps affiché suit la pose voulue avec une vitesse continue. Une cible qui bouge est suivie sans retard ; une cible qui saute (nouvelle pose, nouveau moment du plongeon)
    // est rejointe en douceur, en deux dixièmes de seconde. Tous les angles y passent, et la rotation, la vrille, l'angle de vue, la place. Le cœur du jeu n'en sait rien.
    // Un bras qui va saisir les tibias tourne vite, mais jamais d'un coup : sa vitesse (15 radians par seconde) et son élan sont bornés, et il ralentit avant d'arriver.
    const tourne = (e, d, dt) => {
      const c = borne(e.d[0] * d[0] + e.d[1] * d[1] + e.d[2] * d[2], -1, 1), an = Math.acos(c); if (an < 1e-4) { e.v *= 0.5; return e.d; } e.v = Math.min(15, e.v + 210 * dt, Math.sqrt(2 * 170 * an) + 0.3, an / dt); const st = Math.min(1, e.v * dt / an); let q; if (an > 3.1) q = e.d.map((x, i) => mel(x, [d[1], -d[0], 0.3][i], st)); else { const sn = Math.sin(an), a = Math.sin((1 - st) * an) / sn, b = Math.sin(st * an) / sn; q = e.d.map((x, i) => x * a + d[i] * b); } const n = Math.hypot(q[0], q[1], q[2]) || 1; return e.d = q.map(x => x / n);
    };
    const suiveur = () => {
      const E0 = new Map(); let cle = null, B1 = null; const un = (n, g, dt, w, vm, tour) => {
        let e = E0.get(n); if (!e) { E0.set(n, { y: g, v: 0, g, gv: 0 }); return g; } if (tour) g = e.g + Math.atan2(Math.sin(g - e.g), Math.cos(g - e.g)); const p = (g - e.g) / dt, gv = Math.abs(p - e.gv) > vm ? e.gv * 0.5 : p, d = e.y - (g - gv * dt), dv = e.v - gv, c = dv + w * d, x = Math.exp(-w * dt); e.y = g + (d + c * dt) * x; e.v = gv + (dv - w * c * dt) * x; e.g = g; e.gv = gv; return e.y;
      };
      return (M, dt, c) => {
        if (c !== cle) { cle = c; E0.clear(); B1 = null; } dt = Math.max(dt, 1e-3); const p = M.pose, q = { ikp: p.ikp || 0.5 }, b = p.b || [p.a, p.c]; for (const k of ["h", "k", "a", "c", "l", "p", "n", "jh", "k1", "k2", "ik"]) q[k] = un(k, p[k] || 0, dt, 19, 9); q.ikp = un("ikp", q.ikp, dt, 19, 9); q.b = [un("b0", b[0], dt, 19, 9), un("b1", b[1], dt, 19, 9)];
        const L = squelette({ pose: q, local: 1 }).bras.map(z => [[0, 1, 2].map(i => (z[1][i] - z[0][i]) / BRAS), [0, 1, 2].map(i => (z[2][i] - z[1][i]) / AVANT)]); if (!B1) B1 = L.map(z => z.map(d => ({ d, v: 0 }))); q.sens = L.map((z, i) => z.map((d, j) => tourne(B1[i][j], d, dt)));
        // Le sens du regard devient un angle de vue : un demi-tour tourne, il ne se retourne pas d'un coup.
        const o = Object.assign({}, M, { pose: q, d: 1, th: un("th", M.th, dt, 24, 9, 1), tau: un("tau", M.tau || 0, dt, 22, 9, 1), psi: un("psi", (M.psi === undefined ? 0.4 : M.psi) * M.d + (M.d < 0 ? PI : 0), dt, 16, 9, 1), x: un("x", M.x, dt, 26, 4) }); if (M.pied === undefined) o.y = un("y", M.y, dt, 30, 4); else E0.delete("y"); return o;
      };
    }, suitMoi = suiveur(), suitDuo = suiveur();
    const dessinePl = (M, z, tenue, o) => { const k = KZ(z), A = Object.assign({ pose: M.pose, th: M.th, tau: M.tau || 0, d: M.d, psi: (M.psi === undefined ? 0.4 : M.psi) * M.d, x: X3(M.x, z), y: 0, k, t: tenue, nu: M.nu, mains: M.mains, leger: 0, mouille: z === 0 && s.stats.plongeons > 0, mine: M.oh ? "oh" : "" }, o); if (M.pied !== undefined) M.y = M.pied - squelette(A).bas; A.y = Y3(M.y, z); plongeur(ctx, A); return M; };
    // Le partenaire du synchronisé : il fait toujours le plongeon juste.
    function duo() {
      const f = s.fig || { n: 0.5, d: 1, r: 1, p: "c" }; if (s.phase === "choix") return moi(); if (s.phase === "appel" && s.tp < creux(s, 1)) { const E0 = elan(f, s.tp, xPlace); return Object.assign(E0, { pied: planche(E0.x) + E0.air }); }
      const V = s.part, Tf = V.Tf, v = s.vol && s.phase !== "appel" ? s.vol : null, t = v ? v.t + v.dec + (s.phase === "vol" ? 0 : s.phase === "eau" ? s.tp : REG.eau + s.tp) : s.tp - creux(s, 1), base = { x0: 0.15, y0: s.h + 0.95, vx: (1.7 + 0.03 * s.h) / Tf, Tf };
      if (t < Tf) { const q = ideal(V, t), [x, y] = gravite(base, t), off = genre(f) === "mains" ? PI * (1 - doux(t / (Tf * 0.45))) : 0; return { x, y, th: f.r * q.th + off, d: f.d, tau: q.tau * (f.r > 0 ? 1 : -1), pose: poseVol(q, f), vol: 1 }; }
      const u = t - Tf, rem = doux((u - 0.62) / 1), ve = vite0(base), dm = 2.6, A = 2 * PI * f.n, fond = 1.1 - (dm + 1.1) * (1 - Math.exp(-u * ve / (dm + 1.1))); if (!duo.fait) { duo.fait = 1; gicler(gravite(base, Tf)[0] + DX, ZD, 0.1); }
      return { x: gravite(base, Tf)[0] + rem * 0.4, y: mel(fond, -0.42 + 0.04 * Math.sin(tv * 2 + 1), rem), th: f.r * mel(A, A + (f.n % 1 ? PI : 0), rem), d: f.d, psi: u > 1.4 ? 0.9 : 0.4, pose: melPose(melPose(f.n % 1 ? POSES.fleche : POSES.pieds, POSES.nage, rem), POSES.joie, doux((u - 1.4) / 0.4)) };
    }

    /* --- Éclaboussures, bulles, ondes --- */
    function gicler(x, z, f, sorte, sens) {
      ondes[1] = ondes[0]; ondes[0] = [x, 0, Math.min(1.3, 0.25 + f), sorte || "", sens || 0]; if (calme) f = Math.min(f, 0.4); const plat = sorte === "ventre" || sorte === "dos", n = Math.round((9 + 120 * Math.min(1.15, f)) * (eco ? 0.5 : 1));
      // Pure : un filet qui monte droit. À plat : deux nappes basses et larges. En bombe : une couronne haute. De travers : la gerbe part du côté des jambes.
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, c = Math.random(), fin = f < 0.2, r = (fin ? 0.05 : 0.12) + Math.random() * 0.4 * f, v = (fin ? 0.12 : 0.35 + 1.8 * f) * (0.3 + Math.random()) * (plat ? 1.7 : 1), up = (fin ? 1.6 : (1.2 + 5 * Math.min(1.1, f)) * (plat ? 0.62 : sorte === "bombe" ? 1.15 : 1)) * (0.35 + 0.8 * c); gouttes.push({ x: x + Math.cos(a) * r * (plat ? 2.4 : 1), y: 0.02, z: z + Math.sin(a) * r, vx: Math.cos(a) * v + (sens || 0) * 1.9 * f * c, vy: up, vz: Math.sin(a) * v * 0.8, r: 0.02 + Math.random() * Math.random() * (0.045 + 0.085 * f), t: 0 }); }
      if (f > 0.55 && !calme && z === 0) for (let i = 0; i < 9; i++) buee.push({ x: 20 + Math.random() * 320, y: 90 + Math.random() * 280, r: 5 + Math.random() * 11, t: -0.25 - Math.random() * 0.3, v: 8 + Math.random() * 40 });
      if (gouttes.length > 420) gouttes.splice(0, gouttes.length - 420);
    }
    function particules(dt) {
      for (let i = gouttes.length - 1; i >= 0; i--) { const p = gouttes[i]; p.t += dt; p.vy -= 6.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0) gouttes.splice(i, 1); }
      for (let i = bulles.length - 1; i >= 0; i--) { const p = bulles[i]; p.t += dt; p.y += (0.35 + p.r * 9) * dt; p.x += Math.sin(p.t * 7 + p.f) * 0.18 * dt; if (p.y > -0.03 || p.t > 3.5) bulles.splice(i, 1); }
      for (let i = buee.length - 1; i >= 0; i--) { const p = buee[i]; p.t += dt; if (p.t > 0.25) p.y += p.v * dt; if (p.t > 1.7) buee.splice(i, 1); } for (const o of ondes) if (o) o[1] += dt * (calme ? 0.5 : 1); secousse = Math.max(0, secousse - dt);
      if (s.phase === "eau" && eauT >= 0 && s.tp < 1.2 && !clos) { const M = memo, n = eco ? 1 : 3; for (let i = 0; i < n && bulles.length < 170; i++) if (M.y < 0) bulles.push({ x: M.x + (Math.random() - 0.5) * 0.4, y: Math.min(-0.05, M.y + (Math.random() - 0.3) * 1), z: (Math.random() - 0.5) * 0.5, r: 0.012 + Math.random() * Math.random() * 0.06, t: 0, f: Math.random() * 6 }); }
    }
    function traceGouttes(devant) {
      const cl = LI.soir ? ["#FFD9C4", "#B9728C"] : LI.lumineux ? ["#D8F8FF", "#3FA9E0"] : TUBE ? ["#F0FBFF", "#74C4E8"] : ["#FFFFFF", teinte("#8FD3F2", LI.nuit ? -0.15 : 0.1)];
      for (const p of gouttes) { if ((p.z < 0) !== devant) continue; const q = PT(p.x, p.y, p.z), r = Math.max(0.7, p.r * KZ(p.z)), a = Math.atan2(-p.vy, p.vx), l = 1 + Math.min(1.1, Math.hypot(p.vx, p.vy) * 0.16); ell(ctx, q[0], q[1], r * l, r, cl[1], a); if (r > 1.1) ell(ctx, q[0] - r * 0.25, q[1] - r * 0.3, r * 0.55 * l, r * 0.5, cl[0], a); }
      // Le trou d'eau se referme : un jet central remonte, d'autant plus haut que l'entrée était lourde.
      { const o = ondes[0], u = o ? (o[1] - 0.16) / 0.75 : 9; if (o && !devant && u > 0 && u < 1 && cam.y > 0 && !calme) { const k = KZ(0), hh = (o[2] < 0.4 ? 0.55 : 0.5 + o[2] * 1.7) * Math.sin(PI * Math.pow(u, 0.8)) * k, w = (o[2] < 0.4 ? 0.035 : 0.06 + 0.13 * o[2]) * k, X = X3(o[0], 0) + (o[4] || 0) * 8, y0 = Y3(0, 0); ctx.beginPath(); ctx.moveTo(X - w * 2.2, y0 + 2); ctx.quadraticCurveTo(X - w * 0.7, y0 - hh * 0.25, X - w * 0.55, y0 - hh * 0.85); ctx.quadraticCurveTo(X, y0 - hh * 1.12, X + w * 0.55, y0 - hh * 0.85); ctx.quadraticCurveTo(X + w * 0.7, y0 - hh * 0.25, X + w * 2.2, y0 + 2); ctx.closePath(); ctx.fillStyle = lin(ctx, X - w, 0, X + w, 0, [voile(cl[1], 0.75), voile(cl[0], 0.95), voile(cl[1], 0.7)]); ctx.fill(); } }
      // La gerbe : une couronne d'eau qui monte et retombe.
      const o = ondes[0]; if (o && o[2] > 0.5 && o[1] < 0.85) { const u = o[1] / 0.85, large = o[3] === "ventre" || o[3] === "dos", hh = (o[2] - 0.2) * (large ? 1.5 : 2.5) * Math.sin(PI * Math.pow(u, 0.7)), rr = (large ? 0.9 : 0.4) + o[2] * 0.75 * u, k = KZ(0), X = X3(o[0], 0), y0 = Y3(0, 0), ry = rr * k * borne(cam.y / cam.D, 0.05, 0.6); if (hh > 0.05 && cam.y > 0) { ctx.beginPath(); const n = 11, a0 = devant ? 0 : PI; for (let i = 0; i <= n; i++) { const a = a0 + PI * i / n; ctx[i ? "lineTo" : "moveTo"](X + Math.cos(a) * rr * k * 0.62, y0 + Math.sin(a) * ry * 0.62); } for (let i = n; i >= 0; i--) { const a = a0 + PI * i / n, pi = i % 2 ? 1 : 0.62 + 0.2 * Math.sin(i * 5); ctx.lineTo(X + (Math.cos(a) * (1.1 + 0.25 * pi) + (o[4] || 0) * 0.5 * pi) * rr * k, y0 + Math.sin(a) * ry - hh * k * pi); } ctx.closePath(); ctx.fillStyle = lin(ctx, 0, y0 - hh * k, 0, y0, [voile(cl[0], 0.92 * (1 - u * 0.6)), voile(cl[1], 0.35)]); ctx.fill(); } }
    }

    /* --- Les lieux --- */
    const PANNEAU = "EAU PROFONDE : " + T.prof + " m";
    const bord3 = (x0, x1, y0, y1, z, coul, t, px, c) => { const [a, b] = PT(x0, y1, z), k = KZ(z); ctx.fillStyle = coul; ctx.fillRect(a, b, (x1 - x0) * k, (y1 - y0) * k + 0.6); if (t) for (let x = x0 + 4; x < x1; x += 9) { const X = X3(x, z); if (X > -80 && X < W + 80) motsD(ctx, t, X, Y3((y0 + y1) / 2, z) + 0.5, px * k, c || Y); } };
    function gradins() {
      const n = LI.rangs, saute = eco && n > 4 && chute() > 0.25; for (let i = n - 1; i >= 0; i--) { if (saute && i % 3 === 1) continue; const joie = tv - gloire < 2.6 || !clos && combo > 1 && (combo > 3 || (i + (combo > 2 ? 0 : 1)) % 2 === 0) ? 1 : 0, z = LI.zs + 0.35 + i * 1.05, y = 0.9 + i * 0.7, b = joie ? 0.08 * Math.abs(Math.sin(tv * 9 + i * 1.3)) : 0.012 * Math.sin(tv * 1.6 + i); bord3(-20, 26, y - 0.72, y + 0.02, z, LI.nuit ? (i % 2 ? "#1C1156" : "#22166A") : NOM === "olympique" ? (i % 2 ? "#1B2866" : "#233278") : NOM === "bain" ? "#4A2214" : "#6E58B4"); const t = rang3((i + 1) % 3, joie && !calme); for (let x = -20 - (i * 5) % 9; x < 26; x += 24) poser(t, x, y + (calme ? 0 : b) - 0.42, z); }
      if (LI.nuit || NOM === "olympique") { const y0 = Y3(0.9 + (n - 1) * 0.7 + 1.3, LI.zs + n * 1.05), y1 = Y3(0.9, LI.zs); ctx.fillStyle = lin(ctx, 0, y0, 0, y1, ["rgba(8,6,44,.42)", "rgba(8,6,44,.1)"]); ctx.fillRect(0, y0, W, y1 - y0); }
      bord3(-20, 26, 0, 0.95, LI.zs, "#26076D", PANNEAU, 0.52);
    }
    const villes = nuit => tex("ville" + nuit, 120, 16, 7, (g, w, h) => { const a = melange(21); g.fillStyle = nuit ? "#150C48" : "#9DB4D4"; g.fillRect(0, h - 6, w, 6); for (let r = 0; r < 3; r++) { let x = -2; while (x < w) { const l = 3 + a() * 6, y = h - 2 - (3 - r) * 2.2 - a() * 4.5; g.fillStyle = nuit ? ["#1B1156", "#160D49", "#100838"][r] : ["#B7CBE2", "#93ABCE", "#7088B8"][r]; g.fillRect(x, y, l, h - y); for (let j = y + 0.6; j < h - 1; j += 1) for (let i = x + 0.5; i < x + l - 0.5; i += 0.9) if (a() < (nuit ? 0.3 : 0.5)) { g.fillStyle = nuit ? "rgba(255,222,140," + (0.4 + a() * 0.6) + ")" : "rgba(250,252,255,.5)"; g.fillRect(i, j, 0.4, 0.5); } x += l + a() * 0.8; } } });
    function lointain() {
      const hy = cam.hy; if (LI.dehors || LI.mer) {
        if (NOM === "grotte") return grotteFond(); ctx.drawImage(ciel(NOM), 0, hy - 339.5, W, 340); if (hy > 339) { ctx.fillStyle = LI.nuit ? "#080426" : "#2870CC"; ctx.fillRect(0, 0, W, hy - 338); }
        if (!LI.mer) { const n = LI.nuit ? 1 : 0, z = 46, yb = n ? 0 : -12, t = villes(n), y1 = Y3(yb, z), y2 = Y3(0, LI.zs); ctx.fillStyle = lin(ctx, 0, hy - 1, 0, hy + 90, n ? ["#2A1C6E", "#120A3E"] : ["#B9D0E8", "#8CA3C8"]); ctx.fillRect(0, hy - 1, W, H); poser(t, -58, yb, z); if (y2 > y1) { ctx.fillStyle = lin(ctx, 0, y1, 0, y2, n ? ["#120A3E", "#1C1254"] : ["#8CA3C8", "#6E86B6"]); ctx.fillRect(0, y1 - 1, W, y2 - y1 + 2); } if (n) mats(); else { for (const [x, l, h, c] of [[-16, 9, 5, "#C9D6EA"], [-5, 7, 3.4, "#DCE4F2"], [6, 12, 6, "#B9C9E2"], [20, 9, 4, "#D3DEEE"]]) { caisse(x, x + l, -12, -12 + h + 5, 20, 27, amb(c), teinte(c, 0.4)); } } }
      } else {
        // La halle : plafond, poutres, lampes, puis le mur.
        const m = tex("mur" + NOM, 44, LI.yc + 1, 28, MURS[NOM]), yp = Y3(LI.yc, LI.zb), so = NOM === "ecole"; if (yp > 0) { ctx.fillStyle = lin(ctx, 0, 0, 0, yp, so ? ["#8E7CC8", "#D9CEF2"] : NOM === "bain" ? ["#1C0B08", "#4C2416"] : ["#070B28", "#1A2560"]); ctx.fillRect(0, 0, W, yp + 1); }
        poser(m, -20, 0, LI.zb); if (yp > 0) { const F1 = so ? "#6B57AE" : NOM === "bain" ? "#2B120C" : "#0C1238"; for (let x = -18; x <= 22; x += 5) quad([[x, LI.yc, LI.zb], [x + 0.3, LI.yc, LI.zb], [x + 0.3, LI.yc, 0], [x, LI.yc, 0]], F1); for (let z = LI.zb - 1; z > -4; z -= 4) { const y = Y3(LI.yc, z), k = KZ(z); if (y < -30) continue; ctx.fillStyle = F1; ctx.fillRect(0, y - 0.2 * k, W, 0.5 * k); for (let x = -16; x <= 22; x += 6) { const [a, b] = PT(x, LI.yc - 0.5, z); if (a < -60 || a > W + 60) continue; if (z > 2) lueur(ctx, a, b, 1.9 * k, LI.feu, 0.85); boite(ctx, a - 1.1 * k, b - 0.12 * k, 2.2 * k, 0.24 * k, 0.1 * k, "#FFFDF4"); } } }
      }
    }
    function mats() { for (const x of [-9, 3, 15]) { const z = 23, [a, b] = PT(x, 16, z), k = KZ(z), y0 = Y3(0, z); ctx.fillStyle = "#0A0530"; ctx.fillRect(a - 0.16 * k, b, 0.32 * k, y0 - b); boite(ctx, a - 1.9 * k, b - 1.3 * k, 3.8 * k, 2 * k, 0.2 * k, "#0A0530"); for (let i = 0; i < 8; i++) rond(ctx, a + ((i % 4) - 1.5) * 0.85 * k, b - (i < 4 ? 0.75 : -0.05) * k, 0.32 * k, "#FFFBE8"); lueur(ctx, a, b - 0.3 * k, 6.5 * k, "#FFF2C6", 0.85); const c = PT(mel(x, 2, 0.8), 0, 3), g = lin(ctx, a, b, c[0], c[1], ["rgba(255,244,206,.26)", "rgba(255,244,206,0)"]); poly(ctx, [[a - k, b], [a + k, b], [c[0] + 120, c[1]], [c[0] - 120, c[1]]], g); } }
    function grotteFond() {
      const f = tex("grotteFond", 44, 26, 20, g => { const k = g.createRadialGradient(28, 17, 0.5, 28, 17, 10); k.addColorStop(0, "#F2FFFF"); k.addColorStop(0.35, "#9DECFF"); k.addColorStop(1, "#1E78C8"); g.fillStyle = lin(g, 0, 6, 0, 22, ["#1C6FC0", "#6CC6F0", "#D6F6FF"]); g.fillRect(16, 4, 26, 18); g.fillStyle = k; g.globalAlpha = 0.35; g.fillRect(16, 4, 26, 18); g.globalAlpha = 1; poly(g, [[20, 22], [23, 20.4], [25, 21], [27, 22]], "#4C93C4"); poly(g, [[30, 22], [32, 21.1], [35, 22]], "#3E82B6"); g.fillStyle = lin(g, 0, 21.9, 0, 25, ["#BDF2FF", "#2EA4E0"]); g.fillRect(16, 21.9, 26, 4); for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(24 + (i * 7.3) % 8, 22.1 + (i % 9) * 0.3, 0.5 + (i % 3) * 0.4, 0.07); } poly(g, [[25.4, 22.1], [25.4, 20.3], [26.7, 22]], "#FFFFFF"); poly(g, [[25.2, 22.1], [25.2, 20.8], [24.5, 22]], "#F4E6D4"); g.fillStyle = "#7A3B2A"; g.fillRect(24.5, 22.1, 2.2, 0.28); }), r = roche("grotteMur", 44, 26, 20, "#061034", "#2C5C9E", 11, (x, y, b) => { const dx = (x - 28) / 5.6, dy = (y - 19) / 8, a = Math.atan2(dy, dx); return (Math.sqrt(dx * dx + dy * dy) - 0.82 - 0.34 * b(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 + 5, 4)) * 4; });
      ctx.fillStyle = "#040A26"; ctx.fillRect(0, 0, W, H); poser(f, -20, -1, LI.zb); poser(r, -20, -1, LI.zb); const [a, b] = PT(8, 6, LI.zb); lueur(ctx, a, b, 190, "#6FD8FF", 0.34); const y = Y3(25, LI.zb); if (y > 0) { ctx.fillStyle = "#050B2A"; ctx.fillRect(0, 0, W, y + 1); }
    }
    function eauAir() {
      if (cam.y <= 0.015) return; const o = !eco && (s.phase === "vol" || s.phase === "appel") ? eauV : eco && s.phase === "vol" ? eauB : eauA, bas = (s.phase === "jury" && s.tp > 0.32 || s.phase === "fin") && !VITE && !rejeu ? 356 : rejeu ? EY + EH + 4 : H, y0 = Math.max(HB, LI.mer ? cam.hy + 0.5 : Y3(0, LI.zs)); if (y0 >= H) return; if (NOM === "grotte") { const yb = Y3(0, LI.zb); const n = nappe(o, NOM, cam, calme ? 0 : tv, Math.max(HB, yb), bas, ondes); ctx.drawImage(o.c, 0, 0, o.w, n, 0, Math.max(HB, yb), W, n * o.pas); return; }
      const n = nappe(o, NOM, cam, calme ? tv * 0.15 : tv, y0, bas, ondes); ctx.drawImage(o.c, 0, 0, o.w, n, 0, y0, W, n * o.pas);
      if (LI.mer) { ctx.fillStyle = lin(ctx, 0, y0 - 5, 0, y0 + 16, [LI.soir ? "rgba(255,196,140,0)" : "rgba(214,238,250,0)", LI.soir ? "rgba(255,196,140,.6)" : "rgba(214,238,250,.7)", LI.soir ? "rgba(255,196,140,0)" : "rgba(214,238,250,0)"]); ctx.fillRect(0, y0 - 5, W, 21); }
    }
    const foule = (x, y, z, n, k0) => { const k = KZ(z), t = rang3(k0, (tv - gloire < 2.6 || combo > 2) && !calme), [a, b] = PT(x, y + 1.2, z); ctx.drawImage(t.c, 0, 0, n * 0.7 * 38, t.c.height, a, b, n * 0.7 * k, t.h * k); };
    // Bouées de la zone de plongeon, barque des secours, bateau du public.
    function surMer() {
      const L = [], zc = 1, xc = 2.3; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; L.push([zc + Math.sin(a) * 5, () => { const x = xc + Math.cos(a) * 5, z = zc + Math.sin(a) * 5; if (z + cam.D < 4) return; const q = PT(x, 0.08 + 0.06 * Math.sin(tv * 1.7 + i), z), r = 0.2 * KZ(z); ell(ctx, q[0], q[1] + r * 0.7, r * 1.2, r * 0.35, "rgba(10,30,60,.25)"); rond(ctx, q[0], q[1], r, amb(i % 2 ? "#EC7739" : "#FFFBF2")); rond(ctx, q[0] - r * 0.3, q[1] - r * 0.35, r * 0.3, "rgba(255,255,255,.7)"); }]); }
      if (NOM !== "grotte") {
        L.push([13, () => { const b = 0.08 * Math.sin(tv * 1.1), x = -1.5; foule(x + 0.7, 0.75 + b, 13, 11, 0); foule(x + 0.4, 0.35 + b, 12.8, 12, 1); quad([[x - 0.6, 1.05 + b, 12.6], [x + 10, 1.05 + b, 12.6], [x + 9, -0.1, 12.6], [x + 0.6, -0.1, 12.6]], amb("#7A2E22")); quad([[x - 0.6, 1.05 + b, 12.6], [x + 10, 1.05 + b, 12.6], [x + 9.9, 0.85 + b, 12.6], [x - 0.5, 0.85 + b, 12.6]], amb(Y)); motsD(ctx, PANNEAU, X3(x + 4.7, 12.6), Y3(0.45 + b, 12.6), 0.5 * KZ(12.6), "#FFFBF2"); }]);
        L.push([5.5, () => { const b = 0.07 * Math.sin(tv * 1.4 + 1), x = 6.6; quad([[x, 0.5 + b, 5.5], [x + 2.6, 0.5 + b, 5.5], [x + 2.2, -0.05, 5.5], [x + 0.3, -0.05, 5.5]], amb("#EC7739")); motsD(ctx, "SECOURS", X3(x + 1.3, 5.5), Y3(0.24 + b, 5.5), 0.34 * KZ(5.5), C); foule(x + 0.55, 0.28 + b, 5.6, 2, 2); }]);
      } else L.push([11, () => { caisse(-1.4, 6.8, -0.3, 0.7, 11, 13, "#16356E", "#2A5A9E"); foule(-0.9, 0.5, 11.2, 10, 1); for (const x of [-1.1, 2.7, 6.5]) { const [a, b] = PT(x, 1.5, 10.9), k = KZ(10.9); ctx.fillStyle = "#0A1540"; ctx.fillRect(a - 0.04 * k, b, 0.08 * k, 0.9 * k); lueur(ctx, a, b, 1.5 * k, "#FFC46E", 0.9 + 0.08 * Math.sin(tv * 7 + x)); boite(ctx, a - 0.13 * k, b - 0.2 * k, 0.26 * k, 0.36 * k, 0.06 * k, "#FFE9B0"); } motsD(ctx, PANNEAU, X3(2.7, 11), Y3(0.2, 11), 0.48 * KZ(11), Y); }]);
      L.sort((a, b) => b[0] - a[0]); for (const q of L) q[1]();
    }
    function surPlage() {
      // La table du jury, sous son dais, et le panneau de profondeur.
      const z = LI.zp + 1.9, k = KZ(z), x = 3.6; foule(x + 0.35, 0.42, z + 0.35, 7, 2); caisse(x, x + 5.4, 0, 0.95, z, z + 0.7, amb("#5B3FB0"), amb("#B9A6F0")); motsD(ctx, "JURY DE LIBÉRATION", X3(x + 2.7, z), Y3(0.5, z), 0.42 * k, Y); const [a, b] = PT(-0.7, 2.1, LI.zp + 0.7), k2 = KZ(LI.zp + 0.7); ctx.fillStyle = "#3A2A7A"; ctx.fillRect(a + 0.75 * k2, b, 0.1 * k2, 2.1 * k2); boite(ctx, a - 0.35 * k2, b - 0.4 * k2, 2.3 * k2, 1.1 * k2, 0.12 * k2, "#ECD567"); motsD(ctx, "PROFOND", a + 0.8 * k2, b - 0.06 * k2, 0.36 * k2, N); motsD(ctx, T.prof + " m", a + 0.8 * k2, b + 0.36 * k2, 0.42 * k2, "#C93A22");
      if (NOM === "toit") for (const [px, c] of [[-4.5, "#EC7739"], [11.5, "#3E9B76"]]) { const zz = 8.6, kk = KZ(zz), [u, v] = PT(px, 2.6, zz); ctx.fillStyle = "#FFFFFF"; ctx.fillRect(u - 0.05 * kk, v, 0.1 * kk, 2.6 * kk); for (let i = 0; i < 6; i++) { poly(ctx, [[u, v - 0.7 * kk], [u + (i / 3 - 1) * 1.6 * kk, v + 0.1 * kk], [u + ((i + 1) / 3 - 1) * 1.6 * kk, v + 0.1 * kk]], i % 2 ? "#FFFBF2" : c); } }
    }
    const metal = (x0, x1, y0, y1, z, c) => { const [a, b] = PT(x0, y1, z), k = KZ(z), l = (x1 - x0) * k; ctx.fillStyle = lin(ctx, a, 0, a + l, 0, [teinte(c, -0.35), [0.3, teinte(c, 0.45)], teinte(c, -0.3)]); ctx.fillRect(a, b, l, (y1 - y0) * k); };
    const rampe3 = (x0, x1, y, z, c) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, 0.055 * KZ(z)); ctx.lineCap = "round"; ctx.beginPath(); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 3) { ctx.moveTo(...PT(x, y, z)); ctx.lineTo(...PT(x, y + 0.95, z)); } ctx.moveTo(...PT(x0, y + 0.95, z)); ctx.lineTo(...PT(x1, y + 0.95, z)); ctx.moveTo(...PT(x0, y + 0.5, z)); ctx.lineTo(...PT(x1, y + 0.5, z)); ctx.stroke(); };
    function tremplin(z, dx) {
      if (dx) { cam.x -= dx; tremplin(z); cam.x += dx; return; }
      const y = s.h, c1 = amb("#C9D2EA"); for (const x of [-4, -2.2]) metal(x - 0.12, x + 0.12, -0.02, y - 0.06, z + 0.2, c1); if (y > 1.5) { metal(-5.05, -4.9, 0, y + 0.9, z + 0.3, c1); ctx.strokeStyle = c1; ctx.lineWidth = Math.max(1, 0.06 * KZ(z)); ctx.beginPath(); for (let i = 0.3; i < y; i += 0.35) { ctx.moveTo(...PT(-4.95, i, z + 0.3)); ctx.lineTo(...PT(-4.1, i, z + 0.3)); } ctx.stroke(); }
      rampe3(-4.9, -2.4, y, z + 0.32, amb("#EDEFFA")); caisse(-2.45, -1.95, y - 0.26, y - 0.07, z - 0.28, z + 0.28, amb("#5B3FB0"), amb("#8E74DE"));
      const N1 = 12, av = [], ar = []; for (let i = 0; i <= N1; i++) { const x = -4.9 + 4.9 * i / N1; av.push(PT(x, planche(x), z - 0.25)); ar.push(PT(x, planche(x), z + 0.25)); } const dessus = cam.y > y, ep = 0.07 * KZ(z - 0.25); poly(ctx, av.concat(ar.slice().reverse()), dessus ? lin(ctx, av[0][0], 0, av[N1][0], 0, [amb("#8FC7E8"), amb("#DDF1FB"), amb("#A9D6EE")]) : amb("#5E93B4")); poly(ctx, av.concat(av.slice().reverse().map(p => [p[0], p[1] + ep])), amb("#3F7FA8")); ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); av.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1] + ep)); ctx.stroke(); if (dessus) poly(ctx, [av[N1 - 1], av[N1], ar[N1], ar[N1 - 1]], "rgba(236,119,57,.75)"); rampe3(-4.9, -2.4, y, z - 0.32, amb("#EDEFFA"));
      const q = PT(-3.4, y - 0.36, z - 0.2), k = KZ(z - 0.2); boite(ctx, q[0] - 0.45 * k, q[1] - 0.02 * k, 0.9 * k, 0.42 * k, 0.08 * k, "#26076D"); motsD(ctx, s.h + " m", q[0], q[1] + 0.2 * k, 0.32 * k, Y);
    }
    function dalle(z) {
      const B1 = amb(LI.nuit ? "#5D54A8" : "#B8C2DE"), y = s.h; for (const [h2, xf, zz] of [[7.5, -2.4, 3.4], [5, -2, 3.4], [3, -1.7, 3.4]]) if (h2 < y - 1) { caisse(-6.5, xf, h2 - 0.22, h2, zz - 0.8, zz + 0.8, teinte(B1, -0.18), teinte(B1, 0.2)); rampe3(-6.2, xf - 0.6, h2, zz - 0.75, amb("#DDE3F6")); }
      { const [a, b] = PT(-5.6, y - 0.2, z + 0.9), k = KZ(z + 0.9), l = 1.9 * k, yb = Y3(-0.02, z + 0.9); ctx.fillStyle = lin(ctx, a, 0, a + l, 0, [teinte(B1, 0.25), B1, teinte(B1, -0.35)]); ctx.fillRect(a, b, l, yb - b); ctx.fillStyle = "rgba(38,7,109,.16)"; for (let i = 1; i < y; i++) ctx.fillRect(a, Y3(i, z + 0.9), l, 1); for (let i = 1; i < y; i += 3) { ctx.fillStyle = "rgba(38,7,109,.8)"; const yy = Y3(i + 1.4, z + 0.9); boite(ctx, a + l * 0.2, yy, l * 0.6, 0.62 * k, 0.1 * k, "rgba(38,7,109,.85)"); motsD(ctx, i + " m", a + l / 2, yy + 0.32 * k, 0.42 * k, Y); } }
      caisse(-6.2, 0.02, y - 0.3, y, z - 1, z + 1, B1, amb(LI.nuit ? "#8E86D6" : "#DDE4F4")); const [a, b] = PT(-0.02, y, z - 1), k = KZ(z - 1); ctx.fillStyle = amb("#EC7739"); ctx.fillRect(X3(-1.5, z - 1), b, 1.5 * k, 0.09 * k); motsD(ctx, s.h + " MÈTRES", X3(-2.9, z - 1), b + 0.16 * k, 0.24 * k, N); rampe3(-6, -1.7, y, z + 0.95, amb("#EDEFFA"));
    }
    function rocher() {
      const g0 = NOM === "grotte", so = NOM === "couchant", hh = s.h + 7, near = roche("rocher" + NOM + s.h, 9, hh, 34, g0 ? "#07133C" : so ? "#4A2A4E" : "#6E5644", g0 ? "#3C78BE" : so ? "#E08A62" : "#E6CFA8", 7, (x, y, b) => { const n = b(x * 0.15 + 3, y * 0.7, 4) - 0.5; return y < 5 ? 4.6 + n * 2.2 + (y > 4.4 ? (y - 4.4) * 1.4 : 0) - x : 8.75 - Math.min(1.5, (y - 5) * 0.28) + n * 1.5 * Math.min(1, (y - 5) * 1.2) - x; }, g0 ? null : [92, 128, 70, so ? 0.25 : 0.6]);
      if (!g0) { const loin = roche("falaiseLoin" + NOM, 26, 24, 16, so ? "#5C3A62" : "#8E8474", so ? "#D88A74" : "#E3D8BE", 23, (x, y, b) => (20 - Math.max(0, 6 - y) * 1.6 + 9 * (b(1, y * 0.22, 4) - 0.5) - x) * 0.8 + Math.min(0, y - 1.5 - 4 * b(x * 0.25, 4, 3)) * 3, [104, 146, 92, so ? 0.2 : 0.7]); poser(loin, -30, -1.2, 17); const y = Y3(0, 17), k = KZ(17); ctx.fillStyle = "rgba(255,255,255," + (so ? 0.35 : 0.65) + ")"; for (let i = 0; i < 9; i++) ell(ctx, X3(-20 + i * 1.7, 17), y + 2, k * (0.8 + 0.3 * Math.sin(tv + i)), k * 0.16, null), ctx.fill(); }
      poser(near, -8.9, -2, 0.7); const y0 = Y3(0, 0.7), k0 = KZ(0.7); if (cam.y > 0) { ctx.fillStyle = g0 ? "rgba(150,240,255,.5)" : so ? "rgba(255,214,190,.6)" : "rgba(255,255,255,.75)"; for (let i = 0; i < 10; i++) ell(ctx, X3(-6 + i * 0.52, 0.7), y0 + 3, k0 * (0.36 + 0.1 * Math.sin(tv * 1.7 + i * 2)), k0 * 0.1, null), ctx.fill(); }
      // Le plongeoir de bois, scellé dans la roche, et son panneau.
      const y = s.h; caisse(-3.6, 0.02, y - 0.14, y, -0.45, 0.65, amb("#8C5E36"), amb("#C99A62")); if (cam.y > y) { ctx.strokeStyle = "rgba(60,30,20,.5)"; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -3.4; x < 0; x += 0.34) { ctx.moveTo(...PT(x, y, -0.45)); ctx.lineTo(...PT(x, y, 0.65)); } ctx.stroke(); } const [a, b] = PT(-2.35, y + 1.95, 0.6), k = KZ(0.6); ctx.fillStyle = amb("#6B4426"); ctx.fillRect(a + 0.62 * k, b, 0.09 * k, 1.95 * k); boite(ctx, a, b - 0.12 * k, 1.34 * k, 0.86 * k, 0.08 * k, amb("#ECD567")); motsD(ctx, s.h + " m", a + 0.67 * k, b + 0.12 * k, 0.32 * k, N); motsD(ctx, "FOND À " + T.prof + " m", a + 0.67 * k, b + 0.48 * k, 0.19 * k, "#C93A22");
      if (g0) { const [u, v] = PT(-2.9, y + 1.4, 0.5); lueur(ctx, u, v, 1.7 * k, "#FFC46E", 0.85); boite(ctx, u - 0.1 * k, v - 0.15 * k, 0.2 * k, 0.3 * k, 3, "#FFE9B0"); }
    }
    function voute() { for (const [z, dy, g0] of [[7, 2.6, 51], [2.4, 2.6, 67]]) { const t = roche("voute" + g0, 34, 8, 20, "#050B2A", "#2B5796", g0, (x, y, b) => (2.6 + 4.6 * Math.pow(b(x * 0.55, 3, 3), 1.6) + 2.4 * Math.max(0, b(x * 2.6, 8, 2) - 0.55) * 4 - y) * 0.7), y = Y3(s.h + dy + 6, z); if (y > 0) { ctx.fillStyle = "#050B2A"; ctx.fillRect(0, 0, W, y + 2); } poser(t, -15, s.h + dy - 2, z); } }
    // La grotte : le puits de lumière, doré quand on entre dedans.
    function rondLumiere() {
      const or = s.phase === "vol" || s.phase === "eau" ? s.vol.or : s.phase === "appel" ? prochain(s) === s.or : true, on = or ? 1 : 0.25, [X, y] = PT(2, 0, 0), k = KZ(0), rx = 1.5 * k, ry = rx * borne(cam.y / cam.D, 0.04, 0.7); ctx.save(); ctx.globalCompositeOperation = "lighter"; const g = lin(ctx, 0, y - 13 * k, 0, y, [voile(or ? "#FFDC8A" : "#6FC8FF", 0), voile(or ? "#FFDC8A" : "#6FC8FF", 0.15 * on)]); for (const q of [1, 0.72, 0.45]) { ctx.beginPath(); ctx.moveTo(X - rx * 0.42 * q, y - 13 * k); ctx.lineTo(X + rx * 0.42 * q, y - 13 * k); ctx.lineTo(X + rx * q, y); ctx.ellipse(X, y, rx * q, ry * q, 0, 0, PI); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); } ctx.globalCompositeOperation = "source-over"; ell(ctx, X, y, rx, ry, voile(or ? "#FFC94E" : "#6FC8FF", 0.34 * on)); ctx.strokeStyle = voile(or ? "#FFF0C0" : "#A8E4FF", 0.8 * on); ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    /* --- L'éprouvette géante : la paillasse, le verre, la colonne d'eau --- */
    const TB = { x: 2, r: 2.15, bas: -7.4, haut: 0.7 };
    function labo() {
      const t = tex("labo", 46, 30, 22, (g, w, h) => {
        g.fillStyle = lin(g, 0, 0, 0, h, ["#EDE6FB", "#CFC2EE", "#A898D6"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(90,70,160,.2)"; g.lineWidth = 0.05; g.beginPath(); for (let x = 0; x < w; x += 2) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y < h; y += 2) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
        // Une fenêtre, des étagères de flacons géants, une affiche de l'unité.
        boite(g, 27, 2, 13, 11, 0.4, "#FFFFFF"); g.fillStyle = lin(g, 0, 2.6, 0, 12.4, ["#7FB8EC", "#FDE9C8"]); g.fillRect(27.6, 2.6, 5.6, 9.8); g.fillRect(33.8, 2.6, 5.6, 9.8); lueur(g, 36, 6, 7, "#FFF3C0", 0.8); const a = melange(5); for (const y of [9, 18]) { g.fillStyle = "rgba(60,40,120,.25)"; g.fillRect(1, y + 0.5, 23, 0.5); boite(g, 0.5, y, 24, 0.6, 0.1, lin(g, 0, y, 0, y + 0.6, ["#FFFFFF", "#9C8CCB"])); for (let x = 1.4; x < 23; x += 3.1) { const c = ["#EC7739", "#B9A6F0", "#8FC7E8", "#ECD567", "#3E9B76", "#E5B4D9"][Math.floor(a() * 6)], hh = 3.4 + a() * 2; boite(g, x, y - hh, 2.3, hh, 0.5, lin(g, x, 0, x + 2.3, 0, [voile("#FFFFFF", 0.95), voile(c, 0.35), voile("#FFFFFF", 0.7)])); boite(g, x + 0.12, y - hh * 0.55, 2.06, hh * 0.52, 0.4, lin(g, x, 0, x + 2.3, 0, [teinte(c, 0.3), c, teinte(c, -0.25)])); boite(g, x + 0.45, y - hh - 0.9, 1.4, 1, 0.2, teinte(c, -0.35)); boite(g, x + 0.3, y - hh * 0.42, 1.7, 0.9, 0.1, "#FFFBF2"); } }
      }); poser(t, -20, -8.2, 15); const y = Y3(TB.bas - 0.1, 14.8); ctx.fillStyle = lin(ctx, 0, y, 0, y + 160, ["#D9DFEE", "#8E99BC", "#5E6A96"]); ctx.fillRect(0, y, W, H - y + 1); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(0, y, W, 2);
      // Sur la paillasse, un bécher et une plaque de comprimés, à l'échelle du plongeur.
      for (const [x, z, c, hh] of [[-3.4, 6, "#EC7739", 4.6], [7.4, 5, "#3E9B76", 3.8]]) { const [a, b] = PT(x, TB.bas + hh, z), k = KZ(z); ell(ctx, a + 1.6 * k, Y3(TB.bas, z), 1.9 * k, 0.4 * k, "rgba(30,20,80,.3)"); boite(ctx, a, b, 3.2 * k, hh * k, 0.3 * k, lin(ctx, a, 0, a + 3.2 * k, 0, ["rgba(255,255,255,.75)", "rgba(230,240,255,.3)", "rgba(255,255,255,.6)"])); boite(ctx, a + 0.12 * k, b + hh * 0.35 * k, 2.96 * k, hh * 0.63 * k, 0.25 * k, lin(ctx, a, 0, a + 3.2 * k, 0, [voile(c, 0.9), voile(teinte(c, 0.4), 0.8), voile(teinte(c, -0.2), 0.95)])); }
      // Le portoir qui porte le plongeoir.
      metal(-4.3, -3.9, TB.bas, s.h - 0.06, 0.4, "#8E99C4"); metal(-2.35, -2.05, TB.bas, s.h - 0.06, 0.4, "#8E99C4"); caisse(-4.8, -1.2, TB.bas, TB.bas + 0.5, -0.6, 1.2, "#5B3FB0", "#8E74DE"); for (const yy of [-4.4, -1.4]) { const [a, b] = PT(-4.3, yy, 0.35); ctx.fillStyle = "#7683B4"; ctx.fillRect(a, b, 2.2 * KZ(0.35), 0.16 * KZ(0.35)); }
    }
    const elipse = (y, r, c, bord, ep, a0, a1) => { const k = KZ(0), [X, Yy] = PT(TB.x, y, 0); ctx.beginPath(); ctx.ellipse(X, Yy, r * k, Math.max(0.5, Math.abs(r * k * (cam.y - y) / cam.D)), 0, a0 || 0, a1 === undefined ? 6.2832 : a1); if (c) { ctx.fillStyle = c; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = ep; ctx.stroke(); } };
    function verreArriere() {
      const k = KZ(0), xa = X3(TB.x - TB.r, 0), xb = X3(TB.x + TB.r, 0), yh = Y3(TB.haut, 0), y0 = Y3(0, 0), yb = Y3(TB.bas + 0.3, 0); ell(ctx, X3(TB.x, 0), Y3(TB.bas, 0), 3.5 * k, 0.8 * k, "rgba(30,20,80,.35)"); caisse(TB.x - 3, TB.x + 3, TB.bas, TB.bas + 0.34, -1.6, 1.6, "#B9A6F0", "#DDD2FA");
      ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(xa, yh, xb - xa, y0 - yh); elipse(TB.haut, TB.r, null, "rgba(255,255,255,.75)", 2.5, PI, 2 * PI);
      ctx.fillStyle = lin(ctx, 0, y0, 0, yb, ["#58C8EE", "#1D92D2", "#0A4F9E"]); ctx.fillRect(xa, y0, xb - xa, yb - y0); elipse(TB.bas + 0.3, TB.r, "#0A4F9E"); ctx.save(); ctx.beginPath(); ctx.rect(xa, y0, xb - xa, yb - y0); ctx.clip(); ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 5; i++) { const x = xa + (0.1 + i * 0.2 + (calme ? 0 : 0.03 * Math.sin(tv * 0.8 + i * 2))) * (xb - xa); poly(ctx, [[x, y0], [x + 16, y0], [x + 2 + 34 * (i % 2), yb], [x - 34, yb]], lin(ctx, 0, y0, 0, yb, ["rgba(190,240,255,.3)", "rgba(120,210,255,0)"])); } ctx.restore();
      // La cible, au fond, comme dans tous les bassins.
      elipse(TB.bas + 0.32, 1.1, null, "rgba(255,255,255,.35)", 2);
      if (cam.y >= 0) { elipse(0, TB.r, lin(ctx, 0, y0 - 40, 0, y0 + 40, ["#BDEEFF", "#4DBCE8"])); const o = ondes[0]; if (o) for (let i = 0; i < 3; i++) { const r = (o[1] * 1.7 - i * 0.4); if (r > 0 && r < TB.r) elipse(0, r, null, "rgba(255,255,255," + 0.7 * Math.exp(-o[1]) + ")", 1.6); } }
    }
    function verreAvant() {
      const k = KZ(0), xa = X3(TB.x - TB.r, 0), xb = X3(TB.x + TB.r, 0), yh = Y3(TB.haut, 0), y0 = Y3(0, 0), yb = Y3(TB.bas + 0.3, 0), l = xb - xa; ctx.fillStyle = lin(ctx, xa, 0, xb, 0, ["rgba(255,255,255,.7)", [0.05, "rgba(255,255,255,.1)"], [0.13, "rgba(255,255,255,.42)"], [0.2, "rgba(255,255,255,.04)"], [0.86, "rgba(20,40,110,.05)"], [0.95, "rgba(20,40,110,.3)"], "rgba(255,255,255,.55)"]); ctx.fillRect(xa, yh, l, yb - yh);
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 24; i++) { const y = Y3(-0.3 * i, 0), g = i % 5 === 0 ? 0.32 : 0.16; ctx.moveTo(xb - 6, y); ctx.lineTo(xb - 6 - l * g * 0.6, y + 2 * g); } ctx.stroke(); for (let i = 0; i < 5; i++) motsD(ctx, 100 - i * 20 + " mL", xb - 6 - l * 0.34, Y3(-1.5 * i, 0) + 0.05 * k, 0.26 * k, "rgba(255,255,255,.95)"); motsD(ctx, PANNEAU, X3(TB.x - 0.35, 0), Y3(-6.5, 0), 0.24 * k, Y);
      elipse(0, TB.r, null, "rgba(255,255,255,.9)", 2, 0, PI); elipse(TB.haut, TB.r, null, "rgba(255,255,255,.95)", 3.4, 0, PI); elipse(TB.haut, TB.r + 0.05, null, "rgba(38,7,109,.25)", 1, 0, PI);
    }

    /* --- Les repères et le tableau --- */
    function pastille(t, y, px, fond, coul) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 12, ctx.measureText(t).width + 26); boite(ctx, 180 - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95, fond); texte(ctx, t, 180, y + 1, px, coul || C); }
    // En duo : la profondeur et le décalage du partenaire, pour qu'on voie les deux corps.
    const DALLE = T.app === "dalle", ZD = DALLE ? 0.75 : 2, DX = DALLE ? -1.15 : 1.15;
    const annoncer = (t, c) => { msg = { t, c, d: tv }; };
    /* --- La partition : la suite de gestes, juste au-dessus du pavé, avec les mêmes signes --- */
    // Le geste en cours est grand, toujours au même endroit, et son anneau se referme : à l'instant où il touche le signe, on appuie. Les suivants attendent à droite ;
    // à gauche, les faits gardent leur verdict. Aux derniers niveaux, les gestes suivants se font plus rares et le pavé conseille plus tard ; jamais aux quatre premiers.
    const PX = 146, PY = 415, PR = 19, VUS = T.n < 6 ? 9 : T.n < 9 ? 3 : 2, AVANCE = T.n < 4 ? 0.6 : T.n < 8 ? 0.45 : 0.28; let pp = 0, mot = null;
    function cocher(x, y, r, q) { ctx.strokeStyle = N; ctx.lineWidth = r * 0.3; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (q > 0.5) { ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x - r * 0.1, y + r * 0.36); ctx.lineTo(x + r * 0.5, y - r * 0.36); } else if (q > 0.12) { ctx.moveTo(x - r * 0.42, y); ctx.lineTo(x + r * 0.42, y); } else { ctx.moveTo(x - r * 0.36, y - r * 0.36); ctx.lineTo(x + r * 0.36, y + r * 0.36); ctx.moveTo(x + r * 0.36, y - r * 0.36); ctx.lineTo(x - r * 0.36, y + r * 0.36); } ctx.stroke(); }
    const rangDe = () => s.phase === "appel" ? (s.k0 > 1 && s.dos < 0 ? 0 : s.k0 - 1) : s.k0 + s.vol.ip, qualite = i => i < s.k0 - 1 ? (s.phase === "appel" ? 1 : s.vol.qs || 0) : i === s.k0 - 1 ? s.vol.imp : s.vol.plan[i - s.k0].q || 0;
    function partition(dt) {
      const ph = s.phase; if (clos || !s.suite || ph !== "appel" && ph !== "vol" && ph !== "eau") { pp = 0; return; } const v = ph === "appel" ? null : s.vol, cur = rangDe(), L = avecPos(s.suite), a = attendu(s), sync = s.jeu === "synchro"; if (ph === "appel" && s.tp < 0.05) pp = 0; pp += (cur - pp) * (calme ? 1 : 1 - Math.exp(-15 * dt));
      ctx.save(); boite(ctx, 5, PY - 27, 350, 54, 20, "rgba(30,6,92,.82)"); ctx.strokeStyle = sync ? P : "rgba(185,166,240,.55)"; ctx.lineWidth = 1.5; ctx.stroke(); const fen = fenetre(s) * 1.05;
      for (let i = L.length - 1; i >= 0; i--) {
        const d = i - pp, k = L[i].k, g = v && i >= s.k0 ? v.plan[i - s.k0] : null, fait = i < cur, u = borne(1 - Math.abs(d), 0, 1); if (!fait && i > cur && v && i - cur > VUS && ph === "vol") continue;
        let x = d < 0 ? PX - 50 * Math.min(1, -d) - 21 * Math.max(0, -d - 1) : PX + 54 * Math.min(1, d) + 34 * Math.max(0, d - 1), q = mel(d < 0 ? 10 : 14, PR, u); if (ph === "eau") { const w = doux(s.tp / 0.25); x = mel(x, 180 + (i - (L.length - 1) / 2) * 38, w); q = mel(q, 14, w); } if (x < 14 || x > 346) continue;
        if (fait) { const z = qualite(i); rond(ctx, x, PY, q, VERDICT(z)); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); cocher(x, PY, q, z); continue; }
        const la = i === cur && ph !== "eau"; pion(ctx, k, x, PY, q, { cote: g ? g.cote : undefined, p: L[i].p, bord: la ? "#FFFFFF" : N, trait: la ? 2.6 : 1.4, pale: la ? 0 : 0.8 });
      }
      if (ph !== "eau" && a.t !== "rien") {
        const k = L[cur].k, noir = v && v.coupe && a.dans < 0.36 && a.dans > -0.05, or = k === "a" && s.or >= 0, bon = !a.libre && Math.abs(a.dans) <= fen && (!or || a.or);
        if (!a.libre && a.dans > -0.3 && a.dans < 1.05 && !noir) { const R1 = PR + 2 + 44 * borne(a.dans / 0.85, -0.1, 1.2), c = bon ? "#FFD34D" : or ? (a.or ? "#FFC93A" : "#7FB4E8") : sync ? "#FF9BDB" : k === "x" ? CIEL : "#FFFFFF"; ctx.globalAlpha = borne((1.05 - a.dans) * 4, 0, 1); ctx.strokeStyle = "rgba(20,4,60,.7)"; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(PX, PY, R1, 0, 6.3); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 4.2; ctx.stroke(); ctx.globalAlpha = 1; }
        if (bon && !calme && !noir) lueur(ctx, PX, PY, PR * 1.9, "#FFD88A", 0.4); if (noir) motsD(ctx, "à l'instinct", 296, PY + 1, 11.5, "#BFE6FF");
        // Le mot du geste, deux fois au plus par geste réussi.
        if ((SU[k] || 0) < 2 || or) { const w = or ? (a.or ? "Maintenant : l'anneau doré" : "Attendez l'anneau doré") : k === "a" && sync ? "Saute avec lui, au 2e creux" : GESTES[k]; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(w).width + 22, x = borne(PX - l / 2, 8, W - l - 8); boite(ctx, x, 364 - 13, l, 25, 12.5, "rgba(38,7,109,.92)"); texte(ctx, w, x + l / 2, 364, 14, Y); }
      } ctx.restore();
      if (mot) { const u = (tv - mot.d) / 0.85; if (u > 1) mot = null; else { const y = 340 - (calme ? 8 : 26 * doux(u)), w = mot.t + (mot.g ? "  + " + mot.g : ""), l = w.length > 14 ? 17 : 21; ctx.save(); ctx.globalAlpha = 1 - Math.max(0, u - 0.6) / 0.4; ctx.font = "800 " + l + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const x = borne(252, 0, 350 - ctx.measureText(w).width / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.strokeText(w, x, y); texte(ctx, w, x, y, l, mot.c); ctx.restore(); } }
    }
    // Le verdict d'un geste, en un mot : la qualité, ou de quel côté on s'est trompé ; g : les points qu'il vient de faire gagner, les mêmes que ceux du haut.
    const verdict = (e, dit1) => { mot = { t: dit1 || (e.q >= REG.pile ? "Pile !" : e.q > 0.5 ? "Bien" : e.e < 0 ? "Trop tôt" : "Trop tard"), c: VERDICT(e.q), d: tv }; };
    // Le pavé : le bouton utile s'éclaire quand vient son tour, celui dont la figure n'a plus besoin s'éteint ; un repère clair montre la branche de la croix.
    const BRANCHE = { h: [0, -1], d: [1, 0], b: [0, 1], g: [-1, 0] };
    function lePave(dt) {
      const ph = s.phase; if (clos || rejeu || ph !== "appel" && ph !== "vol" && ph !== "eau" && !(VITE && ph === "jury")) return; const part = ph === "eau" && !VITE ? doux(s.tp / 0.3) : 0; if (part >= 1) return; const a = attendu(s), la = a.cmd && (a.libre || a.dans < AVANCE), sol = ph === "appel" || ph === "jury";
      BTS.forEach((c, i) => { const o = { etat: !utile(s, c) ? "eteint" : la && a.cmd === c ? "conseille" : "pret" }; if (c === "J") { o.mot = sol ? "Saute" : "Ouvre"; o.picto = sol ? PIC.a : PIC.o; } pad.regler(i, o); });
      ctx.save(); ctx.translate(0, 200 * part);   // il descend quand le plongeur est entré dans l'eau : la gerbe et le jury prennent sa place
      ctx.fillStyle = lin(ctx, 0, 440, 0, H, ["rgba(30,6,92,0)", [0.25, "rgba(30,6,92,.5)"], "rgba(30,6,92,.72)"]); ctx.fillRect(0, 440, W, H - 440); pad.dessiner(ctx, dt);
      if (la && BRANCHE[a.cmd]) { const [dx, dy] = BRANCHE[a.cmd], x = 92 + dx * 50, y = 545 + dy * 50; ctx.strokeStyle = N; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y, 25, 0, 6.3); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 3.6; ctx.stroke(); } ctx.restore();
    }
    const PIC = { a: picB("a"), o: picB("o") };

    // Le bandeau : ce que la salle ne dit pas. Le temps ou le plongeon en cours, les points réunis vers l'objectif, la place en finale.
    function tableau() {
      ctx.fillStyle = lin(ctx, 0, 0, 0, HB, ["#26076D", "#32108A"]); ctx.fillRect(0, 0, W, HB); const reste = Math.ceil(s.reste), p = s.riv && s.stats.plongeons ? place(s, s.stats.plongeons) : 0, ok = s.riv ? p && p <= T.k : s.score >= s.cible;
      texte(ctx, T.duree ? reste + " s" : Math.min(s.i + 1, T.nb) + "/" + T.nb, 11, 18, 18, T.duree && reste <= 10 ? "#FF9A7E" : Y, "left"); if (s.riv) texte(ctx, p ? rang(p) : "Prêt", W - 11, 18, 18, ok ? VERT : Y, "right");
      const x0 = 62, l = (s.riv ? 300 : 348) - x0, maxi = s.cible * 1.5, X = v => x0 + l * borne(v / maxi, 0, 1), y = 25; texte(ctx, mille(s.score) + " points sur " + mille(s.cible), x0 + l / 2, 11, 11.5, ok && s.score ? VERT : C); boite(ctx, x0, y - 3.5, l, 7, 3.5, "rgba(255,251,242,.18)"); if (s.score) boite(ctx, x0, y - 3.5, Math.max(7, X(s.score) - x0), 7, 3.5, ok ? VERT : Y);
      if (s.riv) { for (const r of s.riv) { ctx.fillStyle = r.a; ctx.strokeStyle = C; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(cumul(r, s.stats.plongeons)), y, 4, 0, 6.3); ctx.fill(); ctx.stroke(); } } ctx.fillStyle = "#FFFFFF"; ctx.fillRect(X(s.cible) - 1.2, y - 6, 2.4, 12);
    }
    // Le combo, à côté du plongeur : il grossit avec la série, et se brise quand elle s'arrête.
    function etiquette(M, dt) {
      const k = KZ(0), ph = s.phase, bx = borne(X3(M.x, 0) + 34 + k * 0.7, 40, 326), by = borne(Y3(ph === "appel" || ph === "choix" ? s.h + 1.9 : M.y + 1.05, 0), 122, 330), a = calme ? 1 : 1 - Math.exp(-9 * dt); tx += (bx - tx) * a; ty += (by - ty) * a;
      if (combo > 1 && ph !== "choix" && !(ph === "jury" && !VITE) && ph !== "fin") { const c = palier(combo), g = 1 + 0.12 * Math.min(4, combo - 2) + (calme ? 0 : 0.5 * Math.max(0, 1 - (tv - (etiquette.t || -9)) / 0.25)); ctx.save(); ctx.translate(tx, ty); ctx.scale(g, g); ctx.rotate(-0.09); if (!calme) lueur(ctx, 0, 0, 36, c, 0.4); boite(ctx, -21, -14, 42, 28, 14, N); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, "x" + combo, 0, 1, 18, c); ctx.restore(); }
      if (bris) { const u = (tv - bris.d) / 0.9; if (u > 1) bris = null; else { const c = palier(bris.v); ctx.save(); ctx.globalAlpha = 1 - u * u; for (let i = 0; i < 6; i++) { const s0 = i % 2 ? 1 : -1, X = bris.x + ((i % 3) - 1) * 13 + (calme ? 0 : s0 * 26 * u * (0.5 + i * 0.14)), Y1 = bris.y + (i < 3 ? -6 : 7) + (calme ? 12 * u : -34 * u + 120 * u * u); ctx.save(); ctx.translate(X, Y1); ctx.rotate(calme ? 0 : s0 * u * (2 + i * 0.4)); poly(ctx, [[-7, -6], [6, -7], [7, 5], [-5, 7]], N); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } if (u < 0.4) texte(ctx, "x" + bris.v, bris.x, bris.y, 16, c); ctx.restore(); } }
    }
    // La liste des figures, de la plus sûre à la plus osée : dessin, nom, difficulté en pastilles, suite de gestes, coefficient. Peinte une fois par plongeon ; seule la figure choisie bouge.
    let LR = 53, LY = 367; const peinte = toile(1, 1); let cle = "";
    function rangee(g, f, i, k0) {
      const L = 344, h = LR - 5, y = i * LR, c = DFC[f.df - 1]; boite(g, 0, y + 2, L, h, 12, "rgba(20,4,60,.4)"); boite(g, 0, y, L, h, 12, lin(g, 0, y, 0, y + h, ["#FFFDF6", "#EDE4FA"])); g.strokeStyle = i === s.conseil ? "#E08A1E" : c; g.lineWidth = i === s.conseil ? 3 : 1.6; g.stroke();
      const n = f.nom, best = NOTES[n], ys = LR > 50 ? [15, 29, 41.5] : [11.5, 22.5, 32.5]; texte(g, n, 62, y + ys[0], n.length > 15 ? 14 : 15, N, "left"); const q = avecPos(suiteDe(s, f)), dx = Math.min(19.5, 106 / q.length), rs = Math.min(8.6, dx * 0.54), fin = 297 - (q.length - 0.5) * dx - rs - 5; let d = dit(f); g.font = "800 9.6px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; if (62 + g.measureText(d).width > fin) d = d.split(",")[0];   // la vrille et l'enchaînement se lisent déjà dans les signes
      texte(g, d, 62, y + ys[1], 9.6 * Math.min(1, (fin - 62) / g.measureText(d).width), "#5B4A8C", "left"); let x = 62; if (i === s.conseil) { boite(g, x, y + ys[2] - 5.5, 72, 11, 5.5, "#E08A1E"); texte(g, "conseil du jury", x + 36, y + ys[2] + 0.5, 8.6, "#FFFFFF"); x += 78; } if (best) { texte(g, "★ " + virgule(best, 2), x, y + ys[2] + 0.5, 10.5, "#9A6A00", "left"); }
      q.forEach((z, j) => pion(g, z.k, 297 - (q.length - j - 0.5) * dx, y + h - 13, rs, { p: z.p }));
      texte(g, "x " + virgule(s.prix[i], s.prix[i] % 1 ? 1 : 0), 338, y + ys[0] + 1, 16, c, "right"); for (let j = 0; j < 5; j++) { rond(g, 304 + j * 8, y + h - 13, 3.1, j < f.df ? c : "#CFC4E6"); }
      boite(g, 5, y + 4, 50, h - 8, 8, lin(g, 0, y + 4, 0, y + h, ["#BFE3F7", "#6FBBE4"])); if (k0) { g.save(); g.clip(); figurine(g, f, 30, y + h / 2, 0.42); g.restore(); }
    }
    const VF = new Map(), volDe = f => { const k = f.nom + s.jeu + s.h; let v = VF.get(k); if (!v) { v = programme(suiteDe(s, f).replace(/^s?a/, ""), f, dureeVol(s.h, s.app, 1), 0); VF.set(k, v); } return v; };
    // La figure elle-même, jouée sans faute : u, de 0 à 1, du départ à l'entrée.
    function figurine(g, f, x, y, u) { const v = volDe(f), q = ideal(v, u * v.Tf); plongeur(g, { pose: poseVol(q, f, tv), th: f.r * q.th, tau: q.tau * (f.r > 0 ? 1 : -1), d: f.d, psi: 0.4 * f.d, x, y, k: LR > 50 ? 20 : 17.5, t: TENUES.moi, leger: 1 }); }
    function liste() {
      const n = s.cartes.length, u = calme ? 1 : doux(s.tp / 0.3); LR = n > 5 ? 46 : 53; LY = 634 - n * LR; const c = s.i + "/" + n + s.conseil + s.jeu + s.h, dpr = Math.min(3, cv.width / W); if (c !== cle || peinte.width !== Math.ceil(350 * dpr)) { cle = c; peinte.width = Math.ceil(350 * dpr); peinte.height = Math.ceil(n * LR * dpr); const g = peinte.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 3 * dpr, 2 * dpr); s.cartes.forEach((f, i) => rangee(g, f, i, 1)); }
      ctx.save(); ctx.translate(0, (1 - u) * 280); const regle = s.jeu && { vrille: "Avec vrille", vent: "Rafale annoncée", chaine: "Deux positions", lumiere: "Attendez l'anneau doré", synchro: "À deux" }[s.jeu]; pastille(s.riv && s.i === T.nb - 1 ? manque() : regle ? regle + " · " + s.h + " m · choisissez" : s.h + " m · choisissez votre figure", LY - 22, 13, "rgba(38,7,109,.88)", Y);
      const v = 1 - s.tp / (VITE ? REG.choixVite : REG.choix); boite(ctx, 12, LY - 8, 336, 4, 2, "rgba(38,7,109,.45)"); boite(ctx, 12, LY - 8, 336 * borne(v, 0, 1), 4, 2, v < 0.3 ? O : Y); ctx.drawImage(peinte, 5, LY - 2, peinte.width / dpr, peinte.height / dpr);
      const i = s.sel, f = s.cartes[i], y = LY + i * LR, h = LR - 5; boite(ctx, 8, y, 344, h, 12); ctx.strokeStyle = Y; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.stroke(); ctx.save(); boite(ctx, 13, y + 4, 50, h - 8, 8, lin(ctx, 0, y + 4, 0, y + h, ["#BFE3F7", "#6FBBE4"])); ctx.clip(); figurine(ctx, f, 38, y + h / 2, calme ? 0.5 : borne(((tv * 0.42) % 1.15), 0, 1)); ctx.restore(); ctx.restore();
    }
    const ligneDe = y => y < LY - 4 || y > LY + s.cartes.length * LR ? -1 : borne(Math.floor((y - LY) / LR), 0, s.cartes.length - 1);
    function manque() { const v = Math.max(0, s.cible - s.score); return v ? "Dernier plongeon : il manque " + mille(v) + " points" : "Dernier plongeon : la place est à vous"; }

    // Le geste à reprendre : le moins bon de la suite, et dans quel sens.
    const DITG = { s: "le départ dos à l'eau", a: "l'impulsion", g: "le groupé", r: "la marque du tour", c: "le carpé", t: "le tendu", v: "la vrille", x: "la rafale", o: "l'ouverture", e: "l'entrée" };
    // En fin de niveau, la seule chose à travailler : le geste qui a coûté le plus, et dans quel sens.
    const aTravailler = () => { const L = Object.entries(s.pertes).sort((a, b) => b[1][0] - a[1][0])[0]; if (!L || L[1][0] < 0.6) return "tout est net : visez l'anneau tout juste fermé"; return "à travailler : " + DITG[L[0]] + (L[1][1] > 0.02 ? ", plutôt trop tard" : L[1][1] < -0.02 ? ", plutôt trop tôt" : ""); };
    function conseilDe(D) { const L = [{ k: "a", q: s.vol.imp, e: s.vol.eImp }].concat(s.vol.plan).sort((a, b) => a.q - b.q), g = L[0]; if (g.q >= REG.pile) return "Rien à reprendre : lot libéré"; const n = DITG[g.k]; return "À reprendre : " + n + (g.q < 0.05 && (g.e > 1 || g.k === "x") ? (g.k === "x" ? ", du mauvais côté ou oubliée" : ", oublié" + (/[rvoe]/.test(g.k) ? "e" : "")) : g.e < 0 ? ", trop tôt" : ", trop tard"); }

    /* --- Le jury --- */
    const JURY = [["gelule", "#D8402B", "#FFFBF2"], ["flacon", "#C4622A", "#ECD567"], ["comprime", "#FFFBF2", "#B9A6F0"], ["ampoule", "#8FC7E8", "#FFFFFF"], ["pot", "#3E9B76", "#BFE8D3"]];
    function juge(i, x, y, trempe, content) {
      const [k, a, b] = JURY[i]; ctx.save(); ctx.translate(x, y); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; const vol = (c, l) => lin(ctx, -l, 0, l, 0, [teinte(c, 0.35), c, teinte(c, -0.28)]);
      // La blouse et sa cravate, puis une tête de forme galénique.
      boite(ctx, -22, 22, 44, 40, [16, 16, 0, 0], lin(ctx, -22, 0, 22, 0, ["#FFFFFF", "#D9DEF0"])); ctx.stroke(); poly(ctx, [[-4, 24], [4, 24], [2.5, 30], [5, 46], [0, 51], [-5, 46], [-2.5, 30]], a === "#FFFBF2" ? "#B9A6F0" : a);
      if (k === "gelule") { boite(ctx, -14, -22, 28, 46, 14, vol(b, 14)); ctx.save(); boite(ctx, -14, -22, 28, 46, 14); ctx.clip(); ctx.fillStyle = vol(a, 14); ctx.fillRect(-14, -22, 28, 18); ctx.restore(); boite(ctx, -14, -22, 28, 46, 14); ctx.stroke(); } else if (k === "flacon") { boite(ctx, -8, -24, 16, 9, 2, vol(b, 8)); ctx.stroke(); boite(ctx, -16, -16, 32, 40, 8, vol(a, 16)); ctx.stroke(); boite(ctx, -12, 9, 24, 9, 2, "#FFFBF2"); } else if (k === "comprime") { ell(ctx, 0, 2, 20, 20, vol(a, 20)); ctx.stroke(); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-12, -13); ctx.lineTo(12, -13); ctx.stroke(); } else if (k === "ampoule") { ctx.beginPath(); ctx.moveTo(-4, -28); ctx.lineTo(4, -28); ctx.lineTo(4, -17); ctx.quadraticCurveTo(15, -12, 15, 0); ctx.lineTo(15, 24); ctx.lineTo(-15, 24); ctx.lineTo(-15, 0); ctx.quadraticCurveTo(-15, -12, -4, -17); ctx.closePath(); ctx.fillStyle = vol(a, 15); ctx.fill(); ctx.stroke(); } else { boite(ctx, -19, -20, 38, 11, 4, vol(b, 19)); ctx.stroke(); boite(ctx, -17, -10, 34, 34, 6, vol(a, 17)); ctx.stroke(); }
      ctx.fillStyle = "#FFFFFF"; for (const e of [-6, 6]) ell(ctx, e, 0, 4.3, 5, "#FFFFFF"); const cl = Math.sin(tv * 0.9 + i * 2) > 0.985; for (const e of [-6, 6]) if (cl) { ctx.fillStyle = a; ctx.fillRect(e - 4.6, -4, 9.2, 5); } else rond(ctx, e + 0.8 * Math.sin(tv * 0.7 + i), 0.6, 2.1, N); ctx.lineWidth = 1.9; ctx.lineCap = "round"; ctx.beginPath(); if (trempe) ctx.ellipse(0, 11, 2.6, 3.2, 0, 0, 6.3); else if (content) ctx.arc(0, 7, 5, 0.25, 2.9); else { ctx.moveTo(-4, 10.5); ctx.lineTo(4, 10.5); } ctx.stroke();
      if (trempe) { if (i === 3) { ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, 34); ctx.lineTo(20, -34); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-10, -30); ctx.quadraticCurveTo(20, -66, 50, -30); ctx.quadraticCurveTo(43, -36, 35, -30); ctx.quadraticCurveTo(28, -36, 20, -30); ctx.quadraticCurveTo(12, -36, 5, -30); ctx.quadraticCurveTo(-3, -36, -10, -30); ctx.fillStyle = "#EC7739"; ctx.fill(); ctx.stroke(); } else for (let g = 0; g < 5; g++) { const u = (tv * 0.9 + g * 0.23 + i * 0.4) % 1; ell(ctx, -15 + g * 7.5, -16 + u * 42, 1.7, 2.8, "rgba(120,205,245," + (1 - u * 0.7) + ")"); } } ctx.restore();
    }
    function jury() {
      const D = s.dernier, t = s.phase === "jury" ? s.tp : 9, u = calme ? 1 : doux(t / 0.3), y0 = 348 + (1 - u) * 300; ctx.save(); ctx.translate(0, y0 - 348);
      boite(ctx, 6, 348, 348, 284, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, comment, 180, 366, comment.length > 28 ? 14 : 16, D.pure ? VERT : Y); const tri = s.notes.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), garde = tri.slice(1, 4).map(q => q[1]), tr = D.gicle > 0.6;
      for (let i = 0; i < 5; i++) { const x = 41 + i * 69.5, v = t > 0.3 + i * 0.14, n = s.notes[i], hors = t > 1.15 && !garde.includes(i); ctx.save(); ctx.translate(x, 518); ctx.scale(1.16, 1.16); juge(i, 0, -44, tr, n >= 7); ctx.restore(); if (v) { const e = calme ? 1 : doux((t - 0.3 - i * 0.14) / 0.14); ctx.save(); ctx.translate(x, 404 + (1 - e) * 24);  ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, 30); ctx.stroke(); boite(ctx, -25, -18, 50, 36, 7, hors ? "#8478AE" : "#FFFDF6"); ctx.stroke(); texte(ctx, n >= 9.995 ? "10" : virgule(n, 2), 0, 1, 17.5, hors ? "#D8D0EE" : n >= 8.5 ? "#1E7850" : n < 4 ? "#C93A22" : N); ctx.restore(); } }
      ctx.save(); boite(ctx, 8, 512, 344, 118, [0, 0, 16, 16]); ctx.clip(); ctx.fillStyle = lin(ctx, 0, 518, 0, 560, ["#7A5CD0", "#5B3FB0"]); ctx.fillRect(8, 518, 344, 34); for (let i = 0; i < 12; i++) { ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.fillRect(8 + i * 29, 518, 14, 34); } ctx.fillStyle = "#B9A6F0"; ctx.fillRect(8, 513, 344, 7); ctx.restore();       // Ce que chaque partie du plongeon a rapporté : une jauge par part, à la couleur de son verdict.
      { const n = D.parts.length, l = 344 / n; D.parts.forEach((p, i) => { const x = 8 + l * (i + 0.5), w = Math.min(74, l - 14), e = calme ? 1 : doux((t - 0.35 - i * 0.12) / 0.3), c = VERDICT(p.q); texte(ctx, p.nom, x, 528, 10.5, "#FFFFFF"); boite(ctx, x - w / 2, 537, w, 8, 4, "rgba(20,4,60,.55)"); if (p.q > 0.02) boite(ctx, x - w / 2, 537, Math.max(8, w * p.q * e), 8, 4, c); else motsD(ctx, "manquée", x, 541.5, 8, "#FFD0C6"); }); }
      if (t > 1.05) { texte(ctx, "Trois notes : " + virgule(D.trois, 2) + "  x  " + virgule(D.co, 2).replace(/,?0+$/, "") + (s.vol.or ? " (lumière)" : "") + (D.bonus ? ", et la série" : ""), 180, 569, 12.5, "rgba(255,251,242,.92)"); const e = calme ? 1 : 1 + 0.25 * Math.max(0, 1 - (t - 1.05) / 0.2); ctx.save(); ctx.translate(180, 596); ctx.scale(e, e); texte(ctx, "+ " + mille(D.gain || 0) + " points", 0, 0, 27, D.pure ? VERT : C); ctx.restore(); const bas = D.record ? "Votre meilleure note pour cette figure : + " + virgule(D.record, 2) : D.bombe ? "Jamais ouvert : bouton jaune avant l'eau" : D.plat ? "Entrée à plat : note divisée par deux" : D.demi ? "Deux gestes manqués : note divisée par deux" : D.trop ? "Des appuis en trop : la note baisse" : conseilDe(D); texte(ctx, (enVol ? "En vol : + " + mille(enVol) + ". " : "") + bas, 180, 620, 11, P); } ctx.restore();
    }

    /* --- Les commandes --- */
    const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; }; let auClavier = false;
    // L'instant du geste, entre deux images : il est jugé à l'heure du doigt (s.av), sans avancer l'horloge de l'image. L'heure est celle de l'évènement, lue avant le pavé (hB boutons, hC croix), pas de son traitement ;
    // on en retire le retard ordinaire de l'écran et du toucher (REG.retard), plus court à la souris et au clavier.
    let heure = 0, hB = 0, hC = 0, enVol = 0, neufC = false; const dater = e => { const t = performance.now(), h = e && e.timeStamp; return heure = h > t - 250 && h <= t ? h : t; };
    const auDoigt = (f, h) => { s.av = clos ? 0 : borne((h || heure || performance.now()) / 1000 - avant / 1000 - REG.retard * (tactile && !auClavier ? 1 : 0.4), -0.35, 0.1) * ech; f(); s.av = 0; suivre(); };
    const choix = i => { if (i < 0 || s.tp < 0.25) return; choisir(s, i); vib("tic"); passeur = tv; pad.vide(); };
    const presser = y => { if (clos) return; if (s.phase === "choix") choix(y === undefined ? s.sel : ligneDe(y)); else if (passer(s)) { passeur = tv; pad.vide(); } suivre(); };
    // Ce que le pavé a reçu depuis l'image d'avant. Une flèche touchée compte à l'instant où le doigt se pose ; un pouce qui passe d'une branche à l'autre, à l'instant où il y arrive.
    function lire(dt) {
      for (const e of pad.pas(dt)) {
        if (s.phase === "choix" || s.phase === "jury") { if (s.phase === "choix" && e.k === "cran" && e.coup >= 0 && !clos) { s.sel = borne(s.sel + (e.coup === 1 || e.coup === 2 ? 1 : -1), 0, s.cartes.length - 1); vib("tic"); } else if (e.k === "appui" && tv - passeur > 0.12) presser(); if (e.k === "cran" && e.coup >= 0) neufC = false; continue; }
        if (e.k === "appui") auDoigt(() => faire(s, BTS[e.b]), Math.abs(e.t - hB) < 260 ? hB : e.t); else if (e.k === "cran") { const d = e.coup >= 0 ? e.coup : auClavier ? -1 : e.d; if (d < 0) continue; const h = neufC ? hC : performance.now(); neufC = false; auDoigt(() => faire(s, "hdbg"[d]), h); }
      }
    }
    // Avant le pavé : seulement noter l'heure, et d'où vient le geste.
    const FL = /^(Arrow|[zqsdwa]$)/i, noterD = e => { if (e.target !== cv) return; parDoigt = true; auClavier = false; const h = dater(e); if (yDe(e) > pad.haut && xDe(e) < 184) { hC = h; neufC = true; } hB = h; }, noterC = e => { if (e.repeat) return; parDoigt = false; auClavier = true; const h = dater(e); if (FL.test(e.key)) { hC = h; neufC = true; } else hB = h; };
    const enBas = e => { if (e.pointerType === "mouse" && e.button > 0) return; cv.focus({ preventScroll: true }); if (s.phase === "choix" || s.phase === "jury") { e.preventDefault(); presser(yDe(e)); } }, bouge = e => { if (e.pointerType !== "mouse" || s.phase !== "choix") return; const i = ligneDe(yDe(e)); if (i >= 0) s.sel = i; };
    const enfonce = e => { const k = e.key; if (!(k >= "1" && k <= "5" && k.length === 1) || s.phase !== "choix" || e.repeat || clos || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "") || +k > s.cartes.length) return; e.preventDefault(); s.sel = +k - 1; presser(); }, cache0 = () => { avant = performance.now(); };
    const EC = [[window, "pointerdown", noterD, true], [window, "keydown", noterC, true], [cv, "pointerdown", enBas], [cv, "pointermove", bouge], [window, "keydown", enfonce], [document, "visibilitychange", cache0]]; EC.forEach(q => q[0].addEventListener(q[1], q[2], !!q[3])); const retirer = () => { pad.liberer(); EC.forEach(q => q[0].removeEventListener(q[1], q[2], !!q[3])); };

    /* --- Ce qui arrive --- */
    // Les sons passent par la salle (muets si le joueur a coupé le son, ou hors de la salle).
    const chanter = (f, d, l, v, t) => { const b = window.PharmacoBilan; if (b && b.note) b.note(f, d, l, v, t || "triangle"); };
    const hasard = L => L[Math.floor(Math.random() * L.length)];
    const SONS = { dos: "marque", autre: "echappe" }, NOMS_G = { dos: "s", tient: "g", carpe: "c", marque: "r", tend: "t", vrille: "v", cote: "x", lache: "o", aligne: "e" };
    function suivre() {
      for (const e of s.evt.splice(0)) { if (e.k === "gain") { if (e.quoi === "geste") { enVol += e.v; if (mot && mot.d === tv) mot.g = mille(e.v); } continue; } if (e.k === "choisi") enVol = 0; if (window.PharmacoArcadeSon) { const d = { combo: s.serie, rang: e.q > 0 ? (e.i === undefined ? 1 : e.i + 2) : 0 }; PharmacoArcadeSon.evt(SONS[e.k] || e.k, d); if (e.q >= REG.pile && (NOMS_G[e.k] || e.k === "depart")) PharmacoArcadeSon.evt("pile", d); }
        if (NOMS_G[e.k] && e.q > 0.5) SU[NOMS_G[e.k]] = (SU[NOMS_G[e.k]] || 0) + 1;
        if (e.k === "depart") { eauT = -1; duo.fait = 0; trace.length = 0; tpDep = tpAppel; { const d = film.length ? film[film.length - 1].t : 0; for (const q of film.concat(filmDuo)) q.t -= d + 0.017; } combo = s.serie; souffleN = 0; if (der) { const v = s.vol, [x, y] = gravite(v, 0); dep = { dx: der.x - x, dy: der.y - y, pose: der.pose, mains: der.mains }; } if (combo > 1) for (let i = 0; i < Math.min(4, combo); i++) chanter(330 * Math.pow(2, [0, 4, 7, 12][i] / 12), i * 0.06, 0.12, 0.05); vib(e.q >= REG.pile ? "ok" : "tic"); verdict(e, e.mec ? "Lisez les signes" : e.or ? "Vers la lumière !" : ""); if (e.or && !e.mec) mot.c = "#FFD34D"; if (e.q > 0.5) SU.a = (SU.a || 0) + 1; } else if (e.k === "siffle") annoncer(s.jeu === "synchro" ? "Le partenaire est parti sans vous" : "Départ sifflé par le jury", -1);
        else if (NOMS_G[e.k]) { vib(e.q >= REG.pile ? "ok" : e.q > 0 ? "tic" : "rate"); verdict(e, e.mec ? "Lisez les signes" : e.k === "dos" ? "Dos à l'eau" : e.k === "cote" && !e.juste ? "Mauvais côté" : ""); if (e.q >= REG.pile) chanter(440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14][Math.min(6, e.i + 1)] / 12), 0, 0.1, 0.05); if (e.k === "cote") souffle = 1.2; }
        else if (e.k === "autre") { vib("rate"); verdict({ q: 0.05 }, e.voulu ? "Pas ce signe" : "Trop tôt"); } else if (e.k === "rate") { vib("rate"); verdict({ q: 0 }, "Manqué"); if (e.quoi === "x") souffle = 1.2; }
        else if (e.k === "entre") { eauT = 0; const ae = Math.abs(e.eps), ventre = Math.sin(s.fig.r * (s.vol.A + e.eps * RAD)) > 0, L = e.bombe ? "bombe" : e.pure ? "pure" : ae > 52 ? (ventre ? "ventre" : "dos") : ae > 24 ? (e.eps > 0 ? "trop" : "peu") : e.base >= 7 ? "bien" : "moyen"; s.dernier.genre = L; comment = hasard(DITS[L]); { const m = Math.round(e.trois / 3 * 100) / 100, n = s.fig.nom, av = NOTES[n] || 0; s.dernier.record = av && m > av ? m - av : 0; if (m > 3 && m > av) NOTES[n] = m; } }
        else if (e.k === "tour") { msg = null; combo = s.serie; der = dep = null; film.length = filmDuo.length = 0; ondes[0] = ondes[1] = null; trace.length = 0; memo = { x: 0, y: 0, th: 0, pose: POSES.debout }; } else if (e.k === "fin") { if (s.reussi) gloire = tv; vib(s.reussi ? "bravo" : "fin"); }
      }
      const v = score(s); if (v !== direct) { direct = v; if (opt.onScore) opt.onScore(v); }
    }
    // Le corps touche l'eau un peu après ou avant ses mains, selon son angle : la gerbe part à ce moment.
    function impact() { const D = s.dernier; if (s.phase !== "eau" || eauT !== 0) return; const c = D.bombe ? 0.4 : Math.abs(Math.cos(D.eps * RAD)) * 0.95 + 0.12, ve = vite0(s.vol); if (s.tp < Math.max(0, 1.1 - c) / ve) return; eauT = 1; const x = gravite(s.vol, s.vol.Tf)[0]; { const av = combo; combo = s.serie; if (av > 1 && !combo) { bris = { v: av, d: tv, x: tx, y: ty }; chanter(392, 0, 0.14, 0.07); chanter(294, 0.12, 0.26, 0.07); } if (combo) { etiquette.t = tv; if (window.PharmacoBilan && PharmacoBilan.serie) PharmacoBilan.serie(combo - 1); if (combo > 1) for (let i = 0; i < combo && i < 5; i++) chanter(523 * Math.pow(2, [0, 4, 7, 12, 16][i] / 12), 0.1 + i * 0.07, 0.2, 0.06); } } chanter(D.pure ? 98 : 58, 0, D.pure ? 0.12 : 0.3, 0.14 + 0.14 * Math.min(1, D.gicle), "sine"); eclat(x); vib(D.pure ? "ok" : D.gicle > 0.6 ? "boum" : "coup"); if (D.pure) gloire = Math.max(gloire, tv - 1); if (D.gicle > 0.7 && !calme) secousse = 0.35; }
    const eclat = x => { const D = s.dernier; const f = s.fig, sens = D.genre === "trop" || D.genre === "peu" ? -Math.sign(Math.sin(f.r * (s.vol.A + D.eps * RAD))) * f.d * (f.n % 1 ? 1 : -1) : 0; gicler(x, 0, D.gicle, D.genre, sens);; if (D.pure) onde0 = [x, tv]; }; let onde0 = [0, -9];

    /* --- Une image --- */
    // La caméra : au ras de la planche pendant l'élan ; elle s'élance avec le corps, passe au-dessus de lui quand il tombe (champ élargi, l'eau monte), puis se resserre à l'entrée.
    function viser(M) {
      const h = s.h, ph = s.phase, hf = borne((h - 1) / 13, 0, 1); but.F = 420; if (TUBE) { const t = ph === "choix" ? [1.1, h + 0.2, 13.4, 185] : ph === "appel" ? [M.x + 1.1, h + 0.7, 6.4, 225] : ph === "vol" ? [1.4, Math.max(1.5, M.y + 0.7) + vy() / 9, 7.2, 175] : [2, mel(-1.6, 0.9, doux((s.tp + (ph === "eau" ? 0 : 1) - 0.3) / 0.6)), 8.2, 200]; [but.x, but.y, but.D, but.hy] = t; return; }
      if (ph === "choix") { const k = borne(430 / (h + 3.2), 26, 60), v = h > 8 && !calme ? 1 - doux((s.tp - 0.75) / 0.6) : 0; but.D = FO / mel(k, 56, v); but.x = mel(mel(1.3, 2.4, borne(h / 12, 0, 1)), 0.9, v); but.y = h + mel(1.3, 2.7, v); but.hy = mel(163, 84, v); }
      else if (ph === "appel") { but.F = 400; but.D = 400 / (84 - 10 * hf); but.x = M.x + 0.85; but.y = h + 0.5 - flechi() * 0.4; but.hy = 262; }
      else if (ph === "vol") { const v = s.vol, l = loi(v), tA = l.v0 / l.g, q = borne((v.t - tA) / (v.Tf - tA), 0, 1), f = doux((q - 0.7) / 0.3), w = doux(q / 0.4) * (1 - f), a = (1 - ech) / 0.5; but.F = 420 - 130 * hf * w; but.D = but.F / ((82 - (8 + 14 * hf) * w) * (1 + 0.2 * a)); but.x = M.x + mel(0.5, 0.15, q); but.y = M.y + 0.35 + (0.7 + 1.1 * hf) * w + 0.4 * f - 0.25 * a + vy() / 9; but.hy = 228 - (45 + 85 * hf) * w - 40 * f; }
      else if (ph === "eau") { but.D = 5.4; but.x = M.x; but.hy = 205; but.y = s.tp < 1.05 ? Math.max(-T.prof + 1.2, Math.min(M.y + 0.35, 1.2)) : 1.6; } else { but.D = 6; but.x = M.x + 0.2; but.y = 1.75; but.hy = 118; }
    }
    /* --- L'écran géant : pendant les notes, le plongeon du joueur est rejoué au-dessus des juges ---
       Le film n'est pas une vidéo : c'est la suite des positions du corps, relevées pendant le saut (deux cents au plus), que le décor du jeu redessine sous une caméra qui suit le plongeur.
       Il commence avec les notes et finit avec elles ; il ralentit deux fois, au plus beau geste et à l'entrée dans l'eau. En mouvement réduit : trois images fixes, envol, figure, entrée. */
    const EX = 16, EY = 50, EL = 328, EH = 276, AVANT0 = 0.24, APRES = 0.5; let toileFond = null;
    const image = (L, t) => { let i = 0; while (i < L.length - 2 && L[i + 1].t < t) i++; const a = L[i], b = L[i + 1], w = borne((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1), m = k => mel(a[k], b[k], w), d = (u, v) => u.map((x, n) => mel(x, v[n], w)), p = melPose(a.pose, b.pose, w); p.sens = a.pose.sens.map((z, n) => z.map((q, o) => { const v = d(q, b.pose.sens[n][o]), l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map(x => x / l); })); p.ikp = mel(a.pose.ikp, b.pose.ikp, w); return { x: m("x"), y: m("y"), th: m("th"), tau: m("tau"), psi: m("psi"), d: 1, pose: p, nu: a.nu, oh: a.oh }; };
    // Ce que l'écran signale : le plus beau geste, celui à reprendre, et l'entrée ; un mot chacun, au moment où il se voit.
    const BIEN = { a: "Impulsion au creux", g: "Groupé bien serré", c: "Carpé net", t: "Corps tendu", r: "Tour resserré", v: "Vrille franche", x: "Cap tenu", o: "Ouverture juste", e: "Corps droit" }, MAL = { a: "Impulsion", g: "Groupé", c: "Carpé", t: "Tendu", r: "Tour resserré", v: "Vrille", x: "Rafale", o: "Ouverture", e: "Entrée" };
    function preparer() {
      const v = s.vol, D = s.dernier, Tf = v.Tf, G0 = [{ k: "a", q: v.imp, e: v.eImp, fait: 0 }].concat(v.plan).filter(a => a.fait !== undefined || a.q === 0).map(a => ({ k: a.k, q: a.q || 0, e: a.e, t: a.fait === undefined ? Math.min(a.t, Tf - 0.1) : a.fait })), beau = G0.filter(a => a.k !== "a" && a.k !== "e").sort((a, b) => b.q - a.q)[0] || G0[0], pire = G0.slice().sort((a, b) => a.q - b.q)[0], tB = borne(beau.t + 0.16, 0.2, Tf - 0.45), M0 = [];
      const manque = a => MAL[a.k] + (a.e > 1 ? (/[rvoe]/.test(a.k) ? " oubliée" : " oublié").replace("Tour resserré oubliée", "Tour resserré oublié") : a.q >= REG.pile ? "" : a.e < 0 ? " : trop tôt" : " : trop tard");
      if (beau.q > 0.5) M0.push({ t: beau.t, m: BIEN[beau.k], ok: 1 }); if (pire.q < 0.62 && pire !== beau) M0.push({ t: pire.t, m: pire.k === "r" && pire.e > 1 ? "Tour non resserré" : manque(pire), ok: 0 });
      M0.push({ t: Tf - 0.06, m: D.bombe ? "Jambes pliées" : D.pure ? "Entrée pure" : D.plat ? "Entrée à plat" : Math.abs(D.eps) > 20 ? (D.eps > 0 ? "Trop tourné" : "Pas assez tourné") : Math.abs(D.eps) > 12 ? "Un peu penché" : "Entrée propre", ok: D.plat || D.bombe || Math.abs(D.eps) > 20 ? 0 : Math.abs(D.eps) > 12 ? 0.5 : 1 });
      // Le tempo : une vitesse de base, deux ralentis ; la base est choisie pour finir avec les notes.
      const deb = Math.max(-AVANT0, film[0].t), fin = Tf + APRES, long = borne((Tf - 1.8) / 1.8, 0, 1), larg = mel(0.17, 0.12, long), creux0 = t => 1 - 0.66 * Math.max(Math.exp(-Math.pow((t - tB) / larg, 2)), Math.exp(-Math.pow((t - Tf - 0.03) / larg, 2))), n = 160, C0 = [0]; for (let i = 0; i < n; i++) C0.push(C0[i] + (fin - deb) / n / creux0(deb + (i + 0.5) / n * (fin - deb))); const duree = REG.jury - 0.1, base = C0[n] / duree;
      const quand = tp => { const c = borne(tp - 0.02, 0, duree) * base; let i = 0; while (i < n && C0[i + 1] < c) i++; return i >= n ? fin : deb + (i + (c - C0[i]) / (C0[i + 1] - C0[i])) / n * (fin - deb); };
      if (!toileFond) toileFond = toile(180, 156); { const q = toileFond.getContext("2d"), k = cv.width / W; q.drawImage(cv, 0, HB * k, W * k, 312 * k, 0, 0, 180, 156); }
      gouttes.length = bulles.length = buee.length = 0; ondes[0] = ondes[1] = null; onde0 = [0, -9]; secousse = 0; return { quand, creux0, G0, M0, tB, Tf, deb, fin, tv: deb, cy: null, sig: s.serie >= 5, f: film.slice(), fd: filmDuo.slice(), fixe: null };
    }
    // La caméra de l'écran : le corps au centre, un peu plus près aux deux ralentis, l'eau qui monte à la fin.
    function cadrer(M, pres, cx) { const k = (NOM === "grotte" ? 74 : 70) * (1 + 0.2 * pres); cam.F = 380; cam.D = 380 / k; cam.x = M.x + (180 - cx) / k + (s.jeu === "synchro" ? DX * 0.5 : 0.1); const y = M.y > 1 ? M.y : 1 - (1 - M.y) * 0.35; cam.y = y + 0.55; cam.hy = EY + EH * 0.5 - 0.5 * k - 6; }
    function rejouer(dt) {
      const R0 = rejeu, t = R0.quand(s.tp); R0.vit = (t - R0.tv) / Math.max(dt, 0.004); R0.tv = t; const M = image(R0.f, t); R0.D = R0.fd.length > 2 ? image(R0.fd, t) : null; if (t >= R0.Tf + 0.03 && !R0.g) { R0.g = 1; eclat(M.x); if (R0.D) gicler(R0.D.x + DX, ZD, 0.1); } cadrer(M, 1.5 * (1 - R0.creux0(t)), 180); return M;
    }
    const monde = M => { const yl = cam.hy + cam.y * 900; if (yl > HB) air(M); };
    // Mouvement réduit : trois images, peintes une fois.
    function troisImages() {
      const R0 = rejeu, k = cv.width / W; if (!R0.fixe) { R0.fixe = toile(EL * k, EH * k); const q = R0.fixe.getContext("2d"); [Math.min(0.32, R0.tB * 0.5), R0.tB, R0.Tf - 0.02].forEach((t, i) => { const l = EL / 3; R0.tv = t; const M = image(R0.f, t); R0.D = R0.fd.length > 2 ? image(R0.fd, t) : null; ctx.save(); ctx.beginPath(); ctx.rect(EX + l * i, EY, l, EH); ctx.clip(); cadrer(M, 0, EX + l * (i + 0.5)); monde(M); ctx.restore(); }); q.drawImage(cv, EX * k, EY * k, EL * k, EH * k, 0, 0, EL * k, EH * k); }
      ctx.drawImage(R0.fixe, EX, EY, EL, EH); ["Envol", "Figure", "Entrée"].forEach((n, i) => { const x = EX + EL / 3 * (i + 0.5); if (i) { ctx.fillStyle = C; ctx.fillRect(EX + EL / 3 * i - 1.5, EY, 3, EH); } boite(ctx, x - 34, EY + 8, 68, 20, 10, "rgba(38,7,109,.85)"); texte(ctx, n, x, EY + 18.5, 12, C); });
    }
    // Le cadre, les mots, la ligne du temps ; l'écran descend des cintres en un quart de seconde.
    function cadreEcran() {
      const R0 = rejeu, t = R0.tv, lent0 = R0.vit !== undefined && R0.creux0(t) < 0.62; ctx.strokeStyle = N; ctx.lineWidth = 11; boite(ctx, EX - 4, EY - 4, EL + 8, EH + 8, 10); ctx.stroke(); ctx.strokeStyle = R0.sig ? "#FFD34D" : "#7A5CD0"; ctx.lineWidth = 4; ctx.stroke();
      if (!calme) { boite(ctx, EX + 8, EY + 8, lent0 ? 76 : 70, 20, 10, "rgba(38,7,109,.85)"); if (lent0) texte(ctx, "Ralenti", EX + 46, EY + 18.5, 12, Y); else { rond(ctx, EX + 20, EY + 18, 4, "#FF5A4A"); texte(ctx, "Revoir", EX + 49, EY + 18.5, 12, C); } }
      if (R0.sig && !calme) { boite(ctx, EX + EL - 158, EY + 8, 150, 20, 10, "#FFD34D"); texte(ctx, "Plongeon signature", EX + EL - 83, EY + 18.5, 12, N); }
      const vus = calme ? R0.M0.filter((m, i) => i === 0 || i === R0.M0.length - 1) : R0.M0.filter(m => t >= m.t - 0.04 && t < m.t + 0.62).slice(-1); vus.forEach((m, i) => { const w = (m.ok === 1 ? "✓ " : m.ok ? "" : "✗ ") + m.m; ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const px = calme ? 11.5 : 15, l = ctx.measureText(w).width * px / 15 + 22, x = calme ? (i ? Math.min(EX + EL * 0.84, EX + EL - l / 2 - 4) : 180) : 180; boite(ctx, x - l / 2, EY + EH - 44, l, 25, 12.5, m.ok === 1 ? "rgba(24,112,74,.95)" : m.ok ? "rgba(176,92,14,.95)" : "rgba(184,48,28,.95)"); texte(ctx, w, x, EY + EH - 31, px, C); });
      if (!calme) { const X = z => EX + 14 + (EL - 28) * borne((z - R0.deb) / (R0.fin - R0.deb), 0, 1); boite(ctx, EX + 14, EY + EH - 11, EL - 28, 4, 2, "rgba(38,7,109,.75)"); boite(ctx, EX + 14, EY + EH - 11, Math.max(4, X(t) - EX - 14), 4, 2, C); for (const a of R0.G0) { rond(ctx, X(a.t), EY + EH - 9, 4.4, N); rond(ctx, X(a.t), EY + EH - 9, 3.2, VERDICT(a.q)); } }
    }
    // Le ralenti, à partir de trois entrées pures de suite : seulement une fois le dernier geste fait, jamais pendant qu'un anneau se ferme.
    const ralenti = () => { if (calme || VITE || s.phase !== "vol" || combo < 3 || !s.vol.but || attenduVol(s) || Math.abs(s.vol.eps + s.vol.derive) > 24) return 1; const L = s.vol.plan, u = (s.vol.t - (L[L.length - 1].fait || 0)) / 0.34; return u < 1 ? 1 - 0.5 * Math.sin(PI * borne(u, 0, 1)) : 1; };
    function dessiner(dt) {
      dessiner.dt = dt; tv += dt; LIEU = NOM; { const v = s.phase === "jury" && !VITE && !clos && film.length > 12; if (v && !rejeu) rejeu = preparer(); else if (!v && rejeu) { rejeu = null; dessiner.pret = 0; gouttes.length = 0; } if (s.phase === "appel") tpAppel = s.tp; }
      const M = rejeu ? (calme ? image(rejeu.f, rejeu.tB) : rejouer(dt)) : suitMoi(moi(), dt, s.i); if (M.pied !== undefined) M.y = M.pied - squelette({ pose: M.pose, th: M.th, tau: 0, d: M.d, psi: M.psi, mains: M.mains }).bas; if (!rejeu) { viser(M); const vif = s.phase === "vol" ? 9 : s.phase === "eau" ? 7.5 : s.phase === "choix" ? 5 : 7, a = dessiner.pret ? 1 - Math.exp(-vif * dt) : 1; for (const k in cam) cam[k] += (but[k] - cam[k]) * a; dessiner.pret = 1; if (s.phase === "appel") der = { x: M.x, y: M.y, pose: M.pose, mains: M.mains }; bruiter(M); filmer(M); } if (s.phase === "eau" && s.tp < 0.5) memo = M; else if (s.phase === "eau") memo = M; if (eauT === 0) impact();
      if (rejeu) { ctx.fillStyle = "#1E0A5A"; ctx.fillRect(0, 348, W, H - 348); ctx.drawImage(toileFond, 0, HB, W, 312); ctx.fillStyle = "rgba(20,4,60,.62)"; ctx.fillRect(0, HB, W, 312); ctx.fillStyle = N; for (const x of [70, 282]) ctx.fillRect(x, HB, 8, 12); } const ye = rejeu && !calme ? -300 * (1 - doux((s.tp + 0.02) / 0.24)) : 0; if (rejeu) { ctx.save(); ctx.beginPath(); ctx.rect(0, HB, W, H); ctx.clip(); ctx.translate(0, ye); }
      if (rejeu && calme) { troisImages(); cadreEcran(); ctx.restore(); tableau(); jury(); return; }
      ctx.save(); ctx.beginPath(); if (rejeu) ctx.rect(EX, EY, EL, EH); else ctx.rect(0, HB, W, H - HB); ctx.clip(); if (secousse > 0 && !calme) ctx.translate(Math.sin(tv * 70) * secousse * 9, Math.cos(tv * 57) * secousse * 7);
      const yl = cam.hy + cam.y * 900;   // la ligne de flottaison de la caméra : au-dessus, l'air ; au-dessous, l'eau
      if (TUBE) { labo(); verreArriere(); tremplin(0); filer(); projecteurs(M, dt); trainees(); traceGouttes(false); if (M.y < 1.4 && s.phase !== "choix" && s.phase !== "appel") { ctx.save(); ctx.beginPath(); ctx.rect(X3(TB.x - TB.r, 0) + 2, 0, 2 * TB.r * KZ(0) - 4, H); ctx.clip(); dessinePl(M, 0, MOI); if (M.y < 0.4) { ctx.fillStyle = "rgba(20,120,190,.26)"; { const y0 = Math.max(0, Y3(0, 0)); ctx.fillRect(0, y0, W, Math.max(0, Y3(TB.bas + 0.3, 0) - y0)); } } bullesVues(); ctx.restore(); } else dessinePl(M, 0, MOI); traceGouttes(true); verreAvant(); }
      else {
        if (yl > HB) { ctx.save(); if (yl < H) { ctx.beginPath(); ctx.rect(-20, 0, W + 40, yl); ctx.clip(); } air(M); ctx.restore(); }
        if (yl < H) { ctx.save(); ctx.beginPath(); ctx.rect(-20, Math.max(0, yl), W + 40, H + 20); ctx.clip(); eau(M); ctx.restore(); if (yl > 40) { ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx[x ? "lineTo" : "moveTo"](x, yl + 3 * Math.sin(x * 0.05 + tv * 9)); ctx.stroke(); } }
      }
      effets(M, dt); if (!rejeu) etiquette(M, dt); ctx.restore(); if (rejeu) { cadreEcran(); ctx.restore(); } tableau();
      if (s.phase === "choix") liste(); else if (s.phase === "jury" && !VITE || s.phase === "fin" && !VITE) jury(); else { partition(dt); lePave(dt); consignes(); }
      if (msg && tv - msg.d < 1.15 && s.phase !== "jury" && s.phase !== "fin") pastille(msg.t, 66 - (calme ? 0 : 5 * (tv - msg.d)), 16, msg.c > 0 ? "rgba(24,112,74,.95)" : msg.c < 0 ? "rgba(184,48,28,.95)" : "rgba(38,7,109,.9)");
      if (clos) { const t = s.reussi ? (s.riv && s.place === 1 ? "Victoire !" : s.riv ? rang(s.place) + " : qualifié !" : "Objectif atteint !") : s.riv ? rang(s.place) + ", il fallait " + (T.k === 1 ? "gagner" : "être " + T.k + "e") : "Il manquait " + mille(s.cible - s.score) + " points"; boite(ctx, 24, 60, 312, 74, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, t, 180, 86, t.length > 24 ? 17 : 23, s.reussi ? VERT : Y); texte(ctx, mille(s.score) + " points, " + pl(s.stats.pures, "entrée pure", "entrées pures"), 180, 114, 13, C); }
    }
    // Pas sur la planche, appel, souffle de la chute : de petites notes, coupées avec le son de la salle.
    function bruiter(M) {
      if (clos) return; if (s.phase === "appel") { if (M.pas !== undefined && M.pas !== pasN) { pasN = M.pas; chanter(140 + 22 * M.pas + 18 * combo, 0, 0.06, 0.05); } const u = Math.floor((s.tp - s.prem + 0.02) / s.per); if (u !== bruiter.u) { bruiter.u = u; if (s.tp > s.prem * 0.9) chanter(92, 0, 0.16, 0.14, "sine"); } } else pasN = -1;
      const c = chute(); if (c > 0.08 && tv - souffleN > 0.085) { souffleN = tv; chanter(90 + 230 * c, 0, 0.13, 0.015 + 0.05 * c, "sine"); }
      if (T.duree && s.reste > 0 && s.reste <= 5 && Math.ceil(s.reste) !== bruiter.c) { bruiter.c = Math.ceil(s.reste); if (window.PharmacoBilan && PharmacoBilan.coeur) PharmacoBilan.coeur(); }
    }
    // Ce que la traînée et le rejeu gardent du vol.
    function filmer(M) {
      // L'appel n'en garde que la fin ; le vol et l'entrée, une position tous les vingt-cinq millièmes de seconde au moins.
      const vol = s.phase === "vol", ap = s.phase === "appel"; if (!VITE && (vol || ap || s.phase === "eau" && s.tp < APRES + 0.1)) { const t = ap ? s.tp : vol ? s.vol.t : s.vol.Tf + s.tp, der0 = film[film.length - 1]; if (ap) { while (film.length && t - film[0].t > AVANT0) { film.shift(); filmDuo.shift(); } } if (!der0 || t - der0.t > 0.024 && film.length < 240) { film.push({ t, x: M.x, y: M.y, th: M.th, tau: M.tau, psi: M.psi, pose: M.pose, nu: M.nu, oh: M.oh }); if (corpsDuo) filmDuo.push(Object.assign({ t }, corpsDuo)); } }
      // Déjà mouillé par un premier plongeon, il sème des gouttes en tournant : elles partent des mains et des pieds, à la vitesse du corps.
      if (vol && s.stats.plongeons && !calme && !eco && gouttes.length < 60 && Math.random() < 0.55) { const l = Math.random() < 0.5 ? 0.8 : -0.8, w = s.vol.w * mel(s.vol.k, 1, s.vol.gr) * 0.55, a = M.th; gouttes.push({ x: M.x + Math.sin(a) * l, y: Math.max(0.1, M.y + Math.cos(a) * l), z: 0.1 - Math.random() * 0.2, vx: s.vol.vx + Math.cos(a) * l * w, vy: vy() - Math.sin(a) * l * w, vz: 0, r: 0.012 + Math.random() * 0.014, t: 0 }); }
      if (s.phase === "vol") { const l = mel(0.95, 0.42, s.vol.gr), ax = Math.sin(M.th) * Math.cos(M.psi) * l, ay = Math.cos(M.th) * l; trace.push([M.x + ax, M.y + ay, M.x - ax, M.y - ay, tv]); } while (trace.length && tv - trace[0][4] > 0.34) trace.shift();
    }
    // Les traînées d'air : blanches et discrètes, puis à la couleur du combo.
    function trainees() {
      const n = trace.length, f = combo > 1 ? 0.8 : 0.5 * chute(); if (n < 3 || f < 0.04 || calme) return; const k = KZ(0) * (combo > 1 ? 0.085 : 0.032); ctx.save(); if (combo > 1) ctx.globalCompositeOperation = "lighter";
      // Un ruban effilé par extrémité du corps, d'un seul tenant ; à la plus haute série, il passe par toutes les couleurs des paliers.
      for (const o of [0, 2]) { const P0 = trace.map(q => [X3(q[o], 0), Y3(q[o + 1], 0)]), a = P0[0], b = P0[n - 1], G = [], D = []; for (let i = 0; i < n; i++) { const p = P0[Math.max(0, i - 1)], q = P0[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, e = k * i / n; G.push([P0[i][0] - dy / l * e, P0[i][1] + dx / l * e]); D.unshift([P0[i][0] + dy / l * e, P0[i][1] - dx / l * e]); } const c = combo > 4 ? [[0, voile(PALIERS[2], 0)], [0.35, voile(PALIERS[3], f * 0.4)], [0.65, voile(PALIERS[4], f * 0.6)], [1, voile(PALIERS[5], f * 0.9)]] : [[0, voile(palier(combo), 0)], [1, voile(palier(combo), f * 0.8)]]; poly(ctx, G.concat(D), lin(ctx, a[0], a[1], b[0], b[1] + 0.1, c)); } ctx.restore();
    }
    // La vitesse : le décor s'étire un peu, des filets d'air remontent, plus nombreux et plus longs quand on tombe de haut.
    function filer() {
      const c = chute(); if (c < 0.06 || calme) return;       ctx.save(); const n = Math.round((8 + 22 * c) * (eco ? 0.6 : 1)); ctx.fillStyle = LI.soir ? "rgba(255,226,200," + (0.22 + 0.4 * c) + ")" : "rgba(255,255,255," + (0.2 + 0.42 * c) + ")"; ctx.beginPath(); for (let i = 0; i < n; i++) { const g = grains[i], cote = i % 3, x = cote === 0 ? g[0] * 90 : cote === 1 ? W - g[0] * 90 : g[0] * W, l = (26 + 190 * c) * (0.5 + 0.5 * g[2]), y = H + l - ((tv * (620 + 900 * c) * (0.6 + 0.5 * g[2]) + g[1] * 1300) % (H + 2 * l)), e = i % 2 ? 0.7 : 1.3; ctx.moveTo(x, y); ctx.lineTo(x + e, y + l * 0.4); ctx.lineTo(x, y + l); ctx.lineTo(x - e, y + l * 0.4); } ctx.fill(); ctx.restore();
    }
    // Des projecteurs qui suivent lentement le plongeur, à partir de deux entrées pures de suite.
    function projecteurs(M, dt) {
      const a = calme ? 1 : 1 - Math.exp(-2.6 * dt); projX += (borne(X3(M.x, 0), 40, 320) - projX) * a; projY += (borne(Y3(M.y, 0), 120, 560) - projY) * a; if (combo < 2 || s.phase === "jury" && !rejeu || s.phase === "choix" || s.phase === "eau" && cam.y < 0 || clos && !s.reussi) return; const c = palier(combo), jour = LI.dehors && !LI.nuit && !LI.soir || NOM === "ecole" || TUBE, f = (0.085 + 0.018 * Math.min(5, combo)) * (jour ? 1.2 : 1); if (eco && (jour || LI.mer)) return; ctx.save(); if (!jour) ctx.globalCompositeOperation = "lighter";   // en plein jour, un voile de couleur ; la nuit, de la lumière
     
      // Un faisceau est une image peinte une fois, puis étirée et tournée : bien moins coûteux qu'un dégradé refait à chaque image.
      const F0 = tex("faisceau" + c, 1, 1, 64, g => { const d = g.createLinearGradient(0, 0, 0, 1); d.addColorStop(0, voile(c, 1)); d.addColorStop(1, voile(c, 0.25)); for (const q of [1, 0.6]) { g.globalAlpha = 0.5; poly(g, [[0.46, 0], [0.54, 0], [0.5 + 0.5 * q, 1], [0.5 - 0.5 * q, 1]], d); } });
      ctx.globalAlpha = Math.min(0.5, f * 1.9); for (const x of eco ? [projX > 180 ? -20 : 380] : [-20, 380]) { const dx = projX - x, dy = projY - HB, l = Math.hypot(dx, dy) * 1.12; ctx.save(); ctx.translate(x, HB); ctx.rotate(Math.atan2(dy, dx) - PI / 2); ctx.imageSmoothingEnabled = false; ctx.drawImage(F0.c, eco ? -34 : -48, 0, eco ? 68 : 96, l); ctx.restore(); } ctx.restore();
    }
    // Son ombre et son reflet montent à sa rencontre.
    function refletCorps(M) {
      if (s.phase !== "vol" && !rejeu || M.y > 6.5 || cam.y < 0.3) return; const y = Y3(0, 0), k = KZ(0), u = borne(1 - (M.y - 1) / 5.5, 0, 1); if (y > H + 30) return; ell(ctx, X3(M.x, 0), y + 4, k * (0.55 + 0.5 * (1 - u)), k * 0.24 * borne(cam.y / cam.D, 0.1, 0.8), "rgba(4,20,60," + 0.34 * u + ")");
      if (M.y < 3.8 && !eco) { ctx.save(); ctx.beginPath(); ctx.rect(-20, y, W + 40, H); ctx.clip(); ctx.translate(calme ? 0 : 2.4 * Math.sin(tv * 9), 2 * y); ctx.scale(1, -1); ctx.globalAlpha = 0.3 * borne(1 - (M.y - 1.2) / 2.6, 0, 1); dessinePl(M, 0, MOI); ctx.restore(); }
    }
    function compagnon() { if (rejeu) return rejeu.D; const D = suitDuo(duo(), dessiner.dt || 0.016, s.i); if (D.pied !== undefined) D.y = D.pied - squelette({ pose: D.pose, th: D.th, tau: 0, d: 1, psi: D.psi, mains: D.mains }).bas; return corpsDuo = D; }
    function air(M) {
      // Le décor s'étire dans la chute, autour du corps, et reprend sa taille juste avant l'eau.
      const et = calme || eco ? 0 : 0.16 * chute() * doux((M.y - 2) / 3); if (et > 0.004) { const yb = Y3(M.y, 0); ctx.save(); ctx.translate(0, yb); ctx.scale(1, 1 + et); ctx.translate(0, -yb); }
      lointain(); if (LI.rangs) gradins(); eauAir(); if (NOM === "grotte") rondLumiere(); if (LI.mer) surMer(); else surPlage(); traceGouttes(false); if (s.app === "rocher") rocher(); else if (s.app === "dalle") dalle(0); if (s.jeu === "synchro") { if (s.app === "tremplin") tremplin(ZD, DX); if (!rejeu || rejeu.D) immerger(compagnon(), ZD, DUO, DX); } if (s.app === "tremplin") tremplin(0); if (et > 0.004) ctx.restore();
      filer(); projecteurs(M, dessiner.dt || 0.016); if (s.phase === "appel" || s.phase === "choix") { const q = PT(M.x, planche(M.x), 0), k = KZ(0); if (cam.y > s.h) ell(ctx, q[0], q[1] + 1, k * 0.34, k * 0.34 * borne((cam.y - s.h) / cam.D, 0.05, 0.4), "rgba(20,4,60,.34)"); } if (NOM === "grotte") voute(); refletCorps(M); trainees(); immerger(M, 0, MOI); traceGouttes(true);
      if (LI.vapeur && !calme) for (let i = 0; i < 8; i++) { const u = (tv * 0.09 + i * 0.125) % 1, l = 80 + u * 130, x = (i * 97 + 30 * Math.sin(u * 4 + i * 2)) % 420 - 30, y = Y3(0.3 + u * 3.2, 2 + i % 3); lueur(ctx, x, y, l * 0.8, "#D9C0A8", 0.2 * Math.sin(PI * u)); }
      if ((LI.nuit || NOM === "ecole" && 0) && !calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const g of grains) { const y = ((g[1] * H + tv * 30 * g[2] + cam.y * 14) % H + H) % H; rond(ctx, (g[0] * W + 14 * Math.sin(tv + g[3]) + W) % W, y, g[2] * 1.2, "rgba(255,255,255,.8)"); } }
    }
    // Un corps à cheval sur la surface : net dans l'air, voilé sous l'eau.
    function immerger(M, z, tenue, dx) {
      if (dx) M = Object.assign({}, M, { x: M.x + dx }); const ys = Y3(0, z), bas = M.pied === undefined && M.y < 1.35; if (!bas) { dessinePl(M, z, tenue); return; } if (cam.y > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-20, ys, W + 40, H); ctx.clip(); ctx.globalAlpha = borne(0.5 + M.y * 0.14, 0, 0.5); if (ctx.globalAlpha > 0.02) dessinePl(M, z, tenue); ctx.restore(); }
      ctx.save(); ctx.beginPath(); ctx.rect(-20, -20, W + 40, ys + 20); ctx.clip(); dessinePl(M, z, tenue); ctx.restore(); if (cam.y > 0.1 && M.y < 0.2 && M.y > -0.7) { const k = KZ(z), X = X3(M.x, z); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(X, ys, k * (0.42 + 0.03 * Math.sin(tv * 5)), k * 0.42 * borne(cam.y / cam.D, 0.05, 0.5), 0, 0, 6.3); ctx.stroke(); if (z === 0 && M.nu && s.phase !== "eau") { const [bx, by] = [X + k * 0.95, ys + 2 * Math.sin(tv * 3)]; ell(ctx, bx, by - 3, k * 0.17, k * 0.12, amb(Y)); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); if (s.tp < 1.5 && !calme) for (let i = 0; i < 9; i++) { const u = (tv * 1.7 + i / 9) % 1; rond(ctx, X + k * (0.12 + u * 0.55), Y3(M.y + 0.75, z) - k * (0.75 * u - 1.05 * u * u) - 2, 2.3, "rgba(205,240,255,.9)"); } } }
    }
    const bullesVues = () => { for (const b of bulles) { const q = PT(b.x, b.y, b.z), r = Math.max(0.8, b.r * KZ(b.z)); ctx.strokeStyle = "rgba(240,252,255,.85)"; ctx.lineWidth = 1.1; ctx.fillStyle = "rgba(220,245,255,.28)"; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); ctx.stroke(); if (r > 2) rond(ctx, q[0] - r * 0.35, q[1] - r * 0.35, r * 0.28, "rgba(255,255,255,.95)"); } };
    function eau(M) {
      const y0 = Math.max(HB, cam.hy + cam.y * 900 - 1), n = dessous(eauB, NOM, cam, calme ? 0 : tv, y0, H); ctx.drawImage(eauB.c, 0, 0, eauB.w, n, 0, y0, W, n * eauB.pas); ctx.save(); ctx.globalCompositeOperation = "lighter"; const c = LI.soir ? "255,170,130" : LI.nuit ? "120,180,255" : "200,245,255"; for (let i = 0; i < 4; i++) { const x = 20 + i * 104 + (calme ? 0 : 14 * Math.sin(tv * 0.7 + i * 1.9)), l = 26 + 12 * (i % 3); const g = lin(ctx, 0, y0, 0, H, ["rgba(" + c + ",.09)", "rgba(" + c + ",0)"]); for (let j = 0; j < 3; j++) poly(ctx, [[x + j * 5, y0], [x + l - j * 5, y0], [x - 60 + l * 2.4 - j * 18, H], [x - 120 + j * 18, H]], g); } ctx.restore();
      if (!LI.mer) { const [a, b] = PT(cam.x, -1.1, LI.zp); if (a > -200) motsD(ctx, T.prof + " m", X3(4.6, LI.zp), b, 0.6 * KZ(LI.zp), "rgba(38,7,109,.4)"); } if (s.jeu === "synchro") { const D = compagnon(); dessinePl(Object.assign({}, D, { x: D.x + DX }), ZD, DUO); ctx.fillStyle = "rgba(20,120,190,.16)"; ctx.fillRect(-20, y0, W + 40, H); } if (combo > 1 && s.dernier && s.dernier.pure) { const a = Math.sin(PI * borne((s.tp + 0.1) / 1.3, 0, 1)); lueur(ctx, X3(M.x, 0), Y3(M.y, 0), 120 + 10 * combo, palier(combo), (0.3 + 0.1 * combo) * a); } dessinePl(M, 0, MOI); ctx.fillStyle = "rgba(" + LI.eau.join() + ",.14)"; ctx.fillRect(-20, y0, W + 40, H); bullesVues();
    }
    function effets(M, dt) {
      // Une entrée pure : une onde d'or sur l'eau et des rayons. Le vent : des traits qui filent. L'eau sur l'objectif après un plat.
      const u = (tv - onde0[1]) / 1.1; if (u < 1 && cam.y > 0.05) { const [x, y] = PT(onde0[0], 0, 0), k = KZ(0), r = k * (TUBE ? 0.2 + 1.4 * doux(u) : 0.3 + 2.6 * doux(u)), a = 1 - u; ctx.save(); ctx.globalCompositeOperation = "lighter"; for (let j = 0; j < (eco ? 1 : Math.max(1, Math.min(4, combo))); j++) for (const [w, o] of [[14, 0.2], [5, 0.5], [2, 0.9]]) { const rj = r * (1 - j * 0.21); ctx.strokeStyle = voile(combo > 1 ? palier(combo - j > 1 ? combo - j : 2) : "#FFD678", o * a * (1 - j * 0.15)); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, rj, rj * borne(cam.y / cam.D, 0.06, 0.6), 0, 0, 6.3); ctx.stroke(); } ctx.restore(); } if (u < 1 && !calme) { const [x, y] = PT(onde0[0], cam.y > 0 ? 0 : -1, 0); lueur(ctx, x, y, 130 + 20 * combo, combo > 1 ? palier(combo) : "#FFD88A", 0.5 * Math.sin(PI * u)); }
      if (s.jeu === "vent" || T.jeu === "vent") { const c = s.phase === "vol" && attenduVol(s) && attenduVol(s).k === "x" ? attenduVol(s) : null, sens = c ? (c.cote ? -1 : 1) : vent; if (c) vent = sens; souffle = c && c.t - s.vol.t < 0.95 ? 1.2 : Math.max(0, souffle - dt); if (!calme && s.phase !== "jury") { const f = souffle > 0 ? 1 : 0.22; ctx.strokeStyle = "rgba(255,255,255," + 0.75 * f + ")"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < (souffle > 0 ? 20 : 7); i++) { const g = grains[i], x = ((g[0] * 460 + (sens || 1) * tv * (260 + 200 * g[2]) * (souffle > 0 ? 1.6 : 0.4)) % 460 + 460) % 460 - 50, y = 80 + g[1] * 520; ctx.moveTo(x, y); ctx.lineTo(x + (sens || 1) * 34 * g[2], y + 2 * Math.sin(tv * 3 + i)); } ctx.stroke(); } }
      for (const p of buee) if (p.t > 0) { const a = borne(1.7 - p.t, 0, 1) * 0.75; ell(ctx, p.x, p.y, p.r, p.r * 1.25, "rgba(200,238,255," + a * 0.5 + ")"); ctx.strokeStyle = "rgba(255,255,255," + a + ")"; ctx.lineWidth = 1.4; ctx.stroke(); rond(ctx, p.x - p.r * 0.3, p.y - p.r * 0.45, p.r * 0.25, "rgba(255,255,255," + a + ")"); }
      const g = (tv - gloire) / 2.6; if (clos && g < 1 && !calme) { lueur(ctx, 180, 260, 300, "#FFD88A", 0.45 * Math.sin(PI * g)); for (let i = 0; i < 46; i++) { const q = grains[i % 40], x = (q[0] * W + i * 37 + 20 * Math.sin(tv * 2 + i)) % W, y = 58 + ((q[1] + g * (0.7 + q[2] * 0.5)) % 1) * 300; ctx.fillStyle = PUBLIC[i % 8]; ctx.save(); ctx.translate(x, y); ctx.rotate(tv * 3 + i); ctx.fillRect(-3, -1.6, 6, 3.2); ctx.restore(); } }
    }
    function consignes() {
      if (VITE && (s.phase === "eau" || s.phase === "jury") && s.dernier && !clos) { const D = s.dernier; pastille(comment, 74, 15, D.pure ? "rgba(24,112,74,.95)" : "rgba(38,7,109,.9)"); if (D.gain) { texte(ctx, "+ " + mille(D.gain), 182, 112, 34, N); texte(ctx, "+ " + mille(D.gain), 180, 110, 34, D.pure ? VERT : C); } if (D.pure && s.plus <= REG.plusMax) pastille("+ " + REG.plusTemps + " s", 142, 13, "rgba(38,7,109,.9)", Y); }
    }
    const arret = boucle(() => {
      // Le temps réel, par petits pas fixes : sous 20 images par seconde, le jeu ne ralentit pas ; seul le décor s'allège.
      const t = performance.now(), dt = Math.min(0.3, Math.max(0, (t - avant) / 1000)); avant = t; lire(dt); if (!clos) { ech = ralenti(); pas(s, dt * ech); suivre(); }
      // Sous 27 images par seconde pendant deux secondes, le décor s'allège ; si cela ne suffit pas, l'image perd un peu de définition. Un appareil limité à 30 garde tout.
      if (maigre < 2) { lent = dt > 0.037 ? lent + dt : Math.max(0, lent - dt * 0.5); if (lent > (eco ? 1.2 : 2) && document.visibilityState !== "hidden") { lent = 0; if (!eco) { eco = true; eauA = im(120, 3); eauB = im(90, 4); } else { maigre++; if (cv.width > 420) { const l = Math.max(420, Math.round(cv.width * 0.76)); cv.width = l; cv.height = Math.round(l * H / W); ctx.setTransform(l / W, 0, 0, l / W, 0, 0); } } } } particules(Math.min(dt, 0.05) * (rejeu && rejeu.vit !== undefined ? borne(rejeu.vit, 0.3, 1.6) : 1)); dessiner(Math.min(dt, 0.1));
      if (s.fini && !clos) {
        clos = true; const st = Object.assign({}, s.stats, { tours: Math.floor(s.stats.tours) }), detail = (s.riv ? rang(s.place) + " sur 6 avec " : "") + mille(s.score) + " points" + (s.riv ? "" : " pour " + mille(T.obj)) + ", " + pl(st.pures, "entrée pure", "entrées pures") + " en " + st.plongeons + " plongeons ; " + aTravailler();
        minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: st }); }, 2100);
      }
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.plongeon = {
    stats: [{ cle: "plongeons", nom: "Plongeons" }, { cle: "pures", nom: "Entrées pures" }, { cle: "serie", nom: "Plus longue série pure", max: 1 }, { cle: "tours", nom: "Tours en l'air" }, { cle: "meilleur", nom: "Meilleur plongeon (points)", max: 1 }, { cle: "hauteur", nom: "Plus haut départ (m)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles,
    jouer,
    _coeur: { creer, pas, tour, tirer, suiteDe, attendu, utile, faire, choisir, passer, score, place, REG, NIVEAUX, DUR, PRIX, FIG, LISTES, dit },
  };
})();
