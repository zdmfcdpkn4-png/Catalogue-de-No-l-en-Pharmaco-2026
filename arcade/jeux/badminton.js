/* Le badminton des bouchons : le badminton de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Deux temps, un pouce, n'importe où sur l'écran. Courir : glisser amène le joueur à l'anneau où le volant retombe. Frapper : le doigt gardé posé arme
   le bras (et fait sauter si le volant est haut), glisser à peine fait courir le viseur dans le camp d'en face, lever frappe. La hauteur du volant et la
   visée choisissent le coup : haut et profond, dégagé ; haut et à mi-terrain, smash ; tout près du filet, amorti ; à mi-hauteur, tendu ; bas, lob.
   L'instant est un choix : tôt, le volant plonge ; au vert, la frappe est pile ; tard, c'est une remontée. Bras armé tenu puis visée changée : la feinte.
   Le volant est un bouchon de flacon coiffé de plumes : lancé très vite, freiné par l'air, il meurt et retombe à pic, sans jamais rebondir.
   Le cœur (vol, règles, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/badminton-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z en profondeur (filet à z = 0, votre camp à z < 0), projeté par une caméra qui bouge. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  // Le court réglementaire : demi-largeur du simple et du double, profondeur d'un camp, ligne de service court, filet aux poteaux et au centre.
  const H = 640, PAS = 1 / 120, HW = 2.59, HWD = 3.05, HD = 6.7, SC = 1.98, FIL = 1.55, FIC = 1.524, G0 = 9.81, VT2 = 46;   // VT2 : carré de la vitesse de chute limite d'un volant (6,8 m/s)
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), filY = x => FIC + (FIL - FIC) * Math.min(1, x * x / (HWD * HWD));

  /* ================= Le cœur ================= */
  // Réglages communs. pile, bon : demi-fenêtres du lever autour de l'instant idéal (s de jeu, élargies par le ralenti) ; tampon : un lever trop tôt de si peu est
  // gardé et frappe dès que le volant est à portée (s réelles) ; arme : bras armé moins longtemps, frappe molle (écran martelé) ; yI : hauteur idéale selon
  // le volant reçu ; yA, yB : début et fin de portée ; haut, mi : hauteurs qui séparent smash, tendu et lob ; court, loin : profondeurs qui séparent amorti,
  // smash et dégagé ; vr : course ; pres, fente, plonge : distances à l'anneau d'une frappe posée, en fente, en plongeon ; main : où le volant est pris.
  const REG = {
    pile: 0.05, bon: 0.12, tampon: 0.12, arme: 0.17, yI: { haut: 2.5, tendu: 1.35, smash: 0.82, amorti: 1.3 }, yA: 2.98, yB: 0.24, haut: 1.9, mi: 0.92, court: 2.1, loin: 4.75,
    vr: 5.2, pres: 0.5, fente: 1.15, plonge: 1.9, main: [0.36, 0.3], disp: [0.55, 0.2, 0.06], vs: [30, 45, 62], vt: [26, 34, 42], echMax: 26, res: 0.56, serv: 0.38,
    pts: { base: 30, pile: 30, varie: 5, smash: 14, amorti: 16, ligne: 18, feinte: 26, scelle: 34, serie: 5, defense: 10 }, ech: 2.35,
  };
  // Les adversaires. style : goût de chaque coup ; a, b : maillot et parement ; bas, peau, coif, coiffe : le dessin.
  const JOUEURS = {
    recrue: { nom: "la Recrue", style: { degage: 1, amorti: 0.12, tendu: 0.12, smash: 0.1 }, a: "#F2C94C", b: "#5B4AA8", bas: "#5B4AA8", peau: "#F6D3B0", coiffe: "bandeau", coif: O },
    magasin: { nom: "la Magasinière", style: { degage: 1.1, amorti: 0.35, tendu: 0.6, smash: 0.45 }, a: "#2B6CB8", b: "#FFF3DC", bas: "#23366E", peau: "#C98F62", coiffe: "casquette", coif: "#E8743B" },
    aseptique: { nom: "l'Aseptique", style: { degage: 0.8, amorti: 0.8, tendu: 0.6, smash: 0.3 }, a: "#F4F8FF", b: "#6FB4E4", bas: "#BFD6EA", peau: "#E0B48C", coiffe: "charlotte", coif: "#CFEFF5", masque: 1 },
    coach: { nom: "le Coach", style: { degage: 1 }, a: "#7A5BD0", b: Y, bas: "#33217A", peau: "#8A5A3A", coiffe: "casquette", coif: Y },
    veilleuse: { nom: "la Veilleuse", style: { degage: 0.6, amorti: 0.25, tendu: 0.5, smash: 2.4 }, a: "#16E0C8", b: "#FF5FD0", bas: "#2A1590", peau: "#D8A77E", coiffe: "queue", coif: "#FF5FD0", neon: 1 },
    pervenche: { nom: "Pervenche", style: { degage: 1.3, amorti: 0.3, tendu: 0.7, smash: 0.8 }, a: "#D77BD0", b: "#FFFFFF", bas: "#4F8A5B", peau: "#F6D3B0", coiffe: "queue", coif: "#7A3B2A" },
    if: { nom: "If", style: { degage: 1.3, amorti: 0.3, tendu: 0.7, smash: 0.8 }, a: "#2F8F68", b: "#FFD9D0", bas: "#7A3B2A", peau: "#9C6A45", coiffe: "bandeau", coif: R },
    championne: { nom: "la Championne", style: { degage: 1, amorti: 0.9, tendu: 0.8, smash: 1.6 }, a: "#C8283C", b: Y, bas: "#FFF3DC", peau: "#B98458", coiffe: "queue", coif: Y },
    audit: { nom: "l'Inspection", style: { degage: 1, amorti: 0.7, tendu: 1, smash: 1.1 }, a: "#3B4A7E", b: "#FFFFFF", bas: "#1B2238", peau: "#E0B48C", coiffe: "court", coif: "#3A2316", cravate: R },
    audit2: { nom: "l'Inspection", style: { degage: 1, amorti: 0.7, tendu: 1, smash: 1.1 }, a: "#566A9C", b: "#FFFFFF", bas: "#1B2238", peau: "#7F5136", coiffe: "queue", coif: "#1B1230", cravate: G },
    compresse: { nom: "la Compresse", style: { degage: 0, amorti: 1, tendu: 0, smash: 0.5 }, a: "#FFFFFF", b: "#E4413A", bas: "#8FA9BE", peau: "#C98F62", coiffe: "charlotte", coif: "#FFFFFF", masque: 1 },
  };
  // prec : la précision d'une frappe pile, de 0 au bord du vert à 1 en son milieu ; c'est elle qui sépare les bons joueurs des très bons.
  // Les niveaux. mode : match, bacs, dictee, patron, filet, survie ; but : ce qu'il faut réussir ; eux : points qu'on peut laisser ; sur : volants servis ; d : dureté ;
  // vent (m/s) ; flux : le vent tourne en plein échange ; feinte : l'adversaire lit votre bras armé ; or : point d'or à égalité ; x : corrections de la dureté ; prime : poids des primes au score.
  const NIVEAUX = [
    { titre: "Le gymnase, la Recrue", court: "la Recrue", lieu: "gymnase", mode: "match", adv: ["recrue"], but: 4, eux: 6, d: 0, prime: 0.845 },
    { titre: "La réserve, les bacs", court: "les bacs", lieu: "reserve", mode: "bacs", but: 8, sur: 13, d: 1.2, prime: 0.79, nouveau: "Un bac s'allume : amenez-y le viseur" },
    { titre: "Le toit, la Magasinière", court: "le toit au couchant", lieu: "toit", mode: "match", adv: ["magasin"], but: 4, eux: 7, d: 2.6, prime: 0.63, vent: 0.6, nouveau: "Le vent emporte le volant : visez à contre-courant" },
    { titre: "Le flux laminaire, l'Aseptique", court: "le flux laminaire", lieu: "zac", mode: "match", adv: ["aseptique"], but: 4, eux: 6, d: 3.4, prime: 0.57, feinte: 1, x: { err: 2.5, v: 1.22 }, nouveau: "La feinte : visez, il part, changez puis levez" },
    { titre: "L'amphi, la dictée du Coach", court: "la dictée", lieu: "amphi", mode: "dictee", adv: ["coach"], but: 8, sur: 16, d: 4.2, prime: 0.77, nouveau: "Le coup est dicté : l'instant et la visée le choisissent" },
    { titre: "Lumière noire, la Veilleuse", court: "la lumière noire", lieu: "nuit", mode: "match", adv: ["veilleuse"], but: 5, eux: 10, d: 2.3, prime: 0.46, feinte: 1, nouveau: "Elle smashe : remontez le volant au ras du sol" },
    { titre: "Le jardin d'hiver, en double", court: "le jardin d'hiver", lieu: "serre", mode: "match", adv: ["pervenche", "if"], but: 3, eux: 8, d: 4, prime: 0.36, duo: 1, feinte: 1, nouveau: "À deux : posez le doigt du côté où le volant tombe" },
    { titre: "La finale, la Championne", court: "la finale", lieu: "arene", mode: "match", adv: ["championne"], but: 5, eux: 10, d: 3.4, prime: 0.425, or: 1, feinte: 1, nouveau: "Cinq points, et un point d'or à quatre partout" },
    { titre: "Le hangar, le lance-volants", court: "le lance-volants", lieu: "hangar", mode: "patron", but: 9, sur: 40, vies: 8, d: 4, prime: 0.65, nouveau: "Une machine folle : smashs et tendus dans son capot" },
    { titre: "Le relais au filet", court: "le relais au filet", lieu: "zac", mode: "filet", adv: ["compresse"], but: 6, eux: 8, d: 5.6, prime: 0.515, nouveau: "Tout se joue court : volant trop haut, rabattez-le" },
    { titre: "Toit de nuit, l'Inspection", court: "l'Inspection", lieu: "ville", mode: "match", adv: ["audit", "audit2"], but: 6, eux: 8, d: 7.3, prime: 0.42, vent: 0.45, seul: 1, feinte: 1, nouveau: "Seul contre deux : le trou est entre eux, ou au filet" },
    { titre: "L'échange sans fin", court: "l'échange sans fin", lieu: "arene", mode: "survie", adv: ["championne"], but: 30, vies: 3, d: 7.4, prime: 0.48, nouveau: "Elle renvoie tout, de plus en plus vite : tenez" },
  ];
  const SUITE = [3, 1, 7, 4, 6, 8, 5, 9, 10, 2, 11];   // au-delà des niveaux dessinés, la tournée reprend dans cet ordre, plus dure à chaque étape
  // La dureté : valeur au degré zéro, pas par degré, butée. Étalonnée par simulation (outils/arcade/badminton-etalon.js).
  // tv : vitesse du volant ; v : course adverse (m/s) ; reac : son temps de lecture (s) ; err : ses fautes ; qa : justesse de ses coups ; D : distance à laquelle il
  // vous envoie courir (m) ; pa : poids de ses smashs ; lect : lecture de vos habitudes ; fen : votre fenêtre ; ral : le temps au moment de frapper ;
  // suit : élan qu'il prend vers votre viseur ; aim : aimant du viseur ; auto : part de la course faite sans vous ; frein : ce que votre frappe lui laisse de retard.
  const DUR = {
    tv: [0.8, 0.016, 1.06], v: [2.5, 0.2, 6], reac: [0.4, -0.02, 0.12], err: [0.17, -0.013, 0.03], qa: [0.4, 0.055, 0.96], D: [2.15, 0.11, 3.2], pa: [0.48, 0.032, 0.9], lect: [0.1, 0.07, 0.8],
    fen: [1.35, -0.06, 0.62], ral: [0.36, 0.016, 0.62], suit: [0.8, 0.1, 2.2], aim: [0.85, -0.06, 0.15], auto: [0.05, -0.004, 0.02],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = NIVEAUX[i], t = Object.assign({ vent: 0, adv: [] }, m), d = n < M ? m.d : 12 + (n - M) * 1.3;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    t.n = n; t.i = i; t.niv = d; t.largeN = m.duo ? HWD : HW; t.largeA = m.duo || m.seul ? HWD : HW; t.duel = /match|filet/.test(m.mode);
    if (n >= M) { const k = n - M + 1; t.titre = "Tournée " + k + " : " + m.court; delete t.nouveau; if (k % 3 === 1) t.nouveau = "La tournée reprend, plus vite : " + m.court; if (m.sur && m.mode !== "patron") t.but = Math.min(t.sur - 3, m.but + Math.floor((k + 3) / 4)); if (m.mode === "survie") t.but += 2 * k; }
    t.objectif = m.mode === "bacs" ? "Poser " + t.but + " volants sur " + t.sur + " dans le bac allumé" : m.mode === "dictee" ? "Réussir " + t.but + " coups dictés sur " + t.sur : m.mode === "patron" ? "Vider ses " + t.but + " crans avant de perdre " + t.vies + " volants"
      : m.mode === "survie" ? "Tenir " + t.but + " frappes avec " + t.vies + " volants" : (m.or ? "" : "Marquer ") + t.but + " points avant " + (m.adv.length > 1 ? "eux" : JOUEURS[m.adv[0]].nom) + (m.or ? ", point d'or à " + (t.but - 1) : m.duo ? ", à deux contre deux" : m.seul ? ", seul contre deux" : m.vent ? ", avec le vent" : m.mode === "filet" ? ", au filet" : "");
    return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // À armes égales : tout ce qui vient d'en face (volants, vent, coups, fautes) se tire d'après la graine du niveau, le rang du point et celui de la frappe : pareil pour tous et à
  // chaque essai. De votre côté, le même geste donne la même frappe. TIRAGES : le tirage retenu à chaque niveau (outils/arcade/equite.js).
  const TIRAGES = [6, 3, 8, 5, 5, 6, 2, 0, 3, 6, 5, 0];
  const fige = (s, k, f) => { const g = s.graine; let h = Math.imul(s.base + (s.T.duel ? s.pour + s.contre : s.T.mode === "survie" ? s.pour + 211 * s.vies : s.servis) * 613 + s.ech * (s.T.duel ? 31 : 0) + k * 104729, 0x9E3779B1); h ^= h >>> 15; s.graine = Math.imul(h, 0x85EBCA6B) | 0; const v = f(); s.graine = g; return v; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7;
  const joueur = (id, x, z, v, qui) => ({ id, x, z, hx: x, hz: z, cx: x, cz: z, vx: 0, vz: 0, v, y: 0, attend: 0, saut: null, geste: null, qui: qui || null, humeur: 0, arme: -9 });
  function creer(n, graine, elan) {
    const T = tour(n), s = {
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, tr: 0, acc: 0, gel: 0, ph: "fiche", tp: 0, v: null, files: [], pr: null, plan: null, vent: 0, ventC: 0,
      pour: 0, contre: 0, serie: 0, mult: elan ? 1.5 : 1, arme: false, ech: 0, bonus: 0, sco: 0, base: (Math.abs(Math.floor(graine || 1)) | 0) || 7, lag: 0, cal: 0, retards: [], sert: 1, serveur: null, mot: null, evt: [], fini: false, reussi: false, cine: 0,
      tenu: false, tenuT: -9, appuis: 0, vise: 0, file: 0, org: null, gl: null, mire: { x: 0, z: 4 }, cible: { x: 0, z: 4 }, bougeV: 0, pench: null, viseT: 0, dernier: null, hab: {}, suite: 0,
      bac: null, ordre: null, servis: 0, vies: T.vies || 0, robot: null, balles: 0, coups: 0, justes: 0, stats: { points: 0, smashs: 0, amortis: 0, parfaits: 0, feintes: 0, echange: 0 },
    };
    const f = T.mode === "filet"; s.moi = joueur("R", T.duo ? -1.45 : 0, f ? -1.75 : T.duo ? -3.7 : -3.5, REG.vr); s.part = T.duo ? joueur("P", 1.45, -3.7, REG.vr) : null; s.nous = s.part ? [s.moi, s.part] : [s.moi]; s.R = s.moi;
    s.O = T.adv.map((k, i) => joueur("d" + i, T.adv.length > 1 ? (i ? 1.45 : -1.45) : 0, f ? 1.7 : T.adv.length > 1 ? 3.7 : 3.6, T.v, JOUEURS[k])); if (T.mode === "bacs" || T.mode === "patron") s.robot = { x: 0, z: T.mode === "bacs" ? 5.6 : 4.5, y: 1.45, feu: -9, coup: -9, sens: 1 }; return s;
  }
  // Un mot bref, là où l'action se passe ; un seul à la fois. c : 1 beau geste, 2 bravo, -1 faute, 0 neutre.
  const dire = (s, t, c, p) => { s.mot = { t, c: c || 0, x: p.x, y: p.y, z: p.z, t0: s.tr }; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; }, coef = n => 1 + n / 2, tete = p => ({ x: p.x, y: 2.5, z: p.z });

  /* --- Le vol --- */
  // Un pas de vol : pesanteur, frein de l'air (au carré de la vitesse, par rapport à l'air qui bouge), filet.
  function voler(b, dt, w) {
    const rx = b.vx - w, f = G0 * Math.hypot(rx, b.vy, b.vz) / VT2, x0 = b.x, y0 = b.y, z0 = b.z; b.vx -= f * rx * dt; b.vy -= (G0 + f * b.vy) * dt; b.vz -= f * b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
    if (!b.filet && b.passe === undefined && z0 * b.z <= 0 && z0 !== b.z) { const u = z0 / (z0 - b.z), y = mel(y0, b.y, u), x = mel(x0, b.x, u); if (y < filY(x) && Math.abs(x) < HWD + 0.1) { b.filet = true; b.z = z0 < 0 ? -0.07 : 0.07; b.y = y; b.vx *= 0.1; b.vz = 0; b.vy = Math.min(0, b.vy) * 0.2; } else b.passe = y; }
  }
  // Le même vol dans son plan, sans vent : distance au sol, durée, hauteur au passage du filet (à la distance dn).
  function porter(h, dn, v, el) { let x = 0, y = h, a = v * Math.cos(el), b = v * Math.sin(el), t = 0, yn = -1; const D = 1 / 90; while (y > 0 && t < 5) { const f = G0 * Math.hypot(a, b) / VT2, x0 = x, y0 = y; a -= f * a * D; b -= (G0 + f * b) * D; x += a * D; y += b * D; t += D; if (x0 < dn && x >= dn) yn = mel(y0, y, (dn - x0) / (x - x0)); } return [x, t, yn]; }
  const doser = (h, L, el) => { let a = 1.5, b = 75; for (let i = 0; i < 12; i++) { const v = (a + b) / 2; if (porter(h, 99, v, el)[0] < L) a = v; else b = v; } return (a + b) / 2; }, pencher = (h, L, v) => { let a = -1.3, b = 0.6; for (let i = 0; i < 12; i++) { const e = (a + b) / 2; if (porter(h, 99, v, e)[0] < L) a = e; else b = e; } return (a + b) / 2; };
  // Régler un coup : du point p vers (xt, zt). Vifs (smash, tendu) : la vitesse est donnée, on cherche la pente qui passe le filet. Les autres : la pente est
  // donnée, on cherche la vitesse. Rend la vitesse et la pente ; un volant frappé de loin ne peut pas plonger au ras du filet : il ira plus long.
  // tol : ce qu'un coup vif peut tomber plus loin que visé (m) ; serrée aux bacs, pour qu'une frappe pile n'y coûte pas le bac visé.
  function regler(p, type, xt, zt, v0, marge, tol) {
    const h = Math.max(0.2, p.y), dz = Math.abs(zt - p.z), L = Math.hypot(xt - p.x, dz), dn = L * Math.abs(p.z) / dz, haut = FIL + marge, fin = L * (Math.abs(p.z) + HD) / dz; let el, v;
    if (type === "smash" || type === "tendu") { v = v0; el = pencher(h, L, v); for (let i = 0; i < 24 && porter(h, dn, v, el)[2] < haut; i++) el += 0.03; // Trop long (rabat près du filet, par exemple) : moins vite, au ras de la bande.
      for (let i = 0; i < 14 && porter(h, 99, v, el)[0] > Math.min(fin - 0.35, L + (tol || 1.2)); i++) { v *= 0.87; let a = -1.3, b = 1.3; for (let j = 0; j < 9; j++) { const e = (a + b) / 2; if (porter(h, dn, v, e)[2] < haut) a = e; else b = e; } if (porter(h, 99, v, b)[0] > porter(h, 99, v / 0.87, el)[0] && porter(h, 99, v / 0.87, el)[0] < fin - 0.35) { v /= 0.87; break; } el = b; } }
    else { el = type === "degage" ? 0.46 : type === "lob" ? 0.8 : borne(Math.atan2(haut - h, dn) + 0.14, -0.1, 1.4); for (let i = 0; i < 26; i++, el += 0.05) { v = doser(h, L, el); if (porter(h, dn, v, el)[2] >= haut || el > 1.44) break; } } return [v, el];
  }
  // Un coup : le volant quitte le point où il est vers (xt, zt). de : 0 nous, 1 eux ; q : 0, 1, 2.
  function coup(s, de, type, xt, zt, q, o) {
    o = o || {}; const p = s.v, base = type === "smash" ? REG.vs[q] : REG.vt[q], marge = o.marge !== undefined ? o.marge : type === "smash" ? 0.05 + 0.06 * (2 - q) : type === "tendu" ? 0.1 + 0.12 * (2 - q) : /amorti|contre/.test(type) ? [0.6, 0.24, 0.07][q] : 0.4;
    const [v, el] = regler(p, type, xt, zt, base * (o.force || 1), marge, o.tol); let dx = xt - p.x; if (de && s.vent && !o.faute) dx -= s.vent * Math.max(0, porter(p.y, 99, v, el)[1] - 0.35) * 0.9;   // l'adversaire compense le vent ; vous, non : à vous de viser à contre-courant
    const dz = zt - p.z, L = Math.hypot(dx, dz), ch = v * Math.cos(el); s.v = { x: p.x, y: Math.max(0.2, p.y), z: p.z, vx: ch * dx / L, vy: v * Math.sin(el), vz: ch * dz / L, t: 0, de, type, q, filet: false, n: ++s.balles, v0: v, u0: 1 }; s.pr = prevoir(s, s.v); return s.v;
  }
  // Ce que le receveur doit savoir. Pour l'adversaire : où et quand le volant redescendra à hauteur de smash (haut), de raquette (bas), au ras du sol (ras). Pour
  // vous : quand il entre à portée (tA), l'instant idéal (tS), quand il sera trop bas (tB), et le trajet (L).
  function prevoir(s, b0) {
    const b = Object.assign({}, b0), c = b.de ? -1 : 1, r = { haut: null, bas: null, ras: null, L: [], filet: false, tA: -1, tS: -1, tB: -1 }; b.t = 0; let ymax = 0;
    while (b.y > 0 && b.t < 5) {
      const y0 = b.y; voler(b, PAS, s.vent); r.L.push([b.x, b.y, b.z]); const la = b.z * c > (b.de ? 0.3 : 0.12); if (la && b.vy < 0) ymax = Math.max(ymax, b.y); if (b.vy >= 0 || !la) continue;
      if (!r.haut && y0 >= 2.5 && b.y < 2.5) r.haut = { t: b.t, x: b.x, y: b.y, z: b.z }; if (!r.bas && b.y <= 1.25) r.bas = { t: b.t, x: b.x, y: b.y, z: b.z }; if (!r.ras && b.y <= 0.45) r.ras = { t: b.t, x: b.x, y: b.y, z: b.z };
    }
    r.filet = !!b.filet; r.sol = { t: b.t, x: b.x, z: b.z }; r.dedans = !b.filet && b.z * c > 0 && Math.abs(b.z) <= HD + 0.04 && Math.abs(b.x) <= (b.de ? s.T.largeN : s.T.largeA) + 0.04;
    if (b.de) {
      const k = r.haut && r.haut.z < -0.5 ? "haut" : b.type === "smash" ? "smash" : b.type === "tendu" ? "tendu" : "amorti", yi = Math.min(k === "amorti" && ymax > 1.95 ? 1.82 : REG.yI[k], ymax * 0.95); r.k = k;
      r.L.forEach((p, i) => { const t = (i + 1) * PAS, bas = i && p[1] < r.L[i - 1][1]; if (p[2] > -0.3 || !bas) return; if (r.tA < 0 && p[1] <= REG.yA) r.tA = t; if (r.tS < 0 && p[1] <= yi) { r.tS = t; r.P = { x: p[0], y: p[1], z: p[2] }; } if (r.tB < 0 && p[1] <= REG.yB) r.tB = t; });
      if (r.tS < 0) { r.tS = r.sol.t; r.P = { x: r.sol.x, y: 0.3, z: Math.min(-0.4, r.sol.z) }; } if (r.tA < 0) r.tA = r.tS; if (r.tB < 0) r.tB = r.sol.t; r.tA = Math.max(r.tA, r.tS - 0.24); r.S = { x: r.P.x - REG.main[0], z: r.P.z - REG.main[1] };
    }
    return r;
  }

  /* --- Vos gestes --- */
  const ecartS = s => (s.v.t - s.pr.tS) / s.T.tv, loinS = (s, p) => Math.hypot((p || s.R).x - s.pr.S.x, (p || s.R).z - s.pr.S.z);   // retard sur l'instant idéal ; distance à l'anneau
  // Passé l'instant idéal, bras armé, le joueur suit le volant qui file : c'est à lui, et non plus à l'anneau, qu'on mesure la portée.
  const aPortee = s => s.vise && s.v.t > s.pr.tS ? Math.min(loinS(s), Math.hypot(s.v.x - REG.main[0] - s.R.x, s.v.z - REG.main[1] - s.R.z)) : loinS(s);
  // Le volant vient chez vous : le mieux placé le prend, les autres gardent leur côté.
  function recevoir(s) {
    phase(s, "vient"); s.vise = 0; s.file = 0; s.appuis = s.tenu ? 1 : 0; s.choisi = 0; s.pench = null; s.bougeV = 0; s.cine = 0; if (s.part) s.R = loinS(s, s.moi) <= loinS(s, s.part) ? s.moi : s.part; partir(s);
  }
  function partir(s) { s.org = { x: s.R.x, z: s.R.z }; s.gl = { x: 0, z: 0 }; }
  // Poser le doigt. cote : -1 ou 1 si le doigt est nettement d'un côté de l'écran ; à deux, il choisit qui y va.
  function poser(s, cote) {
    if (s.ph === "fiche") return false; if (s.tenu) return true; s.tenu = true; s.tenuT = s.tr; if (s.ph === "vient") { s.appuis++; if (s.part && cote && !s.vise) { const p = cote < 0 === s.moi.hx < 0 ? s.moi : s.part; if (p !== s.R) { s.R.cx = s.R.hx; s.R.cz = s.R.hz; s.R = p; } s.choisi = 1; } partir(s); } return true;
  }
  // Glisser, en mètres de terrain : avant l'anneau, le joueur court ; à l'anneau, le viseur bouge. Aimant : la bonne direction, même à peu près, suffit.
  function glisser(s, dx, dz) {
    if (s.vise) { s.bougeV += Math.hypot(dx, dz); if (Math.hypot(s.mire.x + dx - s.ancre.x, (s.mire.z + dz - s.ancre.z) * 0.5) > 0.3) s.ancre = { x: s.mire.x + dx, z: s.mire.z + dz, t: s.tr }; s.mire.x = borne(s.mire.x + dx, -s.T.largeA - 0.15, s.T.largeA + 0.15); s.mire.z = s.T.mode === "filet" ? borne(s.mire.z + dz, 0.5, 1.8) : borne(s.mire.z + dz, 0.75, HD + 0.12); return; } if (s.ph !== "vient" || !s.org) return;
    s.gl.x += dx; s.gl.z += dz; const g = Math.hypot(s.gl.x, s.gl.z), S = s.pr.S, nx = S.x - s.org.x, nz = S.z - s.org.z, n = Math.hypot(nx, nz) || 0.01; let x = s.org.x + s.gl.x, z = s.org.z + s.gl.z;
    if (g > 0.3 && (s.gl.x * nx + s.gl.z * nz) / (g * n) > 0.62 && g > 0.3 * n || Math.hypot(x - S.x, z - S.z) < 0.95) { x = S.x; z = S.z; } s.R.cx = borne(x, -HWD - 0.4, HWD + 0.4); s.R.cz = borne(z, -HD - 0.5, -0.55);
  }
  // Le bras s'arme à l'anneau, ou quand le volant est presque là : le viseur part d'un coup franc.
  function armer(s) {
    if (s.vise) return; s.vise = 1; s.loinA = loinS(s); s.viseT = s.tr; const f = s.T.mode === "filet", h = s.pr.k, o = s.O.length ? s.O.reduce((a, b) => Math.abs(a.x) < Math.abs(b.x) ? a : b) : { x: 0 }; s.mire = { x: s.O.length > 1 ? 0 : borne(o.x * 0.5, -1, 1), z: f ? 1.1 : h === "haut" ? 4.1 : h === "amorti" ? 1.3 : 5.4 }; s.cible = { x: s.mire.x, z: s.mire.z }; s.ancre = { x: s.mire.x, z: s.mire.z, t: s.tr }; for (const q of s.O) q.px = q.x; ev(s, "arme", s.R.x, 1.4, s.R.z);
  }
  // Le coup que donnerait le viseur, volant pris à la hauteur y et à la profondeur zc.
  function genre(s, y, zc, z) { const pres = zc > -2.4; if (pres && y >= 1.6 - 0.05 * zc && (z >= REG.court || s.T.mode === "filet")) return "smash"; if (s.T.mode === "filet") return "contre"; if (z < REG.court) return pres ? "contre" : "amorti"; return y >= REG.haut ? (z > REG.loin ? "degage" : "smash") : y >= REG.mi ? "tendu" : "lob"; }
  const NOMS = { smash: "Smash", degage: "Dégagé", amorti: "Amorti", contre: "Contre-amorti", tendu: "Tendu", lob: "Lob" };
  // Où en est le volant à portée : la hauteur de prise, celle de l'instant (dès qu'il est à portée) ou celle, idéale, qui vient.
  const prise = s => s.v.t < s.pr.tS ? (s.v.t >= s.pr.tA && s.v.t < s.pr.tS - REG.pile * s.T.fen * s.T.tv ? { x: s.v.x, y: s.v.y, z: s.v.z } : s.pr.P) : { x: s.v.x, y: s.v.y, z: s.v.z };
  const coupPret = s => { const c = prise(s); return genre(s, c.y, c.z, s.cible.z); };
  // L'aimant : une fois le viseur bougé, il glisse vers le sol libre voisin, en deçà des lignes, sans changer de coup.
  function aimanter(s, dt) {
    const m = s.mire, T = s.T, k = s.bougeV > 0.15 ? T.aim : T.aim * 0.35, L = T.largeA - 0.22, bande = z => z < REG.court ? 0 : z > REG.loin ? 2 : 1, b0 = bande(m.z); let bx = m.x, bz = m.z, e = 9; if (s.bac && T.mode === "bacs") { const d = Math.hypot(m.x - s.bac.x, m.z - s.bac.z); if (d < 1.3) { bx = s.bac.x; bz = s.bac.z; } }
    else if (s.O.length) for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const x = m.x + i * 0.22, z = m.z + j * 0.26, hors = Math.max(0, Math.abs(x) - L, z - HD + 0.3); if (hors > 0.001 && (i || j)) continue; if (bande(z) !== b0) continue; let d = 9; for (const p of s.O) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); const c = Math.hypot(i * 0.22, j * 0.26) + (hors > 0 ? 0.7 : 0) + 0.5 * Math.max(0, 1.6 - d); if (c < e) { e = c; bx = x; bz = z; } }
    const v = Math.min(1, dt * 16); s.cible.x += (mel(m.x, bx, k) - s.cible.x) * v; s.cible.z += (mel(m.z, bz, k) - s.cible.z) * v;
  }
  // Lever le doigt : frappe si le volant est à portée ; un peu trop tôt, le geste est gardé ; sinon rien, le joueur continue sa course.
  function lever(s) {
    if (!s.tenu) return false; s.tenu = false; if (s.ph !== "vient") return false; const r = s.pr, v = s.v, d = aPortee(s); if (v.t < r.tA) { if (s.vise && (r.tA - v.t) / s.T.tv <= REG.tampon * allure(s)) { s.file = 1; return true; } if (s.vise) { dire(s, "Tenez !", 0, tete(s.R)); s.vise = 0; partir(s); } return false; } if (d > REG.plonge || v.t > r.tB + 0.06) return false; if (!s.vise) armer(s); frapper(s); return true;
  }
  const qualite = (s, e) => Math.abs(e) <= REG.pile * s.T.fen ? 2 : e < 0 || e <= REG.bon * s.T.fen ? 1 : s.v.t < s.pr.tB - 0.05 * s.T.tv ? 1 : 0;
  // Le temps : ralenti autour de l'instant idéal, bras armé ; un peu de lenteur aussi sur la frappe qui gagne.
  const allure = s => { if (s.ph === "vient" && s.vise && s.pr) { const u = ecartS(s) / (ecartS(s) < 0 ? 0.17 : 0.15); return mel(1, s.T.ral, Math.exp(-u * u)); } return s.ph === "part" && s.cine ? s.cine : 1; };
  const defense = (s, type, e) => type === "lob" || type === "tendu" && e > REG.bon * s.T.fen && s.pr.k === "haut";
  const frapper = (s, oublie) => fige(s, 7, () => frapperN(s, oublie));
  // Le retard constant du doigt et de l'écran, appris frappe après frappe sur les gestes proches de l'instant, puis rendu ; une avance ou un retard voulus restent les vôtres.
  const caler = (s, e) => { if (Math.abs(e) > 0.1) return; const L = s.retards; L.push(e + s.cal); if (L.length > 16) L.shift(); s.cal = borne(L.reduce((a, b) => a + b, 0) / (L.length + 3), -0.015, 0.03); };
  function frapperN(s, oublie) {
    const T = s.T, m = s.R, r = s.pr, e = ecartS(s) - (oublie ? 0 : s.lag * T.ral + s.cal), d = loinS(s), c = s.v, tenu = s.tr - s.tenuT; let q = oublie || s.appuis > 3 || tenu < REG.arme ? 0 : qualite(s, e); const loin = Math.max(d, s.loinA || 0), fente = d > REG.pres || loin > REG.fente * 0.8, plonge = loin > REG.fente; if (fente) q = Math.min(q, 1); if (plonge) q = 0; s.tenu = false; if (!oublie && !s.file) caler(s, e); s.file = 0;
    let type = genre(s, c.y, c.z, s.cible.z), z = s.cible.z, x = s.cible.x; const tot = e < -REG.pile * T.fen, sup = s.arme && type === "smash" && q > 0; if (sup) q = 2; if (!q) { type = c.y > REG.haut || c.y > REG.mi && type !== "contre" && type !== "amorti" ? "degage" : type === "contre" || type === "amorti" ? type : "lob"; if (type === "degage" || type === "lob") z = 3.6 + 0.9 * alea(s); x *= 0.6; }
    // Tôt, le volant est encore haut : la frappe plonge, plus court et plus vite. Tard, il faut le remonter.
    if (type === "lob") z = Math.max(z, q ? 5.6 : z); if (type === "smash" && tot) z -= 0.7; const D = REG.disp[q] * (type === "degage" || type === "lob" ? 1.15 : /amorti|contre/.test(type) ? 0.6 : 1); x += gauss(s) * D; z += gauss(s) * D; if (/amorti|contre/.test(type)) z = Math.max(0.55, z + (q ? 0 : 0.8)); if (type === "smash") z = Math.max(1.4, z);
    // Le viseur peut dépasser la ligne, la frappe non : une frappe juste retombe dans le court ; levée dans le vert, le vent lui-même ne la sort pas (contrôle : badminton-pousse.js).
    const vert = !oublie && Math.abs(e) <= REG.pile * T.fen; if (q || vert) { x = borne(x, 0.14 - T.largeA, T.largeA - 0.14); z = Math.min(z, HD - 0.18); }
    const def = defense(s, type, e), avant = { type, x }, feinte = T.feinte && q > 0 && s.pench && (s.pench.ax - x) * s.pench.x > 1.1 ? 1 : 0, mi = { x: c.x, y: c.y, z: c.z };
    s.coups++; if (!oublie) s.joue = 1; const sauve = !q && !oublie && s.appuis < 2 && Math.abs(e) <= REG.bon * T.fen; if (q || sauve) s.justes++; const jeu = () => coup(s, 0, type, x, z, q, Object.assign({ force: (sup ? 1.25 : 1) * (tot && type === "smash" ? 1.06 : 1) * (type === "smash" ? 1.08 - 0.16 * Math.min(1, Math.abs(e) / (REG.pile * T.fen)) : 1) }, T.mode === "patron" && /smash|tendu/.test(type) ? { marge: 0.04 } : T.mode === "bacs" ? { tol: 0.3 } : {})); jeu(); for (let i = 0; vert && i < 4; i++) { const f = s.pr.sol, ex = Math.max(0, Math.abs(f.x) - T.largeA + 0.06) * Math.sign(f.x), ez = Math.max(0, f.z - HD + 0.06); if (s.pr.filet || !ex && !ez) break; x -= ex * 1.15; z -= ez * 1.15; s.v = { x: mi.x, y: mi.y, z: mi.z }; s.balles--; jeu(); } const b = s.v; Object.assign(b, { e, tot, sauve, prec: s.prec = q === 2 ? Math.pow(borne(1 - Math.abs(e) / (REG.pile * T.fen), 0, 1), 3) : 0, mou: oublie || s.appuis > 3 || tenu < REG.arme || plonge && Math.hypot(s.gl.x, s.gl.z) < 0.25, sup, feinte, def, fente, plonge, oublie: !!oublie, kmh: Math.round(b.v0 * 3.6 * (type === "smash" ? 1.12 : 1) + gauss(s) * 3) }); s.ech++;
    // Le multiplicateur : il monte sur une frappe pile et variée (autre coup, ou côté opposé), baisse sur une remontée. Plein : le smash scellé est prêt.
    const p = s.dernier, varie = !p || p.type !== type || p.x * x < -0.25; b.varie = varie; s.suite = varie ? 1 : s.suite + 1; s.dernier = avant; { const f = /amorti|contre/.test(type) ? "court" : type; s.meme = f === s.famille ? s.meme + 1 : 1; s.famille = f; } if (q === 2) { s.stats.parfaits++; s.bonus += (varie ? REG.pts.pile * 0.5 * b.prec + REG.pts.varie : T.duel ? 0 : REG.pts.pile * 0.5 * b.prec) * (T.duel ? Math.pow(s.mult, 0.6) * 0.26 : s.mult * 0.45); if (sup) { s.arme = false; s.mult = 2; } else if (varie && s.mult < 4) { s.mult = Math.min(4, s.mult + 0.5); if (s.mult === 4 && T.mode !== "dictee") { s.arme = true; ev(s, "pret", m.x, 1.5, m.z); } } } else if (def || !q) s.mult = Math.max(1, s.mult - 0.5);
    m.geste = { t: s.tr, type, q, haut: mi.y > 1.75, c: mi, d: 0.5, plonge, fente }; if (plonge) m.pl = s.tr; m.cx = m.hx; m.cz = m.hz; s.gel = q === 2 ? (sup ? 0.06 : 0.045) : 0; ev(s, "frappe", mi.x, mi.y, mi.z, sup ? 3 : q);
    dire(s, sup ? "Smash scellé !" : feinte ? "Feinte !" : oublie ? "Trop tard" : tenu < REG.arme || s.appuis > 3 ? "Armez !" : plonge ? "En plongeon !" : q === 2 ? NOMS[type] + " pile !" : !q ? "Trop tard" : tot && type === "smash" ? "Plongeant !" : def ? "Remonté !" : NOMS[type], sup || feinte ? 2 : q === 2 ? 1 : 0, { x: m.x, y: 3.15, z: m.z });
    if (T.mode === "dictee") dicter(s, type, x, q); else if (T.mode === "bacs" || T.mode === "patron") { envoyer(s); return; } if (T.mode === "survie") tenir(s, q, b); phase(s, "part"); repondre(s);
  }

  /* --- En face --- */
  // Après votre frappe : qui, en face, peut prendre le volant, à quelle hauteur, avec quelle avance ?
  const repondre = s => fige(s, 1, () => repondreA(s)), frapperA = s => fige(s, 2, () => rejouer(s)), servir = s => fige(s, 3, () => servirA(s)), engager = s => fige(s, 4, () => placer(s)), dicte = (s, o) => fige(s, 5, () => dicteA(s, o)), tirer = s => fige(s, 6, () => tirerA(s));
  function repondreA(s) {
    const r = s.pr, T = s.T, b = s.v; s.plan = null; s.cine = 0; if (!s.O.length || r.filet || !r.dedans && T.mode !== "dictee" && T.mode !== "survie") { if (s.O.length) s.O.forEach(o => { o.but = null; }); return; }
    // Un coup répété est lu, un goût marqué aussi : il se replace en conséquence, d'un point à l'autre.
    const vu = T.mode === "match" && (s.suite >= 3 || s.meme >= 3) && (b.type !== "degage" || s.meme >= 6), lu = vu ? 0.35 : 1 - T.lect * (s.hab[b.type] || 0); let best = null; b.vu = vu; for (const k in NOMS) s.hab[k] = (s.hab[k] || 0) * 0.84 + (k === b.type ? 0.16 : 0); if (T.mode === "match") for (const o of s.O) o.hz = (s.O.length > 1 ? 3.7 : 3.6) - 2.6 * Math.max(0.5, T.lect) * Math.max(0, (s.hab.amorti || 0) + (s.hab.contre || 0) - 0.3) + 1.2 * T.lect * (s.hab.degage || 0);
    s.O.forEach((o, i) => {
      // Pris à contre-pied : il court encore de l'autre côté, ou il est parti vers votre première visée.
      const dx = r.bas ? r.bas.x - o.x : 0, contre = o.vx * dx < -0.3 ? 0.14 : 0, reac = Math.max(0.05, T.reac * lu + (b.feinte ? 0.34 : 0) + (b.sup ? 0.45 : 0) + (b.q === 2 ? 0.05 : b.q ? 0 : -0.12) + contre + gauss(s) * 0.05), autre = s.O[1 - i], gene = autre && r.bas && Math.abs(Math.abs(autre.x - r.bas.x) - Math.abs(dx)) < 0.75 ? 0.16 : 0, v = o.v0 = T.v * (vu ? 1.4 : 1) * Math.max(0.6, 1 - 0.022 * s.ech);
      for (const k of ["haut", "bas", "ras"]) { const c = r[k]; if (!c || k === "haut" && c.z > 6.3) continue; const d = Math.max(0, Math.hypot(c.x - o.x, c.z - o.z) - (vu ? 1.25 : 0.85)), m = c.t / T.tv - reac - gene - d / v, note = m > 0.08 ? (k === "haut" ? 9 : k === "bas" ? 5 : 3) + m : m; if (!best || note > best.note) best = { o, k, c, m, note, reac: reac + gene }; }
    });
    if (!best) return; if (T.mode === "dictee" || T.mode === "survie") best.m = Math.max(0.4, best.m); const o = best.o; o.attend = s.t + best.reac; o.but = [best.c.x + (best.c.x > o.x ? -0.36 : 0.36), best.c.z + 0.3]; for (const q of s.O) if (q !== o) { q.cx = q.hx; q.cz = q.hz; q.but = null; }
    o.v = o.v0 * (T.mode === "dictee" || T.mode === "survie" ? 1.8 : 1.1); s.plan = best; if (best.m < 0) { best.rate = 1; const der = T.duel && s.pour + 1 >= T.but; s.cine = b.type === "smash" && (b.q === 2 || b.sup) ? 0.5 : der ? 0.6 : 0; return; }
    const st = o.qui.style, pres = -s.R.z, L = { degage: st.degage || 0, amorti: (st.amorti || 0) * (pres > 4.4 ? 1.7 : 1) * (best.k === "haut" || best.c.z < 3.2 ? 1 : 0.4), tendu: best.k === "ras" ? 0 : st.tendu || 0, smash: best.k === "haut" && best.c.z < 5.5 ? (st.smash || 0) * (best.c.z < 3.8 ? 2 : 1) : 0 };
    if (T.mode === "filet") { L.smash = best.k !== "ras" && best.c.y > 1 && b.q < 2 && !b.def && alea(s) < 0.4 + (b.q ? 0 : 0.5) ? 3 : 0; L.amorti = 1; } if (s.ech <= 1) L.smash *= 0.3; if (!b.q && T.duel) { if (b.mou) { L.smash = best.k === "haut" ? 3 + 6 * L.smash : 0; L.tendu += T.mode === "filet" ? 0 : 1; b.puni = 1; } else L.smash *= 1.6; } if (vu) { L.smash *= 4; L.tendu *= 2; } let tot = 0, x; for (const k in L) tot += L[k]; x = alea(s) * tot; best.type = "degage"; for (const k in L) { x -= L[k]; if (x <= 0 && L[k]) { best.type = k; break; } }
  }
  // Un point de chute dans votre camp, à la distance D de celui qui recevra ; court, profond ou à mi-terrain selon le coup.
  const ZONES = { degage: [4.3, 6.35], amorti: [1, 1.9], tendu: [3.6, 5.3], smash: [2.9, 4.9] };
  function chezVous(s, type, D, gene) { const [a, b] = ZONES[type], w = s.T.largeN - 0.3, p = s.part ? (alea(s) < 0.5 ? s.moi : s.part) : s.moi; let m = null, e = 9; for (let i = 0; i < 18; i++) { const x = s.part ? borne(p.hx + (alea(s) * 2 - 1) * 1.5, -w, w) : (alea(s) * 2 - 1) * w, z = -mel(a, b, type === "degage" && gene ? alea(s) * 0.35 - 0.35 : alea(s)), d = Math.abs(Math.hypot(x - p.x - 0.3, z - p.z) - D); if (d < e) { e = d; m = [x, z]; } } return m; }
  function rejouer(s) {
    const b = s.plan, o = b.o, T = s.T, c = b.c, gene = borne(1 - b.m / 0.4, 0, 1); s.plan = null; s.v.x = c.x; s.v.y = c.y; s.v.z = c.z; o.geste = { t: s.tr, type: b.type, haut: b.k === "haut", c: { x: c.x, y: c.y, z: c.z }, d: 0.5, fente: b.k === "ras" || gene > 0.6 }; o.but = null; if (T.mode === "dictee") return dicte(s, o);
    const puni = s.v.puni, p = T.mode === "survie" ? 0 : (s.v.vu ? 0.1 : puni ? 0.25 : 1) * T.err * (0.45 + 1.9 * gene) * (b.type === "smash" || b.type === "amorti" ? 1.2 : 1) + 0.02 * Math.max(0, s.ech - 8) + (s.ech > REG.echMax ? 1 : 0), faute = alea(s) < p; let q = alea(s) < Math.max(T.qa, puni ? 0.7 : 0) * (1 - 0.6 * gene) ? 2 : gene > 0.75 ? 0 : 1;
    if (T.flux && !faute && alea(s) < 0.5) s.ventC = -Math.sign(s.vent || 1) * T.vent * (0.6 + 0.6 * alea(s)); const vite = T.mode === "survie" ? 1 + 0.25 * s.pour / T.but : 1, D = puni ? (b.type === "smash" ? 1.9 : 2.6) + 0.6 * alea(s) : b.type === "smash" ? T.D * (0.08 + 0.3 * alea(s)) : b.type === "amorti" ? 2.1 + 0.06 * T.niv : b.type === "tendu" ? T.D * (0.4 + 0.4 * alea(s)) : T.D * (0.82 + 0.42 * alea(s)) * (1 - 0.45 * gene) * vite; let [x, z] = chezVous(s, b.type, D, gene > 0.5); if (T.mode === "filet") { x = (alea(s) * 2 - 1) * (b.type === "smash" ? 1.3 : mel(1.1, 2.2, T.qa)); z = b.type === "smash" ? -2.5 : -(0.75 + 0.5 * alea(s) + (q < 2 ? 0.25 : 0)); }
    if (faute) { if (alea(s) < 0.45) x = (x < 0 ? -1 : 1) * (T.largeN + 0.3 + 0.5 * alea(s)); else z = b.type === "amorti" ? z : -HD - 0.35 - 0.6 * alea(s); } coup(s, 1, b.type === "degage" && b.k !== "haut" ? "lob" : b.type === "amorti" && b.c.z < 2.6 ? "contre" : b.type, x, z, q, { force: b.type === "smash" ? Math.max(puni ? 0.8 : 0, T.pa) * (T.mode === "filet" ? 0.62 : 1) : b.type === "tendu" ? 0.74 + 0.02 * T.niv : 1, faute, marge: faute && b.type === "amorti" ? -0.4 : T.mode === "filet" && b.type === "amorti" ? [0.6, 0.42, 0.16][q] : undefined });
    s.ech++; ev(s, "frappeA", c.x, c.y, c.z, b.type === "smash" ? 2 : b.type === "tendu" ? 1 : 0); for (const j of s.O) { j.cx = j.hx; j.cz = j.hz; j.attend = 0; j.but = null; j.v = T.v; } recevoir(s);
  }
  // Le service : au vainqueur du dernier point, en diagonale, sans attendre.
  function placer(s) {
    const T = s.T; s.ech = 0; s.v = null; s.pr = null; s.plan = null; s.files.length = 0; s.vise = 0; s.cine = 0; s.dernier = null; s.suite = 0; s.R = s.moi; for (const p of [...s.nous, ...s.O]) { p.cx = p.hx; p.cz = p.hz; p.humeur = 0; p.attend = 0; p.but = null; p.v = 5; } if (T.vent) s.vent = s.ventC = (alea(s) < 0.5 ? -1 : 1) * T.vent * (0.55 + 0.6 * alea(s));
    if (T.mode === "bacs" || T.mode === "patron") return phase(s, "charge"); s.serveur = s.sert > 0 && T.duel ? s.moi : s.O[Math.floor(alea(s) * s.O.length)]; if (T.mode !== "filet") { s.serveur.cz = s.serveur.hz * 0.72; } phase(s, "serv");
  }
  function servirA(s) {
    const o = s.serveur, T = s.T, de = o === s.moi ? 0 : 1, c = de ? -1 : 1, f = T.mode === "filet"; s.v = { x: o.x + 0.3 * c, y: 1.05, z: o.z + 0.35 * c }; o.geste = { t: s.tr, type: "lob", haut: 0, c: { x: s.v.x, y: 1.05, z: s.v.z }, d: 0.5 }; o.cx = o.hx; o.cz = o.hz; s.ech = 1; for (const p of s.O) p.v = T.v; for (const p of s.nous) p.v = REG.vr;
    ev(s, "service", s.v.x, 1.05, s.v.z, 0); if (T.mode === "dictee") { s.ech = 0; return dicte(s, o); } if (de) { const D = T.D * (0.75 + 0.4 * alea(s)), [x, z] = f ? [gauss(s) * 0.8, -1.2] : chezVous(s, "degage", D, false); coup(s, 1, f ? "contre" : "lob", x, z, 1); recevoir(s); } else { coup(s, 0, f ? "contre" : "lob", (alea(s) * 2 - 1) * 1.4, f ? 1.2 : 5.4 + 0.5 * alea(s), 1); s.v.service = 1; phase(s, "part"); repondre(s); }
  }

  /* --- La dictée : le Coach renvoie tout ; un coup s'affiche, et parfois un côté --- */
  function dicteA(s, o) {
    if (s.servis >= s.T.sur) return clore(s); const L = ["degage", "smash", "amorti", "tendu"]; let k; do k = s.servis < 3 ? L[s.servis] : L[Math.floor(alea(s) * 4)]; while (s.ordre && k === s.ordre.type); s.servis++; s.ordre = { type: k, cote: s.servis < 5 ? 0 : Math.floor(alea(s) * 3) - 1, fait: 0, t: s.tr };
    const [x, z] = chezVous(s, "degage", s.T.D * (0.4 + 0.5 * alea(s)), false); coup(s, 1, "lob", x, k === "smash" ? Math.max(-5, z) : z, 1); ev(s, "ordre", s.v.x, s.v.y, s.v.z, 0); o.cx = o.hx; o.cz = o.hz; recevoir(s);
  }
  const bonCote = (cote, x) => !cote || x * cote > 0.25;
  function dicter(s, type, x, q) { const o = s.ordre; if (!o || o.fait) return; const t = type === "contre" ? "amorti" : type, bon = q > 0 && o.type === t && bonCote(o.cote, x); o.fait = bon ? 1 : -1; if (bon) valider(s, q === 2 || type === "tendu" ? 1 : 0, q === 2 ? "Parfait !" : "Conforme !", tete(s.R)); else { s.serie = 0; dire(s, !q ? "Frappe molle" : o.type === t ? "L'autre côté !" : NOMS[type] + "…", -1, tete(s.R)); ev(s, "rate", 0, 2, 5); } }
  // Un volant réussi (bac, dictée, frappe tenue) : il vaut sa part de l'objectif, plus la précision et la série.
  function valider(s, beau, mot, p) { const avant = s.reussi; s.pour++; s.serie++; s.stats.points++; s.stats.echange = Math.max(s.stats.echange, s.serie); s.bonus += (REG.pts.base * 0.35 * (beau ? 1.4 : 0.5) + 10 * (s.prec || 0) + REG.pts.serie * 0.45 * Math.min(4, s.serie - 1)) * Math.sqrt(s.mult) * (5 / s.T.but) * 1.25; if (mot) dire(s, mot, beau ? 2 : 1, p); ev(s, "bien", p.x, p.y, p.z, beau); if (s.pour >= s.T.but) s.reussi = true; payer(s, avant); }
  function tenir(s, q, b) { s.pour++; s.serie++; s.stats.points++; s.stats.echange = Math.max(s.stats.echange, s.serie); s.bonus += (q === 2 ? 7 + 3 * b.prec : q ? 4 : b.sauve ? 4 : 0) * Math.sqrt(s.mult) + (b.varie ? 1 : 0); if (s.pour >= s.T.but) s.reussi = true; payer(s, false); }

  /* --- Les machines : bacs à viser, lance-volants à arrêter --- */
  const BACS = [["fond", -1], ["fond", 1], ["milieu", -1], ["milieu", 1], ["court", -1], ["court", 1], ["fond", 0], ["court", 0]];
  function tirerA(s) {
    const T = s.T, r = s.robot; if (s.servis >= T.sur) return clore(s); s.servis++; r.feu = s.tr; s.v = { x: r.x, y: r.y, z: r.z }; let type = "lob", D = T.D * (0.45 + 0.55 * alea(s)), o = {};
    if (T.mode === "bacs") { let i; do i = s.servis < 4 ? s.servis + 1 - 2 * (s.servis > 2 ? 1 : 0) : Math.floor(alea(s) * 8); while (s.bac && i === s.bac.i); const [l, c] = BACS[i], w = T.largeA; s.bac = { i, x: c * (w - 0.75), z: l === "fond" ? HD - 1 : l === "court" ? 1.25 : 3.9, r: l === "court" ? 0.82 : 0.95, t: s.tr }; }
    else { const f = s.pour / T.but, x = alea(s); if (x < 0.14 + 0.2 * f) { type = "tendu"; D *= 0.7; } else if (x < 0.24 + 0.3 * f) { type = "smash"; s.v.y = 2.4; D = 0.5 + 0.5 * alea(s); o = { force: T.pa * 0.85 }; } }
    const [x, z] = chezVous(s, type === "lob" ? "degage" : type, D, false); coup(s, 1, type, x, type === "lob" ? Math.max(-5.4, z) : z, 1, o); ev(s, "tir", s.v.x, s.v.y, s.v.z, type === "smash" ? 2 : type === "tendu" ? 1 : 0); recevoir(s);
  }
  // Votre volant part vers les cibles ; la machine recharge aussitôt : deux volants peuvent être en l'air.
  function envoyer(s) { const b = s.v; b.bac = s.bac; s.files.push(b); s.v = null; s.pr = null; phase(s, "charge"); }
  function suivre(s, dt) {
    for (let i = s.files.length - 1; i >= 0; i--) {
      const b = s.files[i], z0 = b.z, r = s.robot; voler(b, dt, s.vent);
      if (s.T.mode === "patron" && z0 < r.z && b.z >= r.z && Math.abs(b.x - r.x) < 1 && b.y < 2.5 && b.y > 0.05) {
        const d = b.type === "smash" ? (b.sup ? 4 : b.q === 2 ? 2 : 1) : b.type === "tendu" ? 1 : 0; s.files.splice(i, 1); if (!d) continue; const plein = Math.abs(b.x - r.x) < 0.42; r.coup = s.tr; s.pour = Math.min(s.T.but, s.pour + d); s.serie++; s.stats.points++; s.stats.echange = Math.max(s.stats.echange, s.serie); if (b.type === "smash") s.stats.smashs++;
        s.bonus += ((plein ? 6 : 1) + 2 * Math.min(4, s.serie - 1) + (b.sup ? 12 : 0)) * Math.sqrt(s.mult); dire(s, (plein ? "Plein capot ! " : "") + pl(d, "cran", "crans"), 2, { x: r.x, y: 2.9, z: r.z }); ev(s, "touche", b.x, b.y, r.z, b.sup ? 3 : d); if (s.pour >= s.T.but) { s.reussi = true; s.bonus += 34 * s.vies; } payer(s, false); if (s.reussi) clore(s); continue;
      }
      if (b.y <= 0) { s.files.splice(i, 1); ev(s, "sol", b.x, 0, b.z, 0); const c = b.bac; if (!c) continue; const d = Math.hypot(b.x - c.x, b.z - c.z); if (d <= c.r && !b.filet) { valider(s, d < c.r * 0.42 ? 1 : 0, d < c.r * 0.42 ? "Plein centre !" : "Dans le bac", { x: c.x, y: 1, z: c.z }); if (b.type === "smash") s.stats.smashs++; if (/amorti|contre/.test(b.type)) s.stats.amortis++; } else { s.serie = 0; dire(s, b.filet ? "Filet !" : "À côté", -1, { x: b.x, y: 1, z: b.z }); } }
    }
  }

  /* --- Les points --- */
  // Réussir de justesse vaut 1 000 x (1 + niveau / 2) ; la qualité des coups, le multiplicateur et l'écart font le reste, jusqu'à 3 000.
  // Cette somme se gagne point après point (demande du pharmacien, 31 décembre : un score en proportion de ce qu'on fait, sans marche) : chacun verse la part du chemin qu'il fait vers l'objectif, au rythme tenu (PART), le dernier paie le reste. Un niveau manqué garde tout.
  const PART = 0.96;
  // Les primes suivent la justesse, la part des frappes au moins bonnes : gagner en martelant rapporte le minimum. Un plongeon ou une parade levés au bon moment, d'un seul geste, comptent comme justes.
  const justesse = s => borne((s.justes / Math.max(1, s.coups) - 0.45) / 0.45, 0.05, 1);
  const libre = s => s.bonus * REG.ech * (1 + 0.075 * s.T.niv) * (s.T.prime || 1) * justesse(s);
  function bareme(s) { const T = s.T, ec = T.duel ? 350 * justesse(s) * Math.max(0, 1 - s.contre / Math.max(1, T.eux - 1)) : 0, u = s.reussi ? 1 : Math.min(1, s.pour / T.but), x = libre(s) / Math.max(u, 0.05) + ec; return Math.round((s.reussi ? 1 : PART * u) * (1000 + (x < 1250 ? x : 1250 + 750 * (1 - Math.exp((1250 - x) / 750)))) * coef(s.n)); }
  // Le score est une somme : chaque réussite y verse ce que dit le barème, à l'unité ; ce que rend verser est exactement ce qui s'affiche. Tant qu'aucune frappe n'a été levée au doigt, rien ne se verse.
  const score = s => s.sco;
  // Ce que montrent les étoiles pendant la partie : le score, plus la part déjà gagnée de ce que vaudrait l'arrivée au rythme tenu. À l'arrivée, c'est le score ; niveau manqué, le score aussi.
  function enVue(s) {
    if (s.reussi || s.fini || s.ph === "fin") return s.sco; const x = s.vu = Math.min(0.97, Math.max(s.vu || 0, s.pour / s.T.but)), r = Object.create(s); r.reussi = true; r.bonus = s.bonus / Math.max(x, 0.1) + (s.T.mode === "patron" ? 34 * s.vies : 0);
    return s.sco + x * Math.max(0, bareme(r) - s.sco);
  }
  function verser(s) { if (!s.joue) return 0; const g = Math.max(1, bareme(s) - s.sco); s.sco += g; return g; }
  // Le gain s'écrit sous le mot de la réussite ; au dernier point, l'objectif est dit.
  function payer(s, avant) { const g = verser(s); s.gains = (s.gains || 0) + 1; if (s.mot) { s.mot.g = g; s.mot.prime = s.reussi && !avant ? s.T.duel ? ", victoire" : ", objectif atteint" : " points"; } }
  function clore(s) { if (s.ph === "fin") return; phase(s, "fin"); s.v = null; for (const p of s.nous) p.humeur = s.reussi ? 1 : -1; for (const p of s.O) p.humeur = s.reussi ? -1 : 1; ev(s, "clos", 0, 1, -3, s.reussi ? 1 : 0); }
  // Le volant est au sol (ou dans le filet) : à qui le point ?
  function tomber(s) {
    const b = s.v, r = s.pr, T = s.T, n = b.de === 0, gagne = n ? r.dedans : !r.dedans, P0 = REG.pts, p = { x: b.x, y: 1.5, z: b.z }; b.sol = 1; b.y = 0; s.gagnant = gagne ? 1 : -1; s.gain = 0; ev(s, "sol", b.x, 0, b.z, b.type === "smash" ? 1 : 0); s.tenu = false; s.vise = 0;
    if (!T.duel) { s.serie = 0; s.mult = 1; s.arme = false; ev(s, "perdu", b.x, 0, b.z, 0); if (T.mode === "dictee") { s.ordre && (s.ordre.fait = s.ordre.fait || -1); dire(s, "Au sol…", -1, p); } else if (T.mode === "bacs") dire(s, "Au sol…", -1, p); else { s.vies--; dire(s, s.vies ? "Reste " + pl(s.vies, "volant", "volants") : "Plus de volants", -1, p); if (s.vies <= 0) return clore(s); } if (T.mode === "dictee" && s.servis >= T.sur) return clore(s); return phase(s, "res"); }
    let mot; if (gagne) {
      s.pour++; s.serie++; s.stats.points++; let x = P0.base; const t = b.type; if (n) {
        const line = t !== "smash" && Math.min(T.largeA - Math.abs(r.sol.x), HD - Math.abs(r.sol.z)) < 0.26 || T.largeA - Math.abs(r.sol.x) < 0.26; if (t === "smash") { s.stats.smashs++; x += P0.smash; } if (/amorti|contre/.test(t) && !b.service) { s.stats.amortis++; x += P0.amorti; } if (b.feinte) { s.stats.feintes++; x += P0.feinte; } if (line) x += P0.ligne; if (b.sup) x += P0.scelle; x += P0.pile * (b.prec || 0); if (b.varie) x += P0.varie;
        mot = b.sup ? "Scellé !" : b.feinte ? "Feinté !" : t === "smash" ? "Smash gagnant !" : line ? "Sur la ligne !" : { amorti: "Amorti gagnant !", contre: "Contre-amorti !", tendu: "Tendu gagnant !", degage: "Dégagé gagnant !", lob: "Lob gagnant !" }[t];
      } else mot = b.filet ? "Filet, point !" : "Dehors, point !"; x += P0.serie * Math.min(4, s.serie - 1); s.bonus += (x - 10) * Math.pow(s.mult, 0.6) * 5 / T.but; s.gain = x;
    } else { s.contre++; s.serie = 0; s.mult = 1; s.arme = false; mot = n ? (b.filet ? "Filet…" : "Dehors…") : b.type === "smash" ? "Smash encaissé…" : "Au sol…"; }
    s.stats.echange = Math.max(s.stats.echange, s.ech); dire(s, mot, gagne ? 2 : -1, p); s.sert = gagne ? 1 : -1; ev(s, gagne ? "pour" : "perdu", b.x, 0, b.z, b.sup ? 3 : n && b.type === "smash" ? 2 : 1); for (const q of s.nous) q.humeur = gagne ? 1 : -1; for (const q of s.O) q.humeur = gagne ? -1 : 1; if (gagne && n && s.plan && s.plan.o) { const o = s.plan.o; if (s.plan.m > -0.5) o.pl = s.tr; }
    s.dernierPt = issue(s) !== 0; if (issue(s) > 0) s.reussi = true; if (gagne) payer(s, false); phase(s, "res");
  }
  const issue = s => s.T.duel ? (s.pour >= s.T.but ? 1 : s.contre >= s.T.eux ? -1 : 0) : 0, balle = s => s.T.duel ? (s.pour === s.T.but - 1 ? 1 : s.contre === s.T.eux - 1 ? -1 : 0) : 0;
  function bouger(s, p, dt) {
    const go = s.t >= p.attend, but = p.but && go ? p.but : null; if (but) { p.cx = but[0]; p.cz = but[1]; } const dx = go ? p.cx - p.x : 0, dz = go ? p.cz - p.z : 0, d = Math.hypot(dx, dz), v = Math.min(p.v, d * 10), wx = d > 0.01 ? dx / d * v : 0, wz = d > 0.01 ? dz / d * v : 0, ax = wx - p.vx, az = wz - p.vz, n = Math.hypot(ax, az), k = n > 56 * dt ? 56 * dt / n : 1; p.vx += ax * k; p.vz += az * k; if (p.pl && s.tr - p.pl < 0.5) p.vx = p.vz = 0; p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.saut) { const u = (s.t - p.saut.t) / p.saut.d; p.y = u > 0 && u < 1 ? 4 * p.saut.h * u * (1 - u) : 0; if (u >= 1) { p.saut = null; p.sol = s.tr; } } else p.y = 0; if (p.geste && s.tr - p.geste.t > p.geste.d) p.geste = null;
  }
  function unPas(s) {
    if (s.ph === "fiche" || s.fini) return; s.tr += PAS; if (s.gel > 0) { s.gel -= PAS; return; } const T = s.T, dt = PAS * allure(s), tv = T.tv; s.t += dt; s.tp += s.ph === "res" || s.ph === "fin" ? PAS : dt; const m = s.R, v = s.v, r = s.pr;
    // Votre joueur : sans le doigt, il ne fait qu'une petite part du chemin ; bras armé, la fente couvre les derniers centimètres.
    if (s.ph === "vient") {
      const e = ecartS(s), d = loinS(s); if (!s.tenu && !s.gl.x && !s.gl.z && s.appuis < 1) { m.cx = mel(s.org.x, r.S.x, T.auto * 2); m.cz = mel(s.org.z, r.S.z, T.auto * 2); } if (s.tenu && !s.vise && (d < 0.42 || e > -0.2 && d < REG.plonge)) armer(s);
      if (s.vise) { const c = v.t > r.tS ? { x: v.x - REG.main[0], z: v.z - REG.main[1] } : r.S, q = Math.hypot(c.x - m.x, c.z - m.z); if (q < REG.fente) { m.cx = c.x; m.cz = c.z; } m.v = REG.vr; if (r.k === "haut" && !m.saut && e > -0.24 && e < -0.1 && s.tenu && d < REG.fente) { m.saut = { t: s.t, d: 0.5, h: 0.42 }; ev(s, "saut", m.x, 0, m.z); } }
      // L'adversaire lit le bras armé : il glisse vers le côté visé.
      if (s.vise && T.feinte && T.duel && s.O.length) { const o = s.O.length > 1 ? s.O.reduce((a, b) => Math.abs(a.x - s.cible.x) < Math.abs(b.x - s.cible.x) ? a : b) : s.O[0], x = s.cible.x; if (s.tr - s.ancre.t > 0.13 && Math.abs(x - o.hx) > 0.5 && !(s.pench && s.pench.x * x < 0)) { o.cx = borne(x * 0.6, o.hx - 1.1, o.hx + 1.1); o.v = T.suit * 1.6; o.attend = 0; const dv = o.x - (o.px || 0); if (Math.abs(dv) > 0.22 && dv * (x - o.hx) > 0 && s.bougeV > 0.4) { if (!s.pench) ev(s, "pench", o.x, 0, o.z); s.pench = { x: dv < 0 ? -0.9 : 0.9, ax: x, o }; } } else if (!s.pench) o.cx = o.hx; }
      if (s.vise && (s.pasA = (s.pasA || 0) + 1) % 4 === 0) aimanter(s, PAS * 4);
    }
    for (const p of s.nous) bouger(s, p, dt); for (const p of s.O) bouger(s, p, dt); if (s.vent !== s.ventC && v && v.de === 1 && v.t < PAS * 3) { s.vent = s.ventC; s.pr = prevoir(s, v); }
    if (s.files.length) suivre(s, dt * tv); if (s.ph === "fin") { if (s.tp > 0.8) s.fini = true; return; } const o = s.robot; if (o && T.mode === "patron") { const f = 1 + 0.6 * s.pour / T.but; o.x += o.sens * f * 0.8 * dt; if (Math.abs(o.x) > 1.6) o.sens = o.x > 0 ? -1 : 1; } if (v && !v.sol && s.v === v) voler(v, dt * tv, s.vent);
    switch (s.ph) {
      case "pause": if (s.tp > 0.12) engager(s); break;
      case "serv": if (s.tp > REG.serv) servir(s); break;
      case "charge": if (s.reussi && T.mode === "bacs" && !s.files.length && s.servis >= T.sur) clore(s); else if (s.servis >= T.sur) { if (!s.files.length && s.tp > 0.3) clore(s); } else if (s.tp > (T.mode === "patron" ? mel(0.5, 0.25, s.pour / T.but) : 0.4)) tirer(s); break;
      case "vient": if (s.file && v.t >= r.tA) { s.tenu = true; frapper(s); break; } if (s.tenu && s.vise && v.t >= r.tB && aPortee(s) < REG.fente) { frapper(s, true); break; } if (v.y <= 0 || v.t > 7) tomber(s); break;
      case "part": { const p = s.plan; if (p && !p.rate) { if (p.type === "smash" && !p.arme && v.t > p.c.t - 0.34 * tv) { p.arme = 1; p.o.saut = { t: s.t + 0.05, h: 0.45, d: 0.58 }; p.o.arme = s.tr; ev(s, "armeA", p.c.x, p.c.y, p.c.z); } if (T.mode === "survie" && s.reussi) { clore(s); break; } if (v.t >= p.c.t) { frapperA(s); break; } } if (v.y <= 0 || v.t > 7) tomber(s); break; }
      case "res": if (s.tp > REG.res * (s.dernierPt ? 1.5 : 1)) { if (s.dernierPt) clore(s), s.tp = 0.5; else if (T.mode === "dictee" && s.servis >= T.sur) clore(s); else engager(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "pause"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { TIRAGES, libre, creer, pas, unPas, lancer, tour, score, enVue, poser, glisser, lever, armer, genre, coupPret, prise, qualite, ecartS, loinS, allure, prevoir, porter, balle, bonCote, REG, DUR, NIVEAUX, JOUEURS, HW, HWD, HD };

  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra : hauteur HC, recul ZC, place X, penchée (SI, CO) ; F, sa focale ; CY, le milieu de l'image. REF, fixe et droite, sert à peindre les lieux ; en jeu, elle bouge.
  const REF = { F: 575, SI: 0, CO: 1, HC: 7.4, ZC: -17, X: 0, CY: 120 }, Y1 = 272, HF = 350, ZMUR = 9.6, SOL = { r: 52 }, XS = 7, ZB = -10, ZT = 12;   // Y1 : pied du mur peint ; HF : hauteur du fond ; ZMUR : où il se dresse en jeu ; SOL.r : pixels par mètre du sol peint ; XS, ZB, ZT : ses bords
  let CAM = REF; const proj = (x, y, z) => { const dz = z - CAM.ZC, dy = y - CAM.HC, k = CAM.F / Math.max(0.4, dz * CAM.CO - dy * CAM.SI); return [180 + (x - CAM.X) * k, CAM.CY - (dz * CAM.SI + dy * CAM.CO) * k, k]; };
  const sous = (c, f) => { const a = CAM; CAM = c; try { return f(); } finally { CAM = a; } };
  // Un cadrage se dit en termes d'écran : au sol, à la profondeur z, l'échelle k (pixels par mètre) et la hauteur y ; si, la pente ; F, la focale ; x, le milieu.
  function objectif(c, to) { const CO = Math.sqrt(1 - c.si * c.si), p = c.F / c.k, w = (320 - c.y) / c.k; to.F = c.F; to.SI = c.si; to.CO = CO; to.ZC = c.z - (p * CO + w * c.si); to.HC = p * c.si - w * CO; to.X = c.x; to.CY = 320; return to; }
  // Des points à garder à l'écran quoi qu'il arrive : la caméra recule s'ils ne tiennent pas ensemble, puis glisse dans son plan.
  function tenir2(to, Q, m) {
    for (let t = 0; t < 7; t++) {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9, km = 0; sous(to, () => { for (const [x, y, z, r] of Q) { const p = proj(x, y, z), e = r || 0; a = Math.min(a, p[0] - e); b = Math.max(b, p[0] + e); c = Math.min(c, p[1] - e); d = Math.max(d, p[1] + e); km += p[2] / Q.length; } });
      const gros = Math.max((b - a) / (m[1] - m[0]), (d - c) / (m[3] - m[2])); if (gros > 1.002) { const r = (gros - 1) * to.F / km * 1.04; to.ZC -= r * to.CO; to.HC += r * to.SI; continue; }
      let dx = 0, dy = 0; if (a < m[0]) dx = a - m[0]; else if (b > m[1]) dx = b - m[1]; if (c < m[2]) dy = m[2] - c; else if (d > m[3]) dy = m[3] - d; if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) return; to.X += dx / km; to.HC += dy / km * to.CO; to.ZC += dy / km * to.SI;
    }
  }
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tracer = (g, L) => { g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.closePath(); };
  const plan = (g, L, coul) => { tracer(g, L); g.fillStyle = coul; g.fill(); };
  const deg = (g, x0, y0, x1, y1, L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
  const halo = (g, x, y, r, coul, a, ry) => { g.save(); g.translate(x, y); if (ry) g.scale(1, ry); const d = g.createRadialGradient(0, 0, 0, 0, 0, r); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(0.4, "rgba(" + coul + "," + a * 0.36 + ")"); d.addColorStop(1, "rgba(" + coul + ",0)"); g.fillStyle = d; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  const rect = (g, x, y, l, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, l, h, r); g.fill(); };
  // Les lieux. sol, tapis, lignes : couleurs ; teinte : celle des ombres ; ombre : longueur portée par mètre de hauteur (x, z) ; brille : reflet du sol ; grain : ce que le sol soulève ; lum : la lumière.
  const LIEUX = {
    gymnase: { teinte: "38,7,90", sol: ["#B27A40", "#E3B071"], tapis: ["#2C7A5E", "#49A883"], lignes: "#FFFBF2", ombre: [0.55, -0.3], brille: 0.18, grain: "255,236,200", lum: "255,214,140" },
    reserve: { teinte: "20,16,60", sol: ["#6E7488", "#A6ABBB"], tapis: ["#3C5C94", "#6A90CE"], lignes: "#FFFBF2", ombre: [0.1, -0.14], brille: 0.14, grain: "225,228,240", lum: "255,232,180" },
    toit: { teinte: "70,14,60", sol: ["#7D4A58", "#C98362"], tapis: ["#8C4A66", "#D0777A"], lignes: "#FFF0D0", ombre: [-0.35, -1.2], brille: 0, grain: "255,205,160", lum: "255,180,100" },
    zac: { teinte: "30,60,110", sol: ["#A9C6DC", "#E2F0FA"], tapis: ["#5E97C6", "#8DC0E6"], lignes: "#FFFFFF", ombre: [0.08, -0.14], brille: 0.36, grain: "255,255,255", lum: "225,245,255" },
    amphi: { teinte: "8,0,40", sol: ["#1B1040", "#38246E"], tapis: ["#4B2FA6", "#7459D2"], lignes: "#FFFFFF", ombre: [0, -0.6], brille: 0.24, grain: "215,215,255", lum: "190,205,255" },
    nuit: { teinte: "0,0,14", sol: ["#05021C", "#0D0638"], tapis: ["#0E0740", "#22106C"], lignes: "#4CF3E0", ombre: [0, -0.15], brille: 0.4, grain: "120,255,235", lum: "150,90,255", neon: 1 },
    serre: { teinte: "40,30,60", sol: ["#B4694A", "#DE9A72"], tapis: ["#4E8F58", "#85C27C"], lignes: "#FFFFFF", ombre: [-0.6, -0.35], brille: 0.06, grain: "250,235,190", lum: "255,250,205" },
    arene: { teinte: "8,0,40", sol: ["#150A44", "#33207F"], tapis: ["#A92B3E", "#E05A50"], lignes: "#FFFFFF", ombre: [0.3, -0.25], brille: 0.32, grain: "255,236,190", lum: "255,240,205" },
    hangar: { teinte: "6,6,20", sol: ["#2E3240", "#5B6072"], tapis: ["#4A4F63", "#7F869E"], lignes: "#FFD84A", ombre: [0, -0.5], brille: 0.18, grain: "230,232,245", lum: "255,150,110" },
    ville: { teinte: "6,8,40", sol: ["#1A2350", "#34407A"], tapis: ["#234A7C", "#4580BA"], lignes: "#FFE9A8", ombre: [-0.5, -0.5], brille: 0.14, grain: "200,210,250", lum: "200,215,255" },
  };
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"];
  // Un spectateur, petit et rond ; sombre : silhouette de nuit.
  let FOULE = null; function badaud(g, x, y, e, h, sombre) {
    if (FOULE && !g._fixe) g = FOULE;
    const t = TENUES[Math.floor(h() * TENUES.length)], p = PEAUX[Math.floor(h() * PEAUX.length)], coif = h();
    g.fillStyle = sombre ? "rgba(30,14,92,.95)" : t; g.beginPath(); g.roundRect(x - e * 0.5, y - e * 0.1, e, e * 1.2, [e * 0.42, e * 0.42, 0, 0]); g.fill();
    if (!sombre) { g.fillStyle = "rgba(20,4,70,.25)"; g.fillRect(x + e * 0.12, y, e * 0.38, e * 1.1); }
    g.fillStyle = sombre ? "rgba(52,30,130,.95)" : p; g.beginPath(); g.arc(x, y - e * 0.42, e * 0.36, 0, 6.3); g.fill();
    g.fillStyle = sombre ? "rgba(74,48,160,.95)" : coif < 0.4 ? "#A8E3F2" : coif < 0.7 ? "#3A2316" : "#8C5A2C"; g.beginPath(); g.arc(x, y - e * 0.52, e * 0.38, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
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
    },
    // L'amphi : gradins de fauteuils dans l'ombre, le grand écran où s'affiche l'ordonnance (peint à part, il change).
    amphi(g, h) {
      salle(g, ["#0E0730", "#1E1150", "#2C1B69"], ["#2A1A64", "#110A38"], ["#080420", "#160C40"], 7.8, 9.8); rect(g, 74, 84, 212, 118, 6, "#05021A");
      for (const s of [-1, 1]) for (let r = 0; r < 5; r++) { const X = 4.3 + r * 0.9, Y0 = 0.25 + r * 0.62; plan(g, [[s * X, 0, 10.6], [s * X, 0, -3], [s * X, Y0, -3], [s * X, Y0, 10.6]], deg(g, 0, 270, 0, 430, ["#2A1A64", "#3E2A86"])); for (let z = 10; z > -2; z -= 1.15) { const p = proj(s * (X + 0.4), Y0 + 0.75, z), e = p[2] * 0.55; if (p[0] < -14 || p[0] > W + 14) continue; if (h() < 0.62) badaud(g, p[0], p[1], e, h, r > 1 || h() < 0.5); else rect(g, p[0] - e * 0.55, p[1] - e * 0.3, e * 1.1, e * 1.4, [e * 0.3, e * 0.3, 0, 0], "#7A2F55"); } }
    },
    // La salle de lumière noire : murs éclaboussés de peinture fluorescente, tubes violets.
    nuit(g, h, logo) {
      salle(g, ["#05021C", "#0C0536", "#150A52"], ["#1A0C5E", "#07032A"], ["#02010E", "#0A0430"]); const T = ["#4CF3E0", "#FF5FD0", "#B9FF4A", "#FF9A3C", "#7C8CFF"];
      for (let i = 0; i < 34; i++) { const x = 20 + h() * 320, y = 92 + h() * 168, r = 2 + h() * 9, c = T[Math.floor(h() * 5)]; g.globalAlpha = 0.35 + h() * 0.4; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); for (let j = 0; j < 9; j++) { const a = h() * 6.3, d = r * (1.2 + h() * 1.6); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.16, 0, 6.3); g.fill(); } if (h() < 0.5) g.fillRect(x - 1, y, 2, r * 2 + h() * 16); } g.globalAlpha = 1;
      for (const s of [-1, 1]) for (const y of [2.6, 6.4]) { const a = proj(s * 7.3, y, 10.6), b = proj(s * 7.3, y, 1); g.save(); g.shadowColor = "#A45CFF"; g.shadowBlur = 26; g.strokeStyle = "#D8B8FF"; g.lineWidth = 3.4; g.lineCap = "round"; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } g.restore(); }
      halo(g, 180, 150, 90, "124,140,255", 0.5); ecusson(g, logo, 180, 150, 26, "#4CF3E0");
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
    },
    // La salle propre : plafond filtrant lumineux, vitrage du couloir, passe-plat.
    zac(g, h, logo) {
      salle(g, ["#D5E6F3", "#EEF6FC", "#C6DAEA"], ["#DDEBF6", "#A9C3D8"], ["#8FB2CC", "#CFE3F2"]);
      for (let z = -3; z < 11; z += 2.8) for (let x = -6.6; x < 6; x += 2.7) { plan(g, [[x, 9.55, z], [x + 2.3, 9.55, z], [x + 2.3, 9.55, z + 2.3], [x, 9.55, z + 2.3]], "#FFFFFF"); plan(g, [[x + 0.2, 9.55, z + 0.2], [x + 2.1, 9.55, z + 0.2], [x + 2.1, 9.55, z + 2.1], [x + 0.2, 9.55, z + 2.1]], "#E3F5FF"); } halo(g, 180, 62, 210, "255,255,255", 0.8, 0.3);
      const a = proj(-6.2, 6, 11), b = proj(-1.2, 2.4, 11); rect(g, a[0] - 3, a[1] - 3, b[0] - a[0] + 6, b[1] - a[1] + 6, 5, "#8FA9BE"); g.fillStyle = deg(g, a[0], a[1], b[0], b[1], ["#6C93B4", "#9CC2DE", "#5F86A8"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g._fixe = 1; for (let i = 0; i < 4; i++) badaud(g, a[0] + 15 + i * 24, b[1] - 20 - (i % 2) * 5, 15, h); g._fixe = 0; g.fillStyle = "rgba(255,255,255,.24)"; g.beginPath(); g.moveTo(a[0] + 20, a[1]); g.lineTo(a[0] + 44, a[1]); g.lineTo(a[0] + 14, b[1]); g.lineTo(a[0], b[1]); g.lineTo(a[0], a[1] + 36); g.fill();
      const c = proj(1.4, 5, 11), d = proj(4, 0, 11); rect(g, c[0], c[1], d[0] - c[0], d[1] - c[1], 3, "#B4CBDD"); rect(g, c[0] + 3, c[1] + 3, d[0] - c[0] - 6, d[1] - c[1] - 3, 2, "#F3F9FD"); rect(g, c[0] + 12, c[1] + 12, d[0] - c[0] - 24, 26, 4, "#8DB4D2"); g.fillStyle = G; g.beginPath(); g.arc(d[0] - 9, c[1] + 54, 3, 0, 6.3); g.fill(); const e = proj(5, 4.2, 11); rect(g, e[0] - 4, e[1], 42, 40, 3, "#9FB9CD"); rect(g, e[0], e[1] + 4, 34, 32, 2, "#DDEBF5"); texte(g, "ISO 5", e[0] + 17, e[1] + 20, 9, "#2F6FA8"); ecusson(g, logo, 180, 150, 16, "#5FA8DC");
      g.fillStyle = "rgba(90,125,155,.5)"; g.fillRect(proj(-7.4, 0, 11)[0], proj(0, 0.22, 11)[1], proj(7.4, 0, 11)[0] - proj(-7.4, 0, 11)[0], 4);
    },
    // La finale : tribunes pleines dans la pénombre, bandeau lumineux, projecteurs.
    arene(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 280, ["#070322", "#160B48", "#2A1870"]); g.fillRect(0, 0, W, 300);
      for (let r = 9; r >= 0; r--) { const y = 236 - r * 15, e = 11.5 - r * 0.62; g.fillStyle = r % 2 ? "#1D1056" : "#23145F"; g.fillRect(0, y - 4, W, 20); for (let x = (r % 2) * e * 0.6; x < W + 6; x += e * 1.24) badaud(g, x + (h() - 0.5) * 3, y, e * 0.92, h, h() < 0.42 + r * 0.05); g.fillStyle = "rgba(8,3,34," + (0.12 + r * 0.055) + ")"; g.fillRect(0, y - 12, W, 28); }
      for (let i = 0; i < 26; i++) { const x = h() * W, y = 90 + h() * 140; halo(g, x, y, 5, "255,250,230", 0.7); }
      g.fillStyle = "#0A0430"; g.fillRect(0, 246, W, 28); const M = ["PHARMACOTECHNIE", "LA FINALE", "LOT CONFORME"], T = [Y, "#FF8A6A", "#8FE0FF"]; for (let i = 0; i < 3; i++) { rect(g, 5 + i * 119, 250, 112, 20, 3, "rgba(255,255,255,.08)"); g.save(); g.shadowColor = T[i]; g.shadowBlur = 14; texte(g, M[i], 61 + i * 119, 260.5, 10, T[i]); g.restore(); }
      g.strokeStyle = "#0A0430"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 60); g.lineTo(W, 60); g.stroke(); for (const x of [36, 108, 252, 324]) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, x, 60, 180 + (x - 180) * 0.4, 460, ["rgba(255,240,205,.3)", "rgba(255,240,205,.05)", "rgba(255,240,205,0)"]); g.beginPath(); g.moveTo(x - 5, 62); g.lineTo(x + 5, 62); g.lineTo(180 + (x - 180) * 0.5 + 76, 470); g.lineTo(180 + (x - 180) * 0.5 - 76, 470); g.fill(); g.restore(); rect(g, x - 11, 51, 22, 12, 3, "#05021A"); halo(g, x, 62, 24, "255,246,215", 0.95); g.fillStyle = "#FFFBEA"; g.beginPath(); g.ellipse(x, 62, 7, 3, 0, 0, 6.3); g.fill(); } if (FOULE) { FOULE.save(); FOULE.globalCompositeOperation = "destination-out"; FOULE.beginPath(); FOULE.arc(180, 112, 24, 0, 6.3); FOULE.fill(); FOULE.restore(); } ecusson(g, logo, 180, 112, 21);
    },
    // Le hangar du lance-volants : tôle, grande porte ouverte sur la nuit, bandes de danger.
    hangar(g, h, logo) {
      salle(g, ["#171A28", "#2C3145", "#434960"], ["#3B4158", "#14172A"], ["#0A0C18", "#1C2033"], 7.8, 9.8); for (let i = 0; i < 40; i++) { const x = 34 + i * 7.4; g.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.14)"; g.fillRect(x, 84, 3.6, 188); }
      const a = proj(-4.3, 6.6, 11), b = proj(4.3, 0, 11); rect(g, a[0] - 5, a[1] - 5, b[0] - a[0] + 10, b[1] - a[1] + 5, 3, "#0A0C18"); g.fillStyle = deg(g, 0, a[1], 0, b[1], ["#0B1440", "#2A3F86", "#7C93CC"]); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); halo(g, 222, a[1] + 26, 60, "215,228,255", 0.8); g.fillStyle = "#F2F6FF"; g.beginPath(); g.arc(222, a[1] + 26, 9, 0, 6.3); g.fill(); g.save(); g.beginPath(); g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.clip(); immeubles(g, h, b[1], [[52, "#131B48", ["#FFD98A", 0.3], 22]]); g.restore();
      for (const s of [-1, 1]) { const x = s < 0 ? a[0] : b[0] - 40; g.fillStyle = deg(g, x, 0, x + 40, 0, ["#5B6380", "#7F88A6", "#4A5170"]); g.fillRect(x, a[1], 40, b[1] - a[1]); g.fillStyle = "rgba(0,0,0,.22)"; for (let i = 1; i < 6; i++) g.fillRect(x, a[1] + i * 22, 40, 2); } g.fillStyle = "#14172A"; g.fillRect(a[0], a[1] - 5, b[0] - a[0], 7); for (let x = a[0]; x < b[0] - 6; x += 16) { g.fillStyle = "#FFD84A"; g.beginPath(); g.moveTo(x, a[1] + 2); g.lineTo(x + 8, a[1] - 5); g.lineTo(x + 16, a[1] - 5); g.lineTo(x + 8, a[1] + 2); g.fill(); }
      for (const s of [-1, 1]) for (const z of [9, 5.5, 2]) { flanc(g, s, 7.1, z - 1.6, z, 0, 2.4, "#6B3A2A"); flanc(g, s, 7.1, z - 1.5, z - 0.1, 0.1, 2.3, "#8A5136"); flanc(g, s, 7.1, z - 1.1, z - 0.5, 0.9, 1.6, "rgba(255,255,255,.55)"); } ecusson(g, logo, 180, 108, 14);
    },
  };
  /* --- Le lieu, peint une fois : le fond, le public à part (il se lève quand vous marquez), le sol vu à la verticale --- */
  // La matière du sol, vue de haut : peinte une fois, puis couchée en perspective à chaque image, bande par bande. Les lignes sont tracées en direct.
  function matiere(g, L, h, nom, logo) {
    const R0 = SOL.r, wt = 2 * XS * R0, ht = (ZT - ZB) * R0, X = x => (x + XS) * R0, Zv = z => (ZT - z) * R0, m = 0.62, pave = (a, b, c, d, k) => { g.fillStyle = k; g.fillRect(X(a), Zv(d), (b - a) * R0, (d - c) * R0); };
    g.fillStyle = deg(g, 0, 0, 0, ht, L.sol); g.fillRect(0, 0, wt, ht);
    if (/gymnase|arene/.test(nom)) for (let i = 0; i < 2 * XS / 0.36; i++) for (let z = ZB; z < ZT; z += 2.4) { const x = -XS + i * 0.36, zz = z + (i % 3) * 0.8; pave(x, x + 0.36, zz, zz + 2.4, h() < 0.5 ? "rgba(60,20,10," + 0.13 * h() + ")" : "rgba(255,255,255," + 0.1 * h() + ")"); pave(x, x + 0.02, zz, zz + 2.4, "rgba(50,15,0,.16)"); }
    else if (/serre|zac/.test(nom)) { const c = nom === "zac" ? "rgba(110,155,190,.4)" : "rgba(110,45,30,.42)"; for (let x = -XS; x < XS; x += 1) pave(x, x + 0.035, ZB, ZT, c); for (let z = ZB; z < ZT; z += 1) pave(-XS, XS, z, z + 0.035, c); }
    else if (L.neon) { for (let x = -XS; x < XS; x += 0.75) pave(x, x + 0.03, ZB, ZT, "rgba(150,90,255,.3)"); for (let z = ZB; z < ZT; z += 0.75) pave(-XS, XS, z, z + 0.03, "rgba(150,90,255,.3)"); }
    else for (let i = 0; i < 3200; i++) { g.fillStyle = h() < 0.5 ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.1)"; g.fillRect(h() * wt, h() * ht, 2.6, 1.9); }
    if (nom === "hangar") for (const s of [-1, 1]) for (let z = -9; z < 11; z += 0.8) { g.fillStyle = "#FFD84A"; g.beginPath(); g.moveTo(X(s * 4.3 - 0.16), Zv(z)); g.lineTo(X(s * 4.3 + 0.16), Zv(z + 0.24)); g.lineTo(X(s * 4.3 + 0.16), Zv(z + 0.6)); g.lineTo(X(s * 4.3 - 0.16), Zv(z + 0.36)); g.fill(); }
    // Le tapis : son ombre, son dégradé, ses lés, ses gommes, le logo au centre de chaque camp.
    pave(-HWD - m - 0.1, HWD + m + 0.16, -HD - m - 0.16, HD + m, "rgba(10,2,40,.34)"); g.fillStyle = deg(g, 0, Zv(HD + m), 0, Zv(-HD - m), L.tapis); g.fillRect(X(-HWD - m), Zv(HD + m), 2 * (HWD + m) * R0, 2 * (HD + m) * R0); for (let i = 0, z = -HD - m; z < HD + m; z += 1.83, i++) if (i % 2) pave(-HWD - m, HWD + m, z, Math.min(HD + m, z + 1.83), "rgba(255,255,255,.055)");
    for (let i = 0; i < 1500; i++) { g.fillStyle = h() < 0.5 ? "rgba(10,2,40,.08)" : "rgba(255,255,255,.07)"; g.fillRect(X((h() - 0.5) * 2 * (HWD + m)), Zv((h() - 0.5) * 2 * (HD + m)), 3, 2); } g.lineCap = "round"; for (let i = 0; i < 46; i++) { const x = X((h() - 0.5) * 4.6), y = Zv((h() - 0.5) * 12), a = h() * 6.3, l = 10 + h() * 26; g.strokeStyle = "rgba(20,4,50,.1)"; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.8, y + Math.sin(a + 0.5) * l * 1.8); g.stroke(); }
    if (logo && logo.complete && logo.naturalWidth) for (const z of [-4.2, 4.2]) { g.globalAlpha = L.neon ? 0.4 : 0.24; g.drawImage(logo, X(-1.1), Zv(z + 1.1), 2.2 * R0, 2.2 * R0); g.globalAlpha = 1; }
    // Ce que la lumière du lieu pose au sol.
    const poly = (Q, c) => { g.beginPath(); for (const [x, z] of Q) g.lineTo(X(x), Zv(z)); g.closePath(); g.fillStyle = c; g.fill(); }, rond = (x, z, r, c, a) => halo(g, X(x), Zv(z), r * R0, c, a); g.save(); g.globalCompositeOperation = "lighter";
    if (nom === "gymnase") for (let i = 0; i < 4; i++) { const x = -5 + i * 2.6; poly([[x, 7], [x + 1.4, 7], [x + 3.7, -6], [x + 2.1, -6]], deg(g, 0, Zv(7), 0, Zv(-6), ["rgba(255,205,120,0)", "rgba(255,205,120,.26)", "rgba(255,190,110,.18)", "rgba(255,190,110,0)"])); }
    if (nom === "reserve") for (const z of [6, 0, -6]) rond(0, z, 4.4, "255,232,180", 0.34); if (nom === "zac") for (const z of [7, 2.4, -2.4, -7]) for (const x of [-2.4, 2.4]) rond(x, z, 2.6, "255,255,255", 0.34); if (nom === "arene") for (const [x, z] of [[-2, 4], [2, 4], [0, -4.4]]) rond(x, z, 4.2, "255,240,205", 0.3);
    if (nom === "amphi") poly([[-2.6, 9], [2.6, 9], [4.4, -9], [-4.4, -9]], deg(g, 0, Zv(9), 0, Zv(-9), ["rgba(185,205,255,.4)", "rgba(185,205,255,.06)"])); if (nom === "nuit") for (const [x, z, c] of [[-3, 5, "255,79,200"], [3, 3, "76,243,224"], [-3, -3, "123,92,255"], [3, -6, "255,79,200"]]) rond(x, z, 3.8, c, 0.3);
    if (nom === "serre") for (let i = 0; i < 60; i++) rond((h() - 0.5) * 11, -8 + h() * 18, 0.4 + h() * 0.8, "255,252,205", 0.12 + h() * 0.16); if (nom === "hangar") poly([[-3, 10], [3, 10], [4.6, -7], [-4.6, -7]], deg(g, 0, Zv(10), 0, Zv(-7), ["rgba(170,195,255,.42)", "rgba(170,195,255,0)"]));
    if (/toit|ville/.test(nom)) poly(nom === "toit" ? [[-XS, ZT], [-XS, 0], [3, ZB], [1, ZT]] : [[XS, ZT], [XS, 0], [-3, ZB], [-1, ZT]], deg(g, nom === "toit" ? 0 : wt, 0, wt / 2, ht * 0.8, nom === "toit" ? ["rgba(255,190,110,.4)", "rgba(255,160,90,.12)", "rgba(255,140,80,0)"] : ["rgba(200,215,255,.28)", "rgba(200,215,255,.08)", "rgba(200,215,255,0)"])); g.restore();
  }
  const PEINTS = {}; function peindre(nom, ech, petit) {
    const K = petit ? 1.3 : borne((ech || 2) * 1.25, 1.4, 3), cle = nom + (petit ? "p" : ""), police = !document.fonts || document.fonts.check("800 12px 'Bricolage Grotesque'"), im = marque(), D = PEINTS[cle]; if (D && Math.abs(D.K - K) < 0.01 && (D.police || !police) && (D.logo || !im.pret)) return D;
    const M = Object.keys(PEINTS).filter(k => /p$/.test(k) === !!petit && k !== cle); if (M.length > (petit ? 1 : 0)) delete PEINTS[M[0]];   // un seul grand décor en mémoire, deux petits pour les règles
    const L = LIEUX[nom], a = toile(W * K, HF * K), b = toile(W * K, HF * K), c = toile(2 * XS * SOL.r / (petit ? 2 : 1), (ZT - ZB) * SOL.r / (petit ? 2 : 1)), g = a.getContext("2d"), f = b.getContext("2d"), h = hasard(nom.length * 97 + 5), lo = im.pret ? im.im : null; g.scale(K, K); f.scale(K, K); f.translate(0, 0);
    FOULE = f; sous(REF, () => { DECORS[nom](g, h, lo); }); FOULE = null; g.clearRect(0, Y1, W, HF); f.clearRect(0, Y1 + 1, W, HF); g.fillStyle = deg(g, 0, Y1 - 22, 0, Y1, ["rgba(10,2,40,0)", "rgba(10,2,40,.3)"]); g.fillRect(0, Y1 - 22, W, 22);
    const m = c.getContext("2d"); if (petit) m.scale(0.5, 0.5); matiere(m, L, h, nom, lo); return PEINTS[cle] = { fond: a, foule: b, sol: c, K, police, logo: im.pret, r: SOL.r / (petit ? 2 : 1) };
  }
  // Un décor gardé en mémoire peut revenir vide (mémoire des canevas purgée par le navigateur) : un pixel témoin le dit.
  let TEMOIN = null; function perdu(c, x, y) { if (!TEMOIN) TEMOIN = toile(1, 1).getContext("2d", { willReadFrequently: true }); TEMOIN.clearRect(0, 0, 1, 1); TEMOIN.drawImage(c, x, y, 1, 1, 0, 0, 1, 1); return TEMOIN.getImageData(0, 0, 1, 1).data[3] < 10; }
  // Le volant : un bouchon au logo, coiffé de seize plumes. Dessiné une fois, bouchon vers la droite, puis tourné.
  function spriteVolant(logo) {
    const c = toile(192, 128), g = c.getContext("2d"); g.translate(136, 64); g.lineJoin = g.lineCap = "round";
    for (let i = 0; i < 9; i++) { const a = (i - 4) / 4, y1 = a * 52, x1 = -118 + Math.abs(a) * 8; g.beginPath(); g.moveTo(-6, a * 21); g.lineTo(x1 + 14, y1 - 9); g.quadraticCurveTo(x1 - 10, y1, x1 + 14, y1 + 9); g.closePath(); g.fillStyle = i % 2 ? "#FFFFFF" : "#E6E3F6"; g.fill(); g.strokeStyle = N; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = "rgba(38,7,109,.35)"; g.lineWidth = 2; g.beginPath(); g.moveTo(-8, a * 20); g.lineTo(x1 + 8, y1); g.stroke(); }
    g.strokeStyle = O; g.lineWidth = 5; for (const x of [-42, -66]) { g.beginPath(); const l = 21 + (-x) * 0.27; g.moveTo(x, -l); g.quadraticCurveTo(x - 6, 0, x, l); g.stroke(); }
    g.beginPath(); g.arc(8, 0, 30, -1.75, 1.75); g.lineTo(-10, 26); g.lineTo(-10, -26); g.closePath(); g.fillStyle = "#FFF6E4"; g.fill(); g.save(); g.clip(); if (logo) g.drawImage(logo, -18, -26, 52, 52); else { g.fillStyle = V; g.fillRect(-12, -40, 12, 80); } g.fillStyle = deg(g, 0, -30, 0, 30, ["rgba(255,255,255,.5)", "rgba(255,255,255,0)", "rgba(38,7,109,.35)"]); g.fillRect(-14, -34, 60, 68); g.restore(); g.fillStyle = O; g.fillRect(-15, -26, 8, 52); g.beginPath(); g.arc(8, 0, 30, -1.75, 1.75); g.lineTo(-14, 26); g.lineTo(-14, -26); g.closePath(); g.strokeStyle = N; g.lineWidth = 5; g.stroke(); return c;
  }
  let MARQUE = null; const marque = () => { if (!MARQUE) { MARQUE = { im: new Image(), pret: false, vol: spriteVolant(null) }; MARQUE.im.onload = () => { MARQUE.pret = true; MARQUE.vol = spriteVolant(MARQUE.im); }; MARQUE.im.src = ICI + "../../img/menu-pharmacogames.webp"; } return MARQUE; };
  /* --- Les corps : un squelette en trois dimensions, projeté --- */
  // Une pose : hauteur du bassin, buste penché de côté et en avant, torsion ; main gauche, main droite, pied gauche, pied droit (droite, haut, avant) ; direction
  // de la raquette (droite, haut, avant) ; tamis de face (1) ou de profil (0).
  const POSES = {
    pret: [0.78, 0, 0.22, 0, -0.34, 1.02, 0.38, 0.3, 1.0, 0.44, -0.3, 0, 0.1, 0.3, 0, -0.04, -0.15, 0.8, 0.56, 0.55],
    armeH: [0.8, -0.04, -0.02, 0.62, -0.32, 1.78, 0.34, 0.52, 1.56, -0.12, -0.16, 0, 0.26, 0.24, 0, -0.3, -0.12, 0.86, -0.5, 0.5],
    appelH: [0.66, 0, 0.08, 0.5, -0.34, 1.35, 0.36, 0.5, 1.16, -0.16, -0.16, 0, 0.26, 0.24, 0, -0.3, -0.1, 0.9, -0.4, 0.4],
    sautH: [0.98, -0.06, -0.1, 0.72, -0.42, 1.74, 0.4, 0.54, 1.66, -0.2, -0.22, 0.14, 0.26, 0.28, 0.32, -0.3, 0.4, 0.78, -0.48, 0.55],
    fouetH: [0.96, -0.05, 0.12, -0.2, -0.46, 1.2, 0.02, 0.18, 1.94, 0.22, -0.16, 0.16, -0.16, 0.2, 0.16, 0.22, 0.02, 0.96, 0.28, 1],
    suiteH: [0.86, -0.02, 0.4, -0.85, -0.42, 1.04, -0.2, -0.16, 0.98, 0.5, -0.2, 0, -0.2, 0.24, 0, 0.36, -0.5, -0.7, 0.5, 0.25],
    armeM: [0.74, 0.03, 0.16, 0.6, -0.36, 1.1, 0.34, 0.56, 1.16, 0.02, -0.28, 0, 0.12, 0.34, 0, -0.06, 0.5, 0.55, -0.67, 0.45],
    fouetM: [0.74, 0.04, 0.24, -0.1, -0.42, 1.0, 0.1, 0.46, 1.2, 0.46, -0.28, 0, 0.02, 0.32, 0, 0.2, 0.18, 0.4, 0.9, 1],
    suiteM: [0.78, 0, 0.26, -0.6, -0.4, 1.0, 0, -0.1, 1.36, 0.46, -0.26, 0, 0, 0.3, 0, 0.16, -0.85, 0.4, 0.3, 0.3],
    armeB: [0.62, 0.06, 0.24, 0.5, -0.44, 1.0, 0.22, 0.56, 0.84, 0.14, -0.34, 0, 0.02, 0.36, 0, 0.12, 0.66, -0.2, -0.72, 0.5],
    fouetB: [0.56, 0.08, 0.32, 0, -0.5, 1.02, 0, 0.42, 0.72, 0.52, -0.36, 0, -0.2, 0.34, 0, 0.42, 0.14, -0.42, 0.9, 1],
    suiteB: [0.7, 0, 0.12, -0.4, -0.44, 1.06, 0, -0.04, 1.62, 0.42, -0.3, 0, -0.14, 0.3, 0, 0.3, -0.45, 0.85, 0.1, 0.35],
    fente: [0.54, 0.04, 0.34, 0.1, -0.52, 1.1, -0.3, 0.26, 1.02, 0.72, -0.24, 0, -0.62, 0.22, 0, 0.62, 0.08, 0.3, 0.95, 0.9],
    plonge: [0.86, 0, 0.1, 0, -0.3, 1.3, 0.1, 0.16, 1.96, 0.14, -0.14, 0, -0.1, 0.16, 0.12, -0.24, 0, 1, 0.1, 0.9],
    joie: [0.9, 0, 0, 0, -0.42, 1.94, 0.02, 0.36, 1.9, 0.04, -0.22, 0, 0, 0.22, 0, 0, 0.15, 0.98, 0.05, 1], triste: [0.8, 0, 0.34, 0, -0.26, 0.7, 0.2, 0.3, 0.7, 0.2, -0.18, 0, 0, 0.18, 0, 0, 0.15, -0.8, 0.5, 0.4],
    sert: [0.86, 0, 0.08, 0.2, -0.1, 1.12, 0.5, 0.42, 0.9, 0.1, -0.14, 0, 0.24, 0.2, 0, -0.16, 0.3, -0.75, 0.1, 0.8],
  };
  // La raquette : manche, tige, cadre et tamis ; elle se raccourcit quand elle pointe vers vous, le tamis s'ouvre et se ferme avec l'avant-bras.
  function raquette(g, a, c, k, face, o) {
    const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 0.01, ux = dx / l, uy = dy / l, e = k * 1.12, rl = Math.max(0.1 * e, Math.min(0.165 * e, 0.165 * e * (l / (RAQ * k)) + 0.03 * e)), rc = 0.135 * e * Math.max(0.2, Math.abs(face)), x1 = c[0] - ux * rl, y1 = c[1] - uy * rl, coul = o.raq || O; g.lineCap = "round";
    const li = (w, s, u, v) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(a[0] + dx * u, a[1] + dy * u); g.lineTo(mel(a[0], x1, v), mel(a[1], y1, v)); g.stroke(); }; li(0.075 * e, N, -0.12, 1); li(0.034 * e, "#F2F0FA", 0.1, 1); li(0.05 * e, coul, -0.1, 0.42);
    g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(dy, dx)); const f = o.frap || 0, bo = 1 + 0.12 * f; g.beginPath(); g.ellipse(0, 0, rl * bo, rc * bo, 0, 0, 6.3); g.fillStyle = f ? "rgba(255,240,170," + (0.35 + 0.6 * f) + ")" : "rgba(255,255,255,.26)"; g.fill(); if (rc > 3) { g.save(); g.clip(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(0.5, 0.011 * e); g.beginPath(); for (let i = -3; i <= 3; i++) { const q = i / 3.6; g.moveTo(-rl, q * rc); g.quadraticCurveTo(f * rl * 0.3, q * rc * (1 + f), rl, q * rc); g.moveTo(q * rl, -rc); g.quadraticCurveTo(q * rl + f * rl * 0.3, 0, q * rl, rc); } g.stroke(); g.restore(); } g.beginPath(); g.ellipse(0, 0, rl, rc, 0, 0, 6.3); g.strokeStyle = N; g.lineWidth = 0.075 * e; g.stroke(); g.strokeStyle = coul; g.lineWidth = 0.04 * e; g.stroke(); g.restore();
  }
  const AMPLE = 1.2, RAQ = 0.56;   // des bonshommes un peu plus grands que nature ; RAQ : longueur de la raquette, de la main au centre du tamis
  const plie = (a, b, l, dx, dy, dz) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], L = Math.hypot(vx, vy, vz) || 0.01, k = (dx * vx + dy * vy + dz * vz) / (L * L), px = dx - k * vx, py = dy - k * vy, pz = dz - k * vz, n = Math.hypot(px, py, pz) || 1, h = Math.sqrt(Math.max(0, l * l - L * L / 4)) / n; return [(a[0] + b[0]) / 2 + px * h, (a[1] + b[1]) / 2 + py * h, (a[2] + b[2]) / 2 + pz * h]; };
  const teinter = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; }, NUANCES = {}, nu = (c, k) => { const q = c + k; return NUANCES[q] || (NUANCES[q] = teinter(c, k)); };
  // E : où dessiner (ctx), le lieu (LI), l'allègement (leger), le grossissement (z) et le logo s'il est chargé. p : place, y, bas (corps basculé en plongeon) ; cap : 0 vers le
  // filet d'en face, pi vers vous ; j : pose ; o : couleurs et accessoires, j[16 à 18] : direction de la raquette, j[19] : tamis de face (1) ou de profil (0) ; frap : lumière du tamis à l'impact.
  function bonhomme(E, p, cap, j, o) {
      const { ctx, LI, leger, logo } = E;
    const K = AMPLE * (o.K || 1), cs = Math.cos(cap), sn = Math.sin(cap), y0 = p.y || 0, ba = p.bas, M = (r, u, f) => { if (ba) { const l = r * ba.r + f * ba.f, c = Math.cos(ba.a), q = Math.sin(ba.a), v = u - 0.5, m = l * c + v * q - l; u = Math.max(0.05, 0.5 - 0.36 * q + v * c - l * q * 0.4); r += m * ba.r; f += m * ba.f; } return [p.x + K * (r * cs + f * sn), y0 + K * u, p.z + K * (f * cs - r * sn)]; }, tw = j[3], ct = Math.cos(tw) * 0.215, st = Math.sin(tw) * 0.215, hy = j[0], ex = j[1], ef = j[2], sy = hy + 0.5;
    const eL = [-ct + ex, sy, ef - st * -1 * 1], eR = [ct + ex, sy, ef - st], bL = [-0.11, hy, 0], bR = [0.11, hy, 0], mL = [j[4], j[5], j[6]], mR = [j[7], j[8], j[9]], pL = [j[10], j[11] + 0.05, j[12]], pR = [j[13], j[14] + 0.05, j[15]]; eL[2] = ef + st;
    const borner = (a, b, l) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d > l) for (let i = 0; i < 3; i++) b[i] = a[i] + (b[i] - a[i]) * l / d; }; borner(eL, mL, 0.6); borner(eR, mR, 0.6); borner(bL, pL, 0.9); borner(bR, pR, 0.9);
    const cL = plie(eL, mL, 0.305, -0.6, -0.8, -0.3), cR = plie(eR, mR, 0.305, 0.6, -0.8, -0.3), gL = plie(bL, pL, 0.455, -0.25, 0, 1), gR = plie(bR, pR, 0.455, 0.25, 0, 1), P3 = q => { const w = M(q[0], q[1], q[2]), e = proj(w[0], w[1], w[2]); e[3] = -w[2]; return e; };
    const [EL, ER, BL2, BR2, ML, MR, PL, PR, CL, CR, GL, GR] = [eL, eR, bL, bR, mL, mR, pL, pR, cL, cR, gL, gR].map(P3), k = EL[2] * K, dos = cs > 0, bord = Math.max(1, k * 0.034), L = [];
    const seg = (a, b, w0, w1, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, A = w0 * k / 2, B1 = w1 * k / 2; ctx.beginPath(); ctx.arc(a[0], a[1], A, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI); ctx.arc(b[0], b[1], B1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke(); if (!leger && k * E.z > 46) { const sg = nx > 0 ? 1 : -1; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineCap = "round"; ctx.lineWidth = Math.min(A, B1) * 0.7; ctx.beginPath(); ctx.moveTo(a[0] + nx * sg * A * 0.5, a[1] + ny * sg * A * 0.5); ctx.lineTo(b[0] + nx * sg * B1 * 0.5, b[1] + ny * sg * B1 * 0.5); ctx.stroke(); } };
    const jambe = (B2, G2, Q, cote) => () => { seg(G2, Q, 0.125, 0.085, o.bas || o.peau); const t = 0.45; seg([mel(G2[0], Q[0], t), mel(G2[1], Q[1], t)], Q, 0.118, 0.095, o.chaus || "#FFFFFF"); seg(B2, G2, 0.185, 0.14, o.peau); seg(B2, [mel(B2[0], G2[0], 0.62), mel(B2[1], G2[1], 0.62)], 0.2, 0.185, o.short); ctx.fillStyle = o.genou || N; ctx.beginPath(); ctx.arc(G2[0], G2[1], k * 0.072, 0, 6.3); ctx.fill();
      const f = P3([cote[0], cote[1] - 0.03, cote[2] + 0.13]), q2 = P3([cote[0], cote[1] - 0.03, cote[2] - 0.05]); seg(q2, f, 0.115, 0.1, o.pied || O); };
    const bras = (E2, C2, Q, dr) => () => { seg(E2, C2, 0.13, 0.105, o.long ? o.a : o.peau); seg(E2, [mel(E2[0], C2[0], 0.55), mel(E2[1], C2[1], 0.55)], 0.155, 0.145, o.a); seg(C2, Q, 0.105, 0.08, o.long ? o.a : o.peau); ctx.fillStyle = o.gants || o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(Q[0], Q[1], k * (o.gants ? 0.092 : 0.062), 0, 6.3); ctx.fill(); ctx.stroke(); if (dr) { raquette(ctx, Q, P3([mR[0] + j[16] * RAQ, mR[1] + j[17] * RAQ, mR[2] + j[18] * RAQ]), k, j[19], o); ctx.fillStyle = o.gants || o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(Q[0], Q[1], k * 0.066, 0, 6.3); ctx.fill(); ctx.stroke(); } };
    const prof = (a, b) => (a[3] + b[3]) / 2; L.push([prof(BL2, PL), jambe(BL2, GL, PL, pL)], [prof(BR2, PR), jambe(BR2, GR, PR, pR)], [prof(EL, ML), bras(EL, CL, ML, 0)], [prof(ER, MR), bras(ER, CR, MR, 1)]);
    // Le buste : épaules, taille, maillot ombré, numéro ou logo.
    L.push([-p.z + (o.logo > 1 && dos ? 0.34 : 0.001), () => {
      const eg = Math.min(EL[0], ER[0]) < EL[0] ? [ER, EL, BR2, BL2] : [EL, ER, BL2, BR2], [a, b, c, d] = eg, m = k * 0.085, larg = Math.max(k * 0.2, (b[0] - a[0]) / 2 + m * 0.6), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, bx = (c[0] + d[0]) / 2, by = (c[1] + d[1]) / 2, pen = (b[1] - a[1]) / 2;
      ctx.beginPath(); ctx.moveTo(cx - larg, cy - pen + m * 0.2); ctx.quadraticCurveTo(cx - larg * 0.7, cy - m * 1.2 - pen, cx, cy - m * 1.15); ctx.quadraticCurveTo(cx + larg * 0.7, cy - m * 1.2 + pen, cx + larg, cy + pen + m * 0.2); ctx.lineTo(bx + larg * 0.8, by + m * 0.7); ctx.quadraticCurveTo(bx, by + m * 1.5, bx - larg * 0.8, by + m * 0.7); ctx.closePath(); ctx.fillStyle = o.a; ctx.fill(); ctx.save(); ctx.clip(); const g = ctx.createLinearGradient(cx - larg, 0, cx + larg, 0); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.42, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(" + LI.teinte + ",.42)"); ctx.fillStyle = g; ctx.fillRect(cx - larg * 1.4, cy - m * 2, larg * 2.8, k); ctx.fillStyle = o.b; ctx.fillRect(cx - larg * 1.4, by - m * 0.5, larg * 2.8, m * 0.7); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke();
      const mx = (cx + bx) / 2, my = (cy + by) / 2 - k * 0.02; if (o.logo && dos && logo) { const r = k * 0.15 * o.logo; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(mx, my, r, 0, 6.3); ctx.fill(); ctx.drawImage(logo, mx - r * 0.95, my - r * 0.95, r * 1.9, r * 1.9); } else if (o.cravate && !dos) { ctx.fillStyle = o.cravate; ctx.strokeStyle = N; ctx.lineWidth = bord * 0.7; ctx.beginPath(); ctx.moveTo(cx - k * 0.045, cy - m * 0.6); ctx.lineTo(cx + k * 0.045, cy - m * 0.6); ctx.lineTo(mx + k * 0.06, my + k * 0.09); ctx.lineTo(mx, my + k * 0.16); ctx.lineTo(mx - k * 0.06, my + k * 0.09); ctx.closePath(); ctx.fill(); ctx.stroke(); } else { ctx.strokeStyle = o.b; ctx.lineWidth = k * 0.06; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(cx - larg * 0.62, cy - m * 0.5); ctx.lineTo(cx, my + k * 0.02); ctx.lineTo(cx + larg * 0.62, cy - m * 0.5); ctx.stroke(); }
    }]);
    // La tête : charlotte de dos, masque et regard de face.
    L.push([-p.z - 0.0005 + (dos ? 0.004 : 0.02) - K * ef * cs * 0.5, () => {
      const q = P3([ex * 1.3, sy + 0.24, ef * 1.25 + 0.02]), r = k * 0.132, n = P3([ex, sy + 0.05, ef]); seg([n[0], n[1]], [q[0], q[1]], 0.1, 0.1, o.peau); ctx.fillStyle = o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      const cf = o.coiffe || "charlotte"; if (cf === "queue") { ctx.fillStyle = o.coif; ctx.beginPath(); const c = dos ? 0 : r * 0.9; ctx.ellipse(q[0] + c, q[1] + (dos ? r * 0.9 : r * 0.1), r * 0.36, r * 0.85, dos ? 0 : -0.5, 0, 6.3); ctx.fill(); ctx.stroke(); }
      if (dos) { ctx.fillStyle = o.coif; ctx.beginPath(); ctx.ellipse(q[0], q[1] - r * 0.16, r * 1.12, r * 1.08, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = bord * 0.7; ctx.beginPath(); for (const a of [-0.6, 0, 0.6]) { ctx.moveTo(q[0] + a * r * 0.9, q[1] + r * 0.72); ctx.quadraticCurveTo(q[0] + a * r * 1.1, q[1] - r * 0.3, q[0] + a * r * 0.4, q[1] - r * 1.1); } ctx.stroke(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(q[0], q[1] - r * 0.1, r * 1.02, 0.5, 2.64); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(q[0] - r * 0.42, q[1] - r * 0.66, r * 0.3, r * 0.16, -0.6, 0, 6.3); ctx.fill(); }
      else {
        const v = o.regard || [0, 0], rx = v[0] * r * 0.16, ry = v[1] * r * 0.12, e = L2 => { ctx.beginPath(); L2(); ctx.fill(); ctx.stroke(); }; ctx.save(); ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.clip(); if (o.masque) { ctx.fillStyle = "#CFEFF5"; ctx.fillRect(q[0] - r, q[1] + r * 0.22, r * 2, r); ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.fillRect(q[0] - r, q[1] + r * 0.54, r * 2, r * 0.09); } ctx.fillStyle = "rgba(" + LI.teinte + ",.2)"; ctx.fillRect(q[0] + r * 0.42, q[1] - r, r, r * 2.2); ctx.restore();
        for (const c of [-0.38, 0.38]) { ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(q[0] + c * r + rx, q[1] - r * 0.06, r * 0.26, r * 0.3, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(q[0] + c * r + rx * 2, q[1] - r * 0.04 + ry, r * 0.16, 0, 6.3); ctx.fill(); }
        if (!o.masque) { ctx.strokeStyle = N; ctx.lineWidth = bord * 0.9; ctx.lineCap = "round"; ctx.beginPath(); const hu = o.humeur || 0; if (hu > 0) ctx.arc(q[0] + rx, q[1] + r * 0.42, r * 0.3, 0.2, 2.94); else if (hu < 0) ctx.arc(q[0] + rx, q[1] + r * 0.82, r * 0.26, 3.6, 5.8); else { ctx.moveTo(q[0] + rx - r * 0.18, q[1] + r * 0.6); ctx.lineTo(q[0] + rx + r * 0.18, q[1] + r * 0.6); } ctx.stroke(); }
        ctx.fillStyle = o.coif; ctx.strokeStyle = N; ctx.lineWidth = bord; if (cf === "charlotte") e(() => { ctx.arc(q[0], q[1] - r * 0.36, r * 1.12, Math.PI, 0); ctx.quadraticCurveTo(q[0], q[1] - r * 0.6, q[0] - r * 1.12, q[1] - r * 0.36); }); else if (cf === "casquette") { e(() => { ctx.arc(q[0], q[1] - r * 0.4, r * 1.06, Math.PI, 0); ctx.closePath(); }); e(() => { ctx.ellipse(q[0] + rx * 2, q[1] - r * 0.36, r * 1.05, r * 0.24, 0, 0, 6.3); }); } else if (cf === "bandeau") { ctx.fillStyle = "#5A3420"; e(() => { ctx.arc(q[0], q[1] - r * 0.3, r * 1.08, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(q[0], q[1] - r * 0.95, q[0] - r * 1.08, q[1] - r * 0.3); }); ctx.fillStyle = o.coif; e(() => { ctx.roundRect(q[0] - r * 1.04, q[1] - r * 0.68, r * 2.08, r * 0.34, r * 0.1); }); }
        else e(() => { ctx.arc(q[0], q[1] - r * 0.24, r * 1.1, Math.PI * 0.98, Math.PI * 2.02); ctx.quadraticCurveTo(q[0] + r * 0.3, q[1] - r * 0.95, q[0] - r * 0.2, q[1] - r * 0.62); ctx.quadraticCurveTo(q[0] - r * 0.8, q[1] - r * 0.5, q[0] - r * 1.1, q[1] - r * 0.2); });
      }
    }]);
    L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1](); return { tete: P3([0, sy + 0.5, 0]), k, rac: P3([mR[0] + j[16] * RAQ, mR[1] + j[17] * RAQ, mR[2] + j[18] * RAQ]) };
  }
  // La foulée d'un joueur qui court (vx, vz en m/s).
  function foulee(but, nom, vx, vz, cap, ph) { const v = Math.hypot(vx, vz), a = Math.min(1, v / 3.4), c = Math.cos(cap), sn = Math.sin(cap), fw = (vx * sn + vz * c) / v, rt = (vx * c - vz * sn) / v, u = Math.sin(ph), w = Math.cos(ph); but[10] += rt * u * 0.26 * a; but[12] += fw * u * 0.42 * a; but[11] += Math.max(0, w) * 0.2 * a; but[13] -= rt * u * 0.26 * a; but[15] -= fw * u * 0.42 * a; but[14] += Math.max(0, -w) * 0.2 * a; but[0] += 0.03 * Math.abs(w) * a - 0.02; but[2] += 0.08 * a * fw; but[1] += 0.05 * a * rt; if (nom === "pret") { but[6] -= u * 0.3 * a * fw; but[9] += u * 0.3 * a * fw; but[5] += 0.08 * a; but[8] += 0.08 * a; } }
  const melPose = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  // La jauge de l'instant, en arc à côté du joueur : orange à points avant, vert à coche à l'instant idéal, orange puis rouge à croix quand le volant devient trop bas.
  function jauge(ctx, x, y, r, sens, zones, u, opt, rouge) {
    const A = t => sens > 0 ? Math.PI * (0.32 - 0.64 * t) : Math.PI * (0.68 + 0.64 * t), l = r * 0.2, arc = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, A(a), A(b), sens > 0); ctx.stroke(); }, P2 = (t, q) => [x + Math.cos(A(t)) * q, y + Math.sin(A(t)) * q]; ctx.save(); ctx.lineCap = "round"; arc(0, 1, N, l + 6); ctx.lineCap = "butt"; const fin = rouge; arc(0, 1, "#FF9A3D", l); arc(fin, 1, "#F0503C", l);
    ctx.fillStyle = "rgba(38,7,109,.62)"; for (let t = 0.05; t < zones[0][0] - 0.03; t += 0.085) { const p = P2(t, r); ctx.beginPath(); ctx.arc(p[0], p[1], l * 0.17, 0, 6.3); ctx.fill(); }
    zones.forEach(([a, b], i) => { arc(a - 0.012, b + 0.012, N, l + 5); arc(a, b, "#37E08B", l + 3); const m = P2((a + b) / 2, r), k = l * 0.42; ctx.strokeStyle = N; ctx.lineWidth = l * 0.2; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(m[0] - k * 0.8, m[1]); ctx.lineTo(m[0] - k * 0.15, m[1] + k * 0.7); ctx.lineTo(m[0] + k * 0.9, m[1] - k * 0.7); ctx.stroke(); ctx.lineCap = "butt"; if (opt && opt.x2 && i === 1) { const q = P2((a + b) / 2, r + l * 1.75); texte(ctx, "x 2", q[0], q[1], l * 0.95, "#FF9AD8"); } });
    { const p = P2((fin + 1) / 2, r), k = l * 0.3; ctx.strokeStyle = C; ctx.lineWidth = l * 0.18; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0] - k, p[1] - k); ctx.lineTo(p[0] + k, p[1] + k); ctx.moveTo(p[0] + k, p[1] - k); ctx.lineTo(p[0] - k, p[1] + k); ctx.stroke(); }
    { const T = Math.max(8, Math.min(12, r * 0.24)), R1 = r + l * 0.6 + T * 0.85 + 4; picto(ctx, "rythme", x + Math.cos(A(0.04)) * R1, y + Math.sin(A(0.04)) * R1, T, C, { fond: true, vif: true }); } // à l'extérieur du pied de l'arc
    // Le curseur : une flèche blanche qui monte le long de l'arc.
    if (u >= 0) { const t = borne(u, 0, 1), a = A(t), vert = zones.some(q => t >= q[0] && t <= q[1]), e = vert ? 1.3 : 1; ctx.translate(x + Math.cos(a) * (r - l * 0.2), y + Math.sin(a) * (r - l * 0.2)); ctx.rotate(a + Math.PI); ctx.scale(e, e); ctx.beginPath(); ctx.moveTo(-l * 0.75, 0); ctx.lineTo(l * 0.95, -l * 0.72); ctx.lineTo(l * 0.95, l * 0.72); ctx.closePath(); ctx.fillStyle = vert ? "#FFFFFF" : C; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(); ctx.fill(); }
    ctx.restore();
  }
  const SOLEIL = "255,224,110", VERT = "92,240,160", COUL = { smash: "#FF9A3D", degage: "#8FE3FF", amorti: "#FFA3DF", contre: "#FFA3DF", tendu: "#FFE27A", lob: "#B9F0D0" }, unir = (a, b, c) => { const n = Math.hypot(a, b, c) || 1; return [a / n, b / n, c / n]; };
  /* --- Le théâtre : tout ce qui se voit du match, pour le jeu comme pour les cartes de règles. s : le match ; E : { ctx, dec, leger, calme, logo, vol, carte } --- */
  function theatre(s, E) {
    const T = s.T, LI = LIEUX[T.lieu], h = hasard(9), OPT = {}; let ctx = E.ctx, tv = 0, nImage = 0, netT = -9, netX = 0, netF = 0, secousse = 0, eclat = 0, eclatC = LI.lum, joie = 0, vit = null, pres = 0, promis = null, nP = 0;
    const grains = [], ondes = [], trace = [], plumes = [];
    const crier = (t, x, y, px, coul, e) => { ctx.save(); const pol = p => "800 " + p + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.font = pol(px); const l = ctx.measureText(t).width; if (l > W - 24) { px *= (W - 24) / l; ctx.font = pol(px); } const m = Math.min(l, W - 24) / 2 + 8; x = borne(x, m, W - m); ctx.translate(x, y); ctx.scale(e || 1, e || 1); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.34; ctx.strokeText(t, 0, 0); ctx.fillStyle = coul; ctx.fillText(t, 0, 0); ctx.restore(); };
    const disque = (x, z, r, coul, bord, l) => { const p = proj(x, 0, z), a = proj(x, 0, z + r)[1], b = proj(x, 0, z - r)[1]; ctx.beginPath(); ctx.ellipse(p[0], (a + b) / 2, r * p[2], Math.max(1, (b - a) / 2), 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], (a + b) / 2, r * p[2], (b - a) / 2]; };

    /* --- La caméra : derrière votre joueur, fixe pendant l'échange (ni recul ni zoom, un léger glissement de côté) ; elle ne s'approche que sur la frappe qui gagne --- */
    const LARGE = { z: -3.7, k: 51, y: 476, si: 0.55, F: 530, x: 0 }, FILET = { z: -1.75, k: 62, y: 500, si: 0.53, F: 500, x: 0 }, cam = Object.assign({}, LARGE);
    function cadrer(dt, net) {
      let r = 3; const m = s.R, b = s.v, q = s.pr, plan0 = T.mode === "filet" ? FILET : LARGE; let v = plan0;
      if (s.ph === "vient" && q && q.S) v = Object.assign({}, plan0, { x: mel(m.x, q.S.x, 0.5) * 0.4 }); else if (s.ph === "part" && b && q) {
        if (s.cine && b.type) { v = { z: 0, k: 66, y: 452, si: 0.5, F: 480, x: mel(b.x, q.sol.x, 0.6) * 0.7 }; r = 5; } else v = Object.assign({}, plan0, { x: m.x * 0.4 });
      } else if (s.ph === "res" && s.gagnant > 0 && s.cineF && s.tp < 0.5) { v = { z: 0, k: 72, y: 456, si: 0.49, F: 480, x: s.cineF * 0.7 }; r = 5; }
      if (E.vue) v = Object.assign({}, v, E.vue); const k = net ? 1 : 1 - Math.exp(-dt * r); let e = 0; for (const c in cam) { cam[c] += (v[c] - cam[c]) * k; e = Math.max(e, Math.abs(v[c] - cam[c]) * (c === "x" || c === "si" || c === "z" ? 40 : 1)); } if (v === LARGE && e < 0.6) Object.assign(cam, LARGE); objectif(cam, OPT); pres += ((s.vise || s.cine ? 1 : 0) - pres) * k;
      // Votre joueur, le volant et son point de chute restent toujours dans l'image.
      if (!E.carte && s.ph !== "fiche") { const Q = [[m.x, m.y + (m.y > 0.1 ? 2.5 : 2.1), m.z, 14], [m.x, 0, m.z, 12]]; if (b && !b.sol) Q.push([b.x, Math.max(0.1, b.y), b.z, 13]); if (s.ph === "vient" && q && q.S) Q.push([q.S.x, 0, q.S.z, 20]); if (s.ph === "part" && q && Math.abs(q.sol.x) < 4.4 && Math.abs(q.sol.z) < 8) Q.push([q.sol.x, 0, q.sol.z, 8]); if (s.vise) Q.push([s.cible.x, 0, s.cible.z, 14]); tenir2(OPT, Q, [4, W - 4, 46, H - 8]); }
      if (secousse && !E.calme) OPT.CY += secousse * 7 * Math.sin(tv * 55); return OPT;
    }
    /* --- Le fond : mur et public à leur place, puis le sol couché en perspective, et ses lignes --- */
    const KM = sous(objectif(LARGE, {}), () => proj(0, 0, ZMUR)[2]);
    function mur(f) { const b = proj(0, 0, ZMUR), k = Math.max(1.06, 1.1 * b[2] / KM), m = 180 * (k - 1); ctx.save(); ctx.translate(180 - borne(OPT.X * b[2] * 0.7, -m, m), b[1]); ctx.scale(k, k); ctx.translate(-180, -Y1); f(k); ctx.restore(); }
    const fond = () => composer(E.calme ? 0 : joie * Math.abs(Math.sin(tv * 8.5)) * 6);
    const LIGNES = [[-HWD, HWD, -HD, 1], [-HWD, HWD, HD, 1], [-HWD, HWD, -SC, 1], [-HWD, HWD, SC, 1], [-HWD, HWD, 0.76 - HD, 1], [-HWD, HWD, HD - 0.76, 1], [-HWD, -HD, HD, 0], [HWD, -HD, HD, 0], [-HW, -HD, HD, 0], [HW, -HD, HD, 0], [0, -HD, -SC, 0], [0, SC, HD, 0]];
    function composer(dy) {
      const D = E.dec, ym = proj(0, 0, ZMUR)[1], hs = E.carte ? 5 : E.leger > 1 ? 5 : E.leger ? 4 : 2.5, SO = D.sol, R0 = D.r, O2 = OPT; ctx.fillStyle = LI.sol[1]; ctx.fillRect(0, 0, W, H);
      const zDe = y => { const t = (O2.CY - y) / O2.F; return O2.ZC + O2.HC * (O2.CO + t * O2.SI) / Math.max(0.02, O2.SI - t * O2.CO); }; let y = Math.max(ym, -20), z0 = zDe(y); const y9 = E.carte ? Math.min(H, E.bas || H) : H;
      for (; y < y9; y += hs) { const z1 = zDe(y + hs), k = O2.F / Math.max(0.5, ((z0 + z1) / 2 - O2.ZC) * O2.CO + O2.HC * O2.SI), l = W / k, x = O2.X - l / 2, a = (ZT - z0) * R0, b = Math.max(0.5, (z0 - z1) * R0); if (a >= 0 && a + b < SO.height) { const sx = (x + XS) * R0, lw = l * R0, g0 = Math.max(0, sx), g1 = Math.min(SO.width, sx + lw); if (g1 > g0) ctx.drawImage(SO, g0, a, g1 - g0, b, (g0 - sx) / lw * W, y, (g1 - g0) / lw * W, hs + 0.6); } z0 = z1; }
      // En simple, le couloir du double est assombri. Puis les lignes, en vraie place, un peu épaissies.
      for (const [w, a, b] of [[T.largeN, -HD, 0], [T.largeA, 0, HD]]) if (w < HWD) for (const c of [-1, 1]) plan(ctx, [[c * HW, 0, Math.max(a, O2.ZC + 1.4)], [c * HWD, 0, Math.max(a, O2.ZC + 1.4)], [c * HWD, 0, b], [c * HW, 0, b]], "rgba(" + LI.teinte + ",.22)");
      ctx.save(); if (LI.neon && !E.leger && !E.carte) { ctx.shadowColor = LI.lignes; ctx.shadowBlur = 12; } ctx.fillStyle = LI.lignes; ctx.beginPath(); const e = 0.034, zm = O2.ZC + 1.3; for (const [a, b, c, tr] of LIGNES) { if (tr ? c < zm : c < zm) continue; const Q = tr ? [[a - e, c - e], [b + e, c - e], [b + e, c + e], [a - e, c + e]] : [[a - e, Math.max(b, zm)], [a + e, Math.max(b, zm)], [a + e, c], [a - e, c]]; Q.forEach(([x, z], j) => { const p = proj(x, 0, z); ctx[j ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.closePath(); } ctx.fill(); ctx.restore();
      mur(() => { ctx.drawImage(D.fond, 0, 0, W, HF); ctx.drawImage(D.foule, 0, -dy, W, HF); animer(E.calme ? 0 : tv); });
    }
    // Ce qui vit au fond : l'écran de l'amphi, l'hélice du hangar, les reflets de la verrière.
    function animer(w) {
      if (T.lieu === "amphi") { rect(ctx, 80, 90, 200, 106, 4, "#DCE8FF"); const o = s.ordre; if (o && T.mode === "dictee") { texte(ctx, "ORDONNANCE", 180, 108, 11, "#7A5BD0"); const t = o.type === "contre" ? "Amorti" : NOMS[o.type]; texte(ctx, t, 180, 140, 30, N); texte(ctx, o.cote ? (o.cote < 0 ? "à gauche" : "à droite") : "où vous voulez", 180, 170, 15, "#D8573F"); } else if (E.logo) ctx.drawImage(E.logo, 146, 109, 68, 68); }
      else if (T.lieu === "arene" && E.logo) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (const x of [36, 324]) halo(ctx, x + Math.sin(w * 0.8 + x) * 12, 150, 46, "255,240,205", 0.14); ctx.restore(); }
    }

    /* --- Le sol vivant --- */
    const pan = (x0, x1, z0, z1, coul, bord, l) => { const m = OPT.ZC + 1.2; tracer(ctx, [[x0, 0, Math.max(m, z0)], [x1, 0, Math.max(m, z0)], [x1, 0, z1], [x0, 0, z1]]); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 3; ctx.stroke(); } };
    // Le bac allumé, la bande du coup dicté.
    function allumees() {
      const u = E.calme ? 0.5 : 0.5 + 0.5 * Math.sin(tv * 3); if (s.bac && T.mode === "bacs" && s.ph !== "fin") { const c = s.bac, L = s.files.length && s.ph === "charge" ? s.files[s.files.length - 1].bac || c : c, f = E.calme ? 1 : 1 + 0.25 * Math.max(0, 1 - (s.tr - L.t) * 4); disque(L.x, L.z, L.r * f, "rgba(255,214,70," + (0.34 + 0.16 * u) + ")", N, 6); disque(L.x, L.z, L.r * f, null, "#FFE27A", 3.4); disque(L.x, L.z, L.r * 0.42, "rgba(255,140,60,.8)", N, 3); const p = proj(L.x - L.r * 0.8, 0, L.z), q = proj(L.x + L.r * 0.8, 0, L.z), e = p[2] * 0.42; ctx.fillStyle = "rgba(255,226,122,.42)"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - 3, p[1] - e); ctx.lineTo(q[0] + 3, q[1] - e); ctx.lineTo(q[0], q[1]); ctx.fill(); ctx.stroke(); }
      const o = s.ordre; if (o && T.mode === "dictee" && s.ph === "vient" && !o.fait) { const [a, b] = o.type === "amorti" ? [0.1, REG.court] : o.type === "degage" ? [REG.loin, HD] : [REG.court, o.type === "tendu" ? HD : REG.loin], x0 = o.cote > 0 ? 0.1 : -HW, x1 = o.cote < 0 ? -0.1 : HW; pan(x0, x1, a, b, "rgba(255,226,122," + (0.24 + 0.14 * u) + ")", N, 5); pan(x0, x1, a, b, null, "#FFE27A", 2.6); }
    }
    // L'anneau où courir : il se referme jusqu'à l'instant idéal ; un fil relie le joueur à l'anneau tant qu'il en est loin.
    function anneau() {
      if (s.ph !== "vient" || !s.pr.S) return; const r = s.pr, S = r.S, u = borne(-ecartS(s) / 1.1, 0, 1), d = loinS(s), dedans = d <= REG.pres, c = dedans ? "#5CF0A0" : d < REG.fente ? "#FFE27A" : "#FF9A5C"; if (s.v.t > r.tB) return;
      disque(S.x, S.z, REG.pres, dedans ? "rgba(92,240,160,.32)" : "rgba(255,251,242,.3)", N, 6.4); disque(S.x, S.z, REG.pres, null, c, 3.8); if (u > 0.02) disque(S.x, S.z, REG.pres + 1.25 * u, null, c, 2.6);
      if (!dedans) { const a = proj(s.R.x, 0, s.R.z), b = proj(S.x, 0, S.z); ctx.save(); ctx.setLineDash([4, 6]); ctx.lineCap = "round"; for (const [l, k] of [[5, "rgba(38,7,109,.55)"], [2.6, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.restore(); }
    }
    function reperes() { const m = s.R; if (/fin|fiche/.test(s.ph)) return; disque(m.x, m.z, 0.5, "rgba(236,119,57,.26)", N, 5); disque(m.x, m.z, 0.5, null, O, 2.8); }
    // Le trajet promis et le viseur : ce que donnerait la frappe maintenant. Le nom du coup s'affiche près de la raquette.
    function calculer() { const c = prise(s), g = genre(s, c.y, c.z, s.cible.z), z = g === "lob" ? Math.max(5.6, s.cible.z) : s.cible.z, [v, el] = regler(c, g, s.cible.x, z, g === "smash" ? REG.vs[2] : REG.vt[2], /amorti|contre/.test(g) ? 0.09 : g === "smash" ? 0.05 : g === "tendu" ? 0.1 : 0.4), dx = s.cible.x - c.x, dz = z - c.z, L = Math.hypot(dx, dz), ch = v * Math.cos(el), b = { x: c.x, y: c.y, z: c.z, vx: ch * dx / L, vy: v * Math.sin(el), vz: ch * dz / L, t: 0 }, Q = [[c.x, c.y, c.z]]; for (let i = 0; i < 300 && b.y > 0; i++) { voler(b, 1 / 80, 0); Q.push([b.x, b.y, b.z]); } promis = { g, Q, x: b.x, z: b.z, hors: Math.abs(ecartS(s)) > REG.pile * T.fen && (Math.abs(b.x) > T.largeA || b.z > HD) }; }
    function viseur() {
      if (!(s.ph === "vient" && s.vise)) { promis = null; return; } if (!promis || nP++ % (E.leger ? 6 : 4) === 0) calculer(); const p = promis, vert = Math.abs(ecartS(s)) <= REG.pile * T.fen, c = p.hors ? "#FF5A45" : s.arme && p.g === "smash" ? "#FFD23E" : vert ? "#5CF0A0" : COUL[p.g], n = p.Q.length; ctx.save();
      for (let i = 1; i < 15; i++) { const w = p.Q[Math.floor(i / 15 * n)], q = proj(w[0], w[1], w[2]); ctx.fillStyle = c; ctx.strokeStyle = "rgba(38,7,109,.75)"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(q[0], q[1], 2.7, 0, 6.3); ctx.stroke(); ctx.fill(); }
      const r = 0.46 * (E.calme ? 1 : 1 + 0.05 * Math.sin(tv * 9)), q = disque(p.x, p.z, r, "rgba(38,7,109,.28)", N, 8); disque(p.x, p.z, r, null, c, 4.4); ctx.lineCap = "round"; for (const [l, k] of [[7, N], [3.4, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); const X = q[2], Y2 = q[3]; if (p.hors) { ctx.moveTo(q[0] - X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] + X * 0.5, q[1] + Y2 * 0.55); ctx.moveTo(q[0] + X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] - X * 0.5, q[1] + Y2 * 0.55); } else for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(q[0] + a * X * 0.72, q[1] + d * Y2 * 0.72); ctx.lineTo(q[0] + a * X * 1.45, q[1] + d * Y2 * 1.45); } ctx.stroke(); } ctx.restore();
    }

    /* --- Les ombres, le filet --- */
    function ombre(p, k) { const o = LI.ombre, y0 = p.y || 0, u = 1.5 * k, a = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineWidth = a[2] * 0.36 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } disque(p.x, p.z, 0.36 * k * (1 - Math.min(0.45, y0 * 0.6)), "rgba(" + LI.teinte + "," + (0.44 - Math.min(0.2, y0 * 0.25)) + ")"); }
    function reflet(p, c) { if (!LI.brille || E.leger || E.carte) return; const a = proj(p.x, 0, p.z), l = a[2] * 0.5, ht = a[2] * 1.4; ctx.fillStyle = nu(c, 0.2); ctx.globalAlpha = LI.brille * 0.32; ctx.beginPath(); ctx.ellipse(a[0], a[1] + ht * 0.45, l * 0.5, ht * 0.5, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    // Le filet : 1,55 m aux poteaux, 1,524 m au centre, 76 cm de mailles ; les poteaux sont deux pieds à perfusion.
    function filet() {
      const X = HWD, dt = tv - netT, tr = dt < 0.7 && !E.calme ? Math.sin(dt * 34) * (0.7 - dt) * 0.34 * netF : 0, pli = x => tr * Math.max(0, 1 - Math.abs(x - netX) / 1.6), clair = LI.neon ? "rgba(92,240,226,.6)" : /zac|serre/.test(T.lieu) ? "rgba(38,7,109,.5)" : "rgba(255,251,242,.5)", K0 = proj(0, 0, 0)[2] / 40; { const o = LI.ombre, a = proj(-X, 0, 0), b = proj(X, 0, 0), c = proj(X + o[0] * FIL, 0, o[1] * FIL), d = proj(-X + o[0] * FIL, 0, o[1] * FIL); ctx.fillStyle = "rgba(" + LI.teinte + ",.12)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); }
      ctx.fillStyle = "rgba(20,4,60,.16)"; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const x = mel(-X, X, i / 8), a = proj(x, filY(x), pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (const x of [X, -X]) { const a = proj(x, 0.79, 0); ctx.lineTo(a[0], a[1]); } ctx.fill(); ctx.strokeStyle = clair; ctx.lineWidth = 0.8 * Math.sqrt(K0); ctx.lineCap = "butt"; ctx.beginPath(); const px = E.leger || E.carte ? 0.22 : 0.13; for (let x = -X + 0.06; x < X; x += px) { const a = proj(x, filY(x), pli(x)), b = proj(x, 0.79, pli(x) * 0.7); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } for (let i = 1; i <= 6; i++) for (let j = 0; j <= 8; j++) { const x = -X + j * X / 4, a = proj(x, mel(filY(x), 0.79, i / 6), pli(x)); ctx[j ? "lineTo" : "moveTo"](a[0], a[1]); } ctx.stroke();
      ctx.beginPath(); for (let i = 0; i <= 14; i++) { const x = mel(-X, X, i / 14), a = proj(x, filY(x) + 0.02, pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (let i = 14; i >= 0; i--) { const x = mel(-X, X, i / 14), a = proj(x, filY(x) - 0.07, pli(x)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fillStyle = LI.neon ? "#FFC2E6" : C; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.1; ctx.stroke();
      for (const c of [-1, 1]) {
        const p = proj(c * X, 0, 0), k = p[2], t = proj(c * X, FIL + 0.75, 0); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(t[0], t[1]); for (const a of [-0.34, 0, 0.34]) { ctx.moveTo(p[0], p[1] - 3); ctx.lineTo(p[0] + a * k, p[1] + (a ? 2 : 6) * K0); } ctx.strokeStyle = N; ctx.lineWidth = 5.2 * K0; ctx.stroke(); ctx.strokeStyle = "#DCE1EE"; ctx.lineWidth = 2.9 * K0; ctx.stroke();
        const e = K0 * 0.9, bx = t[0] + c * 9 * e + (T.vent && !E.calme ? (Math.sin(tv * 2.6 + c) * 1.6 + s.vent * 5) * e : 0), by = t[1] + 5 * e, co = c < 0 ? "#8FC7E8" : O; ctx.strokeStyle = N; ctx.lineWidth = 2.2 * e; ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.3 * e; ctx.beginPath(); ctx.roundRect(bx - 7 * e, by, 14 * e, 22 * e, 4 * e); ctx.fill(); ctx.stroke(); ctx.fillStyle = co; ctx.beginPath(); ctx.roundRect(bx - 5.6 * e, by + 9 * e, 11.2 * e, 11.6 * e, [0, 0, 3 * e, 3 * e]); ctx.fill();
      }
      // La manche à air, au sommet du poteau de gauche.
      if (T.vent) { const t = proj(-X, FIL + 1.3, 0), b = proj(-X, FIL + 0.75, 0), a = Math.min(1, Math.abs(s.vent) * 1.3), d = s.vent < 0 ? -1 : 1, L = 36 * K0, tomb = (1 - a) * 0.9 + (E.calme ? 0 : 0.09 * Math.sin(tv * 7)); ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5, w = 6.4 * K0 * (1 - u * 0.5), w2 = 6.4 * K0 * (1 - v * 0.5), X1 = t[0] + d * L * u * Math.cos(tomb), Y3 = t[1] + L * u * Math.sin(tomb), X2 = t[0] + d * L * v * Math.cos(tomb), Y2 = t[1] + L * v * Math.sin(tomb), nx = -Math.sin(tomb) * d, ny = Math.cos(tomb); ctx.fillStyle = i % 2 ? "#FFFFFF" : O; ctx.beginPath(); ctx.moveTo(X1 + nx * w, Y3 + ny * w); ctx.lineTo(X2 + nx * w2, Y2 + ny * w2); ctx.lineTo(X2 - nx * w2, Y2 - ny * w2); ctx.lineTo(X1 - nx * w, Y3 - ny * w); ctx.closePath(); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 0.8; ctx.stroke(); } }
    }

    /* --- Dessiner un joueur --- */
    const pantin = (p, cap, j, o) => bonhomme({ ctx, LI, leger: E.leger, z: 1, logo: E.logo }, p, cap, j, o);
    // Chacun est gardé en image, repeinte une fois sur trois ; celui que vous tenez, et celui qui frappe, sont toujours peints en direct.
    const FIGURES = {}; let rang = 0; function figurine(cle, p, cap, j, o, direct) {
      if (E.carte || direct) return pantin(p, cap, j, o); const a = proj(p.x, p.y || 0, p.z), LX = Math.ceil(a[2] * 1.9), HT = Math.ceil(a[2] * 3.3), BS = Math.ceil(a[2] * 0.8); if (a[0] < -LX || a[0] > W + LX || a[1] < 0 || a[1] > H + HT) return null; const e = Math.min(E.ctx.canvas.width / W, 3), f = FIGURES[cle] || (FIGURES[cle] = { c: toile(8, 8), e: 0, rang: rang++ });
      if (!f.e || (nImage + f.rang) % (E.leger ? 4 : 3) === 0 || a[2] / f.k > 1.2) { const l = Math.ceil(2 * LX * e), ht = Math.ceil((HT + BS) * e), av = ctx; if (f.c.width < l || f.c.height < ht || f.c.width > l * 1.8) { f.c.width = Math.ceil(l * 1.15); f.c.height = Math.ceil(ht * 1.15); } ctx = f.c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.c.width, f.c.height); ctx.setTransform(e, 0, 0, e, (LX - a[0]) * e, (HT - a[1]) * e); pantin(p, cap, j, o); ctx = av; f.e = e; f.k = a[2]; f.L = [LX, HT, 2 * LX, HT + BS]; }
      const u = a[2] / f.k, [lx, h2, l, ht] = f.L; ctx.drawImage(f.c, 0, 0, l * f.e, ht * f.e, a[0] - lx * u, a[1] - h2 * u, l * u, ht * u); return null;
    }
    function poser2(p, nom, dt, vif, cap) {
      const but = typeof nom === "string" ? POSES[nom].slice() : nom.slice(), v = Math.hypot(p.vx, p.vz), court = nom === "pret" || p.marche; p.foul = (p.foul || h() * 6) + dt * (2.4 + v * 3.3); if (v > 0.5 && !(p.y > 0.05) && court) foulee(but, nom, p.vx, p.vz, cap, p.foul); else if (!E.calme && nom === "pret") { const u = Math.sin(p.foul * 2) * 0.025; but[0] += u; but[5] += u * 1.4; but[8] += u * 1.4; }
      const j = p.j = p.j || but.slice(), k = 1 - Math.exp(-dt * (vif || 15)); for (let i = 0; i < 20; i++) j[i] += (but[i] - j[i]) * k; const n = Math.hypot(j[16], j[17], j[18]) || 1; j[16] /= n; j[17] /= n; j[18] /= n; return j;
    }
    // Le plongeon : le corps bascule vers le volant, puis se relève.
    function basculer(p, cap, dt) { const on = p.pl && s.tr - p.pl < 0.55, c0 = p.geste && p.geste.c; if (on && c0 && !p.capP) p.capP = [c0.x - p.x, c0.z - p.z]; p.pp = on ? Math.min(1, (p.pp || 0) + dt * 7) : Math.max(0, (p.pp || 0) - dt * 4.5); if (!p.pp) { p.bas = null; p.capP = null; return 0; } const [dx, dz] = p.capP || [1, 0], n = Math.hypot(dx, dz) || 1, c = Math.cos(cap), q = Math.sin(cap), ux = dx / n, uz = dz / n, u = doux(p.pp); p.bas = { a: 1.3 * u, r: ux * c - uz * q, f: ux * q + uz * c }; return Math.sin(Math.min(1, p.pp) * Math.PI) * 0.2; }
    // La frappe, décomposée : bras armé, fouetté au contact (la main se cale pour que le tamis soit sur le volant), bras qui accompagne, retour en garde.
    function frappe(p, cap, avant, haut, bas) {
      const g = p.geste, u = g ? s.tr - g.t : 9; if (g && u < 0.42) { const F2 = g.haut ? "H" : g.c.y < 0.95 ? "B" : "M", A = (g.fente || g.type === "contre") && !g.haut ? POSES.fente : POSES["fouet" + F2], j = u < 0.05 ? A.slice() : melPose(A, POSES["suite" + F2], doux((u - 0.05) / 0.16)); if (u < 0.05) caler(p, cap, g.c, j); return [j, u < 0.05 ? 60 : 20]; }
      if (avant !== null) { if (haut) return [p.y > 0.03 ? melPose(POSES.sautH, POSES.armeH, 0) : avant < 0.24 && avant > 0.08 && bas ? POSES.appelH : POSES.armeH, p.y > 0.03 ? 20 : 13]; return [bas === 2 ? POSES.armeM : POSES.armeB, 14]; } return null;
    }
    function caler(p, cap, c, j) { const cs = Math.cos(cap), sn = Math.sin(cap), dx = (c.x - p.x) / AMPLE, dz = (c.z - p.z) / AMPLE; j[7] = dx * cs - dz * sn - j[16] * RAQ; j[8] = (c.y - (p.y || 0)) / AMPLE - j[17] * RAQ; j[9] = dx * sn + dz * cs - j[18] * RAQ; }
    // Le souffle de la raquette : un croissant qui suit le tamis pendant le fouetté.
    function souffle(p, r, dt, c) { p.tr2 = p.tr2 || []; if (r) p.tr2.push([r[0], r[1], tv]); while (p.tr2.length && (tv - p.tr2[0][2] > 0.1 || p.tr2.length > 9)) p.tr2.shift(); const Q = p.tr2; if (Q.length < 3 || E.calme) return; let l = 0; for (let i = 1; i < Q.length; i++) l += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (l < 30) return; ctx.save(); ctx.lineCap = "round"; for (let i = 1; i < Q.length; i++) { ctx.strokeStyle = "rgba(" + c + "," + 0.55 * i / Q.length + ")"; ctx.lineWidth = 16 * i / Q.length; ctx.beginPath(); ctx.moveTo(Q[i - 1][0], Q[i - 1][1]); ctx.lineTo(Q[i][0], Q[i][1]); ctx.stroke(); } ctx.restore(); }
    function nous(p, i, dt) {
      const moi = p === s.R, vient = s.ph === "vient" && moi, r = s.pr; let nom = "pret", vif = 15, cap = borne((s.v && !s.v.sol ? s.v.x - p.x : 0) * 0.1, -0.4, 0.4); p.marche = false;
      if (s.ph === "serv" && s.serveur === p) { nom = "sert"; vif = 14; } else { const e = vient ? -ecartS(s) : null, f = frappe(p, cap, vient && (s.vise || e < 0.4) ? Math.max(0, e) : null, r && r.k === "haut", r && r.k === "haut" ? 1 : r && r.k === "tendu" ? 2 : 0); if (f) { [nom, vif] = f; p.marche = !p.geste && !(p.y > 0.02); if (vient && s.vise && r.k === "haut" && !p.geste) cap = borne(-s.cible.x * 0.08, -0.2, 0.2); } else if (p.humeur > 0 && /res|fin/.test(s.ph)) nom = "joie"; else if (p.humeur < 0 && /res|fin/.test(s.ph)) nom = "triste"; else p.marche = true; }
      p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : 0; p.capV = p.capV === undefined ? cap : p.capV + (cap - p.capV) * (1 - Math.exp(-dt * 10)); const dy = basculer(p, p.capV, dt), j = poser2(p, nom, dt, vif, p.capV), q = { x: p.x, z: p.z, y: p.y + p.hop + dy, bas: p.bas }, ge = p.geste, frap = ge && s.tr - ge.t < 0.12 && !E.calme ? 1 - (s.tr - ge.t) / 0.12 : 0;
      const o = { a: p.id === "R" ? O : "#9C7BEA", b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[p.id === "R" ? 1 : 2], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: N, num: "1", logo: 1.35, regard: [0, -0.5], raq: p.id === "R" ? Y : P, frap }, direct = moi || ge, b = figurine(p.id, q, p.capV, j, o, direct); souffle(p, b && ge && s.tr - ge.t < 0.2 ? b.rac : null, dt, "255,244,200");
    }
    function eux(p, i, dt) {
      const J = p.qui, pl2 = s.plan && s.plan.o === p && s.ph === "part" && !s.plan.rate ? s.plan : null, av = pl2 ? (pl2.c.t - s.v.t) / T.tv : null, cap0 = Math.PI + borne((s.v && !s.v.sol ? s.v.x - p.x : 0) * -0.1, -0.45, 0.45); let nom = "pret", vif = 15; p.marche = false;
      if (s.ph === "serv" && s.serveur === p) { nom = "sert"; vif = 14; } else { const f = frappe(p, p.capV || cap0, av !== null && av < 0.5 ? Math.max(0, av) : null, pl2 && pl2.k === "haut", pl2 && pl2.type === "smash" ? 1 : pl2 && pl2.k === "bas" ? 2 : 0); if (f) { [nom, vif] = f; p.marche = !p.geste && !(p.y > 0.02); } else if (/res|fin/.test(s.ph) && p.humeur) nom = p.humeur > 0 ? "joie" : "triste"; else p.marche = true; }
      p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : 0; p.capV = p.capV === undefined ? cap0 : p.capV + (cap0 - p.capV) * (1 - Math.exp(-dt * 9)); const dy = basculer(p, p.capV, dt), j = poser2(p, nom, dt, vif, p.capV), q = { x: p.x, z: p.z, y: p.y + p.hop + dy, bas: p.bas }, l = s.v ? proj(s.v.x, s.v.y, s.v.z) : [180, 300], m = proj(p.x, 1.8, p.z), n = Math.hypot(l[0] - m[0], l[1] - m[1]) || 1, ge = p.geste, frap = ge && s.tr - ge.t < 0.12 && !E.calme ? 1 - (s.tr - ge.t) / 0.12 : 0;
      const o = { a: J.a, b: J.b, short: J.bas, peau: J.peau, coif: J.coif, coiffe: J.coiffe, masque: J.masque, cravate: J.cravate, pied: "#FFFFFF", chaus: "#FFFFFF", genou: N, num: "", regard: [(l[0] - m[0]) / n, (l[1] - m[1]) / n], humeur: /res|fin/.test(s.ph) ? p.humeur : 0, raq: J.neon ? "#FF5FD0" : J.b === "#FFFFFF" ? R : J.b, frap, K: 1.13 }, b = figurine(p.id, q, p.capV, j, o, ge || p.pp || av !== null && av < 0.3); souffle(p, b && ge && s.tr - ge.t < 0.2 ? b.rac : null, dt, "255,190,170");
    }

    /* --- Le volant : bouchon devant, il se retourne après la frappe puis se stabilise ; sa traînée change de couleur avec la vitesse --- */
    const CHAUD = v => v > 34 ? "255,92,70" : v > 22 ? "255,150,60" : v > 12 ? "255,226,120" : "255,255,255";
    function volant(b, dt, secondaire) {
      const p = proj(b.x, b.y, b.z), v = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0), f = b.vx !== undefined ? 0.02 : 0, q = proj(b.x + (b.vx || 0) * f, b.y + (b.vy || 0) * f, b.z + (b.vz || 0) * f), dx = (q[0] - p[0]) / (q[2] / p[2]), dy = q[1] - p[1], a = v > 0.3 ? Math.atan2(dy, dx) : b.a || 1.4, L = Math.max(13, p[2] * 0.36), sup = b.sup;
      if (!secondaire) { trace.push([b.x, b.y, b.z, v, b.n]); while (trace.length > 16 || trace.length && trace[0][4] !== b.n) trace.shift(); const Q = trace.map(t => proj(t[0], t[1], t[2])), n = Q.length;
        if (n > 2 && v > 7 && !E.calme) { ctx.save(); for (const [e, al] of sup ? [[1.5, 0.4], [0.9, 0.85], [0.36, 0.95]] : [[0.62, 0.45], [0.28, 0.75]]) { const D2 = []; ctx.fillStyle = "rgba(" + (e < 0.37 ? "255,255,255" : sup ? "255,205,60" : CHAUD(trace[Math.max(0, n - 4)][3])) + "," + al + ")"; ctx.beginPath(); for (let i = 0; i < n; i++) { const w = Q[Math.min(n - 1, i + 1)], u = Q[Math.max(0, i - 1)], d = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, l = L * 0.5 * e * i / n, nx = -(w[1] - u[1]) / d, ny = (w[0] - u[0]) / d; ctx.lineTo(Q[i][0] + nx * l, Q[i][1] + ny * l); D2.push([Q[i][0] - nx * l, Q[i][1] - ny * l]); } D2.reverse().forEach(z => ctx.lineTo(z[0], z[1])); ctx.fill(); } ctx.restore(); } }
      if (LI.neon || sup) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], L * 1.7, sup ? "255,205,60" : "190,150,255", sup ? 0.8 : 0.5); ctx.restore(); }
      const t = b.t || 9, vrille = v > 0.3 && t < 0.3 && !E.calme ? Math.PI * Math.exp(-t * 15) * Math.cos(t * 42) : 0, rac = v > 0.3 ? mel(0.62, 1, borne(Math.hypot(dx, dy) / Math.max(0.01, v * f * p[2]) * 1.2, 0, 1)) : 1; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a + vrille); ctx.drawImage(E.vol, -L * 0.98, -L * 0.45, L * 1.35 * rac, L * 0.9); ctx.restore();
    }
    function ombreVolant(b) { const k = borne(1 - b.y / 7, 0.35, 1); disque(b.x, b.z, 0.2 * (1.3 - 0.4 * k), "rgba(" + (LI.neon ? "160,255,240," + 0.6 * k : LI.teinte + "," + 0.6 * k) + ")"); if (s.ph === "vient" && b.y > 1 && !E.carte) { const p = proj(b.x, 0, b.z), q = proj(b.x, b.y, b.z); ctx.strokeStyle = "rgba(255,251,242,.42)"; ctx.lineWidth = 1.3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); } }

    /* --- Éclats, ondes, plumes --- */
    const gerbe = (x, y, z, n, c, v, d, r) => { if (E.calme || E.leger) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = h() * 6.3, w = v * (0.25 + h() * 0.75); grains.push({ x, y: y + 0.05, z, vx: Math.cos(a) * w * 0.6, vz: Math.sin(a) * w * 0.6, vy: 0.9 + h() * v * 1.1, a: 1, d: d || 0.7, r: (r || 1) * (0.022 + h() * 0.04), c }); } }, onde = (x, y, z, d, r, c, etoile, ret) => ondes.push({ x, y, z, t: -(ret || 0), d, r, c, etoile: etoile && !E.calme });
    const plumer = (x, y, z, n) => { if (E.calme) return; for (let i = 0; i < (E.leger ? 2 : n); i++) plumes.push({ x, y, z, vx: (h() - 0.5) * 2.4, vy: 0.6 + h() * 1.6, vz: (h() - 0.5) * 1.6, a: h() * 6.3, w: (h() - 0.5) * 9, t: 0 }); };
    function etincelles(dt) {
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.vy -= 7.5 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a -= dt / g.d; if (g.a <= 0 || g.y < 0) { grains.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z), r = Math.max(0.8, p[2] * g.r); ctx.fillStyle = "rgba(" + g.c + "," + Math.min(1, g.a * 1.5) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fill(); }
      for (let i = plumes.length - 1; i >= 0; i--) { const g = plumes[i]; g.t += dt; g.vy += (-0.7 - g.vy) * 3 * dt; g.vx *= 1 - 2 * dt; g.x += (g.vx + Math.sin(g.t * 5 + g.a) * 0.5) * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a += g.w * dt; if (g.y < 0.03 || g.t > 1.8) { plumes.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z), l = p[2] * 0.085; ctx.save(); ctx.globalAlpha = borne(3 * (1.8 - g.t), 0, 1); ctx.translate(p[0], p[1]); ctx.rotate(g.a); ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = N; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(0, 0, l, l * 0.34, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); }
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i]; o.t += dt; const u = o.t / o.d; if (u >= 1) { ondes.splice(i, 1); continue; } if (u < 0) continue; const p = proj(o.x, o.y, o.z), c = "rgba(" + o.c + "," + (1 - u) * 0.9 + ")"; if (o.y < 0.2) disque(o.x, o.z, o.r * doux(u) + 0.12, null, c, 4 * (1 - u) + 0.8); else { ctx.strokeStyle = c; ctx.lineWidth = 3.4 * (1 - u) + 0.6; ctx.beginPath(); ctx.arc(p[0], p[1], p[2] * (0.16 + o.r * doux(u)), 0, 6.3); ctx.stroke(); if (o.etoile) for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r1 = p[2] * (0.24 + o.r * u), r2 = r1 + p[2] * 0.34 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1); ctx.lineTo(p[0] + Math.cos(a) * r2, p[1] + Math.sin(a) * r2); ctx.stroke(); } } }
    }

    /* --- La jauge de l'instant, contre votre joueur ; le nom du coup, près de la raquette --- */
    function jauger() {
      if (s.ph !== "vient" || !s.pr) return; const e = ecartS(s), D = 0.62, a = s.R; if (e < -0.4 && !s.vise || e > D / 2) return; const f = REG.pile * T.fen / D, u = borne(0.5 + e / D, 0, 1), c = proj(a.x, a.y + 1.35, a.z), sens = c[0] < 92 ? 1 : -1, R0 = Math.min(66, c[2] * 0.92), vert = Math.abs(e) <= REG.pile * T.fen; ctx.save(); ctx.globalAlpha = s.vise ? 1 : 0.6; if (vert && !E.calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, c[0], c[1], R0 * 1.5, VERT, 0.2); ctx.restore(); } jauge(ctx, c[0] + sens * 10, c[1], R0, sens, [[0.5 - f, 0.5 + f]], u, null, Math.min(0.92, 0.5 + REG.bon * T.fen / D + 0.12)); ctx.restore();
      if (s.vise && promis && !E.carte) { const p = proj(a.x, a.y + 2.75, a.z), m = proj(a.x, a.y + 2.2, a.z); crier(NOMS[promis.g], borne(m[0] - sens * 34, 50, W - 50), borne(p[1] - 4, 74, 560), 17, s.arme && promis.g === "smash" ? "#FFD23E" : COUL[promis.g]); }
    }
    const ENCRE = "rgba(28,10,70,.92)";
  function machine(g, s, logo, L, calme) {
    const r = s.robot, [x, y, k] = proj(r.x, 0, r.z), pat = s.T.mode === "patron", e = k * (pat ? 1.15 : 0.85), feu = s.tr - r.feu, tch = s.tr - r.coup, sec = tch < 0.3 && !calme ? Math.sin(tch * 70) * 2.4 * (1 - tch / 0.3) : 0, bas = pat ? s.pour / s.T.but : 0; g.save(); g.translate(x + sec, y); g.fillStyle = "rgba(10,2,40,.42)"; g.beginPath(); g.ellipse(0, 1, e * 0.95, e * 0.2, 0, 0, 6.3); g.fill();
    g.lineWidth = 1.4; g.strokeStyle = ENCRE; for (const d of [-0.55, 0.55]) { g.fillStyle = "#1B1238"; g.beginPath(); g.ellipse(d * e, -e * 0.16, e * 0.13, e * 0.18, 0, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#8E93AE"; g.beginPath(); g.ellipse(d * e, -e * 0.16, e * 0.05, e * 0.07, 0, 0, 6.3); g.fill(); }
    // La trémie pleine de volants.
    g.fillStyle = "rgba(220,235,255,.55)"; g.beginPath(); g.moveTo(-e * 0.42, -e * 1.95); g.lineTo(e * 0.42, -e * 1.95); g.lineTo(e * 0.24, -e * 1.35); g.lineTo(-e * 0.24, -e * 1.35); g.closePath(); g.fill(); const reste = Math.ceil(9 * (1 - s.servis / s.T.sur)); for (let i = 0; i < reste; i++) { const a = -e * 0.24 + (i % 5) * e * 0.12, b = -e * (1.5 + 0.17 * Math.floor(i / 5)); g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(a, b); g.lineTo(a - e * 0.08, b - e * 0.15); g.lineTo(a + e * 0.08, b - e * 0.15); g.fill(); g.fillStyle = O; g.beginPath(); g.arc(a, b, e * 0.045, 0, 6.3); g.fill(); } g.beginPath(); g.moveTo(-e * 0.42, -e * 1.95); g.lineTo(e * 0.42, -e * 1.95); g.lineTo(e * 0.24, -e * 1.35); g.lineTo(-e * 0.24, -e * 1.35); g.closePath(); g.stroke();
    const c1 = pat ? ["#7A1F2E", bas > 0.5 ? "#FF5A3C" : "#E0503A", "#6B1A2A"] : ["#2B4C8C", "#7FA6E4", "#25407A"]; g.fillStyle = deg(g, -e * 0.68, 0, e * 0.68, 0, c1); g.beginPath(); g.roundRect(-e * 0.68, -e * 1.4, e * 1.36, e * 1.2, e * 0.16); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.roundRect(-e * 0.6, -e * 1.34, e * 1.2, e * 0.14, e * 0.07); g.fill();
    if (pat) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "#1B1238" : "#FFD84A"; g.fillRect(-e * 0.66 + i * e * 0.22, -e * 0.34, e * 0.22, e * 0.1); }
    ecusson(g, logo, -e * 0.42, -e * 0.62, e * 0.17, pat ? Y : C); g.fillStyle = "#1B1238"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.29, 0, 6.3); g.fill(); g.fillStyle = "#4A4270"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.22, 0, 6.3); g.fill(); g.fillStyle = feu < 0.12 ? "#FFF3C0" : "#0B0626"; g.beginPath(); g.arc(e * 0.05, -e * 0.86, e * 0.16, 0, 6.3); g.fill(); if (feu < 0.2) halo(g, e * 0.05, -e * 0.86, e * 0.9, "255,230,150", 0.8 * (1 - feu / 0.2));
    if (pat) { for (const d of [-1, 1]) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(d * e * 0.33 + e * 0.02, -e * 1.14, e * 0.12, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = bas > 0.5 ? R : N; g.beginPath(); g.arc(d * e * 0.33 + e * 0.02 + r.sens * e * 0.03, -e * 1.12, e * 0.055, 0, 6.3); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 2; g.beginPath(); g.moveTo(d * e * 0.18, -e * 1.2); g.lineTo(d * e * 0.46, -e * 1.33); g.stroke(); } const al = calme ? 0.7 : 0.5 + 0.5 * Math.sin(s.t * (3 + 4 * bas)); halo(g, 0, -e * 2.05, e * 1.5, "255,80,50", 0.55 * al); g.fillStyle = "#FF6B4A"; g.beginPath(); g.arc(0, -e * 1.98, e * 0.12, Math.PI, 0); g.fill(); g.stroke(); if (bas > 0.45 && !calme) for (let i = 0; i < 4; i++) { const u = (s.t * 0.7 + i / 4) % 1; g.fillStyle = "rgba(60,50,80," + 0.4 * (1 - u) + ")"; g.beginPath(); g.arc(-e * 0.5 + Math.sin(u * 5 + i) * 4, -e * (1.4 + u * 1.3), e * (0.08 + 0.22 * u), 0, 6.3); g.fill(); } } g.restore();
  }
  // Le bac allumé : une caisse basse et sa colonne de lumière.
    /* --- Une image du match --- */
    function peindreTout(dt) {
      nImage++; tv += dt; eclat = Math.max(0, eclat - dt * 1.5); joie = Math.max(0, joie - dt * 0.75); secousse = Math.max(0, secousse - dt * 3.4); const dj = dt * (s.ph === "vient" && s.vise ? Math.max(0.55, allure(s)) : s.gel > 0 ? 0.1 : 1);
      fond(); allumees(); anneau(); reperes(); const b = s.v && !s.v.sol ? s.v : null; for (const p of s.O) { reflet(p, p.qui.a); ombre(p, 1.1); } for (const p of s.nous) { reflet(p, O); ombre(p, 1); } if (b) ombreVolant(b); for (const f of s.files) ombreVolant(f); viseur();
      const L = s.O.map((p, i) => [p.z, () => eux(p, i, dj)]).concat(s.nous.map((p, i) => [p.z, () => nous(p, i, dj)])); L.push([0, filet]); if (s.robot) L.push([s.robot.z, () => machine(ctx, s, E.logo, LI, E.calme)]); if (b) L.push([b.z, () => volant(b, dt)]); for (const f of s.files) L.push([f.z, () => volant(f, dt, 1)]); if (s.ph === "serv" && s.serveur) { const o = s.serveur, c = o.z < 0 ? 1 : -1; L.push([o.z + 0.3 * c, () => volant({ x: o.x + 0.05 * c, y: 1.25, z: o.z + 0.5 * c, a: 1.6 }, dt, 1)]); }
      if (s.v && s.v.sol && s.ph === "res") L.push([s.v.z, () => { const p = proj(s.v.x, 0.06, s.v.z), l = Math.max(12, p[2] * 0.34); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(0.5); ctx.drawImage(E.vol, -l, -l * 0.45, l * 1.35, l * 0.9); ctx.restore(); }]); L.sort((u, v) => v[0] - u[0]); for (const q of L) q[1](); etincelles(dt);
      // La vitesse du smash, à côté du volant, le temps de la lire.
      if (vit && tv - vit.t < 0.95 && !E.carte) { const p = proj(vit.x, 0.1, -0.9), u = tv - vit.t, e = E.calme ? 1 : u < 0.1 ? 0.6 + 5 * u : 1.1 - Math.min(0.1, u - 0.1); ctx.globalAlpha = borne((0.95 - u) * 5, 0, 1); crier(vit.v + " km/h", p[0], borne(p[1], 92, 560), 19, vit.sup ? "#FFD23E" : "#FFB27A", e); ctx.globalAlpha = 1; }
    }
    // Ce que le match vient de vivre, en lumière et en éclats.
    function vivre(e) {
      const { nom, x, y, z, q } = e, bl = "255,255,255", b = s.v;
      if (nom === "frappe") { const c = q === 3 ? "255,205,60" : q === 2 ? VERT : bl; onde(x, y, z, q === 3 ? 0.5 : 0.34, q === 3 ? 1 : q === 2 ? 0.55 : 0.32, c, q > 1); if (b && b.type === "smash") { vit = { t: tv, x: mel(x, b.x, 0.5), z: 0, v: b.kmh, sup: b.sup }; if (q > 1) { plumer(x, y, z, q === 3 ? 7 : 4); if (!E.calme) secousse = Math.max(secousse, q === 3 ? 0.55 : 0.28); } } if (b && b.plonge) gerbe(x, 0, z, 16, LI.grain, 2.2); if (q === 3) { eclat = E.calme ? 0 : 0.7; eclatC = "255,205,60"; } s.cineF = 0; }
      else if (nom === "frappeA") onde(x, y, z, 0.3, q > 1 ? 0.6 : 0.3, q > 1 ? "255,150,110" : bl, q > 1); else if (nom === "service") onde(x, y, z, 0.3, 0.3, bl); else if (nom === "saut") { gerbe(x, 0, z, 8, LI.grain, 1.4); onde(x, 0, z, 0.4, 0.6, bl); } else if (nom === "armeA") onde(x, y, z, 0.35, 0.7, "255,150,110"); else if (nom === "pret") onde(x, y, z, 0.6, 1.4, "255,205,60", 1); else if (nom === "pench") onde(x, 0, z, 0.35, 0.7, "255,160,220");
      else if (nom === "sol") { onde(x, 0, z, 0.45, 0.5 + 0.4 * (q || 0), bl); gerbe(x, 0, z, q ? 18 : 8, LI.grain, q ? 2.4 : 1.3); } else if (nom === "tir") onde(x, y, z, 0.3, 0.5, "255,230,150"); else if (nom === "bien") { onde(x, y > 2 ? y : 0, z, 0.5, 0.9, q ? VERT : SOLEIL, q); eclat = E.calme ? 0 : Math.max(eclat, 0.3); eclatC = LI.lum; joie = Math.max(joie, 0.5); } else if (nom === "touche") { gerbe(x, y, z, 20, "255,190,90", 3, 0.7, 1.2); onde(x, y, z, 0.45, 0.9, SOLEIL, 1); if (!E.calme) secousse = 0.4; joie = Math.max(joie, 0.7); }
      else if (nom === "pour") { joie = 1; eclat = E.calme ? 0 : Math.max(eclat, q === 3 ? 0.9 : 0.5); eclatC = LI.lum; onde(x, 0, z, 0.6, q > 1 ? 1.7 : 1, SOLEIL, 0, 0.05); if (q > 1) { plumer(x, 0.4, z, 5); gerbe(x, 0, z, 20, "255,214,110", 3, 0.9, 1.3); if (!E.calme) secousse = Math.max(secousse, q === 3 ? 0.7 : 0.4); s.cineF = x || 0.01; } } else if (nom === "perdu") onde(x, 0, z, 0.5, 0.9, "255,140,110"); else if (nom === "clos" && q) joie = 1.6;
      if (b && b.filet && nom === "sol") { netT = tv; netX = x; netF = 1; }
    }
    return { sur: c => { ctx = c; }, sousCarte: (p, v) => { const q = sous(OPT, () => proj(p[0], p[1], p[2])); return [80 + (q[0] - v[0]) * v[2], 60 + (q[1] - v[1]) * v[2]]; }, cadrer, peindreTout, vivre, jauger, crier, disque, OPT, pres: () => pres, tv: () => tv, eclat: () => [eclat, eclatC], feter: () => { joie = 1.6; }, promis: () => promis };
  }

  /* ================= Les règles illustrées (contrat : outils/arcade/CONTRAT.md) =================
     Chaque carte rejoue un vrai bout de match, en petit : même cœur, mêmes dessins, un doigt qui suit un scénario écrit d'avance. Tout se déduit de
     l'instant : même graine, mêmes gestes, donc même image. v : [x, y, grossissement], la part de l'écran montrée ; vue : cadrage imposé à la caméra. */
  const entre = (t, a, b) => doux((t - a) / (b - a));
  function doigtR(g, x, y, bas, de) { g.save(); g.lineCap = "round"; if (de) for (const [c, l] of [["rgba(38,7,109,.5)", 7], ["rgba(255,251,242,.85)", 3.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(de[0], de[1]); g.lineTo(x, y); g.stroke(); } if (bas) { g.fillStyle = "rgba(255,251,242,.35)"; g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.stroke(); } g.fillStyle = "rgba(255,251,242," + (bas ? 1 : 0.8) + ")"; g.strokeStyle = "#5B2FC9"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, bas ? 7 : 10, 0, 6.3); g.fill(); g.stroke(); g.restore(); }
  function verdict(g, x, y, bon, k) { if (k <= 0) return; k = Math.min(1, k); g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = bon ? "#1E8255" : "#B93223"; g.strokeStyle = "#FFFBF2"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 12, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 3.6; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-5, 0.5); g.lineTo(-1.4, 4.4); g.lineTo(5.6, -4.4); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore(); }
  function carte(titre, texte, n, o) {
    let st = null; const D = o.D || 3; return { titre, texte, dessin: (g, L, H2, sec) => {
      if (o.A) { const t = (sec % D + D) % D, d = D / o.A.length, i = Math.min(o.A.length - 1, Math.floor(t / d)); o.A[i].dessin(g, L, H2, t - i * d); return; }
      const t = (sec % D + D) % D, m = marque(), v = o.v || [180, 380, 0.44]; if (!st || t < st.t) { const s = creer(n, 11); s.ph = "pause"; engager(s); o.prep(s); st = { s, t: 0, u: 0, f: null }; st.E = { ctx: g, leger: 0, calme: false, carte: true, bas: v[1] + 62 / v[2], vue: o.vue }; st.th = theatre(s, st.E); st.E.dec = peindre(s.T.lieu, 0, true); st.E.logo = null; st.E.vol = m.vol; st.th.cadrer(0, true); jouerCarte(st, o, o.des || 0); st.th.cadrer(0, true); }
      const dt = t - st.t; st.t = t; jouerCarte(st, o, (o.des || 0) + t); const { s, th, E } = st; th.sur(g); E.logo = m.pret ? m.im : null; E.vol = m.vol; E.dec = peindre(s.T.lieu, 0, true);
      g.save(); g.beginPath(); g.rect(0, 0, L, H2); g.clip(); g.translate(L / 2, H2 / 2); g.scale(v[2], v[2]); g.translate(-v[0], -v[1]); CAM = th.OPT; for (const e of s.evt.splice(0)) th.vivre(e); th.peindreTout(Math.max(0.001, Math.min(dt, 0.4))); th.jauger(); g.restore();
      const f = st.f; if (f) { const q = f.p ? th.sousCarte(f.p, v) : [f.x, f.y]; doigtR(g, q[0], q[1], f.bas, f.de && (f.p ? th.sousCarte(f.de, v) : f.de)); } if (o.sur) o.sur(g, s, st.u, st); if (s.ph === "res" || st.bon) verdict(g, 142, 18, st.bon || s.gagnant > 0, (s.ph === "res" ? s.tp : (st.u - st.bon) * 1.2 + 0.05) * 7); CAM = REF;
    } };
  }
  function jouerCarte(st, o, but) { const s = st.s; while (st.u < but - 1e-6) { st.u += PAS; st.f = o.geste(s, st.u, st) || null; if (s.ph !== "res" || s.tp < REG.res * 0.9) { s.acc = 0; pas(s, PAS + 1e-9); } if (Math.round(st.u / PAS) % 3 === 0) st.th.cadrer(PAS * 3); } }
  const H0 = [180, 376, 0.45];
  // Un échange : le volant vient (vient : type, x, z), le joueur part de « de », court, s'arme, vise (vise ; leurre d'abord, pour la feinte), lève à « ecart » secondes de
  // l'instant idéal. def : place des adversaires ; lent : ils n'y vont pas ; juge : coche dès la frappe.
  const echange = o => ({ D: 3, des: 0.35, vue: { z: -3.7, k: 54, y: 482, si: 0.46, F: 460, x: 0 }, ...o, prep(s) {
    s.T = Object.assign({}, s.T, { v: o.vite || 0.6, reac: o.vite ? 0.15 : 1.2, aim: 0, auto: 0, err: 0, suit: 3, lect: 0, fen: 1.3, ral: 0.36, vent: o.vent || 0, tv: 1.05 }); s.vent = s.ventC = o.vent || 0; const m = o.part ? s.part : s.moi; m.x = m.cx = o.de[0]; m.z = m.cz = o.de[1]; const D = o.def || [[0, 3.6]]; s.O.forEach((p, i) => { const d = D[i % D.length]; p.x = p.cx = p.hx = d[0]; p.z = p.cz = p.hz = d[1]; }); if (s.robot && o.def) s.robot.x = D[0][0];
    const a = s.robot || s.O[0], [k, x, z] = o.vient; s.v = { x: a.x, y: k === "smash" ? 2.6 : 1.6, z: a.z - 0.3 }; coup(s, 1, k, x, z, 2, { force: k === "smash" ? 0.55 : 1 }); if (o.bac) s.bac = Object.assign({ r: 0.95, t: -9 }, o.bac); if (o.ordre) { s.ordre = Object.assign({ cote: 0, fait: 0, t: 0 }, o.ordre); s.servis = 9; } if (o.arme) { s.arme = true; s.mult = 4; } if (o.mult) s.mult = o.mult; recevoir(s); if (o.part) s.R = s.part; s.org = { x: s.R.x, z: s.R.z }; if (o.avant) o.avant(s);
  }, geste(s, u, st) {
    if (s.ph === "vient" && s.v.de === 1 && !st.leve) {
      const S = s.pr.S, t0 = o.t0 || 0.45; if (u > t0 && !s.tenu && !st.leve) { poser(s, 0); if (o.part) s.R = s.part; s.org = { x: s.R.x, z: s.R.z }; s.tenuT = -9; } if (s.tenu && !s.vise) { const k = entre(u, t0 + 0.05, t0 + 0.5); s.gl = { x: 0, z: 0 }; glisser(s, (S.x - s.org.x) * k, (S.z - s.org.z) * k); }
      if (!st.x0) st.x0 = o.doigt || [S.x > 0.3 ? 38 : 122, 92]; const X0 = st.x0; if (s.vise) { if (!st.m0) st.m0 = { x: s.mire.x, z: s.mire.z, u }; const w = entre(u, st.m0.u + 0.12, st.m0.u + (o.tv || 0.5)), L2 = o.leurre, w2 = L2 ? entre(u, st.m0.u + 0.62, st.m0.u + 0.86) : 0, bx = L2 ? mel(L2[0], o.vise[0], w2) : o.vise[0], bz = L2 ? mel(L2[1], o.vise[1], w2) : o.vise[1]; s.bougeV = 1; s.mire = { x: mel(st.m0.x, bx, w), z: mel(st.m0.z, bz, w) }; s.cible = { x: s.mire.x, z: s.mire.z }; if (Math.hypot(s.mire.x - s.ancre.x, s.mire.z - s.ancre.z) > 0.35) s.ancre = { x: s.mire.x, z: s.mire.z, t: s.tr }; const P1 = [X0[0] + (s.mire.x - st.m0.x) * 8, X0[1] - (s.mire.z - st.m0.z) * 6]; if (ecartS(s) >= (o.ecart || 0)) { st.leve = u; st.pl = P1; s.appuis = 1; s.tenuT = -9; lever(s); if (o.juge) st.bon = u; return { x: P1[0], y: P1[1], bas: false }; } return { x: P1[0], y: P1[1], de: X0, bas: true }; }
      const p = u < t0 ? [s.R.x + 0.5, 0, s.R.z - 0.4] : null; if (p) return { p, bas: false }; return { p: [s.R.x + 0.1, 0, s.R.z - 0.35], de: [s.org.x + 0.1, 0, s.org.z - 0.35], bas: true };
    }
    if (st.leve && u - st.leve < 0.45) return { x: st.pl[0], y: st.pl[1] - (u - st.leve) * 26, bas: false }; return null;
  } });
  const REGLES = [
    n => [
      carte("Courez à l'anneau", "Glissez vers l'anneau : le volant retombe là.", n, echange({ des: 0.15, D: 2.4, v: [180, 456, 0.46], de: [-1.9, -2.6], vient: ["lob", 1.6, -5], vise: [1.5, 4], t0: 0.3 })),
      carte("Gardez le doigt posé", "À l'anneau, le bras s'arme et le joueur saute.", n, echange({ des: 0.8, D: 2.2, v: [180, 440, 0.52], de: [-0.9, -3.6], vient: ["lob", 0.3, -4.2], vise: [0.6, 4], t0: 0.5 })),
      carte("Glissez pour viser", "Le viseur court en face : cherchez le sol vide.", n, echange({ des: 1, D: 2.6, de: [-0.2, -3.9], vient: ["lob", 0.2, -4.2], vise: [-2, 4.2], def: [[1.4, 3.6]], tv: 0.62 })),
      carte("Levez au vert", "Jauge au vert : la frappe est pile.", n, echange({ des: 1.15, D: 2.4, de: [-0.2, -3.9], vient: ["lob", 0.2, -4.2], vise: [1.9, 4], def: [[-1.2, 3.8]] }))],
    n => [
      carte("Visez le bac", "Le bac allumé change à chaque volant.", n, echange({ des: 1, D: 2.1, de: [0, -3.8], vient: ["lob", 0.2, -4], vise: [1.84, 3.9], bac: { i: 3, x: 1.84, z: 3.9 }, tv: 0.6, juge: 1 })),
      carte("Choisissez la distance", "Au fond, dégagé ; au milieu, smash ; au filet, amorti.", n, { D: 5.1, A: [[0.3, 5.9, "fond"], [-1.4, 3.8, "milieu"], [1.2, 1.2, "court"]].map(([x, z]) => carte("", "", n, echange({ des: 1.35, D: 1.7, de: [0, -3.8], vient: ["lob", 0.2, -4], vise: [x, z], bac: { i: 0, x, z: z > 5 ? 5.7 : z }, tv: 0.4, juge: 1 }))) })],
    n => [
      carte("Visez contre le vent", "Il pousse le volant : la manche à air dit d'où.", n, echange({ des: 1, D: 3, de: [0, -3.8], vient: ["lob", 0.2, -4.2], vise: [-0.9, 5.9], vent: 0.75, def: [[-1.4, 2.4]], tv: 0.6 })),
      carte("Variez vos coups", "Pile et variés, ils montent à x4 : smash scellé !", n, echange({ des: 1.15, D: 2.5, de: [-0.2, -3.9], vient: ["lob", 0.2, -4.2], vise: [2, 4], arme: 1, def: [[-1.2, 3.8]] }))],
    n => [carte("Feintez", "Visez un côté : il part. Changez, puis levez.", n, echange({ des: 0.95, D: 2.9, de: [0, -3.8], vient: ["lob", 0.1, -4.2], leurre: [-2, 3.9], vise: [2, 3.9], def: [[0, 3.6]], tv: 0.3, ecart: 0.02 }))],
    n => [
      carte("Suivez l'ordonnance", "La bande dorée dit où viser.", n, echange({ des: 1, D: 2.1, de: [0, -3.8], vient: ["lob", 0.2, -4], vise: [0.6, 1.2], ordre: { type: "amorti" }, tv: 0.6, juge: 1 })),
      carte("Laissez descendre", "Pour le tendu, levez plus tard, à mi-hauteur.", n, echange({ des: 1.2, D: 2.1, de: [0, -3.8], vient: ["lob", 0.2, -4], vise: [1, 4.8], ordre: { type: "tendu" }, ecart: 0.17, juge: 1 }))],
    n => [carte("Remontez le smash", "Le volant arrive bas : visez loin, levez au vert.", n, echange({ des: 0, D: 2, de: [-0.6, -3.9], vient: ["smash", 0.4, -4.4], vise: [1.2, 6], t0: 0.05, tv: 0.2, juge: 1 }))],
    n => [carte("Choisissez votre côté", "Posez le doigt à droite : c'est votre partenaire.", n, echange({ des: 0.2, D: 3, part: 1, de: [1.45, -3.5], vient: ["lob", 1.9, -4.2], vise: [0, 4], def: [[-1.7, 3.6], [1.8, 3.6]], doigt: [122, 92] }))],
    n => [carte("Cherchez les lignes", "Un volant sur la ligne vaut plus cher.", n, echange({ des: 1, D: 2.9, de: [0, -3.8], vient: ["lob", 0.2, -4.2], vise: [2.42, 4.4], def: [[-1, 3.6]], tv: 0.6 }))],
    n => [carte("Visez le capot", "Seuls le smash et le tendu lui font mal.", n, echange({ des: 1, D: 2.1, de: [0, -3.8], vient: ["lob", 0.2, -4], vise: [0.8, 4.3], def: [[0.8, 4.5]], tv: 0.6, juge: 1 }))],
    n => [carte("Rabattez", "Volant trop haut au filet : frappez-le vers le sol.", n, echange({ des: 0.35, D: 2.6, v: [180, 392, 0.45], vue: { z: -1.75, k: 62, y: 480, si: 0.5, F: 480, x: 0 }, de: [-1, -1.9], vient: ["lob", 0.4, -1.9], vise: [1.4, 1.8], def: [[-0.8, 1.7]], t0: 0.4 }))],
    n => [carte("Passez entre eux", "Au milieu, chacun laisse le volant à l'autre.", n, echange({ des: 1, D: 2.8, de: [0.4, -3.8], vient: ["lob", 0.6, -4.2], vise: [0, 4.2], def: [[-1.7, 3.7], [1.7, 3.7]], tv: 0.6 }))],
    n => [carte("Tenez bon", "Elle renvoie tout : visez loin, et revenez au centre.", n, echange({ des: 0.6, D: 3, de: [-1.6, -3.4], vient: ["lob", 1.5, -4.8], vise: [-1.6, 6], def: [[0.4, 3.6]], vite: 5, juge: 1 }))],
  ];
  const FAITES = {}; function regles(n) { n = Math.max(0, Math.floor(n) || 0); if (FAITES[n]) return FAITES[n]; return FAITES[n] = REGLES[tour(n).i](n).slice(0, n < NIVEAUX.length ? 4 : 1); }

  // Le palier d'allègement atteint : le niveau suivant repart un cran au-dessus, pour ne pas ramer de nouveau deux secondes.
  let PALIER = 0;
  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), n0 = Math.max(0, opt.niveau | 0), s = creer(opt.niveau, opt.graine || PharmacoSocle.graineNiveau("badminton", n0, TIRAGES[n0]), opt.elan), T = s.T, LI = LIEUX[T.lieu], police = "800 12px 'Bricolage Grotesque'";
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), su = opt.memoire = opt.memoire || {}, im = marque(); s.retards = su.badRetards = su.badRetards || []; if (s.retards.length) s.cal = borne(s.retards.reduce((a, b) => a + b, 0) / (s.retards.length + 3), -0.015, 0.03);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le badminton des bouchons. " + T.titre + ". " + T.objectif + ". Glissez pour courir jusqu'à l'anneau. Gardez le doigt posé : le bras s'arme, glissez à peine pour viser, levez quand la jauge est verte. Haut et loin, dégagé ; haut et à mi-terrain, smash ; près du filet, amorti. Au clavier : flèches pour courir, Espace tenue pour armer, flèches pour viser, Espace relâchée pour frapper.");
    const E = { ctx, dec: peindre(T.lieu, cv.width / W), leger: Math.max(0, PALIER - 1), calme, logo: im.pret ? im.im : null, vol: im.vol }, th = theatre(s, E), { crier, OPT } = th; let clos = false, arrete = false, minuterie = 0, direct = -1, garde = 1, lent = 0, avant = performance.now(), multT = -9, multV = s.mult, coeurT = 0, annonce = "", annonceT = -9, nb = -1, pretVu = im.pret;
    if (opt.espion) opt.espion(s, (x, y, z) => sous(OPT, () => proj(x, y, z)), th);   // pour le banc d'essai : l'état du match, en lecture
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { if (!arrete) E.dec = peindre(T.lieu, cv.width / W); }, () => {});
    const confettis = [], poussieres = [], h = hasard(7), touches = {}; for (let i = 0; i < 40; i++) poussieres.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    const son = (f, ...a) => { try { if (window.PharmacoBilan && PharmacoBilan[f]) PharmacoBilan[f](...a); } catch (e) { } }, pt3 = (x, y, z) => sous(OPT, () => proj(x, y, z));

    /* --- En haut : les points du match, ou le compte de l'épreuve --- */
    function tableau() {
      ctx.fillStyle = "rgba(28,5,85,.82)"; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 32, 16); ctx.fill(); ctx.save(); ctx.translate(26, 24); ctx.rotate(1.9); ctx.drawImage(E.vol, -15, -8.5, 25.5, 17); ctx.restore(); const g = s.pour >= T.but; texte(ctx, s.pour + "", 42, 25, 23, g ? "#5CF0A0" : Y, "left"); ctx.font = "800 23px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(s.pour + "").width; texte(ctx, "/ " + T.but, 48 + l, 26, 14, C, "left");
      const rond = (x, on, croix) => { ctx.beginPath(); ctx.arc(x, 24, 7.6, 0, 6.3); ctx.fillStyle = on ? (croix ? "#E2543F" : "#5CF0A0") : "rgba(255,251,242,.2)"; ctx.fill(); if (on && croix) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 3, 21); ctx.lineTo(x + 3, 27); ctx.moveTo(x + 3, 21); ctx.lineTo(x - 3, 27); ctx.stroke(); } }, e = 20;
      if (T.duel) { for (let i = 0; i < T.eux; i++) rond(W - 26 - (T.eux - 1 - i) * e, i < s.contre, 1); const q = s.O[0].qui.nom.replace(/^(la |le |l')/, ""); texte(ctx, T.duo ? "Pervenche et If" : q[0].toUpperCase() + q.slice(1), W - 26 - (T.eux - 1) * e - 15, 25, 12, C, "right"); }
      else if (T.vies) { for (let i = 0; i < T.vies; i++) rond(W - 26 - (T.vies - 1 - i) * e, i >= s.vies, 1); texte(ctx, "volants", W - 26 - (T.vies - 1) * e - 15, 25, 12, C, "right"); }
      else { const o = s.ordre, r = Math.max(0, T.sur - s.servis + (s.v && s.v.de ? 1 : 0)); if (o && T.mode === "dictee" && !o.fait) texte(ctx, (o.cote < 0 ? "◀ " : "") + NOMS[o.type === "contre" ? "amorti" : o.type] + (o.cote > 0 ? " ▶" : ""), 190, 25, 18, "#FFE27A"); texte(ctx, "reste " + r, W - 22, 25, 12, C, "right"); }
    }
    function motVif() { const m = s.mot; if (!m || clos) return; const t = s.tr - m.t0, d = m.c === 0 ? 0.6 : m.c === 2 ? 0.95 : 0.8; if (t > d || t < 0) return; const p = pt3(m.x, m.y, m.z), e = calme ? 1 : t < 0.12 ? 0.6 + 4.2 * t : 1.1 - Math.min(0.1, (t - 0.12) * 0.8); ctx.save(); ctx.globalAlpha = borne((d - t) * 6, 0, 1); crier(m.t, p[0], borne(p[1] - (calme ? 0 : 10 * t), 66, 590), m.c === 2 ? 31 : m.c < 0 ? 25 : 21, m.c === 2 ? "#FFE27A" : m.c === 1 ? "#5CF0A0" : m.c < 0 ? "#FF9C86" : "#FFFFFF", e); if (m.g) { const l = /,/.test(m.prime) ? 128 : 72; crier("+" + m.g + m.prime, borne(p[0], l, W - l), borne(p[1] - (calme ? 0 : 10 * t), 66, 590) + 30, 21, "#5CF0A0", e); } ctx.restore(); }
    // Le multiplicateur, aux pieds de votre joueur ; il saute quand il monte ; plein, le smash scellé attend.
    function multiplicateur() { if (s.mult !== multV) { if (s.mult > multV) multT = th.tv(); multV = s.mult; } if (s.mult <= 1 || clos || s.ph === "res") return; const a = s.R, sg = a.x > 0.6 ? -1 : 1, p = pt3(a.x + sg * 0.85, 0.2, a.z), e = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - (th.tv() - multT) * 3); crier("x" + String(s.mult).replace(".", ","), borne(p[0], 26, W - 26), borne(p[1], 60, H - 16), 14 + 3 * (s.mult - 1), s.mult >= 4 ? "#FFD23E" : "#8FE3FF", e); }
    // L'aide : un mot et un doigt, jusqu'au premier geste réussi, puis plus jamais de la partie.
    function aider() {
      if (clos || s.ph !== "vient" || !s.pr.S) return; const tv = th.tv(), doigtAide = (t, x, y, bas) => { const u = calme ? 0 : Math.abs(Math.sin(tv * 5)), r = bas ? 11 : 13 - 3 * u; ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); crier(t, x, y + 28, 20, "#FFFFFF"); }, d = loinS(s), e = ecartS(s), x0 = s.R.x < 0 ? 270 : 90;
      if (T.duo && !(su.badDuo > 1)) { if (!s.tenu && !s.choisi) doigtAide("Ici", s.pr.S.x < 0 ? 80 : 280, 560); return; }
      if (!(su.badFrappe > 1)) { if (!s.vise && d > REG.pres) { const p = pt3(s.R.x, 0, s.R.z), q = pt3(s.pr.S.x, 0, s.pr.S.z), u = calme ? 1 : tv * 1.1 % 1; doigtAide(tactile ? "Glissez" : "Courez", mel(p[0], q[0], doux(u)), Math.min(H - 44, mel(p[1], q[1], doux(u)) + 14), true); } else if (!s.tenu) doigtAide(tactile ? "Posez" : "Appuyez", x0, 540); else doigtAide(Math.abs(e) <= REG.pile * T.fen * 1.3 ? (tactile ? "Levez !" : "Lâchez !") : "Tenez", x0, 540, true); return; }
      if (T.feinte && T.n < 5 && !(su.badFeinte > 2) && s.vise && s.pench && s.cible.x * s.pench.x > 0 && e < 0) doigtAide("Changez !", x0, 540, true);
    }

    /* --- La lumière et l'air du lieu --- */
    function lumiere() {
      const [e, c] = th.eclat(), w = calme ? 0 : th.tv(), p3 = th.pres(); if (e > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, 180, 240, E.leger ? 190 : 330, c, 0.28 * e); ctx.restore(); } if (p3 > 0.25 && !E.leger) { const a = Math.min(0.3, p3 * 0.3), g = ctx.createRadialGradient(180, 330, 210, 180, 330, 410); g.addColorStop(0, "rgba(" + LI.teinte + ",0)"); g.addColorStop(1, "rgba(" + LI.teinte + "," + a + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      if (calme) return; const n = E.leger ? 10 : 34; if (T.vent && s.vent) { ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; const d = s.vent > 0 ? 1 : -1, v = 90 + 170 * Math.abs(s.vent); ctx.beginPath(); for (let i = 0; i < 12; i++) { const f = poussieres[i], q = (f[0] + w * v * (0.7 + f[2] * 0.3)) % (W + 80), x = d > 0 ? q - 40 : W + 40 - q, y = 130 + f[1] * 0.6 % 420; ctx.moveTo(x, y); ctx.lineTo(x - d * (18 + 24 * Math.abs(s.vent)), y - 1); } ctx.stroke(); }
      else if (/gymnase|serre|reserve|zac/.test(T.lieu)) { ctx.fillStyle = "rgba(255,246,210," + (T.lieu === "zac" ? 0.8 : 0.5) + ")"; ctx.beginPath(); for (let i = 0; i < n; i++) { const f = poussieres[i], x = (f[0] + w * 4 * f[2]) % W, y = 60 + (f[1] * 0.7 + (T.lieu === "zac" ? w * 16 * f[2] : 10 * Math.sin(w * 0.6 + f[3]))) % 420; ctx.moveTo(x, y); ctx.arc(x, y, f[2] * 0.55, 0, 6.3); } ctx.fill(); }
    }
    function fiche() { ctx.fillStyle = "rgba(12,2,46,.62)"; ctx.fillRect(0, 0, W, H); const t0 = calme ? 1.2 : th.tv(); regles(T.n).slice(0, 4).forEach((c, i) => { const x = 14 + (i % 2) * 170, y = 70 + (i >> 1) * 206; ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, y, 162, 176, 12); ctx.fill(); ctx.save(); ctx.translate(x + 1, y + 1); c.dessin(ctx, 160, 120, t0); ctx.restore(); texte(ctx, c.titre, x + 81, y + 148, 12.5, N); }); CAM = OPT; crier(tactile ? "Touchez pour servir" : "Clic ou Espace pour servir", 180, 540, 20, Y); }

    /* --- Les commandes --- */
    // Un seul pouce, n'importe où : à la course, 34 pixels de glissé valent un mètre (l'aimant fait le reste) ; au viseur, 30 en largeur et 24 en profondeur.
    let doigt = null, tot = 0; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos || doigt || e.button > 0) return; if (s.ph === "fiche") { if (th.tv() > 0.4) lancer(s); return; } const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = { id: e.pointerId, x: p.x, y: p.y, mort: 0 }; poser(s, p.x < 165 ? -1 : p.x > 195 ? 1 : 0); };
    const bouge = e => {
      if (clos || !doigt || doigt.id !== e.pointerId) return; const p = pt(e), dx = p.x - doigt.x, dy = p.y - doigt.y; doigt.x = p.x; doigt.y = p.y;
      // À l'armement, la fin de la course ne doit pas emporter le viseur : les premiers pixels sont perdus.
      if (s.vise) { if (doigt.vise !== s.viseT) { doigt.vise = s.viseT; doigt.mort = 9; } const l = Math.hypot(dx, dy); if (doigt.mort > 0 || s.tr - s.viseT < 0.05) { doigt.mort -= l; return; } glisser(s, dx / 30, -dy / 24); } else glisser(s, dx / 34, -dy / 34);
    };
    const enHaut = e => { if (!doigt || doigt.id !== e.pointerId) return; doigt = null; s.lag = Math.min(0.09, (e.pointerType === "touch" ? 0.04 : 0.01) + borne((performance.now() - e.timeStamp) / 1000, 0, 0.04)); lever(s); };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }; let espace = false;
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; if (s.ph === "fiche") { if (esp && th.tv() > 0.4) lancer(s); return; } if (esp) { if (!espace) { espace = true; poser(s, 0); } return; } touches[k] = 1; };
    const leve = e => { delete touches[e.key]; if ((e.key === " " || e.key === "Enter") && espace) { espace = false; s.lag = 0.01; lever(s); } }, lache = () => { for (const k in touches) delete touches[k]; if (doigt || espace) { doigt = null; espace = false; lever(s); } }, non = e => e.preventDefault();
    const EC = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]], EF = [["keydown", enfonce], ["keyup", leve], ["blur", lache]]; for (const [t, f] of EC) cv.addEventListener(t, f); for (const [t, f] of EF) window.addEventListener(t, f); const retirer = () => { for (const [t, f] of EC) cv.removeEventListener(t, f); for (const [t, f] of EF) window.removeEventListener(t, f); };
    function commandes(dt) {
      if ((doigt || espace) && !s.tenu && s.ph === "vient" && s.v.t < 0.06) poser(s, 0);   // un doigt déjà posé vaut un doigt qui se pose
      const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dz = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); if (!dx && !dz) return; if (s.vise) glisser(s, dx * 4.6 * dt, dz * 5.4 * dt); else if (s.ph === "vient") glisser(s, dx * 5.5 * dt, dz * 5.5 * dt);
    }

    /* --- Une image --- */
    function dessiner(dt) {
      if (im.pret && !pretVu) { pretVu = true; E.logo = im.im; E.vol = im.vol; E.dec = peindre(T.lieu, cv.width / W); } if (th.tv() > garde) { garde = th.tv() + 1.5; const D = E.dec; if (perdu(D.fond, 300, (Y1 - 30) * D.K) || perdu(D.sol, 300, 300)) { for (const k in PEINTS) if (PEINTS[k] === D) delete PEINTS[k]; E.dec = peindre(T.lieu, cv.width / W); } if (perdu(E.vol, 144, 64)) E.vol = im.vol = spriteVolant(E.logo); }
      th.cadrer(dt); CAM = OPT; ctx.save(); th.peindreTout(dt); lumiere(); if (s.ph === "fiche") { fiche(); ctx.restore(); return; } if (!clos) { th.jauger(); aider(); multiplicateur(); } motVif(); if (!clos && th.tv() - annonceT < 1.1) crier(annonce, 180, 70, 21, annonce[0] === "D" ? "#FF9C86" : "#FFE27A");
      for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(th.tv() * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(th.tv() * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(th.tv() * 5 + c[4])) + 0.6); ctx.restore(); } tableau(); if (clos) crier(s.reussi ? "Lot libéré !" : "Lot refusé", 180, 180, 38, s.reussi ? "#5CF0A0" : "#FF9C86"); ctx.restore();
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, q } = e; th.vivre(e); if (window.PharmacoArcadeSon) { const v = s.v || s.files[s.files.length - 1]; PharmacoArcadeSon.evt(nom, { combo: s.serie, force: v && v.v0 && /^(frappe|service)/.test(nom) ? borne(v.v0 / 60, 0.1, 1) : 0.45 + (q || 0) * 0.19, cote: e.x / 3 }); } if (nom === "frappe") { const b = s.v || s.files[s.files.length - 1]; if (q) su.badFrappe = (su.badFrappe || 0) + 1; if (T.duo) su.badDuo = (su.badDuo || 0) + 1; if (b && b.feinte) su.badFeinte = (su.badFeinte || 0) + 1; vib(q === 3 ? "boum" : q === 2 ? "coup" : "tic"); const f = b ? borne(b.v0 / 60, 0.1, 1.2) : 0.5; son("note", 980 - 420 * f, 0, 0.03 + 0.05 * f, 0.1 + 0.16 * f, "square"); son("note", 180 - 60 * f, 0, 0.06 + 0.08 * f, 0.12 + 0.2 * f, "triangle"); if (q > 1) son("note", 1318, 0.03, 0.12, 0.07); }
        else if (nom === "frappeA") son("note", q > 1 ? 560 : 860, 0, 0.05, q > 1 ? 0.2 : 0.09, "square"); else if (nom === "service") son("note", 820, 0, 0.04, 0.08, "square"); else if (nom === "arme") vib("tic"); else if (nom === "saut") son("note", 1750, 0, 0.05, 0.035, "sawtooth"); else if (nom === "pour" || nom === "bien" || nom === "touche") { son("serie", s.serie - 1); vib(q === 3 ? "boum" : q === 2 ? "bravo" : "ok"); } else if (nom === "perdu") { vib("rate"); son("note", 150, 0, 0.18, 0.12, "sawtooth"); } else if (nom === "pret") { vib("bravo"); annonce = "Smash scellé prêt !"; annonceT = th.tv(); }
      }
      // Les chaussures crissent quand votre joueur freine sec.
      { const m = s.R, v = Math.hypot(m.vx, m.vz); if ((su.crV || 0) > 3 && v < 1.6 && th.tv() - (su.crT || -9) > 0.5) { su.crT = th.tv(); son("note", 2100 + 300 * Math.sin(th.tv() * 7), 0, 0.045, 0.028, "sawtooth"); } su.crV = v; }
      if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ ecart: (s.pour - s.contre) / T.but });
      // Au service, on annonce le point qui peut tout finir.
      const k = s.pour + s.contre; if (s.ph === "serv" && nb !== k) { nb = k; const b = balle(s); if (b) { annonce = T.or && s.pour === T.but - 1 && s.contre === T.eux - 1 ? "Point d'or !" : b > 0 ? "Volant de match !" : "Dernière chance !"; annonceT = th.tv(); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(b > 0 ? "balle" : "derniere"); } } if (!clos && T.duel && s.ph !== "res" && balle(s) && th.tv() - coeurT > 1) { coeurT = th.tv(); son("coeur"); }
    }
    // Paliers d'allègement : moins de pixels, ni reflets ni pénombre, joueurs repeints moins souvent. La taille à l'écran ne change pas.
    const FIN = [9, 1.6, 1.25, 1]; function finesse() { const m = Math.min(FIN[E.leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
    let vue = 0; if (!opt.fiche) lancer(s); if (opt.onScore) { direct = 0; opt.onScore(0); }
    function finir(fin) {
      if (s.reussi) { th.feter(); vib("bravo"); if (!calme) for (let i = 0; i < 60; i++) confettis.push([h() * W, -h() * 300 + 40, TENUES[i % 8], 90 + h() * 90, h() * 6.3]); } else vib("fin");
      const st = s.stats, detail = [T.duel ? (s.reussi ? "Gagné " : "Perdu ") + s.pour + " à " + s.contre + " contre " + (T.adv.length > 1 ? (T.duo ? "Pervenche et If" : "l'Inspection") : JOUEURS[T.adv[0]].nom) : T.mode === "bacs" ? pl(s.pour, "volant", "volants") + " dans les bacs" : T.mode === "dictee" ? pl(s.pour, "coup conforme", "coups conformes") : T.mode === "patron" ? pl(s.pour, "cran vidé", "crans vidés") : pl(s.pour, "frappe tenue", "frappes tenues"), st.smashs ? pl(st.smashs, "smash", "smashs") + (T.duel ? (st.smashs > 1 ? " gagnants" : " gagnant") : "") : "", st.amortis ? pl(st.amortis, "amorti", "amortis") : "", st.feintes ? pl(st.feintes, "feinte", "feintes") : "", st.parfaits ? pl(st.parfaits, "frappe pile", "frappes pile") : ""].filter(Boolean).join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); CAM = REF; if (!arrete) opt.onFin({ reussi: s.reussi, score: fin, detail, stats: Object.assign({}, st) }); }, 1000);
    }
    // Temps réel : un appareil lent joue à la même vitesse, par petits pas fixes ; sous 40 images par seconde pendant 2 s, le décor s'allège.
    const arret = boucle(() => {
      const t = performance.now(), dt = Math.min(0.5, Math.max(0, (t - avant) / 1000)); avant = t; if (E.leger < 3 && dt < 0.5) { lent = dt > 0.025 ? lent + dt : Math.max(0, lent - dt * 2); if (lent > (E.leger ? 1.2 : 2)) { lent = 0; PALIER = ++E.leger; } } finesse();
      if (!clos) { for (let r = dt; r > 0; r -= 1 / 60) { const q = Math.min(r, 1 / 60); commandes(q); pas(s, q); } reagir(); if (opt.onScore) { const v = Math.max(direct, score(s)), e = Math.round(enVue(s)); if (v > direct || e !== vue) { direct = v; vue = e; opt.onScore(v, e); } } if (s.fini) { clos = true; lache(); finir(Math.max(direct, score(s))); } }
      dessiner(Math.min(dt, 0.1)); CAM = REF;
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); CAM = REF; };
  }
  PharmacoArcadeNiveaux.badminton = {
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "smashs", nom: "Smashs gagnants" }, { cle: "amortis", nom: "Amortis gagnants" }, { cle: "parfaits", nom: "Frappes parfaites" }, { cle: "feintes", nom: "Feintes gagnantes" }, { cle: "echange", nom: "Plus longue série de frappes", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: Object.assign(COEUR, { proj, sous, LIEUX, PEINTS, peindre, POSES, bonhomme, objectif, marque }),
  };
})();
