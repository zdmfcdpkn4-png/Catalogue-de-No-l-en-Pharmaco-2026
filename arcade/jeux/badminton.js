/* Le badminton des bouchons : le badminton de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Le volant est un bouchon de flacon coiffé de plumes : lancé très vite, freiné par l'air, il meurt et retombe à pic, sans jamais rebondir.
   Un seul geste, un coup de poignet, donné quand l'anneau se referme : vers le haut, dégagé au fond ; vers le bas, smash (anneau doré, volant
   haut) ; à plat, tendu ; un simple toucher, amorti. L'inclinaison du geste choisit le côté. Les déplacements sont automatiques.
   Quatre épreuves : le match (simple, double, un contre deux), les bacs à viser, la dictée du coach, le lance-volants à arrêter.
   Le cœur (vol, règles, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/badminton-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z en profondeur (filet à z = 0, votre camp à z < 0), puis projeté en vraie perspective. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, HW = 2.59, HWD = 3.05, HD = 6.7, FIL = 1.55, G0 = 9.81, VT2 = 46;   // simple, double, fond, filet ; VT2 : carré de la vitesse de chute limite d'un volant (6,8 m/s)
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Réglages communs. fen : demi-fenêtres (s) d'une frappe parfaite, bonne, limite ; yH, yB, yT : hauteur de frappe haute, basse, et basse sur une balle
  // tendue ; vr : vitesse du joueur (m/s) ; bras : ce que couvre la raquette sans fente ; fente : portée extrême ; vide : raquette perdue après un geste
  // dans le vide (s), prolongée si l'on insiste ; elan : bonnes frappes d'affilée pour le smash scellé ; feinte : bras armé depuis tant de secondes.
  const REG = {
    fen: [0.06, 0.125, 0.21], yH: 2.5, yB: 1.15, yT: 0.85, vr: 3.7, bras: 0.35, fente: 1.15, vide: 0.85, elan: 7, feinte: 0.32, service: 5, echMax: 34,
    q: [0.12, 0.62, 1], fatigue: 0.015, usure: 0.022,
    pts: { parfait: 15, smash: 28, amorti: 18, ligne: 75, feinte: 95, elan: 55, ecart: 150, long: 2, centre: 40, serie: 16, reste: 130 },
  };
  // Les adversaires. style : goût de chaque coup ; tenue, bas, peau, coiffe : le dessin.
  const JOUEURS = {
    recrue: { nom: "la Recrue", style: { degage: 1, amorti: 0.25, tendu: 0.1, smash: 0.1 }, tenue: "#F2C94C", bas: "#5B4AA8", peau: "#F3D2B3", coiffe: "bandeau", coul: O },
    magasin: { nom: "la Magasinière", style: { degage: 1.1, amorti: 0.35, tendu: 0.8, smash: 0.5 }, tenue: "#E8743B", bas: "#2B4C8C", peau: "#C98F62", coiffe: "casquette", coul: "#2B4C8C" },
    coach: { nom: "le Coach", style: { degage: 1 }, tenue: "#7A5BD0", bas: "#33217A", peau: "#8A5A3A", coiffe: "casquette", coul: Y },
    veilleuse: { nom: "la Veilleuse", style: { degage: 0.6, amorti: 0.3, tendu: 0.6, smash: 2.2 }, tenue: "#1B1152", bas: "#120A3A", peau: "#D8A77E", coiffe: "queue", coul: "#4CF3E0", neon: 1 },
    pervenche: { nom: "Pervenche", style: { degage: 1.3, amorti: 0.35, tendu: 0.7, smash: 0.8 }, tenue: "#C77BD8", bas: "#4F8A5B", peau: "#F3D2B3", coiffe: "queue", coul: P },
    if: { nom: "If", style: { degage: 1.3, amorti: 0.35, tendu: 0.7, smash: 0.8 }, tenue: "#3E9B76", bas: "#7A3B2A", peau: "#9C6A45", coiffe: "bandeau", coul: R },
    aseptique: { nom: "l'Aseptique", style: { degage: 0.8, amorti: 1.7, tendu: 0.7, smash: 0.7 }, tenue: "#F4F8FF", bas: "#D7E6F5", peau: "#E0B48C", coiffe: "charlotte", coul: B, masque: 1 },
    championne: { nom: "la Championne", style: { degage: 1, amorti: 1, tendu: 1, smash: 1.6 }, tenue: "#C8283C", bas: "#FFF3DC", peau: "#B98458", coiffe: "queue", coul: Y },
    audit: { nom: "l'Inspection", style: { degage: 1, amorti: 0.8, tendu: 1.1, smash: 1.1 }, tenue: "#28324F", bas: "#1B2238", peau: "#E0B48C", coiffe: "court", coul: R, cravate: 1 },
    audit2: { nom: "l'Inspection", style: { degage: 1, amorti: 0.8, tendu: 1.1, smash: 1.1 }, tenue: "#3A4568", bas: "#1B2238", peau: "#7F5136", coiffe: "queue", coul: G, cravate: 1 },
  };
  // Les niveaux. mode : match, bacs, dictee, patron ; but : ce qu'il faut réussir ; sur : volants servis ; d : dureté ; vent (m/s) ; flux : le vent tourne en
  // plein échange ; tarde : part du vol où l'anneau reste caché ; or : point d'or à égalité ; x : corrections de la dureté.
  const NIVEAUX = [
    { titre: "Le gymnase, la Recrue", court: "la Recrue", lieu: "gymnase", mode: "match", adv: ["recrue"], but: 5, d: 0 },
    { titre: "La réserve, les bacs", court: "les bacs", lieu: "reserve", mode: "bacs", but: 10, sur: 17, d: 1.5, nouveau: "Un bac s'allume : à vous le coup et le côté" },
    { titre: "Le toit, la Magasinière", court: "le toit au couchant", lieu: "toit", mode: "match", adv: ["magasin"], but: 5, d: 3.7, vent: 0.62, nouveau: "Du vent : lisez la manche à air, visez à contre-courant" },
    { titre: "L'amphi, la dictée du Coach", court: "la dictée", lieu: "amphi", mode: "dictee", adv: ["coach"], but: 13, sur: 17, d: 4, nouveau: "Le coup et le côté s'affichent : exécutez l'ordonnance" },
    { titre: "Lumière noire, la Veilleuse", court: "la lumière noire", lieu: "nuit", mode: "match", adv: ["veilleuse"], but: 5, d: 6, tarde: 0.35, nouveau: "Elle saute, elle smashe : relevez d'un geste vers le haut" },
    { titre: "Le jardin d'hiver, en double", court: "le jardin d'hiver", lieu: "serre", mode: "match", adv: ["pervenche", "if"], but: 5, d: 5.8, duo: 1, nouveau: "Deux contre deux : visez l'espace entre Pervenche et If" },
    { titre: "Flux laminaire, l'Aseptique", court: "le flux laminaire", lieu: "zac", mode: "match", adv: ["aseptique"], but: 5, d: 6.6, vent: 0.6, flux: 1, nouveau: "Doigt posé tôt puis geste : une feinte qui la fige" },
    { titre: "La finale, la Championne", court: "la finale", lieu: "arene", mode: "match", adv: ["championne"], but: 7, d: 7.5, or: 1, nouveau: "Sept points, et un point d'or à six partout" },
    { titre: "Le hangar, le lance-volants", court: "le lance-volants", lieu: "hangar", mode: "patron", but: 16, sur: 42, vies: 5, d: 7.5, nouveau: "Une machine folle : smashs et tendus dans son capot" },
    { titre: "Toit de nuit, l'Inspection", court: "l'Inspection", lieu: "ville", mode: "match", adv: ["audit", "audit2"], but: 5, d: 8, vent: 0.5, seul: 1, nouveau: "Seul contre deux : le milieu et le filet sont à vous" },
  ];
  const SUITE = [4, 1, 7, 3, 6, 8, 5, 9, 2];   // au-delà des niveaux dessinés, la tournée reprend dans cet ordre, plus dure à chaque étape
  // La dureté : valeur au premier niveau, pas par niveau, borne. tv : vitesse du volant ; v : course adverse (m/s) ; reac : son temps de lecture (s) ;
  // err : ses fautes ; qa : justesse de ses coups ; place : son goût du terrain libre ; coins : à quel point il cherche les bords ; pa : poids de ses smashs ; lect : lecture de vos habitudes ; fen : votre fenêtre de frappe.
  const DUR = {
    tv: [0.92, 0.05, 1.4], v: [2.6, 0.36, 6.4], reac: [0.38, -0.025, 0.1], err: [0.27, -0.024, 0.03], qa: [0.45, 0.085, 0.98], place: [0.15, 0.13, 0.98], coins: [0.4, 0.09, 0.98], pa: [0.65, 0.045, 1.1], lect: [0.2, 0.08, 0.85], fen: [1.18, -0.08, 0.5],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = NIVEAUX[i], t = Object.assign({ vent: 0, tarde: 0, adv: [] }, m), d = n < M ? m.d : 8.4 + (n - M) * 0.4;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    t.n = n; t.i = i; t.largeN = m.duo ? HWD : HW; t.largeA = m.duo || m.seul ? HWD : HW;
    if (n >= M) {
      const k = n - M + 1; t.titre = "Tournée " + k + " : " + m.court; delete t.nouveau; if (k % 3 === 1) t.nouveau = "La tournée reprend, plus vite : " + m.court;
      if (m.mode === "bacs" || m.mode === "dictee") t.but = Math.min(t.sur - 3, m.but + 2 + Math.floor(k / 5));
    }
    t.objectif = m.mode === "bacs" ? "Poser " + t.but + " volants sur " + t.sur + " dans le bac allumé" : m.mode === "dictee" ? "Réussir " + t.but + " coups dictés sur " + t.sur : m.mode === "patron" ? "Vider ses " + t.but + " crans avant de perdre " + t.vies + " volants"
      : "Premier à " + t.but + " points" + (m.or ? ", point d'or à " + (t.but - 1) + " partout" : m.duo ? ", à deux contre deux" : m.seul ? ", seul contre deux" : m.flux ? ", dans un flux qui tourne" : m.vent ? ", avec le vent" : "");
    return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7;
  const joueur = (x, z, v, qui) => ({ x, z, hx: x, hz: z, cx: x, cz: z, vx: 0, vz: 0, v, y: 0, attend: 0, saut: null, geste: null, qui: qui || null, humeur: 0, arme: 0, revers: 0 });
  function creer(n, graine) {
    const T = tour(n), s = {
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, acc: 0, ph: "fiche", tp: 0, v: null, files: [], pr: null, pend: null, bloque: -9, doigt: null, vent: 0, ventC: 0, ventT: 0,
      pour: 0, contre: 0, serie: 0, bons: 0, elan: 0, ech: 0, bonus: 0, sert: T.mode === "match" ? 1 : -1, serveur: null, recv: null, msg: "", msgT: -9, msgC: 0, gain: "", evt: [], fini: false, reussi: false, fait: null,
      cible: null, ordre: null, hab: {}, vides: 0, beaux: 0, coups: 0, justes: 0, rates: 0, suite: 0, dernier: "", servis: 0, vies: T.vies || 0, robot: null, balles: 0, limite: 0,
      stats: { points: 0, smashs: 0, amortis: 0, parfaits: 0, feintes: 0, echange: 0 },
    };
    s.moi = joueur(0, -3.7, REG.vr); s.part = T.duo ? joueur(0.9, -1.8, 4.4) : null; if (T.duo) { s.moi.hz = s.moi.z = s.moi.cz = -4.5; }
    s.nous = s.part ? [s.moi, s.part] : [s.moi];
    s.O = T.adv.map((k, i) => joueur(T.adv.length > 1 ? (i ? 1.45 : -1.45) : 0, T.adv.length > 1 ? 3.7 : 3.5, T.v, JOUEURS[k]));
    if (T.mode === "bacs") s.robot = { x: 0, z: 5.9, y: 1.5, feu: -9, coup: -9, sens: 1 };
    if (T.mode === "patron") s.robot = { x: 0, z: 4.6, y: 1.35, feu: -9, coup: -9, sens: 1 };
    return s;
  }
  const dire = (s, m, c) => { s.msg = m; s.msgT = s.t; s.msgC = c || 0; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; }, coef = n => 1 + n / 2;

  /* --- Le vol --- */
  // Un pas de vol : pesanteur, frein de l'air (au carré de la vitesse, par rapport à l'air qui bouge), filet.
  function voler(b, dt, w) {
    const rx = b.vx - w, f = G0 * Math.hypot(rx, b.vy, b.vz) / VT2, x0 = b.x, y0 = b.y, z0 = b.z;
    b.vx -= f * rx * dt; b.vy -= (G0 + f * b.vy) * dt; b.vz -= f * b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
    if (!b.filet && b.passe === undefined && z0 * b.z <= 0 && z0 !== b.z) {
      const u = z0 / (z0 - b.z), y = mel(y0, b.y, u); if (y < FIL && Math.abs(mel(x0, b.x, u)) < HWD + 0.1) { b.filet = true; b.z = z0 < 0 ? -0.07 : 0.07; b.y = y; b.vx *= 0.1; b.vz = 0; b.vy = Math.min(0, b.vy) * 0.2; } else b.passe = y;
    }
  }
  // Le même vol dans son plan, sans vent : distance au sol, durée, hauteur au passage du filet (à la distance dn).
  function porter(h, dn, v, el) {
    let x = 0, y = h, a = v * Math.cos(el), b = v * Math.sin(el), t = 0, yn = -1; const D = 1 / 100;
    while (y > 0 && t < 5) { const f = G0 * Math.hypot(a, b) / VT2, x0 = x, y0 = y; a -= f * a * D; b -= (G0 + f * b) * D; x += a * D; y += b * D; t += D; if (x0 < dn && x >= dn) yn = mel(y0, y, (dn - x0) / (x - x0)); }
    return [x, t, yn];
  }
  const doser = (h, L, el) => { let a = 1.5, b = 75; for (let i = 0; i < 13; i++) { const v = (a + b) / 2; if (porter(h, 99, v, el)[0] < L) a = v; else b = v; } return (a + b) / 2; };
  const pencher = (h, L, v) => { let a = -1.25, b = 0.6; for (let i = 0; i < 13; i++) { const e = (a + b) / 2; if (porter(h, 99, v, e)[0] < L) a = e; else b = e; } return (a + b) / 2; };
  // Un coup : de (0 nous, 1 eux) renvoie le volant d'où il est. q : justesse (0 à 1) ; u : côté visé (-1 à 1) ; o : prof (profondeur imposée), force, faute ("filet", "long", "large").
  function coup(s, de, type, q, u, o) {
    o = o || {}; const p = s.v, T = s.T, sens = de ? -1 : 1, larg = de ? T.largeN : T.largeA, h = Math.max(0.25, p.y), fl = 1 - q;
    let zt = o.prof || (type === "degage" ? HD - 0.42 - 2.7 * Math.pow(fl, 1.3) + gauss(s) * 0.25 * fl : type === "amorti" ? 0.72 + 1.75 * fl + Math.abs(gauss(s)) * 0.2 * fl : type === "smash" ? 3.7 + 0.9 * fl + gauss(s) * 0.3 : 4.7 - 0.5 * fl + gauss(s) * 0.3);
    let xt = u * (larg - 0.24) + gauss(s) * (0.045 + 0.4 * Math.pow(fl, 1.2)); if (o.faute === "long") zt = HD + 0.35 + alea(s) * 0.6; if (o.faute === "large") xt = (u < 0 ? -1 : 1) * (larg + 0.3 + alea(s) * 0.5);
    const dz = zt + Math.abs(p.z), dn0 = Math.abs(p.z) / dz; let dx = xt - p.x, L = Math.hypot(dx, dz), el, v;
    const marge = o.faute === "filet" ? -0.35 : type === "amorti" ? 0.09 + 0.55 * fl : type === "tendu" ? 0.12 + 0.4 * fl : type === "smash" ? 0.06 + 0.25 * fl : 0.3, regler = () => {
      if (type === "smash" || type === "tendu") {
        v = (type === "smash" ? 33 + 21 * q : 17 + 6 * q) * (o.force || 1); el = pencher(h, L, v);
        for (let i = 0; i < 26 && porter(h, L * dn0, v, el)[2] < FIL + marge; i++) el += 0.035;
        if (porter(h, 99, v, el)[0] * dz / L > HD + Math.abs(p.z) - 0.2 && !o.faute) for (let i = 0; i < 14; i++) { v *= 0.93; const r = porter(h, L * dn0, v, el); if (r[2] < FIL + marge) el += 0.05; if (r[0] * dz / L < HD + Math.abs(p.z) - 0.35 && r[2] >= FIL + marge) break; }
      } else {
        el = type === "degage" ? (h > 1.9 ? 0.74 : 0.92) - 0.1 * fl : borne(Math.atan2(FIL + marge - h, L * dn0) + 0.16, 0.02, 1.35);
        for (let i = 0; i < 24; i++, el += 0.05) { v = doser(h, L, el); if (o.faute === "filet" || porter(h, L * dn0, v, el)[2] >= FIL + marge || el > 1.42) break; }
      }
    }; regler();
    // Le vent : l'adversaire en tient compte, à ses imprécisions près. Vous, non : à vous de viser à contre-courant.
    if (de && s.vent && !o.faute) { const t = porter(h, 99, v, el)[1]; dx -= s.vent * Math.max(0, t - 0.35) * (0.8 + 0.2 * q); L = Math.hypot(dx, dz); }
    const ch = v * Math.cos(el); s.v = { x: p.x, y: h, z: p.z, vx: ch * dx / L, vy: v * Math.sin(el), vz: ch * dz / L * sens, t: 0, de, type, q, filet: false, n: ++s.balles, force: o.force || 1 };
    s.pend = null; s.pr = prevoir(s, s.v); return s.v;
  }
  // Ce que le receveur doit savoir : où et quand le volant redescendra à hauteur de smash (haut), à hauteur de raquette (bas), et où il tombera (sol).
  function prevoir(s, b0) {
    const b = Object.assign({}, b0), cote = b.de ? -1 : 1, r = { haut: null, bas: null, ras: null, sol: null, filet: false }, yB = b.type === "smash" || b.type === "tendu" ? REG.yT : REG.yB; b.t = 0;
    while (b.y > 0 && b.t < 5) {
      const y0 = b.y; voler(b, PAS, s.vent); if (b.vy >= 0 || b.z * cote < 0.12) continue;
      if (!r.haut && y0 >= REG.yH && b.y < REG.yH && b.z * cote > 0.45) r.haut = { t: b.t, x: b.x, y: b.y, z: b.z };
      if (!r.bas && b.y <= yB) r.bas = { t: b.t, x: b.x, y: b.y, z: b.z }; if (!r.ras && b.y <= 0.5) r.ras = { t: b.t, x: b.x, y: b.y, z: b.z };
    }
    r.filet = !!b.filet; r.sol = { t: b.t, x: b.x, z: b.z }; r.dedans = !b.filet && b.z * cote > 0 && Math.abs(b.z) <= HD + 0.05 && Math.abs(b.x) <= (b.de ? s.T.largeN : s.T.largeA) + 0.05;
    return r;
  }

  /* --- Votre camp --- */
  const enVol = s => s.ph === "jeu" && s.v && s.v.de === 1 && s.recv === s.moi && !s.v.filet && !s.v.sol;
  // Où se placer pour prendre le volant au point c : la raquette du côté droit, en revers si la balle fuit à gauche.
  function placer(p, c) { p.revers = c.x < p.x - 0.7 ? 1 : 0; p.cx = c.x + (p.revers ? 0.5 : -0.5); p.cz = c.z - 0.2; }
  const ecart = (p, c) => Math.hypot(c.x + (p.revers ? 0.5 : -0.5) - p.x, c.z - 0.2 - p.z);
  function recevoir(s) {
    const r = s.pr, m = s.moi, tv = s.T.tv; s.recv = m;
    if (s.part && r.bas && r.bas.z > -2.35 && s.v.type !== "smash") s.recv = s.part;
    const q = s.recv; if (r.filet || !r.bas) { return; }
    const joue = c => c && ecart({ x: q.x, z: q.z, revers: c.x < q.x - 0.7 ? 1 : 0 }, c) - REG.fente * 0.75 < q.v * Math.max(0, c.t / tv - 0.05);
    r.or = !!(r.haut && r.haut.z > -5.9 && joue(r.haut)); placer(q, r.or ? r.haut : r.bas);
    if (s.part && q !== m) { m.cx = m.hx; m.cz = m.hz; } if (s.part && q === m) { s.part.cx = m.cx > 0 ? -1.2 : 1.2; s.part.cz = s.part.hz; }   // elle ouvre le côté où vous n'êtes pas
  }
  // Le geste du joueur. type : degage, smash, tendu, amorti ; u : côté (-1 à 1) ; recul (s) : ce que la lecture du geste a pris, retiré de son retard. Rend vrai s'il sert ou s'il est retenu pour ce volant.
  function frapper(s, type, u, feinte, recul) {
    if (s.fini || s.ph === "fiche") return false; u = borne(u, -1, 1);
    if (s.ph === "servN") { if (s.tp < 0.25) return false; servir(s, type, u); return true; }
    // Marteler ne sert à rien : tout geste inutile fait perdre la raquette, chaque geste de plus prolonge la peine, et les ratés s'additionnent.
    const vide = REG.vide + 0.3 * Math.min(4, s.vides); if (s.t < s.bloque) { s.bloque = Math.max(s.bloque, s.t + vide); return false; }
    if (!enVol(s)) { if (s.ph === "jeu" && s.v && s.v.t > 0.25 && !s.v.sol) { s.bloque = s.t + vide; s.vides++; s.rates++; } return false; }
    if (s.pend) return false;
    const r = s.pr, tv = s.T.tv, age = s.v.t - (recul || 0) * tv, f = s.T.fen * (s.v.type === "smash" ? 1.25 : 1) * (feinte ? 0.85 : 1); let c = null, e = 9;
    for (const k of r.or ? ["haut", "bas"] : ["bas"]) { if (!r[k]) continue; const d = (age - r[k].t) / tv; if (Math.abs(d) < Math.abs(e)) { c = k; e = d; } if (type === "smash" && k === "haut" && Math.abs(d) <= REG.fen[2] * f) break; }
    if (!c || Math.abs(e) > REG.fen[2] * f) { s.bloque = s.t + vide; s.vides++; s.rates++; s.bons = 0; s.elan = Math.max(0, s.elan - 2); s.moi.geste = { t: s.t, type, k: "vide", d: 0.4 }; dire(s, e < 0 ? "Trop tôt, dans le vide" : "Trop tard", -1); ev(s, "vide", s.moi.x, 1.6, s.moi.z); return false; }
    const a = Math.abs(e); s.pend = { type, u, k: c, g: a <= REG.fen[0] * f ? 2 : a <= REG.fen[1] * f ? 1 : 0, feinte: !!feinte, t: r[c].t };
    if (s.v.t >= r[c].t) jouerCoup(s); return true;
  }
  function jouerCoup(s) {
    const a = s.pend, m = s.moi, r = s.pr, c = r[a.k], d = ecart(m, c), T = s.T; let g = a.g, type = a.type; s.pend = null;
    if (d > REG.fente) { dire(s, "Hors de portée", -1); s.bloque = s.t + 0.3; return; }
    const fente = d > REG.bras; if (fente) g = Math.min(g, 1);
    let mou = false; if (type === "smash" && a.k === "bas") { type = "tendu"; mou = true; g = 0; }   // un smash demande un volant haut
    const sup = type === "smash" && s.elan >= REG.elan && g > 0; if (sup) { s.elan = 0; g = 2; }
    const avant = s.v; if (g) s.vides = Math.max(0, s.vides - (g === 2 ? 4 : 1)); s.coups++; if (g) s.justes++; s.suite = type === s.dernier ? s.suite + 1 : 1; s.dernier = type; m.geste = { t: s.t, type, k: a.k, d: 0.42, x: s.v.x, y: s.v.y, z: s.v.z }; if (type === "smash") m.saut = { t: s.t - 0.12, h: 0.42, d: 0.5 };
    if (g === 2) s.stats.parfaits++; if (g) { s.bons++; s.elan = Math.min(REG.elan, s.elan + (g === 2 ? 1.5 : 1)); if (g === 2) { s.beaux++; if (T.mode !== "match") s.bonus += REG.pts.parfait * 0.8 * 5 / T.but; } } else { s.bons = 0; }
    coup(s, 0, type, sup ? 1 : REG.q[g], a.u, Object.assign(sup ? { force: 1.3 } : mou ? { force: 0.75 } : {}, T.mode === "patron" && /smash|tendu/.test(type) ? { prof: 5.7 } : {}));
    s.v.g = g; s.v.sup = sup; s.v.feinte = a.feinte; s.v.u = a.u; s.v.k = a.k; s.ech++; ev(s, sup ? "scelle" : type, s.v.x, s.v.y, s.v.z, g); m.cx = m.hx; m.cz = m.hz;
    dire(s, sup ? "Smash scellé !" : mou ? "Trop bas pour smasher" : fente && g ? "En bout de fente" : ["Frappe limite", "Bien", "Parfait"][g] + (a.feinte && g ? ", feinte" : ""), sup ? 3 : g);
    if (T.mode === "dictee") dicter(s, type, a.u, g); else if (T.mode !== "match") { envoyer(s); return; }
    repondre(s, avant);
  }
  function servir(s, type, u) {
    const m = s.moi, court = type === "amorti"; s.v = { x: m.x + 0.35, y: 1.05, z: m.z + 0.4 }; m.geste = { t: s.t, type: "degage", k: "bas", d: 0.42, x: s.v.x, y: 1.05, z: s.v.z };
    coup(s, 0, court ? "amorti" : "degage", court ? 0.72 : 0.86, u * 0.9, court ? { prof: 2.1 } : null); s.v.service = 1; s.v.g = 1; s.ech = 1; ev(s, "service", s.v.x, 1.05, s.v.z, 0); m.cx = m.hx; m.cz = m.hz; phase(s, "jeu"); repondre(s, null);
  }
  // Votre équipière tient le filet : elle joue seule ce qui tombe court.
  function partenaire(s) {
    const p = s.part, c = s.pr.bas; if (s.v.t < c.t) return; if (ecart(p, c) > REG.fente) return;
    const L = ["amorti", "tendu", "degage"], type = L[Math.floor(alea(s) * 3)], u = s.O.length ? libre(s, 0, 0.8) : gauss(s) * 0.6; p.geste = { t: s.t, type, k: "bas", d: 0.42, x: s.v.x, y: s.v.y, z: s.v.z };
    coup(s, 0, type, 0.55 + 0.35 * alea(s), u, null); s.v.g = 1; s.v.part = 1; s.ech++; ev(s, type, s.v.x, s.v.y, s.v.z, 0); p.cx = p.hx; p.cz = p.hz; repondre(s, null);
  }

  /* --- En face --- */
  // Un côté libre : loin des joueurs du camp visé (cote 0 : chez eux, 1 : chez nous).
  function libre(s, cote, coins) { const L = cote ? s.nous : s.O, w = cote ? s.T.largeN : s.T.largeA; let m = -9, k = 0; for (let i = 0; i < 5; i++) { const u = (alea(s) * 2 - 1) * coins, d = Math.min(...L.map(p => Math.abs(p.x - u * w))) + alea(s) * 0.5; if (d > m) { m = d; k = u; } } return k; }
  // Après votre frappe : qui, en face, peut prendre le volant, à quelle hauteur, avec quelle avance ?
  function repondre(s) {
    const r = s.pr, T = s.T, b = s.v; s.plan = null; s.recv = null; if (!s.O.length) return;
    const sort = !r.dedans; if (r.filet || (sort && (T.mode !== "dictee" || r.sol.z < 0.2))) return;
    const usure = 1 + REG.fatigue * s.ech; let best = null;
    // Il retient vos habitudes : le coup que vous répétez est lu plus tôt, et il se replace en conséquence.
    const vu = s.T.mode === "match" && !b.part && s.suite >= (b.type === "degage" ? 6 : 3), lu = vu ? 0.35 : 1 - T.lect * (s.hab[b.type] || 0); if (vu) { s.vu = s.t; ev(s, "lu", 0, 0, 0); } for (const k of ["degage", "amorti", "tendu", "smash"]) s.hab[k] = (s.hab[k] || 0) * 0.78 + (k === b.type ? 0.22 : 0); if (s.O.length < 2) s.O[0].hz = 3.5 - 1.1 * T.lect * (s.hab.amorti || 0) + 0.7 * T.lect * (s.hab.degage || 0);
    s.O.forEach((o, i) => {
      // Pris à contre-pied : il court encore de l'autre côté, ou il est tombé dans la feinte.
      const dx = r.bas ? r.bas.x - o.x : 0, contre = o.vx * dx < -0.25 ? 0.14 : 0, reac = Math.max(0.05, T.reac * usure * lu + (b.feinte && b.g ? 0.22 : 0) + (b.sup ? 0.3 : 0) + contre + gauss(s) * 0.05), autre = s.O[1 - i];
      const gene = autre && r.bas && Math.abs(Math.abs(autre.x - r.bas.x) - Math.abs(dx)) < 0.75 ? 0.16 : 0;   // entre les deux : chacun laisse à l'autre
      for (const k of ["haut", "bas", "ras"]) { const c = r[k]; if (!c || (k === "haut" && c.z > 6.2)) continue; const d = Math.max(0, Math.hypot(c.x - o.x, c.z - o.z) - 0.75), m = c.t / T.tv - reac - gene - d / (o.v * (vu ? 1.45 : 1)), note = m > 0.08 ? (k === "haut" ? 9 : k === "bas" ? 5 : 3) + m : m; if (!best || note > best.note) best = { o, k, c, m, note, reac: reac + gene }; }
    });
    if (T.mode === "dictee" && best) best.m = Math.max(0.5, best.m); if (!best) return; const o = best.o; o.attend = s.t + best.reac; o.but = [best.c.x - (best.c.x > o.x - 0.3 ? -0.4 : 0.4), best.c.z + 0.2];
    for (const q of s.O) if (q !== o) { q.cx = q.hx; q.cz = q.hz; }
    s.plan = best; best.vu = vu; o.v = T.v * (vu ? 1.45 : 1); if (best.m < 0) { best.rate = 1; return; }
    const st = o.qui.style, pres = -s.moi.z, W1 = { degage: st.degage || 0, amorti: (st.amorti || 0) * (pres > 4.4 ? 1.7 : 1) * (best.k === "haut" || best.c.z < 3.4 ? 1 : 0.5), tendu: (st.tendu || 0), smash: best.k === "haut" && best.c.z < 5.6 ? (st.smash || 0) * (best.c.z < 3.6 ? 1.9 : 1) : 0 };
    if (s.ech <= 1) W1.smash *= 0.4; if (vu) W1.smash *= 4; if (T.duo) W1.amorti *= 0.5; let tot = 0, x; for (const k in W1) tot += W1[k]; x = alea(s) * tot; for (const k in W1) { x -= W1[k]; if (x <= 0) { best.type = k; break; } } best.type = best.type || "degage";
  }
  function frapperA(s) {
    const b = s.plan, o = b.o, T = s.T, c = b.c, gene = borne(1 - b.m / 0.45, 0, 1); s.plan = null; s.v.x = c.x; s.v.y = c.y; s.v.z = c.z;
    o.geste = { t: s.t, type: b.type, k: b.k, d: 0.42, x: c.x, y: c.y, z: c.z }; if (T.mode === "dictee") return dicte(s, o);
    const p = (b.vu ? 0.1 : 1) * T.err * (1 + 1.3 * gene) * (b.type === "smash" || b.type === "amorti" ? 1.15 : 1) + REG.usure * Math.max(0, s.ech - 5) + (s.ech > REG.echMax ? 1 : 0), faute = alea(s) < p ? (alea(s) < 0.45 ? "filet" : alea(s) < 0.6 ? "long" : "large") : null;
    const q = borne(T.qa + (b.vu ? 0.35 : 0) - 0.4 * gene + gauss(s) * 0.12, 0.05, 1), u = b.vu || alea(s) < T.place ? libre(s, 1, b.vu ? 0.92 : T.coins) : (alea(s) * 2 - 1) * 0.5;
    if (T.flux && !faute && alea(s) < 0.5) s.ventC = -Math.sign(s.vent || 1) * T.vent * (0.6 + 0.6 * alea(s));
    coup(s, 1, b.type, q, u, { faute: faute && b.type === "degage" && faute === "filet" ? "long" : faute, force: b.type === "smash" ? T.pa : 1 }); s.ech++; ev(s, b.type + "A", s.v.x, s.v.y, s.v.z, q);
    for (const j of s.O) { j.cx = j.hx; j.cz = j.hz; j.attend = 0; j.but = null; } recevoir(s);
  }
  function serviceA(s) {
    const o = s.serveur, T = s.T; s.v = { x: o.x - 0.3, y: 1.1, z: o.z - 0.4 }; o.geste = { t: s.t, type: "degage", k: "bas", d: 0.42, x: s.v.x, y: 1.1, z: s.v.z }; s.ech = 1;
    if (T.mode === "dictee") return dicte(s, o); const court = alea(s) < 0.12 + 0.02 * T.d && !T.duo;
    coup(s, 1, court ? "amorti" : "degage", borne(T.qa + 0.1, 0, 1), (alea(s) * 2 - 1) * T.coins, court ? { prof: 2.3 } : null); s.v.service = 1; ev(s, "service", s.v.x, 1.1, s.v.z, 0); o.cx = o.hx; o.cz = o.hz; phase(s, "jeu"); recevoir(s);
  }

  /* --- La dictée : le Coach renvoie tout, un coup et un côté s'affichent --- */
  function dicte(s, o) {
    if (s.servis >= s.T.sur) { s.fini1 = 1; s.v = null; return clore(s); }
    const L = ["degage", "amorti", "smash", "tendu"]; let k; do k = L[Math.floor(alea(s) * 4)]; while (s.ordre && k === s.ordre.type && alea(s) < 0.7); s.servis++;
    s.ordre = { type: k, cote: k === "tendu" ? (alea(s) < 0.5 ? -1 : 1) : s.n < 4 && s.servis < 3 ? 0 : Math.floor(alea(s) * 3) - 1,   // un tendu part toujours d'un côté
       fait: 0, t: s.t }; const smash = k === "smash";
    coup(s, 1, k === "tendu" && alea(s) < 0.5 ? "tendu" : "degage", 0.8, (alea(s) * 2 - 1) * s.T.coins * 0.8, { prof: smash ? 3 + alea(s) * 1.2 : 3.4 + alea(s) * 2.2 }); ev(s, "ordre", s.v.x, s.v.y, s.v.z, 0); if (o) { o.cx = o.hx; o.cz = o.hz; } phase(s, "jeu"); recevoir(s);
  }
  const bonCote = (cote, u) => cote ? u * cote > 0.2 : Math.abs(u) < 0.5;
  function dicter(s, type, u, g) {
    const o = s.ordre; if (!o || o.fait) return; const bon = o.type === type && bonCote(o.cote, u); o.fait = bon ? 1 : -1;
    if (bon) { valider(s, g === 2 ? REG.pts.centre : g ? REG.pts.centre / 2 : 0, ["Conforme", "Bien exécuté", "Exécution parfaite"][g], s.moi); } else { s.serie = 0; dire(s, o.type === type ? "Mauvais côté" : "Ce n'était pas ce coup", -1); ev(s, "rate", 0, 2, 5); }
  }
  // Un point d'épreuve (bac, dictée) : il vaut sa part de l'objectif, plus la précision et la série.
  function valider(s, b, mot) {
    s.pour++; s.serie++; s.stats.points++; s.stats.echange = Math.max(s.stats.echange, s.serie); const x = b + REG.pts.serie * Math.min(4, s.serie - 1); s.bonus += x * 5 / s.T.but; s.gain = "+" + arrondi((1000 + x * 5) / s.T.but * coef(s.n)) + (s.serie > 1 ? ", série de " + s.serie : ""); dire(s, mot, 3);
    if (s.pour >= s.T.but) s.reussi = true;
  }

  /* --- Les machines : bacs à viser, lance-volants à arrêter --- */
  const BACS = [["fond", -1, "degage"], ["fond", 1, "degage"], ["court", -1, "amorti"], ["court", 1, "amorti"], ["milieu", -1, "smash"], ["milieu", 1, "smash"], ["fond", 0, "degage"], ["court", 0, "amorti"]];
  function tirer(s) {
    const T = s.T, r = s.robot; if (s.servis >= T.sur) return clore(s); s.servis++; r.feu = s.t; s.v = { x: r.x, y: r.y, z: r.z }; let type = "degage", u = (alea(s) * 2 - 1) * 0.55, o = { prof: 3 + alea(s) * 1.6 };
    if (T.mode === "bacs") { let i; do i = Math.floor(alea(s) * (s.servis < 4 ? 6 : 8)); while (s.cible && i === s.cible.i); const [l, c] = BACS[i], w = T.largeA; s.cible = { i, x: c * (w - 0.62), z: l === "fond" ? HD - 0.85 : l === "court" ? 1.15 : 3.95, r: l === "milieu" ? 0.85 : 0.78, t: s.t }; if (alea(s) < 0.03 * T.d) { type = "tendu"; o = null; } }
    else { const f = 1 - s.pour / T.but, x = alea(s), c = T.coins; if (x < 0.22 + 0.16 * (1 - f)) { type = "tendu"; o = null; u = (alea(s) * 2 - 1) * c * 0.8; } else if (x < 0.3) { type = "amorti"; o = null; } else if (x < 0.3 + 0.16 * (1 - f)) { type = "smash"; s.v.y = 2.4; o = { force: T.pa * 0.9 }; } else { u = (alea(s) * 2 - 1) * c; o = { prof: 3 + alea(s) * 2.6 }; } }
    coup(s, 1, type, 0.75, u, o); ev(s, "tir", s.v.x, s.v.y, s.v.z, type === "smash" ? 2 : type === "tendu" ? 1 : 0); phase(s, "jeu"); recevoir(s);
  }
  // Votre volant part vers les cibles ; la machine recharge aussitôt : deux volants peuvent être en l'air.
  function envoyer(s) { const b = s.v; b.cible = s.cible; s.files.push(b); s.v = null; s.pr = null; s.recv = null; phase(s, "charge"); }
  function suivre(s, dt) {
    for (let i = s.files.length - 1; i >= 0; i--) {
      const b = s.files[i], z0 = b.z, r = s.robot; voler(b, dt, s.vent);
      if (s.T.mode === "patron" && z0 < r.z && b.z >= r.z && Math.abs(b.x - r.x) < 0.95 && b.y < 2.45 && b.y > 0.1) {
        const d = b.type === "smash" ? (b.sup ? 4 : b.g ? 2 : 1) : b.type === "tendu" ? 1 : 0; s.files.splice(i, 1); if (!d) continue;
        const plein = Math.abs(b.x - r.x) < 0.38; r.coup = s.t; s.pour = Math.min(s.T.but, s.pour + d); s.serie++; s.stats.points++; s.stats.echange = Math.max(s.stats.echange, s.serie); if (b.type === "smash") s.stats.smashs++; const x = (plein ? 26 : 0) + 9 * Math.min(4, s.serie - 1) + (b.sup ? REG.pts.elan : 0); s.bonus += x;
        s.gain = "+" + arrondi((1000 * d / s.T.but + x) * coef(s.n)); dire(s, b.sup ? "Smash scellé, " + d + " crans !" : plein ? "Plein capot !" : pl(d, "cran", "crans") + " de moins", 3); ev(s, "touche", b.x, b.y, r.z, d); if (s.pour >= s.T.but) { s.reussi = true; s.bonus += REG.pts.reste * s.vies; clore(s); } continue;
      }
      if (b.y <= 0) {
        s.files.splice(i, 1); ev(s, "sol", b.x, 0, b.z, 0); const c = b.cible; if (!c) continue; const d = Math.hypot(b.x - c.x, b.z - c.z);
        if (d <= c.r && !b.filet) { const ce = d < c.r * 0.42; valider(s, ce ? REG.pts.centre : 0, ce ? "Plein centre !" : "Dans le bac"); if (b.type === "smash") s.stats.smashs++; if (b.type === "amorti") s.stats.amortis++; ev(s, "bac", c.x, 0, c.z, ce ? 1 : 0); } else { s.serie = 0; dire(s, b.filet ? "Dans le filet" : "À côté du bac", -1); }
      }
    }
  }

  /* --- Les points --- */
  // Match gagné : les primes suivent la justesse, la part des frappes au moins bonnes, gestes dans le vide déduits. Gagner en martelant rapporte le minimum.
  const justesse = s => s.T.mode !== "match" || !s.reussi ? 1 : borne((s.justes - 1.5 * s.rates) / Math.max(1, s.coups) / 0.88, 0.05, 1);
  const arrondi = v => Math.round(v / 10) * 10, score = s => arrondi(Math.min(s.reussi ? 3000 : 950, 1000 * Math.min(1, s.pour / s.T.but) + 70 * Math.max(0, s.pour - s.T.but) + s.bonus * justesse(s)) * coef(s.n));
  function clore(s) { if (s.ph === "fin") return; phase(s, "fin"); s.v = null; s.recv = null; const j = s.reussi ? 1 : -1; dire(s, s.reussi ? "Épreuve réussie !" : "Épreuve manquée", s.reussi ? 3 : -1); for (const p of s.nous) p.humeur = j; ev(s, j > 0 ? "pour" : "perdu", 0, 0, -3, 1); }
  // Le volant est au sol (ou dans le filet) : à qui le point ?
  function tomber(s) {
    const b = s.v, r = s.pr, T = s.T, n = b.de === 0, gagne = n ? r.dedans : !r.dedans, P0 = REG.pts, mots = []; b.sol = 1; b.y = 0; s.pend = null; ev(s, "sol", b.x, 0, b.z, 0);
    if (T.mode === "dictee") { if (b.de === 1) { if (s.ordre) s.ordre.fait = s.ordre.fait || -1; s.serie = 0; s.bons = 0; dire(s, "Volant perdu", -1); } s.fait = 0; return s.servis >= T.sur ? clore(s) : phase(s, "point"); }
    if (T.mode !== "match") { s.serie = 0; s.bons = 0; if (T.mode === "patron") { s.vies--; s.elan = Math.max(0, s.elan - 3); ev(s, "perdu", b.x, 0, b.z, 0); dire(s, s.vies ? "Reste " + pl(s.vies, "volant", "volants") : "Plus de volants", -1); if (s.vies <= 0) return clore(s); } else dire(s, "Volant perdu", -1); s.v = null; return phase(s, "charge"); }
    s.stats.echange = Math.max(s.stats.echange, s.ech); let mot;
    if (gagne) {
      s.pour++; s.serie++; s.stats.points++; let x = P0.parfait * Math.min(4, s.beaux);   // les frappes parfaites paient quand l'échange est gagné
      if (n && !b.part) {
        const line = Math.min(T.largeA - Math.abs(r.sol.x), HD - Math.abs(r.sol.z)) < 0.24 && b.type !== "smash" || T.largeA - Math.abs(r.sol.x) < 0.24;
        mot = b.sup ? "Smash scellé, imparable !" : b.type === "smash" ? "Smash gagnant !" : b.type === "amorti" ? "Amorti gagnant !" : b.type === "tendu" ? "Tendu gagnant !" : "Dégagé gagnant !";
        if (b.type === "smash") { s.stats.smashs++; x += P0.smash; } if (b.type === "amorti" && !b.service) { s.stats.amortis++; x += P0.amorti; } if (b.sup) { x += P0.elan; mots.push("smash scellé"); }
        if (b.feinte && b.g) { s.stats.feintes++; x += P0.feinte; mots.push("feinte"); } if (line) { x += P0.ligne; mots.push("sur la ligne"); }
      } else mot = n ? "Votre équipière conclut !" : b.filet ? "Dans le filet, point pour vous" : "Dehors, point pour vous";
      if (s.serie > 1) { x += P0.serie * Math.min(4, s.serie - 1); mots.push("série de " + s.serie); } if (s.ech > 6) { x += P0.long * Math.min(12, s.ech - 6); mots.push("long échange"); }
      s.bonus += x * 5 / T.but; s.gain = x ? "+" + arrondi((1000 + x * 5) / T.but * coef(s.n)) + (mots.length ? " : " + mots.slice(0, 2).join(", ") : "") : "";
    } else { s.contre++; s.serie = 0; s.bons = 0; s.elan = Math.max(0, s.elan - 3); s.gain = ""; mot = n ? (b.filet ? "Dans le filet…" : "Dehors…") : b.type === "smash" ? "Smash encaissé…" : "Volant au sol…"; }
    dire(s, mot, gagne ? 3 : -1); s.sert = gagne ? 1 : -1; ev(s, gagne ? "pour" : "perdu", b.x, 0, b.z, b.sup ? 2 : b.type === "smash" ? 1 : 0); for (const p of s.nous) p.humeur = gagne ? 1 : -1; for (const p of s.O) p.humeur = gagne ? -1 : 1;
    if (s.pour >= T.but) { s.reussi = true; s.bonus += P0.ecart * (T.but - s.contre) * 5 / T.but; } phase(s, "point");
  }
  const servirPret = s => {
    s.ech = 0; s.beaux = 0; s.v = null; s.pr = null; s.plan = null; s.pend = null; s.recv = null; s.bloque = -9; for (const p of [...s.nous, ...s.O]) { p.cx = p.hx; p.cz = p.hz; p.humeur = 0; p.attend = 0; p.but = null; }
    if (s.T.vent) { s.vent = s.ventC = (alea(s) < 0.5 ? -1 : 1) * s.T.vent * (0.55 + 0.6 * alea(s)); }
    if (s.T.mode === "bacs" || s.T.mode === "patron") return phase(s, "charge"); if (s.sert > 0) { s.moi.cx = 0.55; s.moi.cz = -2.7; phase(s, "servN"); } else { s.serveur = s.O[Math.floor(alea(s) * s.O.length)]; s.serveur.cz = 2.7; phase(s, "servA"); }
  };
  function bouger(s, p, dt) {
    const go = s.t >= p.attend, but = p.but && go ? p.but : null; if (but) { p.cx = but[0]; p.cz = but[1]; } const dx = go ? p.cx - p.x : 0, dz = go ? p.cz - p.z : 0, d = Math.hypot(dx, dz), v = Math.min(p.v, d * 11), wx = d > 0.01 ? dx / d * v : 0, wz = d > 0.01 ? dz / d * v : 0;
    const ax = wx - p.vx, az = wz - p.vz, n = Math.hypot(ax, az), k = n > 46 * dt ? 46 * dt / n : 1; p.vx += ax * k; p.vz += az * k; p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.saut) { const u = (s.t - p.saut.t) / p.saut.d; p.y = u > 0 && u < 1 ? 4 * p.saut.h * u * (1 - u) : 0; if (u >= 1) p.saut = null; } else p.y = 0; if (p.geste && s.t - p.geste.t > p.geste.d) p.geste = null;
  }
  function unPas(s) {
    const dt = PAS, T = s.T; if (s.ph === "fiche" || s.fini) return; s.t += dt; s.tp += dt; for (const p of s.nous) bouger(s, p, dt); for (const p of s.O) bouger(s, p, dt);
    // Le flux de la salle propre tourne d'un coup adverse à l'autre, jamais pendant votre vol : ce qu'annonce la manche reste vrai jusqu'au sol.
    if (s.vent !== s.ventC && s.v && s.v.de === 1 && T.flux && s.v.t < PAS * 2) { s.vent = s.ventC; s.pr = prevoir(s, s.v); recevoir(s); }
    if (s.files.length) suivre(s, dt * T.tv); if (s.ph === "fin") { if (s.tp > 1.5) s.fini = true; return; }
    const r = s.robot; if (r && T.mode === "patron") { const f = 1 + 0.6 * s.pour / T.but; r.x += r.sens * f * 0.9 * dt; if (Math.abs(r.x) > 1.7) { r.sens = r.x > 0 ? -1 : 1; } }
    const v = s.v; if (v && !v.sol) voler(v, dt * T.tv, s.vent);
    switch (s.ph) {
      case "pause": if (s.tp > 0.6) servirPret(s); break;
      case "servN": if (s.tp > REG.service) { servir(s, "degage", 0); dire(s, "Service au jugé", 0); } break;
      case "servA": if (s.tp > 0.95) serviceA(s); break;
      case "charge": if (s.servis >= T.sur) { if (!s.files.length && s.tp > 0.5) clore(s); } else if (s.tp > (T.mode === "patron" ? mel(0.75, 0.42, s.pour / T.but) : 0.7)) tirer(s); break;
      case "jeu": {
        if (!v) break;
        if (v.de === 1) { const r = s.pr, q = s.recv; if (s.pend && v.t >= s.pend.t) { jouerCoup(s); break; } if (q && r && r.bas && r.or && !r.passe && !s.pend && v.t > r.haut.t + 0.04) { r.passe = 1; placer(q, r.bas); } if (q && q === s.part && r && r.bas) { partenaire(s); if (s.v !== v) break; } }
        else if (s.plan && !s.plan.rate) { const p = s.plan; if (p.type === "smash" && !p.arme && v.t > p.c.t - 0.36 * T.tv) { p.arme = 1; p.o.saut = { t: s.t + 0.06, h: 0.5, d: 0.62 }; p.o.arme = s.t; ev(s, "arme", p.c.x, p.c.y, p.c.z); } if (v.t >= p.c.t) { frapperA(s); break; } }
        if (s.v === v && (v.y <= 0 || v.t > 7)) tomber(s); break;
      }
      case "point": if (s.tp > 1.15) { if (T.mode === "match" && (s.reussi || s.contre >= T.but)) { phase(s, "fin"); s.v = null; s.tp = 0.7; } else servirPret(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "pause"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // D'un geste (dx, dy) en pixels du jeu au coup et au côté. Un toucher simple passe par sa place à l'écran (x).
  function lire(dx, dy, x) {
    const a = Math.abs(dx), b = Math.abs(dy); if (Math.hypot(dx, dy) < 13) return { type: "amorti", u: borne((x - 180) / 95, -1, 1) };
    if (b < a * 0.42) return { type: "tendu", u: dx < 0 ? -1 : 1 }; const u = borne(dx / b / 0.9, -1, 1); return { type: dy < 0 ? "degage" : "smash", u: Math.abs(u) < 0.12 ? 0 : u };
  }
  const COEUR = { creer, pas, lancer, tour, score, frapper, lire, enVol, bonCote, prevoir, porter, REG, DUR, NIVEAUX, JOUEURS, HW, HWD, HD };
  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra, au-dessus et derrière votre ligne de fond, au téléobjectif : HZ est l'horizon à l'écran, HC sa hauteur (m), CZ sa place.
  const F = 575, CZ = -17, HC = 7.4, HZ = 120, proj = (x, y, z) => { const k = F / (z - CZ); return [180 + x * k, HZ + (HC - y) * k, k]; };
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tracer = (g, L) => { g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.closePath(); };
  const plan = (g, L, coul) => { tracer(g, L); g.fillStyle = coul; g.fill(); }, sol = (g, a, b, c, d, coul) => plan(g, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], coul);
  const deg = (g, x0, y0, x1, y1, L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
  const halo = (g, x, y, r, coul, a, ry) => { g.save(); g.translate(x, y); if (ry) g.scale(1, ry); const d = g.createRadialGradient(0, 0, 0, 0, 0, r); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(0.4, "rgba(" + coul + "," + a * 0.36 + ")"); d.addColorStop(1, "rgba(" + coul + ",0)"); g.fillStyle = d; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  const rect = (g, x, y, l, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, l, h, r); g.fill(); };
  // Les lieux. sol : le sol autour ; tapis : le court ; lignes ; ombre : longueur de l'ombre portée par mètre de hauteur (x, z), nette (n) ; brille : reflet du sol ; lum : couleur de la lumière ; ton : lumière posée sur les joueurs.
  const LIEUX = {
    gymnase: { sol: ["#A8713A", "#E3B071"], tapis: ["#2C7A5E", "#49A883"], lignes: "#FFFBF2", ombre: [0.55, -0.25, 0.3], brille: 0.16, lum: "255,214,140", ton: [-1, 0.3] },
    reserve: { sol: ["#6E7488", "#A6ABBB"], tapis: ["#3C5C94", "#5F86C4"], lignes: "#FFFBF2", ombre: [0.1, -0.12, 0.34], brille: 0.12, lum: "255,232,180", ton: [0, 0.22] },
    toit: { sol: ["#7D4A58", "#C98362"], tapis: ["#8C4A66", "#C9706A"], lignes: "#FFF0D0", ombre: [-0.35, -1.5, 0.34], brille: 0, lum: "255,170,90", ton: [1, 0.4] },
    amphi: { sol: ["#1B1040", "#38246E"], tapis: ["#4B2FA6", "#6F55CC"], lignes: "#FFFFFF", ombre: [0, -0.7, 0.42], brille: 0.22, lum: "190,205,255", ton: [0, 0.3] },
    nuit: { sol: ["#05021C", "#0D0638"], tapis: ["#0B0533", "#1A0C5A"], lignes: "#4CF3E0", ombre: [0, -0.1, 0.5], brille: 0.3, lum: "150,90,255", neon: 1, ton: [0, 0.1] },
    serre: { sol: ["#B4694A", "#DE9A72"], tapis: ["#4E8F58", "#7DBB74"], lignes: "#FFFFFF", ombre: [-0.6, -0.35, 0.28], brille: 0.05, lum: "255,250,205", ton: [1, 0.32] },
    zac: { sol: ["#A9C6DC", "#E2F0FA"], tapis: ["#5E97C6", "#86B9DF"], lignes: "#FFFFFF", ombre: [0, -0.08, 0.2], brille: 0.34, lum: "225,245,255", ton: [0, 0.4] },
    arene: { sol: ["#150A44", "#33207F"], tapis: ["#A92B3E", "#DB4F4A"], lignes: "#FFFFFF", ombre: [0.3, -0.3, 0.42], brille: 0.3, lum: "255,240,205", ton: [-1, 0.42], deux: 1 },
    hangar: { sol: ["#2E3240", "#5B6072"], tapis: ["#4A4F63", "#747B92"], lignes: "#FFD84A", ombre: [0, -0.6, 0.42], brille: 0.16, lum: "255,150,110", ton: [0, 0.2] },
    ville: { sol: ["#1A2350", "#34407A"], tapis: ["#234A7C", "#3E74AC"], lignes: "#FFE9A8", ombre: [-0.5, -0.6, 0.4], brille: 0.12, lum: "200,215,255", ton: [1, 0.3] },
  };
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"];
  function badaud(g, x, y, e, h, sombre) {
    const t = TENUES[Math.floor(h() * 8)], p = PEAUX[Math.floor(h() * 4)], c = h(); rect(g, x - e * 0.5, y - e * 0.1, e, e * 1.3, [e * 0.42, e * 0.42, 0, 0], sombre ? "rgba(28,14,86,.96)" : t); if (!sombre) { g.fillStyle = "rgba(20,4,70,.28)"; g.fillRect(x + e * 0.1, y, e * 0.4, e * 1.2); }
    g.fillStyle = sombre ? "rgba(50,32,126,.96)" : p; g.beginPath(); g.arc(x, y - e * 0.42, e * 0.36, 0, 6.3); g.fill(); g.fillStyle = sombre ? "rgba(84,60,170,.96)" : c < 0.4 ? "#A8E3F2" : c < 0.7 ? "#3A2316" : "#8C5A2C"; g.beginPath(); g.arc(x, y - e * 0.52, e * 0.38, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
  }
  // Une salle : mur du fond (z = 11), murs de côté, plafond, plinthe.
  function salle(g, fond, cote, plaf, X, HP) {
    const z = 11; X = X || 7.4; HP = HP || 9.6; plan(g, [[-X, HP, z], [X, HP, z], [X, HP, -6], [-X, HP, -6]], deg(g, 0, 40, 0, proj(0, HP, z)[1], plaf)); plan(g, [[-X, 0, z], [X, 0, z], [X, HP, z], [-X, HP, z]], deg(g, 0, proj(0, HP, z)[1], 0, proj(0, 0, z)[1], fond));
    for (const s of [-1, 1]) { const a = proj(s * X, 0, z), b = proj(s * X, 0, 1); plan(g, [[s * X, 0, z], [s * X, 0, -6], [s * X, HP, -6], [s * X, HP, z]], deg(g, a[0], 0, b[0], 0, cote)); }
  }
  // Un panneau posé contre un mur de côté, de z0 à z1 et de y0 à y1.
  const flanc = (g, s, X, z0, z1, y0, y1, c) => plan(g, [[s * X, y0, z0], [s * X, y0, z1], [s * X, y1, z1], [s * X, y1, z0]], c);
  const ecusson = (g, logo, x, y, r, bord) => { rect(g, x - r + 1.5, y - r + 2, 2 * r, 2 * r, r, "rgba(13,2,40,.35)"); rect(g, x - r, y - r, 2 * r, 2 * r, r, C); if (logo && logo.complete && logo.naturalWidth) g.drawImage(logo, x - r * 0.93, y - r * 0.93, r * 1.86, r * 1.86); else texte(g, "P", x, y + 1, r, N); g.strokeStyle = bord || Y; g.lineWidth = Math.max(1, r * 0.1); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); };
  // Une ville en silhouettes, sur plusieurs plans.
  function immeubles(g, h, y, L) { for (const [haut, coul, fen, pas] of L) for (let x = -10; x < W + 10;) { const l = pas * (0.6 + h() * 0.9), e = haut * (0.45 + h() * 0.75); g.fillStyle = coul; g.fillRect(x, y - e, l + 1, e + 2); if (h() < 0.3) g.fillRect(x + l * 0.45, y - e - 9, 1.6, 9); if (fen) for (let a = x + 3; a < x + l - 3; a += 5) for (let b = y - e + 4; b < y - 4; b += 6) if (h() < fen[1]) { g.fillStyle = fen[0]; g.globalAlpha = 0.35 + h() * 0.65; g.fillRect(a, b, 2.3, 3); g.globalAlpha = 1; } x += l; } }
  const DECORS = {
    // Le gymnase un soir d'entraînement : hautes baies au soleil rasant, espaliers, banc des copains.
    gymnase(g, h, logo) {
      salle(g, ["#5A3A78", "#A9728C", "#E0B08A"], ["#C79A78", "#7F5A7A"], ["#2A1550", "#4C2F78"]);
      g.strokeStyle = "rgba(30,12,70,.7)"; g.lineWidth = 3; for (let z = 10; z > -2; z -= 3) { const a = proj(-7.4, 9, z), b = proj(7.4, 9, z); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      for (let i = 0; i < 5; i++) { const a = proj(-6.6 + i * 2.75, 8.4, 11), b = proj(-4.4 + i * 2.75, 3.9, 11), l = b[0] - a[0], e = b[1] - a[1]; rect(g, a[0] - 2, a[1] - 2, l + 4, e + 4, 3, "#341A5C"); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#F07F4F", "#FFC46B", "#FFF1C0"]); g.fillRect(a[0], a[1], l, e); g.fillStyle = "rgba(90,40,90,.55)"; g.beginPath(); g.moveTo(a[0], b[1]); for (let j = 0; j <= 6; j++) g.lineTo(a[0] + l * j / 6, b[1] - 8 - h() * 12); g.lineTo(b[0], b[1]); g.fill(); g.fillStyle = "#341A5C"; g.fillRect(a[0] + l / 2 - 1, a[1], 2, e); g.fillRect(a[0], a[1] + e * 0.4, l, 2); }
      const w = proj(-7.4, 3.4, 11), v = proj(7.4, 0, 11); g.fillStyle = deg(g, 0, w[1], 0, v[1], ["#6B3A2A", "#8E5636"]); g.fillRect(w[0], w[1], v[0] - w[0], v[1] - w[1]); g.fillStyle = "rgba(30,8,40,.28)"; for (let x = w[0]; x < v[0]; x += 11) g.fillRect(x, w[1], 1.2, v[1] - w[1]);
      for (const s of [-1, 1]) for (let z = 1.5; z < 10.5; z += 2.5) { flanc(g, s, 7.3, z, z + 2, 0.3, 4.6, "rgba(60,25,40,.35)"); g.strokeStyle = "#A8713A"; for (let y = 0.6; y < 4.6; y += 0.45) { const a = proj(s * 7.2, y, z), b = proj(s * 7.2, y, z + 2); g.lineWidth = 0.07 * a[2]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      const b = proj(0, 2.75, 11); rect(g, 180 - 66, b[1] - 9, 132, 18, 4, N); texte(g, "PHARMACOTECHNIE", 188, b[1] + 1, 10.5, Y); ecusson(g, logo, 180 - 62, b[1], 13);
      for (let i = 0; i < 13; i++) { const p = proj(-6 + i, 0.85, 10.2); badaud(g, p[0], p[1], p[2] * 0.6, h); } plan(g, [[-6.6, 0.55, 10], [6.6, 0.55, 10], [6.6, 0.7, 10], [-6.6, 0.7, 10]], "#C98B4C");
      g._apres = () => { for (let i = 0; i < 4; i++) { const x = -5.8 + i * 2.9; plan(g, [[x, 0, 7], [x + 1.3, 0, 7], [x + 4.1, 0, -6], [x + 2.8, 0, -6]], deg(g, 0, 300, 0, 500, ["rgba(255,205,120,0)", "rgba(255,205,120,.3)", "rgba(255,190,110,.24)", "rgba(255,190,110,0)"])); } };
    },
    // La réserve : deux murs de cartons en perspective, lampes suspendues, le monte-charge au fond.
    reserve(g, h, logo) {
      salle(g, ["#23284A", "#4A5175", "#7F86A3"], ["#565C7C", "#2C3150"], ["#12142C", "#23284A"], 7.8, 9.8);
      const a = proj(-2.2, 4.6, 11), b = proj(2.2, 0, 11); rect(g, a[0] - 4, a[1] - 4, b[0] - a[0] + 8, b[1] - a[1] + 4, 3, "#1A1C36"); g.fillStyle = deg(g, a[0], 0, b[0], 0, ["#8D95B4", "#C4CADD", "#8088A6"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.fillStyle = "#1A1C36"; g.fillRect(179, a[1], 2, b[1] - a[1]); g.fillStyle = Y; for (let i = 0; i < 9; i++) { g.save(); g.translate(a[0] + 5 + i * 10, b[1] - 6); g.transform(1, 0, -0.6, 1, 0, 0); g.fillRect(0, 0, 5, 6); g.restore(); } ecusson(g, logo, 180, a[1] - 20, 13); texte(g, "RÉSERVE", 180, a[1] + 11, 9, N);
      const CART = ["#C99258", "#B67F47", "#DDAA70", "#A87140"];
      for (const s of [-1, 1]) {
        for (const [X, zf] of [[6.4, 10.5], [4.5, 10.8]]) for (let z = zf; z > (X < 5 ? 10.2 : -2); z -= 1.05) for (let y = 0; y < 4; y++) {
          const y0 = 0.15 + y * 1.75, lx = s * X; if (X < 5) { const p = proj(lx, y0, z), l = 1.7 * p[2]; for (let i = 0; i < 2; i++) { const e = (0.9 + h() * 0.6) * p[2], q = CART[Math.floor(h() * 4)]; rect(g, p[0] - l / 2 + i * l * 0.5, p[1] - e, l * 0.46, e, 1, q); g.fillStyle = "rgba(255,240,205,.5)"; g.fillRect(p[0] - l / 2 + i * l * 0.5 + l * 0.2, p[1] - e, 2, e); } g.fillStyle = "#E8743B"; g.fillRect(p[0] - l / 2, p[1], l, 2.6); continue; }
          const e = 0.8 + h() * 0.7, q = CART[Math.floor(h() * 4)]; flanc(g, s, X, z - 0.95, z, y0, y0 + e, q); flanc(g, s, X, z - 0.55, z - 0.42, y0, y0 + e, "rgba(255,240,205,.45)"); flanc(g, s, X, z - 0.35, z - 0.1, y0 + e * 0.5, y0 + e * 0.8, "rgba(255,255,255,.75)"); flanc(g, s, X, z - 1.05, z, y0 - 0.13, y0, "#E8743B"); if ((z * 10 | 0) % 3 === 0) flanc(g, s, X, z - 0.06, z + 0.04, y0 - 0.1, y0 + 1.7, "#2B4C8C");
        }
      }
      for (const z of [8, 3, -2]) { const p = proj(0, 8.3, z), r = p[2] * 0.75; g.strokeStyle = "#0C0E20"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(180, 40); g.lineTo(180, p[1]); g.stroke(); halo(g, 180, p[1] + 5, r * 3.2, "255,232,180", 0.55); g.fillStyle = "#2B4C8C"; g.beginPath(); g.moveTo(180 - r, p[1] + 4); g.quadraticCurveTo(180, p[1] - r, 180 + r, p[1] + 4); g.fill(); g.fillStyle = "#FFF6D5"; g.beginPath(); g.ellipse(180, p[1] + 4, r * 0.8, r * 0.2, 0, 0, 6.3); g.fill(); }
      g._apres = () => { for (const z of [5, 0, -5]) { const p = proj(0, 0, z); halo(g, 180, p[1], p[2] * 3.4, "255,232,180", 0.24, 0.42); } };
    },
    // Le toit de l'hôpital, de jour finissant (jour) ou de nuit.
    toit(g, h, logo) { DECORS.haut(g, h, logo, { ciel: ["#3D2B78", "#A3477F", "#F0785A", "#FFC873"], astre: [92, 224, 24, "255,190,90", "#FFF0BC"], L: [[92, "#A35080", null, 30], [64, "#74366F", ["#FFD98A", 0.18], 26], [36, "#46225C", ["#FFD98A", 0.34], 34]], mur: ["#6E3A58", "#3E1F4C"], nuage: "255,150,110" }); },
    ville(g, h, logo) { DECORS.haut(g, h, logo, { ciel: ["#050A2C", "#122058", "#2C3F8A", "#5566AE"], astre: [286, 92, 15, "210,225,255", "#FBFBF0"], L: [[104, "#1C2A66", ["#A9C4FF", 0.2], 30], [74, "#121C4C", ["#FFD98A", 0.4], 26], [40, "#0A1134", ["#FFE3A0", 0.52], 34]], mur: ["#1C2858", "#0C1436"], nuit: 1, nuage: "120,140,210" }); },
    haut(g, h, logo, o) {
      const y = 262; g.fillStyle = deg(g, 0, 40, 0, y, o.ciel); g.fillRect(0, 0, W, y + 4); if (o.nuit) for (let i = 0; i < 120; i++) { g.fillStyle = "rgba(255,255,255," + (0.2 + h() * 0.8) + ")"; g.beginPath(); g.arc(h() * W, 42 + h() * 130, 0.4 + h() * 0.8, 0, 6.3); g.fill(); }
      const A = o.astre; halo(g, A[0], A[1], A[2] * 7, A[3], o.nuit ? 0.55 : 0.9); g.fillStyle = A[4]; g.beginPath(); g.arc(A[0], A[1], A[2], 0, 6.3); g.fill(); if (o.nuit) { g.fillStyle = "rgba(160,175,215,.5)"; for (const [a, b, c] of [[-5, -3, 3.6], [5, 4, 2.6], [2, -8, 1.8]]) { g.beginPath(); g.arc(A[0] + a, A[1] + b, c, 0, 6.3); g.fill(); } }
      for (let i = 0; i < 7; i++) { const x = h() * W, b = 74 + h() * 100, l = 50 + h() * 70; g.fillStyle = "rgba(" + o.nuage + "," + (o.nuit ? 0.12 : 0.3) + ")"; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + (j - 1.5) * l * 0.3, b + (h() - 0.5) * 6, l * 0.4, 3 + h() * 4, 0, 0, 6.3); g.fill(); } }
      immeubles(g, h, y, o.L); g.fillStyle = deg(g, 0, 226, 0, y, ["rgba(" + A[3] + ",0)", "rgba(" + A[3] + "," + (o.nuit ? 0.12 : 0.34) + ")"]); g.fillRect(0, 226, W, 36);
      // Le parapet, l'édicule de ventilation, l'enseigne de l'hôpital, l'hélice qui tourne plus tard.
      const p = proj(0, 1.1, 11), q = proj(0, 0, 11); g.fillStyle = deg(g, 0, p[1], 0, q[1], o.mur); g.fillRect(0, p[1], W, q[1] - p[1] + 3); g.fillStyle = "rgba(255,230,200,.3)"; g.fillRect(0, p[1], W, 2);
      const a = proj(-6.6, 3.2, 10.5), b = proj(-3.6, 0, 10.5); rect(g, a[0], a[1], b[0] - a[0], b[1] - a[1], 2, o.nuit ? "#27356E" : "#5A2F55"); g.fillStyle = "rgba(0,0,0,.25)"; for (let i = 0; i < 6; i++) g.fillRect(a[0] + 5, a[1] + 8 + i * 6, b[0] - a[0] - 10, 3); const e = proj(4.6, 3.6, 10.5); g.fillStyle = "#2A1550"; g.fillRect(e[0] - 2, e[1], 4, 62); halo(g, e[0], e[1] - 8, 46, "80,170,255", o.nuit ? 0.6 : 0.25); rect(g, e[0] - 19, e[1] - 24, 38, 34, 5, "#2F6FD0"); rect(g, e[0] - 16, e[1] - 21, 32, 28, 3, "#F6FAFF"); ecusson(g, logo, e[0], e[1] - 7, 12, "#2F6FD0");
      if (o.nuit) { g.strokeStyle = "rgba(10,14,40,.9)"; g.lineWidth = 1.2; const G = []; for (const [x0, y0, x1, y1] of [[0, 120, 180, 132], [180, 132, 360, 116]]) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 + 42, x1, y1); g.stroke(); for (let i = 1; i < 11; i++) { const u = i / 11, v = 1 - u; G.push([v * v * x0 + 2 * u * v * (x0 + x1) / 2 + u * u * x1, v * v * y0 + 2 * u * v * (y0 + 42) + u * u * y1 + 3]); } } G.forEach((c, i) => { const t = ["255,214,120", "255,160,110", "190,170,255"][i % 3]; halo(g, c[0], c[1], 13, t, 0.75); g.fillStyle = "rgb(" + t + ")"; g.beginPath(); g.arc(c[0], c[1], 2.5, 0, 6.3); g.fill(); }); }
      g._apres = () => { const s = o.nuit ? 1 : -1; g.fillStyle = deg(g, s < 0 ? 0 : W, 280, s < 0 ? W : 0, 560, ["rgba(" + A[3] + "," + (o.nuit ? 0.14 : 0.42) + ")", "rgba(" + A[3] + ",0)"]); g.fillRect(0, 272, W, H - 272); if (!o.nuit) halo(g, 92, 300, 150, "255,220,150", 0.35, 0.5); };
    },
    // L'amphi : gradins de fauteuils dans l'ombre, le grand écran où s'affiche l'ordonnance (peint à part, il change).
    amphi(g, h) {
      salle(g, ["#0E0730", "#1E1150", "#2C1B69"], ["#2A1A64", "#110A38"], ["#080420", "#160C40"], 7.8, 9.8); rect(g, 74, 84, 212, 118, 6, "#05021A");
      for (const s of [-1, 1]) for (let r = 0; r < 5; r++) { const X = 4.3 + r * 0.9, Y0 = 0.25 + r * 0.62; plan(g, [[s * X, 0, 10.6], [s * X, 0, -3], [s * X, Y0, -3], [s * X, Y0, 10.6]], deg(g, 0, 270, 0, 430, ["#2A1A64", "#3E2A86"])); for (let z = 10; z > -2; z -= 1.15) { const p = proj(s * (X + 0.4), Y0 + 0.75, z), e = p[2] * 0.55; if (p[0] < -14 || p[0] > W + 14) continue; if (h() < 0.62) badaud(g, p[0], p[1], e, h, r > 1 || h() < 0.5); else rect(g, p[0] - e * 0.55, p[1] - e * 0.3, e * 1.1, e * 1.4, [e * 0.3, e * 0.3, 0, 0], "#7A2F55"); } }
      g._apres = () => { halo(g, 180, 300, 190, "170,190,255", 0.42, 0.55); plan(g, [[-2.6, 0, 9], [2.6, 0, 9], [4.6, 0, -8], [-4.6, 0, -8]], deg(g, 0, 280, 0, 580, ["rgba(185,205,255,.24)", "rgba(185,205,255,.05)"])); };
    },
    // La salle de lumière noire : murs éclaboussés de peinture fluorescente, tubes violets.
    nuit(g, h, logo) {
      salle(g, ["#05021C", "#0C0536", "#150A52"], ["#1A0C5E", "#07032A"], ["#02010E", "#0A0430"]); const T = ["#4CF3E0", "#FF5FD0", "#B9FF4A", "#FF9A3C", "#7C8CFF"];
      for (let i = 0; i < 34; i++) { const x = 20 + h() * 320, y = 92 + h() * 168, r = 2 + h() * 9, c = T[Math.floor(h() * 5)]; g.globalAlpha = 0.35 + h() * 0.4; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); for (let j = 0; j < 9; j++) { const a = h() * 6.3, d = r * (1.2 + h() * 1.6); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.16, 0, 6.3); g.fill(); } if (h() < 0.5) g.fillRect(x - 1, y, 2, r * 2 + h() * 16); } g.globalAlpha = 1;
      for (const s of [-1, 1]) for (const y of [2.6, 6.4]) { const a = proj(s * 7.3, y, 10.6), b = proj(s * 7.3, y, 1); g.save(); g.shadowColor = "#A45CFF"; g.shadowBlur = 26; g.strokeStyle = "#D8B8FF"; g.lineWidth = 3.4; g.lineCap = "round"; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } g.restore(); }
      halo(g, 180, 150, 90, "124,140,255", 0.5); ecusson(g, logo, 180, 150, 26, "#4CF3E0"); g._apres = () => { halo(g, 0, 380, 170, "150,80,255", 0.34); halo(g, 360, 380, 170, "150,80,255", 0.34); };
    },
    // Le jardin d'hiver : verrière du matin, pervenches de Madagascar et ifs, les plantes d'où viennent vincristine et paclitaxel.
    serre(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#5FB4EC", "#B9E4FA", "#F6FBE8"]); g.fillRect(0, 0, W, 300); halo(g, 292, 78, 130, "255,250,205", 0.95); for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(110,160,120," + (0.35 + h() * 0.25) + ")"; g.beginPath(); g.ellipse(h() * W, 262, 34 + h() * 40, 24 + h() * 34, 0, 0, 6.3); g.fill(); }
      const cadre = "#F4FAF4"; g.strokeStyle = cadre; for (let i = 0; i <= 8; i++) { const x = -7.4 + i * 1.85, a = proj(x, 0, 11), b = proj(x, 6.2, 11), c = proj(x * 0.12, 9.7, 11), d = proj(x * 0.12, 10.4, -2); g.lineWidth = i % 4 ? 1.8 : 3.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.quadraticCurveTo(b[0], c[1], c[0], c[1]); g.lineTo(d[0], d[1]); g.stroke(); } for (const y of [2, 4.2, 6.2, 8]) { const a = proj(-7.4 * (y > 6.3 ? 0.8 : 1), y, 11), b = proj(7.4 * (y > 6.3 ? 0.8 : 1), y, 11); g.lineWidth = y === 6.2 ? 3.4 : 1.6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      const feuille = (x, y, r, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(r * 0.5, 0, r * 0.55, r * 0.2, 0, 0, 6.3); g.fill(); g.restore(); };
      const pervenche = (x, y, e) => { for (let i = 0; i < 46; i++) feuille(x + (h() - 0.5) * e * 2.2, y - h() * e * 1.5, e * 0.36, h() * 6.3, ["#2F7A44", "#4A9C55", "#246238"][i % 3]); for (let i = 0; i < 12; i++) { const a = x + (h() - 0.5) * e * 2.1, b = y - e * 0.2 - h() * e * 1.4, r = e * 0.13; g.fillStyle = h() < 0.6 ? "#F27BB8" : "#FFE3F2"; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(a + Math.cos(j * 1.257) * r, b + Math.sin(j * 1.257) * r, r * 0.72, 0, 6.3); g.fill(); } g.fillStyle = "#B8246E"; g.beginPath(); g.arc(a, b, r * 0.36, 0, 6.3); g.fill(); } };
      const ifs = (x, y, e) => { for (let i = 0; i < 16; i++) { const v = i / 16, l = e * (1.25 - v) * 0.95; g.strokeStyle = ["#1F4D33", "#2C6642", "#173E29"][i % 3]; g.lineWidth = e * 0.17; g.beginPath(); g.moveTo(x - l, y - v * e * 3 + e * 0.2); g.quadraticCurveTo(x, y - v * e * 3 - e * 0.32, x + l, y - v * e * 3 + e * 0.2); g.stroke(); } for (let i = 0; i < 13; i++) { const v = h(); g.fillStyle = "#E4413A"; g.beginPath(); g.arc(x + (h() - 0.5) * 1.7 * e * (1.1 - v), y - v * e * 2.7, e * 0.09, 0, 6.3); g.fill(); } };
      const bacs = []; for (const s of [-1, 1]) for (const z of [10, 6.4, 3, 0.2]) bacs.push([s, z]); for (const [s, z] of bacs) { const p = proj(s * (z > 8 ? 5.2 : 5.3), 0.75, z), k = p[2]; ((s > 0) === (Math.round(z) % 2 === 0) ? ifs : pervenche)(p[0], p[1], k * 0.85); const l = k * 2.1; g.fillStyle = deg(g, p[0] - l / 2, 0, p[0] + l / 2, 0, ["#C06A48", "#E58F63", "#A4563A"]); g.beginPath(); g.roundRect(p[0] - l / 2, p[1] - 2, l, k * 0.78, 2); g.fill(); g.fillStyle = "rgba(255,230,200,.4)"; g.fillRect(p[0] - l / 2, p[1] - 2, l, 2); }
      for (const [x, m, c] of [[96, "Catharanthus", "#B8246E"], [264, "Taxus", "#1F4D33"]]) { rect(g, x - 31, 239, 62, 15, 3, "#FFFDF4"); g.strokeStyle = c; g.lineWidth = 1.4; g.strokeRect(x - 29, 241, 58, 11); texte(g, m, x, 247, 7.6, c); } ecusson(g, logo, 180, 206, 17, "#3E9B76");
      g._apres = () => { for (let i = 0; i < 34; i++) { const p = proj((h() - 0.5) * 9, 0, -7 + h() * 15); g.fillStyle = "rgba(255,252,205," + (0.07 + h() * 0.1) + ")"; g.beginPath(); g.ellipse(p[0], p[1], p[2] * (0.3 + h() * 0.7), p[2] * (0.1 + h() * 0.2), 0, 0, 6.3); g.fill(); } };
    },
    // La salle propre : plafond filtrant lumineux, vitrage du couloir, passe-plat.
    zac(g, h, logo) {
      salle(g, ["#D5E6F3", "#EEF6FC", "#C6DAEA"], ["#DDEBF6", "#A9C3D8"], ["#8FB2CC", "#CFE3F2"]);
      for (let z = -3; z < 11; z += 2.8) for (let x = -6.6; x < 6; x += 2.7) { plan(g, [[x, 9.55, z], [x + 2.3, 9.55, z], [x + 2.3, 9.55, z + 2.3], [x, 9.55, z + 2.3]], "#FFFFFF"); plan(g, [[x + 0.2, 9.55, z + 0.2], [x + 2.1, 9.55, z + 0.2], [x + 2.1, 9.55, z + 2.1], [x + 0.2, 9.55, z + 2.1]], "#E3F5FF"); } halo(g, 180, 62, 210, "255,255,255", 0.8, 0.3);
      const a = proj(-6.2, 6, 11), b = proj(-1.2, 2.4, 11); rect(g, a[0] - 3, a[1] - 3, b[0] - a[0] + 6, b[1] - a[1] + 6, 5, "#8FA9BE"); g.fillStyle = deg(g, a[0], a[1], b[0], b[1], ["#6C93B4", "#9CC2DE", "#5F86A8"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); for (let i = 0; i < 4; i++) badaud(g, a[0] + 15 + i * 24, b[1] - 20 - (i % 2) * 5, 15, h); g.fillStyle = "rgba(255,255,255,.24)"; g.beginPath(); g.moveTo(a[0] + 20, a[1]); g.lineTo(a[0] + 44, a[1]); g.lineTo(a[0] + 14, b[1]); g.lineTo(a[0], b[1]); g.lineTo(a[0], a[1] + 36); g.fill();
      const c = proj(1.4, 5, 11), d = proj(4, 0, 11); rect(g, c[0], c[1], d[0] - c[0], d[1] - c[1], 3, "#B4CBDD"); rect(g, c[0] + 3, c[1] + 3, d[0] - c[0] - 6, d[1] - c[1] - 3, 2, "#F3F9FD"); rect(g, c[0] + 12, c[1] + 12, d[0] - c[0] - 24, 26, 4, "#8DB4D2"); g.fillStyle = G; g.beginPath(); g.arc(d[0] - 9, c[1] + 54, 3, 0, 6.3); g.fill(); const e = proj(5, 4.2, 11); rect(g, e[0] - 4, e[1], 42, 40, 3, "#9FB9CD"); rect(g, e[0], e[1] + 4, 34, 32, 2, "#DDEBF5"); texte(g, "ISO 5", e[0] + 17, e[1] + 20, 9, "#2F6FA8"); ecusson(g, logo, 180, 118, 16, "#5FA8DC");
      g.fillStyle = "rgba(90,125,155,.5)"; g.fillRect(proj(-7.4, 0, 11)[0], proj(0, 0.22, 11)[1], proj(7.4, 0, 11)[0] - proj(-7.4, 0, 11)[0], 4);
      g._apres = () => { for (let z = -8; z < 10; z += 2.8) for (const x of [-4.2, -1.1, 2]) { const p = proj(x + 1.1, 0, z + 1); halo(g, p[0], p[1], p[2] * 1.5, "255,255,255", 0.4, 0.4); } };
    },
    // La finale : tribunes pleines dans la pénombre, bandeau lumineux, projecteurs.
    arene(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 280, ["#070322", "#160B48", "#2A1870"]); g.fillRect(0, 0, W, 300);
      for (let r = 9; r >= 0; r--) { const y = 236 - r * 15, e = 11.5 - r * 0.62; g.fillStyle = r % 2 ? "#1D1056" : "#23145F"; g.fillRect(0, y - 4, W, 20); for (let x = (r % 2) * e * 0.6; x < W + 6; x += e * 1.24) badaud(g, x + (h() - 0.5) * 3, y, e * 0.92, h, h() < 0.42 + r * 0.05); g.fillStyle = "rgba(8,3,34," + (0.12 + r * 0.055) + ")"; g.fillRect(0, y - 12, W, 28); }
      for (let i = 0; i < 26; i++) { const x = h() * W, y = 90 + h() * 140; halo(g, x, y, 5, "255,250,230", 0.7); }
      g.fillStyle = "#0A0430"; g.fillRect(0, 246, W, 28); const M = ["PHARMACOTECHNIE", "LA FINALE", "LOT CONFORME"], T = [Y, "#FF8A6A", "#8FE0FF"]; for (let i = 0; i < 3; i++) { rect(g, 5 + i * 119, 250, 112, 20, 3, "rgba(255,255,255,.08)"); g.save(); g.shadowColor = T[i]; g.shadowBlur = 14; texte(g, M[i], 61 + i * 119, 260.5, 10, T[i]); g.restore(); }
      g.strokeStyle = "#0A0430"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 60); g.lineTo(W, 60); g.stroke(); for (const x of [36, 108, 252, 324]) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, x, 60, 180 + (x - 180) * 0.4, 460, ["rgba(255,240,205,.3)", "rgba(255,240,205,.05)", "rgba(255,240,205,0)"]); g.beginPath(); g.moveTo(x - 5, 62); g.lineTo(x + 5, 62); g.lineTo(180 + (x - 180) * 0.5 + 76, 470); g.lineTo(180 + (x - 180) * 0.5 - 76, 470); g.fill(); g.restore(); rect(g, x - 11, 51, 22, 12, 3, "#05021A"); halo(g, x, 62, 24, "255,246,215", 0.95); g.fillStyle = "#FFFBEA"; g.beginPath(); g.ellipse(x, 62, 7, 3, 0, 0, 6.3); g.fill(); } ecusson(g, logo, 180, 74, 24);
      g._apres = () => { halo(g, 180, 400, 220, "255,240,205", 0.32, 0.6); };
    },
    // Le hangar du lance-volants : tôle, grande porte ouverte sur la nuit, bandes de danger.
    hangar(g, h, logo) {
      salle(g, ["#171A28", "#2C3145", "#434960"], ["#3B4158", "#14172A"], ["#0A0C18", "#1C2033"], 7.8, 9.8); for (let i = 0; i < 40; i++) { const x = 34 + i * 7.4; g.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.14)"; g.fillRect(x, 84, 3.6, 188); }
      const a = proj(-4.3, 6.6, 11), b = proj(4.3, 0, 11); rect(g, a[0] - 5, a[1] - 5, b[0] - a[0] + 10, b[1] - a[1] + 5, 3, "#0A0C18"); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#0B1440", "#2A3F86", "#7C93CC"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); halo(g, 222, a[1] + 26, 60, "215,228,255", 0.8); g.fillStyle = "#F2F6FF"; g.beginPath(); g.arc(222, a[1] + 26, 9, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.clip(); immeubles(g, h, b[1], [[52, "#131B48", ["#FFD98A", 0.3], 22]]); g.restore();
      for (const s of [-1, 1]) { const x = s < 0 ? a[0] : b[0] - 40; g.fillStyle = deg(g, x, 0, x + 40, 0, ["#5B6380", "#7F88A6", "#4A5170"]); g.fillRect(x, a[1], 40, b[1] - a[1]); g.fillStyle = "rgba(0,0,0,.22)"; for (let i = 1; i < 6; i++) g.fillRect(x, a[1] + i * 22, 40, 2); } g.fillStyle = "#14172A"; g.fillRect(a[0], a[1] - 5, b[0] - a[0], 7); for (let x = a[0]; x < b[0] - 6; x += 16) { g.fillStyle = "#FFD84A"; g.beginPath(); g.moveTo(x, a[1] + 2); g.lineTo(x + 8, a[1] - 5); g.lineTo(x + 16, a[1] - 5); g.lineTo(x + 8, a[1] + 2); g.fill(); }
      for (const s of [-1, 1]) for (const z of [9, 5.5, 2]) { flanc(g, s, 7.1, z - 1.6, z, 0, 2.4, "#6B3A2A"); flanc(g, s, 7.1, z - 1.5, z - 0.1, 0.1, 2.3, "#8A5136"); flanc(g, s, 7.1, z - 1.1, z - 0.5, 0.9, 1.6, "rgba(255,255,255,.55)"); } ecusson(g, logo, 180, 74, 17);
      g._apres = () => { plan(g, [[-3, 0, 11], [3, 0, 11], [5, 0, -6], [-5, 0, -6]], deg(g, 0, 272, 0, 520, ["rgba(170,195,255,.4)", "rgba(170,195,255,0)"])); };
    },
  };
  // Le sol, le tapis du court et ses lignes, en vraie largeur, puis la lumière du lieu.
  function peindreFond(nom, T, l, logo) {
    const c = toile(l, l * H / W), g = c.getContext("2d"), L = LIEUX[nom], h = hasard(nom.length * 977 + 5), y1 = proj(0, 0, 11)[1]; g.scale(l / W, l / W); g.fillStyle = N; g.fillRect(0, 0, W, H); DECORS[nom](g, h, logo);
    g.fillStyle = deg(g, 0, y1, 0, H, L.sol); g.fillRect(0, y1, W, H - y1);
    if (/gymnase|arene/.test(nom)) for (let x = -12; x < 12; x += 0.42) sol(g, x, x + 0.42, -14, 11, h() < 0.5 ? "rgba(60,20,10," + 0.12 * h() + ")" : "rgba(255,255,255," + 0.08 * h() + ")");
    else if (/serre|zac/.test(nom)) { g.strokeStyle = nom === "zac" ? "rgba(120,160,190,.3)" : "rgba(110,45,30,.35)"; g.lineWidth = 1; g.beginPath(); for (let x = -12; x <= 12; x += 1.2) { const a = proj(x, 0, 11), b = proj(x, 0, -14); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } for (let z = -13; z <= 11; z += 1.2) { const y = proj(0, 0, z)[1]; g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
    else for (let i = 0; i < 900; i++) { const y = y1 + Math.pow(h(), 1.3) * (H - y1), e = 0.5 + (y - y1) / 260; g.fillStyle = h() < 0.5 ? "rgba(0,0,0,.09)" : "rgba(255,255,255,.07)"; g.fillRect(h() * W, y, e * 1.8, e * 0.8); }
    // Le tapis : son épaisseur, son ombre, son dégradé, une trame légère, le logo au centre de chaque camp.
    const m = 0.62; sol(g, -HWD - m - 0.12, HWD + m + 0.12, -HD - m - 0.16, HD + m, "rgba(10,2,40,.3)"); sol(g, -HWD - m, HWD + m, -HD - m, HD + m, deg(g, 0, proj(0, 0, HD + m)[1], 0, proj(0, 0, -HD - m)[1], L.tapis)); const bas = proj(0, 0, -HD - m), bw = (HWD + m) * bas[2]; g.fillStyle = "rgba(10,2,40,.35)"; g.fillRect(180 - bw, bas[1], 2 * bw, 3);
    g.save(); tracer(g, [[-HWD - m, 0, -HD - m], [HWD + m, 0, -HD - m], [HWD + m, 0, HD + m], [-HWD - m, 0, HD + m]]); g.clip(); for (let z = -HD - m, i = 0; z < HD + m; z += 1.83, i++) if (i % 2) sol(g, -5, 5, z, z + 1.83, "rgba(255,255,255,.045)"); if (logo && logo.complete && logo.naturalWidth) for (const [z, a] of [[-3.35, 0.2], [3.35, 0.16]]) { const p = proj(0, 0, z + 0.95), q = proj(0, 0, z - 0.95), k = proj(0, 0, z)[2]; g.globalAlpha = L.neon ? a * 1.6 : a; g.drawImage(logo, 180 - 0.95 * k, p[1], 1.9 * k, q[1] - p[1]); } g.restore();
    if (g._apres) { g.save(); g._apres(); g.restore(); }
    // Les lignes. Le couloir du double est assombri quand on joue le simple.
    const e = 0.03, li = (a, b, c1, d) => sol(g, a, b, c1, d, L.lignes); if (!T.duo) for (const s of [-1, 1]) for (const [z0, z1, w] of [[-HD, 0, T.largeN], [0, HD, T.largeA]]) if (w < HWD) sol(g, s * HW, s * HWD, z0, z1, "rgba(10,2,40,.16)");
    g.save(); if (L.neon) { g.shadowColor = L.lignes; g.shadowBlur = 16; } for (const s of [-1, 1]) { li(s * HWD - e, s * HWD + e, -HD, HD); li(s * HW - e, s * HW + e, -HD, HD); li(-HWD, HWD, s * HD - e * 1.3, s * HD + e * 1.3); li(-HWD, HWD, s * 1.98 - e, s * 1.98 + e); li(-HWD, HWD, s * (HD - 0.76) - e, s * (HD - 0.76) + e); li(-e, e, s < 0 ? -HD : 1.98, s < 0 ? -1.98 : HD); } g.restore();
    if (L.brille) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, y1, 0, 470, ["rgba(" + L.lum + "," + L.brille + ")", "rgba(" + L.lum + ",0)"]); g.fillRect(0, y1, W, 200); g.restore(); }
    g.fillStyle = deg(g, 0, y1 - 2, 0, y1 + 16, ["rgba(10,2,40,.4)", "rgba(10,2,40,0)"]); g.fillRect(0, y1 - 2, W, 18); g.fillStyle = deg(g, 0, 540, 0, H, ["rgba(13,2,40,0)", "rgba(13,2,40,.6)"]); g.fillRect(0, 540, W, H - 540); return c;
  }
  // Le filet, à part : mailles, bande blanche, poteaux qui sont des pieds à perfusion avec leur poche.
  const FY = 270, FH = 116;
  function peindreFilet(l, L) {
    const c = toile(l, l * FH / W), g = c.getContext("2d"); g.scale(l / W, l / W); g.translate(0, -FY); const a = proj(-HWD, FIL, 0), b = proj(HWD, 0.76, 0), s0 = proj(0, 0, 0)[1]; g.strokeStyle = L.neon ? "rgba(76,243,224,.42)" : "rgba(28,10,70,.5)"; g.lineWidth = 0.7; g.beginPath(); for (let x = a[0]; x <= b[0] + 0.1; x += 3.4) { g.moveTo(x, a[1]); g.lineTo(x, b[1]); } for (let y = a[1]; y <= b[1]; y += 3.4) { g.moveTo(a[0], y); g.lineTo(b[0], y); } g.stroke();
    g.strokeStyle = "rgba(255,255,255,.16)"; g.beginPath(); for (let x = a[0] + 1; x <= b[0]; x += 3.4) { g.moveTo(x, a[1]); g.lineTo(x, b[1]); } g.stroke(); if (L.neon) { g.shadowColor = "#FF5FD0"; g.shadowBlur = 14; } g.fillStyle = L.neon ? "#FF8FE0" : deg(g, 0, a[1] - 2.5, 0, a[1] + 2.5, ["#FFFFFF", "#CFC9E4"]); g.fillRect(a[0], a[1] - 2.5, b[0] - a[0], 5); g.shadowBlur = 0; g.fillStyle = "rgba(28,10,70,.6)"; g.fillRect(a[0], b[1] - 0.6, b[0] - a[0], 1.2);
    for (const s of [-1, 1]) { const x = 180 + s * (HWD * a[2] + 3); g.fillStyle = "rgba(10,2,40,.35)"; g.beginPath(); g.ellipse(x, s0 + 2, 13, 3.2, 0, 0, 6.3); g.fill(); g.strokeStyle = "#2A1550"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 9, s0 + 1); g.lineTo(x, s0 - 5); g.lineTo(x + 9, s0 + 1); g.stroke(); g.fillStyle = deg(g, x - 2.4, 0, x + 2.4, 0, ["#8E93AE", "#FFFFFF", "#6F7490"]); g.fillRect(x - 2.2, a[1] - 30, 4.4, s0 - a[1] + 27); g.strokeStyle = "#C3C8DA"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 7, a[1] - 26); g.quadraticCurveTo(x, a[1] - 34, x + 7, a[1] - 26); g.stroke(); rect(g, x + s * 6 - 5.5, a[1] - 26, 11, 16, 3.5, "rgba(240,248,255,.92)"); rect(g, x + s * 6 - 4.5, a[1] - 18, 9, 7, 2.5, s < 0 ? O : "#8FC7E8"); g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1; g.beginPath(); g.roundRect(x + s * 6 - 5.5, a[1] - 26, 11, 16, 3.5); g.stroke(); }
    return c;
  }
  /* --- Les personnages, articulés, éclairés selon le lieu --- */
  const ENCRE = "rgba(28,10,70,.92)", MOI = { tenue: "#FF9A4D", bas: "#3D6FB8", peau: "#F3D2B3", coiffe: "charlotte", coul: Y, moi: 1 }, PART = { tenue: "#9C86EC", bas: "#3D6FB8", peau: "#B97F55", coiffe: "charlotte", coul: P, moi: 1 };
  function membre(g, L, w, coul) {
    const tr = () => { g.beginPath(); g.moveTo(L[0][0], L[0][1]); if (L.length > 2) g.quadraticCurveTo(L[1][0], L[1][1], L[2][0], L[2][1]); else g.lineTo(L[1][0], L[1][1]); }; g.lineCap = g.lineJoin = "round"; g.strokeStyle = ENCRE; g.lineWidth = w + 1.9; tr(); g.stroke(); g.strokeStyle = coul; g.lineWidth = w; g.stroke();
    g.save(); g.translate(-w * 0.2, -w * 0.12); g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = w * 0.3; tr(); g.stroke(); g.restore();
  }
  // Le point de contrôle d'un membre à deux segments : le coude ou le genou, poussé du côté voulu.
  const plier = (a, b, l, sens) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * 1.5 * sens; return [(a[0] + b[0]) / 2 - dy / d * h, (a[1] + b[1]) / 2 + dx / d * h]; };
  function raquette(g, x, y, a, k, vif, coul) {
    g.save(); g.translate(x, y); g.rotate(a); const l = 0.6 * k, r = 0.13 * k; g.lineCap = "round"; g.strokeStyle = ENCRE; g.lineWidth = 0.05 * k + 1; g.beginPath(); g.moveTo(0, 0.07 * k); g.lineTo(0, -l + r * 1.6); g.stroke(); g.strokeStyle = coul; g.lineWidth = 0.05 * k; g.beginPath(); g.moveTo(0, 0.07 * k); g.lineTo(0, -0.12 * k); g.stroke(); g.strokeStyle = "#E9ECF6"; g.lineWidth = Math.max(0.9, 0.022 * k); g.beginPath(); g.moveTo(0, -0.12 * k); g.lineTo(0, -l + r * 1.6); g.stroke();
    g.fillStyle = vif ? "rgba(255,226,120,.75)" : "rgba(255,255,255,.3)"; g.beginPath(); g.ellipse(0, -l, r, r * 1.35, 0, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 0.5; g.beginPath(); for (let i = -2; i < 3; i++) { const c = Math.sqrt(1 - i * i / 9); g.moveTo(i * r / 3, -l - r * 1.35 * c); g.lineTo(i * r / 3, -l + r * 1.35 * c); g.moveTo(-r * c, -l + i * r * 0.45); g.lineTo(r * c, -l + i * r * 0.45); } g.stroke(); g.strokeStyle = ENCRE; g.lineWidth = 0.045 * k + 1.2; g.beginPath(); g.ellipse(0, -l, r, r * 1.35, 0, 0, 6.3); g.stroke(); g.strokeStyle = coul; g.lineWidth = 0.045 * k; g.stroke(); g.restore();
  }
  // p : le joueur ; q : sa tenue ; avant : temps avant son coup (s) ; lum : le lieu ; logo ; t : l'heure pour respirer.
  function perso(g, s, p, q, avant, L, logo, calme) {
    const [px, py, k0] = proj(p.x, p.y, p.z), k = k0 * 1.07, m = q.moi ? 1 : -1, ge = p.geste, sp = Math.hypot(p.vx, p.vz), t = s.t, S = (x, y) => [px + x * k, py - y * k], joie = p.humeur > 0 && !calme ? Math.abs(Math.sin(t * 8 + p.hx)) * 0.12 : 0;
    const u = ge ? (t - ge.t) / ge.d : 1, basse = ge && ge.k === "bas" && u < 0.8, cr = 0.05 + (sp > 0.4 ? 0.05 : 0) + (basse ? 0.16 * (1 - u) : 0) + (p.humeur < 0 ? 0.05 : 0) - joie * 0.4 + (sp < 0.2 && !calme ? Math.sin(t * 3 + p.hx * 5) * 0.008 : 0), pen = borne(p.vx * 0.045, -0.2, 0.2), hy = 0.92 - cr, ey = 1.43 - cr + joie, la = borne(p.vx * 0.05, -0.18, 0.18);
    // Le contact, dans le repère du joueur ; sa raquette passe par lui.
    const cx = ge && ge.x !== undefined ? borne((ge.x - p.x) / 1.07, -1.25, 1.25) : m * 0.5, cy = ge && ge.y !== undefined ? borne((ge.y - p.y) / 1.07, 0.1, 2.6) : 1.2, haut = ge ? ge.k === "haut" : false; let ha = [m * 0.44, 1.06 - cr], a = m * 0.42, vif = false;
    const arme = [m * 0.52, 1.72 - cr], aArme = m * 0.62, pret = [m * 0.44, 1.06 - cr];
    if (ge && ge.k !== "vide" && u < 1) {
      const a0 = haut ? Math.atan2(cx - m * 0.2, 1.1) : Math.atan2(cx - m * 0.14, cy - 1.15), h0 = [cx - Math.sin(a0) * 0.56, cy - Math.cos(a0) * 0.56], v = doux(u / 0.55), w = doux((u - 0.6) / 0.4); const a1 = haut ? a0 - m * (ge.type === "amorti" ? 1 : 2.5) : a0 - m * (Math.abs(a0) + 0.5), h1 = haut ? [-m * 0.12, ge.type === "amorti" ? 1.45 : 0.95] : [m * 0.12, 1.5];
      ha = [mel(mel(h0[0], h1[0], v), pret[0], w), mel(mel(h0[1], h1[1], v), pret[1], w)]; a = mel(mel(a0, a1, v), m * 0.42, w); vif = u < 0.3;
    } else if (ge && ge.k === "vide") { const v = doux(u); ha = [mel(m * 0.4, -m * 0.15, v), mel(1.75, 0.9, v)]; a = mel(m * 0.3, -m * 2.3, v); }
    else if (p.humeur > 0) { ha = [m * 0.36, 1.98]; a = m * 0.2 + (calme ? 0 : Math.sin(t * 9) * 0.25); } else if (p.humeur < 0) { ha = [m * 0.36, 0.72]; a = m * 2.7; }
    else if (avant !== null && avant < 0.42) { const v = doux(1 - avant / 0.42); ha = [mel(pret[0], arme[0], v), mel(pret[1], arme[1], v)]; a = mel(m * 0.42, aArme, v); } else if (p.leve) { ha = arme; a = aArme; }
    // L'ombre portée : ronde sous les pieds, longue dans le sens de la lumière.
    const o = proj(p.x, 0, p.z), om = (dx, dz, al) => { const e = proj(p.x + dx * 1.5, 0, p.z + dz * 1.5), ex = e[0] - o[0], ez = e[1] - o[1], l = Math.hypot(ex, ez); if (l < 5) return; g.save(); g.translate(o[0] + ex / 2, o[1] + ez / 2); g.rotate(Math.atan2(ez, ex)); g.fillStyle = "rgba(14,3,46," + al + ")"; g.beginPath(); g.ellipse(0, 0, l / 2 + k * 0.1, k * 0.15, 0, 0, 6.3); g.fill(); g.restore(); };
    g.fillStyle = "rgba(14,3,46," + L.ombre[2] + ")"; g.beginPath(); g.ellipse(o[0], o[1] + 1, k * (0.36 - p.y * 0.1), k * 0.12, 0, 0, 6.3); g.fill(); om(L.ombre[0], L.ombre[1], L.ombre[2] * 0.7); if (L.deux) om(-L.ombre[0], L.ombre[1], L.ombre[2] * 0.45);
    if (L.neon) { g.save(); g.shadowColor = q.coul; g.shadowBlur = 13; }
    // Les jambes : course, fente, appuis.
    const ph = p.pasJ || 0, court = sp > 0.5, fen = basse ? (1 - u) * 0.3 * (cx < 0 ? -1 : 1) : 0, han = [S(la - 0.1, hy), S(la + 0.1, hy)]; for (const i of [0, 1]) { const d = i ? 1 : -1, f = court ? Math.sin(ph + i * Math.PI) : 0, lv = court ? Math.max(0, Math.cos(ph + i * Math.PI)) * 0.2 : 0, fx = d * (0.2 + (court ? 0 : 0.05)) + f * 0.22 * borne(p.vx / 2.5, -1, 1) + (fen * d > 0 ? fen * 1.3 : 0), pied = S(fx, lv + 0.05), ge0 = plier(han[i], pied, 0.47 * k, -d * (court ? 0.34 : 0.22)); membre(g, [han[i], ge0, pied], 0.15 * k, q.bas); membre(g, [[mel(ge0[0], pied[0], 0.82), mel(ge0[1], pied[1], 0.78)], pied], 0.11 * k, "#FFFFFF"); g.fillStyle = ENCRE; g.beginPath(); g.roundRect(pied[0] - 0.11 * k + d * 0.02 * k, pied[1] - 0.05 * k, 0.22 * k, 0.12 * k, 0.05 * k); g.fill(); g.fillStyle = q.coul; g.fillRect(pied[0] - 0.08 * k + d * 0.02 * k, pied[1] - 0.025 * k, 0.16 * k, 0.03 * k); }
    // Le bras libre, le torse, la tête, puis le bras à la raquette.
    const ep = [S(la + pen - 0.2, ey), S(la + pen + 0.2, ey)], iR = m > 0 ? 1 : 0, libreB = ep[1 - iR], ml = p.humeur > 0 ? S(-m * 0.4, 1.95) : avant !== null && avant < 0.4 && !ge ? S(-m * 0.3, 1.86 - cr) : S(la - m * 0.44, 1.02 - cr + (court ? Math.sin(ph) * 0.1 : 0)); membre(g, [libreB, plier(libreB, ml, 0.3 * k, m), ml], 0.115 * k, q.masque ? q.tenue : q.peau); g.fillStyle = q.masque ? B : q.peau; g.beginPath(); g.arc(ml[0], ml[1], 0.065 * k, 0, 6.3); g.fill();
    const A = S(la + pen - 0.25, ey + 0.06), D = S(la + pen + 0.25, ey + 0.06), E = S(la + 0.18, hy - 0.05), H1 = S(la - 0.18, hy - 0.05), lu = L.ton[0], cor = () => { g.beginPath(); g.moveTo(A[0], A[1] + 0.05 * k); g.quadraticCurveTo((A[0] + D[0]) / 2, A[1] - 0.07 * k, D[0], D[1] + 0.05 * k); g.quadraticCurveTo(D[0] - 0.03 * k, (D[1] + E[1]) / 2, E[0], E[1]); g.lineTo(H1[0], H1[1]); g.quadraticCurveTo(A[0] + 0.03 * k, (A[1] + H1[1]) / 2, A[0], A[1] + 0.05 * k); g.closePath(); };
    cor(); g.fillStyle = q.tenue; g.fill(); g.fillStyle = deg(g, A[0], 0, D[0], 0, lu < 0 ? ["rgba(255,255,255,.42)", "rgba(255,255,255,0)", "rgba(28,6,76,.4)"] : lu > 0 ? ["rgba(28,6,76,.4)", "rgba(255,255,255,0)", "rgba(255,255,255,.42)"] : ["rgba(28,6,76,.3)", "rgba(255,255,255,.2)", "rgba(28,6,76,.3)"]); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 1.1; g.stroke();
    const mx = (A[0] + D[0]) / 2, my = A[1] + 0.27 * k; if (q.moi || q.neon) { const r = 0.155 * k; g.fillStyle = C; g.beginPath(); g.arc(mx, my, r, 0, 6.3); g.fill(); if (logo.complete && logo.naturalWidth) g.drawImage(logo, mx - r * 0.95, my - r * 0.95, r * 1.9, r * 1.9); } else if (q.cravate) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(mx - 0.1 * k, A[1]); g.lineTo(mx + 0.1 * k, A[1]); g.lineTo(mx, A[1] + 0.3 * k); g.fill(); g.fillStyle = q.coul; g.beginPath(); g.moveTo(mx - 0.03 * k, A[1] + 0.02 * k); g.lineTo(mx + 0.03 * k, A[1] + 0.02 * k); g.lineTo(mx + 0.045 * k, A[1] + 0.32 * k); g.lineTo(mx, A[1] + 0.38 * k); g.lineTo(mx - 0.045 * k, A[1] + 0.32 * k); g.fill(); } else { g.fillStyle = q.coul; g.globalAlpha = 0.9; g.fillRect(mx - 0.21 * k, my - 0.035 * k, 0.42 * k, 0.075 * k); g.globalAlpha = 1; }
    const T0 = S(la + pen * 1.4, ey + 0.25), r = 0.165 * k; membre(g, [S(la + pen, ey + 0.04), [T0[0], T0[1] + r * 0.6]], 0.1 * k, q.peau); g.fillStyle = q.peau; g.beginPath(); g.ellipse(T0[0], T0[1], r * 0.92, r * 1.05, 0, 0, 6.3); g.fill(); g.fillStyle = deg(g, T0[0] - r, 0, T0[0] + r, 0, lu > 0 ? ["rgba(60,14,60,.34)", "rgba(255,255,255,.2)"] : ["rgba(255,255,255,.2)", "rgba(60,14,60,.34)"]); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 1; g.stroke();
    const ch = "#3A2316"; if (q.moi) { g.fillStyle = q.coiffe === "charlotte" ? "#9BD8EE" : ch; g.beginPath(); g.arc(T0[0], T0[1] - r * 0.12, r * 1.1, Math.PI * 0.86, Math.PI * 2.14); g.closePath(); g.fill(); g.strokeStyle = ENCRE; g.stroke(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 0.9; g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(T0[0] + i * r * 0.2, T0[1] - r * 1.05); g.quadraticCurveTo(T0[0] + i * r * 0.5, T0[1] - r * 0.4, T0[0] + i * r * 0.42, T0[1] + r * 0.2); } g.stroke(); }
    else {
      const v = s.v, ex = v ? borne((v.x - p.x) * 0.06, -0.22, 0.22) * r : 0, ez = v ? borne(1.6 - v.y, -1.5, 1.2) * 0.1 * r : 0; g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(T0[0] - r * 0.34, T0[1] + r * 0.05, r * 0.2, r * 0.23, 0, 0, 6.3); g.ellipse(T0[0] + r * 0.34, T0[1] + r * 0.05, r * 0.2, r * 0.23, 0, 0, 6.3); g.fill(); g.fillStyle = N; g.beginPath(); g.arc(T0[0] - r * 0.34 + ex, T0[1] + r * 0.05 + ez, r * 0.12, 0, 6.3); g.arc(T0[0] + r * 0.34 + ex, T0[1] + r * 0.05 + ez, r * 0.12, 0, 6.3); g.fill();
      if (q.masque) rect(g, T0[0] - r * 0.7, T0[1] + r * 0.3, r * 1.4, r * 0.66, r * 0.25, "#CFE6F7"); else { g.strokeStyle = N; g.lineWidth = 1.1; g.beginPath(); if (p.humeur > 0) g.arc(T0[0], T0[1] + r * 0.42, r * 0.28, 0.1, 3); else if (p.humeur < 0) g.arc(T0[0], T0[1] + r * 0.78, r * 0.25, 3.4, 6); else { g.moveTo(T0[0] - r * 0.2, T0[1] + r * 0.6); g.lineTo(T0[0] + r * 0.2, T0[1] + r * 0.6); } g.stroke(); }
      const calot = (c, bas) => { g.fillStyle = c; g.beginPath(); g.arc(T0[0], T0[1] - r * 0.1, r * 1.06, Math.PI * (1 + bas), Math.PI * (2 - bas)); g.closePath(); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 1; g.stroke(); }; if (q.coiffe === "queue") { g.fillStyle = ch; g.beginPath(); g.ellipse(T0[0] + r * 1.05, T0[1] - r * 0.3 + (court ? Math.sin(ph) * r * 0.2 : 0), r * 0.32, r * 0.75, -0.5, 0, 6.3); g.fill(); calot(ch, 0.1); g.fillStyle = q.coul; g.fillRect(T0[0] - r * 0.92, T0[1] - r * 0.55, r * 1.84, r * 0.2); }
      else if (q.coiffe === "casquette") { calot(q.coul, 0.12); g.fillStyle = q.coul; g.beginPath(); g.ellipse(T0[0], T0[1] - r * 0.42, r * 1.02, r * 0.22, 0, 0, 6.3); g.fill(); g.strokeStyle = ENCRE; g.stroke(); } else if (q.coiffe === "charlotte") calot("#9BD8EE", 0.02); else { calot(ch, 0.12); if (q.coiffe === "bandeau") { g.fillStyle = q.coul; g.fillRect(T0[0] - r * 0.95, T0[1] - r * 0.52, r * 1.9, r * 0.24); } }
    }
    const er = ep[iR], hr = S(ha[0], ha[1]), dm = Math.hypot(hr[0] - er[0], hr[1] - er[1]), lx = 0.66 * k; if (dm > lx) { hr[0] = er[0] + (hr[0] - er[0]) * lx / dm; hr[1] = er[1] + (hr[1] - er[1]) * lx / dm; } raquette(g, hr[0], hr[1], a, k, vif, q.coul); membre(g, [er, plier(er, hr, 0.33 * k, -m), hr], 0.115 * k, q.masque ? q.tenue : q.peau); membre(g, [er, [mel(er[0], hr[0], 0.2), mel(er[1], hr[1], 0.2) + 0.01 * k]], 0.15 * k, q.tenue); g.fillStyle = q.masque ? B : q.peau; g.strokeStyle = ENCRE; g.lineWidth = 1; g.beginPath(); g.arc(hr[0], hr[1], 0.068 * k, 0, 6.3); g.fill(); g.stroke();
    if (vif && !calme && ge.type !== "amorti") { g.save(); g.strokeStyle = "rgba(255,255,255," + 0.5 * (1 - u / 0.3) + ")"; g.lineWidth = k * 0.12; g.lineCap = "round"; g.beginPath(); const f = Math.PI / 2; g.arc(er[0], er[1], k * 1.02, (m > 0 ? a : a - 1.2) - f, (m > 0 ? a + 1.2 : a) - f); g.stroke(); g.restore(); } if (L.neon) g.restore();
  }
  // Le volant : un bouchon serti au logo de l'unité et sa jupe de plumes, orienté selon son vol. or : smash scellé ; neon : phosphorescent.
  function volant(g, b, logo, neon, pose) {
    const n = Math.hypot(b.vx, b.vy, b.vz) || 1, l = 0.36 / n, y = Math.max(b.y, 0.1), P0 = proj(b.x, y, b.z), Q = proj(b.x - (pose ? 0.3 : b.vx * l), y - (pose ? -0.1 : b.vy * l), b.z - (pose ? 0.05 : b.vz * l)), k = P0[2], r = Math.max(3.4, 0.11 * k), R1 = Math.max(6.2, 0.2 * k); let dx = Q[0] - P0[0], dy = Q[1] - P0[1]; const d = Math.hypot(dx, dy), L0 = Math.max(9, 0.36 * k), f = borne(d / (0.36 * k), 0.25, 1); if (d < 0.01) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
    const cx = P0[0] + dx * L0 * f, cy = P0[1] + dy * L0 * f, a = Math.atan2(dy, dx), mi = R1 * Math.sqrt(1 - f * f * 0.86);
    if (neon || b.sup) halo(g, P0[0], P0[1], R1 * 3.4, b.sup ? "255,214,90" : "150,255,120", 0.75); else halo(g, P0[0], P0[1], R1 * 2, "255,255,255", 0.36);
    g.save(); g.translate(P0[0], P0[1]); g.rotate(a); const e = L0 * f; g.fillStyle = neon ? "#C9FF8A" : b.sup ? "#FFE08A" : "#FFFFFF"; g.strokeStyle = ENCRE; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(e, -R1); g.ellipse(e, 0, Math.max(1.2, mi), R1, 0, -Math.PI / 2, Math.PI / 2); g.lineTo(0, r * 0.85); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "rgba(38,7,109,.16)"; g.beginPath(); g.moveTo(0, r * 0.2); g.lineTo(e, R1 * 0.25); g.lineTo(e, R1); g.lineTo(0, r * 0.85); g.fill();
    g.strokeStyle = "rgba(38,7,109,.45)"; g.lineWidth = 0.7; g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(0, i * r * 0.36); g.lineTo(e, i * R1 * 0.42); } g.stroke(); g.strokeStyle = b.de ? O : "#5B4AA8"; g.lineWidth = Math.max(1.2, 0.03 * k); g.beginPath(); g.moveTo(e * 0.55, -mel(r * 0.85, R1, 0.55)); g.lineTo(e * 0.55, mel(r * 0.85, R1, 0.55)); g.stroke(); g.restore();
    g.fillStyle = b.sup ? "#F2B52C" : "#D9DCE8"; g.strokeStyle = ENCRE; g.lineWidth = 1.1; g.beginPath(); g.arc(P0[0], P0[1], r, 0, 6.3); g.fill(); g.stroke(); if (r > 4.6 && logo.complete && logo.naturalWidth) g.drawImage(logo, P0[0] - r * 0.86, P0[1] - r * 0.86, r * 1.72, r * 1.72); g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(P0[0] - r * 0.35, P0[1] - r * 0.4, r * 0.24, 0, 6.3); g.fill();
  }
  // La machine : un canon sur roues et sa trémie ; en patron, un capot blindé, deux yeux et ses crans.
  function machine(g, s, logo, L, calme) {
    const r = s.robot, [x, y, k] = proj(r.x, 0, r.z), pat = s.T.mode === "patron", e = k * (pat ? 1.15 : 0.85), feu = s.t - r.feu, tch = s.t - r.coup, sec = tch < 0.3 && !calme ? Math.sin(tch * 70) * 2.4 * (1 - tch / 0.3) : 0, bas = pat ? s.pour / s.T.but : 0; g.save(); g.translate(x + sec, y); g.fillStyle = "rgba(10,2,40,.42)"; g.beginPath(); g.ellipse(0, 1, e * 0.95, e * 0.2, 0, 0, 6.3); g.fill();
    g.lineWidth = 1.4; g.strokeStyle = ENCRE; for (const d of [-0.55, 0.55]) { g.fillStyle = "#1B1238"; g.beginPath(); g.ellipse(d * e, -e * 0.16, e * 0.13, e * 0.18, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#8E93AE"; g.beginPath(); g.ellipse(d * e, -e * 0.16, e * 0.05, e * 0.07, 0, 0, 6.3); g.fill(); }
    // La trémie pleine de volants.
    g.fillStyle = "rgba(220,235,255,.55)"; g.beginPath(); g.moveTo(-e * 0.42, -e * 1.95); g.lineTo(e * 0.42, -e * 1.95); g.lineTo(e * 0.24, -e * 1.35); g.lineTo(-e * 0.24, -e * 1.35); g.closePath(); g.fill(); const reste = Math.ceil(9 * (1 - s.servis / s.T.sur)); for (let i = 0; i < reste; i++) { const a = -e * 0.24 + (i % 5) * e * 0.12, b = -e * (1.5 + 0.17 * Math.floor(i / 5)); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(a, b); g.lineTo(a - e * 0.08, b - e * 0.15); g.lineTo(a + e * 0.08, b - e * 0.15); g.fill(); g.fillStyle = O; g.beginPath(); g.arc(a, b, e * 0.045, 0, 6.3); g.fill(); } g.beginPath(); g.moveTo(-e * 0.42, -e * 1.95); g.lineTo(e * 0.42, -e * 1.95); g.lineTo(e * 0.24, -e * 1.35); g.lineTo(-e * 0.24, -e * 1.35); g.closePath(); g.stroke();
    const c1 = pat ? ["#7A1F2E", bas > 0.5 ? "#FF5A3C" : "#E0503A", "#6B1A2A"] : ["#2B4C8C", "#7FA6E4", "#25407A"]; g.fillStyle = deg(g, -e * 0.68, 0, e * 0.68, 0, c1); g.beginPath(); g.roundRect(-e * 0.68, -e * 1.4, e * 1.36, e * 1.2, e * 0.16); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.roundRect(-e * 0.6, -e * 1.34, e * 1.2, e * 0.14, e * 0.07); g.fill();
    if (pat) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "#1B1238" : "#FFD84A"; g.fillRect(-e * 0.66 + i * e * 0.22, -e * 0.34, e * 0.22, e * 0.1); }
    ecusson(g, logo, -e * 0.42, -e * 0.62, e * 0.17, pat ? Y : C); g.fillStyle = "#1B1238"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.29, 0, 6.3); g.fill(); g.fillStyle = "#4A4270"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.22, 0, 6.3); g.fill(); g.fillStyle = feu < 0.12 ? "#FFF3C0" : "#0B0626"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.16, 0, 6.3); g.fill(); if (feu < 0.2) halo(g, e * 0.05, -e * 0.86, e * 0.9, "255,230,150", 0.8 * (1 - feu / 0.2));
    if (pat) { for (const d of [-1, 1]) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(d * e * 0.33 + e * 0.02, -e * 1.14, e * 0.12, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = bas > 0.5 ? R : N; g.beginPath(); g.arc(d * e * 0.33 + e * 0.02 + r.sens * e * 0.03, -e * 1.12, e * 0.055, 0, 6.3); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 2; g.beginPath(); g.moveTo(d * e * 0.18, -e * 1.2); g.lineTo(d * e * 0.46, -e * 1.33); g.stroke(); } const al = calme ? 0.7 : 0.5 + 0.5 * Math.sin(s.t * (3 + 4 * bas)); halo(g, 0, -e * 2.05, e * 1.5, "255,80,50", 0.55 * al); g.fillStyle = "#FF6B4A"; g.beginPath(); g.arc(0, -e * 1.98, e * 0.12, Math.PI, 0); g.fill(); g.stroke(); if (bas > 0.45 && !calme) for (let i = 0; i < 4; i++) { const u = (s.t * 0.7 + i / 4) % 1; g.fillStyle = "rgba(60,50,80," + 0.4 * (1 - u) + ")"; g.beginPath(); g.arc(-e * 0.5 + Math.sin(u * 5 + i) * 4, -e * (1.4 + u * 1.3), e * (0.08 + 0.22 * u), 0, 6.3); g.fill(); } } g.restore();
  }
  // Le bac allumé : une caisse basse et sa colonne de lumière.
  function bac(g, s, calme) {
    const c = s.cible; if (!c) return; const r = c.r * 0.86, h = 0.22, u = Math.min(1, (s.t - c.t) / 0.25), al = calme ? 0.8 : 0.7 + 0.3 * Math.sin(s.t * 6), a = proj(c.x - r, 0, c.z), b = proj(c.x + r, 0, c.z), q = proj(c.x, 0, c.z); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, q[1] - 90, 0, q[1], ["rgba(255,214,90,0)", "rgba(255,214,90," + 0.42 * al * u + ")"]); g.beginPath(); g.moveTo(a[0] - 7, q[1] - 90); g.lineTo(b[0] + 7, q[1] - 90); g.lineTo(b[0], q[1]); g.lineTo(a[0], q[1]); g.fill(); g.restore(); halo(g, q[0], q[1], q[2] * 1.9, "255,214,90", 0.6 * al * u, 0.42);
    const bo = (z, y0, y1, t) => plan(g, [[c.x - r, y0, z], [c.x + r, y0, z], [c.x + r, y1, z], [c.x - r, y1, z]], t); bo(c.z + r, 0, h, "#8A5A12"); plan(g, [[c.x - r, 0.02, c.z - r], [c.x + r, 0.02, c.z - r], [c.x + r, 0.02, c.z + r], [c.x - r, 0.02, c.z + r]], "#5A3A08"); const ce = proj(c.x, 0.02, c.z); g.fillStyle = "#FFF1B0"; g.beginPath(); g.ellipse(ce[0], ce[1], c.r * 0.42 * ce[2], c.r * 0.15 * ce[2], 0, 0, 6.3); g.fill(); for (const d of [-1, 1]) plan(g, [[c.x + d * r, 0, c.z - r], [c.x + d * r, 0, c.z + r], [c.x + d * r, h, c.z + r], [c.x + d * r, h, c.z - r]], "#C98A1E"); bo(c.z - r, 0, h, "#FFC93C"); g.strokeStyle = "#FFF6D0"; g.lineWidth = 1.5; tracer(g, [[c.x - r, h, c.z - r], [c.x + r, h, c.z - r], [c.x + r, h, c.z + r], [c.x - r, h, c.z + r]]); g.stroke();
  }
  // Les pictogrammes des quatre gestes, sur la barre du bas, la fiche et l'écran de l'amphi.
  function picto(g, type, x, y, r, c) {
    g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = r * 0.24; g.lineCap = g.lineJoin = "round"; const fl = (a, b, d, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); const w = Math.atan2(e - b, d - a), k = r * 0.5; g.beginPath(); g.moveTo(d - Math.cos(w - 0.65) * k, e - Math.sin(w - 0.65) * k); g.lineTo(d, e); g.lineTo(d - Math.cos(w + 0.65) * k, e - Math.sin(w + 0.65) * k); g.stroke(); };
    if (type === "degage") fl(0, r * 0.8, 0, -r * 0.8); else if (type === "smash") fl(0, -r * 0.8, 0, r * 0.8); else if (type === "tendu") { fl(-r * 0.15, 0, r * 0.95, 0); fl(r * 0.15, 0, -r * 0.95, 0); } else { g.beginPath(); g.arc(0, 0, r * 0.3, 0, 6.3); g.fill(); g.lineWidth = r * 0.15; g.beginPath(); g.arc(0, 0, r * 0.72, 0, 6.3); g.stroke(); } g.restore();
  }
  const NOMS = { degage: "DÉGAGÉ", smash: "SMASH", tendu: "TENDU", amorti: "AMORTI" }, GESTES = ["degage", "amorti", "tendu", "smash"], PEINTS = {};

  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H), n = opt.niveau || 0, s = creer(n, opt.graine || (Math.random() * 1e9) | 0), T = s.T, L = LIEUX[T.lieu], mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)"), tactile = mm("(pointer: coarse)");
    cv.style.touchAction = "none"; cv.setAttribute("aria-label", "Le badminton des bouchons. Donnez un coup de poignet quand l'anneau se referme : vers le haut, dégagé ; vers le bas, smash sur l'anneau doré ; à plat, tendu ; un simple toucher, amorti. Au clavier : flèche haut, flèche bas, T, Espace ; flèches gauche et droite pour choisir le côté ; Majuscule tenue pour feinter.");
    if (opt.espion) opt.espion(s); let fiche = !!opt.fiche, ficheT = 0, arrete = false, rendu = false, minuterie = 0, fond = null, filet = null, vuScore = 0, avant = performance.now(), lent = 0, leger = false, garde = 0, horloge = 0, eclair = null, tremble = -9, dernierEclair = -9;
    const logo = new Image(); logo.onload = () => { fond = null; }; logo.src = ICI + "../../img/menu-pharmacogames.webp"; if (!fiche) lancer(s);
    /* Les commandes */
    const doigts = new Map(), sillage = []; let cote = 0, maj = 0, dernierGeste = ["", -9]; const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * H; }, partir = () => { if (!fiche || ficheT < 0.5) return; fiche = false; lancer(s); };
    const geste = (type, u, feinte, recul) => { dernierGeste = [type, horloge]; if (frapper(s, type, u, feinte, recul)) vib("tic"); };
    const appui = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (fiche) { partir(); return; } try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigts.set(e.pointerId, { x: xDe(e), y: yDe(e), t: performance.now(), bouge: 0, fait: false }); s.moi.leve = 1; };
    const glisse = e => {
      const d = doigts.get(e.pointerId); if (!d) return; const x = xDe(e), y = yDe(e), l = Math.hypot(x - d.x, y - d.y); sillage.push([x, y, horloge]); if (sillage.length > 24) sillage.shift(); if (d.fait) return; const now = performance.now();
      if (l > 6 && !d.bouge) d.bouge = now; if (l < 26) return; d.fait = true; const c = lire(x - d.x, y - d.y, x), tenu = (d.bouge - d.t) / 1000; geste(c.type, c.u, tenu >= REG.feinte, Math.min(0.06, (now - d.bouge) / 1000)); s.moi.leve = 0;
    };
    const relache = e => { const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); s.moi.leve = 0; if (d.fait || e.type === "pointercancel") return; const now = performance.now(), x = xDe(e), y = yDe(e), tenu = (now - d.t) / 1000, c = lire(x - d.x, y - d.y, d.x); geste(c.type, c.u, tenu >= REG.feinte, tenu >= REG.feinte ? 0 : Math.min(0.12, tenu)); };
    const TOUCHES = { ArrowUp: "degage", ArrowDown: "smash", " ": "amorti", Enter: "amorti", t: "tendu", T: "tendu" }, enfonce = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key; if (k === "Shift") { if (!maj) maj = performance.now(); s.moi.leve = 1; return; } if (!TOUCHES[k] && k !== "ArrowLeft" && k !== "ArrowRight") return; e.preventDefault(); if (e.repeat) return;
      if (fiche) { if (k === " " || k === "Enter") partir(); return; } if (k === "ArrowLeft") cote = Math.max(-1, cote - 1); else if (k === "ArrowRight") cote = Math.min(1, cote + 1); else geste(TOUCHES[k], cote * 0.86, maj && performance.now() - maj >= REG.feinte * 1000, 0);
    }, leve = e => { if (e.key === "Shift") { maj = 0; s.moi.leve = 0; } }, lache = () => { doigts.clear(); maj = 0; s.moi.leve = 0; };
    const EC = [["pointerdown", appui], ["pointermove", glisse], ["pointerup", relache], ["pointercancel", relache]]; EC.forEach(([k, f]) => cv.addEventListener(k, f)); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { EC.forEach(([k, f]) => cv.removeEventListener(k, f)); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    /* Les effets : éclats, ondes, éclairs de lumière (trois par seconde au plus, aucun en mouvement réduit) */
    const eclats = [], ondes = [], textes = [], traine = [];
    const gicler = (x, y, nb, v, coul, haut) => { if (calme) return; for (let i = 0; i < (leger ? nb / 2 : nb); i++) { const a = haut ? -Math.PI * (0.15 + 0.7 * Math.random()) : Math.random() * 6.3, f = v * (0.35 + 0.65 * Math.random()); eclats.push({ x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f, t: horloge, vie: 0.45 + Math.random() * 0.5, c: coul[i % coul.length], r: 1.6 + Math.random() * 2.6, a: Math.random() * 6 }); } if (eclats.length > 130) eclats.splice(0, eclats.length - 130); };
    const illuminer = (x, y, r, coul, f) => { if (calme || horloge - dernierEclair < 0.36) return; dernierEclair = horloge; eclair = { x, y, r, coul, f, t: horloge }; }, onde = (x, y, r, c, plat) => ondes.push({ x, y, r, c, plat, t: horloge }), flotter = (m, x, y, c) => { textes.push({ m, x: borne(x, 56, 304), y, c, t: horloge }); if (textes.length > 3) textes.shift(); };
    const FETE = [Y, O, P, V, "#5FBF97", "#FFFFFF"], GRADE = ["#D9D2F2", "#BFE8FF", "#FFE27A"];
    function evenements() {
      for (const e of s.evt.splice(0)) {
        const [x, y] = proj(e.x, e.y, e.z);
        if (/^(degage|amorti|tendu|smash|scelle)$/.test(e.nom)) { const f = e.nom === "scelle", b = s.v || s.files[s.files.length - 1]; onde(x, y, f ? 60 : 26 + e.q * 8, f ? "#FFD75A" : GRADE[e.q]); if (e.q === 2 || f) gicler(x, y, f ? 26 : 10, f ? 260 : 150, f ? ["#FFD75A", "#FFF4C0", O] : ["#FFE27A", "#FFFFFF"]); if (e.nom === "smash" || f) { tremble = horloge; illuminer(x, y, f ? 260 : 130, "255,226,130", f ? 0.75 : 0.4); } if (!(b && b.part)) { flotter(s.msg, x, y - 34, f ? "#FFD75A" : GRADE[e.q]); vib(f ? "boum" : e.nom === "smash" ? "coup" : e.q === 2 ? "ok" : "tic"); } }
        else if (e.nom === "vide") { flotter(s.msg, x, y - 40, "#FFB3A6"); vib("rate"); } else if (e.nom === "arme") { onde(x, y, 34, "#FF8A5C"); illuminer(x, y, 80, "255,140,90", 0.35); }
        else if (e.nom === "smashA") { onde(x, y, 30, "#FF8A5C"); tremble = horloge; } else if (/A$|service/.test(e.nom)) onde(x, y, 14, "#FFFFFF"); else if (e.nom === "tir") { if (e.q) onde(x, y, 24, "#FF8A5C"); }
        else if (e.nom === "lu") flotter("Coup trop attendu", 180, 150, "#FFB3A6"); else if (e.nom === "sol") { onde(x, y, 24, "rgba(" + L.lum + ",1)", 1); gicler(x, y, 7, 60, ["rgb(" + L.lum + ")"], true); }
        else if (e.nom === "bac") { gicler(x, y, e.q ? 26 : 14, e.q ? 220 : 150, ["#FFD75A", "#FFF4C0", O], true); illuminer(x, y, 120, "255,214,90", 0.5); vib(e.q ? "bravo" : "ok"); } else if (e.nom === "touche") { gicler(x, y, 14 + e.q * 5, 210, ["#FFD75A", "#FF7A4A", "#FFFFFF"]); illuminer(x, y, 90 + 40 * e.q, "255,190,110", 0.55); tremble = horloge; vib("coup"); }
        else if (e.nom === "pour") { gicler(x, y, 18, 190, FETE, true); if (s.reussi) for (const a of [40, 180, 320]) gicler(a, 250, 16, 240, FETE, true); illuminer(180, 330, 240, "255,236,170", s.reussi ? 0.6 : 0.34); vib(s.reussi ? "bravo" : "ok"); } else if (e.nom === "perdu") vib("rate"); else if (e.nom === "ordre") illuminer(180, 142, 110, "190,205,255", 0.4);
      }
    }
    /* Les morceaux de l'image */
    function preparer() {
      if (fond && fond.width === cv.width && filet) return; const cle = T.lieu + (T.duo ? 2 : T.seul ? 1 : 0), P1 = PEINTS[cle]; if (P1 && P1.l === cv.width && P1.logo === !!logo.naturalWidth) { fond = P1.fond; filet = P1.filet; return; }
      fond = peindreFond(T.lieu, T, cv.width, logo); filet = peindreFilet(cv.width, L); for (const k in PEINTS) if (k !== cle) delete PEINTS[k]; PEINTS[cle] = { l: cv.width, logo: !!logo.naturalWidth, fond, filet };
    }
    // Une image gardée peut être vidée par un navigateur à court de mémoire : on le vérifie, et on repeint.
    const temoin = toile(1, 1), tg = temoin.getContext("2d", { willReadFrequently: true }); function verifier() { if (horloge - garde < 1.5 || !fond) return; garde = horloge; tg.clearRect(0, 0, 1, 1); tg.drawImage(fond, fond.width / 2, fond.height * 0.8, 1, 1, 0, 0, 1, 1); if (tg.getImageData(0, 0, 1, 1).data[3] < 200) { delete PEINTS[T.lieu + (T.duo ? 2 : T.seul ? 1 : 0)]; fond = filet = null; } }
    // Ce qui vit dans le décor : manche à air, écran de l'amphi, filets d'air, poussières dans la lumière, gyrophare.
    function vivant() {
      const g = ctx, t = horloge; if (T.lieu === "toit" || T.lieu === "ville") {
        const [x, y, k] = proj(-5.2, 0, 8.5), f = borne(s.vent / 0.8, -1.4, 1.4), h = y - 4.6 * k; g.strokeStyle = "#E8EAF4"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, h); g.stroke(); const S1 = f < 0 ? -1 : 1, a0 = 1.35 * (1 - Math.min(1, Math.abs(f))); let px = x, py = h + 4; for (let i = 0; i < 5; i++) { const a = a0 + (calme ? 0 : Math.sin(t * 7 - i * 0.9) * 0.13 * (0.4 + i * 0.25)), nx = px + Math.cos(a) * 11 * S1, ny = py + Math.sin(a) * 11, e0 = 6.5 - i * 0.7, e1 = 5.8 - i * 0.7; g.fillStyle = i % 2 ? "#FFFFFF" : O; g.strokeStyle = ENCRE; g.lineWidth = 1; g.beginPath(); const qx = -Math.sin(a), qy = Math.cos(a) * S1; g.moveTo(px + qx * e0, py + qy * e0); g.lineTo(nx + qx * e1, ny + qy * e1); g.lineTo(nx - qx * e1, ny - qy * e1); g.lineTo(px - qx * e0, py - qy * e0); g.closePath(); g.fill(); g.stroke(); px = nx; py = ny; }
      }
      if (T.lieu === "amphi") {
        const o = s.ordre, x = 80, y = 90, l = 200, h = 106, neuf = o ? Math.min(1, (s.t - o.t) / 0.15) : 1; rect(g, x, y, l, h, 4, "#0E1F5C"); g.fillStyle = deg(g, 0, y, 0, y + h, o && o.fait > 0 ? ["#1F7A55", "#0F4A3C"] : o && o.fait < 0 ? ["#7A2436", "#3E1030"] : ["#2B4FB8", "#14266E"]); g.beginPath(); g.roundRect(x, y, l, h, 4); g.fill(); texte(g, "ORDONNANCE DU COACH", 180, y + 12, 8.5, "rgba(255,255,255,.75)");
        if (o && s.ph !== "fin") { g.save(); g.globalAlpha = neuf; picto(g, o.type, x + 42, y + 58, 21, o.type === "smash" ? "#FFD75A" : "#FFFFFF"); texte(g, NOMS[o.type], x + 122, y + 45, 24, "#FFFFFF"); texte(g, ["à gauche", "au centre", "à droite"][o.cote + 1], x + 122, y + 71, 16, Y); for (let i = -1; i < 2; i++) { g.fillStyle = i === o.cote ? Y : "rgba(255,255,255,.22)"; g.beginPath(); g.roundRect(x + 122 + i * 34 - 14, y + 87, 28, 7, 3.5); g.fill(); } g.restore(); } else texte(g, "Prêts ?", 180, y + 56, 20, "#FFFFFF");
      }
      if (T.flux) { const f = s.vent; g.save(); g.lineCap = "round"; for (let i = 0; i < (leger ? 8 : 18); i++) { const u = ((calme ? 0 : t * (0.16 + Math.abs(f) * 0.42)) * Math.sign(f || 1) + i * 0.173) % 1, x = ((u + 1) % 1) * 420 - 30, y = 96 + (i * 47) % 330, l = 22 + (i % 4) * 9; g.strokeStyle = "rgba(255,255,255," + (0.35 + (i % 3) * 0.14) + ")"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + 5, x + l, y + 1); g.stroke(); } g.restore(); }
      if (T.lieu === "hangar") { const a = calme ? 0.8 : t * 2.2; g.save(); g.globalCompositeOperation = "lighter"; for (const x of [22, 338]) { const f = 0.5 + 0.5 * Math.cos(a + x); halo(g, x, 112, 30 + 60 * f, "255,80,40", 0.35 + 0.4 * f); g.fillStyle = "#FF6B4A"; g.beginPath(); g.arc(x, 112, 5, Math.PI, 0); g.fill(); } g.restore(); }
      if (!leger && !calme) for (let i = 0; i < 14; i++) { const x = (i * 83.7 + t * (3 + i % 4) + s.vent * t * 8) % 380 - 10, y = 110 + ((i * 57.3 + t * (4 + i % 3)) % 330), a = 0.25 + 0.25 * Math.sin(t * 1.3 + i); g.fillStyle = "rgba(" + L.lum + "," + a + ")"; g.beginPath(); g.arc((x + 380) % 380, y, 0.9 + (i % 3) * 0.5, 0, 6.3); g.fill(); }
    }
    // L'anneau : il se referme sur le point de contact, à l'instant juste. Doré : le volant est assez haut pour un smash.
    function anneaux() {
      const v = s.v, r = s.pr; if (!enVol(s) || !r || !r.bas) return; const f = T.fen * (v.type === "smash" ? 1.25 : 1), dehors = !r.dedans && v.t > r.sol.t * 0.4;
      for (const k of ["bas", "haut"]) {
        const c = r[k]; if (!c || (k === "haut" && !r.or)) continue; const re = (c.t - v.t) / T.tv; if (re < -REG.fen[2] * f || (T.tarde && v.t < T.tarde * c.t)) continue; const [x, y] = proj(c.x, c.y, c.z), or = k === "haut", R0 = or ? 17 : 15, coul = dehors ? "#B9B3D0" : or ? "#FFD03A" : "#FFFFFF", dans = Math.abs(re) <= REG.fen[2] * f, pf = Math.abs(re) <= REG.fen[0] * f * 1.2, pris = s.pend && s.pend.k === k;
        ctx.save(); if (pf || pris) halo(ctx, x, y, 44, or ? "255,208,58" : "255,255,255", 0.75); ctx.fillStyle = or ? "rgba(255,208,58,.16)" : "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.arc(x, y, R0, 0, 6.3); ctx.fill(); ctx.strokeStyle = "rgba(20,6,60,.65)"; ctx.lineWidth = dans ? 6 : 4.4; ctx.stroke(); ctx.strokeStyle = coul; ctx.lineWidth = dans ? 3.8 : 2.4; ctx.stroke();
        if (re > 0) { const q = R0 + Math.min(1.15, re) * 58; ctx.globalAlpha = borne(1.25 - re, 0.15, 1); ctx.strokeStyle = "rgba(20,6,60,.5)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, q, 0, 6.3); ctx.stroke(); ctx.strokeStyle = coul; ctx.lineWidth = 2.2; ctx.stroke(); ctx.globalAlpha = 1; }
        if (or && !dehors) picto(ctx, "smash", x, y, 8, coul); if (dehors && !or) { rect(ctx, x - 38, y + 22, 76, 18, 9, "rgba(38,7,109,.86)"); texte(ctx, "LAISSEZ", x, y + 31.5, 11, "#FFFFFF"); } ctx.restore();
      }
    }
    function trainee(b) {
      if (calme) return; const c = b.sup ? "255,214,90" : L.neon ? "150,255,120" : b.type === "smash" ? (b.de ? "255,130,90" : "255,226,130") : "255,255,255"; b.tr = b.tr || []; const p = proj(b.x, Math.max(0.05, b.y), b.z), q = b.tr[b.tr.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 2) b.tr.push([p[0], p[1], p[2], horloge]); while (b.tr.length && (horloge - b.tr[0][3] > 0.3 || b.tr.length > 22)) b.tr.shift(); if (b.tr.length < 2) return;
      ctx.save(); ctx.lineCap = "round"; for (let i = 1; i < b.tr.length; i++) { const u = i / b.tr.length, a = b.tr[i - 1], e = b.tr[i]; ctx.strokeStyle = "rgba(" + c + "," + u * (b.type === "smash" ? 0.75 : 0.4) + ")"; ctx.lineWidth = e[2] * (b.type === "smash" ? 0.24 : 0.14) * u; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.stroke(); } ctx.restore();
    }
    const ombreV = b => { const p = proj(b.x, 0, b.z), u = Math.max(0.35, 1 - b.y / 9), r = 0.2 * p[2] * u; ctx.fillStyle = L.neon ? "rgba(150,255,120," + 0.42 * u + ")" : "rgba(14,3,46," + 0.5 * u + ")"; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * 1.2, r * 0.45, 0, 0, 6.3); ctx.fill(); };
    const reflet = (p, q) => { if (leger || L.brille < 0.2) return; const y = proj(0, 0, p.z)[1]; ctx.save(); ctx.globalAlpha = L.brille * 0.5; ctx.translate(0, y); ctx.scale(1, -0.75); ctx.translate(0, -y); ctx.beginPath(); ctx.rect(0, y - 110, W, 109); ctx.clip(); perso(ctx, s, p, q, null, Object.assign({}, L, { ombre: [0, 0, 0], deux: 0, neon: 0 }), logo, calme); ctx.restore(); };
    function tableau() {
      const g = ctx; g.fillStyle = deg(g, 0, 0, 0, 40, ["#1B0553", N]); g.fillRect(0, 0, W, 40); g.fillStyle = Y; g.fillRect(0, 39, W, 1.5); const pl2 = (x, al, a, b, c) => { texte(g, a, x, 12, 9.5, "rgba(255,251,242,.75)", al); texte(g, b, x, 28, 18, c, al); };
      if (T.mode === "match") { pl2(12, "left", T.duo ? "VOUS DEUX" : "VOUS", String(s.pour), Y); pl2(W - 12, "right", T.court ? (s.O.length > 1 ? (T.duo ? "PERVENCHE ET IF" : "L'INSPECTION") : s.O[0].qui.nom.toUpperCase()) : "", String(s.contre), "#FFB08A"); for (let i = 0; i < T.but; i++) { g.fillStyle = i < s.pour ? Y : "rgba(255,255,255,.2)"; g.beginPath(); g.arc(38 + i * 8, 28, 2.8, 0, 6.3); g.fill(); g.fillStyle = i < s.contre ? "#FFB08A" : "rgba(255,255,255,.2)"; g.beginPath(); g.arc(W - 38 - i * 8, 28, 2.8, 0, 6.3); g.fill(); } }
      else if (T.mode === "patron") { pl2(12, "left", "VOS VOLANTS", "", Y); for (let i = 0; i < T.vies; i++) { g.fillStyle = i < s.vies ? Y : "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(17 + i * 14, 34); g.lineTo(12 + i * 14, 22); g.lineTo(22 + i * 14, 22); g.fill(); g.fillStyle = i < s.vies ? O : "rgba(255,255,255,.18)"; g.beginPath(); g.arc(17 + i * 14, 33, 3, 0, 6.3); g.fill(); } pl2(W - 12, "right", "SES CRANS : " + (T.but - s.pour), "", O); for (let i = 0; i < T.but; i++) { g.fillStyle = i < T.but - s.pour ? "#FF7A5A" : "rgba(255,255,255,.16)"; g.fillRect(W - 12 - (i + 1) * 6.6, 22, 5, 11); } }
      else { pl2(12, "left", T.mode === "bacs" ? "DANS LE BAC" : "CONFORMES", s.pour + " / " + T.but, s.reussi ? "#8FF0B8" : Y); pl2(W - 12, "right", T.mode === "bacs" ? "VOLANTS" : "ORDRES", String(Math.max(0, T.sur - s.servis)), "#FFFBF2"); }
      // L'élan : sept bonnes frappes chargent le smash scellé.
      const plein = s.elan >= REG.elan, w = 88, x0 = 180 - w / 2; texte(g, plein ? "SMASH SCELLÉ PRÊT" : "ÉLAN", 180, 12, plein ? 9 : 9.5, plein ? "#FFD75A" : "rgba(255,251,242,.75)"); if (plein) halo(g, 180, 28, 62, "255,214,90", calme ? 0.4 : 0.35 + 0.2 * Math.sin(horloge * 6), 0.4); rect(g, x0, 23, w, 10, 5, "rgba(255,255,255,.16)"); const e = borne(s.elan / REG.elan, 0, 1); if (e > 0.02) rect(g, x0 + 1.5, 24.5, (w - 3) * e, 7, 3.5, deg(g, x0, 0, x0 + w, 0, plein ? ["#FFE9A0", "#FFC22E"] : [O, Y]));
      if (T.vent) { const f = s.vent, k = Math.max(1, Math.round(Math.abs(f) / T.vent * 2.6)); rect(g, 142, 46, 76, 18, 9, "rgba(38,7,109,.78)"); texte(g, T.flux ? "FLUX" : "VENT", f > 0 ? 163 : 197, 55.5, 9, C); g.strokeStyle = Y; g.lineWidth = 2.2; g.lineCap = g.lineJoin = "round"; for (let i = 0; i < k; i++) { const x = f > 0 ? 184 + i * 7 : 176 - i * 7, d = f > 0 ? 3.6 : -3.6; g.beginPath(); g.moveTo(x, 51); g.lineTo(x + d, 55); g.lineTo(x, 59); g.stroke(); } }
    }
    // La barre des gestes : un rappel, qui s'allume quand le coup est possible. On joue n'importe où sur l'écran.
    function barre() {
      const vient = enVol(s) || s.ph === "servN", or = enVol(s) && s.pr && s.pr.or && s.v.t < s.pr.haut.t + 0.15; GESTES.forEach((k, i) => { const x = 7 + i * 87.4, vif = horloge - dernierGeste[1] < 0.2 && dernierGeste[0] === k, on = k === "smash" ? or : vient; ctx.globalAlpha = on || vif ? 1 : 0.62; rect(ctx, x, 592, 83, 41, 12, vif ? Y : k === "smash" && or ? "#FFC22E" : "rgba(38,7,109,.86)"); ctx.strokeStyle = on ? (k === "smash" ? "#FFF1B0" : "rgba(255,255,255,.55)") : "rgba(255,255,255,.2)"; ctx.lineWidth = 1.4; ctx.stroke(); const c = vif || (k === "smash" && or) ? N : C; picto(ctx, k, x + 16, 612.5, 9, c); texte(ctx, NOMS[k], x + 53, tactile ? 613.5 : 607.5, 11, c); if (!tactile) texte(ctx, { degage: "touche ↑", smash: "touche ↓", tendu: "touche T", amorti: "Espace" }[k], x + 53, 622, 8.5, c); }); ctx.globalAlpha = 1;
    }
    function messages() {
      for (let i = textes.length - 1; i >= 0; i--) { const m = textes[i], u = (horloge - m.t) / 0.85; if (u >= 1) { textes.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1; const y = m.y - (calme ? 0 : 16 * doux(u)); ctx.font = "800 14px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(24,6,70,.85)"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeText(m.m, m.x, y); ctx.fillStyle = m.c; ctx.fillText(m.m, m.x, y); ctx.restore(); }
      const pt = s.ph === "point" || s.ph === "fin" || (T.mode !== "match" && s.t - s.msgT < 0.8 && (s.msgC === 3 || s.msgC < 0) && !textes.some(x => x.m === s.msg)); if (pt && s.msg) { const ok = s.msgC > 0, y = T.mode === "match" ? 226 : T.mode === "dictee" ? 226 : 92, gain = ok && s.gain && s.ph !== "fin" ? s.gain : "", u = calme ? 1 : Math.min(1, (s.t - s.msgT) / 0.14); ctx.save(); ctx.translate(180, y); ctx.scale(0.8 + 0.2 * u, 0.8 + 0.2 * u); ctx.font = "800 18px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.min(338, Math.max(ctx.measureText(s.msg).width, gain ? gain.length * 6.6 : 0) + 40), h = gain ? 50 : 34; rect(ctx, -l / 2, -17, l, h, 15, ok ? "rgba(38,7,109,.93)" : "rgba(96,20,50,.93)"); ctx.strokeStyle = ok ? Y : "#FFB3A6"; ctx.lineWidth = 2; ctx.stroke(); texte(ctx, s.msg, 0, 1, 18, ok ? Y : "#FFE0DA"); if (gain) texte(ctx, gain, 0, 21, 11.5, C); ctx.restore(); }
      if (s.ph === "servN") { rect(ctx, 50, 540, 260, 30, 15, "rgba(38,7,109,.9)"); texte(ctx, tactile ? "Servez : glissez vers le haut, ou touchez" : "Servez : ↑ pour un service long, Espace court", 180, 556, 12, Y); }
      if (s.t < s.bloque && s.ph === "jeu") { const [x, y] = proj(s.moi.x, 2.25, s.moi.z); rect(ctx, x - 44, y - 9, 88, 18, 9, "rgba(96,20,50,.9)"); texte(ctx, "raquette perdue", x, y + 0.8, 10, "#FFE0DA"); }
    }
    function dessinerFiche() {
      ctx.fillStyle = "rgba(16,4,52,.72)"; ctx.fillRect(0, 0, W, H); rect(ctx, 18, 62, 324, 506, 20, "#FFFBF2"); ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.stroke(); ecusson(ctx, logo, 180, 64, 24); texte(ctx, "Le badminton des bouchons", 180, 104, 19, N); texte(ctx, "Frappez quand l'anneau se referme", 180, 126, 13, "#8A4B10"); texte(ctx, tactile ? "d'un coup de poignet, n'importe où sur l'écran" : "d'un trait de souris, ou au clavier", 180, 143, 12, N);
      const M = [["degage", "Vers le haut : dégagé", "loin, au fond du court", "↑"], ["amorti", "Un toucher : amorti", "juste derrière le filet", "Espace"], ["tendu", "À plat : tendu", "sec, vers le côté du geste", "T"], ["smash", "Vers le bas : smash", "sur l'anneau doré seulement", "↓"]]; M.forEach(([k, a, b, c], i) => { const y = 160 + i * 62; rect(ctx, 32, y, 296, 55, 13, k === "smash" ? "#FFE9A6" : "#EFE8FF"); rect(ctx, 39, y + 6, 43, 43, 12, k === "smash" ? "#F2A91F" : N); const d = calme ? 0 : Math.max(0, Math.sin(ficheT * 3 - i * 0.8)) * 5; picto(ctx, k, 60.5 + (k === "tendu" ? d : 0), y + 27.5 + (k === "degage" ? -d : k === "smash" ? d : 0), 13, "#FFFFFF"); texte(ctx, a, 93, y + 19, 14.5, N, "left"); texte(ctx, b, 93, y + 38, 12, "#4B3A80", "left"); if (!tactile) texte(ctx, c, 318, y + 28, 12, "#8A4B10", "right"); });
      [tactile ? "Penchez le geste : il choisit le côté du terrain." : "Penchez le trait (ou ← →) : il choisit le côté.", "Bonnes frappes d'affilée : le smash scellé se charge.", "Lignes, séries, feintes (doigt posé tôt) : bonus.", "Un coup répété finit par être deviné."].forEach((m, i) => texte(ctx, m, 180, 422 + i * 19, 11.8, i === 0 ? "#8A4B10" : N)); rect(ctx, 80, 510, 200, 40, 20, N); texte(ctx, tactile ? "Touchez pour jouer" : "Clic ou Espace pour jouer", 180, 531, 14.5, Y);
    }
    function dessiner() {
      verifier(); preparer(); const g = ctx, se = !calme && horloge - tremble < 0.2 ? (1 - (horloge - tremble) / 0.2) * 3 : 0; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fond, 0, 0); g.restore(); g.save(); if (se) g.translate(Math.sin(horloge * 95) * se, Math.cos(horloge * 80) * se * 0.6);
      vivant(); const v = s.v, vols = s.files.slice(); if (v) vols.push(v); bac(g, s, calme);
      const tA = o => s.plan && s.plan.o === o && !s.plan.rate && v ? (s.plan.c.t - v.t) / T.tv : null, loin = vols.filter(b => b.z >= 0), pres = vols.filter(b => b.z < 0), rb = s.robot; vols.forEach(ombreV);
      if (rb) { loin.filter(b => b.z > rb.z).forEach(b => { trainee(b); volant(g, b, logo, L.neon); }); machine(g, s, logo, L, calme); }
      s.O.slice().sort((a, b) => b.z - a.z).forEach(o => { reflet(o, o.qui); perso(g, s, o, o.qui, s.ph === "servA" && s.serveur === o ? 0.9 - s.tp : tA(o), L, logo, calme); });
      loin.filter(b => !rb || b.z <= rb.z).forEach(b => { trainee(b); volant(g, b, logo, L.neon, b.sol); });
      if (!tactile && !fiche && (cote || maj) && s.ph !== "fin") { const p = proj(cote * 0.86 * (T.largeA - 0.24), 0, 4.2); g.strokeStyle = Y; g.lineWidth = 2; g.beginPath(); g.ellipse(p[0], p[1], 11, 4.5, 0, 0, 6.3); g.stroke(); }
      g.drawImage(filet, 0, FY, W, FH);
      const r = s.pr, c = r && s.recv === s.moi && v && v.de === 1 ? (r.or && v.t < r.haut.t + 0.05 ? r.haut : r.bas) : null, av = c ? (c.t - v.t) / T.tv : null, avP = r && s.recv === s.part && v && r.bas ? (r.bas.t - v.t) / T.tv : null; const N1 = [[s.moi, MOI, av]]; if (s.part) N1.push([s.part, PART, avP]); N1.sort((a, b) => b[0].z - a[0].z).forEach(([p, q, a]) => { reflet(p, q); perso(g, s, p, q, a, L, logo, calme); });
      if (s.ph === "servN" || (s.ph === "servA" && s.serveur)) { const p = s.ph === "servN" ? s.moi : s.serveur, m = p === s.moi ? 1 : -1; volant(g, { x: p.x - m * 0.42, y: 1.02, z: p.z + m * 0.2, vx: 0, vy: -1, vz: 0, de: m < 0 }, logo, L.neon, 1); }
      pres.forEach(b => { trainee(b); volant(g, b, logo, L.neon, b.sol); }); anneaux();
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i], u = (horloge - o.t) / 0.4; if (u >= 1) { ondes.splice(i, 1); continue; } g.globalAlpha = 1 - u; g.strokeStyle = o.c; g.lineWidth = 3 * (1 - u) + 0.6; const q = calme ? o.r * 0.7 : 5 + (o.r - 5) * doux(u); g.beginPath(); g.ellipse(o.x, o.y, q, o.plat ? q * 0.38 : q, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
      for (let i = eclats.length - 1; i >= 0; i--) { const e = eclats[i], d = horloge - e.t, u = d / e.vie; if (u >= 1) { eclats.splice(i, 1); continue; } g.globalAlpha = 1 - u * u; g.fillStyle = e.c; g.save(); g.translate(e.x + e.vx * d, e.y + e.vy * d + 170 * d * d); g.rotate(e.a + d * 6); g.fillRect(-e.r, -e.r * 0.5, e.r * 2, e.r); g.restore(); } g.globalAlpha = 1;
      if (eclair) { const u = (horloge - eclair.t) / 0.3; if (u >= 1) eclair = null; else { g.save(); g.globalCompositeOperation = "lighter"; halo(g, eclair.x, eclair.y, eclair.r, eclair.coul, eclair.f * (1 - u)); g.restore(); } }
      // Le sillage du doigt.
      if (sillage.length > 1) { g.save(); g.lineCap = "round"; for (let i = 1; i < sillage.length; i++) { const a = 1 - (horloge - sillage[i][2]) / 0.28; if (a <= 0 || sillage[i][2] - sillage[i - 1][2] > 0.1) continue; g.strokeStyle = "rgba(255,226,120," + a * 0.8 + ")"; g.lineWidth = 9 * a; g.beginPath(); g.moveTo(sillage[i - 1][0], sillage[i - 1][1]); g.lineTo(sillage[i][0], sillage[i][1]); g.stroke(); } g.restore(); }
      g.restore(); tableau(); barre(); messages(); if (s.ph === "fin" && T.mode === "match") { rect(g, 50, 286, 260, 78, 20, "rgba(38,7,109,.94)"); g.strokeStyle = Y; g.lineWidth = 2.5; g.stroke(); texte(g, s.reussi ? "Match gagné" : "Match perdu", 180, 314, 25, Y); texte(g, s.pour + " à " + s.contre, 180, 343, 17, C); } if (fiche) dessinerFiche();
    }
    function bilan() {
      const st = s.stats, M = []; let d = T.mode === "match" ? s.pour + " à " + s.contre + " contre " + (T.duo ? "Pervenche et If" : s.O[0].qui.nom) : T.mode === "bacs" ? pl(s.pour, "volant", "volants") + " dans le bac sur " + T.sur : T.mode === "dictee" ? pl(s.pour, "coup conforme", "coups conformes") + " sur " + T.sur : s.reussi ? "Lance-volants arrêté, " + pl(s.vies, "volant", "volants") + " de reste" : (T.but - s.pour) + " crans encore debout";
      if (st.smashs) M.push(pl(st.smashs, "smash gagnant", "smashs gagnants")); if (st.amortis) M.push(pl(st.amortis, "amorti", "amortis")); if (st.feintes) M.push(pl(st.feintes, "feinte", "feintes")); if (st.parfaits) M.push(pl(st.parfaits, "frappe parfaite", "frappes parfaites")); if (M.length) d += " : " + M.slice(0, 3).join(", "); return d + (T.mode === "match" && !st.feintes && s.reussi ? ". À tenter : la feinte, doigt posé tôt" : "");
    }
    const arret = boucle(() => {
      // Le temps réel, jamais ralenti par un appareil lent : la physique avance par petits pas fixes.
      const now = performance.now(), dt = Math.min(0.25, (now - avant) / 1000); avant = now; horloge += dt; if (dt > 0.025 && dt < 0.25) lent += dt; else lent = Math.max(0, lent - dt * 0.5); if (lent > 2) leger = true;
      if (fiche) { ficheT += dt; if (sillage.length) sillage.length = 0; } else if (!rendu) {
        const X = [...s.nous, ...s.O].map(p => [p, p.x, p.z]); pas(s, dt); for (const [p, x, z] of X) p.pasJ = (p.pasJ || 0) + Math.hypot(p.x - x, p.z - z) * 5.2; evenements(); const sc = score(s); if (sc !== vuScore) { vuScore = sc; if (opt.onScore) opt.onScore(sc); }
        if (s.fini) { rendu = true; const st = Object.assign({}, s.stats); minuterie = setTimeout(() => { if (arrete) return; arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: bilan(), stats: st }); }, 350); }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true }); return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  /* --- Les règles illustrées, une série par niveau, affichées par la salle (arcade/regles.js) : le vrai court, les vrais joueurs, en boucle de trois secondes --- */
  const BOUCLE = 3, COUP = 0.9, VERRE = {}, logoR = typeof Image !== "undefined" ? new Image() : null; if (logoR) logoR.src = ICI + "../../img/menu-pharmacogames.webp";
  // Le court de chaque lieu, peint une fois ; deux lieux gardés au plus.
  function courtR(nom, T) {
    const cle = nom + (T.duo ? 2 : T.seul ? 1 : 0) + (logoR.naturalWidth ? "l" : ""); if (VERRE[cle]) return VERRE[cle];
    const K = Object.keys(VERRE); if (K.length > 1) delete VERRE[K[0]]; return VERRE[cle] = { fond: peindreFond(nom, T, 540, logoR), filet: peindreFilet(540, LIEUX[nom]) };
  }
  const signe = (g, x, y, ok, r) => { rect(g, x - r, y - r, 2 * r, 2 * r, r, ok ? "#1F8A5B" : "#C8283C"); g.strokeStyle = "#FFFFFF"; g.lineWidth = r * 0.17; g.stroke(); g.lineWidth = r * 0.3; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.48, y - r * 0.38); } else { g.moveTo(x - r * 0.38, y - r * 0.38); g.lineTo(x + r * 0.38, y + r * 0.38); g.moveTo(x + r * 0.38, y - r * 0.38); g.lineTo(x - r * 0.38, y + r * 0.38); } g.stroke(); };
  // Le doigt sur son petit écran : type du geste, u son côté ; tot : posé d'avance (feinte) ; rien : il reste levé.
  function doigtR(g, t, type, u, o) {
    const x = 6, y = 48, l = 46, h = 66, cx = x + l / 2, cy = y + h / 2; rect(g, x, y, l, h, 8, "rgba(255,251,242,.93)"); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); const D = type === "degage" ? [u * 11, -20] : type === "smash" ? [u * 11, 20] : type === "tendu" ? [u * 15, 0] : [0, 0], x0 = cx - D[0], y0 = cy - D[1], a = doux((t - COUP + 0.02) / 0.22), pose = o.rien ? 0 : t > (o.tot ? 0.25 : COUP - 0.14) && t < 1.75, ax = mel(x0, cx + D[0], a), ay = mel(y0, cy + D[1], a);
    if (o.rien) { g.globalAlpha = 0.95; rect(g, cx - 10, cy - 14, 20, 20, 10, "#FFFFFF"); g.strokeStyle = "#7A5BD0"; g.lineWidth = 2.6; g.stroke(); g.globalAlpha = 1; signe(g, cx + 12, cy + 17, false, 8); return; }
    if (t > COUP && t < 2.5) { if (type === "amorti") { for (const k of [0, 1]) { const r = 9 + 11 * borne((t - COUP) * 1.8 - k * 0.3, 0, 1); g.strokeStyle = "rgba(236,119,57," + (0.95 - (r - 9) / 16) + ")"; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.stroke(); } } else { g.strokeStyle = O; g.lineWidth = 6; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ax, ay); g.stroke(); const w = Math.atan2(D[1], D[0]), f = 10, bx = ax + Math.cos(w) * 7, by = ay + Math.sin(w) * 7; if (a > 0.7) { g.lineWidth = 4; g.beginPath(); g.moveTo(bx + Math.cos(w + 2.4) * f, by + Math.sin(w + 2.4) * f); g.lineTo(bx, by); g.lineTo(bx + Math.cos(w - 2.4) * f, by + Math.sin(w - 2.4) * f); g.stroke(); } } }
    if (o.tot && t > 0.25 && t < 1.75) { g.strokeStyle = O; g.lineWidth = 3; g.beginPath(); g.arc(x0, y0, 12, -1.57, -1.57 + 6.28 * Math.min(1, (t - 0.25) / (COUP - 0.25))); g.stroke(); }
    const r = pose ? 6.5 : 9; rect(g, (t < 1.75 ? ax : x0) - r, (t < 1.75 ? ay : y0) - r, 2 * r, 2 * r, r, "#FFFFFF"); g.strokeStyle = "#7A5BD0"; g.lineWidth = 2.8; g.stroke();
  }
  function anneauR(g, c, re, or, gris) { const [x, y] = proj(c[0], c[1], c[2]), R0 = 17, T1 = gris ? "#B9B3D0" : or ? "#FFD03A" : "#FFFFFF"; if (Math.abs(re) < 0.09) halo(g, x, y, 46, or ? "255,208,58" : "255,255,255", 0.8); for (const r of re > 0 ? [R0, R0 + re * 58] : [R0]) { g.strokeStyle = "rgba(20,6,60,.7)"; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); g.strokeStyle = T1; g.lineWidth = 4; g.stroke(); } }
  // Le volant d'un point à l'autre : vite au départ, il meurt en l'air ; ap : hauteur ajoutée au milieu.
  const volR = (a, b, ap, u) => { const e = 1 - Math.pow(1 - u, 1.45); return [mel(a[0], b[0], e), Math.max(0, mel(a[1], b[1], e) + ap * Math.sin(Math.PI * Math.pow(e, 1.25))), mel(a[2], b[2], e)]; };
  // Une scène. o : lieu, T (duo, seul), moi [x, z], haut (frappe haute), adv [[clé, x, z]], de (départ du volant), ap0 (sa cloche), type et u (geste), jeu (trajectoire tracée, sinon le geste),
  // cible [x, z], ap, dur (durée du vol), ok (vrai, faux, ou rien), faux (seconde trajectoire manquée), avant et apres : dessins du jeu ; sur : dessin de la carte.
  function sceneR(g, s, o) {
    const t = s % BOUCLE, L = LIEUX[o.lieu], Lp = L.neon ? Object.assign({}, L, { neon: 0 }) : L, T = Object.assign({ largeN: HW, largeA: HW }, o.T), im = courtR(o.lieu, T), [mx, mz] = o.moi || [0.95, -3.2], c = o.contact || [mx + 0.5, o.haut ? 2.5 : 1.15, mz + 0.2], A = o.adv || [["recrue", 0, 3.5]], de = o.de || [A.length ? A[0][1] - 0.3 : 0, 1.8, A.length ? A[0][2] : 5], type = o.type, durée = o.dur || (type === "smash" ? 0.42 : type === "tendu" ? 0.6 : 1), y0 = o.y0 || 205;
    g.fillStyle = L.sol[0]; g.fillRect(0, 0, 160, 120); g.save(); g.scale(0.5, 0.5); g.translate(-20, -y0); g.drawImage(im.fond, 0, 0, W, H);
    const recu = o.recu || 0, frappe = t >= COUP && !o.rien, uv = borne((t - COUP) / durée, 0, 1), P1 = frappe ? volR(c, [o.cible[0], 0, o.cible[1]], o.ap || 0, uv) : volR(de, o.rien ? o.chute : c, o.ap0 === undefined ? 2.2 : o.ap0, o.rien ? borne(t / 1.9, 0, 1) : borne((t - recu) / (COUP - recu), 0, 1)), P0 = frappe ? volR(c, [o.cible[0], 0, o.cible[1]], o.ap || 0, Math.max(0, uv - 0.06)) : volR(de, o.rien ? o.chute : c, o.ap0 === undefined ? 2.2 : o.ap0, Math.max(0, (o.rien ? borne(t / 1.9, 0, 1) : borne((t - recu) / (COUP - recu), 0, 1)) - 0.06)), b = { x: P1[0], y: P1[1], z: P1[2], vx: P1[0] - P0[0], vy: P1[1] - P0[1] - 1e-4, vz: P1[2] - P0[2], de: frappe ? 0 : 1, sup: o.scelle && frappe }, S = { t, v: b };
    const ph = p => Object.assign({ y: 0, vx: 0, vz: 0, hx: p.x, humeur: 0, pasJ: t * 14 }, p), arc = (q, ap, coul) => { for (let i = 1; i < 15; i++) { const v = volR(c, [q[0], 0, q[1]], ap, i / 15), z = proj(v[0], v[1], v[2]); g.fillStyle = "rgba(20,6,60,.55)"; g.beginPath(); g.arc(z[0], z[1], 5, 0, 6.3); g.fill(); g.fillStyle = coul; g.beginPath(); g.arc(z[0], z[1], 3.4, 0, 6.3); g.fill(); } }, but = (q, coul) => { const z = proj(q[0], 0, q[1]), r = 0.55 * z[2]; g.strokeStyle = "rgba(20,6,60,.6)"; g.lineWidth = 7; g.beginPath(); g.ellipse(z[0], z[1], r, r * 0.42, 0, 0, 6.3); g.stroke(); g.strokeStyle = coul; g.lineWidth = 4; g.stroke(); return z; };
    if (o.avant) o.avant(g, t); if (frappe) but(o.cible, "#FFE27A"); if (frappe && o.faux) but(o.faux, "#FF9A8C");
    if (L.neon) { for (const [k, x, z] of A.concat([["", mx, mz]])) { const q = proj(x, 1, z); halo(g, q[0], q[1], q[2] * 1.5, k ? "76,243,224" : "236,213,103", 0.55); } }
    for (const [k, x, z, f] of A) { const e = f ? f(t) : {}; perso(g, S, ph(Object.assign({ x, z }, e)), JOUEURS[k], e.avant === undefined ? null : e.avant, Lp, logoR, true); }
    const vue = !(o.cache && o.cache(t)), devant = b.z < 0, m = ph({ x: mx, z: mz }); if (vue && !devant) volant(g, b, logoR, L.neon, uv >= 1); g.drawImage(im.filet, 0, FY, W, FH); if (o.part) perso(g, S, ph(Object.assign({ x: o.part[0], z: o.part[1] }, o.part[2] ? o.part[2](t) : {})), PART, null, Lp, logoR, true);
    if (frappe && t < COUP + 0.42) m.geste = { t: COUP, type: o.type, k: o.haut ? "haut" : "bas", d: 0.42, x: c[0], y: c[1], z: c[2] }; if (o.type === "smash" && t > COUP - 0.15 && t < COUP + 0.25) m.y = 0.3 * Math.sin(Math.PI * (t - COUP + 0.15) / 0.4); if (o.tot && t > 0.25 && !frappe) m.leve = 1; if (!o.sansMoi) perso(g, S, m, MOI, o.rien ? null : COUP - t > 0 ? COUP - t : null, Lp, logoR, true);
    if (frappe) { arc(o.cible, o.ap || 0, o.type === "smash" ? "#FFD03A" : "#FFFFFF"); if (o.faux) arc(o.faux, o.ap || 0, "#FF9A8C"); } if (vue && devant) volant(g, b, logoR, L.neon, o.rien && t > 1.9);
    // Refermé, l'anneau reste un instant : le bon moment se voit.
    if (!o.sansAnneau && t < COUP + (o.rien ? 0.9 : 0.5) && !(o.voir && t < o.voir)) anneauR(g, o.rien ? [o.chute[0], 1.15, o.chute[2]] : c, o.rien ? borne(1.3 - t, 0, 0.8) : borne(COUP - t, 0, 1), o.haut, o.gris); if (o.apres) o.apres(g, t, b);
    if (frappe && o.ok !== undefined) { const z = proj(o.cible[0], 0, o.cible[1]); signe(g, z[0] + (o.cote || 0), z[1] - 27, o.ok, 15); } if (frappe && o.faux) { const z = proj(o.faux[0], 0, o.faux[1]); signe(g, z[0], z[1] - 27, false, 15); }
    g.restore(); if (!o.sansDoigt) doigtR(g, t, o.type, o.u || 0, o); if (o.sur) o.sur(g, t);
  }
  const saut = t => ({ y: t > 0.05 && t < 0.6 ? 0.5 * Math.sin(Math.PI * (t - 0.05) / 0.55) : 0, geste: t > 0.32 && t < 0.74 ? { t: 0.32, type: "smash", k: "haut", d: 0.42, x: -0.3, y: 2.6, z: 3 } : null, avant: t < 0.32 ? 0.32 - t : undefined }), fige = t => t > COUP ? { humeur: -1 } : {};
  const bacR = (x, z, r) => (g, t) => bac(g, { t: t + 1, cible: { x, z, r: r || 0.95, t: 0 } }, true), fleches = (g, f, y) => { rect(g, 98, y, 56, 18, 9, "rgba(38,7,109,.9)"); g.strokeStyle = Y; g.lineWidth = 3; g.lineCap = g.lineJoin = "round"; for (let i = 0; i < 3; i++) { const x = 126 + (i - 1) * 11 * f, d = 4 * f; g.beginPath(); g.moveTo(x - d / 2, y + 4); g.lineTo(x + d / 2, y + 9); g.lineTo(x - d / 2, y + 14); g.stroke(); } };
  const jauge = (g, u) => { rect(g, 58, 5, 96, 13, 6.5, "rgba(38,7,109,.9)"); rect(g, 60, 7, Math.max(9, 92 * u), 9, 4.5, u >= 1 ? "#FFD03A" : O); }, carte = (titre, texte, o) => ({ titre, texte, dessin: (g, L, H1, s) => sceneR(g, s, o) });
  const machineR = (x, pat) => (g, t) => machine(g, { t, T: { mode: pat ? "patron" : "bacs", but: 16, sur: 42 }, pour: t > 1.32 ? 2 : 0, servis: 8, robot: { x, z: 4.6, feu: -9, coup: t > 1.32 ? 1.32 : -9, sens: 1 } }, logoR, LIEUX.hangar, true);
  const manche = (g, f) => { const [x, y] = proj(-3.9, 0, 6); g.strokeStyle = "#E8EAF4"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 92); g.stroke(); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#FFFFFF" : O; g.strokeStyle = ENCRE; g.lineWidth = 1.5; const a = x + i * 15 * f, h = 11 - i * 1.6; g.beginPath(); g.moveTo(a, y - 92 - h + i * 2); g.lineTo(a + 15 * f, y - 90 - h + 1.6 + i * 2); g.lineTo(a + 15 * f, y - 90 + h - 1.6 + i * 2); g.lineTo(a, y - 92 + h + i * 2); g.closePath(); g.fill(); g.stroke(); } };
  const REGLES = [
    [carte("Frappez à l'anneau", "Il se referme : glissez vers le haut, le volant part loin.", { lieu: "gymnase", type: "degage", adv: [["recrue", 1, 3]], cible: [-0.9, 5.7], ap: 3.3 }),
      carte("Touchez : amorti", "Un simple toucher le pose juste derrière le filet.", { lieu: "gymnase", type: "amorti", moi: [1.5, -3.2], adv: [["recrue", 0.9, 4.8, fige]], cible: [-0.3, 1.3], ap: 1.1 }),
      carte("Glissez à plat : tendu", "Le volant file tout droit, du côté où va votre doigt.", { lieu: "gymnase", type: "tendu", u: 1, moi: [-0.3, -3.2], adv: [["recrue", -0.7, 3.6, fige]], cible: [2.1, 4.4], ap: 1.2 }),
      carte("Smashez sur le doré", "Anneau doré, volant haut : glissez vers le bas.", { lieu: "gymnase", type: "smash", haut: 1, u: -0.4, moi: [0.95, -2.7], contact: [1.45, 2.85, -2.4], adv: [["recrue", 0.9, 4.2, fige]], cible: [-0.7, 3.4], ap: 0.35 })],
    [carte("Visez le bac allumé", "Penchez le geste vers lui : il choisit aussi le côté.", { lieu: "reserve", type: "degage", u: 0.8, moi: [0.3, -3.2], adv: [], cible: [1.75, 5.7], ap: 3, ok: true, cote: 0, avant: (g, t) => { machineR(-0.8)(g, 0); bacR(1.75, 5.7)(g, t); } }),
      carte("Dosez la distance", "Bac près du filet : un simple toucher suffit.", { lieu: "reserve", type: "amorti", moi: [0.3, -3.2], adv: [], cible: [1.6, 1.4], ap: 1.1, ok: true, avant: (g, t) => { machineR(-0.8)(g, 0); bacR(1.6, 1.4)(g, t); } })],
    [carte("Visez contre le vent", "Il pousse le volant : penchez le geste de l'autre côté.", { lieu: "toit", type: "degage", u: -0.8, moi: [0.4, -3.2], adv: [["magasin", -0.3, 3]], cible: [0.9, 5.6], ap: 3, ok: true, faux: [3.6, 5.6], avant: g => manche(g, 1), sur: g => fleches(g, 1, 4) }),
      carte("Laissez-le sortir", "Anneau gris : il tombera dehors. Ne touchez à rien.", { lieu: "toit", rien: 1, gris: 1, moi: [0.7, -2.6], adv: [["magasin", 0, 3.2]], chute: [3.35, 0, -2.6], ap0: 2.6, apres: (g, t) => { if (t > 1) { const z = proj(3.35, 0, -2.6); signe(g, z[0], z[1] + 6, true, 15); } } })],
    [carte("Obéissez à l'écran", "Le coup et le côté s'affichent : faites exactement cela.", { lieu: "amphi", type: "degage", u: -0.8, moi: [0.95, -3.2], adv: [["coach", 0.4, 3.4]], cible: [-1.1, 4.4], ap: 1.6, ok: true, sur: (g, t) => { rect(g, 56, 3, 98, 34, 5, "#05021A"); rect(g, 58, 5, 94, 30, 4, t > COUP ? "#1F7A55" : "#2B4FB8"); picto(g, "degage", 76, 20, 11, "#FFFFFF"); g.strokeStyle = Y; g.lineWidth = 4; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(136, 20); g.lineTo(104, 20); g.moveTo(113, 11); g.lineTo(104, 20); g.lineTo(113, 29); g.stroke(); } })],
    [carte("Relevez son smash", "Elle saute et cogne : glissez vite vers le haut.", { lieu: "nuit", type: "degage", adv: [["veilleuse", 0, 3.2, saut]], de: [-0.3, 2.6, 3], recu: 0.34, ap0: 0.2, contact: [1.4, 0.9, -3], cible: [-0.6, 5.9], ap: 3.6 }),
      carte("Suivez ce qui brille", "L'anneau paraît tard : guettez le volant lumineux.", { lieu: "nuit", type: "amorti", moi: [1.5, -3.2], adv: [["veilleuse", 0.9, 4.6, fige]], voir: 0.5, cible: [-0.3, 1.3], ap: 1.1 })],
    [carte("Visez entre les deux", "Au milieu, chacun laisse le volant à l'autre.", { lieu: "serre", T: { duo: 1, largeN: HWD, largeA: HWD }, type: "smash", haut: 1, moi: [0.95, -2.7], contact: [1.45, 2.85, -2.4], part: [-0.8, -1.9], adv: [["pervenche", -1.7, 3.8, fige], ["if", 1.7, 3.8, fige]], cible: [0, 3.9], ap: 0.35, ok: true }),
      carte("Laissez-lui le filet", "Votre équipière joue seule les volants courts.", { lieu: "serre", T: { duo: 1, largeN: HWD, largeA: HWD }, rien: 1, sansAnneau: 1, moi: [2.1, -3.8], part: [-0.3, -1.5, t => t > 1.3 && t < 1.72 ? { geste: { t: 1.3, type: "amorti", k: "bas", d: 0.42, x: 0.2, y: 1.1, z: -1.2 } } : {}], adv: [["pervenche", -1.5, 3.8], ["if", 1.5, 3.8]], chute: [0.2, 0, -1.2], ap0: 1.8, cache: t => t > 1.35, apres: (g, t) => { if (t > 1.3) { const v = volR([0.2, 1.1, -1.2], [1, 0, 3], 1.6, borne((t - 1.3) / 1.1, 0, 1)); volant(g, { x: v[0], y: v[1], z: v[2], vx: 1, vy: 0, vz: 3, de: 0 }, logoR); } const z = proj(0.8, 1.6, -1.5); signe(g, z[0], z[1], true, 14); } })],
    [carte("Feintez : doigt tenu", "Posez-le tôt, attendez, glissez : elle reste figée.", { lieu: "zac", type: "degage", u: -0.6, tot: 1, adv: [["aseptique", 0.8, 2.6, fige]], cible: [-1.4, 5.7], ap: 3, ok: true }),
      carte("Surveillez le flux", "L'air change de sens : visez toujours contre les flèches.", { lieu: "zac", type: "degage", u: 0.8, moi: [0.2, -3.2], adv: [["aseptique", 0.5, 3]], cible: [-0.6, 5.6], ap: 3, ok: true, faux: [-3.4, 5.6], sur: g => fleches(g, -1, 4) })],
    [carte("Variez vos coups", "Trois fois le même : elle devine et contre-attaque.", { lieu: "arene", type: "amorti", moi: [1.5, -3.2], adv: [["championne", 0.1, 1.9, t => t > 1.35 && t < 1.77 ? { geste: { t: 1.35, type: "smash", k: "bas", d: 0.42, x: -0.3, y: 1, z: 1.4 } } : { avant: t > 1 && t < 1.35 ? 1.35 - t : undefined }]], cible: [-0.3, 1.3], ap: 1, ok: false, cote: 40, sur: g => { rect(g, 62, 4, 92, 24, 8, "rgba(38,7,109,.92)"); for (let i = 0; i < 3; i++) picto(g, "amorti", 78 + i * 29, 16, 9, "#FF9A8C"); } }),
      carte("Chargez l'élan", "Sept bonnes frappes d'affilée : votre smash devient doré.", { lieu: "arene", type: "smash", haut: 1, scelle: 1, u: -0.4, moi: [0.95, -2.7], contact: [1.45, 2.85, -2.4], adv: [["championne", 0.9, 3.8, fige]], cible: [-0.8, 3.6], ap: 0.35, ok: true, sur: (g, t) => jauge(g, t < COUP ? 0.72 + 0.28 * doux(t / 0.6) : t < 2.2 ? 1 : 0.1) })],
    [carte("Smashez dans son capot", "Un bon smash ôte deux crans, un tendu un seul.", { lieu: "hangar", type: "smash", haut: 1, u: -0.3, moi: [0.95, -2.7], contact: [1.45, 2.85, -2.4], adv: [], de: [-0.6, 1.4, 4.4], cible: [-0.6, 4.5], ap: 0.5, avant: machineR(-0.6, 1), cache: t => t > 1.34, sur: (g, t) => { rect(g, 60, 4, 94, 15, 5, "rgba(38,7,109,.92)"); for (let i = 0; i < 8; i++) { g.fillStyle = i < 6 || t < 1.15 ? "#FF7A5A" : "rgba(255,255,255,.22)"; g.fillRect(65 + i * 10.8, 7.5, 8, 8); } } }),
      carte("Ne laissez rien tomber", "Cinq volants au sol dans votre camp, et c'est perdu.", { lieu: "hangar", rien: 1, sansDoigt: 1, moi: [-0.6, -3], adv: [], de: [0.6, 1.4, 4.4], chute: [1.5, 0, -2.6], ap0: 2.4, avant: machineR(0.6, 1), apres: (g, t) => { if (t > 0.9) { const z = proj(1.5, 0, -2.6); signe(g, z[0], z[1] - 34, false, 15); } }, sur: (g, t) => { rect(g, 6, 4, 82, 21, 7, "rgba(38,7,109,.92)"); for (let i = 0; i < 5; i++) { const on = i < 4 || t < 1; g.fillStyle = on ? "#FFFFFF" : "rgba(255,255,255,.2)"; g.beginPath(); g.moveTo(16 + i * 15.5, 20); g.lineTo(11 + i * 15.5, 8); g.lineTo(21 + i * 15.5, 8); g.fill(); g.fillStyle = on ? O : "rgba(255,255,255,.2)"; g.beginPath(); g.arc(16 + i * 15.5, 19.5, 3, 0, 6.3); g.fill(); } } })],
    [carte("Cherchez les trous", "Seul contre deux : le milieu et le filet sont libres.", { lieu: "ville", T: { seul: 1, largeN: HW, largeA: HWD }, type: "amorti", moi: [1.5, -3.2], adv: [["audit", -1.7, 4.4, fige], ["audit2", 1.7, 4.4, fige]], cible: [-0.2, 1.3], ap: 1.1, ok: true, cote: -26, avant: g => { const z = proj(0, 0, 4.4); g.strokeStyle = "#FFE27A"; g.lineWidth = 4; g.setLineDash([8, 6]); g.beginPath(); g.ellipse(z[0], z[1], 20, 9, 0, 0, 6.3); g.stroke(); g.setLineDash([]); } })],
  ];
  const regles = n => { const t = tour(n), C = REGLES[t.i]; return t.n < NIVEAUX.length ? C : [C[0]]; };
  PharmacoArcadeNiveaux.badminton = {
    regles,
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "smashs", nom: "Smashs gagnants" }, { cle: "amortis", nom: "Amortis gagnants" }, { cle: "parfaits", nom: "Frappes parfaites" }, { cle: "feintes", nom: "Feintes gagnantes" }, { cle: "echange", nom: "Plus longue série de frappes", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: Object.assign(COEUR, { proj, PEINTS, W, H }),
  };
})();
