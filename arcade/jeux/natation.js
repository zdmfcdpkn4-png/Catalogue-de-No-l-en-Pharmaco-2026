/* Le meeting du bain-marie : la natation de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est une course : séries au temps, demi-finales et finales à la place. Quatre nages, quatre gestes différents :
   crawl (un bras après l'autre), brasse (tenir, relâcher, glisser), dos (suivre la bulle du doigt), papillon (deux temps, une pause) ;
   puis quatre nages, relais de brigade et eau libre (le doigt donne le cap et l'allure).
   Le cœur (règles, nages, concurrents) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/natation-etalon.js).
   L'image est une vraie perspective : le bassin, les lignes d'eau, les plots et les nageurs sont placés en mètres, puis projetés.
   Deux vues, une par niveau : trois quarts plongeante, ou de côté à travers la vitre du bassin (profil : niveaux 2, 4, 8 et 11), avec les cibles sous les pouces.
   Une série de gestes parfaits (sept pile au centre, six au dos, cinq en brasse) soulève la vague, qui porte le nageur ; la cadence monte à la relance et au sprint. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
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
    fen: 0.1, bon: 0.2, rythme: 0.38, respT: 0.2, respGain: 26, respCout: 0.05, o2Dur: 35, effMin: 0.6, tasse: 1.4,
    marques: [1.2, 2.6], reacMin: 0.1, reacBonne: 0.35, reacLente: 1, reacMax: 1.4, faux: 1, vol: 0.55, volDist: 3.2, vPlonge: [2.5, 3.4],
    kSous: 0.085, vRep: 2.05, vRepFen: [0.2, 0.26], vRemonte: 1.35, airSous: 6, sousMin: 0.3,
    zone: 2.1, ideal: 0.9, idFen: 0.4, mur: 0.28, virage: 0.65, vPousse: 3.1, choc: 1.2, relTot: 0.3, relBon: 0.3, relMax: 1.2, relFaute: 1.5,
    barriere: 14, vague: 2.4, kVague: 0.72,   // vague : une série de gestes parfaits (palier) soulève une vague qui porte le nageur (s, part du freinage)
  };
  // Les concurrents : des formes galéniques, un bonnet et une façon de courir chacun (tempo : + part vite, - finit fort).
  const RIVAUX = [
    { nom: "Gélule", a: R, b: C, tempo: 0.03 }, { nom: "Sirop", a: "#C4622A", b: Y, tempo: -0.03 }, { nom: "Comprimé", a: C, b: "#B8B2D6", tempo: 0 },
    { nom: "Pommade", a: G, b: "#BFE8D3", tempo: -0.015 }, { nom: "Ampoule", a: B, b: "#FFFFFF", tempo: 0.045 }, { nom: "Collyre", a: V, b: C, tempo: 0.015 },
    { nom: "Granule", a: P, b: "#FFFFFF", tempo: -0.045 }, { nom: "Pastille", a: "#2E8FA8", b: Y, tempo: 0 },
  ];
  // Les courses. lb : longueur du bassin ; nages : une par longueur ; tq : temps de qualification (s), étalonné par simulation ;
  // tp, mm, bn : temps, multiplicateur moyen et bonus de la course parfaite, qui servent au score seulement ; court : son nom quand le circuit y revient ; k : place à obtenir (sans k : qualification au temps, ligne verte sur l'eau).
  // profil : la course est vue de côté, à travers la vitre du bassin ; la vue ne change jamais en cours de niveau.
  const COURSES = [
    { titre: "Séries : 80 m crawl", court: "80 m crawl", lieu: "ecole", lb: 40, nages: ["crawl", "crawl"], tq: 53.8, tp: 41.9, mm: 3.01, bn: 6 },
    { titre: "Séries : 80 m brasse", court: "80 m brasse", lieu: "bain", lb: 40, profil: 1, nages: ["brasse", "brasse"], tq: 52, tp: 42.6, mm: 2.89, bn: 6, nouveau: "La brasse, vue de côté : tenez, relâchez, laissez glisser" },
    { titre: "Demi-finale : 80 m dos", court: "80 m dos", lieu: "terrasse", lb: 40, nages: ["dos", "dos"], tq: 55.8, tp: 44.5, mm: 3.03, bn: 6, k: 3, nouveau: "Le dos : gardez le doigt sur la bulle qui se balance" },
    { titre: "Finale : 80 m papillon", court: "80 m papillon", lieu: "olympique", lb: 40, profil: 1, nages: ["papillon", "papillon"], tq: 46.1, tp: 43, mm: 3.08, bn: 6, k: 3, nouveau: "Le papillon, vu de côté : deux temps rapprochés, une pause" },
    { titre: "Séries : 140 m quatre nages", court: "140 m 4 nages", lieu: "froid", lb: 35, nages: ["papillon", "dos", "brasse", "crawl"], tq: 80.4, tp: 76.1, mm: 3.51, bn: 9, air: 1.15, nouveau: "Une nage par longueur, dans une eau à 4 °C" },
    { titre: "Le relais de brigade, 4 x 35 m", court: "le relais", lieu: "olympique", lb: 35, relais: 1, nages: ["dos", "brasse", "papillon", "crawl"], tq: 77, tp: 73, mm: 3.43, bn: 9, k: 3, nouveau: "Le relais : partez quand la main touche, jamais avant" },
    { titre: "Eau libre : la traversée du lac", court: "le lac", lieu: "lac", libre: { L: 150, bouees: 7, meduses: 0, courants: 0 }, tq: 76.7, tp: 73.1, mm: 2.71, bn: 6.5, k: 4, nouveau: "Le doigt donne le cap ; plus haut, plus vite" },
    { titre: "Finale de nuit : 130 m crawl", court: "130 m crawl", lieu: "nuit", lb: 65, profil: 1, nages: ["crawl", "crawl"], tq: 72.8, tp: 67.8, mm: 3.31, bn: 6, k: 2, sprint: 20, nouveau: "Grand bassin vu de côté, et la cadence monte sur 20 m" },
    { titre: "Le bain de glace : 120 m brasse", court: "le bain de glace", lieu: "froid", lb: 60, nages: ["brasse", "brasse"], tq: 69.8, tp: 65.1, mm: 3.15, bn: 6, k: 2, air: 1.4, nouveau: "Eau glacée : le souffle file bien plus vite" },
    { titre: "Eau libre : la baie au couchant", court: "la baie", lieu: "baie", libre: { L: 150, bouees: 8, meduses: 9, courants: 3 }, tq: 84.6, tp: 78.6, mm: 2.29, bn: 6, k: 3, nouveau: "Des courants de travers et des méduses" },
    { titre: "Finale du relais, 4 x 35 m", court: "le relais de nuit", lieu: "nuit", lb: 35, relais: 1, profil: 1, nages: ["papillon", "dos", "brasse", "crawl"], tq: 77, tp: 71.9, mm: 3.5, bn: 9, k: 1, sprint: 12, nouveau: "Une seule brigade sur la première marche" },
    { titre: "Grande finale : l'ordre au hasard", court: "l'ordre au hasard", lieu: "nuit", lb: 30, hasard: 5, tq: 86, tp: 79.6, mm: 3.54, bn: 10.5, k: 1, sprint: 12, nouveau: "Cinq longueurs, la nage tirée au sort à chaque mur" },
  ];
  const SUITE = [3, 4, 6, 5, 8, 7, 9, 10, 11];   // au-delà des courses dessinées, le circuit reprend, plus relevé à chaque fois
  // Leurs temps à battre, étalonnés un par un pour que la dureté monte sans marche ; chaque tour complet du circuit les resserre encore.
  const CIRCUIT = [44.6, 78.7, 76.4, 74.6, 66.6, 69.6, 81.6, 74.4, 82.6];
  const DUR = { apres: 0.985, fenetre: 0.985 };
  // Le niveau n : la course, son objectif et sa dureté (fenêtres un peu plus étroites, cadence un peu plus vive).
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = COURSES.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = COURSES[i], sup = Math.max(0, n - M + 1), t = Object.assign({}, c);
    t.n = n; t.i = i; t.dur = Math.max(0.72, Math.pow(DUR.fenetre, n));
    if (n >= M) { t.titre = "Circuit " + (n - M + 1) + " : " + c.court; const tour2 = Math.floor((n - M) / SUITE.length); t.tq = CIRCUIT[(n - M) % SUITE.length] * Math.pow(DUR.apres, tour2); t.k = Math.min(c.k || 2, 2); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "Le circuit reprend, plus relevé : " + (c.libre ? "eau libre" : c.relais ? "relais" : "bassin") + ", place visée " + rang(t.k); }
    const temps = Math.floor(t.tq) + (t.tq % 1 ? "," + Math.round(t.tq % 1 * 10) : "") + " s";
    t.objectif = !t.k ? "Finir en moins de " + temps + ", devant la ligne verte" : t.k === 1 ? "Gagner la course" : "Finir dans les " + t.k + " premiers" + (t.relais ? ", à quatre nageurs" : "");
    return t;
  }
  const alea = s => { s.graine = (Math.imul(s.graine, 1103515245) + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
  function creer(n, graine, elan) {
    const T = tour(n), s = {
      n, T, D: T.dur, graine: (Math.abs(Math.floor(graine || 1)) % 0x7fffffff) || 7, t: 0, acc: 0, tc: 0, tp: 0, phase: "fiche", tm: 0, signal: 0, parti: false, faux: 0, penal: 0,
      L: 0, d: 0, v: 0, o2: 100, rythme: 0, premier: true, c: 9, cote: 0, tenu: null, tete: false, charge: null, temps: 0, haut: false, phi: 0, doigt: 0, allure: 0.5, q: 0, demi: { t: 0, q: 0, p: 0 }, ratees: 0,
      minuteur: 0, cul: null, sousT: 0, vEntree: 0, x: 0, vx: 0, choque: 0, abri: false, gestes: 0, serie: 0, vague: 0, mult: elan ? 1.5 : 1, somme: 0, bonus: 0, fautes: 0, vus: 0, pile: false, frappes: [], msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, arrivee: false, tA: 0, place: 0,
      stats: { metres: 0, parfaits: 0, serie: 0, virages: 0, victoires: 0, pointe: 0 },
    };
    if (T.libre) { s.lib = 1; s.nages = ["libre"]; s.LB = T.libre.L; parcours(s); } else {
      s.LB = T.lb; s.nages = T.nages;
      // Tirage de la grande finale : jamais deux fois la même nage de suite.
      if (T.hasard) { const M = ["crawl", "brasse", "dos", "papillon"]; s.nages = []; while (s.nages.length < T.hasard) { const x = M[Math.floor(alea(s) * 4)]; if (x !== s.nages[s.nages.length - 1] && s.nages.filter(y => y === x).length < 2) s.nages.push(x); } }
    }
    s.total = s.LB * s.nages.length;
    // Les temps des concurrents s'étagent autour du temps à battre : le k-ième concurrent est celui qu'il faut devancer.
    const nb = s.lib ? 7 : 5, k = T.k || 3, dep = Math.floor(alea(s) * RIVAUX.length); s.riv = [];
    for (let i = 0; i < nb; i++) { const m = i < k - 1 ? 1 - 0.034 * (k - 1 - i) : 1 + 0.027 * (i - k + 1), r = RIVAUX[(dep + i * 3) % RIVAUX.length]; s.riv.push(Object.assign({ T: T.tq * m * (1 + (alea(s) - 0.5) * 0.012), i }, r)); }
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
    for (let i = 0; i < D.meduses; i++) { const z = 14 + (D.L - 24) * (i + alea(s) * 0.7) / D.meduses, m = ligneIdeale(s, z); s.meduses.push({ x: m + (alea(s) < 0.5 ? -1 : 1) * (0.3 + alea(s) * 1.1), z, r: 0.5, touchee: 0 }); }
  }
  // La trajectoire d'un bon nageur : elle frôle chaque bouée du bon côté.
  function ligneIdeale(s, z, marge) {
    const P0 = [{ x: 0, z: 0 }].concat(s.bouees.map(b => ({ x: b.x + b.cote * (marge || 0.8), z: b.z })), [{ x: 0, z: s.LB }]);
    for (let i = 1; i < P0.length; i++) if (z <= P0[i].z) return mel(P0[i - 1].x, P0[i].x, doux((z - P0[i - 1].z) / (P0[i].z - P0[i - 1].z)));
    return 0;
  }
  // Où en est un concurrent au temps de course tc.
  function rival(s, r, tc) {
    const u0 = borne((tc - 0.2) / (r.T - 0.2), 0, 1), u = borne(u0 + r.tempo * Math.sin(Math.PI * u0), 0, 1);
    if (u >= 1) return { L: s.nages.length - 1, d: s.LB, D: s.total, fini: true };
    if (tc < 0.2) return { L: 0, d: 0, D: 0, pret: true };
    let L = 0; while (L < s.nages.length - 1 && u >= s.poids[L + 1]) L++;
    const w = (u - s.poids[L]) / (s.poids[L + 1] - s.poids[L]), d = s.LB * borne(w + (s.lib ? 0.01 : 0.055) * Math.sin(Math.PI * w), 0, 1);
    return { L, d, D: L * s.LB + d };
  }
  const nage = s => s.nages[s.L], fait = s => s.L * s.LB + Math.min(s.LB, s.d), moment = s => s.tc + s.penal;
  const place = s => 1 + s.riv.filter(r => s.arrivee ? r.T < s.tA : rival(s, r, moment(s)).D > fait(s)).length;
  // La relance : sur les longues longueurs, la cadence monte pendant huit mètres, au milieu.
  const relance = s => !s.lib && s.LB >= 40 && s.d > s.LB * 0.5 && s.d < s.LB * 0.5 + 8;
  const cadence = s => { const der = s.T.sprint && s.L === s.nages.length - 1 && s.LB - s.d < s.T.sprint + 0.01; return (der ? 0.86 : relance(s) ? 0.88 : 1) * (s.lib ? 1 : 1 + 0.06 * Math.sin(s.d * 0.4 + s.L)) * (1 - 0.004 * Math.min(20, s.n)); };
  const eff = s => (s.o2 >= REG.o2Dur ? 1 : REG.effMin + (1 - REG.effMin) * Math.max(0, s.o2) / REG.o2Dur) * (1 + (NAGES[nage(s)].rythme || REG.rythme) * s.rythme);
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c; };   // c : 1 bien, 0 neutre, -1 faute
  // Le multiplicateur, de x1 à x4 : un demi-point par série de gestes parfaits (sept pile au centre, six au dos, cinq en brasse, sans geste manqué entre eux), un point au virage ou au relais pile ;
  // il ne bouge pas sur un geste moyen, retombe à x1 sur une faute franche, et vaut moitié moins quand le souffle est au rouge.
  const monte = (s, k) => { const m = Math.min(4, s.mult + k); if (m !== s.mult) { s.mult = m; s.evt.push("mult"); } };
  const chute = s => { s.fautes++; if (s.mult > 1) { s.mult = 1; s.evt.push("chute"); } };
  const effectif = s => s.o2 < REG.o2Dur ? Math.max(1, s.mult / 2) : s.mult;
  const moyenne = s => fait(s) > 0 ? s.somme / fait(s) : 1;
  // Suivre l'anneau, pas un métronome : six intervalles identiques à un centième près, aucun doigt ne sait le faire.
  function mecanique(s) { const F = s.frappes; F.push(s.t); if (F.length > 7) F.shift(); if (F.length < 7) return false; let a = 9, b = 0; for (let i = 1; i < 7; i++) { const d = F[i] - F[i - 1]; a = Math.min(a, d); b = Math.max(b, d); } return b - a < 0.0085; }
  // Un geste jugé : parfait, correct ou manqué. La série de gestes parfaits installe le rythme, qui donne de l'élan.
  function juger(s, q, pts, mot) {
    if (q >= 1) { s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.rythme = Math.min(1, s.rythme + 0.07); s.gestes += pts; if (s.serie === 1) s.vus = 0; if (s.pile) s.vus++; if (s.vus >= (NAGES[nage(s)].palier || 7)) { s.vus = 0; s.gestes += 20; s.vague = REG.vague; monte(s, 0.5); s.evt.push("vague"); } else if (mot) dire(s, mot, 1); }
    else if (q >= 0.7) s.rythme = Math.max(0, s.rythme - 0.05), s.serie = 0; else { s.serie = 0; s.rythme = Math.max(0, s.rythme - 0.22); if (q < 0.6) chute(s); }
    s.q = q;
  }
  const qualite = (s, ec) => { const f = REG.fen * s.D; s.pile = Math.abs(ec) <= f * 0.5; const g = NAGES[nage(s)], b = (g.bon || REG.bon) * s.D; return Math.abs(ec) <= f ? 1 : Math.abs(ec) <= b ? g.presque || 0.75 : ec < 0 ? Math.max(0.1, 0.7 - 2 * (-ec - b)) : 0.65; };
  const pousser = (s, q, part) => { const g = NAGES[nage(s)]; if (q < 0.45 && s.c < 0.6) s.v *= 0.93;   // taper sans regarder brasse de l'eau et freine
    s.v += q * part * eff(s) * g.e * Math.max(0, 1 - s.v / g.vl); };
  const zoneMur = s => !s.lib && s.phase === "nage" && s.LB - s.d <= REG.zone;
  const presMur = s => !s.lib && s.LB - s.d <= REG.zone + 1.1;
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
    if (dm <= REG.zone + 1.1) { const v = Math.max(0.6, s.v); return passage(s) ? { t: "relais", dans: dm / v, sur: 1.2 } : { t: "mur", dans: (dm - REG.ideal) / v, sur: 1.2 }; }
    const ca = cadence(s), n = nage(s);
    if (n === "crawl") return { t: "crawl", cote: s.premier ? s.cote : 1 - s.cote, dans: s.premier ? -s.c : g.T * ca - s.c, sur: g.T * ca };
    if (n === "brasse") return s.charge !== null ? { t: "tenir", dans: g.T * ca - s.charge, sur: g.T * ca } : { t: "glisse", dans: s.premier ? -s.c : g.G * ca - s.c, sur: g.G * ca };
    if (n === "papillon") return { t: "papillon", temps: s.temps, dans: s.premier ? -s.c : (s.temps ? g.Ts : g.T) * ca - s.c, sur: (s.temps ? g.Ts : g.T) * ca };
    return { t: "dos", bulle: Math.sin(s.phi) };
  }
  const versPlot = s => { s.phase = "marques"; s.tm = 0; s.parti = false; s.signal = REG.marques[0] + alea(s) * (REG.marques[1] - REG.marques[0]); };
  function plonger(s, r) { const q = 1 - borne((r - REG.reacBonne) / (REG.reacLente - REG.reacBonne), 0, 1); s.vEntree = mel(REG.vPlonge[0], REG.vPlonge[1], q); s.phase = "vol"; s.minuteur = REG.vol; s.d = 0; s.evt.push("plonge"); return q; }
  function reprendre(s) { s.phase = "nage"; s.premier = true; s.c = 0; s.temps = 0; s.charge = null; s.tenu = null; s.tete = false; s.phi = 0; s.demi = { t: 0, q: 0, p: 0 }; s.ratees = 0; s.evt.push("sort"); }
  // Le joueur appuie. cote : 0 à gauche, 1 à droite (ne sert qu'au crawl).
  function appui(s, cote) {
    if (s.fini) return;
    if (s.phase === "fiche") { if (s.tp > 0.7) versPlot(s); return; }
    if (s.phase === "marques") {
      if (s.tm < 0.35) return;
      if (s.tm < s.signal + REG.reacMin) { if (s.faux >= 2) return; s.faux++; s.penal += REG.faux; s.serie = 0; chute(s); dire(s, "Faux départ, 1 s de pénalité", -1); s.evt.push("faux"); versPlot(s); return; }
      const r = s.tm - s.signal, q = plonger(s, r); if (q >= 1) { s.gestes += 30; s.bonus++; monte(s, 0.5); dire(s, "Départ canon", 1); } else dire(s, "Réaction : " + virgule(r, 2) + " s", 0); return;
    }
    if (s.phase === "coulee") {
      if (s.sousT < REG.sousMin) return;
      const ec = s.v - REG.vRep;
      if (ec > REG.vRepFen[1]) { s.v *= 0.93; dire(s, "Remontée trop tôt", -1); } else if (ec < -REG.vRepFen[0]) dire(s, "Remontée tardive", 0); else { s.gestes += 30; s.bonus += 0.5; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.15); dire(s, "Belle coulée", 1); }
      reprendre(s); if (nage(s) === "crawl") geste(s, cote); else if (nage(s) === "papillon") geste(s, cote); return;
    }
    if (s.phase === "attente") return elancer(s, s.tm);
    if (s.phase !== "nage" || s.lib) return;
    if (zoneMur(s)) return tourner(s);
    geste(s, cote);
  }
  function geste(s, cote) {
    const n = nage(s), g = NAGES[n], ca = cadence(s);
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
    const dm = s.LB - s.d, v = Math.max(s.v, 0.8), ec = dm - REG.ideal;
    if (passage(s)) { if (dm / v > REG.relTot) { s.penal += REG.relFaute; s.serie = 0; chute(s); dire(s, "Relais volé, 1,5 s de pénalité", -1); s.evt.push("faux"); } return elancer(s, 0, dm / v); }
    const parfait = Math.abs(ec) <= REG.idFen * s.D, q = parfait ? 1 : ec > 0 ? 1 - 0.65 * borne((ec - REG.idFen) / (REG.zone - REG.ideal - REG.idFen), 0, 1) : 0.6;
    if (s.L === s.nages.length - 1) { s.phase = "allonge"; s.cul = { q, parfait }; if (parfait) { s.gestes += 30; s.bonus++; s.stats.parfaits++; dire(s, "Touche parfaite", 1); } return; }
    if (parfait) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.1); s.bonus++; monte(s, 1); dire(s, "Virage pile !", 1); } else dire(s, ec > 0 ? "Virage pris de loin" : "Virage au ras du mur", 0);
    s.cul = { d0: s.d, q, duree: REG.virage + Math.max(0, dm - 1.3) / v }; s.phase = "virage"; s.minuteur = s.cul.duree; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("virage");
  }
  // Le relais : le nageur suivant s'élance. r : temps perdu après la touche ; avance : temps qui manquait encore à l'arrivant.
  function elancer(s, r, avance) {
    if (avance !== undefined) s.tc += avance; const ok = r <= REG.relBon && (avance === undefined || avance <= REG.relTot);
    s.L++; const q = plonger(s, r < REG.relBon ? 0 : REG.reacBonne + (r - REG.relBon) * 0.9); s.o2 = 100; s.serie = ok ? s.serie : 0; s.rythme *= 0.5;
    if (ok) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; s.bonus++; monte(s, 1); dire(s, "Relais pile !", 1); } else if (avance === undefined && q < 1) dire(s, "Relais tardif", 0);
  }
  const boire = s => { s.phase = "tasse"; s.minuteur = REG.tasse; s.o2 = 0; s.charge = null; s.tenu = null; s.tete = false; s.rythme = 0; s.serie = 0; chute(s); dire(s, "La tasse ! Pensez à respirer", -1); s.evt.push("tasse"); };
  function finir(s, reste) {
    s.arrivee = true; s.d = s.LB; s.tA = moment(s) - (reste || 0); s.place = place(s); s.reussi = s.tA <= s.cible; if (!s.fautes) { s.bonus += 2; if (s.reussi) dire(s, "Sans faute !", 1); } s.fini = true; s.phase = "fin"; s.evt.push("arrivee");
    if (s.place === 1) s.stats.victoires = 1;
  }
  function pasLibre(s, dt) {
    // Allure : au-delà de la moitié, on puise dans le souffle ; à l'abri d'un concurrent, l'eau est plus facile.
    s.abri = s.riv.some(r => { const p = rival(s, r, moment(s)); return !p.fini && p.D - s.d > 0.9 && p.D - s.d < 3.4 && Math.abs(xRival(s, r, p.D) - s.x) < 0.75; });
    const a = borne(s.allure, 0, 1), cible = (1.5 + 0.75 * a + (s.abri ? 0.16 : 0)) * (s.o2 < 20 ? 0.85 : 1) * (s.choque > 0 ? 0.5 : 1);
    s.v += (cible - s.v) * Math.min(1, 1.6 * dt); s.choque = Math.max(0, s.choque - dt);
    s.vx += (borne(s.doigt, -1, 1) * 1.35 - s.vx) * Math.min(1, 5 * dt);
    let pousse = 0; for (const c of s.courants) if (s.d > c.z0 && s.d < c.z1) pousse = c.p;
    s.x = borne(s.x + (s.vx + pousse) * dt, -7, 7); s.o2 = Math.min(100, s.o2 - (s.abri ? 0.6 : 1) * (18 * a * a - 5) * dt);
    s.c += dt * (0.7 + 0.6 * a); const avant = s.d; s.d += Math.sqrt(Math.max(0.2, s.v * s.v - s.vx * s.vx * 0.55)) * dt;
    for (const b of s.bouees) if (!b.etat && s.d >= b.z) {
      const e = (s.x - b.x) * b.cote;
      if (e < 0.25) { b.etat = -1; s.penal += 3; s.serie = 0; chute(s); dire(s, "Bouée manquée, 3 s de pénalité", -1); s.evt.push("faux"); }
      else { b.etat = 1; const ras = e < 1.15; s.gestes += ras ? 60 : 20; if (ras) { s.stats.virages++; s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.bonus += 0.5; monte(s, 0.5); } dire(s, ras ? "Au ras de la bouée" : "Bouée passée", 1); s.evt.push("ok"); }
    }
    for (const m of s.meduses) if (!m.touchee && Math.hypot(m.x - s.x, m.z - s.d - 0.3) < m.r + 0.25) { m.touchee = 1; s.choque = 1.3; s.o2 = Math.max(5, s.o2 - 12); s.serie = 0; chute(s); dire(s, "Aïe, une méduse", -1); s.evt.push("faux"); }
    if (s.o2 <= 0) boire(s); else if (s.d >= s.LB) finir(s, (s.d - s.LB) / Math.max(0.5, (s.d - avant) / dt));
  }
  const xRival = (s, r, z) => s.lib ? ligneIdeale(s, z, 0.9 + Math.abs(r.ecart) * 0.3) + r.ecart * (z < 8 ? 1 - z / 14 : 0.43) + Math.sin(z * 0.21 + r.i * 2) * 0.35 : 0;
  function unPas(s) {
    const dt = PAS;
    if (s.phase === "fiche") { s.tp += dt; if (s.tp > 14) versPlot(s); return; }
    s.t += dt;
    if (s.phase === "marques") { s.tm += dt; if (s.tm >= s.signal) { if (!s.parti) { s.parti = true; s.evt.push("bip"); } s.tc += dt; if (s.tm - s.signal > REG.reacMax) plonger(s, REG.reacMax); } return; }
    s.tc += dt;
    if (moment(s) > s.cible + REG.barriere) { s.fini = true; s.phase = "fin"; s.tA = moment(s); s.place = place(s); dire(s, "Hors délai", -1); return; }
    const kAir = (s.T.air || 1), av = s.d;
    if (s.phase === "vol") { s.minuteur -= dt; s.d = REG.volDist * (1 - Math.max(0, s.minuteur) / REG.vol); if (s.minuteur <= 0) { s.v = s.vEntree; s.sousT = 0; s.phase = s.lib ? "nage" : "coulee"; s.evt.push("entre"); } }
    else if (s.phase === "coulee") { s.sousT += dt; s.v -= REG.kSous * s.v * s.v * dt; s.d += s.v * dt; s.o2 -= REG.airSous * kAir * dt; if (s.o2 <= 0) boire(s); else if (s.v < REG.vRemonte) { dire(s, "Remontée tardive", 0); reprendre(s); } }
    else if (s.phase === "nage" && s.lib) pasLibre(s, dt);
    else if (s.phase === "nage") {
      const n = nage(s), g = NAGES[n]; s.c += dt;
      if (n === "crawl" && s.tenu !== null) { s.tenu += dt; if (!s.tete && s.tenu >= REG.respT) { s.tete = true; s.o2 = Math.min(100, s.o2 + REG.respGain); s.v *= 1 - REG.respCout; s.evt.push("souffle"); } }
      if (n === "brasse" && s.charge !== null) { s.charge += dt; if (s.charge > 2.2 * g.T) relache(s); }
      if (n === "papillon" && s.c > 0.45) s.tete = false;
      if (n === "dos") {
        s.phi += dt * 6.2832 / (g.T * cadence(s));
        const e = Math.abs(borne(s.doigt, -1.3, 1.3) - Math.sin(s.phi)), tol = 0.27 * s.D, q = e <= tol ? 1 : Math.max(0.08, 1 - (e - tol) * 1.7);
        s.v += g.a * q * eff(s) * dt * Math.max(0, 1.6 - s.v / 2.6); s.demi.t += dt; s.demi.q += q * dt; if (e <= tol * 0.6) s.demi.p += dt; s.suivi = q;
        // Chaque demi-balancement est un coup de bras, jugé sur le suivi moyen.
        if (s.demi.t >= g.T * cadence(s) / 2) { const m = s.demi.q / s.demi.t; s.pile = s.demi.p / s.demi.t > 0.85; if (!presMur(s)) juger(s, m > 0.87 ? 1 : m > 0.62 ? 0.75 : 0.4, 8); if (m <= 0.62) { s.ratees++; if (s.ratees > 2) dire(s, "Suivez la bulle", -1); } else s.ratees = 0; s.demi = { t: 0, q: 0, p: 0 }; s.cote = 1 - s.cote; s.evt.push("coup"); }
      }
      s.vague = Math.max(0, s.vague - dt); s.v = Math.max(0.15, s.v - g.k * (s.vague > 0 ? REG.kVague : 1) * (n === "brasse" && s.charge !== null ? 1.25 : 1) * s.v * s.v * dt); s.d += s.v * dt; s.o2 = Math.min(100, s.o2 - g.air * (g.air > 0 ? kAir : 1 / kAir) * dt);
      if (s.o2 <= 0) boire(s);
      else if (s.L === s.nages.length - 1) { if (s.d >= s.LB) finir(s, (s.d - s.LB) / s.v); }
      else if (passage(s)) { if (s.d >= s.LB) { s.d = s.LB; s.phase = "attente"; s.tm = 0; s.charge = null; } }
      else if (s.LB - s.d <= REG.mur) { dire(s, "Le mur !", -1); s.serie = 0; chute(s); s.rythme *= 0.5; s.cul = { d0: s.d, q: 0.3, duree: REG.choc, choc: true }; s.phase = "virage"; s.minuteur = REG.choc; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("faux"); }
    }
    else if (s.phase === "tasse") { s.minuteur -= dt; s.v = Math.max(0.1, s.v - 1.4 * s.v * dt); s.d = Math.min(s.LB - REG.mur - 0.02, s.d + s.v * dt); if (s.minuteur <= 0) { s.o2 = 48; reprendre(s); } }
    else if (s.phase === "virage") { s.minuteur -= dt; s.d = mel(s.cul.d0, s.LB, doux(1 - s.minuteur / s.cul.duree)); if (s.minuteur <= 0) { s.L++; s.d = 0; s.v = REG.vPousse * (0.5 + 0.5 * s.cul.q); s.phase = "coulee"; s.sousT = 0; s.evt.push("pousse"); } }
    else if (s.phase === "attente") { s.tm += dt; if (s.tm > REG.relMax) elancer(s, s.tm); }
    else if (s.phase === "allonge") { s.v = Math.max(0.6, s.v - 0.14 * s.v * s.v * dt); s.d += s.v * dt; const but = s.LB - (s.cul.parfait ? 0.75 : 0.45); if (s.d >= but) finir(s, (s.d - but) / s.v); }
    s.somme += Math.max(0, Math.min(s.LB, s.d) - Math.min(s.LB, av)) * effectif(s); s.stats.pointe = Math.max(s.stats.pointe, Math.round(s.v * 100)); if (s.d > av) s.stats.metres = Math.floor(fait(s));
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score : la part du chrono, multipliée par le multiplicateur moyen de la course, plus les bonus de risque ; puis tout est ramené
  // à l'échelle commune. Qualification au plus juste et sans éclat : 1 000 points, fois le coefficient du niveau ; course parfaite : 2 500.
  // La course parfaite de chaque niveau est mesurée par simulation : tp (temps), mm (multiplicateur moyen), bn (bonus).
  function score(s) {
    const coef = 1 + s.n / 2, T = s.T; if (!s.reussi) return Math.round((600 * fait(s) / s.total + Math.min(300, s.gestes / 2)) * coef / 10) * 10;
    const chrono = borne((s.cible - s.tA) / Math.max(1, s.cible - T.tp), 0, 1), mult = borne((moyenne(s) - 1) / (T.mm - 1), 0, 1.1), bonus = borne(s.bonus / T.bn, 0, 1);
    return Math.round(Math.min(3000, 1000 * (1 + 0.35 * Math.pow(chrono, 1.4)) * (1 + 0.6 * Math.pow(mult, 1.3)) + 340 * bonus * bonus) * coef / 10) * 10;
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
  let LOGO = null;
  const logoImg = () => { if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } return LOGO; };
  function objets(E) {
    const { ctx, P3, houle, lieu, lib } = E, LI = LIEUX[lieu], SOIR = !!LI.soir, PEAU0 = "#F3CDA8", logo = logoImg();
    // La lumière du lieu : au couchant, tout ce qui est face à nous est à contre-jour, bordé de lumière chaude.
    const AM = AMBIANCES[lieu], amb = AM ? c => teinte(c, AM[0], AM[1]) : c => c, REFLET = SOIR ? "255,190,112" : "255,255,255", MOUSSE = SOIR ? "255,206,190" : "255,255,255", cote = SOIR ? 0.32 : -0.2;
    // Ce qui flotte se mire dans l'eau : des barres sombres et brisées, qui viennent vers nous.
    const mirer = (x, y, l, h, coul, n) => { ctx.fillStyle = coul; ctx.beginPath(); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, X = x + Math.sin(E.te * 2.6 + i * 1.9) * l * 0.16 * (0.4 + u), L = l * (1 - u * 0.55) * (0.8 + 0.2 * Math.sin(E.te * 3.1 + i * 2.7)); ctx.moveTo(X + L, y + u * h); ctx.ellipse(X, y + u * h, L, h / n * 0.42, 0, 0, 6.3); } ctx.fill(); };
    // Un nageur se décrit dans son repère : f vers l'avant, r vers la droite, u vers le haut (mètres).
    function corps(x0, y0, z0, cap, po, col, proche) {
      const sa = Math.sin(cap), ca = Math.cos(cap), K = 1.22, M = (f, r, u) => P3(x0 + (f * sa + r * ca) * K, y0 + u * K, z0 + (f * ca - r * sa) * K), q0 = M(0, 0, 0); if (!q0 || q0[2] < 5 || q0[0] < -90 || q0[0] > W + 90 || q0[1] > H + 120) return;
      col = { bonnet: amb(col.bonnet), bande: amb(col.bande), maillot: amb(col.maillot), logo: col.logo }; const PEAU = amb(PEAU0), e = q0[2] * K, mouille = u => u < -0.05 && y0 < 0.4 ? borne(-u * 2.2 + 0.12, 0, 0.62) : 0;
      const membre = (A, ep, coul) => { const p = A.map(a => M(a[0], a[1], a[2])); if (p.some(q => !q)) return; const m = mouille(A[A.length - 1][2]), c = m ? teinte(coul, LI.eau[1], m) : coul; ctx.lineCap = ctx.lineJoin = "round"; for (const [w, k, d] of proche ? [[ep * e + 2.4, m ? "rgba(38,7,109," + (0.8 - m) + ")" : N, 0], [ep * e, c, 0], [ep * e * (SOIR ? 0.2 : 0.32), "rgba(" + REFLET + "," + (m ? 0.14 : SOIR ? 0.95 : 0.4) + ")", cote * ep * e]] : [[ep * e + 1.6, N, 0], [ep * e, c, 0]]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.beginPath(); p.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0] + Math.abs(d) * (SOIR ? 1 : -0.5), q[1] - Math.abs(d))); ctx.stroke(); } };
      // L'ombre au fond, puis les membres noyés, le tronc, la tête, enfin les bras sortis de l'eau.
      if (lib && y0 < 0.2) mirer(q0[0] - (q0[0] - SOLEIL.x) * -0.03, q0[1] + e * 0.25, e * 0.4, e * 1.5, SOIR ? "rgba(24,12,52,.4)" : "rgba(8,44,66,.34)", 7);
      else if (y0 < 0.2 && proche) { const o = P3(x0 + 0.5, -1.7, z0); if (o) { ctx.fillStyle = "rgba(10,10,70,.2)"; ctx.beginPath(); ctx.ellipse(o[0], o[1], o[2] * 0.38, o[2] * 0.62, 0, 0, 6.3); ctx.fill(); } }
      const membres = []; for (const c of [-1, 1]) { const b = po.bras[c < 0 ? 0 : 1], j = po.jambes[c < 0 ? 0 : 1], ep = [0.02, c * 0.23, po.ro * c * 0.1 + po.ub]; membres.push([[ep, [(ep[0] + b[0]) / 2 + (b[3] || 0), (ep[1] + b[1]) / 2 + c * (b[4] || 0.08), (ep[2] + b[2]) / 2 + (b[5] || 0)], b], 0.115, PEAU, b[2]]); const ha = [-0.62, c * 0.12, po.uh]; membres.push([[ha, j[0], j[1]], 0.15, PEAU, j[1][2] - 0.02]); }
      for (const m of membres) if (m[3] <= 0.02) membre(m[0], m[1], m[2]);
      const E = [M(0.04, -0.2, po.ub - po.ro * 0.1), M(0.04, 0.2, po.ub + po.ro * 0.1), M(-0.34, 0.15, (po.ub + po.uh) / 2), M(-0.66, 0.14, po.uh), M(-0.66, -0.14, po.uh), M(-0.34, -0.15, (po.ub + po.uh) / 2)]; if (E.some(q => !q)) return;
      const trace = L => { ctx.beginPath(); L.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.closePath(); }, mt = po.sous ? 0.24 : 0; ctx.lineJoin = "round";
      trace(E); ctx.strokeStyle = N; ctx.lineWidth = e * 0.16 + (proche ? 2.6 : 1.6); ctx.stroke(); ctx.strokeStyle = ctx.fillStyle = mt ? teinte(PEAU, LI.eau[1], mt) : PEAU; ctx.lineWidth = e * 0.16; ctx.stroke(); ctx.fill();
      // Le maillot, ses bretelles, le creux du dos (ou le torse, sur le dos).
      const mi = [M(-0.2, 0.14, po.ub * 0.7 + po.uh * 0.3), M(-0.2, -0.14, po.ub * 0.7 + po.uh * 0.3)], ma = mt ? teinte(col.maillot, LI.eau[1], mt) : col.maillot; if (mi[0] && mi[1]) { trace([mi[1], mi[0], E[2], E[3], E[4], E[5]]); ctx.strokeStyle = ctx.fillStyle = ma; ctx.lineWidth = e * 0.15; ctx.stroke(); ctx.fill(); if (proche) { ctx.lineWidth = e * 0.055; ctx.beginPath(); ctx.moveTo(mi[1][0], mi[1][1]); ctx.lineTo(mel(E[0][0], E[1][0], 0.25), mel(E[0][1], E[1][1], 0.25)); ctx.moveTo(mi[0][0], mi[0][1]); ctx.lineTo(mel(E[0][0], E[1][0], 0.75), mel(E[0][1], E[1][1], 0.75)); ctx.stroke(); const a = M(0, 0, po.ub), b = M(-0.6, 0, po.uh); if (a && b) { ctx.strokeStyle = "rgba(38,7,109,.2)"; ctx.lineWidth = e * 0.035; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); const d = SOIR ? 1 : 0, i0 = E[d], i1 = E[d ? 2 : 5]; ctx.strokeStyle = "rgba(" + REFLET + "," + (SOIR ? 0.95 : 0.35) + ")"; ctx.lineWidth = e * (SOIR ? 0.034 : 0.05); ctx.beginPath(); ctx.moveTo(i0[0] + e * (d ? 0.055 : 0.04), i0[1] + e * (d ? -0.03 : 0.02)); ctx.lineTo(i1[0] + e * (d ? 0.06 : 0.02), i1[1]); ctx.stroke();
        // Le logo de la pharmacotechnie sur le maillot du joueur, dans l'axe du dos.
        if (col.logo && a && b && logo.complete && logo.naturalWidth) { const R1 = e * 0.165, u = 0.62, X = mel(a[0], b[0], u), Y1 = mel(a[1], b[1], u); ctx.save(); ctx.translate(X, Y1); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2); ctx.scale(1, borne(Math.hypot(b[0] - a[0], b[1] - a[1]) / (e * 0.6), 0.55, 1)); ctx.globalAlpha = po.sous ? 0.75 : 1; ctx.fillStyle = amb(C); ctx.beginPath(); ctx.arc(0, 0, R1 * 1.1, 0, 6.3); ctx.fill(); ctx.drawImage(logo, -R1, -R1, R1 * 2, R1 * 2); if (SOIR) { ctx.fillStyle = "rgba(58,29,88,.28)"; ctx.beginPath(); ctx.arc(0, 0, R1 * 1.1, 0, 6.3); ctx.fill(); } ctx.restore(); } } } }
      const t = M(0.27, po.tr || 0, po.ut); if (t) {
        const r = e * 0.165; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(t[0], t[1], r + (proche ? 1.4 : 0.9), 0, 6.3); ctx.fill();
        const c = mt ? teinte(col.bonnet, LI.eau[1], mt) : col.bonnet; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t[0], t[1], r, 0, 6.3); ctx.fill();
        if (proche) {
          const cou = M(-0.1, 0, po.ub), pivot = cou && Math.hypot(t[0] - cou[0], t[1] - cou[1]) > r * 0.6 ? Math.atan2(t[1] - cou[1], t[0] - cou[0]) + 1.571 : 0; ctx.save(); ctx.translate(t[0], t[1]); ctx.rotate(pivot); ctx.translate(-t[0], -t[1]); ctx.beginPath(); ctx.arc(t[0], t[1], r, 0, 6.3); ctx.clip(); ctx.fillStyle = col.bande; ctx.fillRect(t[0] - r * 0.22, t[1] - r, r * 0.44, r * 2);
          if (po.face) { ctx.fillStyle = PEAU; ctx.beginPath(); ctx.ellipse(t[0], t[1] + r * 0.25, r * 0.78, r * 0.82, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.ellipse(t[0] - r * 0.3, t[1] + r * 0.05, r * 0.27, r * 0.2, 0, 0, 6.3); ctx.ellipse(t[0] + r * 0.3, t[1] + r * 0.05, r * 0.27, r * 0.2, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = B; ctx.fillRect(t[0] - r * 0.4, t[1] - r * 0.03, r * 0.14, r * 0.1); ctx.fillRect(t[0] + r * 0.2, t[1] - r * 0.03, r * 0.14, r * 0.1); ctx.fillStyle = "#8C2F3A"; ctx.beginPath(); ctx.ellipse(t[0], t[1] + r * 0.6, r * 0.2, r * 0.12, 0, 0, 6.3); ctx.fill(); }
          else if (po.cote) { const k = po.cote; ctx.fillStyle = PEAU; ctx.beginPath(); ctx.ellipse(t[0] + k * r * 0.75, t[1] + r * 0.15, r * 0.6, r * 0.75, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.ellipse(t[0] + k * r * 0.62, t[1] - r * 0.12, r * 0.24, r * 0.18, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "#8C2F3A"; ctx.beginPath(); ctx.arc(t[0] + k * r * 0.72, t[1] + r * 0.38, r * 0.15, 0, 6.3); ctx.fill(); }
          else { ctx.strokeStyle = N; ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.moveTo(t[0] - r, t[1] - r * 0.1); ctx.quadraticCurveTo(t[0], t[1] + r * 0.35, t[0] + r, t[1] - r * 0.1); ctx.stroke(); }
          ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.beginPath(); ctx.arc(t[0] + r * 0.35, t[1] + r * 0.4, r * 1.05, 0, 6.3); ctx.rect(t[0] + r * 2, t[1] - r * 2, -r * 4, r * 4); ctx.fill("evenodd"); ctx.restore();
          if (SOIR) { ctx.strokeStyle = "rgba(255,206,132,.95)"; ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.arc(t[0], t[1], r * 0.86, -1.9, 0.35); ctx.stroke(); } else { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(t[0] - r * 0.38, t[1] - r * 0.45, r * 0.26, r * 0.16, -0.6, 0, 6.3); ctx.fill(); }
        }
      }
      for (const m of membres) if (m[3] > 0.02) membre(m[0], m[1], m[2]);
    }
    // Les poses. ph : avancée du geste en cours, de 0 à 1.
    const battre = (ph, a) => [-1, 1].map(c => { const k = Math.sin(ph + (c > 0 ? 3.14 : 0)); return [[-1, c * 0.12, -0.05 + k * a * 0.5], [-1.42, c * 0.1, -0.04 - k * a]]; });
    function pose(n, ph, cote, tps, o) {
      const p = { ub: 0.02, uh: -0.03, ro: 0, ut: 0.05, bras: null, jambes: null };
      if (n === "crawl" || n === "libre") {
        // Un bras tire sous l'eau pendant que l'autre revient par-dessus ; le corps roule.
        const u = doux(ph), B2 = [0, 1].map(k => { const c = k ? 1 : -1, tire = k === cote, th = tire ? -3.1416 * u : 3.1416 * (1 - u); return [0.08 + 0.66 * Math.cos(th), c * (0.2 + 0.2 * Math.abs(Math.sin(th))), 0.42 * Math.sin(th) * (tire ? 0.8 : 1), 0.02, tire ? 0.12 : 0.2, tire ? 0 : 0.2]; });
        p.bras = B2; p.ro = (cote ? 1 : -1) * 0.8 * Math.sin(Math.PI * u) * 0.8; p.jambes = battre(tps * 15, 0.13); if (o && o.tete) { p.cote = cote ? -1 : 1; p.ut = 0.09; }
      } else if (n === "dos") {
        const u = ph, B2 = [0, 1].map(k => { const c = k ? 1 : -1, tire = k === cote, th = tire ? -3.1416 * u : 3.1416 * (1 - u); return [0.05 + 0.7 * Math.cos(th), c * (0.24 + 0.24 * Math.abs(Math.sin(th))), 0.58 * Math.sin(th) * (tire ? 0.7 : 1), 0, 0.06, tire ? 0 : 0.08]; });
        p.bras = B2; p.jambes = battre(tps * 13, 0.12); p.face = 1; p.ut = 0.08; p.ro = (cote ? -1 : 1) * 0.6 * Math.sin(Math.PI * u);
      } else if (n === "brasse") {
        // ph de 0 à 1 : les bras s'ouvrent et les jambes se replient (tenue) ; de 1 à 2 : tout s'allonge (glisse).
        const o1 = ph <= 1 ? doux(ph) : 1 - doux((ph - 1) * 2.6), r = Math.sin(Math.PI * Math.min(1, ph) * 0.5) * o1;
        p.bras = [-1, 1].map(c => [0.74 - 0.5 * o1, c * (0.07 + 0.5 * r), -0.06 - 0.12 * r, 0.05, 0.12 * r]); p.jambes = [-1, 1].map(c => [[-0.98 + 0.12 * o1, c * (0.12 + 0.3 * o1), -0.08 - 0.1 * o1], [-1.42 + 0.5 * o1, c * (0.08 + 0.36 * o1), -0.05 - 0.06 * o1]]);
        p.brasse = 1; p.ut = 0.02 + 0.2 * o1; p.ub = 0.02 + 0.13 * o1; if (o1 > 0.6) p.leve = 1;
      } else if (n === "papillon") {
        // ph de 0 à 1 : les deux bras reviennent larges au ras de l'eau, puis tirent dessous ; le corps ondule.
        p.onde = 1; const u = borne(ph, 0, 1), vol = u < 0.42, th = vol ? 3.1416 * (1 - doux(u / 0.42)) : -3.1416 * doux((u - 0.42) / 0.58) * 0.96, on = Math.sin(u * 6.2832);
        p.bras = [-1, 1].map(c => [0.05 + 0.66 * Math.cos(th), c * (0.22 + 0.5 * Math.abs(Math.sin(th))), vol ? 0.3 * Math.sin(th) + 0.04 : -0.34 * Math.sin(-th), 0, 0.12, vol ? 0.1 : 0]);
        p.ub = 0.03 + 0.12 * (vol ? 1 : 0) * Math.sin(Math.PI * u / 0.42); p.uh = -0.02 + 0.13 * on; p.ut = p.ub + (o && o.tete ? 0.16 : 0.02); p.jambes = [-1, 1].map(c => [[-1, c * 0.08, -0.05 - 0.14 * on], [-1.42, c * 0.08, -0.03 + 0.24 * on]]);
      } else {
        // La coulée : flèche sous l'eau, jambes jointes qui ondulent.
        const on = Math.sin(tps * 9) * 0.12; p.bras = [-1, 1].map(c => [0.78, c * 0.05, 0, 0, 0.05]); p.jambes = [-1, 1].map(c => [[-1, c * 0.07, on * 0.6], [-1.42, c * 0.06, -on]]); p.ub = 0; p.uh = on * 0.3; p.ut = -0.02; p.sous = 1;
      }
      return p;
    }
    const debout = pret => ({ ub: 0.95 - (pret ? 0.18 : 0), uh: 0.78, ro: 0, ut: 1.12 - (pret ? 0.26 : 0), bras: [-1, 1].map(c => pret ? [0.36, c * 0.16, 0.12] : [-0.1, c * 0.42, 0.55]), jambes: [-1, 1].map(c => [[-0.3, c * 0.17, 0.42], [-0.42, c * 0.15, 0.02]]), tr: 0 });
    // Le même nageur vu de côté : articulations prises dans la pose, gestes amplifiés, silhouette pleine.
    // e : pixels par unité de corps ; dir : 1 vers la droite, -1 vers la gauche ; o : { rot, tete, dos, droit }.
    function profil(x, y, e, dir, po, col, o) {
      o = o || {}; const A = o.droit ? 1 : 1.7, pres = dir > 0 ? 1 : 0, peau = PEAU0, ombre = teinte(peau, N, 0.28), mail = col.maillot, gros = e > 34; ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); if (o.rot) ctx.rotate(o.rot); ctx.lineCap = ctx.lineJoin = "round";
      const q = (f, u) => [f * e, -u * e], ub = po.ub * A, uh = po.uh * A, Ja = o.droit ? 1 : po.onde ? 0.6 : 1.4, ut = ub + (po.ut - po.ub) * (o.droit ? 1 : 1.1) + 0.02;
      const membre = (L, w, c) => { for (const [l, k, d] of gros ? [[w * e + 3, N, 0], [w * e, c, 0], [w * e * 0.28, "rgba(255,255,255,.42)", w * e * 0.22]] : [[w * e + 1.8, N, 0], [w * e, c, 0]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); L.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1] - d)); ctx.stroke(); } };
      const bras = (i, c) => { const b = po.bras[i], bu = (b[2] - (o.brasse ? Math.abs(b[1]) * 0.75 : 0)) * (o.droit ? 1 : 1.12), m = [(0.02 + b[0]) / 2 + (b[3] || 0), (ub + bu) / 2 + (b[5] || 0) - (o.brasse ? 0.04 : 0)]; membre([q(0.02, ub), q(m[0], m[1]), q(b[0], bu)], 0.115, c); };
      const jambe = (i, c, w) => { const j = po.jambes[i], ec = o.brasse ? (i === pres ? -1 : 1) * Math.abs(j[0][1]) * 0.25 : 0; membre([q(-0.6, uh), q(j[0][0], mel(uh, j[0][2], Ja) + ec), q(j[1][0], mel(uh, j[1][2], Ja) + ec * 1.4)], w, c); };
      jambe(1 - pres, ombre, 0.13); bras(1 - pres, ombre); jambe(pres, peau, 0.14);
      // Le tronc : un fuseau, la ceinture claire, le logo sur le flanc.
      const h0 = q(0.12, ub), h1 = q(-0.66, uh), an = Math.atan2(h1[1] - h0[1], h1[0] - h0[0]), lo = Math.hypot(h1[0] - h0[0], h1[1] - h0[1]); ctx.save(); ctx.translate(h0[0], h0[1]); ctx.rotate(an); const R1 = 0.165 * e, R2 = 0.115 * e;
      ctx.beginPath(); ctx.moveTo(0, -R1); ctx.quadraticCurveTo(lo * 0.5, -R1 * 1.12, lo, -R2); ctx.arc(lo, 0, R2, -1.57, 1.57); ctx.quadraticCurveTo(lo * 0.5, R1 * 1.05, 0, R1); ctx.arc(0, 0, R1, 1.57, 4.71); ctx.closePath(); const g = ctx.createLinearGradient(0, R1, 0, -R1), haut = teinte(mail, "#FFFFFF", 0.3); g.addColorStop(0, haut); g.addColorStop(0.45, mail); g.addColorStop(1, teinte(mail, N, 0.35)); ctx.fillStyle = g; ctx.strokeStyle = N; ctx.lineWidth = gros ? 3 : 1.8; ctx.stroke(); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = C; ctx.fillRect(lo * 0.8, -R1, lo * 0.07, R1 * 2); ctx.restore();
      if (col.logo && logo.complete && logo.naturalWidth) { const L = R1 * 0.86; ctx.translate(lo * 0.42, 0); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, L * 1.1, 0, 6.3); ctx.fill(); ctx.rotate(-an); ctx.scale(dir, 1); ctx.rotate(-(o.rot || 0) * dir); ctx.drawImage(logo, -L, -L, L * 2, L * 2); } ctx.restore();
      // La tête : le bonnet, les lunettes, la bouche qui s'ouvre pour respirer.
      const t = q(0.31, ut), r = 0.16 * e; ctx.save(); ctx.translate(t[0], t[1]); ctx.rotate(o.dos ? -1.35 : o.droit || o.tete ? (o.tete ? -0.25 : 0) : 0.75); ctx.fillStyle = peau; ctx.strokeStyle = N; ctx.lineWidth = gros ? 3 : 1.8; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.stroke(); ctx.fill(); ctx.fillStyle = col.bonnet; ctx.beginPath(); ctx.arc(0, 0, r, 2.0, 5.75); ctx.closePath(); ctx.fill(); ctx.strokeStyle = col.bande; ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 3.0, 5.0); ctx.stroke();
      if (gros) { ctx.strokeStyle = N; ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.1); ctx.lineTo(r * 0.5, -r * 0.02); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.ellipse(r * 0.6, 0, r * 0.36, r * 0.28, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = B; ctx.beginPath(); ctx.ellipse(r * 0.68, -r * 0.06, r * 0.18, r * 0.13, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "#8C2F3A"; ctx.beginPath(); ctx.ellipse(r * 0.62, r * 0.55, r * 0.2, r * (o.tete || o.dos ? 0.2 : 0.07), 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.62, r * 0.32, r * 0.13, -0.2, 0, 6.3); ctx.fill(); }
      ctx.restore(); bras(pres, peau); ctx.restore();
    }
    // L'écume autour d'un nageur, et son sillage en V.
    // Le sillage : un ruban à la couleur du nageur, bordé d'écume, qui s'allonge et s'élargit avec l'allure.
    function sillage(x, z, cap, v, coul) {
      const sa = Math.sin(cap), ca = Math.cos(cap), n = 9, lg = 1.2 + 2.1 * v, G1 = [], D1 = []; for (let i = 0; i <= n; i++) { const u = i / n, f = -0.9 - lg * u, l = (0.13 + 0.2 * u * Math.min(1.6, v)) * (1 + 0.16 * Math.sin(E.tv * 9 - i * 1.7)), o = 0.05 * Math.sin(E.tv * 5 - i); for (const [c, T] of [[-1, G1], [1, D1]]) { const w = o + c * l, q = P3(x + f * sa + w * ca, 0.01, z + f * ca - w * sa); if (!q) return; T.push(q); } }
      const a = G1[0], b = G1[n]; if (a[2] < 7) return; const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]), h = [1, 3, 5].map(i => parseInt(coul.slice(i, i + 2), 16)).join(); g.addColorStop(0, "rgba(" + h + ",.85)"); g.addColorStop(1, "rgba(" + h + ",0)"); ctx.fillStyle = g; ctx.beginPath(); G1.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); D1.reverse().forEach(q => ctx.lineTo(q[0], q[1])); ctx.fill(); D1.reverse();
      ctx.lineCap = "round"; for (const T of [G1, D1]) for (let i = 0; i < n; i++) { ctx.strokeStyle = "rgba(" + MOUSSE + "," + 0.8 * (1 - i / n) + ")"; ctx.lineWidth = Math.max(0.8, T[i][2] * 0.05 * Math.min(1.5, v * 0.7)); ctx.beginPath(); ctx.moveTo(T[i][0], T[i][1]); ctx.lineTo(T[i + 1][0], T[i + 1][1]); ctx.stroke(); }
    }
    function ecume(x, z, cap, v, k) {
      const sa = Math.sin(cap), ca = Math.cos(cap); for (let i = 0; i < 9; i++) for (const c of [-1, 1]) { const f = -0.5 - i * 0.34, r = c * (0.22 + i * 0.12 + 0.05 * Math.sin(E.tv * 7 + i * 2 + c)), q = P3(x + f * sa + r * ca, 0.01, z + f * ca - r * sa); if (!q || q[2] < 7) continue; ctx.fillStyle = "rgba(" + MOUSSE + "," + (0.5 * (1 - i / 9) * borne(v / 1.6, 0, 1) * k) + ")"; const t = q[2] * (0.1 + 0.05 * Math.sin(i * 3 + E.tv * 9 + c)) * (0.55 + 0.32 * v); ctx.beginPath(); ctx.ellipse(q[0], q[1], t * 1.3, t * 0.7, 0, 0, 6.3); ctx.fill(); }
      for (let i = 0; i < 9; i++) { const q = P3(x - (1.6 + 0.09 * i) * sa + Math.sin(i * 9 + E.tv * 13) * 0.2 * ca, 0.05 + 0.13 * Math.abs(Math.sin(E.tv * 11 + i * 2)), z - (1.6 + 0.09 * i) * ca - Math.sin(i * 9 + E.tv * 13) * 0.2 * sa); if (!q) continue; ctx.fillStyle = "rgba(" + MOUSSE + "," + 0.75 * k * borne(v, 0, 1) + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], q[2] * 0.07 * (0.5 + 0.34 * v) * (1 + 0.4 * Math.sin(E.tv * 20 + i)), 0, 6.3); ctx.fill(); }
    }
    function bouee(b) {
      const q = P3(b.x, houle(b.x, b.z), b.z); if (!q || q[3] > 60 || q[2] < 4) return; const e = q[2] * 0.62, [x, y] = q, fait = b.etat, c = b.cote; ctx.lineWidth = Math.max(1, e * 0.07); ctx.strokeStyle = N;
      mirer(x, y + e * 0.12, e * 0.6, e * 1.7, SOIR ? "rgba(70,26,62,.5)" : "rgba(196,84,40,.34)", 8); const cl = fait > 0 ? G : fait < 0 ? "#8B86A8" : O, vol = ctx.createLinearGradient(x - e * 0.6, 0, x + e * 0.6, 0); if (SOIR) { vol.addColorStop(0, teinte(cl, "#2E1548", 0.7)); vol.addColorStop(0.6, teinte(cl, "#2E1548", 0.4)); vol.addColorStop(0.86, cl); vol.addColorStop(1, "#FFD08A"); } else { vol.addColorStop(0, teinte(cl, "#FFFFFF", 0.3)); vol.addColorStop(0.35, cl); vol.addColorStop(1, teinte(cl, N, 0.45)); } ctx.fillStyle = vol; ctx.beginPath(); ctx.moveTo(x - e * 0.68, y); ctx.quadraticCurveTo(x - e * 0.5, y - e * 0.8, x, y - e * 1.7); ctx.quadraticCurveTo(x + e * 0.5, y - e * 0.8, x + e * 0.68, y); ctx.quadraticCurveTo(x, y + e * 0.32, x - e * 0.68, y); ctx.fill(); ctx.stroke(); if (!SOIR) { ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(x - e * 0.22, y - e * 0.62, e * 0.09, e * 0.42, 0.25, 0, 6.3); ctx.fill(); } const bl = ctx.createLinearGradient(x - e * 0.55, 0, x + e * 0.55, 0); bl.addColorStop(0, SOIR ? "#8C6A8E" : "#FFFFFF"); bl.addColorStop(1, SOIR ? "#FFE9C4" : "#C9C6DC"); ctx.fillStyle = bl; ctx.beginPath(); ctx.moveTo(x - e * 0.55, y - e * 0.38); ctx.quadraticCurveTo(x, y - e * 0.16, x + e * 0.55, y - e * 0.38); ctx.lineTo(x + e * 0.43, y - e * 0.66); ctx.quadraticCurveTo(x, y - e * 0.46, x - e * 0.43, y - e * 0.66); ctx.fill(); ctx.strokeStyle = "rgba(" + MOUSSE + ",.8)"; ctx.lineWidth = Math.max(1, e * 0.08); ctx.beginPath(); ctx.ellipse(x, y + e * 0.06, e * (0.78 + 0.05 * Math.sin(E.tv * 3)), e * 0.2, 0, 0.25, 2.9); ctx.stroke();
      if (!fait) { const g = P3(b.x + c * 1.2, 0, b.z); if (g) { const k = Math.max(9, g[2] * 0.34), d = 3 * Math.sin(E.tv * 5) * c, xf = g[0] + d, yf = g[1] - k * 1.7; ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(xf - c * k, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.8); ctx.lineTo(xf + c * k, yf); ctx.lineTo(xf, yf + k * 0.8); ctx.lineTo(xf, yf + k * 0.35); ctx.lineTo(xf - c * k, yf + k * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    }
    function meduse(m) { const q = P3(m.x, -0.1, m.z); if (!q || q[3] > 40 || q[2] < 4) return; const e = q[2] * 0.42, b = 1 + 0.12 * Math.sin(E.tv * 3 + m.z), [x, y] = q; ctx.globalAlpha = m.touchee ? 0.35 : 0.9; ctx.strokeStyle = "#F7B7E3"; ctx.lineWidth = Math.max(1, e * 0.1); ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(x + i * e * 0.32, y); ctx.quadraticCurveTo(x + i * e * 0.32 + Math.sin(E.tv * 2.4 + i) * e * 0.3, y + e * 0.5, x + i * e * 0.36, y + e * 1.05); } ctx.stroke(); const gl = ctx.createRadialGradient(x + (SOIR ? e * 0.4 : -e * 0.3), y - e * 0.35, e * 0.05, x, y - e * 0.2, e * 1.05); gl.addColorStop(0, SOIR ? "#FFE0B0" : "#FFD9F2"); gl.addColorStop(0.45, SOIR ? "#F08AB0" : "#EE8FD2"); gl.addColorStop(1, SOIR ? "rgba(122,48,130,.8)" : "rgba(190,70,160,.8)"); ctx.fillStyle = gl; ctx.strokeStyle = SOIR ? "rgba(60,20,80,.8)" : N; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, e * b, e * 0.72 / b, 0, 3.14, 6.29); ctx.quadraticCurveTo(x, y + e * 0.3, x - e * b, y); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(x - e * 0.35, y - e * 0.35, e * 0.22, e * 0.12, -0.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    return { AM, amb, MOUSSE, mirer, corps, profil, pose, debout, ecume, sillage, bouee, meduse };
  }
  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, !!opt.elan), T = s.T, LI = LIEUX[T.lieu], LB = s.LB;
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none";
    if (!opt.fiche) { versPlot(s); s.tm = -0.8; }   // les règles sont déjà lues : droit aux marques, avec le temps de poser le doigt
    cv.setAttribute("aria-label", "Le meeting du bain-marie. " + T.titre + ". " + s.nages.filter((x, i, L) => L.indexOf(x) === i).map(x => NAGES[x].nom + " : " + GESTES[x][1]).join(" ") + " Espace : plonger au bip, remonter de la coulée, virer au mur.");
    if (opt.espion) opt.espion(s);   // pour le banc d'essai : l'état de la course, en lecture
    let clos = false, arrete = false, minuterie = 0, tv = 0, lacet = 0, frappe = -9, camV = 0, direct = -1, lent = 0, te = 0, serieV = 0, onde = -9, gloire = -9, bipT = -9, vueK = 0;
    const logoP = logoImg(), gouttes = [], flocons = [], h = hasard(9), SOIR = !!LI.soir;
    for (let i = 0; i < 36; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.6, h() * 6.3]);
    // La brigade du relais : quatre coéquipiers, quatre bonnets.
    const BONNETS = [[Y, O], [P, V], ["#8FE0B8", G], [O, Y]], bonnet = () => T.relais ? BONNETS[s.L % 4] : BONNETS[0];
    const LARG = 2.5, xCouloir = i => (i - 2.5) * LARG, XJ = s.lib ? 0 : xCouloir(s.couloir), DEMI = s.lib ? 60 : 3 * LARG;
    const sens = L => s.lib || L % 2 === 0 ? 1 : -1, zDe = (L, d) => sens(L) > 0 ? d : LB - d;
    /* --- La caméra : trois quarts plongeante, fixe en cap, presque isométrique ; elle suit le nageur en regardant un peu devant lui. --- */
    const PR = !!T.profil, F = 330, CY = PR ? 239 : s.lib ? 300 : 337, PHI = PR ? 0.3 : s.lib ? 0.45 : 0.64, LACET = PR ? -Math.PI / 2 : s.lib ? -0.3 : -0.62, CP = Math.cos(PHI), SP = Math.sin(PHI), HORIZON = CY - F * Math.tan(PHI);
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
    const { AM, amb, MOUSSE, mirer, corps: corps3, profil, pose, debout, ecume, sillage, bouee, meduse } = objets({ ctx, P3, houle, lieu: T.lieu, lib: s.lib, get tv() { return tv; }, get te() { return te; } });

    // Un nageur, quelle que soit la vue : en volume depuis l'arrière, en silhouette depuis le côté.
    function corps(x0, y0, z0, cap, po, col, proche) {
      if (!PR) return corps3(x0, y0, z0, cap, po, col, proche); const moi = !!col.logo && !col.pret; let dir = Math.cos(cap) >= 0 ? 1 : -1, rot = 0, y = y0; const o = { droit: po.ut > 0.7 || po.ut > 0.28 && po.uh < 0, dos: !!po.face, tete: !!po.cote || po.ut - po.ub > 0.12 && po.ut < 0.3, brasse: po.brasse };
      if (y0 < 0 && y0 > -1) y = y0 * 1.5; if (o.droit && po.ut < 0.6) rot = -1.1; else if (!o.droit && !(moi && /vol|virage/.test(s.phase))) z0 = dir > 0 ? Math.min(z0, LB - 1.15) : Math.max(z0, 1.15);   // la main touche le mur, le corps reste devant
      if (moi && s.phase === "vol") { const u = 1 - s.minuteur / REG.vol; rot = mel(-0.45, 0.75, u); }
      if (moi && s.phase === "coulee") rot = 0.16 * Math.cos(Math.min(3.1, s.sousT * 2.6));
      if (moi && s.phase === "virage" && !s.cul.choc) { const u = 1 - s.minuteur / s.cul.duree, d0 = sens(s.L); if (u < 0.72) { dir = d0; rot = calme ? 0 : -3.1416 * doux(u / 0.72); } else { dir = -d0; rot = 0; } }
      const q = P3(x0, y, z0); if (!q || q[0] < -160 || q[0] > W + 160) return; profil(q[0], q[1], q[2] * (col.logo ? 1.5 : 1.3), dir, po, col, Object.assign(o, { rot }));
    }

    /* --- Le décor --- */
    const decor = () => ((tz * (PR ? 7 : 3) - 90) % 720 + 720) % 720;
    function loin() {
      if (s.lib) { ctx.drawImage(ciel(T.lieu, HORIZON).c, 0, 0, W, HORIZON + 0.5); if (SOIR) { const l = 0.5 + 0.5 * Math.sin(tv * 1.6); ctx.fillStyle = "rgba(255,240,190," + 0.55 * l + ")"; ctx.beginPath(); ctx.arc(78, HORIZON - 34.5, 1.5 + 2 * l, 0, 6.3); ctx.fill(); } return; }
      const f = halle(T.lieu, HHALLE); for (let x = -decor(); x < W; x += f.L) ctx.drawImage(f.c, x, HORIZON - HHALLE, f.L, HHALLE + 0.5);
    }
    // Le bassin et ses plages : une seule surface calculée, qui suit la caméra quand elle pivote.
    let plaque = null;
    const finesse = () => lent > 60 ? 92 : lent > 25 ? 112 : PR ? 156 : s.lib ? 128 : 136;   // points calculés en largeur : moins si l'appareil peine, sans retour en arrière
    function eau() {
      if (s.lib) return large();
      if (PR) { const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w, 172); bassin(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL, demi: DEMI, lb: LB }, te, decor()); ctx.imageSmoothingEnabled = true; ctx.drawImage(plaque.c, 0, HORIZON, W, 172); return; }
      const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w);
      bassin(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL, demi: DEMI, lb: LB }, te, decor()); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(plaque.c, 0, HORIZON, W, H - HORIZON);
    }
    // L'eau libre : la surface calculée, puis les filets d'écume des courants de travers. Appareil lent : surface plus grossière.
    function large() {
      const w = finesse(); if (!plaque || plaque.w > w) plaque = plaqueMer(w);
      mer(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY, cL, sL }, te); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(plaque.c, 0, HORIZON, W, H - HORIZON);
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
    function cordes() {
      // Les lignes d'eau : de vrais flotteurs près du nageur, un trait de couleurs alternées plus loin.
      const sz = Math.cos(lacet) > 0 ? 1 : -1, lim = tz + sz * 9;
      for (let i = 1; i < 6; i++) {
        const x = (i - 3) * LARG; for (let k = 0; k < 2; k++) { ctx.strokeStyle = LI.corde[k]; ctx.lineWidth = 2; ctx.beginPath(); for (let z = k * 1.2; z < LB; z += 2.4) { if (sz * (z - lim) < 0 || Math.abs(z - tz) > 34) continue; segment([x, 0.05, z], [x, 0.05, Math.min(LB, z + 1.2)]); } ctx.stroke(); }
        for (let j = 24; j >= -16; j--) { const z = (Math.round(tz / 0.38) + j * sz) * 0.38; if (z < 0.1 || z > LB - 0.1) continue; const q = P3(x, 0.04 + houle(x, z) * 1.6, z); if (!q || q[0] < -14 || q[0] > W + 14 || q[1] > H + 10) continue; const r = q[2] * 0.12, bout = z < 5 || z > LB - 5; ctx.fillStyle = "rgba(10,20,80,.2)"; ctx.beginPath(); ctx.ellipse(q[0], q[1] + r * 0.7, r * 1.2, r * 0.6, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = bout ? R : LI.corde[Math.round(z / 0.38) % 6 < 3 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * 1.15, r, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(q[0] - r * 0.25, q[1] - r * 0.4, r * 0.5, r * 0.25, 0, 0, 6.3); ctx.fill(); }
      }
    }
    function fanions(z) { const q0 = P3(-DEMI, 1.8, z), q1 = P3(DEMI, 1.8, z); if (!q0 || !q1 || q0[2] < 6) return; ctx.globalAlpha = q0[2] > 70 ? borne(1.9 - q0[2] / 80, 0.15, 1) : 1; ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); segment([-DEMI, 1.85, z], [DEMI, 1.85, z]); ctx.stroke(); for (let i = 0; i < 30; i++) { const x = -DEMI + (i + 0.5) * DEMI / 15, o = 0.07 * Math.sin(tv * 3 + i); poly([[x - 0.2, 1.85, z], [x + 0.2, 1.85, z], [x + o, 1.4, z + o]], [R, C, Y, "#3A7BD5"][i % 4]); } ctx.globalAlpha = 1; }

    /* --- Les nageurs : un corps articulé en trois dimensions, vu de dos et de dessus --- */
    function concurrent(r, tc, muet) {   // muet : derrière le joueur en eau libre, estompé et sans étiquette, pour le garder dégagé
      const p = rival(s, r, tc), n = s.nages[p.L], col = { bonnet: r.a, bande: r.b, maillot: r.a === C ? "#7D69B8" : r.a }, sz = sens(p.L), cap = sz > 0 ? 0 : Math.PI, z = zDe(p.L, p.d) + (p.L && !s.lib ? sz * 1.7 * Math.max(0, 1 - p.d / 4) : 0), x = s.lib ? xRival(s, r, p.D) : xCouloir(r.couloir);
      if (p.pret) return corps(x, s.lib ? 0.3 : 0.75, s.lib ? -0.5 : -0.35, 0, debout(s.phase === "marques"), col, 1);
      if (p.fini) { if (s.lib) return; return corps(x, houle(x, z) - 0.1, z - sz * 0.55, cap, Object.assign(pose("brasse", 0.9, 0, tv), { ut: 0.3 }), col, 1); }
      const temps0 = tc + r.i * 0.37, sous = !s.lib && p.d < 6.5, y = sous ? -0.55 * Math.sin(Math.PI * borne((p.d + 1) / 7.5, 0, 1)) - 0.05 : houle(x, z) - 0.03, q = P3(x, 0, z); if (!q) return;
      const T1 = n === "brasse" ? 1.35 : n === "papillon" ? 1.2 : n === "dos" ? 0.85 : 0.72, u = temps0 / T1, ph = u % 1; let po;
      if (sous) po = pose("coulee", 0, 0, temps0); else if (n === "brasse") po = pose(n, ph < 0.43 ? ph / 0.43 : 1 + (ph - 0.43) / 0.57, 0, temps0); else po = pose(n, ph, Math.floor(u) % 2, temps0);
      if (!sous) { sillage(x, z, cap, 1.5, r.a); ecume(x, z, cap, 1.6, 0.8); } corps(x, y, z, cap, po, col, q[2] > 19);
      if (!muet && q[2] > 9 && q[2] < 60) { ctx.globalAlpha = 0.9; const l = r.nom.length * 5.4 + 10, yt = q[1] - q[2] * 0.75 - 6; ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(q[0] - l / 2, yt - 7, l, 14, 7); ctx.fill(); texte(ctx, r.nom, q[0], yt + 0.5, 9, C); ctx.globalAlpha = 1; }
    }
    // À la poussée, les pieds sont au mur : le corps est dessiné un peu en avant du point de course.
    const elance = () => s.lib ? 0 : s.phase === "virage" && !s.cul.choc ? -sens(s.L) * 1.7 * doux(1 - s.minuteur / s.cul.duree) : s.phase === "coulee" && s.L && !T.relais ? sens(s.L) * 1.7 * Math.max(0, 1 - s.d / 4) : 0;
    function joueur(z) {
      z += elance();
      // Le repère du joueur : un cercle clair sur l'eau, toujours sous lui.
      if (!PR && /nage|coulee|tasse/.test(s.phase)) { const q = P3(s.lib ? s.x : XJ, 0.01, z); if (q) { ctx.strokeStyle = "rgba(255,240,160,.75)"; ctx.lineWidth = 2; ctx.setLineDash([9, 7]); ctx.lineDashOffset = calme ? 0 : -tv * 22; ctx.beginPath(); ctx.ellipse(q[0], q[1], q[2] * 0.95, q[2] * 0.6, 0, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); } }
      const n = nage(s), b = bonnet(), col = { bonnet: b[0], bande: b[1], maillot: O, logo: 1 }, sz = sens(s.L), x = s.lib ? s.x : XJ, cap0 = sz > 0 ? 0 : Math.PI; let po, y = houle(x, z) - 0.03, cap = cap0;
      if (s.phase === "fiche" || s.phase === "marques") { if (s.lib) y = -0.45; return corps(x, s.lib ? 0.3 : 0.75, -0.35, 0, debout(s.phase === "marques"), col, 1); }
      if (s.phase === "vol") { const u = 1 - s.minuteur / REG.vol; po = pose("coulee", 0, 0, 0); po.sous = 0; po.ut = 0.05; return corps(x, 0.95 * (1 - u) + 1.5 * u * (1 - u) - 0.2 * u, z, cap, po, col, 1); }
      if (s.phase === "coulee") { const p = borne(s.sousT / 0.4, 0, 1); y = -0.75 * p - 0.05; po = pose("coulee", 0, 0, tv); if (n === "dos") po.face = 1; }
      else if (s.phase === "virage" && !s.cul.choc) { const u = 1 - s.minuteur / s.cul.duree; y = -0.35 * Math.sin(Math.PI * u) - 0.1; cap = cap0 + (calme ? (u > 0.5 ? Math.PI : 0) : doux((u - 0.2) / 0.7) * Math.PI); po = pose("coulee", 0, 0, 0); const g = Math.sin(Math.PI * u); po.jambes = [-1, 1].map(c => [[-0.62 - 0.38 * (1 - g), c * 0.16, -0.05], [-0.62 - 0.8 * (1 - g) + 0.2 * g, c * 0.13, 0.05 + 0.1 * g]]); po.bras = [-1, 1].map(c => [0.78 - 0.7 * g, c * (0.06 + 0.32 * g), 0, 0, 0.1]); }
      else if (s.phase === "tasse" || s.phase === "virage" || s.phase === "attente" || s.phase === "fin") { const a = Math.sin(tv * 10), fete = s.phase === "fin" && s.reussi; po = pose("brasse", 0.8, 0, tv); po.ut = 0.36; po.ub = 0.16; po.uh = -0.2; if (fete) po.bras = [-1, 1].map(c => [0.2, c * 0.5, 0.75 + 0.1 * a * c, 0, 0.1, 0]); else po.bras = [-1, 1].map(c => [0.2, c * 0.55, s.phase === "tasse" ? 0.25 + 0.25 * a * c : -0.1, 0, 0.1]); }
      else if (s.phase === "allonge") { po = pose("coulee", 0, 0, tv); po.sous = 0; po.ut = 0.05; }
      else if (n === "brasse") po = pose(n, s.charge !== null ? Math.min(1, s.charge / (NAGES.brasse.T * cadence(s))) : 1 + Math.min(1, s.c / 0.8), 0, tv);
      else if (n === "papillon") { const g = NAGES.papillon; po = pose(n, s.temps === 0 ? Math.min(0.96, s.c / (g.T * cadence(s))) : 0.99, 0, tv, { tete: s.tete }); if (s.temps === 1) { const k = Math.sin(Math.PI * Math.min(1, s.c / g.Ts)); po.uh += 0.12 * k; } }
      else if (n === "dos") { const u = (s.phi / Math.PI + 0.5) % 2; po = pose(n, u % 1, Math.floor(u), tv); }
      else if (n === "libre") { const u = s.c / 0.62; po = pose(n, u % 1, Math.floor(u) % 2, tv, { tete: Math.floor(u) % 4 === 3 }); cap += borne(s.vx * 0.42, -0.6, 0.6); }
      else po = pose(n, s.premier ? 1 : Math.min(1, s.c / (NAGES.crawl.T * cadence(s))), !PR && sz < 0 ? 1 - s.cote : s.cote, tv, { tete: s.tete });
      if (s.phase === "nage") { sillage(x, z, cap, s.v * (s.vague > 0 ? 1.3 : 1), s.vague > 0 ? "#FFD65A" : bonnet()[1]); ecume(x, z, cap, s.v, 1); } corps(x, y, z, cap, po, col, 1);
    }
    const eclabousser = (x, z, n, k) => { if (calme) return; for (let i = 0; i < n && gouttes.length < 90; i++) gouttes.push({ x: x + (Math.random() - 0.5) * 0.7, y: 0.05, z: z + (Math.random() - 0.5) * 0.7, vx: (Math.random() - 0.5) * 2.6 * k, vy: (1.2 + Math.random() * 2.6) * k, vz: (Math.random() - 0.5) * 2 * k, r: 0.02 + Math.random() * 0.05 }); };
    function embruns(dt) { ctx.fillStyle = SOIR ? "rgba(255,218,176,.95)" : "rgba(255,255,255,.9)"; ctx.beginPath(); for (let i = gouttes.length - 1; i >= 0; i--) { const g = gouttes[i]; g.vy -= 9 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < 0) { gouttes.splice(i, 1); continue; } const q = P3(g.x, g.y, g.z); if (q) { const r = Math.min(5, g.r * q[2]); ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, 6.3); } } ctx.fill(); }
    // Eau libre : une bouée gonflée, avec la flèche du côté où passer ; une méduse ; l'arche d'arrivée.
    function arche() { const z = LB, q = P3(0, 0, z); if (!q || q[3] > 80) return; const g = P3(-4, 0, z), d = P3(4, 0, z), k = q[2]; if (!g || !d) return; ctx.lineCap = "round"; mirer(g[0], g[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); mirer(d[0], d[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); for (const [w, c] of [[k * 0.62 + 3, N], [k * 0.62, SOIR ? "#A8794F" : "#D9B93F"], [k * 0.36, SOIR ? "#E0A95C" : Y], [k * 0.1, SOIR ? "#FFE2A0" : "#FFF6C8"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.bezierCurveTo(g[0], g[1] - k * 5, d[0], d[1] - k * 5, d[0], d[1]); ctx.stroke(); } if (k > 9) texte(ctx, "ARRIVÉE", q[0], q[1] - k * 3.75, k * 0.5, N); }

    /* --- Les repères du geste : un cercle fixe, un anneau qui se referme dessus --- */
    const rond = (x, z, r, w, c) => { const q = P3(x, 0.05, z); if (!q) return null; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * q[2], r * q[2] * 0.62, 0, 0, 6.3); ctx.stroke(); return q; };
    function anneau(x, z, a, r) {
      const u = a.dans / a.sur, pres = Math.abs(a.dans) < REG.fen * s.D * (a.t === "coulee" || a.t === "mur" ? 1.8 : 1), c = pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y; rond(x, z, r, 7, "rgba(38,7,109,.55)"); rond(x, z, r, 4, pres ? "#5CF0A0" : C); if (pres) { const q = P3(x, 0.05, z); if (q) { ctx.fillStyle = "rgba(92,240,160,.3)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * q[2], r * q[2] * 0.62, 0, 0, 6.3); ctx.fill(); } }
      const R1 = r + borne(u, -0.35, 1) * (a.t === "crawl" ? 0.75 : 1.1); if (R1 > 0.05) { rond(x, z, R1, 7, "rgba(38,7,109,.4)"); rond(x, z, R1, 4.5, c); }
    }
    function reperes(a) {
      const x = s.lib ? s.x : XJ, z = zDe(s.L, s.d) + elance(), sz = sens(s.L); if (clos) return; if (PR && a.t !== "dos") return cibles(a);
      if (a.t === "crawl") { const c = a.cote ? 1 : -1, X = x + c * 0.95 * cL, Z = z - c * 0.95 * sL * 0.5 + sz * 0.2; anneau(X, Z, a, 0.36); const q = P3(X, 0.05, Z); if (q) { ctx.strokeStyle = ctx.fillStyle = C; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(q[0] - c * 4, q[1] - 6); ctx.lineTo(q[0] + c * 4, q[1]); ctx.lineTo(q[0] - c * 4, q[1] + 6); ctx.stroke(); } }
      else if (a.t === "tenir") { const q = P3(x, 0.05, z - sz * 0.2), u = 1 - a.dans / a.sur, pres = Math.abs(a.dans) < REG.fen * s.D; rond(x, z - sz * 0.2, 1.05, 7, "rgba(38,7,109,.5)"); rond(x, z - sz * 0.2, 1.05, 4, pres ? "#5CF0A0" : C); if (q) { ctx.fillStyle = pres ? "rgba(92,240,160,.35)" : a.dans < 0 ? "rgba(255,120,90,.32)" : "rgba(236,213,103,.28)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.05 * u * q[2], 0.65 * u * q[2], 0, 0, 6.3); ctx.fill(); } rond(x, z - sz * 0.2, 1.05 * u, 4.5, pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y); }
      else if (a.t === "glisse" || a.t === "papillon" || a.t === "coulee") { anneau(x, z - sz * 0.2, a, 1.05); if (a.t === "papillon") { const q = P3(x, 0.05, z + sz * 2); if (q) for (let i = 0; i < 2; i++) { const on = a.temps === i, X = q[0] + (i ? 13 : -13); ctx.fillStyle = on ? Y : "rgba(255,251,242,.5)"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, q[1], on ? 9 : 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); if (on) texte(ctx, String(i + 1), X, q[1] + 1, 11, N); } } }
      else if (a.t === "mur" || a.t === "relais") anneau(x, zDe(s.L, LB) - sz * 0.35, a, 0.6);
      else if (a.t === "dos") {
        // La bulle se balance sur son niveau ; le doigt porte l'autre repère.
        const y = PR ? 499 : 476, X = v => 180 + v * 108; ctx.fillStyle = "rgba(38,7,109,.62)"; ctx.beginPath(); ctx.roundRect(48, y - 17, 264, 34, 17); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(179, y - 11, 2, 22);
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
        else if (on) { const R1 = r + borne(u, -0.3, 1) * 30; for (const [w, c] of [[8, "rgba(38,7,109,.6)"], [5, pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, Math.max(4, R1), 0, 6.3); ctx.stroke(); } }
        ctx.globalAlpha = 1;
      }, y = 499, chevron = (x, c) => { ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x - c * 5, y - 10); ctx.lineTo(x + c * 6, y); ctx.lineTo(x - c * 5, y + 10); ctx.stroke(); };
      if (a.t === "crawl") { for (const c of [0, 1]) if (c !== a.cote) { cible(c ? 275 : 85, y, 30, 0, appuis[c]); chevron(c ? 275 : 85, c ? 1 : -1); } cible(a.cote ? 275 : 85, y, 30, 1, appuis[a.cote]); chevron(a.cote ? 275 : 85, a.cote ? 1 : -1); return; }
      if (a.t === "tenir") return cible(180, y, 44, 1, -9);
      if (!/glisse|papillon|coulee|mur|relais/.test(a.t)) return; cible(180, y, 32, 1, Math.max(appuis[0], appuis[1]));
      if (a.t === "papillon") for (let i = 0; i < 2; i++) { const on = a.temps === i; ctx.fillStyle = on ? Y : "rgba(255,251,242,.5)"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(i ? 268 : 92, y, on ? 15 : 10, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i + 1), i ? 268 : 92, y + 1, on ? 17 : 11, N); }
      else if (a.t !== "glisse") texte(ctx, a.t === "coulee" ? "HAUT" : a.t === "relais" ? "PASSE" : s.L === s.nages.length - 1 ? "TOUCHE" : "VIRE", 180, y + 1, a.t === "coulee" ? 14 : 12, N);
    }
    // La ligne verte de qualification : elle avance sur l'eau au rythme du temps à battre.
    function ligneVerte() { if (T.k || s.lib || s.tc <= 0) return; const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)); if (p.fini) return; const z = zDe(p.L, p.d); poly([[-DEMI, 0.03, z - 0.09], [DEMI, 0.03, z - 0.09], [DEMI, 0.03, z + 0.09], [-DEMI, 0.03, z + 0.09]], "rgba(92,240,160,.85)"); }

    /* --- Le tableau : place, temps, parcours, souffle --- */
    const chrono = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return (m ? m + ":" : "") + String(Math.floor(t % 60)).padStart(m ? 2 : 1, "0") + "," + Math.floor(t * 10 % 10); }, duree = t => t < 60 ? chrono(t) + " s" : Math.floor(t / 60) + " min " + chrono(t % 60) + " s";
    const HAUT = 46;
    function tableau() {
      // Trois choses : la place, le chrono, la marque à battre.
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, HAUT); const pc = place(s), part = s.phase !== "fiche" && s.phase !== "marques", bon = T.k ? pc <= T.k : part && fait(s) >= rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)).D, titre = (t, x, al) => texte(ctx, t, x, 37, 9.5, "rgba(255,251,242,.75)", al), pl0 = part ? rang(pc) : "Prêt";
      texte(ctx, pl0, 12, 18, 23, part ? (bon ? "#5CF0A0" : "#FFB059") : Y, "left"); titre(part ? "sur " + (s.riv.length + 1) + (bon ? ", ça passe" : ", trop loin") : "au départ", 12, "left");
      texte(ctx, chrono(moment(s)), W / 2, 18, 23, s.penal ? "#FFB59E" : C); titre(s.penal ? "dont " + virgule(s.penal, 1) + " s de pénalité" : "chrono", W / 2);
      texte(ctx, T.k ? rang(T.k) : virgule(T.tq, 1) + " s", W - 12, 18, 23, Y, "right"); titre(T.k ? "place à tenir" : "à battre", W - 12, "right");
    }
    // Le souffle et le rythme : deux arcs discrets autour du nageur. Trois couleurs, trois crans, et une forme au bout :
    // rond plein (vert, tout va bien), carré (orange, moyen), triangle (rouge, on perd de la vitesse).
    function jauges(x, z) {
      if (!/nage|coulee|tasse|virage|attente/.test(s.phase)) return; const q = P3(x, 0.05, z + elance()); if (!q) return; const cx = borne(q[0], 112, W - 112), cy = PR ? YS + 4 : q[1], R1 = PR ? 100 : 98, ouv = 0.72;
      for (const [c, u, moyen] of [[-1, s.o2 / 100, 0.6], [1, s.lib ? s.v / 2.4 : s.rythme, s.lib ? 0.75 : 0.6]]) {
        const v = borne(u, 0, 1), niv = v < 0.35 ? 0 : v < moyen ? 1 : 2, col = ["#FF5A3C", "#FFA53C", "#5CF0A0"][niv], an = w => c > 0 ? ouv - 2 * ouv * w : Math.PI - ouv + 2 * ouv * w, arc = (a, b, l, k) => { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(cx, cy, R1, an(a), an(b), c > 0); ctx.stroke(); };
        ctx.lineCap = "round"; arc(0, 1, 9, "rgba(38,7,109,.5)"); arc(0, 1, 5, "rgba(255,251,242,.28)"); if (v > 0.02) arc(0, v, 6, col); ctx.fillStyle = N; for (const w of [0.35, moyen]) { const a = an(w); ctx.save(); ctx.translate(cx + Math.cos(a) * R1, cy + Math.sin(a) * R1); ctx.rotate(a); ctx.fillRect(-5, -1, 10, 2); ctx.restore(); }
        const a = an(Math.max(0.02, v)), X = cx + Math.cos(a) * R1, Y1 = cy + Math.sin(a) * R1, k = niv ? 6 : 8 + (calme ? 0 : 1.2 * Math.sin(tv * 9)); ctx.fillStyle = col; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); if (niv === 2) ctx.arc(X, Y1, k, 0, 6.3); else if (niv === 1) ctx.rect(X - k * 0.85, Y1 - k * 0.85, k * 1.7, k * 1.7); else { ctx.moveTo(X, Y1 - k); ctx.lineTo(X + k, Y1 + k * 0.8); ctx.lineTo(X - k, Y1 + k * 0.8); ctx.closePath(); } ctx.fill(); ctx.stroke();
        // Au pied de chaque arc, son signe : des bulles pour le souffle, deux chevrons pour le rythme.
        const b = an(-0.13), xb = cx + Math.cos(b) * R1, yb = cy + Math.sin(b) * R1; ctx.strokeStyle = N; ctx.lineWidth = 4.5; for (let t = 0; t < 2; t++) { ctx.beginPath(); if (c < 0) { ctx.moveTo(xb + 6, yb); ctx.arc(xb + 1, yb, 4.6, 0, 6.3); ctx.moveTo(xb - 4, yb - 6); ctx.arc(xb - 6, yb - 6, 2.4, 0, 6.3); } else for (const d of [-5, 1]) { ctx.moveTo(xb + d, yb - 5); ctx.lineTo(xb + d + 5, yb); ctx.lineTo(xb + d, yb + 5); } ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 2; }
      }
    }
    function pastille(t, y, px, fond, coul) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 16, ctx.measureText(t).width + 24); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, 180, y + 1, px, coul); }
    const plier = (t, max) => { const L = [""]; for (const m of t.split(" ")) { if ((L[L.length - 1] + " " + m).trim().length > max) L.push(""); L[L.length - 1] = (L[L.length - 1] + " " + m).trim(); } return L; };
    function fiche() {
      // Avant chaque course : une phrase par nage, avec son geste montré en petit. Au tout premier niveau, le déroulé de la course en plus.
      const U = s.nages.filter((x, i, L) => L.indexOf(x) === i), G1 = tactile ? 0 : 1, un = U.length === 1, premiere = !!opt.fiche, y0 = 74, L = un ? plier(GESTES[U[0]][G1], 38) : [];
      const haut = un ? 144 + L.length * 18 + plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).length * 16 + (premiere ? 84 : 0) : 78 + U.length * 52 + (T.relais ? 20 : T.hasard ? 14 : 0); ctx.fillStyle = "rgba(38,7,109,.93)"; ctx.beginPath(); ctx.roundRect(16, y0, 328, haut, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 24;
      texte(ctx, un ? "Le geste : " + NAGES[U[0]].nom : T.relais ? "Quatre nageurs, quatre gestes" : T.hasard ? "L'ordre du jour" : "Quatre nages, quatre gestes", 180, y, 18, Y); y += 24;
      if (un) { for (const t of L) { texte(ctx, t, 180, y, 14, C); y += 18; } demo(U[0], 180, y + 26, 1); y += 64; plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).forEach(t => { texte(ctx, t, 180, y, 12, P); y += 16; }); if (premiere) { y += 6; ["Au bip : touchez pour plonger.", "Sous l'eau : touchez quand l'anneau se referme.", "Au mur : pareil, pour virer puis pour toucher.", "Score : le temps, le multiplicateur et les bonus."].forEach(t => { texte(ctx, t, 180, y, 12.5, C); y += 18; }); } }
      else {
        if (T.hasard) { texte(ctx, "Cinq longueurs tirées au sort : ouvrez l'œil à chaque mur.", 180, y - 2, 11, P); y += 14; }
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

    // Le multiplicateur, sous le nageur : il grossit et chauffe de x1 à x4, bondit quand il monte ; au souffle rouge, il est barré et vaut moitié moins.
    let multT = -9, multS = 1; const NIVM = ["#FFFBF2", "#FFE98A", "#FFB84A", "#FF8A3C"];
    function multiplicateur(x, z) {
      if (!/nage|coulee|tasse|virage|attente|vol/.test(s.phase)) return; const q = P3(x, 0.05, z + elance()); if (!q) return; const v = effectif(s), rouge = v < s.mult, u = borne((tv - multT) / 0.35, 0, 1), k = (0.86 + 0.09 * (s.mult - 1)) * (calme ? 1 : 1 + 0.45 * (1 - u) * multS), cx = PR ? borne(q[0], 60, W - 60) : borne(q[0] + 100, 60, W - 30), cy = PR ? YS + 92 : q[1] + 88, t = "x" + String(v).replace(".", ",");
      ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); const l = 22 + t.length * 9; ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-l / 2 - 2, -13, l + 4, 29, 14); ctx.fill(); ctx.fillStyle = rouge ? "#FF5A3C" : s.mult >= 4 ? "#FFD65A" : NIVM[Math.min(3, Math.floor(s.mult) - 1)]; ctx.beginPath(); ctx.roundRect(-l / 2, -13, l, 24, 12); ctx.fill(); texte(ctx, t, rouge ? -4 : 0, 0, 18, rouge ? C : N); if (rouge) { ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(l / 2 - 14, -4); ctx.lineTo(l / 2 - 5, -4); ctx.lineTo(l / 2 - 9.5, 4); ctx.fill(); } ctx.restore();
    }

    /* --- Les commandes --- */
    const touches = {}, doigts = new Map(), yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    const suivre = e => { s.doigt = (xDe(e) - 180) / 108; s.allure = borne((520 - yDe(e)) / 210, 0, 1); };
    const presser = c => { appuis[c ? 1 : 0] = tv; appui(s, c); };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigts.set(e.pointerId, { y: yDe(e), c: xDe(e) >= 180 ? 1 : 0 }); suivre(e); presser(e.button === 2 ? 1 : xDe(e) >= 180 ? 1 : 0); };
    const bouge = e => { if (clos) return; const d = doigts.get(e.pointerId); if (e.pointerType === "mouse" || d) suivre(e); if (d && d.y - yDe(e) > 20) { monter1(s); d.y = -99; } };
    const enHaut = e => { if (!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId); if (!clos && !doigts.size) relache(s); };
    const TOUCHES = { ArrowLeft: 0, ArrowRight: 1, f: 0, j: 1, F: 0, J: 1 };
    const enfonce = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, dans = k in TOUCHES || k === " " || k === "Enter" || k === "ArrowUp" || k === "ArrowDown"; if (!dans) return; e.preventDefault(); if (e.repeat || clos) return; touches[k] = 1;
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
      if (u < 1) { const r = q[2] * (0.5 + 3.4 * doux(u)), a = 1 - u; for (const [w, k] of [[16, 0.16], [6, 0.4], [2, 0.8]]) { ctx.strokeStyle = "rgba(255,214,120," + k * a + ")"; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 0.5, 0, 0, 6.3); ctx.stroke(); } }
      if (g < 1) { const k = LI.nuit || SOIR ? 1.3 : 0.85, a = Math.sin(Math.PI * Math.min(1, g * 1.15)) , d = ctx.createRadialGradient(q[0], q[1], 8, q[0], q[1], 330); d.addColorStop(0, "rgba(255,232,160," + k * 0.3 * a + ")"); d.addColorStop(0.3, "rgba(255,196,110," + k * 0.2 * a + ")"); d.addColorStop(1, "rgba(255,180,90,0)"); ctx.fillStyle = d; ctx.fillRect(0, HAUT, W, H - HAUT); ctx.beginPath(); for (let i = 0; i < 9; i++) { const t = i * 0.698 + tv * 0.22, l = 420; ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(t - 0.09) * l, q[1] + Math.sin(t - 0.09) * l); ctx.lineTo(q[0] + Math.cos(t + 0.09) * l, q[1] + Math.sin(t + 0.09) * l); } ctx.fill(); }
      ctx.restore();
    }

    /* --- La vue de côté : le vrai bassin au-dessus, et l'eau coupée par la vitre au-dessous --- */
    const YS = 300, YF = 456, SM = 45.8, Xz = z => 180 + (z - tz) * SM; let avance = 0;
    const vague = x => YS + 2.2 * Math.sin(x * 0.045 + te * 2.6) + 1.3 * Math.sin(x * 0.11 - te * 3.4);
    function cordesCote() {
      for (let i = 1; i < 6; i++) { const x = (i - 3) * LARG, dx = i < 3 ? 0.76 : 0.5, n = Math.ceil((i < 3 ? 13 : 10 - i) / dx); for (let j = -n; j <= n; j++) { const k = Math.round(tz / dx) + j, z = k * dx; if (z < 0.1 || z > LB - 0.1) continue; const q = P3(x, 0.05 + houle(x, z) * 1.6, z); if (!q || q[0] < -12 || q[0] > W + 12) continue; const r = q[2] * 0.12, bout = z < 5 || z > LB - 5; ctx.fillStyle = "rgba(10,20,80,.25)"; ctx.beginPath(); ctx.ellipse(q[0], q[1] + r * 0.9, r * 1.7, r * 0.5, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = bout ? R : LI.corde[((k % 4) + 4) % 4 < 2 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * 1.7, r, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(q[0], q[1] - r * 0.4, r, r * 0.25, 0, 0, 6.3); ctx.fill(); } }
    }
    function dessous(a) {
      const g = ctx.createLinearGradient(0, YS, 0, YF); g.addColorStop(0, teinte(LI.eau[1], "#FFFFFF", 0.2)); g.addColorStop(0.3, LI.eau[1]); g.addColorStop(1, LI.creux); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, YF); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, vague(x)); ctx.lineTo(W, YF); ctx.fill();
      // La paroi d'en face : carreaux noyés, frise et logo de l'unité, projecteurs la nuit.
      const Xp = z => 180 + (z - tz) * SM * 0.55, z0 = Math.floor(tz - 8), haut = YS + 16, bas = 424; ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 17; i++) { const x = Xp(z0 + i); ctx.moveTo(x, haut); ctx.lineTo(x, bas); } for (let y = haut + 18; y < bas; y += 22) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
      for (let k = Math.floor((tz - 9) / 10); k <= (tz + 9) / 10; k++) { const x = Xp(k * 10 + 5); if (LI.nuit) lueur(ctx, Xp(k * 10), 372, 74, "120,214,255", 0.55); if (k >= 0 && k * 10 + 5 < LB && logoP.complete && logoP.naturalWidth) { ctx.globalAlpha = 0.34; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 370, 34, 0, 6.3); ctx.fill(); ctx.drawImage(logoP, x - 32, 338, 64, 64); ctx.globalAlpha = 1; } }
      // Les rais de lumière qui tombent de la surface.
      ctx.fillStyle = "rgba(" + (T.lieu === "bain" ? "255,226,160" : "255,255,255") + ",.09)"; for (let i = 0; i < 6; i++) { const X = ((i * 76 - tz * SM * 0.3 + 14 * Math.sin(te * 0.7 + i)) % 456 + 456) % 456 - 48; ctx.beginPath(); ctx.moveTo(X, YS); ctx.lineTo(X + 26 + i % 3 * 8, YS); ctx.lineTo(X - 34, YF); ctx.lineTo(X - 92, YF); ctx.fill(); }
      // Le fond carrelé qui vient vers la vitre, sa ligne noire, la lumière qui y danse, l'ombre du nageur.
      const f = ctx.createLinearGradient(0, bas, 0, YF); f.addColorStop(0, teinte(LI.creux, LI.eau[1], 0.3)); f.addColorStop(1, teinte(LI.eau[1], LI.eau[0], 0.45)); ctx.fillStyle = f; ctx.fillRect(0, bas, W, YF - bas); ctx.strokeStyle = "rgba(20,20,90,.24)"; ctx.beginPath(); for (let i = -1; i < 18; i++) { const z = z0 + i; ctx.moveTo(Xp(z), bas); ctx.lineTo(Xz(z), YF); } ctx.moveTo(0, 436); ctx.lineTo(W, 436); ctx.stroke(); const za = Math.max(1.8, tz - 6), zb = Math.min(LB - 1.8, tz + 6); ctx.fillStyle = "rgba(14,12,60,.7)"; if (zb > za) { ctx.beginPath(); ctx.moveTo(mel(Xp(za), Xz(za), 0.5), 440); ctx.lineTo(mel(Xp(zb), Xz(zb), 0.5), 440); ctx.lineTo(mel(Xp(zb), Xz(zb), 0.8), 449); ctx.lineTo(mel(Xp(za), Xz(za), 0.8), 449); ctx.fill(); }
      ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 12; i++) { const X = ((i * 41 - tz * SM * 0.8) % 480 + 480) % 480 - 60, y = 428 + i % 4 * 7; ctx.moveTo(X, y); ctx.quadraticCurveTo(X + 12, y - 4 - 2 * Math.sin(te * 3 + i), X + 26, y); } ctx.stroke();
      const xj = Xz(zDe(s.L, Math.min(LB, s.d))); ctx.fillStyle = "rgba(10,8,60,.26)"; ctx.beginPath(); ctx.ellipse(xj, 441, 58, 6, 0, 0, 6.3); ctx.fill();
      // La ligne verte du temps à battre traverse la vitre ; la zone du mur s'allume quand il approche.
      if (!T.k && s.tc > 0) { const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)); if (!p.fini) { const X = Xz(zDe(p.L, p.d)); ctx.fillStyle = "rgba(92,240,160,.75)"; ctx.fillRect(X - 2, YS, 4, YF - YS); } }
      if (a.t === "mur" || a.t === "relais") { const zm = zDe(s.L, LB), sz = sens(s.L), l = a.t === "mur" ? [0.5, 1.3] : [-0.05, 0.4], A = Xz(zm - sz * l[0]), E = Xz(zm - sz * l[1]); ctx.fillStyle = "rgba(92,240,160,.34)"; ctx.fillRect(Math.min(A, E), YS, Math.abs(E - A), YF - YS); }
    }
    // Les murs en coupe, le socle de la vitre et ses repères de distance.
    function socle() {
      const [a, b] = LI.plage; for (const [z, c] of [[0, -1], [LB, 1]]) { const X = Xz(z); if (c < 0 ? X < 0 : X > W) continue; const x0 = c < 0 ? -2 : X, l = c < 0 ? X + 2 : W - X + 2, g = ctx.createLinearGradient(0, 286, 0, YF); g.addColorStop(0, amb(a)); g.addColorStop(1, teinte(amb(b), N, 0.25)); ctx.fillStyle = g; ctx.fillRect(x0, 286, l, YF - 286); ctx.strokeStyle = "rgba(38,7,109,.16)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 9; i++) { ctx.moveTo(X + c * i * 22, 286); ctx.lineTo(X + c * i * 22, YF); } for (let y = 308; y < YF; y += 22) { ctx.moveTo(x0, y); ctx.lineTo(x0 + l, y); } ctx.stroke(); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.fillRect(c < 0 ? X - 5 : X, 288, 5, 52); ctx.strokeRect(c < 0 ? X - 5 : X, 288, 5, 52); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X, 286); ctx.lineTo(X, YF); ctx.moveTo(x0, 286); ctx.lineTo(x0 + l, 286); ctx.stroke(); }
      const g = ctx.createLinearGradient(0, YF, 0, H); g.addColorStop(0, teinte(amb(a), "#FFFFFF", 0.3)); g.addColorStop(0.12, amb(b)); g.addColorStop(1, teinte(amb(b), N, 0.55)); ctx.fillStyle = g; ctx.fillRect(0, YF, W, H - YF); ctx.strokeStyle = "rgba(38,7,109,.18)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = Math.floor(tz - 5); i < tz + 5; i++) { ctx.moveTo(Xz(i), YF); ctx.lineTo(Xz(i), H); } for (let y = YF + 40; y < H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(0, YF - 1.5, W, 3);
      for (let m = Math.max(5, Math.ceil((tz - 5) / 5) * 5); m < Math.min(LB, tz + 5); m += 5) { const X = Xz(m); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(X - 20, YF + 5, 40, 16, 8); ctx.fill(); texte(ctx, (sens(s.L) > 0 ? LB - m : m) + " m", X, YF + 13.5, 10, Y); }
    }
    function deCote(dt, a, z) {
      loin(); eau(); bords(); mur(LB, 1); mur(0, -1); cordesCote(); ligneVerte(); for (const f of [5, LB - 5]) if (Math.abs(f - tz) < 9) fanions(f);
      const tc = s.phase === "fiche" || s.phase === "marques" && !s.parti ? 0 : moment(s); s.riv.slice().sort((p, q) => p.couloir - q.couloir).forEach(r => { const p = rival(s, r, tc); if (Math.abs(zDe(p.L, p.d) - tz) < 13) concurrent(r, tc); });
      dessous(a);
      // Les traits de vitesse et le sillage doré de la vague, derrière le nageur.
      const sz = sens(s.L), X = Xz(z), fort = s.vague > 0 && s.phase === "nage"; if (!calme && s.phase === "nage" && (fort || s.rythme > 0.9)) for (let i = 0; i < 9; i++) { const u = (i * 0.37 + tv * (fort ? 2.6 : 1.7)) % 1, l = 26 + 40 * (1 - u); ctx.strokeStyle = fort ? "rgba(255,214,90," + 0.85 * (1 - u) + ")" : "rgba(255,255,255," + 0.5 * (1 - u) + ")"; ctx.lineWidth = fort ? 4 : 2; ctx.lineCap = "round"; const x = X - sz * (50 + u * 130), y = YS - 8 + (i * 23) % 50; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sz * l, y); ctx.stroke(); }
      if (fort) lueur(ctx, X, YS + 6, 105, "255,214,90", 0.55);
      equipier(); joueur(z);
      // L'eau devant lui : un voile, la ligne de flottaison et son liseré.
      ctx.fillStyle = "rgba(" + (LI.nuit ? "20,90,190" : "40,140,200") + ",.2)"; ctx.beginPath(); ctx.moveTo(0, YF); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, vague(x)); ctx.lineTo(W, YF); ctx.fill(); for (const [w, c, d] of [[7, "rgba(255,255,255,.22)", 3], [2.6, fort ? "#FFE28A" : "#FFFFFF", 0]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx[x ? "lineTo" : "moveTo"](x, vague(x) + d); ctx.stroke(); }
      if (s.phase === "coulee" || s.phase === "virage") { ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.4; for (let i = 0; i < 10; i++) { const u = (i * 0.29 + tv * 0.9) % 1; ctx.beginPath(); ctx.arc(X + sz * (30 - i * 9) - sz * u * 34, YS + 52 - u * 48, 2 + i % 3, 0, 6.3); ctx.stroke(); } }
      embruns(dt); socle(); reperes(a);
    }
    // L'équipier qui attend sur le plot, au relais.
    function equipier() { if (!passage(s) || s.phase !== "nage" && s.phase !== "attente" || LB - s.d > 12) return; const b = BONNETS[(s.L + 1) % 4], sz = sens(s.L); corps(XJ, 0.75, zDe(s.L, LB) + sz * 0.4, sz > 0 ? Math.PI : 0, debout(LB - s.d < 4), { bonnet: b[0], bande: b[1], maillot: O, logo: 1, pret: 1 }, 1); }

    /* --- L'arcade : ce qui saute aux yeux, dans les deux vues --- */
    const YP = PR ? 128 : 200, sauts = []; const sauter = (t, c, px) => { if (sauts.length > 4) sauts.shift(); sauts.push({ t, c, px: px || 20, n: tv, k: sauts.length % 2 ? 1 : -1 }); };
    function spectacle(x, z) {
      const q = P3(x, 0.2, z); if (!q) return; const X = borne(q[0], 60, W - 60), Y0 = PR ? YS - 52 : q[1] - 62;
      for (let i = sauts.length - 1; i >= 0; i--) { const p = sauts[i], u = (tv - p.n) / 0.75; if (u >= 1) { sauts.splice(i, 1); continue; } const k = calme ? 1 : u < 0.2 ? 0.5 + u * 3.5 : 1.2 - Math.min(0.2, (u - 0.2)); ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 2.5); ctx.translate(p.px > 28 ? borne(X, 104, W - 104) : X + p.k * 34, Y0 - (calme ? 0 : 34 * u)); ctx.scale(k, k); ctx.font = "800 " + p.px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.strokeText(p.t, 0, 0); ctx.fillStyle = p.c; ctx.fillText(p.t, 0, 0); ctx.restore(); }
      // Trois quarts : les filets de vitesse filent le long du nageur pendant la vague.
      if (!PR && !calme && s.phase === "nage" && (s.vague > 0 || s.rythme > 0.9)) { const sz = sens(s.L); ctx.lineCap = "round"; for (let i = 0; i < 9; i++) { const u = (i * 0.31 + tv * 1.7) % 1, c = (i % 2 ? 1 : -1) * (0.55 + (i % 3) * 0.22), a = P3(x + c, 0.1, z + sz * (1.4 - u * 4)), b = P3(x + c, 0.1, z + sz * (0.8 - u * 4)); if (!a || !b) continue; ctx.strokeStyle = (s.vague > 0 ? "rgba(255,214,90," : "rgba(255,255,255,") + 0.85 * Math.sin(Math.PI * u) + ")"; ctx.lineWidth = s.vague > 0 ? 3.4 : 1.8; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
    }

    /* --- Une image --- */
    function derriere(dt, a, z, x, sz, sousV) {
      loin(); eau(); if (!s.lib) { bords(); if (Math.cos(lacet) > 0) { mur(LB, 1); } else mur(0, -1); }
      ligneVerte(); if (!s.lib) { const av = Math.cos(lacet) > 0; cordes(); for (const f of av ? [LB - 5, 5] : [5, LB - 5]) if ((f - tz) * (av ? 1 : -1) > 0.5) fanions(f); if (av) { if (tz < 9) mur(0, -1); } else if (tz > LB - 9) mur(LB, 1); }
      else { arche(); if (tz < 12) { boite(-9, 9, 0, 0.3, -6, -0.1, amb("#B98B5C"), amb("#8C5E36"), amb("#8C5E36")); for (let i = -12; i < 13; i++) { const x = i * 0.7; if (i % 3 === 0) poly([[x, 0.31, -6], [x + 0.7, 0.31, -6], [x + 0.7, 0.31, -0.1], [x, 0.31, -0.1]], "rgba(255,220,170,.12)"); poly([[x - 0.025, 0.31, -6], [x + 0.025, 0.31, -6], [x + 0.025, 0.31, -0.1], [x - 0.025, 0.31, -0.1]], "rgba(50,25,20,.5)"); } if (SOIR) poly([[-9, 0.32, -0.22], [9, 0.32, -0.22], [9, 0.32, -0.1], [-9, 0.32, -0.1]], "rgba(255,196,120,.8)"); } }
      // Tout ce qui flotte, du plus loin au plus près.
      const tc = s.phase === "fiche" || s.phase === "marques" && !s.parti ? 0 : moment(s), Q = s.riv.map(r => { const p = rival(s, r, tc); const der = s.lib && p.D < s.d - 0.2 && !p.pret; return [zDe(p.L, p.d) + (der ? 6 + s.d - p.D : 0), () => { ctx.globalAlpha = der ? 0.6 : 1; concurrent(r, tc, der); ctx.globalAlpha = 1; }, s.lib ? xRival(s, r, p.D) : xCouloir(r.couloir)]; }); Q.push([z, () => { if (!sousV && a.t !== "dos") reperes(a); joueur(z); if (sousV) reperes(a); }, x]); if (passage(s)) Q.push([zDe(s.L, LB) + sz * 0.4, equipier, x]); if (s.lib) { s.bouees.forEach(b => Q.push([b.z, () => bouee(b), b.x])); s.meduses.forEach(m => Q.push([m.z, () => meduse(m), m.x])); }
      const sg = 1, pf = q => q[0] * cL + q[2] * sL; Q.sort((p, q) => pf(q) - pf(p)); for (const q of Q) if (sg * (q[0] - tz) < 75 && sg * (q[0] - tz) > -5) q[1](); if (a.t === "dos") reperes(a);   // la barre de la bulle passe devant tout le monde
      embruns(dt); if (!s.lib) for (const f of [5, LB - 5]) if (Math.abs(f - tz) < 3.4 && (f - tz) * sg <= 0.5 && !s.lib) fanions(f);
      // Sous l'eau : un voile bleu, des rais de lumière et des bulles ; à l'air : neige ou vapeur.
      if (vueK > 0.03) { ctx.fillStyle = "rgba(10,70,150," + 0.26 * vueK + ")"; ctx.fillRect(0, HAUT, W, H - HAUT); ctx.fillStyle = "rgba(255,255,255," + 0.07 * vueK + ")"; for (let i = 0; i < 4; i++) { const X = 30 + i * 100 + 12 * Math.sin(tv * 0.8 + i); ctx.beginPath(); ctx.moveTo(X, HAUT); ctx.lineTo(X + 34, HAUT); ctx.lineTo(X - 30, H); ctx.lineTo(X - 100, H); ctx.fill(); } if (!calme) for (const f of flocons) { const Y1 = H - ((tv * (60 + f[2] * 40) + f[1]) % (H - 60)); ctx.strokeStyle = "rgba(255,255,255," + 0.6 * vueK + ")"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(f[0] + 4 * Math.sin(tv * 3 + f[3]), Y1, f[2] * 1.7, 0, 6.3); ctx.stroke(); } }
      else if (LI.neige && !calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const f of flocons) { ctx.beginPath(); ctx.arc((f[0] + 12 * Math.sin(tv + f[3]) + W) % W, 58 + (f[1] + tv * 26 * f[2]) % (H - 58), f[2], 0, 6.3); ctx.fill(); } }
      // Le bain-marie fume au ras de l'eau ; la chambre froide givre les bords de l'image ; la nuit assombrit les coins.
      if (LI.vapeur && vueK < 0.5) { const b = voile("vapeur"); for (let i = 0; i < 9; i++) { const u = ((calme ? 0.45 : tv * 0.085) + i * 0.111) % 1, l = 90 + u * 120, X = (i * 97 + 30 * Math.sin(u * 4 + i * 2)) % 400 - 20; ctx.globalAlpha = 0.5 * Math.sin(Math.PI * u); ctx.drawImage(b, X - l / 2, 400 - (i % 3) * 90 - u * 170, l, l * 0.62); } ctx.globalAlpha = 1; }
      if (LI.neige) { ctx.globalAlpha = 0.72; ctx.drawImage(voile("givre"), 0, HAUT, W, H - HAUT); ctx.globalAlpha = 1; }
      if (LI.nuit) { if (!tr.v) { tr.v = ctx.createRadialGradient(180, 340, 150, 180, 340, 400); tr.v.addColorStop(0, "rgba(6,2,30,0)"); tr.v.addColorStop(1, "rgba(6,2,30,.62)"); } ctx.fillStyle = tr.v; ctx.fillRect(0, HAUT, W, H - HAUT); }
    }
    function dessiner(dt) {
      tv += dt; te += dt * (calme ? 0.06 : 1); lent = borne(lent + (dt > 0.026 ? 1 : -0.25), 0, 90); const sz = sens(s.L), a = attendu(s), z = s.phase === "fiche" || s.phase === "marques" ? 0 : zDe(s.L, s.d), x = s.lib ? s.x : XJ;
      const sousV = s.phase === "coulee" ? 1 : 0, dep = s.phase === "fiche" || s.phase === "marques" ? 1 : 0; vueK += ((sousV ? 1 : dep ? -0.6 : 0) - vueK) * Math.min(1, 3 * dt); camV += (s.v - camV) * Math.min(1, 2 * dt); lacet = LACET; ty = 0; avance += (sz * (s.lib ? 0.2 : 1.1) - avance) * Math.min(1, (calme ? 9 : 2.6) * dt); tz = z + avance;
      if (PR) { hc = 3.4; bc = 6.49; tx = XJ; } else if (s.lib) { hc = 5.4; bc = 6.2 + 0.25 * borne(camV - 1.5, 0, 1.5); tx = mel(tx, x, Math.min(1, 7 * dt)); } else { hc = 4.64 - 0.45 * Math.max(0, vueK); bc = 5.76 + 0.3 * borne(camV - 1.5, 0, 1.5); tx = XJ; }
      camera(); const co = (tv - frappe) / 0.28, tape = !calme && co >= 0 && co < 1; ctx.save(); if (tape) ctx.translate(3.5 * (1 - co) * Math.sin(co * 19), 2.5 * (1 - co) * Math.cos(co * 16));
      if (PR) deCote(dt, a, z); else derriere(dt, a, z, x, sz, sousV);
      ctx.restore(); if (tape) { ctx.fillStyle = "rgba(255,250,225," + 0.34 * (1 - co) + ")"; ctx.fillRect(0, 0, W, H); }
      if (!clos) { jauges(x, z); multiplicateur(x, z); }
      spectacle(x, z); eclats(x, z);
      tableau();
      // Le bip : trois feux, puis le vert.
      if (s.phase === "marques" || tv - bipT < 0.7) { const v = s.parti || tv - bipT < 0.7; ctx.fillStyle = "rgba(38,7,109,.85)"; ctx.beginPath(); ctx.roundRect(126, 74, 108, 40, 20); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = v ? "#5CF0A0" : s.tm > 0.35 * (i + 1) ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(150 + i * 30, 94, 10, 0, 6.3); ctx.fill(); } if (v && s.phase === "marques") texte(ctx, "BIP !", 180, 140, 30, C); }
      if (s.phase === "fiche") fiche();
      else if (!clos) {
        const qj = P3(x, 0.05, z + elance()), cle = NAGES[nage(s)] && nage(s) + s.L; if (s.phase === "nage" && cle !== motN) { motN = cle; motT = tv; } let t = s.phase === "marques" ? (s.parti ? "" : "Attendez…") : s.o2 < REG.o2Dur && s.phase === "nage" ? (s.lib ? "Ralentissez !" : "Respirez !") : PR ? "" : a.t === "coulee" ? "Remontez" : a.t === "mur" ? (s.L === s.nages.length - 1 ? "Touchez" : "Virez") : a.t === "relais" ? "Passez" : "";
        if (!t && !tactile && s.phase === "nage" && tv - motT < 2.6) t = TOUCHE[nage(s)]; if (t && qj) mot(ctx, t, borne(qj[0], 70, W - 70), PR ? 420 : qj[1] + 112, 15, /irez !|issez !/.test(t) ? "#FF7A5C" : C, N);
        if (s.t - s.msgT < 1.1 && s.msg) pastille(s.msg, (PR ? 170 : 236) - (calme ? 0 : 6 * (s.t - s.msgT)), 15, s.msgC > 0 ? "rgba(30,120,80,.94)" : s.msgC < 0 ? "rgba(190,50,30,.94)" : "rgba(38,7,109,.86)", C);
        if (T.sprint && s.L === s.nages.length - 1 && LB - s.d < T.sprint && s.phase === "nage") pastille("Sprint !", YP, 14, Y, N);
        else if (!s.lib && s.L === s.nages.length - 1 && LB - s.d < 12 && s.phase === "nage") pastille("Derniers mètres !", YP, 13, Y, N); else if (relance(s) && s.phase === "nage") pastille("Relance !", YP, 13, O, N);
        if (!s.lib && s.phase === "virage" && s.L < s.nages.length - 1 && s.nages[s.L + 1] !== s.nages[s.L]) pastille(NAGES[s.nages[s.L + 1]].nom.toUpperCase(), YP, 19, Y, N); if (s.phase === "coulee" && s.L && (s.nages[s.L - 1] !== s.nages[s.L])) pastille(NAGES[nage(s)].nom.toUpperCase(), YP, 19, Y, N);
      } else { if (PR) ctx.translate(0, -98); ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 176, 280, 100, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (s.place === 1 && T.k ? "Victoire !" : "Qualifié !") : s.arrivee ? "Éliminé" : "Hors délai", 180, 207, 27, s.reussi ? "#5CF0A0" : Y); texte(ctx, (s.arrivee ? rang(s.place) + ", " : "") + duree(s.tA) + (T.k ? "" : " pour " + duree(T.tq)), 180, 238, 16, C); const e = s.tA - s.cible; texte(ctx, s.arrivee ? (e <= 0 ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") : fait(s).toFixed(0) + " m nagés sur " + s.total, 180, 260, 12, P); if (PR) ctx.translate(0, 98); }
    }
    const TOUCHE = { crawl: "Flèches gauche, droite", brasse: "Espace : tenir, lâcher", dos: "Flèches : la bulle", papillon: "Espace, Espace", libre: "Souris ou flèches" }; let motN = "", motT = -9, reste = 999;
    let photo = false;   // arrivée serrée : un court ralenti, une fois la touche donnée
    const arret = boucle(dt => {
      if (!clos) {
        clavier(dt); const rs = s.total - fait(s); for (const m of [50, 25, 10]) if (reste > m && rs <= m) sauter(m + " m", C, 22); reste = rs; photo = !calme && s.phase === "allonge" && T.k && Math.abs(s.cible - moment(s) - (LB - s.d) / Math.max(1, s.v)) < 0.7; pas(s, photo ? dt * 0.35 : dt); const x = s.lib ? s.x : XJ, z = zDe(s.L, Math.min(LB, s.d));
        for (const e of s.evt.splice(0)) {
          if (e === "bip") { bipT = tv; vib("tic"); } else if (e === "plonge" && s.msgC > 0) { frappe = tv; vib("coup"); } else if (e === "faux" || e === "tasse") { vib("rate"); eclabousser(x, z, 10, 1); } else if (e === "coup" || e === "petit") { if (s.q >= 1) { vib("tic"); sauter(s.pile ? "Pile !" : "Parfait", s.pile ? "#FFE28A" : "#5CF0A0", s.pile ? 20 : 16); } eclabousser(x + (nage(s) === "crawl" ? (s.cote ? 0.5 : -0.5) : 0), z, e === "petit" ? 3 : s.q >= 1 ? 7 : 4, 0.8); } else if (e === "entre") { eclabousser(x, z, 26, 1.5); vib("coup"); } else if (e === "virage") { if (s.cul && s.cul.parfait) frappe = tv; vib("coup"); eclabousser(x, z, 16, 1.2); } else if (e === "sort") eclabousser(x, z, 12, 1); else if (e === "mult") { multT = tv; multS = 1; } else if (e === "chute") { multT = tv; multS = -0.6; sauter("x1", "#FF7A5C", 24); } else if (e === "vague") { vib("bravo"); onde = tv; sauts.length = 0; sauter("LA VAGUE", "#FFE28A", 30); eclabousser(x, z, 24, 1.6); } else if (e === "ok") { vib("ok"); sauter("Bien passé", "#5CF0A0", 20); } else if (e === "arrivee") { vib(s.reussi ? "bravo" : "fin"); eclabousser(x, z, 20, 1.3); }
        }
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) {
          clos = true; if (s.reussi) gloire = tv; const st = s.stats, e = s.tA - s.cible;
          const detail = !s.arrivee ? "Hors délai après " + Math.round(fait(s)) + " m sur " + s.total : (T.k ? rang(s.place) + " en " : "") + duree(s.tA) + ", " + (s.reussi ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") + ", " + pl(st.parfaits, "geste parfait", "gestes parfaits") + ", multiplicateur moyen x" + virgule(moyenne(s), 1) + (s.arrivee && !s.fautes ? ", sans faute" : "") + (s.penal ? ", " + virgule(s.penal, 1) + " s de pénalité" : "");
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: Object.assign({}, st) }); }, 1900);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  /* ================= Les règles illustrées : regles(n), des scènes de 160 x 120 en boucle ================= */
  // Une petite caméra fixe, derrière le nageur, et les objets de la course ; o : { CY, PHI } pour cadrer plus haut ou voir l'horizon.
  const VERT = "#5CF0A0", MOI = { bonnet: Y, bande: O, maillot: O, logo: 1 }, frac = v => v - Math.floor(v);
  function scene(ctx, lieu, s, o) {
    o = Object.assign({ CY: 9, PHI: 0.64, F: 190, h: 4.64, b: 5.76, cap: -0.62 }, o); const LI = LIEUX[lieu], lib = !!LI.large, SOIR = !!LI.soir, CP = Math.cos(o.PHI), SP = Math.sin(o.PHI), cL = Math.cos(o.cap), sL = Math.sin(o.cap); if (!lib) o.CY += 50; const HZ = o.CY - o.F * Math.tan(o.PHI);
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
    // Le nageur du joueur, dans une nage, avec son écume.
    S.nageur = (x, z, po, v, col, cap, y) => { if (v) A.ecume(x, z, cap || 0, v, 1); A.corps(x, (y || 0) + houle(x, z) - 0.03, z, cap || 0, po, col || MOI, 1); };
    return S;
  }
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
      S.eau(D); S.cordes(D); S.anneau(-cote(g) * 1.35, -0.1, 0.42, 9); S.nageur(0, 0, S.pose("crawl", f, cote(k) > 0 ? 1 : 0, s), 2); S.anneau(cote(g) * 1.35, -0.1, 0.42, g - u);
      const A = S.P3(-1.35, 0, -0.1), B1 = S.P3(1.35, 0, -0.1), w = 0.5 + 0.5 * mel(cote(k), cote(k + 1), doux((f - 0.26) / 0.56)), X = mel(A[0], B1[0], w), y = mel(A[1], B1[1], w); if (!bas) trace(ctx, [[A[0], A[1] + 22], [B1[0], B1[1] + 22]]); doigt(ctx, X, y + (bas ? 5 : 22 * Math.sin(Math.PI * borne((f - 0.22) / 0.7, 0, 1))), bas); return S;
    },
    brasse(ctx, lieu, s, o) {
      // Tenir de 0,4 à 1,25 s (l'anneau plein atteint le bord), relâcher, glisser.
      const t = s % 2.6, tenu = t > 0.4 && t < 1.26, u = borne((t - 0.4) / 0.8, 0, 1), S = scene(ctx, lieu, s), D = s * 1.3; S.eau(D); S.cordes(D); const q = S.P3(0, 0.05, -0.2), pres = t > 1.06 && t < 1.5;
      if (t > 0.3 && t < 1.48) { const e = (R1, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], R1 * q[2], R1 * q[2] * 0.62, 0, 0, 6.3); ctx.stroke(); }; e(1.55, 5, "rgba(38,7,109,.6)"); e(1.55, 3, pres ? VERT : C); ctx.fillStyle = pres ? "rgba(92,240,160,.42)" : "rgba(236,213,103,.36)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.55 * u * q[2], 0.96 * u * q[2], 0, 0, 6.3); ctx.fill(); if (u > 0.05) e(1.55 * u, 3, pres ? VERT : Y); }
      S.nageur(0, 0, S.pose("brasse", t < 0.4 ? 1.99 : t < 1.26 ? (t - 0.4) / 0.86 : 1 + borne((t - 1.26) / 0.8, 0, 0.99), 0, s), t > 1.26 ? 2 : 0.7);
      if (o !== 0) { doigt(ctx, 124, tenu ? 92 : 84, tenu); if (t > 1.1 && t < 1.8) fleche(ctx, 146, 84, -Math.PI / 2, 18, VERT); } return S;
    },
    dos(ctx, lieu, s) {
      const b = Math.sin(6.2832 * (s - 0.75) / 1.8), S = scene(ctx, lieu, s, { CY: 4 }), u = (s - 0.75) / 0.9 + 0.5 + 8, X = 80 + b * 46; S.eau(s * 1.4); S.cordes(s * 1.4); S.nageur(0, 0.1, S.pose("dos", frac(u), Math.floor(u) % 2, s), 1.6);
      ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(16, 84, 128, 20, 10); ctx.fill(); ctx.strokeStyle = C; ctx.lineWidth = 1.5; ctx.stroke(); trace(ctx, [[34, 94], [126, 94]]); ctx.fillStyle = "rgba(92,240,160,.5)"; ctx.beginPath(); ctx.arc(X, 94, 12.5, 0, 6.3); ctx.fill(); ctx.fillStyle = B; ctx.strokeStyle = N; ctx.beginPath(); ctx.arc(X, 94, 8, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(X - 2.5, 91, 2.4, 0, 6.3); ctx.fill(); doigt(ctx, X, 108, 1); return S;
    },
    papillon(ctx, lieu, s, haut) {
      // Deux touches, à 0,8 et 1,2 s, puis une pause ; haut : la seconde touche glisse vers le haut, la tête sort.
      const t = s % 2.4, S = scene(ctx, lieu, s, { CY: 4 }), n = t >= 0.72 && t < 0.92 ? 1 : t >= 1.12 && t < (haut ? 1.6 : 1.34) ? 2 : 0; S.eau(s * 1.5); S.cordes(s * 1.5);
      const ph = t < 0.8 ? 0.97 : t < 1.12 ? 0.02 : borne(0.04 + (t - 1.12) / 0.95, 0, 0.97); S.nageur(0, 0, S.pose("papillon", ph, 0, s, { tete: haut && t > 1.12 && t < 1.9 }), 1.8);
      if (haut) { const y = n === 2 ? mel(104, 62, doux((t - 1.12) / 0.3)) : t >= 1.6 || t < 0.4 ? 104 : 104; trace(ctx, [[128, 106], [128, 56]]); fleche(ctx, 146, 78, -Math.PI / 2, 26, Y); doigt(ctx, 128, n === 2 ? y : 104, n === 2); }
      else { ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(16, 86, 128, 24, 12); ctx.fill(); for (let i = 1; i < 3; i++) { ctx.fillStyle = n === i || t > (i === 1 ? 0.8 : 1.2) && t < 2 ? Y : "rgba(255,251,242,.4)"; ctx.strokeStyle = C; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(10 + i * 26, 98, 9, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i), 10 + i * 26, 98.5, 11, N); } const l = 56 * borne((t < 0.72 ? t + 1.06 : t - 1.34) / 1.78, 0, 1); ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(80, 98); ctx.lineTo(136, 98); ctx.stroke(); if (l > 1 && !n && (t > 1.34 || t < 0.72)) { ctx.strokeStyle = B; ctx.beginPath(); ctx.moveTo(80, 98); ctx.lineTo(80 + l, 98); ctx.stroke(); } const X = t < 0.92 ? 36 : t < 1.12 ? mel(36, 62, (t - 0.92) / 0.2) : t < 1.34 ? 62 : mel(62, 36, doux((t - 1.8) / 0.5)); doigt(ctx, X, n ? 98 : 74, n > 0); if (n) texte(ctx, String(n), X, 98.5, 10, N); } return S;
    },
  };
  // Un mur qui arrive, une touche juste (à 1,2 s), la culbute et le retour. o.dos : le doigt se lève ; o.suite : nage de la longueur suivante.
  function virer(ctx, lieu, s, o) {
    o = o || {}; const t = s % 2.8, S = scene(ctx, lieu, s, { CY: 26 }), zm = 1.75, z = t < 1.2 ? -1.35 + t * 1 : -0.15, r = borne((t - 1.2) / 0.6, 0, 1), zf = t < 1.8 ? z : z - (t - 1.8) * 1.5, n = o.dos ? "dos" : o.nage || "crawl"; S.eau(0.5); S.cordes(0.5, zm); S.mur(zm); S.anneau(0, zm - 0.45, 0.62, 1.2 - t);
    if (t < 1.2) S.nageur(0, z, S.pose(n, frac(t / 0.8 + 0.4), Math.floor(t / 0.8) % 2, s), 1.5);
    else { const po = r < 1 ? S.pose("coulee", 0, 0, 0) : S.pose(o.suite || n, frac(t / 0.8), Math.floor(t / 0.8) % 2, s), g = Math.sin(Math.PI * r); if (r < 1) { po.sous = 0; po.jambes = [-1, 1].map(c => [[-1 + 0.38 * g, c * 0.16, -0.05], [-1.42 + 1 * g, c * 0.13, 0.05 + 0.1 * g]]); po.bras = [-1, 1].map(c => [0.78 - 0.7 * g, c * (0.06 + 0.32 * g), 0, 0, 0.1]); } S.nageur(0, r < 1 ? mel(zf, zf + 0.5, g) : zf, po, r < 1 ? 0 : 1.6, MOI, Math.PI * doux(r)); }
    if (o.dos) S.fanions(0.2); const bas = o.dos ? t < 1.12 : t > 1.1 && t < 1.42; if (!o.muet) { doigt(ctx, 128, bas ? 98 : 88, bas); if (o.dos && t > 1.1 && t < 1.9) fleche(ctx, 148, 88, -Math.PI / 2, 20, VERT); } if (t > 1.1 && t < 1.9 && !o.muet) verdict(ctx, 24, 98, 1); return S;
  }
  // Le relais : l'arrivant en bas, l'équipier sur le plot, face à nous. vole : l'équipier part avant la touche.
  function relayer(ctx, s, vole) {
    const t = s % 2.8, S = scene(ctx, "olympique", s, { CY: 46, F: 176 }), zm = 1.5, tp = vole ? 0.75 : 1.2, z = Math.min(-1.7 + t * (vole ? 0.75 : 1.25), -0.05), EQ = { bonnet: P, bande: V, maillot: O, logo: 1 }, u = borne((t - tp) / 0.7, 0, 1); S.eau(0.5); S.cordes(0.5, zm); S.mur(zm); if (t < tp + 0.25) S.anneau(0, zm - 0.45, 0.62, tp === 1.2 ? 1.2 - t : 0.95 - t * 0.35);
    const po = u ? Object.assign(S.pose("coulee", 0, 0, 0), { sous: 0, ut: 0.05 }) : Object.assign(S.debout(t > 0.5), { face: 1 }), eq = () => { if (u < 1) S.corps(u ? -0.9 * u : 0, u ? 0.95 * (1 - u) + 1.5 * u * (1 - u) : 0.75, zm + 0.45 - 2.2 * u, u ? Math.PI * 1.08 : Math.PI, po, EQ, 1); };
    if (!u) eq(); const touche = z > -0.1, pn = S.pose(touche ? "coulee" : "crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s); if (touche) { pn.sous = 0; pn.ut = 0.05; } S.nageur(0, z, pn, touche ? 0 : 1.5, { bonnet: Y, bande: O, maillot: O, logo: 1 }); if (u) eq();
    if (u > 0.9 && t < tp + 1.3) for (let i = 0; i < 9; i++) { const q = S.P3(-0.9 + Math.cos(i * 0.7) * (t - tp) * 0.7, 0.35 * Math.abs(Math.sin(i * 1.7)), -0.4 + Math.sin(i * 0.7) * (t - tp) * 0.6); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 6.3); ctx.fill(); }
    const bas = t > tp - 0.1 && t < tp + (vole ? 0.55 : 0.3); doigt(ctx, 132, bas ? 100 : 90, bas); if (t > tp - 0.06 && t < 2.4) { verdict(ctx, 24, 100, !vole); if (vole) mot(ctx, "+1,5 s", 32, 78, 11, C, "#BE321E"); } return S;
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
        if (u < 1) { const po = u ? Object.assign(S.pose("coulee", 0, 0, 0), { sous: 0, ut: 0.05 }) : S.debout(t > 0.3); S.corps(0, u ? 0.95 * (1 - u) + 1.5 * u * (1 - u) : 0.75, -0.35 + 2.6 * u, 0, po, MOI, 1); } else for (let i = 0; i < 12; i++) { const e = t - 1.87, q = S.P3(Math.cos(i * 0.53) * (0.3 + e), 0.7 * e * (1.6 - e) * Math.abs(Math.sin(i * 1.9)) * 1.6, 2.4 + Math.sin(i * 0.53) * (0.2 + e * 0.6)); ctx.fillStyle = "rgba(255,255,255," + borne(1.4 - e, 0.1, 0.95) + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], 2.8, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(8, 7, 62, 22, 11); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = vert ? VERT : t > 0.2 + i * 0.25 ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(21 + i * 18, 18, 6.5, 0, 6.3); ctx.fill(); } const bas = t > 1.08 && t < 1.45; doigt(ctx, 130, bas ? 98 : 88, bas); } },
      { titre: "Alternez les bras", texte: "Touchez à gauche, à droite, quand l'anneau se ferme.", dessin(ctx, L, H1, s) { GESTE.crawl(ctx, "ecole", s); } },
      { titre: "Tenez pour respirer", texte: "Gardez l'appui un instant : le souffle remonte.", dessin(ctx, L, H1, s) {
        const t = s % 2.4, tenu = t > 0.6 && t < 1.8, S = scene(ctx, "ecole", s); S.eau(s * 1.5); S.cordes(s * 1.5); const ph = t < 0.6 ? 0.55 + t * 0.7 : borne((t - 0.6) / 1.5, 0, 0.999), q = S.P3(1.35, 0, -0.1); S.nageur(0, 0, S.pose("crawl", ph, t < 0.6 ? 0 : 1, s, { tete: tenu && t > 0.75 }), 1.8);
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
      ctx.fillStyle = C; ctx.fillRect(79, 0, 2, 120); ctx.fillRect(0, 59, 160, 2); ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.strokeRect(on % 2 * 80 + 1.5, (on > 1 ? 60 : 0) + 1.5, 77, 57); for (let i = 0; i < 4; i++) { const x = i % 2 * 80 + 11, y = (i > 1 ? 60 : 0) + 11; ctx.fillStyle = on === i ? Y : C; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, String(i + 1), x, y + 0.5, 10, N); } } }, { titre: "Visez le x4", texte: "Gestes au centre : il monte. Une faute : retour à x1.", dessin(ctx, L, H1, s) {
      const t = s % 3.2, S = GESTE.crawl(ctx, "froid", s), v = t < 0.4 ? 2 : t < 0.8 ? 2.5 : t < 1.2 ? 3 : t < 2.3 ? 4 : 1, faute = t >= 2.3, u = borne((t - (t < 0.4 ? 0 : t < 0.8 ? 0.4 : t < 1.2 ? 0.8 : t < 2.3 ? 1.2 : 2.3)) / 0.3, 0, 1), k = (0.9 + 0.14 * v) * (1 + 0.3 * (1 - u)); ctx.save(); ctx.translate(80, 24); ctx.scale(k, k); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-24, -12, 48, 27, 13); ctx.fill(); ctx.fillStyle = faute ? C : v >= 4 ? "#FFD65A" : v >= 3 ? "#FFB84A" : "#FFE98A"; ctx.beginPath(); ctx.roundRect(-22, -12, 44, 23, 11); ctx.fill(); texte(ctx, "x" + String(v).replace(".", ","), 0, 0, 16, N); ctx.restore(); verdict(ctx, 134, 24, !faute); return S; } }],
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
    11: [{ titre: "Lisez l'annonce", texte: "À chaque mur, la nage est tirée au sort.", dessin(ctx, L, H1, s) {
      const t = s % 3.6, i = Math.floor(s / 3.6) % 4, L1 = ["dos", "brasse", "papillon", "crawl"], n = L1[i]; virer(ctx, "nuit", Math.min(t, 2.75), { muet: 1, nage: L1[(i + 3) % 4], suite: n }); const tir = t < 1; mot(ctx, (tir ? L1[(i + 1 + Math.floor(t / 0.34)) % 4] : n).toUpperCase(), 80, 20, tir ? 13 : 16, tir ? C : Y, N); if (!tir) { ctx.save(); ctx.translate(108, 84); if (n === "dos") { ctx.fillStyle = B; ctx.strokeStyle = N; ctx.lineWidth = 1.5; const x = 22 + 14 * Math.sin((t - 0.75) * 3.49); ctx.beginPath(); ctx.arc(x, 0, 7, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); doigt(ctx, 108 + x, 98, 1); } else { ctx.restore(); const bas = n === "brasse" ? t % 1.2 < 0.7 : n === "crawl" ? t % 0.6 < 0.3 : t % 1.4 < 0.15 || t % 1.4 > 0.35 && t % 1.4 < 0.5; doigt(ctx, n === "crawl" ? (Math.floor(t / 0.6) % 2 ? 24 : 136) : 134, bas ? 98 : 90, bas); } } } }],
    abri: [{ titre: "Abritez-vous derrière", texte: "Dans le sillage d'un rival, le souffle dure plus.", dessin(ctx, L, H1, s) {
      const S = scene(ctx, "lac", s, LARGE), f = doux(borne(Math.sin(6.2832 * (s - 0.45) / 3.2) * 1.6 + 0.5, 0, 1)), x = -1.5 + 1.5 * f; S.eau(s * 2.2); const po = S.pose("crawl", frac(s / 0.7), Math.floor(s / 0.7) % 2, s); S.ecume(0, 3.5, 0, 2, 1); S.corps(0, 0, 3.5, 0, po, { bonnet: G, bande: "#BFE8D3", maillot: G }, 1); auLarge(S, x, f > 0.02 && f < 0.98 ? 0.4 * Math.sign(Math.cos(6.2832 * (s - 0.45) / 3.2)) : 0, s, 1.6); doigt(ctx, 80 + 20 * f, 108, 1); souffle(ctx, 0.35 + 0.45 * f, f > 0.8); } }],
  };
  // La vue de côté en petit : la halle, les couloirs du fond, la coupe d'eau, et les cibles en bas, là où se pose le doigt.
  function coupe(ctx, lieu, s, d, zm) {
    const LI = LIEUX[lieu], A = objets({ ctx, P3: () => null, houle: () => 0, lieu, lib: false, tv: s, te: s }), YE = 50, YB = 82, S = Object.assign({ ctx, LI, YE }, A), nuit = LI.nuit, X = m => 80 + (m - d) * 26;
    const g = ctx.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, nuit ? "#1A0F52" : lieu === "bain" ? "#7A3E22" : "#33458C"); g.addColorStop(1, nuit ? "#4A36A6" : lieu === "bain" ? "#C98A55" : "#7F93D6"); ctx.fillStyle = g; ctx.fillRect(0, 0, 160, 26); for (let i = -1; i < 12; i++) { const x = i * 16 - (d * 5) % 16; ctx.drawImage(sprite(LI.cote, (i + Math.floor(d * 5 / 16) + 80) % 8), x, 11, 11.5, 15); }
    const e = ctx.createLinearGradient(0, 26, 0, YE); e.addColorStop(0, LI.eau[1]); e.addColorStop(1, LI.eau[0]); ctx.fillStyle = e; ctx.fillRect(0, 26, 160, YE - 26); for (const [y, r, k] of [[31, 1.3, 0.55], [40, 1.9, 0.78]]) for (let i = -1; i < 28; i++) { const pas = r * 4.4, D = d * 26 * k, x = i * pas - D % pas; ctx.fillStyle = LI.corde[Math.floor(i + Math.floor(D / pas)) % 6 < 3 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r, 0, 0, 6.3); ctx.fill(); }
    const f = ctx.createLinearGradient(0, YE, 0, YB); f.addColorStop(0, teinte(LI.eau[1], "#FFFFFF", 0.2)); f.addColorStop(1, LI.creux); ctx.fillStyle = f; ctx.fillRect(0, YE, 160, YB - YE); ctx.fillStyle = "rgba(255,255,255,.1)"; for (let i = 0; i < 5; i++) { const x = ((i * 42 - d * 9) % 210 + 210) % 210 - 20; ctx.beginPath(); ctx.moveTo(x, YE); ctx.lineTo(x + 14, YE); ctx.lineTo(x - 6, YB); ctx.lineTo(x - 26, YB); ctx.fill(); }
    if (zm !== undefined) { const x = X(zm); ctx.fillStyle = LI.plage[0]; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, YE - 5); ctx.lineTo(x - 5, 26); ctx.lineTo(165, 26); ctx.lineTo(165, YB); ctx.lineTo(x, YB); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.fillRect(x - 1.5, YE - 4, 4, 22); ctx.strokeRect(x - 1.5, YE - 4, 4, 22); }
    S.nageur = (x, po, dir, o, y, col) => A.profil(x, YE + 1 + (y || 0), 38, dir || 1, po, col || MOI, Object.assign({ brasse: po.brasse, dos: po.face }, o));
    // L'eau devant le nageur, puis le socle et ses cibles.
    S.devant = or => { ctx.fillStyle = nuit ? "rgba(20,90,190,.22)" : "rgba(40,140,200,.2)"; ctx.fillRect(0, YE, zm === undefined ? 160 : Math.min(160, X(zm)), YB - YE); ctx.strokeStyle = or ? "#FFE28A" : "#FFFFFF"; ctx.lineWidth = 1.8; ctx.beginPath(); const fin = zm === undefined ? 160 : Math.min(160, X(zm)); for (let x = 0; x <= fin; x += 6) ctx[x ? "lineTo" : "moveTo"](x, YE + 1.2 * Math.sin(x * 0.09 + s * 3)); ctx.stroke(); ctx.fillStyle = "#3A1B8C"; ctx.fillRect(0, YB, 160, 38); ctx.fillStyle = N; ctx.fillRect(0, YB, 160, 2); };
    S.cible = (x, u, plein, t) => { const pres = u !== null && Math.abs(u) < 0.14, r = 13; if (u !== null && u > 0.02 && plein === undefined) { ctx.strokeStyle = pres ? VERT : Y; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 102, r + Math.min(1, u) * 13, 0, 6.3); ctx.stroke(); } ctx.fillStyle = pres ? VERT : C; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, 102, r, 0, 6.3); ctx.fill(); ctx.stroke(); if (plein !== undefined) { ctx.fillStyle = pres ? "#2FC987" : Y; ctx.beginPath(); ctx.arc(x, 102, r * borne(plein, 0, 1), 0, 6.3); ctx.fill(); } if (t) texte(ctx, t, x, 102.5, 12, N); };
    return S;
  }
  const COTE = {
    brasse(ctx, s) { const t = s % 2.6, tenu = t > 0.4 && t < 1.26, u = borne((t - 0.4) / 0.8, 0, 1), S = coupe(ctx, "bain", s, s * 1.4); S.nageur(88, S.pose("brasse", t < 0.4 ? 1.99 : t < 1.26 ? (t - 0.4) / 0.86 : 1 + borne((t - 1.26) / 0.8, 0, 0.99), 0, s)); S.devant(t > 1.26 && t < 2); S.cible(80, t > 1.06 && t < 1.45 ? 0 : 1, tenu || t < 1.45 && t > 0.4 ? u : 0); doigt(ctx, tenu ? 91 : 104, tenu ? 110 : 98, tenu); if (t > 1.1 && t < 1.8) fleche(ctx, 132, 101, -Math.PI / 2, 18, VERT); },
    glisse(ctx, s) { const t = s % 2.8, bas = t > 1.95 || t < 0.25, S = coupe(ctx, "bain", s, s * 1.9); S.nageur(88, S.pose("brasse", t > 1.95 ? (t - 1.95) / 0.95 : t < 0.25 ? 0.9 : 1 + borne((t - 0.25) / 0.6, 0, 0.99), 0, s)); S.devant(!bas); if (!bas) for (let i = 0; i < 4; i++) { const x = 40 - (i * 17 + s * 70) % 40; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 46 + i * 6); ctx.lineTo(x - 14, 46 + i * 6); ctx.stroke(); } S.cible(80, t > 0.25 && t < 2.2 ? (1.95 - t) / 1.4 : null); doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.95 && t < 2.6) verdict(ctx, 24, 102, 1); },
    papillon(ctx, s, haut) { const t = s % 2.4, n = t >= 0.72 && t < 0.92 ? 1 : t >= 1.12 && t < (haut ? 1.6 : 1.34) ? 2 : 0, S = coupe(ctx, "olympique", s, s * 1.7), tete = haut && t > 1.12 && t < 1.9; S.nageur(haut ? 96 : 90, S.pose("papillon", t < 0.8 ? 0.97 : t < 1.12 ? 0.02 : borne(0.04 + (t - 1.12) / 0.95, 0, 0.97), 0, s, { tete }), 1, { tete }); S.devant(t > 1.12 && t < 2);
      if (haut) { S.cible(80, n ? 0 : null); trace(ctx, [[122, 108], [122, 66]]); fleche(ctx, 142, 86, -Math.PI / 2, 26, Y); doigt(ctx, 122, n === 2 ? mel(106, 70, doux((t - 1.12) / 0.3)) : 106, n === 2); return; }
      S.cible(56, n === 1 ? 0 : null, undefined, "1"); S.cible(94, n === 2 ? 0 : null, undefined, "2"); const l = borne((t < 0.72 ? t + 1.06 : t - 1.34) / 1.78, 0, 1); ctx.lineCap = "round"; for (const [c, v] of [["rgba(255,251,242,.3)", 1], [B, n ? 0 : l]]) if (v) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(116, 102); ctx.lineTo(116 + 34 * v, 102); ctx.stroke(); } const X = t < 0.92 ? 56 : t < 1.12 ? mel(56, 94, (t - 0.92) / 0.2) : t < 1.34 ? 94 : mel(94, 56, doux((t - 1.8) / 0.5)); doigt(ctx, X, n ? 110 : 96, n > 0); },
    coulee(ctx, s) { const t = s % 2.8, sous = 1 - doux((t - 1.2) / 0.45), S = coupe(ctx, "nuit", s, s * 2.2), bas = t > 1.1 && t < 1.45; S.nageur(86, t < 1.5 ? S.pose("coulee", 0, 0, s) : S.pose("crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s), 1, { rot: -0.3 * Math.sin(Math.PI * sous) }, 17 * sous); if (sous > 0.2) for (let i = 0; i < 6; i++) { ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(60 - i * 7, 70 - (i * 5 + s * 16) % 16, 1.5 + i % 2, 0, 6.3); ctx.stroke(); } S.devant(sous < 0.5); S.cible(80, t < 1.35 ? 1.2 - t : null); doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.1 && t < 2) fleche(ctx, 140, 64, -Math.PI / 2, 26, VERT); },
    sprint(ctx, s) { const t = s % 2.8, u = t < 1.2 ? t / 0.6 : 2 + (t - 1.2) / 0.4, k = Math.floor(u), f = u - k, bas = f < 0.24 || f > 0.9, g = Math.ceil(u - 0.18), vite = t > 1.1, S = coupe(ctx, "nuit", s, s * 2.6), x = i => i % 2 ? 36 : 124; if (vite) for (let i = 0; i < 5; i++) { const X = 48 - (i * 19 + s * 130) % 60; ctx.strokeStyle = "rgba(255,214,90,.9)"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X, 42 + i * 6); ctx.lineTo(X - 18, 42 + i * 6); ctx.stroke(); } S.nageur(88, S.pose("crawl", f, k % 2 ? 0 : 1, s)); S.devant(vite); S.cible(x(g + 1), null); S.cible(x(g), g - u); doigt(ctx, mel(x(k), x(k + 1), doux((f - 0.26) / 0.56)), bas ? 108 : 98, bas); if (vite) mot(ctx, "20 m", 80, 10, 11, Y, N); },
    tete(ctx, s) { const t = s % 2.8, zm = 4, z = Math.min(1.05 + t * 1.25, 2.55), za = Math.min(0.9 + t * 0.95, 2.6), S = coupe(ctx, "nuit", s, 2.2, zm), touche = z >= 2.55, po = touche ? S.pose("coulee", 0, 0, 0) : S.pose("crawl", frac(t / 0.7), Math.floor(t / 0.7) % 2, s), X = m => 80 + (m - 2.2) * 26; if (touche) po.ut = 0.05; S.profil(X(za) - 12, 37, 17, 1, S.pose("crawl", frac(t / 0.7 + 0.4), Math.floor(t / 0.7 + 0.4) % 2, s), { bonnet: "#C4622A", bande: Y, maillot: "#7D69B8" }); S.nageur(X(z) + 6, po, 1); S.devant(touche); S.cible(80, 1.2 - t > -0.16 ? 1.2 - t : null); const bas = t > 1.1 && t < 1.45; doigt(ctx, bas ? 91 : 106, bas ? 110 : 97, bas); if (t > 1.12) { ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(80, 16, 13, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, "1", 80, 17, 18, N); } },
  };
  // Au-delà des courses dessinées, le circuit rappelle le geste de sa course ; au lac, l'art de s'abriter.
  function regles(n) { const t = tour(n); logoImg(); return t.n < COURSES.length ? CARTES[t.i] : t.i === 6 ? CARTES.abri : CARTES[t.i].slice(0, 1); }

  PharmacoArcadeNiveaux.natation = {
    // « virages » compte aussi les relais et les bouées bien passés ; « pointe » est en centimètres par seconde.
    stats: [{ cle: "metres", nom: "Mètres nagés" }, { cle: "parfaits", nom: "Gestes parfaits" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "virages", nom: "Virages, relais et bouées réussis" }, { cle: "victoires", nom: "Courses gagnées" }, { cle: "pointe", nom: "Pointe de vitesse (cm/s)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles,
    jouer,
    _coeur: { creer, pas, score, tour, attendu, appui, relache, monter: monter1, ligneIdeale, rival, REG, NAGES, COURSES, DUR },
  };
})();
