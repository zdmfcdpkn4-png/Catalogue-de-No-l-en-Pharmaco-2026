/* Le meeting du bain-marie : la natation de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est une course : séries au temps, demi-finales et finales à la place. Quatre nages, quatre gestes différents :
   crawl (un bras après l'autre), brasse (tenir, relâcher, glisser), dos (suivre la bulle du doigt), papillon (deux temps, une pause) ;
   puis quatre nages, relais de brigade et eau libre (le doigt donne le cap et l'allure).
   Le cœur (règles, nages, concurrents) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/natation-etalon.js).
   L'image est une vraie perspective : le bassin, les lignes d'eau, les plots et les nageurs sont placés en mètres, puis projetés. */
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
    brasse: { nom: "brasse", T: 0.6, G: 0.8, k: 0.2, e: 1.18, vl: 2.9, air: 9, lent: 1.18 },
    dos: { nom: "dos", T: 1.8, k: 0.26, a: 0.5, air: -9, lent: 1.1 },
    papillon: { nom: "papillon", T: 0.86, Ts: 0.38, rythme: 0.16, bon: 0.31, presque: 0.95, k: 0.26, e: 1.04, vl: 3.3, air: 11, lent: 1.04 },
    libre: { nom: "eau libre", air: 0, lent: 1 },
  };
  // Réglages communs. fen : demi-fenêtre du geste parfait (s) ; bon : demi-fenêtre du geste correct ; respT, respGain : souffle du crawl.
  const REG = {
    fen: 0.1, bon: 0.2, rythme: 0.38, respT: 0.2, respGain: 26, respCout: 0.05, o2Dur: 35, effMin: 0.6, tasse: 1.4,
    marques: [1.2, 2.6], reacBonne: 0.38, reacLente: 1, reacMax: 1.4, faux: 1, vol: 0.55, volDist: 3.2, vPlonge: [2.5, 3.4],
    kSous: 0.085, vRep: 2.05, vRepFen: [0.2, 0.26], vRemonte: 1.35, airSous: 6, sousMin: 0.3,
    zone: 2.1, ideal: 0.9, idFen: 0.4, mur: 0.28, virage: 0.65, vPousse: 3.1, choc: 1.2, relTot: 0.3, relBon: 0.3, relMax: 1.2, relFaute: 1.5,
    barriere: 12,
  };
  // Les concurrents : des formes galéniques, un bonnet et une façon de courir chacun (tempo : + part vite, - finit fort).
  const RIVAUX = [
    { nom: "Gélule", a: R, b: C, tempo: 0.03 }, { nom: "Sirop", a: "#C4622A", b: Y, tempo: -0.03 }, { nom: "Comprimé", a: C, b: "#B8B2D6", tempo: 0 },
    { nom: "Pommade", a: G, b: "#BFE8D3", tempo: -0.015 }, { nom: "Ampoule", a: B, b: "#FFFFFF", tempo: 0.045 }, { nom: "Collyre", a: V, b: C, tempo: 0.015 },
    { nom: "Granule", a: P, b: "#FFFFFF", tempo: -0.045 }, { nom: "Pastille", a: "#2E8FA8", b: Y, tempo: 0 },
  ];
  // Les courses. lb : longueur du bassin ; nages : une par longueur ; tq : temps de qualification (s), étalonné par simulation ;
  // tx : temps exceptionnel ; court : son nom quand le circuit y revient ; k : place à obtenir (sans k : qualification au temps, ligne verte sur l'eau).
  const COURSES = [
    { titre: "Séries : 50 m crawl", court: "50 m crawl", lieu: "ecole", lb: 25, nages: ["crawl", "crawl"], tq: 33.5, tx: 25.8 },
    { titre: "Séries : 50 m brasse", court: "50 m brasse", lieu: "bain", lb: 25, nages: ["brasse", "brasse"], tq: 31, tx: 25.8, nouveau: "La brasse : tenez, relâchez, laissez glisser" },
    { titre: "Demi-finale : 50 m dos", court: "50 m dos", lieu: "terrasse", lb: 25, nages: ["dos", "dos"], tq: 31.6, tx: 26.8, k: 3, nouveau: "Le dos : gardez le doigt sur la bulle qui se balance" },
    { titre: "Finale : 50 m papillon", court: "50 m papillon", lieu: "olympique", lb: 25, nages: ["papillon", "papillon"], tq: 28.04, tx: 26.1, k: 3, nouveau: "Le papillon : deux temps rapprochés, une pause" },
    { titre: "Séries : 100 m quatre nages", court: "100 m 4 nages", lieu: "froid", lb: 25, nages: ["papillon", "dos", "brasse", "crawl"], tq: 56.9, tx: 54, air: 1.15, nouveau: "Une nage par longueur, dans une eau à 4 °C" },
    { titre: "Le relais de brigade, 4 x 25 m", court: "le relais", lieu: "olympique", lb: 25, relais: 1, nages: ["dos", "brasse", "papillon", "crawl"], tq: 53.4, tx: 50.6, k: 3, nouveau: "Le relais : partez quand la main touche, jamais avant" },
    { titre: "Eau libre : la traversée du lac", court: "le lac", lieu: "lac", libre: { L: 125, bouees: 6, meduses: 0, courants: 0 }, tq: 63.2, tx: 61, k: 4, nouveau: "Le doigt donne le cap ; plus haut, plus vite" },
    { titre: "Finale de nuit : 100 m crawl", court: "100 m crawl", lieu: "nuit", lb: 50, nages: ["crawl", "crawl"], tq: 56.8, tx: 53, k: 2, sprint: 15, nouveau: "Grand bassin, et la cadence monte sur 15 m" },
    { titre: "Le bain de glace : 100 m brasse", court: "le bain de glace", lieu: "froid", lb: 50, nages: ["brasse", "brasse"], tq: 58.4, tx: 55, k: 2, air: 1.4, nouveau: "Eau glacée : le souffle file bien plus vite" },
    { titre: "Eau libre : la baie au couchant", court: "la baie", lieu: "baie", libre: { L: 150, bouees: 8, meduses: 9, courants: 3 }, tq: 85, tx: 77, k: 3, nouveau: "Des courants de travers et des méduses" },
    { titre: "Finale du relais, 4 x 25 m", court: "le relais de nuit", lieu: "nuit", lb: 25, relais: 1, nages: ["papillon", "dos", "brasse", "crawl"], tq: 52.9, tx: 50, k: 1, sprint: 10, nouveau: "Une seule brigade sur la première marche" },
    { titre: "Grande finale : l'ordre au hasard", court: "l'ordre au hasard", lieu: "nuit", lb: 25, hasard: 6, tq: 85.3, tx: 81.5, k: 1, nouveau: "Six longueurs, la nage tirée au sort à chaque mur" },
  ];
  const SUITE = [3, 4, 6, 5, 8, 7, 9, 10, 11];   // au-delà des courses dessinées, le circuit reprend, plus relevé à chaque fois
  // Leurs temps à battre, étalonnés un par un pour que la dureté monte sans marche ; chaque tour complet du circuit les resserre encore.
  const CIRCUIT = [27.4, 56.3, 64, 52.4, 56.4, 54.5, 83.2, 51.1, 83.6];
  const DUR = { apres: 0.985, fenetre: 0.985 };
  // Le niveau n : la course, son objectif et sa dureté (fenêtres un peu plus étroites, cadence un peu plus vive).
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = COURSES.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = COURSES[i], sup = Math.max(0, n - M + 1), t = Object.assign({}, c);
    t.n = n; t.i = i; t.dur = Math.max(0.72, Math.pow(DUR.fenetre, n));
    if (n >= M) { t.titre = "Circuit " + (n - M + 1) + " : " + c.court; const tour2 = Math.floor((n - M) / SUITE.length); t.tq = CIRCUIT[(n - M) % SUITE.length] * Math.pow(DUR.apres, tour2); t.tx = Math.min(c.tx, t.tq * 0.965); t.k = Math.min(c.k || 2, 2); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "Le circuit reprend, plus relevé : " + (c.libre ? "eau libre" : c.relais ? "relais" : "bassin") + ", place visée " + rang(t.k); }
    const temps = Math.floor(t.tq) + (t.tq % 1 ? "," + Math.round(t.tq % 1 * 10) : "") + " s";
    t.objectif = !t.k ? "Finir en moins de " + temps + ", devant la ligne verte" : t.k === 1 ? "Gagner la course" : "Finir dans les " + t.k + " premiers" + (t.relais ? ", à quatre nageurs" : "");
    return t;
  }
  const alea = s => { s.graine = (Math.imul(s.graine, 1103515245) + 12345) & 0x7fffffff; return s.graine / 0x7fffffff; };
  function creer(n, graine) {
    const T = tour(n), s = {
      n, T, D: T.dur, graine: (Math.abs(Math.floor(graine || 1)) % 0x7fffffff) || 7, t: 0, acc: 0, tc: 0, tp: 0, phase: "fiche", tm: 0, signal: 0, parti: false, faux: 0, penal: 0,
      L: 0, d: 0, v: 0, o2: 100, rythme: 0, premier: true, c: 9, cote: 0, tenu: null, tete: false, charge: null, temps: 0, haut: false, phi: 0, doigt: 0, allure: 0.5, q: 0, demi: { t: 0, q: 0 }, ratees: 0,
      minuteur: 0, cul: null, sousT: 0, vEntree: 0, x: 0, vx: 0, choque: 0, abri: false, gestes: 0, serie: 0, msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, arrivee: false, tA: 0, place: 0,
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
    // Les couloirs, mêlés ; le joueur nage au couloir 3.
    s.couloir = 2; const libres = [0, 1, 3, 4, 5]; s.riv.forEach((r, i) => { r.couloir = libres.length ? libres.splice(Math.floor(alea(s) * libres.length), 1)[0] : 0; if (s.lib) r.ecart = (i - 3) * 0.75 + (i >= 3 ? 0.75 : 0); });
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
  const cadence = s => { const der = s.T.sprint && s.L === s.nages.length - 1 && s.LB - s.d < s.T.sprint + 0.01; return (der ? 0.86 : 1) * (1 - 0.004 * Math.min(20, s.n)); };
  const eff = s => (s.o2 >= REG.o2Dur ? 1 : REG.effMin + (1 - REG.effMin) * Math.max(0, s.o2) / REG.o2Dur) * (1 + (NAGES[nage(s)].rythme || REG.rythme) * s.rythme);
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c; };   // c : 1 bien, 0 neutre, -1 faute
  // Un geste jugé : parfait, correct ou manqué. La série de gestes parfaits installe le rythme, qui donne de l'élan.
  function juger(s, q, pts, mot) {
    if (q >= 1) { s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); s.rythme = Math.min(1, s.rythme + 0.07); s.gestes += pts; if (s.serie % 8 === 0) { s.gestes += 20; dire(s, s.serie + " gestes parfaits", 1); } else if (mot) dire(s, mot, 1); }
    else if (q >= 0.7) s.rythme = Math.max(0, s.rythme - 0.05), s.serie = 0; else { s.serie = 0; s.rythme = Math.max(0, s.rythme - 0.22); }
    s.q = q;
  }
  const qualite = (s, ec) => { const f = REG.fen * s.D, g = NAGES[nage(s)], b = (g.bon || REG.bon) * s.D; return Math.abs(ec) <= f ? 1 : Math.abs(ec) <= b ? g.presque || 0.75 : ec < 0 ? Math.max(0.1, 0.7 - 2 * (-ec - b)) : 0.65; };
  const pousser = (s, q, part) => { const g = NAGES[nage(s)]; s.v += q * part * eff(s) * g.e * Math.max(0, 1 - s.v / g.vl); };
  const zoneMur = s => !s.lib && s.phase === "nage" && s.LB - s.d <= REG.zone;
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
  function reprendre(s) { s.phase = "nage"; s.premier = true; s.c = 0; s.temps = 0; s.charge = null; s.tenu = null; s.tete = false; s.phi = 0; s.demi = { t: 0, q: 0 }; s.ratees = 0; s.evt.push("sort"); }
  // Le joueur appuie. cote : 0 à gauche, 1 à droite (ne sert qu'au crawl).
  function appui(s, cote) {
    if (s.fini) return;
    if (s.phase === "fiche") { if (s.tp > 0.7) versPlot(s); return; }
    if (s.phase === "marques") {
      if (s.tm < 0.35) return;
      if (s.tm < s.signal) { if (s.faux >= 2) return; s.faux++; s.penal += REG.faux; s.serie = 0; dire(s, "Faux départ, 1 s de pénalité", -1); s.evt.push("faux"); versPlot(s); return; }
      const r = s.tm - s.signal, q = plonger(s, r); if (q >= 1) { s.gestes += 30; dire(s, "Départ canon", 1); } else dire(s, "Réaction : " + virgule(r, 2) + " s", 0); return;
    }
    if (s.phase === "coulee") {
      if (s.sousT < REG.sousMin) return;
      const ec = s.v - REG.vRep;
      if (ec > REG.vRepFen[1]) { s.v *= 0.93; dire(s, "Remontée trop tôt", -1); } else if (ec < -REG.vRepFen[0]) dire(s, "Remontée tardive", 0); else { s.gestes += 30; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.15); dire(s, "Belle coulée", 1); }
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
      const meme = !s.premier && cote === s.cote, ec = s.c - g.T * ca, q = s.premier ? 0.9 : meme ? 0.15 : qualite(s, ec);
      pousser(s, q, 1); juger(s, q, 6); if (meme) dire(s, "Changez de bras", -1); else if (q < 0.7 && ec < 0) dire(s, "Trop tôt", -1);
      s.c = 0; s.cote = cote; s.premier = false; s.tenu = 0; s.tete = false; s.evt.push("coup");
    } else if (n === "brasse") {
      const ec = s.premier ? 0 : s.c - g.G * ca; s.glisseQ = ec < -REG.bon ? Math.max(0.45, 1 + ec) : 1;
      if (s.glisseQ < 0.8) { s.v *= 0.86; dire(s, "Laissez glisser", -1); }
      s.charge = 0; s.premier = false;
    } else if (n === "papillon") {
      if (!s.premier && s.c > 1.9 * g.T) s.temps = 0;
      const vise = (s.temps ? g.Ts : g.T) * ca, ec = s.c - vise, q = s.premier ? 0.9 : qualite(s, ec);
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
    else if (n === "brasse" && s.charge !== null) {
      const g = NAGES.brasse, ec = s.charge - g.T * cadence(s), q0 = qualite(s, ec), q = q0 >= 1 && s.glisseQ < 1 ? 0.85 * s.glisseQ : q0 * s.glisseQ;
      pousser(s, q, 1); juger(s, q, 12); if (q0 < 0.7 && ec < 0) dire(s, "Relâché trop tôt", -1);
      s.o2 = Math.min(100, s.o2 + 21 * Math.max(0.3, q)); s.charge = null; s.c = 0; s.evt.push("coup");
    } else if (n === "dos" && zoneMur(s)) tourner(s);
  }
  // Le mur : virage, relais ou touche d'arrivée, selon la longueur.
  function tourner(s) {
    const dm = s.LB - s.d, v = Math.max(s.v, 0.8), ec = dm - REG.ideal;
    if (passage(s)) { if (dm / v > REG.relTot) { s.penal += REG.relFaute; s.serie = 0; dire(s, "Relais volé, 1,5 s de pénalité", -1); s.evt.push("faux"); } return elancer(s, 0, dm / v); }
    const parfait = Math.abs(ec) <= REG.idFen * s.D, q = parfait ? 1 : ec > 0 ? 1 - 0.65 * borne((ec - REG.idFen) / (REG.zone - REG.ideal - REG.idFen), 0, 1) : 0.6;
    if (s.L === s.nages.length - 1) { s.phase = "allonge"; s.cul = { q, parfait }; if (parfait) { s.gestes += 30; s.stats.parfaits++; dire(s, "Touche parfaite", 1); } return; }
    if (parfait) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; s.rythme = Math.min(1, s.rythme + 0.1); dire(s, "Virage parfait", 1); } else dire(s, ec > 0 ? "Virage pris de loin" : "Virage au ras du mur", 0);
    s.cul = { d0: s.d, q, duree: REG.virage + Math.max(0, dm - 1.3) / v }; s.phase = "virage"; s.minuteur = s.cul.duree; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("virage");
  }
  // Le relais : le nageur suivant s'élance. r : temps perdu après la touche ; avance : temps qui manquait encore à l'arrivant.
  function elancer(s, r, avance) {
    if (avance !== undefined) s.tc += avance; const ok = r <= REG.relBon && (avance === undefined || avance <= REG.relTot);
    s.L++; const q = plonger(s, r < REG.relBon ? 0 : REG.reacBonne + (r - REG.relBon) * 0.9); s.o2 = 100; s.serie = ok ? s.serie : 0; s.rythme *= 0.5;
    if (ok) { s.gestes += 40; s.stats.virages++; s.stats.parfaits++; dire(s, "Relais parfait", 1); } else if (avance === undefined && q < 1) dire(s, "Relais tardif", 0);
  }
  const boire = s => { s.phase = "tasse"; s.minuteur = REG.tasse; s.o2 = 0; s.charge = null; s.tenu = null; s.tete = false; s.rythme = 0; s.serie = 0; dire(s, "La tasse ! Pensez à respirer", -1); s.evt.push("tasse"); };
  function finir(s, reste) {
    s.arrivee = true; s.d = s.LB; s.tA = moment(s) - (reste || 0); s.place = place(s); s.reussi = s.tA <= s.cible; s.fini = true; s.phase = "fin"; s.evt.push("arrivee");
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
      if (e < 0.25) { b.etat = -1; s.penal += 3; s.serie = 0; dire(s, "Bouée manquée, 3 s de pénalité", -1); s.evt.push("faux"); }
      else { b.etat = 1; const ras = e < 1.4; s.gestes += ras ? 60 : 20; if (ras) { s.stats.virages++; s.stats.parfaits++; s.serie++; s.stats.serie = Math.max(s.stats.serie, s.serie); } dire(s, ras ? "Au ras de la bouée" : "Bouée passée", 1); s.evt.push("ok"); }
    }
    for (const m of s.meduses) if (!m.touchee && Math.hypot(m.x - s.x, m.z - s.d - 0.3) < m.r + 0.25) { m.touchee = 1; s.choque = 1.3; s.o2 = Math.max(5, s.o2 - 12); s.serie = 0; dire(s, "Aïe, une méduse", -1); s.evt.push("faux"); }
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
        s.v += g.a * q * eff(s) * dt * Math.max(0, 1.6 - s.v / 2.6); s.demi.t += dt; s.demi.q += q * dt; s.suivi = q;
        // Chaque demi-balancement est un coup de bras, jugé sur le suivi moyen.
        if (s.demi.t >= g.T * cadence(s) / 2) { const m = s.demi.q / s.demi.t; juger(s, m > 0.87 ? 1 : m > 0.62 ? 0.75 : 0.4, 8); if (m <= 0.62) { s.ratees++; if (s.ratees > 2) dire(s, "Suivez la bulle", -1); } else s.ratees = 0; s.demi = { t: 0, q: 0 }; s.cote = 1 - s.cote; s.evt.push("coup"); }
      }
      s.v = Math.max(0.15, s.v - g.k * (n === "brasse" && s.charge !== null ? 1.25 : 1) * s.v * s.v * dt); s.d += s.v * dt; s.o2 = Math.min(100, s.o2 - g.air * (g.air > 0 ? kAir : 1 / kAir) * dt);
      if (s.o2 <= 0) boire(s);
      else if (s.L === s.nages.length - 1) { if (s.d >= s.LB) finir(s, (s.d - s.LB) / s.v); }
      else if (passage(s)) { if (s.d >= s.LB) { s.d = s.LB; s.phase = "attente"; s.tm = 0; s.charge = null; } }
      else if (s.LB - s.d <= REG.mur) { dire(s, "Le mur !", -1); s.serie = 0; s.rythme *= 0.5; s.cul = { d0: s.d, q: 0.3, duree: REG.choc, choc: true }; s.phase = "virage"; s.minuteur = REG.choc; s.charge = null; s.tenu = null; s.tete = false; s.evt.push("faux"); }
    }
    else if (s.phase === "tasse") { s.minuteur -= dt; s.v = Math.max(0.1, s.v - 1.4 * s.v * dt); s.d = Math.min(s.LB - REG.mur - 0.02, s.d + s.v * dt); if (s.minuteur <= 0) { s.o2 = 48; reprendre(s); } }
    else if (s.phase === "virage") { s.minuteur -= dt; s.d = mel(s.cul.d0, s.LB, doux(1 - s.minuteur / s.cul.duree)); if (s.minuteur <= 0) { s.L++; s.d = 0; s.v = REG.vPousse * (0.5 + 0.5 * s.cul.q); s.phase = "coulee"; s.sousT = 0; s.evt.push("pousse"); } }
    else if (s.phase === "attente") { s.tm += dt; if (s.tm > REG.relMax) elancer(s, s.tm); }
    else if (s.phase === "allonge") { s.v = Math.max(0.6, s.v - 0.14 * s.v * s.v * dt); s.d += s.v * dt; const but = s.LB - (s.cul.parfait ? 0.75 : 0.45); if (s.d >= but) finir(s, (s.d - but) / s.v); }
    s.stats.pointe = Math.max(s.stats.pointe, Math.round(s.v * 100)); if (s.d > av) s.stats.metres = Math.floor(fait(s));
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score : 1 000 points (fois le coefficient du niveau) pour une qualification au plus juste ; l'avance prise et les beaux gestes font le reste.
  function score(s) {
    const coef = 1 + s.n / 2, avance = borne((s.cible - s.tA) / Math.max(1, s.T.tq - s.T.tx), 0, 1);
    const brut = s.reussi ? Math.min(3000, 1000 + 1400 * avance + Math.min(600, s.gestes)) : 600 * fait(s) / s.total + Math.min(300, s.gestes / 2);
    return Math.round(brut * coef / 10) * 10;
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
  // Le réseau de lumière de l'eau : une fois pour toutes, un motif qui se répète sans couture (distance aux deux germes les plus proches).
  let CAUST = null;
  function caustiques() {
    if (CAUST) return CAUST; const n = 160, c = toile(n * 2, n), g = c.getContext("2d"), im = g.createImageData(n, n), h = hasard(5), G0 = []; for (let i = 0; i < 26; i++) G0.push([h() * n, h() * n]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = x + 5 * Math.sin(y / n * 6.2832 * 2) + 3 * Math.sin(x / n * 6.2832 * 3), py = y + 5 * Math.cos(x / n * 6.2832 * 2); let a = 1e9, b = 1e9;
      for (const q of G0) { let dx = Math.abs(px - q[0]) % n, dy = Math.abs(py - q[1]) % n; dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const v = Math.pow(borne(1 - (Math.sqrt(b) - Math.sqrt(a)) / 9, 0, 1), 2.4), i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = v * 235;
    }
    g.putImageData(im, 0, 0); g.drawImage(c, 0, 0, n, n, n, 0, n, n); return CAUST = c;
  }
  // Les petites images des bords : meeples, flacons, sapins, blocs de glace. Peintes une fois, posées à leur distance.
  const SPR = {};
  function sprite(quoi, k) {
    const cle = quoi + k; if (SPR[cle]) return SPR[cle]; const c = toile(72, 96), g = c.getContext("2d"), T = [O, P, V, Y, G, B, C, R][k % 8]; g.scale(2, 2); g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = 1.6;
    if (quoi === "meeple") { g.fillStyle = T; g.beginPath(); g.moveTo(14, 18); g.lineTo(4, 23); g.lineTo(4, 29); g.lineTo(12, 28); g.lineTo(6, 46); g.lineTo(15, 46); g.lineTo(18, 38); g.lineTo(21, 46); g.lineTo(30, 46); g.lineTo(24, 28); g.lineTo(32, 29); g.lineTo(32, 23); g.lineTo(22, 18); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(18, 12, 7.5, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.arc(15.5, 9.5, 2.4, 0, 6.3); g.fill(); g.fillStyle = "rgba(38,7,109,.16)"; g.beginPath(); g.moveTo(22, 19); g.lineTo(30, 46); g.lineTo(22, 46); g.closePath(); g.fill(); }
    else if (quoi === "flacon") { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.roundRect(7, 14, 22, 32, [8, 8, 3, 3]); g.fill(); g.stroke(); g.fillStyle = T; g.beginPath(); g.roundRect(8.5, 26, 19, 18.5, 2); g.fill(); g.fillStyle = C; g.fillRect(10, 30, 16, 9); g.fillStyle = N; g.fillRect(12, 32, 11, 1.4); g.fillRect(12, 35, 7, 1.4); g.fillStyle = "#C9CBD6"; g.beginPath(); g.roundRect(11, 6, 14, 8, 2); g.fill(); g.stroke(); g.fillStyle = T; g.beginPath(); g.roundRect(10, 3, 16, 4.5, 2); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(10, 17, 2.4, 25); }
    else if (quoi === "sapin") { g.fillStyle = "#6B4326"; g.fillRect(16, 40, 5, 7); for (const [y, l] of [[43, 15], [33, 12], [22, 9]]) { g.fillStyle = "#1F5C49"; g.beginPath(); g.moveTo(18, y - 17); g.lineTo(18 + l, y); g.lineTo(18 - l, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#F4FAFF"; g.beginPath(); g.moveTo(18, y - 17); g.lineTo(18 + l * 0.6, y - 6); g.lineTo(18, y - 8.5); g.lineTo(18 - l * 0.6, y - 6); g.closePath(); g.fill(); } }
    else { g.fillStyle = "#D8F0FC"; g.beginPath(); g.moveTo(4, 46); g.lineTo(6, 24 - k % 3 * 5); g.lineTo(17, 12 - k % 2 * 6); g.lineTo(29, 22); g.lineTo(32, 46); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#A9D6EE"; g.beginPath(); g.moveTo(17, 12 - k % 2 * 6); g.lineTo(29, 22); g.lineTo(32, 46); g.lineTo(20, 46); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.moveTo(8, 40); g.lineTo(10, 25); g.lineTo(14, 21); g.lineTo(12, 40); g.fill(); }
    return SPR[cle] = c;
  }
  // Le lointain de chaque lieu : une bande de 1 000 px qui se répète, l'horizon en bas.
  const LF = 1000, HF = 150;
  function lointain(nom) {
    const D = LIEUX[nom], c = toile(LF * 1.5, HF * 1.5), g = c.getContext("2d"), h = hasard(nom.length * 31 + 7); g.scale(1.5, 1.5);
    const deg = (a, b, m) => { const d = g.createLinearGradient(0, 0, 0, HF); d.addColorStop(0, a); if (m) d.addColorStop(0.6, m); d.addColorStop(1, b); return d; };
    if (D.ciel) {
      g.fillStyle = D.soir ? deg("#4A2C86", "#FFD08A", "#F07F6A") : deg("#5FB0EC", "#E8F6FF"); g.fillRect(0, 0, LF, HF);
      if (D.soir) { const s = g.createRadialGradient(250, 118, 4, 250, 118, 90); s.addColorStop(0, "rgba(255,246,200,1)"); s.addColorStop(0.22, "rgba(255,226,140,.95)"); s.addColorStop(0.26, "rgba(255,190,110,.5)"); s.addColorStop(1, "rgba(255,180,110,0)"); g.fillStyle = s; g.fillRect(150, 20, 200, 130); }
      for (let i = 0; i < 9; i++) { const x = h() * LF, y = 20 + h() * 55, r = 9 + h() * 12; g.fillStyle = D.soir ? "rgba(255,200,170,.4)" : "rgba(255,255,255,.85)"; g.beginPath(); for (const [dx, k] of [[-r, 0.6], [0, 1], [r, 0.7], [r * 1.7, 0.45]]) g.ellipse(x + dx, y, r * k * 1.2, r * k * 0.6, 0, 0, 6.3); g.fill(); }
      const monts = (y0, amp, col, neige) => { let x = 0; while (x < LF) { const l = 70 + h() * 90, t = y0 - amp * (0.5 + h() * 0.5), fin = Math.min(LF, x + l); g.fillStyle = col; g.beginPath(); g.moveTo(x - 24, HF); g.lineTo((x + fin) / 2, t); g.lineTo(fin + 24, HF); g.fill(); if (neige) { const m = (x + fin) / 2, u = (HF - t); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(m, t); g.lineTo(m + l * 0.2, t + u * 0.3); g.lineTo(m + l * 0.05, t + u * 0.24); g.lineTo(m - l * 0.04, t + u * 0.36); g.lineTo(m - l * 0.2, t + u * 0.3); g.fill(); g.fillStyle = "rgba(38,7,109,.1)"; g.beginPath(); g.moveTo(m, t); g.lineTo(fin + 24, HF); g.lineTo(m + 6, HF); g.fill(); } x = fin; } };
      if (nom === "baie") { monts(136, 26, "#6B3F86"); monts(146, 16, "#4F2D74"); g.fillStyle = C; g.beginPath(); g.moveTo(640, 134); g.lineTo(643, 96); g.lineTo(651, 96); g.lineTo(654, 134); g.fill(); g.fillStyle = R; g.fillRect(642, 106, 10, 7); g.fillRect(641, 120, 12, 7); g.fillStyle = Y; g.beginPath(); g.arc(647, 92, 4.5, 0, 6.3); g.fill(); g.fillStyle = "#4F2D74"; g.fillRect(610, 133, 74, 17); }
      else { monts(120, 78, "#8FB3D9", 1); monts(136, 44, "#5F8FB8", 1); for (let x = 0; x < LF; x += 9) { const t = 10 + h() * 14; g.fillStyle = h() < 0.5 ? "#1F5C49" : "#2C7560"; g.beginPath(); g.moveTo(x - 6, HF); g.lineTo(x, HF - t - 4); g.lineTo(x + 6, HF); g.fill(); } }
    } else if (D.nuit) {
      g.fillStyle = deg("#0D0228", "#3A2396"); g.fillRect(0, 0, LF, HF); g.fillStyle = C; for (let i = 0; i < 110; i++) { g.globalAlpha = 0.3 + h() * 0.7; g.beginPath(); g.arc(h() * LF, h() * 90, 0.5 + h(), 0, 6.3); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = "#1C0B57"; g.fillRect(0, 112, LF, 38); for (let i = 0; i < 520; i++) { g.fillStyle = [O, P, V, Y, B][i % 5]; g.globalAlpha = 0.35 + h() * 0.5; g.beginPath(); g.arc(h() * LF, 116 + Math.floor(h() * 5) * 6, 1.7, 0, 6.3); g.fill(); } g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { const x = 100 + i * 200; g.fillStyle = "#120540"; g.fillRect(x - 2, 40, 4, 80); g.beginPath(); g.roundRect(x - 20, 26, 40, 18, 4); g.fill(); for (let k = 0; k < 8; k++) { g.fillStyle = "#FFF6D0"; g.beginPath(); g.arc(x - 14 + (k % 4) * 9.4, 31 + Math.floor(k / 4) * 8, 3, 0, 6.3); g.fill(); } const l = g.createRadialGradient(x, 35, 4, x, 35, 62); l.addColorStop(0, "rgba(255,246,208,.55)"); l.addColorStop(1, "rgba(255,246,208,0)"); g.fillStyle = l; g.fillRect(x - 62, 0, 124, 100); }
    } else {
      const M = { ecole: ["#BFB0E6", "#EDE7FA"], bain: ["#B8703F", "#F2D2A4"], olympique: ["#1D2F6F", "#7E97D8"], froid: ["#A7CDE4", "#F1FAFF"] }[nom]; g.fillStyle = deg(M[0], M[1]); g.fillRect(0, 0, LF, HF);
      g.strokeStyle = "rgba(38,7,109,.1)"; g.lineWidth = 0.8; g.beginPath(); for (let x = 0; x <= LF; x += 20) { g.moveTo(x, 0); g.lineTo(x, HF); } for (let y = 6; y < HF; y += 14) { g.moveTo(0, y); g.lineTo(LF, y); } g.stroke();
      for (let i = 0; i < 5; i++) {
        const x = 18 + i * 200;
        if (nom === "olympique") { g.fillStyle = "#14204F"; g.beginPath(); g.roundRect(x + 40, 40, 90, 46, 5); g.fill(); g.fillStyle = ["#3A7BD5", R, G, O, V][i]; g.fillRect(x + 45, 45, 80, 36); texte(g, ["BIEN DOSÉ", "100 M", "LOT 2026", "À VOS LOTS", "LIBÉRÉ"][i], x + 85, 63, 11, C); g.fillStyle = "#24357F"; g.fillRect(0, 104, LF, 46); }
        else if (nom === "bain") { g.fillStyle = "#8C4E2A"; g.beginPath(); g.roundRect(x + 20, 46, 130, 74, 10); g.fill(); g.fillStyle = "#D8874A"; g.beginPath(); g.roundRect(x + 24, 50, 122, 66, 8); g.fill(); g.strokeStyle = "#F6D9B0"; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(x + 40 + k * 23, 58); g.lineTo(x + 40 + k * 23, 108); } g.stroke(); texte(g, "37 °C", x + 175, 84, 13, "#6B3416"); }
        else if (nom === "froid") { g.fillStyle = "#7FA9C6"; g.beginPath(); g.roundRect(x + 10, 34, 120, 88, 4); g.fill(); g.fillStyle = "#DDF1FB"; g.fillRect(x + 14, 38, 112, 80); for (let k = 0; k < 15; k++) { g.fillStyle = [O, P, V, Y, B][Math.floor(h() * 5)]; g.beginPath(); g.roundRect(x + 19 + (k % 5) * 21, 46 + Math.floor(k / 5) * 26, 12, 16, 3); g.fill(); } g.fillStyle = "#9CC4DC"; for (let k = 1; k < 4; k++) g.fillRect(x + 14, 37 + k * 26, 112, 3); texte(g, "4 °C", x + 160, 78, 14, "#2C6C97"); }
        else { g.save(); g.beginPath(); g.roundRect(x + 10, 26, 130, 82, [30, 30, 4, 4]); g.clip(); g.fillStyle = "#23135F"; g.fillRect(x + 10, 26, 130, 82); g.fillStyle = C; for (let k = 0; k < 26; k++) { g.beginPath(); g.arc(x + 10 + h() * 130, 26 + h() * 80, 0.8 + h(), 0, 6.3); g.fill(); } g.fillStyle = "#F0ECFB"; g.beginPath(); g.ellipse(x + 70, 116, 90, 24, 0, 0, 6.3); g.fill(); g.restore(); g.strokeStyle = N; g.lineWidth = 3; g.beginPath(); g.roundRect(x + 10, 26, 130, 82, [30, 30, 4, 4]); g.moveTo(x + 75, 26); g.lineTo(x + 75, 108); g.stroke(); }
      }
      if (nom === "froid") { g.fillStyle = "#F7FDFF"; for (let x = 0; x < LF; x += 13) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, 12 + h() * 26); g.lineTo(x + 12, 0); g.fill(); } }
      if (nom === "ecole" || nom === "olympique") { g.strokeStyle = "#1F5C49"; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x < LF; x += 100) { g.moveTo(x, 10); g.quadraticCurveTo(x + 50, 26, x + 100, 10); } g.stroke(); for (let x = 5, k = 0; x < LF; x += 14, k++) { const u = (x % 100) / 100; g.fillStyle = [Y, R, C, O, P][k % 5]; g.beginPath(); g.arc(x, 12 + 32 * u * (1 - u), 2.8, 0, 6.3); g.fill(); } }
    }
    return c;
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
    lac: { ciel: [[0, 226, 240, 247], [0.12, 190, 222, 242], [0.45, 118, 176, 226], [1, 58, 122, 196]], fond: [10, 62, 84], creux: [26, 112, 124], ecume: [240, 250, 252], eclat: [255, 252, 232], houle: 0.55 },
  };
  function ciel(nom, HZ) {
    if (CIELS[nom]) return CIELS[nom];
    const k = 1.5, w = Math.round(W * k), h = Math.round(HZ * k), c = toile(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), D = im.data, M = MERS[nom], soir = nom === "baie", b = bruit(soir ? 41 : 23);
    for (let j = 0; j < h; j++) {
      const E = HZ - j / k, base = rampe(M.ciel, E / HZ), pr = 1 + 16 / (E + 13), v = 30 / (E * 0.075 + 1);
      for (let i = 0; i < w; i++) {
        const X = i / k, dx = X - SOLEIL.x, de = E - SOLEIL.e, ds = Math.sqrt(dx * dx + de * de * 1.5); let [R0, V0, B0] = base;
        if (soir) { const a = Math.exp(-ds / 70) * 0.8, f = Math.exp(-ds / 20); R0 += 90 * a + 60 * f; V0 += 105 * a + 90 * f; B0 += 30 * a + 60 * f; }
        const u = (X - 180) * 0.0115 * pr + 40, n = b(u, v, 5), co = doux((n - (soir ? 0.47 : 0.52)) / 0.2);
        if (co > 0.01) {
          // La lumière vient du soleil : au couchant, d'en bas et du côté du soleil ; au lac, d'en haut.
          const m = b(u + (soir ? borne(-dx / 45, -1, 1) * 0.05 * pr : 0.03), v + (soir ? 0.42 : -0.4), 3), l = borne(0.5 + (n - m) * 4.2, 0, 1), pres = Math.exp(-ds / 95);
          const A = soir ? [mel(74, 150, pres), mel(48, 74, pres), mel(104, 96, pres)] : [158, 182, 210], Z = soir ? [255, mel(128, 214, pres), mel(104, 140, pres)] : [255, 255, 255], op = co * (soir ? 0.92 : 0.95) * borne(E / 14, 0.15, 1);
          R0 = mel(R0, mel(A[0], Z[0], l), op); V0 = mel(V0, mel(A[1], Z[1], l), op); B0 = mel(B0, mel(A[2], Z[2], l), op);
        }
        const q = (j * w + i) * 4; D[q] = R0; D[q + 1] = V0; D[q + 2] = B0; D[q + 3] = 255;
      }
    }
    if (!soir) {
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
    } else {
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
      const dy = (j + 0.5) * sy, r = (v.CY - HZ - dy) / v.F, f = v.hc * (r * v.SP + v.CP) / (v.SP - r * v.CP), cz = f * v.CP + v.hc * v.SP, m = cz / v.F, wz = v.tz + f - v.bc;
      const loin = 1 / (1 + m * 3.2), fin = 1 / (1 + m * 26), a1 = (0.35 + 0.65 * loin), a2 = 0.62 * fin, base = 0.24 + 0.72 * Math.pow(1 - Math.min(1, dy / 330), 2.6), ph = (wz * 0.55 - t * 1.5) * 162.97, Ax = 26 + dy * 0.33, KG = 60, vz = Math.floor(wz * 15 + d1), vz2 = Math.floor(wz * 47 + d2), vz3 = Math.floor(wz * 96 - d2 * 1.4), a3 = 1 / (1 + m * 60), ph2 = (wz * 2.3 - t * 2.9) * 162.97, a4 = 1 / (1 + m * 9), hz = Math.min(1, m * 1.5 - 0.35), brume = hz > 0 ? hz * 0.3 : 0;
      let wx = v.tx + (sx * 0.5 - 180) * m; const px = sx * m;
      for (let i = 0; i < w; i++, wx += px, q += 4) {
        const a = ((vz & 255) << 8) | (Math.floor(wx * 15 + d3) & 255), b = ((vz2 & 255) << 8) | (Math.floor(wx * 47 - d3) & 255), p = (ph + 60 * SINUS[(wx * 34 + 200 + t * 60) & 1023] + wx * 14) | 0, on = SINUS[p & 1023], pe = SINUS[(p + 256) & 1023], c = ((vz3 & 255) << 8) | (Math.floor(wx * 96 + d1) & 255);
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
  const plaqueMer = w => { const h = Math.round(w * 1.28), c = toile(w, h), g = c.getContext("2d"); return { w, h, c, g, im: g.createImageData(w, h) }; };

  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0), T = s.T, LI = LIEUX[T.lieu], LB = s.LB;
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le meeting du bain-marie. " + T.titre + ". " + s.nages.filter((x, i, L) => L.indexOf(x) === i).map(x => NAGES[x].nom + " : " + GESTES[x][1]).join(" ") + " Espace : plonger au bip, remonter de la coulée, virer au mur.");
    if (opt.espion) opt.espion(s);   // pour le banc d'essai : l'état de la course, en lecture
    let clos = false, arrete = false, minuterie = 0, tv = 0, lacet = 0, camV = 0, direct = -1, lent = 0, bipT = -9, vueK = 0;
    const gouttes = [], flocons = [], h = hasard(9), PEAU0 = "#F3CDA8", FOND = s.lib ? null : lointain(T.lieu), CA = s.lib ? null : caustiques(), SOIR = !!LI.soir;
    const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp";
    // La lumière du lieu : au couchant, tout ce qui est face à nous est à contre-jour, bordé de lumière chaude.
    const amb = SOIR ? c => teinte(c, "#3A1D58", 0.4) : c => c, REFLET = SOIR ? "255,190,112" : "255,255,255", MOUSSE = SOIR ? "255,206,190" : "255,255,255", cote = SOIR ? 0.32 : -0.2;
    for (let i = 0; i < 36; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.6, h() * 6.3]);
    // La brigade du relais : quatre coéquipiers, quatre bonnets.
    const BONNETS = [[Y, O], [P, V], ["#8FE0B8", G], [O, Y]], bonnet = () => T.relais ? BONNETS[s.L % 4] : BONNETS[0];
    const LARG = 2.5, xCouloir = i => (i - 2.5) * LARG, XJ = s.lib ? 0 : xCouloir(s.couloir), DEMI = s.lib ? 60 : 3 * LARG;
    const sens = L => s.lib || L % 2 === 0 ? 1 : -1, zDe = (L, d) => sens(L) > 0 ? d : LB - d;
    /* --- La caméra : derrière le nageur et au-dessus de lui ; elle pivote à chaque virage. --- */
    const F = 330, CY = s.lib ? 316 : 326, PHI = s.lib ? 0.45 : 0.52, CP = Math.cos(PHI), SP = Math.sin(PHI), HORIZON = CY - F * Math.tan(PHI);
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
    const houle = (x, z) => LI.large ? 0.16 * Math.sin(z * 0.55 - tv * 1.5) + 0.07 * Math.sin(x * 0.8 + z * 0.3 + tv * 1.1) : 0.025 * Math.sin(z * 1.3 + tv * 2 + x);

    /* --- Le décor --- */
    function loin() {
      if (s.lib) { ctx.drawImage(ciel(T.lieu, HORIZON).c, 0, 0, W, HORIZON + 0.5); if (SOIR) { const l = 0.5 + 0.5 * Math.sin(tv * 1.6); ctx.fillStyle = "rgba(255,240,190," + 0.55 * l + ")"; ctx.beginPath(); ctx.arc(78, HORIZON - 34.5, 1.5 + 2 * l, 0, 6.3); ctx.fill(); } return; }
      const k = 0.62, L = LF * k, dec = ((lacet * F - 90) % L + L) % L, y = HORIZON - HF * k; ctx.fillStyle = LI.nuit ? "#0D0228" : "#5FB0EC"; ctx.fillRect(0, 0, W, HORIZON + 2);
      for (let x = -dec; x < W; x += L) ctx.drawImage(FOND, x, y, L + 0.5, HF * k);
      if (!s.lib) { ctx.fillStyle = LI.plage[1]; ctx.fillRect(0, HORIZON - 1, W, H - HORIZON + 1); }
    }
    const tr = {}; // dégradés gardés
    function eau() {
      if (!tr.e) { const g = ctx.createLinearGradient(0, HORIZON, 0, H); g.addColorStop(0, LI.eau[0]); g.addColorStop(0.22, teinte(LI.eau[0], LI.eau[1], 0.55)); g.addColorStop(0.62, LI.eau[1]); g.addColorStop(1, LI.creux); tr.e = g; }
      if (s.lib) return large();
      ctx.save();
      if (!poly([[-DEMI, 0, 0], [DEMI, 0, 0], [DEMI, 0, LB], [-DEMI, 0, LB]], tr.e)) { ctx.restore(); return; }
      ctx.clip();
      const sz = Math.cos(lacet) > 0 ? 1 : -1, droit = Math.abs(sL) < 0.03;
      {
        // Le fond : carreaux et ligne noire de chaque couloir, vus à travers deux mètres d'eau qui bouge.
        ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 1; ctx.beginPath(); const z0 = Math.max(0, Math.floor(tz - 6)), z1 = Math.min(LB, tz + 16), za = sz > 0 ? z0 : Math.max(0, Math.floor(tz - 16)), zb = sz > 0 ? z1 : Math.min(LB, tz + 6);
        for (let z = za; z <= zb; z += 1) segment([-DEMI, -1.7, z + 0.08 * Math.sin(tv * 1.7 + z)], [DEMI, -1.7, z + 0.08 * Math.sin(tv * 1.7 + z + 2)]);
        for (let x = -DEMI; x <= DEMI; x += 1.25) segment([x, -1.7, za], [x, -1.7, zb]); ctx.stroke();
        for (let i = 0; i < 6; i++) { const x = xCouloir(i), o = 0.05 * Math.sin(tv * 1.4 + i); poly([[x - 0.16 + o, -1.7, 1.8], [x + 0.16 + o, -1.7, 1.8], [x + 0.16 - o, -1.7, LB - 1.8], [x - 0.16 - o, -1.7, LB - 1.8]], "rgba(20,10,80,.42)"); for (const z of [1.8, LB - 1.8]) poly([[x - 0.5, -1.7, z - 0.12], [x + 0.5, -1.7, z - 0.12], [x + 0.5, -1.7, z + 0.12], [x - 0.5, -1.7, z + 0.12]], "rgba(20,10,80,.42)"); }
      }
      // Le réseau de lumière, posé bande par bande dans la perspective : il glisse et ondule.  Appareil lent : bandes deux fois plus larges.
      if (droit) {
        const n = 160, M = n / 7; ctx.globalCompositeOperation = "lighter";
        for (let y = Math.max(HORIZON + 14, 70), e; y < H; y += e) {
          e = (y < 260 ? 4 : 6) * (lent > 40 ? 2 : 1); const r = (CY - y - e / 2) / F, f = hc * (r * SP + CP) / (SP - r * CP), cz = f * CP + hc * SP, k = F / cz, wz = tz * sz + f - bc, prof = borne(1 - (cz - 5) / 24, 0, 1); if (prof <= 0) continue;
          ctx.globalAlpha = LI.lum * prof * (0.75 + 0.25 * Math.sin(y * 0.05 + tv)); const l = 7 * k, sy = ((wz * M + tv * 5) % n + n) % n, sh = Math.min(n - sy, Math.max(1, e / k / SP * M)), on = 0.12 * Math.sin(wz * 1.6 + tv * 2.1) + tv * 0.12; let x = 180 - ((((tx * sz + on) % 7) + 7) % 7) * k; while (x > 0) x -= l;
          for (; x < W; x += l * 2) ctx.drawImage(CA, 0, sy, n * 2, sh, x, y, l * 2, e + 0.6);
        }
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
      // Les reflets des lampes ou du ciel, au loin.
      for (let i = 0; i < 7; i++) { const x = 30 + i * 52 + 8 * Math.sin(tv * 0.9 + i), y = HORIZON + 26 + (i * 37 % 50); ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.beginPath(); ctx.ellipse(x, y, 15 + 5 * Math.sin(tv * 2 + i * 2), 1.7, 0, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 5, y + 6, 9 + 4 * Math.cos(tv * 2.3 + i), 1.3, 0, 0, 6.3); ctx.fill(); }
      ctx.restore();
    }
    // L'eau libre : la surface calculée, puis les filets d'écume des courants de travers. Appareil lent : surface plus grossière.
    let plaque = null;
    function large() {
      const w = lent > 40 ? 104 : 176; if (!plaque || plaque.w > w) plaque = plaqueMer(w);
      mer(T.lieu, plaque, HORIZON, { hc, bc, tx, tz, SP, CP, F, CY }, tv); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(plaque.c, 0, HORIZON, W, H - HORIZON);
      // Quelques étincelles nettes dans le chemin de lumière : elles naissent et s'éteignent en douceur.
      for (let i = 0; i < (SOIR ? 46 : 16); i++) { const u = (i * 0.618) % 1, y = HORIZON + 5 + u * u * 330, ph = tv * (0.7 + (i % 5) * 0.13) + i * 2.4, a = Math.sin(ph); if (a < 0.2) continue; const k = Math.floor((ph - Math.PI / 2) / 6.2832), dx = Math.sin((i + 1) * 12.99 + k * 78.2), l = (1.6 + u * 7) * a; ctx.fillStyle = SOIR ? "rgba(255,236,178," + 0.8 * (a - 0.2) + ")" : "rgba(255,255,255," + 0.55 * (a - 0.2) + ")"; ctx.beginPath(); ctx.ellipse(SOLEIL.x + dx * (SOIR ? 9 + (y - HORIZON) * 0.2 : 100), y, l, 0.5 + u * 0.9, 0, 0, 6.3); ctx.fill(); }
      for (const c of s.courants) { const g = c.p > 0 ? 1 : -1; if (c.z1 < tz - 4 || c.z0 > tz + 45) continue; ctx.lineCap = "round"; for (let k = 0; k < 7; k++) { const z = c.z0 + 1 + k * 2, q = P3(0, 0, z); if (!q) continue; ctx.strokeStyle = "rgba(" + MOUSSE + "," + borne(0.75 - q[3] / 60, 0.12, 0.6) + ")"; ctx.lineWidth = Math.max(1, q[2] * 0.045); ctx.beginPath(); for (let i = -4; i < 5; i++) { const x = i * 2.9 + (k * 1.7 + tv * 1.5) % 2.9 * g, lo = 0.5 + 0.35 * Math.sin(i * 5 + k * 3), zz = z + 0.25 * Math.sin(i * 3 + k); if (!(k % 2)) { segment([x - lo, 0, zz], [x + lo, 0, zz + 0.04]); continue; } segment([x - 0.75, 0, z], [x + 0.75, 0, z]); segment([x + 0.75 * g, 0, z], [x + 0.42 * g, 0, z + 0.22]); segment([x + 0.75 * g, 0, z], [x + 0.42 * g, 0, z - 0.22]); } ctx.stroke(); } }
    }
    // Ce qui flotte se mire dans l'eau : des barres sombres et brisées, qui viennent vers nous.
    const mirer = (x, y, l, h, coul, n) => { ctx.fillStyle = coul; ctx.beginPath(); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, X = x + Math.sin(tv * 2.6 + i * 1.9) * l * 0.16 * (0.4 + u), L = l * (1 - u * 0.55) * (0.8 + 0.2 * Math.sin(tv * 3.1 + i * 2.7)); ctx.moveTo(X + L, y + u * h); ctx.ellipse(X, y + u * h, L, h / n * 0.42, 0, 0, 6.3); } ctx.fill(); };
    function bords() {
      const [a, b] = LI.plage, z0 = -9, z1 = LB + 9;
      // La plage tout autour, puis les margelles.
      if (Math.cos(lacet) >= -0.2) poly([[-60, 0.02, LB], [60, 0.02, LB], [60, 0.02, z1 + 60], [-60, 0.02, z1 + 60]], b); if (Math.cos(lacet) <= 0.2) poly([[-60, 0.02, 0], [60, 0.02, 0], [60, 0.02, z0 - 60], [-60, 0.02, z0 - 60]], b);
      for (const c of [-1, 1]) { poly([[c * DEMI, 0.02, z0], [c * 60, 0.02, z0], [c * 60, 0.02, z1], [c * DEMI, 0.02, z1]], b); poly([[c * DEMI, 0.12, 0], [c * (DEMI + 0.7), 0.12, 0], [c * (DEMI + 0.7), 0.12, LB], [c * DEMI, 0.12, LB]], a); }
      for (const c of [-1, 1]) for (let r = 0; r < 2; r++) poly([[c * (DEMI + 2 + r), 0.1 + r * 0.5, z0], [c * (DEMI + 2 + r), 0.6 + r * 0.5, z0], [c * (DEMI + 2 + r), 0.6 + r * 0.5, z1], [c * (DEMI + 2 + r), 0.1 + r * 0.5, z1]], teinte(LI.nuit ? "#2C1A73" : "#8C7AD6", LI.nuit ? "#000000" : "#26076D", 0.1 + r * 0.2));
      // La palissade du bout de la halle, avec ses panneaux, et les joints du carrelage de la plage.
      const av = Math.cos(lacet) > 0, zf = av ? LB + 8 : -8; ctx.strokeStyle = LI.nuit ? "rgba(255,255,255,.12)" : "rgba(38,7,109,.1)"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 8; i++) segment([-DEMI - 2, 0.03, (av ? LB : 0) + (av ? 1 : -1) * (1.4 + i)], [DEMI + 2, 0.03, (av ? LB : 0) + (av ? 1 : -1) * (1.4 + i)]); for (let x = -9; x <= 9; x++) { segment([x, 0.03, av ? LB : 0], [x, 0.03, zf]); segment([x, 0.03, av ? 0 : LB], [x, 0.03, av ? -8 : LB + 8]); } ctx.stroke();
      for (let i = -5; i < 5; i++) { const g = P3(i * 4 + 2, 0.75, zf), t = ["BIEN DOSÉ", "LOT 2026", "LIBÉRÉ", "37 °C", "AU MG PRÈS"][(i + 5) % 5], c = [O, V, G, R, Y][(i + 5) % 5]; poly([[i * 4, 0, zf], [i * 4 + 3.94, 0, zf], [i * 4 + 3.94, 1.5, zf], [i * 4, 1.5, zf]], c, N); if (g && g[2] > 7) texte(ctx, t, g[0], g[1], g[2] * 0.52, c === Y ? N : C); }
      // Les tribunes et ce qui les garnit, du fond vers la caméra.
      const L = [], sz = Math.cos(lacet) > 0 ? 1 : -1; for (let i = 18; i >= -1; i--) for (const c of [-1, 1]) for (let r = 0; r < 2; r++) { const k = (Math.round(tz / 1.5) * sz + i) * 7 + r * 3 + (c + 1) * 5, z = (Math.round(tz / 1.5) + i * sz) * 1.5 + r * 0.6; if (z < z0 || z > z1 || (Math.abs(k * 7919) % 100) / 100 > LI.dense) continue; L.push([c * (DEMI + 2.4 + r), 0.55 + r * 0.5, z, Math.abs(k)]); }
      const joie = calme ? 0 : s.fini || s.L === s.nages.length - 1 && LB - s.d < 9 ? 1 : 0.25;
      for (const m of L) { const q = P3(m[0], m[1] + Math.abs(Math.sin(tv * 5 + m[3])) * 0.16 * joie, m[2]); if (!q || q[2] < 7 || q[0] < -60 || q[0] > W + 60) continue; const t = q[2] * (LI.cote === "sapin" ? 2.1 : 1.35); ctx.drawImage(sprite(LI.cote, m[3] % 8), q[0] - t * 0.375, q[1] - t, t * 0.75, t); }
    }
    function mur(z, vers) {
      // Un mur du bassin : margelle, plaques de touche jaunes, six plots numérotés.
      const [a, b] = LI.plage; poly([[-DEMI, 0.3, z], [DEMI, 0.3, z], [DEMI, -0.5, z], [-DEMI, -0.5, z]], b);
      for (let i = 0; i < 6; i++) { const x = xCouloir(i); poly([[x - 1.05, 0.26, z - vers * 0.02], [x + 1.05, 0.26, z - vers * 0.02], [x + 1.05, -0.6, z - vers * 0.02], [x - 1.05, -0.6, z - vers * 0.02]], i === s.couloir ? Y : "#D9C66A", "rgba(38,7,109,.55)"); poly([[x - 0.08, 0.26, z - vers * 0.03], [x + 0.08, 0.26, z - vers * 0.03], [x + 0.08, -0.6, z - vers * 0.03], [x - 0.08, -0.6, z - vers * 0.03]], N); }
      poly([[-DEMI, 0.3, z], [DEMI, 0.3, z], [DEMI, 0.3, z + vers * 1.4], [-DEMI, 0.3, z + vers * 1.4]], a, "rgba(38,7,109,.2)");
      for (let i = 0; i < 6; i++) { const x = xCouloir(i), za = z + vers * 0.12, zb = z + vers * 0.95; boite(x - 0.36, x + 0.36, 0.3, 0.75, Math.min(za, zb), Math.max(za, zb), i === s.couloir ? C : "#E9E4F5", i === s.couloir ? O : V, "#7D69B8"); const q = P3(x, 0.52, vers > 0 === Math.cos(lacet) > 0 ? za : zb); if (q && q[2] > 9) texte(ctx, String(i + 1), q[0], q[1], q[2] * 0.36, N); }
    }
    function cordes() {
      // Les lignes d'eau : de vrais flotteurs près du nageur, un trait de couleurs alternées plus loin.
      const sz = Math.cos(lacet) > 0 ? 1 : -1, lim = tz + sz * 9;
      for (let i = 1; i < 6; i++) {
        const x = (i - 3) * LARG; for (let k = 0; k < 2; k++) { ctx.strokeStyle = LI.corde[k]; ctx.lineWidth = 2; ctx.beginPath(); for (let z = k * 1.2; z < LB; z += 2.4) { if (sz * (z - lim) < 0 || Math.abs(z - tz) > 34) continue; segment([x, 0.05, z], [x, 0.05, Math.min(LB, z + 1.2)]); } ctx.stroke(); }
        for (let j = 24; j >= -10; j--) { const z = (Math.round(tz / 0.38) + j * sz) * 0.38; if (z < 0.1 || z > LB - 0.1) continue; const q = P3(x, 0.04 + houle(x, z) * 1.6, z); if (!q || q[0] < -14 || q[0] > W + 14 || q[1] > H + 10) continue; const r = q[2] * 0.12, bout = z < 5 || z > LB - 5; ctx.fillStyle = "rgba(10,20,80,.2)"; ctx.beginPath(); ctx.ellipse(q[0], q[1] + r * 0.7, r * 1.2, r * 0.6, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = bout ? R : LI.corde[Math.round(z / 0.38) % 6 < 3 ? 0 : 1]; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * 1.15, r, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(q[0] - r * 0.25, q[1] - r * 0.4, r * 0.5, r * 0.25, 0, 0, 6.3); ctx.fill(); }
      }
    }
    function fanions(z) { const q0 = P3(-DEMI, 1.8, z), q1 = P3(DEMI, 1.8, z); if (!q0 || !q1 || q0[2] < 6) return; ctx.globalAlpha = q0[2] > 70 ? borne(1.9 - q0[2] / 80, 0.15, 1) : 1; ctx.strokeStyle = N; ctx.lineWidth = 1.2; ctx.beginPath(); segment([-DEMI, 1.85, z], [DEMI, 1.85, z]); ctx.stroke(); for (let i = 0; i < 30; i++) { const x = -DEMI + (i + 0.5) * DEMI / 15, o = 0.07 * Math.sin(tv * 3 + i); poly([[x - 0.2, 1.85, z], [x + 0.2, 1.85, z], [x + o, 1.4, z + o]], [R, C, Y, "#3A7BD5"][i % 4]); } ctx.globalAlpha = 1; }

    /* --- Les nageurs : un corps articulé en trois dimensions, vu de dos et de dessus --- */
    // Un nageur se décrit dans son repère : f vers l'avant, r vers la droite, u vers le haut (mètres).
    function corps(x0, y0, z0, cap, po, col, proche) {
      const sa = Math.sin(cap), ca = Math.cos(cap), K = 1.22, M = (f, r, u) => P3(x0 + (f * sa + r * ca) * K, y0 + u * K, z0 + (f * ca - r * sa) * K), q0 = M(0, 0, 0); if (!q0 || q0[2] < 5 || q0[0] < -90 || q0[0] > W + 90 || q0[1] > H + 120) return;
      col = { bonnet: amb(col.bonnet), bande: amb(col.bande), maillot: amb(col.maillot), logo: col.logo }; const PEAU = amb(PEAU0), e = q0[2] * K, mouille = u => u < -0.05 && y0 < 0.4 ? borne(-u * 2.2 + 0.12, 0, 0.62) : 0;
      const membre = (A, ep, coul) => { const p = A.map(a => M(a[0], a[1], a[2])); if (p.some(q => !q)) return; const m = mouille(A[A.length - 1][2]), c = m ? teinte(coul, LI.eau[1], m) : coul; ctx.lineCap = ctx.lineJoin = "round"; for (const [w, k, d] of proche ? [[ep * e + 2.4, m ? "rgba(38,7,109," + (0.8 - m) + ")" : N, 0], [ep * e, c, 0], [ep * e * (SOIR ? 0.2 : 0.32), "rgba(" + REFLET + "," + (m ? 0.14 : SOIR ? 0.95 : 0.4) + ")", cote * ep * e]] : [[ep * e + 1.6, N, 0], [ep * e, c, 0]]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.beginPath(); p.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0] + Math.abs(d) * (SOIR ? 1 : -0.5), q[1] - Math.abs(d))); ctx.stroke(); } };
      // L'ombre au fond, puis les membres noyés, le tronc, la tête, enfin les bras sortis de l'eau.
      if (s.lib && y0 < 0.2) mirer(q0[0] - (q0[0] - SOLEIL.x) * -0.03, q0[1] + e * 0.25, e * 0.4, e * 1.5, SOIR ? "rgba(24,12,52,.4)" : "rgba(8,44,66,.34)", 7);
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
          ctx.save(); ctx.beginPath(); ctx.arc(t[0], t[1], r, 0, 6.3); ctx.clip(); ctx.fillStyle = col.bande; ctx.fillRect(t[0] - r * 0.22, t[1] - r, r * 0.44, r * 2);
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
        p.ut = 0.02 + 0.2 * o1; p.ub = 0.02 + 0.13 * o1; if (o1 > 0.6) p.leve = 1;
      } else if (n === "papillon") {
        // ph de 0 à 1 : les deux bras reviennent larges au ras de l'eau, puis tirent dessous ; le corps ondule.
        const u = borne(ph, 0, 1), vol = u < 0.42, th = vol ? 3.1416 * (1 - doux(u / 0.42)) : -3.1416 * doux((u - 0.42) / 0.58) * 0.96, on = Math.sin(u * 6.2832);
        p.bras = [-1, 1].map(c => [0.05 + 0.66 * Math.cos(th), c * (0.22 + 0.5 * Math.abs(Math.sin(th))), vol ? 0.3 * Math.sin(th) + 0.04 : -0.34 * Math.sin(-th), 0, 0.12, vol ? 0.1 : 0]);
        p.ub = 0.03 + 0.12 * (vol ? 1 : 0) * Math.sin(Math.PI * u / 0.42); p.uh = -0.02 + 0.13 * on; p.ut = p.ub + (o && o.tete ? 0.16 : 0.02); p.jambes = [-1, 1].map(c => [[-1, c * 0.08, -0.05 - 0.14 * on], [-1.42, c * 0.08, -0.03 + 0.24 * on]]);
      } else {
        // La coulée : flèche sous l'eau, jambes jointes qui ondulent.
        const on = Math.sin(tps * 9) * 0.12; p.bras = [-1, 1].map(c => [0.78, c * 0.05, 0, 0, 0.05]); p.jambes = [-1, 1].map(c => [[-1, c * 0.07, on * 0.6], [-1.42, c * 0.06, -on]]); p.ub = 0; p.uh = on * 0.3; p.ut = -0.02; p.sous = 1;
      }
      return p;
    }
    const debout = pret => ({ ub: 0.95 - (pret ? 0.18 : 0), uh: 0.78, ro: 0, ut: 1.12 - (pret ? 0.26 : 0), bras: [-1, 1].map(c => pret ? [0.36, c * 0.16, 0.12] : [-0.1, c * 0.42, 0.55]), jambes: [-1, 1].map(c => [[-0.3, c * 0.17, 0.42], [-0.42, c * 0.15, 0.02]]), tr: 0 });
    // L'écume autour d'un nageur, et son sillage en V.
    function ecume(x, z, cap, v, k) {
      const sa = Math.sin(cap), ca = Math.cos(cap); for (let i = 0; i < 9; i++) for (const c of [-1, 1]) { const f = -0.5 - i * 0.34, r = c * (0.22 + i * 0.12 + 0.05 * Math.sin(tv * 7 + i * 2 + c)), q = P3(x + f * sa + r * ca, 0.01, z + f * ca - r * sa); if (!q || q[2] < 7) continue; ctx.fillStyle = "rgba(" + MOUSSE + "," + (0.5 * (1 - i / 9) * borne(v / 1.6, 0, 1) * k) + ")"; const t = q[2] * (0.1 + 0.05 * Math.sin(i * 3 + tv * 9 + c)); ctx.beginPath(); ctx.ellipse(q[0], q[1], t * 1.3, t * 0.7, 0, 0, 6.3); ctx.fill(); }
      for (let i = 0; i < 9; i++) { const q = P3(x - (1.6 + 0.09 * i) * sa + Math.sin(i * 9 + tv * 13) * 0.2 * ca, 0.05 + 0.13 * Math.abs(Math.sin(tv * 11 + i * 2)), z - (1.6 + 0.09 * i) * ca - Math.sin(i * 9 + tv * 13) * 0.2 * sa); if (!q) continue; ctx.fillStyle = "rgba(" + MOUSSE + "," + 0.75 * k * borne(v, 0, 1) + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], q[2] * 0.07 * (1 + 0.4 * Math.sin(tv * 20 + i)), 0, 6.3); ctx.fill(); }
    }
    function concurrent(r, tc) {
      const p = rival(s, r, tc), n = s.nages[p.L], col = { bonnet: r.a, bande: r.b, maillot: r.a === C ? "#7D69B8" : r.a }, sz = sens(p.L), cap = sz > 0 ? 0 : Math.PI, z = zDe(p.L, p.d) + (p.L && !s.lib ? sz * 1.7 * Math.max(0, 1 - p.d / 4) : 0), x = s.lib ? xRival(s, r, p.D) : xCouloir(r.couloir);
      if (p.pret) return corps(x, s.lib ? 0.3 : 0.75, s.lib ? -0.5 : -0.35, 0, debout(s.phase === "marques"), col, 1);
      if (p.fini) { if (s.lib) return; return corps(x, houle(x, z) - 0.1, z - sz * 0.55, cap, Object.assign(pose("brasse", 0.9, 0, tv), { ut: 0.3 }), col, 1); }
      const temps0 = tc + r.i * 0.37, sous = !s.lib && p.d < 6.5, y = sous ? -0.55 * Math.sin(Math.PI * borne((p.d + 1) / 7.5, 0, 1)) - 0.05 : houle(x, z) - 0.03, q = P3(x, 0, z); if (!q) return;
      const T1 = n === "brasse" ? 1.35 : n === "papillon" ? 1.2 : n === "dos" ? 0.85 : 0.72, u = temps0 / T1, ph = u % 1; let po;
      if (sous) po = pose("coulee", 0, 0, temps0); else if (n === "brasse") po = pose(n, ph < 0.43 ? ph / 0.43 : 1 + (ph - 0.43) / 0.57, 0, temps0); else po = pose(n, ph, Math.floor(u) % 2, temps0);
      if (!sous) ecume(x, z, cap, 1.6, 0.8); corps(x, y, z, cap, po, col, q[2] > 19);
      if (q[2] > 9 && q[2] < 60) { ctx.globalAlpha = 0.9; const l = r.nom.length * 5.4 + 10, yt = q[1] - q[2] * 0.75 - 6; ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(q[0] - l / 2, yt - 7, l, 14, 7); ctx.fill(); texte(ctx, r.nom, q[0], yt + 0.5, 9, C); ctx.globalAlpha = 1; }
    }
    // À la poussée, les pieds sont au mur : le corps est dessiné un peu en avant du point de course.
    const elance = () => s.lib ? 0 : s.phase === "virage" && !s.cul.choc ? -sens(s.L) * 1.7 * doux(1 - s.minuteur / s.cul.duree) : s.phase === "coulee" && s.L && !T.relais ? sens(s.L) * 1.7 * Math.max(0, 1 - s.d / 4) : 0;
    function joueur(z) {
      z += elance();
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
      else po = pose(n, s.premier ? 1 : Math.min(1, s.c / (NAGES.crawl.T * cadence(s))), s.cote, tv, { tete: s.tete });
      if (s.phase === "nage") ecume(x, z, cap, s.v, 1); corps(x, y, z, cap, po, col, 1);
    }
    const eclabousser = (x, z, n, k) => { if (calme) return; for (let i = 0; i < n && gouttes.length < 90; i++) gouttes.push({ x: x + (Math.random() - 0.5) * 0.7, y: 0.05, z: z + (Math.random() - 0.5) * 0.7, vx: (Math.random() - 0.5) * 2.6 * k, vy: (1.2 + Math.random() * 2.6) * k, vz: (Math.random() - 0.5) * 2 * k, r: 0.02 + Math.random() * 0.05 }); };
    function embruns(dt) { ctx.fillStyle = SOIR ? "rgba(255,218,176,.95)" : "rgba(255,255,255,.9)"; ctx.beginPath(); for (let i = gouttes.length - 1; i >= 0; i--) { const g = gouttes[i]; g.vy -= 9 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < 0) { gouttes.splice(i, 1); continue; } const q = P3(g.x, g.y, g.z); if (q) { const r = Math.min(5, g.r * q[2]); ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, 6.3); } } ctx.fill(); }
    // Eau libre : une bouée gonflée, avec la flèche du côté où passer ; une méduse ; l'arche d'arrivée.
    function bouee(b) {
      const q = P3(b.x, houle(b.x, b.z), b.z); if (!q || q[3] > 60 || q[2] < 4) return; const e = q[2] * 0.62, [x, y] = q, fait = b.etat, c = b.cote; ctx.lineWidth = Math.max(1, e * 0.07); ctx.strokeStyle = N;
      mirer(x, y + e * 0.12, e * 0.6, e * 1.7, SOIR ? "rgba(70,26,62,.5)" : "rgba(196,84,40,.34)", 8); const cl = fait > 0 ? G : fait < 0 ? "#8B86A8" : O, vol = ctx.createLinearGradient(x - e * 0.6, 0, x + e * 0.6, 0); if (SOIR) { vol.addColorStop(0, teinte(cl, "#2E1548", 0.7)); vol.addColorStop(0.6, teinte(cl, "#2E1548", 0.4)); vol.addColorStop(0.86, cl); vol.addColorStop(1, "#FFD08A"); } else { vol.addColorStop(0, teinte(cl, "#FFFFFF", 0.3)); vol.addColorStop(0.35, cl); vol.addColorStop(1, teinte(cl, N, 0.45)); } ctx.fillStyle = vol; ctx.beginPath(); ctx.moveTo(x - e * 0.68, y); ctx.quadraticCurveTo(x - e * 0.5, y - e * 0.8, x, y - e * 1.7); ctx.quadraticCurveTo(x + e * 0.5, y - e * 0.8, x + e * 0.68, y); ctx.quadraticCurveTo(x, y + e * 0.32, x - e * 0.68, y); ctx.fill(); ctx.stroke(); if (!SOIR) { ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(x - e * 0.22, y - e * 0.62, e * 0.09, e * 0.42, 0.25, 0, 6.3); ctx.fill(); } const bl = ctx.createLinearGradient(x - e * 0.55, 0, x + e * 0.55, 0); bl.addColorStop(0, SOIR ? "#8C6A8E" : "#FFFFFF"); bl.addColorStop(1, SOIR ? "#FFE9C4" : "#C9C6DC"); ctx.fillStyle = bl; ctx.beginPath(); ctx.moveTo(x - e * 0.55, y - e * 0.38); ctx.quadraticCurveTo(x, y - e * 0.16, x + e * 0.55, y - e * 0.38); ctx.lineTo(x + e * 0.43, y - e * 0.66); ctx.quadraticCurveTo(x, y - e * 0.46, x - e * 0.43, y - e * 0.66); ctx.fill(); ctx.strokeStyle = "rgba(" + MOUSSE + ",.8)"; ctx.lineWidth = Math.max(1, e * 0.08); ctx.beginPath(); ctx.ellipse(x, y + e * 0.06, e * (0.78 + 0.05 * Math.sin(tv * 3)), e * 0.2, 0, 0.25, 2.9); ctx.stroke();
      if (!fait) { const g = P3(b.x + c * 1.2, 0, b.z); if (g) { const k = Math.max(9, g[2] * 0.34), d = 3 * Math.sin(tv * 5) * c, xf = g[0] + d, yf = g[1] - k * 1.7; ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(xf - c * k, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.35); ctx.lineTo(xf, yf - k * 0.8); ctx.lineTo(xf + c * k, yf); ctx.lineTo(xf, yf + k * 0.8); ctx.lineTo(xf, yf + k * 0.35); ctx.lineTo(xf - c * k, yf + k * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    }
    function meduse(m) { const q = P3(m.x, -0.1, m.z); if (!q || q[3] > 40 || q[2] < 4) return; const e = q[2] * 0.42, b = 1 + 0.12 * Math.sin(tv * 3 + m.z), [x, y] = q; ctx.globalAlpha = m.touchee ? 0.35 : 0.9; ctx.strokeStyle = "#F7B7E3"; ctx.lineWidth = Math.max(1, e * 0.1); ctx.beginPath(); for (let i = -2; i < 3; i++) { ctx.moveTo(x + i * e * 0.32, y); ctx.quadraticCurveTo(x + i * e * 0.32 + Math.sin(tv * 2.4 + i) * e * 0.3, y + e * 0.5, x + i * e * 0.36, y + e * 1.05); } ctx.stroke(); const gl = ctx.createRadialGradient(x + (SOIR ? e * 0.4 : -e * 0.3), y - e * 0.35, e * 0.05, x, y - e * 0.2, e * 1.05); gl.addColorStop(0, SOIR ? "#FFE0B0" : "#FFD9F2"); gl.addColorStop(0.45, SOIR ? "#F08AB0" : "#EE8FD2"); gl.addColorStop(1, SOIR ? "rgba(122,48,130,.8)" : "rgba(190,70,160,.8)"); ctx.fillStyle = gl; ctx.strokeStyle = SOIR ? "rgba(60,20,80,.8)" : N; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, e * b, e * 0.72 / b, 0, 3.14, 6.29); ctx.quadraticCurveTo(x, y + e * 0.3, x - e * b, y); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(x - e * 0.35, y - e * 0.35, e * 0.22, e * 0.12, -0.4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    function arche() { const z = LB, q = P3(0, 0, z); if (!q || q[3] > 80) return; const g = P3(-4, 0, z), d = P3(4, 0, z), k = q[2]; if (!g || !d) return; ctx.lineCap = "round"; mirer(g[0], g[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); mirer(d[0], d[1] + k * 0.1, k * 0.35, k * 1.6, "rgba(40,20,60,.35)", 6); for (const [w, c] of [[k * 0.62 + 3, N], [k * 0.62, SOIR ? "#A8794F" : "#D9B93F"], [k * 0.36, SOIR ? "#E0A95C" : Y], [k * 0.1, SOIR ? "#FFE2A0" : "#FFF6C8"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.bezierCurveTo(g[0], g[1] - k * 5, d[0], d[1] - k * 5, d[0], d[1]); ctx.stroke(); } if (k > 9) texte(ctx, "ARRIVÉE", q[0], q[1] - k * 3.75, k * 0.5, N); }

    /* --- Les repères du geste : un cercle fixe, un anneau qui se referme dessus --- */
    const rond = (x, z, r, w, c) => { const q = P3(x, 0.05, z); if (!q) return null; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * q[2], r * q[2] * 0.62, 0, 0, 6.3); ctx.stroke(); return q; };
    function anneau(x, z, a, r) {
      const u = a.dans / a.sur, pres = Math.abs(a.dans) < REG.fen * s.D * (a.t === "coulee" || a.t === "mur" ? 1.8 : 1), c = pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y; rond(x, z, r, 7, "rgba(38,7,109,.55)"); rond(x, z, r, 4, pres ? "#5CF0A0" : C); if (pres) { const q = P3(x, 0.05, z); if (q) { ctx.fillStyle = "rgba(92,240,160,.3)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * q[2], r * q[2] * 0.62, 0, 0, 6.3); ctx.fill(); } }
      const R1 = r + borne(u, -0.35, 1) * (a.t === "crawl" ? 0.75 : 1.1); if (R1 > 0.05) { rond(x, z, R1, 7, "rgba(38,7,109,.4)"); rond(x, z, R1, 4.5, c); }
    }
    function reperes(a) {
      const x = s.lib ? s.x : XJ, z = zDe(s.L, s.d) + elance(), sz = sens(s.L); if (Math.abs(sL) > 0.3 || clos) return;
      if (a.t === "crawl") { const c = a.cote ? 1 : -1, X = x + c * sz * 0.95; anneau(X, z + sz * 0.35, a, 0.36); const q = P3(X, 0.05, z + sz * 0.35); if (q) { ctx.strokeStyle = ctx.fillStyle = C; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(q[0] - c * 4, q[1] - 6); ctx.lineTo(q[0] + c * 4, q[1]); ctx.lineTo(q[0] - c * 4, q[1] + 6); ctx.stroke(); } }
      else if (a.t === "tenir") { const q = P3(x, 0.05, z - sz * 0.2), u = 1 - a.dans / a.sur, pres = Math.abs(a.dans) < REG.fen * s.D; rond(x, z - sz * 0.2, 1.05, 7, "rgba(38,7,109,.5)"); rond(x, z - sz * 0.2, 1.05, 4, pres ? "#5CF0A0" : C); if (q) { ctx.fillStyle = pres ? "rgba(92,240,160,.35)" : a.dans < 0 ? "rgba(255,120,90,.32)" : "rgba(236,213,103,.28)"; ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.05 * u * q[2], 0.65 * u * q[2], 0, 0, 6.3); ctx.fill(); } rond(x, z - sz * 0.2, 1.05 * u, 4.5, pres ? "#5CF0A0" : a.dans < 0 ? "#FF9A7A" : Y); }
      else if (a.t === "glisse" || a.t === "papillon" || a.t === "coulee") { anneau(x, z - sz * 0.2, a, 1.05); if (a.t === "papillon") { const q = P3(x, 0.05, z + sz * 2); if (q) for (let i = 0; i < 2; i++) { const on = a.temps === i, X = q[0] + (i ? 13 : -13); ctx.fillStyle = on ? Y : "rgba(255,251,242,.5)"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, q[1], on ? 9 : 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); if (on) texte(ctx, String(i + 1), X, q[1] + 1, 11, N); } } }
      else if (a.t === "mur" || a.t === "relais") anneau(x, zDe(s.L, LB) - sz * 0.35, a, 0.6);
      else if (a.t === "dos") {
        // La bulle se balance sur son niveau ; le doigt porte l'autre repère.
        const y = 292, X = v => 180 + v * 108; ctx.fillStyle = "rgba(38,7,109,.62)"; ctx.beginPath(); ctx.roundRect(48, y - 17, 264, 34, 17); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(179, y - 11, 2, 22);
        const ok = s.suivi > 0.95, tol = 0.27 * s.D * 108; ctx.fillStyle = ok ? "rgba(92,240,160,.4)" : "rgba(143,199,232,.3)"; ctx.beginPath(); ctx.roundRect(X(a.bulle) - tol - 8, y - 14, tol * 2 + 16, 28, 14); ctx.fill(); ctx.fillStyle = ok ? "#5CF0A0" : B; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(a.bulle), y, 12, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(X(a.bulle) - 4, y - 4, 3.4, 0, 6.3); ctx.fill();
        const f = X(borne(s.doigt, -1.15, 1.15)); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(f, y + 12); ctx.lineTo(f - 9, y + 27); ctx.lineTo(f + 9, y + 27); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    // La ligne verte de qualification : elle avance sur l'eau au rythme du temps à battre.
    function ligneVerte() { if (T.k || s.lib || s.tc <= 0) return; const p = rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)); if (p.fini) return; const z = zDe(p.L, p.d); poly([[-DEMI, 0.03, z - 0.09], [DEMI, 0.03, z - 0.09], [DEMI, 0.03, z + 0.09], [-DEMI, 0.03, z + 0.09]], "rgba(92,240,160,.85)"); }

    /* --- Le tableau : place, temps, parcours, souffle --- */
    const chrono = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return (m ? m + ":" : "") + String(Math.floor(t % 60)).padStart(m ? 2 : 1, "0") + "," + Math.floor(t * 10 % 10); }, duree = t => t < 60 ? chrono(t) + " s" : Math.floor(t / 60) + " min " + chrono(t % 60) + " s";
    function tableau() {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, 58); const pc = place(s), part = s.phase !== "fiche" && s.phase !== "marques", bon = T.k ? pc <= T.k : part && fait(s) >= rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)).D;
      texte(ctx, part ? rang(pc) : "Prêt", 12, 20, 24, part ? (bon ? "#5CF0A0" : Y) : Y, "left"); texte(ctx, part ? "sur " + (s.riv.length + 1) : "", 48, 24, 11, "rgba(255,251,242,.75)", "left");
      texte(ctx, chrono(moment(s)), W / 2, 20, 22, C); texte(ctx, s.penal ? "dont " + virgule(s.penal, 1) + " s de pénalité" : "", W / 2, 34, 8.5, "#FFB59E");
      const nm = NAGES[nage(s)].nom; texte(ctx, nm[0].toUpperCase() + nm.slice(1), W - 12, 13, 13, Y, "right"); texte(ctx, s.lib ? Math.max(0, Math.ceil(LB - s.d)) + " m à nager" : "longueur " + (s.L + 1) + " sur " + s.nages.length, W - 12, 28, 10, "rgba(255,251,242,.8)", "right");
      const X = u => 14 + 332 * borne(u, 0, 1), y = 47; ctx.fillStyle = "rgba(255,251,242,.18)"; ctx.beginPath(); ctx.roundRect(12, y - 4, 336, 8, 4); ctx.fill(); ctx.fillStyle = "rgba(255,251,242,.55)"; for (let i = 1; i < s.nages.length; i++) ctx.fillRect(X(i / s.nages.length) - 0.7, y - 5, 1.4, 10); if (s.lib) for (const b of s.bouees) { ctx.fillStyle = b.etat < 0 ? "#8B86A8" : b.etat ? G : O; ctx.fillRect(X(b.z / LB) - 1, y - 5, 2, 10); }
      if (!T.k) { ctx.fillStyle = "#5CF0A0"; ctx.fillRect(X(rival(s, { T: T.tq, tempo: 0, i: 0 }, moment(s)).D / s.total) - 1.2, y - 7, 2.4, 14); }
      for (const r of s.riv) { ctx.fillStyle = r.a; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(rival(s, r, moment(s)).D / s.total), y, 3.6, 0, 6.3); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = bonnet()[0]; ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(fait(s) / s.total), y, 5.6, 0, 6.3); ctx.fill(); ctx.stroke();
      // Le souffle, dans une éprouvette ; le rythme, en face.
      const tube = (x, u, coul, nom, alerte) => { const y0 = 226, h0 = 190; ctx.fillStyle = "rgba(38,7,109,.55)"; ctx.beginPath(); ctx.roundRect(x - 9, y0 - 5, 18, h0 + 10, 9); ctx.fill(); ctx.strokeStyle = alerte ? R : "rgba(255,251,242,.85)"; ctx.lineWidth = alerte ? 3 : 1.6; ctx.stroke(); const l = h0 * borne(u, 0, 1); if (l > 1) { ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(x - 6, y0 + h0 - l, 12, l, 6); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(x - 4, y0 + h0 - l + 5, 2.4, Math.max(0, l - 10)); } ctx.fillStyle = "rgba(255,251,242,.7)"; for (let i = 1; i < 5; i++) ctx.fillRect(x + 3, y0 + h0 * i / 5, 5, 1); ctx.save(); ctx.translate(x, y0 + h0 + 17); ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(x < 180 ? -14 : -30, -7, 44, 14, 7); ctx.fill(); texte(ctx, nom, x < 180 ? 8 : -8, 0.5, 9.5, C); ctx.restore(); };
      const bas = s.o2 < REG.o2Dur; tube(17, s.o2 / 100, bas ? "#FF7A5C" : "#8FE3FF", "souffle", bas); tube(W - 17, s.lib ? s.v / 2.5 : s.rythme, s.lib ? (s.abri ? "#5CF0A0" : Y) : s.rythme > 0.95 ? "#5CF0A0" : Y, s.lib ? "allure" : "rythme", false);
      if (s.serie > 3 && !clos) { ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(W - 34, 198, 32, 18, 9); ctx.fill(); texte(ctx, "x" + s.serie, W - 18, 208, 11.5, N); }
    }
    function pastille(t, y, px, fond, coul) { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 16, ctx.measureText(t).width + 24); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(180 - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, 180, y + 1, px, coul); }
    const plier = (t, max) => { const L = [""]; for (const m of t.split(" ")) { if ((L[L.length - 1] + " " + m).trim().length > max) L.push(""); L[L.length - 1] = (L[L.length - 1] + " " + m).trim(); } return L; };
    function fiche() {
      // Avant chaque course : une phrase par nage, avec son geste montré en petit. Au tout premier niveau, le déroulé de la course en plus.
      const U = s.nages.filter((x, i, L) => L.indexOf(x) === i), G1 = tactile ? 0 : 1, un = U.length === 1, premiere = !!opt.fiche, y0 = 74, L = un ? plier(GESTES[U[0]][G1], 38) : [];
      const haut = un ? 144 + L.length * 18 + plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).length * 16 + (premiere ? 66 : 0) : 78 + U.length * 52 + (T.relais ? 20 : T.hasard ? 14 : 0); ctx.fillStyle = "rgba(38,7,109,.93)"; ctx.beginPath(); ctx.roundRect(16, y0, 328, haut, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); let y = y0 + 24;
      texte(ctx, un ? "Le geste : " + NAGES[U[0]].nom : T.relais ? "Quatre nageurs, quatre gestes" : T.hasard ? "L'ordre du jour" : "Quatre nages, quatre gestes", 180, y, 18, Y); y += 24;
      if (un) { for (const t of L) { texte(ctx, t, 180, y, 14, C); y += 18; } demo(U[0], 180, y + 26, 1); y += 64; plier(GESTES[U[0]][G1 + 2] || GESTES[U[0]][2], 48).forEach(t => { texte(ctx, t, 180, y, 12, P); y += 16; }); if (premiere) { y += 6; ["Au bip : touchez pour plonger.", "Sous l'eau : touchez quand l'anneau se referme.", "Au mur : pareil, pour virer puis pour toucher."].forEach(t => { texte(ctx, t, 180, y, 12.5, C); y += 18; }); } }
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

    /* --- Les commandes --- */
    const touches = {}, doigts = new Map(), yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    const suivre = e => { s.doigt = (xDe(e) - 180) / 108; s.allure = borne((520 - yDe(e)) / 210, 0, 1); };
    const presser = c => appui(s, c);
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

    /* --- Une image --- */
    function dessiner(dt) {
      tv += dt; lent = borne(lent + (dt > 0.026 ? 1 : -0.25), 0, 90); const sz = sens(s.L), a = attendu(s), z = s.phase === "fiche" || s.phase === "marques" ? 0 : zDe(s.L, s.d), x = s.lib ? s.x : XJ;
      // Le pivot de la caméra au virage : il suit la culbute (coupe franche en mouvement réduit).
      const but = s.phase === "virage" && !s.cul.choc && s.minuteur < s.cul.duree * 0.65 ? (sz > 0 ? Math.PI : 0) : sz > 0 ? 0 : Math.PI; lacet = calme ? but : Math.abs(but - lacet) < 0.01 ? but : lacet + (but - lacet) * Math.min(1, 6.5 * dt);
      const sousV = s.phase === "coulee" ? 1 : 0, dep = s.phase === "fiche" || s.phase === "marques" ? 1 : 0; vueK += ((sousV ? 1 : dep ? -0.6 : 0) - vueK) * Math.min(1, 3 * dt); camV += (s.v - camV) * Math.min(1, 2 * dt); hc = 4.6 - 0.75 * Math.max(0, vueK) + 0.5 * Math.max(0, -vueK); bc = 4.4 + 0.25 * borne(camV - 1.5, 0, 1.5) - 0.3 * Math.max(0, vueK) + 1.2 * Math.max(0, -vueK); tx = s.lib ? mel(tx, x, Math.min(1, 7 * dt)) : x * 0.88; tz = z; ty = 0; camera();
      loin(); if (s.lib) eau(); else { bords(); eau(); if (Math.cos(lacet) > 0) { mur(LB, 1); } else mur(0, -1); }
      ligneVerte(); if (!s.lib) { const av = Math.cos(lacet) > 0; cordes(); for (const f of av ? [LB - 5, 5] : [5, LB - 5]) if ((f - tz) * (av ? 1 : -1) > 0.5) fanions(f); if (av) { if (tz < 9) mur(0, -1); } else if (tz > LB - 9) mur(LB, 1); }
      else { arche(); if (tz < 12) { boite(-9, 9, 0, 0.3, -6, -0.1, amb("#B98B5C"), amb("#8C5E36"), amb("#8C5E36")); for (let i = -12; i < 13; i++) { const x = i * 0.7; if (i % 3 === 0) poly([[x, 0.31, -6], [x + 0.7, 0.31, -6], [x + 0.7, 0.31, -0.1], [x, 0.31, -0.1]], "rgba(255,220,170,.12)"); poly([[x - 0.025, 0.31, -6], [x + 0.025, 0.31, -6], [x + 0.025, 0.31, -0.1], [x - 0.025, 0.31, -0.1]], "rgba(50,25,20,.5)"); } if (SOIR) poly([[-9, 0.32, -0.22], [9, 0.32, -0.22], [9, 0.32, -0.1], [-9, 0.32, -0.1]], "rgba(255,196,120,.8)"); } }
      // Tout ce qui flotte, du plus loin au plus près.
      const tc = s.phase === "fiche" || s.phase === "marques" && !s.parti ? 0 : moment(s), Q = s.riv.map(r => { const p = rival(s, r, tc); return [zDe(p.L, p.d), () => concurrent(r, tc)]; }); Q.push([z, () => { if (!sousV) reperes(a); joueur(z); if (sousV) reperes(a); }]); if (s.lib) { s.bouees.forEach(b => Q.push([b.z, () => bouee(b)])); s.meduses.forEach(m => Q.push([m.z, () => meduse(m)])); }
      const sg = Math.cos(lacet) > 0 ? 1 : -1; Q.sort((p, q) => sg * (q[0] - p[0])); for (const q of Q) if (sg * (q[0] - tz) < 75 && sg * (q[0] - tz) > -4) q[1]();
      embruns(dt); if (!s.lib) for (const f of [5, LB - 5]) if (Math.abs(f - tz) < 3.4 && (f - tz) * sg <= 0.5 && Math.abs(sL) < 0.2) fanions(f);
      // Sous l'eau : un voile bleu, des rais de lumière et des bulles ; à l'air : neige ou vapeur.
      if (vueK > 0.03) { ctx.fillStyle = "rgba(10,70,150," + 0.26 * vueK + ")"; ctx.fillRect(0, 58, W, H - 58); ctx.fillStyle = "rgba(255,255,255," + 0.07 * vueK + ")"; for (let i = 0; i < 4; i++) { const X = 30 + i * 100 + 12 * Math.sin(tv * 0.8 + i); ctx.beginPath(); ctx.moveTo(X, 58); ctx.lineTo(X + 34, 58); ctx.lineTo(X - 30, H); ctx.lineTo(X - 100, H); ctx.fill(); } if (!calme) for (const f of flocons) { const Y1 = H - ((tv * (60 + f[2] * 40) + f[1]) % (H - 60)); ctx.strokeStyle = "rgba(255,255,255," + 0.6 * vueK + ")"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(f[0] + 4 * Math.sin(tv * 3 + f[3]), Y1, f[2] * 1.7, 0, 6.3); ctx.stroke(); } }
      else if (LI.neige && !calme) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const f of flocons) { ctx.beginPath(); ctx.arc((f[0] + 12 * Math.sin(tv + f[3]) + W) % W, 58 + (f[1] + tv * 26 * f[2]) % (H - 58), f[2], 0, 6.3); ctx.fill(); } }
      else if (LI.vapeur) for (let i = 0; i < 6; i++) { const u = ((calme ? 0.4 : tv * 0.12) + i / 6) % 1, X = 30 + i * 61, Y1 = 330 - u * 190; ctx.fillStyle = "rgba(255,255,255," + 0.13 * Math.sin(Math.PI * u) + ")"; ctx.beginPath(); ctx.ellipse(X + 14 * Math.sin(u * 5 + i), Y1, 34 + u * 26, 18 + u * 12, 0, 0, 6.3); ctx.fill(); }
      tableau();
      // Le bip : trois feux, puis le vert.
      if (s.phase === "marques" || tv - bipT < 0.7) { const v = s.parti || tv - bipT < 0.7; ctx.fillStyle = "rgba(38,7,109,.85)"; ctx.beginPath(); ctx.roundRect(126, 74, 108, 40, 20); ctx.fill(); for (let i = 0; i < 3; i++) { ctx.fillStyle = v ? "#5CF0A0" : s.tm > 0.35 * (i + 1) ? R : "rgba(255,251,242,.25)"; ctx.beginPath(); ctx.arc(150 + i * 30, 94, 10, 0, 6.3); ctx.fill(); } if (v && s.phase === "marques") texte(ctx, "BIP !", 180, 140, 30, C); }
      if (s.phase === "fiche") fiche();
      else if (!clos) {
        let t = ""; if (a.t === "bip") t = CONSIGNE.bip[s.parti ? 1 : 0]; else if (CONSIGNE[a.t]) t = CONSIGNE[a.t]; else if (s.phase === "nage") { const G0 = GESTES[nage(s)]; t = s.o2 < REG.o2Dur && G0[2] && !/dos|brasse/.test(nage(s)) ? (s.lib ? "Souffle court : ralentissez, ou abritez-vous" : G0[tactile ? 2 : 3] || G0[2]) : G0[tactile ? 0 : 1]; } else if (s.phase === "tasse") t = "On recrache et on repart";
        if (t) { const L = plier(t, 46), yb = H - 20 - (L.length - 1) * 16; ctx.fillStyle = s.o2 < REG.o2Dur && s.phase === "nage" ? "rgba(150,40,25,.88)" : "rgba(38,7,109,.8)"; ctx.beginPath(); ctx.roundRect(10, yb - 14, W - 20, 12 + L.length * 16, 13); ctx.fill(); L.forEach((x, i) => texte(ctx, x, 180, yb + i * 16, 12.5, C)); }
        if (s.t - s.msgT < 1.1 && s.msg) pastille(s.msg, 208 - (calme ? 0 : 6 * (s.t - s.msgT)), 15, s.msgC > 0 ? "rgba(30,120,80,.94)" : s.msgC < 0 ? "rgba(190,50,30,.94)" : "rgba(38,7,109,.86)", C);
        if (T.sprint && s.L === s.nages.length - 1 && LB - s.d < T.sprint && s.phase === "nage") pastille("Sprint : la cadence monte", 174, 12, Y, N);
        if (!s.lib && s.phase === "virage" && s.L < s.nages.length - 1 && s.nages[s.L + 1] !== s.nages[s.L]) pastille("Maintenant : " + NAGES[s.nages[s.L + 1]].nom, 174, 16, Y, N); if (s.phase === "coulee" && s.L && (s.nages[s.L - 1] !== s.nages[s.L])) pastille("Maintenant : " + NAGES[nage(s)].nom, 174, 16, Y, N);
      } else { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 176, 280, 100, 18); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? (s.place === 1 && T.k ? "Victoire !" : "Qualifié !") : s.arrivee ? "Éliminé" : "Hors délai", 180, 207, 27, s.reussi ? "#5CF0A0" : Y); texte(ctx, (s.arrivee ? rang(s.place) + ", " : "") + duree(s.tA) + (T.k ? "" : " pour " + duree(T.tq)), 180, 238, 16, C); const e = s.tA - s.cible; texte(ctx, s.arrivee ? (e <= 0 ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") : fait(s).toFixed(0) + " m nagés sur " + s.total, 180, 260, 12, P); }
    }
    const arret = boucle(dt => {
      if (!clos) {
        clavier(dt); pas(s, dt); const x = s.lib ? s.x : XJ, z = zDe(s.L, Math.min(LB, s.d));
        for (const e of s.evt.splice(0)) {
          if (e === "bip") { bipT = tv; vib("tic"); } else if (e === "faux" || e === "tasse") { vib("rate"); eclabousser(x, z, 10, 1); } else if (e === "coup" || e === "petit") { if (s.q >= 1) vib("tic"); eclabousser(x + (nage(s) === "crawl" ? (s.cote ? 0.5 : -0.5) * sens(s.L) : 0), z, e === "petit" ? 3 : s.q >= 1 ? 7 : 4, 0.8); } else if (e === "entre") { eclabousser(x, z, 26, 1.5); vib("coup"); } else if (e === "virage") { vib("coup"); eclabousser(x, z, 16, 1.2); } else if (e === "sort") eclabousser(x, z, 12, 1); else if (e === "ok") vib("ok"); else if (e === "arrivee") { vib(s.reussi ? "bravo" : "fin"); eclabousser(x, z, 20, 1.3); }
        }
        if (s.phase !== "fiche" && opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) {
          clos = true; const st = s.stats, e = s.tA - s.cible;
          const detail = !s.arrivee ? "Hors délai après " + Math.round(fait(s)) + " m sur " + s.total : (T.k ? rang(s.place) + " en " : "") + duree(s.tA) + ", " + (s.reussi ? virgule(-e, 1) + " s d'avance" : "à " + virgule(e, 1) + " s de la qualification") + ", " + pl(st.parfaits, "geste parfait", "gestes parfaits") + (s.penal ? ", " + virgule(s.penal, 1) + " s de pénalité" : "");
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: Object.assign({}, st) }); }, 1900);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.natation = {
    // « virages » compte aussi les relais et les bouées bien passés ; « pointe » est en centimètres par seconde.
    stats: [{ cle: "metres", nom: "Mètres nagés" }, { cle: "parfaits", nom: "Gestes parfaits" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "virages", nom: "Virages, relais et bouées réussis" }, { cle: "victoires", nom: "Courses gagnées" }, { cle: "pointe", nom: "Pointe de vitesse (cm/s)", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: { creer, pas, score, tour, attendu, appui, relache, monter: monter1, ligneIdeale, rival, REG, NAGES, COURSES, DUR },
  };
})();
