/* Les pastilles effervescentes, version salle d'arcade : dix salles, dix consignes, puis des tournées sans fin. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Cœur du jeu (plans, mousse, germes, points) séparé du dessin : l'étalon outils/arcade/pastilles-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const NC = 11, NR = 11, NK = NC * NR, PAS = 1 / 120, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];      // haut, droite, bas, gauche
  const RE = { allure: 4.5, delai: 1.8, relais: 0.15, mousse: 0.5, contact: 0.62, arret: 0.8, abri: 2.4, tapis: 1.7, glisse: 7.5, eclosion: 1.5, relance: 0.55,
    plafond: 24, cafe: 8, bidon: 3 };
  // Ce qui occupe une case : 0 libre, 1 mobilier, puis ce que la mousse attaque (elle s'y arrête), et 7 le convoyeur (on n'y marche pas, la mousse passe).
  const MUR = 1, CARTON = 2, GLACE = 3, BIDON = 4, LAMPE = 5, NID = 6, CONVOYEUR = 7, ABSORBE = [0, 0, 1, 1, 1, 1, 1, 0];
  // Une règle par espèce, toujours la même (voir regle) : v, vitesse ; pv, mousses à recevoir.
  const GERMES = { rond: { v: 1.5, pv: 1 }, chasseur: { v: 1.7, pv: 1 }, spore: { v: 1.25, pv: 2 }, gourmand: { v: 2.2, pv: 1 }, baveux: { v: 1.9, pv: 1 } }, GUET = 0.35, RUEE = 3.7;
  const BONUS = ["portee", "tube", "sabots", "blouse", "cafe"];
  // Plans : # mobilier, _ toujours libre, S départ, X devant la porte, B bidon, G glace, L veilleuse, N nid, = convoyeur, < > v ^ tapis au sol, c caniveau,
  // A et a (B et b en salle 5 : D et d) les passe-plats jumelés, * coin de sol gelé. Le reste reçoit des cartons au hasard, selon la densité.
  const SALLES = [
    { titre: "Le sas du matin", or: 1430, but: ["cartons", 18], dit: "Dissoudre # cartons", blouses: 4, vit: 0.85, t: 75, densite: 0.55, mini: 30, germes: { rond: 1 }, pGerme: 0.06, pFlacon: 0.18, pBonus: 0.1, plan: [
      "....._X_...", ".##.....##.", ".#...#...#.", "...#...#...", "..#..#..#..", "...........", ".##.#.#.##.", "....#.#....", ".#.......#.", ".##.___.##.", "....._S_..."] },
    { titre: "La réserve", or: 1450, but: ["flacons", 8], dit: "Retrouver # flacons sous les cartons", nouveau: "Des gélules bonus : portée, tube, sabots, blouse", t: 80, densite: 0.5, mini: 30, germes: { rond: 1 }, pGerme: 0.05, pFlacon: 0.38, pBonus: 0.16, plan: [
      "_X_........", ".####.####.", "...........", ".###.####..", "...........", "..####.###.", "...........", ".####.####.", "...........", ".##.___.##.", "...._S_...."] },
    { titre: "La laverie", or: 2750, but: ["bidons", 22], dit: "Faire mousser # bidons de concentré", nouveau: "Les bidons moussent à leur tour : enchaînez-les", t: 80, densite: 0.26, mini: 16, germes: { rond: 3 }, pGerme: 0.08, pFlacon: 0.2, pBonus: 0.2, plan: [
      "...._X_....", ".##..B..##.", ".#B.....B#.", "...##.##...", ".B...B...B.", ".##.....##.", "..B.###.B..", "#....B....#", "..#B...B#..", ".#..___..#.", "...._S_...."] },
    { titre: "La chambre froide", or: 1400, but: ["glace", 10], dit: "Libérer # flacons pris dans la glace", nouveau: "Sol gelé : vous glissez, et vos pastilles aussi", t: 80, densite: 0.2, mini: 12, germes: { rond: 3, chasseur: 2 }, pGerme: 0.08, pFlacon: 0.2, pBonus: 0.3, plan: [
      "_X_......#.", ".G.#..G..#.", "...#.......", ".#...G.#.G.", ".G.#.......", "......#.G..", ".#.G.......", ".....#..#G.", ".#G....G...", ".#..___..#.", "...._S_...."],
      sol: ["...........", "....***....", "....****...", "..******...", "....******.", ".*****.***.", "..*..*****.", ".****.**...", "...****....", "...........", "..........."] },
    { titre: "La salle des isolateurs", or: 820, but: ["germes", 9], dit: "Neutraliser # germes", vit: 0.86, blouses: 4, nouveau: "Les passe-plats : on y passe, la mousse aussi", t: 90, densite: 0.24, mini: 14, germes: { rond: 3, spore: 1 }, garde: 3, renfort: ["rond", "rond", "spore"], pGerme: 0.12, pFlacon: 0.2, pBonus: 0.25, plan: [
      "....#_X_#..", ".A..#...#.D", "....#...#..", ".##.....##.", "....#.#....", "d...#.#...a", "....#.#....", ".##.....##.", "..#.....#..", "....___....", "#..._S_...#"] },
    { titre: "La chaîne de conditionnement", or: 1400, but: ["colis", 15], dit: "Arrêter # colis rouges, épargner les verts", nouveau: "Des colis défilent : visez là où ils seront", vit: 1.16, blouses: 4, t: 90, flux: 3, densite: 0.2, mini: 12, germes: { rond: 2, gourmand: 1, chasseur: 2 }, pGerme: 0.1, pFlacon: 0.2, pBonus: 0.3, plan: [
      "...._X_....", ".#.......#.", "..B.....B..", "=========..", "...........", ".#>>>>>>>#.", "...........", "..=========", "..B.....B..", ".#..___..#.", "...._S_...."],
      lignes: [{ r: 3, de: 0, a: 8 }, { r: 7, de: 10, a: 2 }] },
    { titre: "La garde de nuit", or: 1400, but: ["lampes", 9], dit: "Rallumer les # veilleuses avec la mousse", nouveau: "Panne de courant : la mousse éclaire", nuit: true, vit: 1.22, t: 110, flux: 2, densite: 0.3, mini: 20, germes: { rond: 3, chasseur: 3 }, pGerme: 0.12, pFlacon: 0.2, pBonus: 0.2, plan: [
      "_X_.A.#...L", ".##.#...##.", ".L..B.#....", "...##..L.#.", ".#....#....", "L#.L.B..##.", "....##....L", ".##..B.#...", "..L.#....#L", ".#..___.#L.", "a..._S_...."] },
    { titre: "L'étuve de culture", or: 2000, but: ["nids", 7], dit: "Nettoyer les # boîtes de culture", nouveau: "Les germes se divisent : ne traînez pas", division: 14, vit: 1.04, t: 115, densite: 0.24, mini: 14, germes: { rond: 3, spore: 1 }, ponte: 11, flux: 3, pGerme: 0.08, pFlacon: 0.2, pBonus: 0.28, plan: [
      ".N.._X_....", "....#.#..N.", ".##..B..##.", "N...#.#....", "#.A.....#.N", "...#N#....#", "N.........N", "...B#.#B...", ".##.....##.", ".#..___..#a", "...._S_...."] },
    { titre: "Le grand lavage", or: 3700, but: ["sol", 95], dit: "Nettoyer # % du carrelage", nouveau: "Les caniveaux emportent la mousse jusqu'au bout", sale: true, t: 110, flux: 3, densite: 0.16, mini: 10, germes: { rond: 1, baveux: 3, chasseur: 1 }, garde: 4, renfort: ["baveux", "chasseur"], pGerme: 0.08, pFlacon: 0.2, pBonus: 0.4, tube: 4, plan: [
      "..c._X_.c..", ".#c.....c#.", "..c.#.#.c..", "#.c.B...c.#", "..c..#..c..", "ccccccccccc", "..c..#..c..", ".#c...B.c#.", "..c.#.#.c..", ".#c.___.c#.", "..c._S_.c.."] },
    { titre: "Le gros germe", or: 2300, but: ["patron", 22], dit: "Venir à bout du gros germe : # touches", nouveau: "Il crache des spores : guettez leur ombre", patron: true, blouses: 4, t: 130, flux: 4, densite: 0.3, mini: 22, germes: { rond: 1 }, pGerme: 0.04, pFlacon: 0.15, pBonus: 0.4, tube: 4, plan: [
      "#..._X_...#", ".A.......D.", "..#.....#..", "...........", "...........", "#.B.....B.#", "...........", "...B...B...", "..#.....#..", ".d..___..a.", "#..._S_...#"] },
  ];
  const TOURNEE = [2, 5, 3, 6, 9, 4, 7, 8, 1, 9];                        // l'ordre des salles revisitées, après la dixième
  // Le même départ pour tout le monde et à chaque essai : cartons, trouvailles cachées et germes d'une salle ne sont jamais retirés au sort. Choisis à l'étalon, ni cadeau ni piège.
  const TIRAGES = [66, 77, 66, 33, 66, 44, 11, 11, 22, 22], tirage = n => TIRAGES[n] || 1000 + n * 37;
  function plan(n) {
    const base = n < SALLES.length ? n : TOURNEE[(n - SALLES.length) % TOURNEE.length], T = SALLES[base], tour = Math.max(0, n - SALLES.length + 1);
    const miroir = tour % 2 === 1, but = tour ? Math.min(T.but[0] === "lampes" || T.but[0] === "nids" ? T.but[1] : T.but[0] === "sol" ? 97 : 1e9, Math.round(T.but[1] * (1 + 0.1 * tour))) : T.but[1];
    const p = { n, base, tour, T, miroir, but, quoi: T.but[0], temps: Math.max(60, T.t - 4 * tour), vit: (T.vit || 1) * (1 + 0.05 + Math.min(1, 0.09 * tour) + Math.min(9, n) * 0.015), extra: tour ? Math.min(8, 1 + tour) : 0 };
    p.titre = tour ? T.titre.replace("La chaîne de conditionnement", "Le conditionnement") + ", tournée " + (tour + 1) : T.titre;
    p.objectif = T.dit.replace("#", but); p.nouveau = tour === 1 ? "Les salles reviennent, en miroir et plus peuplées" : tour ? "" : T.nouveau || "";
    return p;
  }
  const dans = (c, r) => c >= 0 && c < NC && r >= 0 && r < NR;
  const libre = (s, c, r) => dans(c, r) && s.sol[c + r * NC] === 0;
  const caseDe = e => e.d >= 0 && e.p >= 0.5 ? [e.c + DIRS[e.d][0], e.r + DIRS[e.d][1]] : [e.c, e.r];
  const kDe = e => { const q = caseDe(e); return q[0] + q[1] * NC; };
  const posDe = e => e.d < 0 ? [e.c, e.r] : [e.c + DIRS[e.d][0] * e.p, e.r + DIRS[e.d][1] * e.p];
  // La croix d'une pastille : sa case, puis « portée » cases par bras. Le mobilier arrête la mousse, ce qu'elle attaque l'absorbe,
  // un caniveau la conduit sans user sa portée, un passe-plat la fait ressortir chez son jumeau. K : cases, L : distance, D : bras.
  function croix(s, k0, portee) {
    const K = [k0], L = [0], D = [-1], vu = new Uint8Array(NK); vu[k0] = 1;
    const met = (k, n, d) => { if (!vu[k]) { vu[k] = 1; K.push(k); L.push(n); D.push(d); } };
    for (let d = 0; d < 4; d++) {
      let x = k0 % NC, y = (k0 - x) / NC, reste = portee, n = 0;
      for (let garde = 0; garde < 30; garde++) {
        const avant = s.canal[x + y * NC]; x += DIRS[d][0]; y += DIRS[d][1]; if (!dans(x, y)) break;
        let k = x + y * NC; if (s.sol[k] === MUR) break;
        if (!(avant && s.canal[k])) { if (reste <= 0) break; reste--; }
        met(k, ++n, d); if (ABSORBE[s.sol[k]]) break;
        if (s.trappe[k] >= 0) { k = s.trappe[k]; met(k, n, d); x = k % NC; y = (k - x) / NC; }
      }
    }
    return { K, L, D };
  }
  // Quand chaque case sera-t-elle sous la mousse ? Les pastilles et les bidons se réveillent les uns les autres. extra : une pastille qu'on envisage de poser.
  function prevoir(s, extra) {
    const quand = new Float32Array(NK).fill(1e9), P = s.pastilles.map(q => ({ k: q.but >= 0 ? q.but : kDe(q), t: q.t, po: q.portee })); if (extra !== undefined && extra >= 0) P.push({ k: extra, t: RE.delai, po: s.portee });
    if (P.length || s.reveils.length) for (let k = 0; k < NK; k++) if (s.sol[k] === BIDON) { const v = s.reveils.find(o => o.k === k); P.push({ k, t: v ? v.t : 1e9, po: RE.bidon }); }
    for (const q of P) q.K = croix(s, q.k, q.po).K;
    for (let tour = 0, bouge = true; bouge && tour < 20; tour++) { bouge = false; for (const a of P) if (a.t < 1e8) for (const b of P) if (b !== a && b.t > a.t + RE.relais && a.K.includes(b.k)) { b.t = a.t + RE.relais; bouge = true; } }
    for (const q of P) if (q.t < 1e8) for (const k of q.K) if (q.t < quand[k]) quand[k] = q.t;
    for (const m of s.mousses) for (const k of m.K) quand[k] = Math.min(quand[k], 0);
    s.liens = P; return quand;
  }
  // Un abri existe-t-il si l'on pose ici ? Parcours des cases atteignables avant que la mousse n'y passe.
  function refuge(s, k0, extra, marge) {
    const q = prevoir(s, extra), v = s.allure(), D = new Int16Array(NK).fill(-1), F = [k0]; D[k0] = 0;
    for (let i = 0; i < F.length; i++) {
      const k = F[i]; if (q[k] > 1e8) return true;
      const x = k % NC, y = (k - x) / NC;
      for (const [dx, dy] of DIRS) if (libre(s, x + dx, y + dy)) { let m = x + dx + (y + dy) * NC; if (s.trappe[m] >= 0) m = s.trappe[m]; if (D[m] < 0 && (D[k] + 1.6) / v + (marge || 0.1) < q[m]) { D[m] = D[k] + 1; F.push(m); } }
    }
    return false;
  }
  function atteindre(s, k0) { const D = new Int16Array(NK).fill(-1), F = [k0]; D[k0] = 0; for (let i = 0; i < F.length; i++) { const k = F[i], x = k % NC, y = (k - x) / NC; for (const [dx, dy] of DIRS) if (libre(s, x + dx, y + dy)) { let m = x + dx + (y + dy) * NC; if (D[m] < 0) { D[m] = D[k] + 1; F.push(m); if (s.trappe[m] >= 0 && D[s.trappe[m]] < 0) { m = s.trappe[m]; D[m] = D[k] + 1; F.push(m); } } } } return D; }
  // La salle offre-t-elle une issue ? Au moins une case atteignable où poser une pastille utile (elle touche quelque chose) et s'abriter.
  function issue(s) {
    const D = atteindre(s, kDe(s.j)); let utile = false;
    for (let k = 0; k < NK; k++) if (D[k] >= 0 && s.trappe[k] < 0) { const K = croix(s, k, s.portee).K; if (!K.some(q => ABSORBE[s.sol[q]])) continue; utile = true; const avant = s.pastilles; s.pastilles = []; const r = refuge(s, k, k, 0.25); s.pastilles = avant; if (r) return true; }
    if (!utile) { let nb = 0; for (let k = 0; k < NK; k++) nb += D[k] >= 0; return nb >= 6; }
    return false;
  }

  // Enfermé (deux bidons aux bouts d'un cul-de-sac, par exemple) : ce qui ferme la poche du joueur s'affaisse, au plus près, jusqu'à ce qu'une issue existe.
  function degager(s, dire) {
    let nb = 0; for (; nb < 40 && !issue(s); nb++) {
      const D = atteindre(s, kDe(s.j)); let m = -1, md = 1e9;
      for (let k = 0; k < NK; k++) if (s.sol[k] === CARTON || s.sol[k] === BIDON || s.sol[k] === GLACE) { const x = k % NC, y = (k - x) / NC; for (const [dx, dy] of DIRS) if (dans(x + dx, y + dy)) { const v = D[x + dx + (y + dy) * NC]; if (v >= 0 && v < md) { md = v; m = k; } } }
      if (m < 0) break; s.sol[m] = 0; s.cache[m] = 0; s.reveils = s.reveils.filter(o => o.k !== m); s.modif++; if (dire) { s.debloques++; evt(s, "affaisse", { c: m }); }
    }
    return nb;
  }

  function remplir(s, quoi, nb, rayon) {                                   // une livraison, jamais sur le joueur ni autour de lui, ni sur ce qui bouge ou se ramasse
    const pris = new Uint8Array(NK), j = kDe(s.j), jx = j % NC, jy = (j - jx) / NC, L = [];
    for (const e of s.germes) { pris[e.c + e.r * NC] = 1; if (e.d >= 0) pris[e.c + DIRS[e.d][0] + (e.r + DIRS[e.d][1]) * NC] = 1; }
    for (const q of s.pastilles) { pris[kDe(q)] = 1; pris[q.c + q.r * NC] = 1; if (q.but >= 0) pris[q.but] = 1; } for (const m of s.mousses) for (const k of m.K) pris[k] = 1;
    for (let k = 0; k < NK; k++) { const x = k % NC, y = (k - x) / NC; if (s.sol[k] === 0 && !s.reserve[k] && !pris[k] && !s.objets[k] && Math.max(Math.abs(x - jx), Math.abs(y - jy)) > rayon && !(s.patron && Math.max(Math.abs(x - s.patron.x), Math.abs(y - s.patron.y)) < 2)) L.push(k); }
    for (let i = L.length - 1; i > 0; i--) { const u = Math.floor(s.h() * (i + 1)), v = L[i]; L[i] = L[u]; L[u] = v; }
    const poses = L.slice(0, nb);
    for (const k of poses) { s.sol[k] = quoi; s.pv[k] = quoi === GLACE ? 2 : 1; if (quoi === CARTON) garnir(s, k); s.livre[k] = s.t; }
    s.modif++; return poses.length;
  }
  // Une livraison s'annonce : ombre et cadre au sol pendant 1,6 s, à l'endroit même, puis l'objet se pose si la case est restée libre. Peu à la fois, jamais un remplissage de la salle.
  function annoncerLivraison(s, quoi, nb) {
    const pris = new Set(s.arrivages.map(a => a.k)), j = caseDe(s.j), L = []; for (let k = 0; k < NK; k++) { const x = k % NC, y = (k - x) / NC; if (s.sol[k] === 0 && !s.reserve[k] && !s.objets[k] && !pris.has(k) && Math.max(Math.abs(x - j[0]), Math.abs(y - j[1])) > 2 && !(s.patron && Math.max(Math.abs(x - s.patron.x), Math.abs(y - s.patron.y)) < 3)) L.push(k); }
    for (let i = 0; i < nb && L.length; i++) s.arrivages.push({ k: L.splice(Math.floor(s.h() * L.length), 1)[0], quoi, t: 1.6 + i * 0.12 }); if (s.arrivages.length) evt(s, "arrivage", { quoi, n: s.arrivages.length }); return s.arrivages.length;
  }
  function livrer(s, dt) {
    let pose = 0; for (let i = s.arrivages.length - 1; i >= 0; i--) { const a = s.arrivages[i]; if ((a.t -= dt) > 0) continue; s.arrivages.splice(i, 1); const x = a.k % NC, y = (a.k - x) / NC, j = posDe(s.j); if (s.sol[a.k] || s.objets[a.k] || Math.abs(j[0] - x) + Math.abs(j[1] - y) < 1.2 || s.pastilles.some(o => kDe(o) === a.k || o.but === a.k) || s.mousses.some(m => m.K.includes(a.k)) || s.germes.some(g => kDe(g) === a.k || g.c + g.r * NC === a.k)) continue; s.sol[a.k] = a.quoi; s.pv[a.k] = a.quoi === GLACE ? 2 : 1; if (a.quoi === CARTON) garnir(s, a.k); s.livre[a.k] = s.t; s.modif++; pose++; }
    if (pose && !s.pastilles.length) degager(s);
  }
  function garnir(s, k) { const T = s.p.T, h = s.h(); s.cache[k] = h < T.pFlacon ? 1 : h < T.pFlacon + T.pGerme ? 2 : h < T.pFlacon + T.pGerme + T.pBonus ? 3 : 0; }
  const compte = (s, q) => { let n = 0; for (let k = 0; k < NK; k++) n += s.sol[k] === q; return n; };

  function creer(p, graine, reserve, elan) {
    let a = graine | 0; const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const T = p.T, B = () => new Uint8Array(NK), s = { p, h, t: 0, acc: 0, reste: p.temps, rallonge: 0, sol: B(), pv: B(), cache: B(), objets: B(), canal: B(), gel: B(), sale: B(), reserve: B(), tapis: new Int8Array(NK).fill(-1), trappe: new Int16Array(NK).fill(-1), livre: new Float32Array(NK).fill(-9),
      pastilles: [], mousses: [], reveils: [], germes: [], colis: [], crachats: [], arrivages: [], sursis: 0, evts: [], liens: [], portee: 2, tube: T.tube || 3, sabots: 0, blouses: (T.blouses || 3) + (reserve ? 1 : 0), fait: 0, sur: 0, vu: 0, adire: 0, serie: 0, mult: elan ? 1.5 : 1, elan: !!elan, abri: 0, arret: 0, avert: -9, modif: 0, reussi: false, sorti: false, fini: false, panne: "", colisT: 0, renfortT: 0, patron: null,
      st: { cartons: 0, germes: 0, chaines: 0, reaction: 0, intactes: 0, patrons: 0 }, touches: 0, choix: null, aChoisir: false, verifT: 0, debloques: 0, reactions: 0 };
    s.allure = () => RE.allure * (1 + 0.13 * s.sabots);
    const jum = {}; let depart = 0;
    const lire = (L, f) => { if (L) L.forEach((l, r) => { for (let c = 0; c < NC; c++) f(l[p.miroir ? NC - 1 - c : c], c + r * NC); }); };
    lire(T.plan, (q, k) => {
      if (q === "#") s.sol[k] = MUR; else if (q === "B") s.sol[k] = BIDON; else if (q === "G") { s.sol[k] = GLACE; s.pv[k] = 2; } else if (q === "L") s.sol[k] = LAMPE; else if (q === "N") { s.sol[k] = NID; s.pv[k] = 2; } else if (q === "=") s.sol[k] = CONVOYEUR;
      else if (q === "c") s.canal[k] = 1; else if (q === ">") s.tapis[k] = p.miroir ? 3 : 1; else if (/[AaDd]/.test(q)) { const o = q.toLowerCase(); if (jum[o] !== undefined) { s.trappe[k] = jum[o]; s.trappe[jum[o]] = k; } else jum[o] = k; s.reserve[k] = 1; }
      if (/[_SX>]/.test(q)) s.reserve[k] = 1; if (q === "S") depart = k; if (q === "X") s.porte = k;
    });
    lire(T.sol, (q, k) => { if (q === "*") s.gel[k] = 1; });
    s.j = { c: depart % NC, r: (depart - depart % NC) / NC, d: -1, p: 0, veut: -1, coup: -1, vu: 0, pose: false, porte: false, avant: -1, memo: -1, memoT: -9, alt: -1, pas: 0, vite: 0, suite: false }; s.depart = depart;
    if (T.lignes) s.lignes = T.lignes.map(l => { const m = c => p.miroir ? NC - 1 - c : c, de = m(l.de), a2 = m(l.a), pas = a2 > de ? 1 : -1, L = []; for (let c = de; ; c += pas) { L.push(c + l.r * NC); if (c === a2) break; } return L; });
    // Le tour de la case de départ reste libre (deux cases de rayon) ; ailleurs, cartons au hasard.
    let libres = 0; for (let k = 0; k < NK; k++) libres += s.sol[k] === 0 && !s.reserve[k];
    remplir(s, CARTON, Math.max(T.mini, Math.round(libres * T.densite * (1 + 0.15 * (h() - 0.5)))), 1); s.livre.fill(-9);
    if (T.patron) { s.patron = { x: 5, y: 3, vx: 5, vy: 3, pv: p.but, max: p.but, t: 0, crache: 4.5, mal: 0, d: -1, p: 0, c: 5, r: 3, phase: 0, mort: 0 }; for (let y = 2; y <= 4; y++) for (let x = 4; x <= 6; x++) if (s.sol[x + y * NC] === CARTON) s.sol[x + y * NC] = 0; }
    // Les germes naissent loin du joueur ; une case se libère sous eux au besoin.
    const D = (k) => Math.abs(k % NC - s.j.c) + Math.abs(Math.floor(k / NC) - s.j.r);
    const naitre = genre => { const L = []; for (let k = 0; k < NK; k++) if ((s.sol[k] === 0 || s.sol[k] === CARTON) && !s.canal[k] === !s.canal[k] && s.trappe[k] < 0 && D(k) >= 7 && k !== s.porte && !s.germes.some(g => g.c + g.r * NC === k)) L.push(k); const k = L[Math.floor(h() * L.length)]; s.sol[k] = 0; s.cache[k] = 0; for (const [dx, dy] of DIRS) { const x = k % NC + dx, y = Math.floor(k / NC) + dy; if (dans(x, y) && s.sol[x + y * NC] === CARTON) { s.sol[x + y * NC] = 0; break; } } s.germes.push(germe(s, k, genre, 1.5 + h() * 1.5)); };
    for (const g in T.germes) for (let i = 0; i < T.germes[g]; i++) naitre(g); for (let i = 0; i < p.extra; i++) naitre(["chasseur", "spore", "gourmand"][i % 3]);
    if (T.sale) { s.total = 0; for (let k = 0; k < NK; k++) if (s.sol[k] !== MUR) { s.sale[k] = 1; s.total++; } }
    if (s.lignes) for (const [i] of s.lignes.entries()) for (let u = 0; u < 3; u++) s.colis.push({ l: i, u: u * 2.6 + h(), bon: h() < 0.36, n: s.colis.length });
    degager(s);
    // La première garniture suffit à l'objectif, avec une marge : tout nettoyer ouvre toujours la porte.
    { const q = T.but[0], sorte = { cartons: CARTON, flacons: CARTON, glace: GLACE }[q], marge = q === "glace" ? 2 : 3; if (q === "bidons") remplir(s, BIDON, 5, 2); if (sorte) { const m = p.but + marge - compte(s, sorte); if (m > 0) remplir(s, sorte, m, 2); }
      if (q === "flacons") { const C = []; let n = 0; for (let k = 0; k < NK; k++) if (s.sol[k] === CARTON) { if (s.cache[k] === 1) n++; else C.push(k); } while (n < p.but + marge && C.length) { s.cache[C.splice(Math.floor(h() * C.length), 1)[0]] = 1; n++; } }
      s.livre.fill(-9); degager(s); }
    s.depuis = kDe(s.j); return s;
  }
  const germe = (s, k, genre, attente, neuf) => ({ g: genre, c: k % NC, r: (k - k % NC) / NC, d: -1, p: 0, pv: GERMES[genre].pv, attente, neuf: !!neuf, main: s.h() < 0.5 ? 1 : -1, pas: 0, sh: s.h() < 0.5 ? 1 : 3, sv: s.h() < 0.5 ? 0 : 2, pause: 0, guet: 0, vise: -1, fonce: -1, repos: 1, age: 0, touche: null, id: ++s.modif });

  const evt = (s, k, o) => s.evts.push(Object.assign({ k }, o));
  // Les points de la salle (s.sur) nourrissent le barème ; ce qui s'affiche et monte en haut, c'est le score lui-même (`verser`). Un gain muet attend dans s.adire le prochain « + ».
  const gagner = (s, v, k, dit) => { s.sur += v * s.mult; verser(s); if (dit === false) return; if (s.adire >= 10) evt(s, "pts", { v: s.adire, c: k }); else return; s.adire = 0; };
  const avancer = (s, n, k) => { if (s.reussi) return; s.fait = Math.min(s.p.but, s.fait + n); if (s.p.n >= 4 && !s.choixFait && s.fait >= s.p.but / 2) { s.choixFait = s.aChoisir = true; } { const m = s.p.but - s.fait; if (m > 0 && m <= 3 && s.p.quoi !== "sol" && s.p.quoi !== "patron") evt(s, "encore", { n: m, c: k }); } if (s.fait >= s.p.but) { s.reussi = true; s.arrivages.length = 0; s.tFait = s.t; evt(s, "reussi", { c: k }); } verser(s); };
  // Le multiplicateur : + 0,5 par réaction en chaîne, + 0,5 par bouquet de germes, tenu par toute pastille utile ; une surblouse perdue ou une pastille pour rien, et il retombe.
  const grimper = (s, v, k) => { const m = Math.min(4, s.mult + v); if (m > s.mult) { s.mult = m; s.haut = Math.max(s.haut || 1, m); evt(s, "mult", { v: m, c: k }); } }, retomber = s => { if (s.mult > 1) { s.mult = 1; evt(s, "mult", { v: 1, c: kDe(s.j) }); } };
  const prise = (s, m, k, base) => { const R = m.R; R.n++; R.utile = true; const v = base + Math.min(24, 3 * (R.n - 1)); gagner(s, v, k); };        // chaque prise de plus d'une même réaction vaut davantage

  function poser(s, force) {
    const j = s.j, k = kDe(j); j.pose = false;
    if (s.pastilles.filter(q => !q.g || true).length >= s.tube || s.pastilles.some(o => kDe(o) === k)) { evt(s, "vide", { c: k }); return false; }
    // Pas d'abri à portée : la première demande avertit, la seconde (dans les deux secondes) vaut confirmation.
    if (!force && s.abri <= 0 && s.t - s.avert > 2 && !refuge(s, k, k)) { s.avert = s.t; evt(s, "piege", { c: k }); return false; }
    const q = { c: k % NC, r: (k - k % NC) / NC, d: -1, p: 0, t: RE.delai, portee: s.portee, ne: s.t, but: -1 }; s.pastilles.push(q); s.posees = (s.posees || 0) + 1; evt(s, "pose", { c: k });
    if (s.gel[k]) { const d = j.vu; let x = q.c, y = q.r; while (s.gel[x + y * NC] && libre(s, x + DIRS[d][0], y + DIRS[d][1]) && !s.pastilles.some(o => o !== q && kDe(o) === x + DIRS[d][0] + (y + DIRS[d][1]) * NC)) { x += DIRS[d][0]; y += DIRS[d][1]; } if (x !== q.c || y !== q.r) { q.d = d; q.v = RE.glisse; q.but = x + y * NC; } }
    return true;
  }
  function mousser(s, k0, portee, R, bidon) {
    const X = croix(s, k0, portee), m = { k: k0, K: X.K, L: X.L, D: X.D, t: RE.mousse, R, bidon: !!bidon, n: s.reactions * 7 + R.m }; R.m++; if (!bidon) R.p = (R.p || 0) + 1; R.t = s.t; s.mousses.push(m); evt(s, "mousse", { c: k0, m, rang: R.m });
    for (const k of m.K) {
      const q = s.sol[k]; if (s.sale[k]) { s.sale[k] = 0; R.utile = true; s.modif++; }
      if (q === CARTON) {
        const c = s.cache[k]; s.sol[k] = 0; s.cache[k] = 0; s.modif++; s.st.cartons++; prise(s, m, k, 4); evt(s, "carton", { c: k }); if (s.p.quoi === "cartons") avancer(s, 1, k);
        if (c === 1) s.objets[k] = 1; else if (c === 2) s.germes.push(germe(s, k, s.h() < 0.25 && s.p.n > 2 ? "chasseur" : "rond", RE.eclosion, true)); else if (c === 3) s.objets[k] = 2 + tirerBonus(s);
      } else if (q === GLACE) { if (--s.pv[k] > 0) { s.modif++; R.n++; evt(s, "fele", { c: k }); } else { s.sol[k] = 0; s.modif++; s.objets[k] = 1; prise(s, m, k, 14); evt(s, "brise", { c: k }); if (s.p.quoi === "glace") avancer(s, 1, k); } }
      else if (q === BIDON) { if (!s.reveils.some(o => o.k === k)) s.reveils.push({ k, t: RE.relais, R }); }
      else if (q === LAMPE) { if (!s.pv[k]) { s.pv[k] = 1; s.modif++; prise(s, m, k, 25); evt(s, "lampe", { c: k }); avancer(s, 1, k); } }
      else if (q === NID) { if (--s.pv[k] > 0) { s.modif++; R.n++; evt(s, "fele", { c: k, nid: 1 }); } else { s.sol[k] = 0; s.modif++; prise(s, m, k, 40); evt(s, "nid", { c: k }); avancer(s, 1, k); } }
      for (const o of s.pastilles) if (kDe(o) === k && o.t > RE.relais) { o.t = RE.relais; o.R = R; }        // la mousse réveille la pastille voisine
    }
    if (s.total) { let n = 0; for (let k = 0; k < NK; k++) n += s.sol[k] !== MUR && !s.sale[k]; const v = Math.floor(100 * n / s.total); s.propre = v; if (v > s.fait) avancer(s, v - s.fait, k0); }
  }
  function tirerBonus(s) { const h = s.h(), L = [s.portee < 4 ? 0.28 : 0, s.tube < 6 ? 0.28 : 0, s.sabots < 2 ? 0.16 : 0, s.blouses < 4 ? 0.12 : 0, s.rallonge < RE.plafond ? 0.16 : 0], S = L.reduce((a, b) => a + b, 0); let u = h * S; for (let i = 0; i < 5; i++) { u -= L[i]; if (u < 0) return i; } return 0; }
  function ramasser(s, k) {
    const o = s.objets[k]; if (!o) return; s.objets[k] = 0; if (s.choix && s.choix.includes(k)) { for (const q of s.choix) s.objets[q] = 0; s.choix = null; }
    if (o === 1) { gagner(s, 12, k); evt(s, "flacon", { c: k }); if (s.p.quoi === "flacons") avancer(s, 1, k); return; }
    const b = BONUS[o - 2]; if (b === "portee") s.portee = Math.min(4, s.portee + 1); else if (b === "tube") s.tube = Math.min(6, s.tube + 1); else if (b === "sabots") s.sabots = Math.min(2, s.sabots + 1); else if (b === "blouse") s.blouses = Math.min(4, s.blouses + 1); else { const v = Math.min(RE.cafe, RE.plafond - s.rallonge); s.rallonge += v; s.reste += v; }
    gagner(s, 8, k, false); evt(s, "bonus", { c: k, b });
  }
  // À mi-objectif, dès la cinquième salle : trois gélules différentes à trois endroits, on n'en garde qu'une.
  function proposer(s) {
    const D = atteindre(s, kDe(s.j)), L = []; for (let k = 0; k < NK; k++) if (D[k] >= 3 && !s.objets[k] && s.sol[k] === 0 && s.trappe[k] < 0 && k !== s.porte && s.tapis[k] < 0) L.push(k); const G = [s.portee < 4, s.tube < 6, s.sabots < 2, s.blouses < 4, s.rallonge < RE.plafond].map((v, i) => v ? i : -1).filter(i => i >= 0); if (L.length < 3 || G.length < 2) return false;
    let best = null, bv = -1; for (let t = 0; t < 40; t++) { const C = [0, 0, 0].map(() => L[Math.floor(s.h() * L.length)]); let v = 99; for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) v = Math.min(v, Math.abs(C[i] % NC - C[j] % NC) + Math.abs(Math.floor(C[i] / NC) - Math.floor(C[j] / NC))); v = Math.min(v, 6) - 0.1 * Math.max(...C.map(k => D[k])); if (v > bv) { bv = v; best = C; } }
    if (!best || new Set(best).size < 3) return false; for (let i = G.length - 1; i > 0; i--) { const u = Math.floor(s.h() * (i + 1)), v = G[i]; G[i] = G[u]; G[u] = v; }
    s.choix = best.slice(0, Math.min(3, G.length)); s.choix.forEach((k, i) => { s.objets[k] = 2 + G[i]; }); s.choixT = s.t; evt(s, "choix", {}); return true;
  }
  function blesser(s, cause) {
    if (s.abri > 0 || s.fini) return; s.blouses--; s.touches++; s.serie = 0; retomber(s); s.arret = RE.arret; s.abri = RE.abri; s.avert = -9; evt(s, "touche", { c: kDe(s.j), cause });
    if (s.blouses <= 0) { s.fini = true; s.panne = cause; }
  }
  // La marche. j.veut : direction tenue ; j.alt : seconde direction vers laquelle le pouce penche ; j.coup : appui bref, une case ; j.pas : cases faites depuis le dernier arrêt ; j.vite : petit retour d'alignement.
  function joueur(s, dt) {
    const j = s.j, va = d => libre(s, j.c + DIRS[d][0], j.r + DIRS[d][1]), ici = () => j.c + j.r * NC, retour = () => { j.c += DIRS[j.d][0]; j.r += DIRS[j.d][1]; j.p = 1 - j.p; j.d = (j.d + 2) % 4; j.vite = 1; };
    // Pouce en diagonale : vers l'avant bouché, il prend le côté ouvert ; un demi-tour ne se fait que s'il est franc.
    const envie = () => { const e = j.veut >= 0 ? j.veut : j.coup, a = j.veut >= 0 && j.alt >= 0 && j.alt % 2 !== e % 2 ? j.alt : -1; return a < 0 ? e : j.d >= 0 && e === (j.d + 2) % 4 ? a : j.p === 0 && !va(e) && va(a) ? a : e; };
    let e = envie();
    // Une direction demandée puis lâchée avant le carrefour reste valable un cinquième de seconde (sauf si c'était celle qu'il suivait déjà).
    if (j.veut !== j.avant) { if (j.avant >= 0 && j.avant !== j.d) { j.memo = j.avant; j.memoT = s.t; } j.avant = j.veut; }
    if (e >= 0 && s.reussi && j.d < 0 && ici() === s.porte && e === 0) { s.sorti = true; return; }          // la porte ouverte : on la pousse
    if (j.d >= 0 && j.p > 0 && e === (j.d + 2) % 4) { retour(); j.vite = 0; j.vu = e; j.coup = -1; j.porte = false; }
    // Virage demandé juste après l'ouverture, à moins de sept dixièmes de case (moins d'une demi-case s'il y a une autre ouverture devant) : il revient la prendre.
    if (j.d >= 0 && !j.porte && !j.vite && e >= 0 && e % 2 !== j.d % 2 && j.p > 0 && s.trappe[ici()] < 0 && va(e) && j.p <= (libre(s, j.c + DIRS[j.d][0] + DIRS[e][0], j.r + DIRS[j.d][1] + DIRS[e][1]) ? 0.5 : 0.7)) retour();
    // Pouce levé à peine la case quittée : il y revient, net, au lieu de filer jusqu'à la suivante. Jamais sur sa propre pastille ni dans la mousse, ni pour un premier pas.
    if (j.d >= 0 && e < 0 && !j.porte && !j.vite && j.pas > 0 && j.suite && j.p > 0 && j.p < 0.35 && j.memo < 0 && !s.gel[ici()] && s.trappe[ici()] < 0 && !s.mousses.some(m => m.K.includes(ici())) && !s.pastilles.some(o => o.t < 0.5 || kDe(o) === ici())) retour();
    if (j.d < 0) {
      if (e >= 0) { j.vu = e; j.coup = -1; if (va(e)) { j.d = e; j.porte = false; j.pas = 0; } }
      if (j.d < 0) { const b = s.tapis[ici()]; if (b >= 0 && va(b)) { j.d = b; j.porte = true; } }
    }
    if (j.d < 0) return;
    const b = s.tapis[ici()]; let v = j.porte && e < 0 ? RE.tapis : s.allure(); if (!j.porte && b >= 0) v += b === j.d ? RE.tapis : b === (j.d + 2) % 4 ? -RE.tapis : 0; if (j.vite) v *= 1.7;
    j.p += v * dt; if (j.p < 1) return;
    const reste = j.p - 1; j.c += DIRS[j.d][0]; j.r += DIRS[j.d][1]; j.p = 0; j.pas++; const revenu = j.vite; j.vite = 0; let k = ici();
    if (s.trappe[k] >= 0) { evt(s, "passe", { c: k, vers: s.trappe[k] }); k = s.trappe[k]; j.c = k % NC; j.r = (k - j.c) / NC; }
    const d0 = j.d; e = envie(); j.coup = -1; if (j.memo >= 0 && s.t - j.memoT < 0.2 && (e < 0 || e === d0) && j.memo % 2 !== d0 % 2 && va(j.memo)) e = j.memo; j.memo = -1; if (e >= 0) j.vu = e;
    if (e >= 0 && va(e)) j.d = e;
    else if (e >= 0 && e % 2 !== d0 % 2 && va(d0) && libre(s, j.c + DIRS[d0][0] + DIRS[e][0], j.r + DIRS[d0][1] + DIRS[e][1])) j.d = d0;   // virage demandé une case trop tôt : on avance jusqu'à l'ouverture
    else if (e < 0 && s.gel[k] && va(d0) && !revenu) j.d = d0;              // le sol gelé ne retient pas
    else j.d = -1;
    j.suite = j.d === d0 && j.veut === j.d;                                               // même direction, doigt tenu ; le premier pas d'un virage ou d'un appui bref va jusqu'au bout
    if (j.d >= 0) { j.porte = false; j.p = reste; } else j.pas = 0;
  }
  // Où va ce germe en arrivant case (c, r) par la direction d ? e : sa mémoire (côté où il tourne, pas comptés, sens du balayage).
  // Rond et chasseur : tout droit, et au mur toujours du même côté. Spore : trois cases, puis il tourne. Baveux : il balaie rangée par rangée.
  // Gourmand : comme le rond, sauf vers une pastille proche. Aucun hasard : le regard peut donc annoncer la case suivante.
  function regle(s, g, c, r, d, e) {
    const ok = x => libre(s, c + DIRS[x][0], r + DIRS[x][1]), dos = d < 0 ? -1 : (d + 2) % 4, L = d < 0 ? [0, 1, 2, 3].map(i => (i + g.id) % 4) : [(d + e.main + 4) % 4, (d - e.main + 4) % 4, dos], tourne = () => { for (const x of L) if (ok(x)) return x; return -1; };
    if (g.g === "gourmand") { let m = 6, but = null; for (const q of s.pastilles) if (!q.g) { const v = Math.abs(q.c - c) + Math.abs(q.r - r); if (v < m) { m = v; but = q; } } if (but) { let mm = 99, x = -1; for (let i = 0; i < 4; i++) if (i !== dos && ok(i)) { const v = Math.abs(but.c - c - DIRS[i][0]) + Math.abs(but.r - r - DIRS[i][1]); if (v < mm) { mm = v; x = i; } } if (x >= 0) return x; } }
    if (g.g === "spore" && d >= 0) { if (++e.pas < 3 && ok(d)) return d; e.pas = 0; return ok(L[0]) ? L[0] : ok(d) ? d : tourne(); }
    if (g.g === "baveux") { const opp = x => (x + 2) % 4; if (d >= 0 && d % 2 === 1 && ok(d)) return d; if (d >= 0 && d % 2 === 1) { e.sh = opp(d); if (ok(e.sv)) return e.sv; e.sv = opp(e.sv); return ok(e.sv) ? e.sv : ok(e.sh) ? e.sh : -1; } if (ok(e.sh)) return e.sh; e.sh = opp(e.sh); if (ok(e.sh)) return e.sh; return d >= 0 && ok(d) ? d : tourne(); }
    return d >= 0 && ok(d) ? d : tourne();
  }
  function choisir(s, g) { const d0 = g.d, d = regle(s, g, g.c, g.r, d0, g); g.d = d; if (d >= 0 && d0 >= 0 && d === (d0 + 2) % 4) g.pause = GUET; else if (d < 0) g.pause = 0.3; }     // un demi-tour se voit venir : il s'arrête et tourne les yeux
  // La direction que montrent ses yeux : celle de la case d'après, dès le tiers de la case en cours.
  function regard(s, g) { if (g.guet > 0) return g.vise; if (g.d < 0 || g.pause > 0 || g.fonce >= 0 || g.p < 0.3) return g.d; const c = g.c + DIRS[g.d][0], r = g.r + DIRS[g.d][1], k = c + r * NC; return s.trappe[k] >= 0 ? g.d : regle(s, g, c, r, g.d, { main: g.main, pas: g.pas, sh: g.sh, sv: g.sv }); }
  // Le chasseur voit le joueur dans sa rangée ou sa colonne, sans obstacle, à sept cases au plus.
  function aligne(s, g) { const q = caseDe(s.j), dx = q[0] - g.c, dy = q[1] - g.r; if (dx && dy || !dx && !dy || Math.abs(dx + dy) > 7) return -1; const d = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0; for (let c = g.c, r = g.r; c !== q[0] || r !== q[1];) { c += DIRS[d][0]; r += DIRS[d][1]; if (!libre(s, c, r)) return -1; } return d; }
  function guetter(s, g) { if (g.g !== "chasseur" || g.repos > 0 || s.abri > 0 || g.fonce >= 0 || g.guet > 0) return false; const d = aligne(s, g); if (d < 0) return false; g.guet = GUET; g.vise = d; g.p = 0; evt(s, "guet", { c: g.c + g.r * NC }); return true; }
  function patron(s, dt) {
    const P = s.patron; if (!P || P.mort) return; P.t += dt; P.mal = Math.max(0, P.mal - dt);
    const ok = (c, r) => { if (c < 1 || r < 1 || c > NC - 2 || r > NR - 2) return false; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (s.sol[x + y * NC] === MUR) return false; return true; };
    if (P.d < 0) { const q = caseDe(s.j), O = [0, 1, 2, 3].filter(d => ok(P.c + DIRS[d][0], P.r + DIRS[d][1])); if (O.length) { O.sort((a, b) => Math.abs(P.c + DIRS[a][0] - q[0]) + Math.abs(P.r + DIRS[a][1] - q[1]) - Math.abs(P.c + DIRS[b][0] - q[0]) - Math.abs(P.r + DIRS[b][1] - q[1])); P.d = O[s.h() < 0.55 ? 0 : Math.floor(s.h() * O.length)]; } }
    if (P.d >= 0 && P.mal <= 0) { P.p += dt * (0.75 + 0.45 * (1 - P.pv / P.max)) * s.p.vit; if (P.p >= 1) { P.c += DIRS[P.d][0]; P.r += DIRS[P.d][1]; P.p = 0; P.d = -1; } }
    const q = posDe(P); P.x = q[0]; P.y = q[1];
    for (let y = Math.max(0, Math.round(P.y) - 1); y <= Math.min(NR - 1, Math.round(P.y) + 1); y++) for (let x = Math.max(0, Math.round(P.x) - 1); x <= Math.min(NC - 1, Math.round(P.x) + 1); x++) if (s.sol[x + y * NC] === CARTON || s.sol[x + y * NC] === BIDON && !s.reveils.some(o => o.k === x + y * NC)) { s.sol[x + y * NC] = 0; s.cache[x + y * NC] = 0; s.modif++; evt(s, "ecrase", { c: x + y * NC }); }
    P.crache -= dt;
    if (P.crache <= 0) {                                                    // des spores en cloche : l'ombre annonce la case
      P.crache = 5.2 - 2 * (1 - P.pv / P.max); const j = kDe(s.j), nb = 3 + Math.floor(2.9 * (1 - P.pv / P.max)), L = [j]; for (let i = 0; i < 40 && L.length < nb; i++) { const x = j % NC + Math.floor(s.h() * 7) - 3, y = Math.floor(j / NC) + Math.floor(s.h() * 7) - 3; if (dans(x, y) && s.sol[x + y * NC] !== MUR && !L.includes(x + y * NC)) L.push(x + y * NC); }
      L.forEach((k, i) => s.crachats.push({ k, t: 1.35 + i * 0.12, de: [P.x, P.y] })); evt(s, "crache", {});
    }
    const pj = posDe(s.j); if (Math.hypot(P.x - pj[0], P.y - pj[1]) < 1.5) blesser(s, "germe");
  }
  function unPas(s) {
    if (s.fini) return; const dt = PAS, j = s.j, T = s.p.T; s.t += dt; s.reste -= dt;
    if (s.reste <= 0 && !s.reussi && !s.sursis) { const m = p_reste(s), sol = s.p.quoi === "flacons" ? s.objets.reduce((n, o) => n + (o === 1), 0) : 0; if (sol >= m) { s.sursis = 1; s.reste = 6; evt(s, "sursis", { n: m }); } else if ((s.pastilles.length || s.mousses.length || s.reveils.length) && m <= (s.p.quoi === "sol" ? 6 : 3)) { s.sursis = 2; s.reste = 2.4; evt(s, "sursis", { n: 0 }); } }     // une seule fois : le flacon est au sol, ou la mousse est déjà partie
    if (s.reste <= 0) { s.reste = 0; s.fini = true; if (!s.reussi) s.panne = "temps"; return; }
    if (s.abri > 0) s.abri -= dt;
    if (s.arret > 0) { s.arret -= dt; j.pose = false; j.coup = -1; } else { if (j.pose) poser(s); joueur(s, dt); }
    if (s.sorti) { gagner(s, s.sursis ? 0 : Math.min(60, s.reste) * 7, s.porte, false); s.fini = true; return; }
    // Pastilles : elles glissent sur le gel, suivent le tapis ou le germe qui les a avalées, puis moussent.
    for (let i = s.pastilles.length - 1; i >= 0; i--) {
      const q = s.pastilles[i];
      if (q.g) { if (s.germes.includes(q.g)) { const v = caseDe(q.g); q.c = v[0]; q.r = v[1]; } else q.g = null; }
      else { if (q.d < 0) { const b = s.tapis[q.c + q.r * NC]; if (b >= 0 && libre(s, q.c + DIRS[b][0], q.r + DIRS[b][1])) { q.d = b; q.v = RE.tapis; } } if (q.d >= 0) { q.p += q.v * dt; if (q.p >= 1) { q.c += DIRS[q.d][0]; q.r += DIRS[q.d][1]; q.p = 0; if (q.but < 0 || q.but === q.c + q.r * NC) { q.d = -1; q.but = -1; } else if (!libre(s, q.c + DIRS[q.d][0], q.r + DIRS[q.d][1])) { q.d = -1; q.but = -1; } } } }
      if ((q.t -= dt) <= 0) { s.pastilles.splice(i, 1); const R = q.R || { n: 0, m: 0, t: 0, id: ++s.reactions }; if (!q.R) (s.enCours = s.enCours || []).push(R); mousser(s, kDe(q), q.portee, R); }
    }
    for (let i = s.reveils.length - 1; i >= 0; i--) { const o = s.reveils[i]; if ((o.t -= dt) <= 0) { s.reveils.splice(i, 1); s.sol[o.k] = 0; s.modif++; const m = { R: o.R }; prise(s, m, o.k, 3); if (s.p.quoi === "bidons") avancer(s, 1, o.k); mousser(s, o.k, RE.bidon, o.R, true); } }
    const jk = kDe(j), pj = posDe(j); ramasser(s, jk);
    for (let i = s.mousses.length - 1; i >= 0; i--) {
      const m = s.mousses[i]; if ((m.t -= dt) <= 0) { s.mousses.splice(i, 1); continue; }
      if (m.t > 0.08 && m.K.includes(jk)) blesser(s, "mousse");
      for (let n = s.germes.length - 1; n >= 0; n--) {
        const g = s.germes[n]; if (g.neuf && g.attente > 0 || g.touche === m || !m.K.includes(kDe(g))) continue; g.touche = m;
        if (--g.pv > 0) { m.R.n++; g.nu = true; evt(s, "coque", { c: kDe(g) }); continue; }
        s.germes.splice(n, 1); s.st.germes++; m.R.g = (m.R.g || 0) + 1; if (m.R.g > 1) evt(s, "bouquet", { c: kDe(g), v: m.R.g }); prise(s, m, kDe(g), s.p.quoi === "germes" ? 32 : 22); evt(s, "germe", { c: kDe(g), g: g.g }); if (s.p.quoi === "germes") avancer(s, 1, kDe(g));
      }
      for (let n = s.colis.length - 1; n >= 0; n--) { const o = s.colis[n], k = s.lignes[o.l][Math.round(o.u)]; if (k === undefined || !m.K.includes(k)) continue; s.colis.splice(n, 1); if (o.bon) { s.serie = 0; s.reste = Math.max(1, s.reste - 2); evt(s, "gache", { c: k }); } else { prise(s, m, k, 18); evt(s, "colis", { c: k }); avancer(s, 1, k); } }
      const P = s.patron; if (P && !P.mort && !m.vuP && m.K.some(k => Math.abs(k % NC - P.x) < 1.45 && Math.abs(Math.floor(k / NC) - P.y) < 1.45)) { m.vuP = true; P.pv--; P.mal = 0.5; prise(s, m, Math.round(P.x) + Math.round(P.y) * NC, 12); evt(s, "coup", { x: P.x, y: P.y }); avancer(s, 1, Math.round(P.x) + Math.round(P.y) * NC); if (P.pv <= 0) { P.mort = s.t; s.st.patrons++; s.crachats.length = 0; evt(s, "abattu", { x: P.x, y: P.y }); } else if (P.pv === Math.round(P.max * 0.6) || P.pv === Math.round(P.max * 0.3)) { for (let i = 0; i < 2; i++) { const k = Math.round(P.x) + Math.round(P.y) * NC; if (s.sol[k] === 0) s.germes.push(germe(s, k, i ? "chasseur" : "rond", 1.2, true)); } evt(s, "colere", { x: P.x, y: P.y }); } }
    }
    // Fin d'une réaction : la chaîne et la série se paient ici. Une réaction qui n'attrape rien remet la série à zéro.
    if (s.enCours) for (let i = s.enCours.length - 1; i >= 0; i--) { const R = s.enCours[i]; if (s.t - R.t < RE.mousse + 0.02) continue; s.enCours.splice(i, 1); if (!R.n && !R.utile) { s.serie = 0; s.vains = (s.vains || 0) + 1; retomber(s); evt(s, "rien", {}); continue; } s.serie++; s.st.reaction = Math.max(s.st.reaction, R.m); let v = Math.min(5, s.serie - 1) * 3; if (R.m > 1) { const q = (R.p || 1) - 1, b = R.m - R.p; v += Math.min(90, 6 * q * (q + 1) / 2 + 9 * q + 2 * b); s.st.chaines++; } gagner(s, v, jk, false); v = R.m > 1 && s.adire >= 10 ? s.adire : 0; if (v) s.adire = 0; const haut = (R.p > 1 || R.m > 3 ? 0.5 : 0) + (R.g > 1 ? 0.5 : 0); if (haut) grimper(s, haut, jk); if (R.m > 1 || s.serie > 2) evt(s, "reaction", { m: R.m, n: R.n, v, serie: s.serie }); }
    for (const g of s.germes) {
      if (g.attente > 0) { g.attente -= dt; continue; } g.age += dt; if (g.repos > 0) g.repos -= dt;
      if (g.guet > 0) { if ((g.guet -= dt) <= 0) { g.fonce = g.d = g.vise; g.p = 0; } }
      else if (g.pause > 0) { if ((g.pause -= dt) <= 0 && g.d < 0) choisir(s, g); }
      else if (g.d < 0) { if (!guetter(s, g)) choisir(s, g); }
      else {
        g.p += (g.fonce >= 0 ? RUEE : GERMES[g.g].v * (g.nu ? 1.25 : 1)) * s.p.vit * dt;
        if (g.p >= 1) {
          g.c += DIRS[g.d][0]; g.r += DIRS[g.d][1]; g.p -= 1; let k = g.c + g.r * NC; if (g.g === "baveux" && s.total && !s.sale[k] && !s.reussi) { s.sale[k] = 1; s.modif++; }
          if (s.trappe[k] >= 0) { k = s.trappe[k]; g.c = k % NC; g.r = (k - g.c) / NC; g.attente = 0.5; g.p = 0; }                                            // il sort du passe-plat : un instant sans danger
          if (g.g === "gourmand") { const q = s.pastilles.find(o => !o.g && kDe(o) === k); if (q && !s.pastilles.some(o => o.g === g)) { q.g = g; q.d = -1; q.but = -1; q.p = 0; evt(s, "avale", { c: k }); } }
          if (g.fonce >= 0) { if (!libre(s, g.c + DIRS[g.d][0], g.r + DIRS[g.d][1])) { g.fonce = -1; g.repos = 1.8; g.p = 0; choisir(s, g); g.pause = 0.45; } }
          else if (!guetter(s, g)) { choisir(s, g); if (g.d < 0 || g.pause > 0) g.p = 0; }
        }
      }
      const q = posDe(g); if (Math.abs(q[0] - pj[0]) + Math.abs(q[1] - pj[1]) < RE.contact) blesser(s, "germe");
      if (T.division && g.age > T.division && s.germes.length < 9 && !s.reussi) { g.age = 0; const k = kDe(g); s.germes.push(germe(s, k, g.g, 0.8)); evt(s, "divise", { c: k }); }
    }
    patron(s, dt); livrer(s, dt);
    for (let i = s.crachats.length - 1; i >= 0; i--) { const o = s.crachats[i]; if ((o.t -= dt) > 0) continue; s.crachats.splice(i, 1); evt(s, "impact", { c: o.k }); if (jk === o.k) blesser(s, "spore"); else if (s.sol[o.k] === 0 && !s.objets[o.k] && s.h() < 0.3 && s.germes.length < 5) s.germes.push(germe(s, o.k, "rond", 1.2, true)); else if (s.sol[o.k] === 0 && !s.objets[o.k] && !s.reserve[o.k] && s.h() < 0.5 && Math.abs(o.k % NC - j.c) + Math.abs(Math.floor(o.k / NC) - j.r) > 2 && !s.pastilles.some(q => kDe(q) === o.k)) { s.sol[o.k] = CARTON; garnir(s, o.k); s.livre[o.k] = s.t; s.modif++; } }
    if (s.lignes) { for (let i = s.colis.length - 1; i >= 0; i--) { const o = s.colis[i]; o.u += dt * 1.05 * s.p.vit; if (o.u > s.lignes[o.l].length - 0.6) s.colis.splice(i, 1); } if ((s.colisT -= dt) <= 0) { s.colisT = 1.55 / s.p.vit; const l = s.ligneN = 1 - (s.ligneN || 0); if (!s.colis.some(o => o.l === l && o.u < 1.2)) s.colis.push({ l, u: -0.4, bon: s.h() < 0.36, n: s.modif + s.t }); } }
    if (jk === s.depuis) s.immo = (s.immo || 0) + dt; else { s.depuis = jk; s.immo = 0; }
    if ((s.renfortT -= dt) <= 0) { s.renfortT = 1; entretien(s); }
  }
  const p_reste = s => s.p.but - s.fait;
  // Une fois par seconde : renforts, pontes, livraisons, et la garantie d'une issue.
  function entretien(s) {
    const T = s.p.T, j = kDe(s.j), loin = k => Math.abs(k % NC - s.j.c) + Math.abs(Math.floor(k / NC) - s.j.r);
    if (s.aChoisir && proposer(s)) s.aChoisir = false;
    const min = T.garde ? T.garde + Math.min(3, s.p.extra) : T.patron ? 0 : 1; s.manque = s.germes.length < min ? (s.manque || 0) + 1 : 0;
    if (s.manque >= (T.garde ? 2 : 7)) { const L = []; for (let k = 0; k < NK; k++) if (s.sol[k] === 0 && loin(k) >= 6 && k !== s.porte) L.push(k); if (L.length) { const k = L[Math.floor(s.h() * L.length)], G = T.renfort || ["rond"]; s.germes.push(germe(s, k, G[Math.floor(s.h() * G.length)], 1.4)); s.manque = 0; } }
    if (T.ponte && !s.reussi && (s.ponteT = (s.ponteT || 2) + 1) >= T.ponte && s.germes.length < 7) { s.ponteT = 0; const L = []; for (let k = 0; k < NK; k++) if (s.sol[k] === NID && loin(k) > 2) L.push(k); if (L.length) { const n = L[Math.floor(s.h() * L.length)], V = DIRS.map(([x, y]) => [n % NC + x, Math.floor(n / NC) + y]).filter(q => libre(s, q[0], q[1])); if (V.length) { const q = V[Math.floor(s.h() * V.length)]; s.germes.push(germe(s, q[0] + q[1] * NC, "rond", 1.4, true)); evt(s, "ponte", { c: n }); } } }
    if (!s.mousses.length && !s.reveils.length) {
      const q = s.p.quoi;
      // Avant l'objectif, rien ne revient, sauf ce qu'une salle à flux consomme (les bidons), par trois ou quatre et annoncé ; après, quelques cartons pour qui reste prendre des points.
      if (!s.arrivages.length && s.reste > 6) {
        if (q === "bidons" && !s.reussi && compte(s, BIDON) <= Math.min(3, p_reste(s) - 1)) annoncerLivraison(s, BIDON, Math.min(4, Math.max(2, p_reste(s))));
        else if (T.flux && !s.reussi && compte(s, BIDON) === 0 && (s.sansB = (s.sansB || 0) + 1) > 6) { s.sansB = 0; annoncerLivraison(s, BIDON, T.flux); }
        else if (s.reussi && s.reste > 12 && compte(s, CARTON) <= 3 && s.t - (s.tLivre || -99) > 7) { s.tLivre = s.t; annoncerLivraison(s, q === "glace" ? GLACE : q === "bidons" ? BIDON : CARTON, 5); }
      }
      if (!s.pastilles.length && !s.crachats.length) degager(s, true);
    }
  }
  const pas = (s, dt) => { s.acc += Math.min(dt, 0.5); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } };
  const avance = s => s.reussi ? 1 : s.fait / s.p.but;
  // Au-delà de l'objectif, chaque point de plus vaut un peu moins que le précédent. T.or : les points de la salle qui valent l'or (2 250) ; l'argent est à 55 % de là,
  // le platine à 162 %. Le parfait (2 500) demande de tout réussir, le plafond (3 000) ne s'atteint pas à l'usure.
  const PENTE = [[0, 0], [0.55, 880], [1, 1250], [1.62, 1450], [2.4, 1560], [5, 1800], [12, 2000]], plus = x => { for (let i = 1; i < PENTE.length; i++) if (x < PENTE[i][0]) { const [a, u] = PENTE[i - 1], [b, v] = PENTE[i]; return u + (v - u) * (x - a) / (b - a); } return 2000; };
  // Le sans-faute : aucune surblouse perdue, le multiplicateur monté au repère de la salle, au plus une pastille pour rien sur dix (trois admises, quatre chez les isolateurs, où les germes bougent), et la sortie par la porte. Lui seul donne 2 500 et plus,
  // donc le platine (2 450) ; tout le reste se tasse sous 2 440, l'or (2 250) restant ouvert après une ou deux surblouses perdues.
  const repere = s => Math.min(4, REPERE[s.p.base] + (s.elan ? 0.5 : 0));     // parti à x1,5 avec l'élan : un cran de plus
  const REPERE = [2, 2, 4, 1.5, 1.5, 2, 2.5, 3, 3.5, 2.5], manques = s => [s.touches ? "blouse" : "", (s.haut || 1) < repere(s) ? "mult" : "", (s.vains || 0) > Math.max(s.p.base === 4 ? 4 : 3, 0.1 * (s.posees || 0)) ? "vains" : "", s.sorti ? "" : "porte", s.sursis ? "temps" : ""].filter(Boolean);
  // Une ou deux petites erreurs (une surblouse perdue, ou une des trois autres qualités manquée) laissent l'or : plancher un peu au-dessus de 2 250, départagé par les points. Au-delà de deux, ce coup de pouce s'éteint en pente, une erreur à moitié faite comptant pour moitié (`fautes`).
  const erreurs = s => manques(s).filter(m => m !== "blouse").length + s.touches, orTenu = b => 2252 + 0.16 * Math.max(0, Math.min(1000, b - 1650));
  const fautes = s => { const M = manques(s), v = Math.max(s.p.base === 4 ? 4 : 3, 0.1 * (s.posees || 0)); return s.touches + M.reduce((a, m) => a + (m === "blouse" ? 0 : m === "mult" ? Math.min(1, (repere(s) - (s.haut || 1)) / (repere(s) - 1)) : m === "vains" ? Math.min(1, ((s.vains || 0) - v) / 4) : 1), 0); };
  const tasser = v => v <= 2300 ? v : 2300 + 140 * (1 - Math.exp((2300 - v) / 140));
  // Le barème d'une salle libérée, sans arrondi. Le score affiché et rendu est s.vu.
  const bareme = s => { const b = 1000 + plus(s.sur / s.p.T.or) + (s.prime || 0), t = tasser(b); return (1 + s.p.n / 2) * (s.parfait ? Math.min(3000, 2500 + 0.4 * Math.max(0, b - 2300)) : s.conclu ? t + Math.max(0, 1 - Math.max(0, fautes(s) - 2)) * Math.max(0, orTenu(b) - t) : t); };
  // Le compte du haut, à l'unité près (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : à chaque prise, il rejoint les neuf dixièmes de ce que vaut déjà la salle,
  // au prorata de l'objectif ; la fin paie le reste, tenue intacte comprise. Il ne redescend jamais, même salle manquée : il garde ce qu'il a gagné.
  const PART = 0.9, score = s => s.vu;
  function verser(s) { const d = Math.floor(s.conclu ? bareme(s) : PART * avance(s) * bareme(s) + (1 - avance(s)) * 0.08 * s.sur * (1 + s.p.n / 2)) - s.vu; if (d > 0) { s.vu += d; s.adire += d; } }
  // Au dernier instant, une fois la salle libérée : la prime d'une tenue intacte. Un passage sans faute vaut ainsi le platine, une ou deux surblouses perdues laissent l'or possible.
  const PRIME = 340, conclure = s => { if (s.conclu) return; s.conclu = true; if (s.reussi && !s.touches) { s.prime = PRIME; s.parfait = !manques(s).length; s.st.intactes = 1; } if (s.reussi) verser(s); };
  // Pour les étoiles du bandeau, pendant la partie : ce que vaudrait la salle finie dans cet état, au prorata de l'objectif. Le barème, lui, ne change pas.
  const enVue = s => { if (s.conclu || s.fini && !s.reussi) return score(s); const v = Object.assign({}, s, { reussi: true, sorti: true, conclu: true, prime: s.touches ? 0 : PRIME }); v.parfait = false; const a = avance(s), c = 1 + s.p.n / 2, brut = c * tasser(1000 + plus(s.sur / s.p.T.or) + v.prime), vaut = erreurs(v) <= 1 ? bareme(v) : erreurs(v) === 2 ? (bareme(v) + brut) / 2 : brut, u = s.reussi ? 0.77 + 0.23 * Math.min(1, (s.t - s.tFait) / 26) : 0.1 * a + 0.62 * a * a; return Math.max(score(s), Math.floor(u * vaut / 10) * 10); };
  const reserveApres = s => s.reussi && !s.touches ? 1 : 0;
  const coeur = { tirage, RE, NC, NR, NK, PAS, DIRS, SALLES, GERMES, BONUS, MUR, CARTON, GLACE, BIDON, LAMPE, NID, CONVOYEUR, ABSORBE, plan, creer, unPas, pas, croix, prevoir, refuge, atteindre, issue, poser, blesser, regle, regard, aligne, libre, caseDe, kDe, posDe, avance, score, conclure, manques, erreurs, repere, enVue, reserveApres, compte };
  if (typeof document === "undefined") { module.exports = coeur; return; }

  /* ================= Le dessin ================= */
  const { N, W, monter, boucle, texte, trait, vib, pave: commandes } = PharmacoSocle, CR = "#FFFBF2", JAUNE = "#ECD567", ORANGE = "#EC7739", ROSE = "#E5B4D9", VIOLET = "#B9A6F0", VERT = "#7BE0B0";
  const ICI = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, ""), LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";     // sans l'image, un P
  // La salle vue d'en haut et de face, en perspective : le fond est plus étroit que l'avant. x et y en cases, z en pixels de hauteur.
  const H = 640, KT = 0.86, Y0 = 114, Y1 = 448, CASE = 31.4, HM = 20, MURH = 62;
  const ech = y => 1 / (1 / KT + (1 - 1 / KT) * y / NR), px = (x, y) => 180 + (x - NC / 2) * CASE * ech(y), py = (y, z) => Y0 + (Y1 - Y0) * (ech(y) - KT) / (1 - KT) - (z || 0) * ech(y);
  const teinte = (c, f) => { const n = parseInt(c.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; };
  const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const alea = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };       // hasard figé : le décor ne change pas d'une image à l'autre
  const deg = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return q; };
  const halo = (g, x, y, r, L) => { const q = g.createRadialGradient(x, y, 0, x, y, r); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const rect = (g, c, x, y, w, h, r) => { g.fillStyle = c; if (!r) return g.fillRect(x, y, w, h); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const disque = (g, c, x, y, r, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry === undefined ? r : ry, 0, 0, 6.3); g.fill(); };
  const quad = (g, x0, y0, x1, y1, z) => { g.beginPath(); g.moveTo(px(x0, y0), py(y0, z)); g.lineTo(px(x1, y0), py(y0, z)); g.lineTo(px(x1, y1), py(y1, z)); g.lineTo(px(x0, y1), py(y1, z)); g.closePath(); };
  // Un volume posé au sol : flanc visible du côté du centre, face avant, dessus. face(g, l, h) et haut(g) ajoutent les détails.
  function pave(g, x0, y0, x1, y1, z0, z1, C, face, haut) {
    const k = ech(y1), gauche = (x0 + x1) / 2 > NC / 2, xf = gauche ? x0 : x1, X = px(x0, y1), L = px(x1, y1) - X, yb = py(y1, z0), yt = py(y1, z1);
    const tour = () => { g.beginPath(); g.moveTo(X, yb); g.lineTo(X, yt); g.lineTo(px(x0, y0), py(y0, z1)); g.lineTo(px(x1, y0), py(y0, z1)); g.lineTo(X + L, yt); g.lineTo(X + L, yb); g.closePath(); };
    if (C[4]) { tour(); g.strokeStyle = C[4]; g.lineWidth = 3.6; g.lineJoin = "round"; g.stroke(); }                             // le liseré clair : ceci se dissout
    g.fillStyle = C[2]; g.beginPath(); g.moveTo(px(xf, y0), py(y0, z0)); g.lineTo(px(xf, y0), py(y0, z1)); g.lineTo(px(xf, y1), yt); g.lineTo(px(xf, y1), yb); g.closePath(); g.fill();
    g.fillStyle = deg(g, 0, yt, 0, yb, [C[1], teinte2(C[1], -0.28)]); g.fillRect(X, yt, L, yb - yt);
    if (face) { g.save(); g.beginPath(); g.rect(X, yt, L, yb - yt); g.clip(); g.translate(X, yt); g.scale(k, k); face(g, L / k, (yb - yt) / k); g.restore(); }
    g.fillStyle = deg(g, px(x0, y0), py(y0, z1), px(x1, y1), yt, [teinte2(C[0], 0.28), C[0], teinte2(C[0], -0.1)]); quad(g, x0, y0, x1, y1, z1); g.fill();
    if (haut) { g.save(); g.clip(); g.translate(px((x0 + x1) / 2, (y0 + y1) / 2), py((y0 + y1) / 2, z1)); g.scale(k, k * 0.95); haut(g); g.restore(); }
    if (C[5]) { tour(); g.fillStyle = C[5]; g.fill(); }                                                                            // le mobilier reste en retrait
    g.strokeStyle = C[5] ? "rgba(255,255,255,.28)" : "rgba(255,255,255,.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(X + 0.5, yt + 0.4); g.lineTo(X + L - 0.5, yt + 0.4); g.stroke();                     // l'arête qui prend la lumière
    g.strokeStyle = C[3] || "rgba(20,6,60,.55)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(X, yb); g.lineTo(X, yt); g.lineTo(px(x0, y0), py(y0, z1)); g.lineTo(px(x1, y0), py(y0, z1)); g.lineTo(X + L, yt); g.lineTo(X + L, yb); g.closePath(); g.stroke();
  }
  const teinte2 = (c, f) => c[0] === "#" ? teinte(c, f) : c;

  // Mobilier : les détails de la face avant (l x h, environ 29 x 20) et du dessus, propres à chaque lieu ; v varie d'une case à l'autre.
  const MEUBLES = [
    { C: ["#D9DEEA", "#8E9AB5", "#6C7793"], face: (g, l, h, v) => { rect(g, "#4A5674", 1.5, 2, l - 3, h - 4); for (let i = 0; i < 3; i++) { const c = ["#5B8FD6", "#EC9A57", "#7CC4A0", "#C9A6E8"][Math.floor(v * 9 + i) % 4]; rect(g, c, 3 + i * 8.4, 4, 7, 6, 1); rect(g, "rgba(255,255,255,.45)", 3 + i * 8.4, 4, 7, 1.4); rect(g, "#FFFBF2", 5 + i * 8.4, 7, 3, 1.6); } rect(g, "#C3CBDD", 1, 11, l - 2, 1.6); for (let i = 0; i < 4; i++) rect(g, i % 2 ? "#E9E3D3" : "#B9A6F0", 3 + i * 6.2, 13.4, 5, 4.6, 0.6); }, haut: (g, v) => { if (v > 0.45) { rect(g, "rgba(30,20,70,.25)", -7, -4, 14, 10, 2); rect(g, "#F3EFE4", -8, -6, 14, 10, 1.5); rect(g, "#5B8FD6", -6, -4, 6, 2); } } },
    { C: ["#7C879E", "#46506A", "#333C54"], face: (g, l, h, v) => { rect(g, "#3B2212", 2, 2, l - 4, h - 3); for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const c = ["#D8A868", "#C08A4E", "#E3BC84"][Math.floor(v * 7 + i + r) % 3]; rect(g, c, 3.2 + i * 8, 3 + r * 9, 7, 6.4, 0.6); rect(g, "#EBCB97", 6 + i * 8, 3 + r * 9, 1.4, 6.4); } rect(g, "#F28A2E", 0, 0, 2.6, h); rect(g, "#F28A2E", l - 2.6, 0, 2.6, h); rect(g, "#FFC27A", 0, 0, 0.9, h); rect(g, "#F28A2E", 0, 9.8, l, 1.8); }, haut: (g, v) => { rect(g, "#F28A2E", -17, -14, 34, 2.4); rect(g, "#F28A2E", -17, 11, 34, 2.4); for (let i = -2; i < 3; i++) rect(g, "rgba(20,26,50,.35)", i * 6 - 1, -11, 1.6, 22); if (v > 0.45) { rect(g, "rgba(20,20,40,.35)", -7, -4, 13, 9, 1); rect(g, "#8FC7E8", -8, -6, 13, 9, 1.5); rect(g, "#E2F3FC", -8, -6, 13, 2.4, 1); } } },
    { C: ["#FBFDFF", "#D9E6F2", "#A8BCD2"], face: (g, l, h, v) => { rect(g, "#B8CBDF", 2, 1.5, l - 4, 3.4, 1); disque(g, v > 0.5 ? "#7BE0B0" : "#EC7739", l - 5, 3.2, 1.1); disque(g, "#7D93AC", l / 2, 12, 7.4); disque(g, halo(g, l / 2 - 2, 10, 8, ["#CFF3FF", "#4FB1DE", "#1B5C93"]), l / 2, 12, 5.8); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(l / 2 - 1.5, 14, 4, 1.8, 0.2, 0, 6.3); g.fill(); disque(g, "#fff", l / 2 + 2, 13, 1.4); disque(g, "rgba(255,255,255,.85)", l / 2 - 2.4, 9.2, 1.5, 0.9); }, haut: (g, v) => { if (v > 0.55) { rect(g, "#8FC7E8", -8, -5, 7, 8, 2); rect(g, "#fff", -7, -3, 5, 3); rect(g, "#E5B4D9", 1, -4, 7, 7, 2); } } },
    { C: ["#EAF7FF", "#8FB4CF", "#6A90AE"], face: (g, l, h, v) => { rect(g, "#5C82A3", 2, 3, l - 4, h - 5, 1.5); for (let i = 0; i < 4; i++) { rect(g, ["#CDEBFA", "#B9A6F0", "#9ED9EE"][Math.floor(v * 5 + i) % 3], 4 + i * 6, 6, 4, 8, 1); rect(g, "#fff", 4 + i * 6, 5, 4, 2, 1); } g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(4, 3); g.lineTo(12, 3); g.lineTo(5, h - 2); g.lineTo(2, h - 2); g.fill(); g.fillStyle = "#F4FCFF"; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 5, 0); g.lineTo(i * 5 + 4, 0); g.lineTo(i * 5 + 2, 3 + alea(v * 90 + i) * 6); g.fill(); } }, haut: (g, v) => { disque(g, "#fff", -5, -1, 10, 7); disque(g, "#fff", 6, 1, 8, 6); disque(g, "rgba(150,200,230,.4)", 3, 4, 8, 2.4); } },
    { C: ["rgba(214,247,250,.92)", "#A9D9DE", "#7FB6C0"], face: (g, l, h, v) => { rect(g, deg(g, 0, 0, l, h, ["#E9FCFF", "#8ED2DC"]), 2, 1.6, l - 4, h - 5, 2); disque(g, "#7C5BD0", 9, 10, 4.2); disque(g, "#4A2F9A", 9, 10, 2.6); disque(g, "#7C5BD0", l - 9, 10, 4.2); disque(g, "#4A2F9A", l - 9, 10, 2.6); g.fillStyle = "rgba(255,255,255,.65)"; g.beginPath(); g.moveTo(5, 2); g.lineTo(10, 2); g.lineTo(5, 13); g.lineTo(3, 13); g.fill(); rect(g, "#EEF3F6", 0, h - 3.4, l, 3.4); disque(g, v > 0.3 ? "#3ED08A" : "#ECD567", l / 2, h - 1.7, 1); }, haut: (g) => { rect(g, "rgba(255,255,255,.55)", -11, -8, 22, 4, 1); disque(g, "#5E7C86", 0, 3, 5, 3.4); disque(g, "#33505A", 0, 3, 3.4, 2.2); } },
    { C: ["#F2C230", "#D79A1C", "#A06E10"], face: (g, l, h, v) => { rect(g, "#2A2350", 3, 3, l - 6, 9, 1.5); rect(g, "#5CE0C0", 5, 5, 8, 5, 0.6); rect(g, "#12403F", 6, 7, 5, 1); disque(g, "#EC4B3B", l - 7, 7.5, 1.8); disque(g, "#5BD68A", l - 12, 7.5, 1.8); g.save(); g.beginPath(); g.rect(0, h - 5, l, 5); g.clip(); for (let i = -1; i < 7; i++) { g.fillStyle = i % 2 ? "#2A2350" : "#FFD95A"; g.beginPath(); g.moveTo(i * 5.5, h); g.lineTo(i * 5.5 + 5.5, h); g.lineTo(i * 5.5 + 9, h - 5); g.lineTo(i * 5.5 + 3.5, h - 5); g.fill(); } g.restore(); }, haut: (g, v) => { disque(g, "#6E5210", 0, 0, 8, 6); disque(g, "#C9CEDC", 0, -1, 6.6, 4.8); disque(g, "#7E879E", 0, -1, 3, 2); if (v > 0.6) rect(g, "#EC4B3B", 7, -8, 4, 5, 1.6); } },
    { C: ["#4A4C8C", "#2C2D62", "#1D1E48"], face: (g, l, h, v) => { rect(g, "#15163A", 2, 2, l - 4, h - 4); for (let i = 0; i < 4; i++) rect(g, ["#4F63A8", "#6A4F94", "#3F7C94"][Math.floor(v * 8 + i) % 3], 3.5 + i * 6, 4 + (i % 2), 4.6, 6, 0.6); rect(g, "#3A3C78", 2, 11, l - 4, 1.4); disque(g, v > 0.5 ? "#58E6A8" : "#FF9A4A", l - 5, 15, 1.2); disque(g, v > 0.5 ? "rgba(88,230,168,.3)" : "rgba(255,154,74,.3)", l - 5, 15, 3.4); }, haut: (g, v) => { if (v > 0.5) { rect(g, "#6C70B8", -8, -5, 12, 8, 1); rect(g, "#8C90D8", -8, -5, 12, 1.4); } } },
    { C: ["#F4D9B8", "#C97B45", "#9A5428"], face: (g, l, h, v) => { rect(g, "#5A2410", 2.4, 2, l - 5, h - 4, 2); rect(g, halo(g, l / 2, 10, 14, ["#FFE9A8", "#FFA63E", "#C9501A"]), 3.6, 3.2, l - 7.4, h - 6.4, 1.4); for (let i = 0; i < 3; i++) { disque(g, "rgba(255,246,214,.9)", 8 + i * 6.6, 12.4, 2.9, 1.3); disque(g, ["#D85A8C", "#6FAE58", "#B36AD0"][Math.floor(v * 6 + i) % 3], 8 + i * 6.6, 12, 1.3, 0.7); } rect(g, "#8A3E1A", 3, 9, l - 6, 0.8); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(5, 4, 3, h - 8); }, haut: (g, v) => { for (let i = -2; i < 3; i++) rect(g, "#A8683C", i * 4 - 1, -5, 2, 9, 1); } },
    { C: ["#E6F1F0", "#9DB9BC", "#728F94"], face: (g, l, h, v) => { rect(g, "#6F8D93", 2, 5, l - 4, h - 7, 1); rect(g, "#C4DADB", 3, 6, l / 2 - 4, h - 9, 1); rect(g, "#C4DADB", l / 2 + 1, 6, l / 2 - 4, h - 9, 1); rect(g, "#56767C", l / 2 - 4, 10, 1.4, 4); rect(g, "#56767C", l / 2 + 2.6, 10, 1.4, 4); rect(g, "rgba(255,255,255,.7)", 0, 0.6, l, 1.6); }, haut: (g) => { rect(g, "#7FA3A8", -10, -6, 20, 12, 4); rect(g, "#3FA7B8", -8.4, -4.4, 16.8, 9, 3); disque(g, "rgba(255,255,255,.7)", -3, -1, 4, 1.4); rect(g, "#EDF4F4", -1.2, -9, 2.4, 7, 1); } },
    { C: ["#6B5A8E", "#3A2A5E", "#261A44"], face: (g, l, h, v) => { rect(g, "#160B30", 3, 1.6, l - 6, h - 3, 3); rect(g, deg(g, 0, 0, 0, h, ["#C8FF7A", "#4FBF3E", "#1B5B33"]), 4.4, 4 + v * 3, l - 8.8, h - 7 - v * 3, 2); for (let i = 0; i < 4; i++) disque(g, "rgba(240,255,200,.8)", 7 + i * 4.6, 8 + alea(v * 40 + i) * 7, 0.8 + alea(v * 9 + i)); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(6, 3, 2.4, h - 7); }, haut: (g) => { disque(g, "#1B0F38", 0, 0, 10, 7); disque(g, halo(g, 0, 0, 9, ["#E6FFB0", "#7FE05A", "#2C7A3A"]), 0, -0.6, 8, 5.4); disque(g, "rgba(255,255,255,.7)", -3, -2.4, 2.4, 1); } },
  ];

  // Les dix lieux : sol, mur du fond, lumière. ombre : longueur portée au sol (x, y) par pixel de hauteur ; air : ce qui flotte.
  const LIEUX = [
    { sourd: "#716470", sol: ["#F7E6CF", "#EFD8BC"], joint: "rgba(140,80,50,.22)", bord: "#8D6FB8", ombre: [-0.034, 0.012], oc: "rgba(96,44,88,.34)", air: "poussiere", lampe: "#FFC477" },
    { sourd: "#827A7F", sol: ["#A79C93", "#9C9088"], joint: "rgba(40,25,20,.2)", bord: "#5A3A24", ombre: [0.012, 0.022], oc: "rgba(30,14,10,.42)", air: "poussiere", lampe: "#FFB04A" },
    { sourd: "#5B686F", sol: ["#CDEBF2", "#B4DCE8"], joint: "rgba(30,100,140,.25)", bord: "#3C7FA6", ombre: [0.016, 0.012], oc: "rgba(16,60,110,.32)", air: "vapeur", lampe: "#FFFFFF" },
    { sourd: "#536675", sol: ["#B8D4E6", "#A9C8DE"], joint: "rgba(30,70,120,.25)", bord: "#2F5E8A", ombre: [0.014, 0.016], oc: "rgba(14,44,100,.36)", air: "neige", lampe: "#BDEBFF" },
    { sourd: "#56666B", sol: ["#E9F6F2", "#DCEFEA"], joint: "rgba(40,120,120,.14)", bord: "#3E8C94", ombre: [0.006, 0.018], oc: "rgba(20,70,90,.28)", air: "", lampe: "#E8FFFF" },
    { sourd: "#ADADAD", sol: ["#77708C", "#6E6783"], joint: "rgba(20,10,50,.3)", bord: "#3A2F66", ombre: [0.02, 0.016], oc: "rgba(14,6,44,.44)", air: "poussiere", lampe: "#FFD24A" },
    { sourd: "#FFFFFF", sol: ["#5C64A6", "#535A99"], joint: "rgba(8,8,50,.4)", bord: "#22245A", ombre: [0.016, 0.014], oc: "rgba(4,4,34,.5)", air: "", lampe: "#BFD0FF" },
    { sourd: "#736370", sol: ["#D99A6A", "#CC8A5A"], joint: "rgba(110,40,20,.3)", bord: "#7A331C", ombre: [0.01, 0.022], oc: "rgba(80,20,10,.4)", air: "chaleur", lampe: "#FF9A3E" },
    { sourd: "#A3B0B0", sol: ["#7FCFC4", "#6CBFB6"], joint: "rgba(240,255,250,.4)", bord: "#1F6F72", ombre: [0.018, 0.012], oc: "rgba(6,60,70,.36)", air: "vapeur", lampe: "#EFFFFA" },
    { sourd: "#DBDBDB", sol: ["#5B4A7E", "#524273"], joint: "rgba(14,4,40,.5)", bord: "#241544", ombre: [0.01, 0.02], oc: "rgba(8,0,30,.5)", air: "spores", lampe: "#A8FF6A" },
  ];
  const XG = px(0, 0), XD = px(NC, 0), LM = XD - XG, HAUTM = Y0 - MURH * KT;
  // Le mur du fond, en coordonnées locales : l x h (296 x 53), origine en haut à gauche.
  const MURS = [
    (g, l, h) => {                                                          // le sas, au lever du soleil
      rect(g, deg(g, 0, 0, 0, h, ["#E9D3E8", "#F8E3D2"]), 0, 0, l, h); rect(g, "#C9A7CF", 0, h - 13, l, 13); rect(g, "rgba(255,255,255,.5)", 0, h - 13, l, 1.4); for (let i = 0; i < 12; i++) rect(g, "rgba(120,70,140,.18)", i * 26, h - 12, 1.2, 12);
      const x = 196, w = 84; rect(g, "#fff", x - 4, 3, w + 8, 34, 2); rect(g, deg(g, 0, 4, 0, 34, ["#7FB2E8", "#F6B7A8", "#FFD98A"]), x, 6, w, 28); disque(g, halo(g, x + 58, 24, 26, ["#FFFDEB", "rgba(255,226,130,.85)", "rgba(255,200,110,0)"]), x + 58, 24, 26, 18); disque(g, "#FFF9DC", x + 58, 24, 7);
      g.fillStyle = "#8E6FA8"; g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 27); g.lineTo(x + 14, 27); g.lineTo(x + 14, 23); g.lineTo(x + 24, 23); g.lineTo(x + 24, 29); g.lineTo(x + 44, 30); g.lineTo(x + 52, 28); g.lineTo(x + 84, 31); g.lineTo(x + 84, 34); g.fill(); rect(g, "#fff", x + 40, 5, 2.6, 30); rect(g, "#fff", x, 18, w, 1.8); rect(g, "#D9C3DE", x - 6, 36, w + 12, 3);
      for (let i = 0; i < 4; i++) { const u = 22 + i * 17; rect(g, "#7C68C4", u - 1.5, 9, 3, 4, 1); g.fillStyle = ["#fff", "#DDEBFA", "#fff", "#F4E3F2"][i]; g.beginPath(); g.moveTo(u - 2, 12); g.lineTo(u + 2, 12); g.lineTo(u + 6.5, 34); g.lineTo(u - 6.5, 34); g.fill(); g.strokeStyle = "rgba(90,50,130,.35)"; g.lineWidth = 0.8; g.stroke(); }
    },
    (g, l, h) => {                                                          // la réserve : bardage, rideau de fer, lampes chaudes
      rect(g, deg(g, 0, 0, 0, h, ["#4A3428", "#7A5A44"]), 0, 0, l, h); for (let i = 0; i < 50; i++) rect(g, i % 2 ? "rgba(255,220,170,.07)" : "rgba(0,0,0,.14)", i * 6, 0, 3, h);
      rect(g, "#2E1E16", 176, 6, 92, h - 6); for (let i = 0; i < 9; i++) rect(g, i % 2 ? "#A9A39A" : "#C4BEB4", 179, 8 + i * 5, 86, 5); rect(g, "#F2C230", 179, h - 6, 86, 3); for (let i = 0; i < 9; i++) rect(g, "#2A2350", 181 + i * 10, h - 6, 5, 3);
      for (let i = 0; i < 6; i++) { const x = 74 + i * 15.5, k = 9 + alea(i) * 10; rect(g, ["#C08A4E", "#D8A868"][i % 2], x, h - k - 3, 14, k); rect(g, "#EBCB97", x + 5.5, h - k - 3, 3, k); }
      for (const x of [40, 148, 256]) { rect(g, "#1E130D", x - 0.6, 0, 1.2, 7); disque(g, halo(g, x, 13, 34, ["rgba(255,214,130,.95)", "rgba(255,170,70,.35)", "rgba(255,150,50,0)"]), x, 13, 34, 26); g.fillStyle = "#2F2A28"; g.beginPath(); g.moveTo(x - 9, 12); g.quadraticCurveTo(x, 2, x + 9, 12); g.fill(); disque(g, "#FFF6D8", x, 12, 5, 2.4); }
    },
    (g, l, h) => {                                                          // la laverie : faïence, hublot, tuyaux
      rect(g, "#EAF7FB", 0, 0, l, h); for (let y = 0; y < 5; y++) for (let x = -1; x < 22; x++) { rect(g, (x + y) % 7 === 0 ? "#9FD6E6" : (x * 3 + y) % 5 ? "#F7FDFF" : "#DDF1F7", x * 14 + (y % 2 ? 7 : 0) + 0.6, y * 11 + 0.6, 12.8, 9.8, 1); }
      for (const [y, c] of [[7, "#C98A4A"], [13, "#8FB4C8"]]) { rect(g, c, 0, y, l, 3.6); rect(g, "rgba(255,255,255,.6)", 0, y + 0.5, l, 1); for (let i = 0; i < 6; i++) rect(g, teinte(c, -0.25), 20 + i * 52, y - 1, 5, 5.6, 1); }
      for (const x of [62, 238]) { disque(g, "#6E93AC", x, 32, 17); disque(g, deg(g, x - 12, 18, x + 12, 46, ["#D8F4FF", "#6BBFE2", "#2E84B4"]), x, 32, 14); disque(g, "rgba(255,255,255,.7)", x - 5, 26, 4, 2.4); for (let i = 0; i < 6; i++) disque(g, "rgba(255,255,255,.8)", x - 9 + i * 3.6, 39 + alea(i + x) * 4, 2.6); }
    },
    (g, l, h) => {                                                          // la chambre froide : panneaux d'acier, évaporateur, stalactites
      rect(g, deg(g, 0, 0, 0, h, ["#5F8FB2", "#A9CDE2"]), 0, 0, l, h); for (let i = 0; i < 7; i++) { rect(g, "rgba(20,60,100,.35)", i * 44, 0, 1.4, h); rect(g, "rgba(255,255,255,.4)", i * 44 + 1.6, 0, 1, h); }
      rect(g, "#DDEBF3", 108, 6, 104, 24, 3); rect(g, "#8FB0C6", 111, 9, 98, 18, 2); for (const x of [136, 184]) { disque(g, "#2C4E6B", x, 18, 8.4); for (let i = 0; i < 5; i++) { g.save(); g.translate(x, 18); g.rotate(i * 1.257); disque(g, "#BBD6E6", 0, -4.2, 2, 4); g.restore(); } disque(g, "#EAF7FF", x, 18, 1.8); }
      rect(g, "#12243E", 30, 12, 36, 15, 3); texte(g, "− 20 °C", 48, 20, 8, "#7FF0FF"); g.fillStyle = "#EFFAFF"; for (let i = 0; i < 40; i++) { const x = i * 7.6, k = 4 + alea(i * 3) * 11; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, 0); g.lineTo(x + 3, k); g.fill(); } g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 20; i++) g.lineTo(i * l / 20, h - 4 - alea(i + 50) * 6); g.lineTo(l, h); g.fill();
    },
    (g, l, h) => {                                                          // les isolateurs : baies vitrées, rampes de lumière froide
      rect(g, deg(g, 0, 0, 0, h, ["#F7FFFE", "#D3ECEB"]), 0, 0, l, h); for (let i = 0; i < 4; i++) { const x = 8 + i * 72; rect(g, "#7FB3BC", x, 11, 64, 32, 3); rect(g, deg(g, x, 12, x + 60, 42, ["#BFEAF0", "#6FB5C4", "#A8DDE4"]), x + 2, 13, 60, 28, 2); disque(g, "rgba(40,90,110,.45)", x + 18, 30, 5); rect(g, "rgba(40,90,110,.45)", x + 11, 34, 14, 8, 3); rect(g, "rgba(40,90,110,.3)", x + 36, 28, 18, 13); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.moveTo(x + 8, 13); g.lineTo(x + 22, 13); g.lineTo(x + 8, 41); g.lineTo(x + 2, 41); g.fill(); }
      for (let i = 0; i < 3; i++) { const x = 18 + i * 94; rect(g, "#B7D3D6", x - 2, 1, 76, 7, 2); rect(g, "#fff", x, 2.4, 72, 4, 2); rect(g, "rgba(220,255,255,.5)", x - 6, 7, 84, 4); }
    },
    (g, l, h) => {                                                          // le conditionnement : verrière d'usine, gyrophares
      rect(g, deg(g, 0, 0, 0, h, ["#433A6E", "#5F5590"]), 0, 0, l, h); for (let i = 0; i < 6; i++) { const x = 10 + i * 47; rect(g, "#2A2350", x, 5, 42, 30, 1.5); rect(g, deg(g, 0, 6, 0, 34, ["#6FB6E8", "#D8F0FA"]), x + 2, 7, 38, 26); disque(g, "rgba(255,255,255,.8)", x + 12 + alea(i) * 14, 16 + alea(i + 4) * 8, 9, 3.4); for (let j = 1; j < 3; j++) rect(g, "#2A2350", x + j * 13.4, 6, 1.5, 28); rect(g, "#2A2350", x, 19, 42, 1.5); }
      rect(g, "#F2C230", 0, h - 9, l, 5); for (let i = 0; i < 26; i++) { g.fillStyle = "#2A2350"; g.beginPath(); g.moveTo(i * 12, h - 4); g.lineTo(i * 12 + 6, h - 4); g.lineTo(i * 12 + 9, h - 9); g.lineTo(i * 12 + 3, h - 9); g.fill(); } for (const x of [4, l - 10]) { rect(g, "#8A1F1A", x, 36, 7, 6, 2); disque(g, halo(g, x + 3.5, 38, 16, ["rgba(255,150,70,.9)", "rgba(255,90,40,0)"]), x + 3.5, 38, 16); }
    },
    (g, l, h) => {                                                          // la nuit : lune et étoiles par la grande fenêtre
      rect(g, deg(g, 0, 0, 0, h, ["#1A1B4A", "#2A2C68"]), 0, 0, l, h); const x = 150; rect(g, "#3B3E86", x - 5, 2, 126, 42, 2); rect(g, deg(g, 0, 3, 0, 40, ["#060A30", "#1B2A6E"]), x, 5, 116, 36); for (let i = 0; i < 26; i++) disque(g, "#fff", x + 4 + alea(i) * 108, 7 + alea(i + 40) * 24, 0.4 + alea(i + 9) * 0.7);
      disque(g, halo(g, x + 84, 18, 30, ["rgba(220,230,255,.8)", "rgba(140,160,255,.25)", "rgba(120,140,255,0)"]), x + 84, 20, 30, 20); disque(g, "#F6F3DC", x + 84, 18, 9); disque(g, "#DAD5B8", x + 81, 16, 2); disque(g, "#DAD5B8", x + 87, 21, 1.4); g.fillStyle = "#0A0D34"; for (let i = 0; i < 9; i++) { const k = 5 + alea(i + 3) * 9; g.fillRect(x + i * 13, 41 - k, 12, k); if (alea(i) > 0.4) rect(g, "#FFC85A", x + i * 13 + 3 + alea(i) * 4, 41 - k + 3, 1.6, 1.8); } rect(g, "#3B3E86", x + 57, 4, 3, 38);
      rect(g, "#15163C", 20, 10, 56, 34, 2); texte(g, "PHARMACIE", 48, 18, 7.4, "#58E6A8"); rect(g, "#1F8A5E", 44, 25, 8, 14); rect(g, "#1F8A5E", 41, 28, 14, 8); rect(g, "#58E6A8", 45.4, 26.4, 5.2, 11.2); rect(g, "#58E6A8", 42.4, 29.4, 11.2, 5.2);
    },
    (g, l, h) => {                                                          // l'étuve : rangée de portes vitrées incandescentes
      rect(g, deg(g, 0, 0, 0, h, ["#5C2413", "#9A4A26"]), 0, 0, l, h); for (let i = 0; i < 5; i++) { const x = 6 + i * 58; rect(g, "#D8B08A", x, 6, 52, 44, 4); rect(g, "#4A1A0C", x + 4, 10, 44, 34, 3); rect(g, halo(g, x + 26, 28, 30, ["#FFF0B0", "#FFAE42", "#D25318"]), x + 6, 12, 40, 30, 2); for (let r = 0; r < 2; r++) { rect(g, "#8A3A16", x + 6, 25 + r * 12, 40, 1.4); for (let j = 0; j < 4; j++) { disque(g, "rgba(255,250,220,.9)", x + 12 + j * 9.4, 24 + r * 12, 3.6, 1.5); disque(g, ["#D85A8C", "#6FAE58", "#B36AD0"][(i + j + r) % 3], x + 12 + j * 9.4, 23.6 + r * 12, 1.8, 0.8); } } g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.moveTo(x + 10, 12); g.lineTo(x + 19, 12); g.lineTo(x + 10, 42); g.lineTo(x + 6, 42); g.fill(); rect(g, "#7A3A1C", x + 49, 22, 2, 12, 1); } texte(g, "37 °C", l - 24, 3.6, 6.4, "#FFE08A");
    },
    (g, l, h) => {                                                          // le lavage : mosaïque, puits de jour, pommeaux
      rect(g, "#2E8C8E", 0, 0, l, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 43; x++) rect(g, ["#3FA7A4", "#5BC0B6", "#2F9294", "#8ADBCB"][Math.floor(alea(x * 7 + y * 31) * 4)], x * 7 + 0.5, y * 7 + 0.5, 6, 6, 0.8);
      const x = 98; rect(g, "#D8F2EC", x - 4, 2, 108, 32, 14); rect(g, deg(g, 0, 4, 0, 32, ["#BDF0FF", "#F4FFF6"]), x, 5, 100, 26, 11); for (let i = 1; i < 4; i++) rect(g, "#D8F2EC", x + i * 25, 4, 2.4, 28); disque(g, "#7CC48A", x + 14, 29, 12, 5); disque(g, "#5BAE78", x + 84, 29, 14, 6);
      for (const u of [30, 62, 232, 264]) { rect(g, "#C9D8DA", u - 1, 6, 2.4, 40); g.strokeStyle = "#C9D8DA"; g.lineWidth = 2.4; g.beginPath(); g.arc(u + 6, 9, 5.6, Math.PI, 6.28); g.stroke(); disque(g, "#EDF6F6", u + 11.6, 11, 5, 2); g.strokeStyle = "rgba(220,250,255,.7)"; g.lineWidth = 0.8; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(u + 8.4 + i * 2.2, 13); g.lineTo(u + 6.6 + i * 3.2, 44); g.stroke(); } }
    },
    (g, l, h) => {                                                          // l'antre du gros germe : cuves, voile de biofilm
      rect(g, deg(g, 0, 0, 0, h, ["#160A30", "#3A2560"]), 0, 0, l, h); for (const u of [26, 82, 214, 270]) { rect(g, "#0E0622", u - 17, 4, 34, h - 4, 8); rect(g, deg(g, 0, 8, 0, h, ["#D8FF8A", "#5BC93E", "#175A34"]), u - 13, 10, 26, h - 12, 7); for (let i = 0; i < 7; i++) disque(g, "rgba(240,255,200,.75)", u - 9 + alea(i + u) * 18, 14 + alea(i * 3 + u) * 34, 0.9 + alea(i) * 1.6); rect(g, "rgba(255,255,255,.35)", u - 9, 12, 3, h - 20, 2); rect(g, "#5A4A86", u - 15, 3, 30, 5, 2); disque(g, halo(g, u, 30, 34, ["rgba(150,255,90,.35)", "rgba(150,255,90,0)"]), u, 30, 34, 30); }
      g.fillStyle = "#6E2F78"; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 24; i++) g.lineTo(i * l / 24, 3 + alea(i + 70) * 15); g.lineTo(l, 0); g.fill(); g.fillStyle = "#A2519C"; for (let i = 0; i < 24; i++) disque(g, i % 3 ? "#A2519C" : "#C77AB8", i * l / 24 + 4, 2 + alea(i + 20) * 6, 3 + alea(i) * 3);
    },
  ];
  // Le revêtement de chaque lieu, peint sur le sol en perspective.
  function peindreSol(g, i, s) {
    const th = LIEUX[i];
    for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const a = alea(c * 13 + r * 71); quad(g, c, r, c + 1, r + 1, 0); g.fillStyle = teinte(th.sol[i === 1 || i === 4 ? 0 : (c + r) % 2], (a - 0.5) * 0.07); g.fill(); }
    if (i === 2 || i === 8) for (let r = 0; r < NR * 2; r++) for (let c = 0; c < NC * 2; c++) if (alea(c * 17 + r * 29) > 0.62) { quad(g, c / 2, r / 2, c / 2 + 0.5, r / 2 + 0.5, 0); g.fillStyle = alea(c + r * 3) > 0.5 ? "rgba(255,255,255,.2)" : "rgba(0,70,100,.09)"; g.fill(); }
    if (i !== 1 && i !== 4) { const n = i === 2 || i === 8 ? 2 : 1; g.strokeStyle = th.joint; g.lineWidth = 0.9; for (let r = 0; r <= NR * n; r++) { g.beginPath(); g.moveTo(px(0, r / n), py(r / n)); g.lineTo(px(NC, r / n), py(r / n)); g.stroke(); } for (let c = 0; c <= NC * n; c++) { g.beginPath(); g.moveTo(px(c / n, 0), py(0)); g.lineTo(px(c / n, NR), py(NR)); g.stroke(); } if (n === 1) { g.strokeStyle = "rgba(255,255,255,.28)"; for (let r = 0; r < NR; r++) { g.beginPath(); g.moveTo(px(0, r + 0.04), py(r + 0.04)); g.lineTo(px(NC, r + 0.04), py(r + 0.04)); g.stroke(); } } }
    if (i === 1) { for (let k = 0; k < 90; k++) disque(g, alea(k) > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.08)", px(alea(k + 3) * 11, alea(k + 7) * 11), py(alea(k + 7) * 11), 3 + alea(k) * 12, 1.5 + alea(k) * 4); g.strokeStyle = "rgba(246,200,60,.75)"; g.lineWidth = 3; for (const r of [2.06, 4.06, 6.06, 8.06]) { g.setLineDash([16, 7]); g.beginPath(); g.moveTo(px(0, r), py(r)); g.lineTo(px(NC, r), py(r)); g.stroke(); } g.setLineDash([]); }
    if (i === 4) { for (const c of [2.5, 5.5, 8.5]) { g.fillStyle = deg(g, 0, Y0, 0, Y1, ["rgba(255,255,255,.95)", "rgba(255,255,255,.12)"]); g.beginPath(); g.moveTo(px(c - 0.35, 0), Y0); g.lineTo(px(c + 0.35, 0), Y0); g.lineTo(px(c + 0.6, NR), Y1); g.lineTo(px(c - 0.6, NR), Y1); g.fill(); } g.strokeStyle = "rgba(60,150,150,.3)"; g.lineWidth = 1.4; quad(g, 0.15, 0.15, NC - 0.15, NR - 0.15, 0); g.stroke(); }
    if (i === 9) { g.strokeStyle = "rgba(160,255,110,.35)"; g.lineWidth = 1.3; for (let k = 0; k < 16; k++) { let x = alea(k) * 11, y = alea(k + 30) * 11; g.beginPath(); g.moveTo(px(x, y), py(y)); for (let u = 0; u < 4; u++) { x += alea(k * 5 + u) * 1.6 - 0.8; y += alea(k * 9 + u) * 1.6 - 0.8; x = Math.max(0, Math.min(11, x)); y = Math.max(0, Math.min(11, y)); g.lineTo(px(x, y), py(y)); } g.stroke(); } }
    for (let k = 0; k < NK; k++) { const c = k % NC, r = (k - c) / NC;
      if (s.gel[k]) { quad(g, c, r, c + 1, r + 1, 0); g.fillStyle = deg(g, px(c, r), py(r), px(c + 1, r + 1), py(r + 1), ["#E4F8FF", "#9BD8F2", "#D5F3FF"]); g.fill(); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 1.1; const x = px(c + 0.5, r + 0.5), y = py(r + 0.5), a = alea(k) * 3; for (let u = 0; u < 3; u++) { g.beginPath(); g.moveTo(x - 9 + u * 6 + a, y + 7); g.lineTo(x - 3 + u * 6 + a, y - 6); g.stroke(); } const bord = [[0, -1], [1, 0], [0, 1], [-1, 0]]; g.strokeStyle = "#fff"; g.lineWidth = 2.4; bord.forEach(([dx, dy], d) => { const cc = c + dx, rr = r + dy; if (cc >= 0 && rr >= 0 && cc < NC && rr < NR && s.gel[cc + rr * NC]) return; g.beginPath(); if (d === 0) { g.moveTo(px(c, r), py(r)); g.lineTo(px(c + 1, r), py(r)); } if (d === 2) { g.moveTo(px(c, r + 1), py(r + 1)); g.lineTo(px(c + 1, r + 1), py(r + 1)); } if (d === 1) { g.moveTo(px(c + 1, r), py(r)); g.lineTo(px(c + 1, r + 1), py(r + 1)); } if (d === 3) { g.moveTo(px(c, r), py(r)); g.lineTo(px(c, r + 1), py(r + 1)); } g.stroke(); }); }
      if (s.canal[k]) { const v = c > 0 && s.canal[k - 1] || c < NC - 1 && s.canal[k + 1], t = r > 0 && s.canal[k - NC] || r < NR - 1 && s.canal[k + NC], m = 0.3; g.fillStyle = "#0F5560"; if (t) { quad(g, c + m, r, c + 1 - m, r + 1, 0); g.fill(); } if (v) { quad(g, c, r + m, c + 1, r + 1 - m, 0); g.fill(); } g.fillStyle = "#38B8C6"; if (t) { quad(g, c + m + 0.06, r, c + 1 - m - 0.04, r + 1, 0); g.fill(); } if (v) { quad(g, c, r + m + 0.1, c + 1, r + 1 - m, 0); g.fill(); } g.strokeStyle = "rgba(235,250,250,.85)"; g.lineWidth = 1.4; for (let u = 0; u < 4; u++) { g.beginPath(); if (v && !t) { const X = c + 0.12 + u * 0.25; g.moveTo(px(X, r + m), py(r + m)); g.lineTo(px(X, r + 1 - m), py(r + 1 - m)); } else { const Y = r + 0.12 + u * 0.25; g.moveTo(px(c + m, Y), py(Y)); g.lineTo(px(c + 1 - m, Y), py(Y)); } g.stroke(); } }
      if (s.tapis[k] >= 0) { quad(g, c, r + 0.06, c + 1, r + 0.94, 0); g.fillStyle = "#2E2A48"; g.fill(); g.fillStyle = "#F2C230"; quad(g, c, r + 0.02, c + 1, r + 0.09, 0); g.fill(); quad(g, c, r + 0.91, c + 1, r + 0.98, 0); g.fill(); }
    }
  }
  // Tout ce qui ne bouge pas : murs, sol, porte, encadrement.
  function peindreFond(s, r, tactile) {
    const i = s.p.base, th = LIEUX[i], F = toile(W * r, H * r), g = F.getContext("2d"); g.scale(r, r);
    rect(g, deg(g, 0, 0, 0, H, [teinte(th.bord, -0.55), teinte(th.bord, -0.35), "#170740"]), 0, 0, W, H);
    g.save(); g.beginPath(); g.rect(XG, HAUTM, LM, Y0 - HAUTM); g.clip(); g.translate(XG, HAUTM); MURS[i](g, LM, Y0 - HAUTM); g.restore();
    rect(g, deg(g, 0, Y0 - 9, 0, Y0, ["rgba(20,6,60,0)", "rgba(20,6,60,.3)"]), XG, Y0 - 9, LM, 9); rect(g, teinte(th.bord, 0.35), XG - 3, HAUTM - 4, LM + 6, 4);
    // Les murs de côté, vus par la tranche : une épaisseur qui s'élargit vers l'avant.
    for (const c of [0, 1]) { const u = c ? 1 : -1, xa = c ? XD : XG, xb = px(c ? NC : 0, NR); g.fillStyle = deg(g, xa, 0, xa + u * 26, 0, [teinte(th.bord, 0.3), th.bord, teinte(th.bord, -0.4)]); g.beginPath(); g.moveTo(xa, HAUTM - 4); g.lineTo(xa + u * 30, HAUTM - 20); g.lineTo(c ? W : 0, Y1 + 4); g.lineTo(xb, Y1 + 4); g.lineTo(xb, Y1); g.lineTo(xa, Y0); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(xa, HAUTM); g.lineTo(xa, Y0); g.lineTo(xb, Y1); g.stroke(); }
    peindreSol(g, i, s);
    // La lumière du lieu, posée sur le sol.
    g.save(); quad(g, 0, 0, NC, NR, 0); g.clip();
    if (i === 0) { for (const [a, b] of [[6.6, 1.5], [8.4, 1.5]]) { g.fillStyle = deg(g, 250, Y0, 120, Y1, ["rgba(255,214,120,.75)", "rgba(255,190,110,.12)"]); g.beginPath(); g.moveTo(px(a, 0), Y0); g.lineTo(px(a + b, 0), Y0); g.lineTo(px(a + b - 5, NR), Y1); g.lineTo(px(a - 5.4, NR), Y1); g.fill(); } rect(g, halo(g, 270, Y0, 280, ["rgba(255,220,150,.35)", "rgba(255,200,150,0)"]), 0, 0, W, H); }
    if (i === 1) for (const x of [40, 148, 256]) disque(g, halo(g, XG + x, Y0 + 70, 88, ["rgba(255,196,96,.5)", "rgba(255,180,80,.16)", "rgba(255,160,60,0)"]), XG + x, Y0 + 80, 88, 76);
    if (i === 2) for (const x of [90, 262]) { g.fillStyle = "rgba(255,255,255,.34)"; g.beginPath(); g.ellipse(x, Y0 + 90, 26, 76, 0.12, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(x + 34, Y0 + 210, 14, 60, 0.12, 0, 6.3); g.fill(); }
    if (i === 3) rect(g, halo(g, 180, Y0 + 40, 220, ["rgba(240,252,255,.5)", "rgba(150,210,240,0)"]), 0, 0, W, H);
    if (i === 5) for (let u = 0; u < 5; u++) { g.fillStyle = "rgba(190,225,255,.13)"; g.beginPath(); g.moveTo(px(1 + u * 2, 0), Y0); g.lineTo(px(2.3 + u * 2, 0), Y0); g.lineTo(px(4 + u * 2, NR), Y1); g.lineTo(px(2.2 + u * 2, NR), Y1); g.fill(); }
    if (i === 6) { g.fillStyle = "rgba(190,205,255,.3)"; for (const a of [5.8, 8.1]) { g.beginPath(); g.moveTo(px(a, 0), Y0); g.lineTo(px(a + 1.9, 0), Y0); g.lineTo(px(a - 1.4, 6.5), py(6.5)); g.lineTo(px(a - 3.4, 6.5), py(6.5)); g.fill(); } }
    if (i === 7) for (let u = 0; u < 5; u++) disque(g, halo(g, XG + 32 + u * 58, Y0, 60, ["rgba(255,210,110,.6)", "rgba(255,150,60,0)"]), XG + 32 + u * 58, Y0, 60, 60);
    if (i === 8) { g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; for (let u = 0; u < 22; u++) { const x = 40 + alea(u) * 280, y = Y0 + 10 + alea(u + 40) * 310; g.beginPath(); g.moveTo(x - 14, y); g.quadraticCurveTo(x - 4, y - 7, x + 3, y); g.quadraticCurveTo(x + 9, y + 6, x + 17, y - 2); g.stroke(); } rect(g, halo(g, 180, Y0, 200, ["rgba(235,255,245,.5)", "rgba(200,255,240,0)"]), 0, 0, W, H); }
    if (i === 9) for (const u of [26, 82, 214, 270]) disque(g, halo(g, XG + u, Y0 + 6, 74, ["rgba(170,255,90,.5)", "rgba(120,255,80,0)"]), XG + u, Y0 + 6, 74, 64);
    rect(g, deg(g, 0, Y0, 0, Y0 + 22, ["rgba(20,4,60,.36)", "rgba(20,4,60,0)"]), 0, Y0, W, 22); rect(g, deg(g, XG - 12, 0, XG + 26, 0, ["rgba(20,4,60,.3)", "rgba(20,4,60,0)"]), 0, Y0, 70, 400); g.restore();
    // Décor en retrait : couleurs assourdies au sol et au mur, pour que tout ce qui vit ressorte.
    g.save(); quad(g, 0, 0, NC, NR, 0); g.clip(); g.globalCompositeOperation = "multiply"; rect(g, th.sourd, 0, Y0, W, Y1 - Y0); g.globalCompositeOperation = "saturation"; rect(g, "rgba(128,128,128,.42)", 0, Y0, W, Y1 - Y0); g.restore(); for (let k = 0; k < NK; k++) if (s.gel[k]) { const c = k % NC, r2 = (k - c) / NC; quad(g, c, r2, c + 1, r2 + 1, 0); g.fillStyle = "rgba(150,225,255,.3)"; g.fill(); g.strokeStyle = "rgba(235,250,255,.75)"; g.lineWidth = 1; g.stroke(); }     // le gel, lui, change la règle : il reste visible
    if (i === 0) { g.save(); quad(g, 0, 0, NC, NR, 0); g.clip(); for (const c of [6.6, 8.4]) { g.fillStyle = deg(g, 250, Y0, 120, Y1, ["rgba(255,196,110,.42)", "rgba(255,170,90,.06)"]); g.beginPath(); g.moveTo(px(c, 0), Y0); g.lineTo(px(c + 1.5, 0), Y0); g.lineTo(px(c - 3.5, NR), Y1); g.lineTo(px(c - 5.4, NR), Y1); g.fill(); } g.restore(); }     // le soleil levant, lui, traverse toujours la salle
    g.save(); g.globalCompositeOperation = "saturation"; rect(g, "rgba(128,128,128,.3)", XG, HAUTM, LM, Y0 - HAUTM); g.restore();
    // La porte de sortie, dans le mur du fond.
    { const c = s.porte % NC, x = px(c + 0.5, 0), w = 25, y = Y0 - 42; rect(g, "#F4F0FF", x - w / 2 - 3, y - 3, w + 6, 45, 3); rect(g, "#2A1A5E", x - w / 2, y, w, 42); rect(g, deg(g, x - 12, 0, x + 12, 0, ["#8C7AD8", "#5B45B0"]), x - w / 2 + 1, y + 1, w / 2 - 1.5, 41); rect(g, deg(g, x, 0, x + 12, 0, ["#7C68C8", "#4A3796"]), x + 0.5, y + 1, w / 2 - 1.5, 41); for (const u of [-6.4, 6.4]) { disque(g, "#D9F1FF", x + u, y + 13, 3.6); disque(g, "#7FB8E0", x + u, y + 13.6, 2.6); } }
    // Le bas du tableau : une console de paillasse où tiennent les commandes.
    rect(g, deg(g, 0, Y1 + 2, 0, H, ["#4A35A0", "#2C1878", "#1C0A56"]), 0, Y1 + 4, W, H); rect(g, teinte(th.bord, 0.45), 0, Y1 + 1, W, 4); rect(g, "rgba(255,255,255,.4)", 0, Y1 + 1, W, 1.2); rect(g, "rgba(0,0,0,.28)", 0, Y1 + 5, W, 5);
    return F;
  }
  function peindreHalo(i) {                                                  // l'ambiance posée par-dessus tout, en petite définition
    const c = toile(180, 224), g = c.getContext("2d"); g.scale(0.5, 0.5); const A = [["rgba(255,190,120,.18)", "rgba(90,30,120,.3)"], ["rgba(255,170,70,.12)", "rgba(24,8,4,.5)"], ["rgba(255,255,255,.1)", "rgba(20,70,130,.24)"], ["rgba(200,240,255,.12)", "rgba(10,40,110,.42)"], ["rgba(255,255,255,.1)", "rgba(30,110,120,.2)"], ["rgba(255,255,255,.05)", "rgba(16,6,60,.46)"], ["rgba(0,0,0,0)", "rgba(0,0,0,0)"], ["rgba(255,150,60,.16)", "rgba(80,10,0,.42)"], ["rgba(255,255,255,.1)", "rgba(0,60,70,.32)"], ["rgba(150,255,90,.07)", "rgba(14,0,44,.55)"]][i];
    const q = g.createRadialGradient(i === 0 ? 250 : 180, 220, 60, 180, 270, 270); q.addColorStop(0, A[0]); q.addColorStop(0.5, A[0].replace(/[\d.]+\)$/, "0)")); q.addColorStop(1, A[1]); g.fillStyle = q; g.fillRect(0, 0, W, 448); return c;
  }
  const JOUEUR = "#FFE14A", LISERE = "#FFFFFF";                             // le jaune vif n'est qu'au joueur
  const mele = (a, b, f) => { const p = c => parseInt(c.slice(1), 16), u = p(a), v = p(b), q = d => Math.round((u >> d & 255) + ((v >> d & 255) - (u >> d & 255)) * f); return "#" + (1 << 24 | q(16) << 16 | q(8) << 8 | q(0)).toString(16).slice(1); };
  // Imminent (six dixièmes de seconde) : cases hachurées et cernées, la forme en plus de la couleur, sans clignoter.
  function hachurer(ctx, IMM) { if (!IMM.length) return; ctx.fillStyle = "rgba(214,40,24,.5)"; for (const [c, r] of IMM) { quad(ctx, c + 0.03, r + 0.03, c + 0.97, r + 0.97, 0); ctx.fill(); } ctx.beginPath(); for (const [c, r] of IMM) for (const o of [0.25, 0.6, 0.95, 1.3, 1.65]) { const a = Math.max(0.08, o - 0.92), b = Math.min(0.92, o - 0.08); if (b - a < 0.05) continue; ctx.moveTo(px(c + a, r + o - a), py(r + o - a)); ctx.lineTo(px(c + b, r + o - b), py(r + o - b)); } ctx.strokeStyle = "rgba(255,236,214,.85)"; ctx.lineWidth = 2.2; ctx.lineCap = "butt"; ctx.stroke(); for (const [w, c2] of [[4.6, "#7A0E08"], [2.2, "#FFF1DC"]]) { ctx.strokeStyle = c2; ctx.lineWidth = w; for (const [c, r] of IMM) { quad(ctx, c + 0.07, r + 0.07, c + 0.93, r + 0.93, 0); ctx.stroke(); } } }
  const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.5, 1], FETE = [JAUNE, ORANGE, ROSE, VIOLET, VERT], COUL_PASSE = ["#5FE0C8", "#F28AC8"];
  const NOMS = { cartons: "CARTONS", flacons: "FLACONS", bidons: "BIDONS", glace: "GLACE", germes: "GERMES", colis: "COLIS ROUGES", lampes: "VEILLEUSES", nids: "CULTURES", sol: "SOL PROPRE", patron: "GROS GERME" };
  const COUL_G = { rond: ["#DEFFA0", "#5FDD3C", "#176B22"], chasseur: ["#FFB48A", "#FF3F26", "#8A0C1A"], spore: ["#EBD2FF", "#B463FF", "#4A1A9A"], gourmand: ["#B4F0FF", "#18A8FF", "#0C4690"], baveux: ["#FFFBA0", "#FFE312", "#7A6600"] };

  /* ----- les objets du jeu, dessinés hors de toute partie : la salle et les cartes de règles emploient les mêmes ----- */
  const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  const coller = (ctx, q, x, y, e, ey) => ctx.drawImage(q.c, x - q.w * e / 2, y - q.h * (ey || e) / 2, q.w * e, q.h * (ey || e));
  const jeton = (g, r) => { g.save(); g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); g.clip(); if (logoOk()) g.drawImage(LOGO, -r, -r, 2 * r, 2 * r); else texte(g, "P", 0, r * 0.08, r * 1.3, N); g.restore(); };
  // Le préparateur : combinaison, capuche, lunettes, et le tube de pastilles dans le dos.
  function perso(g, vu, ph) {
    const flip = vu === 3; if (flip) g.scale(-1, 1); const cote = vu === 1 || vu === 3, dos = vu === 0, L = "#FFFFFF", O1 = "#C9D3EC", li = "#3A2C7C"; g.lineJoin = g.lineCap = "round"; g.strokeStyle = li; g.lineWidth = 1.1;
    const membre = (x0, y0, x1, y1, w, c, c2) => { g.strokeStyle = li; g.lineWidth = w + 1.8; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); if (c2) { g.fillStyle = c2; g.strokeStyle = li; g.lineWidth = 1; g.beginPath(); g.ellipse(x1, y1, w * 0.62, w * 0.55, 0, 0, 6.3); g.fill(); g.stroke(); } };
    if (cote) { membre(0, -9, -ph * 5, -2 - Math.max(0, -ph) * 2.4, 5, O1); membre(0, -9, ph * 5, -2 - Math.max(0, ph) * 2.4, 5.4, L); } else { membre(-3.6, -9, -3.8, -2.2 - Math.max(0, ph) * 3.4, 5.2, L); membre(3.6, -9, 3.8, -2.2 - Math.max(0, -ph) * 3.4, 5.2, O1); }
    g.fillStyle = "#5B45B0"; g.strokeStyle = li; g.lineWidth = 1; for (const q of cote ? [[-ph * 5 + 1, -Math.max(0, -ph) * 2.4], [ph * 5 + 1, -Math.max(0, ph) * 2.4]] : [[-3.8, -Math.max(0, ph) * 3.4], [3.8, -Math.max(0, -ph) * 3.4]]) { g.beginPath(); g.roundRect(q[0] - 3.6, q[1] - 3.4, 7.6, 4.4, 2); g.fill(); g.stroke(); }
    if (cote) membre(-1, -19, -1 + ph * 5, -12, 4, O1, "#7C5BD0");
    if (cote) { rect(g, "#5B45B0", -10.6, -22, 5.4, 12, 2.4); rect(g, "#ECD567", -10.6, -19, 5.4, 2); }
    g.fillStyle = deg(g, -8, 0, 9, 0, ["#FFFFFF", "#F1F4FF", "#B9C5E4"]); g.beginPath(); g.moveTo(cote ? -5.6 : -7, -22); g.quadraticCurveTo(cote ? -7.4 : -9.6, -13, cote ? -6 : -8, -7); g.lineTo(cote ? 6 : 8, -7); g.quadraticCurveTo(cote ? 7.4 : 9.6, -13, cote ? 5.6 : 7, -22); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke(); rect(g, "#7C5BD0", cote ? -6.4 : -8.6, -11.6, cote ? 12.8 : 17.2, 2.4);
    if (dos) { rect(g, "#3A2C7C", -5.4, -23, 10.8, 14, 3); rect(g, deg(g, -5, 0, 5, 0, ["#9C86E8", "#5B45B0"]), -4.4, -22, 8.8, 12, 2.4); g.save(); g.translate(0, -16); jeton(g, 3.7); g.restore(); }
    if (!cote && !dos) { g.strokeStyle = "rgba(58,44,124,.35)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, -21); g.lineTo(0, -12); g.stroke(); g.save(); g.translate(4, -17); jeton(g, 2.7); g.restore(); }
    if (cote) membre(0, -19, 1 - ph * 5.4, -11.6, 4.4, L, "#8C6FE0"); else { membre(-8, -19, -9.6, -12 + ph * 2.4, 4.2, L, "#8C6FE0"); membre(8, -19, 9.6, -12 - ph * 2.4, 4.2, O1, "#7C5BD0"); }
    g.fillStyle = halo(g, -3, -34, 16, ["#FFFFFF", "#F4F7FF", "#B4C0E0"]); g.strokeStyle = li; g.lineWidth = 1.3; g.beginPath(); g.ellipse(0, -29.4, 9.8, 9.6, 0, 0, 6.3); g.fill(); g.stroke();
    if (dos) { g.strokeStyle = "rgba(58,44,124,.3)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -38); g.lineTo(0, -22); g.stroke(); rect(g, "#5B45B0", -9.4, -31, 18.8, 2.2, 1); return; }
    const fx = cote ? 3.4 : 0; g.save(); g.beginPath(); g.ellipse(fx, -28.8, cote ? 6.2 : 7.4, 6.6, 0, 0, 6.3); g.fillStyle = "#F2C9A4"; g.fill(); g.lineWidth = 1; g.stroke(); g.clip(); rect(g, "#BFE3F4", fx - 8, -27, 17, 8); rect(g, "rgba(255,255,255,.6)", fx - 8, -27, 17, 1.2); g.strokeStyle = "rgba(40,90,140,.4)"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(fx - 8, -24.4); g.lineTo(fx + 8, -24.4); g.stroke(); g.restore();
    g.fillStyle = "rgba(150,225,255,.7)"; g.strokeStyle = "#5B45B0"; g.lineWidth = 1.5; g.beginPath(); g.roundRect(fx - (cote ? 3.4 : 6.8), -33.4, cote ? 9.6 : 13.6, 6, 2.8); g.fill(); g.stroke(); g.fillStyle = N; if (cote) disque(g, N, fx + 2.6, -30.2, 1.3, 1.7); else { disque(g, N, -2.9, -30.2, 1.3, 1.7); disque(g, N, 2.9, -30.2, 1.3, 1.7); } g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1; g.beginPath(); g.moveTo(fx - (cote ? 1 : 4.6), -32); g.lineTo(fx + (cote ? 1 : -1.6), -32); g.stroke();
  }
  const ombreR = (ctx, x, y, rx, ry, a) => { ctx.fillStyle = "rgba(20,4,60," + a + ")"; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.3); ctx.fill(); };
  const yeux = (ctx, x, y, k, dx, dy, fache, vif) => { const e = k; for (const c of [-1, 1]) { disque(ctx, vif || "#fff", x + c * 3.7 * e, y, 3 * e, 3.3 * e); disque(ctx, N, x + (c * 3.7 + dx * 1.1) * e, y + dy * 1.2 * e, 1.5 * e); disque(ctx, "#fff", x + (c * 3.7 + dx * 1.1 - 0.5) * e, y + (dy * 1.2 - 0.6) * e, 0.5 * e); if (fache) { ctx.strokeStyle = N; ctx.lineWidth = 1.7 * e; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + c * 1.2 * e, y - 2.2 * e); ctx.lineTo(x + c * 6.8 * e, y - 5 * e); ctx.stroke(); } } };
  // Images préparées une fois par définition d'écran ; une silhouette et un regard par espèce de germe.
  function fabrique(r) {
    const sprites = {};
    function sprite(nom, w, h, f) { let q = sprites[nom]; if (!q) { const c = toile(w * r, h * r), g = c.getContext("2d"); g.scale(r, r); g.translate(w / 2, h / 2); f(g); q = sprites[nom] = { c, w, h }; } return q; }
    const lueur = c => sprite("lu" + c, 64, 64, g => { g.fillStyle = halo(g, 0, 0, 32, [rgba(c, 0.95), rgba(c, 0.4), rgba(c, 0.1), rgba(c, 0)]); g.fillRect(-32, -32, 64, 64); });
    // Une bulle de mousse : verre mince irisé, reflet, bord sombre. t : teinte 0 à 5.
    const bulle = t => sprite("bu" + t, 40, 40, g => { const c = ["#FFFFFF", "#EAF6FF", "#DDF0FF", "#FFF3C4", "#FFD9EE", "#E2D8FF"][t]; g.fillStyle = halo(g, -5, -6, 27, ["#FFFFFF", c, teinte(c, -0.12), teinte(c, -0.34)]); g.beginPath(); g.arc(0, 0, 17, 0, 6.3); g.fill(); g.strokeStyle = "rgba(70,100,170,.4)"; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 13.4, 0.5, 1.7); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-6, -7, 4.6, 3, -0.6, 0, 6.3); g.fill(); });
    const pastille = () => sprite("pa", 34, 32, g => { g.translate(0, 1); g.fillStyle = deg(g, -13, 0, 13, 0, ["#B7AEDA", "#F4F0FF", "#9C92C8"]); g.beginPath(); g.ellipse(0, 4, 13, 9.4, 0, 0, 3.1416); g.lineTo(-13, 0); g.lineTo(13, 0); g.fill(); g.strokeStyle = N; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-13, 0); g.lineTo(-13, 4); g.ellipse(0, 4, 13, 9.4, 0, 3.1416, 0, true); g.lineTo(13, 0); g.stroke(); g.save(); g.scale(1, 0.72); jeton(g, 13); g.strokeStyle = N; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 13, 0, 6.3); g.stroke(); g.restore(); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(-5, -4.6, 5, 1.8, -0.35, 0, 6.3); g.fill(); });
    const perso2 = (vu, f) => sprite("j" + vu + "_" + f, 40, 60, g => { g.translate(0, 26); perso(g, vu, [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7][f]); });
    const germe = (k, nu) => sprite("g" + k + (nu ? 1 : 0), 46, 46, g => {
    const C = nu ? ["#FFD9EC", "#F07FB4", "#8E2A60"] : COUL_G[k]; g.lineJoin = g.lineCap = "round"; g.strokeStyle = C[2]; g.fillStyle = halo(g, -4, -6, 21, [C[0], C[1], teinte(C[1], -0.3)]); g.lineWidth = 1.6;
      if (k === "rond") { for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.3; g.lineWidth = 2.6; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a) * 14, Math.sin(a) * 13.4); g.stroke(); disque(g, C[1], Math.cos(a) * 14.4, Math.sin(a) * 13.8, 2.4); } g.fillStyle = halo(g, -4, -6, 21, [C[0], C[1], teinte(C[1], -0.3)]); g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 11, 0, 6.3); g.fill(); g.stroke(); }
      else if (k === "chasseur") { g.beginPath(); g.moveTo(-10, -4); g.lineTo(-13, -16); g.lineTo(-4, -10.6); g.quadraticCurveTo(0, -12, 4, -10.6); g.lineTo(13, -16); g.lineTo(10, -4); g.quadraticCurveTo(14, 9, 6, 12); g.lineTo(3, 9.6); g.lineTo(0, 13); g.lineTo(-3, 9.6); g.lineTo(-6, 12); g.quadraticCurveTo(-14, 9, -10, -4); g.fill(); g.stroke(); }
      else if (k === "spore") { if (nu) { g.beginPath(); g.ellipse(0, 1, 8, 8.6, 0, 0, 6.3); g.fill(); g.stroke(); } else { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; g.lineTo(Math.cos(a) * 13.4, Math.sin(a) * 13); } g.closePath(); g.fill(); g.stroke(); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.1; for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; g.beginPath(); g.moveTo(Math.cos(a) * 13, Math.sin(a) * 12.6); g.lineTo(Math.cos(a) * 8, Math.sin(a) * 7.6); g.stroke(); } g.strokeStyle = C[2]; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; g.lineTo(Math.cos(a) * 8, Math.sin(a) * 7.6); } g.closePath(); g.stroke(); } }
      else if (k === "gourmand") { g.beginPath(); g.ellipse(0, 1, 13.6, 11.6, 0, 0, 6.3); g.fill(); g.stroke(); disque(g, "#0C2A58", 0, 4.4, 8.6, 5.4); disque(g, "#F27A92", 0, 7.2, 5.4, 2.4); g.fillStyle = "#fff"; for (const x of [-5.4, -1.8, 1.8, 5.4]) { g.beginPath(); g.moveTo(x - 1.7, 0.2); g.lineTo(x + 1.7, 0.2); g.lineTo(x, 3.4); g.fill(); } }
      else { for (const x of [-4.6, 5]) { g.lineWidth = 3.4; g.beginPath(); g.moveTo(x * 0.8, 0); g.lineTo(x, -8); g.stroke(); g.strokeStyle = C[1]; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = C[2]; } g.lineWidth = 1.6; g.beginPath(); g.moveTo(-16, 11); g.quadraticCurveTo(-19, 5, -12, 2); g.quadraticCurveTo(-6, -5, 4, -4); g.quadraticCurveTo(15, -3, 16, 5); g.quadraticCurveTo(18, 11, 12, 11); g.lineTo(9, 14); g.lineTo(6, 11); g.lineTo(-5, 11); g.lineTo(-8, 13.6); g.lineTo(-11, 11); g.closePath(); g.fill(); g.stroke(); for (const [x, y, q] of [[-9, 6, 2.2], [9, 4, 2.6], [1, 7.4, 1.6]]) disque(g, "rgba(255,255,255,.45)", x, y, q); }
      g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-4.6, -6.4, 3.6, 1.9, -0.6, 0, 6.3); g.fill();
    });
    const trouvaille = o => o === 1 ? sprite("fl", 24, 32, g => { rect(g, "#5B45B0", -5, -14, 10, 6.4, 1.6); rect(g, "#8C7AD8", -5, -14, 3, 6.4, 1.2); rect(g, "#DDE6F6", -3.6, -8, 7.2, 3); g.fillStyle = deg(g, -8, 0, 8, 0, ["#D9FFF0", "#6FE0AE", "#2F9A70"]); g.beginPath(); g.roundRect(-8, -5.4, 16, 18, 4); g.fill(); g.strokeStyle = "#1C5A46"; g.lineWidth = 1.2; g.stroke(); rect(g, "#FFFBF2", -7.4, 0, 14.8, 7.6); g.save(); g.translate(0, 3.8); jeton(g, 3.4); g.restore(); rect(g, "rgba(255,255,255,.75)", -5.8, -4, 2, 15, 1); })
        : sprite("bo" + o, 34, 34, g => { const C = [["#F28AC8", "#A8307C"], ["#8FC7E8", "#2A6CA8"], ["#7BE0B0", "#1F7A54"], ["#FFFFFF", "#8C98C0"], ["#FFC27A", "#B0581C"]][o - 2]; g.save(); g.rotate(-0.42); g.beginPath(); g.roundRect(-14, -8.4, 28, 16.8, 8.4); g.fillStyle = "#FFFBF2"; g.fill(); g.save(); g.clip(); rect(g, C[0], -14, -9, 14, 18); g.fillStyle = deg(g, 0, -8, 0, 8, ["rgba(255,255,255,.55)", "rgba(255,255,255,0)", "rgba(40,10,80,.3)"]); g.fillRect(-14, -9, 28, 18); g.restore(); g.strokeStyle = C[1]; g.lineWidth = 1.4; g.stroke(); g.restore(); g.fillStyle = N; g.strokeStyle = N; g.lineWidth = 2.2; g.lineCap = g.lineJoin = "round"; disque(g, CR, 0, 0, 8.4); g.strokeStyle = C[1]; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 8.4, 0, 6.3); g.stroke(); g.fillStyle = g.strokeStyle = N; g.lineWidth = 1.9; g.beginPath(); if (o === 2) { g.moveTo(-5.4, 0); g.lineTo(5.4, 0); g.moveTo(0, -5.4); g.lineTo(0, 5.4); g.moveTo(3.4, -2); g.lineTo(5.6, 0); g.lineTo(3.4, 2); g.moveTo(-3.4, -2); g.lineTo(-5.6, 0); g.lineTo(-3.4, 2); g.stroke(); } else if (o === 3) { g.beginPath(); g.arc(0, 0, 4.6, 0, 6.3); g.moveTo(-3, 0); g.lineTo(3, 0); g.moveTo(0, -3); g.lineTo(0, 3); g.stroke(); } else if (o === 4) { g.moveTo(0, -5); g.lineTo(-3.4, 1); g.lineTo(0.6, 1); g.lineTo(-1, 5.4); g.lineTo(3.8, -1); g.lineTo(0, -1); g.closePath(); g.fill(); } else if (o === 5) { g.moveTo(-3, -5); g.lineTo(-6, -2); g.lineTo(-3.6, 0); g.lineTo(-3.6, 5); g.lineTo(3.6, 5); g.lineTo(3.6, 0); g.lineTo(6, -2); g.lineTo(3, -5); g.quadraticCurveTo(0, -2.6, -3, -5); g.fill(); } else { g.rect(-4.4, -2.4, 7, 6.4); g.fill(); g.beginPath(); g.arc(3.2, 0.6, 2, -1.3, 1.3); g.stroke(); } });
    // Le contour d'une image, seul : posé autour d'elle, puis par-dessus le mobilier, il laisse toujours voir où elle est.
    const contour = (q, c, l) => { if (q.o) return q.o; const a = toile(q.c.width, q.c.height), g = a.getContext("2d"); g.drawImage(q.c, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = c; g.fillRect(0, 0, a.width, a.height); const b = toile(a.width, a.height), h = b.getContext("2d"); for (let i = 0; i < 12; i++) h.drawImage(a, Math.cos(i * 0.5236) * l * r, Math.sin(i * 0.5236) * l * r); h.globalCompositeOperation = "destination-out"; h.drawImage(q.c, 0, 0); return q.o = b; };
    return { sprite, lueur, bulle, pastille, perso: perso2, germe, trouvaille, contour };
  }
  function objet(g, s, k) {
    const p = s.p;
    const c = k % NC, r = (k - c) / NC, q = s.sol[k], v = alea(k * 3 + p.n), M = MEUBLES[p.base], e = 0.03, X = px(c + 0.5, r + 0.5), Y = py(r + 0.5), z = ech(r + 0.5);
    if (q === MUR) pave(g, c + e, r + 0.05, c + 1 - e, r + 0.95, 0, HM, [M.C[0], M.C[1], M.C[2], "rgba(16,8,44,.6)", null, M.voile || "rgba(44,36,78,.3)"], (g2, l, h) => M.face(g2, l, h, v), g2 => M.haut(g2, v));
    else if (q === CARTON) { const K = [["#F2BC62", "#DB8F34", "#A9621C"], ["#F7C878", "#E09A42", "#B06A22"], ["#EBB056", "#D0842C", "#9E5A18"]][Math.floor(v * 3)]; pave(g, c + 0.08, r + 0.12, c + 0.92, r + 0.92, 0, 15 + v * 2, [K[0], K[1], K[2], "rgba(90,40,6,.75)", "#FFF3CF"], (g2, l, h) => { rect(g2, "#F0D8AC", l / 2 - 2.4, 0, 4.8, h); rect(g2, "rgba(90,50,16,.18)", 0, h - 4, l, 4); if (v > 0.35) { rect(g2, "#FFFBF2", 2.6, 4, 7, 6, 0.6); rect(g2, "#5B45B0", 3.6, 5.2, 5, 1); rect(g2, "#9A92B8", 3.6, 7.2, 3.6, 0.9); } g2.strokeStyle = "rgba(110,60,20,.6)"; g2.lineWidth = 1; g2.beginPath(); g2.moveTo(l - 7, 10); g2.lineTo(l - 7, 5); g2.lineTo(l - 9, 7); g2.moveTo(l - 7, 5); g2.lineTo(l - 5, 7); g2.stroke(); }, g2 => { rect(g2, "#F0D8AC", -2.4, -16, 4.8, 32); rect(g2, "rgba(110,60,20,.4)", -16, -0.5, 32, 1); }); }
    else if (q === GLACE) { pave(g, c + 0.05, r + 0.08, c + 0.95, r + 0.94, 0, 22, ["rgba(226,248,255,.93)", "#8FD0EE", "rgba(110,180,220,.9)", "rgba(20,80,150,.85)", "#FFFFFF"], (g2, l, h) => { rect(g2, deg(g2, 0, 0, 0, h, ["rgba(240,253,255,.95)", "rgba(120,200,235,.85)"]), 0, 0, l, h); rect(g2, "#5B45B0", l / 2 - 3, 4, 6, 3.4, 1); rect(g2, "rgba(124,220,170,.95)", l / 2 - 4.6, 7.4, 9.2, 10, 2); rect(g2, "rgba(255,255,255,.7)", l / 2 - 3.4, 8.6, 2, 7); g2.fillStyle = "rgba(255,255,255,.65)"; g2.beginPath(); g2.moveTo(3, 0); g2.lineTo(9, 0); g2.lineTo(3, h); g2.lineTo(0, h); g2.lineTo(0, 8); g2.fill(); if (s.pv[k] < 2) { g2.strokeStyle = "#2A6C9C"; g2.lineWidth = 1.3; g2.beginPath(); g2.moveTo(l / 2 + 4, 0); g2.lineTo(l / 2 + 1, 6); g2.lineTo(l / 2 + 7, 10); g2.lineTo(l / 2 + 2, h); g2.moveTo(l / 2 + 1, 6); g2.lineTo(4, 9); g2.lineTo(2, 15); g2.stroke(); g2.strokeStyle = "#fff"; g2.lineWidth = 0.8; g2.stroke(); } }, g2 => { disque(g2, "#fff", -4, -2, 8, 5); disque(g2, "#fff", 6, 3, 6, 4); if (s.pv[k] < 2) { g2.strokeStyle = "#2A6C9C"; g2.lineWidth = 1.2; g2.beginPath(); g2.moveTo(-10, 6); g2.lineTo(-1, 0); g2.lineTo(4, -9); g2.moveTo(-1, 0); g2.lineTo(8, 8); g2.stroke(); } }); }
    else if (q === BIDON) { g.save(); g.translate(X, Y + 7 * z); g.scale(z, z); g.fillStyle = deg(g, -11, 0, 11, 0, ["#8E2E12", "#F28A3E", "#FFC48A", "#E4682A", "#7E2410"]); g.beginPath(); g.moveTo(-11, -23); g.lineTo(-11, 0); g.ellipse(0, 0, 11, 5, 0, 3.1416, 0, true); g.lineTo(11, -23); g.fill(); g.strokeStyle = "#5A1808"; g.lineWidth = 1.2; g.stroke(); for (const y of [-16, -6]) { g.strokeStyle = "rgba(90,24,8,.6)"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, y, 11, 5, 0, 0, 3.1416); g.stroke(); g.strokeStyle = "rgba(255,230,190,.7)"; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, y - 1.5, 11, 5, 0, 0, 3.1416); g.stroke(); } g.save(); g.translate(0, -7); jeton(g, 5.6); g.restore(); disque(g, "#FFD9A8", 0, -23, 11, 5); disque(g, "#D8622A", 0, -23, 9, 3.8); disque(g, "#8E2E12", 4, -23, 2, 1); for (let i = 0; i < 4; i++) disque(g, "rgba(255,255,255,.85)", -5 + i * 2.6, -24 + (i % 2), 1.7); g.restore(); }
    else if (q === LAMPE) { const on = s.pv[k]; g.save(); g.translate(X, Y + 6 * z); g.scale(z, z); disque(g, "#23264E", 0, 0, 10, 4.6); disque(g, "#3C4080", 0, -1.6, 9, 4); rect(g, "#6A70B8", -1.8, -22, 3.6, 21); rect(g, "#A9AFE8", -1.2, -22, 1, 21); g.fillStyle = on ? halo(g, 0, -29, 11, ["#FFFFFF", "#FFF0A8", "#FFC04A"]) : halo(g, -2, -31, 12, ["#8A90C8", "#4A4F8E", "#2A2D5E"]); g.beginPath(); g.arc(0, -28, 9, 0, 6.3); g.fill(); g.strokeStyle = "#171A3C"; g.lineWidth = 1.3; g.stroke(); rect(g, "#23264E", -5, -21, 10, 3.4, 1); disque(g, "rgba(255,255,255,.7)", -3, -31, 2.4, 1.6); g.restore(); }
    else if (q === NID) { g.save(); g.translate(X, Y + 5 * z); g.scale(z, z); g.fillStyle = deg(g, -14, 0, 14, 0, ["#B87A4C", "#FFE7C4", "#A8643A"]); g.beginPath(); g.moveTo(-14, -7); g.lineTo(-14, 0); g.ellipse(0, 0, 14, 6.6, 0, 3.1416, 0, true); g.lineTo(14, -7); g.fill(); g.strokeStyle = "#6A2C10"; g.lineWidth = 1.2; g.stroke(); disque(g, "#FBEBC8", 0, -7, 14, 6.6); disque(g, "#E8C27E", 0, -7, 12, 5.4); for (let i = 0; i < 8; i++) { const a = i * 0.9 + v * 6; disque(g, ["#8E3A8C", "#4E9A3E", "#C23A5E"][i % 3], Math.cos(a) * (4 + i % 3 * 2.4), -7 + Math.sin(a) * 3.2, 2.6 + (i % 2), 1.7); } g.fillStyle = "rgba(220,250,255,.3)"; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-13.4, -8); g.bezierCurveTo(-12, -26, 12, -26, 13.4, -8); g.ellipse(0, -8, 13.4, 6, 0, 0, 3.1416); g.fill(); g.stroke(); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(-3, -11, 8.6, 3.5, 4.5); g.stroke(); if (s.pv[k] < 2) { g.strokeStyle = "#6A2C10"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(2, -21); g.lineTo(5, -15); g.lineTo(1, -11); g.lineTo(7, -5); g.moveTo(5, -15); g.lineTo(11, -13); g.stroke(); } g.restore(); }
    else if (q === CONVOYEUR) { const g0 = c > 0 && s.sol[k - 1] === CONVOYEUR, d0 = c < NC - 1 && s.sol[k + 1] === CONVOYEUR; pave(g, c + (g0 ? 0 : 0.04), r + 0.12, c + (d0 ? 1 : 0.96), r + 0.9, 0, 10, ["#38344E", "#A9B2C6", "#6B7590", "rgba(20,10,50,.35)"], (g2, l, h) => { rect(g2, "#F2C230", 0, 0, l, 2.4); disque(g2, "#5A6480", l / 2, 6.4, 2.6); disque(g2, "#DDE3F0", l / 2, 6.4, 1.3); }); }
  }
  function passe(g, k, C) { const c = k % NC, r = (k - c) / NC, X = px(c + 0.5, r + 0.15), Y = py(r + 0.15), z = ech(r); g.save(); quad(g, c + 0.08, r + 0.12, c + 0.92, r + 0.92, 0); g.fillStyle = "#E4EDF2"; g.fill(); g.strokeStyle = "#7E98A4"; g.lineWidth = 1.2; g.stroke(); quad(g, c + 0.2, r + 0.24, c + 0.8, r + 0.82, 0); g.fillStyle = rgba(C, 0.75); g.fill(); g.strokeStyle = "#fff"; g.stroke(); g.translate(X, Y); g.scale(z, z); rect(g, "#6F8894", -15, -34, 30, 35, 5); rect(g, "#EAF2F6", -14, -33, 28, 33, 4); rect(g, deg(g, 0, -29, 0, 0, [teinte(C, 0.55), C, teinte(C, -0.3)]), -10, -28, 20, 28, 3); rect(g, "rgba(255,255,255,.5)", -8, -26, 3, 22, 1); disque(g, C, 0, -30.6, 1.6); g.restore(); }
  function salir(g, s) {                                                     // salissures, puis ombres portées du mobilier
    const th = LIEUX[s.p.base];
    if (s.total) for (let k = 0; k < NK; k++) if (s.sale[k]) { const c = k % NC, r = (k - c) / NC; const f = s.canal[k] ? 0.5 : 1; g.fillStyle = "rgba(74,84,50," + 0.46 * f + ")"; quad(g, c, r, c + 1, r + 1, 0); g.fill(); if (f < 1) continue; for (let i = 0; i < 3; i++) { const x = c + 0.2 + alea(k * 7 + i) * 0.6, y = r + 0.2 + alea(k * 11 + i) * 0.6, q = 2.4 + alea(k + i) * 5; disque(g, "rgba(58,66,34,.5)", px(x, y) + 0.6, py(y) + 0.9, q, q * 0.62); disque(g, i ? "rgba(132,142,70,.75)" : "rgba(160,150,84,.7)", px(x, y), py(y), q, q * 0.6); disque(g, "rgba(240,245,190,.55)", px(x, y) - q * 0.35, py(y) - q * 0.2, q * 0.26, q * 0.14); } }
    const [ox, oy] = th.ombre, hs = [0, HM, 15, 22, 23, 30, 16, 10]; for (const f of [1, 0.6]) { g.fillStyle = f === 1 ? th.oc.replace(/[\d.]+\)$/, m => parseFloat(m) * 0.5 + ")") : th.oc; g.beginPath(); for (let k = 0; k < NK; k++) if (s.sol[k]) { const c = k % NC, r = (k - c) / NC, h = hs[s.sol[k]] * (f === 1 ? 1.25 : 1), dx = ox * h, dy = oy * h, m = s.sol[k] > GLACE && s.sol[k] !== CONVOYEUR ? 0.18 : 0.03, P = [[c + m, r + m], [c + 1 - m, r + m], [c + 1 - m, r + 1 - m], [c + m, r + 1 - m]], Q = P.map(q => [q[0] + dx, q[1] + dy]); const V = dx > 0 ? [P[0], P[1], Q[1], Q[2], Q[3], P[3]] : [P[1], P[2], Q[2], Q[3], Q[0], P[0]]; V.forEach((q, i) => i ? g.lineTo(px(q[0], q[1]), py(q[1])) : g.moveTo(px(q[0], q[1]), py(q[1]))); g.closePath(); } g.fill("nonzero"); }
  }
  function peindreMousse(ctx, F, E, i, a, nb, calme) {
    a -= E.L[i] * 0.03 + Math.max(0, E.D[i]) * 0.032; if (a < 0 || a > 0.86) return; const k = E.K[i], c = k % NC, r = (k - c) / NC, D = E.D[i] < 0 ? [0, 0] : DIRS[E.D[i]], g1 = Math.min(1, a / 0.1), gonfle = g1 < 1 ? g1 * (1.6 - 0.6 * g1) : a < 0.42 ? 1 + 0.05 * Math.sin(a * 24 + k) : Math.max(0, 1 - (a - 0.42) / 0.44), fin = a > 0.42;
    ctx.globalAlpha = fin ? 0.35 + 0.65 * gonfle : 1; const L = [];
    for (let j = 0; j < nb; j++) { const h = alea(k * 5 + j * 17 + E.n), h2 = alea(k * 9 + j * 5), av = (j / nb - 0.5) * 1.05, cx = c + 0.5 + (D[0] ? av * D[0] * 1 : (h - 0.5) * 0.78), cy = r + 0.5 + (D[1] ? av * D[1] * 1 : (h2 - 0.5) * 0.66), z = (i ? 4 : 8) * h2 + (i || j > 5 ? 0 : 7 * h), t = j % 4 === 3 ? 3 + (k + j) % 3 : j % 3; L.push([cy, cx, z, (i ? 6.8 : 8.6) + h * 5.8, t]); }
    L.sort((x, y) => x[0] - y[0]); for (const [cy, cx, z, R, t] of L) { const e = ech(cy), rr = R * gonfle * e; coller(ctx, F.bulle(t), px(cx, cy), py(cy, z * gonfle + 4 * gonfle) - (fin && !calme ? (a - 0.42) * 8 : 0), rr / 17); } ctx.globalAlpha = 1;
  }
  function peindrePatron(ctx, P, j, m, t) {
    const X = px(P.x + 0.5, P.y + 0.5), Y = py(P.y + 1.1), k = ech(P.y + 0.5) * (1 - 0.12 * (1 - P.pv / P.max)), bat = Math.sin(t * 2.6) * 0.035 + (P.mal > 0 ? Math.sin(P.mal * 40) * 0.05 : 0), R = 45 * k, e = P.crache < 0.7 ? (0.7 - P.crache) * 0.25 : 0;
    ombreR(ctx, X + 5, Y + 2, R * 1.12, R * 0.4, 0.45); ctx.save(); ctx.globalAlpha = 1 - m; ctx.translate(X, Y - 2); ctx.scale(1 + bat - e * 0.6 + m * 0.5, 1 - bat + e - m * 0.7);
    ctx.lineCap = "round"; for (let i = 0; i < 13; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 13, w = Math.sin(t * 3 + i * 1.3) * 5; ctx.strokeStyle = "#5C1E5E"; ctx.lineWidth = 5.4 * k; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 1.2 - 2); ctx.quadraticCurveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.4, Math.cos(a) * R * 1.2 + w, Math.sin(a) * R * 1.5); ctx.stroke(); disque(ctx, "#E86FB0", Math.cos(a) * R * 1.2 + w, Math.sin(a) * R * 1.5, 4 * k); disque(ctx, "rgba(255,255,255,.6)", Math.cos(a) * R * 1.2 + w - 1, Math.sin(a) * R * 1.5 - 1.4, 1.3 * k); }
    const forme = () => { ctx.beginPath(); ctx.moveTo(-R * 1.12, 3); ctx.bezierCurveTo(-R * 1.2, -R * 0.9, -R * 0.7, -R * 1.42, 0, -R * 1.42); ctx.bezierCurveTo(R * 0.7, -R * 1.42, R * 1.2, -R * 0.9, R * 1.12, 3); for (let i = 0; i < 6; i++) { const a = R * 1.12 - (i + 0.5) * R * 0.373, b = R * 1.12 - (i + 1) * R * 0.373; ctx.quadraticCurveTo(a, 12 * k + Math.sin(t * 4 + i) * 2, b, 3); } ctx.closePath(); };
    forme(); ctx.fillStyle = halo(ctx, -R * 0.35, -R * 0.95, R * 1.9, P.mal > 0 ? ["#FFE9F4", "#FF9CC4", "#C7407E"] : ["#F2B5E6", "#B2459C", "#4E1A5E"]); ctx.fill(); ctx.strokeStyle = "#3A0F48"; ctx.lineWidth = 2.4; ctx.stroke(); ctx.save(); ctx.clip();
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + t * 0.25, d = R * (0.35 + 0.5 * alea(i)); disque(ctx, ["rgba(255,226,120,.55)", "rgba(140,255,130,.5)", "rgba(120,60,200,.5)"][i % 3], Math.cos(a) * d, -R * 0.55 + Math.sin(a) * d * 0.7, (4 + alea(i + 4) * 6) * k); } ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.ellipse(-R * 0.45, -R * 1.02, R * 0.34, R * 0.16, -0.5, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(40,0,60,.28)"; ctx.fillRect(-R * 1.3, -7, R * 2.6, 20);
    const nb = Math.floor((1 - P.pv / P.max) * 7); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.8; for (let i = 0; i < nb; i++) { const a = -R * 0.8 + i * R * 0.27, b = -R * (0.35 + alea(i + 2) * 0.8); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + 5, b + 6); ctx.lineTo(a + 1, b + 10); ctx.lineTo(a + 7, b + 16); ctx.stroke(); } ctx.restore();
    const dx = Math.max(-1, Math.min(1, (j[0] - P.x) / 3)), dy = Math.max(-1, Math.min(1, (j[1] - P.y) / 3)); for (const [ox, oy, r] of [[-15, -34, 10], [15, -34, 10], [0, -51, 6.6]]) { disque(ctx, "#3A0F48", ox * k, oy * k, (r + 1.6) * k); disque(ctx, "#FFFBE6", ox * k, oy * k, r * k); disque(ctx, P.pv <= P.max * 0.3 ? "#E4472E" : "#7A3FD0", (ox + dx * r * 0.42) * k, (oy + dy * r * 0.4) * k, r * 0.55 * k); disque(ctx, N, (ox + dx * r * 0.42) * k, (oy + dy * r * 0.4) * k, r * 0.3 * k); disque(ctx, "#fff", (ox - r * 0.3) * k, (oy - r * 0.35) * k, r * 0.2 * k); }
    ctx.strokeStyle = "#3A0F48"; ctx.lineWidth = 4.6 * k; ctx.beginPath(); ctx.moveTo(-25 * k, -48 * k); ctx.lineTo(-7 * k, -43 * k); ctx.moveTo(25 * k, -48 * k); ctx.lineTo(7 * k, -43 * k); ctx.stroke(); disque(ctx, "#2A0836", 0, -14 * k, (15 + e * 14) * k, (6 + e * 30) * k); ctx.fillStyle = "#fff"; for (const x of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.moveTo((x - 2.6) * k, -19 * k); ctx.lineTo((x + 2.6) * k, -19 * k); ctx.lineTo(x * k, -13.6 * k); ctx.fill(); }
    ctx.restore();
  }

  function jouer(el, opt) {
    const p = plan(opt.niveau), mem = opt.memoire || {}, s = creer(p, opt.graine || tirage(opt.niveau), mem.reserve || 0, !!opt.elan), th = LIEUX[p.base], T = p.T;
    const { cv, ctx, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Les pastilles effervescentes. " + p.titre + " : " + p.objectif + ". Déplacez-vous avec les flèches, les touches Z, Q, S, D, la croix en bas à gauche ou en glissant le doigt sur la salle. Posez une pastille avec la barre d'espace ou le gros bouton, puis écartez-vous : la mousse part en croix. Salle libérée : sortez par la porte du fond.");
    let fiche = !!opt.fiche, ficheT = 0, horl = 0, clos = false, tFin = 0, minuterie = 0, dit = -1, affiche = 0, fond = null, rDecor = 0, logoVu = false, secousse = 0, message = null, piege = null, lum = { t: -9, c: JAUNE, x: 180, y: 250 };
    const ecumes = [], parts = [], bulles = [], flaques = [], traces = [], voile = peindreHalo(p.base), nuit = T.nuit ? toile(120, 150) : null;

    let F = null; const sprite = (...a) => F.sprite(...a), lueurImg = c => F.lueur(c), bulleImg = t => F.bulle(t), pastilleImg = () => F.pastille(), persoImg = (v, f) => F.perso(v, f), germeImg = (k, nu) => F.germe(k, nu), poser2 = (q, x, y, e, ey) => coller(ctx, q, x, y, e, ey);
    const eclairer = (x, y, c, a, r, ry) => { if (a <= 0.01) return; const q = lueurImg(c); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(q.c, x - r, y - (ry || r), 2 * r, 2 * (ry || r)); ctx.restore(); };


    /* ----- les germes ----- */
    function dGerme(g) {
      const q = posDe(g), k = ech(q[1] + 0.5), x = px(q[0] + 0.5, 0) , X = px(q[0] + 0.5, q[1] + 0.5), Y = py(q[1] + 0.5), eclot = g.attente > 0, u = eclot ? Math.max(0.2, 1 - g.attente / 1.5) : 1, ph = horl * 7 + g.id, pas = calme || eclot ? 0 : Math.abs(Math.sin(ph)), vers = regard(s, g), D = vers >= 0 ? DIRS[vers] : [0, 0.4], division = T.division && g.age > T.division - 2 ? 0.12 + 0.1 * Math.sin(horl * 14) : 0;
      ombreR(ctx, X + 2, Y + 4, 11 * k * u, 4.4 * k * u, 0.32); if (eclot && !calme) { ctx.strokeStyle = "rgba(255,120,90,.7)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(X, Y + 3, (8 + 12 * (1 - u)) * k, (4 + 6 * (1 - u)) * k, 0, 0, 6.3); ctx.stroke(); }
      const sx = (1 + 0.09 * (1 - pas) + division) * k * u * 0.94, sy = (0.93 + 0.12 * pas) * k * u * 0.94, h = Y - (9 + 3.4 * pas) * k * u, I = germeImg(g.g, g.nu); const pen = eclot ? 0 : D[0] * 2.4 * k, o = F.contour(I, LISERE, 1.9), tr = g.guet > 0 && !calme ? Math.sin(g.guet * 60) * 1.4 : 0; ctx.globalAlpha = eclot ? 0.5 + 0.4 * u : 1; ctx.drawImage(o, X + tr - 23 * sx, h - 23 * sy, 46 * sx, 46 * sy); ctx.drawImage(I.c, X + tr - 23 * sx, h - 23 * sy, 46 * sx, 46 * sy); ctx.globalAlpha = 1; if (!eclot) fantomes.push([o, X + tr - 23 * sx, h - 23 * sy, 46 * sx, 46 * sy, 0.85]);
      if (g.g === "gourmand") { yeux(ctx, X + pen, h - 6 * k * u, 0.92 * k * u, D[0], D[1], false); } else yeux(ctx, X + pen, h - (g.g === "baveux" ? 9 : 0.4) * k * u, (g.nu ? 0.85 : 1) * k * u, D[0], D[1], g.g === "chasseur", g.g === "chasseur" && (g.guet > 0 || g.fonce >= 0) ? "#FFE34A" : null);
      if (g.g !== "gourmand" && u === 1) { ctx.strokeStyle = N; ctx.lineWidth = 1.2 * k; ctx.beginPath(); g.g === "chasseur" ? ctx.arc(X, h + 8.4 * k, 2.8 * k, 3.5, 5.9) : ctx.arc(X, h + (g.g === "baveux" ? 2.6 : 4.6) * k, 2.4 * k, 0.3, 2.84); ctx.stroke(); }
if (g.guet > 0) { disque(ctx, "#FFE34A", X, h - 26 * k, 9.4 * k); ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X, h - 26 * k, 9.4 * k, 0, 6.3); ctx.stroke(); texte(ctx, "!", X, h - 25.4 * k, 15 * k, N); }
    }

    const dPatron = () => { const P = s.patron, m = P.mort ? Math.min(1, (s.t - P.mort) / 0.8 + (clos ? tFin : 0)) : 0; if (m < 1) peindrePatron(ctx, P, posDe(s.j), m, calme ? 0 : horl); };

    /* ----- les rangées de mobilier, repeintes seulement quand elles changent ----- */
    const bandes = [], RH = 104, sig = r => { let q = ""; for (let c = 0; c < NC; c++) { const k = c + r * NC; q += s.sol[k] + "." + (s.sol[k] >= GLACE ? s.pv[k] : 0) + (s.t - s.livre[k] < 0.35 ? "n" : ""); } return q; };
    function bande(r) {
      const q = sig(r); let b = bandes[r]; if (b && b.sig === q) return b; if (!b) { b = bandes[r] = { c: toile(W * rDecor, RH * rDecor) }; } b.sig = q; b.y = py(r) - 58;
      const g = b.c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, b.c.width, b.c.height); g.setTransform(rDecor, 0, 0, rDecor, 0, -b.y * rDecor); b.vide = true;
      const L = []; for (let c = 0; c < NC; c++) L.push(c); L.sort((a, z) => Math.abs(z - 5) - Math.abs(a - 5));                                                          // des bords vers le centre : chaque flanc visible recouvre le voisin
      for (const c of L) { const k = c + r * NC; if (s.trappe[k] >= 0) { b.vide = false; passe(g, k, COUL_PASSE[/[Aa]/.test(T.plan[r][p.miroir ? NC - 1 - c : c]) ? 0 : 1]); } if (s.sol[k] && s.t - s.livre[k] >= 0.35) { b.vide = false; objet(g, s, k); } }
      return b;
    }

    /* ----- le calque du sol : ombres portées et salissures, refait quand la salle change ----- */
    let calque = null, calqueSig = -1;
    function sols() {
      let v = 0; for (let k = 0; k < NK; k++) v = (v * 31 + s.sol[k] * 4 + s.sale[k] + (s.sol[k] === LAMPE && s.pv[k] ? 2 : 0)) | 0; if (calque && v === calqueSig) return; calqueSig = v; const e = Math.min(1.5, rDecor); if (!calque) calque = toile(W * e, (Y1 - Y0 + 6) * e);
      const g = calque.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, calque.width, calque.height); g.setTransform(e, 0, 0, e, 0, -Y0 * e); g.save(); quad(g, 0, 0, NC, NR, 0); g.clip();
      salir(g, s);
      g.restore();
    }

    /* ----- la mousse : un front qui court le long des bras, gonfle, retombe et laisse le carrelage luisant ----- */
    const etincelle = (x, y, z, n, v, C, g0) => { if (calme) return; if (ALLEGE.cran) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); parts.push({ x: px(x, y), y: py(y, z), vx: Math.cos(a) * w, vy: Math.sin(a) * w * 0.7 - v * 0.6, t: 0, d: 0.45 + Math.random() * 0.35, c: C[i % C.length], r: 1.2 + Math.random() * 1.8, g: g0 === undefined ? 420 : g0 }); } if (parts.length > 170) parts.splice(0, parts.length - 170); };
    const bulle = (k, t, c, px2) => { const x = k % NC + 0.5, y = Math.floor(k / NC) + 0.5; bulles.push({ x: px(x, y), y: py(y, 18), t: 0, m: t, c, px: px2 || 13 }); if (bulles.length > 9) bulles.shift(); };
    const annoncer = (m, c, d) => { message = { m, c: c || JAUNE, t: horl, d: d || 1.5 }; };
    const illuminer = (k, c, a) => { if (horl - lum.t < 0.42) return; lum = { t: horl, c, x: px(k % NC + 0.5, Math.floor(k / NC) + 0.5), y: py(Math.floor(k / NC) + 0.5), a: a || 0.6 }; };     // une lumière à la fois : jamais plus de trois éclats par seconde
    const RANGS = ["#BFE6FF", "#FFE08A", "#FFB06A", "#FF9CCB", "#C8A6FF"], XY = k => [k % NC + 0.5, Math.floor(k / NC) + 0.5];
    const RESTE = { cartons: ["carton", "cartons"], flacons: ["flacon", "flacons"], bidons: ["bidon", "bidons"], glace: ["flacon glacé", "flacons glacés"], germes: ["germe", "germes"], colis: ["colis rouge", "colis rouges"], lampes: ["veilleuse", "veilleuses"], nids: ["boîte de culture", "boîtes de culture"] };
    const JOUE = {
      mousse: e => { ecumes.push({ K: e.m.K, L: e.m.L, D: e.m.D, t0: horl, n: e.m.n, rang: e.rang, lueur: horl - lueurT > 0.36 }); if (horl - lueurT > 0.36) lueurT = horl; flaques.push({ K: e.m.K, t: horl }); if (flaques.length > 8) flaques.shift(); illuminer(e.c, RANGS[Math.min(4, e.rang - 1)], 0.5 + Math.min(0.3, e.rang * 0.06)); vib(e.rang > 1 ? "boum" : "coup"); if (!calme) { secousse = Math.max(secousse, Math.min(0.34, 0.05 + e.rang * 0.035)); if ((e.rang === 3 || e.rang === 7) && horl - arretDer > (e.rang === 3 ? 1.5 : 0.35)) { arretT = e.rang === 3 ? 0.055 : 0.09; arretDer = horl; } } const q = XY(e.c); etincelle(q[0], q[1], 14, 12, 120, ["#fff", "#DDF0FF", ...FETE]); e.m.K.forEach((k, i) => { if (i && (i === e.m.K.length - 1 || e.m.D[i + 1] !== e.m.D[i])) { const u = XY(k); etincelle(u[0], u[1], 8, 4, 80, ["#fff", "#CFEBFF"]); } }); },
      carton: e => { const q = XY(e.c); etincelle(q[0], q[1], 8, 5, 90, ["#D8A868", "#C08A4E", "#F0D8AC"]); }, ecrase: e => { const q = XY(e.c); etincelle(q[0], q[1], 8, 6, 90, ["#D8A868", "#C08A4E"]); },
      fele: e => { const q = XY(e.c); etincelle(q[0], q[1], 14, 7, 90, e.nid ? ["#F2D3A0", "#C23A5E"] : ["#fff", "#A8E0FA"]); bulle(e.c, "Fêlé : encore une", "#D6F3FF", 11.5); }, brise: e => { const q = XY(e.c); etincelle(q[0], q[1], 14, 16, 150, ["#fff", "#A8E0FA", "#6FC6F0"]); }, nid: e => { const q = XY(e.c); etincelle(q[0], q[1], 10, 18, 150, ["#8E3A8C", "#4E9A3E", "#FFD98A"]); annoncer("Culture nettoyée", VERT); vib("ok"); },
      lampe: e => { const q = XY(e.c); etincelle(q[0], q[1], 30, 12, 100, ["#FFF0A8", "#FFC04A"]); annoncer("Veilleuse rallumée", "#FFE08A"); vib("ok"); }, germe: e => { const q = XY(e.c); etincelle(q[0], q[1], 10, 12, 130, COUL_G[e.g]); vib("ok"); }, coque: e => { bulle(e.c, "Coque brisée : encore une", "#E6D8FF", 11.5); const q = XY(e.c); etincelle(q[0], q[1], 10, 8, 120, COUL_G.spore); }, colis: e => { const q = XY(e.c); etincelle(q[0], q[1], 18, 10, 120, ["#EC4B3B", "#FFB4A6", "#fff"]); }, gache: e => { annoncer("Colis conforme gâché : − 2 s", ORANGE); vib("rate"); },
      bouquet: e => { annoncer(e.v > 2 ? e.v + " germes d'un coup !" : "Deux d'un coup !", "#FFE08A"); anneaux.push({ k: e.c, t: horl }); vib("bravo"); }, guet: e => { vib("tic"); if (!guetDit) { guetDit = true; annoncer("Aligné ! Quittez sa ligne", "#FFE34A", 1.3); } }, rien: () => {},
      mult: e => { if (e.v > 1) bulle(e.c, "× " + ("" + e.v).replace(".", ","), MULT[Math.round(e.v * 2) - 3], 17); else bulle(e.c, "Retour à × 1", ORANGE, 12); }, choix: () => { annoncer("Une gélule sur trois : choisissez", JAUNE, 2.4); vib("ok"); },
      pts: e => { bulle(e.c, "+" + e.v, "#FFF3C4", e.v >= 30 ? 15 : 12.5); }, flacon: e => { vib("tic"); const q = XY(e.c); etincelle(q[0], q[1], 14, 7, 70, [VERT, "#fff"]); },
      bonus: e => { const q = XY(e.c); etincelle(q[0], q[1], 14, 12, 90, [JAUNE, "#fff", ROSE]); annoncer({ portee: "Portée + 1", tube: "Une pastille de plus dans le tube", sabots: "Sabots rapides", blouse: "Une surblouse de plus", cafe: "Pause café : du temps en plus" }[e.b], JAUNE); vib("ok"); },
      pose: () => vib("tic"), vide: () => { annoncer("Tube vide : attendez la mousse", VIOLET, 0.9); }, piege: e => { piege = { t: horl, k: e.c }; annoncer(tactile ? "Sans abri ici ! Reposez pour forcer" : "Sans abri ici ! Espace encore pour forcer", ORANGE, 1.9); vib("rate"); },
      touche: e => { annoncer(e.cause === "mousse" ? "Pris dans la mousse : sortez de la croix" : e.cause === "spore" ? "Spore reçue : quittez l'ombre" : "Contaminé par un germe", "#FF9A7A", 1.9); vib("rate"); if (!calme) secousse = 0.3; const q = XY(e.c); etincelle(q[0], q[1], 20, 12, 120, ["#fff", "#C9D3EC"]); },
      reaction: e => { if (e.m > 1) annoncer("Réaction de " + e.m + (e.v ? " : + " + e.v : ""), RANGS[Math.min(4, e.m - 1)]); else if (e.serie >= 3 && e.serie % 3 === 0) annoncer("Série de " + e.serie + " sans pastille perdue", VERT); }, arrivage: e => { annoncer(e.quoi === BIDON ? "Des bidons arrivent : regardez les cadres" : s.reussi ? "Quelques cartons de plus, si vous restez" : "Livraison : regardez les cadres au sol", "#F0D8AC", 1.6); vib("tic"); }, encore: e => { annoncer("Encore " + e.n + " " + RESTE[p.quoi][e.n > 1 ? 1 : 0], JAUNE, 1.7); },
      sursis: e => { annoncer(e.n ? "6 s de plus : " + (e.n > 1 ? "ramassez les flacons !" : "ramassez le flacon !") : "La mousse finit son travail…", ORANGE, e.n ? 3 : 2.2); vib("coup"); }, affaisse: () => annoncer("Passage dégagé : vous étiez enfermé", "#F0D8AC"),
      reussi: e => { annoncer("Porte ouverte : sortez par le fond !", VERT, 3); message.y = 128; vib("bravo"); const q = XY(e.c); etincelle(q[0], q[1], 20, 34, 230, FETE); illuminer(e.c, VERT, 0.9); }, passe: e => { for (const k of [e.c, e.vers]) { const q = XY(k); etincelle(q[0], q[1], 12, 6, 70, COUL_PASSE, 60); } vib("tic"); }, avale: e => annoncer("Avalée ! La pastille voyage", "#A8E4FF"), divise: e => { const q = XY(e.c); etincelle(q[0], q[1], 10, 6, 60, COUL_G.rond); }, ponte: () => {},
      crache: () => { annoncer("Il crache : quittez les ombres", "#E8A6FF", 1.2); vib("tic"); }, impact: e => { const q = XY(e.c); etincelle(q[0], q[1], 4, 8, 90, ["#A2519C", "#E86FB0"]); traces.push({ k: e.c, t: horl }); }, coup: e => { etincelle(e.x + 0.5, e.y + 0.5, 34, 16, 170, ["#F2B5E6", "#B2459C", "#fff"]); vib("boum"); }, colere: () => { annoncer("Il se fâche !", "#FF9CCB"); if (!calme) secousse = 0.4; }, abattu: e => { etincelle(e.x + 0.5, e.y + 0.5, 30, 60, 280, FETE); vib("bravo"); if (!calme) secousse = 0.5; annoncer("Gros germe neutralisé !", VERT, 3); },
    };

    /* ----- ce qui bouge ----- */
    function dPastille(q) {
      const v = q.g ? posDe(q.g) : posDe(q), k = ech(v[1] + 0.5), X = px(v[0] + 0.5, v[1] + 0.5), Y = py(v[1] + 0.5), f = Math.max(0, Math.min(1, 1 - q.t / RE.delai)), age = s.t - q.ne, chute = calme ? 0 : Math.max(0, 1 - age / 0.16), bat = calme ? 0 : Math.sin(6.283 * age * (1.2 + 1.5 * f)) * (0.04 + 0.09 * f), h = q.g ? 26 : 0, chaud = f < 0.6 ? mele("#BFE6FF", "#FFD34A", f / 0.6) : mele("#FFD34A", "#FF4A2A", (f - 0.6) / 0.4);      // de plus en plus vite, du bleu au rouge sans saut
      ombreR(ctx, X + 2, Y + 6, 13 * k, 6 * k, 0.32 * (q.g ? 0.4 : 1)); { const u = f < 0.6 ? 0 : (f - 0.6) / 0.4; eclairer(X, Y, "#FFD34A", (0.3 + 0.4 * f) * (1 - u), 27 * k, 18 * k); eclairer(X, Y, "#FF5A2A", 0.75 * u, 30 * k, 20 * k); }
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y + 3 * k, 16 * k, 10.4 * k, 0, 0, 6.3); ctx.stroke(); ctx.strokeStyle = chaud; ctx.lineWidth = 3 + 1.6 * f; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(X, Y + 3 * k, 16 * k, 10.4 * k, 0, -1.571, -1.571 + 6.283 * f); ctx.stroke();
      poser2(pastilleImg(), X, Y - (1 + chute * 22 + h) * k, k * (0.92 + bat), k * (0.92 - bat));
      if (!calme) for (let i = 0; i < (ALLEGE.cran ? 3 : 7); i++) { const u = (s.t * (1.1 + f) + i * 0.143 + q.k * 0.1 || (s.t * 1.4 + i * 0.143)) % 1, r = (1.2 + (i % 3) * 0.9 + f * 1.4) * (1 - u * 0.5) * k; ctx.globalAlpha = 1 - u * u; poser2(bulleImg(i % 6), X + Math.sin(i * 2.4 + s.t * 3) * (5 + 5 * u) * k, Y - (6 + h + u * (15 + 9 * f)) * k, r / 15); } ctx.globalAlpha = 1;
    }
    function dObjet(k) {
      const c = k % NC, r = (k - c) / NC, o = s.objets[k], X = px(c + 0.5, r + 0.5), Y = py(r + 0.5), z = ech(r + 0.5), b = calme ? 2 : 2.4 + Math.sin(horl * 3.4 + k) * 2.2; ombreR(ctx, X + 1, Y + 5, 8 * z, 3.4 * z, 0.3); eclairer(X, Y - 3, o === 1 ? VERT : JAUNE, 0.42, 20 * z, 14 * z);
      const I = F.trouvaille(o);
      poser2(I, X, Y - (10 + b) * z, z * 0.94);
    }
    function dJoueur() {
      const j = s.j, q = posDe(j), k = ech(q[1] + 0.5), X = px(q[0] + 0.5, q[1] + 0.5), Y = py(q[1] + 0.5) + 5 * k, glisse = s.arret > 0 && !clos, sort = s.sorti ? Math.min(1, tFin / 0.5) : 0, marche = j.d >= 0 && !(j.porte && j.veut < 0) && !(s.gel[j.c + j.r * NC] && j.veut < 0) ? Math.floor(((j.c + j.r + j.p) * 4) % 8 + 8) % 8 : 0;
      ombreR(ctx, X + 2, Y, 11 * k, 4.6 * k, 0.34 * (1 - sort)); if (!sort) { ctx.strokeStyle = "rgba(28,10,86,.7)"; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.ellipse(X, Y, 14.6 * k, 7.6 * k, 0, 0, 6.3); ctx.stroke(); ctx.strokeStyle = JOUEUR; ctx.lineWidth = 2.2; ctx.stroke(); } if (s.abri > 0 && !glisse && !clos && Math.floor(s.t * 7) % 2) ctx.globalAlpha = 0.45; if (sort) ctx.globalAlpha = 1 - sort;
      ctx.save(); ctx.translate(X, Y - sort * 14); if (glisse) { ctx.translate(0, -10); ctx.rotate(calme ? 0.4 : Math.sin(s.t * 13) * 0.45); ctx.translate(0, 10); } const e = k * (1 - 0.1 * sort) * 0.98, I = persoImg(s.sorti ? 0 : j.vu, marche), sm = marche && !calme ? Math.abs(Math.sin((j.c + j.r + j.p) * Math.PI * 2)) * 1.4 : 0; const o = F.contour(I, JOUEUR, 1.7); ctx.drawImage(o, -20 * e, (-56 - sm) * e, 40 * e, 60 * e); ctx.drawImage(I.c, -20 * e, (-56 - sm) * e, 40 * e, 60 * e); ctx.restore(); if (!glisse && !sort) fantomes.push([o, X - 20 * e, Y + (-56 - sm) * e, 40 * e, 60 * e, 0.95]); ctx.globalAlpha = 1;
      if (glisse) for (let i = 0; i < 5; i++) poser2(bulleImg(i), X + Math.cos(i * 1.3) * 11, Y - 2 + Math.sin(i * 1.3) * 4, 0.3);
      if (s.abri > 0 && !clos) { ctx.strokeStyle = "rgba(190,235,255,.8)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(X, Y - 18 * k, 17 * k, 24 * k, 0, 0, 6.3); ctx.stroke(); }
      if (s.mult > 1 && !clos) { const m = ("×" + s.mult).replace(".", ","), x0 = Math.min(W - 20, X + 21 * k), y0 = Y - 36 * k; rect(ctx, N, x0 - 15, y0 - 9, 30, 18, 9); ctx.strokeStyle = MULT[Math.round(s.mult * 2) - 3]; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(x0 - 15, y0 - 9, 30, 18, 9); ctx.stroke(); texte(ctx, m, x0, y0 + 0.6, 12, MULT[Math.round(s.mult * 2) - 3]); }
      if (piege && horl - piege.t < 1.9) { ctx.fillStyle = ORANGE; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X, Y - 54 * k, 9, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, "!", X, Y - 53.4 * k, 14, CR); }
    }
    function dColis(o) {
      const L = s.lignes[o.l], a = L[0], sens = L[1] - L[0], c = a % NC + sens * o.u, r = Math.floor(a / NC); if (c < -0.7 || c > NC - 0.3) return; const C = o.bon ? ["#8CE0B0", "#3FA878", "#25724E"] : ["#FF9C8A", "#DE4432", "#93241A"];
      pave(ctx, c + 0.16, r + 0.24, c + 0.84, r + 0.76, 10, 24, [C[0], C[1], C[2], "rgba(40,10,40,.7)"], (g, l, h) => { rect(g, CR, l / 2 - 5, 3, 10, 8, 1); g.strokeStyle = C[2]; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); if (o.bon) { g.moveTo(l / 2 - 3, 7); g.lineTo(l / 2 - 0.6, 9.2); g.lineTo(l / 2 + 3.2, 4.8); } else { g.moveTo(l / 2 - 2.6, 4.6); g.lineTo(l / 2 + 2.6, 9.4); g.moveTo(l / 2 + 2.6, 4.6); g.lineTo(l / 2 - 2.6, 9.4); } g.stroke(); }, g => rect(g, "rgba(255,255,255,.6)", -2, -12, 4, 24));
    }
    // La zone que la mousse va prendre, et le fil qui relie ce qui s'enchaînera.
    function dMenace() {
      if (!s.pastilles.length && !s.reveils.length) return; const q = prevoir(s);
      const IMM = []; for (let k = 0; k < NK; k++) if (q[k] < 1e8 && s.sol[k] !== MUR) { const c = k % NC, r = (k - c) / NC; if (q[k] <= 0.6) { IMM.push([c, r]); continue; } const f = Math.max(0, Math.min(1, 1 - (q[k] - 0.6) / (RE.delai - 0.6))); quad(ctx, c + 0.06, r + 0.06, c + 0.94, r + 0.94, 0); ctx.fillStyle = "rgba(255,206,84," + (0.24 + 0.2 * f) + ")"; ctx.fill(); ctx.strokeStyle = "rgba(255,240,190,.7)"; ctx.lineWidth = 1.2; ctx.stroke(); }
      hachurer(ctx, IMM);
      const L = s.liens.filter(o => o.t < 1e8); ctx.lineCap = "round"; for (const a of L) for (const b of L) if (a !== b && a.K.includes(b.k) && (a.t < b.t || a.k < b.k)) { const u = XY(a.k), v = XY(b.k); for (const [w, c] of [[6, "rgba(120,60,220,.4)"], [2.4, "#FFF3B0"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(w < 3 ? [6, 5] : []); ctx.lineDashOffset = calme ? 0 : -s.t * 30; ctx.beginPath(); ctx.moveTo(px(u[0], u[1]), py(u[1], 2)); ctx.lineTo(px(v[0], v[1]), py(v[1], 2)); ctx.stroke(); } } ctx.setLineDash([]);
    }
    const MULT = ["#BFE6FF", "#8FF0C4", "#FFE08A", "#FFC45A", "#FF9A5A", "#FF86C2"], fantomes = [], anneaux = [];
    const FL = Array.from({ length: 26 }, (_, i) => [alea(i), alea(i + 30), 0.4 + alea(i + 60), alea(i + 90)]);
    function air() {
      if (!th.air || calme || ALLEGE.cran) return; const t = horl;
      if (th.air === "poussiere") for (const [a, b, v, c] of FL) { ctx.fillStyle = "rgba(255,240,200," + (0.2 + 0.35 * c) + ")"; ctx.beginPath(); ctx.arc((a * 360 + Math.sin(t * v * 0.5 + b * 9) * 16 + t * 3 * v) % 360, 60 + (b * 380 + t * 5 * v) % 380, 0.7 + c, 0, 6.3); ctx.fill(); }
      else if (th.air === "neige") for (const [a, b, v, c] of FL) { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc((a * 360 + Math.sin(t * v + b * 9) * 12 + 360) % 360, 60 + (b * 385 + t * 26 * v) % 385, 1 + c * 1.5, 0, 6.3); ctx.fill(); }
      else if (th.air === "spores") for (const [a, b, v, c] of FL.slice(0, 18)) { ctx.fillStyle = "rgba(190,255,120," + (0.25 + 0.4 * Math.abs(Math.sin(t * v + c * 6))) + ")"; ctx.beginPath(); ctx.arc((a * 360 + Math.sin(t * v * 0.7 + b * 9) * 20 + 360) % 360, 440 - (b * 380 + t * 9 * v) % 380, 1 + c, 0, 6.3); ctx.fill(); }
      else for (let i = 0; i < 6; i++) { const [a, b, v] = FL[i], u = (t * 0.12 * v + b) % 1; ctx.globalAlpha = (th.air === "chaleur" ? 0.1 : 0.2) * Math.sin(u * 3.14); const q = lueurImg(th.air === "chaleur" ? "#FFB060" : "#FFFFFF"), r = 40 + 46 * u; ctx.drawImage(q.c, 20 + a * 320 - r, 300 - u * 240 - r * 0.5, 2 * r, r); } ctx.globalAlpha = 1;
    }
    function dNuit() {
      const g = nuit.getContext("2d"), e = 1 / 3; g.setTransform(e, 0, 0, e, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, 450); g.fillStyle = "rgba(4,4,30,.84)"; g.fillRect(0, 52, W, Y1 - 52); g.globalCompositeOperation = "destination-out"; const trou = (x, y, R, a) => { const q = g.createRadialGradient(x, y, R * 0.12, x, y, R); q.addColorStop(0, "rgba(0,0,0," + a + ")"); q.addColorStop(0.55, "rgba(0,0,0," + a * 0.7 + ")"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); };
      const j = posDe(s.j); trou(px(j[0] + 0.5, j[1] + 0.5), py(j[1] + 0.5) - 8, 88, 0.96); trou(XG + 235, 76, 70, 0.75); for (let k = 0; k < NK; k++) if (s.sol[k] === LAMPE && s.pv[k]) { const q = XY(k); trou(px(q[0], q[1]), py(q[1], 14), 104, 0.95); } for (const q of s.pastilles) trou(px(q.c + 0.5, q.r + 0.5), py(q.r + 0.5), 44, 0.75); for (const E of ecumes) { const a = horl - E.t0; if (a < 0.8) E.K.forEach((k, i) => { if (i % 2 === 0) { const q = XY(k); trou(px(q[0], q[1]), py(q[1]), 62, Math.min(1, 1.4 - a * 1.6)); } }); } for (const g of s.germes) if (g.guet > 0 || g.fonce >= 0) { const d = g.guet > 0 ? g.vise : g.fonce, q = posDe(g); trou(px(q[0] + 0.5, q[1] + 0.5), py(q[1] + 0.5) - 14, 46, 0.95); for (let c = g.c, r = g.r, i = 0; i < 8; i++) { c += DIRS[d][0]; r += DIRS[d][1]; if (!libre(s, c, r)) break; trou(px(c + 0.5, r + 0.5), py(r + 0.5), 26, 0.7); } } if (s.reussi) trou(180, 280, 330, Math.min(0.75, (s.t - (s.tReussi || s.t)) * 0.8));
      ctx.drawImage(nuit, 0, 0, 120, 150, 0, 0, 360, 450);
      for (let k = 0; k < NK; k++) if (s.sol[k] === LAMPE) { const q = XY(k), x = px(q[0], q[1]), y = py(q[1], 22); if (s.pv[k]) eclairer(x, y, "#FFD98A", 0.75, 46); else { eclairer(x, y, "#FF6A5A", calme ? 0.6 : 0.4 + 0.3 * Math.sin(horl * 3 + k), 11); disque(ctx, "#FF8A7A", x, y, 1.8); } }
      for (const o of s.germes) if (!(o.attente > 0)) { const q = posDe(o), k = ech(q[1]), D = o.d >= 0 ? DIRS[o.d] : [0, 0]; yeux(ctx, px(q[0] + 0.5, q[1] + 0.5), py(q[1] + 0.5) - 10 * k, k * 0.9, D[0], D[1], o.g === "chasseur", o.g === "chasseur" ? "#FFE34A" : null); }
      for (let k = 0; k < NK; k++) if (s.objets[k]) { const q = XY(k); eclairer(px(q[0], q[1]), py(q[1], 10), s.objets[k] === 1 ? VERT : JAUNE, 0.55, 13); }
    }

    /* ----- la fin de niveau : ce qui reste à trouver, puis le chemin de la porte ----- */
    // Trois ou moins : une flèche au-dessus de chaque chose qui reste. Un flacon encore dans son carton se devine aussi : le carton s'éclaire.
    function montrer() {
      if (s.reussi || clos || !parti) return; const m = p.but - s.fait, q = p.quoi, L = []; if (m > 3 || !RESTE[q] || q === "colis") return;
      if (q === "germes") { for (const g of s.germes) if (!(g.attente > 0)) { const o = posDe(g); L.push([o[0] + 0.5, o[1] + 0.5, 34]); } } else for (let k = 0; k < NK; k++) { const o = s.sol[k]; if (q === "flacons" ? s.objets[k] === 1 || o === CARTON && s.cache[k] === 1 : q === "cartons" ? o === CARTON : q === "glace" ? o === GLACE : q === "bidons" ? o === BIDON : q === "lampes" ? o === LAMPE && !s.pv[k] : o === NID) { const u = XY(k); L.push([u[0], u[1], s.objets[k] === 1 ? 30 : 40, q === "flacons" && s.objets[k] === 1]); } }
      const j = posDe(s.j), sol = L.filter(a => a[3]); if (sol.length >= m) { L.length = 0; L.push(...sol); } L.sort((a, b) => !!b[3] - !!a[3] || Math.hypot(a[0] - j[0], a[1] - j[1]) - Math.hypot(b[0] - j[0], b[1] - j[1])); const v = calme ? 0 : Math.sin(horl * 4) * 2.5;
      for (const [a, b, h] of L.slice(0, Math.max(m, 3))) { const x = px(a, b), y = py(b, h) - 8 + v; eclairer(x, py(b, 10), JAUNE, 0.42, 20, 20); ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.lineTo(x + 8, y - 2); ctx.lineTo(x + 3.4, y - 2); ctx.lineTo(x + 3.4, y - 10); ctx.lineTo(x - 3.4, y - 10); ctx.lineTo(x - 3.4, y - 2); ctx.lineTo(x - 8, y - 2); ctx.closePath(); ctx.strokeStyle = N; ctx.lineWidth = 3.4; ctx.lineJoin = "round"; ctx.stroke(); ctx.fillStyle = "#FFE34A"; ctx.fill(); }
    }
    let voieK = "", voie = [];
    function chemin() {                                                        // des chevrons verts, du joueur à la porte
      const k0 = kDe(s.j), cle = k0 + "/" + s.modif; if (cle !== voieK) { voieK = cle; voie = []; const D = new Int16Array(NK).fill(-1), F = [s.porte], mou = (c, r) => dans(c, r) && (libre(s, c, r) || [CARTON, GLACE, BIDON, NID].includes(s.sol[c + r * NC])); D[s.porte] = 0; for (let i = 0; i < F.length; i++) for (const [x, y] of DIRS) { const c = F[i] % NC + x, r = Math.floor(F[i] / NC) + y, m = c + r * NC; if (mou(c, r) && D[m] < 0) { D[m] = D[F[i]] + 1; F.push(m); } }     // les cartons en travers ne coupent pas le chemin : il faut les dissoudre
        for (let k = k0, i = 0; i < 40 && D[k] > 0; i++) { const c = k % NC, r = Math.floor(k / NC), O = [0, 1, 2, 3].filter(e => mou(c + DIRS[e][0], r + DIRS[e][1]) && D[c + DIRS[e][0] + (r + DIRS[e][1]) * NC] === D[k] - 1), d = O.find(e => libre(s, c + DIRS[e][0], r + DIRS[e][1])); const f = d === undefined ? O[0] : d; if (f === undefined) break; k += DIRS[f][0] + DIRS[f][1] * NC; voie.push([k, f]); } }
      ctx.lineCap = ctx.lineJoin = "round"; voie.forEach(([k, d], i) => { if (s.sol[k]) return; const q = XY(k), x = px(q[0], q[1]), y = py(q[1]), z = ech(q[1]), a = calme ? 0.8 : 0.55 + 0.35 * Math.sin(horl * 5 - i * 0.9); ctx.save(); ctx.translate(x, y); ctx.scale(z, z * 0.8); ctx.rotate(d * Math.PI / 2); ctx.globalAlpha = a; for (const [w, c] of [[6, "#0E4A33"], [3, "#7BFFC0"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(0, -4); ctx.lineTo(6, 3); ctx.stroke(); } ctx.restore(); });
    }

    /* ----- l'affichage du haut et les commandes du bas ----- */
    const boite = (x, y, w, h) => { rect(ctx, "rgba(255,255,255,.1)", x, y, w, h, 9); rect(ctx, "rgba(0,0,0,.22)", x, y + h - 2, w, 2, 1); };
    function hud() {
      rect(ctx, "#1C0A56", 0, 0, W, 52); rect(ctx, deg(ctx, 0, 0, 0, 30, ["rgba(140,110,230,.4)", "rgba(140,110,230,0)"]), 0, 0, W, 30); boite(6, 5, 150, 34); boite(162, 5, 60, 34); boite(228, 5, 84, 34); boite(316, 5, 38, 34);
      texte(ctx, s.reussi ? "OBJECTIF ATTEINT" : NOMS[p.quoi], 14, 13, 8.6, s.reussi ? VERT : VIOLET, "left"); if (s.reussi) texte(ctx, "Sortez par la porte", 14, 28, 12, CR, "left"); else { texte(ctx, s.fait + (p.quoi === "sol" ? " %" : ""), 14, 28, 18, JAUNE, "left"); { const m = p.but - s.fait, peu = m <= 3 && RESTE[p.quoi]; texte(ctx, peu ? "encore " + m : "sur " + p.but + (p.quoi === "sol" ? " %" : ""), 148, 28, 12.5, peu ? JAUNE : CR, "right"); } }
      const sec = Math.ceil(s.reste), urgent = sec <= 10; texte(ctx, sec + " s", 192, 22.5, 20, urgent ? "#FF8A6A" : CR); texte(ctx, "SURBLOUSES", 234, 13, 8.6, VIOLET, "left");
      for (let i = 0; i < Math.max(3, s.blouses); i++) { const x = 241 + i * 18; ctx.save(); ctx.translate(x, 28); ctx.scale(0.86, 0.86); ctx.globalAlpha = i < s.blouses ? 1 : 0.22; ctx.fillStyle = i < s.blouses ? "#fff" : VIOLET; ctx.strokeStyle = "#5B45B0"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-9, -4); ctx.lineTo(-6.4, -0.4); ctx.lineTo(-5, -1.6); ctx.lineTo(-5, 7); ctx.lineTo(5, 7); ctx.lineTo(5, -1.6); ctx.lineTo(6.4, -0.4); ctx.lineTo(9, -4); ctx.lineTo(4, -8); ctx.quadraticCurveTo(0, -5, -4, -8); ctx.fill(); ctx.stroke(); if (i < s.blouses) rect(ctx, "#8C6FE0", -5, 1, 10, 1.6); ctx.restore(); }
      { const haut = s.mult > 1, c = haut ? MULT[Math.round(s.mult * 2) - 3] : VIOLET; texte(ctx, "×" + ("" + s.mult).replace(".", ","), 335, 19, s.mult % 1 ? 14.5 : 18, c); for (let i = 0; i < 6; i++) rect(ctx, i < s.mult * 2 - 2 ? c : "rgba(255,255,255,.2)", 321 + i * 4.8, 32, 3.8, 3, 1); }
      rect(ctx, "rgba(255,255,255,.14)", 6, 43, 348, 5, 2.5); const a = avance(s); if (a > 0) rect(ctx, deg(ctx, 6, 0, 354, 0, s.reussi ? [VERT, "#3ED08A"] : [ORANGE, JAUNE]), 6, 43, Math.max(5, 348 * a), 5, 2.5);
      if (!parti && !fiche) message = { m: tactile ? "Glissez le pouce : le chrono part" : "Une flèche : le chrono part", c: JAUNE, t: horl - 0.3, d: 1 };
      if (message && horl - message.t < message.d) { const y0 = message.y || 59, u = horl - message.t, al = Math.min(1, u / 0.12, (message.d - u) / 0.25); ctx.globalAlpha = calme ? 1 : al; ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = Math.min(348, ctx.measureText(message.m).width + 30); rect(ctx, "rgba(24,8,70,.92)", 180 - w / 2, y0, w, 28, 14); ctx.strokeStyle = message.c; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(180 - w / 2, y0, w, 28, 14); ctx.stroke(); texte(ctx, message.m, 180, y0 + 14.6, 14, message.c); ctx.globalAlpha = 1; }
    }
    // La croix et le bouton : le pavé commun de la salle (arcade/socle.js), tiré de cette borne. Le bouton garde sa face : la pastille au logo, cerclée d'un cran par pastille du tube.
    const facePose = g => {
      const reste = s.tube - s.pastilles.length, sans = reste > 0 && !clos && abriIci === false; g.save(); g.globalAlpha = reste > 0 ? 1 : 0.4; g.beginPath(); g.arc(0, 0, 33, 0, 6.3); g.clip(); if (logoVu) g.drawImage(LOGO, -34, -34, 68, 68); else texte(g, "P", 0, 2, 44, N); g.restore();
      for (let i = 0; i < s.tube; i++) { const a = -1.571 + (i - (s.tube - 1) / 2) * 0.42; disque(g, N, Math.cos(a) * 41, Math.sin(a) * 41, 5.6); disque(g, i < reste ? JAUNE : "#8C80B8", Math.cos(a) * 41, Math.sin(a) * 41, 4.2); } if (sans) { rect(g, N, -34, 20, 68, 19, 9.5); texte(g, "sans abri", 0, 29.8, 11.5, "#FFC9A6"); }
    };
    // Une croix qui suit le pouce, un doigt glissé sur la salle, ou le clavier ; toucher la salle sans glisser ne fait rien. Une fiche ouverte avale le geste.
    const passerFiche = () => { if (ficheT > 0.6) { fiche = false; vib("ok"); } }, borne = commandes({ cv, H, glisse: true, boutons: [{ couleur: "violet", peindre: facePose, rebond: true }], filtre: e => fiche ? (passerFiche(), true) : clos && e.k === "appui" });
    const obeir = e => { if (e.k === "cran") { if (e.coup >= 0) s.j.coup = e.coup; s.j.veut = e.d; } else if (e.k === "appui") s.j.pose = true; };
    function console_(dt) {
      const sans = s.tube > s.pastilles.length && !clos && abriIci === false, B = borne.boutons[0]; B.couleur = sans ? "orange" : "violet"; B.etat = s.tube > s.pastilles.length ? "pret" : "eteint"; borne.dessiner(ctx, dt, { cran: s.j.veut });
      // L'équipement trouvé dans la salle.
      [["PORTÉE", s.portee], ["TUBE", s.tube], ["SABOTS", s.sabots]].forEach(([n, v], i) => { const y = 474 + i * 44; if (i === 2 && !v) return; rect(ctx, "rgba(255,255,255,.1)", 183, y, 44, 38, 9); texte(ctx, n, 205, y + 9.6, 7.6, VIOLET); texte(ctx, i === 2 ? "+" + v : "" + v, 205, y + 25, 17, JAUNE); });
      if (!tactile) texte(ctx, "Flèches ou Z Q S D, puis Espace", 180, 632, 10.5, VIOLET);
    }
    let guetDit = false, arretT = 0, arretDer = -9, parti = false, lueurT = -9, abriIci = true, abriK = "";
    function dFiche() {
      const g = ctx; rect(g, "rgba(12,3,48,.76)", 0, 0, W, H); g.fillStyle = CR; g.strokeStyle = N; g.lineWidth = 3; g.beginPath(); g.roundRect(18, 60, 324, 520, 22); g.fill(); g.stroke(); texte(g, "Les pastilles effervescentes", 180, 88, 20, N);
      const L = [["Posez, écartez-vous", "La mousse part en croix après 2 secondes", VIOLET], ["Gardez un abri", "Bouton orange : aucun abri à portée d'ici", ORANGE], ["Enchaînez", "Une pastille en réveille une autre : × 2, × 3…", JAUNE], ["Ne gâchez rien", "Chaque pastille utile fait monter la série", VERT], ["La porte", "Objectif atteint ? Sortez : le temps paie", "#8FC7E8"]];
      L.forEach(([a, b, c], i) => { const y = 140 + i * 80; g.save(); disque(g, c, 58, y, 29); g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.arc(58, y, 29, 0, 6.3); g.stroke(); g.translate(58, y); const u = calme ? 0.7 : (horl * 0.6 + i * 0.2) % 1; g.beginPath(); g.arc(0, 0, 28, 0, 6.3); g.clip();
        const pa = (x, y2, e) => { const q = pastilleImg(); g.drawImage(q.c, x - 17 * e, y2 - 16 * e, 34 * e, 32 * e); }, bu = (x, y2, r, t) => { const q = bulleImg(t); g.drawImage(q.c, x - r * 1.18, y2 - r * 1.18, r * 2.36, r * 2.36); };
        if (i === 0) { if (u < 0.45) pa(0, 0, 0.9); else for (let d = 0; d < 4; d++) for (let n = 0; n < 3; n++) bu(DIRS[d][0] * n * 10, DIRS[d][1] * n * 10, 7 * Math.min(1, (u - 0.45) * 6), (n + d) % 6); } else if (i === 1) { rect(g, "#8E9AB5", -22, -20, 20, 16, 2); rect(g, "#D9DEEA", -22, -22, 20, 8, 2); pa(12, -10, 0.55); g.save(); g.translate(-12, 21); g.scale(0.58, 0.58); perso(g, 1, 0); g.restore(); } else if (i === 2) { g.strokeStyle = "#5B45B0"; g.lineWidth = 3; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(-16, 4); g.lineTo(16, 4); g.stroke(); g.setLineDash([]); pa(-15, 3, 0.6); pa(15, 3, 0.6); if (u > 0.5) bu(-15, 0, 12, 0); if (u > 0.68) bu(15, 0, 12, 3); } else if (i === 3) { rect(g, "#BE8748", -11, -8, 22, 17, 2); rect(g, "#DDB077", -11, -13, 22, 8, 2); rect(g, "#F0D8AC", -2, -13, 4, 22); bu(-13, 8, 6, 1); bu(13, 6, 7, 4); bu(3, 13, 6, 2); } else { rect(g, "#5B45B0", -11, -17, 22, 36, 2); rect(g, "#BDF5D8", -8, -14, 16, 33); g.strokeStyle = "#1F7A54"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 12 - u * 4); g.lineTo(0, -4 - u * 4); g.moveTo(-5, 1 - u * 4); g.lineTo(0, -5 - u * 4); g.lineTo(5, 1 - u * 4); g.stroke(); }
        g.restore(); texte(g, a, 98, y - 11, 16.5, N, "left"); texte(g, b, 98, y + 11, 11.2, "#4A3A86", "left"); });
      rect(g, N, 70, 524, 220, 42, 21); texte(g, ficheT < 0.6 ? "…" : tactile ? "Touchez pour jouer" : "Cliquez pour jouer", 180, 546, 16.5, JAUNE);
    }

    let pleine = 0, posee = -1; const rangees = Array.from({ length: NR }, () => []);
    function dessiner(dt) {
      const rm = DEFINITION[ALLEGE.cran]; if (cv.width !== posee) pleine = cv.width; const vise = Math.min(pleine, Math.round(W * rm)); if (cv.width !== vise) { cv.width = vise; cv.height = Math.round(vise * H / W); ctx.setTransform(vise / W, 0, 0, vise / W, 0, 0); } posee = vise; const r = cv.width / W;
      if (logoOk() !== logoVu || r !== rDecor) { logoVu = logoOk(); rDecor = r; F = fabrique(r); bandes.length = 0; calque = null; fond = peindreFond(s, r, tactile); avant = 0; imgs = cumul = 0; }
      rect(ctx, "#1C0A56", 0, 0, W, H); ctx.save(); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 71) * secousse * 9, Math.cos(horl * 63) * secousse * 6);
      ctx.drawImage(fond, 0, 0, W, H); sols(); ctx.drawImage(calque, 0, Y0, W, Y1 - Y0 + 6);
      // Au sol : carrelage luisant après la mousse, tapis qui avancent, menace, ombres des spores.
      for (const f of flaques) { const u = (horl - f.t - 0.3) / 1.5; if (u < 0 || u > 1) continue; ctx.globalAlpha = 0.5 * (1 - u); for (const k of f.K) if (!s.sol[k]) { const q = XY(k); disque(ctx, "rgba(215,242,255,.75)", px(q[0], q[1]), py(q[1]), 14, 9); disque(ctx, "#fff", px(q[0] - 0.14, q[1] - 0.12), py(q[1] - 0.12), 5, 1.8); } } ctx.globalAlpha = 1;
      for (let k = 0; k < NK; k++) if (s.tapis[k] >= 0) { const c = k % NC, y = (k - c) / NC, u = calme ? 0.3 : horl * RE.tapis % 1, d = DIRS[s.tapis[k]][0]; ctx.strokeStyle = "rgba(255,217,90,.85)"; ctx.lineWidth = 2.6; ctx.lineCap = "butt"; ctx.save(); quad(ctx, c, y, c + 1, y + 1, 0); ctx.clip(); for (const o of [-1, 0, 1]) { const x = c + 0.5 + d * (u + o - 0.5); ctx.beginPath(); ctx.moveTo(px(x - d * 0.12, y + 0.24), py(y + 0.24)); ctx.lineTo(px(x + d * 0.14, y + 0.5), py(y + 0.5)); ctx.lineTo(px(x - d * 0.12, y + 0.76), py(y + 0.76)); ctx.stroke(); } ctx.restore(); }
      if (s.canal[55] || T.sale) for (let k = 0; k < NK; k++) if (s.canal[k] && !calme) { const q = XY(k), u = (horl * 0.8 + alea(k)) % 1; ctx.globalAlpha = 0.7 * Math.sin(u * 3.14); disque(ctx, "#E8FFFF", px(q[0] - 0.3 + u * 0.6, q[1]), py(q[1]), 4, 1); } ctx.globalAlpha = 1;
      if (s.reussi) { const c = s.porte % NC, r0 = Math.floor(s.porte / NC), a = calme ? 0.7 : 0.6 + 0.2 * Math.sin(horl * 4); ctx.fillStyle = deg(ctx, 0, Y0 - 30, 0, py(2.6), ["rgba(190,255,220,.95)", "rgba(123,224,176,.45)", "rgba(123,224,176,0)"]); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(px(c + 0.1, 0), Y0); ctx.lineTo(px(c + 0.9, 0), Y0); ctx.lineTo(px(c + 1.5, 2.6), py(2.6)); ctx.lineTo(px(c - 0.5, 2.6), py(2.6)); ctx.fill(); ctx.globalAlpha = 1; rect(ctx, deg(ctx, 0, Y0 - 42, 0, Y0, ["#F4FFF8", "#A8F5CC"]), px(c + 0.5, 0) - 11.5, Y0 - 41, 23, 41); rect(ctx, "#6B55BE", px(c + 0.5, 0) - 15.5, Y0 - 41, 4.4, 42); rect(ctx, "#6B55BE", px(c + 0.5, 0) + 11.5, Y0 - 41, 4.4, 42); const x = px(c + 0.5, 0), o = calme ? 1 : Math.min(1, Math.max(0, (s.t - (s.tReussi || s.t)) / 0.7)), w = 11.5 * (1 - o * o * (3 - 2 * o)); if (w > 0.4) { rect(ctx, "#8C7AD8", x - 11.5, Y0 - 41, w, 41); rect(ctx, "#6450B4", x + 11.5 - w, Y0 - 41, w, 41); } disque(ctx, "#0E4A33", x, Y0 - 48, 5); disque(ctx, "#4CFFAE", x, Y0 - 48, 3.6); eclairer(x, Y0 - 48, "#4CFFAE", 0.8, 16); eclairer(x, Y0 - 18, VERT, 0.6, 46); }
      if (s.reussi && !clos) chemin();
      // Une livraison annoncée : le cadre au sol se remplit, l'ombre grandit.
      for (const A of s.arrivages) { const c = A.k % NC, r = Math.floor(A.k / NC), u = Math.max(0, Math.min(1, 1 - A.t / 1.6)), q = XY(A.k), x = px(q[0], q[1]), y = py(q[1]), z = ech(q[1]); ctx.fillStyle = "rgba(255,217,140,.24)"; quad(ctx, c + 0.06, r + 0.06, c + 0.94, r + 0.94, 0); ctx.fill(); ctx.strokeStyle = "#FFD98C"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); quad(ctx, c + 0.06, r + 0.06, c + 0.94, r + 0.94, 0); ctx.stroke(); ctx.setLineDash([]); disque(ctx, "rgba(20,8,60," + (0.25 + 0.35 * u) + ")", x, y, (4 + 9 * u) * z, (2.4 + 5.6 * u) * z); }
      { const c = s.porte % NC, x = px(c + 0.5, 0); disque(ctx, s.reussi ? "#3EF09A" : "#FF5A46", x, Y0 - 47.5, 2.6); eclairer(x, Y0 - 47.5, s.reussi ? "#3EF09A" : "#FF5A46", 0.7, 9); }
      for (const g of s.germes) if (g.guet > 0 || g.fonce >= 0) { const d = g.guet > 0 ? g.vise : g.fonce; let c = g.c, r2 = g.r; for (let i = 0; i < 9; i++) { if (!libre(s, c + DIRS[d][0], r2 + DIRS[d][1])) break; c += DIRS[d][0]; r2 += DIRS[d][1]; const x = px(c + 0.5, r2 + 0.5), y = py(r2 + 0.5); ctx.save(); ctx.translate(x, y); ctx.rotate(d * Math.PI / 2); ctx.globalAlpha = 0.85 - i * 0.08; ctx.fillStyle = "#E4281E"; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(10, 5); ctx.lineTo(0, 0); ctx.lineTo(-10, 5); ctx.fill(); ctx.strokeStyle = "#FFF1DC"; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); } }     // le couloir où il va foncer
      if (!clos) dMenace();
      if (s.choix) for (const k of s.choix) { const q = XY(k), x = px(q[0], q[1]), y = py(q[1]), u = calme ? 0.5 : (horl * 0.8) % 1; ctx.fillStyle = deg(ctx, 0, y - 64, 0, y, ["rgba(255,225,120,0)", "rgba(255,225,120,.5)"]); ctx.beginPath(); ctx.moveTo(x - 9, y - 64); ctx.lineTo(x + 9, y - 64); ctx.lineTo(x + 15, y); ctx.lineTo(x - 15, y); ctx.fill(); for (const [w, c] of [[4.4, N], [2.4, JAUNE]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y + 3, 15, 9.6, 0, 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(x, y + 3, 15 + 8 * u, 9.6 + 5 * u, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
      for (const o of s.crachats) { const q = XY(o.k), u = 1 - Math.min(1, o.t / 1.4); ombreR(ctx, px(q[0], q[1]), py(q[1]), 5 + 11 * u, 3 + 6.4 * u, 0.3 + 0.4 * u); ctx.strokeStyle = "rgba(255,90,140,.9)"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(px(q[0], q[1]), py(q[1]), 15, 9.6, 0, 0, 6.3); ctx.stroke(); }
      for (let i = traces.length - 1; i >= 0; i--) { const u = (horl - traces[i].t) / 1.2; if (u > 1) { traces.splice(i, 1); continue; } const q = XY(traces[i].k); ctx.globalAlpha = 1 - u; disque(ctx, "#A2519C", px(q[0], q[1]), py(q[1]), 13, 7); disque(ctx, "#E86FB0", px(q[0], q[1]) - 3, py(q[1]) - 1, 6, 3); } ctx.globalAlpha = 1;
      // Rangée par rangée, du fond vers l'avant.
      for (const L of rangees) L.length = 0; const met = (y, f) => rangees[Math.max(0, Math.min(NR - 1, Math.floor(y)))].push([y, f]);
      for (let k = 0; k < NK; k++) { if (s.objets[k]) met(Math.floor(k / NC) + 0.4, () => dObjet(k)); if (s.sol[k] && s.t - s.livre[k] < 0.35) met(Math.floor(k / NC) + 0.45, () => { const u = (s.t - s.livre[k]) / 0.35; ctx.save(); ctx.globalAlpha = calme ? u : 0.4 + 0.6 * u; if (!calme) ctx.translate(0, -34 * (1 - u) * (1 - u)); objet(ctx, s, k); ctx.restore(); }); }
      for (const q of s.pastilles) met((q.g ? posDe(q.g)[1] + 0.52 : posDe(q)[1] + 0.42), () => dPastille(q)); for (const g of s.germes) met(posDe(g)[1] + 0.5, () => dGerme(g)); if (s.lignes) for (const o of s.colis) met(Math.floor(s.lignes[o.l][0] / NC) + 0.5, () => dColis(o)); met(posDe(s.j)[1] + 0.55, dJoueur); if (s.patron) met(s.patron.y + 1.2, dPatron);
      for (let i = ecumes.length - 1; i >= 0; i--) { const E = ecumes[i]; if (horl - E.t0 > 1.35) { ecumes.splice(i, 1); continue; } E.K.forEach((k, n) => met(Math.floor(k / NC) + 0.7, () => peindreMousse(ctx, F, E, n, horl - E.t0, ALLEGE.cran ? 6 : n ? 10 : 13, calme))); }
      for (let r2 = 0; r2 < NR; r2++) { const b = bande(r2); if (!b.vide) ctx.drawImage(b.c, 0, b.y, W, RH); if (s.lignes) for (const L of s.lignes) if (Math.floor(L[0] / NC) === r2) { const sens = L[1] - L[0]; ctx.strokeStyle = "rgba(190,196,220,.4)"; ctx.lineWidth = 1.2; for (const k of L) for (let i = 0; i < 3; i++) { const x = k % NC + ((calme ? 0 : horl * 1.05 * sens) + i / 3 + 40) % 1; ctx.beginPath(); ctx.moveTo(px(x, r2 + 0.15), py(r2 + 0.15, 10)); ctx.lineTo(px(x, r2 + 0.87), py(r2 + 0.87, 10)); ctx.stroke(); } } rangees[r2].sort((a, z) => a[0] - z[0]); for (const o of rangees[r2]) o[1](); }
      for (const v of fantomes) { ctx.globalAlpha = v[5]; ctx.drawImage(v[0], v[1], v[2], v[3], v[4]); } ctx.globalAlpha = 1; fantomes.length = 0;          // les contours passent par-dessus le mobilier
      for (const o of s.crachats) { const u = 1 - o.t / (1.35 + 0.5), q = XY(o.k), v = Math.max(0, Math.min(1, 1 - o.t / 1.35)), x = px(o.de[0] + 0.5 + (q[0] - o.de[0] - 0.5) * v, q[1]), y = py(o.de[1] + 0.5 + (q[1] - o.de[1] - 0.5) * v, 40 * (1 - v) + 130 * v * (1 - v) * 2); disque(ctx, "#5C1E5E", x, y, 7.6); disque(ctx, halo(ctx, x - 2, y - 2, 8, ["#FFC4E8", "#C7509E", "#7A2A70"]), x, y, 6.4); }
      air(); ctx.imageSmoothingEnabled = true; ctx.drawImage(voile, 0, 0, W, 448); if (nuit) dNuit();
      for (const E of ecumes) { const a = horl - E.t0, q = XY(E.K[0]); if (E.lueur && a < 0.6 && !ALLEGE.cran && !calme) eclairer(px(q[0], q[1]), py(q[1]), RANGS[Math.min(4, E.rang - 1)], 0.5 * (1 - a / 0.6), 62, 44); }
      { const a = (horl - lum.t) / 0.75; if (a < 1 && !calme) eclairer(lum.x, lum.y, lum.c, lum.a * 0.6 * (1 - a) * (1 - a), 190, 150); }
      montrer();
      for (const q of parts) { ctx.globalAlpha = Math.max(0, 1 - q.t / q.d); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      if (s.reussi && !clos) { const c = s.porte % NC, x = px(c + 0.5, 1), y = Y0 + 6 + (calme ? 0 : Math.sin(horl * 5) * 4); ctx.fillStyle = "#12503A"; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 11, y + 4); ctx.lineTo(x + 4.4, y + 4); ctx.lineTo(x + 4.4, y + 15); ctx.lineTo(x - 4.4, y + 15); ctx.lineTo(x - 4.4, y + 4); ctx.lineTo(x - 11, y + 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#E9FFF3"; ctx.lineWidth = 2; ctx.stroke(); }
      for (let i = anneaux.length - 1; i >= 0; i--) { const u = (horl - anneaux[i].t) / 0.7; if (u > 1) { anneaux.splice(i, 1); continue; } const q = XY(anneaux[i].k), v = calme ? 0.6 : 1 - (1 - u) * (1 - u); ctx.globalAlpha = 1 - u; for (const [w, c] of [[7, N], [4, "#FFE08A"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(px(q[0], q[1]), py(q[1]), 14 + 46 * v, 9 + 30 * v, 0, 0, 6.3); ctx.stroke(); } } ctx.globalAlpha = 1;
      ctx.lineJoin = "round"; for (const b of bulles) { const u = b.t / 1; ctx.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1; ctx.font = "800 " + b.px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 5, x = Math.max(m, Math.min(W - m, b.x)), y = Math.max(98, b.y - 8 - (calme ? 0 : u * 22)); ctx.strokeStyle = "#1C0A56"; ctx.lineWidth = 4; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); } ctx.globalAlpha = 1;
      if (s.patron && !s.patron.mort) { rect(ctx, "rgba(24,8,70,.85)", 90, 92, 180, 11, 5.5); rect(ctx, deg(ctx, 92, 0, 268, 0, ["#FF9CCB", "#C7407E"]), 92, 94, Math.max(5, 176 * s.patron.pv / s.patron.max), 7, 3.5); }
      ctx.restore(); console_(dt); hud();
      if (clos && tFin > 0.35) { ctx.globalAlpha = Math.min(1, (tFin - 0.35) / 0.2); rect(ctx, "rgba(24,8,70,.93)", 46, 240, 268, 78, 20); ctx.strokeStyle = s.reussi ? VERT : ORANGE; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(46, 240, 268, 78, 20); ctx.stroke(); texte(ctx, s.reussi ? "Salle libérée !" : s.panne === "temps" ? "Temps écoulé" : "Plus de surblouse", 180, 268, 22, s.reussi ? VERT : ORANGE); texte(ctx, s.reussi ? (s.sorti ? "Sortie avec " + Math.ceil(s.reste) + " s d'avance" : s.touches ? "Objectif conforme" : "Tenue impeccable") + (s.adire ? " : + " + s.adire : "") : (RESTE[p.quoi] ? "Il manquait " + (p.but - s.fait) + " " + RESTE[p.quoi][p.but - s.fait > 1 ? 1 : 0] : "Objectif à " + Math.round(100 * avance(s)) + " %"), 180, 296, 13.5, CR); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }

    let vue = -1; const dire = () => { const v = score(s), e = enVue(s); if (v !== dit || e !== vue) { dit = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (_) {} } };
    function finir() {
      clos = true; borne.lacher(); s.j.veut = -1; conclure(s); dire(); mem.reserve = reserveApres(s); vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = [], pl = (k, a, b) => k + " " + (k > 1 ? b : a);
      if (!s.reussi) d.push(s.panne === "temps" ? "temps écoulé" : s.panne === "mousse" ? "pris dans la mousse" : "contaminé", RESTE[p.quoi] ? "il manquait " + (p.but - s.fait) + " " + RESTE[p.quoi][p.but - s.fait > 1 ? 1 : 0] : "objectif à " + Math.round(100 * avance(s)) + " %"); else if (s.sorti) d.push("sorti avec " + Math.ceil(s.reste) + " s d'avance"); if (st.cartons) d.push(pl(st.cartons, "carton", "cartons")); if (st.germes) d.push(pl(st.germes, "germe", "germes")); if (st.reaction > 1) d.push("réaction de " + st.reaction); else if (s.reussi) d.push("astuce : deux pastilles à portée font monter le multiplicateur"); if (s.reussi && !s.touches) d.push(s.parfait ? "sans faute !" : "tenue impeccable ; pour le sans-faute : " + { mult: "multiplicateur à x" + ("" + repere(s)).replace(".", ","), vains: "moins de pastilles pour rien", porte: "sortir par la porte", temps: "finir dans le temps" }[manques(s)[0]]); if (mem.reserve) d.push("une surblouse d'avance");
      const t = d.join(", "); minuterie = setTimeout(() => { arret(); liberer(); borne.liberer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: Object.assign({}, st) }); }, 1900);
    }
    // Cadence : sous 40 images par seconde pendant deux secondes, un cran de moins ; si l'image n'y gagne rien, le cran est rendu.
    let peine = 0, avant = 0, imgs = 0, cumul = 0, avantCran = 0;
    const cadence = d => { if (ALLEGE.fige || !fond || clos || fiche || d > 0.5 || document.hidden) { imgs = cumul = peine = 0; return; } imgs++; cumul += d; if (cumul < 2) return; const ips = imgs / cumul, lourd = peine / imgs > 0.012; imgs = cumul = peine = 0; if (avantCran && ips < avantCran * 1.12 && !lourd) { ALLEGE.cran--; ALLEGE.fige = true; avantCran = 0; return; } avantCran = 0; if (ips >= 40) return; if (ALLEGE.cran < 2) { ALLEGE.cran++; avantCran = ips; } else ALLEGE.fige = true; };
    const arret = boucle(pasMax => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : pasMax, dt = d > 0.5 ? pasMax : d; avant = ici; cadence(d); horl += dt; secousse -= dt; borne.pas(dt).forEach(obeir); s.j.alt = borne.cran >= 0 ? borne.second : -1;
      if (fiche) ficheT += dt; else if (!parti && !(parti = s.j.veut >= 0 || s.j.coup >= 0 || s.j.pose)) ; else if (!clos && fond) {
        if (arretT > 0) arretT -= dt; else pas(s, dt); if (s.reussi && !s.tReussi) s.tReussi = s.t; for (const e of s.evts) { if (JOUE[e.k]) JOUE[e.k](e); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.k, { combo: s.serie }); } s.evts.length = 0; if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ chrono: s.fini || s.reussi || !(s.reste > 0) ? 99 : s.reste }); dire();
        const k = kDe(s.j), v = k + "/" + s.modif + "/" + s.pastilles.length + "/" + Math.floor(s.t * 5); if (v !== abriK) { abriK = v; abriIci = s.abri > 0 || refuge(s, k, k); } if (s.fini) finir();
      } else tFin += dt;
      for (const q of parts) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].d) parts.splice(i, 1); for (const b of bulles) b.t += dt; for (let i = bulles.length - 1; i >= 0; i--) if (bulles[i].t > 1) bulles.splice(i, 1);
      const t0 = performance.now(); dessiner(dt); peine += (performance.now() - t0) / 1000;      // une image longue à peindre garde son allègement ; une image rare mais vite peinte (téléphone bridé) le rend
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); borne.liberer(); }; stop.partie = s; stop.allege = ALLEGE;                    // pour le banc d'essai seulement
    return stop;
  }

  /* ================= Les règles illustrées : une petite scène par geste, dans un vrai morceau de chaque salle =================
     Toile de 160 x 120. Le décor de la carte est peint une fois, les objets sont ceux du jeu. Chaque scène se comprend seule à 1,2 s (mouvement réduit). */
  const RX = 3; let FR = null, frLogo = null; const DECORS = {};
  function monde(base, plan4, r0, sale) {                                      // un bout de salle : sept colonnes (2 à 8), quatre rangées à partir de r0
    const B = () => new Uint8Array(NK), s = { t: 9, p: { n: base, base, T: SALLES[base], miroir: false }, sol: B(), pv: B().fill(2), gel: B(), canal: B(), sale: B(), livre: new Float32Array(NK), tapis: new Int8Array(NK).fill(-1), trappe: new Int16Array(NK).fill(-1), porte: 5, total: sale ? 1 : 0, coul: {} };
    if (sale) s.sale.fill(1); const J2 = {};
    plan4.forEach((l, r) => { for (let i = 0; i < 7; i++) { const q = l[i], k = 2 + i + (r + r0) * NC; if (q === "#") s.sol[k] = MUR; else if (q === "o") s.sol[k] = CARTON; else if (q === "=") s.sol[k] = CONVOYEUR; else if (q === "*") s.gel[k] = 1; else if (q === "c") s.canal[k] = 1; else if (q === "A" || q === "D") { s.coul[k] = COUL_PASSE[q === "A" ? 0 : 1]; if (J2[q] !== undefined) { s.trappe[k] = J2[q]; s.trappe[J2[q]] = k; } else J2[q] = k; s.trappe[k] = s.trappe[k] < 0 ? k : s.trappe[k]; } } });
    return s;
  }
  function cadrer(g, r0) { const z = r0 ? 0.98 : 0.86; g.translate(80, 119); g.scale(z, z); g.translate(-180, -py(r0 + (r0 ? 4 : 3)) - 1); }
  function decorCarte(cle, m, r0) {
    const v = cle + (logoOk() ? "L" : ""); if (DECORS[v]) return DECORS[v]; const c = toile(160 * RX, 120 * RX), g = c.getContext("2d"), f = peindreFond(m, 2, true); g.scale(RX, RX); cadrer(g, r0); g.drawImage(f, 0, 0, W, H); f.width = 1; salir(g, m);
    for (let r = 0; r < NR; r++) for (const x of [2, 8, 3, 7, 4, 6, 5]) { const k = x + r * NC; if (m.coul[k]) passe(g, k, m.coul[k]); if (m.sol[k]) objet(g, m, k); } return DECORS[v] = c;
  }
  // Une carte : f(K, u) dessine la scène à l'instant u de sa boucle de T secondes ; K connaît les objets du jeu. fin(K, u) : commandes, par-dessus, en pixels de la carte.
  function carte(titre, texte60, base, plan4, T, f, o) {
    o = o || {}; const r0 = o.r0 === undefined ? 4 : o.r0, vue = o.vue === undefined ? r0 ? 3.3 : 0 : o.vue, cle = base + titre; let m = null, m2 = null;
    return { titre, texte: texte60, dessin(ctx, L, H2, sec) {
      if (!FR || frLogo !== logoOk()) { frLogo = logoOk(); FR = fabrique(RX + 1); } if (!m) { m = monde(base, plan4, r0, o.sale); if (o.sale) { m2 = monde(base, plan4, r0, true); for (const k of o.sale) m2.sale[k[0] + k[1] * NC] = 0; } } const u = sec % T, K = scene(ctx, m, vue, u);
      ctx.drawImage(decorCarte(cle, m, vue), 0, 0, 160, 120); if (m2 && u > o.net) { ctx.globalAlpha = Math.min(1, (u - o.net) * 5); ctx.drawImage(decorCarte(cle + "net", m2, vue), 0, 0, 160, 120); ctx.globalAlpha = 1; }
      ctx.save(); cadrer(ctx, vue); f(K, u); ctx.restore(); if (o.fin) o.fin(K, u);
    } };
  }
  const va = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));           // avancement entre deux instants
  function scene(ctx, m, r0, u) {
    const X = (x, y) => px(x + 0.5, y + 0.5), Y = y => py(y + 0.5), K = {
      X, Y, ctx,
      objet(q, c, r, pv) { const k = c + r * NC, a = m.sol[k], b = m.pv[k]; m.sol[k] = q; m.pv[k] = pv === undefined ? 2 : pv; objet(ctx, m, k); m.sol[k] = a; m.pv[k] = b; },
      pion(x, y, vu, bouge, pris) { const k = ech(y + 0.5) * 1.06, x0 = X(x, y), y0 = Y(y) + 5; ombreR(ctx, x0 + 2, y0, 11 * k, 4.6 * k, 0.34); ctx.save(); ctx.translate(x0, y0); if (pris) { ctx.translate(0, -10); ctx.rotate(0.42 + Math.sin(u * 9) * 0.12); ctx.translate(0, 10); } const I = FR.perso(vu, bouge ? Math.floor(u * 14) % 8 : 0); ctx.drawImage(FR.contour(I, JOUEUR, 1.7), -20 * k, -56 * k, 40 * k, 60 * k); ctx.drawImage(I.c, -20 * k, -56 * k, 40 * k, 60 * k); ctx.restore(); if (pris) for (let i = 0; i < 6; i++) coller(ctx, FR.bulle(i), x0 + Math.cos(i * 1.05) * 12, y0 - 3 + Math.sin(i * 1.05) * 4, 0.34); },
      pastille(x, y, f, h) { const x0 = X(x, y), y0 = Y(y); ombreR(ctx, x0 + 2, y0 + 6, 13, 6, 0.3); ctx.lineCap = "round"; ctx.lineWidth = 3; ctx.strokeStyle = f > 0.7 ? "#FF6A3C" : JAUNE; if (!h) { ctx.beginPath(); ctx.ellipse(x0, y0 + 3, 16, 10.4, 0, -1.571, -1.571 + 6.283 * f); ctx.stroke(); } coller(ctx, FR.pastille(), x0, y0 - 1 - (h || 0), 0.95); for (let i = 0; i < 5; i++) { const v = (u * 1.3 + i * 0.2) % 1; ctx.globalAlpha = 1 - v; coller(ctx, FR.bulle(i), x0 + Math.sin(i * 2.4) * 8, y0 - 6 - (h || 0) - v * 17, 0.13); } ctx.globalAlpha = 1; },
zone(c, r, po) { hachurer(ctx, croix(m, c + r * NC, po || 2).K.map(k => [k % NC, Math.floor(k / NC)])); },
      // La mousse d'une pastille partie à l'instant t0, rangée par rangée ; « plus » : cases absorbantes dessinées à la main.
      mousse(c, r, t0, po, sans) { const a = u - t0; if (a < 0 || a > 1.1) return; const E = croix(m, c + r * NC, po || 2), I = E.K.map((k, i) => i).filter(i => !(sans || []).includes(E.K[i])).sort((i, j) => E.K[i] - E.K[j]); E.n = c + r; for (const i of I) peindreMousse(ctx, FR, E, i, a, i ? 10 : 13, true); },
      germe(g, x, y, d, nu, e) { const x0 = X(x, y), y0 = Y(y), z = (e || 1) * 0.98, D = d >= 0 ? DIRS[d] : [0, 0.4], h = y0 - (10 + 2 * Math.abs(Math.sin(u * 5 + x))) * z; ombreR(ctx, x0 + 2, y0 + 4, 11 * z, 4.4 * z, 0.32); const I = FR.germe(g, nu); ctx.drawImage(FR.contour(I, LISERE, 1.7), x0 - 23 * z, h - 23 * z, 46 * z, 46 * z); ctx.drawImage(I.c, x0 - 23 * z, h - 23 * z, 46 * z, 46 * z); yeux(ctx, x0, h - (g === "gourmand" ? 6 : 0.4) * z, z * (nu ? 0.85 : 1), D[0], D[1], g === "chasseur", g === "chasseur" ? "#FFE34A" : null); },
      trouve(o, x, y) { const x0 = X(x, y), y0 = Y(y); ombreR(ctx, x0 + 1, y0 + 5, 8, 3.4, 0.3); coller(ctx, FR.trouvaille(o), x0, y0 - 11 - Math.sin(u * 4 + x) * 1.6, 1); },
      colis(bon, x, r) { const C = bon ? ["#8CE0B0", "#3FA878", "#25724E"] : ["#FF9C8A", "#DE4432", "#93241A"]; pave(ctx, x + 0.14, r + 0.22, x + 0.86, r + 0.78, 10, 25, [C[0], C[1], C[2], "rgba(40,10,40,.7)"], (g, l) => { rect(g, CR, l / 2 - 5, 3, 10, 8, 1); g.strokeStyle = C[2]; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); if (bon) { g.moveTo(l / 2 - 3, 7); g.lineTo(l / 2 - 0.6, 9.2); g.lineTo(l / 2 + 3.2, 4.8); } else { g.moveTo(l / 2 - 2.6, 4.6); g.lineTo(l / 2 + 2.6, 9.4); g.moveTo(l / 2 + 2.6, 4.6); g.lineTo(l / 2 - 2.6, 9.4); } g.stroke(); }); },
      marque(x, y, bon, h) { const x0 = X(x, y), y0 = Y(y) - (h || 52); ctx.lineCap = ctx.lineJoin = "round"; disque(ctx, "#fff", x0, y0, 12.6); disque(ctx, bon ? "#1F9A62" : "#D8402B", x0, y0, 10.8); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.4; ctx.beginPath(); if (bon) { ctx.moveTo(x0 - 5, y0 + 0.4); ctx.lineTo(x0 - 1.4, y0 + 4.2); ctx.lineTo(x0 + 5.4, y0 - 3.8); } else { ctx.moveTo(x0 - 4, y0 - 4); ctx.lineTo(x0 + 4, y0 + 4); ctx.moveTo(x0 + 4, y0 - 4); ctx.lineTo(x0 - 4, y0 + 4); } ctx.stroke(); },
      mot(t, x, y, px2, c) { const x0 = X(x, y), y0 = Y(y); ctx.font = "800 " + px2 + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1C0A56"; ctx.lineWidth = 5; ctx.strokeText(t, x0, y0); ctx.fillStyle = c || JAUNE; ctx.fillText(t, x0, y0); },
      points(x, y, n, h) { for (let i = 0; i < 2; i++) { const x0 = X(x, y) - 7 + i * 14, y0 = Y(y) - (h || 40); disque(ctx, "#1C0A56", x0, y0, 6.4); disque(ctx, i < n ? JAUNE : "#8C80B8", x0, y0, 4.8); } },
      fleche(x0, y0, x1, y1, c) { const a = Math.atan2(y1 - y0, x1 - x0); for (const [w, q] of [[7, "#1C0A56"], [3.6, c || JAUNE]]) { ctx.strokeStyle = q; ctx.fillStyle = q; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.moveTo(x1 - 8 * Math.cos(a - 0.6), y1 - 8 * Math.sin(a - 0.6)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - 8 * Math.cos(a + 0.6), y1 - 8 * Math.sin(a + 0.6)); ctx.stroke(); } },
      fil(a, b) { for (const [w, c] of [[6, "rgba(120,60,220,.5)"], [2.6, "#FFF3B0"]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.setLineDash(w < 3 ? [6, 5] : []); ctx.lineDashOffset = -u * 30; ctx.beginPath(); ctx.moveTo(X(a[0], a[1]), Y(a[1])); ctx.lineTo(X(b[0], b[1]), Y(b[1])); ctx.stroke(); } ctx.setLineDash([]); },
      doigt(x, y, appui) { const r = appui ? 9 : 12; if (appui) { ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.3); ctx.stroke(); } disque(ctx, "rgba(255,251,242,.92)", x, y, r); ctx.strokeStyle = "#5B45B0"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); },
      croix(x, y, d) { ctx.save(); ctx.translate(x, y); disque(ctx, "rgba(28,10,86,.92)", 0, 0, 31); const b = (e, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-9, -27 + e, 18, 54, 5); ctx.roundRect(-27, -9 + e, 54, 18, 5); ctx.fill("nonzero"); }; b(2, "#14073E"); b(0, "#A794E8"); if (d >= 0) { ctx.save(); ctx.rotate(d * Math.PI / 2); rect(ctx, JAUNE, -9, -27, 18, 18, 5); ctx.restore(); } for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); ctx.fillStyle = N; ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(5, -15); ctx.lineTo(-5, -15); ctx.fill(); ctx.restore(); } ctx.restore(); },
      bouton(x, y, appui, orange) { disque(ctx, "rgba(28,10,86,.92)", x, y, 25); disque(ctx, orange ? "#F0803C" : "#6B4FC0", x, y + 2, 21); disque(ctx, orange ? "#FFD2B4" : "#EDE6FF", x, y + (appui ? 2 : -1), 20); ctx.save(); ctx.translate(x, y + (appui ? 2 : -1)); jeton(ctx, 14); ctx.restore(); },
      nuit(L) { const c = K.cv = K.cv || toile(80, 60), g = c.getContext("2d"); g.fillStyle = "rgba(4,4,30,.8)"; g.fillRect(0, 0, 80, 60); g.globalCompositeOperation = "destination-out"; const T = ctx.getTransform(); const z = 0.98; for (const [x, y, R, a] of L) { const sx = (80 + (X(x, y) - 180) * z) / 2, sy = (119 + (Y(y) - 10 - py(r0 + 4) - 1) * z) / 2; g.fillStyle = halo(g, sx, sy, R / 2, ["rgba(0,0,0," + a + ")", "rgba(0,0,0," + a * 0.75 + ")", "rgba(0,0,0,0)"]); g.fillRect(0, 0, 80, 60); } ctx.save(); ctx.scale(1 / z, 1 / z); ctx.drawImage(c, 180 * z - 80, (py(r0 + 4) + 1) * z - 119, 160, 120); ctx.restore(); },
    };
    return K;
  }
  const VIDE4 = ["#.....#", ".......", ".......", "......."];
  const CARTES = [
    [
      carte("Glissez le pouce", "Posez le pouce et glissez : il marche tant qu'il est tenu.", 0, ["##...##", ".......", ".......", "......."], 3.2, (K, u) => { const x = 3 + 4 * va(u, 0.2, 2.2); for (let i = 3; i < x - 0.4; i++) disque(K.ctx, "rgba(91,69,176,.5)", K.X(i, 5), K.Y(5) + 4, 4, 2); K.pion(x, 5, 1, u > 0.2 && u < 2.2); if (u < 2.2) K.fleche(K.X(x, 5) + 15, K.Y(5) - 14, K.X(x, 5) + 34, K.Y(5) - 14); }, { vue: 4, fin: (K, u) => { K.croix(36, 87, u > 0.2 && u < 2.2 ? 1 : -1); const g = K.ctx, x = 36 + 20 * va(u, 0.05, 0.35); g.strokeStyle = "rgba(91,69,176,.75)"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(36, 88); g.lineTo(x, 88); g.stroke(); K.doigt(x, 88, u < 2.2); } }),
      carte("Posez, écartez-vous", "Le bouton pose. Deux secondes, et la mousse ouvre tout.", 0, ["#.....#", ".......", ".......", "......."], 3.6, (K, u) => { const t0 = 1; if (u < t0 + 0.12) { K.objet(CARTON, 4, 4); K.objet(CARTON, 3, 5); } if (u < t0) { K.zone(4, 5, 1); K.pastille(4, 5, va(u, 0, t0)); } K.mousse(4, 5, t0, 1); const a = va(u, 0.1, 0.45), b = va(u, 0.45, 0.85); K.pion(4 + 2.4 * a, 5 - 0.6 * b, u < 0.45 ? 1 : u < 0.85 ? 0 : 3, u > 0.1 && u < 0.85); if (u > 1.9) K.mot("+ 2", 4, 4, 17); }, { fin: (K, u) => { K.bouton(130, 90, u < 0.35); K.doigt(130, u < 0.35 ? 92 : 97, u < 0.35); } }),
      carte("Quittez la croix", "Cases rouges hachurées : la mousse arrive, sortez-en.", 0, ["#.....#", ".......", ".......", "......."], 3, (K, u) => { const t0 = 0.75; K.zone(4, 5); if (u < t0) K.pastille(4, 5, va(u, 0, t0)); K.pion(6.9, 4.2, 3, false); K.mousse(4, 5, t0); K.pion(4, 6.3, 0, false, u > t0 + 0.1); if (u > t0 + 0.1) { K.marque(5.7, 4.3, true, 14); K.marque(5.3, 6.2, false, 6); } }),
      carte("Passez la porte", "Objectif atteint ? Sortez : le temps restant paie.", 0, ["##...##", ".......", ".......", "......."], 3, (K, u) => { const g = K.ctx, x = px(5.5, 0); g.fillStyle = deg(g, 0, Y0, 0, py(2.4), ["rgba(150,255,200,.8)", "rgba(123,224,176,0)"]); g.beginPath(); g.moveTo(px(5.1, 0), Y0); g.lineTo(px(5.9, 0), Y0); g.lineTo(px(6.6, 2.4), py(2.4)); g.lineTo(px(4.4, 2.4), py(2.4)); g.fill(); rect(g, "#D9FFE9", x - 11.5, Y0 - 41, 23, 41); rect(g, "#6B55BE", x - 16, Y0 - 41, 4.6, 42); rect(g, "#6B55BE", x + 11.4, Y0 - 41, 4.6, 42); disque(g, "#3EF09A", x, Y0 - 48, 3); const y = 2 - 2.4 * va(u, 0.2, 2.2); g.globalAlpha = 1 - va(u, 2, 2.3); K.pion(5, y, 0, u > 0.2 && u < 2.2); g.globalAlpha = 1; if (u < 2) K.fleche(x + 28, py(2), x + 28, py(2) - 34 - 3 * Math.sin(u * 5), VERT); }, { r0: 0 }),
    ],
    [
      carte("Fouillez les cartons", "La mousse ouvre le carton : ramassez le flacon.", 1, ["##...##", ".......", ".......", "......."], 3.6, (K, u) => { const t0 = 0.35; if (u < t0 + 0.1) K.objet(CARTON, 5, 5); if (u < t0) K.pastille(3, 5, va(u, 0, t0)); K.mousse(3, 5, t0, 2, u > t0 + 0.1 ? [5 + 5 * NC] : []); if (u > t0 + 0.1 && u < 2.3) K.trouve(1, 5, 5); K.pion(7 - 2 * va(u, 1.3, 2.3), 5, 3, u > 1.3 && u < 2.3); if (u > 0.6 && u < 1.9) K.fleche(K.X(6.6, 5), K.Y(5) - 36, K.X(5.5, 5), K.Y(5) - 26); if (u > 2.3) K.mot("+ 1", 5, 4, 20, VERT); }),
      carte("Ramassez les gélules", "Mousse plus longue, tube, sabots, surblouse ou temps.", 1, ["##...##", ".......", ".......", "......."], 3.6, (K, u) => { const x = 2.4 + 5.4 * va(u, 0, 2.8); [2, 3, 4, 5, 6].forEach((o, i) => { const c = 3 + i; if (c > x + 0.2) K.trouve(o, c, 5); else if (x - c < 1) K.mot("+", c, 4.3 - (x - c) * 0.5, 20); }); K.pion(x, 5, 1, u < 2.8); }),
    ],
    [
      carte("Touchez un bidon", "Il mousse à son tour et réveille ses voisins.", 2, ["#.....#", ".......", ".......", "......."], 3, (K, u) => { const B = [[4, 5, 0.65], [6, 5, 0.85], [6, 7, 1.05]]; for (const [c, r, t] of B) if (u < t) K.objet(BIDON, c, r); if (u < 0.45) { K.pastille(2.6, 5, va(u, 0, 0.45)); K.fil([2.6, 5], [4, 5]); K.fil([4, 5], [6, 5]); K.fil([6, 5], [6, 7]); } K.mousse(2, 5, 0.45, 1); K.mousse(4, 5, 0.65, 2); K.mousse(6, 5, 0.85, 2); K.mousse(6, 7, 1.05, 2); if (u > 1.1) K.mot("× 3", 5, 5.9, 26); }, { vue: 3.9 }),
      carte("Reliez vos pastilles", "Le fil de lumière les unit : le multiplicateur monte.", 2, ["#.....#", ".......", ".......", "......."], 3.4, (K, u) => { const A = 1.45, B = 1.65; if (u < A) K.zone(4, 5); if (u < B && u > 0.35) K.zone(6, 5); if (u > 0.35 && u < A) K.fil([4, 5], [6, 5]); if (u < A) K.pastille(4, 5, va(u, 0, A)); if (u > 0.35 && u < B) K.pastille(6, 5, va(u, 0.35, 2.2)); K.mousse(4, 5, A); K.mousse(6, 5, B); K.pion(6 + 1.1 * va(u, 0.45, 0.8), 5.4 + 1.1 * va(u, 0.45, 0.8), 1, u < 0.8); if (u > B) K.mot("× 1,5", 5, 4.2, 24); }, { vue: 3.6 }),
    ],
    [
      carte("Moussez deux fois", "La glace se fêle, puis cède et libère le flacon.", 3, ["#.....#", ".......", ".......", "......."], 4, (K, u) => { const a = 0.15, b = 1.9, n = u < a ? 0 : u < b + 0.1 ? 1 : 2; if (n < 2) K.objet(GLACE, 5, 5, n ? 1 : 2); else K.trouve(1, 5, 5); if (u < a) K.pastille(3, 5, 1); if (u > 0.95 && u < b) K.pastille(3, 5, va(u, 0.95, b)); K.mousse(3, 5, a, 1); K.mousse(3, 5, b, 1); K.points(5, 5, n, 42); K.pion(7, 6, 3, false); }),
      carte("Lancez sur la glace", "Pastille et bonhomme glissent jusqu'à l'obstacle.", 3, ["#.....#", ".*****#", ".......", "......."], 3, (K, u) => { const x = 3.8 + 3.2 * va(u, 0.35, 1.75); K.pion(2.8, 5, 1, false); if (u < 2.4) { const g = K.ctx; if (u > 0.35 && u < 1.75) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineCap = "round"; for (const d of [-5, 1, 7]) { g.beginPath(); g.moveTo(K.X(x, 5) - 18, K.Y(5) + d); g.lineTo(K.X(x, 5) - 38, K.Y(5) + d); g.stroke(); } K.fleche(K.X(x, 5) + 16, K.Y(5) - 22, K.X(x, 5) + 34, K.Y(5) - 22); } K.pastille(x, 5, va(u, 0, 2.4)); } K.mousse(7, 5, 2.4, 1); }),
    ],
    [
      carte("Moussez les germes", "Un vert : une mousse. Un violet à coque : deux.", 4, ["#.....#", ".......", ".......", "......."], 4, (K, u) => { const a = 0.6, b = 2.4; if (u < a + 0.1) K.germe("rond", 3, 5, 1); if (u < b + 0.1) K.germe("spore", 7, 5, 3, u > a + 0.15); if (u < a) K.pastille(5, 5, va(u, 0, a)); if (u > 1.5 && u < b) K.pastille(5, 5, va(u, 1.5, b)); K.mousse(5, 5, a, 1); K.mousse(5, 5, b, 1); K.points(7, 5, u < a + 0.1 ? 0 : u < b + 0.1 ? 1 : 2, 40); if (u > a + 0.15) K.marque(3, 5, true, 12); }),
      carte("Prenez le passe-plat", "On ressort chez son jumeau. La mousse aussi.", 4, [".A.#.A.", "...#...", "...#...", "......."], 3, (K, u) => { const g = K.ctx, a = u < 0.95; g.strokeStyle = "#1C0A56"; g.lineWidth = 7; g.lineCap = "round"; const arc = () => { g.beginPath(); g.moveTo(K.X(3, 4) + 8, K.Y(4) - 42); g.quadraticCurveTo(180, K.Y(4) - 74, K.X(7, 4) - 8, K.Y(4) - 42); g.stroke(); }; arc(); g.strokeStyle = "#5FE0C8"; g.lineWidth = 3.6; g.setLineDash([7, 6]); g.lineDashOffset = -u * 40; arc(); g.setLineDash([]); if (a) K.pion(3, 5.3 - 1.2 * va(u, 0, 0.85), 0, true); else K.pion(7, 4.1 + 1.1 * va(u, 0.95, 2.1), 2, u < 2.1); }, { vue: 2.35 }),
    ],
    [
      carte("Arrêtez les rouges", "Posez à côté du tapis. Épargnez les colis verts.", 5, ["......#", "=======", ".......", "......."], 3.4, (K, u) => { const x = 2 + 2.05 * va(u, 0, 1) + Math.max(0, u - 1) * 1.2, t0 = 0.95; K.colis(true, x + 2.2, 5); if (u < t0 + 0.12) K.colis(false, x, 5); if (u < t0) { K.zone(4, 6, 1); K.pastille(4, 6, va(u, 0, t0)); } K.mousse(4, 6, t0, 1); K.pion(6.7, 6.4, 3, false); if (u > t0 + 0.12) K.marque(4, 5, true, 34); }),
      carte("Méfiez-vous du bleu", "Il avale la pastille et l'emporte : gardez vos distances.", 5, ["#.....#", ".......", ".......", "......."], 3.6, (K, u) => { const x = u < 0.8 ? 6.6 - 1.6 * va(u, 0, 0.8) : 5 - 2.2 * va(u, 0.9, 2.2), t0 = 2.5; if (u < 0.8) K.pastille(5, 5, 0.3); if (u < t0) { K.germe("gourmand", x, 5, 3); if (u >= 0.8) K.pastille(x, 5, 0.6, 30); K.fleche(K.X(x, 5) - 18, K.Y(5) - 10, K.X(x, 5) - 36, K.Y(5) - 10, "#A8E4FF"); } K.mousse(3, 5, t0, 1); K.pion(7, 6.4, 3, false); }),
    ],
    [
      carte("Rallumez les lampes", "La mousse atteint la lampe : elle s'allume.", 6, ["#.....#", ".......", ".......", "......."], 3.2, (K, u) => { const t0 = 0.7, on = u > t0 + 0.12; K.objet(LAMPE, 6, 5, on ? 1 : 0); if (u < t0) K.pastille(4, 5, va(u, 0, t0)); K.pion(3, 6.3, 1, false); K.nuit([[3, 6.3, 34, 0.9], [4, 5, u < t0 ? 26 : 46 * Math.max(0, 1.4 - u + t0) + 1, 0.9], [6, 5, on ? 92 : 14, on ? 1 : 0.5]]); K.mousse(4, 5, t0, 1); if (on) coller(K.ctx, FR.lueur("#FFD98A"), K.X(6, 5), K.Y(5) - 22, 1.1); }),
      carte("Quittez sa ligne", "Aligné, le rouge s'arrête, puis fonce tout droit.", 6, ["#.....#", ".......", ".......", "......."], 3.2, (K, u) => { const g = K.ctx, f = va(u, 1.75, 2.35), x = 2.7 + 5.2 * f, y = 5.4 - 1.1 * va(u, 1.05, 1.55); if (u > 0.45 && u < 2.35) for (let i = 0; i < 5; i++) { const x0 = K.X(3.7 + i, 5.4), y0 = K.Y(5.4); if (3.7 + i < x + 0.4) continue; g.fillStyle = "#E4281E"; g.strokeStyle = "#FFF1DC"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0 + 9, y0); g.lineTo(x0 - 5, y0 - 10); g.lineTo(x0, y0); g.lineTo(x0 - 5, y0 + 10); g.closePath(); g.fill(); g.stroke(); } K.nuit([[2.7 + 2.6 * va(u, 0, 0.1) * 0 + 2.6, y, 60, 0.95], [x, 5.4, 34, 0.85], [6.4, 5.4, 40, 0.55]]); K.pion(5.4, y, u > 1.05 && u < 1.55 ? 0 : 3, u > 1.05 && u < 1.55); K.germe("chasseur", x, 5.4, 1); if (u > 0.45 && u < 1.75) { const x0 = K.X(x, 5.4), y0 = K.Y(5.4) - 38; disque(g, "#FFE34A", x0, y0, 9.4); g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.arc(x0, y0, 9.4, 0, 6.3); g.stroke(); texte(g, "!", x0, y0 + 0.6, 15, N); } if (u > 1.05 && u < 1.55) K.fleche(K.X(6.3, 5), K.Y(5.6), K.X(6.3, 5), K.Y(4.5)); if (u > 2.35) K.marque(5.4, y, true, -26); }),
    ],
    [
      carte("Percez les boîtes", "Deux mousses par boîte, sinon des germes en sortent.", 7, ["#.....#", ".......", ".......", "......."], 4, (K, u) => { const a = 0.15, b = 1.9, n = u < a ? 0 : u < b + 0.1 ? 1 : 2; if (n < 2) K.objet(NID, 5, 5, n ? 1 : 2); if (u < a) K.pastille(3, 5, 1); if (u > 0.95 && u < b) K.pastille(3, 5, va(u, 0.95, b)); K.mousse(3, 5, a, 1); K.mousse(3, 5, b, 1); K.points(5, 5, n, 38); K.pion(7, 6, 3, false); if (u > b + 0.3) K.marque(5, 5, true, 10); }),
      carte("Ne traînez pas", "Un germe oublié se coupe en deux.", 7, ["#.....#", ".......", ".......", "......."], 3, (K, u) => { const d = 1.3 * va(u, 0.8, 1.3), e = u < 0.8 ? 1.25 + 0.12 * Math.sin(u * 14) : 1.05; if (d > 0) { K.germe("rond", 5 - d, 5, 3, false, e); K.germe("rond", 5 + d, 5, 1, false, e); K.mot("2", 5, 4, 24, "#FF9A7A"); } else K.germe("rond", 5, 5, -1, false, e); K.pion(5, 6.4, 0, false); }),
    ],
    [
      carte("Lavez le carrelage", "La mousse nettoie les cases qu'elle couvre.", 8, ["#.....#", ".......", ".......", "......."], 3.2, (K, u) => { const t0 = 0.6; if (u < t0) K.pastille(5, 5, va(u, 0, t0)); K.mousse(5, 5, t0, 2); K.pion(7.2, 6.4, 3, false); }, { net: 0.7, sale: [[5, 5], [3, 5], [4, 5], [6, 5], [7, 5], [5, 4], [5, 3], [5, 6], [5, 7]] }),
      carte("Suivez le caniveau", "Posez dans la rigole : la mousse file jusqu'au mur.", 8, ["#.....#", "ccccccc", ".......", "......."], 3, (K, u) => { const t0 = 0.75; if (u < t0) { K.pastille(4, 5, va(u, 0, t0)); } K.mousse(4, 5, t0, 1); K.pion(6, 6.4, 0, false); K.fleche(K.X(5, 5) + 6, K.Y(5) - 26, K.X(7, 5) + 8, K.Y(5) - 26, "#A8F4FF"); }, { net: 0.85, sale: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [4, 4], [4, 6]] }),
    ],
    [
      carte("Moussez le gros germe", "Chaque mousse compte une touche : reliez-les.", 9, [".......", ".......", ".......", "......."], 3.4, (K, u) => { const t0 = 0.85, mal = u > t0 && u < t0 + 0.6; peindrePatron(K.ctx, { x: 4.3, y: 5, pv: u > t0 ? 6 : 8, max: 10, mal: mal ? 0.3 : 0, crache: 3 }, [7, 6], 0, u); if (u < t0) { K.pastille(4, 7, va(u, 0, t0)); K.pastille(6, 7, va(u, 0, t0)); K.fil([4, 7], [6, 7]); } K.mousse(4, 7, t0, 2); K.mousse(6, 7, t0 + 0.12, 1); K.pion(7.6, 5.4, 3, false); if (u > t0 + 0.15) K.mot("2", 6.3, 4.6, 26); }, { vue: 3.75 }),
      carte("Quittez les ombres", "Une spore tombe là où l'ombre grandit.", 9, ["#.....#", ".......", ".......", "......."], 3, (K, u) => { const g = K.ctx, t0 = 1.5, v = va(u, 0, t0), x0 = K.X(4, 5), y0 = K.Y(5); if (u < t0) { ombreR(g, x0, y0, 7 + 11 * v, 4 + 6.4 * v, 0.6); g.strokeStyle = "#FF5A8C"; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x0, y0, 19, 12, 0, 0, 6.3); g.stroke(); } else { g.globalAlpha = 1 - va(u, 2.2, 2.9); disque(g, "#A2519C", x0, y0, 17, 9); disque(g, "#E86FB0", x0 - 3, y0 - 1, 8, 4); g.globalAlpha = 1; } const m = va(u, 0.35, 1.05); K.pion(4 + 2.4 * m, 5, 1, m > 0 && m < 1); if (u < t0) { const y = y0 - 8 - 62 * (1 - v * v); disque(g, "#5C1E5E", x0, y, 10); disque(g, halo(g, x0 - 3, y - 3, 11, ["#FFC4E8", "#C7509E", "#7A2A70"]), x0, y, 8.6); } if (m >= 1) K.marque(6.4, 6.2, true, 6); }),
    ],
  ];
  const regles = n => n < CARTES.length ? CARTES[n] : [CARTES[plan(n).base][0]];

  PharmacoArcadeNiveaux.pastilles = {
    stats: [{ cle: "cartons", nom: "Cartons dissous" }, { cle: "germes", nom: "Germes neutralisés" }, { cle: "chaines", nom: "Réactions en chaîne" }, { cle: "reaction", nom: "Plus longue réaction", max: 1 }, { cle: "intactes", nom: "Salles en tenue impeccable" }, { cle: "patrons", nom: "Gros germes vaincus" }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles,
    jouer,
    _coeur: coeur,
  };
})();
