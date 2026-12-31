/* Le penalty du préparatoire, version salle d'arcade : dix rencontres, des gardiens à démasquer, des séances à élimination. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Le geste : poser le doigt et glisser pour viser, le cercle se resserre, lâcher pour frapper. Le ballon arrive dans le cercle : plus il est petit, plus le tir est sûr.
   Le cœur (tirs, gardiens, mur, séance, points) travaille en mètres et reste séparé du dessin : l'étalon outils/arcade/penalty-etalon.js le charge sous Node.
   L'image est une vraie perspective : terrain, cage, filet, gardien, mur et tribunes sont placés en mètres, puis projetés. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 600, PAS = 1 / 240;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Repère : x vers la droite, y vers le haut, z vers la cage. Cage de 7,4 m sur 3 m, ballon grossi (rayon RB) pour rester lisible sur téléphone.
  const LG = 3.7, HG = 3, RB = 0.24;
  // t1 : temps de resserrement du cercle ; r0 : rayon de départ ; enfle : élargissement après la fenêtre (m/s) ; disp : écart du tir, en part du rayon.
  // delai : temps accordé par l'arbitre ; mini : appui plus court ignoré ; gants : vitesse des gants en défense (m/s).
  const REG = { t1: 0.8, r0: 1.05, rmax: 1.15, enfle: 0.6, disp: 0.55, delai: 9, mini: 0.22, gants: 4.6, rGant: 0.3, rCorps: 0.27, frappe: 0.12, avant: 0.26, apres: 0.4, mou: 1.08 };
  // presque : marge autour du vert (s, avant et après) où le tir est rattrapé, bien placé mais plus lent (mou : durée du vol).
  // Primes de chaque geste, multipliées par le multiplicateur du moment (x1 à x4) ; score() les ramène ensuite à l'échelle commune.
  // Le but fait l'essentiel, le placement et le vert départagent : tout marqué vaut trois étoiles, tout marqué et bien placé quatre.
  const PTS = { but: 120, valeur: 24, lucarne: 28, filet: 10, parfait: 15, or: 18, arret: 100, nette: 25, cible: 120, horsCible: 15, suite: 45, pile: 6, varie: 6, feinte: 12, double: 14 };
  // Les tireurs au choix, à partir du niveau 8. fen : fenêtre verte ; T : durée du vol ; ruse : le gardien mord à toutes ses feintes.
  const EQUIPE = [{ nom: "Précise", mot: "vert plus long", fen: 1.5, T: 1 }, { nom: "Canon", mot: "tir plus vif", fen: 1, T: 0.8 }, { nom: "Rusée", mot: "feinte sûre", fen: 1.15, T: 1, ruse: 1 }];
  // Les zones de la cage : centre, demi-largeur, demi-hauteur, valeur quand elles s'allument, nom.
  const ZONES = { lg: [-2.95, 2.35, 0.75, 0.62, 3, "Lucarne"], ld: [2.95, 2.35, 0.75, 0.62, 3, "Lucarne"], bg: [-2.95, 0.58, 0.75, 0.58, 2, "Coin bas"], bd: [2.95, 0.58, 0.75, 0.58, 2, "Coin bas"], mi: [0, 1.45, 1.15, 1.45, 1, "Milieu"] };
  const dans = (k, x, y) => { const z = ZONES[k]; return Math.abs(x - z[0]) <= z[2] + 0.06 && Math.abs(y - z[1]) <= z[3] + 0.06; };
  const FANT = { l: 0.85, h: 2.2 }; // le gardien fantôme : demi-largeur et hauteur (m)
  // Les frappes. T : durée du vol à 11 m ; c : flèche de la cloche ; dev : ampleur de l'effet ; d : dispersion en plus (m).
  const TIRS = {
    tendu: { nom: "Tendu", T: 0.74, c: 0.22, dev: 0, d: 0 },
    gauche: { nom: "Enroulé", T: 0.9, c: 0.62, dev: -2.9, d: 0.04 },
    droite: { nom: "Enroulé", T: 0.9, c: 0.62, dev: 2.9, d: 0.04 },
    boulet: { nom: "Boulet", T: 0.58, c: 0.08, dev: 0, d: 0.42 },
    piquee: { nom: "Piquée", T: 1.12, c: 2.1, dev: 0, d: 0.06 },
  };
  // Les gardiens. reac : réaction (s) ; all : allonge, chemin du bassin au plus dans un plongeon (m) ; haut, bas : part de cette allonge selon la hauteur ;
  // lect : part du vol après laquelle il lit l'effet ; lis : part de l'effet devinée avant ; amp, w : balancement sur la ligne ; t : taille ; style : ce qui le trahit.
  const GARDIENS = {
    rodage: { nom: "Rodage", reac: 0.3, all: 0.75, haut: 0.7, bas: 1, lect: 0.62, lis: 0.5, amp: 0.45, w: 1.5, t: 1, mot: ["Il débute et arrive en retard.", "Visez loin de lui."] },
    pendule: { nom: "Pendule", reac: 0.2, all: 1.55, haut: 0.9, bas: 1, lect: 0.5, lis: 0.72, amp: 1.35, w: 1.5, t: 1, style: "pendule", mot: ["Il se balance d'un poteau à l'autre.", "Tirez du côté qu'il quitte."] },
    filtre: { nom: "Grand Filtre", reac: 0.18, all: 1.45, haut: 1, bas: 0.35, lect: 0.45, lis: 0.7, amp: 0.5, w: 1.3, t: 1.22, style: "filtre", mot: ["Immense, mais lent à se baisser.", "Rasez le sol."] },
    devin: { nom: "Devin", reac: 0.02, all: 1.9, haut: 1, bas: 1, lect: 0.45, lis: 0.7, amp: 0.25, w: 1.7, t: 1, style: "devin", mot: ["Il choisit son côté d'avance et se penche.", "Tirez de l'autre côté."] },
    palet: { nom: "Palet", reac: 0.15, all: 1.95, haut: 0.62, bas: 1, lect: 0.42, lis: 0.78, amp: 0.7, w: 2.3, t: 0.82, style: "palet", mot: ["Éclair au ras du sol, trop court en hauteur.", "Visez haut."] },
    miroir: { nom: "Miroir", reac: 0.17, all: 1.65, haut: 1, bas: 1, lect: 0.45, lis: 0.7, amp: 0.12, w: 2, t: 1.02, style: "miroir", mot: ["Il suit votre viseur avec un temps de retard.", "Visez d'un côté, finissez de l'autre."] },
    sortant: { nom: "Sortant", reac: 0.15, all: 1.2, haut: 0.85, bas: 1, lect: 0.4, lis: 0.75, amp: 0.4, w: 1.6, t: 1, avance: 3.6, style: "sortant", mot: ["Il avance pour boucher l'angle.", "Lobez-le d'une piquée."] },
  };
  const CHEF = ["pendule", "devin", "filtre", "miroir", "palet", "devin", "sortant"];
  // Les dix rencontres dessinées. mode : tirs (tirs, but), seance (cinq tirs chacun puis mort subite), chrono (secondes, cibles à toucher).
  // d : distance ; pos : place du ballon, tir après tir ; mur : flacons, saute ; vent : dérive maximale (m) ; lourd : le ballon retombe ; fen : durée de la fenêtre verte ;
  // rmin : plus petit cercle ; kv, kr : vitesse et réaction du gardien ; adv : tireurs d'en face (T : vol, feinte : part de regards menteurs).
  const T3 = ["tendu", "gauche", "droite"], T4 = [...T3, "boulet"], T5 = [...T4, "piquee"];
  // manche : tirs de chaque camp en séance ; doubles : rangs des tirs dont le ballon suivant part aussitôt ; equipe : on choisit son tireur ; neuf : fonction nouvelle pour le joueur.
  const DESSINES = [
    { titre: "L'échauffement", lieu: "pre", mode: "tirs", tirs: 6, but: 3, g: "rodage", types: T3, fen: 0.8, rmin: 0.12, neuf: "viser, enrouler" },
    { titre: "La cour des livraisons", bout: 0.76, nouveau: "La feinte : balayez d'un côté, frappez de l'autre", lieu: "cour", mode: "tirs", tirs: 8, but: 3, g: "pendule", types: T3, fen: 0.7, rmin: 0.12, kv: 0.72, neuf: "feinte" },
    { titre: "Le mur de flacons", bout: 0.66, nouveau: "Coup franc : l'effet contourne le mur", lieu: "stade", mode: "tirs", tirs: 8, but: 3, g: "rodage", d: 16.5, pos: [-3.5, 3.5, 0, 4.5, -4.5, 2, -2, 0], mur: 3, types: T3, fen: 0.65, rmin: 0.12, kv: 1.7, neuf: "coup franc" },
    { titre: "Orage sur le Grand Filtre", bout: 0.47, nouveau: "Visez les panneaux : x3 en lucarne, x2 au ras du sol", lieu: "pluie", mode: "tirs", tirs: 9, but: 10, idee: "zones", g: "filtre", types: T4, fen: 0.6, rmin: 0.13, kv: 1.3, neuf: "boulet" },
    { titre: "Le quart de finale", nouveau: "Séance : tirez, puis gardez la cage avec vos gants", lieu: "nuit", mode: "seance", manche: 5, g: "devin", types: T4, fen: 0.55, rmin: 0.13, adv: { T: 0.74, feinte: 0, nom: "Stérilisation" }, neuf: "arrêts" },
    { titre: "L'heure dorée", bout: 0.54, coeurs: 0.9, nouveau: "La piquée, et le ballon d'or : cinq secondes pour doubler", lieu: "plage", mode: "tirs", tirs: 10, but: 10, idee: "or", g: "palet", types: T5, fen: 0.5, rmin: 0.14, kv: 1.03, neuf: "piquée" },
    { titre: "La salle blanche", nouveau: "Contre la montre : touchez les cibles mobiles", lieu: "salle", mode: "chrono", temps: 66, but: 15, g: "miroir", types: T5, fen: 0.5, rmin: 0.14, kv: 0.05, al: 0.15, neuf: "contre la montre" },
    { titre: "La demi-finale des neiges", nouveau: "Choisissez votre tireur. Et le viseur glisse !", lieu: "neige", mode: "seance", manche: 7, g: "pendule", glisse: 1, equipe: 1, types: T5, fen: 0.45, rmin: 0.14, kv: 1.15, kr: 0.85, adv: { T: 1, feinte: 0, nom: "Radiopharmacie" }, neuf: "choix du tireur" },
    { titre: "Le fantôme de la brume", nouveau: "Le doublé : deux ballons coup sur coup. Et un fantôme", lieu: "brume", mode: "tirs", tirs: 16, but: 8, idee: "fantome", g: "sortant", equipe: 1, doubles: [2, 6, 10, 13], types: T5, fen: 0.42, rmin: 0.15, neuf: "doublé" },
    { titre: "La finale", nouveau: "L'automate-chef change de méthode, ses tireurs mentent", lieu: "finale", mode: "seance", manche: 8, g: "chef", equipe: 1, types: T5, fen: 0.4, rmin: 0.15, kv: 1.35, adv: { T: 0.82, feinte: 0.35, nom: "Automate" }, neuf: "tireurs qui mentent" },
  ];
  // Après la finale : la tournée. Les lieux reviennent avec un autre gardien, un mur qui saute, du vent, et tout durcit doucement.
  const TOURNEE = [
    { titre: "Tournée : l'ordonnance", nouveau: "Marquez dans l'ordre annoncé : 1, 2, 3, gros bonus", lieu: "nuit", mode: "tirs", tirs: 18, but: 9, idee: "suite", g: "pendule", equipe: 1, kv: 0.72, neuf: "ordre imposé" },
    { titre: "Tournée : la grande marée", nouveau: "Zones allumées et vent : corrigez avant de lâcher", lieu: "plage", mode: "tirs", tirs: 18, but: 9, idee: "zones", g: "miroir", equipe: 1, doubles: [3, 8, 11, 15], vent: 1.5, neuf: "vent" },
    { titre: "Tournée : le bloc blanc", lieu: "salle", mode: "chrono", temps: 70, but: 12, g: "filtre", kv: 0.1, al: 0.75},
    { titre: "Tournée : la belle", lieu: "finale", mode: "seance", manche: 9, g: "chef", equipe: 1, adv: { T: 0.82, feinte: 0.45, nom: "Reste du monde" } },
    { titre: "Tournée : gadoue et mur", nouveau: "Le mur saute à la frappe : un tir rasant passe dessous", lieu: "pluie", mode: "tirs", tirs: 18, but: 9, g: "pendule", kv: 0.58, d: 16.5, pos: [-4, 4, 0, -2, 2, -4.5, 4.5, 0], mur: 4, saute: 1, equipe: 1, neuf: "tir rasant" },
    { titre: "Tournée : la patinoire", lieu: "neige", mode: "seance", manche: 9, g: "filtre", glisse: 1, equipe: 1, adv: { T: 0.82, feinte: 0.5, nom: "Chambre froide" } },
  ];
  // Le barème, fois le coefficient : 1 000 quand l'objectif est atteint (environ un tir sur deux), puis les gestes. Repère : marquer à chaque tir, sans lucarne ni vert,
  // vaut PLEIN de plus, donc la troisième étoile (2 000). SANS : prime du vrai sans-faute (aucun raté, tout au vert, tout bien placé, tout arrêté ; dès le niveau 2, trois lâchers sur quatre au cœur doré, neuf sur dix si `coeurs` le dit).
  const PLEIN = 1040, SANS = 100, serieDe = k => { let q = 0; for (let i = 0; i < k; i++) q += Math.min(4, 1 + i / 2); return q; };
  function tour(n) {
    const k = Math.max(0, n - DESSINES.length), b = n < DESSINES.length ? DESSINES[n] : TOURNEE[k % TOURNEE.length], L = Object.assign({ d: 11, mur: 0, vent: 0, lourd: 0, kv: 1, kr: 1, types: T5, fen: 0.38, rmin: 0.15 }, b);
    if (n >= DESSINES.length) { const x = 1 - Math.exp(-(k + 1) / 9); L.kv *= 1 + 0.3 * x; L.kr *= 1 - 0.3 * x; L.fen -= 0.14 * x; L.rmin += 0.07 * x; if (L.adv) L.adv = Object.assign({}, L.adv, { T: L.adv.T - 0.16 * x }); if (k >= TOURNEE.length) { delete L.nouveau; L.titre += " (" + (Math.floor(k / TOURNEE.length) + 1) + ")"; if (L.mode === "tirs") L.but = L.idee ? L.but + 1 : Math.min(L.tirs - 1, L.but + 1); } }
    L.coef = 1 + n / 2; L.n = n; L.ref = PTS.but * serieDe(L.mode === "seance" ? Math.round(L.manche * 1.7) : L.mode === "chrono" ? Math.round(L.temps * 0.37) : L.tirs);
    L.objectif = L.mode === "seance" ? "Gagner la séance : " + ["cinq", "six", "sept", "huit", "neuf"][L.manche - 5] + " tirs chacun, puis au premier écart" : L.mode === "chrono" ? "Toucher " + L.but + " cibles en " + L.temps + " secondes" : (L.idee ? "Réunir " + L.but + " doses en " : "Marquer " + L.but + " buts en ") + L.tirs + " tirs";
    return L;
  }
  // Même épreuve pour tous : numéro du tirage par niveau, médian en difficulté (outils/arcade/equite.js) ; 0 au-delà.
  const TIRAGES = [0, 0, 15, 13, 13, 15, 0, 7, 0, 10, 12, 7];
  const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // h : l'épreuve (vent, zones, suites, cibles, ballon et étiquette d'or), la même pour tous, tir par tir ; r : le gardien, le tireur d'en face et l'écart d'un lâcher imprécis, au hasard : une séance ne s'apprend pas par cœur.
  function creer(n, graine, memoire, elan, reac) {
    const G0 = graine || 20261224, parcours = i => hasard(G0 + 104729 * i | 0);
    const L = tour(n), s = { n, L, h: parcours(0), r: hasard((reac || G0) ^ 0x5bd1e995), parcours, total: 0, verse: 0, obj: false, luc: [0, 0], cotes: [], vus: [], eq: L.equipe ? { r: [0, 1, 2].map(k => Math.ceil(((L.manche || L.tirs) - k) / 3)), q: 0 } : null, doublet: null, feinte: null, fe: null, mefie: false, acquis: false, gain: 0, fautes: 0, t: 0, acc: 0, i: 0, phase: "place", tp: 0, tenu: -1, vx: 0, vy: 1.3, ix: 0, iy: 0, type: "tendu", tir: null, g: null, b: null, issues: [], eux: [], buts: 0, lucarnes: 0, parfaits: 0, serie: 0, serieMax: 0, arrets: 0, cibles: 0, primes: 0, pts: 0, haut: 0, mult: elan ? 1.5 : 1, multMax: elan ? 1.5 : 1, zones: null, fant: null, dor: null, seq: null, si: 0,
      restant: L.temps || 0, rab: 0, or: null, cible: null, mur: null, vent: 0, bx: 0, adv: null, gants: null, evt: [], fini: false, reussi: false, secours: memoire && memoire.secours || 0, prime: memoire && memoire.prime || 0, secouru: 0, dit: [] };
    placer(s); return s;
  }
  // Le départ d'un tir : ballon posé, gardien en place, mur, vent, cible.
  function placer(s) {
    const L = s.L, i = s.i, avant = s.g; s.h = s.parcours(i); s.phase = "place"; s.tp = 0; s.tenu = -1; s.feinte = s.fe = null; s.tir = null; s.adv = null; s.gants = null; s.ix = s.iy = 0; s.dit = [];
    s.bx = L.pos ? L.pos[i % L.pos.length] : 0; s.vx = 0; s.vy = 1.3; s.b = { x: s.bx, y: RB, z: 0, vx: 0, vy: 0, vz: 0 };
    const nom = L.g === "chef" ? CHEF[(i + (s.n > 9 ? s.n : 0)) % CHEF.length] : L.g, q = GARDIENS[nom], cote = s.bx ? Math.sign(s.bx) : i % 2 ? 1 : -1;
    const base = L.mur ? cote * 0.75 : 0; s.g = avant ? Object.assign({}, avant, { nom, q, base, releve: 0 }) : { nom, q, base, x: base, v: 0, hx: base, hy: 1.35, x0: base, z: L.d - 0.25 - (q.avance || 0), pat: s.r() * 6.28, pen: 0, choix: 0, tc: 0, mode: "garde", te: 9, du: 0, de: null, t: s.r() * 6, ph: 0, tens: 0, pl: null }; s.g.vite = L.mode === "chrono" || L.doubles && L.doubles.includes(i - 1) ? 0.5 : 1;
    // Il apprend : deux tirs de suite du même côté, et il s'y décale. L'autre côté s'ouvre d'autant.
    s.g.appris = 0; if (!L.mur && L.mode !== "chrono") { const k = s.cotes, c = k[k.length - 1]; let m = 0; while (m < k.length && c && k[k.length - 1 - m] === c) m++; if (m > 1) { s.g.appris = c; s.g.base += c * Math.min(0.9, 0.45 * (m - 1)); if (m === 2) s.evt.push("appris"); } }
    // Le doublé : le second ballon part pendant qu'il se relève, là où il a plongé.
    s.doublet = L.doubles && L.doubles.includes(i - 1) ? { but: s.issues[i - 1] === "but" } : null; if (s.doublet && s.doublet.but) s.evt.push("double");
    if (L.vent) { const f = 0.45 + 0.55 * s.h(); s.vent = L.vent * f * (s.h() < 0.5 ? -1 : 1); }
    if (L.mur) { const zm = L.d * 0.5, vise = -cote * 1.5, xm = mel(s.bx, vise, 0.5); s.mur = { z: zm, h: 1.8, x: Array.from({ length: L.mur }, (_, k) => xm + (k - (L.mur - 1) / 2) * 0.62), j: 0 }; }
    // L'idée du niveau : zones allumées, ballon d'or, gardien fantôme, suite à marquer dans l'ordre.
    if (L.idee === "zones") allumer(s);
    if (L.idee === "or") s.dor = [1, 3, 4, 6, 7].includes(i % 8) ? { debut: 0.7 + 0.8 * s.h(), reste: 5, on: false } : null;
    if (L.idee === "fantome") { const av = s.fant, v = ["lg", "ld", "bg", "bd"].filter(k => !av || k !== av.vert); s.fant = { p: av ? av.p : s.h() * 6.28, x: av ? av.x : 0, w: 0.95 + 0.25 * s.h(), vert: v[Math.floor(s.h() * v.length)] }; }
    if (L.idee === "suite" && (!s.seq || s.si > 2)) enchainer(s);
    if (s.eq) { const R0 = s.eq.r; if (R0.every(x => x <= 0)) s.eq.r = [1, 1, 1]; if (!(s.eq.r[s.eq.q] > 0)) s.eq.q = s.eq.r.indexOf(Math.max(...s.eq.r)); }
    s.or = L.mode !== "chrono" && !L.idee && s.n > 0 && (i > 1 && i % 2 === 0) ? { x: (s.h() < 0.5 ? -1 : 1) * 3.05, y: s.h() < 0.6 ? 2.4 : 0.55, r: 0.55 } : null;
    if (L.mode === "chrono" && !s.cible) nouvelleCible(s);
  }
  function nouvelleCible(s) { s.h = s.parcours(200 + s.cibles); const c = s.cible ? -Math.sign(s.cible.x || 1) : 1; s.cible = { cx: c * (2 + 0.6 * s.h()), y: 0.7 + 1.6 * s.h(), r: 0.62, amp: 0.3 + 0.35 * s.h(), w: 0.8 + 0.6 * s.h(), p: s.h() * 6.28, x: 0 }; s.cible.x = s.cible.cx + s.cible.amp * Math.sin(s.cible.p); }
  // Deux zones s'allument, jamais deux fois de suite la même paire : une lucarne et un coin bas, plus rarement deux lucarnes.
  function allumer(s) { const av = s.zones ? s.zones.k.join() : ""; let k; do { const a = s.h() < 0.5 ? "lg" : "ld"; k = [a, s.h() < 0.8 ? (s.h() < 0.5 ? "bg" : "bd") : a === "lg" ? "ld" : "lg"]; } while (k.join() === av); s.zones = { k, t: 3 }; }
  function enchainer(s) { const S = [["lg", "bd", "mi"], ["ld", "bg", "mi"], ["bg", "ld", "bd"], ["mi", "lg", "bd"], ["bd", "lg", "ld"]], a = s.seq && s.seq.join(); do s.seq = S[Math.floor(s.h() * S.length)]; while (s.seq.join() === a); s.si = 0; }
  // La fenêtre verte du moment : le boulet la raccourcit, une tireuse précise l'allonge. Son cœur doré paie un peu plus.
  const tireuse = s => s.eq && !s.adv ? EQUIPE[s.eq.q] : null, fen = s => s.L.fen * (s.type === "boulet" ? 0.62 : 1) * (tireuse(s) ? tireuse(s).fen : 1), coeurVert = s => { const m = REG.t1 + fen(s) * 0.42, d = Math.min(0.085, fen(s) * 0.2); return [m - d, m + d]; };
  const rayon = (s, h) => { const L = s.L, t1 = REG.t1, F = fen(s); return h < 0 ? REG.r0 : h < t1 ? mel(REG.r0, L.rmin, doux(h / t1)) : h < t1 + F ? L.rmin : Math.min(REG.rmax, L.rmin + (h - t1 - F) * REG.enfle); };
  const parfait = (s, h) => h >= REG.t1 * 0.93 && h <= REG.t1 + fen(s);
  // Le lâcher : 2 parfait (vert), 1 presque (rattrapé en tir plus lent), 0 trop tôt ou trop tard.
  const qualite = (s, h) => parfait(s, h) ? 2 : h >= REG.t1 * 0.93 - REG.avant && h <= REG.t1 + fen(s) + REG.apres ? 1 : 0;
  function presser(s) { if (s.phase !== "vise" || s.tenu >= 0) return false; s.tenu = 0; return true; }
  function lacher(s) {
    if (s.phase !== "vise" || s.tenu < 0) return false;
    if (s.tenu < REG.mini) { s.tenu = -1; return false; } const dit = annonce(s), vise = s.cible && cibleA(s, parfait(s, s.tenu));
    const h = s.tenu, ql = qualite(s, h), r = ql === 1 ? Math.min(rayon(s, h), s.L.rmin + 0.12) : rayon(s, h), ty = TIRS[s.type], g = () => ql === 2 ? 0 : (s.r() + s.r() + s.r() - 1.5) * 1.15; // au vert, le ballon va où l'on vise
     let dx = g(), dy = g(); const m = Math.hypot(dx, dy); if (m > 1.6) { dx *= 1.6 / m; dy *= 1.6 / m; }
    lancer(s, s.vx + dx * (r * REG.disp + ty.d), Math.max(0.05, s.vy + dy * (r * REG.disp + ty.d)), s.type, ql === 2); const v = s.tir, co = coeurVert(s), T0 = tireuse(s); v.pile = h >= co[0] && h <= co[1]; v.feinte = s.feinte && s.feinte.mord && s.tp - s.feinte.t < 1.3 && Math.sign(v.X) === -s.feinte.cote ? s.feinte.cote : 0; if (s.feinte) s.mefie = !(T0 && T0.ruse); else s.mefie = false; if (T0) { v.T *= T0.T; s.eq.r[s.eq.q]--; } v.ql = ql; v.tot = h < REG.t1; if (ql === 1) v.T *= REG.mou; v.dore = !!(s.dor && s.dor.on); v.annonce = ql === 2 && !dit.non ? dit.tot : -1; if (vise) v.vise = vise; v.fort = decisif(s); s.evt.push("frappe"); return true;
  }
  function annuler(s) { if (s.phase === "vise") s.tenu = -1; }
  function lancer(s, X, Yc, type, parf) {
    const L = s.L, ty = TIRS[type], T = ty.T * Math.pow(L.d / 11, 0.55) * (parf ? 0.94 : 1) * (L.lourd && Yc < 0.6 ? 0.9 : 1);
    s.tir = { X, Y: Yc, type, parf, T, t: 0, XA: X + s.vent, YA: Math.max(RB, Yc - L.lourd * (Yc > 0.6 ? 1 : 0)), dev: ty.dev, c: ty.c * (L.d > 14 && type !== "boulet" ? 1.25 : 1), issue: "" };
    s.phase = "frappe"; s.tp = 0; s.tenu = -1;
  }
  // La place du ballon à la part u de son vol : tir droit, effet, vent, cloche, poids de la pluie.
  function place(s, v, u) { const L = s.L; return { x: s.bx + (v.X - s.bx) * u + v.dev * (u * u - u) + s.vent * u * u, y: Math.max(RB, RB + (v.Y - RB) * u + 4 * v.c * u * (1 - u) - (v.Y > 0.6 ? L.lourd : 0) * u * u), z: L.d * u }; }
  /* --- Le gardien : un corps qui a une masse. Il va et vient à petits pas chassés, prend appui, plonge en arc, tombe, roule, se relève et revient en marchant. --- */
  // Sur la ligne : vitesse et accélération au plus (m/s, m/s²) ; plongeon : vitesse au plus du bassin, durée de l'appui et de la détente (s).
  const LIGNE = { v: 2.25, a: 4.8 }, PLONGE = { v: 4.7, appui: 0.13, vol: 0.5 }, OS = { tronc: 0.5, bras: 0.31, avant: 0.3, cuisse: 0.46, jambe: 0.46 }, ATT = OS.tronc + OS.bras + OS.avant;
  const pt = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u)], melC = (a, b, u) => ({ b: pt(a.b, b.b, u), an: mel(a.an, b.an, u), mg: pt(a.mg, b.mg, u), md: pt(a.md, b.md, u), pg: pt(a.pg, b.pg, u), pd: pt(a.pd, b.pd, u) });
  // Les points qui commandent le corps (bassin, inclinaison du tronc, mains, pieds), en mètres, x compté depuis g.x.
  function posture(g) {
    const k = g.q.t, m = g.mode, c = g.pl ? g.pl.c : 1, pied = (dec, haut) => { const u = (g.ph + dec) % 1, A = 0.085, s = Math.sign(g.v) || 1; return u < 0.5 ? [s * (A - 4 * A * u), 0.04] : [s * (4 * A * (u - 0.5) - A), 0.04 + haut * Math.sin(2 * Math.PI * (u - 0.5))]; };
    if (m === "sol") { const u = doux(g.te / (0.42 * g.vite)); return { b: [0, 0.24 * k], an: c * mel(1.62, 1.2, u), mg: [c * mel(0.95, 0.5, u) - 0.06, 0.2], md: [c * mel(1, 0.62, u), 0.3], pg: [-c * mel(0.75, 0.22, u), mel(0.12, 0.1, u)], pd: [-c * mel(0.6, 0.05, u), mel(0.3, 0.2, u)] }; }
    if (m === "genou") return { b: [0, 0.5 * k], an: c * 0.5, mg: c > 0 ? [0.1, 0.62 * k] : [-0.5, 0.1], md: c > 0 ? [0.5, 0.1] : [-0.1, 0.62 * k], pg: [-0.3, 0.05], pd: [0.3, 0.05] };
    const r = Math.sin(g.t * 2.5), bal = Math.sin(g.t * 3.4), w = Math.min(1, Math.abs(g.v) / 0.9), a = pied(0, 0.09 * w + 0.02), b = pied(0.5, 0.09 * w + 0.02), saut = 0.035 * w * Math.abs(Math.sin(g.ph * 6.283));
    if (m === "marche") return { b: [0, (0.87 + 0.012 * r) * k + saut * 0.5], an: g.v * 0.05, mg: [-0.38 * k + 0.08 * bal, (0.83 + 0.07 * bal) * k], md: [0.38 * k + 0.08 * bal, (0.83 - 0.07 * bal) * k], pg: [-0.17 + a[0], a[1] * 1.3], pd: [0.17 + b[0], b[1] * 1.3] };
    const T = g.tens; return { b: [0.035 * bal, (0.79 + 0.022 * r - 0.12 * T) * k + saut], an: g.pen * 0.24 + g.v * 0.05, mg: [-0.57 * k + 0.05 * bal + g.pen * 0.12, (1.06 + 0.07 * r + 0.05 * bal - 0.08 * T) * k], md: [0.57 * k + 0.05 * bal + g.pen * 0.12, (1.06 + 0.07 * r - 0.05 * bal - 0.08 * T) * k], pg: [-0.35 + a[0], a[1] + 0.025 * Math.max(0, bal)], pd: [0.35 + b[0], b[1] + 0.025 * Math.max(0, -bal)] };
  }
  // Le plongeon. Appui : il se tasse et pousse sur la jambe opposée ; détente : le bassin part, le corps s'étire vers le ballon ; chute, puis glissade.
  function envol(g) {
    const p = g.pl, D = p.de, u = g.te, k = g.q.t, tc = p.ta + p.tv, x = g.x - p.x0, e = u - tc, tombe = p.B > 0.3 || p.yH < 0.55, sol = 0.24 * k;
    const y = u < p.ta ? mel(D.b[1], p.yb, doux(u / p.ta)) : u < tc ? mel(p.yb, p.yH, Math.sin(Math.PI / 2 * (u - p.ta) / p.tv)) : tombe ? Math.max(sol, p.yH - 4.9 * e * e) : mel(p.yH, 0.8 * k, doux(e / 0.35)), sec = Math.sqrt(Math.max(0.01, (p.yH - sol) / 4.9));
    const an = u < tc ? mel(D.an, p.phi, doux(u / tc)) : tombe ? mel(p.phi, p.c * 1.62, doux(e / Math.max(0.2, sec))) : mel(p.phi, 0, doux(e / 0.35)), ax = Math.sin(an), ay = Math.cos(an);
    // Les mains : de la garde vers le ballon, puis elles retombent avec le corps.
    const cor = p.cor ? p.cor * doux((u - p.tcor) / 0.2) : 0, v = doux((u - p.ta * 0.35) / (tc - p.ta * 0.35)), main = (d, s) => { const but = [p.R[0] - p.x0 + cor + s * 0.09 * ay, p.R[1] - s * 0.09 * ax], a = pt(d, [but[0] - (u < tc ? x : p.B * p.c), but[1]], v); if (e <= 0) return a; const f = doux(e / Math.max(0.24, sec * 1.05)), fin = tombe ? [p.c * 0.98 + (s > 0 ? 0.03 : -0.03), 0.25 + s * p.c * 0.05] : [s * 0.6, 1.15 * k]; return pt(a, fin, f); };
    const lon = 0.86 * k, traine = [-ax * lon - ay * 0.05, y - ay * lon + 0.02], plie = [-ax * lon * 0.62 + p.c * 0.16 * ay, y - ay * lon * 0.62], w = doux((u - p.ta) / Math.max(0.12, p.tv * 0.55)), av = p.c > 0 ? D.pd : D.pg, ar = p.c > 0 ? D.pg : D.pd, bas = q => [q[0], Math.max(0.05, q[1])], reste = tombe ? 1 : p.yH > 1 * k ? 0.6 * (e > 0 ? 1 - doux(e / 0.3) : 1) : 0;
    const A = bas(pt([av[0] - (u < p.ta ? x : p.xa) , av[1]], plie, w * reste)), R0 = bas(pt([ar[0] - (u < p.ta ? x : mel(p.xa, x, doux((u - p.ta) / 0.1))), ar[1]], traine, w * reste)); if (!tombe && reste < 1) { A[0] += p.xa - 0; }
    return { b: [0, y], an, mg: main(D.mg, -1), md: main(D.md, 1), pg: p.c > 0 ? R0 : A, pd: p.c > 0 ? A : R0 };
  }
  const controles = g => { const q = g.mode === "plonge" ? envol(g) : posture(g); return g.de && g.te < g.du ? melC(g.de, q, doux(g.te / g.du)) : q; };
  const passer = (g, mode, du) => { const de = controles(g); g.de = de; g.mode = mode; g.te = 0; g.du = du; };
  // Le squelette : les os gardent leur longueur, coudes et genoux se plient pour atteindre mains et pieds.
  function articuler(A, B, a, b, cote) { let dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-6; const l = Math.min(d, (a + b) * 0.999); dx /= d; dy /= d; const p = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - p * p)); return [[A[0] + dx * p - dy * h * cote, A[1] + dy * p + dx * h * cote], [A[0] + dx * l, A[1] + dy * l]]; }
  function squelette(g) {
    const q = controles(g), k = g.q.t, B = [g.x + q.b[0], q.b[1]], ax = Math.sin(q.an), ay = Math.cos(q.an), S = [B[0] + ax * OS.tronc * k, B[1] + ay * OS.tronc * k], abs = p => [g.x + p[0], p[1]], e = 0.25 * k, h = 0.12 * k;
    const eg = [S[0] - ay * e, S[1] + ax * e], ed = [S[0] + ay * e, S[1] - ax * e], G = articuler(eg, abs(q.mg), OS.bras * k * 1.04, OS.avant * k * 1.04, -1), D = articuler(ed, abs(q.md), OS.bras * k * 1.04, OS.avant * k * 1.04, 1), P = articuler([B[0] - ay * h, B[1] + ax * h], abs(q.pg), OS.cuisse * k, OS.jambe * k, -1), Q = articuler([B[0] + ay * h, B[1] - ax * h], abs(q.pd), OS.cuisse * k, OS.jambe * k, 1);
    return { t: [S[0] + ax * 0.27 * k, S[1] + ay * 0.27 * k], eg, ed, b: B, cg: G[0], mg: G[1], cd: D[0], md: D[1], gg: P[0], pg: P[1], gd: Q[0], pd: Q[1] };
  }
  // Se déplacer sur la ligne : on vise une place et une allure, l'accélération reste humaine.
  function glisser(g, but, allure, vm, am, dt) { const vd = borne(allure + (but - g.x) * 4.5, -vm, vm), a = borne((vd - g.v) * 10, -am, am); g.v += a * dt; g.x += g.v * dt; g.ph = (g.ph + Math.abs(g.v) * dt / 0.34) % 1; }
  // En garde : chacun se trahit à sa manière.
  function guetter(s, dt) {
    const g = s.g, q = g.q; let but = g.base, allure = 0, pen = 0; g.pat += q.w * dt;
    if (s.phase === "frappe" || s.phase === "vol") { but = g.x + g.v * 0.12; pen = g.pen; }
    else if (s.feinte && s.feinte.mord && s.tp - s.feinte.t < 1.3) { but = g.base + s.feinte.cote * 1.25; pen = s.feinte.cote; }
    else if (q.style === "miroir") { but = borne(s.vx * 0.4, -1.4, 1.4) * Math.min(1, 0.15 + s.L.kv) + q.amp * Math.sin(g.pat); pen = borne(but - g.x, -0.7, 0.7); }
    else {
      if (q.style === "devin") { g.tc -= dt; if (g.tc <= 0) { g.choix = g.choix ? (s.r() < 0.72 ? -g.choix : g.choix) : s.r() < 0.5 ? -1 : 1; g.tc = 1.3 + 0.9 * s.r() - (s.n > 6 ? 0.3 : 0); } pen = g.choix; but += g.choix * 0.35; }
      but += q.amp * Math.sin(g.pat); allure = q.amp * q.w * Math.cos(g.pat); if (q.style !== "devin") pen = q.style === "pendule" ? 0.7 * Math.cos(g.pat) : 0.15 * Math.cos(g.pat);
    }
    g.pen += (pen - g.pen) * Math.min(1, 6 * dt); glisser(g, but, allure, LIGNE.v, LIGNE.a, dt); g.x0 = g.x;
  }
  // La vie du corps d'une image à l'autre, quelle que soit la phase du jeu.
  function vivre(s, dt) {
    const g = s.g; if (!g) return; g.t += dt; g.te += dt; const p = g.pl, tir = s.phase === "frappe" || s.phase === "vol"; g.tens += ((tir && g.mode === "garde" ? 1 : 0) - g.tens) * Math.min(1, 14 * dt);
    if (g.mode === "garde") guetter(s, dt);
    else if (g.mode === "plonge") {
      const u = g.te, tc = p.ta + p.tv, vb = p.c * p.vb; // bassin : élan du pas chassé rendu pendant l'appui, puis vitesse de détente, puis glissade freinée
      const v = u < p.ta ? mel(p.v0, vb, doux(u / p.ta)) : u < tc ? vb : vb * Math.pow(Math.max(0, 1 - (u - tc) / 0.42), 1.6); g.v = v; g.x += v * dt; if (u < p.ta) p.xa = g.x - p.x0;
      if (!p.cor && s.phase === "vol" && s.tir.t >= g.q.lect * s.tir.T) { p.tcor = u; p.cor = borne(place(s, s.tir, g.z / s.L.d).x - p.vise, -0.6, 0.6) || 1e-6; }
      if (u > tc + 0.42) { g.v = 0; if (p.B > 0.3 || p.yH < 0.55) passer(g, "sol", 0.12); else passer(g, "garde", 0.3); }
    } else if (g.mode === "sol") { g.v = 0; if (g.te > 0.42 * g.vite) passer(g, "genou", 0.3 * g.vite); }
    else if (g.mode === "genou") { if (g.te > 0.32 * g.vite) passer(g, "marche", 0.38 * g.vite); }
    else { glisser(g, g.base, 0, g.vite < 1 ? 2.2 : 1.7, 4.5, dt); g.pen *= 1 - Math.min(1, 6 * dt); if (Math.abs(g.x - g.base) < 0.3 && g.te > 0.3 * g.vite || tir) { const c = Math.cos(g.pat); g.pat = c >= 0 ? 0 : Math.PI; passer(g, "garde", 0.35); } }
    const D = g.mode === "plonge" ? controles(g) : null; if (D) { g.hx = g.x + (D.mg[0] + D.md[0]) / 2; g.hy = (D.mg[1] + D.md[1]) / 2; } else { g.hx = g.x; g.hy = 1.2 * g.q.t; }
  }
  // La décision : une seule, au dernier moment utile. Ce qu'il a lu du tir et son allonge font sa force, pas une vitesse de glisse.
  function plonger(s) {
    const g = s.g, q = g.q, v = s.tir, L = s.L; if (g.mode !== "garde") return; const uk = g.z / L.d, tk = uk * v.T, reste = tk - v.t; let reac = q.reac * L.kr;
    const lu = v.t >= q.lect * v.T, vrai = place(s, v, uk), vu = q.style === "devin" ? { x: g.x + g.choix * 2.7, y: mel(1.1, vrai.y, 0.65) } : lu ? vrai : { x: s.bx + (v.X - v.dev * (1 - q.lis) - s.bx) * uk, y: v.type === "piquee" ? mel(1.9, vrai.y, 0.4) : vrai.y };
    if (q.style === "pendule") reac += Math.sign(vu.x - g.x) === Math.sign(g.v) || Math.abs(vu.x - g.x) < 0.5 ? -0.03 : 0.16; if (v.feinte && Math.sign(vu.x - g.x) !== v.feinte) reac += 0.16;
    if (v.t < reac || q.style !== "devin" && !lu && reste > PLONGE.appui + PLONGE.vol) return;
    const k = q.t, bx = vu.x, by = borne(vu.y, 0.2, 2.75), c = Math.sign(bx - g.x) || 1, d = Math.abs(bx - g.x), l = ATT * k, vert = by > 1.7 ? q.haut : by < 0.95 ? q.bas : (q.haut + q.bas) / 2, ta = PLONGE.appui, tv = borne(reste - ta, 0.2, PLONGE.vol);
    const yH = borne(by * 0.55 + 0.14, 0.3 * k, 1.3 * Math.sqrt(k)), dy = by - yH, B = Math.min(Math.max(0, d - Math.sqrt(Math.max(0, l * l - dy * dy)) * 0.98), q.all * mel(1, L.kv, 0.6) * (L.al || 1) * vert, PLONGE.v * (ta / 2 + tv)), H = [g.x + c * B, yH], e = Math.hypot(bx - H[0], by - yH) || 1, m = Math.min(1, l / e), R = [H[0] + (bx - H[0]) * m, yH + dy * m];
    const de = controles(g); g.mode = "plonge"; g.te = 0; g.de = null; g.pl = { c, x0: g.x, v0: g.v, ta, tv, B, vb: B / (ta / 2 + tv), yH, yb: 0.6 * k, R, vise: bx, phi: Math.atan2(R[0] - H[0], Math.max(0.05, R[1] - yH)) * (B > 0.1 ? 1 : 0.6), de, xa: 0, cor: 0, tcor: 0 };
  }
  // Ce qui arrête le ballon, c'est le corps dessiné : tronc, bras, gants, jambes.
  const segment = (A, B, x, y) => { const vx = B[0] - A[0], vy = B[1] - A[1], u = borne(((x - A[0]) * vx + (y - A[1]) * vy) / Math.max(1e-6, vx * vx + vy * vy), 0, 1); return Math.hypot(x - A[0] - vx * u, y - A[1] - vy * u); };
  function intercepte(g, x, y) { const J = squelette(g), S = pt(J.eg, J.ed, 0.5), b = RB * 0.8; return segment(J.b, S, x, y) < b + 0.25 || segment(S, J.t, x, y) < b + 0.17 || Math.hypot(x - J.mg[0], y - J.mg[1]) < b + 0.24 || Math.hypot(x - J.md[0], y - J.md[1]) < b + 0.24 || [[J.eg, J.cg], [J.cg, J.mg], [J.ed, J.cd], [J.cd, J.md], [J.b, J.gg], [J.gg, J.pg], [J.b, J.gd], [J.gd, J.pd]].some(q => segment(q[0], q[1], x, y) < b + 0.09); }
  // Nos gants en défense : un segment des pieds aux mains. Debout il est vertical, couché il s'allonge.
  const pieds = g => { const dx = g.hx - g.x0; return { x: g.x0 + dx * 0.42, y: 0.12 + Math.min(0.55, Math.abs(dx) * 0.16) * borne(g.hy / 1.3, 0.2, 1.4) }; };
  function touche(g, x, y, t) { const f = pieds(g), ht = g.hy + (Math.abs(g.hx - g.x0) < 0.5 ? 0.45 * (t || 1) : 0), vx = g.hx - f.x, vy = ht - f.y, u = borne(((x - f.x) * vx + (y - f.y) * vy) / Math.max(1e-6, vx * vx + vy * vy), 0, 1), d = Math.hypot(x - f.x - vx * u, y - f.y - vy * u); return d < RB * 0.8 + REG.rCorps || Math.hypot(x - g.hx, y - g.hy) < RB * 0.8 + REG.rGant; }
  function juger(s) {
    const v = s.tir, x = v.XA, y = v.YA, ax = Math.abs(x);
    if (ax > LG + 0.3 || y > HG + 0.3) return ax > LG + 0.3 ? "cote" : "dessus";
    if (ax > LG - 0.07) return "poteau"; if (y > HG - 0.07) return "barre";
    return "but";
  }
  const gagne = s => s.L.mode === "seance" ? s.reussi || s.acquis : (s.L.mode === "chrono" ? s.cibles : s.haut) >= s.L.but;
  // Le score est la somme exacte des gains affichés, à l'unité : rien n'est repris, rien n'est ajouté en silence.
  const score = s => s.total;
  // Ce que vaut une prime k, en points du score : multiplicateur, échelle du niveau, moitié en mort subite.
  const points = (s, k) => { const L = s.L, sub = L.mode === "seance" && s.issues.length + s.eux.length - (s.adv ? 1 : 0) >= 2 * L.manche ? 0.5 : 1; return Math.round(k * s.mult * PLEIN / L.ref * sub * L.coef); };
  // Les 1 000 points de l'objectif se gagnent but après but (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : chacun en verse la part du chemin qu'il fait (verse), le dernier paie le reste.
  // À la séance, buts et arrêts font le chemin, et la victoire garde PART. Avant l'objectif, les primes restent sous 990 x coefficient ; ensuite, le tout sous 3 000 x. Un niveau manqué garde tout.
  const PART = 0.85, chemin = s => { const L = s.L; return L.mode === "seance" ? PART * Math.min(1, (s.buts + s.arrets) / (L.manche + 1)) : Math.min(1, (L.mode === "chrono" ? s.cibles : s.haut) / L.but); };
  // Passé la troisième étoile (2 000), un but ne rapporte plus que la part `bout` du niveau : la quatrième se mérite, le « + » affiché reste ce qui entre au score.
  const freiner = (L, p, total) => { const libre = Math.max(0, 2000 * L.coef - total); return p > libre ? libre + (p - libre) * (L.bout || 1) : p; };
  const encaisser = (s, p, mot, plein) => { p = Math.floor(Math.max(0, Math.min(plein || !s.obj ? p : freiner(s.L, p, s.total), s.obj ? 3000 * s.L.coef - s.total : plein ? p : 990 * s.L.coef - s.total + s.verse)) + 1e-6); s.total += p; s.gain += p; s.dit.push([mot, p]); };
  const primer = (s, k, mot) => { s.primes += k * s.mult; encaisser(s, points(s, k), mot); }, grimper = (s, k) => { s.mult = Math.min(4, s.mult + 0.5 * k); s.multMax = Math.max(s.multMax, s.mult); }, baisser = s => { s.mult = Math.max(1, s.mult - 0.5); }; // un raté coûte un cran, jamais tout
  const atteindre = s => { if (s.obj) return; const g = gagne(s), d = Math.round(1000 * s.L.coef * (g ? 1 : chemin(s))) - s.verse; if (g) { s.obj = true; s.avantObj = s.total; } if (d <= 0) return; s.verse += d; encaisser(s, d, g ? s.L.mode === "seance" ? "Séance gagnée" : "Objectif atteint" : "Vers l'objectif", 1); };
  // Le plus que l'on puisse encore réunir en r tirs, et le tir décisif : celui qui donne la victoire ou l'élimination.
  const espoir = (s, r) => ({ zones: 3, or: 3, fantome: 2 })[s.L.idee] ? r * (s.L.idee === "fantome" ? 2 : 3) : s.L.idee === "suite" ? r + 4 * Math.floor((s.si + r) / 3) : r;
  function decisif(s) {
    const L = s.L; if (L.mode === "chrono") return false;
    if (L.mode === "seance") { const f = (x, b) => arbitre({ buts: s.buts + b, eux: s.eux, issues: [...s.issues, x], L }); if (s.acquis) return false; return f("but", 1) > 0 || f("non", 0) < 0; }
    const m = L.but - s.haut, r = L.tirs + s.secouru - s.i - 1; return m > 0 && (m <= (L.idee ? 2 : 1) || m > espoir(s, r));
  }
  // Ce que l'on apprend d'un raté, en trois ou quatre mots.
  function raison(s, issue) {
    const v = s.tir, g = s.g; if (issue === "siffle") return "Neuf secondes pour tirer"; if (issue === "fantome") return "Zone rouge : une dose perdue"; if (issue === "mur") return s.L.saute ? "Rasez le sol, il saute" : "Enroulez pour le contourner"; if (v.ql === 0) return v.tot ? "Lâché trop tôt" : "Lâché trop tard";
    if (/cote|dessus|poteau|barre/.test(issue)) return s.vent && issue !== "dessus" && issue !== "barre" && Math.abs(v.X) < Math.abs(v.XA) ? "Le vent l'a poussé" : issue === "dessus" ? "Visez plus bas" : issue === "barre" ? "Un rien trop haut" : "Visez moins au bord";
    if (Math.abs(v.XA) < 1.5) return "Trop au centre"; if (v.ql === 1) return "Tir trop mou, attendez le vert"; const q = g.q; return q.haut < 0.7 && v.YA < 1.5 ? "Visez plus haut" : q.bas < 0.7 && v.YA > 1 ? "Visez plus bas" : (v.XA - g.x0) * g.x0 > 0 || Math.abs(v.XA - g.x0) < 1.8 ? "Trop près de lui" : q.style === "sortant" ? "Il avance : lobez-le" : "Il l'a lu : changez de côté";
  }
  // La lucarne vaut d'autant plus qu'elle a rapetissé ; elle rapetisse à chaque réussite du même côté, et regrandit quand on frappe ailleurs.
  const coin = (s, c) => { const k = s.luc[c]; return { x: 2.65 + 0.2 * k, y: 2.05 + 0.18 * k, prime: PTS.lucarne + 6 * k }; };
  const enLucarne = (s, x, y) => { const q = coin(s, x > 0 ? 1 : 0); return Math.abs(x) > q.x && y > q.y ? q.prime : 0; };
  const signe = (type, x, y) => type + (Math.abs(x) < 1.5 ? "m" : (x > 0 ? "d" : "g") + (y > 1.5 ? "h" : "b"));
  // Ce que vaut un but en (XA, YA) : le même calcul sert à l'annonce avant le tir et au compte après. lot : [prime, mot] ; k : leur somme, avant le multiplicateur.
  function compter(s, v) {
    const L = s.L, x = v.XA, y = v.YA, q = { val: 1, beau: 0, lot: [], nom: "But" }, plus = (k, mot) => q.lot.push([k, mot]);
    if (L.mode === "chrono") { const c = s.cible; if (c && Math.hypot(x - c.x, y - c.y) < c.r + 0.12) { q.cible = q.beau = 1; q.nom = "Cible"; plus(PTS.cible, "Cible"); } else { q.nom = "Hors cible"; plus(PTS.horsCible, "But hors cible"); } }
    else plus(PTS.but, "But");
    if (s.zones) { const z = s.zones.k.find(k => dans(k, x, y)); if (z) { q.val = ZONES[z][4]; q.beau = 1; q.zone = z; q.nom = ZONES[z][5] + " x" + q.val; } }
    if (v.dore) { q.val = v.parf ? 3 : 2; q.beau = 1; q.nom = v.parf ? "Compte triple" : "Compte double"; }
    if (s.fant && dans(s.fant.vert, x, y)) { q.val = 2; q.beau = 1; q.zone = s.fant.vert; q.nom = "Compte double"; }
    if (s.seq && s.si < 3 && dans(s.seq[s.si], x, y)) { q.beau = 1; q.zone = s.seq[s.si]; q.nom = "Numéro " + (s.si + 1); if (s.si === 2) { q.val = 5; q.suite = 1; plus(PTS.suite, "Ordonnance complète"); } else plus(PTS.valeur, "Numéro " + (s.si + 1)); }
    if (q.val > 1 && !q.suite) plus(PTS.valeur * (q.val - 1), q.nom);
    const pl0 = q.cible ? 1 - Math.hypot(x - s.cible.x, y - s.cible.y) / (s.cible.r + 0.12) : L.mode === "chrono" ? 0 : borne((Math.abs(x) - 2.6) / (LG - 2.6), 0, 1); // au ras du poteau, ou au cœur de la cible
    const l = enLucarne(s, x, y); if (l) { q.lucarne = 1; q.beau = 1; if (q.nom === "But") q.nom = "Lucarne"; plus(L.mode === "chrono" ? 10 : l, "Lucarne"); } else if (L.mode !== "chrono" && Math.abs(x) > 2.65) { if (q.nom === "But") q.nom = "Petit filet"; plus(PTS.filet, "Petit filet"); }
    if (L.mode !== "chrono") { if (s.or && Math.hypot(x - s.or.x, y - s.or.y) < s.or.r + 0.1) { q.or = q.beau = 1; q.nom = "Étiquette"; plus(PTS.or, "Étiquette d'or"); } if (!s.vus.includes(signe(v.type, x, y))) plus(PTS.varie, "Frappe inédite"); }
    if (pl0 > 0.1) plus(8 * pl0, "Placement");
    if (v.feinte) plus(PTS.feinte, "Feinte"); if (s.doublet && s.doublet.but) { q.double = 1; plus(PTS.double, "Doublé"); }
    if (v.parf) { plus(PTS.parfait, "Lâcher au vert"); if (v.pile) plus(PTS.pile, "Pile au cœur"); }
    q.k = q.lot.reduce((a, e) => a + e[0], 0); return q;
  }
  // La cible mobile, là où elle sera quand le ballon arrivera : l'annonce et le compte se font sur cette place.
  const cibleA = (s, parf) => { const c = s.cible, T = TIRS[s.type].T * Math.pow(s.L.d / 11, 0.55) * (parf ? 0.94 : 1); return Object.assign({}, c, { x: c.cx + c.amp * Math.sin(c.p + c.w * (REG.frappe + T)) }); };
  // Le gain total d'un but : ses primes, puis celle de l'objectif s'il l'atteint, sous les mêmes plafonds que le score.
  function gainDe(s, q) { const f = Object.assign({}, s, { dit: [], gain: 0, buts: s.buts + 1, cibles: s.cibles + (q.cible ? 1 : 0), haut: Math.max(s.haut, s.pts + q.val) }); for (const [k, mot] of q.lot) primer(f, k, mot); atteindre(f); return f.gain; }
  // L'annonce : ce que gagnera exactement le score si l'on lâche maintenant (au vert, tant que l'aiguille n'y est pas passée) ; ou ce qui empêche le but.
  function annonce(s) {
    const L = s.L, X = s.vx, Y0 = s.vy, x = X + s.vent, y = Math.max(RB, Y0 - L.lourd * (Y0 > 0.6 ? 1 : 0)), j = juger({ tir: { XA: x, YA: y } }); if (j !== "but") return { non: j === "dessus" || j === "barre" ? "Trop haut" : "Trop au bord" };
    if (s.mur && bloque(s, s.type)) return { non: L.saute && Y0 > 0.5 ? "Le mur va sauter" : "Droit dans le mur" }; if (s.fant && Math.abs(x - s.fant.x) < FANT.l && y < FANT.h) return { non: "Fantôme : une dose perdue" };
    const co = coeurVert(s), tard = s.tenu > REG.t1 + fen(s), q = compter(s.cible ? Object.assign({}, s, { cible: cibleA(s, !tard) }) : s, { XA: x, YA: y, type: s.type, parf: !tard, pile: s.tenu >= co[0] && s.tenu <= co[1], dore: s.dor && s.dor.on, feinte: s.feinte && s.feinte.mord && s.tp - s.feinte.t < 1.3 && Math.sign(X) === -s.feinte.cote }); return { nom: q.nom, k: q.k, mult: s.mult, tot: gainDe(s, q) };
  }
  // Le tir visé tape-t-il dans le mur avec cette frappe ? (mur au repos ; s'il saute, il ne laisse passer que le ras du sol)
  function bloque(s, type) { const ty = TIRS[type], L = s.L, w = s.vent; s.vent = 0; const a = place(s, { X: s.vx, Y: s.vy, dev: ty.dev, c: ty.c * (L.d > 14 && type !== "boulet" ? 1.25 : 1) }, s.mur.z / L.d); s.vent = w; const j = L.saute ? 0.68 : 0; return a.y < s.mur.h + j + 0.12 && a.y > j - 0.05 && s.mur.x.some(x => Math.abs(x - a.x) < 0.29 + RB * 0.7); }
  function conclure(s, issue) {
    const v = s.tir, L = s.L; v.issue = issue; s.phase = "bilan"; s.tp = 0; const b = s.b, p = place(s, v, 1), q = place(s, v, 0.97), k = 1 / (0.03 * v.T); b.vx = (p.x - q.x) * k; b.vy = (p.y - q.y) * k; b.vz = L.d / v.T;
    if (issue === "but" && s.fant && Math.abs(v.XA - s.fant.x) < FANT.l && v.YA < FANT.h) { s.pts = Math.max(0, s.pts - 1); v.val = -1; s.serie = 0; baisser(s); v.raison = raison(s, "fantome"); s.gain = 0; s.cotes = [...s.cotes, 0]; s.fautes++; s.issues.push("fantome"); s.evt.push("fantome"); return; }
    s.gain = 0; const cote = Math.abs(v.X) < 1 ? 0 : Math.sign(v.X); s.cotes = [...s.cotes, cote]; if (issue !== "but") s.fautes++;
    if (issue === "but") {
      s.buts++; s.serie++; s.serieMax = Math.max(s.serieMax, s.serie); const x = v.XA, y = v.YA, g = s.g, ec = g.hx - g.x0; v.pied = Math.abs(x - g.x0) > 1.2 && ec * (x - g.x0) < 0 && Math.abs(ec) > 0.3 ? 1 : 0;
      const q = compter(v.vise ? Object.assign({}, s, { cible: v.vise }) : s, v); for (const [k, mot] of q.lot) primer(s, k, mot); Object.assign(v, { val: q.val, zone: q.zone, suite: q.suite, lucarne: q.lucarne, or: q.or, cible: q.cible, nom: q.nom }); s.vus = [...s.vus, signe(v.type, x, y)];
      const c = x > 0 ? 1 : 0; s.luc = q.lucarne ? [0, 1].map(i => i === c ? Math.min(2, s.luc[i] + 1) : Math.max(0, s.luc[i] - 1)) : s.luc.map(k => Math.max(0, k - 1));
      if (q.cible) { s.cibles++; if (s.rab < 18) { s.rab += 2; s.restant += 2; } nouvelleCible(s); } if (s.seq && q.zone && q.zone === s.seq[s.si]) s.si++;
      s.pts += q.val; s.haut = Math.max(s.haut, s.pts); if (!q.beau && !s.seq && Math.abs(x) <= 2.65) s.ternes = (s.ternes || 0) + 1; if (q.lucarne) { s.lucarnes++; s.prime++; } if (v.parf) s.parfaits++; if (v.pile) s.piles = (s.piles || 0) + 1;
      grimper(s, 1); // chaque but fait monter la série d'un cran
      atteindre(s);
      if (s.prime >= 3 && !s.secours) { s.prime = 0; s.secours = 1; s.evt.push("reserve"); }
    } else {
      s.serie = 0; baisser(s); v.raison = raison(s, issue);
      if (issue === "arret") { const g = s.g; v.capte = Math.hypot(b.x - g.hx, b.y - g.hy) < 0.26; const c = Math.sign(b.x - g.x0) || 1; b.vx = c * (2 + 2 * s.r()); b.vy = 2 + 2 * s.r(); b.vz = -3 - 2 * s.r(); }
      else if (issue === "mur") { b.vx *= -0.2; b.vy = 1.5; b.vz = -3.5; }
      else if (issue === "poteau") { b.vx = -Math.sign(v.XA) * 2.5; b.vz = -5; } else if (issue === "barre") { b.vy = v.YA > HG ? 5 : -2; b.vz = -4; }
    }
    s.issues.push(issue); s.evt.push(issue);
  }
  // Où en est la séance : 1 gagnée, -1 perdue, 0 en cours.
  function arbitre(s) {
    const a = s.buts, b = s.eux.filter(x => x === "but").length, i = s.issues.length, j = s.eux.length, M = s.L.manche;
    if (i <= M && j <= M && !(i === M && j === M)) return a > b + M - j ? 1 : b > a + M - i ? -1 : 0;
    if (i !== j) return 0; if (a !== b) return a > b ? 1 : -1; return i >= M + 9 ? 1 : 0;
  }
  const impeccable = s => (s.n < 1 || (s.piles || 0) >= (s.L.coeurs || 0.75) * s.issues.length) && !s.fautes && !s.ternes && s.issues.length > 0 && s.parfaits === s.issues.length && s.eux.length === s.arrets + (s.oufs || 0);
  const sansFaute = s => Math.round(SANS * s.L.coef);
  // Ce que montrent les étoiles pendant la partie : le score, plus la part déjà gagnée de ce que vaudrait l'arrivée au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, le score aussi.
  // Le chemin : buts ou doses sur l'objectif ; à la séance, buts marqués et tirs adverses manqués sur ce qu'il faut pour l'emporter.
  function enVue(s) {
    if (s.fini) return s.total; const L = s.L, u = L.mode === "seance" ? (s.buts + s.eux.filter(x => x !== "but").length) / (L.manche + 1) : (L.mode === "chrono" ? s.cibles : s.haut) / L.but, x = s.obj ? 1 : Math.min(0.95, u), y = L.mode === "chrono" ? x : Math.min(1, s.issues.length / (L.manche || L.tirs));
    return Math.min(3000 * L.coef, s.total + (s.obj ? 0 : Math.max(0, x * 1000 * L.coef - s.verse)) + (impeccable(s) ? x * y * sansFaute(s) : 0));
  }
  // Un vrai sans-faute vaut toujours la quatrième étoile, même quand la séance se gagne en peu de tirs.
  function finir(s, r) { s.bouquet = 0; if (r && impeccable(s)) { s.gain = 0; encaisser(s, Math.max(sansFaute(s), Math.ceil(2460 * s.L.coef) - s.total), "Sans faute", 1); s.bouquet = s.gain; s.evt.push("impeccable"); } s.fini = true; s.reussi = r; s.phase = "fin"; if (s.L.mode === "seance") s.evt.push(r ? "victoire" : "defaite"); }
  function suite(s) {
    const L = s.L;
    if (L.mode === "seance") { const r = arbitre(s), M = L.manche; if (r < 0 && !s.acquis) return finir(s, false); if (r > 0 && !s.acquis) { s.acquis = true; s.gain = 0; s.dit = []; atteindre(s); s.lot = s.gain; s.evt.push("acquis"); } // gagnée d'avance : les tirs restants se jouent pour les points
      if (s.acquis && s.issues.length >= M && s.eux.length >= M) return finir(s, true); if (s.eux.length < s.issues.length) return defendre(s); s.i++; return placer(s); }
    s.i++;
    if (L.mode === "chrono") { if (s.restant <= 0) return finir(s, gagne(s)); return placer(s); }
    const reste = L.tirs + s.secouru - s.i, manque = L.but - s.haut;
    if (manque > espoir(s, reste) && manque <= espoir(s, reste + s.secours)) { s.secours = 0; s.secouru = 1; s.evt.push("secours"); return placer(s); }
    if (reste <= 0 || manque > espoir(s, reste)) return finir(s, gagne(s));
    placer(s);
  }
  /* La défense : le tireur d'en face prend son élan, regarde un côté, frappe ; les gants suivent le doigt. */
  function defendre(s) {
    s.gain = 0; const A = s.L.adv, h = s.r, cote = s.r() < 0.5 ? -1 : 1, rate = h() < 0.07; let x = cote * (0.9 + 2.3 * h()), y = h() < 0.5 ? 0.3 + 0.7 * h() : 1.2 + 1.35 * h(); if (rate) { x = cote * (LG + 0.6); y = 1 + h(); }
    s.phase = "elan"; s.tp = 0; s.dit = []; s.bx = 0; s.vent = 0; s.b = { x: 0, y: RB, z: 0, vx: 0, vy: 0, vz: 0 }; s.g = null; s.mur = null; s.or = s.dor = null;
    s.adv = { cote, feinte: s.r() < A.feinte, duree: 1.35 + 0.35 * h() }; s.gants = { x0: 0, hx: 0, hy: 1.3, cx: 0, cy: 1.3 };
    const cloche = 0.2 + 0.5 * h(), dev = h() < 0.3 ? (h() < 0.5 ? -1.6 : 1.6) : 0; s.tir = { X: x, Y: y, type: "tendu", T: A.T * (0.94 + 0.14 * h()), t: 0, XA: x, YA: y, dev, c: cloche, issue: "", adv: 1 };
  }
  // Où regarde le tireur : -1 à gauche, 1 à droite, 0 pas encore. Un feinteur ment, puis se trahit juste avant la frappe.
  const regard = s => { const a = s.adv; if (!a) return 0; const r = a.duree - s.tp; return s.phase !== "elan" ? a.cote : r > 0.95 ? 0 : a.feinte && r > 0.3 ? -a.cote : a.cote; };
  function ganter(s, dt) { const g = s.gants, dx = borne(g.cx, -LG - 0.2, LG + 0.2) - g.hx, dy = borne(g.cy, 0.2, 3) - g.hy, d = Math.hypot(dx, dy), p = Math.min(d, REG.gants * dt); if (d > 1e-4) { g.hx += dx / d * p; g.hy += dy / d * p; } g.x0 += borne(g.hx * 0.45 - g.x0, -2.2 * dt, 2.2 * dt); }
  function rouler(s, dt) {
    // Après le vol : le filet retient, le gardien repousse, le ballon retombe et rebondit.
    const b = s.b, v = s.tir, L = s.L; if (v.capte) { if (v.adv) { b.x = s.gants.hx; b.y = s.gants.hy; } else { const J = squelette(s.g); b.x = (J.mg[0] + J.md[0]) / 2; b.y = Math.max(RB, (J.mg[1] + J.md[1]) / 2); } return; }
    b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < RB) { b.y = RB; b.vy = Math.abs(b.vy) * 0.5; b.vx *= 0.8; b.vz *= 0.8; }
    if (v.issue === "but") { const f = L.d + 1.55 - 0.45 * borne(b.y / HG, 0, 1); if (b.z > f - 0.15) { b.z = f - 0.15; b.vz = -Math.abs(b.vz) * 0.08; b.vx *= 0.3; } b.x = borne(b.x, -LG + 0.3, LG - 0.3); b.y = Math.min(b.y, HG - 0.35); }
  }
  // La feinte : le viseur armé reste un instant d'un côté, puis file de l'autre. Le gardien mord au premier, sauf s'il vient d'y être pris.
  function feinter(s) { if (s.n < 1 || s.tenu < 0 || s.g.mode !== "garde") return; const c = Math.abs(s.vx) > 1.3 ? Math.sign(s.vx) : 0, f = s.fe; if (!c) return; if (!f || f.c === c) { s.fe = { c, d: f ? f.d : s.tp, t: s.tp }; return; } if (s.tp - f.t < 0.55 && f.t - f.d > 0.1 && !s.feinte) { const T0 = tireuse(s); s.feinte = { cote: f.c, t: s.tp, mord: !s.mefie || !!(T0 && T0.ruse) }; s.evt.push(s.feinte.mord ? "mord" : "mefie"); } s.fe = { c, d: s.tp, t: s.tp }; }
  // Choisir son tireur, entre deux tirs, parmi ceux qui restent.
  function choisirTireur(s, k) { if (!s.eq || !/place|vise/.test(s.phase) || s.tenu >= 0 || !(s.eq.r[k] > 0)) return false; s.eq.q = k; return true; }
  const delai = s => s.doublet ? 4.5 : REG.delai;
  function unPas(s) {
    const dt = PAS, L = s.L; s.t += dt; s.tp += dt; vivre(s, dt);
    if (s.cible) { s.cible.p += s.cible.w * dt; s.cible.x = s.cible.cx + s.cible.amp * Math.sin(s.cible.p); }
    if (L.mode === "chrono" && s.restant > 0) s.restant = Math.max(0, s.restant - dt);
    if (s.zones && /place|vise/.test(s.phase)) { if (s.n > 9) s.zones.t -= dt; if (s.zones.t <= 0) allumer(s); } // au niveau 4 les panneaux ne bougent pas pendant que l'on vise
    if (s.fant && /place|vise/.test(s.phase)) { s.fant.p += s.fant.w * dt; s.fant.x = 2.5 * Math.sin(s.fant.p); }
    if (s.dor && s.phase === "vise") { const d = s.dor, u = s.tp - d.debut, av = d.on; d.on = u >= 0 && u < 5; d.reste = borne(5 - u, 0, 5); if (d.on && !av) s.evt.push("dore"); }
    if (s.phase === "place") { if (s.tp > (L.mode === "chrono" || s.doublet ? 0.2 : 0.55)) { s.phase = "vise"; s.tp = 0; } }
    else if (s.phase === "vise") {
      feinter(s); if (s.tenu >= 0) s.tenu += dt;
      if (L.mode === "chrono" ? s.restant <= 0 && s.tenu < 0 : s.tp > delai(s)) { if (s.tenu >= REG.mini) lacher(s); else if (L.mode === "chrono") finir(s, gagne(s)); else { s.tenu = -1; s.tir = { issue: "siffle", X: 0, Y: 0, T: 1, t: 0, raison: raison(s, "siffle") }; s.serie = 0; baisser(s); s.gain = 0; s.fautes++; s.cotes = [...s.cotes, 0]; if (s.eq) s.eq.r[s.eq.q]--; s.issues.push("siffle"); s.evt.push("siffle"); s.phase = "bilan"; s.tp = 0; } }
    } else if (s.phase === "frappe") { if (s.tp >= REG.frappe) { s.phase = "vol"; s.tp = 0; s.evt.push("part"); } }
    else if (s.phase === "vol") {
      const v = s.tir, av = v.t; v.t += dt; const u = Math.min(1, v.t / v.T); Object.assign(s.b, place(s, v, u)); if (s.mur) s.mur.j = L.saute ? Math.max(0, 0.75 * Math.sin(Math.PI * borne((v.t - 0.05) / 0.62, 0, 1))) : 0;
      if (v.adv) { ganter(s, dt); if (u >= 1) { const j = juger(s), a = j === "but" && touche(s.gants, s.b.x, s.b.y); finDefense(s, j === "but" ? a ? "arret" : "but" : j); } return; }
      plonger(s);
      const m = s.mur; if (m && av / v.T * L.d < m.z && s.b.z >= m.z && s.b.y < m.h + m.j + 0.12 && s.b.y > m.j - 0.05 && m.x.some(x => Math.abs(x - s.b.x) < 0.29 + RB * 0.7)) return conclure(s, "mur");
      if (av / v.T * L.d < s.g.z && s.b.z >= s.g.z && intercepte(s.g, s.b.x, s.b.y) && !/cote|dessus/.test(juger(s))) return conclure(s, "arret");
      if (u >= 1) conclure(s, juger(s));
    } else if (s.phase === "bilan") { if (s.b && s.tir.issue !== "siffle") rouler(s, dt); if (s.mur) s.mur.j = Math.max(0, s.mur.j - 3 * dt); if (s.gants) ganter(s, dt); if (s.tp > (L.mode === "chrono" ? 0.65 : L.doubles && L.doubles.includes(s.i) && s.i + 1 < L.tirs + s.secouru ? 0.5 : s.dit.length > 2 ? 1.5 : 1.25)) suite(s); }
    else if (s.phase === "elan") { ganter(s, dt); if (s.tp >= s.adv.duree) { s.phase = "vol"; s.tp = 0; s.evt.push("part"); } }
  }
  function finDefense(s, issue) {
    const v = s.tir, b = s.b; v.issue = issue; s.eux.push(issue === "but" ? "but" : "rate"); if (issue !== "but" && issue !== "arret") s.oufs = (s.oufs || 0) + 1; s.phase = "bilan"; s.tp = 0; b.vx = v.X / v.T; b.vy = 0; b.vz = s.L.d / v.T; const c = Math.sign(b.x) || 1;
    if (issue === "arret") { s.arrets++; s.dit = []; const g = s.gants, d = Math.hypot(b.x - g.hx, b.y - g.hy); v.capte = d < 0.32; primer(s, PTS.arret, "Arrêt"); if (v.capte) primer(s, PTS.nette, "Ballon capté"); grimper(s, 1); atteindre(s); b.vx = c * 3; b.vy = 2.5; b.vz = -4; } else if (/poteau|barre/.test(issue)) b.vz = -4;
    s.evt.push(issue === "but" ? "encaisse" : issue === "arret" ? "sauve" : "ouf");
  }
  function pas(s, dt) { s.acc += Math.min(dt, 0.1); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Un tir essayé sur une copie de la partie, sans dispersion : pour l'étalon et les bancs.
  function essayer(s, X, Yc, type, parf) { const c = Object.assign({}, s, { h: () => 0.5, r: () => 0.5, parcours: () => () => 0.5, eq: s.eq && { r: [...s.eq.r], q: s.eq.q }, doublet: null, evt: [], issues: [], dit: [], g: Object.assign({}, s.g), b: Object.assign({}, s.b), mur: s.mur && Object.assign({}, s.mur), cible: null, or: null, zones: null, fant: null, dor: null, seq: null }); lancer(c, X, Yc, type, !!parf); if (tireuse(s)) c.tir.T *= tireuse(s).T; for (let i = 0; i < 900 && /frappe|vol/.test(c.phase); i++) unPas(c); return c.tir.issue; }
  const detail = s => { const L = s.L, m = [], e = s.eux.filter(x => x === "but").length; if (L.mode === "seance") m.push(s.buts + " à " + e, pl(s.arrets, "arrêt", "arrêts")); else if (L.mode === "chrono") m.push(pl(s.cibles, "cible touchée", "cibles touchées"), pl(s.buts, "but", "buts")); else m.push(...(L.idee ? [pl(s.pts, "dose", "doses")] : []), pl(s.buts, "but", "buts") + " en " + pl(s.issues.length, "tir", "tirs")); m.push(pl(s.lucarnes, "lucarne", "lucarnes"), pl(s.parfaits, "frappe parfaite", "frappes parfaites")); if (s.multMax > 1) m.push("jusqu'à x" + String(s.multMax).replace(".", ",")); return m.join(", "); };
  /* ================= Le dessin ================= */
  const ICI = typeof document !== "undefined" ? (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "") : "", HAUT = 58, HOR = 168, HC = 3.2;
  // Les lieux. ciel : trois teintes ; herbe : deux bandes ; ombres : longueur et sens des ombres portées, par mètre de haut [x, z, force] ; lum : teinte de la lumière sur les corps.
  const LIEUX = {
    pre: { ciel: ["#7FB9EA", "#CFE6F2", "#FFE3B0"], herbe: ["#5DB56E", "#4DA662"], ombres: [[1.5, -0.5, 0.26]], lum: "rgba(255,226,150,.5)", cote: -1 },
    cour: { ciel: ["#3F97E0", "#8CC8F2", "#D9F0FB"], herbe: ["#58AE74", "#489C66"], ombres: [[0.5, 0.35, 0.28]], lum: "rgba(255,255,255,.5)", cote: 1 },
    stade: { ciel: ["#4AA0E6", "#A2D3F3", "#E6F4FA"], herbe: ["#4FB06B", "#3F9C5C"], ombres: [[-0.7, 0.3, 0.27]], lum: "rgba(255,255,240,.5)", cote: 1, gradins: ["#6E5FB8", "#5B4CA6"] },
    pluie: { ciel: ["#414D68", "#5F6C86", "#8794A8"], herbe: ["#3D8662", "#347856"], ombres: [[0.25, 0.1, 0.16]], lum: "rgba(200,220,255,.35)", cote: -1, gradins: ["#3E4468", "#343A5C"], sombre: 1 },
    nuit: { ciel: ["#0E0638", "#1C1058", "#33237A"], herbe: ["#2F8F5E", "#257D50"], ombres: [[0.75, -0.3, 0.17], [-0.75, -0.3, 0.17], [0.6, 0.5, 0.1], [-0.6, 0.5, 0.1]], lum: "rgba(230,240,255,.6)", cote: -1, gradins: ["#3A2A86", "#2E2072"], nuit: 1 },
    plage: { ciel: ["#4B2E8C", "#F0795E", "#FFD27E"], herbe: ["#6F9A54", "#5F8A4C"], ombres: [[-0.55, -2.1, 0.34]], lum: "rgba(255,176,90,.7)", cote: 1 },
    salle: { ciel: ["#EDEBFA", "#E1DEF4", "#D3D0EC"], herbe: ["#DCE6F2", "#CEDAEA"], ombres: [[0.2, 0.15, 0.13], [-0.2, 0.15, 0.13]], lum: "rgba(255,255,255,.7)", cote: -1, dedans: 1 },
    neige: { ciel: ["#101B4A", "#27407E", "#5B7DB4"], herbe: ["#EAF2FB", "#DBE7F5"], ombres: [[0.7, -0.4, 0.17], [-0.7, -0.4, 0.17]], lum: "rgba(220,235,255,.6)", cote: 1, gradins: ["#3B4C8C", "#31407A"], nuit: 1, blanc: 1 },
    brume: { ciel: ["#B9C7D6", "#D5DEE6", "#EFEDE6"], herbe: ["#7FA58C", "#739A81"], ombres: [[0.3, -0.7, 0.12]], lum: "rgba(255,255,255,.45)", cote: -1 },
    finale: { ciel: ["#14052E", "#3A0F5C", "#6B1F6E"], herbe: ["#37965F", "#2B8453"], ombres: [[0.8, -0.35, 0.18], [-0.8, -0.35, 0.18], [0.5, 0.5, 0.1], [-0.5, 0.5, 0.1]], lum: "rgba(255,236,190,.65)", cote: -1, gradins: ["#6A2A78", "#561F66"], nuit: 1, or: 1 },
  };
  const PEAUX = ["#F4D3B5", "#C98F62", "#8A5A3C", "#FBE4CF"], MAILLOTS = [P, B, Y, O, V, C, G, R];
  const suiteAlea = g => { let a = g; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // La caméra : derrière le ballon, dans l'axe de la cage. f est la focale en pixels.
  function camera(bx, D) { const rec = 6.5 + (D - 11) * 0.18, l = Math.hypot(bx, D), ux = bx / l, uz = -D / l; return { x: bx + ux * rec, z: uz * rec, a: Math.atan2(-ux, -uz), f: 91 * rec, D, bx }; }
  const projeter = (c, x, y, z) => { const dx = x - c.x, dz = z - c.z, co = Math.cos(c.a), si = Math.sin(c.a), X = dx * co - dz * si, Z = Math.max(0.6, dx * si + dz * co), k = c.f / Z; return [180 + X * k, HOR + (HC - y) * k, k]; };
  // Du point de l'écran au plan de la cage.
  const viser = (c, px, py) => { const co = Math.cos(c.a), si = Math.sin(c.a), dz = c.D - c.z, t = (px - 180) / c.f, dx = dz * (si + t * co) / (co - t * si), Z = dx * si + dz * co; return [c.x + dx, HC - (py - HOR) * Z / c.f]; };

  /* --- Le décor fixe, peint une fois par place du ballon --- */
  function peindre(L, c) {
    const E = 2.4, cv = document.createElement("canvas"); cv.width = W * E; cv.height = H * E; const g = cv.getContext("2d"); g.scale(E, E); const D = LIEUX[L.lieu], h = suiteAlea(97 + L.n * 13), p = (x, y, z) => projeter(c, x, y, z), dx = -c.a * c.f;
    const deg = (y0, y1, ...cs) => { const q = g.createLinearGradient(0, y0, 0, y1); cs.forEach((x, i) => q.addColorStop(i / (cs.length - 1), x)); return q; };
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
    const halo = (x, y, r, a, b) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    g.fillStyle = deg(HAUT - 6, HOR + 22, ...D.ciel); g.fillRect(0, 0, W, HOR + 40);
    const mur3 = (x0, x1, y0, y1, z, col) => { const a = p(x0, y0, z), b = p(x1, y0, z), d = p(x1, y1, z), e = p(x0, y1, z); poly([a, b, d, e], col); return [e[0], e[1], b[0] - a[0], a[1] - e[1]]; };
    const nuage = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (const [a, b, k] of [[-1.3, 0.1, 0.6], [-0.5, -0.25, 0.85], [0.4, -0.15, 1], [1.3, 0.12, 0.6]]) g.ellipse(x + a * r, y + b * r, r * k, r * k * 0.55, 0, 0, 6.3); g.fill(); };
    const colline = (y, amp, col, pas, dec) => { g.fillStyle = col; g.beginPath(); g.moveTo(-10, HOR + 40); for (let x = -10; x <= W + 10; x += 6) g.lineTo(x, y - amp * (0.5 + 0.5 * Math.sin((x - dx) / pas + dec) * Math.cos((x - dx) / pas / 2.3 + dec))); g.lineTo(W + 10, HOR + 40); g.fill(); };
    const arbre = (x, z, t, col, clair) => { const [a, b, k] = p(x, 0, z), r = t * k; g.fillStyle = "#5B3F30"; g.fillRect(a - r * 0.05, b - r * 0.45, r * 0.1, r * 0.45); for (const [u, v, q] of [[0, -0.62, 0.36], [-0.2, -0.5, 0.26], [0.2, -0.48, 0.27]]) { g.fillStyle = col; g.beginPath(); g.arc(a + u * r, b + v * r, q * r, 0, 6.3); g.fill(); } g.fillStyle = clair; g.beginPath(); g.arc(a + D.cote * r * 0.13, b - r * 0.74, r * 0.17, 0, 6.3); g.arc(a + D.cote * r * 0.27, b - r * 0.55, r * 0.12, 0, 6.3); g.fill(); };
    const sapin = (x, z, t, col, neige) => { const [a, b, k] = p(x, 0, z), r = t * k; for (let i = 0; i < 3; i++) { const y = b - r * (0.12 + i * 0.26), l = r * (0.3 - i * 0.075); poly([[a - l, y], [a + l, y], [a, y - r * 0.42]], col); if (neige) poly([[a - l * 0.62, y - r * 0.16], [a, y - r * 0.42], [a + l * 0.5, y - r * 0.2], [a + l * 0.1, y - r * 0.24]], "rgba(255,255,255,.9)"); } };
    const projecteur = (x, z, ht) => { const [a, b, k] = p(x, 0, z), t = p(x, ht, z)[1]; g.strokeStyle = D.or ? "#8A6A3A" : "#6E78A8"; g.lineWidth = Math.max(1.6, 0.22 * k); g.beginPath(); g.moveTo(a, b); g.lineTo(a, t); g.stroke(); halo(a, t, 74, "rgba(255,255,235,.55)", "rgba(255,255,235,0)"); g.fillStyle = "#1A1040"; g.beginPath(); g.roundRect(a - 17, t - 9, 34, 19, 3); g.fill(); for (let i = 0; i < 8; i++) { const X = a - 12 + (i % 4) * 8, Yy = t - 4.5 + (i >> 2) * 9; halo(X, Yy, 6, "#FFFFFF", "rgba(255,255,220,0)"); g.fillStyle = "#FFFFF4"; g.beginPath(); g.arc(X, Yy, 2.7, 0, 6.3); g.fill(); } };
    if (L.lieu === "pre") {
      halo(54, 116, 120, "rgba(255,244,200,.95)", "rgba(255,226,150,0)"); g.fillStyle = "#FFFBE6"; g.beginPath(); g.arc(54, 116, 13, 0, 6.3); g.fill(); nuage(270, 84, 17, "rgba(255,255,255,.8)"); nuage(170, 74, 11, "rgba(255,255,255,.6)");
      colline(166, 16, "#A9C6C4", 46, 1); colline(174, 13, "#86B097", 31, 3);
      // L'hôpital, son étage de pharmacie éclairé.
      const z = c.D + 46, F = "#F3EEFB"; mur3(-3, 17, 0, 8.6, z, F); mur3(-3, 17, 7.9, 8.6, z, V); mur3(-9.5, -3, 0, 5.4, z, "#E2DAF3"); mur3(-9.5, -3, 4.9, 5.4, z, "#A793DC"); for (let e = 0; e < 3; e++) for (let i = 0; i < 9; i++) mur3(-2 + i * 2.05, -0.7 + i * 2.05, 1.2 + e * 2.3, 2.6 + e * 2.3, z, e === 1 && i % 3 ? "#FFE9A6" : "#8FAFD4"); for (let i = 0; i < 3; i++) mur3(-8.8 + i * 1.9, -7.6 + i * 1.9, 1.4, 3.8, z, "#8FAFD4"); mur3(6, 8.2, 8.6, 11, z, C); mur3(6.85, 7.35, 8.9, 10.7, z, G); mur3(6.2, 8, 9.55, 10.05, z, G);
      for (let i = 0; i < 11; i++) arbre(-13 + i * 2.7 + h(), c.D + 26 + h() * 8, 4 + h() * 2, i % 2 ? "#4F8F5B" : "#5FA068", "#A9D27F");
    } else if (L.lieu === "cour") {
      nuage(70, 76, 15, "rgba(255,255,255,.95)"); nuage(290, 88, 12, "rgba(255,255,255,.85)"); const z = c.D + 13;
      mur3(-14, 14, 0, 6.6, z, "#EFD9C2"); g.fillStyle = deg(110, 190, "rgba(255,255,255,.25)", "rgba(120,70,50,.18)"); const m = p(-14, 6.6, z), m2 = p(14, 0, z); g.fillRect(m[0], m[1], m2[0] - m[0], m2[1] - m[1]); for (let r = 0; r < 17; r++) for (let i = 0; i < 26; i++) if (h() < 0.34) mur3(-13.5 + i * 1.06 + (r % 2) * 0.5, -12.6 + i * 1.06 + (r % 2) * 0.5, r * 0.39, r * 0.39 + 0.3, z - 0.02, "rgba(196,132,96,.35)");
      mur3(-14, 14, 6.4, 6.9, z - 0.3, "#8E5B47"); for (let i = 0; i < 6; i++) { const x = -7.6 + i * 2.7; if (i === 3 || i === 2) continue; mur3(x - 0.1, x + 1.6, 3.2, 5.5, z - 0.05, C); mur3(x, x + 1.5, 3.3, 5.4, z - 0.06, "#5E8FC0"); mur3(x, x + 0.7, 4.2, 5.4, z - 0.07, "#A9D4F2"); }
      // Le quai de réception, rideau levé, et ses cartons.
      mur3(-3.4, 3.4, 0, 5.1, z - 0.1, "#5A4C86"); mur3(-3, 3, 0, 4.4, z - 0.12, "#2B1D5E"); for (let i = 0; i < 5; i++) mur3(-3, 3, 4.4 - i * 0.22, 4.52 - i * 0.22, z - 0.14, i % 2 ? "#B9B4D4" : "#D8D4EA"); const q = p(0, 4.78, z - 0.2); texte(g, "RÉCEPTION", q[0], q[1], 9.5, Y); for (const [x, y, t] of [[-2.6, 0, 1.3], [-1.2, 0, 1], [-2.3, 1.3, 0.9], [1.4, 0, 1.5], [1.7, 1.5, 0.9]]) { mur3(x, x + t, y, y + t, z - 0.5, "#D9A05E"); mur3(x + t * 0.42, x + t * 0.58, y, y + t, z - 0.52, "#F1D9A8"); mur3(x, x + t, y + t * 0.93, y + t, z - 0.52, "rgba(255,255,255,.35)"); }
      arbre(-7.2, c.D + 9, 4.6, "#3F8C58", "#8CCB76"); arbre(7.4, c.D + 9.5, 5, "#3B8553", "#8CCB76");
    } else if (L.lieu === "plage") {
      const sx = 246 + dx * 0.6, hz = HOR + 6; halo(sx, 140, 150, "rgba(255,240,180,.95)", "rgba(255,170,90,0)"); g.fillStyle = "#FFF3C4"; g.beginPath(); g.arc(sx, 142, 20, 0, 6.3); g.fill(); for (let i = 0; i < 7; i++) { const x = h() * W, y = 66 + h() * 50; g.fillStyle = i % 2 ? "rgba(255,190,150,.5)" : "rgba(120,60,130,.35)"; g.beginPath(); g.ellipse(x, y, 34 + h() * 40, 2.5 + h() * 3, 0, 0, 6.3); g.fill(); }
      g.fillStyle = deg(hz - 8, hz + 40, "#F2A06C", "#7A4B8E", "#4A3A86"); g.fillRect(0, hz - 8, W, 60); for (let i = 0; i < 46; i++) { const y = hz - 7 + h() * 38, l = 3 + h() * 12; g.fillStyle = "rgba(255,236,170," + (0.35 + 0.5 * h()) + ")"; g.fillRect(sx + (h() - 0.5) * (18 + (y - hz + 8) * 1.7) - l / 2, y, l, 1.3); }
      // Le phare et la jetée, à contre-jour.
      const a = 70 + dx * 0.7; g.fillStyle = "#3A2360"; poly([[a - 60, hz + 2], [a - 34, hz - 7], [a + 30, hz - 8], [a + 58, hz + 2]], "#3A2360"); poly([[a - 6, hz - 6], [a + 6, hz - 6], [a + 4, hz - 58], [a - 4, hz - 58]], "#4A2C70"); g.fillStyle = "#C2485E"; g.fillRect(a - 5.4, hz - 24, 10.8, 8); g.fillRect(a - 4.7, hz - 44, 9.4, 8); g.fillStyle = "#3A2360"; g.fillRect(a - 7, hz - 61, 14, 3.4); g.fillStyle = "#FFE48A"; g.fillRect(a - 3.4, hz - 69, 6.8, 8); poly([[a - 5, hz - 69], [a + 5, hz - 69], [a, hz - 76]], "#3A2360"); halo(a, hz - 65, 26, "rgba(255,236,150,.8)", "rgba(255,236,150,0)");
      const T = c.D + 7; for (let i = 0; i < 46; i++) { const [x, y, k] = p(-9 + h() * 18, 0, T + h() * 5), t = (0.5 + h() * 0.8) * k; g.strokeStyle = h() < 0.5 ? "#5C4A3E" : "#86643E"; g.lineWidth = 1.2; g.beginPath(); for (let j = -1; j < 2; j++) { g.moveTo(x, y); g.quadraticCurveTo(x + j * t * 0.2 - t * 0.1, y - t * 0.7, x + j * t * 0.35 - t * 0.35, y - t); } g.stroke(); }
    } else if (L.lieu === "salle") {
      // La salle blanche : plafond soufflant, vitrages, sas, tuyaux.
      const z = c.D + 9; g.fillStyle = deg(0, 120, "#C9C6E4", "#F4F2FD"); g.fillRect(0, 0, W, 130); for (let r = 0; r < 4; r++) for (let i = -3; i < 4; i++) { const z0 = c.D - 4 + r * 3.4, a = p(i * 2.8 - 1.1, 8.2, z0), b = p(i * 2.8 + 1.1, 8.2, z0), d = p(i * 2.8 + 1.1, 8.2, z0 + 2.4), e = p(i * 2.8 - 1.1, 8.2, z0 + 2.4); poly([a, b, d, e], (r + i) % 2 ? "#FFFFFF" : "#F6F9FF"); if ((r + i) % 2) halo((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, 34, "rgba(255,255,255,.95)", "rgba(255,255,255,0)"); else { g.strokeStyle = "rgba(120,120,180,.35)"; g.lineWidth = 0.7; for (let j = 1; j < 6; j++) { const u = j / 6; g.beginPath(); g.moveTo(mel(a[0], b[0], u), a[1]); g.lineTo(mel(e[0], d[0], u), d[1]); g.stroke(); } } }
      mur3(-14, 14, 0, 6.8, z, "#E9E6F8"); mur3(-14, 14, 6.5, 6.8, z, "#B9B2DE"); mur3(-14, 14, 0, 0.5, z, "#C8C2E6"); for (const i of [-2, -1, 1, 2]) { const x = i * 3.1 - 1.2; mur3(x - 0.12, x + 2.52, 1.9, 5.3, z - 0.02, "#A89FD6"); mur3(x, x + 2.4, 2, 5.2, z - 0.03, "#7FB2D8"); const a = p(x, 5.2, z - 0.04), b = p(x + 2.4, 2, z - 0.04); g.save(); g.beginPath(); g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.clip(); poly([[a[0] + 6, b[1]], [a[0] + 18, b[1]], [a[0] + 40, a[1]], [a[0] + 28, a[1]]], "rgba(255,255,255,.4)"); for (let j = 0; j < 3; j++) { const X = a[0] + 9 + j * 15, Yy = b[1] - 5; g.fillStyle = "#4C6FA0"; g.beginPath(); g.arc(X, Yy - 9, 4.2, 0, 6.3); g.fill(); g.beginPath(); g.roundRect(X - 6, Yy - 6, 12, 16, 5); g.fill(); } g.restore(); }
      mur3(-1.3, 1.3, 0, 5, z - 0.05, "#8F84C8"); mur3(-1.1, -0.05, 0, 4.7, z - 0.06, "#D9D4F0"); mur3(0.05, 1.1, 0, 4.7, z - 0.06, "#D9D4F0"); mur3(-0.85, -0.3, 2.6, 4.1, z - 0.07, "#7FB2D8"); mur3(0.3, 0.85, 2.6, 4.1, z - 0.07, "#7FB2D8"); const q = p(0, 5.7, z - 0.1); g.fillStyle = N; g.beginPath(); g.roundRect(q[0] - 26, q[1] - 7, 52, 14, 4); g.fill(); texte(g, "ZAC · 31 Pa", q[0], q[1] + 0.5, 7.5, "#7CF0B4");
    } else if (L.lieu === "brume") {
      halo(230, 110, 120, "rgba(255,252,235,.95)", "rgba(255,250,230,0)"); g.fillStyle = "rgba(255,255,246,.95)"; g.beginPath(); g.arc(230, 110, 15, 0, 6.3); g.fill(); colline(158, 14, "#C3CED6", 50, 2); for (let k = 0; k < 3; k++) { const z = c.D + 40 - k * 12, col = ["#AFBFC6", "#94A9AE", "#768F92"][k]; for (let i = 0; i < 13; i++) sapin(-17 + i * 2.8 + h() * 1.6, z, 6 + h() * 3, col); const y = p(0, 0, z)[1]; g.fillStyle = deg(y - 34, y + 4, "rgba(235,238,238,0)", "rgba(235,238,238,.72)"); g.fillRect(0, y - 34, W, 40); }
    }
    if (D.gradins) {
      if (D.nuit) for (let i = 0; i < 46; i++) { g.fillStyle = "rgba(255,255,255," + (0.3 + 0.6 * h()) + ")"; g.beginPath(); g.arc(h() * W, 58 + h() * 44, 0.5 + h() * 0.8, 0, 6.3); g.fill(); }
      if (L.lieu === "stade") { nuage(66, 78, 15, "rgba(255,255,255,.9)"); nuage(250, 72, 18, "rgba(255,255,255,.85)"); } if (L.lieu === "pluie") for (let i = 0; i < 9; i++) nuage(h() * W, 62 + h() * 26, 20 + h() * 18, i % 2 ? "rgba(48,56,78,.55)" : "rgba(90,102,126,.5)");
      if (L.lieu === "neige") for (let i = 0; i < 16; i++) sapin(-16 + i * 2.2 + h(), c.D + 30, 11 + h() * 3, i % 2 ? "#1F4A5E" : "#28586B", 1);
      // Les gradins, rangée par rangée, puis la casquette et ses projecteurs.
      for (let r = 9; r >= 0; r--) { const z = c.D + 7.5 + r * 0.95, y = 0.9 + r * 0.62; mur3(-16, 16, y - 0.65, y + 0.1, z, D.gradins[r % 2]); mur3(-16, 16, y + 0.04, y + 0.1, z, "rgba(255,255,255,.13)"); } for (const x of [-6.5, 0, 6.5]) for (let r = 0; r < 10; r++) mur3(x - 0.35, x + 0.35, 0.9 + r * 0.62 - 0.6, 0.9 + r * 0.62 + 0.1, c.D + 7.45 + r * 0.95, r % 2 ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.1)");
      if (D.sombre || D.nuit) for (const x of [-7.6, 7.6]) projecteur(x, c.D + 17.5, 8.9); if (D.or) for (const x of [-2.7, 2.7]) projecteur(x, c.D + 17.5, 9.3);
    }
    // Le sol : bandes de tonte en perspective, lumière, grain.
    const y0 = p(0, 0, c.D + (D.dedans ? 9 : 7.5))[1]; g.fillStyle = D.herbe[1]; g.fillRect(0, y0, W, H - y0);
    if (D.dedans) { for (let i = -14; i < 14; i++) for (let j = -7; j < (c.D + 9) / 1.5; j++) if ((i + j) % 2) { const a = p(i * 1.5, 0, j * 1.5), b = p(i * 1.5 + 1.5, 0, j * 1.5), d = p(i * 1.5 + 1.5, 0, j * 1.5 + 1.5), e = p(i * 1.5, 0, j * 1.5 + 1.5); if (a[1] < H + 200) poly([a, b, d, e], D.herbe[0]); } for (const x of [40, 126, 236, 322]) { const q = g.createLinearGradient(x - 26, 0, x + 26, 0); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.5, "rgba(255,255,255,.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(x - 26, y0, 52, H - y0); } g.fillStyle = deg(y0, y0 + 50, "rgba(120,110,190,.25)", "rgba(120,110,190,0)"); g.fillRect(0, y0, W, 50); }
    else {
      for (let z = c.D + 7.5; z > -8; z -= 1.55) if (Math.round((c.D + 7.5 - z) / 1.55) % 2) { const a = p(-30, 0, z), b = p(30, 0, z), d = p(30, 0, z - 1.55), e = p(-30, 0, z - 1.55); poly([a, b, d, e], D.herbe[0]); }
      for (let i = 0; i < 1900; i++) { const u = h(), y = y0 + 2 + (H - y0) * Math.pow(u, 1.5), k = (y - HOR) / 430, x = h() * W; g.strokeStyle = D.blanc ? (i % 3 ? "rgba(130,160,205,.22)" : "rgba(255,255,255,.8)") : i % 2 ? "rgba(12,60,40,.2)" : "rgba(210,255,170,.2)"; g.lineWidth = 0.5 + k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (h() - 0.5) * 5 * k, y - 1 - 8 * k * h()); g.stroke(); }
      g.fillStyle = deg(y0, H, D.nuit ? "rgba(255,255,240,.08)" : "rgba(255,255,220,.16)", "rgba(255,255,255,0)", "rgba(20,10,70,.26)"); g.fillRect(0, y0, W, H - y0);
      if (D.nuit) for (const k of [-1, 1]) { const q = g.createLinearGradient(180 + k * 170, 90, 180 - k * 40, 470); q.addColorStop(0, D.or ? "rgba(255,236,170,.2)" : "rgba(235,243,255,.17)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(180 + k * 150, 84); g.lineTo(180 + k * 176, 84); g.lineTo(180 + k * 60, 520); g.lineTo(180 - k * 180, 400); g.fill(); const u = g.createRadialGradient(180, 1100, 20, 180, 1100, 620); u.addColorStop(0, D.or ? "rgba(255,240,180,.2)" : "rgba(240,250,255,.15)"); u.addColorStop(1, "rgba(255,255,255,0)"); g.save(); g.scale(1, 0.32); g.fillStyle = u; g.fillRect(0, y0 / 0.32, W, (H - y0) / 0.32); g.restore(); }
      const use = D.blanc ? "rgba(150,175,210,.4)" : "rgba(146,118,66,.36)"; for (const [x, z, a, b] of [[0, c.D - 0.4, 2.6, 0.7], [c.bx, -0.2, 0.7, 0.5]]) { const q = p(x, 0, z); g.fillStyle = use; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(q[0] + (h() - 0.5) * 8, q[1], a * q[2] * (1 - i * 0.22), b * q[2] * 0.22 * (1 - i * 0.2), 0, 0, 6.3); g.fill(); } }
      if (L.lieu === "plage") { const s = 246 + dx * 0.6; g.fillStyle = "rgba(255,190,110,.16)"; g.beginPath(); g.moveTo(s - 26, y0); g.lineTo(s + 26, y0); g.lineTo(s + 150, H); g.lineTo(s - 190, H); g.fill(); }
      if (D.sombre) for (const [x, z, a] of [[-2.6, 5, 1.1], [3, 7.4, 1.3], [1.5, 1.4, 0.8], [-3.6, 9, 0.9], [-1.4, -1.8, 0.7]]) { const q = p(x + c.bx * (1 - z / c.D), 0, z), rx = a * q[2], ry = rx * 0.2; g.fillStyle = "rgba(150,170,200,.55)"; g.beginPath(); g.ellipse(q[0], q[1], rx, ry, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(240,246,255,.65)"; g.beginPath(); g.ellipse(q[0] - rx * 0.2, q[1] - ry * 0.15, rx * 0.5, ry * 0.32, 0, 0, 6.3); g.fill(); }
    }
    // Les lignes de craie, en volume plat : chacune est un ruban posé au sol.
    const craie = D.blanc ? "#D8402B" : D.dedans ? "#5B49A8" : "rgba(255,252,240,.92)", ruban = (x0, z0, x1, z1, l) => { const n = Math.hypot(x1 - x0, z1 - z0), a = -(z1 - z0) / n * l, b = (x1 - x0) / n * l; poly([p(x0 - a, 0, z0 - b), p(x1 - a, 0, z1 - b), p(x1 + a, 0, z1 + b), p(x0 + a, 0, z0 + b)], craie); };
    ruban(-16, c.D, 16, c.D, 0.07); ruban(-9.2, c.D - 5.5, 9.2, c.D - 5.5, 0.06); ruban(-9.2, c.D - 5.5, -9.2, c.D, 0.06); ruban(9.2, c.D - 5.5, 9.2, c.D, 0.06); if (c.D > 14) { ruban(-20, c.D - 14.6, 20, c.D - 14.6, 0.06); const q = p(0, 0, c.D - 11); g.fillStyle = craie; g.beginPath(); g.ellipse(q[0], q[1], 0.16 * q[2], 0.05 * q[2], 0, 0, 6.3); g.fill(); } const s = p(c.bx, 0, 0); g.fillStyle = craie; g.beginPath(); g.ellipse(s[0], s[1], 0.24 * s[2], 0.1 * s[2], 0, 0, 6.3); g.fill();
    // Les panneaux, derrière la cage.
    if (!D.dedans && L.lieu !== "plage") { const z = c.D + 5.2, m = L.lieu === "brume" || L.lieu === "pre" ? 0.75 : 0.95; for (let i = -4; i < 4; i++) { const x = i * 3.2, cl = D.or ? [N, "#7A2A6E", "#A57A1E"] : D.nuit ? [N, "#3E2FA0", "#D2552B"] : [C, V, Y], f = cl[(i + 9) % 3], q = mur3(x, x + 3.14, 0.02, m, z, f); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(q[0], q[1], q[2], q[3] * 0.18); g.fillStyle = "rgba(20,8,70,.2)"; g.fillRect(q[0], q[1] + q[3], q[2], 2.4); g.save(); g.beginPath(); g.rect(q[0], q[1], q[2], q[3]); g.clip(); texte(g, ["LOT LIBÉRÉ", "SCELLÉ", "ZÉRO GERME", "DOSE JUSTE"][(i + 8) % 4], q[0] + q[2] / 2, q[1] + q[3] / 2 + 0.6, Math.min(8.6, q[3] * 0.66), D.nuit || D.or ? Y : N); g.restore(); } }
    return cv;
  }
  // Le public : trois calques, qui ondulent et sautent à contretemps.
  function foule(L, c) {
    const D = LIEUX[L.lieu]; if (!D.gradins) return null; const E = 2, h = suiteAlea(5 + L.n), Q = [0, 1, 2].map(() => { const cv = document.createElement("canvas"); cv.width = W * E; cv.height = 140 * E; const g = cv.getContext("2d"); g.scale(E, E); g.translate(0, -60); return [cv, g]; });
    for (let r = 9; r >= 0; r--) for (let i = 0; i < 34; i++) { const X = -12.2 + i * 0.74 + (r % 2) * 0.37 + (h() - 0.5) * 0.16; if ([-6.5, 0, 6.5].some(x => Math.abs(x - X) < 0.5) || h() < 0.07) continue; const [x, y, k] = projeter(c, X, 0.9 + r * 0.62, c.D + 7.4 + r * 0.95); if (x < -12 || x > W + 12) continue; const g = Q[(i + r * 2) % 3][1], m = D.or && h() < 0.4 ? Y : MAILLOTS[Math.floor(h() * 8)], t = k; g.globalAlpha = D.sombre ? 0.75 : D.nuit ? 0.86 : 1;
      g.fillStyle = m; g.beginPath(); g.roundRect(x - 0.27 * t, y - 0.42 * t, 0.54 * t, 0.62 * t, 0.16 * t); g.fill(); g.fillStyle = "rgba(20,8,70,.22)"; g.fillRect(x + D.cote * -0.27 * t - (D.cote > 0 ? 0 : 0.14 * t), y - 0.36 * t, 0.14 * t, 0.5 * t); g.fillStyle = PEAUX[Math.floor(h() * 4)]; g.beginPath(); g.arc(x, y - 0.6 * t, 0.2 * t, 0, 6.3); g.fill(); const b = h(); if (b < 0.35) { g.fillStyle = b < 0.12 ? R : b < 0.24 ? B : N; g.beginPath(); g.arc(x, y - 0.66 * t, 0.21 * t, Math.PI, 6.3); g.fill(); if (b < 0.12) { g.fillStyle = C; g.beginPath(); g.arc(x, y - 0.88 * t, 0.07 * t, 0, 6.3); g.fill(); } }
      if (D.sombre && h() < 0.16) { g.fillStyle = MAILLOTS[Math.floor(h() * 8)]; g.beginPath(); g.arc(x, y - 0.62 * t, 0.62 * t, Math.PI, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.arc(x - 0.2 * t, y - 0.62 * t, 0.36 * t, Math.PI, 6.3); g.fill(); } else if (h() < 0.1) { g.strokeStyle = D.or ? Y : O; g.lineWidth = 0.15 * t; g.beginPath(); g.moveTo(x - 0.5 * t, y - 0.8 * t); g.lineTo(x + 0.5 * t, y - 0.8 * t); g.stroke(); } }
    return Q.map(q => q[0]);
  }

  /* --- Les corps : des articulations en mètres, reliées par des membres arrondis et éclairés --- */
  const lie = (a, b, u) => { const r = {}; for (const k in a) r[k] = [mel(a[k][0], b[k][0], u), mel(a[k][1], b[k][1], u)]; return r; };
  // Une silhouette debout : tête, épaules, bassin, coudes, mains, genoux, pieds (g : gauche de l'image, d : droite).
  const DEBOUT = { t: [0, 1.7], eg: [-0.24, 1.42], ed: [0.24, 1.42], b: [0, 0.92], cg: [-0.4, 1.15], cd: [0.4, 1.15], mg: [-0.36, 0.88], md: [0.36, 0.88], gg: [-0.14, 0.48], gd: [0.14, 0.48], pg: [-0.17, 0.04], pd: [0.17, 0.04] };
  const variante = o => Object.assign({}, DEBOUT, o);
  const PRET = variante({ t: [0, 1.56], eg: [-0.28, 1.28], ed: [0.28, 1.28], b: [0, 0.8], cg: [-0.56, 1.1], cd: [0.56, 1.1], mg: [-0.7, 1.32], md: [0.7, 1.32], gg: [-0.32, 0.44], gd: [0.32, 0.44], pg: [-0.36, 0.04], pd: [0.36, 0.04] });
  const JOIE = variante({ eg: [-0.19, 1.42], ed: [0.19, 1.42], cg: [-0.44, 1.7], cd: [0.44, 1.7], mg: [-0.5, 2.05], md: [0.5, 2.05] }), DEPIT = variante({ eg: [-0.19, 1.38], ed: [0.19, 1.38], t: [0.02, 1.62], cg: [-0.42, 1.62], cd: [0.42, 1.62], mg: [-0.14, 1.78], md: [0.14, 1.78] });
  function corps(ctx, J, px, S, q, lum, cote) {
    const m = (a, b, w, col) => { const A = px(a), Z = px(b), l = w * S; ctx.lineCap = "round"; ctx.strokeStyle = N; ctx.lineWidth = l + Math.max(1.5, 0.045 * S); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Z[0], Z[1]); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = l; ctx.stroke(); ctx.strokeStyle = "rgba(20,8,70,.2)"; ctx.lineWidth = l * 0.42; ctx.beginPath(); ctx.moveTo(A[0] - cote * l * 0.26, A[1]); ctx.lineTo(Z[0] - cote * l * 0.26, Z[1]); ctx.stroke(); ctx.strokeStyle = lum; ctx.lineWidth = l * 0.22; ctx.beginPath(); ctx.moveTo(A[0] + cote * l * 0.28, A[1]); ctx.lineTo(Z[0] + cote * l * 0.28, Z[1]); ctx.stroke(); };
    const g = q.gros || 1, milieu = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u)], bg = [J.b[0] + (J.eg[0] - J.ed[0]) * 0.25, J.b[1] + (J.eg[1] - J.ed[1]) * 0.25], bd = [2 * J.b[0] - bg[0], 2 * J.b[1] - bg[1]];
    for (const [h, k, p] of [[bg, J.gg, J.pg], [bd, J.gd, J.pd]]) { m(k, p, 0.13 * g, q.bas); m(h, k, 0.19 * g, q.short); const P0 = px(p); ctx.fillStyle = q.pied || N; ctx.beginPath(); ctx.ellipse(P0[0], P0[1], 0.13 * S * g, 0.075 * S * g, 0, 0, 6.3); ctx.fill(); }
    if (q.dos) for (const [e, c, w] of [[J.eg, J.cg, J.mg], [J.ed, J.cd, J.md]]) { m(c, w, 0.1 * g, q.peau); m(e, c, 0.14 * g, q.maillot); }
    // Le torse : un trapèze arrondi, ombré du côté opposé à la lumière.
    const T = [J.eg, J.ed, bd, bg].map(px), tr = () => { ctx.beginPath(); ctx.moveTo(T[0][0], T[0][1]); for (const i of [1, 2, 3]) ctx.lineTo(T[i][0], T[i][1]); ctx.closePath(); }; ctx.lineJoin = "round"; tr(); ctx.strokeStyle = N; ctx.lineWidth = 0.2 * S * g + Math.max(1.5, 0.045 * S); ctx.stroke(); ctx.strokeStyle = ctx.fillStyle = q.maillot; ctx.lineWidth = 0.2 * S * g; ctx.stroke(); ctx.fill();
    const ax = px(milieu(J.eg, J.ed, 0.5)), bx = px(J.b), an = Math.atan2(bx[1] - ax[1], bx[0] - ax[0]) - Math.PI / 2, lt = Math.hypot(bx[0] - ax[0], bx[1] - ax[1]); ctx.save(); ctx.translate((ax[0] + bx[0]) / 2, (ax[1] + bx[1]) / 2); ctx.rotate(an); ctx.fillStyle = "rgba(20,8,70,.18)"; ctx.beginPath(); ctx.ellipse(-cote * 0.22 * S * g, 0, 0.12 * S * g, lt * 0.62, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = lum; ctx.beginPath(); ctx.ellipse(cote * 0.22 * S * g, -lt * 0.1, 0.05 * S * g, lt * 0.42, 0, 0, 6.3); ctx.fill(); if (q.motif) q.motif(S * g, lt); ctx.restore();
    if (!q.dos) for (const [e, c, w] of [[J.eg, J.cg, J.mg], [J.ed, J.cd, J.md]]) { m(c, w, 0.11 * g, q.manche || q.maillot); m(e, c, 0.14 * g, q.maillot); }
    const t = px(J.t); m(milieu(J.eg, J.ed, 0.5), J.t, 0.1 * g, q.dos ? q.peau : q.manche || q.maillot); ctx.save(); ctx.translate(t[0], t[1]); ctx.rotate(an); q.tete(S * g); ctx.restore();
    for (const w of [J.mg, J.md]) { const M = px(w), r = (q.gant ? 0.17 : 0.075) * S * g; if (q.gant) { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(M[0], M[1], r + 1.2, 0, 6.3); ctx.fill(); } ctx.fillStyle = q.gant || q.peau; ctx.beginPath(); ctx.arc(M[0], M[1], r, 0, 6.3); ctx.fill(); ctx.fillStyle = lum; ctx.beginPath(); ctx.arc(M[0] + cote * r * 0.3, M[1] - r * 0.35, r * 0.4, 0, 6.3); ctx.fill(); }
  }
  // L'habit de chaque gardien : couleur, casque, ce qui le trahit (visière qui regarde).
  function habits(ctx, tv) {
    const casque = (S, r, col, forme) => { ctx.fillStyle = N; ctx.beginPath(); if (forme === "tube") ctx.roundRect(-r - 1.4, -r * 1.7 - 1.4, 2 * r + 2.8, r * 2.7 + 2.8, r * 0.4); else ctx.arc(0, 0, r + 1.4, 0, 6.3); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); if (forme === "tube") ctx.roundRect(-r, -r * 1.7, 2 * r, r * 2.7, r * 0.35); else ctx.arc(0, 0, r, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.55, r * 0.3, r * 0.16, -0.6, 0, 6.3); ctx.fill(); };
    const visiere = (r, reg, col) => { ctx.fillStyle = "#150A3C"; ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.32, r * 1.64, r * 0.72, r * 0.34); ctx.fill(); ctx.fillStyle = col; for (const k of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc((k + reg * 0.34) * r, r * 0.04, r * 0.17, 0, 6.3); ctx.fill(); } };
    const de = (maillot, manche, gant, tete, motif, o) => Object.assign({ maillot, manche, gant, short: "#3A2A7E", bas: maillot, peau: PEAUX[0], tete, motif }, o);
    return {
      rodage: r0 => de("#8CC8E8", "#8CC8E8", Y, S => { const r = 0.21 * S; casque(S, r, "#DDEBF5"); visiere(r, r0, "#7CF0B4"); ctx.strokeStyle = N; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 1.6); ctx.stroke(); ctx.fillStyle = O; ctx.beginPath(); ctx.arc(0, -r * 1.7, r * 0.22, 0, 6.3); ctx.fill(); }, (S, l) => { ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-0.13 * S, -0.13 * S, 0.26 * S, 0.26 * S, 2); ctx.fill(); texte(ctx, "R", 0, 0.5, 0.22 * S, R); }),
      pendule: r0 => de("#8E6BE0", "#8E6BE0", C, S => { const r = 0.21 * S; casque(S, r, "#CDBBF7"); visiere(r, r0, Y); }, (S, l) => { const a = r0 * 0.8; ctx.strokeStyle = C; ctx.lineWidth = Math.max(1, 0.035 * S); ctx.beginPath(); ctx.moveTo(0, -l * 0.4); ctx.lineTo(Math.sin(a) * 0.34 * S, -l * 0.4 + Math.cos(a) * 0.36 * S); ctx.stroke(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(Math.sin(a) * 0.34 * S, -l * 0.4 + Math.cos(a) * 0.36 * S, 0.085 * S, 0, 6.3); ctx.fill(); }),
      filtre: r0 => de("#E9EEF6", "#C7D3E6", O, S => { const r = 0.2 * S; casque(S, r, "#F7F9FD", "tube"); ctx.strokeStyle = "rgba(60,80,130,.45)"; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(i * r * 0.36, -r * 1.55); ctx.lineTo(i * r * 0.36, -r * 0.5); } ctx.stroke(); ctx.save(); ctx.translate(0, r * 0.25); visiere(r, r0, "#8FE3FF"); ctx.restore(); }, (S, l) => { ctx.strokeStyle = "rgba(60,80,130,.4)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = -3; i < 4; i++) { ctx.moveTo(i * 0.075 * S, -l * 0.45); ctx.lineTo(i * 0.075 * S, l * 0.35); } ctx.stroke(); }, { bas: "#9FB2D0" }),
      devin: r0 => de("#C2417C", "#C2417C", "#7CF0B4", S => { const r = 0.21 * S; casque(S, r, "#F3B6CF"); visiere(r, r0 * 1.2, "#FFFFFF"); ctx.fillStyle = "#6B2A9A"; ctx.beginPath(); ctx.ellipse(0, -r * 0.78, r * 1.05, r * 0.46, 0, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -r * 1.12, r * 0.7, r * 0.4, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(0, -r * 0.8, r * 0.2, 0, 6.3); ctx.fill(); }, (S, l) => texte(ctx, "?", 0, 0, 0.36 * S, Y)),
      palet: r0 => de("#EC7739", "#EC7739", B, S => { const r = 0.27 * S; casque(S, r, "#FFC9A0"); visiere(r, r0, "#FFFFFF"); ctx.fillStyle = "#B9471C"; ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 1.02, Math.PI * 1.08, Math.PI * 1.92); ctx.fill(); }, (S, l) => { ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, 0.13 * S, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.1 * S, 0); ctx.lineTo(0.1 * S, 0); ctx.stroke(); }, { gros: 1.3 }),
      miroir: r0 => de("#B8C6D8", "#94A6BE", P, S => { const r = 0.22 * S, q = ctx.createLinearGradient(-r, -r, r, r); q.addColorStop(0, "#FFFFFF"); q.addColorStop(0.45, "#8EA3C0"); q.addColorStop(0.55, "#E8F1FB"); q.addColorStop(1, "#6F86A6"); casque(S, r, q); visiere(r, r0, "#FF8FC2"); }, (S, l) => { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.moveTo(-0.16 * S, l * 0.3); ctx.lineTo(-0.04 * S, l * 0.3); ctx.lineTo(0.18 * S, -l * 0.35); ctx.lineTo(0.06 * S, -l * 0.35); ctx.fill(); }),
      sortant: r0 => de("#2F8F6B", "#2F8F6B", O, S => { const r = 0.21 * S; casque(S, r, "#9FE0C2"); visiere(r, r0, Y); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.9); ctx.lineTo(r * 0.3, -r * 0.9); ctx.lineTo(0, -r * 1.7); ctx.fill(); }, (S, l) => { ctx.strokeStyle = Y; ctx.lineWidth = 0.055 * S; ctx.beginPath(); for (const k of [-0.09, 0.07]) { ctx.moveTo(-0.13 * S, k * S); ctx.lineTo(0, (k + 0.11) * S); ctx.lineTo(0.13 * S, k * S); } ctx.stroke(); }),
    };
  }
  // Notre tireur (vu de dos, charlotte bleue, logo sur le maillot) et les tireurs d'en face.
  function tenueTireur(ctx, logo, nous, no) {
    return { dos: 1, gros: 0.86, maillot: nous ? [O, "#2C9FD6", "#A24FD8"][no % 3] : ["#4C7FD0", "#3E9B76", "#7A2A6E"][no % 3], short: nous ? N : C, bas: nous ? C : "#F2D3B8", peau: PEAUX[no % 4], pied: nous ? "#5B2BC0" : "#222", tete: S => {
      const r = 0.17 * S; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, r + 1.6, 0, 6.3); ctx.fill(); ctx.fillStyle = PEAUX[no % 4]; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill();
      if (nous) { const q = ctx.createRadialGradient(-r * 0.4, -r * 0.7, r * 0.1, 0, -r * 0.2, r * 1.3); q.addColorStop(0, "#DDF1FC"); q.addColorStop(1, "#6FB2DC"); ctx.fillStyle = q; ctx.beginPath(); ctx.ellipse(0, -r * 0.28, r * 1.2, r * 0.98, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(i * r * 0.36, r * 0.55); ctx.quadraticCurveTo(i * r * 0.5, -r * 0.2, i * r * 0.2, -r * 1.1); } ctx.stroke(); } else { ctx.fillStyle = ["#3B2413", "#1B1330", "#A8622A"][no % 3]; ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 1.02, Math.PI * 0.92, Math.PI * 2.08); ctx.fill(); } },
      motif: (S, l) => { if (!nous) return texte(ctx, String(no % 9 + 2), 0, 0, 0.32 * S, no % 3 === 2 ? Y : C); const r = 0.17 * S; if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -r, -r, 2 * r, 2 * r); else texte(ctx, "9", 0, 0, 0.32 * S, C); } };
  }

  /* --- Les pinceaux : cage, corps, ballon, viseur, temps qu'il fait. Ils servent à la partie et aux cartes de règles ; regler() leur donne l'état du moment. --- */
  const gouttes = Array.from({ length: 60 }, (_, i) => [(i * 97 + 13) % W, (i * 151) % H, 0.5 + (i * 37 % 50) / 60, i * 1.7]);
  function pinceaux(ctx, logo, calme) {
    let s, L, D, c, tv = 0, choc = null, trace = [], zoom = 1; const P3 = (x, y, z) => projeter(c, x, y, z), regler = o => { ({ s, L, D, c, tv, choc, trace, zoom } = o); };
    /* --- La cage --- */
    const ondule = (x, y) => { if (!choc) return 0; const d2 = (x - choc.x) ** 2 + (y - choc.y) ** 2, t = tv - choc.t; return Math.exp(-d2 / 0.9) * (calme ? 0.35 : 0.75 * Math.exp(-2.6 * t) * (0.55 + 0.45 * Math.cos(t * 13)) + 0.15 * Math.exp(-t)); };
    function filet() {
      const F = (x, v) => { const y = v < 0.25 ? HG : HG * (1 - (v - 0.25) / 0.75), z = v < 0.25 ? v / 0.25 * 0.95 : 0.95 + (v - 0.25) / 0.75 * 0.75; return P3(x * (v < 0.25 ? 1 : 1), y, c.D + z + ondule(x, y)); };
      const clair = D.dedans || D.blanc || L.lieu === "brume"; ctx.fillStyle = clair ? "rgba(70,60,130,.12)" : "rgba(15,8,60,.2)"; ctx.beginPath(); [[-LG, 0, 0], [-LG, HG, 0], [LG, HG, 0], [LG, 0, 0]].forEach((q, i) => { const a = P3(q[0], q[1], c.D + q[2]); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); }); ctx.fill();
      ctx.strokeStyle = clair ? "rgba(38,7,109,.42)" : "rgba(255,255,255,.62)"; ctx.lineWidth = 0.75; ctx.beginPath(); const nx = 20, nv = 12, G0 = []; for (let j = 0; j <= nv; j++) G0.push(Array.from({ length: nx + 1 }, (_, i) => F(-LG + 2 * LG * i / nx, j / nv)));
      for (let j = 1; j <= nv; j++) for (let i = 0; i <= nx; i++) { const q = G0[j][i]; if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } for (let i = 0; i <= nx; i++) for (let j = 0; j <= nv; j++) { const q = G0[j][i]; if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      for (const x of [-LG, LG]) { for (let j = 1; j < 7; j++) { const y = HG * j / 7, a = P3(x, y, c.D), b = P3(x, y, c.D + 1.7 - 0.75 * y / HG); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } for (let j = 1; j < 4; j++) { const a = P3(x, 0, c.D + j * 0.42), b = P3(x, HG, c.D + j * 0.24); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } } ctx.stroke();
      ctx.strokeStyle = clair ? "#8A80B8" : "#C9C6DE"; ctx.lineWidth = 1.6; ctx.beginPath(); for (const x of [-LG, LG]) { const a = P3(x, HG, c.D), b = P3(x, HG, c.D + 0.95), d = P3(x, 0, c.D + 1.7), e = P3(x, 0, c.D); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); } const a = P3(-LG, 0, c.D + 1.7), b = P3(LG, 0, c.D + 1.7); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    function montants() {
      const a = P3(-LG, 0, c.D), b = P3(-LG, HG, c.D), d = P3(LG, HG, c.D), e = P3(LG, 0, c.D), l = Math.max(3.6, 0.17 * a[2]);
      for (const [ox, oz, f] of D.ombres) for (const x of [-LG, LG]) { const q = P3(x, 0, c.D), z = P3(x + ox * HG, 0, c.D + oz * HG); ctx.strokeStyle = "rgba(20,8,70," + f + ")"; ctx.lineWidth = l * 0.8; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(z[0], z[1]); ctx.stroke(); }
      const vibre = choc && choc.fer && !calme ? Math.sin((tv - choc.t) * 60) * 1.6 * Math.exp(-5 * (tv - choc.t)) : 0; ctx.save(); ctx.translate(vibre, 0); ctx.lineJoin = "round"; ctx.lineCap = "round"; const tr = (dx, dy) => { ctx.beginPath(); ctx.moveTo(a[0] + dx, a[1] + dy); ctx.lineTo(b[0] + dx, b[1] + dy); ctx.lineTo(d[0] + dx, d[1] + dy); ctx.lineTo(e[0] + dx, e[1] + dy); ctx.stroke(); };
      ctx.strokeStyle = N; ctx.lineWidth = l + 2.4; tr(0, 0); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = l; tr(0, 0); ctx.strokeStyle = "rgba(80,70,140,.42)"; ctx.lineWidth = l * 0.34; tr(-D.cote * l * 0.3, l * 0.3); if (L.lieu === "plage" || D.or) { ctx.strokeStyle = "rgba(255,196,96,.75)"; ctx.lineWidth = l * 0.24; tr(D.cote * l * 0.3, -l * 0.28); } if (D.blanc) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b[0], b[1] - l * 0.7); ctx.lineTo(d[0], d[1] - l * 0.7); ctx.stroke(); } ctx.restore();
    }
    const disque = (x, y, z, r, a, col) => { const q = P3(x, y, z); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], r * q[2], 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; return q; };
    function cibles() {
      for (const [k, or] of [[s.cible, 0], [s.or, 1]]) { if (!k || s.phase === "elan" || s.gants) continue; const b = calme ? 1 : 1 + 0.05 * Math.sin(tv * 5), z = c.D + 0.02; disque(k.x, k.y, z, k.r * 1.35 * b, 0.22, or ? Y : "#7CF0B4"); disque(k.x, k.y, z, k.r * b, 0.95, N); disque(k.x, k.y, z, k.r * 0.9 * b, 1, or ? Y : R); disque(k.x, k.y, z, k.r * 0.62 * b, 1, or ? "#FFF6C2" : C); const q = disque(k.x, k.y, z, k.r * 0.33 * b, 1, or ? "#B98A1E" : R); if (or) texte(ctx, "+", q[0], q[1] + 0.5, 0.62 * q[2], C); }
    }
    // Une zone de la cage : panneau allumé, ampoules aux coins, sa valeur (ou une coche, ou son numéro). al : force de la lumière.
    function panneau(k, col, mot, al, coche) {
      const z = ZONES[k], Z = c.D + 0.02, a = P3(z[0] - z[2], z[1] + z[3], Z), b = P3(z[0] + z[2], z[1] - z[3], Z), l = b[0] - a[0], h = b[1] - a[1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(a[0], a[1], l, h, 5); ctx.save(); ctx.globalAlpha = al * 0.68; if (!calme) { ctx.shadowColor = col; ctx.shadowBlur = 14; } ctx.fill(); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
      for (const [x, y] of [[a[0], a[1]], [b[0], a[1]], [a[0], b[1]], [b[0], b[1]]]) { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.3); ctx.fill(); ctx.fillStyle = "#FFFBE0"; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.3); ctx.fill(); }
      if (coche) { ctx.lineCap = ctx.lineJoin = "round"; for (const [w, cl] of [[8, N], [4.4, "#FFFFFF"]]) { ctx.strokeStyle = cl; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(mx - 9, my); ctx.lineTo(mx - 2, my + 7); ctx.lineTo(mx + 10, my - 8); ctx.stroke(); } } else { ctx.font = "800 24px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 6; ctx.strokeText(mot, mx, my + 1); ctx.fillStyle = "#FFFFFF"; ctx.fillText(mot, mx, my + 1); } ctx.restore();
    }
    // Les deux lucarnes, à leur taille du moment, avec leur prime : elles rapetissent quand on y revient, et valent plus.
    function lucarnes() {
      if (L.mode === "chrono" || s.zones || s.seq || s.fant || s.gants || s.phase === "elan") return;
      for (const i of [0, 1]) { const q = coin(s, i), m = i ? 1 : -1, a = P3(m * q.x, q.y, c.D + 0.02), b = P3(m * LG, HG, c.D + 0.02), x = Math.min(a[0], b[0]), l = Math.abs(a[0] - b[0]), h = a[1] - b[1], y = b[1]; ctx.fillStyle = "rgba(255,214,64,.26)"; ctx.fillRect(x, y, l, h); ctx.setLineDash([4, 3]); for (const [w, col] of [[3.4, N], [1.8, Y]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(x, y, l, h); } ctx.setLineDash([]); }
    }
    function zones() {
      if (s.gants || s.phase === "elan") return; const bat = calme ? 1 : 0.92 + 0.08 * Math.sin(tv * 4), v = s.tir;
      if (s.zones) { const fin = s.zones.t < 0.7 && /place|vise/.test(s.phase) ? 0.45 + 0.55 * borne(s.zones.t / 0.7, 0, 1) : 1; for (const k of s.zones.k) panneau(k, ZONES[k][4] === 3 ? Y : "#6FD3FF", "x" + ZONES[k][4], bat * fin); }
      if (s.fant) { panneau(s.fant.vert, "#5CF0A0", "", bat, 1); fantome(s.fant.x); }
      if (s.seq) s.seq.forEach((k, i) => { const fait = i < s.si; if (!fait) panneau(k, i === s.si ? Y : "#B9A6F0", String(i + 1), i === s.si ? bat : 0.42); else if (v && v.zone === k && s.phase === "bilan") panneau(k, "#5CF0A0", "", 1, 1); });
    }
    // Le gardien fantôme : l'hologramme rouge d'un gardien bras écartés, dans une colonne hachurée barrée d'une croix, qui glisse devant le filet.
    function fantome(x) {
      const Z = c.D + 0.01, a = P3(x - FANT.l, FANT.h, Z), b = P3(x + FANT.l, 0, Z), l = b[0] - a[0], h = b[1] - a[1], mx = (a[0] + b[0]) / 2, S = b[2]; ctx.save(); ctx.beginPath(); ctx.roundRect(a[0], a[1], l, h, 7); ctx.fillStyle = "rgba(214,34,44,.5)"; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = "#FF8F87"; ctx.lineWidth = 2.6; ctx.setLineDash([7, 4]); ctx.lineDashOffset = calme ? 0 : -tv * 14; ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(255,205,200,.4)"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = -h; i < l; i += 10) { ctx.moveTo(a[0] + i, b[1]); ctx.lineTo(a[0] + i + h, a[1]); } ctx.stroke(); ctx.restore();
      ctx.globalAlpha *= 0.82; const f = calme ? 0 : 0.05 * Math.sin(tv * 3), J = {}; for (const k in PRET) J[k] = [PRET[k][0], PRET[k][1] + 0.14 + f]; ctx.lineCap = ctx.lineJoin = "round"; const m = (p, q, w) => { ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(mx + J[p][0] * S, b[1] - J[p][1] * S); ctx.lineTo(mx + J[q][0] * S, b[1] - J[q][1] * S); ctx.stroke(); }; ctx.strokeStyle = ctx.fillStyle = "#FFD3CD";
      for (const [p, q, w] of [["eg", "ed", 0.24], ["eg", "b", 0.26], ["ed", "b", 0.26], ["eg", "cg", 0.13], ["cg", "mg", 0.13], ["ed", "cd", 0.13], ["cd", "md", 0.13], ["b", "gg", 0.17], ["gg", "pg", 0.13], ["b", "gd", 0.17], ["gd", "pd", 0.13]]) m(p, q, w); ctx.beginPath(); ctx.arc(mx, b[1] - J.t[1] * S - 1, 0.2 * S, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
      const y = b[1] - 1 * S, r = l * 0.2; for (const [e, col] of [[9, "#FFFFFF"], [5, "#C81E2B"]]) { ctx.strokeStyle = col; ctx.lineWidth = e; ctx.beginPath(); ctx.moveTo(mx - r, y - r); ctx.lineTo(mx + r, y + r); ctx.moveTo(mx + r, y - r); ctx.lineTo(mx - r, y + r); ctx.stroke(); } ctx.restore();
    }
    // La jauge du tir, en arc au-dessus du ballon : orange à crans, vert épais à coche, rouge à croix ; l'aiguille est le moment du lâcher.
    function jauge(x, y, R, h, k) {
      const t1 = REG.t1 * 0.93, t2 = REG.t1 + fen(s), T = [0, t1 - REG.avant, t1, t2, t2 + REG.apres, t2 + REG.apres + 0.35], fin = T[5], an = q => Math.PI * (1.12 + 0.76 * borne(q / fin, 0, 1)), arc = (a, b, col, l) => { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, R, an(a), an(b)); ctx.stroke(); }, pt = (q, r) => [x + Math.cos(an(q)) * r, y + Math.sin(an(q)) * r];
      ctx.save(); ctx.lineCap = "round"; arc(0, fin, N, 13 * k); ctx.lineCap = "butt"; arc(0, T[1], "#E2534A", 6 * k); arc(T[1], T[2], O, 7 * k); arc(T[2], T[3], "#39D98A", 9.5 * k); arc(T[3], T[4], O, 7 * k); arc(T[4], fin, "#E2534A", 6 * k);
      ctx.strokeStyle = N; ctx.lineWidth = 1.5 * k; ctx.beginPath(); for (const [a, b] of [[T[1], T[2]], [T[3], T[4]]]) for (const u of [0.33, 0.67]) { const q = mel(a, b, u), A = pt(q, R - 3.5 * k), B = pt(q, R + 3.5 * k); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); } ctx.stroke();
      { const [q0, q1] = coeurVert(s); arc(q0, q1, "#FFE27A", 9.5 * k); }
      const v = pt((T[2] + T[3]) / 2, R), e = pt(fin, R); ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = N; ctx.lineWidth = 2.2 * k; ctx.beginPath(); ctx.moveTo(v[0] - 4 * k, v[1]); ctx.lineTo(v[0] - 1 * k, v[1] + 3 * k); ctx.lineTo(v[0] + 4.5 * k, v[1] - 3 * k); ctx.stroke(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2 * k; ctx.beginPath(); for (const q of [-1, 1]) { ctx.moveTo(e[0] - 3 * k, e[1] - 3 * k * q); ctx.lineTo(e[0] + 3 * k, e[1] + 3 * k * q); } ctx.stroke();
      { const T = Math.max(8, Math.round(13 * k)), b = an(fin) + (T * 0.85 + 8 * k + 2) / R; picto(ctx, "force", x + Math.cos(b) * R, y + Math.sin(b) * R, T, C, { fond: true, vif: true }); } // la force, au bout de l'arc : le tireur se tient à gauche
      const g = an(h); ctx.translate(x + Math.cos(g) * (R - 9 * k), y + Math.sin(g) * (R - 9 * k)); ctx.rotate(g); ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(15 * k, 0); ctx.lineTo(-3 * k, -6 * k); ctx.lineTo(-3 * k, 6 * k); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    }
    // Le ballon d'or : halo et cercle qui se vide pendant les cinq secondes ; annoncé juste avant par un cercle fin qui se remplit.
    function dorure(x, y, r) {
      const d = s.dor; if (!d || s.phase !== "vise") return; const u = d.on ? d.reste / 5 : borne((s.tp - d.debut + 0.7) / 0.7, 0, 1); if (!d.on && s.tp > d.debut) return; if (d.on) { const q = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.3); q.addColorStop(0, "rgba(255,214,64,.75)"); q.addColorStop(1, "rgba(255,214,64,0)"); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, 6.3); ctx.fill(); }
      ctx.lineCap = "round"; for (const [l, col] of d.on ? [[8, N], [4.6, Y]] : [[3, "rgba(236,213,103,.9)"]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, r + 7, -Math.PI / 2, -Math.PI / 2 + 6.283 * u); ctx.stroke(); }
    }
    /* --- Les ombres et les personnages --- */
    function ombre(x, z, haut, larg) { for (const [ox, oz, f] of D.ombres) { const a = P3(x, 0, z), b = P3(x + ox * haut, 0, z + oz * haut), l = larg * a[2], k = Math.hypot(b[0] - a[0], b[1] - a[1]); ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); ctx.fillStyle = "rgba(20,8,70," + f + ")"; ctx.beginPath(); ctx.ellipse(k * 0.5, 0, k * 0.5 + l * 0.6, l * (0.34 + 0.3 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0])))), 0, 0, 6.3); ctx.fill(); ctx.restore(); } }
    // La pose d'un gardien : debout sur ses appuis, puis couché, le corps aligné des pieds vers les mains.
    function poseGardien(g, taille, pen) {
      const dx = g.hx - g.x0, av = Math.max(Math.abs(dx) / 1.15, Math.abs(g.hy - 1.35 * taille) / 1.5), u = doux(av), sy = taille, bob = calme || u > 0.05 ? 0 : 0.03 * Math.sin(tv * 7), pr = {}; for (const k in PRET) pr[k] = [g.x0 + PRET[k][0] * (sy < 1 ? 1.1 : 1) + pen * 0.2 * PRET[k][1] / 1.5, PRET[k][1] * sy + (k[0] === "p" ? 0 : bob)];
      if (u < 0.02) return pr; const f = pieds(g), l = Math.hypot(g.hx - f.x, g.hy - f.y) || 1, ux = (g.hx - f.x) / l, uy = (g.hy - f.y) / l, nx = -uy, ny = ux, co = Math.sign(dx) || 1, A = (a, b) => [f.x + ux * a * l + nx * b, Math.max(0.06, f.y + uy * a * l + ny * b)];
      if (Math.abs(dx) < 0.45) { const q = {}; for (const k in pr) q[k] = pr[k].slice(); const bas = g.hy < 0.9 * taille; q.mg = [g.hx - 0.18, g.hy]; q.md = [g.hx + 0.18, g.hy]; if (bas) { for (const k of ["t", "eg", "ed", "b"]) q[k][1] *= 0.68; q.gg[0] -= 0.2; q.gd[0] += 0.2; } q.cg = [mel(q.eg[0], q.mg[0], 0.5) - 0.12, mel(q.eg[1], q.mg[1], 0.5)]; q.cd = [mel(q.ed[0], q.md[0], 0.5) + 0.12, mel(q.ed[1], q.md[1], 0.5)]; return lie(pr, q, u); }
      const cm = { t: A(0.76, 0.05), eg: A(0.66, 0.2), ed: A(0.66, -0.2), b: A(0.4, 0), cg: A(0.84, 0.17), cd: A(0.84, -0.15), mg: A(1, 0.13), md: A(1, -0.13), gg: A(0.2, 0.12), gd: A(0.24, -0.2), pg: A(0, 0.08), pd: A(0.06, -0.12) }; return lie(pr, cm, u);
    }
    const pxZ = z => q => { const a = P3(q[0], q[1], z); return [a[0], a[1]]; };
    function gardien(g, habit, taille, z, pen, os) { const J = os || poseGardien(g, taille, pen), S = P3(g.x0, 1, z)[2]; ombre(J.b[0], z, Math.max(0.5, J.t[1]), 0.5 + 0.35 * Math.abs(g.hx - g.x0) * 0.6); if (D.dedans || D.sombre) { ctx.save(); ctx.globalAlpha = 0.16; const q = P3(J.b[0], 0, z); ctx.fillStyle = habit.maillot; ctx.beginPath(); ctx.ellipse(q[0], q[1] + 13, 0.4 * S, 0.7 * S, 0, 0, 6.3); ctx.fill(); ctx.restore(); } corps(ctx, J, pxZ(z), S, habit, D.lum, D.cote); if (L.lieu === "brume") { ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = "#EEF0EE"; ctx.beginPath(); const q = P3(J.b[0], 1, z); ctx.ellipse(q[0], q[1], S * 1.4, S * 1.2, 0, 0, 6.3); ctx.fill(); ctx.restore(); } }
    // Un tireur de dos. av : élan de 0 à 1 ; fr : jambe qui frappe de 0 à 1 ; hum : 1 joie, -1 dépit ; reg : regard.
    function tirer(nous, av, fr, hum, reg, no) {
      const x0 = mel(nous ? -1.55 : -0.85, -0.42, doux(av)), z0 = mel(-1.5, -0.3, doux(av)), pas0 = av > 0.02 && av < 0.98 && !fr ? Math.sin(av * 13) : 0, r = 0.03 * (calme ? 0 : Math.sin(tv * 2.6)); let J = variante({ t: [reg * 0.09, 1.7 + r], eg: [-0.19, 1.4 + r], ed: [0.19, 1.4 + r], cg: [-0.33, 1.14 + r + 0.05 * pas0], cd: [0.33, 1.14 + r - 0.05 * pas0], b: [0.02 * pas0, 0.93], gg: [-0.14, 0.48 + 0.12 * Math.max(0, pas0)], gd: [0.14, 0.48 + 0.12 * Math.max(0, -pas0)], pg: [-0.15, 0.05 + 0.3 * Math.max(0, pas0)], pd: [0.15, 0.05 + 0.3 * Math.max(0, -pas0)], mg: [-0.36 + 0.1 * Math.abs(pas0), 0.9 + 0.24 * pas0], md: [0.36 - 0.1 * Math.abs(pas0), 0.9 - 0.24 * pas0] });
      if (fr) { const F1 = variante({ t: [-0.1, 1.64], eg: [-0.29, 1.4], ed: [0.09, 1.35], b: [-0.04, 0.9], cg: [-0.62, 1.42], cd: [0.4, 1.18], mg: [-0.9, 1.5], md: [0.52, 0.9], gd: [0.22, 0.56], pd: [0.46, 0.4], pg: [-0.12, 0.04] }), F2 = variante({ t: [-0.06, 1.68], eg: [-0.22, 1.42], ed: [0.16, 1.38], cg: [-0.46, 1.2], cd: [0.5, 1.4], mg: [-0.5, 0.95], md: [0.74, 1.44], gd: [0.2, 0.66], pd: [0.36, 0.72], pg: [-0.12, 0.04] }); J = fr < 1 ? lie(J, F1, doux(fr)) : lie(F1, F2, doux(fr - 1)); }
      if (hum) { const saut = hum > 0 && !calme ? 0.2 * Math.abs(Math.sin(tv * 8)) : 0; J = lie(J, hum > 0 ? JOIE : DEPIT, doux((s.tp - 0.15) / 0.3)); if (saut) for (const k in J) J[k] = [J[k][0], J[k][1] + saut]; }
      // Dans le repère du terrain tourné vers la cage : x reste perpendiculaire à l'axe de vue.
      const co = Math.cos(c.a), si = Math.sin(c.a), wx = s.bx + x0 * co + z0 * si, wz = -x0 * si + z0 * co; ombre(wx, wz, 1.7, 0.36); const S = P3(wx, 1, wz)[2], o = P3(wx, 0, wz); corps(ctx, J, q => [o[0] + q[0] * S, o[1] - q[1] * S], S, tenueTireur(ctx, logo, nous, no), D.lum, D.cote);
      if (!nous && reg && s.phase === "elan") { const t = [Math.max(180 - 154 / zoom, o[0] + J.t[0] * S), o[1] - J.t[1] * S - 34]; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(t[0] - 21, t[1] - 13, 42, 26, 13); ctx.fill(); ctx.fillStyle = C; for (const k of [-8, 8]) { ctx.beginPath(); ctx.ellipse(t[0] + k, t[1], 6.5, 7.5, 0, 0, 6.3); ctx.fill(); } ctx.fillStyle = N; for (const k of [-8, 8]) { ctx.beginPath(); ctx.arc(t[0] + k + reg * 3.4, t[1], 3.2, 0, 6.3); ctx.fill(); } }
    }
    function flacons() {
      const m = s.mur; m.x.forEach((x, i) => { const z = m.z, [a, b0, k] = P3(x, 0, z), b = b0 - m.j * k, l = 0.27 * k, ht = m.h * k, cl = [P, B, Y, V, P][i % 5]; ombre(x, z, m.h, 0.3);
        const cor = ctx.createLinearGradient(a - l, 0, a + l, 0); cor.addColorStop(0, "rgba(60,40,120,.75)"); cor.addColorStop(0.22, cl); cor.addColorStop(0.55, "#FFFFFF"); cor.addColorStop(0.7, cl); cor.addColorStop(1, "rgba(60,40,120,.8)"); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(a - l - 1.4, b - ht * 0.8 - 1.4, 2 * l + 2.8, ht * 0.8 + 2.8, l * 0.55); ctx.fill(); ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(a - l, b - ht * 0.8, 2 * l, ht * 0.8, l * 0.5); ctx.fill();
        ctx.fillStyle = C; ctx.fillRect(a - l, b - ht * 0.5, 2 * l, ht * 0.27); ctx.fillStyle = O; ctx.fillRect(a - l, b - ht * 0.5, 2 * l, ht * 0.05); ctx.fillStyle = "rgba(38,7,109,.18)"; ctx.fillRect(a + l * 0.5, b - ht * 0.5, l * 0.5, ht * 0.27); ctx.fillStyle = N; const cl0 = !calme && Math.sin(tv * 1.3 + i * 2) > 0.97; for (const q of [-0.36, 0.36]) { ctx.beginPath(); ctx.ellipse(a + q * l, b - ht * 0.37, l * 0.13, cl0 ? 0.6 : l * 0.2, 0, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(a - l * 0.66 - 1.2, b - ht - 1.2, l * 1.32 + 2.4, ht * 0.22 + 2.4, 3); ctx.fill(); const cap = ctx.createLinearGradient(a - l * 0.66, 0, a + l * 0.66, 0); cap.addColorStop(0, "#7D86A8"); cap.addColorStop(0.45, "#FFFFFF"); cap.addColorStop(1, "#8890B0"); ctx.fillStyle = cap; ctx.beginPath(); ctx.roundRect(a - l * 0.66, b - ht, l * 1.32, ht * 0.2, 2.4); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.roundRect(a - l * 0.62, b - ht * 0.74, l * 0.2, ht * 0.62, 2); ctx.fill(); });
    }
    function ballon(b, rot, or) {
      const [x, y, k] = P3(b.x, b.y, b.z), r = RB * k; for (const [ox, oz, f] of D.ombres) { const q = P3(b.x + ox * b.y, 0, b.z + oz * b.y), e = 1 + b.y * 0.12; ctx.fillStyle = "rgba(20,8,70," + Math.min(0.42, f * 1.35) / e + ")"; ctx.beginPath(); ctx.ellipse(q[0], q[1] + 1, RB * q[2] * 1.05 * e, RB * q[2] * 0.4 * e, 0, 0, 6.3); ctx.fill(); }
      if (b.z < 1) dorure(x, y, r); ctx.save(); ctx.translate(x, y); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, r + Math.max(0.9, r * 0.07), 0, 6.3); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.clip(); ctx.fillStyle = C; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.rotate(rot);
      if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -r * 1.04, -r * 1.04, 2.08 * r, 2.08 * r); else { ctx.fillStyle = O; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.257) * r * 0.75, Math.sin(i * 1.257) * r * 0.75, r * 0.26, 0, 6.3); ctx.fill(); } ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 6.3); ctx.fill(); } ctx.rotate(-rot); if (or) { ctx.fillStyle = "rgba(255,196,20,.62)"; ctx.fillRect(-r, -r, 2 * r, 2 * r); }
      const q = ctx.createRadialGradient(D.cote * r * 0.4, -r * 0.45, r * 0.1, 0, 0, r * 1.05); q.addColorStop(0, "rgba(255,255,255,.55)"); q.addColorStop(0.4, "rgba(255,255,255,0)"); q.addColorStop(1, "rgba(20,8,70,.52)"); ctx.fillStyle = q; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore(); ctx.restore();
    }
    // La traînée : un ruban qui suit la courbe de l'effet.
    function trainee() { if (trace.length < 2 || calme) return; for (let i = 1; i < trace.length; i++) { const a = P3(...trace[i - 1]), b = P3(...trace[i]), u = i / trace.length; ctx.strokeStyle = s.tir && s.tir.parf ? "rgba(140,255,190," + 0.55 * u + ")" : "rgba(255,236,150," + 0.45 * u + ")"; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, RB * b[2] * 1.3 * u); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
    // Le viseur : le cercle où le ballon arrivera (hors vent et pluie), et le début de sa course.
    function viseur() {
      const h = s.tenu, r = rayon(s, h), v = parfait(s, h), q = P3(s.vx, s.vy, c.D), col = v ? "#5CF0A0" : h < 0 ? C : qualite(s, h) ? O : h > REG.t1 ? "#FF7A6E" : C, ty = TIRS[s.type], T = { X: s.vx, Y: s.vy, dev: ty.dev, c: ty.c * (L.d > 14 && s.type !== "boulet" ? 1.25 : 1) }, w = s.vent; s.vent = 0;
      if (h >= 0) { ctx.lineCap = "round"; ctx.setLineDash([1, 9]); for (const [cl, l] of [["rgba(38,7,109,.7)", 6], [col, 3.4]]) { ctx.strokeStyle = cl; ctx.lineWidth = l; ctx.beginPath(); for (let i = 2; i <= 16; i++) { const a = place(s, T, i / 16 * 0.62), b = P3(a.x, a.y, a.z); i > 2 ? ctx.lineTo(b[0], b[1]) : ctx.moveTo(b[0], b[1]); } ctx.stroke(); } ctx.setLineDash([]); } s.vent = w;
      const R1 = Math.max(6, (r + ty.d) * q[2]); if (v) { ctx.fillStyle = "rgba(92,240,160,.3)"; ctx.beginPath(); ctx.arc(q[0], q[1], R1, 0, 6.3); ctx.fill(); } ctx.lineCap = "butt"; for (const [l, cl] of [[5, N], [2.4, col]]) { ctx.strokeStyle = cl; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(q[0], q[1], R1, 0, 6.3); for (const a of [0, 1.571, 3.142, 4.712]) { ctx.moveTo(q[0] + Math.cos(a) * (R1 - 1), q[1] + Math.sin(a) * (R1 - 1)); ctx.lineTo(q[0] + Math.cos(a) * (R1 + 7), q[1] + Math.sin(a) * (R1 + 7)); } ctx.stroke(); } ctx.fillStyle = N; ctx.beginPath(); ctx.arc(q[0], q[1], 4.2, 0, 6.3); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 6.3); ctx.fill();
      if (s.mur && h >= 0) { const a = place(s, T, s.mur.z / L.d); if (a.y < s.mur.h + 0.12 && s.mur.x.some(x => Math.abs(x - a.x) < 0.29 + RB * 0.7)) { const b = P3(a.x, a.y, s.mur.z); ctx.strokeStyle = R; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b[0] - 8, b[1] - 8); ctx.lineTo(b[0] + 8, b[1] + 8); ctx.moveTo(b[0] + 8, b[1] - 8); ctx.lineTo(b[0] - 8, b[1] + 8); ctx.stroke(); } }
    }
    // La manche à air, pour lire le vent, plantée près du poteau.
    function manche() { const f = s.vent / 2, k = Math.sign(f) || 1, z = c.D + 0.6, b = P3(-4.55, 0, z), t = P3(-4.55, 3.7, z), l = b[2]; ctx.strokeStyle = N; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.8; ctx.stroke(); const F = Math.abs(f), a = mel(1.25, 0.08, Math.min(1, F * 1.3)); let x = t[0], y = t[1] + 3; for (let i = 0; i < 4; i++) { const w = a + (calme ? 0 : 0.13 * Math.sin(tv * (5 + 6 * F) - i)), X = x + k * Math.cos(w) * l * 0.3, Yy = y + Math.sin(w) * l * 0.3, e = 5 - i * 0.8; ctx.fillStyle = i % 2 ? C : R; ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - Math.sin(w) * e * k, y - Math.cos(w) * e); ctx.lineTo(X - Math.sin(w) * (e - 0.8) * k, Yy - Math.cos(w) * (e - 0.8)); ctx.lineTo(X + Math.sin(w) * (e - 0.8) * k, Yy + Math.cos(w) * (e - 0.8)); ctx.lineTo(x + Math.sin(w) * e * k, y + Math.cos(w) * e); ctx.closePath(); ctx.fill(); ctx.stroke(); x = X; y = Yy; } }

    /* --- Le temps qu'il fait, par-dessus la scène --- */
    function meteo() {
      if (D.sombre) { ctx.strokeStyle = "rgba(210,225,255,.42)"; ctx.lineWidth = 1.1; ctx.beginPath(); for (const g of gouttes) { const y = calme ? g[1] : (g[1] + tv * 720 * g[2]) % H, x = (g[0] + (calme ? 0 : tv * -60 * g[2]) % W + W) % W; ctx.moveTo(x, y); ctx.lineTo(x - 1.8, y + 15 * g[2]); } ctx.stroke(); if (!calme) { ctx.strokeStyle = "rgba(230,240,255,.5)"; for (let i = 0; i < 14; i++) { const u = (tv * 2.4 + i * 0.37) % 1, k = Math.floor(tv * 2.4 + i * 0.37), x = (i * 83 + k * 131) % W, y = 290 + (i * 59 + k * 71) % 300, r = u * (y - HOR) * 0.03; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.35, 0, 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1; } }
      else if (D.blanc) { ctx.fillStyle = "rgba(255,255,255,.92)"; for (const g of gouttes) { const y = calme ? g[1] : (g[1] + tv * 46 * g[2]) % H, x = (g[0] + (calme ? 0 : 14 * Math.sin(tv * 0.9 + g[3])) + W) % W; ctx.beginPath(); ctx.arc(x, y, 0.8 + 1.7 * g[2], 0, 6.3); ctx.fill(); } }
      else if (L.lieu === "brume") for (let i = 0; i < 6; i++) { const x = ((i * 97 + (calme ? 0 : tv * (5 + i * 2))) % 560) - 100, y = 188 + i * 27, q = ctx.createRadialGradient(x, y, 0, x, y, 120); q.addColorStop(0, "rgba(240,242,240,.4)"); q.addColorStop(1, "rgba(240,242,240,0)"); ctx.save(); ctx.translate(0, y * 0.68); ctx.scale(1, 0.32); ctx.fillStyle = q; ctx.fillRect(x - 120, y - 120, 240, 240); ctx.restore(); }
      else if (L.vent && !calme) { const k = Math.sign(s.vent) || 1, F = Math.abs(s.vent); ctx.strokeStyle = "rgba(255,240,200,.5)"; ctx.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const u = (tv * (0.25 + 0.25 * F) + i / 9) % 1, x = k > 0 ? u * 460 - 60 : 420 - u * 460, y = 130 + (i * 53) % 330; ctx.globalAlpha = Math.sin(Math.PI * u) * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + k * 14 * F, y - 4, x + k * 26 * F, y + 1); ctx.stroke(); } ctx.globalAlpha = 1; }
      else if (L.lieu === "pre" || L.lieu === "cour") { ctx.fillStyle = "rgba(255,246,190,.55)"; for (let i = 0; i < 12; i++) { const g = gouttes[i]; ctx.beginPath(); ctx.arc((g[0] + (calme ? 0 : tv * 6 * g[2])) % W, 190 + (g[1] + (calme ? 0 : 10 * Math.sin(tv + g[3]))) % 300, 1.2, 0, 6.3); ctx.fill(); } }
      if (D.or && !calme) for (let i = 0; i < 16; i++) { const g = gouttes[i], y = 58 + (g[1] + tv * 28 * g[2]) % 240; ctx.fillStyle = [Y, "#FFF3B8", P][i % 3]; ctx.save(); ctx.translate((g[0] + 9 * Math.sin(tv + g[3])) % W, y); ctx.rotate(tv * 2 + g[3]); ctx.fillRect(-1.6, -0.9 - 1.4 * Math.abs(Math.sin(tv * 3 + g[3])), 3.2, 2.8); ctx.restore(); }
    }
    return { regler, filet, montants, cibles, zones, lucarnes, jauge, manche, meteo, gardien, tirer, flacons, ballon, trainee, viseur };
  }

  // La touche d'une frappe : la partie et les cartes de règles montrent la même.
  function boutonTir(ctx, t, x, y, l, h, ch, num) {
    const dy = ch ? 2 : 0; ctx.fillStyle = "#14043F"; ctx.beginPath(); ctx.roundRect(x, y + 4, l, h - 2, 13); ctx.fill(); const q = ctx.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, ch ? "#FFF3A6" : "#5B3DB0"); q.addColorStop(1, ch ? "#DDB93F" : "#3A1D8C"); ctx.fillStyle = q; ctx.beginPath(); ctx.roundRect(x, y + dy, l, h - 4, 13); ctx.fill(); ctx.strokeStyle = ch ? C : "rgba(255,255,255,.25)"; ctx.lineWidth = 1.4; ctx.stroke();
    const cx = x + l / 2, cy = y + 16 + dy, col = ch ? N : C, F = { tendu: [-8, 8, 0, 0, 8, -8], gauche: [2, 10, 16, -2, -8, -8], droite: [-2, 10, -16, -2, 8, -8], piquee: [-13, 9, 0, -24, 13, 7] }[t]; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 2.8; ctx.lineCap = ctx.lineJoin = "round";
    if (F) { ctx.beginPath(); ctx.moveTo(cx + F[0], cy + F[1]); ctx.quadraticCurveTo(cx + F[2], cy + F[3], cx + F[4], cy + F[5]); ctx.stroke(); const an = Math.atan2(F[5] - F[3], F[4] - F[2]); ctx.save(); ctx.translate(cx + F[4], cy + F[5]); ctx.rotate(an); ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -5.5); ctx.lineTo(-4, 5.5); ctx.closePath(); ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(cx + 7, cy, 6.5, 0, 6.3); ctx.fill(); ctx.lineWidth = 2.4; ctx.beginPath(); for (const k of [-5, 0, 5]) { ctx.moveTo(cx - 15, cy + k); ctx.lineTo(cx - 5, cy + k); } ctx.stroke(); }
    texte(ctx, num + TIRS[t].nom, cx, y + 34 + dy, l < 70 ? 11.5 : 12.5, col);
  }

  /* ================= Les règles illustrées, une série de cartes par niveau ================= */
  // Chaque carte rejoue un geste sur une toile de 160 x 120, avec les pinceaux de la partie : même cage, mêmes gardiens, même ballon.
  // Repère d'une scène : celui de la partie, cadré sur la cage ; le ballon part de z0, plus près, pour tenir dans l'image.
  let blason = null; const decors = new Map(), VERT = "#5CF0A0", DEBUT = 1, ARRIVE = 1.55, DUREE = 2.9; // lâcher du doigt, arrivée du ballon, durée d'une scène (s)
  const cadre = L => { const l = L.d > 14 ? 250 : 272; return { x: 180 - l / 2, y: L.d > 14 ? 152 : 146, k: 160 / l }; };
  function decor(L, c, q) {
    const cle = L.lieu + L.d; if (decors.has(cle)) return decors.get(cle); if (decors.size > 3) decors.delete(decors.keys().next().value);
    const cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = 480; cv.height = 360; g.scale(3 * q.k, 3 * q.k); g.translate(-q.x, -q.y); g.drawImage(peindre(L, c), 0, 0, W, H); for (const f of foule(L, c) || []) g.drawImage(f, 0, 60, W, 140); decors.set(cle, cv); return cv;
  }
  // Le doigt : rond clair cerclé de violet, plus petit et plus plein quand il appuie, avec sa trace.
  function doigt(ctx, x, y, bas, tr) {
    if (tr) { ctx.lineCap = "round"; for (const [l, col] of [[6.5, "rgba(38,7,109,.55)"], [3.6, "rgba(255,251,242,.85)"]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(tr[0], tr[1]); ctx.lineTo(x, y); ctx.stroke(); } }
    const r = bas ? 7 : 9.5; if (!bas) { ctx.strokeStyle = "rgba(255,251,242,.8)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 13.5, 0, 6.3); ctx.stroke(); } ctx.fillStyle = "rgba(20,8,70,.3)"; ctx.beginPath(); ctx.arc(x + 1, y + (bas ? 1 : 4), r + 1, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.strokeStyle = "#6B3FD0"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke();
  }
  function verdict(ctx, bon, t, x) {
    if (t < 0) return; const k = t < 0.18 ? mel(0.5, 1.12, t / 0.18) : 1; ctx.save(); ctx.translate(x, 18); ctx.scale(k, k); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.fill(); ctx.fillStyle = bon ? "#1F9D63" : "#D63A3A"; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (bon) { ctx.moveTo(-5.5, 0.5); ctx.lineTo(-1.5, 4.8); ctx.lineTo(6, -4.5); } else { ctx.moveTo(-4.6, -4.6); ctx.lineTo(4.6, 4.6); ctx.moveTo(4.6, -4.6); ctx.lineTo(-4.6, 4.6); } ctx.stroke(); ctx.restore();
  }
  // Une scène de tir. o : X, Y le but visé ; type ; g(u) la place du gardien avant le tir ; main : où vont ses mains ; issue ; touche : la frappe se choisit d'abord.
  function scene(ctx, n, u, o) {
    const s = creer(n, 7), L = s.L, D = LIEUX[L.lieu], c = camera(0, L.d), q = cadre(L), z0 = L.d > 14 ? 5.8 : 5.2; s.bx = 0; s.vent = o.vent || 0; s.dor = null; s.zones = o.zones ? { k: o.zones, t: 3 } : null; s.fant = o.fant ? { x: o.fant(Math.min(u, DEBUT)), vert: o.vert } : null; s.seq = o.seq || null; s.si = o.si || 0; if (o.seq && u > ARRIVE) s.si++; s.or = o.or || null; s.cible = o.cible ? o.cible(u) : null; if (!o.mur) s.mur = null; else { const m = s.mur.x.reduce((a, b) => a + b) / s.mur.x.length; s.mur.x = s.mur.x.map(x => x - m - (o.saute ? 0.2 : 0.6)); } s.type = o.type || "tendu";
    if (!blason) { blason = new Image(); blason.src = ICI + "../../img/menu-pharmacogames.webp"; }
    const pin = pinceaux(ctx, blason, false), P3 = (x, y, z) => projeter(c, x, y, z), nat = (x, y, z) => { const a = P3(x, y, z); return [(a[0] - q.x) * q.k, (a[1] - q.y) * q.k]; }, ty = TIRS[s.type], vol = o.type === "boulet" ? 0.3 : ARRIVE - DEBUT, v = borne((u - DEBUT) / vol, 0, 1), fini = u - DEBUT - vol;
    const T = { X: o.X, Y: o.Y, dev: ty.dev, c: ty.c * (L.d > 14 ? 1.25 : 1) }, bal = w => { const a = place(s, T, w); return { x: a.x, y: a.y, z: mel(z0, L.d, w) }; }, stop = o.issue === "mur" ? (s.mur.z - z0) / (L.d - z0) : 1, w = Math.min(v, stop); let b = bal(w), choc = null;
    if (fini > 0 || v >= stop) { const t = o.issue === "mur" ? Math.max(0, u - DEBUT - vol * stop) : fini, e = b; if (!o.issue || o.issue === "fantome") { choc = { x: e.x, y: e.y, t: 0 }; b = { x: e.x, y: Math.max(RB, e.y - 4.5 * t * t), z: L.d + Math.min(0.7, 4 * t) }; } else if (o.issue === "mur") b = { x: e.x - 0.5 * Math.min(1, t * 2), y: Math.max(RB, e.y - 4.5 * t * t), z: e.z - Math.min(1.4, 3 * t) }; }
    s.b = b; s.phase = "vise"; pin.regler({ s, L, D, c, tv: fini > 0 ? fini : u, choc, trace: [], zoom: 1 });
    ctx.save(); ctx.drawImage(decor(L, c, q), 0, 0, 160, 120); ctx.scale(q.k, q.k); ctx.translate(-q.x, -q.y); pin.filet(); const dedans = b.z > L.d - 0.05, rot = u * 9; if (dedans) pin.ballon(b, rot, o.dore); if (o.luc) { s.luc = o.luc(u); pin.lucarnes(); } pin.zones(); pin.cibles(); pin.montants(); if (o.vent) pin.manche();
    // Le gardien : sa manie d'abord, puis son plongeon.
    const nom = o.nom || (L.g === "chef" ? "devin" : L.g), G = GARDIENS[nom], g0 = Object.assign({ x: 0, pen: 0 }, o.g && o.g(Math.min(u, DEBUT))), h = o.main, p = h ? doux((u - DEBUT - (o.tard || 0.05)) / (vol + 0.05)) : 0, g = { x0: g0.x, hx: mel(g0.x, h ? h[0] : g0.x, p), hy: mel(1.35 * G.t, h ? h[1] : 1.35 * G.t, p) }, gz = L.d - 0.25 - (G.avance || 0) * (o.avance === undefined ? 0 : o.avance);
    if (o.deux) pin.ballon({ x: 1.15, y: RB, z: z0 }, 0.6, false);
    const gard = () => pin.gardien(g, habits(ctx)[nom](borne(g0.pen * 1.3, -1, 1)), G.t, gz, g0.pen), course = () => { if (u < DEBUT) return; ctx.lineCap = "round"; for (const [l, col] of [[9, "rgba(38,7,109,.5)"], [5, o.issue ? "#FF9C8A" : "#FFE27A"]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const a = bal(w * i / 14), e = P3(a.x, a.y, a.z); i ? ctx.lineTo(e[0], e[1]) : ctx.moveTo(e[0], e[1]); } ctx.stroke(); } };
    const F = [[gz, gard]]; if (s.mur) F.push([s.mur.z, () => { if (o.saute) s.mur.j = 0.8 * doux((u - DEBUT) / 0.2) * (1 - doux((u - 2.4) / 0.3)); pin.flacons(); }]); F.push([dedans ? L.d - 0.3 : b.z - 0.01, () => { if (!s.mur) course(); if (!dedans) pin.ballon(b, rot, o.dore); }]); F.sort((a, e) => e[0] - a[0]); F.forEach(f => f[1]()); if (s.mur) course();
    if (D.sombre || D.blanc || L.lieu === "brume" || o.vent) pin.meteo(); ctx.restore();
    // Le viseur, le doigt, la touche, en taille lisible.
    if (o.vent) { ctx.lineCap = ctx.lineJoin = "round"; const x = 80 + 3 * Math.sin(u * 5); for (const [l, col] of [[10, N], [5.5, Y]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x - 24, 15); ctx.lineTo(x + 22, 15); ctx.moveTo(x + 13, 7); ctx.lineTo(x + 22, 15); ctx.lineTo(x + 13, 23); ctx.stroke(); } }
    const de = o.de || [0, 1.4], av = doux(u / 0.7), V = o.vis ? o.vis(u) : [mel(de[0], o.X, av), mel(de[1], o.Y, av)], r0 = 18, rf = o.type === "boulet" ? 11 : 7.5, vert = u > 0.72 && u < DEBUT + 0.12, r = u < 0.72 ? mel(r0, rf, doux(u / 0.72)) : rf, a = nat(V[0], V[1], L.d);
    if (o.rond !== 0) { ctx.globalAlpha = u > DEBUT + 0.12 ? 0.75 : 1; ctx.fillStyle = u > 0.72 ? "rgba(92,240,160,.35)" : "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = u > 0.72 ? VERT : C; ctx.lineWidth = 2.6; ctx.stroke(); ctx.globalAlpha = 1; if (o.eclat && vert) { ctx.strokeStyle = VERT; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const e = i * 0.785; ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(e) * (r + 4), a[1] + Math.sin(e) * (r + 4)); ctx.lineTo(a[0] + Math.cos(e) * (r + 9), a[1] + Math.sin(e) * (r + 9)); ctx.stroke(); } } }
    if (o.mur && o.issue === "mur" && u > 0.35 && u < DEBUT + 0.2) { const m = bal(stop), e = nat(m.x, m.y, m.z); for (const [l, col] of [[6, C], [3.4, "#E0332F"]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(e[0] - 6, e[1] - 6); ctx.lineTo(e[0] + 6, e[1] + 6); ctx.moveTo(e[0] + 6, e[1] - 6); ctx.lineTo(e[0] - 6, e[1] + 6); ctx.stroke(); } }
    const pose = nat(0, RB, z0); if (o.jauge && u < DEBUT + 0.12) pin.jauge(pose[0], pose[1] + 3, 30, Math.min(u, DEBUT), 0.62); if (o.dore && u < DEBUT) { ctx.lineCap = "round"; for (const [l, col] of [[6, N], [3.4, Y]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(pose[0], pose[1], 13, -1.571, -1.571 + 6.283 * (1 - 0.35 * u)); ctx.stroke(); } }
    if (o.mult) { const m = u > ARRIVE ? o.mult[1] : o.mult[0], k = u > ARRIVE && u < ARRIVE + 0.25 ? 1.25 : 1; ctx.save(); ctx.translate(134, 100); ctx.scale(k, k); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-20, -13, 40, 26, 10); ctx.fill(); ctx.fillStyle = m > 1 ? Y : C; ctx.beginPath(); ctx.roundRect(-17.5, -10.5, 35, 21, 8); ctx.fill(); texte(ctx, "x" + m, 0, 1, 17, N); ctx.restore(); }
    if (o.touche) { ctx.save(); ctx.translate(4, 85); ctx.scale(0.66, 0.66); boutonTir(ctx, s.type, 0, 0, 62, 48, true, ""); ctx.restore(); }
    const A0 = nat(de[0], de[1], L.d), A1 = nat(o.X, o.Y, L.d), cote = Math.sign(A1[0] - A0[0]) || 1, fx = o.touche ? 104 : 80 - cote * 50, f0 = [fx, 103], M = o.dgt ? o.dgt(u) : [fx + (a[0] - A0[0]) / 1.35, 103 + (a[1] - A0[1]) / 1.35]; M[1] = Math.min(107, M[1]);
    if (o.touche && u < 0.12) doigt(ctx, 38, 98, 1); else if (o.touche && u > 2.55) doigt(ctx, mel(104, 38, doux((u - 2.55) / 0.3)), 98, 0); else if (o.doigt !== 0) { if (u < DEBUT) doigt(ctx, M[0], M[1], 1, f0); else if (u < 2.55) { ctx.globalAlpha = u > 2.2 ? (2.55 - u) / 0.35 : 1; doigt(ctx, M[0], M[1] - 3, 0); ctx.globalAlpha = 1; } }
    verdict(ctx, !o.issue, o.issue === "mur" ? u - DEBUT - vol * stop - 0.05 : fini - 0.05, o.zones && !o.vent ? 80 : o.X > 0 ? 18 : 142); // à l'opposé du ballon
    if (o.mot && fini > 0) { const k = fini < 0.2 ? 1.25 : 1; ctx.font = "800 " + 30 * k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 7; ctx.strokeText(o.mot, 122, 92); ctx.fillStyle = Y; ctx.fillText(o.mot, 122, 92); }
  }
  // Une scène de défense : le tireur d'en face, son regard, et nos gants qui suivent le doigt. o : ment (il regarde à l'opposé), Y, cote.
  function defense(ctx, n, u, o) {
    const s = creer(n, 7), L = s.L, D = LIEUX[L.lieu], c = camera(0, L.d), q = cadre(L), z0 = 5.2, k = o.cote || 1; s.bx = 0; s.mur = s.or = s.cible = null; s.phase = "vol"; s.adv = {}; if (!blason) { blason = new Image(); blason.src = ICI + "../../img/menu-pharmacogames.webp"; }
    const pin = pinceaux(ctx, blason, false), P3 = (x, y, z) => projeter(c, x, y, z), nat = (x, y, z) => { const a = P3(x, y, z); return [(a[0] - q.x) * q.k, (a[1] - q.y) * q.k]; }, X = 2.5 * k, Y1 = o.Y || 1.5, v = borne((u - DEBUT) / 0.6, 0, 1), but = doux((u - (o.ment ? DEBUT + 0.02 : 0.55)) / (o.ment ? 0.45 : 0.8)), b = { x: X * v, y: RB + (Y1 - RB) * v + 2 * v * (1 - v), z: mel(z0, L.d - 0.3, v) };
    s.b = b; pin.regler({ s, L, D, c, tv: u, choc: null, trace: [], zoom: 1 }); ctx.save(); ctx.drawImage(decor(L, c, q), 0, 0, 160, 120); ctx.scale(q.k, q.k); ctx.translate(-q.x, -q.y); pin.filet(); pin.montants();
    const nous = tenueTireur(ctx, blason, 1, 0), g = { x0: X * 0.35 * but, hx: X * but, hy: mel(1.35, Y1, but) }; pin.gardien(g, Object.assign({}, habits(ctx).rodage(0), { maillot: O, manche: O, bas: C, short: N, gant: Y, gros: 1.05, tete: nous.tete, motif: nous.motif }), 1, L.d - 0.25, 0);
    const regard = (o.ment && u < DEBUT + 0.05 ? -k : k) * doux((u - 0.1) / 0.25), pied = P3(0, 0, 0), sol = P3(0, 0, z0), kk = 0.5, bal = () => { if (v > 0) { ctx.lineCap = "round"; for (const [l, col] of [[8, "rgba(38,7,109,.5)"], [4.5, "#FFE27A"]]) { ctx.strokeStyle = col; ctx.lineWidth = l; ctx.beginPath(); for (let i = 0; i <= 10; i++) { const w = v * i / 10, e = P3(X * w, RB + (Y1 - RB) * w + 2 * w * (1 - w), mel(z0, L.d - 0.3, w)); i ? ctx.lineTo(e[0], e[1]) : ctx.moveTo(e[0], e[1]); } ctx.stroke(); } } pin.ballon(b, u * 9); };
    if (v > 0) bal(); ctx.save(); ctx.translate(sol[0] - 30, sol[1] + 4); ctx.scale(kk, kk); ctx.translate(-pied[0], -pied[1]); pin.tirer(false, borne(u / 0.92, 0, 1), u < 0.9 ? 0 : u < 1 ? (u - 0.9) * 10 : 1 + Math.min(1, (u - 1) / 0.25), 0, regard, n); ctx.restore(); if (!v) bal(); if (D.blanc) pin.meteo(); ctx.restore();
    // Les gants visés, le doigt, les yeux du tireur.
    const a = nat(X * but, mel(1.35, Y1, but), L.d); ctx.strokeStyle = N; ctx.lineWidth = 3.6; ctx.setLineDash([5, 3.5]); ctx.beginPath(); ctx.arc(a[0], a[1], 12, 0, 6.3); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 1.8; ctx.stroke(); ctx.setLineDash([]);
    if (o.yeux) { const e = [30, 47]; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(e[0] - 25, e[1] - 15, 50, 30, 15); ctx.fill(); ctx.beginPath(); ctx.moveTo(e[0] + 8, e[1] + 12); ctx.lineTo(e[0] + 24, e[1] + 25); ctx.lineTo(e[0] + 20, e[1] + 8); ctx.fill(); ctx.fillStyle = C; for (const j of [-10, 10]) { ctx.beginPath(); ctx.ellipse(e[0] + j, e[1], 8.4, 9.6, 0, 0, 6.3); ctx.fill(); } ctx.fillStyle = N; for (const j of [-10, 10]) { ctx.beginPath(); ctx.arc(e[0] + j + regard * 4, e[1], 4.4, 0, 6.3); ctx.fill(); } }
    const d0 = nat(0, 1.35, L.d), fx = 80 + 26 * (k > 0 ? 0.6 : 1.6), f0 = [fx, 102]; doigt(ctx, fx + (a[0] - d0[0]) / 1.35, 102 + (a[1] - d0[1]) / 1.35, 1, f0); verdict(ctx, true, u - DEBUT - 0.65, k > 0 ? 18 : 142);
  }
  // Enchaîne des scènes en boucle ; à s = 1,2 la première montre déjà le résultat (dec : instant montré).
  const film = (n, S, dec = 1.95) => (ctx, l, h, s) => { const t = (s - 1.2 + dec + 1000 * S.length * DUREE) % (S.length * DUREE), i = Math.min(S.length - 1, Math.floor(t / DUREE)); (S[i].def ? defense : scene)(ctx, n, t - i * DUREE, S[i]); };
  // Les trois tireurs, l'un après l'autre : chacun à sa couleur, avec son atout.
  const equipe = n => (ctx, l, h, s) => {
    const L = tour(n), c = camera(0, L.d), q = cadre(L), t = (s + 0.3) % 4.5, k = Math.floor(t / 1.5), u = t % 1.5, E = EQUIPE[k], col = ["#F4A63F", "#7CCBEE", "#D3A4F2"]; if (!blason) { blason = new Image(); blason.src = ICI + "../../img/menu-pharmacogames.webp"; }
    ctx.drawImage(decor(L, c, q), 0, 0, 160, 120); ctx.fillStyle = "rgba(20,5,60,.35)"; ctx.fillRect(0, 0, 160, 120);
    for (const i of [0, 1, 2]) { const S = i === k ? 46 : 34, x = 28 + i * 52, y = 86; ctx.globalAlpha = i === k ? 1 : 0.6; corps(ctx, DEBOUT, a => [x + a[0] * S, y - a[1] * S], S, tenueTireur(ctx, blason, 1, i), "rgba(255,255,255,.5)", 1); } ctx.globalAlpha = 1;
    ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(38, 91, 84, 25, 9); ctx.fill(); ctx.fillStyle = col[k]; ctx.beginPath(); ctx.roundRect(40, 93, 80, 21, 7); ctx.fill(); texte(ctx, E.nom, 80, 104, 15, N); doigt(ctx, 128, 105, u < 0.3);
  };
  const pend = u => ({ x: 1.4 * Math.sin(3 * (u - 0.55)), pen: 0.7 * Math.cos(3 * (u - 0.55)) }), leurre = { def: 1, yeux: 1 };
  const CARTES = [
    n => [
      { titre: "Glissez pour viser", texte: "Le cercle suit votre geste dans la cage.", dessin: film(n, [{ X: 2.5, Y: 2, de: [-2.3, 0.9], main: [1.2, 1.6], tard: 0.2, vis: u => { const w = doux((u - 0.1) / 0.8); return [mel(-2.3, 2.5, w), mel(0.9, 2, w)]; } }], 0.66) },
      { titre: "Lâchez au vert", texte: "L'aiguille arrive sur la coche verte : lâchez, ça part !", dessin: film(n, [{ X: 1.9, Y: 1.7, de: [1.3, 1.5], main: [0.4, 1.3], tard: 0.3, eclat: 1, jauge: 1 }], 1.06) },
      { titre: "Tirez loin du gardien", texte: "Dans un coin, il arrive trop tard.", dessin: film(n, [{ X: -2.8, Y: 2.1, main: [-1.5, 1.6], tard: 0.2 }, { X: 0.4, Y: 1.4, main: [0.4, 1.4], issue: "arret" }]) },
      { titre: "Variez vos frappes", texte: "Lucarne refaite : plus petite. Autre coin, autre flèche !", dessin: film(n, [{ X: 3.15, Y: 2.5, luc: u => u < ARRIVE + 0.2 ? [0, 0] : [0, 2], main: [1.2, 1.6], tard: 0.25 }, { X: -3.15, Y: 2.5, type: "gauche", touche: 1, luc: u => u < ARRIVE + 0.2 ? [0, 2] : [2, 0], main: [-1, 1.4], tard: 0.25 }]) }],
    n => [
      { titre: "Tirez à contre-pied", texte: "Pendule va d'un côté ? Tirez de l'autre.", dessin: film(n, [{ X: -2.7, Y: 1.6, g: pend, main: [2, 1.2], tard: 0 }, { X: 2.5, Y: 1.4, g: pend, main: [2.5, 1.4], tard: 0, issue: "arret" }]) },
      { titre: "Feintez d'un balayage", texte: "Visez un côté, filez de l'autre : il mord et s'écarte.", dessin: film(n, [{ X: 2.8, Y: 1.7, de: [0, 1.4], vis: u => { const w = doux(u / 0.25), z = doux((u - 0.45) / 0.3); return [mel(mel(0, -2.6, w), 2.8, z), 1.7]; }, dgt: u => { const w = doux(u / 0.25), z = doux((u - 0.45) / 0.3); return [mel(mel(80, 40, w), 122, z), 101]; }, g: u => ({ x: -1.5 * doux((u - 0.5) / 0.35), pen: -0.6 * doux((u - 0.5) / 0.2) }), main: [-2.4, 1.2], tard: 0 }], 0.85) }],
    (n, H1) => [
      { titre: "Contournez le mur", texte: "Croix rouge : ça tape. Changez de flèche, ça passe.", dessin: film(n, [{ X: 2.4, Y: H1 || 1.5, mur: 1, type: "gauche", touche: 1, g: () => ({ x: -0.75 }), main: [0.6, 1.5], tard: 0.2 }, { X: -0.8, Y: 1.4, mur: 1, g: () => ({ x: -0.75 }), issue: "mur" }]) },
      { titre: "Enchaînez les buts", texte: "Chaque but monte d'un cran, jusqu'à x4. Un raté en ôte un.", dessin: film(n, [{ X: -2.8, Y: 1.9, g: u => ({ x: 0.75 }), main: [2, 1.2], tard: 0, mult: [1, 2] }, { X: 2.7, Y: 0.6, g: u => ({ x: -1 }), main: [-0.6, 1.2], tard: 0.2, mult: [2, 3] }, { X: 0.3, Y: 1.3, main: [0.3, 1.3], issue: "arret", mult: [3, 2.5] }]) }],
    n => [
      { titre: "Visez la lumière", texte: "Lucarne x3, coin bas x2, ailleurs x1.", dessin: film(n, [{ X: 2.95, Y: 0.55, zones: ["lg", "bd"], main: [1.6, 1.2], tard: 0.1 }, { X: -2.95, Y: 2.4, zones: ["lg", "bg"], main: [-1.7, 1.9], tard: 0.1 }]) },
      { titre: "Rasez le sol", texte: "Grand Filtre est immense, mais il se baisse mal.", dessin: film(n, [{ X: 2.7, Y: 0.35, main: [1.5, 1.2], tard: 0.1 }, { X: 1.7, Y: 1.9, main: [1.7, 1.9], issue: "arret" }]) }],
    n => [
      { titre: "Gardez la cage", texte: "À vos gants : ils suivent votre geste. Sur le ballon !", dessin: film(n, [{ def: 1 }, { def: 1, cote: -1 }], 1.75) },
      { titre: "Lisez son regard", texte: "Ses yeux montrent le côté où il va tirer.", dessin: film(n, [leurre, { def: 1, yeux: 1, cote: -1 }], 0.86) }],
    n => [
      { titre: "Attendez l'or", texte: "Doré pendant 5 s : le but compte double, triple au vert.", dessin: film(n, [{ X: 2.8, Y: 2.3, dore: 1, main: [1.6, 1.2], tard: 0, mot: "x3" }]) },
      { titre: "Piquez au-dessus", texte: "Palet est trop court : la piquée retombe derrière lui.", dessin: film(n, [{ X: -2.2, Y: 2.5, type: "piquee", touche: 1, main: [-1.9, 1.2], tard: 0 }, { X: -2.2, Y: 0.4, main: [-2.2, 0.4], tard: 0, issue: "arret" }]) }],
    (n, H1) => [
      { titre: "Touchez les cibles", texte: "Chaque cible touchée rend deux secondes.", dessin: film(n, [{ X: 2.35, Y: H1 || 1.9, cible: u => ({ x: u < 1.7 ? 2.35 - 0.5 * Math.sin(2.2 * (1.55 - Math.min(u, 1.55))) : 2.35, y: H1 || 1.9, r: 0.62 }), main: [0.8, 1.4], tard: 0.2 }]) },
      { titre: "Trompez Miroir", texte: "Il suit votre cercle : changez de côté au dernier moment.", dessin: film(n, [{ X: 2.6, Y: 1.7, de: [-2.4, 1.5], vis: u => { const w = doux((u - 0.5) / 0.35); return [mel(-2.4, 2.6, w), mel(1.5, 1.7, w)]; }, g: u => ({ x: -1.5 + 0.3 * doux((u - 0.7) / 0.3), pen: -0.4 }), main: [0, 1.4], tard: 0.1 }]) }],
    n => [
      { titre: "Freinez à temps", texte: "Sur la neige, le cercle glisse : arrêtez-vous avant.", dessin: film(n, [{ X: 2.5, Y: 1.9, de: [-2.4, 1], vis: u => { const w = 1 - Math.pow(1 - borne(u / 0.95, 0, 1), 3); return [mel(-2.4, 2.5, w), mel(1, 1.9, w)]; }, dgt: u => [30 + 26 * doux(u / 0.32), 103 - 6 * doux(u / 0.32)], g: pend, main: [-0.6, 1.3], tard: 0 }], 0.9) },
      { titre: "Choisissez le tireur", texte: "Précise, Canon ou Rusée : touchez à droite pour changer.", dessin: equipe(n) }],
    n => [
      { titre: "Évitez le fantôme", texte: "But dans le rouge : une dose perdue. Dans le vert : double !", dessin: film(n, [{ X: -2.95, Y: 0.6, fant: u => 2.2 * Math.sin(1.4 * u), vert: "bg", main: [-0.6, 1.2], tard: 0.1 }, { X: 1.9, Y: 1, fant: u => 1.9, vert: "bg", main: [0.3, 1.2], tard: 0.2, issue: "fantome" }]) },
      { titre: "Réussissez le doublé", texte: "Deux ballons : le second part quand il est encore au sol.", dessin: film(n, [{ X: -2.8, Y: 1.7, deux: 1, main: [-1.9, 1.3], tard: 0.1 }, { X: 2.8, Y: 1.7, g: u => ({ x: -1.9 + 0.7 * u }), main: [0, 1.3], tard: 0.1, mot: "x2" }]) }],
    n => [
      { titre: "Reconnaissez sa tenue", texte: "L'automate change de style à chaque tir : adaptez-vous.", dessin: film(n, [{ X: 2.7, Y: 0.35, nom: "filtre", main: [1.5, 1.2], tard: 0.1 }, { X: -2.2, Y: 2.5, nom: "palet", main: [-1.9, 1.2], tard: 0 }, { X: -2.7, Y: 1.6, nom: "pendule", g: pend, main: [2, 1.2], tard: 0 }]) },
      { titre: "Méfiez-vous des yeux", texte: "Certains mentent : attendez la frappe pour plonger.", dessin: film(n, [{ def: 1, yeux: 1, ment: 1 }, { def: 1, yeux: 1, ment: 1, cote: -1 }], 0.86) }],
  ];
  function regles(n) {
    if (n < DESSINES.length) return CARTES[n](n); const L = tour(n);
    if (L.idee === "suite") return [{ titre: "Suivez les numéros", texte: "Marquez dans l'ordre 1, 2, 3 : gros bonus.", dessin: film(n, [0, 1, 2].map(i => ({ X: [-2.95, 2.95, 0][i], Y: [2.35, 0.55, 1.6][i], seq: ["lg", "bd", "mi"], si: i, g: u => ({ x: [1, -1, -2][i] }), main: [[-0.6, 1.2], [0.6, 1.2], [-1.6, 1.2]][i], tard: 0.2 }))) }];
    if (L.idee === "zones") return [{ titre: "Corrigez le vent", texte: "Il pousse le ballon : visez à côté de la zone allumée.", dessin: film(n, [{ X: 1.45, Y: 2.35, vent: 1.5, zones: ["ld", "bg"], main: [1.2, 1.4], tard: 0.1 }, { X: 2.6, Y: 2.35, vent: 1.5, zones: ["ld", "bg"], issue: "cote" }]) }];
    if (L.saute) return [{ titre: "Tirez sous le mur", texte: "Il saute quand vous frappez : rasez le sol.", dessin: film(n, [{ X: 1.7, Y: 0.25, mur: 1, saute: 1, g: pend, main: [-1.2, 1.2], tard: 0 }]) }];
    const [k, h, texte] = L.glisse ? [7] : L.mode === "chrono" ? [6, 0.75, "Les basses d'abord : Grand Filtre se baisse mal."] : [9], c = CARTES[k](n, h)[0]; if (texte) c.texte = texte; return [c];
  }

  /* ================= La partie ================= */
  function jouer(el, opt) {
    const n = Math.max(0, opt.niveau | 0), mem = opt.memoire || {}, { cv, ctx, liberer } = monter(el, H); cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Penalty. Posez le doigt et glissez pour déplacer le viseur dans la cage, attendez que le cercle devienne vert et petit, puis lâchez pour frapper. Le type de frappe se choisit en bas. En défense, glissez : vos gants suivent. Au clavier : flèches pour viser, Espace maintenu puis relâché pour frapper, 1 à 5 pour la frappe, T pour changer de tireur.");
    const media = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = media("(prefers-reduced-motion: reduce)"), tactile = media("(pointer: coarse)") || "ontouchstart" in window;
    const s = creer(n, opt.graine || PharmacoSocle.graineNiveau("penalty", n, TIRAGES[n]), mem, !!opt.elan, opt.graine ? 0 : 1 + Math.floor(Math.random() * 1e9)), L = s.L, D = LIEUX[L.lieu], logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp"; if (opt.espion) opt.espion(s);
    let clos = false, arrete = false, minuterie = 0, direct = 0, vue = 0, tv = 0, depart = !opt.fiche, geste = false, td = 0, c = camera(s.bx, L.d), fonds = new Map(), gens = null, zoom = 1, fete = 0, flash = -9, choc = null, tour0 = 0, message = null, etiquettes = [], grains = [], trace = [], prise = null, souris = null, auClavier = false, tireur = 0, vuVent = 0, multVu = s.mult, multT = -9, bat = 0, badge = null, qui = 0, av0 = s.mult; const gains = []; if (opt.espion) s.gains = gains; const son = (f, ...a) => { const B0 = window.PharmacoBilan; if (B0 && B0[f]) try { B0[f](...a); } catch (_) { } };
    const HAB = habits(ctx), touches = {}, P3 = (x, y, z) => projeter(c, x, y, z), pin = pinceaux(ctx, logo, calme), { filet, montants, cibles, zones, lucarnes, jauge, manche, meteo, gardien, tirer, flacons, ballon, trainee, viseur } = pin;
    const fond = () => { const k = String(s.bx); if (!fonds.has(k)) { if (fonds.size > 3) fonds.delete(fonds.keys().next().value); fonds.set(k, peindre(L, c)); } return fonds.get(k); };
    const recadrer = () => { if (c.bx !== s.bx) { c = camera(s.bx, L.d); gens = null; } if (!gens) gens = foule(L, c) || []; };

    /* --- Le bandeau, les commandes --- */
    const pastilleTir = (x, y, r, etat, courant) => { ctx.fillStyle = etat === "but" ? "#4CC98C" : etat ? R : "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); if (etat === "but") { ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, 6.3); ctx.fill(); } else if (etat) { ctx.strokeStyle = C; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r * 0.4, y - r * 0.4); ctx.lineTo(x + r * 0.4, y + r * 0.4); ctx.moveTo(x + r * 0.4, y - r * 0.4); ctx.lineTo(x - r * 0.4, y + r * 0.4); ctx.stroke(); } if (courant) { ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0, 6.3); ctx.stroke(); } };
    function bandeau() {
      const q = ctx.createLinearGradient(0, 0, 0, HAUT); q.addColorStop(0, "#1B0552"); q.addColorStop(1, "#2C0D7C"); ctx.fillStyle = q; ctx.fillRect(0, 0, W, HAUT); ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(0, HAUT - 1, W, 1);
      if (L.mode === "seance") { const nb = L.manche, pasx = Math.min(22, 126 / nb), i0 = Math.max(0, Math.max(s.issues.length, s.eux.length) - nb + (s.issues.length >= nb && s.issues.length === s.eux.length && !s.acquis && !s.fini && s.phase !== "bilan" ? 1 : 0)); [["Vous", s.issues.map(x => x === "but" ? "but" : "non"), s.buts], [L.adv.nom, s.eux.map(x => x === "but" ? "but" : "non"), s.eux.filter(x => x === "but").length]].forEach(([t, Q, b], l) => { const y = 16 + l * 25, tour1 = l ? !!s.adv : !s.adv && !s.fini; texte(ctx, t, 12, y, 13, tour1 ? Y : C, "left"); for (let k = 0; k < nb; k++) pastilleTir(158 + k * pasx, y, Math.min(7, pasx * 0.42), Q[i0 + k], tour1 && i0 + k === Q.length - (s.phase === "bilan" ? 1 : 0)); texte(ctx, String(b), 300, y + 1, 22, l ? P : Y); }); if (s.acquis) texte(ctx, "gagné", 354, 29, 11, "#7CF0B4", "right"); else if (s.issues.length > nb || s.eux.length >= nb) texte(ctx, "mort subite", 354, 29, 9.5, O, "right"); }
      else {
        const f = L.mode === "chrono" ? s.cibles : L.idee ? s.pts : s.buts, bon = (L.mode === "chrono" ? f : s.haut) >= L.but; texte(ctx, f + " / " + L.but, 14, 22, 23, bon ? "#7CF0B4" : Y, "left"); texte(ctx, L.mode === "chrono" ? (f > 1 ? "cibles" : "cible") : L.idee ? (f > 1 ? "doses" : "dose") : f > 1 ? "buts" : "but", 14, 43, 11.5, P, "left");
        if (L.mode === "chrono") { const u = borne(s.restant / L.temps, 0, 1), a = s.restant < 10; texte(ctx, Math.ceil(s.restant) + " s", 180, 22, 24, a ? O : C); ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(110, 40, 140, 7, 3.5); ctx.fill(); ctx.fillStyle = a ? O : "#7CF0B4"; ctx.beginPath(); ctx.roundRect(110, 40, Math.max(7, 140 * u), 7, 3.5); ctx.fill(); } else { const nb = L.tirs + s.secouru, pasx = Math.min(20, 160 / nb), rp = Math.min(7, pasx * 0.42); for (let i = 0; i < nb; i++) pastilleTir(180 + (i - (nb - 1) / 2) * pasx, 22, rp, s.issues[i] && (s.issues[i] === "but" ? "but" : "non"), i === s.issues.length - (s.phase === "bilan" ? 1 : 0) && !s.fini); if (L.doubles) for (const d of L.doubles) { ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(180 + (d - (nb - 1) / 2) * pasx, 33); ctx.lineTo(180 + (d + 1 - (nb - 1) / 2) * pasx, 33); ctx.stroke(); } if (s.secours) texte(ctx, "ballon de secours en réserve", 180, 46, 10.5, "#7CF0B4"); }
        if (s.g) { texte(ctx, s.g.q.nom, 346, 20, 13.5, C, "right"); texte(ctx, L.mode === "chrono" ? "au but" : "gardien", 346, 42, 11, P, "right"); }
      }
      // Le temps accordé par l'arbitre.
      if (s.phase === "vise" && L.mode !== "chrono") { const u = 1 - s.tp / delai(s); ctx.fillStyle = "rgba(20,5,60,.5)"; ctx.fillRect(0, HAUT, W, 4); ctx.fillStyle = u < 0.35 ? O : Y; ctx.fillRect(0, HAUT, W * Math.max(0, u), 4); }
      if (s.vent && !s.adv) { const k = Math.sign(s.vent), l = 14 + 14 * Math.abs(s.vent) / 1.5; ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(118, 68, 124, 24, 12); ctx.fill(); texte(ctx, "vent " + Math.abs(s.vent).toFixed(1).replace(".", ",") + " m", 130, 80.5, 12, C, "left"); ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(214 - k * l / 2, 80); ctx.lineTo(214 + k * l / 2, 80); ctx.lineTo(214 + k * (l / 2 - 5), 75.5); ctx.moveTo(214 + k * l / 2, 80); ctx.lineTo(214 + k * (l / 2 - 5), 84.5); ctx.stroke(); }
    }
    // Le tireur : une touche à droite, un appui passe au suivant qui a encore des tirs.
    const BT = [258, 484, 96, 56], changer = () => { for (let i = 1; i < 3; i++) if (choisirTireur(s, (s.eq.q + i) % 3)) { vib("tic"); return; } };
    // Le prix du tir, annoncé au-dessus du cercle tant qu'on vise.
    function prix() {
      if (s.phase !== "vise" || s.adv) return; const a = annonce(s), q = P3(s.vx, s.vy, c.D), z = [180 + (q[0] - 180) * zoom, 215 + (q[1] - 215) * zoom], mot = a.non || a.nom, som = a.non ? "" : "+" + a.tot.toLocaleString("fr-FR").replace(/\u202f/g, " "); ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l1 = ctx.measureText(mot).width, l2 = som ? ctx.measureText(som).width * 1.2 + 8 : 0, l = l1 + l2 + 22, x = borne(z[0] - l / 2, 6, 354 - l), y = borne(z[1] - (rayon(s, s.tenu) + TIRS[s.type].d) * q[2] * zoom - 27, 84, 300);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 14.5, l + 3, 29, 14.5); ctx.fill(); ctx.fillStyle = a.non ? "#FFC9BF" : a.nom === "But" || a.nom === "Hors cible" ? C : "#FFE27A"; ctx.beginPath(); ctx.roundRect(x, y - 13, l, 26, 13); ctx.fill(); texte(ctx, mot, x + 11, y + 1, 14, a.non ? "#8E1420" : N, "left"); if (som) texte(ctx, som, x + l - 11, y + 1, 17, "#5B2BC0", "right");
    }
    const boutons = () => { const k = L.types.length, l = (W - 12 - (k - 1) * 5) / k; return L.types.map((t, i) => [t, 6 + i * (l + 5), 546, l, 48]); };
    function commandes() {
      if (s.adv) return;
      for (const [i, [t, x, y, l, h]] of boutons().entries()) {
        boutonTir(ctx, t, x, y, l, h, t === s.type, auClavier ? i + 1 + " " : "");
        if (s.mur && s.phase === "vise" && s.tenu >= 0) { const non = bloque(s, t), a = x + l - 13, e = y + 1; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(a, e, 10, 0, 6.3); ctx.fill(); ctx.fillStyle = non ? "#D63A3A" : "#1F9D63"; ctx.beginPath(); ctx.arc(a, e, 8.4, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (non) { ctx.moveTo(a - 3.4, e - 3.4); ctx.lineTo(a + 3.4, e + 3.4); ctx.moveTo(a + 3.4, e - 3.4); ctx.lineTo(a - 3.4, e + 3.4); } else { ctx.moveTo(a - 4, e); ctx.lineTo(a - 1, e + 3.4); ctx.lineTo(a + 4.4, e - 3.4); } ctx.stroke(); }
      }
      if (s.eq) { const [x, y, l, h] = BT, q = EQUIPE[qui]; ctx.fillStyle = "#14043F"; ctx.beginPath(); ctx.roundRect(x, y + 4, l, h - 2, 13); ctx.fill(); ctx.fillStyle = ["#F4A63F", "#7CCBEE", "#D3A4F2"][qui]; ctx.beginPath(); ctx.roundRect(x, y, l, h - 3, 13); ctx.fill(); ctx.strokeStyle = C; ctx.lineWidth = 1.4; ctx.stroke(); texte(ctx, q.nom, x + l / 2, y + 14, 14.5, N); texte(ctx, q.mot, x + l / 2, y + 29, 10.5, N); for (let i = 0; i < 3; i++) { const a = x + l / 2 + (i - 1) * 24; ctx.globalAlpha = s.eq.r[i] > 0 ? 1 : 0.35; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(a, y + 42, i === qui ? 9 : 7.5, 0, 6.3); ctx.fill(); texte(ctx, String(Math.max(0, s.eq.r[i])), a, y + 42.5, i === qui ? 12 : 10.5, ["#F4A63F", "#7CCBEE", "#D3A4F2"][i]); ctx.globalAlpha = 1; } }
    }
    // Le multiplicateur, posé près de nous : sur l'épaule du tireur, ou au-dessus de nos gants.
    function insigne() {
      const q = s.gants ? P3(s.gants.x0, 2.25, c.D - 0.25) : P3(s.bx, 0, 0), a = s.gants ? [180 + (q[0] - 180) * zoom, 215 + (q[1] - 215) * zoom] : [borne(q[0] + 108, 40, 322), 398]; if (!badge) badge = a.slice(); else for (const i of [0, 1]) badge[i] += (a[i] - badge[i]) * 0.2;
      const u = tv - multT, k = calme || u > 0.35 ? 1 : 1 + 0.35 * Math.sin(Math.PI * u / 0.35), m = s.mult, fort = (m - 1) / 3; ctx.save(); ctx.translate(badge[0], badge[1]); ctx.scale(k, k); ctx.rotate(-0.06); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-27, -16, 54, 32, 12); ctx.fill(); ctx.fillStyle = m > 1 ? ["#F2DE86", "#ECD567", "#F4A63F", O][Math.min(3, Math.floor(fort * 3.99))] : "rgba(255,251,242,.85)"; ctx.beginPath(); ctx.roundRect(-24.5, -13.5, 49, 27, 10); ctx.fill(); texte(ctx, "x" + String(m).replace(".", ","), 0, 1, m % 1 ? 17 : 20, N); ctx.restore();
    }

    /* --- La fiche d'avant-match --- */
    function fiche() {
      const premiere = n === 0, q = GARDIENS[L.g === "chef" ? "rodage" : L.g], y0 = 84, ht = premiere ? 470 : L.mode === "seance" ? 348 : 300; ctx.fillStyle = "rgba(20,5,60,.35)"; ctx.fillRect(0, HAUT, W, H - HAUT); ctx.fillStyle = "rgba(38,7,109,.96)"; ctx.beginPath(); ctx.roundRect(14, y0, 332, ht, 20); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 26;
      // Le gardien en portrait, sous un projecteur.
      const px = 74, py = y0 + 132, hl = ctx.createRadialGradient(px, py - 46, 4, px, py - 46, 70); hl.addColorStop(0, "rgba(255,240,170,.5)"); hl.addColorStop(1, "rgba(255,240,170,0)"); ctx.fillStyle = hl; ctx.fillRect(16, y0 + 8, 130, 140); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(px, py + 2, 34, 7, 0, 0, 6.3); ctx.fill(); const nom = L.g === "chef" ? CHEF[Math.floor(tv / 0.9) % CHEF.length] : L.g, t0 = GARDIENS[nom].t, S = 56 / Math.max(1, t0 * 0.94), reg = Math.sin(tv * 1.6), J = {}; for (const k in PRET) J[k] = [PRET[k][0] + reg * 0.1 * PRET[k][1], PRET[k][1] * t0]; corps(ctx, J, a => [px + a[0] * S, py - a[1] * S], S, HAB[nom](reg), D.lum, D.cote);
      texte(ctx, "Dans la cage", 142, y0 + 32, 11.5, P, "left"); texte(ctx, L.g === "chef" ? "L'automate-chef" : q.nom, 142, y0 + 54, 21, Y, "left"); (L.g === "chef" ? ["Il emprunte le style des autres.", "Sa tenue annonce lequel."] : q.mot).forEach((t, i) => plier(t, 25).forEach((u, j) => { texte(ctx, u, 142, y0 + 80 + (i ? plier(q.mot[0], 25).length : 0) * 16 + j * 16, 12.5, i ? "#7CF0B4" : C, "left"); }));
      y = y0 + 158; const ligne = (t, col, px1) => { plier(t, 44).forEach(u => { texte(ctx, u, 180, y, px1 || 12.5, col || C); y += 17; }); };
      ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(34, y - 8); ctx.lineTo(326, y - 8); ctx.stroke(); y += 8;
      if (premiere) {
        const u = tv / 2.6 % 1, gx = 180, gy = y + 44, cx = gx + mel(0, 46, doux(u / 0.4)), cy = gy + mel(4, -20, doux(u / 0.4)), v = u > 0.42 && u < 0.62, r = u < 0.42 ? mel(26, 6, doux(u / 0.42)) : u < 0.62 ? 6 : 0; ctx.strokeStyle = C; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(gx - 70, gy + 26); ctx.lineTo(gx - 70, gy - 34); ctx.lineTo(gx + 70, gy - 34); ctx.lineTo(gx + 70, gy + 26); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 10; i++) { ctx.moveTo(gx - 70 + i * 14, gy - 34); ctx.lineTo(gx - 70 + i * 14, gy + 26); } for (let i = 1; i < 5; i++) { ctx.moveTo(gx - 70, gy - 34 + i * 12); ctx.lineTo(gx + 70, gy - 34 + i * 12); } ctx.stroke();
        if (r) { ctx.fillStyle = v ? "rgba(92,240,160,.4)" : "rgba(255,255,255,.15)"; ctx.strokeStyle = v ? "#5CF0A0" : C; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.fill(); ctx.stroke(); const mx = gx - 20 + mel(0, 46, doux(u / 0.4)), my = gy + 60 + mel(4, -20, doux(u / 0.4)); ctx.fillStyle = v && u > 0.56 ? C : Y; ctx.strokeStyle = N; ctx.beginPath(); ctx.arc(mx, my, 9, 0, 6.3); ctx.fill(); ctx.stroke(); } else { const w = doux((u - 0.62) / 0.2); ctx.fillStyle = O; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mel(gx, cx, w), mel(gy + 66, cy, w), mel(9, 5, w), 0, 6.3); ctx.fill(); ctx.stroke(); }
        y += 126; ligne(tactile ? "Glissez pour viser, lâchez au vert." : "Visez, appuyez, lâchez au vert.", Y, 16); y += 2; ligne("Le ballon arrive dans le cercle.", C, 13); y += 5; ligne("Mieux payé : lucarnes, séries, contre-pied,", P, 12.5); ligne("frappes parfaites, étiquettes d'or.", P, 12.5); ligne("Trois lucarnes : un ballon de secours.", "#7CF0B4", 12.5);
      } else if (L.mode === "seance") { ligne("Séance à élimination", Y, 15); y += 4; ligne("Vous tirez, puis vous gardez la cage : les gants suivent " + (tactile ? "le doigt." : "la souris ou les flèches.")); y += 3; ligne(L.adv.feinte ? "Le regard du tireur trahit son côté, mais certains mentent jusqu'au dernier instant." : "Le regard du tireur trahit son côté.", P); y += 3; ligne("Gagner avec de l'avance et capter le ballon rapporte plus.", "#7CF0B4"); }
      else if (L.mode === "chrono") { ligne("Seules les cibles rouges comptent.", Y, 14); y += 4; ligne("Chaque cible rend deux secondes."); ligne("Une frappe parfaite ou une lucarne paie davantage.", P); }
      else { if (L.mur) ligne(L.saute ? "Le mur saute : passez dessous au ras du sol, ou contournez-le." : "Contournez le mur : la croix rouge prévient.", Y); if (L.vent) ligne("Le vent n'est pas dans le viseur : corrigez.", Y); if (L.lourd) ligne("Les tirs hauts retombent : visez au-dessus. Au sol, ça fuse.", Y); if (L.d > 14) ligne("Le ballon change de place à chaque tir."); ligne("Étiquette d'or dans un coin : grosse prime.", P); ligne("Contre-pied, lucarne, série : mieux payés.", "#7CF0B4"); }
      const yb = y0 + ht - 26, k = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, yb); ctx.scale(k, k); ctx.fillStyle = "#A57A1E"; ctx.beginPath(); ctx.roundRect(-112, -12, 224, 32, 16); ctx.fill(); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(-112, -16, 224, 32, 16); ctx.fill(); texte(ctx, tactile ? "Touchez : coup de sifflet" : "Clic ou Espace : coup de sifflet", 0, 1, 13.5, N); ctx.restore();
    }
    const plier = (t, k) => { const Q = [""]; for (const m of t.split(" ")) { const l = Q[Q.length - 1]; if ((l + " " + m).length > k) Q.push(m); else Q[Q.length - 1] = l ? l + " " + m : m; } return Q; };

    /* --- Les commandes du joueur --- */
    const point = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * W, (e.clientY - q.top) / q.height * H]; };
    // L'image grossit vers la cage en défense : même correction pour la souris.
    const dezoom = (x, y) => [180 + (x - 180) / zoom, 215 + (y - 215) / zoom], ech = () => P3(0, 1.3, c.D)[2] * zoom;
    const pousser = (dx, dy) => { const k = 1.35 / ech(); if (s.gants) { s.gants.cx = borne(s.gants.cx + dx * k, -LG, LG); s.gants.cy = borne(s.gants.cy - dy * k, 0.2, 2.9); } else if (L.glisse) { s.ix += dx * k * 5; s.iy -= dy * k * 5; } else { s.vx = borne(s.vx + dx * k, -4.7, 4.7); s.vy = borne(s.vy - dy * k, 0.15, 3.7); } };
    const poserSouris = (x, y) => { const [a, b] = dezoom(x, y), q = viser(c, a, b); souris = [borne(q[0], -4.7, 4.7), borne(q[1], 0.15, 3.7)]; auClavier = false; };
    const lancerMatch = () => { if (!depart && tv > 0.35) { depart = geste = true; return true; } return false; };
    const enBas = e => {
      if (e.button > 0) return; e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return; if (!depart) { lancerMatch(); return; } geste = true; const [x, y] = point(e); if (s.eq && !s.adv && x >= BT[0] && y >= BT[1] && y < 541) { if (s.tenu < 0) changer(); return; } if (!s.adv) { const b = boutons().find(q => x >= q[1] - 2 && x <= q[1] + q[3] + 2 && y >= q[2] - 5); if (b) { if (s.tenu < 0) { s.type = b[0]; vib("tic"); } return; } }
      try { cv.setPointerCapture(e.pointerId); } catch (_) { } prise = { id: e.pointerId, x, y, bas: y }; auClavier = false; if (e.pointerType === "mouse") poserSouris(x, y); presser(s);
    };
    const bouge = e => { if (clos || !depart) return; const [x, y] = point(e); if (e.pointerType === "mouse") { if (y < 540 || prise) poserSouris(x, y); return; } if (!prise || e.pointerId !== prise.id) return; pousser(x - prise.x, y - prise.y); prise.x = x; prise.y = y; if (s.phase === "vise" && s.tenu < 0) presser(s); };
    const enHaut = e => { if (!prise || e.pointerId !== prise.id) return; prise = null; if (!clos) lacher(s); }, rate = e => { if (prise && e.pointerId === prise.id) { prise = null; annuler(s); } };
    const FL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, tir = k === " " || k === "Enter", eqt = s.eq && (k === "t" || k === "T"), ch = /^(Digit|Numpad)[1-5]$/.test(e.code || "") ? +e.code.slice(-1) - 1 : -1; if (!FL[k] && !tir && !eqt && ch < 0) return; e.preventDefault(); if (clos || e.repeat) return; if (!depart) { if (tir) lancerMatch(); return; } geste = auClavier = true; souris = null; touches[k] = 1; if (eqt) changer(); if (ch >= 0 && L.types[ch] && s.tenu < 0) s.type = L.types[ch]; if (tir) presser(s); };
    const releve = e => { const k = e.key; if (!touches[k]) return; delete touches[k]; if ((k === " " || k === "Enter") && !clos) lacher(s); }, lache = () => { for (const k in touches) delete touches[k]; prise = null; annuler(s); }, non = e => e.preventDefault();
    cv.addEventListener("pointerdown", enBas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", enHaut); cv.addEventListener("pointercancel", rate); cv.addEventListener("contextmenu", non); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", releve); window.addEventListener("blur", lache);
    const retirer = () => { cv.removeEventListener("pointerdown", enBas); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", enHaut); cv.removeEventListener("pointercancel", rate); cv.removeEventListener("contextmenu", non); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", releve); window.removeEventListener("blur", lache); };
    function guider(dt) {
      let gx = 0, gy = 0; for (const k in FL) if (touches[k]) { gx += FL[k][0]; gy += FL[k][1]; }
      if (s.gants) { if (gx || gy) { s.gants.cx = borne(s.gants.cx + gx * 8 * dt, -LG, LG); s.gants.cy = borne(s.gants.cy + gy * 6 * dt, 0.2, 2.9); } else if (souris && !auClavier) { s.gants.cx = borne(souris[0], -LG, LG); s.gants.cy = borne(souris[1], 0.2, 2.9); } return; }
      if (s.phase !== "vise" && s.phase !== "place") return;
      if (L.glisse) { if (gx || gy) { s.ix += gx * 23 * dt; s.iy += gy * 16 * dt; } else if (souris && !auClavier) { s.ix += (souris[0] - s.vx) * 26 * dt; s.iy += (souris[1] - s.vy) * 26 * dt; } const f = Math.exp(-5 * dt); s.vx += s.ix * dt; s.vy += s.iy * dt; s.ix *= f; s.iy *= f; if (Math.abs(s.vx) > 4.7) s.ix = 0; if (s.vy < 0.15 || s.vy > 3.7) s.iy = 0; }
      else if (gx || gy) { s.vx += gx * 4.6 * dt; s.vy += gy * 3 * dt; } else if (souris && !auClavier) { s.vx = souris[0]; s.vy = souris[1]; }
      s.vx = borne(s.vx, -4.7, 4.7); s.vy = borne(s.vy, 0.15, 3.7);
    }

    /* --- Ce qui arrive : lumière, confettis, messages --- */
    const MOTS = { but: ["But, lot libéré !", "Au fond du filet !", "Dose administrée !"], arret: ["Intercepté", "Mis en quarantaine"], poteau: ["Sur le poteau"], barre: ["Sur la barre"], cote: ["À côté"], dessus: ["Au-dessus"], mur: ["Dans le mur"], siffle: ["Sifflé, lot périmé"], fantome: ["Hanté !"], encaisse: ["But encaissé"], sauve: ["Arrêté !", "Pas dans votre cage !"], ouf: ["À côté, ouf !"] };
    let objDit = false; function reagir(e) {
      if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e === "part" && s.tir && !s.tir.adv ? { piquee: "piquee", boulet: "boulet", gauche: "brosse", droite: "brosse" }[s.tir.type] || e : e === "but" && s.tir && s.tir.feinte ? "butFeinte" : e, { combo: s.serie, force: e === "part" && s.tir && s.tir.pile ? 1 : 0.6, cote: s.b ? s.b.x / 3.6 : 0 }); if (s.obj && !objDit) { objDit = true; if (window.PharmacoArcadeSon && L.mode !== "seance") PharmacoArcadeSon.evt("objectif", { combo: s.serie }); }
      const v = s.tir, b = s.b; if (e === "frappe") return; if (e === "part") { vib("tic"); trace = []; const q = P3(s.bx, 0, 0); for (let i = 0; i < (calme ? 0 : 12); i++) grains.push({ x: q[0] + (i - 6) * 2, y: q[1], vx: (i - 6) * 9, vy: -60 - i * 13 % 90, t: 0, d: 0.5, c: D.blanc ? "#FFFFFF" : D.sombre ? "#C9DAF2" : D.dedans ? B : "#6FC27C", r: 2 }); return; }
      { const M = { mord: ["Il mord à la feinte !", "#7CF0B4"], mefie: ["Feinte éventée", P], double: ["Doublé : vite, l'autre !", Y], appris: [s.g && s.g.appris < 0 ? "Il se décale à gauche" : "Il se décale à droite", O], acquis: ["Séance gagnée +" + (s.lot || 0).toLocaleString("fr-FR").replace(/\u202f/g, " "), "#7CF0B4"] }[e]; if (e === "reserve") return; if (e === "impeccable") { gains.push([s.bouquet, score(s)]); confettis(180, 220, 40); return; } if (e === "acquis") gains.push([s.lot, score(s)]); if (M) { message = { t: M[0], c: M[1], d: tv, y: 340, r: 0.8 }; if (/mord|double/.test(e)) vib("tic"); return; } }
      if (e === "secours") { message = { t: "Ballon de secours !", c: "#7CF0B4", d: tv }; return; } if (e === "dore") { message = { t: "Ballon d'or !", c: Y, d: tv, y: 372, r: 0.9 }; vib("tic"); son("note", 1175, 0, 0.18, 0.09); return; } if (e === "victoire" || e === "defaite") { if (e === "victoire") { fete = 3; confettis(180, 120, 46); } return; }
      const m = MOTS[e]; if (!m) return; const bien = /but|sauve|ouf/.test(e); message = { r: 0, dessous: bien ? "" : v && v.raison || "", y: 0, t: v && v.suite ? "Ordonnance complète !" : v && v.dore && bien ? (v.val > 2 ? "Or parfait !" : "Ballon d'or !") : v && v.zone && s.fant ? "Tir placé !" : v && v.lucarne ? "Pleine lucarne !" : m[(s.issues.length + s.eux.length) % m.length], c: bien ? Y : P, d: tv }; if (!bien && b) { const q = P3(b.x, b.y, b.z); message.y = 356; void q; // sous la cage : le plongeon et la chute restent visibles
        } { const f = x => x.toLocaleString("fr-FR").replace(/\u202f/g, " "), menu = ["Petit filet", "Frappe inédite", "Pile au cœur", "Placement"], fin = s.dit.filter(q => menu.includes(q[0])).reduce((a, q) => a + q[1], 0), T = [...s.dit.filter(q => q[1] > 0 && !menu.includes(q[0])), ...(fin ? [["Finesse", fin]] : [])].sort((a, b) => b[1] - a[1]), k = T.length > 4 ? 3 : 4, reste = T.slice(k).reduce((a, q) => a + q[1], 0); if (reste) T.splice(k, 9, ["Et aussi", reste]); // quatre lignes au plus, puis le total
      gains.push([s.gain, score(s), e === "but" ? v.annonce : -1]); etiquettes = bien ? [...T.map(q => q[0] + " +" + f(q[1])), ...(s.gain ? ["Total +" + f(s.gain) + (av0 > 1 ? " (x" + String(av0).replace(".", ",") + ")" : "")] : [])].map((q, i) => ({ t: q, i, d: tv, tot: /^Total/.test(q) })) : []; av0 = s.mult; } if (bien && e !== "ouf") son("serie", e === "sauve" ? s.arrets : s.serie); vib(e === "but" ? (v.lucarne ? "bravo" : "ok") : e === "sauve" ? "bravo" : /poteau|barre|arret|mur/.test(e) ? "coup" : "rate");
      if (/but|encaisse|fantome/.test(e)) choc = { x: b.x, y: b.y, t: tv }; if (/poteau|barre/.test(e)) choc = { x: 99, y: 99, t: tv, fer: 1 }; const q = P3(b.x, b.y, b.z); if (e === "but" || e === "sauve") { fete = v.lucarne || e === "sauve" ? 1.8 : 1.2; if (tv - flash > 0.5) flash = tv; confettis(q[0], q[1], v.lucarne ? 40 : 20); } else if (e !== "siffle") for (let i = 0; i < (calme ? 0 : 9); i++) grains.push({ x: q[0], y: q[1], vx: Math.cos(i * 0.7) * 70, vy: Math.sin(i * 0.7) * 70, t: 0, d: 0.35, c: C, r: 2 });
    }
    function confettis(x, y, k) { if (calme) return; for (let i = 0; i < k; i++) { const a = i * 2.4, f = 60 + (i * 47) % 150; grains.push({ x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.8 - 70, t: 0, d: 0.9 + (i % 5) * 0.12, c: [Y, O, "#7CF0B4", P, C][i % 5], r: 3.2, f: 1 }); } if (grains.length > 140) grains.splice(0, grains.length - 140); }

    /* --- Une image --- */
    function dessiner(dt) {
      recadrer(); if (s.eq && /place|vise/.test(s.phase)) qui = s.eq.q; const v = s.tir, but = s.gants ? 1.24 : s.phase === "vol" ? 1 + 0.22 * doux(v.t / v.T) : s.phase === "bilan" ? 1.22 : 1; zoom = calme ? (s.gants ? 1.24 : 1) : zoom + (but - zoom) * Math.min(1, (s.phase === "vol" ? 12 : 5) * dt); pin.regler({ s, L, D, c, tv, choc, trace, zoom });
      ctx.fillStyle = D.herbe[1]; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(180, 215); ctx.scale(zoom, zoom); ctx.translate(-180, -215); ctx.drawImage(fond(), 0, 0, W, H);
      if (gens.length) gens.forEach((q, i) => { const j = calme ? 0 : fete > 0 ? -Math.abs(Math.sin(tv * 9 + i * 1.3)) * 6 : Math.sin(tv * 1.5 + i * 2.1) * 0.7; ctx.drawImage(q, 0, 60 + j, W, 140); });
      if (L.lieu === "plage" && !calme) { ctx.fillStyle = "rgba(255,242,190,.75)"; for (let i = 0; i < 12; i++) if (Math.sin(tv * 2 + i * 2.7) > 0.4) ctx.fillRect(214 + (i * 37) % 70, HOR + 1 + (i * 11) % 26, 7, 1.2); }
      if (D.gradins && fete > 0 && !calme) { const i = Math.floor(tv * 2.6), u = (tv * 2.6) % 1; if (u < 0.3) for (let k = 0; k < 2; k++) { const x = (i * 131 + k * 167) % 340 + 10, y = 84 + (i * 53 + k * 29) % 62; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.3); ctx.fill(); } }
      filet(); const b = s.b, dedans = b && b.z > c.D - 0.05, rot = tour0, bal = () => { trainee(); ballon(b, rot, v && v.dore && !s.adv && /frappe|vol|bilan/.test(s.phase) || s.dor && s.dor.on && s.phase === "vise"); }; if (dedans) bal(); lucarnes(); zones(); cibles(); montants(); if (L.vent) manche();
      // La lumière d'un but : une onde claire depuis l'impact.
      if (!calme && tv - flash < 0.6 && b) { const u = (tv - flash) / 0.6, q = P3(b.x, b.y, c.D), r = 20 + 130 * u, h = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r); h.addColorStop(0, "rgba(255,246,190," + 0.75 * (1 - u) + ")"); h.addColorStop(0.7, "rgba(255,226,120," + 0.3 * (1 - u) + ")"); h.addColorStop(1, "rgba(255,226,120,0)"); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); }
      const gz = s.g ? s.g.z : c.D - 0.25, F = [], reg = s.g ? (s.g.q.style === "devin" ? s.g.pen : borne(s.g.pen * 1.3, -1, 1)) : 0; F.push([gz, () => s.g ? gardien(s.g, HAB[s.g.nom](reg), s.g.q.t, gz, s.g.pen, squelette(s.g)) : gardien(s.gants, Object.assign({}, HAB.rodage(0), { maillot: O, manche: O, bas: C, short: N, gant: Y, gros: 1.05, tete: tenueTireur(ctx, logo, 1, 0).tete, motif: tenueTireur(ctx, logo, 1, 0).motif }), 1, gz, 0)]); if (s.mur) F.push([s.mur.z, flacons]); if (L.doubles && L.doubles.includes(s.i) && !s.adv && !s.fini) F.push([0.05, () => ballon({ x: 1.15, y: RB, z: 0.05 }, 0.6, false)]); if (b && !dedans) F.push([b.z - 0.01 - (v && v.capte ? 0.3 : 0), bal]); F.sort((p, q) => q[0] - p[0]); for (const f of F) f[1]();
      if (s.gants && s.phase !== "bilan") { const q = P3(s.gants.cx, s.gants.cy, gz); ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(q[0], q[1], 0.42 * q[2], 0, 6.3); ctx.stroke(); ctx.setLineDash([]); }
      if (depart && (s.phase === "vise" || s.phase === "place")) viseur();
      // Le tireur, au premier plan.
      const bil = s.phase === "bilan" || s.phase === "fin", fr = s.phase === "frappe" ? s.tp / REG.frappe : s.phase === "vol" ? 1 + Math.min(1, v.t / 0.25) : 0; if (s.adv) { const a = s.adv, r = s.phase === "elan" ? borne((s.tp - a.duree + 0.75) / 0.68, 0, 1) : 1; tirer(false, r, s.phase === "elan" && a.duree - s.tp < 0.08 ? 0.8 : fr, bil ? (v.issue === "but" ? 1 : -1) : 0, regard(s), s.eux.length + s.n); } else tirer(true, s.phase === "vise" ? 0.72 * doux(tireur) : s.phase === "frappe" ? mel(0.72, 1, fr) : s.phase === "place" ? 0 : 1, fr, bil && v ? (v.issue === "but" ? 1 : -1) : 0, borne(s.vx / 4, -1, 1), s.eq ? qui : 0);
      if (s.tenu >= 0 && s.phase === "vise") { const q = P3(s.bx, RB, 0); jauge(q[0], q[1] + 6, 62, s.tenu, 1); }
      ctx.restore(); meteo(); if (L.mode === "chrono" && geste && s.restant > 0 && s.restant < 5 && !calme && !clos) { const a = 0.16 + 0.12 * Math.sin(tv * 6.283), q = ctx.createRadialGradient(180, 320, 180, 180, 320, 380); q.addColorStop(0, "rgba(220,40,50,0)"); q.addColorStop(1, "rgba(220,40,50," + a + ")"); ctx.fillStyle = q; ctx.fillRect(0, HAUT, W, H - HAUT); }
      for (const g of grains) { ctx.globalAlpha = 1 - g.t / g.d; ctx.fillStyle = g.c; const x = g.x + g.vx * g.t, y = g.y + g.vy * g.t + 190 * g.t * g.t; if (g.f) { ctx.save(); ctx.translate(x, y); ctx.rotate(g.t * 7 + g.vx); ctx.fillRect(-g.r, -g.r * 0.6 * Math.abs(Math.cos(g.t * 9 + g.vy)) - 0.4, 2 * g.r, g.r * 1.2); ctx.restore(); } else { ctx.beginPath(); ctx.arc(x, y, g.r, 0, 6.3); ctx.fill(); } } ctx.globalAlpha = 1;
      if (D.nuit || L.lieu === "plage") { const q = ctx.createRadialGradient(180, 300, 200, 180, 300, 400); q.addColorStop(0, "rgba(20,5,60,0)"); q.addColorStop(1, "rgba(20,5,60,.42)"); ctx.fillStyle = q; ctx.fillRect(0, HAUT, W, H - HAUT); }
      if (depart && !clos) { commandes(); insigne(); prix(); if (s.zones && !s.i && s.tenu < 0 && /place|vise/.test(s.phase)) { const mot = "Visez un panneau : x3 ou x2"; ctx.font = "800 17px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(mot).width + 30; ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(180 - l / 2, 334, l, 34, 17); ctx.fill(); texte(ctx, mot, 180, 351.5, 17, Y); } // la consigne, au premier tir seulement
      if (message && tv - message.d < 1.4) { const a = tv - message.d; ctx.font = "800 26px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const lm = ctx.measureText(message.t).width / 2 + 10, mx = borne(message.x || 180, Math.min(180, lm), Math.max(180, 360 - lm)), my = message.y || 318, k = calme ? 1 : a < 0.16 ? mel(0.5, 1.12, a / 0.16) : mel(1.12, 1, borne((a - 0.16) / 0.1, 0, 1)); ctx.save(); ctx.globalAlpha = borne((1.4 - a) / 0.25, 0, 1); ctx.translate(mx, my); ctx.scale(k, k); ctx.font = "800 26px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 8; ctx.strokeText(message.t, 0, 0); ctx.restore(); ctx.save(); ctx.globalAlpha = borne((1.4 - a) / 0.25, 0, 1); ctx.translate(mx, my); ctx.scale(k, k); texte(ctx, message.t, 0, 0, 26, message.c); if (message.dessous) { ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(message.dessous).width + 24; ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(borne(-l / 2, 6 - mx, 354 - mx - l), 19, l, 26, 13); ctx.fill(); texte(ctx, message.dessous, borne(-l / 2, 6 - mx, 354 - mx - l) + l / 2, 32.5, 14, C); } ctx.restore(); ctx.globalAlpha = 1; }
        for (const e of etiquettes) { const a = tv - e.d - 0.12 * e.i; if (a < 0 || a > 1.5) continue; const y = 346 + e.i * 24 - (calme ? 0 : 6 * (1 - Math.min(1, a / 0.15))); ctx.globalAlpha = Math.min(1, a / 0.12, (1.5 - a) / 0.25); ctx.font = "800 13px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(e.t).width + 24; ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - 11, l, 22, 11); ctx.fill(); texte(ctx, e.t, 180, y + 0.5, 13, e.tot ? Y : "#7CF0B4"); } ctx.globalAlpha = 1; }
      bandeau(); if (!depart) fiche();
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(34, 300, 292, s.bouquet ? 130 : 104, 20); ctx.fill(); ctx.strokeStyle = s.reussi ? "#7CF0B4" : Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (L.mode === "seance" ? "Séance gagnée !" : "Rencontre gagnée !") : L.mode === "seance" ? "Éliminé" : "Objectif manqué", 180, 334, 25, s.reussi ? "#7CF0B4" : Y); texte(ctx, direct.toLocaleString("fr-FR").replace(/\u202f/g, " ") + " points", 180, 369, 19, C); if (s.bouquet) texte(ctx, "dont sans faute +" + s.bouquet.toLocaleString("fr-FR").replace(/\u202f/g, " "), 180, 402, 16, "#7CF0B4"); }
    }
    const arret = boucle(brut => {
      const dt = Math.max(0, brut); // le tout premier pas peut être légèrement négatif
      // Ralenti sur la fin d'un tir qui file vers la lucarne : le temps du dessin et du jeu ralentit ensemble.
      const v = s.tir, lent = !calme && depart && s.phase === "vol" && !v.adv && L.mode !== "chrono" && v.t > v.T * 0.72 && Math.abs(v.XA) > 2.65 && Math.abs(v.XA) < LG && v.YA > 2.05 && v.YA < HG ? 0.4 : !calme && depart && s.phase === "vol" && !v.adv && v.fort && v.t > v.T * 0.35 ? 0.42 : 1; tv += dt; td = dt * lent; fete = Math.max(0, fete - dt);
      if (!clos && depart) {
        guider(dt); const av = s.phase; pas(s, td); if (!geste && s.phase === "vise") { s.tp = 0; s.restant = L.temps || 0; } if (s.phase === "place" && av !== "place") { trace = []; tireur = 0; choc = null; etiquettes = []; if (L.glisse) souris = null; } if (s.phase === "elan" && av !== "elan") { trace = []; choc = null; etiquettes = []; message = { t: "À vos gants !", c: "#7CF0B4", d: tv, y: 100 }; }
        tireur = s.tenu >= 0 ? Math.min(1, tireur + dt / 0.85) : s.phase === "vise" ? Math.max(0, tireur - dt * 2) : 1; if (s.phase === "vol") { trace.push([s.b.x, s.b.y, s.b.z]); if (trace.length > 13) trace.shift(); tour0 += td * (v.dev ? Math.sign(v.dev) * 19 : 11); } else if (s.phase === "bilan" && !(v && v.capte)) { trace.shift(); tour0 += td * 3; } else if (s.phase === "place") tour0 *= 0.9;
        for (const e of s.evt.splice(0)) reagir(e); if (s.mult !== multVu) { if (s.mult > multVu) multT = tv; multVu = s.mult; } if (L.mode === "chrono" && geste && s.restant > 0 && s.restant <= 5 && Math.ceil(s.restant) !== bat) { bat = Math.ceil(s.restant); son("coeur"); } const p = Math.max(direct, score(s)), e = Math.round(enVue(s)); if (p > direct || e !== vue) { direct = p; vue = e; if (opt.onScore) opt.onScore(p, e); }
        if (s.fini) { clos = true; prise = null; for (const k in touches) delete touches[k]; mem.secours = s.secours; mem.prime = s.prime; minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail: detail(s), stats: { buts: s.buts, lucarnes: s.lucarnes, parfaits: s.parfaits, serie: s.serieMax, arrets: s.arrets, seances: L.mode === "seance" && s.reussi ? 1 : 0 } }); }, 1700); }
      }
      for (let i = grains.length - 1; i >= 0; i--) { grains[i].t += dt; if (grains[i].t >= grains[i].d) grains.splice(i, 1); }
      if (clos && s.g) for (let q = dt; q > 1e-6; q -= 1 / 120) vivre(s, Math.min(q, 1 / 120)); // derrière le panneau de fin, il se relève
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); fonds.clear(); };
  }
  PharmacoArcadeNiveaux.penalty = {
    stats: [{ cle: "buts", nom: "Buts marqués" }, { cle: "lucarnes", nom: "Lucarnes" }, { cle: "parfaits", nom: "Frappes parfaites" }, { cle: "serie", nom: "Plus longue série de buts", max: 1 }, { cle: "arrets", nom: "Arrêts avec vos gants" }, { cle: "seances", nom: "Séances gagnées" }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles,
    jouer,
    _coeur: { creer, pas, score, enVue, points, tour, presser, lacher, annuler, essayer, regard, rayon, parfait, detail, REG, PTS, TIRS, GARDIENS, DESSINES, TOURNEE, ZONES, FANT, LG, HG, place, qualite, dans, fen, coeurVert, compter, annonce, coin, bloque, choisirTireur, arbitre, delai, EQUIPE, gagne, TIRAGES, squelette, controles, lancer, conclure, finDefense },
  };
})();
