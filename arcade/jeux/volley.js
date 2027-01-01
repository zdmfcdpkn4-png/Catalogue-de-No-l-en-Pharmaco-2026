/* La coupe des poches : le volley de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Deux gestes à tous les niveaux. Réception : glisser jusqu'au point de chute. Passe et smash d'un seul geste : poser le doigt sur un attaquant (la passe
   part vers lui), le garder posé (élan, saut), glisser à peine (le viseur court sur le terrain d'en face), lever au sommet (jauge verte). Le contre se
   fait avec le même lever, quand l'attaquant d'en face frappe.
   La variété vient de l'attaquant choisi, de la visée et de l'instant du lever : ligne, diagonale, feinte, lob du contre, block-out, attaque arrière.
   Le cœur (règles, trajectoires, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/volley-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z en profondeur (filet à z = 0, votre camp à z < 0), projeté en vraie perspective par une caméra qui
   bouge. Le terrain est resserré (6 m sur 12) pour que les joueurs restent grands sur un téléphone ; le filet est à l'échelle. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, HW = 3, HD = 6, RAY = 0.2;   // demi-largeur et profondeur d'un camp, rayon de la poche
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Réglages communs. parfait, bon : demi-fenêtres du lever autour du sommet (s de jeu) ; saut, haut : durée et hauteur du saut ; ral : ralenti au sommet ;
  // un appui bref, ou le troisième de suite, ne donne qu'une frappe molle (écran martelé) ; tot : part du saut avant laquelle lever ne frappe pas ; yB : hauteur de frappe ; vb : vitesse de la frappe selon la qualité (m/s) ; disp : dispersion (m) ;
  // larg : demi-largeur d'un contreur ; bord : bande du block-out ; court, loin : profondeur de la feinte et du lob ; rp, rb, rs : distance au point de
  // chute d'une réception parfaite, bonne, sauvée ; vr : vitesse du réceptionneur ; monte : temps de la réception vers le passeur ; contre : fenêtres du
  // contre ; eclair : durée du vol d'une frappe parfaite, en part de celle que lisent les défenseurs ; fige : son bref ralenti à l'impact (s) ; echMax : échanges au plus ; sup : frappes « pile » de suite qui arment le super smash ; pts : ce que vaut chaque belle action.
  const REG = {
    parfait: 0.044, bon: 0.09, saut: 0.84, haut: 1.22, ral: 0.4, tot: 0.24, yB: 3.35, vb: [7.5, 12.2, 18], disp: [0.34, 0.16, 0.05], larg: 0.43, bord: 0.15, court: 1.9, loin: 4.5,
    rp: 0.62, rb: 1.15, rs: 1.5, vr: 3.5, monte: 0.95, contre: [0.062, 0.18], echMax: 4, res: 0.95, sup: 3, eclair: 0.74, fige: 0.1,
    pts: { base: 20, pile: 0, fin: 48, varie: 16, rare: 18, ligne: 14, trois: 24, contre: 34, super: 34, serie: 6, valeur: 12 }, ech: 3.5,
  };
  // Les attaquants : x (à gauche du passeur, renversé un point sur deux), z de frappe, T : durée de la passe, h : sa cloche, w : poids de la frappe.
  // Échelle de la part libre par niveau, réglée par volley-etalon.js montee.
  const ECH = [1.13, 1.15, 1.19, 1.04, 1.2, 0.88, 1.02, 1.04, 0.96, 0.87, 1.01, 1.32];
  const POSTES = {
    ag: { nom: "aile", x: -2.15, z: -1.1, T: 1.22, h: 1.5, w: 1.05 }, ad: { nom: "aile", x: 2.15, z: -1.1, T: 1.22, h: 1.5, w: 1.05 },
    ce: { nom: "centre", x: -0.35, z: -0.95, T: 0.78, h: 0.42, w: 0.95 }, ar: { nom: "arrière", x: 1.3, z: -2.35, T: 1.08, h: 1.05, w: 1 },
  };
  // Les équipes. corps : la forme galénique dessinée ; a, b : couleurs.
  const EQUIPES = {
    comprimes: { nom: "Comprimés", corps: "comprime", a: "#FFFFFF", b: "#CFC6EA" }, gelules: { nom: "Gélules", corps: "gelule", a: R, b: "#FFF3DC" }, pommades: { nom: "Pommades", corps: "tube", a: G, b: "#BFE8D3" },
    ampoules: { nom: "Ampoules", corps: "ampoule", a: "#8FC7E8", b: "#5B9BD0" }, sirops: { nom: "Sirops", corps: "sirop", a: "#A8501E", b: Y }, collyres: { nom: "Collyres", corps: "collyre", a: "#B9A6F0", b: "#FFFFFF" },
    seringues: { nom: "Seringues", corps: "seringue", a: "#E7F1FA", b: O }, flacons: { nom: "Flacons", corps: "flacon", a: "#F6E7A8", b: "#C9962B" }, granules: { nom: "Granules", corps: "granule", a: P, b: "#FFFFFF" }, automates: { nom: "Automates", corps: "automate", a: "#9AA3C7", b: "#5CF0A0" },
  };
  // Les niveaux. but : points à prendre ; eux : ceux qu'on peut leur laisser ; opt : attaquants ; bloc : contreurs ; coups : jusqu'où va la palette (1 smash, 2 feinte,
  // 3 lob, 4 block-out) ; double : ce qui vaut plus ; d : dureté ; duo : deux contre deux ; contre : vous pouvez contrer ; appel : un partenaire aspire le contre ;
  // vent (m/s sur le viseur) ; voile : part du vol où l'anneau de chute reste caché ; feinteA : part des attaques placées ; lect : lecture de vos habitudes ; x : corrections.
  const AILES = ["ag", "ad"], NIVEAUX = [
    { titre: "Échauffement au gymnase", court: "le gymnase", lieu: "gymnase", eq: "comprimes", but: 6, eux: 6, d: 2.4, opt: ["ag"], bloc: 0, coups: 1 },
    { titre: "L'ombre des Gélules", court: "l'ombre du contre", lieu: "gymnase", eq: "gelules", but: 7, eux: 6, d: 0.6, opt: AILES, bloc: 1, coups: 1, nouveau: "Le contre porte son ombre : visez à côté" },
    { titre: "La plage à deux", court: "la plage", lieu: "plage", eq: "pommades", but: 9, eux: 8, d: 5.7, opt: AILES, duo: 1, bloc: 1, coups: 2, double: "feinte", nouveau: "Deux contre deux. La feinte, tout près du filet, vaut double" },
    { titre: "Le contre en chambre froide", court: "la chambre froide", lieu: "froid", eq: "ampoules", but: 10, eux: 9, d: 5.2, opt: AILES, bloc: 1, coups: 2, contre: 1, double: "contre", nouveau: "À vous de contrer : posez, levez quand il frappe" },
    { titre: "Zones au soleil couchant", court: "le couchant", lieu: "couchant", eq: "sirops", but: 13, eux: 10, d: 7, opt: AILES, duo: 1, bloc: 1, coups: 3, contre: 1, zones: 1, nouveau: "Zones allumées x2 et x3, et le lob par-dessus le contre" },
    { titre: "Passe éclair dans le noir", court: "la salle de nuit", lieu: "nuit", eq: "collyres", but: 12, eux: 11, d: 5.6, opt: ["ag", "ce"], bloc: 1, coups: 3, contre: 1, voile: 0.25, appel: 1, double: "ce", nouveau: "La passe rapide au centre prend le contre de vitesse" },
    { titre: "Rafales sur le toit", court: "le toit", lieu: "toit", eq: "seringues", but: 9, eux: 9, d: 6.2, opt: ["ag", "ce"], bloc: 1, coups: 3, contre: 1, vent: 0.75, appel: 1, feinteA: 0.2, nouveau: "Le vent pousse le viseur : retenez-le" },
    { titre: "Balle de set", court: "la balle de set", lieu: "arene", eq: "flacons", but: 13, eux: 13, depart: 5, ecart: 2, d: 6.5, opt: ["ag", "ce"], bloc: 2, coups: 4, contre: 1, appel: 1, feinteA: 0.2, nouveau: "Contre à deux, moins de monde derrière : visez le bord des mains" },
    { titre: "L'attaque arrière sous la lune", court: "la plage de nuit", lieu: "lune", eq: "granules", but: 13, eux: 13, d: 7.3, opt: ["ag", "ce", "ar"], duo: 1, bloc: 1, coups: 4, contre: 1, voile: 0.2, feinteA: 0.25, double: "ar", x: { base: 1.6, vd: 1.2 }, nouveau: "Deux contre deux : lancez-vous de loin, l'arrière vaut double" },
    { titre: "La séquence des Automates", court: "la séquence", lieu: "nuit", eq: "automates", but: 12, eux: 11, d: 7.6, opt: ["ag", "ce", "ar"], bloc: 2, coups: 4, contre: 1, appel: 1, feinteA: 0.25, lect: 0.5, seq: 1, nouveau: "Ligne, diagonale, feinte : le coup demandé vaut double" },
    { titre: "Ballon d'or à quatre degrés", court: "les quatre degrés", lieu: "froid", eq: "ampoules", but: 12, eux: 7, d: 10.5, opt: ["ag", "ce", "ar"], bloc: 2, coups: 4, contre: 1, appel: 1, feinteA: 0.3, or: 1, nouveau: "Ballon d'or : cinq secondes pour marquer trois points" },
    { titre: "La corde des Flacons", court: "la grande finale", lieu: "arene", eq: "flacons", but: 5, eux: 5, lim: 16, d: 13, opt: ["ag", "ce", "ar"], bloc: 2, coups: 4, contre: 1, appel: 1, feinteA: 0.3, lect: 0.4, corde: 1, nouveau: "Tir à la corde : chaque point tire, chaque faute relâche" },
  ];
  const SUITE = [4, 6, 8, 5, 9, 7, 10];
  // La dureté : valeur au degré zéro, pas par degré, butée. Étalonnée par simulation (outils/arcade/volley-etalon.js).
  // vd, rd : jambes et réaction des défenseurs ; vc, rc : jambes et lecture du contre ; Ts, Ds : service ; Ta, Da : attaque ; Tb : ballon qui revient ; err : leurs fautes ;
  // base : allonge des défenseurs ; suit : vitesse à laquelle ils suivent votre viseur pendant le saut ; fen : largeur des fenêtres ; aim : aimant du viseur vers le sol libre ; auto : part de la course faite par le réceptionneur seul ; rend : défenses renvoyées d'un seul coup ; mur : contres qui tombent sans qu'on puisse les relever.
  const DUR = {
    vd: [3, 0.24, 7], rd: [0.3, -0.012, 0.14], base: [0.78, 0.03, 1.5], suit: [0, 0.07, 1.6], vc: [1.7, 0.13, 4.2], rc: [0.42, -0.02, 0.12], Ts: [1.2, -0.025, 0.8], Ds: [2.85, 0.01, 3], Ta: [1, -0.035, 0.4], Da: [3.2, 0.11, 4.3], Tb: [1.45, -0.02, 1.1],
    err: [0.2, -0.014, 0.02], fen: [1.2, -0.032, 0.55], aim: [0.85, -0.05, 0.2], auto: [0.12, -0.01, 0.04], rend: [0.6, -0.05, 0.15], mur: [0.45, 0.025, 0.9],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0); const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], t = Object.assign({ vent: 0, voile: 0, lect: 0.45, feinteA: 0 }, NIVEAUX[i]), d = n < M ? t.d : 17.5 + (n - M) * 2;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (t.x && t.x[k] || 1); }
    t.n = n; t.i = i; t.niv = d; t.E = EQUIPES[t.eq]; t.lect += 0.03 * d;
    if (n >= M) { t.titre = "Tournée " + (n - M + 1) + " : " + t.court; delete t.nouveau; if ((n - M) % 3 === 0) t.nouveau = "La tournée reprend, plus relevée : " + t.court; }
    const e = "les " + t.eux + " des " + t.E.nom;
    t.objectif = t.corde ? "Prendre " + t.but + " points d'avance en " + t.lim + " échanges" : t.ecart ? "Reprise à " + t.depart + " partout : " + t.but + " points, deux d'écart" : t.zones ? t.but + " points avant " + e + ", zones x2 et x3" : t.or ? t.but + " points avant " + e + ", ballon d'or x3"
      : t.seq ? t.but + " points avant " + e + ", coup demandé x2" : t.double ? t.but + " points avant " + e + ", " + { feinte: "feinte double", contre: "contre triple", ce: "passe rapide double", ar: "arrière double" }[t.double] : "Marquer " + t.but + " points avant " + e;
    return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7, joueur = (id, x, z, v) => ({ id, x, z, hx: x, hz: z, cx: x, cz: z, vx: 0, vz: 0, v, y: 0, pose: "pret", fin: 0, cote: 1 });
  function creer(n, graine, elan, retards) {   // retards : les derniers écarts du joueur au lever, repris d'un niveau à l'autre
    const T = tour(n), s = {
      retards: retards || [], cal: 0, tenues: [],
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, tr: 0, acc: 0, ph: "fiche", tp: 0, b: null, vol: null, sg: 1, choix: -1, por: 0, opt: [], tir: null, mire: { x: 0, z: 3.6 }, cible: { x: 0, z: 3.6 }, vise: 0,
      pour: T.depart || 0, contre: T.depart || 0, corde: 0, faits: [], serie: 0, pile: 0, arme: false, mult: elan ? 1.5 : 1, bonus: 0, sco: 0, ech: 0, qR: -1, tempo: 0, hC: [], hO: [], tenu: false, saute: null, ap: -1, vent: 0, or: 0, zone: null, si: 0,
      mot: null, evt: [], fini: false, reussi: false, varies: {}, stats: { points: 0, smashs: 0, feintes: 0, contres: 0, parfaits: 0, serie: 0 },
    };
    // Le même effectif des deux côtés, du premier au dernier point : quatre en salle, deux sur le sable. Votre camp : R reçoit (c'est vous), P passe, A tient l'aile gauche
    // et K la droite ; à deux, R attaque aussi. En face : les contreurs, pris dans l'effectif, un passeur s'il n'y a pas deux contreurs, puis les défenseurs.
    s.R = joueur("R", 0, -4, REG.vr); s.P = joueur("P", 0.5, -1.4, 4.2); s.A = joueur("A", -2.1, -2.7, 4.4); s.K = joueur("K", 2.1, -2.7, 4.4); if (s.retards.length) caler(s); s.nous = T.duo ? [s.R, s.P] : [s.R, s.P, s.A, s.K];
    const D = T.duo ? [[0.7, 4.1]] : T.bloc ? [[-1.45, 3.9], [1.45, 3.9]] : [[-1.8, 3.4], [1.8, 3.4], [0, 4.9]];
    s.O = []; for (let i = 0; i < T.bloc; i++) s.O.push(Object.assign(joueur("c" + i, T.bloc > 1 ? (i ? 0.9 : -0.9) : -0.7, 0.55, T.vc), { filet: 1 })); if (!T.duo && T.bloc < 2) s.O.push(Object.assign(joueur("p0", 1.6, 1.5, T.vd), { passeur: 1 })); D.forEach(([x, z], i) => s.O.push(joueur("d" + i, x, z, T.vd))); s.CO = s.O.filter(p => p.filet); s.DE = s.O.filter(p => !p.filet); return s;
  }
  // Un mot bref, là où l'action se passe ; un seul à la fois. c : 1 beau geste, 2 bravo, -1 faute, 0 neutre.
  const dire = (s, t, c, p) => { s.mot = { t, c: c || 0, x: p.x, y: p.y, z: p.z, t0: s.tr }; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; }, geste = (s, p, pose, d) => { p.pose = pose; p.fin = s.t + (d || 0.4); p.pt = s.t; };
  // Une trajectoire : droite vue de dessus, en cloche de hauteur h.
  function voler(s, a, b, T, type, h) { s.vol = { a, b, T, t: 0, type, h }; s.b = a.slice(); }
  const ou = (v, t) => { const u = t / v.T; return [mel(v.a[0], v.b[0], u), Math.max(0.05, mel(v.a[1], v.b[1], u) + 4 * v.h * u * (1 - u)), mel(v.a[2], v.b[2], u)]; };
  // La cloche la plus basse qui passe le filet avec la marge voulue.
  const cloche = (a, b, marge, h) => { const u = a[2] / (a[2] - b[2]); return Math.max(h || 0, (2.35 + marge - mel(a[1], b[1], u)) / (4 * u * (1 - u))); };
  /* --- Un point --- */
  // Même épreuve pour tous : le côté, le vent et les zones de chaque échange ne dépendent que du niveau et du numéro de l'échange. Le reste (adversaires, dispersion) garde son hasard.
  function engager(s) {
    const e = { graine: 7919 * (s.n + 1) + 104729 * s.faits.length }, T = s.T, sg = s.sg = s.impose || (alea(e) < 0.5 ? 1 : -1); s.ech = 0; s.molles = 0; s.qR = -1; s.vol = s.tir = s.saute = null; s.choix = -1; s.ap = -1; s.tempo = 0; s.elan = null;
    s.opt = T.opt.map(id => { const q = POSTES[id]; return Object.assign({}, q, { id, x: q.x * sg, qui: T.duo || id === "ar" ? s.R : id === "ag" === sg > 0 ? s.A : s.K }); });
    // Chacun à son poste : R au fond, P au filet, décalé, les ailiers sur leur aile ; px : l'endroit où P fera sa passe.
    s.px = (T.opt[1] === "ce" ? (T.duo ? 0.75 : 1) : T.duo ? 0.7 : 0.1) * sg; s.R.hx = 0; s.R.hz = -4; s.P.hx = (T.duo ? 1.45 : 1) * sg; s.P.hz = T.duo ? -2 : -1.35; s.A.hx = -2.15; s.K.hx = 2.15; s.A.hz = s.K.hz = -2.9;
    chezSoi(s); for (const p of s.nous) p.v = 4.4; s.R.v = REG.vr; s.R.guide = 0;
    s.vent = T.vent ? (alea(e) < 0.5 ? -1 : 1) * T.vent * (0.6 + 0.5 * alea(e)) : 0; s.or = T.or && s.faits.length % 2 === 1 ? 5 : 0; if (s.or) dire(s, "Ballon d'or !", 2, { x: 0, y: 3.4, z: 0 });
    // Deux zones allumées : une grande x2, une petite x3, jamais au même endroit deux fois de suite.
    if (T.zones) { const L = [[-3, -0.4, 3.4, 6, 2], [0.4, 3, 3.4, 6, 2], [-3, 3, 0.6, 2.3, 2]], M = [[-3, -1.3, 4.2, 6, 3], [1.3, 3, 4.2, 6, 3], [-3, -1.4, 0.6, 2.4, 3], [1.4, 3, 0.6, 2.4, 3]]; let a, b; do { a = Math.floor(alea(e) * 3); b = Math.floor(alea(e) * 4); } while (b === s.zb || a === (b < 2 ? b : 2)); s.zb = b; s.zone = [L[a], M[b]]; }
    auService(s); if (!s.faits.length) for (const p of s.nous.concat(s.O)) { p.x = p.cx; p.z = p.cz; p.vx = p.vz = 0; } s.attend = 0; phase(s, "servA");
  }
  const chezSoi = s => { for (const p of s.nous.concat(s.O)) { p.cx = p.hx; p.cz = p.hz; } };
  // Le serveur va derrière sa ligne à pied : personne n'apparaît ni ne disparaît entre deux points.
  const auService = s => { const p = s.serveur = s.DE[s.DE.length - 1]; p.cx = p.hx > 0 ? 1.2 : 0.6; p.cz = HD + 0.5; p.v = 5.2; };
  // Un point de chute dans votre camp, à la distance D du réceptionneur.
  function chezVous(s, D, zmin) {
    let m = null, e = 9; for (let i = 0; i < 40; i++) { const a = alea(s) * 6.283, x = borne(s.R.x + D * Math.cos(a), -HW + 0.4, HW - 0.4), z = borne(s.R.z + D * Math.sin(a), -HD + 0.4, -(zmin || 2)), d = Math.abs(Math.hypot(x - s.R.x, z - s.R.z) - D); if (d < e) { e = d; m = [x, 0.55, z]; } if (e < 0.12) break; } return m;
  }
  const versVous = (s, a, b, T, type, marge) => { voler(s, a, b, T, type, cloche(a, b, marge, 0.1)); s.R.auto = 0; phase(s, "recoit"); };
  function serviceA(s) { const p = s.serveur, a = [p.x, 2.3, p.z - 0.3], b = chezVous(s, s.T.Ds * (0.25 + 1.05 * alea(s)), 2.6); geste(s, p, "frappe", 0.4); p.cx = p.hx; p.cz = p.hz; ev(s, "service", ...a, 0); versVous(s, a, b, s.T.Ts, "service", 0.7); }
  /* --- Vos gestes --- */
  // Le doigt guide le réceptionneur dès que la poche vient, ou va venir, chez vous.
  const guidable = s => /servA|recoit|recA|passA|vol|pause/.test(s.ph);
  function guider(s, x, z) { if (!guidable(s)) return false; s.joue = 1; s.R.cx = borne(x, -HW - 0.5, HW + 0.5); s.R.cz = borne(z, -HD - 0.6, -0.6); s.R.guide = 1; return true; }
  function recevoir(s) {
    const v = s.vol; let r = s.R, d = Math.hypot(r.x - v.b[0], r.z - v.b[2]); for (const p of s.nous) { const e = Math.hypot(p.x - v.b[0], p.z - v.b[2]) + 0.55; if (p !== s.R && e < d && e < 1.1) { d = e; r = p; } }
    if (d > REG.rs) return tomber(s, -1, v.type === "service" ? "Ace…" : v.type === "soutien" ? "Contré !" : v.type === "feinteA" ? "Feinté !" : "Au sol…", v.type);
    const q = s.qR = d <= REG.rp ? 2 : d <= REG.rb ? 1 : 0; r.cote = v.b[0] < r.x ? -1 : 1; r.cap2 = [v.b[0] - r.x, v.b[2] - r.z]; geste(s, r, q ? "manchette" : "plonge", q ? 0.45 : 0.75); if (q !== 1) dire(s, q ? "Parfait !" : "Sauvé !", q ? 1 : 0, { x: r.x, y: 2.4, z: r.z }); ev(s, "recu", v.b[0], 0.6, v.b[2], q);
    const e = [0.5, 0.25, 0.08][q], b = [s.px + gauss(s) * e, 2.1, -1.2 - Math.abs(gauss(s)) * e]; voler(s, s.b.slice(), b, REG.monte * [1.18, 1.05, 1][q], "monte", 1.5); s.P.cx = b[0]; s.P.cz = b[2] - 0.12; r = s.R; r.guide = 0; s.choix = -1; s.appuis = 0; s.tir = null; s.saute = null;
    // Vos attaquants reculent pour l'élan ; le contre se place : au milieu, devant celui qui appelle, ou devant celui que vous servez trop souvent.
    const T = s.T; for (const o of s.opt) { const p = o.qui; if (p === s.R) { p.cx = T.duo ? -0.7 * s.sg : o.x; p.cz = T.duo ? -3.5 : -3.9; } else { p.cx = o.x * 0.97; p.cz = o.z - 1.9; } }
    if (!s.opt.some(o => o.qui === s.R)) { s.R.cx = 0.9 * s.sg; s.R.cz = -4.3; } s.ap = T.appel && s.opt.length > 1 && alea(s) < 0.7 ? Math.floor(alea(s) * s.opt.length) : -1; if (T.bloc) { const fav = habituel(s), lu = fav >= 0 && alea(s) < T.lect * 1.6, i = lu ? fav : s.ap >= 0 ? s.ap : alea(s) < 0.75 ? Math.floor(alea(s) * s.opt.length) : -1; s.lit = lu; const x = i < 0 ? 0 : s.opt[i].x * (0.62 + 0.2 * alea(s)); s.CO.forEach((p, k) => { p.cx = borne(x + (k ? (x > 0 ? -0.86 : 0.86) : 0), -2.4, 2.4); p.cz = 0.5; p.v = 3; }); }
    placerDefense(s, null); phase(s, "monte");
  }
  // Une fois l'attaquant choisi : à deux, vous filez à votre marque d'élan ; en salle, celui qui a reçu couvre, à l'opposé.
  function placerAppui(s, o) { const r = s.R; if (o.qui === r) { r.cx = o.x * 0.97; r.cz = o.z - 1.7; r.v = 5; } else { r.cx = o.x < 0 ? 0.9 : -0.9; r.cz = -4.4; r.v = 4; } }
  // L'attaquant servi trop souvent : deux fois dans les trois dernières passes.
  const habituel = s => { const L = s.hO.slice(-3); for (let i = 0; i < s.opt.length; i++) if (L.filter(q => q === s.opt[i].id).length > 1) return i; return -1; };
  // La défense d'en face s'étage selon l'attaquant, et penche vers votre coup habituel.
  function placerDefense(s, o) {
    const T = s.T, L = s.hC.slice(-3), f = c => L.filter(q => q === c).length / 3, k = T.lect * 1.5, ax = o ? o.x : 0, sg = ax < 0 ? -1 : 1; s.DE.forEach(p => {
      let x = p.hx, z = p.hz; if (p.passeur) { p.cx = o ? -sg * 1.75 : x; p.cz = o ? 1.75 : z; p.v = T.vd; return; } if (o) { if (T.duo && T.bloc) x = -ax * 0.42; else if (T.bloc) x = p.hx * 0.95 + (Math.abs(ax) > 1 ? -sg * 0.35 : 0); if (Math.abs(ax) > 1) { if (p.hx * sg > 0 || s.DE.length < 2) x += sg * k * 1.4 * f("ligne"); else x -= sg * k * 0.7 * f("diagonale"); } z -= k * 2.4 * f("feinte"); z += k * 0.9 * f("lob"); }
      p.cx = borne(x + gauss(s) * 0.3, -2.7, 2.7); p.cz = borne(z + gauss(s) * 0.3, 1.8, 5.6); p.v = T.vd;
    });
  }
  // Poser le doigt : i, l'attaquant choisi (-1 : aucun en particulier). Avant la passe, il choisit ; ensuite, il reprend la main sur celui qui s'élance.
  function appuyer(s, i) {
    s.joue = 1;
    if (s.ph === "fiche") return false; s.tenu = true; s.tenuT = s.tr; if (/monte|elan|saut/.test(s.ph)) s.appuis++; if (s.ph === "monte") { s.choix = i >= 0 ? i : s.choix >= 0 ? s.choix : parDefaut(s); s.tempo = s.vol.T - s.vol.t; placerAppui(s, s.opt[s.choix]); ev(s, "choix", s.opt[s.choix].x, 0, s.opt[s.choix].z); } return true;
  }
  const parDefaut = s => { let m = 0, e = -9; s.opt.forEach((o, i) => { const v = Math.min(3, ...s.CO.map(p => Math.abs(p.x - o.x))) - (o.id === "ar" ? 0.6 : 0); if (v > e + 0.01) { e = v; m = i; } }); return m; };
  function passer(s) {
    const T = s.T, i = s.por = s.choix >= 0 ? s.choix : parDefaut(s), o = s.opt[i], a = o.qui, k = (0.76 + 0.58 * alea(s)) * (s.qR === 0 ? 1.12 : 1), g = [0.22, 0.12, 0.04][Math.max(0, s.qR)]; geste(s, s.P, "passe", 0.45); ev(s, "passe", ...s.b, s.qR);
    const B = [borne(o.x + gauss(s) * g, -2.6, 2.6), REG.yB, o.z - (s.qR ? 0 : 0.25)], z1 = B[2] - (o.id === "ar" ? 1.05 : 0.75);
    if (s.choix < 0) placerAppui(s, o); const Tp = Math.max(REG.saut / 2 + Math.max(0.24, Math.hypot(a.x - B[0], a.z - z1) / 6.6), o.T * k);   // l'élan dure ce qu'il faut pour être couru
    voler(s, s.b.slice(), B, Tp, "passe", o.h); s.hO.push(o.id); a.v = 6;
    const lead = Tp - REG.saut / 2; s.elan = { x0: a.x, z0: a.z, x1: B[0], z1, T: lead, o, B }; s.vise = 0; s.garde = s.DE.reduce((p, q) => Math.hypot(q.x, q.z - 3.9) < Math.hypot(p.x, p.z - 3.9) ? q : p); s.mire = { x: s.garde.x, z: borne(s.garde.z, 3, 4.4) }; s.cible = { x: s.mire.x, z: s.mire.z };
    // Le contre lit la passe puis court ; un appel réussi le retient un instant. Le second contreur suit le premier et découvre le fond.
    if (T.bloc) { const aspire = s.ap >= 0 && s.ap !== i && !s.lit; s.bloque = { t: s.t + T.rc + (aspire ? 0.16 : 0) + (s.qR === 2 ? 0.05 : 0), x: B[0] * 0.97 + gauss(s) * 0.12 }; if (aspire) s.CO.forEach(p => { p.leurre = s.t; }); } placerDefense(s, o); phase(s, "elan");
  }
  function viser(s, x, z) { const m = s.mire; if (Math.hypot(x - m.x, z - m.z) > 0.001) s.vise += Math.hypot(x - m.x, z - m.z); m.x = borne(x, -HW - 0.12, HW + 0.12); m.z = borne(z, s.T.coups > 1 ? 1 : 2.3, HD + 0.15); }
  // Cinq appuis de suite tenus aussi longtemps, à trois centièmes près : c'est une machine, ou un doigt qui bat la mesure sans regarder ; la durée d'une passe, elle, change à chaque fois. La frappe part alors molle.
  const mecanique = s => { const L = s.tenues; return L.length === 5 && Math.max(...L) - Math.min(...L) < 0.03; };
  // Lever le doigt : frappe pendant le saut, contre pendant l'attaque adverse, rien sinon.
  function lacher(s) {
    if (s.tenu) { s.tenues.push(s.tr - s.tenuT); if (s.tenues.length > 5) s.tenues.shift(); } s.tenu = false; if (s.ph === "saut") { if (s.tp < REG.saut * REG.tot) return false; frapper(s); return true; }
    if (s.ph === "monte" && s.choix >= 0) { const q = s.opt[s.choix].qui; dire(s, "Tenez !", 0, { x: q.x, y: 2.5, z: q.z }); return false; }
    if (s.ph === "elan") { dire(s, "Tenez !", 0, { x: s.elan.o.qui.x, y: 2.5, z: s.elan.o.qui.z }); return false; }
    if (s.ph === "passA" && s.T.contre && !s.saute) { const e = s.vol.t - s.vol.T - s.cal; if (e < -0.45) return false; s.saute = { e }; const c = s.contreur; geste(s, c, "contre", 0.6); c.saut = { t: s.t, d: 0.62, h: 0.85 }; ev(s, "saut", c.x, 0, c.z); return true; } return false;
  }
  /* --- La frappe --- */
  // Où la poche passe le filet, puis les contreurs qui la couvrent ; bords : les extrémités du mur de mains.
  const auFilet = (a, x, z) => a.x + (x - a.x) * -a.z / (z - a.z), murs = s => { const L = s.CO.filter(p => p.z < 1.1).map(p => [p.x - REG.larg, p.x + REG.larg]).sort((a, b) => a[0] - b[0]); if (L.length > 1 && L[1][0] - L[0][1] < 0.16) L.splice(0, 2, [L[0][0], Math.max(L[0][1], L[1][1])]); return L; };
  // Le coup que donnerait le viseur en (x, z) : feinte, lob, block-out, contré ou smash.
  function coupDe(s, x, z) {
    const T = s.T, B = s.elan.B, a = { x: B[0], z: B[2] }; if (T.coups > 1 && z < REG.court) return "feinte"; const xn = auFilet(a, x, z); let m = "smash"; for (const [u, v] of murs(s)) { if (T.coups > 3 && (Math.abs(xn - u) < REG.bord && u > -2.7 || Math.abs(xn - v) < REG.bord && v < 2.7)) m = "blockout"; else if (xn > u && xn < v) return s.arme ? "smash" : T.coups > 2 && z > REG.loin ? "lob" : "barre"; } return m;
  }
  const portee = (s, p, T, k) => s.T.base + p.v * Math.max(0, T - s.T.rd) * (k || 1);
  // L'aimant : une fois le viseur bougé, il glisse vers le sol libre le plus proche, hors de l'ombre et des lignes.
  function aimanter(s, dt) {
    const m = s.mire, k = s.vise > 0.25 ? s.T.aim : 0; if (s.vise < 0.05 && !s.vent) { m.x += (s.garde.x - m.x) * 0.2; m.z += (borne(s.garde.z, 3, 4.4) - m.z) * 0.2; } let bx = m.x, bz = m.z, e = 9; if (k) for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) {
      const x = m.x + i * 0.2, z = m.z + j * 0.24, hors = Math.max(0, Math.abs(x) - HW + 0.22, z - HD + 0.24); if (hors > 0.001 && (i || j)) continue; const q = coupDe(s, x, z); let d = 9; for (const p of s.DE) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); const c = Math.hypot(i * 0.2, j * 0.24) + (hors > 0 ? 0.6 : 0) + (q === "barre" ? 1.1 : 0) + 0.45 * Math.max(0, 1.15 - d) + (q === "feinte" !== m.z < REG.court ? 0.3 : 0); if (c < e) { e = c; bx = x; bz = z; } }
    const v = Math.min(1, dt * 16); s.cible.x += (mel(m.x, bx, k) - s.cible.x) * v; s.cible.z += (mel(m.z, bz, k) - s.cible.z) * v;
  }
  // Un écran et un doigt ont un retard constant : le juge se recentre peu à peu sur l'écart moyen des derniers levers, dans des bornes étroites. Il n'enlève que le retard, pas l'irrégularité.
  const caler = s => { const L = s.retards; if (L.length > 24) L.shift(); s.cal = borne(L.reduce((a, b) => a + b, 0) / (L.length + 2), -0.02, 0.06); };
  const ecartSaut = s => s.tp - REG.saut / 2, qualite = (s, e) => { e = Math.abs(e); return e <= REG.parfait * s.T.fen ? 2 : e <= REG.bon * s.T.fen ? 1 : 0; };
  // Le temps : vif à l'impulsion et à la chute, ralenti au sommet ; de même quand vous vous apprêtez à contrer.
  const allure = s => { if (s.ph === "saut") { const u = ecartSaut(s) / 0.2; return mel(0.95, REG.ral, Math.exp(-u * u)); } if (s.ph === "passA" && s.T.contre && s.tenu && !s.saute) { const u = (s.vol.t - s.vol.T) / 0.2; return mel(1, 0.5, Math.exp(-u * u)); } return s.ph === "vol" && s.tir.fort && !s.calme && s.tr - s.tir.tr0 < REG.fige ? 0.16 : 1; };
  const NOMS = { ligne: "Ligne !", diagonale: "Diagonale !", feinte: "Feinte !", lob: "Lob !", blockout: "Block-out !", smash: "Smash !", arriere: "Arrière !" };
  function frapper(s, oublie) {
    const T = s.T, E = s.elan, o = E.o, a = o.qui, e = ecartSaut(s) - s.cal, tot = e < 0; if (!oublie && Math.abs(e) < 0.16) { s.retards.push(e + s.cal); caler(s); } const mec = !oublie && mecanique(s); let q = oublie || mec || s.appuis > 2 || s.tr - s.tenuT < 0.25 ? 0 : qualite(s, e), genre = coupDe(s, s.cible.x, s.cible.z); if (s.qR === 0 || !s.appuis) q = Math.min(q, 1); const de = [s.b[0], s.b[1], s.b[2]];
    if (q === 0) genre = !oublie && tot && T.coups > 1 ? "feinte" : genre === "feinte" ? "feinte" : "molle"; const sup = s.arme && q > 0; if (q > 0) s.arme = false; const barre = genre === "barre" || genre === "molle" && couvreMur(s, s.cible.x, s.cible.z);
    // Où elle tombe : dispersion, frappe longue quand on lève un peu tard, feinte ramenée derrière le filet.
    const D = REG.disp[q] * (genre === "feinte" ? 0.7 : 1); let tx = s.cible.x + gauss(s) * D, tz = s.cible.z + gauss(s) * D; if (genre === "feinte") tz = borne(tz, 0.8, REG.court - 0.15); else if (q === 1 && !tot) tz += 0.35; if (genre === "molle") tz = Math.max(2.2, tz);
    // Le viseur (ou le vent) peut dépasser la ligne, la frappe levée dans le vert non ; un peu à côté du vert, elle garde une petite marge d'erreur (contrôle : volley-pousse.js).
    { const vert = !oublie && qualite(s, e) === 2, m = vert ? 0.08 : q ? -0.02 : -9; if (m > -1) { tx = borne(tx, m - HW, HW - m); tz = Math.min(tz, HD - m); } } const b = [tx, 0.12, tz], L = Math.hypot(tx - de[0], tz - de[2]);
    const Tv = genre === "feinte" ? (q ? 0.82 : 1.02) : genre === "lob" ? 0.98 - 0.05 * q : genre === "molle" ? 1.02 : L / (REG.vb[q] * o.w) * (sup ? 0.86 : 1), fort = q === 2 && genre !== "feinte" && genre !== "lob", Tr = fort ? Tv * REG.eclair : Tv, marge = genre === "feinte" ? 0.62 : genre === "lob" ? 0.8 : genre === "molle" ? 0.5 : 0.13;
    const cote = Math.abs(de[0]) > 1.1, sg = de[0] < 0 ? -1 : 1, coup = genre === "feinte" || genre === "lob" || genre === "blockout" ? genre : cote && tx * sg > HW - 1.25 ? "ligne" : (cote ? tx * sg < -0.7 : Math.abs(tx - de[0]) > 1.7) ? "diagonale" : "smash";
    voler(s, de, b, Tr, "frappe", cloche(de, b, marge, 0)); const r = s.tir = { q, just: Math.max(0, 1 - Math.abs(e) / (REG.parfait * T.fen)), genre, coup, h: s.vol.h, sup, tot, oublie, poste: o.id, de, b, res: "", qui: a, t0: s.t, or: s.or > 0, demande: demande(s), Td: Tv, T: Tr, fin: Tr, fort, tr0: s.tr };
    if (barre && !sup) { r.res = "contre"; r.fin = Tr * -de[2] / (tz - de[2]); } else if (genre === "blockout") { r.res = "blockout"; r.fin = Tr * -de[2] / (tz - de[2]); } else if (Math.abs(tx) > HW + 0.06 || tz > HD + 0.06) r.res = "dehors";
    else defendre(s, r); for (const p of s.CO) if (p.z < 1.1 && Math.abs(p.x - de[0]) < 1.9) { p.saut = { t: s.t - 0.16, d: 0.66, h: 0.8 }; geste(s, p, "contre", 0.55); }
    r.lu = !r.sup && r.res === "defendu" && s.hC.slice(-2).filter(c => c === coup).length > 1; s.hC.push(coup); if (q === 2) { s.pile++; s.mult = Math.min(4, s.mult + 0.5); if (s.pile >= REG.sup) { s.pile = 0; s.arme = true; r.armer = 1; } } else s.pile = 0;
    dire(s, oublie ? "Trop tard" : mec ? "Lisez la passe" : sup ? "Super smash !" : q === 2 ? "Pile !" : tot ? (q ? "Un peu tôt" : genre === "feinte" ? "Feinte" : "Trop tôt") : q ? "Un peu tard" : "Trop tard", sup ? 2 : q === 2 ? 1 : q ? 0 : genre === "feinte" ? 0 : -1, { x: a.x, y: a.y - 0.45, z: a.z });
    a.pose = "tir"; a.tirT = s.tr; a.fin = s.t + 0.5; a.chute = { t: s.t, y: a.y }; s.tenu = false; phase(s, "vol"); ev(s, "frappe", ...de, sup ? 3 : q); return true;
  }
  const couvreMur = (s, x, z) => { const B = s.elan.B, xn = auFilet({ x: B[0], z: B[2] }, x, z); return murs(s).some(([u, v]) => xn > u + 0.08 && xn < v - 0.08) && z < REG.loin; };
  // La défense : le mieux placé court au point de chute. Marge positive : il l'a. Elle fatigue à chaque échange : pas d'échange sans fin.
  function defendre(s, r) {
    let m = -9, best = null; const T0 = s.T, f = Math.max(0.4, 1 - 0.13 * s.ech) * (r.sup ? 0.3 : 1), L = s.O.filter(p => !p.filet && (!p.passeur || T0.bloc) || p.z > 1.2 && p.filet || r.genre === "feinte" && Math.abs(p.x - r.b[0]) > 1.6); for (const p of L) { const g = portee(s, p, r.Td, f * (r.genre === "feinte" ? 1.05 : 1)) - Math.hypot(p.x - r.b[0], p.z - r.b[2]); if (g > m) { m = g; best = p; } }
    m += gauss(s) * 0.5; if (!r.q) s.molles++; if (r.q > 0 && s.ech >= REG.echMax && s.molles < 2) m = Math.min(m, -0.1); if (!r.q && r.genre === "molle") m = Math.max(m, alea(s) < 0.92 ? 0.6 : m); r.def = best; r.marge = m; r.res = m > 0 ? "defendu" : "point"; r.cloue = r.res === "point" && (r.sup || m < -0.75); if (r.cloue && best) geste(s, best, "cloue", 1.2); else if (best) { best.cx = mel(best.x, r.b[0], 0.92); best.cz = mel(best.z, r.b[2] + 0.2, 0.92); best.v = Math.min(10, s.T.vd * 1.2 * (r.res === "defendu" ? 1.6 / (r.fort ? REG.eclair : 1) : 1)); }
  }
  /* --- Ce qui suit la frappe --- */
  // Le coup que le niveau demande (séquence), et ce que vaut un point selon l'idée du niveau.
  const ORDRE = ["ligne", "diagonale", "feinte"], demande = s => s.T.seq ? ORDRE[s.si] : "";
  function valeur(s, quoi, r) {
    const T = s.T; if (T.double === "contre") return quoi === "contre" ? 3 : 1; if (!r) return 1; if (T.double) return r.coup === T.double || r.poste === T.double ? 2 : 1; if (T.seq) return r.coup === r.demande ? 2 : 1; if (T.or) return r.or ? 3 : 1;
    if (T.zones) { let v = 1; for (const [x0, x1, z0, z1, k] of s.zone) if (r.b[0] >= x0 && r.b[0] <= x1 && r.b[2] >= z0 && r.b[2] <= z1) v = Math.max(v, k); return r.res === "blockout" ? 1 : v; } return 1;
  }
  function arriver(s) {
    const r = s.tir, p = r.def; if (r.res === "dehors") return tomber(s, -1, "Dehors !", "dehors"); if (r.res === "contre") {
      const x = s.b[0]; ev(s, "bloc", x, 2.6, 0, 0); dire(s, "Contré !", -1, { x, y: 3.3, z: 0 }); s.ech++; s.mult = Math.max(1, s.mult - 1); if (alea(s) < s.T.mur) { s.b[1] = 1.2; return marquer(s, -1, "Contré !", "contre-eux"); } const b = [borne(x + gauss(s) * 0.7, -2.5, 2.5), 0.55, -2.3 - alea(s) * 1.2]; voler(s, s.b.slice(), b, 1.12 - 0.02 * s.T.niv, "soutien", 0.9); s.R.guide = 0; phase(s, "recoit"); replier(s); return;
    }
    if (r.res === "blockout") { ev(s, "bloc", s.b[0], 2.6, 0, 1); return marquer(s, 1, NOMS.blockout, "blockout"); }
    if (r.res === "point") { if (p && !r.cloue) { p.cote = r.b[0] < p.x ? -1 : 1; p.cap2 = [r.b[0] - p.x, r.b[2] - p.z]; geste(s, p, "plonge", 0.95); } return marquer(s, 1, r.poste === "ar" && s.T.double === "ar" ? NOMS.arriere : NOMS[r.coup], "smash"); }
    // Défendu : la poche revient, d'un seul coup ou après une passe.
    p.cap2 = [r.b[0] - p.x, r.b[2] - p.z]; p.cote = p.cap2[0] < 0 ? -1 : 1; geste(s, p, r.marge < 0.5 ? "plonge" : "manchette", 0.6); dire(s, r.lu ? "Lu !" : "Défendu !", -1, { x: p.x, y: 2.3, z: p.z }); ev(s, "defendu", r.b[0], 0.5, r.b[2]); s.ech++; s.facile = (!r.q ? 1.12 + 0.14 * s.molles : 1) + (s.ech > REG.echMax ? 0.2 : 0); replier(s); const T = s.T, a = [s.b[0], 0.5, s.b[2]];
    // Coup répété, donc lu : ils le renvoient sec, sans laisser le temps d'un contre.
    if (r.lu) return versVous(s, a, chezVous(s, T.Da * (0.65 + 0.55 * alea(s)), 1.8), T.Tb * 0.62, "retour", 0.35);
    if (alea(s) < T.rend * (!r.q ? 0.3 : r.marge < 0.5 ? 1.2 : 1)) { const b = chezVous(s, T.Da * s.facile * (0.2 + 0.95 * alea(s)), 2); return versVous(s, a, b, T.Tb, "retour", 1.1); }
    const S = s.passA = s.O.find(q => q.passeur && q !== p) || s.O.filter(q => q !== p).sort((u, w) => u.z - w.z)[0], b = [gauss(s) * 0.4, 2.1, 1.5]; s.attA = s.T.duo ? p : s.DE.find(q => q !== p && q !== S && !q.passeur) || p; voler(s, a, b, 0.85, "recA", 1.3); S.cx = b[0]; S.cz = b[2] + 0.1; S.v = 5; s.saute = null; phase(s, "recA");
  }
  // Votre camp se replace ; le mieux placé des attaquants monte au filet pour contrer.
  function replier(s) { const r = s.R; r.guide = 0; r.cx = 0; r.cz = -4; r.v = REG.vr; for (const p of s.nous) if (p !== r) { p.cx = p === s.P ? (s.T.duo ? 0.9 * s.sg : 0) : p.hx * 0.95; p.cz = p === s.P ? -1.2 : -2.5; p.v = 4.4; } s.contreur = s.P; }
  function passerA(s) {
    s.zoneA = (alea(s) < 0.5 ? -1 : 1) * (0.7 + alea(s) * 1.2); s.tipA = alea(s) < s.T.feinteA; geste(s, s.passA, "passe", 0.4); ev(s, "passeA", ...s.b); const b = [s.zoneA, REG.yB, 1.1], a = s.attA, Tp = 1.02 * (0.92 + 0.2 * alea(s)); voler(s, s.b.slice(), b, Tp, "passA", 1.15); a.v = 6; a.cx = b[0]; a.cz = b[2] + 0.3; a.saut = { t: s.t + Tp - 0.4, h: 1.1, d: 0.8 };
    const L = s.nous.filter(p => p !== s.R), c = s.contreur = L.sort((u, w) => Math.abs(u.x - b[0]) - Math.abs(w.x - b[0]))[0]; if (s.T.contre) { c.cx = b[0]; c.cz = -0.5; c.v = 5; } phase(s, "passA");
  }
  function attaquerA(s) {
    const T = s.T, a = s.b.slice(), h = s.saute, e = h ? Math.abs(h.e) : 9, f = T.fen; geste(s, s.attA, s.tipA ? "place" : "frappe", 0.4); for (const p of s.O) { p.cx = p.hx; p.cz = p.hz; p.v = p.filet ? 3 : T.vd; } a[1] = REG.yB;
    if (h && !s.tipA && e <= REG.contre[0] * f) { s.stats.contres++; ev(s, "bloc", a[0], 2.7, 0, 2); s.b = [a[0], 2.7, 0.2]; s.mult = Math.min(4, s.mult + 0.5); s.tir = null; return marquer(s, 1, "Contre !", "contre"); }
    const mou = h && !s.tipA && e <= REG.contre[1] * f; if (mou) { ev(s, "bloc", a[0], 2.7, 0, 1); dire(s, "Touché !", 1, { x: a[0], y: 3.3, z: 0 }); } else if (h) dire(s, s.tipA ? "Feinté !" : h.e < 0 ? "Trop tôt" : "Trop tard", -1, { x: a[0], y: 3.3, z: 0 });
    ev(s, "attaqueA", ...a, s.tipA ? 0 : 2); if (!mou && alea(s) < T.err) { const x = (alea(s) < 0.5 ? -1 : 1) * (HW + 0.5 + alea(s) * 0.5); s.vol = null; versVous(s, a, [x, 0.12, -3 - alea(s) * 2], T.Ta, "faute", 0.2); return; }
    if (s.tipA) return versVous(s, a, [borne(a[0] + gauss(s) * 0.6, -2.5, 2.5), 0.55, -1.6 - alea(s) * 0.5], 1.05, "feinteA", 0.55); versVous(s, a, chezVous(s, T.Da * s.facile * (0.2 + 1.1 * alea(s)) * (mou ? 0.5 : 1), 2), T.Ta / Math.sqrt(s.facile) * (mou ? 1.5 : 1) * Math.pow(0.97, s.ech - 1), "attaque", 0.15);
  }
  // La poche touche le sol, ou sort : le point est décidé à l'impact.
  function tomber(s, camp, mot, quoi) { return marquer(s, camp, mot, quoi); }
  const coef = n => 1 + n / 2;
  function marquer(s, camp, mot, quoi) {
    const T = s.T, r = s.tir, st = s.stats, P0 = REG.pts, p = { x: s.b[0], y: s.b[1], z: s.b[2] }; s.gagnant = camp; s.quoi = quoi; s.vol = null; s.gain = 0;
    if (camp > 0) {
      const v = valeur(s, quoi, r); s.serie++; st.points++; st.serie = Math.max(st.serie, s.serie); let b = P0.base + P0.valeur * (v - 1) + P0.serie * Math.min(4, s.serie - 1); const c = quoi === "contre" ? "contre" : r && quoi !== "faute" ? r.coup : ""; if (quoi === "contre") b += P0.contre; if (c === "feinte") st.feintes++; else if (r && quoi !== "faute" && quoi !== "contre") st.smashs++;
      if (r && quoi !== "faute") { if (r.q === 2) b += P0.pile + P0.fin * r.just;   // plus le lever est exact, plus il rapporte
        if (r.sup) b += P0.super; if (/feinte|lob|blockout/.test(c)) b += P0.rare; if (/ligne|diagonale/.test(c)) b += P0.ligne; if (s.qR === 2 && s.tempo > 0.2 && r.q === 2) { b += P0.trois; st.parfaits++; s.trois = s.t; } if (T.seq && c === r.demande) { s.si = (s.si + 1) % 3; if (!s.si) { s.arme = true; mot = "Séquence !"; } } }
      if (c && c !== s.dernierC) b += P0.varie; if (c) s.dernierC = c; b *= s.mult; s.bonus += b; s.gain = b; const avant = s.pour; if (T.corde) s.corde++; s.pour += v; s.faits.push(v); void avant; dire(s, v > 1 ? mot.replace(" !", "") + " x" + v + " !" : mot, 2, { x: p.x, y: quoi === "contre" || quoi === "blockout" ? 3.4 : 1.5, z: p.z }); ev(s, "pour", p.x, 0, p.z, r && r.sup ? 3 : r && r.q === 2 ? 2 : 1);
    } else { s.contre++; s.corde--; s.serie = 0; s.mult = 1; s.pile = 0; s.faits.push(0); dire(s, mot, -1, { x: p.x, y: 1.6, z: p.z }); ev(s, "perdu", p.x, 0, p.z); }
    for (const q of s.nous) if (s.t > q.fin) geste(s, q, camp > 0 ? "joie" : "triste", 1); for (const q of s.O) if (s.t > q.fin && !(r && r.cloue && q === r.def)) geste(s, q, camp > 0 ? "triste" : "joie", 1);
    const E = etat(s); s.dernier = E !== 0; s.reussi = E > 0; s.mot.g = verser(s); s.rentre = 0; phase(s, "res");
  }
  // Où en est le match : 1 gagné, -1 perdu, 0 en cours. fin(s, d) : ce que donnerait un point de plus (d = 1) ou de moins.
  function issue(T, pour, contre, corde, nb) { if (T.corde) return corde >= T.but ? 1 : corde <= -T.eux || nb >= T.lim ? -1 : 0; if (T.ecart) { const m = Math.max(pour, contre), d = pour - contre; return m >= T.but && Math.abs(d) >= T.ecart || m >= T.but + 3 ? (d > 0 ? 1 : -1) : 0; } return pour >= T.but ? 1 : contre >= T.eux ? -1 : 0; }
  const etat = s => issue(s.T, s.pour, s.contre, s.corde, s.faits.length), balle = s => s.ph === "fiche" ? 0 : issue(s.T, s.pour + 1, s.contre, s.corde + 1, s.faits.length + 1) > 0 ? 1 : issue(s.T, s.pour, s.contre + 1, s.corde - 1, s.faits.length + 1) < 0 ? -1 : 0;
  // Le score est une seule somme : chaque point gagné y verse ce qu'il annonce sous son mot. La qualité des coups et le multiplicateur font la part libre.
  // Une victoire vaut 1 000, toute la part libre et l'écart. Cette somme se gagne point après point (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) :
  // chaque point verse la part du chemin qu'il fait vers la victoire (PART), le dernier paie le reste. Un match perdu garde tout ce qu'il a gagné ; sans un seul geste, rien ne se verse. Le tout fois l'échelle.
  const PART = 0.96;
  const BOUT = [1, 0.88, 0.82, 0.76, 0.88, 0.86, 0.82, 0.88, 0.79, 0.77]; // passé la troisième étoile (2 000), la part des points qui compte encore, par niveau : la quatrième se mérite
  function libre(s, u) {   // u : la part du chemin déjà faite ; la qualité des coups est comptée au rythme tenu
    const T = s.T, n = s.stats.points, b = Math.max(0, s.bonus - REG.pts.base * n) * REG.ech * (ECH[s.n] || 1) / (T.corde ? 5 : Math.max(4.2, (T.but - (T.depart || 0)) * (T.zones || T.double || T.seq || T.or ? 0.72 : 1)));
    return b / Math.max(0.05, u || 1) + 45 * Math.max(0, (T.corde ? 0 : T.ecart ? s.pour - s.contre - 1 : T.eux - s.contre));
  }
  const plein = (s, l) => { const w = 1000 + (l < 1200 ? l : 1200 + 800 * (1 - Math.exp((1200 - l) / 900))); return Math.min(w, 2000) + (BOUT[s.n] || 1) * Math.max(0, w - 2000); };   // ce que vaut une victoire
  function verser(s) {
    const T = s.T, u = s.reussi ? 1 : borne(T.corde ? borne(s.corde / T.but, 0, 1) * 0.5 + borne(s.stats.points / 10, 0, 1) * 0.5 : (s.pour - (T.depart || 0)) / (T.but - (T.depart || 0)), 0, 1), l = libre(s, u), av = s.sco;
    const w = plein(s, l), k = s.reussi ? 1 : PART * u; if (s.gagnant > 0 && s.joue) s.sco = Math.max(av, Math.min(3000 * coef(s.n), Math.max(av + 1, Math.round(w * k * coef(s.n))))); return s.sco - av;
  }
  const score = s => s.sco;
  // Où en est la partie, pour les étoiles du bandeau : les points acquis, plus la part déjà méritée de la prime de victoire si l'on continue au même rythme. À la fin, c'est le score.
  function enVue(s) {
    const T = s.T, d = T.depart || 0; if (s.dernier || s.fini || !s.stats.points) return s.sco; const u = T.corde ? borne(s.corde / T.but, 0, 1) * 0.7 + borne(s.stats.points / 10, 0, 1) * 0.3 : borne((s.pour - d) / (T.but - d), 0, 1), l = libre(s);
    return s.sco + u * Math.max(0, plein(s, l) * coef(s.n) - s.sco);
  }
  /* --- Un pas de temps --- */
  function bouger(s, p, dt) {
    const dx = p.cx - p.x, dz = p.cz - p.z, d = Math.hypot(dx, dz), v = Math.min(p.v, d * 9), wx = d > 1e-4 ? dx / d * v : 0, wz = d > 1e-4 ? dz / d * v : 0, ax = wx - p.vx, az = wz - p.vz, n = Math.hypot(ax, az), k = n > 40 * dt ? 40 * dt / n : 1; p.vx += ax * k; p.vz += az * k; if (p.pose === "plonge" && s.t - p.pt > 0.25) p.vx = p.vz = 0; p.x += p.vx * dt; p.z += p.vz * dt; if (p.filet && p.z < 0.42) p.z = 0.42;
    if (p.saut) { const u = (s.t - p.saut.t) / p.saut.d; p.y = u > 0 && u < 1 ? 4 * p.saut.h * u * (1 - u) : 0; if (u >= 1) p.saut = null; } else if (p.chute) { const u = s.t - p.chute.t; p.y = Math.max(0, p.chute.y - 4.9 * u * u); if (!p.y) { p.chute = null; p.sol = s.tr; } } else p.y = 0; if (s.t > p.fin) p.pose = "pret";
  }
  // Une distance minimale entre deux joueurs d'un même camp, plus grande en profondeur qu'en largeur : vus de derrière, ils ne se cachent pas. Celui qui a la poche à jouer
  // garde sa route, les autres s'écartent, de côté d'abord ; deux contreurs restent coude à coude.
  function rang(s, p) { const f = s.ph; return p === s.R && f === "recoit" || p === s.P && f === "monte" || p === s.contreur && f === "passA" || p === s.passA && f === "recA" || p === s.attA && f === "passA" || (f === "vol" && s.tir.def === p) || p.pose === "plonge" ? 3 : p.filet ? 2 : 1; }
  function ecarter(s, L, dt) {
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, E = s.elan, vol = /elan|saut/.test(s.ph) && E ? E.o.qui : s.tir && s.ph === "vol" ? s.tir.qui : null, but = (vol === b ? E.B[0] : b.cx) - (vol === a ? E.B[0] : a.cx), croise = dx * but < 0 && Math.abs(but) > 0.4, bz = (vol === b ? E.B[2] : b.cz) - (vol === a ? E.B[2] : a.cz), sz = Math.sign(Math.abs(bz) > 0.5 ? bz : dz) || 1;
      const mur = a.filet && b.filet, ax = mur ? 0.84 : croise ? 1.7 : 1.1, az = mur ? 0.6 : croise ? 0.9 : 1.6; if (Math.abs(dz) >= az || Math.abs(dx) >= ax) continue; const besoin = croise && !mur ? az * Math.sqrt(1 - dx * dx / (ax * ax)) - dz * sz : ax * Math.sqrt(1 - dz * dz / (az * az)) - Math.abs(dx); if (besoin <= 0) continue;
      const ra = a === vol ? 4 : rang(s, a), rb = b === vol ? 4 : rang(s, b), q = Math.min(besoin, (besoin * 16 + 0.4) * dt, (Math.hypot(dx, dz) < 0.75 ? 7 : croise ? 5 : 4) * dt), camp = a.z < 0 ? -1 : 1, ka = ra > rb ? 0 : ra < rb ? 1 : 0.5;
      if (croise && !mur) { for (const [p, d] of [[a, -sz * q * ka], [b, sz * q * (1 - ka)]]) { const z = p.z + d; p.z = z * camp > 0.55 ? z : p.z; } continue; }   // leurs routes se croisent : l'un passe devant, l'autre derrière
      const sg = Math.abs(dx) > 0.02 ? Math.sign(dx) : a.hx <= b.hx ? 1 : -1; for (const [p, d] of [[a, -sg * q * ka], [b, sg * q * (1 - ka)]]) if (d) { const x = borne(p.x + d, -HW - 0.3, HW + 0.3); if (Math.abs(x - p.x) < Math.abs(d) * 0.5) { const z = p.z + (p === b === dz >= 0 ? 1 : -1) * Math.abs(d); if (z * camp > 0.55) p.z = z; } p.x = x; }
    }
  }
  function unPas(s) {
    if (s.ph === "fiche" || s.fini) return; const T = s.T, dt = PAS * allure(s); s.tr += PAS; s.t += dt; s.tp += dt; const v = s.vol, E = s.elan, enVol = s.ph === "elan" || s.ph === "saut";
    // Sans votre doigt, le réceptionneur fait seul une partie du chemin.
    if (s.ph === "recoit" && !s.R.guide && v.t > 0.18) { const r = s.R; r.cx = mel(r.x, v.b[0], T.auto); r.cz = mel(r.z, v.b[2], T.auto); r.v = REG.vr * 0.6; } else if (s.R.guide) s.R.v = REG.vr;
    if (s.bloque && enVol && s.t > s.bloque.t) s.CO.forEach((p, i) => { p.v = T.vc * (i ? 1.12 : 1); const x = s.bloque.x; p.cx = borne(x + (i ? (s.CO[0].x + 0.05 > x === x > 0 ? 1 : -1) * 0 + (x > 0 ? -0.84 : 0.84) : 0), -2.6, 2.6); p.cz = 0.45; });
    for (const p of s.nous) if (!(enVol && p === E.o.qui)) bouger(s, p, dt); for (const p of s.O) bouger(s, p, dt); ecarter(s, s.nous, dt); ecarter(s, s.O, dt);
    if (v) { v.t += dt; s.b = ou(v, Math.min(v.t, v.type === "passe" || v.type === "passA" ? 9 : v.T)); } if (s.or && !/servA|recoit|res|pause/.test(s.ph) || s.or && s.ech) s.or = Math.max(0, s.or - dt);
    if (enVol) {
      const a = E.o.qui; if (s.ph === "elan") { const u = Math.min(1, s.tp / E.T), k = u * (0.55 + 0.45 * u); a.x = mel(E.x0, E.x1, k); a.z = mel(E.z0, E.z1, k); a.vx = (E.x1 - E.x0) / E.T; a.vz = (E.z1 - E.z0) / E.T; a.y = 0; a.saut = a.chute = null; } else { const u = Math.min(1.15, s.tp / (REG.saut / 2)); a.x = mel(E.x1, E.B[0] - (E.B[0] > 2 ? 0.2 : 0.24), Math.min(1, u)); a.z = mel(E.z1, E.B[2] - 0.22, u); const w = s.tp / REG.saut; a.y = 4 * REG.haut * w * (1 - w); a.vx = a.vz = 0; }
      if (s.ph === "saut" && T.suit && s.vise) for (const p of s.DE) { const d = Math.hypot(s.cible.x - p.x, s.cible.z - p.z); if (d > 0.3 && d < 2.6) { p.cx = p.x + (s.cible.x - p.x) / d * 0.6; p.cz = p.z + (s.cible.z - p.z) / d * 0.6; p.v = T.suit; } }
      if (s.vent) { s.mire.x = borne(s.mire.x + s.vent * dt * 1.6, -HW - 0.6, HW + 0.6); } if ((s.pasA = (s.pasA || 0) + 1) % 4 === 0) aimanter(s, PAS * 4);
    }
    switch (s.ph) {
      case "pause": if (s.tp > 0.12) engager(s); break;
      case "servA": { const p = s.serveur; if (s.tp < 0.1 && s.attend < 1.6 && Math.hypot(p.x - p.cx, p.z - p.cz) > 0.35) { s.attend += dt; s.tp = 0; } const u = s.tp; s.b = [p.x, 1.2 + (u > 0.25 ? 1.1 * doux((u - 0.25) / 0.25) : 0), p.z - 0.35]; p.pose = u > 0.25 ? "arme" : "tient"; p.fin = s.t + 0.1; if (u > 0.52) serviceA(s); break; }
      case "recoit": if (v.t >= v.T) { if (v.type === "faute") { s.tir = null; marquer(s, 1, "Dehors !", "faute"); } else recevoir(s); } break;
      case "monte": if (v.t >= v.T) passer(s); break;
      case "elan": if (s.tp >= E.T) { phase(s, "saut"); ev(s, "envol", E.x1, 0, E.z1); } break;
      case "saut": if (s.tp >= REG.saut * 0.86) frapper(s, true); break;   // doigt gardé trop longtemps, ou oublié : une frappe molle, en retombant
      case "vol": if (v.t >= s.tir.fin) arriver(s); break;
      case "recA": if (v.t >= v.T) passerA(s); break;
      case "passA": if (v.t > v.T - 0.3 && s.attA.pose !== "arme") geste(s, s.attA, "arme", 0.7); if (v.t >= v.T && (!T.contre || s.saute || !s.tenu || v.t >= v.T + REG.contre[1] * T.fen)) attaquerA(s); break;
      case "res": if (s.tp > 0.5 && !s.dernier && !s.rentre) { s.rentre = 1; chezSoi(s); auService(s); for (const p of s.nous) p.v = 4.4; s.serveur.fin = s.t; } if (s.tp > REG.res * (s.dernier ? 1.15 : 1)) { if (s.dernier) s.fini = true; else engager(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "pause"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { temoin: null, creer, pas, lancer, tour, score, enVue, libre, appuyer, lacher, guider, viser, guidable, coupDe, murs, auFilet, ecartSaut, qualite, allure, portee, demande, balle, etat, ou, engager, recevoir, passer, passerA, REG, DUR, NIVEAUX, EQUIPES, POSTES };

  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra : hauteur HC, recul ZC, place X, penchée (SI, CO) ; F, sa focale. REF, haute et fixe, sert à peindre les lieux ; en jeu, elle bouge à chaque image.
  const REF = { F: 452, SI: Math.sin(0.6), CO: Math.cos(0.6), HC: 11.4, ZC: -13.53, X: 0, CY: 298 }, HZ = 158, SOL = { r: 64 }, XS = 6.6, ZB = -9, ZT = 10.5;   // HZ : horizon peint ; SOL.r : pixels par mètre du sol peint ; XS, ZB, ZT : ses bords
  let CAM = REF; const proj = (x, y, z) => { const dz = z - CAM.ZC, dy = y - CAM.HC, k = CAM.F / Math.max(0.4, dz * CAM.CO - dy * CAM.SI); return [180 + (x - CAM.X) * k, CAM.CY - (dz * CAM.SI + dy * CAM.CO) * k, k]; };
  const sous = (c, f) => { const a = CAM; CAM = c; try { return f(); } finally { CAM = a; } };
  // Un cadrage se dit en termes d'écran : si, la pente ; y0 et k0, la hauteur et l'échelle (px par mètre) du sol au filet ; k1, l'échelle à la profondeur z1 ; x, le milieu.
  function objectif(c, to) { const CO = Math.sqrt(1 - c.si * c.si), F = c.z1 * CO / (1 / c.k1 - 1 / c.k0), p0 = F / c.k0, w0 = (320 - c.y0) / c.k0; to.F = F; to.SI = c.si; to.CO = CO; to.ZC = -(p0 * CO + w0 * c.si); to.HC = p0 * c.si - w0 * CO; to.X = c.x; to.CY = 320; return to; }
  // Un point de l'écran vers le sol.
  const sol = (px, py) => { const t = (CAM.CY - py) / CAM.F, dz = CAM.HC * (CAM.CO + t * CAM.SI) / Math.max(0.05, CAM.SI - t * CAM.CO), k = CAM.F / (dz * CAM.CO + CAM.HC * CAM.SI); return { x: (px - 180) / k + CAM.X, z: dz + CAM.ZC }; };
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tracer = (g, L) => { g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.closePath(); };
  const plan = (g, L, coul) => { tracer(g, L); g.fillStyle = coul; g.fill(); };
  const deg = (g, x0, y0, x1, y1, L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
  const halo = (g, x, y, r, coul, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(0.4, "rgba(" + coul + "," + a * 0.38 + ")"); d.addColorStop(1, "rgba(" + coul + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // Les lieux. sol, jeu, lignes : couleurs ; teinte : celle des ombres ; ombre : longueur portée par mètre de hauteur (x, z) ; brille : reflet du sol ; grain : ce que le sol soulève.
  const LIEUX = {
    gymnase: { teinte: "38,7,90", sol: ["#B98A4E", "#E6BD7E"], jeu: ["#D98F4A", "#F2B871"], lignes: "#FFFBF2", ombre: [0.55, -0.35], brille: 0.2, grain: "255,240,205", lum: "255,238,190", voile: 0.1 },
    plage: { teinte: "70,40,60", sable: 1, sol: ["#E9C98C", "#FBE7BC"], jeu: ["#F0D49C", "#FFF0CD"], lignes: "#3A6FD8", ombre: [-0.45, -0.3], brille: 0, grain: "246,220,160", lum: "255,255,225", voile: 0 },
    froid: { teinte: "30,60,110", sol: ["#9CC4DD", "#D9EEF9"], jeu: ["#7FB4D6", "#BFE2F4"], lignes: "#FFFFFF", ombre: [0.1, -0.2], brille: 0.42, grain: "255,255,255", lum: "220,244,255", voile: 0.05 },
    couchant: { teinte: "80,16,70", sable: 1, sol: ["#A8604E", "#E9A06A"], jeu: ["#B96C52", "#F2B077"], lignes: "#FFF0D0", ombre: [0.28, -1.5], brille: 0, grain: "255,190,120", lum: "255,180,90", voile: 0.14 },
    nuit: { teinte: "0,0,14", sol: ["#0B0630", "#170B52"], jeu: ["#120A44", "#27136E"], lignes: "#4CF3E0", ombre: [0, -0.2], brille: 0.4, grain: "120,255,235", lum: "150,90,255", voile: 0.1, neon: 1 },
    toit: { teinte: "35,20,80", sol: ["#7C86A6", "#A9B1C9"], jeu: ["#3F7E8C", "#64A7AE"], lignes: "#FFFBF2", ombre: [-0.9, -0.5], brille: 0.08, grain: "225,230,245", lum: "255,226,190", voile: 0.06 },
    arene: { teinte: "8,0,40", sol: ["#2A1670", "#4B2FA6"], jeu: ["#D9702F", "#F49A54"], lignes: "#FFFFFF", ombre: [0, -0.15], brille: 0.34, grain: "255,236,170", lum: "255,240,200", voile: 0.12 },
    lune: { teinte: "10,8,60", sable: 1, sol: ["#3A3F78", "#5F68A6"], jeu: ["#464C8A", "#7781BE"], lignes: "#FFE9A8", ombre: [-0.5, -0.9], brille: 0, grain: "180,190,240", lum: "200,215,255", voile: 0.12 },
  };
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"];
  // Un spectateur, petit et rond ; sombre : silhouette de nuit.
  function badaud(g, x, y, e, h, sombre) {
    const t = TENUES[Math.floor(h() * TENUES.length)], p = PEAUX[Math.floor(h() * PEAUX.length)], coif = h();
    g.fillStyle = sombre ? "rgba(30,14,92,.95)" : t; g.beginPath(); g.roundRect(x - e * 0.5, y - e * 0.1, e, e * 1.2, [e * 0.42, e * 0.42, 0, 0]); g.fill();
    if (!sombre) { g.fillStyle = "rgba(20,4,70,.25)"; g.fillRect(x + e * 0.12, y, e * 0.38, e * 1.1); }
    g.fillStyle = sombre ? "rgba(52,30,130,.95)" : p; g.beginPath(); g.arc(x, y - e * 0.42, e * 0.36, 0, 6.3); g.fill();
    g.fillStyle = sombre ? "rgba(74,48,160,.95)" : coif < 0.4 ? "#A8E3F2" : coif < 0.7 ? "#3A2316" : "#8C5A2C"; g.beginPath(); g.arc(x, y - e * 0.52, e * 0.38, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
  }
  // Le terrain : sol tout autour, aire de jeu, lignes en vraie largeur, usure et grain.
  const mot = (g, t, x, y, px, coul, inc) => { g.save(); g.translate(x, y); if (inc) g.rotate(inc); texte(g, t, 0, 0, px, coul); g.restore(); };
  // Une salle : mur du fond, murs de côté, plinthes.
  function parois(g, a, b, c, x0) { const X = x0 || 8, z = 12; plan(g, [[-X, 0, z], [X, 0, z], [X, 10, z], [-X, 10, z]], deg(g, 0, 40, 0, proj(0, 0, z)[1], a)); for (const s of [-1, 1]) { const p = proj(s * X, 0, z), q = proj(s * X, 0, -2); plan(g, [[s * X, 0, z], [s * X, 0, -4], [s * X, 12, -4], [s * X, 12, z]], deg(g, p[0], 0, q[0], 0, b)); if (c) plan(g, [[s * X, 0, z], [s * X, 0, -4], [s * X, 0.5, -4], [s * X, 0.5, z]], c); } if (c) plan(g, [[-X, 0, z], [X, 0, z], [X, 0.5, z], [-X, 0.5, z]], c); }
  const DECORS = {
    // Le gymnase : verrières au soleil, espaliers, panier replié, banc des remplaçants.
    gymnase(g, h, F2) {
      parois(g, ["#6D4AA8", "#C9A6D6", "#F0D9C4"], ["#D9BFA6", "#A989A0"], "#4A2F7A");
      for (let i = 0; i < 4; i++) { const x = -6.6 + i * 3.5; const a = proj(x, 8.2, 12), b = proj(x + 2.7, 4.6, 12); g.fillStyle = "#3B2470"; g.fillRect(a[0] - 2, a[1] - 2, b[0] - a[0] + 4, b[1] - a[1] + 4); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#BFE6FF", "#FFF6DA"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.fillStyle = "rgba(80,150,90,.6)"; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(a[0] + (b[0] - a[0]) * (j + 0.5) / 5, b[1], 6 + h() * 4, Math.PI, 0); g.fill(); } g.strokeStyle = "#3B2470"; g.lineWidth = 1.6; g.beginPath(); for (let j = 1; j < 3; j++) { g.moveTo(mel(a[0], b[0], j / 3), a[1]); g.lineTo(mel(a[0], b[0], j / 3), b[1]); } g.moveTo(a[0], (a[1] + b[1]) / 2); g.lineTo(b[0], (a[1] + b[1]) / 2); g.stroke(); halo(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 60, "255,248,215", 0.5); }
      // Espaliers aux murs de côté.
      for (const s of [-1, 1]) for (let z = 1; z < 11; z += 2.4) { plan(g, [[s * 7.95, 0.4, z], [s * 7.95, 0.4, z + 1.9], [s * 7.95, 4.4, z + 1.9], [s * 7.95, 4.4, z]], "rgba(90,45,20,.35)"); g.strokeStyle = "#8A5426"; for (let y = 0.6; y < 4.4; y += 0.42) { const a = proj(s * 7.8, y, z), b = proj(s * 7.8, y, z + 1.9); g.lineWidth = 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      // Banderole, panier de basket relevé, horloge.
      const a = proj(-3.4, 3.9, 12), b = proj(3.4, 2.9, 12); g.fillStyle = N; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 3); g.fill(); g.strokeStyle = Y; g.lineWidth = 1.2; g.stroke(); texte(g, "PHARMACOTECHNIE", 180, (a[1] + b[1]) / 2 + 1, 11, Y);
      const q = proj(0, 8.6, 11.5); g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.roundRect(q[0] - 19, q[1] - 6, 38, 25, 3); g.fill(); g.stroke(); g.strokeStyle = O; g.lineWidth = 2; g.strokeRect(q[0] - 7, q[1] + 4, 14, 10); g.beginPath(); g.ellipse(q[0], q[1] + 21, 8, 2.6, 0, 0, 6.3); g.stroke();
      for (let i = 0; i < 11; i++) { const p = proj(-5.6 + i * 1.12, 0.75, 11), k = p[2]; g.fillStyle = "rgba(38,7,109,.3)"; g.beginPath(); g.ellipse(p[0], p[1] + k * 0.75, k * 0.45, 2, 0, 0, 6.3); g.fill(); badaud(F2, p[0], p[1], k * 0.66, h); } plan(g, [[-6.2, 0.5, 11.3], [6.2, 0.5, 11.3], [6.2, 0.62, 10.8], [-6.2, 0.62, 10.8]], "#8A5426");
      g._apres = null;
    },
    // Plein air, au bord de l'eau. o : heure du jour.
    plage(g, h, F2, o) {
      o = o || { ciel: ["#2F8FE0", "#8FD2F7", "#E4F7FF"], mer: ["#1D7FC4", "#38B4CF", "#BFEFE0"], astre: [300, 92, 13, "255,255,230", "#FFFBE0"] };
      const y1 = proj(0, 0, 14)[1]; g.fillStyle = deg(g, 0, 40, 0, HZ, o.ciel); g.fillRect(0, 0, W, HZ + 1); const A = o.astre;
      if (o.lune) { g.fillStyle = "#FFFFFF"; for (let i = 0; i < 110; i++) { g.globalAlpha = 0.25 + h() * 0.75; const r = 0.4 + h() * 0.8; g.beginPath(); g.arc(h() * W, 50 + h() * 95, r, 0, 6.3); g.fill(); } g.globalAlpha = 1; }
      halo(g, A[0], A[1], A[2] * 9, A[3], 0.8); g.fillStyle = A[4]; g.beginPath(); g.arc(A[0], A[1], A[2], 0, 6.3); g.fill(); if (o.lune) { g.fillStyle = "rgba(170,180,220,.55)"; for (const [a, b, r] of [[-5, -3, 3.4], [4, 3, 2.6], [1, -7, 1.8]]) { g.beginPath(); g.arc(A[0] + a, A[1] + b, r, 0, 6.3); g.fill(); } }
      // Nuages, éclairés du côté de l'astre.
      for (let i = 0; i < (o.lune ? 3 : 6); i++) { const x = h() * W, y = 66 + h() * 60, l = 26 + h() * 34; for (const [c, d] of o.nuage || [["rgba(150,190,230,.6)", 3], ["rgba(255,255,255,.92)", 0]]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 5; j++) { const u = (j - 2) / 2; g.ellipse(x + u * l * 0.8, y + d, l * 0.36, l * (0.2 - 0.06 * u * u) * 0.9, 0, 0, 6.3); } g.fill(); } }
      // Le large : île, voiles, puis l'eau qui s'éclaircit au bord.
      g.fillStyle = o.ile || "#5C9BB8"; g.beginPath(); g.moveTo(18, HZ); g.quadraticCurveTo(44, HZ - 20, 74, HZ - 9); g.quadraticCurveTo(100, HZ - 15, 128, HZ); g.fill();
      g.fillStyle = deg(g, 0, HZ, 0, y1, o.mer); g.fillRect(0, HZ, W, y1 - HZ + 2);
      for (const [x, e, c] of [[205, 1, O], [252, 0.7, C], [150, 0.55, P]]) { const y = HZ + 7 * e; g.fillStyle = o.sombre || c; g.beginPath(); g.moveTo(x, y - 19 * e); g.lineTo(x + 9 * e, y - 3); g.lineTo(x, y - 3); g.fill(); g.fillStyle = o.sombre || "#FFFFFF"; g.beginPath(); g.moveTo(x - 1.4, y - 16 * e); g.lineTo(x - 7 * e, y - 3); g.lineTo(x - 1.4, y - 3); g.fill(); g.fillStyle = o.sombre || N; g.beginPath(); g.ellipse(x, y - 1.6, 9 * e, 2.2 * e, 0, 0, Math.PI); g.fill(); }
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; for (let i = 0; i < 70; i++) { const y = HZ + 3 + h() * (y1 - HZ - 6), x = h() * W, l = 3 + (y - HZ) * 0.25; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); }
      g._apres = () => {
        g.fillStyle = "rgba(255,255,255," + (o.lune ? 0.4 : 0.85) + ")"; g.beginPath(); g.moveTo(0, y1 - 2); for (let x = 0; x <= W; x += 12) g.quadraticCurveTo(x + 6, y1 + 2 + 3 * Math.sin(x * 0.05), x + 12, y1 + 2 * Math.sin(x * 0.09)); g.lineTo(W, y1 - 3); g.lineTo(0, y1 - 3); g.fill();
        g.fillStyle = "rgba(90,45,40,.16)"; g.fillRect(0, y1 + 2, W, 7);
        // Parasols, serviettes et glacières, de part et d'autre.
        for (const [x, z, c, d] of [[-6.6, 9.8, O, C], [6.4, 10.2, "#4E8FE0", C], [-6.9, 4.4, "#5FBF97", Y], [7, 5, P, V]]) {
          const p = proj(x, 0, z), k = p[2], t = proj(x + 0.2, 2.5, z); g.fillStyle = "rgba(50,20,50,.24)"; g.beginPath(); g.ellipse(p[0] - k * 0.5, p[1] + 3, k * 1.3, k * 0.42, 0, 0, 6.3); g.fill(); g.strokeStyle = o.sombre || "#F4EEFF"; g.lineWidth = Math.max(1.6, k * 0.08); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(t[0], t[1]); g.stroke();
          const r = k * 1.35; for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? d : c; g.beginPath(); g.moveTo(t[0], t[1] - r * 0.55); g.quadraticCurveTo(t[0] + (i - 3) / 3 * r * 0.75, t[1] - r * 0.42, t[0] + (i - 3) / 3 * r, t[1]); g.lineTo(t[0] + (i - 2) / 3 * r, t[1]); g.quadraticCurveTo(t[0] + (i - 2) / 3 * r * 0.75, t[1] - r * 0.42, t[0], t[1] - r * 0.55); g.fill(); }
          g.fillStyle = deg(g, t[0] - r, 0, t[0] + r, 0, ["rgba(255,255,255,.3)", "rgba(255,255,255,0)", "rgba(30,0,80,.35)"]); g.beginPath(); g.moveTo(t[0] - r, t[1]); g.quadraticCurveTo(t[0] - r * 0.6, t[1] - r * 0.55, t[0], t[1] - r * 0.55); g.quadraticCurveTo(t[0] + r * 0.6, t[1] - r * 0.55, t[0] + r, t[1]); g.fill();
          g.fillStyle = "#E9F4FF"; g.strokeStyle = N; g.lineWidth = 1; g.beginPath(); g.roundRect(p[0] + k * 0.5, p[1] - k * 0.42, k * 0.8, k * 0.5, 2); g.fill(); g.stroke(); g.fillStyle = "#4E8FE0"; g.fillRect(p[0] + k * 0.5, p[1] - k * 0.42, k * 0.8, k * 0.14);
        }
        for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, p = proj(s * (5.6 + h() * 1.1), 0.7, 11.6 - (i >> 1) * 1.1); badaud(F2, p[0], p[1], p[2] * 0.62, h, 0); }
        if (o.voile) { g.fillStyle = o.voile; g.fillRect(0, y1 - 4, W, 60); }
      };
    },
    couchant(g, h, F2) { DECORS.plage(g, h, F2, { ciel: ["#3B1F7A", "#B2467E", "#F58B4C", "#FFD27A"], mer: ["#F0935A", "#A5507E", "#5B3A86"], astre: [180, HZ - 7, 21, "255,196,110", "#FFF3C4"], nuage: [["rgba(90,30,100,.6)", 2.5], ["rgba(255,160,120,.8)", 0]], ile: "#5A2C6E", sombre: "#3A1A58", voile: "rgba(120,40,70,.12)" }); },
    lune(g, h, F2) {
      DECORS.plage(g, h, F2, { ciel: ["#070326", "#141048", "#2C2C78"], mer: ["#2A3580", "#1B2360", "#3B4690"], astre: [262, 88, 15, "205,220,255", "#F4F7FF"], nuage: [["rgba(20,20,70,.6)", 2], ["rgba(90,100,170,.5)", 0]], ile: "#0E0B3A", sombre: "#151045", lune: 1, voile: "rgba(10,8,60,.3)" });
      const fin = g._apres; g._apres = () => { fin();
        // Guirlandes de lampions entre des mâts, et leur lumière sur le sable.
        for (const s of [-1, 1]) for (let i = 0; i < 1; i++) { const z0 = 9 - i * 5, a = proj(s * 5.6, 3.6, z0), b = proj(s * 5.6, 3.6, z0 - 5), m = proj(s * 5.6, 0, z0); g.strokeStyle = "#8C6A44"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(a[0], a[1]); g.stroke(); g.strokeStyle = "rgba(255,230,170,.7)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 16, b[0], b[1]); g.stroke(); for (let j = 1; j < 5; j++) { const u = j / 5, x = mel(a[0], b[0], u), y = mel(a[1], b[1], u) + 32 * u * (1 - u), c = [["255,170,90", O], ["255,225,120", Y], ["240,150,220", P]][j % 3]; halo(g, x, y + 4, 24, c[0], 0.6); g.fillStyle = c[1]; g.beginPath(); g.ellipse(x, y + 4, 3.6, 4.6, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(x - 1, y + 3, 1, 2, 0, 0, 6.3); g.fill(); } const f = proj(s * 5.4, 0, z0 - 2.5); g.save(); g.translate(f[0], f[1]); g.scale(1, 0.4); halo(g, 0, 0, 80, "255,190,110", 0.3); g.restore(); }
      };
    },
    // La chambre froide : panneaux isothermes, rayonnages de caisses, évaporateur givré, thermomètre.
    froid(g, h, F2) {
      parois(g, ["#7FA9C6", "#DDF0FA", "#F6FCFF"], ["#E3F2FB", "#8DB4CF"], "#6C98B8");
      g.strokeStyle = "rgba(90,140,180,.5)"; g.lineWidth = 1; for (let x = -8; x <= 8; x += 2) { const a = proj(x, 0.5, 12), b = proj(x, 10, 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      // L'évaporateur et ses deux hélices sont au plafond du fond ; dessous, la porte à lanières.
      const a = proj(-4.6, 9.2, 11.6), b = proj(4.6, 7.2, 11.6); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#F2F9FE", "#A9C6DA"]); g.strokeStyle = "#3F6E92"; g.lineWidth = 1.4; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 4); g.fill(); g.stroke(); for (const x of [-2.6, 2.6]) { const p = proj(x, 8.2, 11.6); g.fillStyle = "#2B4E6C"; g.beginPath(); g.arc(p[0], p[1], 14, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; for (let r = 4; r < 14; r += 3.4) { g.beginPath(); g.arc(p[0], p[1], r, 0, 6.3); g.stroke(); } } texte(g, "4,0 °C", 180, (a[1] + b[1]) / 2 + 1, 13, "#E0452E");
      g.fillStyle = "#FFFFFF"; for (let x = a[0]; x < b[0]; x += 5) { const l = 3 + h() * 11; g.beginPath(); g.moveTo(x, b[1] - 1); g.lineTo(x + 4.4, b[1] - 1); g.lineTo(x + 2.2, b[1] + l); g.fill(); }
      const c = proj(-1.6, 5, 12), d = proj(1.6, 0, 12); g.fillStyle = "#5C88A8"; g.fillRect(c[0] - 3, c[1] - 3, d[0] - c[0] + 6, d[1] - c[1] + 3); for (let i = 0; i < 7; i++) { const w = (d[0] - c[0]) / 7; g.fillStyle = deg(g, c[0] + i * w, 0, c[0] + (i + 1) * w, 0, ["rgba(235,250,255,.95)", "rgba(160,205,230,.9)"]); g.fillRect(c[0] + i * w, c[1], w - 0.7, d[1] - c[1]); }
      const rayon = (x0, z0, x1, z1) => { for (let e = 0; e < 4; e++) { const y = 0.2 + e * 1.55; for (let j = 0; j < 5; j++) { const u = (j + 0.12) / 5, v = (j + 0.88) / 5, X0 = mel(x0, x1, u), Z0 = mel(z0, z1, u), X1 = mel(x0, x1, v), Z1 = mel(z0, z1, v), t = 0.6 + h() * 0.6, co = [O, V, "#5B9BD0", Y, "#5FBF97", P][Math.floor(h() * 6)]; plan(g, [[X0, y, Z0], [X1, y, Z1], [X1, y + t, Z1], [X0, y + t, Z0]], co); plan(g, [[X0, y + t * 0.3, Z0], [X1, y + t * 0.3, Z1], [X1, y + t * 0.62, Z1], [X0, y + t * 0.62, Z0]], "rgba(255,255,255,.8)"); plan(g, [[X0, y + t - 0.08, Z0], [X1, y + t - 0.08, Z1], [X1, y + t + 0.07, Z1], [X0, y + t + 0.07, Z0]], "rgba(255,255,255,.92)"); } const p = proj(x0, y - 0.05, z0), q = proj(x1, y - 0.05, z1); g.strokeStyle = "#4F7FA3"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } for (const u of [0, 0.5, 1]) { const p = proj(mel(x0, x1, u), 0, mel(z0, z1, u)), q = proj(mel(x0, x1, u), 6.4, mel(z0, z1, u)); g.strokeStyle = "#3F6E92"; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } };
      rayon(-7.8, 11.7, -2.4, 11.7); rayon(2.4, 11.7, 7.8, 11.7); rayon(-7.7, 10.6, -7.7, 3); rayon(7.7, 10.6, 7.7, 3);
      for (const x of [-3.5, -2.4, 2.4, 3.5]) { const p = proj(x, 0.75, 10.8); badaud(F2, p[0], p[1], p[2] * 0.66, h); }
      g._apres = null;
    },
    // La salle de nuit : lumière noire, tubes fluorescents, enceintes, foule en ombres chinoises.
    nuit(g, h, F2) {
      parois(g, ["#05021C", "#150A48", "#2A1272"], ["#1B0D58", "#070322"], "#0A0428");
      const tube = (L, c, e) => { g.save(); g.lineCap = g.lineJoin = "round"; g.shadowColor = c; g.shadowBlur = 16; for (const [w, k] of [[(e || 3) + 2, c], [e || 3, c], [(e || 3) * 0.4, "#FFFFFF"]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.stroke(); } g.restore(); };
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) tube([[s * 7.9, 1.6 + i * 2, -1], [s * 7.9, 1.6 + i * 2, 11.9], [s * (4.7 - i * 0.7), 1.6 + i * 2, 11.9]], ["#FF4FB4", "#7B5CFF", "#3DF0E0"][i]);
      const p = proj(0, 6.6, 11.9); g.save(); g.shadowColor = "#FF4FB4"; g.shadowBlur = 18; texte(g, "SALLE DE NUIT", 180, p[1], 19, "#FF8FD0"); g.shadowBlur = 5; texte(g, "SALLE DE NUIT", 180, p[1], 19, "#FFE3F4"); g.shadowColor = "#5CF0A0"; g.shadowBlur = 14; g.strokeStyle = "#8CFFC4"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); const y = p[1] - 27; g.moveTo(180, y - 10); g.lineTo(180, y + 10); g.moveTo(170, y); g.lineTo(190, y); g.stroke(); g.restore();
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = proj(s * 5.7 - 0.8, 3.2 - i * 1.6, 11.3), b = proj(s * 5.7 + 0.8, 1.7 - i * 1.6, 11.3); g.fillStyle = "#090322"; g.strokeStyle = "#5B3AC0"; g.lineWidth = 1; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 2); g.fill(); g.stroke(); g.strokeStyle = "#B9A6F0"; g.beginPath(); g.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 8, 0, 6.3); g.stroke(); g.fillStyle = "#3A1F96"; g.beginPath(); g.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4, 0, 6.3); g.fill(); }
      for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const q = proj(-4.6 + i * 0.76 + r * 0.3, 1.5 - r * 0.7, 11.4 - r * 0.7), k = q[2] * 0.68; badaud(F2, q[0], q[1], k, h, 1); if (h() < 0.5) { const c = ["#5CF0A0", "#FF6FC0", "#4CF3E0", Y][Math.floor(h() * 4)]; F2.save(); F2.shadowColor = c; F2.shadowBlur = 8; F2.strokeStyle = c; F2.lineWidth = 2.2; F2.lineCap = "round"; F2.beginPath(); F2.moveTo(q[0] + 4, q[1] - k * 0.4); F2.lineTo(q[0] + 7 + h() * 4, q[1] - k * 1.4); F2.stroke(); F2.restore(); } }
      g._apres = null;
    },
    // Le toit de l'hôpital : fin d'après-midi, la ville en contrebas, la plateforme et son H.
    toit(g, h, F2) {
      const y1 = proj(0, 0, 12)[1]; g.fillStyle = deg(g, 0, 40, 0, y1, ["#3F6FC2", "#9CC3EA", "#FFE3C0", "#FFC58E"]); g.fillRect(0, 0, W, y1 + 2); halo(g, 326, 120, 150, "255,236,190", 0.85); g.fillStyle = "#FFF8DC"; g.beginPath(); g.arc(326, 120, 10, 0, 6.3); g.fill();
      for (let i = 0; i < 6; i++) { const x = h() * W, y = 62 + h() * 40, l = 30 + h() * 40; for (const [c, d] of [["rgba(200,140,150,.55)", 3], ["rgba(255,240,225,.9)", 0]]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 5; j++) { const u = (j - 2) / 2; g.ellipse(x + u * l * 0.8, y + d, l * 0.34, l * (0.17 - 0.05 * u * u), 0, 0, 6.3); } g.fill(); } }
      // La ville, sur trois plans : plus elle est loin, plus elle est pâle.
      for (const [c, c2, y0, hm, w] of [["#A9BBD9", "#C6D3E8", 178, 44, 15], ["#7F93BE", "#A3B4D6", 190, 58, 21], ["#566A9C", "#8496C2", 206, 64, 30]]) for (let x = -10; x < W; ) { const l = w * (0.7 + h() * 0.7), t = 12 + h() * hm; g.fillStyle = deg(g, x, 0, x + l, 0, [c, c2]); g.fillRect(x, y0 - t, l - 1, t + 40); g.fillStyle = "rgba(255,232,170,.75)"; for (let a = x + 3; a < x + l - 4; a += 4.6) for (let b = y0 - t + 4; b < y0; b += 6) if (h() < 0.4) g.fillRect(a, b, 2, 2.8); if (h() < 0.25) { g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + l / 2, y0 - t); g.lineTo(x + l / 2, y0 - t - 11); g.stroke(); } x += l; }
      g.fillStyle = "#4F7C5C"; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(i * 13 + h() * 6, y1 - 3, 5 + h() * 5, 0, 6.3); g.fill(); }
      g._apres = () => {
        // Le muret, le garde-corps, un édicule à la croix verte, des extracteurs d'air.
        plan(g, [[-9, 0, 12], [9, 0, 12], [9, 0.9, 12], [-9, 0.9, 12]], deg(g, 0, y1 - 18, 0, y1, ["#E6E4EE", "#9FA5BF"])); g.strokeStyle = "rgba(240,244,255,.9)"; g.lineWidth = 1.3; for (const y of [1.5, 2.1, 2.7]) { const a = proj(-9, y, 12), b = proj(9, y, 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } for (let x = -8; x <= 8; x += 1.6) { const a = proj(x, 0.9, 12), b = proj(x, 2.7, 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
        const boite = (x0, x1, y, z0, z1, f, c, d) => { plan(g, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], d); if (x0 > 0) plan(g, [[x0, 0, z0], [x0, y, z0], [x0, y, z1], [x0, 0, z1]], c); else plan(g, [[x1, 0, z0], [x1, y, z0], [x1, y, z1], [x1, 0, z1]], c); plan(g, [[x0, 0, z0], [x1, 0, z0], [x1, y, z0], [x0, y, z0]], f); };
        boite(-8.6, -5.4, 3.4, 9, 11.8, "#D9DCEA", "#9BA3C0", "#F2F3FA"); const p = proj(-7, 2.2, 9); g.save(); g.shadowColor = "#5CF0A0"; g.shadowBlur = 12; g.fillStyle = "#2FBF7F"; g.fillRect(p[0] - 9, p[1] - 3, 18, 6); g.fillRect(p[0] - 3, p[1] - 9, 6, 18); g.restore();
        for (const [x, z] of [[5.8, 9.6], [6.2, 5.6]]) { boite(x, x + 1.7, 1.3, z, z + 1.7, "#C9CEE0", "#8C94B4", "#E6E9F4"); const q = proj(x + 0.85, 1.32, z + 0.85); g.fillStyle = "#4A5480"; g.beginPath(); g.ellipse(q[0], q[1], q[2] * 0.6, q[2] * 0.3, 0, 0, 6.3); g.fill(); }
                for (const x of [-2.6, -1.5, 1.6, 2.7]) { const q = proj(x, 0.75, 11.2); badaud(F2, q[0], q[1], q[2] * 0.66, h); }
      };
    },
    // La grande salle : gradins sur trois côtés, écran géant, panneaux lumineux.
    arene(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, 240, ["#0A0330", "#2A1370", "#4A2A9C"]); g.fillRect(0, 0, W, 330);
      for (let r = 6; r >= 0; r--) { const z = 11.4 + r * 0.95, y = 1.1 + r * 0.98; plan(g, [[-9 - r, y - 1.05, z], [9 + r, y - 1.05, z], [9 + r, y, z], [-9 - r, y, z]], r % 2 ? "#33207E" : "#2A1870"); const a = proj(-9 - r, y, z), b = proj(9 + r, y, z); g.strokeStyle = "rgba(255,240,200,.28)"; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); const pas = 0.86; for (let x = -9; x < 9; x += pas) { const p = proj(x + h() * 0.3 + (r % 2) * 0.4, y + 0.45, z); if (h() < 0.93) badaud(F2, p[0], p[1], p[2] * 0.62, h); } }
      for (const s of [-1, 1]) for (let r = 5; r >= 0; r--) { const x = 7.2 + r * 0.95, y = 0.9 + r * 0.95; plan(g, [[s * x, y - 1, 11.4], [s * x, y - 1, -4], [s * x, y, -4], [s * x, y, 11.4]], r % 2 ? "#2F1C78" : "#251466"); for (let z = 10.6; z > -2; z -= 0.95) { const p = proj(s * (x + 0.2), y + 0.4, z + h() * 0.3); if (h() < 0.9 && p[0] > -14 && p[0] < W + 14) badaud(F2, p[0], p[1], p[2] * 0.6, h); } }
      g._apres = () => {
        const PA = ["PHARMACOTECHNIE", "ZÉRO POCHE À TERRE", "LOT LIBÉRÉ"], CO2 = [Y, "#FF9A5C", "#8FE3FF"]; for (let i = 0; i < 3; i++) { const x0 = -6.9 + i * 4.6; plan(g, [[x0, 0, 10.2], [x0 + 4.5, 0, 10.2], [x0 + 4.5, 0.95, 10.2], [x0, 0.95, 10.2]], "#0D0334"); const p = proj(x0 + 2.25, 0.48, 10.2); g.save(); g.shadowColor = CO2[i]; g.shadowBlur = 7; texte(g, PA[i], p[0], p[1], 6.4, CO2[i]); g.restore(); }
        for (const s of [-1, 1]) { plan(g, [[s * 6.7, 0, 10.2], [s * 6.7, 0, -3], [s * 6.7, 0.9, -3], [s * 6.7, 0.9, 10.2]], "#0D0334"); const a = proj(s * 6.7, 0.9, 10.2), b = proj(s * 6.7, 0.9, -3); g.strokeStyle = Y; g.lineWidth = 1.6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
        
      };
    },
  };
  /* --- Le lieu, peint une fois : le fond (mur, ciel, ce qui borde le terrain), le public à part (il se lève quand vous marquez), le sol vu à la verticale --- */
  const ANCRE = L => sous(REF, () => proj(0, 0, L.sable ? 14 : 12)[1]), HF = 350;   // où le sol commence dans le fond ; hauteur du fond
  // La matière du sol, vue de haut : peinte une fois, puis couchée en perspective à chaque image, bande par bande. Les lignes sont tracées en direct.
  function matiere(g, L, h, nom) {
    const R0 = SOL.r, wt = 2 * XS * R0, ht = (ZT - ZB) * R0, X = x => (x + XS) * R0, Zv = z => (ZT - z) * R0, rond = (x, z, r, c, k) => { g.fillStyle = c; g.beginPath(); g.ellipse(X(x), Zv(z), r * R0, r * R0 * (k || 1), 0, 0, 6.3); g.fill(); };
    g.fillStyle = deg(g, 0, 0, 0, ht, L.sol); g.fillRect(0, 0, wt, ht); g.fillStyle = deg(g, 0, Zv(HD), 0, Zv(-HD), L.jeu); g.fillRect(X(-HW), Zv(HD), 2 * HW * R0, 2 * HD * R0);
    if (L.sable) { for (let i = 0; i < 6000; i++) { const k = 1 + h() * 3; g.fillStyle = h() < 0.5 ? "rgba(90,45,40,.12)" : "rgba(255,255,255,.22)"; g.fillRect(h() * wt, h() * ht, k * 1.6, k * 0.8); } for (let i = 0; i < 240; i++) { const x = (h() - 0.5) * 7, z = (h() - 0.5) * 13, r = 0.07 + h() * 0.09; rond(x, z, r, "rgba(90,40,40,.15)", 0.7); rond(x, z - r * 0.6, r, "rgba(255,255,255,.2)", 0.35); } }
    else if (nom === "gymnase" || nom === "arene") for (let i = 0; i < 2 * XS / 0.3; i++) for (let z = ZB; z < ZT; z += 2.2) { const x = -XS + i * 0.3, zz = z + (i % 3) * 0.73, d = h(); g.fillStyle = d < 0.5 ? "rgba(60,20,0," + 0.12 * h() + ")" : "rgba(255,255,255," + 0.13 * h() + ")"; g.fillRect(X(x), Zv(zz + 2.2), 0.3 * R0, 2.2 * R0); g.fillStyle = "rgba(50,15,0,.12)"; g.fillRect(X(x), Zv(zz + 2.2), 1, 2.2 * R0); g.fillRect(X(x), Zv(zz + 2.2), 0.3 * R0, 1.4); }
    else if (nom === "froid") { for (let i = 0; i < 900; i++) { g.fillStyle = h() < 0.6 ? "rgba(255,255,255,.24)" : "rgba(60,110,160,.12)"; g.fillRect(h() * wt, h() * ht, 2 + h() * 12, 1.4); } g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.6; for (let i = 0; i < 40; i++) { let x = h() * wt, y = h() * ht; g.beginPath(); for (let j = 0; j < 5; j++) { g[j ? "lineTo" : "moveTo"](x, y); x += (h() - 0.5) * 70; y += (h() - 0.5) * 70; } g.stroke(); } }
    else if (L.neon) { g.strokeStyle = "rgba(150,90,255,.32)"; g.lineWidth = 2; g.beginPath(); for (let x = -XS; x <= XS; x += 0.75) { g.moveTo(X(x), 0); g.lineTo(X(x), ht); } for (let z = ZB; z < ZT; z += 0.75) { g.moveTo(0, Zv(z)); g.lineTo(wt, Zv(z)); } g.stroke(); }
    else for (let i = 0; i < 3000; i++) { g.fillStyle = h() < 0.5 ? "rgba(20,20,60,.16)" : "rgba(255,255,255,.12)"; g.fillRect(h() * wt, h() * ht, 2.4, 1.8); }
    // Le grand H de la plateforme, puis ce que la lumière du lieu pose au sol.
    if (nom === "toit") { g.strokeStyle = "rgba(255,236,150,.4)"; g.lineWidth = 11; g.beginPath(); g.arc(X(0), Zv(-3), 2.1 * R0, 0, 6.3); g.stroke(); texte(g, "H", X(0), Zv(-3.05), 170, "rgba(255,236,150,.32)"); }
    const poly = (Q, c) => { g.beginPath(); for (const [x, z] of Q) g.lineTo(X(x), Zv(z)); g.closePath(); g.fillStyle = c; g.fill(); }; g.save(); g.globalCompositeOperation = "lighter";
    if (nom === "gymnase") for (let i = 0; i < 4; i++) { const x = -4.4 + i * 2.4; poly([[x, 5], [x + 1.3, 5], [x + 3.4, -4], [x + 1.6, -4]], deg(g, 0, Zv(5), 0, Zv(-4), ["rgba(255,236,180,0)", "rgba(255,236,180,.26)", "rgba(255,236,180,.18)", "rgba(255,236,180,0)"])); }
    if (nom === "froid") for (const x of [-2, 2]) halo(g, X(x), Zv(3), 3 * R0, "255,255,255", 0.4); if (nom === "arene") for (const [x, z] of [[-1.7, 3.4], [1.7, 3.4], [0, -3.4]]) halo(g, X(x), Zv(z), 3.4 * R0, "255,246,214", 0.32);
    if (nom === "nuit") for (const [x, z, c] of [[-2, 3.2, "255,79,180"], [2, 3.8, "76,243,224"], [-1.6, -3, "123,92,255"], [2, -3.4, "255,79,180"]]) halo(g, X(x), Zv(z), 3 * R0, c, 0.3); if (nom === "lune") for (const x of [-4.4, 4.4]) for (const z of [4, 0, -4]) halo(g, X(x), Zv(z), 2.6 * R0, "255,190,110", 0.3);
    if (nom === "couchant") poly([[-0.9, ZT], [0.9, ZT], [2.8, ZB], [-2.8, ZB]], deg(g, 0, 0, 0, ht, ["rgba(255,190,110,.4)", "rgba(255,160,90,.14)", "rgba(255,140,80,0)"])); if (nom === "toit") poly([[XS, ZT], [XS, 0], [-3, ZB], [-0.5, ZT]], deg(g, wt, 0, 0, ht * 0.8, ["rgba(255,210,150,.34)", "rgba(255,180,130,.1)", "rgba(255,160,120,0)"])); g.restore();
  }
  const PEINTS = {}; function peindre(nom, ech, petit) {
    const K = petit ? 1.3 : borne((ech || 2) * 1.35, 1.4, 3), cle = nom + (petit ? "p" : ""), police = !document.fonts || document.fonts.check("800 12px 'Bricolage Grotesque'"), D = PEINTS[cle]; if (D && Math.abs(D.K - K) < 0.01 && (D.police || !police)) return D;
    const M = Object.keys(PEINTS).filter(k => /p$/.test(k) === !!petit && k !== cle); if (M.length > (petit ? 1 : 0)) delete PEINTS[M[0]];   // un seul grand décor en mémoire, deux petits pour les règles
    const L = LIEUX[nom], a = toile(W * K, HF * K), b = toile(W * K, HF * K), c = toile(2 * XS * SOL.r / (petit ? 2 : 1), (ZT - ZB) * SOL.r / (petit ? 2 : 1)), g = a.getContext("2d"), f = b.getContext("2d"), h = hasard(nom.length * 97 + 5), y1 = ANCRE(L); g.scale(K, K); f.scale(K, K);
    sous(REF, () => { DECORS[nom](g, h, f); g.clearRect(0, y1, W, HF); if (g._apres) g._apres(); g._apres = null; }); if (!L.sable && nom !== "toit") g.drawImage(a, 0, 30 * K, W * K, 1, 0, 0, W, 31);
    const m = c.getContext("2d"); if (petit) m.scale(0.5, 0.5); matiere(m, L, h, nom); return PEINTS[cle] = { fond: a, foule: b, sol: c, K, y1, police, r: SOL.r / (petit ? 2 : 1) };
  }
  // Un décor gardé en mémoire peut revenir vide (mémoire des canevas purgée par le navigateur) : un pixel témoin le dit.
  let TEMOIN = null;
  function perdu(c, x, y) { if (!TEMOIN) TEMOIN = toile(1, 1).getContext("2d", { willReadFrequently: true }); TEMOIN.clearRect(0, 0, 1, 1); TEMOIN.drawImage(c, x, y, 1, 1, 0, 0, 1, 1); return TEMOIN.getImageData(0, 0, 1, 1).data[3] < 10; }
  // La poche-ballon : une sphère souple au logo de la pharmacotechnie, cousue de trois bandes, avec un fond de soluté.
  function spherePoche(logo) {
    const c = toile(128, 128), g = c.getContext("2d"); g.translate(64, 64); g.beginPath(); g.arc(0, 0, 60, 0, 6.3); g.save(); g.clip(); g.fillStyle = "#FFFDF6"; g.fillRect(-64, -64, 128, 128);
    for (const [r, k] of [[0, V], [2.094, O], [4.189, "#8FC7E8"]]) { g.save(); g.rotate(r); g.fillStyle = k; g.beginPath(); g.moveTo(-26, -70); g.quadraticCurveTo(0, -44, 34, -66); g.lineTo(34, -40); g.quadraticCurveTo(0, -30, -40, -46); g.fill(); g.strokeStyle = "rgba(38,7,109,.55)"; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, -46); g.quadraticCurveTo(0, -30, 40, -42); g.stroke(); g.restore(); }
    g.fillStyle = "#FFFDF6"; g.beginPath(); g.arc(0, 0, 37, 0, 6.3); g.fill(); if (logo) g.drawImage(logo, -36, -36, 72, 72); else { g.fillStyle = N; g.font = "italic 800 54px Georgia,serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("p", 0, 0); } g.restore(); g.strokeStyle = N; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 60, 0, 6.3); g.stroke(); return c;
  }
  const lueur = (() => { let c = null; return () => { if (c) return c; c = toile(128, 128); const g = c.getContext("2d"); halo(g, 64, 64, 64, "120,60,200", 0); const d = g.createRadialGradient(46, 40, 4, 64, 64, 62); d.addColorStop(0, "rgba(255,255,255,.75)"); d.addColorStop(0.32, "rgba(255,255,255,.12)"); d.addColorStop(0.7, "rgba(60,20,130,.12)"); d.addColorStop(1, "rgba(38,7,109,.5)"); g.fillStyle = d; g.beginPath(); g.arc(64, 64, 60, 0, 6.3); g.fill(); return c; }; })();
  // Le corps d'une forme galénique, autour de l'origine ; e : pixels par mètre. Un éclairage commun à gauche.
  function galenique(g, E, e, regard, humeur) {
    const a = E.a, b = E.b, l = e * 0.3, bord = () => { g.strokeStyle = N; g.lineWidth = Math.max(1.1, e * 0.045); g.stroke(); }, vol = () => { g.save(); g.clip(); g.fillStyle = deg(g, -l * 1.3, 0, l * 1.3, 0, ["rgba(255,255,255,.55)", "rgba(255,255,255,0)", "rgba(38,7,109,.38)"]); g.fillRect(-e, -e, 2 * e, 2 * e); g.restore(); }; let fy = -0.1, fc = C; g.lineJoin = "round";
    const forme = (c, f) => { g.beginPath(); f(); g.fillStyle = c; g.fill(); vol(); bord(); };
    if (E.corps === "comprime") { forme(b, () => g.ellipse(e * 0.05, e * 0.03, e * 0.45, e * 0.45, 0, 0, 6.3)); forme(a, () => g.arc(0, 0, e * 0.43, 0, 6.3)); g.strokeStyle = "rgba(38,7,109,.28)"; g.lineWidth = e * 0.03; g.beginPath(); g.arc(0, 0, e * 0.35, 0, 6.3); g.moveTo(-e * 0.32, e * 0.14); g.lineTo(e * 0.32, e * 0.14); g.stroke(); fy = -0.09; }
    else if (E.corps === "gelule") { forme(b, () => g.roundRect(-l, -e * 0.55, 2 * l, e * 1.08, l)); forme(a, () => { g.moveTo(-l * 1.05, 0); g.lineTo(-l * 1.05, -e * 0.27); g.arc(0, -e * 0.27, l * 1.05, Math.PI, 0); g.lineTo(l * 1.05, 0); g.closePath(); }); fy = -0.24; }
    else if (E.corps === "tube") { forme("#FFFFFF", () => g.roundRect(-e * 0.13, e * 0.36, e * 0.26, e * 0.16, e * 0.03)); forme(a, () => { g.moveTo(-e * 0.36, -e * 0.5); g.lineTo(e * 0.36, -e * 0.5); g.lineTo(e * 0.25, e * 0.28); g.quadraticCurveTo(e * 0.2, e * 0.38, 0, e * 0.38); g.quadraticCurveTo(-e * 0.2, e * 0.38, -e * 0.25, e * 0.28); g.closePath(); }); g.fillStyle = b; g.fillRect(-e * 0.36, -e * 0.55, e * 0.72, e * 0.1); g.strokeStyle = N; g.lineWidth = 1; g.strokeRect(-e * 0.36, -e * 0.55, e * 0.72, e * 0.1); g.fillStyle = b; g.fillRect(-e * 0.25, e * 0.12, e * 0.5, e * 0.09); fy = -0.17; }
    else if (E.corps === "ampoule") { forme("rgba(214,240,252,.96)", () => { g.moveTo(-e * 0.26, e * 0.5); g.lineTo(-e * 0.26, -e * 0.2); g.quadraticCurveTo(-e * 0.26, -e * 0.34, -e * 0.09, -e * 0.4); g.quadraticCurveTo(-e * 0.17, -e * 0.6, 0, -e * 0.82); g.quadraticCurveTo(e * 0.17, -e * 0.6, e * 0.09, -e * 0.4); g.quadraticCurveTo(e * 0.26, -e * 0.34, e * 0.26, -e * 0.2); g.lineTo(e * 0.26, e * 0.5); g.closePath(); }); g.fillStyle = b; g.globalAlpha = 0.75; g.fillRect(-e * 0.225, e * 0.1, e * 0.45, e * 0.365); g.globalAlpha = 1; g.fillStyle = "#2A5F96"; g.fillRect(-e * 0.09, -e * 0.42, e * 0.18, e * 0.045); g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(-e * 0.19, -e * 0.2, e * 0.05, e * 0.6); fy = -0.1; }
    else if (E.corps === "sirop") { forme(Y, () => g.roundRect(-e * 0.15, -e * 0.72, e * 0.3, e * 0.17, e * 0.03)); forme(a, () => { g.moveTo(-e * 0.12, -e * 0.55); g.lineTo(e * 0.12, -e * 0.55); g.lineTo(e * 0.12, -e * 0.44); g.quadraticCurveTo(e * 0.34, -e * 0.38, e * 0.34, -e * 0.16); g.lineTo(e * 0.34, e * 0.5); g.lineTo(-e * 0.34, e * 0.5); g.lineTo(-e * 0.34, -e * 0.16); g.quadraticCurveTo(-e * 0.34, -e * 0.38, -e * 0.12, -e * 0.44); g.closePath(); }); g.fillStyle = "#FFF3DC"; g.fillRect(-e * 0.31, e * 0.1, e * 0.62, e * 0.28); g.fillStyle = O; g.fillRect(-e * 0.31, e * 0.1, e * 0.62, e * 0.07); fy = -0.12; }
    else if (E.corps === "collyre") { forme("#FFFFFF", () => { g.moveTo(-e * 0.05, -e * 0.8); g.lineTo(e * 0.05, -e * 0.8); g.lineTo(e * 0.14, -e * 0.48); g.lineTo(-e * 0.14, -e * 0.48); g.closePath(); }); forme(a, () => { g.roundRect(-e * 0.31, -e * 0.48, e * 0.62, e * 0.96, e * 0.2); }); g.fillStyle = b; g.beginPath(); g.moveTo(0, e * 0.08); g.quadraticCurveTo(e * 0.15, e * 0.27, 0, e * 0.35); g.quadraticCurveTo(-e * 0.15, e * 0.27, 0, e * 0.08); g.fill(); fy = -0.18; }
    else if (E.corps === "seringue") { forme("#B8C4DC", () => g.roundRect(-e * 0.2, -e * 0.86, e * 0.4, e * 0.08, e * 0.03)); forme("#DDE5F2", () => g.rect(-e * 0.06, -e * 0.78, e * 0.12, e * 0.28)); forme(a, () => g.roundRect(-e * 0.25, -e * 0.5, e * 0.5, e * 0.98, e * 0.05)); g.fillStyle = b; g.globalAlpha = 0.85; g.fillRect(-e * 0.22, e * 0.06, e * 0.44, e * 0.39); g.globalAlpha = 1; g.fillStyle = N; g.fillRect(-e * 0.22, e * 0.02, e * 0.44, e * 0.06); for (let i = 0; i < 5; i++) g.fillRect(e * 0.1, e * (0.14 + i * 0.065), e * 0.12, Math.max(0.7, e * 0.018)); forme("#B8C4DC", () => g.roundRect(-e * 0.33, -e * 0.54, e * 0.66, e * 0.07, e * 0.03)); fy = -0.22; }
    else if (E.corps === "flacon") { forme("rgba(236,247,255,.97)", () => { g.moveTo(-e * 0.15, -e * 0.5); g.lineTo(e * 0.15, -e * 0.5); g.quadraticCurveTo(e * 0.34, -e * 0.42, e * 0.34, -e * 0.24); g.lineTo(e * 0.34, e * 0.5); g.lineTo(-e * 0.34, e * 0.5); g.lineTo(-e * 0.34, -e * 0.24); g.quadraticCurveTo(-e * 0.34, -e * 0.42, -e * 0.15, -e * 0.5); }); g.fillStyle = a; g.fillRect(-e * 0.3, e * 0.06, e * 0.6, e * 0.38); g.fillStyle = b; g.fillRect(-e * 0.3, e * 0.06, e * 0.6, e * 0.08); forme("#D9B44A", () => g.roundRect(-e * 0.2, -e * 0.7, e * 0.4, e * 0.21, e * 0.04)); forme("#F4D774", () => g.roundRect(-e * 0.22, -e * 0.76, e * 0.44, e * 0.1, e * 0.04)); fy = -0.14; }
    else if (E.corps === "granule") { forme(a, () => g.arc(0, e * 0.04, e * 0.36, 0, 6.3)); g.fillStyle = b; g.beginPath(); g.ellipse(-e * 0.12, -e * 0.15, e * 0.1, e * 0.05, -0.6, 0, 6.3); g.fill(); fy = -0.02; }
    else { g.strokeStyle = N; g.lineWidth = e * 0.05; g.beginPath(); g.moveTo(0, -e * 0.5); g.lineTo(0, -e * 0.74); g.stroke(); g.fillStyle = b; g.beginPath(); g.arc(0, -e * 0.76, e * 0.07, 0, 6.3); g.fill(); forme(a, () => g.roundRect(-e * 0.34, -e * 0.5, e * 0.68, e * 0.98, e * 0.12)); g.fillStyle = "#16124A"; g.beginPath(); g.roundRect(-e * 0.26, -e * 0.38, e * 0.52, e * 0.34, e * 0.06); g.fill(); g.fillStyle = b; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-e * 0.14 + i * e * 0.14, e * 0.2, e * 0.04, 0, 6.3); g.fill(); } fy = -0.22; fc = b; }
    // Le regard suit la poche ; la bouche dit l'humeur.
    const [rx, ry] = regard, y = fy * e, r = e * 0.075, bot = E.corps === "automate"; for (const c of [-1, 1]) { g.fillStyle = bot ? fc : "#FFFFFF"; g.beginPath(); g.arc(c * e * 0.11, y, r, 0, 6.3); g.fill(); if (!bot) { g.strokeStyle = N; g.lineWidth = Math.max(0.7, e * 0.02); g.stroke(); } g.fillStyle = N; g.beginPath(); g.arc(c * e * 0.11 + rx * r * 0.45, y + ry * r * 0.45, r * 0.52, 0, 6.3); g.fill(); }
    if (!bot) { g.strokeStyle = N; g.lineWidth = Math.max(0.9, e * 0.032); g.lineCap = "round"; g.beginPath(); if (humeur > 0) g.arc(0, y + e * 0.1, e * 0.07, 0.2, 2.94); else if (humeur < 0) g.arc(0, y + e * 0.2, e * 0.06, 3.5, 5.9); else { g.moveTo(-e * 0.05, y + e * 0.15); g.lineTo(e * 0.05, y + e * 0.15); } g.stroke(); }
  }

  /* --- Les corps : un squelette en trois dimensions, projeté --- */
  // Une pose : hauteur du bassin, buste penché de côté et en avant, torsion, puis main gauche, main droite, pied gauche, pied droit (droite, haut, avant). Mains et pieds sont
  // des cibles : les os, eux, ne changent jamais de longueur. Une cible trop loin est approchée, coudes et genoux se plient d'autant.
  const POSES = {
    pret: [0.87, 0, 0.14, 0, -0.32, 1.04, 0.38, 0.32, 1.04, 0.38, -0.26, 0, 0.05, 0.26, 0, -0.01],
    manchette: [0.74, 0, 0.24, 0, -0.05, 0.84, 0.62, 0.05, 0.84, 0.62, -0.34, 0, 0.12, 0.34, 0, 0],
    passe: [0.95, 0, -0.03, 0, -0.15, 1.95, 0.2, 0.15, 1.95, 0.2, -0.17, 0, 0.12, 0.17, 0, -0.1],
    arme: [0.98, -0.05, -0.06, 0.8, -0.36, 1.78, 0.44, 0.46, 1.78, -0.24, -0.12, 0.08, -0.32, 0.17, 0.26, 0.02],
    frappe: [0.98, -0.03, 0.2, -0.5, -0.4, 1.12, -0.06, 0.14, 1.8, 0.5, -0.14, 0.12, -0.12, 0.17, 0.12, 0.16],
    tir: [0.98, -0.03, 0.2, -0.5, -0.4, 1.12, -0.06, 0.14, 1.8, 0.5, -0.14, 0.12, -0.12, 0.17, 0.12, 0.16],
    place: [0.98, 0, 0.05, 0.1, -0.38, 1.36, 0.3, 0.18, 2.0, 0.24, -0.13, 0.1, -0.2, 0.16, 0.16, 0.06],
    contre: [0.98, 0, 0.04, 0, -0.22, 2.04, 0.16, 0.22, 2.04, 0.16, -0.14, 0.03, -0.1, 0.14, 0.03, -0.06],
    garde: [0.9, 0, 0.08, 0, -0.3, 1.56, 0.3, 0.3, 1.56, 0.3, -0.2, 0, 0.06, 0.2, 0, 0.0],
    ramasse: [0.72, 0, 0.2, 0, -0.32, 1.3, 0.34, 0.32, 1.3, 0.34, -0.28, 0, 0.06, 0.28, 0, 0],
    tient: [0.93, 0, 0.06, 0, -0.13, 1.18, 0.38, 0.15, 1.18, 0.38, -0.18, 0, 0.08, 0.18, 0, -0.08],
    appel: [0.92, 0, 0.05, 0, -0.32, 1.1, 0.24, 0.32, 1.98, 0.08, -0.18, 0, 0.1, 0.18, 0, -0.1],
    plonge: [0.92, 0, 0.06, 0, -0.12, 1.96, 0.14, 0.12, 1.96, 0.14, -0.13, 0.02, -0.1, 0.15, 0.12, -0.26],
    cloue: [0.7, 0, -0.05, 0, -0.5, 1.24, 0.14, 0.5, 1.24, 0.14, -0.3, 0, 0.14, 0.3, 0, 0.1],
    joie: [0.95, 0, 0, 0, -0.4, 1.98, 0.02, 0.4, 1.98, 0.02, -0.18, 0, 0, 0.18, 0, 0], triste: [0.9, 0, 0.24, 0, -0.26, 0.86, 0.2, 0.26, 0.86, 0.2, -0.14, 0, 0, 0.14, 0, 0],
  };
  // Le squelette, le même pour les deux camps : longueurs en mètres, avant l'échelle commune AMPLE. Un joueur debout fait sept têtes et demie de haut.
  const AMPLE = 1.16, OS = { cuisse: 0.47, tibia: 0.46, buste: 0.5, cou: 0.24, epaule: 0.2, hanche: 0.1, bras: 0.3, avant: 0.3, pied: 0.18, cheville: 0.06 };
  const plie = (a, b, l, dx, dy, dz) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], L = Math.hypot(vx, vy, vz) || 0.01, k = (dx * vx + dy * vy + dz * vz) / (L * L), px = dx - k * vx, py = dy - k * vy, pz = dz - k * vz, n = Math.hypot(px, py, pz) || 1, u = (l[0] * l[0] - l[1] * l[1] + L * L) / (2 * L * L), h = Math.sqrt(Math.max(0, l[0] * l[0] - u * u * L * L)) / n; return [a[0] + vx * u + px * h, a[1] + vy * u + py * h, a[2] + vz * u + pz * h]; };
  const unir = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }, plus = (a, u, k) => [a[0] + u[0] * k, a[1] + u[1] * k, a[2] + u[2] * k];
  const tenir = (a, b, l0, l1) => { const max = l0 + l1 - 0.004, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 0.01, l = borne(d, 0.16, max); return l === d ? b : [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * l / d); };
  // j : la pose ; ba : bascule du plongeon { a : angle, r, f : direction }. Rend les articulations dans le repère du joueur (droite, haut, avant).
  function squelette(j, ba) {
    const O1 = OS, tw = j[3], ax = unir([j[1], 0.5, j[2]]), jb = O1.cuisse + O1.tibia - 0.01; let hy = j[0]; for (const i of [10, 13]) if (j[i + 1] < 0.03 && !ba) { const h = Math.hypot(Math.abs(j[i]) - O1.hanche, j[i + 2]); hy = Math.min(hy, O1.cheville + Math.sqrt(Math.max(0.1, jb * jb - h * h))); }
    const cote = a => { const v = [Math.cos(a), 0, -Math.sin(a)], k = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; return unir([v[0] - k * ax[0], v[1] - k * ax[1], v[2] - k * ax[2]]); }, ce = cote(tw), B = [0, hy, 0], hc = [Math.cos(tw * 0.35), 0, -Math.sin(tw * 0.35)], cou = plus(B, ax, O1.buste), eL = plus(cou, ce, -O1.epaule), eR = plus(cou, ce, O1.epaule), bL = plus(B, hc, -O1.hanche), bR = plus(B, hc, O1.hanche), tete = plus(cou, unir([ax[0] * 0.7, ax[1] * 0.7 + 0.3, ax[2] * 0.7 + 0.03]), O1.cou);
    const mL = tenir(eL, [j[4], j[5], j[6]], O1.bras, O1.avant), mR = tenir(eR, [j[7], j[8], j[9]], O1.bras, O1.avant), pL = tenir(bL, [j[10], j[11] + O1.cheville, j[12]], O1.cuisse, O1.tibia), pR = tenir(bR, [j[13], j[14] + O1.cheville, j[15]], O1.cuisse, O1.tibia), lb = [O1.bras, O1.avant], lj = [O1.cuisse, O1.tibia];
    const S = { B, cou, tete, eL, eR, bL, bR, cL: plie(eL, mL, lb, -0.7, -0.7, -0.35), cR: plie(eR, mR, lb, 0.7, -0.7, -0.35), mL, mR, gL: plie(bL, pL, lj, -0.22, 0, 1), gR: plie(bR, pR, lj, 0.22, 0, 1), pL, pR };
    for (const [n, p, g] of [["oL", S.pL, S.gL], ["oR", S.pR, S.gR]]) { const v = unir([p[0] - g[0], p[1] - g[1], p[2] - g[2]]), d = unir([n === "oL" ? -0.16 : 0.16, -0.12 - 0.5 * Math.max(0, p[1] - 0.12) * 2, 1]), k = d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; S[n] = plus(p, unir([d[0] - 0.5 * k * v[0], d[1] - 0.5 * k * v[1], d[2] - 0.5 * k * v[2]]), O1.pied); }
    if (ba) { // Le plongeon : le corps entier tourne d'un bloc autour du bassin, puis se pose au sol.
      const c = Math.cos(ba.a), q = Math.sin(ba.a); let bas = 9; for (const n in S) { const p = S[n], l = p[0] * ba.r + p[2] * ba.f, v = p[1] - hy, m = l * c + v * q - l; S[n] = [p[0] + m * ba.r, v * c - l * q, p[2] + m * ba.f]; bas = Math.min(bas, S[n][1]); } const sol = Math.max(0.07 - bas, mel(hy, 0.07 - bas, Math.min(1, ba.a / 1.2))); for (const n in S) S[n][1] += sol; }
    return S;
  }
  const teinter = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; }, NUANCES = {}, nu = (c, k) => { const q = c + k; return NUANCES[q] || (NUANCES[q] = teinter(c, k)); };
  // E : où dessiner (ctx), le lieu (LI), l'allègement (leger), le grossissement (z) et le logo s'il est chargé. p : place, y, bas (corps basculé en plongeon) ; cap : 0 vers le
  // filet d'en face, pi vers vous ; j : pose ; o : couleurs et accessoires, gal : corps galénique au lieu du buste et de la tête ; mainB : le ballon tenu à droite.
  function bonhomme(E, p, cap, j, o, mainB) {
    const { ctx, LI, leger, logo } = E, K = AMPLE, cs = Math.cos(cap), sn = Math.sin(cap), y0 = p.y || 0, S = squelette(j, p.bas), P3 = q => { const wz = p.z + K * (q[2] * cs - q[0] * sn), e = proj(p.x + K * (q[0] * cs + q[2] * sn), y0 + K * q[1], wz); e[3] = -wz; return e; }; if (COEUR.temoin) COEUR.temoin(p, S, j);
    const [EL, ER, BL2, BR2, ML, MR, PL, PR, CL, CR, GL, GR, OL, OR, CO3, TE] = [S.eL, S.eR, S.bL, S.bR, S.mL, S.mR, S.pL, S.pR, S.cL, S.cR, S.gL, S.gR, S.oL, S.oR, S.cou, S.tete].map(P3), k = CO3[2] * K, dos = cs > 0, bord = Math.max(1, k * 0.03), L = [];
    const seg = (a, b, w0, w1, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, A = w0 * k / 2, B1 = w1 * k / 2; ctx.beginPath(); ctx.arc(a[0], a[1], A, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI); ctx.arc(b[0], b[1], B1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke(); if (!leger && k * E.z > 46) { const sg = nx > 0 ? 1 : -1; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineCap = "round"; ctx.lineWidth = Math.min(A, B1) * 0.7; ctx.beginPath(); ctx.moveTo(a[0] + nx * sg * A * 0.5, a[1] + ny * sg * A * 0.5); ctx.lineTo(b[0] + nx * sg * B1 * 0.5, b[1] + ny * sg * B1 * 0.5); ctx.stroke(); } };
    const jambe = (B2, G2, Q, F) => () => { seg(Q, F, 0.1, 0.085, o.pied || O); seg(G2, Q, 0.12, 0.075, o.bas || o.peau); seg([mel(G2[0], Q[0], 0.5), mel(G2[1], Q[1], 0.5)], Q, 0.11, 0.085, o.chaus || "#FFFFFF"); seg(B2, G2, 0.17, 0.125, o.peau); seg(B2, [mel(B2[0], G2[0], 0.55), mel(B2[1], G2[1], 0.55)], 0.2, 0.175, o.short); ctx.fillStyle = o.genou || N; ctx.beginPath(); ctx.arc(G2[0], G2[1], k * 0.064, 0, 6.3); ctx.fill(); };
    const bras = (E2, C2, Q, dr) => () => { seg(E2, C2, 0.125, 0.1, o.peau); seg(C2, Q, 0.1, 0.08, o.peau); seg(E2, [mel(E2[0], C2[0], 0.5), mel(E2[1], C2[1], 0.5)], 0.155, 0.14, o.a); ctx.fillStyle = o.gants || o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(Q[0], Q[1], k * (o.gants ? 0.074 : 0.06), 0, 6.3); ctx.fill(); ctx.stroke(); if (dr && mainB) { mainB(); ctx.fillStyle = o.peau; ctx.beginPath(); ctx.arc(Q[0], Q[1] + k * 0.03, k * 0.05, 0, 6.3); ctx.fill(); ctx.lineWidth = bord * 0.7; ctx.stroke(); } };
    const prof = (a, b) => (a[3] + b[3]) / 2, milieu = (CO3[3] + BL2[3] + BR2[3]) / 3; L.push([prof(BL2, GL) - 0.02, jambe(BL2, GL, PL, OL)], [prof(BR2, GR) - 0.02, jambe(BR2, GR, PR, OR)], [prof(CL, ML), bras(EL, CL, ML, 0)], [prof(CR, MR), bras(ER, CR, MR, 1)]);
    // Le buste : épaules, taille, maillot ombré, numéro ou logo.
    L.push([milieu, () => {
      const eg = Math.min(EL[0], ER[0]) < EL[0] ? [ER, EL, BR2, BL2] : [EL, ER, BL2, BR2], [a, b, c, d] = eg, m = k * 0.085, larg = Math.max(k * 0.15, (b[0] - a[0]) / 2 + m * 0.35), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, bx = (c[0] + d[0]) / 2, by = (c[1] + d[1]) / 2, pen = (b[1] - a[1]) / 2;
      ctx.beginPath(); ctx.moveTo(cx - larg, cy - pen + m * 0.2); ctx.quadraticCurveTo(cx - larg * 0.7, cy - m * 1.2 - pen, cx, cy - m * 1.15); ctx.quadraticCurveTo(cx + larg * 0.7, cy - m * 1.2 + pen, cx + larg, cy + pen + m * 0.2); ctx.lineTo(bx + larg * 0.74, by + m * 0.6); ctx.quadraticCurveTo(bx, by + m * 1.3, bx - larg * 0.74, by + m * 0.6); ctx.closePath(); ctx.fillStyle = o.a; ctx.fill(); ctx.save(); ctx.clip(); const g = ctx.createLinearGradient(cx - larg, 0, cx + larg, 0); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.42, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(" + LI.teinte + ",.42)"); ctx.fillStyle = g; ctx.fillRect(cx - larg * 1.4, cy - m * 2, larg * 2.8, k); ctx.fillStyle = o.b; ctx.fillRect(cx - larg * 1.4, by - m * 0.5, larg * 2.8, m * 0.7); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke();
      const mx = (cx + bx) / 2, my = (cy + by) / 2 - k * 0.02; if (o.logo && dos && logo) { const r = k * 0.15 * o.logo; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(mx, my, r, 0, 6.3); ctx.fill(); ctx.drawImage(logo, mx - r * 0.95, my - r * 0.95, r * 1.9, r * 1.9); } else texte(ctx, o.num, mx, my + 0.5, k * 0.24, o.b);
    }]);
    // La tête : charlotte de dos, masque et regard de face ; en face, la forme galénique de l'équipe, à la même place et sur le même cou.
    L.push([(dos ? Math.max(milieu, TE[3]) : TE[3]) + 0.02, () => {
      const q = TE, r = k * 0.128, n = CO3; seg([n[0], n[1]], [mel(n[0], q[0], 0.6), mel(n[1], q[1], 0.6)], 0.1, 0.095, o.peau); if (o.gal) { ctx.save(); ctx.translate(q[0], q[1] - k * 0.05); ctx.rotate(Math.atan2(q[0] - n[0], n[1] - q[1]) * 0.7); galenique(ctx, o.gal, k * 0.46, o.regard || [0, 0], o.humeur || 0); ctx.restore(); return; }
      ctx.fillStyle = o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      if (dos) { ctx.fillStyle = o.coif; ctx.beginPath(); ctx.ellipse(q[0], q[1] - r * 0.16, r * 1.12, r * 1.08, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = bord * 0.7; ctx.beginPath(); for (const a of [-0.6, 0, 0.6]) { ctx.moveTo(q[0] + a * r * 0.9, q[1] + r * 0.72); ctx.quadraticCurveTo(q[0] + a * r * 1.1, q[1] - r * 0.3, q[0] + a * r * 0.4, q[1] - r * 1.1); } ctx.stroke(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(q[0], q[1] - r * 0.1, r * 1.02, 0.5, 2.64); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(q[0] - r * 0.42, q[1] - r * 0.66, r * 0.3, r * 0.16, -0.6, 0, 6.3); ctx.fill(); }
      else {
        const v = o.regard || [0, 0], rx = v[0] * r * 0.16, ry = v[1] * r * 0.12; ctx.save(); ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.clip(); ctx.fillStyle = o.masque || "#CFEFF5"; ctx.fillRect(q[0] - r, q[1] + r * 0.18, r * 2, r); ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.fillRect(q[0] - r, q[1] + r * 0.5, r * 2, r * 0.09); ctx.fillStyle = "rgba(" + LI.teinte + ",.22)"; ctx.fillRect(q[0] + r * 0.4, q[1] - r, r, r * 2.2); ctx.restore(); for (const c of [-0.38, 0.38]) { ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(q[0] + c * r + rx, q[1] - r * 0.1, r * 0.25, r * 0.28, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(q[0] + c * r + rx * 2, q[1] - r * 0.08 + ry, r * 0.15, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = o.coif; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(q[0], q[1] - r * 0.36, r * 1.1, Math.PI, 0); ctx.quadraticCurveTo(q[0], q[1] - r * 0.62, q[0] - r * 1.1, q[1] - r * 0.36); ctx.fill(); ctx.stroke(); if (o.fache) { ctx.lineWidth = bord * 1.2; ctx.beginPath(); ctx.moveTo(q[0] - r * 0.62, q[1] - r * 0.5); ctx.lineTo(q[0] - r * 0.15, q[1] - r * 0.34); ctx.moveTo(q[0] + r * 0.62, q[1] - r * 0.5); ctx.lineTo(q[0] + r * 0.15, q[1] - r * 0.34); ctx.stroke(); }
      }
    }]);
    L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1](); return { tete: TE, k };
  }
  // La foulée d'un joueur qui court (vx, vz en m/s).
  function foulee(but, nom, vx, vz, cap, ph) { const v = Math.hypot(vx, vz), a = Math.min(1, v / 3.4), c = Math.cos(cap), sn = Math.sin(cap), fw = (vx * sn + vz * c) / v, rt = (vx * c - vz * sn) / v, u = Math.sin(ph), w = Math.cos(ph); but[10] += rt * u * 0.26 * a; but[12] += fw * u * 0.42 * a; but[11] += Math.max(0, w) * 0.2 * a; but[13] -= rt * u * 0.26 * a; but[15] -= fw * u * 0.42 * a; but[14] += Math.max(0, -w) * 0.2 * a; but[0] += 0.03 * Math.abs(w) * a - 0.02; but[2] += 0.08 * a * fw; but[1] += 0.05 * a * rt; if (nom === "pret") { but[6] -= u * 0.3 * a * fw; but[9] += u * 0.3 * a * fw; but[5] += 0.08 * a; but[8] += 0.08 * a; } }
  // La frappe, décomposée : appel, extension, corps arqué bras armé, fouetté, bras qui accompagne, réception.
  const TIR = {
    appel: [0.82, 0.02, 0.2, 0.3, -0.36, 0.98, -0.1, 0.38, 0.98, -0.34, -0.13, 0, 0.2, 0.16, 0.14, -0.42],
    extension: [0.98, -0.03, 0.03, 0.5, -0.32, 1.72, 0.4, 0.42, 1.62, -0.2, -0.11, 0, -0.1, 0.17, 0.44, 0.24],
    arc: [0.98, -0.07, -0.1, 0.85, -0.38, 1.86, 0.44, 0.44, 1.82, -0.3, -0.13, 0.12, -0.42, 0.17, 0.4, -0.02],
    fouet: [0.98, -0.04, 0.2, -0.4, -0.4, 1.2, -0.02, 0.17, 1.86, 0.44, -0.14, 0.16, -0.14, 0.17, 0.18, 0.16],
    suite: [0.96, -0.02, 0.28, -0.7, -0.4, 1.08, -0.18, -0.12, 1.1, 0.48, -0.16, 0.08, 0.1, 0.18, 0.05, -0.16],
    reception: [0.78, 0, 0.24, -0.2, -0.44, 1.08, 0.22, 0.42, 1.04, 0.26, -0.24, 0, 0.16, 0.24, 0, -0.08],
  };
  const melPose = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  // L'attitude de l'attaquant pendant l'élan (u de 0 à 1) et le saut (v de 0 à 1).
  const poseElan = (u, f) => { const j = melPose(POSES.pret, TIR.appel, doux((u - 0.62) / 0.38)), k = 1 - doux((u - 0.7) / 0.3), a = Math.sin(f), b = Math.cos(f); j[12] += a * 0.46 * k; j[15] -= a * 0.46 * k; j[11] += Math.max(0, b) * 0.26 * k; j[14] += Math.max(0, -b) * 0.26 * k; j[4] = mel(j[4], -0.36, k); j[6] -= a * 0.3 * k; j[2] += 0.1 * k; j[0] += 0.04 * Math.abs(b) * k; return j; };
  const poseSaut = v => v < 0.16 ? melPose(TIR.appel, TIR.extension, doux(v / 0.16)) : v < 0.42 ? melPose(TIR.extension, TIR.arc, doux((v - 0.16) / 0.26)) : melPose(TIR.arc, TIR.extension, doux((v - 0.72) / 0.28) * 0.5);
  // La jauge du saut, en arc à côté du tireur : orange à points avant, vert plein à coche au sommet, rouge à croix après. z : [début, fin] des zones vertes ; u : où en est le saut.
  function jauge(ctx, x, y, r, sens, zones, u, opt) {
    const A = t => sens > 0 ? Math.PI * (0.32 - 0.64 * t) : Math.PI * (0.68 + 0.64 * t), l = r * 0.2, arc = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, A(a), A(b), sens > 0); ctx.stroke(); }, P2 = (t, q) => [x + Math.cos(A(t)) * q, y + Math.sin(A(t)) * q]; ctx.save(); ctx.lineCap = "round"; arc(0, 1, N, l + 6); ctx.lineCap = "butt"; const fin = zones[zones.length - 1][1]; arc(0, 1, "#FF9A3D", l); arc(fin, 1, "#F0503C", l);
    ctx.fillStyle = "rgba(38,7,109,.62)"; for (let t = 0.05; t < zones[0][0] - 0.03; t += 0.085) { const p = P2(t, r); ctx.beginPath(); ctx.arc(p[0], p[1], l * 0.17, 0, 6.3); ctx.fill(); }
    zones.forEach(([a, b], i) => { arc(a - 0.012, b + 0.012, N, l + 5); arc(a, b, "#37E08B", l + 3); const m = P2((a + b) / 2, r), k = l * 0.42; ctx.strokeStyle = N; ctx.lineWidth = l * 0.2; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(m[0] - k * 0.8, m[1]); ctx.lineTo(m[0] - k * 0.15, m[1] + k * 0.7); ctx.lineTo(m[0] + k * 0.9, m[1] - k * 0.7); ctx.stroke(); ctx.lineCap = "butt"; if (opt && opt.x2 && i === 1) { const q = P2((a + b) / 2, r + l * 1.75); texte(ctx, "x 2", q[0], q[1], l * 0.95, "#FF9AD8"); } });
    { const p = P2((fin + 1) / 2, r), k = l * 0.3; ctx.strokeStyle = C; ctx.lineWidth = l * 0.18; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0] - k, p[1] - k); ctx.lineTo(p[0] + k, p[1] + k); ctx.moveTo(p[0] + k, p[1] - k); ctx.lineTo(p[0] - k, p[1] + k); ctx.stroke(); }
    { const T = Math.max(8, Math.min(12, r * 0.24)), R1 = r + l * 0.6 + T * 0.85 + 4; picto(ctx, (opt && opt.signe) || "hauteur", x + Math.cos(A(0.04)) * R1, y + Math.sin(A(0.04)) * R1, T, C, { fond: true, vif: true }); } // à l'extérieur du pied de l'arc
    // Le curseur : une flèche blanche qui monte le long de l'arc.
    if (u >= 0) { const t = borne(u, 0, 1), a = A(t), vert = zones.some(q => t >= q[0] && t <= q[1]), e = vert ? 1.3 : 1; ctx.translate(x + Math.cos(a) * (r - l * 0.2), y + Math.sin(a) * (r - l * 0.2)); ctx.rotate(a + Math.PI); ctx.scale(e, e); ctx.beginPath(); ctx.moveTo(-l * 0.75, 0); ctx.lineTo(l * 0.95, -l * 0.72); ctx.lineTo(l * 0.95, l * 0.72); ctx.closePath(); ctx.fillStyle = vert ? "#FFFFFF" : C; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(); ctx.fill(); }
    ctx.restore();
  }
  // Le viseur, posé sur le sol d'en face : blanc ; vert quand le saut est au sommet ; rouge barré d'une croix dans l'ombre du contre ; doré au bord des mains.
  const COUL_COUP = { ligne: "255,150,60", diagonale: "120,225,255", feinte: "255,150,220", lob: "255,226,110", blockout: "255,110,80", smash: "255,170,70", contre: "255,226,110" }, SOLEIL = "255,224,110", VERT = "92,240,160";
  /* --- Le théâtre : tout ce qui se voit du match, pour le jeu comme pour les cartes de règles. s : le match ; E : { ctx, dec, leger, calme, logo, bal, carte } --- */
  function theatre(s, E) {
    const T = s.T, LI = LIEUX[T.lieu], EQ = T.E, h = hasard(9), OPT = {}; let ctx = E.ctx, tv = 0, nImage = 0, pres = 0, roule = 0, netT = -9, netX = 0, netF = 0, bal = null, secousse = 0, eclat = 0, eclatV = 0, eclatC = LI.lum, joie = 0, feu = 0, force = -9, sillage = null, braise = 0;
    const grains = [], ondes = [], trace = [], marques = [];
    const crier = (t, x, y, px, coul, e) => { ctx.save(); const pol = p => "800 " + p + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.font = pol(px); const l = ctx.measureText(t).width; if (l > W - 24) { px *= (W - 24) / l; ctx.font = pol(px); } const m = Math.min(l, W - 24) / 2 * Math.max(1, e || 1) + 8; x = borne(x, m, W - m); ctx.translate(x, y); ctx.scale(e || 1, e || 1); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.34; ctx.strokeText(t, 0, 0); ctx.fillStyle = coul; ctx.fillText(t, 0, 0); ctx.restore(); };
    const disque = (x, z, r, coul, bord, l) => { const p = proj(x, 0, z), a = proj(x, 0, z + r)[1], b = proj(x, 0, z - r)[1]; ctx.beginPath(); ctx.ellipse(p[0], (a + b) / 2, r * p[2], Math.max(1, (b - a) / 2), 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], (a + b) / 2, r * p[2], (b - a) / 2]; };

    /* --- La caméra : large pour lire le jeu, derrière l'attaquant dès l'élan, au-dessus du filet au sommet, vers l'impact pendant le vol --- */
    const LARGE = { si: 0.62, z1: -6, k0: 39, k1: 56, y0: 376, x: 0 }, cam = Object.assign({}, LARGE);
    // La frappe parfaite repousse un peu la caméra : elle recule en sept centièmes, puis revient.
    const recul = () => { const u = tv - force; return E.calme || u < 0 || u > 0.45 ? 0 : u < 0.07 ? u / 0.07 : Math.pow(1 - (u - 0.07) / 0.38, 2); };
    function cadrer(dt, net) {
      let v = LARGE, r = 4.5, p = 0; const E2 = s.elan, dec = x => Math.abs(x) < 1 ? (x < 0 ? -1 : 1) * 0.8 : 0;
      if (s.ph === "monte") { v = { si: 0.6, z1: -4, k0: 46, k1: 61, y0: 392, x: 0 }; r = 3.6; } else if (s.ph === "elan" || s.ph === "saut") { const B = E2.B, ar = E2.o.id === "ar", m = s.ph === "saut" && !E.calme ? Math.exp(-Math.pow(ecartSaut(s) / 0.2, 2)) : 0; p = 1; r = s.ph === "elan" ? 4.2 : 6.5; v = { si: 0.63 - 0.03 * m, z1: -1.3, k0: (ar ? 53 : 60) + 5 * m, k1: (ar ? 60 : 67) + 7 * m, y0: (ar ? 402 : 430) + 16 * m, x: B[0] * 0.52 + dec(B[0]) + (s.cible.x * B[0] < 0 ? s.cible.x * 0.32 : 0) }; const z = 1 - 0.17 * borne((Math.abs(s.cible.x - B[0]) - 3) / 1.6, 0, 1); v.k0 *= z; v.k1 *= z; }
      else if (s.tir && (s.ph === "vol" || s.ph === "res" && s.tp < 0.62 && s.quoi !== "contre")) { const q = s.tir, c = q.res === "contre"; p = 1; r = s.ph === "vol" ? 4 : 5; v = E.rejeu ? { si: 0.42, z1: -1.3, k0: 74, k1: 84, y0: 474, x: mel(q.de[0], q.b[0], 0.6) } : { si: c ? 0.55 : 0.6, z1: -1.3, k0: c ? 58 : 66, k1: c ? 66 : 74, y0: c ? 420 : 452, x: mel(q.de[0], q.b[0], 0.35) * 0.62 }; }
      else if (s.ph === "passA" || s.ph === "res" && s.quoi === "contre") { v = { si: 0.54, z1: -4, k0: 50, k1: 65, y0: 398, x: s.zoneA * 0.35 }; r = 3.4; p = 0.4; }
      const k = net ? 1 : 1 - Math.exp(-dt * r); let e = 0; for (const c in cam) { cam[c] += (v[c] - cam[c]) * k; e = Math.max(e, Math.abs(v[c] - cam[c]) * (c === "x" || c === "si" ? 40 : 1)); } if (v === LARGE && e < 0.6) Object.assign(cam, LARGE); pres += (p - pres) * k; const rc = recul(); objectif(rc ? Object.assign({}, cam, { k0: cam.k0 * (1 - 0.09 * rc), k1: cam.k1 * (1 - 0.09 * rc) }) : cam, OPT); if (secousse && !E.calme) OPT.CY += secousse * 7 * Math.sin(tv * 55); return OPT;
    }
    /* --- Le fond : mur et public à leur place, puis le sol couché en perspective, et ses lignes --- */
    const ZM = sous(objectif(LARGE, {}), () => { let a = 6, b = 16; const y = ANCRE(LI); for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (proj(0, 0, m)[1] > y) a = m; else b = m; } return a; }), KM = sous(objectif(LARGE, {}), () => proj(0, 0, ZM)[2]);
    function mur(f) { const b = proj(0, 0, ZM), k = b[2] / KM; ctx.save(); ctx.translate(180 - OPT.X * b[2] * 0.62, b[1]); ctx.scale(k, k); ctx.translate(-180, -E.dec.y1); f(k); ctx.restore(); return b[1]; }
    let POSE = null; function fond() {
      const dy = E.calme ? 0 : joie * Math.abs(Math.sin(tv * 8.5)) * 6, fixe = !E.carte && cam.k0 === LARGE.k0 && cam.x === 0 && dy < 0.05 && !secousse && !recul(); if (!fixe) { if (POSE) POSE.ok = 0; composer(dy); }
      else { const cv = E.ctx.canvas, l = cv.width, ht = cv.height; if (!POSE) POSE = { c: toile(l, ht), ok: 0 }; if (POSE.c.width !== l || POSE.lg !== E.leger || POSE.dec !== E.dec) { POSE.c.width = l; POSE.c.height = ht; POSE.ok = 0; POSE.lg = E.leger; POSE.dec = E.dec; } if (!POSE.ok) { const e = ctx; ctx = POSE.c.getContext("2d", { alpha: false }); ctx.setTransform(l / W, 0, 0, l / W, 0, 0); composer(0); ctx = e; POSE.ok = 1; } ctx.imageSmoothingEnabled = false; ctx.drawImage(POSE.c, 0, 0, W, H); ctx.imageSmoothingEnabled = true; }
      mur(() => animer(E.calme ? 0 : tv));
    }
    const LIGNES = [[-HW, HW, -HD, -HD, 1], [-HW, HW, HD, HD, 1], [-HW, -HW, -HD, HD, 0], [HW, HW, -HD, HD, 0], [-HW, HW, 0, 0, 1], [-HW, HW, -2, -2, 1], [-HW, HW, 2, 2, 1]];
    function composer(dy) {
      const D = E.dec, ym = proj(0, 0, ZM)[1], hs = E.carte ? 5 : E.leger > 1 ? 5 : E.leger ? 4 : 2.5, SO = D.sol, R0 = D.r, O2 = OPT; ctx.fillStyle = LI.sol[1]; ctx.fillRect(0, 0, W, H);
      // Bande par bande : à chaque hauteur d'écran, sa profondeur et son échelle.
      const zDe = y => { const t = (O2.CY - y) / O2.F; return O2.ZC + O2.HC * (O2.CO + t * O2.SI) / (O2.SI - t * O2.CO); }; let z0 = zDe(ym); const y0 = ym, y9 = E.carte ? Math.min(H, E.bas || H) : H; for (let y = y0; y < y9; y += hs) { const z1 = zDe(y + hs), k = O2.F / Math.max(0.5, ((z0 + z1) / 2 - O2.ZC) * O2.CO + O2.HC * O2.SI), l = W / k, x = O2.X - l / 2, a = (ZT - z0) * R0, b = Math.max(0.5, (z0 - z1) * R0); if (a >= 0 && a + b < SO.height) { const sx = (x + XS) * R0; ctx.drawImage(SO, borne(sx, 0, SO.width - 2), a, Math.min(l * R0, SO.width), b, 0, y, W, hs + 0.6); } z0 = z1; }
      // Les lignes, puis le fond par-dessus (ce qui borde le terrain est peint avec lui).
      ctx.save(); if ((LI.neon || T.lieu === "lune") && !E.leger && !E.carte) { ctx.shadowColor = LI.lignes; ctx.shadowBlur = 12; } ctx.fillStyle = LI.lignes; const e = LI.sable ? 0.055 : 0.042; ctx.beginPath(); LIGNES.forEach(([a, b, c, d, tr], i) => { if (LI.sable && i > 3) return; const Q = tr ? [[a - e, c - e], [b + e, c - e], [b + e, d + e], [a - e, d + e]] : [[a - e, c], [a + e, c], [a + e, d], [a - e, d]]; Q.forEach(([x, z], j) => { const p = proj(x, 0, Math.max(z, OPT.ZC + 1.2)); ctx[j ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.closePath(); }); ctx.fill(); ctx.restore();
      mur(() => { ctx.drawImage(D.fond, 0, 0, W, HF); ctx.drawImage(D.foule, 0, -dy, W, HF); });
    }
    // Ce qui bouge au fond, dessiné à sa place : reflets de l'eau, hélices de la chambre froide, écran de la grande salle.
    function animer(w) {
      if (LI.sable) { const L = { plage: [300, "255,255,240", 0.9], couchant: [180, "255,226,150", 1], lune: [262, "225,235,255", 0.9] }[T.lieu], y1 = E.dec.y1; for (let i = 0; i < 22; i++) { const u = i / 22, y = HZ + 2 + u * (y1 - HZ - 5), l = (T.lieu === "couchant" ? 16 : 9) * (0.5 + u * 1.6), a = (0.35 + 0.35 * Math.sin(w * 2.4 + i * 2.3)) * L[2]; ctx.fillStyle = "rgba(" + L[1] + "," + Math.max(0, a) + ")"; ctx.beginPath(); ctx.ellipse(L[0] + Math.sin(i * 5.1 + w * 0.7) * l * 0.5, y, l * (0.6 + 0.4 * Math.sin(i * 1.7 + w)), 1.1 + u, 0, 0, 6.3); ctx.fill(); } }
      else if (T.lieu === "froid") for (const x of [-2.6, 2.6]) { const p = sous(REF, () => proj(x, 8.2, 11.6)); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(w ? w * 7 : 0.4); ctx.fillStyle = "rgba(220,240,252,.8)"; for (let i = 0; i < 4; i++) { ctx.rotate(1.5708); ctx.beginPath(); ctx.ellipse(6.4, 0, 5.4, 2.4, 0.5, 0, 6.3); ctx.fill(); } ctx.restore(); }
      else if (T.lieu === "arene") { ctx.fillStyle = "#0A0330"; ctx.strokeStyle = "#7B5CFF"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(120, 54, 120, 44, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(123,92,255,.2)"; for (let y = 57; y < 96; y += 3) ctx.fillRect(123, y, 114, 1); texte(ctx, T.corde ? "GRANDE FINALE" : "FINALE", 180, 66, 8, "#8FE3FF"); if (E.logo) { ctx.fillStyle = C; ctx.beginPath(); ctx.arc(180, 83, 10, 0, 6.3); ctx.fill(); ctx.drawImage(E.logo, 170.6, 73.6, 18.8, 18.8); } }
    }

    /* --- Le sol vivant --- */
    const pan = (x0, x1, z0, z1, coul, bord, l) => { tracer(ctx, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 3; ctx.stroke(); } };
    // Ce que l'idée du niveau allume sur le terrain d'en face : zones x2 et x3, couloir du coup demandé, bande de la feinte double.
    function allumees() {
      if (!/servA|recoit|monte|elan|saut|vol/.test(s.ph)) return; const u = E.calme ? 0.5 : 0.5 + 0.5 * Math.sin(tv * 3), vif = /elan|saut|monte/.test(s.ph) ? 1 : 0.55, dalle = (x0, x1, z0, z1, t, c, hexa) => { pan(x0 + 0.05, x1 - 0.05, z0, z1 - 0.05, "rgba(" + c + "," + (0.42 + 0.16 * u) * vif + ")", N, 5); pan(x0 + 0.05, x1 - 0.05, z0, z1 - 0.05, null, hexa, 2.8); const p = proj((x0 + x1) / 2, 0, (z0 + z1) / 2); if (t) crier(t, p[0], p[1], 9 + p[2] * 0.17, hexa); };
      if (T.zones && s.zone) for (const [x0, x1, z0, z1, k] of s.zone) dalle(x0, x1, z0, z1, "x" + k, k > 2 ? "255,140,70" : "255,214,70", k > 2 ? "#FFB27A" : "#FFE27A"); if (T.double === "feinte" && !s.ech) dalle(-HW, HW, 0.25, REG.court, "x2", "255,150,220", "#FFB6E6");
      const d = demande(s); if (d && s.opt.length) { const o = s.elan && /elan|saut|vol/.test(s.ph) ? s.elan.B[0] : (s.opt[Math.max(0, s.choix)] || s.opt[0]).x, sg = o < 0 ? -1 : 1, t = String(s.si + 1); if (d === "feinte") dalle(-HW, HW, 0.25, REG.court, t, "143,227,255", "#8FE3FF"); else if (/elan|saut|monte/.test(s.ph)) { if (d === "ligne" && Math.abs(o) > 1.1) dalle(...(sg > 0 ? [HW - 1.25, HW] : [-HW, -HW + 1.25]), 2.2, HD, t, "143,227,255", "#8FE3FF"); else if (d === "diagonale") dalle(...(sg > 0 ? [-HW, -0.7] : [0.7, HW]), 2.2, HD, t, "143,227,255", "#8FE3FF"); } }
    }
    // L'ombre du contre : la part du terrain adverse que les mains ferment, vue du point de frappe. Au-delà, le lob passe ; ses bords dorés font le block-out.
    function ombreContre() {
      if (!/elan|saut/.test(s.ph) || !s.CO.length || s.arme) return; const B = s.elan.B, a = s.ph === "saut" ? 1 : doux(s.tp / s.elan.T * 1.6 - 0.35); if (a <= 0) return; const zf = T.coups > 2 ? REG.loin : HD, z0 = T.coups > 1 ? REG.court : 0.1, X = (e, z) => B[0] + (e - B[0]) * (z - B[2]) / -B[2]; ctx.save(); tracer(ctx, [[-HW, 0, 0.05], [HW, 0, 0.05], [HW, 0, HD], [-HW, 0, HD]]); ctx.clip();
      for (const [u, v] of murs(s)) { tracer(ctx, [[X(u, z0), 0, z0], [X(v, z0), 0, z0], [X(v, zf), 0, zf], [X(u, zf), 0, zf]]); ctx.save(); ctx.fillStyle = "rgba(28,4,70," + 0.6 * a + ")"; ctx.fill(); ctx.clip(); ctx.strokeStyle = "rgba(255,120,90," + 0.55 * a + ")"; ctx.lineWidth = 2; ctx.beginPath(); const p = proj(X(u, zf), 0, zf), q = proj(X(v, z0), 0, z0); for (let x = Math.min(p[0], q[0]) - 260; x < Math.max(p[0], q[0]) + 260; x += 11) { ctx.moveTo(x, q[1] + 30); ctx.lineTo(x + 110, p[1] - 20); } ctx.stroke(); ctx.restore(); if (T.coups > 3) { ctx.lineCap = "round"; for (const e of [u, v]) { const m = proj(X(e, z0), 0, z0), n = proj(X(e, zf), 0, zf); for (const [l, c] of [[6, "rgba(38,7,109," + 0.8 * a + ")"], [3, "rgba(255,214,70," + a + ")"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(n[0], n[1]); ctx.stroke(); } } } } ctx.restore();
    }
    const etire = T.voile || 0; function anneauChute() {
      const v = s.vol; if (s.ph !== "recoit" || !v) return; const u = v.t / v.T, vis = borne((u - etire) / 0.12, 0, 1), dedans = Math.hypot(s.R.x - v.b[0], s.R.z - v.b[2]) <= REG.rp; if (vis <= 0) return; ctx.save(); ctx.globalAlpha = vis; const [x, , z] = v.b, hors = v.type === "faute", c = hors ? "#C9C2DE" : dedans ? "#5CF0A0" : v.type === "feinteA" ? "#FF9AD8" : "#FFE27A";
      disque(x, z, REG.rp, dedans ? "rgba(92,240,160,.34)" : "rgba(255,251,242,.3)", N, 6); disque(x, z, REG.rp, null, c, 3.6); if (!hors) disque(x, z, REG.rp + 1.5 * (1 - u), null, c, 2.6); else { const p = proj(x, 0, z); crier("dehors", p[0], p[1], 15, "#E9E1FB"); }
      // Un fil du réceptionneur à l'anneau : on voit où courir.
      if (!hors && !dedans) { const a = proj(s.R.x, 0, s.R.z), b = proj(x, 0, z); ctx.setLineDash([4, 6]); ctx.lineCap = "round"; for (const [l, k] of [[5, "rgba(38,7,109,.55)"], [2.6, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.setLineDash([]); } ctx.restore();
    }
    const moi = () => /elan|saut/.test(s.ph) ? s.elan.o.qui : s.ph === "vol" || s.ph === "res" ? s.tir && s.tir.qui : s.ph === "monte" ? s.choix >= 0 ? s.opt[s.choix].qui : null : s.ph === "passA" && T.contre ? s.contreur : s.R;
    // Le repère au sol : sous le joueur que vous tenez, et sous chaque attaquant à choisir, vert quand il n'a personne en face.
    const libre = o => !s.CO.length || Math.min(...s.CO.map(p => Math.abs(p.x - o.x))) > 0.95, placeOpt = o => T.duo || o.qui === s.R ? { x: o.x, z: o.z - 1.5 } : { x: o.qui.x, z: o.qui.z };
    function reperes() {
      if (s.ph === "monte") { const a = borne(s.tp * 5, 0, 1); ctx.save(); ctx.globalAlpha = a; s.opt.forEach((o, i) => { const p = placeOpt(o), pris = i === s.choix, l = libre(o), k = E.calme || pris ? 1 : 1 + 0.07 * Math.sin(tv * 7 + i); if (s.choix >= 0 && !pris) ctx.globalAlpha = 0.35 * a; disque(p.x, p.z, 0.62 * k, pris ? "rgba(236,119,57,.6)" : l ? "rgba(" + VERT + ",.5)" : "rgba(255,251,242,.2)", N, 6.6); disque(p.x, p.z, 0.62 * k, null, pris ? O : l ? "#37E08B" : "rgba(255,251,242,.9)", 3.8); ctx.globalAlpha = a; if (T.double === o.id || o.id === "ar" && T.double === "ar") { const q = proj(p.x + 0.7, 0.1, p.z); crier("x2", q[0], q[1], 17, "#FFE27A"); } }); ctx.restore(); return; }
      const a = moi(); if (!a || s.ph === "vol" || s.ph === "res") return; disque(a.x, a.z, 0.56, "rgba(236,119,57,.28)", N, 5.4); disque(a.x, a.z, 0.56, null, O, 3);
    }
    function viseurSol() {
      if (!/elan|saut/.test(s.ph)) return; const m = s.cible, g = coupDe(s, m.x, m.z), vert = s.ph === "saut" && qualite(s, ecartSaut(s)) === 2, hors = Math.abs(m.x) > HW + 0.02 || m.z > HD + 0.02, pris = g === "barre" || hors, c = pris ? "#FF5A45" : g === "blockout" ? "#FFD23E" : vert ? "#5CF0A0" : g === "feinte" ? "#FFA3DF" : g === "lob" ? "#FFE98A" : "#FFFFFF"; ctx.save(); ctx.globalAlpha = s.ph === "saut" ? 1 : doux(s.tp / s.elan.T * 2);
      // Le trajet promis, en pointillés, du ballon au viseur.
      const B = s.elan.B, b = [m.x, 0, m.z], haut = g === "feinte" ? cloche(B, b, 0.62, 0) : g === "lob" ? cloche(B, b, 0.8, 0) : cloche(B, b, 0.13, 0), v = { a: B, b, T: 1, h: haut }; for (let i = 2; i < 14; i++) { const w = ou(v, i / 14), p = proj(w[0], w[1], w[2]); ctx.fillStyle = c; ctx.strokeStyle = "rgba(38,7,109,.75)"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(p[0], p[1], 2.8, 0, 6.3); ctx.stroke(); ctx.fill(); }
      const r = 0.46 * (E.calme ? 1 : 1 + 0.05 * Math.sin(tv * 9)), q = disque(m.x, m.z, r, "rgba(38,7,109,.28)", N, 8); disque(m.x, m.z, r, null, c, 4.4); ctx.lineCap = "round"; for (const [l, k] of [[7, N], [3.4, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); const X = q[2], Y2 = q[3]; if (pris) { ctx.moveTo(q[0] - X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] + X * 0.5, q[1] + Y2 * 0.55); ctx.moveTo(q[0] + X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] - X * 0.5, q[1] + Y2 * 0.55); } else for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(q[0] + a * X * 0.72, q[1] + d * Y2 * 0.72); ctx.lineTo(q[0] + a * X * 1.45, q[1] + d * Y2 * 1.45); } ctx.stroke(); }
      const t = { feinte: "feinte", lob: "lob", blockout: "block-out" }[g]; if (t && !E.carte) crier(t, q[0], q[1] - q[3] - 13, 15, c); ctx.restore();
    }

    /* --- Les ombres, le filet --- */
    function ombre(p, k) { const o = LI.ombre, y0 = p.y || 0, u = 1.5 * k, a = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineWidth = a[2] * 0.36 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } disque(p.x, p.z, 0.36 * k * (1 - Math.min(0.45, y0 * 0.35)), "rgba(" + LI.teinte + "," + (0.42 - Math.min(0.2, y0 * 0.14)) + ")"); }
    function reflet(p, c) { if (!LI.brille || E.leger || E.carte) return; const a = proj(p.x, 0, p.z), l = a[2] * 0.5, ht = a[2] * 1.4; ctx.fillStyle = nu(c, 0.2); ctx.globalAlpha = LI.brille * 0.32; ctx.beginPath(); ctx.ellipse(a[0], a[1] + ht * 0.45, l * 0.5, ht * 0.5, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    // Deux pieds à perfusion, une bande graduée, un filet qui tremble.
    function filet() {
      const hf = 2.35, X = HW + 0.35, dt = tv - netT, tr = dt < 0.7 && !E.calme ? Math.sin(dt * 34) * (0.7 - dt) * 0.42 * netF : 0, pli = x => tr * Math.max(0, 1 - Math.abs(x - netX) / 2), bas = hf - 1, clair = LI.neon ? "rgba(92,240,226,.6)" : T.lieu === "lune" ? "rgba(255,240,190,.55)" : /froid|plage/.test(T.lieu) ? "rgba(38,7,109,.46)" : "rgba(255,251,242,.55)", K0 = proj(0, 0, 0)[2] / 39;
      { const o = LI.ombre, a = proj(-X, 0, 0), b = proj(X, 0, 0), c = proj(X + o[0] * hf, 0, o[1] * hf), d = proj(-X + o[0] * hf, 0, o[1] * hf); ctx.fillStyle = "rgba(" + LI.teinte + ",.08)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); }
      ctx.strokeStyle = clair; ctx.lineWidth = 0.9 * Math.sqrt(K0); ctx.lineCap = "butt"; ctx.beginPath(); const px = E.leger || E.carte ? 0.34 : 0.22; for (let x = -X + 0.1; x < X; x += px) { const a = proj(x, hf, pli(x)), b = proj(x, bas, pli(x) * 0.7); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } for (let i = 1; i < 5; i++) { const y = mel(hf, bas, i / 5); for (let j = 0; j <= 14; j++) { const x = -X + j * X / 7, a = proj(x, y, pli(x)); ctx[j ? "lineTo" : "moveTo"](a[0], a[1]); } } ctx.stroke();
      const bande = (y0, y1, c) => { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const x = mel(-X, X, i / 14), a = proj(x, y0, pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (let i = 14; i >= 0; i--) { const x = mel(-X, X, i / 14), a = proj(x, y1, pli(x)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.1; ctx.stroke(); }; bande(hf + 0.03, hf - 0.12, LI.neon ? "#FFC2E6" : C); bande(bas + 0.02, bas - 0.04, LI.neon ? "#FFC2E6" : C);
      ctx.fillStyle = N; for (let i = 0; i <= 60; i++) { const x = mel(-HW, HW, i / 60), a = proj(x, hf + 0.02, pli(x)); ctx.fillRect(a[0] - 0.4, a[1], 0.8, (i % 10 ? 2.4 : 5) * K0); }
      for (const c of [-1, 1]) {
        for (let i = 0; i < 5; i++) { const a = proj(c * HW, hf - 0.8 + i * 0.32, 0), b = proj(c * HW, hf - 0.48 + i * 0.32, 0); ctx.strokeStyle = i % 2 ? "#FFFFFF" : R; ctx.lineWidth = 2.4 * K0; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        const p = proj(c * X, 0, 0), k = p[2], t = proj(c * X, hf + 0.7, 0); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(t[0], t[1]); for (const a of [-0.4, 0, 0.4]) { ctx.moveTo(p[0], p[1] - 3); ctx.lineTo(p[0] + a * k, p[1] + (a ? 2 : 6) * K0); } ctx.strokeStyle = N; ctx.lineWidth = 5.4 * K0; ctx.stroke(); ctx.strokeStyle = "#DCE1EE"; ctx.lineWidth = 3 * K0; ctx.stroke();
        const e = K0, bx = t[0] - c * 9 * e + (T.vent && !E.calme ? (Math.sin(tv * 2.6 + c) * 1.6 + s.vent * 5) * e : 0), by = t[1] + 5 * e, co = c < 0 ? "#8FC7E8" : O; ctx.strokeStyle = N; ctx.lineWidth = 2.2 * e; ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.3 * e; ctx.beginPath(); ctx.roundRect(bx - 7 * e, by, 14 * e, 22 * e, 4 * e); ctx.fill(); ctx.stroke(); ctx.fillStyle = co; ctx.beginPath(); ctx.roundRect(bx - 5.6 * e, by + 9 * e, 11.2 * e, 11.6 * e, [0, 0, 3 * e, 3 * e]); ctx.fill();
      }
      // La manche à air, sur le pied de droite.
      if (T.vent) { const t = proj(X, hf + 1.25, 0), b = proj(X, hf + 0.7, 0), a = Math.min(1, Math.abs(s.vent)), d = s.vent < 0 ? -1 : 1, L = 34 * K0, tomb = (1 - a) * 0.9 + (E.calme ? 0 : 0.09 * Math.sin(tv * 7)); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5, w = 6 * K0 * (1 - u * 0.5), w2 = 6 * K0 * (1 - v * 0.5), X1 = t[0] + d * L * u * Math.cos(tomb), Y1 = t[1] + L * u * Math.sin(tomb), X2 = t[0] + d * L * v * Math.cos(tomb), Y2 = t[1] + L * v * Math.sin(tomb), nx = -Math.sin(tomb) * d, ny = Math.cos(tomb); ctx.fillStyle = i % 2 ? "#FFFFFF" : O; ctx.beginPath(); ctx.moveTo(X1 + nx * w, Y1 + ny * w); ctx.lineTo(X2 + nx * w2, Y2 + ny * w2); ctx.lineTo(X2 - nx * w2, Y2 - ny * w2); ctx.lineTo(X1 - nx * w, Y1 - ny * w); ctx.closePath(); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.stroke(); } }
    }

    /* --- Dessiner un joueur --- */
    const pantin = (p, cap, j, o, mainB) => bonhomme({ ctx, LI, leger: E.leger, z: 1, logo: E.logo }, p, cap, j, o, mainB);
    // Chacun est gardé en image, reposée à sa place à chaque image et repeinte une fois sur trois ; celui que vous tenez est toujours peint en direct.
    const FIGURES = {}; let rang = 0; function figurine(cle, p, cap, j, o, direct) {
      if (E.carte || direct) return pantin(p, cap, j, o); const a = proj(p.x, p.y || 0, p.z), LX = Math.ceil(a[2] * 1.05), HT = Math.ceil(a[2] * 2.65), BS = Math.ceil(a[2] * 0.75); if (a[0] < -LX || a[0] > W + LX || a[1] < 0 || a[1] > H + HT) return null; const e = Math.min(E.ctx.canvas.width / W, 3), f = FIGURES[cle] || (FIGURES[cle] = { c: toile(8, 8), e: 0, rang: rang++ });
      if (!f.e || (nImage + f.rang) % (E.leger ? 4 : 3) === 0 || a[2] / f.k > 1.2) { const l = Math.ceil(2 * LX * e), ht = Math.ceil((HT + BS) * e), av = ctx; if (f.c.width < l || f.c.height < ht || f.c.width > l * 1.8) { f.c.width = Math.ceil(l * 1.15); f.c.height = Math.ceil(ht * 1.15); } ctx = f.c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.c.width, f.c.height); ctx.setTransform(e, 0, 0, e, (LX - a[0]) * e, (HT - a[1]) * e); pantin(p, cap, j, o); ctx = av; f.e = e; f.k = a[2]; f.L = [LX, HT, 2 * LX, HT + BS]; }
      const u = a[2] / f.k, [lx, h2, l, ht] = f.L; ctx.drawImage(f.c, 0, 0, l * f.e, ht * f.e, a[0] - lx * u, a[1] - h2 * u, l * u, ht * u); return null;
    }
    function poser(p, nom, dt, vif, cap) {
      const faite = typeof nom !== "string", but = faite ? nom : POSES[nom].slice(), v = Math.hypot(p.vx, p.vz); p.foul = (p.foul || h() * 6) + dt * (2.4 + v * 3.1); if (!faite && v > 0.5 && !(p.y > 0.05) && /pret|triste|garde|appel/.test(nom)) foulee(but, nom, p.vx, p.vz, cap, p.foul); else if (!faite && !E.calme && /pret|garde|tient|ramasse/.test(nom)) { const u = Math.sin(p.foul * 1.6) * 0.02; but[0] += u; but[5] += u * 1.6; but[8] += u * 1.6; }
      const j = p.j = p.j || but.slice(), k = 1 - Math.exp(-dt * (vif || 15)); for (let i = 0; i < 16; i++) j[i] += (but[i] - j[i]) * k; return j;
    }
    const regarder = p => { if (!s.b) return [0, 0.4]; const b = proj(s.b[0], s.b[1], s.b[2]), q = proj(p.x, 1.8, p.z), l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; return [(b[0] - q[0]) / l, (b[1] - q[1]) / l]; };
    // Le plongeon : le corps bascule vers la poche.
    function basculer(p, cap, dt) { const on = p.pose === "plonge"; p.pl = on ? Math.min(1, (p.pl || 0) + dt * 6) : Math.max(0, (p.pl || 0) - dt * 4.5); if (!p.pl) { p.bas = null; return 0; } const [dx, dz] = p.cap2 || [p.cote, 0], n = Math.hypot(dx, dz) || 1, c = Math.cos(cap), q = Math.sin(cap), ux = dx / n, uz = dz / n, u = doux(p.pl); p.bas = { a: 1.36 * u, r: ux * c - uz * q, f: ux * q + uz * c }; return Math.sin(Math.min(1, p.pl) * Math.PI) * 0.22; }
    const TENUE = { R: [O, "#FFF3DC", "1"], P: ["#B9A6F0", N, "7"], A: ["#8E6FE8", "#FFF3DC", "9"], K: ["#8E6FE8", "#FFF3DC", "4"] };
    function nous(p, i, dt) {
      const tient = /elan|saut/.test(s.ph) && s.elan.o.qui === p, tire = s.tir && s.tir.qui === p && (p.tirT !== undefined && s.tr - p.tirT < 1.1) && /vol|res|recoit|recA/.test(s.ph), contreur = s.ph === "passA" && T.contre && s.contreur === p;
      let nom = p.pose, vif = 16, cap = p.z > -0.2 ? 0 : borne((s.b ? s.b[0] - p.x : 0) * 0.12, -0.5, 0.5); if (tient) { const E2 = s.elan; if (s.ph === "elan") { nom = poseElan(Math.min(1, s.tp / E2.T), s.tp * 13); vif = 26; } else { nom = poseSaut(s.tp / REG.saut); vif = 24; } cap = borne(-E2.B[0] * 0.16, -0.36, 0.36); } else if (tire) { const u = s.tr - p.tirT; if (p.y > 0.02 || u < 0.3) { nom = u < 0.1 ? TIR.fouet.slice() : melPose(TIR.fouet, TIR.suite, doux((u - 0.1) / 0.18)); if (/feinte|lob/.test(s.tir.genre) && u < 0.3) nom = POSES.place.slice(); vif = u < 0.1 ? 44 : 22; } else if (s.tr - (p.sol || 0) < 0.22) { nom = TIR.reception.slice(); vif = 24; } }
      else if (contreur && p.pose !== "contre") { nom = s.tenu ? "ramasse" : "garde"; vif = 14; } else if (p.pose === "pret" && s.ph === "monte" && s.ap >= 0 && s.opt[s.ap].qui === p) nom = "appel"; else if (p.pose === "contre" || p.pose === "passe" || p.pose === "plonge") vif = 24;
      p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : 0; p.capV = p.capV === undefined ? cap : p.capV + (cap - p.capV) * (1 - Math.exp(-dt * 10)); const dy = basculer(p, p.capV, dt), j = poser(p, nom, dt, vif, p.capV), q = { x: p.x, z: p.z, y: p.y + p.hop + dy, bas: p.bas }, [a, b, num] = TENUE[p.id];
      // À la frappe, la main rejoint la poche.
      if (tire && s.tr - p.tirT < 0.07) { const c = Math.cos(p.capV), n = Math.sin(p.capV), d = s.tir.de, dx = (d[0] - q.x) / AMPLE, dz = (d[2] - q.z) / AMPLE; j[7] = dx * c - dz * n; j[8] = (d[1] - q.y) / AMPLE - 0.05; j[9] = dx * n + dz * c; }
      const o = { a: moi() === p ? O : a === O ? "#F0A070" : a, b, short: "#3B1C8C", peau: PEAUX[(i * 3 + 1) % 4], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: N, num, logo: tient || tire ? 1.45 : 1.2, regard: [0, -0.5] }; figurine(p.id, q, p.capV, j, o, tient || tire || p.pose === "plonge");
    }
    function eux(p, i, dt) {
      let nom = p.pose, vif = 16; const armeA = p === s.attA && nom === "arme"; if (nom === "pret" && p.filet && /monte|elan|saut|vol/.test(s.ph) && p.z < 1.2) { nom = /elan|saut/.test(s.ph) && s.elan.B[2] > -9 && Math.abs(p.x - s.elan.B[0]) < 2.2 && s.ph === "saut" ? "ramasse" : "garde"; vif = 14; } else if (nom === "pret") nom = /elan|saut|vol/.test(s.ph) ? "ramasse" : "pret"; else if (/contre|frappe|plonge/.test(nom)) vif = 26; if (nom === "arme" && p === s.serveur && s.ph === "servA") vif = 12;
      p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : 0; const cap = Math.PI + borne((s.b ? s.b[0] - p.x : 0) * -0.08, -0.45, 0.45); p.capV = p.capV === undefined ? cap : p.capV + (cap - p.capV) * (1 - Math.exp(-dt * 9)); const dy = basculer(p, p.capV, dt), j = poser(p, nom, dt, vif, p.capV), q = { x: p.x, z: p.z, y: p.y + p.hop + dy, bas: p.bas };
      // Le contre penche ses mains vers la poche.
      if (p.pose === "contre" && s.elan) { const d = borne((auFilet({ x: s.elan.B[0], z: s.elan.B[2] }, s.cible.x, s.cible.z) - p.x) * -0.4, -0.24, 0.24); j[1] = d * 0.3; }
      const o = { gal: EQ, a: EQ.a, b: EQ.b, num: i + 1 + "", short: LI.neon ? "#7A5CF0" : "#4A2F9E", peau: LI.neon ? "#CBBBFF" : "#BBA8F0", chaus: "#FFFFFF", genou: N, pied: "#FFFFFF", gants: armeA && s.tipA ? "#FF9AD8" : /garde|contre/.test(nom) ? "#FFE27A" : "#FFFFFF", regard: regarder(p), humeur: s.ph === "res" ? (p.pose === "cloue" ? -1 : -s.gagnant) : 0 }; figurine(p.id, q, p.capV, j, o, /plonge|contre|frappe|arme/.test(p.pose));
    }

    /* --- Le feu de la série et la vitesse --- */
    // La série de points gagnés allume la poche : petites flammes dès deux, moyennes dès quatre, grandes dès six (les mêmes seuils que la musique). Une faute l'éteint en douceur.
    const FEU = ["232,70,48", "255,140,50", "255,222,110"], foyer = () => s.serie >= 6 ? 3 : s.serie >= 4 ? 2 : s.serie >= 2 ? 1 : 0, sillon = (v, t1, n) => { const t0 = Math.max(0, t1 - 0.24), L = []; for (let i = 0; i < n; i++) L.push(ou(v, mel(t0, t1, i / (n - 1)))); return L; };
    function ruban(Q, r, C3, col, a0) { const n = Q.length; for (const [e, a] of C3) { ctx.fillStyle = "rgba(" + (e < 0.6 ? "255,255,255" : col) + "," + a * a0 + ")"; ctx.beginPath(); const L2 = []; for (let i = 0; i < n; i++) { const q = Q[i], w = Q[Math.min(n - 1, i + 1)], u = Q[Math.max(0, i - 1)], d = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, l = r * e * i / n, nx = -(w[1] - u[1]) / d, ny = (w[0] - u[0]) / d; ctx.lineTo(q[0] + nx * l, q[1] + ny * l); L2.push([q[0] - nx * l, q[1] - ny * l]); } L2.reverse().forEach(q => ctx.lineTo(q[0], q[1])); ctx.fill(); } }
    // Les lignes de vitesse : des traits qui filent le long de la frappe, plus denses près d'elle.
    function filer(Q, r, col) { const a = Q[0], b = Q[Q.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d < 8) return; const ux = dx / d, uy = dy / d, n = E.leger ? 6 : 13; ctx.lineCap = "round"; for (let i = 0; i < n; i++) { const k = (i % 2 ? 1 : -1) * (1.5 + (i * 0.618 % 1) * 4.2) * r, u = (i * 0.37 + 0.2) % 1, l = 44 + 62 * (i * 0.73 % 1), x = a[0] + ux * d * (0.25 + 0.8 * u) - uy * k, y = a[1] + uy * d * (0.25 + 0.8 * u) + ux * k, A = 0.95 - Math.abs(k) / r * 0.07; ctx.strokeStyle = "rgba(38,7,109," + A * 0.38 + ")"; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux * l, y - uy * l); ctx.stroke(); ctx.strokeStyle = "rgba(" + (i % 3 ? "255,255,255" : col) + "," + A + ")"; ctx.lineWidth = 2.4; ctx.stroke(); } }
    // Des langues de feu derrière la poche, qui montent et se couchent à l'opposé de sa course ; la poche reste dessinée par-dessus, entière.
    function flammes(p, r, F, Q, dt, b) {
      if (E.calme) { ctx.strokeStyle = "rgb(" + FEU[1] + ")"; ctx.lineWidth = 2 + 1.4 * F; ctx.beginPath(); ctx.arc(p[0], p[1], r * 1.16, 0, 6.3); ctx.stroke(); return; }
      let fx = 0, fy = -1; if (Q && Q.length > 2) { const q = Q[Math.max(0, Q.length - 4)], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > 3) { const k = Math.min(3, d / 7); fx += (q[0] - p[0]) / d * k; fy += (q[1] - p[1]) / d * k; const m = Math.hypot(fx, fy) || 1; fx /= m; fy /= m; } }
      const n = 3 + 2 * Math.round(Math.max(1, F)), A = Math.atan2(fy, fx), L = r * (0.75 + 0.85 * F), g = Math.min(1, F * 1.6); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(A); ctx.lineJoin = "round";
      for (const [c, k, w] of [[0, 1, 1.28], [1, 0.72, 1.12], [2, 0.42, 0.9]]) { ctx.beginPath(); const R1 = r * w * (0.7 + 0.3 * g); ctx.moveTo(-R1 * 0.35, -R1); for (let i = 0; i < n; i++) { const t0 = -1 + 2 * i / n, t1 = -1 + 2 * (i + 1) / n, tm = (t0 + t1) / 2, h2 = (1 - 0.62 * tm * tm) * (i % 2 ? 1 : 0.68) * (1 + 0.16 * Math.sin(tv * 11 + i * 2.1 + c)), X = R1 * 0.5 + L * k * h2, Y = R1 * tm * (0.95 - 0.35 * h2) + r * 0.14 * Math.sin(tv * 8 + i * 1.7), xv = R1 * (0.35 + 0.5 * (1 - t1 * t1)), yv = R1 * t1; ctx.quadraticCurveTo(X * 0.55, R1 * (t0 * 0.6 + tm * 0.4), X, Y); ctx.quadraticCurveTo(X * 0.5, R1 * (t1 * 0.75 + tm * 0.25), i === n - 1 ? -R1 * 0.35 : xv, yv); } ctx.closePath(); if (!c) { ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.stroke(); } ctx.fillStyle = "rgb(" + FEU[c] + ")"; ctx.fill(); }
      ctx.restore(); braise += dt * (E.leger ? 5 : 9 * F); while (braise > 1) { braise--; if (F > 0.6) grains.push({ x: b[0] + (h() - 0.5) * 0.2, y: b[1] + 0.1, z: b[2] + (h() - 0.5) * 0.2, vx: (h() - 0.5) * 0.7, vz: (h() - 0.5) * 0.7, vy: 0.5 + h() * 0.9, g: -0.6, a: 1, d: 0.35 + h() * 0.35, r: 0.02 + h() * 0.022, c: FEU[1 + (h() < 0.4)] }); }
    }
    // Ce qui reste un instant de la frappe parfaite une fois la poche au sol.
    function residu() { if (!sillage) return; const u = (tv - sillage.t) / 0.22; if (u >= 1) { sillage = null; return; } ruban(sillage.L.map(q => proj(q[0], q[1], q[2])), sillage.r, [[1.2, 0.6], [0.5, 0.8]], sillage.c, 1 - u); }

    /* --- La poche --- */
    function balle(b, dt) {
      const p = proj(b[0], b[1], b[2]), r = Math.max(7.5, p[2] * RAY), t = s.tir, vole = s.ph === "vol" && t, sup = vole && t.sup, or = s.or > 0 || vole && t.or, v = s.vol; roule += dt * (vole ? 15 : 6); const c = sup ? COUL_COUP[t.coup] : or ? "255,205,60" : s.arme ? "255,150,60" : "";
      const fort = vole && t.fort, F = E.calme ? foyer() : feu, col = sup ? COUL_COUP[t.coup] : F > 0.5 ? FEU[1] : vole ? (t.q === 2 ? VERT : t.q ? "255,190,110" : "255,255,255") : "255,150,130";
      trace.push([b[0], b[1], b[2]]); while (trace.length > (E.calme ? 6 : 13)) trace.shift(); const rapide = vole || v && /attaque|service/.test(v.type), Q = (fort && v && !E.calme ? sillon(v, v.t, 14) : trace).map(q => proj(q[0], q[1], q[2])); ctx.save();
      // La traînée : un ruban qui s'effile, étiré d'un bout à l'autre pour une frappe parfaite ; le super smash y ajoute sa signature.
      if (rapide && Q.length > 2) { const n = Q.length; ruban(Q, r, fort && !E.calme ? [[1.55, 0.34], [1.05, 0.75], [0.5, 0.95]] : [[1.05, 0.5], [0.5, 0.7]], col, 1); if (fort && !E.calme) filer(Q, r, col);
        if (sup && !E.calme) { if (t.coup === "diagonale") for (let i = 1; i < n; i++) for (const k of [0, Math.PI]) { const a = i * 1.1 + tv * 14 + k, l = r * 1.5 * (0.4 + 0.6 * i / n); ctx.fillStyle = "rgba(190,240,255," + i / n + ")"; ctx.beginPath(); ctx.arc(Q[i][0] + Math.cos(a) * l, Q[i][1] + Math.sin(a) * l * 0.8, r * 0.24, 0, 6.3); ctx.fill(); } else if (/feinte|lob/.test(t.coup)) for (let i = 1; i < n; i += 2) { const q = Q[i], l = r * (0.5 + 0.5 * i / n), a = tv * 5 + i; ctx.fillStyle = "rgba(" + COUL_COUP[t.coup] + "," + i / n + ")"; ctx.beginPath(); for (let k = 0; k < 10; k++) { const m = k % 2 ? l * 0.45 : l; ctx.lineTo(q[0] + Math.cos(a + k * 0.628) * m, q[1] + 6 * Math.sin(i) + Math.sin(a + k * 0.628) * m); } ctx.fill(); } } }
      ctx.restore(); if (F > 0.02) flammes(p, r, F, vole || rapide ? Q : null, dt, b); if (LI.neon || c) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], r * 3.3, c || "190,150,255", c ? 0.8 : 0.5); ctx.restore(); }
      if (c && !E.leger) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(E.calme ? 0 : tv * 1.6); ctx.fillStyle = "rgb(" + c + ")"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 1.12 : r * 1.55, a = i * 0.3927; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
      ctx.save(); ctx.translate(p[0], p[1]); if (vole && !E.calme && Q.length > 1) { const q = Q[Q.length - 2], a = Math.atan2(p[1] - q[1], p[0] - q[0]), e = t.genre === "smash" ? 1.32 : 1.12; ctx.rotate(a); ctx.scale(e, 1 / Math.sqrt(e)); ctx.rotate(-a); } ctx.save(); ctx.rotate(E.calme ? 0 : roule); ctx.drawImage(E.bal, -r, -r, 2 * r, 2 * r); ctx.restore(); ctx.drawImage(lueur(), -r, -r, 2 * r, 2 * r); ctx.restore();
    }
    function ombreBalle(b) { const k = borne(1 - b[1] / 7, 0.35, 1); disque(b[0], b[2], RAY * (1.35 - 0.35 * k), "rgba(" + (LI.neon ? "160,255,240," + 0.6 * k : LI.teinte + "," + 0.55 * k) + ")"); if (s.ph === "recoit" && b[1] > 1 && !E.carte) { const p = proj(b[0], 0, b[2]), q = proj(b[0], b[1], b[2]); ctx.strokeStyle = "rgba(255,251,242,.4)"; ctx.lineWidth = 1.3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); } }
    // Après l'impact, la poche rebondit vers la tribune.
    function apres(dt) { if (!bal) return; bal.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) bal.p[i] += bal.v[i] * dt; if (bal.p[1] < RAY) { bal.p[1] = RAY; bal.v[1] = Math.abs(bal.v[1]) * 0.55; bal.v[0] *= 0.8; bal.v[2] *= 0.8; } }

    /* --- L'impact : propre à chaque sol --- */
    const gerbe = (x, y, z, n, c, v, d, r) => { if (E.calme || E.leger) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = h() * 6.3, w = v * (0.25 + h() * 0.75); grains.push({ x, y: y + 0.05, z, vx: Math.cos(a) * w * 0.6, vz: Math.sin(a) * w * 0.6, vy: 0.9 + h() * v * 1.1, a: 1, d: d || 0.7, r: (r || 1) * (0.022 + h() * 0.04), c }); } }, onde = (x, y, z, d, r, c, etoile, ret) => ondes.push({ x, y, z, t: -(ret || 0), d, r, c, etoile: etoile && !E.calme });
    function impact(x, z, f, c) {
      const l = T.lieu; marques.push({ x, z, l, t: tv, a: h() * 6.3, f }); if (marques.length > 4) marques.shift();
      if (LI.sable) { gerbe(x, 0, z, 30 + 22 * f, LI.grain, 2.4 + 1.5 * f, 0.95, 1.4); onde(x, 0, z, 0.45, 0.9, LI.grain); } else if (l === "froid") { if (!E.calme) for (let i = 0; i < (E.leger ? 5 : 12 + 8 * f); i++) { const a = h() * 6.3, w = 1 + h() * 2.6; grains.push({ x, y: 0.05, z, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 1.4 + h() * 3 * (1 + f * 0.4), a: 1, d: 0.9, r: 0.06 + h() * 0.09, c: h() < 0.5 ? "225,245,255" : "150,210,240", eclat: h() * 6.3 }); } onde(x, 0, z, 0.4, 0.8, "255,255,255"); }
      else if (LI.neon) for (let i = 0; i < 3; i++) onde(x, 0, z, 0.6, 1 + i * 0.7, i % 2 ? "255,79,180" : "76,243,224", 0, i * 0.08); else { for (let i = 0; i < (f ? 3 : 1); i++) onde(x, 0, z, 0.62, 0.8 + i * 0.6 * (1 + f * 0.4), i ? "255,255,255" : c, 0, i * 0.09); gerbe(x, 0, z, 10 + 10 * f, LI.grain, 1.8 + f, 0.7); }
    }
    // L'impact d'une frappe parfaite : un nuage de poussière qui s'étale au ras du sol, une onde large, une marque plus grande ; et les braises de la série.
    function ecraser(x, z, f, c) { if (E.calme) return; for (let i = 0; i < (E.leger ? 7 : 16); i++) { const a = i * 0.393 + h() * 0.3, w = 2 + h() * 1.6 * f; grains.push({ x: x + Math.cos(a) * 0.3, y: 0.08, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 0.35 + h() * 0.6, g: 0.5, a: 0.5, d: 0.8 + h() * 0.4, r: 0.08 + h() * 0.09, c: LI.neon ? "150,120,230" : LI.grain }); } onde(x, 0, z, 0.5, 1.9 + 0.5 * f, "255,255,255"); onde(x, 0, z, 0.7, 2.7 + 0.6 * f, c, 0, 0.05); }
    function marquesSol() { for (const m of marques) { const a = borne(2.4 - (tv - m.t), 0, 1); if (!a) continue; const p = proj(m.x, 0, m.z), r = p[2] * (0.3 + 0.16 * m.f); ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1]); ctx.scale(1, 0.62); if (LIEUX[m.l].sable) { ctx.fillStyle = "rgba(80,40,40,.34)"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill(); ctx.strokeStyle = "rgba(255,245,215,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0.2, 2.9); ctx.stroke(); } else if (m.l === "froid") { ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 9; i++) { const q = m.a + i * 0.7, l = r * (1.3 + 0.8 * Math.sin(i * 7)); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * l * 0.5, Math.sin(q) * l * 0.5); ctx.lineTo(Math.cos(q + 0.2) * l, Math.sin(q + 0.2) * l); } ctx.stroke(); } else { ctx.fillStyle = "rgba(" + LI.teinte + ",.24)"; ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, 6.3); ctx.fill(); } ctx.restore(); } }
    function etincelles(dt) {
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.vy -= (g.g === undefined ? 7.5 : g.g) * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a -= dt / g.d; if (g.a <= 0 || g.y < 0) { grains.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z), r = Math.max(0.8, p[2] * g.r); ctx.fillStyle = "rgba(" + g.c + "," + Math.min(1, g.a * 1.5) + ")"; ctx.beginPath(); if (g.eclat !== undefined) { const a = g.eclat + tv * 8; for (let k = 0; k < 3; k++) ctx.lineTo(p[0] + Math.cos(a + k * 2.1) * r * (k ? 1 : 1.7), p[1] + Math.sin(a + k * 2.1) * r); } else ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fill(); }
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i]; o.t += dt; const u = o.t / o.d; if (u >= 1) { ondes.splice(i, 1); continue; } if (u < 0) continue; const p = proj(o.x, o.y, o.z), c = "rgba(" + o.c + "," + (1 - u) * 0.9 + ")"; if (o.y < 0.2) disque(o.x, o.z, o.r * doux(u) + 0.12, null, c, 4 * (1 - u) + 0.8); else { ctx.strokeStyle = c; ctx.lineWidth = 3.4 * (1 - u) + 0.6; ctx.beginPath(); ctx.arc(p[0], p[1], p[2] * (0.22 + o.r * doux(u)), 0, 6.3); ctx.stroke(); if (o.etoile) for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r1 = p[2] * (0.34 + o.r * u), r2 = r1 + p[2] * 0.36 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1); ctx.lineTo(p[0] + Math.cos(a) * r2, p[1] + Math.sin(a) * r2); ctx.stroke(); } } }
    }

    /* --- La jauge du saut, près de la poche ; celle du contre, près de votre contreur --- */
    function jauger() {
      if (s.ph === "saut" || s.ph === "elan") { const a = s.elan.o.qui, d = REG.saut, z = [[0.5 - REG.parfait * T.fen / d, 0.5 + REG.parfait * T.fen / d]], u = s.ph === "saut" ? s.tp / d : 0, c = proj(a.x, a.y + 1.5, a.z), sens = a.x < -0.4 ? 1 : -1, R0 = Math.min(70, c[2] * 0.86), vert = u > z[0][0] && u < z[0][1]; ctx.save(); ctx.globalAlpha = s.ph === "saut" ? 1 : doux(s.tp / s.elan.T); if (vert && !E.calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, c[0], c[1], R0 * 1.5, VERT, 0.2); ctx.restore(); } jauge(ctx, c[0] + sens * 12, c[1], R0, sens, z, u); ctx.restore(); }
      else if (s.ph === "passA" && T.contre && !s.saute) { const v = s.vol, D = 0.9, u = borne((v.t - v.T + D * 0.62) / D, 0, 1), f = REG.contre[0] * T.fen / D, c = proj(s.contreur.x, 1.4, s.contreur.z), sens = s.contreur.x < 0 ? 1 : -1; if (u > 0 || s.tenu) jauge(ctx, c[0] + sens * 10, c[1], Math.min(60, c[2] * 0.95), sens, [[0.62 - f, 0.62 + f]], u, { signe: "rythme" }); }
    }

    /* --- Une image du match --- */
    function peindreTout(dt) {
      nImage++; tv += dt; eclat = Math.max(0, eclat - dt * 1.5); eclatV += (eclat - eclatV) * Math.min(1, dt * 7); { const c = foyer(); feu += borne(c - feu, -1.8 * dt * Math.max(1, feu), 3 * dt); } joie = Math.max(0, joie - dt * 0.75); secousse = Math.max(0, secousse - dt * 3.4); apres(dt); const dj = dt * (s.ph === "saut" ? Math.max(0.55, allure(s)) : 1);
      fond(); marquesSol(); allumees(); ombreContre(); anneauChute(); reperes(); const b = bal ? bal.p : s.b, visible = b && s.ph !== "pause" && !(s.ph === "res" && !bal);
      for (const p of s.O) { reflet(p, EQ.a); ombre(p, 1); } for (const p of s.nous) { reflet(p, O); ombre(p, 1); } if (visible) ombreBalle(b); viseurSol();
      const Q = s.O.map((p, i) => [p.z, () => eux(p, i, dj)]).concat(s.nous.map((p, i) => [p.z, () => nous(p, i, dj)])); Q.push([0, filet]); if (visible) Q.push([b[2] + (s.ph === "servA" ? -0.3 : 0), () => balle(b, dt)]); Q.sort((u, v) => v[0] - u[0]); for (const q of Q) q[1](); residu(); etincelles(dt);
    }
    // Ce que le match vient de vivre, en lumière et en éclats.
    function vivre(e) {
      const { nom, x, y, z, q } = e, bl = "255,255,255", r = s.tir;
      if (nom === "service" || nom === "passe" || nom === "passeA") { bal = null; trace.length = 0; onde(x, y, z, 0.35, 0.4, bl); } else if (nom === "recu") { trace.length = 0; onde(x, y, z, 0.4, 0.6, q === 2 ? VERT : bl, q === 2); gerbe(x, 0, z, q ? 6 : 18, LI.grain, q ? 1.4 : 2.4); } else if (nom === "envol") { gerbe(x, 0, z, 14, LI.grain, 1.7); onde(x, 0, z, 0.45, 0.8, bl); }
      else if (nom === "frappe") { trace.length = 0; const c = q === 3 ? COUL_COUP[r.coup] : q === 2 ? VERT : bl; onde(x, y, z, q === 3 ? 0.55 : 0.4, q === 3 ? 1.3 : 0.7, c, q > 1); if (q === 3) { onde(x, y, z, 0.7, 2, c, 0, 0.06); eclat = E.calme ? 0 : 0.6; eclatC = c; } if (r && r.fort) { force = tv; if (!E.calme) secousse = Math.max(secousse, q === 3 ? 0.45 : 0.3); } }
      else if (nom === "bloc") { netT = tv; netX = x; netF = 1; trace.length = 0; onde(x, y, z, 0.45, 0.9, q ? SOLEIL : "255,140,110", 1); if (!E.calme) secousse = 0.4; } else if (nom === "attaqueA") { trace.length = 0; onde(x, y, z, 0.35, 0.6, "255,150,130"); } else if (nom === "defendu") { trace.length = 0; onde(x, y, z, 0.35, 0.5, bl); gerbe(x, 0, z, 9, LI.grain, 1.6); } else if (nom === "saut") gerbe(x, 0, z, 6, LI.grain, 1.2); else if (nom === "choix") onde(x, 0, z, 0.35, 1, "236,119,57");
      else if (nom === "pour" || nom === "perdu") {
        const g = nom === "pour", sm = r && r.genre && g && !/contre|blockout/.test(s.quoi); if (s.quoi !== "blockout" && s.quoi !== "contre-eux" && y === 0) { const f = g && r && r.fort && sm; impact(x, z, f ? (q === 3 ? 2.4 : 1.7) : 0, g ? SOLEIL : "255,140,110"); if (f) { ecraser(x, z, q === 3 ? 1.6 : 1, r.sup ? COUL_COUP[r.coup] : SOLEIL); if (!E.calme) sillage = { t: tv, L: sillon({ a: r.de, b: r.b, T: r.T, h: r.h }, r.T, 14), r: proj(x, 0, z)[2] * RAY, c: r.sup ? COUL_COUP[r.coup] : feu > 0.5 ? FEU[1] : VERT }; } }
        if (g && foyer() && !E.calme) { const k = foyer(); for (let i = 0; i < (E.leger ? 4 : 5 + 6 * k); i++) { const a = h() * 6.3, w = 0.5 + h() * (0.8 + 0.5 * k); grains.push({ x, y: Math.max(0.1, y), z, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 1 + h() * (1.2 + 0.6 * k), g: 1.6, a: 1, d: 0.6 + h() * 0.7, r: 0.025 + h() * 0.03, c: FEU[1 + (h() < 0.4)] }); } }
        if (!g && feu > 0.5 && !E.calme) for (let i = 0; i < (E.leger ? 4 : 9); i++) grains.push({ x: x + (h() - 0.5) * 0.3, y: Math.max(0.15, y) + 0.1, z, vx: (h() - 0.5) * 0.5, vz: 0, vy: 0.6 + h() * 0.8, g: -0.3, a: 0.5, d: 0.9 + h() * 0.5, r: 0.08 + h() * 0.07, c: "120,110,140" }); if (sm && Math.abs(z) > 0.3) { netT = tv; netX = r.de[0]; netF = 0.35; }
        const d = s.quoi === "contre" ? [0.4, -1, 5] : s.quoi === "blockout" ? [(x < 0 ? -1 : 1) * 4.6, 3.4, 0.6] : s.quoi === "contre-eux" ? [0, -3, -2.4] : r && s.ph === "res" && r.b && Math.abs(z) > 0 && z > 0 ? [(r.b[0] - r.de[0]) * 0.5, q === 3 ? 6.2 : 4.6, 5.6] : [0.6, 2.6, -1.6]; bal = { p: s.b.slice(), v: d }; if (g) { joie = 1; eclat = E.calme ? 0 : Math.max(eclat, q === 3 ? 0.8 : 0.45); eclatC = q === 3 && r ? COUL_COUP[r.coup] : LI.lum; if (!E.calme && r && r.fort && sm) secousse = Math.max(secousse, q === 3 ? 0.75 : 0.45); if (q === 3) gerbe(x, 0.1, z, 26, COUL_COUP[r.coup], 3.4, 1, 1.5); }
      }
    }
    return { sur: c => { ctx = c; }, sousCarte: (p, v) => { const q = sous(OPT, () => proj(p[0], p[1], p[2])); return [80 + (q[0] - v[0]) * v[2], 60 + (q[1] - v[1]) * v[2]]; }, cadrer, peindreTout, vivre, jauger, crier, disque, moi, libre, placeOpt, OPT, cam: LARGE, viser3: () => pres, tv: () => tv, eclat: () => [eclatV, eclatC], feu: () => feu, vite: () => tv - force, secouer: v => { secousse = v; }, feter: () => { joie = 1.6; }, oublier: () => { bal = null; trace.length = 0; if (POSE) POSE.ok = 0; }, pose: () => POSE };
  }

  /* ================= Les règles illustrées (contrat : outils/arcade/CONTRAT.md) =================
     Chaque carte rejoue un vrai bout de match, en petit : même cœur, mêmes dessins, un doigt qui suit un scénario écrit d'avance. Tout se déduit de
     l'instant : même graine, mêmes gestes, donc même image. v : [x, y, grossissement], la part de l'écran montrée. */
  let MARQUE = null; const marque = () => { if (!MARQUE) { MARQUE = { im: new Image(), pret: false, bal: spherePoche(null) }; MARQUE.im.onload = () => { MARQUE.pret = true; MARQUE.bal = spherePoche(MARQUE.im); }; MARQUE.im.src = ICI + "../../img/menu-pharmacogames.webp"; } return MARQUE; };
  const entre = (t, a, b) => doux((t - a) / (b - a));
  function doigtR(g, x, y, bas, de) { g.save(); g.lineCap = "round"; if (de) for (const [c, l] of [["rgba(38,7,109,.5)", 7], ["rgba(255,251,242,.85)", 3.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(de[0], de[1]); g.lineTo(x, y); g.stroke(); } if (bas) { g.fillStyle = "rgba(255,251,242,.35)"; g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.stroke(); } g.fillStyle = "rgba(255,251,242," + (bas ? 1 : 0.8) + ")"; g.strokeStyle = "#5B2FC9"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, bas ? 7 : 10, 0, 6.3); g.fill(); g.stroke(); g.restore(); }
  function verdict(g, x, y, bon, k) { if (k <= 0) return; k = Math.min(1, k); g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = bon ? "#1E8255" : "#B93223"; g.strokeStyle = "#FFFBF2"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 12, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 3.6; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-5, 0.5); g.lineTo(-1.4, 4.4); g.lineTo(5.6, -4.4); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore(); }
  // o : v vue ; D durée ; des : avance prise au départ ; prep(s) ; geste(s, u, F) : joue et rend le doigt { x, y, bas, de } ; sur(g, s, u) : par-dessus ; choix du match : graine, sg.
  function carte(titre, texte, n, o) {
    let st = null; const D = o.D || 3; return { titre, texte, dessin: (g, L, H2, sec) => {
      if (o.A) { const t = (sec % D + D) % D, d = D / o.A.length, i = Math.min(o.A.length - 1, Math.floor(t / d)); o.A[i].dessin(g, L, H2, t - i * d); return; }
      const t = (sec % D + D) % D, m = marque(), v = o.v || [180, 330, 0.62]; if (!st || t < st.t) { const s = creer(n, 11); s.impose = o.sg; s.ph = "pause"; engager(s); if (o.prep) o.prep(s); st = { s, t: 0, u: 0, f: null }; st.E = { ctx: g, leger: 0, calme: false, carte: true, bas: v[1] + 62 / v[2] }; st.th = theatre(s, st.E); st.E.dec = peindre(s.T.lieu, 0, true); st.E.logo = null; st.E.bal = m.bal; st.th.cadrer(0, true); jouerCarte(st, o, o.des || 0); st.th.cadrer(0, true); }
      const dt = t - st.t; st.t = t; jouerCarte(st, o, (o.des || 0) + t); const { s, th, E } = st; th.sur(g); E.logo = m.pret ? m.im : null; E.bal = m.bal; E.dec = peindre(s.T.lieu, 0, true);
      g.save(); g.beginPath(); g.rect(0, 0, L, H2); g.clip(); g.translate(L / 2, H2 / 2); g.scale(v[2], v[2]); g.translate(-v[0], -v[1]); CAM = th.OPT; for (const e of s.evt.splice(0)) th.vivre(e); th.peindreTout(Math.max(0.001, Math.min(dt, 0.4))); th.jauger(); g.restore();
      const f = st.f; if (f) { const q = f.p ? th.sousCarte(f.p, v) : [f.x, f.y]; doigtR(g, q[0], q[1], f.bas, f.de && (f.p ? th.sousCarte(f.de, v) : f.de)); } if (o.sur) o.sur(g, s, st.u, st); if (s.ph === "res" || o.juge && s.ph !== "recoit") verdict(g, 142, 18, s.gagnant !== -1, (s.ph === "res" ? s.tp : 1) * 7); CAM = REF;
    } };
  }
  function jouerCarte(st, o, but) { const s = st.s; while (st.u < but - 1e-6) { st.u += PAS; st.f = o.geste(s, st.u, st) || null; if (s.ph !== "res" || s.tp < REG.res * 0.9) { s.acc = 0; pas(s, PAS + 1e-9); } if (Math.round(st.u / PAS) % 3 === 0) st.th.cadrer(PAS * 3); } }
  // Un smash, de la passe à l'impact. choix : attaquant ; vise : où ; ecart : lever avant ou après le sommet ; bloc : place des contreurs ; def : défenseurs ; rate : la défense l'a.
  const smash = o => ({ sg: 1, des: 0.72, D: 3, v: [180, 366, 0.45], ...o, prep(s) {
    s.b = [0, 0.55, -4]; s.vol = { b: [0, 0.55, -4], type: "retour" }; s.T = Object.assign({}, s.T, { aim: 0, base: o.rate ? 4 : 0.1, vd: 0.4, suit: 0, vc: o.vc === undefined ? 0.02 : o.vc, vent: 0, lect: 0 }); s.vent = o.vent || 0; recevoir(s); s.vol.t = 0.3; if (o.appel !== undefined) s.ap = o.appel; else s.ap = -1; if (o.bloc) s.CO.forEach((p, i) => { p.x = p.cx = o.bloc[i]; p.z = p.cz = 0.5; }); for (const p of s.nous) { p.x = p.cx; p.z = p.cz; } if (o.arme) { s.arme = true; } if (o.or) s.or = 5; if (o.si !== undefined) s.si = o.si; if (o.zone) s.zone = o.zone; o.avant && o.avant(s);
  }, geste(s, u, st) {
    const i = o.choix || 0, q = s.opt[i], E2 = s.elan; if (o.def) s.DE.forEach((p, k) => { const d = o.def[k % o.def.length]; if (!s.tir) { p.cx = d[0]; p.cz = d[1]; if (u < 0.05) { p.x = d[0]; p.z = d[1]; } } });
    if (s.ph === "monte") { if (u > 0.3 && s.choix < 0) appuyer(s, i); const w = entre(u, 0, 0.28); return { p: [q.x + (1 - w) * 1, 0.9 * w, q.qui.z - (1 - w) * 1.4], bas: s.choix >= 0 }; }
    if (/elan|saut/.test(s.ph)) { const v0 = o.par || [s.garde.x, 3.9], k = s.ph === "elan" ? entre(s.tp, E2.T * 0.3, E2.T) * 0.55 : 0.55 + 0.45 * entre(s.tp, 0.02, 0.3); s.vise = 1; if (!s.vent) { s.mire = { x: mel(v0[0], o.vise[0], k), z: mel(v0[1], o.vise[1], k) }; s.cible = { x: s.mire.x, z: s.mire.z }; } else { const w = o.lutte ? o.vise[0] : 9; if (o.lutte) { s.mire.x += (w - s.mire.x) * 0.06; s.mire.z += (o.vise[1] - s.mire.z) * 0.05; } s.cible = { x: s.mire.x, z: s.mire.z }; } st.a0 = st.a0 || E2.o.qui; st.d0 = [E2.B[0] < 0 ? 104 : 56, 96]; st.d1 = [st.d0[0] + (s.mire.x - v0[0]) * 6, st.d0[1] - (s.mire.z - v0[1]) * 5]; if (s.ph === "saut" && s.tp >= REG.saut / 2 + (o.ecart || 0)) { s.tenuT = -9; s.appuis = 1; lacher(s); if (s.tir && !o.rate && !o.bloque) s.tir.q = Math.max(s.tir.q, 1); st.leve = u; } return { x: st.d1[0], y: st.d1[1], de: st.d0, bas: true }; }
    return st.leve && u - st.leve < 0.45 ? { x: st.d1[0], y: st.d1[1] - (u - st.leve) * 26, bas: false } : null;
  } });
  const accueil = o => ({ sg: 1, D: 2.8, v: [180, 470, 0.47], ...o, prep(s) { s.R.x = s.R.cx = o.de[0]; s.R.z = s.R.cz = o.de[1]; s.T = Object.assign({}, s.T, { voile: o.voile || 0 }); versVous(s, [0.6, 2.6, 3], [o.but[0], 0.55, o.but[1]], 1.35, o.type || "attaque", 0.5); }, geste(s, u) { const w = entre(u, 0.2, 1.05), x = mel(o.de[0], o.but[0], w), z = mel(o.de[1], o.but[1], w); if (s.ph === "recoit" && u > 0.2) guider(s, x, z); return s.ph === "recoit" || s.tp < 0.25 ? { p: [x, 0, z - 0.35], de: [o.de[0], 0, o.de[1] - 0.35], bas: u > 0.16 } : null; }, juge: 1 });
  const REGLES = [
    n => [
      carte("Courez à l'anneau", "Glissez le doigt jusqu'à l'anneau : la poche tombe là.", n, accueil({ de: [-1.7, -4.6], but: [1.6, -3.4] })),
      carte("Posez sur l'attaquant", "Gardez le doigt posé : il s'élance, puis il saute.", n, smash({ des: 0, D: 2.6, vise: [1.6, 4.4], def: [[-1.6, 3.4], [0.2, 4.8], [2.2, 2.4]] })),
      carte("Glissez pour viser", "Le viseur court en face : cherchez le sol vide.", n, smash({ des: 1, D: 2.7, vise: [2.1, 4.8], par: [-0.9, 3.4], def: [[-0.9, 3.4], [-0.2, 4.9], [-2.2, 4.4]] })),
      carte("Levez au vert", "En haut du saut, la jauge est verte : la frappe part.", n, smash({ des: 1.3, D: 2.5, vise: [-2, 4.6], def: [[1.2, 3.2], [1.9, 4.8], [0.1, 3.9]] }))],
    n => [
      carte("Fuyez l'ombre", "L'ombre du contre est fermée : visez à côté.", n, smash({ vise: [2.2, 4.4], par: [-1.2, 3.8], bloc: [-1.75], def: [[-1.4, 4.8], [0.2, 3.4]] })),
      carte("Suivez le rond vert", "Personne en face de cet attaquant : posez le doigt là.", n, smash({ des: 0, D: 2.9, choix: 1, vise: [-1.6, 4.6], bloc: [-1.7], def: [[1.6, 3.6], [0.2, 4.8]] }))],
    n => [
      carte("Feintez", "Visez tout près du filet : le point vaut double.", n, smash({ vise: [1.4, 1.2], par: [0.6, 3.8], bloc: [-1.3], def: [[0.4, 4.4]] })),
      carte("Enchaînez trois verts", "Trois frappes au vert de suite : super smash.", n, smash({ vise: [2, 4.6], arme: 1, bloc: [-1], def: [[-0.8, 4]] }))],
    n => [
      carte("Contrez", "Posez le doigt, levez quand il frappe : trois points.", n, { sg: 1, D: 2.6, v: [180, 370, 0.56], prep(s) { s.passA = s.CO[0]; s.attA = s.DE[0]; s.contreur = s.A; s.b = [0.2, 2.1, 1.5]; s.T = Object.assign({}, s.T, { feinteA: 0 }); passerA(s); s.vol.b[0] = -0.7; s.attA.cx = -0.7; s.attA.x = -0.9; s.attA.z = 2.4; const c = s.contreur = s.nous[2]; c.x = c.cx = -0.7; c.z = c.cz = -0.5; s.vol.T = 1.1; s.attA.saut.t = 0.7; s.zoneA = -0.7; }, geste(s, u) { if (s.ph === "passA") { if (u > 0.3 && !s.tenu && !s.saute) appuyer(s, -1); if (s.vol.t >= s.vol.T - 0.01 && s.tenu) lacher(s); } return s.ph === "passA" ? { p: [0.1 + 0.9 * (1 - entre(u, 0, 0.3)), 0.2, -1.4], bas: s.tenu } : s.ph === "res" && s.tp < 0.4 ? { p: [0.3, 0.2, -1.7], bas: false } : null; } }),
      carte("Partez tôt", "Leur attaque est vive : filez dès que l'anneau paraît.", n, accueil({ de: [1.8, -4.8], but: [-1.7, -3.2] }))],
    n => [
      carte("Visez les zones", "Elles changent à chaque point : x2, x3 pour la petite.", n, smash({ vise: [2.2, 5], par: [-0.4, 3.8], bloc: [-1.7], def: [[-0.6, 4]], zone: [[-3, -0.4, 3.4, 6, 2], [1.3, 3, 4.2, 6, 3]] })),
      carte("Lobez le contre", "Tout au fond de l'ombre, la poche passe par-dessus.", n, smash({ vise: [-0.8, 5.2], par: [-1, 3.4], bloc: [-1.75], def: [[1.6, 3]] }))],
    n => [
      carte("Servez le centre", "Passe éclair : le contre arrive trop tard, point double.", n, smash({ choix: 1, des: 0.5, vise: [1.8, 4.4], bloc: [-1.6], vc: 1.2, def: [[-1.2, 4.2], [0.4, 5]] })),
      carte("Rusez avec l'appel", "Il lève le bras, le contre le suit : servez l'autre.", n, smash({ des: 0, D: 2.9, choix: 0, appel: 1, vise: [1.9, 4.6], bloc: [0.1], def: [[-0.6, 4.4], [0.6, 3.4]] }))],
    n => [carte("Retenez le viseur", "Le vent le pousse : glissez contre lui.", n, smash({ vise: [-1.4, 4.4], vent: 1, lutte: 1, bloc: [0.6], def: [[1.4, 4], [2, 3]] }))],
    n => [
      carte("Visez le trait doré", "Bord des mains : la poche ressort, c'est votre point.", n, smash({ vise: [2.5, 2.3], par: [-1.6, 4], bloc: [-1.9, -1.05], def: [[-1.4, 4.4], [1.6, 4.6]], avant: s => { s.T.coups = 4; } })),
      carte("Creusez l'écart", "Il faut deux points d'avance pour prendre le set.", n, smash({ vise: [2.3, 4.6], bloc: [-1.9, -1.05], def: [[-1.4, 4], [0.2, 4.8]], choix: 1 }))],
    n => [carte("Attaquez de loin", "L'attaquant du fond saute derrière la ligne : x2.", n, smash({ choix: 2, des: 0.6, vise: [-1.9, 4.6], bloc: [0.6, 1.5], def: [[1, 3.6], [0.2, 4.8]] }))],
    n => [carte("Suivez 1, 2, 3", "Ligne, diagonale, feinte : la dalle bleue vaut double.", n, (() => { const A = [[-2.4, 4.8], [2, 4.6], [0.6, 1.2]].map((vise, i) => carte("", "", n, smash({ des: 1.55, D: 1.9, vise, si: i, bloc: i ? [-2.3, -1.5] : [0.2, 1], def: [[i ? -1.2 : 0.8, 3.8], [0, 5]] }))); return { D: 5.4, A }; })())],
    n => [carte("Profitez de l'or", "Ballon d'or : cinq secondes pour marquer trois points.", n, smash({ vise: [2.1, 4.6], or: 1, bloc: [-1.9, -1.05], def: [[-1.2, 4], [0.2, 4.8]] }))],
    n => [carte("Tirez la corde", "Un point l'avance, une faute la rend : cinq d'avance.", n, smash({ vise: [2.1, 4.6], bloc: [-1.9, -1.05], def: [[-1.2, 4], [0.2, 4.8]], sur: (g, s) => { const u = s.ph === "res" ? entre(s.tp, 0.05, 0.4) : 0; g.fillStyle = N; g.beginPath(); g.roundRect(8, 6, 108, 14, 7); g.fill(); g.fillStyle = O; g.beginPath(); g.roundRect(10, 8, 46 + 16 * u, 10, 5); g.fill(); g.fillStyle = "#5CF0A0"; g.fillRect(108, 6, 4, 14); g.drawImage(marque().bal, 47 + 16 * u, 5, 16, 16); } }))],
  ];
  const FAITES = {}; function regles(n) {
    n = Math.max(0, Math.floor(n) || 0); if (FAITES[n]) return FAITES[n]; const t = tour(n), C2 = REGLES[t.i](n).slice(0, n < NIVEAUX.length ? 4 : 1); return FAITES[n] = C2;
  }

  // Le palier d'allègement atteint : le niveau suivant repart un cran au-dessus, pour ne pas ramer de nouveau deux secondes.
  let PALIER = 0;
  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), s = creer(opt.niveau, opt.graine || (Math.random() * 1e9) | 0, opt.elan, (opt.memoire = opt.memoire || {}).volleyRetards = opt.memoire.volleyRetards || []), T = s.T, LI = LIEUX[T.lieu], police = "800 12px 'Bricolage Grotesque'";
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), su = opt.memoire = opt.memoire || {};
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "La coupe des poches, volley. " + T.titre + ". " + T.objectif + ". Réception : glissez jusqu'à l'anneau. Attaque : posez le doigt sur un attaquant et gardez-le, glissez pour viser, levez quand la jauge est verte. Contre : posez, levez quand l'adversaire frappe. Au clavier : flèches pour courir, choisir et viser ; Espace tenue puis relâchée pour frapper ou contrer.");
    const logo = new Image(), E = { ctx, dec: peindre(T.lieu, cv.width / W), leger: Math.max(0, PALIER - 1), calme, logo: null, bal: spherePoche(null) }; logo.onload = () => { E.logo = logo; E.bal = spherePoche(logo); }; logo.src = ICI + "../../img/menu-pharmacogames.webp";
    s.calme = calme; const th = theatre(s, E), { crier, OPT } = th; let clos = false, arrete = false, minuterie = 0, direct = -1, vue = 0, garde = 1, lent = 0, avant = performance.now(), multT = -9, multV = s.mult, coeurT = 0, film = null, rejeu = null, annonce = "", annonceT = -9, nb = -1;
    if (opt.espion) opt.espion(s, (x, y, z) => sous(OPT, () => proj(x, y, z)));   // pour le banc d'essai : l'état du match, en lecture
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { if (!arrete) E.dec = peindre(T.lieu, cv.width / W); }, () => {});
    const confettis = [], flocons = [], h = hasard(7), touches = {}; for (let i = 0; i < 46; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    const son = (f, ...a) => { try { if (window.PharmacoBilan && PharmacoBilan[f]) PharmacoBilan[f](...a); } catch (e) { } }, pt3 = (x, y, z) => sous(OPT, () => proj(x, y, z));

    /* --- En haut : les points du match, et l'idée du niveau s'il en faut un compteur --- */
    function tableau() {
      ctx.fillStyle = "rgba(28,5,85,.97)"; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 32, 16); ctx.fill();
      if (T.corde) { const x0 = 22, l = W - 118, X = q => x0 + l * (q + T.eux) / (T.but + T.eux), v = borne(s.corde, -T.eux, T.but); ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(x0, 18, l, 12, 6); ctx.fill(); ctx.fillStyle = v >= 0 ? "#5CF0A0" : "#FF5A45"; ctx.fillRect(Math.min(X(0), X(v)), 18, Math.abs(X(v) - X(0)), 12); ctx.fillStyle = C; for (let q = -T.eux; q <= T.but; q++) ctx.fillRect(X(q) - 0.8, q ? 21 : 14, 1.6, q ? 6 : 20); ctx.drawImage(E.bal, X(v) - 10, 14, 20, 20); texte(ctx, (v > 0 ? "+" : "") + v, W - 80, 25, 19, v >= 0 ? Y : "#FF9C86", "left"); texte(ctx, "reste " + Math.max(0, T.lim - s.faits.length), W - 20, 25, 11, C, "right"); return; }
      ctx.drawImage(E.bal, 14, 14, 20, 20); const g = s.pour >= T.but && !T.ecart; texte(ctx, s.pour + "", 40, 25, 23, g ? "#5CF0A0" : Y, "left"); ctx.font = "800 23px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(s.pour + "").width; texte(ctx, T.ecart ? "à" : "/ " + T.but, 46 + l, 26, 14, C, "left"); if (T.ecart) { texte(ctx, s.contre + "", 66 + l, 25, 23, "#FF9C86", "left"); texte(ctx, T.but + " points, 2 d'écart", W - 20, 25, 12, C, "right"); return; }
      // Les points d'en face : autant de croix qu'on peut encore leur laisser.
      const e = 21; for (let i = 0; i < T.eux; i++) { const x = W - 26 - (T.eux - 1 - i) * e, on = i < s.contre; ctx.beginPath(); ctx.arc(x, 24, 7.6, 0, 6.3); ctx.fillStyle = on ? "#E2543F" : "rgba(255,251,242,.2)"; ctx.fill(); if (on) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 3, 21); ctx.lineTo(x + 3, 27); ctx.moveTo(x + 3, 21); ctx.lineTo(x - 3, 27); ctx.stroke(); } } texte(ctx, T.E.nom, W - 26 - (T.eux - 1) * e - 15, 25, 12, C, "right");
    }
    function motVif() { const m = s.mot; if (!m || clos && !rejeu) return; const t = s.tr - m.t0, d = m.c === 0 ? 0.65 : m.c === 2 ? 0.95 : 0.85; if (t > d || t < 0) return; const p = pt3(m.x, m.y, m.z), e = calme ? 1 : t < 0.12 ? 0.6 + 4.2 * t : 1.1 - Math.min(0.1, (t - 0.12) * 0.8); ctx.save(); ctx.globalAlpha = borne((d - t) * 6, 0, 1); crier(m.t, p[0], borne(p[1] - (calme ? 0 : 10 * t), 66, 590), m.c === 2 ? 33 : m.c < 0 ? 26 : 23, m.c === 2 ? "#FFE27A" : m.c === 1 ? "#5CF0A0" : m.c < 0 ? "#FF9C86" : "#FFFFFF", e); if (m.g) crier("+" + m.g.toLocaleString("fr-FR") + (s.reussi ? ", victoire" : ""), borne(p[0], s.reussi ? 100 : 40, W - (s.reussi ? 100 : 40)), borne(p[1] - (calme ? 0 : 10 * t), 66, 590) + 30, 21, "#FFFFFF", e); ctx.restore(); }
    // Le multiplicateur, collé au joueur que vous tenez ; il saute quand il monte.
    function multiplicateur() { if (s.mult !== multV) { if (s.mult > multV) multT = th.tv(); multV = s.mult; } if (s.mult <= 1 || /monte|vol/.test(s.ph) || clos) return; const a = th.moi(); if (!a || s.ph === "res") return; const sg = a.x > 0 ? -1 : 1, saute = /elan|saut/.test(s.ph), p = pt3(a.x + sg * (saute ? -0.75 : 0.8), saute ? a.y + 0.25 : 0.35, a.z), e = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - (th.tv() - multT) * 3); crier("x" + String(s.mult).replace(".", ","), borne(p[0], 24, W - 24), p[1], 15 + 3 * (s.mult - 1), s.mult >= 3 ? "#FFE27A" : "#8FE3FF", e); }
    // L'aide : un mot et un doigt, jusqu'au premier geste réussi, puis plus jamais de la partie.
    function aider() {
      if (clos || calme && s.ph === "vol") return; const tv = th.tv(), doigtAide = (t, x, y, bas) => { const u = calme ? 0 : Math.abs(Math.sin(tv * 5)), r = bas ? 11 : 13 - 3 * u; ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); crier(t, x, y + 28, 20, "#FFFFFF"); };
      if (!su.volleyRecu && s.ph === "recoit" && s.vol.type !== "faute") { const p = pt3(s.R.x, 0, s.R.z), u = calme ? 1 : th.tv() * 1.1 % 1, q = pt3(s.vol.b[0], 0, s.vol.b[2]); doigtAide(tactile ? "Glissez" : "Courez", mel(p[0], q[0], doux(u)), mel(p[1], q[1], doux(u)) + 14, true); return; }
      if (!su.volleyPoint) { if (s.ph === "monte" && !s.tenu) { const L = s.opt.map((o, i) => [th.libre(o) ? 0 : 1, i]).sort((a, b) => a[0] - b[0]), o = s.opt[L[0][1]], q = th.placeOpt(o), p = pt3(q.x, 0.5, q.z); doigtAide(tactile ? "Posez" : "Appuyez", p[0], p[1]); } else if (/elan|saut/.test(s.ph)) { const v = s.ph === "saut" && qualite(s, ecartSaut(s)) > 0, B = s.elan.B, x = B[0] < 0 ? 262 : 98, t = !s.tenu ? (tactile ? "Posez" : "Appuyez") : v ? (tactile ? "Levez !" : "Lâchez !") : s.ph === "saut" && ecartSaut(s) > 0 ? "" : "Glissez"; if (t) doigtAide(t, x + (t === "Glissez" && !calme ? 24 * Math.sin(tv * 5) : 0), 566, s.tenu); } }
      if (T.contre && !(su.volleyContre > 1) && s.ph === "passA" && !s.saute) { const v = s.vol, e = v.t - v.T, p = pt3(s.contreur.x, 0, s.contreur.z), t = !s.tenu ? (tactile ? "Posez" : "Appuyez") : Math.abs(e) < 0.12 ? (tactile ? "Levez !" : "Lâchez !") : ""; if (t) doigtAide(t, p[0], p[1] + 34, s.tenu); }
    }

    /* --- La lumière et l'air du lieu --- */
    function lumiere() {
      const [e, c] = th.eclat(), w = calme ? 0 : th.tv(), p3 = th.viser3(); if (e > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, 180, 240, E.leger ? 190 : 330, c, 0.3 * e); ctx.restore(); }
      if (p3 > 0.25 && !E.leger) { const a = Math.min(0.34, p3 * 0.34), g = ctx.createRadialGradient(180, 320, 200, 180, 320, 410); g.addColorStop(0, "rgba(" + LI.teinte + ",0)"); g.addColorStop(1, "rgba(" + LI.teinte + "," + a + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      if (calme) return; const n = E.leger ? 12 : 40;
      if (T.lieu === "froid") { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); for (let i = 0; i < n; i++) { const f = flocons[i], x = (f[0] + 14 * Math.sin(w * 0.8 + f[3]) + W) % W, y = 40 + (f[1] + w * 24 * f[2]) % (H - 40); ctx.moveTo(x + f[2], y); ctx.arc(x, y, f[2], 0, 6.3); } ctx.fill(); } else if (T.lieu === "gymnase") { ctx.fillStyle = "rgba(255,246,210,.55)"; ctx.beginPath(); for (let i = 0; i < n; i++) { const f = flocons[i], x = (f[0] + w * 4 * f[2]) % W, y = 60 + (f[1] * 0.7 + 10 * Math.sin(w * 0.6 + f[3])) % 400; ctx.moveTo(x, y); ctx.arc(x, y, f[2] * 0.55, 0, 6.3); } ctx.fill(); }
      else if (T.vent && s.vent) { ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; const d = s.vent > 0 ? 1 : -1, v = 90 + 160 * Math.abs(s.vent); ctx.beginPath(); for (let i = 0; i < 12; i++) { const f = flocons[i], q = (f[0] + w * v * (0.7 + f[2] * 0.3)) % (W + 80), x = d > 0 ? q - 40 : W + 40 - q, y = 130 + f[1] * 0.6 % 420; ctx.moveTo(x, y); ctx.lineTo(x - d * (18 + 22 * Math.abs(s.vent)), y - 1); } ctx.stroke(); }
    }
    function fiche() { ctx.fillStyle = "rgba(12,2,46,.62)"; ctx.fillRect(0, 0, W, H); const t0 = calme ? 1.2 : th.tv(); regles(0).slice(0, 4).forEach((c, i) => { const x = 14 + (i % 2) * 170, y = 70 + (i >> 1) * 206; ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, y, 162, 176, 12); ctx.fill(); ctx.save(); ctx.translate(x + 1, y + 1); c.dessin(ctx, 160, 120, t0); ctx.restore(); texte(ctx, c.titre, x + 81, y + 148, 12.5, N); }); CAM = OPT; crier(tactile ? "Touchez : coup d'envoi" : "Clic ou Espace : coup d'envoi", 180, 540, 20, Y); }

    /* --- Les commandes --- */
    let doigt = null; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    // L'attaquant touché : le plus proche du doigt, de son rond à sa tête.
    function attaquant(p, max) { let m = -1, e = max || 999; s.opt.forEach((o, i) => { const q = th.placeOpt(o), a = pt3(q.x, 0, q.z), b = pt3(o.qui.x, 2, o.qui.z), d = Math.min(Math.hypot(p.x - a[0], p.y - a[1]), Math.hypot(p.x - b[0], p.y - borne(p.y, b[1], pt3(o.qui.x, 0, o.qui.z)[1]))); if (d < e) { e = d; m = i; } }); return m; }
    const auSol = p => sous(OPT, () => sol(p.x, Math.max(p.y, proj(0, 0, 0)[1] + 8))), guide = p => { const q = auSol(p); guider(s, q.x, q.z); }, contrable = () => s.ph === "passA" && T.contre;
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos || doigt || e.button > 0) return; if (s.ph === "fiche") { if (th.tv() > 0.4) lancer(s); return; } const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = { id: e.pointerId, x: p.x, y: p.y, d: 0 }; if (s.ph === "monte") appuyer(s, attaquant(p)); else if (/elan|saut/.test(s.ph) || contrable()) appuyer(s, -1); else guide(p); };
    // Trente pixels de glissé pour un mètre d'en face : un coin est à une largeur de pouce, et le doigt ne cache pas la cible.
    const bouge = e => {
      if (clos) return; const p = pt(e); if (!doigt || doigt.id !== e.pointerId) { if (e.pointerType === "mouse" && s.ph === "recoit" && !doigt) guide(p); return; } const dx = p.x - doigt.x, dy = p.y - doigt.y; doigt.x = p.x; doigt.y = p.y; doigt.d += Math.hypot(dx, dy);
      if (/elan|saut/.test(s.ph)) { if (s.tenu) viser(s, s.mire.x + dx / 30, s.mire.z - dy / 26); } else if (s.ph === "monte") { const i = attaquant(p, 44); if (i >= 0 && i !== s.choix && (s.tenu || doigt.d > 24)) appuyer(s, i); } else if (!contrable()) guide(p); if (s.ph !== "monte" && !s.tenu) doigt.d = 0;
    };
    const enHaut = e => { if (!doigt || doigt.id !== e.pointerId) return; doigt = null; if (s.tenu) lacher(s); };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }; let espace = false;
    // Au clavier : gauche et droite choisissent l'attaquant le plus à gauche ou à droite, haut le centre, bas l'arrière.
    function versFleche(k) { const L = s.opt.map((o, i) => [o.x, i, o.id]); if (!L.length) return; let q = null; if (k === "ArrowLeft") q = L.sort((a, b) => a[0] - b[0])[0]; else if (k === "ArrowRight") q = L.sort((a, b) => b[0] - a[0])[0]; else q = L.find(o => o[2] === (k === "ArrowUp" ? "ce" : "ar")); if (q) { const t = s.tenu; appuyer(s, q[1]); s.tenu = t; if (!t) s.appuis = Math.max(0, s.appuis - 1); } }
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; if (s.ph === "fiche") { if (esp && th.tv() > 0.4) lancer(s); return; } if (esp) { if (!espace) { espace = true; if (/monte|elan|saut/.test(s.ph) || contrable()) appuyer(s, -1); } return; } touches[k] = 1; if (s.ph === "monte" && !espace) versFleche(k); };
    const leve = e => { delete touches[e.key]; if ((e.key === " " || e.key === "Enter") && espace) { espace = false; if (s.tenu) lacher(s); } }, lache = () => { for (const k in touches) delete touches[k]; if (doigt || espace) { doigt = null; espace = false; if (s.tenu) lacher(s); } }, non = e => e.preventDefault();
    const EC = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]], EF = [["keydown", enfonce], ["keyup", leve], ["blur", lache]]; for (const [t, f] of EC) cv.addEventListener(t, f); for (const [t, f] of EF) window.addEventListener(t, f); const retirer = () => { for (const [t, f] of EC) cv.removeEventListener(t, f); for (const [t, f] of EF) window.removeEventListener(t, f); };
    function commandes(dt) {
      const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dz = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); if (/elan|saut/.test(s.ph)) { if (dx || dz) viser(s, s.mire.x + dx * 4.4 * dt, s.mire.z + dz * 3.6 * dt); } else if ((dx || dz) && !contrable() && guidable(s)) guider(s, s.R.x + dx * 1.2, s.R.z + dz * 1.2);
      if (espace && !s.tenu && s.ph === "monte" || (espace || doigt) && !s.tenu && !s.saute && contrable()) appuyer(s, -1);   // un doigt déjà posé vaut un doigt qui se pose
    }

    /* --- Une image --- */
    function dessiner(dt) {
      if (th.tv() > garde) { garde = th.tv() + 1.5; const D = E.dec, P2 = th.pose(); if (P2 && P2.ok && perdu(P2.c, 90, 200)) P2.ok = 0; if (perdu(D.fond, 300, D.y1 * D.K - 8) || perdu(D.sol, 300, 300)) { for (const k in PEINTS) if (PEINTS[k] === D) delete PEINTS[k]; E.dec = peindre(T.lieu, cv.width / W); } if (perdu(E.bal, 64, 64)) E.bal = spherePoche(E.logo); }
      th.cadrer(dt); CAM = OPT; ctx.save(); th.peindreTout(dt); lumiere(); if (s.ph === "fiche") { fiche(); ctx.restore(); return; } if (!rejeu) { th.jauger(); aider(); multiplicateur(); } motVif();
      if (!rejeu && !clos && th.tv() - annonceT < 1.1) crier(annonce, 180, 70, 21, annonce[0] === "D" ? "#FF9C86" : "#FFE27A"); for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(th.tv() * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(th.tv() * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(th.tv() * 5 + c[4])) + 0.6); ctx.restore(); }
      if (rejeu) { ctx.fillStyle = "rgba(12,2,46,.9)"; ctx.fillRect(0, 0, W, 34); ctx.fillRect(0, H - 34, W, 34); crier("Ralenti", 60, H - 17, 15, C); } else tableau(); if (clos && !rejeu) crier(s.reussi ? "Lot libéré !" : "Lot refusé", 180, 180, 38, s.reussi ? "#5CF0A0" : "#FF9C86"); ctx.restore();
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, q } = e; th.vivre(e); if (rejeu) continue; if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt({ recu: ["sauve", nom, "parfait"][q], bloc: ["contreEux", nom, "contre"][q], frappe: q === 3 ? "supersmash" : s.tir && s.tir.fort ? "smash" : !q && s.tir && s.tir.genre === "feinte" && "feinte", attaqueA: !q && "feinteA" }[nom] || nom, { combo: s.serie, force: nom === "frappe" && s.tir && s.tir.fort ? 1 : 0.45 + (q || 0) * 0.19, cote: (e.x || 0) / 4 }); if (nom === "recu") { su.volleyRecu = 1; vib(q === 2 ? "ok" : "tic"); } else if (/^(passe|envol|choix|saut)$/.test(nom)) vib("tic"); else if (nom === "frappe") { vib(s.tir && s.tir.fort ? "boum" : "coup"); if (q > 0) son("note", q === 3 ? 73 : s.tir && s.tir.fort ? 82 : 98, 0, 0.16, 0.3, "triangle"); film = !calme && s.tir && !/feinte|molle/.test(s.tir.genre) && s.pour + 3 >= T.but | (T.corde && s.corde + 1 >= T.but) && typeof structuredClone === "function" ? structuredClone(s) : null; }
        else if (nom === "bloc") { vib(q ? "bravo" : "coup"); son("note", q ? 196 : 131, 0, 0.14, 0.2, "square"); } else if (nom === "pour") { if (/smash|blockout/.test(s.quoi)) su.volleyPoint = 1; if (s.quoi === "contre") su.volleyContre = (su.volleyContre || 0) + 1; son("serie", s.serie - 1); vib(q === 3 ? "boum" : q === 2 ? "bravo" : "ok"); } else if (nom === "perdu") vib("rate");
        if (nom === "attaqueA" && T.contre) su.volleyContre = (su.volleyContre || 0) + 0.34;
      }
      // Au service, on annonce le point qui peut tout finir.
      if (s.ph === "servA" && nb !== s.faits.length) { nb = s.faits.length; const b = balle(s); if (s.arme) { annonce = "Super smash armé !"; annonceT = th.tv(); } if (b && !s.or) { annonce = b > 0 ? (T.ecart ? "Balle de set !" : "Balle de match !") : "Dernière chance !"; annonceT = th.tv(); } if (window.PharmacoArcadeSon && (b || s.arme || s.or)) PharmacoArcadeSon.evt(s.or ? "dore" : b ? b > 0 ? "balle" : "derniere" : "arme"); } if (!clos && s.ph !== "res" && balle(s) && th.tv() - coeurT > 1) { coeurT = th.tv(); son("coeur"); }
    }
    // Paliers d'allègement : moins de pixels, ni reflets ni pénombre, joueurs repeints moins souvent. La taille à l'écran ne change pas.
    const FIN = [9, 1.6, 1.25, 1]; function finesse() { const m = Math.min(FIN[E.leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
    if (!opt.fiche) lancer(s); if (opt.onScore) { direct = 0; opt.onScore(0); }
    function finir(fin) {
      if (s.reussi) { th.feter(); vib("bravo"); if (!calme) for (let i = 0; i < 60; i++) confettis.push([h() * W, -h() * 300 + 40, TENUES[i % 8], 90 + h() * 90, h() * 6.3]); } else vib("fin");
      const st = s.stats, detail = [T.corde ? (s.reussi ? "Corde gagnée" : "Corde perdue") + " en " + s.faits.length + " échanges" : (s.reussi ? "Gagné " : "Perdu ") + s.pour + " à " + s.contre + " contre les " + T.E.nom, st.smashs ? pl(st.smashs, "smash gagnant", "smashs gagnants") : "", st.feintes ? pl(st.feintes, "feinte", "feintes") : "", st.contres ? pl(st.contres, "contre", "contres") : "", st.parfaits ? pl(st.parfaits, "enchaînement parfait", "enchaînements parfaits") : "", st.serie > 1 ? "série de " + st.serie : ""].filter(Boolean).join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); CAM = REF; if (!arrete) opt.onFin({ reussi: s.reussi, score: fin, detail, stats: Object.assign({}, st) }); }, 1000);
    }
    // Temps réel : un appareil lent joue à la même vitesse, par petits pas fixes ; sous 40 images par seconde pendant 2 s, le décor s'allège.
    const arret = boucle(() => {
      const t = performance.now(), dt = Math.min(0.5, Math.max(0, (t - avant) / 1000)); avant = t; if (E.leger < 3 && dt < 0.5) { lent = dt > 0.025 ? lent + dt : Math.max(0, lent - dt * 2); if (lent > (E.leger ? 1.2 : 2)) { lent = 0; PALIER = ++E.leger; } } finesse();
      if (!clos) {
        for (let r = dt; r > 0; r -= 1 / 60) { const q = Math.min(r, 1 / 60); commandes(q); pas(s, q); } reagir(); if (opt.onScore) { const v = score(s), e = Math.round(enVue(s)); if (v > direct || e !== vue) { direct = Math.max(direct, v); vue = e; opt.onScore(direct, e); } }
        if (s.fini) { clos = true; lache(); const fin = Math.max(direct, score(s)); if (film && s.reussi && /smash|blockout/.test(s.quoi)) { rejeu = { fin, s: Object.assign({}, s), t: 0 }; E.rejeu = true; film.evt = []; film.mot = null; Object.assign(s, film); s.final = false; th.oublier(); } else finir(fin); }
      } else if (rejeu) {
        // La balle de match, rejouée au ralenti : le même match, repris à l'instant de la frappe.
        rejeu.t += dt; s.acc += dt * 0.32; while (s.acc >= PAS && s.ph !== "servA" && s.ph !== "pause") { s.acc -= PAS; unPas(s); if (s.ph === "res" && s.tp > 0.3) break; } reagir(); if (s.ph === "res" && s.tp > 0.3 || rejeu.t > 3) { const g = rejeu; rejeu = null; E.rejeu = false; Object.assign(s, g.s); s.evt.length = 0; s.mot = null; finir(g.fin); }
      }
      dessiner(Math.min(dt, 0.1) * (rejeu ? 0.4 : 1)); CAM = REF;
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); CAM = REF; };
  }
  PharmacoArcadeNiveaux.volley = {
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "smashs", nom: "Smashs gagnants" }, { cle: "feintes", nom: "Feintes gagnantes" }, { cle: "contres", nom: "Contres gagnants" }, { cle: "parfaits", nom: "Trois temps parfaits" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: Object.assign(COEUR, { proj, sous, objectif, bonhomme, foulee, LIEUX, PEINTS, peindre, squelette, OS, POSES, TIR, poseElan, poseSaut, melPose }),
  };
})();
