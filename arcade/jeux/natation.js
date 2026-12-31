/* Le meeting du bain-marie : la natation de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est une course : séries au temps, demi-finales et finales à la place. Quatre nages, quatre gestes différents :
   crawl (un bras après l'autre), brasse (tenir, relâcher, glisser), dos (suivre la bulle du doigt), papillon (deux temps, une pause) ;
   puis quatre nages, relais de brigade et eau libre (le doigt donne le cap et l'allure).
   Le cœur (règles, nages, concurrents) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/natation-etalon.js).
   L'image est une vraie perspective : le bassin, les lignes d'eau, les plots et les nageurs sont placés en mètres, puis projetés.
   Deux vues, une par niveau : trois quarts plongeante, ou de côté à travers la vitre du bassin (profil : niveaux 2, 4, 8 et 11), avec les cibles sous les pouces.
   Les gestes verts de suite font passer trois paliers (3, 6, 10 : Lancé, Turbo, Torpille) : vitesse, multiplicateur, caméra, couleur ; ils se perdent un par un.
   Une série au centre (sept pile, six au dos, cinq en brasse) soulève la vague, qui porte le nageur ; la cadence monte à la relance et au sprint. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto, gestes } = PharmacoSocle;
  const H = 600, PAS = 1 / 120;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // Les nages. k : freinage de l'eau (par mètre) ; e : élan d'un geste parfait à l'arrêt, annulé à la vitesse vl ; air : souffle perdu par seconde.
  // T : temps entre deux gestes ; brasse : tenue T, glisse G ; papillon : court Ts, long T ; dos : T, un aller et retour de la bulle ; a : poussée ;
  // rythme : part de l'élan due au rythme, plus faible au papillon, bon, presque : fenêtre et valeur du geste approché,
  // plus indulgentes au papillon, pour qu'un nageur irrégulier y garde ses chances.
  const NAGES = {
    crawl: { nom: "crawl", T: 0.74, k: 0.26, e: 0.8, vl: 3.4, air: 7.5, lent: 1 },
    brasse: { nom: "brasse", palier: 5, T: 0.6, G: 0.8, k: 0.2, e: 1.18, vl: 2.9, air: 9, lent: 1.18 },
    dos: { nom: "dos", palier: 6, T: 1.8, k: 0.26, a: 0.5, air: -9, lent: 1.1 },
    papillon: { nom: "papillon", T: 0.86, Ts: 0.38, rythme: 0.16, bon: 0.31, presque: 0.95, k: 0.26, e: 1.04, vl: 3.3, air: 11, lent: 1.04 },
    libre: { nom: "eau libre", air: 0, lent: 1 },
  };
  // Réglages communs. fen : demi-fenêtre du geste parfait (s) ; bon : demi-fenêtre du geste correct ; respT, respGain : souffle du crawl.
  const REG = {
    fen: 0.1, bon: 0.2, apres: 1.12, rythme: 0.38, respT: 0.2, respGain: 26, respCout: 0.05, o2Dur: 35, effMin: 0.6, tasse: 1.4,
    // vit : mètres parcourus pour un mètre de nage (la vitesse ressentie) ; elan : vitesse en plus à chaque palier de la série ; jet : la poussée d'un palier qui se prend.
    vit: 1.22, elan: [0, 0.08, 0.17, 0.28], jet: 0.1,
    marques: [1, 1.9], reacMin: 0.1, reacBonne: 0.35, reacLente: 1, reacMax: 1.4, faux: 1, vol: 0.55, volDist: 3.2, vPlonge: [2.5, 3.4],
    kSous: 0.085, vRep: 2.05, vRepFen: [0.2, 0.26], vRemonte: 1.35, airSous: 6, sousMin: 0.3,
    zone: 2.7, ideal: 1.15, idFen: 0.56, mur: 0.3, virage: 0.65, vPousse: 3.1, vPile: 3.4, choc: 1.2, relTot: 0.3, relBon: 0.3, relMax: 1.2, relFaute: 1.5,
    barriere: 14, vague: 2.4, kVague: 0.72,   // vague : une série de gestes au centre (palier) soulève une vague qui porte le nageur (s, part du freinage)
  };
  // Les paliers de la série : le nombre de gestes verts de suite qui les ouvre (bouées frôlées en eau libre), leur nom, leur couleur, leurs points.
  const PALIERS = [{ nom: "", c: "#FFFBF2" }, { nom: "LANCÉ", c: "#7CF06A", n: 3, lib: 1, pts: 40 }, { nom: "TURBO", c: "#FFC02E", n: 6, lib: 3, pts: 60 }, { nom: "TORPILLE", c: "#FF5C7A", n: 10, lib: 5, pts: 100 }];
  // Les concurrents : des formes galéniques, un bonnet et une façon de courir chacun (tempo : + part vite, - finit fort).
  const RIVAUX = [
    { nom: "Gélule", a: R, b: C, tempo: 0.03, car: "part vite, tient mal" }, { nom: "Sirop", a: "#C4622A", b: Y, tempo: -0.03, car: "coule lentement, finit fort" }, { nom: "Comprimé", a: C, b: "#B8B2D6", tempo: 0, car: "régulier, à la minute près" },
    { nom: "Pommade", a: G, b: "#BFE8D3", tempo: -0.015, car: "pénètre l'eau sans se presser" }, { nom: "Ampoule", a: B, b: "#FFFFFF", tempo: 0.045, car: "tout de suite, tout d'un coup" }, { nom: "Collyre", a: V, b: C, tempo: 0.015, car: "l'œil sur le chrono" },
    { nom: "Granule", a: P, b: "#FFFFFF", tempo: -0.045, car: "petite dose, gros final" }, { nom: "Pastille", a: "#2E8FA8", b: Y, tempo: 0, car: "fond lentement, sans surprise" },
  ];
  // Les courses. lb : longueur du bassin ; nages : une par longueur ; tq : temps de qualification (s), étalonné par simulation ;
  // tp, mm, bn : temps, multiplicateur moyen et bonus de la course parfaite, qui servent au score seulement ; court : son nom quand le circuit y revient ; k : place à obtenir (sans k : qualification au temps, ligne verte sur l'eau).
  // profil : la course est vue de côté, à travers la vitre du bassin ; la vue ne change jamais en cours de niveau.
  const COURSES = [
    { titre: "Séries : 110 m crawl", court: "110 m crawl", lieu: "ecole", lb: 55, nages: ["crawl", "crawl"], tq: 62.4, tp: 38.7, mm: 3.35, bn: 8.5, pr: 0.969 },
    { titre: "Séries : 114 m brasse", court: "114 m brasse", lieu: "bain", lb: 38, profil: 1, nages: ["brasse", "brasse", "brasse"], tq: 63.5, tp: 40.5, mm: 3.39, bn: 9, pr: 0.966, nouveau: "La brasse, vue de côté : tenez, relâchez, laissez glisser" },
    { titre: "Demi-finale : 120 m dos", court: "120 m dos", lieu: "terrasse", lb: 40, nages: ["dos", "dos", "dos"], tq: 80.5, tp: 43.4, mm: 3.53, bn: 10, pr: 0.848, k: 3, nouveau: "Le dos : gardez le doigt sur la bulle qui se balance" },
    { titre: "Finale : 126 m papillon", court: "126 m papillon", lieu: "olympique", lb: 42, profil: 1, nages: ["papillon", "papillon", "papillon"], tq: 63, tp: 44.9, mm: 3.44, bn: 10.5, pr: 0.971, k: 3, nouveau: "Le papillon, vu de côté : deux temps rapprochés, une pause" },
    { titre: "Séries : 176 m quatre nages", court: "176 m 4 nages", lieu: "froid", lb: 44, nages: ["papillon", "dos", "brasse", "crawl"], tq: 98, tp: 61.8, mm: 3.63, bn: 13, pr: 0.938, air: 1.15, nouveau: "Une nage par longueur, dans une eau à 4 °C" },
    { titre: "Le relais de brigade, 4 x 44 m", court: "le relais", lieu: "olympique", lb: 44, relais: 1, nages: ["dos", "brasse", "papillon", "crawl"], tq: 95, tp: 61.7, mm: 3.48, bn: 12, pr: 0.917, k: 3, nouveau: "Le relais : partez quand la main touche, jamais avant" },
    { titre: "Eau libre : la traversée du lac", court: "le lac", lieu: "lac", libre: { L: 185, bouees: 8, meduses: 0, courants: 0 }, tq: 93, tp: 83.4, mm: 2.6, bn: 7, pr: 0.909, k: 4, nouveau: "Le doigt donne le cap ; plus haut, plus vite" },
    { titre: "Finale de nuit : 240 m crawl", court: "240 m crawl", lieu: "nuit", lb: 60, profil: 1, nages: ["crawl", "crawl", "crawl", "crawl"], tq: 129, tp: 82.1, mm: 3.64, bn: 15, pr: 0.967, k: 2, sprint: 20, nouveau: "Quatre longueurs, et la cadence monte sur 20 m" },
    { titre: "Le bain de glace : 220 m brasse", court: "le bain de glace", lieu: "froid", lb: 55, nages: ["brasse", "brasse", "brasse", "brasse"], tq: 121, tp: 76.8, mm: 3.7, bn: 13.5, pr: 0.968, k: 2, air: 1.4, nouveau: "Eau glacée : le souffle file bien plus vite" },
    { titre: "Eau libre : la baie au couchant", court: "la baie", lieu: "baie", libre: { L: 200, bouees: 10, meduses: 10, courants: 4 }, tq: 106, tp: 92.6, mm: 2.82, bn: 8, pr: 0.928, k: 3, nouveau: "Des courants de travers et des méduses" },
    { titre: "Finale du relais, 6 x 40 m", court: "le relais de nuit", lieu: "nuit", lb: 40, relais: 1, profil: 1, nages: ["papillon", "dos", "brasse", "crawl", "papillon", "crawl"], tq: 102, tp: 81.3, mm: 3.58, bn: 16.5, pr: 0.918, k: 1, sprint: 12, nouveau: "Six relais au lieu de quatre, une seule brigade sur la première marche" },
    { titre: "Grande finale : l'ordre au hasard", court: "l'ordre au hasard", lieu: "nuit", lb: 40, hasard: 6, tq: 103, tp: 83.9, mm: 3.66, bn: 17, pr: 0.935, k: 1, sprint: 12, nouveau: "Six longueurs, la nage tirée au sort à chaque mur" },
  ];
  const SUITE = [3, 4, 6, 5, 8, 7, 9, 10, 11];   // au-delà des courses dessinées, le circuit reprend, plus relevé à chaque fois
  // Leurs temps à battre, étalonnés un par un pour que la dureté monte sans marche ; chaque tour complet du circuit les resserre encore.
  const CIRCUIT = [48.5, 68, 86, 68, 84, 91, 99, 89, 91];
  const DUR = { apres: 0.985, fenetre: 0.985 };
  // Le niveau n : la course, son objectif et sa dureté (fenêtres un peu plus étroites, cadence un peu plus vive).
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = COURSES.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = COURSES[i], sup = Math.max(0, n - M + 1), t = Object.assign({}, c);
    t.n = n; t.i = i; t.dur = Math.max(0.72, Math.pow(DUR.fenetre, n));
    if (n >= M) { t.titre = "Circuit " + (n - M + 1) + " : " + c.court; const tour2 = Math.floor((n - M) / SUITE.length); t.tq = CIRCUIT[(n - M) % SUITE.length] * Math.pow(DUR.apres, tour2); t.k = Math.min(c.k || 2, 2); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "Le circuit reprend, plus relevé : " + (c.libre ? "eau libre" : c.relais ? "relais" : "bassin") + ", place visée " + rang(t.k); }
    const temps = Math.floor(t.tq) + (t.tq % 1 ? "," + Math.round(t.tq % 1 * 10) : "") + " s";
    t.objectif = !t.k ? "Finir en moins de " + temps + ", devant la ligne verte" : t.k === 1 ? "Gagner la course" : "Finir dans les " + t.k + " premiers" + (t.relais ? ", à " + (t.nages.length > 4 ? "six" : "quatre") + " nageurs" : "");
    return t;
  }
  const alea = s => { s.graine = (Math.imul(s.graine, 1103515245) + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
  // Le parcours d'un niveau (nages, bouées, concurrents, couloirs) est le même pour tout le monde et à chaque essai ; seule l'attente du bip suit la graine.
  function creer(n, graine, elan) {
    const T = tour(n), s = {
      n, T, D: T.dur, graine: 7 + 7919 * (n + 1), bip: (Math.abs(Math.floor(graine || 1)) % 0x7fffffff) || 7, t: 0, acc: 0, tc: 0, tp: 0, phase: "fiche", tm: 0, signal: 0, parti: false, faux: 0, penal: 0,
      L: 0, d: 0, v: 0, o2: 100, rythme: 0, premier: true, c: 9, cote: 0, tenu: null, tete: false, charge: null, temps: 0, haut: false, phi: 0, doigt: 0, allure: 0.5, q: 0, demi: { t: 0, q: 0, p: 0, e: 0 }, ratees: 0,
      minuteur: 0, cul: null, sousT: 0, vEntree: 0, x: 0, vx: 0, choque: 0, abri: false, gestes: 0, serie: 0, combo: elan ? 2 : 0, pal: 0, elan: 0, jet: 0, paye: [0, 0, 0, 0], prime: 0, biais: 0, prec: 0, nPrec: 0, vague: 0, mult: 1, or: 0, orL: -1, fan: -1, ecart: 0, somme: 0, bonus: 0, fautes: 0, vus: 0, pile: false, frappes: [], msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, arrivee: false, tA: 0, place: 0,
      stats: { metres: 0, parfaits: 0, serie: 0, virages: 0, victoires: 0, pointe: 0 },
    };
    if (T.libre) { s.lib = 1; s.nages = ["libre"]; s.LB = T.libre.L; parcours(s); } else {
      s.LB = T.lb; s.nages = T.nages;
      // Tirage de la grande finale : jamais deux fois la même nage de suite.
      if (T.hasard) { const M = ["crawl", "brasse", "dos", "papillon"]; s.nages = []; while (s.nages.length < T.hasard) { const x = M[Math.floor(alea(s) * 4)]; if (x !== s.nages[s.nages.length - 1] && s.nages.filter(y => y === x).length < 2) s.nages.push(x); } }
    }
    s.total = s.LB * s.nages.length;
    // Les meilleurs nagent près de la course parfaite, les autres s'étagent autour du temps à battre : le k-ième concurrent est celui qu'il faut devancer.
    const nb = s.lib ? 7 : 5, k = T.k || 3, dep = Math.floor(alea(s) * RIVAUX.length); s.riv = [];
    for (let i = 0; i < nb; i++) { const m = i < k - 1 ? mel(Math.min(T.tp * 1.05 / T.tq, 0.97), 1, i / (k - 1)) : 1 + 0.027 * (i - k + 1), r = RIVAUX[(dep + i * 3) % RIVAUX.length]; s.riv.push(Object.assign({ T: T.tq * m * (1 + (alea(s) - 0.5) * 0.012), i }, r)); }
    // Le rival désigné : celui qu'il faut devancer (au temps, celui qui nage le plus près de la ligne verte). À la grande finale, c'est la Gélule turbo.
    s.vise = s.riv.slice().sort((a, b) => a.T - b.T)[k - 1]; if (T.i === 11) { const g = s.riv.find(r => r.nom === "Gélule"), v = s.vise; if (g && g !== v) for (const c of ["nom", "a", "b", "tempo", "car"]) g[c] = v[c]; Object.assign(v, RIVAUX[0], { nom: "Gélule turbo", b: Y, turbo: 1, car: "accélère au dernier mur" }); }
    // Le poids de chaque longueur dans leur course : la brasse est plus lente que le crawl.
    s.poids = [0]; s.nages.forEach(x => s.poids.push(s.poids[s.poids.length - 1] + NAGES[x].lent)); s.poids = s.poids.map(x => x / s.poids[s.poids.length - 1]);
    // Les couloirs, mêlés ; le joueur nage au couloir 3, ou au couloir 6, contre la vitre, quand la course est vue de côté.
    s.couloir = T.profil ? 5 : 2; const libres = [0, 1, 2, 3, 4, 5].filter(i => i !== s.couloir); s.riv.forEach((r, i) => { r.couloir = libres.length ? libres.splice(Math.floor(alea(s) * libres.length), 1)[0] : 0; if (s.lib) r.ecart = (i - 3) * 0.75 + (i >= 3 ? 0.75 : 0); });
    s.cible = T.k ? s.riv.map(r => r.T).sort((a, b) => a - b)[T.k - 1] : T.tq;
    return s;
  }
  // Eau libre : des bouées à contourner du bon côté, des courants de travers, des méduses.
  function parcours(s) {
    const D = s.T.libre, pas = D.L / (D.bouees + 1); s.bouees = []; s.meduses = []; s.courants = [];
    let cote = alea(s) < 0.5 ? -1 : 1;
    for (let i = 0; i < D.bouees; i++) { s.bouees.push({ x: cote * (1.2 + alea(s) * 1.5), z: pas * (i + 1), cote: cote, etat: 0 }); cote = alea(s) < 0.8 ? -cote : cote; }
    for (let i = 0; i < D.courants; i++) { const z = D.L * (i + 0.7) / (D.courants + 0.6); s.courants.push({ z0: z - 7, z1: z + 7, p: (alea(s) < 0.5 ? -1 : 1) * 0.55 }); }
    for (let i = 0; i < D.meduses; i++) { const z = 14 + (D.L - 24) * (i + alea(s) * 0.7) / D.meduses, m = ligneIdeale(s, z), b = s.bouees.find(q => Math.abs(q.z - z) < 4.5), de = alea(s) < 0.5 ? -1 : 1, e = 0.3 + alea(s) * 1.1; s.meduses.push({ x: m + (b ? b.cote * (1.15 + 0.4 * e) : de * e), z, r: 0.5, touchee: 0 }); }   // près d'une bouée, toujours au large : le passage reste ouvert
  }
  // La trajectoire d'un bon nageur : elle frôle chaque bouée du bon côté.
  function ligneIdeale(s, z, marge) {
    const P0 = [{ x: 0, z: 0 }].concat(s.bouees.map(b => ({ x: b.x + b.cote * (marge || 0.8), z: b.z })), [{ x: 0, z: s.LB }]);
    for (let i = 1; i < P0.length; i++) if (z <= P0[i].z) return mel(P0[i - 1].x, P0[i].x, doux((z - P0[i - 1].z) / (P0[i].z - P0[i - 1].z)));
    return 0;
  }
  // Où en est un concurrent au temps de course tc.
  function rival(s, r, tc) {
    const u0 = borne((tc - 0.2) / (r.T - 0.2), 0, 1), p1 = r.turbo ? s.poids[s.nages.length - 1] : 0, t1 = p1 + (1 - p1) * 0.2, u = r.turbo ? (u0 < t1 ? u0 * p1 / t1 : p1 + (u0 - t1) * (1 - p1) / (1 - t1)) : borne(u0 + r.tempo * Math.sin(Math.PI * u0), 0, 1);
    if (u >= 1) return { L: s.nages.length - 1, d: s.LB, D: s.total, fini: true };
    if (tc < 0.2) return { L: 0, d: 0, D: 0, pret: true };
    let L = 0; while (L < s.nages.length - 1 && u >= s.poids[L + 1]) L++;
    const w = (u - s.poids[L]) / (s.poids[L + 1] - s.poids[L]), d = s.LB * borne(w + (s.lib ? 0.01 : 0.055) * Math.sin(Math.PI * w), 0, 1);
    return { L, d, D: L * s.LB + d };
  }
  const nage = s => s.nages[s.L], fait = s => s.L * s.LB + Math.min(s.LB, s.d), moment = s => s.tc + s.penal;
  const place = s => 1 + s.riv.filter(r => s.arrivee ? r.T < s.tA : rival(s, r, moment(s)).D > fait(s)).length;
  // La relance : sur les longues longueurs, la cadence monte pendant huit mètres, au milieu.
  const relance = s => !s.lib && s.LB >= 50 && s.d > s.LB * 0.5 && s.d < s.LB * 0.5 + 8;
  const cadence = s => { const der = s.T.sprint && s.L === s.nages.length - 1 && s.LB - s.d < s.T.sprint + 0.01; return (der ? 0.86 : relance(s) ? 0.88 : 1) * (s.lib ? 1 : 1 + 0.06 * Math.sin(s.d * 0.4 + s.L)) * (1 - 0.004 * Math.min(20, s.n)); };
  const eff = s => (s.o2 >= REG.o2Dur ? 1 : REG.effMin + (1 - REG.effMin) * Math.max(0, s.o2) / REG.o2Dur) * (1 + (NAGES[nage(s)].rythme || REG.rythme) * s.rythme);
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c; };   // c : 1 bien, 0 neutre, -1 faute
  // La série : chaque geste vert de suite compte un (un virage, un relais ou une remontée pile aussi). À 3, 6 et 10 gestes, un palier : Lancé, Turbo, Torpille.
  // Le palier donne le multiplicateur (x2, x3, x4), une vraie vitesse en plus, et des points une fois par longueur. Il se perd par étapes :
  // un geste orange ou raté, un palier de moins ; une faute franche (mur, faux départ, tasse, bouée, méduse), deux. Souffle au rouge : le multiplicateur vaut moitié moins.
  const seuil = (s, p) => p ? PALIERS[p][s.lib ? "lib" : "n"] : 0, palierDe = s => { let p = 3; while (p && s.combo < seuil(s, p)) p--; return p; };
  const vit = s => s.v * (s.lib ? 1 : REG.vit) * (1 + s.elan);
  function enchaine(s, k) {
    s.combo += k; const p = palierDe(s); if (p > s.pal) { s.pal = p; s.mult = 1 + p; s.jet = 1.1; s.evt.push("palier"); }
    // Les points du palier tenu : une fois par longueur (en eau libre, une fois par course).
    let g = 0; for (let i = 1; i <= s.pal; i++) if (s.paye[i] <= s.L) { s.paye[i] = s.L + 1; g += PALIERS[i].pts / s.nages.length; } if (g) { s.prime += g; s.gain = 0; s.evt.push("gain"); }
  }
  function lacher(s, k) { const p = s.pal, q = Math.max(0, p - k); s.combo = seuil(s, q); if (q < p) { s.pal = q; s.mult = 1 + q; s.jet = 0; s.evt.push("chute"); } }
  const chute = s => { s.fautes++; lacher(s, 2); }, casse = s => { s.fautes++; s.vague *= 0.5; };
  const effectif = s => s.o2 < REG.o2Dur ? Math.max(1, s.mult / 2) : s.mult;
  const moyenne = s => fait(s) > 0 ? s.somme / fait(s) : 1;
  // Suivre l'anneau, pas un métronome : six intervalles identiques à un centième près, aucun doigt ne sait le faire.
  function mecanique(s) { const F = s.frappes; F.push(s.t); if (F.length > 7) F.shift(); if (F.length < 7) return false; let a = 9, b = 0; for (let i = 1; i < 7; i++) { const d = F[i] - F[i - 1]; a = Math.min(a, d); b = Math.max(b, d); } return b - a < 0.0085; }
  // Un geste jugé : parfait, correct ou manqué. La série de gestes parfaits installe le rythme, qui donne de l'élan.
  function juger(s, q, pts, mot) {
    if (q >= 1) { s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); enchaine(s, 1); s.rythme = Math.min(1, s.rythme + 0.07); s.gestes += pts; if (s.serie === 1) s.vus = 0; if (s.pile) s.vus++; if (s.vus >= (NAGES[nage(s)].palier || 7)) { s.vus = 0; s.gestes += 20; s.vague = REG.vague; s.bonus += 0.5; s.evt.push("vague"); } else if (mot) dire(s, mot, 1); }
    else if (q >= 0.7) s.rythme = Math.max(0, s.rythme - 0.05), s.serie = 0, lacher(s, 1); else { s.serie = 0; lacher(s, 1); s.rythme = Math.max(0, s.rythme - 0.2); if (q < 0.6) casse(s); }
    s.q = q;
  }
  // La précision : à quel point chaque geste tombe au centre (1 au centre, 0 au bord de la fenêtre) ; elle départage deux courses sans faute.
  const precise = (s, u) => { s.prec += borne(u, 0, 1); s.nPrec++; }, precision = s => s.nPrec ? s.prec / s.nPrec : 0;
  // L'écran d'un téléphone répond en retard : le juge se recentre peu à peu sur le retard moyen du joueur (60 ms au plus), sans aider l'irrégulier.
  // La fenêtre déborde un peu après l'instant juste ; s.ecart garde le signe du geste : avant (tôt) ou après (tard).
  const qualite = (s, e0) => { const ec = e0 - s.biais; if (Math.abs(e0) < 0.2) s.biais = borne(s.biais + (e0 - s.biais) * 0.15, 0, 0.06); const t = ec > 0 ? REG.apres : 1, f = REG.fen * s.D * t; s.ecart = ec; precise(s, 1 - Math.abs(ec) / 0.12); s.pile = Math.abs(ec) <= f * 0.56; const g = NAGES[nage(s)], b = (g.bon || REG.bon) * s.D * t; return Math.abs(ec) <= f ? 1 : Math.abs(ec) <= b ? g.presque || 0.75 : ec < 0 ? Math.max(0.1, 0.7 - 2 * (-ec - b)) : 0.65; };
  const pousser = (s, q, part) => { const g = NAGES[nage(s)]; if (q < 0.45 && s.c < 0.6) s.v *= 0.93;   // taper sans regarder brasse de l'eau et freine
    s.v += q * part * eff(s) * g.e * Math.max(0, 1 - s.v / g.vl); };
  const zoneMur = s => !s.lib && s.phase === "nage" && s.LB - s.d <= REG.zone;
  const presMur = s => !s.lib && s.LB - s.d <= REG.zone + 1.4;
  const passage = s => s.T.relais && s.L < s.nages.length - 1;
  // Le repère à suivre : ce que le jeu attend, et dans combien de secondes. Le dessin et l'étalon s'en servent tous les deux.
  function attendu(s) {
    const ph = s.phase, g = NAGES[nage(s)], dm = s.LB - s.d;
    if (ph === "fiche") return { t: "fiche" };
    if (ph === "marques") return { t: "bip", dans: s.signal - s.tm };
    if (ph === "coulee") return { t: "coulee", dans: s.v > REG.vRep ? (1 / REG.vRep - 1 / s.v) / REG.kSous : -(1 / s.v - 1 / REG.vRep) / REG.kSous, sur: 1.6 };
    if (ph === "attente") return { t: "relais", dans: -s.tm, sur: 1.2 };
    if (ph !== "nage") return { t: ph };
    if (s.lib) return { t: "libre" };
    if (dm <= REG.zone + 1.4) { const v = Math.max(0.6, vit(s)); return passage(s) ? { t: "relais", dans: dm / v, sur: 1.2 } : { t: "mur", dans: (dm - REG.ideal) / v, sur: 1.2 }; }
    const ca = cadence(s), n = nage(s);
    if (n === "crawl") return { t: "crawl", cote: s.premier ? s.cote : 1 - s.cote, dans: s.premier ? -s.c : g.T * ca - s.c, sur: g.T * ca };
    if (n === "brasse") return s.charge !== null ? { t: "tenir", dans: g.T * ca - s.charge, sur: g.T * ca } : { t: "glisse", dans: s.premier ? -s.c : g.G * ca - s.c, sur: g.G * ca };
    if (n === "papillon") return { t: "papillon", temps: s.temps, dans: s.premier ? -s.c : (s.temps ? g.Ts : g.T) * ca - s.c, sur: (s.temps ? g.Ts : g.T) * ca };
    return { t: "dos", bulle: Math.sin(s.phi) };
  }
  const versPlot = s => { s.phase = "marques"; s.tm = 0; s.parti = false; s.bip = (Math.imul(s.bip, 1103515245) + 12345) & 0x7fffffff; s.signal = REG.marques[0] + s.bip / 0x7fffffff * (REG.marques[1] - REG.marques[0]); };
  function plonger(s, r) { const q = 1 - borne((r - REG.reacBonne) / (REG.reacLente - REG.reacBonne), 0, 1); s.vEntree = mel(REG.vPlonge[0], REG.vPlonge[1], q); s.phase = "vol"; s.minuteur = REG.vol; s.d = 0; s.evt.push("plonge"); return q; }
  function reprendre(s) { s.phase = "nage"; s.premier = true; s.c = 0; s.temps = 0; s.charge = null; s.tenu = null; s.tete = false; s.phi = 0; s.demi = { t: 0, q: 0, p: 0, e: 0 }; s.ratees = 0; s.evt.push("sort"); }
  // Le joueur appuie. cote : 0 à gauche, 1 à droite (ne sert qu'au crawl).
  function appui(s, cote) {
    if (s.fini) return;
    if (s.phase === "fiche") { if (s.tp > 0.7) versPlot(s); return; }
    if (s.phase === "marques") {
      if (s.tm < 0.35) return;
      if (s.tm < s.signal + REG.reacMin) { if (s.faux >= 2) return; s.faux++; s.penal += REG.faux; s.serie = 0; chute(s); dire(s, "Faux départ, 1 s de pénalité", -1); s.evt.push("faux"); versPlot(s); return; }
      const r = s.tm - s.signal, q = plonger(s, r); if (q >= 1) { s.gestes += 30; s.bonus++; if (!s.lib) enchaine(s, 1); dire(s, "Départ canon", 1); } else dire(s, "Réaction : " + virgule(r, 2) + " s", 0); return;
    }
    if (s.phase === "coulee") {
      if (s.sousT < REG.sousMin) return;
      const ec = s.v - REG.vRep;
      if (ec > REG.vRepFen[1]) { s.v *= 0.93; dire(s, "Remontée trop tôt", -1); } else if (ec < -REG.vRepFen[0]) dire(s, "Remontée tardive", 0); else { s.gestes += 30; s.bonus += 0.5; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.15); enchaine(s, 1); dire(s, "Belle coulée", 1); }
      reprendre(s); if (nage(s) === "crawl") geste(s, cote); else if (nage(s) === "papillon") geste(s, cote); return;
    }
    if (s.phase === "attente") return elancer(s, s.tm);
    if (s.phase !== "nage" || s.lib) return;
    if (zoneMur(s)) return tourner(s);
    geste(s, cote);
  }
  function geste(s, cote) {
    const n = nage(s), g = NAGES[n], ca = cadence(s); if (s.premier) { s.ecart = 0; s.pile = false; }
    if (n === "crawl") {
      const meme = !s.premier && cote === s.cote, ec = s.c - g.T * ca, fixe = mecanique(s), q = s.premier ? 0.9 : meme || fixe ? 0.15 : qualite(s, ec);
      pousser(s, q, 1); juger(s, q, 6); if (meme) dire(s, "Changez de bras", -1); else if (fixe) dire(s, "Suivez l'anneau", -1); else if (q < 0.7 && ec < 0) dire(s, "Trop tôt", -1);
      s.c = 0; s.cote = cote; s.premier = false; s.tenu = 0; s.tete = false; s.evt.push("coup");
    } else if (n === "brasse") {
      const ec = s.premier ? 0 : s.c - g.G * ca, fixe = mecanique(s); if (fixe) dire(s, "Suivez l'anneau", -1); s.glisseQ = fixe ? 0.2 : ec < -REG.bon ? Math.max(0.45, 1 + ec) : 1;
      if (s.glisseQ < 0.8) { s.v *= 0.86; dire(s, "Laissez glisser", -1); }
      s.charge = 0; s.premier = false;
    } else if (n === "papillon") {
      if (!s.premier && s.c > 1.9 * g.T) s.temps = 0;
      const vise = (s.temps ? g.Ts : g.T) * ca, ec = s.c - vise, q = s.premier ? 0.9 : s.c < 0.22 ? 0.1 : qualite(s, ec);
      pousser(s, q, s.temps ? 0.85 : 0.5); juger(s, q, 6); if (q < 0.7 && ec < 0) dire(s, s.temps ? "Trop serré" : "Attendez l'onde", -1);
      s.c = 0; s.premier = false; s.temps = 1 - s.temps; s.haut = false; s.evt.push(s.temps ? "petit" : "coup");
    }
  }
  // Papillon : glisser vers le haut sort la tête et rend du souffle.
  function monter1(s) { if (s.phase === "nage" && nage(s) === "papillon" && !s.haut && s.c < 0.5) { s.haut = true; s.tete = true; s.o2 = Math.min(100, s.o2 + 34); s.v *= 0.96; s.evt.push("souffle"); } }
  function relache(s) {
    if (s.fini || s.phase !== "nage") return;
    const n = nage(s);
    if (n === "crawl") { s.tenu = null; s.tete = false; }
    else if (n === "brasse" && s.charge !== null && s.charge < 0.8 * NAGES.brasse.T && presMur(s)) { pousser(s, 0.75, 1); s.charge = null; s.c = 0; }   // le mur coupe le geste : ni faute, ni gain
    else if (n === "brasse" && s.charge !== null) {
      const g = NAGES.brasse, ec = s.charge - g.T * cadence(s), q0 = qualite(s, ec), q = q0 >= 1 && s.glisseQ < 1 ? 0.85 * s.glisseQ : q0 * s.glisseQ;
      pousser(s, q, 1); juger(s, q, 12); if (q0 < 0.7 && ec < 0) dire(s, "Relâché trop tôt", -1);
      s.o2 = Math.min(100, s.o2 + 21 * Math.max(0.3, q)); s.charge = null; s.c = 0; s.evt.push("coup");
    } else if (n === "dos" && zoneMur(s)) tourner(s);
  }
  // Le mur : virage, relais ou touche d'arrivée, selon la longueur.
  function tourner(s) {
    const dm = s.LB - s.d, v = Math.max(vit(s), 0.8), ec = dm - REG.ideal;
    if (passage(s)) { if (dm / v > REG.relTot) { s.penal += REG.relFaute; s.serie = 0; chute(s); dire(s, "Relais volé, 1,5 s de pénalité", -1); s.evt.push("faux"); } return elancer(s, 0, dm / v); }
    const parfait = Math.abs(ec) <= REG.idFen * s.D, q = parfait ? 1 : ec > 0 ? 1 - 0.65 * borne((ec - REG.idFen) / (REG.zone - REG.ideal - REG.idFen), 0, 1) : 0.6;
    if (s.L === s.nages.length - 1) { s.phase = "allonge"; s.cul = { q, parfait }; if (parfait) { s.gestes += 30; s.bonus++; s.stats.parfaits++; dire(s, "Touche parfaite", 1); } return; }
    if (parfait) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.1); s.bonus++; enchaine(s, 1); dire(s, "Virage pile !", 1); } else dire(s, ec > 0 ? "Virage pris de loin" : "Virage au ras du mur", 0);
    s.cul = { d0: s.d, q, parfait, duree: REG.virage + Math.max(0, dm - 1.3) / v }; s.phase = "virage"; s.minuteur = s.cul.duree; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("virage");
  }
  // Le relais : le nageur suivant s'élance. r : temps perdu après la touche ; avance : temps qui manquait encore à l'arrivant.
  function elancer(s, r, avance) {
    if (avance !== undefined) s.tc += avance; const ok = r <= REG.relBon && (avance === undefined || avance <= REG.relTot);
    s.L++; const q = plonger(s, r < REG.relBon ? 0 : REG.reacBonne + (r - REG.relBon) * 0.9); s.o2 = 100; s.serie = ok ? s.serie : 0; s.rythme *= 0.5;
    if (ok) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; s.bonus++; enchaine(s, 1); dire(s, "Relais pile !", 1); } else if (avance === undefined && q < 1) dire(s, "Relais tardif", 0);
  }
  const boire = s => { s.phase = "tasse"; s.minuteur = REG.tasse; s.o2 = 0; s.charge = null; s.tenu = null; s.tete = false; s.rythme = 0; s.serie = 0; chute(s); dire(s, "La tasse ! Pensez à respirer", -1); s.evt.push("tasse"); };
  function finir(s, reste) {
    s.arrivee = true; s.d = s.LB; s.tA = moment(s) - (reste || 0); s.place = place(s); s.reussi = s.tA <= s.cible; if (!s.fautes) { s.bonus += 2; if (s.reussi) dire(s, "Sans faute !", 1); } s.fini = true; s.phase = "fin"; s.evt.push("arrivee");
    if (s.place === 1) s.stats.victoires = 1;
  }
  // À x4, quatre secondes où le souffle ne baisse plus, une fois par longueur (tous les cinquante mètres en eau libre).
  function soufleOr(s, dt) { s.or = Math.max(0, s.or - dt); const l = s.lib ? Math.floor(s.d / 50) : s.L; if (s.mult >= 4 && s.or <= 0 && s.orL !== l) { s.orL = l; s.or = 4; s.evt.push("or"); } }
  function pasLibre(s, dt) {
    // Allure : au-delà de la moitié, on puise dans le souffle ; à l'abri d'un concurrent, l'eau est plus facile.
    s.abri = s.riv.some(r => { const p = rival(s, r, moment(s)); return !p.fini && p.D - s.d > 0.9 && p.D - s.d < 3.4 && Math.abs(xRival(s, r, p.D) - s.x) < 0.75; });
    const a = borne(s.allure, 0, 1), cible = (1.5 + 0.75 * a + (s.abri ? 0.16 : 0)) * (s.o2 < 20 ? 0.85 : 1) * (s.choque > 0 ? 0.5 : 1);
    s.v += (cible - s.v) * Math.min(1, 1.6 * dt); s.choque = Math.max(0, s.choque - dt);
    s.vx += (borne(s.doigt, -1, 1) * 1.35 - s.vx) * Math.min(1, 5 * dt);
    let pousse = 0; for (const c of s.courants) if (s.d > c.z0 && s.d < c.z1) pousse = c.p;
    s.x = borne(s.x + (s.vx + pousse) * dt, -7, 7); s.o2 = Math.min(100, s.o2 - (s.abri ? 0.6 : 1) * (s.or > 0 ? Math.min(0, 18 * a * a - 5) : 18 * a * a - 5) * dt); soufleOr(s, dt);
    s.c += dt * (0.7 + 0.6 * a); const avant = s.d; s.d += Math.sqrt(Math.max(0.2, s.v * s.v - s.vx * s.vx * 0.55)) * (1 + s.elan) * dt;
    for (const b of s.bouees) if (!b.etat && s.d >= b.z) {
      const e = (s.x - b.x) * b.cote;
      if (e < 0.25) { b.etat = -1; s.penal += 3; s.serie = 0; chute(s); dire(s, "Bouée manquée, 3 s de pénalité", -1); s.evt.push("faux"); }
      else { b.etat = 1; const ras = e < 1.15; precise(s, ras ? 1 - (e - 0.25) / 2.2 : 0.3); s.gestes += ras ? 60 : 20; if (ras) { s.stats.virages++; s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.bonus += 0.5; enchaine(s, 1); } dire(s, ras ? "Au ras de la bouée" : "Bouée passée", 1); s.evt.push("ok"); }
    }
    for (const m of s.meduses) if (!m.touchee && Math.hypot(m.x - s.x, m.z - s.d - 0.3) < m.r + 0.25) { m.touchee = 1; s.choque = 1.3; s.o2 = Math.max(5, s.o2 - 12); s.serie = 0; chute(s); dire(s, "Aïe, une méduse", -1); s.evt.push("faux"); }
    if (s.o2 <= 0) boire(s); else if (s.d >= s.LB) finir(s, (s.d - s.LB) / Math.max(0.5, (s.d - avant) / dt));
  }
  const xRival = (s, r, z) => s.lib ? ligneIdeale(s, z, 0.9 + Math.abs(r.ecart) * 0.3) + r.ecart * (z < 8 ? 1 - z / 14 : 0.43) + Math.sin(z * 0.21 + r.i * 2) * 0.35 : 0;
  function unPas(s) {
    const dt = PAS;
    if (s.phase === "fiche") { s.tp += dt; if (s.tp > 14) versPlot(s); return; }
    s.t += dt;
    // L'élan du palier : il monte vite, avec une poussée à chaque palier pris, et retombe doucement.
    s.jet = Math.max(0, s.jet - dt); const vise = REG.elan[s.pal] * (s.lib ? 0.6 : 1) + (s.jet > 0 ? REG.jet : 0); s.elan += borne(vise - s.elan, -0.12 * dt, 0.45 * dt);
    if (s.phase === "marques") { s.tm += dt; if (s.tm >= s.signal) { if (!s.parti) { s.parti = true; s.evt.push("bip"); } s.tc += dt; if (s.tm - s.signal > REG.reacMax) plonger(s, REG.reacMax); } return; }
    s.tc += dt;
    if (moment(s) > s.cible + REG.barriere) { s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Hors délai", -1); return; }
    const kAir = (s.T.air || 1), av = s.d;
    if (s.phase === "vol") { s.minuteur -= dt; s.d = REG.volDist * (1 - Math.max(0, s.minuteur) / REG.vol); if (s.minuteur <= 0) { s.v = s.vEntree; s.sousT = 0; s.phase = s.lib ? "nage" : "coulee"; s.evt.push("entre"); } }
    else if (s.phase === "coulee") { s.sousT += dt; s.v -= REG.kSous * s.v * s.v * dt; s.d += vit(s) * dt; s.o2 -= REG.airSous * kAir * dt; if (s.o2 <= 0) boire(s); else if (s.v < REG.vRemonte) { dire(s, "Remontée tardive", 0); reprendre(s); } }
    else if (s.phase === "nage" && s.lib) pasLibre(s, dt);
    else if (s.phase === "nage") {
      const n = nage(s), g = NAGES[n]; s.c += dt;
      if (n === "crawl" && s.tenu !== null) { s.tenu += dt; if (!s.tete && s.tenu >= REG.respT) { s.tete = true; s.o2 = Math.min(100, s.o2 + REG.respGain); s.v *= 1 - REG.respCout; s.evt.push("souffle"); } }
      if (n === "brasse" && s.charge !== null) { s.charge += dt; if (s.charge > 2.2 * g.T) relache(s); }
      if (n === "papillon" && s.c > 0.45) s.tete = false;
      if (n === "dos") {
        s.phi += dt * 6.2832 / (g.T * cadence(s));
        const e = Math.abs(borne(s.doigt, -1.3, 1.3) - Math.sin(s.phi)), tol = 0.27 * s.D, q = e <= tol ? 1 : Math.max(0.08, 1 - (e - tol) * 1.7);
        s.v += g.a * q * eff(s) * dt * Math.max(0, 1.6 - s.v / 2.6); s.demi.t += dt; s.demi.q += q * dt; s.demi.e += e * dt; if (e <= tol * 0.6) s.demi.p += dt; s.suivi = q;
        // Chaque demi-balancement est un coup de bras, jugé sur le suivi moyen.
        if (s.demi.t >= g.T * cadence(s) / 2) { const m = s.demi.q / s.demi.t; s.pile = s.demi.p / s.demi.t > 0.85; precise(s, 1 - s.demi.e / s.demi.t / 0.3); if (!presMur(s)) juger(s, m > 0.87 ? 1 : m > 0.62 ? 0.75 : 0.4, 8); if (m <= 0.62) { s.ratees++; if (s.ratees > 2) dire(s, "Suivez la bulle", -1); } else s.ratees = 0; s.demi = { t: 0, q: 0, p: 0, e: 0 }; s.cote = 1 - s.cote; s.evt.push("coup"); }
      }
      s.vague = Math.max(0, s.vague - dt); s.v = Math.max(0.15, s.v - g.k * (s.vague > 0 ? REG.kVague : 1) * (n === "brasse" && s.charge !== null ? 1.25 : 1) * s.v * s.v * dt); s.d += vit(s) * dt; s.o2 = Math.min(100, s.o2 - (s.or > 0 && g.air > 0 ? 0 : g.air) * (g.air > 0 ? kAir : 1 / kAir) * dt); soufleOr(s, dt); if (n === "dos" && s.fan !== s.L && s.LB - s.d < 5) { s.fan = s.L; s.evt.push("fanions"); }
      if (s.o2 <= 0) boire(s);
      else if (s.L === s.nages.length - 1) { if (s.d >= s.LB) finir(s, (s.d - s.LB) / vit(s)); }
      else if (passage(s)) { if (s.d >= s.LB) { s.d = s.LB; s.phase = "attente"; s.tm = 0; s.charge = null; } }
      else if (s.LB - s.d <= REG.mur) { dire(s, "Le mur !", -1); s.serie = 0; chute(s); s.rythme *= 0.5; s.cul = { d0: s.d, q: 0.3, duree: REG.choc, choc: true }; s.phase = "virage"; s.minuteur = REG.choc; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("faux"); }
    }
    else if (s.phase === "tasse") { s.minuteur -= dt; s.v = Math.max(0.1, s.v - 1.4 * s.v * dt); s.d = Math.min(s.LB - REG.mur - 0.02, s.d + vit(s) * dt); if (s.minuteur <= 0) { s.o2 = 48; reprendre(s); } }
    else if (s.phase === "virage") { s.minuteur -= dt; s.d = mel(s.cul.d0, s.LB, doux(1 - s.minuteur / s.cul.duree)); if (s.minuteur <= 0) { s.L++; s.d = 0; s.v = s.cul.parfait ? REG.vPile : REG.vPousse * (0.5 + 0.5 * s.cul.q); s.phase = "coulee"; s.sousT = 0; s.evt.push("pousse"); } }
    else if (s.phase === "attente") { s.tm += dt; if (s.tm > REG.relMax) elancer(s, s.tm); }
    else if (s.phase === "allonge") { s.v = Math.max(0.6, s.v - 0.14 * s.v * s.v * dt); s.d += vit(s) * dt; const but = s.LB - (s.cul.parfait ? 0.75 : 0.45); if (s.d >= but) finir(s, (s.d - but) / vit(s)); }
    s.somme += Math.max(0, Math.min(s.LB, s.d) - Math.min(s.LB, av)) * effectif(s); s.stats.pointe = Math.max(s.stats.pointe, Math.round(vit(s) * 100)); if (s.d > av) s.stats.metres = Math.floor(fait(s));
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); verser(s); } }
  // Le score : la part du chrono, multipliée par le multiplicateur moyen de la course, plus les bonus de risque ; puis tout est ramené
  // à l'échelle commune. Qualification au plus juste et sans éclat : 1 000 points, fois le coefficient du niveau ; course parfaite : 2 500.
  // La course parfaite de chaque niveau est mesurée par simulation : tp (temps), mm (multiplicateur moyen), bn (bonus).
  // Une course dans le vert mène à la troisième étoile et un raté coûte un cran ; de 2 250 à la course parfaite (2 500), la pente se raidit : la quatrième se mérite.
  const COURBE = [[1000, 1000], [1200, 1500], [1600, 1850], [2250, 2250]], valoir = v => { if (v >= 2500) return v; if (v > 2250) { const u = (v - 2250) / 250; return 2250 + 250 * u * (0.2 + 0.8 * u); } for (let i = 1; i < 4; i++) if (v <= COURBE[i][0]) { const [a, x] = COURBE[i - 1], [b, y] = COURBE[i]; return x + (y - x) * Math.max(0, v - a) / (b - a); } };
  // s.vu : le score affiché et rendu, à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche). Les mètres parcourus paient un peu, et chaque geste
  // le porte aux neuf dixièmes de ce que vaut déjà la course, chrono et précision compris ; l'arrivée paie le reste. Il ne redescend jamais, même course perdue.
  const PART = 0.9, score = s => s.vu || 0, suivi = s => borne((precision(s) - 0.05) / 0.15, 0, 1);   // l'anneau est-il suivi ? en martelant : 0
  function verser(s) {
    const k = s.nPrec + s.gestes, v = bareme(s), av = s.vu || 0; s.vu = Math.max(av, Math.floor(s.fini ? v : k !== s.compte ? Math.max(v, PART * enVue(s, 1)) : v)); s.compte = k;
    if (s.evt.includes("gain")) s.gain += s.vu - av;   // le palier affiche ce qu'il rapporte vraiment
  }
  function bareme(s) {
    const coef = 1 + s.n / 2, T = s.T; if (!s.reussi) return Math.round((600 * fait(s) / s.total * suivi(s) + Math.min(100, s.gestes / 5) + s.prime) * coef);
    const chrono = borne((s.cible - s.tA) / Math.max(1, s.cible - T.tp), 0, 1), mult = borne((moyenne(s) - 1) / (T.mm - 1), 0, 1.1), bonus = borne(s.bonus / T.bn, 0, 1), fin = borne((precision(s) - 0.3) / (T.pr - 0.3), 0, 1.1);
    const brut = 1000 * (1 + 0.35 * Math.pow(chrono, 1.7)) * (1 + 0.5 * Math.pow(mult, 1.4)) + 60 * bonus + 260 * Math.pow(fin, 2) + s.prime, v = valoir(brut); return Math.round(Math.min(3000, v) * coef);
  }

  // Où en est la partie, pour les étoiles du bandeau : les points acquis, plus la part déjà méritée de l'arrivée si l'on continue au même rythme (le vrai bilan, sur une copie). À l'arrivée, c'est le score.
  const auBout = (x, a, typ) => x + (1 - a) * (a > 0.02 ? mel(typ, x / a, a) : typ);   // x acquis au bout de la part a de la partie : le total attendu ; typ, celui d'une bonne partie ordinaire
  // juste : 1 pour le compte du haut ; une course en retard sur la qualification y vaut d'autant moins, et des gestes au hasard n'y gagnent rien.
  function enVue(s, juste) {
    const v = bareme(s); if (s.fini || s.phase === "fiche") return Math.max(v, score(s)); const T = s.T, a = borne(fait(s) / s.total, 0, 1), f = Object.assign({}, s, { reussi: true, tA: auBout(moment(s), a, mel(T.tp, s.cible, 0.55)), bonus: auBout(s.bonus, a, T.bn * 0.6) });
    return v + a * (bareme(f) * (juste ? mel(1, Math.exp(-6 * Math.max(0, f.tA / s.cible - 1)), a) * suivi(s) : 1) - v);
  }

  /* ================= Le dessin et les commandes (navigateur seulement) ================= */
  // Les lieux. eau : teinte au loin, teinte sous le nageur ; fond : carreaux du fond ; plage : bord du bassin ; cote : ce qui garnit les bords.
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const LIEUX = {
    ecole: { nom: "Bassin-école", eau: ["#BFF0F2", "#2FA9C9"], creux: "#1E7FA8", plage: ["#EFE6FA", "#D9CBF0"], corde: [R, C], cote: "meeple", dense: 0.35, lum: 0.3 },
    bain: { nom: "Bain-marie à 37 °C", eau: ["#D6F2D8", "#36A58E"], creux: "#1F7A70", plage: ["#F6E3C8", "#E3BE93"], corde: [O, C], cote: "flacon", dense: 0.8, lum: 0.34, vapeur: 1 },
    terrasse: { nom: "Bassin d'altitude", eau: ["#CDEBFF", "#2D8FDC"], creux: "#1B66B4", plage: ["#FFFFFF", "#DCE8F4"], corde: [B, C], cote: "sapin", dense: 0.75, lum: 0.42, ciel: 1 },
    olympique: { nom: "Stade nautique", eau: ["#A9E6F7", "#1887C4"], creux: "#0F5C96", plage: ["#DCE3F5", "#AAB6DA"], corde: [Y, "#3A7BD5"], cote: "meeple", dense: 1, lum: 0.32 },
    froid: { nom: "Chambre froide à 4 °C", eau: ["#EAF8FF", "#69B7D9"], creux: "#3C86B5", plage: ["#F4FBFF", "#C6E0F0"], corde: ["#5B8FD0", C], cote: "glace", dense: 0.8, lum: 0.4, neige: 1 },
    nuit: { nom: "Stade de nuit", eau: ["#5FD3F0", "#0E5FB4"], creux: "#093B86", plage: ["#4B36A0", "#2C1A73"], corde: [Y, R], cote: "meeple", dense: 1, lum: 0.5, nuit: 1 },
    lac: { nom: "Lac de montagne", eau: ["#C7E3E6", "#2C7F96"], creux: "#1C5F78", lum: 0.26, ciel: 1, large: 1 },
    baie: { nom: "Baie au couchant", eau: ["#FFC79A", "#7A4C93"], creux: "#4A2F7A", lum: 0.42, ciel: 1, large: 1, soir: 1 },
  };
  // Une phrase par geste : [au doigt, à la souris ou au clavier, le conseil au doigt, le conseil au clavier s'il change].
  const GESTES = {
    crawl: ["Touchez à gauche, puis à droite, quand l'anneau se referme.", "Flèches gauche et droite, quand l'anneau se referme.", "Gardez l'appui un instant : le nageur respire.", "Gardez la flèche enfoncée un instant : il respire."],
    brasse: ["Tenez le doigt posé, relâchez quand l'anneau devient vert.", "Tenez Espace ou le clic, relâchez quand l'anneau devient vert.", "Puis laissez glisser avant de reprendre."],
    dos: ["Gardez le doigt posé et suivez la bulle, de gauche à droite.", "Suivez la bulle à la souris, ou aux flèches.", "Au mur, sous les fanions : levez le doigt.", "Au mur, sous les fanions : clic ou Espace."],
    papillon: ["Deux touches rapprochées, une pause, et on recommence.", "Espace, Espace, une pause, et on recommence.", "Glissez vers le haut en touchant : il respire.", "Flèche haut au lieu d'Espace : le nageur respire."],
    libre: ["Le doigt donne le cap ; plus haut, plus vite.", "La souris (ou les flèches) donne le cap ; plus haut, plus vite.", "Passez les bouées du côté de la flèche, épargnez le souffle."],
  };
  const CONSIGNE = { bip: ["Attendez le bip…", "Plongez !"], coulee: "Sous l'eau : touchez quand l'anneau se referme", mur: "Le mur : touchez quand l'anneau se referme", relais: "Relais : touchez quand la main touche le mur" };
  const melC = {}, teinte = (a, b, u) => { const cle = a + b + Math.round(u * 10); if (melC[cle]) return melC[cle]; const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), p = h(a), q = h(b); return melC[cle] = "#" + p.map((x, i) => Math.round(mel(x, q[i], u)).toString(16).padStart(2, "0")).join(""); };
  const hasard = g => () => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return g / 0x7fffffff; };
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  // Les petites images des bords : meeples, flacons, sapins, blocs de glace. Peintes une fois, posées à leur distance.
  const SPR = {};
  function sprite(quoi, k, am) {
    const cle = quoi + k + (am ? am[0] : ""); if (SPR[cle]) return SPR[cle]; const c = toile(72, 96), g = c.getContext("2d"), T = [O, P, V, Y, G, B, C, R][k % 8]; g.scale(2, 2); g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = 1.6;
    if (quoi === "meeple") { g.fillStyle = T; g.beginPath(); g.moveTo(14, 18); g.lineTo(4, 23); g.lineTo(4, 29); g.lineTo(12, 28); g.lineTo(6, 46); g.lineTo(15, 46); g.lineTo(18, 38); g.lineTo(21, 46); g.lineTo(30, 46); g.lineTo(24, 28); g.lineTo(32, 29); g.lineTo(32, 23); g.lineTo(22, 18); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(18, 12, 7.5, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.arc(15.5, 9.5, 2.4, 0, 6.3); g.fill(); g.fillStyle = "rgba(38,7,109,.16)"; g.beginPath(); g.moveTo(22, 19); g.lineTo(30, 46); g.lineTo(22, 46); g.closePath(); g.fill(); }
    else if (quoi === "flacon") { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.roundRect(7, 14, 22, 32, [8, 8, 3, 3]); g.fill(); g.stroke(); g.fillStyle = T; g.beginPath(); g.roundRect(8.5, 26, 19, 18.5, 2); g.fill(); g.fillStyle = C; g.fillRect(10, 30, 16, 9); g.fillStyle = N; g.fillRect(12, 32, 11, 1.4); g.fillRect(12, 35, 7, 1.4); g.fillStyle = "#C9CBD6"; g.beginPath(); g.roundRect(11, 6, 14, 8, 2); g.fill(); g.stroke(); g.fillStyle = T; g.beginPath(); g.roundRect(10, 3, 16, 4.5, 2); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(10, 17, 2.4, 25); }
    else if (quoi === "sapin") { g.fillStyle = "#6B4326"; g.fillRect(16, 40, 5, 7); for (const [y, l] of [[43, 15], [33, 12], [22, 9]]) { g.fillStyle = "#1F5C49"; g.beginPath(); g.moveTo(18, y - 17); g.lineTo(18 + l, y); g.lineTo(18 - l, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#F4FAFF"; g.beginPath(); g.moveTo(18, y - 17); g.lineTo(18 + l * 0.6, y - 6); g.lineTo(18, y - 8.5); g.lineTo(18 - l * 0.6, y - 6); g.closePath(); g.fill(); } }
    else { g.fillStyle = "#D8F0FC"; g.beginPath(); g.moveTo(4, 46); g.lineTo(6, 24 - k % 3 * 5); g.lineTo(17, 12 - k % 2 * 6); g.lineTo(29, 22); g.lineTo(32, 46); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#A9D6EE"; g.beginPath(); g.moveTo(17, 12 - k % 2 * 6); g.lineTo(29, 22); g.lineTo(32, 46); g.lineTo(20, 46); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.moveTo(8, 40); g.lineTo(10, 25); g.lineTo(14, 21); g.lineTo(12, 40); g.fill(); }
    // Le modelé : lumière d'en haut à gauche, ombre en bas à droite, teinte du lieu.
    g.globalCompositeOperation = "source-atop"; const mo = g.createLinearGradient(6, 2, 32, 46); mo.addColorStop(0, "rgba(255,255,255,.34)"); mo.addColorStop(0.45, "rgba(255,255,255,0)"); mo.addColorStop(1, "rgba(16,6,56,.42)"); g.fillStyle = mo; g.fillRect(0, 0, 36, 48); if (am) { g.globalAlpha = Math.min(0.5, am[1] * 1.5); g.fillStyle = am[0]; g.fillRect(0, 0, 36, 48); }
    return SPR[cle] = c;
  }
  /* --- L'eau libre : un ciel peint une fois, et une vraie surface calculée point par point qui le reflète --- */
  // Un bruit doux, pour les nuages, les crêtes et la neige des sommets.
  function bruit(g) {
    const h = hasard(g), T = new Float32Array(65536); for (let i = 0; i < 65536; i++) T[i] = h();
    const n = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const i = a & 255, j = (b & 255) << 8, i1 = (a + 1) & 255, j1 = ((b + 1) & 255) << 8; return mel(mel(T[i + j], T[i1 + j], u), mel(T[i + j1], T[i1 + j1], u), v); };
    return (x, y, o) => { let s = 0, k = 0.5, t = 0; for (; o > 0; o--) { s += k * n(x, y); t += k; k *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; } return s / t; };
  }
  const rampe = (L, u) => { let i = 1; while (i < L.length - 1 && u > L[i][0]) i++; const a = L[i - 1], b = L[i], k = borne((u - a[0]) / (b[0] - a[0]), 0, 1); return [mel(a[1], b[1], k), mel(a[2], b[2], k), mel(a[3], b[3], k)]; };
  const SOLEIL = { x: 238, e: 8 }, CIELS = {};
  const MERS = {
    baie: { ciel: [[0, 255, 206, 128], [0.07, 255, 170, 100], [0.2, 236, 110, 104], [0.4, 158, 72, 128], [0.68, 84, 50, 120], [1, 44, 32, 88]], fond: [22, 24, 62], creux: [48, 44, 92], ecume: [255, 196, 178], eclat: [255, 198, 128], houle: 1 },
    terrasse: { ciel: [[0, 232, 243, 250], [0.14, 176, 216, 244], [0.5, 84, 158, 224], [1, 30, 92, 180]] },
    nuit: { ciel: [[0, 74, 62, 158], [0.2, 46, 34, 118], [0.6, 20, 12, 66], [1, 9, 4, 36]] },
    lac: { ciel: [[0, 226, 240, 247], [0.12, 190, 222, 242], [0.45, 118, 176, 226], [1, 58, 122, 196]], fond: [10, 62, 84], creux: [26, 112, 124], ecume: [240, 250, 252], eclat: [255, 252, 232], houle: 0.55 },
  };
  function ciel(nom, HZ) {
    if (CIELS[nom]) return CIELS[nom];
    const k = 1.5, w = Math.round(W * k), h = Math.round(HZ * k), c = toile(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), D = im.data, M = MERS[nom], soir = nom === "baie", nuit = nom === "nuit", b = bruit(soir ? 41 : nom === "terrasse" ? 29 : 23);
    for (let j = 0; j < h; j++) {
      const E = HZ - j / k, base = rampe(M.ciel, E / HZ), pr = 1 + 16 / (E + 13), v = 30 / (E * 0.075 + 1);
      for (let i = 0; i < w; i++) {
        const X = i / k, dx = X - SOLEIL.x, de = E - SOLEIL.e, ds = Math.sqrt(dx * dx + de * de * 1.5); let [R0, V0, B0] = base;
        if (soir) { const a = Math.exp(-ds / 70) * 0.8, f = Math.exp(-ds / 20); R0 += 90 * a + 60 * f; V0 += 105 * a + 90 * f; B0 += 30 * a + 60 * f; }
        const u = (X - 180) * 0.0115 * pr + 40, n = b(u, v, 5), co = doux((n - (soir ? 0.47 : 0.52)) / 0.2);
        if (co > 0.01) {
          // La lumière vient du soleil : au couchant, d'en bas et du côté du soleil ; au lac, d'en haut.
          const m = b(u + (soir ? borne(-dx / 45, -1, 1) * 0.05 * pr : 0.03), v + (soir ? 0.42 : -0.4), 3), l = borne(0.5 + (n - m) * 4.2, 0, 1), pres = Math.exp(-ds / 95);
          const A = soir ? [mel(74, 150, pres), mel(48, 74, pres), mel(104, 96, pres)] : nuit ? [24, 16, 70] : [158, 182, 210], Z = nuit ? [92, 80, 168] : soir ? [255, mel(128, 214, pres), mel(104, 140, pres)] : [255, 255, 255], op = co * (nuit ? 0.55 : soir ? 0.92 : 0.95) * borne(E / 14, 0.15, 1);
          R0 = mel(R0, mel(A[0], Z[0], l), op); V0 = mel(V0, mel(A[1], Z[1], l), op); B0 = mel(B0, mel(A[2], Z[2], l), op);
        }
        const q = (j * w + i) * 4; D[q] = R0; D[q + 1] = V0; D[q + 2] = B0; D[q + 3] = 255;
      }
    }
    if (!soir && !nuit) {
      // Les sommets : roche et neige, éclairées d'un côté, de plus en plus voilées par la distance.
      for (const [g0, haut, fr, voile, neige] of [[3, 78, 0.013, 0.5, 0.75], [57, 52, 0.021, 0.24, 0.5]]) for (let i = 0; i < w; i++) {
        const X = i / k, cr = 1 - Math.abs(2 * b(X * fr + g0, g0, 4) - 1), top = 10 + haut * Math.pow(cr, 1.5) * 0.92;
        for (let e = 0; e < top; e += 1 / k) { const j = Math.round((HZ - e) * k) - 1; if (j < 0 || j >= h) continue; const p = top - e, r = b(X * 0.06 + p * 0.035 + g0, e * 0.05 + p * 0.02, 4), l = borne(0.5 + (r - b(X * 0.06 + p * 0.035 + g0 + 0.16, e * 0.05 + p * 0.02 + 0.05, 4)) * 5, 0, 1), sn = doux((e / haut + (r - 0.5) * 0.9 - (1 - neige)) / 0.12), q = (j * w + i) * 4, vo = voile + 0.4 * (1 - e / top) * (1 - voile); D[q] = mel(mel(mel(62, 128, l), mel(168, 255, l), sn), 206, vo); D[q + 1] = mel(mel(mel(74, 126, l), mel(190, 253, l), sn), 228, vo); D[q + 2] = mel(mel(mel(104, 138, l), mel(222, 248, l), sn), 241, vo); }
      }
    }
    g.putImageData(im, 0, 0); g.scale(k, k);
    const crete = (g0, bas, amp, fr, haut, pied, sapins) => { const d = g.createLinearGradient(0, HZ - bas - amp, 0, HZ); d.addColorStop(0, haut); d.addColorStop(1, pied); g.fillStyle = d; g.beginPath(); g.moveTo(0, HZ); for (let X = 0; X <= W; X += sapins ? 1.1 : 2) { const o = soir ? borne((Math.abs(X - SOLEIL.x) - 20) / 110, 0, 1) : 1, y = bas * o + amp * o * b(X * fr + g0, g0, 4) + (sapins ? sapins * (0.4 + 0.6 * b(X * 0.7, g0, 1)) * (Math.round(X / 1.1) % 2) : 0); g.lineTo(X, HZ - y); } g.lineTo(W, HZ); g.fill(); };
    if (soir) {
      const s = g.createRadialGradient(SOLEIL.x, HZ - SOLEIL.e, 6, SOLEIL.x, HZ - SOLEIL.e, 46); s.addColorStop(0, "rgba(255,250,214,1)"); s.addColorStop(0.27, "rgba(255,240,180,1)"); s.addColorStop(0.33, "rgba(255,206,120,.55)"); s.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = s; g.fillRect(SOLEIL.x - 50, HZ - 60, 100, 60);
      crete(5, 6, 34, 0.02, "#C9708A", "#F09A7C"); crete(19, 3, 26, 0.028, "#93507F", "#D07B7C"); crete(33, 0, 19, 0.036, "#5A3370", "#99566F");
      // Le phare, sur sa pointe.
      g.fillStyle = "#3B2258"; g.beginPath(); g.moveTo(40, HZ); g.quadraticCurveTo(64, HZ - 9, 96, HZ - 6); g.quadraticCurveTo(116, HZ - 3, 128, HZ); g.fill(); g.beginPath(); g.moveTo(74, HZ - 7); g.lineTo(75.6, HZ - 31); g.lineTo(80.4, HZ - 31); g.lineTo(82, HZ - 7); g.fill(); g.fillStyle = "#FFB070"; g.fillRect(80.2, HZ - 30, 1, 22); g.fillStyle = "#3B2258"; g.fillRect(74.6, HZ - 33, 6.8, 2); g.fillRect(76, HZ - 38, 4, 2); const l = g.createRadialGradient(78, HZ - 34.5, 0.5, 78, HZ - 34.5, 13); l.addColorStop(0, "rgba(255,248,200,1)"); l.addColorStop(0.2, "rgba(255,226,140,.7)"); l.addColorStop(1, "rgba(255,210,120,0)"); g.fillStyle = l; g.fillRect(64, HZ - 48, 28, 28);
      const br = g.createLinearGradient(0, HZ - 26, 0, HZ); br.addColorStop(0, "rgba(255,176,120,0)"); br.addColorStop(1, "rgba(255,190,130,.5)"); g.fillStyle = br; g.fillRect(0, HZ - 26, W, 26);
    } else if (nuit) { const al = hasard(5); for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(255,250,236," + (0.25 + al() * 0.75) + ")"; g.beginPath(); g.arc(al() * W, al() * HZ * 0.6, 0.3 + al() * 0.7, 0, 6.3); g.fill(); } } else {
      crete(9, 8, 26, 0.016, "#5E8C96", "#A9C9CF", 3); crete(27, 3, 17, 0.022, "#24584F", "#5E8F8A", 6);
      const br = g.createLinearGradient(0, HZ - 16, 0, HZ); br.addColorStop(0, "rgba(226,240,246,0)"); br.addColorStop(1, "rgba(226,240,246,.6)"); g.fillStyle = br; g.fillRect(0, HZ - 16, W, 16);
    }
    // Le même ciel en petit, que l'eau vient lire pour son reflet.
    const p = toile(180, Math.ceil(HZ)), gp = p.getContext("2d", { willReadFrequently: true }); gp.drawImage(c, 0, 0, 180, HZ); return CIELS[nom] = { c, r: gp.getImageData(0, 0, 180, Math.ceil(HZ)).data, h: Math.ceil(HZ) };
  }
  // Les pentes des vaguelettes, une fois pour toutes : une somme d'ondes, qui se répète sans couture.
  let PENTES = null;
  function pentes() {
    if (PENTES) return PENTES; const n = 256, h = hasard(77), X = new Float32Array(n * n), Z = new Float32Array(n * n), Q = new Float32Array(n * n), S = new Float32Array(n), O0 = []; for (let i = 0; i < n; i++) S[i] = Math.sin(i / n * 6.283185);
    for (let i = 0; i < 26; i++) { const f = 2 + Math.floor(Math.pow(h(), 1.6) * 22), a = (h() - 0.5) * 2, kx = Math.round(f * Math.sin(a)), kz = Math.max(1, Math.round(f * Math.cos(a))); O0.push([kx, kz, Math.floor(h() * n), 1 / Math.pow(Math.hypot(kx, kz), 1.25)]); }
    let m = 0; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { let a = 0, b = 0, c = 0; for (const o of O0) { const p = o[0] * x + o[1] * z + o[2], co = S[(p + 64) & 255] * o[3]; a += co * o[0]; b += co * o[1]; c += S[p & 255] * o[3]; } const i = z * n + x; X[i] = a; Z[i] = b; Q[i] = c; m += b * b; }
    m = 1 / Math.sqrt(m / n / n); let mq = 0; for (let i = 0; i < n * n; i++) { X[i] *= m; Z[i] *= m; mq += Q[i] * Q[i]; } mq = 1 / Math.sqrt(mq / n / n); for (let i = 0; i < n * n; i++) Q[i] *= mq; return PENTES = { X, Z, Q };
  }
  const SINUS = new Float32Array(1024); for (let i = 0; i < 1024; i++) SINUS[i] = Math.sin(i / 1024 * 6.283185);
  // Une image de mer : v = la caméra (hc, bc, tx, tz, sinus et cosinus de sa pente, focale, centre), t = le temps.
  function mer(nom, o, HZ, v, t) {
    const M = MERS[nom], C0 = ciel(nom, HZ), T = pentes(), { X, Z, Q } = T, w = o.w, h = o.h, D = o.im.data, sx = W / w, sy = (H - HZ) / h, R0 = C0.r, hm = C0.h - 1, soir = nom === "baie", fo = M.fond, cr = M.creux, ec = M.ecume, el = M.eclat, hl = M.houle; let q = 0;
    const d1 = t * 13, d2 = t * 21, d3 = t * 9;
    for (let j = 0; j < h; j++) {
      if (o.demi && j % 2 === o.tour) { q += w * 4; continue; }
      const dy = (j + 0.5) * sy, r = (v.CY - HZ - dy) / v.F, f = v.hc * (r * v.SP + v.CP) / (v.SP - r * v.CP), cz = f * v.CP + v.hc * v.SP, m = cz / v.F, ff = f - v.bc, cL = v.cL, sL = v.sL; let wz = v.tz + ff * cL - (sx * 0.5 - 180) * m * sL;
      const loin = 1 / (1 + m * 3.2), fin = 1 / (1 + m * 26), a1 = (0.35 + 0.65 * loin), a2 = 0.62 * fin, base = 0.24 + 0.72 * Math.pow(1 - Math.min(1, dy / 330), 2.6), Ax = 26 + dy * 0.33, KG = 60, a3 = 1 / (1 + m * 60), a4 = 1 / (1 + m * 9), hz = Math.min(1, m * 1.5 - 0.35), brume = hz > 0 ? hz * 0.3 : 0;
      let wx = v.tx + (sx * 0.5 - 180) * m * cL + ff * sL; const px = sx * m * cL, pz = sx * m * sL;
      for (let i = 0; i < w; i++, wx += px, wz -= pz, q += 4) {
        const ph = (wz * 0.55 - t * 1.5) * 162.97, ph2 = (wz * 2.3 - t * 2.9) * 162.97, vz = Math.floor(wz * 15 + d1), vz2 = Math.floor(wz * 47 + d2), vz3 = Math.floor(wz * 96 - d2 * 1.4), a = ((vz & 255) << 8) | (Math.floor(wx * 15 + d3) & 255), b = ((vz2 & 255) << 8) | (Math.floor(wx * 47 - d3) & 255), p = (ph + 60 * SINUS[(wx * 34 + 200 + t * 60) & 1023] + wx * 14) | 0, on = SINUS[p & 1023], pe = SINUS[(p + 256) & 1023], c = ((vz3 & 255) << 8) | (Math.floor(wx * 96 + d1) & 255);
        // Le clapot : des crêtes courtes et pointues, en travers de la houle.
        const pc = (ph2 + 150 * SINUS[(wx * 90 + wz * 40) & 1023] + X[a] * 60 - wx * 70) | 0, cs = SINUS[pc & 1023], pt = cs > 0 ? cs * cs * cs : 0, cp = SINUS[(pc + 256) & 1023] * (0.35 + 0.65 * (cs > 0 ? cs : 0)) * a4;
        // Pente totale : la houle, les vagues, les rides ; puis ce que l'eau reflète dans cette direction.
        const nz = Z[a] * a1 * 0.5 + Z[b] * a2 * 0.55 + pe * hl * 0.8 * loin + cp * 0.75 + Z[c] * a3 * 0.4 + 0.05, nx = X[a] * a1 * 0.55 + X[b] * a2 * 0.6 + X[c] * a3 * 0.4, x = i * sx; let e = (dy < 120 ? dy * 0.6 : 72 + (dy - 120) * 0.2) - nz * (14 + dy * 0.36); if (e < 0) e = -e * 0.35; if (e > hm) e = hm;
        let ux = (x + nx * (6 + dy * 0.16)) * 0.5; ux = ux < 0 ? 0 : ux > 179 ? 179 : ux; const k = ((hm - (e | 0)) * 180 + (ux | 0)) * 4; let fr = base + nz * 0.17; fr = fr < 0.04 ? 0.04 : fr > 0.96 ? 0.96 : fr;
        const cl = 0.34 + 0.34 * on * hl + Q[a] * 0.14 + pt * a4 * 0.45, cc = cl < 0 ? 0 : cl > 1 ? 1 : cl; let R1 = (fo[0] + (cr[0] - fo[0]) * cc) * (1 - fr) + R0[k] * fr, V1 = (fo[1] + (cr[1] - fo[1]) * cc) * (1 - fr) + R0[k + 1] * fr, B1 = (fo[2] + (cr[2] - fo[2]) * cc) * (1 - fr) + R0[k + 2] * fr;
        // L'éclat du soleil : les seules facettes tournées vers lui s'allument ; le chemin s'élargit vers nous et se brise.
        const gx = (x - SOLEIL.x - nx * Ax) / (soir ? 15 + dy * 0.05 : 40), gz = (nz * KG - 8 - dy * 0.13) / 34, g2 = 1 - gx * gx - gz * gz; if (g2 > 0) { const g3 = g2 * g2 * (soir ? 1.35 - dy * 0.0013 : 0.34); R1 += el[0] * g3; V1 += el[1] * g3; B1 += el[2] * g3; }
        // L'écume, seulement au sommet des plus fortes crêtes.
        const cre = on * hl * 0.9 + Q[a] * 0.4 + pt * a4 * 0.7 + (Q[b] * 0.3 + Q[c] * 0.45) * a3 - 1.5 - a3 * 0.42; if (cre > 0) { let de = 0.45 + Q[b] * 0.4 * fin + Q[c] * 0.45 * a3; de = de < 0 ? 0 : de > 1 ? 1 : de; const c1 = Math.min(0.7, cre * 1.7) * (1 - a3 + a3 * de) * (0.35 + 0.65 * loin); R1 += (ec[0] - R1) * c1; V1 += (ec[1] - V1) * c1; B1 += (ec[2] - B1) * c1; }
        if (brume) { const kh = hm * 180 * 4 - 720 * 3 + (((x * 0.5) | 0) * 4); R1 += (R0[kh] - R1) * brume; V1 += (R0[kh + 1] - V1) * brume; B1 += (R0[kh + 2] - B1) * brume; }
        D[q] = R1; D[q + 1] = V1; D[q + 2] = B1; D[q + 3] = 255;
      }
    }
    o.g.putImageData(o.im, 0, 0);
  }
  const plaqueMer = (w, bas) => { const h = Math.round(bas ? w * bas / W * 1.15 : w * 1.28), c = toile(w, h), g = c.getContext("2d"); return { w, h, c, g, bas, im: g.createImageData(w, h) }; };

  /* --- Les bassins : une halle peinte une fois, avec ses lampes, et une surface calculée qui réfléchit les unes et laisse voir le fond --- */
  // lampe : [pas en largeur, pas en longueur, demi-largeur, demi-longueur, hauteur, décalage], en mètres : ce sont elles que l'eau et la plage réfléchissent.
  const BASSINS = {
    ecole: { eau: [14, 170, 200], fond: [172, 238, 242], prof: [0, 100, 142], sol: [214, 200, 236], joint: 0.16, lampe: [5, 6, 1.1, 0.35, 6.5, 0], feu: [255, 240, 206], force: 1, caust: 105, mouille: 0.5 },
    bain: { eau: [16, 158, 134], fond: [178, 236, 200], prof: [4, 92, 88], sol: [206, 158, 112], joint: 0.2, lampe: [6, 7, 0.7, 0.7, 6, 1], feu: [255, 200, 120], force: 1.15, caust: 95, mouille: 0.7 },
    terrasse: { eau: [6, 132, 226], fond: [158, 220, 250], prof: [0, 76, 170], sol: [244, 249, 255], joint: 0.05, lampe: [300, 300, 7, 9, 60, 132], feu: [255, 246, 214], force: 1.3, caust: 150, mouille: 0.25 },
    olympique: { eau: [0, 126, 204], fond: [140, 212, 248], prof: [0, 62, 136], sol: [128, 146, 192], joint: 0.12, lampe: [3.4, 7, 0.42, 0.42, 9, 0], feu: [236, 246, 255], force: 1.35, caust: 90, mouille: 0.8 },
    froid: { eau: [92, 188, 224], fond: [206, 238, 250], prof: [24, 116, 168], sol: [204, 226, 240], joint: 0.12, lampe: [4.6, 5, 0.16, 1.7, 5, 0], feu: [226, 246, 255], force: 1.3, caust: 70, mouille: 0.65 },
    nuit: { eau: [12, 88, 176], fond: [110, 196, 236], prof: [4, 26, 84], sol: [52, 38, 112], joint: 0.12, lampe: [15, 22, 1.3, 0.8, 22, 4], feu: [255, 244, 206], force: 1.5, caust: 80, mouille: 0.9, spots: 1 },
  };
  // Le réseau de lumière au fond de l'eau : distance aux deux germes les plus proches, sur un motif sans couture.
  let CAUST = null;
  function caustiques() {
    if (CAUST) return CAUST; const n = 128, D = new Float32Array(n * n), h = hasard(5), G0 = []; for (let i = 0; i < 24; i++) G0.push([h() * n, h() * n]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = x + 4 * Math.sin(y / n * 12.566) + 2.4 * Math.sin(x / n * 18.85), py = y + 4 * Math.cos(x / n * 12.566); let a = 1e9, b = 1e9;
      for (const q of G0) { let dx = Math.abs(px - q[0]) % n, dy = Math.abs(py - q[1]) % n; dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      D[y * n + x] = Math.pow(borne(1 - (Math.sqrt(b) - Math.sqrt(a)) / 11, 0, 1), 1.7);
    }
    return CAUST = D;
  }
  const lueur = (g, x, y, r, c, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + c + "," + a + ")"); d.addColorStop(0.35, "rgba(" + c + "," + a * 0.35 + ")"); d.addColorStop(1, "rgba(" + c + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const HALLES = {}, HHALLE = 137;
  // Le lointain d'un bassin : une bande de 720 px qui se répète (la moitié droite est le miroir de la gauche, donc sans couture).
  function halle(nom, HZ) {
    if (HALLES[nom]) return HALLES[nom]; const k = 1.5, L = 720, w = W * k, h = Math.round(HZ * k), c = toile(L * k, h), g = c.getContext("2d"), dehors = nom === "terrasse" || nom === "nuit", al = hasard(61);
    if (dehors) { const f = ciel(nom, HZ).c; g.drawImage(f, 0, 0); g.save(); g.translate(L * k, 0); g.scale(-1, 1); g.drawImage(f, 0, 0); g.restore(); } else {
      // Un mur en matière : carreaux biseautés ou panneaux, grain, et la lumière des lampes qui coule d'en haut.
      const M = { ecole: [[226, 216, 246], [150, 134, 204], 13, 9, 60, [255, 236, 200], 0.34], bain: [[196, 132, 84], [96, 50, 36], 22, 11, 72, [255, 190, 104], 0.62], olympique: [[92, 116, 184], [18, 28, 78], 36, 30, 90, [214, 232, 255], 0.3], froid: [[226, 240, 248], [140, 180, 206], 45, 200, 45, [240, 252, 255], 0.4] }[nom], b = bruit(nom.length * 7), im = g.createImageData(w, h), D = im.data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const X = i / k, E = HZ - j / k, u = E / HZ, gr = b(X * 0.05, E * 0.06, 4) - 0.5, tx = (X % M[2]) / M[2], ty = (E % M[3]) / M[3], bi = (tx < 0.05 || ty < 0.08 ? -0.16 : tx > 0.95 || ty > 0.92 ? 0.1 : 0), xl = ((X + M[4] / 2) % M[4]) - M[4] / 2, la = Math.exp(-xl * xl / (M[4] * M[4] * 0.05) * (1.5 - u)) * Math.pow(u, 0.8) * M[6], pi = 0.72 + 0.28 * Math.min(1, E / 22);
        let q = (j * w + i) * 4; for (let n = 0; n < 3; n++) { const v = mel(M[0][n], M[1][n], Math.pow(u, 0.7)) * (1 + bi + gr * (nom === "froid" ? 0.2 : 0.3)) * pi; D[q + n] = v + (M[5][n] - v) * la; } D[q + 3] = 255;
        // Le givre gagne les angles des panneaux de la chambre froide.
        if (nom === "froid") { const gi = borne((b(X * 0.16, E * 0.16, 5) - 0.46 + (tx < 0.16 || tx > 0.84 ? 0.1 : 0) + (E < 16 ? 0.14 : 0)) * 4, 0, 0.85); for (let n = 0; n < 3; n++) D[q + n] += (253 - D[q + n]) * gi; }
      }
      g.putImageData(im, 0, 0); g.save(); g.translate(L * k, 0); g.scale(-1, 1); g.drawImage(c, 0, 0, w, h, 0, 0, w, h); g.restore();
    }
    g.save(); g.scale(k, k); const Y0 = y => HZ - y;   // y : hauteur au-dessus de l'horizon
    const cylindre = (x, l, a, b, m) => { const d = g.createLinearGradient(x, 0, x + l, 0); d.addColorStop(0, a); d.addColorStop(0.28, m); d.addColorStop(0.5, b); d.addColorStop(1, a); return d; };
    if (nom === "ecole") for (let i = 0; i < 6; i++) {
      // Des baies cintrées sur une nuit de neige, leur appui, et la guirlande allumée.
      const x = 22 + i * 120, l = 78; g.save(); g.beginPath(); g.roundRect(x, Y0(74), l, 56, [26, 26, 2, 2]); g.clip(); const d = g.createLinearGradient(0, Y0(74), 0, Y0(18)); d.addColorStop(0, "#140B45"); d.addColorStop(1, "#5A4AAE"); g.fillStyle = d; g.fillRect(x, Y0(74), l, 56); lueur(g, x + 56, Y0(60), 16, "255,250,226", i % 3 === 0 ? 0.9 : 0); for (let n = 0; n < 34; n++) { g.fillStyle = "rgba(255,255,255," + (0.3 + al() * 0.7) + ")"; g.beginPath(); g.arc(x + al() * l, Y0(18 + al() * 56), 0.3 + al() * 0.8, 0, 6.3); g.fill(); } g.fillStyle = "#8F86CC"; g.beginPath(); g.ellipse(x + 20, Y0(16), 46, 13, 0, 0, 6.3); g.fill(); g.fillStyle = "#E9E6FA"; g.beginPath(); g.ellipse(x + 56, Y0(14), 52, 11, 0, 0, 6.3); g.fill(); for (let n = 0; n < 3; n++) { const X = x + 12 + n * 26 + al() * 8; g.fillStyle = "#15403A"; g.beginPath(); g.moveTo(X - 5, Y0(20)); g.lineTo(X, Y0(38 + al() * 6)); g.lineTo(X + 5, Y0(20)); g.fill(); } g.fillStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.moveTo(x + 8, Y0(74)); g.lineTo(x + 28, Y0(74)); g.lineTo(x + 6, Y0(18)); g.lineTo(x - 10, Y0(18)); g.fill(); g.restore();
      g.strokeStyle = "#F7F2FF"; g.lineWidth = 3.4; g.beginPath(); g.roundRect(x, Y0(74), l, 56, [26, 26, 2, 2]); g.moveTo(x + l / 2, Y0(74)); g.lineTo(x + l / 2, Y0(18)); g.moveTo(x, Y0(42)); g.lineTo(x + l, Y0(42)); g.stroke(); g.strokeStyle = "rgba(60,40,120,.45)"; g.lineWidth = 0.8; g.beginPath(); g.roundRect(x + 1.9, Y0(72.1), l - 3.8, 52.4, [24, 24, 1, 1]); g.stroke(); g.fillStyle = "#FFFFFF"; g.fillRect(x - 5, Y0(18), l + 10, 3); g.fillStyle = "rgba(50,30,110,.3)"; g.fillRect(x - 5, Y0(15), l + 10, 2.4);
    }
    if (nom === "ecole" || nom === "olympique") { g.strokeStyle = "#1F5C49"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < L; x += 60) { g.moveTo(x, Y0(83)); g.quadraticCurveTo(x + 30, Y0(74), x + 60, Y0(83)); } g.stroke(); for (let x = 4, n = 0; x < L; x += 10, n++) { const u = (x % 60) / 60, y = Y0(82 - 18 * u * (1 - u)); lueur(g, x, y, 6, ["255,214,110", "255,120,90", "190,170,255", "120,230,190"][n % 4], 0.75); g.fillStyle = "#FFF8E2"; g.beginPath(); g.arc(x, y, 1.1, 0, 6.3); g.fill(); } }
    if (nom === "bain") for (let i = 0; i < 6; i++) {
      // Des cuves de cuivre, leurs cerclages, leurs manomètres ; des lampes d'atelier, et la chaleur qui les nimbe.
      const x = 2 + i * 120; g.fillStyle = "rgba(40,16,10,.4)"; g.beginPath(); g.ellipse(x + 40, Y0(3), 46, 4, 0, 0, 6.3); g.fill(); g.fillStyle = cylindre(x, 72, "#5A2A16", "#C9753C", "#FFCB92"); g.beginPath(); g.roundRect(x, Y0(66), 72, 64, [34, 34, 5, 5]); g.fill(); g.fillStyle = "rgba(60,24,10,.5)"; for (const y of [54, 34, 14]) g.fillRect(x, Y0(y), 72, 2.6); g.fillStyle = "rgba(255,226,180,.5)"; for (const y of [54, 34, 14]) g.fillRect(x, Y0(y) - 0.9, 72, 0.9); for (let n = 0; n < 8; n++) for (const y of [52.6, 32.6, 12.6]) { g.fillStyle = "#F4C690"; g.beginPath(); g.arc(x + 5 + n * 9, Y0(y), 0.8, 0, 6.3); g.fill(); }
      g.fillStyle = "#3A1C12"; g.beginPath(); g.arc(x + 36, Y0(44), 7, 0, 6.3); g.fill(); g.fillStyle = "#FFF6E0"; g.beginPath(); g.arc(x + 36, Y0(44), 5.6, 0, 6.3); g.fill(); g.strokeStyle = R; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 36, Y0(44)); g.lineTo(x + 39.4, Y0(47)); g.stroke(); g.fillStyle = cylindre(x + 88, 7, "#54301E", "#B98050", "#F2CFA0"); g.fillRect(x + 88, 0, 7, HZ - 4); texte(g, "37 °C", x + 105, Y0(24), 8, "#FFE3B0"); lueur(g, x + 100, Y0(76), 34, "255,196,110", 0.75); g.fillStyle = "#FFF3D2"; g.beginPath(); g.arc(x + 100, Y0(76), 3, 0, 6.3); g.fill();
    }
    if (nom === "olympique") {
      // Une arène dans la pénombre : gradins pleins, faisceaux, grands écrans allumés.
      const d = g.createLinearGradient(0, Y0(44), 0, HZ); d.addColorStop(0, "#1A2558"); d.addColorStop(1, "#33447F"); g.fillStyle = d; g.fillRect(0, Y0(42), L, 42); for (let y = 0; y < 6; y++) { g.fillStyle = "rgba(8,14,44,.5)"; g.fillRect(0, Y0(4 + y * 6.4), L, 1.6); for (let x = al() * 4; x < L; x += 3.4 + al() * 2.4) { g.fillStyle = "rgba(" + [[236, 119, 57], [229, 180, 217], [185, 166, 240], [236, 213, 103], [143, 199, 232], [250, 246, 236]][Math.floor(al() * 6)].join() + "," + (0.5 + al() * 0.4) + ")"; g.beginPath(); g.arc(x, Y0(7.6 + y * 6.4), 1.5, 0, 6.3); g.fill(); g.fillRect(x - 1.4, Y0(6.4 + y * 6.4), 2.8, 2.6); } }
      for (let i = 0; i < 6; i++) { const x = 30 + i * 120, cl = [[58, 123, 213], [216, 64, 43], [62, 155, 118], [236, 119, 57], [185, 166, 240], [58, 123, 213]][i]; lueur(g, x + 27, Y0(58), 52, cl.join(), 0.6); g.fillStyle = "#070C26"; g.beginPath(); g.roundRect(x, Y0(72), 54, 27, 3); g.fill(); const e = g.createLinearGradient(0, Y0(70), 0, Y0(47)); e.addColorStop(0, "rgb(" + cl.map(v => Math.min(255, v + 60)).join() + ")"); e.addColorStop(1, "rgb(" + cl.join() + ")"); g.fillStyle = e; g.fillRect(x + 2, Y0(70), 50, 23); g.fillStyle = "rgba(0,0,30,.16)"; for (let y = 0; y < 12; y++) g.fillRect(x + 2, Y0(70) + y * 2, 50, 0.7); texte(g, ["BIEN DOSÉ", "100 M", "LOT 2026", "LIBÉRÉ", "À VOS LOTS", "37 °C"][i], x + 27, Y0(58), 7.6, C); const f = g.createLinearGradient(x + 84, 0, x + 70, HZ); f.addColorStop(0, "rgba(226,240,255,.5)"); f.addColorStop(1, "rgba(226,240,255,0)"); g.fillStyle = f; g.beginPath(); g.moveTo(x + 82, Y0(82)); g.lineTo(x + 87, Y0(82)); g.lineTo(x + 104, HZ); g.lineTo(x + 52, HZ); g.fill(); lueur(g, x + 84, Y0(81), 15, "240,248,255", 1); }
    }
    if (nom === "froid") for (let i = 0; i < 6; i++) {
      // Des étagères de flacons derrière une vitre givrée, des tubes froids, des stalactites.
      const x = 2 + i * 120; g.fillStyle = "#5D8CAB"; g.beginPath(); g.roundRect(x, Y0(66), 84, 58, 3); g.fill(); const d = g.createLinearGradient(0, Y0(64), 0, Y0(10)); d.addColorStop(0, "#F4FCFF"); d.addColorStop(1, "#9CC6DE"); g.fillStyle = d; g.fillRect(x + 3, Y0(63), 78, 52); for (let n = 0; n < 24; n++) { const X = x + 7 + (n % 8) * 9.4, y = 48 - Math.floor(n / 8) * 17, cl = [O, P, V, Y, B, G][Math.floor(al() * 6)]; g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.roundRect(X, Y0(y + 11), 6.4, 11, 1.6); g.fill(); g.fillStyle = cl; g.fillRect(X + 0.7, Y0(y + 6), 5, 5.4); g.fillStyle = "#7E95A8"; g.fillRect(X + 1.6, Y0(y + 13), 3.2, 2.2); } g.fillStyle = "#7FA8C2"; for (let n = 0; n < 3; n++) g.fillRect(x + 3, Y0(48 - n * 17), 78, 1.8); g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.moveTo(x + 10, Y0(63)); g.lineTo(x + 30, Y0(63)); g.lineTo(x + 12, Y0(11)); g.lineTo(x + 3, Y0(11)); g.lineTo(x + 3, Y0(40)); g.fill(); for (let n = 0; n < 60; n++) { const a = al() * 6.3, b1 = al(); lueur(g, x + 42 + Math.cos(a) * (42 - b1 * 9), Y0(37) + Math.sin(a) * (28 - b1 * 7), 3 + al() * 6, "255,255,255", 0.45); }
      texte(g, "4 °C", x + 101, Y0(42), 10, "#2C6C97"); lueur(g, x + 101, Y0(74), 26, "236,250,255", 0.9); g.fillStyle = "#FFFFFF"; g.beginPath(); g.roundRect(x + 88, Y0(76), 26, 3, 1.5); g.fill(); for (let n = 0; n < 15; n++) { const X = i * 120 + n * 8, y = 6 + al() * 15, s = g.createLinearGradient(0, Y0(80), 0, Y0(80 - y)); s.addColorStop(0, "#FFFFFF"); s.addColorStop(1, "rgba(158,208,234,.75)"); g.fillStyle = s; g.beginPath(); g.moveTo(X - 0.5, Y0(82)); g.quadraticCurveTo(X + 3, Y0(76), X + 4, Y0(80 - y)); g.quadraticCurveTo(X + 5, Y0(76), X + 8.5, Y0(82)); g.fill(); }
    }
    if (nom === "nuit") {
      // Le stade : gradins pleins dans l'ombre, éclats de lumière dans la foule, quatre mâts qui percent la brume.
      const d = g.createLinearGradient(0, Y0(34), 0, HZ); d.addColorStop(0, "#0B0530"); d.addColorStop(1, "#2B1C72"); g.fillStyle = d; g.beginPath(); g.moveTo(0, HZ); for (let x = 0; x <= L; x += 20) g.lineTo(x, Y0(31 + 3 * Math.sin(x / L * 12.566))); g.lineTo(L, HZ); g.fill(); for (let y = 0; y < 5; y++) for (let x = al() * 4; x < L; x += 3 + al() * 3) { const f = al(); g.fillStyle = f > 0.94 ? "rgba(255,246,214,.95)" : "rgba(" + [[236, 119, 57], [185, 166, 240], [229, 180, 217], [120, 170, 236]][Math.floor(al() * 4)].join() + "," + (0.16 + al() * 0.34) + ")"; g.beginPath(); g.arc(x, Y0(5 + y * 5.4), f > 0.94 ? 0.9 : 1.4, 0, 6.3); g.fill(); }
      const br = g.createLinearGradient(0, Y0(40), 0, HZ); br.addColorStop(0, "rgba(120,130,230,0)"); br.addColorStop(1, "rgba(130,150,240,.32)"); g.fillStyle = br; g.fillRect(0, Y0(40), L, 40);
      for (let i = 0; i < 5; i++) { const x = 72 + i * 144; g.fillStyle = "#0A0428"; g.fillRect(x - 1.4, Y0(66), 2.8, 66); g.beginPath(); g.roundRect(x - 14, Y0(74), 28, 13, 2); g.fill(); const f = g.createLinearGradient(0, Y0(66), 0, HZ); f.addColorStop(0, "rgba(255,246,214,.34)"); f.addColorStop(1, "rgba(255,246,214,0)"); g.fillStyle = f; g.beginPath(); g.moveTo(x - 12, Y0(66)); g.lineTo(x + 12, Y0(66)); g.lineTo(x + 62, HZ); g.lineTo(x - 62, HZ); g.fill(); lueur(g, x, Y0(67.5), 60, "255,244,206", 0.75); for (let n = 0; n < 8; n++) { g.fillStyle = "#FFFDF2"; g.beginPath(); g.arc(x - 9.6 + (n % 4) * 6.4, Y0(71 - Math.floor(n / 4) * 6), 2.1, 0, 6.3); g.fill(); } }
    }
    g.restore(); const p = toile(L, Math.ceil(HZ)), gp = p.getContext("2d", { willReadFrequently: true }); gp.drawImage(c, 0, 0, L, HZ); return HALLES[nom] = { c, L, r: gp.getImageData(0, 0, L, Math.ceil(HZ)).data, h: Math.ceil(HZ) };
  }
  // Une image du bassin et de ses plages. v = la caméra ; dec = le décalage du lointain ; la vue peut pivoter.
  function bassin(nom, o, HZ, v, t, dec) {
    const M = BASSINS[nom], A = halle(nom, HHALLE), { X, Z, Q } = pentes(), K = caustiques(), w = o.w, h = o.h, D = o.im.data, sx = W / w, sy = (o.bas || H - HZ) / h, R0 = A.r, hm = A.h - 1, AL = A.L, ea = M.eau, fo = M.fond, pr = M.prof, so = M.sol, fe = M.feu, [px0, pz0, lw, ll, lh, ld] = M.lampe, de = v.demi, LB = v.lb, nuit = !!M.spots, dt1 = t * 11, dt2 = t * 17, iw = 1 / lw, il = 1 / ll; let q = 0;
    const kc = t * 7, ke = t * 5;
    for (let j = 0; j < h; j++) {
      if (o.demi && j % 2 === o.tour) { q += w * 4; continue; }
      const dy = (j + 0.5) * sy, r = (v.CY - HZ - dy) / v.F, f = v.hc * (r * v.SP + v.CP) / (v.SP - r * v.CP), cz = f * v.CP + v.hc * v.SP, m = cz / v.F, ff = f - v.bc, se = v.hc / Math.sqrt(v.hc * v.hc + f * f), ce = Math.sqrt(1 - se * se) / 1.33, off = 1.7 * ce / Math.sqrt(1 - ce * ce) / f, F0 = 0.04 + 0.9 * Math.pow(1 - se, 3.6), a1 = 1 / (1 + m * 7), a3 = 1 / (1 + m * 34), g1 = 1 + lh / v.hc, bouge = lh * 0.1 * (1 + f / v.hc) / (1 + m * 9), ilm = il / (1 + m * 22), iwm = iw / (1 + m * 5), calm = 1 / (1 + m * 7), loin = Math.min(0.75, Math.max(0, (cz - 14) / 60)), jo = Math.max(0, 1 - m * 11), rb = 1 / (1 + m * 14), eb = dy * 0.75, calm2 = 0.35 + 0.65 / (1 + m * 12);
      let rr = (sx * 0.5 - 180) * m, x = sx * 0.5; const pas = sx * m;
      for (let i = 0; i < w; i++, rr += pas, x += sx, q += 4) {
        const wx = v.tx + rr * v.cL + ff * v.sL, wz = v.tz + ff * v.cL - rr * v.sL, dans = wx > -de && wx < de && wz > 0 && wz < LB; let R1, V1, B1, nx, nz, fr, mou;
        if (dans) {
          const a = (((wz * 26 + dt1) & 255) << 8) | ((wx * 26 + dt2 * 0.4) & 255), b = (((wz * 71 - dt2) & 255) << 8) | ((wx * 71 + dt1) & 255); nx = X[a] * 0.6 * a1 + X[b] * 0.55 * a3; nz = Z[a] * 0.6 * a1 + Z[b] * 0.55 * a3;
          // Le fond, vu par réfraction : carreaux, ligne noire du couloir, réseau de lumière.
          const fx = wx + (rr * v.cL + f * v.sL) * off + nx * 0.085, fz = wz + (f * v.cL - rr * v.sL) * off + nz * 0.085; let lu = 1; const ux = fx * 2 - Math.floor(fx * 2), uz = fz * 2 - Math.floor(fz * 2); if (ux < 0.07 || uz < 0.07) lu -= 0.13 * jo;
          const lc = fx * 0.4 + 2.5; let dl = Math.abs(lc - Math.round(lc)) * 2.5; if (fz > 1.8 && fz < LB - 1.8) { if (dl < 0.2) lu *= 0.36 + 0.64 * Math.max(0, dl - 0.14) / 0.06; } else if (dl < 0.5 && (Math.abs(fz - 1.9) < 0.13 || Math.abs(fz - LB + 1.9) < 0.13)) lu *= 0.36;
          const c1 = K[(((fz * 21 + kc) & 127) << 7) | ((fx * 21 + ke) & 127)], c2 = K[(((fz * 17 - ke) & 127) << 7) | ((fx * 17 - kc) & 127)], ca = (c1 < c2 ? c1 : c2) * 1.7 * M.caust * rb;
          const ab = 0.46 + 0.3 * (1 - se);
          const pf = 0.3 + 0.6 * loin; R1 = (fo[0] * lu + ca) * (1 - ab) + (ea[0] + (pr[0] - ea[0]) * pf) * ab; V1 = (fo[1] * lu + ca) * (1 - ab) + (ea[1] + (pr[1] - ea[1]) * pf) * ab; B1 = (fo[2] * lu + ca) * (1 - ab) + (ea[2] + (pr[2] - ea[2]) * pf) * ab;
          // La nuit, des projecteurs noyés dans les murs éclairent l'eau par le dedans.
          if (nuit) { const bo = Math.min(wz, LB - wz), co = de - Math.abs(wx), gl = 1 / (1 + bo * bo * 0.09) + 0.7 / (1 + co * co * 0.5), g1 = (0.45 + lu * 0.55) * gl; R1 = R1 * 0.62 + 34 * g1; V1 = V1 * 0.62 + 150 * g1; B1 = B1 * 0.72 + 150 * g1; }
          fr = F0 + nz * 0.05 * calm; mou = 1;
        } else {
          // La plage : grain, joints, et une pellicule d'eau qui rend la halle floue.
          const a = (((wz * 19) & 255) << 8) | ((wx * 19) & 255), gr = Q[a]; let lu = 0.94 + gr * 0.035; if (M.joint) { const ux = wx * 1.6 - Math.floor(wx * 1.6), uz = wz * 1.6 - Math.floor(wz * 1.6); if (ux < 0.05 || uz < 0.05) lu -= M.joint * jo; else if (ux > 0.94 || uz > 0.94) lu += M.joint * 0.5 * jo; }
          const bd = Math.max(Math.abs(wx) - de, -wz, wz - LB); lu *= 0.86 + 0.14 * Math.min(1, bd * 0.6); R1 = so[0] * lu; V1 = so[1] * lu; B1 = so[2] * lu; nx = X[a] * 0.09 * rb; nz = Z[a] * 0.09 * rb; mou = M.mouille * (0.55 + 0.45 * (gr > 0 ? 1 : gr > -1 ? 1 + gr : 0)); fr = F0 * mou; mou *= 1 - loin * 1.33;
        }
        // Le lointain et les lampes, réfléchis.
        let e = eb + nz * (1.5 + dy * 0.34) * calm; if (e < 0) e = -e; if (e > hm) e = hm; let bx = (x + dec + nx * (1 + dy * 0.2) * calm) % AL; if (bx < 0) bx += AL; const k = ((hm - (e | 0)) * AL + (bx | 0)) * 4; fr = fr < 0.02 ? 0.02 : fr > 0.9 ? 0.9 : fr; R1 += (R0[k] - R1) * fr; V1 += (R0[k + 1] - V1) * fr; B1 += (R0[k + 2] - B1) * fr;
        const R2 = rr * g1 + nx * bouge * 3, F2 = f * g1 - v.bc + nz * bouge * 3.6, lx = (v.tx + R2 * v.cL + F2 * v.sL + ld) / px0, lz = (v.tz + F2 * v.cL - R2 * v.sL + ld) / pz0, ax = Math.abs(lx - Math.round(lx)) * px0 * iwm, az = Math.abs(lz - Math.round(lz)) * pz0 * ilm;
        if (ax < 2.2 && az < 2.2) { const gx = ax < 0.8 ? 1 : (2.2 - ax) * 0.714, gz = az < 0.8 ? 1 : (2.2 - az) * 0.714, s = gx * gx * gz * gz * M.force * mou * (0.2 + 0.8 * Math.sqrt(fr)) * calm2; R1 += fe[0] * s; V1 += fe[1] * s; B1 += fe[2] * s; }
        D[q] = R1; D[q + 1] = V1; D[q + 2] = B1; D[q + 3] = 255;
      }
    }
    o.g.putImageData(o.im, 0, 0);
  }
  // La lumière du lieu sur ce qui s'y trouve : [teinte, part] ; rien si le lieu est en pleine lumière.
  const AMBIANCES = { baie: ["#3A1D58", 0.4], nuit: ["#1E2C86", 0.2], bain: ["#8A4418", 0.14], froid: ["#6FA9D2", 0.15], olympique: ["#1C3F86", 0.1] };
  // Une bouffée de vapeur, peinte une fois ; et le givre qui prend les bords de l'image.
  const VOILES = {};
  function voile(quoi) {
    if (VOILES[quoi]) return VOILES[quoi]; const giv = quoi === "givre", w = giv ? 180 : 96, h = giv ? 271 : 64, c = toile(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), b = bruit(giv ? 91 : 17);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (j * w + i) * 4; im.data[q] = giv ? 240 : 255; im.data[q + 1] = giv ? 250 : 252; im.data[q + 2] = 255; if (giv) { const d = Math.min(i, w - 1 - i, j * 1.4, (h - 1 - j) * 0.8), n = b(i * 0.09, j * 0.09, 5); im.data[q + 3] = 235 * borne((n - 0.32 - d / 46) * 4.5, 0, 0.9); } else { const x = (i / w - 0.5) * 2, y = (j / h - 0.5) * 2, d = 1 - x * x - y * y; im.data[q + 3] = d <= 0 ? 0 : 200 * d * borne((b(i * 0.05, j * 0.07, 4) - 0.3) * 2.2, 0, 1); } }
    g.putImageData(im, 0, 0); return VOILES[quoi] = c;
  }

  // Les objets de la scène (nageur articulé, écume, bouée, méduse), communs à la course et aux cartes de règles.
  // E : { ctx, P3 (du monde vers la toile), houle, lieu, lib, tv et te (temps, temps de l'eau) }.
  let LOGO = null, CALQUE = null;
  const logoImg = () => { if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } return LOGO; };
  function objets(E) {
    const { ctx, P3, houle, lieu, lib } = E, LI = LIEUX[lieu], SOIR = !!LI.soir, logo = logoImg();
    // La lumière du lieu : au couchant, tout ce qui est face à nous est à contre-jour, bordé de lumière chaude.
    const AM = AMBIANCES[lieu], amb = AM ? c => teinte(c, AM[0], AM[1]) : c => c, REFLET = SOIR ? "255,190,112" : "255,255,255", MOUSSE = SOIR ? "255,206,190" : "255,255,255";
    // Ce qui flotte se mire dans l'eau : des barres sombres et brisées, qui viennent vers nous.
    const mirer = (x, y, l, h, coul, n) => { ctx.fillStyle = coul; ctx.beginPath(); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, X = x + Math.sin(E.te * 2.6 + i * 1.9) * l * 0.16 * (0.4 + u), L = l * (1 - u * 0.55) * (0.8 + 0.2 * Math.sin(E.te * 3.1 + i * 2.7)); ctx.moveTo(X + L, y + u * h); ctx.ellipse(X, y + u * h, L, h / n * 0.42, 0, 0, 6.3); } ctx.fill(); };
    /* --- Le nageur : un squelette en mètres de corps (f vers l'avant, r vers la droite, u vers le haut), habillé de volumes, puis projeté.
       Le même sert aux deux vues, à la course et aux cartes. Il est peint deux fois : ce qui est noyé, teinté, adouci et réfracté par l'eau ;
       puis ce qui en sort, net et mouillé. --- */
    const K = 1.62, PEAUX = ["#CC8E68", "#EFC29A", "#FFE3C6"], TON = {}, tons = (c, eau) => { const cle = c + eau; if (TON[cle]) return TON[cle]; const L = c === "peau" ? PEAUX : [teinte(c, N, 0.38), c, teinte(c, "#FFFFFF", 0.32)]; return TON[cle] = L.map(x => eau ? teinte(amb(x), teinte(LI.eau[1], "#FFFFFF", 0.2), eau / 10) : amb(x)); };
    const enveloppe = P => { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const B2 = []; for (const s of [1, -1]) { const n = B2.length; for (let i = s > 0 ? 0 : P.length - 1; i >= 0 && i < P.length; i += s) { const p = P[i]; while (B2.length > n + 1) { const a = B2[B2.length - 2], b = B2[B2.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; B2.pop(); } B2.push(p); } B2.pop(); } return B2; };
    // Un tronçon de membre : deux ronds et leurs tangentes.
    const troncon = (g, x, y, r, X, Y1, r2) => { const dx = X - x, dy = Y1 - y, d = Math.hypot(dx, dy); if (d <= Math.abs(r - r2) + 0.01) { const gr = r > r2; g.moveTo((gr ? x : X) + Math.max(r, r2), gr ? y : Y1); g.arc(gr ? x : X, gr ? y : Y1, Math.max(r, r2), 0, 6.2832); return; } const a = Math.atan2(dy, dx), b = Math.acos((r - r2) / d); g.moveTo(x + r * Math.cos(a + b), y + r * Math.sin(a + b)); g.arc(x, y, r, a + b, a - b + 6.2832); g.arc(X, Y1, r2, a - b, a + b); g.closePath(); };
    // Le coude : l'épaule et le poignet sont donnés, le coude se place du côté demandé.
    const coude = (S, H, P, a, b) => { let d = [H[0] - S[0], H[1] - S[1], H[2] - S[2]], L = Math.hypot(d[0], d[1], d[2]) || 0.01; d = d.map(v => v / L); L = Math.min(L, (a + b) * 0.995); const k = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - k * k)), pd = P[0] * d[0] + P[1] * d[1] + P[2] * d[2], q = P.map((v, i) => v - pd * d[i]), n = Math.hypot(q[0], q[1], q[2]) || 1; return [S.map((v, i) => v + d[i] * k + q[i] / n * h), S.map((v, i) => v + d[i] * L)]; };
    // La surface autour du corps : bosse à la tête (la vague d'étrave), creux derrière elle, où la bouche trouve l'air.
    const surface = (x, z, f, v) => houle(x, z) + 0.05 * v * (Math.exp(-Math.pow((f - 0.5) / 0.15, 2)) - 0.85 * Math.exp(-Math.pow((f - 0.05) / 0.3, 2)) + 0.12 * Math.exp(-Math.pow((f + 0.7) / 0.25, 2)));
    function corps(x0, y0, z0, cap, po, col, proche) {
      const q0 = P3(x0, y0, z0); if (!q0 || q0[2] < 5 || q0[0] < -130 || q0[0] > W + 130 || q0[1] > H + 130) return null;
      const sa = Math.sin(cap), ca = Math.cos(cap), ta = po.tang || 0, ct = Math.cos(ta), st = Math.sin(ta), vr = po.vr || 0, cv = Math.cos(vr), sv = Math.sin(vr), PF = -0.35, e = q0[2] * K, all = col.v === undefined ? 1.5 : col.v, air = po.air;
      // Du corps au monde : [x, y, z, hauteur au-dessus de l'eau], en gardant l'échelle.
      const M = p => { let f = p[0], r = p[1], u = p[2]; if (vr) { const t = r * cv - u * sv; u = r * sv + u * cv; r = t; } if (ta) { const g = f - PF, t = PF + g * ct - u * st; u = g * st + u * ct; f = t; } const x = x0 + (f * sa + r * ca) * K, z = z0 + (f * ca - r * sa) * K, y = y0 + u * K; return [x, y, z, air ? 9 : (y - surface(x, z, f, all)) / K]; }, P = m => P3(m[0], m[1], m[2]);
      const cr = Math.cos(po.ro), sr = Math.sin(po.ro), ch = Math.cos(po.rh), sh = Math.sin(po.rh);
      // Le tronc : sections du cou aux hanches. [avant, demi-largeur, demi-épaisseur, roulis]
      const mi = (a, b, k) => a.map((v, i) => mel(v, b[i], k)), Se = [[[po.b[0] + 0.13, 0, mel(po.b[2], po.te[2], 0.35)], 0.075, 0.075, po.ro], [[po.b[0] + 0.03, 0, po.b[2]], 0.215, 0.09, po.ro], [mi(po.b, po.t, 0.35), 0.21, 0.12, mel(po.ro, po.rh, 0.2)], [po.t, 0.15, 0.09, mel(po.ro, po.rh, 0.6)], [mi(po.t, po.h, 0.8), 0.175, 0.115, po.rh], [[po.h[0] - 0.06, 0, po.h[2]], 0.15, 0.1, po.rh]];
      const Sm = Se.map(([c, l, t, a]) => { const o = []; for (let i = 0; i < 12; i++) { const w = i * 0.5236, y = Math.cos(w) * l, u = Math.sin(w) * t; o.push(M([c[0], c[1] + y * Math.cos(a) + u * Math.sin(a) * 1, c[2] - y * Math.sin(a) + u * Math.cos(a)])); } return o; });
      // Les membres. [centre, rayon] de proche en proche.
      const membres = [], bras = [], pieds = [], dirs = (a, b, l) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(d[0], d[1], d[2]) || 1; return b.map((v, i) => v + d[i] / n * l); };
      for (const k of [0, 1]) {
        const c = k ? 1 : -1, H1 = po.m[k], av = 0.05 * borne(H1[0] / 0.6, -0.6, 1), S = [po.b[0] + av, c * 0.185 * cr, po.b[2] - c * 0.185 * sr], [E1, W1] = coude(S, H1, po.pl[k], 0.31, 0.29), D = dirs(E1, W1, 0.16), L = [[S, 0.082], [mi(S, E1, 0.45), 0.064], [E1, 0.047], [mi(E1, W1, 0.35), 0.052], [W1, 0.032], [mi(W1, D, 0.55), 0.042], [D, 0.026]].map(([p, r]) => [M(p), r]); bras.push(L);
        membres.push({ q: L, c: "peau", b: 1 });
        const h1 = [po.h[0] - 0.02, c * 0.085 * ch, po.h[2] - c * 0.085 * sh], g = po.g[k], a = po.c[k], t = po.p[k], J = [[h1, 0.1], [mi(h1, g, 0.4), 0.092], [g, 0.06], [mi(g, a, 0.32), 0.066], [a, 0.034], [mi(a, t, 0.4), 0.038], [t, 0.02]].map(([p, r]) => [M(p), r]); pieds.push(J); membres.push({ q: J, c: "peau", s: 2 });
      }
      const pr = m => { const q = P(m); return q || [0, 0, 1, 99]; }; for (const m of membres) { m.p = m.q.map(a => pr(a[0])); m.z = (m.p[2][3] + m.p[4][3]) / 2; }
      const Sp = Sm.map(s => s.map(pr)), zt = (Sp[1][0][3] + Sp[1][6][3] + Sp[4][0][3] + Sp[4][6][3]) / 4;
      // La tête : une boule, un visage tourné vers po.re, un bonnet côté po.cr.
      const RT = 0.128, tm = M(po.te), tp = pr(tm), dir = d => { const o = M([po.te[0] + d[0], po.te[1] + d[1], po.te[2] + d[2]]), q = pr(o); return [(q[0] - tp[0]) / (tp[2] * K), (q[1] - tp[1]) / (tp[2] * K), (tp[3] - q[3]) / K]; }, norme = d => { const n = Math.hypot(d[0], d[1], d[2]) || 1; return d.map(v => v / n); }, re = norme(po.re), cx = norme(po.cr), la = [re[1] * cx[2] - re[2] * cx[1], re[2] * cx[0] - re[0] * cx[2], re[0] * cx[1] - re[1] * cx[0]];
      const parts = membres.map(m => [m.z, m]).concat([[zt, { tronc: 1 }], [Math.min(zt - 0.01, tp[3]), { tete: 1 }]]).sort((a, b) => b[0] - a[0]);
      const pente = (() => { const a = pr([tm[0], tm[1] + 0.5, tm[2]]); return Math.sqrt(Math.max(0.02, 1 - Math.pow((tp[1] - a[1]) / (0.5 * tp[2]), 2))); })();
      // Une passe : dehors = 0, tout le corps vu à travers l'eau ; 1, ce qui émerge.
      function passe(g, dehors) { g.save(); const fin = proche && (dehors || !!col.logo && !E.eco);
        const lt = LI.nuit || SOIR ? 0.5 : 1, ep = fin ? 1 : 0.7;
        const trait2 = () => { g.lineJoin = "round"; if (dehors) { if (!air && fin) { g.strokeStyle = "rgba(" + MOUSSE + ",.6)"; g.lineWidth = ep * 2 + 1.6; g.stroke(); } g.strokeStyle = N; g.lineWidth = ep * 2; g.stroke(); } else { g.strokeStyle = "rgba(16,28,104,.6)"; g.lineWidth = ep * 1.8; g.stroke(); } };
        const vitre = E.coupe && dehors && !air; for (const [, m] of parts) {
          if (vitre) { let dy = 0; if (m.b) { const a = m.q[2][0], b = m.q[5][0]; if (a[3] > 0 && b[3] > -0.02) dy = Math.max(0, P3((a[0] + b[0]) / 2, 0, z0)[1] - P3(x0, 0, z0)[1]); } g.restore(); g.save(); E.coupe(x0, dy); }
          if (m.q) {
            // Ce qui émerge d'un membre : son rayon à fleur d'eau, et le membre coupé là où il plonge.
            const L = []; for (let i = 0; i < m.q.length; i++) { const [a, r] = m.q[i], p = m.p[i], h = a[3]; L.push(dehors ? [p[0], p[1], h >= 0 ? r : h > -r ? Math.sqrt(r * r - h * h) : 0, p[2] * K, h + r] : [p[0], p[1], r, p[2] * K, 1]); }
            const T = []; for (let i = 0; i + 1 < L.length; i++) { let a = L[i], b = L[i + 1]; if (a[4] <= 0 && b[4] <= 0) continue; if (a[4] <= 0 || b[4] <= 0) { const u = a[4] / (a[4] - b[4]), c = [mel(a[0], b[0], u), mel(a[1], b[1], u), 0.012, mel(a[3], b[3], u), 0]; if (a[4] <= 0) a = c; else b = c; } T.push([a, b, i]); } if (dehors && !air) for (let i = 0; i < T.length;) { let j = i, m1 = 0; for (; j < T.length && (j === i || T[j][2] === T[j - 1][2] + 1); j++) m1 = Math.max(m1, T[j][0][4], T[j][1][4]); if (m1 < 0.05) T.splice(i, j - i); else i = j; } if (!T.length) continue;
            const tr = (k, d, de, fi, m) => { m = m || 0; g.beginPath(); for (const [a, b, i] of T) { if (i < de || i >= fi) continue; const A = a[2] * a[3], B2 = b[2] * b[3]; troncon(g, a[0] - A * d, a[1] - A * d * 1.2, A * k + m, b[0] - B2 * d, b[1] - B2 * d * 1.2, B2 * k + m); } }, t = tons("peau", dehors ? 0 : 2), tm2 = tons(col.maillot, dehors ? 0 : 2);
            if (dehors) { if (!air && fin) { tr(1, 0, 0, 9, ep + 0.9); g.fillStyle = "rgba(" + MOUSSE + ",.6)"; g.fill(); } tr(1, 0, 0, 9, ep); g.fillStyle = N; } else if (!E.eco || fin || col.logo) { tr(1, 0, 0, 9, ep * 0.8); g.fillStyle = tons("#2A3A8C", 3)[1]; } if (dehors || !E.eco || fin || col.logo) g.fill(); tr(1, 0, 0, 9); g.fillStyle = t[E.eco && !fin ? 1 : 0]; g.fill(); if (!fin) { if (!E.eco) { tr(0.72, 0.2, 0, 9); g.fillStyle = t[1]; g.fill(); } if (m.s) { tr(1, 0, 0, 1); g.fillStyle = tm2[1]; g.fill(); } continue; }
            tr(0.8, 0.17, 0, 9); g.fillStyle = t[1]; g.fill(); if (dehors || col.logo) { tr(0.36, 0.42, 0, 9); g.fillStyle = t[2]; g.fill(); }
            if (m.s) { tr(1.02, 0, 0, 1); g.fillStyle = tm2[0]; g.fill(); tr(0.8, 0.17, 0, 1); g.fillStyle = tm2[1]; g.fill(); if (dehors) { tr(0.3, 0.45, 0, 1); g.fillStyle = tm2[2]; g.fill(); } }
            if (dehors) { tr(0.12, 0.56, 0, 9); g.fillStyle = "rgba(" + REFLET + "," + 0.9 * lt + ")"; g.fill(); }
          } else if (m.tronc) {
            const Q = Sp.map((s, i) => { if (!dehors) return s; const o = [], m1 = Sm[i]; if (Math.max(...m1.map(a => a[3])) < 0.018) return o; for (let j = 0; j < 12; j++) { const a = m1[j], b = m1[(j + 1) % 12]; if (a[3] >= 0) o.push(s[j]); if ((a[3] >= 0) !== (b[3] >= 0)) { const u = a[3] / (a[3] - b[3]); o.push([mel(s[j][0], s[(j + 1) % 12][0], u), mel(s[j][1], s[(j + 1) % 12][1], u)]); } } return o; });
            const U = []; for (let i = 0; i < 5; i++) { const o = Q[i].concat(Q[i + 1]); U.push(o.length > 2 ? enveloppe(o.slice()) : null); } if (U.every(u => !u)) continue;
            const tr = (a, b) => { g.beginPath(); for (let i = a; i < b; i++) if (U[i]) { U[i].forEach((p, j) => g[j ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); } }, t = tons("peau", dehors ? 0 : 2), ma = tons(col.maillot, dehors ? 0 : 2);
            tr(0, 5); trait2(); g.fillStyle = t[1]; g.fill(); tr(2, 5); g.fillStyle = g.strokeStyle = ma[1]; g.fill(); if (!fin) continue;
            // Les bretelles et le bord du maillot.
            const ctr = (i, j) => Sp[i][j], bon = (i, j) => (!dehors || Sm[i][j][3] >= 0) && (Sp[i][j][3] <= (Sp[i][(j + 6) % 12][3])), dos = !po.face; g.lineWidth = e * 0.045; g.lineCap = "round"; for (const j of dos ? [2, 4] : [8, 10]) if (bon(1, j) && bon(2, j)) { g.beginPath(); g.moveTo(ctr(1, j)[0], ctr(1, j)[1]); g.lineTo(ctr(2, j)[0], ctr(2, j)[1]); g.stroke(); }
            // Le volume : la lumière d'en haut à gauche, l'ombre de l'autre côté.
            const a = tp, b = Sp[5][0], n = Math.atan2(b[1] - a[1], b[0] - a[0]) + 1.5708, s = Math.cos(n) * -0.6 + Math.sin(n) * -0.8 > 0 ? 1 : -1, X = (Sp[2][0][0] + Sp[2][6][0]) / 2, Y1 = (Sp[2][0][1] + Sp[2][6][1]) / 2, l = e * 0.2, gr = g.createLinearGradient(X + Math.cos(n) * s * l, Y1 + Math.sin(n) * s * l, X - Math.cos(n) * s * l, Y1 - Math.sin(n) * s * l); gr.addColorStop(0, "rgba(255,255,255,.42)"); gr.addColorStop(0.4, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(38,7,80,.42)"); tr(0, 5); g.fillStyle = gr; g.fill();
            // Le creux du dos et les omoplates, ou les pectoraux au dos crawlé.
            const j0 = dos ? 3 : 9; if (bon(1, j0) && bon(3, j0)) { g.strokeStyle = "rgba(90,36,60,.36)"; g.lineWidth = e * 0.022; g.beginPath(); g.moveTo(ctr(1, j0)[0], ctr(1, j0)[1]); g.quadraticCurveTo(ctr(2, j0)[0], ctr(2, j0)[1], ctr(3, j0)[0], ctr(3, j0)[1]); for (const d of [-1, 1]) { const p = ctr(1, j0 + d), q = ctr(2, j0 + d); g.moveTo(mel(p[0], q[0], 0.15), mel(p[1], q[1], 0.15)); g.lineTo(mel(ctr(2, j0)[0], q[0], 0.6), mel(ctr(2, j0)[1], q[1], 0.6)); } g.stroke(); }
            // Le logo, posé sur le tissu : il suit le roulis.
            if (col.logo && logo.complete && logo.naturalWidth) { const c = [3, 0, 6, 9].map(j => [Sp[3][j][3] + Sp[2][j][3], j]).sort((p, q) => p[0] - q[0])[0][1], o = mi(Sp[2][c], Sp[3][c], 0.62), j1 = (c + 3) % 12, w1 = c % 6 ? 0.115 : 0.085, ax = mi(Sp[2][j1], Sp[3][j1], 0.62), cen = mi(mi(Sp[2][j1], Sp[2][(j1 + 6) % 12], 0.5), mi(Sp[3][j1], Sp[3][(j1 + 6) % 12], 0.5), 0.62), lx = (ax[0] - cen[0]), ly = (ax[1] - cen[1]), ln = c % 6 ? 0.17 : 0.1, vx = (Sp[3][c][0] - Sp[2][c][0]), vy = (Sp[3][c][1] - Sp[2][c][1]), lg = 0.23; if (!dehors || (Sm[2][c][3] + Sm[3][c][3]) > 0) { g.save(); tr(1, 5); g.clip(); let A = lx / ln * w1, B2 = ly / ln * w1; const C2 = vx / lg * w1, D2 = vy / lg * w1; if (A * D2 - B2 * C2 < 0) { A = -A; B2 = -B2; } g.transform(A, B2, C2, D2, o[0], o[1]); g.globalAlpha = dehors ? 1 : 0.5; g.fillStyle = amb(C); g.beginPath(); g.arc(0, 0, 1.08, 0, 6.3); g.fill(); g.drawImage(logo, -1, -1, 2, 2); g.restore(); } }
            if (dehors) { g.strokeStyle = "rgba(" + REFLET + "," + 0.75 * lt + ")"; g.lineWidth = e * 0.024; g.beginPath(); let k = 0; for (let j = 0; j < 12; j++) { const w = (Sp[2][j][0] - X) * Math.cos(n) * s + (Sp[2][j][1] - Y1) * Math.sin(n) * s, w2 = (Sp[2][k][0] - X) * Math.cos(n) * s + (Sp[2][k][1] - Y1) * Math.sin(n) * s; if (w > w2) k = j; } if (Sm[1][k][3] > 0 && Sm[3][k][3] > -0.02) { const f = i => [mel(Sp[i][k][0], (Sp[i][0][0] + Sp[i][6][0]) / 2, 0.25), mel(Sp[i][k][1], (Sp[i][0][1] + Sp[i][6][1]) / 2, 0.25)], A = f(1), B2 = f(2), C2 = f(3); g.moveTo(A[0], A[1]); g.quadraticCurveTo(B2[0], B2[1], C2[0], C2[1]); g.stroke(); } }
          } else {
            const r = RT * tp[2] * K, x = tp[0], y = tp[1], h = tm[3]; if (dehors && h < -RT * 0.9) continue; const pea = tons("peau", dehors ? 0 : 2), bo = tons(col.bonnet, dehors ? 0 : 2); g.save();
            if (dehors && h < RT) { const w = (h < 0 ? Math.sqrt(RT * RT - h * h) : RT * 1.15) * tp[2] * K + 3, ys = y + h * K * tp[2] * Math.sqrt(1 - pente * pente); g.beginPath(); g.ellipse(x, ys, w, w * pente, 0, 0, 3.1416); g.lineTo(x - w - 6, y - r - 8); g.lineTo(x + w + 6, y - r - 8); g.closePath(); g.clip(); }
            g.beginPath(); g.arc(x, y, r, 0, 6.2832); trait2(); g.fillStyle = bo[1]; g.fill(); g.clip();
            const d = dir(re), k = dir(cx), l = dir(la), pt = (a, b, c) => [x + (d[0] * a + k[0] * b + l[0] * c) * r, y + (d[1] * a + k[1] * b + l[1] * c) * r, d[2] * a + k[2] * b + l[2] * c];
            // La bande du bonnet, d'avant en arrière, puis le visage.
            if (fin) { g.strokeStyle = amb(col.bande); g.lineWidth = r * 0.34; g.beginPath(); let v0 = 0; for (let i = 0; i <= 12; i++) { const w = i * 0.2618, p = pt(Math.cos(w), Math.sin(w), 0); if (p[2] < 0) { v0 = 0; continue; } g[v0 ? "lineTo" : "moveTo"](p[0], p[1]); v0 = 1; } g.stroke(); }
            const V1 = [], n1 = 20, b1 = []; for (let i = 0; i < n1; i++) { const w = i * 6.2832 / n1; b1.push(pt(0.3, Math.cos(w) * 0.93 - 0.16, Math.sin(w) * 0.93)); } let dep = b1.findIndex((p, i) => p[2] > 0 && b1[(i + n1 - 1) % n1][2] <= 0); if (dep < 0 && b1[0][2] > 0) dep = 0; if (dep >= 0) for (let i = 0; i < n1 && b1[(dep + i) % n1][2] > 0; i++) V1.push(b1[(dep + i) % n1]);
            if (V1.length > 1 && V1.length < n1) { const a = V1[V1.length - 1], z = V1[0], w0 = Math.atan2(a[1] - y, a[0] - x), w1 = Math.atan2(z[1] - y, z[0] - x), m = Math.atan2(d[1], d[0]); let p1 = ((w1 - w0) % 6.2832 + 6.2832) % 6.2832; const mi1 = ((m - w0) % 6.2832 + 6.2832) % 6.2832; if (mi1 > p1) p1 -= 6.2832; for (let i = 0; i <= 8; i++) { const w = w0 + p1 * i / 8; V1.push([x + Math.cos(w) * r * 1.1, y + Math.sin(w) * r * 1.1]); } }
            if (V1.length > 2) { g.beginPath(); V1.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fillStyle = pea[1]; g.fill(); if (fin) { g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = r * 0.08; g.stroke(); } }
            if (fin) {
              const tache = (a, b, c, R1, R2, coul) => { const p = pt(a, b, c); if (p[2] < 0.05) return; const q = pt(a, b, c + 0.1), an = Math.atan2(q[1] - p[1], q[0] - p[0]), sx = Math.max(0.35, Math.hypot(q[0] - p[0], q[1] - p[1]) / (r * 0.1)); g.fillStyle = coul; g.beginPath(); g.ellipse(p[0], p[1], r * R1 * Math.min(1, sx), r * R2, an, 0, 6.3); g.fill(); };
              const s0 = pt(0.93, 0.2, -0.36), s1 = pt(0.93, 0.2, 0.36); for (const c of [-1, 1]) { const a = pt(0.9, 0.22, c * 0.3), b = pt(0.1, 0.3, c); if (a[2] + b[2] > 0) { g.strokeStyle = N; g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } } for (const c of [-1, 1]) { tache(0.92, 0.2, c * 0.36, 0.31, 0.25, N); tache(0.95, 0.23, c * 0.36, 0.2, 0.15, B); }
              tache(1, -0.08, 0, 0.12, 0.13, pea[0]); tache(0.88, -0.5, 0, po.bouche ? 0.2 : 0.17, po.bouche ? 0.2 : 0.05, "#8C2F3A");
              g.fillStyle = "rgba(38,7,80,.26)"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 1.12, 0, 6.3); g.rect(x + r * 2, y - r * 2, -r * 4, r * 4); g.fill("evenodd"); if (dehors) { g.fillStyle = "rgba(" + REFLET + "," + 0.9 * lt + ")"; g.beginPath(); g.ellipse(x - r * 0.42, y - r * 0.48, r * 0.27, r * 0.14, -0.7, 0, 6.3); g.fill(); }
            }
            g.restore();
          }
        }
        g.restore();
      }
      if (air) passe(ctx, 1); else {
        if (col.logo) {
          // L'ombre au fond, puis le corps noyé : peint à part, plus petit, reposé en bandes qui ondulent.
          const X0 = [], Y0 = []; for (const m of membres) for (const p of m.p) { X0.push(p[0]); Y0.push(p[1]); } X0.push(tp[0]); Y0.push(tp[1]); const mg = e * 0.2 + 6, x1 = Math.max(-20, Math.min(...X0) - mg), y1 = Math.min(...Y0) - mg, w = Math.min(W + 40, Math.max(...X0) + mg - x1), h = Math.max(...Y0) + mg - y1, kk = Math.min(1.25, 420 / Math.max(w, h));
          if (w > 4 && h > 4) { if (!CALQUE) CALQUE = toile(430, 430); const g = CALQUE.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Math.ceil(w * kk) + 2, Math.ceil(h * kk) + 2); g.setTransform(kk, 0, 0, kk, -x1 * kk, -y1 * kk); passe(g, 0); const pas = E.eco ? 40 : 7; ctx.save(); ctx.globalAlpha *= po.sous ? 0.96 : 0.92; for (let y = 0; y < h; y += pas) { const l = Math.min(pas, h - y); ctx.drawImage(CALQUE, 0, y * kk, w * kk, l * kk, x1 + e * 0.014 * Math.sin((y1 + y) * 0.21 + E.te * 4.4), y1 + y, w, l + 0.4); } ctx.restore(); }
        } else { ctx.save(); ctx.globalAlpha *= 0.62; passe(ctx, 0); ctx.restore(); }
        passe(ctx, 1);
      }
      return { mains: bras.map(b => b[5][0]), pieds: pieds.map(b => b[6][0]), tete: tm };
    }
    // Les poses. n : la nage ; ph : avancée du geste ; cote : le bras qui tire ; tps : temps des battements ; o : { tete, pile, rate, fat }.
    const courbe = (L, u) => { u = borne(u, 0, 1) * (L.length - 1); const i = Math.min(L.length - 2, Math.floor(u)), t = u - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(L.length - 1, i + 2)]; return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t)); };
    const cle = (L, u) => { let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], k = doux((u - a[0]) / (b[0] - a[0])); return a.length === 2 ? mel(a[1], b[1], k) : a.slice(1).map((v, j) => mel(v, b[j + 1], k)); };
    // Une jambe : angle de la cuisse, flexion du genou (positive, talon vers le haut), écart, angle du pied.
    const jambe = (h, c, a, kf, ec, pi) => { const x = [h[0], c * 0.085, h[2]], k = [x[0] - 0.4 * Math.cos(a), c * (0.085 + ec), x[2] + 0.4 * Math.sin(a)], b = a + kf, t = [k[0] - 0.38 * Math.cos(b), c * (0.075 + ec), k[2] + 0.38 * Math.sin(b)], d = b + (pi || 0); return [k, t, [t[0] - 0.19 * Math.cos(d), t[1], t[2] + 0.19 * Math.sin(d)]]; };
    const poserJambes = (p, f) => { p.g = []; p.c = []; p.p = []; for (const c of [-1, 1]) { const j = f(c); p.g.push(j[0]); p.c.push(j[1]); p.p.push(j[2]); } return p; };
    const TIRE = [[0.62, 0.14, -0.08], [0.5, 0.2, -0.24], [0.2, 0.2, -0.44], [-0.12, 0.1, -0.44], [-0.4, 0.17, -0.3], [-0.55, 0.23, -0.08]], RAMENE = [[-0.55, 0.23, -0.08], [-0.4, 0.32, 0.17], [-0.12, 0.38, 0.26], [0.2, 0.33, 0.25], [0.46, 0.21, 0.15], [0.62, 0.14, -0.08]];
    const TIRED = [[0.6, 0.18, -0.1], [0.44, 0.4, -0.24], [0.1, 0.5, -0.25], [-0.2, 0.42, -0.22], [-0.45, 0.28, -0.22], [-0.56, 0.2, -0.1]], RAMENED = [[-0.56, 0.2, -0.1], [-0.42, 0.18, 0.32], [-0.12, 0.18, 0.56], [0.22, 0.18, 0.55], [0.48, 0.18, 0.3], [0.6, 0.18, -0.1]];
    const TIREP = [[0.62, 0.15, -0.09], [0.5, 0.36, -0.2], [0.2, 0.26, -0.42], [-0.12, 0.1, -0.4], [-0.38, 0.16, -0.24], [-0.54, 0.28, -0.04]], VOLEP = [[-0.54, 0.28, -0.04], [-0.36, 0.52, 0.18], [0, 0.68, 0.24], [0.34, 0.56, 0.2], [0.55, 0.3, 0.08], [0.62, 0.15, -0.09]];
    function pose(n, ph, cote, tps, o) {
      o = o || {}; const fat = o.fat || 0, amp = (o.rate ? 0.8 : o.pile ? 1.06 : 1) * (1 - 0.16 * fat), bat = tps * 12.7, p = { b: [0, 0, -0.02 - 0.03 * fat], t: [-0.3, 0, -0.025 - 0.07 * fat], h: [-0.58, 0, -0.045 - 0.15 * fat], ro: 0, rh: 0, te: [0.29, 0, -0.045 + 0.07 * fat], re: [0.34, 0, -0.94], cr: [0.94, 0, 0.34], m: null, pl: null };
      const bras = (L, c, u) => { const q = courbe(L, u); return [q[0] > 0 ? q[0] * amp : q[0], c * q[1], q[2] * (o.rate ? 0.75 : 1)]; }, u = borne(ph, 0, 1), flou = o.rate ? 0.1 * Math.sin(tps * 21) : 0;
      if (n === "crawl" || n === "libre") {
        // Un bras tire de l'avant jusqu'à la cuisse pendant que l'autre revient, coude haut ; le buste roule du côté qui tire ; six battements par cycle.
        const v = u * u * (3 - 2 * u) * 0.5 + u * 0.5, c0 = cote ? 1 : -1; p.m = [0, 1].map(k => bras(k === cote ? TIRE : RAMENE, k ? 1 : -1, v)); p.pl = [0, 1].map(k => k === cote ? [0.25, (k ? 1 : -1) * 0.9, 0.35] : [-0.1, (k ? 1 : -1) * 0.55, 1]); p.ro = c0 * 0.72 * Math.sin(Math.PI * v) * (o.rate ? 0.5 : 1) + flou; p.rh = p.ro * 0.55;
        for (const k of [0, 1]) p.m[k][2] -= (k ? 1 : -1) * 0.1 * Math.sin(p.ro);
        poserJambes(p, c => { const f = bat + (c > 0 ? Math.PI : 0); return jambe(p.h, c, -0.2 + 0.11 * amp * Math.sin(f) - 0.1 * Math.max(0, -c * p.rh), 0.05 + 0.27 * Math.max(0, Math.sin(f - 0.63)), 0.01, 0.12 - 0.25 * Math.cos(f)); });
        if (o.tete) { p.re = [0.12, -c0 * 0.98, 0.16]; p.cr = [0.97, c0 * 0.1, 0.1]; p.te = [0.29, -c0 * 0.03, -0.03]; p.bouche = 1; } else if (n === "libre" && Math.floor(tps / 3.1) % 2) { p.re = [0.95, 0, 0.1]; p.cr = [-0.1, 0, 1]; p.te[2] = 0.06; }
      } else if (n === "dos") {
        // Bras tendu au retour, entrée au-dessus de la tête ; le visage reste stable et hors de l'eau ; les pieds éclaboussent.
        const v = u, c0 = cote ? 1 : -1; p.face = 1; p.m = [0, 1].map(k => bras(k === cote ? TIRED : RAMENED, k ? 1 : -1, v)); p.pl = [0, 1].map(k => k === cote ? [-0.2, (k ? 1 : -1) * 0.5, -1] : [0, (k ? 1 : -1), 0]); p.ro = c0 * 0.55 * Math.sin(Math.PI * v); p.rh = p.ro * 0.5; p.b[2] = -0.035 - 0.02 * fat; p.h[2] = -0.075 - 0.14 * fat; p.te = [0.29, 0, -0.01 + 0.03 * fat]; p.re = [-0.16, 0, 0.98]; p.cr = [0.98, 0, 0.16]; p.bouche = Math.sin(tps * 2) > 0;
        poserJambes(p, c => { const f = bat + (c > 0 ? Math.PI : 0); return jambe(p.h, c, -0.06 + 0.17 * amp * Math.sin(f), -0.06 - 0.36 * Math.max(0, -Math.sin(f - 0.63)), 0.01, 0.1 + 0.2 * Math.cos(f)); });
      } else if (n === "brasse") {
        // ph de 0 à 1 : les bras s'ouvrent, les mains se rassemblent sous la poitrine, le buste monte, les talons remontent ;
        // de 1 à 2 : les bras partent devant, le ciseau fouette, puis la longue glisse gainée.
        const w = borne(ph, 0, 2), M1 = [[0, 0.62, 0.045, -0.09], [0.42, 0.44, 0.4, -0.12], [0.7, 0.24, 0.34, -0.28], [1, 0.3, 0.06, -0.12], [1.12, 0.38, 0.05, -0.04], [1.36, 0.64, 0.045, -0.08], [2, 0.64, 0.045, -0.09]], G1 = [[0, -0.98, 0.09, -0.09], [0.45, -0.97, 0.1, -0.12], [1, -0.84, 0.24, -0.34], [1.14, -0.86, 0.27, -0.28], [1.36, -0.98, 0.1, -0.1], [2, -0.98, 0.085, -0.085]], C1 = [[0, -1.36, 0.06, -0.08], [0.45, -1.33, 0.1, -0.08], [1, -1.02, 0.2, -0.1], [1.12, -1.12, 0.44, -0.14], [1.25, -1.28, 0.34, -0.14], [1.4, -1.36, 0.06, -0.1], [2, -1.36, 0.055, -0.08]], T1 = [[0, -1.55, 0.06, -0.08], [0.45, -1.5, 0.12, -0.05], [1, -1.04, 0.36, -0.07], [1.12, -1.18, 0.6, -0.16], [1.25, -1.42, 0.44, -0.2], [1.4, -1.55, 0.06, -0.12], [2, -1.55, 0.055, -0.08]], k = cle([[0, 0], [0.4, 0.12], [1, 1], [1.3, 0.15], [1.45, 0], [2, 0]], w) * (o.rate ? 0.7 : 1), cl = L => { const q = cle(L, w); return [[q[0], -q[1], q[2]], q]; };
        p.brasse = 1; p.m = cl(M1).map(q => [q[0] * (q[0] > 0.5 ? amp : 1), q[1], q[2]]); p.pl = [-1, 1].map(c => [-0.3, c, w > 0.6 && w < 1.2 ? -0.5 : -0.1]); p.g = cl(G1); p.c = cl(C1); p.p = cl(T1); p.b = [-0.03 * k, 0, -0.05 + 0.24 * k]; p.t = [-0.3, 0, -0.07 + 0.05 * k]; p.h = [-0.57, 0, -0.09 - 0.06 * k - 0.1 * fat]; for (const L of [p.g, p.c, p.p]) for (const q of L) q[2] -= 0.08 * fat;
        p.te = [0.27 - 0.03 * k, 0, -0.06 + 0.42 * k + 0.05 * fat]; p.re = [0.2 + 0.8 * k, 0, -0.95 * (1 - k)]; p.cr = [0.95 * (1 - k) + 0.05, 0, 0.3 + 0.7 * k]; p.bouche = k > 0.6;
      } else if (n === "papillon") {
        // ph de 0 à 1 : premier battement, les deux bras tirent jusqu'aux hanches ; de 1 à 2 : second battement, les bras volent ensemble au ras de l'eau, puis s'allongent.
        const w = borne(ph, 0, 2), a = w < 1, x = a ? w : w - 1, r = a ? 0 : borne(x / 0.52, 0, 1), bt = borne(x / (a ? 0.8 : 0.36), 0, 1), des = doux(bt * 1.4), rem = a ? doux((x - 0.62) / 0.38) : doux((x - 0.42) / 0.58), kick = des - rem, on = Math.sin(Math.PI * borne(x / (a ? 1 : 0.6), 0, 1));
        p.onde = 1; p.m = [-1, 1].map(c => a ? bras(TIREP, c, doux(x) * 0.6 + x * 0.4) : bras(VOLEP, c, r * r * (3 - 2 * r) * 0.5 + r * 0.5)); p.pl = [-1, 1].map(c => a ? [0.2, c, 0.35] : [-0.2, c * 0.3, 1]);
        const leve = cle([[0, 0], [0.35, 0], [0.95, 1], [1.12, 1], [1.45, 0.05], [1.6, -0.35], [2, 0]], w) * (o.tete ? 1.25 : 0.8); p.b = [0, 0, -0.06 + 0.13 * leve]; p.t = [-0.3, 0, -0.06 + 0.05 * on]; p.h = [-0.57, 0, -0.1 + 0.15 * on * amp - 0.1 * fat]; p.te = [0.29, 0, p.b[2] + (o.tete ? 0.17 * Math.max(0, leve) : 0.03 * leve) - 0.01]; if (o.tete && leve > 0.2) { p.re = [0.97, 0, 0.02]; p.cr = [0.05, 0, 1]; p.bouche = 1; } else p.re = [0.2, 0, -0.97];
        for (const q of p.m) q[2] += p.b[2] * 0.6 + 0.03; poserJambes(p, c => jambe(p.h, c, mel(0.02, -0.25, kick), mel(0.42, 0.02, kick), 0, 0.1 - 0.2 * kick));
      } else if (n === "plonge") {
        // En l'air : le corps tendu en arc, les bras le long des oreilles.
        const k = borne(ph, 0, 1), arc = Math.sin(Math.PI * k); p.air = 1; p.m = [-1, 1].map(c => [0.62, c * 0.06, 0.02 - 0.1 * arc]); p.pl = [-1, 1].map(c => [0, c, 0.4]); p.b = [0, 0, 0]; p.t = [-0.3, 0, 0.06 * arc]; p.h = [-0.57, 0, 0.05 * arc]; p.te = [0.27, 0, -0.03]; poserJambes(p, c => jambe(p.h, c, -0.12 * arc, 0.04 + 0.4 * (1 - doux(k * 3)), 0, 0)); p.tang = mel(0.42, -0.72, k);
      } else if (n === "culbute") {
        // La roulade : le menton rentre, les genoux se plient, le corps passe tête en bas, les pieds claquent au mur, puis la poussée, vrillée vers le ventre.
        const g = Math.sin(Math.PI * borne(ph / 0.92, 0, 1)), k = doux(ph / 0.7), po2 = doux((ph - 0.7) / 0.3); p.sous = 1; p.b = [0, 0, -0.02 + 0.06 * g]; p.t = [-0.28, 0, 0.09 * g]; p.h = [-0.54, 0, -0.1 * g]; p.te = [0.29 - 0.12 * g, 0, -0.03 - 0.17 * g]; p.re = [0.34 - 1.1 * g, 0, -0.94]; p.m = [-1, 1].map(c => [mel(0.62, 0.05, g), c * (0.06 + 0.26 * g), -0.05 - 0.22 * g]); p.pl = [-1, 1].map(c => [-0.3, c, 0]); poserJambes(p, c => jambe(p.h, c, -1.9 * g, 2.3 * g, 0.03 * g, 0.1)); p.tang = -Math.PI * k; p.vr = Math.PI * po2; p.tour = k;
      } else if (n === "mains") {
        // Virage à deux mains : elles touchent ensemble, les genoux viennent dessous, le buste pivote, un bras par-dessus, et on repart gainé.
        const g = Math.sin(Math.PI * borne(ph, 0, 1)); p.sous = ph > 0.75 ? 1 : 0; p.b = [0, 0, -0.03 + 0.26 * g]; p.t = [-0.28, 0, -0.06 + 0.04 * g]; p.h = [-0.46, 0, -0.1 - 0.16 * g]; p.te = [0.26 - 0.06 * g, 0, 0 + 0.44 * g]; p.re = [0.3 + 0.7 * g, 0, -0.94 * (1 - g)]; p.cr = [0.94 * (1 - g), 0, 0.34 + 0.66 * g]; p.m = [-1, 1].map(c => [0.62 - 0.12 * g - (c > 0 ? 0.3 * g : 0), c * (0.06 + 0.12 * g), -0.02 + (c > 0 ? 0.3 : 0.05) * g]); p.pl = [-1, 1].map(c => [-0.2, c, 0.2]); poserJambes(p, c => jambe(p.h, c, -1.7 * g, 2.1 * g, 0.02, 0.1)); p.bouche = g > 0.6;
      } else if (n === "touche") {
        // La main au mur : une au crawl et au dos, deux en brasse et au papillon.
        p.m = [-1, 1].map(c => o.deux || c > 0 ? [0.64, c * 0.1, 0.02] : [-0.3, c * 0.24, -0.2]); p.pl = [-1, 1].map(c => [0, c, 0.3]); p.te[2] = 0.02; p.re = [0.95, 0, -0.1]; p.cr = [0.1, 0, 1]; if (o.dos) { p.face = 1; p.re = [-0.16, 0, 0.98]; p.cr = [0.98, 0, 0.16]; } poserJambes(p, c => jambe(p.h, c, -0.05 + 0.1 * Math.sin(bat + c), 0.1, 0.01, 0.1));
      } else if (n === "debout0") {
        // Dans l'eau, à la verticale : on souffle, on fête, ou on tousse. ph : 0 repos, 1 les bras au ciel, 2 la tasse.
        const a = Math.sin(tps * 8); p.b = [-0.05, 0, -0.02]; p.t = [-0.12, 0, -0.32]; p.h = [-0.16, 0, -0.56]; p.te = [0, 0, 0.27 + (ph === 1 ? 0.05 * Math.abs(a) : 0)]; p.re = ph === 1 ? [0.7, 0.55, 0.3] : [0.98, 0, 0]; p.cr = [0, 0, 1]; p.bouche = 1; p.debout = 1; p.m = [-1, 1].map(c => ph === 1 ? [0.06, c * 0.3, 0.5 + 0.07 * a * c] : ph === 2 ? [0.2, c * 0.46, 0.1 + 0.22 * a * c] : [0.36, c * 0.3, -0.02]); p.pl = [-1, 1].map(c => [-0.4, c, ph === 1 ? 0.2 : -0.2]); poserJambes(p, c => { const f = tps * 4 + c; return [[-0.1 + 0.1 * Math.sin(f), c * 0.14, -0.93], [-0.24 + 0.16 * Math.sin(f - 0.6), c * 0.14, -1.26], [-0.3 + 0.2 * Math.sin(f - 0.9), c * 0.14, -1.42]]; });
      } else {
        // La coulée : flèche sous l'eau, mains l'une sur l'autre, jambes jointes qui ondulent d'un bloc.
        const w = tps * 11, a = 0.3 * amp * (o.fixe ? 0 : 1); p.sous = 1; p.b = [0, 0, 0.012 * Math.sin(w)]; p.t = [-0.3, 0, 0.03 * Math.sin(w - 0.7)]; p.h = [-0.57, 0, 0.06 * a / 0.3 * Math.sin(w - 1.5)]; p.te = [0.27, 0, -0.02]; p.re = [0.1, 0, -0.99]; p.m = [-1, 1].map(c => [0.63, c * 0.03, 0.01]); p.pl = [-1, 1].map(c => [0, c, 0.5]); if (o.dos) { p.face = 1; p.re = [-0.1, 0, 0.99]; p.cr = [0.99, 0, 0.1]; } poserJambes(p, c => jambe(p.h, c, a * 0.7 * Math.sin(w - 2.2), (o.dos ? -1 : 1) * a * (0.9 + Math.sin(w - 3.6)), -0.02, 0.1 * Math.sin(w - 4)));
      }
      return p;
    }
    // Sur le plot : penché, les mains au bord ; ou droit, qui attend.
    const debout = pret => { const p = { air: 1, ro: 0, rh: 0, b: pret ? [0.2, 0, 0.62] : [0, 0, 0.9], t: pret ? [0, 0, 0.72] : [-0.02, 0, 0.66], h: pret ? [-0.2, 0, 0.66] : [-0.04, 0, 0.46], te: pret ? [0.42, 0, 0.5] : [0.03, 0, 1.18], re: pret ? [0.5, 0, -0.85] : [1, 0, 0], cr: pret ? [0.85, 0, 0.4] : [0, 0, 1], m: [-1, 1].map(c => pret ? [0.26, c * 0.13, 0.08] : [0.02, c * 0.3, 0.36]), pl: [-1, 1].map(c => pret ? [-0.4, c, 0] : [-0.5, c, 0]) }; return poserJambes(p, c => pret ? [[c > 0 ? 0.02 : -0.26, c * 0.11, 0.32], [c > 0 ? -0.02 : -0.42, c * 0.11, 0.05], [c > 0 ? 0.16 : -0.24, c * 0.11, 0]] : [[0.02, c * 0.1, 0.24], [-0.04, c * 0.1, 0.02], [0.12, c * 0.11, -0.01]]); };
    // Une pose glisse vers la suivante : aucun raccord visible quand le geste repart avant la fin.
    const fondre = (a, b, k) => { if (!a) return b; const o = Object.assign({}, b), f = (x, y) => typeof y === "number" ? mel(x, y, k) : y.map((v, i) => f(x[i], v)); for (const c of ["b", "t", "h", "ro", "rh", "te", "re", "cr", "m", "pl", "g", "c", "p"]) o[c] = f(a[c], b[c]); return o; };
    // Le sillage : deux bras d'écume en V qui partent des épaules et s'allongent avec l'allure ; entre eux, l'eau se teinte quand le multiplicateur est haut (coul).
    function sillage(x, z, cap, v, coul) {
      let n = 8; const sa = Math.sin(cap), ca = Math.cos(cap), lg = 1.6 + 2.6 * v, B2 = [[], []]; for (let i = 0; i <= n; i++) { const u = i / n, f = 0.25 - lg * u, l = 0.42 + Math.min(lg, 6.5) * u * 0.3; for (const k of [0, 1]) { const w = (k ? 1 : -1) * (l + 0.05 * Math.sin(E.tv * 6 - i * 1.3 + k)), q = P3(x + f * sa + w * ca, 0.02, z + f * ca - w * sa); if (!q) { n = Math.min(n, i - 1); break; } B2[k].push(q); } }
      if (n < 2) return; for (const T of B2) T.length = n + 1;   // un sillage long passe derrière la caméra : on n'en garde que le devant
      const a = B2[0][0], b = B2[0][n]; if (a[2] < 7) return; if (coul) { const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]), h = [1, 3, 5].map(i => parseInt(coul.slice(i, i + 2), 16)).join(); g.addColorStop(0, "rgba(" + h + ",.5)"); g.addColorStop(1, "rgba(" + h + ",0)"); ctx.fillStyle = g; ctx.beginPath(); B2[0].forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); for (let i = n; i >= 0; i--) ctx.lineTo(B2[1][i][0], B2[1][i][1]); ctx.fill(); }
      ctx.lineCap = "round"; for (const T of B2) for (let i = 0; i < n; i++) { ctx.strokeStyle = "rgba(" + MOUSSE + "," + 0.8 * (1 - i / n) * borne(v / 1.4, 0.2, 1) + ")"; ctx.lineWidth = Math.max(0.8, T[i][2] * (0.03 + 0.03 * v) * (1 - 0.55 * i / n)); ctx.beginPath(); ctx.moveTo(T[i][0], T[i][1]); ctx.lineTo(T[i + 1][0], T[i + 1][1]); ctx.stroke(); }
    }
    // L'écume : la vague d'étrave que la tête pousse, et le bouillon des pieds ; k : sa force.
    function ecume(x, z, cap, v, k) {
      const sa = Math.sin(cap), ca = Math.cos(cap), pt = (f, r, u) => P3(x + f * sa + r * ca, u, z + f * ca - r * sa), vv = borne(v / 2, 0, 1.3); ctx.lineCap = "round";
      const L = []; for (let i = -6; i <= 6; i++) { const w = i * 0.32, q = pt(0.35 + (0.42 + 0.1 * vv) * Math.cos(w) - 0.28 * Math.abs(w), (0.34 + 0.12 * Math.abs(w)) * Math.sin(w) * 1.15, 0.03 + 0.09 * vv * Math.cos(w)); if (!q) return; L.push(q); } if (L[6][2] < 7) return;
      for (const [w, a, d] of [[0.2, 0.3, 0.05], [0.085, 0.85, 0]]) for (let i = 0; i < 12; i++) { ctx.strokeStyle = "rgba(" + MOUSSE + "," + a * k * vv * (1 - Math.abs(i - 5.5) / 7) + ")"; ctx.lineWidth = L[i][2] * w * (0.5 + 0.7 * vv) * (1 - Math.abs(i - 5.5) / 9); ctx.beginPath(); ctx.moveTo(L[i][0], L[i][1] + d * L[i][2]); ctx.lineTo(L[i + 1][0], L[i + 1][1] + d * L[i][2]); ctx.stroke(); }
      for (let i = 0; i < 16; i++) { const h = (i * 0.618 + 0.1) % 1, a = E.tv * (9 + 5 * h) + i * 2.4, u = i / 16, q = pt(-2 - u * (0.9 + 0.7 * vv), (h - 0.5) * (0.5 + 0.7 * u), 0.03 + 0.16 * (1 - u) * Math.abs(Math.sin(a)) * vv); if (!q) continue; ctx.fillStyle = "rgba(" + MOUSSE + "," + 0.85 * k * borne(v, 0, 1) * (1 - 0.75 * u) + ")"; ctx.beginPath(); ctx.ellipse(q[0], q[1], q[2] * (0.07 + 0.06 * h) * (0.6 + 0.5 * vv) * (1 + 0.3 * Math.sin(a)), q[2] * (0.045 + 0.04 * h) * (0.6 + 0.5 * vv), 0, 0, 6.3); ctx.fill(); }
    }
    function bouee(b) {
      const q = P3(b.x, houle(b.x, b.z), b.z); if (!q || q[3] > 60 || q[2] < 4) return; const e = q[2] * 0.62, [x, y] = q, fait = b.etat, c = b.cote; ctx.lineWidth = Math.max(1, e * 0.07); ctx.strokeStyle = N;
      mirer(x, y + e * 0.12, e * 0.6, e * 1.7, SOIR ? "rgba(70,26,62,.5)" : "rgba(196,84,40,.34)", 8); const cl = fait > 0 ? G : fait < 0 ? "#8B86A8" : O, vol = ctx.createLinearGradient(x - e * 0.6, 0, x + e * 0.6, 0); if (SOIR) { vol.addColorStop(0, teinte(cl, "#2E1548", 0.7)); vol.addColorStop(0.6, teinte(cl, "#2E1548", 0.4)); vol.addColorStop(0.86, cl); vol.addColorStop(1, "#FFD08A"); } else { vol.addColorStop(0, teinte(cl, "#FFFFFF", 0.3)); vol.addColorStop(0.35, cl); vol.addColorStop(1, teinte(cl, N, 0.45)); } ctx.fillStyle = vol; ctx.beginPath(); ctx.moveTo(x - e * 0.68, y); ctx.quadraticCurveTo(x - e * 0.5, y - e * 0.8, x, y - e * 1.7); ctx.quadraticCurveTo(x + e * 0.5, y - e * 0.8, x + e * 0.68, y); ctx.quadraticCurveTo(x, y + e * 0.32, x - e * 0.68, y); ctx.fill(); ctx.stroke(); if (!SOIR) { ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(x - e * 0.22, y - e * 0.62, e * 0.09, e * 0.42, 0.25, 0, 6.3); ctx.fill(); } const bl = ctx.createLinearGradient(x - e * 0.55, 0, x + e * 0.55, 0); bl.addColorStop(0, SOIR ? "#8C6A8E" : "#FFFFFF"); bl.addColorStop(1, SOIR ? "#FFE9C4" : "#C9C6DC"); ctx.fillStyle = bl; ctx.beginPath(); ctx.moveTo(x - e * 0.55, y - e * 0.38); ctx.quadraticCurveTo(x, y - e * 0.16, x + e * 0.55, y - e * 0.38); ctx.lineTo(x + e * 0.43, y - e * 0.66); ctx.quadraticCurveTo(x, y - e * 0.46, x - e * 0.43, y - e * 0.66); ctx.fill(); ctx.strokeStyle = "rgba(" + MOUSSE + ",.8)"; ctx.lineWidth = Math.max(1, e * 0.08); ctx.beginPath(); ctx.ellipse(x, y + e * 0.06, e * (0.78 + 0.05 * Math.sin(E.tv * 3)), e * 0.2, 0, 0.25, 2.9); ctx.stroke();
      if (!fait) { const g = P3(b.x + c * 1.2, 0, b.z); if (g) { const k = Math.max(9, g[2] * 0.34), d = 3 * Math.sin(E.tv * 5) * c, xf = g[0] + d, yf = g[1] - k * 1.7; ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(xf - c * k, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.8); ctx.lineTo(xf + c * k, yf); ctx.lineTo(xf, yf + k * 0.8); ctx.lineTo(xf, yf + k * 0.35); ctx.lineTo(xf - c * k, yf + k * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    }
    function meduse(m) { const q = P3(m.x, -0.1, m.z); if (!q || q[3] > 40 || q[2] < 4) return; const e = q[2] * 0.42, b = 1 + 0.12 * Math.sin(E.tv * 3 + m.z), [x, y] = q; ctx.globalAlpha = m.touchee ? 0.35 : 0.9; ctx.strokeStyle = "#F7B7E3"; ctx.lineWidth = Math.max(1, e * 0.1); ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(x + i * e * 0.32, y); ctx.quadraticCurveTo(x + i * e * 0.32 + Math.sin(E.tv * 2.4 + i) * e * 0.3, y + e * 0.5, x + i * e * 0.36, y + e * 1.05); } ctx.stroke(); const gl = ctx.createRadialGradient(x + (SOIR ? e * 0.4 : -e * 0.3), y - e * 0.35, e * 0.05, x, y - e * 0.2, e * 1.05); gl.addColorStop(0, SOIR ? "#FFE0B0" : "#FFD9F2"); gl.addColorStop(0.45, SOIR ? "#F08AB0" : "#EE8FD2"); gl.addColorStop(1, SOIR ? "rgba(122,48,130,.8)" : "rgba(190,70,160,.8)"); ctx.fillStyle = gl; ctx.strokeStyle = SOIR ? "rgba(60,20,80,.8)" : N; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, e * b, e * 0.72 / b, 0, 3.14, 6.29); ctx.quadraticCurveTo(x, y + e * 0.3, x - e * b, y); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(x - e * 0.35, y - e * 0.35, e * 0.22, e * 0.12, -0.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    return { AM, amb, MOUSSE, mirer, corps, pose, debout, fondre, ecume, sillage, bouee, meduse };
  }
  function jouer(el, opt) {
    const gs = gestes(opt.memoire, opt.niveau);
    const { cv, ctx, xDe, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, !!opt.elan), T = s.T, LI = LIEUX[T.lieu], LB = s.LB;
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none";
    if (!opt.fiche) { versPlot(s); s.tm = -0.8; }   // les règles sont déjà lues : droit aux marques, avec le temps de poser le doigt
    cv.setAttribute("aria-label", "Le meeting du bain-marie. " + T.titre + ". " + s.nages.filter((x, i, L) => L.indexOf(x) === i).map(x => NAGES[x].nom + " : " + GESTES[x][1]).join(" ") + " Espace : plonger au bip, remonter de la coulée, virer au mur.");
    if (opt.espion) opt.espion(s);   // pour le banc d'essai : l'état de la course, en lecture
    let trame = 0, clos = false, arrete = false, minuterie = 0, rendre = null, tv = 0, lacet = 0, frappe = -9, camV = 0, direct = -1, vueE = -1, lent = 0, te = 0, serieV = 0, onde = -9, gloire = -9, bipT = -9, vueK = 0;
    const logoP = logoImg(), gouttes = [], flocons = [], h = hasard(9), SOIR = !!LI.soir;
    for (let i = 0; i < 36; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.6, h() * 6.3]);
    // La brigade du relais : quatre coéquipiers, quatre bonnets.
    const BONNETS = [[Y, O], [P, V], ["#8FE0B8", G], [O, Y]], bonnet = () => T.relais ? BONNETS[s.L % 4] : BONNETS[0];
    const LARG = 2.5, xCouloir = i => (i - 2.5) * LARG, XJ = s.lib ? 0 : xCouloir(s.couloir), DEMI = s.lib ? 60 : 3 * LARG;
    const sens = L => s.lib || L % 2 === 0 ? 1 : -1, zDe = (L, d) => sens(L) > 0 ? d : LB - d;
    /* --- La caméra : trois quarts plongeante, fixe en cap, presque isométrique ; elle suit le nageur en regardant un peu devant lui. --- */
    const PR = !!T.profil, F = 330, CY = PR ? 234 : s.lib ? 288 : 305, PHI = PR ? 0.36 : s.lib ? 0.45 : 0.58, LACET = PR ? -Math.PI / 2 : s.lib ? -0.3 : -0.62, CP = Math.cos(PHI), SP = Math.sin(PHI), HORIZON = CY - F * Math.tan(PHI);
    let hc = 4.6, bc = 4.5, cL = 1, sL = 0, tx = 0, tz = 0, ty = 0;
    const camera = () => { cL = Math.cos(lacet); sL = Math.sin(lacet); };
    // Un point du monde (mètres) vers l'écran : [x, y, échelle en px par mètre, profondeur].
    const cam3 = (x, y, z) => { const dx = x - tx, dz = z - tz, f = dz * cL + dx * sL + bc, r = dx * cL - dz * sL, v = y - ty - hc; return [r, f * SP + v * CP, f * CP - v * SP]; };
    const P3 = (x, y, z) => { const q = cam3(x, y, z); if (q[2] < 0.25) return null; const k = F / q[2]; return [180 + q[0] * k, CY - q[1] * k, k, q[2]]; };
    // Un polygone, coupé au plan proche.
    function poly(pts, coul, bord) {
      const A = pts.map(p => cam3(p[0], p[1], p[2])), S = [], z0 = 0.3;
      for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length]; if (a[2] >= z0) S.push(a); if ((a[2] >= z0) !== (b[2] >= z0)) { const u = (z0 - a[2]) / (b[2] - a[2]); S.push([mel(a[0], b[0], u), mel(a[1], b[1], u), z0]); } }
      if (S.length < 3) return false; ctx.beginPath(); S.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](180 + p[0] * F / p[2], CY - p[1] * F / p[2])); ctx.closePath();
      if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = 1.2; ctx.stroke(); } return true;
    }
    const segment = (a, b) => { let p = cam3(a[0], a[1], a[2]), q = cam3(b[0], b[1], b[2]); if (p[2] < 0.3 && q[2] < 0.3) return; if (p[2] < 0.3 || q[2] < 0.3) { const u = (0.3 - p[2]) / (q[2] - p[2]), m = [mel(p[0], q[0], u), mel(p[1], q[1], u), 0.3]; if (p[2] < 0.3) p = m; else q = m; } ctx.moveTo(180 + p[0] * F / p[2], CY - p[1] * F / p[2]); ctx.lineTo(180 + q[0] * F / q[2], CY - q[1] * F / q[2]); };
    const boite = (x0, x1, y0, y1, z0, z1, dessus, face, cote) => { const cx = tx - Math.sin(lacet) * bc, cz = tz - Math.cos(lacet) * bc; if (cx < x0) poly([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], cote); if (cx > x1) poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], cote); if (cz < z0) poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], face); if (cz > z1) poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], face); poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], dessus); };
    const houle = (x, z) => LI.large ? 0.16 * Math.sin(z * 0.55 - te * 1.5) + 0.07 * Math.sin(x * 0.8 + z * 0.3 + te * 1.1) : 0.025 * Math.sin(z * 1.3 + te * 2 + x);
    // Vue de côté : ce qui sort de l'eau est coupé à la surface du couloir ; pour le joueur, à la vague de la vitre.
    const coupe2 = (x0, dy) => { ctx.beginPath(); if (Math.abs(x0 - XJ) < 0.1) { ctx.moveTo(-20, -20); ctx.lineTo(-20, vague(-20) + dy); for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, vague(x) + dy); ctx.lineTo(W + 20, -20); } else ctx.rect(-20, -20, W + 40, 20 + dy + P3(x0, 0.03, tz)[1]); ctx.clip(); };
    const { AM, amb, MOUSSE, mirer, corps, pose, debout, fondre, ecume, sillage, bouee, meduse } = objets({ ctx, P3, houle, lieu: T.lieu, lib: s.lib, coupe: PR ? coupe2 : null, get eco() { return trame > 0; }, get tv() { return tv; }, get te() { return te; } });
    // Devant le mur, le corps se place pour que la main touche au bon moment ; à la poussée, les pieds y sont encore.
    const approche = dm => dm + 1.1 * Math.exp(-Math.max(0, dm)), ELAN = 1.9;

    /* --- Le décor --- */
    const decor = () => ((tz * (PR ? 7 : 3) - 90) % 720 + 720) % 720;
    function loin() {
      if (s.lib) { ctx.drawImage(ciel(T.lieu, HORIZON).c, 0, 0, W, HORIZON + 0.5); if (SOIR) { const l = 0.5 + 0.5 * Math.sin(tv * 1.6); ctx.fillStyle = "rgba(255,240,190," + 0.55 * l + ")"; ctx.beginPath(); ctx.arc(78, HORIZON - 34.5, 1.5 + 2 * l, 0, 6.3); ctx.fill(); } return; }
      const f = halle(T.lieu, HHALLE); for (let x = -decor(); x < W; x += f.L) ctx.drawImage(f.c, x, HORIZON - HHALLE, f.L, HHALLE + 0.5);
    }
    // Le bassin et ses plages : une seule surface calculée, qui suit la caméra quand elle pivote.
    let plaque = null;
    const finesse = () => trame > 2 ? 72 : trame > 1 ? 84 : trame ? 104 : PR ? 144 : s.lib ? 124 : 122;   // points calculés en largeur : moins si l'appareil peine, sans retour en arrière
    const alterner = () => { plaque.demi = trame > 0 && plaque.vu; plaque.tour = plaque.tour ? 0 : 1; plaque.vu = 1; };   // appareil lent : une rangée sur deux à chaque image
    function eau() {
      if (s.lib) return large();
      if (PR) { const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w, YS + 6 - HORIZON); alterner(); bassin(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL, demi: DEMI, lb: LB }, te, decor()); ctx.imageSmoothingEnabled = true; ctx.drawImage(plaque.c, 0, HORIZON, W, YS + 6 - HORIZON); return; }
      const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w); alterner();
      bassin(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL, demi: DEMI, lb: LB }, te, decor()); ctx.imageSmoothingEnabled = true; ctx.drawImage(plaque.c, 0, HORIZON, W, H - HORIZON);
    }
    // L'eau libre : la surface calculée, puis les filets d'écume des courants de travers. Appareil lent : surface plus grossière.
    function large() {
      const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w); alterner();
      mer(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL }, te); ctx.imageSmoothingEnabled = true; ctx.drawImage(plaque.c, 0, HORIZON, W, H - HORIZON);
      // Quelques étincelles nettes dans le chemin de lumière : elles naissent et s'éteignent en douceur.
      for (let i = 0; i < (SOIR ? 46 : 16); i++) { const u = (i * 0.618) % 1, y = HORIZON + 5 + u * u * 330, ph = te * (0.7 + (i % 5) * 0.13) + i * 2.4, a = Math.sin(ph); if (a < 0.2) continue; const k = Math.floor((ph - Math.PI / 2) / 6.2832), dx = Math.sin((i + 1) * 12.99 + k * 78.2), l = (1.6 + u * 7) * a; ctx.fillStyle = SOIR ? "rgba(255,236,178," + 0.8 * (a - 0.2) + ")" : "rgba(255,255,255," + 0.55 * (a - 0.2) + ")"; ctx.beginPath(); ctx.ellipse(SOLEIL.x + dx * (SOIR ? 9 + (y - HORIZON) * 0.2 : 100), y, l, 0.5 + u * 0.9, 0, 0, 6.3); ctx.fill(); }
      for (const c of s.courants) { const g = c.p > 0 ? 1 : -1; if (c.z1 < tz - 4 || c.z0 > tz + 45) continue; ctx.lineCap = "round"; for (let k = 0; k < 7; k++) { const z = c.z0 + 1 + k * 2, q = P3(0, 0, z); if (!q) continue; ctx.strokeStyle = "rgba(" + MOUSSE + "," + borne(0.75 - q[3] / 60, 0.12, 0.6) + ")"; ctx.lineWidth = Math.max(1, q[2] * 0.045); ctx.beginPath(); for (let i = -4; i < 5; i++) { const x = i * 2.9 + (k * 1.7 + te * 1.5) % 2.9 * g, lo = 0.5 + 0.35 * Math.sin(i * 5 + k * 3), zz = z + 0.25 * Math.sin(i * 3 + k); if (!(k % 2)) { segment([x - lo, 0, zz], [x + lo, 0, zz + 0.04]); continue; } segment([x - 0.75, 0, z], [x + 0.75, 0, z]); segment([x + 0.75 * g, 0, z], [x + 0.42 * g, 0, z + 0.22]); segment([x + 0.75 * g, 0, z], [x + 0.42 * g, 0, z - 0.22]); } ctx.stroke(); } }
    }
    // Un mot du décor, peint une fois puis posé comme une image : écrire du texte à chaque image coûte cher.
    const MOTS = {}, affiche = (t, x, y, px, c) => { const cle = t + c; let m = MOTS[cle]; if (!m) { const k = toile(t.length > 2 ? 190 : 40, 40); texte(k.getContext("2d"), t, k.width / 2, 20, 28, c); m = MOTS[cle] = k; } const k = px / 28; ctx.drawImage(m, x - m.width * k / 2, y - 20 * k, m.width * k, 40 * k); };
    function bords() {
      const [a, b] = LI.plage, z0 = -9, z1 = LB + 9;
      // Les margelles, puis les gradins : contremarche dans l'ombre, nez de marche éclairé.
      for (const c of PR ? [-1] : [-1, 1]) { poly([[c * DEMI, 0.12, 0], [c * (DEMI + 0.5), 0.12, 0], [c * (DEMI + 0.5), 0.12, LB], [c * DEMI, 0.12, LB]], amb(a)); poly([[c * DEMI, 0.12, 0], [c * DEMI, -0.02, 0], [c * DEMI, -0.02, LB], [c * DEMI, 0.12, LB]], teinte(amb(a), N, 0.35)); poly([[c * (DEMI + 1.3), 0.02, z0], [c * (DEMI + 2), 0.02, z0], [c * (DEMI + 2), 0.02, z1], [c * (DEMI + 1.3), 0.02, z1]], "rgba(20,8,60,.18)"); }
      const gc = LI.nuit ? "#3A2888" : T.lieu === "bain" ? "#A8683E" : T.lieu === "olympique" ? "#3C4E93" : T.lieu === "froid" ? "#86AFCB" : "#8C7AD6";
      for (const c of PR ? [-1] : [-1, 1]) for (let r = 1; r >= 0; r--) { const x = c * (DEMI + 2 + r), y = 0.02 + r * 0.56; poly([[x, y, z0], [x, y + 0.56, z0], [x, y + 0.56, z1], [x, y, z1]], teinte(gc, "#120736", 0.35)); poly([[x, y + 0.56, z0], [x + c, y + 0.56, z0], [x + c, y + 0.56, z1], [x, y + 0.56, z1]], gc); poly([[x, y + 0.56, z0], [x + c * 0.1, y + 0.56, z0], [x + c * 0.1, y + 0.56, z1], [x, y + 0.56, z1]], "rgba(255,255,255,.5)"); }
      // La palissade du bout de la halle, avec ses panneaux, leur ombre au sol et la lumière sur leur tranche.
      const av = Math.cos(lacet) > 0, zf = av ? LB + 8 : -8;
      if (!PR) { const de = av ? -1 : 1; poly([[-20, 0.03, zf], [20, 0.03, zf], [20, 0.03, zf + de * 1.1], [-20, 0.03, zf + de * 1.1]], "rgba(16,8,50,.28)");
      for (let i = -5; i < 5; i++) { const g = P3(i * 4 + 2, 0.75, zf), t = ["BIEN DOSÉ", "LOT 2026", "LIBÉRÉ", "37 °C", "AU MG PRÈS"][(i + 5) % 5], c = [O, V, G, R, Y][(i + 5) % 5]; poly([[i * 4, 0, zf], [i * 4 + 3.94, 0, zf], [i * 4 + 3.94, 1.5, zf], [i * 4, 1.5, zf]], amb(c), N); poly([[i * 4, 1.36, zf], [i * 4 + 3.94, 1.36, zf], [i * 4 + 3.94, 1.5, zf], [i * 4, 1.5, zf]], "rgba(255,255,255,.35)"); poly([[i * 4, 0, zf], [i * 4 + 3.94, 0, zf], [i * 4 + 3.94, 0.34, zf], [i * 4, 0.34, zf]], "rgba(16,8,50,.22)"); if (g && g[2] > 11 && g[0] > -50 && g[0] < W + 50) affiche(t, g[0], g[1], g[2] * 0.52, c === Y ? N : C); } }
      // Les tribunes et ce qui les garnit, du fond vers la caméra.
      const L = [], sz = Math.cos(lacet) > 0 ? 1 : -1; for (let i = PR ? 9 : 18; i >= (PR ? -9 : -1); i--) for (const c of PR ? [-1] : [-1, 1]) for (let r = 0; r < 2; r++) { const k = (Math.round(tz / 1.5) * sz + i) * 7 + r * 3 + (c + 1) * 5, z = (Math.round(tz / 1.5) + i * sz) * 1.5 + r * 0.6; if (z < z0 || z > z1 || (Math.abs(k * 7919) % 100) / 100 > LI.dense) continue; L.push([c * (DEMI + 2.4 + r), 0.55 + r * 0.5, z, Math.abs(k)]); }
      const joie = calme ? 0 : s.fini || s.L === s.nages.length - 1 && LB - s.d < 9 ? 1 : 0.25;
      for (const m of L) { const q = P3(m[0], m[1] + Math.abs(Math.sin(tv * 5 + m[3])) * 0.16 * joie, m[2]); if (!q || q[2] < 7 || q[0] < -60 || q[0] > W + 60) continue; const t = q[2] * (LI.cote === "sapin" ? 2.1 : 1.35); ctx.fillStyle = "rgba(16,8,50,.28)"; ctx.beginPath(); ctx.ellipse(q[0] + t * 0.08, q[1] - t * 0.02, t * 0.3, t * 0.07, 0, 0, 6.3); ctx.fill(); ctx.drawImage(sprite(LI.cote, m[3] % 8, AM), q[0] - t * 0.375, q[1] - t, t * 0.75, t); }
    }
    function mur(z, vers) {
      // Un mur du bassin : margelle, plaques de touche jaunes, six plots numérotés.
      const [a, b] = LI.plage; poly([[-DEMI, 0.3, z], [DEMI, 0.3, z], [DEMI, -0.5, z], [-DEMI, -0.5, z]], b);
      for (let i = 0; i < 6; i++) { const x = xCouloir(i); poly([[x - 1.05, 0.26, z - vers * 0.02], [x + 1.05, 0.26, z - vers * 0.02], [x + 1.05, -0.6, z - vers * 0.02], [x - 1.05, -0.6, z - vers * 0.02]], i === s.couloir ? Y : "#D9C66A", "rgba(38,7,109,.55)"); poly([[x - 0.08, 0.26, z - vers * 0.03], [x + 0.08, 0.26, z - vers * 0.03], [x + 0.08, -0.6, z - vers * 0.03], [x - 0.08, -0.6, z - vers * 0.03]], N); }
      poly([[-DEMI, 0.3, z], [DEMI, 0.3, z], [DEMI, 0.3, z + vers * 1.4], [-DEMI, 0.3, z + vers * 1.4]], a, "rgba(38,7,109,.2)");
      for (let i = 0; i < 6; i++) { const x = xCouloir(i), za = z + vers * 0.12, zb = z + vers * 0.95; boite(x - 0.36, x + 0.36, 0.3, 0.75, Math.min(za, zb), Math.max(za, zb), amb(i === s.couloir ? C : "#E9E4F5"), amb(i === s.couloir ? O : V), amb("#6A559F")); const q = P3(x, 0.52, vers > 0 === Math.cos(lacet) > 0 ? za : zb); if (!PR && q && q[2] > 14 && q[0] > -20 && q[0] < W + 20 && q[1] < H + 20) affiche(String(i + 1), q[0], q[1], q[2] * 0.36, N); }
    }
    // Les lignes d'eau ballottent au passage du nageur.
    const remous = (x, z) => calme || s.phase === "marques" ? 0 : 0.07 * camV * Math.exp(-Math.pow((z - tz + sens(s.L) * 1.5) / 2.2, 2) - Math.pow((Math.abs(x - XJ) - 1.25) / 0.8, 2)) * Math.sin(z * 4 - te * 11);
    function flotteurs(FL, l, h) {
if (!tr.f) tr.f = [LI.corde[0], LI.corde[1], R].map(c => { const k = toile(48, 40), g = k.getContext("2d"), o = (x, y, a, b, w) => { g.fillStyle = w; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 6.3); g.fill(); }; o(24, 27, 21, 10, "rgba(10,20,80,.25)"); o(24, 18, 20, 16, teinte(c, N, 0.25)); o(23, 16, 18, 13.5, c); o(20, 11, 9, 4, "rgba(255,255,255,.6)"); return k; });
      FL.forEach((L, i) => { for (let j = 0; j < L.length; j += 3) { const r = L[j + 2], w = r * l * 2.4, k = r * h * 2.5; ctx.drawImage(tr.f[i], L[j] - w / 2, L[j + 1] - k * 0.45, w, k); } });
    }
    function cordes() {
      // Les lignes d'eau : de vrais flotteurs près du nageur, un trait de couleurs alternées plus loin.
      const sz = Math.cos(lacet) > 0 ? 1 : -1, lim = tz + sz * 9, FL = [[], [], []];
      for (let i = 1; i < 6; i++) {
        const x = (i - 3) * LARG; for (let k = 0; k < 2; k++) { ctx.strokeStyle = LI.corde[k]; ctx.lineWidth = 2; ctx.beginPath(); for (let z = k * 1.2; z < LB; z += 2.4) { if (sz * (z - lim) < 0 || Math.abs(z - tz) > 34) continue; segment([x, 0.05, z], [x, 0.05, Math.min(LB, z + 1.2)]); } ctx.stroke(); }
for (let j = 24; j >= -16; j--) { const z = (Math.round(tz / 0.38) + j * sz) * 0.38; if (z < 0.1 || z > LB - 0.1) continue; const q = P3(x, 0.04 + houle(x, z) * 1.6 + remous(x, z), z); if (!q || q[0] < -14 || q[0] > W + 14 || q[1] > H + 10) continue; FL[z < 5 || z > LB - 5 ? 2 : Math.round(z / 0.38) % 6 < 3 ? 0 : 1].push(q[0], q[1], q[2] * 0.12); }
      }
      flotteurs(FL, 1.15, 1);
    }
    function fanions(z) { const q0 = P3(-DEMI, 1.8, z), q1 = P3(DEMI, 1.8, z); if (!q0 || !q1 || q0[2] < 6) return; ctx.globalAlpha = q0[2] > 70 ? borne(1.9 - q0[2] / 80, 0.15, 1) : 1; ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); segment([-DEMI, 1.85, z], [DEMI, 1.85, z]); ctx.stroke(); for (let i = 0; i < 30; i++) { const x = -DEMI + (i + 0.5) * DEMI / 15, o = 0.07 * Math.sin(tv * 3 + i); poly([[x - 0.2, 1.85, z], [x + 0.2, 1.85, z], [x + o, 1.4, z + o]], [R, C, Y, "#3A7BD5"][i % 4]); } ctx.globalAlpha = 1; }

    /* --- Les nageurs : un corps articulé en trois dimensions, vu de dos et de dessus --- */
    const ETI = [];
    // La forme galénique d'un rival, en petit : gélule, flacon, comprimé, tube, ampoule, goutte, granules, pastille.
    function forme(r, x, y, t) {
      ctx.save(); ctx.translate(x, y); ctx.scale(t, t); ctx.lineWidth = 0.28; ctx.strokeStyle = N; ctx.fillStyle = r.a; ctx.beginPath(); const f = r.nom.split(" ")[0];
      if (f === "Gélule") ctx.roundRect(-1, -0.55, 2, 1.1, 0.55); else if (f === "Sirop") { ctx.roundRect(-0.6, -0.4, 1.2, 1.3, 0.25); ctx.rect(-0.3, -1, 0.6, 0.5); } else if (f === "Pommade") { ctx.moveTo(-0.9, -0.6); ctx.lineTo(0.6, -0.4); ctx.lineTo(1, -0.2); ctx.lineTo(1, 0.2); ctx.lineTo(0.6, 0.4); ctx.lineTo(-0.9, 0.6); ctx.closePath(); } else if (f === "Ampoule") { ctx.moveTo(0, -1.1); ctx.lineTo(0.25, -0.4); ctx.lineTo(0.5, 0); ctx.lineTo(0.5, 0.9); ctx.lineTo(-0.5, 0.9); ctx.lineTo(-0.5, 0); ctx.lineTo(-0.25, -0.4); ctx.closePath(); } else if (f === "Collyre") { ctx.moveTo(0, -1); ctx.bezierCurveTo(1, 0.2, 0.7, 0.9, 0, 0.9); ctx.bezierCurveTo(-0.7, 0.9, -1, 0.2, 0, -1); } else if (f === "Granule") { for (const [a, b] of [[-0.5, 0.35], [0.5, 0.35], [0, -0.45]]) { ctx.moveTo(a + 0.48, b); ctx.arc(a, b, 0.48, 0, 6.3); } } else ctx.arc(0, 0, 0.8, 0, 6.3);
      ctx.stroke(); ctx.fill(); ctx.fillStyle = r.b; if (f === "Gélule") { ctx.beginPath(); ctx.roundRect(0, -0.55, 1, 1.1, [0, 0.55, 0.55, 0]); ctx.fill(); } else if (f !== "Granule") ctx.fillRect(-0.45, -0.12, 0.9, 0.3); ctx.restore();
    }
    // Jamais deux étiquettes l'une sur l'autre : le rival désigné se place d'abord, les autres se décalent ou s'effacent.
    function etiquettes() {
      const P1 = []; ETI.sort((a, b) => b[3] - a[3]); for (const [r, x, y, v] of ETI) {
        const l = v ? r.nom.length * 6.9 + 28 : 18, X = v ? borne(x, l / 2 + 4, W - l / 2 - 4) : x; let Y1 = Math.max(HAUT + 12, y), ok = 0; if (X < -4 || X > W + 4) continue; for (let k = 0; k < 3 && !ok; k++) { ok = P1.every(p => Math.abs(p[0] - X) > (p[2] + l) / 2 + 2 || Math.abs(p[1] - Y1) > 18); if (!ok) Y1 -= 9; } if (!ok || Y1 < HAUT + 10) continue; P1.push([X, Y1, l]);
        ctx.fillStyle = v ? N : "rgba(38,7,109,.6)"; ctx.beginPath(); ctx.roundRect(X - l / 2, Y1 - 9, l, 18, 9); ctx.fill(); if (v) { ctx.strokeStyle = O; ctx.lineWidth = 1.6; ctx.stroke(); } forme(r, v ? X - l / 2 + 11 : X, Y1, 5.4); if (v) texte(ctx, r.nom, X + 9, Y1 + 0.5, 10.5, C);
      } ETI.length = 0;
    }
    function concurrent(r, tc, muet) {   // muet : derrière le joueur en eau libre, estompé et sans étiquette, pour le garder dégagé
      const p = rival(s, r, tc), n = s.nages[p.L], der = p.L === s.nages.length - 1, col = { bonnet: r.a, bande: r.b, maillot: r.a === C ? "#7D69B8" : r.a, v: 1.6 }, sz = sens(p.L), cap = sz > 0 ? 0 : Math.PI, x = s.lib ? xRival(s, r, p.D) : xCouloir(r.couloir), dv = s.lib ? 0 : p.L && p.d < 4 && !T.relais ? ELAN * (1 - p.d / 4) : LB - p.d < 5 ? LB - approche(LB - p.d) - p.d : 0, z = zDe(p.L, p.d + dv);
      if (p.pret) return corps(x, s.lib ? 0.3 : 0.75, s.lib ? -0.5 : -0.45, 0, debout(s.phase === "marques"), col, 1);
      if (p.fini) { if (s.lib) return; return corps(x, houle(x, z) - 0.16, zDe(p.L, LB - 0.7), cap, pose("debout0", 0, 0, tv + r.i), col, 1); }
      const temps0 = tc + r.i * 0.37, sous = !s.lib && p.d < 6.5, y = sous ? -0.7 * Math.sin(Math.PI * borne((p.d + 1) / 7.5, 0, 1)) - 0.02 : houle(x, z), q = P3(x, 0, z); if (!q) return; const voile2 = PR ? 1 : borne((462 - q[1]) / 80, 0, 1); if (voile2 <= (trame ? 0.25 : 0.02)) return; ctx.save(); ctx.globalAlpha *= voile2;   // derrière vous, il s'efface avant d'arriver sous les commandes
      const T1 = n === "brasse" ? 1.35 : n === "papillon" ? 1.2 : n === "dos" ? 0.85 : 0.72, u = temps0 / T1, ph = u % 1, dm = LB - p.d; let po;
      if (sous) po = pose("coulee", 0, 0, temps0, { dos: n === "dos" }); else if (!s.lib && !der && !T.relais && dm < 0.9) po = pose(n === "crawl" || n === "dos" ? "culbute" : "mains", 0.62 * (1 - dm / 0.9), 0, temps0); else if (!s.lib && dm < 0.5) po = pose("touche", 0, 0, temps0, { deux: n === "brasse" || n === "papillon", dos: n === "dos" }); else if (n === "brasse") po = pose(n, ph < 0.43 ? ph / 0.43 : 1 + (ph - 0.43) / 0.57, 0, temps0); else if (n === "papillon") po = pose(n, ph < 0.32 ? ph / 0.32 : 1 + (ph - 0.32) / 0.68, 0, temps0, { tete: Math.floor(u) % 2 }); else po = pose(n, ph, Math.floor(u) % 2, temps0, { tete: n === "crawl" && Math.floor(u) % 3 === 0 && ph > 0.2 && ph < 0.8 });
      const pres = q[2] > (trame ? 60 : 30) && !muet; if (!sous) { if (q[2] > (trame ? 30 : 13)) sillage(x, z, cap, 1.4); if (pres) ecume(x, z, cap, 1.5, 0.8); else { const a = P3(x, 0.05, z - sz * 2.4); if (a) { ctx.fillStyle = "rgba(" + MOUSSE + ",.8)"; ctx.beginPath(); for (let i = 0; i < 4; i++) { const X = a[0] + (i - 1.5) * a[2] * 0.16, r1 = a[2] * (0.07 + 0.05 * Math.abs(Math.sin(tv * 11 + i * 2 + r.i))); ctx.moveTo(X + r1, a[1]); ctx.arc(X, a[1], r1, 0, 6.3); } ctx.fill(); } } } corps(x, y, z, cap, po, col, pres); ctx.restore();
      if (!muet && q[2] > 9 && (PR || q[1] < 395)) ETI.push([r, q[0], q[1] - q[2] * 0.85 - (r.vise ? 12 : 8), r === s.vise]);
    }
    // À la poussée, les pieds sont au mur : le corps est dessiné en avant du point de course ; à l'approche, un peu en retrait.
    const elance = () => { if (s.lib || /fiche|marques|vol/.test(s.phase)) return 0; const sz = sens(s.L), dm = LB - Math.min(LB, s.d); if (s.phase === "virage" && !s.cul.choc) { const u = 1 - s.minuteur / s.cul.duree; return sz * (dm - mel(approche(LB - s.cul.d0), ELAN, doux(u))); } if (s.L && !T.relais && s.d < 4) return sz * ELAN * (1 - s.d / 4); return dm < 5 ? sz * (dm - (s.phase === "fin" && tv - tFin > 0.45 ? (PR || sz > 0 ? 0.75 : 1.7) : approche(dm))) : 0; };
    let tFin = 0, POSE = null, yAff = 0, MAINS = null; const VIRE = { crawl: 1, dos: 1 };
    // La couleur de l'élan : une par palier de la série.
    const teinteMult = () => s.pal ? PALIERS[s.pal].c : null, rvb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(); let batt = 0;
    function joueur(z, dt) {
      const x = s.lib ? s.x : XJ, n = nage(s), b = bonnet(), sz = sens(s.L), cap0 = sz > 0 ? 0 : Math.PI, col = { bonnet: b[0], bande: b[1], maillot: O, logo: 1, v: s.phase === "nage" ? s.v : 0.4 }; let po, y = houle(x, z) + (calme || s.phase !== "nage" ? 0 : 0.1 * s.elan), cap = cap0, k = 24; z += elance(); batt += dt * (1 + (calme ? 0 : 0.3 * s.pal));
      if (s.phase === "fiche" || s.phase === "marques") { POSE = null; yAff = 0; return corps(x, s.lib ? 0.3 : 0.75, -0.45, 0, debout(s.phase === "marques"), col, 1); }
      if (s.phase === "vol") { const u = 1 - s.minuteur / REG.vol; POSE = null; yAff = -0.2; return corps(x, 0.95 * (1 - u) + 1.7 * u * (1 - u) - 0.15 * u, z, cap, pose("plonge", u, 0, tv), col, 1); }
      const nv = { pile: s.pile && s.q >= 1, rate: s.q < 0.6 && !s.premier, fat: borne((42 - s.o2) / 42, 0, 1), tete: s.tete, dos: n === "dos", deux: n === "brasse" || n === "papillon" };
      if (s.phase === "coulee") { y = -0.8; po = pose("coulee", 0, 0, tv, nv); k = 30; }
      else if (s.phase === "virage" && !s.cul.choc) { const u = 1 - s.minuteur / s.cul.duree, sv = s.nages[s.L + 1]; if (calme) { po = pose("coulee", 0, 0, tv); if (u > 0.5) cap += Math.PI; y = -0.5; } else if (VIRE[n]) { po = pose("culbute", u, 0, tv); if (n === "dos") po.vr = Math.PI * (1 - doux(u / 0.2)) + (sv === "dos" ? 0 : po.vr); else if (sv === "dos") po.vr = 0; z += sz * 1.13 * po.tour; y = -0.3 - 0.5 * doux((u - 0.5) * 2); } else { po = pose("mains", u, 0, tv); cap += Math.PI * doux((u - 0.2) / 0.6) * -sz; y = -0.75 * doux((u - 0.55) / 0.45); } k = 30; }
      else if (s.phase === "tasse" || s.phase === "virage") { po = pose("debout0", s.phase === "tasse" ? 2 : 0, 0, tv); y -= 0.16; k = 10; }
      else if (s.phase === "fin" && tv - tFin > 0.45) { po = pose("debout0", s.reussi ? 1 : 0, 0, tv); y -= 0.16; k = 9; if (s.reussi) cap += sz * 1.1; }
      else if (s.phase === "allonge" || s.phase === "attente" || s.phase === "fin") po = pose("touche", 0, 0, tv, nv);
      else if (n === "brasse") po = pose(n, s.charge !== null ? Math.min(1, s.charge / (NAGES.brasse.T * cadence(s))) : s.premier ? 2 : 1 + Math.min(1, s.c / (NAGES.brasse.G * cadence(s))), 0, batt, nv);
      else if (n === "papillon") { const g = NAGES.papillon, ca = cadence(s); po = pose(n, s.premier ? 2 : s.temps === 1 ? Math.min(1, s.c / (g.Ts * ca)) : 1 + Math.min(1, s.c / (g.T * ca)), 0, batt, nv); }
      else if (n === "dos") { const u = (s.phi / Math.PI + 0.5) % 2; nv.rate = s.suivi < 0.5; po = pose(n, u % 1, Math.floor(u), batt, nv); }
      else if (n === "libre") { const u = s.c / 0.62; po = pose(n, u % 1, Math.floor(u) % 2, batt, { tete: Math.floor(u) % 4 === 3, fat: nv.fat }); cap += borne(s.vx * 0.42, -0.6, 0.6); }
      else po = pose(n, s.premier ? 1 : Math.min(1, s.c / (NAGES.crawl.T * cadence(s))), !PR && sz < 0 ? 1 - s.cote : s.cote, batt, nv);
      // D'un geste à l'autre, le corps passe sans à-coup.
      POSE = fondre(POSE, po, 1 - Math.exp(-k * dt)); yAff += (y - yAff) * (1 - Math.exp(-9 * dt)); const surfN = s.phase === "nage";
      if (surfN) { if (!PR) sillage(x, z, cap, vit(s) * (0.7 + (calme ? 0 : 0.24 * s.pal)), teinteMult()); ecume(x, z, cap, vit(s) * (0.85 + (calme ? 0 : 0.22 * s.pal)), PR ? 0 : 1); }
      const j = corps(x, surfN ? y : yAff, z, cap, POSE, col, 1); if (j && !calme) gerbes(j, x, z, sz);
    }
    // Les gerbes et les bulles naissent là où la main entre, où la paume pousse, où les pieds battent.
    const bulles = []; let bulT = 0;
    function gerbes(j, x, z, sz) {
      const M1 = MAINS; MAINS = j; if (!M1) return; const naisse = (m, k) => { if (bulles.length < 90) bulles.push({ x: m[0] + (Math.random() - 0.5) * 0.12, y: m[1], z: m[2] + (Math.random() - 0.5) * 0.16, r: (0.015 + Math.random() * 0.035) * k, n: tv, t: 0.5 + Math.random() * 0.5 }); };
      if (s.phase === "nage") for (const i of [0, 1]) { const a = M1.mains[i], b = j.mains[i]; if (a[3] > 0.01 && b[3] <= 0.01) { for (let q = 0; q < (s.q >= 1 ? 4 : 7) && gouttes.length < 110; q++) gouttes.push({ x: b[0] + (Math.random() - 0.5) * 0.2, y: 0.05, z: b[2] + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 1.3, vy: 0.7 + Math.random() * 1.5, vz: sz * (0.4 + Math.random() * 1.2), r: 0.018 + Math.random() * 0.03 }); for (let q = 0; q < 5; q++) naisse(b, 1); } else if (b[3] < -0.03 && tv - bulT > 0.035) naisse(b, 0.9); }
      if (tv - bulT > 0.035) { bulT = tv; const p = j.pieds[Math.random() < 0.5 ? 0 : 1]; if (s.phase === "nage" && p[3] > -0.05 && gouttes.length < 100) gouttes.push({ x: p[0], y: 0.05, z: p[2], vx: (Math.random() - 0.5) * 1.1, vy: 0.8 + Math.random() * 1.6, vz: -sz * Math.random() * 1.2, r: 0.018 + Math.random() * 0.032 }); naisse(p, 1.1); if (s.phase === "coulee" || s.phase === "virage") { for (let q = 0; q < (s.L && s.d < 5 ? 4 : 1); q++) naisse(j.pieds[q % 2], 1.6); naisse(j.tete, 0.8); naisse(j.mains[0], 0.8); } }
    }
    function bullesEau() { if (!bulles.length) return; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = bulles.length - 1; i >= 0; i--) { const b = bulles[i], u = (tv - b.n) / b.t, y = b.y + 0.55 * u * u; if (u >= 1 || y > 0) { bulles.splice(i, 1); continue; } const q = P3(b.x, y, b.z); if (!q) continue; const r = Math.min(5, b.r * q[2] * (0.6 + 0.7 * u)); ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, 6.3); } ctx.fill(); ctx.stroke(); }
    const eclabousser = (x, z, n, k) => { if (calme) return; for (let i = 0; i < n && gouttes.length < 90; i++) gouttes.push({ x: x + (Math.random() - 0.5) * 0.7, y: 0.05, z: z + (Math.random() - 0.5) * 0.7, vx: (Math.random() - 0.5) * 2.6 * k, vy: (1.2 + Math.random() * 2.6) * k, vz: (Math.random() - 0.5) * 2 * k, r: 0.02 + Math.random() * 0.05 }); };
    function embruns(dt) { ctx.fillStyle = SOIR ? "rgba(255,218,176,.95)" : "rgba(255,255,255,.9)"; ctx.beginPath(); for (let i = gouttes.length - 1; i >= 0; i--) { const g = gouttes[i]; g.vy -= 9 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < 0) { gouttes.splice(i, 1); continue; } const q = P3(g.x, g.y, g.z); if (q) { const r = Math.min(5, g.r * q[2]); ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, 6.3); } } ctx.fill(); }
    // Eau libre : une bouée gonflée, avec la flèche du côté où passer ; une méduse ; l'arche d'arrivée.
    function arche() { const z = LB, q = P3(0, 0, z); if (!q || q[3] > 80) return; const g = P3(-4, 0, z), d = P3(4, 0, z), k = q[2]; if (!g || !d) return; ctx.lineCap = "round"; mirer(g[0], g[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); mirer(d[0], d[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); for (const [w, c] of [[k * 0.62 + 3, N], [k * 0.62, SOIR ? "#A8794F" : "#D9B93F"], [k * 0.36, SOIR ? "#E0A95C" : Y], [k * 0.1, SOIR ? "#FFE2A0" : "#FFF6C8"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.bezierCurveTo(g[0], g[1] - k * 5, d[0], d[1] - k * 5, d[0], d[1]); ctx.stroke(); } if (k > 9) texte(ctx, "ARRIVÉE", q[0], q[1] - k * 3.75, k * 0.5, N); }

    /* --- Les repères du geste : un cercle fixe, un anneau qui se referme dessus --- */
    function reperes(a) {
      if (clos) return; if (a.t !== "dos") return cibles(a);
      gs(ctx, "cotes", true, 334, 500, 15);
      {
        // La bulle se balance sur son niveau ; le doigt porte l'autre repère.
        const y = 500, X = v => 180 + v * 108; ctx.fillStyle = "rgba(38,7,109,.62)"; ctx.beginPath(); ctx.roundRect(48, y - 17, 264, 34, 17); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(179, y - 11, 2, 22);
        const ok = s.suivi > 0.95, tol = 0.27 * s.D * 108; ctx.fillStyle = ok ? "rgba(92,240,160,.4)" : "rgba(143,199,232,.3)"; ctx.beginPath(); ctx.roundRect(X(a.bulle) - tol - 8, y - 14, tol * 2 + 16, 28, 14); ctx.fill(); ctx.fillStyle = ok ? "#5CF0A0" : B; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(a.bulle), y, 12, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(X(a.bulle) - 4, y - 4, 3.4, 0, 6.3); ctx.fill();
        const f = X(borne(s.doigt, -1.15, 1.15)); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(f, y + 12); ctx.lineTo(f - 9, y + 27); ctx.lineTo(f + 9, y + 27); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    // Vue de côté : les cibles sont en bas, sous les pouces ; le même anneau s'y referme.
    const appuis = [-9, -9];
    function cibles(a) {
      const cible = (x, y, r, on, b) => {
        const u = on ? a.dans / a.sur : 1, pres = on && Math.abs(a.dans) < REG.fen * s.D * (a.t === "coulee" || a.t === "mur" ? 1.8 : 1), bas = tv - b < 0.16; ctx.globalAlpha = on ? 1 : 0.5; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y + 5, r + 3, 0, 6.3); ctx.fill();
        const g = ctx.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, pres ? "#C9FFE2" : bas ? "#FFF3BE" : "#FFFFFF"); g.addColorStop(1, pres ? "#2FC987" : bas ? "#E0B93A" : "#B9A6F0"); ctx.fillStyle = g; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y + (bas ? 4 : 0), r, 0, 6.3); ctx.fill(); ctx.stroke();
        if (a.t === "tenir" && on) { const v = 1 - u; ctx.fillStyle = pres ? "rgba(47,201,135,.75)" : a.dans < 0 ? "rgba(216,64,43,.6)" : "rgba(236,213,103,.95)"; ctx.beginPath(); ctx.arc(x, y, r * borne(v, 0, 1.25), 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); }
        else if (on) { const R1 = r + borne(u, -0.3, 1) * 26; for (const [w, c] of [[8, "rgba(38,7,109,.6)"], [5, pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, Math.max(4, R1), 0, 6.3); ctx.stroke(); } }
        ctx.globalAlpha = 1;
      }, y = YC, chevron = (x, c) => { ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - c * 5, y - 10); ctx.lineTo(x + c * 6, y); ctx.lineTo(x - c * 5, y + 10); ctx.stroke(); };
      if (a.t === "crawl") { for (const c of [0, 1]) if (c !== a.cote) { cible(c ? 304 : 56, y, 30, 0, appuis[c]); chevron(c ? 304 : 56, c ? 1 : -1); } cible(a.cote ? 304 : 56, y, 30, 1, appuis[a.cote]); chevron(a.cote ? 304 : 56, a.cote ? 1 : -1); return; }
      if (a.t === "tenir") return cible(180, y, 44, 1, -9);
      if (!/glisse|papillon|coulee|mur|relais/.test(a.t)) return; cible(180, y, 32, 1, Math.max(appuis[0], appuis[1]));
      if (a.t === "papillon") for (let i = 0; i < 2; i++) { const on = a.temps === i; ctx.fillStyle = on ? Y : "rgba(255,251,242,.5)"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(i ? 296 : 64, y, on ? 15 : 10, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i + 1), i ? 296 : 64, y + 1, on ? 17 : 11, N); }
      else if (a.t !== "glisse") texte(ctx, a.t === "coulee" ? "HAUT" : a.t === "relais" ? "PASSE" : s.L === s.nages.length - 1 ? "TOUCHE" : "VIRE", 180, y + 1, a.t === "coulee" ? 14 : 12, N);
    }
    // Tôt ou tard, dit à chaque geste, du côté de la cible : une flèche vers l'arrière ou vers l'avant, une coche quand c'est pile.
    let signe = null; const signer = x => { if (s.ecart || s.pile) signe = { n: tv, q: s.q, e: s.ecart, pile: s.pile && s.q >= 1, x }; };
    function signes() {
      if (!signe || clos) return; const u = (tv - signe.n) / 0.55; if (u >= 1) return; const { e, q, pile } = signe, bon = q >= 1, x = borne(signe.x, 42, W - 42), y = YC + 47, c = bon ? "#5CF0A0" : q >= 0.6 ? "#FFA53C" : "#FF7A5C", t = pile ? "pile" : e < 0 ? "tôt" : "tard", l = 56; ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - l / 2, y - 10, l, 20, 10); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 1.6; ctx.stroke(); texte(ctx, t, x + (pile ? 7 : e < 0 ? 7 : -7), y + 0.5, 13, c);
      ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (pile) { ctx.moveTo(x - 21, y); ctx.lineTo(x - 17, y + 4); ctx.lineTo(x - 11, y - 4); } else { const d = e < 0 ? -1 : 1, X = x + d * 17; ctx.moveTo(X - d * 3, y - 4.5); ctx.lineTo(X + d * 2.5, y); ctx.lineTo(X - d * 3, y + 4.5); } ctx.stroke(); ctx.restore();
    }
    // La ligne verte de qualification : elle avance sur l'eau au rythme du temps à battre.
    function ligneVerte() { if (T.k || s.lib || s.tc <= 0) return; const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)); if (p.fini) return; const z = zDe(p.L, p.d); poly([[-DEMI, 0.03, z - 0.09], [DEMI, 0.03, z - 0.09], [DEMI, 0.03, z + 0.09], [-DEMI, 0.03, z + 0.09]], "rgba(92,240,160,.85)"); }

    /* --- Le tableau : place, temps, parcours, souffle --- */
    const chrono = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return (m ? m + ":" : "") + String(Math.floor(t % 60)).padStart(m ? 2 : 1, "0") + "," + Math.floor(t * 10 % 10); }, duree = t => t < 60 ? chrono(t) + " s" : Math.floor(t / 60) + " min " + chrono(t % 60) + " s";
    const HAUT = 68, YC = 500;
    // Le radar : toute la course en une bande, ses murs, les nageurs, et la ligne verte du temps à battre.
    function radar() {
      const x0 = 16, l = W - 32, y = 57, X = D => x0 + l * borne(D / s.total, 0, 1), tc = part0() ? moment(s) : 0; ctx.fillStyle = "#1B0552"; ctx.fillRect(0, 46, W, 22); ctx.fillStyle = "rgba(143,199,232,.35)"; ctx.beginPath(); ctx.roundRect(x0, y - 3, l, 6, 3); ctx.fill(); ctx.fillStyle = teinteMult() || Y; ctx.beginPath(); ctx.roundRect(x0, y - 3, Math.max(6, X(fait(s)) - x0), 6, 3); ctx.fill();
      ctx.fillStyle = C; for (let i = 0; i <= s.nages.length; i++) ctx.fillRect(X(i * LB) - 1, y - 7, 2, 14); if (s.lib) { ctx.fillStyle = O; for (const b of s.bouees) if (!b.etat) { ctx.beginPath(); ctx.arc(X(b.z), y, 2, 0, 6.3); ctx.fill(); } }
      if (!T.k) { const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, tc); ctx.fillStyle = "#5CF0A0"; ctx.fillRect(X(p.D) - 1.5, y - 9, 3, 18); } if (MIEUX && tc) { ctx.strokeStyle = "#CFE6FF"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X(ombreD(tc)[0]), y, 4.5, 0, 6.3); ctx.stroke(); }
      for (const r of s.riv) if (r !== s.vise) forme(r, X(rival(s, r, tc).D), y, 4.4); ctx.fillStyle = O; const v = X(rival(s, s.vise, tc).D); ctx.beginPath(); ctx.arc(v, y, 8, 0, 6.3); ctx.fill(); forme(s.vise, v, y, 5); const m = X(fait(s)); ctx.fillStyle = Y; ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.moveTo(m - 2, y - 3.2); ctx.lineTo(m + 3.4, y); ctx.lineTo(m - 2, y + 3.2); ctx.fill();
    }
    const part0 = () => s.phase !== "fiche" && (s.phase !== "marques" || s.parti);
    // Votre meilleur passage sur cet appareil : rangé par joueur et par niveau, comme au circuit de la seringue. Une silhouette pâle le nage à côté de vous.
    const CLT = (() => { const k = "pm-natation-temps-2"; try { return window.PharmacoAcces && PharmacoAcces.cle ? PharmacoAcces.cle(k) : k; } catch (e) { return k; } })(), lireT = () => { try { return JSON.parse(localStorage.getItem(CLT)) || {}; } catch (e) { return {}; } }, valide = L => Array.isArray(L) && L.length > 3 && L.every(p => Array.isArray(p) && p.every(Number.isFinite)) ? L : null, MIEUX = valide(lireT()[s.n]), PASSE = [];
    const ombreD = t => { let a = [0, 0, 0]; for (const b of MIEUX) { if (b[1] >= t) { const u = (t - a[1]) / Math.max(0.01, b[1] - a[1]); return [mel(a[0], b[0], u), 0, mel(a[2] || 0, b[2] || 0, u)]; } a = b; } return [s.total, 0, 0]; };
    const noter = () => { const f = fait(s); if (!PASSE.length || f - PASSE[PASSE.length - 1][0] >= s.total / 60) PASSE.push([+f.toFixed(1), +moment(s).toFixed(2), +s.x.toFixed(2)]); };
    const garderT = () => { if (!s.arrivee || MIEUX && s.tA >= MIEUX[MIEUX.length - 1][1]) return; PASSE.push([s.total, +s.tA.toFixed(2), +s.x.toFixed(2)]); try { const M = lireT(); M[s.n] = PASSE; localStorage.setItem(CLT, JSON.stringify(M)); } catch (e) { } };
    function ombre() {
      if (!MIEUX || !part0() || clos) return; const [D] = ombreD(moment(s)), xl = ombreD(moment(s))[2]; if (D >= s.total - 0.1 || D < 3) return; const L = Math.min(s.nages.length - 1, Math.floor(D / LB)), d = D - L * LB, z = zDe(L, d + (L && d < 4 ? ELAN * (1 - d / 4) : 0)), x = s.lib ? xl : XJ; if (Math.abs(z - tz) > 9 || Math.abs(D - fait(s)) < 0.35) return; const n = s.nages[L], u = tv / (n === "brasse" ? 1.35 : n === "papillon" ? 1.2 : 0.8), ph = u % 1, sous = !s.lib && d < 5, po = sous ? pose("coulee", 0, 0, tv, { dos: n === "dos" }) : n === "brasse" || n === "papillon" ? pose(n, ph * 2, 0, tv) : pose(n, ph, Math.floor(u) % 2, tv);
      ctx.save(); ctx.globalAlpha = 0.34; const p = "#CFE6FF"; corps(x, sous ? -0.7 : houle(x, z), z, sens(L) > 0 ? 0 : Math.PI, po, { bonnet: p, bande: p, maillot: "#9CC6F0", v: 1 }, 0); ctx.restore();
    }
    function tableau() {
      // Trois choses : la place, le chrono, la marque à battre.
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, 46); radar(); const pc = place(s), part = s.phase !== "fiche" && s.phase !== "marques", bon = T.k ? pc <= T.k : part && fait(s) >= rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)).D, titre = (t, x, al) => texte(ctx, t, x, 37, 9.5, "rgba(255,251,242,.75)", al), pl0 = part ? rang(pc) : "Prêt";
      texte(ctx, pl0, 12, 18, 23, part ? (bon ? "#5CF0A0" : "#FFB059") : Y, "left"); titre(part ? "sur " + (s.riv.length + 1) + (bon ? ", ça passe" : ", trop loin") : "au départ", 12, "left");
      texte(ctx, chrono(moment(s)), W / 2, 18, 23, s.penal ? "#FFB59E" : C); titre(s.penal ? "dont " + virgule(s.penal, 1) + " s de pénalité" : "chrono", W / 2);
      texte(ctx, T.k ? rang(T.k) : virgule(T.tq, 1) + " s", W - 12, 18, 23, Y, "right"); titre(T.k ? "place à tenir" : "à battre", W - 12, "right");
    }
    // Le souffle et le rythme : deux arcs discrets autour du nageur. Trois couleurs, trois crans, et une forme au bout :
    // rond plein (vert, tout va bien), carré (orange, moyen), triangle (rouge, on perd de la vitesse).
    function jauges() {
      if (!/nage|coulee|tasse|virage|attente/.test(s.phase)) return; const cx = 180, cy = YC, R1 = 71, ouv = 0.86;
      for (const [c, u, moyen] of [[-1, s.o2 / 100, 0.6], [1, s.lib ? vit(s) / 2.7 : s.rythme, s.lib ? 0.75 : 0.6]]) {
        const v = borne(u, 0, 1), niv = v < 0.35 ? 0 : v < moyen ? 1 : 2, col = ["#FF5A3C", "#FFA53C", "#5CF0A0"][niv], an = w => c > 0 ? ouv - 2 * ouv * w : Math.PI - ouv + 2 * ouv * w, arc = (a, b, l, k) => { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(cx, cy, R1, an(a), an(b), c > 0); ctx.stroke(); };
        ctx.lineCap = "round"; arc(0, 1, 9, "rgba(38,7,109,.5)"); arc(0, 1, 5, "rgba(255,251,242,.28)"); if (v > 0.02) arc(0, v, 6, col); ctx.fillStyle = N; for (const w of [0.35, moyen]) { const a = an(w); ctx.save(); ctx.translate(cx + Math.cos(a) * R1, cy + Math.sin(a) * R1); ctx.rotate(a); ctx.fillRect(-5, -1, 10, 2); ctx.restore(); }
        const a = an(Math.max(0.02, v)), X = cx + Math.cos(a) * R1, Y1 = cy + Math.sin(a) * R1, k = niv ? 6 : 8 + (calme ? 0 : 1.2 * Math.sin(tv * 9)); ctx.fillStyle = col; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); if (niv === 2) ctx.arc(X, Y1, k, 0, 6.3); else if (niv === 1) ctx.rect(X - k * 0.85, Y1 - k * 0.85, k * 1.7, k * 1.7); else { ctx.moveTo(X, Y1 - k); ctx.lineTo(X + k, Y1 + k * 0.8); ctx.lineTo(X - k, Y1 + k * 0.8); ctx.closePath(); } ctx.fill(); ctx.stroke();
        // Au pied de chaque arc, son signe : le souffle à gauche, le rythme (ou l'allure en eau libre) à droite.
        const b = an(-0.14); picto(ctx, c < 0 ? "souffle" : s.lib ? "vitesse" : "rythme", cx + Math.cos(b) * R1, cy + Math.sin(b) * R1, 12, C, { fond: true, vif: niv < 2 });
      }
    }
    function pastille(t, y, px, fond, coul) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 16, ctx.measureText(t).width + 24); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, 180, y + 1, px, coul); }
    const plier = (t, max) => { const L = [""]; for (const m of t.split(" ")) { if ((L[L.length - 1] + " " + m).trim().length > max) L.push(""); L[L.length - 1] = (L[L.length - 1] + " " + m).trim(); } return L; };
    // Le rival à battre, présenté sur le plot.
    function presenter() { const r = s.vise, y = 152; ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(62, y - 20, 236, 42, 14); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke(); forme(r, 84, y + 1, 11); texte(ctx, "À battre : " + r.nom, 106, y - 7, 14, Y, "left"); texte(ctx, r.car, 106, y + 10, 11, C, "left"); }
    function fiche() {
      // Avant chaque course : une phrase par nage, avec son geste montré en petit. Au tout premier niveau, le déroulé de la course en plus.
      const U = s.nages.filter((x, i, L) => L.indexOf(x) === i), G1 = tactile ? 0 : 1, un = U.length === 1, premiere = !!opt.fiche, y0 = 74, L = un ? plier(GESTES[U[0]][G1], 38) : [];
      const haut = un ? 144 + L.length * 18 + plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).length * 16 + (premiere ? 84 : 0) : 78 + U.length * 52 + (T.relais ? 20 : T.hasard ? 14 : 0); ctx.fillStyle = "rgba(38,7,109,.93)"; ctx.beginPath(); ctx.roundRect(16, y0, 328, haut, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 24;
      texte(ctx, un ? "Le geste : " + NAGES[U[0]].nom : T.relais ? "Quatre nageurs, quatre gestes" : T.hasard ? "L'ordre du jour" : "Quatre nages, quatre gestes", 180, y, 18, Y); y += 24;
      if (un) { for (const t of L) { texte(ctx, t, 180, y, 14, C); y += 18; } demo(U[0], 180, y + 26, 1); y += 64; plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).forEach(t => { texte(ctx, t, 180, y, 12, P); y += 16; }); if (premiere) { y += 6; ["Au bip : touchez pour plonger.", "Sous l'eau : touchez quand l'anneau se referme.", "Au mur : pareil, pour virer puis pour toucher.", "3, 6 puis 10 verts de suite : on accélère !"].forEach(t => { texte(ctx, t, 180, y, 12.5, C); y += 18; }); } }
      else {
        if (T.hasard) { texte(ctx, "Six longueurs tirées au sort : ouvrez l'œil à chaque mur.", 180, y - 2, 11, P); y += 14; }
        for (const n of T.hasard ? U : s.nages) { ctx.fillStyle = "rgba(255,251,242,.09)"; ctx.beginPath(); ctx.roundRect(26, y - 12, 308, 47, 10); ctx.fill(); demo(n, 66, y + 12, 0.62); texte(ctx, NAGES[n].nom, 110, y, 13, Y, "left"); plier(GESTES[n][G1], 38).slice(0, 2).forEach((t, i) => texte(ctx, t, 110, y + 14 + i * 12, 10.5, C, "left")); y += 52; }
        if (T.relais) { texte(ctx, "Au mur : touchez quand la main touche, jamais avant.", 180, y, 11.5, P); y += 20; }
      }
      const yb = y0 + haut - 22, k = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, yb); ctx.scale(k, k); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(-112, -14, 224, 28, 14); ctx.fill(); texte(ctx, tactile ? "Touchez : à vos marques" : "Clic ou Espace : à vos marques", 0, 1, 13, N); ctx.restore();
    }
    // Le geste en petit : la main, l'anneau et le rythme, en boucle.
    function demo(n, x, y, k) {
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k); const main = (a, b, bas) => { ctx.fillStyle = "rgba(38,7,109,.4)"; ctx.beginPath(); ctx.arc(a, b, bas ? 13 : 16, 0, 6.3); ctx.fill(); ctx.fillStyle = bas ? Y : C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, bas ? 9 : 11, 0, 6.3); ctx.fill(); ctx.stroke(); }, cercle = (a, b, r, c) => { ctx.strokeStyle = c; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(a, b, Math.max(0.5, r), 0, 6.3); ctx.stroke(); }, fl = (a, b, c, d) => { ctx.strokeStyle = B; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
      if (n === "crawl") { const u = tv / 0.8 % 2, c = u < 1 ? -1 : 1, v = u % 1; for (const g of [-1, 1]) cercle(g * 34, 0, 15, "rgba(255,251,242,.6)"); cercle(c * 34, 0, 15 + 15 * (1 - v), Y); if (v > 0.8) main(c * 34, 0, 1); }
      else if (n === "brasse") { const v = tv / 1.7 % 1, t = v < 0.45; cercle(0, 0, 24, t && v > 0.38 ? "#5CF0A0" : C); if (t) { cercle(0, 0, 24 * v / 0.45, v > 0.38 ? "#5CF0A0" : Y); main(0, 0, 1); } else { main(26, -12, 0); fl(-46, 6, -46 - 14 * (v - 0.45) * 2, 6); } }
      else if (n === "papillon") { const v = tv % 1.35, on = v < 0.16 ? 1 : v > 0.38 && v < 0.54 ? 2 : 0; for (let i = 1; i < 3; i++) { ctx.fillStyle = on === i ? Y : "rgba(255,251,242,.4)"; ctx.beginPath(); ctx.arc(-52 + i * 22, 0, on === i ? 10 : 7, 0, 6.3); ctx.fill(); } fl(22, 0, 50, 0); if (on) main(-52 + on * 22, 2, 1); }
      else if (n === "dos") { const v = Math.sin(tv * 3.2); ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-62, -12, 124, 24, 12); ctx.stroke(); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(v * 48, 0, 9, 0, 6.3); ctx.fill(); main(v * 48, 16, 1); }
      else { const a = Math.sin(tv * 1.6), b = Math.cos(tv * 1.1); ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-50, -26, 100, 52, 10); ctx.stroke(); fl(0, 20, a * 34, b * 16); main(a * 34, b * 16, 1); }
      ctx.restore();
    }

    // La série, sous le nageur : le compte des gestes verts dans son anneau (qui se remplit jusqu'au palier suivant), le nom du palier et la vitesse, le multiplicateur.
    // Tout prend la couleur du palier ; au souffle rouge, le multiplicateur est barré et vaut moitié moins. Dessous, les gestes pile au centre qui préparent la vague.
    let multT = -9, multS = 1, vAff = 0;
    function multiplicateur() {
      if (!/nage|coulee|tasse|virage|attente|vol/.test(s.phase)) return; const v = effectif(s), rouge = v < s.mult, p = s.pal, P0 = PALIERS[p], u = borne((tv - multT) / 0.4, 0, 1), lib = s.lib, k = (lib ? 0.95 : 0.88 + 0.05 * p) * (calme ? 1 : 1 + 0.28 * (1 - u) * multS), cx = PR || lib ? 180 : 244, cy = lib ? YC : PR ? YC - 84 : YC - 92, l = 100, t = "x" + String(v).replace(".", ",");
      ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); if (lib) ctx.translate(0, 0);
      if (!lib) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-l - 3, -21, 2 * l + 6, 44, 22); ctx.fill(); ctx.fillStyle = p ? P0.c : "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(-l, -18, 2 * l, 36, 18); ctx.fill(); }
      const xc = lib ? 0 : -l + 16, rc = lib ? 34 : 24, de = seuil(s, p), a = seuil(s, Math.min(3, p + 1)), w = p > 2 ? 1 : borne((s.combo - de) / (a - de), 0, 1); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(xc, 0, rc, 0, 6.3); ctx.fill(); if (lib && p) { ctx.fillStyle = P0.c; ctx.beginPath(); ctx.arc(xc, 0, rc - 7, 0, 6.3); ctx.fill(); } ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(xc, 0, rc - 4, 0, 6.3); ctx.stroke(); if (w > 0) { ctx.strokeStyle = PALIERS[Math.min(3, p + 1)].c; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(xc, 0, rc - 4, -1.57, -1.57 + 6.28 * w); ctx.stroke(); }
      texte(ctx, String(s.combo), xc, lib ? -6 : 1, s.combo > 99 ? 17 : 25, p ? (lib ? N : P0.c) : C); if (lib) texte(ctx, t, xc, 14, 16, rouge ? "#A3121F" : p ? N : C);
      else { const c1 = p ? N : C; texte(ctx, p ? P0.nom : "Série", 6, -6, p > 2 ? 18 : 19, c1); texte(ctx, virgule(vAff * 3.6, 1) + " km/h", 6, 10, 12.5, c1); texte(ctx, t, l - 27, 1, v % 1 ? 21 : 27, rouge ? (p ? "#A3121F" : "#FF7A5C") : c1); if (rouge) { ctx.fillStyle = "#A3121F"; ctx.fillRect(l - 46, 14, 38, 2.5); } }
      ctx.restore(); const np = NAGES[nage(s)].palier || 7; if (!lib && s.vus) for (let i = 0; i < np; i++) { const plein1 = i < s.vus, x1 = cx + (i - (np - 1) / 2) * 11, y1 = cy + 28; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x1, y1, 4.6, 0, 6.3); ctx.fill(); ctx.fillStyle = plein1 ? "#FFE28A" : "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.arc(x1, y1, plein1 ? 3.4 : 2.4, 0, 6.3); ctx.fill(); }
      if (s.or > 0) { const w1 = 66 * s.or / 4, y1 = cy - (lib ? 38 : 31); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(cx - 35, y1, 70, 8, 4); ctx.fill(); ctx.fillStyle = "#FFD65A"; ctx.beginPath(); ctx.roundRect(cx - 33, y1 + 2, Math.max(4, w1), 4, 2); ctx.fill(); }
    }

    /* --- Les commandes --- */
    const touches = {}, doigts = new Map(), yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    const suivre = e => { s.doigt = (xDe(e) - 180) / 108; s.allure = borne((520 - yDe(e)) / 210, 0, 1); };
    const presser2 = () => { if (rendre && tv - tFin > 0.7) rendre(); };   // un appui passe l'arrivée
    const presser = c => { appuis[c ? 1 : 0] = tv; appui(s, c); };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return presser2(); try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigts.set(e.pointerId, { y: yDe(e), c: xDe(e) >= 180 ? 1 : 0 }); suivre(e); presser(e.button === 2 ? 1 : xDe(e) >= 180 ? 1 : 0); };
    const bouge = e => { if (clos) return; const d = doigts.get(e.pointerId); if (e.pointerType === "mouse" || d) suivre(e); if (d && d.y - yDe(e) > 20) { monter1(s); d.y = -99; } };
    const enHaut = e => { if (!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId); if (!clos && !doigts.size) relache(s); };
    const TOUCHES = { ArrowLeft: 0, ArrowRight: 1, f: 0, j: 1, F: 0, J: 1 };
    const enfonce = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, dans = k in TOUCHES || k === " " || k === "Enter" || k === "ArrowUp" || k === "ArrowDown"; if (!dans) return; e.preventDefault(); if (clos && !e.repeat) presser2(); if (e.repeat || clos) return; touches[k] = 1;
      // Au dos et en eau libre, les flèches guident ; ailleurs elles donnent le geste.
      if (s.phase === "nage" && (s.lib || nage(s) === "dos") && k !== " " && k !== "Enter") return; if (k === "ArrowDown") return;
      presser(k in TOUCHES ? TOUCHES[k] : 1 - s.cote); if (k === "ArrowUp") monter1(s);
    };
    const leve = e => { if (!touches[e.key]) return; delete touches[e.key]; if (!clos && nage(s) !== "dos") relache(s); };
    const lache = () => { for (const k in touches) delete touches[k]; doigts.clear(); if (!clos && nage(s) !== "dos") relache(s); };
    const non = e => e.preventDefault();
    cv.addEventListener("pointerdown", enBas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", enHaut); cv.addEventListener("pointercancel", enHaut); cv.addEventListener("contextmenu", non);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { cv.removeEventListener("pointerdown", enBas); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", enHaut); cv.removeEventListener("pointercancel", enHaut); cv.removeEventListener("contextmenu", non); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function clavier(dt) {
      const g = touches.ArrowLeft || touches.f || touches.F, d = touches.ArrowRight || touches.j || touches.J; if (s.phase !== "nage" || !(s.lib || nage(s) === "dos")) return;
      if (g || d) s.doigt = borne(s.doigt + ((d ? 1 : 0) - (g ? 1 : 0)) * (s.lib ? 4 : 3.6) * dt, -1, 1); else if (s.lib && s.auClavier) s.doigt *= Math.max(0, 1 - 6 * dt); if (g || d || touches.ArrowUp || touches.ArrowDown) s.auClavier = 1; if (s.lib && (touches.ArrowUp || touches.ArrowDown)) s.allure = borne(s.allure + (touches.ArrowUp ? 1 : -1) * 1.2 * dt, 0, 1);
    }

    // Les effets de lumière : une onde dorée quand la série s'allonge, une gerbe de rayons à la qualification. Un seul éclat à la fois, rien en mouvement réduit.
    const tr = {};
    function eclats(x, z) {
      if (calme) return; if (s.serie !== serieV) { serieV = s.serie; }
      const u = (tv - onde) / 0.9, g = (tv - gloire) / 1.9, q = P3(x, 0.05, z); if (!q || u >= 1 && g >= 1) return; ctx.save(); ctx.globalCompositeOperation = "lighter";
      if (u < 1) { const r = q[2] * (0.5 + 3.4 * doux(u)), a = 1 - u; for (const [w, k] of [[16, 0.16], [6, 0.4], [2, 0.8]]) { ctx.strokeStyle = "rgba(" + rvb(teinteMult() || "#FFD678") + "," + k * a + ")"; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 0.5, 0, 0, 6.3); ctx.stroke(); } }
      if (g < 1) { const k = LI.nuit || SOIR ? 1.3 : 0.85, a = Math.sin(Math.PI * Math.min(1, g * 1.15)) , d = ctx.createRadialGradient(q[0], q[1], 8, q[0], q[1], 330); d.addColorStop(0, "rgba(255,232,160," + k * 0.3 * a + ")"); d.addColorStop(0.3, "rgba(255,196,110," + k * 0.2 * a + ")"); d.addColorStop(1, "rgba(255,180,90,0)"); ctx.fillStyle = d; ctx.fillRect(0, HAUT, W, H - HAUT); ctx.beginPath(); for (let i = 0; i < 9; i++) { const t = i * 0.698 + tv * 0.22, l = 420; ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(t - 0.09) * l, q[1] + Math.sin(t - 0.09) * l); ctx.lineTo(q[0] + Math.cos(t + 0.09) * l, q[1] + Math.sin(t + 0.09) * l); } ctx.fill(); }
      ctx.restore();
    }

    /* --- La vue de côté : le vrai bassin au-dessus, et l'eau coupée par la vitre au-dessous --- */
    const YS = 345, YF = 546, SM = 55, Xz = z => 180 + (z - tz) * SM; let avance = 0;
    const vague = x => YS + 2.2 * Math.sin(x * 0.045 + te * 2.6) + 1.3 * Math.sin(x * 0.11 - te * 3.4);
    function cordesCote() {
      const FL = [[], [], []]; for (let i = 1; i < 6; i++) { const x = (i - 3) * LARG, dx = i < 3 ? 0.76 : 0.5, n = Math.ceil((i < 3 ? 11 : 9 - i) / dx); for (let j = -n; j <= n; j++) { const k = Math.round(tz / dx) + j, z = k * dx; if (z < 0.1 || z > LB - 0.1) continue; const q = P3(x, 0.05 + houle(x, z) * 1.6 + remous(x, z), z); if (!q || q[0] < -12 || q[0] > W + 12) continue; FL[z < 5 || z > LB - 5 ? 2 : ((k % 4) + 4) % 4 < 2 ? 0 : 1].push(q[0], q[1], q[2] * 0.12); } } flotteurs(FL, 1.7, 1);
    }
    function dessous(a) {
      const g = ctx.createLinearGradient(0, YS, 0, YF); g.addColorStop(0, teinte(LI.eau[1], "#FFFFFF", 0.2)); g.addColorStop(0.3, LI.eau[1]); g.addColorStop(1, LI.creux); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, YF); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, vague(x)); ctx.lineTo(W, YF); ctx.fill();
      // La paroi d'en face : carreaux noyés, frise et logo de l'unité, projecteurs la nuit.
      const Xp = z => 180 + (z - tz) * SM * 0.55, z0 = Math.floor(tz - 8), haut = YS + 16, bas = 508; ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 17; i++) { const x = Xp(z0 + i); ctx.moveTo(x, haut); ctx.lineTo(x, bas); } for (let y = haut + 18; y < bas; y += 22) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
      for (let k = Math.floor((tz - 9) / 10); k <= (tz + 9) / 10; k++) { const x = Xp(k * 10 + 5); if (LI.nuit) lueur(ctx, Xp(k * 10), 440, 74, "120,214,255", 0.55); if (k >= 0 && k * 10 + 5 < LB && logoP.complete && logoP.naturalWidth) { ctx.globalAlpha = 0.34; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 452, 34, 0, 6.3); ctx.fill(); ctx.drawImage(logoP, x - 32, 420, 64, 64); ctx.globalAlpha = 1; } }
      // Les rais de lumière qui tombent de la surface.
      ctx.fillStyle = "rgba(" + (T.lieu === "bain" ? "255,226,160" : "255,255,255") + ",.09)"; for (let i = 0; i < 6; i++) { const X = ((i * 76 - tz * SM * 0.3 + 14 * Math.sin(te * 0.7 + i)) % 456 + 456) % 456 - 48; ctx.beginPath(); ctx.moveTo(X, YS); ctx.lineTo(X + 26 + i % 3 * 8, YS); ctx.lineTo(X - 34, YF); ctx.lineTo(X - 92, YF); ctx.fill(); }
      // Le fond carrelé qui vient vers la vitre, sa ligne noire, la lumière qui y danse, l'ombre du nageur.
      const f = ctx.createLinearGradient(0, bas, 0, YF); f.addColorStop(0, teinte(LI.creux, LI.eau[1], 0.3)); f.addColorStop(1, teinte(LI.eau[1], LI.eau[0], 0.45)); ctx.fillStyle = f; ctx.fillRect(0, bas, W, YF - bas); ctx.strokeStyle = "rgba(20,20,90,.24)"; ctx.beginPath(); for (let i = -1; i < 18; i++) { const z = z0 + i; ctx.moveTo(Xp(z), bas); ctx.lineTo(Xz(z), YF); } ctx.moveTo(0, 522); ctx.lineTo(W, 522); ctx.stroke(); const za = Math.max(1.8, tz - 6), zb = Math.min(LB - 1.8, tz + 6); ctx.fillStyle = "rgba(14,12,60,.7)"; if (zb > za) { ctx.beginPath(); ctx.moveTo(mel(Xp(za), Xz(za), 0.5), 527); ctx.lineTo(mel(Xp(zb), Xz(zb), 0.5), 527); ctx.lineTo(mel(Xp(zb), Xz(zb), 0.8), 538); ctx.lineTo(mel(Xp(za), Xz(za), 0.8), 538); ctx.fill(); }
      ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 12; i++) { const X = ((i * 41 - tz * SM * 0.8) % 480 + 480) % 480 - 60, y = 512 + i % 4 * 8; ctx.moveTo(X, y); ctx.quadraticCurveTo(X + 12, y - 4 - 2 * Math.sin(te * 3 + i), X + 26, y); } ctx.stroke();
      const xj = Xz(zDe(s.L, Math.min(LB, s.d))); ctx.fillStyle = "rgba(10,8,60,.26)"; ctx.beginPath(); ctx.ellipse(xj, 527, 70, 7, 0, 0, 6.3); ctx.fill();
      // La ligne verte du temps à battre traverse la vitre ; la zone du mur s'allume quand il approche.
      if (!T.k && s.tc > 0) { const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)); if (!p.fini) { const X = Xz(zDe(p.L, p.d)); ctx.fillStyle = "rgba(92,240,160,.75)"; ctx.fillRect(X - 2, YS, 4, YF - YS); } }
      if (a.t === "mur" || a.t === "relais") { const zm = zDe(s.L, LB), sz = sens(s.L), l = a.t === "mur" ? [0.6, 1.7] : [-0.05, 0.4], A = Xz(zm - sz * l[0]), E = Xz(zm - sz * l[1]); F3 = Xz(zm - sz * 3.8); ctx.fillStyle = "rgba(236,213,103,.2)"; ctx.fillRect(Math.min(E, F3), YS, Math.abs(E - F3), YF - YS); ctx.fillStyle = "rgba(92,240,160,.4)"; ctx.fillRect(Math.min(A, E), YS, Math.abs(E - A), YF - YS); }
    }
    // Les murs en coupe, le socle de la vitre et ses repères de distance.
    function socle() {
      const [a, b] = LI.plage; for (const [z, c] of [[0, -1], [LB, 1]]) { const X = Xz(z); if (c < 0 ? X < 0 : X > W) continue; const x0 = c < 0 ? -2 : X, l = c < 0 ? X + 2 : W - X + 2, g = ctx.createLinearGradient(0, YS - 16, 0, YF); g.addColorStop(0, amb(a)); g.addColorStop(1, teinte(amb(b), N, 0.25)); ctx.fillStyle = g; ctx.fillRect(x0, YS - 16, l, YF - YS + 16); ctx.strokeStyle = "rgba(38,7,109,.16)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 9; i++) { ctx.moveTo(X + c * i * 22, YS - 16); ctx.lineTo(X + c * i * 22, YF); } for (let y = YS + 6; y < YF; y += 22) { ctx.moveTo(x0, y); ctx.lineTo(x0 + l, y); } ctx.stroke(); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.fillRect(c < 0 ? X - 5 : X, YS - 14, 5, 62); ctx.strokeRect(c < 0 ? X - 5 : X, YS - 14, 5, 62); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X, YS - 16); ctx.lineTo(X, YF); ctx.moveTo(x0, YS - 16); ctx.lineTo(x0 + l, YS - 16); ctx.stroke(); }
      const g = ctx.createLinearGradient(0, YF, 0, H); g.addColorStop(0, teinte(amb(a), "#FFFFFF", 0.3)); g.addColorStop(0.12, amb(b)); g.addColorStop(1, teinte(amb(b), N, 0.55)); ctx.fillStyle = g; ctx.fillRect(0, YF, W, H - YF); ctx.strokeStyle = "rgba(38,7,109,.18)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = Math.floor(tz - 5); i < tz + 5; i++) { ctx.moveTo(Xz(i), YF); ctx.lineTo(Xz(i), H); } for (let y = YF + 40; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(0, YF - 1.5, W, 3);
      for (let m = Math.max(5, Math.ceil((tz - 5) / 5) * 5); m < Math.min(LB, tz + 5); m += 5) { const X = Xz(m); if (X > 92 && X < 268 || X < 20 || X > W - 20) continue; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(X - 20, YF + 5, 40, 16, 8); ctx.fill(); texte(ctx, (sens(s.L) > 0 ? LB - m : m) + " m", X, YF + 13.5, 10, Y); }
    }
    function deCote(dt, a, z) {
      loin(); eau(); bords(); mur(LB, 1); mur(0, -1); cordesCote(); ligneVerte(); for (const f of [5, LB - 5]) if (Math.abs(f - tz) < 9) fanions(f);
      const tc = s.phase === "fiche" || s.phase === "marques" && !s.parti ? 0 : moment(s); s.riv.slice().sort((p, q) => p.couloir - q.couloir).forEach(r => { const p = rival(s, r, tc); if (Math.abs(zDe(p.L, p.d) - tz) < 13) concurrent(r, tc); });
      dessous(a);
      const sz = sens(s.L), X = Xz(z), fort = s.vague > 0 && s.phase === "nage"; teinter(X, YS + 6); stries(); trainee(X, sz);
      ombre(); bullesEau(); equipier(); joueur(z, dt);
      // L'eau devant lui : un voile, la ligne de flottaison et son liseré.
      ctx.fillStyle = "rgba(" + (LI.nuit ? "20,90,190" : "40,140,200") + ",.2)"; ctx.beginPath(); ctx.moveTo(0, YF); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, vague(x)); ctx.lineTo(W, YF); ctx.fill(); for (const [w, c, d] of [[7, "rgba(255,255,255,.22)", 3], [2.6, fort ? "#FFE28A" : "#FFFFFF", 0]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx[x ? "lineTo" : "moveTo"](x, vague(x) + d); ctx.stroke(); }
      if (s.phase === "coulee" || s.phase === "virage") { ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.4; for (let i = 0; i < 10; i++) { const u = (i * 0.29 + tv * 0.9) % 1; ctx.beginPath(); ctx.arc(X + sz * (30 - i * 9) - sz * u * 34, YS + 52 - u * 48, 2 + i % 3, 0, 6.3); ctx.stroke(); } }
      embruns(dt); socle();
    }
    // L'équipier qui attend sur le plot, au relais.
    function equipier() { if (!passage(s) || s.phase !== "nage" && s.phase !== "attente" || LB - s.d > 12) return; const b = BONNETS[(s.L + 1) % 4], sz = sens(s.L); corps(XJ, 0.75, zDe(s.L, LB) + sz * 0.45, sz > 0 ? Math.PI : 0, debout(LB - s.d < 4), { bonnet: b[0], bande: b[1], maillot: O, logo: 1, pret: 1 }, 1); }

    /* --- L'arcade : ce qui saute aux yeux, dans les deux vues --- */
    const YP = PR ? 128 : 200, YG = PR ? 196 : 150, sauts = []; const sauter = (t, c, px) => { if (sauts.length > 4) sauts.shift(); sauts.push({ t, c, px: px || 20, n: tv, k: sauts.length % 2 ? 1 : -1 }); };
    // La vitesse, toujours là : des brins d'écume posés sur l'eau du couloir, que l'on dépasse vraiment. Plus on va vite, plus ils s'étirent.
    let ouv = 0, teint = 0, teintC = "#7CF06A"; const semis = k => { const u = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return u - Math.floor(u); };
    function stries() {
      if (!/nage|coulee|allonge/.test(s.phase)) return; const sz = sens(s.L), v = vit(s), o = calme ? 0 : ouv; ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + MOUSSE + "," + (0.4 + 0.3 * o) + ")"; ctx.lineWidth = 1.7 + 1.3 * o; ctx.beginPath();
      if (PR) { const e = 0.34, l = 3 + v * (3 + 9 * o); for (let k = Math.floor((tz - 3.2) / e); k <= (tz + 3.2) / e; k++) { const X = 180 + (k * e - tz) * SM * 1.3, y = YS + 14 + semis(k) * 178; ctx.moveTo(X, y); ctx.lineTo(X - sz * l * (0.6 + semis(k + 0.5)), y); } }
      else { const e = 0.42, l = 0.07 + v * (0.07 + 0.13 * o), x0 = s.lib ? 0 : XJ, la = s.lib ? 13 : 2.2; for (let k = Math.floor((tz - 5) / e); k <= (tz + 13) / e; k++) for (let q = 0; q < (s.lib ? 4 : 2); q++) { const x = x0 + (semis(k * 3 + q * 17) - 0.5) * la, z = (k + semis(k + q * 7)) * e; segment([x, 0.03, z], [x, 0.03, z - sz * l * (0.6 + semis(k + q))]); } }
      ctx.stroke();
    }
    // Les traits de vitesse, sur les bords de l'image : plus nombreux, plus longs et plus épais à chaque palier, de sa couleur. Ils glissent, sans jamais clignoter.
    let filT = 0;
    function filets(z) {
      if (calme || ouv < 0.12 || !/nage|coulee/.test(s.phase)) return; const x0 = s.lib ? s.x : XJ, sz = sens(s.L), a = P3(x0, 0, z), b = P3(x0, 0, z + sz); if (!a || !b) return; const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n, h1 = rvb(teinteMult() || teintC), nb = Math.round(6 + 16 * ouv); ctx.lineCap = "round";
      for (let i = 0; i < nb; i++) { const u = (i * 0.37 + filT) % 1, l = (30 + i % 3 * 22) * (0.7 + 1.1 * ouv); let X, Y1; if (PR) { X = sz > 0 ? W + 70 - u * (W + 200) : u * (W + 200) - 70; Y1 = i % 2 ? HAUT + 10 + (i * 0.618 % 1) * 92 : YF - 8 - (i * 0.618 % 1) * 96; } else { const c = i % 2 ? 1 : -1; X = (c > 0 ? W - 4 : 4) - c * (i * 0.618 % 1) * (18 + 40 * ouv) - dx * 160 * (u - 0.5); Y1 = HAUT + 30 + (i * 0.414 % 1) * 440 - dy * 260 * (u - 0.5); } ctx.lineWidth = 1.6 + (i % 3) * 1.1 * ouv + 1.6 * ouv; ctx.strokeStyle = "rgba(" + (i % 3 ? h1 : "255,255,255") + "," + (0.25 + 0.5 * ouv) * Math.sin(Math.PI * u) + ")"; ctx.beginPath(); ctx.moveTo(X, Y1); ctx.lineTo(X - dx * l, Y1 - dy * l); ctx.stroke(); }
    }
    // Vue de côté : la traînée du palier derrière le nageur, et l'eau qui s'ouvre devant lui quand il est lancé.
    function trainee(X, sz) {
      if (!s.pal || s.phase !== "nage") return; const o = calme ? 0.4 : borne(ouv, 0, 1), h = rvb(teinteMult()), l = 90 + 170 * o, e = 8 + 15 * o, x0 = X - sz * 34, y0 = YS + 16, g = ctx.createLinearGradient(x0, 0, x0 - sz * l, 0); g.addColorStop(0, "rgba(" + h + ",.8)"); g.addColorStop(1, "rgba(" + h + ",0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0 - e * 0.5); for (let i = 1; i < 9; i++) ctx.lineTo(x0 - sz * l * i / 8, y0 - e * (0.5 + 0.5 * i / 8) + 2.4 * Math.sin(te * 9 - i * 1.4)); for (let i = 8; i >= 0; i--) ctx.lineTo(x0 - sz * l * i / 8, y0 + e * (0.5 + 0.9 * i / 8) + 2.4 * Math.sin(te * 9 - i * 1.4 + 1)); ctx.fill();
      if (calme) return; ctx.lineCap = "round"; for (let i = 0; i < s.pal; i++) { const R1 = 26 + i * 13, a = sz > 0 ? 0 : Math.PI; ctx.strokeStyle = "rgba(" + (i ? h : "255,255,255") + "," + (0.75 - 0.18 * i) + ")"; ctx.lineWidth = 4 - i * 0.8; ctx.beginPath(); ctx.arc(X + sz * (30 + i * 5), YS + 8, R1, a - 0.75, a + 0.95); ctx.stroke(); }
    }
    // L'eau prend la couleur du palier, en douceur.
    function teinter(X, Y1) { const c = teinteMult(); if (c) teintC = c; teint += ((c && s.phase === "nage" ? 1 : 0) - teint) * 0.06; if (teint < 0.03) return; lueur(ctx, X, Y1, 150 + 30 * s.pal, rvb(teintC), (0.24 + 0.09 * s.pal) * teint); }
    function spectacle(x, z) {
      const q = P3(x, 0.2, z); if (!q) return; const X = borne(q[0], 60, W - 60), Y0 = PR ? YS - 74 : q[1] - 66;
      for (let i = sauts.length - 1; i >= 0; i--) { const p = sauts[i], gros = p.px > 34, u = (tv - p.n) / (p.d || 0.75); if (u >= 1) { sauts.splice(i, 1); continue; } if (u < 0) continue; const k = calme ? 1 : gros ? (u < 0.14 ? 0.5 + 0.62 * doux(u / 0.14) : u < 0.24 ? 1.12 - 1.2 * (u - 0.14) : 1) : u < 0.2 ? 0.5 + u * 3.5 : 1.2 - Math.min(0.2, (u - 0.2)); ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * (gros ? 4 : 2.5)); ctx.translate(gros ? 180 : p.vol ? 180 + (calme ? 0 : 110 * u * u) : p.px > 28 ? borne(X, 104, W - 104) : X + p.k * 34, gros ? YG : p.vol ? YG + 50 - (calme ? 0 : 26 * u * u) : Y0 - (calme ? 0 : 34 * u)); if (gros && !calme) ctx.rotate(-0.05); ctx.scale(k, k); ctx.font = "800 " + p.px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = gros ? 10 : 5; ctx.strokeText(p.t, 0, 0); ctx.fillStyle = p.c; ctx.fillText(p.t, 0, 0); ctx.restore(); }
    }

    /* --- Une image --- */
    function derriere(dt, a, z, x, sz, sousV) {
      loin(); eau(); if (!s.lib) { bords(); if (Math.cos(lacet) > 0) { mur(LB, 1); } else mur(0, -1); }
      if (a.t === "mur" || a.t === "relais") { const zm = zDe(s.L, LB), sg1 = sens(s.L), l = a.t === "mur" ? [0.6, 1.7] : [0, 0.45], b = (p, q, c) => poly([[XJ - 1.1, 0.02, zm - sg1 * p], [XJ + 1.1, 0.02, zm - sg1 * p], [XJ + 1.1, 0.02, zm - sg1 * q], [XJ - 1.1, 0.02, zm - sg1 * q]], c); b(l[1], 3.8, "rgba(236,213,103,.3)"); b(l[0], l[1], "rgba(92,240,160,.55)"); }
      stries(); ligneVerte(); if (!s.lib) { const av = Math.cos(lacet) > 0; cordes(); for (const f of av ? [LB - 5, 5] : [5, LB - 5]) if ((f - tz) * (av ? 1 : -1) > 0.5) fanions(f); if (av) { if (tz < 9) mur(0, -1); } else if (tz > LB - 9) mur(LB, 1); }
      else { arche(); if (tz < 12) { boite(-9, 9, 0, 0.3, -6, -0.1, amb("#B98B5C"), amb("#8C5E36"), amb("#8C5E36")); for (let i = -12; i < 13; i++) { const x = i * 0.7; if (i % 3 === 0) poly([[x, 0.31, -6], [x + 0.7, 0.31, -6], [x + 0.7, 0.31, -0.1], [x, 0.31, -0.1]], "rgba(255,220,170,.12)"); poly([[x - 0.025, 0.31, -6], [x + 0.025, 0.31, -6], [x + 0.025, 0.31, -0.1], [x - 0.025, 0.31, -0.1]], "rgba(50,25,20,.5)"); } if (SOIR) poly([[-9, 0.32, -0.22], [9, 0.32, -0.22], [9, 0.32, -0.1], [-9, 0.32, -0.1]], "rgba(255,196,120,.8)"); } }
      // Tout ce qui flotte, du plus loin au plus près.
      const tc = s.phase === "fiche" || s.phase === "marques" && !s.parti ? 0 : moment(s), Q = s.riv.map(r => { const p = rival(s, r, tc); const der = s.lib && p.D < s.d - 0.2 && !p.pret; return [zDe(p.L, p.d) + (der ? 6 + s.d - p.D : 0), () => { ctx.globalAlpha = der ? 0.6 : 1; concurrent(r, tc, der); ctx.globalAlpha = 1; }, s.lib ? xRival(s, r, p.D) : xCouloir(r.couloir)]; }); Q.push([z, () => { const qt = P3(x, 0, z); if (qt) teinter(qt[0], qt[1]); ombre(); bullesEau(); joueur(z, dt); }, x]); if (passage(s)) Q.push([zDe(s.L, LB) + sz * 0.4, equipier, x]); if (s.lib) { s.bouees.forEach(b => Q.push([b.z, () => bouee(b), b.x])); s.meduses.forEach(m => Q.push([m.z, () => meduse(m), m.x])); }
      const sg = 1, pf = q => q[0] * cL + q[2] * sL; Q.sort((p, q) => pf(q) - pf(p)); for (const q of Q) if (sg * (q[0] - tz) < 75 && sg * (q[0] - tz) > -5) q[1](); 
      embruns(dt); if (!s.lib) for (const f of [5, LB - 5]) if (Math.abs(f - tz) < 3.4 && (f - tz) * sg <= 0.5 && !s.lib) fanions(f);
      // Sous l'eau : un voile bleu, des rais de lumière et des bulles ; à l'air : neige ou vapeur.
      if (vueK > 0.03) { ctx.fillStyle = "rgba(10,70,150," + 0.26 * vueK + ")"; ctx.fillRect(0, HAUT, W, H - HAUT); ctx.fillStyle = "rgba(255,255,255," + 0.07 * vueK + ")"; for (let i = 0; i < 4; i++) { const X = 30 + i * 100 + 12 * Math.sin(tv * 0.8 + i); ctx.beginPath(); ctx.moveTo(X, HAUT); ctx.lineTo(X + 34, HAUT); ctx.lineTo(X - 30, H); ctx.lineTo(X - 100, H); ctx.fill(); } if (!calme) for (const f of flocons) { const Y1 = H - ((tv * (60 + f[2] * 40) + f[1]) % (H - 60)); ctx.strokeStyle = "rgba(255,255,255," + 0.6 * vueK + ")"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(f[0] + 4 * Math.sin(tv * 3 + f[3]), Y1, f[2] * 1.7, 0, 6.3); ctx.stroke(); } }
      else if (LI.neige && !calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const f of flocons) { ctx.beginPath(); ctx.arc((f[0] + 12 * Math.sin(tv + f[3]) + W) % W, 58 + (f[1] + tv * 26 * f[2]) % (H - 58), f[2], 0, 6.3); ctx.fill(); } }
      // Le bain-marie fume au ras de l'eau ; la chambre froide givre les bords de l'image ; la nuit assombrit les coins.
      if (LI.vapeur && vueK < 0.5) { const b = voile("vapeur"); for (let i = 0; i < 9; i++) { const u = ((calme ? 0.45 : tv * 0.085) + i * 0.111) % 1, l = 90 + u * 120, X = (i * 97 + 30 * Math.sin(u * 4 + i * 2)) % 400 - 20; ctx.globalAlpha = 0.5 * Math.sin(Math.PI * u); ctx.drawImage(b, X - l / 2, 400 - (i % 3) * 90 - u * 170, l, l * 0.62); } ctx.globalAlpha = 1; }
      if (LI.neige) { ctx.globalAlpha = 0.72; ctx.drawImage(voile("givre"), 0, HAUT, W, H - HAUT); ctx.globalAlpha = 1; }
      if (LI.nuit) { if (!tr.v) { tr.v = ctx.createRadialGradient(180, 340, 150, 180, 340, 400); tr.v.addColorStop(0, "rgba(6,2,30,0)"); tr.v.addColorStop(1, "rgba(6,2,30,.62)"); } ctx.fillStyle = tr.v; ctx.fillRect(0, HAUT, W, H - HAUT); }
    }
    // Appareil lent : la toile est peinte avec moins de points, sans retour en arrière pendant la course ; l'image garde sa taille.
    const alleger = () => { const n = trame === 2 ? (lent > 40 ? 3 : 2) : lent > 60 ? 2 : lent > 25 ? 1 : 0; if (n > trame) { trame = n; if (n === 2) lent = 0; } if (!trame) return; const w = Math.round(cv.clientWidth * (trame > 2 ? 0.9 : trame > 1 ? 1.15 : 1.5)); if (w < 200 || cv.width <= w + 2) return; const h1 = Math.round(w * H / W); cv.width = w; cv.height = h1; ctx.setTransform(w / W, 0, 0, w / W, 0, 0); };
    function dessiner(dt) {
      alleger();
      tv += dt; te += dt * (calme ? 0.06 : 1 + 0.5 * ouv); filT += dt * (0.8 + 1.1 * ouv); vAff += (vit(s) - vAff) * Math.min(1, 2.5 * dt); lent = borne(lent + (dt > 0.045 ? 3 : dt > (trame > 1 ? 0.034 : 0.026) ? 1 : -0.25), 0, 90); const sz = sens(s.L), a = attendu(s), z = s.phase === "fiche" || s.phase === "marques" ? 0 : zDe(s.L, s.d), x = s.lib ? s.x : XJ;
      const sousV = s.phase === "coulee" ? 1 : 0, dep = s.phase === "fiche" || s.phase === "marques" ? 1 : 0; vueK += ((sousV ? 1 : dep ? -0.6 : 0) - vueK) * Math.min(1, 3 * dt); camV += (vit(s) - camV) * Math.min(1, 2 * dt); ouv += ((calme ? 0.2 * s.pal / 3 : /nage|coulee|virage/.test(s.phase) ? s.pal / 3 + (presse ? 0.12 : 0) + (s.vague > 0 ? 0.1 : 0) : 0) - ouv) * Math.min(1, 1.9 * dt); const pench = calme ? 0 : borne(ouv, 0, 1.1); lacet = LACET - (PR ? 0 : 0.13 * pench); ty = 0; avance += (sz * (PR ? -0.35 + 0.5 * ouv : s.lib ? 0.2 : 0.7 + 0.5 * ouv) - avance) * Math.min(1, (calme ? 9 : 2.6) * dt); tz = z + avance;
      if (PR) { hc = 4; bc = 4.906; tx = XJ; } else if (s.lib) { hc = 5.4; bc = 6.2 + 0.25 * borne(camV - 1.5, 0, 1.5) + 0.8 * ouv; tx = mel(tx, x, Math.min(1, 7 * dt)); } else { hc = 4.55 - 0.45 * Math.max(0, vueK) + 0.5 * ouv; bc = 5.45 + 0.2 * borne(camV - 1.5, 0, 1.5) + 1.45 * ouv; tx = XJ; }
      camera(); const co = (tv - frappe) / 0.28, tape = !calme && co >= 0 && co < 1; ctx.save(); if (tape) ctx.translate(3.5 * (1 - co) * Math.sin(co * 19), 2.5 * (1 - co) * Math.cos(co * 16));
      if (PR) { const k = 1.13 - 0.085 * borne(ouv, 0, 1); ctx.translate(180, YS); ctx.scale(k, k); ctx.rotate(-sz * 0.018 * pench); ctx.translate(-180, -YS); }
      else if (pench > 0.01) { const k = 1 + 0.06 * pench; ctx.translate(180, CY); ctx.rotate(-0.032 * pench); ctx.scale(k, k); ctx.translate(-180, -CY); }
      if (PR) deCote(dt, a, z); else derriere(dt, a, z, x, sz, sousV);
      filets(z); etiquettes(); ctx.restore(); if (tape) { ctx.fillStyle = "rgba(255,250,225," + 0.34 * (1 - co) + ")"; ctx.fillRect(0, 0, W, H); }
      if (!clos) { jauges(); multiplicateur(); reperes(a); signes(); }
      spectacle(x, z); eclats(x, z);
      tableau();
      // Le bip : trois feux, puis le vert.
      if (s.phase === "marques" || tv - bipT < 0.7) { const v = s.parti || tv - bipT < 0.7; ctx.fillStyle = "rgba(38,7,109,.85)"; ctx.beginPath(); ctx.roundRect(126, 80, 108, 40, 20); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = v ? "#5CF0A0" : s.tm > 0.35 * (i + 1) ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(150 + i * 30, 100, 10, 0, 6.3); ctx.fill(); } if (v && s.phase === "marques") texte(ctx, "BIP !", 180, 142, 30, C); if (!v) presenter(); }
      if (s.phase === "fiche") fiche();
      else if (!clos) {
        const qj = P3(x, 0.05, z + elance()), cle = NAGES[nage(s)] && nage(s) + s.L; if (s.phase === "nage" && cle !== motN) { motN = cle; motT = tv; } let t = s.phase === "marques" ? (s.parti ? "" : "Attendez…") : s.o2 < REG.o2Dur && s.phase === "nage" ? (s.lib ? "Ralentissez !" : "Respirez !") : "";
        if (!t && !tactile && s.phase === "nage" && tv - motT < 2.6) t = TOUCHE[nage(s)]; if (t && qj) mot(ctx, t, 180, YC - 134, 15, /irez !|issez !/.test(t) ? "#FF7A5C" : C, N);
        if (s.t - s.msgT < 1.1 && s.msg) pastille(s.msg, (PR ? 170 : 236) - (calme ? 0 : 6 * (s.t - s.msgT)), 15, s.msgC > 0 ? "rgba(30,120,80,.94)" : s.msgC < 0 ? "rgba(190,50,30,.94)" : "rgba(38,7,109,.86)", C);
        if (turboT && tv - turboT < 1.8) pastille("La Gélule turbo accélère !", YP, 15, R, C);
        else if (T.sprint && s.L === s.nages.length - 1 && LB - s.d < T.sprint && s.phase === "nage") pastille("Sprint !", YP, 14, Y, N);
        else if (!s.lib && s.L === s.nages.length - 1 && LB - s.d < 12 && s.phase === "nage") pastille("Derniers mètres !", YP, 13, Y, N); else if (relance(s) && s.phase === "nage") pastille("Relance !", YP, 13, O, N);
        if (!s.lib && s.phase === "virage" && s.L < s.nages.length - 1 && s.nages[s.L + 1] !== s.nages[s.L]) pastille(NAGES[s.nages[s.L + 1]].nom.toUpperCase(), YP, 19, Y, N); if (s.phase === "coulee" && s.L && (s.nages[s.L - 1] !== s.nages[s.L])) pastille(NAGES[nage(s)].nom.toUpperCase(), YP, 19, Y, N);
      } else { if (PR) ctx.translate(0, -98); ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 176, 280, 100, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (s.place === 1 && T.k ? "Victoire !" : "Qualifié !") : s.arrivee ? "Éliminé" : "Hors délai", 180, 207, 27, s.reussi ? "#5CF0A0" : Y); texte(ctx, (s.arrivee ? rang(s.place) + ", " : "") + duree(s.tA) + (T.k ? "" : " pour " + duree(T.tq)), 180, 238, 16, C); const e = s.tA - s.cible; texte(ctx, s.arrivee ? (e <= 0 ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") : fait(s).toFixed(0) + " m nagés sur " + s.total, 180, 260, 12, P); if (PR) ctx.translate(0, 98); }
    }
    const TOUCHE = { crawl: "Flèches gauche, droite", brasse: "Espace : tenir, lâcher", dos: "Flèches : la bulle", papillon: "Espace, Espace", libre: "Souris ou flèches" }; let motN = "", motT = -9, reste = 999;
    let presse = false, turboT = 0; const son = (n, force, cote) => { if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(n, { combo: s.serie, force: borne(force, 0, 1), cote: cote || 0 }); };
    let placeV = 0, photo = false;   // arrivée serrée : un court ralenti, une fois la touche donnée
    const arret = boucle(dt => {
      if (!clos) {
        clavier(dt); const rs = s.total - fait(s); for (const m of [50, 25, 10]) if (reste > m && rs <= m && !presse) sauter(m + " m", C, 22); reste = rs; photo = !calme && s.phase === "allonge" && T.k && Math.abs(s.cible - moment(s) - (LB - s.d) / Math.max(1, s.v)) < 0.7; pas(s, photo ? dt * 0.35 : dt); const x = s.lib ? s.x : XJ, z = zDe(s.L, Math.min(LB, s.d));
        if (s.phase === "nage" && s.tc > 4) { const pc = place(s); if (pc < placeV) sauter(rang(pc) + " !", "#FFFBF2", 26); placeV = pc; } noter(); const co1 = nage(s) === "crawl" ? (s.cote ? 1 : -1) : 0;
        for (const e of s.evt.splice(0)) {
          if (e === "bip") { bipT = tv; vib("tic"); son("bip", 0.6); }
          else if (e === "plonge") { son(T.relais && s.L ? "relais" : "depart", s.msgC > 0 ? 1 : 0.5); if (s.msgC > 0) { frappe = tv; vib("coup"); } }
          else if (e === "faux" || e === "tasse") { vib("rate"); son("rate", 1); eclabousser(x, z, 10, 1); }
          else if (e === "coup" || e === "petit") { signer(nage(s) === "crawl" ? (s.cote ? 304 : 56) : 180); son("bras", s.q, co1); if (s.q >= 1) { vib("tic"); if (!calme) eclabousser(x, z + sens(s.L) * 0.5, [3, 8, 14, 20][s.pal], [0.7, 0.95, 1.2, 1.45][s.pal]); if (s.pile) { son("pile", 1, co1); if (!sauts.some(p => p.px > 34)) sauter("Pile !", "#FFE28A", 20); } } else if (s.q < 0.6) son("rate", 0.5, co1); }
          else if (e === "souffle") son("souffle", 0.6); else if (e === "entre") { son("coulee", 1); eclabousser(x, z + sens(s.L) * 1.2, 26, 1.5); vib("coup"); } else if (e === "pousse") son("coulee", s.cul && s.cul.parfait ? 1 : 0.5);
          else if (e === "virage") { son("virage", s.cul && s.cul.parfait ? 1 : 0.5); if (s.cul && s.cul.parfait) frappe = tv; vib("coup"); eclabousser(x, z, 16, 1.2); } else if (e === "sort") { eclabousser(x, z, 12, 1); son("sort", 0.6); }
          else if (e === "fanions") { sauter("Les fanions !", "#FFE28A", 22); son("fanions", 0.6); } else if (e === "or") { sauter("Souffle d'or", "#FFD65A", 22); son("souffle", 1); }
          else if (e === "palier") { multT = tv; multS = 1; onde = tv; sauts.length = 0; if (!calme) sauts.push({ t: PALIERS[s.pal].nom + " !", c: PALIERS[s.pal].c, px: [0, 46, 52, 56][s.pal], n: tv, d: 1.15, k: 1 }); vib("ok"); son("palier" + s.pal, 0.6); eclabousser(x, z, 8 * s.pal, 1 + 0.2 * s.pal); }
          else if (e === "gain") son("gain", 0.6), sauts.push({ t: "+" + Math.round(s.gain), c: "#FFFBF2", px: 28, n: tv + (sauts.some(p => p.px > 34) ? 0.25 : 0), d: 1.1, k: 1, vol: 1 });
          else if (e === "chute") { son("chute", 0.6); multT = tv; multS = -0.5; sauter(s.pal ? PALIERS[s.pal].nom.charAt(0) + PALIERS[s.pal].nom.slice(1).toLowerCase() + ", x" + s.mult : "Série perdue", "#FF9A7A", 22); }
          else if (e === "vague") { vib("bravo"); son("vague", 1); onde = tv; if (!sauts.some(p => p.px > 34)) sauter("La vague", "#FFE28A", 26); eclabousser(x, z, 24, 1.6); } else if (e === "ok") { vib("ok"); son("pile", 1); sauter("Bien passé", "#5CF0A0", 20); }
          else if (e === "arrivee") { vib(s.reussi ? "bravo" : "fin"); son("arrivee", s.reussi ? 1 : 0.4); eclabousser(x, z, 20, 1.3); }
        }
        const pr = s.phase === "nage" && (relance(s) || T.sprint && s.L === s.nages.length - 1 && LB - s.d < T.sprint); if (pr && !presse) son("relance", 1); presse = pr;
        if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ nappe: s.fini ? 0 : s.pal, eau: s.phase === "coulee" || s.phase === "virage" ? .8 : 0 });
        if (s.vise.turbo && !turboT && moment(s) > 1 && rival(s, s.vise, moment(s)).L === s.nages.length - 1) turboT = tv;
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s), en = Math.round(enVue(s)); if (v !== direct || en !== vueE) { direct = v; vueE = en; opt.onScore(v, en); } }
        if (s.fini) {
          clos = true; tFin = tv; garderT(); if (s.reussi) gloire = tv; const st = s.stats, e = s.tA - s.cible;
          const detail = !s.arrivee ? "Hors délai après " + Math.round(fait(s)) + " m sur " + s.total : (T.k ? rang(s.place) + " en " : "") + duree(s.tA) + ", " + (s.reussi ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") + ", " + pl(st.parfaits, "geste parfait", "gestes parfaits") + ", multiplicateur moyen x" + virgule(moyenne(s), 1) + (s.arrivee && !s.fautes ? ", sans faute" : "") + (s.penal ? ", " + virgule(s.penal, 1) + " s de pénalité" : "");
          rendre = () => { if (!rendre) return; rendre = null; clearTimeout(minuterie); arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: Object.assign({}, st) }); }; minuterie = setTimeout(() => rendre && rendre(), 1900);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; rendre = null; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  /* ================= Les règles illustrées : regles(n), des scènes de 160 x 120 en boucle ================= */
  // Une petite caméra fixe, derrière le nageur, et les objets de la course ; o : { CY, PHI } pour cadrer plus haut ou voir l'horizon.
  const VERT = "#5CF0A0", MOI = { bonnet: Y, bande: O, maillot: O, logo: 1 }, frac = v => v - Math.floor(v);
  function scene(ctx, lieu, s, o) {
    o = Object.assign({ CY: 9, PHI: 0.64, F: 190, h: 4.64, b: 5.76, cap: -0.62 }, o); const LI = LIEUX[lieu], lib = !!LI.large, SOIR = !!LI.soir, CP = Math.cos(o.PHI), SP = Math.sin(o.PHI), cL = Math.cos(o.cap), sL = Math.sin(o.cap); if (!lib) o.CY += 31; const HZ = o.CY - o.F * Math.tan(o.PHI);
    const P3 = (x, y, z) => { const f = z * cL + x * sL + o.b, u = x * cL - z * sL, v = y - o.h, p = f * CP - v * SP; if (p < 0.6) return null; const k = o.F / p; return [80 + u * k, o.CY - (f * SP + v * CP) * k, k, p]; };
    const houle = (x, z) => 0.03 * Math.sin(z * 1.3 + s * 2 + x), A = objets({ ctx, P3, houle, lieu, lib, tv: s, te: s }), S = Object.assign({ ctx, P3, LI, HZ }, A);
    const poly = S.poly = (pts, coul, bord) => { const Q = pts.map(p => P3(p[0], p[1], p[2])); if (Q.some(q => !q)) return; ctx.beginPath(); Q.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.closePath(); ctx.fillStyle = coul; ctx.fill(); if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = 1; ctx.stroke(); } };
    // L'eau : dégradé du lieu, reflets qui défilent avec la nage (d : mètres parcourus), lignes d'eau à flotteurs dans un bassin.
    S.eau = d => {
      const g = ctx.createLinearGradient(0, Math.max(0, HZ), 0, 120); g.addColorStop(0, LI.eau[0]); g.addColorStop(HZ > 0 ? 0.6 : 0.45, LI.eau[1]); g.addColorStop(1, teinte(LI.eau[1], LI.creux, 0.6)); ctx.fillStyle = g; ctx.fillRect(0, 0, 160, 120);
      if (HZ > 0) { const c = ctx.createLinearGradient(0, 0, 0, HZ); c.addColorStop(0, SOIR ? "#6A4A9C" : "#7DB9E8"); c.addColorStop(1, SOIR ? "#FFB070" : "#DFF1F8"); ctx.fillStyle = c; ctx.fillRect(0, 0, 160, HZ); if (SOIR) { ctx.fillStyle = "#FFE9B0"; ctx.beginPath(); ctx.arc(112, HZ - 4, 8, 0, 6.3); ctx.fill(); } ctx.fillStyle = SOIR ? "#4A2F6E" : "#5E8F86"; ctx.beginPath(); ctx.moveTo(0, HZ); for (let x = 0; x <= 160; x += 8) ctx.lineTo(x, HZ - 3 - (SOIR ? 3 : 8) * Math.abs(Math.sin(x * 0.045 + 1)) - 1.5 * Math.sin(x * 0.21)); ctx.lineTo(160, HZ); ctx.fill(); }
      if (!lib) poly([[-0.2, 0, -4], [0.2, 0, -4], [0.2, 0, 9], [-0.2, 0, 9]], "rgba(20,20,90,.2)");
      ctx.lineCap = "round"; ctx.strokeStyle = SOIR ? "rgba(255,214,170,.42)" : "rgba(255,255,255,.36)"; for (let i = 0; i < 26; i++) { const z = 9 - (frac(i * 0.618 + d / 13) * 13), x = (frac(i * 0.737) - 0.5) * (7 + Math.max(0, z)) + z * sL / cL, q = P3(x, 0, z); if (!q || q[1] < HZ + 1) continue; const l = q[2] * (0.22 + 0.16 * Math.sin(i * 3 + s * 2)); ctx.lineWidth = Math.max(0.6, q[2] * 0.04); ctx.beginPath(); ctx.moveTo(q[0] - l, q[1]); ctx.quadraticCurveTo(q[0], q[1] - l * 0.35, q[0] + l, q[1]); ctx.stroke(); }
    };
    S.cordes = (d, fin, X) => { for (const c of X || [-2.15, 2.15]) for (let i = 32; i >= 0; i--) { const z0 = i * 0.42 - 4.4 - frac(d / 2.52) * 2.52 + 2.52, z = z0 - 2.52 * (z0 > 8.5 ? 1 : 0); if (z > (fin === undefined ? 99 : fin - 0.1)) continue; const q = P3(c, 0.04, z); if (!q) continue; const r = q[2] * 0.13; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(q[0], q[1], r + 0.7, 0, 6.3); ctx.fill(); ctx.fillStyle = LI.corde[i % 6 < 3 ? 0 : 1]; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); } };
    // Le mur du bassin, sa plaque de touche jaune et le plot, à z mètres.
    S.mur = z => { const [a, b] = LI.plage; poly([[-9, 0.3, z], [9, 0.3, z], [9, 0.3, z + 14], [-9, 0.3, z + 14]], a); poly([[-9, 0.3, z], [9, 0.3, z], [9, -0.1, z], [-9, -0.1, z]], b); poly([[-1.05, 0.28, z], [1.05, 0.28, z], [1.05, -0.35, z], [-1.05, -0.35, z]], Y, N); poly([[-0.08, 0.28, z], [0.08, 0.28, z], [0.08, -0.35, z], [-0.08, -0.35, z]], N); S.plot(z + 0.12, z + 0.95); };
    S.plot = (z0, z1) => { poly([[-0.42, 0.3, z0], [0.42, 0.3, z0], [0.42, 0.75, z0], [-0.42, 0.75, z0]], O, N); poly([[-0.42, 0.75, z0], [0.42, 0.75, z0], [0.42, 0.75, z1], [-0.42, 0.75, z1]], C, N); };
    S.fanions = z => { const a = P3(-4, 1.85, z), b = P3(4, 1.85, z); if (!a || !b) return; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); for (let i = 0; i < 16; i++) { const x = -4 + (i + 0.5) / 2; poly([[x - 0.2, 1.85, z], [x + 0.2, 1.85, z], [x, 1.35, z]], [R, C, Y, "#3A7BD5"][i % 4], N); } };
    // Le repère : un cercle fixe, un anneau qui se referme dessus ; u : temps restant, de 1 à 0.
    S.anneau = (x, z, r, u) => { if (u < -0.16) return; const q = P3(x, 0.05, z); if (!q) return; const pres = Math.abs(u) < 0.14, rond = (R1, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], R1 * q[2], R1 * q[2] * 0.62, 0, 0, 6.3); ctx.stroke(); }; if (pres) { ctx.fillStyle = "rgba(92,240,160,.4)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * q[2], r * q[2] * 0.62, 0, 0, 6.3); ctx.fill(); } rond(r, 4.4, "rgba(38,7,109,.6)"); rond(r, 2.4, pres ? VERT : C); if (u > 0.02 && u < 9) { const R1 = r + Math.min(1, u) * 0.85; rond(R1, 4.6, "rgba(38,7,109,.5)"); rond(R1, 2.8, pres ? VERT : Y); } return q; };
    S.cible = (x, u, plein, t, y) => cible4(ctx, x, u, plein, t, y || 104);
    // Le nageur du joueur, dans une nage, avec son écume.
    S.nageur = (x, z, po, v, col, cap, y) => { if (v) { if (!lib) A.sillage(x, z, cap || 0, v * 0.8); A.ecume(x, z, cap || 0, v, 1); } A.corps(x, (y || 0) + houle(x, z) - 0.03, z, cap || 0, po, col || MOI, 1); };
    return S;
  }
  // La cible sous le pouce, la même que pendant la course : l'anneau se referme dessus ; plein : le remplissage tant que le doigt tient.
  function cible4(ctx, x, u, plein, t, y) { const pres = u !== null && Math.abs(u) < 0.14, r = 13; if (u !== null && u > 0.02 && plein === undefined) { const R1 = r + Math.min(1, u) * 13; for (const [w, c] of [[5, "rgba(38,7,109,.55)"], [3, pres ? VERT : Y]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, R1, 0, 6.3); ctx.stroke(); } } ctx.globalAlpha = u === null ? 0.6 : 1; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y + 2, r + 1, 0, 6.3); ctx.fill(); ctx.fillStyle = pres ? VERT : C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); if (plein !== undefined) { ctx.fillStyle = pres ? "#2FC987" : Y; ctx.beginPath(); ctx.arc(x, y, r * borne(plein, 0, 1), 0, 6.3); ctx.fill(); } if (t) texte(ctx, t, x, y + 0.5, 12, N); ctx.globalAlpha = 1; }
  // Le doigt : rond clair cerclé de violet, plus petit et doré quand il appuie, avec son onde.
  function doigt(ctx, x, y, bas) {
    if (bas) { ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.3); ctx.stroke(); } else { ctx.fillStyle = "rgba(38,7,109,.25)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 10, 8, 0, 0, 6.3); ctx.fill(); }
    ctx.fillStyle = bas ? "#FFE98A" : C; ctx.strokeStyle = "#5B2BB8"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, bas ? 7.5 : 10, 0, 6.3); ctx.fill(); ctx.stroke();
  }
  const trace = (ctx, L) => { ctx.strokeStyle = "rgba(255,251,242,.9)"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.setLineDash([1, 5]); ctx.beginPath(); L.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.stroke(); ctx.setLineDash([]); };
  const fleche = (ctx, x, y, a, l, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); for (const [w, k] of [[6.5, N], [3.4, c || Y]]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(-l / 2, 0); ctx.lineTo(l / 2, 0); ctx.moveTo(l / 2 - 5, -5); ctx.lineTo(l / 2, 0); ctx.lineTo(l / 2 - 5, 5); ctx.stroke(); } ctx.restore(); };
  function verdict(ctx, x, y, ok) { ctx.fillStyle = ok ? "#1E7850" : "#BE321E"; ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3.4; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (ok) { ctx.moveTo(x - 5.5, y); ctx.lineTo(x - 1.5, y + 4.5); ctx.lineTo(x + 6, y - 4.5); } else { ctx.moveTo(x - 4.5, y - 4.5); ctx.lineTo(x + 4.5, y + 4.5); ctx.moveTo(x + 4.5, y - 4.5); ctx.lineTo(x - 4.5, y + 4.5); } ctx.stroke(); }
  // Le souffle, comme en course : un arc à gauche du nageur, avec sa couleur, ses crans et sa forme au bout.
  function souffle(ctx, u, monte) {
    const v = borne(u, 0.03, 1), niv = v < 0.35 ? 0 : v < 0.6 ? 1 : 2, col = ["#FF5A3C", "#FFA53C", VERT][niv], an = w => Math.PI - 0.8 + 1.6 * w, arc = (b, l, k) => { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(80, 56, 60, an(0), an(b)); ctx.stroke(); }; ctx.lineCap = "round"; arc(1, 10, "rgba(38,7,109,.7)"); arc(1, 6, "rgba(255,251,242,.35)"); arc(v, 6, col);
    ctx.fillStyle = N; for (const w of [0.35, 0.6]) { ctx.save(); ctx.translate(80 + Math.cos(an(w)) * 60, 56 + Math.sin(an(w)) * 60); ctx.rotate(an(w)); ctx.fillRect(-5, -1, 10, 2); ctx.restore(); }
    const X = 80 + Math.cos(an(v)) * 60, Y1 = 56 + Math.sin(an(v)) * 60; ctx.fillStyle = col; ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); if (niv === 2) ctx.arc(X, Y1, 6, 0, 6.3); else if (niv) ctx.rect(X - 5, Y1 - 5, 10, 10); else { ctx.moveTo(X, Y1 - 7); ctx.lineTo(X + 7, Y1 + 5); ctx.lineTo(X - 7, Y1 + 5); ctx.closePath(); } ctx.fill(); ctx.stroke(); if (monte) fleche(ctx, 9, 58, -Math.PI / 2, 18, VERT);
  }
  const mot = (ctx, t, x, y, px, fond, coul) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + 14; ctx.fillStyle = fond; ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - l / 2, y - px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); ctx.stroke(); texte(ctx, t, x, y + 0.5, px, coul); };

  // Les gestes des quatre nages, repris seuls ou ensemble. Le moment décisif tombe à 1,2 s, l'image du mouvement réduit.
  const GESTE = {
    crawl(ctx, lieu, s, vite) {
      // Une touche à chaque valeur entière de u ; vite : la cadence monte à 1,2 s.
      const t = s % 2.8, u = !vite ? (s + 0.4) / 0.8 : t < 1.2 ? t / 0.6 : 2 + (t - 1.2) / 0.4, S = scene(ctx, lieu, s), k = Math.floor(u), f = u - k, bas = f < 0.24 || f > 0.9, g = Math.ceil(u - 0.18), cote = i => i % 2 ? -1 : 1, D = s * (vite ? 3 : 1.6);
      S.eau(D); S.cordes(D); S.nageur(0, 0, S.pose("crawl", f, cote(k) > 0 ? 1 : 0, s), 2); S.cible(80 - cote(g) * 54, null); S.cible(80 + cote(g) * 54, g - u);
      const w = mel(cote(k), cote(k + 1), doux((f - 0.26) / 0.56)); doigt(ctx, 80 + 54 * w, bas ? 107 : 107 - 12 * Math.sin(Math.PI * borne((f - 0.22) / 0.7, 0, 1)), bas); return S;
    },
    brasse(ctx, lieu, s, o) {
      // Tenir de 0,4 à 1,25 s (l'anneau plein atteint le bord), relâcher, glisser.
      const t = s % 2.6, tenu = t > 0.4 && t < 1.26, u = borne((t - 0.4) / 0.8, 0, 1), S = scene(ctx, lieu, s), D = s * 1.3; S.eau(D); S.cordes(D); S.nageur(0, 0, S.pose("brasse", t < 0.4 ? 1.99 : t < 1.26 ? (t - 0.4) / 0.86 : 1 + borne((t - 1.26) / 0.8, 0, 0.99), 0, s), t > 1.26 ? 2 : 0.7);
      if (o !== 0) { S.cible(80, t > 1.06 && t < 1.45 ? 0 : 1, t < 1.45 && t > 0.4 ? u : 0); doigt(ctx, tenu ? 89 : 104, tenu ? 110 : 98, tenu); if (t > 1.1 && t < 1.8) fleche(ctx, 132, 101, -Math.PI / 2, 18, VERT); } return S;
    },
    dos(ctx, lieu, s) {
      const b = Math.sin(6.2832 * (s - 0.75) / 1.8), S = scene(ctx, lieu, s, { CY: 4 }), u = (s - 0.75) / 0.9 + 0.5 + 8, X = 80 + b * 46; S.eau(s * 1.4); S.cordes(s * 1.4); S.nageur(0, 0.1, S.pose("dos", frac(u), Math.floor(u) % 2, s), 1.6);
      ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(16, 84, 128, 20, 10); ctx.fill(); ctx.strokeStyle = C; ctx.lineWidth = 1.5; ctx.stroke(); trace(ctx, [[34, 94], [126, 94]]); ctx.fillStyle = "rgba(92,240,160,.5)"; ctx.beginPath(); ctx.arc(X, 94, 12.5, 0, 6.3); ctx.fill(); ctx.fillStyle = B; ctx.strokeStyle = N; ctx.beginPath(); ctx.arc(X, 94, 8, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(X - 2.5, 91, 2.4, 0, 6.3); ctx.fill(); doigt(ctx, X, 108, 1); return S;
    },
    papillon(ctx, lieu, s, haut) {
      // Deux touches, à 0,8 et 1,2 s, puis une pause ; haut : la seconde touche glisse vers le haut, la tête sort.
      const t = s % 2.4, S = scene(ctx, lieu, s, { CY: 4 }), n = t >= 0.72 && t < 0.92 ? 1 : t >= 1.12 && t < (haut ? 1.6 : 1.34) ? 2 : 0; S.eau(s * 1.5); S.cordes(s * 1.5);
      const ph = t < 0.8 ? 2 : t < 1.2 ? (t - 0.8) / 0.4 : 1 + borne((t - 1.2) / 0.86, 0, 1); S.nageur(0, 0, S.pose("papillon", ph, 0, s, { tete: haut && t > 1.12 && t < 1.9 }), 1.8);
      if (haut) { const y = n === 2 ? mel(104, 62, doux((t - 1.12) / 0.3)) : t >= 1.6 || t < 0.4 ? 104 : 104; trace(ctx, [[128, 106], [128, 56]]); fleche(ctx, 146, 78, -Math.PI / 2, 26, Y); doigt(ctx, 128, n === 2 ? y : 104, n === 2); }
      else { ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(16, 86, 128, 24, 12); ctx.fill(); for (let i = 1; i < 3; i++) { ctx.fillStyle = n === i || t > (i === 1 ? 0.8 : 1.2) && t < 2 ? Y : "rgba(255,251,242,.4)"; ctx.strokeStyle = C; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(10 + i * 26, 98, 9, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i), 10 + i * 26, 98.5, 11, N); } const l = 56 * borne((t < 0.72 ? t + 1.06 : t - 1.34) / 1.78, 0, 1); ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(80, 98); ctx.lineTo(136, 98); ctx.stroke(); if (l > 1 && !n && (t > 1.34 || t < 0.72)) { ctx.strokeStyle = B; ctx.beginPath(); ctx.moveTo(80, 98); ctx.lineTo(80 + l, 98); ctx.stroke(); } const X = t < 0.92 ? 36 : t < 1.12 ? mel(36, 62, (t - 0.92) / 0.2) : t < 1.34 ? 62 : mel(62, 36, doux((t - 1.8) / 0.5)); doigt(ctx, X, n ? 98 : 74, n > 0); if (n) texte(ctx, String(n), X, 98.5, 10, N); } return S;
    },
  };
  // Un mur qui arrive, une touche juste (à 1,2 s), la culbute et le retour. o.dos : le doigt se lève ; o.suite : nage de la longueur suivante.
  function virer(ctx, lieu, s, o) {
    o = o || {}; const t = s % 2.8, S = scene(ctx, lieu, s, { CY: 26 }), zm = 1.75, z = t < 1.2 ? -1.0 + t * 0.95 : 0.14, r = borne((t - 1.2) / 0.6, 0, 1), zf = t < 1.8 ? z : z - (t - 1.8) * 1.5, n = o.dos ? "dos" : o.nage || "crawl"; S.eau(0.5); S.cordes(0.5, zm); S.mur(zm); 
    if (t < 1.2) S.nageur(0, z, S.pose(n, frac(t / 0.8 + 0.4), Math.floor(t / 0.8) % 2, s), 1.5);
    else if (r < 1) { const po = S.pose(n === "crawl" || n === "dos" ? "culbute" : "mains", r, 0, s), cu = po.tour !== undefined; if (n === "dos") po.vr = Math.PI * (1 - doux(r / 0.2)); S.nageur(0, z + (cu ? 1.13 * po.tour - 0.55 * r : -0.55 * r), po, 0, MOI, cu ? 0 : -Math.PI * doux((r - 0.2) / 0.6), -0.45 * doux(r * 2)); }
    else S.nageur(0, zf - 0.55, S.pose(o.suite || n, frac(t / 0.8) * (n === "brasse" || n === "papillon" ? 2 : 1), Math.floor(t / 0.8) % 2, s), 1.6, MOI, Math.PI);
    if (!o.muet) S.cible(o.dos ? 80 : 80, 1.2 - t > -0.3 ? 1.2 - t : null);
    if (o.dos) S.fanions(0.2); const bas = o.dos ? t < 1.12 : t > 1.1 && t < 1.42; if (!o.muet) { doigt(ctx, bas ? 89 : 104, bas ? 111 : 98, bas); if (o.dos && t > 1.1 && t < 1.9) fleche(ctx, 132, 98, -Math.PI / 2, 20, VERT); } if (t > 1.1 && t < 1.9 && !o.muet) verdict(ctx, 24, 98, 1); return S;
  }
  // Le relais : l'arrivant en bas, l'équipier sur le plot, face à nous. vole : l'équipier part avant la touche.
  function relayer(ctx, s, vole) {
    const t = s % 2.8, S = scene(ctx, "olympique", s, { CY: 46, F: 176 }), zm = 1.5, tp = vole ? 0.75 : 1.2, z = Math.min(-1.7 + t * (vole ? 0.75 : 1.25), -0.05), EQ = { bonnet: P, bande: V, maillot: O, logo: 1 }, u = borne((t - tp) / 0.7, 0, 1); S.eau(0.5); S.cordes(0.5, zm); S.mur(zm); 
    const po = u ? S.pose("plonge", u, 0, 0) : S.debout(t > 0.5), eq = () => { if (u < 1) S.corps(u ? -0.9 * u : 0, u ? 0.95 * (1 - u) + 1.5 * u * (1 - u) : 0.75, zm + 0.45 - 2.2 * u, u ? Math.PI * 1.08 : Math.PI, po, EQ, 1); };
    if (!u) eq(); const touche = z > -0.1, pn = S.pose(touche ? "touche" : "crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s); S.nageur(0, z, pn, touche ? 0 : 1.5, { bonnet: Y, bande: O, maillot: O, logo: 1 }); if (u) eq();
    if (u > 0.9 && t < tp + 1.3) for (let i = 0; i < 9; i++) { const q = S.P3(-0.9 + Math.cos(i * 0.7) * (t - tp) * 0.7, 0.35 * Math.abs(Math.sin(i * 1.7)), -0.4 + Math.sin(i * 0.7) * (t - tp) * 0.6); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 6.3); ctx.fill(); }
    const bas = t > tp - 0.1 && t < tp + (vole ? 0.55 : 0.3); S.cible(80, vole ? (t < 1.5 ? 1.2 - t : null) : 1.2 - t > -0.3 ? 1.2 - t : null); doigt(ctx, bas ? 89 : 104, bas ? 111 : 98, bas); if (t > tp - 0.06 && t < 2.4) { verdict(ctx, 24, 100, !vole); if (vole) mot(ctx, "+1,5 s", 32, 78, 11, C, "#BE321E"); } return S;
  }
  // L'eau libre : le nageur tourné vers son cap.
  const LARGE = { CY: 61, PHI: 0.34, F: 145, h: 2.3, b: 4.5, cap: -0.3 };
  const auLarge = (S, x, vx, s, v) => S.nageur(x, 0, S.pose("libre", frac(s / 0.62), Math.floor(s / 0.62) % 2, s), v || 1.6, MOI, 0.6 * borne(vx, -0.6, 0.6));
  // Les quatre nages en une carte : trois vignettes au repos, peintes une fois, et celle du moment, animée.
  const NAGES4 = ["papillon", "dos", "brasse", "crawl"], REPOS = {};
  const vignette = (ctx, i, s) => { ctx.save(); ctx.translate(i % 2 * 80, i > 1 ? 60 : 0); ctx.beginPath(); ctx.rect(0, 0, 80, 60); ctx.clip(); ctx.scale(0.5, 0.5); GESTE[NAGES4[i]](ctx, "froid", s); ctx.restore(); };
  function quatre() { const k = logoImg().naturalWidth ? 1 : 0; if (REPOS[k]) return REPOS[k]; const c = toile(480, 360), g = c.getContext("2d"); g.scale(3, 3); for (let i = 0; i < 4; i++) vignette(g, i, 1.2); g.fillStyle = "rgba(38,7,109,.3)"; g.fillRect(0, 0, 160, 120); return REPOS[k] = c; }
  const CARTES = {
    0: [
      { titre: "Plongez au feu vert", texte: "Attendez les trois feux verts, puis touchez l'écran.", dessin(ctx, L, H1, s) {
        const t = s % 2.8, S = scene(ctx, "ecole", s, { CY: 38, F: 170 }), u = borne((t - 1.12) / 0.75, 0, 1), vert = t > 1; S.eau(0); S.cordes(0); const a = LIEUX.ecole.plage[0]; S.poly([[-5, 0.3, -2.2], [5, 0.3, -2.2], [5, 0.3, 0], [-5, 0.3, 0]], a); S.poly([[-5, 0.3, 0], [5, 0.3, 0], [5, 0.02, 0], [-5, 0.02, 0]], N); S.poly([[-0.42, 0.75, -0.95], [0.42, 0.75, -0.95], [0.42, 0.3, -0.95], [-0.42, 0.3, -0.95]], O, N); S.poly([[-0.42, 0.75, -0.95], [0.42, 0.75, -0.95], [0.42, 0.75, -0.12], [-0.42, 0.75, -0.12]], C, N);
        if (u < 1) { const po = u ? S.pose("plonge", u, 0, 0) : S.debout(t > 0.3); S.corps(0, u ? 0.95 * (1 - u) + 1.5 * u * (1 - u) : 0.75, -0.35 + 2.6 * u, 0, po, MOI, 1); } else for (let i = 0; i < 12; i++) { const e = t - 1.87, q = S.P3(Math.cos(i * 0.53) * (0.3 + e), 0.7 * e * (1.6 - e) * Math.abs(Math.sin(i * 1.9)) * 1.6, 2.4 + Math.sin(i * 0.53) * (0.2 + e * 0.6)); ctx.fillStyle = "rgba(255,255,255," + borne(1.4 - e, 0.1, 0.95) + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], 2.8, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(8, 7, 62, 22, 11); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = vert ? VERT : t > 0.2 + i * 0.25 ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(21 + i * 18, 18, 6.5, 0, 6.3); ctx.fill(); } const bas = t > 1.08 && t < 1.45; doigt(ctx, 130, bas ? 98 : 88, bas); } },
      { titre: "Alternez les bras", texte: "Touchez à gauche, à droite, quand l'anneau se ferme.", dessin(ctx, L, H1, s) { GESTE.crawl(ctx, "ecole", s); } },
      { titre: "Tenez pour respirer", texte: "Gardez l'appui un instant : le souffle remonte.", dessin(ctx, L, H1, s) {
        const t = s % 2.4, tenu = t > 0.6 && t < 1.8, S = scene(ctx, "ecole", s); S.eau(s * 1.5); S.cordes(s * 1.5); const ph = t < 0.6 ? 0.55 + t * 0.7 : borne((t - 0.6) / 1.5, 0, 0.999), q = [134, 100]; S.cible(26, null); S.cible(134, t < 0.6 ? 0.6 - t : 0); S.nageur(0, 0, S.pose("crawl", ph, t < 0.6 ? 0 : 1, s, { tete: tenu && t > 0.75 }), 1.8);
        if (tenu) { ctx.lineCap = "round"; for (const [w, c] of [[6, N], [3.4, VERT]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(q[0], q[1] + 4, 17, -1.57, -1.57 + 6.28 * borne((t - 0.6) / 0.9, 0.02, 1)); ctx.stroke(); } } doigt(ctx, q[0], q[1] + (tenu ? 4 : -4), tenu); souffle(ctx, t < 0.6 ? 0.34 - t * 0.12 : t < 1.8 ? 0.27 + (t - 0.6) * 0.55 : 0.93 - (t - 1.8) * 0.98, tenu && t > 0.75); } },
      { titre: "Virez au mur", texte: "Au mur aussi : touchez quand l'anneau se ferme.", dessin(ctx, L, H1, s) { virer(ctx, "ecole", s); } },
    ],
    1: [
      { titre: "Tenez la cible", texte: "Vue de côté : relâchez quand la cible est verte.", dessin(ctx, L, H1, s) { COTE.brasse(ctx, s); } },
      { titre: "Laissez glisser", texte: "Doigt levé, attendez l'anneau avant de reprendre.", dessin(ctx, L, H1, s) { COTE.glisse(ctx, s); } },
    ],
    2: [
      { titre: "Suivez la bulle", texte: "Gardez le doigt posé sur elle, de gauche à droite.", dessin(ctx, L, H1, s) { GESTE.dos(ctx, "terrasse", s); } },
      { titre: "Au mur, levez le doigt", texte: "Sous les fanions, levez-le quand l'anneau se ferme.", dessin(ctx, L, H1, s) { virer(ctx, "terrasse", s, { dos: 1 }); } },
    ],
    3: [
      { titre: "Touchez deux fois", texte: "Deux touches rapprochées, une pause, on recommence.", dessin(ctx, L, H1, s) { COTE.papillon(ctx, s); } },
      { titre: "Glissez pour respirer", texte: "Touchez en montant le doigt : la tête sort de l'eau.", dessin(ctx, L, H1, s) { COTE.papillon(ctx, s, 1); const t = s % 2.4, m = t > 1.12 && t < 1.9; souffle(ctx, t < 1.12 ? 0.42 - t * 0.12 : t < 1.6 ? 0.29 + (t - 1.12) * 1.1 : 0.82 - (t - 1.6) * 0.5, m); } },
    ],
    4: [{ titre: "Changez de geste", texte: "Une nage par longueur : chacune garde son geste.", dessin(ctx, L, H1, s) {
      const on = Math.floor(s / 1.2) % 4; ctx.drawImage(quatre(), 0, 0, 160, 120); vignette(ctx, on, s);
      ctx.fillStyle = C; ctx.fillRect(79, 0, 2, 120); ctx.fillRect(0, 59, 160, 2); ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.strokeRect(on % 2 * 80 + 1.5, (on > 1 ? 60 : 0) + 1.5, 77, 57); for (let i = 0; i < 4; i++) { const x = i % 2 * 80 + 11, y = (i > 1 ? 60 : 0) + 11; ctx.fillStyle = on === i ? Y : C; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i + 1), x, y + 0.5, 10, N); } } }, { titre: "Visez la torpille", texte: "Dix verts de suite : x4. Un geste raté : un cran perdu.", dessin(ctx, L, H1, s) {
      const t = s % 3.2, S = GESTE.crawl(ctx, "froid", s), v = t < 0.4 ? 2 : t < 0.8 ? 2.5 : t < 1.2 ? 3 : t < 2.3 ? 4 : 3, faute = t >= 2.3, u = borne((t - (t < 0.4 ? 0 : t < 0.8 ? 0.4 : t < 1.2 ? 0.8 : t < 2.3 ? 1.2 : 2.3)) / 0.3, 0, 1), k = (0.9 + 0.14 * v) * (1 + 0.3 * (1 - u)); ctx.save(); ctx.translate(80, 24); ctx.scale(k, k); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-24, -12, 48, 27, 13); ctx.fill(); ctx.fillStyle = faute ? C : v >= 4 ? "#FFD65A" : v >= 3 ? "#FFB84A" : "#FFE98A"; ctx.beginPath(); ctx.roundRect(-22, -12, 44, 23, 11); ctx.fill(); texte(ctx, "x" + String(v).replace(".", ","), 0, 0, 16, N); ctx.restore(); verdict(ctx, 134, 24, !faute); return S; } }],
    5: [
      { titre: "Attendez la main", texte: "Touchez quand la main touche le mur : l'équipier part.", dessin(ctx, L, H1, s) { relayer(ctx, s, 0); } },
      { titre: "Ne partez jamais avant", texte: "Relais volé : 1,5 seconde de pénalité.", dessin(ctx, L, H1, s) { relayer(ctx, s, 1); } },
    ],
    6: [
      { titre: "Guidez du doigt", texte: "Il nage vers votre doigt. Plus haut : plus vite.", dessin(ctx, L, H1, s) {
        const w = 6.2832 / 3.2, a = f => [80 + 44 * Math.sin(w * (f - 0.4)), 92 - 18 * Math.cos(w * (f - 1.6)) * 1], p = a(s), S = scene(ctx, "lac", s, LARGE), x = 1.15 * Math.sin(w * (s - 0.75)), v = 1.6 + (92 - p[1]) / 18; S.eau(s * 2.2); auLarge(S, x, Math.cos(w * (s - 0.75)) * 0.75, s, v); trace(ctx, [0.9, 0.7, 0.5, 0.3, 0.1].map(q => a(s - q))); doigt(ctx, p[0], p[1], 1); fleche(ctx, 150, 86, -Math.PI / 2, 30, Y); } },
      { titre: "Passez côté flèche", texte: "Contournez la bouée au plus près, du bon côté.", dessin(ctx, L, H1, s) {
        const t = s % 2.8, S = scene(ctx, "lac", s, LARGE), z = 5.6 - t * 2.6, x = 1.1 * doux((t + 0.1) / 1.1) - 0.5 * doux((t - 2.1) / 0.7), b = { x: -0.15, z, cote: 1, etat: z < 0.3 ? 1 : 0 }; S.eau(s * 2.6); if (z > 0) S.bouee(b); auLarge(S, x, t < 1 ? 0.45 : t > 2.1 ? -0.3 : 0, s, 1.9); if (z <= 0 && z > -2.2) S.bouee(b); doigt(ctx, 80 + 42 * doux(t / 0.8) - 42 * doux((t - 2) / 0.8), 104, 1); if (z < 0.3 && t < 2.7) verdict(ctx, 24, 100, 1); } },
    ],
    7: [
      { titre: "Sortez à l'anneau", texte: "Sous l'eau, touchez quand il se ferme : on remonte.", dessin(ctx, L, H1, s) { COTE.coulee(ctx, s); } },
      { titre: "Accélérez à la fin", texte: "Sur les 20 derniers mètres, touchez plus vite.", dessin(ctx, L, H1, s) { COTE.sprint(ctx, s); } },
    ],
    8: [{ titre: "Surveillez le souffle", texte: "L'eau glacée le vide ; un geste juste le remplit.", dessin(ctx, L, H1, s) { GESTE.brasse(ctx, "froid", s); const t = s % 2.6, plein = 0.8 - 0.5 * borne(t / 1.15, 0, 1); ctx.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc((i * 47 + 6 * Math.sin(s + i)) % 160, (i * 31 + s * 16) % 120, 1 + i % 3 * 0.5, 0, 6.3); ctx.fill(); } souffle(ctx, t < 1.15 ? plein : t < 1.7 ? mel(0.3, 0.8, doux((t - 1.15) / 0.5)) : 0.8, t > 1.15 && t < 1.9); } }],
    9: [
      { titre: "Évitez les méduses", texte: "Passez à côté : une piqûre vous ralentit.", dessin(ctx, L, H1, s) {
        const t = s % 2.8, S = scene(ctx, "baie", s, LARGE), x = -1.25 * doux((t - 0.1) / 0.9) + 1.25 * doux((t - 1.9) / 0.8), M = [[0.15, 4.6], [1.5, 6.4], [-1.9, 8.2]].map(m => ({ x: m[0], z: m[1] - t * 2.6, r: 0.5 })); S.eau(s * 2.6); M.filter(m => m.z > 0).reverse().forEach(m => S.meduse(m)); auLarge(S, x, t < 0.9 ? -0.5 : t > 1.9 ? 0.5 : 0, s, 1.8); M.filter(m => m.z <= 0 && m.z > -2.2).forEach(m => S.meduse(m)); const X = 80 - 42 * doux(t / 0.7) + 42 * doux((t - 1.7) / 0.8); trace(ctx, [[80, 106], [X, 106]]); doigt(ctx, X, 106, 1); } },
      { titre: "Résistez au courant", texte: "Le courant pousse : visez du côté opposé.", dessin(ctx, L, H1, s) {
        const S = scene(ctx, "baie", s, LARGE), f = doux(borne(Math.sin(6.2832 * (s - 0.45) / 3.2) * 1.6 + 0.4, 0, 1)), x = -0.75 + 0.75 * f; S.eau(s * 2); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const q = S.P3(((i * 2 - (s * 1.4 + k * 0.8)) % 8 + 8) % 8 - 4, 0, 5.4 - k * 1.9); if (!q) continue; const l = q[2] * 0.55; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(255,226,206,.9)"; ctx.lineWidth = Math.max(1.4, q[2] * 0.08); ctx.beginPath(); ctx.moveTo(q[0] + l, q[1]); ctx.lineTo(q[0] - l, q[1]); ctx.moveTo(q[0] - l * 0.5, q[1] - l * 0.3); ctx.lineTo(q[0] - l, q[1]); ctx.lineTo(q[0] - l * 0.5, q[1] + l * 0.3); ctx.stroke(); } auLarge(S, x, 0.5 * f, s, 1.8); const X = 80 + 44 * f; fleche(ctx, 80 + 22 * f, 106, 0, 24 * f + 6, Y); doigt(ctx, X, 106, 1); if (f > 0.9) verdict(ctx, 24, 104, 1); } },
    ],
    10: [{ titre: "Touchez le mur en tête", texte: "Une seule place : arrivez avant les autres brigades.", dessin(ctx, L, H1, s) { COTE.tete(ctx, s); } }],
    11: [{ titre: "Craignez la turbo", texte: "Au dernier mur, la Gélule turbo accélère.", dessin(ctx, L, H1, s) { COTE.turbo(ctx, s); } }, { titre: "Lisez l'annonce", texte: "À chaque mur, la nage change sans prévenir.", dessin(ctx, L, H1, s) {
      const t = s % 3.6, i = Math.floor(s / 3.6) % 4, L1 = ["dos", "brasse", "papillon", "crawl"], n = L1[i]; virer(ctx, "nuit", Math.min(t, 2.75), { muet: 1, nage: L1[(i + 3) % 4], suite: n }); const tir = t < 1; mot(ctx, (tir ? L1[(i + 1 + Math.floor(t / 0.34)) % 4] : n).toUpperCase(), 80, 20, tir ? 13 : 16, tir ? C : Y, N); if (!tir) { ctx.save(); ctx.translate(108, 84); if (n === "dos") { ctx.fillStyle = B; ctx.strokeStyle = N; ctx.lineWidth = 1.5; const x = 22 + 14 * Math.sin((t - 0.75) * 3.49); ctx.beginPath(); ctx.arc(x, 0, 7, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); doigt(ctx, 108 + x, 98, 1); } else { ctx.restore(); const bas = n === "brasse" ? t % 1.2 < 0.7 : n === "crawl" ? t % 0.6 < 0.3 : t % 1.4 < 0.15 || t % 1.4 > 0.35 && t % 1.4 < 0.5; doigt(ctx, n === "crawl" ? (Math.floor(t / 0.6) % 2 ? 24 : 136) : 134, bas ? 98 : 90, bas); } } } }],
    abri: [{ titre: "Abritez-vous derrière", texte: "Dans le sillage d'un rival, le souffle dure plus.", dessin(ctx, L, H1, s) {
      const S = scene(ctx, "lac", s, LARGE), f = doux(borne(Math.sin(6.2832 * (s - 0.45) / 3.2) * 1.6 + 0.5, 0, 1)), x = -1.5 + 1.5 * f; S.eau(s * 2.2); const po = S.pose("crawl", frac(s / 0.7), Math.floor(s / 0.7) % 2, s); S.ecume(0, 3.5, 0, 2, 1); S.corps(0, 0, 3.5, 0, po, { bonnet: G, bande: "#BFE8D3", maillot: G }, 1); auLarge(S, x, f > 0.02 && f < 0.98 ? 0.4 * Math.sign(Math.cos(6.2832 * (s - 0.45) / 3.2)) : 0, s, 1.6); doigt(ctx, 80 + 20 * f, 108, 1); souffle(ctx, 0.35 + 0.45 * f, f > 0.8); } }],
  };
  // La vue de côté en petit : la halle, les couloirs du fond, la coupe d'eau, et les cibles en bas, là où se pose le doigt.
  function coupe(ctx, lieu, s, d, zm, o1, o2) {
    const LI = LIEUX[lieu], KM = o1 || 23.5, YE = o2 || 50, P3 = (x, y, z) => { const f = 4.906 - x, v = y - 4, p = f * 0.936 - v * 0.352, k = KM * 6 / p; return [80 + z * k, YE - KM * 6 * 0.3363 - (f * 0.352 + v * 0.936) * k, k, p]; }, A = objets({ ctx, P3, houle: () => 0, lieu, lib: false, tv: s, te: s, coupe: (x, dy) => { ctx.beginPath(); ctx.rect(-10, -10, 1000, 10 + YE + dy); ctx.clip(); } }), YB = o2 ? 108 : 82, S = Object.assign({ ctx, LI, YE }, A), nuit = LI.nuit, X = m => 80 + (m - d) * KM;
    const g = ctx.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, nuit ? "#1A0F52" : lieu === "bain" ? "#7A3E22" : "#33458C"); g.addColorStop(1, nuit ? "#4A36A6" : lieu === "bain" ? "#C98A55" : "#7F93D6"); ctx.fillStyle = g; ctx.fillRect(0, 0, 160, 26); for (let i = -1; i < 12; i++) { const x = i * 16 - (d * 5) % 16; ctx.drawImage(sprite(LI.cote, (i + Math.floor(d * 5 / 16) + 80) % 8), x, 11, 11.5, 15); }
    const e = ctx.createLinearGradient(0, 26, 0, YE); e.addColorStop(0, LI.eau[1]); e.addColorStop(1, LI.eau[0]); ctx.fillStyle = e; ctx.fillRect(0, 26, 160, YE - 26); for (const [y, r, k] of [[31, 1.3, 0.55], [40, 1.9, 0.78]]) for (let i = -1; i < 28; i++) { const pas = r * 4.4, D = d * 26 * k, x = i * pas - D % pas; ctx.fillStyle = LI.corde[Math.floor(i + Math.floor(D / pas)) % 6 < 3 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r, 0, 0, 6.3); ctx.fill(); }
    const f = ctx.createLinearGradient(0, YE, 0, YB); f.addColorStop(0, teinte(LI.eau[1], "#FFFFFF", 0.2)); f.addColorStop(1, LI.creux); ctx.fillStyle = f; ctx.fillRect(0, YE, 160, YB - YE); ctx.fillStyle = "rgba(255,255,255,.1)"; for (let i = 0; i < 5; i++) { const x = ((i * 42 - d * 9) % 210 + 210) % 210 - 20; ctx.beginPath(); ctx.moveTo(x, YE); ctx.lineTo(x + 14, YE); ctx.lineTo(x - 6, YB); ctx.lineTo(x - 26, YB); ctx.fill(); }
    if (zm !== undefined) { const x = X(zm); ctx.fillStyle = LI.plage[0]; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, YE - 5); ctx.lineTo(x - 5, 26); ctx.lineTo(165, 26); ctx.lineTo(165, YB); ctx.lineTo(x, YB); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.fillRect(x - 1.5, YE - 4, 4, 22); ctx.strokeRect(x - 1.5, YE - 4, 4, 22); }
    S.cible = (x, u, plein, t) => cible4(ctx, x, u, plein, t, 102);
    S.nageur = (x, po, dir, o, y, col) => A.corps(0, -(y || 0) / KM, (x - 80) / KM, dir < 0 ? Math.PI : 0, po, col || MOI, 1);
    // L'eau devant le nageur, puis le socle et ses cibles.
    S.devant = or => { ctx.fillStyle = nuit ? "rgba(20,90,190,.22)" : "rgba(40,140,200,.2)"; ctx.fillRect(0, YE, zm === undefined ? 160 : Math.min(160, X(zm)), YB - YE); ctx.strokeStyle = or ? "#FFE28A" : "#FFFFFF"; ctx.lineWidth = 1.8; ctx.beginPath(); const fin = zm === undefined ? 160 : Math.min(160, X(zm)); for (let x = 0; x <= fin; x += 6) ctx[x ? "lineTo" : "moveTo"](x, YE + 1.2 * Math.sin(x * 0.09 + s * 3)); ctx.stroke(); ctx.fillStyle = "#3A1B8C"; ctx.fillRect(0, YB, 160, 38); ctx.fillStyle = N; ctx.fillRect(0, YB, 160, 2); };
    return S;
  }
  const COTE = {
    brasse(ctx, s) { const t = s % 2.6, tenu = t > 0.4 && t < 1.26, u = borne((t - 0.4) / 0.8, 0, 1), S = coupe(ctx, "bain", s, s * 1.4); S.nageur(88, S.pose("brasse", t < 0.4 ? 1.99 : t < 1.26 ? (t - 0.4) / 0.86 : 1 + borne((t - 1.26) / 0.8, 0, 0.99), 0, s)); S.devant(t > 1.26 && t < 2); S.cible(80, t > 1.06 && t < 1.45 ? 0 : 1, tenu || t < 1.45 && t > 0.4 ? u : 0); doigt(ctx, tenu ? 91 : 104, tenu ? 110 : 98, tenu); if (t > 1.1 && t < 1.8) fleche(ctx, 132, 101, -Math.PI / 2, 18, VERT); },
    glisse(ctx, s) { const t = s % 2.8, bas = t > 1.95 || t < 0.25, S = coupe(ctx, "bain", s, s * 1.9); S.nageur(88, S.pose("brasse", t > 1.95 ? (t - 1.95) / 0.95 : t < 0.25 ? 0.9 : 1 + borne((t - 0.25) / 0.6, 0, 0.99), 0, s)); S.devant(!bas); if (!bas) for (let i = 0; i < 4; i++) { const x = 40 - (i * 17 + s * 70) % 40; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 46 + i * 6); ctx.lineTo(x - 14, 46 + i * 6); ctx.stroke(); } S.cible(80, t > 0.25 && t < 2.2 ? (1.95 - t) / 1.4 : null); doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.95 && t < 2.6) verdict(ctx, 24, 102, 1); },
    papillon(ctx, s, haut) { const t = s % 2.4, n = t >= 0.72 && t < 0.92 ? 1 : t >= 1.12 && t < (haut ? 1.6 : 1.34) ? 2 : 0, S = coupe(ctx, "olympique", s, s * 1.7), tete = haut && t > 1.12 && t < 1.9; S.nageur(96, S.pose("papillon", t < 0.8 ? 2 : t < 1.2 ? (t - 0.8) / 0.4 : 1 + borne((t - 1.2) / 0.86, 0, 1), 0, s, { tete }), 1, { tete }); S.devant(t > 1.12 && t < 2);
      if (haut) { S.cible(80, n ? 0 : null); trace(ctx, [[122, 108], [122, 66]]); fleche(ctx, 142, 86, -Math.PI / 2, 26, Y); doigt(ctx, 122, n === 2 ? mel(106, 70, doux((t - 1.12) / 0.3)) : 106, n === 2); return; }
      S.cible(56, n === 1 ? 0 : null, undefined, "1"); S.cible(94, n === 2 ? 0 : null, undefined, "2"); const l = borne((t < 0.72 ? t + 1.06 : t - 1.34) / 1.78, 0, 1); ctx.lineCap = "round"; for (const [c, v] of [["rgba(255,251,242,.3)", 1], [B, n ? 0 : l]]) if (v) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(116, 102); ctx.lineTo(116 + 34 * v, 102); ctx.stroke(); } const X = t < 0.92 ? 56 : t < 1.12 ? mel(56, 94, (t - 0.92) / 0.2) : t < 1.34 ? 94 : mel(94, 56, doux((t - 1.8) / 0.5)); doigt(ctx, X, n ? 110 : 96, n > 0); },
    coulee(ctx, s) { const t = s % 2.8, sous = 1 - doux((t - 1.2) / 0.45), S = coupe(ctx, "nuit", s, s * 2.2), bas = t > 1.1 && t < 1.45; S.nageur(86, t < 1.5 ? S.pose("coulee", 0, 0, s) : S.pose("crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s), 1, 0, 17 * sous); if (sous > 0.2) for (let i = 0; i < 6; i++) { ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(60 - i * 7, 70 - (i * 5 + s * 16) % 16, 1.5 + i % 2, 0, 6.3); ctx.stroke(); } S.devant(sous < 0.5); S.cible(80, t < 1.35 ? 1.2 - t : null); doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.1 && t < 2) fleche(ctx, 140, 64, -Math.PI / 2, 26, VERT); },
    sprint(ctx, s) { const t = s % 2.8, u = t < 1.2 ? t / 0.6 : 2 + (t - 1.2) / 0.4, k = Math.floor(u), f = u - k, bas = f < 0.24 || f > 0.9, g = Math.ceil(u - 0.18), vite = t > 1.1, S = coupe(ctx, "nuit", s, s * 2.6), x = i => i % 2 ? 36 : 124; if (vite) for (let i = 0; i < 5; i++) { const X = 48 - (i * 19 + s * 130) % 60; ctx.strokeStyle = "rgba(255,214,90,.9)"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, 42 + i * 6); ctx.lineTo(X - 18, 42 + i * 6); ctx.stroke(); } S.nageur(88, S.pose("crawl", f, k % 2 ? 0 : 1, s)); S.devant(vite); S.cible(x(g + 1), null); S.cible(x(g), g - u); doigt(ctx, mel(x(k), x(k + 1), doux((f - 0.26) / 0.56)), bas ? 108 : 98, bas); if (vite) mot(ctx, "20 m", 80, 10, 11, Y, N); },
    turbo(ctx, s) { const t = s % 2.8, u = borne((t - 0.7) / 1.4, 0, 1), za = 1.4 + 2.6 * u * u, S = coupe(ctx, "nuit", s, 2.2 + s * 1.2), d = 2.2 + s * 1.2, X = 58 + 62 * u * u; S.corps(-1, 0, (X - 80) / 23.5, 0, S.pose("crawl", frac(t / (u > 0 ? 0.42 : 0.7)), Math.floor(t / (u > 0 ? 0.42 : 0.7)) % 2, s), { bonnet: R, bande: Y, maillot: R }, 1); if (u > 0) for (let i = 0; i < 5; i++) { const x = X - 58 - (i * 13 + s * 120) % 34; ctx.strokeStyle = "rgba(255,214,90,.95)"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, 27 + i * 3); ctx.lineTo(x - 14, 27 + i * 3); ctx.stroke(); } S.nageur(78, S.pose("crawl", frac(t / 0.6), Math.floor(t / 0.6) % 2, s)); S.devant(); S.cible(36, null); S.cible(124, 0.6 - t % 0.6); const bas = t % 0.6 > 0.5 || t % 0.6 < 0.1; doigt(ctx, bas ? 131 : 142, bas ? 109 : 98, bas); },
    tete(ctx, s) { const t = s % 2.8, zm = 4, z = Math.min(1.05 + t * 1.25, 2.55), za = Math.min(0.9 + t * 0.95, 2.6), S = coupe(ctx, "nuit", s, 2.2, zm), touche = z >= 2.55, po = S.pose(touche ? "touche" : "crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s), X = m => 80 + (m - 2.2) * 23.5; S.corps(-1, 0, za - 2.4, 0, S.pose("crawl", frac(t / 0.7 + 0.4), Math.floor(t / 0.7 + 0.4) % 2, s), { bonnet: "#C4622A", bande: Y, maillot: "#7D69B8" }); S.nageur(X(z) + 2, po, 1); S.devant(touche); S.cible(80, 1.2 - t > -0.16 ? 1.2 - t : null); const bas = t > 1.1 && t < 1.45; doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.12) { ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(80, 16, 13, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, "1", 80, 17, 18, N); } },
  };
  // Au-delà des courses dessinées, le circuit rappelle le geste de sa course ; au lac, l'art de s'abriter.
  function regles(n) { const t = tour(n); logoImg(); return t.n < COURSES.length ? CARTES[t.i] : t.i === 6 ? CARTES.abri : CARTES[t.i].slice(0, 1); }

  // Pour le banc : une image d'un geste, dans l'une des deux vues ; u : avancée du geste.
  function planche(ctx, vue, nage, u, lieu) {
    const T1 = { crawl: 1.48, dos: 1.8, brasse: 1.4, papillon: 1.24 }[nage] || 1, tps = u * T1, c = (u * 2) % 2, k = Math.floor(c), sp = nage === "coulee" || nage === "culbute" || nage === "mains", f = A => nage === "crawl" || nage === "dos" ? A.pose(nage, c - k, k, tps, { tete: nage === "crawl" && !k && c > 0.2 && c < 0.9 }) : nage === "brasse" || nage === "papillon" ? A.pose(nage, u * 2, 0, tps, { tete: 1 }) : nage === "debout" ? A.debout(u < 0.5) : A.pose(nage, u, 0, tps, {}), col = Object.assign({ v: 1.9 }, MOI);
    if (vue === "cote") { const S = coupe(ctx, lieu, tps, tps * 1.9, undefined, 32, 56), po = f(S), y = sp ? 22 : po.air ? -14 : 0; S.ecume(0, 0, 0, 0, 0); S.nageur(88, po, 1, 0, y, col); S.devant(); return; }
    const S = scene(ctx, lieu, tps, { CY: -22, PHI: 0.58, F: 240 }), po = f(S); S.eau(tps * 1.9); S.cordes(tps * 1.9); if (!sp && !po.air) S.sillage(0, 0.2, 0, 1.9); S.nageur(0, 0.2, po, sp || po.air ? 0 : 1.9, col, 0, sp ? -0.6 : po.air ? 0.5 : 0);
  }

  PharmacoArcadeNiveaux.natation = {
    // « virages » compte aussi les relais et les bouées bien passés ; « pointe » est en centimètres par seconde.
    stats: [{ cle: "metres", nom: "Mètres nagés" }, { cle: "parfaits", nom: "Gestes parfaits" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "virages", nom: "Virages, relais et bouées réussis" }, { cle: "victoires", nom: "Courses gagnées" }, { cle: "pointe", nom: "Pointe de vitesse (cm/s)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles,
    jouer,
    _planche: planche, _coeur: { creer, vit, PALIERS, pas, score, enVue, precision, tour, attendu, appui, relache, monter: monter1, ligneIdeale, rival, REG, NAGES, COURSES, DUR },
  };
})();
