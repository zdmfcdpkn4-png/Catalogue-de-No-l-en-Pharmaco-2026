/* La coupe des poches : le volley de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque niveau est un match contre une équipe au style propre, dans un lieu qui change le jeu. Un échange se joue en trois temps, avec un seul
   geste, toucher l'endroit : réception (la chute de la poche), passe (gauche, centre ou droite), smash (le terrain adverse, hors de l'ombre du contre).
   Tout près du filet, le smash devient une feinte ; plus tard viennent le service et le contre (toucher l'attaquant quand il frappe).
   Le cœur (règles, trajectoires, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/volley-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z en profondeur (filet à z = 0, votre camp à z < 0), puis projeté en vraie perspective. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, HW = 4, HD = 8, G0 = 9.8, RAY = 0.34;   // demi-largeur et profondeur d'un camp, pesanteur, rayon de la poche
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Réglages communs. parfait, bon : demi-fenêtres d'une touche (s) ; tot, tard : une touche compte de tot avant à tard après l'instant juste ;
  // rp, rb, rp2 : distance au point de chute d'une réception parfaite, bonne, en plongeon (m) ; vr : vitesse du réceptionneur.
  const REG = {
    parfait: 0.085, bon: 0.18, tot: 0.42, tard: 0.2, rp: 0.5, rb: 1, rp2: 1.45, vr: 4.6, yRec: 0.6, yPas: 2.25, ySm: 3.3, zSm: 1.9, xSm: 2.7,
    Trec: 1.12, Tpas: 1.15, Tsm: [0.76, 0.55, 0.45], bruit: [0.6, 0.32, 0.12], court: 2.9, larg: 0.45, contre: [0.1, 0.24], echMax: 5, fatigue: 0.14,
    cible: 0.95, pts: { chaine: 180, cible: 150, serie: 30, varie: 60, long: 20, ecart: 60, contre: 40 },
  };
  // Les équipes. corps : la forme galénique dessinée ; a, b : couleurs ; def : recul des défenseurs ; le reste corrige la dureté du niveau (tour).
  const EQUIPES = {
    comprimes: { nom: "Comprimés", corps: "comprime", a: "#FFFFFF", b: "#CFC6EA", mot: "ronds, lourds, un peu lents" },
    gelules: { nom: "Gélules", corps: "gelule", a: R, b: "#FFF3DC", mot: "un contreur au filet" },
    pommades: { nom: "Pommades", corps: "tube", a: G, b: "#BFE8D3", mot: "elles glissent des feintes" },
    ampoules: { nom: "Ampoules", corps: "ampoule", a: "#8FC7E8", b: "#5B9BD0", mot: "grandes, et elles cognent" },
    sirops: { nom: "Sirops", corps: "sirop", a: "#A8501E", b: Y, mot: "ils collent à tous les ballons" },
    collyres: { nom: "Collyres", corps: "collyre", a: "#B9A6F0", b: "#FFFFFF", mot: "l'œil vif, la passe éclair" },
    seringues: { nom: "Seringues", corps: "seringue", a: "#E7F1FA", b: O, mot: "service tendu, attaque précise" },
    flacons: { nom: "Flacons", corps: "flacon", a: "#F6E7A8", b: "#C9962B", mot: "champions en titre, contre à deux" },
    granules: { nom: "Granules", corps: "granule", a: P, b: "#FFFFFF", mot: "minuscules et partout à la fois" },
    automates: { nom: "Automates", corps: "automate", a: "#9AA3C7", b: "#5CF0A0", mot: "ils retiennent vos habitudes" },
  };
  // Les matchs. but : points à gagner ; bloc : contreurs adverses (0 à 2) ; contre, service : ce que le joueur peut faire ; duo : deux contre deux ;
  // vent (m de dérive), glisse (appuis qui patinent), filet (hauteur), voile (part du vol où l'anneau de chute reste caché), feinte (part des
  // attaques placées), lect (l'adversaire lit les habitudes) ; Ts, Ta : temps de vol du service et de l'attaque ; vd : jambes des défenseurs ; err : fautes.
  const MATCHS = [
    { titre: "Le gymnase, les Comprimés", court: "les Comprimés", lieu: "gymnase", eq: "comprimes", but: 4, d: 3, bloc: 0, x: { err: 1.1 } },
    { titre: "Le gymnase, les Gélules", court: "les Gélules", lieu: "gymnase", eq: "gelules", but: 5, d: 6.2, bloc: 1, nouveau: "Un contreur : visez hors de son ombre, ou feintez" },
    { titre: "La plage, les Pommades", court: "la plage", lieu: "plage", eq: "pommades", but: 5, d: 7.9, bloc: 1, duo: 1, vent: 1.1, feinte: 0.45, service: 1, nouveau: "Deux contre deux, du vent, et le service à vous" },
    { titre: "Chambre froide, les Ampoules", court: "la chambre froide", lieu: "froid", eq: "ampoules", but: 5, d: 6.3, bloc: 1, glisse: 1, contre: 1, service: 1, feinte: 0.15, nouveau: "À vous de contrer : touchez l'attaquant qui frappe" },
    { titre: "Soleil couchant, les Sirops", court: "le couchant", lieu: "couchant", eq: "sirops", but: 5, d: 8.1, bloc: 0, duo: 1, vent: 0.7, contre: 1, service: 1, feinte: 0.3, x: { vd: 1.12, Ta: 1.12 }, nouveau: "Ils ramassent tout : cherchez la ligne et la feinte" },
    { titre: "Salle de nuit, les Collyres", court: "la salle de nuit", lieu: "nuit", eq: "collyres", but: 5, d: 6.6, bloc: 1, contre: 1, service: 1, voile: 0.4, vite: 1, feinte: 0.25, nouveau: "Lumière noire : l'anneau tarde, suivez l'ombre" },
    { titre: "Le toit, les Seringues", court: "le toit", lieu: "toit", eq: "seringues", but: 5, d: 7.3, bloc: 1, contre: 1, service: 1, vent: 1.7, filet: 2.62, feinte: 0.2, x: { Ts: 0.94 }, nouveau: "Filet plus haut et rafales : lisez la manche à air" },
    { titre: "La finale, les Flacons", court: "la finale", lieu: "arene", eq: "flacons", but: 6, d: 9.5, bloc: 2, contre: 1, service: 1, feinte: 0.3, nouveau: "Contre à deux : il ouvre le court et les coins" },
    { titre: "Plage de nuit, les Granules", court: "la plage de nuit", lieu: "lune", eq: "granules", but: 6, d: 9.7, bloc: 1, duo: 1, vent: 0.9, voile: 0.3, contre: 1, service: 1, feinte: 0.35, x: { vd: 1.06 }, nouveau: "Lune et lampions, défense lancée à toute allure" },
    { titre: "La revanche des Automates", court: "les Automates", lieu: "nuit", eq: "automates", but: 6, d: 10.2, bloc: 2, contre: 1, service: 1, lect: 1, voile: 0.25, feinte: 0.3, nouveau: "Ils retiennent vos coups : variez passes et feintes" },
    { titre: "Quatre degrés, les Ampoules", court: "les quatre degrés", lieu: "froid", eq: "ampoules", but: 6, d: 8.8, bloc: 2, glisse: 1, filet: 2.62, contre: 1, service: 1, feinte: 0.25, x: { Ta: 0.96 }, nouveau: "Sol gelé, filet haut, contre à deux" },
    { titre: "La grande finale des Flacons", court: "la grande finale", lieu: "arene", eq: "flacons", but: 6, d: 14, bloc: 2, contre: 1, service: 1, lect: 1, vite: 1, feinte: 0.35, x: { Ta: 0.94, Da: 1.06, vd: 1.07, err: 0.5 }, nouveau: "Le grand jeu : tout ce qui précède, en même temps" },
  ];
  const SUITE = [5, 6, 8, 7, 10, 9, 11], TOURNEE = [8.9, 9.8, 11, 18, 9.6, 12, 18];   // au-delà des matchs dessinés, la tournée reprend ; dureté de chaque étape, relevée à chaque tour
  // La dureté : valeur au premier niveau, pas par niveau, bornes. Étalonnée par simulation (outils/arcade/volley-etalon.js).
  const DUR = {
    Ts: [1.9, -0.07, 1.1], Ds: [2.6, 0.2, 4.8], Ta: [1.45, -0.08, 0.72], Da: [2.5, 0.24, 5], err: [0.16, -0.02, 0.02], vd: [3.6, 0.28, 6.8], rd: [0.3, -0.015, 0.08],
    vb: [2.6, 0.2, 4.8], rb: [0.42, -0.02, 0.1], fen: [1.08, -0.03, 0.66], precis: [0, 0.09, 0.9],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = MATCHS.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = MATCHS[i], t = Object.assign({ feinte: 0, vent: 0, voile: 0, lect: 0, filet: 2.35 }, m), E = EQUIPES[m.eq];
    const d = n < M ? m.d : TOURNEE[(n - M) % SUITE.length] + Math.floor((n - M) / SUITE.length) * 1.2;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    t.n = n; t.i = i; t.E = E; t.lect = Math.max(t.lect, borne((n - 4) * 0.08, 0, 0.7));
    if (n >= M) { t.titre = "Tournée " + (n - M + 1) + " : " + m.court; delete t.nouveau; if ((n - M) % 3 === 0) t.nouveau = "La tournée reprend, plus relevée : " + m.court; }
    t.objectif = "Battre les " + E.nom + " : premier à " + t.but + " points";
    return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7, joueur = (x, z, v) => ({ x, z, hx: x, hz: z, cx: x, cz: z, vx: 0, vz: 0, v, y: 0, saut: null, pose: "pret", fin: 0, cote: 1 });
  function creer(n, graine) {
    const T = tour(n), s = {
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, acc: 0, ph: "fiche", tp: 0, b: null, vol: null, tap: null, vise: { x: 0, z: 6 }, zone: 0, zoneA: 0,
      pour: 0, contre: 0, serie: 0, ech: 0, qR: -1, qP: -1, qS: -1, sert: -1, vent: 0, or: null, bonus: 0, varie: {}, dernier: null, gene: 0, tipA: false, saute: null, bloque: null,
      hab: [0.33, 0.34, 0.33], habF: 0, msg: "", msgT: -9, msgC: 0, evt: [], fini: false, reussi: false, longs: 0,
      stats: { points: 0, smashs: 0, feintes: 0, contres: 0, parfaits: 0, serie: 0 },
    };
    // Votre camp : R reçoit (c'est vous), P passe, A attaque ; à deux, R attaque aussi. En face, O[0] est au filet.
    s.R = joueur(0, -5.2, REG.vr); s.P = joueur(1.2, -2.2, 5.2); s.A = T.duo ? s.R : joueur(-2.6, -3.4, 5.2); s.nous = T.duo ? [s.R, s.P] : [s.R, s.P, s.A];
    s.O = T.duo ? [joueur(0, 1.6, T.vd + 0.6), joueur(0, 5.4, T.vd)] : [joueur(0, 1.6, T.vd + 0.6), joueur(-2, 5.4, T.vd), joueur(2, 5.4, T.vd)];
    return s;
  }
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c || 0; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; }, geste = (s, p, pose, d) => { p.pose = pose; p.fin = s.t + (d || 0.4); };
  // Une trajectoire : ligne droite vue de dessus, courbée par le vent (w), pesanteur en hauteur.
  function voler(s, a, b, T, type, w) { s.vol = { a, b, T, t: 0, type, w: w || 0, vy: (b[1] - a[1] + G0 * T * T / 2) / T }; s.tap = null; s.b = a.slice(); }
  const ou = (v, t) => { const u = t / v.T; return [mel(v.a[0], v.b[0], u) + v.w * (u * u - u), v.a[1] + v.vy * t - G0 * t * t / 2, mel(v.a[2], v.b[2], u)]; };
  // Où la poche semble devoir tomber, à cet instant : sa tangente prolongée. Avec du vent, l'estimation glisse jusqu'au vrai point.
  const chuteVue = v => { const u = borne(v.t / v.T, 0, 1); return { x: v.b[0] - v.w * (1 - u) * (1 - u), z: v.b[2] }; };
  // Le temps de vol le plus court qui passe encore le filet.
  function degager(s, a, b, T, marge) { for (; T < 2.2; T += 0.02) { const u = -a[2] / (b[2] - a[2]), t = u * T, vy = (b[1] - a[1] + G0 * T * T / 2) / T; if (a[1] + vy * t - G0 * t * t / 2 > s.T.filet + (marge || 0.2)) break; } return T; }
  const qualite = (s, dt, large) => { const e = Math.abs(dt), f = s.T.fen * (large || 1); return e <= REG.parfait * f ? 2 : e <= REG.bon * f ? 1 : 0; };
  // Un point de chute dans votre camp, à la distance D du réceptionneur.
  function chezVous(s, D, zmin) {
    let m = null, e = 9; for (let i = 0; i < 40; i++) { const a = alea(s) * 6.283, x = borne(s.R.x + D * Math.cos(a), -HW + 0.45, HW - 0.45), z = borne(s.R.z + D * Math.sin(a), -HD + 0.5, -(zmin || 2.4)), d = Math.abs(Math.hypot(x - s.R.x, z - s.R.z) - D); if (d < e) { e = d; m = [x, REG.yRec, z]; } if (e < 0.15) break; }
    return m;
  }
  const maison = s => { for (const p of s.nous) { p.cx = p.hx; p.cz = p.hz; } for (const p of s.O) { p.cx = p.hx; p.cz = p.hz; } };
  function engager(s) {
    s.ech = 0; s.qR = s.qP = s.qS = -1; s.gene = 0; s.vol = null; s.tap = null; s.bloque = null; s.saute = null; s.dernier = null; maison(s);
    s.vent = s.T.vent ? (alea(s) < 0.5 ? -1 : 1) * s.T.vent * (0.45 + 0.55 * alea(s)) : 0;
    // La cible dorée du point : au fond, dans un angle, ou courte derrière le filet.
    const L = [[-2.9, 6.6], [2.9, 6.6], [-2.7, 2], [2.7, 2], [0, 7], [-3, 4.4], [3, 4.4]], c = L[Math.floor(alea(s) * L.length)]; s.or = { x: c[0], z: c[1], r: REG.cible };
    if (s.sert > 0 && s.T.service) { const p = s.R; p.x = p.cx = 1.4; p.z = p.cz = -HD - 0.15; p.vx = p.vz = 0; phase(s, "prepN"); }
    else { const p = s.O[s.O.length - 1]; p.cx = 1.6; p.cz = HD + 0.7; s.serveur = p; phase(s, "servA"); }
  }
  /* --- Vos touches --- */
  // Le doigt guide le réceptionneur dès qu'aucune touche n'est attendue.
  const guidable = s => /servA|recoit|attaque|recA|passA/.test(s.ph);
  function guider(s, x, z) { if (!guidable(s)) return false; s.R.cx = borne(x, -HW - 1.2, HW + 1.2); s.R.cz = borne(z, -HD - 1.2, -0.7); s.R.guide = 1; return true; }
  const attend = s => s.ph === "passe" || s.ph === "smash" || s.ph === "servN" || (s.ph === "passA" && s.T.contre) ? s.vol.T - s.vol.t : null;   // temps avant l'instant juste
  // Une touche. c : { x, z } visé chez l'adversaire, zone -1, 0 ou 1 pour la passe ; haut : touche au-dessus du filet (contre).
  function toucher(s, c) {
    const r = attend(s); if (r === null || s.tap) return false;
    // Trop tôt : la touche ne compte pas, mais la zone de passe choisie reste retenue à l'affichage.
    if (r > REG.tot) { if (s.ph === "passe" && c.zone !== undefined) { s.zone = c.zone; s.choisi = 1; } if (s.ph !== "passA") dire(s, "Attendez l'anneau fermé", 0); return false; }
    if (s.ph === "passA") { if (c.haut === false || s.saute) return false; s.saute = { dt: -r }; const p = s.T.duo ? s.P : s.A; p.x = mel(p.x, s.zoneA * REG.xSm, 0.6); p.saut = { t: s.t, h: 0.75, d: 0.62 }; geste(s, p, "contre", 0.6); ev(s, "saut", p.x, 0, p.z); return true; }
    if (s.ph === "passe" && c.zone !== undefined) s.zone = c.zone; else if (s.ph !== "passe") viser(s, c.x, c.z);
    s.tap = { dt: -r }; return true;
  }
  function viser(s, x, z) { s.vise.x = borne(x, -HW + 0.25, HW - 0.25); s.vise.z = borne(z, 1.1, HD - 0.3); }
  function recevoir(s) {
    const v = s.vol, r = s.R, d = Math.hypot(r.x - v.b[0], r.z - v.b[2]), hors = Math.abs(v.b[0]) > HW || v.b[2] < -HD;
    if (hors && d > 0.9) return tomber(s, 1, "Dehors ! Bien laissé", "dehors");
    if (d > REG.rp2) return tomber(s, -1, v.type === "service" ? "Service gagnant…" : v.type === "feinte" ? "La feinte est tombée…" : v.type === "soutien" ? "Contré…" : "Poche au sol…");
    const q = s.qR = d <= REG.rp ? 2 : d <= REG.rb ? 1 : 0; s.qP = s.qS = -1;
    if (q) geste(s, r, "manchette", 0.45); else { r.cote = v.b[0] < r.x ? -1 : 1; geste(s, r, "plonge", 0.8); }
    dire(s, q === 2 ? "Réception parfaite" : q ? "Bonne réception" : "Sauvée en plongeon", q); ev(s, "recu", v.b[0], REG.yRec, v.b[2], q);
    const e = [1.1, 0.5, 0.12][q], b = [borne(0.5 + gauss(s) * e, -2.4, 2.4), REG.yPas, borne(-2.5 + gauss(s) * e * 0.6, -3.8, -1.7)];
    s.choisi = 0; voler(s, s.b.slice(), b, REG.Trec, "reception"); s.P.cx = b[0]; s.P.cz = b[2] - 0.1; s.zone = 0;
    if (!s.T.duo) { s.A.cx = -1.2; s.A.cz = -4.4; } r.cx = s.T.duo ? r.x * 0.5 : 0; r.cz = -4.6; r.guide = 0;
    // En face, le contreur penche d'un côté, au hasard ou selon vos habitudes ; les défenseurs s'étagent.
    const h = s.hab, fav = h[0] > h[2] && h[0] > h[1] ? -1 : h[2] > h[1] ? 1 : 0, lu = alea(s) < s.T.lect, c = s.O[0];
    if (s.T.bloc) { c.cx = lu ? fav * 1.5 : (alea(s) < 0.5 ? -1 : 1) * mel(1.9, 0.5, s.T.precis); c.cz = 0.55; } else { c.cx = s.T.duo ? -1.9 : 0; c.cz = s.T.duo ? 5 : 3.4; }
    const recul = lu ? -s.habF * 2.4 : 0; if (s.T.duo && !s.T.bloc) { s.O[1].cx = 1.9; s.O[1].cz = 5 + recul; } else for (let i = 1; i < s.O.length; i++) { const p = s.O[i]; p.cx = p.hx + (alea(s) - 0.5) * 1.6; p.cz = 5.3 + (alea(s) - 0.5) * 1.8 + recul; }
    phase(s, "passe");
  }
  function passer(s) {
    let q = s.tap ? qualite(s, s.tap.dt) : 0; if (s.qR === 0) q = Math.min(q, 1); s.qP = q; const z = s.tap ? s.zone : s.zone = 0, p = s.P, x = z * REG.xSm, vite = q === 2 ? 0.96 : 1;
    geste(s, p, "passe", 0.4); dire(s, s.tap ? ["Passe molle", "Bonne passe", "Passe parfaite"][q] : "Passe au jugé", s.tap ? q : 0); ev(s, "passe", s.b[0], s.b[1], s.b[2], q);
    const e = [0.45, 0.2, 0.05][q], b = [borne(x + gauss(s) * e, -3.3, 3.3), REG.ySm, -REG.zSm - (q ? 0 : 0.5)];
    voler(s, s.b.slice(), b, REG.Tpas * vite, "passe"); const a = s.A; a.v = 6; a.cx = b[0] - 0.12; a.cz = b[2] - 0.35; a.saut = { t: s.t + s.vol.T - 0.36, h: 0.95, d: 0.76 };
    for (let i = 0; i < 3; i++) s.hab[i] = s.hab[i] * 0.65 + (i === z + 1 ? 0.35 : 0);
    // Le contre se déplace vers l'attaque ; à deux, un défenseur monte le rejoindre et découvre le fond.
    if (s.T.bloc) {
      const ec = (alea(s) < 0.5 ? -1 : 1) * 0.42; s.bloque = { t: s.t + s.T.rb + (q === 2 ? 0.12 : 0), x: b[0] * 0.98 + ec, L: [s.O[0]] };
      if (s.T.bloc > 1 && s.O.length > 2) { const i = b[0] < 0 ? 1 : 2, k = s.O[i], o = s.O[3 - i]; s.bloque.L.push(k); s.bloque.x2 = s.bloque.x + (b[0] < 0 ? 0.82 : -0.82); o.cx = (b[0] < 0 ? 1 : -1) * 0.4; o.cz = 5.6; }
    }
    if (!s.vise.main) { s.vise.x = 0; s.vise.z = 6; } phase(s, "smash");
  }
  // Le contre adverse couvre-t-il le passage de la poche au filet, à la largeur x ?
  const couvert = (s, x) => !!s.bloque && s.bloque.L.some(p => p.z < 1 && Math.abs(p.x - x) < REG.larg);
  function frapper(s) {
    const tape = !!s.tap; let q = tape ? qualite(s, s.tap.dt) : 0; if (s.qP === 0) q = Math.min(q, 1); s.qS = tape ? q : -1;
    const a = s.b.slice(), chaine = tape && s.qR === 2 && s.qP === 2 && q === 2, e = tape ? REG.bruit[q] : 0.5, tip = tape && s.vise.z < REG.court; let tx = tape ? s.vise.x : gauss(s), tz = tape ? s.vise.z : 5;
    if (tip) tz = Math.min(tz, 2.2); const b = [tx + gauss(s) * e, REG.yRec, tz + gauss(s) * e * (tip ? 0.5 : 0.9)]; b[2] = Math.max(0.8, b[2]);
    let T = !tape ? 1.35 : tip ? 0.98 - q * 0.05 : REG.Tsm[q] * (chaine ? 0.86 : 1); T = degager(s, a, b, T, tip ? 0.75 : 0.16); b[0] += s.vent * T * T * 0.35;
    geste(s, s.A, tape && !tip ? "frappe" : "place", 0.4); s.habF = s.habF * 0.6 + (tip ? 0.4 : 0);
    const type = !tape ? "rendu" : tip ? "feinte" : "smash", xn = mel(a[0], b[0], -a[2] / (b[2] - a[2]));
    s.dernier = { type, chaine, q, or: s.or && Math.hypot(b[0] - s.or.x, b[2] - s.or.z) < s.or.r }; if (chaine) s.stats.parfaits++;
    ev(s, type, a[0], a[1], a[2], chaine ? 3 : q); voler(s, a, b, T, type, s.vent * T * T * 0.35);
    for (const p of s.bloque ? s.bloque.L : []) if (p.z < 1.2) { p.saut = { t: s.t - 0.2, h: 0.75, d: 0.6 }; geste(s, p, "contre", 0.5); }
    if (type === "smash" && s.ech < REG.echMax && couvert(s, xn)) { s.vol.stop = -a[2] / (b[2] - a[2]) * T; s.vol.dehors = q === 2 && alea(s) < (chaine ? 0.7 : 0.3); }
    if (chaine) dire(s, "Trois temps parfaits !", 3); else dire(s, !tape ? "Poche rendue" : tip ? "Feinte" : ["Smash mou", "Smash", "Smash parfait"][q], q);
    defendre(s); replier(s); phase(s, "attaque");
  }
  const replier = s => { const r = s.R; r.guide = 0; r.cx = 0; r.cz = -5.2; r.v = REG.vr; if (!s.T.duo) { s.A.cx = -1.4; s.A.cz = -1.1; s.A.v = 5.2; } else { s.P.cx = 0; s.P.cz = -1.1; } if (!s.T.duo) { s.P.cx = 1.6; s.P.cz = -2.6; } };
  // La défense adverse : le mieux placé court au point de chute. Marge positive : il l'a. L'adversaire fatigue à chaque échange : pas d'échange sans fin.
  function defendre(s) {
    const v = s.vol, L = s.O.filter(p => !(s.bloque && s.bloque.L.includes(p) && p.z < 1.2) || v.type === "rendu" || v.type === "service"); let best = null, m = -9; const forme = gauss(s) * 0.75;
    const rd = s.T.rd * (v.type === "feinte" ? 1.25 : 1), f = Math.max(0.35, 1 - REG.fatigue * s.ech) * (s.dernier && s.dernier.chaine && v.type === "smash" ? 0.6 : 1);
    for (const p of L) { const g = 0.55 + p.v * Math.max(0, v.T - rd) * f - Math.hypot(p.x - v.b[0], p.z - v.b[2]) ; if (g > m) { m = g; best = p; } }
    m += forme; if (s.ech >= REG.echMax) m = Math.min(m, -0.1); v.def = best; v.marge = m; if (best) { best.cx = v.b[0]; best.cz = v.b[2] + 0.25; }
  }
  function arriver(s) {
    const v = s.vol, hors = Math.abs(v.b[0]) > HW + 0.1 || v.b[2] > HD + 0.1, p = v.def;
    if (hors) { if (p) geste(s, p, "pret"); return tomber(s, -1, v.type === "service" ? "Service dehors…" : "Dehors…"); }
    if (!p || v.marge <= 0) { if (p) { p.cote = v.b[0] < p.x ? -1 : 1; geste(s, p, "plonge", 0.9); } const t = v.type; return tomber(s, 1, t === "service" ? "Service gagnant !" : t === "feinte" ? "Feinte gagnante !" : t === "smash" ? "Smash gagnant !" : "Poche livrée !", t === "service" ? "ace" : t); }
    // Défendue : leur relance, plus ou moins gênée.
    s.gene = borne(1 - v.marge / 1.4, 0, 1); geste(s, p, v.marge < 0.35 ? "plonge" : "manchette", 0.5); p.cote = v.b[0] < p.x ? -1 : 1; ev(s, "defendu", v.b[0], REG.yRec, v.b[2]); if (v.type !== "rendu") dire(s, v.marge < 0.35 ? "Défendue de justesse" : "Défendue", 0);
    s.ech++; const autres = s.O.filter(q => q !== p), S = autres.sort((q, r) => q.z - r.z)[0], b = [gauss(s) * 0.5, REG.yPas, 2.3 + alea(s) * 0.4]; s.passA = S; s.attA = s.T.duo ? p : s.O.find(q => q !== p && q !== S);
    voler(s, s.b.slice(), b, s.T.vite ? 0.85 : 0.95, "recA"); S.cx = b[0]; S.cz = b[2]; s.bloque = null; s.saute = null; phase(s, "recA");
  }
  function passerA(s) {
    s.zoneA = Math.floor(alea(s) * 3) - 1; s.tipA = alea(s) < s.T.feinte; geste(s, s.passA, "passe", 0.4); ev(s, "passeA", s.b[0], s.b[1], s.b[2]);
    const b = [s.zoneA * REG.xSm, REG.ySm, REG.zSm], a = s.attA; voler(s, s.b.slice(), b, s.T.vite ? 0.95 : 1.08, "passA"); a.v = 6; a.cx = b[0]; a.cz = b[2] + 0.35; a.saut = { t: s.t + s.vol.T - 0.36, h: 0.95, d: 0.76 };
    // Vos équipiers se placent au filet, face à l'attaquant.
    const c = s.T.duo ? s.P : s.A; c.cx = b[0]; c.cz = -0.55; phase(s, "passA");
  }
  function attaquerA(s) {
    const a = s.b.slice(), h = s.saute, T = s.T; s.attA.v = T.vd; geste(s, s.attA, s.tipA ? "place" : "frappe", 0.4); const faute = alea(s) < T.err * (1 + s.gene * 0.8);
    for (const p of s.O) { p.cx = p.hx; p.cz = p.hz; }
    const e = h ? Math.abs(h.dt) : 9;
    if (h && !s.tipA && e <= REG.contre[0] * T.fen) { s.stats.contres++; ev(s, "bloc", a[0], 3, 0, 2); voler(s, [a[0], 3, 0], [a[0] + gauss(s) * 0.8, 0.2, 1.8 + alea(s)], 0.42, "contre"); s.dernier = { type: "contre", q: 2 }; s.fait = [1, "Contre gagnant !", "contre"]; return phase(s, "chute"); }
    let mou = 1; if (h && !s.tipA && e <= REG.contre[1] * T.fen) { mou = 1.5; ev(s, "bloc", a[0], 3, 0, 1); }
    let b, type = "attaque", Tv = T.Ta * (1 + 0.25 * s.gene) * mou * Math.pow(0.97, s.ech - 1);
    if (faute && mou === 1) { b = alea(s) < 0.5 ? [(alea(s) < 0.5 ? -1 : 1) * (HW + 0.6 + alea(s) * 0.6), REG.yRec, -3 - alea(s) * 4] : [(alea(s) - 0.5) * 6, REG.yRec, -HD - 0.6 - alea(s) * 0.5]; type = "faute"; }
    else if (s.tipA) { b = [borne(a[0] + gauss(s) * 0.9, -3.2, 3.2), REG.yRec, -1.9 - alea(s) * 0.7]; type = "feinte"; Tv = 1.12 * (1 + (T.Ta - 0.86) * 0.35); }
    else b = chezVous(s, T.Da * (0.35 + 0.85 * alea(s)) * (mou > 1 ? 0.6 : 1), 3);
    Tv = degager(s, a, b, Tv, type === "feinte" ? 0.7 : 0.16); ev(s, "attaqueA", a[0], a[1], a[2], type === "feinte" ? 0 : 2); if (mou > 1) dire(s, "Contre touché : la poche est freinée", 1);
    voler(s, a, b, Tv, type, s.vent * Tv * Tv * 0.35); const c = T.duo ? s.P : s.A; c.cx = c.hx; c.cz = c.hz; phase(s, "recoit");
  }
  function serviceA(s) { const p = s.serveur, a = [p.x, 2.4, p.z - 0.3], b = chezVous(s, s.T.Ds * (0.35 + 0.85 * alea(s)), 3.2), T = degager(s, a, b, s.T.Ts, 0.3); geste(s, p, "frappe", 0.4); p.cx = p.hx; p.cz = p.hz; ev(s, "service", a[0], a[1], a[2], 0); voler(s, a, b, T, "service", s.vent * T * T * 0.35); phase(s, "recoit"); }
  function servir(s) {
    const tape = !!s.tap, q = tape ? qualite(s, s.tap.dt) : 0, a = s.b.slice(), e = tape ? REG.bruit[q] : 0.5, b = [(tape ? s.vise.x : 0) + gauss(s) * e, REG.yRec, Math.max(2.6, (tape ? s.vise.z : 5) + gauss(s) * e)];
    let T = degager(s, a, b, [1.75, 1.4, 1.15][q], 0.25); b[0] += s.vent * T * T * 0.35; s.dernier = { type: "service", q, or: s.or && Math.hypot(b[0] - s.or.x, b[2] - s.or.z) < s.or.r };
    geste(s, s.R, "frappe", 0.4); ev(s, "service", a[0], a[1], a[2], q); voler(s, a, b, T, "service", s.vent * T * T * 0.35); dire(s, tape ? ["Service flottant", "Bon service", "Service parfait"][q] : "Service au jugé", q); s.bloque = null; defendre(s); replier(s); phase(s, "attaque");
  }
  // Le contre adverse renvoie la poche dans vos pieds (à sauver), ou elle ressort de leurs mains.
  function contrer(s) {
    const v = s.vol, p = s.b.slice(); if (v.dehors) { voler(s, p, [p[0] + (p[0] < 0 ? -1 : 1) * 3.2, 0.3, 2.5], 0.7, "touche"); ev(s, "bloc", p[0], p[1], 0, 1); s.fait = [1, "Touché par le contre, dehors !", "smash"]; return phase(s, "chute"); }
    ev(s, "bloc", p[0], p[1], 0, 0); dire(s, "Contré ! Soutenez", 0); s.ech++; const b = [borne(p[0] + gauss(s) * 0.9, -3, 3), REG.yRec, -2.7 - alea(s) * 1.1]; s.bloque = null; voler(s, p, b, mel(1.2, 1, borne(s.n / 10, 0, 1)), "soutien"); s.R.guide = 0; phase(s, "recoit");
  }
  // La poche touche le sol : le point est décidé à l'impact.
  function tomber(s, camp, mot, quoi) { const v = s.vol, vx = (v.b[0] - v.a[0]) / v.T, vz = (v.b[2] - v.a[2]) / v.T, p = s.b.slice(); voler(s, p, [p[0] + vx * 0.08, 0.2, p[2] + vz * 0.08], 0.09, "sol"); s.fait = [camp, mot, quoi || ""]; phase(s, "chute"); }
  function marquer(s) {
    const [camp, mot, quoi] = s.fait, D = s.dernier || {}, P0 = REG.pts, mots = []; s.vol = null; s.gagnant = camp; ev(s, camp > 0 ? "pour" : "perdu", s.b[0], 0, s.b[2], D.chaine ? 1 : 0);
    if (camp > 0) {
      s.pour++; s.serie++; s.stats.points++; s.stats.serie = Math.max(s.stats.serie, s.serie); let b = 0; const actif = /smash|feinte|contre|ace|rendu/.test(quoi);
      if (quoi === "smash") s.stats.smashs++; if (quoi === "feinte") s.stats.feintes++;
      if (actif && D.chaine) { b += P0.chaine; mots.push("trois temps parfaits"); } if (actif && D.or && quoi !== "contre") { b += P0.cible; mots.push("cible dorée"); ev(s, "or", s.or.x, 0, s.or.z); }
      if (quoi === "contre") b += P0.contre; if (/smash|feinte|contre|ace/.test(quoi) && !s.varie[quoi]) { s.varie[quoi] = 1; if (Object.keys(s.varie).length > 1) { b += P0.varie; mots.push("coup varié"); } }
      if (s.serie > 1) { b += P0.serie * Math.min(4, s.serie - 1); mots.push("série de " + s.serie); } if (s.ech > 1) { b += P0.long * Math.min(4, s.ech); s.longs++; mots.push("long échange"); }
      s.bonus += b; s.gain = b ? "+" + Math.round(b * coef(s.n) / 10) * 10 + " : " + mots.slice(0, 2).join(", ") : "";
    } else { s.contre++; s.serie = 0; s.gain = ""; }
    s.sert = camp; dire(s, mot, camp > 0 ? 3 : -1); for (const p of s.nous) geste(s, p, camp > 0 ? "joie" : "triste", 1.1); for (const p of s.O) if (s.t > p.fin) geste(s, p, camp > 0 ? "triste" : "joie", 1.1);
    if (s.pour >= s.T.but) { s.reussi = true; s.bonus += P0.ecart * (s.T.but - s.contre) * 5 / s.T.but; } phase(s, "point");
  }
  const coef = n => 1 + n / 2;
  const score = s => Math.round(Math.min(3000, 1000 * s.pour / s.T.but + s.bonus * 5 / s.T.but) * coef(s.n) / 10) * 10;
  function bouger(s, p, dt) {
    const dx = p.cx - p.x, dz = p.cz - p.z, d = Math.hypot(dx, dz), a = p === s.R && s.T.glisse ? 13 : 60, v = Math.min(p.v, d * (s.T.glisse && p === s.R ? 4.2 : 9)), wx = d ? dx / d * v : 0, wz = d ? dz / d * v : 0;
    const ax = wx - p.vx, az = wz - p.vz, n = Math.hypot(ax, az), k = n > a * dt ? a * dt / n : 1; p.vx += ax * k; p.vz += az * k; if (p.pose !== "plonge") { p.x += p.vx * dt; p.z += p.vz * dt; }
    if (p.saut) { const u = (s.t - p.saut.t) / p.saut.d; p.y = u > 0 && u < 1 ? 4 * p.saut.h * u * (1 - u) : 0; if (u >= 1) p.saut = null; } else p.y = 0; if (s.t > p.fin) p.pose = "pret";
  }
  function unPas(s) {
    const dt = PAS; if (s.ph === "fiche" || s.fini) return; s.t += dt; s.tp += dt; const v = s.vol;
    for (const p of s.nous) bouger(s, p, dt); for (const p of s.O) bouger(s, p, dt);
    // Le contre glisse vers l'attaque après son temps de lecture.
    if (s.bloque && s.ph === "smash" && s.t > s.bloque.t) s.bloque.L.forEach((p, i) => { p.v = s.T.vb + (i ? 0.8 : 0); p.cx = i ? s.bloque.x2 : s.bloque.x; p.cz = 0.5; }); else if (s.ph === "attaque" || s.ph === "recA") for (const p of s.O) if (p !== s.attA) p.v = s.T.vd + (p === s.O[0] ? 0.6 : 0);
    if (v) { v.t += dt; s.b = ou(v, v.t); }
    const pret = v && v.t >= v.T, tarde = v && v.t >= v.T + REG.tard;
    switch (s.ph) {
      case "pause": if (s.tp > 0.7) engager(s); break;
      case "servA": { const p = s.serveur; s.b = [p.x, 1.2 + (s.tp > 0.75 ? Math.min(1.3, (s.tp - 0.75) * 4.2) : 0), p.z - 0.35]; p.pose = s.tp > 0.75 ? "arme" : "tient"; p.fin = s.t + 0.1; if (s.tp > 0.98) serviceA(s); break; }
      case "prepN": { const p = s.R; s.b = [p.x, 1.2, p.z + 0.35]; p.pose = "tient"; p.fin = s.t + 0.1; if (s.tp > 0.55) { voler(s, s.b.slice(), [p.x + 0.1, 2.5, p.z + 0.4], 1.05, "lance"); geste(s, p, "arme", 1.3); if (!s.vise.main) { s.vise.x = 0; s.vise.z = 6; } phase(s, "servN"); } break; }
      case "servN": if (pret && s.tap || tarde) servir(s); break;
      case "recoit": if (pret) recevoir(s); break;
      case "passe": if (pret && s.tap || tarde) passer(s); break;
      case "smash": if (v.t > v.T - 0.3 && s.A.pose !== "arme") geste(s, s.A, "arme", 0.6); if (pret && s.tap || tarde) frapper(s); break;
      case "attaque": if (v.stop && v.t >= v.stop) contrer(s); else if (pret) arriver(s); break;
      case "recA": if (pret) passerA(s); break;
      case "passA": if (v.t > v.T - 0.3 && s.attA.pose !== "arme") geste(s, s.attA, "arme", 0.6); if (pret) attaquerA(s); break;
      case "chute": if (pret) marquer(s); break;
      case "point": if (s.tp > (s.reussi || s.contre >= s.T.but ? 1 : 1.1)) { if (s.reussi || s.contre >= s.T.but) s.fini = true; else engager(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "pause"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { creer, pas, lancer, tour, score, toucher, guider, viser, attend, chuteVue, couvert, guidable, TOURNEE, REG, DUR, MATCHS, EQUIPES };

  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra, derrière votre ligne de fond et au-dessus : PHI la penche, HC est sa hauteur (m), CZ sa place en profondeur.
  const F = 452, PHI = 0.6, HC = 11.4, CZ = -13.53, CY = 298, SI = Math.sin(PHI), CO = Math.cos(PHI), HZ = 158;   // HZ : horizon peint des lieux de plein air
  const proj = (x, y, z) => { const dz = z - CZ, dy = y - HC, p = dz * CO - dy * SI, k = F / p; return [180 + x * k, CY - (dz * SI + dy * CO) * k, k]; };
  // Un point de l'écran vers le sol.
  const sol = (px, py) => { const r = (CY - py) / F, dz = HC * (CO + r * SI) / Math.max(0.05, SI - r * CO), k = F / (dz * CO + HC * SI); return { x: (px - 180) / k, z: dz + CZ }; };
  const YFIL = proj(0, 0, 0)[1];
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tracer = (g, L) => { g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.closePath(); };
  const plan = (g, L, coul) => { tracer(g, L); g.fillStyle = coul; g.fill(); };
  const deg = (g, x0, y0, x1, y1, L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
  const halo = (g, x, y, r, coul, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(0.4, "rgba(" + coul + "," + a * 0.38 + ")"); d.addColorStop(1, "rgba(" + coul + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // Les lieux. sol, jeu, lignes : couleurs ; ombre : longueur de l'ombre portée par mètre de hauteur (x, z) ; brille : reflet du sol ; grain : ce que le sol soulève.
  const LIEUX = {
    gymnase: { sol: ["#B98A4E", "#E6BD7E"], jeu: ["#D98F4A", "#F2B871"], lignes: "#FFFBF2", ombre: [0.55, -0.35], brille: 0.2, grain: "255,240,205", lum: "255,238,190", voile: 0.1 },
    plage: { sable: 1, sol: ["#E9C98C", "#FBE7BC"], jeu: ["#F0D49C", "#FFF0CD"], lignes: "#3A6FD8", ombre: [-0.45, -0.3], brille: 0, grain: "246,220,160", lum: "255,255,225", voile: 0 },
    froid: { sol: ["#9CC4DD", "#D9EEF9"], jeu: ["#7FB4D6", "#BFE2F4"], lignes: "#FFFFFF", ombre: [0.1, -0.2], brille: 0.42, grain: "255,255,255", lum: "220,244,255", voile: 0.05 },
    couchant: { sable: 1, sol: ["#A8604E", "#E9A06A"], jeu: ["#B96C52", "#F2B077"], lignes: "#FFF0D0", ombre: [0.28, -1.5], brille: 0, grain: "255,190,120", lum: "255,180,90", voile: 0.14 },
    nuit: { sol: ["#0B0630", "#170B52"], jeu: ["#120A44", "#27136E"], lignes: "#4CF3E0", ombre: [0, -0.2], brille: 0.4, grain: "120,255,235", lum: "150,90,255", voile: 0.1, neon: 1 },
    toit: { sol: ["#7C86A6", "#A9B1C9"], jeu: ["#3F7E8C", "#64A7AE"], lignes: "#FFFBF2", ombre: [-0.9, -0.5], brille: 0.08, grain: "225,230,245", lum: "255,226,190", voile: 0.06 },
    arene: { sol: ["#2A1670", "#4B2FA6"], jeu: ["#D9702F", "#F49A54"], lignes: "#FFFFFF", ombre: [0, -0.15], brille: 0.34, grain: "255,236,170", lum: "255,240,200", voile: 0.12 },
    lune: { sable: 1, sol: ["#3A3F78", "#5F68A6"], jeu: ["#464C8A", "#7781BE"], lignes: "#FFE9A8", ombre: [-0.5, -0.9], brille: 0, grain: "180,190,240", lum: "200,215,255", voile: 0.12 },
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
  function terrain(g, L, h) {
    const z1 = L.sable ? 14 : 12, y1 = proj(0, 0, z1)[1];
    g.fillStyle = deg(g, 0, y1, 0, H, [L.sol[0], L.sol[1]]); g.fillRect(0, y1, W, H - y1);
    if (L.sable) { for (let i = 0; i < 1500; i++) { const y = y1 + Math.pow(h(), 1.4) * (H - y1), k = 0.5 + (y - y1) / (H - y1) * 1.2; g.fillStyle = h() < 0.5 ? "rgba(90,50,40,.13)" : "rgba(255,255,255,.2)"; g.fillRect(h() * W, y, k * 1.6, k * 0.8); } }
    else if (L === LIEUX.gymnase || L === LIEUX.arene) for (let x = -12; x < 12; x += 0.5) { plan(g, [[x, 0, -11], [x + 0.5, 0, -11], [x + 0.5, 0, 12], [x, 0, 12]], h() < 0.5 ? "rgba(70,30,10," + 0.05 * h() + ")" : "rgba(255,255,255," + 0.07 * h() + ")"); }
    const yA = proj(0, 0, HD)[1], yB = proj(0, 0, -HD)[1]; plan(g, [[-HW, 0, -HD], [HW, 0, -HD], [HW, 0, HD], [-HW, 0, HD]], deg(g, 0, yA, 0, yB, [L.jeu[0], L.jeu[1]]));
    g.save(); tracer(g, [[-HW, 0, -HD], [HW, 0, -HD], [HW, 0, HD], [-HW, 0, HD]]); g.clip();
    if (L.sable) { for (let i = 0; i < 260; i++) { const p = proj((h() - 0.5) * 8, 0, (h() - 0.5) * 16), r = p[2] * (0.06 + h() * 0.1); g.fillStyle = "rgba(90,45,40,.13)"; g.beginPath(); g.ellipse(p[0], p[1], r, r * 0.5, h(), 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(p[0], p[1] + r * 0.5, r, r * 0.3, 0, 0, 6.3); g.fill(); } }
    else if (L === LIEUX.froid) { g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 0.7; for (let i = 0; i < 26; i++) { let x = (h() - 0.5) * 8, z = (h() - 0.5) * 16; g.beginPath(); for (let j = 0; j < 5; j++) { const p = proj(x, 0, z); g[j ? "lineTo" : "moveTo"](p[0], p[1]); x += (h() - 0.5) * 1.4; z += (h() - 0.5) * 1.4; } g.stroke(); } }
    else if (L.neon) { g.strokeStyle = "rgba(150,90,255,.28)"; g.lineWidth = 0.8; g.beginPath(); for (let x = -4; x <= 4; x++) { const a = proj(x, 0, -HD), b = proj(x, 0, HD); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } for (let z = -8; z <= 8; z++) { const a = proj(-4, 0, z), b = proj(4, 0, z); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke(); }
    else for (let x = -HW; x < HW; x += 0.5) plan(g, [[x, 0, -HD], [x + 0.5, 0, -HD], [x + 0.5, 0, HD], [x, 0, HD]], h() < 0.5 ? "rgba(70,20,0," + 0.07 * h() + ")" : "rgba(255,255,255," + 0.09 * h() + ")");
    g.restore();
    const lg = (a, b, c, d) => plan(g, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], L.lignes), e = 0.055; g.save(); if (L.neon || L === LIEUX.lune) { g.shadowColor = L.lignes; g.shadowBlur = 12; }
    lg(-HW - e, -HW + e, -HD, HD); lg(HW - e, HW + e, -HD, HD); lg(-HW, HW, -HD - e, -HD + e); lg(-HW, HW, HD - e * 1.4, HD + e * 1.4); if (!L.sable) { g.globalAlpha = 0.85; lg(-HW, HW, -3 - e, -3 + e); lg(-HW, HW, 3 - e * 1.4, 3 + e * 1.4); lg(-HW, HW, -e, e); } g.restore();
  }
  const mot = (g, t, x, y, px, coul, inc) => { g.save(); g.translate(x, y); if (inc) g.rotate(inc); texte(g, t, 0, 0, px, coul); g.restore(); };
  // Une salle : mur du fond, murs de côté, plinthes.
  function murs(g, a, b, c, x0) { const X = x0 || 8, z = 12; plan(g, [[-X, 0, z], [X, 0, z], [X, 10, z], [-X, 10, z]], deg(g, 0, 40, 0, proj(0, 0, z)[1], a)); for (const s of [-1, 1]) { const p = proj(s * X, 0, z), q = proj(s * X, 0, -2); plan(g, [[s * X, 0, z], [s * X, 0, -4], [s * X, 12, -4], [s * X, 12, z]], deg(g, p[0], 0, q[0], 0, b)); if (c) plan(g, [[s * X, 0, z], [s * X, 0, -4], [s * X, 0.5, -4], [s * X, 0.5, z]], c); } if (c) plan(g, [[-X, 0, z], [X, 0, z], [X, 0.5, z], [-X, 0.5, z]], c); }
  const DECORS = {
    // Le gymnase : verrières au soleil, espaliers, panier replié, banc des remplaçants.
    gymnase(g, h, F2) {
      murs(g, ["#6D4AA8", "#C9A6D6", "#F0D9C4"], ["#D9BFA6", "#A989A0"], "#4A2F7A");
      for (let i = 0; i < 4; i++) { const x = -6.6 + i * 3.5; const a = proj(x, 8.2, 12), b = proj(x + 2.7, 4.6, 12); g.fillStyle = "#3B2470"; g.fillRect(a[0] - 2, a[1] - 2, b[0] - a[0] + 4, b[1] - a[1] + 4); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#BFE6FF", "#FFF6DA"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.fillStyle = "rgba(80,150,90,.6)"; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(a[0] + (b[0] - a[0]) * (j + 0.5) / 5, b[1], 6 + h() * 4, Math.PI, 0); g.fill(); } g.strokeStyle = "#3B2470"; g.lineWidth = 1.6; g.beginPath(); for (let j = 1; j < 3; j++) { g.moveTo(mel(a[0], b[0], j / 3), a[1]); g.lineTo(mel(a[0], b[0], j / 3), b[1]); } g.moveTo(a[0], (a[1] + b[1]) / 2); g.lineTo(b[0], (a[1] + b[1]) / 2); g.stroke(); halo(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 60, "255,248,215", 0.5); }
      // Espaliers aux murs de côté.
      for (const s of [-1, 1]) for (let z = 1; z < 11; z += 2.4) { plan(g, [[s * 7.95, 0.4, z], [s * 7.95, 0.4, z + 1.9], [s * 7.95, 4.4, z + 1.9], [s * 7.95, 4.4, z]], "rgba(90,45,20,.35)"); g.strokeStyle = "#8A5426"; for (let y = 0.6; y < 4.4; y += 0.42) { const a = proj(s * 7.8, y, z), b = proj(s * 7.8, y, z + 1.9); g.lineWidth = 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      // Banderole, panier de basket relevé, horloge.
      const a = proj(-3.4, 3.9, 12), b = proj(3.4, 2.9, 12); g.fillStyle = N; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 3); g.fill(); g.strokeStyle = Y; g.lineWidth = 1.2; g.stroke(); texte(g, "PHARMACOTECHNIE", 180, (a[1] + b[1]) / 2 + 1, 11, Y);
      const q = proj(0, 8.6, 11.5); g.fillStyle = C; g.strokeStyle = N; g.lineWidth = 1.6; g.beginPath(); g.roundRect(q[0] - 19, q[1] - 6, 38, 25, 3); g.fill(); g.stroke(); g.strokeStyle = O; g.lineWidth = 2; g.strokeRect(q[0] - 7, q[1] + 4, 14, 10); g.beginPath(); g.ellipse(q[0], q[1] + 21, 8, 2.6, 0, 0, 6.3); g.stroke();
      for (let i = 0; i < 11; i++) { const p = proj(-5.6 + i * 1.12, 0.75, 11), k = p[2]; g.fillStyle = "rgba(38,7,109,.3)"; g.beginPath(); g.ellipse(p[0], p[1] + k * 0.75, k * 0.45, 2, 0, 0, 6.3); g.fill(); badaud(F2, p[0], p[1], k * 0.66, h); } plan(g, [[-6.2, 0.5, 11.3], [6.2, 0.5, 11.3], [6.2, 0.62, 10.8], [-6.2, 0.62, 10.8]], "#8A5426");
      g._apres = () => { for (let i = 0; i < 4; i++) { const x = -5.6 + i * 3.2; plan(g, [[x, 0, 5], [x + 2.2, 0, 5], [x + 4.4, 0, -3], [x + 1.4, 0, -3]], deg(g, 0, proj(0, 0, 5)[1], 0, proj(0, 0, -3)[1], ["rgba(255,246,205,0)", "rgba(255,246,205,.3)", "rgba(255,246,205,.24)", "rgba(255,246,205,0)"])); } };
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
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z0 = 9 - i * 5, a = proj(s * 5.6, 3.6, z0), b = proj(s * 5.6, 3.6, z0 - 5), m = proj(s * 5.6, 0, z0); g.strokeStyle = "#8C6A44"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(a[0], a[1]); g.stroke(); g.strokeStyle = "rgba(255,230,170,.7)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 16, b[0], b[1]); g.stroke(); for (let j = 1; j < 5; j++) { const u = j / 5, x = mel(a[0], b[0], u), y = mel(a[1], b[1], u) + 32 * u * (1 - u), c = [["255,170,90", O], ["255,225,120", Y], ["240,150,220", P]][j % 3]; halo(g, x, y + 4, 24, c[0], 0.6); g.fillStyle = c[1]; g.beginPath(); g.ellipse(x, y + 4, 3.6, 4.6, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(x - 1, y + 3, 1, 2, 0, 0, 6.3); g.fill(); } const f = proj(s * 5.4, 0, z0 - 2.5); g.save(); g.translate(f[0], f[1]); g.scale(1, 0.4); halo(g, 0, 0, 80, "255,190,110", 0.3); g.restore(); }
      };
    },
    // La chambre froide : panneaux isothermes, rayonnages de caisses, évaporateur givré, thermomètre.
    froid(g, h, F2) {
      murs(g, ["#7FA9C6", "#DDF0FA", "#F6FCFF"], ["#E3F2FB", "#8DB4CF"], "#6C98B8");
      g.strokeStyle = "rgba(90,140,180,.5)"; g.lineWidth = 1; for (let x = -8; x <= 8; x += 2) { const a = proj(x, 0.5, 12), b = proj(x, 10, 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      // L'évaporateur et ses deux hélices sont au plafond du fond ; dessous, la porte à lanières.
      const a = proj(-4.6, 9.2, 11.6), b = proj(4.6, 7.2, 11.6); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#F2F9FE", "#A9C6DA"]); g.strokeStyle = "#3F6E92"; g.lineWidth = 1.4; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 4); g.fill(); g.stroke(); for (const x of [-2.6, 2.6]) { const p = proj(x, 8.2, 11.6); g.fillStyle = "#2B4E6C"; g.beginPath(); g.arc(p[0], p[1], 14, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; for (let r = 4; r < 14; r += 3.4) { g.beginPath(); g.arc(p[0], p[1], r, 0, 6.3); g.stroke(); } } texte(g, "4,0 °C", 180, (a[1] + b[1]) / 2 + 1, 13, "#E0452E");
      g.fillStyle = "#FFFFFF"; for (let x = a[0]; x < b[0]; x += 5) { const l = 3 + h() * 11; g.beginPath(); g.moveTo(x, b[1] - 1); g.lineTo(x + 4.4, b[1] - 1); g.lineTo(x + 2.2, b[1] + l); g.fill(); }
      const c = proj(-1.6, 5, 12), d = proj(1.6, 0, 12); g.fillStyle = "#5C88A8"; g.fillRect(c[0] - 3, c[1] - 3, d[0] - c[0] + 6, d[1] - c[1] + 3); for (let i = 0; i < 7; i++) { const w = (d[0] - c[0]) / 7; g.fillStyle = deg(g, c[0] + i * w, 0, c[0] + (i + 1) * w, 0, ["rgba(235,250,255,.95)", "rgba(160,205,230,.9)"]); g.fillRect(c[0] + i * w, c[1], w - 0.7, d[1] - c[1]); }
      const rayon = (x0, z0, x1, z1) => { for (let e = 0; e < 4; e++) { const y = 0.2 + e * 1.55; for (let j = 0; j < 5; j++) { const u = (j + 0.12) / 5, v = (j + 0.88) / 5, X0 = mel(x0, x1, u), Z0 = mel(z0, z1, u), X1 = mel(x0, x1, v), Z1 = mel(z0, z1, v), t = 0.6 + h() * 0.6, co = [O, V, "#5B9BD0", Y, "#5FBF97", P][Math.floor(h() * 6)]; plan(g, [[X0, y, Z0], [X1, y, Z1], [X1, y + t, Z1], [X0, y + t, Z0]], co); plan(g, [[X0, y + t * 0.3, Z0], [X1, y + t * 0.3, Z1], [X1, y + t * 0.62, Z1], [X0, y + t * 0.62, Z0]], "rgba(255,255,255,.8)"); plan(g, [[X0, y + t - 0.08, Z0], [X1, y + t - 0.08, Z1], [X1, y + t + 0.07, Z1], [X0, y + t + 0.07, Z0]], "rgba(255,255,255,.92)"); } const p = proj(x0, y - 0.05, z0), q = proj(x1, y - 0.05, z1); g.strokeStyle = "#4F7FA3"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } for (const u of [0, 0.5, 1]) { const p = proj(mel(x0, x1, u), 0, mel(z0, z1, u)), q = proj(mel(x0, x1, u), 6.4, mel(z0, z1, u)); g.strokeStyle = "#3F6E92"; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } };
      rayon(-7.8, 11.7, -2.4, 11.7); rayon(2.4, 11.7, 7.8, 11.7); rayon(-7.7, 10.6, -7.7, 3); rayon(7.7, 10.6, 7.7, 3);
      for (const x of [-3.5, -2.4, 2.4, 3.5]) { const p = proj(x, 0.75, 10.8); badaud(F2, p[0], p[1], p[2] * 0.66, h); }
      g._apres = () => { for (const x of [-2.6, 2.6]) { const p = proj(x, 0, 6); g.save(); g.translate(p[0], p[1]); g.scale(1, 0.45); halo(g, 0, 0, 110, "255,255,255", 0.45); g.restore(); } };
    },
    // La salle de nuit : lumière noire, tubes fluorescents, enceintes, foule en ombres chinoises.
    nuit(g, h, F2) {
      murs(g, ["#05021C", "#150A48", "#2A1272"], ["#1B0D58", "#070322"], "#0A0428");
      const tube = (L, c, e) => { g.save(); g.lineCap = g.lineJoin = "round"; g.shadowColor = c; g.shadowBlur = 16; for (const [w, k] of [[(e || 3) + 2, c], [e || 3, c], [(e || 3) * 0.4, "#FFFFFF"]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.stroke(); } g.restore(); };
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) tube([[s * 7.9, 1.6 + i * 2, -1], [s * 7.9, 1.6 + i * 2, 11.9], [s * (4.7 - i * 0.7), 1.6 + i * 2, 11.9]], ["#FF4FB4", "#7B5CFF", "#3DF0E0"][i]);
      const p = proj(0, 6.6, 11.9); g.save(); g.shadowColor = "#FF4FB4"; g.shadowBlur = 18; texte(g, "SALLE DE NUIT", 180, p[1], 19, "#FF8FD0"); g.shadowBlur = 5; texte(g, "SALLE DE NUIT", 180, p[1], 19, "#FFE3F4"); g.shadowColor = "#5CF0A0"; g.shadowBlur = 14; g.strokeStyle = "#8CFFC4"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); const y = p[1] - 27; g.moveTo(180, y - 10); g.lineTo(180, y + 10); g.moveTo(170, y); g.lineTo(190, y); g.stroke(); g.restore();
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = proj(s * 5.7 - 0.8, 3.2 - i * 1.6, 11.3), b = proj(s * 5.7 + 0.8, 1.7 - i * 1.6, 11.3); g.fillStyle = "#090322"; g.strokeStyle = "#5B3AC0"; g.lineWidth = 1; g.beginPath(); g.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], 2); g.fill(); g.stroke(); g.strokeStyle = "#B9A6F0"; g.beginPath(); g.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 8, 0, 6.3); g.stroke(); g.fillStyle = "#3A1F96"; g.beginPath(); g.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4, 0, 6.3); g.fill(); }
      for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const q = proj(-4.6 + i * 0.76 + r * 0.3, 1.5 - r * 0.7, 11.4 - r * 0.7), k = q[2] * 0.68; badaud(F2, q[0], q[1], k, h, 1); if (h() < 0.5) { const c = ["#5CF0A0", "#FF6FC0", "#4CF3E0", Y][Math.floor(h() * 4)]; F2.save(); F2.shadowColor = c; F2.shadowBlur = 8; F2.strokeStyle = c; F2.lineWidth = 2.2; F2.lineCap = "round"; F2.beginPath(); F2.moveTo(q[0] + 4, q[1] - k * 0.4); F2.lineTo(q[0] + 7 + h() * 4, q[1] - k * 1.4); F2.stroke(); F2.restore(); } }
      g._apres = () => { for (const [x, z, c] of [[-2.6, 4, "255,79,180"], [2.6, 5, "76,243,224"], [-2, -4, "123,92,255"], [2.6, -4.4, "255,79,180"]]) { const q = proj(x, 0, z); g.save(); g.translate(q[0], q[1]); g.scale(1, 0.5); halo(g, 0, 0, q[2] * 4, c, 0.3); g.restore(); } };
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
        // Le grand H de la plateforme, sous le terrain.
        g.save(); g.globalAlpha = 0.2; for (const [a, b, c, d] of [[-2.2, -1.4, -6.4, -1.6], [1.4, 2.2, -6.4, -1.6], [-1.4, 1.4, -4.4, -3.6]]) plan(g, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], "#FFFFFF"); g.restore();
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
        for (const [x, z] of [[-2, 5], [2, 5], [0, -4.4]]) { const q = proj(x, 0, z); g.save(); g.translate(q[0], q[1]); g.scale(1, 0.5); halo(g, 0, 0, q[2] * 4.6, "255,246,214", 0.36); g.restore(); }
      };
    },
  };
  // Le décor d'un lieu, peint une fois en double définition : le fond, et le public à part (il se lève quand vous marquez).
  const PEINTS = {};
  function peindre(lieu) {
    const police = !document.fonts || document.fonts.check("800 12px 'Bricolage Grotesque'"), D = PEINTS[lieu]; if (D && (D.police || !police)) return D;   // peint avant l'arrivée de la police : à refaire
    const K = 2, a = toile(W * K, H * K), b = toile(W * K, 340 * K), g = a.getContext("2d"), f = b.getContext("2d"), h = hasard(lieu.length * 97 + 5), L = LIEUX[lieu]; g.scale(K, K); f.scale(K, K); g.fillStyle = L.sol[0]; g.fillRect(0, 0, W, H);
    DECORS[lieu](g, h, f); terrain(g, L, h); if (g._apres) g._apres(); g._apres = null;
    // La pénombre des bords.
    const d = g.createRadialGradient(180, 360, 190, 180, 360, 420); d.addColorStop(0, "rgba(20,4,70,0)"); d.addColorStop(1, "rgba(20,4,70," + (L.sable && lieu === "plage" ? 0.22 : 0.42) + ")"); g.fillStyle = d; g.fillRect(0, 0, W, H);
    return PEINTS[lieu] = { fond: a, foule: b, police };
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
  // Le soluté, dans le bas de la poche : il reste d'aplomb pendant qu'elle tourne.

  /* --- Les personnages --- */
  // Une pose : [bassin r, u, épaules r, u, tête r, u, main gauche r, u, f, main droite r, u, f, pied gauche r, u, pied droit r, u], en mètres.
  const POSES = {
    pret: [0, 0.76, 0, 1.22, 0, 1.53, -0.33, 0.86, 0.3, 0.33, 0.86, 0.3, -0.24, 0, 0.24, 0],
    manchette: [0, 0.66, 0, 1.08, 0, 1.4, -0.06, 0.66, 0.5, 0.06, 0.66, 0.5, -0.34, 0, 0.34, 0],
    passe: [0, 0.86, 0, 1.34, 0, 1.6, -0.17, 1.95, 0.12, 0.17, 1.95, 0.12, -0.17, 0, 0.17, 0.05],
    arme: [0, 0.88, 0.02, 1.36, 0, 1.64, -0.3, 1.9, 0.2, 0.46, 1.6, -0.25, -0.2, 0.22, 0.1, 0.34],
    frappe: [0, 0.88, -0.03, 1.36, -0.04, 1.62, -0.34, 1.0, 0.1, 0.14, 1.72, 0.45, -0.12, 0.1, 0.16, 0.2],
    place: [0, 0.88, 0, 1.36, 0, 1.64, -0.34, 1.1, 0.1, 0.2, 2.02, 0.25, -0.14, 0.08, 0.14, 0.16],
    contre: [0, 0.88, 0, 1.38, 0, 1.6, -0.26, 2.1, 0.15, 0.26, 2.1, 0.15, -0.14, 0.1, 0.14, 0.1],
    tient: [0, 0.84, 0, 1.3, 0, 1.6, -0.12, 1.12, 0.35, 0.16, 1.12, 0.35, -0.2, 0, 0.2, 0],
    plonge: [-0.35, 0.24, 0.12, 0.34, 0.36, 0.44, 0.74, 0.16, 0.2, 0.72, 0.22, 0.3, -1.0, 0.1, -0.96, 0.28],
    joie: [0, 0.86, 0, 1.36, 0, 1.66, -0.4, 1.95, 0, 0.4, 1.95, 0, -0.24, 0, 0.24, 0],
    triste: [0, 0.78, 0, 1.18, 0, 1.38, -0.3, 0.72, 0.1, 0.3, 0.72, 0.1, -0.16, 0, 0.16, 0],
  };
  const TAILLE = { ampoules: 1.3, granules: 0.98, flacons: 1.22, sirops: 1.16, automates: 1.18 };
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

  /* --- Les pinceaux du match : communs au jeu et aux cartes de règles. Z : horloge, logo, filet qui tremble, traînée --- */
  function pinceaux(ctx, s, Z) {
    const T = s.T, LI = LIEUX[T.lieu];
    const pastille = (t, y, px, fond, coul, x) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(W - 12, ctx.measureText(t).width + px * 1.7); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect((x || 180) - l / 2, y - px * 0.95, l, px * 1.9, px * 0.95); ctx.fill(); texte(ctx, t, x || 180, y + 1, px, coul); };
    /* --- Le sol vivant : ombres, cible, ombre du contre, anneau de chute --- */
    const disque = (x, z, r, coul, bord, l) => { const p = proj(x, 0, z), a = proj(x, 0, z - r)[1], b = proj(x, 0, z + r)[1]; ctx.beginPath(); ctx.ellipse(p[0], (a + b) / 2, r * p[2], Math.max(1, (a - b) / 2), 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], (a + b) / 2, r * p[2], (a - b) / 2]; };
    function ombre(p, gabarit) {
      const a = proj(p.x, 0, p.z), o = LI.ombre, u = 1.75 * gabarit, y0 = p.y || 0, b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)), a2 = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), c = LI.neon ? "0,0,20" : LI === LIEUX.couchant ? "70,20,70" : "38,7,90";
      ctx.strokeStyle = "rgba(" + c + ",.2)"; ctx.lineCap = "round"; ctx.lineWidth = a[2] * 0.4 * gabarit; ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); disque(p.x, p.z, 0.36 * gabarit * (1 - Math.min(0.4, y0 * 0.3)), "rgba(" + c + ",.36)");
    }
    function cibleOr() {
      if (!s.or || /pause|point/.test(s.ph)) return; const vise = /smash|servN/.test(s.ph), k = 1 + (Z.calme || !vise ? 0 : 0.06 * Math.sin(Z.tv * 6)), q = disque(s.or.x, s.or.z, s.or.r * k, "rgba(236,190,50," + (vise ? 0.62 : 0.34) + ")", vise ? "#FFF3B8" : "rgba(255,240,170,.6)", vise ? 2.2 : 1.2);
      if (Z.logoPret) { ctx.save(); ctx.globalAlpha = vise ? 1 : 0.5; ctx.translate(q[0], q[1]); ctx.scale(1, q[3] / q[2]); ctx.fillStyle = "rgba(255,251,242,.85)"; ctx.beginPath(); ctx.arc(0, 0, q[2] * 0.66, 0, 6.3); ctx.fill(); ctx.drawImage(Z.logo, -q[2] * 0.62, -q[2] * 0.62, q[2] * 1.24, q[2] * 1.24); ctx.restore(); }
    }
    // L'ombre du contre : la part du terrain adverse que les contreurs ferment, vue du point de frappe.
    function ombreContre() {
      if (s.ph !== "smash" || !s.bloque) return; const A = s.vol.b, u = doux((s.vol.t / s.vol.T - 0.25) * 2.4); if (u <= 0) return; ctx.save(); tracer(ctx, [[-HW, 0, 0.2], [HW, 0, 0.2], [HW, 0, HD], [-HW, 0, HD]]); ctx.clip();
      const L = s.bloque.L.filter(p => p.z < 1.3).map(p => [p.x - REG.larg, p.x + REG.larg]); if (L.length > 1 && Math.abs(L[0][0] - L[1][0]) < 1.05) L.splice(0, 2, [Math.min(L[0][0], L[1][0]), Math.max(L[0][1], L[1][1])]);
      for (const [a, b] of L) { const x = (e, z) => A[0] + (e - A[0]) * (z - A[2]) / -A[2]; plan(ctx, [[a, 0, 0.1], [b, 0, 0.1], [x(b, HD), 0, HD], [x(a, HD), 0, HD]], "rgba(25,5,75," + 0.5 * u + ")"); ctx.strokeStyle = "rgba(255,120,90," + 0.85 * u + ")"; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); for (const e of [a, b]) { const m = proj(e, 0, 0.1), n = proj(x(e, HD), 0, HD); ctx.moveTo(m[0], m[1]); ctx.lineTo(n[0], n[1]); } ctx.stroke(); ctx.setLineDash([]); } ctx.restore();
    }
    function anneauChute() {
      const v = s.vol; if (s.ph !== "recoit" || !v) return; const u = v.t / v.T, vis = borne((u - T.voile) / 0.12, 0, 1), c = chuteVue(v), hors = Math.abs(v.b[0]) > HW || v.b[2] < -HD, dedans = Math.hypot(s.R.x - v.b[0], s.R.z - v.b[2]) <= REG.rp; if (vis <= 0) return; ctx.save(); ctx.globalAlpha = vis;
      const coul = hors ? "#C9C2DE" : dedans ? "#5CF0A0" : v.type === "feinte" ? "#FF9AD8" : Y; disque(c.x, c.z, REG.rp, dedans ? "rgba(92,240,160,.3)" : "rgba(255,251,242,.26)", N, 4.6); disque(c.x, c.z, REG.rp, null, coul, 2.8); if (!hors) disque(c.x, c.z, REG.rp + 1.5 * (1 - u), null, coul, 2.2);
      if (hors) { const p = proj(c.x, 0, c.z); pastille("dehors : laissez", borne(p[1] + 20, 0, H - 80), 11, "rgba(38,7,109,.85)", C, borne(p[0], 60, 300)); } ctx.restore();
    }
    function mire() {
      if (!/smash|servN/.test(s.ph)) return; const x = s.vise.x, z = s.vise.z, tip = s.ph === "smash" && z < REG.court, c = s.tap ? "#5CF0A0" : tip ? "#FF9AD8" : "#FFFFFF"; if (Z.tactile && !s.tap && !s.vise.main) return; disque(x, z, 0.62, null, N, 4.4); disque(x, z, 0.62, "rgba(255,255,255,.16)", c, 2.4); const p = proj(x, 0, z), r = p[2] * 0.34; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0] - r, p[1]); ctx.lineTo(p[0] + r, p[1]); ctx.moveTo(p[0], p[1] - r * 0.55); ctx.lineTo(p[0], p[1] + r * 0.55); ctx.stroke();
    }

    /* --- Les joueurs --- */
    function perso(p, nous, dt) {
      const sg = nous ? 1 : -1, q0 = proj(p.x, 0, p.z), gab = nous ? 1 : TAILLE[T.eq] || 1.08, K = 1.34 * gab, e = q0[2] * K, pl0 = p.pose === "plonge", vit = Math.hypot(p.vx, p.vz), ph = p.ph = (p.ph || Z.h() * 6) + dt * (3 + vit * 3.2);
      const but = POSES[p.pose].slice(); for (const i of [0, 2, 4, 6, 9, 12, 14]) but[i] *= pl0 ? p.cote : sg;
      if (p.pose === "pret" || p.pose === "tient") { if (vit > 0.7 && !p.saut) { const a = Math.min(1, vit / 3); but[13] = Math.max(0, Math.sin(ph)) * 0.3 * a; but[15] = Math.max(0, -Math.sin(ph)) * 0.3 * a; but[12] *= 0.6; but[14] *= 0.6; but[12] += -p.vx * 0.03 * Math.cos(ph); but[14] += p.vx * 0.03 * Math.cos(ph); but[2] += p.vx * 0.03; but[4] += p.vx * 0.045; but[7] += 0.12 * Math.sin(ph); but[10] -= 0.12 * Math.sin(ph); but[1] += 0.08; but[3] += 0.1; but[5] += 0.1; } else if (!Z.calme) { const o = 0.025 * Math.sin(ph); but[1] += o; but[3] += o; but[5] += o; } }
      if (p.pose === "joie" && !Z.calme) p.hop = Math.abs(Math.sin(Z.tv * 8 + p.hx)) * 0.28; else p.hop = 0;
      const j = p.j = p.j || but.slice(), k = 1 - Math.exp(-dt * (p.pose === "frappe" ? 34 : pl0 ? 22 : 17)); for (let i = 0; i < 16; i++) j[i] += (but[i] - j[i]) * k;
      const Y0 = p.y + p.hop, M = (r, u, f) => { const q = proj(p.x + r * K, Y0 + u * K, p.z + sg * (f || 0) * K); return q; };
      const membre = (A, B2, D, w, c, bord) => { ctx.lineCap = ctx.lineJoin = "round"; for (const [l, t, d] of [[w * e + 2, N, 0], [w * e, c, 0], [w * e * 0.3, "rgba(255,255,255,.45)", -w * e * 0.22]]) { ctx.strokeStyle = t; ctx.lineWidth = Math.max(0.6, l); ctx.beginPath(); ctx.moveTo(A[0] + d, A[1]); ctx.quadraticCurveTo(B2[0] + d, B2[1], D[0] + d, D[1]); ctx.stroke(); } if (bord) { ctx.fillStyle = bord; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(D[0], D[1], w * e * 0.72, 0, 6.3); ctx.fill(); ctx.stroke(); } };
      const coude = (ar, au, br, bu, c, lg, bas) => { const d = Math.hypot(br - ar, bu - au), pli = Math.sqrt(Math.max(0, lg * lg - d * d)) * 0.7; return [(ar + br) / 2 + c * pli * (bas ? 0.24 : 0.5), (au + bu) / 2 - (bas ? -pli * 0.3 : pli * 0.5)]; };
      const peau = nous ? (p === s.R ? "#F3CDA8" : p === s.P ? "#C98F63" : "#F6D8BC") : LI.neon ? "#6B4CE0" : "#4A2F9E", jambe = nous ? peau : peau, maillot = p === s.R ? O : V;
      const jambes = () => [[12, -1], [14, 1]].forEach(([i, c0]) => { const c = nous || pl0 ? c0 : -c0, hr = j[0] + c * 0.1 * (pl0 ? 0.4 : 1), g = coude(hr, j[1], j[i], j[i + 1] + 0.06, c, 0.92, 1); membre(M(hr, j[1]), M(g[0], g[1], 0.08), M(j[i], j[i + 1] + 0.06), 0.14, jambe); const d = M(j[i], j[i + 1] + 0.05, 0.05); ctx.fillStyle = nous ? C : "#FFFFFF"; ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(d[0], d[1], e * 0.12, e * 0.075, 0, 0, 6.3); ctx.fill(); ctx.stroke(); });
      const bras = av => [[6, -1], [9, 1]].forEach(([i, c]) => { const devant = nous ? j[i + 2] < 0.1 || j[i + 1] > 1.7 : true; if (devant !== av) return; const sr = j[2] + c * 0.21 * (pl0 ? 0.3 : 1) * (nous || pl0 ? 1 : -1), g = coude(sr, j[3], j[i], j[i + 1], (nous || pl0 ? c : -c), 0.68); membre(M(sr, j[3]), M(g[0], g[1], j[i + 2] * 0.5), M(j[i], j[i + 1], j[i + 2]), 0.105, peau, nous ? "#B9A6F0" : "#FFFFFF"); });
      // Le reflet sur un sol qui brille.
      if (LI.brille) { const a = M(0, 0), b = M(0, 1.2), l = (a[1] - b[1]) * 0.6, gr = ctx.createLinearGradient(0, q0[1], 0, q0[1] + l); const c = nous ? (p === s.R ? "236,119,57" : "185,166,240") : "255,255,255"; gr.addColorStop(0, "rgba(" + c + "," + LI.brille + ")"); gr.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(q0[0], q0[1] + l * 0.5, e * 0.26, l * 0.5, 0, 0, 6.3); ctx.fill(); }
      jambes(); if (nous) bras(false);
      if (nous) {
        // Le tronc de dos, au logo de l'unité ; l'orange est le libéro : vous.
        const L = [M(j[2] - (pl0 ? 0.1 : 0.2), j[3] + 0.02), M(j[2] + (pl0 ? 0.1 : 0.2), j[3] + 0.02), M(j[0] + 0.14, j[1] + 0.1), M(j[0] - 0.14, j[1] + 0.1)], tr = () => { ctx.beginPath(); L.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.closePath(); }; ctx.lineJoin = "round";
        const S = [M(j[0] - 0.13, j[1] + 0.06), M(j[0] + 0.13, j[1] + 0.06)]; ctx.strokeStyle = N; ctx.lineWidth = e * 0.24 + 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(S[0][0], S[0][1]); ctx.lineTo(S[1][0], S[1][1]); ctx.stroke(); ctx.strokeStyle = "#4B2FA6"; ctx.lineWidth = e * 0.24; ctx.stroke();
        tr(); ctx.strokeStyle = N; ctx.lineWidth = e * 0.16 + 2.2; ctx.stroke(); const gm = deg(ctx, L[0][0], 0, L[1][0] + 1, 0, p === s.R ? ["#FFA868", O, "#C4541F"] : ["#D9CCFF", maillot, "#8D74D6"]); ctx.strokeStyle = ctx.fillStyle = gm; ctx.lineWidth = e * 0.16; ctx.stroke(); ctx.fill();
        const m = [(L[0][0] + L[1][0] + L[2][0] + L[3][0]) / 4, (L[0][1] + L[1][1] + L[2][1] + L[3][1]) / 4 - e * 0.02], r = e * 0.17; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(m[0], m[1], r, 0, 6.3); ctx.fill(); if (Z.logoPret) ctx.drawImage(Z.logo, m[0] - r * 0.95, m[1] - r * 0.95, r * 1.9, r * 1.9);
        bras(true); const t = M(j[4], j[5]), rt = e * 0.185; ctx.fillStyle = N; ctx.beginPath(); ctx.arc(t[0], t[1], rt + 1.2, 0, 6.3); ctx.arc(t[0], t[1] - rt * 0.42, rt * 1.12 + 1.2, 0, 6.3); ctx.fill(); ctx.fillStyle = peau; ctx.beginPath(); ctx.arc(t[0], t[1], rt, 0, 6.3); ctx.fill();
        // La charlotte, froncée, avec son élastique.
        const cx = t[0], cy = t[1] - rt * 0.42, R1 = rt * 1.12, gc = ctx.createRadialGradient(cx - R1 * 0.4, cy - R1 * 0.5, 1, cx, cy, R1); gc.addColorStop(0, "#F2FCFF"); gc.addColorStop(0.5, "#A5DDF0"); gc.addColorStop(1, "#5FA9CC"); ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(cx, cy, R1, Math.PI * 0.86, Math.PI * 0.14); ctx.quadraticCurveTo(cx, cy + R1 * 0.9, cx - R1 * 0.9, cy + R1 * 0.43); ctx.fill(); ctx.strokeStyle = "rgba(38,7,109,.35)"; ctx.lineWidth = Math.max(0.6, e * 0.018); ctx.beginPath(); for (const o of [-0.5, 0, 0.5]) { ctx.moveTo(cx + o * R1 * 0.4, cy - R1 * 0.75); ctx.quadraticCurveTo(cx + o * R1 * 1.1, cy - R1 * 0.1, cx + o * R1 * 1.2, cy + R1 * 0.5); } ctx.stroke(); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = Math.max(0.9, e * 0.035); ctx.beginPath(); ctx.moveTo(cx - R1 * 0.88, cy + R1 * 0.42); ctx.quadraticCurveTo(cx, cy + R1 * 0.95, cx + R1 * 0.88, cy + R1 * 0.42); ctx.stroke();
      } else {
        const a = M(j[0], j[1]), b = M(j[4], j[5]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + e * 0.02], rot = Math.atan2(b[0] - a[0], a[1] - b[1]); const bb = s.b ? proj(s.b[0], s.b[1], s.b[2]) : [180, 300], d = Math.hypot(bb[0] - b[0], bb[1] - b[1]) || 1; bras(false); ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(rot); galenique(ctx, T.E, e, [(bb[0] - b[0]) / d, (bb[1] - b[1]) / d], s.ph === "point" ? -s.gagnant : 0); ctx.restore(); bras(true);
      }
    }
    // Sous vos pieds : l'anneau du libéro ; au-dessus, une flèche quand il faut courir loin.
    function repereR() { if (!guidable(s) && s.ph !== "passe") return; disque(s.R.x, s.R.z, 0.62, "rgba(236,119,57,.18)", "rgba(255,251,242,.9)", 2.6); disque(s.R.x, s.R.z, 0.62, null, O, 1.5); }

    /* --- Le filet : deux pieds à perfusion, une bande graduée, un filet qui tremble --- */
    function filet() {
      const hf = T.filet, X = HW + 0.45, tr = Z.tv - Z.netT < 0.5 && !Z.calme ? Math.sin((Z.tv - Z.netT) * 38) * (0.5 - (Z.tv - Z.netT)) * 0.35 : 0, pli = x => tr * Math.max(0, 1 - Math.abs(x - Z.netX) / 2.4), bas = hf - 1.05, clair = LI.neon ? "rgba(92,240,226,.55)" : LI === LIEUX.lune ? "rgba(255,240,190,.5)" : LI === LIEUX.froid || LI === LIEUX.plage ? "rgba(38,7,109,.42)" : "rgba(255,251,242,.5)";
      { const a = proj(-X, 0, 0), b = proj(X, 0, 0), o = LI.ombre, c = proj(X + o[0] * hf, 0, o[1] * hf), d = proj(-X + o[0] * hf, 0, o[1] * hf); ctx.fillStyle = "rgba(38,7,90,.06)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); }
      ctx.strokeStyle = clair; ctx.lineWidth = 0.8; ctx.beginPath(); for (let x = -X + 0.1; x < X; x += 0.24) { const a = proj(x, hf, pli(x)), b = proj(x, bas, pli(x) * 0.6); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } for (let i = 1; i < 5; i++) { const y = mel(hf, bas, i / 5); for (let x = -X; x <= X; x += X / 6) { const a = proj(x, y, pli(x)); ctx[x === -X ? "moveTo" : "lineTo"](a[0], a[1]); } } ctx.stroke();
      const bande = (y0, y1, c) => { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const x = mel(-X, X, i / 12), a = proj(x, y0, pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (let i = 12; i >= 0; i--) { const x = mel(-X, X, i / 12), a = proj(x, y1, pli(x)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.stroke(); };
      if (LI.neon) { ctx.save(); ctx.shadowColor = "#FF4FB4"; ctx.shadowBlur = 10; } bande(hf + 0.05, hf - 0.17, LI.neon ? "#FFC2E6" : C); if (LI.neon) ctx.restore(); bande(bas + 0.03, bas - 0.05, LI.neon ? "#FFC2E6" : C); ctx.fillStyle = N; for (let i = 0; i <= 80; i++) { const x = mel(-HW, HW, i / 80), a = proj(x, hf + 0.04, pli(x)); ctx.fillRect(a[0] - 0.35, a[1], 0.7, i % 10 ? 2 : 4); }
      for (const c of [-1, 1]) {
        // L'antenne, rouge et blanche, puis le pied à perfusion, son crochet et sa poche suspendue.
        for (let i = 0; i < 5; i++) { const a = proj(c * HW, hf - 0.9 + i * 0.36, 0), b = proj(c * HW, hf - 0.54 + i * 0.36, 0); ctx.strokeStyle = i % 2 ? "#FFFFFF" : R; ctx.lineWidth = 2; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        const p = proj(c * X, 0, 0), k = p[2], t = proj(c * X, hf + 0.95, 0); ctx.lineCap = "round"; ctx.strokeStyle = N; ctx.lineWidth = 5.4; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(t[0], t[1]); for (const a of [-0.5, 0, 0.5]) { ctx.moveTo(p[0], p[1] - 3); ctx.lineTo(p[0] + a * k, p[1] + (a ? 2 : 6)); } ctx.stroke(); ctx.strokeStyle = "#DCE1EE"; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p[0] - 1, p[1] - 4); ctx.lineTo(t[0] - 1, t[1]); ctx.stroke(); ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(t[0] + 5, t[1], 5, Math.PI, 0.6); ctx.arc(t[0] - 5, t[1], 5, 0, Math.PI - 0.6, true); ctx.stroke();
        const bx = t[0] - c * 9 + (T.vent && !Z.calme ? Math.sin(Z.tv * 2.6 + c) * 1.6 + s.vent * 2 : 0), by = t[1] + 5, co = c < 0 ? "#8FC7E8" : O; ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.strokeStyle = N; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.roundRect(bx - 7, by, 14, 22, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = co; ctx.beginPath(); ctx.roundRect(bx - 5.6, by + 9, 11.2, 11.6, [0, 0, 3, 3]); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(bx - 4.4, by + 3, 1.8, 16); ctx.strokeStyle = co; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, by + 22); ctx.quadraticCurveTo(bx - c * 4, by + 40, t[0], by + 52); ctx.stroke();
      }
      // La manche à air, sur le pied de droite.
      if (T.vent) { const t = proj(X, hf + 1.5, 0), b = proj(X, hf + 0.9, 0), a = Math.abs(s.vent) / 1.7, d = s.vent < 0 ? -1 : 1, L = 30, tomb = (1 - a) * 1.1 + (Z.calme ? 0 : 0.09 * Math.sin(Z.tv * 7)); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5, w = 6 * (1 - u * 0.5), w2 = 6 * (1 - v * 0.5), X1 = t[0] + d * L * u * Math.cos(tomb), Y1 = t[1] + L * u * Math.sin(tomb), X2 = t[0] + d * L * v * Math.cos(tomb), Y2 = t[1] + L * v * Math.sin(tomb), nx = -Math.sin(tomb) * d, ny = Math.cos(tomb); ctx.fillStyle = i % 2 ? "#FFFFFF" : O; ctx.beginPath(); ctx.moveTo(X1 + nx * w, Y1 + ny * w); ctx.lineTo(X2 + nx * w2, Y2 + ny * w2); ctx.lineTo(X2 - nx * w2, Y2 - ny * w2); ctx.lineTo(X1 - nx * w, Y1 - ny * w); ctx.closePath(); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.stroke(); } }
    }

    /* --- La poche --- */
    function poche(dt) {
      if (!s.b) return; const [x, y, z] = s.b, p = proj(x, y, z), r = Math.max(9.5, p[2] * RAY), v = s.vol; Z.tour3 += dt * (v ? (v.b[0] - v.a[0]) / v.T * 1.1 + 2.2 : 0);
      const rapide = v && /smash|attaque|service/.test(v.type) && v.type !== "soutien"; Z.trace.push([p[0], p[1], r]); if (Z.trace.length > 9) Z.trace.shift();
      if (rapide && !Z.calme) for (let i = 0; i < Z.trace.length - 1; i++) { const q = Z.trace[i], c = s.dernier && s.dernier.chaine && v.type === "smash" ? "255,224,110" : v.type === "smash" ? "255,150,90" : "255,255,255"; ctx.fillStyle = "rgba(" + c + "," + 0.075 * i + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], q[2] * (0.35 + 0.07 * i), 0, 6.3); ctx.fill(); } if (LI.neon) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], r * 3.4, "190,150,255", 0.6); ctx.restore(); }
      ctx.save(); ctx.translate(p[0], p[1]); if (rapide && !Z.calme) { const q = Z.trace[Z.trace.length - 2] || p, a = Math.atan2(p[1] - q[1], p[0] - q[0]); ctx.rotate(a); ctx.scale(1.13, 0.9); ctx.rotate(-a); } ctx.save(); ctx.rotate(Z.calme ? 0 : Z.tour3 * 0.55); ctx.drawImage(Z.BAL, -r, -r, 2 * r, 2 * r); ctx.restore(); ctx.drawImage(lueur(), -r, -r, 2 * r, 2 * r); ctx.restore();
    }
    function ombrePoche() { if (!s.b) return; const [x, y, z] = s.b, k = borne(1 - y / 9, 0.35, 1); disque(x, z, RAY * (1.25 - 0.35 * k), "rgba(" + (LI.neon ? "160,255,240," + 0.55 * k : "20,4,60," + 0.55 * k) + ")"); if (s.ph === "recoit" && y > 1) { const a = proj(x, 0, z), b = proj(x, y, z); ctx.strokeStyle = "rgba(255,251,242,.42)"; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]); } }
    // L'anneau qui se referme sur le point de contact : vert pendant la fenêtre parfaite.
    function anneau() {
      const r = attend(s); if (r === null || r > 0.95) return; const b = s.vol.b, p = proj(b[0], b[1], b[2]), R0 = Math.max(11, p[2] * RAY * 1.35), tipe = s.ph === "passA" && s.tipA, vert = !tipe && Math.abs(r) <= REG.parfait * T.fen, pris = s.tap || s.ph === "passA" && s.saute, c = pris ? "rgba(92,240,160,.7)" : vert ? "#5CF0A0" : tipe ? "#FF9AD8" : r < 0 ? "#FF7A5C" : s.ph === "passA" ? "#FFB08A" : "#FFFFFF";
      for (const [l, k] of [[6.4, "rgba(38,7,109,.75)"], [3.4, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l * 0.8; ctx.beginPath(); ctx.arc(p[0], p[1], R0, 0, 6.3); ctx.stroke(); if (!pris) { ctx.lineWidth = l; ctx.beginPath(); ctx.arc(p[0], p[1], R0 + 62 * Math.max(0, r), 0, 6.3); ctx.stroke(); } } if (vert && !pris) { ctx.fillStyle = "rgba(92,240,160,.35)"; ctx.beginPath(); ctx.arc(p[0], p[1], R0, 0, 6.3); ctx.fill(); }
    }
    // Les trois zones de passe, au-dessus du filet : la main du passeur attend votre choix.
    function zones() { if (s.ph !== "passe") return; for (let i = -1; i < 2; i++) { const p = proj(i * REG.xSm, REG.ySm, -REG.zSm), ch = i === s.zone && (s.tap || s.choisi || !Z.tactile), a = s.tap && !ch ? 0.25 : 1; ctx.globalAlpha = a; ctx.fillStyle = ch ? Y : "rgba(38,7,109,.78)"; ctx.strokeStyle = ch ? N : Y; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 14, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = ch ? N : Y; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = "round"; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(i * 1.1); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -6); ctx.lineTo(5, 0); ctx.moveTo(0, -5); ctx.lineTo(0, 6); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1; } }
    return { pastille, disque, ombre, cibleOr, ombreContre, anneauChute, mire, perso, repereR, filet, poche, ombrePoche, anneau, zones };
  }

  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0), T = s.T, LI = LIEUX[T.lieu], police = "800 12px 'Bricolage Grotesque'"; let DEC = peindre(T.lieu);
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "La coupe des poches. " + T.titre + ". " + T.objectif + ". Réception : amenez le réceptionneur sous la poche, au doigt, à la souris ou aux flèches. Passe : à gauche, au centre ou à droite, quand l'anneau se referme. Smash : touchez le terrain adverse quand l'anneau se referme ; tout près du filet, c'est une feinte. Au clavier : flèches pour viser, Espace pour toucher.");
    if (opt.espion) opt.espion(s);   // pour le banc d'essai : l'état du match, en lecture
    // Les panneaux peints attendent la police du site : repeints une fois si elle arrive après.
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { delete PEINTS[T.lieu]; if (!arrete) DEC = peindre(T.lieu); }, () => {});
    let clos = false, arrete = false, minuterie = 0, direct = -1, joie = 0, eclat = 0, eclatC = "255,238,190", garde = 1;
    const grains = [], ondes = [], confettis = [], flocons = [], h = hasard(9), touches = {}; for (let i = 0; i < 34; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    const logo = new Image(), Z = { tv: 0, netT: -9, netX: 0, tour3: 0, trace: [], h, calme, tactile, logo, logoPret: false, BAL: spherePoche(null) }; logo.onload = () => { Z.logoPret = true; Z.BAL = spherePoche(logo); }; logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const { pastille, disque, ombre, cibleOr, ombreContre, anneauChute, mire, perso, repereR, filet, poche, ombrePoche, anneau, zones } = pinceaux(ctx, s, Z);

    /* --- La vie du lieu, et la lumière --- */
    function fondVivant() {
      ctx.fillStyle = LI.sol[0]; ctx.fillRect(0, 0, W, H); ctx.drawImage(DEC.fond, 0, 0, W, H); const dy = calme ? 0 : joie * Math.abs(Math.sin(Z.tv * 8.5)) * 6; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 330); ctx.clip(); ctx.drawImage(DEC.foule, 0, -dy, W, 340); ctx.restore();
      if (LI.sable) {
        const L = { plage: [300, "255,255,240", 0.9], couchant: [180, "255,226,150", 1], lune: [262, "225,235,255", 0.9] }[T.lieu], y1 = proj(0, 0, 14)[1]; for (let i = 0; i < 26; i++) { const u = i / 26, y = HZ + 2 + u * (y1 - HZ - 5), l = (T.lieu === "couchant" ? 16 : 9) * (0.5 + u * 1.6), a = (0.35 + 0.35 * Math.sin((calme ? 0 : Z.tv * 2.4) + i * 2.3)) * L[2]; ctx.fillStyle = "rgba(" + L[1] + "," + Math.max(0, a) + ")"; ctx.beginPath(); ctx.ellipse(L[0] + Math.sin(i * 5.1 + Z.tv * 0.7) * l * 0.5, y, l * (0.6 + 0.4 * Math.sin(i * 1.7 + Z.tv)), 1.1 + u, 0, 0, 6.3); ctx.fill(); }
        const ec = 2 + 2 * Math.sin(Z.tv * 0.8); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.8; ctx.beginPath(); for (let x = 0; x <= W; x += 10) { const y = y1 - 6 + ec + 2 * Math.sin(x * 0.045 + Z.tv * 0.5); ctx[x ? "lineTo" : "moveTo"](x, y); } ctx.stroke();
        if (T.lieu !== "lune") { ctx.strokeStyle = T.lieu === "plage" ? "#FFFFFF" : "#3A1A58"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; for (let i = 0; i < 3; i++) { const x = (calme ? 90 + i * 70 : (Z.tv * (9 + i * 3) + i * 130) % (W + 60) - 30), y = 80 + i * 13 + 4 * Math.sin(Z.tv + i), b = 2.6 * Math.sin(Z.tv * 5 + i * 2); ctx.beginPath(); ctx.moveTo(x - 7, y - b); ctx.quadraticCurveTo(x - 3, y - 3, x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 7, y - b); ctx.stroke(); } }
      } else if (T.lieu === "froid") for (const x of [-2.6, 2.6]) { const p = proj(x, 8.2, 11.6); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(calme ? 0.4 : Z.tv * 7); ctx.fillStyle = "rgba(220,240,252,.8)"; for (let i = 0; i < 4; i++) { ctx.rotate(1.5708); ctx.beginPath(); ctx.ellipse(6.4, 0, 5.4, 2.4, 0.5, 0, 6.3); ctx.fill(); } ctx.restore(); }
      else if (T.lieu === "arene") {
        // L'écran géant : le score du match, entre deux logos.
        ctx.fillStyle = "#0A0330"; ctx.strokeStyle = "#7B5CFF"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(112, 54, 136, 50, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(123,92,255,.2)"; for (let y = 57; y < 102; y += 3) ctx.fillRect(115, y, 130, 1); texte(ctx, s.pour + "", 156, 80, 29, "#FFE27A"); texte(ctx, s.contre + "", 204, 80, 29, "#E7DEFF"); texte(ctx, "·", 180, 78, 26, C); texte(ctx, "FINALE", 180, 62, 8, "#8FE3FF"); if (Z.logoPret) { ctx.fillStyle = C; for (const x of [130, 230]) { ctx.beginPath(); ctx.arc(x, 81, 12, 0, 6.3); ctx.fill(); ctx.drawImage(logo, x - 11, 70, 22, 22); } }
      }
    }
    const cone = (x0, y0, x1, y1, l, c, a) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 3, y0); ctx.lineTo(x0 + 3, y0); ctx.lineTo(x1 + l, y1); ctx.lineTo(x1 - l, y1); ctx.fill(); };
    function lumiere() {
      ctx.save(); ctx.globalCompositeOperation = "lighter"; const w = calme ? 0 : Z.tv;
      if (T.lieu === "gymnase") for (let i = 0; i < 4; i++) cone(52 + i * 72, 78, 120 + i * 80, 480, 44, "255,240,190", 0.17);
      if (T.lieu === "nuit") { const L = [["255,60,170", 60], ["70,240,225", 150], ["123,92,255", 230], ["255,200,80", 310]]; L.forEach(([c, x], i) => cone(x, 50, x + 90 * Math.sin(w * 0.6 + i * 1.7), 520, 46, c, 0.2)); }
      if (T.lieu === "arene") for (let i = 0; i < 5; i++) cone(20 + i * 80, 50, 180 + (i - 2) * 60 + 26 * Math.sin(w * 0.5 + i), 540, 52, i % 2 ? "255,240,200" : "190,160,255", 0.15 + 0.12 * eclat);
      if (T.lieu === "couchant") halo(ctx, 180, HZ - 6, 230, "255,150,70", 0.3); if (T.lieu === "toit") halo(ctx, 326, 120, 230, "255,205,140", 0.3); if (T.lieu === "plage") halo(ctx, 300, 92, 200, "255,250,210", 0.22); if (T.lieu === "lune") halo(ctx, 262, 88, 170, "150,175,255", 0.24);
      if (eclat > 0.01) halo(ctx, 180, 210, 330, eclatC, 0.4 * eclat); ctx.restore();
      if (!calme) {
        if (T.lieu === "froid") { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const f of flocons) { ctx.beginPath(); ctx.arc((f[0] + 14 * Math.sin(Z.tv * 0.8 + f[3]) + W) % W, 50 + (f[1] + Z.tv * 24 * f[2]) % (H - 50), f[2], 0, 6.3); ctx.fill(); } for (let i = 0; i < 5; i++) { ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.beginPath(); ctx.ellipse((i * 95 + Z.tv * 12) % (W + 160) - 80, 330 + i * 52, 90, 15, 0, 0, 6.3); ctx.fill(); } }
        else if (T.lieu === "gymnase") { ctx.fillStyle = "rgba(255,246,210,.6)"; for (const f of flocons) { ctx.beginPath(); ctx.arc((f[0] + Z.tv * 4 * f[2]) % W, 70 + (f[1] * 0.7 + 10 * Math.sin(Z.tv * 0.6 + f[3])) % 400, f[2] * 0.6, 0, 6.3); ctx.fill(); } }
        else if (T.vent && s.vent) { ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1.2; ctx.lineCap = "round"; const d = s.vent > 0 ? 1 : -1, v = 60 + 120 * Math.abs(s.vent); for (let i = 0; i < 9; i++) { const f = flocons[i], x = d > 0 ? (f[0] + Z.tv * v * (0.7 + f[2] * 0.3)) % (W + 60) - 30 : W + 30 - (f[0] + Z.tv * v * (0.7 + f[2] * 0.3)) % (W + 60), y = 200 + f[1] * 0.6 % 370; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d * (12 + 12 * Math.abs(s.vent)), y - 1); ctx.stroke(); } }
      }
    }
    function etincelles(dt) {
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.vy -= 7 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a -= dt / g.d; if (g.a <= 0 || g.y < 0) { grains.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z); ctx.fillStyle = "rgba(" + g.c + "," + Math.min(1, g.a * 1.4) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.7, p[2] * g.r), 0, 6.3); ctx.fill(); }
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i]; o.t += dt; const u = o.t / o.d; if (u >= 1) { ondes.splice(i, 1); continue; } const p = proj(o.x, o.y, o.z); ctx.strokeStyle = "rgba(" + o.c + "," + (1 - u) * 0.9 + ")"; ctx.lineWidth = 3.4 * (1 - u) + 0.6; if (o.y < 0.2) disque(o.x, o.z, o.r * doux(u) + 0.15, null, ctx.strokeStyle, ctx.lineWidth); else { ctx.beginPath(); ctx.arc(p[0], p[1], p[2] * (0.35 + o.r * doux(u)), 0, 6.3); ctx.stroke(); if (o.etoile) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], p[2] * 2.6, o.c, 0.55 * (1 - u)); ctx.restore(); for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r1 = p[2] * (0.5 + o.r * u), r2 = r1 + p[2] * 0.55 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1); ctx.lineTo(p[0] + Math.cos(a) * r2, p[1] + Math.sin(a) * r2); ctx.stroke(); } } } }
      for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(Z.tv * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(Z.tv * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(Z.tv * 5 + c[4])) + 0.6); ctx.restore(); }
    }
    const gerbe = (x, y, z, n, c, v, d) => { if (calme) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const a = h() * 6.3, w = v * (0.3 + h() * 0.7); grains.push({ x, y: y + 0.05, z, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 1 + h() * v * 1.1, a: 1, d: d || 0.7, r: 0.03 + h() * 0.05, c }); } };

    /* --- Le tableau, les consignes, la fiche --- */
    function tableau() {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, 48); ctx.fillStyle = "rgba(255,251,242,.14)"; ctx.fillRect(0, 47, W, 1); texte(ctx, "Vous", 14, 13, 11, C, "left"); texte(ctx, T.E.nom, W - 14, 13, 11, C, "right"); texte(ctx, s.pour + "", 14, 32, 24, Y, "left"); texte(ctx, s.contre + "", W - 14, 32, 24, P, "right");
      const nb = T.but, x0 = 180 - (nb - 1) * 7.5; for (let i = 0; i < nb; i++) { for (const [y, k, c] of [[13, s.pour, Y], [24, s.contre, P]]) { ctx.beginPath(); ctx.arc(x0 + i * 15, y, 4, 0, 6.3); ctx.fillStyle = i < k ? c : "rgba(255,251,242,.16)"; ctx.fill(); } } texte(ctx, "premier à " + nb, 180, 38, 9.5, "rgba(255,251,242,.8)");
      if (s.ph !== "fiche") { const g = s.ph === "prepN" || s.ph === "servN" || (s.sert > 0 && T.service); ctx.fillStyle = "#5CF0A0"; ctx.beginPath(); ctx.arc(g ? 52 : W - 52, 32, 3.4, 0, 6.3); ctx.fill(); } if (s.serie > 1) pastille("série " + s.serie, 32, 9.5, O, N, 84); if (T.vent && s.vent) { const a = Math.abs(s.vent), d = s.vent > 0 ? 1 : -1; ctx.fillStyle = "rgba(38,7,109,.72)"; ctx.beginPath(); ctx.roundRect(8, 54, 74, 20, 10); ctx.fill(); texte(ctx, "vent", 28, 64.5, 10, C); ctx.strokeStyle = Y; ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = "round"; const m = 60, l = 5 + 5 * a; ctx.beginPath(); ctx.moveTo(m - d * l, 64); ctx.lineTo(m + d * l, 64); ctx.moveTo(m + d * (l - 4), 60); ctx.lineTo(m + d * l, 64); ctx.lineTo(m + d * (l - 4), 68); ctx.stroke(); }
    }
    // Les trois temps, en bas : où l'on en est, et la qualité de chacun.
    function temps3() {
      const actif = s.ph === "recoit" ? 0 : s.ph === "passe" ? 1 : s.ph === "smash" ? 2 : -1, Q = [s.qR, s.qP, s.qS], NOMS = ["Réception", "Passe", "Smash"], CO3 = ["#C9C2DE", "#8FE3C0", "#FFE27A"]; ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(6, H - 66, W - 12, 60, 16); ctx.fill();
      for (let i = 0; i < 3; i++) { const x = 14 + i * 112, q = Q[i]; ctx.fillStyle = q >= 0 ? CO3[q] : i === actif ? C : "rgba(255,251,242,.13)"; ctx.beginPath(); ctx.roundRect(x, H - 60, 108, 21, 10.5); ctx.fill(); if (i === actif) { ctx.strokeStyle = O; ctx.lineWidth = 2.4; ctx.stroke(); } texte(ctx, (i + 1) + " " + NOMS[i] + (q === 2 ? " ★" : ""), x + 54, H - 49, 11.5, q >= 0 || i === actif ? N : "rgba(255,251,242,.7)"); }
      let t = "", c = C; if (s.ph === "recoit") { t = tactile ? "Glissez le doigt jusqu'à l'anneau au sol" : "Amenez le joueur orange dans l'anneau au sol"; if (Math.abs(s.vol.b[0]) > HW || s.vol.b[2] < -HD) t = "Elle sort : laissez-la passer"; else if (s.vol.type === "feinte") t = "Feinte adverse : vite, vers l'avant"; } else if (s.ph === "passe") t = "Anneau fermé : à gauche, au centre ou à droite"; else if (s.ph === "smash") t = s.T.bloc ? "Anneau fermé : visez hors de l'ombre du contre" : "Anneau fermé : touchez le terrain d'en face"; else if (s.ph === "servN" || s.ph === "prepN") t = "Service : anneau fermé, touchez où viser"; else if (s.ph === "passA" && T.contre) { t = s.tipA ? "Bras souple, anneau rose : feinte, ne sautez pas" : "Contre : touchez l'attaquant quand il frappe"; c = Y; } else if (s.ph === "attaque" || s.ph === "recA" || s.ph === "passA") t = "Replacez-vous : ils vont attaquer"; else if (s.ph === "servA") t = "Service adverse : préparez la réception"; else if (s.ph === "point") t = s.gain || (s.gagnant > 0 ? "Point pour vous" : "Point pour les " + T.E.nom);
      if (t) texte(ctx, t, 180, H - 22, t.length > 44 ? 11.6 : 12.8, c);
    }
    const plier = (t, max) => { const L = [""]; for (const m of t.split(" ")) { if ((L[L.length - 1] + " " + m).trim().length > max) L.push(""); L[L.length - 1] = (L[L.length - 1] + " " + m).trim(); } return L; };
    function fiche() {
      ctx.fillStyle = "rgba(12,2,46,.5)"; ctx.fillRect(0, 48, W, H); ctx.fillStyle = "rgba(38,7,109,.96)"; ctx.beginPath(); ctx.roundRect(12, 58, 336, 510, 20); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, "Trois temps, un seul geste : toucher", 180, 82, 16, Y);
      const doigt = (x, y, b) => { ctx.fillStyle = "rgba(255,251,242,.3)"; ctx.beginPath(); ctx.arc(x, y, b ? 11 : 14, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 6.3); ctx.fill(); ctx.stroke(); }, bal = (x, y, r) => ctx.drawImage(Z.BAL, x - r, y - r, 2 * r, 2 * r), u = calme ? 0.9 : Z.tv / 1.9 % 1, L = [["1  Réception", tactile ? "Glissez le doigt jusqu'à l'anneau : la poche va tomber là." : "Souris ou flèches : amenez le joueur orange dans l'anneau.", "#F0D49C"], ["2  Passe", "Quand l'anneau se referme : à gauche, au centre ou à droite, loin du contre.", "#CFC2F7"], ["3  Smash", "Quand l'anneau se referme : touchez le terrain d'en face. Tout près du filet, c'est une feinte.", "#F9B98E"]];
      L.forEach(([a, b, c], i) => {
        const y = 100 + i * 96; ctx.fillStyle = "rgba(255,251,242,.08)"; ctx.beginPath(); ctx.roundRect(22, y, 316, 88, 14); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(28, y + 6, 104, 76, 10); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(28, y + 6, 104, 76); ctx.translate(28, y + 6);
        const anneauF = (x, y2, r) => { const v = u > 0.78 && u < 0.92; ctx.strokeStyle = N; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y2, r, 0, 6.3); ctx.stroke(); ctx.strokeStyle = v ? "#5CF0A0" : C; ctx.lineWidth = 2.6; ctx.stroke(); };
        if (!i) { ctx.strokeStyle = N; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.ellipse(74, 58, 17, 8, 0, 0, 6.3); ctx.stroke(); ctx.strokeStyle = Y; ctx.lineWidth = 2.6; ctx.stroke(); bal(74, 10 + 40 * u, 9); const x = 24 + 50 * doux(u * 1.5); ctx.fillStyle = O; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(x - 7, 44, 14, 17, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#A5DDF0"; ctx.beginPath(); ctx.arc(x, 39, 7, 0, 6.3); ctx.fill(); ctx.stroke(); doigt(x + 6, 64, 1); }
        else if (i === 1) { for (const k of [-1, 0, 1]) { const x = 52 + k * 34; ctx.fillStyle = k < 0 ? Y : N; ctx.strokeStyle = N; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, 18, 9, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = k < 0 ? N : Y; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + k * 3 - 3, 19); ctx.lineTo(x + k * 3, 14); ctx.lineTo(x + k * 3 + 3, 19); ctx.stroke(); } bal(52, 50, 8); anneauF(52, 50, 11 + 20 * Math.max(0, 0.85 - u)); ctx.fillStyle = R; ctx.beginPath(); ctx.roundRect(78, 30, 14, 24, 7); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.stroke(); if (u > 0.76) doigt(20, 58, 1); }
        else { ctx.fillStyle = "#FFF0CD"; ctx.beginPath(); ctx.moveTo(26, 8); ctx.lineTo(78, 8); ctx.lineTo(92, 44); ctx.lineTo(12, 44); ctx.fill(); ctx.fillStyle = "rgba(38,7,109,.4)"; ctx.beginPath(); ctx.moveTo(46, 44); ctx.lineTo(66, 44); ctx.lineTo(76, 8); ctx.lineTo(46, 8); ctx.fill(); ctx.fillStyle = "rgba(236,190,50,.9)"; ctx.beginPath(); ctx.ellipse(32, 18, 8, 5, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 8; x < 98; x += 6) { ctx.moveTo(x, 40); ctx.lineTo(x, 52); } ctx.stroke(); ctx.fillStyle = C; ctx.fillRect(6, 38, 92, 3); bal(62, 58, 8); anneauF(62, 58, 11 + 18 * Math.max(0, 0.85 - u)); if (u > 0.76) doigt(32, 20, 1); }
        ctx.restore(); texte(ctx, a, 142, y + 18, 14.5, Y, "left"); plier(b, 30).forEach((l, k) => texte(ctx, l, 142, y + 36 + k * 14, 11.6, C, "left"));
      });
      texte(ctx, "Pour scorer plus haut", 180, 402, 14, Y); [["★", "Trois temps parfaits, anneau bien vert"], ["◎", "Finir dans la cible dorée"], ["+", "Gagner des points d'affilée, sans en céder"], ["≠", "Varier : smash, feinte, contre, service"]].forEach(([a, b], i) => { const y = 424 + i * 20; ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(46, y, 8, 0, 6.3); ctx.fill(); texte(ctx, a, 46, y + 0.5, 11, N); texte(ctx, b, 62, y + 0.5, 12, C, "left"); }); if (!tactile) texte(ctx, "Clavier : flèches pour viser ou courir, Espace pour toucher", 180, 505, 10.5, P);
      const k = 1 + (calme ? 0 : 0.03 * Math.sin(Z.tv * 4)); ctx.save(); ctx.translate(180, 534); ctx.scale(k, k); ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(-116, -17, 232, 34, 17); ctx.fill(); texte(ctx, tactile ? "Touchez pour jouer" : "Clic ou Espace pour jouer", 0, 1, 15, N); ctx.restore();
    }

    /* --- Les commandes : toucher l'endroit --- */
    let doigt = null, souris = null; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    const chez = p => p.y < YFIL - 3 ? sol(p.x, p.y) : { x: (p.x - 180) / 150 * 3.7, z: 6.4 }, zoneDe = p => p.x < 128 ? -1 : p.x > 232 ? 1 : 0;
    const guide = p => { const q = sol(p.x, Math.max(p.y, YFIL + 6)); return guider(s, q.x, q.z); };
    function agir(p) { if (s.ph === "fiche") { if (Z.tv > 0.35) lancer(s); return; } if (s.ph === "passe") return toucher(s, { zone: zoneDe(p) }); if (/smash|servN/.test(s.ph)) { const c = chez(p); return toucher(s, c); } if (s.ph === "passA" && T.contre && p.y < YFIL + 8) return toucher(s, { haut: true }); return false; }
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos) return; const p = pt(e); if (e.pointerType === "mouse") souris = p; else if (!doigt) { doigt = Object.assign(p, { id: e.pointerId }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } } const g = guidable(s) && p.y > YFIL; if (g && doigt) doigt.g = 1; agir(p); if (g && e.pointerType !== "mouse") guide(p); };
    const bouge = e => { if (clos) return; const p = pt(e); if (e.pointerType === "mouse") { souris = p; if (/smash|servN/.test(s.ph) && !s.tap) { const c = chez(p); s.vise.main = 1; viser(s, c.x, c.z); } if (s.ph === "passe" && !s.tap) s.zone = zoneDe(p); } else if (doigt && doigt.id === e.pointerId) { doigt.x = p.x; doigt.y = p.y; if (guidable(s) && p.y > YFIL) doigt.g = 1; if (s.tap && /smash|servN/.test(s.ph)) { const c = chez(p); viser(s, c.x, c.z); } } };
    const enHaut = e => { if (doigt && doigt.id === e.pointerId) doigt = null; }, sort = () => { souris = null; };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };
    const enfonce = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; touches[k] = 1; if (FL[k]) { souris = null; s.vise.main = 1; if (s.ph === "passe" && !s.tap) s.zone = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0; return; }
      if (s.ph === "fiche") lancer(s); else if (s.ph === "passe") toucher(s, { zone: s.zone }); else if (/smash|servN/.test(s.ph)) toucher(s, { x: s.vise.x, z: s.vise.z }); else toucher(s, { haut: true });
    };
    const leve = e => { delete touches[e.key]; }, lache = () => { for (const k in touches) delete touches[k]; doigt = souris = null; }, non = e => e.preventDefault();
    cv.addEventListener("pointerdown", enBas); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", enHaut); cv.addEventListener("pointercancel", enHaut); cv.addEventListener("pointerleave", sort); cv.addEventListener("contextmenu", non); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { cv.removeEventListener("pointerdown", enBas); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", enHaut); cv.removeEventListener("pointercancel", enHaut); cv.removeEventListener("pointerleave", sort); cv.removeEventListener("contextmenu", non); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function commandes(dt) {
      const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dz = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0);
      if (guidable(s)) { if (dx || dz) guider(s, s.R.x + dx * 1.3, s.R.z + dz * 1.3); else if (doigt && doigt.g) guide(doigt); else if (souris && souris.y > YFIL && s.ph !== "servA") guide(souris); } else if (/smash|servN/.test(s.ph) && !s.tap && (dx || dz)) viser(s, s.vise.x + dx * 7 * dt, s.vise.z + dz * 7 * dt);
    }

    /* --- Une image --- */
    function dessiner(dt) {
      Z.tv += dt; if (Z.tv > garde) { garde = Z.tv + 1.5; if (perdu(DEC.fond, 300, 900)) { delete PEINTS[T.lieu]; DEC = peindre(T.lieu); } if (perdu(Z.BAL, 64, 64)) Z.BAL = spherePoche(Z.logoPret ? logo : null); } eclat = Math.max(0, eclat - dt * 1.3); joie = Math.max(0, joie - dt * 0.75); fondVivant();
      cibleOr(); ombreContre(); for (const p of s.O) ombre(p, TAILLE[T.eq] || 1); for (const p of s.nous) ombre(p, 1); repereR(); anneauChute(); ombrePoche(); mire();
      const Q = s.O.map(p => [p.z, () => perso(p, false, dt)]).concat(s.nous.map(p => [p.z, () => perso(p, true, dt)])); Q.push([0, filet]); if (s.b && s.ph !== "point" && s.ph !== "pause") Q.push([s.b[2] + (s.ph === "servA" || s.ph === "recA" || s.ph === "passA" ? -0.3 : 0), () => poche(dt)]); Q.sort((a, b) => b[0] - a[0]); for (const q of Q) q[1]();
      etincelles(dt); lumiere(); if (s.ph === "fiche") { tableau(); fiche(); return; } zones(); anneau(); tableau(); temps3();
      if (!clos && s.msg && s.t - s.msgT < (s.ph === "point" ? 1.2 : 0.75)) { const grand = s.ph === "point" || s.msgC === 3; pastille(s.msg, 126 - (calme ? 0 : 5 * (s.t - s.msgT)), grand ? 18 : 13, s.msgC >= 3 ? "rgba(236,200,70,.97)" : s.msgC === 2 ? "rgba(30,130,85,.95)" : s.msgC < 0 ? "rgba(185,50,35,.95)" : "rgba(38,7,109,.88)", s.msgC >= 3 ? N : C); if (s.ph === "point" && s.gain) pastille(s.gain, 158, 11.5, "rgba(38,7,109,.9)", Y); }
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(44, 176, 272, 104, 20); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.reussi ? "Match gagné !" : "Match perdu", 180, 206, 26, s.reussi ? "#5CF0A0" : Y); texte(ctx, s.pour + " à " + s.contre, 180, 236, 21, C); texte(ctx, s.reussi ? (s.contre ? "contre les " + T.E.nom : "sans céder un seul point") : "Les " + T.E.nom + " : " + T.E.mot, 180, 262, 11.5, P); }
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, x, y, z, q } = e, or = "255,224,110", bl = "255,255,255";
        if (nom === "recu") { ondes.push({ x, y, z, t: 0, d: 0.4, r: 0.7, c: q === 2 ? or : bl, etoile: q === 2 && !calme }); gerbe(x, 0, z, q ? 5 : 16, LI.grain, q ? 1.4 : 2.6); vib(q === 2 ? "ok" : "tic"); }
        else if (nom === "passe") { ondes.push({ x, y, z, t: 0, d: 0.35, r: 0.6, c: q === 2 ? or : bl, etoile: q === 2 && !calme }); vib(q === 2 ? "ok" : "tic"); }
        else if (nom === "smash" || nom === "feinte" || nom === "rendu" || nom === "service") { ondes.push({ x, y, z, t: 0, d: q === 3 ? 0.6 : 0.4, r: q === 3 ? 2 : q >= 2 ? 1.2 : 0.7, c: q >= 2 ? or : bl, etoile: q >= 2 && !calme }); if (q === 3) { eclat = calme ? 0 : 0.8; eclatC = or; vib("boum"); } else if (z < 0) vib(nom === "smash" ? "coup" : "tic"); }
        else if (nom === "attaqueA" || nom === "passeA" || nom === "defendu") { ondes.push({ x, y, z, t: 0, d: 0.35, r: nom === "attaqueA" ? 0.9 : 0.5, c: bl }); if (nom === "defendu") gerbe(x, 0, z, 6, LI.grain, 1.4); }
        else if (nom === "saut") gerbe(x, 0, z, 5, LI.grain, 1.2); else if (nom === "bloc") { Z.netT = Z.tv; Z.netX = x; ondes.push({ x, y, z, t: 0, d: 0.45, r: 1.1, c: q === 2 ? or : "255,140,110", etoile: !calme }); vib("coup"); }
        else if (nom === "pour" || nom === "perdu") { ondes.push({ x, y: 0, z, t: 0, d: 0.6, r: 1.2, c: nom === "pour" ? or : bl }); gerbe(x, 0, z, 26, LI.grain, 2.6, 0.9); if (nom === "pour") { joie = 1; eclat = calme ? 0 : Math.max(eclat, 0.75); eclatC = LI.lum; vib(q ? "bravo" : "ok"); } else vib("rate"); }
        else if (nom === "or") { gerbe(x, 0, z, 22, "255,214,80", 3, 1.1); ondes.push({ x, y: 0, z, t: 0, d: 0.9, r: 2, c: "255,214,80" }); }
      }
    }
    if (!opt.fiche) lancer(s); if (opt.onScore) { direct = 0; opt.onScore(0); }
    const arret = boucle(dt => {
      if (!clos) {
        commandes(dt); pas(s, dt); reagir(); if (opt.onScore) { const v = score(s); if (v !== direct) { direct = v; opt.onScore(v); } }
        if (s.fini) {
          clos = true; lache(); const st = s.stats; if (s.reussi) { joie = 1.6; vib("bravo"); if (!calme) for (let i = 0; i < 60; i++) confettis.push([h() * W, -h() * 300 + 40, TENUES[i % 8], 90 + h() * 90, h() * 6.3]); } else vib("fin");
          const detail = (s.reussi ? "Gagné " : "Perdu ") + s.pour + " à " + s.contre + " contre les " + T.E.nom + ", " + [pl(st.smashs, "smash gagnant", "smashs gagnants"), st.feintes ? pl(st.feintes, "feinte", "feintes") : "", st.contres ? pl(st.contres, "contre", "contres") : "", st.parfaits ? pl(st.parfaits, "enchaînement parfait", "enchaînements parfaits") : "", st.serie > 1 ? "série de " + st.serie : ""].filter(Boolean).join(", ");
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.reussi, score: score(s), detail, stats: Object.assign({}, st) }); }, 1900);
        }
      }
      dessiner(dt);
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  /* ================= Les règles illustrées (contrat : outils/arcade/CONTRAT.md) =================
     Chaque carte est un instant de match rejoué avec les pinceaux du jeu, vu de près : cam = [centre x, centre y du terrain dessiné, agrandissement].
     Tout se déduit de l'instant u (s) : ni partie, ni hasard, ni minuterie. Le geste tombe à 1,2 s, image montrée en mouvement réduit. */
  let ATELIER = null;
  const atelier = () => {
    if (ATELIER) return ATELIER; const logo = new Image(), Z = ATELIER = { tv: 0, netT: -9, netX: 0, tour3: 0, trace: [], h: () => 0.4, calme: false, tactile: true, logo, logoPret: false, BAL: spherePoche(null) };
    logo.onload = () => { Z.logoPret = true; Z.BAL = spherePoche(logo); }; logo.src = ICI + "../../img/menu-pharmacogames.webp"; return Z;
  };
  const PRES = [180, 416, 0.72], FILET = [180, 352, 0.7], FACE = [180, 292, 0.86];   // votre camp, le filet et la passe, le camp d'en face
  // Le doigt : rond clair cerclé de violet, plus petit quand il appuie ; L : sa trace.
  function doigtR(g, x, y, appui, L) {
    g.save(); g.lineCap = g.lineJoin = "round"; if (L && L.length > 1) for (const [c, l] of [["rgba(38,7,109,.5)", 7], ["rgba(255,251,242,.85)", 3.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); L.forEach((q, i) => g[i ? "lineTo" : "moveTo"](q[0], q[1])); g.stroke(); }
    const r = appui ? 7 : 10; if (appui) { g.fillStyle = "rgba(255,251,242,.35)"; g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.stroke(); }
    g.fillStyle = "rgba(255,251,242,.94)"; g.strokeStyle = "#5B2FC9"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke(); g.restore();
  }
  function verdict(g, x, y, bon, k) {
    if (k <= 0) return; g.save(); g.translate(x, y); g.scale(Math.min(1, k), Math.min(1, k)); g.fillStyle = bon ? "#1E8255" : "#B93223"; g.strokeStyle = "#FFFBF2"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 11, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 3.4; g.lineCap = g.lineJoin = "round"; g.beginPath();
    if (bon) { g.moveTo(-5, 0.5); g.lineTo(-1.4, 4.4); g.lineTo(5.4, -4); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore();
  }
  // Une flèche pointillée en arc, de a à b (points de la carte).
  function arc(g, a, b, haut, c) {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - haut], t = Math.atan2(b[1] - m[1], b[0] - m[0]); g.save(); g.lineCap = g.lineJoin = "round"; for (const [k, l] of [["rgba(38,7,109,.75)", 5.4], [c || "#FFE27A", 2.8]]) { g.strokeStyle = k; g.lineWidth = l; g.setLineDash([5, 5.5]); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], b[0], b[1]); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b[0] - 7 * Math.cos(t - 0.6), b[1] - 7 * Math.sin(t - 0.6)); g.lineTo(b[0], b[1]); g.lineTo(b[0] - 7 * Math.cos(t + 0.6), b[1] - 7 * Math.sin(t + 0.6)); g.stroke(); } g.restore();
  }
  // Une vue du terrain dans un cadre de la carte. scene(s, u) règle le match ; dessus(g, E, s, u) ajoute doigt, coche et flèches, E donnant le point de la carte.
  function vue(g, n, cadre, cam, u, scene, dessus) {
    const [x0, y0, l, h] = cadre, [cx, cy, z] = cam, Z = atelier(), s = creer(n, 7), LI = LIEUX[s.T.lieu], DEC = peindre(s.T.lieu); Z.tv = u + 1; Z.tour3 = u * 2.4; Z.netT = -9; Z.trace.length = 0; s.t = u; s.ph = "";
    scene(s, u, Z); s.O = s.O.filter(p => p.vu); s.nous = s.nous.filter(p => p.vu); const Q = pinceaux(g, s, Z), E = (x, y, d) => { const p = proj(x, y, d); return [x0 + l / 2 + (p[0] - cx) * z, y0 + h / 2 + (p[1] - cy) * z]; };
    g.save(); g.beginPath(); g.rect(x0, y0, l, h); g.clip(); g.fillStyle = LI.jeu[0]; g.fillRect(x0, y0, l, h); g.save(); g.translate(x0 + l / 2, y0 + h / 2); g.scale(z, z); g.translate(-cx, -cy); g.drawImage(DEC.fond, 0, 0, W, H); if (cy - h / z / 2 < 215) g.drawImage(DEC.foule, 0, 0, W, 340);
    Q.cibleOr(); Q.ombreContre(); for (const p of s.O) Q.ombre(p, TAILLE[s.T.eq] || 1); for (const p of s.nous) Q.ombre(p, 1); if (s.ph === "recoit") Q.repereR(); Q.anneauChute(); Q.ombrePoche();
    const pas = p => p.j ? 0 : 1, L = s.O.map(p => [p.z, () => Q.perso(p, false, pas(p))]).concat(s.nous.map(p => [p.z, () => Q.perso(p, true, pas(p))]), [[0, Q.filet]]); if (s.b) L.push([s.b[2] + (s.ph === "passA" ? -0.3 : 0), () => Q.poche(0)]); L.sort((a, b) => b[0] - a[0]).forEach(q => q[1]());
    Q.zones(); Q.anneau(); g.restore(); if (dessus) dessus(g, E, s, u); g.restore();
  }
  // La poche sur sa trajectoire, à t secondes du départ, avec sa traînée.
  function envol(s, Z, a, b, T, type, t, w) { voler(s, a, b, T, type, w); const v = s.vol; v.t = borne(t, 0, T); s.b = ou(v, v.t); Z.trace.length = 0; for (let i = 8; i > 0; i--) { const q = proj(...ou(v, Math.max(0, v.t - i * 0.02))); Z.trace.push([q[0], q[1], q[2] * RAY]); } }
  const place = (p, x, z, pose, cote) => { p.x = x; p.z = z; p.vx = p.vz = 0; p.y = 0; p.pose = pose || "pret"; if (cote) p.cote = cote; return p; };
  // Une course de (x0, z0) à (x1, z1), de t0 à t1 : jambes en mouvement tant qu'il avance.
  const courir = (p, x0, z0, x1, z1, t0, t1, u) => { const k = doux((u - t0) / (t1 - t0)); place(p, mel(x0, x1, k), mel(z0, z1, k)); if (k > 0 && k < 1) { p.vx = (x1 - x0) / (t1 - t0); p.vz = (z1 - z0) / (t1 - t0); p.ph = u * 11; } return p; };
  const saut = (p, u, t0, d, h) => { const k = (u - t0) / d; p.y = k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0; };
  const vus = (...L) => { for (const p of L) p.vu = 1; };   // seuls ceux que la scène place sont dessinés
  const GESTE = 1.2, ARRET = 0.35;   // l'anneau se ferme à GESTE, l'image s'attarde ARRET secondes, puis le coup part
  const gele = u => u < GESTE ? u : GESTE, apres = u => u - GESTE - ARRET;

  /* --- Les scènes --- */
  // Réception : le joueur orange court dans l'anneau. o : but, départ, vent, voile, feinte, glisse.
  function sceneRecoit(o) {
    const B2 = o.but || [1.7, REG.yRec, -4.6], D = o.depart || [-2, -5.4], T = o.T || 1.34, t1 = o.arrive || 1.05, w = o.w || 0;
    return [(s, u, Z) => {
      const r = s.R; vus(r); if (o.voile !== undefined) s.T.voile = o.voile; s.vent = w; const dans = u < T;
      if (dans) { s.ph = "recoit"; envol(s, Z, o.de || [-0.6, 3.6, 2], B2, T, o.type || "attaque", u, w); } else envol(s, Z, B2, [B2[0] * 0.3, 3.4, -2.4], 1.12, "reception", u - T);
      const c = w ? chuteVue({ b: B2, w, t: Math.max(0, u - 0.12), T }) : { x: B2[0], z: B2[2] }; courir(r, D[0], D[1], B2[0], B2[2], 0.15, t1, u); if (w) { const k = doux((u - 0.1) / 0.6); r.x = mel(D[0], c.x, k); r.z = mel(D[1], c.z, k); } if (u > T - 0.18 && u < T + 0.7) r.pose = "manchette";
    }, (g, E, s, u) => {
      const r = s.R, p = E(r.x, 0, r.z), L = []; for (let i = 0; i <= 14; i++) { const v = u * i / 14, k = doux((v - (w ? 0.1 : 0.15)) / (w ? 0.6 : t1 - 0.15)), c = w ? chuteVue({ b: B2, w, t: Math.max(0, v - 0.12), T }) : { x: B2[0], z: B2[2] }, q = E(mel(D[0], c.x, k), 0, mel(D[1], c.z, k)); L.push([q[0], q[1] + 7]); }
      if (o.sous) o.sous(g, E, s, u); if (u < T + 0.15) doigtR(g, p[0], p[1] + 7, u > 0.12, L); verdict(g, Math.min(146, p[0] + 26), p[1] - 44, true, (u - T - 0.1) * 6); if (o.sur) o.sur(g, E, s, u);
    }];
  }
  // Passe : l'anneau se ferme sur les mains du passeur, le doigt choisit un côté. o : zone, contreurs [x, …], interdit (zone barrée).
  function scenePasse(o) {
    const z = o.zone, A0 = [-0.6, 0.6, -4.4], B2 = [0.4, REG.yPas, -2.5], C2 = [z * REG.xSm, REG.ySm, -REG.zSm];
    return [(s, u, Z) => {
      vus(s.P, s.A); s.zone = z; if (u < GESTE + ARRET) { s.ph = "passe"; s.choisi = u > GESTE - 0.12; envol(s, Z, A0, B2, GESTE, "reception", gele(u)); } else envol(s, Z, B2, C2, 1.05, "passe", apres(u));
      place(s.P, B2[0], B2[2] - 0.1, u > 0.7 && u < GESTE + ARRET + 0.4 ? "passe" : "pret"); courir(s.A, -1.2, -4.4, C2[0] - 0.12, C2[2] - 0.35, GESTE + ARRET, GESTE + ARRET + 0.8, u); if (apres(u) > 0.7) { s.A.pose = "arme"; saut(s.A, apres(u), 0.7, 0.76, 0.95); }
      (o.contreurs || []).forEach((x, i) => { const p = s.O[i]; vus(p); const k = o.suivent ? doux((apres(u) - 0.65) / 0.7) : 0; place(p, mel(x, C2[0] + (i ? 0.8 : 0) * -z, k * 0.6), 0.55); if (k > 0 && k < 1) { p.vx = z * 2; p.ph = u * 11; } });
    }, (g, E, s, u) => {
      const p = E(z * REG.xSm, REG.ySm, -REG.zSm); if (o.interdit !== undefined) { const q = E(o.interdit * REG.xSm, REG.ySm, -REG.zSm); verdict(g, q[0], q[1] - (o.interdit === z ? 0 : 1), false, 1); }
      const y = p[1] + 24; if (u < GESTE - 0.12) { const k = doux(u / 0.9); doigtR(g, mel(80, p[0], k), mel(108, y, k), false); } else if (u < GESTE + ARRET + 0.25) doigtR(g, p[0], y, true); if (apres(u) > 0.35) verdict(g, borne(p[0] - z * 26, 14, 146), Math.max(16, p[1] - 4), true, (apres(u) - 0.35) * 6);
    }];
  }
  // Smash : l'anneau se ferme, le doigt touche le terrain d'en face. o : de (x de frappe), vise [x, z], tombe [x, z], defense [[x, z], …], contreurs [x, …], or, w, non [[x, z], …].
  function sceneSmash(o) {
    const A0 = [0.5, REG.yPas, -2.5], B2 = [o.de || 0, REG.ySm, -REG.zSm], V2 = o.vise, F2 = o.tombe || V2, w = o.w || 0, tip = V2[1] < REG.court, Tb = tip ? 1 : 0.62;
    return [(s, u, Z) => {
      const a = s.A; vus(a); s.vent = w; if (o.or) s.or = { x: F2[0], z: F2[1], r: REG.cible }; s.vise = { x: V2[0], z: V2[1], main: 1 };
      if (o.contreurs) { s.bloque = { L: [] }; o.contreurs.forEach((x, i) => { const p = s.O[i]; vus(p); place(p, x, 0.5, u > GESTE - 0.35 && apres(u) < 0.5 ? "contre" : "pret"); saut(p, Math.min(u, GESTE) + Math.max(0, apres(u)), GESTE - 0.3, 0.7, 0.6); s.bloque.L.push(p); }); }
      const D = s.O.slice(o.contreurs ? o.contreurs.length : 0); (o.defense || []).forEach((q, i) => { const p = D[i]; if (!p) return; vus(p); place(p, q[0], q[1]); if (apres(u) > 0.15 && !i) { const k = doux((apres(u) - 0.15) / Tb); p.cote = F2[0] < q[0] ? -1 : 1; p.x = mel(q[0], F2[0], k * 0.5); p.z = mel(q[1], F2[1], k * 0.5); if (apres(u) > Tb - 0.12) p.pose = "plonge"; } });
      if (u < GESTE + ARRET) { s.ph = "smash"; envol(s, Z, A0, B2, GESTE, "passe", gele(u)); } else { s.dernier = { type: tip ? "feinte" : "smash" }; envol(s, Z, B2, [F2[0], RAY * 0.8, F2[1]], Tb, tip ? "feinte" : "smash", apres(u), w * Tb * Tb); if (!w && o.w === undefined) s.vol.w = 0; }
      place(a, B2[0] - 0.12, B2[2] - 0.35, u > GESTE - 0.4 && u < GESTE + ARRET ? "arme" : apres(u) > 0 && apres(u) < 0.45 ? tip ? "place" : "frappe" : "pret"); const k = Math.min(u, GESTE); a.y = u < GESTE + ARRET ? 0.95 * doux((k - 0.75) / 0.42) : 0.95 * (1 - doux(apres(u) / 0.35));
    }, (g, E, s, u) => {
      const q = E(V2[0], 0, V2[1]), f = E(F2[0], 0, F2[1]); for (const n of o.non || []) { const p = E(n[0], 0, n[1]); verdict(g, p[0], p[1], false, 1); } if (o.sur) o.sur(g, E, s, u, q, f);
      if (u < GESTE - 0.1) { const k = doux(u / 0.9); doigtR(g, mel(q[0] < 80 ? 14 : 146, q[0], k), mel(112, q[1], k), false); } else if (u < GESTE + ARRET + 0.2) doigtR(g, q[0], q[1], true);
      const i = (apres(u) - Tb) / 0.5; if (i > 0) { if (i < 1) { g.strokeStyle = o.or ? "rgba(255,226,122," + (1 - i) + ")" : "rgba(255,255,255," + (1 - i) + ")"; g.lineWidth = 3; g.beginPath(); g.ellipse(f[0], f[1], 6 + 22 * i, 3 + 11 * i, 0, 0, 6.3); g.stroke(); } verdict(g, f[0], f[1] - 18, true, i * 3); }
    }];
  }
  // Contre : l'attaquant d'en face frappe ; rose : c'est une feinte, le doigt court au sol au lieu de sauter.
  function sceneContre(o) {
    const A0 = [0, REG.yPas, 2.5], B2 = [0.6, REG.ySm, REG.zSm], F2 = [1.1, REG.yRec, -2.2];
    return [(s, u, Z) => {
      const a = s.O[1], c = s.T.duo ? s.P : s.A; s.tipA = !!o.rose; vus(a); if (u < GESTE + ARRET) { s.ph = "passA"; envol(s, Z, A0, B2, GESTE, "passA", gele(u)); } else if (o.rose) { s.ph = apres(u) < 1.05 ? "recoit" : ""; s.T.voile = 0; envol(s, Z, B2, F2, 1.05, "feinte", apres(u)); } else envol(s, Z, [B2[0], 3, 0], [B2[0] + 0.3, 0.25, 2.2], 0.45, "contre", apres(u));
      place(a, B2[0], B2[2] + 0.35, u > GESTE - 0.4 && u < GESTE + ARRET ? "arme" : apres(u) > 0 && apres(u) < 0.5 ? o.rose ? "place" : "frappe" : apres(u) >= 0.5 && !o.rose ? "triste" : "pret"); const k = Math.min(u, GESTE); a.y = u < GESTE + ARRET ? 0.95 * doux((k - 0.75) / 0.42) : 0.95 * (1 - doux(apres(u) / 0.35));
      if (o.rose) { vus(s.R); courir(s.R, -1.4, -3.5, F2[0], F2[2], 0.7, 2.3, u); if (apres(u) > 0.9) s.R.pose = "manchette"; } else { vus(c); place(c, B2[0], -0.55, u > GESTE - 0.2 && apres(u) < 0.5 ? "contre" : "pret"); c.y = u < GESTE + ARRET ? 0.75 * doux((k - 0.95) / 0.25) : 0.75 * (1 - doux(apres(u) / 0.4)); }
    }, (g, E, s, u) => {
      const p = E(B2[0], REG.ySm - 1.1, B2[2]); if (o.rose) { const r = E(s.R.x, 0, s.R.z), d = E(-1.4, 0, -3.5); if (u < 2.1) verdict(g, p[0] + 25, p[1] + 2, false, 1); if (apres(u) < 1.1) doigtR(g, r[0], r[1] + 5, u > 0.6, u > 0.7 ? [[d[0], d[1] + 5], [r[0], r[1] + 5]] : null); verdict(g, r[0] - 26, r[1] - 26, true, (apres(u) - 1.05) * 6); return; }
      if (u < GESTE - 0.1) { const k = doux(u / 0.9); doigtR(g, mel(136, p[0] + 3, k), mel(110, p[1] + 5, k), false); } else if (u < GESTE + ARRET + 0.2) doigtR(g, p[0] + 3, p[1] + 5, true); const f = E(B2[0] + 0.3, 0, 2.2); verdict(g, f[0] + 24, f[1] - 4, true, (apres(u) - 0.45) * 6);
    }];
  }
  const TOUT = [0, 0, 160, 120];
  const carte = (titre, texte, n, D, cam, S) => ({ titre, texte, dessin: (g, l, h, t) => { vue(g, n, TOUT, cam, (t % D + D) % D, S[0], S[1]); } });
  // Service : à gauche le serveur et son anneau, à droite le camp d'en face où le doigt vise. o : vise, tombe, w (vent), garde (adversaires), cam.
  const carteService = (titre, texte, n, o) => {
    const V2 = o.vise, F2 = o.tombe || V2, A0 = [1.4, 1.2, -7.8], B2 = [1.5, 2.5, -7.75], Tb = 1.15, w = o.w || 0;
    const S = [(s, u, Z) => { vus(s.R); place(s.R, 1.4, -8.15, u < 0.25 ? "tient" : u < GESTE + ARRET ? "arme" : apres(u) < 0.4 ? "frappe" : "pret"); if (u < GESTE + ARRET) { s.ph = "servN"; envol(s, Z, A0, B2, 1.05, "lance", gele(u) - 0.15); } else envol(s, Z, B2, [F2[0], REG.yRec, F2[1]], Tb, "service", apres(u), w); }];
    const R2 = [(s, u, Z) => { o.garde.forEach((q, i) => { vus(s.O[i]); place(s.O[i], q[0], q[1]); }); s.vent = w; if (w) s.or = { x: F2[0], z: F2[1], r: REG.cible }; s.vise = { x: V2[0], z: V2[1], main: 1 }; if (apres(u) > 0) envol(s, Z, B2, [F2[0], RAY * 0.8, F2[1]], Tb, "service", apres(u), w); },
      (g, E, s, u) => { const q = E(V2[0], 0, V2[1]), f = E(F2[0], 0, F2[1]); if (w && u < GESTE + ARRET) arc(g, [q[0] - 4, q[1] - 13], [f[0], f[1] - 7], 14); if (u < GESTE - 0.1) { const k = doux(u / 0.9); doigtR(g, mel(140, q[0], k), mel(110, q[1], k), false); } else if (u < GESTE + ARRET + 0.2) doigtR(g, q[0], q[1], true); verdict(g, f[0], f[1] - 16, true, (apres(u) - Tb) * 6); }];
    return { titre, texte, dessin: (g, l, h, t) => { const u = t % 3.3; vue(g, n, [0, 0, 60, 120], [232, 505, 0.74], u, S[0]); vue(g, n, [62, 0, 98, 120], o.cam || [196, 290, 0.72], u, R2[0], R2[1]); g.fillStyle = N; g.fillRect(60, 0, 2, 120); } };
  };
  // Les trois temps parfaits, l'un après l'autre, puis l'éclair d'or.
  const carteTrois = (titre, texte, n) => {
    const P1 = sceneRecoit({ but: [0, REG.yRec, -4.8], depart: [-1.6, -5], T: 1.35 }), P2 = scenePasse({ zone: 0 }), P3 = sceneSmash({ vise: [1.4, 5.4], defense: [], or: 0 }), C3 = [[P1, [180, 424, 0.62]], [P2, [190, 344, 0.62]], [P3, [186, 290, 0.62]]];
    return { titre, texte, dessin: (g, l, h, t) => { const u = t % 3.6; C3.forEach(([S, cam], i) => { const v = i ? Math.min(u, 2.9) : Math.min(u, 2.2); vue(g, n, [i * 54, 0, 52, 120], cam, v, S[0], null); if (i) { g.fillStyle = N; g.fillRect(i * 54 - 2, 0, 2, 120); } verdict(g, i * 54 + 26, 104, true, (u - 0.5 - i * 0.25) * 6); if (u > 2.2) { g.strokeStyle = "rgba(255,226,122," + borne((u - 2.2) * 3, 0, 1) + ")"; g.lineWidth = 4; g.strokeRect(i * 54 + 2, 2, 48, 116); } }); } };
  };
  // Les cartes de chaque match : [doigt, souris et clavier] quand le geste change de nom.
  const REGLES = [
    (n, t) => [
      carte("Courez à l'anneau", t ? "Glissez le doigt jusqu'à l'anneau : la poche tombe là." : "Souris ou flèches : allez dans l'anneau, la poche y tombe.", n, 2.9, PRES, sceneRecoit({})),
      carte("Passez au vert", t ? "Anneau vert : touchez à gauche, au milieu ou à droite." : "Anneau vert : cliquez à gauche, au milieu ou à droite.", n, 3, FILET, scenePasse({ zone: -1 })),
      carte("Smashez loin d'eux", t ? "Anneau vert : touchez le sol vide, en face." : "Anneau vert : cliquez en face (ou flèches puis Espace).", n, 3, FACE, sceneSmash({ vise: [2.5, 5.2], defense: [[-0.6, 4.6], [-2.7, 5.8]] })),
      carte("Visez l'or", "Point dans la cible dorée, ou trois anneaux verts : bonus.", n, 3, FACE, sceneSmash({ vise: [-2.9, 6.2], or: 1, defense: [[0.6, 4.8], [2.6, 5.6]] })),
    ],
    n => [
      carte("Évitez le contre", "L'ombre rouge est fermée : touchez le sol clair.", n, 3, FACE, sceneSmash({ vise: [-2.7, 4.4], de: 1.2, contreurs: [1.3], defense: [[-0.4, 5.8]], non: [[1.7, 5.4]] })),
      carte("Feintez tout près", "Touchez juste derrière le filet : la poche passe par-dessus.", n, 3.3, FACE, sceneSmash({ vise: [2, 1.9], contreurs: [0], defense: [[1, 6], [-2, 5.6]], sur: (g, E, s, u, q) => { if (u < GESTE + ARRET) { const a = E(0, REG.ySm, -REG.zSm); arc(g, [a[0] + 14, a[1] - 8], [q[0], q[1] - 13], 34, "#FF9AD8"); } } })),
    ],
    n => [
      carteService("Servez", "Le service est à vous : anneau vert, touchez où viser.", n, { vise: [2.4, 5.6], garde: [[-1.9, 5.6], [-0.2, 2.6]] }),
      carte("Suivez le vent", "Le vent pousse la poche : l'anneau glisse, restez dedans.", n, 2.9, [188, 408, 0.62], sceneRecoit({ but: [2, REG.yRec, -4.2], depart: [-1.9, -5], w: 1.1, sur: (g, E, s, u) => { if (u < 1.5) for (let i = 0; i < 3; i++) { const x = (i * 46 + u * 55) % 150 - 10, y = 12 + i * 12; arc(g, [x, y], [x + 30, y], 0, "#FFFBF2"); } } })),
    ],
    n => [
      carte("Contrez", "Il frappe : touchez-le quand l'anneau devient vert.", n, 2.9, [196, 284, 0.8], sceneContre({})),
      carte("Partez tôt", "Le sol glisse : filez vers l'anneau dès qu'il paraît.", n, 2.9, PRES, sceneRecoit({ but: [2.1, REG.yRec, -4.4], depart: [-2.3, -5.6], arrive: 1.15, sous: (g, E, s, u) => { const a = E(-2.3, 0, -5.6), r = E(s.R.x, 0, s.R.z); if (u > 0.2) for (const d of [-4, 4]) { g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.2; g.lineCap = "round"; g.beginPath(); g.moveTo(a[0], a[1] + d - 3); g.lineTo(r[0] - 8, r[1] + d - 3); g.stroke(); } } })),
    ],
    n => [
      carte("Visez les lignes", "Ils ramassent tout au milieu : touchez près des bords.", n, 3, FACE, sceneSmash({ vise: [3.4, 6.6], defense: [[1.5, 5], [-1.5, 5]], non: [[0, 6]] })),
      carte("Rose : ne sautez pas", "Anneau rose, c'est une feinte : courez vers le filet.", n, 3.4, [180, 328, 0.56], sceneContre({ rose: 1 })),
    ],
    n => [carte("Suivez l'ombre", "Dans le noir, l'anneau tarde : l'ombre claire vous guide.", n, 3.1, [180, 412, 0.68], sceneRecoit({ but: [1.6, REG.yRec, -4.8], depart: [-2, -5.2], de: [-1.2, 3, -0.6], T: 1.45, arrive: 1.3, voile: 0.85, sous: (g, E, s, u) => { if (!s.b || s.ph !== "recoit") return; const p = E(s.b[0], 0, s.b[2]); g.strokeStyle = "rgba(160,255,240,.95)"; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.ellipse(p[0], p[1], 15, 8, 0, 0, 6.3); g.stroke(); g.setLineDash([]); } }))],
    n => [carteService("Servez contre le vent", "La manche montre le vent : au service, visez contre lui.", n, { vise: [3.5, 5], tombe: [2, 5], w: -1.4, garde: [[-0.6, 5.6]], cam: [262, 286, 0.74] })],
    n => [carte("Cherchez le trou", "Deux au contre : le coin se libère, ou feintez.", n, 3, FACE, sceneSmash({ de: 2.2, vise: [-3, 5.6], contreurs: [2.5, 1.75], defense: [[-0.6, 5.8]], non: [[1.9, 5.2]] }))],
    n => [carte("Fuyez le défenseur", "Un seul garde le fond, très vite : touchez loin de lui.", n, 3, FACE, sceneSmash({ de: -0.6, vise: [3, 6], contreurs: [-0.9], defense: [[-1.8, 5.6]], non: [[-3, 4.8]] }))],
    n => [carte("Changez de passe", "Ils retiennent vos passes : jamais deux fois la même.", n, 3.2, FILET, scenePasse({ zone: 1, contreurs: [-2.7, -1.8], interdit: -1 }))],
    n => [carte("Semez le contre", "Passe au vert, loin d'eux : le contre arrive en retard.", n, 3.2, FILET, scenePasse({ zone: -1, contreurs: [2.6, 1.7], suivent: 1 }))],
    n => [carteTrois("Enchaînez trois verts", "Réception, passe, smash au vert : leur défense ralentit.", n)],
  ];
  // Au-delà des matchs dessinés, la tournée garde la carte qui compte dans ce match-là.
  function regles(n) { const t = tour(n), C = REGLES[t.i](t.n, typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches); atelier(); peindre(t.lieu); return t.n < MATCHS.length ? C : C.slice(0, 1); }

  PharmacoArcadeNiveaux.volley = {
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "smashs", nom: "Smashs gagnants" }, { cle: "feintes", nom: "Feintes gagnantes" }, { cle: "contres", nom: "Contres gagnants" }, { cle: "parfaits", nom: "Trois temps parfaits" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: Object.assign(COEUR, { proj, sol, PEINTS }),
  };
})();
