/* Le labyrinthe de la ZAC, version salle d'arcade (contrat : outils/arcade/CONTRAT.md). Création originale du site.
   Le jeton au logo de l'unité ramasse toutes les étiquettes d'une salle avant la fin du chrono : salle suivante, plus riche.
   Le cœur (sans dessin, simulable par Node : outils/arcade/labyrinthe-etalon.js) est séparé du dessin. */
(root => {
  /* ================= Le cœur ================= */
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], PAS = 1 / 120;          // haut, droite, bas, gauche
  const RA = { allure: 4.6, fige: 4, abri: 2, arret: 0.8, contact: 0.6, avance: 4, serie: 1.2, uv: 3.6, sablier: 8, glu: 6, vies: 5, viesMax: 6, porte: 1.6, frein: 0.55, colle: 0.6, relance: 3.5 };
  // Le barème, à multiplier par le coefficient du niveau. En jeu : étiquettes, étapes de la suite, germes éliminés, séries (850), et au prorata de la salle les neuf dixièmes des primes qui s'annoncent. Salle finie : la prime d'objectif
  // (le strict nécessaire donne 1 000), puis les primes nommées. Sans faute : 2 500 ; plus vite encore, un peu plus.
  const BAR = { etiq: 450, etape: 200, elim: 60, serie: 140, temps: 625, record: 200, propre: [400, 385, 370, 180, 0], traite: 180, menage: 120 }, PALIERS = [10, 20, 35, 50];
  const coef = n => 1 + n / 2;
  // Les germes : le pisteur suit la trace, l'embusqué vise devant, le vagabond erre, le sporulé dort puis sprinte,
  // le biofilm laisse une traînée qui colle, le résistant se remet très vite du bionettoyage.
  const TYPES = [
    { nom: "pisteur", flair: 9, zele: 0.85, v: 1 }, { nom: "embusqué", flair: 11, zele: 0.75, v: 1 }, { nom: "vagabond", flair: 5, zele: 0.9, v: 1 },
    { nom: "sporulé", flair: 6, zele: 0.9, v: 0.5 }, { nom: "biofilm", flair: 8, zele: 0.8, v: 0.72 }, { nom: "résistant", flair: 10, zele: 0.8, v: 1 }];
  // Les plans. # mur ; . étiquette ; espace : couloir nu ; D sas de départ ; x bouche d'aération (germe) ; o lingette ; u lampe UV ;
  // g tenue de rechange ; c sablier ; B badge ; S porte de sas (fermée sans badge) ; a, b passe-plats (par paires, le jeton seul y passe) ;
  // M monte-charge (change d'étage, le jeton seul) ; > < ^ v flux d'air (porte dans son sens, freine à contresens), avec étiquette.
  const PLANS = {
    vestiaire: { sol: [["#F4EEE2", "#EBE3D3"]], e: [[
      "#########",
      "#x      #",
      "#.##.##.#",
      "#.......#",
      "#.#.#.#.#",
      "#o......#",
      "#.##.##.#",
      "#   D   #",
      "#########"]] },
    sas: { sol: [["#E6EEF2", "#DCE6EC"]], e: [[
      "###########",
      "#....#....#",
      "#.##.#.##.#",
      "#.........#",
      "###S###S###",
      "#x.......x#",
      "#.##.#.##.#",
      "#o...B...u#",
      "#.##.#.##.#",
      "#    D    #",
      "###########"]] },
    paillasses: { sol: [["#EEF2F7", "#E3EAF1"]], e: [[
      "#############",
      "#x.........x#",
      "#.##.###.##.#",
      "#.##.###.##.#",
      "#o.........u#",
      "#.##.#.#.##.#",
      "#....#.#....#",
      "#.##.....##.#",
      "#.##.###.##.#",
      "#.....c.....#",
      "#.###.#.###.#",
      "#.....D.....#",
      "#############"]] },
    preparation: { sol: [["#EEF2F7", "#E3EAF1"]], e: [[
      "###############",
      "#x.....x.....x#",
      "#.##.###.##.#.#",
      "#.##.###.##.#.#",
      "#o..........#.#",
      "#.#.##.##.#...#",
      "#.#.##.##.#.#.#",
      "#......u......#",
      "#.###.#.#.###.#",
      "#.....#.#....o#",
      "#.#.#.....#.#.#",
      "#.#.###c###.#.#",
      "#.............#",
      "#.##.#.##.#.#.#",
      "#.##.#.##.#.#.#",
      "#......D......#",
      "#...#######...#",
      "###############"]] },
    flux: { sol: [["#EAF4F6", "#DDEDF1"]], e: [[
      "###############",
      "#x.....o.....x#",
      "#.####.#.####.#",
      "#>>>>>.#.<<<<<#",
      "#.####.#.####.#",
      "#......u......#",
      "#.##.#####.##.#",
      "#.##.......##.#",
      "#....##x##....#",
      "#.##.##.##.##.#",
      "#.##.......##.#",
      "#.##.#####.##.#",
      "#^.....D.....^#",
      "#^####.#.####^#",
      "#<<<<<...>>>>>#",
      "###############"]] },
    passeplats: { sol: [["#F1ECF8", "#E7E0F3"]], e: [[
      "###############",
      "#x...........x#",
      "#.##.##b##.##.#",
      "#.##.#####.##.#",
      "#....#####....#",
      "#.##.a###a.##.#",
      "#.##.#####.##.#",
      "#.............#",
      "#.#.##.#.##.#.#",
      "#.#.##.#.##.#.#",
      "#o.....#.....u#",
      "#.##.#.#.#.##.#",
      "#.##.#...#.##.#",
      "#....##b##....#",
      "#.##.#####.##.#",
      "#......D......#",
      "###############"]] },
    panne: { sol: [["#E9E6F2", "#DEDAEC"]], e: [[
      "###############",
      "#x.....#.....x#",
      "#.###.....###.#",
      "#.#...###...#.#",
      "#...#.....#...#",
      "#.#.#.###.#.#.#",
      "#.#....o....#.#",
      "#.###.###.###.#",
      "#.............#",
      "#.###.###.###.#",
      "#.#....g....#.#",
      "#.#.#.###.#.#.#",
      "#...#.....#...#",
      "#.#...#D#...#.#",
      "#.###.###.###.#",
      "#......u......#",
      "###############"]] },
    etages: { sol: [["#EEF2F7", "#E3EAF1"], ["#F4EEE2", "#EBE3D3"]], e: [[
      "#############",
      "#x.........x#",
      "#.####M####.#",
      "#.....#.....#",
      "#.###.#.###.#",
      "#.#.......#.#",
      "#...##.##...#",
      "#.#.##o##.#.#",
      "#.#.......#.#",
      "#.###.#.###.#",
      "#.....#.....#",
      "#.####M####.#",
      "#     D     #",
      "#############"], [
      "#############",
      "#           #",
      "#.##.#M#.##.#",
      "#.##.###.##.#",
      "#x         x#",
      "#.#.#####.#.#",
      "#.#.......#.#",
      "#...##u##...#",
      "#.#.......#.#",
      "#.#.#####.#.#",
      "#.....c.....#",
      "#.####M####.#",
      "#           #",
      "#############"]] },
    alerte: { sol: [["#F6ECEF", "#EFE0E6"]], e: [[
      "###############",
      "#x.....x.....x#",
      "#.##.##.##.##.#",
      "#.##.##.##.##.#",
      "#o...........g#",
      "#.#.###S###.#.#",
      "#.#.#.....#.#.#",
      "#.#.#.#u#.#.#.#",
      "#.#.#.....#.#.#",
      "#.#.#######.#.#",
      "#>>>>>>.<<<<<<#",
      "#.##.##.##.##.#",
      "#.a#.......#a.#",
      "#.##.#####.##.#",
      "#......B......#",
      "#.###.#D#.###.#",
      "#......c......#",
      "###############"]] },
  };
  // Après les étiquettes, la suite : une ou deux étapes de plus, avec du temps en plus. Chaque sorte est apprise seule, puis combinée.
  // flacons : l'un après l'autre ; ordre : tous visibles, à prendre dans l'ordre des numéros ; elim : germes à éliminer, les lingettes reviennent (pts) ; colis : à rapporter un par un au sas.
  // courant : disjoncteurs à réenclencher, dès le début ; chacun agrandit la lumière. pts : [colonne, rangée, étage]. tb : temps d'une salle sans faute, temps qui ne donne plus rien ;
  // ser, eli : plus longue série et germes éliminés d'un passage sans faute.
  const NIVEAUX = [
    { plan: "vestiaire", titre: "Le vestiaire", court: "le vestiaire", objectif: "Ramasser les étiquettes, puis quatre flacons témoins", duree: 85, vg: 1.3, nez: 0.25, germes: [[2]], suite: [{ k: "flacons", plus: 35, pts: [[7, 1], [1, 7], [7, 5], [1, 1]] }], tb: [28, 72], ser: 16, eli: 1 },
    { plan: "sas", titre: "Le sas à badge", court: "le sas à badge", objectif: "Badge, étiquettes derrière le sas, puis cinq flacons", nouveau: "Un sas à badge : trouvez le badge pour l'ouvrir", duree: 105, vg: 1.5, nez: 0.3, germes: [[2]], suite: [{ k: "flacons", plus: 45, pts: [[1, 1], [9, 9], [9, 1], [1, 9], [5, 3]] }], tb: [32, 90], ser: 21, eli: 1 },
    { plan: "paillasses", titre: "La salle de préparation", court: "la salle de préparation", objectif: "Ramasser les étiquettes, puis éliminer deux germes", nouveau: "L'embusqué vous coupe la route ; des germes à éliminer", duree: 115, vg: 1.4, nez: 0.25, germes: [[0, 1]], suite: [{ k: "elim", nb: 2, plus: 50, pts: [[6, 9], [1, 6], [11, 6], [6, 4]] }], tb: [40, 98], ser: 32, eli: 5 },
    { plan: "flux", titre: "Le couloir à flux d'air", court: "le couloir à flux", objectif: "Ramasser les étiquettes, puis cinq flacons dans l'ordre", nouveau: "Des flux d'air, et des flacons à prendre dans l'ordre", duree: 135, vg: 1.6, nez: 0.25, germes: [[0, 2]], suite: [{ k: "ordre", plus: 50, pts: [[7, 5], [13, 5], [13, 10], [7, 10], [1, 10]] }], tb: [57, 125], ser: 42, eli: 2 },
    { plan: "passeplats", titre: "Les passe-plats", court: "les passe-plats", objectif: "Étiquettes, deux germes à éliminer, puis six flacons", nouveau: "Des passe-plats, et un germe sporulé qui sprinte", duree: 145, vg: 1.7, nez: 0.35, germes: [[1, 3]], suite: [{ k: "elim", nb: 2, plus: 40, pts: [[7, 7], [1, 13], [13, 13], [7, 1]] }, { k: "ordre", plus: 50, pts: [[7, 12], [13, 10], [13, 7], [7, 7], [1, 7], [1, 10]] }], tb: [62, 142], ser: 48, eli: 4 },
    { plan: "panne", titre: "La panne de courant", court: "la panne de courant", objectif: "Étiquettes et quatre disjoncteurs, puis six flacons", nouveau: "Panne de courant : quatre disjoncteurs à réenclencher", duree: 140, vg: 2.1, nez: 0.4, germes: [[0, 3]], noir: true, courant: [[1, 1], [13, 1], [1, 15], [13, 15]], suite: [{ k: "ordre", plus: 55, pts: [[7, 8], [13, 8], [13, 14], [4, 15], [1, 14], [1, 8]] }], tb: [58, 125], ser: 58, eli: 2 },
    { plan: "etages", titre: "Les deux étages", court: "les deux étages", objectif: "Vider les deux étages, deux germes, puis cinq flacons", nouveau: "Deux étages, un monte-charge, un biofilm qui colle", duree: 130, vg: 2.7, nez: 0.6, germes: [[0, 4], [1, 2]], suite: [{ k: "elim", nb: 2, plus: 40, pts: [[6, 5], [6, 6, 1], [1, 10], [11, 9, 1]] }, { k: "ordre", plus: 45, pts: [[1, 3], [11, 3], [11, 4, 1], [6, 6, 1], [1, 10, 1]] }], tb: [104, 185], ser: 44, eli: 5 },
    { plan: "alerte", titre: "La ZAC en alerte", court: "la ZAC en alerte", objectif: "Badge, étiquettes, deux germes, puis trois colis au sas", nouveau: "Alerte : un germe résistant, et des colis à rapporter", duree: 120, vg: 2.7, nez: 0.6, germes: [[0, 1, 3, 5]], suite: [{ k: "elim", nb: 2, plus: 35, pts: [[7, 4], [1, 14], [13, 14], [7, 12]] }, { k: "colis", plus: 50, pts: [[1, 14], [13, 14], [7, 12]] }], tb: [86, 170], ser: 44, eli: 5 },
  ];
  // Les gardes reprennent les salles 4 à 8, et la grande salle de préparation, gardée pour elles.
  const GRANDE = { plan: "preparation", court: "la grande préparation", objectif: "Étiquettes, sept flacons dans l'ordre, trois colis", duree: 125, germes: [[0, 1, 2]], suite: [{ k: "ordre", plus: 34, pts: [[1, 1], [5, 1], [9, 4], [13, 7], [7, 7], [1, 7], [1, 12]] }, { k: "colis", plus: 40, pts: [[1, 13], [13, 13], [7, 7]] }], tb: [96, 180], ser: 55, eli: 4 };
  const RENFORTS = [4, 5, 3, 1, 2, 0];
  // Au-delà des huit salles dessinées : les gardes. Les mêmes salles reviennent, avec un germe de plus, plus vifs,
  // un bionettoyage plus bref, et la lumière coupée une garde sur trois.
  function def(n) {
    n = Math.max(0, Math.floor(n) || 0);
    if (n < NIVEAUX.length) return Object.assign({ fige: RA.fige, nez: 1 }, NIVEAUX[n]);
    const k = n - NIVEAUX.length, b = k % 6 ? NIVEAUX[2 + k % 6] : GRANDE, tour = 2 + Math.floor(k / 6), noir = !!b.noir || k % 3 === 2;
    const germes = b.germes.map((l, e) => (e === k % b.germes.length && l.length < 5 ? l.concat(RENFORTS[k % 6]) : l.slice()));
    return { plan: b.plan, titre: ("Garde " + tour + " : " + b.court).slice(0, 34), court: b.court, objectif: b.objectif, duree: Math.max(70, b.duree - 5 * k), suite: b.suite, courant: b.courant, tb: b.tb, ser: b.ser, eli: b.eli,
      nouveau: k === 0 ? "Les gardes : germes plus vifs, bionettoyage plus bref" : noir && !b.noir ? "Lumière coupée dans " + b.court : k % 6 === 0 ? "Nouvelle garde : un cran plus vite" : undefined,
      vg: Math.min(5.4, 3.1 + 0.3 * k), fige: Math.max(2.4, 3.8 - 0.15 * k), germes, noir, nez: 1 };
  }
  const pos = e => (e.d < 0 ? [e.c, e.r] : [e.c + DIRS[e.d][0] * e.p, e.r + DIRS[e.d][1] * e.p]);
  const ind = (s, e) => e.e * s.NK + e.c + e.r * s.NC;
  const pOuvert = (s, i) => { const k = s.grille[i]; return k === 1 || k > 2 || (k === 2 && s.badge); };   // le jeton
  const gOuvert = (s, i) => { const k = s.grille[i]; return k === 1 || (k === 2 && s.badge); };          // les germes
  const evt = (s, o) => { s.evts.push(o); if (s.evts.length > 40) s.evts.shift(); };
  function creer(n, vies, graine) {
    const D = def(n), P = PLANS[D.plan], NE = P.e.length, NR = P.e[0].length, NC = P.e[0][0].length, NK = NC * NR, NT = NE * NK;
    let a = graine || 20270106 + n * 7919;
    const hasard = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const s = { n: Math.max(0, Math.floor(n) || 0), D, P, NE, NC, NR, NK, NT, off: [-NC, 1, NC, -1], t: 0, acc: 0, duree: D.duree, duree0: D.duree, hasard,
      grille: new Uint8Array(NT), flux: new Int8Array(NT).fill(-1), objets: new Uint8Array(NT), glu: new Float32Array(NT), tp: new Int32Array(NT).fill(-1),
      bouches: [], badge: false, aBadge: false, reste: 0, total: 0, etiq: 0, prises: 0, elimines: 0, bonus: 0, serie: 0, serieMax: 0, tRam: -9,
      num: new Uint8Array(NT), phase: -1, nP: 0, fP: 0, suivant: 1, colis: -1, porte: false, relance: 0, courant: 0, allumes: 0, etapes: 0, faites: 0, elimP: 0, pts: 0, vu: 0, paye: { etiq: 0, etape: 0, elim: 0, serie: 0 }, paliers: 0, primes: null,
      vies: Math.max(1, Math.min(RA.viesMax, vies || RA.vies)) + (n < 6 ? 2 : 0), viesD: RA.vies + (n < 6 ? 2 : 0), fige: 0,   // deux tenues de plus jusqu'à la salle 6, pour qui débute
      abri: 0, arret: 0, fini: false, reussi: false, cause: "", evts: [], germes: [] };
    const paires = {}, FL = { "^": 0, ">": 1, "v": 2, "<": 3 }, OBJ = { ".": 1, o: 2, u: 3, g: 4, c: 5, B: 6 };
    let dep = null;
    P.e.forEach((rangs, e) => rangs.forEach((rang, r) => {
      for (let c = 0; c < NC; c++) {
        const k = rang[c], i = e * NK + c + r * NC;
        if (k === "#" || k === undefined) continue;
        s.grille[i] = k === "S" ? 2 : k === "a" || k === "b" ? 3 : k === "M" ? 4 : 1;
        if (k in FL) { s.flux[i] = FL[k]; s.objets[i] = 1; }
        if (k in OBJ) s.objets[i] = OBJ[k];
        if (s.objets[i] === 1) s.reste++;
        if (k === "B") s.aBadge = true;
        if (k === "a" || k === "b") (paires[k] = paires[k] || []).push(i);
        if (k === "M") s.tp[i] = (i + NK) % NT;
        if (k === "x") s.bouches.push({ e, c, r });
        if (k === "D") dep = { e, c, r };
      }
    }));
    for (const k in paires) if (paires[k].length === 2) { s.tp[paires[k][0]] = paires[k][1]; s.tp[paires[k][1]] = paires[k][0]; }
    s.total = s.reste; s.dep = dep || { e: 0, c: 1, r: 1 };
    for (const [c, r, e] of D.courant || []) { const i = (e || 0) * NK + c + r * NC; if (s.objets[i] === 1) { s.reste--; s.total--; } s.objets[i] = 8; s.courant++; }
    s.etapes = s.courant + (D.suite || []).reduce((a, q) => a + (q.nb || q.pts.length), 0); s.pal = PALIERS.filter(v => v <= Math.max(10, 1.3 * (D.ser || 35)));
    s.j = { e: s.dep.e, c: s.dep.c, r: s.dep.r, d: -1, p: 0, veut: -1, vu: 2 };
    let rang = 0;
    D.germes.forEach((liste, e) => { const B = s.bouches.filter(o => o.e === e); liste.forEach((type, q) => { const o = B[q % B.length]; if (o) s.germes.push({ type, e, c: o.c, r: o.r, o, d: -1, p: 0, attente: 1 + rang++ * 1.3, fige: 0, mode: 0, tm: 0 }); }); });
    flairer(s);
    return s;
  }
  // Distance en cases, pour un germe, depuis une case vers toutes celles de son étage.
  function dist(s, i0) {
    const d = new Int16Array(s.NT).fill(999), f = [i0];
    d[i0] = 0;
    for (let q = 0; q < f.length; q++) { const k = f[q]; for (let o = 0; o < 4; o++) { const n = k + s.off[o]; if (n >= 0 && n < s.NT && d[n] === 999 && gOuvert(s, n)) { d[n] = d[k] + 1; f.push(n); } } }
    return d;
  }
  // Ce que les germes peuvent sentir : la trace du jeton, et la case qu'il vise quelques pas plus loin.
  function flairer(s) {
    const j = s.j, i0 = ind(s, j); let i = i0;
    s.piste = dist(s, i0);
    if (j.d >= 0) for (let q = 0; q < RA.avance; q++) { const x = i + s.off[j.d]; if (!gOuvert(s, x)) break; i = x; }
    s.devant = i === i0 ? s.piste : dist(s, i);
  }
  // Le flux d'air : il porte dans son sens, freine à contresens, ne change rien de travers.
  function vent(s, i, d) { let f = s.flux[i]; if (f < 0) f = s.flux[i + s.off[d]]; return f < 0 ? 1 : f === d ? RA.porte : f === (d + 2) % 4 ? RA.frein : 1; }
  function renvoi(g, attente) { g.c = g.o.c; g.r = g.o.r; g.d = -1; g.p = 0; g.attente = attente; g.fige = 0; g.mode = 0; g.tm = 0; }
  // Le barème de chaque sorte de gain (s.pts, sans arrondi) : ce qui est dû moins ce qui est déjà inscrit. Rend ce que vient de gagner le score affiché.
  const verse = (s, quoi, part) => { const v = BAR[quoi] * Math.min(1, part) * coef(s.n) - s.paye[quoi]; s.paye[quoi] += v; s.pts += v; return verser(s); };
  // Le score affiché et rendu (s.vu), à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : à chaque geste utile, il rejoint les neuf dixièmes de ce que vaut
  // déjà la salle, objectif, temps et propreté compris ; la fin paie le reste. Il ne redescend jamais, même salle manquée.
  const PART = 0.9;
  function verser(s) { const d = Math.floor(s.fini ? total(s) : PART * enVue(s)) - s.vu; if (d <= 0) return 0; s.vu += d; return d; }
  // Ce que la fin paie vraiment : chaque prime garde sa part de ce qui restait à verser. « En jeu », les lignes et le score rendu font une seule somme.
  function solder(s) { const L = s.primes, tot = L.reduce((a, q) => a + q[1], 0), du = verser(s); s.dues = L.map(q => q.slice()); let r = du; L.forEach((q, i) => { const v = i === L.length - 1 ? r : Math.min(r, Math.round(du * q[1] / (tot || 1))); q[1] = v; r -= v; }); s.primes = L.filter(q => q[1] > 0); }
  function eliminer(s, g, comment) {
    const p = pos(g), ph = (s.D.suite || [])[s.phase]; renvoi(g, 3); s.elimines++; let v = verse(s, "elim", s.elimines / (s.D.eli || 5)); if (s.elimines > (s.D.eli || 5) && s.elimines <= (s.D.eli || 5) + 5) { s.pts += 10; v = verser(s); }
    const but = ph && ph.k === "elim"; if (but) v += etape(s); evt(s, { k: "elim", e: g.e, x: p[0], y: p[1], par: comment, pts: v }); if (but) avance(s);
  }
  const etape = s => { s.faites++; return verse(s, "etape", s.faites / s.etapes); };
  const caseDe = (s, q) => (q[2] || 0) * s.NK + q[0] + q[1] * s.NC;
  // La suite : la phase commence, ses objets se posent, le chrono s'allonge.
  function phase(s) {
    const L = s.D.suite || []; s.phase++; const q = L[s.phase];
    if (!q) { s.fini = true; s.reussi = true; s.cause = "lot"; s.primes = primes(s); solder(s); evt(s, { k: "lot" }); return; }
    s.nP = q.nb || q.pts.length; s.fP = 0; s.duree += q.plus; s.duree0 = s.duree - s.t; s.relance = 0; const rendue = s.phase === 0 && s.vies < s.viesD; if (rendue) s.vies++; evt(s, { k: "suite", quoi: q.k, nb: s.nP, plus: q.plus, rendue });
    if (q.k === "ordre") { s.suivant = 1; q.pts.forEach((x, i) => { const k = caseDe(s, x); s.objets[k] = 7; s.num[k] = i + 1; }); } else if (q.k !== "elim") poser(s);
    ici(s);
  }
  function poser(s) { const q = s.D.suite[s.phase], k = caseDe(s, q.pts[s.fP]); s.objets[k] = q.k === "colis" ? 9 : 7; s.num[k] = 0; s.colis = k; }
  function avance(s) { const q = s.D.suite[s.phase]; s.fP++; if (s.fP >= s.nP) phase(s); else if (q.k === "flacons" || q.k === "colis") { poser(s); ici(s); } }
  const ici = s => { if (!s.fini && s.j.p === 0) ramasser(s); };                       // l'objet vient de se poser sous le jeton
  function ramasser(s) {
    const i = ind(s, s.j), o = s.objets[i];
    if (s.porte && i === s.dep.e * s.NK + s.dep.c + s.dep.r * s.NC) { s.porte = false; evt(s, { k: "livre", pts: etape(s) }); avance(s); return; }
    if (!o || o === 7 && s.num[i] && s.num[i] !== s.suivant) return;
    s.objets[i] = 0;
    if (o === 1) {
      s.etiq++; s.serie = s.t - s.tRam < RA.serie ? s.serie + 1 : 1; s.tRam = s.t; if (s.serie > s.serieMax) s.serieMax = s.serie;
      const v = verse(s, "etiq", s.etiq / s.total); evt(s, { k: "etiq", pts: v }); if (s.serie === s.pal[s.paliers]) { s.paliers++; evt(s, { k: "serie", nb: s.serie, pts: verse(s, "serie", s.paliers / s.pal.length) }); }
      if (--s.reste === 0 && s.allumes === s.courant) phase(s);
      return;
    }
    if (o === 7) { s.suivant++; evt(s, { k: "flacon", nb: s.num[i] || s.fP + 1, pts: etape(s) }); avance(s); return; }
    if (o === 8) { s.allumes++; evt(s, { k: "courant", nb: s.allumes, pts: etape(s) }); if (s.reste === 0 && s.allumes === s.courant) phase(s); return; }
    if (o === 9) { s.porte = true; evt(s, { k: "colis" }); return; }
    s.bonus++;
    if (o === 2) { s.fige = s.D.fige + (s.phase >= 0 && s.D.suite[s.phase].k === "elim" ? 1.5 : 0); for (const g of s.germes) if (g.attente <= 0) g.fige = s.fige * (g.type === 5 ? 0.4 : 1); evt(s, { k: "lingette" }); }
    else if (o === 3) { const p = pos(s.j); evt(s, { k: "uv" }); for (const g of s.germes) { if (g.attente > 0 || g.e !== s.j.e) continue; const q = pos(g); if (Math.hypot(q[0] - p[0], q[1] - p[1]) <= RA.uv) eliminer(s, g, "uv"); } }
    else if (o === 4) { if (s.vies < s.viesD + 1) s.vies++; evt(s, { k: "tenue" }); }
    else if (o === 5) { s.duree += RA.sablier; evt(s, { k: "sablier" }); }
    else if (o === 6) { s.badge = true; s.bonus--; evt(s, { k: "badge" }); flairer(s); }
  }
  // Le jeton : le virage demandé (veut) est gardé en mémoire jusqu'à la première case où il devient possible.
  function joueur(s, dt) {
    const j = s.j, va = d => d >= 0 && pOuvert(s, ind(s, j) + s.off[d]);
    const choix = () => { const d = va(j.veut) ? j.veut : va(j.d) ? j.d : -1; if (d !== j.d) { j.d = d; if (d >= 0) j.vu = d; flairer(s); } };
    if (j.d >= 0 && j.p > 0 && j.veut === (j.d + 2) % 4) { j.c += DIRS[j.d][0]; j.r += DIRS[j.d][1]; j.p = 1 - j.p; j.d = j.vu = j.veut; flairer(s); }   // demi-tour immédiat
    if (j.p === 0) choix();
    if (j.d < 0) return;
    const i = ind(s, j);
    j.p += RA.allure * dt * vent(s, i, j.d) * (s.glu[i] > s.t ? RA.colle : 1);
    if (j.p < 1) return;
    const reste = j.p - 1;
    j.c += DIRS[j.d][0]; j.r += DIRS[j.d][1]; j.p = 0;
    ramasser(s);
    if (s.fini) return;
    const ici = ind(s, j), t = s.tp[ici];
    if (t >= 0) {                                                          // passe-plat ou monte-charge : le jeton ressort de l'autre côté
      const e0 = j.e, k = t % s.NK;
      j.e = (t - k) / s.NK; j.c = k % s.NC; j.r = (k - j.c) / s.NC;
      evt(s, { k: e0 === j.e ? "passe" : "etage", de: ici, a: t });
      if (e0 !== j.e) s.arret = 0.35;
      s.abri = Math.max(s.abri, 0.7);
    }
    const avant = j.d; choix(); if (j.d === avant) flairer(s);
    if (j.d >= 0 && s.arret <= 0) j.p = reste;
  }
  // Un germe ne fait jamais demi-tour de lui-même. À chaque case, s'il sent le jeton et ne se trompe pas, il prend le plus court ; sinon il erre.
  function choisir(s, g) {
    const dos = g.d < 0 ? -1 : (g.d + 2) % 4, k = ind(s, g), opts = [];
    for (let d = 0; d < 4; d++) if (d !== dos && gOuvert(s, k + s.off[d])) opts.push(d);
    if (!opts.length) { g.d = dos >= 0 && gOuvert(s, k + s.off[dos]) ? dos : -1; return; }
    let d = opts[Math.floor(s.hasard() * opts.length)];
    const T = TYPES[g.type], suit = g.mode === 1 || s.hasard() < T.zele;
    if (g.e === s.j.e && suit && s.abri <= 0 && s.piste[k] <= T.flair * s.D.nez) { const carte = g.type === 1 || g.type === 5 ? s.devant : s.piste; let m = 1e9; for (const o of opts) { const v = carte[k + s.off[o]]; if (v < m) { m = v; d = o; } } }
    g.d = d;
  }
  function avancer(s, g, dt) {
    const T = TYPES[g.type]; let v = s.D.vg * T.v;
    if (g.type === 3) {                                                    // le sporulé : lent, puis un sprint, puis la fatigue
      g.tm -= dt;
      if (g.mode === 0) { if (g.e === s.j.e && s.abri <= 0 && s.piste[ind(s, g)] <= T.flair * s.D.nez) { g.mode = 1; g.tm = 2.6; evt(s, { k: "sprint" }); } }
      else if (g.tm <= 0) { g.mode = g.mode === 1 ? 2 : 0; g.tm = 3; }
      v *= [1, 2.8, 0.5][g.mode];
    }
    if (g.d < 0) choisir(s, g);
    if (g.d < 0) return;
    const i = ind(s, g);
    g.p += v * vent(s, i, g.d) * dt;
    if (g.p >= 1) { if (g.type === 4) s.glu[i] = s.t + RA.glu; g.c += DIRS[g.d][0]; g.r += DIRS[g.d][1]; g.p -= 1; choisir(s, g); if (g.d < 0) g.p = 0; }
  }
  // Contamination : une tenue stérile en moins, tout le monde repart de sa place.
  function contaminer(s) {
    const j = s.j, pj = pos(j);
    s.prises++; s.vies--; s.serie = 0; if (s.porte) { s.porte = false; s.objets[s.colis] = 9; }
    evt(s, { k: "prise", e: j.e, x: pj[0], y: pj[1] });
    if (s.vies <= 0) { s.fini = true; s.reussi = false; s.cause = "tenues"; return; }
    s.germes.forEach((x, q) => renvoi(x, 1 + q * 1.2));
    j.e = s.dep.e; j.c = s.dep.c; j.r = s.dep.r; j.d = j.veut = -1; j.p = 0; j.vu = 2;
    s.fige = 0; s.arret = RA.arret; s.abri = RA.arret + RA.abri;
    flairer(s);
  }
  function unPas(s) {
    const dt = PAS, j = s.j;
    s.t += dt;
    if (s.t >= s.duree) { s.fini = true; s.reussi = false; s.cause = "temps"; evt(s, { k: "temps" }); return; }
    if (s.fige > 0) s.fige -= dt;
    if (s.abri > 0) s.abri -= dt;
    if (s.arret > 0) s.arret -= dt; else joueur(s, dt);
    if (s.fini) return;
    const ph = s.phase >= 0 && s.D.suite[s.phase];                         // des germes à éliminer : une lingette revient dès qu'il n'y a plus rien pour les figer
    if (ph && ph.k === "elim") { if (s.fige > 0 || ph.pts.some(q => s.objets[caseDe(s, q)] === 2)) s.relance = 1; else if ((s.relance -= dt) <= 0) { const d = s.piste, q = ph.pts.map(x => caseDe(s, x)).filter(k => Math.floor(k / s.NK) === j.e && !s.objets[k] && d[k] > 2).sort((a, b) => d[a] - d[b])[0]; if (q !== undefined) { s.objets[q] = 2; s.relance = RA.relance; evt(s, { k: "renfort" }); } } }
    const pj = pos(j);
    for (const g of s.germes) {
      if (g.attente > 0) {                                                 // encore dans sa bouche d'aération : inoffensif
        g.attente -= dt;
        if (g.attente <= 0 && g.e === j.e && Math.abs(g.c - pj[0]) + Math.abs(g.r - pj[1]) < 2.5) g.attente = 0.3;   // il ne sort pas sous le jeton
        continue;
      }
      if (g.fige > 0) g.fige -= dt; else avancer(s, g, dt);
      if (g.e !== j.e) continue;
      const pg = pos(g);
      if (Math.abs(pg[0] - pj[0]) + Math.abs(pg[1] - pj[1]) >= RA.contact) continue;
      if (g.fige > 0) { eliminer(s, g, "lingette"); if (s.fini) return; continue; }            // germe figé : un coup de lingette, il est éliminé
      if (s.abri > 0) continue;
      contaminer(s);
      break;
    }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // La fin de la salle : la prime d'objectif, toujours la même pour un niveau, puis ce qui distingue un beau passage. Une petite erreur ne coûte pas l'or.
  function primes(s) {
    const D = s.D, c = coef(s.n), tb = D.tb, u = (s.t - tb[0]) / (tb[1] - tb[0]), h = v => v * c;
    return [["Prime d'objectif", h(1000 - BAR.etiq - BAR.etape)], ["Temps gagné", h(u < 0 ? BAR.temps + Math.min(BAR.record, -u * BAR.record * 2) : BAR.temps * Math.max(0, 1 - u))],
      [s.prises ? pl(s.prises, "contamination", "contaminations") : "Sans contamination", h(BAR.propre[Math.min(s.prises, BAR.propre.length - 1)])], ["Germes éliminés", h(BAR.menage * Math.min(1, s.elimines / D.eli))], ["Plus longue série, " + s.serieMax, h(BAR.traite * Math.min(1, s.serieMax / D.ser))]].filter(q => q[1] > 0);
  }
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  // Les points de la salle en cours, puis, une fois finie, avec ses primes.
  const enCours = s => s.vu - (s.primes || []).reduce((a, q) => a + q[1], 0);
  // Où en est la partie, pour les étoiles du bandeau : les points acquis, plus la part déjà méritée des primes si l'on continue au même rythme. À l'arrivée, c'est le score.
  function enVue(s) {
    if (s.primes || s.fini) return score(s);
    const tb = s.D.tb, tm = (tb[0] + tb[1]) / 2; if (s.etiq < s.total || s.vuF !== s.faites) { s.vuF = s.faites; s.vuT = s.t; }   // l'étape en cours avance avec le temps passé à la faire, sans jamais la finir seule
    const e = s.etapes ? Math.min(1, (s.faites + (s.etiq < s.total ? 0 : 0.85 * Math.min(1, (s.t - s.vuT) * s.etapes / (0.3 * tm)))) / s.etapes) : 1, p = s.etapes ? 0.5 * s.etiq / s.total + 0.5 * e : s.etiq / s.total;
    return s.pts + p * primes({ n: s.n, D: s.D, t: s.t + 0.6 * (1 - p) * tm, prises: s.prises, elimines: s.elimines, serieMax: s.serieMax }).reduce((a, q) => a + q[1], 0);
  }
  const total = s => Math.min(3000 * coef(s.n), s.pts + (s.primes || []).reduce((a, q) => a + q[1], 0)), score = s => s.vu;
  // Ce que le jeton doit viser maintenant : étiquette, badge, disjoncteur, le bon flacon, le colis, ou le sas quand il le porte.
  const vise = (s, i) => { const o = s.objets[i]; return o === 1 || o === 6 || o === 8 || o === 9 || o === 7 && (!s.num[i] || s.num[i] === s.suivant) || s.porte && i === s.dep.e * s.NK + s.dep.c + s.dep.r * s.NC || (o === 2 || o === 3) && s.phase >= 0 && s.D.suite[s.phase] && s.D.suite[s.phase].k === "elim" && s.fige <= 0; };
  // Pour les bancs : la direction du plus court chemin du jeton vers l'étiquette (ou le badge) la plus proche, passe-plats compris.
  function cap(s) {
    const j = s.j, enRoute = j.d >= 0 && j.p > 0; let i0 = ind(s, j) + (enRoute ? s.off[j.d] : 0);
    if (enRoute && vise(s, i0)) return j.d;   // l'étiquette est juste devant : on y va
    if (enRoute && s.tp[i0] >= 0) i0 = s.tp[i0];
    const vu = new Int8Array(s.NT).fill(-1), f = []; vu[i0] = 9;
    const suite = (k, d0) => { for (let d = 0; d < 4; d++) { let n = k + s.off[d]; if (n < 0 || n >= s.NT || !pOuvert(s, n)) continue; const o = vise(s, n); if (s.tp[n] >= 0) n = s.tp[n]; if (vu[n] >= 0) continue; vu[n] = d0 < 0 ? d : d0; if (o) return vu[n]; f.push(n); } return -1; };
    let r = suite(i0, -1);
    for (let q = 0; r < 0 && q < f.length; q++) r = suite(f[q], vu[f[q]]);
    return r;
  }
  // D'une salle à la suivante : on se rhabille. Le jeu de tenues est complété ; une tenue de rechange en plus se garde.
  const tenues = s => Math.max(RA.vies, Math.min(RA.viesMax, s.vies - s.viesD + RA.vies));
  const coeur = { tenues, enCours, enVue, vise, contaminer, BAR, coef, primes, caseDe, RA, TYPES, PLANS, NIVEAUX, DIRS, def, creer, pas, score, dist, pos, ind, pOuvert, gOuvert, cap, vent };
  if (typeof module !== "undefined" && module.exports) { module.exports = coeur; if (!root.PharmacoSocle) return; }

  /* ================= Dessin et commandes (navigateur seulement) ================= */
  const { N, C, Y, O, P, V, G, R, B, W, vib, monter, trait, texte, boucle } = root.PharmacoSocle, H = 480, HB = 44, HM = 7, ECH = 2;
  const LOGO = "data:image/webp;base64,UklGRoILAABXRUJQVlA4IHYLAAAQMACdASpYAFgAPk0cjEQioaEZWw6oKATEtgBbQhDjl+E83Kv/1v8N8gsZLr+/Ufcr8Ff0g91XmAfrH0kfMB+236q+7L/pf1d91n03fIB/Rv8r1k3oHfsB6bXsf/uN+7XtZZpv/Ru0v+y+HPiV8pe4fLfiQfG/sH+E/Mv+0/tB8ed7PwH1AvU3+X3scAH1X/2v5mec7/D+hH1E/yv5M/QB/LP5//mvzF5nb7F6gH8l/qH/P/yf5S/HR/wf4v0Dfnv+C/7f+L/xHyFfy/+q/7b+7e1x7RvRu/aZy1/Aa+Nj0lsy7pgX2FPG6M5hkxnD8xHUHU3or/ha5lOl7axkvST+XdNiUfUopqUgegBrrXT+PjqCl4xjE+I/Ozj9Pwta/y1H9z7L3EC2DSdwb8fGsSlT9fKaPkehFsYNr6PZNb/N6ToG7nMlc9kUI6aSjG0EJ31He+WdTsAVGzFpU4k+24qCDqaQ/lvRg+uidQcjqtjYFPKvyaVuFi6qUKYvVeZMcQwdivb7E++l3AAA/v+Yge2mB9XPHRVjJkAlhjrC00HqlhP8D8N9hT1DmJ1HdkK/+XH8yz4n5NHufuo4otugDVd5ZKNU9ca/F7rsk42hvqrETLY+WxtK16FbfXQvV4gYtIkT+dyXUNdny37v6Vv4KyqpAOOkaVK7j/pKwITtglsvA2051Qu6yEUsPFsAFaw2XPV/5YOicRSlZcnn/tq8D6NwlN+/RE0GIkp+OiuBwKSwZ5HxoOBN6cU1ETNFXm3ONSGjl9ITJ/U+Rvr6BwJwp5cX4Bf2If5dXKAj/PEHN6Ofv56u8bjN3/4G/MQcs6bzP+jnBx5C2H+IR4nVzr9CZRQN1P56tkm753xRLMkMf/ThXvfRtnIb2aFzQljOHd19tcGqXi/s1mQ7GRuCB115Tl/02ctEa15lLbtVNdkz7wBx/coQTFuv4JhkSiasYhieSZuYqqQRD7WQnOfhy/zleAPPwYnF++pVxjvH60rCQcRUIqEajHdmTNa/ZhwH0mkMMq0cD8r5X8c4CHbKT5WXYMyNWM5wzcChTXVaXkH6VCJYxqSphqRNnswLf8QSF6/P1kkP/y8hc/+rIZNs7ZPPqBfrn9sG84+X/6254n3Kn3Vobktk3gDIqjjjN4qjKofxUF/jnjGXm/eOIHj0v+vnNreTapRXPUdAyLw8+IDD5lBmkuFA4PUaLUd0mrphT+i0SVTd49s2Oywbd/3kNutzODG5S5FrQjx/wO0YeTnRhVwdw1qc18/TpffqIhb8/p/fY9blCVPl/WVKB7XiV4nk2acGS/DiRLaS3zn9y5gkVv/AkWnWTaH4zYkfZmFcDbaphff8S5b9eZzGiH17lD+Fq+Iv7qct+zqn42i0h/2GGn+ODKn32aTWZvDob6Y8wcVdZXvcshzMICqYNqZlxTrZ/inoKmjBgZI6HUBkWtWuNzqDi6MOrMq8tCD9fAk1/P9uNz4nE21v9I1NGLizJL1sRkhDMqNvmpRkLIKjAyhAkio85DgTGKjLkkvFJ/eNmWv34JUd5N2eEGCHY7UBS5MszQuEB94OyTK7vblP5mIeDb+DvbMady7BS1dcwCdPsY5PoLA+BdQe3n8cF0LUXPcNqwaS3ofyz/3Dc0PeuC0PJLTdyNwvs5sQpJZe9ncSdiNQfw+rRAyviO6ooy0IPODEeI0WjiwqEFvl73v8CdYfbImVlBfZGmSZrmtHGKzf9+QA925gc0qZwaTnmYX1pnMUhc8V6zOQNnbQutRKB2TpRu0AIdBHp0ABWrJQexnES4/O2LSQ+phxYO3qjdA8nlMRTAfbBfcjxGBZ06mrgSIyHq8bn/6xnGCUEVBi4z2hRvOr8TGfLaujMvylPfD5eI1QLz9hLyiiq5fGfGcQ7pCmmqn61bptN4sWbMeG91sK2tD18HvWsfm3t9NWptt4n9LSkCVq84Hh5ZS0fQRHjpujt64pXw6QL/cGNDQPmPyWiLNa8FqKVJ2Ed3pcOzn/e5qQgtRUzbodyKu7etaXLfj7HNytByDR0zm8VEw3udkR5hYCP+9nJqeztoeGIijVl75sKEy4qmejC4gC+Br+bLMW9vkZROG3OItz7zSiUEgxmcAb187E6QLpX60p2EubEfKRgc8nsUnpPgmJAOMymWjge59NAqow+EKnqdxZHCvzqzgUPKc8LxDi8COdd1+0VmD7BdqH70GsZ/ooJ/gMo2n5vJlEcGTHW7T6JwzF386OnTKNjrtywzhsxNYOF3Z+YO07XbhBxU3bhbupB8o8Om0r+K6l0G6jp1chXgTaGpelpRfW8GzbbqxesBrMLVVXAux3yA5Cnr1efSZMPgWfPo7Z2tMg8d8inybyW/8VkQhBs+t/zi5n9WJcdN2sh1AZpuFE5ehQi0ZgcHZkRyh5kb5lKc7MzZC38odH8XxqeLr47FmgimxYnIgLv6ePfxr4AU8UBF5Bd5DcbrW4VeNcp9EuPNu5ypyiAzCOKFkgWd1VM//+vO0Xmh4PJ1nwTNmkDEFtpGdT2d9vz5e21ucoh2JQOJwP98UXNv8dwWxcvUAzmUGuiwVCxhOUto7rQMzoJBdNH+PMb+lTtrrdfC2qxcTej0gdsdjkulA0YF//4CaVn/m+9ISeRkTSFwbMBTxr8CLfzTv8knrqjhdugCJPG2nHQMDFPfyh7clyZhdctXEWwYR9C+10QVfOX0KBjiP8U2M2B9Y8X+pYdP3LHjkWS1ndoIgl4x7fMlFp9HqUC1XkjdkEXbzvQJXmREZnNClpFgxCOjZNc+AufRHNfWkf/pj8TTw7102Nfb1K9qi7LkmRUp++cPT9onmx0aYTuYHiJ8OzRRG9BjeHW5uF8dZViZcd1U/g0B7HHQslBnbZTqt95lqaKNuhYsDOr9bZdBpah7klTtHMa5fcA/yksAB0ZKRgHjo4HTSfSU7xde9reLDlIczCEbIFbrhLGqP4P2f2XtHhEo+1aqqztmBIduAx4KXZ6hqc4Z/j6gXcNj2nfrxwYVcUdfBfSs61TrzK2N61AVcpr71G9rNNf0OGe5lCqvSXEMtjZMoHc7TiI90PwRuFSXb2ZPdkY7Zo47NoclRnm2fZ3vooPzcaAcO/cnXHVmcrs6nNsa4JvnJxMNWedL4fY9VFFyVdtt71CM40RfFw/dpELoKF4Zjora8gnyIilW0hjN2oejMoatEvInHhqyxOW3+IRprAzNQ8pSTVjpUoeUZsb3i2irowWokTth/ckHoJ3dizppMs2BEjfzfHDrl7j4fgAeqOeA7Lx90CTKOux2x/18uZSfM7HBhZ6aWNWsP+zGxUt8XgF38Mx63QhyZiwApvOmO7C6zMK+jKMv5hRmLsK1IHZH7HoF5p2TlH/Og/Dn6Iv1ZRXfqOj0L7tsAjXS4ZQdYLLIaplYYNPn/MLRA6EE+zSNhX8B4W9tMVvBK92CLamseQ9P/hOVBcJQK21UZoA4ia8cXZn4c7EljcAuYtgGSIyoqadNbv+VGpJVTSeq2DsEVvlYtGyOR/jmQpUI6L83hrNspud+sUIFT+SrkrbBAo5/79AIArdiKQwiG6VJ/+D9+5K9AFrsO8PIXfc4k1VYJaNF1YAsN52xk/03/vZ/WTOBqU8VgJqlDrcGhfZAxndgsKrMaeur/IRMfYsXviW6zaAS1iEvmHy9BU29qSc78nQKESRgOALRqZHSzIg+YqHtQC4pC8CCRyKmgUuhFxV2SD0ru5zHL0djQuNL2NROZAJtCXW+IbieEKBswhsio5QD4ovB951/H0Q0nlNxssevFpNyqvQCm3uDczcv2E6jsZsyc5+SP3eNW4zL2ZG+JFq5YB+bonjyRT5vXefkWfWgq3lQOWXH3aIxJrexMUrT2gtmfARqoQJGpV9d1RaO06Sv7jHKdhQHMoywx/KZ0pwYLyAAAAAAA=";
  const COUL = [G, R, V, O, "#7FA83A", "#4D6FD0"];
  const DIT = { lingette: "Bionettoyage ! Foncez sur les germes", uv: "Lampe UV !", tenue: "Tenue de rechange !", sablier: "Sablier : +" + RA.sablier + " s", badge: "Badge en poche : le sas s'ouvre", prise: "Contamination ! Une tenue en moins", sprint: "Le sporulé sprinte !", renfort: "Une lingette de plus !", colis: "Colis en main : direction le sas", passe: "Passe-plat !", etage: "Monte-charge" };

  // Le jeton, autour de l'origine : une rondelle épaisse au logo, tourné de rot.
  const logo = typeof Image !== "undefined" ? new Image() : {}; logo.src = LOGO;
  function dJeton(ctx, rot) {
    ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 4.5, 14, 0, 6.3); ctx.fill();          // la tranche
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.fill();
    if (logo.complete && logo.naturalWidth) { ctx.save(); ctx.clip(); ctx.rotate(rot); ctx.drawImage(logo, -13.6, -13.6, 27.2, 27.2); ctx.restore(); }
    else { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.3); ctx.fill(); }
    trait(ctx, 1.6); ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.stroke();
  }
  // Le corps d'un germe, autour de l'origine : partagé par le jeu et par les règles illustrées.
  function dGerme(ctx, k, a) {
    const { fige, sprint, las, vif, sens, tv, rx, ry, reduit } = a;
    trait(ctx, 1.8); ctx.fillStyle = fige ? "#E6EAEE" : sprint ? R : COUL[k];
    if (k === 0) {                                                        // le bacille : une gélule à flagelles
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = -1; i <= 1; i += 2) { ctx.moveTo(-8 * sens, i * 2.5); ctx.quadraticCurveTo(-12 * sens, i * 2.5 + (vif ? Math.sin(tv * 12 + i) * 3 : 0), -15.5 * sens, i * 3.5); }
      ctx.stroke(); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(-10, -6.5, 20, 13, 6.5); ctx.fill(); ctx.stroke();
    } else if (k === 1) {                                                 // le staphylocoque : une grappe
      for (const [bx, by, br] of [[-6.5, 3, 4.5], [6.5, 3.5, 4.5], [-4.5, -5.5, 4], [4.5, -6, 4]]) { ctx.beginPath(); ctx.arc(bx, by + (vif ? Math.sin(tv * 9 + bx) * 0.8 : 0), br, 0, 6.3); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, 6.3); ctx.fill(); ctx.stroke();
    } else if (k === 2) {                                                 // la moisissure : une houppette
      ctx.beginPath();
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr = (i % 2 ? 6.6 : 10.2) + (vif ? Math.sin(tv * 7 + i) * 0.8 : 0); if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(rr, 0); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (k === 3) {                                                 // la spore : une coque ovale, doublée d'un anneau
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 10.5, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(38,7,109,.5)"; ctx.beginPath(); ctx.ellipse(0, 0, 6.3, 7.8, 0, 0, 6.3); ctx.stroke(); trait(ctx, 1.8);
      if (sprint && !reduit) { ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(-12, i * 5); ctx.lineTo(-17, i * 5); } ctx.stroke(); }
    } else if (k === 4) {                                                 // le biofilm : une flaque bosselée
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, rr = 9.5 + Math.sin(i * 2.1 + (vif ? tv * 4 : 0)) * 1.6, px = Math.cos(a) * rr * 1.12, py = Math.sin(a) * rr * 0.82 + 1.5; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.arc(-6, 5, 1.6, 0, 6.3); ctx.arc(6.5, 4, 1.2, 0, 6.3); ctx.fill();
    } else {                                                              // le résistant : un bacille cuirassé, à rivets
      ctx.beginPath(); ctx.roundRect(-10, -8, 20, 16, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(-8.5, -6.5, 17, 3.2);
      ctx.fillStyle = N; for (const [bx, by] of [[-7.5, 5.5], [7.5, 5.5], [-7.5, -6], [7.5, -6]]) { ctx.beginPath(); ctx.arc(bx, by, 1, 0, 6.3); ctx.fill(); }
    }
    if (fige) {                                                           // figé : les yeux en croix, coiffé de mousse
      ctx.lineWidth = 1.4; ctx.strokeStyle = N; ctx.beginPath();
      for (const ex of [-3.2, 3.2]) { ctx.moveTo(ex - 1.6, -2.4); ctx.lineTo(ex + 1.6, 0.8); ctx.moveTo(ex + 1.6, -2.4); ctx.lineTo(ex - 1.6, 0.8); }
      ctx.stroke(); ctx.fillStyle = "#fff"; ctx.lineWidth = 1.1;
      for (const [bx, by, br] of [[-4.5, -7, 3], [1, -9, 3.6], [5.5, -6.5, 2.6]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.3); ctx.fill(); ctx.stroke(); }
    } else {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-3.2, -1, 2.9, 0, 6.3); ctx.arc(3.2, -1, 2.9, 0, 6.3); ctx.fill();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(-3.2 + rx, -1 + ry, 1.45, 0, 6.3); ctx.arc(3.2 + rx, -1 + ry, 1.45, 0, 6.3); ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = N; ctx.beginPath();
      if (k === 0 || k === 5 || sprint) { ctx.moveTo(-6.2, -5.2); ctx.lineTo(-1.4, -3.4); ctx.moveTo(6.2, -5.2); ctx.lineTo(1.4, -3.4); }   // sourcils froncés
      else if (k === 1) ctx.arc(0, 2.4, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);                                                             // sourire en coin
      else { ctx.moveTo(-6.2, -2.2); ctx.lineTo(-0.4, -2.2); ctx.moveTo(0.4, -2.2); ctx.lineTo(6.2, -2.2); }                              // paupières lourdes
      ctx.stroke();
      if (las) texte(ctx, "z", 9, -11, 9, N);
    }
  }
  // Étiquette ou bonus posé sur une case ; k : son flottement, de -1 à 1.
  function dObjet(ctx, o, c, r, x, y, k) {
    if (o === 1) {                                                       // une étiquette, posée un peu de travers
      ctx.save(); ctx.translate(x, y - 2.5); ctx.rotate(((c * 7 + r * 13) % 5 - 2) * 0.16);
      ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.fillRect(-3.2, -1.6, 8.6, 5.8);
      trait(ctx, 1); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-4, -2.8, 8, 5.6, 1.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = [Y, O, P][(c + r * 2) % 3]; ctx.fillRect(-3.3, -2.1, 2.4, 4.2);
      ctx.restore(); return;
    }
    const halo = [0, 0, "62,155,118", "185,166,240", "255,255,255", "236,213,103", "236,119,57", "236,119,57", "236,213,103", "143,199,232"][o], gr = ctx.createRadialGradient(x, y, 3, x, y, 15 + k * 2);
    gr.addColorStop(0, "rgba(" + halo + ",.6)"); gr.addColorStop(1, "rgba(" + halo + ",0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 17, 0, 6.3); ctx.fill();
    ctx.fillStyle = "rgba(38,7,109,.25)"; ctx.beginPath(); ctx.ellipse(x + 1, y + 9, 6, 2.2, 0, 0, 6.3); ctx.fill();
    ctx.save(); ctx.translate(x, y - 1.5 - k * 1.5); trait(ctx, 1.8);
    if (o === 2) {                                                       // la lingette : un flacon de désinfectant
      ctx.fillStyle = G; ctx.beginPath(); ctx.roundRect(-5.5, -2, 11, 11, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-2.5, -8, 5, 6, 1); ctx.roundRect(-7.5, -8, 6, 3, 1); ctx.fill();
      ctx.fillStyle = C; ctx.fillRect(-3, 2, 6, 3.5);
    } else if (o === 3) {                                                // la lampe UV : un tube violet et ses rayons
      ctx.fillStyle = V; ctx.beginPath(); ctx.roundRect(-8, -2.5, 16, 7, 3.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; ctx.fillRect(-9.5, -1.5, 3, 5); ctx.fillRect(6.5, -1.5, 3, 5);
      ctx.lineWidth = 1.4; ctx.beginPath(); for (const a of [-5, 0, 5]) { ctx.moveTo(a, -5); ctx.lineTo(a * 1.3, -9); } ctx.stroke();
    } else if (o === 4) {                                                // la tenue de rechange : une blouse pliée
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(-9, -3); ctx.lineTo(-6.5, 0); ctx.lineTo(-5, -1); ctx.lineTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(5, -1); ctx.lineTo(6.5, 0); ctx.lineTo(9, -3); ctx.lineTo(4, -7); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = G; ctx.fillRect(-1, 0, 2, 6); ctx.fillRect(-3, 2, 6, 2);
    } else if (o === 5) {                                                // le sablier
      ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(1, 0); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.lineTo(-1, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.moveTo(-7, 8); ctx.lineTo(7, 8); ctx.stroke();
    } else if (o === 7) {                                                // le flacon témoin : verre, bouchon orange
      ctx.fillStyle = "#EAF6FF"; ctx.beginPath(); ctx.roundRect(-6, -4, 12, 13, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4D6FD0"; ctx.beginPath(); ctx.roundRect(-4.6, 1.5, 9.2, 6.2, 2); ctx.fill();
      ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(-4, -9, 8, 5.4, 1.4); ctx.fill(); ctx.stroke();
    } else if (o === 8) {                                                // le disjoncteur : un boîtier et sa manette
      ctx.fillStyle = "#3A3F55"; ctx.beginPath(); ctx.roundRect(-7.5, -8.5, 15, 17, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(1.8, -6.5); ctx.lineTo(-4, 1); ctx.lineTo(-0.4, 1); ctx.lineTo(-1.8, 6.5); ctx.lineTo(4, -1); ctx.lineTo(0.4, -1); ctx.closePath(); ctx.fill();
    } else if (o === 9) {                                                // le colis : un carton scellé
      ctx.fillStyle = "#D9A66C"; ctx.beginPath(); ctx.roundRect(-8, -6, 16, 14, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = B; ctx.fillRect(-2, -5.2, 4, 12.4); ctx.fillStyle = C; ctx.fillRect(3, 1.5, 3.6, 3.6);
    } else {                                                             // le badge : une carte à pince
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-6.5, -5, 13, 13, 2.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = O; ctx.fillRect(-5, -3.5, 10, 4); ctx.fillStyle = N; ctx.fillRect(-4, 3, 8, 1.6); ctx.beginPath(); ctx.roundRect(-2, -9, 4, 4.5, 1); ctx.fill();
    }
    ctx.restore();
  }
  const dBlouse = (ctx, x, y, plein) => {                                      // une tenue stérile au compteur
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = plein ? "#fff" : "rgba(255,255,255,.16)"; ctx.strokeStyle = plein ? V : "rgba(185,166,240,.5)"; ctx.lineWidth = 1.2; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(-7.5, -2.5); ctx.lineTo(-5.5, 0); ctx.lineTo(-4, -1); ctx.lineTo(-4, 6.5); ctx.lineTo(4, 6.5); ctx.lineTo(4, -1); ctx.lineTo(5.5, 0); ctx.lineTo(7.5, -2.5); ctx.lineTo(3, -6); ctx.lineTo(0, -3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  /* ================= Règles illustrées : une ou plusieurs cartes par niveau (contrat de la salle d'arcade) =================
     Chaque carte est une petite salle de 8 x 6 cases de 20 px, dessinée avec les objets du jeu ; s en secondes, en boucle. */
  const TT = 20, KR = TT / 24, kx = c => c * TT + TT / 2, ky = r => r * TT + TT / 2;
  const borne = k => Math.max(0, Math.min(1, k)), mel = (a, b, k) => a + (b - a) * borne(k);
  const SOLS = { clair: ["#F4EEE2", "#EBE3D3"], bleu: ["#E6EEF2", "#DCE6EC"], gris: ["#EEF2F7", "#E3EAF1"] };
  function rSalle(g, plan, sol, meuble) {
    sol = sol || SOLS.clair; meuble = meuble || ["#D9DFE7", "#9BA7B7"];
    const mur = (c, r) => r < 0 || r > 5 || c < 0 || c > 7 || plan[r][c] === "#", cloison = (c, r) => r <= 0 || r >= 5 || c <= 0 || c >= 7;
    g.lineJoin = g.lineCap = "round"; g.fillStyle = N; g.fillRect(0, 0, 160, 120);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) if (!mur(c, r)) { g.fillStyle = sol[(c + r) % 2]; g.fillRect(c * TT, r * TT, TT, TT); }
    g.fillStyle = "rgba(38,7,109,.16)"; for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) if (!mur(c, r) && (mur(c - 1, r) || mur(c, r - 1))) g.fillRect(c * TT, r * TT, mur(c - 1, r) ? 4 : TT, mur(c, r - 1) ? TT : 5), mur(c, r - 1) && g.fillRect(c * TT, r * TT, TT, 5);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
      if (!mur(c, r)) continue;
      const x = c * TT, y = r * TT, bas = !mur(c, r + 1);
      if (cloison(c, r)) {
        g.strokeStyle = V; g.lineWidth = 3; g.beginPath();
        if (bas) { g.moveTo(x, y + TT - 1.5); g.lineTo(x + TT, y + TT - 1.5); } if (!mur(c, r - 1)) { g.moveTo(x, y + 1.5); g.lineTo(x + TT, y + 1.5); }
        if (!mur(c + 1, r)) { g.moveTo(x + TT - 1.5, y); g.lineTo(x + TT - 1.5, y + TT); } if (!mur(c - 1, r)) { g.moveTo(x + 1.5, y); g.lineTo(x + 1.5, y + TT); }
        g.stroke(); continue;
      }
      if (bas) { g.fillStyle = meuble[1]; g.fillRect(x, y + TT - 5, TT, 5); }
      g.fillStyle = meuble[0]; g.fillRect(x, y - 5, TT, TT + (bas ? 0 : 0.5));
      g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath();
      if (!mur(c - 1, r) || cloison(c - 1, r)) { g.moveTo(x, y - 5); g.lineTo(x, y + (bas ? TT : TT - 5)); } if (!mur(c + 1, r) || cloison(c + 1, r)) { g.moveTo(x + TT, y - 5); g.lineTo(x + TT, y + (bas ? TT : TT - 5)); }
      if (!mur(c, r - 1) || cloison(c, r - 1)) { g.moveTo(x, y - 5); g.lineTo(x + TT, y - 5); } if (bas) { g.moveTo(x, y + TT); g.lineTo(x + TT, y + TT); }
      g.stroke();
    }
  }
  // Position (en cases) à la fraction u d'un trajet [c, r, c, r, …], et longueur parcourue.
  function sur(pts, u) {
    let tot = 0; const L = []; for (let i = 2; i < pts.length; i += 2) { const d = Math.abs(pts[i] - pts[i - 2]) + Math.abs(pts[i + 1] - pts[i - 1]); L.push(d); tot += d; }
    let reste = borne(u) * tot; for (let i = 0; i < L.length; i++) { if (reste <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, reste / L[i]) : 0; return [mel(pts[2 * i], pts[2 * i + 2], k), mel(pts[2 * i + 1], pts[2 * i + 3], k), borne(u) * tot]; } reste -= L[i]; }
    return [pts[0], pts[1], 0];
  }
  const passe = (pts, u) => (c, r) => { for (let i = 0; i <= 30; i++) { const p = sur(pts, u * i / 30); if (Math.abs(p[0] - c) + Math.abs(p[1] - r) < 0.4) return true; } return false; };
  function rEtiq(g, plan, pris) { for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) if (plan[r][c] === "." && !(pris && pris(c, r))) dObjet(g, 1, c, r, kx(c), ky(r), 0); }
  function rJeton(g, c, r, rot, e, a) { const x = kx(c), y = ky(r); e = e === undefined ? 1 : e; g.save(); g.globalAlpha = a === undefined ? 1 : a; g.fillStyle = "rgba(38,7,109,.26)"; g.beginPath(); g.ellipse(x + 2, y + 9.5, 11 * e, 3.4 * e, 0, 0, 6.3); g.fill(); g.translate(x, y - 2); g.scale(KR * e, KR * e); dJeton(g, rot || 0); g.restore(); }
  function rGerme(g, k, c, r, o) { o = o || {}; const x = kx(c), y = ky(r), e = o.e === undefined ? 1 : o.e, vif = !o.fige && !o.las, saut = vif ? -Math.abs(Math.sin((o.tv || 0) * (o.sprint ? 14 : 9) + k * 2)) * 2.5 : 0; if (e <= 0.02) return; g.save(); g.globalAlpha = o.a === undefined ? 1 : o.a; g.fillStyle = "rgba(38,7,109,.24)"; g.beginPath(); g.ellipse(x + 1.5, y + 7, 7.5 * e, 2.7 * e, 0, 0, 6.3); g.fill(); g.translate(x, y + saut - 1); g.scale(KR * e, KR * e); dGerme(g, k, { fige: !!o.fige, sprint: !!o.sprint, las: !!o.las, vif, sens: o.sens || 1, tv: o.tv || 0, rx: (o.vx || 0) * 1.3, ry: (o.vy || 0) * 1.1, reduit: false }); g.restore(); }
  const rond = (g, f, x, y, r) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
  // Le doigt : clair, cerclé de violet ; plus petit, avec une onde, quand il appuie. T : sa trace.
  function rDoigt(g, x, y, appui, T) {
    g.save(); g.lineCap = "round";
    if (T) { g.setLineDash([1, 6]); for (const [f, w] of [["rgba(24,6,58,.75)", 6], [C, 3.4]]) { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); g.moveTo(T[0], T[1]); for (let i = 2; i < T.length; i += 2) g.lineTo(T[i], T[i + 1]); g.stroke(); } g.setLineDash([]); }
    if (appui) { g.strokeStyle = "#7B3FE4"; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 13.5, 0, 6.3); g.stroke(); g.strokeStyle = C; g.lineWidth = 2.4; g.stroke(); }
    const r = appui ? 8 : 11; rond(g, "rgba(20,6,60,.35)", x + 1, y + (appui ? 1.5 : 4), r + 1.5); rond(g, C, x, y, r); g.strokeStyle = "#7B3FE4"; g.lineWidth = 3.6; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); g.restore();
  }
  // Coche verte ou croix rouge, t secondes après son apparition (rien avant).
  function rVerdict(g, x, y, bon, t) {
    if (t < 0) return; const e = 0.6 + 0.4 * borne(t / 0.18); g.save(); g.translate(x, y); g.scale(e, e); rond(g, C, 0, 0, 11.5); rond(g, bon ? "#1B8F58" : "#D2321E", 0, 0, 9.6);
    g.strokeStyle = C; g.lineWidth = 3.2; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-4.8, 0.4); g.lineTo(-1.2, 4.2); g.lineTo(5, -3.8); } else { g.moveTo(-3.8, -3.8); g.lineTo(3.8, 3.8); g.moveTo(3.8, -3.8); g.lineTo(-3.8, 3.8); } g.stroke(); g.restore();
  }
  const rBrume = (g, k) => { if (k > 0) { g.fillStyle = "rgba(62,155,118," + (0.2 * borne(k)).toFixed(3) + ")"; g.fillRect(TT, TT, 6 * TT, 4 * TT); } };
  const rAnneau = (g, x, y, coul, k) => { if (k <= 0 || k >= 1) return; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = coul; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 5 + k * 16, 0, 6.3); g.stroke(); g.restore(); };
  const rot = d => d * TT / (14 * KR);                                   // le jeton roule sans glisser
  function rChevrons(g, r, c0, c1, s) { g.fillStyle = "rgba(143,199,232,.5)"; g.fillRect(c0 * TT, r * TT, (c1 - c0 + 1) * TT, TT); g.strokeStyle = "#3C7FA8"; g.lineWidth = 2; g.lineJoin = g.lineCap = "round"; for (let c = c0; c <= c1; c++) { const ph = (s * 1.4 + c * 0.31) % 1, px = kx(c) + (ph - 0.5) * TT * 0.7, py = ky(r); g.globalAlpha = Math.max(0.25, Math.sin(ph * Math.PI) * 0.85); g.beginPath(); g.moveTo(px - 3, py - 4); g.lineTo(px + 2, py); g.lineTo(px - 3, py + 4); g.stroke(); } g.globalAlpha = 1; }
  function rPorte(g, c, r, ouverte) {
    const x = c * TT, y = r * TT;
    if (ouverte) { g.fillStyle = "#F4EEE2"; g.fillRect(x, y, TT, TT); g.fillStyle = "rgba(236,119,57,.22)"; g.fillRect(x, y, TT, TT); g.strokeStyle = O; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.strokeRect(x + 2, y + 2, TT - 4, TT - 4); g.setLineDash([]); rond(g, G, x + TT - 4.5, y + 4.5, 2.2); return; }
    g.fillStyle = O; trait(g, 1.8); g.beginPath(); g.roundRect(x + 1, y - 3, TT - 2, TT + 1, 3); g.fill(); g.stroke();
    g.strokeStyle = "rgba(38,7,109,.55)"; g.lineWidth = 2; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(x + 10 + k * 6 - 2.5, y + TT - 5); g.lineTo(x + 10 + k * 6 + 2.5, y + 1); } g.stroke(); rond(g, R, x + TT - 4.5, y + 1.5, 2.2);
  }
  function rTrappe(g, c, r, coul) { const x = kx(c), y = ky(r); g.fillStyle = "#2B2F45"; g.strokeStyle = coul; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - 8, y - 8, 16, 16, 4); g.fill(); g.stroke(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 4.5, y); g.lineTo(x + 4.5, y); g.moveTo(x + 2, y - 2.6); g.lineTo(x + 4.5, y); g.lineTo(x + 2, y + 2.6); g.moveTo(x - 2, y - 2.6); g.lineTo(x - 4.5, y); g.lineTo(x - 2, y + 2.6); g.stroke(); }
  function rPlaque(g, c, r) { const x = kx(c), y = ky(r); g.fillStyle = "#C9CFDA"; g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - 8.5, y - 8.5, 17, 17, 3.5); g.fill(); g.stroke(); g.fillStyle = Y; g.fillRect(x - 7, y - 7, 14, 2.6); g.fillRect(x - 7, y + 4.4, 14, 2.6); g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x - 3.5, y - 4); g.moveTo(x - 5.6, y - 2); g.lineTo(x - 3.5, y - 4); g.lineTo(x - 1.4, y - 2); g.moveTo(x + 3.5, y); g.lineTo(x + 3.5, y + 4); g.moveTo(x + 1.4, y + 2); g.lineTo(x + 3.5, y + 4); g.lineTo(x + 5.6, y + 2); g.stroke(); }
  const rFleche = (g, coul, x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0); g.save(); g.lineCap = "round"; g.setLineDash([4, 4]); for (const [f, w] of [["rgba(24,6,58,.7)", 4.6], [coul, 2.4]]) { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.setLineDash([]); g.fillStyle = coul; g.strokeStyle = "rgba(24,6,58,.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x1 + Math.cos(a) * 6, y1 + Math.sin(a) * 6); g.lineTo(x1 + Math.cos(a + 2.2) * 6, y1 + Math.sin(a + 2.2) * 6); g.lineTo(x1 + Math.cos(a - 2.2) * 6, y1 + Math.sin(a - 2.2) * 6); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  const fondu = (t, P) => borne(Math.min(t / 0.2, (P - t) / 0.25));          // la boucle se referme en douceur

  const CARTES = {
    glisser: { titre: "Glissez pour tourner", texte: "Glissez le doigt, ou les flèches : le jeton tourne.", dessin(g, L, H, s) {
      const P = 3.2, t = s % P, plan = ["########", "####.###", "####.###", "####.###", "#  ....#", "########"], pts = [1, 4, 4, 4, 4, 1], u = t / 2.4, p = sur(pts, u);
      rSalle(g, plan); rEtiq(g, plan, passe(pts, u));
      const k = borne((t - 0.85) / 0.6), on = t >= 0.8 && t < 1.55;
      rJeton(g, p[0], p[1], rot(p[2]), 1, fondu(t, P));
      rDoigt(g, 42, mel(58, 24, k), on, t >= 0.85 && t < 1.9 ? [42, 58, 42, mel(58, 24, k)] : null);
      if (t >= 0.9 && t < 2.2) rFleche(g, Y, 100, 76, 100, 52);
      rVerdict(g, 124, 30, true, t - 2.45);
    } },
    ramasser: { titre: "Ramassez tout", texte: "Toutes les étiquettes, puis les flacons : salle réussie.", dessin(g, L, H, s) {
      const P = 4, t = s % P, plan = ["########", "#......#", "#.####.#", "#.####.#", "#......#", "########"], pts = [1, 4, 6, 4, 6, 1, 1, 1, 1, 3.7], u = t / 3.1, p = sur(pts, u), pris = passe(pts, u);
      rSalle(g, plan, SOLS.clair, ["#8FC7E8", "#5C97BF"]); rEtiq(g, plan, pris);
      let n = 0; for (let r = 1; r < 5; r++) for (let c = 1; c < 7; c++) if (plan[r][c] === "." && !pris(c, r)) n++;
      rJeton(g, p[0], p[1], rot(p[2]), 1, fondu(t, P));
      if (t < 3.15) { g.fillStyle = "rgba(38,7,109,.88)"; g.beginPath(); g.roundRect(60, 44, 40, 22, 11); g.fill(); dObjet(g, 1, 0, 0, 73, 57.5, 0); texte(g, String(n), 88, 55.5, 13, n ? Y : "#8CF5C0"); }
      rVerdict(g, 80, 55, true, t - 3.15);
    } },
    fuir: { titre: "Fuyez les germes", texte: "Touché : une tenue en moins. Plus de tenue, c'est fini.", dessin(g, L, H, s) {
      const P = 3.2, t = s % P, plan = ["########", "########", "#  ##  #", "#      #", "# ##   #", "########"], choc = 1.05, k = borne(t / choc);
      rSalle(g, plan);
      const jx = mel(1.6, 3.2, k), gx = mel(6.4, 4.1, k), a = fondu(t, P);
      rJeton(g, jx, 3, rot(jx - 1.6), 1, a * (t > choc ? 0.55 : 1)); rGerme(g, 0, gx, 3, { sens: -1, tv: Math.min(t, choc + 0.1), vx: -1, a });
      if (t > choc) { g.fillStyle = "rgba(216,64,43," + (0.3 * borne(1 - (t - choc) / 0.8)).toFixed(3) + ")"; g.fillRect(TT, 2 * TT, 6 * TT, 3 * TT); }
      for (let i = 0; i < 3; i++) { g.save(); g.translate(56 + i * 24, 20); g.scale(1.7, 1.7); dBlouse(g, 0, 0, i < 2 || t < choc); g.restore(); }
      if (t > choc) { g.strokeStyle = R; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(96, 12); g.lineTo(112, 28); g.moveTo(112, 12); g.lineTo(96, 28); g.stroke(); }
      rVerdict(g, kx(3.65), ky(3) - 22, false, t - choc);
    } },
    lingette: { titre: "Prenez la lingette", texte: "Germes figés : foncez dessus pour les éliminer.", dessin(g, L, H, s) {
      const P = 3.4, t = s % P, plan = ["########", "#  ##  #", "#      #", "#      #", "# ##   #", "########"], pris = 0.7, tue = 1.9;
      rSalle(g, plan);
      const jx = mel(1.3, 5.6, t / 2.05), gx = mel(6.5, 5.6, t / pris), fige = t >= pris, a = fondu(t, P);
      rBrume(g, fige ? Math.min(1, (P - 0.5 - t) * 2) : 0);
      if (!fige) dObjet(g, 2, 3, 3, kx(2.7), ky(3), Math.sin(s * 5));
      rAnneau(g, kx(2.7), ky(3), G, (t - pris) / 0.45);
      if (t < tue) rGerme(g, 0, gx, 3, { fige, sens: -1, tv: t, vx: -1, a }); else rAnneau(g, kx(5.6), ky(3), Y, (t - tue) / 0.5);
      rJeton(g, Math.min(jx, 5.6), 3, rot(Math.min(jx, 5.6)), 1, a);
      if (fige && t < tue) rFleche(g, Y, kx(jx) + 12, ky(3) - 16, kx(5.6) - 6, ky(3) - 16);
      rVerdict(g, kx(5.6), ky(3) - 22, true, t - tue);
    } },
    badge: { titre: "Prenez le badge", texte: "Sans badge, les portes du sas restent fermées.", dessin(g, L, H, s) {
      const P = 3.6, t = s % P, plan = ["########", "#  ..  #", "###S####", "#      #", "########", "########"], pts = [1, 3, 5, 3, 3, 3, 3, 1, 4.4, 1], u = t / 3, p = sur(pts, u), pris = 1.0, a = fondu(t, P);
      rSalle(g, plan, SOLS.bleu); rEtiq(g, plan, passe(pts, u)); rPorte(g, 3, 2, t >= pris);
      if (t < pris) dObjet(g, 6, 5, 3, kx(5), ky(3), Math.sin(s * 5));
      rAnneau(g, kx(5), ky(3), Y, (t - pris) / 0.45);
      rJeton(g, p[0], p[1], rot(p[2]), 1, a);
      if (t >= pris) { g.save(); g.globalAlpha = a; g.translate(kx(p[0]) + 11, ky(p[1]) - 13); g.scale(0.7, 0.7); dObjet(g, 6, 0, 0, 0, 0, 0); g.restore(); }
      if (t < pris) rVerdict(g, kx(3) + 16, ky(2) - 4, false, t - 0.15); else rVerdict(g, kx(3) + 16, ky(2) - 4, true, t - pris - 0.1);
    } },
    uv: { titre: "Prenez la lampe UV", texte: "Elle élimine d'un coup tous les germes proches.", dessin(g, L, H, s) {
      const P = 3.4, t = s % P, plan = ["########", "#      #", "# #    #", "#      #", "#    # #", "########"], pris = 1.0, a = fondu(t, P), k = borne(t / pris), q = (t - pris) / 0.6;
      rSalle(g, plan, SOLS.gris);
      if (t < pris) dObjet(g, 3, 3, 3, kx(3.5), ky(3), Math.sin(s * 5));
      if (q > 0 && q < 1.6) { g.fillStyle = "rgba(185,166,240," + (0.55 * borne(1.6 - q)).toFixed(3) + ")"; g.beginPath(); g.arc(kx(3.5), ky(3), 46 * (0.4 + 0.6 * borne(q)), 0, 6.3); g.fill(); g.strokeStyle = "rgba(123,63,228," + borne(1.6 - q).toFixed(3) + ")"; g.lineWidth = 2; g.stroke(); }
      const e = t < pris ? 1 : 1 - borne(q * 1.6);
      rGerme(g, 0, mel(6.3, 5, k), mel(1.2, 2.2, k), { tv: t, vx: -1, vy: 1, sens: -1, e, a }); rGerme(g, 2, mel(1.3, 2.2, k), mel(4, 3.8, k), { tv: t, vx: 1, e, a });
      rGerme(g, 1, 6.4, 4, { tv: t, vx: -1, a });
      rJeton(g, mel(2, 3.5, k), mel(1.3, 3, k), rot(k * 2), 1, a);
      rVerdict(g, kx(3.5), ky(3) - 24, true, t - pris - 0.5);
    } },
    embusque: { titre: "Gare à l'embusqué", texte: "Il ne vous suit pas : il vise la case devant vous.", dessin(g, L, H, s) {
      const P = 3.4, t = s % P, plan = ["########", "#     ##", "# ### ##", "# ### ##", "#      #", "########"], a = fondu(t, P), k = borne(t / 2.6);
      rSalle(g, plan, SOLS.gris, ["#FFFBF2", "#DDCFAF"]);
      const jx = mel(1.2, 4.2, k), cible = Math.min(5, jx + 2.2), gp = sur([5, 1, 5, 4], k * 1.05), cxp = kx(cible), cyp = ky(4), b = 0.8 + 0.2 * Math.sin(s * 6);
      g.save(); g.globalAlpha = a; g.strokeStyle = R; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.arc(cxp, cyp, 8 * b, 0, 6.3); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(cxp - 11, cyp); g.lineTo(cxp - 5, cyp); g.moveTo(cxp + 5, cyp); g.lineTo(cxp + 11, cyp); g.moveTo(cxp, cyp - 11); g.lineTo(cxp, cyp - 5); g.moveTo(cxp, cyp + 5); g.lineTo(cxp, cyp + 11); g.stroke(); g.restore();
      rFleche(g, R, kx(gp[0]) - 12, ky(gp[1]) + 2, cxp - 2, cyp - 13);
      rGerme(g, 1, gp[0], gp[1], { tv: t, vx: -0.3, vy: 1, a }); rJeton(g, jx, 4, rot(jx), 1, a);
      rFleche(g, Y, kx(jx) + 12, ky(4), kx(jx) + 24, ky(4));
    } },
    flux: { titre: "Suivez le flux d'air", texte: "Dans le sens des flèches on file, à contresens on rame.", dessin(g, L, H, s) {
      const P = 3, t = s % P, plan = ["########", "#      #", "########", "########", "#      #", "########"], a = fondu(t, P);
      rSalle(g, plan, SOLS.bleu); rChevrons(g, 1, 1, 6, s); rChevrons(g, 4, 1, 6, s);
      const x1 = mel(1.2, 6, t / 1.3), x2 = mel(6, 4.7, t / 2.7);
      rJeton(g, x1, 1, rot(x1), 1, a); rJeton(g, x2, 4, -rot(6 - x2), 1, a);
      g.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 3; i++) if (t < 1.3) g.fillRect(kx(x1) - 20 - i * 5, ky(1) - 5 + i * 5, 7, 1.6);
      rVerdict(g, 30, 52, true, 1); rVerdict(g, 130, 68, false, 1);
    } },
    passeplat: { titre: "Prenez le passe-plat", texte: "Il vous envoie à l'autre passe-plat de même couleur.", dessin(g, L, H, s) {
      const P = 3.4, t = s % P, plan = ["########", "#  ##..#", "#  ##  #", "#  ##  #", "#  ##  #", "########"], a = fondu(t, P), entre = 1.0, sort = 1.15;
      rSalle(g, plan, SOLS.gris); rTrappe(g, 2, 4, O); rTrappe(g, 5, 4, O);
      const p1 = sur([1, 1, 1, 4, 2, 4], t / entre), p2 = sur([5, 4, 5, 1, 6, 1], (t - sort) / 1.5), gp = sur([2, 1, 1, 1, 1, 3.4], t / 1.9);
      rEtiq(g, plan, t > sort ? passe([5, 4, 5, 1, 6, 1], (t - sort) / 1.5) : null);
      g.save(); g.globalAlpha = a; g.strokeStyle = O; g.lineWidth = 2.4; g.setLineDash([4, 4]); g.lineCap = "round"; g.beginPath(); g.moveTo(kx(2), ky(4) - 10); g.quadraticCurveTo(80, 30, kx(5), ky(4) - 10); g.stroke(); g.restore();
      rGerme(g, 0, gp[0], gp[1], { tv: Math.min(t, 1.9), vy: 1, a });
      if (t < sort) rJeton(g, p1[0], p1[1], rot(p1[2]), 1 - 0.75 * borne((t - entre + 0.15) / 0.3), a); else rJeton(g, p2[0], p2[1], rot(p2[2]), 0.25 + 0.75 * borne((t - sort) / 0.2), a);
      rVerdict(g, 80, 26, true, t - 1.5);
    } },
    sporule: { titre: "Gare au sporulé", texte: "Lent, puis il sprinte d'un coup. Gardez vos distances.", dessin(g, L, H, s) {
      const P = 3.4, t = s % P, plan = ["########", "########", "#      #", "#      #", "########", "########"], a = fondu(t, P), dep = 1.0, sprint = t >= dep && t < 2.3;
      rSalle(g, plan, SOLS.gris);
      const gx = t < dep ? mel(1.2, 1.7, t / dep) : mel(1.7, 5.2, (t - dep) / 1.3), jx = mel(4.6, 6.4, t / 2.6);
      if (sprint) { g.fillStyle = "rgba(216,64,43,.5)"; for (let i = 0; i < 3; i++) g.fillRect(kx(gx) - 24 - i * 6, ky(2.5) - 7 + i * 6, 12, 2); }
      rGerme(g, 3, gx, 2.5, { tv: t, sprint, las: t >= 2.3, vx: 1, a }); rJeton(g, jx, 2.5, rot(jx), 1, a);
      g.save(); g.globalAlpha = a; g.translate(80, 22); for (let i = 0; i < 2; i++) { const on = i ? t >= dep : t < dep; g.fillStyle = on ? (i ? R : "#7FA83A") : "rgba(255,255,255,.18)"; g.beginPath(); g.roundRect(i ? 4 : -44, -7, 40, 14, 7); g.fill(); } g.strokeStyle = C; g.lineWidth = 2; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(-28, 0); g.lineTo(-20, 0); g.moveTo(12, -3); g.lineTo(17, 0); g.lineTo(12, 3); g.moveTo(20, -3); g.lineTo(25, 0); g.lineTo(20, 3); g.moveTo(28, -3); g.lineTo(33, 0); g.lineTo(28, 3); g.stroke(); g.restore();
    } },
    noir: { titre: "Avancez dans le noir", texte: "On ne voit que près du jeton. Deux yeux : un germe.", dessin(g, L, H, s) {
      const P = 4, t = s % P, plan = ["########", "#......#", "#.##.#.#", "#.##.#.#", "#......#", "########"], pts = [1, 4, 4, 4, 4, 1, 6, 1], u = t / 3.6, p = sur(pts, u), a = fondu(t, P);
      rSalle(g, plan, SOLS.gris, ["#8FC7E8", "#5C97BF"]); rEtiq(g, plan, passe(pts, u));
      const G1 = [6, 3.4], G2 = [1.2, 1.4];
      rGerme(g, 2, G1[0], G1[1], { tv: t, vx: -1, vy: -1 }); rGerme(g, 0, G2[0], G2[1], { tv: t, vx: 1, vy: 1 });
      rJeton(g, p[0], p[1], rot(p[2]));
      const jx = kx(p[0]), jy = ky(p[1]), ray = 46, gr = g.createRadialGradient(jx, jy, ray * 0.4, jx, jy, ray); gr.addColorStop(0, "rgba(14,4,46,0)"); gr.addColorStop(1, "rgba(14,4,46,.96)"); g.fillStyle = gr; g.fillRect(0, 0, 160, 120);
      for (const q of [G1, G2]) if (Math.hypot(kx(q[0]) - jx, ky(q[1]) - jy) > ray * 0.7) { rond(g, "rgba(236,213,103,.95)", kx(q[0]) - 3.2, ky(q[1]) - 2, 1.9); rond(g, "rgba(236,213,103,.95)", kx(q[0]) + 3.2, ky(q[1]) - 2, 1.9); }
    } },
    etages: { titre: "Prenez le monte-charge", texte: "Deux étages à vider : il passe de l'un à l'autre.", dessin(g, L, H, s) {
      const P = 3.8, t = s % P, plan = ["########", "#.... ##", "########", "########", "#.... ##", "########"], a = fondu(t, P), monte = 1.0, A = [1, 4, 5, 4], Bp = [5, 1, 1, 1];
      rSalle(g, plan, SOLS.clair); rPlaque(g, 5, 4); rPlaque(g, 5, 1);
      const haut = t >= monte + 0.15, ua = t / monte, ub = (t - monte - 0.15) / 1.7;
      for (let c = 1; c <= 4; c++) { if (!passe(A, ua)(c, 4)) dObjet(g, 1, c, 4, kx(c), ky(4), 0); if (!(haut && passe(Bp, ub)(c, 1))) dObjet(g, 1, c, 1, kx(c), ky(1), 0); }
      rFleche(g, Y, kx(5), ky(4) - 12, kx(5), ky(1) + 14);
      for (const [r, c] of [[1, "1"], [4, "0"]]) { rond(g, N, kx(6.3), ky(r), 8.5); texte(g, c, kx(6.3), ky(r) + 0.5, 13, Y); }
      if (!haut) { const p = sur(A, ua); rJeton(g, p[0], p[1], rot(p[2]), 1 - 0.7 * borne((t - monte) / 0.15), a); } else { const p = sur(Bp, ub); rJeton(g, p[0], p[1], -rot(p[2]), 0.3 + 0.7 * borne((t - monte - 0.15) / 0.2), a); }
      rVerdict(g, 40, 60, true, t - monte - 1.95);
    } },
    biofilm: { titre: "Évitez la traînée", texte: "Le biofilm laisse une traînée gluante : elle ralentit.", dessin(g, L, H, s) {
      const P = 3.2, t = s % P, plan = ["########", "#      #", "########", "########", "#      #", "########"], a = fondu(t, P);
      rSalle(g, plan, SOLS.clair, ["#ECD567", "#C4AC45"]);
      const bx = mel(2.6, 6.3, t / 2.6), x1 = mel(1.2, 6, t / 1.4), x2 = mel(1.2, 3.4, t / 2.8);
      g.fillStyle = "#7FA83A"; for (let c = 1.4; c < bx - 0.3; c += 0.55) { g.globalAlpha = 0.7 * a; g.beginPath(); g.ellipse(kx(c), ky(4) + 1, 8, 6.4, 0, 0, 6.3); g.fill(); } g.globalAlpha = 1;
      rGerme(g, 4, bx, 4, { tv: t, vx: -1, a }); rJeton(g, x2, 4, rot(x2), 1, a); rJeton(g, x1, 1, rot(x1), 1, a);
      rVerdict(g, 130, 48, true, 1); rVerdict(g, 30, 68, false, 1);
    } },
    eliminer: { titre: "Éliminez les germes", texte: "Lingette, puis foncez : il en faut deux. Elle revient.", dessin(g, L, H, s) {
      const P = 3.8, t = s % P, plan = ["########", "########", "#      #", "#      #", "########", "########"], pris = 0.7, a = fondu(t, P), n = t < 1.35 ? 0 : t < 2.2 ? 1 : 2, jx = mel(1.2, 5.6, t / 2.4);
      rSalle(g, plan, SOLS.gris); rBrume(g, t >= pris ? Math.min(1, (P - 0.5 - t) * 2) : 0); if (t < pris) dObjet(g, 2, 2, 3, kx(2.2), ky(2.5), Math.sin(s * 5));
      [3.7, 5.3].forEach((c, i) => { const q = 1.35 + i * 0.85; if (t < q) rGerme(g, [2, 0, 1][i], c, 2.5, { fige: t >= pris, sens: -1, tv: t, vx: -1, a }); else rAnneau(g, kx(c), ky(2.5), Y, (t - q) / 0.5); });
      rJeton(g, Math.min(5.6, jx), 2.5, rot(jx), 1, a); for (let i = 0; i < 2; i++) { rond(g, N, 68 + i * 24, 22, 10); rond(g, i < n ? "#1B8F58" : "rgba(255,255,255,.25)", 68 + i * 24, 22, 8); if (i < n) { g.strokeStyle = C; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(64 + i * 24, 22); g.lineTo(67 + i * 24, 25.5); g.lineTo(72 + i * 24, 18.5); g.stroke(); } }
    } },
    ordre: { titre: "Suivez les numéros", texte: "Le flacon 1, puis le 2, puis le 3. Pas dans le désordre.", dessin(g, L, H, s) {
      const P = 3.8, t = s % P, plan = ["########", "#      #", "# #### #", "# #### #", "#      #", "########"], pts = [1, 4, 1, 1, 6, 1, 6, 4, 3.4, 4], u = t / 3.1, p = sur(pts, u), a = fondu(t, P), F = [[1, 1.4], [6, 1], [4, 4]];
      rSalle(g, plan, SOLS.bleu); const pris = F.map(q => passe(pts, u)(q[0], Math.round(q[1]))), n = pris.indexOf(false);
      F.forEach((q, i) => { if (pris[i]) return; const x = kx(q[0]), y = ky(q[1]), bon = i === n; if (bon) rAnneau(g, x, y, O, (s * 0.9) % 1); g.save(); g.globalAlpha = bon ? 1 : 0.6; dObjet(g, 7, 0, 0, x, y, 0); g.restore(); rond(g, bon ? O : N, x + 8, y - 8, 7); texte(g, String(i + 1), x + 8, y - 7.5, 10.5, bon ? N : C); });
      rJeton(g, p[0], p[1], rot(p[2]), 1, a); rVerdict(g, 80, 60, true, t - 3.1);
    } },
    courant: { titre: "Rétablissez le courant", texte: "Chaque disjoncteur touché rend de la lumière.", dessin(g, L, H, s) {
      const P = 3.6, t = s % P, plan = ["########", "#......#", "#.####.#", "#.####.#", "#......#", "########"], pts = [1, 4, 1, 1, 6, 1], u = t / 2.6, p = sur(pts, u), pr = passe(pts, u), a = fondu(t, P), n = (pr(1, 1) ? 1 : 0) + (pr(6, 1) ? 1 : 0);
      rSalle(g, plan, SOLS.gris, ["#8FC7E8", "#5C97BF"]); rEtiq(g, plan, (c, r) => pr(c, r) || r === 1 && (c === 1 || c === 6)); if (!pr(1, 1)) dObjet(g, 8, 0, 0, kx(1), ky(1), 0); if (!pr(6, 1)) dObjet(g, 8, 0, 0, kx(6), ky(1), 0);
      rJeton(g, p[0], p[1], rot(p[2]), 1, a); const jx = kx(p[0]), jy = ky(p[1]), ray = 40 + n * 42, gr = g.createRadialGradient(jx, jy, ray * 0.4, jx, jy, ray); gr.addColorStop(0, "rgba(14,4,46,0)"); gr.addColorStop(1, "rgba(14,4,46," + (n > 1 ? 0.3 : 0.94) + ")"); g.fillStyle = gr; g.fillRect(0, 0, 160, 120); if (n < 2) { dObjet(g, 8, 0, 0, kx(6), ky(1), 0); if (!n) dObjet(g, 8, 0, 0, kx(1), ky(1), 0); }
      rVerdict(g, 80, 60, true, t - 2.6);
    } },
    colis: { titre: "Rapportez les colis", texte: "Prenez le colis, puis ramenez-le au sas de départ.", dessin(g, L, H, s) {
      const P = 3.8, t = s % P, plan = ["########", "#      #", "# #### #", "# #### #", "#      #", "########"], pts = [1, 4, 6, 4, 6, 1, 6, 4, 1, 4], u = t / 3.1, p = sur(pts, u), a = fondu(t, P), pris = u >= 0.4, rendu = u >= 1;
      rSalle(g, plan, SOLS.clair); g.fillStyle = "#FCE3D2"; g.strokeStyle = O; g.lineWidth = 2; g.beginPath(); g.roundRect(kx(1) - 9, ky(4) - 9, 18, 18, 4); g.fill(); g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]); if (pris && !rendu) rAnneau(g, kx(1), ky(4), O, (s * 0.9) % 1);
      if (!pris) { rAnneau(g, kx(6), ky(1), O, (s * 0.9) % 1); dObjet(g, 9, 0, 0, kx(6), ky(1), 0); } rJeton(g, p[0], p[1], rot(p[2]), 1, a); if (pris) { g.save(); g.globalAlpha = a; dObjet(g, 9, 0, 0, kx(p[0]), ky(p[1]) - 15, 0); g.restore(); }
      rVerdict(g, 80, 60, true, t - 3.1);
    } },
    cuirasse: { titre: "Gare au cuirassé", texte: "Figé, il se réveille bien avant les autres.", dessin(g, L, H, s) {
      const P = 3.6, t = s % P, plan = ["########", "#      #", "# ##   #", "#      #", "#      #", "########"], a = fondu(t, P), reveil = 1.0, tue = 2.0;
      rSalle(g, plan, SOLS.bleu); rBrume(g, Math.min(1, (P - 0.5 - t) * 2));
      const pj = sur([1.3, 4, 5.8, 4], t / tue), k = borne((t - reveil) / 2.2), rx = mel(5.5, 4.2, k), ry = mel(1.3, 3.2, k);
      if (t < tue) rGerme(g, 0, 5.8, 4, { fige: true, a }); else rAnneau(g, kx(5.8), ky(4), Y, (t - tue) / 0.5);
      rGerme(g, 5, rx, ry, { fige: t < reveil, tv: t, vx: -0.4, vy: 1, a });
      if (t >= reveil && t < reveil + 0.9) { g.save(); g.globalAlpha = a; texte(g, "!", kx(rx) + 13, ky(ry) - 13, 17, R); g.restore(); }
      rJeton(g, pj[0], pj[1], rot(pj[2]), 1, a);
      rVerdict(g, kx(5.8), ky(4) - 22, true, t - tue);
    } },
    garde: { titre: "Tenez la garde", texte: "Un germe de plus, figé moins longtemps. Tout ramasser.", dessin(g, L, H, s) {
      const P = 3.6, t = s % P, plan = ["########", "#......#", "#.#..#.#", "#.#..#.#", "#......#", "########"], pts = [3.5, 4, 1, 4, 1, 1, 6, 1, 6, 3.2], u = t / 3.3, p = sur(pts, u), a = fondu(t, P), k = borne(t / 3.3);
      rSalle(g, plan, SOLS.gris, ["#E5B4D9", "#BD86B0"]); rEtiq(g, plan, passe(pts, u));
      rGerme(g, 0, mel(6, 3, k), 4, { tv: t, vx: -1, sens: -1, a }); rGerme(g, 1, mel(3.5, 3.5, k), mel(1.2, 3.2, k), { tv: t, vy: 1, a }); rGerme(g, 5, 6, mel(4, 3.6, k), { tv: t, vy: -1, a });
      rJeton(g, p[0], p[1], rot(p[2]), 1, a);
    } },
  };
  const PAR_PLAN = { flux: "flux", passeplats: "passeplat", panne: "noir", etages: "etages", alerte: "cuirasse" };
  function regles(n) {
    const c = (...k) => k.map(x => CARTES[x]);
    if (n <= 0) return c("glisser", "ramasser", "fuir", "lingette");
    if (n < 8) return [c("badge", "uv"), c("embusque", "eliminer"), c("flux", "ordre"), c("passeplat", "sporule"), c("noir", "courant"), c("etages", "biofilm"), c("cuirasse", "colis")][n - 1];
    const d = def(n), cle = PAR_PLAN[d.plan];                             // les gardes : la salle du jour, et le noir s'il tombe
    return !cle ? c("garde") : d.noir && cle !== "noir" ? c(cle, "noir") : c(cle);
  }

  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le labyrinthe de la ZAC. Guidez le jeton avec les flèches ou les touches Z, Q, S, D, ou en glissant le doigt dans la direction voulue. Ramassez toutes les étiquettes, évitez les germes.");
    const memoire = opt.memoire || {}, s = creer(opt.niveau, memoire.vies, opt.graine), D = s.D, { NC, NR, NK, NE } = s;
    root.PharmacoArcadeNiveaux.labyrinthe._etat = s;                       // pour les bancs d'essai seulement
    const tactile = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches, reduit = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const T = Math.min(34, Math.floor(Math.min(W / NC, (H - HB - 4) / NR))), X0 = Math.round((W - NC * T) / 2), Y0 = HB + Math.round((H - HB - NR * T) / 2), K = T / 24;
    const X = c => X0 + c * T, YH = r => Y0 + r * T, cx = c => X0 + c * T + T / 2, cy = r => Y0 + r * T + T / 2;
    let clos = false, rendu = false, tFin = 0, vuP = 0, minuterie = 0, ancre = null, fiche = !!opt.fiche, attente = opt.fiche === false;   // sans fiche (la salle montre les règles) : le chrono attend le premier geste
    const TOUCHES = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, z: 0, w: 0, d: 1, s: 2, q: 3, a: 3 };
    const enfonce = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "")) return;
      const d = TOUCHES[e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (fiche && (d !== undefined || e.key === " " || e.key === "Enter")) { e.preventDefault(); fiche = false; return; }
      if (attente && (e.key === " " || e.key === "Enter")) { e.preventDefault(); attente = false; return; }
      if (d === undefined) return;
      e.preventDefault(); attente = false; s.j.veut = d;
    };
    // Au doigt ou à la souris : un glissement donne la direction (plusieurs virages sans lever le doigt) ;
    // un simple appui vise le point touché par rapport au jeton.
    const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.width * W]; };
    const vers = (dx, dy) => { s.j.veut = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); };
    const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (fiche) { fiche = false; return; } attente = false; try { cv.setPointerCapture(e.pointerId); } catch (_) { } const p = point(e); ancre = { id: e.pointerId, x: p[0], y: p[1], glisse: false }; };
    const bouge = e => {
      if (!ancre || e.pointerId !== ancre.id) return;
      const p = point(e), dx = p[0] - ancre.x, dy = p[1] - ancre.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= 16) { vers(dx, dy); ancre.x = p[0]; ancre.y = p[1]; ancre.glisse = true; }
    };
    const relache = e => {
      if (!ancre || e.pointerId !== ancre.id) return;
      if (!ancre.glisse && e.type === "pointerup") { const q = pos(s.j), dx = ancre.x - cx(q[0]), dy = ancre.y - cy(q[1]); if (Math.max(Math.abs(dx), Math.abs(dy)) > 10) vers(dx, dy); }
      ancre = null;
    };
    const menu = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", relache); cv.addEventListener("pointercancel", relache); cv.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", enfonce);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", relache); cv.removeEventListener("pointercancel", relache); cv.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", enfonce);
    };

    // ----- Le décor : une salle vue de haut, en léger relief, dessinée une fois par étage dans deux images :
    // le fond (sol, lumière, ombres portées, mobilier) et le mobilier seul, reposé par-dessus ce qui passe derrière lui.
    const GENRES = [["#B9A6F0", "#8873D2"], ["#8FC7E8", "#5C97BF"], ["#D9DFE7", "#9BA7B7"], ["#FFFBF2", "#DDCFAF"], ["#ECD567", "#C4AC45"], ["#E5B4D9", "#BD86B0"]];
    function etage(e) {
      const code = (c, r) => (c >= 0 && c < NC && r >= 0 && r < NR ? s.grille[e * NK + c + r * NC] : 0), mur = (c, r) => code(c, r) === 0, dans = (c, r) => c >= 0 && c < NC && r >= 0 && r < NR;
      const plein = (c, r) => dans(c, r) && mur(c, r);
      const bord = (c, r) => !dans(c, r) || mur(c, r);                     // hors de la salle : comme un mur, rien à border
      const meuble = new Int16Array(NK).fill(-1), meubles = [];
      for (let k = 0; k < NK; k++) {
        if (meuble[k] >= 0 || !plein(k % NC, Math.floor(k / NC))) continue;
        const f = [k], id = meubles.length; meuble[k] = id;
        for (let i = 0; i < f.length; i++) { const x = f[i] % NC, y = (f[i] - x) / NC; for (const [dx, dy] of DIRS) { const n = f[i] + dx + dy * NC; if (plein(x + dx, y + dy) && meuble[n] < 0) { meuble[n] = id; f.push(n); } } }
        meubles.push(f);
      }
      const genre = meubles.map((f, i) => (i === 0 ? 0 : f.length >= 6 ? 1 : f.length >= 4 ? 2 + (i + s.n) % 2 : 4 + (i + s.n) % 2));
      const teinte = (c, r) => GENRES[genre[meuble[c + r * NC]]], sol = s.P.sol[e] || s.P.sol[0];
      function decor(g, complet) {
        g.setTransform(ECH, 0, 0, ECH, 0, 0); g.lineJoin = g.lineCap = "round";
        const cases = fn => { for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) if (mur(c, r)) fn(c, r, X(c), YH(r)); };
        if (complet) {
          g.fillStyle = N; g.fillRect(0, 0, W, H);
          for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { g.fillStyle = sol[(c + r) % 2]; g.fillRect(X(c), YH(r), T, T); }                // le sol, en dalles
          g.save(); g.beginPath(); g.rect(X0, Y0, NC * T, NR * T); g.clip();                                                           // la lumière reste dans la salle
          for (const [fx, fy] of [[0.27, 0.3], [0.73, 0.3], [0.27, 0.74], [0.73, 0.74]]) {                                                      // les plafonniers
            const lx = X0 + NC * T * fx, ly = Y0 + NR * T * fy, gr = g.createRadialGradient(lx, ly, 4, lx, ly, 96); gr.addColorStop(0, "rgba(255,255,255,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = gr; g.fillRect(lx - 96, ly - 96, 192, 192);
          }
          g.restore();
          for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
            const i = e * NK + c + r * NC, k = s.grille[i], x = cx(c), y = cy(r), f = s.flux[i];
            if (f >= 0) { g.fillStyle = "rgba(143,199,232,.5)"; g.fillRect(X(c), YH(r), T, T); }                                                // le flux d'air : une bande bleutée
            if (k === 2) { g.fillStyle = "rgba(236,119,57,.22)"; g.fillRect(X(c), YH(r), T, T); g.strokeStyle = O; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.strokeRect(X(c) + 2, YH(r) + 2, T - 4, T - 4); g.setLineDash([]); }
            if (k === 3) {                                                 // le passe-plat : une trappe à double porte
              const coul = s.P.e[e][r][c] === "a" ? O : "#4D6FD0";
              g.fillStyle = "#2B2F45"; g.strokeStyle = coul; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - T / 2 + 3, y - T / 2 + 3, T - 6, T - 6, 5); g.fill(); g.stroke();
              g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x + 2, y - 3); g.lineTo(x + 5, y); g.lineTo(x + 2, y + 3); g.moveTo(x - 2, y - 3); g.lineTo(x - 5, y); g.lineTo(x - 2, y + 3); g.stroke();
            }
            if (k === 4) {                                                 // le monte-charge : une plaque et ses deux flèches
              g.fillStyle = "#C9CFDA"; g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - T / 2 + 2.5, y - T / 2 + 2.5, T - 5, T - 5, 4); g.fill(); g.stroke();
              g.fillStyle = Y; g.fillRect(x - T / 2 + 4, y - T / 2 + 4, T - 8, 3); g.fillRect(x - T / 2 + 4, y + T / 2 - 7, T - 8, 3);
              g.strokeStyle = N; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 4, y - 1); g.lineTo(x - 4, y - 6); g.moveTo(x - 6.5, y - 3.5); g.lineTo(x - 4, y - 6); g.lineTo(x - 1.5, y - 3.5); g.moveTo(x + 4, y + 1); g.lineTo(x + 4, y + 6); g.moveTo(x + 1.5, y + 3.5); g.lineTo(x + 4, y + 6); g.lineTo(x + 6.5, y + 3.5); g.stroke();
            }
          }
          if (s.dep.e === e) {                                             // le sas d'entrée du jeton
            const sx = cx(s.dep.c), sy = cy(s.dep.r);
            g.fillStyle = "#FCE3D2"; g.beginPath(); g.roundRect(sx - 11, sy - 11, 22, 22, 5); g.fill();
            g.strokeStyle = O; g.lineWidth = 2; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
            texte(g, "SAS", sx, sy + 0.5, 8, O);
          }
          for (const o of s.bouches) {                                     // les bouches d'aération d'où sortent les germes
            if (o.e !== e) continue;
            const x = cx(o.c), y = cy(o.r);
            g.fillStyle = "#3A3F55"; g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x - 9, y - 9, 18, 18, 4); g.fill(); g.stroke();
            g.strokeStyle = "#7C849E"; g.lineWidth = 1.4; g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x - 6, y + i * 5); g.lineTo(x + 6, y + i * 5); } g.stroke();
            g.fillStyle = G; g.beginPath(); g.arc(x + 6, y + 9, 2.2, 0, 6.3); g.arc(x + 2.5, y + 10, 1.3, 0, 6.3); g.fill();
          }
          g.save(); g.shadowColor = "rgba(38,7,109,.4)"; g.shadowBlur = 7 * ECH; g.shadowOffsetX = 3 * ECH; g.shadowOffsetY = 5 * ECH;         // les ombres portées
          g.fillStyle = "#59607A"; g.beginPath(); cases((c, r, x, y) => g.rect(x, y, T, T)); g.fill(); g.restore();
        }
        cases((c, r, x, y) => {
          const coul = teinte(c, r), bas = !bord(c, r + 1), cloison = coul === GENRES[0];
          if (bas) { g.fillStyle = coul[1]; g.fillRect(x, y + T - HM, T, HM); }
          g.fillStyle = cloison ? N : coul[0]; g.fillRect(x, y - HM, T, T + (bas ? 0 : dans(c, r + 1) ? 0.6 : HM + 0.6));
        });
        // La cloison de la salle : dehors il fait sombre, seul son chant clair borde la pièce.
        g.strokeStyle = GENRES[0][0]; g.lineWidth = 7; g.lineCap = "butt"; g.beginPath();
        cases((c, r, x, y) => {
          if (teinte(c, r) !== GENRES[0]) return;
          const yt = y - HM, ouvert = (a, b) => dans(a, b) && !mur(a, b);
          if (ouvert(c + 1, r)) { g.moveTo(x + T - 3.5, yt - 3.5); g.lineTo(x + T - 3.5, yt + T + 3.5); }
          if (ouvert(c - 1, r)) { g.moveTo(x + 3.5, yt - 3.5); g.lineTo(x + 3.5, yt + T + 3.5); }
          if (ouvert(c, r + 1)) { g.moveTo(x - 3.5, yt + T - 3.5); g.lineTo(x + T + 3.5, yt + T - 3.5); }
          if (ouvert(c, r - 1)) { g.moveTo(x - 3.5, yt + 3.5); g.lineTo(x + T + 3.5, yt + 3.5); }
        });
        g.stroke(); g.lineCap = "round";
        // Les arêtes : contour foncé, pli entre dessus et façade, liseré de lumière côté nord.
        g.strokeStyle = N; g.lineWidth = 2; g.beginPath();
        cases((c, r, x, y) => {
          const yt = y - HM, bas = !bord(c, r + 1), yb = bas ? y + T : y + T - HM;
          if (!bord(c - 1, r)) { g.moveTo(x, yt); g.lineTo(x, yb); }
          if (!bord(c + 1, r)) { g.moveTo(x + T, yt); g.lineTo(x + T, yb); }
          if (!bord(c, r - 1)) { g.moveTo(x, yt); g.lineTo(x + T, yt); }
          if (bas) { g.moveTo(x, y + T); g.lineTo(x + T, y + T); }
        });
        g.stroke();
        g.strokeStyle = "rgba(38,7,109,.4)"; g.lineWidth = 1.2; g.beginPath();
        cases((c, r, x, y) => { if (!bord(c, r + 1)) { g.moveTo(x + 1, y + T - HM); g.lineTo(x + T - 1, y + T - HM); } }); g.stroke();
        g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.5; g.beginPath();
        cases((c, r, x, y) => { if (!bord(c, r - 1)) { g.moveTo(x + (bord(c - 1, r) ? 0 : 3), y - HM + 2.6); g.lineTo(x + T - (bord(c + 1, r) ? 0 : 3), y - HM + 2.6); } }); g.stroke();
        // Ce qui traîne sur le mobilier.
        meubles.forEach((f, i) => {
          if (!i) return;
          const cs = f.map(k => k % NC), rs = f.map(k => Math.floor(k / NC)), c0 = Math.min(...cs), c1 = Math.max(...cs), r0 = Math.min(...rs), r1 = Math.max(...rs);
          const x0 = X(c0), y0 = YH(r0) - HM, w = (c1 - c0 + 1) * T, h = (r1 - r0 + 1) * T, rect = f.length === (c1 - c0 + 1) * (r1 - r0 + 1), ge = genre[i];
          g.strokeStyle = N; g.lineWidth = 1.2;
          if (ge === 1 && rect) {                                          // l'isolateur : sa vitre, ses ronds de gants
            g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.roundRect(x0 + 5, y0 + 5, w - 10, h - 10, 5); g.fill(); g.stroke();
            g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 11, y0 + h - 12); g.lineTo(x0 + 24, y0 + 11); g.moveTo(x0 + 20, y0 + h - 12); g.lineTo(x0 + 29, y0 + 17); g.stroke();
            g.fillStyle = N; for (let c = c0; c <= c1; c++) { g.beginPath(); g.arc(X(c) + 7, y0 + h + 3.6, 2.1, 0, 6.3); g.arc(X(c) + 17, y0 + h + 3.6, 2.1, 0, 6.3); g.fill(); }
          } else if (ge === 3 && rect) {                                   // l'armoire : deux portes, deux poignées, une boîte posée dessus
            g.beginPath(); g.moveTo(x0 + w / 2, y0 + 4); g.lineTo(x0 + w / 2, y0 + h - 3); g.stroke();
            g.fillStyle = O; g.beginPath(); g.roundRect(x0 + 6, y0 + 6, 13, 9, 2); g.fill(); g.stroke();
            g.fillStyle = N; g.beginPath(); g.arc(x0 + w / 2 - 4, y0 + h + 3.4, 1.5, 0, 6.3); g.arc(x0 + w / 2 + 4, y0 + h + 3.4, 1.5, 0, 6.3); g.fill();
          } else if (ge === 4 && rect) {                                   // le bac jaune : son couvercle et son orifice
            g.beginPath(); g.roundRect(x0 + 4, y0 + 4, w - 8, h - 8, 4); g.stroke();
            g.fillStyle = N; g.beginPath(); g.arc(x0 + w / 2, y0 + 12, 4, 0, 6.3); g.fill();
          } else f.forEach((k, n) => {                                     // paillasse ou chariot : flacons, poches, plateaux
            const x = X(k % NC) + T / 2, y = YH(Math.floor(k / NC)) + T / 2 - HM, q = (k + i) % 3;
            if (q === 0) { g.fillStyle = C; g.beginPath(); g.roundRect(x - 4, y - 4, 8, 10, 2); g.fill(); g.stroke(); g.fillStyle = [O, G, V][n % 3]; g.fillRect(x - 3, y - 7, 6, 3.5); g.strokeRect(x - 3, y - 7, 6, 3.5); }
            else if (q === 1) { g.fillStyle = B; g.beginPath(); g.roundRect(x - 6, y - 5, 12, 11, 3); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x - 3.5, y - 2.5, 7, 3); }
            else { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 7, y + 5); g.lineTo(x + 2, y - 6); g.moveTo(x - 1, y + 6); g.lineTo(x + 7, y - 4); g.stroke(); g.strokeStyle = N; g.lineWidth = 1.2; }
          });
        });
      }
      const toile = complet => { const c = document.createElement("canvas"); c.width = W * ECH; c.height = H * ECH; decor(c.getContext("2d"), complet); return c; };
      return { fond: toile(true), murs: toile(false) };
    }
    const ETAGES = []; for (let e = 0; e < NE; e++) ETAGES.push(etage(e));
    // Repose le mobilier de la rangée du dessous par-dessus ce qui vient d'être dessiné : le relief cache le bas des personnages.
    const derriere = (x, rang) => { const sx = Math.max(0, Math.min(W - 44, x - 22)), sy = YH(rang + 1) - HM; if (rang + 1 < NR && sy + T <= H) ctx.drawImage(ETAGES[s.j.e].murs, sx * ECH, sy * ECH, 44 * ECH, T * ECH, sx, sy, 44, T); };
    const nuit = D.noir ? document.createElement("canvas") : null; if (nuit) { nuit.width = W; nuit.height = H; }

    // ----- Les effets : étincelles, anneaux, bulles, confettis. Purement visuels, ils ne touchent pas au cœur du jeu.
    const parts = [], primes = [];
    let tv = 0, choc = -9, tSerie = -9, dit = "", tDit = -9, fondu = 0, avEtiq = 0, tUv = -9, uvX = 0, uvY = 0, plus = 0, tEtiq = -9, vEtiq = 0;
    // Ce qui s'affiche est exactement ce qui est gagné : « plus » additionne tout ce qui a été montré, le banc le compare au score du haut.
    const payer = (t, v) => { plus += v || 0; return v ? t + " +" + v : t; };
    const flotte = (x, y, t, v, coul) => primes.push([x, y, tv, payer(t, v), coul || Y]);
    const SUITES = { flacons: n => "Encore " + n + " flacons témoins !", ordre: n => n + " flacons, dans l'ordre !", elim: n => n + " germes à éliminer !", colis: n => n + " colis à rapporter au sas !" };
    const jet = (x, y, n, coul, v, g, vie) => { if (reduit) return; for (let i = 0; i < n && parts.length < 170; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.65); parts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w, t: 0, vie: vie * (0.7 + Math.random() * 0.6), coul, g, r: 1.4 + Math.random() * 2, a }); } };
    const anneau = (x, y, coul, v, vie) => { if (!reduit) parts.push({ x, y, vx: v, vy: 0, t: 0, vie, coul, g: 1, r: 4, a: 0 }); };
    const confettis = n => { if (reduit) return; for (let i = 0; i < n && parts.length < 200; i++) parts.push({ x: 20 + Math.random() * 320, y: 30 - Math.random() * 60, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 90, t: 0, vie: 2.2 + Math.random(), coul: [Y, O, P, V, G, B][i % 6], g: 2, r: 3 + Math.random() * 2, a: Math.random() * 6 }); };
    const SERIES_DITES = { 10: "Belle série !", 20: "Cadence de production !", 35: "Série en or !", 50: "Libération express !" };
    const dire = t => { dit = t; tDit = tv; };
    function effets(dt) {
      tv += dt; if (fondu > 0) fondu -= dt;
      const q = pos(s.j), hx = cx(q[0]), hy = cy(q[1]);
      if (s.etiq > avEtiq) {
        avEtiq = s.etiq; tSerie = tv; if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.evt("etiquette", { combo: s.serie, cote: hx / 180 - 1 });
        jet(hx, hy, 3, Y, 60, 0, 0.4); if (s.serie % 5 === 0) { anneau(hx, hy, s.serie >= 20 ? O : Y, 70, 0.35); vib("tic"); }
        if (SERIES_DITES[s.serie]) { dire(SERIES_DITES[s.serie] + " ×" + s.serie); jet(hx, hy, 14, O, 120, 0, 0.6); vib("bravo"); }
      }
      for (const e of s.evts.splice(0)) {
        if (e.k === "etiq") { plus += e.pts; vEtiq = e.pts; tEtiq = tv; continue; }
        if (e.k === "serie") { flotte(hx, hy, "Série de " + e.nb, e.pts, O); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.evt("serie", { combo: e.nb }); continue; }
        if (e.k === "suite") { dire(SUITES[e.quoi](e.nb) + " +" + e.plus + " s"); if (e.rendue) primes.push([hx, hy, tv, "Une tenue propre", G]); vib("bravo"); anneau(hx, hy, Y, 200, 0.6); jet(hx, hy, 16, Y, 130, 0, 0.7); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.evt("suite", { cote: hx / 180 - 1 }); continue; }
        if (e.k === "flacon" || e.k === "courant" || e.k === "livre") { flotte(hx, hy, e.k === "flacon" ? "Flacon " + e.nb : e.k === "courant" ? "Disjoncteur " + e.nb + " sur " + s.courant : "Colis livré", e.pts); vib("ok"); anneau(hx, hy, Y, 120, 0.4); jet(hx, hy, 12, e.k === "livre" ? B : Y, 100, 0, 0.6); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.evt(e.k, { cote: hx / 180 - 1, rang: e.nb }); continue; }
        if (DIT[e.k]) dire(DIT[e.k]); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.evt(e.k, { cote: hx / 180 - 1 });
        if (e.k === "prise") { vib("rate"); choc = tv; if (e.e === s.j.e || s.fini) { jet(cx(e.x), cy(e.y), 22, R, 170, 0, 0.7); jet(cx(e.x), cy(e.y), 10, G, 110, 0, 0.7); anneau(cx(e.x), cy(e.y), R, 150, 0.45); } }
        else if (e.k === "lingette") { vib("ok"); anneau(hx, hy, G, 420, 0.7); anneau(hx, hy, "#fff", 300, 0.6); jet(hx, hy, 18, "#fff", 90, 3, 1.1); }
        else if (e.k === "uv") { vib("ok"); tUv = tv; uvX = hx; uvY = hy; anneau(hx, hy, V, RA.uv * T / 0.5, 0.5); }
        else if (e.k === "elim") { vib("coup"); dire("Germe éliminé !"); if (e.e === s.j.e) { const x = cx(e.x), y = cy(e.y); jet(x, y, 12, "#fff", 80, 3, 0.8); jet(x, y, 10, G, 130, 0, 0.6); anneau(x, y, G, 90, 0.35); flotte(x, y, "Éliminé !", e.pts); } else plus += e.pts; }
        else if (e.k === "tenue" || e.k === "sablier" || e.k === "badge") { vib("ok"); anneau(hx, hy, Y, 120, 0.4); jet(hx, hy, 10, Y, 90, 0, 0.6); }
        else if (e.k === "etage") { fondu = 0.3; vib("tic"); }
        else if (e.k === "passe") { vib("tic"); anneau(hx, hy, O, 90, 0.3); }
        else if (e.k === "lot") { vib("bravo"); confettis(70); }
      }
      if (s.fige > 0 && !clos && Math.random() < 0.35) jet(X0 + Math.random() * NC * T, YH(1) + Math.random() * (NR - 2) * T, 1, "#fff", 12, 3, 1.6);
      for (const p of parts) { p.t += dt; if (p.g === 1) p.r += p.vx * dt; else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g === 0) { p.vx *= 0.94; p.vy = p.vy * 0.94 + 90 * dt; } else if (p.g === 3) p.vy = p.vy * 0.96 - 40 * dt; else p.a += dt * 7; } }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t >= parts[i].vie) parts.splice(i, 1);
    }
    function particules() {
      for (const p of parts) {
        const k = 1 - p.t / p.vie;
        ctx.globalAlpha = Math.min(1, k * 1.6);
        if (p.g === 1) { ctx.strokeStyle = p.coul; ctx.lineWidth = 1 + 4 * k; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.stroke(); }
        else if (p.g === 2) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.coul; ctx.fillRect(-p.r, -p.r * 0.5 * Math.cos(p.a * 1.7), p.r * 2, p.r * Math.cos(p.a * 1.7)); ctx.restore(); }
        else if (p.g === 3) { ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.strokeStyle = "rgba(38,7,109,.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 1, 0, 6.3); ctx.fill(); ctx.stroke(); }
        else { ctx.fillStyle = p.coul; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.7), 0, 6.3); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }

    // ----- Les personnages.
    // Le jeton : le logo de la pharmacotechnie sur une rondelle épaisse, qui roule en avançant.
    let roule = 0, vieux = null;
    function jeton(x, y) {
      if (vieux) { const d = (x - vieux[0]) + (y - vieux[1]); if (Math.abs(d) < T) roule += d / (14 * K); }   // il roule sans glisser
      vieux = [x, y];
      const abri = s.abri > 0 && !clos;
      ctx.fillStyle = "rgba(38,7,109,.26)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 11.5 * K, 13.5 * K, 4.2 * K, 0, 0, 6.3); ctx.fill();
      if (s.serie >= 10 && tv - tSerie < RA.serie) { const gr = ctx.createRadialGradient(x, y, 8, x, y, 24 * K); gr.addColorStop(0, s.serie >= 20 ? "rgba(236,119,57,.55)" : "rgba(236,213,103,.6)"); gr.addColorStop(1, "rgba(236,213,103,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 24 * K, 0, 6.3); ctx.fill(); }
      ctx.save(); ctx.translate(x, y - 2); ctx.scale(K, K);
      if (abri) { ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, 18, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 0.6; }   // à l'abri : un halo pointillé, sans clignotement
      dJeton(ctx, roule);
      if (s.porte) { ctx.translate(0, -17); dObjet(ctx, 9, 0, 0, 0, 0, 0); }
      ctx.restore();
    }
    // Les germes : bacille (pisteur), staphylocoque (embusqué), moisissure (vagabond), spore (sporulé), biofilm, résistant cuirassé.
    function germe(g, x, y) {
      const dort = g.attente > 0, fige = g.fige > 0 && !dort, k = g.type, vif = !dort && !fige && !reduit && !clos, sprint = k === 3 && g.mode === 1, las = k === 3 && g.mode === 2;
      const saut = vif && !las ? -Math.abs(Math.sin(tv * (sprint ? 14 : 9) + k * 2)) * 3 : 0, e = dort ? 0.6 : 1;
      const q = pos(s.j), dx = cx(q[0]) - x, dy = cy(q[1]) - y, dh = Math.hypot(dx, dy) || 1, rx = dx / dh * 1.3, ry = dy / dh * 1.1;
      ctx.fillStyle = "rgba(38,7,109,.24)"; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 8.5 * K, (9 + saut) * e * K, 3.2 * e * K, 0, 0, 6.3); ctx.fill();
      ctx.save(); ctx.translate(x, y + saut - 1); ctx.scale(e * K, e * K);
      if (dort) ctx.globalAlpha = 0.6;
      dGerme(ctx, k, { fige, sprint, las, vif, sens: g.d === 3 ? -1 : 1, tv, rx, ry, reduit });
      ctx.restore();
    }
    const objet = (o, c, r, x, y) => dObjet(ctx, o, c, r, x, y, reduit ? 0 : Math.sin(tv * 5 + c));
    const blouse = (x, y, plein) => dBlouse(ctx, x, y, plein);
    function entete() {
      const reste = Math.max(0, s.duree - s.t), part = Math.min(1, reste / s.duree0), parle = !clos && tv - tDit < 1.6 ? dit : "";
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, HB);
      const nv = Math.max(s.viesD, s.vies), pv = nv > 6 ? 13 : 15; for (let i = 0; i < nv; i++) blouse(12 + i * pv, 14, i < s.vies);
      if (s.aBadge) { ctx.globalAlpha = s.badge ? 1 : 0.3; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(W - 62, 7, 11, 14, 2); ctx.fill(); ctx.fillStyle = O; ctx.fillRect(W - 60.5, 9, 8, 4); ctx.globalAlpha = 1; }
      texte(ctx, Math.ceil(reste) + " s", W - 8, 15, 15, reste < 10 ? O : C, "right");
      const ph = (D.suite || [])[s.phase], quoi = clos ? "" : !ph ? s.reste ? pl(s.reste, "étiquette", "étiquettes") + (s.courant > s.allumes ? ", " + pl(s.courant - s.allumes, "disj.", "disj.") : "") : pl(s.courant - s.allumes, "disjoncteur", "disjoncteurs") : s.porte ? "Colis au sas !" : { flacons: "Flacons ", ordre: "Flacon n° ", elim: "Germes ", colis: "Colis " }[ph.k] + (ph.k === "ordre" ? s.suivant : s.fP) + (ph.k === "ordre" ? ", " + s.nP + " en tout" : " sur " + s.nP);
      texte(ctx, parle || (NE > 1 && !clos ? (s.j.e ? "Étage · " : "Rez-de-ch. · ") : "") + quoi, (nv * pv + 8 + W - (s.aBadge ? 68 : 50)) / 2, 15, parle.length > 24 ? 10 : 12, parle ? Y : V);
      ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.beginPath(); ctx.roundRect(8, 30, W - 16, 7, 3.5); ctx.fill();
      ctx.fillStyle = part > 0.35 ? G : part > 0.15 ? Y : O; ctx.beginPath(); ctx.roundRect(8, 30, Math.max(7, (W - 16) * part), 7, 3.5); ctx.fill();
    }
    function ficheRegles() {
      ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(22, 86, 316, 316, 18); ctx.fill();
      ctx.strokeStyle = V; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(27, 91, 306, 306, 14); ctx.stroke();
      texte(ctx, "Le labyrinthe de la ZAC", 180, 118, 19, Y);
      const L = [[1, tactile ? "Glissez le doigt pour tourner." : "Flèches ou Z Q S D pour tourner.", "Tout ramasser avant la fin du chrono."], [0, "Un germe vous touche :", "une tenue stérile en moins, sur " + RA.vies + "."], [2, "La lingette fige les germes :", "foncez dessus pour les éliminer."], [5, "Plus vite, sans contamination,", "d'une traite : plus de points."]];
      L.forEach(([o, a, b], i) => {
        const y = 164 + i * 52;
        if (o) objet(o, 0, 0, 56, y + (o === 1 ? 3 : 0)); else blouse(56, y, true);
        texte(ctx, a, 80, y - 8, 12.5, C, "left"); texte(ctx, b, 80, y + 9, 12.5, C, "left");
      });
      ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(90, 358, 180, 30, 15); ctx.fill();
      texte(ctx, tactile ? "Touchez pour commencer" : "Une touche pour commencer", 180, 373.5, 12.5, N);
    }
    function dessiner() {
      const e = s.j.e, sec = !reduit && tv - choc < 0.35 ? (0.35 - (tv - choc)) * 16 : 0, q = pos(s.j), jx = cx(q[0]), jy = cy(q[1]);
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (sec) ctx.translate(Math.sin(tv * 90) * sec, Math.cos(tv * 70) * sec * 0.6);   // la contamination secoue la salle
      ctx.drawImage(ETAGES[e].fond, 0, 0, W, H);
      for (let r = 1; r < NR - 1; r++) for (let c = 1; c < NC - 1; c++) {
        const i = e * NK + c + r * NC, f = s.flux[i], x = cx(c), y = cy(r);
        if (s.glu[i] > s.t) { ctx.globalAlpha = Math.min(0.75, (s.glu[i] - s.t) * 0.75); ctx.fillStyle = "#7FA83A"; ctx.beginPath(); ctx.ellipse(x, y + 1, T * 0.42, T * 0.34, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }   // la traînée du biofilm
        if (f >= 0) {                                                      // les chevrons du flux d'air, qui glissent dans son sens
          const ph = reduit ? 0.5 : (tv * 1.4 + (c + r) * 0.31) % 1, dx = DIRS[f][0], dy = DIRS[f][1], px = x + dx * (ph - 0.5) * T * 0.7, py = y + dy * (ph - 0.5) * T * 0.7;
          ctx.globalAlpha = reduit ? 0.6 : Math.sin(ph * Math.PI) * 0.75; ctx.strokeStyle = "#3C7FA8"; ctx.lineWidth = 2; ctx.lineJoin = ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(px - dx * 3 - dy * 4, py - dy * 3 - dx * 4); ctx.lineTo(px + dx * 2, py + dy * 2); ctx.lineTo(px - dx * 3 + dy * 4, py - dy * 3 + dx * 4); ctx.stroke(); ctx.globalAlpha = 1;
        }
        if (s.grille[i] === 2 && !s.badge) {                               // la porte du sas, fermée : un vantail rayé et son lecteur de badge
          ctx.fillStyle = O; trait(ctx, 1.8); ctx.beginPath(); ctx.roundRect(X(c) + 1, YH(r) + 3 - HM, T - 2, T - 2, 3); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(38,7,109,.55)"; ctx.lineWidth = 2; ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 7 - 3, YH(r) + T - 3 - HM); ctx.lineTo(x + k * 7 + 3, YH(r) + 7 - HM); } ctx.stroke();
          ctx.fillStyle = R; ctx.beginPath(); ctx.arc(X(c) + T - 5.5, YH(r) + 8 - HM, 2, 0, 6.3); ctx.fill();
        }
        const o = s.objets[i], bon = o >= 7 && vise(s, i) || s.porte && i === s.dep.e * NK + s.dep.c + s.dep.r * NC;
        if (bon && !clos) { const k = reduit ? 0.5 : (tv * 0.9) % 1; ctx.globalAlpha = reduit ? 0.9 : 1 - k; ctx.strokeStyle = O; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 10 + k * 12, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }   // la cible du moment
        if (o) { if (o === 7 && s.num[i] && !bon) ctx.globalAlpha = 0.62; objet(o, c, r, x, y); ctx.globalAlpha = 1; if (o === 7 && s.num[i]) { ctx.fillStyle = bon ? O : N; ctx.beginPath(); ctx.arc(x + 7, y - 8, 6.4, 0, 6.3); ctx.fill(); texte(ctx, String(s.num[i]), x + 7, y - 7.6, 9.5, bon ? N : C); } }
        if (o === 1 && s.reste <= 5 && !clos) { const k = reduit ? 0.5 : (tv * 1.2 + (c + r) * 0.2) % 1; ctx.globalAlpha = reduit ? 0.8 : 1 - k; ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2.5, 6 + k * 8, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }   // les cinq dernières se signalent
      }
      // Les personnages de l'étage, du fond vers l'avant ; après chacun, le mobilier placé devant lui est reposé.
      const acteurs = s.germes.filter(g => g.e === e).map(g => { const p = pos(g); return [p[1], g, cx(p[0]), cy(p[1])]; });
      acteurs.push([q[1] + 0.01, null, jx, jy]);
      acteurs.sort((a, b) => a[0] - b[0]);
      for (const a of acteurs) { if (a[1]) germe(a[1], a[2], a[3]); else jeton(a[2], a[3]); derriere(a[2], Math.floor(a[0] + 0.5)); }
      if (s.fige > 0 && !clos) { ctx.fillStyle = "rgba(62,155,118," + (0.16 * Math.min(1, s.fige)).toFixed(3) + ")"; ctx.fillRect(X0, Y0, NC * T, NR * T); }   // la brume du bionettoyage, qui se dissipe
      if (tv - tUv < 0.5) { const k = (tv - tUv) / 0.5; ctx.fillStyle = "rgba(185,166,240," + (0.4 * (1 - k)).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(uvX, uvY, RA.uv * T * (reduit ? 1 : 0.4 + 0.6 * k), 0, 6.3); ctx.fill(); }
      if (nuit) {                                                          // la panne de courant : seule la lampe du jeton éclaire
        const g = nuit.getContext("2d"), lum = s.courant ? s.allumes / s.courant : 0, ray = T * ((s.fige > 0 ? 5.2 : 3.3) + 2.4 * lum);   // chaque disjoncteur rend de la lumière
        g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(14,4,46," + (0.95 - 0.55 * lum * lum).toFixed(2) + ")"; g.fillRect(X0, Y0, NC * T, NR * T);
        g.globalCompositeOperation = "destination-out"; const gr = g.createRadialGradient(jx, jy, ray * 0.35, jx, jy, ray); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.beginPath(); g.arc(jx, jy, ray, 0, 6.3); g.fill();
        ctx.drawImage(nuit, 0, 0);
        for (const a of acteurs) {                                         // dans le noir, on devine les yeux des germes réveillés
          if (!a[1] || a[1].attente > 0 || Math.hypot(a[2] - jx, a[3] - jy) < ray * 0.75) continue;
          ctx.fillStyle = a[1].fige > 0 ? "rgba(255,255,255,.5)" : "rgba(236,213,103,.85)"; ctx.beginPath(); ctx.arc(a[2] - 3.2, a[3] - 2, 1.7, 0, 6.3); ctx.arc(a[2] + 3.2, a[3] - 2, 1.7, 0, 6.3); ctx.fill();
        }
      }
      particules();
      for (let i = primes.length - 1; i >= 0; i--) {
        const [px, py, t0, mot, coul] = primes[i], k = (tv - t0) / 0.9;
        if (k >= 1) { primes.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.lineWidth = 3; ctx.strokeStyle = N; ctx.lineJoin = "round";
        ctx.font = "800 13px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const y = Math.max(Y0 + 12, py - 16 - (reduit ? 12 : k * 22)), mx = ctx.measureText(mot).width / 2 + 4, x = Math.max(mx, Math.min(W - mx, px)); ctx.strokeText(mot, x, y); texte(ctx, mot, x, y, 13, coul);
        ctx.globalAlpha = 1;
      }
      if (tv - tEtiq < 0.4 && !clos) { const y = Math.min(H - 14, jy + 22 * K); ctx.globalAlpha = Math.min(1, (0.4 - tv + tEtiq) * 5); ctx.lineWidth = 3; ctx.strokeStyle = N; ctx.lineJoin = "round"; ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeText("+" + vEtiq, jx, y); texte(ctx, "+" + vEtiq, jx, y, 11, C); ctx.globalAlpha = 1; }   // une étiquette, ses points
      if (s.serie >= 5 && tv - tSerie < RA.serie && !clos) {              // la série en cours, au-dessus du jeton
        const x = Math.max(22, Math.min(W - 22, jx)), y = Math.max(Y0 + 16, jy - 25 * K), k = reduit ? 1 : 1 + Math.max(0, 0.18 - (tv - tSerie)) * 2.2;
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
        ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(-17, -8.5, 34, 17, 8.5); ctx.fill();
        texte(ctx, "×" + s.serie, 0, 0.5, 12, s.serie >= 20 ? O : Y);
        ctx.restore();
      }
      ctx.restore();
      const rouge = tv - choc < 0.35 ? (reduit ? 0.14 : (0.35 - (tv - choc)) * 1.1) : 0;
      if (rouge) { ctx.fillStyle = "rgba(216,64,43," + rouge.toFixed(3) + ")"; ctx.fillRect(X0, Y0, NC * T, NR * T); }
      if (fondu > 0) { ctx.fillStyle = "rgba(38,7,109," + Math.min(0.85, fondu * 3).toFixed(3) + ")"; ctx.fillRect(0, HB, W, H - HB); }
      entete();
      if (fiche) ficheRegles();
      if (attente) { ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(70, H - 40, 220, 28, 14); ctx.fill(); texte(ctx, tactile ? "Glissez le doigt pour partir" : "Une flèche, ou glissez, pour partir", 180, H - 25.5, 12.5, Y); }
      if (clos && !rendu) {
        const L = s.primes || [], h = 62 + (L.length ? 20 + L.length * 20 : 34), y0 = 238 - h / 2;
        ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(40, y0, 280, h, 18); ctx.fill();
        texte(ctx, s.reussi ? "Lot complet !" : s.cause === "temps" ? "Chrono écoulé" : "Plus de tenue stérile", 180, y0 + 32, 24, Y);
        if (!L.length) texte(ctx, pl(s.etiq, "étiquette", "étiquettes") + " sur " + s.total + (s.etapes ? ", " + pl(s.faites, "étape", "étapes") + " sur " + s.etapes : ""), 180, y0 + 66, 14, C);
        else { texte(ctx, "En jeu", 58, y0 + 62, 13, C, "left"); texte(ctx, String(enCours(s)), 302, y0 + 62, 13, C, "right"); L.forEach((q, i) => { if (i >= vuP) return; texte(ctx, q[0], 58, y0 + 82 + i * 20, 13, C, "left"); texte(ctx, "+" + q[1], 302, y0 + 82 + i * 20, 13.5, Y, "right"); }); }
      }
    }
    let annonce = -1, vue = -1; const annoncer = (v, e) => { e = Math.floor((e || v) / 10) * 10; if ((v !== annonce || e !== vue) && typeof opt.onScore === "function") { annonce = v; vue = e; opt.onScore(Math.min(v, 3000 * coef(s.n)), e); } };
    const arret = boucle(dt => {
      if (!clos && !fiche && !attente) {
        pas(s, dt); annoncer(enCours(s), s.reussi || !s.fini ? enVue(s) : 0); if (root.PharmacoArcadeSon) root.PharmacoArcadeSon.etat({ chrono: s.fini ? 99 : s.duree - s.t });
        if (s.fini) {
          clos = true; ancre = null; tFin = tv;
          if (s.reussi) memoire.vies = tenues(s);
          const c = coef(s.n), du = k => ((s.dues || []).find(q => q[0].startsWith(k)) || [0, 0])[1] / c, M = s.reussi ? [["gagnez du temps", BAR.temps - du("Temps")], ["éliminez plus de germes figés", (BAR.menage - du("Germes")) * 1.4], ["ramassez d'une traite", (BAR.traite - du("Plus")) * 1.4], ["évitez les germes", BAR.propre[0] - (s.prises > 4 ? 0 : BAR.propre[s.prises])]].sort((a, b) => b[1] - a[1])[0] : [0, 0];
          const detail = pl(s.etiq, "étiquette", "étiquettes") + " sur " + s.total + (!s.reussi && s.etapes ? ", " + pl(s.faites, "étape", "étapes") + " sur " + s.etapes : "") + (s.elimines ? ", " + pl(s.elimines, "germe éliminé", "germes éliminés") : "") + (s.prises ? ", " + pl(s.prises, "contamination", "contaminations") : s.reussi ? ", sans contamination" : "") + (s.reussi ? ", " + Math.max(0, Math.floor(s.duree - s.t)) + " s d'avance" + (M[1] > 40 ? ", pour gagner plus : " + M[0] : "") : s.cause === "temps" ? ", chrono écoulé" : ", plus de tenue stérile");
          const R = { reussi: s.reussi, score: score(s), detail, stats: { etiquettes: s.etiq, germes: s.elimines, prises: s.prises, serie: s.serieMax, propres: s.reussi && !s.prises ? 1 : 0 } };
          minuterie = setTimeout(() => { rendu = true; arret(); liberer(); retirer(); annoncer(R.score); opt.onFin(R); }, s.reussi ? 2900 : 1500);
        }
      }
      effets(dt);
      // Le compte des primes, ligne par ligne : le score du haut monte avec chacune.
      if (clos && s.primes) while (vuP < s.primes.length && (reduit || tv - tFin >= 0.3 + vuP * 0.32)) { const v = s.primes[vuP++][1]; plus += v; vib("tic"); annoncer(annonce + v); }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    const stop = () => { clearTimeout(minuterie); arret(); liberer(); retirer(); }; stop.vue = () => ({ plus, score: annonce }); return stop;   // pour les bancs
  }
  root.PharmacoArcadeNiveaux = root.PharmacoArcadeNiveaux || {};
  root.PharmacoArcadeNiveaux.labyrinthe = {
    stats: [{ cle: "etiquettes", nom: "Étiquettes ramassées" }, { cle: "germes", nom: "Germes éliminés" }, { cle: "prises", nom: "Contaminations" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "propres", nom: "Salles sans contamination" }],
    niveau: n => { const d = def(n), o = { titre: d.titre, objectif: d.objectif }; if (d.nouveau) o.nouveau = d.nouveau; return o; },
    regles, jouer, _coeur: coeur,
  };
})(typeof window !== "undefined" ? window : globalThis);
