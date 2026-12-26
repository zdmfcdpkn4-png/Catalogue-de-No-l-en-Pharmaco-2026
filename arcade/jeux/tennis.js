/* Le tournoi de paillasse : le tennis de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Un pouce, n'importe où sur l'écran. Courir : glisser amène le joueur au halo du point de frappe, après le rebond, ou avant quand il est au filet. Frapper :
   le doigt gardé posé arme le bras, glisser à peine fait courir le viseur dans le camp d'en face, lever frappe. La hauteur de la balle, la place du joueur et
   la visée choisissent le coup : profond, coup droit ou revers lifté ; court, amorti ; haute près du filet, smash ; avant le rebond, volée ; adversaire au
   filet et visée au fond, lob. Le service se fait du même geste : poser lance la balle, glisser vise le carré, lever au vert.
   La balle rebondit une fois, et chaque surface a son rebond. Le cœur (trajectoires, règles, adversaires) est séparé du dessin et exposé sous _coeur pour
   l'étalon (outils/arcade/tennis-etalon.js). Tout est en mètres : x en largeur, y en hauteur, z en profondeur (filet à z = 0, votre camp à z < 0). */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  // Le court réglementaire : demi-largeur du simple et du double, profondeur d'un camp, ligne de service, filet aux poteaux et au centre.
  const H = 640, PAS = 1 / 120, HW = 4.115, HWD = 5.485, HD = 11.885, SL = 6.4, FIL = 1.07, FIC = 0.914, G0 = 9.81;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un), filY = x => FIC + (FIL - FIC) * Math.min(1, x * x / (HWD * HWD));

  /* ================= Le cœur ================= */
  // Réglages communs. pile, bon : demi-fenêtres du lever autour de l'instant idéal (s de jeu, élargies par le ralenti) ; tampon : un lever trop tôt de si peu est
  // gardé et part dès que la balle est à portée (s réelles) ; arme : bras armé moins longtemps, frappe molle (écran martelé) ; vr, retour : course vers la balle, puis replacement ; pres, fente,
  // plonge : distance au halo d'une frappe posée, en fente, à bout de bras ; pas : la même sans avoir couru ; main : de la balle au joueur, de côté et en avant ; court : visée d'un amorti ;
  // disp : dispersion (m) selon la qualité ; res, serv : temps entre deux points ; lancer : durée du lancer de balle au service, et son instant idéal.
  const REG = {
    pile: 0.055, bon: 0.13, tampon: 0.15, arme: 0.15, vr: 5.7, retour: 3, pres: 0.62, fente: 1.5, pas: 1.25, main: [0.86, 0.6], court: 4, disp: [0.95, 0.42, 0.13], echMax: 34, res: 0.62, serv: 0.4, lancer: [1.15, 0.66],
    pts: { base: 20, pile: 8, varie: 5, ace: 24, volee: 14, amorti: 16, lob: 16, ligne: 0.5, contre: 18, epreuve: 16, serie: 5 }, ech: 2.1,
  };
  const EL = [0.24, 0.9, 0.6, 1];   // l'élan du match : course, fautes, distance, coups d'éclat
  // Les surfaces. kv : vitesse gardée au rebond ; kh : hauteur du rebond ; gl : appuis (1, francs ; moins, on glisse).
  const SURF = {
    paillasse: { nom: "paillasse", kv: 1, kh: 1, gl: 1 }, resine: { nom: "résine de ZAC", kv: 1.14, kh: 0.84, gl: 1 }, kaolin: { nom: "terre battue de kaolin", kv: 0.86, kh: 1.16, gl: 0.55 },
    mouille: { nom: "carrelage mouillé", kv: 1.06, kh: 0.9, gl: 0.26 }, tapis: { nom: "tapis de bloc", kv: 1.16, kh: 0.78, gl: 1 },
  };
  // Les coups. v : vitesse horizontale (m/s) selon la qualité ; g : pesanteur ressentie (lifté, la balle plonge ; coupé, elle flotte) ; hb : hauteur du rebond (m) ;
  // kv : vitesse gardée ; m : marge au-dessus du filet (m) ; T : durée de vol imposée (lob).
  const COUPS = {
    coup: { v: [16.5, 20.5, 26], g: 13.5, hb: 1.12, kv: 0.46, m: 0.45 }, coupe: { v: [15, 17, 19], g: 8.2, hb: 0.72, kv: 0.52, m: 0.3 }, lift: { v: [16, 18.5, 21], g: 17, hb: 2.15, kv: 0.52, m: 0.9 }, lourd: { v: [20, 25, 28], g: 11.5, hb: 0.92, kv: 0.52, m: 0.25 },
    amorti: { v: [10, 9.6, 9.2], g: 9.2, hb: 0.52, kv: 0.3, m: 0.3 }, volee: { v: [14, 20, 26], g: 9.8, hb: 0.72, kv: 0.5, m: 0.2 }, smash: { v: [21, 27, 33], g: 9.8, hb: 1.7, kv: 0.62, m: 0.15 },
    lob: { T: [1.75, 1.6, 1.5], g: 12.5, hb: 1.9, kv: 0.42, m: 3 }, service: { v: [19, 30, 39.5], g: 11, hb: 1.16, kv: 0.5, m: 0.12 },
  };
  // Les adversaires. style : goût de chaque coup ; v, avant, arriere : jambes, aisance vers le filet et en reculant ; err : fautes ; net : il suit sa balle au filet.
  const ADV = {
    rodage: { nom: "l'automate en rodage", court: "Rodage", a: B, b: "#FFF3DC", style: { coup: 1 }, v: 1, avant: 0.85, arriere: 0.9, err: 1, net: 0 },
    pilulier: { nom: "le pilulier", court: "Pilulier", a: Y, b: "#5B4AA8", style: { coup: 1, coupe: 0.5, lob: 1 }, v: 1.08, avant: 0.66, arriere: 1, err: 0.8, net: 0 },
    bras: { nom: "le bras robotisé", court: "Bras", a: V, b: O, style: { coup: 1, coupe: 0.3, amorti: 0.1 }, v: 1.02, avant: 1.1, arriere: 0.6, err: 0.75, net: 0.85 },
    centri: { nom: "la centrifugeuse", court: "Centri", a: P, b: "#7A5BD0", style: { lift: 1.6, coup: 0.6, lob: 0.7 }, v: 1.05, avant: 0.75, arriere: 1, err: 0.9, net: 0 },
    autoclave: { nom: "l'autoclave", court: "Autoclave", a: "#C9CEDC", b: R, style: { lourd: 1.8, coup: 0.4, lob: 0.5 }, v: 0.94, avant: 0.75, arriere: 0.9, err: 1.1, net: 0.12 },
    isolateur: { nom: "l'isolateur", court: "Isolateur", a: "#DCE8F4", b: G, style: { coup: 1, lift: 0.5, lourd: 0.4, amorti: 0.3, coupe: 0.4, lob: 1 }, v: 1.08, avant: 0.95, arriere: 0.9, err: 0.8, net: 0.3 },
  };
  // Le tableau. jeux : jeux à gagner (deux, sauf mention) ; pts : points d'un jeu (quatre : 15, 30, 40, jeu ; à 40 partout, le point suivant décide ; dix : super jeu décisif) ; dep : points au
  // départ ; service : vous servez un jeu sur deux ; ep : les épreuves, une au deuxième jeu, une au troisième ; duo : à deux contre deux ; d : dureté ;
  // dm : la même, pour le circuit des Masters ; prime : poids des primes au score.
  const NIVEAUX = [
    { tour: "Qualifs", lieu: "labo", surf: "paillasse", adv: ["rodage"], d: 0, x: { err: 1.2, use: 1.3 } },
    { tour: "1er tour", lieu: "officine", surf: "paillasse", adv: ["pilulier"], d: 3.9, prime: 1, ep: ["court"], nouveau: "L'amorti : visez près du filet, le pilulier avance mal" },
    { tour: "2e tour", lieu: "atelier", surf: "paillasse", adv: ["bras"], d: 4, x: { v: 1.06, err: 0.7 }, ep: ["fond"], nouveau: "Le lob : il colle au filet, visez le fond" },
    { tour: "3e tour", lieu: "zac", surf: "resine", adv: ["pilulier"], d: 5.4, prime: 0.95, service: 1, ep: ["cibles"], nouveau: "Vous servez : posez, visez le carré, levez au vert" },
    { tour: "Huitième", lieu: "terre", surf: "kaolin", adv: ["centri"], d: 6.4, dm: 8.8, x: { use: 2.4 }, prime: 1.9, service: 1, ep: ["coins"], nouveau: "Balles liftées : elles giclent haut, prenez-les tôt" },
    { tour: "Quart", lieu: "laverie", surf: "mouille", adv: ["bras"], d: 4.7, service: 1, ep: ["sauver"], nouveau: "Carrelage mouillé : on glisse, partez plus tôt" },
    { tour: "Demi", lieu: "bloc", surf: "tapis", adv: ["autoclave"], d: 12, x: { use: 3.2, ecl: 0.55, vb: 0.95 }, prime: 2, service: 1, ep: ["mur"], nouveau: "Le mur : tenez huit frappes face à l'autoclave" },
    { tour: "Finale", lieu: "central", surf: "paillasse", adv: ["isolateur"], d: 8.6, prime: 1.3, service: 1, ep: ["cibles", "mur"], nouveau: "Finale : à 40 partout, le point suivant décide" },
    { tour: "Double", lieu: "jardin", surf: "kaolin", adv: ["pilulier", "centri"], d: 15, x: { use: 3 }, prime: 1.8, duo: 1, ep: ["mur"], nouveau: "À deux : posez le doigt du côté où la balle tombe" },
    { tour: "Remontée", lieu: "zac", surf: "resine", adv: ["bras"], d: 4.1, prime: 0.65, service: 1, jeux: 1, pts: 10, dep: [0, 2], nouveau: "Mené 2 à 0 : remontez, un point à la fois" },
    { tour: "Marathon", lieu: "bloc", surf: "tapis", adv: ["autoclave"], d: 10.5, jeux: 6, perd: 8, pts: 1, mur: [7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11], nouveau: "Des murs d'affilée, de plus en plus longs" },
    { tour: "Grand chelem", lieu: "central", surf: "mouille", adv: ["isolateur"], d: 5.6, prime: 1.8, service: 1, ep: ["coins", "cibles"], nouveau: "Il pleut sur le central : la grande finale" },
  ];
  const SUITE = [4, 6, 3, 8, 5, 7, 9, 2, 11];   // au-delà des niveaux dessinés, le circuit des Masters reprend dans cet ordre, plus dur à chaque étape
  // La dureté : valeur au degré zéro, pas par degré, butée. Étalonnée par simulation (outils/arcade/tennis-etalon.js).
  // tv : vitesse du temps ; v : course adverse (m/s) ; reac : son temps de lecture (s) ; err : ses fautes ; use : fautes de plus par frappe quand l'échange dure ;
  // D : distance à laquelle il vous envoie courir (m), att : et de plus loin encore sur une frappe qui n'était pas pile ; ecl : ses coups d'éclat, long de ligne, une fois l'échange lancé ; vb, vs : poids de ses balles et de son service ; fen : votre fenêtre ; ral : le temps au moment de
  // frapper ; plo : jusqu'où vous prenez une balle à bout de bras (m) ; aim : aimant du viseur ; auto : part de la course faite sans vous.
  const DUR = {
    tv: [1.2, 0.018, 1.5], v: [6.2, 0.05, 7.4], reac: [0.36, -0.008, 0.2], err: [0.05, -0.004, 0.018], use: [0.05, -0.003, 0.026], D: [2, 0.2, 4.6], att: [0, 0.06, 1], ecl: [0.02, 0.1, 0.8], vb: [0.8, 0.036, 1.26], vs: [0.6, 0.036, 1.02],
    fen: [1.45, -0.07, 0.65], ral: [0.36, 0.018, 0.64], plo: [2.5, -0.13, 1.35], aim: [0.8, -0.05, 0.15], auto: [0.2, -0.012, 0.03],
  };
  const EPREUVES = { court: "Trois balles à amortir", fond: "Trois lobs à poser", coins: "Trois balles dans les coins", cibles: "Trois services sur cible", mur: "Mur d'échanges", sauver: "Balle à sauver" };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0);
    const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = NIVEAUX[i], t = Object.assign({}, m), d = n < M ? m.d : (m.dm || m.d) + 1 + (n - M) * 0.3, q = m.adv.map(k => ADV[k]);
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    t.n = n; t.i = i; t.niv = d; t.S = SURF[m.surf]; t.larg = m.duo ? HWD : HW; const nom = m.duo ? "la paire" : q[0].nom, k = n - M + 1; t.titre = (n < M ? m.tour : "Masters " + k) + " : " + nom;
    t.jeux = m.jeux || 2; t.perd = m.perd || t.jeux; t.pts = m.pts || 4; const NB = ["", "Un jeu", "Deux jeux", "Trois jeux"][t.jeux]; t.objectif = m.mur ? "Tenir " + t.jeux + " murs avant d'en manquer " + t.perd : m.pts === 10 ? "Mené " + m.dep[1] + " à " + m.dep[0] + " : premier à 10 points" : NB + " gagnants, sur " + t.S.nom;
    if (n >= M) { delete t.nouveau; if (k % 3 === 1) t.nouveau = "Le circuit reprend, plus vite, contre " + nom; } return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7, coef = n => 1 + n / 2, ZH = -12.6, ZN = -3.1;   // ZH, ZN : vos places au fond et au filet
  const joueur = (id, x, z, v, qui) => ({ id, x, z, hx: x, hz: z, cx: x, cz: z, vx: 0, vz: 0, v, y: 0, attend: 0, geste: null, qui: qui || null, humeur: 0, cote: 1 });
  function creer(n, graine, elan) {
    const T = tour(n), s = {
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, tr: 0, vif: 0, acc: 0, gel: 0, ph: "fiche", tp: 0, v: null, pr: null, plan: null, pour: T.dep ? T.dep[0] : 0, contre: T.dep ? T.dep[1] : 0, jeux: [0, 0], perdus: 0, finJeu: 0, fat: 0, jeu: { am: 0, lo: 0, co: 0, ech: 0, n: 0 }, avis: null, joues: 0, serie: 0,
      mult: elan ? 1.5 : 1, ech: 0, tenus: 0, mous: 0, bonus: 0, rally: 0, moiSert: false, essai: 1, serveur: null, mot: null, evt: [], fini: false, reussi: false, cine: 0, tenu: false, tenuT: -9, appuis: 0, vise: 0, file: 0, org: null, gl: null, filet: false,
      mire: { x: 0, z: 8 }, cible: { x: 0, z: 8 }, bougeV: 0, viseT: 0, dernier: null, lu: { amorti: 0, lob: 0 }, ep: null, epVue: 0, balles: 0, coups: 0, justes: 0, lance: null, stats: { points: 0, aces: 0, amortis: 0, lobs: 0, volees: 0, echange: 0 },
    };
    s.moi = joueur("R", T.duo ? -2.5 : 0, ZH, REG.vr); s.part = T.duo ? joueur("P", 2.5, ZH, REG.vr) : null; s.nous = s.part ? [s.moi, s.part] : [s.moi]; s.R = s.moi;
    s.O = T.adv.map((k, i) => { const q = ADV[k], o = joueur("d" + i, T.duo ? (i ? 2.6 : -2.6) : 0, 12.2, T.v * q.v, q); o.engin = k; o.vit = T.v * q.v; return o; }); return s;
  }
  // Un mot bref, là où l'action se passe ; un seul à la fois. c : 1 beau geste, 2 bravo, -1 faute, 0 neutre.
  const dire = (s, t, c, p) => { s.mot = { t, c: c || 0, x: p.x, y: p.y, z: p.z, t0: s.tr }; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; }, tete = p => ({ x: p.x, y: 2.9, z: p.z });

  /* --- La balle : un arc jusqu'au rebond, un second arc jusqu'au deuxième rebond --- */
  // Où est la balle b à l'instant t de son vol ? Rend x, y, z.
  function ou(b, t) { if (t <= b.T) { const u = t / b.T; return [mel(b.x0, b.x1, u), b.y0 + b.vy0 * t - b.g * t * t / 2, mel(b.z0, b.z1, u)]; } const w = t - b.T; return [b.x1 + b.wx * w, b.vy1 * w - G0 * w * w / 2, b.z1 + b.wz * w]; }
  // Régler un coup de p vers (xt, zt) : vitesse demandée v, ralentie tant que la balle ne passe pas le filet avec la marge du coup. bas : faute dans le filet.
  function tirer(p, type, xt, zt, q, S, o) {
    o = o || {}; const c = COUPS[type], dx = xt - p.x, dz = zt - p.z, L = Math.hypot(dx, dz) || 0.1, y0 = Math.max(0.15, p.y); let T = c.T ? c.T[q] : L / (c.v[q] * (o.f || 1)); const un = Math.abs(p.z) / Math.abs(dz), xn = p.x + dx * un, passe = T => { const t = un * T, vy = (c.g * T * T / 2 - y0) / T; return y0 + vy * t - c.g * t * t / 2; };
    if (!o.bas) for (let i = 0; i < 70 && passe(T) < filY(xn) + (o.m !== undefined ? o.m : c.m); i++) T *= 1.03; const v = L / T, w = v * c.kv * S.kv, vy1 = Math.sqrt(2 * G0 * c.hb * S.kh);
    return { type, q, x: p.x, y: y0, z: p.z, x0: p.x, y0, z0: p.z, x1: xt, z1: zt, T, g: c.g, vy0: (c.g * T * T / 2 - y0) / T, vh: v, wx: dx / L * w, wz: dz / L * w, vy1, T2: 2 * vy1 / G0, t: 0, seg: 1, bas: o.bas ? un * T : 0, kmh: Math.round(Math.hypot(v, c.g * T / 2) * 3.6 * 1.18) };
  }
  // Un coup part : de 0, nous ; 1, eux.
  function coup(s, de, type, xt, zt, q, o) { const b = tirer(s.v, type, xt, zt, q, s.T.S, o); b.de = de; b.n = ++s.balles; b.kmh += Math.round(gauss(s) * 3); s.v = b; s.pr = prevoir(s, b); return b; }
  const carre = s => { const p = (s.pour + s.contre) % 2 ? 1 : -1; return s.moiSert ? p : -p; };   // de quel côté (x) est le carré de service visé
  function dedans(s, b) { const c = b.de ? -1 : 1; if (b.bas) return false; if (b.type === "service") return b.z1 * c > 0 && b.z1 * c <= SL + 0.05 && b.x1 * b.car >= -0.05 && Math.abs(b.x1) <= HW + 0.05; return b.z1 * c > 0 && b.z1 * c <= HD + 0.05 && Math.abs(b.x1) <= s.T.larg + 0.05; }
  // Ce que vous devez savoir d'une balle qui vient : l'instant idéal (tS), le début et la fin de portée (tA, tB), la balle à cet instant (P), le halo où se placer (S).
  // vol : volée, prise avant le rebond ; k : genre de balle.
  function prevoir(s, b) {
    const r = { b, dedans: dedans(s, b), tA: -1, tS: -1, tB: -1, S: null, vol: false, k: b.type }; if (!b.de || !r.dedans) return r; const m = s.R || s.moi; let t = 0;
    if (s.filet && b.type !== "service") { const zv = Math.min(-1.6, m.z + 0.5); t = b.T * (b.z0 - zv) / (b.z0 - b.z1); if (b.z1 < zv && t < b.T - 0.05) { const p = ou(b, t); if (p[1] < 2.75) { r.vol = true; r.tS = t; r.P = { x: p[0], y: p[1], z: p[2] }; r.tA = t - 0.2; r.tB = Math.min(b.T - 0.02, t + 0.13); } } }
    if (!r.vol) {
      const ap = b.vy1 * b.vy1 / (2 * G0), yi = ap > 1.6 ? 1.35 : Math.min(1, ap * 0.94), rac = Math.sqrt(Math.max(0, b.vy1 * b.vy1 - 2 * G0 * yi)); let w = (b.vy1 + (ap > 1.6 ? -rac : rac)) / G0; const zm = -15.2; if (b.z1 + b.wz * w < zm) w = Math.max(0.14, (zm - b.z1) / b.wz);
      const p = ou(b, b.T + w); r.tS = b.T + w; r.P = { x: p[0], y: Math.max(0.2, p[1]), z: p[2] }; r.tA = b.T + Math.max(0.05, w - 0.26); r.tB = b.T + Math.min(b.T2 - 0.03, w + 0.34);
    }
    const c = r.P.x >= m.x - 0.35 ? 1 : -1; r.cote = r.vol && r.P.y > 1.8 || !r.vol && r.P.y > 1.75 ? 1 : c; placer(r); return r;
  }
  const placer = r => { r.S = { x: borne(r.P.x - r.cote * REG.main[0], -7.4, 7.4), z: Math.min(-0.9, r.P.z - REG.main[1]) }; };

  /* --- Vos gestes --- */
  const ecartS = s => s.ph === "sert" ? s.lance ? s.lance.t - REG.lancer[1] : -9 : (s.v.t - s.pr.tS) / s.T.tv, loinS = (s, p) => s.pr && s.pr.S ? Math.hypot((p || s.R).x - s.pr.S.x, (p || s.R).z - s.pr.S.z) : 9;   // retard sur l'instant idéal ; distance au halo
  // La balle vient chez vous : le mieux placé la prend.
  function recevoir(s) {
    phase(s, "vient"); s.vise = 0; s.file = 0; s.appuis = s.tenu ? 1 : 0; s.choisi = 0; s.bougeV = 0; s.cine = 0; if (s.part && s.pr.S) { let m = null; for (const p of s.nous) { s.R = p; const q = prevoir(s, s.v), d = Math.hypot(p.x - q.S.x, p.z - q.S.z); if (!m || d < m[0]) m = [d, p, q]; } s.R = m[1]; s.pr = m[2]; } partir(s);
  }
  const couru = s => Math.hypot(s.gl.x, s.gl.z) > 0.4;
  function partir(s) { s.R.v = REG.vr; s.org = { x: s.R.x, z: s.R.z }; s.gl = { x: 0, z: 0 }; }
  // Poser le doigt : prêt à courir, ou lancer la balle au service. cote : -1 ou 1 si le doigt est nettement d'un côté de l'écran ; à deux, il choisit qui y va.
  function poser(s, cote) {
    if (s.ph === "fiche") return false; if (s.tenu) return true; s.tenu = true; s.tenuT = s.tr;
    if (s.ph === "sert") { if (!s.lance) lancerBalle(s); return true; }
    if (s.ph === "vient") { s.appuis++; if (s.part && cote && !s.vise && s.pr.S) { const p = cote < 0 === s.moi.hx < 0 ? s.moi : s.part; if (p !== s.R) { s.R.cx = s.R.hx; s.R.cz = s.R.hz; s.R = p; const t = s.v.t; s.pr = prevoir(s, s.v); s.v.t = t; } s.choisi = 1; } partir(s); } return true;
  }
  // Glisser, en mètres de terrain : avant le halo, le joueur court ; au halo, le viseur bouge. Aimant : la bonne direction, même à peu près, suffit.
  function glisser(s, dx, dz) {
    if (s.vise) { s.bougeV += Math.hypot(dx, dz); const m = s.mire, L = s.T.larg; if (s.ph === "sert") { const c = carre(s); m.x = c * borne((m.x + dx) * c, -0.2, HW + 0.2); m.z = borne(m.z + dz, 2.6, SL + 0.35); } else { m.x = borne(m.x + dx, -L - 0.25, L + 0.25); m.z = borne(m.z + dz, 1.6, HD + 0.25); } return; }
    if (s.ph !== "vient" || !s.org || !s.pr.S) return; s.gl.x += dx; s.gl.z += dz; const g = Math.hypot(s.gl.x, s.gl.z), S = s.pr.S, nx = S.x - s.org.x, nz = S.z - s.org.z, n = Math.hypot(nx, nz) || 0.01; let x = s.org.x + s.gl.x, z = s.org.z + s.gl.z;
    if (g > 0.3 && (s.gl.x * nx + s.gl.z * nz) / (g * n) > 0.6 && g > 0.25 * n || Math.hypot(x - S.x, z - S.z) < 1.2) { x = S.x; z = S.z; } s.R.cx = borne(x, -7.4, 7.4); s.R.cz = borne(z, -16, -0.9);
  }
  // Le bras s'arme au halo, ou quand la balle est presque là : le viseur part d'un coup franc.
  function armer(s) {
    if (s.vise || !s.pr.S) return; s.vise = 1; s.loinA = loinS(s); s.viseT = s.tr; const o = s.O.length ? s.O.reduce((a, b) => Math.abs(a.x) < Math.abs(b.x) ? a : b) : { x: 0, z: 12 };
    s.mire = { x: s.O.length > 1 ? 0 : borne(o.x * 0.4, -1.4, 1.4), z: s.pr.vol ? 7.4 : 8.4 }; s.cible = { x: s.mire.x, z: s.mire.z }; ev(s, "arme", s.R.x, 1.4, s.R.z);
  }
  // Le coup que donnerait le viseur, balle prise en c.
  const auFilet = s => s.O.some(o => o.z < 6.2 && o.hz < 6.2);
  function genre(s, c, z) { const court = z < REG.court; if (c.z > -7.5 && c.y >= 1.75 && !court) return "smash"; if (s.pr && s.pr.vol) return court ? "amorti" : auFilet(s) && z > 8.8 ? "lob" : "volee"; if (court) return "amorti"; return auFilet(s) && z > 8.8 ? "lob" : "coup"; }
  const nomme = (s, g) => { const c = s.pr && s.pr.cote; return { coup: c > 0 ? "Coup droit" : "Revers", amorti: s.pr && s.pr.vol ? "Volée amortie" : "Amorti", volee: "Volée", smash: "Smash", lob: "Lob", service: "Service" }[g]; };
  // La balle là où vous la prendriez : à l'instant idéal qui vient, ou là où elle est.
  const prise = s => s.v.t < s.pr.tS ? s.pr.P : { x: s.v.x, y: s.v.y, z: s.v.z }, coupPret = s => s.ph === "sert" ? "service" : genre(s, prise(s), s.cible.z);
  // L'aimant : le viseur glisse vers le sol libre voisin, en deçà des lignes, ou vers la zone allumée ; il ne change pas le coup.
  function aimanter(s, dt) {
    const m = s.mire, T = s.T, k = s.bougeV > 0.2 ? T.aim : T.aim * 0.35, ser = s.ph === "sert", L = (ser ? HW : T.larg) - 0.32, F = (ser ? SL : HD) - 0.35, b0 = m.z < REG.court; let bx = m.x, bz = m.z, e = 9; const zo = s.ep && s.ep.zone;
    if (zo && Math.hypot(m.x - zo.x, m.z - zo.z) < 1.7) { bx = zo.x; bz = zo.z; } else if (ser) { const c = carre(s); bx = c * borne(m.x * c, 0.25, L); bz = Math.min(m.z, F); }
    else for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const x = m.x + i * 0.32, z = m.z + j * 0.42, hors = Math.max(0, Math.abs(x) - L, z - F); if (hors > 0.001 && (i || j) || z < REG.court !== b0) continue; let d = 9; for (const p of s.O) d = Math.min(d, Math.hypot(p.x - x, (p.z - z) * 0.5)); const c = Math.hypot(i * 0.32, j * 0.42) + (hors > 0 ? 1 : 0) + 0.5 * Math.max(0, 2.2 - d); if (c < e) { e = c; bx = x; bz = z; } }
    const v = Math.min(1, dt * 16); s.cible.x += (mel(m.x, bx, k) - s.cible.x) * v; s.cible.z += (mel(m.z, bz, k) - s.cible.z) * v;
  }
  // Lever le doigt : frappe si la balle est à portée ; un peu trop tôt, le geste est gardé ; sinon rien, le joueur continue sa course.
  function lever(s) {
    if (!s.tenu) return false; s.tenu = false; if (s.ph === "sert") { if (s.lance) servirNous(s); return true; } if (s.ph !== "vient" || !s.pr.S) return false; const r = s.pr, v = s.v, d = loinS(s);
    if (v.t < r.tA) { if (s.vise && (r.tA - v.t) / s.T.tv <= REG.tampon * allure(s)) { s.file = 1; return true; } if (s.vise) { dire(s, "Tenez !", 0, tete(s.R)); s.vise = 0; partir(s); } return false; }
    if (d > (couru(s) || s.vise ? s.T.plo : REG.pas) || v.t > r.tB + 0.08) return false; if (!s.vise) armer(s); frapper(s); return true;
  }
  const qualite = (s, e) => Math.abs(e) <= REG.pile * s.T.fen ? 2 : Math.abs(e) <= REG.bon * s.T.fen ? 1 : e < 0 ? 1 : 0;
  // Le temps : ralenti autour de l'instant idéal, bras armé ; un peu de lenteur aussi sur la frappe qui gagne.
  const allure = s => { if ((s.ph === "vient" || s.ph === "sert") && s.vise && s.pr !== undefined) { const e = ecartS(s), u = e / (e < 0 ? 0.17 : 0.15); return mel(1, s.T.ral, Math.exp(-u * u)); } return s.ph === "part" && s.cine ? s.cine : 1; };
  function frapper(s, oublie) {
    const T = s.T, m = s.R, r = s.pr, e = ecartS(s), d = loinS(s), c = { x: s.v.x, y: Math.max(0.2, s.v.y), z: s.v.z }, tenu = s.tr - s.tenuT, mou = oublie || s.appuis > 3 || tenu < REG.arme; let q = mou ? 0 : qualite(s, e); const loin = Math.max(d, s.loinA || 0), fente = d > REG.pres || loin > REG.fente * 0.8, bout = loin > REG.fente; if (fente) q = Math.min(q, 1); if (bout) q = 0; s.tenu = false; s.file = 0;
    let type = genre(s, c, s.cible.z), x = s.cible.x, z = s.cible.z; const vol = r.vol; if (!q) { if (type === "smash") type = "volee"; if (mou || type === "coup") { if (type !== "lob") type = vol ? "volee" : mou ? "coupe" : "coup"; x *= mou ? 0.2 : 0.55; z = 7.4 + 1.6 * alea(s); } }
    const D = REG.disp[q] * (type === "amorti" ? 0.6 : 1); if (type === "lob") z = Math.max(9.6, Math.min(z, HD - 0.5)); x += gauss(s) * D; z += gauss(s) * D; if (type === "amorti") z = Math.max(1.5, z + (q ? 0 : 1)); if (mou) z = Math.min(z, HD - 0.6);
    const o = s.O[0], plan0 = o && o.vx * (x - o.x) < -0.8, avant = { type, x, z }, p = s.dernier, varie = !p || p.type !== type || p.x * x < -0.7 || Math.abs(p.z - z) > 3.4, mi = c; s.v.x = c.x; s.v.y = c.y; s.v.z = c.z; s.coups++; if (q) s.justes++; if (type === "amorti") s.jeu.am++; else if (type === "lob") s.jeu.lo++; else s.jeu.co++;
    const b = coup(s, 0, type, x, z, q); Object.assign(b, { e, mou, varie, fente, bout, vol, oublie: !!oublie, pied: plan0, centre: Math.abs(x) < 1.6 && z > 5, zone: s.ep && s.ep.zone }); s.ech++; s.tenus++; s.mous = mou ? s.mous + 1 : 0; s.dernier = avant; if (s.serieC === undefined) s.serieC = 0; s.serieC = varie ? 0 : s.serieC + 1;
    // Le multiplicateur de rallye : il monte sur une frappe pile et variée, tient sur une remise, tombe au point perdu. Une frappe tenue rapporte un peu, dix par
    // point au plus, et rien du tout en renvoyant toujours au centre.
    if (q === 2 && varie && s.mult < 4) s.mult = Math.min(4, s.mult + 0.5); if (!mou && s.tenus <= 10 && !(b.centre && !varie)) s.rally += (q === 2 ? 3 : q ? 1.2 : 0) * Math.sqrt(s.mult); if (q === 2) s.bonus += (varie ? REG.pts.varie : 0) * Math.sqrt(s.mult) * 0.4;
    m.geste = { t: s.tr, type, q, haut: c.y > 1.75, c: mi, d: 0.55, fente: fente || bout, cote: r.cote, vol }; s.gel = q === 2 ? 0.05 : 0; ev(s, "frappe", mi.x, mi.y, mi.z, q);
    // La place d'après : prise dans le court, la balle vous emmène au filet ; un amorti ou une remise vous laisse où vous êtes.
    s.filet = !T.duo && (vol && type !== "lob" || c.z > -9.8 && type !== "lob" && !mou && q); if (!s.part) { m.hx = 0; m.hz = s.filet ? ZN : ZH; } m.cx = m.hx + (s.filet ? borne(b.x1 * 0.2, -0.8, 0.8) : 0); m.cz = m.hz; m.v = REG.retour; const nom = nomme(s, type) || "Remise";
    dire(s, oublie ? "Remise" : tenu < REG.arme || s.appuis > 3 ? "Armez !" : bout ? "À bout de bras !" : q === 2 ? nom + " pile !" : !q ? "Trop tard" : nom, q === 2 ? 1 : 0, { x: m.x, y: 3.35, z: m.z }); phase(s, "part"); if (s.ep && /court|fond|coins/.test(s.ep.type)) { s.plan = null; return; } repondre(s);
  }

  /* --- Votre service : poser lance la balle, glisser vise, lever frappe --- */
  function lancerBalle(s) { const m = s.moi, c = carre(s); s.lance = { t: 0, x: m.x + 0.35, z: m.z + 0.5 }; s.vise = 1; s.viseT = s.tr; s.bougeV = 0; const zo = s.ep && s.ep.zone; s.mire = { x: c * 2, z: 5.2 }; s.cible = { x: s.mire.x, z: s.mire.z }; if (zo) s.mireZ = zo; ev(s, "lance", m.x, 1.6, m.z); }
  const yLance = t => 1.25 + 6.35 * t - G0 * t * t / 2;   // la balle monte à 3,3 m ; frappée en redescendant, vers 3,2 m
  function servirNous(s, oublie) {
    const T = s.T, m = s.moi, e = oublie ? 9 : ecartS(s), f = T.fen * (s.essai === 2 ? 1.5 : 1.1), q = oublie ? 1 : Math.abs(e) <= REG.pile * f ? 2 : Math.abs(e) <= REG.bon * 1.25 * f ? 1 : 0, c = carre(s), deux = s.essai === 2; let x = s.cible.x, z = s.cible.z; const L = s.lance || { x: m.x + 0.35, z: m.z + 0.5 }; s.lance = null; s.vise = 0; s.tenu = false;
    s.v = { x: L.x, y: 2.95, z: L.z }; if (oublie) { x = c * 1.9; z = 4.8; } const D = q === 2 ? 0.14 : q ? 0.36 : 0.6; x += gauss(s) * D; z += gauss(s) * D; if (deux && q) { x = c * borne(x * c, 0.3, HW - 0.3); z = Math.min(z, SL - 0.3); } if (!q) { if (e < 0) z = SL + 0.7 + 0.8 * alea(s); else x = x; }
    const b = tirer(s.v, "service", x, z, q, T.S, { f: oublie ? 0.75 : deux ? 0.8 : 1, bas: !q && e > 0 ? 1 : 0 }); b.de = 0; b.car = c; b.n = ++s.balles; b.kmh += Math.round(gauss(s) * 3); b.zone = s.ep && s.ep.zone; b.oublie = !!oublie; b.varie = true; s.v = b; s.pr = prevoir(s, b); s.coups++; if (q) s.justes++; s.ech = 1; s.tenus = 0; if (oublie) b.mou = 1;
    m.geste = { t: s.tr, type: "service", q, haut: true, c: { x: L.x, y: 2.95, z: L.z }, d: 0.6, cote: 1 }; s.gel = q === 2 ? 0.05 : 0; m.hx = 0; m.hz = ZH; m.cx = 0; m.cz = ZH; ev(s, "service", L.x, 2.95, L.z, q); if (q === 2) dire(s, "Service pile !", 1, { x: m.x, y: 3.6, z: m.z }); phase(s, "part"); if (s.ep && s.ep.type === "cibles") { s.plan = null; return; } repondre(s);
  }

  /* --- En face --- */
  // Le rendez-vous de l'adversaire o avec la balle b : l'instant où il la prendrait le mieux, avec quelle avance (m, s).
  function rendezVous(s, o, b, reac, v) {
    let best = null; const q = o.qui, fin = b.T + b.T2; for (let i = 1; i <= 34; i++) { const t = fin * i / 34 - 0.015, vol = t < b.T; if (vol && b.type === "service") continue; const p = ou(b, t); if (p[2] < 0.7 || p[2] > 15.2 || p[1] < 0.2 || p[1] > 2.6 || vol && (p[2] > 7.5 || p[1] < 0.35)) continue;
      const dx = p[0] - o.x, dz = p[2] + 0.4 - o.z, d = Math.max(0, Math.hypot(dx, dz / (dz < 0 ? q.avant : q.arriere)) - 1.05), m = t / s.T.tv - reac - d / v, note = m > 0.12 ? 5 + (p[1] > 0.7 && p[1] < 1.6 ? 0.5 : 0) - Math.abs(t - b.T - b.T2 * 0.55) * 0.6 + (vol && o.hz < 6 ? 1 : vol ? -2 : 0) : m; if (!best || note > best.note) best = { o, t, x: p[0], y: p[1], z: p[2], m, note, vol, reac }; } return best;
  }
  function repondre(s) {
    const T = s.T, b = s.v; s.plan = null; s.cine = 0; if (!s.pr.dedans) { for (const o of s.O) o.but = null; return; } let best = null; const ep = s.ep && s.ep.type, mur = ep === "mur";
    for (const o of s.O) {
      // Chaque ace lui apprend votre service (lit). Pris à contre-pied, il court encore de l'autre côté. Frais, il court mieux ; plus l'échange dure, plus il s'use.
      const r0 = rendezVous(s, o, b, 0, 9), dx = r0 ? r0.x - o.x : 0, pied = o.vx * dx < -1.2 && Math.abs(dx) > 1.2; if (pied) b.contre = 1; const lit = b.type === "service" ? Math.min(3, s.stats.aces) : 0, reac = Math.max(0.06, (1 - 0.22 * lit) * T.reac * (s.serieC >= 2 ? 0.5 : 1) + (b.type === "service" ? b.q === 2 ? 0.02 : 0 : 0) + (pied ? 0.24 : 0) + (b.q === 2 ? 0.12 : b.mou ? -0.18 : b.q ? 0 : -0.08) + gauss(s) * 0.045), v = o.vit * (s.ech <= 4 ? 1.22 : 1) * Math.max(0.7, 1 - 0.018 * Math.max(0, s.ech - 6)) * Math.pow(0.95, Math.min(3, s.fat)) * (1 + EL[0] * elan(s)) * (b.mou ? 1.3 : 1) * (1 + 0.16 * lit), p = rendezVous(s, o, b, reac, v); if (p) { p.v = v; if (!best || p.note > best.note) best = p; }
    }
    if (!best) return; if (mur) best.m = Math.max(0.35, best.m); const o = best.o; o.attend = s.t + best.reac; o.but = [best.x + (best.x > o.x ? -0.8 : 0.8), best.z + 0.6]; o.v = best.v * (mur ? 1.9 : 1.08); for (const p of s.O) if (p !== o) { p.cx = p.hx; p.cz = p.hz; p.but = null; } s.plan = best;
    if (best.m < 0) { best.rate = 1; const der = balleJeu(s) > 0 || balle(s) > 0; s.cine = der ? 0.55 : 0; return; }
    // Son coup : selon son goût, votre place et la facilité de la balle. Une remise molle se punit.
    const st = o.qui.style, L = {}, filet = s.filet, facile = best.m > 0.35 && best.y > 0.8; for (const k in st) L[k] = st[k]; L.lob = filet ? (st.lob || 0.15) * 0.8 : 0; if (!facile) { L.lift = (L.lift || 0) * 0.6; L.lourd = (L.lourd || 0) * 0.5; } if (L.amorti) L.amorti *= s.R.z < -13 && facile ? 1.6 : 0.4; if (best.vol) { best.type = best.y > 1.9 ? "smash" : "volee"; } else if (best.y > 1.8 && best.z < 7.5) best.type = "smash"; else { let tot = 0; for (const k in L) tot += L[k]; let x = alea(s) * tot; best.type = "coup"; for (const k in L) { x -= L[k]; if (x <= 0 && L[k]) { best.type = k; break; } } } best.facile = facile; best.puni = b.mou && s.ech > 1; best.q = b.q; if (mur && /smash|amorti|lob/.test(best.type)) best.type = "coup";
  }
  // Un point de chute dans votre camp qui vous fait courir D mètres : profondeur selon le coup ; court : gêné, il raccourcit, à vous de monter au filet.
  const ZONES = { coup: [7.6, 10.4], coupe: [7, 10], lift: [6.2, 8.6], lourd: [7.4, 10], amorti: [2, 3.4], volee: [6, 10], smash: [6, 9.5], lob: [9, 11] };
  function chezVous(s, p, type, D, q, o, court) {
    const [a, b] = court ? [3.6, 5.2] : ZONES[type], w = s.T.larg - 0.35, m = s.part ? (alea(s) < 0.5 ? s.moi : s.part) : s.R; let k = null, e = 99; for (let i = 0; i < 14; i++) { const x = s.part ? borne(m.hx + (alea(s) * 2 - 1) * 2.6, -w, w) : (alea(s) * 2 - 1) * w, z = -mel(a, b, alea(s)), t = tirer(p, type, x, z, q, s.T.S, o); t.de = 1; const r = prevoir(s, t); if (!r.S) continue; const d = Math.abs(Math.hypot(r.S.x - m.x, (r.S.z - m.z) * 0.8) - D); if (d < e) { e = d; k = [x, z]; } } return k || [0, -9];
  }
  // Il apprend : un amorti gagnant, il se replace plus près ; un lob gagnant, il monte moins, et moins haut dans le court.
  const fond = s => 12.2 - Math.min(3, 0.8 * s.lu.amorti);
  function frapperA(s) {
    const b = s.plan, o = b.o, T = s.T, ep = s.ep && s.ep.type, mur = ep === "mur", gene = borne(1 - b.m / 0.4, 0, 1), type = b.type; s.plan = null; s.v = { x: b.x, y: b.y, z: b.z }; o.cote = b.x < o.x ? 1 : -1; o.geste = { t: s.tr, type, haut: b.y > 1.75, c: { x: b.x, y: b.y, z: b.z }, d: 0.55, fente: gene > 0.6 || b.y < 0.5, cote: o.cote }; o.but = null; s.ech++;
    const dur = Math.max(0, s.ech - 6), p = mur ? 0 : (b.puni ? 0.25 : 1) * (1 - EL[1] * elan(s)) * (T.err * o.qui.err * (s.ech <= 4 ? 0.35 : 1) * (0.5 + 2.2 * gene) + (T.use + 0.007 * Math.min(3, s.fat)) * dur) + (s.ech > REG.echMax ? 1 : 0), tue = b.puni && s.mous > 1 && !mur, faute = !tue && alea(s) < p, q = b.puni || alea(s) < 0.25 + 0.05 * T.niv ? 2 : gene > 0.7 ? 0 : 1, f = { f: T.vb * (type === "smash" ? 0.8 : 1) * (b.puni ? 1.1 : 1) };
    const mene = Math.max(0, -elan(s)), D = Math.max(0.6, (1 - EL[2] * mene) * ((b.puni ? T.D + 1.2 : T.D * (0.55 + 0.65 * alea(s))) + (b.q < 2 && s.ech > 3 ? T.att : 0)) * (1 - 0.4 * gene) * (s.filet ? 0.62 : 1) * (type === "volee" || type === "smash" ? 0.85 : 1) * (mur ? 0.8 + 0.05 * s.ep.faits : 1)); const ecl = !mur && !b.puni && s.ech > 4 && !/lob|amorti/.test(type) && alea(s) < T.ecl * (1 - EL[3] * mene) * (1 - 0.6 * gene) * (b.q === 2 ? 0.3 : 1.7) * (0.7 + 0.1 * Math.min(6, s.ech - 4)); if (ecl) f.f *= 1.5 + 0.02 * T.niv; if (ecl) f.m = 0.12; if (tue) { f.f = 1.7; f.m = 0.1; }
    let [x, z] = ecl || tue ? [(s.R.x > 0 ? -1 : 1) * (T.larg - 0.3 - 0.3 * alea(s)), -mel(6, 9.4, alea(s))] : chezVous(s, s.v, type, D, q, f, !mur && !b.puni && !s.filet && !T.duo && /coup|lift|lourd/.test(type) && s.ech > 3 && alea(s) < (b.q === 2 ? 0.28 : 0.08) + 0.45 * gene);
    if (faute) { const h = alea(s); if (h < 0.35) f.bas = 1; else if (h < 0.7) x = (x < 0 ? -1 : 1) * (T.larg + 0.35 + 0.7 * alea(s)); else z = -HD - 0.4 - 0.9 * alea(s); } coup(s, 1, type, x, z, q, f); s.v.faute = faute;
    // Sa place d'après : le volleyeur suit sa balle au filet quand elle est profonde ; les autres reviennent au centre du fond.
    const monte = !T.duo && !faute && o.qui.net && type !== "lob" && alea(s) < o.qui.net * Math.pow(0.8, s.lu.lob) && (b.z < 11.5 || o.qui.net > 0.5); for (const j of s.O) { if (j === o) { j.hz = monte ? 3.4 + 0.7 * s.lu.lob : fond(s); } j.cx = j.hx + (j === o && !T.duo ? borne(x * 0.14, -0.7, 0.7) : 0); j.cz = j.hz; j.attend = 0; j.but = null; j.v = j.vit * 0.45; } ev(s, "frappeA", b.x, b.y, b.z, /smash|lourd/.test(type) ? 2 : type === "lift" ? 1 : 0); recevoir(s);
  }

  /* --- Mettre en jeu, sans attendre --- */
  // D'un jeu à l'autre, il s'adapte à ce que vous avez trop joué, ou il paie les longs échanges : un avis le dit.
  function tourner(s) {
    const j = s.jeu, L = s.lu; L.amorti *= 0.5; L.lob *= 0.5; s.avis = null; if (!s.T.mur) { if (j.am >= 3 && j.am > j.lo) { L.amorti += 1.5; s.avis = "Il guette vos amortis"; } else if (j.lo >= 3) { L.lob += 1.5; s.avis = "Il se méfie du lob"; } else if (j.n && j.ech / j.n > 7.5) { s.fat++; s.avis = s.O.length > 1 ? "Ils fatiguent !" : "Il fatigue !"; } } s.jeu = { am: 0, lo: 0, co: 0, ech: 0, n: 0 }; ev(s, "jeu", 0, 1, 0);
  }
  function engager(s) {
    const T = s.T; s.ech = 0; s.tenus = 0; s.mous = 0; s.v = null; s.pr = null; s.plan = null; s.vise = 0; s.cine = 0; s.dernier = null; s.filet = false; s.R = s.moi; s.lance = null; s.serieC = 0;
    // L'épreuve du milieu du match, une fois ; au marathon, un mur à chaque point.
    if (s.finJeu) { s.finJeu = 0; s.pour = s.contre = 0; tourner(s); } const rang = T.pts === 10 ? Math.floor(s.joues / 4) : s.jeux[0] + s.jeux[1]; s.ep = null; if (T.mur) s.ep = { type: "mur", but: T.mur[Math.min(T.mur.length - 1, rang)], faits: 0 };
    else if (T.ep && T.ep[s.epVue] && rang > s.epVue && s.pour + s.contre >= 2 && !balle(s)) { const k = T.ep[s.epVue++]; s.ep = { type: k, but: k === "mur" ? 8 : k === "sauver" ? 1 : 2, faits: 0, sur: 3, tirs: 0 }; } if (s.ep) ev(s, "epreuve", 0, 1, 0);
    const ep = s.ep && s.ep.type, serv = ep === "cibles" || !ep && (s.essai === 2 || (T.service || T.i < 3 || T.duo) && rang % 2 === 0); s.moiSert = serv; const c = carre(s);
    for (const p of [...s.nous, ...s.O]) { p.humeur = 0; p.attend = 0; p.but = null; p.v = 7.5; } for (const o of s.O) o.hz = fond(s); if (!s.part) { s.moi.hx = 0; s.moi.hz = ZH; }
    const A = s.O[0]; s.serveur = serv ? s.moi : A; if (serv) { s.moi.cx = -c * 0.7; s.moi.cz = -HD - 0.35; A.cx = c * 3; A.cz = 12.6; } else { A.cx = -c * 0.7; A.cz = HD + 0.35; s.moi.cx = c * 2.9; s.moi.cz = ZH - 0.3; if (s.part) { s.moi.cx = s.moi.hx; s.part.cx = s.part.hx; s.part.cz = s.part.hz; } }
    if (/court|fond|coins/.test(ep)) { A.cx = 0; A.hz = A.cz = ep === "fond" ? 3.4 : 11.6; s.moi.cx = 0; } if (ep === "sauver") { A.cx = 0.6; A.hz = A.cz = 3.2; s.moi.cx = -2.6; }
    if (ep === "cibles") allumer(s); phase(s, serv && (T.service || ep) ? "sert" : "serv");
  }
  // La zone allumée d'une épreuve : elle change à chaque balle.
  function allumer(s) { const e = s.ep, k = e.tirs++, a = k % 2 ? 1 : -1; if (e.type === "cibles") { const c = carre(s); e.zone = { x: c * [3.1, 0.95, 2.1][k % 3], z: 5.2, r: 1 }; } else e.zone = e.type === "court" ? { x: a * 2.5, z: 2.4, r: 1.15 } : e.type === "fond" ? { x: a * 1.9, z: 10.1, r: 1.3 } : { x: a * 2.8, z: k === 2 ? 5.6 : 9.6, r: 1.15 }; e.t = s.tr; }
  function servir(s) {
    const o = s.serveur, T = s.T, de = o === s.moi ? 0 : 1, c = carre(s), d = de ? -1 : 1, ep = s.ep && s.ep.type, A = s.O[0]; for (const p of s.O) p.v = p.vit; for (const p of s.nous) p.v = REG.vr;
    if (ep && ep !== "mur") {
      // Une balle d'épreuve : facile à prendre, sauf celle à sauver, qui vous envoie courir.
      const sau = ep === "sauver"; s.v = { x: A.x, y: 1, z: A.z - 0.4 }; A.cote = 1; A.geste = { t: s.tr, type: "coup", haut: false, c: { x: A.x + 0.5, y: 1, z: A.z - 0.4 }, d: 0.5, cote: 1 }; if (!sau) allumer(s); const a = alea(s) < 0.5 ? -1 : 1; coup(s, 1, sau ? "volee" : "coup", sau ? 2.7 : a * (0.4 + 0.9 * alea(s)), sau ? -8.6 : -8, 1, { f: sau ? 0.72 : 0.86, m: sau ? 0.6 : undefined }); s.ech = 2; ev(s, "frappeA", s.v.x, 1, s.v.z, 0); return recevoir(s);
    }
    s.v = { x: o.x + 0.35 * d, y: 2.75, z: o.z + 0.4 * d }; o.geste = { t: s.tr, type: "service", haut: true, c: { x: s.v.x, y: 2.75, z: s.v.z }, d: 0.6, cote: 1 }; s.ech = 1; ev(s, "service", s.v.x, 2.75, s.v.z, 0);
    if (de) { const ext = Math.min(1, 0.25 + 0.07 * T.niv), x = c * mel(2 + 0.6 * alea(s), alea(s) < 0.5 ? 0.9 : 3.5, ext * alea(s)), z = -mel(4.6, 5.9, alea(s)); const b = tirer(s.v, "service", x, z, 2, T.S, { f: T.vs * (s.ep ? 0.8 : 1) }); b.de = 1; b.car = c; b.n = ++s.balles; b.kmh += Math.round(gauss(s) * 3); s.v = b; s.pr = prevoir(s, b); recevoir(s); }
    else { const b = tirer(s.v, "service", c * (1.6 + alea(s)), 4.6 + alea(s), 0, T.S, {}); b.de = 0; b.car = c; b.n = ++s.balles; b.kmh += Math.round(gauss(s) * 3); b.auto = 1; b.varie = false; s.v = b; s.pr = prevoir(s, b); s.moi.cx = s.moi.hx; s.moi.cz = s.moi.hz; phase(s, "part"); repondre(s); }
  }

  /* --- Les points --- */
  // Réussir de justesse vaut 1 000 x (1 + niveau / 2) ; la qualité des coups, le multiplicateur et l'écart font le reste, jusqu'à 3 000. Manqué : moins de 1 000.
  const justesse = s => borne((s.justes / Math.max(1, s.coups) - 0.4) / 0.5, 0.05, 1);
  function score(s) {
    const T = s.T, PM = T.mur ? T.jeux * 2 : T.jeux * T.pts, b = (s.bonus + Math.min(s.rally, 16 * PM)) * (5 / PM) * REG.ech * (1 + 0.05 * Math.min(T.n, 14)) * (T.prime || 1) * justesse(s), ec = s.reussi ? 220 * Math.max(0, 1 - s.perdus / PM) : 0, x = b + ec, v = s.reussi ? 1000 + (x < 900 ? x : 900 + 1100 * (1 - Math.exp((900 - x) / 1300))) : Math.min(980, 720 * Math.min(1, s.stats.points / (T.jeux * T.pts)) + 0.1 * b); return Math.round(v * coef(s.n) / 10) * 10;
  }
  function clore(s) { if (s.ph === "fin") return; phase(s, "fin"); s.v = null; for (const p of s.nous) p.humeur = s.reussi ? 1 : -1; for (const p of s.O) p.humeur = s.reussi ? -1 : 1; ev(s, "clos", 0, 1, -6, s.reussi ? 1 : 0); }
  // Le match : 1 gagné, -1 perdu ; la balle de match, la balle de jeu : pour vous (1), contre vous (-1), les deux (2, à 40 partout).
  const issue = s => s.jeux[0] >= s.T.jeux ? 1 : s.jeux[1] >= s.T.perd ? -1 : 0, cote2 = (a, b) => a && b ? 2 : a ? 1 : b ? -1 : 0, balleJeu = s => cote2(s.pour >= s.T.pts - 1, s.contre >= s.T.pts - 1), balle = s => cote2(s.pour >= s.T.pts - 1 && s.jeux[0] >= s.T.jeux - 1, s.contre >= s.T.pts - 1 && s.jeux[1] >= s.T.perd - 1);
  // Largement mené, il s'accroche : il court mieux, il se trompe moins. Largement devant, il se relâche : de 1 (vous menez de quatre points) à -1.
  const elan = s => s.T.mur ? borne((s.jeux[0] - s.jeux[1]) / 3, -1, 0) : borne((s.stats.points - s.perdus) / 4, -1, 1) * (s.T.D > 3.25 && s.stats.points > s.perdus ? 0.35 : 1);
  // Le point est joué. b : la dernière balle ; pourquoi : "sol", "filet", "dehors", "double", "epreuve".
  function marquer(s, gagne, pourquoi) {
    const b = s.v || {}, T = s.T, P0 = REG.pts, p = { x: b.x || 0, y: 1.6, z: b.z || 0 }, n = b.de === 0, st = s.stats, ep = s.ep && s.ep.type, q = Math.pow(s.mult, 0.7); let mot; s.gagnant = gagne ? 1 : -1; s.gain = 0; s.tenu = false; s.vise = 0; s.lance = null; s.joues++; s.essai = 1; st.echange = Math.max(st.echange, s.ech);
    if (gagne) {
      s.pour++; s.serie++; st.points++; let x = P0.base; if (pourquoi === "sol" && n) {
        const ser = b.type === "service", bord = Math.min((ser ? HW : T.larg) - Math.abs(b.x1), (ser ? SL : HD) - b.z1), line = bord < 0.38; if (ser && !b.auto && !b.oublie) { st.aces++; x += P0.ace; } else if (b.type === "amorti") { st.amortis++; x += P0.amorti; s.lu.amorti++; } else if (b.type === "lob") { st.lobs++; x += P0.lob; s.lu.lob++; } else if (/volee|smash/.test(b.type)) { st.volees++; x += P0.volee; } if (b.contre) x += P0.contre; if (b.q === 2) x += P0.pile; if (b.varie) x += P0.varie; if (line) x *= 1 + P0.ligne;
        mot = ser && !b.auto ? "Ace !" : line ? "Sur la ligne ! + 50 %" : b.contre ? "Contre-pied !" : { amorti: "Amorti gagnant !", lob: "Lob gagnant !", volee: "Volée gagnante !", smash: "Smash gagnant !" }[b.type] || "Coup gagnant !"; s.gain = b.contre || ser || line ? 3 : 2;
      } else if (pourquoi === "epreuve") { x += P0.epreuve; mot = ep === "mur" ? "Mur tenu !" : "Épreuve réussie !"; s.gain = 3; } else { mot = pourquoi === "filet" ? "Dans le filet, point !" : "Dehors, point !"; s.gain = 1; x *= 0.6 + 0.04 * Math.min(10, s.tenus); } if (ep === "sauver") { x += P0.epreuve; mot = "Sauvée !"; s.gain = 3; } x += P0.serie * Math.min(4, s.serie - 1); s.bonus += (x - P0.base * 0.5) * q;
    } else { s.contre++; s.perdus++; s.serie = 0; s.mult = 1; mot = pourquoi === "double" ? "Double faute…" : pourquoi === "filet" ? "Filet…" : pourquoi === "dehors" ? "Dehors…" : pourquoi === "epreuve" ? "Épreuve manquée…" : "Deux rebonds…"; }
    s.jeu.ech += s.ech; s.jeu.n++; if (s.pour >= T.pts || s.contre >= T.pts) { s.finJeu = gagne ? 1 : -1; s.jeux[gagne ? 0 : 1]++; if (gagne) s.gain = 3; }
    dire(s, mot, gagne ? 2 : -1, pourquoi === "epreuve" ? tete(s.R) : p); ev(s, gagne ? "pour" : "perdu", p.x, 0, p.z, gagne ? s.gain : 1); for (const j of s.nous) j.humeur = gagne ? 1 : -1; for (const j of s.O) j.humeur = gagne ? -1 : 1; s.dernierPt = issue(s) !== 0; if (issue(s) > 0) s.reussi = true; phase(s, "res");
  }
  // La balle touche le sol une première fois, ou le filet.
  function rebondir(s) {
    const b = s.v, r = s.pr; ev(s, "rebond", b.x1, 0, b.z1, b.type === "smash" || b.type === "lourd" || b.vh > 27 ? 2 : b.type === "amorti" ? 0 : 1); b.seg = 2; const zo = b.zone, ep = s.ep && s.ep.type;
    if (zo && ep) { const bon = r.dedans && Math.hypot(b.x1 - zo.x, b.z1 - zo.z) <= zo.r + 0.15; s.ep.bon = bon ? 1 : -1; if (bon) { s.ep.faits++; s.bonus += 5 * Math.sqrt(s.mult) + (b.q === 2 ? 3 : 0); dire(s, "Dans la zone !", 2, { x: b.x1, y: 1, z: b.z1 }); ev(s, "bien", b.x1, 0, b.z1, b.q === 2 ? 1 : 0); if (b.type === "amorti") s.stats.amortis++; if (b.type === "lob") s.stats.lobs++; } else dire(s, r.dedans ? "À côté" : "Dehors", -1, { x: b.x1, y: 1, z: b.z1 }); return suiteEp(s); }
    if (!r.dedans) return fauter(s, "dehors");
  }
  // Après une balle d'épreuve : la suivante tout de suite, ou le verdict.
  function suiteEp(s) { const e = s.ep, reste = e.sur - e.tirs; e.zone = null; if (e.faits >= e.but) return marquer(s, true, "epreuve"); if (e.faits + reste < e.but) return marquer(s, false, "epreuve"); phase(s, "encore"); }
  function fauter(s, pourquoi) {
    const b = s.v; if (b.type === "service" && !b.de) { if (s.ep && s.ep.type === "cibles") { dire(s, pourquoi === "filet" ? "Filet" : "Faute", -1, { x: b.x, y: 1.4, z: b.z }); return suiteEp(s); } if (s.essai === 1) { s.essai = 2; dire(s, "Faute : 2e balle", -1, { x: b.x, y: 1.4, z: b.z }); ev(s, "faute", b.x, 0.5, b.z); return phase(s, "deuxieme"); } return marquer(s, false, "double"); }
    if (s.ep && !b.de && /court|fond|coins/.test(s.ep.type)) { dire(s, "Filet", -1, { x: b.x, y: 1.4, z: b.z }); return suiteEp(s); } marquer(s, b.de === 1, pourquoi);
  }
  function bouger(s, p, dt) {
    const go = s.t >= p.attend, but = p.but && go ? p.but : null; if (but) { p.cx = but[0]; p.cz = but[1]; } const nous = !p.qui, dx = go ? p.cx - p.x : 0, dz = go ? p.cz - p.z : 0, d = Math.hypot(dx, dz), v = Math.min(p.v * (nous || !d ? 1 : 1 / Math.hypot(dx / d, dz / d / (dz < 0 ? p.qui.avant : p.qui.arriere))), d * 9), wx = d > 0.01 ? dx / d * v : 0, wz = d > 0.01 ? dz / d * v : 0, ax = wx - p.vx, az = wz - p.vz, n = Math.hypot(ax, az), A = (nous ? 46 : 40) * (nous ? s.T.S.gl : 1), k = n > A * dt ? A * dt / n : 1;
    p.vx += ax * k; p.vz += az * k; p.x += p.vx * dt; p.z += p.vz * dt; if (p.geste && s.tr - p.geste.t > p.geste.d) p.geste = null;
  }
  function unPas(s) {
    if (s.ph === "fiche" || s.fini) return; s.tr += PAS; if (/vient|part|sert/.test(s.ph)) s.vif += PAS; if (s.gel > 0) { s.gel -= PAS; return; } const T = s.T, dt = PAS * allure(s), tv = T.tv; s.t += dt; s.tp += /res|fin/.test(s.ph) ? PAS : dt; const m = s.R, v = s.v, r = s.pr;
    if (s.ph === "vient" && r.S) {
      const e = ecartS(s), d = loinS(s); if (!s.gl.x && !s.gl.z && !s.vise) { m.cx = mel(s.org.x, r.S.x, T.auto); m.cz = mel(s.org.z, r.S.z, T.auto); } if (s.tenu && !s.vise && (d < 0.6 || e > -0.22 && d < (couru(s) ? s.T.plo : REG.pas))) armer(s); if (s.vise && d < REG.fente * 1.3) { m.cx = r.S.x; m.cz = r.S.z; }
      if (s.vise && (s.pasA = (s.pasA || 0) + 1) % 4 === 0) aimanter(s, PAS * 4);
    }
    if (s.lance) { s.lance.t += dt; if ((s.pasA = (s.pasA || 0) + 1) % 4 === 0) aimanter(s, PAS * 4); } for (const p of s.nous) bouger(s, p, dt); for (const p of s.O) bouger(s, p, dt); if (s.ph === "fin") { if (s.tp > 0.8) s.fini = true; return; }
    if (v && v.T && !v.mort) { const t0 = v.t; v.t += dt * tv; const p = ou(v, v.t); v.x = p[0]; v.y = Math.max(0, p[1]); v.z = p[2]; if (/vient|part/.test(s.ph)) { if (v.bas && v.t >= v.bas) { v.mort = 1; v.z = v.de ? 0.12 : -0.12; v.y = Math.min(v.y, 0.8); ev(s, "filet", v.x, v.y, v.z); return fauter(s, "filet"); } if (t0 < v.T && v.t >= v.T && v.seg === 1) { rebondir(s); if (!/vient|part/.test(s.ph)) return; } } }
    switch (s.ph) {
      case "pause": if (s.tp > 0.12) engager(s); break;
      case "serv": if (s.tp > REG.serv) servir(s); break;
      case "encore": if (s.tp > 0.12) { if (s.ep.type === "cibles") { allumer(s); s.moi.cx = -carre(s) * 0.7; s.moi.cz = -HD - 0.35; phase(s, "sert"); } else { s.dernier = null; s.filet = false; s.moi.hz = ZH; s.moi.cx = 0; s.moi.cz = ZH; servir(s); } } break;
      case "deuxieme": if (s.tp > 0.35) { s.v = null; s.moi.cx = -carre(s) * 0.7; s.moi.cz = -HD - 0.35; phase(s, "sert"); } break;
      // Votre service part tout seul, mollement, si rien ne vient : la partie n'attend jamais.
      case "sert": if (s.lance ? s.lance.t > REG.lancer[0] : s.tp > 2.6) servirNous(s, true); break;
      case "vient": if (s.file && v.t >= r.tA) { s.tenu = true; frapper(s); break; } if (r.S && s.tenu && s.vise && v.t >= r.tB && loinS(s) < REG.fente) { frapper(s, true); break; } if (v.t >= v.T + v.T2) marquer(s, false, "sol"); break;
      case "part": { const p = s.plan; if (s.ep && s.ep.type === "mur" && s.ep.faits + 1 >= s.ep.but && !s.v.auto && s.v.de === 0 && r.dedans && !s.ep.dit) { s.ep.faits++; s.ep.dit = 1; return marquer(s, true, "epreuve"); } if (p && !p.rate && v.t >= p.t) { if (s.ep && s.ep.type === "mur" && !v.auto && !v.compte) { v.compte = 1; if (!v.mou) s.ep.faits++; } frapperA(s); break; } if (v.t >= v.T + v.T2) marquer(s, true, "sol"); break; }
      case "res": if (s.tp > REG.res * (s.dernierPt ? 1.4 : s.finJeu ? 1.5 : 1)) { if (s.dernierPt) { clore(s); s.tp = 0.4; } else engager(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "pause"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { creer, pas, unPas, lancer, tour, score, poser, glisser, lever, armer, genre, coupPret, prise, qualite, ecartS, loinS, allure, prevoir, ou, tirer, balle, balleJeu, issue, carre, auFilet, REG, DUR, EL, NIVEAUX, ADV, SURF, COUPS, HW, HWD, HD, SL };

  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra : hauteur HC, recul ZC, place X, penchée (SI, CO) ; F, sa focale ; CY, le milieu de l'image. REF, fixe et droite, sert à peindre les lieux ; en jeu, elle bouge.
  const REF = { F: 575, SI: 0, CO: 1, HC: 7.4, ZC: -17, X: 0, CY: 120 }, Y1 = 272, HF = 350, ZMUR = 18.6, SOL = { r: 34 }, XS = 10.5, ZB = -18.5, ZT = 18.6;   // Y1 : pied du mur peint ; HF : hauteur du fond ; ZMUR : où il se dresse en jeu ; SOL.r : pixels par mètre du sol peint ; XS, ZB, ZT : ses bords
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
  // Les lieux. teinte : celle des ombres ; ombre : longueur portée par mètre de hauteur (x, z) ; brille : reflet du sol ; grain : ce que le sol soulève ; lum : la lumière ;
  // autour, court : couleurs du sol hors et dans les lignes.
  const LIEUX = {
    labo: { teinte: "38,7,90", autour: ["#8FC9A8", "#B4DEC4"], court: ["#3F9A74", "#5DB790"], lignes: "#FFFBF2", ombre: [0.4, -0.22], brille: 0.16, grain: "235,255,240", lum: "255,244,200" },
    officine: { teinte: "50,16,40", autour: ["#7A4A34", "#A86C48"], court: ["#2F7F66", "#4FA688"], lignes: "#FFF3DC", ombre: [-0.3, -0.2], brille: 0.14, grain: "255,232,200", lum: "255,214,140" },
    atelier: { teinte: "16,18,60", autour: ["#4A5270", "#7780A0"], court: ["#3D63A8", "#6A92D4"], lignes: "#FFFBF2", ombre: [0.1, -0.16], brille: 0.18, grain: "225,232,250", lum: "255,236,190" },
    zac: { teinte: "24,60,110", autour: ["#A8C6DE", "#DCECF8"], court: ["#3E7FC0", "#6FA9E0"], lignes: "#FFFFFF", ombre: [0.06, -0.12], brille: 0.36, grain: "255,255,255", lum: "225,245,255" },
    terre: { teinte: "80,20,50", autour: ["#A8502E", "#D98A58"], court: ["#C25E32", "#E8925C"], lignes: "#FFF6E4", ombre: [-0.75, -0.6], brille: 0, grain: "255,190,140", lum: "255,190,110", poudre: 1 },
    jardin: { teinte: "60,30,60", autour: ["#B8603A", "#DD9260"], court: ["#CC6C3E", "#ECA06C"], lignes: "#FFFFFF", ombre: [0.3, -0.4], brille: 0, grain: "255,200,150", lum: "255,250,215", poudre: 1 },
    laverie: { teinte: "14,40,80", autour: ["#6F93AA", "#A6C2D2"], court: ["#4C7F9C", "#7FAFC6"], lignes: "#FFFFFF", ombre: [0.1, -0.14], brille: 0.4, grain: "220,240,255", lum: "210,240,255", eau: 1 },
    bloc: { teinte: "4,24,44", autour: ["#14474A", "#2A6B68"], court: ["#1E6F62", "#37917E"], lignes: "#EFFFF8", ombre: [0, -0.3], brille: 0.12, grain: "200,255,235", lum: "235,255,250" },
    central: { teinte: "8,0,40", autour: ["#1C1056", "#38247E"], court: ["#2D4FB0", "#5478DA"], lignes: "#FFFFFF", ombre: [0.3, -0.25], brille: 0.26, grain: "215,225,255", lum: "255,240,205" },
  };
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"];
  // Un spectateur : un collègue en charlotte, ou un flacon venu voir ; sombre : silhouette de nuit.
  let FOULE = null; function spectateur(g, x, y, e, h, sombre) {
    if (FOULE) g = FOULE; const t = TENUES[Math.floor(h() * TENUES.length)], p = PEAUX[Math.floor(h() * PEAUX.length)], c = h();
    if (h() < 0.3) { g.fillStyle = sombre ? "rgba(44,28,120,.95)" : "rgba(255,255,255,.88)"; g.beginPath(); g.roundRect(x - e * 0.42, y - e * 0.42, e * 0.84, e * 1.5, e * 0.18); g.fill(); g.fillStyle = sombre ? "rgba(70,46,150,.95)" : t; g.fillRect(x - e * 0.42, y + e * 0.2, e * 0.84, e * 0.86); g.fillRect(x - e * 0.24, y - e * 0.74, e * 0.48, e * 0.34); if (!sombre) { g.fillStyle = N; g.beginPath(); g.arc(x - e * 0.16, y - e * 0.08, e * 0.09, 0, 6.3); g.arc(x + e * 0.16, y - e * 0.08, e * 0.09, 0, 6.3); g.fill(); } return; }
    g.fillStyle = sombre ? "rgba(30,14,92,.95)" : t; g.beginPath(); g.roundRect(x - e * 0.5, y - e * 0.05, e, e * 1.2, [e * 0.4, e * 0.4, 0, 0]); g.fill(); g.fillStyle = sombre ? "rgba(52,30,130,.95)" : p; g.beginPath(); g.arc(x, y - e * 0.4, e * 0.36, 0, 6.3); g.fill();
    g.fillStyle = sombre ? "rgba(74,48,160,.95)" : c < 0.45 ? "#A8E3F2" : c < 0.75 ? "#3A2316" : "#8C5A2C"; g.beginPath(); g.arc(x, y - e * 0.5, e * 0.39, Math.PI, 0); g.closePath(); g.fill(); if (!sombre && c > 0.88) { g.fillStyle = p; g.beginPath(); g.arc(x + e * 0.62, y - e * 0.75, e * 0.16, 0, 6.3); g.fill(); g.fillStyle = t; g.fillRect(x + e * 0.42, y - e * 0.7, e * 0.22, e * 0.8); }
  }
  // Un gradin : r rangées, la plus basse au pied y ; e, taille d'un spectateur ; vide, part de sièges vides ; nuit, part de silhouettes.
  function gradin(g, h, x0, x1, y, r, e, siege, vide, nuit) { for (let i = r - 1; i >= 0; i--) { const b = y - i * e * 1.12, q = e * (1 - i * 0.035); g.fillStyle = siege[i % 2]; g.fillRect(x0, b - e * 0.5, x1 - x0, e * 1.7); for (let x = x0 + q * (0.6 + (i % 2) * 0.55); x < x1 - q * 0.3; x += q * 1.22) { if (h() < vide) { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x - q * 0.4, b, q * 0.8, q * 0.7); } else spectateur(g, x + (h() - 0.5) * 2, b, q * 0.86, h, h() < nuit); } g.fillStyle = "rgba(10,2,40," + (0.05 + i * 0.05) + ")"; g.fillRect(x0, b - e * 0.7, x1 - x0, e * 1.8); } }
  // Le bandeau du bas, au ras du court : les affiches des sponsors, garanties sans conflit d'intérêts.
  function bandeau(g, fond, L) { g.fillStyle = fond; g.fillRect(0, 250, W, 24); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(0, 250, W, 1.5); L.forEach(([t, c], i) => { const l = W / L.length; rect(g, i * l + 5, 254, l - 10, 15, 3, "rgba(255,255,255,.1)"); texte(g, t, (i + 0.5) * l, 262, 8.6, c); }); }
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
  const verre = (g, x, y, l, ht, c, forme) => { g.lineJoin = "round"; g.beginPath(); if (forme) { g.moveTo(x - l * 0.16, y - ht); g.lineTo(x + l * 0.16, y - ht); g.lineTo(x + l * 0.16, y - ht * 0.66); g.lineTo(x + l * 0.5, y - 3); g.quadraticCurveTo(x + l * 0.5, y, x + l * 0.4, y); g.lineTo(x - l * 0.4, y); g.quadraticCurveTo(x - l * 0.5, y, x - l * 0.5, y - 3); g.lineTo(x - l * 0.16, y - ht * 0.66); } else g.roundRect(x - l / 2, y - ht, l, ht, [3, 3, l * 0.2, l * 0.2]); g.closePath(); g.save(); g.fillStyle = "rgba(255,255,255,.5)"; g.fill(); g.clip(); g.fillStyle = c; g.fillRect(x - l, y - ht * (forme ? 0.48 : 0.7), l * 2, ht); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x - l * 0.34, y - ht, l * 0.12, ht); g.restore(); g.strokeStyle = N; g.lineWidth = 1.6; g.stroke(); };
  const DECORS = {
    // Le laboratoire au matin : carrelage clair, grande fenêtre, verrerie géante sur la paillasse, collègues au premier rang.
    labo(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#BFE0E8", "#E6F4EE", "#F7F1DC"]); g.fillRect(0, 0, W, 300); g.strokeStyle = "rgba(60,120,130,.16)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x < W; x += 18) { g.moveTo(x, 40); g.lineTo(x, 272); } for (let y = 44; y < 272; y += 18) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
      rect(g, 116, 82, 128, 92, 5, "#5B4AA8"); g.fillStyle = deg(g, 0, 86, 0, 170, ["#7CC4F0", "#D5F0FA", "#FFF6D0"]); g.fillRect(121, 87, 118, 82); halo(g, 214, 108, 66, "255,246,190", 0.9); g.fillStyle = "#6FAE86"; g.beginPath(); g.moveTo(121, 169); g.quadraticCurveTo(150, 138, 180, 158); g.quadraticCurveTo(210, 140, 239, 169); g.fill(); g.fillStyle = "#5B4AA8"; g.fillRect(178, 87, 4, 82); g.fillRect(121, 122, 118, 3);
      for (const [x, y] of [[6, 122], [256, 122]]) { rect(g, x, y, 98, 5, 1, "#8A5A3A"); rect(g, x, y + 5, 98, 3, 1, "rgba(38,7,109,.25)"); } const T = [O, V, "#5FBF97", B, Y, P, "#D8573F"]; for (let i = 0; i < 6; i++) { verre(g, 20 + i * 15.5, 122, 12, 20 + (i * 7) % 15, T[i], i % 2); verre(g, 270 + i * 15.5, 122, 12, 22 + (i * 11) % 14, T[6 - i], (i + 1) % 2); }
      const bas = deg(g, 0, 210, 0, 254, ["#F7E7B8", "#D9BE84"]); g.fillStyle = bas; g.fillRect(0, 208, W, 46); g.fillStyle = "#FFF6DA"; g.fillRect(0, 206, W, 5); for (const [x, l, ht, c, f] of [[34, 46, 74, O, 1], [82, 22, 58, "#5FBF97", 0], [292, 26, 66, V, 0], [328, 44, 60, "#4FA3DE", 1]]) verre(g, x, 209, l, ht, c, f); ecusson(g, logo, 180, 192, 15); for (let i = 0; i < 17; i++) spectateur(g, 12 + i * 21, 230 + (i % 2) * 4, 17, h); bandeau(g, "#2A5E50", [["PAILLASSE 1", Y], ["LOT CONFORME", "#FFFFFF"], ["PIPETEZ JUSTE", "#A8E3F2"]]);
    },
    // L'officine ancienne : boiseries, pots de porcelaine, lampes chaudes et croix verte.
    officine(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#3A1C2E", "#6B3A2C", "#8F5434"]); g.fillRect(0, 0, W, 300); for (let c = 0; c < 6; c++) { const x = c * 60; rect(g, x + 2, 66, 56, 142, 3, "#5A2E26"); rect(g, x + 5, 70, 50, 134, 2, "#3B1B1E"); for (let r = 0; r < 4; r++) { const y = 102 + r * 33; g.fillStyle = "#A5683E"; g.fillRect(x + 4, y, 52, 4); for (let i = 0; i < 3; i++) { const px = x + 14 + i * 16, t = ["#F4EEFF", "#DDE9F6", "#FFF3DC"][(c + r + i) % 3]; g.fillStyle = t; g.beginPath(); g.roundRect(px - 6, y - 19, 12, 19, 3); g.fill(); g.fillStyle = [B, O, "#3E9B76", P, Y][(c * 2 + r + i) % 5]; g.fillRect(px - 6, y - 13, 12, 6); g.fillStyle = "#C99258"; g.beginPath(); g.roundRect(px - 5, y - 23, 10, 4, 2); g.fill(); g.fillStyle = "rgba(20,4,40,.22)"; g.fillRect(px + 2, y - 19, 4, 19); } } }
      for (const x of [60, 300]) { g.strokeStyle = "#2A1018"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 92); g.stroke(); halo(g, x, 100, 74, "255,214,140", 0.75); g.fillStyle = "#3E9B76"; g.beginPath(); g.moveTo(x - 15, 100); g.quadraticCurveTo(x, 80, x + 15, 100); g.fill(); g.fillStyle = "#FFF3C8"; g.beginPath(); g.ellipse(x, 100, 11, 3.4, 0, 0, 6.3); g.fill(); }
      halo(g, 180, 118, 62, "90,240,160", 0.55); g.fillStyle = "#2F9A66"; g.strokeStyle = "#0E3A2A"; g.lineWidth = 2; g.beginPath(); for (const [a, b] of [[-9, -27], [9, -27], [9, -9], [27, -9], [27, 9], [9, 9], [9, 27], [-9, 27], [-9, 9], [-27, 9], [-27, -9], [-9, -9]]) g.lineTo(180 + a, 118 + b); g.closePath(); g.fill(); g.stroke(); ecusson(g, logo, 180, 118, 12, "#5CF0A0");
      g.fillStyle = "#4A2320"; g.fillRect(0, 206, W, 48); g.fillStyle = "#C98B4C"; g.fillRect(0, 203, W, 6); for (let i = 0; i < 18; i++) spectateur(g, 8 + i * 20.5, 228 + (i % 2) * 5, 17, h); bandeau(g, "#2A1018", [["OFFICINE", Y], ["DEPUIS J-1", "#FFFFFF"], ["SANS ORDONNANCE", "#8FF0C0"]]);
    },
    // L'atelier des robots : convoyeur de flacons, bras jaunes au repos, lampes industrielles.
    atelier(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#1B2146", "#39446E", "#6B78A2"]); g.fillRect(0, 0, W, 300); for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.1)"; g.fillRect(i * 15, 40, 8, 232); } g.strokeStyle = "#12173A"; g.lineWidth = 5; for (const y of [76, 92]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (const [x, s] of [[58, 1], [302, -1], [180, 1]]) { const y = 204, k = x === 180 ? 0.7 : 1, L = [[x, y], [x + 4 * s, y - 42 * k], [x + 34 * s * k, y - 74 * k], [x + 58 * s * k, y - 52 * k]]; if (x === 180) continue; for (const [c, l] of [[N, 15], ["#F2B632", 10]]) { g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = "round"; g.beginPath(); L.forEach(q => g.lineTo(q[0], q[1])); g.stroke(); } for (const q of L.slice(1)) { g.fillStyle = N; g.beginPath(); g.arc(q[0], q[1], 7, 0, 6.3); g.fill(); g.fillStyle = "#DCE1EE"; g.beginPath(); g.arc(q[0], q[1], 3.5, 0, 6.3); g.fill(); } rect(g, x - 17, y - 8, 34, 16, 3, N); }
      rect(g, 128, 100, 104, 58, 6, "#12173A"); rect(g, 133, 105, 94, 48, 3, "#0E3A4A"); ecusson(g, logo, 152, 129, 14, "#5CF0A0"); g.strokeStyle = "#5CF0A0"; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(174 + i * 5.6, 129 + [0, 0, -4, 12, -16, 7, 0, 0, 0][i]); g.stroke();
      rect(g, 0, 186, W, 14, 0, "#2A3160"); for (let i = 0; i < 24; i++) { g.fillStyle = "#8E97B8"; g.beginPath(); g.arc(8 + i * 15, 193, 4.4, 0, 6.3); g.fill(); } for (let i = 0; i < 12; i++) verre(g, 15 + i * 30, 186, 13, 22, [O, "#5FBF97", V][i % 3], 0); g.fillStyle = "#232A54"; g.fillRect(0, 200, W, 54); for (let x = -8; x < W; x += 20) { g.fillStyle = "#F2B632"; g.beginPath(); g.moveTo(x, 208); g.lineTo(x + 8, 200); g.lineTo(x + 18, 200); g.lineTo(x + 10, 208); g.fill(); }
      for (let i = 0; i < 17; i++) spectateur(g, 12 + i * 21, 230 + (i % 2) * 5, 17, h); for (const x of [90, 270]) { halo(g, x, 82, 70, "255,236,190", 0.6); g.fillStyle = "#DCE1EE"; g.beginPath(); g.ellipse(x, 80, 20, 5, 0, 0, 6.3); g.fill(); } bandeau(g, "#12173A", [["ROBOTIQUE", "#F2B632"], ["CADENCE NOMINALE", "#FFFFFF"], ["GRAISSEZ-MOI", "#8FC7E8"]]);
    },
    // La zone propre : plafond de lumière, vitrage du couloir où l'on se presse en combinaison.
    zac(g, h, logo) {
      salle(g, ["#C9DFF0", "#EAF4FB", "#BFD6E8"], ["#DDEBF6", "#9FBCD4"], ["#86ABC8", "#D2E6F5"]); for (let z = -3; z < 11; z += 2.4) { plan(g, [[-5.6, 9.55, z], [5.6, 9.55, z], [5.6, 9.55, z + 1.5], [-5.6, 9.55, z + 1.5]], "#FFFFFF"); } halo(g, 180, 66, 220, "255,255,255", 0.75, 0.3);
      rect(g, 40, 134, 280, 88, 8, "#7F9CB4"); g.fillStyle = deg(g, 40, 134, 320, 222, ["#5F8CB2", "#A6CBE4", "#5A84A8"]); g.fillRect(46, 140, 268, 76); for (let i = 0; i < 13; i++) { const x = 58 + i * 20.6, y = 186 + (i % 2) * 6; g.fillStyle = "#F7FBFF"; g.beginPath(); g.roundRect(x - 9, y - 4, 18, 36, [8, 8, 0, 0]); g.fill(); g.beginPath(); g.arc(x, y - 12, 8.4, 0, 6.3); g.fill(); g.fillStyle = PEAUX[i % 4]; g.fillRect(x - 6, y - 15, 12, 5); g.fillStyle = "#8FD0E8"; g.fillRect(x - 6, y - 10, 12, 6); } g.fillStyle = "rgba(255,255,255,.26)"; for (const x of [70, 190, 262]) { g.beginPath(); g.moveTo(x + 22, 140); g.lineTo(x + 44, 140); g.lineTo(x + 14, 216); g.lineTo(x - 8, 216); g.fill(); } g.fillStyle = "#7F9CB4"; for (const x of [130, 226]) g.fillRect(x, 140, 4, 76);
      ecusson(g, logo, 180, 114, 17, "#3E7FC0"); for (const x of [22, 338]) { rect(g, x - 11, 150, 22, 30, 3, "#F3F9FD"); rect(g, x - 8, 154, 16, 10, 2, "#0E3A4A"); g.fillStyle = "#37E08B"; g.beginPath(); g.arc(x, 172, 3, 0, 6.3); g.fill(); } g.fillStyle = "#DCEBF6"; g.fillRect(0, 222, W, 30); bandeau(g, "#2F6FA8", [["CLASSE A", "#FFFFFF"], ["45 PASCALS", Y], ["SAS À GAUCHE", "#D5F0FA"]]);
    },
    // La terre battue au couchant : tribunes de bois, platanes, l'hôpital en ombre chinoise.
    terre(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 236, ["#4A3488", "#B8508A", "#F58A5E", "#FFD48A"]); g.fillRect(0, 0, W, 260); halo(g, 262, 176, 150, "255,214,120", 0.95); g.fillStyle = "#FFF3C4"; g.beginPath(); g.arc(262, 176, 19, 0, 6.3); g.fill(); for (let i = 0; i < 6; i++) { const x = h() * W, y = 78 + h() * 70; g.fillStyle = "rgba(255,170,130,.4)"; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + j * 18, y + (h() - 0.5) * 5, 22, 3.6, 0, 0, 6.3); g.fill(); } }
      immeubles(g, h, 214, [[58, "#8A4478", ["#FFE2A0", 0.3], 34]]); rect(g, 60, 150, 50, 64, 2, "#6A3068"); rect(g, 74, 136, 22, 18, 2, "#6A3068"); g.fillStyle = "#FFE2A0"; g.fillRect(83, 139, 4, 12); g.fillRect(79, 143, 12, 4); for (const [x, r] of [[18, 34], [142, 24], [338, 36]]) { g.fillStyle = "#3A1D42"; g.fillRect(x - 3, 180, 6, 36); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "#4B2A52" : "#5E3558"; g.beginPath(); g.arc(x + (h() - 0.5) * r * 1.5, 172 + (h() - 0.5) * r, r * 0.42, 0, 6.3); g.fill(); } }
      gradin(g, h, 0, W, 236, 3, 15, ["#7A3A34", "#8C4638"], 0.06, 0.2); ecusson(g, logo, 180, 184, 15); bandeau(g, "#5A2440", [["KAOLIN D'OR", Y], ["TERRE OFFICINALE", "#FFFFFF"], ["CALME DIGESTIF", "#FFC6A0"]]);
    },
    // Le court du jardin en plein midi : ciel bleu, haies taillées, parasols.
    jardin(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 230, ["#3E9AE0", "#8FD0F4", "#E2F6FC"]); g.fillRect(0, 0, W, 260); halo(g, 66, 84, 90, "255,252,215", 0.9); for (let i = 0; i < 5; i++) { const x = 30 + h() * 300, y = 84 + h() * 52; g.fillStyle = "rgba(255,255,255,.85)"; for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + j * 13, y - (j % 2) * 5, 14, 8, 0, 0, 6.3); g.fill(); } } g.fillStyle = "#5FA36A"; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(i * 34, 204, 28, 26 + h() * 20, 0, 0, 6.3); g.fill(); } g.fillStyle = "#2F7A4C"; g.fillRect(0, 194, W, 26); g.fillStyle = "#3F9460"; for (let x = 6; x < W; x += 13) { g.beginPath(); g.arc(x, 195, 8, 0, 6.3); g.fill(); }
      gradin(g, h, 0, W, 238, 2, 16, ["#F4EEFF", "#E2D8F4"], 0.05, 0); for (const [x, c] of [[44, O], [128, "#FFFFFF"], [232, "#5B9BD8"], [318, Y]]) { g.strokeStyle = "#FFFFFF"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, 172); g.lineTo(x, 226); g.stroke(); g.fillStyle = c; g.strokeStyle = N; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 30, 184); g.quadraticCurveTo(x, 150, x + 30, 184); for (let i = 3; i >= 0; i--) g.quadraticCurveTo(x - 30 + i * 15 + 7.5, 178, x - 30 + i * 15, 184); g.fill(); g.stroke(); } ecusson(g, logo, 180, 176, 15); bandeau(g, "#2F6B4A", [["JARDIN DES SIMPLES", Y], ["OMBRE SUR AVIS", "#FFFFFF"], ["EAU POTABLE", "#A8E3F2"]]);
    },
    // La laverie : grands hublots qui tournent, tuyaux, vapeur.
    laverie(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#24506E", "#4F86A2", "#8FBACB"]); g.fillRect(0, 0, W, 300); g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x < W; x += 15) { g.moveTo(x, 40); g.lineTo(x, 272); } for (let y = 44; y < 272; y += 15) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); for (const [y, c] of [[84, "#C98B4C"], [96, "#DCE1EE"]]) { g.strokeStyle = N; g.lineWidth = 9; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.strokeStyle = c; g.lineWidth = 5.5; g.stroke(); }
      for (const [x, r] of [[52, 38], [180, 44], [308, 38]]) { rect(g, x - r - 9, 160 - r - 11, 2 * r + 18, 2 * r + 24, 8, "#E9F2F7"); g.strokeStyle = N; g.lineWidth = 2; g.stroke(); g.fillStyle = "#9FB9CD"; g.beginPath(); g.arc(x, 162, r, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = deg(g, 0, 162 - r, 0, 162 + r, ["#0E3A5A", "#2F86B8"]); g.beginPath(); g.arc(x, 162, r * 0.8, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 11; i++) { g.beginPath(); g.arc(x + (h() - 0.5) * r * 1.1, 162 + h() * r * 0.5, 1.5 + h() * 4, 0, 6.3); g.fill(); } for (let i = 0; i < 3; i++) { g.fillStyle = "#37E08B"; g.beginPath(); g.arc(x - r + 4 + i * 8, 160 - r - 4, 2, 0, 6.3); g.fill(); } }
      ecusson(g, logo, 180, 162, 16, "#8FD0E8"); g.fillStyle = "#355F78"; g.fillRect(0, 214, W, 40); for (let i = 0; i < 17; i++) spectateur(g, 12 + i * 21, 234 + (i % 2) * 4, 16, h); for (let i = 0; i < 9; i++) halo(g, h() * W, 120 + h() * 110, 26 + h() * 30, "240,250,255", 0.3); bandeau(g, "#163A54", [["CYCLE LONG", "#8FD0E8"], ["SOL GLISSANT", Y], ["RINÇAGE FINAL", "#FFFFFF"]]);
    },
    // Le bloc : pénombre verte, deux scialytiques, la galerie vitrée des observateurs.
    bloc(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 272, ["#04181E", "#0E3A40", "#1F5F60"]); g.fillRect(0, 0, W, 300); rect(g, 14, 116, 332, 74, 8, "#0A2A30"); g.fillStyle = deg(g, 0, 120, 0, 186, ["#164C54", "#2A6F74"]); g.fillRect(19, 121, 322, 64); g.save(); g.beginPath(); g.rect(19, 121, 322, 64); g.clip(); gradin(g, h, 19, 341, 172, 3, 16, ["#123E46", "#18505A"], 0.08, 0.5); g.restore(); g.fillStyle = "#0A2A30"; for (const x of [98, 180, 262]) g.fillRect(x - 2, 121, 4, 64); g.fillStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(60, 121); g.lineTo(100, 121); g.lineTo(60, 185); g.lineTo(24, 185); g.fill();
      for (const x of [92, 268]) { g.strokeStyle = "#8FA9BE"; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 40); g.lineTo(x + (x < 180 ? 18 : -18), 74); g.lineTo(x, 92); g.stroke(); halo(g, x, 104, 110, "235,255,250", 0.6); g.fillStyle = "#DCE8EE"; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.ellipse(x, 98, 42, 13, 0, 0, 6.3); g.fill(); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(x + Math.cos(a) * 27, 101 + Math.sin(a) * 6.6, 7.6, 3, 0, 0, 6.3); g.fill(); } }
      for (const [x, c] of [[40, "#37E08B"], [320, "#FFB27A"]]) { rect(g, x - 22, 198, 44, 30, 4, "#071E24"); g.strokeStyle = c; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(x - 18 + i * 4.5, 213 + [0, 0, -3, 9, -11, 4, 0, 0, 0][i]); g.stroke(); } ecusson(g, logo, 180, 212, 15, "#5CF0A0"); g.fillStyle = "#0E3338"; g.fillRect(0, 232, W, 20); bandeau(g, "#04181E", [["CHAMP STÉRILE", "#8FF0C0"], ["SILENCE, SERVICE", "#FFFFFF"], ["COMPRESSES OK", Y]]);
    },
    // Le central : grand stade de nuit, deux anneaux de tribunes, projecteurs, écran géant.
    central(g, h, logo) {
      g.fillStyle = deg(g, 0, 40, 0, 150, ["#04021C", "#120A44"]); g.fillRect(0, 0, W, 300); for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(255,255,255," + (0.2 + h() * 0.6) + ")"; g.fillRect(h() * W, 40 + h() * 60, 1.2, 1.2); } gradin(g, h, 0, W, 166, 5, 11, ["#1D1056", "#271662"], 0.03, 0.62); g.fillStyle = "#0A0430"; g.fillRect(0, 174, W, 13); for (let i = 0; i < 9; i++) texte(g, i % 2 ? "FINALE" : "CENTRAL", 20 + i * 40, 181, 7.6, i % 2 ? Y : "#8FE0FF"); gradin(g, h, 0, W, 238, 4, 14.5, ["#2A1870", "#33207F"], 0.02, 0.24);
      rect(g, 126, 78, 108, 62, 5, "#0A0430"); rect(g, 130, 82, 100, 54, 3, "#1E3A9A"); halo(g, 180, 109, 60, "143,224,255", 0.4); if (FOULE) { FOULE.save(); FOULE.globalCompositeOperation = "destination-out"; FOULE.fillRect(126, 78, 108, 62); FOULE.restore(); } ecusson(g, logo, 180, 109, 21);
      for (const x of [34, 326]) { g.strokeStyle = "#0A0430"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 150); g.lineTo(x, 62); g.stroke(); rect(g, x - 20, 50, 40, 22, 3, "#0A0430"); for (let i = 0; i < 8; i++) { const a = x - 14 + (i % 4) * 9.4, b = 56 + (i >> 2) * 10; halo(g, a, b, 15, "255,246,215", 0.5); g.fillStyle = "#FFFBEA"; g.beginPath(); g.arc(a, b, 3.2, 0, 6.3); g.fill(); } } for (let i = 0; i < 20; i++) halo(g, h() * W, 120 + h() * 110, 4, "255,250,230", 0.6); bandeau(g, "#0A0430", [["PHARMACOTECHNIE", Y], ["LOT FINAL", "#FF9A7A"], ["LIBÉREZ LA BALLE", "#8FE0FF"]]);
    },
  };
  /* --- Le lieu, peint une fois : le fond, le public à part (il se lève quand vous marquez), le sol vu à la verticale --- */
  // La matière du sol, vue de haut : peinte une fois, puis couchée en perspective à chaque image, bande par bande. Les lignes sont tracées en direct.
  function matiere(g, L, h, nom, logo, surf) {
    const R0 = SOL.r, wt = 2 * XS * R0, ht = (ZT - ZB) * R0, X = x => (x + XS) * R0, Zv = z => (ZT - z) * R0, pave = (a, b, c, d, k) => { g.fillStyle = k; g.fillRect(X(a), Zv(d), (b - a) * R0, (d - c) * R0); }; g.fillStyle = deg(g, 0, 0, 0, ht, L.autour); g.fillRect(0, 0, wt, ht);
    if (!L.poudre) pave(-HWD - 0.05, HWD + 0.12, -HD - 0.12, HD, "rgba(10,2,40,.2)"); g.fillStyle = deg(g, 0, Zv(HD), 0, Zv(-HD), L.court); g.fillRect(X(-HWD), Zv(HD), 2 * HWD * R0, 2 * HD * R0);
    if (surf === "paillasse") { for (let z = -HD, i = 0; z < HD; z += 1.98, i++) if (i % 2) pave(-HWD, HWD, z, Math.min(HD, z + 1.98), "rgba(255,255,255,.06)"); for (let i = 0; i < 1600; i++) { g.fillStyle = h() < 0.5 ? "rgba(10,2,40,.09)" : "rgba(255,255,255,.1)"; g.fillRect(h() * wt, h() * ht, 2.6, 1.8); } }
    else if (surf === "kaolin") { for (let i = 0; i < 5200; i++) { g.fillStyle = h() < 0.5 ? "rgba(110,40,16,.17)" : "rgba(255,236,210,.17)"; g.fillRect(h() * wt, h() * ht, 1.5 + h() * 2, 1.4 + h()); } g.strokeStyle = "rgba(255,236,210,.13)"; g.lineWidth = 5; for (let i = 0; i < 26; i++) { const y = i * ht / 26 + h() * 14; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(wt * 0.3, y + 18, wt * 0.7, y - 16, wt, y + 6); g.stroke(); } for (const z of [-HD, HD]) halo(g, X(0), Zv(z), 5.2 * R0, "255,232,205", 0.3, 0.32); }
    else if (surf === "resine") { for (let i = 0; i < 900; i++) { g.fillStyle = h() < 0.5 ? "rgba(255,255,255,.16)" : "rgba(20,60,110,.12)"; g.fillRect(h() * wt, h() * ht, 2, 2); } for (let x = -XS; x < XS; x += 3.5) pave(x, x + 0.04, ZB, ZT, "rgba(30,80,130,.2)"); }
    else if (surf === "mouille") { for (let x = -XS; x < XS; x += 1) pave(x, x + 0.05, ZB, ZT, "rgba(10,40,70,.24)"); for (let z = ZB; z < ZT; z += 1) pave(-XS, XS, z, z + 0.05, "rgba(10,40,70,.24)"); for (let i = 0; i < 26; i++) { const x = X((h() - 0.5) * 17), y = Zv(ZB + h() * (ZT - ZB)), r = (0.5 + h() * 1.3) * R0; g.fillStyle = "rgba(225,244,255,.17)"; g.beginPath(); g.ellipse(x, y, r, r * 0.72, h() * 3, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.4, r * 0.16, -0.5, 0, 6.3); g.fill(); } }
    else { for (let z = ZB; z < ZT; z += 0.22) pave(-XS, XS, z, z + 0.07, "rgba(0,20,24,.1)"); for (let x = -XS; x < XS; x += 2.75) pave(x, x + 0.06, ZB, ZT, "rgba(235,255,248,.14)"); }
    g.lineCap = "round"; if (!L.poudre) for (let i = 0; i < 44; i++) { const x = X((h() - 0.5) * 8), y = Zv((h() < 0.5 ? -1 : 1) * (10 + h() * 3.4)), a = h() * 6.3, l = 8 + h() * 20; g.strokeStyle = "rgba(20,4,50,.12)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.8, y + Math.sin(a + 0.5) * l * 1.8); g.stroke(); }
    if (logo) for (const z of [-15.6, 14.4]) { g.globalAlpha = 0.15; g.drawImage(logo, X(-1.3), Zv(z + 1.3), 2.6 * R0, 2.6 * R0); g.globalAlpha = 1; }
    const poly = (Q, c) => { g.beginPath(); for (const [x, z] of Q) g.lineTo(X(x), Zv(z)); g.closePath(); g.fillStyle = c; g.fill(); }, rond = (x, z, r, a) => halo(g, X(x), Zv(z), r * R0, L.lum, a); g.save(); g.globalCompositeOperation = "lighter";
    if (nom === "labo") for (let i = 0; i < 2; i++) { const x = -3.6 + i * 4.4; poly([[x, 14], [x + 3, 14], [x + 6, -8], [x + 2.6, -8]], deg(g, 0, Zv(14), 0, Zv(-8), ["rgba(255,244,190,.3)", "rgba(255,244,190,0)"])); } if (nom === "terre") poly([[XS, ZT], [XS, 0], [-6, ZB], [-1, ZT]], deg(g, wt, 0, wt * 0.3, ht * 0.8, ["rgba(255,190,100,.4)", "rgba(255,160,90,.1)", "rgba(255,140,80,0)"]));
    if (/officine|atelier|zac|laverie/.test(nom)) for (const z of [10, 0, -10]) for (const x of [-4, 4]) rond(x, z, 5.4, 0.22); if (nom === "bloc") for (const [x, z] of [[-2.6, 5], [2.6, 5], [0, -10]]) rond(x, z, 6.5, 0.26); if (nom === "central") for (const [x, z] of [[-5, 9], [5, 9], [-5, -9], [5, -9]]) rond(x, z, 7.4, 0.24); if (nom === "jardin") for (let i = 0; i < 26; i++) rond((h() - 0.5) * 20, ZB + h() * 36, 0.8 + h() * 1.6, 0.08); g.restore();
  }
  const PEINTS = {}; function peindre(nom, ech, petit, surf) {
    const K = petit ? 1.3 : borne((ech || 2) * 1.25, 1.4, 3), cle = nom + "-" + surf + (petit ? "-p" : ""), police = !document.fonts || document.fonts.check("800 12px 'Bricolage Grotesque'"), im = marque(), D = PEINTS[cle]; if (D && Math.abs(D.K - K) < 0.01 && (D.police || !police) && (D.logo || !im.pret)) return D;
    const M = Object.keys(PEINTS).filter(k => /-p$/.test(k) === !!petit && k !== cle); if (M.length > (petit ? 1 : 0)) delete PEINTS[M[0]];   // un seul grand décor en mémoire, deux petits pour les règles
    const L = LIEUX[nom], a = toile(W * K, HF * K), b = toile(W * K, HF * K), dv = petit ? 2 : 1, c = toile(2 * XS * SOL.r / dv, (ZT - ZB) * SOL.r / dv), g = a.getContext("2d"), f = b.getContext("2d"), h = hasard(nom.length * 97 + 5), lo = im.pret ? im.im : null; g.scale(K, K); f.scale(K, K);
    FOULE = f; sous(REF, () => { DECORS[nom](g, h, lo); }); FOULE = null; g.clearRect(0, Y1, W, HF); f.clearRect(0, 251, W, HF); g.fillStyle = deg(g, 0, Y1 - 10, 0, Y1, ["rgba(10,2,40,0)", "rgba(10,2,40,.3)"]); g.fillRect(0, Y1 - 10, W, 10);
    const m = c.getContext("2d"); if (petit) m.scale(0.5, 0.5); matiere(m, L, h, nom, lo, surf); return PEINTS[cle] = { fond: a, foule: b, sol: c, K, police, logo: im.pret, r: SOL.r / dv };
  }
  // Un décor gardé en mémoire peut revenir vide (mémoire des canevas purgée par le navigateur) : un pixel témoin le dit.
  let TEMOIN = null; function perdu(c, x, y) { if (!TEMOIN) TEMOIN = toile(1, 1).getContext("2d", { willReadFrequently: true }); TEMOIN.clearRect(0, 0, 1, 1); TEMOIN.drawImage(c, x, y, 1, 1, 0, 0, 1, 1); return TEMOIN.getImageData(0, 0, 1, 1).data[3] < 10; }
  // La balle : jaune vif, le logo de la pharmacotechnie sur la face. Dessinée une fois, puis tournée.
  function spriteBalle(logo) {
    const c = toile(128, 128), g = c.getContext("2d"); g.translate(64, 64); g.beginPath(); g.arc(0, 0, 54, 0, 6.3); const d = g.createRadialGradient(-18, -20, 6, 0, 0, 58); d.addColorStop(0, "#FBFFB4"); d.addColorStop(0.5, "#E9F04A"); d.addColorStop(1, "#B9C41E"); g.fillStyle = d; g.fill(); g.save(); g.clip(); g.strokeStyle = "#FFFFFF"; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 74, 0, 44, 0, 6.3); g.stroke(); } g.restore();
    g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, 33, 0, 6.3); g.fill(); if (logo) g.drawImage(logo, -31, -31, 62, 62); else { g.fillStyle = V; g.fillRect(-20, -4, 40, 8); } g.strokeStyle = N; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 55, 0, 6.3); g.stroke(); return c;
  }
  let MARQUE = null; const marque = () => { if (!MARQUE) { MARQUE = { im: new Image(), pret: false, vol: spriteBalle(null) }; MARQUE.im.onload = () => { MARQUE.pret = true; MARQUE.vol = spriteBalle(MARQUE.im); }; MARQUE.im.src = ICI + "../../img/menu-pharmacogames.webp"; } return MARQUE; };
  /* --- Les corps : un squelette en trois dimensions, projeté --- */
  // Une pose : hauteur du bassin, buste penché de côté et en avant, torsion ; main gauche, main droite, pied gauche, pied droit (droite, haut, avant) ; direction
  // de la raquette (droite, haut, avant) ; tamis de face (1) ou de profil (0). CD, coup droit ; RV, revers à deux mains ; H, au-dessus de la tête ; V, volée.
  const POSES = {
    pret: [0.72, 0, 0.26, 0, 0.02, 0.96, 0.42, 0.2, 0.92, 0.36, -0.32, 0, 0.06, 0.32, 0, -0.02, -0.34, 0.72, 0.6, 0.5],
    armeCD: [0.72, 0.04, 0.12, 0.85, 0.02, 1.2, 0.5, 0.6, 1.14, -0.34, -0.18, 0, 0.3, 0.3, 0, -0.2, 0.3, 0.74, -0.6, 0.55], fouetCD: [0.76, 0.02, 0.18, -0.05, -0.4, 1.16, 0.12, 0.34, 0.96, 0.4, -0.22, 0, 0.32, 0.3, 0, -0.12, 0.92, 0.08, 0.38, 1], suiteCD: [0.84, 0, 0.14, -0.9, -0.36, 1.24, 0.1, -0.26, 1.52, 0.24, -0.22, 0, 0.26, 0.14, 0, 0.14, -0.55, 0.3, -0.78, 0.4],
    armeRV: [0.72, -0.04, 0.12, -0.85, -0.5, 1.06, -0.1, -0.4, 1.02, -0.02, -0.28, 0, -0.18, 0.18, 0, 0.3, -0.35, 0.66, -0.66, 0.55], fouetRV: [0.76, -0.02, 0.18, 0.05, -0.36, 0.98, 0.36, -0.28, 0.94, 0.4, -0.3, 0, -0.1, 0.2, 0, 0.32, -0.92, 0.08, 0.38, 1], suiteRV: [0.84, 0, 0.12, 0.8, 0.16, 1.5, 0.26, 0.28, 1.46, 0.26, -0.14, 0, 0.12, 0.22, 0, 0.26, 0.55, 0.3, -0.78, 0.4],
    armeH: [0.74, -0.04, -0.06, 0.7, -0.26, 1.86, 0.36, 0.48, 1.5, -0.2, -0.16, 0, 0.24, 0.24, 0, -0.26, -0.1, 0.84, -0.52, 0.5], fouetH: [0.98, -0.05, 0.14, -0.2, -0.42, 1.14, 0.08, 0.2, 1.94, 0.24, -0.14, 0.1, -0.1, 0.2, 0.12, 0.2, 0.04, 0.95, 0.3, 1], suiteH: [0.82, -0.02, 0.42, -0.9, -0.42, 1, -0.16, -0.22, 0.94, 0.46, -0.18, 0, 0.3, 0.22, 0.12, -0.3, -0.5, -0.72, 0.46, 0.25],
    armeV: [0.68, 0, 0.26, 0.3, -0.14, 1.14, 0.42, 0.42, 1.2, 0.2, -0.3, 0, 0.12, 0.32, 0, -0.04, 0.24, 0.9, 0.34, 0.9], fente: [0.52, 0.06, 0.34, 0.1, -0.5, 1.12, -0.2, 0.42, 0.72, 0.6, -0.5, 0, -0.3, 0.5, 0, 0.42, 0.88, 0.1, 0.46, 0.95],
    glisse: [0.58, 0.1, 0.14, 0.2, -0.46, 1.1, 0.24, 0.46, 1.02, 0.2, -0.52, 0, 0.02, 0.56, 0, 0.16, 0.3, 0.7, 0.5, 0.5], joie: [0.9, 0, 0, 0, -0.42, 1.94, 0.02, 0.36, 1.9, 0.04, -0.22, 0, 0, 0.22, 0, 0, 0.15, 0.98, 0.05, 1], triste: [0.8, 0, 0.36, 0, -0.26, 0.66, 0.2, 0.3, 0.68, 0.2, -0.18, 0, 0, 0.18, 0, 0, 0.15, -0.8, 0.5, 0.4],
    sert: [0.86, 0, 0.1, 0.35, 0.12, 1.1, 0.42, 0.34, 1.06, 0.24, -0.12, 0, 0.26, 0.2, 0, -0.18, -0.3, 0.5, 0.75, 0.5], lance: [0.8, -0.05, -0.04, 0.6, -0.12, 2, 0.4, 0.5, 1.2, -0.16, -0.14, 0, 0.26, 0.22, 0, -0.2, 0.1, 0.86, -0.42, 0.5],
  };
  // La raquette : manche, tige, cadre et tamis ; elle se raccourcit quand elle pointe vers vous, le tamis s'ouvre et se ferme avec l'avant-bras.
  function raquette(g, a, c, k, face, o) {
    const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 0.01, ux = dx / l, uy = dy / l, e = k * 1.12, rl = Math.max(0.1 * e, Math.min(0.165 * e, 0.165 * e * (l / (RAQ * k)) + 0.03 * e)), rc = 0.135 * e * Math.max(0.2, Math.abs(face)), x1 = c[0] - ux * rl, y1 = c[1] - uy * rl, coul = o.raq || O; g.lineCap = "round";
    const li = (w, s, u, v) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(a[0] + dx * u, a[1] + dy * u); g.lineTo(mel(a[0], x1, v), mel(a[1], y1, v)); g.stroke(); }; li(0.075 * e, N, -0.12, 1); li(0.034 * e, "#F2F0FA", 0.1, 1); li(0.05 * e, coul, -0.1, 0.42);
    g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(dy, dx)); const f = o.frap || 0, bo = 1 + 0.12 * f; g.beginPath(); g.ellipse(0, 0, rl * bo, rc * bo, 0, 0, 6.3); g.fillStyle = f ? "rgba(255,240,170," + (0.35 + 0.6 * f) + ")" : "rgba(255,255,255,.26)"; g.fill(); if (rc > 3) { g.save(); g.clip(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(0.5, 0.011 * e); g.beginPath(); for (let i = -3; i <= 3; i++) { const q = i / 3.6; g.moveTo(-rl, q * rc); g.quadraticCurveTo(f * rl * 0.3, q * rc * (1 + f), rl, q * rc); g.moveTo(q * rl, -rc); g.quadraticCurveTo(q * rl + f * rl * 0.3, 0, q * rl, rc); } g.stroke(); g.restore(); } g.beginPath(); g.ellipse(0, 0, rl, rc, 0, 0, 6.3); g.strokeStyle = N; g.lineWidth = 0.075 * e; g.stroke(); g.strokeStyle = coul; g.lineWidth = 0.04 * e; g.stroke(); g.restore();
  }
  const AMPLE = 1.42, RAQ = 0.56;   // des bonshommes plus grands que nature, sur un court à sa vraie taille ; RAQ : longueur de la raquette, de la main au centre du tamis
  const plie = (a, b, l, dx, dy, dz) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], L = Math.hypot(vx, vy, vz) || 0.01, k = (dx * vx + dy * vy + dz * vz) / (L * L), px = dx - k * vx, py = dy - k * vy, pz = dz - k * vz, n = Math.hypot(px, py, pz) || 1, h = Math.sqrt(Math.max(0, l * l - L * L / 4)) / n; return [(a[0] + b[0]) / 2 + px * h, (a[1] + b[1]) / 2 + py * h, (a[2] + b[2]) / 2 + pz * h]; };
  const teinter = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; }, NUANCES = {}, nu = (c, k) => { const q = c + k; return NUANCES[q] || (NUANCES[q] = teinter(c, k)); };
  /* --- Les machines : bras, jambes et raquette, mais un buste et une tête de matériel --- */
  function regardM(c, x, y, r, o, e, coul) { const v = o.regard || [0, 0], hu = o.humeur || 0; for (const s of [-1, 1]) { c.fillStyle = coul || "#FFFFFF"; c.beginPath(); c.ellipse(x + s * e, y, r, r * 1.15, 0, 0, 6.3); c.fill(); c.strokeStyle = N; c.lineWidth = r * 0.24; c.stroke(); c.fillStyle = N; c.beginPath(); c.arc(x + s * e + v[0] * r * 0.42, y + v[1] * r * 0.36, r * 0.5, 0, 6.3); c.fill(); if (hu < 0) { c.strokeStyle = N; c.lineWidth = r * 0.4; c.beginPath(); c.moveTo(x + s * e - r * 1.1 * s, y - r * 1.05); c.lineTo(x + s * e + r * 1.1 * s, y - r * 1.55); c.stroke(); } } c.strokeStyle = N; c.lineWidth = r * 0.34; c.lineCap = "round"; c.beginPath(); if (hu > 0) c.arc(x, y + r * 1.4, r * 0.95, 0.2, 2.94); else if (hu < 0) c.arc(x, y + r * 2.9, r * 0.9, 3.7, 5.7); else { c.moveTo(x - r * 0.6, y + r * 2); c.lineTo(x + r * 0.6, y + r * 2); } c.stroke(); }
  const BUSTES = {
    rodage(c, x, y, l, h, k, t) { c.fillStyle = deg(c, x - l, 0, x + l, 0, ["#D8EBF8", "#8FC7E8", "#4F86B4"]); c.beginPath(); c.roundRect(x - l, y - h, 2 * l, 2 * h, l * 0.24); c.fill(); c.stroke(); c.fillStyle = "#FFFFFF"; c.beginPath(); c.roundRect(x - l * 0.52, y - h * 0.5, l * 1.04, l * 1.04, l * 0.12); c.fill(); c.stroke(); texte(c, "A", x, y - h * 0.5 + l * 0.56, l * 0.95, R); c.fillStyle = Y; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * l * 0.76, y + h * 0.76, l * 0.09, 0, 6.3); c.fill(); } },
    pilulier(c, x, y, l, h, k, t) { c.fillStyle = "#FFFBF2"; c.beginPath(); c.roundRect(x - l * 1.15, y - h, l * 2.3, 2 * h, l * 0.22); c.fill(); c.stroke(); [Y, O, P, V].forEach((q, i) => { const a = x - l + (i % 2) * l * 1.03, b = y - h * 0.86 + (i >> 1) * h * 0.9; c.fillStyle = q; c.beginPath(); c.roundRect(a, b, l * 0.96, h * 0.8, l * 0.14); c.fill(); c.stroke(); texte(c, "LMMJ"[i], a + l * 0.48, b + h * 0.42, l * 0.52, N); }); },
    bras(c, x, y, l, h, k, t) { c.fillStyle = N; c.beginPath(); c.roundRect(x - l * 0.62, y - h, l * 1.24, 2 * h, l * 0.3); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? "#DCE1EE" : O; c.beginPath(); c.roundRect(x - l * 0.72, y - h * 0.9 + i * h * 0.62, l * 1.44, h * 0.46, l * 0.16); c.fill(); c.stroke(); } c.fillStyle = V; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * l * 0.9, y - h * 0.72, l * 0.34, 0, 6.3); c.fill(); c.stroke(); } },
    centri(c, x, y, l, h, k, t) { const r = Math.max(l * 1.12, h * 0.96); c.fillStyle = deg(c, x - r, 0, x + r, 0, ["#F9E4F4", "#E5B4D9", "#A86FA6"]); c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.stroke(); c.fillStyle = "#3B1C6E"; c.beginPath(); c.arc(x, y, r * 0.72, 0, 6.3); c.fill(); c.stroke(); for (let i = 0; i < 6; i++) { const a = t * 7 + i * 1.047; c.fillStyle = i % 2 ? Y : "#FFFFFF"; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.16, 0, 6.3); c.fill(); } c.fillStyle = O; c.beginPath(); c.arc(x, y, r * 0.14, 0, 6.3); c.fill(); },
    autoclave(c, x, y, l, h, k, t) { c.fillStyle = deg(c, 0, y - h, 0, y + h, ["#F6F8FC", "#BCC3D4", "#7A839C"]); c.beginPath(); c.roundRect(x - l * 1.42, y - h * 0.94, l * 2.84, h * 1.94, h * 0.7); c.fill(); c.stroke(); c.save(); c.translate(x, y); c.rotate(t * 0.8); c.strokeStyle = N; c.lineWidth = l * 0.34; c.beginPath(); c.arc(0, 0, h * 0.56, 0, 6.3); for (let i = 0; i < 3; i++) { const a = i * 2.094; c.moveTo(0, 0); c.lineTo(Math.cos(a) * h * 0.56, Math.sin(a) * h * 0.56); } c.stroke(); c.strokeStyle = R; c.lineWidth = l * 0.18; c.stroke(); c.restore(); },
    isolateur(c, x, y, l, h, k, t) { c.fillStyle = "#EEF4FA"; c.beginPath(); c.roundRect(x - l * 1.2, y - h, l * 2.4, 2 * h, l * 0.16); c.fill(); c.stroke(); c.fillStyle = deg(c, x - l, y - h, x + l, y, ["#9CD4EE", "#DDF4FC", "#6FB4DA"]); c.beginPath(); c.roundRect(x - l * 1.02, y - h * 0.86, l * 2.04, h * 0.86, l * 0.1); c.fill(); c.stroke(); for (const s of [-1, 1]) { c.fillStyle = G; c.beginPath(); c.arc(x + s * l * 0.52, y + h * 0.46, l * 0.36, 0, 6.3); c.fill(); c.stroke(); c.fillStyle = "#1D5C44"; c.beginPath(); c.arc(x + s * l * 0.52, y + h * 0.46, l * 0.17, 0, 6.3); c.fill(); } },
  };
  const TETES = {
    rodage(c, x, y, r, o, t) { c.strokeStyle = N; c.lineWidth = r * 0.2; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + Math.sin(t * 9) * r * 0.2, y - r * 1.7); c.stroke(); c.fillStyle = o.frap ? Y : O; c.beginPath(); c.arc(x + Math.sin(t * 9) * r * 0.2, y - r * 1.8, r * 0.26, 0, 6.3); c.fill(); c.stroke(); c.fillStyle = "#EAF4FB"; c.beginPath(); c.roundRect(x - r * 1.25, y - r, r * 2.5, r * 2.05, r * 0.4); c.fill(); c.stroke(); regardM(c, x, y - r * 0.2, r * 0.34, o, r * 0.55); },
    pilulier(c, x, y, r, o) { c.fillStyle = "#FFFBF2"; c.beginPath(); c.roundRect(x - r, y - r * 1.4, r * 2, r * 2.6, r); c.fill(); c.save(); c.clip(); c.fillStyle = o.frap ? O : Y; c.fillRect(x - r * 1.2, y - r * 1.6, r * 2.4, r * 1.2); c.restore(); c.stroke(); regardM(c, x, y - r * 0.12, r * 0.3, o, r * 0.44); },
    bras(c, x, y, r, o, t) { c.fillStyle = V; c.beginPath(); c.roundRect(x - r * 1.2, y - r * 0.9, r * 2.4, r * 1.75, r * 0.5); c.fill(); c.stroke(); const v = o.regard || [0, 0]; c.fillStyle = "#1B1238"; c.beginPath(); c.arc(x, y, r * 0.72, 0, 6.3); c.fill(); c.stroke(); c.fillStyle = o.frap ? "#FFE27A" : o.humeur < 0 ? "#FF6B4A" : "#5CF0A0"; c.beginPath(); c.arc(x + v[0] * r * 0.24, y + v[1] * r * 0.2, r * 0.38, 0, 6.3); c.fill(); c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(x - r * 0.2, y - r * 0.24, r * 0.13, 0, 6.3); c.fill(); for (const s of [-1, 1]) { c.fillStyle = O; c.beginPath(); c.moveTo(x + s * r * 0.5, y - r * 0.9); c.lineTo(x + s * r * 0.9, y - r * 1.7); c.lineTo(x + s * r * 0.36, y - r * 1.5); c.closePath(); c.fill(); c.stroke(); } },
    centri(c, x, y, r, o, t) { for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.571, q = Math.cos(a); c.fillStyle = i % 2 ? O : "#8FC7E8"; c.beginPath(); c.roundRect(x + q * r * 1.2 - r * 0.17, y - r * 1.5 - Math.sin(a) * r * 0.16, r * 0.34, r * 0.9, r * 0.15); c.fill(); c.stroke(); } c.fillStyle = "#F9E4F4"; c.beginPath(); c.arc(x, y, r * 1.12, Math.PI, 0); c.lineTo(x + r * 1.12, y + r * 0.6); c.quadraticCurveTo(x, y + r * 1.4, x - r * 1.12, y + r * 0.6); c.closePath(); c.fill(); c.stroke(); regardM(c, x, y - r * 0.02, r * 0.32, o, r * 0.5); },
    autoclave(c, x, y, r, o, t) { const p = o.pression || 0; c.fillStyle = "#C9CEDC"; c.beginPath(); c.roundRect(x - r * 0.4, y + r * 0.6, r * 0.8, r * 0.8, 2); c.fill(); c.stroke(); c.fillStyle = "#FFFBF2"; c.beginPath(); c.arc(x, y - r * 0.1, r * 1.2, 0, 6.3); c.fill(); c.stroke(); c.strokeStyle = R; c.lineWidth = r * 0.24; c.beginPath(); c.arc(x, y - r * 0.1, r * 0.94, -0.9, 0.3); c.stroke(); const a = -2.6 + 2.5 * p; c.strokeStyle = N; c.lineWidth = r * 0.2; c.beginPath(); c.moveTo(x, y - r * 0.5); c.lineTo(x + Math.cos(a) * r * 0.8, y - r * 0.5 + Math.sin(a) * r * 0.5); c.stroke(); regardM(c, x, y - r * 0.08, r * 0.28, o, r * 0.42); if (o.vapeur > 0) for (let i = 0; i < 5; i++) { const u = (1 - o.vapeur) + i * 0.12; c.fillStyle = "rgba(255,255,255," + borne(0.8 * o.vapeur, 0, 1) + ")"; c.beginPath(); c.arc(x + (i - 2) * r * 0.5 * (1 + u), y - r * (1.6 + u * 1.5), r * (0.3 + 0.4 * u), 0, 6.3); c.fill(); } },
    isolateur(c, x, y, r, o, t) { c.fillStyle = "#EEF4FA"; c.beginPath(); c.roundRect(x - r * 1.35, y - r * 1.35, r * 2.7, r * 2.4, r * 0.24); c.fill(); c.stroke(); c.fillStyle = "#8FA9BE"; for (let i = 0; i < 5; i++) c.fillRect(x - r * 1.1 + i * r * 0.46, y - r * 1.2, r * 0.26, r * 0.3); c.fillStyle = "#A9E0F4"; c.beginPath(); c.roundRect(x - r * 1.12, y - r * 0.72, r * 2.24, r * 1.44, r * 0.2); c.fill(); c.stroke(); regardM(c, x, y - r * 0.2, r * 0.32, o, r * 0.52); c.fillStyle = o.frap ? Y : "#37E08B"; c.beginPath(); c.arc(x + r * 1.08, y + r * 0.88, r * 0.14, 0, 6.3); c.fill(); },
  };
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
      const eg = Math.min(EL[0], ER[0]) < EL[0] ? [ER, EL, BR2, BL2] : [EL, ER, BL2, BR2], [a, b, c, d] = eg, m = k * 0.085, larg = Math.max(k * 0.2, (b[0] - a[0]) / 2 + m * 0.6), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, bx = (c[0] + d[0]) / 2, by = (c[1] + d[1]) / 2, pen = (b[1] - a[1]) / 2; if (o.engin) { ctx.strokeStyle = N; ctx.lineWidth = bord; BUSTES[o.engin](ctx, (cx + bx) / 2, (cy + by) / 2, larg * 0.92, Math.max(k * 0.27, (by - cy) / 2 + m * 0.5), k, o.temps || 0); return; }
      ctx.beginPath(); ctx.moveTo(cx - larg, cy - pen + m * 0.2); ctx.quadraticCurveTo(cx - larg * 0.7, cy - m * 1.2 - pen, cx, cy - m * 1.15); ctx.quadraticCurveTo(cx + larg * 0.7, cy - m * 1.2 + pen, cx + larg, cy + pen + m * 0.2); ctx.lineTo(bx + larg * 0.8, by + m * 0.7); ctx.quadraticCurveTo(bx, by + m * 1.5, bx - larg * 0.8, by + m * 0.7); ctx.closePath(); ctx.fillStyle = o.a; ctx.fill(); ctx.save(); ctx.clip(); const g = ctx.createLinearGradient(cx - larg, 0, cx + larg, 0); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.42, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(" + LI.teinte + ",.42)"); ctx.fillStyle = g; ctx.fillRect(cx - larg * 1.4, cy - m * 2, larg * 2.8, k); ctx.fillStyle = o.b; ctx.fillRect(cx - larg * 1.4, by - m * 0.5, larg * 2.8, m * 0.7); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke();
      const mx = (cx + bx) / 2, my = (cy + by) / 2 - k * 0.02; if (o.logo && dos && logo) { const r = k * 0.15 * o.logo; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(mx, my, r, 0, 6.3); ctx.fill(); ctx.drawImage(logo, mx - r * 0.95, my - r * 0.95, r * 1.9, r * 1.9); } else if (o.cravate && !dos) { ctx.fillStyle = o.cravate; ctx.strokeStyle = N; ctx.lineWidth = bord * 0.7; ctx.beginPath(); ctx.moveTo(cx - k * 0.045, cy - m * 0.6); ctx.lineTo(cx + k * 0.045, cy - m * 0.6); ctx.lineTo(mx + k * 0.06, my + k * 0.09); ctx.lineTo(mx, my + k * 0.16); ctx.lineTo(mx - k * 0.06, my + k * 0.09); ctx.closePath(); ctx.fill(); ctx.stroke(); } else { ctx.strokeStyle = o.b; ctx.lineWidth = k * 0.06; ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(cx - larg * 0.62, cy - m * 0.5); ctx.lineTo(cx, my + k * 0.02); ctx.lineTo(cx + larg * 0.62, cy - m * 0.5); ctx.stroke(); }
    }]);
    // La tête : charlotte de dos, masque et regard de face.
    L.push([-p.z - 0.0005 + (dos ? 0.004 : 0.02) - K * ef * cs * 0.5, () => {
      const q = P3([ex * 1.3, sy + 0.24, ef * 1.25 + 0.02]), r = k * 0.132, n = P3([ex, sy + 0.05, ef]); seg([n[0], n[1]], [q[0], q[1]], 0.1, 0.1, o.peau); if (o.engin) { ctx.strokeStyle = N; ctx.lineWidth = bord; TETES[o.engin](ctx, q[0], q[1], r * 1.18, o, o.temps || 0); return; } ctx.fillStyle = o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.fill(); ctx.stroke();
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
    // Le curseur : une flèche blanche qui monte le long de l'arc.
    if (u >= 0) { const t = borne(u, 0, 1), a = A(t), vert = zones.some(q => t >= q[0] && t <= q[1]), e = vert ? 1.3 : 1; ctx.translate(x + Math.cos(a) * (r - l * 0.2), y + Math.sin(a) * (r - l * 0.2)); ctx.rotate(a + Math.PI); ctx.scale(e, e); ctx.beginPath(); ctx.moveTo(-l * 0.75, 0); ctx.lineTo(l * 0.95, -l * 0.72); ctx.lineTo(l * 0.95, l * 0.72); ctx.closePath(); ctx.fillStyle = vert ? "#FFFFFF" : C; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(); ctx.fill(); }
    ctx.restore();
  }
  const SOLEIL = "255,214,90", VERT = "92,240,160", COUL = { coup: "#8FE3FF", amorti: "#FFA3DF", volee: "#FFE27A", smash: "#FF9A3D", lob: "#B9F0D0", service: "#FFE27A" };
  /* --- Le théâtre : tout ce qui se voit du match, pour le jeu comme pour les cartes de règles. s : le match ; E : { ctx, dec, leger, calme, logo, vol, carte } --- */
  function theatre(s, E) {
    const T = s.T, LI = LIEUX[T.lieu], h = hasard(9), OPT = {}; let ctx = E.ctx, tv = 0, nImage = 0, netT = -9, netX = 0, secousse = 0, eclat = 0, eclatC = LI.lum, joie = 0, vit = null, pres = 0, promis = null, nP = 0, sautT = -9, vapeur = 0, roule = 0, tension = 0;
    const grains = [], ondes = [], trace = [], marques = [];
    const crier = (t, x, y, px, coul, e) => { ctx.save(); const pol = p => "800 " + p + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.font = pol(px); const l = ctx.measureText(t).width; if (l > W - 24) { px *= (W - 24) / l; ctx.font = pol(px); } const m = Math.min(l, W - 24) / 2 + 8; x = borne(x, m, W - m); ctx.translate(x, y); ctx.scale(e || 1, e || 1); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.34; ctx.strokeText(t, 0, 0); ctx.fillStyle = coul; ctx.fillText(t, 0, 0); ctx.restore(); };
    const disque = (x, z, r, coul, bord, l) => { const p = proj(x, 0, z), a = proj(x, 0, z + r)[1], b = proj(x, 0, z - r)[1]; ctx.beginPath(); ctx.ellipse(p[0], (a + b) / 2, r * p[2], Math.max(1, (b - a) / 2), 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], (a + b) / 2, r * p[2], (b - a) / 2]; };

    /* --- La caméra : basse, derrière votre joueur ; elle avance avec lui au filet, recule au fond, s'approche quand le bras s'arme et sur le point gagnant --- */
    const LARGE = { z: -12.6, k: 50, y: 548, si: 0.36, F: 780, x: 0 }, cam = Object.assign({}, LARGE), auFond = (z, a, b) => mel(a, b, borne((-z - 3) / 10, 0, 1));
    function cadrer(dt, net) {
      let v = LARGE, r = 4; const m = s.R, b = s.v, q = s.pr;
      if (s.ph === "sert" || s.ph === "serv" && s.serveur === s.moi || s.ph === "deuxieme") { v = { z: -12.4, k: 54, y: 562, si: 0.34, F: 780, x: m.x * 0.6 + carre(s) * 0.5 }; r = 5; }
      else if (s.ph === "vient" && q && q.S) { const zf = Math.min(m.z, q.S.z); if (s.vise) { v = { z: m.z, k: auFond(m.z, 62, 56), y: auFond(m.z, 545, 566), si: auFond(m.z, 0.4, 0.36), F: 770, x: m.x * 0.72 + borne(s.cible.x, -4, 4) * 0.14 }; r = 5; } else { v = { z: zf, k: auFond(zf, 58, 51), y: auFond(zf, 530, 560), si: auFond(zf, 0.42, 0.37), F: 780, x: mel(m.x, q.S.x, 0.5) * 0.72 }; r = 4.2; } }
      else if (s.ph === "part" && b && q) { if (s.cine) { v = { z: -6, k: 48, y: 500, si: 0.36, F: 720, x: b.x1 * 0.5 }; r = 4.5; } else if (b.type === "lob") { v = { z: -11.6, k: 43, y: 540, si: 0.4, F: 700, x: m.x * 0.4 }; r = 2.6; } else { v = { z: Math.max(-12.6, m.z), k: auFond(m.z, 57, 51), y: auFond(m.z, 535, 548), si: auFond(m.z, 0.42, 0.37), F: 780, x: m.x * 0.5 }; r = 3; } }
      if (E.vue) v = Object.assign({}, v, E.vue); const k = net ? 1 : 1 - Math.exp(-dt * r); for (const c in cam) cam[c] += (v[c] - cam[c]) * k; objectif(cam, OPT); pres += ((s.vise || s.cine ? 1 : 0) - pres) * k;
      // Votre joueur, la balle, le halo et le viseur restent toujours dans l'image.
      if (!E.carte && s.ph !== "fiche") { const Q = [[m.x, (m.y || 0) + 2.7, m.z, 14], [m.x, 0, m.z, 12]]; if (b && b.T && !b.mort) Q.push([b.x, Math.max(0.1, b.y), b.z, 13]); if (s.lance) Q.push([s.lance.x, yLance(s.lance.t), s.lance.z, 12]); if (s.ph === "vient" && q && q.S) Q.push([q.S.x, 0, q.S.z, 24]); if (s.vise) Q.push([s.cible.x, 0, s.cible.z, 14]); tenir2(OPT, Q, [4, W - 4, 48, H - 8]); }
      if (secousse && !E.calme) OPT.CY += secousse * 7 * Math.sin(tv * 55); return OPT;
    }
    /* --- Le fond : mur et public à leur place, puis le sol couché en perspective, et ses lignes --- */
    const KM = sous(objectif(LARGE, {}), () => proj(0, 0, ZMUR)[2]);
    function mur(f) { const b = proj(0, 0, ZMUR), k = Math.max(1.06, 1.1 * b[2] / KM), m = 180 * (k - 1); ctx.save(); ctx.translate(180 - borne(OPT.X * b[2] * 0.7, -m, m), b[1]); ctx.scale(k, k); ctx.translate(-180, -Y1); f(k); ctx.restore(); }
    const fond = () => composer(E.calme ? 0 : Math.max(joie, /vient|part|ser/.test(s.ph) ? tension : 0) * Math.abs(Math.sin(tv * 8.5)) * 6);
    // Les lignes du court : [x0, x1, z] en travers, [x, z0, z1] en long.
    const LIGNES = [[-HWD, HWD, -HD, 1], [-HWD, HWD, HD, 1], [-HW, HW, -SL, 1], [-HW, HW, SL, 1], [-HWD, -HD, HD, 0], [HWD, -HD, HD, 0], [-HW, -HD, HD, 0], [HW, -HD, HD, 0], [0, -SL, SL, 0], [0, -HD, 0.4 - HD, 0], [0, HD - 0.4, HD, 0]];
    function composer(dy) {
      const D = E.dec, ym = proj(0, 0, ZMUR)[1], hs = E.carte ? 5 : E.leger > 1 ? 5 : E.leger ? 4 : 2.5, SO = D.sol, R0 = D.r, O2 = OPT; ctx.fillStyle = LI.autour[1]; ctx.fillRect(0, 0, W, H);
      const zDe = y => { const t = (O2.CY - y) / O2.F; return O2.ZC + O2.HC * (O2.CO + t * O2.SI) / Math.max(0.02, O2.SI - t * O2.CO); }; let y = Math.max(ym, -20), z0 = zDe(y); const y9 = E.carte ? Math.min(H, E.bas || H) : H;
      for (; y < y9; y += hs) { const z1 = zDe(y + hs), k = O2.F / Math.max(0.5, ((z0 + z1) / 2 - O2.ZC) * O2.CO + O2.HC * O2.SI), l = W / k, x = O2.X - l / 2, a = (ZT - z0) * R0, b = Math.max(0.5, (z0 - z1) * R0); if (a >= 0 && a + b < SO.height) { const sx = (x + XS) * R0, lw = l * R0, g0 = Math.max(0, sx), g1 = Math.min(SO.width, sx + lw); if (g1 > g0) ctx.drawImage(SO, g0, a, g1 - g0, b, (g0 - sx) / lw * W, y, (g1 - g0) / lw * W, hs + 0.6); } z0 = z1; }
      if (T.larg < HWD) for (const c of [-1, 1]) plan(ctx, [[c * HW, 0, Math.max(-HD, O2.ZC + 1.4)], [c * HWD, 0, Math.max(-HD, O2.ZC + 1.4)], [c * HWD, 0, HD], [c * HW, 0, HD]], "rgba(" + LI.teinte + ",.2)");
      ctx.fillStyle = LI.lignes; ctx.beginPath(); const zm = O2.ZC + 1.3; for (const [a, b, c, tr] of LIGNES) { if (c < zm) continue; const e = Math.abs(tr ? c : 0) === HD ? 0.06 : 0.045, Q = tr ? [[a - e, c - e], [b + e, c - e], [b + e, c + e], [a - e, c + e]] : [[a - e, Math.max(b, zm)], [a + e, Math.max(b, zm)], [a + e, c], [a - e, c]]; Q.forEach(([x, z], j) => { const p = proj(x, 0, z); ctx[j ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.closePath(); } ctx.fill();
      mur(() => { ctx.drawImage(D.fond, 0, 0, W, HF); ctx.drawImage(D.foule, 0, -dy, W, HF); }); if (dy > 0.4) mur(() => { ctx.drawImage(D.fond, 0, 250 * D.K, W * D.K, 22 * D.K, 0, 250, W, 22); });
    }
    /* --- Le sol vivant : traces de balle, zone allumée, halo --- */
    const pan = (Q, coul, bord, l) => { const m = OPT.ZC + 1.2; tracer(ctx, Q.map(([x, z]) => [x, 0, Math.max(m, z)])); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 3; ctx.stroke(); } };
    // Sur la terre battue, chaque rebond laisse une marque ovale, dans le sens de la balle ; sur le mouillé, une auréole ; ailleurs, une trace qui s'efface.
    function traces() { for (let i = marques.length - 1; i >= 0; i--) { const m = marques[i], u = tv - m.t; if (u > m.d) { marques.splice(i, 1); continue; } const p = proj(m.x, 0, m.z); if (p[1] > H + 10) continue; const a = proj(m.x + m.dx * 0.26, 0, m.z + m.dz * 0.26), al = borne((m.d - u) * 1.5, 0, 1); ctx.lineCap = "round"; for (const [c, l] of LI.poudre ? [["rgba(255,236,214," + 0.85 * al + ")", 0.2], ["rgba(120,44,20," + 0.6 * al + ")", 0.1]] : LI.eau ? [["rgba(235,250,255," + 0.7 * al + ")", 0.22]] : [["rgba(255,251,242," + 0.6 * al + ")", 0.16]]) { ctx.strokeStyle = c; ctx.lineWidth = l * p[2]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(a[0], a[1]); ctx.stroke(); } } }
    function allumees() {
      const e = s.ep, z = e && e.zone, u = E.calme ? 0.5 : 0.5 + 0.5 * Math.sin(tv * 3); if (s.ph === "sert" && !z) { const c = carre(s); pan([[0, 0.05], [c * HW, 0.05], [c * HW, SL], [0, SL]], "rgba(255,226,122," + (0.16 + 0.08 * u) + ")", "rgba(255,226,122,.9)", 2.4); }
      if (z) { disque(z.x, z.z, z.r, "rgba(255,214,70," + (0.36 + 0.16 * u) + ")", N, 6); disque(z.x, z.z, z.r, null, "#FFE27A", 3.4); disque(z.x, z.z, z.r * 0.42, "rgba(255,140,60,.85)", N, 2.6); }
    }
    const etoile = (x, y, r, c) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.571 + i * 0.6283, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = c; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.stroke(); ctx.fill(); };
    // Le halo : blanc tant que vous courez ; doré, doublé d'un second anneau et d'une étoile quand vous êtes placé pour un coup parfait. Un anneau se referme jusqu'à l'instant de la frappe.
    function anneau() {
      if (s.ph !== "vient" || !s.pr.S || s.v.t > s.pr.tB) return; const r = s.pr, S = r.S, u = borne(-ecartS(s) / 1, 0, 1), d = loinS(s), la = d <= REG.pres, rr = REG.pres * 1.12;
      disque(S.x, S.z, rr, la ? "rgba(255,206,60,.36)" : "rgba(255,255,255,.24)", N, 6.6); disque(S.x, S.z, rr, null, la ? "#FFD23E" : "#FFFFFF", 4); if (la) { disque(S.x, S.z, rr * 1.42, null, N, 5); const q = disque(S.x, S.z, rr * 1.42, null, "#FFD23E", 2.6); etoile(q[0], q[1] + q[3] + 2, 9, "#FFE27A"); } else if (u > 0.02) disque(S.x, S.z, rr + 1.5 * u, null, "#FFFFFF", 2.4);
      if (!la) { const a = proj(s.R.x, 0, s.R.z), b = proj(S.x, 0, S.z); ctx.save(); ctx.setLineDash([4, 6]); ctx.lineCap = "round"; for (const [l, k] of [[5, "rgba(38,7,109,.55)"], [2.6, "#FFFFFF"]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.restore(); }
    }
    function reperes() { const m = s.R; if (/fin|fiche/.test(s.ph)) return; disque(m.x, m.z, 0.56, "rgba(236,119,57,.26)", N, 5); disque(m.x, m.z, 0.56, null, O, 2.8); }
    // Le trajet promis et le viseur : ce que donnerait la frappe maintenant.
    function calculer() { const ser = s.ph === "sert", c = ser ? { x: s.lance.x, y: 2.95, z: s.lance.z } : prise(s), g = coupPret(s), x = s.cible.x, z = g === "lob" ? Math.max(9.6, s.cible.z) : s.cible.z, b = tirer(c, g, x, z, 2, T.S), Q = []; for (let i = 0; i <= 14; i++) Q.push(ou(b, b.T * i / 14)); const L = ser ? HW : T.larg; promis = { g, Q, x, z, hors: Math.abs(x) > L || z > (ser ? SL : HD) || ser && x * carre(s) < 0 }; }
    function viseur() {
      if (!(s.vise && (s.ph === "vient" || s.ph === "sert" && s.lance))) { promis = null; return; } if (!promis || nP++ % (E.leger ? 5 : 3) === 0) calculer(); const p = promis, f = REG.pile * T.fen * (s.ph === "sert" ? s.essai === 2 ? 1.5 : 1.1 : 1), vert = Math.abs(ecartS(s)) <= f, c = p.hors ? "#FF5A45" : vert ? "#5CF0A0" : COUL[p.g]; ctx.save();
      for (let i = 1; i < 14; i++) { const w = p.Q[i], q = proj(w[0], w[1], w[2]); ctx.fillStyle = c; ctx.strokeStyle = "rgba(38,7,109,.75)"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(q[0], q[1], 2.7, 0, 6.3); ctx.stroke(); ctx.fill(); }
      const r = 0.72 * (E.calme ? 1 : 1 + 0.05 * Math.sin(tv * 9)), q = disque(p.x, p.z, r, "rgba(38,7,109,.28)", N, 8); disque(p.x, p.z, r, null, c, 4.2); ctx.lineCap = "round"; for (const [l, k] of [[7, N], [3.4, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); const X = q[2], Y2 = q[3]; if (p.hors) { ctx.moveTo(q[0] - X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] + X * 0.5, q[1] + Y2 * 0.55); ctx.moveTo(q[0] + X * 0.5, q[1] - Y2 * 0.55); ctx.lineTo(q[0] - X * 0.5, q[1] + Y2 * 0.55); } else for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(q[0] + a * X * 0.72, q[1] + d * Y2 * 0.72); ctx.lineTo(q[0] + a * X * 1.45, q[1] + d * Y2 * 1.6); } ctx.stroke(); } ctx.restore();
    }

    /* --- Les ombres, le filet --- */
    function ombre(p, k) { const o = LI.ombre, y0 = p.y || 0, u = 1.5 * k, a = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) { ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineWidth = a[2] * 0.36 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } disque(p.x, p.z, 0.36 * k * (1 - Math.min(0.45, y0 * 0.6)), "rgba(" + LI.teinte + "," + (0.44 - Math.min(0.2, y0 * 0.25)) + ")"); }
    function reflet(p, c) { if (!LI.brille || E.leger || E.carte) return; const a = proj(p.x, 0, p.z), l = a[2] * 0.5, ht = a[2] * 1.4; ctx.fillStyle = nu(c, 0.2); ctx.globalAlpha = LI.brille * 0.32; ctx.beginPath(); ctx.ellipse(a[0], a[1] + ht * 0.45, l * 0.5, ht * 0.5, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    // Le filet : 1,07 m aux poteaux, 0,914 m au centre, tenu par sa sangle ; les poteaux sont deux éprouvettes graduées.
    function filet() {
      const X = HWD + 0.6, dt = tv - netT, tr = dt < 0.7 && !E.calme ? Math.sin(dt * 34) * (0.7 - dt) * 0.4 : 0, pli = x => tr * Math.max(0, 1 - Math.abs(x - netX) / 1.8), clair = /zac|labo/.test(T.lieu) ? "rgba(38,7,109,.5)" : "rgba(255,251,242,.5)", K0 = proj(0, 0, 0)[2] / 27; { const o = LI.ombre, a = proj(-X, 0, 0), b = proj(X, 0, 0), c = proj(X + o[0], 0, o[1]), d = proj(-X + o[0], 0, o[1]); ctx.fillStyle = "rgba(" + LI.teinte + ",.2)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); }
      ctx.fillStyle = "rgba(20,4,60,.26)"; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const x = mel(-X, X, i / 8), a = proj(x, filY(x), pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (const x of [X, -X]) { const a = proj(x, 0.02, 0); ctx.lineTo(a[0], a[1]); } ctx.fill(); ctx.strokeStyle = clair; ctx.lineWidth = 0.7 * Math.sqrt(K0); ctx.lineCap = "butt"; ctx.beginPath(); const px = E.leger || E.carte ? 0.4 : 0.22; for (let x = -X + 0.06; x < X; x += px) { const a = proj(x, filY(x), pli(x)), b = proj(x, 0.02, pli(x) * 0.5); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } for (let i = 1; i <= 5; i++) for (let j = 0; j <= 8; j++) { const x = -X + j * X / 4, a = proj(x, filY(x) * i / 6, pli(x)); ctx[j ? "lineTo" : "moveTo"](a[0], a[1]); } ctx.stroke();
      ctx.beginPath(); for (let i = 0; i <= 14; i++) { const x = mel(-X, X, i / 14), a = proj(x, filY(x) + 0.03, pli(x)); ctx[i ? "lineTo" : "moveTo"](a[0], a[1]); } for (let i = 14; i >= 0; i--) { const x = mel(-X, X, i / 14), a = proj(x, filY(x) - 0.12, pli(x)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fillStyle = C; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = 1.1; ctx.stroke(); { const a = proj(0, FIC, pli(0)), b = proj(0, 0, 0); ctx.strokeStyle = N; ctx.lineWidth = 4 * K0; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 2.6 * K0; ctx.stroke(); }
      for (const c of [-1, 1]) { const p = proj(c * X, 0, 0), t = proj(c * X, FIL + 0.22, 0), l = 6.4 * K0, ht = p[1] - t[1]; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(p[0] - l, t[1], 2 * l, ht + 2, [1, 1, l, l]); ctx.fill(); ctx.stroke(); ctx.fillStyle = c < 0 ? "#4FA3DE" : O; ctx.beginPath(); ctx.roundRect(p[0] - l + 1, t[1] + ht * 0.36, 2 * l - 2, ht * 0.64, [0, 0, l, l]); ctx.fill(); ctx.fillStyle = N; for (let i = 1; i < 5; i++) ctx.fillRect(p[0], t[1] + ht * i * 0.18, l * 0.8, 1); }
    }

    /* --- Dessiner un joueur --- */
    const pantin = (p, cap, j, o) => bonhomme({ ctx, LI, leger: E.leger, z: 1, logo: E.logo }, p, cap, j, o);
    // Chacun est gardé en image, repeinte une fois sur trois ; celui que vous tenez, et celui qui frappe, sont toujours peints en direct.
    const FIGURES = {}; let rang = 0; function figurine(cle, p, cap, j, o, direct) {
      if (E.carte || direct) return pantin(p, cap, j, o); const a = proj(p.x, p.y || 0, p.z), LX = Math.ceil(a[2] * 2.7), HT = Math.ceil(a[2] * 4.6), BS = Math.ceil(a[2] * 1); if (a[0] < -LX || a[0] > W + LX || a[1] < 0 || a[1] > H + HT) return null; const e = Math.min(E.ctx.canvas.width / W, 3), f = FIGURES[cle] || (FIGURES[cle] = { c: toile(8, 8), e: 0, rang: rang++ });
      if (!f.e || (nImage + f.rang) % (E.leger ? 4 : 3) === 0 || a[2] / f.k > 1.2) { const l = Math.ceil(2 * LX * e), ht = Math.ceil((HT + BS) * e), av = ctx; if (f.c.width < l || f.c.height < ht || f.c.width > l * 1.8) { f.c.width = Math.ceil(l * 1.15); f.c.height = Math.ceil(ht * 1.15); } ctx = f.c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.c.width, f.c.height); ctx.setTransform(e, 0, 0, e, (LX - a[0]) * e, (HT - a[1]) * e); pantin(p, cap, j, o); ctx = av; f.e = e; f.k = a[2]; f.L = [LX, HT, 2 * LX, HT + BS]; }
      const u = a[2] / f.k, [lx, h2, l, ht] = f.L; ctx.drawImage(f.c, 0, 0, l * f.e, ht * f.e, a[0] - lx * u, a[1] - h2 * u, l * u, ht * u); return null;
    }
    function poser2(p, nom, dt, vif, cap, deux) {
      const but = typeof nom === "string" ? POSES[nom].slice() : nom.slice(), v = Math.hypot(p.vx, p.vz), court = nom === "pret" || p.marche; p.foul = (p.foul || h() * 6) + dt * (2.4 + v * 2.2); if (v > 0.5 && court) foulee(but, nom, p.vx * 0.7, p.vz * 0.7, cap, p.foul); else if (!E.calme && nom === "pret") { const u = Math.sin(p.foul * 2) * 0.03; but[0] += u; but[5] += u * 1.4; but[8] += u * 1.4; }
      const j = p.j = p.j || but.slice(), k = 1 - Math.exp(-dt * (vif || 15)); for (let i = 0; i < 20; i++) j[i] += (but[i] - j[i]) * k; const n = Math.hypot(j[16], j[17], j[18]) || 1; j[16] /= n; j[17] /= n; j[18] /= n; if (deux) for (let i = 0; i < 3; i++) j[4 + i] = j[7 + i] + j[16 + i] * 0.11; return j;
    }
    // La frappe, décomposée : épaules tournées et bras armé, contact devant le corps (la main se cale pour que le tamis soit sur la balle), geste qui accompagne, retour en garde.
    function frappe(p, cap, avant, haut, cote, vol) {
      const g = p.geste, u = g ? s.tr - g.t : 9; if (g && u < 0.46) { const F2 = g.haut ? "H" : g.cote < 0 ? "RV" : "CD", A = g.fente && !g.haut && F2 === "CD" ? POSES.fente : POSES["fouet" + F2], fin = g.type === "amorti" || g.vol && !g.haut || /volee/.test(g.type) ? POSES.armeV : POSES["suite" + F2], j = u < 0.06 ? A.slice() : melPose(A, fin, doux((u - 0.06) / 0.2)); if (u < 0.06) caler(p, cap, g.c, j); return [j, u < 0.06 ? 60 : 20]; }
      if (avant !== null) return [haut ? POSES.armeH : vol ? POSES.armeV : cote < 0 ? POSES.armeRV : POSES.armeCD, 13]; return null;
    }
    function caler(p, cap, c, j) { const cs = Math.cos(cap), sn = Math.sin(cap), dx = (c.x - p.x) / AMPLE, dz = (c.z - p.z) / AMPLE; j[7] = dx * cs - dz * sn - j[16] * RAQ; j[8] = (c.y - (p.y || 0)) / AMPLE - j[17] * RAQ; j[9] = dx * sn + dz * cs - j[18] * RAQ; }
    // Le souffle de la raquette : un croissant qui suit le tamis pendant le fouetté.
    function souffle(p, r, dt, c) { p.tr2 = p.tr2 || []; if (r) p.tr2.push([r[0], r[1], tv]); while (p.tr2.length && (tv - p.tr2[0][2] > 0.1 || p.tr2.length > 9)) p.tr2.shift(); const Q = p.tr2; if (Q.length < 3 || E.calme) return; let l = 0; for (let i = 1; i < Q.length; i++) l += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (l < 30) return; ctx.save(); ctx.lineCap = "round"; for (let i = 1; i < Q.length; i++) { ctx.strokeStyle = "rgba(" + c + "," + 0.55 * i / Q.length + ")"; ctx.lineWidth = 16 * i / Q.length; ctx.beginPath(); ctx.moveTo(Q[i - 1][0], Q[i - 1][1]); ctx.lineTo(Q[i][0], Q[i][1]); ctx.stroke(); } ctx.restore(); }
    const deuxMains = (p, cote, haut, vol) => { const g = p.geste; return g && s.tr - g.t < 0.4 ? g.cote < 0 && !g.haut && !g.vol && !/volee|amorti|coupe/.test(g.type) : cote < 0 && !haut && !vol; };
    function nous(p, i, dt) {
      const moi = p === s.R, vient = s.ph === "vient" && moi && s.pr.S, r = s.pr, g = p.geste, ser = p === s.moi && (s.ph === "sert" || s.ph === "serv" && s.serveur === p); let nom = "pret", vif = 15, cap = borne((s.v && s.v.T ? s.v.x - p.x : 0) * 0.07, -0.4, 0.4), deux = false; p.marche = false;
      if (ser) { cap = carre(s) * 0.16; nom = s.lance ? s.lance.t < 0.34 ? "lance" : "armeH" : "sert"; vif = s.lance ? 11 : 14; }
      else {
        const e = vient ? -ecartS(s) : null, haut = vient && r.P.y > 1.75, arme = vient && (s.vise || e < 0.5), f = frappe(p, cap, arme ? e : null, haut, r && r.cote, r && r.vol); deux = deuxMains(p, arme ? r.cote : 1, haut, r && r.vol); const v = Math.hypot(p.vx, p.vz), frein = T.S.gl < 1 && v > 1.6 && (p.cx - p.x) * p.vx + (p.cz - p.z) * p.vz < v * v * 0.16;
        if (f) { [nom, vif] = f; p.marche = !g; if (frein && !g) { nom = melPose(nom, POSES.glisse, 0.5); p.marche = false; } } else if (p.humeur > 0 && /res|fin/.test(s.ph)) nom = "joie"; else if (p.humeur < 0 && /res|fin/.test(s.ph)) nom = "triste"; else if (frein) { nom = "glisse"; vif = 18; } else p.marche = true; if (frein && (roule += dt) > 0.03) { roule = 0; gerbe(p.x, 0, p.z, 2, LI.grain, 1.4, 0.4, 1.3); }
      }
      // Le petit pas d'allègement, quand l'adversaire frappe ; un saut de joie au point gagné.
      const uS = (tv - sautT) / 0.24; p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : uS > 0 && uS < 1 && nom === "pret" && !E.calme ? Math.sin(uS * Math.PI) * 0.13 : 0; p.capV = p.capV === undefined ? cap : p.capV + (cap - p.capV) * (1 - Math.exp(-dt * 10)); const j = poser2(p, nom, dt, vif, p.capV, deux), q = { x: p.x, z: p.z, y: p.hop }, frap = g && s.tr - g.t < 0.12 && !E.calme ? 1 - (s.tr - g.t) / 0.12 : 0;
      const o = { a: p.id === "R" ? O : "#9C7BEA", b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[p.id === "R" ? 1 : 2], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: N, logo: 1.35, regard: [0, -0.5], raq: p.id === "R" ? Y : P, frap }, b = figurine(p.id, q, p.capV, j, o, moi || g); souffle(p, b && g && s.tr - g.t < 0.24 ? b.rac : null, dt, g && g.q === 2 ? "255,226,122" : "255,244,200");
    }
    function eux(p, i, dt) {
      const J = p.qui, pl2 = s.plan && s.plan.o === p && s.ph === "part" && !s.plan.rate ? s.plan : null, av = pl2 ? (pl2.t - s.v.t) / T.tv : null, cap0 = Math.PI + borne((s.v && s.v.T ? s.v.x - p.x : 0) * -0.07, -0.45, 0.45), g = p.geste, cote = pl2 && pl2.x > p.x ? -1 : 1, haut = pl2 && pl2.y > 1.75; let nom = "pret", vif = 15; p.marche = false;
      if (/serv/.test(s.ph) && s.serveur === p) { nom = s.tp > 0.12 ? "lance" : "sert"; vif = 14; } else { const f = frappe(p, p.capV || cap0, av !== null && av < 0.55 ? Math.max(0, av) : null, haut, cote, pl2 && pl2.vol); if (f) { [nom, vif] = f; p.marche = !g; } else if (/res|fin/.test(s.ph) && p.humeur) nom = p.humeur > 0 ? "joie" : "triste"; else p.marche = true; }
      p.hop = nom === "joie" && !E.calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.24 : 0; p.capV = p.capV === undefined ? cap0 : p.capV + (cap0 - p.capV) * (1 - Math.exp(-dt * 9)); const j = poser2(p, nom, dt, vif, p.capV, deuxMains(p, av !== null && av < 0.55 ? cote : 1, haut, pl2 && pl2.vol)), q = { x: p.x, z: p.z, y: p.hop }, l = s.v ? proj(s.v.x, s.v.y, s.v.z) : [180, 300], m = proj(p.x, 2, p.z), n = Math.hypot(l[0] - m[0], l[1] - m[1]) || 1, frap = g && s.tr - g.t < 0.12 && !E.calme ? 1 - (s.tr - g.t) / 0.12 : 0;
      const o = { engin: p.engin, temps: E.calme ? 0.4 : tv, a: J.a, b: J.b, short: J.b, peau: "#D5DAE8", coif: J.a, pied: "#FFFFFF", chaus: "#FFFFFF", bas: "#AEB6CC", genou: J.a, gants: J.a, regard: [(l[0] - m[0]) / n, (l[1] - m[1]) / n], humeur: /res|fin/.test(s.ph) ? p.humeur : 0, raq: J.b === "#FFF3DC" ? O : J.b, frap, pression: borne(s.ech / 14, 0, 1), vapeur: p.engin === "autoclave" ? vapeur : 0, K: 1.5 }, b = figurine(p.id, q, p.capV, j, o, g || av !== null && av < 0.3); souffle(p, b && g && s.tr - g.t < 0.2 ? b.rac : null, dt, "255,190,170");
    }

    /* --- La balle : elle tourne, et sa traînée dit sa vitesse (blanche, jaune, orange, rouge) ; liftée, la traînée est double ; coupée, elle est pâle --- */
    const CHAUD = v => v > 29 ? "255,92,70" : v > 23 ? "255,150,60" : v > 16 ? "255,226,120" : "255,255,255";
    function balleVue(b, dt, fixe) {
      const p = proj(b.x, b.y, b.z), L = Math.max(7.2, p[2] * 0.27), v = fixe ? 0 : (b.seg === 2 ? Math.hypot(b.wx, b.wz) : b.vh) * T.tv;
      if (!fixe) { if (!trace.length || trace[trace.length - 1][4] !== b.n) trace.length = 0; trace.push([b.x, b.y, b.z, v, b.n]); while (trace.length > 13) trace.shift(); const Q = trace.map(t => proj(t[0], t[1], t[2])), n = Q.length, lift = /lift|coup$/.test(b.type), pale = /coupe|amorti/.test(b.type);
        if (n > 2 && v > 6 && !E.calme) for (const [e, al, c] of [[1.7, pale ? 0.22 : 0.42, CHAUD(v)], [0.8, pale ? 0.3 : 0.75, lift && b.type === "lift" ? "255,120,220" : "255,255,255"]]) { const D2 = []; ctx.fillStyle = "rgba(" + c + "," + al + ")"; ctx.beginPath(); for (let i = 0; i < n; i++) { const w = Q[Math.min(n - 1, i + 1)], u = Q[Math.max(0, i - 1)], d = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, l = L * 0.5 * e * i / n, nx = -(w[1] - u[1]) / d, ny = (w[0] - u[0]) / d; ctx.lineTo(Q[i][0] + nx * l, Q[i][1] + ny * l); D2.push([Q[i][0] - nx * l, Q[i][1] - ny * l]); } D2.reverse().forEach(z => ctx.lineTo(z[0], z[1])); ctx.fill(); } }
      ctx.save(); ctx.translate(p[0], p[1]); if (!E.calme && !fixe) ctx.rotate((b.t || 0) * (/coupe|amorti/.test(b.type) ? -7 : 11) * (b.de ? -1 : 1)); ctx.drawImage(E.vol, -L, -L, 2 * L, 2 * L); ctx.restore();
    }
    function ombreBalle(b) { const k = borne(1 - b.y / 7, 0.35, 1); disque(b.x, b.z, 0.24 * (1.3 - 0.4 * k), "rgba(" + LI.teinte + "," + 0.62 * k + ")"); if (b.y > 1.2 && !E.carte) { const p = proj(b.x, 0, b.z), q = proj(b.x, b.y, b.z); ctx.strokeStyle = "rgba(255,251,242,.42)"; ctx.lineWidth = 1.3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); } }

    /* --- Éclats et ondes --- */
    const gerbe = (x, y, z, n, c, v, d, r) => { if (E.calme || E.leger) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = h() * 6.3, w = v * (0.25 + h() * 0.75); grains.push({ x, y: y + 0.05, z, vx: Math.cos(a) * w * 0.6, vz: Math.sin(a) * w * 0.6, vy: 0.9 + h() * v * 1.1, a: 1, d: d || 0.7, r: (r || 1) * (0.022 + h() * 0.04), c }); } }, onde = (x, y, z, d, r, c, etoile, ret) => ondes.push({ x, y, z, t: -(ret || 0), d, r, c, etoile: etoile && !E.calme });
    function etincelles(dt) {
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.vy -= 7.5 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a -= dt / g.d; if (g.a <= 0 || g.y < 0) { grains.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z), r = Math.max(0.8, p[2] * g.r); ctx.fillStyle = "rgba(" + g.c + "," + Math.min(1, g.a * 1.5) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fill(); }
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i]; o.t += dt; const u = o.t / o.d; if (u >= 1) { ondes.splice(i, 1); continue; } if (u < 0) continue; const p = proj(o.x, o.y, o.z), c = "rgba(" + o.c + "," + (1 - u) * 0.9 + ")"; if (o.y < 0.2) disque(o.x, o.z, o.r * doux(u) + 0.12, null, c, 4 * (1 - u) + 0.8); else { ctx.strokeStyle = c; ctx.lineWidth = 3.4 * (1 - u) + 0.6; ctx.beginPath(); ctx.arc(p[0], p[1], p[2] * (0.16 + o.r * doux(u)), 0, 6.3); ctx.stroke(); if (o.etoile) for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r1 = p[2] * (0.24 + o.r * u), r2 = r1 + p[2] * 0.34 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1); ctx.lineTo(p[0] + Math.cos(a) * r2, p[1] + Math.sin(a) * r2); ctx.stroke(); } } }
    }

    /* --- La jauge de l'instant, contre votre joueur ; le nom du coup, au-dessus de lui --- */
    function jauger() {
      const ser = s.ph === "sert" && s.lance; if (!ser && (s.ph !== "vient" || !s.pr || !s.pr.S)) return; const e = ecartS(s), D = ser ? 1.1 : 0.62, a = s.R; if (!ser && (e < -0.4 && !s.vise || e > D / 2)) return; const kf = ser ? s.essai === 2 ? 1.5 : 1.1 : 1, fv = REG.pile * T.fen * kf, f = fv / D, u = borne(0.5 + e / D, 0, 1), c = proj(a.x, 1.6, a.z), sens = c[0] < 100 ? 1 : c[0] > 260 ? -1 : (ser ? -1 : s.pr.cote > 0 ? -1 : 1), R0 = Math.min(68, c[2] * 1.12), vert = Math.abs(e) <= fv; ctx.save(); ctx.globalAlpha = s.vise ? 1 : 0.6; if (vert && !E.calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, c[0], c[1], R0 * 1.5, VERT, 0.2); ctx.restore(); } jauge(ctx, c[0] + sens * 12, c[1], R0, sens, [[0.5 - f, 0.5 + f]], u, null, Math.min(0.92, 0.5 + REG.bon * T.fen * kf / D + 0.12)); ctx.restore();
      if (s.vise && promis && !E.carte) { const m = proj(a.x, 3.1, a.z); crier(nomme(s, promis.g), m[0], borne(m[1] - 6, 74, 560), 17, COUL[promis.g]); }
    }
    /* --- Une image du match --- */
    function peindreTout(dt) {
      nImage++; tv += dt; eclat = Math.max(0, eclat - dt * 1.5); joie = Math.max(0, joie - dt * 0.75); secousse = Math.max(0, secousse - dt * 3.4); vapeur = Math.max(0, vapeur - dt * 1.8); const dj = dt * (s.vise && /vient|sert/.test(s.ph) ? Math.max(0.55, allure(s)) : s.gel > 0 ? 0.1 : 1);
      fond(); traces(); allumees(); anneau(); reperes(); const b = s.v && s.v.T ? s.v : null; for (const p of s.O) { reflet(p, p.qui.a); ombre(p, 1.35); } for (const p of s.nous) { reflet(p, O); ombre(p, 1.2); } if (b) ombreBalle(b); viseur();
      const L = s.O.map((p, i) => [p.z, () => eux(p, i, dj)]).concat(s.nous.map((p, i) => [p.z, () => nous(p, i, dj)])); L.push([0, filet]); if (b) L.push([b.z, () => balleVue(b, dt)]); if (s.lance) L.push([s.lance.z - 0.7, () => balleVue({ x: s.lance.x, y: yLance(s.lance.t), z: s.lance.z }, dt, 1)]); else if (/sert|serv/.test(s.ph) && s.serveur) { const o = s.serveur, c = o.z < 0 ? 1 : -1; L.push([o.z + 0.3 * c, () => balleVue({ x: o.x + 0.1 * c, y: 1.6, z: o.z + 0.6 * c }, dt, 1)]); }
      L.sort((u, v) => v[0] - u[0]); for (const q of L) q[1](); etincelles(dt);
      // La vitesse du service ou du smash, le temps de la lire.
      if (vit && tv - vit.t < 1 && !E.carte) { const p = proj(vit.x, 1.5, 0), u = tv - vit.t, e = E.calme ? 1 : u < 0.1 ? 0.6 + 5 * u : 1.1 - Math.min(0.1, u - 0.1); ctx.globalAlpha = borne((1 - u) * 5, 0, 1); crier(vit.v + " km/h", p[0], borne(p[1], 92, 560), 20, vit.eux ? "#FFB27A" : "#FFE27A", e); ctx.globalAlpha = 1; }
    }
    // Ce que le match vient de vivre, en lumière et en éclats.
    function vivre(e) {
      const { nom, x, y, z, q } = e, bl = "255,255,255", b = s.v;
      if (nom === "frappe") { onde(x, y, z, 0.34, q === 2 ? 0.7 : 0.4, q === 2 ? SOLEIL : bl, q > 1); if (b && b.type === "smash") { vit = { t: tv, x: mel(x, b.x1, 0.5), v: b.kmh }; if (!E.calme) secousse = Math.max(secousse, 0.32); } if (b && b.bout) gerbe(x, 0, z, 12, LI.grain, 2.2); }
      else if (nom === "service") { onde(x, y, z, 0.3, 0.5, q === 2 ? SOLEIL : bl, q > 1); if (b && !b.auto && !b.oublie) vit = { t: tv, x: mel(x, b.x1, 0.55), v: b.kmh, eux: b.de }; if (b && b.de) sautT = tv; if (q === 2 && !E.calme) secousse = Math.max(secousse, 0.25); }
      else if (nom === "frappeA") { sautT = tv; onde(x, y, z, 0.3, q > 1 ? 0.8 : 0.45, q > 1 ? "255,150,110" : bl, q > 1); if (q > 1) { vapeur = 1; if (!E.calme) secousse = Math.max(secousse, 0.2); } }
      else if (nom === "rebond") { const n = b ? Math.hypot(b.wx, b.wz) || 1 : 1; marques.push({ x, z, t: tv, d: LI.poudre ? 14 : LI.eau ? 1.6 : 0.8, dx: b ? b.wx / n : 0, dz: b ? b.wz / n : 1 }); if (marques.length > 18) marques.shift(); onde(x, 0, z, 0.36, 0.4 + 0.25 * q, bl); gerbe(x, 0, z, (LI.poudre || LI.eau ? 10 : 4) + 5 * q, LI.grain, LI.eau ? 2.4 : 1.6 + q * 0.4, LI.eau ? 0.5 : 0.7, LI.poudre ? 1.4 : 1); }
      else if (nom === "filet") { netT = tv; netX = x; gerbe(x, y, z, 6, bl, 1.2); } else if (nom === "bien") { onde(x, 0, z, 0.5, 1.4, SOLEIL); gerbe(x, 0, z, 16, "255,214,110", 2.6, 0.8, 1.3); joie = Math.max(joie, 0.6); eclat = E.calme ? 0 : Math.max(eclat, 0.3); eclatC = LI.lum; }
      else if (nom === "pour") { joie = 1; eclat = E.calme ? 0 : Math.max(eclat, q === 3 ? 0.8 : 0.45); eclatC = LI.lum; onde(x, 0, z, 0.6, q > 1 ? 2.2 : 1.3, SOLEIL, 0, 0.05); if (q > 1) { gerbe(x, 0, z, 20, "255,214,110", 3, 0.9, 1.3); if (!E.calme) secousse = Math.max(secousse, q === 3 ? 0.55 : 0.35); } } else if (nom === "perdu") onde(x, 0, z, 0.5, 1.1, "255,140,110"); else if (nom === "clos" && q) joie = 1.6;
    }
    return { sur: c => { ctx = c; }, viser: v => { E.vue = v; }, tension: v => { tension = v; }, sousCarte: (p, v) => { const q = sous(OPT, () => proj(p[0], p[1], p[2])); return [80 + (q[0] - v[0]) * v[2], 60 + (q[1] - v[1]) * v[2]]; }, cadrer, peindreTout, vivre, jauger, crier, disque, OPT, pres: () => pres, tv: () => tv, eclat: () => [eclat, eclatC], feter: () => { joie = 1.6; }, promis: () => promis };
  }

  /* ================= Les règles illustrées (contrat : outils/arcade/CONTRAT.md) =================
     Chaque carte rejoue un vrai bout de match, en petit : même cœur, mêmes dessins, un doigt qui suit un scénario écrit d'avance. Tout se déduit de
     l'instant : même graine, mêmes gestes, donc même image. v : [x, y, grossissement], la part de l'écran montrée ; vue : cadrage imposé à la caméra. */
  const entre = (t, a, b) => doux((t - a) / (b - a));
  function doigtR(g, x, y, bas, de) { g.save(); g.lineCap = "round"; if (de) for (const [c, l] of [["rgba(38,7,109,.5)", 7], ["rgba(255,251,242,.85)", 3.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(de[0], de[1]); g.lineTo(x, y); g.stroke(); } if (bas) { g.fillStyle = "rgba(255,251,242,.35)"; g.strokeStyle = "rgba(38,7,109,.7)"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.stroke(); } g.fillStyle = "rgba(255,251,242," + (bas ? 1 : 0.8) + ")"; g.strokeStyle = "#5B2FC9"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, bas ? 7 : 10, 0, 6.3); g.fill(); g.stroke(); g.restore(); }
  function verdict(g, x, y, bon, k) { if (k <= 0) return; k = Math.min(1, k); g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = bon ? "#1E8255" : "#B93223"; g.strokeStyle = "#FFFBF2"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 12, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 3.6; g.lineCap = g.lineJoin = "round"; g.beginPath(); if (bon) { g.moveTo(-5, 0.5); g.lineTo(-1.4, 4.4); g.lineTo(5.6, -4.4); } else { g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); } g.stroke(); g.restore(); }
  function carte(titre, texte, n, o) {
    let st = null; const D = o.D || 3; return { titre, texte, dessin: (g, L, H2, sec) => {
      const t = (sec % D + D) % D, m = marque(), v = o.v || [180, 402, 0.445]; if (!st || t < st.t) { const s = creer(n, 11); s.ph = "pause"; engager(s); s.ep = null; o.prep(s); st = { s, t: 0, u: 0, f: null }; st.E = { ctx: g, leger: 0, calme: false, carte: true, bas: v[1] + 62 / v[2], vue: o.vue }; st.th = theatre(s, st.E); st.E.dec = peindre(s.T.lieu, 0, true, s.T.surf); st.E.logo = null; st.E.vol = m.vol; st.th.cadrer(0, true); jouerCarte(st, o, o.des || 0); st.th.cadrer(0, true); }
      const dt = t - st.t; st.t = t; jouerCarte(st, o, (o.des || 0) + t); const { s, th, E } = st; th.sur(g); E.logo = m.pret ? m.im : null; E.vol = m.vol; E.dec = peindre(s.T.lieu, 0, true, s.T.surf);
      g.save(); g.beginPath(); g.rect(0, 0, L, H2); g.clip(); g.translate(L / 2, H2 / 2); g.scale(v[2], v[2]); g.translate(-v[0], -v[1]); CAM = th.OPT; for (const e of s.evt.splice(0)) th.vivre(e); th.peindreTout(Math.max(0.001, Math.min(dt, 0.4))); th.jauger(); g.restore();
      const f = st.f; if (f) { const q = f.p ? th.sousCarte(f.p, v) : [f.x, f.y]; doigtR(g, q[0], q[1], f.bas, f.de && (f.p ? th.sousCarte(f.de, v) : f.de)); } if (o.sur) o.sur(g, s, st.u, st); if (/res|encore/.test(s.ph) || st.bon) verdict(g, 142, 18, st.bon || s.gagnant > 0, (s.ph === "res" ? s.tp : (st.u - (st.bon || st.u)) * 1.2 + 0.05) * 7); CAM = REF;
    } };
  }
  function jouerCarte(st, o, but) { const s = st.s; while (st.u < but - 1e-6) { st.u += PAS; st.f = o.geste(s, st.u, st) || null; if (!/res|encore|deuxieme/.test(s.ph) || s.tp < 0.1) { s.acc = 0; pas(s, PAS + 1e-9); } if (Math.round(st.u / PAS) % 3 === 0) st.th.cadrer(PAS * 3); } }
  // Un échange : la balle vient (vient : coup, x, z), le joueur part de « de », court, s'arme, vise, lève à « ecart » secondes de l'instant idéal. def : place des
  // adversaires ; court : l'adversaire court dans ce sens ; filet : vous êtes au filet ; zone : zone allumée ; juge : coche dès la frappe.
  const echange = o => ({ D: 3, des: 0.35, vue: { z: -14, k: 38, y: 522, si: 0.21, F: 620, x: 0 }, ...o, prep(s) {
    s.T = Object.assign({}, s.T, { reac: o.vite ? 0.1 : 1.6, aim: 0, auto: 0, err: 0, use: 0, fen: 1.4, ral: 0.36, tv: 1.15 }); const m = o.part ? s.part : s.moi; s.R = m; m.x = m.cx = o.de[0]; m.z = m.cz = o.de[1]; s.filet = !!o.filet; if (o.filet) m.hz = ZN; const D = o.def || [[0, 12]]; s.O.forEach((p, i) => { const d = D[i % D.length]; p.x = p.cx = p.hx = d[0]; p.z = p.cz = p.hz = d[1]; p.vit = o.vite || 0.8; });
    const a = s.O[0], [k, x, z] = o.vient; s.v = { x: a.x, y: 1.1, z: a.z - 0.4 }; s.ech = 4; coup(s, 1, k, x, z, 1); if (o.mult) s.mult = o.mult; if (o.zone) s.ep = { type: "court", but: 1, sur: 1, tirs: 1, faits: 0, zone: o.zone }; if (o.mur) s.ep = { type: "mur", but: 8, faits: o.mur }; if (o.ici) { s.O[0].cx = o.ici[0]; s.O[0].v = 5; s.O[0].hx = o.ici[0]; } recevoir(s); if (o.part) { s.R = s.part; s.pr = prevoir(s, s.v); } partir(s);
  }, geste(s, u, st) {
    if (s.ph === "vient" && s.v.de === 1 && !st.leve && s.pr.S) {
      const S = s.pr.S, t0 = o.t0 || 0.45; if (u > t0 && !s.tenu) { poser(s, 0); if (o.part && s.R !== s.part) { s.R = s.part; s.pr = prevoir(s, s.v); } partir(s); s.tenuT = -9; } if (s.tenu && !s.vise) { const k = entre(u, t0 + 0.05, t0 + 0.4); s.gl = { x: 0, z: 0 }; glisser(s, (S.x - s.org.x) * k, (S.z - s.org.z) * k); }
      if (!st.x0) st.x0 = o.doigt || [S.x > 0.3 ? 38 : 122, 96]; const X0 = st.x0; if (s.vise) { if (!st.m0) st.m0 = { x: s.mire.x, z: s.mire.z, u }; const w = entre(u, st.m0.u + 0.1, st.m0.u + (o.tv || 0.5)); s.bougeV = 1; s.mire = { x: mel(st.m0.x, o.vise[0], w), z: mel(st.m0.z, o.vise[1], w) }; s.cible = { x: s.mire.x, z: s.mire.z }; const P1 = [X0[0] + (s.mire.x - st.m0.x) * 6, X0[1] - (s.mire.z - st.m0.z) * 3.4]; if (ecartS(s) >= (o.ecart || 0)) { st.leve = u; st.pl = P1; s.appuis = 1; s.tenuT = -9; lever(s); if (o.juge) st.bon = u; return { x: P1[0], y: P1[1], bas: false }; } return { x: P1[0], y: P1[1], de: X0, bas: true }; }
      const p = u < t0 ? [s.R.x + 0.8, 0, s.R.z - 0.7] : null; if (p) return { p, bas: false }; return { p: [s.R.x + 0.2, 0, s.R.z - 0.7], de: [s.org.x + 0.2, 0, s.org.z - 0.7], bas: true };
    }
    if (st.leve && u - st.leve < 0.45) return { x: st.pl[0], y: st.pl[1] - (u - st.leve) * 26, bas: false }; return null;
  } });
  // Le service : la balle monte, le viseur court dans le carré, le doigt se lève au vert.
  const engagement = o => ({ D: 2.4, des: 0, vue: { z: -13, k: 38, y: 522, si: 0.21, F: 620, x: 0 }, ...o, prep(s) { s.T = Object.assign({}, s.T, { reac: 1.6, fen: 1.4, ral: 0.36, tv: 1 }); s.moiSert = true; const c = carre(s); s.moi.x = s.moi.cx = -c * 0.7; s.moi.z = s.moi.cz = -HD - 0.35; s.O[0].x = s.O[0].cx = c * 2.6; s.O[0].z = s.O[0].cz = 12.4; s.O[0].vit = 0.8; if (o.zone) s.ep = { type: "cibles", but: 1, sur: 1, tirs: 1, faits: 0, zone: { x: c * o.zone[0], z: o.zone[1], r: 1 } }; phase(s, "sert"); }, geste(s, u, st) {
    const X0 = [122, 96], c = carre(s); if (s.ph === "sert" && !st.leve) { if (u < 0.35) return { x: X0[0], y: X0[1], bas: false }; if (!s.tenu) { poser(s, 0); st.m0 = { x: s.mire.x, z: s.mire.z }; } const w = entre(u, 0.45, 0.95); s.mire = { x: mel(st.m0.x, c * o.vise[0], w), z: mel(st.m0.z, o.vise[1], w) }; s.cible = { x: s.mire.x, z: s.mire.z }; const P1 = [X0[0] + (s.mire.x - st.m0.x) * 7, X0[1] - (s.mire.z - st.m0.z) * 7]; if (ecartS(s) >= 0) { st.leve = u; st.pl = P1; lever(s); if (o.juge) st.bon = u; } return { x: P1[0], y: P1[1], de: X0, bas: !st.leve }; }
    if (st.leve && u - st.leve < 0.45) return { x: st.pl[0], y: st.pl[1] - (u - st.leve) * 26, bas: false }; return null;
  } });
  const compteur = (g, a, b) => { g.fillStyle = N; g.beginPath(); g.roundRect(6, 6, 58, 24, 8); g.fill(); texte(g, a + "", 22, 19, 17, Y); texte(g, "/ " + b, 46, 19.5, 12, C); };
  const REGLES = [
    n => [
      carte("Courez au halo", "Glissez vers le halo : c'est là qu'on frappe.", n, echange({ des: 0.2, D: 2.1, de: [-2.6, -12.4], vient: ["coup", 2.6, -8.4], vise: [1.5, 8], t0: 0.25 })),
      carte("Armez le bras", "Halo doré, étoile : gardez le doigt posé.", n, echange({ des: 0, D: 1.9, v: [205, 452, 0.68], de: [-1.2, -12.6], vient: ["coup", 1.2, -8.4], vise: [0.8, 8], t0: 0.4 })),
      carte("Glissez pour viser", "Le viseur court en face : cherchez le vide.", n, echange({ des: 0.2, D: 2.9, de: [-0.5, -12.6], vient: ["coup", 0.8, -8.2], vise: [-3, 8.6], def: [[2.4, 12]], tv: 0.45 })),
      carte("Levez au vert", "Jauge au vert : la frappe est pile.", n, echange({ des: 0.2, D: 2.9, v: [200, 446, 0.62], de: [-0.5, -12.6], vient: ["coup", 0.8, -8.2], vise: [2.8, 8.6], def: [[-2, 12]] }))],
    n => [
      carte("Amortissez", "Visez tout près du filet : la balle y meurt.", n, echange({ des: 0.2, D: 3.2, de: [-0.4, -12.6], vient: ["coup", 0.8, -8.2], vise: [1.6, 2.2], def: [[-0.6, 12.2]], tv: 0.45 })),
      carte("Variez vos coups", "Pile et variés, ils montent le bonus à x4.", n, echange({ des: 0.2, D: 3, de: [-0.4, -12.6], vient: ["coup", 0.8, -8.2], vise: [2.8, 8.8], mult: 4, def: [[-2, 12]], sur: (g, s) => { rect(g, 6, 6, 40, 24, 8, N); texte(g, "x4", 26, 19, 17, "#FFD23E"); } }))],
    n => [carte("Lobez le volleyeur", "Il colle au filet : visez le fond, derrière lui.", n, echange({ des: 0.1, D: 3.4, de: [-0.4, -12.4], vient: ["volee", 0.8, -7.6], vise: [0.8, 10.8], def: [[0, 3.4]], tv: 0.45 }))],
    n => [
      carte("Servez", "Posez : la balle monte. Visez, levez au vert.", n, engagement({ vise: [3.3, 5.5] })),
      carte("Touchez la cible", "Épreuve : deux cibles sur trois, le point est à vous.", n, engagement({ des: 0.5, D: 1.8, vise: [0.95, 5.2], zone: [0.95, 5.2] }))],
    n => [carte("Prenez-la tôt", "Balle liftée : levez juste après le rebond.", n, echange({ des: 0.7, D: 2.3, de: [-1, -12.4], vient: ["lift", 1, -7.4], vise: [2.6, 8.6], def: [[-2, 12]], t0: 0.3 }))],
    n => [
      carte("Partez plus tôt", "Sol mouillé : on glisse, courez dès le départ.", n, echange({ des: 0.1, D: 2.2, de: [2.4, -12.4], vient: ["coup", -2.6, -8.4], vise: [2, 8], t0: 0.2 })),
      carte("Volez au filet", "Balle courte : vous montez, frappez avant le rebond.", n, echange({ des: 0.1, D: 1.9, v: [180, 410, 0.445], filet: 1, vue: { z: -4, k: 50, y: 500, si: 0.42, F: 700, x: 0 }, de: [-0.4, -3.4], vient: ["coup", 1.4, -9], vise: [-2.8, 7.6], def: [[1.6, 12]], t0: 0.12, tv: 0.3 }))],
    n => [carte("Tenez le mur", "Épreuve : huit frappes d'affilée, il renvoie tout.", n, echange({ des: 0.5, D: 2.6, vite: 9, mur: 6, de: [-0.4, -12.4], vient: ["coup", 0.8, -8.2], vise: [-2, 8.4], tv: 0.45, sur: (g, s) => compteur(g, Math.min(8, s.ep ? s.ep.faits : 8), 8) }))],
    n => [
      carte("Cherchez les lignes", "Un point gagné sur la ligne rapporte moitié plus.", n, echange({ des: 0.2, D: 3.3, de: [-0.4, -12.6], vient: ["coup", 0.8, -8.2], vise: [3.95, 9], def: [[-1.6, 12]], tv: 0.45 })),
      carte("À 40 partout", "Un seul point donne le jeu : jouez-le à fond.", n, echange({ des: 0.2, D: 3.6, de: [-0.4, -12.6], vient: ["coup", 0.8, -8.2], vise: [2.8, 8.8], def: [[-2, 12]], sur: (g, s) => { const a = s.gagnant > 0; rect(g, 6, 6, 76, 26, 8, N); texte(g, a ? "jeu" : "40", 25, 20, 17, a ? "#5CF0A0" : Y); texte(g, "40", 62, 20, 17, C); } }))],
    n => [carte("Choisissez votre côté", "Posez le doigt à droite : c'est votre partenaire.", n, echange({ des: 0.2, D: 2.7, part: 1, de: [2.5, -12.4], vient: ["coup", 3.4, -8.4], vise: [0, 8.4], def: [[-3, 12], [3.2, 12]], doigt: [122, 96] }))],
    n => [carte("Jouez à contre-pied", "Il court d'un côté : visez d'où il vient.", n, echange({ des: 0.2, D: 3, de: [-0.4, -12.6], vient: ["coup", 0.8, -8.2], vise: [2.9, 8.6], def: [[3, 12]], ici: [-2.6], tv: 0.45 }))],
    n => [carte("Allongez les murs", "Sept frappes, puis huit, puis neuf : gardez le rythme.", n, echange({ des: 0.5, D: 2.6, vite: 9, mur: 5, de: [1, -12.4], vient: ["coup", -0.8, -8.2], vise: [2, 8.4], tv: 0.45, sur: (g, s) => compteur(g, s.ep ? s.ep.faits : 7, 7) }))],
    n => [carte("Tenez sous la pluie", "Tout le tournoi en un match, sur un court trempé.", n, echange({ des: 0.2, D: 2.4, de: [-2.4, -12.4], vient: ["lourd", 2.4, -8.4], vise: [-3, 8.4], def: [[1.4, 12]], t0: 0.2, tv: 0.4 }))],
  ];
  const CARTES = {}; function regles(n) { const i = tour(n).i, k = Math.min(n, 40); return CARTES[k] || (CARTES[k] = REGLES[i](i).slice(0, n < 12 ? 4 : 1)); }


  // Le palier d'allègement atteint : le niveau suivant repart un cran au-dessus, pour ne pas ramer de nouveau deux secondes.
  let PALIER = 0;
  function jouer(el, opt) {
    const { cv, ctx, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, opt.elan), T = s.T, LI = LIEUX[T.lieu], police = "800 12px 'Bricolage Grotesque'";
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), su = opt.memoire = opt.memoire || {}, im = marque();
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le tournoi de paillasse, tennis. " + T.titre + ". " + T.objectif + ". Glissez pour courir jusqu'au halo. Gardez le doigt posé : le bras s'arme, glissez à peine pour viser, levez quand la jauge est verte. Au fond, coup droit ou revers ; près du filet, amorti ; adversaire au filet, lob. Au service, poser lance la balle. Au clavier : flèches pour courir, Espace tenue pour armer, flèches pour viser, Espace relâchée pour frapper.");
    const E = { ctx, dec: peindre(T.lieu, cv.width / W, false, T.surf), leger: Math.max(0, PALIER - 1), calme, logo: im.pret ? im.im : null, vol: im.vol }, th = theatre(s, E), { crier, OPT } = th; let clos = false, arrete = false, minuterie = 0, direct = -1, garde = 1, lent = 0, avant = performance.now(), multT = -9, multV = s.mult, coeurT = 0, annonce = "", annonceT = -9, nb = -1, pretVu = im.pret;
    if (opt.espion) opt.espion(s, (x, y, z) => sous(OPT, () => proj(x, y, z)), th);   // pour le banc d'essai : l'état du match, en lecture
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { if (!arrete) E.dec = peindre(T.lieu, cv.width / W, false, T.surf); }, () => {});
    const confettis = [], poussieres = [], h = hasard(7), touches = {}; for (let i = 0; i < 40; i++) poussieres.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    const son = (f, ...a) => { try { if (window.PharmacoBilan && PharmacoBilan[f]) PharmacoBilan[f](...a); } catch (e) { } }, pt3 = (x, y, z) => sous(OPT, () => proj(x, y, z));

    /* --- En haut : les jeux en pastilles, les points comptés 15, 30, 40, le serveur, et l'épreuve ou la balle qui compte --- */
    const COMPTE = ["0", "15", "30", "40", "jeu"];
    function tableau() {
      ctx.fillStyle = "rgba(28,5,85,.82)"; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 32, 16); ctx.fill(); const nom = T.duo ? "La paire" : s.O[0].qui.court, larg = t => { ctx.font = "800 12px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; return ctx.measureText(t).width; }, J = T.jeux, mur = !!T.mur, a = 20 + larg("Vous") + 7, b = W - 20 - larg(nom) - 7;
      texte(ctx, "Vous", 20, 25, 12, C, "left"); texte(ctx, nom, W - 20, 25, 12, C, "right"); if (mur) { texte(ctx, s.jeux[0] + "", a, 25, 23, Y, "left"); texte(ctx, s.jeux[1] + "", b, 25, 23, "#FF9C86", "right"); }
      else if (T.pts > 4) { texte(ctx, s.pour + "", a, 25, 23, Y, "left"); texte(ctx, s.contre + "", b, 25, 23, "#FF9C86", "right"); if (s.serveur && s.ph !== "fin") ctx.drawImage(E.vol, s.moiSert ? 9.5 : W - 18.5, 20, 9, 9); }
      else { for (const [x0, sg, n, c] of [[a, 1, s.jeux[0], Y], [b, -1, s.jeux[1], "#FF9C86"]]) for (let i = 0; i < J; i++) { const x = x0 + sg * (4 + i * 10); ctx.beginPath(); ctx.arc(x, 24, 3.8, 0, 6.3); ctx.fillStyle = i < n ? c : "rgba(255,251,242,.16)"; ctx.fill(); ctx.strokeStyle = i < n ? c : "rgba(255,251,242,.6)"; ctx.lineWidth = 1.2; ctx.stroke(); } const l = J * 10 + 5; texte(ctx, COMPTE[Math.min(4, s.pour)], a + l, 25, s.pour > 3 ? 17 : 21, Y, "left"); texte(ctx, COMPTE[Math.min(4, s.contre)], b - l, 25, s.contre > 3 ? 17 : 21, "#FF9C86", "right"); if (s.serveur && s.ph !== "fin") ctx.drawImage(E.vol, s.moiSert ? 9.5 : W - 18.5, 20, 9, 9); }
      const ep = s.ep, B = balleJeu(s), M = balle(s); let t = "", c = "#FFE27A"; if (!/res|fin/.test(s.ph)) { if (ep && ep.type !== "sauver") t = (ep.type === "mur" ? "mur " : ep.type === "cibles" ? "cibles " : "zones ") + ep.faits + "/" + ep.but; else if (s.moiSert && s.essai === 2) t = "2e balle"; else if (mur) t = ""; else if (M) { t = "match"; c = M < 0 ? "#FFB27A" : "#5CF0A0"; } else if (B === 2) t = "décisif"; else if (B) { t = "jeu"; c = B < 0 ? "#FFB27A" : "#5CF0A0"; } } if (t) texte(ctx, t, T.jeux > 2 && !mur ? 184 : 180, 25, ep ? 13 : 12, c);
    }
    function motVif() { const m = s.mot; if (!m || clos) return; const t = s.tr - m.t0, d = m.c === 0 ? 0.6 : m.c === 2 ? 0.95 : 0.8; if (t > d || t < 0) return; const p = pt3(m.x, m.y, m.z), e = calme ? 1 : t < 0.12 ? 0.6 + 4.2 * t : 1.1 - Math.min(0.1, (t - 0.12) * 0.8); ctx.save(); ctx.globalAlpha = borne((d - t) * 6, 0, 1); crier(m.t, p[0], borne(p[1] - (calme ? 0 : 10 * t), 92, 590), m.c === 2 ? 28 : m.c < 0 ? 25 : 21, m.c === 2 ? "#FFE27A" : m.c === 1 ? "#5CF0A0" : m.c < 0 ? "#FF9C86" : "#FFFFFF", e); ctx.restore(); }
    // Le multiplicateur de rallye, aux pieds de votre joueur ; il saute quand il monte.
    function multiplicateur() { if (s.mult !== multV) { if (s.mult > multV) multT = th.tv(); multV = s.mult; } if (s.mult <= 1 || clos || s.ph === "res") return; const a = s.R, sg = a.x > 0.6 ? -1 : 1, p = pt3(a.x + sg * 1.25, 0.2, a.z), e = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - (th.tv() - multT) * 3); crier("x" + String(s.mult).replace(".", ","), borne(p[0], 26, W - 26), borne(p[1], 60, H - 16), 14 + 3 * (s.mult - 1), s.mult >= 4 ? "#FFD23E" : "#8FE3FF", e); }
    // L'aide : un mot et un doigt, jusqu'au premier geste réussi, puis plus jamais de la partie.
    function aider() {
      if (clos || !/^(sert|vient)$/.test(s.ph)) return; const tv = th.tv(), doigtAide = (t, x, y, bas) => { const u = calme ? 0 : Math.abs(Math.sin(tv * 5)), r = bas ? 11 : 13 - 3 * u; ctx.fillStyle = "rgba(255,251,242,.92)"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); crier(t, x, y + 27, 20, "#FFFFFF"); }, x0 = s.R.x < 0 ? 280 : 80, vert = Math.abs(ecartS(s)) <= REG.pile * T.fen * 1.3, leve = tactile ? "Levez !" : "Lâchez !", pose = tactile ? "Posez" : "Appuyez";
      if (s.ph === "sert") { if (!(su.tenServ > 1)) doigtAide(!s.lance ? pose : vert ? leve : "Visez", s.moi.x < 0 ? 290 : 70, 540, !!s.lance); return; } if (s.ph !== "vient") return; if (!s.pr.S) { if (s.v.t > 0.35) crier("Laissez !", 180, 470, 22, "#FFFFFF"); return; } const d = loinS(s);
      if (T.duo && !(su.tenDuo > 1)) { if (!s.tenu && !s.choisi) doigtAide("Ici", s.pr.S.x < 0 ? 80 : 280, 575); return; }
      if (!(su.tenFrappe > 1)) { if (!s.vise && d > REG.pres) { const p = pt3(s.R.x, 0, s.R.z), q = pt3(s.pr.S.x, 0, s.pr.S.z), u = calme ? 1 : tv * 1.1 % 1; doigtAide(tactile ? "Glissez" : "Courez", mel(p[0], q[0], doux(u)), Math.min(H - 44, mel(p[1], q[1], doux(u)) + 14), true); } else if (!s.tenu) doigtAide(pose, x0, 540); else doigtAide(vert ? leve : "Tenez", x0, 540, true); }
    }

    /* --- La lumière et l'air du lieu --- */
    function lumiere() {
      const [e, c] = th.eclat(), w = calme ? 0 : th.tv(), p3 = th.pres(); if (e > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, 180, 240, E.leger ? 190 : 330, c, 0.28 * e); ctx.restore(); } if (p3 > 0.25 && !E.leger) { const a = Math.min(0.3, p3 * 0.3), g = ctx.createRadialGradient(180, 330, 210, 180, 330, 410); g.addColorStop(0, "rgba(" + LI.teinte + ",0)"); g.addColorStop(1, "rgba(" + LI.teinte + "," + a + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      if (calme) return; const n = E.leger ? 10 : 34;
      if (T.i === 11) { ctx.strokeStyle = "rgba(200,225,255,.42)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < n; i++) { const f = poussieres[i], x = (f[0] + w * 30) % W, y = (f[1] + w * 620 * (0.8 + f[2] * 0.2)) % H; ctx.moveTo(x, y); ctx.lineTo(x - 2.4, y - 15); } ctx.stroke(); }
      else if (/labo|officine|zac|terre|jardin/.test(T.lieu)) { ctx.fillStyle = "rgba(255,246,210,.5)"; ctx.beginPath(); for (let i = 0; i < n; i++) { const f = poussieres[i], x = (f[0] + w * 4 * f[2]) % W, y = 60 + (f[1] * 0.7 + (T.lieu === "zac" ? w * 16 * f[2] : 10 * Math.sin(w * 0.6 + f[3]))) % 420; ctx.moveTo(x, y); ctx.arc(x, y, f[2] * 0.55, 0, 6.3); } ctx.fill(); }
      else if (T.lieu === "laverie" && !E.leger) for (let i = 0; i < 4; i++) { const f = poussieres[i], u = (w * 0.12 + i / 4) % 1; halo(ctx, 40 + f[0] * 0.8, 210 - u * 120, 34 + 30 * u, "240,250,255", 0.22 * (1 - u)); }
    }
    function fiche() { ctx.fillStyle = "rgba(12,2,46,.62)"; ctx.fillRect(0, 0, W, H); const t0 = calme ? 1.2 : th.tv(); regles(T.n).slice(0, 4).forEach((c, i) => { const x = 14 + (i % 2) * 170, y = 70 + (i >> 1) * 206; ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, y, 162, 176, 12); ctx.fill(); ctx.save(); ctx.translate(x + 1, y + 1); c.dessin(ctx, 160, 120, t0); ctx.restore(); texte(ctx, c.titre, x + 81, y + 148, 12.5, N); }); CAM = OPT; crier(tactile ? "Touchez pour servir" : "Clic ou Espace pour servir", 180, 540, 20, Y); }

    /* --- Les commandes --- */
    // Un seul pouce, n'importe où : à la course, 22 pixels de glissé valent un mètre (l'aimant fait le reste) ; au viseur, 20 en largeur et 13 en profondeur.
    let doigt = null, tot = 0; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos || doigt || e.button > 0) return; if (s.ph === "fiche") { if (th.tv() > 0.4) lancer(s); return; } const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } doigt = { id: e.pointerId, x: p.x, y: p.y, mort: 0 }; poser(s, p.x < 165 ? -1 : p.x > 195 ? 1 : 0); };
    const bouge = e => {
      if (clos || !doigt || doigt.id !== e.pointerId) return; const p = pt(e), dx = p.x - doigt.x, dy = p.y - doigt.y; doigt.x = p.x; doigt.y = p.y;
      // À l'armement, la fin de la course ne doit pas emporter le viseur : les premiers pixels sont perdus.
      if (s.vise) { if (doigt.vise !== s.viseT) { doigt.vise = s.viseT; doigt.mort = 9; } const l = Math.hypot(dx, dy); if (doigt.mort > 0 || s.tr - s.viseT < 0.05) { doigt.mort -= l; return; } glisser(s, dx / (s.ph === "sert" ? 26 : 20), -dy / (s.ph === "sert" ? 24 : 13)); } else glisser(s, dx / 22, -dy / 22);
    };
    const enHaut = e => { if (!doigt || doigt.id !== e.pointerId) return; doigt = null; lever(s); };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }; let espace = false;
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; if (s.ph === "fiche") { if (esp && th.tv() > 0.4) lancer(s); return; } if (esp) { if (!espace) { espace = true; poser(s, 0); } return; } touches[k] = 1; };
    const leve = e => { delete touches[e.key]; if ((e.key === " " || e.key === "Enter") && espace) { espace = false; lever(s); } }, lache = () => { for (const k in touches) delete touches[k]; if (doigt || espace) { doigt = null; espace = false; lever(s); } }, non = e => e.preventDefault();
    const EC = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]], EF = [["keydown", enfonce], ["keyup", leve], ["blur", lache]]; for (const [t, f] of EC) cv.addEventListener(t, f); for (const [t, f] of EF) window.addEventListener(t, f); const retirer = () => { for (const [t, f] of EC) cv.removeEventListener(t, f); for (const [t, f] of EF) window.removeEventListener(t, f); };
    function commandes(dt) {
      if ((doigt || espace) && !s.tenu && s.ph === "vient" && s.v.t < 0.06) poser(s, 0);   // un doigt déjà posé vaut un doigt qui se pose
      const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dz = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); if (!dx && !dz) return; if (s.vise) glisser(s, dx * (s.ph === "sert" ? 5 : 7.5) * dt, dz * (s.ph === "sert" ? 5 : 11) * dt); else if (s.ph === "vient") glisser(s, dx * 8 * dt, dz * 8 * dt);
    }

    /* --- Une image --- */
    function dessiner(dt) {
      if (im.pret && !pretVu) { pretVu = true; E.logo = im.im; E.vol = im.vol; E.dec = peindre(T.lieu, cv.width / W, false, T.surf); } if (th.tv() > garde) { garde = th.tv() + 1.5; const D = E.dec; if (perdu(D.fond, 300, (Y1 - 30) * D.K) || perdu(D.sol, 300, 300)) { for (const k in PEINTS) if (PEINTS[k] === D) delete PEINTS[k]; E.dec = peindre(T.lieu, cv.width / W, false, T.surf); } if (perdu(E.vol, 64, 64)) E.vol = im.vol = spriteBalle(E.logo); }
      th.cadrer(dt); CAM = OPT; ctx.save(); th.peindreTout(dt); lumiere(); if (s.ph === "fiche") { fiche(); ctx.restore(); return; } if (!clos) { th.jauger(); aider(); multiplicateur(); } motVif(); if (!clos && th.tv() - annonceT < 1.1) crier(annonce, 180, 66, 21, /sauver/.test(annonce) ? "#FFB27A" : "#FFE27A");
      for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(th.tv() * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(th.tv() * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(th.tv() * 5 + c[4])) + 0.6); ctx.restore(); } tableau(); if (clos) crier(s.reussi ? "Jeu, set, lot !" : "Lot refusé", 180, 180, 38, s.reussi ? "#5CF0A0" : "#FF9C86"); ctx.restore();
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, q } = e, b = s.v, f = b && b.vh ? borne(b.vh / 32, 0.15, 1) : 0.5; th.vivre(e); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(nom, { combo: Math.round((s.mult - 1) * 2), force: nom === "frappe" || nom === "frappeA" || nom === "service" ? f : 0.45 + (q || 0) * 0.18, cote: borne(e.x / HWD, -1, 1) });
        if (nom === "frappe") { if (q) su.tenFrappe = (su.tenFrappe || 0) + 1; if (T.duo) su.tenDuo = (su.tenDuo || 0) + 1; vib(q === 2 ? "coup" : "tic"); son("note", 640 - 260 * f, 0, 0.04 + 0.05 * f, 0.12 + 0.16 * f, "square"); son("note", 150 - 50 * f, 0, 0.08 + 0.08 * f, 0.14 + 0.2 * f, "triangle"); if (q > 1) son("note", 1046, 0.03, 0.12, 0.07); }
        else if (nom === "service") { if (!b || !b.de) { su.tenServ = (su.tenServ || 0) + (q ? 1 : 0); vib(q === 2 ? "coup" : "tic"); } son("note", 520 - 160 * f, 0, 0.07, 0.16, "square"); } else if (nom === "frappeA") son("note", q > 1 ? 380 : 560, 0, 0.06, q > 1 ? 0.2 : 0.1, "square"); else if (nom === "rebond") son("note", 240, 0, 0.05, 0.08, "triangle"); else if (nom === "filet") son("note", 190, 0, 0.1, 0.09, "sawtooth"); else if (nom === "arme" || nom === "lance") vib("tic");
        else if (nom === "pour" || nom === "bien") { son("serie", Math.max(0, s.serie - 1)); vib(q === 3 ? "boum" : q === 2 ? "bravo" : "ok"); } else if (nom === "perdu") { vib("rate"); son("note", 150, 0, 0.18, 0.12, "sawtooth"); } else if (nom === "jeu") { if (s.avis) { annonce = s.avis; annonceT = th.tv(); s.avis = null; } } else if (nom === "epreuve") { annonce = EPREUVES[s.ep.type] + (s.ep.type === "mur" ? " : " + s.ep.but : s.ep.type === "sauver" ? " !" : ""); annonceT = th.tv(); vib("ok"); }
      }
      if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ ecart: borne((s.jeux[0] - s.jeux[1]) / T.jeux + (s.pour - s.contre) / 8, -1, 1) });
      // Au service, on annonce le point qui peut tout finir.
      if (/^ser/.test(s.ph) && nb !== s.joues) { nb = s.joues; const M = balle(s), B = balleJeu(s); if (!s.ep) { const t = M === 2 ? "Le point du match !" : M > 0 ? "Balle de match !" : M < 0 ? "Balle de match à sauver !" : B === 2 ? "40 partout : point décisif !" : B > 0 && s.jeux[0] + s.jeux[1] ? "Balle de jeu !" : s.avis || ""; if (t) { annonce = t; annonceT = th.tv(); } s.avis = null; } th.tension(M ? 0.3 : B ? 0.16 : 0.04 * (s.jeux[0] + s.jeux[1])); } if (!clos && !/res|fin/.test(s.ph) && balle(s) && th.tv() - coeurT > 1) { coeurT = th.tv(); son("coeur"); }
    }
    // Paliers d'allègement : moins de pixels, ni reflets ni pénombre, joueurs repeints moins souvent. La taille à l'écran ne change pas.
    const FIN = [9, 1.6, 1.25, 1]; function finesse() { const m = Math.min(FIN[E.leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
    if (!opt.fiche) lancer(s); if (opt.onScore) { direct = 0; opt.onScore(0); }
    function finir(fin) {
      if (s.reussi) { th.feter(); vib("bravo"); if (!calme) for (let i = 0; i < 60; i++) confettis.push([h() * W, -h() * 300 + 40, TENUES[i % 8], 90 + h() * 90, h() * 6.3]); } else vib("fin");
      const st = s.stats, detail = [T.mur ? pl(s.jeux[0], "mur tenu", "murs tenus") + " face à l'autoclave" : (s.reussi ? "Victoire " : "Défaite ") + (T.pts > 4 ? s.pour + " à " + s.contre : "en jeux, " + s.jeux[0] + " à " + s.jeux[1]) + " contre " + (T.duo ? "la paire" : s.O[0].qui.nom), st.aces ? pl(st.aces, "ace", "aces") : "", st.amortis ? pl(st.amortis, "amorti", "amortis") : "", st.lobs ? pl(st.lobs, "lob", "lobs") : "", st.volees ? pl(st.volees, "volée gagnante", "volées gagnantes") : "", "plus long échange : " + pl(st.echange, "frappe", "frappes")].filter(Boolean).join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); CAM = REF; if (!arrete) opt.onFin({ reussi: s.reussi, score: fin, detail, stats: Object.assign({}, st) }); }, 1000);
    }
    // Temps réel : un appareil lent joue à la même vitesse, par petits pas fixes ; sous 40 images par seconde pendant 2 s, le décor s'allège.
    const arret = boucle(() => {
      const t = performance.now(), dt = Math.min(0.5, Math.max(0, (t - avant) / 1000)); avant = t; if (E.leger < 3 && dt < 0.5) { lent = dt > 0.025 ? lent + dt : Math.max(0, lent - dt * 2); if (lent > (E.leger ? 1.2 : 2)) { lent = 0; PALIER = ++E.leger; } } finesse();
      if (!clos) { for (let r = dt; r > 0; r -= 1 / 60) { const q = Math.min(r, 1 / 60); commandes(q); pas(s, q); } reagir(); if (opt.onScore) { const v = score(s); if (v > direct) { direct = v; opt.onScore(v); } } if (s.fini) { clos = true; lache(); finir(Math.max(direct, score(s))); } }
      dessiner(Math.min(dt, 0.1)); CAM = REF;
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); CAM = REF; };
  }
  PharmacoArcadeNiveaux.tennis = {
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "aces", nom: "Aces" }, { cle: "amortis", nom: "Amortis gagnants" }, { cle: "lobs", nom: "Lobs gagnants" }, { cle: "volees", nom: "Volées gagnantes" }, { cle: "echange", nom: "Plus long échange", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: Object.assign(COEUR, { proj, sous, LIEUX, PEINTS, peindre, POSES, bonhomme, objectif, marque, yLance }),
  };
})();
