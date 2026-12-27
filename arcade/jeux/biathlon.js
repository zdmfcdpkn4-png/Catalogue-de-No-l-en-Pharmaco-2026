/* Le grand tour du préparatoire : le biathlon de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est une course à ses propres règles : sprint (anneaux de pénalité), poursuite, individuel (secondes ajoutées), départ groupé,
   relais (balles de secours), éliminatoire. Deux temps qui se répondent :
   - la piste, au pas de patineur : deux larges cibles sous les pouces, un anneau qui se referme sur l'une puis sur l'autre ; la toucher (ou la rejoindre en glissant) au
     moment où il se ferme, c'est pousser juste. La place des cibles dit l'allure (serrées et bleues, on récupère ; ivoire, le rythme ; écartées et orange, on attaque) et la
     ligne (elles glissent vers la trace, un raccourci, un bidon). Deux réserves : le cœur, qui décide de la mire, et les jambes, que l'attaque vide. Attaquer la côte puis
     relâcher au sommet donne une « bascule », un élan. Une seule cible au milieu : la bulle à tenir en descente, « SAUTE » au sommet d'une bosse. Huit poussées pile
     d'affilée donnent la « glisse d'or » ;
   - le pas de tir, vu à travers l'œilleton de la carabine : poser bloque la respiration, glisser guide l'anneau, relâcher tire. L'anneau saute à chaque
     battement du cœur : le rythme choisi sur la piste décide de la précision. Cibles au rapport officiel, 45 mm couché et 115 mm debout, grossies.
   Chaque pas de tir a son idée (tir) : calme, une cible vaut plus quand le pouls descend ; ordre, cinq cibles numérotées, sans faute, donnent une
   relance ; or, une cible dorée un court instant efface un raté ; duel, cinq cibles avant le voisin et l'on sort devant lui, relancé.
   Le multiplicateur (x1 à x4) monte d'un demi-point à chaque beau geste ; un raté ou une chute le ramène à x1.
   Le cœur (règles, piste, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/biathlon-etalon.js).
   L'image est une vraie perspective : la piste, ses virages et ses bosses, les arbres et les skieurs sont placés en mètres, puis projetés. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 600, PAS = 1 / 120;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // La glisse : base et pui : puissance des jambes sans et à plein effort (W/kg) ; mu : frottement de la neige, réduit de trace dans la trace polie ;
  //  air, airS : traînée debout et en boule ; demi : demi-largeur de la piste (m) ; vlat : vitesse de côté ; derive : poussée vers l'extérieur du
  //  virage ; adh : au-delà (v² x courbure), les skis chassent ; desc : élan donné par les descentes ; redresse : frein du skieur debout en descente. Le pouls : bas, haut : cibles sans et à plein effort ; monte, baisse : temps de réponse ;
  //  rouge : au-delà, les jambes finissent par lâcher (coton : durée). Le tir (unités de la plaque, cibles espacées de 20) : r : rayon ;
  //  souffle : ampleur de la respiration ; tremble : saut de la mire à chaque battement ; roulis : balancement du corps ; tenir : tenue minimale
  //  pour que le coup parte ; apneeMax : au-delà la mire se remet à trembler ; rearme, pioche : temps de recharge ; vol : temps que met la balle.
  //  vert, orangeT : pouls sous lesquels une cible vaut trois, puis deux ; relance : durée (s) et force de l'élan gagné au stand ; baisseCalme : le cœur descend plus vite
  //  là où l'attente paie, souffle libre ; or : attente, annonce,
  //  ouverture, pause, nombre de fenêtres ; duel : temps moyen du voisin pour ses cinq cibles.
  // Le pas de patineur : plat, cote, sprint : temps idéal entre deux poussées (s), selon le terrain ; parfait, tot : écarts permis, en part de ce temps
  //  (trop tôt, on patine) ; ampl : balancement mini (px) ; elan, garde, retombe : ce qu'une poussée ajoute, garde et perd (s) ; fatigue : pouls pris à
  //  patiner. Les trois allures (récupérer, rythme, attaque) : ampl2 : les deux ampleurs qui les séparent (px) ; force, plafond : ce que vaut leur poussée et l'effort
  //  qu'elles atteignent ; cote3, plat3 : leur rendement en montée et au plat ; vide : jambes dépensées par seconde (négatif : elles se refont) ; boule : reprise en
  //  descente ; lourd : effort permis jambes vides, coton s durant, refait ensuite ; bascule : temps d'attaque en côte, délai pour relâcher, élan (m/s) ; fiole : jambes rendues.
  //  serie, doree : poussées pile d'affilée qui donnent la glisse d'or, et sa durée (s) ;
  //  saut : durée d'un saut de bosse, à lancer entre sautAv avant et sautAp après le sommet (s) ; rein : temps d'aspiration avant le coup de rein (s).
  const REG = {
    g: 9.81, mu: 0.034, base: 2.2, pui: 6.6, vmin: 2.6, air: 0.0042, airS: 0.0021, demi: 3.2, bord: 4, vlat: 3.6, derive: 0.055, adh: 3.3, desc: 2.4, redresse: 0.014, largeT: 0.8, doigt: 3.1,
    fMin: 0.7, fMax: 2.5, patine: 3.1, rebond: 0.15, pause: 1.45, reprise: 1.3, suivi: 0.7, tenu: 0.17, irreg: 0.86, poussee: 4.7, rendu: 0.11, palier: 2.6, doree: 2, seuil: 1.5, cout: 0.085, coutCote: 5, recup: 0.085, boule: 2, lourd: 0.5, coton: 4.2, refait: 0.3,
    bas: 88, haut: 106, monte: 5, baisse: 8, baisseTir: 17, traine: 0.3, rouge: 178, calme: 140, chute: 1.25, vChute: 9.5, bascule: { att: 1.1, delai: 2.2, elan: 1.2 }, reinT: 0.8,
    virages: 2, aspire: 4, chutes: 8,   // premier niveau (à partir de 0) où chaque chose arrive
    frein: 5, pose: 0.9, releve: 0.7, anneau: 42, courbeA: 0.06, duree: 30, faute: 5, barriere: 14,
    tir: { c: { nom: "couché", r: 3.4, souffle: 2.8, tremble: 6, roulis: 0.62, roulisT: 0.8, vent: 0.7, gain: 0.23 }, d: { nom: "debout", r: 8.6, souffle: 5.6, tremble: 15, roulis: 3.4, roulisT: 0.75, vent: 1, gain: 0.31 } },
    fb: 0.3, apnee: 0.12, apneeT: 0.5, apneeMax: 3.4, tenir: 0.32, rearme: 0.55, pioche: 1.7, vol: 0.16, mouche: 0.36, eclair: 2.3, zoneRelais: 0.95,
    vert: 132, orangeT: 152, relance: 3, relanceK: 1.24, baisseCalme: 11, or: { avant: 1.6, annonce: 0.9, ouvert: 2.8, entre: 3, nb: 2 }, duel: { c: 12.5, d: 13.5 },
  };
  // Les adversaires : une forme galénique, ses couleurs, sa coiffe, et une façon de courir (ski : vitesse ; tir : temps passé au pas de tir ; faute : part de cibles manquées).
  const RIVAUX = [
    { nom: "Gélule", a: R, b: C, coiffe: "gelule", ski: 0.96, tir: 8.4, faute: 0.3 }, { nom: "Ampoule", a: B, b: "#FFFFFF", coiffe: "ampoule", ski: 1.04, tir: 11, faute: 0.06 },
    { nom: "Pommade", a: G, b: "#BFE8D3", coiffe: "tube", ski: 1.02, tir: 10.4, faute: 0.12 }, { nom: "Sirop", a: "#B4571F", b: Y, coiffe: "goutte", ski: 1, tir: 9.6, faute: 0.2 },
    { nom: "Comprimé", a: "#ECE6F8", b: "#7A63C9", coiffe: "cachet", ski: 1, tir: 9.8, faute: 0.16 }, { nom: "Granule", a: P, b: "#FFFFFF", coiffe: "pompon", ski: 0.98, tir: 9, faute: 0.24 },
    { nom: "Collyre", a: V, b: C, coiffe: "goutte", ski: 1.03, tir: 10.6, faute: 0.08 }, { nom: "Pastille", a: "#2E8FA8", b: Y, coiffe: "cachet", ski: 0.99, tir: 9.2, faute: 0.2 },
  ];
  const LIEVRE = { nom: "Le lièvre", a: "#35C27C", b: "#D9FFE9", coiffe: "lievre", ski: 1, tir: 11, faute: 0.2, lievre: 1 };
  // Les boucles : [longueur (m), pente (%), virage (degrés, + à droite)].
  const BOUCLES = {
    clairiere: [[14, 0, 0], [20, 4, 24], [16, 0, -20], [24, -6, 0], [20, 0, 30], [28, 0, 0]],
    lisiere: [[12, 0, 0], [22, 6, -30], [12, 0, 0], [26, -7, 26], [16, 3, -18], [28, 0, 0]],
    flacon: [[12, 0, 0], [24, 9, -20], [10, 0, 0], [28, -9, 32], [16, 4, -26], [28, 0, 0]],
    combe: [[12, 0, 0], [16, -5, 24], [18, -9, -34], [20, 8, 0], [16, 2, 28], [28, 0, 0]],
    crete: [[12, 0, 0], [18, 8, 28], [12, -4, -20], [16, 10, -24], [30, -9, 20], [28, 0, 0]],
    bosses: [[12, 0, 0], [12, 7, 0], [12, -7, 18], [12, 8, 0], [12, -8, -24], [14, 7, 0], [16, -7, 22], [26, 0, 0]],
    mur: [[12, 0, 0], [26, 13, 14], [8, 0, 0], [30, -11, -36], [14, 0, 20], [28, 0, 0]],
    toboggan: [[12, 0, 0], [14, 5, -14], [22, -10, 38], [20, -8, -42], [18, 9, 0], [14, 0, 24], [28, 0, 0]],
    lacets: [[10, 0, 0], [16, 6, 38], [16, 7, -40], [14, 0, 30], [26, -9, -30], [14, 0, 24], [26, 0, 0]],
    stade: [[14, 0, 0], [22, 0, 40], [16, 5, 0], [18, -6, -36], [16, 0, 20], [30, 0, 0]],
  };
  // vue : p, la piste vue de profil (la pente et le geste du patineur), sinon vue de dos ; une lettre par boucle quand la caméra change en route.
  // Les courses. suite : [boucle, ce qui l'attend au bout] ; c : tir couché, d : tir debout, r : relais, a : arrivée. tq : temps à battre (s), étalonné par
  // simulation ; tir : l'idée du pas de tir, ou une par tir ; k : place à obtenir ; av : avance exceptionnelle (s), gm : total exceptionnel de beaux gestes, pour le score seulement (réglés sur l'expert de l'étalon) ; g : la graine, choisie quand le tirage par défaut était injuste ; grace : secondes de plus laissées par le dernier de chaque tir de l'éliminatoire.
  const COURSES = [
    { titre: "Sprint d'ouverture, un tir", tir: "calme", court: "le sprint", lieu: "matin", genre: "sprint", suite: [["clairiere", "c"], ["lisiere", "a"]], tq: 61.0, av: 24.6, gm: 2310 },
    { titre: "Sprint sous la neige", tir: "ordre", court: "le sprint enneigé", lieu: "neige", vue: "p", genre: "sprint", suite: [["lisiere", "c"], ["flacon", "d"], ["clairiere", "a"]], tq: 87.5, av: 30.4, gm: 3370, nouveau: "Course vue de profil, et un premier tir debout" },
    { titre: "Poursuite au soleil rasant", tir: "or", court: "la poursuite", lieu: "soir", genre: "poursuite", suite: [["crete", "c"], ["combe", "d"], ["stade", "a"]], tq: 83.3, k: 3, av: 24.0, gm: 3170, nouveau: "Ils partent devant : rattrapez-les, abritez-vous" },
    { titre: "Individuel des crêtes", tir: "calme", court: "l'individuel", lieu: "crete", vue: "p", genre: "individuel", vent: { f: 2.6 }, suite: [["bosses", "c"], ["mur", "d"], ["lisiere", "a"]], tq: 88.6, k: 3, av: 28.2, gm: 3750, nouveau: "Pas de tour, 5 s par faute ; et du vent au tir" },
    { titre: "Départ groupé au stade", tir: "duel", court: "le départ groupé", lieu: "stade", vue: "p", genre: "groupe", suite: [["stade", "c"], ["flacon", "d"], ["bosses", "a"]], tq: 87.5, k: 3, av: 32.0, gm: 3430, nouveau: "Huit skieurs de front, une seule ligne d'arrivée" },
    { titre: "Relais de brigade en forêt", tir: "ordre", court: "le relais", lieu: "neige", genre: "relais", vent: { f: 5 }, suite: [["lisiere", "c"], ["combe", "r"], ["crete", "d"], ["clairiere", "a"]], tq: 104, k: 2, av: 38.3, gm: 3800, nouveau: "Trois balles de secours, puis un relais à passer" },
    { titre: "Éliminatoire aux projecteurs", tir: "duel", court: "l'éliminatoire", lieu: "nuit", vue: "p", genre: "elimine", suite: [["stade", "c"], ["lacets", "d"], ["bosses", "d"], ["clairiere", "a"]], g: 13, grace: [9, 5, 0], tq: 112.0, k: 2, av: 34.4, gm: 4930, nouveau: "Le dernier à quitter chaque tir est éliminé" },
    { titre: "Individuel dans le brouillard", tir: "calme", court: "le brouillard", lieu: "brume", genre: "individuel", brume: 1, vent: { f: 6 }, suite: [["combe", "c"], ["crete", "d"], ["stade", "a"]], g: 3, tq: 83.5, k: 2, av: 18.6, gm: 3720, nouveau: "Les cibles se voilent : attendez l'éclaircie" },
    { titre: "Poursuite de la combe glacée", tir: "or", court: "la combe glacée", lieu: "glace", genre: "poursuite", glace: 1, vent: { f: 6 }, suite: [["toboggan", "c"], ["mur", "d"], ["toboggan", "a"]], tq: 77.5, k: 2, av: 18.1, gm: 3230, nouveau: "Neige dure : ça file, et ça chasse dans les virages" },
    { titre: "Individuel du vent qui tourne", tir: "ordre", court: "le vent qui tourne", lieu: "soir", vue: "p", genre: "individuel", vent: { f: 9, T: 8 }, suite: [["mur", "c"], ["crete", "d"], ["toboggan", "d"], ["lisiere", "a"]], g: 7, tq: 104.0, k: 2, av: 24.4, gm: 4450, nouveau: "Le fanion change d'avis entre deux tirs" },
    { titre: "Relais de nuit sous la neige", tir: "duel", court: "le relais de nuit", lieu: "nuit", genre: "relais", neige: 1, vent: { f: 7 }, suite: [["lacets", "c"], ["flacon", "r"], ["bosses", "d"], ["stade", "a"]], tq: 89.0, k: 1, av: 17.4, gm: 4260, nouveau: "Une seule brigade sur la première marche" },
    { titre: "Grande finale, quatre tirs", tir: ["calme", "ordre", "or", "duel"], court: "la grande finale", lieu: "stade", vue: "pdpdp", genre: "groupe", vent: { f: 7, T: 10 }, suite: [["stade", "c"], ["lacets", "c"], ["mur", "d"], ["toboggan", "d"], ["clairiere", "a"]], tq: 130.0, k: 1, av: 17.0, gm: 6340, nouveau: "Couché, couché, debout, debout : il faut gagner" },
  ];
  const SUITE = [4, 3, 8, 5, 7, 6, 9, 10, 11];   // au-delà des courses dessinées, le circuit reprend, plus relevé à chaque fois
  // Leurs temps à battre, étalonnés un par un ; chaque course de plus les resserre un peu.
  const CIRCUIT = [69, 70, 72, 76, 79, 96, 101, 80, 126], DUR = { apres: 0.985 };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = COURSES.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = COURSES[i], t = Object.assign({}, c); t.n = n; t.i = i;
    if (n >= M) { const tr = n - M; t.titre = "Circuit " + (tr + 1) + " : " + c.court; t.tq = CIRCUIT[tr % SUITE.length] * Math.pow(DUR.apres, tr / 3); t.av = c.av * 0.6; t.k = Math.min(c.k || 2, tr > 4 ? 1 : 2); delete t.nouveau; if (tr % 3 === 0) t.nouveau = "Le circuit reprend, plus relevé, place visée : " + rang(t.k); }
    t.tq = Math.round(t.tq * 10) / 10;
    const temps = virgule(t.tq, t.tq % 1 ? 1 : 0) + " s", nb = t.genre === "relais" ? "brigade" : "";
    t.objectif = !t.k ? "Finir en moins de " + temps + ", devant le lièvre vert" : t.k === 1 ? "Gagner la course" + (nb ? ", à deux relayeurs" : "") : t.genre === "elimine" ? "Survivre aux trois tirs, finir dans les " + t.k + " premiers" : "Finir dans les " + t.k + (nb ? " premières brigades" : " premiers");
    return t;
  }
  const alea = s => { s.graine = (s.graine + 0x6D2B79F5) | 0; let t = Math.imul(s.graine ^ s.graine >>> 15, 1 | s.graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.732;

  /* --- La piste : pente, courbure, altitude, cap et trace polie, mètre par mètre --- */
  const PISTES = {}, AVANT = 20, APRES = 130;
  function piste(nom) {
    if (PISTES[nom]) return PISTES[nom];
    const E = BOUCLES[nom], L = E.reduce((a, e) => a + e[0], 0), n = L + AVANT + APRES, p = new Float32Array(n), k = new Float32Array(n); let i = AVANT;
    for (const e of E) for (let j = 0; j < e[0]; j++, i++) { p[i] = e[1] / 100; k[i] = e[2] / e[0] * Math.PI / 180; }
    for (let q = i + 24; q < n; q++) { k[q] = 0.012 * Math.sin((q - i) * 0.06); p[q] = 0.03 * Math.sin((q - i) * 0.05); }
    const lisse = T => { for (let r = 0; r < 2; r++) { const S = T.slice(); for (let q = 0; q < n; q++) { let a = 0, c = 0; for (let j = -3; j < 4; j++) if (q + j >= 0 && q + j < n) { a += S[q + j]; c++; } T[q] = a / c; } } }; lisse(p); lisse(k);
    const alt = new Float32Array(n), cap = new Float32Array(n), tr = new Float32Array(n), g = nom.length * 1.7; for (let q = 1; q < n; q++) { alt[q] = alt[q - 1] + p[q]; cap[q] = cap[q - 1] + k[q]; }
    // La trace : à la corde dans les virages, vagabonde ailleurs.
    for (let q = 0; q < n; q++) tr[q] = borne(k[q] * 95 + 0.95 * Math.sin((q - AVANT) * 0.085 + g), -2.3, 2.3) * borne((L + AVANT - 6 - q) / 14, 0, 1); lisse(tr); lisse(tr);
    const T = { nom, L, n, p, k, alt, cap, tr, vir: [] };
    // Les virages en descente : de quatre mètres avant à la sortie de la courbe.
    for (let q = 0, a = -1; q < L; q++) { const v = p[q + AVANT] < -0.03 && Math.abs(k[q + AVANT]) > 0.01; if (v && a < 0) a = q; if (!v && a >= 0) { if (q - a > 9) T.vir.push({ a: Math.max(2, a - 3), b: q + 1 }); a = -1; } }
    // Le temps de passage d'un skieur de référence à chaque mètre : il donne aux adversaires une allure vraie (lente en côte, vive en descente).
    T.ref = new Float32Array(L + 1); let v = 3.5; for (let q = 0; q < L; q++) { const pe = p[q + AVANT]; for (let j = 0; j < 4; j++) { const dt = 0.25 / v; T.ref[q + 1] += dt; v = Math.max(1.5, v + ((pe < -0.03 ? 0.5 : REG.base + REG.pui * 0.55) / Math.max(v, REG.vmin) - REG.g * ((pe < 0 ? pe * REG.desc : pe) + REG.mu * 0.8) - (pe < -0.03 ? REG.airS : REG.air) * v * v) * dt); } T.ref[q + 1] += T.ref[q]; }
    return PISTES[nom] = T;
  }
  // L'anneau de pénalité : une boucle plate, toujours à droite.
  const ANNEAU = (() => { const n = 400, z = new Float32Array(n), k = new Float32Array(n).fill(REG.courbeA), cap = new Float32Array(n), tr = new Float32Array(n).fill(1.7); for (let i = 1; i < n; i++) cap[i] = cap[i - 1] + k[i]; return { nom: "anneau", L: 1e9, n, p: z, k, alt: z, cap, tr, vir: [], anneau: 1 }; })();
  const lire = (T, t, d) => { const u = borne(d + AVANT, 0, T.n - 1.001), i = Math.floor(u); return t[i] + (t[i + 1] - t[i]) * (u - i); };
  const pisteDe = (s, i) => piste(s.T.suite[Math.min(i, s.T.suite.length - 1)][0]), ici = s => s.pen > 0 ? ANNEAU : pisteDe(s, s.L), dIci = s => s.pen > 0 ? s.dA % 200 : s.d;

  // À armes égales : un niveau a sa graine, la même pour tous et à chaque essai (rivaux, vent, ordre des cibles, balancement de la mire).
  function creer(n, graine, elan) {
    const T = tour(n), s = {
      n, T, graine: Math.floor(graine || T.g || 4001 + n * 97) | 0, g0: Math.floor(graine || T.g || 4001 + n * 97) | 0, t: 0, acc: 0, tp: 0, phase: "fiche", minuteur: 0, penal: 0, L: 0, d: 0, x: 0, v: 0, doigt: 0, tenu: false, pouls: 96, jambes: 1,
      f: 0, a: 0, inter: 0, flou: 0, tenuT: 0, pe: 0, niv: 0, regul: 0.7, attC: 0, basc: 0, repos: 0, bascules: 0, coton: 0, lourdes: 0, schuss: false, vir: null, virN: 0, virB: 0, virages: 0, abri: null, dansTrace: false, effort: [0, 0, 0, 0],
      pen: 0, dA: 0, anneaux: 0, choc: 0, chutes: 0, phi: 0, st: null, equipier: 0, gestes: 0, serie: 0, mult: elan ? 1.5 : 1, multMax: 1, relance: 0, duels: 0, bras: 1, tPush: 9, per: 0.95, coup: 0, qual: 0, chaine: 0, chaineMax: 0, patine: 0, abriT: 0, rein: 0, sprint: false, desc: null, msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, arrivee: false, tA: 0, place: 0, elimine: false,
      stats: { bouchons: 0, sansfaute: 0, serie: 0, metres: 0, victoires: 0, pointe: 0 }, tirs: [], mouches: 0, gains: [], src: {}, piles: 0, poussees: 0, accrocs: 0, heurts: 0, verdict: "", dorees: 0,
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
  // Un beau geste : ses points passent par le multiplicateur, qui monte ensuite d'un demi-point (k = 0 : il ne monte pas) ; une faute franche le ramène à x1.
  const beau = (s, pts, mot, k) => { s.gestes += pts * s.mult; if (mot) s.src[mot] = (s.src[mot] || 0) + pts * s.mult; if (s.gains.length < 9) s.gains.push({ p: Math.round(pts * s.mult), m: mot }); if (k !== 0) { s.mult = Math.min(4, s.mult + 0.5); s.multMax = Math.max(s.multMax, s.mult); } if (mot) dire(s, mot, 1); }, casse = s => { if (s.mult > 1) s.evt.push("casse"); s.mult = 1; };
  const partir = s => { if (s.phase === "fiche") { s.phase = "feux"; s.minuteur = 2.1; } };

  /* --- Le pas de tir --- */
  const BX = [-40, -20, 0, 20, 40];
  function ouvrirTir(s) {
    s.graine = (Math.imul(s.g0, 7919) + s.tirs.length * 104729) | 0;   // le même pas de tir, quel que soit ce qui s'est passé avant
    const k = s.T.suite[s.L][1], ve = s.T.vent, q = { k, cfg: REG.tir[k], r: REG.tir[k].r * Math.max(0.8, 1.04 - 0.02 * s.n), res: [null, null, null, null, null], tirs: 0, max: 5, pioche: s.T.genre === "relais" ? 3 : 0, tt: 0, A: { x: -40 + 9 + 3 * alea(s), y: 13 + 4 * alea(s) }, R: { x: 0, y: 0 }, apnee: false, ta: 0, damp: 0, arme: 0.2, phb: alea(s) * 6.28, phh: 0, ox: 0, oy: 0, vol: null, traces: [], der: 0, poulsIn: s.pouls, irr: 1 - s.regul, serie0: 0,
      vs: alea(s) < 0.5 ? -1 : 1, vf: ve ? ve.f * (0.6 + 0.4 * alea(s)) * REG.tir[k].vent : 0, vT: ve && ve.T || 0, vp: alea(s) * 6.28, vent: 0, brp: alea(s) * 6.28, voile: 0 };
    s.st = q; majVent(s, q); q.R.x = q.A.x; q.R.y = q.A.y; s.phase = "tir"; q.rates = 0; q.avantRate = 1;
    q.idee = Array.isArray(s.T.tir) ? s.T.tir[s.tirs.length % s.T.tir.length] : s.T.tir; dire(s, IDEES[q.idee], 0);
    if (q.idee === "ordre") { q.ordre = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.floor(alea(s) * (i + 1)), a = q.ordre[i]; q.ordre[i] = q.ordre[j]; q.ordre[j] = a; } q.suivi = true; }
    if (q.idee === "or") q.or = { e: 0, t: REG.or.avant, i: -1, nb: 0, file: [0, 1, 2, 3, 4].map(i => [alea(s), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]) };   // e : 0 attend, 1 annoncé, 2 ouvert, 3 gagné
    if (q.idee === "duel") { const A = avance(s), r = enCourse(s).filter(r => r.outT === undefined || r.outT > s.t).sort((a, b) => Math.abs(rival(s, a, s.t).A - A) - Math.abs(rival(s, b, s.t).A - A))[0], D = REG.duel[k] * (0.88 + 0.24 * alea(s)) * (1 - 0.006 * Math.min(12, s.n)), t = []; for (let i = 0; i < 5; i++) t.push(D * (0.24 + 0.19 * (i + (i < 4 ? (alea(s) - 0.5) * 0.5 : 0)))); q.duel = { r, t, n: 0, etat: 0 }; }
  }
  const IDEES = { calme: "Cœur calme !", ordre: "Dans l'ordre !", or: "Guettez l'or !", duel: "Duel !" };
  // Ce que vaut une cible : de 1 à 3 selon le pouls. Le prochain de la liste numérotée. La fenêtre de la cible d'or. Le voisin du duel.
  const prix = s => s.pouls <= REG.vert ? 3 : s.pouls <= REG.orangeT ? 2 : 1, suivant = q => q.ordre ? q.ordre.find(i => !q.res[i]) : undefined;
  function majIdee(s, q, dt) {
    const o = q.or, D = q.duel; if (q.clos) return;
    if (o && o.e < 3) { o.t -= dt; if (o.e && q.res[o.i]) { o.e = 0; o.t = REG.or.entre; } else if (o.t <= 0) { if (o.e === 0) { const L = [0, 1, 2, 3, 4].filter(i => !q.res[i]); if (o.nb >= REG.or.nb || !L.length) o.e = 3; else { o.nb++; o.i = o.file.find(i => L.includes(i) && i !== o.der); if (o.i === undefined) o.i = L[0]; o.der = o.i; o.e = 1; o.t = REG.or.annonce; } } else if (o.e === 1) { o.e = 2; o.t = REG.or.ouvert; s.evt.push("dore"); } else { o.e = 0; o.i = -1; o.t = REG.or.entre; } } }
    if (D && !D.etat) { const n = D.t.filter(t => t <= q.tt).length; if (n > D.n) { D.n = n; s.evt.push("voisin"); if (n === 5) { D.etat = -1; dire(s, D.r.nom + " sort devant", -1); } } }
  }
  const majVent = (s, q) => { q.vent = q.vf * (q.vT ? Math.sin(q.vp + q.tt * 6.2832 / q.vT) : q.vs * (1 + 0.12 * Math.sin(q.tt * 1.3 + q.vp))); q.voile = s.T.brume ? borne(0.52 + 0.62 * Math.sin(q.brp + q.tt * 1.5), 0, 0.95) : 0; };
  // La mire : la respiration, le cœur, le balancement du corps. La poussée du vent, elle, ne se voit qu'au fanion : elle dévie la balle.
  function majTir(s, dt) {
    const q = s.st, c = q.cfg; q.tt += dt; if (q.arme > 0) q.arme -= dt; majVent(s, q); majIdee(s, q, dt);
    q.damp += ((q.apnee ? 1 : 0) - q.damp) * Math.min(1, dt * 3 / REG.apneeT); if (q.apnee) q.ta += dt;
    // La course se paie ici, de trois façons : cœur haut, l'anneau saute plus fort et plus longtemps ; jambes fatiguées, le corps balance et l'apnée raccourcit ;
    // poussées irrégulières, le cœur bat sans régularité, plus fort, et la respiration reste ample. Tout s'apaise peu à peu.
    const fa = Math.max(0, s.pouls - 125) / 45, fat = 1 - s.jambes; q.irr *= Math.exp(-dt / 20); q.tient = REG.apneeMax * (1 - 0.32 * Math.min(1.4, fa)) * (1 - 0.3 * fat); const am = (1 + 1.9 * fa) * (1 + (q.apnee ? Math.max(0, q.ta - q.tient) * 1.1 : 0)), ab = c.souffle * (1 + 1.2 * q.irr) * (1 - (1 - REG.apnee) * q.damp), ro = am * (1 + 1.5 * fat);
    q.phb += dt * 6.2832 * REG.fb * (1 - 0.85 * q.damp); const av = Math.floor(q.phh); q.phh += dt * s.pouls / 60 * (1 + 0.55 * q.irr * Math.sin(q.tt * 2.9 + q.brp)); if (Math.floor(q.phh) !== av) s.evt.push("battement");
    const kick = Math.exp(-(q.phh % 1) / (0.2 + REG.traine * Math.min(1.3, fa + 0.7 * q.irr))),   // cœur haut : l'anneau retombe plus tard, le créneau entre deux battements se resserre
      T = c.tremble * Math.max(0, s.pouls - 78) / 100 * am * (1 + 1.5 * q.irr), k = Math.sqrt(2 * dt / c.roulisT); q.kick = kick; q.T = T;
    q.ox += -q.ox / c.roulisT * dt + c.roulis * k * gauss(s); q.oy += -q.oy / c.roulisT * dt + c.roulis * 0.7 * k * gauss(s);
    q.R.x = q.A.x + ab * (q.k === "d" ? 0.45 : 0.2) * Math.sin(q.phb * 0.5 + 1) + T * 0.35 * kick + q.ox * ro; q.R.y = q.A.y + ab * Math.sin(q.phb) - T * kick + q.oy * ro;
    if (q.vol) { q.vol.t += dt; if (q.vol.t >= REG.vol) impact(s, q); }
    if (s.phase === "tir" && q.tt > REG.duree && !q.vol) { dire(s, "Temps de tir écoulé", -1); finirTir(s); }
  }
  const viser = (s, dx, dy) => { if (s.phase !== "tir" || s.fini) return; const A = s.st.A; A.x = borne(A.x + dx, -62, 62); A.y = borne(A.y + dy, -26, 26); };
  function presser(s) { if (s.fini) return; if (s.phase === "fiche") { if (s.tp > 0.7) partir(s); return; } if (s.phase === "tir" && !s.st.apnee && !s.st.clos) { s.st.apnee = true; s.st.ta = 0; } }
  function relacher(s) {
    if (s.fini || s.phase !== "tir" || !s.st.apnee) return; const q = s.st, tenu = q.ta; q.apnee = false; q.ta = 0;
    if (tenu < REG.tenir) { if (tenu > 0.05) dire(s, "Tenez un instant avant de lâcher", 0); return; }
    if (q.arme > 0 || q.vol || q.clos) return;
    q.vol = { t: 0, x: q.R.x + q.vent, y: q.R.y, x0: q.R.x, y0: q.R.y, dans: q.phh % 1, prix: prix(s), or: q.or && q.or.e === 2 ? q.or.i : -1 }; q.tirs++; s.evt.push("coup");
  }
  function impact(s, q) {
    const v = q.vol; q.vol = null; let i = -1, m = 1e9; for (let j = 0; j < 5; j++) if (!q.res[j]) { const d = Math.hypot(v.x - BX[j], v.y); if (d < m) { m = d; i = j; } }
    const r = q.r, ok = m < r + 0.45;   // la balle qui mord le bord compte
    if (ok) {
      const e = m / r, mo = e < REG.mouche, vite = q.tt - q.der < REG.eclair; q.res[i] = { e, mouche: mo, t: s.t }; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.stats.bouchons++; if (mo) s.mouches++;
      const hors = q.ordre && q.suivi && i !== q.ordre[q.res.filter(x => x).length - 1]; if (hors) q.suivi = false;
      beau(s, 12 + Math.round(12 * (1 - Math.min(1, e))) + (vite ? 7 : 0) + (q.idee === "calme" ? 9 * (v.prix - 1) : 0), hors ? "Pas dans l'ordre" : mo ? "Plein centre" : vite ? "Tir éclair" : "Touché"); if (hors) s.msgC = 0; s.evt.push(mo ? "mouche" : "ok");
      if (v.or === i) { q.or.e = 3; s.evt.push("carton"); if (q.rates) { q.max++; q.rates--; s.mult = Math.max(s.mult, q.avantRate); dire(s, "Raté effacé !", 1); } else { q.joker = 1; dire(s, "Prochain raté effacé", 1); } }
    } else if (q.joker) { q.joker = 0; q.max++; q.traces.push({ x: borne(v.x, -58, 58), y: borne(v.y, -22, 22), t: s.t }); dire(s, "Raté effacé !", 1); s.evt.push("rate"); }
    else { s.serie = 0; q.rates++; q.avantRate = s.mult; q.suivi = false; casse(s); q.traces.push({ x: borne(v.x, -58, 58), y: borne(v.y, -22, 22), t: s.t }); const dx = v.x - BX[i]; dire(s, i < 0 || m > 13 ? "Dans la neige" : Math.abs(dx) > Math.abs(v.y) ? (dx > 0 ? "Trop à droite" : "Trop à gauche") : v.y < 0 ? "Trop haut" : "Trop bas", -1); s.evt.push("rate"); }
    q.der = q.tt; const reste = q.res.filter(x => !x).length;
    if (!reste || q.tirs >= q.max + q.pioche) return finirTir(s);
    q.arme = q.tirs >= q.max ? REG.pioche : REG.rearme; if (q.tirs === q.max && q.pioche) dire(s, "Balles de secours : " + q.pioche, 0);
  }
  function finirTir(s) {
    const q = s.st, m = q.res.filter(x => !x).length; q.clos = true; q.apnee = false; s.tirs.push({ k: q.k, faits: 5 - m, temps: q.tt, pouls: q.poulsIn }); s.phase = "releve"; s.minuteur = REG.releve + 0.35; s.m = m;
    if (!m) { s.stats.sansfaute++; const net = q.ordre && q.suivi, D = q.duel, gagne = D && !D.etat; if (gagne) { D.etat = 1; s.duels++; } if (net || gagne) s.relance = REG.relance; beau(s, 40 + (net || gagne ? 25 : 0), net ? "Dans l'ordre : relance !" : gagne ? "Duel gagné : devant !" : "Cinq sur cinq !", 0); s.evt.push("carton"); }
    else if (s.T.genre === "individuel") { s.penal += m * REG.faute; dire(s, pl(m, "faute", "fautes") + " : " + m * REG.faute + " s de plus", -1); }
    else dire(s, m > 1 ? m + " ratés : " + m + " tours de pénalité" : "1 raté : un tour de pénalité", -1);
  }
  function quitterTir(s) {
    const m = s.m; if (m && s.T.genre !== "individuel") { s.pen = s.pen0 = m * REG.anneau; s.dA = 0; s.anneaux += m; s.phase = "ski"; s.v = 3; s.x = 1; s.evt.push("anneau"); return; }
    suivante(s);
  }
  function suivante(s) {
    // L'éliminatoire : sorti après l'heure du dernier, on rend son dossard.
    const lim = s.sorties && s.sorties.find(o => o.i === s.L); if (lim && s.t > lim.t) return eliminer(s); if (lim) { dire(s, lim.r.nom + " est éliminé", 1); lim.fait = 1; s.evt.push("carton"); }
    s.L++; s.d = 0; s.pen = 0; s.st = null; s.phase = "ski"; s.v = Math.max(s.v, s.relance > 0 ? 6 : 3); s.desc = null; s.vir = null; s.tPush = 0.6; s.inter = 0; s.f = 0; if (s.relance > 0) dire(s, "Relance !", 1);
  }
  const eliminer = s => { s.elimine = true; s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Dernier sorti : éliminé", -1); s.evt.push("rate"); };

  /* --- L'allure : le doigt bat la mesure, sa cadence fait la vitesse --- */
  // f : poussées par seconde ; l'allure va de 0 (on glisse) à 1 (attaque pleine). ZA : les bornes entre récupérer, tenir le rythme et attaquer.
  const ZA = [0.28, 0.64], allureDe = f => borne((f - REG.fMin) / (REG.fMax - REG.fMin), 0, 1.12), cadenceDe = a => REG.fMin + a * (REG.fMax - REG.fMin), nivDe = a => a < ZA[0] ? 0 : a < ZA[1] ? 1 : 2;
  // Une poussée, vers le côté c (-1 ou 1). Aucun instant imposé : son écart avec la précédente donne la cadence, sa régularité la qualité de la glisse.
  // age : temps déjà passé depuis le vrai retour du doigt, qu'on ne reconnaît que quelques pixels plus loin.
  function pousser(s, c, age) {
    if (s.fini || s.phase !== "ski" || s.choc > 0 || s.vir) return false;
    const ag = Math.min(age || 0, 0.15), t = s.tPush - ag; if (t < REG.rebond && s.coup) return false; s.bras = c; s.coup++; s.poussees++; s.tPush = ag; s.verdict = "";
    const f = 1 / t, vite = f > REG.patine; let q = REG.irreg;
    if (t > REG.pause) { s.inter = 0; s.flou = 0; s.f = Math.max(s.f, REG.reprise); }   // on repart : une allure moyenne, dès la première poussée
    else {
      s.f += (Math.min(f, REG.patine) - s.f) * REG.suivi; const r = s.inter ? Math.abs(Math.log(t / s.inter)) : 9;
      if (vite) { s.patine++; s.flou++; s.pouls += 1.5; s.evt.push("patine"); s.verdict = "vite"; if (s.patine === 3) dire(s, "Trop vite : les skis patinent", -1); }
      else if (r < REG.tenu) { s.patine = 0; s.flou = 0; s.piles++; s.verdict = "tenu"; q = 1; tenir(s, t, 1 - r / REG.tenu); }
      else { s.patine = 0; s.flou++; }
      if (s.flou >= 3) { s.tenuT = 0; s.chaine = 0; }   // changer d'allure ne coûte rien ; hacher, si
      s.regul += ((q === 1 ? 1 : 0.25) - s.regul) * 0.16; s.inter = q === 1 ? mel(s.inter, t, 0.4) : t;
    }
    if (vite) q = 0.4; s.qual = q; s.pe += REG.poussee * q * (s.coton > 0 ? REG.lourd : mel(0.72, 1, borne(s.jambes / 0.2, 0, 1))); s.evt.push(q === 1 ? "poussee" : "pas");
    if (s.rein > 0 && nivDe(allureDe(s.f)) === 2) { s.rein = 0; s.v += 1.3; s.relance = Math.max(s.relance, 1.1); beau(s, 14, "Coup de rein !"); s.evt.push("carton"); if (s.devant) s.devant.def = s.t; }
    return true;
  }
  // Le rythme tenu, à n'importe quelle allure : il paie au temps qu'il dure, donc autant quand on récupère que quand on attaque.
  function tenir(s, t, net) {
    s.chaine++; s.chaineMax = Math.max(s.chaineMax, s.chaine); s.gestes += (2.4 + 2.6 * net) * t * s.mult; const a = s.tenuT; s.tenuT += t;
    if (Math.floor(s.tenuT / REG.palier) > Math.floor(a / REG.palier)) { if (Math.floor(s.tenuT / REG.palier) % 3 === 0) { s.relance = Math.max(s.relance, REG.doree); s.dorees++; beau(s, 14, "Glisse d'or !"); s.evt.push("doree"); } else { beau(s, 8, "Rythme tenu"); s.evt.push("ok"); } }
  }
  // Ce que le terrain récompense, mètre par mètre : 0 récupérer, 1 tenir le rythme, 2 attaquer. C'est la couleur du profil ; rien n'oblige à la suivre.
  const zone = (T, d, fin) => { if (T.anneau) return 1; if ((fin === "c" || fin === "d") && T.L - d < 24) return 0; const p = lire(T, T.p, d); return p < -0.022 ? 0 : p > 0.02 || fin === "a" && T.L - d < 32 ? 2 : 1; };
  const zoneIci = s => zone(ici(s), dIci(s) + 1.5, s.T.suite[s.L][1]);
  // La ligne, sans que le joueur ait à s'en occuper : la trace, et à côté d'un dos qu'on rattrape.
  function ideal(s) {
    const T = ici(s), d = dIci(s), v = Math.max(s.v, 3), x = lire(T, T.tr, d + v * 0.4); if (s.pen > 0) return x / REG.doigt; if (s.T.suite[s.L][1] === "r" && T.L - s.d < 26) return 1.2 / REG.doigt;
    const D = []; for (const r of s.riv) { if (r.lievre) continue; const q = vuRival(s, r); if (q.etat !== "ski" || q.L !== s.L) continue; const dz = q.d - s.d; if (dz > -1.3 && dz < (s.v > (q.v ? 1 / Math.max(0.05, q.v * r.f) : 0) + 0.4 ? 3.4 : 2)) D.push([xRival(s, r, T, q.d), Math.abs(dz) < 1.6]); }
    if (!D.length) return x / REG.doigt; let m = 1e9, b = x; for (let c = -2.7; c < 2.71; c += 0.3) { const lib = Math.min(...D.map(r => Math.abs(r[0] - c))), k = Math.abs(c - x) + 0.6 * Math.abs(c - s.x) + (D.some(r => r[1] && (r[0] - s.x) * (r[0] - c) < 0) ? 4 : 0) + (lib < 0.95 ? 9 * (0.95 - lib) : 0); if (k < m) { m = k; b = c; } } return borne(b, -2.75, 2.75) / REG.doigt;
  }
  // Le virage en descente, à partir du niveau 3 : on ne pousse plus, on place ses skis. Dans la trace, on garde sa vitesse ; dehors, on la perd.
  function virage(s, T, d, dt) {
    const v = !T.anneau && s.T.n >= REG.virages && T.vir.find(o => d >= o.a && d < o.b);
    if (!s.vir && v && d < v.a + 4 && s.v > 5) { s.vir = v; s.virN = s.virB = 0; s.pe = 0; s.evt.push("virage"); }
    if (s.vir) { s.virN += dt; if (s.dansTrace) s.virB += dt; if (!v) { const u = s.virB / Math.max(0.1, s.virN); s.vir = null; s.tPush = 0.6; s.inter = 0; s.virages++; if (u > 0.62) { s.v += 0.8; s.relance = Math.max(s.relance, 1); beau(s, 16, "Belle trajectoire"); s.evt.push("ok"); } } }
  }

  /* --- La piste --- */
  function pasSki(s, dt) {
    const T = ici(s), d = dIci(s), p = lire(T, T.p, d), k = lire(T, T.k, d), tr = lire(T, T.tr, d), gl = s.T.glace && !T.anneau ? 1 : 0, t = s.t, fin = s.T.suite[s.L][1];
    if (s.choc > 0) { s.choc -= dt; s.v = Math.max(0, s.v - 12 * dt); if (s.choc <= 0) { s.v = 3.2; s.x = borne(s.x, -2.6, 2.6); s.tPush = 9; } s.pouls += (110 - s.pouls) / 14 * dt; return; }
    const sp0 = s.sprint; s.sprint = !T.anneau && fin === "a" && T.L - s.d < 32; if (s.sprint && !sp0) dire(s, "Sprint !", 1);
    virage(s, T, d, dt); s.tPush += dt; if (s.coton > 0) { s.coton -= dt; if (s.coton <= 0) s.jambes = Math.max(s.jambes, REG.refait); } if (s.relance > 0) s.relance -= dt;
    // La poussée attendue ne vient pas : l'allure retombe tout de suite, sans attendre la suivante.
    if (s.vir) s.f = 0; else if (s.f > 0 && s.tPush * s.f > 1.12) s.f = s.tPush > REG.pause ? 0 : 1.12 / s.tPush; const a = s.a = s.f > 0 ? allureDe(s.f) : 0, glisse = s.f <= 0; s.niv = nivDe(a); s.per = s.f > 0 ? 1 / s.f : 0.95;
    s.schuss = p < -0.02 && s.v > 5 && (s.tPush > 0.55 || !!s.vir);
    // À l'abri : juste derrière un adversaire.
    s.abri = null; if (s.pen <= 0) for (const r of s.riv) { if (r.lievre) continue; const q = vuRival(s, r); if (q.etat !== "ski" || q.L !== s.L) continue; const dz = q.d - s.d, dx = xRival(s, r, T, q.d) - s.x; if (dz > 0.8 && dz < 7 && Math.abs(dx) < 1.1) s.abri = r; if (r.dz > 0 && dz <= 0 && Math.abs(dx) < 3.4 && t > 3 && !(t - r.rep < 9)) { r.rep = t; beau(s, 6, "Doublé !", 0); } r.dz = dz; if (Math.abs(dz) < 0.9 && Math.abs(dx) < 0.45 && !(s.heurt > t) && t > 2.5) { s.heurt = t + 0.9; s.heurts++; s.v *= 0.9; s.x += dx > 0 ? -0.35 : 0.35; s.evt.push("tape"); } }
    if (s.abri && s.T.n >= REG.aspire) { s.devant = s.abri; s.abriT += dt; if (s.abriT > REG.reinT && s.rein <= 0 && !(s.reinA > t)) { s.rein = 2.6; s.reinA = t + 7; s.evt.push("rein"); } } else s.abriT = Math.max(0, s.abriT - 2 * dt); if (s.rein > 0) s.rein -= dt;
    // La vitesse : chaque poussée rend son énergie en un dixième de seconde ; la pente, la neige et l'air en reprennent.
    const hors = Math.abs(s.x) > REG.demi; s.hors = hors; s.dansTrace = Math.abs(s.x - tr) < REG.largeT && !hors; const de = s.pe * (1 - Math.exp(-dt / REG.rendu)); s.pe -= de;
    const mu = (REG.mu + (s.T.lieu === "neige" || s.T.neige ? 0.003 : 0)) * (s.vir && s.dansTrace ? 0.5 : 1) * (gl ? 0.7 : 1) + (hors ? 0.17 : 0), air = (s.schuss ? REG.airS : REG.air) * (s.abri ? 0.55 : 1);
    s.v = Math.max(1.2, s.v + de * (s.relance > 0 ? REG.relanceK : 1) * borne((15 - s.v) / 6, 0, 1) / Math.max(s.v, REG.vmin) - (REG.g * ((p < 0 ? p * REG.desc : p) + mu) + (air + (p < -0.02 && !s.schuss && s.v > 6 ? REG.redresse : 0)) * s.v * s.v) * dt);
    // Le virage pousse dehors ; trop vite, les skis chassent.
    const f = s.v * s.v * Math.abs(k), adh = REG.adh * (gl ? 0.62 : 1), chasse = !!s.vir && f > adh; if (chasse && !s.chasse) s.evt.push("chasse"); s.chasse = chasse; if (!s.vir) s.doigt += (ideal(s) - s.doigt) * Math.min(1, 6 * dt);
    const vl = REG.vlat * (chasse ? 0.7 : 1), but = s.vir && !s.tenu ? s.x : borne(s.doigt, -1.2, 1.2) * REG.doigt, vx = borne((but - s.x) * 4.2, -vl, vl) - (s.vir ? Math.sign(k) * f * REG.derive * (gl ? 1.7 : 1) : 0); s.vx = vx; s.x += vx * dt;
    if (Math.abs(s.x) > REG.bord) { s.x = Math.sign(s.x) * REG.bord; if (s.v > REG.vChute && s.T.n >= REG.chutes) { s.choc = REG.chute; s.vir = null; s.chutes++; casse(s); dire(s, "Chute !", -1); s.evt.push("chute"); return; } }
    if (hors && !s.avHors) { s.accrocs++; dire(s, "Poudreuse !", -1); s.evt.push("tape"); } s.avHors = hors;
    // Le cœur suit l'effort avec retard ; les jambes se vident au-dessus du seuil, plus vite en côte, et se refont en dessous, surtout en descente.
    const cible = REG.bas + REG.haut * Math.pow(Math.min(1.1, a), 0.9) * (1 + 0.8 * Math.max(0, p)) - (s.abri ? 8 : 0) + (s.coton > 0 ? 24 : 0); s.pouls = borne(s.pouls + (cible - s.pouls) / (cible > s.pouls ? REG.monte : REG.baisse) * dt, 70, 205);
    const x = s.f / REG.seuil, w = x * x - 1; s.jambes = borne(s.jambes - (s.coton > 0 ? -0.05 : w > 0 ? REG.cout * w * (1 + REG.coutCote * Math.max(0, p)) : REG.recup * w * (s.schuss ? REG.boule : 1)) * dt, 0, 1);
    if (s.jambes <= 0 && s.coton <= 0) { s.coton = REG.coton; s.lourdes++; s.mult = Math.max(1, Math.round(s.mult) / 2); s.tenuT = 0; s.attC = s.basc = 0; dire(s, "Jambes vides !", -1); s.evt.push("rate"); }
    // La bascule : avoir attaqué la côte, puis relâcher au sommet ; l'élan emporte le skieur.
    if (p > 0.018 && !T.anneau) { if (s.niv === 2 && s.coton <= 0) s.attC += dt; s.basc = 0; } else if (s.attC) { if (s.attC >= REG.bascule.att) { s.basc = REG.bascule.delai; s.repos = 0; } s.attC = 0; }
    if (s.basc > 0) { s.basc -= dt; s.repos = s.niv === 0 ? s.repos + dt : 0; if (s.repos > 0.3) { s.basc = 0; s.bascules++; s.v += REG.bascule.elan; s.relance = Math.max(s.relance, 1.6); s.jambes = Math.min(1, s.jambes + 0.08); beau(s, 16, "Bascule !"); s.evt.push("bascule"); } }
    // Le corps suit la main : à chaque poussée le poids passe d'un ski sur l'autre, puis la glisse s'étire jusqu'à la suivante.
    { const n = s.coup * 2 + (s.bras > 0 ? 0 : 1), u = Math.min(1, s.tPush / s.per); s.phi = Math.PI * (n + 0.94 * Math.pow(u, 0.75)); }
    const ds = s.v * dt / (1 - borne(k * s.x, -0.3, 0.3)); s.stats.metres += s.v * dt; s.stats.pointe = Math.max(s.stats.pointe, s.v * 3.6); s.effort[s.niv] += dt; if (glisse) s.effort[3] += dt;
    if (p < -0.045 && !T.anneau) { if (!s.desc) s.desc = { t: 0, a: 0 }; s.desc.t += dt; if (s.schuss) s.desc.a += dt; } else if (s.desc && p > -0.02) { const q = s.desc; s.desc = null; if (q.t > 0.8 && q.a > 0.66 * q.t) { beau(s, 10, "Bien glissé"); s.evt.push("ok"); } }
    if (s.pen > 0) { s.pen -= ds; s.dA += ds; if (s.pen <= 0) { s.evt.push("sorti"); suivante(s); } return; }
    s.d += ds; if (T.L - s.d < 0 && fin !== "a" && fin !== "r") s.d = T.L; const reste = T.L - s.d;
    if (fin === "c" || fin === "d") { if (reste < 12) { const vm = Math.sqrt(2 * REG.frein * Math.max(0, reste)) + 0.5; if (s.v > vm) { s.v = vm; s.freine = true; } s.x += (0 - s.x) * Math.min(1, 2 * dt); }
      if (reste <= 0.05) { s.d = T.L; s.v = 0; s.freine = false; s.phase = "pose"; s.minuteur = REG.pose; s.tenu = false; if (s.pouls <= REG.calme) { beau(s, 15, "Entrée au calme"); s.evt.push("ok"); } } }
    else if (fin === "r" && reste <= 0) {
      // Le relais : l'équipier part avec l'élan qu'on lui donne. Il a des jambes neuves : celles qu'on garde pour soi sont perdues.
      const j = s.jambes; s.equipier++; s.L++; s.d = 0; s.x = 1.2; s.pouls = 98; s.jambes = 1; s.coton = 0; s.vir = null; s.v = Math.max(4.5, s.v * 0.9); s.evt.push("relais");
      if (j < 0.45) { s.relance = Math.max(s.relance, 2); beau(s, 30, "Tout donné !"); s.evt.push("carton"); } else beau(s, 8, "Relais passé", 0);
    } else if (fin === "a" && reste <= 0) {
      s.arrivee = true; s.tA = moment(s) + reste / Math.max(1, s.v); s.fini = true; s.phase = "fin"; s.place = place(s); s.reussi = s.tA <= s.cible; if (s.T.k && s.place === 1) s.stats.victoires = 1; s.evt.push("arrivee");
    }
  }
  function unPas(s) {
    const dt = PAS;
    if (s.phase === "fiche") { s.tp += dt; if (s.tp > 14) partir(s); return; }
    if (s.phase === "feux") { const a = Math.ceil(s.minuteur / 0.7); s.minuteur -= dt; if (Math.ceil(s.minuteur / 0.7) !== a) s.evt.push(s.minuteur > 0 ? "bip" : "go"); if (s.minuteur <= 0) { s.phase = "ski"; s.v = 3; } return; }
    if (s.phase === "fin") return;
    s.t += dt;
    if (moment(s) > s.cible + REG.barriere) { s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Hors délai", -1); return; }
    const lim = s.sorties && s.sorties.find(o => o.i === s.L); if (lim && s.t > lim.t + 0.2) return eliminer(s);
    if (s.phase === "ski") pasSki(s, dt);
    else {
      if (s.phase !== "fin") s.jambes = Math.min(1, s.jambes + 0.025 * dt), s.pouls += (74 - s.pouls) / (s.st && s.st.idee === "calme" && !s.st.apnee ? REG.baisseCalme : REG.baisseTir) * dt;
      if (s.phase === "pose") { s.minuteur -= dt; if (s.minuteur <= 0) ouvrirTir(s); }
      else if (s.phase === "tir") majTir(s, dt);
      else if (s.phase === "releve") { s.minuteur -= dt; s.st.tt += dt; if (s.minuteur <= 0) quitterTir(s); }
    }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score : 1 000 points (fois le coefficient du niveau) pour une qualification au plus juste. Le reste se gagne de deux façons :
  // l'avance prise à l'arrivée, et les beaux gestes (centre de la cible, tirs rapides, cœur calme, sans-faute, trace, schuss, fioles) multipliés de x1 à x4.
  // Course parfaite (av et gm tenus) : 2 500 fois le coefficient, comme aux autres bornes ; au-delà, 3 000 au plus.
  // À la fin : ce qui a le plus rapporté, et une seule chose à travailler, celle qui a coûté le plus de secondes (estimées).
  const FAMILLES = [["Tir", /centre|Touché|éclair|ordre|Cinq|Duel|effac|calme/], ["Rythme", /Rythme|Glisse d'or/], ["Effort bien placé", /Bascule|glissé|donné/], ["Virages", /trajectoire/], ["Dépassements", /Doublé|rein/]];
  function lecon(s) {
    const G = FAMILLES.map(([n, x]) => [n, Object.keys(s.src).reduce((a, m) => a + (x.test(m) ? s.src[m] : 0), 0)]).filter(g => g[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(g => g[0] + " +" + Math.round(g[1]));
    const rates = s.tirs.reduce((a, x) => a + 5 - x.faits, 0), lent = s.tirs.reduce((a, x) => a + Math.max(0, x.temps - 7), 0), ps = s.poussees ? s.piles / s.poussees : 0, cotes = s.T.suite.length, L = [[rates * REG.faute, rates > 1 ? rates + " cibles manquées : attendez l'anneau vert" : "1 cible manquée : attendez l'anneau vert"], [s.lourdes * 3, "Jambes vides : relâchez au sommet des côtes"], [lent * 0.8, "Au tir, plus vite entre deux cibles"], [Math.max(0, 0.8 - ps) * s.poussees * 0.09, "Gardez la même cadence plus longtemps"], [Math.max(0, cotes - s.bascules) * 0.9, "Attaquez les côtes, relâchez au sommet"], [Math.max(0, s.jambes - 0.35) * 4, "Il restait des jambes : attaquez plus"], [s.accrocs * 1.5, "En virage, restez dans la trace"], [0.6, "Tenez votre rythme : la glisse d'or approche"]].sort((a, b) => b[0] - a[0]);
    return { gains: G, conseil: L[0][1], cout: L[0][0] };
  }
  function score(s) {
    const coef = 1 + s.n / 2, av = borne((s.cible - s.tA) / s.T.av, 0, 1.3), be = borne(s.gestes / s.T.gm, 0, 1.3);
    const brut = s.reussi ? Math.min(3000, 1000 + 750 * Math.pow(av, 1.3) + 750 * Math.pow(be, 1.7)) : 600 * borne(avance(s) / s.T.suite.length, 0, 1) + 300 * Math.min(1, be);
    return Math.round(brut * coef / 10) * 10;
  }

  /* ================= Le dessin et les commandes (navigateur seulement) ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  // Les lieux. ciel : [hauteur, r, v, b] du bas vers le haut ; monts : [graine, hauteur, finesse, voile, enneigement] ; clair, ombre : la neige au soleil et à
  // l'ombre ; brume : couleur et densité (par mètre) du lointain ; am : teinte posée sur les arbres et les gens ; cote : ce qui borde la piste ; sol : le soleil.
  const LIEUX = {
    matin: { ciel: [[0, 232, 240, 250], [0.16, 178, 216, 246], [0.5, 92, 162, 226], [1, 40, 100, 188]], nuage: 0.54, monts: [[3, 92, 0.011, 0.42, 0.75], [57, 50, 0.019, 0.24, 0.5]], sol: { x: 610, e: 118, r: 13, c: [255, 246, 214] }, clair: [252, 252, 255], ombre: [150, 178, 226], brume: [214, 230, 246, 0.008], foret: ["#5C8792", "#24544F"], am: ["#FFE9C4", 0.05], dense: 0.8, sapin: 1 },
    neige: { ciel: [[0, 214, 214, 232], [0.3, 180, 182, 212], [1, 128, 132, 176]], nuage: 0.3, gris: 1, monts: [[21, 60, 0.012, 0.72, 0.8]], clair: [240, 241, 250], ombre: [160, 168, 210], brume: [206, 208, 228, 0.022], foret: ["#8C96B4", "#566A86"], am: ["#A9B0D6", 0.24], dense: 1, sapin: 1, flocons: 1 },
    soir: { ciel: [[0, 255, 206, 130], [0.1, 255, 168, 104], [0.26, 234, 112, 112], [0.5, 150, 74, 138], [0.8, 78, 50, 128], [1, 46, 34, 98]], nuage: 0.47, soir: 1, monts: [[33, 74, 0.012, 0.3, 0.7], [8, 40, 0.02, 0.12, 0.45]], sol: { x: 575, e: 30, r: 17, c: [255, 226, 150] }, clair: [255, 214, 196], ombre: [122, 92, 168], brume: [246, 160, 124, 0.011], foret: ["#A4587A", "#4A2C62"], am: ["#5A2A66", 0.42], dense: 0.75, sapin: 1, contre: 1 },
    crete: { ciel: [[0, 216, 234, 250], [0.12, 142, 194, 240], [0.5, 42, 112, 208], [1, 12, 52, 146]], nuage: 0.62, monts: [[12, 128, 0.0085, 0.2, 0.8], [71, 58, 0.016, 0.08, 0.7]], sol: { x: 420, e: 150, r: 12, c: [255, 252, 236] }, clair: [255, 255, 255], ombre: [116, 156, 224], brume: [206, 226, 250, 0.006], foret: ["#B9CDE8", "#8FACD6"], am: ["#EAF4FF", 0.04], dense: 0.22, roche: 1, sapin: 1, poudre: 1 },
    stade: { ciel: [[0, 252, 236, 214], [0.2, 206, 220, 240], [0.55, 116, 170, 226], [1, 58, 110, 190]], nuage: 0.5, monts: [[44, 70, 0.012, 0.4, 0.7]], sol: { x: 400, e: 96, r: 13, c: [255, 238, 196] }, clair: [255, 251, 244], ombre: [150, 166, 220], brume: [230, 230, 240, 0.008], foret: ["#6F8FA0", "#2F5C5A"], am: ["#FFE2B4", 0.08], dense: 0.4, sapin: 1, foule: 1 },
    nuit: { ciel: [[0, 66, 60, 146], [0.2, 38, 32, 104], [0.6, 16, 14, 60], [1, 6, 5, 30]], nuage: 0.66, nuit: 1, monts: [[27, 82, 0.012, 0.3, 0.7]], clair: [206, 222, 255], ombre: [58, 66, 146], brume: [34, 30, 92, 0.014], foret: ["#2C2A6E", "#14133F"], am: ["#0C0A3A", 0.5], dense: 0.75, sapin: 1, lampes: 1, foule: 0.4 },
    brume: { ciel: [[0, 224, 229, 236], [0.4, 214, 221, 231], [1, 184, 196, 214]], nuage: 0.95, gris: 1, monts: [], clair: [242, 245, 249], ombre: [186, 196, 214], brume: [222, 227, 235, 0.052], foret: ["#D2D9E2", "#BCC7D4"], am: ["#DDE4EC", 0.3], dense: 0.9, sapin: 1, nappes: 1 },
    glace: { ciel: [[0, 206, 240, 248], [0.2, 128, 206, 232], [0.6, 44, 134, 190], [1, 14, 70, 134]], nuage: 0.58, monts: [[91, 120, 0.013, 0.16, 0.9], [15, 60, 0.024, 0.05, 0.95]], sol: { x: 470, e: 110, r: 11, c: [240, 255, 255] }, clair: [236, 252, 255], ombre: [86, 160, 206], brume: [190, 232, 244, 0.009], foret: ["#A6DCEB", "#5FAECB"], am: ["#BFEFFF", 0.1], dense: 0.5, serac: 1, brille: 1 },
  };
  const hasard = g => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const rgb = (c, a) => "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a === undefined ? 1 : a) + ")";
  const melR = (a, b, u) => [mel(a[0], b[0], u), mel(a[1], b[1], u), mel(a[2], b[2], u)], hexa = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const FONCE = {}, fonce = (h, k) => { const c = h + k; if (FONCE[c]) return FONCE[c]; const q = hexa(h.length === 7 ? h : "#FFFFFF"); return FONCE[c] = rgb(k < 0 ? melR(q, [22, 8, 66], -k) : melR(q, [255, 255, 255], k)); };
  // Un bruit doux, pour les nuages, la roche et le grain de la neige.
  function bruit(g) {
    const h = hasard(g), T = new Float32Array(65536); for (let i = 0; i < 65536; i++) T[i] = h();
    const n = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const i = a & 255, j = (b & 255) << 8, i1 = (a + 1) & 255, j1 = ((b + 1) & 255) << 8; return mel(mel(T[i + j], T[i1 + j], u), mel(T[i + j1], T[i1 + j1], u), v); };
    return (x, y, o) => { let s = 0, k = 0.5, t = 0; for (; o > 0; o--) { s += k * n(x, y); t += k; k *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; } return s / t; };
  }
  const rampe = (L, u) => { let i = 1; while (i < L.length - 1 && u > L[i][0]) i++; const a = L[i - 1], b = L[i], k = borne((u - a[0]) / (b[0] - a[0]), 0, 1); return [mel(a[1], b[1], k), mel(a[2], b[2], k), mel(a[3], b[3], k)]; };
  const lueur = (g, x, y, r, c, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + c + "," + a + ")"); d.addColorStop(0.35, "rgba(" + c + "," + a * 0.35 + ")"); d.addColorStop(1, "rgba(" + c + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };

  /* --- Le lointain : un ciel et ses montagnes, point par point, puis les forêts, une fois par lieu --- */
  const LP = 1080, HP = 240, SP = 70, FONDS = {};   // largeur du panorama, hauteur au-dessus de l'horizon, marge dessous
  function fond(nom) {
    if (FONDS[nom]) return FONDS[nom];
    const L0 = LIEUX[nom], k = 1.15, w = Math.round(LP * k), h = Math.round(HP * k), c = toile(LP * k, (HP + SP) * k), g = c.getContext("2d"), im = g.createImageData(w, h), D = im.data, b = bruit(nom.length * 13 + 5), so = L0.sol;
    const A0 = L0.soir ? [92, 54, 112] : L0.nuit ? [18, 14, 60] : L0.gris ? [150, 154, 186] : [160, 184, 214], Z0 = L0.soir ? [255, 158, 120] : L0.nuit ? [70, 66, 150] : L0.gris ? [226, 228, 240] : [255, 255, 255];
    for (let j = 0; j < h; j++) {
      const E = HP - j / k, base = rampe(L0.ciel, E / HP), pr = 1 + 16 / (E + 13), v = 30 / (E * 0.075 + 1);
      for (let i = 0; i < w; i++) {
        const X = i / k; let [R0, V0, B0] = base;
        if (so) { const dx = X - so.x, de = E - so.e, ds = Math.sqrt(dx * dx + de * de * 1.3), a = Math.exp(-ds / (L0.soir ? 95 : 60)) * (L0.soir ? 0.8 : 0.45), f = Math.exp(-ds / 20); R0 += so.c[0] * (a * 0.45 + f * 0.3); V0 += so.c[1] * (a * 0.42 + f * 0.34); B0 += so.c[2] * (a * 0.24 + f * 0.34); }
        const u = (X - LP / 2) * 0.0115 * pr + 40, n = b(u, v, 4), co = doux((n - L0.nuage) / 0.2);
        if (co > 0.02) { const pres = so ? Math.exp(-Math.abs(X - so.x) / 130) : 0, m = b(u + 0.03, v + (L0.soir ? 0.42 : -0.4), 2), l = borne(0.5 + (n - m) * 4, 0, 1), op = co * (L0.nuit ? 0.5 : 0.92) * borne(E / 14, 0.15, 1), Z = L0.soir ? [255, mel(130, 212, pres), mel(116, 140, pres)] : Z0; R0 = mel(R0, mel(A0[0], Z[0], l), op); V0 = mel(V0, mel(A0[1], Z[1], l), op); B0 = mel(B0, mel(A0[2], Z[2], l), op); }
        const q = (j * w + i) * 4; D[q] = R0; D[q + 1] = V0; D[q + 2] = B0; D[q + 3] = 255;
      }
    }
    // Les sommets : roche et neige, éclairées d'un côté, voilées par la distance ; leur pied se fond dans la brume du lieu.
    const br = L0.brume, cl = L0.clair, om = L0.ombre, ro = L0.soir ? [[74, 40, 96], [176, 92, 110]] : L0.nuit ? [[18, 18, 62], [52, 56, 122]] : nom === "glace" ? [[44, 104, 150], [120, 190, 220]] : [[58, 70, 104], [128, 126, 140]], cote = so && so.x > 540 ? -1 : 1;
    for (const [g0, haut, fr, voile, nei] of L0.monts) for (let i = 0; i < w; i++) {
      const X = i / k, cr = 1 - Math.abs(2 * b(X * fr + g0, g0, 4) - 1), top = (12 + haut * Math.pow(cr, 1.45)) * (L0.contre ? doux((Math.abs(X - so.x) - 6) / 150) * 0.94 + 0.06 : 1);
      for (let e = 0; e < top; e += 1 / k) {
        const j = Math.round((HP - e) * k) - 1; if (j < 0 || j >= h) continue; const p = top - e, r = b(X * 0.055 + p * 0.032 + g0, e * 0.05 + p * 0.02, 4), l = borne(0.5 + (r - b(X * 0.055 + p * 0.032 + g0 + 0.16 * cote, e * 0.05 + p * 0.02 + 0.05, 3)) * 5.4, 0, 1), sn = doux((e / haut + (r - 0.5) * 0.9 - (1 - nei)) / 0.12), q = (j * w + i) * 4, vo = voile + 0.55 * Math.pow(1 - e / top, 1.4) * (1 - voile);
        for (let n = 0; n < 3; n++) D[q + n] = mel(mel(mel(ro[0][n], ro[1][n], l), mel(om[n], cl[n], l), sn), br[n], vo);
      }
    }
    g.putImageData(im, 0, 0); g.scale(k, k); g.fillStyle = rgb(br); g.fillRect(0, HP - 0.5, LP, SP + 1);
    const al = hasard(9);
    if (L0.nuit) {
      for (let i = 0; i < 230; i++) { const y = al() * HP * 0.62, r = 0.3 + al() * 0.8; g.fillStyle = "rgba(255,250,236," + (0.3 + al() * 0.7) + ")"; g.beginPath(); g.arc(al() * LP, y, r, 0, 6.3); g.fill(); }
      // Une aurore, en rideaux verts et mauves.
      g.save(); g.globalCompositeOperation = "lighter"; for (let X = 0; X < LP; X += 2.5) { const y = 92 + 30 * Math.sin(X * 0.011) + 16 * Math.sin(X * 0.027 + 2), f = Math.max(0, b(X * 0.02, 3, 3) - 0.34) * 1.5 * (0.7 + 0.3 * Math.sin(X * 0.5)), l = 60 + 50 * b(X * 0.05, 8, 2), d = g.createLinearGradient(0, y - l, 0, y + 14); d.addColorStop(0, "rgba(130,80,230,0)"); d.addColorStop(0.45, "rgba(110,110,230," + f * 0.3 + ")"); d.addColorStop(0.85, "rgba(80,240,180," + f * 0.62 + ")"); d.addColorStop(1, "rgba(80,240,180,0)"); g.fillStyle = d; g.fillRect(X, y - l, 3, l + 14); } g.restore();
    }
    if (so) { const s = g.createRadialGradient(so.x, HP - so.e, so.r * 0.3, so.x, HP - so.e, so.r * 4.5); s.addColorStop(0, "rgba(255,255,244,1)"); s.addColorStop(0.2, rgb(melR(so.c, [255, 255, 255], 0.5), 1)); s.addColorStop(0.26, rgb(so.c, 0.55)); s.addColorStop(1, rgb(so.c, 0)); g.fillStyle = s; g.fillRect(so.x - so.r * 5, HP - so.e - so.r * 5, so.r * 10, so.r * 10); }
    // Les collines boisées, sur leur propre bande, qui glisse un peu plus vite que les cimes.
    const f = toile(LP * k, 110 * k), q = f.getContext("2d"); q.scale(k, k);
    const crete = (g0, bas, amp, fr, haut, pied, bois) => { const d = q.createLinearGradient(0, 80 - bas - amp, 0, 96); d.addColorStop(0, haut); d.addColorStop(1, pied); q.fillStyle = d; q.beginPath(); q.moveTo(0, 110); let z = 0; for (let X = 0; X <= LP; X += 1.3, z++) { const vl = L0.contre ? 0.3 + 0.7 * doux((Math.abs(X - so.x) - 10) / 130) : 1, y = (bas + amp * b(X * fr + g0, g0, 4)) * vl + (z % 2 ? bois * (0.35 + 0.65 * b(X * 0.6, g0, 1)) : 0); q.lineTo(X, 80 - y); } q.lineTo(LP, 110); q.fill(); };
    crete(9, 8, 34, 0.012, L0.foret[0], rgb(melR(hexa(L0.foret[0]), br, 0.6)), 4); crete(27, 0, 26, 0.017, L0.foret[1], rgb(melR(hexa(L0.foret[1]), br, 0.5)), 8);
    const v = q.createLinearGradient(0, 56, 0, 88); v.addColorStop(0, rgb(br, 0)); v.addColorStop(1, rgb(br, 0.85)); q.fillStyle = v; q.fillRect(0, 56, LP, 54);
    return FONDS[nom] = { c, f, k };
  }

  /* --- La neige : une texture damée pour la piste, une plus large pour les bords, chacune avec sa petite version pour le lointain --- */
  const TEX = {}, PT = 8, LT = 40, PB = 56;   // largeur de la piste texturée, longueur du motif, largeur des bords (m)
  function neiges(nom) {
    if (TEX[nom]) return TEX[nom];
    const L0 = LIEUX[nom], b = bruit(77), cl = L0.clair, om = L0.ombre, glace = nom === "glace", R1 = {};
    // Les ombres d'arbres, couchées en travers de la piste : elles se répètent sans couture sur la longueur du motif.
    const force = L0.gris ? 0.12 : L0.nuit ? 0.2 : 0.62, boucleB = (x, z, o) => { const u = z / LT; return mel(b(x, z, o), b(x, z - LT + 0, o), doux((u - 0.8) / 0.2)); };
    const faire = (l, ppx, ppz, piste) => {
      const w = Math.round(l * ppx), h = Math.round(LT * ppz), c = toile(w, h + 8), g = c.getContext("2d"), im = g.createImageData(w, h), D = im.data, ht = hasard(4), arbres = [];
      for (let i = 0; i < 13; i++) arbres.push([LT * i / 13 + ht() * 2, 0.5 + ht() * 0.9, ht() < 0.5 ? -1 : 1, 3 + ht() * 9]);
      for (let j = 0; j < h; j++) { const z = j / ppz; for (let i = 0; i < w; i++) {
        const x = i / ppx - l / 2; let v = 0.86 + (boucleB(x * 0.5 + 60, z * 0.5, 3) - 0.5) * (piste ? 0.2 : 0.62), t = 0, dur = 0;
        if (piste) { v += 0.05 * Math.sin(x * 62) + (boucleB(x * 9 + 30, z * 1.4, 2) - 0.5) * 0.13; if (glace) { dur = doux((boucleB(x * 0.8 + 90, z * 0.35, 3) - 0.47) / 0.12); v -= dur * 0.24; } }
        else { const m = boucleB(x * 0.9 + 20, z * 0.9, 3) - boucleB(x * 0.9 + 20.35, z * 0.9 + 0.1, 3); v += m * 1.5; }
        // Une ombre d'arbre : un tronc de bandes qui s'affine, en biais.
        for (const [z0, la, co, ec] of arbres) { let dz = z - z0 - (x * co) * 0.35; dz -= Math.round(dz / LT) * LT; const loin = (x * co + 4 + ec) / 16; if (loin > 0 && loin < 1) { const de = (1 - loin) * la * (0.75 + 0.5 * b(loin * 26, z0, 2)); const o = 1 - doux((Math.abs(dz) - de * 0.6) / 0.35); if (o > t) t = o; } }
        v -= t * force; v = borne(v, 0, 1); const q = (j * w + i) * 4; for (let n = 0; n < 3; n++) D[q + n] = mel(mel(om[n] * 0.92, cl[n], v), glace ? [120, 200, 232][n] : cl[n], dur * 0.5); D[q + 3] = 255;
      } }
      g.putImageData(im, 0, 0);
      if (piste) {
        // Les coups de patins en chevron, puis la double trace classique sur le bord droit.
        g.lineCap = "round"; const hs = hasard(8); for (let i = 0; i < 58; i++) { const z = hs() * LT * ppz, s = i % 2 ? 1 : -1, x = w / 2 + s * (0.2 + hs() * 2.2) * ppx, lo = 1.7 * ppz, dx = s * 0.42 * ppx; for (const dy of [0, -h]) for (const [e, c2] of [[2.6, rgb(om, 0.5)], [1.1, rgb(cl, 0.8)]]) { g.strokeStyle = c2; g.lineWidth = e; g.beginPath(); g.moveTo(x + (e > 2 ? 0 : 1.6), z + dy); g.lineTo(x + dx, z + lo + dy); g.stroke(); } }
        for (const X of [2.62, 2.9]) { g.fillStyle = rgb(om, 0.75); g.fillRect(w / 2 + X * ppx, 0, 0.07 * ppx, h); g.fillStyle = rgb(cl, 0.9); g.fillRect(w / 2 + (X + 0.07) * ppx, 0, 0.035 * ppx, h); }
      }
      g.drawImage(c, 0, 0, w, 8, 0, h, w, 8); const p = toile(w / 4, h / 4 + 2), gp = p.getContext("2d"); gp.imageSmoothingQuality = "high"; gp.drawImage(c, 0, 0, w, h, 0, 0, w / 4, h / 4); gp.drawImage(c, 0, 0, w, 8, 0, h / 4, w / 4, 2); const p2 = toile(w / 16, h / 16 + 1), g2 = p2.getContext("2d"); g2.imageSmoothingQuality = "high"; g2.drawImage(p, 0, 0, w / 4, h / 4, 0, 0, w / 16, h / 16 + 1); return { c, p, p2, w, h, ppz };
    };
    R1.piste = faire(PT, 52, 20, 1); R1.bord = faire(PB, 11, 11, 0); return TEX[nom] = R1;
  }

  /* --- Les petites images des bords : sapins chargés de neige, rochers, séracs, meeples, panneaux. Peintes une fois, posées à leur distance --- */
  const SPR = {}, SLOGANS = ["BIEN DOSÉ", "LOT LIBÉRÉ", "SANS BULLE", "2 °C À 8 °C", "DOUBLE CONTRÔLE", "SCELLÉ, C'EST PESÉ", "ALLEZ PHARMA"];
  function sprite(quoi, v, nom) {
    const cle = quoi + v + nom; if (SPR[cle]) return SPR[cle]; const L0 = LIEUX[nom] || LIEUX.matin, h = hasard(v * 31 + quoi.length * 7), droite = L0.sol && L0.sol.x > 540 ? 1 : -1; let c, g, lm, hm;
    const ouvre = (l, H1, k) => { lm = l; hm = H1; c = toile(l * k, H1 * k); g = c.getContext("2d"); g.scale(k, k); g.lineJoin = "round"; g.lineCap = "round"; };
    if (quoi === "sapin") {
      ouvre(4, 7.4, 34); const X = 2, nu = L0.nuit, vF = nu ? "#0D2B36" : "#143F3A", vC = nu ? "#1D4A55" : "#2F7560", haut = 6.6 + h() * 0.6, large = 1.35 + h() * 0.5; g.fillStyle = "#3A2417"; g.fillRect(X - 0.14, hm - 0.9, 0.28, 0.9);
      const N0 = 9; for (let i = 0; i < N0; i++) {
        const u = i / N0, y = hm - 0.5 - u * (haut - 1), l = large * Math.pow(1 - u, 0.85) + 0.1, ht = (haut / N0) * 1.75, B1 = 9, P1 = []; for (let j = 0; j <= B1; j++) { const w = j / B1 * 2 - 1; P1.push([X + w * l * (0.92 + h() * 0.16), y + (j % 2 ? -0.16 : 0.1 + h() * 0.13) - Math.abs(w) * -0.08]); }
        const d = g.createLinearGradient(X - l, 0, X + l, 0); d.addColorStop(droite > 0 ? 1 : 0, vC); d.addColorStop(droite > 0 ? 0.3 : 0.7, vF); g.fillStyle = d; g.beginPath(); g.moveTo(X, y - ht); for (const p of P1) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
        // La neige, en coussins sur chaque branche, bleutée en dessous.
        for (let j = 0; j < B1; j++) { const w = (j + 0.5) / B1 * 2 - 1, r = (0.15 + 0.13 * h()) * (1 - u * 0.45), px = X + w * l * 0.84, py = y - 0.12 - (1 - Math.abs(w)) * ht * 0.34 * h(); g.fillStyle = rgb(L0.ombre); g.beginPath(); g.ellipse(px, py + 0.05, r * 1.25, r * 0.62, w * 0.5, 0, 6.3); g.fill(); g.fillStyle = rgb(melR(L0.ombre, L0.clair, w * droite > -0.25 ? 0.95 : 0.5)); g.beginPath(); g.ellipse(px, py, r * 1.15, r * 0.5, w * 0.5, 0, 6.3); g.fill(); }
      }
      g.fillStyle = rgb(L0.clair); g.beginPath(); g.ellipse(X, hm - haut - 0.05, 0.1, 0.24, 0, 0, 6.3); g.fill();
      if (v % 3 === 0 && !L0.gris) for (let i = 0; i < 12; i++) { const u = i / 12, y = hm - 0.7 - u * (haut - 1.6), px = X + Math.sin(i * 2.2) * large * 0.75 * (1 - u); g.save(); g.translate(px, y); g.rotate(i); g.fillStyle = [Y, O, P, B][i % 4]; g.beginPath(); g.roundRect(-0.13, -0.055, 0.26, 0.11, 0.055); g.fill(); g.fillStyle = C; g.beginPath(); g.roundRect(0, -0.055, 0.13, 0.11, 0.05); g.fill(); g.restore(); if (nu) lueur(g, px, y, 0.4, "255,220,120", 0.5); }
    } else if (quoi === "roche") {
      ouvre(5, 3.2, 34); const f = L0.soir ? ["#8A4F74", "#4A2C62"] : ["#8E93AE", "#4B5078"]; for (const [x, y, l, H1] of [[1.6, 3.2, 1.5, 2.2 + h() * 0.8], [3.3, 3.2, 1.3, 1.4 + h() * 0.8]]) { const d = g.createLinearGradient(x - l, 0, x + l, 0); d.addColorStop(0, f[droite > 0 ? 1 : 0]); d.addColorStop(1, f[droite > 0 ? 0 : 1]); g.fillStyle = d; g.beginPath(); g.moveTo(x - l, y); g.lineTo(x - l * 0.8, y - H1 * 0.5); g.lineTo(x - l * 0.25, y - H1); g.lineTo(x + l * 0.35, y - H1 * 0.86); g.lineTo(x + l * 0.85, y - H1 * 0.4); g.lineTo(x + l, y); g.fill(); g.strokeStyle = "rgba(20,16,60,.35)"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x - l * 0.25, y - H1); g.lineTo(x - l * 0.05, y - H1 * 0.45); g.lineTo(x - l * 0.3, y); g.moveTo(x - l * 0.05, y - H1 * 0.45); g.lineTo(x + l * 0.5, y - H1 * 0.2); g.stroke(); g.fillStyle = rgb(L0.clair); g.beginPath(); g.moveTo(x - l * 0.62, y - H1 * 0.7); g.quadraticCurveTo(x - l * 0.2, y - H1 * 1.12, x + l * 0.42, y - H1 * 0.86); g.quadraticCurveTo(x + l * 0.1, y - H1 * 0.74, x - l * 0.12, y - H1 * 0.8); g.quadraticCurveTo(x - l * 0.3, y - H1 * 0.6, x - l * 0.62, y - H1 * 0.7); g.fill(); } g.fillStyle = rgb(L0.clair); g.beginPath(); g.ellipse(2.5, 3.2, 2.5, 0.35, 0, 0, 6.3); g.fill();
    } else if (quoi === "serac") {
      ouvre(4.4, 6, 34); for (let i = 0; i < 4; i++) { const x = 0.8 + i * 0.95 + h() * 0.3, l = 0.7 + h() * 0.35, H1 = 2.4 + h() * 3.2, y = 6, d = g.createLinearGradient(x - l, y - H1, x + l, y); d.addColorStop(0, "#F2FEFF"); d.addColorStop(0.35, "#9ADCF0"); d.addColorStop(1, "#2F86B8"); g.fillStyle = d; g.beginPath(); g.moveTo(x - l, y); g.lineTo(x - l * 0.7, y - H1 * 0.75); g.lineTo(x - l * 0.05, y - H1); g.lineTo(x + l * 0.6, y - H1 * 0.7); g.lineTo(x + l, y); g.fill(); g.fillStyle = "rgba(12,80,130,.34)"; g.beginPath(); g.moveTo(x - l * 0.05, y - H1); g.lineTo(x + l * 0.6, y - H1 * 0.7); g.lineTo(x + l, y); g.lineTo(x + l * 0.12, y); g.fill(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 0.06; g.beginPath(); g.moveTo(x - l * 0.7, y - H1 * 0.75); g.lineTo(x - l * 0.05, y - H1); g.lineTo(x + l * 0.1, y - H1 * 0.2); g.stroke(); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.moveTo(x - l * 0.6, y - H1 * 0.7); g.lineTo(x - l * 0.38, y - H1 * 0.8); g.lineTo(x - l * 0.55, y - 0.2); g.lineTo(x - l * 0.72, y - 0.2); g.fill(); } g.fillStyle = "#F4FDFF"; g.beginPath(); g.ellipse(2.2, 6, 2.2, 0.3, 0, 0, 6.3); g.fill();
    } else if (quoi === "meeple") {
      // Les supporters du bord de piste, emmitouflés : bonnet, écharpe, cloche ou drapeau. Le dernier (8) est l'arbitre de l'anneau, en chasuble orange.
      ouvre(1.3, 2.1, 64); const arb = v === 8, T = arb ? "#3C3A48" : [B, "#7A2E5E", V, "#2E8FA8", G, R, "#5B43B8", "#C9772E"][v % 8], T2 = [Y, C, O, R, P, Y, C, G][v % 8], pose = arb ? 1 : v % 3, bord = (c, l) => { g.strokeStyle = N; g.lineWidth = l || 0.04; if (c) { g.fillStyle = c; g.fill(); } g.stroke(); }, bras = (a, b2, x, y) => { for (const [w, c2] of [[0.24, N], [0.17, fonce(T, a[0] * droite > 0.65 * droite ? 0.08 : -0.14)]]) { g.strokeStyle = c2; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(b2[0], b2[1], x, y); g.stroke(); } g.beginPath(); g.arc(x, y, 0.085, 0, 6.3); bord(T2, 0.035); };
      for (const x of [0.54, 0.76]) { g.strokeStyle = N; g.lineWidth = 0.24; g.beginPath(); g.moveTo(x, 1.4); g.lineTo(x, 1.86); g.stroke(); g.strokeStyle = "#3B3560"; g.lineWidth = 0.17; g.stroke(); g.beginPath(); g.roundRect(x - 0.13, 1.84, 0.27, 0.17, [0.06, 0.08, 0.03, 0.03]); bord("#5A3824"); }
      if (pose !== 0) bras([0.44, 0.92], [0.2, 0.86], 0.16, 0.5); const d = g.createLinearGradient(0.33, 0, 0.97, 0); d.addColorStop(droite > 0 ? 1 : 0, fonce(T, 0.24)); d.addColorStop(0.5, T); d.addColorStop(droite > 0 ? 0 : 1, fonce(T, -0.34)); g.beginPath(); g.moveTo(0.42, 0.82); g.quadraticCurveTo(0.65, 0.7, 0.88, 0.82); g.lineTo(0.97, 1.46); g.quadraticCurveTo(0.65, 1.56, 0.33, 1.46); g.closePath(); g.fillStyle = d; g.fill(); bord(); g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 0.025; for (const y of [1.02, 1.2, 1.36]) { g.beginPath(); g.moveTo(0.41, y); g.quadraticCurveTo(0.65, y + 0.06, 0.9, y); g.stroke(); } g.strokeStyle = N; g.lineWidth = 0.022; g.beginPath(); g.moveTo(0.65, 0.84); g.lineTo(0.65, 1.5); g.stroke();
      if (arb) { g.fillStyle = "#FF7A1E"; g.beginPath(); g.moveTo(0.44, 0.82); g.lineTo(0.86, 0.82); g.lineTo(0.9, 1.26); g.lineTo(0.4, 1.26); g.fill(); bord(); g.fillStyle = "#F4F4D8"; g.fillRect(0.42, 1.06, 0.47, 0.07); }
      if (pose === 0) { bras([0.42, 0.94], [0.26, 1.24], 0.56, 1.12); bras([0.88, 0.94], [1.04, 1.24], 0.74, 1.1); } else bras([0.88, 0.94], pose === 2 ? [1.1, 1.2] : [1.12, 0.9], pose === 2 ? 0.98 : 1.13, pose === 2 ? 1.28 : 0.56);
      g.beginPath(); g.arc(0.65, 0.52, 0.2, 0, 6.3); bord(PEAU); for (const x of [0.58, 0.72]) { g.fillStyle = N; g.beginPath(); g.arc(x, 0.53, 0.023, 0, 6.3); g.fill(); g.fillStyle = "rgba(230,90,80,.4)"; g.beginPath(); g.arc(x + (x < 0.65 ? -0.045 : 0.045), 0.59, 0.034, 0, 6.3); g.fill(); } g.strokeStyle = N; g.lineWidth = 0.022; g.beginPath(); g.arc(0.65, 0.57, 0.065, 0.3, 2.84); g.stroke();
      g.beginPath(); g.roundRect(0.45, 0.69, 0.4, 0.13, 0.06); bord(T2); g.beginPath(); g.roundRect(0.72, 0.76, 0.1, 0.3, 0.03); bord(T2); g.beginPath(); g.arc(0.65, 0.47, 0.215, 3.24, 6.18); g.closePath(); bord(arb ? "#FF7A1E" : T2); g.beginPath(); g.roundRect(0.42, 0.39, 0.46, 0.09, 0.045); bord(C); g.beginPath(); g.arc(0.65, 0.23, 0.075, 0, 6.3); bord(C);
      if (pose === 1 && !arb) { g.beginPath(); g.moveTo(1.06, 0.46); g.lineTo(1.2, 0.46); g.lineTo(1.25, 0.28); g.lineTo(1.01, 0.28); g.closePath(); bord("#E2B04A", 0.03); } if (pose === 2) { g.strokeStyle = "#C9A66A"; g.lineWidth = 0.04; g.beginPath(); g.moveTo(0.16, 0.62); g.lineTo(0.16, 0.02); g.stroke(); g.fillStyle = C; g.beginPath(); g.moveTo(0.17, 0.04); g.quadraticCurveTo(0.32, 0, 0.44, 0.07); g.lineTo(0.44, 0.31); g.quadraticCurveTo(0.32, 0.25, 0.17, 0.3); g.closePath(); bord(C, 0.025); g.fillStyle = G; g.fillRect(0.28, 0.09, 0.055, 0.16); g.fillRect(0.23, 0.145, 0.155, 0.055); }
    } else if (quoi === "banderole") {
      ouvre(5, 1.3, 60); const T = v === 7 ? R : [N, R, G, O, "#2E8FA8", "#7A63C9", N][v % 7]; g.fillStyle = "#4A3A2A"; for (const x of [0.1, 2.45, 4.8]) g.fillRect(x, 0.1, 0.1, 1.2); const d = g.createLinearGradient(0, 0, 0, 1); d.addColorStop(0, fonce(T, 0.16)); d.addColorStop(1, fonce(T, -0.25)); g.fillStyle = d; g.beginPath(); g.roundRect(0.04, 0.05, 4.92, 0.9, 0.06); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 0.04; g.stroke(); g.save(); g.scale(0.01, 0.01); let px = 52; g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const t = v === 7 ? "TOUR DE PÉNALITÉ" : SLOGANS[v % 7]; while (g.measureText(t).width > 460 && px > 20) { px -= 2; g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; } g.fillStyle = v % 7 === 3 ? N : C; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 250, 52); g.restore(); g.fillStyle = rgb(L0.clair); g.beginPath(); g.roundRect(0.04, -0.03, 4.92, 0.14, 0.07); g.fill();
    } else if (quoi === "chalet") {
      ouvre(7, 5.4, 34); g.fillStyle = "#5A3824"; g.fillRect(1, 2.6, 5, 2.8); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#7A4E30" : "#6A4229"; g.fillRect(1, 2.6 + i * 0.35, 5, 0.3); } g.fillStyle = L0.nuit || L0.soir || L0.gris ? "#FFD777" : "#C9E6F4"; for (const x of [1.6, 4.5]) { g.fillRect(x, 3.3, 0.95, 0.9); } g.fillStyle = "#3A2417"; g.fillRect(3.1, 3.4, 0.85, 2); for (const x of [2.05, 4.95]) g.fillRect(x, 3.3, 0.06, 0.9); g.fillStyle = "#4A2E1C"; g.beginPath(); g.moveTo(0.2, 2.8); g.lineTo(3.5, 0.6); g.lineTo(6.8, 2.8); g.lineTo(6.4, 2.95); g.lineTo(3.5, 1.05); g.lineTo(0.6, 2.95); g.fill(); g.fillStyle = "#6A4229"; g.beginPath(); g.moveTo(0.9, 2.7); g.lineTo(3.5, 1.05); g.lineTo(6.1, 2.7); g.fill(); g.fillStyle = "#6E6A80"; g.fillRect(4.9, 0.5, 0.6, 1.3); g.fillStyle = rgb(L0.clair); g.beginPath(); g.moveTo(0, 2.75); g.quadraticCurveTo(1.6, 1.4, 3.5, 0.25); g.quadraticCurveTo(5.4, 1.4, 7, 2.75); g.quadraticCurveTo(6.7, 2.9, 6.5, 2.75); g.lineTo(3.5, 0.78); g.lineTo(0.5, 2.75); g.quadraticCurveTo(0.2, 2.9, 0, 2.75); g.fill(); g.beginPath(); g.roundRect(4.8, 0.36, 0.8, 0.22, 0.1); g.fill(); g.fillStyle = G; g.fillRect(3.38, 1.6, 0.24, 0.8); g.fillRect(3.1, 1.88, 0.8, 0.24); if (L0.nuit || L0.soir || L0.gris) { lueur(g, 2.07, 3.75, 1.2, "255,214,110", 0.6); lueur(g, 4.97, 3.75, 1.2, "255,214,110", 0.6); }
    } else if (quoi === "tribune") {
      ouvre(12, 5.2, 34); g.fillStyle = "#3A2F86"; g.beginPath(); g.moveTo(0, 5.2); g.lineTo(0, 1.2); g.lineTo(12, 1.2); g.lineTo(12, 5.2); g.fill(); for (let r = 0; r < 6; r++) { g.fillStyle = r % 2 ? "#4A3EA0" : "#2C2270"; g.fillRect(0, 1.5 + r * 0.6, 12, 0.6); for (let i = 0; i < 20; i++) { const x = 0.3 + i * 0.6 + (r % 2) * 0.3 + h() * 0.1, y = 1.72 + r * 0.6 + h() * 0.08; g.fillStyle = [O, P, V, Y, G, B, R, C][Math.floor(h() * 8)]; g.beginPath(); g.arc(x, y, 0.15, 0, 6.3); g.fill(); g.beginPath(); g.roundRect(x - 0.2, y + 0.12, 0.4, 0.36, 0.1); g.fill(); if (h() < 0.2) { g.fillStyle = C; g.beginPath(); g.moveTo(x + 0.2, y + 0.1); g.lineTo(x + 0.2, y - 0.5); g.lineTo(x + 0.6, y - 0.36); g.lineTo(x + 0.2, y - 0.2); g.fill(); } } } g.fillStyle = "#1D1457"; g.fillRect(0, 0.55, 12, 0.35); for (const x of [0.2, 5.9, 11.6]) g.fillRect(x, 0.6, 0.2, 4.6); g.fillStyle = rgb(L0.clair); g.beginPath(); g.roundRect(-0.2, 0.3, 12.4, 0.36, 0.18); g.fill(); for (let i = 0; i < 24; i++) { g.fillStyle = [Y, O, P, B][i % 4]; g.beginPath(); g.moveTo(i * 0.5, 0.9); g.lineTo(i * 0.5 + 0.42, 0.9); g.lineTo(i * 0.5 + 0.21, 1.3); g.fill(); }
    } else if (quoi === "lampe") {
      ouvre(2.4, 7, 30); g.fillStyle = "#2A2460"; g.fillRect(1.12, 0.6, 0.16, 6.4); g.fillStyle = "#151040"; g.beginPath(); g.roundRect(0.35, 0.2, 1.7, 0.62, 0.1); g.fill(); for (let i = 0; i < 4; i++) { lueur(g, 0.6 + i * 0.4, 0.5, 0.6, "255,246,214", 0.9); g.fillStyle = "#FFFDF0"; g.beginPath(); g.arc(0.6 + i * 0.4, 0.5, 0.15, 0, 6.3); g.fill(); }
    }
    // La lumière du lieu, posée sur l'image.
    if (quoi !== "lampe" && L0.am) { g.globalCompositeOperation = "source-atop"; g.globalAlpha = quoi === "sapin" || quoi === "roche" || quoi === "serac" ? L0.am[1] : L0.am[1] * 0.6; g.fillStyle = L0.am[0]; g.fillRect(0, 0, lm, hm); g.globalAlpha = 1; if (L0.contre) { const d = g.createLinearGradient(0, 0, lm, 0); d.addColorStop(0.5, "rgba(255,170,90,0)"); d.addColorStop(1, "rgba(255,190,110,.75)"); g.fillStyle = d; g.fillRect(0, 0, lm, hm * 0.8); } }
    return SPR[cle] = { c, l: lm, h: hm };
  }
  // Ce qui borde une boucle, dans l'ordre de la piste : [mètre, côté, image, variante, taille].
  function garnir(T, nom, fin) {
    const L0 = LIEUX[nom], h = hasard(T.nom.length * 101 + nom.length * 17), Q = [], net = (z, x) => !(fin && z > T.L - 6 && z < T.L + 34 && Math.abs(x) < 16);
    for (let z = -4; z < T.L + 120; z += 2) for (const c of [-1, 1]) {
      const x = c * (5.4 + Math.pow(h(), 1.6) * 17), v = Math.floor(h() * 6), e = 0.62 + h() * 0.6;
      if (h() < L0.dense) { const q = L0.serac && h() < 0.75 ? "serac" : L0.roche && h() < 0.7 ? "roche" : "sapin"; if (net(z, x)) Q.push([z + h(), x + c * (q === "roche" ? 1.5 : 0.4), q, v, q === "serac" ? e * 0.9 : e]); }
      if (L0.foule && h() < 0.5 * L0.foule + (z > T.L - 30 ? 0.25 : 0)) Q.push([z + h(), c * (4.5 + h() * 0.7), "meeple", Math.floor(h() * 8), 0.85 + h() * 0.15]);
    }
    for (let z = 16; z < T.L - 12; z += 13) { const k = lire(T, T.k, z); if (Math.abs(k) > 0.011) Q.push([z, -Math.sign(k) * 4.7, "banderole", Math.floor(h() * 7), 0.8]); }
    if (L0.foule === 1) for (const z of [8, 34, T.L - 30]) for (const c of [-1, 1]) Q.push([z, c * 13, "tribune", c + 2, 1]);
    if (L0.lampes) for (let z = 4; z < T.L + 60; z += 18) Q.push([z, (z / 18 | 0) % 2 ? 4.7 : -4.7, "lampe", 0, 1]);
    if (!L0.foule) for (let z = 22; z < T.L; z += 31) for (let i = 0; i < 3; i++) Q.push([z + i * 0.6, (z % 2 ? 1 : -1) * (4.7 + i * 0.35), "meeple", Math.floor(h() * 8), 0.9]);
    if (!L0.serac && !L0.roche) Q.push([48, 11, "chalet", 0, 1]);
    return Q.sort((a, b) => a[0] - b[0]);
  }

  /* --- Les skieurs, vus de dos : un squelette en mètres (x à droite, y en haut, z devant), projeté puis habillé --- */
  const PEAU = "#F0C8A4", logo = typeof Image !== "undefined" ? new Image() : {}; if (typeof document !== "undefined") logo.src = ICI + "../../img/menu-pharmacogames.webp";
  const JETONS = {}, disqueLogo = (g, x, y, rx, ry, bord) => {   // peint une fois par bord, puis posé comme une image
    const plein = logo.complete && logo.naturalWidth, cle = bord + (plein ? 1 : 0); let c = JETONS[cle]; if (!c) { c = JETONS[cle] = toile(96, 96); const q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.translate(48, 48); q.fillStyle = C; q.beginPath(); q.arc(0, 0, 41, 0, 6.3); q.fill(); if (plein) { q.save(); q.beginPath(); q.arc(0, 0, 40, 0, 6.3); q.clip(); q.drawImage(logo, -41, -41, 82, 82); q.restore(); } else { q.fillStyle = G; q.fillRect(-6, -22, 12, 44); q.fillRect(-22, -6, 44, 12); } if (bord) { q.strokeStyle = bord; q.lineWidth = 6; q.beginPath(); q.arc(0, 0, 41, 0, 6.3); q.stroke(); } }
    const e = 48 / 41; g.drawImage(c, x - rx * e, y - ry * e, rx * 2 * e, ry * 2 * e);
  };
  function membre(g, Q, l, c, lum) {
    g.lineCap = "round"; g.lineJoin = "round"; const tr = (w, s, dx, dy) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(Q[0][0] + dx, Q[0][1] + dy); for (let i = 1; i < Q.length; i++) g.lineTo(Q[i][0] + dx, Q[i][1] + dy); g.stroke(); };
    if (l > 2.4) tr(l + Math.min(2.6, l * 0.3), N, 0, 0); tr(l, fonce(c, -0.3), 0, 0); if (l > 2.4) { tr(l * 0.62, c, lum * l * 0.15, -l * 0.05); tr(l * 0.2, fonce(c, 0.45), lum * l * 0.27, -l * 0.08); }
  }
  function coiffe(g, x, y, r, q, L0) {
    const d = (a) => { const e = g.createLinearGradient(x - r * L0, 0, x + r * L0, 0); e.addColorStop(0, fonce(a, -0.35)); e.addColorStop(0.6, a); e.addColorStop(1, fonce(a, 0.35)); return e; }, f = q.coiffe; g.lineWidth = Math.max(1, r * 0.2); g.strokeStyle = N;
    if (f === "gelule") { g.fillStyle = d(q.a); g.beginPath(); g.roundRect(x - r * 1.05, y - r * 2.3, r * 2.1, r * 2.6, r * 1.05); g.fill(); g.stroke(); g.fillStyle = d(q.b); g.beginPath(); g.moveTo(x - r * 1.05, y - r * 0.9); g.lineTo(x + r * 1.05, y - r * 0.9); g.lineTo(x + r * 1.05, y + r * 0.2); g.lineTo(x - r * 1.05, y + r * 0.2); g.closePath(); g.fill(); g.stroke(); }
    else if (f === "ampoule") { g.fillStyle = d(q.a); g.beginPath(); g.arc(x, y - r * 0.1, r * 1.1, Math.PI * 0.98, Math.PI * 2.02); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "rgba(236,250,255,.95)"; g.beginPath(); g.moveTo(x - r * 0.42, y - r * 0.95); g.quadraticCurveTo(x - r * 0.2, y - r * 1.5, x - r * 0.4, y - r * 2); g.quadraticCurveTo(x, y - r * 3, x + r * 0.4, y - r * 2); g.quadraticCurveTo(x + r * 0.2, y - r * 1.5, x + r * 0.42, y - r * 0.95); g.fill(); g.stroke(); }
    else if (f === "tube") { g.fillStyle = d(q.a); g.beginPath(); g.moveTo(x - r * 1.1, y); g.lineTo(x - r * 0.5, y - r * 2.1); g.lineTo(x + r * 0.5, y - r * 2.1); g.lineTo(x + r * 1.1, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = d(q.b); g.fillRect(x - r * 0.42, y - r * 2.6, r * 0.84, r * 0.6); g.strokeRect(x - r * 0.42, y - r * 2.6, r * 0.84, r * 0.6); g.fillStyle = q.b; g.fillRect(x - r * 0.95, y - r * 0.45, r * 1.9, r * 0.35); }
    else if (f === "goutte") { g.fillStyle = d(q.a); g.beginPath(); g.moveTo(x - r * 1.1, y - r * 0.05); g.quadraticCurveTo(x - r * 1.1, y - r * 1.2, x, y - r * 2.5); g.quadraticCurveTo(x + r * 1.1, y - r * 1.2, x + r * 1.1, y - r * 0.05); g.closePath(); g.fill(); g.stroke(); g.fillStyle = q.b; g.beginPath(); g.roundRect(x - r * 1.12, y - r * 0.4, r * 2.24, r * 0.5, r * 0.2); g.fill(); g.stroke(); }
    else if (f === "cachet") { g.fillStyle = d(q.a); g.beginPath(); g.ellipse(x, y - r * 0.75, r * 1.5, r * 0.72, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = d(q.b); g.beginPath(); g.roundRect(x - r * 1.05, y - r * 0.6, r * 2.1, r * 0.6, r * 0.2); g.fill(); g.stroke(); g.strokeStyle = fonce(q.a, -0.4); g.beginPath(); g.moveTo(x - r * 0.9, y - r * 1.05); g.lineTo(x + r * 0.9, y - r * 1.05); g.stroke(); }
    else if (f === "lievre") { g.fillStyle = d(q.a); for (const c of [-1, 1]) { g.beginPath(); g.ellipse(x + c * r * 0.5, y - r * 1.9, r * 0.32, r * 1.1, c * 0.2, 0, 6.3); g.fill(); g.stroke(); } g.beginPath(); g.arc(x, y - r * 0.1, r * 1.12, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill(); g.stroke(); }
    else { const c = q.moi ? Y : q.a; g.fillStyle = d(c); g.beginPath(); g.arc(x, y - r * 0.1, r * 1.12, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill(); g.stroke(); g.fillStyle = q.moi ? O : q.b; g.beginPath(); g.roundRect(x - r * 1.15, y - r * 0.42, r * 2.3, r * 0.55, r * 0.2); g.fill(); g.stroke(); g.fillStyle = C; g.beginPath(); g.arc(x, y - r * 1.4, r * 0.48, 0, 6.3); g.fill(); g.stroke(); }
  }
  // q : phi (pas du patineur), sch (en boule, 0 à 1), pen (inclinaison), a, b (couleurs), coiffe, lum (côté de la lumière), moi, joie, fant.
  function skieur(g, px, py, k, q) {
    const s = q.sch || 0, L0 = q.lum || 1, u2 = ((q.phi || 0) / Math.PI % 2 + 2) % 2, fin = k > 26; g.save(); g.translate(px, py); if (q.pen) g.rotate(q.pen); if (q.alpha !== undefined) g.globalAlpha = q.alpha;
    const pt = (x, y, z) => [x * k, -y * k - z * k * 0.3];
    const jambe = c => { const u = c > 0 ? u2 : (u2 + 1) % 2; return { c, out: (u < 1 ? doux((u - 0.35) / 0.65) : 1 - doux((u - 1) / 0.7)) * (1 - s) * (q.force === undefined ? 1 : q.force), lev: u > 1 ? 0.17 * Math.sin(Math.PI * (u - 1)) * (1 - s) * (q.force === undefined ? 1 : q.force) : 0, app: u < 1 }; };
    const Jd = jambe(1), Jg = jambe(-1), hx = 0.13 * Math.cos((u2 - 0.5) * Math.PI) * (1 - s) * (q.force === undefined ? 1 : q.force), hy = mel(0.88 - 0.07 * Math.max(Jd.out, Jg.out), 0.56, s), HH = [hx, hy, mel(0, -0.16, s)], S = [hx * 0.55, mel(1.34, 0.86, s), mel(0.24, 0.42, s)], T = [hx * 0.4, S[1] + mel(0.25, 0.13, s), S[2] + mel(0.1, 0.2, s)];
    // Au sol : l'ombre, puis les skis.
    if (!q.fant) { g.fillStyle = "rgba(30,24,90,.26)"; g.beginPath(); g.ellipse(-L0 * 0.2 * k, -0.02 * k, 0.62 * k, 0.13 * k, 0, 0, 6.3); g.fill(); }
    const pied = J => [J.c * (0.13 + 0.46 * J.out) + hx * 0.3, 0.05 + J.lev, -0.3 * J.out], ski = J => { const p = pied(J), an = J.c * (0.07 + 0.32 * J.out) * (1 - s * 0.9), l = 0.82, a = pt(p[0] - Math.sin(an) * l * 0.8, p[1] - 0.03, p[2] - Math.cos(an) * l * 0.8), b = pt(p[0] + Math.sin(an) * l * 1.2, p[1] - 0.03 + 0.02, p[2] + Math.cos(an) * l * 1.2); g.lineCap = "round"; for (const [w, c] of [[0.1 * k + 2, N], [0.1 * k, q.moi ? O : fonce(q.b, -0.1)], [0.035 * k, "rgba(255,255,255,.65)"]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + Math.sin(an) * 0.05 * k, b[1] - 0.09 * k); g.stroke(); } };
    const membreBas = J => { const p = pied(J), h = [HH[0] + J.c * 0.09, HH[1], HH[2]], plie = 0.12 + 0.12 * (1 - J.out) + 0.2 * s, m = [(h[0] + p[0]) / 2 + J.c * (0.03 + 0.14 * s), (h[1] + p[1]) / 2 + 0.05, (h[2] + p[2]) / 2 + plie]; membre(g, [pt(...h), pt(...m), pt(p[0], p[1] + 0.12, p[2])], 0.155 * k, J.c === L0 ? fonce(q.a, 0.08) : q.a, L0); if (fin) { const b = pt(...m), e = pt(p[0], p[1] + 0.12, p[2]); g.strokeStyle = q.b; g.lineWidth = 0.035 * k; g.beginPath(); g.moveTo(b[0] + J.c * 0.05 * k, b[1]); g.lineTo(e[0] + J.c * 0.045 * k, e[1]); g.stroke(); } const f = pt(p[0], p[1] + 0.04, p[2]); g.fillStyle = N; g.beginPath(); g.roundRect(f[0] - 0.085 * k, f[1] - 0.13 * k, 0.17 * k, 0.2 * k, 0.06 * k); g.fill(); g.fillStyle = q.b; g.fillRect(f[0] - 0.05 * k, f[1] - 0.08 * k, 0.1 * k, 0.035 * k); };
    const v = u2 % 1, pu = doux(v < 0.55 ? v / 0.55 : 1 - (v - 0.55) / 0.45) * (q.force === undefined ? 1 : 0.35 + 0.65 * q.force);
    const bras = c => {
      const e = [S[0] + c * 0.2, S[1] - 0.03, S[2]], m = q.joie ? [c * 0.5, 1.98 + 0.05 * Math.sin((q.phi || 0) * 2 + c), 0.2] : [mel(mel(c * 0.3, c * 0.4, pu), c * 0.15, s), mel(mel(1.32, 0.8, pu), 0.84, s), mel(mel(0.5, -0.18, pu), 0.72, s)], co = [(e[0] + m[0]) / 2 + c * mel(0.13, 0.17, s), (e[1] + m[1]) / 2 - mel(0.08, 0.05, s), (e[2] + m[2]) / 2 - 0.06], b = q.joie ? [c * 0.75, 2.5, 0.1] : [mel(c * 0.56, c * 0.3, s), mel(0.02, 0.7, s), mel(m[2] - 0.62, -0.95, s)];
      const M = pt(...m), Bt = pt(...b); g.lineCap = "round"; if (!q.sansBaton) for (const [w, cc] of [[0.045 * k + 1.4, N], [0.045 * k, "#DADDEB"]]) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); g.moveTo(M[0], M[1]); g.lineTo(Bt[0], Bt[1]); g.stroke(); } if (fin) { g.strokeStyle = N; g.lineWidth = 1.4; g.beginPath(); g.ellipse(mel(Bt[0], M[0], 0.06), mel(Bt[1], M[1], 0.06), 0.055 * k, 0.025 * k, 0, 0, 6.3); g.stroke(); }
      membre(g, [pt(...e), pt(...co), M], 0.115 * k, c === L0 ? fonce(q.a, 0.1) : q.a, L0); g.fillStyle = N; g.beginPath(); g.arc(M[0], M[1], 0.082 * k, 0, 6.3); g.fill(); g.fillStyle = q.b; g.beginPath(); g.arc(M[0], M[1], 0.055 * k, 0, 6.3); g.fill();
    };
    ski(Jd); ski(Jg); if (s > 0.5) { bras(1); bras(-1); } membreBas(Jd.out > Jg.out ? Jd : Jg); membreBas(Jd.out > Jg.out ? Jg : Jd); if (s <= 0.5) { bras(1); bras(-1); }
    // Le buste, sa ceinture, puis la carabine en bandoulière et le logo de la maison.
    const h = pt(...HH), e = pt(...S), lh = 0.17 * k, le = 0.245 * k, d = g.createLinearGradient(h[0] - le * L0, 0, h[0] + le * L0, 0); d.addColorStop(0, fonce(q.a, -0.42)); d.addColorStop(0.55, q.a); d.addColorStop(0.9, fonce(q.a, 0.3)); g.fillStyle = d; g.strokeStyle = N; g.lineWidth = Math.max(1, 0.03 * k); g.lineJoin = "round"; g.beginPath(); g.moveTo(h[0] - lh, h[1] + 0.06 * k); g.quadraticCurveTo(h[0], h[1] + 0.15 * k, h[0] + lh, h[1] + 0.06 * k); g.quadraticCurveTo(h[0] + lh * 0.85, mel(h[1], e[1], 0.45), e[0] + le, e[1] + 0.05 * k); g.quadraticCurveTo(e[0] + le * 0.8, e[1] - 0.1 * k, e[0], e[1] - 0.12 * k); g.quadraticCurveTo(e[0] - le * 0.8, e[1] - 0.1 * k, e[0] - le, e[1] + 0.05 * k); g.quadraticCurveTo(h[0] - lh * 0.85, mel(h[1], e[1], 0.45), h[0] - lh, h[1] + 0.06 * k); g.closePath(); g.fill(); g.stroke();
    if (fin) { g.fillStyle = q.b; g.beginPath(); g.moveTo(e[0] - le * 0.97, e[1] + 0.06 * k); g.lineTo(e[0] - le * 0.5, e[1] - 0.05 * k); g.lineTo(h[0] - lh * 0.55, h[1] + 0.08 * k); g.lineTo(h[0] - lh, h[1] + 0.05 * k); g.fill(); g.globalAlpha *= 0.55; g.beginPath(); g.moveTo(e[0] + le * 0.97, e[1] + 0.06 * k); g.lineTo(e[0] + le * 0.5, e[1] - 0.05 * k); g.lineTo(h[0] + lh * 0.55, h[1] + 0.08 * k); g.lineTo(h[0] + lh, h[1] + 0.05 * k); g.fill(); g.globalAlpha = q.alpha === undefined ? 1 : q.alpha; }
    if (!q.sansArme) { const mx = mel(h[0], e[0], 0.52), my = mel(h[1], e[1], 0.52), l = 0.36 * k, ax = -0.42, ay = -0.9; if (fin) { membre(g, [[mx - ax * l * 0.95, my - ay * l * 0.95], [mx, my]], 0.1 * k, "#35257E", L0); membre(g, [[mx, my], [mx + ax * l * 1.25, my + ay * l * 1.25]], 0.05 * k, "#565B70", L0); const bx = mx + ax * l * 1.2, by = my + ay * l * 1.2; g.save(); g.translate(bx, by); g.rotate(-0.44); g.fillStyle = O; g.beginPath(); g.roundRect(-0.03 * k, -0.06 * k, 0.06 * k, 0.09 * k, 0.02 * k); g.fill(); g.restore(); disqueLogo(g, mx, my, 0.155 * k, 0.155 * k, q.moi ? Y : N); } else { g.fillStyle = q.b; g.beginPath(); g.arc(mx, my, 0.1 * k, 0, 6.3); g.fill(); } }
    // La tête et sa coiffe, qui fait reconnaître chacun de loin.
    const t = pt(...T), r = 0.125 * k; g.fillStyle = PEAU; g.strokeStyle = N; g.lineWidth = Math.max(1, 0.026 * k); g.beginPath(); g.arc(t[0], t[1], r, 0, 6.3); g.fill(); g.stroke(); coiffe(g, t[0], t[1], r, q, L0); g.restore(); return [px + t[0], py + t[1]];
  }
  // Le même skieur vu de profil, qui va vers la droite. pt(x, y, z) place un point du corps à l'écran (x : vers nous, y : en haut, z : devant) ;
  // k : l'échelle à ses pieds. Mêmes réglages q que de dos ; chute : bascule, en radians.
  function skieurP(g, pt, k, q) {
    const s = q.sch || 0, fo = (1 - s) * (q.force === undefined ? 1 : q.force), u2 = ((q.phi || 0) / Math.PI % 2 + 2) % 2, v = u2 % 1, a = v < 0.55 ? doux(v / 0.55) : 1, b = v < 0.55 ? 0 : doux((v - 0.55) / 0.45), pu = a * (1 - b) * (0.3 + 0.7 * fo), O0 = pt(0, 0, 0), fin = k > 24; g.save(); if (q.alpha !== undefined) g.globalAlpha = q.alpha;
    if (!q.fant) { const e = pt(0, 0, 1), l = Math.hypot(e[0] - O0[0], e[1] - O0[1]); g.fillStyle = "rgba(30,24,90,.28)"; g.beginPath(); g.ellipse(O0[0], O0[1] + 0.05 * k, l * 0.95, 0.17 * k, Math.atan2(e[1] - O0[1], e[0] - O0[0]), 0, 6.3); g.fill(); }
    if (q.chute) { g.translate(O0[0], O0[1]); g.rotate(q.chute); g.translate(-O0[0], -O0[1]); }
    const H1 = [0, mel(0.95 - 0.08 * pu, 0.6, s), mel(-0.04 - 0.12 * pu, -0.26, s)], S1 = [0, mel(1.42 - 0.17 * pu, 0.93, s), mel(0.2 + 0.2 * pu, 0.3, s)], T1 = [0, S1[1] + mel(0.25, 0.14, s), S1[2] + mel(0.1, 0.23, s)];
    const jambe = c => { const u = c > 0 ? u2 : (u2 + 1) % 2, out = (u < 1 ? doux((u - 0.3) / 0.7) : 1 - doux((u - 1) / 0.75)) * fo, lev = u > 1 ? 0.2 * Math.sin(Math.PI * (u - 1)) * fo : 0; return { c, p: [c * (0.12 + 0.34 * out), 0.05 + lev, mel(0.08, -0.62, out)], out, lev }; };
    const ski = J => { const an = J.c * 0.26 * J.out * (1 - s), L1 = [[-0.78, 0], [1.02, 0], [1.16, 0.1]].map(([z, y]) => pt(J.p[0] + Math.sin(an) * z, J.p[1] - 0.04 + y - J.lev * 0.5 * (z > 0 ? z : 0), J.p[2] + Math.cos(an) * z)); g.lineCap = g.lineJoin = "round"; for (const [w, c] of [[0.085 * k + 2, N], [0.085 * k, q.moi ? O : fonce(q.b, -0.1)], [0.028 * k, "rgba(255,255,255,.7)"]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); L1.forEach((e, i) => i ? g.lineTo(e[0], e[1]) : g.moveTo(e[0], e[1])); g.stroke(); } };
    const bas = J => { const h = [J.c * 0.08, H1[1], H1[2]], p = J.p, m = [(h[0] + p[0]) / 2, (h[1] + p[1]) / 2 + 0.03, (h[2] + p[2]) / 2 + mel(mel(0.2, 0.05, J.out), 0.32, s)], co = J.c > 0 ? q.a : fonce(q.a, -0.28); membre(g, [pt(...h), pt(...m), pt(p[0], p[1] + 0.13, p[2] - 0.03)], 0.165 * k, co, 1); if (fin) { const e = pt(...m), f = pt(p[0], p[1] + 0.13, p[2]); g.strokeStyle = J.c > 0 ? q.b : fonce(q.b, -0.3); g.lineWidth = 0.035 * k; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(f[0], f[1]); g.stroke(); } const f = pt(p[0], p[1] + 0.05, p[2] + 0.04); g.fillStyle = N; g.beginPath(); g.roundRect(f[0] - 0.13 * k, f[1] - 0.12 * k, 0.27 * k, 0.17 * k, 0.05 * k); g.fill(); g.fillStyle = q.b; g.fillRect(f[0] - 0.09 * k, f[1] - 0.09 * k, 0.12 * k, 0.035 * k); };
    // Les bras poussent ensemble : bâtons plantés devant, tirés jusque derrière la hanche, puis ramenés.
    const bras = c => {
      const e = [c * 0.19, S1[1] - 0.03, S1[2]], m = q.joie ? [c * 0.3, 1.98 + 0.05 * Math.sin((q.phi || 0) * 2 + c), 0.25] : [c * 0.22, mel(mel(1.34, 0.86, pu), 0.86, s), mel(mel(0.62, -0.36, pu), 0.62, s)], cz = [(e[0] + m[0]) / 2 + c * 0.05, (e[1] + m[1]) / 2 - mel(0.12, 0.07, s), (e[2] + m[2]) / 2 - mel(0.1, 0.04, s)];
      const B1 = q.joie ? [c * 0.4, 2.7, 0.5] : [c * 0.3, mel(b > 0 ? 0.24 * Math.sin(Math.PI * b) + 0.02 : 0.02, 0.78, s), mel(mel(0.28, -1.15, a * (1 - b)), -0.72, s)], M = pt(...m), Bt = pt(...B1), co = c > 0 ? q.a : fonce(q.a, -0.28); g.lineCap = "round"; for (const [w, cc] of [[0.04 * k + 1.4, N], [0.04 * k, "#DADDEB"]]) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); g.moveTo(M[0], M[1]); g.lineTo(Bt[0], Bt[1]); g.stroke(); } if (fin) { g.strokeStyle = N; g.lineWidth = 1.4; g.beginPath(); g.ellipse(mel(Bt[0], M[0], 0.06), mel(Bt[1], M[1], 0.06), 0.06 * k, 0.026 * k, 0, 0, 6.3); g.stroke(); }
      membre(g, [pt(...e), pt(...cz), M], 0.12 * k, co, 1); g.fillStyle = N; g.beginPath(); g.arc(M[0], M[1], 0.082 * k, 0, 6.3); g.fill(); g.fillStyle = q.b; g.beginPath(); g.arc(M[0], M[1], 0.055 * k, 0, 6.3); g.fill();
    };
    const J1 = jambe(-1), J2 = jambe(1); ski(J1); if (!q.joie) bras(-1); bas(J1); ski(J2);
    // Le buste, puis la carabine dans le dos, et le logo.
    const h = pt(...H1), e = pt(...S1); membre(g, [[h[0], h[1] - 0.02 * k], e], 0.34 * k, q.a, 1); if (fin) { g.lineCap = "round"; g.strokeStyle = q.b; g.lineWidth = 0.075 * k; g.beginPath(); g.moveTo(mel(h[0], e[0], 0.1), mel(h[1], e[1], 0.1)); g.lineTo(mel(h[0], e[0], 0.95), mel(h[1], e[1], 0.95)); g.stroke(); }
    if (q.joie) bras(-1);
    if (!q.sansArme) { const dx = e[0] - h[0], dy = e[1] - h[1], l = Math.hypot(dx, dy) || 1, nx = dy / l * 0.2 * k, ny = -dx / l * 0.2 * k, A = u => [h[0] + dx * u + nx, h[1] + dy * u + ny]; if (fin) { membre(g, [A(-0.05), A(0.5)], 0.095 * k, "#9A5E2C", 1); membre(g, [A(0.5), A(1.35)], 0.065 * k, Y, 1); const bo = A(1.5); rond(g, bo[0], bo[1], 0.066 * k, O, N, Math.max(1, 0.022 * k)); const o = A(0.5); disqueLogo(g, o[0], o[1], 0.14 * k, 0.14 * k, q.moi ? Y : N); } else { const o = A(0.5); rond(g, o[0], o[1], 0.09 * k, q.b, N, 1); } }
    bas(J2);
    // La tête, son masque de ski tourné vers l'avant, et sa coiffe.
    const c = pt(...T1), R1 = 0.13 * k; g.fillStyle = PEAU; g.strokeStyle = N; g.lineWidth = Math.max(1, 0.026 * k); g.beginPath(); g.arc(c[0], c[1], R1, 0, 6.3); g.fill(); g.stroke(); if (fin) { g.beginPath(); g.arc(c[0] + R1 * 1.02, c[1] + R1 * 0.28, R1 * 0.2, 0, 6.3); g.fill(); g.stroke(); } coiffe(g, c[0], c[1], R1, q, 1); if (fin) { g.fillStyle = "#FF9A3C"; g.strokeStyle = N; g.lineWidth = Math.max(1, 0.02 * k); g.beginPath(); g.roundRect(c[0] + R1 * 0.12, c[1] - R1 * 0.12, R1 * 1.02, R1 * 0.5, R1 * 0.2); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(c[0] + R1 * 0.5, c[1] - R1 * 0.04, R1 * 0.36, R1 * 0.14); }
    bras(1); g.restore(); return c;
  }
  // La caméra de profil : posée à droite de la piste, un peu en arrière du skieur, tournée de trois quarts vers l'avant pour voir venir la pente.
  // Rend la projection d'un point (X à droite, y en haut, Z devant, en mètres depuis le skieur) : [x, y, échelle, profondeur].
  const cameraP = (f, cx, hz, D, haut, recul, an) => { const sa = Math.sin(an), ca = Math.cos(an); return (X, y, Z) => { X -= D; Z += recul; const w = Math.max(0.6, -X * ca + Z * sa), k = f / w; return [cx + (X * sa + Z * ca) * k, hz + (haut - y) * k, k, w]; }; };
  // Un tireur vu de dos : couché sur son tapis, ou debout.
  function tireur(g, px, py, k, q, couche) {
    g.save(); g.translate(px, py); g.fillStyle = "rgba(30,24,90,.22)"; g.beginPath(); g.ellipse(0, 0, (couche ? 0.5 : 0.5) * k, 0.14 * k, 0, 0, 6.3); g.fill();
    if (couche) { g.fillStyle = N; g.beginPath(); g.moveTo(-0.5 * k, 0.1 * k); g.lineTo(-0.38 * k, -0.62 * k); g.lineTo(0.38 * k, -0.62 * k); g.lineTo(0.5 * k, 0.1 * k); g.fill(); g.fillStyle = G; g.beginPath(); g.moveTo(-0.46 * k, 0.06 * k); g.lineTo(-0.36 * k, -0.59 * k); g.lineTo(0.36 * k, -0.59 * k); g.lineTo(0.46 * k, 0.06 * k); g.fill(); membre(g, [[-0.05 * k, -0.3 * k], [-0.3 * k, 0.1 * k]], 0.15 * k, q.a, 1); membre(g, [[0.05 * k, -0.3 * k], [0.3 * k, 0.1 * k]], 0.15 * k, q.a, 1); membre(g, [[0, -0.28 * k], [0, -0.48 * k]], 0.34 * k, q.a, 1); if (k > 20) disqueLogo(g, 0, -0.4 * k, 0.1 * k, 0.08 * k, N); membre(g, [[0.12 * k, -0.55 * k], [0.05 * k, -0.95 * k]], 0.06 * k, Y, 1); g.fillStyle = PEAU; g.strokeStyle = N; g.beginPath(); g.arc(0, -0.66 * k, 0.12 * k, 0, 6.3); g.fill(); g.stroke(); coiffe(g, 0, -0.66 * k, 0.12 * k, q, 1); g.restore(); }
    else { g.restore(); membre(g, [[px + 0.1 * k, py - 1.4 * k], [px + 0.06 * k, py - 1.85 * k]], 0.06 * k, Y, 1); skieur(g, px, py, k, Object.assign({}, q, { phi: Math.PI * 1.5, force: 0.25, sansArme: 1 })); }
  }

  // Le caisson de tir : cinq disques noirs sur fond blanc ; touché, un volet blanc bascule devant le disque. x, y : le centre ; e : l'échelle ; r : rayon
  // d'un disque (unités de la plaque, disques espacés de 20) ; tourne(i) : avancée de la bascule ; num : numéro du couloir.
  // deco(i) : l'idée du jour, au strict nécessaire : niv (1 à 3 points), num et vise (son numéro, à lui le tour), or (1 annoncé, 2 ouvert), reste (du temps).
  const NOIR = "#14121C";
  // Cinq flacons debout dans leur caisson clair : la cible est le bouchon noir, cerclé de blanc ; touché, un volet blanc le scelle et l'étiquette verdit.
  const ETQ = [P, "#2E8FA8", O, "#7A63C9", G];
  // Le caisson est gardé peint tant que rien n'y bouge : seuls un volet qui bascule, l'or et le cerclage de la cible attendue se dessinent à chaque image.
  let GARDE = {}, nGarde = 0; function caisson(ctx, L0, x, y, e, res, r, tourne, deco, num) {
    const D = [0, 1, 2, 3, 4].map(i => !res[i] && deco && deco(i) || 0), U = res.map((o, i) => o ? tourne ? tourne(i) : 1 : 0); if (D.some(k => k.or) || U.some(u => u > 0 && u < 1)) return caissonVif(ctx, L0, x, y, e, res, r, tourne, deco, num);
    const cle = [L0.ciel[0][1] + "/" + L0.clair[2], r.toFixed(2), num || 0, tourne ? 1 : 0].concat(res.map((o, i) => o ? o.mouche ? 2 : 1 : 0), D.map(k => (k.niv || 0) + "." + (k.num || 0) + (k.vise ? "v" : ""))).join(); let c = GARDE[cle];
    if (!c) { if (nGarde++ > 70) { GARDE = {}; nGarde = 1; } c = GARDE[cle] = toile(368 * 2.4, 186 * 2.4); const g = c.getContext("2d"); g.scale(2.4, 2.4); caissonVif(g, L0, 184, 88, 1, res, r, tourne ? () => 1 : 0, i => D[i] ? Object.assign({}, D[i], { vise: 0, clair: D[i].vise }) : 0, num); }
    ctx.drawImage(c, x - 184 * e, y - 88 * e, 368 * e, 186 * e); D.forEach((k, i) => { if (k.vise) rond(ctx, x + BX[i] * UP * e, y, (r * UP + 8 + (k.bat || 0)) * e, null, "#FFC21A", 4.4 * e); });
  }
  function caissonVif(ctx, L0, x, y, e, res, r, tourne, deco, num) {
    const nu = L0.nuit ? -0.12 : L0.soir ? -0.02 : 0, rp = r * UP; ctx.save(); ctx.translate(x, y); ctx.scale(e, e); ctx.fillStyle = "rgba(20,14,70,.3)"; ctx.beginPath(); ctx.ellipse(8, 84, 178, 9, 0, 0, 6.3); ctx.fill(); for (const c of [-122, 122]) { ctx.fillStyle = N; ctx.fillRect(c - 5, 52, 10, 34); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(c - 3, 52, 2.4, 34); }
    let g = ctx.createLinearGradient(0, -44, 0, 62); g.addColorStop(0, fonce("#FFFFFF", nu)); g.addColorStop(0.55, fonce("#F1ECFB", nu)); g.addColorStop(1, fonce("#CFC5EC", nu)); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-169, -47, 338, 110, 13); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-164.5, -42.5, 329, 101, 9); ctx.fill(); ctx.fillStyle = "rgba(60,40,130,.16)"; ctx.fillRect(-160, 53, 320, 4); for (const c of [-157, 157]) rond(ctx, c, -35, 2.4, "#9C90C6");
    ctx.fillStyle = rgb(L0.clair); ctx.beginPath(); ctx.moveTo(-170, -44); for (let i = 0; i <= 12; i++) ctx.lineTo(-170 + i * 28.4, -52 - (i * 7 % 5)); ctx.lineTo(171, -44); ctx.quadraticCurveTo(0, -40, -170, -44); ctx.fill();
    if (num) { ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(-17, -84, 34, 29, 7); ctx.fill(); ctx.stroke(); texte(ctx, String(num), 0, -69, 20, N); ctx.fillStyle = N; ctx.fillRect(-2, -56, 4, 6); }
    for (let i = 0; i < 5; i++) {
      const X = BX[i] * UP, o = res[i], u = o ? tourne ? tourne(i) : 1 : 0, k = !o && deco && deco(i) || 0, cl = o ? "#1E9A62" : ETQ[i];
      // Le flacon : épaules de verre, liquide, étiquette.
      g = ctx.createLinearGradient(X - 23, 0, X + 23, 0); g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.35, "#E4ECFB"); g.addColorStop(1, "#A9B2D8"); ctx.fillStyle = g; ctx.strokeStyle = N; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(X - 12, 4); ctx.lineTo(X - 12, 12); ctx.quadraticCurveTo(X - 23, 16, X - 23, 26); ctx.lineTo(X - 23, 48); ctx.quadraticCurveTo(X - 23, 54, X - 17, 54); ctx.lineTo(X + 17, 54); ctx.quadraticCurveTo(X + 23, 54, X + 23, 48); ctx.lineTo(X + 23, 26); ctx.quadraticCurveTo(X + 23, 16, X + 12, 12); ctx.lineTo(X + 12, 4); ctx.fill(); ctx.stroke(); g = ctx.createLinearGradient(X - 21, 0, X + 21, 0); g.addColorStop(0, fonce(cl, 0.28)); g.addColorStop(1, fonce(cl, -0.25)); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(X - 21.4, 28, 42.8, 24.6, [2, 2, 6, 6]); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(X - 18.6, 20, 2.6, 28);
      if (!k.num && !k.niv) { ctx.fillStyle = C; ctx.fillRect(X - 14, 36, 29, 12); if (o) texte(ctx, "SCELLÉ", X + 0.5, 42.6, 6.8, "#1E7A50"); else { ctx.fillStyle = "rgba(38,7,109,.6)"; ctx.fillRect(X - 11, 39, 21, 1.8); ctx.fillRect(X - 11, 43, 14, 1.8); } }
      // Le bouchon à viser.
      rond(ctx, X, 0, rp + 6, "#FFFFFF", N, 1.8); ctx.fillStyle = k.or === 2 ? "#F2A900" : "#120A2C"; ctx.beginPath(); ctx.arc(X, 0, rp, 0, 6.3); ctx.fill(); if (!u) { ctx.strokeStyle = "rgba(170,150,240,.55)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(X, 0, rp * 0.66, 3.5, 5.2); ctx.stroke(); }
      if (u > 0) { const b = u < 1 ? Math.abs(Math.sin(u * 1.57)) : 1; ctx.save(); ctx.translate(X, -rp - 1); ctx.scale(1, b); g = ctx.createLinearGradient(0, 0, 0, rp * 2); g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, b < 1 ? "#B9B4D6" : "#EFEBFA"); ctx.fillStyle = g; ctx.strokeStyle = "#1E9A62"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, rp + 1, rp + 1, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); if (u >= 1) { const q = rp * 0.5; ligne(ctx, [[X - q, 0], [X - q * 0.2, q * 0.8], [X + q, -q * 0.7]], "#1E9A62", Math.max(2.2, rp * 0.2)); } if (o.mouche && tourne) rond(ctx, X, 0, rp + 6, null, "#F2A900", 3); }
      if (k.or) { if (k.or === 1) { ctx.setLineDash([6, 5]); rond(ctx, X, 0, rp + 8 + 18 * k.reste, null, "#F2A900", 3.6); ctx.setLineDash([]); } else { rond(ctx, X, 0, rp + 7, null, "rgba(38,7,109,.4)", 5.4); ctx.strokeStyle = "#FFC21A"; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(X, 0, rp + 7, -1.57, -1.57 + 6.283 * k.reste); ctx.stroke(); } }
      if (k.vise) rond(ctx, X, 0, rp + 8 + (k.bat || 0), null, "#FFC21A", 4.4); if (k.num) { rond(ctx, X, 41, 11.5, k.vise || k.clair ? Y : C, N, 1.8); texte(ctx, String(k.num), X, 42, 16, N); } if (k.niv) { ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(X - 16, 35, 32, 13, 6.5); ctx.fill(); for (let j = 0; j < k.niv; j++) rond(ctx, X + (j - (k.niv - 1) / 2) * 9.4, 41.5, 3.7, TROIS[3 - k.niv], N, 1.4); }
    }
    ctx.restore();
  }
  // La carabine, peinte une fois, vue par le tireur : le guidon est au point (0, 0), le canon descend vers nous. Crosse évidée, chargeurs sur le fût, sangle.
  let CAR = null; const CARL = 260, CARH = 540;
  function carabine(debout) {
    const cle = (debout ? "d" : "c") + (logo.naturalWidth ? 1 : 0); if (CAR && CAR.cle === cle) return CAR.c; const k = 2, c = toile(CARL * k, CARH * k), g = c.getContext("2d"); g.scale(k, k); g.translate(CARL / 2, 50); g.lineJoin = g.lineCap = "round";
    const f = (P1, a, b, x0, x1, bord) => { const d = g.createLinearGradient(x0, 0, x1, 0); d.addColorStop(0, fonce(a, -0.55)); d.addColorStop(0.3, a); d.addColorStop(0.5, b); d.addColorStop(1, fonce(a, -0.4)); g.fillStyle = d; g.beginPath(); P1.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); if (bord !== 0) { g.strokeStyle = NOIR; g.lineWidth = bord || 1.8; g.stroke(); } }, bois = "#5B43B8", clair = "#8B74E0";
    // Le fût et la crosse : violet de la maison, un évidement au milieu, une bande claire.
    f([[-13, 128], [13, 128], [30, 250], [46, 350], [60, 488], [-60, 488], [-46, 350], [-30, 250]], bois, clair, -46, 46); g.fillStyle = "rgba(20,8,60,.55)"; g.beginPath(); g.moveTo(-9, 292); g.lineTo(9, 292); g.lineTo(17, 338); g.lineTo(-17, 338); g.closePath(); g.fill(); g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-24, 236); g.lineTo(-36, 340); g.stroke();
    // Les chargeurs, rangés sur le côté du fût.
    for (let i = 0; i < 4; i++) { const y = 156 + i * 17, x = 16 + i * 2.6; g.fillStyle = "#2B2A36"; g.strokeStyle = NOIR; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, y, 15, 13, 2.4); g.fill(); g.stroke(); g.fillStyle = "#C9973F"; g.fillRect(x + 3, y + 3, 9, 2.6); }
    // Le canon d'acier, puis la boîte de culasse.
    f([[-5, 34], [5, 34], [11, 210], [-11, 210]], "#3A3C4A", "#A6ABC0", -11, 11); f([[-15, 206], [15, 206], [21, 300], [-21, 300]], "#2E303D", "#80869E", -21, 21); g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(-3, 212, 5, 82); g.fillStyle = NOIR; g.beginPath(); g.roundRect(4, 226, 13, 30, 3); g.fill();
    // La bouche et son volet protège-neige, relevé sur le côté ; le pied du guidon.
    f([[-7, 32], [7, 32], [7.6, 46], [-7.6, 46]], "#23242E", "#6B7086", -7, 7, 1.4); g.save(); g.translate(8, 40); g.rotate(0.5); g.fillStyle = O; g.strokeStyle = NOIR; g.lineWidth = 1.3; g.beginPath(); g.roundRect(0, -5, 15, 9, 3); g.fill(); g.stroke(); g.restore(); f([[-3.4, 26], [3.4, 26], [4.4, 38], [-4.4, 38]], "#23242E", "#5A5F74", -4, 4, 0);
    disqueLogo(g, -27, 322, 12, 12, "#C9A63A");
    // La sangle : au bras du tireur couché, pendante debout.
    g.strokeStyle = NOIR; g.lineWidth = 9; g.beginPath(); if (debout) { g.moveTo(-20, 190); g.quadraticCurveTo(-74, 262, -40, 350); } else { g.moveTo(-18, 178); g.quadraticCurveTo(-58, 214, -96, 292); } g.stroke(); g.strokeStyle = O; g.lineWidth = 5.6; g.stroke(); CAR = { cle, c }; return c;
  }
  // Le fanion : il se tend du côté où souffle le vent, et retombe quand il cesse (o : son ondulation).
  function fanionDe(ctx, x, y, e, v, o) {
    const f = v / 9, l = 46 * e, c = Math.abs(v) < 2 ? "#5CF0A0" : Math.abs(v) < 5.5 ? Y : "#FF7A3C"; ctx.lineCap = "round"; ctx.strokeStyle = N; ctx.lineWidth = 5 * e; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 92 * e); ctx.stroke(); ctx.strokeStyle = "#E9E4F6"; ctx.lineWidth = 2.6 * e; ctx.stroke(); const s1 = Math.sign(f) || 1, port = Math.min(1, 0.25 + Math.abs(f) * 1.1); ctx.beginPath(); const T0 = [], B0 = []; for (let i = 0; i <= 8; i++) { const u = i / 8, X = x + s1 * l * u * port, Yy = y - 90 * e + l * u * (1 - port) * 0.95 + Math.sin(o - u * 5) * 4 * u * e; T0.push([X, Yy]); B0.unshift([X, Yy + 24 * e * (1 - u * 0.35)]); } T0.concat(B0).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.8 * e; ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.moveTo(T0[2][0], T0[2][1]); ctx.lineTo(T0[4][0], T0[4][1]); ctx.lineTo(B0[4][0], B0[4][1]); ctx.lineTo(B0[6][0], B0[6][1]); ctx.fill();
  }
  /* ================= Les règles illustrées : de petites scènes de 160 x 120, à l'échelle du jeu et avec ses objets =================
     Chaque carte montre un geste et son effet ; à 1,2 s (image du mouvement réduit), le bon résultat est à l'écran, sa trace encore visible. */
  const MOI = { a: "#5B43B8", b: Y, coiffe: "pompon", moi: 1, lum: 1 }, EUX = (i, p) => Object.assign({ lum: 1 }, RIVAUX[i], p), VERT = "#5CF0A0", ROUGE = "#FF6A4A", passe = (u, a, b) => doux((u - a) / (b - a));
  const ligne = (g, Q, c, l, bord) => { g.lineCap = "round"; g.lineJoin = "round"; for (const [w, cc] of bord ? [[l + 2.6, bord], [l, c]] : [[l, c]]) { g.strokeStyle = cc; g.lineWidth = w; g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } };
  const rond = (g, x, y, r, c, bord, l) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); if (c) { g.fillStyle = c; g.fill(); } if (bord) { g.strokeStyle = bord; g.lineWidth = l || 1.6; g.stroke(); } };
  const flecheC = (g, x0, y0, x1, y1, c, l) => { const a = Math.atan2(y1 - y0, x1 - x0), t = 6; ligne(g, [[x0, y0], [x1, y1]], c, l || 3, N); ligne(g, [[x1 - t * Math.cos(a - 0.7), y1 - t * Math.sin(a - 0.7)], [x1, y1], [x1 - t * Math.cos(a + 0.7), y1 - t * Math.sin(a + 0.7)]], c, l || 3, N); ligne(g, [[x0, y0], [x1, y1]], c, l || 3); };
  // Le doigt : un rond clair cerclé de violet, plus petit quand il appuie, avec sa trace.
  const doigtC = (g, x, y, a, trace) => { if (trace) ligne(g, trace.concat([[x, y]]), "rgba(255,251,242,.85)", 3, "rgba(106,79,208,.7)"); if (a > 0.5) rond(g, x, y, 11.5, "rgba(106,79,208,.35)"); rond(g, x, y, mel(9.5, 6.8, a), C, N, 4.4); rond(g, x, y, mel(9.5, 6.8, a), C, "#8A6CF0", 2.4); };
  const jetonC = (g, ok, x = 145, y = 15) => { rond(g, x, y, 10.5, ok ? "#1E9A62" : R, C, 2.2); ligne(g, ok ? [[x - 4.6, y + 0.4], [x - 1.2, y + 4], [x + 5, y - 3.8]] : [[x - 3.8, y - 3.8], [x + 3.8, y + 3.8]], C, 2.8); if (!ok) ligne(g, [[x + 3.8, y - 3.8], [x - 3.8, y + 3.8]], C, 2.8); };
  const balleC = (g, x, y, e, c) => { g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = c || "#E2B04A"; g.strokeStyle = N; g.lineWidth = 1.5 / e; g.beginPath(); g.moveTo(-3.4, 8); g.lineTo(-3.4, -4); g.quadraticCurveTo(0, -12, 3.4, -4); g.lineTo(3.4, 8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(-1.8, -4, 1.2, 10); g.restore(); }, impactC = (g, x, y) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; ligne(g, [[x + Math.cos(a) * 3, y + Math.sin(a) * 3], [x + Math.cos(a) * 9, y + Math.sin(a) * 9]], "#3A3C4A", 1.6); } rond(g, x, y, 4, "#2A2C3A", C, 1.2); };
  // Le cœur : il bat plus vite et passe du vert au rouge quand le pouls monte (p, de 0 à 1).
  const coeurC = (g, x, y, p, s) => { const e = 1.5 + 0.28 * Math.exp(-((s * mel(1.1, 2.4, p)) % 1) / 0.2); g.save(); rond(g, x, y, 14, "rgba(38,7,109,.86)", C, 1.4); g.translate(x, y + 1); g.scale(e, e); g.fillStyle = p > 0.66 ? ROUGE : p > 0.33 ? Y : VERT; g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-11, -2, -6, -9, 0, -3.4); g.bezierCurveTo(6, -9, 11, -2, 0, 6); g.fill(); g.restore(); };
  // Le ciel, la montagne et la neige d'un lieu, peints une fois : tir : la butte et le champ de tir ; sinon l'horizon de la piste, à la hauteur hz.
  const FC = {};
  function fondC(lieu, hz, tir) {
    const cle = lieu + hz + (tir ? "t" : ""); if (FC[cle]) return FC[cle]; const L0 = LIEUX[lieu], c = toile(480, 360), g = c.getContext("2d"); g.scale(3, 3); const q = g.createLinearGradient(0, hz, 0, hz - 90); for (const [u, r, v, b] of L0.ciel) q.addColorStop(u, rgb([r, v, b])); g.fillStyle = q; g.fillRect(0, 0, 160, 120);
    if (L0.nuit) { const h = hasard(5); for (let i = 0; i < 26; i++) rond(g, h() * 160, h() * hz, 0.4 + h() * 0.5, "rgba(255,255,255,.8)"); } if (L0.sol) { lueur(g, 122, hz - 16, 46, L0.sol.c, 0.8); rond(g, 122, hz - 16, 6, rgb(L0.sol.c)); }
    L0.monts.forEach((m, j) => { const f = X => hz + 2 - (j ? 9 : 17) * (0.55 + 0.45 * Math.abs(Math.sin(X * 0.043 + m[0]))) - 5 * Math.abs(Math.sin(X * 0.13 + m[0] * 2)); g.fillStyle = rgb(melR(L0.ombre, L0.brume, 0.5 - j * 0.3)); g.beginPath(); g.moveTo(0, 120); for (let X = 0; X < 162; X += 2) g.lineTo(X, f(X)); g.lineTo(160, 120); g.fill(); g.fillStyle = rgb(L0.clair, 0.75); for (let X = 0; X < 160; X += 2) { const y = f(X); if (y < hz - (j ? 6 : 12)) g.fillRect(X, y, 2.2, Math.min(5, hz - 10 - y + 2)); } });
    g.fillStyle = L0.foret[0]; for (let X = -2; X < 162; X += 4) { const h = 5 + 3 * Math.abs(Math.sin(X * 1.7)); g.beginPath(); g.moveTo(X - 3, hz + 3); g.lineTo(X, hz + 2 - h); g.lineTo(X + 3, hz + 3); g.fill(); }
    if (tir) { const b = g.createLinearGradient(0, hz, 0, 120); b.addColorStop(0, rgb(L0.clair)); b.addColorStop(0.55, rgb(melR(L0.ombre, L0.clair, 0.5))); b.addColorStop(0.62, rgb(melR(L0.ombre, L0.clair, 0.95))); b.addColorStop(1, rgb(melR(L0.ombre, L0.clair, 0.6))); g.fillStyle = b; g.beginPath(); g.moveTo(0, 120); for (let X = 0; X < 164; X += 4) g.lineTo(X, hz + 2 + 1.6 * Math.sin(X * 0.09)); g.lineTo(160, 120); g.fill(); if (L0.nuit) { g.globalCompositeOperation = "lighter"; for (const X of [14, 146]) lueur(g, X, 8, 60, "255,244,206", 0.6); g.globalCompositeOperation = "source-over"; } }
    return FC[cle] = c;
  }
  // La piste, en perspective : d mètres parcourus, courbe du virage, pente (l'horizon de la neige descend ou monte), monde : [distance, x, dessin(px, py, k)].
  const HERO = 5.2;
  function pisteC(g, lieu, d, o) {
    const L0 = LIEUX[lieu], f = 142, hc = 2, hz = 34, vy = hz + (o.pente || 0), cb = o.courbe || 0, cam = o.cam || 0, X = (x, z) => 80 + (x - cam) * f / z + cb * f * (z - HERO), Yy = z => vy + hc * f / z, M = (o.monde || []).slice(); g.drawImage(fondC(lieu, hz), 0, 0, 160, 120);
    g.fillStyle = rgb(melR(L0.ombre, L0.clair, 0.6)); g.beginPath(); g.moveTo(0, 120); for (let x = 0; x < 165; x += 5) g.lineTo(x, Math.max(vy, Math.min(hz, vy)) + 6 + 1.4 * Math.sin(x * 0.07)); g.lineTo(160, 120); g.fill(); if (vy > hz) { g.fillStyle = rgb(melR(L0.ombre, L0.clair, 0.35), 0.9); g.fillRect(0, hz + 2, 160, vy + 5 - hz); }
    for (let y = vy + 7; y < 120; y += 1.5) { const z = hc * f / (y + 0.7 - vy), k = f / z, b = ((d + z) % 5 + 5) % 5 < 2.5, x = X(0, z), v = borne(z / 45, 0, 1) * 0.5; g.fillStyle = rgb(melR(melR(L0.ombre, L0.clair, b ? 0.66 : 0.52), L0.brume, v)); g.fillRect(0, y, 160, 1.8); g.fillStyle = rgb(melR(melR(L0.ombre, L0.clair, b ? 1 : 0.88), L0.brume, v)); g.fillRect(x - 3.2 * k, y, 6.4 * k, 1.8); if (o.trace) { g.fillStyle = rgb(melR([120, 226, 200], L0.brume, v), 0.7); g.fillRect(X(o.trace(d + z - HERO), z) - 0.5 * k, y, k, 1.8); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(X(o.trace(d + z - HERO), z) - 0.06 * k, y, 0.12 * k, 1.8); } }
    for (let i = Math.floor(d / 4); i * 4 - d < 42; i++) { const z = i * 4 - d + 1.5; if (z < 3) continue; for (const c of [-1, 1]) { M.push([z, c * 3.5, (x, y, k) => { g.fillStyle = N; g.fillRect(x - 0.06 * k, y - 0.95 * k, 0.12 * k, 0.95 * k); g.fillStyle = c < 0 ? "#2B6FD0" : R; g.fillRect(x - 0.05 * k, y - 0.9 * k, 0.1 * k, 0.6 * k); }]); if ((i + (c > 0 ? 1 : 0)) % 2 === 0) { const im = sprite(L0.serac ? "serac" : "sapin", ((i % 6) + 6) % 6, lieu), e = 0.62 + 0.2 * Math.abs(Math.sin(i * 3.1)); M.push([z + 0.5, c * (6.2 + 1.8 * Math.abs(Math.sin(i * 7.7 + c))), (x, y, k) => { g.globalAlpha = borne((44 - z) / 14, 0, 1); g.drawImage(im.c, x - im.l * e * k / 2, y - im.h * e * k * 0.98, im.l * e * k, im.h * e * k); g.globalAlpha = 1; }]); } } }
    M.sort((a, b) => b[0] - a[0]).forEach(([z, x, f1]) => { if (z > 2.6) f1(X(x, z), Yy(z), f / z); });
    return (x, z) => [X(x, z), Yy(z)];
  }
  // La même piste vue de profil : trace : la ligne bleue ; fiole : [x, z] ; monde : [x, z, réglages du skieur].
  const CC = cameraP(300, 112, 30, 9.4, 2.15, 5.2, 0.62);
  function pisteP(g, lieu, d, o) {
    const L0 = LIEUX[lieu], pt = (x, y, z) => CC(x, y, z), Q = (P1, c) => { g.fillStyle = c; g.beginPath(); P1.forEach(q => g.lineTo(q[0], q[1])); g.fill(); }, M = []; g.drawImage(fondC(lieu, 34), 0, 0, 160, 120); g.fillStyle = rgb(melR(L0.ombre, L0.clair, 0.62)); g.fillRect(0, 37, 160, 83);
    for (let i = Math.floor((d - 5) / 2.5); i * 2.5 < d + 26; i++) { const z = i * 2.5 - d, b = i % 2, bande = (x0, x1, c) => Q([pt(x0, 0, z), pt(x1, 0, z), pt(x1, 0, z + 2.55), pt(x0, 0, z + 2.55)], c); bande(-14, -3.4, rgb(melR(L0.ombre, L0.clair, b ? 0.72 : 0.6))); bande(-3.4, 3.4, rgb(melR(L0.ombre, L0.clair, b ? 1 : 0.88))); Q([pt(-3.9, 0.3, z), pt(-3.4, 0, z), pt(-3.4, 0, z + 2.55), pt(-3.9, 0.3, z + 2.55)], rgb(melR(L0.ombre, L0.clair, 0.5))); if (o.trace) for (const [e, c] of [[0.52, "rgba(22,196,120,.85)"], [0.42, "rgba(176,240,224,.95)"]]) for (let k = 0; k < 3; k++) { const a = z + k * 0.85, f = a + 0.87, ta = o.trace(d + a), tb = o.trace(d + f); Q([pt(ta - e, 0, a), pt(ta + e, 0, a), pt(tb + e, 0, f), pt(tb - e, 0, f)], c); }
      if (i % 2 === 0) M.push([pt(-3.9, 0, z), q => { g.fillStyle = "#2B6FD0"; g.fillRect(q[0] - 0.05 * q[2], q[1] - 1.1 * q[2], 0.1 * q[2], 1.1 * q[2]); g.fillStyle = C; g.fillRect(q[0] - 0.05 * q[2], q[1] - 0.8 * q[2], 0.1 * q[2], 0.2 * q[2]); }]); if (i % 2) { const im = sprite("sapin", ((i % 6) + 6) % 6, lieu), e = 0.5 + 0.16 * Math.abs(Math.sin(i * 3.1)); M.push([pt(-6.5 - 4 * Math.abs(Math.sin(i * 7.7)), 0, z), q => { const k = q[2] * e; g.drawImage(im.c, q[0] - im.l * k / 2, q[1] - im.h * k * 0.98, im.l * k, im.h * k); }]); } }
    M.filter(m => m[0][3] > 2 && m[0][0] > -40 && m[0][0] < 200).sort((a, b) => b[0][3] - a[0][3]).forEach(m => m[1](m[0])); return pt;
  }
  const skieurC = (g, q) => (x, y, k) => skieur(g, x, y, k, q), filets = (g, s, n) => { for (let i = 0; i < n; i++) { const u = (s * 1.7 + i * 0.37) % 1, a = i * 2.4, r = 30 + 62 * u; ligne(g, [[80 + Math.cos(a) * r, 62 + Math.sin(a) * r * 0.8], [80 + Math.cos(a) * (r + 13), 62 + Math.sin(a) * (r + 13) * 0.8]], "rgba(255,255,255," + 0.75 * u + ")", 1.6); } };
  // Le pas de tir, vu par le tireur : res : cibles tombées ; tourne : la dernière bascule ; mire [x, y, couleur, souffle restant] ; manque : un impact ; derive : la balle poussée de vise à but.
  const ET = 0.72, XT = i => 80 + BX[i] * 3.1 * ET, YT = 47, RIEN = [null, null, null, null, null], VC = "#E8EAF4", scelle = (...L) => RIEN.map((_, i) => L.includes(i) ? { e: 0.2 } : null);
  function tirC(g, lieu, o) {
    const L0 = LIEUX[lieu], v = o.vent; g.drawImage(fondC(lieu, 22, 1), 0, 0, 160, 120); caisson(g, L0, 80, YT, ET, o.res || RIEN, 5.4, i => o.tourne && o.tourne[0] === i ? borne(o.tourne[1] / 0.2, 0, 1) : 1, o.deco); if (o.manque) impactC(g, o.manque[0], o.manque[1]);
    if (o.mire) {
      g.save(); g.globalAlpha = o.pale ? 1 - 0.75 * o.pale : 1; const [x, y, c, so] = o.mire; const d = g.createLinearGradient(x - 7, 0, x + 7, 0); d.addColorStop(0, "#1D1E28"); d.addColorStop(0.5, "#8D93AA"); d.addColorStop(1, "#23242E"); g.fillStyle = d; g.strokeStyle = NOIR; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 11, 124); g.lineTo(x - 4, y + 24); g.lineTo(x + 4, y + 24); g.lineTo(x + 11, 124); g.fill(); g.stroke();
      rond(g, x, y, 36, null, "rgba(38,7,109,.4)", 5); rond(g, x, y, 36, null, "rgba(255,251,242,.95)", 2.6); rond(g, x, y, 22, null, N, 3.4); rond(g, x, y, 16, null, N, 4.4); rond(g, x, y, 16, null, c, 2.2); if (c === VERT) for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; ligne(g, [[x + Math.cos(a) * 26, y + Math.sin(a) * 26], [x + Math.cos(a) * 32, y + Math.sin(a) * 32]], VERT, 2.8, NOIR); }
      if (so > 0) { g.strokeStyle = "#8FE3FF"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, 36, -1.57, -1.57 + 6.283 * so); g.stroke(); } if (o.fumee > 0) for (let i = 0; i < 3; i++) rond(g, x + (i - 1) * 9 * (1 + o.fumee), y + 26 - 14 * o.fumee, 4 + 8 * o.fumee, "rgba(244,247,255," + 0.7 * (1 - o.fumee) + ")"); g.restore();
    }
    if (o.derive) { const [a, b, u] = o.derive; for (let i = 0; i < 6; i++) if (i / 6 < u) rond(g, mel(a[0], b[0], i / 6), mel(a[1], b[1], i / 6) - 7 * Math.sin(i / 6 * 3.14), 2, "#FFC21A", N, 1); }
    if (v !== undefined) { const x = o.mat || 14; rond(g, x, 117, 5, rgb(L0.clair), N, 1.4); fanionDe(g, x, 117, 0.66, v, o.s * (3 + Math.abs(v))); }
  }
  // Un tir complet : de part, l'anneau glisse jusqu'à vise ; lâcher à tl ; la cible bascule 0,16 s après, ou l'impact paraît à côté.
  function essaiC(g, lieu, u, s, o) {
    const tl = o.tl || 0.78, k = passe(u, 0.12, tl - 0.12), vise = o.vise || [XT(o.i), YT], dep = o.part || [vise[0] + 34, vise[1] + 24], x = mel(dep[0], vise[0], k), y = mel(dep[1], vise[1], k) - (u > tl ? 6 * Math.exp(-(u - tl) / 0.08) : 0), f = (u - tl) / 0.16, bas = u > 0.06 && u < tl, bon = o.but === undefined, but = bon ? [XT(o.i), YT] : o.but, dx = o.doigt || [44, 48], T0 = []; for (let i = 0; i < 9; i++) { const v = i / 8 * k; T0.push([mel(dep[0], vise[0], v) + dx[0], mel(dep[1], vise[1], v) + dx[1]]); }
    tirC(g, lieu, { s, deco: o.deco, vent: o.vent, mat: o.mat, pale: bon && !o.derive ? passe(f, 1.5, 3) : 0, res: scelle(...(o.deja || []), ...(bon && f > 1 ? [o.i] : [])), tourne: [o.i, u - tl - 0.16], manque: !bon && f > 1 ? but : 0, fumee: f > 0 ? Math.min(1, f / 4) : 0, derive: o.derive && f > 0 ? [vise, but, Math.min(1, f)] : 0, mire: [x, y, k > 0.95 && bas ? VERT : VC, bas ? 1 - u / (tl * 1.6) : 0] }); if (o.voile) o.voile(u);
    if (!o.muet) doigtC(g, x + dx[0], y + dx[1] - (u > tl ? 7 * passe(u, tl, tl + 0.2) : 0), bas ? 1 : 0, u > 0.15 ? T0 : 0); if (f > 1.1) jetonC(g, bon);
  }
  // Un petit skieur de profil, pour les vues de loin.
  const profilC = (g, x, y, e, ph, q, sens) => { g.save(); g.translate(x, y); g.scale(e * sens, e); ligne(g, [[-9, 0], [9, 0]], q.moi ? O : q.b, 1.6, N); ligne(g, [[1, -9], [3 + 3 * Math.sin(ph), 0]], q.a, 2.8, N); ligne(g, [[1, -9], [-2 - 5 * Math.sin(ph), 0]], q.a, 2.8, N); ligne(g, [[0, -9], [4, -17]], q.a, 4.4, N); ligne(g, [[4, -16], [8 - 5 * Math.cos(ph), -10], [-2, 0]], "#E9E4F6", 1, N); ligne(g, [[4, -16], [8 - 5 * Math.cos(ph), -10]], q.b, 1.8); rond(g, 6, -21, 3.2, PEAU, N, 1); g.restore(); coiffe(g, x + 6 * e * sens, y - 21.4 * e, 3.2 * e, q, 1); };
  const etiquette = (g, t, x, y, px, c, fd) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = g.measureText(t).width + px * 0.9; g.fillStyle = fd || "rgba(38,7,109,.92)"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.roundRect(x - l / 2, y - px * 0.8, l, px * 1.6, px * 0.6); g.fill(); g.stroke(); texte(g, t, x, y + 0.6, px, c); };
  // Un skieur au pas de patineur : une poussée toutes les T secondes ; rend le pas, le côté et où en est la poussée.
  const pasC = (s, T) => { const n = Math.floor(s / T), u = s / T - n; return { phi: Math.PI * (n + 0.94 * Math.pow(u, 0.75)), c: n % 2 ? -1 : 1, u }; };
  // Les deux cibles du jeu, en petit : niv : l'allure ; c : le côté à toucher ; u : ce qu'il reste avant l'instant juste (1 à 0) ; y, cx : leur place.
  const COULC = [["#D9F2FF", "#5DB8F0"], ["#FFFFFF", "#D8C27A"], ["#FFE1C2", "#F0762A"]], cibleC = (g, x, y, r1, col, on, u, vert, sg) => { g.globalAlpha = on ? 1 : 0.6; rond(g, x, y + 2, r1 + 1.4, N); const d = g.createLinearGradient(0, y - r1, 0, y + r1); d.addColorStop(0, vert ? "#D6FFE9" : col[0]); d.addColorStop(1, vert ? "#2FC987" : col[1]); rond(g, x, y + (vert ? 1.4 : 0), r1, d, N, 1.6); sg(x, y + (vert ? 1.4 : 0)); if (on && u !== null) { const R1 = r1 + 13 * borne(u, 0, 1); rond(g, x, y, R1, null, "rgba(38,7,109,.6)", 4.2); rond(g, x, y, R1, null, vert ? VERT : Y, 2.4); } g.globalAlpha = 1; };
  const ciblesC = (g, y, niv, c, u, vert, cx = 80) => { const e = [20, 34, 50][niv]; for (const S of [-c, c]) cibleC(g, cx + S * e, y, 13, COULC[niv], S === c, u, vert && S === c, (x, y1) => { for (let i = 0; i <= niv; i++) { const X = x + S * (i - niv / 2) * 5; ligne(g, [[X - S * 2, y1 - 4.5], [X + S * 2, y1], [X - S * 2, y1 + 4.5]], N, 2.2); } }); return cx + c * e; };
  // Les jambes : l'éprouvette de droite, telle qu'en course.
  const jambesC = (g, x, y, u) => { g.fillStyle = "rgba(38,7,109,.8)"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.roundRect(x - 7, y, 14, 58, 7); g.fill(); g.stroke(); g.fillStyle = TROIS[u > 0.5 ? 0 : u > 0.22 ? 1 : 2]; g.beginPath(); g.roundRect(x - 4.2, y + 3 + 52 * (1 - u), 8.4, 52 * u, 3); g.fill(); picto(g, "energie", x, y - 9, 13, C, { fond: true, vif: true }); };
  // Le pouce qui touche, en rythme, des cibles posées autour de cx ; la bulle de la descente.
  const tapC = (g, s, T, niv, cx, y = 101) => { const p = pasC(s, T), v = p.u > 0.85 || p.u < 0.1, c = p.u < 0.1 ? -p.c : p.c, x = ciblesC(g, y, niv, c, v ? 0 : 1 - p.u, v, cx); doigtC(g, x + 5 * c, y + 8, v ? 1 : 0); }, bulleC = (g, x, y) => { cibleC(g, x, y, 15, COULC[0], true, null, true, (X, Y1) => { ligne(g, [[X - 4, Y1 - 4], [X - 8, Y1], [X - 4, Y1 + 4]], N, 2.2); ligne(g, [[X + 4, Y1 - 4], [X + 8, Y1], [X + 4, Y1 + 4]], N, 2.2); }); doigtC(g, x + 4, y + 7, 1); };
  const DC = {
    // Un pouce de chaque côté : l'anneau se referme, le pouce touche, le skieur s'appuie sur l'autre ski.
    patin(g, s) { const T = 1.2, p = pasC(s, T), c = p.c, u = 1 - p.u, vert = p.u > 0.9 || p.u < 0.12, cv = p.u < 0.12 ? -c : c; pisteC(g, "matin", s * 9, { monde: [[HERO + 0.4, -c * mel(-0.16, 0.16, doux(p.u / 0.35)), skieurC(g, Object.assign({}, MOI, { phi: p.phi }))]] }); const x = ciblesC(g, 99, 1, cv, vert ? 0 : u, vert); for (const S of [-1, 1]) { const ap = vert && S === cv; doigtC(g, 80 + S * 34 + S * 5, 106 + (ap ? 0 : 5), ap ? 1 : 0); } if (vert) { filets(g, s, 6); etiquette(g, "Pile !", x, 76, 10, VERT); } },
    alterne(g, s) { const u = s % 3.4, w = passe(u, 0.72, 1), T = 0.55, p = pasC(s, T), haut = u > 2.9 ? 1 - passe(u, 2.9, 3.4) : w, att = 1 - haut; pisteC(g, "soir", s * 9, { pente: mel(-9, 5, haut), cam: 0.2, monde: [[HERO + 0.4 + 1.5 * haut, -p.c * 0.14 * att, skieurC(g, Object.assign({}, MOI, { phi: att > 0.4 ? p.phi : 1.4, force: Math.max(0.2, att), sch: haut }))]] }); if (att > 0.5) { const v = p.u > 0.85, x = ciblesC(g, 100, 2, p.c, 1 - p.u, v); doigtC(g, x + 4 * p.c, 108, v ? 1 : 0); } else { bulleC(g, 80, 104); } const j = u < 0.85 ? 1 - 0.75 * u / 0.85 : Math.min(1, 0.25 + 0.75 * passe(u, 0.85, 1.9)); jambesC(g, 148, 22, j); if (haut > 0.5) { flecheC(g, 134, 62, 134, 34, VERT, 3); filets(g, s, 7); } },
    saut(g, s) { const u = s % 3, z = 10 * (1 - u / 1), leve = u > 0.9 && u < 1.3, a = borne((u - 0.95) / 0.85, 0, 1), h = u > 0.95 ? 1.5 * 4 * a * (1 - a) : 0; const P1 = pisteP(g, "crete", s * 9, { monde: [] }); if (z > -9) { g.fillStyle = rgb(LIEUX.crete.ombre); g.beginPath(); for (const x of [-3.4, 3.4]) { const q = P1(x, z - 1.4, 0); x < 0 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); } for (const x of [3.4, -3.4]) { const q = P1(x, z, 0.62); g.lineTo(q[0], q[1]); } g.fill(); const a1 = P1(-3.4, z, 0.62), a2 = P1(3.4, z, 0.62); ligne(g, [a1, a2], "#1D62C8", 4, C); } skieurP(g, (x, y, zz) => CC(x, y + h, zz), CC(0, 0, 0)[2], Object.assign({}, MOI, { phi: 1.4, force: 0.3, sch: h > 0.1 ? 0.35 : 0.7 })); if (u < 1.6) { cibleC(g, 128, 96, 16, ["#FFF6C9", "#F2B51E"], true, leve ? 0 : 1 - u, leve, (x, y) => { ligne(g, [[x - 6, y - 1], [x, y - 7], [x + 6, y - 1]], N, 3); texte(g, "SAUTE", x, y + 6, 6.6, N); }); doigtC(g, 143, leve ? 107 : 114, leve ? 1 : 0); } if (u > 1) { filets(g, s, 6); jetonC(g, true); } },
    raccourci(g, s) { const u = s % 3, w = passe(u, 0.15, 0.85), x = mel(-0.6, 2.1, w), d = s * 9, fan = z => (px, py, k) => { ligne(g, [[px, py], [px, py - 1.05 * k]], "#D9B26A", 0.09 * k + 0.6, N); g.fillStyle = "#F07A28"; g.fillRect(px - 0.09 * k, py - 1.08 * k, 0.18 * k, 0.34 * k); g.fillStyle = C; g.fillRect(px - 0.09 * k, py - 0.74 * k, 0.18 * k, 0.09 * k); }, M = []; for (let i = 0; i < 6; i++) { const z = 3.4 + ((i * 3 - s * 9) % 18 + 18) % 18; M.push([z, 1.35, fan(z)], [z, 2.85, fan(z)]); } M.push([HERO, x, skieurC(g, Object.assign({}, MOI, { phi: s * 5.2, pen: 0.16 * Math.sin(Math.PI * w) }))]); pisteC(g, "stade", d, { cam: 0.9, monde: M }); tapC(g, s, 0.6, 1, 72 + 26 * w); if (u > 0.95) { filets(g, s, 7); jetonC(g, true); } },
    rein(g, s) { const u = s % 3.2, w = passe(u, 0.95, 1.5), av = passe(u, 1.05, 2), x = mel(0, 1.5, w), p = pasC(s, 0.8), P1 = pisteC(g, "soir", s * 9, { monde: [[mel(7.6, 5, av), -0.35, skieurC(g, EUX(1, { phi: s * 5 }))], [mel(HERO, 6.6, av), x - 0.35, skieurC(g, Object.assign({}, MOI, { phi: p.phi, pen: 0.2 * Math.sin(Math.PI * w) }))]] }), a = P1(-0.35, 7.6); if (u < 1.1) for (let i = 0; i < 6; i++) { const v = (s * 1.3 + i / 6) % 1, c = i % 2 ? 1 : -1; ligne(g, [0, 0.12, 0.24].map(t => { const q = Math.min(1, v + t * 0.6); return [a[0] + c * (7 + 34 * q * q), a[1] - 24 + 40 * q - (i % 3) * 7]; }), "rgba(214,240,255," + 0.95 * (1 - v) + ")", 2.2); } if (u > 1) { filets(g, s, 10); flecheC(g, 118, 92, 128, 62, Y, 4); } coeurC(g, 22, 24, 0.7 * (1 - passe(u, 0.2, 0.9)), s); tapC(g, s, 0.8, 1, 76 + 24 * w); if (u > 1.5) jetonC(g, true); },
    sprint(g, s) { const u = s % 2.6, p = pasC(s, 0.4), z = mel(22, 6.4, u / 2.6), dam = (px, py, k) => { for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? N : C; g.fillRect(px + (-3.2 + i * 0.457) * k, py - 0.16 * k + j * 0.11 * k, 0.46 * k, 0.12 * k); } for (const c of [-3.3, 3.3]) { g.fillStyle = O; g.fillRect(px + c * k - 0.15 * k, py - 3 * k, 0.3 * k, 3 * k); } g.fillStyle = N; g.fillRect(px - 3.5 * k, py - 3.4 * k, 7 * k, 0.7 * k); }; pisteC(g, "nuit", s * 11, { monde: [[z, 0, dam], [6.2, -1.5, skieurC(g, EUX(0, { phi: s * 7 }))], [HERO + 0.4 * u, 0.3, skieurC(g, Object.assign({}, MOI, { phi: p.phi, pen: p.c * 0.12 }))]] }); filets(g, s, 10); const v = p.u > 0.8, x = ciblesC(g, 101, 2, p.c, 1 - p.u, v); doigtC(g, x + 4 * p.c, 109, v ? 1 : 0); },
    viser(g, s) { const u = s % 2.8; essaiC(g, "matin", u, s, { i: 2 }); coeurC(g, 20, 100, 0.8 * (1 - passe(u, 0, 0.6)), s); },
    calme(g, s) { const u = s % 3.4, p = 1 - passe(u, 0.1, 0.95), niv = p > 0.66 ? 1 : p > 0.2 ? 2 : 3; essaiC(g, "matin", u, s, { i: 2, tl: 1.5, deco: () => ({ niv }) }); coeurC(g, 24, 88, p, s); },
    ordre(g, s) {
      const u = s % 3.4, O1 = [2, 1, 3], num = [5, 2, 1, 3, 4], j = u < 0.55 ? 0 : u < 1.75 ? 1 : 2, a = j ? O1[j - 1] : 3, w = passe(u, [0, 0.75, 1.95][j], [0.4, 1.35, 2.5][j]), b = O1[j], x = mel(XT(a), XT(b), w), fait = O1.filter((_, i) => u > [0.5, 1.65, 2.8][i]), rg = fait.length;
      tirC(g, "neige", { s, res: scelle(...fait), deco: i => ({ num: num[i], vise: num[i] === rg + 1 }), mire: [x, YT, w > 0.95 ? VERT : VC, 0] }); if (j === 1) flecheC(g, XT(2) - 4, 98, XT(1) + 2, 98, Y, 3); if (j === 2) flecheC(g, XT(1) + 4, 98, XT(3) - 2, 98, Y, 3); if (u > 2.8) { filets(g, s, 9); jetonC(g, true); }
    },
    or(g, s) { const u = s % 3.2, e = u < 0.15 ? 0 : u < 0.5 ? 1 : 2, eff = passe(u, 1.7, 2.1), bx = 26, by = 92; essaiC(g, "soir", u, s, { i: 3, tl: 1.32, deja: [0], part: [XT(1), YT + 20], deco: i => i === 3 && e ? { or: e, reste: e === 1 ? 1 - (u - 0.15) / 0.35 : 1 - (u - 0.5) / 2 } : 0 }); if (eff < 1) { g.globalAlpha = 1 - eff; impactC(g, bx, by); ligne(g, [[bx - 9, by - 9], [bx + 9, by + 9]], R, 3.4, C); ligne(g, [[bx + 9, by - 9], [bx - 9, by + 9]], R, 3.4, C); g.globalAlpha = 1; } },
    duel(g, s) {
      const u = s % 3.4, moi = Math.min(5, Math.floor(u / 0.27)), lui = Math.min(4, Math.floor(u / 0.55)), L = n => scelle(...[0, 1, 2, 3, 4].slice(0, n)), v = u > 1.6; g.drawImage(fondC("stade", 22, 1), 0, 0, 160, 120); caisson(g, LIEUX.stade, 92, 27, 0.36, L(lui), 8.4); caisson(g, LIEUX.stade, 92, 80, 0.42, L(moi), 8.4);
      for (const [q, y, e] of [[EUX(4), 28, v ? 0 : 1], [MOI, 82, 1]]) { rond(g, 17, y, 13, "rgba(38,7,109,.85)", q === MOI ? Y : C, 2); rond(g, 17, y + 2, 7, PEAU, N, 1.2); coiffe(g, 17, y + 1, 7, q, 1); } if (v) { filets(g, s, 6); jetonC(g, true, 17, 108); jetonC(g, false, 17, 50); }
    },
    abri(g, s) { const u = s % 3, w = passe(u, 0.15, 0.85), x = mel(2.3, 0.25, w), P1 = pisteC(g, "soir", s * 9, { monde: [[7.8, -0.75, skieurC(g, EUX(1, { phi: s * 6 }))], [HERO, x, skieurC(g, Object.assign({}, MOI, { phi: s * 6 + 1, force: mel(1, 0.6, w), pen: -0.14 * Math.sin(Math.PI * w) }))]] }), a = P1(-0.75, 7.8); for (let i = 0; i < 6; i++) { const v = (s * 1.3 + i / 6) % 1, c = i % 2 ? 1 : -1; ligne(g, [0, 0.12, 0.24].map(t => { const q = Math.min(1, v + t * 0.6); return [a[0] + c * (7 + 34 * q * q), a[1] - 24 + 40 * q - (i % 3) * 7]; }), "rgba(214,240,255," + 0.95 * (1 - v) + ")", 2.2); } tapC(g, s, 0.7, 1, 80 + x * 10); coeurC(g, 22, 24, 1 - passe(u, 0.7, 1.15), s); if (u > 1) jetonC(g, true); },
    profil(g, s) { const u = s % 3.4, li = passe(u, 0.75, 1.15) - 2 * passe(u, 1.9, 2.4) + passe(u, 3, 3.38), T = 0.9, p = pasC(s, T), y = 100 - 7 * li, v = p.u > 0.88 || p.u < 0.1, c = p.u < 0.1 ? -p.c : p.c; g.fillStyle = rgb(LIEUX.neige.clair); g.fillRect(0, 0, 160, 120); g.save(); g.translate(0, -17); pisteP(g, "neige", 9 * s, { monde: [[-1.5 * li, 0, Object.assign({}, MOI, { phi: p.phi })]] }); g.restore(); const x = ciblesC(g, y, 1, c, v ? 0 : 1 - p.u, v); doigtC(g, x + 5 * c, y + 8, v ? 1 : 0); if (Math.abs(li) > 0.1) flecheC(g, 148, 100, 148, 100 - 13 * Math.sign(li), Y, 2.6); },
    vent(g, s) { const u = s % 3.6, B1 = u > 1.8, q = u % 1.8; essaiC(g, "crete", q, s, B1 ? { i: 2, tl: 0.7, vise: [80, YT], but: [102, YT + 2], derive: 34, vent: 7, muet: 1 } : { i: 2, tl: 0.7, vise: [58, YT], part: [80, YT + 22], derive: 40, vent: 7, doigt: [70, 50] }); },
    secondes(g, s) { const u = s % 2.8, f = (u - 0.3) / 0.25, k = passe(u, 0.6, 0.85); tirC(g, "crete", { s, res: scelle(1, 3), manque: f >= 0.3 ? [99, 60] : 0 }); if (f >= 1) { rond(g, 80, YT, 14, null, R, 3); jetonC(g, false); } const e = 1 + 0.14 * Math.sin(Math.PI * k); rond(g, 40, 98, 15 * e, "#ECE8F6", N, 2.6); ligne(g, [[40, 80], [40, 77]], N, 5); for (let i = 0; i < 12; i++) { const a = i * 0.5236; ligne(g, [[40 + Math.cos(a) * 11.4, 98 + Math.sin(a) * 11.4], [40 + Math.cos(a) * 13, 98 + Math.sin(a) * 13]], N, 1); } const a = -1.57 + 2.6 * k + s * 0.2; if (k > 0) { g.fillStyle = "rgba(236,119,57,.6)"; g.beginPath(); g.moveTo(40, 98); g.arc(40, 98, 11, a - 2.6 * k, a); g.fill(); } ligne(g, [[40, 98], [40 + 10 * Math.cos(a), 98 + 10 * Math.sin(a)]], R, 2.2); if (k > 0) etiquette(g, "+5 s", 96, 100, 19 * mel(0.6, 1, k), "#FF9A5A"); },
    pioche(g, s) { const u = s % 3, k = passe(u, 0.15, 0.7), f = (u - 0.72) / 0.24, X = 118; tirC(g, "neige", { s, res: scelle(0, 1, 3, 4, ...(f > 1 ? [2] : [])), tourne: [2, u - 0.96], manque: [98, 60], pale: passe(f, 1.5, 3), mire: [80, YT, f > 0 ? VC : k > 0.98 ? VERT : "#8A8FA6", 0] }); if (k < 1 && k > 0) { g.strokeStyle = N; g.lineWidth = 6; g.beginPath(); g.arc(80, YT, 24, 0, 6.3); g.stroke(); g.strokeStyle = Y; g.lineWidth = 3.6; g.beginPath(); g.arc(80, YT, 24, -1.57, -1.57 + 6.283 * k); g.stroke(); } g.fillStyle = "rgba(38,7,109,.85)"; g.strokeStyle = C; g.lineWidth = 1.4; g.beginPath(); g.roundRect(X - 14, 88, 54, 24, 12); g.fill(); g.stroke(); for (let i = 0; i < 3; i++) if (i || k <= 0) balleC(g, X + i * 14, 100, 0.95, "#8FE3FF"); if (k > 0 && f <= 0) balleC(g, mel(X, 80, k), mel(100, YT + 40, k), 1.1, "#8FE3FF"); if (k > 0.2) ligne(g, [[X - 18, 98], [96, 92], [88, 88]], "#8FE3FF", 2.2, N); if (f > 1.1) jetonC(g, true); },
    relais(g, s) { const u = s % 3, w = passe(u, 0.1, 0.95), t = 1.12, z = u < t ? mel(15, 5.9, u / t) : 5.9 + 9 * Math.pow(u - t, 1.6), x = mel(-1.6, 0.35, w) - 1.9 * passe(u, 1.45, 2.1), zs = u < t ? z : 5.9 - 8 * (u - t); pisteC(g, "neige", s * 8, { monde: [[60, 0, () => 0], [zs + 0.3, 1.2, (px, py, k) => { g.fillStyle = "rgba(62,200,130,.55)"; g.strokeStyle = "#1E9A62"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(px - 0.35 * k, py, 1.35 * k, 0.32 * k, 0, 0, 6.3); g.fill(); g.stroke(); }], [z, 1.2, skieurC(g, Object.assign({}, MOI, { a: "#C2559A", phi: s * 7, force: u < t ? 0.2 : 1 }))], [HERO, x, skieurC(g, Object.assign({}, MOI, { phi: s * 6, pen: 0.12 * Math.sin(Math.PI * w) }))]] }); tapC(g, s, 0.6, 1, 80 + mel(-1.6, 0.35, w) * 12); const o = (u - t) / 0.6; if (o > 0 && o < 1) rond(g, 104, 62, 8 + 22 * o, null, "rgba(255,214,120," + (1 - o) + ")", 4); if (u > 1.05) jetonC(g, true); },
    dernier(g, s) {
      const u = s % 3.2, X = [32, 80, 128], part = [9, 0.65, 0.3], Q = [EUX(4), MOI, EUX(2)]; g.drawImage(fondC("nuit", 18, 1), 0, 0, 160, 120); X.forEach((x, i) => { caisson(g, LIEUX.nuit, x, 40, 0.145, scelle(...[0, 1, 2, 3, 4].filter(j => j < (i === 0 ? 2 + Math.min(1, u) : 5 * u / part[i]))), 8.4); });
      X.forEach((x, i) => { const v = u - part[i]; if (v < 0) tireur(g, x, 98, 36, Q[i], true); else { g.fillStyle = "rgba(62,155,118,.8)"; g.beginPath(); g.moveTo(x - 14, 102); g.lineTo(x - 11, 78); g.lineTo(x + 11, 78); g.lineTo(x + 14, 102); g.fill(); } }); X.forEach((x, i) => { const v = u - part[i]; if (v >= 0) { const px = x + 120 * v * v + 14 * v; if (px < 175) { profilC(g, px, 112, 1.5, s * 9, Q[i], 1); if (i === 1 && v > 0.15) jetonC(g, true, Math.min(140, px - 12), 72); } } }); if (u > 0.95) { g.fillStyle = "rgba(216,64,43,.34)"; g.beginPath(); g.roundRect(11, 60, 42, 52, 9); g.fill(); g.strokeStyle = R; g.lineWidth = 2.6; g.stroke(); jetonC(g, false, 32, 59); } },
    eclaircie(g, s) { const u = s % 3.2, vo = 1 - passe(u, 0.35, 0.7) + passe(u, 2.1, 2.8); essaiC(g, "brume", u, s, { i: 2, tl: 0.92, part: [84, YT + 5], voile: () => { for (let i = 0; i < 5; i++) { const x = ((i * 47 + s * 9) % 220) - 30, y = 26 + (i % 3) * 22, q = g.createRadialGradient(x, y, 3, x, y, 60); q.addColorStop(0, "rgba(226,231,238," + (0.15 + 0.8 * vo) + ")"); q.addColorStop(1, "rgba(226,231,238,0)"); g.fillStyle = q; g.fillRect(x - 60, y - 60, 120, 120); } g.fillStyle = "rgba(222,227,235," + 0.72 * vo + ")"; g.fillRect(0, 0, 160, 120); } }); if (u < 0.6) { rond(g, 22, 98, 12, "rgba(38,7,109,.86)", C, 1.4); ligne(g, [[18, 92], [18, 104]], C, 3.4); ligne(g, [[26, 92], [26, 104]], C, 3.4); } },
    redresser(g, s) { const u = s % 3.6, B1 = u > 1.8, q = u % 1.8, w = passe(q, 0.25, 1), x = B1 ? mel(0.2, -3.6, w * w) : mel(-0.6, 0.7, w); pisteC(g, "glace", s * (B1 ? 13 : 9), { courbe: 0.022, monde: [[HERO, x, (px, py, k) => { if (B1 && w > 0.15) for (let i = 0; i < 9; i++) { const v = (s * 2.2 + i * 0.31) % 1; rond(g, px + 0.4 * k + 24 * v + i % 3 * 3, py - 16 * v + (i % 4) * 2, 2 + 3 * v, "rgba(255,255,255," + (1 - v) + ")"); } skieur(g, px, py, k, Object.assign({}, MOI, B1 ? { sch: 1, pen: 0.55 * w } : { phi: s * 6, force: 0.7, pen: 0.2 })); }]] }); if (B1) bulleC(g, 80, 105); else tapC(g, q, 0.45, 1, 80); if (q > 0.8) jetonC(g, !B1); },
    serrer(g, s) { const u = s % 3, w = passe(u, 0.15, 0.9), x = mel(-1.2, 2.2, w); pisteC(g, "glace", s * 9, { courbe: 0.034, monde: [[HERO, x, skieurC(g, Object.assign({}, MOI, { phi: s * 6, pen: 0.2 }))]] }); g.strokeStyle = "#1E9A62"; g.lineWidth = 3; if (w < 0.6) flecheC(g, 112, 88, 142, 76, VERT, 3.4); rond(g, 27, 27, 23, "rgba(38,7,109,.9)", C, 1.6); rond(g, 27, 27, 15, null, "#FFFFFF", 10); rond(g, 27, 27, 11.6, null, "#1E9A62", 2.6); { const a = 3.4 + s * 1.7, q = mel(17.5, 11.6, w); rond(g, 27 + q * Math.cos(a), 27 + q * Math.sin(a), 3.8, Y, N, 1.6); } tapC(g, s, 0.6, 1, 80 + x * 10); if (u > 1) jetonC(g, true); },
    relire(g, s) { const u = s % 3.4, B1 = u > 1.7, q = u % 1.7, v = 7 * (B1 ? mel(-1, 1, passe(q, 0, 0.3)) : u < 0.3 && s > 1 ? mel(1, -1, passe(q, 0, 0.3)) : -1); essaiC(g, "soir", q, s, Object.assign({ tl: 0.8, vent: v, mat: 32, doigt: [38, 50] }, B1 ? { i: 3, vise: [XT(3) - 22, YT], part: [XT(3), YT + 20], derive: 40, deja: [2] } : { i: 2, vise: [102, YT], part: [80, YT + 20], derive: -40 })); },
    creux(g, s) { const u = s % 3, v = 8 * (1 - passe(u, 0.2, 0.7)) + 8 * passe(u, 2, 2.7); essaiC(g, "soir", u, s, { i: 2, tl: 0.88, vise: [80, YT], part: [80, YT + 12], vent: v, doigt: [48, 50] }); },
    podium(g, s) { const u = s % 3, saut = passe(u, 0.2, 0.55), j = u > 0.6 ? 3 * Math.abs(Math.sin((u - 0.6) * 5)) : 0; g.drawImage(fondC("nuit", 40, 1), 0, 0, 160, 120); lueur(g, 80, 44, 62, "255,214,120", 0.5 * saut); for (const [x, h, t, c, w] of [[36, 20, "2", "#C9C6DA", 40], [124, 14, "3", "#D08A52", 40], [80, 36, "1", Y, 44]]) { g.fillStyle = "rgba(20,14,70,.4)"; g.beginPath(); g.ellipse(x + 3, 110, w * 0.62, 5, 0, 0, 6.3); g.fill(); g.fillStyle = fonce(c, -0.3); g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.roundRect(x - w / 2, 110 - h, w, h, 3); g.fill(); g.stroke(); g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, 110 - h, w, 7, 3); g.fill(); g.stroke(); texte(g, t, x, 110 - h / 2 + 4, h > 30 ? 19 : 11, C); } skieur(g, 36, 91, 23, EUX(6, { phi: 1.5, force: 0.1 })); skieur(g, 124, 97, 23, EUX(3, { phi: 1.5, force: 0.1 })); skieur(g, 80, mel(108, 75, saut) - j - 12 * Math.sin(Math.PI * saut), 27.5, Object.assign({}, MOI, saut > 0.9 ? { joie: 1, phi: s * 5, force: 0.1 } : { phi: 1.5, force: 0.2 })); if (u > 0.8) jetonC(g, true); },
    quatre(g, s) { const u = s % 3.6, i0 = Math.min(3, Math.floor(u / 0.9)); g.drawImage(fondC("stade", 26, 1), 0, 0, 160, 120); ligne(g, [[8, 92], [152, 92]], "rgba(90,120,190,.5)", 13); ligne(g, [[8, 92], [152, 92]], "#FFFFFF", 10); [0, 1, 2, 3].forEach(i => { const x = 25 + i * 37, on = i === i0, fait = i < i0; g.globalAlpha = on || fait ? 1 : 0.62; if (on) { lueur(g, x, 72, 26, "255,214,120", 0.9); } if (i < 2) tireur(g, x, 86, 34, MOI, true); else tireur(g, x, 90, 26, MOI, false); g.globalAlpha = 1; if (fait) jetonC(g, true, x, 34); else etiquette(g, String(i + 1), x, 34, on ? 14 : 11, on ? Y : C); }); const v = u / 0.9 % 1; coeurC(g, 25 + i0 * 37, 104, 0.7 * (1 - passe(v, 0, 0.35)), s); if (i0 < 3 && v > 0.55) flecheC(g, 43 + i0 * 37, 104, 43 + i0 * 37 + 14 * passe(v, 0.55, 0.9), 104, O, 3); },
    arrivee(g, s) { const u = s % 3, z = u < 1 ? mel(17, 7.1, u) : 7.1 - 2.4 * Math.min(1, u - 1), gagne = u > 1; pisteC(g, "stade", s * 9, { monde: [[z, 0, (x, y, k) => { for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? N : C; g.fillRect(x + (-3.2 + i * 0.457) * k, y - 0.16 * k + j * 0.11 * k, 0.46 * k, 0.12 * k); } for (const c of [-3.3, 3.3]) { g.fillStyle = O; g.strokeStyle = N; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x + c * k - 0.2 * k, y - 3.1 * k, 0.4 * k, 3.1 * k, 2); g.fill(); g.stroke(); } g.fillStyle = N; g.beginPath(); g.roundRect(x - 3.5 * k, y - 3.5 * k, 7 * k, 0.8 * k, 3); g.fill(); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { g.fillStyle = C; g.fillRect(x + (-3.2 + i * 0.4) * k, y - 3.4 * k + j * 0.3 * k, 0.4 * k, 0.3 * k); } }], [6.9, 0, skieurC(g, Object.assign({}, MOI, gagne ? { joie: 1, phi: s * 5, force: 0.4 } : { phi: s * 7 }))], [4.9, -1.75, skieurC(g, EUX(0, { phi: s * 6 }))], [4.6, 1.75, skieurC(g, EUX(1, { phi: s * 6 + 1 }))]] }); if (gagne) { etiquette(g, "1er", 24, 20, 16, Y); jetonC(g, true); } },
  };
  // [titre, texte, dessin, texte à la souris et au clavier s'il diffère]
  const CARTES = [
    [["Touchez à deux pouces", "Gauche, droite : au doigt, quand l'anneau se ferme.", "patin", "Clic ou flèches, gauche, droite : quand l'anneau se ferme."], ["Attaquez, récupérez", "Orange : la côte, on attaque. Descente : tenez la bulle.", "alterne", "Orange : côte, on attaque. En descente, ne touchez à rien."], ["Sautez la bosse", "Touchez « SAUTE » au sommet : on s'envole.", "saut", "Clic (ou Espace) sur « SAUTE », au sommet : on s'envole."], ["Visez, cœur calme", "Posez, glissez, levez. Un raté : un tour de pénalité.", "viser", "Clic tenu, glissez, lâchez. Un raté : un tour de pénalité."]],
    [["Courez de profil", "Mêmes cibles. Elles montent, descendent : suivez-les.", "profil", "Mêmes cibles. Elles montent, descendent : suivez-les."], ["Suivez les numéros", "Les cinq dans l'ordre, sans raté : vous repartez lancé.", "ordre"]],
    [["Collez, puis doublez", "Derrière un dos, on se repose ; poussez pile, on passe.", "rein"], ["Prenez la cible d'or", "Elle brille un court instant. Touchée, elle efface un raté.", "or"]],
    [["Visez contre le vent", "Le fanion part à droite ? Visez un peu à gauche.", "vent"], ["Comptez vos ratés", "Pas de tour ici : 5 s de plus par cible manquée.", "secondes"]],
    [["Sprintez à la fin", "Dernière ligne droite : l'anneau va vite, suivez-le.", "sprint"], ["Gagnez le duel", "Vos cinq cibles avant le voisin : vous sortez devant.", "duel"]],
    [["Rechargez à la main", "Raté ? Trois balles de secours, une par une, plus lentes.", "pioche"], ["Frôlez l'équipier", "Au relais, passez tout près de lui : il repart.", "relais"]],
    [["Ne sortez pas dernier", "Le dernier à quitter chaque tir est éliminé.", "dernier"], ["Attrapez le bidon", "Hors de la trace, mais il refait les jambes.", "fiole"]],
    [["Attendez l'éclaircie", "Le brouillard cache les cibles : tirez quand il s'ouvre.", "eclaircie"], ["Tirez le cœur calme", "Plus le cœur ralentit, plus chaque cible vaut de points.", "calme"]],
    [["Patinez en virage", "En virage, touchez les cibles ; en boule, on dérape.", "redresser"], ["Serrez à droite", "Au tour de pénalité, c'est plus court à la corde.", "serrer"]],
    [["Relisez le fanion", "Le vent tourne : regardez avant chaque tir.", "relire"], ["Guettez l'accalmie", "Le fanion retombe ? Visez tout droit, et lâchez.", "creux"]],
    [["Visez la 1re marche", "Cette fois, seule la première brigade passe.", "podium"], ["Prenez le raccourci", "Suivez les cibles entre les piquets : c'est plus court.", "raccourci"]],
    [["Gardez du souffle", "Quatre tirs, quatre idées : calme, ordre, or, puis duel.", "quatre"], ["Franchissez en tête", "La vue change à chaque boucle. Seule la 1re place compte.", "arrivee"]],
  ];
  // Au-delà des courses dessinées, le circuit reprend une course : sa carte la plus parlante suffit.
  const regles = n => { const t = tour(n), L = CARTES[t.i], souris = !(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches); return (t.n < CARTES.length ? L : L.slice(0, 1)).map(([titre, texte, quoi, autre]) => ({ titre, texte: souris && autre || texte, dessin: (ctx, l, h, s) => DC[quoi](ctx, s) })); };

  // L'aide : un ou deux mots près du skieur, qui s'effacent pour de bon dès que le geste est fait une fois dans la partie.
  const CRIS = ["Allez !", "Hop hop !", "Tiens bon !", "Bien dosé !"];
  const AIDES = { piste: "Balancez le doigt, en rythme", schuss: "Descente : laissez glisser", virage: "Le doigt place les skis", calmer: "Tir proche : ralentissez", cote: "Côte : battez plus vite", sommet: "Sommet : relâchez", tenir: "Tenez !", lacher: "Vert : lâchez !" };
  // Trois couleurs, partout les mêmes, toujours doublées d'un signe : coche, tiret, croix.
  const HB = 62, ANG = 0.5, TROIS = ["#5CF0A0", "#FFB03A", "#FF5A3C"];
  const F = 380, Z0 = 4.3, HC = 2.35, HZ0 = 214, EX = 1.45, LOIN = 96, UP = 3.1;
  let PALIER = 0;   // gardé d'un niveau à l'autre : un appareil lent le reste
  function jouer(el, opt) {
    const { cv, ctx: ecran, liberer } = monter(el, H); let ctx = ecran; cv.style.touchAction = "none"; cv.style.outline = "none";
    const n = opt.niveau || 0, s = creer(n, opt.graine, opt.elan), T = s.T, L0 = LIEUX[T.lieu], mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), aides = opt.memoire ? opt.memoire.aidesBiathlon || (opt.memoire.aidesBiathlon = {}) : {}, son = (f, ...a) => { const Q = window.PharmacoBilan; if (Q && typeof Q[f] === "function") try { Q[f](...a); } catch (_) { } };
    cv.setAttribute("aria-label", "Biathlon : " + T.titre + ". " + T.objectif + ". Sur la piste, balancez le doigt ou la souris, ou battez les flèches gauche et droite, en rythme : plus la cadence est vive, plus on va vite et plus on se fatigue. En descente, laissez glisser. Au pas de tir, tenez pour bloquer la respiration, guidez l'anneau, relâchez pour tirer.");
    // La salle montre ses règles illustrées : jamais de fiche ici, les feux s'allument aussitôt ; le dernier attend le premier geste, douze secondes au plus.
    partir(s); let geste = false, attente = 0; const enAttente = () => !geste && s.phase === "feux" && s.minuteur < 0.12;
    if (typeof opt.espion === "function") opt.espion(s);
    const lum = L0.sol && L0.sol.x < 500 ? -1 : 1, moi = { a: s.equipier ? "#7A63C9" : "#5B43B8", b: Y, coiffe: "pompon", moi: 1, lum }, neige = !!(L0.flocons || T.neige);
    // Paliers d'allègement, sous 27 images par seconde : moins de pixels et des bandes de neige moins fines ; la taille à l'écran ne change pas. Le seuil reste sous les
    // 30 images d'un téléphone en économie d'énergie : là, alléger ne servirait qu'à brouiller l'image.
    let leger = PALIER; const FIN = [9, 1.9, 1.4, 1], finesse = () => { const m = Math.min(FIN[leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } };
    let AV = null, avT = -9, clos = false, arrete = false, minuterie = 0, direct = -1, tv = 0, camx = 0, pv = 0, sch = 0, pen = 0, voile = 1, fondu = 0, eclat = null, gloire = -9, camU = 0, ouvert = 0, retourne = [], battT = -9, lent = 0, dtM = 0.02, auClavier = false, quitte = -9, garni = {}, vueTir = 0, onde = -9, F = 380, Z0 = 4.3, HC = 2.35, vit = 0, roulis = 0, cris = [], choqueT = -9, photoT = -9, ancre = { x: 180, y: 380, r: 86 }, multVu = s.mult, multT = -9, multBas = -9, cinq = -9;
    const flocons = [], poudre = [], buee = [], h0 = hasard(3); for (let i = 0; i < 90; i++) flocons.push([h0() * 9 - 4.5, h0() * 4.6, 1 + h0() * 12, h0() * 6.3]);
    const FD = fond(T.lieu), TX = neiges(T.lieu), objets = P1 => garni[P1.nom] || (garni[P1.nom] = P1.anneau ? garnirAnneau() : garnir(P1, T.lieu, T.suite[s.L][1] === "c" || T.suite[s.L][1] === "d"));
    function garnirAnneau() { const Q = [], h = hasard(12); for (let z = -4; z < 330; z += 3) { Q.push([z, -4.1, "piquet", 0, 1], [z, 4.1, "piquet", 1, 1]); if (z % 9 === 2) Q.push([z, -5.4, "banderole", (z / 9 | 0) % 2 ? 7 : (z / 9 | 0) % 7, 0.75]); if (z % 21 === 8) Q.push([z, 5, "meeple", 8, 0.95]); if (z % 21 === 17) Q.push([z, -4.9, "meeple", z % 8, 0.9]); if (h() < 0.7) Q.push([z, -8 - h() * 9, L0.serac ? "serac" : "sapin", Math.floor(h() * 6), 0.7 + h() * 0.4]); if (h() < 0.35) Q.push([z, 7 + h() * 8, L0.serac ? "serac" : "sapin", Math.floor(h() * 6), 0.6 + h() * 0.4]); } return Q; }
    piste(T.suite[0][0]);
    // Ce qui change peu est gardé peint : nom, son état (repeint quand il change), son cadre, son dessin aux mêmes coordonnées ; X, Y : où le poser, si ce n'est pas à sa place.
    const GAR = {}; function garde(nom, etat, x, y, w, h, f, X = x, Y1 = y, pose1) {
      const e = cv.width / W; let c = GAR[nom]; if (!c || c.e !== e) c = GAR[nom] = { c: toile(w * e, h * e), e, etat: null }; if (c.etat !== etat) { const g = c.c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.c.width, c.c.height); g.setTransform(e, 0, 0, e, -x * e, -y * e); g.globalAlpha = 1; ctx = g; try { f(); } finally { ctx = ecran; } c.etat = etat; } if (pose1 !== 0) ecran.drawImage(c.c, X, Y1, c.c.width / e, c.c.height / e); return c.c;
    }

    /* --- La projection de la piste : cap et altitude s'accumulent depuis le skieur, les tranches se peignent du fond vers nous --- */
    const TR = []; let dv = 0, Tv = null, HZ = HZ0, pxv = 0, vp = false; const profil = () => !s.vir;
    function projeter() {
      Tv = ici(s); dv = dIci(s); const cap0 = lire(Tv, Tv.cap, dv + 1), alt0 = lire(Tv, Tv.alt, dv), but = lire(Tv, Tv.p, dv + 3); pv += (but - pv) * 0.06; HZ = HZ0 + F * pv * EX * 0.7;
      TR.length = 0; let X = 0, zp = 0; const deb = dv - Z0; let m = Math.ceil(deb + 1.02), prem = true; const pt = (S, z) => { const an = borne(lire(Tv, Tv.cap, S) - cap0, -1.1, 1.1); X += Math.sin(an) * (z - zp) * 1.4; zp = z; const y = (lire(Tv, Tv.alt, S) - alt0) * EX - HC - pv * EX * 0.7 * (z - Z0), k = F / z; TR.push({ S, z, k, x: X, y, sx: 180 + (X - camx) * k, sy: HZ0 - y * k }); };
      // Recalage : le skieur est au droit de la caméra.
      X = 0; zp = 1.02; pt(deb + 1.02, 1.02); for (; m - deb < LOIN; m += leger > 1 ? m - deb < 15 ? 1 : m - deb < 34 ? 2 : 4 : m - deb < 34 ? 1 : 2) pt(m, m - deb); let i = 0; while (i < TR.length - 1 && TR[i + 1].z < Z0) i++; const a = TR[i], b = TR[i + 1], dx = mel(a.x, b.x, (Z0 - a.z) / (b.z - a.z)); for (const q of TR) { q.x -= dx; q.sx = 180 + (q.x - camx) * q.k - (q.sy - 430) * roulis; }
    }
    // Un point de la piste : mètre S, écart x, hauteur e ; rend [x, y, échelle, profondeur] à l'écran.
    function P3(S, x, e) { if (vp) return PP(S, x, e); const z = S - dv + Z0; if (z < 1.3 || z > LOIN) return null; let i = 0; while (i < TR.length - 2 && TR[i + 1].S < S) i++; const a = TR[i], b = TR[i + 1], u = borne((S - a.S) / (b.S - a.S), -1.5, 1.5), X = mel(a.x, b.x, u), Yy = mel(a.y, b.y, u), k = F / z; const y0 = HZ0 - Yy * k; return [180 + (X + x - camx) * k - (y0 - (e || 0) * k - 430) * roulis, y0 - (e || 0) * k, k, z]; }
    const voileDe = z => 1 - Math.exp(-Math.max(0, z - 5) * L0.brume[3]);
    // La nuit, chaque projecteur éclaire son bout de piste.
    const clarte = S => { if (!L0.lampes) return 1; const u = ((S - 4) % 18 + 18) % 18, e = Math.min(u, 18 - u) / 9; return 1 - 0.62 * e * e; };
    function lointain() {
      const cap = Tv.anneau ? lire(Tv, Tv.cap, dv) : lire(Tv, Tv.cap, dv + 1), px = (cap - (vp ? 1.55 - ANG : 0)) * F * 0.92, gl = vp ? s.stats.metres * 1.1 : 0, tuile = (img, dy, h, f) => { const o = LP / 2 - 180 + px * f + (f > 1 ? gl : 0); let m = Math.floor(o / LP); pxv = px; for (; m * LP < o + W; m++) { const x = m * LP - o; if (((m % 2) + 2) % 2) { ctx.save(); ctx.translate(x + LP, 0); ctx.scale(-1, 1); ctx.drawImage(img, 0, dy, LP, h); ctx.restore(); } else ctx.drawImage(img, x, dy, LP, h); } };
      ctx.fillStyle = rgb([L0.ciel[L0.ciel.length - 1][1], L0.ciel[L0.ciel.length - 1][2], L0.ciel[L0.ciel.length - 1][3]]); ctx.fillRect(0, HB, W, 200); tuile(FD.c, HZ - HP + 4, HP + SP, 1); tuile(FD.f, HZ - 76, 110, 1.05);
      ctx.fillStyle = rgb(L0.brume); ctx.fillRect(0, HZ + 30, W, H - HZ - 30);
    }
    function sol() {
      const pasR = [1.6, 2, 2.2, 2.5][leger], glace = T.glace, b = L0.brume, Q = objets(Tv); let iq = Q.length - 1; const deb = dv - Z0;
      while (iq >= 0 && Q[iq][0] > deb + LOIN - 2) iq--;
      const spe = spectre(), riv = Tv.anneau ? [] : visibles(), bords = []; let ir = 0, peint = false;
      for (let i = TR.length - 2; i >= 0; i--) {
        const p = TR[i], q = TR[i + 1], y1 = q.sy, y2 = p.sy;
        if (y2 > y1 + 0.05 && y1 < H) {
          // Le bord, puis la piste damée, ligne par ligne, chacune prise à sa place dans la texture.
          const mi = p.z > 26 ? 2 : p.z > 9 ? 1 : 0, tb = p.z > 30 ? TX.bord.p : TX.bord.c, fb = p.z > 30 ? 4 : 1, tp = mi === 2 ? TX.piste.p2 : mi ? TX.piste.p : TX.piste.c, fp = mi === 2 ? 16 : mi ? 4 : 1, hy = Math.min(H, y2) - Math.max(56, y1), nl = Math.max(1, Math.ceil(hy / pasR)), ht = hy / nl;
          for (let j = 0; j < nl; j++) {
            const y = Math.max(56, y1) + j * ht, u = borne((y + ht / 2 - y1) / (y2 - y1), 0, 1), iz = mel(1 / q.z, 1 / p.z, u), z = 1 / iz, S = deb + z, k = F * iz, cx = 180 + (mel(q.x, p.x, borne((q.z - z) / (q.z - p.z), 0, 1)) - camx) * k, v = ((S % LT) + LT) % LT;
            const lb = PB * k, vb = v * TX.bord.ppz / fb, hb = Math.max(1, Math.min(6, ht / k * TX.bord.ppz / fb)); const lp = PT * k, plein = cx - lp / 2 <= 0 && cx + lp / 2 >= W; if (!plein && (cx - lb / 2 > 0 || cx + lb / 2 < W)) { ctx.fillStyle = rgb(melR(L0.ombre, L0.clair, 0.72)); ctx.fillRect(0, y, W, ht + 0.7); }
            if (!plein) ctx.drawImage(tb, 0, vb, tb.width, hb, cx - lb / 2, y, lb, ht + 0.7); ctx.drawImage(tp, 0, v * TX.piste.ppz / fp, tp.width, Math.max(1, ht / k * TX.piste.ppz / fp), cx - lp / 2, y, lp, ht + 0.7);
          }
          // La pente prend ou perd la lumière ; la brume gagne avec la distance ; la nuit tombe entre deux projecteurs.
          const pe = lire(Tv, Tv.p, p.S), om = borne(0.02 - pe * (L0.contre ? -1.6 : 1.5), 0, 0.3), y0 = Math.max(56, y1), hh = Math.min(H, y2) - y0; if (om > 0.02 && !L0.gris) { ctx.fillStyle = rgb(L0.ombre, om); ctx.fillRect(0, y0, W, hh); }
          trace(p, q);
          if (L0.lampes) { const nuit = S => "rgba(10,8,52," + (0.74 * (1 - clarte(S)) + 0.1) + ")"; ctx.fillStyle = nuit(p.S); if (hh > 5) { const g = ctx.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, nuit(q.S)); g.addColorStop(1, nuit(p.S)); ctx.fillStyle = g; } ctx.fillRect(0, y0, W, hh); }
          const vo = voileDe(p.z); if (vo > 0.01) { ctx.fillStyle = rgb(b, vo); ctx.fillRect(0, y0, W, hh); }
          bords.push([p, q, vo]);
        }
        if (bords.length > 2) bordure(...bords.shift());
        while (iq >= 0 && Q[iq][0] >= p.S) { const o = Q[iq--]; if (o[0] - deb > 1.7) objet(o); }
        reperesSol(p.S, q.S);
        while (ir < riv.length && riv[ir].S - 1 >= p.S) riv[ir++].peindre();
        if (spe && !spe.fait && spe[0] >= p.S) { spe.fait = 1; const o = P3(spe[0], spe[1], 0); if (o && o[3] > 3.4) skieur(ctx, o[0], o[1], o[2], Object.assign({}, PALE, { phi: tv * 4.6, alpha: 0.42, sch: lire(Tv, Tv.p, spe[0]) < -0.04 ? 1 : 0 })), nommeR(o); } if (!peint && p.z <= Z0 - 1.1) { peint = true; heros(); }
      }
    }
    // Des cristaux pris dans la lumière, fixes sur la neige : ils défilent avec elle et s'allument doucement, chacun à son tour.
    function cristaux() {
      if (!L0.sol || leger > 1) return; ctx.fillStyle = "#FFFFFF"; for (let i = Math.ceil(dv - 2); i < dv + 17; i++) { const h = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, g = Math.abs(Math.sin(i * 78.233) * 12543.1) % 1, q = P3(i + h * 0.8, (g - 0.5) * 7.4, 0.02); if (!q || q[3] < 2.4 || q[1] > H - 4) continue; const a = calme ? 0.6 : 0.5 + 0.5 * Math.sin(tv * 1.7 + i * 2.4), r = Math.min(6.5, 0.055 * q[2]) * (0.35 + 0.65 * a); ctx.globalAlpha = 0.9 * a; ctx.beginPath(); ctx.moveTo(q[0], q[1] - r); ctx.lineTo(q[0] + r * 0.2, q[1] - r * 0.2); ctx.lineTo(q[0] + r, q[1]); ctx.lineTo(q[0] + r * 0.2, q[1] + r * 0.2); ctx.lineTo(q[0], q[1] + r); ctx.lineTo(q[0] - r * 0.2, q[1] + r * 0.2); ctx.lineTo(q[0] - r, q[1]); ctx.lineTo(q[0] - r * 0.2, q[1] - r * 0.2); ctx.fill(); } ctx.globalAlpha = 1;
    }
    // La neige que les carres soulèvent : des bouffées légères, éclairées par-dessus, et des grains qui retombent.
    let BOUF = null; function neigeSoulevee() {
      if (!poudre.length) return; if (!BOUF) { BOUF = toile(48, 48); const g = BOUF.getContext("2d"); let d = g.createRadialGradient(26, 28, 2, 24, 24, 23); d.addColorStop(0, rgb(melR(L0.ombre, L0.clair, 0.55), 0.75)); d.addColorStop(0.55, rgb(melR(L0.ombre, L0.clair, 0.6), 0.34)); d.addColorStop(1, rgb(L0.ombre, 0)); g.fillStyle = d; g.fillRect(0, 0, 48, 48); d = g.createRadialGradient(20, 17, 1, 21, 19, 17); d.addColorStop(0, "rgba(255,255,255,.95)"); d.addColorStop(0.5, rgb(L0.clair, 0.5)); d.addColorStop(1, rgb(L0.clair, 0)); g.fillStyle = d; g.fillRect(0, 0, 48, 48); }
      for (const f of poudre) { const p = P3(dv + f.z, f.x, f.y); if (!p || p[3] < 2.4) continue; const a = 1 - f.t / f.vie; if (f.g) { ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = "#FFFFFF"; const e = 0.03 * p[2] * f.r; ctx.fillRect(p[0] - e / 2, p[1] - e / 2, e, e); } else { const e = Math.min(64, (0.2 + f.t * 0.75) * p[2] * f.r); ctx.globalAlpha = Math.min(1, a * 1.15); ctx.drawImage(BOUF, p[0] - e / 2, p[1] - e / 2, e, e); } } ctx.globalAlpha = 1;
    }
    // La trace polie : un ruban de glace claire entre deux filets verts ; dedans, elle s'illumine.
    function trace(p, q) {
      const a = lire(Tv, Tv.tr, p.S), b = lire(Tv, Tv.tr, q.S), l = REG.largeT * 0.8; if (!Tv.anneau && (p.S > Tv.L - 5 || p.S < 1)) return; const lo = 1 - 0.75 * p.z / LOIN, dans = s.dansTrace && p.z < 16;
      const x = (r, t, e) => r.sx + (t + e) * r.k, ruban = (e0, e1, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x(q, b, e0), q.sy); ctx.lineTo(x(q, b, e1), q.sy); ctx.lineTo(x(p, a, e1), p.sy); ctx.lineTo(x(p, a, e0), p.sy); ctx.fill(); };
      ruban(-l, l, dans ? "rgba(120,236,206," + 0.36 * lo + ")" : L0.soir ? "rgba(170,226,226," + 0.3 * lo + ")" : "rgba(126,214,232," + 0.34 * lo + ")"); if (leger < 3) ruban(-l * 0.2, l * 0.42, "rgba(255,255,255," + lo * (0.34 + 0.2 * Math.sin(p.S * 0.7)) + ")"); const f = 0.022 + 0.0014 * p.z; for (const c of [-1, 1]) ruban(c * l - f, c * l + f, "rgba(22,196,120," + (dans ? 0.98 : 0.8) * lo + ")");
    }
    // Les bourrelets de neige de chaque côté, éclairés d'un bord et ombrés de l'autre.
    function bordure(p, q, vo) {
      if (p.z > 60) return; const nu = L0.lampes ? 0.74 * (1 - clarte(p.S)) + 0.1 : 0; for (const c of [-1, 1]) for (const [x0, x1, e0, e1, t] of [[3.5, 3.9, 0, 0.34, c === lum ? 0.25 : 1], [3.9, 4.6, 0.34, 0, c === lum ? 1 : 0.35]]) { ctx.fillStyle = rgb(melR(melR(melR(L0.ombre, L0.clair, t), [10, 8, 52], nu), L0.brume, vo)); ctx.beginPath(); ctx.moveTo(p.sx + c * x0 * p.k, p.sy - e0 * p.k + 0.4); ctx.lineTo(p.sx + c * x1 * p.k, p.sy - e1 * p.k + 0.4); ctx.lineTo(q.sx + c * x1 * q.k, q.sy - e1 * q.k); ctx.lineTo(q.sx + c * x0 * q.k, q.sy - e0 * q.k); ctx.fill(); }
      if (!Tv.anneau && Math.floor(p.S / 5) !== Math.floor(q.S / 5)) for (const c of [-1, 1]) { const x = p.sx + c * 4.05 * p.k, y = p.sy - 0.3 * p.k; ctx.fillStyle = c > 0 ? R : "#2B6FD0"; ctx.fillRect(x - 0.03 * p.k, y - 1 * p.k, Math.max(1, 0.06 * p.k), p.k); ctx.fillStyle = C; ctx.fillRect(x - 0.03 * p.k, y - 0.8 * p.k, Math.max(1, 0.06 * p.k), 0.16 * p.k); }
    }
    function objet([S, x, quoi, v, e]) {
      const q = P3(S, x, -0.05); if (!q) return; const k = q[2] * e, vo = voileDe(q[3]) * 0.92; const la = (quoi === "tribune" ? 6.2 : quoi === "lampe" ? 8.6 : quoi === "chalet" ? 3.7 : 2.7) * k + 4; if (q[0] < -la || q[0] > W + la || vo > 0.97) return;
      if (quoi === "piquet") { ctx.fillStyle = v ? R : "#2B6FD0"; ctx.fillRect(q[0] - 0.05 * k, q[1] - 1.3 * k, 0.1 * k, 1.3 * k); ctx.fillStyle = C; ctx.fillRect(q[0] - 0.05 * k, q[1] - 1 * k, 0.1 * k, 0.3 * k); return; }
      if (quoi === "meeple" && q[3] < 15 && q[3] > 5 && Math.floor(S * 7) % 4 === 0) cris.push([q[0], q[1] - 2.15 * k, CRIS[Math.floor(S * 3) % CRIS.length]]); const im = sprite(quoi, v, T.lieu), saute = quoi === "meeple" && !calme ? Math.abs(Math.sin(tv * 5 + S)) * 0.12 : 0, w = im.l * k, h = im.h * k; ctx.globalAlpha = Math.min(1 - vo, q[3] < 3.4 ? borne((q[3] - 1.6) / 1.8, 0, 1) : 1); ctx.drawImage(im.c, q[0] - w / 2, q[1] - h - saute * k, w, h); ctx.globalAlpha = 1;
      if (quoi === "lampe") { const y = q[1] - 6.4 * k; ctx.save(); ctx.globalCompositeOperation = "lighter"; const g = ctx.createLinearGradient(q[0], y, q[0] - Math.sign(x) * 4 * k, q[1]); g.addColorStop(0, "rgba(255,244,206," + 0.34 * (1 - vo) + ")"); g.addColorStop(1, "rgba(255,244,206,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(q[0] - 0.7 * k, y); ctx.lineTo(q[0] + 0.7 * k, y); ctx.lineTo(q[0] - Math.sign(x) * 1 * k + 1.5 * k, q[1]); ctx.lineTo(q[0] - Math.sign(x) * 8.4 * k, q[1]); ctx.fill(); lueur(ctx, q[0], y, 2.6 * k, "255,246,214", 0.5 * (1 - vo)); ctx.restore(); }
    }
    // Les portiques, le pas de tir et ses occupants, la zone de relais, la ligne.
    function portique(S, t, c1, c2, damier) {
      const g = P3(S, -4.3, 0), d = P3(S, 4.3, 0); if (!g || !d) return; const k = g[2], vo = 1 - voileDe(g[3]) * 0.8, y = g[1], ht = 3.7 * k, e = 0.5 * k; ctx.globalAlpha = vo * (g[3] < 5 ? borne((g[3] - 2) / 3, 0, 1) : 1);
      if (damier) for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { const a = P3(S + j * 0.5, -4 + i * 0.5, 0.01), b = P3(S + j * 0.5 + 0.5, -4 + i * 0.5, 0.01); if (!a || !b) continue; ctx.fillStyle = (i + j) % 2 ? N : C; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + 0.5 * a[2], a[1]); ctx.lineTo(b[0] + 0.5 * b[2], b[1]); ctx.lineTo(b[0], b[1]); ctx.fill(); }
      for (const x of [g[0], d[0]]) { const q = ctx.createLinearGradient(x - e / 2, 0, x + e / 2, 0); q.addColorStop(0, fonce(c1, lum < 0 ? 0.3 : -0.4)); q.addColorStop(1, fonce(c1, lum < 0 ? -0.4 : 0.3)); ctx.fillStyle = q; ctx.strokeStyle = N; ctx.lineWidth = Math.max(1, 0.05 * k); ctx.beginPath(); ctx.roundRect(x - e / 2, y - ht, e, ht, e * 0.3); ctx.fill(); ctx.stroke(); }
      const q = ctx.createLinearGradient(0, y - ht - 0.2 * k, 0, y - ht + 1 * k); q.addColorStop(0, fonce(c1, 0.25)); q.addColorStop(1, fonce(c1, -0.3)); ctx.fillStyle = q; ctx.beginPath(); ctx.roundRect(g[0] - e, y - ht - 0.2 * k, d[0] - g[0] + 2 * e, 1.15 * k, 0.25 * k); ctx.fill(); ctx.stroke(); texte(ctx, t, (g[0] + d[0]) / 2, y - ht + 0.4 * k, 0.72 * k, c2); ctx.fillStyle = rgb(L0.clair); ctx.beginPath(); ctx.roundRect(g[0] - e, y - ht - 0.36 * k, d[0] - g[0] + 2 * e, 0.24 * k, 0.12 * k); ctx.fill(); ctx.globalAlpha = 1;
    }
    function reperesSol(a, b) {
      const dans = z => z >= a && z < b, fin = Tv.anneau ? "" : T.suite[s.L][1]; if (Tv.anneau) { if (dans(REG.anneau * Math.ceil((s.dA + 0.1) / REG.anneau) % 200)) portique(REG.anneau * Math.ceil((s.dA + 0.1) / REG.anneau) % 200, "PÉNALITÉ", R, C); return; }
      if (s.L === 0 && dans(1.5)) portique(1.5, "DÉPART", G, C); if (fin === "a" && dans(Tv.L)) portique(Tv.L, "ARRIVÉE", Y, N, 1);
      if (fin === "r" && dans(Tv.L)) { portique(Tv.L + 1, "RELAIS", "#7A63C9", C); equipier(Tv.L); }
      if ((fin === "c" || fin === "d") && dans(Tv.L + 1)) portique(Tv.L + 1, fin === "c" ? "TIR COUCHÉ" : "TIR DEBOUT", "#2B2270", Y);
      if ((fin === "c" || fin === "d") && dans(Tv.L + 24)) butte(Tv.L + 24); if ((fin === "c" || fin === "d") && dans(Tv.L + 3)) for (const r of enCourse(s)) { const q = vuRival(s, r); if (q.etat === "tir" && q.L === s.L) { const c = couloirDe(r), p = P3(Tv.L + 3, c * 2.1, 0); if (p) tireur(ctx, p[0], p[1], p[2], Object.assign({ lum }, r), fin === "c"); } }
      for (const m of [50, 25]) if (fin !== "a" && fin !== "r" && dans(Tv.L - m)) panneau(Tv.L - m, "TIR " + m + " M"); if (fin === "r" && dans(Tv.L - 25)) panneau(Tv.L - 25, "RELAIS 25 M"); if (fin === "a" && dans(Tv.L - 50)) panneau(Tv.L - 50, "50 M");
    }
    const couloirDe = r => [1, -1, 2, -2, 3, -3, 4][(r.i - 1) % 7] || 1;
    function panneau(S, t) { const q = P3(S, vp ? -4.9 : 4.9, 0); if (!q) return; const k = q[2]; ctx.globalAlpha = 1 - voileDe(q[3]) * 0.8; ctx.fillStyle = N; ctx.fillRect(q[0] - 0.05 * k, q[1] - 1.6 * k, 0.1 * k, 1.6 * k); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = Math.max(1, 0.05 * k); ctx.beginPath(); ctx.roundRect(q[0] - 1 * k, q[1] - 2.2 * k, 2 * k, 0.75 * k, 0.1 * k); ctx.fill(); ctx.stroke(); texte(ctx, t, q[0], q[1] - 1.81 * k, 0.4 * k, N); ctx.globalAlpha = 1; }
    function butte(S) { const g = P3(S, -12, 0), d = P3(S, 12, 0); if (!g || !d) return; const k = g[2]; ctx.globalAlpha = 1 - voileDe(g[3]) * 0.7; const q = ctx.createLinearGradient(0, g[1] - 3 * k, 0, g[1]); q.addColorStop(0, rgb(L0.clair)); q.addColorStop(1, rgb(L0.ombre)); ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(g[0] - 2 * k, g[1]); ctx.quadraticCurveTo(g[0], g[1] - 3.4 * k, g[0] + 4 * k, g[1] - 2.9 * k); ctx.lineTo(d[0] - 4 * k, g[1] - 2.9 * k); ctx.quadraticCurveTo(d[0], g[1] - 3.4 * k, d[0] + 2 * k, g[1]); ctx.fill(); for (let c = -3; c < 4; c++) { const x = (g[0] + d[0]) / 2 + c * 2.9 * k; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 1.2 * k, g[1] - 1.5 * k, 2.4 * k, 0.75 * k, 0.1 * k); ctx.fill(); ctx.fillStyle = C; ctx.fillRect(x - 1.1 * k, g[1] - 1.42 * k, 2.2 * k, 0.58 * k); for (let i = 0; i < 5; i++) { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x + (i - 2) * 0.42 * k, g[1] - 1.13 * k, 0.15 * k, 0, 6.3); ctx.fill(); } } ctx.globalAlpha = 1; }
    function equipier(S) { const q = P3(S - 0.4, 1.2, 0); if (!q) return; const a = P3(S - 9, 1.2 - REG.zoneRelais, 0.01), b = P3(S - 9, 1.2 + REG.zoneRelais, 0.01), c = P3(S, 1.2 + REG.zoneRelais, 0.01), d = P3(S, 1.2 - REG.zoneRelais, 0.01); if (a && c) { ctx.fillStyle = "rgba(62,155,118,.4)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); } skieur(ctx, q[0], q[1], q[2], Object.assign({}, moi, { a: "#7A63C9", phi: tv * 3, force: 0.3 })); }
    // Les adversaires présents sur ce bout de piste, du plus loin au plus proche.
    function visibles() {
      const L = [], E = []; for (const r of s.riv) { const q = vuRival(s, r); if (q.L !== s.L || q.etat !== "ski" && q.etat !== "attend" && q.etat !== "fini") continue; const S = q.etat === "fini" ? 1e6 : q.d, z = S - dv + Z0; if (z < 1.8 || z > LOIN - 4) continue; if (s.phase === "fiche" || s.phase === "feux") { if (T.genre === "sprint" || T.genre === "individuel") continue; }
        r.xv = r.xv === undefined ? xRival(s, r, Tv, S) : mel(r.xv, xRival(s, r, Tv, S), 0.12); L.push({ S, peindre: () => adversaire(r, S, q) }); E.push([S, r]); }
      // Les noms : les plus proches d'abord, sans se chevaucher.
      const pl0 = []; for (const [S, r] of E.sort((a, b) => a[0] - b[0])) { const p = P3(S, r.xv, 1.9); r.nommer = !!p && p[3] > 5.6 && p[3] < 34 && pl0.length < 3 && pl0.every(o => Math.abs(o[0] - p[0]) > 62 || Math.abs(o[1] - p[1]) > 15); if (r.nommer) pl0.push(p); }
      return L.sort((a, b) => b.S - a.S);
    }
    // Les adversaires viennent d'images gardées : douze phases du pas, quelques tailles, redressées selon la pente ou le virage (an).
    let nImage = 0, dtI = 1 / 60, POSES = {}, nPoses = 0; function silhouette(r, p, al, an, o, peindre) {
      const k = p[2], e = cv.width / W; if (k * e > 210) return null; const pa = leger ? 0.5 : 0.36, b = Math.max(0, Math.ceil(Math.log(k / 8) / pa)), k0 = 8 * Math.exp(pa * b), ph = ((Math.round(o.phi / 0.5236) % 12) + 12) % 12, bas = o.sch > 0.5 ? 1 : 0, cle = r.i + "/" + r.nom + "/" + (vp ? 1 : 0) + b + (leger ? "l" : "") + "/" + ph + bas; let q = POSES[cle];
      if (!q) { if (nPoses++ > 260) { POSES = {}; nPoses = 1; } const x = (vp ? 1.5 : 0.98) * k0, h = 2.3 * k0, c = toile((x + (vp ? 1.32 : 0.98) * k0) * e, (h + (vp ? 0.6 : 0.45) * k0) * e), g = c.getContext("2d"); g.setTransform(e, 0, 0, e, x * e, h * e); const u = k0 / k; q = POSES[cle] = { c, x, h, an, t: peindre(g, k0, u, Object.assign({}, o, { phi: ph * 0.5236, sch: bas })) }; }
      const z = k / k0, d = an - q.an, l = q.c.width / e * z, ht = q.c.height / e * z; ctx.globalAlpha = al; if (Math.abs(d) > 0.02) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(d); ctx.drawImage(q.c, -q.x * z, -q.h * z, l, ht); ctx.restore(); } else ctx.drawImage(q.c, p[0] - q.x * z, p[1] - q.h * z, l, ht); ctx.globalAlpha = 1; return [p[0] + q.t[0] * z, p[1] + q.t[1] * z];
    }
    function adversaire(r, S, q) {
      const p = P3(S, r.xv, 0); if (!p) return; const pe = lire(Tv, Tv.p, S), vo = voileDe(p[3]), v = 1 / Math.max(0.05, (q.v || 0.12) * r.f); r.phi = (r.phi || r.i) + (calme ? 1.8 : 5.4) * dtI * (pe > 0.03 ? 1.2 : 1); r.sv = mel(r.sv || 0, pe < -0.04 ? 1 : 0, 0.08);
      if (p[3] < Z0 - 2) return; const al = Math.min(r.lievre ? 0.62 : 1, 1 - vo * 0.85, borne((p[3] - Z0 + 1.1) / 1, 0, 1)), o = { phi: r.phi, sch: r.sv, a: r.a, b: r.b, coiffe: r.coiffe, lum, fant: r.lievre, pen: borne(lire(Tv, Tv.k, S) * 4, -0.2, 0.2) }, t = silhouette(r, p, al, o.pen, o, (g, k0, u, o1) => skieur(g, 0, 0, k0, o1)) || skieur(ctx, p[0], p[1], p[2], Object.assign(o, { alpha: al }));
      if (r.nommer) { const c = 10, y = t[1] - p[2] * 0.42 - 6; ctx.font = "800 " + c + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(r.nom).width + 12; ctx.fillStyle = r.lievre ? "rgba(30,120,80,.85)" : s.abri === r ? "rgba(20,120,170,.95)" : "rgba(38,7,109,.78)"; ctx.beginPath(); ctx.roundRect(t[0] - l / 2, y - 7, l, 14, 7); ctx.fill(); texte(ctx, r.nom, t[0], y + 0.5, c, C); }
    }
    function heros() {
      const sw = balance(), q0 = P3(dv, s.x, 0), q = P3(dv, s.x + sw * 0.26, 0); if (!q) return;
      moi.a = s.equipier ? "#7A63C9" : "#5B43B8"; repere(q0, q0[2]); const ch = s.choc > 0 ? Math.sin(Math.min(1, (REG.chute - s.choc) * 3) * 1.57) * 1.35 * Math.sign(s.x || 1) : 0; 
      const t = skieur(ctx, q[0], q[1], q[2], Object.assign({}, moi, { eco: leger > 1, phi: s.phase === "ski" ? s.phi : 1.6 + tv, force: s.phase === "ski" ? s.choc > 0 ? 0.4 : mel(0.45, 1, borne((s.a || 0) * 1.4, 0, 1)) : 0.15, sch, pen: pen + ch + sw * 0.13 + trebuche(), sansArme: s.phase === "pose" && s.minuteur < 0.62, sansBaton: s.phase === "pose", joie: clos && s.reussi })); installer(q, q[2]); vapeur(t); ancre = { x: q[0], y: q[1] - q[2] * 0.86, r: q[2] * 0.98 };
    }
    function installer(q, k) {
      if (s.phase !== "pose") return 0; const u = 1 - s.minuteur / REG.pose, b = doux(u / 0.3), a = doux((u - 0.25) / 0.45); for (const c of [-1, 1]) { const x = q[0] + c * (vp ? 0.55 : 0.8) * k, y = q[1] - (1 - b) * 0.5 * k; ligne(ctx, [[x, y], [x + c * 0.04 * k, y - 1.25 * k]], "#DADDEB", Math.max(1.5, 0.045 * k), N); rond(ctx, x, y - 0.1 * k, 0.07 * k, N); rond(ctx, x + c * 0.04 * k, y - 1.25 * k, 0.05 * k, Y, N, 1); }
      if (a > 0) { const an = mel(-0.45, vp ? 1.35 : 0.25, a), x = q[0] + mel(-0.05, 0.28, a) * k, y = q[1] - mel(1.25, 1.05, a) * k, co = Math.sin(an), si = -Math.cos(an); ligne(ctx, [[x - co * 0.42 * k, y - si * 0.42 * k], [x, y]], "#5B43B8", 0.13 * k, NOIR); ligne(ctx, [[x, y], [x + co * 0.72 * k, y + si * 0.72 * k]], "#565B70", 0.06 * k, NOIR); } return u;
    }
    // De -1 à 1 : le poids du corps, qui passe d'un ski sur l'autre à chaque poussée ; et le corps qui se rattrape après un faux pas.
    const balance = () => s.phase !== "ski" || s.schuss ? 0 : s.bras * (1 - Math.max(0, 1 - s.tPush / 0.28) * 2) * (0.35 + 0.65 * Math.min(1, s.a || 0)), trebuche = () => { const u = (s.t - (s.heurteT || -9)) / 0.55; return u > 1 ? 0 : Math.sin(u * 12) * 0.22 * (1 - u); };
    // Rien n'est dessiné sur le skieur : son ombre longue, et, pendant un élan, des filets d'or derrière ses skis.
    function repere(q, k) {
      if (L0.sol && !L0.gris) { const c = -lum * (L0.contre ? 0.35 : 0.95), h = L0.contre ? 0.62 : 0.4; ctx.save(); ctx.translate(q[0], q[1]); if (vp) ctx.transform(k, 0, c * k * 0.8, h * k * 0.55, 0, 0); else ctx.transform(k, 0, c * k, h * k, 0, 0); ctx.fillStyle = rgb(L0.ombre, 0.42); ctx.beginPath(); ctx.moveTo(-0.2, 0); ctx.lineTo(-0.17, 0.9); ctx.lineTo(-0.3, 1.36); ctx.lineTo(-0.14, 1.48); ctx.arc(0, 1.66, 0.15, 3.6, 5.9); ctx.lineTo(0.14, 1.48); ctx.lineTo(0.3, 1.36); ctx.lineTo(0.17, 0.9); ctx.lineTo(0.2, 0); ctx.fill(); ctx.restore(); }
      if (!(s.relance > 0) || s.phase !== "ski") return; for (let i = 0; i < 8; i++) { const u = calme ? 0.4 : (tv * 2.6 + i * 0.37) % 1, c = i % 2 ? 1 : -1; if (vp) ligne(ctx, [[q[0] - 30 - 60 * u, q[1] - (0.1 + i * 0.2) * k], [q[0] - 66 - 84 * u, q[1] - (0.1 + i * 0.2) * k + 3]], "rgba(255,194,26," + (1 - u) + ")", 3.4); else ligne(ctx, [[q[0] + c * (0.5 + i * 0.05) * k * (1 + u * 0.5), q[1] + 6 + 60 * u], [q[0] + c * (0.6 + i * 0.06) * k * (1 + u * 0.8), q[1] + 34 + 110 * u]], "rgba(255,194,26," + (1 - u) + ")", 3.4); }
    }
    function vapeur(t) { for (const b of buee) { ctx.fillStyle = "rgba(255,255,255," + 0.35 * (1 - b.t) + ")"; ctx.beginPath(); ctx.arc(t[0] + b.x * 60 * b.t + b.x * 12, t[1] + 6 - b.t * 26, 4 + b.t * 13, 0, 6.3); ctx.fill(); } }
    function neiger(dt) {
      if (calme && !neige) return; if (!neige && !L0.poudre && !L0.brille) return; const v = s.phase === "ski" ? s.v : 0, ve = s.st ? s.st.vent * 0.5 : L0.poudre ? 2.4 : 0.5, nb = (neige ? 90 : 30) >> (leger > 1 ? 1 : 0); ctx.fillStyle = L0.brille && !neige ? "rgba(220,250,255,.9)" : "#FFFFFF";
      for (let i = 0; i < nb; i++) { const f = flocons[i]; f[2] -= (v * 0.8 + 0.6) * dt; f[1] -= (neige ? 1 : 0.4) * dt; f[0] += (ve * 0.6 + Math.sin(tv * 1.4 + f[3]) * 0.3) * dt; if (f[2] < 0.7) f[2] += 12; if (f[1] < 0) f[1] += 4.6; if (f[0] > 4.5) f[0] -= 9; else if (f[0] < -4.5) f[0] += 9; const k = F / f[2], x = 180 + f[0] * k, y = HZ0 + (HC - f[1]) * k; if (y < 60 || y > H || x < 0 || x > W) continue; ctx.globalAlpha = borne(1.1 - f[2] / 14, 0.2, 0.95); const r = Math.min(4.5, 0.016 * k + 0.4), al = calme ? 0 : v * 0.05; if (al * k / f[2] > 2) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = r * 1.5; ctx.lineCap = "round"; const k2 = F / (f[2] + al * 1.6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(180 + f[0] * k2, HZ0 + (HC - f[1]) * k2); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); } } ctx.globalAlpha = 1;
    }

    /* --- La piste vue de profil : la même course, les mêmes mètres, une caméra au bord de la piste --- */
    let CP = cameraP(520, 216, 202, 9.4, 3.8, 5.2, ANG); const TP = [], BANDES0 = [-30, -18, -11, -7, -4.5, -3.2, -1.6, 0, 1.6, 2.4, 3.2, 4.6], LARGES = [-22, -10, -4.5, -3.2, 0, 3.2, 4.6], GP = []; let altP = 0, camP = 0, defile = 0, nomP = "", cadX = 0, fonduP = 1, corps = [0, 0, 0, 0];
    const relief = (x, S) => x < -4 ? (-x - 4) * 0.12 + 0.3 * Math.sin(S * 0.19 + x * 0.3) * Math.min(1, (-x - 4) / 4) : x > 4 ? (4 - x) * 0.14 : 0;
    function projeterP(dt) {
      Tv = ici(s); dv = dIci(s); const nom = Tv.nom + s.L, a = lire(Tv, Tv.alt, dv) * EX; if (nom !== nomP) { nomP = nom; altP = a; camP = s.x * 0.3; } altP += (a - altP) * Math.min(1, 3.2 * dt); camP += (s.x * 0.3 - camP) * Math.min(1, 4 * dt); defile += s.phase === "ski" ? s.v * dt : 0; HZ = 202;
      // Le plan de la piste autour du skieur : on avance puis on recule d'un mètre à la fois, en suivant le cap.
      TP.length = 0; const c0 = lire(Tv, Tv.cap, dv), pose = (S, X, Z) => { const an = lire(Tv, Tv.cap, S) - c0; return { S, X, Z, y: lire(Tv, Tv.alt, S) * EX - altP, c: Math.cos(an), s: Math.sin(an) }; }; let q = pose(dv, 0, 0), i = Math.floor(dv); const arr = []; for (let S = i, e = q; S > i - 9; S--) { const d = S - e.S, n = pose(S, 0, 0); n.X = e.X + (e.s + n.s) / 2 * d; n.Z = e.Z + (e.c + n.c) / 2 * d; arr.push(n); e = n; } for (const n of arr.reverse()) TP.push(n); for (let S = i + 1, e = q; S < i + 62; S += S < i + 24 ? 1 : 2) { const d = S - e.S, n = pose(S, 0, 0); n.X = e.X + (e.s + n.s) / 2 * d; n.Z = e.Z + (e.c + n.c) / 2 * d; TP.push(n); e = n; }
      // Le skieur reste entier à l'écran : quand il s'éloigne au fond de la piste, la vue glisse avec lui, quitte à laisser sortir les autres.
      cadX = 0; const L = [-1.35, 1.25].flatMap(z => [-0.5, 0.5].map(c => PP(dv + z, s.x + c, 0))), x0 = Math.min(...L.map(q => q[0])), x1 = Math.max(...L.map(q => q[0])), k = PP(dv, s.x, 0); cadX = Math.max(0, W * 0.11 - x0) - Math.max(0, x1 - W * 0.89); corps = [x0 + cadX, k[1] - (2 + s.haut) * k[2], x1 + cadX, k[1] + 0.35 * k[2]];
    }
    // Ce qui passe entre la caméra et le skieur s'efface en l'approchant : tout à fait au départ, presque ensuite.
    const effacer = (x0, y0, x1, y1, fin) => { const e = Math.max(corps[0] - x1, x0 - corps[2], y0 - corps[3], corps[1] - y1), m = fin !== undefined ? fin : s.L === 0 && s.t < 3 ? 0 : 0.2; return mel(m, 1, borne(e / 26, 0, 1)); };
    function PP(S, x, e) { let i = Math.floor(S - TP[0].S); if (i > 32) i = 32 + ((i - 32) >> 1); i = borne(i, 0, TP.length - 2); while (i > 0 && TP[i].S > S) i--; while (i < TP.length - 2 && TP[i + 1].S < S) i++; const a = TP[i], b = TP[i + 1], u = borne((S - a.S) / (b.S - a.S), -1, 1.5); const r = CP(mel(a.X, b.X, u) + x * mel(a.c, b.c, u) - camP, mel(a.y, b.y, u) + relief(x, S) + (e || 0), mel(a.Z, b.Z, u) - x * mel(a.s, b.s, u)); r[0] += cadX; return r; }
    function solP() {
      const BANDES = leger > 1 ? LARGES : BANDES0, nb = BANDES.length, n1 = TP.length; for (let i = 0; i < n1; i++) { const L = GP[i] || (GP[i] = []); for (let j = 0; j < nb; j++) L[j] = PP(TP[i].S, BANDES[j], 0); }
      const base = ctx.createLinearGradient(0, HZ, 0, H); base.addColorStop(0, rgb(melR(L0.brume, L0.clair, 0.4))); base.addColorStop(0.35, rgb(melR(L0.ombre, L0.clair, 0.75))); base.addColorStop(1, rgb(melR(L0.ombre, L0.clair, 0.6))); ctx.fillStyle = base; ctx.fillRect(0, HZ + 26, W, H - HZ);
      // Du fond vers nous : chaque bande de neige reprend la texture de la vue de dos, posée mètre par mètre.
      for (let j = 0; j < nb - 1; j++) { const x0 = BANDES[j], x1 = BANDES[j + 1], surP = x0 >= -3.21 && x1 <= 3.21; for (let i = n1 - 1; i > 0;) {
        const saut = !leger ? 1 : i > 26 ? leger > 1 ? 5 : 4 : i > 18 && leger > 1 ? 3 : 2; i -= saut;
        const i0 = Math.max(0, i), i1 = Math.max(0, i) + (i < 0 ? saut + i : saut), A = GP[i0][j], Bb = GP[i0][j + 1], C1 = GP[i1][j], D = GP[i1][j + 1]; if (Math.min(A[3], Bb[3], C1[3], D[3]) < 1.6 || Math.max(A[0], Bb[0], C1[0], D[0]) < -4 || Math.min(A[0], Bb[0], C1[0], D[0]) > W + 4 || Math.min(A[1], C1[1]) > H) continue;
        const tx = surP ? TX.piste : TX.bord, pet = A[3] > 17, im = pet ? tx.p : tx.c, r1 = pet ? 4 : 1, large = surP ? PT : PB, ppx = im.width / large, pas = TP[i1].S - TP[i0].S, S = TP[i0].S, sv = ((S % LT) + LT) % LT * tx.ppz / r1, hv = pas * tx.ppz / r1, su = (x0 + large / 2) * ppx, lu = (x1 - x0) * ppx, ex = [(Bb[0] - A[0] + D[0] - C1[0]) / 2, (Bb[1] - A[1] + D[1] - C1[1]) / 2], es = [(C1[0] - A[0] + D[0] - Bb[0]) / 2, (C1[1] - A[1] + D[1] - Bb[1]) / 2], mx = (A[0] + Bb[0] + C1[0] + D[0]) / 4, my = (A[1] + Bb[1] + C1[1] + D[1]) / 4;
        ctx.save(); ctx.transform(ex[0] / lu, ex[1] / lu, es[0] / hv, es[1] / hv, mx, my); ctx.drawImage(im, su, Math.min(sv, im.height - hv), lu, hv, -lu * 0.52, -hv * 0.54, lu * 1.04, hv * 1.08); ctx.restore();
      } }
      // La pente prend ou perd la lumière, la nuit tombe entre deux projecteurs.
      const l1 = nb - 1, pl1 = leger > 1 ? 4 : 1; for (let i = Math.floor((n1 - 2) / pl1) * pl1; i >= 0; i -= pl1) { const A = GP[i], Bb = GP[Math.min(n1 - 1, i + pl1)]; if (Bb[0][0] < -200 && Bb[l1][0] < -20 || A[0][0] > W && A[l1][0] > W + 60) continue; const pe = lire(Tv, Tv.p, TP[i].S), om = L0.gris ? 0 : borne(0.02 - pe * (L0.contre ? -1.6 : 1.8), 0, 0.32), nu = L0.lampes ? 0.74 * (1 - clarte(TP[i].S)) + 0.08 : 0; if (om < (leger > 1 ? 0.06 : 0.02) && !nu) continue; ctx.beginPath(); for (let j = 0; j <= l1; j++) ctx.lineTo(A[j][0], A[j][1]); for (let j = l1; j >= 0; j--) ctx.lineTo(Bb[j][0] + 0.4, Bb[j][1]); ctx.closePath(); if (om > 0.02) { ctx.fillStyle = rgb(L0.ombre, om); ctx.fill(); } if (nu) { ctx.fillStyle = "rgba(10,8,52," + nu + ")"; ctx.fill(); } }
      // La trace polie, puis les bourrelets et les piquets.
      const ruban = (f0, f1, e0, e1, c, S0, S1) => { ctx.fillStyle = c; ctx.beginPath(); const L = []; for (const q of TP) { if (q.S < S0 || q.S > S1) continue; const a = PP(q.S, f0(q.S), e0), b1 = PP(q.S, f1(q.S), e1); if (Math.min(a[3], b1[3]) < 1.2 || Math.max(a[0], b1[0]) < -90 || Math.min(a[0], b1[0]) > W + 130) continue; L.push([a, b1]); } if (L.length < 2) return; const av0 = k => { const a = L[0][k], b = L[1][k], d = b[0] - a[0], u = d > 1 && a[0] > -20 ? (a[0] + 20) / d : 0; return [a[0] - d * u, a[1] - (b[1] - a[1]) * u, a[2], a[3]]; }; if (S0 < -1e8) L.unshift([av0(0), av0(1)]); L.forEach(([a], i) => i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1])); L.reverse().forEach(([, b1]) => ctx.lineTo(b1[0], b1[1])); ctx.fill(); };
      if (!Tv.anneau) { const l = REG.largeT * 0.8, tr = d => S => lire(Tv, Tv.tr, S) + d, L = Tv.L - 5, da = s.dansTrace; ruban(tr(-l), tr(l), 0.01, 0.01, da ? "rgba(120,236,206,.36)" : L0.soir ? "rgba(170,226,226,.3)" : "rgba(126,214,232,.34)", 1, L); if (leger < 2) ruban(tr(-l * 0.2), tr(l * 0.4), 0.01, 0.01, "rgba(255,255,255,.4)", 1, L); for (const c of [-1, 1]) ruban(tr(c * l - 0.045), tr(c * l + 0.045), 0.01, 0.01, "rgba(22,196,120," + (da ? 0.98 : 0.8) + ")", 1, L); }
      const nui = L0.lampes ? 0.45 : 0, cte = v => () => v, b0 = c => rgb(melR(melR(L0.ombre, L0.clair, c), [10, 8, 52], nui)); for (const c of [-1, 1]) { ruban(cte(c * 3.4), cte(c * 3.85), 0, 0.34, b0(c < 0 ? 0.95 : 0.35), -1e9, 1e9); if (c < 0) ruban(cte(-3.85), cte(-4.5), 0.34, 0, b0(0.5), -1e9, 1e9); }
      // Le talus de notre côté : la crête prend la lumière, le flanc bleuit vers le pied, et son ombre se pose sur la neige du premier plan.
      const flanc = x => 0.34 * (4.5 - x) / 0.65; ruban(cte(4.42), cte(5.06), 0, 0, b0(0.68), -1e9, 1e9); for (const [a, b, v] of [[3.85, 3.97, 1], [3.97, 4.14, 0.86], [4.14, 4.32, 0.7], [4.32, 4.5, 0.52]]) ruban(cte(a), cte(b), flanc(a), flanc(b), b0(v), -1e9, 1e9); ruban(cte(4.5), cte(4.72), 0, 0, rgb(L0.ombre, 0.4), -1e9, 1e9);
      // Les coups de pelle et de dameuse, en biais dans le flanc : un sillon d'ombre, une arête claire. Fixes sur la neige, ils défilent.
      for (const [d, c, w] of [[0, rgb(L0.ombre, nui ? 0.25 : 0.42), 0.055], [0.08, rgb(L0.clair, nui ? 0.14 : 0.6), 0.035]]) { ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.beginPath(); let k = 60; for (let i = Math.ceil((dv - 7) / 0.8); i * 0.8 < dv + 16; i++) { const h = Math.abs(Math.sin(i * 7.31) * 91.7) % 1, x0 = 3.98 + 0.24 * h, x1 = x0 + 0.09 + 0.17 * ((h * 5) % 1), a = PP(i * 0.8 + 0.7 * h + d, x0, flanc(x0)), b = PP(i * 0.8 + 0.7 * h + d - 0.55, x1, flanc(x1)); if (Math.min(a[3], b[3]) < 1.6 || Math.max(a[0], b[0]) < -10 || Math.min(a[0], b[0]) > W + 10) continue; k = a[2]; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.lineWidth = Math.max(1, w * k); ctx.stroke(); }
      // De notre côté : les traces de la motoneige et des mottes, qui défilent vite et donnent la vitesse.
      for (const x of [5.1, 5.24, 5.7, 5.84]) ruban(cte(x), cte(x + 0.07), 0, 0, rgb(L0.ombre, 0.55), -1e9, 1e9); for (let S = Math.ceil((dv - 7) / 1.3); S * 1.3 < dv + 12; S++) { const h = Math.abs(Math.sin(S * 12.9)) % 1, q = PP(S * 1.3, 4.7 + h * 1.9, 0); if (q[3] < 2 || q[0] < -30 || q[0] > W + 30) continue; const l = (0.1 + 0.12 * ((h * 7) % 1)) * q[2]; ctx.fillStyle = rgb(L0.ombre, 0.6); ctx.beginPath(); ctx.ellipse(q[0] + l * 0.3, q[1] + l * 0.12, l * 1.2, l * 0.42, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = rgb(L0.clair); ctx.beginPath(); ctx.ellipse(q[0], q[1] - l * 0.12, l, l * 0.42, 0, 0, 6.3); ctx.fill(); }
      if (L0.brume[3] > 0.007) { const g = ctx.createLinearGradient(0, HZ + 20, 0, 350); g.addColorStop(0, rgb(L0.brume, borne(L0.brume[3] * 34, 0, 0.9))); g.addColorStop(1, rgb(L0.brume, 0)); ctx.fillStyle = g; ctx.fillRect(0, HZ + 20, W, 330 - HZ); }
    }
    // Un portique vu de côté : le mât du fond, la traverse, le mât proche, et son nom sur un panneau tourné vers nous.
    function portiqueP(S, t, c1, c2, damier) {
      if (damier) for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { const Q = [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]].map(([a, b]) => PP(S + j * 0.5 + a, -4 + i * 0.5 + b, 0.01)); ctx.fillStyle = (i + j) % 2 ? N : C; ctx.beginPath(); Q.forEach(q => ctx.lineTo(q[0], q[1])); ctx.fill(); }
      const mat = (x, al) => { const b = PP(S, x, 0), h1 = PP(S, x, 3.7), e = 0.42 * b[2]; if (b[3] < 2) return; ctx.globalAlpha = al; const q = ctx.createLinearGradient(b[0] - e / 2, 0, b[0] + e / 2, 0); q.addColorStop(0, fonce(c1, -0.4)); q.addColorStop(0.7, c1); q.addColorStop(1, fonce(c1, 0.3)); ctx.fillStyle = q; ctx.strokeStyle = N; ctx.lineWidth = Math.max(1, 0.04 * b[2]); ctx.beginPath(); ctx.roundRect(b[0] - e / 2, h1[1], e, b[1] - h1[1], e * 0.3); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; };
      const traverse = () => { const a = PP(S, -4.3, 3.7), b = PP(S, 4.3, 3.7); if (b[3] < 2.2) return; const e = q => 0.55 * q[2]; ctx.fillStyle = fonce(c1, -0.12); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1] - e(a) / 2); ctx.lineTo(b[0], b[1] - e(b) / 2); ctx.lineTo(b[0], b[1] + e(b) / 2); ctx.lineTo(a[0], a[1] + e(a) / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); };
      return [[PP(S, -4.3, 0)[3], () => { mat(-4.3, 1); traverse(); const b = PP(S, -4.4, 2.5), k = b[2]; ctx.fillStyle = N; ctx.font = "800 20px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width / 20 * 0.8 + 0.7; ctx.beginPath(); ctx.roundRect(b[0] - l / 2 * k, b[1] - 1.5 * k, l * k, 1.3 * k, 0.2 * k); ctx.fill(); ctx.fillStyle = fonce(c1, -0.05); ctx.beginPath(); ctx.roundRect(b[0] - (l / 2 - 0.06) * k, b[1] - 1.44 * k, (l - 0.12) * k, 1.18 * k, 0.15 * k); ctx.fill(); texte(ctx, t, b[0], b[1] - 0.84 * k, 0.8 * k, c2); }],
        [PP(S, 4.3, 0)[3], () => { if (S < 3) return; const b = PP(S, 4.3, 0); mat(4.3, 0.9 * effacer(b[0] - 0.3 * b[2], b[1] - 3.7 * b[2], b[0] + 0.3 * b[2], b[1], 0)); }]];
    }
    function mondeP() {
      const M = [], qh = PP(dv, s.x, 0)[3], met = (S, x, f, l) => { const q = PP(S, x, 0); q.l = l || 0.5; if (q[3] > 2.2 && q[0] > -260 && q[0] < W + 260) M.push([x < -3.5 ? Math.max(q[3], qh + 0.01) : q[3], f, q]); }, vus = S => S > dv - 8 && S < dv + 58;
      // Les objets du bord ; ceux de notre côté sont retirés, ils passeraient devant la course.
      for (const o of objets(Tv)) { if (o[0] < dv - 8) continue; if (o[0] > dv + 58) break; if (o[1] > 0 && o[2] !== "piquet") continue; met(o[0], o[1], () => objet(o)); }
      if (!Tv.anneau) for (let S = Math.ceil((dv - 8) / 5) * 5; S < dv + 50; S += 5) for (const c of [-1, 1]) met(S, c * 4.05, () => { const p = PP(S, c * 4.05, 0.3), k = p[2]; ctx.fillStyle = c > 0 ? R : "#2B6FD0"; ctx.fillRect(p[0] - 0.035 * k, p[1] - k, 0.07 * k, k); ctx.fillStyle = C; ctx.fillRect(p[0] - 0.035 * k, p[1] - 0.8 * k, 0.07 * k, 0.16 * k); });
      const fin = Tv.anneau ? "" : T.suite[s.L][1], po = (...a) => { if (vus(a[0])) M.push(...portiqueP(...a)); }; if (Tv.anneau) po(REG.anneau * Math.ceil((s.dA + 0.1) / REG.anneau) % 200, "PÉNALITÉ", R, C); else { if (s.L === 0) po(1.5, "DÉPART", G, C); if (fin === "a") po(Tv.L, "ARRIVÉE", Y, N, 1); if (fin === "r") po(Tv.L + 1, "RELAIS", "#7A63C9", C); if (fin === "c" || fin === "d") po(Tv.L + 1, fin === "c" ? "TIR COUCHÉ" : "TIR DEBOUT", "#2B2270", Y); if (fin === "r") met(Tv.L, 1.2, () => skieurP(ctx, (x, y, z) => PP(Tv.L + z, 1.2 + x, y), PP(Tv.L, 1.2, 0)[2], Object.assign({}, moi, { a: "#7A63C9", phi: tv * 3, force: 0.3 }))); for (const m of [50, 25]) { const S = Tv.L - m, t = fin === "a" ? m + " M" : (fin === "r" ? "RELAIS " : "TIR ") + m + " M"; if (vus(S)) met(S, -4.9, () => panneau(S, t)); } }
      if (!Tv.anneau) { const E = []; for (const r of s.riv) { const q = vuRival(s, r); if (q.L !== s.L || !["ski", "attend", "fini"].includes(q.etat) || q.etat === "fini" || !vus(q.d)) continue; if ((s.phase === "fiche" || s.phase === "feux") && (T.genre === "sprint" || T.genre === "individuel")) continue; r.xv = r.xv === undefined ? xRival(s, r, Tv, q.d) : mel(r.xv, xRival(s, r, Tv, q.d), 0.12); E.push([q.d, r]); met(q.d, r.xv, () => adversaireP(r, q.d, q)); } const pl0 = []; for (const [S, r] of E.sort((a, b) => Math.abs(a[0] - dv) - Math.abs(b[0] - dv))) { const p = PP(S, r.xv, 1.9); r.nommer = p[0] > 20 && p[0] < W - 20 && pl0.length < 4 && pl0.every(o => Math.abs(o[0] - p[0]) > 58 || Math.abs(o[1] - p[1]) > 15); if (r.nommer) pl0.push(p); } }
      const spe = spectre(); if (spe) met(spe[0], spe[1], () => (nommeR(PP(spe[0], spe[1], 0)), skieurP(ctx, (x, y, z) => PP(spe[0] + z, spe[1] + x, y), PP(spe[0], spe[1], 0)[2], Object.assign({}, PALE, { phi: tv * 4.6, alpha: 0.42, sch: lire(Tv, Tv.p, spe[0]) < -0.04 ? 1 : 0 }))), 1.2);
      M.sort((a, b) => b[0] - a[0]); let vu = false; for (const [w, f, q] of M) { if (!vu && w <= qh) { vu = true; herosP(); } fonduP = !vu || !q ? 1 : effacer(q[0] - q.l * q[2], q[1] - 1.5 * q[2], q[0] + q.l * q[2], q[1]); ctx.globalAlpha = fonduP; f(); ctx.globalAlpha = 1; fonduP = 1; } if (!vu) herosP(); s.cadrage = null; versLievre();
    }
    function adversaireP(r, S, q) {
      const p = PP(S, r.xv, 0), pe = lire(Tv, Tv.p, S); r.phi = (r.phi || r.i) + (q.etat === "attend" ? 1.2 * dtI : (calme ? 1.8 : 5.4) * dtI * (pe > 0.03 ? 1.2 : 1)); r.sv = mel(r.sv || 0, pe < -0.04 ? 1 : 0, 0.08);
      const o = { phi: r.phi, sch: r.sv, a: r.a, b: r.b, coiffe: r.coiffe, force: q.etat === "attend" ? 0.15 : 1, fant: r.lievre }, al = (r.lievre ? 0.62 : 1) * (p[3] < PP(dv, s.x, 0)[3] ? effacer(p[0] - 1.1 * p[2], p[1] - 2 * p[2], p[0] + 1.2 * p[2], p[1], 0.16) : 1), p1 = PP(S + 1, r.xv, 0), t = silhouette(r, p, al, Math.atan2(p1[1] - p[1], p1[0] - p[0]), o, (g, k0, u, o1) => skieurP(g, (x, y, z) => { const a = PP(S + z, r.xv + x, y); return [(a[0] - p[0]) * u, (a[1] - p[1]) * u, a[2], a[3]]; }, k0, o1)) || skieurP(ctx, (x, y, z) => PP(S + z, r.xv + x, y), p[2], Object.assign(o, { alpha: al })); if (!r.nommer) return; const y = t[1] - p[2] * 0.42 - 6; ctx.font = "800 10px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(r.nom).width + 12; ctx.fillStyle = r.lievre ? "rgba(30,120,80,.85)" : s.abri === r ? "rgba(20,120,170,.95)" : "rgba(38,7,109,.78)"; if (p[3] < PP(dv, s.x, 0)[3] && effacer(t[0] - l / 2, y - 7, t[0] + l / 2, y + 7, 0) < 0.5) return; ctx.beginPath(); ctx.roundRect(t[0] - l / 2, y - 7, l, 14, 7); ctx.fill(); texte(ctx, r.nom, t[0], y + 0.5, 10, C);
    }
    function herosP() {
      const sw = balance(), q = PP(dv, s.x, 0), k = q[2]; moi.a = s.equipier ? "#7A63C9" : "#5B43B8"; repere(q, k); ancre = { x: q[0], y: q[1] - k * 0.92, r: k * 1.3 };
      const pn = trebuche(), cad = [W, H, 0, 0], t = skieurP(ctx, (x, y, z) => { const a = PP(dv + z + y * pn * 0.6, s.x + x + y * sw * 0.14 + sw * 0.16, y); cad[0] = Math.min(cad[0], a[0]); cad[1] = Math.min(cad[1], a[1]); cad[2] = Math.max(cad[2], a[0]); cad[3] = Math.max(cad[3], a[1]); return a; }, k, Object.assign({}, moi, { eco: leger > 1, phi: s.phase === "ski" ? s.phi : 1.6 + tv, force: s.phase === "ski" ? s.choc > 0 ? 0.3 : mel(0.45, 1, borne((s.a || 0) * 1.4, 0, 1)) : 0.15, sch, sansArme: s.phase === "pose" && s.minuteur < 0.62, sansBaton: s.phase === "pose", joie: clos && s.reussi, chute: s.choc > 0 ? Math.sin(Math.min(1, (REG.chute - s.choc) * 3) * 1.57) * 1.3 : 0 })); installer(q, k); vapeur(t); s.cadrage = cad;   // lu par le banc : le skieur vient d'être peint, rien ne doit plus le couvrir
    }
    // Le lièvre sorti du cadre : une flèche au bord dit de quel côté il court.
    function versLievre() {
      const r = s.riv.find(r => r.lievre); if (!r || s.phase !== "ski" || s.pen > 0) return; const q = vuRival(s, r); if (q.L !== s.L || q.etat !== "ski") return; const c = q.d > dv ? 1 : -1, p = Math.abs(q.d - dv) < 40 ? PP(q.d, r.xv || 0, 0) : [c * 1e3, 200, 1]; if (p[0] > -6 && p[0] < W + 6) return;
      ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(r.nom).width + 28, x = c > 0 ? W - 6 - l : 6, y = c > 0 ? 190 : 146, m = c > 0 ? x + l - 9 : x + 9; ctx.fillStyle = "rgba(30,120,80,.92)"; ctx.beginPath(); ctx.roundRect(x, y - 10, l, 20, 10); ctx.fill(); texte(ctx, r.nom, x + l / 2 - c * 5, y + 0.5, 11, C); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(m + c * 4, y); ctx.lineTo(m - c * 3, y - 5); ctx.lineTo(m - c * 3, y + 5); ctx.fill();
    }
    // La neige qui tombe file vers la gauche, plus vite au premier plan.
    function neigerP() { if (calme && !neige || !neige && !L0.poudre && !L0.brille) return; const nb = (neige ? 90 : 34) >> (leger > 1 ? 1 : 0); ctx.fillStyle = L0.brille && !neige ? "rgba(220,250,255,.9)" : "#FFFFFF"; for (let i = 0; i < nb; i++) { const f = flocons[i], pr = 0.35 + 0.65 * ((i * 0.618) % 1), x = (((f[0] * 90 - defile * 42 * pr + 12 * Math.sin(tv + f[3])) % 400) + 400) % 400 - 20, y = 60 + ((f[1] * 130 + (calme ? 0 : tv) * (neige ? 62 : 22) * pr) % 540); ctx.globalAlpha = 0.35 + 0.6 * pr; ctx.beginPath(); ctx.ellipse(x, y, (0.8 + 2.2 * pr) * (1 + (calme ? 0 : s.v * 0.06)), 0.8 + 2.2 * pr, 0, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; }

    /* --- Le pas de tir : le caisson aux cinq cibles, les couloirs voisins, la carabine au premier plan --- */
    let decorTir = null;
    function peindreButte() {
      // La butte, son grain et ses ombres, peints une fois : large comme trois couloirs.
      if (decorTir) return decorTir; const l = 900, k = 1.5, c = toile(l * k, 380 * k), g = c.getContext("2d"), b = bruit(19), im = g.createImageData(l * k, 380 * k), D = im.data, w = im.width, crete = X => 34 + 12 * b(X * 0.012, 2, 3) + 3 * b(X * 0.08, 5, 2);
      for (let i = 0; i < w; i++) { const X = i / k, y0 = crete(X); for (let j = Math.floor(y0 * k); j < im.height; j++) { const Yy = j / k, u = Yy - y0, sols = Yy > 172; let v = sols ? 0.8 + (b(X * 0.02 + 9, Yy * 0.12, 3) - 0.5) * 0.4 + (Yy - 172) / 900 : 0.62 + 0.36 * Math.exp(-u / 9) + (b(X * 0.05, Yy * 0.05, 4) - b(X * 0.05 + 0.2, Yy * 0.05 + 0.2, 4)) * 1.6 - 0.16 * doux((Yy - 120) / 50); v = borne(v, 0.05, 1); const q = (j * w + i) * 4, a = borne((Yy - y0) * k, 0, 1); for (let n = 0; n < 3; n++) D[q + n] = mel(L0.ombre[n], L0.clair[n], v); D[q + 3] = 255 * a; } }
      g.putImageData(im, 0, 0); g.scale(k, k); const vo = g.createLinearGradient(0, 20, 0, 200); vo.addColorStop(0, rgb(L0.brume, 0.4)); vo.addColorStop(1, rgb(L0.brume, 0)); g.globalCompositeOperation = "source-atop"; g.fillStyle = vo; g.fillRect(0, 0, l, 200); g.globalCompositeOperation = "source-over"; return decorTir = { c, l };
    }
    const fanion = (x, y, e, v) => fanionDe(ctx, x, y, e, v, calme ? 0 : tv * (3 + Math.abs(v))), MOI_COULOIR = 5 + (n * 3) % 9;
    let camV = 0, oeX = 180, oeY = 232;
    function scene(dt) {
      const vide = { A: { x: -30, y: 10 }, R: { x: -30, y: 14 }, res: [null, null, null, null, null], r: 3.4, k: "c", vent: 0, idee: "", traces: [], voile: 0, damp: 0, ta: 0, tirs: 0, max: 5, pioche: 0, cfg: REG.tir.c, tient: 3, tt: 9 }, q = s.st || vide, r = q.r, debout = q.k === "d", YB = debout ? 244 : 228; camU += (q.A.x * 0.5 - camU) * Math.min(1, 7 * dt); camV += (q.A.y * 0.4 - camV) * Math.min(1, 7 * dt);
      const ba = tv - (s.coupT || -9), sec = calme ? 0 : ba < 0.3 ? 5 * Math.exp(-ba / 0.06) * Math.cos(ba * 40) : 0, cx = -camU * UP, cy = -camV * UP, X = u => 180 + u * UP + cx, Yy = u => YB + u * UP + cy; ctx.save(); ctx.translate(0, cy + sec);
      // Le lointain, puis le chemin de crête où passent ceux qui skient encore.
      ctx.save(); ctx.translate(180 + cx * 0.82, 0); ctx.scale(1.35, 1.35); const o = LP / 2 + (s.L * 90 - 90), hl = YB - 50; ctx.drawImage(FD.c, -o, hl / 1.35 - HP, LP, HP + SP); ctx.drawImage(FD.f, -o * 1.02, hl / 1.35 - 84, LP, 110); ctx.restore();
      for (const v of enCourse(s)) { const p = vuRival(s, v); if (p.etat !== "ski") continue; const x = 180 + cx * 0.9 + (((p.d * 7 + v.i * 131) % 620) - 310), ph = p.d * 1.3; if (x < -20 || x > W + 20) continue; ctx.save(); ctx.translate(0, YB - 268); ctx.globalAlpha = 1 - voileDe(30) * 0.8; profilC(ctx, x, 203 - 4 * Math.sin(x * 0.02), 0.9, ph, v, 1); ctx.restore(); }
      const D = peindreButte(); ctx.drawImage(D.c, 180 + cx - D.l / 2, YB - 92, D.l, 380);
      // Le champ de neige, en perspective. Couché, l'œil est au ras du tapis ; debout, il le domine.
      const y0 = YB + 74, yh = debout ? y0 - 118 : y0 - 34; ctx.drawImage(champ(debout, y0, yh), 180 + cx - 270, y0, 540, 340);
      // Les couloirs : jalons rouges et bleus, qui filent vers nous.
      for (let c = -1; c < 3; c++) { const xb = 180 + cx + (c - 0.5) * 356, kf = (H - yh) / (y0 + 8 - yh); ctx.strokeStyle = rgb(L0.ombre, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xb, y0 + 8); ctx.lineTo(180 + (xb - 180) * kf, H); ctx.stroke(); for (let i = 0; i < 5; i++) { const u = i / 5, k = 1 + (kf - 1) * u * u, x = 180 + (xb - 180) * k, y = y0 + 8 + (H - y0 - 8) * u * u, h = 16 * Math.min(k, 5); if (x < -10 || x > W + 10) continue; ctx.fillStyle = i % 2 ? "#2B6FD0" : R; ctx.fillRect(x - 1.3 * k, y - h, 2.6 * k, h); ctx.fillStyle = C; ctx.fillRect(x - 1.3 * k, y - h, 2.6 * k, h * 0.3); } }
      // Les voisins : leurs caissons, dont les volets basculent à mesure qu'ils tirent.
      for (const c of [-1, 1]) { const x = 180 + cx + c * 356; if (x < -170 || x > W + 170) continue; const v = enCourse(s).find(v => couloirDe(v) === c); let res = [0, 0, 0, 0, 0]; if (v) { const p = vuRival(s, v), e = v.etapes[Math.min(s.L, v.etapes.length - 1)], fait = p.L > s.L || p.etat === "anneau" && p.L === s.L ? 5 : p.etat === "tir" && p.L === s.L ? Math.floor(p.u * 5.6) : 0; res = res.map((_, i) => i < fait && e.e.res[i]); } caisson(ctx, L0, x, YB, 1, res, r, 0, 0, MOI_COULOIR + c); }
      if (L0.lampes) { ctx.fillStyle = "rgba(8,6,46,.5)"; ctx.fillRect(0, -40, W, H + 100); }
      if (T.vent) for (const a of [-30, 30]) fanion(180 + a * UP + cx, YB - 48, 0.86, q.vent);
      caisson(ctx, L0, 180 + cx, YB, 1, q.res, r, volet, decoDe(q), q.duel ? 0 : MOI_COULOIR);
      // Les ratés : un impact dans le caisson, ou un trou dans la neige.
      for (const p of q.traces) { const x = 180 + p.x * UP + cx, y = YB + p.y * UP, dans = Math.abs(p.x) < 52 && Math.abs(p.y) < 13; ctx.save(); ctx.translate(x, y); if (dans) { ctx.strokeStyle = "rgba(40,42,60,.75)"; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + p.x, l = 6 + (i * 5 % 4); ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); } ctx.stroke(); rond(ctx, 0, 0, 4, "#2A2C3A", "#8A8FA6", 1.6); } else { ctx.fillStyle = rgb(L0.ombre); ctx.beginPath(); ctx.ellipse(0, 0, 8, 5, 0, 0, 6.3); ctx.fill(); rond(ctx, 0, 0, 2.6, "rgba(38,30,80,.7)"); } ctx.restore(); }
      if (L0.lampes) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const c of [-1, 1]) { const x = 180 + cx + c * 190, g = ctx.createLinearGradient(x, 70, 180 + cx, YB + 30); g.addColorStop(0, "rgba(255,244,206,.4)"); g.addColorStop(0.75, "rgba(255,244,206,.05)"); g.addColorStop(1, "rgba(255,244,206,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 8, 70); ctx.lineTo(x + 8, 70); ctx.lineTo(180 + cx + 170, YB + 82); ctx.lineTo(180 + cx - 170, YB + 82); ctx.fill(); lueur(ctx, x, 72, 60, "255,246,214", 0.8); } ctx.restore(); }
      if (L0.contre) { ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(ctx, 292 + cx * 0.82, YB - 90, 190, "255,170,90", 0.42); ctx.restore(); }
      // Le brouillard passe en nappes devant les cibles.
      if (q.voile > 0.02 || T.brume) { for (let i = 0; i < 6; i++) { const x = 180 + cx * 0.6 + ((i * 97 + tv * (calme ? 3 : 16)) % 620) - 310, y = YB - 30 + (i % 3) * 34, g = ctx.createRadialGradient(x, y, 4, x, y, 140); g.addColorStop(0, rgb(L0.brume, 0.25 + 0.66 * q.voile)); g.addColorStop(1, rgb(L0.brume, 0)); ctx.fillStyle = g; ctx.fillRect(x - 140, y - 140, 280, 280); } ctx.fillStyle = rgb(L0.brume, 0.12 + 0.66 * q.voile); ctx.fillRect(0, 0, W, 420); }
      if (eclat && tv - eclat.t < 0.6) { const u = (tv - eclat.t) / 0.6, x = 180 + eclat.x * UP + cx, y = YB + eclat.y * UP; if (!calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(ctx, x, y, 26 + 60 * u, eclat.or ? "255,206,90" : eclat.ok ? "255,255,255" : "255,150,110", (1 - u) * 0.7); ctx.restore(); if (!eclat.ok) for (let i = 0; i < 8; i++) { const a = i * 0.785, d = 6 + 26 * doux(u); ctx.fillStyle = "rgba(255,255,255," + (1 - u) + ")"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + 22 * u * u, 2.6, 0, 6.3); ctx.fill(); } } }
      ctx.restore(); neiger(dt);
      // Le souffle : une buée monte à chaque expiration ; retenu, elle s'arrête.
      if (!calme && !q.clos && s.st) { const ph = ((q.phb / 6.2832) % 1 + 1) % 1, f = 1 - q.damp; for (let i = 0; i < 5; i++) { const u = (ph * 1.0 + i * 0.09) % 1, a = 0.3 * f * Math.sin(Math.PI * u); if (a > 0.02) { ctx.fillStyle = "rgba(255,255,255," + a + ")"; ctx.beginPath(); ctx.arc(64 + 30 * u + i * 9 + (q.vent || 0) * 5 * u, 520 - 100 * u - i * 6, 9 + 24 * u, 0, 6.3); ctx.fill(); } } }
      // Au premier plan : le tapis, la carabine et l'œilleton. Ils montent à l'installation et redescendent au départ.
      const monte = q.clos ? 1 - doux((s.minuteur - 0.05) / 0.45) : 1 - doux(q.tt / 0.4), rx = X(q.R.x), ry = Yy(q.R.y) - (calme || ba > 0.6 ? 0 : 13 * Math.sin(Math.min(1, ba / 0.05) * 1.571) * Math.exp(-ba / 0.12)); tapis(cx, debout); arme(rx, ry + 340 * monte, q, debout, ba); if (monte < 0.98) { ctx.globalAlpha = 1 - monte; visee(rx, ry, q, debout, dt); ctx.globalAlpha = 1; } if (q.duel && s.st) voisin(180, q.duel, r);
    }
    // Le volet blanc bascule, claque, rebondit une fois et se cale.
    const volet = i => { const u = (tv - (retourne[i] || -9)) / 0.16; return u >= 2.6 ? 1 : u < 1 ? Math.max(0.001, u * u) : calme ? 1 : 1 - 0.32 * Math.abs(Math.sin((u - 1) * 1.963)) * (1 - (u - 1) / 1.6) - 0.001; };
    // Le champ de neige du pas de tir, peint une fois par position.
    const CHAMPS = {}; function champ(debout, y0, yh) {
      if (CHAMPS[debout]) return CHAMPS[debout]; const k = 1.5, c = toile(540 * k, 340 * k), g = c.getContext("2d"), ev = 38 / (y0 - yh); g.scale(k, k); for (let y = y0; y < y0 + 340; y++) { const e = ev * (y - yh), z = 380 / e, l = PB * e, v = ((z + s.L * 11) % LT + LT) % LT; g.drawImage(TX.bord.c, 0, v * TX.bord.ppz, TX.bord.w, Math.max(1, Math.min(8, z / (y - yh) * TX.bord.ppz)), 270 - l / 2, y - y0, l, 1.6); }
      const d = g.createLinearGradient(0, 0, 0, 260); d.addColorStop(0, rgb(L0.ombre, 0.5)); d.addColorStop(0.16, rgb(L0.ombre, 0.06)); d.addColorStop(1, rgb(L0.ombre, 0.38)); g.fillStyle = d; g.fillRect(0, 0, 540, 340); return CHAMPS[debout] = c;
    }
    // Le tapis de tir et, devant, le bourrelet de neige.
    function tapis(cx, debout) {
      const y = debout ? 556 : 520, x = 180 + cx * 0.6, g = ctx.createLinearGradient(0, y, 0, H); g.addColorStop(0, fonce(G, L0.nuit ? -0.45 : 0.05)); g.addColorStop(1, fonce(G, L0.nuit ? -0.6 : -0.32)); ctx.fillStyle = rgb(L0.clair); ctx.beginPath(); ctx.moveTo(x - 190, y + 6); for (let i = 0; i <= 10; i++) ctx.lineTo(x - 190 + i * 38, y - 5 - (i * 5 % 4)); ctx.lineTo(x + 190, y + 8); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 140, y); ctx.lineTo(x + 140, y); ctx.lineTo(x + 250, H + 4); ctx.lineTo(x - 250, H + 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = -4; i < 5; i++) { ctx.moveTo(x + i * 31, y); ctx.lineTo(x + i * 56, H); } ctx.stroke(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 130, y + 7); ctx.lineTo(x + 130, y + 7); ctx.stroke();
      const nb = s.st ? s.st.tirs - (tv - (s.coupT || -9) < 0.85 ? 1 : 0) : 0; for (let i = 0; i < nb; i++) { const X = x + 62 + (i * 37 % 64), Y1 = y + 22 + (i * 23 % 40); ctx.save(); ctx.translate(X, Y1); ctx.rotate(1.1 + i * 1.9); ctx.fillStyle = "rgba(10,30,20,.35)"; ctx.fillRect(-3, -6, 8, 17); ctx.fillStyle = "#E2B04A"; ctx.strokeStyle = NOIR; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-3.4, -8, 6.8, 16, 1.6); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(-1.6, -6, 1.6, 11); ctx.restore(); }
    }
    // La carabine, tenue à deux mains : gantée de violet, la culasse tirée en arrière d'un geste entre deux tirs, l'étui qui saute, la fumée froide.
    function arme(rx, ry, q, debout, ba) {
      const tun = debout ? 47 : 30, dec = tun - 28, bx = 180 + (rx - 180) * 0.4, sh = (bx - rx) / 360, rec = calme ? 0 : ba < 0.5 ? 15 * Math.exp(-ba / 0.09) : 0, cab = calme ? 0 : ba < 0.5 ? -0.05 * Math.exp(-ba / 0.08) : 0, bl = ba > 0.1 && ba < 0.5 && !q.clos ? Math.sin(Math.PI * (ba - 0.1) / 0.4) : q.arme > 0 && q.tirs >= q.max && ba > 0.5 ? 0.6 : 0; ctx.save(); ctx.transform(1, 0, sh + cab, 1, rx, ry + dec + rec);
      const gant = (x, y, c, e, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a || 0); ctx.scale(c * e, e); const g = ctx.createLinearGradient(-26, -20, 26, 30); g.addColorStop(0, "#5D5A78"); g.addColorStop(1, "#23203A"); ctx.fillStyle = g; ctx.strokeStyle = NOIR; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.roundRect(-26, -18, 44, 42, 16); ctx.fill(); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(4, -20 + i * 10.4, 25, 11, 5.4); ctx.fill(); ctx.stroke(); } ctx.fillStyle = Y; ctx.fillRect(-23, -9, 5, 24); ctx.restore(); }, manche = (x, y, x2, y2, l) => { membre(ctx, [[x, y], [x2, y2]], l || 50, moi.a, -1); ctx.strokeStyle = Y; ctx.lineWidth = 6; ctx.beginPath(); const dx = x2 - x, dy = y2 - y, L = Math.hypot(dx, dy), u = 0.2, w = (l || 50) * 0.46; ctx.moveTo(x + dx * u - dy / L * w, y + dy * u + dx / L * w); ctx.lineTo(x + dx * u + dy / L * w, y + dy * u - dx / L * w); ctx.stroke(); };
      if (debout) manche(-14, 262, -70, 470, 54); else manche(-34, 262, -190, 400, 52); ctx.drawImage(carabine(debout), -CARL / 2, -50, CARL, CARH); gant(-30, 246, 1, 0.92, -0.15);
      // La culasse : une tige et sa boule, tirées vers nous par la main droite.
      const yc = 236 + 34 * bl; ctx.lineCap = "round"; ligne(ctx, [[14, yc], [36, yc + 5]], "#9AA0B8", 5, NOIR); rond(ctx, 40, yc + 6, 7, "#3A3C4A", NOIR, 1.8); rond(ctx, 38, yc + 4, 2, "rgba(255,255,255,.6)"); const mx = mel(34, 56, Math.min(1, bl * 2.2)), my = mel(322, yc + 22, Math.min(1, bl * 2.2)); if (debout) manche(mx + 14, my + 12, 200, 380, 54); else manche(mx + 12, my + 16, 150, 480, 54); gant(mx, my, -1, 0.96, 0.25);
      // L'étui saute, tournoie, luit et retombe sur le tapis, où il reste.
      const etui = (x, y, a, e) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(e, e); const g = ctx.createLinearGradient(-4, 0, 4, 0); g.addColorStop(0, "#A8741E"); g.addColorStop(0.35, "#FFE9A8"); g.addColorStop(1, "#C98E2C"); ctx.fillStyle = g; ctx.strokeStyle = NOIR; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(-4, -10, 8, 20, 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#7A5212"; ctx.fillRect(-4.6, 7, 9.2, 3); ctx.restore(); };
      if (ba > 0.13 && ba < 0.9 && s.coupT) { const u = ba - 0.13, y = 236 - 300 * u + 900 * u * u; etui(20 + 170 * u, y, u * 15, 1.25); }
      if (ba < 0.9 && s.coupT) for (let i = 0; i < 4; i++) { const u = ba / 0.9; ctx.fillStyle = "rgba(240,244,255," + 0.42 * (1 - u) + ")"; ctx.beginPath(); ctx.arc((i - 1.5) * 8 * (1 + u * 2) + (q.vent || 0) * 5 * u, 30 - 34 * u - i * 5 * u, 5 + 17 * u, 0, 6.3); ctx.fill(); } ctx.restore();
    }
    // La visée : l'œilleton arrière n'est qu'un anneau fin et clair ; au centre le guidon et son anneau. Tout autour, le décor reste net et lumineux.
    function visee(rx, ry, q, debout, dt) {
      const k = Math.min(1, 9 * dt); oeX += (rx - oeX) * k; oeY += (ry - oeY) * k; const x = rx + (rx - oeX) * 0.5, y = ry + (ry - oeY) * 0.5, R1 = (debout ? 84 : 70) * (1 + (calme ? 0 : 0.035 * Math.sin(q.phb || 0) * (1 - q.damp))); rond(ctx, x, y, R1, null, "rgba(38,7,109,.34)", 7); rond(ctx, x, y, R1, null, "rgba(255,251,242,.96)", 3.4);
      const cal = q.apnee && q.damp > 0.8 && q.kick < 0.25 && q.ta < (q.tient || 3), tun = debout ? 47 : 30, ann = debout ? 35 : 18.5; rond(ctx, rx, ry, tun, null, N, 4.2); rond(ctx, rx, ry, tun - 1, null, "rgba(255,255,255,.5)", 1.2); for (const c of [-1, 1]) { ctx.fillStyle = N; ctx.fillRect(rx + c * (tun + ann) / 2 - (tun - ann) / 2, ry - 1.2, tun - ann, 2.4); } ctx.fillRect(rx - 1.8, ry + ann, 3.6, tun - ann); rond(ctx, rx, ry, ann, null, N, 5); rond(ctx, rx, ry, ann, null, cal ? TROIS[0] : C, 2.6);
      if (cal) for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; ligne(ctx, [[rx + Math.cos(a) * (tun + 6), ry + Math.sin(a) * (tun + 6)], [rx + Math.cos(a) * (tun + 13), ry + Math.sin(a) * (tun + 13)]], TROIS[0], 3.4, N); }
      ancre = { x, y, r: R1 }; if (!s.st || q.clos) return;
      // Le souffle retenu : un filet bleu qui fait le tour de l'anneau et se vide.
      if (q.apnee) { const u = borne(1 - q.ta / (q.tient || 3), 0, 1), c = u > 0.5 ? "#8FE3FF" : u > 0.22 ? TROIS[1] : TROIS[2]; ctx.lineCap = "round"; ctx.strokeStyle = c; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(x, y, R1, -1.571, -1.571 + 6.283 * u); ctx.stroke(); }
      // La cible attendue est hors du champ : un chevron doré dit de quel côté glisser.
      { const o = q.or, i = q.ordre && q.suivi ? suivant(q) : o && (o.e === 1 || o.e === 2) ? o.i : -1, X = i >= 0 ? 180 + BX[i] * UP - camU * UP : 180; if (X < 24 || X > W - 24) { const c = X < 180 ? -1 : 1, xb = 180 + c * 160; for (const [w, cc] of [[12, N], [6.5, "#FFC21A"]]) { ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(xb - c * 8, y - 14); ctx.lineTo(xb + c * 5, y); ctx.lineTo(xb - c * 8, y + 14); ctx.stroke(); } } }
      if (T.vent) { const v = q.vent, n1 = Math.abs(v) / 4, sg = Math.sign(v), c1 = TROIS[Math.abs(v) < 1.6 ? 0 : Math.abs(v) < 4.5 ? 1 : 2], yv = q.duel ? 130 : 88, x = q.duel ? 62 : 190; ctx.fillStyle = "rgba(38,7,109,.55)"; ctx.beginPath(); ctx.roundRect(x - 48, yv - 13, 96, 26, 13); ctx.fill(); if (n1 < 0.25) rond(ctx, x, yv, 5, c1, N, 2); else { const l = 10 + n1 * 11; for (const [w, cc] of [[9, N], [4.6, c1]]) { ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - sg * l, yv); ctx.lineTo(x + sg * l, yv); ctx.moveTo(x + sg * (l - 7), yv - 7); ctx.lineTo(x + sg * l, yv); ctx.lineTo(x + sg * (l - 7), yv + 7); ctx.stroke(); } } }
    }
    // L'idée du jour, dessinée sur les cibles.
    function decoDe(q) {
      if (q.clos) return; const bat = calme ? 0 : 2 * Math.sin(tv * 7), o = q.or; if (q.idee === "calme") { const niv = prix(s); return () => ({ niv }); }
      if (q.ordre && q.suivi) { const v = suivant(q); return i => ({ num: q.ordre.indexOf(i) + 1, vise: i === v, bat }); }
      if (o && (o.e === 1 || o.e === 2)) return i => i === o.i ? { or: o.e, reste: borne(o.t / (o.e === 1 ? REG.or.annonce : REG.or.ouvert), 0, 1) } : 0;
    }
    // Le voisin du duel : son petit caisson posé sur la butte, sa tête et son nom ; il sort dès ses cinq cibles.
    function voisin(x, D, r) {
      const y = 112, a = D.etat; caisson(ctx, L0, x, y, 0.36, [0, 1, 2, 3, 4].map(i => i < D.n ? { e: 0.2 } : null), r); const t = a > 0 ? "battu" : a < 0 ? "sorti !" : D.r.nom; ctx.font = "800 12px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 34; ctx.fillStyle = a < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.85)"; ctx.beginPath(); ctx.roundRect(x - l / 2, y - 45, l, 22, 11); ctx.fill(); rond(ctx, x - l / 2 + 12, y - 33, 7, PEAU, N, 1.2); coiffe(ctx, x - l / 2 + 12, y - 34, 7, D.r, 1); texte(ctx, t, x + 9, y - 33, 12, C);
    }
    /* --- Le tableau : place, temps, parcours, pouls, effort --- */
    const chrono = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return (m ? m + ":" : "") + String(Math.floor(t % 60)).padStart(m ? 2 : 1, "0") + "," + Math.floor(t * 10 % 10); }, duree = t => (t < 60 ? "" : Math.floor(t / 60) + " min ") + virgule(Math.floor(t * 100 + 1e-6) / 100 % 60, 2) + " s";
    // En haut : la place, le chrono, la marque à battre ; dessous, toute la course en une bande.
    const XA = A => 14 + (W - 28) * borne(A / T.suite.length, 0, 1);
    function radar() {
      const y = HB - 11; ctx.fillStyle = "#1B0552"; ctx.fillRect(0, HB - 22, W, 22); ctx.fillStyle = "rgba(143,199,232,.35)"; ctx.beginPath(); ctx.roundRect(14, y - 3, W - 28, 6, 3); ctx.fill(); const c = teinteM(), m = XA(avance(s)), parti = s.phase !== "feux", tc = moment(s); ctx.fillStyle = c ? rgb(c) : Y; ctx.beginPath(); ctx.roundRect(14, y - 3, Math.max(6, m - 14), 6, 3); ctx.fill();
      T.suite.forEach(([, f], i) => { const x = XA(i + ("cd".includes(f) ? 0.85 : 1)); if (f === "a") for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) { ctx.fillStyle = (a + b) % 2 ? C : "#8A7BC0"; ctx.fillRect(x - 1 + a * 3, y - 6 + b * 3, 3, 3); } else if (f === "r") rond(ctx, x, y, 4.4, V, C, 1.2); else { rond(ctx, x, y, 5, C); rond(ctx, x, y, 3, R); rond(ctx, x, y, 1.1, C); } });
      if (MIEUX && parti) rond(ctx, XA(ombreA(tc)), y, 4.6, null, "#CFE6FF", 1.6); const v = vise(), pion = (r, x, k) => { rond(ctx, x, y, k, r.a, N, 1.2); ctx.fillStyle = r.b; ctx.beginPath(); ctx.arc(x, y, k - 1, 0, 3.1416); ctx.fill(); }; for (const r of s.riv) if (r !== v && !(r.outT !== undefined && s.t > r.outT)) pion(r, XA(rival(s, r, tc).A), 4); if (v) { const x = XA(rival(s, v, tc).A); rond(ctx, x, y, 8.4, O, N, 1); pion(v, x, 5.4); } rond(ctx, m, y, 7, Y, C, 2); ctx.fillStyle = N; ctx.beginPath(); ctx.moveTo(m - 2.2, y - 3.6); ctx.lineTo(m + 3.8, y); ctx.lineTo(m - 2.2, y + 3.6); ctx.fill();
    }
    // Le rival à surveiller : celui qui tient la dernière place qualificative, ou celui qui menace la vôtre.
    const vise = () => { const Li = s.riv[0]; if (Li.lievre) return Li; const t = moment(s), L = enCourse(s).filter(r => r.outT === undefined || s.t < r.outT).sort((a, b) => rival(s, b, t).A - rival(s, a, t).A); return L[Math.min(L.length, T.k) - 1]; };
    // Votre meilleur passage sur cet appareil, rangé par joueur et par niveau : une silhouette pâle le recourt avec vous.
    const CLT = (() => { const k = "pm-biathlon-temps"; try { return window.PharmacoAcces && PharmacoAcces.cle ? PharmacoAcces.cle(k) : k; } catch (e) { return k; } })(), lireT = () => { try { return JSON.parse(localStorage.getItem(CLT)) || {}; } catch (e) { return {}; } }, PASSE = [], MIEUX = (L => Array.isArray(L) && L.length > 3 && L.every(p => Array.isArray(p) && p.length > 2 && p.every(Number.isFinite)) ? L : null)(lireT()[s.n]);
    const ombreP = t => { let a = [0, 0, 0]; for (const b of MIEUX) { if (b[1] >= t) { const u = (t - a[1]) / Math.max(0.01, b[1] - a[1]); return [mel(a[0], b[0], u), mel(a[2], b[2], u)]; } a = b; } return [T.suite.length, 0]; }, ombreA = t => ombreP(t)[0];
    const noter = () => { const A = avance(s); if (!PASSE.length || A - PASSE[PASSE.length - 1][0] >= 0.03) PASSE.push([+A.toFixed(3), +moment(s).toFixed(2), +s.x.toFixed(2)]); }, garderT = () => { if (!s.arrivee || MIEUX && s.tA >= MIEUX[MIEUX.length - 1][1]) return; PASSE.push([T.suite.length, +s.tA.toFixed(2), 0]); try { const M = lireT(); M[s.n] = PASSE; localStorage.setItem(CLT, JSON.stringify(M)); } catch (e) { } };
    // Où court cette silhouette sur la boucle présente : [mètre, écart], ou rien.
    const spectre = () => { if (!MIEUX || s.phase !== "ski" || s.pen > 0 || clos) return null; const [A, x] = ombreP(moment(s)), f = (A - s.L) / 0.8; if (f <= 0 || f >= 1) return null; const d = f * Tv.L; return Math.abs(d - dv) < 0.5 || d < dv - 5 || d > dv + 60 ? null : [d, x]; }, nommeR = q => { ctx.font = "800 10px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const y = q[1] - 2.25 * q[2]; ctx.globalAlpha = 0.85; ctx.fillStyle = "#E6F2FF"; ctx.beginPath(); ctx.roundRect(q[0] - 32, y - 7, 64, 14, 7); ctx.fill(); texte(ctx, "Mon record", q[0], y + 0.5, 10, N); ctx.globalAlpha = 1; }, PALE = { a: "#BFD9F5", b: "#E6F2FF", coiffe: "pompon", fant: 1 };
    function tableau() { radar();
      const HB = 40, g = ctx.createLinearGradient(0, 0, 0, HB); g.addColorStop(0, "#1B0552"); g.addColorStop(1, N); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HB); const parti = s.phase !== "fiche" && s.phase !== "feux", pc = place(s), Li = s.riv[0].lievre ? s.riv[0] : null, dl = Li && parti ? rival(s, Li, moment(s)).A - avance(s) : 0, bon = T.k ? pc <= T.k : dl <= 0, pale = "rgba(255,251,242,.75)";
      if (!parti) texte(ctx, "Prêt", 12, 21, 18, Y, "left"); else if (Li) { texte(ctx, bon ? "Devant" : "Derrière", 12, 15, 16, bon ? TROIS[0] : TROIS[1], "left"); texte(ctx, "le lièvre", 12, 30, 9.5, pale, "left"); } else { texte(ctx, rang(pc), 12, 21, 24, bon ? TROIS[0] : TROIS[1], "left"); texte(ctx, "sur " + (1 + enCourse(s).filter(r => r.outT === undefined || s.t < r.outT).length), 50, 25, 11, pale, "left"); }
      const lim = s.sorties && s.sorties.find(o => o.i === s.L), la = lim && parti && lim.t - s.t < 22; texte(ctx, chrono(s.arrivee ? s.tA : moment(s)) + (s.arrivee ? Math.floor((s.tA * 100 + 1e-6) % 10) : ""), W / 2, la || s.penal || MIEUX && parti ? 15 : 21, 22, C); if (la) texte(ctx, "éliminé dans " + Math.max(0, Math.ceil(lim.t - s.t)) + " s", W / 2, 32, 9.5, lim.t - s.t < 7 ? "#FF9A7A" : Y); else if (MIEUX && parti && s.phase !== "fin") { const A = avance(s); let a = [0, 0], tr = MIEUX[MIEUX.length - 1][1]; for (const b of MIEUX) { if (b[0] >= A) { tr = mel(a[1], b[1], (A - a[0]) / Math.max(1e-6, b[0] - a[0])); break; } a = b; } const e = moment(s) - tr; texte(ctx, "record " + (e > 0 ? "+" : "\u2212") + virgule(Math.abs(e), 1) + " s", W / 2, 32, 10, e > 0 ? TROIS[1] : TROIS[0]); } else if (s.penal) texte(ctx, "dont " + virgule(s.penal, s.penal % 1 ? 1 : 0) + " s de ratés", W / 2, 32, 9, "#FFB59E");
      const vi = T.k && parti ? vise() : null; texte(ctx, vi ? (bon ? "derrière : " : "devant : ") + vi.nom : "à battre", W - 12, 10, 9.5, vi && !bon ? "#FFC9A0" : pale, "right"); texte(ctx, T.k ? rang(T.k) + (T.k > 1 ? " place" : "") : chrono(T.tq), W - 12, 25, 16, Y, "right");
    }
    const coeurJ = (x, y, c) => { const e = 1.05 + (calme ? 0 : 0.3 * Math.exp(-(tv - battT) / 0.13)); ctx.save(); ctx.translate(x, y); ctx.scale(e, e); picto(ctx, "pouls", 0, 0, 14, c, { fond: true, vif: true }); ctx.restore(); };
    // Au bord de l'écran, deux éprouvettes graduées : à gauche le cœur et son pouls, à droite les jambes et la vitesse. Au tir, les balles prennent la place des jambes.
    let JY = 206; const JH = 158, tube = (x, u, niv, zones, vif) => {
      ctx.fillStyle = "rgba(38,7,109,.62)"; ctx.beginPath(); ctx.roundRect(x - 10, JY - 6, 20, JH + 12, 10); ctx.fill(); ctx.strokeStyle = vif ? TROIS[2] : "rgba(255,251,242,.88)"; ctx.lineWidth = vif ? 3 : 1.7; ctx.stroke(); const Yp = v => JY + JH * (1 - v), h = Math.max(0, JY + JH - Yp(u));
      for (const [a, z, c] of zones) { ctx.fillStyle = c; ctx.fillRect(x - 6.5, Yp(z), 13, Yp(a) - Yp(z)); if (z < 1) { ctx.fillStyle = "rgba(255,251,242,.9)"; ctx.fillRect(x - 6.5, Yp(z) - 0.8, 13, 1.6); } }
      if (h > 1) { ctx.fillStyle = TROIS[niv]; ctx.beginPath(); ctx.roundRect(x - 6.5, Yp(u), 13, h, [3, 3, 6.5, 6.5]); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillRect(x - 4.4, Yp(u) + 3, 2.4, Math.max(0, h - 9)); }
    }, plaquette = (x, l, t, px) => { ctx.fillStyle = "rgba(38,7,109,.82)"; ctx.beginPath(); ctx.roundRect(x, JY + JH + 12, l, 24, 12); ctx.fill(); texte(ctx, t, x + l / 2 + (px ? 0 : 11), JY + JH + 25, px || 12.5, C); }, ZV = "rgba(92,240,160,.26)", ZO = "rgba(255,176,58,.26)", ZR = "rgba(255,90,60,.46)";
    function jauges(cote) {
      const tir = s.phase === "tir" || s.phase === "releve", b = s.pouls; JY = tir ? 318 : 206; const p = v => borne((v - 70) / 130, 0, 1), s1 = tir ? REG.vert : REG.calme, s2 = tir ? REG.orangeT : REG.rouge, niv = b > s2 ? 2 : b > s1 ? 1 : 0;
      if (cote < 0) { tube(18, p(b), niv, [[0, p(s1), ZV], [p(s1), p(s2), ZO], [p(s2), 1, ZR]], !tir && niv === 2); plaquette(4, 58, String(Math.round(b))); return coeurJ(18, JY + JH + 24, TROIS[niv]); } if (tir) return munitions();
      const j = s.jambes, vide = s.coton > 0, nj = vide || j < 0.22 ? 2 : j < 0.5 ? 1 : 0; tube(W - 18, vide ? 0.03 : j, nj, [[0, 0.22, ZR], [0.22, 0.5, ZO], [0.5, 1, ZV]], vide || j < 0.15); picto(ctx, "energie", W - 18, JY - 20, 15, TROIS[nj], { fond: true, vif: true }); plaquette(W - 60, 57, s.phase === "ski" ? Math.round(s.v * 3.6) + " km/h" : "0 km/h", 11.5);
    }
    // Les balles, en colonne à droite ; dessous, celles de secours, bleues.
    function munitions() {
      const q = s.st; if (!q || q.clos) return; const tot = q.max + q.pioche, x = W - 18, y0 = 334, pio = q.arme > 0 && q.tirs >= q.max; ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(x - 13, y0 - 15, 26, tot * 21 + 10, 13); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.88)"; ctx.lineWidth = 1.5; ctx.stroke();
      for (let i = 0; i < tot; i++) { ctx.globalAlpha = i >= q.tirs ? 1 : 0.25; balleC(ctx, x, y0 + 2 + i * 21, 0.92, i < q.max ? "#E2B04A" : "#8FE3FF"); } ctx.globalAlpha = 1; if (pio) { const y = y0 + 2 + q.tirs * 21; ctx.strokeStyle = TROIS[1]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 14, -1.57, -1.57 + 6.283 * (1 - q.arme / REG.pioche)); ctx.stroke(); }
    }
    // L'allure, sous le skieur : trois zones qui ne bougent pas, un curseur qui suit la main. Le liseré vert du curseur se remplit tant que le rythme est tenu.
    const TENU = ["Récupération tenue", "Rythme tenu", "Attaque tenue"], CA = ["#6FD0FF", "#FFE9A8", "#FF8F45"], XA0 = 52, XA1 = 308, YA = 540, xa = a => mel(XA0, XA1, borne(a, 0, 1.12) / 1.12); let aV = 0, battus = { "-1": -9, 1: -9 };
    // Un mot dans sa pastille, peint une fois.
    const motG = (mot, x, y, coul) => { ctx.font = "800 13px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.ceil(ctx.measureText(mot).width) + 18; garde("m" + mot + coul, 1, 0, 0, l, 21, () => { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(0, 0, l, 21, 10.5); ctx.fill(); texte(ctx, mot, l / 2, 11, 13, coul); }, x - l / 2, y - 10.5); };
    function allureJ(dt) {
      if (clos || s.phase !== "ski" && s.phase !== "feux") return; aV += ((s.phase === "ski" ? s.a || 0 : 0) - aV) * Math.min(1, 16 * dt); if (s.vir) return guideVirage();
      garde("allure", 1, XA0 - 34, YA - 18, XA1 - XA0 + 68, 40, () => {
        ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.beginPath(); ctx.roundRect(XA0 - 7, YA - 14, XA1 - XA0 + 14, 28, 14); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(XA0 - 5, YA - 12, XA1 - XA0 + 10, 24, 12); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(XA0 - 2, YA - 9, XA1 - XA0 + 4, 18, 9); ctx.clip();
        for (const [a, b, c] of [[-0.1, ZA[0], CA[0]], [ZA[0], ZA[1], CA[1]], [ZA[1], 1.02, CA[2]], [1.02, 1.3, "#E8412B"]]) { const x0 = a < 0 ? XA0 - 3 : xa(a), x1 = b > 1.2 ? XA1 + 3 : xa(b), g = ctx.createLinearGradient(0, YA - 9, 0, YA + 9); g.addColorStop(0, fonce(c, 0.3)); g.addColorStop(0.5, c); g.addColorStop(1, fonce(c, -0.2)); ctx.fillStyle = g; ctx.fillRect(x0, YA - 9, x1 - x0 - (b > 1.2 ? 0 : 1.6), 18); } ctx.restore();
        for (const [a, b, t] of [[0, ZA[0], "récupère"], [ZA[0], ZA[1], "rythme"], [ZA[1], 1.02, "attaque"]]) texte(ctx, t, (xa(a) + xa(b)) / 2, YA + 0.8, 11.5, N);
      });
      // Chaque poussée allume son côté, à l'instant même.
      for (const S of [-1, 1]) { const u = (tv - battus[S]) / 0.24, x = S < 0 ? XA0 - 21 : XA1 + 21; ctx.globalAlpha = u < 1 ? 1 : 0.42; for (const [w, c] of [[8, N], [4, u < 1 ? s.verdict === "vite" ? TROIS[2] : s.verdict === "tenu" ? TROIS[0] : Y : C]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; const e = u < 1 && !calme ? 3 * (1 - u) : 0; ctx.beginPath(); ctx.moveTo(x - S * 4 + S * e, YA - 8); ctx.lineTo(x + S * 4 + S * e, YA); ctx.lineTo(x - S * 4 + S * e, YA + 8); ctx.stroke(); } } ctx.globalAlpha = 1;
      // Le curseur : un jeton au-dessus de la réglette, son index dedans ; la zone reste lisible.
      const x = xa(aV), y = YA - 27, c = s.coton > 0 ? TROIS[2] : aV > 1.02 ? "#E8412B" : CA[nivDe(aV)], u = s.tenuT / REG.palier % 1; ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - 7, y + 10); ctx.lineTo(x + 7, y + 10); ctx.lineTo(x + 2, YA + 9); ctx.lineTo(x - 2, YA + 9); ctx.closePath(); ctx.stroke(); ctx.fill();
      rond(ctx, x, y, 16.5, N); rond(ctx, x, y, 14, c, C, 2.2); picto(ctx, "energie", x, y, 15, N, { vif: true }); if (s.tenuT > 0) { ctx.lineCap = "round"; ctx.strokeStyle = TROIS[0]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 17, -1.571, -1.571 + 6.283 * Math.max(0.04, u)); ctx.stroke(); }
      const mot = s.phase !== "ski" ? "" : s.coton > 0 ? "Jambes vides" : s.schuss ? "En position : on recharge" : s.tenuT > 0.9 && s.f > 0 ? TENU[s.niv] : ""; if (mot) motG(mot, 180, YA + 32, s.coton > 0 ? TROIS[2] : s.schuss ? CA[0] : TROIS[0]);
    }
    // En virage, le doigt place les skis : deux flèches et la trace à suivre, rien d'autre.
    function guideVirage() { const p = lire(Tv, Tv.tr, dIci(s) + s.v * 0.4) / REG.doigt, x = 180 + p * GV, xm = 180 + borne(s.doigt, -1.1, 1.1) * GV, bon = s.dansTrace; ligne(ctx, [[180 - 1.05 * GV, YA], [180 + 1.05 * GV, YA]], "rgba(38,7,109,.8)", 24); ligne(ctx, [[x - 20, YA], [x + 20, YA]], bon ? TROIS[0] : "#8FE3FF", 16); rond(ctx, xm, YA, 13, C, N, 3); for (const S of [-1, 1]) ligne(ctx, [[xm + S * 4, YA - 4], [xm + S * 8, YA], [xm + S * 4, YA + 4]], N, 2.4); motG(bon ? "Dans la trace" : "Glissez vers la trace", 180, YA + 32, bon ? TROIS[0] : "#8FE3FF"); }
    // Le profil de la boucle, d'un bout à l'autre : la couleur dit où l'effort rapporte (orange, attaquer ; crème, tenir ; bleu, récupérer). Le tir, le relais ou l'arrivée au bout.
    const XR0 = 14, XR1 = 336, reliefH = P1 => { const k = "r" + P1.nom + s.L; if (PLANS[k]) return PLANS[k]; const A = []; for (let i = 0; i <= P1.L; i++) A.push(lire(P1, P1.alt, i)); const a0 = Math.min(...A), a1 = Math.max(...A), e = Math.min(9, 25 / Math.max(0.6, a1 - a0)); return PLANS[k] = A.map(v => (v - a0) * e); }, PLANS = {};
    function profilH() {
      if (clos || s.phase !== "ski" && s.phase !== "feux" && s.phase !== "pose" || s.pen > 0) return; const P1 = pisteDe(s, s.L), R0 = reliefH(P1), fin = T.suite[s.L][1], y0 = HB + 50, X = d => mel(XR0, XR1, borne(d / P1.L, 0, 1)), Yr = d => { const u = borne(d, 0, P1.L), i = Math.min(P1.L - 1, Math.floor(u)); return y0 - 5 - mel(R0[i], R0[i + 1], u - i); };
      garde("profil", s.L + "/" + leger, 5, HB + 3, W - 10, 54, () => {
        ctx.fillStyle = "rgba(38,7,109,.6)"; ctx.beginPath(); ctx.roundRect(5, HB + 4, W - 10, 52, 12); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.55)"; ctx.lineWidth = 1.4; ctx.stroke();
        let i = 0; while (i < P1.L) { const z = zone(P1, i + 0.5, fin); let j = i; while (j < P1.L && zone(P1, j + 0.5, fin) === z) j++; ctx.fillStyle = CA[z]; ctx.beginPath(); ctx.moveTo(X(i), y0); for (let q = i; q <= j; q++) ctx.lineTo(X(q), Yr(q)); ctx.lineTo(X(j), y0); ctx.fill(); i = j; }
        ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = C; ctx.lineWidth = 2.6; ctx.beginPath(); for (let q = 0; q <= P1.L; q++) q ? ctx.lineTo(X(q), Yr(q)) : ctx.moveTo(X(q), Yr(q)); ctx.stroke();
        if (T.n >= REG.virages) for (const o of P1.vir) { const x = X((o.a + o.b) / 2), y = y0 - 7; ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x - 7, y + 3); ctx.quadraticCurveTo(x - 4, y - 5, x, y - 1); ctx.quadraticCurveTo(x + 4, y + 4, x + 7, y - 4); ctx.stroke(); }
        texte(ctx, "Boucle " + (s.L + 1) + " sur " + T.suite.length, 13, HB + 13, 10, C, "left");
        const x = XR1 + 2, y = Yr(P1.L) - 9; if (fin === "a") for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { ctx.fillStyle = (a + b) % 2 ? N : C; ctx.fillRect(x - 7 + b * 4, y - 6 + a * 4, 4, 4); } else if (fin === "r") rond(ctx, x, y, 6.5, V, C, 1.8); else { rond(ctx, x, y, 7.5, C, N, 1.4); rond(ctx, x, y, 4.6, R); rond(ctx, x, y, 1.7, C); }
      });
      const m = X(s.d); ctx.fillStyle = "rgba(20,4,70,.5)"; ctx.beginPath(); ctx.moveTo(XR0, y0); for (let q = 0; q < s.d; q += 2) ctx.lineTo(X(q), Yr(q)); ctx.lineTo(m, Yr(s.d)); ctx.lineTo(m, y0); ctx.fill();
      for (const r of s.riv) { const q = vuRival(s, r); if (q.L === s.L && (q.etat === "ski" || q.etat === "tir")) { rond(ctx, X(q.d), Yr(q.d) - 3, 3.6, r.a, N, 1.2); } }
      ligne(ctx, [[m, y0], [m, Yr(s.d) - 4]], C, 1.6); rond(ctx, m, Yr(s.d) - 6, 6.4, Y, N, 2); texte(ctx, Math.max(0, Math.ceil(P1.L - s.d)) + " m", W - 13, HB + 13, 11.5, C, "right");
    }
    // La glisse prend la couleur du palier : bleue à x2, turquoise à x3, dorée à x4 ou pendant une relance.
    const PALM = [[255, 251, 242], [143, 227, 255], [64, 224, 196], [255, 202, 60]], teinteM = () => s.relance > 0 || s.mult >= 4 ? PALM[3] : s.mult >= 2 ? PALM[Math.floor(s.mult) - 1] : null; let palierT = -9;
    // Les deux rails laissés par les skis : ils serpentent d'un appui à l'autre, et brillent quand la série est haute.
    const RAILS = []; function railler() { const T1 = ici(s), d = dIci(s), nom = T1.nom + s.L; if (vp !== RAILS.vp) { RAILS.length = 0; RAILS.vp = vp; } if (RAILS.nom !== nom || RAILS.length && d < RAILS[RAILS.length - 1][0]) { RAILS.length = 0; RAILS.nom = nom; } if (s.phase === "ski" && (!RAILS.length || d - RAILS[RAILS.length - 1][0] > 0.3)) { RAILS.push([d, s.x + (s.vir ? 0 : balance() * 0.2), s.schuss ? 0.14 : 0.13 + 0.12 * Math.exp(-s.tPush / 0.2)]); if (RAILS.length > 34) RAILS.shift(); } }
    function sillage() {
      if (RAILS.length < 3 || s.phase !== "ski") return; const c = teinteM(); ctx.lineCap = ctx.lineJoin = "round"; for (const S of [-1, 1]) { const Q = []; for (const [d, x, e] of RAILS) { const q = P3(d, x + S * e, 0.012); if (q && q[3] > 1.4 && q[0] > -60 && q[0] < W + 60) Q.push(q); } if (Q.length < 2) continue; const h = Q[Q.length - 1], l = 0.05 * h[2]; for (const [w, cc] of c ? [[5, rgb(c, 0.28)], [2.4, rgb(c, 0.75)], [0.8, "rgba(255,255,255,.95)"]] : [[1.6, rgb(L0.ombre, 0.7)], [0.7, rgb(L0.clair, 0.8)]]) { ctx.strokeStyle = cc; ctx.lineWidth = Math.max(1, w * l); ctx.beginPath(); Q.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } }
    }
    // La vitesse, en filets au bord de l'image, à la couleur de la série.
    function filetsV() { const c = teinteM(), f = borne((s.v - 6.5) / 4, 0, 1) * (c ? 1 : 0.45); if (calme || f < 0.1 || s.phase !== "ski" || leger > 2) return; ctx.lineCap = "round"; ctx.lineWidth = 2.6; for (let i = 0; i < 10; i++) { const u = (i * 0.37 + tv * 1.7) % 1, l = 26 + i % 3 * 16, a = f * 0.7 * Math.sin(Math.PI * u); ctx.strokeStyle = rgb(c || [255, 255, 255], a); let x, y, dx, dy; if (vp) { x = W + 30 - u * (W + 90); y = i % 2 ? HB + 26 + i * 9 : 330 + i * 9; dx = 1; dy = 0; } else { const S = i % 2 ? 1 : -1, an = 0.25 + (i * 0.618 % 1) * 0.9, r1 = 120 + 160 * u; dx = S * Math.cos(an); dy = Math.sin(an); x = 180 + dx * r1; y = 250 + dy * r1; } ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx * l, y + dy * l); ctx.stroke(); } }
    // Les points s'envolent d'où ils ont été gagnés, avec leur raison, puis filent rejoindre le total, en haut.
    const ENVOLS = []; function envoler() { if (clos) { s.gains.length = ENVOLS.length = 0; return; } for (const o of s.gains.splice(0)) { if (!o.m) continue; const tir = s.st && s.phase !== "ski" && s.phase !== "pose", de = tir && eclat && tv - eclat.t < 0.05 ? [180 + (eclat.x - camU) * UP, (s.st.k === "d" ? 244 : 228) - 46] : tir ? [180, 190] : [ancre.x, ancre.y - ancre.r * 0.95]; const mm = ENVOLS.find(e => e.mot === o.m && tv - e.t < 0.7); if (mm) { mm.v += o.p; mm.p = "+" + mm.v; continue; } for (const e of ENVOLS) if (tv - e.t < 1) e.n++; ENVOLS.push({ t: tv, n: 0, x: de[0], y: Math.max(HB + 80, de[1] - 20), mot: o.m, v: o.p, p: "+" + o.p, gros: /or|parfait|Cinq|relance|Duel|rein|Bascule/.test(o.m) }); if (ENVOLS.length > 6) ENVOLS.shift(); } }
    function envols() {
      for (let i = ENVOLS.length - 1; i >= 0; i--) { const e = ENVOLS[i], a = tv - e.t, u = a / 1.25; if (u >= 1) { ENVOLS.splice(i, 1); continue; } const k = (calme ? 1 : a < 0.16 ? 0.6 + 3.4 * a : Math.max(1, 1.14 - (a - 0.16))) * (u > 0.72 ? 1 - 0.6 * (u - 0.72) / 0.28 : 1), w = doux((u - 0.72) / 0.28), x = mel(e.x, W / 2, w), y = mel(e.y - (calme ? 0 : 16 * u) - 25 * e.n, HB - 8, w); if (y < HB + 4 && w < 0.5) continue; if (!e.c || e.vu !== e.v) { const px = e.gros ? 21 : 16, po = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif", z = cv.width / W; ctx.font = po; const l1 = ctx.measureText(e.mot + " ").width, l = l1 + ctx.measureText(e.p).width, c = toile((l + 10) * z, (px + 14) * z), g = c.getContext("2d"); g.setTransform(z, 0, 0, z, 5 * z, 0); g.font = po; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = 5; const m = (px + 14) / 2; g.strokeText(e.mot, 0, m); g.strokeText(e.p, l1, m); g.fillStyle = C; g.fillText(e.mot, 0, m); g.fillStyle = "#FFD65A"; g.fillText(e.p, l1, m); e.c = c; e.vu = e.v; e.l = l + 10; e.h = px + 14; } const bd = e.l / 2 + 30; ctx.globalAlpha = Math.min(1, (1 - u) * 5); ctx.drawImage(e.c, borne(x, bd, W - bd) - e.l * k / 2, y - e.h * k / 2, e.l * k, e.h * k); ctx.globalAlpha = 1; }
    }
    // Le tour de pénalité, bien annoncé : un anneau qui se ferme à mesure qu'on tourne, et le compte des tours.
    function penalite() {
      if (!(s.pen > 0) || clos) return; const tot = Math.round(s.pen0 / REG.anneau), fait = (s.pen0 - s.pen) / REG.anneau, i = Math.min(tot, Math.floor(fait) + 1), x = 180, y = HB + 27; ctx.fillStyle = "rgba(178,38,28,.94)"; ctx.strokeStyle = C; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(x - 62, y - 19, 132, 38, 19); ctx.fill(); ctx.stroke();
      ctx.lineCap = "round"; rond(ctx, x - 42, y, 11.5, null, "rgba(255,255,255,.35)", 4.4); ctx.strokeStyle = C; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(x - 42, y, 11.5, -1.571, -1.571 + 6.283 * (fait % 1)); ctx.stroke(); texte(ctx, "Pénalité", x + 17, y - 7, 13, C); texte(ctx, "tour " + i + " sur " + tot, x + 17, y + 9, 12, "#FFD9C9");
    }
    // Au pas de tir, ce que la course vous a laissé : le cœur, les jambes, le rythme. Chacun fait bouger la mire à sa façon, et s'apaise.
    function forme() {
      const q = s.st; if (s.phase !== "tir" || !q || q.clos) return; const L = [["pouls", s.pouls <= REG.vert ? 0 : s.pouls <= REG.orangeT ? 1 : 2, "cœur"], ["energie", s.jambes > 0.6 ? 0 : s.jambes > 0.3 ? 1 : 2, "jambes"], ["rythme", q.irr < 0.3 ? 0 : q.irr < 0.55 ? 1 : 2, "rythme"]];
      ctx.fillStyle = "rgba(38,7,109,.66)"; ctx.beginPath(); ctx.roundRect(5, HB + 5, 112, 46, 11); ctx.fill(); L.forEach(([p, v, m], i) => { const x = 24 + i * 37; picto(ctx, p, x, HB + 20, 15, TROIS[v], { vif: true }); texte(ctx, m, x, HB + 36, 8.6, C); for (let j = 0; j < 3; j++) { ctx.fillStyle = j < 3 - v ? TROIS[v] : "rgba(255,251,242,.22)"; ctx.fillRect(x - 11 + j * 7.6, HB + 43, 6.2, 3.4); } });
    }
    // Le multiplicateur, à côté de la tête du skieur, et au-dessus des balles au tir : il grossit et change de couleur à chaque palier.
    function multiple() {
      if (s.mult !== multVu) { if (s.mult > multVu) { multT = tv; if (Math.floor(s.mult) > Math.floor(multVu)) palierT = tv; } else multBas = tv; multVu = s.mult; } const tir = s.phase === "tir" || s.phase === "releve", bas = tv - multBas < 0.9 && multBas > multT; if (s.phase === "feux" || s.phase === "pose" || s.mult <= 1 && !bas) return;
      const e = (0.86 + 0.13 * (s.mult - 1)) * (calme ? 1 : 1 + 0.5 * Math.exp(-(tv - multT) / 0.12)), t = "x" + virgule(s.mult, s.mult % 1 ? 1 : 0), x = tir ? W - 34 : borne(ancre.x + ancre.r * 0.62 + 16, 60, W - 74), y = tir ? 294 : Math.max(HB + 84, ancre.y - ancre.r * 0.98), l = 22 + t.length * 9;
      garde("mult" + s.mult + (bas ? "b" : ""), 1, 0, 0, l + 4, 30, () => { ctx.translate(l / 2 + 2, 13); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-l / 2 - 2, -13, l + 4, 29, 14); ctx.fill(); ctx.fillStyle = bas ? TROIS[2] : rgb(PALM[Math.min(3, Math.floor(s.mult) - 1)]); ctx.beginPath(); ctx.roundRect(-l / 2, -13, l, 24, 12); ctx.fill(); texte(ctx, t, 0, 0, 18, bas ? C : N); }, 0, 0, 0); const im = GAR["mult" + s.mult + (bas ? "b" : "")], w = im.c.width / im.e * e, h = im.c.height / im.e * e; ctx.drawImage(im.c, x - w / 2, y - h * 0.44, w, h);
      // Un palier entier franchi : une onde à sa couleur part du skieur, une seule fois.
      const u = (tv - palierT) / 0.7; if (u < 1 && !calme && !tir) { const c = PALM[Math.min(3, Math.floor(s.mult) - 1)]; rond(ctx, ancre.x, ancre.y + ancre.r * 0.2, ancre.r * (0.5 + 1.5 * doux(u)), null, rgb(c, 0.8 * (1 - u)), 9 * (1 - u) + 1); }
    }
    // La dernière ligne droite : l'écart avec le plus proche, qui se resserre ou s'ouvre à vue.
    function enjeu() {
      if (!s.sprint || s.phase !== "ski") return; const t = moment(s), Li = s.riv[0].lievre, L = (Li ? s.riv : enCourse(s)).map(r => [r, rival(s, r, t)]).filter(([, q]) => q.L === s.L && q.etat === "ski").map(([r, q]) => [r, q.d - s.d]).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0], reste = Math.max(0, ici(s).L - s.d), y = HB + 24, k = calme ? 1 : 1 + 0.05 * Math.sin(tv * 9); ctx.save(); ctx.translate(240, y); ctx.scale(k, k); const m = L && Math.abs(L[1]) < 30 ? L[0].nom + (L[1] > 0 ? " à " : ", derrière : ") + virgule(Math.abs(L[1]), 1) + " m" : "Dernière ligne droite"; ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.max(150, ctx.measureText(m).width + 26); ctx.fillStyle = L && L[1] > 0 ? "rgba(190,50,30,.94)" : "rgba(30,120,80,.94)"; ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-l / 2, -14, l, 28, 14); ctx.fill(); ctx.stroke(); texte(ctx, m, 0, -1, 15, C); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(-l / 2 + 14, 9, l - 28, 2.6); ctx.fillStyle = Y; ctx.fillRect(-l / 2 + 14, 9, (l - 28) * (1 - reste / 32), 2.6); ctx.restore();
    }
    // Tant que le geste n'est pas trouvé, un doigt montre le balancement, à une allure moyenne.
    function doigtGuide() { const c = -Math.cos(tv * 4.5), x = 180 + 62 * c, y = YA - 78; ligne(ctx, [[112, y], [248, y]], "rgba(38,7,109,.5)", 7); rond(ctx, x, y + 4, 15, "rgba(255,251,242,.96)", "#7A63C9", 4); rond(ctx, x, y + 4, 7, "#D9CDF6"); }
    // Quel mot d'aide, s'il en reste un à donner.
    function aide() {
      const T1 = ici(s), d = dIci(s), pe = lire(T1, T1.p, d + 4), fin = T.suite[s.L][1], reste = T1.L - s.d, q = s.st, fait = k => { aides[k] = 1; };
      if (s.phase === "tir") { if (q.apnee) fait("tenir"); if (q.res.some(x => x)) fait("lacher"); return q.vol || q.arme > 0 ? "" : !q.apnee ? "tenir" : q.damp > 0.8 && q.kick < 0.3 ? "lacher" : ""; } if (s.phase !== "ski") return "";
      if ((aides.nTenus || 0) >= 4) fait("piste"); if (s.virages) fait("virage"); if (s.vir) return "virage"; if (!aides.piste) return "piste"; if (s.schuss && s.tPush > 1.1) fait("schuss"); if (s.pen > 0) return "";
      if ("cd".includes(fin) && reste < 30 && s.pouls > REG.calme) { if (s.niv === 0) fait("calmer"); return "calmer"; } if (s.attC > 0.9) fait("cote"); if (s.bascules) fait("sommet"); if (s.basc > 0) return "sommet"; if (pe > 0.03 && s.jambes > 0.3 && s.niv < 2) return "cote"; return pe < -0.045 && !s.schuss ? "schuss" : "";
    }
    function pastille(t, y, px, fd, coul, xc) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 16, ctx.measureText(t).width + 24), x = borne(xc || 180, l / 2 + 6, W - l / 2 - 6); ctx.fillStyle = fd; ctx.beginPath(); ctx.roundRect(x - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, x, y + 1, px, coul); }

    /* --- Les commandes --- */
    const touches = {}, xy = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * W, (e.clientY - q.top) / q.height * H]; }; let doigt = null, der = null;
    // Balancer le doigt : chaque retour est une poussée. Tapoter marche aussi : chaque toucher en est une. Seul compte le rythme, jamais l'endroit ni l'ampleur.
    let bal = null; const GV = 96, battre = (c, age) => { if (!pousser(s, c, age)) return; battus[c] = tv; if (s.verdict === "tenu") aides.nTenus = (aides.nTenus || 0) + 1; }, ici1 = () => performance.now();
    const suivre = p => {
      const x = p[0], t1 = ici1(); if (!bal) { bal = { e: x, d: 0, te: t1 }; return; } bal.x = x; if (s.vir) { bal.e = x; bal.d = 0; bal.te = t1; bal.muet = 1; return; }
      if (!bal.d) { if (Math.abs(x - bal.e) > 13) { bal.d = Math.sign(x - bal.e); bal.e = x; bal.te = t1; if (!bal.muet) battre(bal.d, 0); bal.muet = 0; } } else if ((x - bal.e) * bal.d > 0) { bal.e = x; bal.te = t1; } else if ((bal.e - x) * bal.d > 9) { bal.d = -bal.d; battre(bal.d, (t1 - bal.te) / 1000); bal.e = x; bal.te = t1; }
    }, enTir = () => s.phase === "tir" || s.phase === "pose" || s.phase === "releve";
    // En virage, les skis vont où est le doigt.
    const tenirLigne = dt => { if (!s.vir) { s.tenu = false; return; } const k = (touches.ArrowRight !== undefined ? 1 : 0) - (touches.ArrowLeft !== undefined ? 1 : 0); if (auClavier) { s.tenu = !!k; s.doigt = borne(s.doigt + k * 2.6 * dt, -1.1, 1.1); if (!k) s.doigt = s.x / REG.doigt; } else { s.tenu = !!(bal && bal.x !== undefined); if (s.tenu) s.doigt += (borne((bal.x - 180) / GV, -1.1, 1.1) - s.doigt) * Math.min(1, 14 * dt); else s.doigt = s.x / REG.doigt; } };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) { if (finir && tv - tClos > 1.8) finir(); return; } const p = xy(e); if (doigt !== null) { if (!enTir()) battre(-s.bras, 0); return; } try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = e.pointerId; der = p; auClavier = false; geste = true; presser(s); if (!enTir()) { battre(-s.bras, 0); bal = { e: p[0], x: p[0], d: 0, te: ici1(), muet: 1 }; } };
    const bouge = e => { if (clos) return; const p = xy(e), so = e.pointerType === "mouse"; if (doigt !== e.pointerId && !so) return; if (so && der && Math.hypot(p[0] - der[0], p[1] - der[1]) > 1) { geste = true; auClavier = false; } if (s.phase === "tir") { if (der) viser(s, (p[0] - der[0]) * s.st.cfg.gain, (p[1] - der[1]) * s.st.cfg.gain); } else if (!enTir()) suivre(p); der = p; };
    const enHaut = e => { if (doigt !== e.pointerId) return; doigt = null; if (clos) return; if (s.phase === "tir") relacher(s); if (e.pointerType !== "mouse") { der = null; bal = null; } };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }, dx0 = k => k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0, enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!(k in FL) && k !== " " && k !== "Enter") return; e.preventDefault(); if (e.repeat || clos) return; geste = true; touches[k] = tv; auClavier = true; if (s.phase === "ski") { if (dx0(k)) battre(dx0(k), 0); else if (k === " " || k === "Enter") battre(-s.bras, 0); } else if (k === " " || k === "Enter") presser(s); };
    const leve = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!(k in touches)) return; delete touches[k]; if (!clos && (k === " " || k === "Enter") && s.phase === "tir") relacher(s); }, lache = () => { for (const k in touches) delete touches[k]; doigt = null; bal = null; }, non = e => e.preventDefault();
    const EV = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]]; for (const [t, f] of EV) cv.addEventListener(t, f); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { for (const [t, f] of EV) cv.removeEventListener(t, f); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function clavier(dt) {
      const dx = (touches.ArrowRight !== undefined ? 1 : 0) - (touches.ArrowLeft !== undefined ? 1 : 0), dy = (touches.ArrowDown !== undefined ? 1 : 0) - (touches.ArrowUp !== undefined ? 1 : 0); if (!auClavier) return;
      if (s.phase === "tir") { const v = k => k === undefined ? 0 : Math.min(38, 9 + (tv - k) * 60); const gc = s.st.cfg.gain / 0.31; viser(s, dx * gc * v(dx > 0 ? touches.ArrowRight : touches.ArrowLeft) * dt, dy * gc * v(dy > 0 ? touches.ArrowDown : touches.ArrowUp) * dt); }
    }

    /* --- Une image --- */
    function dessiner(dt) {
      tv += dt; if (leger < 3 && dt < 0.25) { lent = (dtM += (Math.min(dt, 0.1) - dtM) * 0.12) > 0.0372 ? lent + dt : Math.max(0, lent - 2 * dt); if (lent > (leger ? 0.9 : 1.6)) { lent = 0; PALIER = ++leger; } } finesse(); nImage++; dtI = Math.min(dt, 0.1);
      const auTir = s.phase === "tir" || s.phase === "releve" || s.phase === "fin" && s.st && s.L < T.suite.length - 1 && !s.arrivee && s.elimine; vueTir += ((auTir ? 1 : 0) - vueTir) * Math.min(1, 9 * dt); if (auTir && !ouvert) { ouvert = 1; camU = -12; retourne = []; } if (!auTir) ouvert = 0;
      // Un rideau de neige souflée passe entre la piste et le pas de tir.
      if (auTir) { vp = false; Tv = Tv || pisteDe(s, s.L); scene(dt); } else {
        camx += (s.x * 0.74 - camx) * Math.min(1, 8 * dt); sch += ((s.schuss ? 1 : 0) - sch) * Math.min(1, 7 * dt); const T1 = ici(s); pen += (borne(lire(T1, T1.k, dIci(s)) * s.v * 0.5 + (s.vx || 0) * 0.03, -0.3, 0.3) - pen) * Math.min(1, 6 * dt); const nv = profil() ? "p" : "d"; if (s.vue && nv !== s.vue && !calme) { if (!AV) AV = toile(1, 1); AV.width = cv.width; AV.height = cv.height; AV.getContext("2d").drawImage(cv, 0, 0); avT = tv; camx = s.x * 0.74; } s.vue = nv; vp = nv === "p";
        // La caméra suit l'allure : basse et proche quand on peine, elle recule et s'élargit quand ça file, et se couche dans les virages (les lignes se cisaillent : tourner tout le canevas coûterait quatre fois plus).
        vit += (borne((s.v - 3.5) / 6.5, 0, 1.15) - vit) * Math.min(1, 1.8 * dt); const kc = calme ? 0.5 : vit, sec = calme ? 0 : Math.max(0, 1 - (tv - choqueT) / 0.3); F = mel(430, 368, kc); Z0 = mel(4.1, 4.6, kc); HC = mel(2.1, 1.82, kc); if (vp) CP = cameraP(mel(700, 610, kc), mel(196, 178, kc), 202, 8.6, mel(3.15, 2.85, kc), mel(3.6, 4.4, kc), ANG);
        const kv = lire(T1, T1.k, dIci(s) + 3) * s.v; roulis += ((calme || vp ? 0 : borne(kv * 0.5, -0.2, 0.2)) - roulis) * Math.min(1, 3 * dt); ctx.save(); if (sec > 0) ctx.translate(0, Math.round(5 * sec * Math.cos(tv * 47)));
        if (vp) projeterP(dt); else projeter(); lointain();
        if (T.brume) { const g = ctx.createLinearGradient(0, HZ - 70, 0, HZ + 110); g.addColorStop(0, rgb(L0.brume, 0)); g.addColorStop(0.5, rgb(L0.brume, 0.8)); g.addColorStop(1, rgb(L0.brume, 0)); ctx.fillStyle = g; ctx.fillRect(0, HB, W, HZ + 78); }
        railler(); if (vp) { solP(); cristaux(); sillage(); mondeP(); neigeSoulevee(); neigerP(); } else { sol(); sillage(); cristaux(); neigeSoulevee(); neiger(dt); } filetsV();
        if (L0.contre) { const px = pxv, x = L0.sol.x - LP / 2 + 180 - px; ctx.save(); ctx.globalCompositeOperation = "lighter"; if (x > -160 && x < W + 160) { lueur(ctx, x, HZ - L0.sol.e, leger > 1 ? 130 : 210, "255,160,84", 0.5); if (leger < 2) { const g = ctx.createLinearGradient(x, HZ, x + (x - 180) * 0.4, H); g.addColorStop(0, "rgba(255,196,120,.4)"); g.addColorStop(0.7, "rgba(255,170,100,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 10, HZ - 4); ctx.lineTo(x + 10, HZ - 4); ctx.lineTo(x + (x - 180) * 0.4 + 120, H); ctx.lineTo(x + (x - 180) * 0.4 - 120, H); ctx.fill(); } } ctx.restore(); }
        if (L0.nuit && leger < 2) { if (!sol.v) { sol.v = ctx.createRadialGradient(180, 360, 140, 180, 360, 400); sol.v.addColorStop(0, "rgba(6,4,40,0)"); sol.v.addColorStop(1, "rgba(6,4,40,.6)"); } ctx.fillStyle = sol.v; ctx.fillRect(0, HB, W, H - HB); }
        for (const [x, y, m] of cris.splice(0).slice(-1)) if (x > 20 && x < W - 20 && y > HB + 80) { ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(m).width + 14; if (vp && effacer(x - l / 2, y - 10, x + l / 2, y + 9) < 0.6) continue; ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(x - l / 2, y - 10, l, 19, 9.5); ctx.fill(); ctx.stroke(); texte(ctx, m, x, y, 11, N); }
        ctx.restore();
        if (s.pouls > REG.rouge && !calme) { const g = ctx.createRadialGradient(180, 330, 170, 180, 330, 380); g.addColorStop(0, "rgba(216,40,30,0)"); g.addColorStop(1, "rgba(216,40,30," + borne((s.pouls - REG.rouge) / 40 + 0.14, 0, 0.45) + ")"); ctx.fillStyle = g; ctx.fillRect(0, HB, W, H - HB); }
      }
      { const u = (tv - avT) / 0.42; if (u < 1 && !auTir) { const h = Math.round(HB * cv.width / W); ctx.globalAlpha = 1 - doux(u); ctx.drawImage(AV, 0, h, AV.width, AV.height - h, 0, HB, W, H - HB); ctx.globalAlpha = 1; } } const fl = auTir ? 1 - vueTir : vueTir; if (fl > 0.02) { ctx.fillStyle = rgb(L0.clair, Math.min(1, fl * 1.15)); ctx.fillRect(0, HB, W, H - HB); }
      // Un halo doré à chaque exploit, un seul à la fois.
      const u = (tv - onde) / 0.9, gl = (tv - gloire) / 1.9; if (!calme && (u < 1 || gl < 1)) { ctx.save(); ctx.globalCompositeOperation = "lighter"; if (u < 1) { const r = 40 + 190 * doux(u); for (const [w, k] of [[18, 0.14], [6, 0.34], [2, 0.7]]) { ctx.strokeStyle = "rgba(255,214,120," + k * (1 - u) + ")"; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(180, 372, r, r * 0.55, 0, 0, 6.3); ctx.stroke(); } } if (gl < 1) { const a = Math.sin(Math.PI * Math.min(1, gl * 1.1)); ctx.fillStyle = "rgba(255,214,130," + 0.15 * a + ")"; ctx.beginPath(); for (let i = 0; i < 9; i++) { const t = i * 0.698 + tv * 0.22; ctx.moveTo(180, 330); ctx.lineTo(180 + Math.cos(t - 0.09) * 430, 330 + Math.sin(t - 0.09) * 430); ctx.lineTo(180 + Math.cos(t + 0.09) * 430, 330 + Math.sin(t + 0.09) * 430); } ctx.fill(); } ctx.restore(); }
      const dix = Math.floor(tv * 10); garde("barre", dix + s.phase, 0, 0, W, HB, tableau); if (!clos) { if (!auTir) profilH(); if (s.phase !== "fiche") { const t0 = s.phase === "tir" || s.phase === "releve", y = t0 ? 296 : 176, etat = Math.floor(tv * 15) + s.phase; garde("jg" + t0, etat, 0, y, 66, t0 ? 236 : 232, () => jauges(-1)); garde("jd" + t0, etat, W - 66, y, 66, t0 ? 236 : 232, () => jauges(1)); } if (!auTir) allureJ(dt); forme(); penalite(); } if (!clos && s.phase !== "fiche") { multiple(); enjeu(); } envoler(); envols();
      if (s.phase === "feux" || tv - quitte < 0.7) { const v = s.phase !== "feux"; ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(122, 128, 116, 42, 21); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = v ? "#5CF0A0" : s.minuteur < 2.1 - 0.7 * i ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(148 + i * 32, 149, 11, 0, 6.3); ctx.fill(); } if (v) texte(ctx, "Partez !", 180, 194, 26, C); }
      if (s.attend) pastille("Balancez le doigt, en rythme", 200, 17, "rgba(38,7,109,.92)", Y); if (!clos && !aides.piste && (s.attend || s.phase === "ski") && !s.vir) doigtGuide();
      if (!clos) {
        const tir = s.phase === "tir" || s.phase === "releve", HAUT = tir && !(s.st && s.st.duel) ? 90 : tir ? 158 : 146, dit = tv - (s.msgV || -9) < 1.15 && s.msg && s.msgC <= 0, a = aide();
        if (dit) pastille(s.msg, HAUT - (calme ? 0 : 6 * (tv - s.msgV)), 16, s.msgC < 0 ? "rgba(190,50,30,.95)" : "rgba(38,7,109,.88)", C, tir ? 240 : 180);
        if (a && !aides[a] && !dit) pastille(AIDES[a], HAUT, 16, "rgba(38,7,109,.88)", Y, tir ? 240 : 180);
      } else if (s.arrivee && tv - photoT < 1.1) {
        // La photo d'arrivée : un cadre, et l'écart avec le plus proche.
        const u = tv - photoT, m = 26; if (!calme && u < 0.22) { ctx.fillStyle = "rgba(255,255,255," + 0.5 * (1 - u / 0.22) + ")"; ctx.fillRect(0, HB, W, H - HB); } ctx.lineCap = "round"; for (const [w, c] of [[8, N], [4, C]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const [x, y, a, b] of [[m, 90, 1, 1], [W - m, 90, -1, 1], [m, H - 60, 1, -1], [W - m, H - 60, -1, -1]]) { ctx.moveTo(x + a * 34, y); ctx.lineTo(x, y); ctx.lineTo(x, y + b * 34); } ctx.stroke(); }
        const v = enCourse(s).filter(r => r.outT === undefined).sort((a, b) => Math.abs(a.T - s.tA) - Math.abs(b.T - s.tA))[0]; if (v) pastille((v.T > s.tA ? "devant " : "derrière ") + v.nom + ", " + virgule(Math.abs(v.T - s.tA), 2) + " s", 112, 17, "rgba(38,7,109,.92)", v.T > s.tA ? TROIS[0] : TROIS[1]);
      } else {
        const B1 = s.lecon || (s.lecon = lecon(s)), y = H - 176, lg = (t, v, y1, c) => { texte(ctx, t, 180, y1, 10.5, "#CFC2F5"); ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(v).width; texte(ctx, v, 180, y1 + 16, Math.min(14, 14 * (W - 60) / l), c); }; ctx.fillStyle = "rgba(38,7,109,.95)"; ctx.beginPath(); ctx.roundRect(16, y, W - 32, 164, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (T.k && s.place === 1 ? "Victoire !" : "Qualifié !") : "Éliminé", 180, y + 22, 25, s.reussi ? "#5CF0A0" : Y); const e = s.tA - s.cible, rec = MIEUX && s.arrivee ? MIEUX[MIEUX.length - 1][1] : 0;
        texte(ctx, s.arrivee ? (T.k ? rang(s.place) + ", " : "") + duree(s.tA) + (rec ? s.tA < rec ? ", record battu de " + virgule(rec - s.tA, 2) + " s" : ", record à " + virgule(s.tA - rec, 2) + " s" : "") : s.elimine ? "Dernier sorti du pas de tir" : "Hors délai", 180, y + 46, 14, C); texte(ctx, s.arrivee ? (e <= 0 ? virgule(-e, 2) + " s d'avance sur la qualification" : "à " + virgule(e, 2) + " s de la qualification") : pl(s.stats.bouchons, "cible touchée", "cibles touchées"), 180, y + 64, 11.5, P);
        if (B1.gains.length) lg("Ce qui a rapporté", B1.gains.join(", "), y + 86, C); lg("La prochaine fois", B1.conseil, y + 126, "#FFE27A");
      }
    }
    let msgA = "", msgTA = -9; const poudrer = (nb, x, z, c) => { if (!calme) for (let i = 0; i < nb && poudre.length < 60; i++) poudre.push({ g: i % 2, x: x + (Math.random() - 0.5) * 0.5, y: 0.05, z: z || -0.4, vx: (Math.random() - 0.5) * 1.6 + (c || 0) * 1.8, vy: 0.8 + Math.random() * 1.4, t: 0, vie: (i % 2 ? 0.5 : 0.35) + Math.random() * 0.35, r: 0.6 + Math.random() * 0.7 }); };
    let dernierT = 0, pasP = 0;
    const arret = boucle(() => {
      // Temps réel : sur un appareil lent, la course garde son allure ; seul le décor s'allège.
      const t0 = performance.now(), dt = dernierT ? Math.min(0.25, (t0 - dernierT) / 1000) : 1 / 60; dernierT = t0;
      if (!clos) {
        clavier(Math.min(dt, 0.1)); if (s.phase === "ski") tenirLigne(dt);  if (enAttente() && (attente += dt) < 12) s.attend = true; else { s.attend = false; if (s.phase === "feux" && !geste && attente < 12) pas(s, Math.min(dt, Math.max(PAS, s.minuteur - 0.1))); else { const q = s.phase === "tir" ? s.st : 0, ralenti = !calme && (q && q.vol && q.res.filter(x => !x).length === 1 || tv - cinq < 0.35 || s.sprint && ici(s).L - s.d < 2.4); pas(s, ralenti ? dt * 0.4 : dt); } } if (s.msgT !== msgTA || s.msg !== msgA) { msgTA = s.msgT; msgA = s.msg; s.msgV = tv; }
        if (s.phase === "ski") { if (s.chasse && pen && (chasT += dt) > 0.05) { chasT = 0; poudrer(2, s.x - 0.35 * Math.sign(s.vx || 1), -0.5); } if (s.hors && s.v > 3) poudrer(2, s.x); battU += dt * s.pouls / 60; if (battU >= 1) { battU %= 1; battT = tv; } if (s.pouls > 140 && Math.random() < dt * 4 && buee.length < 8 && !calme) buee.push({ x: Math.random() < 0.5 ? -1 : 1, t: 0 }); }
        for (const e of s.evt.splice(0)) {
          if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e === "ok" && !(s.st && s.phase !== "ski" && s.phase !== "pose") ? "geste" : e, { combo: s.phase === "ski" ? s.chaine : s.serie });
          if (e === "bip") vib("tic"); else if (e === "go") { quitte = tv; vib("ok"); } else if (e === "poussee" || e === "pas") { poudrer((e === "pas" ? 5 : 11) + 5 * s.niv, s.x - s.bras * 0.55, 0, -s.bras); vib("tic"); if (e === "poussee") son("note", 262 + 22 * Math.min(8, s.chaine), 0, 0.07, 0.05); } else if (e === "patine") { poudrer(9, s.x, 0, s.bras); vib("rate"); } else if (e === "battement") { battT = tv; son("coeur"); } else if (e === "dore") { son("note", 1319, 0, 0.18, 0.08); vib("tic"); } else if (e === "coup") { s.coupT = tv; vib("coup"); son("note", 1250, 0, 0.03, 0.12, "square"); son("note", 110, 0, 0.09, 0.3, "sawtooth"); }
          else if (e === "ok" || e === "mouche") { if (s.st && s.phase !== "ski" && s.phase !== "pose") { son("note", 2349, 0, 0.05, 0.12, "square"); son("note", 1568, 0.03, 0.12, 0.08, "triangle"); son("serie", s.serie - 1); if (!s.st.res.some(x => !x)) cinq = tv; let i = -1, m = -1; s.st.res.forEach((x, j) => { if (x && x.t > m) { m = x.t; i = j; } }); if (i >= 0 && !(retourne[i] > 0)) { retourne[i] = tv; eclat = { t: tv, x: BX[i], y: 0, ok: 1, or: e === "mouche" }; } } vib(e === "mouche" ? "bravo" : "ok"); }
          else if (e === "rate") { if (s.st && s.st.traces.length) { const q = s.st.traces[s.st.traces.length - 1]; if (s.t - q.t < 0.1) eclat = { t: tv, x: q.x, y: q.y }; } vib("rate"); } else if (e === "carton" || e === "doree") { onde = tv; vib("bravo"); } else if (e === "bascule") { poudrer(22, s.x); vib("bravo"); } else if (e === "chute") { choqueT = tv; poudrer(30, s.x); vib("boum"); } else if (e === "tape" || e === "chasse") { if (e === "tape") choqueT = tv; poudrer(8, s.x); vib("tic"); } else if (e === "arrivee") { photoT = tv; vib(s.reussi ? "bravo" : "fin"); poudrer(20, s.x); }
        }
        if (s.phase !== "feux" && !s.fini) noter(); if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ fatigue: Math.max((s.pouls - 110) / 90, 1 - s.jambes) });
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) {
          clos = true; garderT(); if (s.reussi) gloire = tv; const e = s.tA - s.cible, st = Object.assign({}, s.stats, { metres: Math.round(s.stats.metres), pointe: Math.round(s.stats.pointe) }), tot = s.tirs.length * 5;
          const detail = (!s.arrivee ? (s.elimine ? "Éliminé au tir " + s.tirs.length : "Hors délai") : (T.k ? rang(s.place) + " en " : "") + duree(s.tA) + ", " + (s.reussi ? virgule(-e, 2) + " s d'avance" : "à " + virgule(e, 2) + " s de la qualification")) + ", " + st.bouchons + " cibles sur " + tot + (s.mouches ? ", " + pl(s.mouches, "plein centre", "pleins centres") : "") + (s.anneaux ? ", " + pl(s.anneaux, "tour de pénalité", "tours de pénalité") : "");
          finir = () => { finir = null; clearTimeout(minuterie); arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: st }); }; tClos = tv; minuterie = setTimeout(() => finir && finir(), 4200);
        }
      }
      for (let i = poudre.length - 1; i >= 0; i--) { const f = poudre[i]; f.t += dt; f.x += f.vx * dt; f.y = Math.max(0, f.y + f.vy * dt); f.vy -= 4 * dt; f.z -= s.v * 0.3 * dt; if (f.t > f.vie) poudre.splice(i, 1); } for (let i = buee.length - 1; i >= 0; i--) { buee[i].t += dt * 1.3; if (buee[i].t > 1) buee.splice(i, 1); }
      dessiner(dt);
    });
    let battU = 0, chasT = 0, finir = null, tClos = 0; cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.biathlon = {
    // « pointe » est la plus grande vitesse, en km/h ; « serie » la plus longue suite de cibles touchées sans faute.
    stats: [{ cle: "bouchons", nom: "Cibles touchées" }, { cle: "serie", nom: "Plus longue série au tir", max: 1 }, { cle: "sansfaute", nom: "Tirs sans faute" }, { cle: "metres", nom: "Mètres skiés" }, { cle: "victoires", nom: "Courses gagnées" }, { cle: "pointe", nom: "Pointe de vitesse (km/h)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer,
    _coeur: { creer, pas, score, tour, presser, relacher, viser, ici, dIci, lire, rival, place, REG, COURSES, BOUCLES, BX, DUR, SUITE, xRival, vuRival, piste, prix, suivant, pousser, zone, zoneIci, ideal, lecon, allureDe, cadenceDe, nivDe, ZA },
  };
})();
