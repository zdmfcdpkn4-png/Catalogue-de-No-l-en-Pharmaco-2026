/* La dose de vol : la borne de saut à ski de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Quatre temps, un seul doigt : toucher quand le vent est bon (le sauteur s'élance), garder le doigt posé (il reste accroupi), le lever au nez du
   tremplin (l'impulsion), glisser en vol pour garder la bulle au centre de l'éprouvette, puis toucher à la réception (le télémark).
   Avant chaque saut, le joueur choisit sa barre de départ : basse, moyenne ou haute. Plus haut : plus vite, plus loin, plus secoué.
   Le cœur (tremplins, vol, vent, jury, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/sautski-etalon.js).
   L'image est une vraie perspective : le tremplin, la piste et les arbres sont placés en mètres, et la caméra tourne autour du sauteur. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, PI = Math.PI, RAD = PI / 180;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), virgule = (v, n) => v.toFixed(n === undefined ? (v % 1 ? 1 : 0) : n).replace(".", ","), rang = n => n === 1 ? "1er" : n + "e";

  /* ================= Le cœur ================= */
  // fen, nul : demi-fenêtres (s) du geste parfait et du geste sans effet ; leve : à partir de combien de secondes avant le nez un doigt levé vaut impulsion ;
  // kp, kt : portance et traînée, bien et mal équilibré ; ku : vitesse que le doigt donne à la bulle ; ki : pente naturelle du déséquilibre.
  const REG = {
    g: 9.81, fen: 0.06, nul: 0.3, leve: 0.9, impulsion: 2.5, kp: [0.0026, 0.0046], kt: [0.0072, 0.005], porte: 0.085, nez: 10.5, frotte: 0.03, air: [0.0095, 0.0016],
    ku: 2.3, ki: 0.45, tau: 0.13, zone: 0.17, approche: 1.1, avance: 0.05, retard: 0.13, choix: 9, vent: 8, barres: [0.9, 1, 1.11], secoue: [0.72, 1, 1.3], geste: [1.12, 1, 0.86],
    recep: 2, jury: 2.6, rival: 0.8,
  };
  // Les adversaires : du matériel de préparatoire, chacun sa couleur, son casque et sa régularité (irr).
  const RIVAUX = [
    { nom: "Tonton Mortier", court: "Mortier", a: "#8A7F9E", b: "#D9D3E6", casque: "pilon", irr: 0.05 }, { nom: "Dame Burette", court: "Burette", a: "#2F9FC9", b: "#D9F3FF", casque: "goutte", irr: 0.09 },
    { nom: "Micro-Pipette", court: "Pipette", a: "#3E9B76", b: "#D7F5E3", casque: "poire", irr: 0.15 }, { nom: "Gros Bécher", court: "Bécher", a: "#D8402B", b: "#FFD9CF", casque: "bec", irr: 0.2 }, { nom: "La Compresse", court: "Compresse", a: "#F4F1FA", b: "#D8402B", casque: "croix", irr: 0.12 },
  ];
  // Les coéquipiers du concours par équipes : leur façon de voler change les réglages.
  const EQUIPE = [
    { nom: "Le léger", dit: "plane bien, mais se fait secouer", a: O, p: 1.07, r: 1.25, i: 1 }, { nom: "Le costaud", dit: "grosse impulsion, vole court", a: "#7A5CD0", p: 0.95, r: 0.8, i: 1.35 },
    { nom: "Le régulier", dit: "ni surprise, ni caprice", a: "#3E9B76", p: 1, r: 1, i: 1 }, { nom: "Le finisseur", dit: "vole loin, saute à l'heure juste", a: "#C98A12", p: 1.09, r: 1.05, i: 1.1 },
  ];
  // Les tremplins. K : point de construction (m) ; hs : taille du tremplin ; v : vitesse au nez, barre moyenne (m/s) ; lent : cadence du vol à l'écran ; droit : pente de l'élan (degrés).
  const TREMPLINS = {
    ecole: { K: 45, hs: 54, v: 18.3, lent: 0.7, vite: 1, porte: 1, droit: 31 }, normal: { K: 90, hs: 108, v: 25.3, lent: 0.8, vite: 1.1, porte: 1.08, droit: 33 }, grand: { K: 120, hs: 144, v: 29, lent: 0.86, vite: 1.25, porte: 1.05, droit: 34 }, geant: { K: 200, hs: 238, v: 36.4, lent: 0.95, vite: 1.6, porte: 1.05, droit: 35 },
  };
  const NIVEAUX = [
    { titre: "Le tremplin d'école", court: "le tremplin d'école", lieu: "ecole", tr: "ecole", nb: 4, vent: [0.2, 1.1, 5], raf: [0.2, 0.42], obj: 356, max: 690 },
    { titre: "Le tremplin normal", court: "le tremplin normal", lieu: "sapins", tr: "normal", nb: 3, vent: [0, 1.6, 4.6], raf: [0.5, 0.75], obj: 235, max: 500, nouveau: "Deux fois plus grand, et des rafales à rattraper" },
    { titre: "La cible au mètre près", court: "la cible", lieu: "champs", tr: "normal", nb: 4, jeu: "cible", vent: [0, 1.4, 4.4], raf: [0.45, 0.8], obj: 298, max: 505, nouveau: "Posez-vous sur la bande : ni trop court, ni trop long" },
    { titre: "Grand tremplin sous la neige", court: "la nuit de neige", lieu: "nuit", tr: "grand", nb: 3, jeu: "fanion", vent: [-0.2, 1.8, 4.2], raf: [0.6, 0.95], obj: 298, max: 480, nouveau: "Plus de cadran : lisez le vent à la manche à air" },
    { titre: "Le concours par équipes", court: "les équipes", lieu: "stade", tr: "normal", nb: 4, jeu: "equipe", k: 2, vent: [0, 1.7, 4], raf: [0.6, 1], obj: 488, max: 665, nouveau: "Quatre équipiers, quatre façons de voler" },
    { titre: "La crête au vent tournant", court: "la crête", lieu: "crete", tr: "grand", nb: 3, jeu: "tournant", vent: [-0.2, 2.2, 3.2], raf: [1.05, 1.15], obj: 320, max: 470, nouveau: "Les rafales s'enchaînent et changent de sens" },
    { titre: "Les duels à élimination", court: "les duels", lieu: "duel", tr: "normal", nb: 3, jeu: "duel", vent: [0, 1.8, 3.8], raf: [0.7, 1.1], obj: 119, max: 152, nouveau: "Un rival saute, vous répondez : deux duels à gagner" },
    { titre: "Le vol à ski géant", court: "le vol géant", lieu: "geant", tr: "geant", nb: 3, vent: [0, 2, 3.8], raf: [0.8, 1.2], obj: 272, max: 450, nouveau: "Deux cents mètres de vol, huit secondes en l'air" },
    { titre: "La dose croissante au couchant", court: "la dose croissante", lieu: "couchant", tr: "grand", nb: 5, jeu: "monte", vent: [0, 1.9, 3.8], raf: [0.75, 1.15], obj: 590, max: 960, nouveau: "Chaque saut plus long que le précédent vaut plus" },
    { titre: "Le tremplin-éprouvette", court: "l'éprouvette géante", lieu: "tube", tr: "grand", nb: 3, jeu: "vapeur", vent: [0, 1.9, 3.8], raf: [0.55, 1.05], obj: 300, max: 495, nouveau: "Suivez le repère : la vapeur vous porte plus loin" },
    { titre: "Le brouillard du matin", court: "le brouillard", lieu: "brume", tr: "normal", nb: 4, jeu: "brume", vent: [0, 1.9, 3.6], raf: [0.75, 1.15], obj: 400, max: 610, nouveau: "Les repères s'effacent avant le geste : comptez" },
    { titre: "La tournée des quatre tremplins", court: "la tournée", lieu: "finale", tr: "ecole", trs: ["ecole", "normal", "grand", "geant"], nb: 4, jeu: "tournee", k: 1, vent: [0, 1.9, 3.6], raf: [0.8, 1.15], obj: 430, max: 600, nouveau: "Quatre tremplins, cinq rivaux, une seule place" },
  ];
  const SUITE = [5, 7, 6, 8, 9, 10, 4, 11];   // au-delà des niveaux dessinés, la tournée reprend, plus relevée à chaque fois
  const DUR = { raf: 0.02, haut: 0.04, fen: 0.985, suite: 1.03 };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], c = NIVEAUX[i], t = Object.assign({}, c), sup = Math.max(0, n - M + 1);
    t.n = n; t.i = i; t.dur = Math.min(1.9, 1 + DUR.raf * n + DUR.haut * Math.max(0, n - 8)); t.fen = [1.5, 1.25, 1.1][n] || Math.max(0.72, Math.pow(DUR.fen, n - 3));
    if (sup) { t.titre = "Reprise " + sup + " : " + c.court; const q = Math.min(1.4, 1.04 * Math.pow(DUR.suite, sup)); t.obj = t.jeu === "duel" ? Math.min(126, c.obj * q) : Math.round(c.obj * q); if (t.jeu !== "duel") t.max = Math.max(t.max, t.obj * 1.4); delete t.nouveau; if (sup % 3 === 1) t.nouveau = "La tournée reprend, plus relevée : " + c.court; }
    t.objectif = t.jeu === "duel" ? "Gagner deux duels sur trois" : t.jeu === "tournee" ? "Gagner la tournée, en quatre sauts" : t.jeu === "equipe" ? "Finir dans les deux premières équipes, en " + t.nb + " sauts" : t.jeu === "cible" ? "Réunir " + t.obj + " points sur " + t.nb + " cibles" : "Réunir " + t.obj + " points en " + t.nb + " sauts";
    return t;
  }
  const melange = g => () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };

  /* --- Le terrain d'un tremplin : l'élan (z < 0), le nez en z = 0, puis la piste de réception. y monte, z avance. --- */
  const COLLINES = {};
  function colline(cle) {
    if (COLLINES[cle]) return COLLINES[cle];
    const t = TREMPLINS[cle], K = t.K, n = K * 0.9, dz = 0.5, Y0 = [], A0 = [], D0 = [], c = { cle, K, hs: t.hs, lent: t.lent, v: t.v, porte: t.porte, vite: t.vite, n, fin: n * 2.7 };
    // La pente de la piste : un dos-d'âne sous le nez, le mur, puis la courbe qui ramène au plat.
    const angle = z => { const u = z / n; return (u < 0.45 ? mel(10, 34, doux(u / 0.45)) : u < 1.1 ? 34 : u < 1.8 ? mel(34, -2, doux((u - 1.1) / 0.7)) : u < 2 ? mel(-2, 0, (u - 1.8) / 0.2) : 0) * RAD; };
    let y = -borne(K * 0.024, 1.2, 4), d = 0; for (let i = 0; i * dz <= c.fin + 60; i++) { const a = angle(i * dz + dz / 2); Y0.push(y); A0.push(angle(i * dz)); D0.push(d); y -= Math.tan(a) * dz; d += dz / Math.cos(a); }
    const lire = (T, z) => { const u = borne(z / dz, 0, T.length - 1.001), i = Math.floor(u); return mel(T[i], T[i + 1], u - i); };
    c.sol = z => lire(Y0, z); c.pente = z => lire(A0, z); c.dist = z => lire(D0, z); c.zDe = m => { let a = 0, b = c.fin; for (let i = 0; i < 30; i++) { const q = (a + b) / 2; if (c.dist(q) < m) a = q; else b = q; } return (a + b) / 2; };
    // L'élan, mesuré en mètres de piste avant le nez : une table à 10,5 degrés, une courbe, puis la pente droite.
    const plat = 5 + K * 0.012, courbe = K * 0.32, ang = q => mel(REG.nez, t.droit, doux((q - plat) / courbe)) * RAD, ds = 0.5, EZ = [0], EY = [0]; for (let i = 0; i < 700; i++) { const a = ang(i * ds + ds / 2); EZ.push(EZ[i] - Math.cos(a) * ds); EY.push(EY[i] + Math.sin(a) * ds); }
    const lireE = (T, q) => { if (q < 0) return T === EZ ? -q * Math.cos(REG.nez * RAD) : q * Math.sin(REG.nez * RAD); const u = Math.min(q / ds, 699), i = Math.floor(u); return mel(T[i], T[i + 1], u - i); };
    c.elan = q => ({ z: lireE(EZ, q), y: lireE(EY, q), a: ang(q) });
    const auNez = L => { let q = L, v = 3; while (q > 0) { v += (REG.g * Math.sin(ang(q)) - REG.frotte * REG.g - REG.air[1] * v * v) / 60; q -= v / 60; } return v; };
    let a = 15, b = 320; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (auNez(m) < t.v) a = m; else b = m; }
    c.barres = REG.barres.map(k => a * k); c.vitesses = c.barres.map(L => Math.round(auNez(L) * 3.6)); c.haut = c.barres[2] + 6;
    return COLLINES[cle] = c;
  }

  /* --- Un vol --- */
  function volPas(v, dt) {
    const rx = v.vz, V2 = rx * rx + v.vy * v.vy, V1 = Math.sqrt(V2), E = v.E, kp = mel(REG.kp[0], REG.kp[1], E) * v.p * v.k * (1 + REG.porte * v.w), kt = mel(REG.kt[0], REG.kt[1], E);
    v.vz += (-kt * V1 * rx - kp * V1 * v.vy) * dt; v.vy += (-REG.g - kt * V1 * v.vy + kp * V1 * rx) * dt; v.z += v.vz * dt; v.y += v.vy * dt;
  }
  // Où et quand le sauteur touche, s'il garde sa position : sert au repère, au jury et aux adversaires.
  function prevoir(v, col, lent, E) { const c = { z: v.z, y: v.y, vz: v.vz, vy: v.vy, w: v.w, p: v.p, k: v.k, E: E === undefined ? v.E : E }; let t = 0; const dt = 1 / 60; while (c.y > col.sol(c.z) && t < 14 && c.z < col.fin) { volPas(c, dt); t += dt; } return { t: t / lent, d: col.dist(c.z), z: c.z }; }
  const lancer = (vit, q, w, p, k) => { const a = -REG.nez * RAD, n = 0.3 + REG.impulsion * q; return { z: 0, y: 0.05, vz: vit * Math.cos(a) - n * Math.sin(a), vy: vit * Math.sin(a) + n * Math.cos(a), w, p: p || 1, k: k || 1, E: 0.55 }; };

  function creer(n, graine) {
    const T = tour(n), al = melange(Math.floor(graine || 1)), s = {
      n, T, al, t: 0, acc: 0, tp: 0, phase: "choix", i: 0, col: null, sel: 1, barre: 1, tenu: false, u: 0, total: 0, dernier: null, sauts: [], el: null, vol: null, cible: 0, but: 0, serie: 0, gagnes: 0, perdus: 0, marge: 0, evt: [], fini: false, reussi: false, place: 0,
      stats: { metres: 0, record: 0, telemarks: 0, impulsions: 0, audela: 0, duels: 0 },
    };
    if (T.k) {
      // Les adversaires : leurs totaux s'étagent autour de celui qu'il faut dépasser ; chaque saut s'écarte un peu de leur moyenne.
      const eq = T.jeu === "equipe", L = eq ? [{ nom: "Les Mortiers", court: "Mortiers", a: "#8A7F9E", b: "#D9D3E6", irr: 0.05 }, { nom: "Les Burettes", court: "Burettes", a: "#2F9FC9", b: "#D9F3FF", irr: 0.1 }, { nom: "Les Compresses", court: "Compresses", a: "#F4F1FA", b: "#D8402B", irr: 0.08 }] : RIVAUX, dep = Math.floor(al() * L.length);
      s.riv = L.map((_, i) => { const r = L[(dep + i * 2) % L.length], but = T.obj * (i < T.k - 1 ? 1 + 0.05 * (T.k - 1 - i) : 1 - 0.05 * (i - T.k + 1)) * (i === T.k - 1 ? 1 : 1 + (al() - 0.5) * 0.02), pts = []; for (let j = 0; j < T.nb; j++) pts.push(1 + (al() - 0.5) * 2 * r.irr); const som = pts.reduce((a, b) => a + b, 0); return Object.assign({ pts: pts.map(x => Math.round(x / som * but * 2) / 2) }, r); });
      s.but = s.riv.map(r => r.pts.reduce((a, b) => a + b, 0)).sort((a, b) => b - a)[T.k - 1];
    } else s.but = T.obj;
    if (T.jeu === "duel") { const d = Math.floor(al() * 5); s.ordre = [0, 1, 2].map(i => RIVAUX[(d + i * 2) % 5]); }
    preparer(s); return s;
  }
  const cumul = (r, j) => r.pts.slice(0, j).reduce((a, b) => a + b, 0), place = (s, j) => s.riv ? 1 + s.riv.filter(r => cumul(r, j) > s.total).length : 0;
  const dire = (s, k, o) => s.evt.push(Object.assign({ k }, o));
  function preparer(s) {
    const T = s.T, al = s.al; s.col = colline(T.trs ? T.trs[s.i % T.trs.length] : T.tr); s.eq = T.jeu === "equipe" ? EQUIPE[s.i % 4] : null; s.tenu = false; s.u = 0; s.el = s.vol = null; s.tp = 0; s.cible = 0;
    if (T.jeu === "cible") { const suite = [0.93, 1.03, 0.86, 1.08, 0.98]; s.cible = Math.round(s.col.K * (suite[s.i % 5] + (al() - 0.5) * 0.05)); }
    const [m, a, p] = T.vent; s.v = { m: m + (al() - 0.5) * 0.4, a, p: p * (0.9 + al() * 0.2), f1: al() * 6.28, f2: al() * 6.28 }; s.phase = "choix";
    if (T.jeu === "duel") {
      // Le rival saute d'abord : sa longueur est tirée autour du niveau demandé, puis son vol est calculé pour s'y poser.
      const r = s.ordre[s.i % 3], pts = T.obj * (0.92 + 0.08 * s.i) * (1 + (al() - 0.5) * 2 * r.irr * 0.5), st = borne(50 + (al() - 0.4) * 6, 45, 57), d = borne(s.col.K + (pts - 60 - st) / coefM(s.col), s.col.K * 0.7, s.col.hs * 1.04); let a = 0, b = 1; const v0 = lancer(s.col.v, 0.8, 0.4, 1, s.col.porte);
      for (let i = 0; i < 16; i++) { const m2 = (a + b) / 2; if (prevoir(v0, s.col, 1, m2).d < d) a = m2; else b = m2; }
      const v = lancer(s.col.v, 0.8, 0.4, 1, s.col.porte); v.E = (a + b) / 2; const f = prevoir(v, s.col, 1).d, dd = Math.round(f * 2) / 2; s.rival = { r, vol: v, d: dd, pts: Math.round((60 + (dd - s.col.K) * coefM(s.col) + st) * 2) / 2, t: 0, pose: -1, z: 0, y: 0 }; s.phase = "rival";
    }
  }
  const coefM = c => borne(180 / c.K, 1.1, 2.6);
  const ventA = (s, t) => { const v = s.v; return v.m + v.a * (0.62 * Math.sin(2 * PI * t / v.p + v.f1) + 0.38 * Math.sin(2 * PI * t / (v.p * 0.47) + v.f2)); };
  function choisir(s, i) { if (s.phase !== "choix") return; s.barre = s.sel = borne(i, 0, 2); s.phase = "vent"; s.tp = 0; s.tenu = false; dire(s, "choisi"); }
  function partir(s, tenu) { const w = ventA(s, s.tp); s.el = { q: s.col.barres[s.barre], v: tenu ? 3 : 1.5, w, piste: 0.8 + s.al() * 0.46,  casse: 0, leve: null, tenuT: 0, debout: tenu ? 0 : 1 }; s.phase = "elan"; s.tp = 0; s.tenu = tenu; dire(s, "parti", { w, tenu }); }
  const facteur = s => s.T.fen * REG.geste[s.barre], qual = (s, e) => { e = Math.abs(e); const k = facteur(s), f = REG.fen * k, z = REG.nul * mel(1, k, 0.5); return e <= f ? 1 : e >= z ? 0 : Math.pow(1 - (e - f) / (z - f), 1.25); };
  const resteElan = s => { const e = s.el; return e.q / Math.max(4, e.v + 0.5) / s.col.vite / e.piste; };
  function envol(s) {
    const e = s.el, T = s.T, eq = s.eq, w = e.w; s.vol = Object.assign(lancer(e.v, 0, w, eq ? eq.p : 1, s.col.porte), { t: 0, a: (s.al() < 0.5 ? -1 : 1) * (0.22 + 0.12 * s.al()), va: 0, imp: -1, eImp: null, raf: [], ir: 0, err: 0, nerr: 0, hors: 0, perdu: false, appr: -1, tc: 0, prevu: 0, cx: 0, touche: null, cols: [], prises: 0, x: 0 });
    const v = s.vol, tf = prevoir(v, s.col, s.col.lent).t, gros = REG.secoue[s.barre] * T.dur * (eq ? eq.r : 1); v.tf = tf;
    // Le programme des rafales : toujours annoncées, jamais dans l'approche du sol. En vent tournant, elles alternent.
    let t = 0.75 + s.al() * 0.35, sens = s.al() < 0.5 ? -1 : 1; const [f, k] = T.raf; while (f > 0 && t < tf - 1.45) { v.raf.push({ t, d: 0.55 + s.al() * 0.35, f: sens * k * (0.75 + s.al() * 0.5) * gros * (T.jeu === "tournant" ? 1.05 : 1) }); sens = T.jeu === "tournant" ? -sens : s.al() < 0.6 ? -sens : sens; t += (1 / f) * (0.85 + s.al() * 0.45); }
    // Les colonnes de vapeur : le repère de l'éprouvette se déplace, et qui le suit prend de la hauteur.
    if (T.jeu === "vapeur") for (let i = 0; i < 3; i++) v.cols.push({ t: 1.15 + i * Math.max(0.9, (tf - 2.2) / 2.6), c: (i % 2 ? -1 : 1) * (s.al() < 0.5 ? 1 : -1) * (0.36 + s.al() * 0.12), pris: 0 }); if (v.cols.length) { const q = { z: 0, y: v.y, vz: v.vz, vy: v.vy + 1.2, w, p: v.p, k: v.k, E: 0.85 }; let j = 0; for (let t2 = 0; j < 3 && t2 < 9; t2 += 1 / 60) { volPas(q, s.col.lent / 60); while (j < 3 && t2 >= v.cols[j].t) { v.cols[j].z = q.z; v.cols[j].y = q.y; j++; } } }
    s.phase = "vol"; s.tp = 0; s.u = 0; if (e.leve !== null) impulser(s, e.leve, e.casse); dire(s, "nez");
  }
  function impulser(s, err, casse) { const v = s.vol, q = qual(s, err) * Math.max(0, 1 - 0.45 * casse) * (s.el.tenuT > 0.5 ? 1 : 0), n = REG.impulsion * q * (s.eq ? s.eq.i : 1), a = -REG.nez * RAD; v.imp = q; v.eImp = err; v.vz -= n * Math.sin(a); v.vy += n * Math.cos(a); v.va += borne(-err * 2.2, -0.5, 0.5) + (v.a < 0 ? -1 : 1) * 0.25 * (1 - q); if (q >= 0.999) s.stats.impulsions++; dire(s, "impulsion", { q, e: err }); }
  function appui(s) {
    if (s.fini || s.tenu) return; const ph = s.phase; s.tenu = true;
    if (ph === "vent") { if (s.tp > 0.45) partir(s, true); else s.tenu = false; return; }
    if (ph === "vol" && s.vol.appr >= 0 && !s.vol.touche && !s.vol.perdu) toucher(s, s.vol.t - (s.vol.tc - REG.avance));
    else if (ph === "recep" && !s.vol.juge && !s.vol.touche && !s.vol.perdu) toucher(s, s.tp + REG.avance);
  }
  function toucher(s, e) { const q = qual(s, e) * (s.vol.prevu > s.col.hs ? Math.max(0.35, 1 - 5 * (s.vol.prevu - s.col.hs) / s.col.hs) : 1); s.vol.touche = { q, e }; dire(s, "touche", { q, e }); }
  function relache(s) {
    if (!s.tenu) return; s.tenu = false; s.u = 0; const e = s.el;
    if (s.phase === "elan" && e.leve === null) { const r = resteElan(s); if (r <= REG.leve) e.leve = -(r - REG.avance); else { e.casse++; dire(s, "casse"); } }
    else if (s.phase === "vol" && s.vol.imp < 0) impulser(s, s.vol.t + REG.avance, e.casse);
  }
  // Le doigt glisse : u entre -1 (vers l'arrière) et 1 (vers l'avant).
  const glisser = (s, u) => { if (s.phase === "vol") s.u = borne(u, -1, 1); };
  const rafale = (v, t) => { let f = 0; for (const r of v.raf) if (t >= r.t && t < r.t + r.d) f += r.f * Math.sin(PI * (t - r.t) / r.d); return f; };
  function juger(s) {
    const v = s.vol, col = s.col, T = s.T, d = Math.round(col.dist(v.z0) * 2) / 2, err = v.nerr ? v.err / v.nerr : 1, over = (d - col.hs) / col.hs, tq = v.touche ? v.touche.q : 0; v.juge = true;
    const chute = v.perdu || Math.abs(v.a - v.cx) > 0.85 || over > 0.03 && tq < 0.4, tele = !chute && tq >= 0.25, r = chute ? "chute" : tele ? "telemark" : v.touche ? "bancal" : "deuxpieds";
    const st = 20 - 5.5 * borne((err - 0.1) / 0.55, 0, 1) - (chute ? 9 : tele ? 4 * (1 - tq) : r === "deuxpieds" ? 5.5 : 6.5) - 3 * (1 - Math.min(1, v.imp * 2));
    const notes = [0, 1, 2, 3, 4].map(() => borne(Math.round((st + (s.al() - 0.5) * 1.1) * 2) / 2, 0, 20)), tri = notes.slice().sort((a, b) => a - b), style = tri[1] + tri[2] + tri[3]; let long, pts, mult = 1;
    if (T.jeu === "cible") { const ec = Math.abs(d - s.cible); long = Math.round(100 * Math.pow(borne(1 - ec / (col.K * 0.26), 0, 1), 1.5)); pts = (long + Math.round(style / 2)) * (chute ? 0.4 : 1); }
    else { long = Math.max(0, Math.round((60 + (d - col.K) * coefM(col)) * 2) / 2); pts = (long + style) * (chute ? 0.5 : 1); }
    if (T.jeu === "monte") { const av = s.sauts.length ? s.sauts[s.sauts.length - 1].d : 0; s.serie = chute ? 0 : !s.sauts.length || d > av ? s.serie + 1 : 1; mult = chute ? 1 : 1 + 0.2 * (s.serie - 1); pts *= mult; }
    pts = Math.round(pts * 2) / 2; s.total += pts; const S = s.stats; S.metres += Math.round(d); S.record = Math.max(S.record, Math.floor(d)); if (tele && tq >= 0.7) S.telemarks++; if (d >= col.K && !chute) S.audela++;
    s.dernier = { d, long, style, notes, pts, r, q: tq, err, mult, imp: v.imp, over, z: v.z0, ecart: s.cible ? d - s.cible : 0 }; s.sauts.push(s.dernier);
    if (T.jeu === "duel") { const g = pts > s.rival.pts; s.dernier.gagne = g; s.marge += pts - s.rival.pts; if (g) { s.gagnes++; S.duels++; } else s.perdus++; }
    dire(s, "pose", s.dernier);
  }
  function petit(s, dt) {
    s.t += dt; s.tp += dt; const lent = s.col.lent;
    if (s.phase === "rival") {
      const q = s.rival, v = q.vol; q.t += dt; if (q.t < REG.rival) return;
      if (q.pose < 0) { volPas(v, dt * lent * 1.25); if (v.y <= s.col.sol(v.z)) { q.pose = q.t; q.vz = v.vz; dire(s, "rivalpose", q); } } else { v.z += q.vz * dt * lent * Math.max(0.2, 1 - (q.t - q.pose) * 0.4); v.y = s.col.sol(v.z); if (q.t > q.pose + 1.8) { s.phase = "choix"; s.tp = 0; } }
    } else if (s.phase === "choix") { if (s.tp >= REG.choix) choisir(s, s.sel); }
    else if (s.phase === "vent") { if (s.tp >= REG.vent) { dire(s, "pousse"); partir(s, false); } }
    else if (s.phase === "elan") {
      const e = s.el, dv = dt * s.col.vite * e.piste, a = s.col.elan(e.q).a, bas = s.tenu || e.leve !== null; if (s.tenu) e.tenuT += dt; e.debout += ((bas ? 0 : 1) - e.debout) * Math.min(1, dt * 7);
      e.v += (REG.g * Math.sin(a) - REG.frotte * REG.g - mel(REG.air[1], REG.air[0], e.debout) * e.v * e.v) * dv; e.q -= e.v * dv; if (e.q <= 0) envol(s);
    } else if (s.phase === "vol") {
      const v = s.vol; v.t += dt; if (v.imp < 0 && v.t > REG.nul) { v.imp = 0; v.va -= 0.5; dire(s, "impulsion", { q: 0, e: 1, oubli: 1 }); }
      let c = 0; for (const o of v.cols) { const u = (v.t - o.t) / 0.42; if (Math.abs(u) < 2) c += o.c * doux(2 - Math.abs(u)); if (!o.vu && v.t >= o.t) { o.vu = 1; if (Math.abs(v.a - o.c) < 0.24) { o.pris = 1; v.prises++; v.vy += 0.9; v.vz += 0.2; dire(s, "vapeur", { ok: 1 }); } else dire(s, "vapeur", { ok: 0 }); } } v.cx = c;
      const sol = v.appr >= 0, but = REG.ku * s.u * (sol ? 0.5 : 1) + (sol ? 0 : rafale(v, v.t)) + (sol ? -1.3 : REG.ki) * (v.a - v.cx) * (sol ? 1 : 0.9); v.va += (but - v.va) * Math.min(1, dt / REG.tau); v.a = borne(v.a + v.va * dt, -1.2, 1.2);
      const e = Math.abs(v.a - v.cx); v.err += Math.min(1, e) * dt; v.nerr += dt; if (!sol) { v.hors = e > 0.98 ? v.hors + dt : Math.max(0, v.hors - dt); if (v.hors > 0.4 && !v.perdu) { v.perdu = true; dire(s, "perdu"); } }
      if (!sol) { const b = v.perdu ? 0 : 1 - 0.95 * Math.pow(borne((e - REG.zone) / 0.8, 0, 1), 0.9); v.E += (b - v.E) * Math.min(1, dt * 5); }
      volPas(v, dt * lent); v.ip = (v.ip || 0) + 1; if (!sol && v.ip % 5 === 0) { const q = prevoir(v, s.col, lent); v.prevu = q.d; v.zp = q.z; if (q.t <= REG.approche) { v.appr = v.t; v.tc = v.t + q.t; dire(s, "approche"); } }
      if (v.y <= s.col.sol(v.z)) { v.y = s.col.sol(v.z); v.z0 = v.z; if (v.appr < 0) { v.appr = v.t; v.tc = v.t; } v.vs = Math.hypot(v.vz, v.vy); s.phase = "recep"; s.tp = 0; if (v.touche) juger(s); }
    } else if (s.phase === "recep") {
      const v = s.vol; if (!v.juge && (v.touche || s.tp > REG.retard)) juger(s); const ch = v.juge && s.dernier.r === "chute", a = s.col.pente(v.z);
      v.vs = Math.max(0, v.vs + (REG.g * Math.sin(a) - (ch ? 13 : 0.02 * v.vs * v.vs + (v.z > s.col.n * 1.5 ? 7 : 1))) * dt * lent); v.z = Math.min(s.col.fin, v.z + v.vs * Math.cos(a) * dt * lent); v.y = s.col.sol(v.z); if (s.tp >= REG.recep) { s.phase = "jury"; s.tp = 0; s.tenu = false; dire(s, "jury"); }
    } else if (s.phase === "jury") { const v = s.vol; v.vs = Math.max(0, v.vs - 9 * dt); v.z += v.vs * dt * lent * 0.8; v.y = s.col.sol(v.z); if (s.tp >= REG.jury) suivant(s); }
  }
  function suivant(s) {
    s.i++; const T = s.T; if (s.i < T.nb && !(T.jeu === "duel" && s.perdus >= 2)) { preparer(s); dire(s, "tour"); return; }
    s.fini = true; s.phase = "fin"; s.place = place(s, T.nb); s.reussi = T.jeu === "duel" ? s.gagnes >= 2 : s.riv ? s.place <= T.k : s.total >= T.obj; dire(s, "fin");
  }
  // Un toucher pendant le jury ou le saut du rival passe à la suite, une fois l'essentiel lu.
  const passer = s => { if (s.phase === "jury" && s.tp > 1.1) { suivant(s); return true; } if (s.phase === "rival" && s.rival.t > 0.6) { s.phase = "choix"; s.tp = 0; return true; } return false; };
  // Pas fixes sur le temps réel : un appareil lent ne ralentit pas le jeu.
  function pas(s, dt) { s.acc += Math.min(0.5, dt); while (s.acc >= PAS && !s.fini) { s.acc -= PAS; petit(s, PAS); } }
  // Le score : la base du niveau quand l'objectif est tout juste atteint, trois fois plus au total exceptionnel.
  function score(s) {
    const c = 1 + s.n / 2, T = s.T; let r;
    if (T.jeu === "duel") r = s.gagnes >= 2 ? 1 + 2 * borne((s.marge + (s.gagnes - 2) * 12) / T.max, 0, 1) : Math.min(0.99, s.gagnes * 0.33 + 0.33 * borne(s.sauts.length ? s.total / (s.sauts.length * T.obj) : 0, 0, 1));
    else r = s.total >= s.but ? 1 + 2 * (s.total - s.but) / Math.max(1, Math.max(T.max, s.but * 1.18) - s.but) : s.total / s.but * 0.99;
    return Math.min(3000 * c, Math.floor(1000 * c * r / 10) * 10);
  }
  // Ce que le jeu attend maintenant ; dans : secondes avant le geste parfait. Sert aux repères, au banc et à l'étalon.
  function attendu(s) {
    if (s.phase === "elan") return s.el.leve === null ? { t: "leve", dans: resteElan(s) - REG.avance } : { t: "rien" };
    if (s.phase === "vol") { const v = s.vol; return v.imp < 0 ? { t: "leve", dans: -REG.avance - v.t } : v.appr >= 0 ? (v.touche || v.perdu ? { t: "rien" } : { t: "touche", dans: v.tc - REG.avance - v.t }) : { t: "glisse", ecart: v.a - v.cx }; }
    if (s.phase === "recep") return s.vol.juge || s.vol.touche ? { t: "recep" } : { t: "touche", dans: -REG.avance - s.tp };
    return { t: s.phase };
  }

  /* ================= Le dessin : outils ================= */
  const ICI = typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const HEX = {}, hex = c => HEX[c] || (HEX[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), enHex = q => "#" + q.map(x => borne(Math.round(x), 0, 255).toString(16).padStart(2, "0")).join(""), rvb = q => "rgb(" + (q[0] | 0) + "," + (q[1] | 0) + "," + (q[2] | 0) + ")";
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], vers = (c, d, k) => enHex(mix(hex(c), hex(d), k)), teinte = (c, k) => vers(c, k < 0 ? "#000000" : "#ffffff", Math.abs(k)), voile = (c, a) => "rgba(" + hex(c).join() + "," + a + ")";
  const lin = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(i / (L.length - 1), c)); return q; };
  const poly = (g, L, c) => { g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } };
  const rond = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } }, ell = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, 6.2832); if (c) { g.fillStyle = c; g.fill(); } };
  const boite = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
  const mots = (g, t, x, y, px, c, al) => { g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillStyle = c; g.fillText(t, x, y); };
  const HALOS = {}, lueur = (g, x, y, r, c, a) => { if (a <= 0.01) return; const h = HALOS[c] || (HALOS[c] = (() => { const t = toile(96, 96), k = t.getContext("2d"), q = k.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, voile(c, 1)); q.addColorStop(0.3, voile(c, 0.4)); q.addColorStop(1, voile(c, 0)); k.fillStyle = q; k.fillRect(0, 0, 96, 96); return t; })()); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.min(1, a); g.drawImage(h, x - r, y - r, 2 * r, 2 * r); g.restore(); };
  // Bruit de valeur en octaves : relief, neige, forêts, nuages.
  function bruit(gr) {
    const h = melange(gr), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = h();
    const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = T[(i & 63) + ((j & 63) << 6)], r = T[(i + 1 & 63) + ((j & 63) << 6)], s = T[(i & 63) + ((j + 1 & 63) << 6)], t = T[(i + 1 & 63) + ((j + 1 & 63) << 6)]; return q + (r - q) * a + (s - q + (q - r - s + t) * a) * b; };
    return (x, y, o) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * v(x, y); t += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return s / t; };
  }

  /* ================= Les lieux ================= */
  // ciel : du zénith à l'horizon ; sol : soleil ou lune [cap, hauteur en degrés, couleur, rayon] ; neige : au soleil, à l'ombre ; mont : roche, neige des monts à l'ombre ; bois : forêt ;
  // brume : couleur du lointain, et distance (m) où elle prend ; amb : teinte du lieu sur ce qui s'y trouve ; pics : hauteur du relief ; flocons : densité ; feu : projecteurs.
  const LIEUX = {
    ecole: { ciel: ["#3F8FDC", "#8CC6F2", "#DDF0FA"], sol: [-58, 21, "#FFF3C4", 15], neige: ["#FFFDF6", "#A9C3EA"], mont: ["#6F7FA6", "#9DB5DE"], bois: "#2F6B57", brume: ["#CFE4F5", 900], pics: 0.8, village: 34, public: 0.5 },
    sapins: { ciel: ["#1767C4", "#4DA2E8", "#C6E6F8"], sol: [-32, 26, "#FFFFFF", 13], neige: ["#FFFFFF", "#93B4E8"], mont: ["#56678F", "#86A5DA"], bois: "#1F5A4C", brume: ["#BBDCF4", 1100], pics: 1.15, village: 16, public: 0.7 },
    champs: { ciel: ["#4F9FD8", "#A6D4EC", "#FCEBC8"], sol: [-70, 15, "#FFE9A8", 17], neige: ["#FFF6E0", "#B3BFE2"], mont: ["#8A83A6", "#B3B5DA"], bois: "#4B7C57", brume: ["#F6E6CC", 800], pics: 0.55, village: 26, public: 0.6, ballons: 1, champs: 1, amb: ["#C98A3C", 0.06] },
    nuit: { ciel: ["#070B2E", "#142059", "#2B3F86"], sol: [-60, 20, "#E8EEFF", 11], neige: ["#D6E4FF", "#3F56A0"], mont: ["#1C2A5C", "#33498E"], bois: "#0D2540", brume: ["#24377A", 420], pics: 1, village: 46, public: 0.8, nuit: 1, feu: "#FFF2C6", flocons: 1, amb: ["#1E2C86", 0.16] },
    stade: { ciel: ["#1B2A78", "#4B5FBF", "#F2A9A0"], sol: null, neige: ["#EDEBFF", "#6B78C4"], mont: ["#3A4586", "#6677BE"], bois: "#1E3B62", brume: ["#A99ACB", 600], pics: 0.9, village: 60, public: 1.5, nuit: 0.5, feu: "#FFF6DA", amb: ["#3A3F9E", 0.1] },
    crete: { ciel: ["#3C4F63", "#6F8796", "#B9C6C6"], sol: [-50, 17, "#F4F3D8", 20], neige: ["#EEF5F4", "#7F9AAE"], mont: ["#3F4C5C", "#7D95A8"], bois: "#2B4A4A", brume: ["#A9BABD", 420], pics: 1.7, village: 0, public: 0.35, orage: 1, flocons: 0.35, amb: ["#35505C", 0.12] },
    duel: { ciel: ["#4A2E7E", "#B4609E", "#FFC4A0"], sol: [-76, 5, "#FFD9B0", 18], neige: ["#FFE9E6", "#8E7CC4"], mont: ["#5A3E7C", "#9A78B8"], bois: "#3C2F62", brume: ["#EBA9B0", 700], pics: 1.1, village: 20, public: 1, amb: ["#7A2E72", 0.12] },
    geant: { ciel: ["#0B4FAE", "#3F97E4", "#D3EFFB"], sol: [-42, 30, "#FFFFFF", 14], neige: ["#FFFFFF", "#86ACE6"], mont: ["#4C6296", "#7FA3DE"], bois: "#245E58", brume: ["#CDE7F8", 1400], pics: 1.9, village: 12, public: 1, nuages: 1 },
    couchant: { ciel: ["#352362", "#C4523E", "#FFC45E"], sol: [-62, 4, "#FFE28A", 26], neige: ["#FFE2C2", "#8E72B4"], mont: ["#5E3558", "#A4627C"], bois: "#3B2A4E", brume: ["#F39A5C", 640], pics: 1, village: 22, public: 0.8, amb: ["#A03C20", 0.16] },
    tube: { ciel: ["#2A1B62", "#7A4BB8", "#F7B7C8"], sol: [-54, 12, "#FFE8D0", 16], neige: ["#F6ECFF", "#8478CC"], mont: ["#4C3E86", "#8878C4"], bois: "#4A4C8E", brume: ["#D9A9D2", 650], pics: 0.5, village: 0, ville: 1, public: 0.9, amb: ["#5A2E9A", 0.12] },
    brume: { ciel: ["#B8C6D4", "#D3DBE2", "#ECEDEA"], sol: [-46, 14, "#FFFBEA", 13], neige: ["#F7F8F6", "#B4C2D2"], mont: ["#A6B4C4", "#C3CFDB"], bois: "#7F98A2", brume: ["#DCE2E6", 95], pics: 0.8, village: 0, public: 0.4, voile: 1, amb: ["#C6D0DA", 0.14] },
    finale: { ciel: ["#080A34", "#1E1C66", "#4A3B96"], sol: [-28, 24, "#FFF7DE", 12], neige: ["#E4E4FF", "#4E55AE"], mont: ["#25235F", "#4C4E9E"], bois: "#171B4C", brume: ["#3B3488", 560], pics: 1.35, village: 70, public: 1.8, nuit: 1, feu: "#FFEFC0", aurore: 1, amb: ["#2A2390", 0.14] },
  };
  // Le lointain : un ruban peint une fois, du cap -122 à +36 degrés, ciel, monts, vallée. F0 : pixels par radian.
  const PAN = {}, CAP0 = -122 * RAD, CAP1 = 36 * RAD, HAUT = 330, BAS = 330;
  function panorama(nom, F0) {
    if (PAN[nom]) return PAN[nom];
    const L = LIEUX[nom], q = F0 / 400, w = Math.ceil((CAP1 - CAP0) * F0), hh = Math.round(HAUT * q), h = hh + Math.round(BAS * q), c = toile(w, h), g = c.getContext("2d"), al = melange(nom.length * 71 + 5), f = bruit(nom.length * 13 + nom.charCodeAt(0));
    g.fillStyle = lin(g, 0, 0, 0, hh, [[0, L.ciel[0]], [0.6, L.ciel[1]], [1, L.ciel[2]]]); g.fillRect(0, 0, w, h);
    const X = cap => (cap * RAD - CAP0) * F0, Y1 = e => hh - Math.tan(e * RAD) * F0;
    if (L.nuit === 1) for (let i = 0; i < 240; i++) rond(g, al() * w, al() * hh * 0.86, (0.4 + al() * 0.9) * q, "rgba(255,255,255," + (0.35 + al() * 0.6) + ")");
    if (L.aurore) { g.save(); g.globalCompositeOperation = "lighter"; for (let k = 0; k < 3; k++) for (let x = 0; x < w; x += 3) { const y = hh * (0.42 + 0.1 * k) + 34 * q * Math.sin(x / (120 * q) + k * 1.7) + 14 * q * Math.sin(x / (41 * q) + k), a = 0.1 + 0.16 * f(x / (60 * q), k * 9, 2), u = 120 * q * (0.6 + 0.7 * f(x / (26 * q), k * 5 + 3, 2)); g.fillStyle = lin(g, 0, y - u, 0, y, ["rgba(90,60,220,0)", (k === 1 ? "rgba(150,90,240," : "rgba(60,230,170,") + a + ")", "rgba(60,230,170,0)"]); g.fillRect(x, y - u, 3, u); } g.restore(); }
    // Les nuages, d'autant plus denses que le lieu est orageux.
    const nu = L.orage ? 1 : L.voile ? 0.5 : L.nuit === 1 ? 0 : 0.55; if (nu) { const nx = Math.ceil(w / 3), ny = Math.ceil(hh / 3), t = toile(nx, ny), k = t.getContext("2d"), D = k.createImageData(nx, ny), cl = mix(hex(L.ciel[2]), [255, 255, 255], L.orage ? 0.1 : 0.55), cs = mix(hex(L.ciel[1]), hex(L.mont[0]), L.orage ? 0.7 : 0.18); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const e = 1 - y / ny, v = f(x * 3 / (150 * q), (y * 3) / (52 * q * (0.5 + e)), 5), d = borne((v - (L.orage ? 0.36 : 0.53)) * (L.orage ? 4 : 5), 0, 1) * nu, lu = borne((f(x * 3 / (150 * q) - 0.1, y * 3 / (52 * q * (0.5 + e)) - 0.16, 4) - v) * 3.4 + 0.5, 0, 1), cc = mix(cl, cs, lu), i = (y * nx + x) * 4; D.data[i] = cc[0]; D.data[i + 1] = cc[1]; D.data[i + 2] = cc[2]; D.data[i + 3] = 235 * d; } k.putImageData(D, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, w, hh); }
    if (L.sol) { const sx = X(L.sol[0]), sy = Y1(L.sol[1]), r = L.sol[3] * q; lueur(g, sx, sy, r * 9, L.sol[2], L.nuit === 1 ? 0.35 : 0.5); lueur(g, sx, sy, r * 3, L.sol[2], 0.7); rond(g, sx, sy, r, L.nuit === 1 ? "#F4F2E2" : L.voile ? "rgba(255,255,246,.75)" : "#FFFFF4"); if (L.nuit === 1) { rond(g, sx - r * 0.3, sy - r * 0.2, r * 0.22, "rgba(150,150,190,.35)"); rond(g, sx + r * 0.35, sy + r * 0.3, r * 0.16, "rgba(150,150,190,.35)"); } }
    if (L.ballons) for (const [cx, e, r, a, b] of [[-88, 15, 15, O, Y], [-22, 12, 9, "#7A5CD0", P], [8, 17, 12, "#3E9B76", C], [-60, 21, 6, "#D8402B", C]]) { const x = X(cx), y = Y1(e), R1 = r * q; for (let i = 0; i < 5; i++) { g.save(); g.beginPath(); g.ellipse(x, y, R1, R1 * 1.12, 0, 0, 6.3); g.clip(); g.fillStyle = i % 2 ? a : b; g.fillRect(x - R1 + i * R1 * 0.4, y - R1 * 1.2, R1 * 0.41, R1 * 2.4); g.restore(); } g.fillStyle = "rgba(38,7,109,.22)"; ell(g, x + R1 * 0.3, y + R1 * 0.2, R1 * 0.7, R1 * 0.9, "rgba(38,7,109,.14)"); boite(g, x - R1 * 0.2, y + R1 * 1.42, R1 * 0.4, R1 * 0.3, 1, "#7A4A22"); }
    // Les monts : trois chaînes, éclairées point par point d'après la pente d'un relief simulé ; plus loin, plus noyées dans l'air.
    const im = g.getImageData(0, 0, w, h), D = im.data, br = hex(L.brume[0]), ro = hex(L.mont[0]), no = hex(L.mont[1]), nl = hex(L.neige[0]), bo = hex(L.bois), ga = L.sol && L.sol[0] < -50 ? 1 : 0.7;
    const CH = [[120, 0.72, 7.2, 0.012], [74, 0.5, 5.2, 0.017], [40, 0.26, 3, 0.026]];
    CH.forEach(([am, bru, pas0, fr], k) => {
      const crete = new Float32Array(w); for (let x = 0; x < w; x++) { const u = x / q * fr * 0.62 + k * 31, r = 1 - Math.abs(2 * f(u, k * 3.3, 5) - 1); crete[x] = hh - (am * (0.25 + 1.05 * r * r) * Math.min(1.7, L.pics) * (k === 2 ? 0.75 : 1)) * q; }
      for (let x = 0; x < w; x++) for (let y = Math.max(0, crete[x] | 0); y < hh + 4; y++) {
        const p = (y - crete[x]) / q, ob = x / q * 0.034 + (y - crete[x]) / q * 0.022 * Math.sin(x / q * 0.021 + k), a = f(ob + k * 9, y / q * 0.05, 5), b = f(ob + k * 9 + 0.16 * ga, y / q * 0.05 - 0.06, 5), pe = x > 2 && x < w - 3 ? (crete[x + 2] - crete[x - 2]) / 5 : 0, l = borne(0.5 + (a - b) * 6.5 + pe * -0.5 * Math.exp(-p / 40), 0, 1), roche = borne((a - 0.5) * 7 + p / (90 * L.pics) - 0.55, 0, 1) * 0.72;
        let c0 = mix(no, nl, l); c0 = mix(c0, mix(ro, nl, l * 0.22), roche); if (k === 2) { const fo = borne((f(x / q * 0.09, y / q * 0.12, 3) - 0.38) * 6 + p * 0.03, 0, 1); c0 = mix(c0, mix(bo, nl, 0.1 + 0.18 * l), fo * 0.85); } c0 = mix(c0, br, Math.min(0.96, bru * (0.62 + 0.38 * p / 90) + (L.voile ? 0.55 : 0))); const i = (y * w + x) * 4, bord = Math.min(1, (y + 1 - crete[x])); D[i] += (c0[0] - D[i]) * bord; D[i + 1] += (c0[1] - D[i + 1]) * bord; D[i + 2] += (c0[2] - D[i + 2]) * bord;
      }
    });
    // La vallée, vue d'en haut : chaque point est projeté au sol, 170 m plus bas ; champs de neige, forêts, rivière.
    for (let y = hh; y < h; y++) { const e = (y - hh + 0.7) / F0, di = 170 / e, vo = 1 - Math.exp(-di / (L.brume[1] * 3.2)) + (L.voile ? 0.6 : 0); for (let x = 0; x < w; x++) {
      const cap = CAP0 + x / F0, gx = di * Math.sin(cap), gz = di * Math.cos(cap), a = f(gx / 210 + 40, gz / 210 + 40, 4), b = f(gx / 210 + 40.08, gz / 210 + 39.94, 4), l = borne(0.62 + (b - a) * 5, 0, 1); let c0 = mix(hex(L.neige[1]), nl, 0.3 + 0.6 * l); const fo = borne((f(gx / 130 + 9, gz / 130 + 5, 4) - (L.ville ? 0.62 : 0.5)) * 16, 0, 1);
      if (L.champs) { const u = Math.floor(gx / 95 + 0.35 * f(gx / 300, gz / 300, 2)), v = Math.floor(gz / 70 + u * 0.4), k = ((u * 7 + v * 13) % 5 + 5) % 5; c0 = mix(c0, [[236, 214, 150], [190, 205, 150], [250, 240, 214], [214, 190, 170], [226, 226, 236]][k], 0.42); }
      const ri = Math.abs(gx + 180 + 120 * Math.sin(gz / 330) + 0.1 * gz) / (15 + di * 0.012); if (ri < 1.25) c0 = mix(c0, mix(hex(L.ciel[1]), [30, 60, 120], 0.35), borne((1.25 - ri) * 4, 0, 1)); else if (fo > 0) c0 = mix(c0, mix(bo, nl, 0.05 + 0.22 * f(gx / 9, gz / 9, 2)), fo * 0.88);
      c0 = mix(c0, br, Math.min(1, vo)); const i = (y * w + x) * 4; D[i] = c0[0]; D[i + 1] = c0[1]; D[i + 2] = c0[2]; D[i + 3] = 255;
    } }
    g.putImageData(im, 0, 0); g.fillStyle = lin(g, 0, hh - 34 * q, 0, hh + 42 * q, [voile(L.brume[0], 0), [0.45, voile(L.brume[0], 0.85)], voile(L.brume[0], 0)]); g.fillRect(0, hh - 34 * q, w, 76 * q);
    // Les maisons du village, ou la ville de l'hôpital ; la nuit, leurs fenêtres.
    const sold = (gx, gz) => { const di = Math.hypot(gx, gz), y = hh + 170 / di * F0, x = (Math.atan2(gx, gz) - CAP0) * F0; return [x, y, F0 / di]; };
    if (L.ville) { const T = []; for (let i = 0; i < 520; i++) { const di = 420 + 2300 * Math.pow(al(), 0.8), cap = CAP0 + al() * (CAP1 - CAP0); T.push([di * Math.sin(cap), di * Math.cos(cap), 24 + al() * 30, 26 + al() * al() * 130]); } T.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1])); for (const [gx, gz, l, ht] of T) { const [x, y, k] = sold(gx, gz), bk = Math.min(0.86, 1 - Math.exp(-Math.hypot(gx, gz) / 1300)), a = vers(["#6E5BB4", "#8B72C8", "#574A9C"][Math.floor(l) % 3], L.brume[0], bk); g.fillStyle = lin(g, x - l * k / 2, 0, x + l * k / 2, 0, [teinte(a, 0.2), a, teinte(a, -0.2)]); g.fillRect(x - l * k / 2, y - ht * k, l * k, ht * k); g.fillStyle = voile(L.neige[0], 0.8 * (1 - bk)); g.fillRect(x - l * k / 2, y - ht * k, l * k, Math.max(0.6, 2.4 * k)); g.fillStyle = "rgba(255,222,150," + 0.85 * (1 - bk) + ")"; for (let yy = y - ht * k + 5 * k; yy < y - 4 * k; yy += 7 * k) for (let xx = x - l * k / 2 + 3 * k; xx < x + l * k / 2 - 3 * k; xx += 6 * k) if (al() < 0.45) g.fillRect(xx, yy, 2.8 * k, 3.4 * k); } }
    for (let i = 0; i < (L.village || 0); i++) { const [x, y, k0] = sold(-250 + (al() - 0.5) * 420, 520 + (al() - 0.5) * 380), k = k0 * 1.5, l = 9 + al() * 7, ht = 6 + al() * 3; g.fillStyle = L.nuit ? "#2B2A5E" : vers("#A8704A", L.brume[0], 0.25); g.fillRect(x - l * k / 2, y - ht * k, l * k, ht * k); poly(g, [[x - l * k * 0.62, y - ht * k], [x, y - ht * k * 1.9], [x + l * k * 0.62, y - ht * k]], enHex(mix(nl, br, 0.2))); if (L.nuit || i % 3 === 0) { g.fillStyle = "#FFD98A"; g.fillRect(x - 1.4 * k, y - ht * k * 0.7, 2.8 * k, 3 * k); if (L.nuit) lueur(g, x, y - ht * k * 0.5, 13 * k, "#FFC46A", 0.5); } }
    if (L.nuages) { const t = toile(w / 3, 170 * q / 3), k = t.getContext("2d"), E = k.createImageData(t.width, t.height); for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) { const v = f(x * 3 / (90 * q), y * 3 / (20 * q), 5), d = borne((v - 0.34) * 4.5, 0, 1) * Math.sin(PI * (y + 0.5) / t.height), i = (y * t.width + x) * 4, l = borne(0.7 + (f(x * 3 / (90 * q) + 0.1, y * 3 / (20 * q) + 0.2, 4) - v) * 3, 0, 1), cc = mix([176, 203, 238], [255, 255, 255], l); E.data[i] = cc[0]; E.data[i + 1] = cc[1]; E.data[i + 2] = cc[2]; E.data[i + 3] = 245 * d; } k.putImageData(E, 0, 0); g.drawImage(t, 0, hh - 26 * q, w, 170 * q); }
    return PAN[nom] = { c, F0, hh, w, h };
  }

  /* ================= Les éléments posés dans le décor ================= */
  const SPR = {}, sprite = (k, l, h, ppm, peindre) => { if (SPR[k]) return SPR[k]; const c = toile(l * ppm, h * ppm), g = c.getContext("2d"); g.scale(ppm, ppm); g.translate(l / 2, h); g.lineJoin = g.lineCap = "round"; peindre(g); return SPR[k] = { c, l, h }; };
  // Un sapin chargé de neige, de 6 m sur 11 ; la lumière vient de la gauche.
  const sapin = (nom, v) => sprite("sapin" + nom + v, 6, 11, 19, g => {
    const L = LIEUX[nom], al = melange(v * 97 + 3), b = L.amb ? vers(L.bois, L.amb[0], L.amb[1]) : L.bois, nl = L.neige[0], ns = L.neige[1]; g.fillStyle = teinte("#5A3A28", L.nuit ? -0.4 : 0); g.fillRect(-0.18, -1.3, 0.36, 1.3); const et = 7 + v % 2, ha = 9.4 + v * 0.35;
    for (let i = 0; i < et; i++) { const u = i / et, y = -0.8 - u * ha * 0.86, l = (2.75 - v * 0.12) * Math.pow(1 - u, 0.85) + 0.25, e = ha / et * 1.5; for (const [k, c] of [[0, teinte(b, -0.3)], [1, b]]) { g.fillStyle = k ? lin(g, -l, 0, l, 0, [teinte(b, 0.2), b, teinte(b, -0.38)]) : c; g.beginPath(); g.moveTo(0, y - e); const n = 6; for (let j = 0; j <= n; j++) { const x = l - 2 * l * j / n, dy = (1 - Math.abs(x) / l) * 0.35; g.quadraticCurveTo(x + l / n * 0.7, y + dy - 0.28 + k * -0.12, x, y + dy + (j % 2 ? 0.12 : -0.05) + al() * 0.14 - k * 0.14); } g.closePath(); g.fill(); }
      g.fillStyle = lin(g, -l, 0, l, 0, [nl, vers(nl, ns, 0.35), ns]); for (let j = 0; j < 4; j++) { const s = j < 2 ? -1 : 1, x = s * l * (0.32 + 0.42 * (j % 2)) + (al() - 0.5) * 0.2, y1 = y - (1 - Math.abs(x) / l) * e * 0.72 - 0.05, r = l * (0.3 - 0.07 * (j % 2)); g.save(); g.translate(x, y1); g.rotate(s * 0.62); g.beginPath(); g.ellipse(0, 0, r, 0.17 + 0.05 * l * 0.6, 0, 0, 6.3); g.fill(); g.restore(); } }
    g.fillStyle = nl; g.beginPath(); g.moveTo(0, -ha - 1.05); g.quadraticCurveTo(0.42, -ha + 0.2, 0.3, -ha + 0.35); g.quadraticCurveTo(0, -ha + 0.1, -0.34, -ha + 0.4); g.quadraticCurveTo(-0.36, -ha, 0, -ha - 1.05); g.fill();
  });
  let NUE = null; const NUEE = () => NUE || (NUE = (() => { const t = toile(64, 64), k = t.getContext("2d"), q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(255,255,255,.95)"); q.addColorStop(0.45, "rgba(255,255,255,.6)"); q.addColorStop(1, "rgba(255,255,255,0)"); k.fillStyle = q; k.fillRect(0, 0, 64, 64); return t; })());
  const PUBLIC = ["#EC7739", "#B9A6F0", "#E5B4D9", "#ECD567", "#8FC7E8", "#3E9B76", "#FAF6EC", "#D8402B"], PEAUX = ["#F6D2B0", "#E8B48A", "#C98B5E", "#8A5636", "#FFDFC4"];
  // Un groupe de spectateurs emmitouflés, 7 m de large ; bras levés ou non, une pancarte de temps en temps.
  const foule = (nom, v, lev) => sprite("foule" + nom + v + (lev ? "l" : ""), 7, 3.6, 40, g => {
    const al = melange(v * 31 + 7), L = LIEUX[nom], am = c => L.amb ? vers(c, L.amb[0], L.amb[1] * 1.3) : c; for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const x = -3.1 + i * 0.76 + (r ? 0.3 : 0) + (al() - 0.5) * 0.2, y = -1.3 - (r ? 0 : 0.5) + (al() - 0.5) * 0.16, c = am(PUBLIC[Math.floor(al() * 8)]), pe = am(PEAUX[Math.floor(al() * 5)]), bo = am(PUBLIC[Math.floor(al() * 8)]), ha = lev && al() < 0.7;
      if (ha) { g.strokeStyle = teinte(c, -0.12); g.lineWidth = 0.17; g.beginPath(); g.moveTo(x - 0.22, y + 0.35); g.lineTo(x - 0.36, y - 0.45); g.moveTo(x + 0.22, y + 0.35); g.lineTo(x + 0.36, y - 0.45); g.stroke(); }
      g.fillStyle = lin(g, x - 0.3, y, x + 0.32, y + 1.2, [teinte(c, 0.18), teinte(c, -0.36)]); g.beginPath(); g.roundRect(x - 0.32, y + 0.18, 0.64, 2, 0.24); g.fill(); rond(g, x, y, 0.21, lin(g, x - 0.2, y - 0.2, x + 0.2, y + 0.2, [teinte(pe, 0.15), teinte(pe, -0.2)])); g.fillStyle = bo; g.beginPath(); g.arc(x, y - 0.03, 0.235, PI, 0); g.fill(); rond(g, x, y - 0.28, 0.08, teinte(bo, 0.4)); g.fillStyle = teinte(bo, -0.15); g.fillRect(x - 0.24, y + 0.2, 0.48, 0.12); g.fillStyle = "#2A1240"; g.fillRect(x - 0.1, y + 0.01, 0.05, 0.06); g.fillRect(x + 0.05, y + 0.01, 0.05, 0.06);
    }
    if (v % 3 === 0) { g.fillStyle = "#7A5A3A"; g.fillRect(-0.04, -2.6, 0.08, 1.6); boite(g, -0.95, -3.45, 1.9, 0.95, 0.1, "#FFFBF2"); g.strokeStyle = N; g.lineWidth = 0.06; g.stroke(); mots(g, ["PLANEZ !", "0 SECOUSSE", "LOT VOLANT"][Math.floor(v / 3) % 3], 0, -2.95, 0.34, N); }
  });
  // La tour des juges : cinq fenêtres, cinq flacons.
  const JURY = [["#C4622A", "#ECD567", "large"], ["#3E8FD0", "#FFFFFF", "haut"], ["#3E9B76", "#BFE8D3", "rond"], ["#8E6BD8", "#E5B4D9", "goutte"], ["#D8402B", "#FFFBF2", "carre"]];
  function flacon(g, i, r, mine) {
    const [a, b, f] = JURY[i], vol = c => lin(g, -r, 0, r, 0, [teinte(c, 0.38), c, teinte(c, -0.3)]); g.lineJoin = "round"; g.strokeStyle = N; g.lineWidth = r * 0.12;
    const L = { large: [0.92, 0.95], haut: [0.68, 1.12], rond: [0.95, 0.9], goutte: [0.82, 1], carre: [0.86, 0.92] }[f], w = r * L[0], h = r * L[1]; g.fillStyle = vol(a); g.beginPath(); if (f === "rond") g.ellipse(0, 0, w, h, 0, 0, 6.3); else if (f === "goutte") { g.moveTo(0, -h * 1.15); g.bezierCurveTo(w * 1.1, -h * 0.4, w * 1.2, h, 0, h); g.bezierCurveTo(-w * 1.2, h, -w * 1.1, -h * 0.4, 0, -h * 1.15); } else g.roundRect(-w, -h, 2 * w, 2 * h, f === "carre" ? r * 0.18 : r * 0.42); g.fill(); g.stroke();
    boite(g, -r * 0.34, -h - r * 0.42, r * 0.68, r * 0.36, r * 0.08, vol(b)); g.stroke(); boite(g, -w * 0.72, -r * 0.42, w * 1.44, r * 0.98, r * 0.12, "#FFFBF2"); g.lineWidth = r * 0.06; g.stroke();
    for (const s of [-1, 1]) { ell(g, s * r * 0.26, -r * 0.1, r * 0.11, r * (mine < 0 ? 0.07 : 0.15), N); if (mine >= 0) rond(g, s * r * 0.26 - r * 0.03, -r * 0.15, r * 0.04, "#fff"); if (mine > 0) ell(g, s * r * 0.44, r * 0.12, r * 0.1, r * 0.06, "rgba(236,119,57,.6)"); } g.strokeStyle = "#7A2B2B"; g.lineWidth = r * 0.09; g.lineCap = "round"; g.beginPath(); if (mine > 0) g.arc(0, r * 0.12, r * 0.2, 0.25, 2.9); else if (mine < 0) g.arc(0, r * 0.42, r * 0.17, PI + 0.4, -0.4); else { g.moveTo(-r * 0.13, r * 0.26); g.lineTo(r * 0.13, r * 0.26); } g.stroke(); ell(g, -w * 0.62, -h * 0.35, r * 0.07, r * 0.3, "rgba(255,255,255,.55)", 0.12);
  }
  const tourJury = nom => sprite("jury" + nom, 13, 17, 26, g => {
    const L = LIEUX[nom], nu = L.nuit, bo = nu ? "#4A3A7E" : "#7A5CD0"; for (const x of [-4.6, 4.6]) { g.fillStyle = lin(g, x - 0.35, 0, x + 0.35, 0, [teinte(bo, 0.25), teinte(bo, -0.35)]); g.fillRect(x - 0.35, -11, 0.7, 11); } g.strokeStyle = teinte(bo, -0.2); g.lineWidth = 0.28; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-4.6, -i * 3.6); g.lineTo(4.6, -i * 3.6 - 3.6); g.moveTo(4.6, -i * 3.6); g.lineTo(-4.6, -i * 3.6 - 3.6); } g.stroke();
    boite(g, -6, -14.6, 12, 4.4, 0.3, lin(g, 0, -14.6, 0, -10.2, [bo, teinte(bo, -0.35)])); for (let i = 0; i < 5; i++) { boite(g, -5.6 + i * 2.28, -13.9, 2.05, 2.5, 0.2, lin(g, 0, -13.9, 0, -11.4, nu ? ["#FFE7AE", "#F2B45A"] : ["#CDEBFA", "#8FC7E8"])); g.save(); g.beginPath(); g.rect(-5.6 + i * 2.28, -13.9, 2.05, 2.5); g.clip(); g.translate(-4.57 + i * 2.28, -12.1); flacon(g, i, 0.82, 0); g.restore(); } g.fillStyle = N; g.fillRect(-6, -11.1, 12, 0.9); mots(g, "JURY DE LIBÉRATION", 0, -10.63, 0.62, Y); poly(g, [[-6.5, -14.5], [6.5, -14.5], [5.6, -15.7], [-5.6, -15.7]], L.neige[0]); poly(g, [[-6.5, -14.5], [6.5, -14.5], [6.5, -14.2], [-6.5, -14.2]], L.neige[1]);
  });
  const pylone = nom => sprite("pylone" + nom, 5, 26, 14, g => { g.strokeStyle = "#5B5F8A"; g.lineWidth = 0.34; g.beginPath(); g.moveTo(-0.9, 0); g.lineTo(-0.3, -23); g.moveTo(0.9, 0); g.lineTo(0.3, -23); g.stroke(); g.lineWidth = 0.14; g.beginPath(); for (let i = 0; i < 11; i++) { const a = 0.9 - i * 0.055, y = -i * 2.1; g.moveTo(-a, y); g.lineTo(a - 0.05, y - 2.1); g.moveTo(a, y); g.lineTo(-a + 0.05, y - 2.1); } g.stroke(); boite(g, -1.9, -25.4, 3.8, 2.6, 0.25, "#2B2F5E"); for (let i = 0; i < 6; i++) rond(g, -1.15 + (i % 3) * 1.15, -24.7 + Math.floor(i / 3) * 1.2, 0.46, "#FFFBE8"); });

  /* ================= Le sauteur ================= */
  // Une pose : h, position du bassin par rapport aux pieds (avant, haut) ; t : penché du tronc ; n : regard ; m : main par rapport à l'épaule (avant, haut, côté) ;
  // e : avance du pied gauche et recul du droit ; l : demi-écart des pieds ; v : ouverture des skis en V ; k : relevé des spatules.
  const POSES = {
    assis: { h: [-0.4, 0.5], t: 0.32, n: 0.05, m: [-0.05, -0.5, 0.16], e: 0, l: 0.13, v: 0, k: 0 }, pret: { h: [-0.34, 0.52], t: 0.7, n: 0.2, m: [-0.02, -0.5, 0.16], e: 0, l: 0.13, v: 0, k: 0 },
    boule: { h: [-0.3, 0.42], t: 1.36, n: 0.95, m: [-0.52, 0.05, 0.06], e: 0, l: 0.13, v: 0, k: 0 }, redresse: { h: [-0.12, 0.8], t: 0.34, n: 0.1, m: [0.16, -0.32, 0.36], e: 0, l: 0.15, v: 0, k: 0 },
    pousse: { h: [0.22, 0.86], t: 0.78, n: 0.6, m: [-0.5, -0.1, 0.12], e: 0, l: 0.13, v: 0.04, k: 0.05 }, vol: { h: [0.63, 0.64], t: 1.02, n: 0.7, m: [-0.44, -0.33, 0.17], e: 0, l: 0.12, v: 0.27, k: 0.12 },
    ouvert: { h: [0.4, 0.74], t: 0.62, n: 0.4, m: [0.1, -0.2, 0.5], e: 0.05, l: 0.17, v: 0.1, k: 0.16 }, telemark: { h: [0.02, 0.56], t: 0.1, n: 0, m: [0.04, 0.1, 0.58], e: 0.42, l: 0.1, v: 0, k: 0 },
    deux: { h: [-0.3, 0.5], t: 0.72, n: 0.2, m: [0.42, -0.12, 0.24], e: 0, l: 0.17, v: 0, k: 0 }, bancal: { h: [-0.36, 0.52], t: 0.16, n: 0, m: [0.12, 0.42, 0.42], e: 0.12, l: 0.24, v: -0.07, k: 0.05 },
    glisse: { h: [-0.08, 0.8], t: 0.22, n: 0, m: [0.05, -0.48, 0.24], e: 0, l: 0.16, v: 0, k: 0 }, gloire: { h: [-0.02, 0.86], t: 0.02, n: -0.14, m: [0.02, 0.56, 0.24], e: 0, l: 0.16, v: 0, k: 0 }, depit: { h: [-0.1, 0.76], t: 0.4, n: 0.7, m: [0.24, -0.4, 0.2], e: 0, l: 0.17, v: 0, k: 0 },
    roule: { h: [-0.1, 0.42], t: 0.9, n: 0.6, m: [0.32, 0.24, 0.44], e: 0.14, l: 0.2, v: 0.5, k: 0.5 }, neige: { h: [-0.62, 0.12], t: -0.14, n: 0, m: [0.22, -0.3, 0.34], e: 0.06, l: 0.3, v: -0.5, k: 0.62 },
  };
  const melPose = (a, b, u) => { if (u <= 0) return a; if (u >= 1) return b; const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mel(x, b[k][i], u)) : mel(a[k], b[k], u); return o; };
  let LOGO = null; const logoOk = () => LOGO && LOGO.complete && LOGO.naturalWidth > 0;
  const TAILLE = 1.24;
  // La cheville et la hanche étant posées, le genou se place entre les deux, vers l'avant (sens 1), le coude vers l'arrière (sens -1).
  const plier = (a, b, l1, l2, sens) => { const df = b[0] - a[0], du = b[1] - a[1], dr = b[2] - a[2], d = Math.max(0.05, Math.min(l1 + l2 - 0.004, Math.hypot(df, du, dr))), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), q = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = Math.hypot(df, du) || 1; return [a[0] + df * x / d + sens * du / n * q, a[1] + du * x / d - sens * df / n * q, a[2] + dr * x / d]; };
  // Dessine le sauteur. pr : projection du monde ; A : p (point du monde sous les pieds), av, hau, dro (axes du corps), pose, t (tenue), mine.
  function sauteur(g, pr, A) {
    const o = A.pose, T = A.t, E = TAILLE, loc = q => [A.p[0] + E * (A.av[0] * q[0] + A.hau[0] * q[1] + A.dro[0] * q[2]), A.p[1] + E * (A.av[1] * q[0] + A.hau[1] * q[1] + A.dro[1] * q[2]), A.p[2] + E * (A.av[2] * q[0] + A.hau[2] * q[1] + A.dro[2] * q[2])], X = q => pr(loc(q));
    const c0 = X([o.h[0], o.h[1], 0]); if (c0[2] < 0.5) return; const u = pr.F / c0[2] * E, tr = borne(u * 0.02, 0.9, 2.8);
    const L = [], cap = (a, b, ra, rb, col, d) => L.push([d === undefined ? (a[2] + b[2]) / 2 : d, () => { const dx = b[0] - a[0], dy = b[1] - a[1], an = Math.atan2(dy, dx), f = (m, c) => { g.beginPath(); g.arc(a[0], a[1], ra * u + m, an + PI / 2, an - PI / 2); g.arc(b[0], b[1], rb * u + m, an - PI / 2, an + PI / 2); g.closePath(); g.fillStyle = c; g.fill(); }; f(tr, N); const r = Math.max(ra, rb) * u, nx = Math.sin(an) * (Math.sin(an) * 0.4 - Math.cos(an) * -0.9 > 0 ? 1 : -1); f(0, lin(g, a[0] - r * 0.7, a[1] - r, a[0] + r * 0.7, a[1] + r * 1.1, [teinte(col, 0.24), col, teinte(col, -0.28)])); void nx; }]);
    const cou = [o.h[0] + 0.5 * Math.sin(o.t), o.h[1] + 0.5 * Math.cos(o.t)], hanche = s => [o.h[0], o.h[1], s * 0.1], epaule = s => [cou[0] - 0.05 * Math.sin(o.t), cou[1] - 0.05 * Math.cos(o.t), s * 0.19];
    for (const s of [-1, 1]) {
      const pied = [s < 0 ? o.e : -o.e * 0.95, 0.12 + (s > 0 && o.e > 0.2 ? 0.02 : 0), s * o.l], h = hanche(s), ge = plier(pied, h, 0.46, 0.47, 1), P0 = X(pied), G0 = X(ge), H0 = X(h);
      // Le ski : une lame de 2,45 m, spatule relevée, tenue par son milieu.
      const cv = Math.cos(o.v), sv = Math.sin(o.v) * s, ck = Math.cos(o.k), sk = Math.sin(o.k), sp = x => { const re = x > 1.12 ? (x - 1.12) * (x - 1.12) * 1.9 : 0; return [pied[0] + x * cv * ck - re * sk, 0.02 + x * sk + re * ck, pied[2] + x * sv * ck]; }, S = [-1.08, -0.5, 0.1, 0.7, 1.12, 1.3, 1.42].map(sp), la = [-sv, 0, cv], bord = m => S.map((q, i) => X([q[0] + la[0] * m * (i === 6 ? 0.4 : 1), q[1] + (m === 0 ? 0 : 0), q[2] + la[2] * m * (i === 6 ? 0.4 : 1)])), a = bord(0.058), b = bord(-0.058), mi = X(sp(0.1));
      L.push([mi[2] + 0.12, () => { const c = a.concat(b.slice().reverse()); g.lineJoin = "round"; poly(g, c); g.strokeStyle = N; g.lineWidth = tr * 2 + Math.max(1, u * 0.024); g.stroke(); poly(g, c, T.ski || Y); g.strokeStyle = teinte(T.ski || Y, -0.12); g.lineWidth = Math.max(0.8, u * 0.024); g.stroke(); poly(g, [a[4], a[5], a[6], b[6], b[5], b[4]], T.a); const q = [a[1], a[2], b[2], b[1]]; poly(g, q, voile("#FFFFFF", 0.5)); }]);
      cap(X([pied[0] - 0.07, pied[1] - 0.05, pied[2]]), X([pied[0] + 0.13, pied[1] - 0.06, pied[2]]), 0.062, 0.055, "#3B2A78", P0[2] + 0.02); cap(G0, P0, 0.078, 0.06, T.bas, (G0[2] + P0[2]) / 2); cap(H0, G0, 0.108, 0.082, T.bas, (H0[2] + G0[2]) / 2 + 0.01);
      const ep = epaule(s), ma = [ep[0] + o.m[0] * 1.04, ep[1] + o.m[1] * 1.04, ep[2] + s * o.m[2]], co = plier(ep, ma, 0.29, 0.29, o.m[1] > 0.3 ? 1 : -1), A0 = X(ep), C0 = X(co), M0 = X(ma), pr1 = -0.05 * Math.sign(1);
      cap(A0, C0, 0.066, 0.052, T.manche || T.a, (A0[2] + C0[2]) / 2 + pr1); cap(C0, M0, 0.053, 0.044, T.manche || T.a, (C0[2] + M0[2]) / 2 + pr1); cap(M0, X([ma[0] + (ma[0] - co[0]) * 0.2, ma[1] + (ma[1] - co[1]) * 0.2, ma[2]]), 0.054, 0.045, "#FFFBF2", M0[2] + pr1 - 0.01);
    }
    // Le tronc : un quadrilatère arrondi, dossard et logo de l'unité dans le dos, sur la poitrine et les flancs.
    const B0 = [epaule(-1), epaule(1), hanche(1), hanche(-1)], P4 = B0.map(X), zt = (P4[0][2] + P4[1][2] + P4[2][2] + P4[3][2]) / 4, ax = [Math.sin(o.t), Math.cos(o.t), 0], dos = [-Math.cos(o.t), Math.sin(o.t), 0];
    L.push([zt, () => {
      const r = 0.118 * u, cen = [0, 1].map(k => P4.reduce((q, p) => q + p[k], 0) / 4), Q = P4.map(p => p.slice()).sort((p, q) => Math.atan2(p[1] - cen[1], p[0] - cen[0]) - Math.atan2(q[1] - cen[1], q[0] - cen[0])), ys = Q.map(p => p[1]), xs = Q.map(p => p[0]), y0 = Math.min(...ys) - r, y1 = Math.max(...ys) + r, x0 = Math.min(...xs) - r, x1 = Math.max(...xs) + r;
      g.lineJoin = "round"; poly(g, Q); g.strokeStyle = N; g.lineWidth = 2 * r + 2 * tr; g.stroke(); const c = lin(g, x0, y0, mel(x0, x1, 0.6), y1, [teinte(T.a, 0.3), [0.45, T.a], teinte(T.a, -0.3)]); poly(g, Q, c); g.strokeStyle = c; g.lineWidth = 2 * r; g.stroke();
      const mt = [o.h[0] + 0.27 * ax[0], o.h[1] + 0.27 * ax[1], 0], vue = n => { const a = X([mt[0], mt[1], mt[2]]), b = X([mt[0] + n[0] * 0.1, mt[1] + n[1] * 0.1, mt[2] + n[2] * 0.1]); return (a[2] - b[2]) / (0.1 * E); };
      const FA = [[dos, [0, 0, 1]], [[-dos[0], -dos[1], 0], [0, 0, 1]], [[0, 0, 1], dos], [[0, 0, -1], dos]].map(q => [vue(q[0]), q]).sort((p, q) => q[0] - p[0]); for (const [vn, [n, la]] of FA.slice(0, 1)) { if (vn < 0.3) continue; const fl = n[2] !== 0, q = fl ? 0.185 : 0.118, ra = fl ? 0.112 : 0.142, c1 = [mt[0] + n[0] * q, mt[1] + n[1] * q, n[2] * q], a = X(c1), b = X([c1[0] + la[0] * 0.1, c1[1] + la[1] * 0.1, c1[2] + la[2] * 0.1]), h = X([c1[0] + ax[0] * 0.1, c1[1] + ax[1] * 0.1, c1[2]]); let bx = (b[0] - a[0]) * 10, by = (b[1] - a[1]) * 10; const hx = (h[0] - a[0]) * 10, hy = (h[1] - a[1]) * 10; if (bx * hy - by * hx > 0) { bx = -bx; by = -by; }
        g.save(); g.transform(bx, by, -hx, -hy, a[0], a[1]); rond(g, 0, 0, ra * 1.13, T.b); rond(g, 0, 0, ra, "#FFFFFF"); if (T.logo && logoOk()) { rond(g, 0, 0, ra); g.clip(); g.drawImage(LOGO, -ra * 1.03, -ra * 1.03, ra * 2.06, ra * 2.06); } else { g.scale(0.01, 0.01); mots(g, T.lettre || "P", 0, 1, ra * 130, N); } g.restore(); }
    }]);
    // Le casque, le masque, le visage ; et, pour les rivaux, l'ustensile qui les fait reconnaître.
    const na = o.t * 0.55 + o.n * 0.45, te = [cou[0] + 0.21 * Math.sin(na), cou[1] + 0.21 * Math.cos(na), 0], R1 = 0.165, dir = o.n + (A.regard || 0), fa = [Math.cos(dir - 0.12), -Math.sin(dir - 0.12)], ha = [Math.sin(dir - 0.12), Math.cos(dir - 0.12)], Z0 = X(te), sur = (f, h, s, k) => { const n = R1 * (k || 1) / Math.hypot(f, h, s); return X([te[0] + (fa[0] * f + ha[0] * h) * n, te[1] + (fa[1] * f + ha[1] * h) * n, s * n]); };
    cap(X([cou[0], cou[1], 0]), Z0, 0.062, 0.062, T.peau || "#F3CDA8", (P4[0][2] + Z0[2]) / 2);
    L.push([Z0[2] - 0.03, () => {
      const r = R1 * u, [x, y, z] = Z0; if (T.casque) coiffe(g, T, sur, u, tr, z, 0); rond(g, x, y, r + tr, N); rond(g, x, y, r, T.peau || "#F3CDA8"); g.save(); rond(g, x, y, r); g.clip();
      const cs = sur(-0.42, 0.72, 0, 0.5), d = g.createRadialGradient(cs[0] - r * 0.4, cs[1] - r * 0.4, r * 0.1, cs[0], cs[1], r * 1.25); d.addColorStop(0, teinte(T.b, 0.5)); d.addColorStop(0.5, T.b); d.addColorStop(1, teinte(T.b, -0.3)); const ct = sur(-0.42, 0.78, 0, 0.62); rond(g, ct[0], ct[1], r * 1.03, d); const m0 = sur(-1, 0.6, 0, 0.9), m1 = sur(0.6, 1, 0, 0.9); g.strokeStyle = voile(T.a, 0.9); g.lineWidth = r * 0.2; g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(ct[0] * 2 - x, ct[1] * 2 - y, m1[0], m1[1]); g.stroke();
      // Le masque : une bande bombée devant les yeux.
      const V0 = [-0.95, -0.6, -0.2, 0.2, 0.6, 0.95], ha1 = V0.map(s => sur(1, 0.42, s * 1.1, 1.02)), ba1 = V0.map(s => sur(1, -0.12 - 0.1 * Math.abs(s), s * 1.1, 1.02)), dev = V0.filter((s, i) => ha1[i][2] < z + 0.02).length; if (dev > 1) { const G1 = [], G2 = []; V0.forEach((s, i) => { if (ha1[i][2] < z + 0.05) { G1.push(ha1[i]); G2.push(ba1[i]); } }); const L0 = G1.concat(G2.reverse()); g.lineJoin = "round"; poly(g, L0); g.strokeStyle = N; g.lineWidth = r * 0.24; g.stroke(); poly(g, L0, lin(g, x - r, y - r, x + r, y + r, ["#FFE9A8", O, "#7A3BB8"])); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = r * 0.09; const n = Math.floor(L0.length / 2); g.beginPath(); g.moveTo(mel(L0[0][0], x, 0.2), mel(L0[0][1], y, 0.2)); g.lineTo(mel(L0[n - 1][0], x, 0.45), mel(L0[n - 1][1], y, 0.25)); g.stroke(); }
      const bo = sur(1, -0.62, 0); if (bo[2] < z) { if (A.mine === "oh") ell(g, bo[0], bo[1], r * 0.14, r * 0.2, "#7A2B2B"); else { const b1 = sur(1, -0.52, -0.34), b2 = sur(1, -0.52, 0.34), k = A.mine === "non" ? -0.16 : 0.14; g.strokeStyle = "#7A2B2B"; g.lineWidth = Math.max(1, r * 0.11); g.lineCap = "round"; g.beginPath(); g.moveTo(b1[0], b1[1]); g.quadraticCurveTo(bo[0], bo[1] + k * r, b2[0], b2[1]); g.stroke(); } }
      g.restore(); if (T.casque) coiffe(g, T, sur, u, tr, z, 1); if (A.neige) { const n = sur(-0.1, 1, 0, 1.1); ell(g, n[0], n[1], r * 0.95, r * 0.42, "#FFFFFF"); g.strokeStyle = "#A9C3EA"; g.lineWidth = tr * 0.6; g.stroke(); }
    }]);
    L.sort((a, b) => b[0] - a[0]); for (const q of L) q[1]();
  }
  function coiffe(g, T, sur, u, tr, z, passe) {
    const a = sur(-0.15, 1, 0, 0.95), b = sur(-0.32, 1, 0, 2.1), k = T.casque, dx = b[0] - a[0], dy = b[1] - a[1], an = Math.atan2(dy, dx) + PI / 2, l = Math.max(Math.hypot(dx, dy), u * 0.1); if (passe !== (k === "croix" ? 1 : 0) && k !== "croix") return; if (k === "croix" && !passe) return;
    g.save(); g.translate(a[0], a[1]); g.rotate(an); g.strokeStyle = N; g.lineWidth = tr; g.lineJoin = "round";
    if (k === "pilon") { boite(g, -u * 0.035, -l * 1.25, u * 0.07, l * 1.3, u * 0.03, lin(g, -u * 0.04, 0, u * 0.04, 0, ["#FFFFFF", "#B9B2CC"])); g.stroke(); ell(g, 0, -l * 1.3, u * 0.085, u * 0.065, "#E9E4F2"); g.stroke(); } else if (k === "goutte") { g.beginPath(); g.moveTo(0, -l * 1.35); g.bezierCurveTo(u * 0.13, -l * 0.4, u * 0.1, l * 0.12, 0, l * 0.12); g.bezierCurveTo(-u * 0.1, l * 0.12, -u * 0.13, -l * 0.4, 0, -l * 1.35); g.fillStyle = "#8FDCF7"; g.fill(); g.stroke(); }
    else if (k === "poire") { rond(g, 0, -l * 0.72, u * 0.1, "#EC7739"); g.stroke(); boite(g, -u * 0.04, -l * 0.35, u * 0.08, l * 0.45, 2, "#FFFBF2"); g.stroke(); } else if (k === "bec") { poly(g, [[-u * 0.14, 0], [-u * 0.16, -l * 0.85], [-u * 0.22, -l], [u * 0.16, -l], [u * 0.14, 0]], "rgba(214,240,255,.9)"); g.stroke(); poly(g, [[-u * 0.14, 0], [-u * 0.15, -l * 0.45], [u * 0.15, -l * 0.45], [u * 0.14, 0]], "#D8402B"); }
    else { g.fillStyle = "#D8402B"; g.fillRect(-u * 0.022, -u * 0.02, u * 0.044, u * 0.11); g.fillRect(-u * 0.055, u * 0.013, u * 0.11, u * 0.044); }
    g.restore();
  }
  const MOI = { a: "#EC7739", b: Y, bas: "#5B3FB0", manche: "#F0884E", ski: "#FFFBF2", logo: 1 };

  /* ================= Le terrain à l'écran ================= */
  const SCENES = {};
  function scene(col, nom) {
    const cle = col.cle + nom; if (SCENES[cle]) return SCENES[cle];
    const L = LIEUX[nom], al = melange(cle.length * 53 + col.K), S = { col, L }, sN = -col.sol(0), larg = z => mel(5.2, 11, doux(z / col.n)) * Math.pow(col.K / 120, 0.3);
    // Hauteur de la piste d'élan pour une abscisse z négative, et du sol naturel, plus bas : l'élan est posé sur des éprouvettes.
    const TZ = []; for (let q = 0; q < 400; q += 1) TZ.push(col.elan(q)); const yElan = z => { let i = 1; while (i < 399 && TZ[i].z > z) i++; const a = TZ[i - 1], b = TZ[i]; return mel(a.y, b.y, borne((z - a.z) / (b.z - a.z || -1), 0, 1)); };
    S.larg = larg; S.yElan = yElan; const relief = bruit(col.K), bosse = (x, z) => (relief(x / 23 + 20, z / 23 + 30, 2) - 0.5) * 3.2;
    S.sol = (x, z) => { const w = larg(z), d = Math.abs(x) - w, b = z >= 0 ? col.sol(z) : yElan(z) - mel(sN, 8 + col.K * 0.05, doux(-z / 55)); if (d <= 0) return b; const m = d < 3 ? doux(d / 3) * 1 : d < 26 ? 1 + (d - 3) * 0.11 : d < 72 ? 3.5 - (d - 26) * 0.03 : 2.1 - (d - 72) * 0.5; return b + m + bosse(x, z) * borne((d - 1) / 9, 0, 1); };
    const Z = [], zb = -col.elan(col.haut).z * -1; for (let i = 0; i <= 9; i++) Z.push(mel(zb - 14, 0, i / 9)); const nb = 30; for (let i = 1; i <= nb; i++) Z.push(col.fin * Math.pow(i / nb, 1.22)); S.Z = Z;
    const XS = z => { const w = larg(z); return [-w - 150, -w - 72, -w - 26, -w - 9, -w - 3, -w, w, w + 3, w + 9, w + 26, w + 72, w + 150]; }; S.nx = 12;
    // Chaque sommet du terrain, puis chaque maille avec sa lumière propre.
    const V3 = S.V = new Float32Array(Z.length * 12 * 3); Z.forEach((z, i) => XS(z).forEach((x, j) => { const k = (i * 12 + j) * 3; V3[k] = x; V3[k + 1] = S.sol(x, z) - (j === 0 || j === 11 ? 45 : 0); V3[k + 2] = z; }));
    const so = L.sol || [-60, 24], sl = [Math.sin(so[0] * RAD) * 0.8, 0.62, Math.cos(so[0] * RAD) * 0.45], ln = Math.hypot(...sl), nl = hex(L.neige[0]), no = hex(L.neige[1]); S.M = [];
    for (let i = 0; i < Z.length - 1; i++) for (let j = 0; j < 11; j++) { const p = q => [V3[q * 3], V3[q * 3 + 1], V3[q * 3 + 2]], a = p(i * 12 + j), b = p(i * 12 + j + 1), c = p((i + 1) * 12 + j), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], m = Math.hypot(...n), l = borne((n[0] * sl[0] + n[1] * sl[1] + n[2] * sl[2]) / m / ln, 0, 1), piste = j === 5; S.M.push({ i, j, c: mix(no, nl, borne(piste ? 0.3 + 0.72 * l : 0.06 + 0.86 * l + (relief(i * 0.7, j * 1.9, 1) - 0.5) * 0.12, 0, 1)) }); }
    // Les arbres, le public, la tour du jury, les projecteurs.
    S.O = []; const poser = (t, x, z, ech, o) => S.O.push(Object.assign({ t, x, y: S.sol(x, z) - 0.1, z, e: ech }, o)); const na = nom === "crete" ? 70 : nom === "tube" ? 60 : 120;
    for (let i = 0; i < na; i++) { const g = al() < 0.62 ? -1 : 1, z = mel(zb, col.n * 2.5, al()), d = g < 0 ? 11 + 58 * al() * (0.5 + 0.5 * al()) : 20 + 50 * al(); poser(sapin(nom, i % 3), g * (larg(z) + d), z, 0.75 + al() * 0.75, { arbre: 1 }); }
    const nf = Math.round(26 * L.public); for (let i = 0; i < nf; i++) { const g = i % 3 ? -1 : 1, z = mel(col.n * 1.28, col.n * 2.35, i / nf); poser(foule(nom, i % 6, 0), g * (larg(z) + 4.2 + (i % 2) * 2.6), z, 1, { foule: i % 6 }); } for (let i = 0; i < Math.round(7 * L.public); i++) { const z = col.n * (0.42 + i * 0.1); poser(foule(nom, (i * 5 + 1) % 6, 0), -(larg(z) + 5.5), z, 1, { foule: (i * 5 + 1) % 6 }); } for (let i = 0; i < Math.round(9 * L.public); i++) poser(foule(nom, (i * 2 + 1) % 6, 0), (i - 4 * L.public) * 6.4, col.n * 2.52, 1.1, { foule: (i * 2 + 1) % 6 });
    poser(tourJury(nom), -(larg(col.n * 0.72) + 15), col.n * 0.72, 1.05); if (L.feu) for (const [g, u] of [[-1, 0.16], [1, 0.2], [-1, 0.98], [1, 1.1], [-1, 1.75], [1, 1.9]]) poser(pylone(nom), g * (larg(col.n * u) + 8.5), col.n * u, 0.9, { feu: 1 });
    const ec = L.sol ? borne(6.5 / Math.tan(Math.max(8, L.sol[1]) * RAD), 5, 16) : 0; S.ombre = [-Math.sin(so[0] * RAD) * ec, -Math.cos(so[0] * RAD) * ec];
    S.grains = []; for (let i = 0; i < 260; i++) { const z = al() * col.fin * 0.95; S.grains.push([(al() * 2 - 1) * (larg(z) + 7), z, 0.05 + al() * 0.13]); } return SCENES[cle] = S;
  }

  /* ================= La partie ================= */
  const VERT = "#5CF0A0", BARRES = [["DEMI-DOSE", "#3E9B76", "barre basse"], ["PLEINE DOSE", "#C98A12", "barre moyenne"], ["DOSE DE CHARGE", "#D8402B", "barre haute"]];
  const DITS = {
    telemark: ["Télémark scellé !", "Réception conforme", "Lot libéré sans réserve", "Posé comme une étiquette", "Le jury en perd son bouchon"], long: ["Au-delà de la dose maximale !", "On a dû rallonger le mètre", "Vol longue durée d'action"], deuxpieds: ["Posé sur deux pieds : prudent", "Réception sans télémark", "Un peu de sédiment à l'arrivée"], bancal: ["Télémark mal dosé", "Réception à homogénéiser", "Agiter avant de poser"],
    chute: ["Bonhomme de neige : lot en quarantaine", "Dissolution complète dans la poudreuse", "Conditionné sous neige, sans gravité", "Le sauteur va bien, la neige aussi"],
  };
  const AIDES = {
    cible: ["La cible", "Posez-vous sur la bande dorée : près du centre, plus de points."], fanion: ["La nuit de neige", "Plus de cadran : manche à air vers la gauche, vent de face."], equipe: ["Quatre équipiers", "Chacun vole à sa façon : lisez sa fiche avant de choisir la barre."], tournant: ["Le vent tournant", "Gauche, droite, gauche : les rafales alternent."], duel: ["Le duel", "Faites plus de points que le rival : sa marque reste sur la piste."], monte: ["La dose croissante", "Chaque saut plus long que le précédent : points majorés de 20 %."], vapeur: ["La vapeur", "Le repère vert se déplace : amenez la bulle dessus."], brume: ["Le brouillard", "Les repères s'effacent juste avant le geste."], tournee: ["La tournée", "Un tremplin différent à chaque saut, le géant pour finir."],
  };
  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0), T = s.T, NOM = T.lieu, LI = LIEUX[NOM];
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    if (!LOGO) { LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp"; } cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "La dose de vol, saut à ski. " + T.titre + ". Touches 1, 2, 3 ou flèches puis Espace pour choisir la barre de départ. Espace pour s'élancer, gardez la touche enfoncée, relâchez-la au nez du tremplin. En vol, flèches gauche et droite pour garder la bulle au centre, puis Espace à la réception."); if (opt.espion) opt.espion(s);
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, lent = 0, eco = false, avant = performance.now(), msg = null, fondu = 1, doigt = null, uc = 0, touches = {}, clavier = false, secousse = 0, gloire = -9, comment = "", carteT = 0, aide = T.jeu ? AIDES[T.jeu] : null, aideT = 0, faceT = -9, boost = -9;
    let carte = !!opt.fiche; const amb = LI.amb ? c => vers(c, LI.amb[0], LI.amb[1]) : c => c, TN = q => { const o = Object.assign({}, q); for (const k of ["a", "b", "bas", "manche", "ski", "peau"]) if (o[k] || k === "peau") o[k] = amb(o[k] || "#F3CDA8"); return o; };
    const tenueDe = r => TN({ a: r.a, b: r.b, bas: teinte(r.a, -0.45), ski: "#FFFBF2", casque: r.casque, lettre: r.nom.replace("La ", "")[0] }), equipier = e => TN({ a: e.a, b: Y, bas: "#4A3590", manche: teinte(e.a, 0.12), ski: "#FFFBF2", logo: 1 }), MOI1 = TN(MOI);
    const PANO = panorama(NOM, Math.min(520, Math.max(300, cv.width / W * 230))); let SC = scene(s.col, NOM); const al0 = melange(9), flocs = []; for (let i = 0; i < 90; i++) flocs.push([al0(), al0(), 0.4 + al0() * 0.9, al0() * 6.3]); const poudre = [];
    const maintenant = { d: 0 };

    /* --- La caméra : elle vise un point (le sauteur), sous un cap et une plongée, à une distance donnée --- */
    const cam = { x: 0, y: 0, z: 0, cap: 0, pl: -0.3, D: 9, F: 380, hx: 180, hy: 300 }, CT = { v: [] };
    const cadrer = () => { const c = cam, sc = Math.sin(c.cap), cc = Math.cos(c.cap), sp = Math.sin(c.pl), cp = Math.cos(c.pl); CT.v = [cc, 0, -sc, -sc * sp, cp, -cc * sp, sc * cp, sp, cc * cp]; CT.o = [c.x - c.D * CT.v[6], c.y - c.D * CT.v[7], c.z - c.D * CT.v[8]]; const bas = SC.sol(CT.o[0], CT.o[2]) + 1.1, deck = CT.o[2] < 0 && Math.abs(CT.o[0]) < 3 ? SC.yElan(CT.o[2]) + 1.2 : -1e9, mi = Math.max(bas, deck); if (CT.o[1] < mi) { const h = Math.hypot(c.x - CT.o[0], c.z - CT.o[2]), pl = Math.atan2(c.y - mi, h), a = Math.sin(pl), b = Math.cos(pl); CT.o[1] = mi; CT.v = [cc, 0, -sc, -sc * a, b, -cc * a, sc * b, a, cc * b]; CT.pl = pl; } else CT.pl = c.pl; };
    const vue = (x, y, z) => { const v = CT.v, o = CT.o, a = x - o[0], b = y - o[1], c = z - o[2]; return [a * v[0] + c * v[2], a * v[3] + b * v[4] + c * v[5], a * v[6] + b * v[7] + c * v[8]]; };
    const pr = p => { const q = vue(p[0], p[1], p[2]), k = cam.F / Math.max(0.05, q[2]); return [cam.hx + q[0] * k, cam.hy - q[1] * k, q[2]]; }; const prj = g => { pr.F = cam.F; return g; };
    const PROCHE = 0.45;
    // Un polygone du monde, coupé au ras de l'œil, puis peint.
    function face(L, c, bord) { const Q = L.map(p => vue(p[0], p[1], p[2])), S0 = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = a[2] > PROCHE, db = b[2] > PROCHE; if (da) S0.push(a); if (da !== db) { const t = (PROCHE - a[2]) / (b[2] - a[2]); S0.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, PROCHE]); } } if (S0.length < 3) return; ctx.beginPath(); S0.forEach((q, i) => { const k = cam.F / q[2]; ctx[i ? "lineTo" : "moveTo"](cam.hx + q[0] * k, cam.hy - q[1] * k); }); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); if (bord) { ctx.strokeStyle = c; ctx.lineWidth = bord; ctx.stroke(); } }
    const ligne = (a, b, c, w) => { let p = vue(...a), q = vue(...b); if (p[2] < PROCHE && q[2] < PROCHE) return; if (p[2] < PROCHE || q[2] < PROCHE) { const t = (PROCHE - p[2]) / (q[2] - p[2]), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, PROCHE]; if (p[2] < PROCHE) p = m; else q = m; } const k = cam.F / p[2], l = cam.F / q[2]; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(cam.hx + p[0] * k, cam.hy - p[1] * k); ctx.lineTo(cam.hx + q[0] * l, cam.hy - q[1] * l); ctx.stroke(); };
    const brh = hex(LI.brume[0]), voileD = d => 1 - Math.exp(-Math.pow(d / LI.brume[1], 1.25)), sous = (c, d) => rvb(mix(c, brh, voileD(d)));

    /* --- Où est le sauteur, et comment --- */
    const cadre = (p, inc, roul, cap) => { const c = Math.cos(inc), si = Math.sin(inc), cc = Math.cos(cap || 0), sc = Math.sin(cap || 0), av = [sc * c, si, cc * c], h0 = [-sc * si, c, -cc * si], d0 = [cc, 0, -sc], cr = Math.cos(roul || 0), sr = Math.sin(roul || 0); return { p, av, hau: h0.map((x, i) => x * cr + d0[i] * sr), dro: d0.map((x, i) => x * cr - h0[i] * sr) }; };
    let poseT = POSES.assis; const rouleau = { a: 0 };
    function moi(dt) {
      const col = s.col, ph = s.phase; let R0, but, vit = 9;
      if (ph === "rival") { const v = s.rival.vol, e = s.rival; if (e.t < REG.rival) { const q = Math.max(0, (REG.rival - e.t) * col.v * 0.9), b = col.elan(q); R0 = cadre([0, b.y + 0.05, b.z], -b.a, 0); but = POSES.boule; if (q < 2) but = POSES.pousse; } else if (e.pose < 0) { const an = Math.atan2(v.vy, v.vz); R0 = cadre([0, v.y, v.z], an * 0.55 + 0.04 * Math.sin(tv * 5), 0.05 * Math.sin(tv * 3)); but = e.t < REG.rival + 0.3 ? POSES.pousse : v.y - col.sol(v.z) < 1.2 && e.t > 2 ? POSES.telemark : POSES.vol; } else { R0 = cadre([0, v.y + 0.04, v.z], -col.pente(v.z), 0); but = e.t - e.pose < 0.9 ? POSES.telemark : POSES.gloire; } R0.t = tenueDe(e.r); }
      else if (ph === "choix" || ph === "vent") { const b = col.elan(col.barres[ph === "choix" ? s.sel : s.barre]); R0 = cadre([0, b.y + 0.05, b.z], -b.a * 0.4, 0); but = Object.assign({}, ph === "vent" ? POSES.pret : POSES.assis, { k: -b.a * 0.6 }); if (ph === "choix") but.n = 0.05 + 0.12 * Math.sin(tv * 1.3); }
      else if (ph === "elan") { const e = s.el, b = col.elan(e.q), vb = calme ? 0 : 0.012 * Math.sin(tv * 43) * Math.min(1, e.v / 20); R0 = cadre([0, b.y + 0.05 + vb, b.z], -b.a, 0.02 * Math.sin(tv * 6)); but = e.leve !== null ? POSES.pousse : melPose(POSES.boule, POSES.redresse, e.debout); if (e.leve !== null) vit = 13; }
      else if (ph === "vol") { const v = s.vol, an = Math.atan2(v.vy, v.vz), ec = v.a - v.cx; R0 = cadre([0, v.y, v.z], v.t < 0.25 ? mel(-REG.nez * RAD, an * 0.5, v.t / 0.25) - v.a * 0.3 : an * 0.5 - v.a * 0.42, calme ? 0 : 0.05 * Math.sin(tv * 2.3) + 0.22 * ec * Math.sin(tv * 13)); but = v.perdu ? Object.assign({}, POSES.roule, { t: 0.3 + 0.5 * Math.sin(tv * 9), v: 0.5 * Math.sin(tv * 7) }) : v.t < 0.22 ? POSES.pousse : v.touche ? (v.touche.q >= 0.25 ? POSES.telemark : POSES.bancal) : v.appr >= 0 ? melPose(POSES.vol, POSES.ouvert, doux((v.t - v.appr) / 0.5)) : Math.abs(v.a) > 0.4 ? melPose(POSES.vol, POSES.ouvert, borne((Math.abs(v.a) - 0.4) * 1.5, 0, 0.8)) : POSES.vol; }
      else { const v = s.vol, D = s.dernier, a = col.pente(v.z), t = ph === "recep" ? s.tp : 9; if (D && v.juge && D.r === "chute") { if (v.vs > 3.5 && t < 1.7) { rouleau.a -= v.vs * dt * 0.62; R0 = cadre([0.5 * Math.sin(t * 4), v.y + 0.55 + 0.35 * Math.abs(Math.sin(t * 7)), v.z], rouleau.a, 0.5 * Math.sin(t * 6), 0.7 * Math.sin(t * 3)); but = POSES.roule; } else { R0 = cadre([0.4, v.y + 0.05, v.z], -a * 0.4, 0, -0.5); but = POSES.neige; R0.neige = 1; } } else { R0 = cadre([0, v.y + 0.04, v.z], -a, D && D.r === "bancal" && t < 1.1 && !calme ? 0.2 * Math.sin(t * 11) * (1.1 - t) : 0, ph === "recep" ? 0 : -0.75 * doux((s.tp + 0.3) / 0.8)); but = !v.juge ? POSES.deux : t < 1.15 ? POSES[{ telemark: "telemark", deuxpieds: "deux", bancal: "bancal" }[D.r]] : ph === "recep" ? POSES.glisse : D.pts > 95 || D.gagne ? POSES.gloire : D.r === "telemark" ? POSES.glisse : POSES.depit; if (but === POSES.gloire && !calme) but = Object.assign({}, but, { m: [0.02, 0.5 + 0.08 * Math.sin(tv * 9), 0.24] }); } }
      poseT = fondu > 0.98 ? but : melPose(poseT, but, 1 - Math.exp(-vit * dt)); R0.pose = poseT; R0.t = R0.t || (s.eq ? equipier(s.eq) : MOI1); R0.mine = ph === "vol" && (s.vol.perdu || Math.abs(s.vol.a - s.vol.cx) > 0.6) || R0.neige ? "oh" : but === POSES.depit ? "non" : ""; return R0;
    }
    function viser(M, dt) {
      const ph = s.phase, col = s.col, b = { cap: 0, pl: -0.36, D: 8, F: 390, hx: 180, hy: 300 }; let vif = 4;
      if (ph === "choix") Object.assign(b, { cap: 0.16 * (calme ? 0 : Math.sin(tv * 0.35)) - 0.05, pl: -0.33, D: 7.4, hy: 285, F: 350 }); else if (ph === "vent") Object.assign(b, { pl: -0.38, D: 6.2, hy: 322, F: 370 });
      else if (ph === "elan" || ph === "rival" && s.rival.t < REG.rival) { const a = ph === "elan" ? col.elan(s.el.q).a : 0.3, v = ph === "elan" ? s.el.v / col.v : 1; Object.assign(b, { pl: -0.12 - a * 0.52, D: 5.6 + 0.5 * v, hy: 420, F: 400 - 70 * v }); vif = 5; }
      else if (ph === "vol" || ph === "rival" && s.rival.pose < 0) { const v = ph === "vol" ? s.vol : s.rival.vol, t = ph === "vol" ? s.vol.t : s.rival.t - REG.rival, h = Math.max(0, v.y - col.sol(v.z)), k = doux((t - 0.12) / 0.95), gr = borne(col.K / 120, 0.6, 1.5); Object.assign(b, { cap: mel(0, -1.22 + 0.1 * Math.sin(t * 0.5), k), pl: mel(-0.24, -0.2, k), D: mel(6.2, 7.6 + 0.6 * h * gr, k), F: mel(340, 372, k), hx: mel(180, 150, k), hy: mel(400, 262, k) }); vif = 6; if (ph === "vol" && v.appr >= 0) Object.assign(b, { cap: -1.12, pl: -0.13, D: 6.8, hy: 320 }); }
      else if (ph === "recep" || ph === "rival") Object.assign(b, { cap: -1, pl: -0.15, D: 6.6, F: 370, hx: 165, hy: 385 }), vif = 3; else Object.assign(b, { cap: -0.62, pl: -0.16, D: 6.6, F: 390, hx: 180, hy: 262 }), vif = 2.6;
      const a = fondu > 0.98 ? 1 : 1 - Math.exp(-vif * dt); for (const k in b) cam[k] += (b[k] - cam[k]) * a; cam.x = M.p[0]; cam.y = M.p[1] + 0.85; cam.z = M.p[2]; cadrer();
    }

    /* --- Le monde --- */
    function lointain() {
      const P1 = PANO, k = cam.F / P1.F0, x = cam.hx + (CAP0 - cam.cap) * cam.F, y = cam.hy + Math.tan(CT.pl) * cam.F - P1.hh * k; ctx.fillStyle = LI.ciel[0]; ctx.fillRect(0, 0, W, H); const yb = y + P1.h * k; if (yb < H) { ctx.fillStyle = LI.brume[0]; ctx.fillRect(0, yb - 1, W, H - yb + 2); } if (y > 0) { ctx.fillStyle = LI.ciel[0]; ctx.fillRect(0, 0, W, y + 1); } const x0 = Math.max(0, -x / k), l = Math.min(P1.w - x0, W / k + 2), y0 = Math.max(0, -y / k), hh = Math.min(P1.h - y0, H / k + 2); if (l > 1 && hh > 1) ctx.drawImage(P1.c, x0, y0, l, hh, x + x0 * k, y + y0 * k, l * k, hh * k);
      if (LI.sol && !calme && LI.nuit !== 1) { const sx = cam.hx + (LI.sol[0] * RAD - cam.cap) * cam.F, sy = cam.hy + (Math.tan(CT.pl) - Math.tan(LI.sol[1] * RAD)) * cam.F; if (sx > -90 && sx < W + 90) { lueur(ctx, sx, sy, 130 + 6 * Math.sin(tv), LI.sol[2], 0.3); for (const [u, r, a] of [[0.5, 16, 0.12], [0.85, 30, 0.09], [1.3, 11, 0.14]]) lueur(ctx, sx + (180 - sx) * u * 1.2, sy + (330 - sy) * u * 1.2, r * 1.6, LI.sol[2], a); } }
    }
    const VC = new Float32Array(80 * 12 * 3);
    function monde(M) {
      const S = SC, col = S.col, nv = S.V.length / 3, v = CT.v, o = CT.o, F0 = cam.F, L = [], V3 = S.V;
      for (let i = 0; i < nv; i++) { const a = V3[i * 3] - o[0], b = V3[i * 3 + 1] - o[1], c = V3[i * 3 + 2] - o[2]; VC[i * 3] = a * v[0] + c * v[2]; VC[i * 3 + 1] = a * v[3] + b * v[4] + c * v[5]; VC[i * 3 + 2] = a * v[6] + b * v[7] + c * v[8]; }
      const larges = eco ? 1 : 0; for (const m of S.M) { const a = (m.i * 12 + m.j) * 3, b = a + 3, c = a + 36, d = c + 3, z1 = VC[a + 2], z2 = VC[b + 2], z3 = VC[c + 2], z4 = VC[d + 2], loin = Math.max(z1, z2, z3, z4); if (loin < PROCHE || larges && (m.j === 0 || m.j === 10)) continue; L.push([loin + (m.j === 5 ? 0 : 0.2), 0, m, a, Math.min(z1, z2, z3, z4) < PROCHE]); }
      for (const q of S.O) { const z = (q.x - o[0]) * v[6] + (q.y - o[1]) * v[7] + (q.z - o[2]) * v[8]; if (z > 1.5) L.push([z, 1, q]); }
      piste(L, M); L.sort((a, b) => b[0] - a[0]);
      ctx.lineJoin = "round"; for (const q of L) { if (q[1] === 0) maille(q[2], q[3], q[4], q[0]); else if (q[1] === 1) objet(q[2], q[0]); else q[1](); } void F0; void nv; void col;
    }
    function maille(m, a, pres, d) {
      const c = sous(m.c, d * 0.8); if (pres) { const p = i => [SC.V[i], SC.V[i + 1], SC.V[i + 2]]; face([p(a), p(a + 3), p(a + 39), p(a + 36)], c, 0.8); return; }
      const F0 = cam.F, P0 = i => { const k = F0 / VC[i + 2]; return [cam.hx + VC[i] * k, cam.hy - VC[i + 1] * k]; }, p = P0(a), q = P0(a + 3), r = P0(a + 39), t = P0(a + 36); if (Math.max(p[0], q[0], r[0], t[0]) < -2 || Math.min(p[0], q[0], r[0], t[0]) > W + 2 || Math.min(p[1], q[1], r[1], t[1]) > H + 2 || Math.max(p[1], q[1], r[1], t[1]) < 50) return;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(t[0], t[1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); if (!eco || d < 60) { ctx.strokeStyle = c; ctx.lineWidth = 0.9; ctx.stroke(); }
    }
    function objet(q, d) {
      let t = q.t; if (q.foule !== undefined) { const lev = tv - faceT < 2.6 && !calme; if (lev) t = foule(NOM, q.foule, Math.sin(tv * 5 + q.z) > -0.4 ? 1 : 0); } const k = cam.F / d * q.e, p = pr([q.x, q.y, q.z]), l = t.l * k, h = t.h * k; if (p[0] + l / 2 < 0 || p[0] - l / 2 > W || p[1] < 40 || p[1] - h > H || k < 0.5) return;
      const vo = voileD(d * 0.8); if (q.arbre && d < 80 && SC.ombre && !eco) { const [ox, oz] = SC.ombre, x1 = q.x + ox * q.e, z1 = q.z + oz * q.e; face([[q.x - 1.2, SC.sol(q.x, q.z) + 0.05, q.z - 1], [q.x + 1.2, SC.sol(q.x, q.z) + 0.05, q.z + 1], [x1, SC.sol(x1, z1) + 0.05, z1]], voile(LI.neige[1], 0.5 * (1 - vo))); }
      ctx.globalAlpha = borne(1 - vo * (LI.voile ? 1 : 0.8), 0, 1); ctx.drawImage(t.c, p[0] - l / 2, p[1] - h, l, h); ctx.globalAlpha = 1; if (q.feu) { lueur(ctx, p[0], p[1] - h * 0.93, Math.max(14, 7 * k), LI.feu, 0.85); lueur(ctx, p[0], p[1] - h * 0.93, Math.max(40, 22 * k), LI.feu, 0.28); }
    }
    // La piste d'élan sur ses éprouvettes, puis, sur la piste de réception, les lignes de distance, la limite et les marques.
    function piste(L, M) {
      const col = s.col, prof = p => vue(p[0], p[1], p[2])[2], LQ = [], V0 = 1.25; for (let q = col.haut; q > 0.1; q -= q > 14 ? 5 : 2.4) LQ.push(q); LQ.push(0); const glace = mix(hex(LI.neige[0]), [168, 214, 255], 0.28), gl2 = mix(glace, hex(LI.neige[1]), 0.45), mur = hex(amb("#6B4FC4")), mu2 = hex(amb("#8E72E0")), mu3 = hex(amb("#4A3498"));
      const E = LQ.map(q => col.elan(q)); for (let i = 0; i < LQ.length - 1; i++) {
        const a = E[i], b = E[i + 1], d = Math.max(prof([0, a.y, a.z]), prof([0, b.y, b.z])); if (d < PROCHE) continue; const nez = LQ[i] < 3.2, h1 = 0.62, x0 = V0, x1 = V0 + 0.2;
        L.push([d + 0.6, () => { const cp = [-1, 1]; for (const g of cp) { const dehors = (g * CT.o[0]) > x1; if (dehors) { face([[g * x1, a.y + h1, a.z], [g * x1, b.y + h1, b.z], [g * x1, b.y - 1.3, b.z], [g * x1, a.y - 1.3, a.z]], sous(i % 2 ? mur : mu3, d), 0.6); if (i % 2) face([[g * x1, a.y + 0.3, a.z], [g * x1, b.y + 0.3, b.z], [g * x1, b.y - 0.05, b.z], [g * x1, a.y - 0.05, a.z]], sous(hex(amb(Y)), d)); } }
          face([[-x0, a.y, a.z], [x0, a.y, a.z], [x0, b.y, b.z], [-x0, b.y, b.z]], sous(i % 2 ? glace : mix(glace, gl2, 0.35), d), 0.7); if (nez) face([[-x0, a.y + 0.01, a.z], [x0, a.y + 0.01, a.z], [x0, b.y + 0.01, b.z], [-x0, b.y + 0.01, b.z]], "rgba(60,215,130,.75)"); if (LQ[i + 1] === 0) face([[-x0, b.y + 0.02, b.z - 0.35], [x0, b.y + 0.02, b.z - 0.35], [x0, b.y + 0.02, b.z], [-x0, b.y + 0.02, b.z]], "#D8402B");
          for (const g of cp) { const xr = g * 0.16; face([[xr - 0.07, a.y + 0.015, a.z], [xr + 0.07, a.y + 0.015, a.z], [xr + 0.07, b.y + 0.015, b.z], [xr - 0.07, b.y + 0.015, b.z]], nez ? "rgba(20,110,80,.7)" : rvb(mix(gl2, [90, 130, 200], 0.4))); face([[g * x0, a.y, a.z], [g * x0, b.y, b.z], [g * x0, b.y + h1, b.z], [g * x0, a.y + h1, a.z]], sous(i % 2 ? mu2 : mur, d), 0.6); face([[g * x0, a.y + h1, a.z], [g * x0, b.y + h1, b.z], [g * x1, b.y + h1, b.z], [g * x1, a.y + h1, a.z]], sous([255, 255, 255], d), 0.5); }
          // Le tremplin-éprouvette : l'élan se prend dans un tube de verre.
          if (NOM === "tube" && LQ[i] > 3.5 && d > 1) { const arc = E => { const A = []; for (let j = 0; j <= 8; j++) { const t = PI * j / 8; A.push(pr([-Math.cos(t) * 1.42, E.y + h1 + Math.sin(t) * 2.5, E.z])); } return A; }, A = arc(b); ctx.strokeStyle = "rgba(235,248,255," + (i % 3 ? 0.45 : 0.95) + ")"; ctx.lineWidth = borne(cam.F / d * (i % 3 ? 0.035 : 0.09), 0.8, 7); ctx.beginPath(); A.forEach((p, j) => ctx[j ? "lineTo" : "moveTo"](p[0], p[1])); ctx.stroke(); if (prof([0, a.y, a.z]) > 0.8) { const B = arc(a); for (const [j, al] of [[0, 0.16], [1, 0.42], [2, 0.6], [3, 0.14], [5, 0.2], [6, 0.5], [7, 0.16]]) poly(ctx, [A[j], A[j + 1], B[j + 1], B[j]], "rgba(225,244,255," + al * 0.55 + ")"); } }
          // Des brins de sapin plantés le long de la trace : la vitesse se lit à leur défilement.
          if (!nez && d < 60) for (const g of cp) for (let j = 0; j < 2; j++) { const u = j / 2, y = mel(a.y, b.y, u), z = mel(a.z, b.z, u), p = pr([g * 0.78, y + 0.02, z]); if (p[2] < 3.6) continue; const k = cam.F / p[2] * 0.2; ctx.strokeStyle = sous(hex(amb("#2F7A5A")), p[2]); ctx.lineWidth = Math.max(0.8, k * 0.26); ctx.beginPath(); for (const w of [-0.6, 0, 0.6]) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + w * k, p[1] - k * (1.3 - Math.abs(w) * 0.5)); } ctx.stroke(); }
          const p = pr([-V0, b.y + h1 + 0.1, b.z]), p2 = pr([V0, b.y + h1 + 0.1, b.z]), k = borne(cam.F / d * 0.055, 0.8, 5); if (d > 2) for (const w of [p, p2]) { const c = LQ[i] < 14 ? "#5CF0A0" : LQ[i] < 30 ? Y : LI.nuit ? "#BFD4FF" : "#FFFFFF"; if (LI.nuit) lueur(ctx, w[0], w[1], k * 5, c, 0.5); rond(ctx, w[0], w[1], k, c); } }]);
        // Une éprouvette sur trois mailles : le pied du tremplin.
        if (i % 3 === 1 && LQ[i] > 4) { const yb = SC.sol(0, a.z), yh = a.y - 1.3; if (yh - yb > 1.5) L.push([d + 1.2, () => { const p = pr([0, yh, a.z]), r = pr([0, yb, a.z]), k = cam.F / d * 1.05; if (r[1] < 50 || p[1] > H) return; const li = [O, "#8E6BD8", "#3FB3C9", Y][i % 4], ym = mel(r[1], p[1], 0.55 + 0.1 * Math.sin(i)); ctx.globalAlpha = 1 - voileD(d) * 0.7; boite(ctx, p[0] - k, p[1], 2 * k, r[1] - p[1] + k * 0.6, [0, 0, k, k], "rgba(214,238,255,.55)"); boite(ctx, p[0] - k * 0.86, ym, 1.72 * k, r[1] - ym + k * 0.4, [0, 0, k * 0.86, k * 0.86], lin(ctx, p[0] - k, 0, p[0] + k, 0, [teinte(li, 0.35), li, teinte(li, -0.3)])); ctx.fillStyle = "rgba(255,255,255,.65)"; ctx.fillRect(p[0] - k * 0.62, p[1] + 3, k * 0.24, r[1] - p[1] - 3); ctx.strokeStyle = N; ctx.lineWidth = borne(k * 0.09, 0.6, 2.4); boite(ctx, p[0] - k, p[1], 2 * k, r[1] - p[1] + k * 0.6, [0, 0, k, k]); ctx.stroke(); boite(ctx, p[0] - k * 1.2, p[1] - k * 0.2, 2.4 * k, k * 0.4, k * 0.15, "#E9F5FF"); ctx.stroke(); ctx.globalAlpha = 1; }]); }
      }
      { const ds = prof([0, 0, 0]); if (ds > PROCHE) L.push([ds + 0.3, () => { const yb = col.sol(0); face([[-1.45, 0.55, 0], [1.45, 0.55, 0], [1.45, yb, -0.4], [-1.45, yb, -0.4]], amb("#5B3FB0")); }]); }
      // Les lignes : tous les 10 m, le point K en rouge, la limite en bleu.
      const w = z => SC.larg(z), bande = (m0, m1, c, dd) => { const z0 = col.zDe(m0), z1 = col.zDe(m1), d = prof([0, col.sol((z0 + z1) / 2), (z0 + z1) / 2]); if (Math.max(prof([0, col.sol(z0), z0]), prof([0, col.sol(z1), z1])) < PROCHE) return; L.push([d + (dd || 0), () => face([[-w(z0), col.sol(z0) + 0.04, z0], [w(z0), col.sol(z0) + 0.04, z0], [w(z1), col.sol(z1) + 0.04, z1], [-w(z1), col.sol(z1) + 0.04, z1]], c)]); };
      const pas10 = col.K > 150 ? 20 : 10; if (!SC.marques) SC.marques = [];
      for (let m = pas10 * 2; m < col.hs * 1.3; m += pas10) { bande(m - 0.12, m + 0.12, voile(LI.neige[1], 0.95), -1); const z = col.zDe(m), x = -w(z) - 1.4, d = prof([x, col.sol(z), z]); if (d > 2.5 && d < 150) L.push([d, () => { const p = pr([x, SC.sol(x, z) + 1.5, z]), k = cam.F / d; if (k < 2.2) return; ctx.fillStyle = "#5B4A8C"; ctx.fillRect(p[0] - k * 0.05, p[1], k * 0.1, k * 1.6); boite(ctx, p[0] - k * 0.85, p[1] - k * 0.5, k * 1.7, k * 1, k * 0.16, m >= col.K ? O : N); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = Math.max(0.6, k * 0.05); ctx.stroke(); mots(ctx, m, p[0], p[1] + k * 0.03, k * 0.72, "#FFFFFF"); }]); }
      bande(col.K - 0.35, col.K + 0.35, "rgba(224,50,38,.92)", -1.2); bande(col.hs - 0.35, col.hs + 0.35, "rgba(40,110,235,.92)", -1.2);
      if (s.cible) { const r = col.K * 0.055; bande(s.cible - r * 2, s.cible + r * 2, "rgba(236,213,103,.38)", -1.4); bande(s.cible - r, s.cible + r, "rgba(236,160,40,.6)", -1.5); bande(s.cible - 0.8, s.cible + 0.8, "rgba(216,64,43,.95)", -1.6); }
      if (T.jeu === "duel" && s.phase !== "rival" && s.rival) marque(L, s.rival.d, s.rival.r.court, s.rival.r.a); if (T.jeu === "monte" && s.sauts.length && s.phase !== "recep" && s.phase !== "jury") marque(L, s.sauts[s.sauts.length - 1].d, "à battre", O);
      // Le point de chute prévu, pendant le vol : une ligne claire qui avance ou recule avec l'équilibre.
      if (s.phase === "vol" && s.vol.prevu > 0 && s.vol.t > 0.5 && !s.vol.perdu) { const m = maintenant.d = maintenant.d ? mel(maintenant.d, s.vol.prevu, 0.12) : s.vol.prevu; bande(m - 0.3, m + 0.3, "rgba(92,240,160,.85)", -1.8); } else if (s.phase !== "vol") maintenant.d = 0;
      // Grains de neige et rainures de la dameuse : la vitesse se lit au sol.
      const zc = M.p[2]; if (zc > -20) L.push([PROCHE + 0.02 + Math.max(0, prof([0, col.sol(Math.max(0, zc)), zc]) - 0.5), () => { ctx.lineCap = "butt"; const pasz = 7; for (const x of [-0.85, -0.68, -0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5, 0.68, 0.85]) for (let i = -2; i < 7; i++) { const z0 = Math.max(0.3, (Math.floor(zc / pasz) + i) * pasz), z1 = z0 + pasz; if (z1 > col.fin) continue; ligne([x * w(z0), col.sol(z0) + 0.03, z0], [x * w(z1), col.sol(z1) + 0.03, z1], voile(LI.neige[1], 0.34), 1.1); } for (const q of SC.grains) { if (Math.abs(q[1] - zc) > 45) continue; const p = vue(q[0], SC.sol(q[0], q[1]) + 0.03, q[1]); if (p[2] < 1.4) continue; const k = cam.F / p[2]; ell(ctx, cam.hx + p[0] * k, cam.hy - p[1] * k, Math.max(0.7, q[2] * k * 1.9), Math.max(0.5, q[2] * k * 0.6), voile(LI.neige[1], 0.62)); } }]);
      // La vapeur des autoclaves : des colonnes qui montent de la pente, là où il faut suivre le repère.
      if (s.phase === "vol") for (const o of s.vol.cols) if (o.z && !o.pris) { const d = prof([0, o.y, o.z]); if (d > 1) L.push([d + 0.8, () => { const yb = col.sol(o.z), ht = o.y - yb + 5; for (let i = 0; i < 9; i++) { const u = calme ? i / 9 : (i / 9 + tv * 0.22) % 1, p = pr([0.9 * Math.sin(u * 7 + i), yb + u * ht, o.z]), k = cam.F / d * (1.1 + 1.7 * u); ctx.globalAlpha = 0.62 * Math.sin(PI * Math.min(1, u * 1.1 + 0.1)); ctx.drawImage(NUEE(), p[0] - k, p[1] - k, 2 * k, 2 * k); } ctx.globalAlpha = 1; }]); }
      ombre(L, M); if (s.phase === "choix" || s.phase === "vent") { const b = col.elan(col.barres[s.phase === "choix" ? s.sel : s.barre]), d = prof([0, b.y + 0.5, b.z]); L.push([d + 0.35, () => { const c = BARRES[s.phase === "choix" ? s.sel : s.barre][1], f = [1.4, b.y + 0.62, b.z - 0.55]; face([[-1.4, f[1], f[2]], [1.4, f[1], f[2]], [1.4, f[1], f[2] + 0.28], [-1.4, f[1], f[2] + 0.28]], teinte(c, 0.25)); face([[-1.4, f[1], f[2]], [1.4, f[1], f[2]], [1.4, f[1] - 0.24, f[2]], [-1.4, f[1] - 0.24, f[2]]], c); }]); }
    }
    function marque(L, m, t, c) { const col = s.col, z = col.zDe(m), x = -SC.larg(z), d = vue(x, col.sol(z), z)[2], d0 = vue(0, col.sol(z), z)[2]; if (d0 > PROCHE) L.push([d0 - 1.7, () => face([[-SC.larg(z), col.sol(z) + 0.05, z - 0.25], [SC.larg(z), col.sol(z) + 0.05, z - 0.25], [SC.larg(z), col.sol(z) + 0.05, z + 0.25], [-SC.larg(z), col.sol(z) + 0.05, z + 0.25]], voile(c, 0.95))]); if (d > 2) L.push([d - 0.4, () => { const p = pr([x + 0.8, col.sol(z), z]), k = cam.F / d; if (k < 1.5) return; ctx.strokeStyle = N; ctx.lineWidth = Math.max(1, k * 0.09); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 3 * k); ctx.stroke(); const fl = Math.sin(tv * 6) * 0.12 * k; poly(ctx, [[p[0], p[1] - 3 * k], [p[0] + 2.6 * k, p[1] - 2.7 * k + fl], [p[0], p[1] - 1.9 * k]], c); ctx.stroke(); if (k > 9) { ctx.lineWidth = 3; ctx.font = "800 11px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "left"; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.strokeText(t, p[0] + 4, p[1] - 3.4 * k); mots(ctx, t, p[0] + 4, p[1] - 3.4 * k, 11, N, "left"); } }]); }
    function ombre(L, M) {
      const col = s.col, z = M.p[2], deck = z < 0, yb = deck ? SC.yElan(z) : col.sol(z), h = Math.max(0, M.p[1] - yb), d = vue(0, yb, z)[2]; if (d < PROCHE) return; L.push([Math.max(PROCHE, d - 2), () => { const a = borne(0.42 - h * 0.018, 0.12, 0.42), l = 1.7, w = 0.36 + (s.phase === "vol" ? 0.35 : 0), an = deck ? 0 : col.pente(z), P1 = []; for (let i = 0; i < 14; i++) { const t = i / 14 * 2 * PI, zz = z + l * Math.cos(t), x = w * Math.sin(t) + M.p[0]; P1.push([x, (zz < 0 ? SC.yElan(zz) : col.sol(zz)) + 0.05, zz]); } void an; face(P1, "rgba(30,24,90," + a + ")"); }]);
    }

    /* --- Les effets : neige, poudreuse, rafales, lumière --- */
    const jet = (p, n, v, o) => { if (calme && n > 6) n = 6; for (let i = 0; i < n && poudre.length < 170; i++) poudre.push(Object.assign({ x: p[0] + (Math.random() - 0.5) * 0.8, y: p[1], z: p[2] + (Math.random() - 0.5) * 0.8, vx: (Math.random() - 0.5) * v, vy: Math.random() * v * 0.7, vz: v * (0.2 + Math.random() * 0.7), t: 0, d: 0.5 + Math.random() * 0.8, r: 0.1 + Math.random() * 0.24 }, o)); };
    function particules(dt, M) {
      const v = s.phase === "elan" ? s.el.v : s.vol && s.vol.vs || s.phase === "rival" && s.rival.pose >= 0 && s.rival.vz || 0; if (!calme && (s.phase === "elan" && v > 7 || (s.phase === "recep" || s.phase === "jury" || s.phase === "rival") && v > 3) && Math.random() < dt * (eco ? 14 : 34)) jet([M.p[0], M.p[1] + 0.05, M.p[2] - 1], 1, 2.2, { vz: v * 0.45 });
      for (let i = poudre.length - 1; i >= 0; i--) { const p = poudre[i]; p.t += dt; if (p.t > p.d) { poudre.splice(i, 1); continue; } p.vy -= 4.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const so = p.z < 0 ? SC.yElan(p.z) : s.col.sol(p.z); if (p.y < so && !p.or) { p.y = so; p.vz *= 0.86; p.vy = 0; } }
    }
    function voirPoudre() { for (const p of poudre) { const q = pr([p.x, p.y, p.z]); if (q[2] < 1) continue; const k = cam.F / q[2], u = p.t / p.d; if (p.or) lueur(ctx, q[0], q[1], k * p.r * 2.4 * (1 - u) + 2, p.or, 0.9 * (1 - u)); else { const r = Math.min(46, k * p.r * (1.2 + 2.6 * u)); ctx.globalAlpha = 0.85 * (1 - u); ctx.drawImage(NUEE(), q[0] - r, q[1] - r, 2 * r, 2 * r); ctx.globalAlpha = 1; } } }
    let souffleV = 0;
    function effets(dt) {
      // La rafale annoncée, puis présente : des traits de neige qui filent dans son sens.
      let f = 0, an = 0; const v = s.vol; if (s.phase === "vol" && !v.perdu) for (const r of v.raf) { if (v.t > r.t - 0.45 && v.t < r.t + r.d) { f = Math.sign(r.f) * Math.min(1.4, 0.45 + Math.abs(r.f) * 0.6); an = v.t < r.t ? 1 : 2; } }
      if (f) { souffleV = f; } else souffleV *= Math.exp(-dt * 4); if (Math.abs(souffleV) > 0.12) { ctx.lineCap = "round"; ctx.lineWidth = 2.2; ctx.strokeStyle = "rgba(255,255,255," + Math.min(0.85, Math.abs(souffleV) * 0.8) + ")"; ctx.beginPath(); const sg = Math.sign(souffleV); for (let i = 0; i < 17; i++) { const g = flocs[i], x = calme ? g[0] * W : ((g[0] * 480 + sg * tv * (420 + 260 * g[2])) % 480 + 480) % 480 - 60, y = 90 + g[1] * 360, l = 20 + 26 * g[2]; ctx.moveTo(x, y); ctx.lineTo(x + sg * l, y + 3 * Math.sin(tv * 3 + i)); } ctx.stroke(); }
      if (s.phase === "elan" && !calme) { const u = borne((s.el.v / s.col.v - 0.45) * 1.6, 0, 1); if (u > 0.05) { ctx.strokeStyle = "rgba(255,255,255," + 0.32 * u + ")"; ctx.lineWidth = 1.8; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = flocs[i][3], q = ((tv * 1.9 + flocs[i][0] * 3) % 1), r0 = 120 + 250 * q; ctx.moveTo(180 + Math.cos(a) * r0, 300 + Math.sin(a) * r0); ctx.lineTo(180 + Math.cos(a) * (r0 + 40 * u), 300 + Math.sin(a) * (r0 + 40 * u)); } ctx.stroke(); } }
      if (LI.flocons && !eco) { const n = Math.round(90 * LI.flocons), vx = s.phase === "vol" ? -150 : s.phase === "elan" ? 0 : -18, vy = s.phase === "elan" ? 260 : 62; ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.beginPath(); for (let i = 0; i < n; i++) { const g = flocs[i], k = 0.5 + g[2]; let x = g[0] * W + (calme ? 0 : tv * vx * k) + 12 * Math.sin(tv * 1.2 + g[3]), y = g[1] * 600 + (calme ? 0 : tv * vy * k); x = (x % W + W) % W; y = 58 + (y % 590 + 590) % 590; ctx.moveTo(x + 2, y); ctx.arc(x, y, 0.7 + g[2] * 1.3, 0, 6.3); } ctx.fill(); }
      if (LI.voile) { ctx.fillStyle = lin(ctx, 0, 58, 0, H, [voile(LI.brume[0], 0.12), voile(LI.brume[0], 0.34), voile(LI.brume[0], 0.1)]); ctx.fillRect(0, 58, W, H); if (!calme) for (let i = 0; i < 5; i++) { const x = ((i * 130 + tv * (14 + i * 5)) % 620) - 130; ctx.save(); ctx.globalAlpha = 0.4; ctx.translate(x, 210 + i * 62); ctx.scale(2.6, 0.5); const q = ctx.createRadialGradient(0, 0, 0, 0, 0, 70); q.addColorStop(0, voile(LI.brume[0], 0.75)); q.addColorStop(1, voile(LI.brume[0], 0)); ctx.fillStyle = q; ctx.fillRect(-70, -70, 140, 140); ctx.restore(); } }
      // Une colonne de vapeur bien prise, une réussite : un halo, une seule fois, sans clignoter.
      const b = (tv - boost) / 0.9; if (b < 1) { const p = pr([cam.x, cam.y - 0.4, cam.z]); ctx.save(); ctx.globalAlpha = 1 - b; for (let i = 0; i < 6; i++) ell(ctx, p[0] + (i - 2.5) * 22, p[1] + 60 - b * 90 + 8 * (i % 2), 16 + 16 * b, 20 + 14 * b, "rgba(255,255,255,.35)"); ctx.restore(); if (!calme) lueur(ctx, p[0], p[1], 120, "#A8FFD8", 0.6 * (1 - b)); }
      const g = (tv - gloire) / 2.2; if (g < 1 && !calme) { lueur(ctx, 180, 220, 280, "#FFD88A", 0.42 * Math.sin(PI * g)); for (let i = 0; i < 40; i++) { const q = flocs[i], x = (q[0] * W + 24 * Math.sin(tv * 2 + i) + W) % W, y = 58 + ((q[1] + g * (0.6 + q[2] * 0.4)) % 1) * 320; ctx.save(); ctx.translate(x, y); ctx.rotate(tv * 3 + i); ctx.fillStyle = PUBLIC[i % 8]; ctx.fillRect(-3, -1.6, 6, 3.2); ctx.restore(); } } void an;
    }

    /* --- Le tableau et les repères --- */
    const police = px => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; };
    const pastille = (t, y, px, fond, c, x) => { police(px); const l = ctx.measureText(t).width + px * 1.7; boite(ctx, (x || 180) - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95, fond); texte(ctx, t, x || 180, y + 0.5, px, c || C); };
    const NUIT = "rgba(38,7,109,.9)";
    function tableau() {
      ctx.fillStyle = lin(ctx, 0, 0, 0, 58, ["#1D0557", "#320F86"]); ctx.fillRect(0, 0, W, 58); const no = Math.min(T.nb, s.i + 1); texte(ctx, no + " sur " + T.nb, 12, 18, 18, Y, "left"); texte(ctx, T.jeu === "duel" ? "duel" : "saut", 12, 36, 10.5, P, "left");
      if (T.jeu === "duel") { texte(ctx, s.gagnes + " à " + s.perdus, 180, 19, 24, C); texte(ctx, "duels gagnés, duels perdus", 180, 37, 10.5, P); for (let i = 0; i < 3; i++) rond(ctx, 156 + i * 24, 49, 4, i < s.sauts.length ? s.sauts[i].gagne ? VERT : "#FF7A5C" : "rgba(255,251,242,.25)"); }
      else { const ok = s.total >= s.but; texte(ctx, virgule(s.total), 180, 19, 24, ok ? VERT : C); texte(ctx, s.riv ? "points, " + (s.sauts.length ? rang(place(s, s.sauts.length)) + " sur " + (s.riv.length + 1) : "en route") : "points sur " + virgule(T.obj), 180, 37, 10.5, P); const mx = Math.max(T.max, s.but * 1.18), x = 12, l = 336; boite(ctx, x, 46, l, 6, 3, "rgba(255,251,242,.2)"); boite(ctx, x, 46, Math.max(6, l * borne(s.total / mx, 0, 1)), 6, 3, ok ? VERT : Y); if (!s.riv) { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x + l * s.but / mx - 1, 43, 2, 12); } }
      const v = s.vol, d = s.phase === "vol" && v.t > 0.2 ? s.col.dist(Math.max(0, v.z)) : s.phase === "recep" && s.dernier && v.juge ? s.dernier.d : null; if (s.phase === "elan") { texte(ctx, Math.round(s.el.v * 3.6 * 0.98), 348, 18, 20, C, "right"); texte(ctx, "km/h", 348, 36, 10.5, P, "right"); } else if (d !== null) { texte(ctx, virgule(d, s.phase === "recep" ? undefined : 0) + " m", 348, 18, 20, d >= s.col.K ? VERT : C, "right"); texte(ctx, "K à " + s.col.K + " m", 348, 36, 10.5, P, "right"); } else { texte(ctx, s.cible ? s.cible + " m" : "K " + s.col.K, 348, 18, 20, C, "right"); texte(ctx, s.cible ? "cible" : "tremplin", 348, 36, 10.5, P, "right"); }
    }
    // Deux chevrons qui se referment sur les skis : le même repère pour l'impulsion et pour la réception.
    function chevrons(M) {
      const a = attendu(s); if (a.t !== "leve" && a.t !== "touche" || clos) return; const max = a.t === "leve" ? 0.95 : 1, u = borne(a.dans / max, 0, 1.2); if (u >= 1.05 || a.dans < -0.2) return; let al = borne((1.05 - u) * 6, 0, 1); if (T.jeu === "brume") al *= borne((a.dans - 0.3) / 0.16, 0, 1); if (al < 0.02) return;
      const p = pr([M.p[0], M.p[1] + 0.35, M.p[2]]), ok = Math.abs(a.dans) < REG.fen * facteur(s) * 1.1, e = 30 + 118 * Math.max(0, u), c = ok ? VERT : a.t === "leve" ? Y : "#FFFFFF"; ctx.save(); ctx.globalAlpha = al; ctx.lineCap = ctx.lineJoin = "round"; for (const [w, k] of [[11, N], [6.5, c]]) { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.beginPath(); for (const g of [-1, 1]) if (a.t === "leve") { ctx.moveTo(p[0] + g * (e + 14), p[1] - 20); ctx.lineTo(p[0] + g * e, p[1]); ctx.lineTo(p[0] + g * (e + 14), p[1] + 20); } else { ctx.moveTo(p[0] - 24, p[1] + g * (e * 0.8 + 12)); ctx.lineTo(p[0], p[1] + g * e * 0.8); ctx.lineTo(p[0] + 24, p[1] + g * (e * 0.8 + 12)); } ctx.stroke(); } if (ok && !calme) lueur(ctx, p[0], p[1], 70, "#7CFFC0", 0.6); ctx.restore();
    }
    // L'éprouvette à bulle : l'équilibre en vol. La bulle doit rester sur le repère.
    function eprouvette() {
      const v = s.vol; if (s.phase !== "vol" || v.perdu || v.appr >= 0 || v.t < 0.15) return; const y = 548, l = 292, x0 = 180 - l / 2, k = 118, e = Math.abs(v.a - v.cx), c = e < REG.zone * 1.15 ? VERT : e < 0.55 ? Y : "#FF7A5C";
      ctx.save(); boite(ctx, x0 - 8, y - 25, l + 16, 50, 25, "rgba(38,7,109,.78)"); boite(ctx, x0, y - 17, l, 34, 17, lin(ctx, 0, y - 17, 0, y + 17, ["#FFD9BE", O, "#B94A16"])); ctx.save(); boite(ctx, x0, y - 17, l, 34, 17); ctx.clip(); const cx = 180 + v.cx * k, z = REG.zone * k * 1.25 + 13; ctx.fillStyle = "rgba(30,150,95,.55)"; ctx.fillRect(cx - z, y - 17, 2 * z, 34); ctx.fillStyle = "#FFFFFF"; ctx.fillRect(cx - z - 1.5, y - 17, 3, 34); ctx.fillRect(cx + z - 1.5, y - 17, 3, 34); for (const g of [-1, 1]) { ctx.fillStyle = "rgba(200,30,20,.5)"; ctx.fillRect(180 + g * k * 1.02 - (g < 0 ? 40 : 0), y - 17, 40, 34); }
      const bx = 180 + v.a * k, et = borne(Math.abs(v.va) * 3, 0, 7); ell(ctx, bx, y, 16 + et, 12, "rgba(255,255,255,.95)"); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); ell(ctx, bx - 5, y - 4, 5, 3, "#FFFFFF"); ell(ctx, bx + 3, y + 4, 8, 3, voile(c, 0.7)); ctx.restore(); ctx.fillStyle = "rgba(255,255,255,.5)"; boite(ctx, x0 + 12, y - 13, l - 24, 4, 2, "rgba(255,255,255,.5)"); ctx.strokeStyle = c; ctx.lineWidth = 3; boite(ctx, x0, y - 17, l, 34, 17); ctx.stroke();
      const f = v.raf.find(r => v.t > r.t - 0.45 && v.t < r.t + r.d); if (f) { const g = Math.sign(f.f), xb = g > 0 ? x0 + 6 : x0 + l - 6, d = calme ? 0 : (tv * 60) % 14; ctx.lineCap = ctx.lineJoin = "round"; for (const [w, q] of [[8, N], [4, "#FFFFFF"]]) { ctx.strokeStyle = q; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < 3; i++) { const X = xb + g * (i * 14 + d - 8); ctx.moveTo(X, y - 46); ctx.lineTo(X + g * 8, y - 38); ctx.lineTo(X, y - 30); } ctx.stroke(); } }
      // Le doigt, sous l'éprouvette : ce qu'il corrige.
      boite(ctx, 110, 588, 140, 8, 4, "rgba(38,7,109,.55)"); rond(ctx, 180 + s.u * 62, 592, 11, s.tenu || clavier || !tactile ? Y : "rgba(255,251,242,.5)"); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
    }
    // Le vent : un cadran, ou, quand il manque, la seule manche à air. À gauche de l'écran la vallée souffle : vent de face.
    function vent() {
      const w = ventA(s, s.tp), [m, a] = [s.v.m, s.v.a], u = borne(w / (Math.abs(a) + 0.5), -1, 1), y = 486, rest = 1 - s.tp / REG.vent; const fa = T.jeu === "fanion", yh = fa ? 104 : 34; boite(ctx, 16, y - yh, 328, 94 + yh, 20, "rgba(38,7,109,.9)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); void m;
      // La manche à air : elle se tend vers la gauche par vent de face, vers la droite par vent de dos, et pend quand rien ne souffle.
      const px = T.jeu === "fanion" ? 180 : 62, L0 = T.jeu === "fanion" ? 104 : 38, f = Math.abs(u), an = mel(1.45, 0.05, Math.pow(f, 0.6)), sg = w >= 0 ? -1 : 1, R0 = T.jeu === "fanion" ? 13 : 8, pt = y - (fa ? 80 : 16); ctx.strokeStyle = C; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(px, y + 32); ctx.lineTo(px, pt - 6); ctx.stroke(); const fl = calme ? 0 : (0.1 + 0.1 * f) * Math.sin(tv * (5 + 6 * f)); ctx.save(); ctx.translate(px, pt); ctx.scale(sg, 1); ctx.rotate(an + fl); for (let i = 0; i < 5; i++) { const a0 = i / 5, a1 = (i + 1) / 5, r0 = R0 * (1 - a0 * 0.5), r1 = R0 * (1 - a1 * 0.5), dy = calme ? 0 : Math.sin(tv * 8 - i) * 2.4 * a0; poly(ctx, [[L0 * a0, -r0 + dy], [L0 * a1, -r1 + dy], [L0 * a1, r1 + dy], [L0 * a0, r0 + dy]], i % 2 ? "#FFFBF2" : O); } ctx.restore();
      if (T.jeu !== "fanion") {
        const x = 112, l = 214; boite(ctx, x, y - 8, l, 18, 9, lin(ctx, x, 0, x + l, 0, ["#D8402B", [0.42, "#E9A23B"], [0.62, "#9CCB5A"], "#2FBF7A"])); const X = x + l / 2 + u * (l / 2 - 8); poly(ctx, [[X - 9, y - 24], [X + 9, y - 24], [X, y - 8]], C); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(X - 1.5, y - 8, 3, 18); texte(ctx, "de dos", x + 2, y + 24, 11, P, "left"); texte(ctx, "de face", x + l - 2, y + 24, 11, VERT, "right"); texte(ctx, virgule(Math.abs(w), 1) + " m/s", x + l / 2, y + 24, 12.5, C);
      } else { texte(ctx, "vent de face", 62, y - 86, 12, VERT); texte(ctx, "vent de dos", 300, y - 86, 12, P); }
      texte(ctx, tactile && !clavier ? "Vent de face : touchez et gardez le doigt posé" : "Vent de face : appuyez et gardez appuyé", 180, y + 52, 12.5, C); boite(ctx, 32, y + 72, 296, 7, 3.5, "rgba(255,251,242,.2)"); boite(ctx, 32, y + 72, 296 * borne(rest, 0, 1), 7, 3.5, rest < 0.3 ? O : Y);
    }
    const CX0 = 10, CL = 110, CP = 115, CY1 = 436, CH = 152;
    function cartes() {
      const u = calme ? 1 : doux(s.tp / 0.25), t = s.tp; ctx.save(); ctx.translate(0, (1 - u) * 60); ctx.globalAlpha = u; const e = s.eq; if (e) { boite(ctx, 40, 362, 280, 38, 14, NUIT); rond(ctx, 60, 381, 11, e.a); ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, e.nom, 80, 373, 13.5, Y, "left"); texte(ctx, e.dit, 80, 389, 11, C, "left"); }
      pastille(s.cible ? "Cible : " + s.cible + " m. Quelle barre ?" : T.jeu === "duel" ? s.rival.r.nom + " : " + virgule(s.rival.pts) + " points" : T.trs ? "Tremplin K " + s.col.K + " : choisissez votre barre" : s.riv && s.i === T.nb - 1 ? manque() : s.i === T.nb - 1 && s.i ? manque() : "Choisissez votre barre de départ", 418, 13, NUIT, Y);
      BARRES.forEach(([n, c, d], i) => { const x = CX0 + i * CP, on = s.sel === i; boite(ctx, x, CY1, CL, CH, 14, c); boite(ctx, x + 3, CY1 + 22, CL - 6, CH - 25, [4, 4, 11, 11], "#FBF7FF"); if (on) { ctx.strokeStyle = Y; ctx.lineWidth = 3.4; boite(ctx, x - 1, CY1 - 1, CL + 2, CH + 2, 15); ctx.stroke(); } texte(ctx, n, x + CL / 2, CY1 + 12.5, n.length > 12 ? 10.2 : 12, "#FFFFFF");
        // Le tremplin de profil, et la barre à sa hauteur.
        ctx.save(); boite(ctx, x + 7, CY1 + 27, CL - 14, 58, 8, lin(ctx, 0, CY1 + 27, 0, CY1 + 85, ["#8CC6F2", "#E4F4FC"])); ctx.clip(); const X = q => x + 14 + q * 60, Y0 = q => CY1 + 34 + 40 * (1 - Math.pow(1 - q, 1.7)); ctx.beginPath(); ctx.moveTo(X(-0.2), CY1 + 90); ctx.lineTo(X(-0.2), Y0(0) - 6); for (let q = 0; q <= 1.001; q += 0.1) ctx.lineTo(X(q), Y0(q)); ctx.lineTo(X(1.04), CY1 + 90); ctx.closePath(); ctx.fillStyle = "#6B4FC4"; ctx.fill(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3.4; ctx.beginPath(); for (let q = 0; q <= 1.001; q += 0.1) ctx[q ? "lineTo" : "moveTo"](X(q), Y0(q)); ctx.stroke(); [0.5, 0.27, 0.04].forEach((q, j) => { ctx.strokeStyle = j === i ? c : "rgba(38,7,109,.28)"; ctx.lineWidth = j === i ? 5 : 2.5; ctx.beginPath(); ctx.moveTo(X(q), Y0(q) - 1); ctx.lineTo(X(q), Y0(q) - (j === i ? 12 : 8)); ctx.stroke(); }); ctx.setLineDash([3, 4]); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(1.05), Y0(1)); ctx.quadraticCurveTo(X(1.2 + i * 0.05), Y0(1) - 3 - i, X(1.3 + i * 0.12), Y0(1) + 8); ctx.stroke(); ctx.restore();
        texte(ctx, s.col.vitesses[i] + " km/h", x + CL / 2, CY1 + 98, 15.5, N); texte(ctx, d, x + CL / 2, CY1 + 114, 10.5, "#5B4A8C"); boite(ctx, x + 10, CY1 + 124, CL - 20, 21, 10, c); texte(ctx, ["vol calme", "équilibré", "loin, secoué"][i], x + CL / 2, CY1 + 135, 11.5, "#FFFFFF"); });
      const v = 1 - t / REG.choix; boite(ctx, 12, CY1 + CH + 10, 336, 5, 2.5, "rgba(38,7,109,.4)"); boite(ctx, 12, CY1 + CH + 10, 336 * borne(v, 0, 1), 5, 2.5, v < 0.3 ? O : Y); ctx.restore();
    }
    const manque = () => { const v = Math.max(0, Math.ceil((s.but - s.total + (s.riv ? 0.5 : 0)) * 2) / 2); return v ? "Dernier saut : il faut " + virgule(v) + " points" : "Dernier saut : objectif déjà atteint"; };
    function consignes() {
      const a = attendu(s), t = tactile && !clavier; let k = null; if (s.phase === "elan") k = s.el.leve !== null ? null : s.tenu ? (a.dans < 1.6 ? (t ? "Levez le doigt au nez du tremplin" : "Relâchez au nez du tremplin") : (t ? "Gardez le doigt posé : accroupi" : "Gardez appuyé : accroupi")) : (t ? "Reposez le doigt : vous freinez" : "Appuyez encore : vous freinez"); else if (a.t === "glisse" && !s.vol.perdu) k = t ? (s.tenu ? "Glissez : ramenez la bulle au repère" : "Posez le doigt et glissez") : clavier ? "Flèches : ramenez la bulle au repère" : "Souris à gauche, à droite : la bulle"; else if (a.t === "touche") k = t ? (s.tenu ? "Levez le doigt, puis touchez au sol" : "Touchez quand les chevrons se ferment") : clavier ? "Espace quand les chevrons se ferment" : "Cliquez quand les chevrons se ferment"; else if (s.phase === "rival") k = s.rival.r.nom + (s.rival.pose >= 0 ? " : " + virgule(s.rival.d) + " m, " + virgule(s.rival.pts) + " points" : " s'élance"); if (k) pastille(k, H - 20, k.length > 38 ? 12 : 13.5, NUIT);
    }

    /* --- Le jury : cinq flacons, dont la plus haute et la plus basse note sont retirées --- */
    function jury() {
      const D = s.dernier, t = s.phase === "jury" ? s.tp : 9, u = calme ? 1 : doux(t / 0.3), y0 = 372; ctx.save(); ctx.translate(0, (1 - u) * 280); boite(ctx, 6, y0, 348, 262, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); const bon = D.r === "telemark"; texte(ctx, comment, 180, y0 + 20, comment.length > 30 ? 13.5 : 16, bon ? VERT : Y);
      const tri = D.notes.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), garde = tri.slice(1, 4).map(q => q[1]); ctx.fillStyle = "#4A2FA0"; ctx.fillRect(8, y0 + 100, 344, 7); for (let i = 0; i < 5; i++) { const x = 42 + i * 69, n = D.notes[i], v = calme || t > 0.25 + i * 0.12, hors = t > 1 && !garde.includes(i); ctx.save(); ctx.globalAlpha = hors ? 0.5 : 1; ctx.save(); ctx.translate(x - 13, y0 + 79 + (calme ? 0 : Math.sin(tv * 3 + i) * 1.4)); flacon(ctx, i, 19, n >= 17 ? 1 : n < 12 ? -1 : 0); ctx.restore(); if (v) { ctx.strokeStyle = "#D9C7FF"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x + 17, y0 + 76); ctx.lineTo(x + 17, y0 + 98); ctx.stroke(); boite(ctx, x - 1, y0 + 48, 37, 28, 7, "#FFFDF6"); ctx.strokeStyle = N; ctx.lineWidth = 2.2; ctx.stroke(); texte(ctx, virgule(n), x + 17.5, y0 + 62.5, 14.5, n >= 17 ? "#1E7850" : n < 12 ? "#C93A22" : N); } ctx.restore(); }
      const li = (x, a, b, c) => { texte(ctx, a, x, y0 + 130, 21, c || C); texte(ctx, b, x, y0 + 149, 10.5, P); }; if (t > 0.6) { li(66, virgule(D.d) + " m", s.cible ? (D.ecart ? virgule(Math.abs(D.ecart)) + " m " + (D.ecart > 0 ? "trop long" : "trop court") : "plein centre") : D.d >= s.col.K ? "au-delà du point K" : "point K : " + s.col.K + " m", D.d >= s.col.K && !s.cible ? VERT : C); li(180, virgule(D.long), s.cible ? "points de cible" : "points de longueur"); li(294, virgule(D.style), s.cible ? "de style, à moitié" : "points de style"); }
      if (t > 0.95) { const e = calme ? 1 : 1 + 0.25 * Math.max(0, 1 - (t - 0.95) / 0.2); ctx.save(); ctx.translate(180, y0 + 180); ctx.scale(e, e); texte(ctx, "+ " + virgule(D.pts) + " points", 0, 0, 27, bon ? VERT : C); ctx.restore();
        let b = D.r === "chute" ? (D.over > 0.03 && !s.vol.perdu ? "Posé après la ligne bleue : trop long, baissez la barre" : "Chute : la moitié des points") : D.mult > 1 ? "Saut plus long : points x " + virgule(D.mult, 1) : D.imp < 0.4 ? "Impulsion manquée : levez le doigt sur la bande verte" : D.r === "deuxpieds" ? "Sans télémark : touchez à la réception" : D.r === "bancal" ? "Télémark touché trop tôt ou trop tard" : D.err > 0.35 ? "Bulle trop loin du repère : le vol raccourcit" : D.imp >= 0.999 && D.q >= 0.999 ? "Impulsion et télémark parfaits" : "Vent choisi : " + virgule(Math.abs(s.el.w), 1) + " m/s de " + (s.el.w >= 0 ? "face" : "dos"); texte(ctx, b, 180, y0 + 205, 12, C);
        b = T.jeu === "duel" ? (D.gagne ? "Duel gagné contre " : "Duel perdu contre ") + s.rival.r.nom + ", " + virgule(Math.abs(D.pts - s.rival.pts)) + " points d'écart" : s.riv ? (() => { const j = s.sauts.length, q = place(s, j), L = s.riv.map(r => [cumul(r, j), r.nom]).sort((a, c) => c[0] - a[0]); return q === 1 ? "En tête, " + virgule(s.total - L[0][0]) + " points devant " + L[0][1] : rang(q) + ", à " + virgule(L[q - 2][0] - s.total) + " points de " + L[q - 2][1]; })() : s.total >= T.obj ? "Objectif atteint : tout le reste est du bonus" : s.i + 1 < T.nb ? "Encore " + virgule(T.obj - s.total) + " points à trouver" : "Il manque " + virgule(T.obj - s.total) + " points"; texte(ctx, b, 180, y0 + 224, b.length > 48 ? 10.8 : 12, Y); if (s.phase === "jury" && t > 1.1) texte(ctx, tactile && !clavier ? "Touchez pour continuer" : "Clic ou Espace pour continuer", 180, y0 + 246, 10.5, "#B9A6F0"); }
      ctx.restore();
    }

    /* --- La carte des règles, montrée par le sauteur lui-même --- */
    function vignette(i, x, y, l, h, on, c) {
      ctx.save(); boite(ctx, x, y, l, h, 12, lin(ctx, 0, y, 0, y + h, ["#5FA9E6", "#D6ECFA"])); ctx.strokeStyle = on ? Y : "rgba(255,251,242,.5)"; ctx.lineWidth = on ? 4 : 1.5; ctx.stroke(); boite(ctx, x, y, l, h, 12); ctx.clip(); poly(ctx, [[x, y + h * 0.62], [x + l * 0.3, y + h * 0.4], [x + l * 0.55, y + h * 0.6], [x + l * 0.8, y + h * 0.36], [x + l, y + h * 0.55], [x + l, y + h], [x, y + h]], "#A9C8EA");
      const v = on ? c : 0.5, k = 27, pro = (cx, cy, F) => { const f = q => [cx + q[2] * F / 3 + q[0] * F * 0.09, cy - q[1] * F / 3 + q[0] * F * 0.05, 3 - q[0] * 0.3]; f.F = F; return f; }, S0 = (cx, cy, inc, pose, F, m) => sauteur(ctx, pro(cx, cy, F || k * 3), Object.assign(cadre([0, 0, 0], inc), { pose, t: MOI, mine: m }));
      const pente = (x0, y0, x1, y1, col) => poly(ctx, [[x0, y0], [x1, y1], [x1, y + h + 9], [x0, y + h + 9]], col || "#FFFFFF");
      if (i === 0) { pente(x, y + h * 0.5, x + l, y + h * 0.93); S0(x + l * 0.42, y + h * 0.68, -0.42, melPose(POSES.pret, POSES.boule, doux(v * 1.6 - 0.5)), 78); const w = calme ? 0.7 : 0.55 + 0.45 * Math.sin(tv * 1.6); ctx.save(); ctx.translate(x + l - 16, y + 14); ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 40); ctx.stroke(); ctx.scale(-1, 1); ctx.rotate(1.2 * (1 - w)); for (let j = 0; j < 4; j++) { ctx.fillStyle = j % 2 ? "#FFFBF2" : O; ctx.fillRect(j * 9, -6 + j, 9, 12 - 2 * j); } ctx.restore(); }
      else if (i === 1) { pente(x, y + h * 0.55, x + l * 0.62, y + h * 0.8); ctx.fillStyle = "#3CD782"; poly(ctx, [[x + l * 0.42, y + h * 0.72], [x + l * 0.62, y + h * 0.8], [x + l * 0.62, y + h * 0.84], [x + l * 0.42, y + h * 0.76]], "#2FBF7A"); const q = doux(v * 1.5 - 0.2); S0(x + l * mel(0.2, 0.62, q), y + h * mel(0.6, 0.7, q), -0.24 + 0.2 * q, melPose(POSES.boule, POSES.pousse, doux(v * 4 - 2)), 74); }
      else if (i === 2) { const a = calme ? 0.2 : Math.sin(tv * 1.8) * 0.4; S0(x + l * 0.36, y + h * 0.62, 0.02 - a * 0.5, POSES.vol, 82); boite(ctx, x + 12, y + h - 25, l - 24, 15, 7.5, O); ctx.fillStyle = "rgba(30,150,95,.75)"; ctx.fillRect(x + l / 2 - 16, y + h - 25, 32, 15); ell(ctx, x + l / 2 + a * 60, y + h - 17.5, 8, 6, "#FFFFFF"); ctx.strokeStyle = N; ctx.lineWidth = 1.5; ctx.stroke(); }
      else { pente(x, y + h * 0.72, x + l, y + h * 0.9); const q = doux(v * 1.6); S0(x + l * 0.42, y + h * mel(0.5, 0.78, q), -0.12, melPose(POSES.vol, POSES.telemark, doux(v * 3 - 0.7)), 80); const e = 10 + 26 * (1 - q); ctx.strokeStyle = q > 0.93 ? "#12A060" : N; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); const X = x + l - 26, Y0 = y + h * 0.42; ctx.moveTo(X - 9, Y0 - e - 8); ctx.lineTo(X, Y0 - e); ctx.lineTo(X + 9, Y0 - e - 8); ctx.moveTo(X - 9, Y0 + e + 8); ctx.lineTo(X, Y0 + e); ctx.lineTo(X + 9, Y0 + e + 8); ctx.stroke(); }
      ctx.restore(); boite(ctx, x + 6, y + 6, 20, 20, 10, N); texte(ctx, i + 1, x + 16, y + 17, 13, Y);
    }
    function regles() {
      ctx.fillStyle = "rgba(10,2,40,.5)"; ctx.fillRect(0, 58, W, H - 58); const y0 = 70, hh = 558; boite(ctx, 10, y0, 340, hh, 20, "rgba(38,7,109,.96)"); ctx.strokeStyle = Y; ctx.lineWidth = 2.2; ctx.stroke(); texte(ctx, "Quatre temps, un seul doigt", 180, y0 + 24, 20, Y); const c = calme ? 0 : tv * 0.55 % 4, l = 156, h = 126, t = tactile;
      [[t ? "Touchez par vent de face" : "Appuyez par vent de face", t ? "et gardez le doigt posé" : "et gardez appuyé"], [t ? "Levez le doigt au nez" : "Relâchez au nez", "sur la bande verte"], [t ? "Glissez en vol" : "Souris ou flèches en vol", "la bulle reste au repère"], [t ? "Touchez au sol" : "Clic ou Espace au sol", "quand les chevrons ferment"]].forEach(([a, b], i) => { const x = 20 + (i % 2) * 164, y = y0 + 44 + Math.floor(i / 2) * 176; vignette(i, x, y, l, h, Math.floor(c) === i, c - i); texte(ctx, a, x + l / 2, y + h + 15, 12.2, C); texte(ctx, b, x + l / 2, y + h + 31, 11, P); });
      const y = y0 + 410; texte(ctx, "Avant chaque saut, choisissez votre barre de départ :", 180, y, 12.3, C); texte(ctx, "plus haut, on va plus loin, et on est plus secoué.", 180, y + 18, 12.3, C); texte(ctx, "Mieux scorer : gros vent de face, bulle au centre,", 180, y + 44, 12, VERT); texte(ctx, "télémark juste, et longueur au-delà du point K.", 180, y + 61, 12, VERT);
      const k = 1 + (calme ? 0 : 0.03 * Math.sin(tv * 4)); ctx.save(); ctx.translate(180, y0 + hh - 32); ctx.scale(k, k); boite(ctx, -112, -19, 224, 38, 19, Y); texte(ctx, t ? "Touchez : au tremplin" : "Clic ou Espace : au tremplin", 0, 1, 14.5, N); ctx.restore();
    }

    /* --- Les gestes --- */
    const entamer = () => { if (carte && carteT > 0.5) { carte = false; s.tp = 0; } };
    const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; };
    function enBas(e) { if (e.button) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.focus({ preventScroll: true }); clavier = false; const x = xDe(e), y = yDe(e); if (clos) return; if (carte) { entamer(); return; } if (passer(s)) return; if (s.phase === "choix") { if (y > CY1 - 8 && y < CY1 + CH + 12 && s.tp > 0.25) { choisir(s, borne(Math.floor((x - CX0 + 2) / CP), 0, 2)); vib("tic"); } return; } doigt = { id: e.pointerId, x0: x - s.u * 62, souris: e.pointerType === "mouse" }; if (s.tenu && s.phase === "vol" && s.vol.appr >= 0) relache(s); appui(s); }
    function survole(e) { const x = xDe(e), so = e.pointerType === "mouse"; if (s.phase !== "vol" || clos) { if (so) doigt = doigt || { x0: x, souris: true }; if (doigt && s.phase !== "vol") doigt.x0 = x; return; } if (!doigt && so) doigt = { x0: x, souris: true }; if (!doigt || !so && doigt.id !== e.pointerId) return; clavier = false; const d = x - doigt.x0; if (d > 74) doigt.x0 = x - 74; if (d < -74) doigt.x0 = x + 74; uc = 0; glisser(s, (x - doigt.x0) / 62); }
    function enHaut(e) { if (e && doigt && !doigt.souris && doigt.id !== e.pointerId) return; const u = s.u, so = doigt && doigt.souris; relache(s); if (so && s.phase === "vol") glisser(s, u); else doigt = null; }
    function enfonce(e) {
      const k = e.key; if (![" ", "Enter", "ArrowLeft", "ArrowRight", "1", "2", "3"].includes(k) || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; if (clos) return; clavier = true; if (carte) { entamer(); return; } if (k[0] === "A") { touches[k] = 1; if (s.phase === "choix") s.sel = borne(s.sel + (k === "ArrowRight" ? 1 : -1), 0, 2); return; } if (s.phase === "choix") { if (s.tp > 0.25) choisir(s, k > "0" && k < "4" ? k - 1 : s.sel); return; } if (k > "0" && k < "4") return; if (passer(s)) return; appui(s);
    }
    function leve(e) { delete touches[e.key]; if (e.key === " " || e.key === "Enter") relache(s); }
    const perte = () => { touches = {}; if (s.tenu) relache(s); doigt = null; }, cache0 = () => { avant = performance.now(); if (document.hidden) perte(); }, non = e => e.preventDefault();
    const EC = [[cv, "pointerdown", enBas], [cv, "pointermove", survole], [cv, "pointerup", enHaut], [cv, "pointercancel", enHaut], [cv, "contextmenu", non], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", perte], [document, "visibilitychange", cache0]]; EC.forEach(q => q[0].addEventListener(q[1], q[2])); const retirer = () => EC.forEach(q => q[0].removeEventListener(q[1], q[2]));
    function piloter(dt) { if (!clavier || s.phase !== "vol") return; const b = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0); uc += borne(b * 0.9 - uc, -dt * 7, dt * 7); glisser(s, uc); }

    /* --- Ce qui vient d'arriver --- */
    const dit = (t, c) => { msg = { t, c, d: tv }; };
    function suivre(M) {
      for (const e of s.evt) {
        if (e.k === "parti") { dit(e.tenu ? (e.w > 0.7 ? "Bon vent de face !" : e.w > -0.3 ? "Vent moyen" : "Vent de dos : saut plus court") : "Le starter vous pousse !", e.tenu && e.w > 0.7 ? 1 : e.w < -0.3 || !e.tenu ? -1 : 0); vib("tic"); } else if (e.k === "casse") dit("Redressé trop tôt : élan cassé", -1); else if (e.k === "nez") { if (doigt && s.tenu) doigt.x0 = doigt.x0; }
        else if (e.k === "impulsion") { dit(e.q >= 0.999 ? "Impulsion parfaite" : e.oubli ? "Pas d'impulsion : levez le doigt" : e.q > 0.55 ? "Bonne impulsion" : e.e < 0 ? "Impulsion trop tôt" : "Impulsion trop tard", e.q > 0.55 ? 1 : -1); vib(e.q > 0.55 ? "ok" : "rate"); if (e.q >= 0.999) jet([0, 0.2, 0.3], 8, 2, { or: "#FFE08A", vy: 1.6 }); }
        else if (e.k === "perdu") { dit("Déséquilibré !", -1); vib("rate"); } else if (e.k === "vapeur") { dit(e.ok ? "Porté par la vapeur !" : "Vapeur manquée", e.ok ? 1 : -1); if (e.ok) { boost = tv; vib("ok"); } }
        else if (e.k === "touche") { vib(e.q > 0.5 ? "ok" : "tic"); }
        else if (e.k === "pose") {
          const D = e; comment = (L => L[Math.floor(Math.random() * L.length)])(DITS[D.r === "telemark" && D.d > s.col.hs ? "long" : D.r]); jet([M.p[0], M.p[1] + 0.1, M.p[2]], D.r === "chute" ? 46 : 20, D.r === "chute" ? 7 : 4); secousse = calme ? 0 : D.r === "chute" ? 0.55 : 0.22; if (D.r === "telemark") faceT = tv; vib(D.r === "chute" ? "boum" : D.r === "telemark" ? "bravo" : "coup"); dit(D.r === "telemark" ? (D.q >= 0.999 ? "Télémark parfait !" : "Télémark !") : D.r === "chute" ? "Dans la poudreuse !" : D.r === "deuxpieds" ? "Sur deux pieds" : "Réception bancale", D.r === "telemark" ? 1 : -1); if (D.d >= s.col.K && D.r === "telemark") gloire = tv;
        } else if (e.k === "rivalpose") { jet([0, e.vol.y + 0.1, e.vol.z], 14, 4); faceT = tv; } else if (e.k === "tour") { fondu = 1; SC = scene(s.col, NOM); poudre.length = 0; } else if (e.k === "fin") { if (s.reussi) { gloire = tv; faceT = tv; vib("bravo"); } }
      }
      s.evt.length = 0; const v = score(s); if (v !== direct) { direct = v; if (opt.onScore) opt.onScore(v); }
    }
    function dessiner(dt) {
      tv += dt; const M = moi(dt); viser(M, dt); secousse = Math.max(0, secousse - dt); ctx.save(); ctx.beginPath(); ctx.rect(0, 58, W, H - 58); ctx.clip(); if (secousse > 0) ctx.translate(Math.sin(tv * 60) * secousse * 8, Math.cos(tv * 47) * secousse * 6);
      lointain(); monde(M); sauteur(ctx, prj(pr), M); voirPoudre(); if (LI.amb && LI.sol && !LI.nuit) { const g = lin(ctx, 0, 58, 0, H, [voile(LI.sol[2], 0.1), voile(LI.sol[2], 0)]); ctx.fillStyle = g; ctx.fillRect(0, 58, W, H); } effets(dt); if (!carte) chevrons(M); fondu = Math.max(0, fondu - dt * 2.6); if (fondu > 0 && !carte) { ctx.fillStyle = "rgba(38,7,109," + fondu + ")"; ctx.fillRect(0, 58, W, H); } ctx.restore(); tableau();
      if (carte) regles(); else if (s.phase === "choix") cartes(); else if (s.phase === "vent") vent(); else if (s.phase === "jury" || s.phase === "fin") jury(); else { eprouvette(); consignes(); }
      if (aide && !carte && aideT < 6 && s.i === 0 && (s.phase === "choix" || s.phase === "vent" || s.phase === "rival")) { aideT += dt; const a = borne(aideT * 4, 0, 1) * borne((6 - aideT) * 3, 0, 1); ctx.save(); ctx.globalAlpha = a; police(11.5); const L = []; let li = ""; for (const m of aide[1].split(" ")) { if (ctx.measureText(li + m).width > 268) { L.push(li); li = ""; } li += m + " "; } L.push(li); boite(ctx, 32, 70, 296, 34 + 16 * L.length, 14, "rgba(38,7,109,.93)"); ctx.strokeStyle = Y; ctx.lineWidth = 1.8; ctx.stroke(); texte(ctx, aide[0], 180, 87, 15, Y); L.forEach((x, i) => texte(ctx, x.trim(), 180, 106 + i * 16, 11.5, C)); ctx.restore(); }
      else if (msg && tv - msg.d < 1.3 && !carte && s.phase !== "jury" && s.phase !== "fin") pastille(msg.t, 84, 16, msg.c > 0 ? "rgba(24,112,74,.95)" : msg.c < 0 ? "rgba(184,48,28,.95)" : NUIT);
      if (clos) { const t = T.jeu === "duel" ? (s.reussi ? "Duels gagnés : " + s.gagnes + " sur " + s.sauts.length : "Éliminé, tête haute") : s.riv ? (s.reussi ? (s.place === 1 ? "Victoire !" : rang(s.place) + " : qualifié !") : rang(s.place) + ", il fallait " + (T.k === 1 ? "gagner" : "être " + T.k + "e")) : s.reussi ? "Objectif atteint !" : "Il manquait " + virgule(T.obj - s.total) + " points"; boite(ctx, 24, 82, 312, 74, 18, "rgba(38,7,109,.94)"); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, t, 180, 108, t.length > 24 ? 17 : 23, s.reussi ? VERT : Y); texte(ctx, virgule(s.total) + " points, plus long saut " + s.stats.record + " m", 180, 136, 13, C); }
    }
    const arret = boucle(() => {
      // Le temps réel, par petits pas fixes : sous 20 images par seconde, le jeu ne ralentit pas ; seul le décor s'allège.
      const t = performance.now(), dt = Math.min(0.3, Math.max(0, (t - avant) / 1000)), dd = Math.min(dt, 0.1); avant = t; if (carte) { carteT += dt; if (carteT > 20) entamer(); } if (!carte && !clos) { piloter(dt); pas(s, dt); }
      if (!eco) { lent = dt > 0.025 ? lent + dt : Math.max(0, lent - dt * 0.5); if (lent > 2 && document.visibilityState !== "hidden") eco = true; } const M = { p: s.vol && s.phase !== "choix" && s.phase !== "vent" ? [0, s.vol.y, s.vol.z] : [cam.x, cam.y - 0.85, cam.z] }; if (!carte && !clos || s.evt.length) suivre(M); particules(Math.min(dt, 0.05), M); dessiner(dd);
      if (s.fini && !clos) {
        clos = true; const S = s.stats, detail = (T.jeu === "duel" ? pl(s.gagnes, "duel gagné", "duels gagnés") + " sur " + s.sauts.length + ", " : s.riv ? rang(s.place) + " sur " + (s.riv.length + 1) + " avec " + virgule(s.total) + " points, " : virgule(s.total) + " points pour " + virgule(T.obj) + ", ") + "plus long saut " + S.record + " m, " + pl(S.telemarks, "télémark réussi", "télémarks réussis") + (S.telemarks < s.sauts.length ? ". Un télémark juste vaut jusqu'à 15 points" : S.impulsions < s.sauts.length ? ". Une impulsion parfaite allonge le vol" : "");
        minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: Object.assign({}, S) }); }, 2300);
      }
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.sautski = {
    stats: [{ cle: "metres", nom: "Mètres volés" }, { cle: "record", nom: "Plus long saut (m)", max: 1 }, { cle: "telemarks", nom: "Télémarks réussis" }, { cle: "impulsions", nom: "Impulsions parfaites" }, { cle: "audela", nom: "Sauts au-delà du point K" }, { cle: "duels", nom: "Duels gagnés" }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: { creer, pas, petit, tour, attendu, appui, relache, glisser, choisir, passer, score, ventA, colline, prevoir, lancer, panorama, REG, NIVEAUX, DUR, TREMPLINS },
  };
})();
