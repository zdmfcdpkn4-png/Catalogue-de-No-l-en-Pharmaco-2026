/* Le tir en suspension : le handball de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Un seul geste à tous les niveaux : poser le doigt (élan puis saut), glisser (le viseur bouge dans le but), lever au sommet (jauge verte).
   Toucher un partenaire lui passe le ballon ; garder le doigt posé sur lui le fait tirer dès qu'il le reçoit.
   Le mur porte son ombre dans la cage : ce qui reste clair se marque, et le sol s'éclaire là où la voie est libre. Deux buts de suite arment un tir spécial.
   Le cœur (règles, défense, gardiens) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/handball-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z la distance à la ligne de but (0 au but), projeté en vraie perspective par une caméra qui bouge.
   Le terrain est resserré en largeur (8,6 m au lieu de 20) pour que les joueurs restent grands sur un téléphone ; le but et les sept mètres sont à l'échelle. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 640, PAS = 1 / 120, HW = 4.3, BL = 1.5, BH = 2;   // demi-largeur du terrain, demi-largeur et hauteur du but
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // La ligne de zone : six mètres devant la cage, resserrée vers les ailes comme le terrain.
  const zone = x => { const a = Math.abs(x) - BL; return a <= 0 ? 6 : 6 * Math.sqrt(Math.max(0, 1 - a * a / 6.9)); };
  // Réglages communs. parfait, bon : demi-fenêtres du lâcher autour du sommet (s de jeu) ; saut, haut : durée et hauteur du saut ; ral : ralenti au sommet ;
  // bras : hauteur de la main ; vb : vitesse du ballon selon la qualité du lâcher (m/s) ; disp : dispersion (m) ; larg : demi-largeur d'un défenseur ;
  // ap : durée d'un appel de balle ; fixe : temps qui fixe la défense ; attend : ce que la première attaque attend, au plus, du premier geste ;
  // spe : buts de suite qui arment un tir spécial ; pts : ce que vaut chaque belle action, multiplié par le multiplicateur.
  const REG = {
    parfait: 0.052, bon: 0.088, saut: 0.8, haut: 0.8, ral: 0.38, bras: 2.1, vb: [11, 17, 24], disp: [0.16, 0.07, 0.02], larg: 0.4, vp: 15,
    ap: 1.7, fixe: 0.8, feinte: 0.3, dupe: 0.8, res: 1.05, poteau: 0.1, attend: 12, spe: 2,
    pts: { parfait: 26, coin: 24, trompe: 24, special: 30, poste: 24, course: 14, vite: 14, plus: 34, vrille: 34, zone: 16, base: 20 }, ech: 4.1,
  };
  // Les postes : ailier gauche, arrière gauche, demi-centre, arrière droit, ailier droit, pivot.
  const POSTES = { ag: [-3.55, 4.4], rg: [-2.35, 9.3], dc: [0, 10], rd: [2.35, 9.3], ad: [3.55, 4.4], pv: [0.7, 6.3] };
  const TOUS = ["ag", "rg", "dc", "rd", "ad", "pv"], SANSPV = ["ag", "rg", "dc", "rd", "ad"], TROIS = ["rg", "dc", "rd"];
  // Les défenses : places en largeur sur la ligne de zone ; av : défenseurs avancés [x, z], qui coupent les passes.
  const DEFENSES = {
    trois: { nom: "à trois", L: [-1.6, 0, 1.6] },
    plage: { nom: "à trois", L: [-1.45, 0, 1.45] },
    cinq: { nom: "à cinq", L: [-2.8, -1.4, 0, 1.4, 2.8] },
    six: { nom: "6-0", L: [-3, -1.8, -0.6, 0.6, 1.8, 3] },
    cinqun: { nom: "5-1", L: [-2.8, -1.4, 0, 1.4, 2.8], av: [[0, 8.5]] },
    troisdeuxun: { nom: "3-2-1", L: [-2.4, 0, 2.4], av: [[-1.6, 7.9], [1.6, 7.9], [0, 8.9]] },
    repli: { nom: "en repli", L: [-1.1, 1.1] },
    replitrois: { nom: "en repli", L: [-1.4, 0, 1.4] },
  };
  // Les gardiens. yc : hauteur du centre de sa garde ; av : avancée ; lit : part du viseur qu'il suit ; bal : balancement (m) ; R, tr, vg : allonge,
  // réaction et détente, relatives à la dureté du niveau ; cote : décalage (m) : il garde un côté et laisse l'autre.
  const GARDIENS = {
    butoir: { nom: "Butoir", yc: 1, av: 0.5, lit: 0, bal: 0, cote: 0.64, R: 1.55, tr: 1.05, vg: 1.1 },
    paravent: { nom: "Paravent", yc: 1.55, av: 0.6, lit: 0.12, bal: 0, R: 1.05, tr: 1, vg: 1, garde: 1 },
    ventouse: { nom: "Ventouse", yc: 1, av: 2.4, lit: 0.2, bal: 0, R: 1, tr: 1, vg: 1 },
    essuie: { nom: "Essuie-glace", yc: 1.05, av: 0.6, lit: 0, bal: 0.62, R: 1, tr: 1, vg: 1 },
    radar: { nom: "Radar", yc: 1.05, av: 0.7, lit: 0.32, bal: 0, R: 0.84, tr: 1.05, vg: 0.95 },
    pieuvre: { nom: "Pieuvre", yc: 0.6, av: 0.7, lit: 0.18, bal: 0, R: 1.08, tr: 1, vg: 1, garde: -1 },
    coffre: { nom: "Coffre-fort", change: ["radar", "paravent", "ventouse", "pieuvre", "essuie"] },
  };
  // Les niveaux. but : buts à marquer (points sur la plage), att : attaques ; qui : postes engagés ; def : défense, ou liste qui tourne ; gk : gardien ;
  // d : dureté ; aide : 2 voies et partenaires libres montrés, 1 voie du porteur seul, 0 voie montrée pendant l'élan seulement ; x : corrections de la dureté.
  const NIVEAUX = [
    { titre: "Échauffement au gymnase", lieu: "gymnase", eq: 0, but: 5, att: 9, qui: TROIS, def: "trois", gk: "butoir", d: -1, aide: 2, x: { hb: 0.93 } },
    { titre: "Le mur du Magasin", lieu: "gymnase", eq: 1, but: 5, att: 10, qui: SANSPV, def: "six", gk: "paravent", d: 0, aide: 2, appel: 1, nouveau: "Le mur monte : passez à celui dont le sol est vert" },
    { titre: "Nuit de pluie sur le quai", lieu: "quai", eq: 2, but: 8, att: 12, qui: TOUS, def: "six", gk: "ventouse", d: 0.7, aide: 2, appel: 1, faute: 1, nouveau: "Le pivot dans la défense, et le jet de sept mètres" },
    { titre: "Contre-attaque dans la neige", lieu: "neige", eq: 3, but: 9, att: 11, qui: TROIS, def: "repli", gk: "essuie", d: 2, aide: 2, contre: 1, faute: 1, nouveau: "Trois contre deux, lancés : cinq secondes par attaque" },
    { titre: "La 5-1 de la Stérilisation", lieu: "blanche", eq: 4, but: 7, att: 12, qui: TOUS, def: "cinqun", gk: "radar", d: 3, aide: 2, appel: 1, faute: 1, nouveau: "Un défenseur avancé coupe les passes : contournez-le" },
    { titre: "La vrille de la plage", lieu: "plage", eq: 5, but: 9, att: 12, qui: TROIS, def: "plage", gk: "pieuvre", d: 4, aide: 1, vrille: 1, appel: 1, nouveau: "Sur le sable, un tir en vrille compte double" },
    { titre: "Tendu ou lobé sur le toit", lieu: "toit", eq: 6, but: 9, att: 13, qui: TOUS, def: ["cinq", "six"], gk: "ventouse", d: 5, aide: 1, appel: 1, faute: 1, cloche: 1, nouveau: "Un tir tendu, puis un lob : levez alors plus tard" },
    { titre: "La finale des services", lieu: "arene", eq: 7, but: 8, att: 13, qui: TOUS, def: ["six", "cinqun"], gk: "coffre", d: 6, aide: 1, appel: 1, faute: 1, zones: 1, nouveau: "Des zones s'allument dans la cage : lucarne, points x 3" },
    { titre: "Le gardien fantôme", lieu: "neon", eq: 8, but: 6, att: 13, qui: TOUS, def: "troisdeuxun", gk: "radar", d: 7, aide: 0, appel: 1, faute: 1, fantome: 1, x: { R: 0.88, coupe: 0.8 }, nouveau: "Un fantôme traverse la cage : il avale le tir et du temps" },
    { titre: "Blizzard et ballon d'or", lieu: "neige", eq: 3, but: 9, att: 13, qui: TROIS, def: "replitrois", gk: "coffre", d: 8, aide: 1, contre: 1, faute: 1, or: 1, nouveau: "Ballon d'or : cinq secondes pour un but qui compte double" },
    { titre: "La séquence sous l'orage", lieu: "quai", eq: 2, but: 9, att: 13, qui: TOUS, def: ["cinqun", "six"], gk: "pieuvre", d: 9, aide: 1, appel: 1, faute: 1, seq: 1, nouveau: "Visez dans l'ordre 1, 2, 3 : une attaque de plus" },
    { titre: "La grande finale", lieu: "arene", eq: 7, but: 5, att: 16, qui: TOUS, def: ["cinqun", "six", "troisdeuxun"], gk: "coffre", d: 10, aide: 0, appel: 1, faute: 1, colle: 1, corde: 1, nouveau: "Tir à la corde : un but pousse la barre, un raté la rend" },
  ];
  const COURTS = ["le gymnase", "le Magasin", "le quai", "la neige", "la 5-1", "la plage", "le toit", "la finale", "le fantôme", "le blizzard", "l'orage", "la grande finale"], SUITE = [5, 8, 6, 9, 10, 7, 11];
  // La dureté : valeur au degré zéro, pas par degré, butée. vd : jambes des défenseurs (m/s) ; rd : leur retard sur le ballon ; tire : ce que le
  // ballon attire la défense ; ferme : vitesse à laquelle la voie se referme pendant l'élan ; hb : hauteur du contre, donc de l'ombre du mur dans la cage ;
  // tm : temps avant qu'un défenseur monte ; coupe : portée d'une interception ; R, tr, vg : gardien ; passif : durée d'une attaque ; elan : durée de l'élan ;
  // fen : largeur des fenêtres ; dup : défenseurs pris par une feinte ; aim : force de l'aimant du viseur vers les zones libres.
  const DUR = {
    vd: [1, 0.15, 3.4], rd: [0.42, -0.022, 0.12], tire: [0.78, -0.014, 0.5], hb: [2.56, 0.011, 2.69], ferme: [0.14, 0.02, 0.45], tm: [1.2, -0.05, 0.5], coupe: [0.22, 0.007, 0.34],
    R: [0.55, 0.013, 0.74], tr: [0.24, -0.005, 0.15], vg: [2.3, 0.05, 3.2], passif: [9, -0.3, 6], elan: [0.42, -0.005, 0.34], fen: [1.3, -0.04, 0.7], dup: [0.95, -0.03, 0.55], aim: [0.9, -0.06, 0.2],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0); const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = NIVEAUX[i], t = Object.assign({}, m), d = n < M ? m.d : 9 + (n - M) * 0.5;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    if (t.contre) t.passif = 5.2; t.n = n; t.i = i; t.niv = d;
    if (n >= M) { t.titre = "Tournée " + (n - M + 1) + " : " + COURTS[i]; delete t.nouveau; if ((n - M) % 3 === 0) t.nouveau = "La tournée reprend, plus relevée : " + COURTS[i]; }
    t.objectif = t.vrille ? "Marquer " + t.but + " points en " + t.att + " attaques, vrille double" : t.corde ? "Prendre " + t.but + " buts d'avance en " + t.att + " attaques" : "Marquer " + t.but + " buts en " + t.att + " attaques";
    return t;
  }
  // mulberry32
  const alea = s => { let t = s.graine = s.graine + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = s => (alea(s) + alea(s) + alea(s) + alea(s) - 2) * 1.7;
  function creer(n, graine, elan) {
    const T = tour(n); return {
      n, T, graine: (Math.abs(Math.floor(graine || 1)) | 0) || 7, t: 0, tr: 0, acc: 0, ph: "fiche", tp: 0, att: -1, faits: [], buts: 0, serie: 0, mult: elan ? 1.5 : 1, bonus: 0, spe: false, A: [], D: [], G: { x: 0, z: 0.5, vx: 0, k: "butoir", haut: 0 },
      por: 0, b: { x: 0, y: 1.2, z: 10 }, vol: null, tir: null, mire: { x: 0, y: 1 }, cible: { x: 0, y: 1 }, garde: 0, file: null, feinte: null, course: 0, ta: 0, apT: 1, bx: 0, sept: false, ouvPress: 0, elan: null,
      attMax: T.att, zi: -1, zt: 0, or: 0, si: 0, sup: 0, corde: 0, passe: false, malus: 0, tenu: false, tenuT: 0, geste: false, inactif: 0, mot: null, evt: [], fini: false, reussi: false, stats: { buts: 0, parfaits: 0, coins: 0, trompes: 0, postes: 0, serie: 0 },
    };
  }
  // Un mot bref, là où l'action se passe ; un seul à la fois. c : 1 beau geste, 2 bravo, -1 faute, 0 neutre.
  const dire = (s, t, c, p) => { s.mot = { t, c: c || 0, x: p.x, y: p.y, z: p.z, t0: s.tr }; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; };
  const aile = a => a.id === "ag" || a.id === "ad", arriere = a => a.id === "rg" || a.id === "dc" || a.id === "rd";
  // Une nouvelle attaque : la défense se place, le ballon part d'un arrière.
  function attaquer(s) {
    const T = s.T; if (s.att >= 0) s.inactif = s.touche ? 0 : s.inactif + 1; s.touche = false;
    s.att++; s.sept = false; s.vol = s.tir = s.file = s.feinte = s.elan = null; s.course = 0; s.ta = 0; s.garde = 0; s.septFait = 0; s.duree = 0; s.passes = 0; s.apT = 0.5 + alea(s) * 0.5; s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 };
    const nom = Array.isArray(T.def) ? T.def[s.att % T.def.length] : T.def, F = DEFENSES[nom]; s.defense = nom; s.F = F;
    // L'idée du niveau : lob une attaque sur deux, zone allumée, ballon d'or une attaque sur trois.
    s.cloche = !!(T.cloche && s.att % 2); if (T.zones) allumer(s); s.or = T.or && s.att % 3 === 1 ? 5 : 0; if (s.or) dire(s, "Ballon d'or !", 2, { x: 0, y: 3, z: 7 }); if (T.cloche) dire(s, s.cloche ? "Lob !" : "Tendu !", 0, { x: 0, y: 2.7, z: 0 });
    s.A = T.qui.map(id => { const [x, z] = POSTES[id]; return { id, hx: x, hz: z, x, z: z + (T.contre ? 2.5 : 0), y: 0, vx: 0, vz: 0, ap: null, colle: false }; });
    if (T.contre) for (const a of s.A) a.hz = a.id === "dc" ? 9 : 8.6;
    s.D = F.L.map((x, i) => ({ x, z: zone(x) + 0.42 + (T.contre ? 1.8 : 0), sx: x, sz: 0, av: false, fige: -9, vx: 0, vz: 0, i })).concat((F.av || []).map(([x, z], i) => ({ x, z, sx: x, sz: z, av: true, fige: -9, vx: 0, vz: 0, i: 9 + i })));
    if (T.colle) { const L = s.A.filter(a => arriere(a)), a = L[Math.floor(alea(s) * L.length)]; a.colle = true; let m = s.D[0]; for (const d of s.D) if (!d.av && Math.abs(d.x - a.x) < Math.abs(m.x - a.x)) m = d; m.colle = a; }
    const L = s.A.map((a, i) => i).filter(i => arriere(s.A[i]) && !s.A[i].colle); s.por = L[Math.floor(alea(s) * L.length)]; s.bx = s.A[s.por].x; s.bxH = []; tenir(s);
    s.limite = T.passif * (s.inactif ? 0.5 : 1) - s.malus; s.malus = 0; const g = GARDIENS[T.gk], L2 = g.change; let k = T.gk; if (L2) { do k = L2[Math.floor(alea(s) * L2.length)]; while (k === s.G.k); } const E = GARDIENS[k]; s.G = { x: 0, z: E.av, vx: 0, k, E, sort: E.av < 1.5 || (T.cloche ? s.cloche : alea(s) < 0.5), bal: alea(s) * 6.3, dec: 0, plonge: null }; s.G.cote = (E.cote || 0) * (alea(s) < 0.5 ? -1 : 1); s.G.x = s.G.cote;
    phase(s, "entree"); ev(s, "coup", 0, 0, 8);
  }
  function tenir(s) { const a = s.A[s.por]; s.b.x = a.x + (a.x > 2.6 ? -0.3 : 0.3); s.b.y = a.y + 1.15; s.b.z = a.z - 0.25; }
  // Les zones de la cage : [de, à, bas, haut, valeur, nom]. Une seule allumée à la fois ; elle attend quand vous sautez.
  const ZONES = [[-1.5, -0.62, 1.1, 2, 3, "Lucarne"], [0.62, 1.5, 1.1, 2, 3, "Lucarne"], [-1.5, -0.62, 0, 0.9, 2, "Coin"], [0.62, 1.5, 0, 0.9, 2, "Coin"], [-0.6, 0.6, 0, 2, 1, "Centre"]], ORDRE = [0, 3, 4];
  const dans = (z, x, y) => x >= z[0] && x <= z[1] && y >= z[2] && y <= z[3];
  function allumer(s) { let k; do k = Math.floor(alea(s) * ZONES.length); while (k === s.zi); s.zi = k; s.zt = 0; }
  const voulue = s => s.T.zones ? ZONES[s.zi] : s.T.seq ? ZONES[ORDRE[s.si]] : null;
  const FANTOME = 0.36, fantome = s => 1.02 * Math.sin(s.ft || 0);
  // Où l'on en est de l'objectif : buts marqués, ou avance prise à la corde.
  const acquis = s => s.T.corde ? s.corde : s.buts;
  /* --- Lire la défense --- */
  // D'où partirait le tir de ce joueur : fin de l'élan, sommet du saut.
  function depart(s, a) {
    if (s.sept) return { x: a.x, z: 7 }; if (aile(a)) { const sg = a.x < 0 ? -1 : 1, e = serre(s, a); return { x: sg * (a.hx * sg - 1.2 + 0.8 * e), z: 2.8 }; }
    if (a.id === "pv") return { x: a.x * 0.88, z: 4.7 }; let z = Math.max(7.7, a.z - 1.9); for (const d of s.D) if (d.z > z - 0.6 && d.z < a.z && Math.abs(d.x - a.x * 0.95) < 0.75) z = Math.min(a.z - 0.4, d.z + 0.6); return { x: a.x * 0.92, z };
  }
  // À l'aile, le dernier défenseur ferme l'angle : 0 libre, 1 collé.
  const serre = (s, a) => { let m = 9; for (const d of s.D) if (s.t > d.fige) m = Math.min(m, Math.hypot(d.x - a.x, d.z - a.z)); return borne((1.6 - m) / 0.95, 0, 1); };
  // L'ombre que chaque défenseur porte dans la cage pour un tir au sommet du saut : [de, à, hauteur masquée].
  const HMAIN = REG.haut + REG.bras, courbe = u => 0.35 * u * (1 - u);
  function ombres(s, p) {
    const L = []; if (s.sept) return L; for (const d of s.D) { if (d.z > p.z - 0.25) continue; const u = 1 - d.z / p.z, k = 1 / u, l = REG.larg * (s.t < d.fige ? 0.35 : 1), h = Math.min(BH, (s.T.hb - courbe(u) - HMAIN) * k + HMAIN); if (h > 0.06) L.push([p.x + (d.x - l - p.x) * k, p.x + (d.x + l - p.x) * k, h, d]); } return L;
  }
  // Ce que le mur laisse voir du but depuis ce joueur : parties assez dégagées (L) et part claire de la cage (o).
  const NX = 24; function trous(s, a, p) {
    p = p || depart(s, a); if (aile(a) && !s.sept) { const o = 0.85 * (1 - serre(s, a)); return { L: o > 0.05 ? [[-BL, BL]] : [], o }; } const S = ombres(s, p), L = []; let clair = 0, de = null;
    for (let i = 0; i < NX; i++) { const x = -BL + (i + 0.5) * 2 * BL / NX; let h = 0; for (const q of S) if (x > q[0] && x < q[1] && q[2] > h) h = q[2]; clair += 1 - h / BH; const ok = h < 0.95; if (ok && de === null) de = x - BL / NX; if (!ok && de !== null) { L.push([de, x - BL / NX]); de = null; } } if (de !== null) L.push([de, BL]);
    return { L: L.filter(q => q[1] - q[0] > 0.2), o: clair / NX };
  }
  // Ce qui menace une passe : la plus courte distance d'un défenseur à la ligne du ballon.
  function risque(s, i) { const a = s.A[s.por], c = s.A[i], dx = c.x - a.x, dz = c.z - a.z, l2 = dx * dx + dz * dz; let m = 9; for (const d of s.D) { if (s.t < d.fige) continue; const u = borne(((d.x - a.x) * dx + (d.z - a.z) * dz) / l2, 0.08, 1); m = Math.min(m, Math.hypot(a.x + dx * u - d.x, a.z + dz * u - d.z)); } return m; }
  const VOIE = 0.55;   // part claire de la cage à partir de laquelle la voie est annoncée libre
  const libre = (s, i) => { const a = s.A[i]; return !a.colle && trous(s, a).o >= VOIE && (i === s.por || risque(s, i) > s.T.coupe + 0.14); };
  /* --- Vos gestes --- */
  const main = s => s.ph === "jeu" && !s.vol && !(s.feinte && s.t < s.feinte);
  // tenir : le doigt reste posé sur le partenaire, qui tirera dès la réception.
  function passer(s, i, garde) {
    if (s.sept || i === s.por && !s.vol || !s.A[i]) return false; if (s.ph !== "jeu" && s.ph !== "entree") return false; s.geste = s.touche = true; s.tenu = !!garde; s.tenuT = s.tr;
    if (!main(s)) { if (!(s.vol && s.vol.vers === i)) s.file = { passe: i }; return !!s.file; }
    const a = s.A[s.por], c = s.A[i], q = c.ap && c.ap.t > 0.12 ? 2 : 0; if (c.ap) { c.ap = null; s.apT = 1.2 + alea(s); }
    const d = Math.hypot(c.x - a.x, c.z - a.z); s.course = q; s.passes++; s.vol = { x0: s.b.x, y0: 1.5, z0: s.b.z, de: s.por, vers: i, t: 0, T: Math.max(0.22, d / REG.vp) * (c.id === "pv" ? 1.25 : 1), h: c.id === "pv" ? 1.15 : 0.15 + Math.max(0, d - 3) * 0.2 }; s.feinte = null; s.file = null; a.pose = "passe"; a.fin = s.t + 0.3; if (q) { ev(s, "course", c.x, 1.4, c.z, q); } else ev(s, "passe", a.x, 1.5, a.z); return true;
  }
  // Poser le doigt : l'élan part tout de suite, ou dès que le ballon arrive.
  function appuyer(s) {
    s.geste = s.touche = true; if (s.ph === "fiche" || s.ph === "elan" || s.ph === "saut" || s.ph === "vol") return s.ph !== "fiche"; s.tenu = true; s.tenuT = s.tr;
    if (s.ph === "sept") { if (s.tp > 0.3) partirSept(s); return true; } if (main(s)) partir(s, false); return true;
  }
  const partirSept = s => { s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 }; s.elan = { q: 1, p: { x: 0, z: 7 } }; s.ouvPress = 1; phase(s, "saut"); };
  function partir(s, premiere) {
    const a = s.A[s.por], p = depart(s, a), k = aile(a) ? 0.85 : a.id === "pv" ? 0.7 : 1; s.file = null; s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 }; s.ouvPress = trous(s, a).o; s.tireur = a; for (const c of s.A) c.ap = null;
    s.elan = { x0: a.x, z0: a.z, x1: aile(a) ? a.x * 0.93 : mel(a.x, p.x, 0.6), z1: aile(a) ? a.z - 0.35 : a.id === "pv" ? a.z - 0.3 : mel(a.z, p.z, 0.62), T: s.T.elan * k * (0.7 + 1.35 * alea(s)) * (s.course === 2 ? 0.75 : premiere ? 0.9 : 1), p }; phase(s, "elan"); ev(s, "elan", a.x, 0, a.z);
  }
  // Lever le doigt : tir pendant le saut, feinte pendant l'élan, rien sinon.
  function lacher(s) { s.tenu = false; if (s.ph === "elan") { s.elan = null; phase(s, "jeu"); return feinter(s); } if (s.ph === "saut") return tirer(s); return false; }
  // La feinte de tir : le défenseur le plus proche saute dans le vide. Il ne s'y laisse prendre qu'une fois par attaque.
  function feinter(s) {
    if (s.vol) return false; const a = s.A[s.por]; s.feinte = s.t + REG.feinte; a.pose = "arme"; a.fin = s.t + REG.feinte; let m = null, e = 3.4; for (const d of s.D) { const u = Math.hypot(d.x - a.x * 0.8, (d.z - a.z) * 0.55); if (u < e) { e = u; m = d; } }
    if (m && !m.berne && alea(s) < s.T.dup) { m.berne = 1; m.fige = s.t + REG.feinte + REG.dupe; m.sautT = s.t; ev(s, "feinte", m.x, 1.8, m.z); dire(s, "Feinte !", 1, { x: m.x, y: 2.5, z: m.z }); } else dire(s, "Tenez !", 0, { x: a.x, y: 2.7, z: a.z }); return true;
  }
  function viser(s, x, y) { s.mire.x = borne(x, -1.62, 1.62); s.mire.y = borne(y, 0.05, 2.12); }
  // Le premier défenseur qui couperait un tir parti de o vers (tx, ty).
  function coupeur(s, o, tx, ty) { let m = null; if (s.sept) return m; for (const d of s.D) { if (d.z > o.z - 0.25) continue; const u = 1 - d.z / o.z; if (Math.abs(mel(o.x, tx, u) - d.x) < REG.larg * (s.t < d.fige ? 0.35 : 1) && mel(o.y, ty, u) + courbe(u) < s.T.hb && (!m || d.z > m.z)) m = d; } return m; }
  const sommet = s => ({ x: s.elan.p.x, y: s.sept ? 0.12 + REG.bras : HMAIN, z: s.elan.p.z });
  // L'aimant : le viseur glisse vers la zone libre la plus proche, hors de l'ombre du mur, du cadre et des bras du gardien.
  function aimanter(s, dt) {
    const m = s.mire, a = s.A[s.por], o = sommet(s), E = s.G.E, k = s.T.aim; let bx = m.x, by = m.y, e = 9; const lim = BL - 0.17, haut = BH - 0.19;
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const x = m.x + i * 0.14, y = m.y + j * 0.19, hors = Math.max(0, Math.abs(x) - lim, y - haut, 0.17 - y); if (hors > 0.001 && (i || j)) continue; const g = Math.hypot(x - s.G.x, (y - E.yc) * 0.8), c = Math.hypot(i * 0.14, j * 0.19) + (hors > 0 ? 0.55 : 0) + (!aile(a) && !s.spe && !s.cloche && coupeur(s, o, x, y) ? 0.9 : 0) + (s.T.fantome && Math.abs(x - fantome(s)) < FANTOME ? 0.4 : 0) + 0.25 * Math.max(0, 0.6 - g); if (c < e) { e = c; bx = x; by = y; } }
    // Même loin du bord, un viseur sorti du cadre est ramené aux premiers niveaux.
    if (e > 5) { bx = borne(m.x, -lim, lim); by = borne(m.y, 0.17, haut); } const v = Math.min(1, dt * 16); s.cible.x += (mel(m.x, bx, k) - s.cible.x) * v; s.cible.y += (mel(m.y, by, k) - s.cible.y) * v;
  }
  // Les instants justes du saut : le sommet, et sur la plage un second, plus étroit, à la fin de la vrille.
  const dureeSaut = s => s.sept ? 0.9 : REG.saut * (s.T.vrille ? 1.45 : 1), justes = s => { const d = dureeSaut(s); return s.T.vrille && !s.sept ? [[d * 0.34, 1], [d * 0.76, 0.8]] : [[d * (s.cloche && !s.sept ? 0.7 : 0.52), 1]]; };
  const cherche = s => { let m = null; justes(s).forEach(([t, k], i) => { const e = s.tp - t; if (!m || Math.abs(e) < Math.abs(m.e)) m = { e, k, i }; }); return m; };
  const qualite = (s, J) => { const e = Math.abs(J.e); return e <= REG.parfait * s.T.fen * J.k ? 2 : e <= REG.bon * s.T.fen * J.k ? 1 : 0; };
  // Le temps du saut : vif à l'impulsion et à la chute, ralenti autour de chaque instant juste.
  const allure = s => { let r = 0.95; for (const [t] of justes(s)) { const u = (s.tp - t) / (s.T.vrille ? 0.17 : 0.2); r = Math.min(r, mel(0.95, s.T.vrille ? 0.5 : REG.ral, Math.exp(-u * u))); } return r; };
  const hauteur = s => { const u = s.tp / dureeSaut(s); return s.sept ? 0.12 * Math.sin(Math.PI * borne(u, 0, 1)) : 4 * REG.haut * (s.T.vrille ? 1.15 : 1) * Math.max(0, u * (1 - u)); };
  // Le genre du tir vient du viseur : lob sur un gardien sorti ; armé, le tir spécial devient lob (haut), roucoulette (milieu) ou tir à ras de terre (bas).
  const genreDe = s => { const y = s.cible.y; return s.cloche && !s.sept ? "lob" : s.spe ? y > 1.3 ? "lob" : y < 0.6 ? "ras" : "roucoulette" : s.G.z > 1.4 && y > 1.2 && !s.T.cloche ? "lob" : "force"; };
  function tirer(s) {
    const T = s.T, J = cherche(s), q = qualite(s, J), a = s.A[s.por], o = { x: s.b.x, y: s.b.y, z: s.b.z }, m = s.cible, genre = genreDe(s), spe = s.spe && q > 0, vr = J.i === 1 && q > 0; if (s.spe) s.spe = false;
    const D = REG.disp[q] * (genre === "force" ? 1 : 0.7), tx = m.x + gauss(s) * D, ty = Math.max(0.12, m.y + gauss(s) * D * 0.7);
    const L = Math.hypot(tx - o.x, o.z), v = REG.vb[q] * (genre === "ras" ? 0.9 : 1), Tv = genre === "lob" ? 0.5 + L * 0.03 : L / v;
    const tir = s.tir = { o, tx, ty, T: Tv, t: 0, q, tot: J.e < 0, genre, vr, zr: 2.6, L, res: "", poste: a.id, sept: s.sept, course: s.course, duree: s.duree, spe, or: s.or > 0, fant: T.fantome && Math.abs(tx - fantome(s)) < FANTOME && !s.sept, cv: (tx > s.G.x ? 1 : -1) * 0.85 };
    // Le mur : un défenseur devant la ligne du tir la coupe, si ses mains montent assez haut. Un tir spécial et un lob le passent.
    const bloc = genre === "lob" && q || spe || aile(a) ? null : coupeur(s, o, tx, ty), G0 = s.G, E = G0.E, u = 1 - G0.z / o.z, gx = mel(o.x, tx, u), gy = Math.max(0.1, genre === "force" ? pos(tir, u).y : ty);
    if (bloc) { tir.res = "contre"; tir.bloc = bloc; tir.fin = 1 - bloc.z / o.z; bloc.sautT = s.t; bloc.fige = Math.max(bloc.fige, s.t + 0.4); }
    else if (tir.fant) { tir.res = "fantome"; tir.fin = 1; }
    else if (Math.abs(tx) > BL - REG.poteau || ty > BH - REG.poteau) { const bord = Math.max(Math.abs(tx) - BL, ty - BH); tir.res = bord < 0.13 ? "poteau" : "dehors"; tir.fin = bord < 0.13 ? 1 : 1.12; }
    else {
      const sorti = genre === "lob" && G0.z > 1.3, retard = T.tr * E.tr + (tir.vr ? 0.05 : 0) + (spe ? 0.2 : 0), Tg = genre === "lob" ? Tv * 0.7 : Tv * u, allonge = (T.R * E.R + T.vg * E.vg * Math.max(0, Tg - retard)) * (spe ? 0.62 : 1), dist = Math.hypot(gx - G0.x - G0.vx * 0.06, (gy - E.yc) * (E.garde ? 0.95 : 0.8));
      tir.res = sorti && q ? "but" : dist < allonge ? "arret" : "but"; tir.fin = tir.res === "arret" ? u : 1; tir.marge = dist - allonge;
      // Pris à contre-pied : il partait de l'autre côté.
      tir.pied = tir.res === "but" && !sorti && (spe || G0.vx * (gx - G0.x) < -0.12 && Math.abs(G0.vx) > 0.45 || E.lit > 0.4 && G0.dec * tx < 0 && Math.abs(G0.dec) > 0.16);
    }
    const sg = gx > G0.x ? 1 : -1, faux = tir.pied; G0.plonge = { x: faux ? G0.x - sg * 1.05 : gx, y: faux ? 0.9 : Math.min(gy, 2.2), t: s.t, T: Math.max(0.12, Tv * u), ok: tir.res === "arret", retard: Math.min(T.tr * E.tr, Tv * u * 0.6), faux }; for (const c of s.A) c.ap = null;
    dire(s, q === 2 ? "Parfait !" : tir.tot ? (q ? "Un peu tôt" : "Trop tôt") : q ? "Un peu tard" : "Trop tard", q === 2 ? 1 : q ? 0 : -1, { x: a.x, y: a.y + 2.75, z: a.z });
    a.pose = "tir"; a.tirT = s.tr; a.fin = s.t + 0.5; a.chute = { t: s.t, y: a.y }; s.tenu = false; phase(s, "vol"); ev(s, "tir", o.x, o.y, o.z, q); return true;
  }
  // La place du ballon sur sa trajectoire, u de 0 (la main) à 1 (la ligne de but).
  function pos(r, u) {
    const o = r.o, x = mel(o.x, r.tx, u), z = o.z * (1 - u); if (r.genre === "lob") { const h = 1.1 + r.L * 0.05; return { x, z, y: mel(o.y, r.ty, u) + 4 * h * u * (1 - u) }; }
    if (r.genre === "ras") { const ur = 1 - r.zr / o.z; return u <= ur ? { x, z, y: mel(o.y, 0.12, Math.pow(u / ur, 1.2)) } : { x, z, y: 0.12 + (r.ty - 0.12) * (u - ur) / (1 - ur) }; }
    if (r.genre === "roucoulette") return { x: x + r.cv * 4 * u * (1 - u), z, y: mel(o.y, r.ty, u) + courbe(u) };
    return { x, z, y: mel(o.y, r.ty, u) + courbe(u) };
  }
  const MOTS = { lob: "Lob !", ras: "Ras de terre !", roucoulette: "Roucoulette !" };
  function conclure(s) {
    const r = s.tir, T = s.T, P0 = REG.pts, st = s.stats, p = pos(r, r.fin); s.gain = "";
    if (r.res === "contre" && r.q && T.faute && !s.septFait && s.ouvPress >= VOIE && alea(s) < 0.6) { septMetres(s); return; }
    if (r.res === "but") {
      const v = r.vr || r.or ? 2 : 1, zv = voulue(s), vise = zv && dans(zv, r.tx, r.ty), coin = Math.abs(r.tx) > 1 && (r.ty > 1.4 || r.ty < 0.6), trompe = !!(r.pied || r.genre !== "force"), po = !r.sept && (r.poste === "pv" || r.poste === "ag" || r.poste === "ad"); let b = P0.base; const plus = (c, k) => { if (c) b += k; };
      s.serie++; plus(r.q === 2, P0.parfait); plus(coin, P0.coin); plus(trompe, P0.trompe); plus(r.spe, P0.special); plus(r.vr, P0.vrille); plus(po, P0.poste); plus(r.course === 2 && !r.sept, P0.course); plus(r.duree < (T.contre ? 2.4 : 3.2) && !r.sept, P0.vite); plus(s.passe, P0.plus); if (vise && T.zones) b += P0.zone * (zv[4] - 0.5); if (T.fantome && Math.abs(r.tx - fantome(s)) > 0.9) { b += P0.coin; r.place = 1; } b *= s.mult; s.bonus += b; s.gain = b;
      if (r.q === 2) s.mult = Math.min(4, s.mult + 0.5); if (s.serie % REG.spe === 0) s.spe = true; const avant = acquis(s); s.buts += v; s.corde = Math.min(s.corde + 1, 99); let mieux = ""; if (vise && T.zones) mieux = zv[4] > 1 ? zv[5] + " x " + zv[4] + " !" : ""; if (T.zones) allumer(s); if (vise && T.seq) { mieux = s.si + 1 + " sur 3"; if (++s.si > 2) { s.si = 0; mieux = "Séquence !"; b += 60; s.bonus += 60; if (s.sup < 3) { s.sup++; s.attMax++; mieux = "+ 1 attaque !"; } } }
      st.buts++; if (r.q === 2) st.parfaits++; if (coin) st.coins++; if (trompe) st.trompes++; if (po) st.postes++; st.serie = Math.max(st.serie, s.serie); s.faits.push(v);
      dire(s, avant < T.but && acquis(s) >= T.but && !s.passe ? "Objectif !" : mieux ? mieux : r.or ? "But en or x 2 !" : r.place ? "Tir placé !" : r.vr ? "Vrille x 2 !" : r.genre !== "force" ? MOTS[r.genre] : r.pied ? "Contre-pied !" : coin ? (r.ty > 1 ? "Lucarne !" : "Petit coin !") : "But !", 2, { x: 0, y: BH + 0.75, z: 0 }); ev(s, "but", p.x, p.y, 0, r.spe || r.vr || coin && r.q === 2 ? 3 : 1); suite(s);
    } else {
      const t = r.q ? "" : r.tot ? ", trop tôt" : ", trop tard", M = { contre: "Contré" + (t || " !"), arret: "Arrêté" + (t || " !"), poteau: "Poteau !", dehors: "À côté !", fantome: "Avalé !" }; if (r.res === "fantome") s.malus = 2.5; perdre(s, M[r.res], r.res, p, { x: p.x, y: Math.max(p.y, 1.6) + 0.9, z: p.z });
    }
  }
  function perdre(s, m, nom, p, ou) { s.serie = 0; s.mult = 1; s.spe = false; if (s.T.corde && !s.passe) s.corde = Math.max(-3, s.corde - 1); s.faits.push(0); p = p || s.b; dire(s, m, -1, ou || { x: p.x, y: 2.9, z: p.z }); ev(s, nom || "perdu", p.x, p.y, p.z); suite(s); }
  function suite(s) { const T = s.T, reste = s.attMax - s.faits.length; if (acquis(s) >= T.but) s.passe = true; phase(s, "res"); s.reste = reste; s.dernier = reste <= 0 || !s.passe && acquis(s) + reste * (T.vrille || T.or ? 2 : 1) + (T.seq ? 3 - s.sup : 0) < T.but; }
  // Le jet de sept mètres : seul face au gardien, sans élan. Il ne coûte pas une attaque de plus.
  function septMetres(s) {
    s.septFait = 1; s.sept = true; s.vol = s.tir = s.file = s.elan = s.feinte = null; s.course = 0; const a = s.A[s.por]; a.x = 0; a.z = 7; a.y = 0; a.vx = a.vz = 0; a.pose = "pret"; a.chute = null; s.A.forEach((c, i) => { if (i !== s.por) { c.x = (i % 2 ? 1 : -1) * (2 + i * 0.4); c.z = 9.9; c.vx = c.vz = 0; } }); s.D.forEach((d, i) => { d.x = (i % 2 ? 1 : -1) * (1.7 + i * 0.4); d.z = 9.4 + (i % 3) * 0.3; d.vx = d.vz = 0; d.fige = -9; });
    s.G.z = Math.max(1.2, Math.min(1.35, s.G.E.av)); s.G.x = 0; s.G.dec = 0; s.G.plonge = null; phase(s, "sept"); dire(s, "Sept mètres !", 2, { x: 0, y: BH + 0.75, z: 0 }); ev(s, "siffle", 0, 1, 7);
  }
  // Réussir de justesse vaut 1 000 x (1 + niveau / 2) ; la qualité des buts, le multiplicateur et les buts en plus font le reste, jusqu'à 3 000. Manqué : moins de 1 000.
  function score(s) {
    const T = s.T, k = 1 + s.n / 2, b = Math.max(0, s.bonus - REG.pts.base * Math.min(s.buts, T.but)) * REG.ech / T.att, v = s.passe || acquis(s) >= T.but ? 1000 + (b < 1200 ? b : 1200 + 800 * (1 - Math.exp((1200 - b) / 1100))) : Math.min(980, 780 * (T.corde ? Math.min(1, s.buts / (T.att * 0.75)) : s.buts / T.but) + 0.12 * b); return Math.round(v * k / 10) * 10;
  }
  /* --- Un pas de temps --- */
  const versP = (p, x, z, v, a, dt) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), w = Math.min(v, d * 7), wx = d > 1e-4 ? dx / d * w : 0, wz = d > 1e-4 ? dz / d * w : 0, ex = wx - p.vx, ez = wz - p.vz, n = Math.hypot(ex, ez), k = n > a * dt ? a * dt / n : 1; p.vx += ex * k; p.vz += ez * k; p.x += p.vx * dt; p.z += p.vz * dt; };
  function defendre(s, dt) {
    const T = s.T, a = s.A[s.por], tir = s.ph === "elan" || s.ph === "saut";
    // Le ballon que voit la défense a un temps de retard.
    s.bxH.push(s.b.x); const r = Math.round(T.rd / PAS * (s.course === 2 ? 1.6 : 1)); while (s.bxH.length > r + 1) s.bxH.shift(); s.bx = s.bxH[0]; if (s.ph === "vol" || s.ph === "res") { for (const d of s.D) { d.vx *= 0.92; d.vz *= 0.92; } return; }
    const fixe = 0.4 + 0.6 * borne(s.garde / REG.fixe, 0, 1), recule = T.contre ? borne(1 - s.ta / 1.6, 0, 1) * 1.8 : 0; let face = null, e = 9; if (Math.abs(s.bx) < 3.1) for (const d of s.D) if (!d.av && !d.colle) { const u = Math.abs(d.x - s.bx * 0.74) - (d === s.faceA ? 0.25 : 0); if (u < e) { e = u; face = d; } } s.faceA = face;
    const p = tir ? s.elan.p : null; let couvre = null; if (p && !aile(a)) { let m = 9; for (const d of s.D) { if (d.colle || d.z > p.z - 0.3) continue; const u = Math.abs(mel(p.x, 0, 1 - d.z / p.z) - d.x); if (u < m) { m = u; couvre = d; } } }
    for (const d of s.D) {
      if (s.t < d.fige) { d.vx = d.vz = 0; continue; } let x, z, v = T.vd;
      if (d.colle) { x = d.colle.x * 0.96; z = d.colle.z - 0.9; v = T.vd * 1.4; }
      else if (d.av) { const c = s.vol ? s.A[s.vol.vers].x : s.bx; x = d.sx + (c - d.sx) * 0.5 + (d.sx ? 0 : 0.4 * Math.sin(s.t * 1.3)); z = d.sz + (Math.abs(c) > 3 ? -0.7 : 0); v = T.vd * 1.15; }
      else { const g = Math.exp(-Math.pow((s.bx - d.sx) / 3.2, 2)); x = d.sx + (s.bx * 0.82 - d.sx) * T.tire * fixe * (0.35 + 0.65 * g); x = borne(x, -3.6, 3.6); z = zone(x) + 0.42 + recule; }
      if (face && face !== d && face.z > 7.1 && !d.av && !d.colle && Math.abs(x - face.x) < 1.15) x = face.x + (d.x > face.x ? 1.15 : -1.15);
      // En face du ballon : il ferme la voie ; au bout d'un moment il monte sur le porteur, et laisse un vide dans son dos.
      if (d === face && !tir) { const pz = depart(s, a).z, monte = s.garde > T.tm && !T.contre && arriere(a) && !s.vol ? Math.min(a.z - 1.3, 8.2) : 0; if (monte > z) { z = monte; v = Math.max(v, 2.4); } x = s.bx * 0.92 * d.z / pz; if (d.z > pz) x = s.bx * 0.92; }
      // Pendant le tir, le défenseur le plus proche de la voie vient la fermer.
      if (d === couvre) { const dz = d.av ? d.z : Math.max(zone(d.x) + 0.42, Math.min(d.z, p.z - 1.1)); x = mel(p.x, 0, 1 - dz / p.z); z = dz; v = T.vd; }
      if (tir) v *= d !== couvre ? 0.1 : T.ferme * (s.ph === "saut" ? (T.vrille ? 0.12 : 0.35) : 1) * (s.course === 2 ? 0.4 : 1);
      versP(d, x, z, v, 14, dt);
      // À l'aile, l'extérieur vient fermer l'angle.
      if (tir && aile(a) && !d.av && Math.abs(d.x - a.x) < 1.9 && d.x * a.x > 0) versP(d, a.x * 0.9, zone(a.x * 0.9) + 0.3, T.vd, 14, dt * 0.6);
    }
    for (let i = 0; i < s.D.length; i++) for (let j = i + 1; j < s.D.length; j++) { const u = s.D[i], w = s.D[j], dx = w.x - u.x, dz = w.z - u.z, l = Math.hypot(dx, dz) || 0.01; if (l < 0.7) { const k = (0.7 - l) / 2 / l; u.x -= dx * k; w.x += dx * k; } }
  }
  function garder(s, dt) {
    const g = s.G, E = g.E; if (g.plonge) return; const o = s.b, vise = s.ph === "saut" ? s.cible.x : 0; g.bal += dt * 2.3; const o2 = Math.abs(o.x) > 2.4 && o.z < 5, cz = s.sept ? 1.3 : o2 && s.ph !== "jeu" ? Math.max(1.05, Math.min(1.4, E.av)) : Math.min(E.av, g.sort ? E.av : 0.7), haut = s.ph === "saut" && s.cible.y > 1.2 && E.av > 1.4 && !s.sept, vz = haut ? 0.45 + 0.12 * s.T.niv : 2.4; g.z += borne((haut ? 0.8 : cz) - g.z, -vz * dt, vz * dt);
    const base = o.x * g.z / Math.max(2, o.z), dec = E.bal ? E.bal * Math.sin(g.bal) : borne(vise * E.lit + (g.cote || 0), -0.75, 0.75), v = E.bal ? 9 : 1.5 + s.T.vg * 0.35, but = borne(base, o2 ? -1.6 : -1.15, o2 ? 1.6 : 1.15); g.dec += borne(dec - g.dec, -v * dt, v * dt); const x = but + g.dec, vx = borne((x - g.x) / dt, -4.5, 4.5); g.vx = mel(g.vx, vx, 0.12); g.x += vx * dt;
  }
  // Le tir au buzzer : le dernier du niveau, filmé au ralenti.
  const buzzer = s => s.faits.length >= s.attMax - 1;
  function unPas(s) {
    const T = s.T; if (s.ph === "fiche" || s.fini) return; const dt = PAS * (s.ph === "saut" ? allure(s) : s.ph === "vol" && buzzer(s) ? 0.5 : 1); s.tr += PAS; s.t += dt; s.tp += dt;
    const jeu = s.ph === "jeu" || s.ph === "entree"; if (s.ph === "attente") { if (s.tp > 0.1) attaquer(s); return; }
    if (jeu && !s.geste && s.tr < REG.attend) s.duree = 0; else if (s.ph === "jeu" || s.ph === "elan" || s.ph === "saut") s.duree += dt; if (jeu) s.ta += dt; if (T.zones && jeu && s.geste && (s.zt += dt) > 3) allumer(s); if (T.fantome && s.ph !== "vol" && s.ph !== "res") s.ft = (s.ft || 0) + dt * (0.9 + 0.03 * T.niv); if (s.or && s.geste && (s.ph === "jeu" || s.ph === "elan")) s.or = Math.max(0, s.or - dt);
    // Vos joueurs : ils tiennent leur poste, avancent un peu ballon en main, le pivot cherche le trou.
    s.A.forEach((a, i) => {
      if (s.t > (a.fin || 0)) a.pose = "pret"; if (a.chute) { const u = s.t - a.chute.t; a.y = Math.max(0, a.chute.y - 4.9 * u * u); if (!a.y) { a.chute = null; a.pose_ = s.tr; } } if (s.sept || (s.ph === "elan" || s.ph === "saut" || s.ph === "vol") && i === s.por) return; let x = a.hx, z = a.hz, v = 2.6;
      if (T.contre) { z = a.hz + 2.5 * borne(1 - s.ta / 1.2, 0, 1); v = 5; } else if (i === s.por && !s.vol && jeu) { z -= aile(a) ? 0 : Math.min(0.5, s.garde * 0.7); if (!aile(a)) x *= 0.97; } else if (a.ap) { z -= aile(a) ? 0.1 : 0.55; v = 1.8; } else if (!s.vol || s.vol.vers !== i) { z += 0.12 * Math.sin(s.t * 1.1 + i * 2); x += 0.08 * Math.sin(s.t * 0.8 + i); }
      if (a.id === "pv") { if (!(a.cx !== undefined) || s.t > a.cxT) { let m = -1, bx = a.x; for (let q = -2; q <= 2; q += 0.4) { let e = 9; for (const d of s.D) if (d.z < 7.4) e = Math.min(e, Math.abs(d.x - q)); e -= 0.12 * Math.abs(q - a.x); if (e > m) { m = e; bx = q; } } a.cx = bx; a.cxT = s.t + 0.3; } x = a.cx; z = zone(x) + 0.28; v = 1.9; }
      versP(a, x, z, v, 16, dt);
    });
    // Un appel de balle : le partenaire le mieux placé démarre et lève la main ; servi à ce moment, il s'élance plus vite.
    if (jeu && T.appel) { for (const a of s.A) if (a.ap) { a.ap.t += dt; if (a.ap.t > a.ap.d) { a.ap = null; s.apT = 0.6 + alea(s) * 0.8; } } if (s.ph === "jeu" && !s.vol && !s.A.some(a => a.ap) && (s.apT -= dt) < 0) { let m = null, e = 0; s.A.forEach((a, i) => { if (i === s.por || a.id === "pv" || a.colle || risque(s, i) < T.coupe + 0.14) return; const v = trous(s, a).o + 0.3 * alea(s); if (v > e) { e = v; m = a; } }); if (m) m.ap = { t: 0, d: REG.ap }; else s.apT = 0.3; } }
    if (s.ph === "saut" || s.ph === "elan") { const a = s.A[s.por]; if (!s.sept) { const E = s.elan; if (s.ph === "elan") { const u = Math.min(1, s.tp / E.T); a.x = mel(E.x0, E.x1, u); a.z = mel(E.z0, E.z1, u); } else { E.p = aile(a) ? depart(s, { id: a.id, hx: a.hx, x: E.x0, z: E.z0 }) : E.p; const v = s.tp / justes(s)[0][0], u = Math.min(v, 1 + (v - 1) * 0.15); a.x = mel(E.x1, E.p.x - (a.hx > 3 ? -0.34 : 0.34), u); a.z = mel(E.z1, E.p.z, u); a.y = hauteur(s); } } else a.y = hauteur(s); a.vx = a.vz = 0; }
    if (s.ph !== "sept" && !s.sept) defendre(s, dt); garder(s, dt);
    if (s.ph === "saut") { const a = s.A[s.por]; s.b.x = a.x + 0.34 * (s.sept || a.x <= 2.8 ? 1 : -1); s.b.y = a.y + REG.bras; s.b.z = a.z; aimanter(s, PAS); } else if (!s.vol && !s.tir) { tenir(s); if (s.ph === "elan") aimanter(s, PAS); if (s.feinte && s.t < s.feinte) s.b.y = 2; }
    switch (s.ph) {
      case "entree": if (s.tp > (s.att ? 0.35 : 0.5)) { phase(s, "jeu"); if (s.file && s.file.passe !== undefined) { const f = s.file; s.file = null; passer(s, f.passe, s.tenu); } else if (s.tenu) partir(s, false); } break;
      case "jeu": {
        if (s.vol) {
          const v = s.vol, c = s.A[v.vers]; v.t += dt; const u = Math.min(1, v.t / v.T); s.b.x = mel(v.x0, c.x + 0.2, u); s.b.z = mel(v.z0, c.z - 0.25, u); s.b.y = mel(v.y0, 1.35, u) + 4 * v.h * u * (1 - u); s.garde = 0;
          if (u > 0.1) for (const d of s.D) { if (s.t < d.fige) continue; if (s.b.y < 2.3 && Math.hypot(d.x - s.b.x, d.z - s.b.z) < T.coupe + (c.id === "pv" && u > 0.9 ? 0.08 : 0)) { d.prend = s.t; s.vol = null; perdre(s, "Passe coupée !", "coupe"); return; } }
          if (u >= 1) { s.por = v.vers; s.vol = null; s.recu = s.t; ev(s, "recu", s.b.x, s.b.y, s.b.z, s.course); const f = s.file; s.file = null; if (f && f.passe !== undefined && f.passe !== s.por) passer(s, f.passe, s.tenu); else if (s.tenu && s.tr - s.tenuT > 0.2) partir(s, true); }
        } else { s.garde += dt; if (s.feinte && s.t >= s.feinte) { s.feinte = null; const f = s.file; s.file = null; if (f) passer(s, f.passe, s.tenu); } if (s.tenu && main(s) && s.tr - s.tenuT > 0.2) partir(s); if (s.garde > 0.9) s.course = 0; }
        if (s.ph === "jeu" && s.duree > s.limite && !s.vol) perdre(s, T.contre ? "Trop lent !" : "Jeu passif !", "siffle", null, { x: s.b.x, y: 2.8, z: s.b.z });
        break;
      }
      case "elan": if (s.tp >= s.elan.T) { const a = s.A[s.por]; phase(s, "saut"); ev(s, "saut", a.x, 0, a.z); } break;
      case "saut": if (s.tp >= dureeSaut(s) * 0.97) tirer(s); break;   // doigt gardé trop longtemps : un tir mou, en retombant
      case "sept": if (s.tenu && s.tp > 0.45) partirSept(s); else if (s.tp > 4) perdre(s, "Trop lent !", "siffle"); break;
      case "vol": { const r = s.tir; r.t += dt; const u = Math.min(r.fin, r.t / r.T), p = pos(r, u); s.b.x = p.x; s.b.y = p.y; s.b.z = p.z; if (u >= r.fin) { r.u = u; conclure(s); } break; }
      // Le doigt déjà reposé écourte l'attente.
      case "res": if (s.tp > REG.res * (s.dernier ? 1.1 : s.tenu ? 0.7 : 1)) { if (s.dernier) { s.fini = true; s.reussi = s.passe; } else attaquer(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "attente"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { septMetres, creer, pas, lancer, tour, score, passer, appuyer, lacher, viser, trous, risque, libre, ombres, coupeur, sommet, depart, justes, cherche, qualite, allure, main, aile, arriere, REG, DUR, NIVEAUX, GARDIENS, DEFENSES, VOIE, ZONES, ORDRE, voulue, fantome, FANTOME, acquis, buzzer };

  /* ================= Le dessin ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra : hauteur HC, recul ZC, place X, penchée (SI, CO) ; F, sa focale. REF, haute et fixe, sert à peindre les murs et les cartes de règles ;
  // SOL regarde le terrain à la verticale, pour en peindre la matière une fois pour toutes ; pendant le jeu, la caméra bouge à chaque image.
  const REF = { F: 712, SI: Math.sin(0.77), CO: Math.cos(0.77), HC: 16.2, ZC: 19.6, X: 0, CY: 0 }, SOL = { plan: 88 }, XS = 7, ZF = 16.4;
  let CAM = REF; const proj = (x, y, z) => { if (CAM.plan) return [(x + XS) * CAM.plan, (z + 3.2) * CAM.plan, CAM.plan]; const dz = CAM.ZC - z, dy = y - CAM.HC, k = CAM.F / Math.max(1, dz * CAM.CO - dy * CAM.SI); return [180 + (x - CAM.X) * k, CAM.CY - (dz * CAM.SI + dy * CAM.CO) * k, k]; };
  REF.CY = 236 - proj(0, 0, 0)[1]; const sous = (c, f) => { const a = CAM; CAM = c; try { return f(); } finally { CAM = a; } };
  // Un cadrage se dit en termes d'écran : si, la pente ; y0 et k0, la hauteur et l'échelle (px par mètre) de la ligne de but ; k1, l'échelle à z1 ; x, le milieu.
  function objectif(c, to) { const CO = Math.sqrt(1 - c.si * c.si), F = c.z1 * CO / (1 / c.k0 - 1 / c.k1), p0 = F / c.k0, v0 = (c.y0 - 320) / c.k0; to.F = F; to.SI = c.si; to.CO = CO; to.HC = p0 * c.si + v0 * CO; to.ZC = p0 * CO - v0 * c.si; to.X = c.x; to.CY = 320; return to; }
  const toile = (l, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(l); c.height = Math.ceil(h); return c; };
  const hasard = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tracer = (g, L) => { g.beginPath(); L.forEach((q, i) => { const p = proj(q[0], q[1], q[2]); g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.closePath(); };
  const plan = (g, L, coul) => { tracer(g, L); g.fillStyle = coul; g.fill(); };
  const deg = (g, x0, y0, x1, y1, L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
  const halo = (g, x, y, r, coul, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, "rgba(" + coul + "," + a + ")"); d.addColorStop(0.4, "rgba(" + coul + "," + a * 0.38 + ")"); d.addColorStop(1, "rgba(" + coul + ",0)"); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const mot = (g, t, x, y, px, coul, inc) => { g.save(); g.translate(x, y); if (inc) g.rotate(inc); texte(g, t, 0, 0, px, coul); g.restore(); };
  const ZM = -3.2, YM = proj(0, 0, ZM)[1];   // le mur du fond, derrière le but, et sa hauteur à l'écran
  // Les lieux. sol, zone : couleurs du terrain et de la surface de but ; ligne ; ombre : longueur portée par mètre de hauteur (x, z) ; brille : reflet
  // du sol ; lum : lumière du lieu ; grain : ce que les appuis soulèvent ; nuit : silhouettes éclairées par derrière.
  const LIEUX = {
    gymnase: { tour: ["#A9703A", "#D9A566"], sol: ["#D79A58", "#F0C489"], zone: ["#5B7FC4", "#83A6E0"], ligne: "#FFFBF2", ombre: [0.75, 0.35], brille: 0.16, lum: "255,240,195", grain: "255,240,205", teinte: "38,7,90" },
    quai: { tour: ["#1B2136", "#333C57"], sol: ["#28304A", "#46506E"], zone: ["#5A4A3A", "#80684A"], ligne: "#FFE9A0", ombre: [-0.3, 0.75], brille: 0.42, lum: "255,190,95", grain: "190,215,245", teinte: "4,4,24" },
    neige: { tour: ["#7E9AD0", "#C6D8F2"], sol: ["#9DB7E2", "#DDE9FA"], zone: ["#6F8CC9", "#A9C1EB"], ligne: "#D8402B", ombre: [0.5, 0.6], brille: 0.05, lum: "255,214,150", grain: "255,255,255", teinte: "30,40,110" },
    blanche: { tour: ["#B7CEDB", "#E2EEF3"], sol: ["#C9DDE6", "#F1F8FA"], zone: ["#8C9FDD", "#C3CEF5"], ligne: "#2C6F92", ombre: [0.08, 0.22], brille: 0.38, lum: "235,250,255", grain: "255,255,255", teinte: "30,60,110" },
    plage: { sable: 1, tour: ["#C9764F", "#F0AE74"], sol: ["#D3835A", "#F6BD85"], zone: ["#B9654F", "#DE9468"], ligne: "#FFF6DC", ombre: [0.02, 1.7], brille: 0, lum: "255,170,90", grain: "255,205,140", teinte: "80,16,70" },
    toit: { tour: ["#5C6387", "#8E93B2"], sol: ["#4E7F8E", "#7DB0B4"], zone: ["#B5655A", "#DD9079"], ligne: "#FFFBF2", ombre: [-1.25, 0.55], brille: 0.08, lum: "255,205,150", grain: "230,225,240", teinte: "35,20,80" },
    arene: { tour: ["#160A44", "#2C1874"], sol: ["#3C22A0", "#6A49D6"], zone: ["#D2602A", "#F2954F"], ligne: "#FFFFFF", ombre: [0, 0.3], brille: 0.36, lum: "255,240,200", grain: "255,236,170", teinte: "8,0,40" },
    neon: { nuit: 1, tour: ["#05031A", "#0D0834"], sol: ["#090528", "#150D48"], zone: ["#17093F", "#2A126B"], ligne: "#4CF3E0", ombre: [0, 0.3], brille: 0.45, lum: "120,90,255", grain: "120,255,235", teinte: "0,0,14" },
  };
  // Les équipes d'en face : nom, maillot, parement, short.
  const EQUIPES = [["les Réservistes", "#6FA9E0", "#FFFFFF", "#2D3F87"], ["le Magasin", "#3E9B76", "#D6F3E4", "#1D4F45"], ["la Logistique", "#E9C93D", "#5A3F12", "#3A2B5E"], ["la Garde de nuit", "#A92C6B", "#FFD6EC", "#3B1244"], ["la Stérilisation", "#DDF0F6", "#2C8FB0", "#2C6F92"], ["les Estivants", "#17A398", "#FFF1B8", "#0D5A66"], ["les Urgences", "#F4F4F8", "#D8402B", "#7C8199"], ["le Contrôle qualité", "#21174F", "#ECD567", "#0F0A2E"], ["l'Astreinte", "#7A5CF0", "#4CF3E0", "#24126B"]];
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"], CHEVEUX = ["#3A2316", "#8C5A2C", "#1E1420", "#C98B3A", "#6B3A24"];
  function badaud(g, x, y, e, h, sombre) {
    const t = TENUES[Math.floor(h() * TENUES.length)], p = PEAUX[Math.floor(h() * PEAUX.length)], coif = h();
    g.fillStyle = sombre || t; g.beginPath(); g.roundRect(x - e * 0.5, y - e * 0.1, e, e * 1.25, [e * 0.42, e * 0.42, 0, 0]); g.fill(); if (!sombre) { g.fillStyle = "rgba(20,4,70,.25)"; g.fillRect(x + e * 0.12, y, e * 0.38, e * 1.1); }
    g.fillStyle = sombre || p; g.beginPath(); g.arc(x, y - e * 0.42, e * 0.36, 0, 6.3); g.fill(); if (!sombre) { g.fillStyle = coif < 0.4 ? "#A8E3F2" : CHEVEUX[Math.floor(coif * 5)]; g.beginPath(); g.arc(x, y - e * 0.52, e * 0.38, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); }
    if (h() < 0.22) { g.strokeStyle = sombre || p; g.lineWidth = e * 0.2; g.lineCap = "round"; g.beginPath(); g.moveTo(x - e * 0.4, y + e * 0.2); g.lineTo(x - e * 0.62, y - e * 0.7); g.moveTo(x + e * 0.4, y + e * 0.2); g.lineTo(x + e * 0.62, y - e * 0.7); g.stroke(); }
  }
  // La ligne de zone et ses parallèles, en points du sol.
  const arc = (dz, xm) => { const L = [], m = xm || HW; for (let i = 0; i <= 44; i++) { const x = -m + 2 * m * i / 44; L.push([x, 0, Math.max(0, zone(x) + (dz || 0))]); } return L; };
  const ruban = (g, L, l, coul, tirets) => { for (let i = 0; i < L.length - 1; i++) { if (tirets && i % 3 === 2) continue; const a = L[i], b = L[i + 1]; plan(g, [[a[0], 0, a[2] - l], [b[0], 0, b[2] - l], [b[0] + 0.01, 0, b[2] + l], [a[0], 0, a[2] + l]], coul); } };
  function terrain(g, L, h, nom) {
    g.fillStyle = deg(g, 0, YM, 0, H, L.tour); g.fillRect(0, YM, W, H - YM);
    const y0 = proj(0, 0, 0)[1]; plan(g, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, 16], [-HW, 0, 16]], deg(g, 0, y0, 0, H, L.sol));
    // Matière du sol.
    g.save(); g.beginPath(); g.rect(0, YM, W, H - YM); g.clip();
    if (L.sable || nom === "neige") for (let i = 0; i < 1700; i++) { const y = YM + Math.pow(h(), 1.3) * (H - YM), k = 0.5 + (y - YM) / (H - YM) * 1.3; g.fillStyle = h() < 0.5 ? "rgba(" + L.teinte + ",.1)" : "rgba(255,255,255,.24)"; g.fillRect(h() * W, y, k * 1.7, k * 0.8); }
    else if (nom === "gymnase" || nom === "arene") for (let x = -9; x < 9; x += 0.42) for (let z = -3; z < 16; z += 3.2) { const d = h(), zz = z + (Math.round(x / 0.42) % 2) * 1.4; plan(g, [[x, 0, zz], [x + 0.42, 0, zz], [x + 0.42, 0, zz + 3.2], [x, 0, zz + 3.2]], d < 0.5 ? "rgba(60,20,0," + 0.09 * h() + ")" : "rgba(255,255,255," + 0.1 * h() + ")"); }
    else if (nom === "quai") { for (let i = 0; i < 1500; i++) { const y = YM + h() * (H - YM); g.fillStyle = h() < 0.6 ? "rgba(0,0,20,.18)" : "rgba(200,215,255,.13)"; g.fillRect(h() * W, y, 1.5, 1); } g.strokeStyle = "rgba(0,0,20,.35)"; g.lineWidth = 1.2; for (const [a, b, c, d] of [[-7, 9, -1, 12], [1.5, 8, 7, 13], [-6, 1, -2, 4.6]]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const p = proj(mel(a, c, i / 8) + (h() - 0.5) * 0.5, 0, mel(b, d, i / 8)); g[i ? "lineTo" : "moveTo"](p[0], p[1]); } g.stroke(); } }
    else if (nom === "blanche") { g.strokeStyle = "rgba(60,110,150,.2)"; g.lineWidth = 0.8; g.beginPath(); for (let x = -8; x <= 8; x += 2) { const a = proj(x, 0, ZM), b = proj(x, 0, 16); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } for (let z = -2; z < 16; z += 2) { const a = proj(-9, 0, z), b = proj(9, 0, z); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke(); }
    else if (nom === "neon") { g.strokeStyle = "rgba(130,80,255,.24)"; g.lineWidth = 0.8; g.beginPath(); for (let x = -8; x <= 8; x++) { const a = proj(x, 0, ZM), b = proj(x, 0, 16); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } for (let z = -3; z < 16; z++) { const a = proj(-9, 0, z), b = proj(9, 0, z); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke(); }
    else if (nom === "toit") for (let i = 0; i < 900; i++) { g.fillStyle = h() < 0.5 ? "rgba(20,20,60,.16)" : "rgba(255,255,255,.12)"; g.fillRect(h() * W, YM + h() * (H - YM), 1.6, 1); }
    // La surface de but.
    const A = arc(), zz = deg(g, 0, y0, 0, proj(0, 0, 6)[1], L.zone); tracer(g, A.concat([[HW, 0, 0], [-HW, 0, 0]])); g.globalAlpha = L.sable || nom === "neige" ? 0.55 : 0.92; g.fillStyle = zz; g.fill(); g.globalAlpha = 1;
    if (nom === "toit") { const p = proj(0, 0, 9.6), r = p[2] * 2.5; g.strokeStyle = "rgba(255,236,150,.5)"; g.lineWidth = 6; g.beginPath(); g.ellipse(p[0], p[1], r, r * 0.66, 0, 0, 6.3); g.stroke(); g.save(); g.translate(p[0], p[1]); g.scale(1, 0.66); texte(g, "H", 0, 4, 120, "rgba(255,236,150,.4)"); g.restore(); }
    // Les lignes : zone, neuf mètres en tirets, sept mètres, quatre mètres, but et touches.
    if (L.nuit) { g.shadowColor = L.ligne; g.shadowBlur = 14; } const l = L.sable ? 0.07 : 0.05;
    ruban(g, A, l, L.ligne); g.globalAlpha = 0.85; ruban(g, arc(3, HW), l, L.ligne, 1); g.globalAlpha = 1; const lg = (a, b, c, d) => plan(g, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], L.ligne); lg(-0.5, 0.5, 7 - l, 7 + l); lg(-0.12, 0.12, 4 - l, 4 + l); lg(-HW, HW, -l, l); lg(-HW - l, -HW + l, 0, 16); lg(HW - l, HW + l, 0, 16); g.shadowBlur = 0;
    // Usure devant la zone.
    g.strokeStyle = "rgba(" + L.teinte + ",.09)"; g.lineCap = "round"; for (let i = 0; i < 40; i++) { const x = (h() - 0.5) * 8, p = proj(x, 0, zone(x) + 0.2 + h() * 3.4), a = (h() - 0.5) * 0.8, r = 4 + h() * 9; g.lineWidth = 1 + h() * 2; g.beginPath(); g.moveTo(p[0] - Math.cos(a) * r, p[1] - Math.sin(a) * r * 0.6); g.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.6); g.stroke(); }
    g.restore();
  }
  // La matière du terrain, vue à la verticale : peinte une fois, puis couchée en perspective à chaque image, bande par bande. Les lignes sont tracées en direct.
  function matiere(g, L, h, nom) {
    const R0 = SOL.plan, wt = 2 * XS * R0, ht = (ZF + 3.2) * R0, X = x => (x + XS) * R0, Z = z => (z + 3.2) * R0, rond = (x, z, r, c, k) => { g.fillStyle = c; g.beginPath(); g.ellipse(X(x), Z(z), r * R0, r * R0 * (k || 1), 0, 0, 6.3); g.fill(); };
    g.fillStyle = deg(g, 0, 0, 0, ht, L.tour); g.fillRect(0, 0, wt, ht); g.fillStyle = deg(g, 0, Z(0), 0, Z(13), L.sol); g.fillRect(X(-HW), Z(0), 2 * HW * R0, ht);
    if (L.sable || nom === "neige") for (let i = 0; i < 5200; i++) { const k = 1 + h() * 3; g.fillStyle = h() < 0.5 ? "rgba(" + L.teinte + ",.1)" : "rgba(255,255,255,.26)"; g.fillRect(h() * wt, h() * ht, k * 1.6, k * 0.8); }
    else if (nom === "gymnase" || nom === "arene") for (let i = 0; i < 2 * XS / 0.36; i++) for (let z = -3.2; z < ZF; z += 2.6) { const x = -XS + i * 0.36, zz = z + (i % 3) * 0.86, d = h(); g.fillStyle = d < 0.5 ? "rgba(60,20,0," + 0.11 * h() + ")" : "rgba(255,255,255," + 0.12 * h() + ")"; g.fillRect(X(x), Z(zz), 0.36 * R0, 2.6 * R0); g.fillStyle = "rgba(50,15,0,.12)"; g.fillRect(X(x), Z(zz), 1, 2.6 * R0); g.fillRect(X(x), Z(zz), 0.36 * R0, 1.4); }
    else if (nom === "quai") { for (let i = 0; i < 4200; i++) { g.fillStyle = h() < 0.6 ? "rgba(0,0,20,.2)" : "rgba(200,215,255,.14)"; g.fillRect(h() * wt, h() * ht, 2, 2); } g.strokeStyle = "rgba(0,0,20,.4)"; g.lineWidth = 2.4; for (const [a, b, c, d] of [[-6, 9, -1, 12], [1.5, 8, 6, 13], [-5, 1, -2, 4.6]]) { g.beginPath(); for (let i = 0; i <= 8; i++) g[i ? "lineTo" : "moveTo"](X(mel(a, c, i / 8) + (h() - 0.5) * 0.4), Z(mel(b, d, i / 8))); g.stroke(); } }
    else if (nom === "blanche" || nom === "neon") { const pasX = nom === "neon" ? 1 : 1.6; g.strokeStyle = nom === "neon" ? "rgba(130,80,255,.34)" : "rgba(60,110,150,.24)"; g.lineWidth = 2; g.beginPath(); for (let x = -XS; x <= XS; x += pasX) { g.moveTo(X(x), 0); g.lineTo(X(x), ht); } for (let z = -3.2; z < ZF; z += pasX) { g.moveTo(0, Z(z)); g.lineTo(wt, Z(z)); } g.stroke(); }
    else if (nom === "toit") for (let i = 0; i < 3200; i++) { g.fillStyle = h() < 0.5 ? "rgba(20,20,60,.16)" : "rgba(255,255,255,.12)"; g.fillRect(h() * wt, h() * ht, 2.4, 1.8); }
    // La surface de but.
    g.beginPath(); for (const [x, , z] of arc()) g.lineTo(X(x), Z(z)); g.lineTo(X(HW), Z(0)); g.lineTo(X(-HW), Z(0)); g.closePath(); g.globalAlpha = L.sable || nom === "neige" ? 0.55 : 0.92; g.fillStyle = deg(g, 0, Z(0), 0, Z(6), L.zone); g.fill(); g.globalAlpha = 1;
    if (nom === "toit") { g.strokeStyle = "rgba(255,236,150,.5)"; g.lineWidth = 12; g.beginPath(); g.arc(X(0), Z(9.7), 2.1 * R0, 0, 6.3); g.stroke(); texte(g, "H", X(0), Z(9.75), 190, "rgba(255,236,150,.4)"); }
    // Usure devant la zone, puis ce que la lumière du lieu pose au sol.
    g.strokeStyle = "rgba(" + L.teinte + ",.1)"; g.lineCap = "round"; for (let i = 0; i < 46; i++) { const x = (h() - 0.5) * 7, z = zone(x) + 0.2 + h() * 3.4, a = (h() - 0.5) * 0.8, r = 8 + h() * 20; g.lineWidth = 2 + h() * 5; g.beginPath(); g.moveTo(X(x) - Math.cos(a) * r, Z(z) - Math.sin(a) * r); g.lineTo(X(x) + Math.cos(a) * r, Z(z) + Math.sin(a) * r); g.stroke(); }
    const poly = (Q, c) => { g.beginPath(); for (const [x, z] of Q) g.lineTo(X(x), Z(z)); g.closePath(); g.fillStyle = c; g.fill(); }; g.save(); g.globalCompositeOperation = "lighter";
    if (nom === "gymnase") for (let i = 0; i < 4; i++) { const x = -4.6 + i * 2.5; poly([[x, 1.2], [x + 1.5, 1.2], [x + 4, 9.6], [x + 2, 9.6]], deg(g, 0, Z(1.2), 0, Z(9.6), ["rgba(255,236,180,.3)", "rgba(255,236,180,.16)", "rgba(255,236,180,0)"])); }
    if (nom === "quai") for (const [x, c, a] of [[-3, "255,170,70", 0.4], [0.2, "255,190,90", 0.5], [3.2, "255,170,70", 0.4]]) for (let k = 0; k < 4; k++) { const l = 0.16 + k * 0.16; g.globalAlpha = 0.4; g.beginPath(); for (let z = -3.2; z < 9; z += 0.12) g.lineTo(X(x - l + 0.07 * Math.sin(z * 9 + k)), Z(z)); for (let z = 9; z > -3.2; z -= 0.12) g.lineTo(X(x + l + 0.07 * Math.sin(z * 8 + k * 2)), Z(z)); g.fillStyle = deg(g, 0, 0, 0, Z(9), ["rgba(" + c + "," + a + ")", "rgba(" + c + "," + a * 0.4 + ")", "rgba(" + c + ",0)"]); g.fill(); }
    g.globalAlpha = 1; if (nom === "blanche") for (let i = 0; i < 5; i++) { const x = -4.4 + i * 2.2; poly([[x - 0.3, -2], [x + 0.3, -2], [x + 0.42, 12], [x - 0.42, 12]], deg(g, 0, 0, 0, Z(12), ["rgba(255,255,255,.4)", "rgba(255,255,255,.14)", "rgba(255,255,255,0)"])); }
    if (nom === "plage") poly([[-0.8, -3.2], [0.8, -3.2], [3.4, 10], [-3.4, 10]], deg(g, 0, 0, 0, Z(10), ["rgba(255,180,90,.5)", "rgba(255,140,70,.14)", "rgba(255,120,60,0)"])); if (nom === "toit") poly([[7, -3.2], [7, 9], [-5, 15], [0, -3.2]], deg(g, wt, 0, 0, ht * 0.8, ["rgba(255,200,130,.4)", "rgba(255,170,120,.12)", "rgba(255,160,120,0)"]));
    if (nom === "neige") halo(g, X(0), Z(2), 5 * R0, "255,205,130", 0.22); if (nom === "arene") for (const [x, r, a] of [[0, 5, 0.26], [-3.4, 3, 0.13], [3.4, 3, 0.13]]) halo(g, X(x), Z(6.6), r * R0, "255,236,205", a); if (nom === "neon") for (const [x, c] of [[-3.4, "255,60,170"], [0, "90,80,255"], [3.4, "60,235,220"]]) halo(g, X(x), Z(6), 4.4 * R0, c, 0.24);
    g.restore(); if (nom === "quai") for (const [x, z, r] of [[-3.2, 8.6, 0.9], [3, 10.9, 1.1], [-1.2, 11.8, 1], [3.6, 3, 0.6]]) { rond(x, z, r, "rgba(12,16,44,.42)", 0.7); g.strokeStyle = "rgba(190,205,255,.34)"; g.lineWidth = 2; g.stroke(); }
    if (nom === "plage") for (let i = 0; i < 170; i++) { const x = (h() - 0.5) * 9, z = 0.5 + h() * 13, r = 0.07 + h() * 0.09; rond(x, z, r, "rgba(90,25,60,.17)", 0.7); rond(x, z - r * 0.5, r, "rgba(255,225,170,.25)", 0.35); } if (nom === "neige") for (let i = 0; i < 90; i++) rond((h() - 0.5) * 9, 1 + h() * 12, 0.09, "rgba(60,85,160,.18)", 0.6);
  }
  // Un mur du fond, plan z = ZM, entre deux hauteurs ; X et Y en mètres.
  const mX = x => proj(x, 0, ZM)[0], mY = y => proj(0, y, ZM)[1], pan = (g, x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(mX(x0), mY(y1), mX(x1) - mX(x0), mY(y0) - mY(y1)); };
  const rangs = (g, h, n, y0, pas, e, sombre, x0, x1) => { for (let r = n - 1; r >= 0; r--) { const y = y0 - r * pas, ee = e * (1 - r * 0.045); g.fillStyle = sombre ? "rgba(8,2,40,.55)" : "rgba(38,7,109,.2)"; g.fillRect(x0 || 0, y + ee * 0.9, (x1 || W) - (x0 || 0), 2); for (let x = (x0 || 0) + (r % 2) * ee * 0.7; x < (x1 || W) + ee; x += ee * 1.42) if (h() < 0.94) badaud(g, x + (h() - 0.5) * 2, y, ee, h, sombre && sombre(h, r)); } };
  const panneaux = (g, L, fond, coul, bord) => { const y1 = mY(1), y0 = mY(0), l = W / L.length; g.fillStyle = fond; g.fillRect(0, y1, W, y0 - y1); if (bord) { g.fillStyle = bord; g.fillRect(0, y1 - 1.6, W, 1.8); g.fillRect(0, y0 - 1.4, W, 1.4); } L.forEach((t, i) => { if (i % 2) { g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(i * l, y1, l, y0 - y1); } let px = 11.5; g.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const m = g.measureText(t).width; if (m > l - 10) px *= (l - 10) / m; texte(g, t, (i + 0.5) * l, (y0 + y1) / 2 + 0.5, px, Array.isArray(coul) ? coul[i % coul.length] : coul); }); };
  const DECORS = {
    // Le gymnase au matin : verrières plein soleil, espaliers, banc des remplaçants, rais de lumière sur le parquet.
    gymnase(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#6F4BA5", "#B48CC6", "#EBCBB6"]); g.fillRect(0, 0, W, YM + 1); g.fillStyle = "#54307F"; for (let i = 0; i < 6; i++) { g.save(); g.translate(30 + i * 60, 46); g.fillRect(-3, 0, 6, 26); g.restore(); } g.fillRect(0, 66, W, 5);
      for (let i = 0; i < 4; i++) { const x = 12 + i * 86, y = 76, l = 74, ht = 56; g.fillStyle = "#4A2A73"; g.fillRect(x - 2, y - 2, l + 4, ht + 4); g.fillStyle = deg(g, 0, y, 0, y + ht, ["#A9DCFF", "#FFF8DD"]); g.fillRect(x, y, l, ht); g.fillStyle = "rgba(86,150,92,.7)"; for (let j = 0; j < 7; j++) { g.beginPath(); g.arc(x + 5 + j * 11, y + ht, 6 + h() * 7, Math.PI, 0); g.fill(); } g.strokeStyle = "#4A2A73"; g.lineWidth = 2; g.beginPath(); for (let j = 1; j < 4; j++) { g.moveTo(x + l * j / 4, y); g.lineTo(x + l * j / 4, y + ht); } g.moveTo(x, y + ht * 0.45); g.lineTo(x + l, y + ht * 0.45); g.stroke(); halo(g, x + l / 2, y + ht / 2, 62, "255,248,215", 0.55); }
      for (const x0 of [0, 306]) { g.fillStyle = "rgba(100,50,22,.55)"; g.fillRect(x0, 138, 54, YM - 138); g.strokeStyle = "#D9A05A"; g.lineWidth = 2; g.beginPath(); for (let y = 142; y < YM - 2; y += 5.4) { g.moveTo(x0 + 2, y); g.lineTo(x0 + 52, y); } g.stroke(); g.strokeStyle = "#7A4319"; g.lineWidth = 3; g.beginPath(); for (const a of [2, 27, 52]) { g.moveTo(x0 + a, 138); g.lineTo(x0 + a, YM); } g.stroke(); }
      g.fillStyle = "#B2683A"; g.fillRect(60, 154, 240, 3); for (let i = 0; i < 14; i++) badaud(F2, 72 + i * 16.6, 164 + (i % 2), 12, h); g.fillStyle = "#8A5426"; g.fillRect(58, 177, 244, 5); g.fillStyle = "#5E3414"; for (const x of [70, 176, 284]) g.fillRect(x, 182, 5, YM - 182);
      g.fillStyle = N; g.beginPath(); g.roundRect(122, 138, 116, 15, 4); g.fill(); texte(g, "PHARMACOTECHNIE", 180, 146, 9.6, Y);
      g._apres = () => { for (let i = 0; i < 4; i++) { const x = -5.6 + i * 3.1; plan(g, [[x, 0, 1.2], [x + 2, 0, 1.2], [x + 5, 0, 9.4], [x + 2.4, 0, 9.4]], deg(g, 0, proj(0, 0, 1)[1], 0, proj(0, 0, 9.4)[1], ["rgba(255,246,205,.34)", "rgba(255,246,205,.2)", "rgba(255,246,205,0)"])); } };
    },
    // Le quai de livraison, la nuit, sous la pluie : portes à quai, camion, lampes au sodium, bitume qui miroite.
    quai(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#0A0D22", "#1A2140", "#2B3355"]); g.fillRect(0, 0, W, YM + 1); g.fillStyle = "#141935"; g.fillRect(0, 74, W, YM - 74); g.strokeStyle = "rgba(140,160,220,.14)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x < W; x += 9) { g.moveTo(x, 74); g.lineTo(x, YM); } g.stroke(); g.fillStyle = "#2B335A"; g.fillRect(0, 70, W, 6);
      for (let i = 0; i < 3; i++) { const x = 14 + i * 118, ouvert = i === 1; g.fillStyle = "#0B0E22"; g.fillRect(x - 5, 100, 106, YM - 100); if (ouvert) { g.fillStyle = deg(g, 0, 104, 0, YM, ["#FFE3A0", "#D8963E"]); g.fillRect(x, 105, 96, YM - 105); g.fillStyle = "#8C5222"; for (const [a, b, c, d] of [[4, 164, 22, 20], [28, 156, 18, 28], [70, 160, 24, 24], [72, 144, 18, 16], [6, 150, 16, 14]]) { g.fillRect(x + a, b, c, d); g.fillStyle = h() < 0.5 ? "#C98B4A" : "#A8662C"; } halo(g, x + 48, 140, 90, "255,200,110", 0.5); } else { g.fillStyle = deg(g, 0, 105, 0, YM, ["#56608A", "#363E63"]); g.fillRect(x, 105, 96, YM - 105); g.strokeStyle = "rgba(0,0,20,.4)"; g.beginPath(); for (let y = 110; y < YM; y += 6) { g.moveTo(x, y); g.lineTo(x + 96, y); } g.stroke(); } texte(g, "QUAI " + (i + 1), x + 48, 90, 11, "#FFE9A0");
        for (let j = 0; j < 8; j++) { g.fillStyle = j % 2 ? "#141414" : "#ECC230"; g.fillRect(x - 5, YM - 6 - j * 6, 5, 6); g.fillRect(x + 96, YM - 6 - j * 6, 5, 6); } }
      // Le camion à quai, à droite.
      g.save(); g.translate(0, -12); g.fillStyle = "#E7EAF5"; g.fillRect(262, 112, 98, 62); g.fillStyle = "rgba(30,40,90,.35)"; g.fillRect(262, 150, 98, 24); g.fillStyle = O; g.fillRect(262, 128, 98, 8); texte(g, "LIVRAISON", 314, 142, 9.5, N); g.fillStyle = "#1B1F33"; g.fillRect(262, 174, 98, 8); for (const x of [282, 344]) { g.beginPath(); g.arc(x, 184, 10, 0, 6.3); g.fill(); } g.fillStyle = "#FF4B3A"; g.fillRect(266, 166, 9, 5); g.restore();
      for (let i = 0; i < 5; i++) badaud(F2, 30 + i * 17, 172, 12, h);
      for (const x of [66, 184, 302]) { g.strokeStyle = "#3B4570"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 58); g.stroke(); g.fillStyle = "#FFE9B8"; g.beginPath(); g.ellipse(x, 60, 10, 4, 0, 0, 6.3); g.fill(); halo(g, x, 62, 70, "255,180,80", 0.75); }
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; for (const [x, c, a] of [[66, "255,170,70", 0.3], [184, "255,190,90", 0.42], [302, "255,170,70", 0.3], [270, "255,70,50", 0.16]]) { g.fillStyle = deg(g, 0, YM, 0, 560, ["rgba(" + c + "," + a + ")", "rgba(" + c + "," + a * 0.4 + ")", "rgba(" + c + ",0)"]); for (let k = 0; k < 4; k++) { const l = 7 + k * 7; g.beginPath(); for (let y = YM; y < 560; y += 7) g.lineTo(x - l + 2.4 * Math.sin(y * 0.16 + k) + (h() - 0.5) * 2 - (y - YM) * 0.02, y); for (let y = 560; y > YM; y -= 7) g.lineTo(x + l + 2.4 * Math.sin(y * 0.14 + k * 2) + (h() - 0.5) * 2 + (y - YM) * 0.02, y); g.globalAlpha = 0.42; g.fill(); } g.globalAlpha = 1; } g.restore(); for (const [x, z, r] of [[-4.2, 8.6, 1.1], [3.9, 10.9, 1.4], [-1.4, 12.2, 1.2], [4.6, 3, 0.8]]) { const p = proj(x, 0, z), k = p[2] * r; g.fillStyle = "rgba(12,16,44,.42)"; g.beginPath(); g.ellipse(p[0], p[1], k, k * 0.42, 0, 0, 6.3); g.fill(); g.strokeStyle = "rgba(190,205,255,.3)"; g.lineWidth = 1; g.stroke(); } };
    },
    // La cour sous la neige, à l'heure bleue : sapins, hôpital aux fenêtres allumées, guirlandes.
    neige(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#152A78", "#3F62BF", "#A9BFF0", "#F3C9C6"]); g.fillRect(0, 0, W, YM + 1); g.fillStyle = "#FFFFFF"; for (let i = 0; i < 40; i++) { g.globalAlpha = h() * 0.8; g.fillRect(h() * W, 48 + h() * 40, 1.2, 1.2); } g.globalAlpha = 1;
      g.fillStyle = "#3A4F9C"; g.beginPath(); g.moveTo(0, 140); for (let x = 0; x <= W; x += 30) g.lineTo(x, 118 + 14 * Math.sin(x * 0.03) + h() * 8); g.lineTo(W, YM); g.lineTo(0, YM); g.fill();
      g.fillStyle = "#2A3A80"; g.fillRect(104, 84, 152, YM - 84); g.fillStyle = "#24316E"; g.fillRect(64, 112, 40, YM - 112); g.fillRect(256, 104, 46, YM - 104); g.fillStyle = "#EFF5FF"; g.fillRect(101, 80, 158, 5); g.fillRect(61, 108, 44, 5); g.fillRect(255, 100, 50, 5);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { g.fillStyle = h() < 0.7 ? "#FFD98A" : "#4A5CA8"; g.fillRect(112 + i * 16, 92 + j * 17, 9, 10); } for (let j = 0; j < 4; j++) for (const x of [70, 86, 264, 282]) { g.fillStyle = h() < 0.6 ? "#FFD98A" : "#41539E"; g.fillRect(x, 120 + j * 16, 9, 9); } g.fillStyle = "#FFFFFF"; g.fillRect(174, 66, 12, 14); g.fillStyle = R; g.fillRect(178, 67.5, 4, 11); g.fillRect(174.8, 71, 10.4, 4); halo(g, 180, 130, 110, "255,214,140", 0.35);
      const sapin = (x, y, e) => { for (let i = 0; i < 4; i++) { const w = e * (0.9 - i * 0.18), y1 = y - i * e * 0.42; g.fillStyle = i % 2 ? "#1F5A56" : "#174A4C"; g.beginPath(); g.moveTo(x - w * 0.5, y1); g.lineTo(x, y1 - e * 0.75); g.lineTo(x + w * 0.5, y1); g.closePath(); g.fill(); g.fillStyle = "#F4F9FF"; g.beginPath(); g.moveTo(x - w * 0.26, y1 - e * 0.36); g.lineTo(x, y1 - e * 0.75); g.lineTo(x + w * 0.24, y1 - e * 0.39); g.quadraticCurveTo(x + w * 0.06, y1 - e * 0.28, x, y1 - e * 0.38); g.closePath(); g.fill(); } };
      for (const [x, y, e] of [[18, 192, 50], [52, 190, 34], [330, 192, 54], [298, 190, 32]]) sapin(x, y, e);
      for (let i = 0; i < 9; i++) badaud(F2, 104 + i * 19, 172, 12, h); g.fillStyle = deg(g, 0, 176, 0, YM + 8, ["#FFFFFF", "#BCD0F2"]); g.beginPath(); g.moveTo(0, YM + 6); g.lineTo(0, 186); for (let x = 0; x <= W; x += 24) g.quadraticCurveTo(x + 12, 178 + h() * 6, x + 24, 184 + h() * 4); g.lineTo(W, YM + 6); g.fill();
      // Le bonhomme de neige en charlotte.
      g.fillStyle = "#FFFFFF"; for (const [y, r] of [[186, 11], [170, 8]]) { g.beginPath(); g.arc(78, y, r, 0, 6.3); g.fill(); } g.fillStyle = "#A8E3F2"; g.beginPath(); g.arc(78, 166, 8, Math.PI, 0); g.fill(); g.fillStyle = N; g.fillRect(75, 168, 1.8, 2); g.fillRect(80, 168, 1.8, 2); g.fillStyle = O; g.beginPath(); g.moveTo(78, 171); g.lineTo(86, 173); g.lineTo(78, 174); g.fill();
      g.strokeStyle = "rgba(20,20,70,.7)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-4, 62); g.quadraticCurveTo(90, 104, 180, 66); g.quadraticCurveTo(270, 104, 364, 62); g.stroke();
      g._apres = () => { for (let i = 0; i < 60; i++) { const x = (h() - 0.5) * 9, p = proj(x, 0, 1 + h() * 12); g.fillStyle = "rgba(60,85,160,.16)"; g.beginPath(); g.ellipse(p[0], p[1], 5, 2.4, h() * 3, 0, 6.3); g.fill(); } g.save(); g.globalCompositeOperation = "lighter"; halo(g, 180, 250, 210, "255,205,130", 0.2); g.restore(); };
    },
    // La salle blanche : hottes derrière la vitre, plafond filtrant, sol en résine qui brille.
    blanche(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#DDEBF2", "#F3FAFC", "#C7DCE6"]); g.fillRect(0, 0, W, YM + 1); for (let i = 0; i < 5; i++) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.moveTo(14 + i * 72, 48); g.lineTo(60 + i * 72, 48); g.lineTo(62 + i * 66 + 6, 66); g.lineTo(30 + i * 66, 66); g.fill(); g.strokeStyle = "rgba(80,130,160,.4)"; g.lineWidth = 1; g.stroke(); }
      g.fillStyle = "#8FB3C4"; g.fillRect(0, 68, W, 3); g.save(); g.translate(0, -7); g.fillStyle = deg(g, 0, 80, 0, 176, ["#5E93AD", "#A5CBDA"]); g.fillRect(14, 80, 332, 96);
      for (let i = 0; i < 3; i++) { const x = 26 + i * 108; g.fillStyle = "#F7FBFD"; g.beginPath(); g.roundRect(x, 92, 92, 74, 5); g.fill(); g.fillStyle = deg(g, 0, 104, 0, 142, ["#FFF7D8", "#BFE3EF"]); g.fillRect(x + 7, 106, 78, 36); g.fillStyle = "#7E9FB0"; for (const dx of [26, 64]) { g.beginPath(); g.ellipse(x + dx, 135, 8, 6, 0, 0, 6.3); g.fill(); } g.fillStyle = G; g.fillRect(x + 8, 96, 16, 5); g.fillStyle = O; g.fillRect(x + 28, 96, 6, 5); for (let j = 0; j < 4; j++) { g.fillStyle = [O, P, B, Y][j]; g.fillRect(x + 34 + j * 8, 122, 5, 9); } }
      for (let i = 0; i < 7; i++) { const x = 44 + i * 46, y = 146; F2.fillStyle = "#B9DCEC"; F2.beginPath(); F2.roundRect(x - 8, y - 2, 16, 24, [8, 8, 0, 0]); F2.fill(); F2.fillStyle = "rgba(60,110,150,.22)"; F2.fillRect(x + 2, y, 6, 20); F2.beginPath(); F2.fillStyle = "#D3EAF4"; F2.arc(x, y - 7, 7, 0, 6.3); F2.fill(); F2.strokeStyle = "#3F7E9C"; F2.lineWidth = 1.2; F2.stroke(); F2.beginPath(); F2.roundRect(x - 8, y - 1, 16, 24, [8, 8, 0, 0]); F2.stroke(); F2.fillStyle = PEAUX[i % 4]; F2.fillRect(x - 5, y - 10, 10, 4); F2.fillStyle = N; F2.fillRect(x - 3, y - 9, 2, 2); F2.fillRect(x + 2, y - 9, 2, 2); }
      g.strokeStyle = "#FFFFFF"; g.lineWidth = 4; g.strokeRect(14, 80, 332, 96); g.beginPath(); for (const x of [124, 236]) { g.moveTo(x, 80); g.lineTo(x, 176); } g.stroke(); g.fillStyle = "rgba(255,255,255,.3)"; for (const x of [30, 140, 250]) { g.beginPath(); g.moveTo(x + 30, 82); g.lineTo(x + 52, 82); g.lineTo(x + 16, 174); g.lineTo(x - 6, 174); g.fill(); }
      g.restore(); g.fillStyle = "#2C8FB0"; g.fillRect(0, 170, W, YM - 170); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, 170, W, 1.5); texte(g, "ZONE À ATMOSPHÈRE CONTRÔLÉE   ·   CLASSE C   ·   LOT LIBÉRÉ", 180, (170 + YM) / 2 + 1, 9.4, "#FFFFFF"); g.fillStyle = "#1D3A4A"; g.beginPath(); g.roundRect(154, 58, 52, 14, 4); g.fill(); texte(g, "+15 Pa", 180, 65.5, 9, "#5CF0A0");
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 5; i++) { const x = -5.6 + i * 2.8; plan(g, [[x - 0.4, 0, 0], [x + 0.4, 0, 0], [x + 0.55, 0, 13], [x - 0.55, 0, 13]], deg(g, 0, 240, 0, 560, ["rgba(255,255,255,.4)", "rgba(255,255,255,.12)", "rgba(255,255,255,0)"])); } g.restore(); };
    },
    // La plage au couchant : soleil droit derrière le but, mer en feu, palmiers à contre-jour, ombres qui viennent vers vous.
    plage(g, h, F2) {
      const hz = 146; g.fillStyle = deg(g, 0, 44, 0, hz, ["#3B1F6E", "#A03A78", "#F0705A", "#FFB45C", "#FFE39A"]); g.fillRect(0, 0, W, hz + 1); halo(g, 180, hz - 12, 190, "255,220,120", 0.8); g.fillStyle = "#FFF6D0"; g.beginPath(); g.arc(180, hz - 8, 29, 0, 6.3); g.fill();
      for (const [x, y, l] of [[60, 74, 70], [280, 66, 86], [130, 100, 54], [330, 104, 50], [20, 116, 40]]) { g.fillStyle = "rgba(255,190,150,.5)"; g.beginPath(); g.ellipse(x, y, l * 0.6, 3.4, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(120,40,100,.35)"; g.beginPath(); g.ellipse(x + 6, y + 3, l * 0.5, 2.4, 0, 0, 6.3); g.fill(); }
      g.fillStyle = deg(g, 0, hz, 0, YM, ["#F98B4E", "#A33C6B", "#5E2A72"]); g.fillRect(0, hz, W, YM - hz + 1); g.fillStyle = "rgba(70,20,80,.8)"; g.beginPath(); g.moveTo(0, hz + 1); g.quadraticCurveTo(30, hz - 16, 74, hz + 1); g.fill(); g.beginPath(); g.moveTo(292, hz + 1); g.quadraticCurveTo(332, hz - 22, 366, hz + 1); g.fill();
      const palmier = (x, y, ht, d) => { g.strokeStyle = "#2E0F3E"; g.lineCap = "round"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * 4, y - ht * 0.5, x + d * 20, y - ht); g.stroke(); for (let i = 0; i < 8; i++) { const a = -2.9 + i * 0.4, X = x + d * 20, Y1 = y - ht; g.lineWidth = 3; g.beginPath(); g.moveTo(X, Y1); g.quadraticCurveTo(X + Math.cos(a) * 24, Y1 + Math.sin(a) * 22 - 4, X + Math.cos(a) * 40, Y1 + Math.sin(a) * 18 + 16); g.stroke(); } }; palmier(16, YM + 4, 122, 1); palmier(346, YM + 4, 106, -1);
      for (let i = 0; i < 13; i++) badaud(F2, 66 + i * 19, 178 + (i % 2) * 2, 12, h, "#3A1448"); g.fillStyle = "#FFE9B0"; g.fillRect(0, YM - 5, W, 1.6); g.fillStyle = "rgba(255,230,180,.5)"; g.fillRect(0, YM - 2, W, 2.4);
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 0, YM, 0, 520, ["rgba(255,180,90,.5)", "rgba(255,140,70,.14)", "rgba(255,120,60,0)"]); g.beginPath(); g.moveTo(150, YM); g.lineTo(210, YM); g.lineTo(330, 520); g.lineTo(30, 520); g.fill(); g.restore(); for (let i = 0; i < 170; i++) { const p = proj((h() - 0.5) * 11, 0, 0.5 + h() * 13), r = p[2] * (0.07 + h() * 0.09); g.fillStyle = "rgba(90,25,60,.17)"; g.beginPath(); g.ellipse(p[0], p[1], r, r * 0.55, h(), 0, 6.3); g.fill(); g.fillStyle = "rgba(255,225,170,.25)"; g.beginPath(); g.ellipse(p[0], p[1] - r * 0.5, r, r * 0.25, 0, 0, 6.3); g.fill(); } };
    },
    // Le toit de l'hôpital à l'aube : mer de nuages, ville, hélicoptère posé, garde-corps.
    toit(g, h, F2) {
      g.fillStyle = deg(g, 0, 44, 0, YM, ["#4A5BB4", "#A08AC8", "#F2A9A0", "#FFD9A6"]); g.fillRect(0, 0, W, YM + 1); halo(g, 322, 134, 150, "255,225,150", 0.95); g.fillStyle = "#FFF8DC"; g.beginPath(); g.arc(322, 134, 15, 0, 6.3); g.fill();
      for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,240,235,.4)"; g.beginPath(); g.ellipse(h() * W, 66 + h() * 44, 26 + h() * 36, 2.5 + h() * 3, 0, 0, 6.3); g.fill(); }
      for (const [y, c, m] of [[138, "#9A86BE", 26], [152, "#6E68A6", 34], [166, "#4B4E88", 40]]) { let x = -6; while (x < W) { const l = 12 + h() * 24, ht = 6 + h() * m; g.fillStyle = c; g.fillRect(x, y - ht, l, YM - y + ht); g.fillStyle = "rgba(255,220,150,.75)"; for (let k = 0; k < l * ht / 90; k++) g.fillRect(x + 2 + h() * (l - 5), y - ht + 3 + h() * ht, 1.8, 2.2); x += l + 1 + h() * 5; } } g.fillStyle = deg(g, 0, 150, 0, YM, ["rgba(255,230,215,0)", "rgba(255,226,210,.75)"]); g.fillRect(0, 150, W, YM - 150);
      // L'hélicoptère.
      g.save(); g.translate(76, 168); g.fillStyle = "#F4F4F8"; g.beginPath(); g.ellipse(0, 0, 27, 13, 0, 0, 6.3); g.fill(); g.fillRect(18, -5, 46, 5); g.fillStyle = R; g.fillRect(-20, 2, 74, 3.4); g.fillRect(58, -14, 6, 14); g.fillStyle = "#46608F"; g.beginPath(); g.ellipse(-13, -3, 12, 8, 0, 1.4, 4.9); g.fill(); g.strokeStyle = "#33375E"; g.lineWidth = 2; g.beginPath(); g.moveTo(-46, -17); g.lineTo(48, -17); g.moveTo(0, -17); g.lineTo(0, -12); g.moveTo(-22, 18); g.lineTo(24, 18); g.moveTo(-10, 11); g.lineTo(-13, 18); g.moveTo(10, 11); g.lineTo(13, 18); g.stroke(); g.restore();
      for (let i = 0; i < 8; i++) badaud(F2, 160 + i * 18, 172, 12, h); g.strokeStyle = "#E7E4F2"; g.lineWidth = 2; g.beginPath(); for (const y of [172, 182]) { g.moveTo(0, y); g.lineTo(W, y); } for (let x = 6; x < W; x += 24) { g.moveTo(x, 170); g.lineTo(x, YM); } g.stroke(); g.fillStyle = "#3F4370"; g.fillRect(0, YM - 5, W, 6); g.strokeStyle = "#3F4370"; g.lineWidth = 2; g.beginPath(); g.moveTo(248, 172); g.lineTo(248, 82); g.moveTo(236, 98); g.lineTo(260, 98); g.moveTo(240, 110); g.lineTo(256, 110); g.stroke();
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = deg(g, 360, 190, 60, 560, ["rgba(255,200,130,.42)", "rgba(255,170,120,.12)", "rgba(255,160,120,0)"]); g.fillRect(0, YM, W, H - YM); g.restore(); };
    },
    // L'aréna : gradins combles, poursuites, bandeau lumineux, écran géant.
    arene(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#05021A", "#160A44", "#241062"]); g.fillRect(0, 0, W, YM + 1); rangs(F2, h, 7, 172, 14.5, 12.5); F2.fillStyle = deg(F2, 0, 56, 0, 190, ["rgba(5,2,26,.82)", "rgba(10,3,45,.32)", "rgba(10,3,45,0)"]); F2.globalCompositeOperation = "source-atop"; F2.fillRect(0, 40, W, 160); F2.globalCompositeOperation = "source-over";
      for (let i = 0; i < 7; i++) { const x = 20 + i * 53; g.fillStyle = "#FFF6D8"; g.beginPath(); g.arc(x, 54, 3.4, 0, 6.3); g.fill(); halo(g, x, 54, 34, "255,240,200", 0.7); } panneaux(g, ["PHARMACOTECHNIE", "LOT LIBÉRÉ", "SANS UNE BULLE"], "#0A0330", ["#FFE27A", "#5CF0A0", "#FF9AD8"], "#7B5CFF");
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; for (const [x, r, a] of [[180, 200, 0.24], [70, 120, 0.12], [290, 120, 0.12]]) { g.save(); g.translate(x, 390); g.scale(1, 0.62); halo(g, 0, 0, r, "255,236,205", a); g.restore(); } g.restore(); };
    },
    // Panne de secteur : éclairage de secours, lignes phosphorescentes, bâtons lumineux dans le noir.
    neon(g, h, F2) {
      g.fillStyle = deg(g, 0, 40, 0, YM, ["#020110", "#080424", "#10083A"]); g.fillRect(0, 0, W, YM + 1); const CO2 = ["#4CF3E0", "#FF4FB0", "#FFE27A", "#8E6BFF"]; rangs(F2, h, 6, 170, 15.5, 12.5, () => "#150C44"); for (let i = 0; i < 44; i++) { const x = h() * W, y = 84 + h() * 88, a = -1.57 + (h() - 0.5), c = CO2[i % 4]; F2.save(); F2.shadowColor = c; F2.shadowBlur = 12; F2.strokeStyle = c; F2.lineWidth = 2; F2.lineCap = "round"; F2.beginPath(); F2.moveTo(x, y); F2.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); F2.stroke(); F2.restore(); }
      g.fillStyle = "#0B7A4B"; g.beginPath(); g.roundRect(150, 58, 60, 22, 4); g.fill(); texte(g, "SORTIE", 180, 69.5, 11, "#D8FFE9"); halo(g, 180, 69, 80, "60,255,160", 0.45); panneaux(g, ["SECTEUR COUPÉ", "GROUPE EN ROUTE"], "#080322", ["#FF4FB0", "#4CF3E0"], "#4CF3E0");
      g._apres = () => { g.save(); g.globalCompositeOperation = "lighter"; for (const [x, c] of [[60, "255,60,170"], [180, "90,80,255"], [300, "60,235,220"]]) { g.save(); g.translate(x, 380); g.scale(1, 0.7); halo(g, 0, 0, 170, c, 0.2); g.restore(); } g.restore(); };
    },
  };
  // Le mur, le public et le sol, peints une fois par lieu ; un seul lieu gardé en mémoire à la fois. ech : pixels par unité du mur, que la caméra grossit.
  const PEINTS = {};
  function peindre(nom, ech) {
    const ECH = borne((ech || 2.5) * 1.6, 1.4, 3.6); if (PEINTS[nom] && Math.abs(PEINTS[nom].ech - ECH) < 0.01) return PEINTS[nom]; for (const k in PEINTS) delete PEINTS[k];
    const HT = YM + 2, fond = toile(W * ECH, HT * ECH), foule = toile(W * ECH, HT * ECH), sol = toile(2 * XS * SOL.plan, (ZF + 3.2) * SOL.plan), g = fond.getContext("2d"), f = foule.getContext("2d"), h = hasard(nom.length * 77 + 5), L = LIEUX[nom]; g.scale(ECH, ECH); f.scale(ECH, ECH); sous(REF, () => DECORS[nom](g, h, f));
    f.globalCompositeOperation = "destination-out"; f.fillRect(0, basFoule(nom), W, HT); matiere(sol.getContext("2d"), L, h, nom); return PEINTS[nom] = { fond, foule, sol, ech: ECH, HT };
  }
  // Jusqu'où le public se voit : au-dessus des panneaux ou de la vitre.
  const basFoule = nom => sous(REF, () => /arene|neon/.test(nom) ? mY(1) - 1.5 : YM - (nom === "blanche" ? 21 : 4));
  // Image vidée par un navigateur à court de mémoire ? Une sonde d'un pixel la lit, pour ne pas faire quitter la carte graphique à la grande image.
  let SONDE = null; const perdu = (c, x, y) => { try { const g = SONDE = SONDE || toile(1, 1).getContext("2d", { willReadFrequently: true }); g.clearRect(0, 0, 1, 1); g.drawImage(c, x, y, 1, 1, 0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data[3] < 200; } catch (e) { return false; } };
  // Le ballon : cuir orange à panneaux violets, logo de la pharmacotechnie au centre.
  function ballon(logo) {
    const c = toile(128, 128), g = c.getContext("2d"); g.translate(64, 64); g.beginPath(); g.arc(0, 0, 61, 0, 6.3); g.clip(); g.fillStyle = "#F3EDE0"; g.fillRect(-64, -64, 128, 128); g.fillStyle = "#6A48C9"; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * 1.2566); g.beginPath(); g.moveTo(-17, -66); g.quadraticCurveTo(0, -36, 17, -66); g.fill(); g.restore(); } g.strokeStyle = "rgba(38,7,109,.5)"; g.lineWidth = 2.4; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * 1.2566 + 0.63); g.beginPath(); g.moveTo(0, -36); g.lineTo(0, -64); g.stroke(); g.restore(); }
    g.fillStyle = "#FFFBF2"; g.beginPath(); g.arc(0, 0, 39, 0, 6.3); g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); if (logo) g.drawImage(logo, -37, -37, 74, 74); else { g.fillStyle = N; texte(g, "P", 0, 2, 44, N); } return c;
  }
  let LUEUR = null; function lueur() { if (LUEUR) return LUEUR; const c = toile(128, 128), g = c.getContext("2d"); g.beginPath(); g.arc(64, 64, 61, 0, 6.3); g.clip(); let d = g.createRadialGradient(44, 38, 6, 64, 64, 66); d.addColorStop(0, "rgba(255,255,255,.75)"); d.addColorStop(0.35, "rgba(255,255,255,0)"); d.addColorStop(0.7, "rgba(38,7,109,.12)"); d.addColorStop(1, "rgba(20,0,60,.62)"); g.fillStyle = d; g.fillRect(0, 0, 128, 128); g.strokeStyle = N; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 60, 0, 6.3); g.stroke(); return LUEUR = c; }

  /* --- Les joueurs : un squelette en trois dimensions, projeté --- */
  // Une pose : hauteur du bassin, buste penché de côté et en avant, torsion, puis main gauche, main droite, pied gauche, pied droit (droite, haut, avant).
  const POSES = {
    pret: [0.91, 0, 0.1, 0, -0.34, 1.0, 0.26, 0.34, 1.0, 0.26, -0.18, 0, 0.04, 0.18, 0, -0.04],
    porte: [0.86, 0, 0.12, 0.15, 0.06, 1.12, 0.36, 0.3, 1.08, 0.34, -0.2, 0, 0.14, 0.2, 0, -0.1],
    arme: [0.9, -0.05, 0.02, 0.75, -0.3, 1.46, 0.44, 0.42, 1.76, -0.22, -0.16, 0, 0.26, 0.2, 0, -0.16],
    saut: [0.94, -0.06, 0.04, 0.85, -0.36, 1.5, 0.46, 0.34, 1.74, -0.12, -0.14, 0.42, 0.26, 0.12, 0.02, -0.34],
    tir: [0.92, -0.04, 0.34, -0.65, -0.34, 1.05, -0.1, 0.02, 1.42, 0.62, -0.16, 0.16, -0.18, 0.14, 0.12, 0.2],
    passe: [0.86, 0, 0.2, -0.3, -0.24, 1.1, 0.3, 0.2, 1.4, 0.62, -0.2, 0, 0.2, 0.2, 0, -0.14],
    appel: [0.88, 0, 0.1, 0, -0.3, 1.98, 0.12, 0.34, 1.06, 0.3, -0.2, 0, 0.12, 0.2, 0, -0.1],
    pivot: [0.8, 0, 0.16, 0, -0.42, 1.36, 0.36, 0.42, 1.36, 0.36, -0.34, 0, 0, 0.34, 0, 0],
    def: [0.79, 0, 0.16, 0, -0.68, 1.42, 0.2, 0.68, 1.42, 0.2, -0.34, 0, 0.04, 0.34, 0, 0.04],
    mur: [0.93, 0, 0.02, 0, -0.27, 2.06, 0.12, 0.27, 2.06, 0.12, -0.15, 0, 0, 0.15, 0, 0],
    monte: [0.84, 0, 0.2, 0, -0.46, 1.72, 0.42, 0.46, 1.72, 0.42, -0.26, 0, 0.2, 0.26, 0, -0.16],
    berne: [0.7, 0, 0.3, 0, -0.5, 0.96, 0.3, 0.5, 0.96, 0.3, -0.36, 0, 0.1, 0.36, 0, -0.1],
    garde: [0.8, 0, 0.12, 0, -0.62, 1.34, 0.2, 0.62, 1.34, 0.2, -0.36, 0, 0, 0.36, 0, 0],
    hauts: [0.86, 0, 0.04, 0, -0.52, 2.02, 0.16, 0.52, 2.02, 0.16, -0.3, 0, 0, 0.3, 0, 0],
    bas: [0.56, 0, 0.2, 0, -0.66, 0.6, 0.24, 0.66, 0.6, 0.24, -0.6, 0, 0, 0.6, 0, 0],
    joie: [0.9, 0, 0, 0, -0.42, 2.0, 0.02, 0.42, 2.0, 0.02, -0.2, 0, 0, 0.2, 0, 0],
    triste: [0.86, 0, 0.32, 0, -0.26, 0.72, 0.2, 0.26, 0.72, 0.2, -0.16, 0, 0, 0.16, 0, 0],
  };
  const AMPLE = 1.2, GABARIT = 1.16;   // les bonshommes, un peu plus grands que nature, pour se lire sur un téléphone
  const plie = (a, b, l, dx, dy, dz) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], L = Math.hypot(vx, vy, vz) || 0.01, k = (dx * vx + dy * vy + dz * vz) / (L * L), px = dx - k * vx, py = dy - k * vy, pz = dz - k * vz, n = Math.hypot(px, py, pz) || 1, h = Math.sqrt(Math.max(0, l * l - L * L / 4)) / n; return [(a[0] + b[0]) / 2 + px * h, (a[1] + b[1]) / 2 + py * h, (a[2] + b[2]) / 2 + pz * h]; };
  const teinter = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; }, NUANCES = {}, nu = (c, k) => { const q = c + k; return NUANCES[q] || (NUANCES[q] = teinter(c, k)); };

  // E : où dessiner (ctx), le lieu (LI), l'allègement (leger), le grossissement (z) et le logo s'il est chargé. Le jeu et ses règles illustrées partagent ces dessins.
  // p : place, y, cap (0 vers le but, pi vers vous) ; j : pose ; o : couleurs et accessoires ; mainB : le ballon tenu à droite.
  function bonhomme(E, p, cap, j, o, mainB) {
      const { ctx, LI, leger, logo } = E;
    const K = AMPLE * (o.K || 1), cs = Math.cos(cap), sn = Math.sin(cap), y0 = p.y || 0, M = (r, u, f) => [p.x + K * (r * cs + f * sn), y0 + K * u, p.z + K * (r * sn - f * cs)], tw = j[3], ct = Math.cos(tw) * 0.215, st = Math.sin(tw) * 0.215, hy = j[0], ex = j[1], ef = j[2], sy = hy + 0.5;
    const eL = [-ct + ex, sy, ef - st * -1 * 1], eR = [ct + ex, sy, ef - st], bL = [-0.11, hy, 0], bR = [0.11, hy, 0], mL = [j[4], j[5], j[6]], mR = [j[7], j[8], j[9]], pL = [j[10], j[11] + 0.05, j[12]], pR = [j[13], j[14] + 0.05, j[15]]; eL[2] = ef + st;
    const borner = (a, b, l) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d > l) for (let i = 0; i < 3; i++) b[i] = a[i] + (b[i] - a[i]) * l / d; }; borner(eL, mL, 0.6); borner(eR, mR, 0.6); borner(bL, pL, 0.9); borner(bR, pR, 0.9);
    const cL = plie(eL, mL, 0.305, -0.6, -0.8, -0.3), cR = plie(eR, mR, 0.305, 0.6, -0.8, -0.3), gL = plie(bL, pL, 0.455, -0.25, 0, 1), gR = plie(bR, pR, 0.455, 0.25, 0, 1), P3 = q => { const w = M(q[0], q[1], q[2]), e = proj(w[0], w[1], w[2]); e[3] = w[2]; return e; };
    const [EL, ER, BL2, BR2, ML, MR, PL, PR, CL, CR, GL, GR] = [eL, eR, bL, bR, mL, mR, pL, pR, cL, cR, gL, gR].map(P3), k = EL[2] * K, dos = cs > 0, bord = Math.max(1, k * 0.034), L = [];
    const seg = (a, b, w0, w1, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, A = w0 * k / 2, B1 = w1 * k / 2; ctx.beginPath(); ctx.arc(a[0], a[1], A, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI); ctx.arc(b[0], b[1], B1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke(); if (!leger && k * E.z > 46) { const sg = nx > 0 ? 1 : -1; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineCap = "round"; ctx.lineWidth = Math.min(A, B1) * 0.7; ctx.beginPath(); ctx.moveTo(a[0] + nx * sg * A * 0.5, a[1] + ny * sg * A * 0.5); ctx.lineTo(b[0] + nx * sg * B1 * 0.5, b[1] + ny * sg * B1 * 0.5); ctx.stroke(); } };
    const jambe = (B2, G2, Q, cote) => () => { seg(G2, Q, 0.125, 0.085, o.bas || o.peau); const t = 0.45; seg([mel(G2[0], Q[0], t), mel(G2[1], Q[1], t)], Q, 0.118, 0.095, o.chaus || "#FFFFFF"); seg(B2, G2, 0.185, 0.14, o.peau); seg(B2, [mel(B2[0], G2[0], 0.62), mel(B2[1], G2[1], 0.62)], 0.2, 0.185, o.short); ctx.fillStyle = o.genou || N; ctx.beginPath(); ctx.arc(G2[0], G2[1], k * 0.072, 0, 6.3); ctx.fill();
      const f = P3([cote[0], cote[1] - 0.03, cote[2] + 0.13]), q2 = P3([cote[0], cote[1] - 0.03, cote[2] - 0.05]); seg(q2, f, 0.115, 0.1, o.pied || O); };
    const bras = (E2, C2, Q, dr) => () => { seg(E2, C2, 0.13, 0.105, o.long ? o.a : o.peau); seg(E2, [mel(E2[0], C2[0], 0.55), mel(E2[1], C2[1], 0.55)], 0.155, 0.145, o.a); seg(C2, Q, 0.105, 0.08, o.long ? o.a : o.peau); ctx.fillStyle = o.gants || o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(Q[0], Q[1], k * (o.gants ? 0.092 : 0.062), 0, 6.3); ctx.fill(); ctx.stroke(); if (dr && mainB) { mainB(); ctx.fillStyle = o.peau; ctx.beginPath(); ctx.arc(Q[0], Q[1] + k * 0.03, k * 0.05, 0, 6.3); ctx.fill(); ctx.lineWidth = bord * 0.7; ctx.stroke(); } };
    const prof = (a, b) => (a[3] + b[3]) / 2; L.push([prof(BL2, PL), jambe(BL2, GL, PL, pL)], [prof(BR2, PR), jambe(BR2, GR, PR, pR)], [prof(EL, ML), bras(EL, CL, ML, 0)], [prof(ER, MR), bras(ER, CR, MR, 1)]);
    // Le buste : épaules, taille, maillot ombré, numéro ou logo.
    L.push([p.z + (o.logo > 1 && dos ? 0.34 : 0.001), () => {
      const eg = Math.min(EL[0], ER[0]) < EL[0] ? [ER, EL, BR2, BL2] : [EL, ER, BL2, BR2], [a, b, c, d] = eg, m = k * 0.085, larg = Math.max(k * 0.2, (b[0] - a[0]) / 2 + m * 0.6), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, bx = (c[0] + d[0]) / 2, by = (c[1] + d[1]) / 2, pen = (b[1] - a[1]) / 2;
      ctx.beginPath(); ctx.moveTo(cx - larg, cy - pen + m * 0.2); ctx.quadraticCurveTo(cx - larg * 0.7, cy - m * 1.2 - pen, cx, cy - m * 1.15); ctx.quadraticCurveTo(cx + larg * 0.7, cy - m * 1.2 + pen, cx + larg, cy + pen + m * 0.2); ctx.lineTo(bx + larg * 0.8, by + m * 0.7); ctx.quadraticCurveTo(bx, by + m * 1.5, bx - larg * 0.8, by + m * 0.7); ctx.closePath(); ctx.fillStyle = o.a; ctx.fill(); ctx.save(); ctx.clip(); const g = ctx.createLinearGradient(cx - larg, 0, cx + larg, 0); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.42, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(" + LI.teinte + ",.42)"); ctx.fillStyle = g; ctx.fillRect(cx - larg * 1.4, cy - m * 2, larg * 2.8, k); ctx.fillStyle = o.b; ctx.fillRect(cx - larg * 1.4, by - m * 0.5, larg * 2.8, m * 0.7); ctx.restore(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.stroke();
      const mx = (cx + bx) / 2, my = (cy + by) / 2 - k * 0.02; if (o.logo && dos && logo) { const r = k * 0.15 * o.logo; ctx.fillStyle = C; ctx.beginPath(); ctx.arc(mx, my, r, 0, 6.3); ctx.fill(); ctx.drawImage(logo, mx - r * 0.95, my - r * 0.95, r * 1.9, r * 1.9); } else texte(ctx, o.num, mx, my + 0.5, k * 0.24, o.b);
    }]);
    // La tête : charlotte de dos, masque et regard de face.
    L.push([p.z - 0.0005 + (dos ? 0.004 : 0.02) - K * ef * cs * 0.5, () => {
      const q = P3([ex * 1.3, sy + 0.24, ef * 1.25 + 0.02]), r = k * 0.132, n = P3([ex, sy + 0.05, ef]); seg([n[0], n[1]], [q[0], q[1]], 0.1, 0.1, o.peau); ctx.fillStyle = o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      if (dos) { ctx.fillStyle = o.coif; ctx.beginPath(); ctx.ellipse(q[0], q[1] - r * 0.16, r * 1.12, r * 1.08, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = bord * 0.7; ctx.beginPath(); for (const a of [-0.6, 0, 0.6]) { ctx.moveTo(q[0] + a * r * 0.9, q[1] + r * 0.72); ctx.quadraticCurveTo(q[0] + a * r * 1.1, q[1] - r * 0.3, q[0] + a * r * 0.4, q[1] - r * 1.1); } ctx.stroke(); ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(q[0], q[1] - r * 0.1, r * 1.02, 0.5, 2.64); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(q[0] - r * 0.42, q[1] - r * 0.66, r * 0.3, r * 0.16, -0.6, 0, 6.3); ctx.fill(); }
      else {
        const v = o.regard || [0, 0], rx = v[0] * r * 0.16, ry = v[1] * r * 0.12; ctx.save(); ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.12, 0, 0, 6.3); ctx.clip(); ctx.fillStyle = o.masque || "#CFEFF5"; ctx.fillRect(q[0] - r, q[1] + r * 0.18, r * 2, r); ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.fillRect(q[0] - r, q[1] + r * 0.5, r * 2, r * 0.09); ctx.fillStyle = "rgba(" + LI.teinte + ",.22)"; ctx.fillRect(q[0] + r * 0.4, q[1] - r, r, r * 2.2); ctx.restore(); for (const c of [-0.38, 0.38]) { ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(q[0] + c * r + rx, q[1] - r * 0.1, r * 0.25, r * 0.28, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(q[0] + c * r + rx * 2, q[1] - r * 0.08 + ry, r * 0.15, 0, 6.3); ctx.fill(); }
        ctx.fillStyle = o.coif; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(q[0], q[1] - r * 0.36, r * 1.1, Math.PI, 0); ctx.quadraticCurveTo(q[0], q[1] - r * 0.62, q[0] - r * 1.1, q[1] - r * 0.36); ctx.fill(); ctx.stroke(); if (o.fache) { ctx.lineWidth = bord * 1.2; ctx.beginPath(); ctx.moveTo(q[0] - r * 0.62, q[1] - r * 0.5); ctx.lineTo(q[0] - r * 0.15, q[1] - r * 0.34); ctx.moveTo(q[0] + r * 0.62, q[1] - r * 0.5); ctx.lineTo(q[0] + r * 0.15, q[1] - r * 0.34); ctx.stroke(); }
      }
    }]);
    L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1](); return { tete: P3([0, sy + 0.5, 0]), k };
  }
  // Le but ; u : temps depuis que le ballon a touché le filet en filetX, filetY.
  function filets(E, u, filetX, filetY) {
    const { ctx, LI } = E, e = 0.09, gonfle = u < 0.9 ? Math.exp(-u * 4.5) * Math.cos(u * 17) * 0.75 + 0.12 * (1 - u / 0.9) : 0, pr = (x, y) => { const d = Math.exp(-((x - filetX) * (x - filetX) + (y - filetY) * (y - filetY)) / 0.5); return proj(x, y, -0.95 + 0.35 * y / BH * 0.6 - gonfle * d); }; ctx.save();
    ctx.fillStyle = "rgba(" + LI.teinte + ",.3)"; ctx.beginPath(); for (const [x, y, z] of [[-BL, 0, 0], [BL, 0, 0], [BL, 0, -0.95], [-BL, 0, -0.95]]) { const p = proj(x, y, z); ctx.lineTo(p[0], p[1]); } ctx.fill(); ctx.strokeStyle = LI.nuit ? "rgba(140,250,240,.5)" : "rgba(255,255,255,.72)"; ctx.lineWidth = 0.75; ctx.beginPath();
    const nx = 14, ny = 9; for (let i = 0; i <= nx; i++) { const x = -BL + 2 * BL * i / nx; for (let j = 0; j <= ny; j++) { const p = pr(x, BH * j / ny); ctx[j ? "lineTo" : "moveTo"](p[0], p[1]); } const t = proj(x, BH, 0), q = pr(x, BH); ctx.moveTo(t[0], t[1]); ctx.lineTo(q[0], q[1]); } for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = pr(-BL + 2 * BL * i / nx, BH * j / ny); ctx[i ? "lineTo" : "moveTo"](p[0], p[1]); } for (const sg of [-1, 1]) for (let j = 0; j <= ny; j++) { const p = proj(sg * BL, BH * j / ny, 0), q = pr(sg * BL, BH * j / ny); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.stroke();
    const P0 = [proj(-BL, 0, 0), proj(-BL, BH, 0), proj(BL, BH, 0), proj(BL, 0, 0)], k = P0[0][2] * e * 1.5; ctx.lineCap = "butt"; ctx.lineJoin = "miter"; for (const [w, c, ti] of [[k + 2.6, N, 0], [k, "#FFFFFF", 0], [k, R, 1]]) { ctx.lineWidth = w; ctx.strokeStyle = c; if (ti) ctx.setLineDash([6.4, 6.4]); ctx.beginPath(); P0.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.stroke(); } ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P0[1][0], P0[1][1] - k * 0.25); ctx.lineTo(P0[2][0], P0[2][1] - k * 0.25); ctx.stroke(); ctx.restore();
  }
  // La foulée d'un joueur qui court, puis la détente d'un gardien (dx, dy : le ballon vu de ses hanches ; u : de 0 à 1).
  function foulee(but, nom, vx, vz, cap, ph) { const v = Math.hypot(vx, vz), a = Math.min(1, v / 3.4), c = Math.cos(cap), sn = Math.sin(cap), fw = (vx * sn - vz * c) / v, rt = (vx * c + vz * sn) / v, u = Math.sin(ph), w = Math.cos(ph); but[10] += rt * u * 0.26 * a; but[12] += fw * u * 0.42 * a; but[11] += Math.max(0, w) * 0.2 * a; but[13] -= rt * u * 0.26 * a; but[15] -= fw * u * 0.42 * a; but[14] += Math.max(0, -w) * 0.2 * a; but[0] += 0.03 * Math.abs(w) * a - 0.02; but[2] += 0.08 * a * fw; but[1] += 0.05 * a * rt; if (nom === "pret" || nom === "appel") { but[6] -= u * 0.3 * a * fw; but[9] += u * 0.3 * a * fw; but[5] += 0.08 * a; but[8] += 0.08 * a; } }
  function detendre(jj, dx, dy, u, k) { const sg = dx > 0 ? 1 : -1; jj[1] += dx * 0.34 * u; jj[0] -= Math.min(0.2, Math.abs(dx) * 0.12) * u; if (Math.abs(dx) < 0.3) { for (const m of [4, 7]) { jj[m] = mel(jj[m], dx + (m === 4 ? -0.1 : 0.1), u); jj[m + 1] = mel(jj[m + 1], dy, u); jj[m + 2] = mel(jj[m + 2], 0.36, u); } } else { const m = sg > 0 ? 7 : 4, n = 11 - m, f = sg > 0 ? 13 : 10; jj[m] = mel(jj[m], dx * k, u); jj[m + 1] = mel(jj[m + 1], dy, u); jj[m + 2] = mel(jj[m + 2], 0.2, u); jj[n + 1] = mel(jj[n + 1], 1.5, u * 0.6); if (dy < 0.75) { jj[f] = mel(jj[f], dx * k, u); jj[f + 1] = mel(jj[f + 1], Math.max(0, dy - 0.1), u); } else { const n2 = 23 - f; jj[n2] = mel(jj[n2], -sg * 0.5, u); jj[n2 + 1] = mel(jj[n2 + 1], 0.12, u); } } }

  // Le tir en suspension, décomposé : appel, extension, corps arqué bras armé, fouetté, bras qui accompagne, réception.
  const TIR = {
    appel: [0.78, 0.02, 0.24, 0.35, -0.34, 0.95, 0.2, 0.4, 0.95, -0.3, -0.12, 0, 0.18, 0.16, 0.18, -0.44],
    extension: [0.97, -0.03, 0.04, 0.6, -0.34, 1.52, 0.4, 0.42, 1.5, -0.24, -0.1, 0, -0.08, 0.17, 0.52, 0.3],
    arc: [0.98, -0.09, -0.1, 1.05, -0.46, 1.62, 0.5, 0.44, 1.76, -0.34, -0.12, 0.1, -0.38, 0.17, 0.46, 0.06],
    fouet: [0.95, -0.05, 0.28, -0.45, -0.42, 1.1, -0.1, 0.16, 1.76, 0.54, -0.14, 0.18, -0.12, 0.17, 0.2, 0.18],
    suite: [0.93, -0.02, 0.4, -0.85, -0.4, 1.0, -0.22, -0.14, 1.02, 0.52, -0.16, 0.1, 0.12, 0.18, 0.06, -0.18],
    reception: [0.7, 0, 0.32, -0.2, -0.46, 1.0, 0.2, 0.42, 0.95, 0.26, -0.26, 0, 0.16, 0.26, 0, -0.08],
  };
  const melPose = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  // L'attitude du tireur pendant l'élan (u de 0 à 1) et le saut (v de 0 à 1).
  const poseElan = (u, f) => { const j = melPose(POSES.porte, TIR.appel, doux((u - 0.62) / 0.38)), k = 1 - doux((u - 0.7) / 0.3), a = Math.sin(f), b = Math.cos(f); j[12] += a * 0.46 * k; j[15] -= a * 0.46 * k; j[11] += Math.max(0, b) * 0.26 * k; j[14] += Math.max(0, -b) * 0.26 * k; j[4] = mel(j[4], -0.36, k); j[6] -= a * 0.3 * k; j[2] += 0.1 * k; j[0] += 0.04 * Math.abs(b) * k; return j; };
  const poseSaut = v => v < 0.16 ? melPose(TIR.appel, TIR.extension, doux(v / 0.16)) : v < 0.42 ? melPose(TIR.extension, TIR.arc, doux((v - 0.16) / 0.26)) : melPose(TIR.arc, TIR.extension, doux((v - 0.72) / 0.28) * 0.5);
  // La jauge du saut, en arc à côté du tireur : orange à points avant, vert plein à coche au sommet, rouge à croix après. z : [début, fin] des zones vertes ; u : où en est le saut.
  function jauge(ctx, x, y, r, sens, zones, u, opt) {
    const A = t => sens > 0 ? Math.PI * (0.32 - 0.64 * t) : Math.PI * (0.68 + 0.64 * t), l = r * 0.2, arc = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, A(a), A(b), sens > 0); ctx.stroke(); }, P2 = (t, q) => [x + Math.cos(A(t)) * q, y + Math.sin(A(t)) * q]; ctx.save(); ctx.lineCap = "round"; arc(0, 1, N, l + 6); ctx.lineCap = "butt"; const fin = zones[zones.length - 1][1]; arc(0, 1, "#FF9A3D", l); arc(fin, 1, "#F0503C", l);
    ctx.fillStyle = "rgba(38,7,109,.62)"; for (let t = 0.05; t < zones[0][0] - 0.03; t += 0.085) { const p = P2(t, r); ctx.beginPath(); ctx.arc(p[0], p[1], l * 0.17, 0, 6.3); ctx.fill(); }
    zones.forEach(([a, b], i) => { arc(a - 0.012, b + 0.012, N, l + 5); arc(a, b, "#37E08B", l + 3); const m = P2((a + b) / 2, r), k = l * 0.42; ctx.strokeStyle = N; ctx.lineWidth = l * 0.2; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(m[0] - k * 0.8, m[1]); ctx.lineTo(m[0] - k * 0.15, m[1] + k * 0.7); ctx.lineTo(m[0] + k * 0.9, m[1] - k * 0.7); ctx.stroke(); ctx.lineCap = "butt"; if (opt && opt.x2 && i === 1) { const q = P2((a + b) / 2, r + l * 1.75); texte(ctx, "x 2", q[0], q[1], l * 0.95, "#FF9AD8"); } });
    { const p = P2((fin + 1) / 2, r), k = l * 0.3; ctx.strokeStyle = C; ctx.lineWidth = l * 0.18; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0] - k, p[1] - k); ctx.lineTo(p[0] + k, p[1] + k); ctx.moveTo(p[0] + k, p[1] - k); ctx.lineTo(p[0] - k, p[1] + k); ctx.stroke(); }
    // Le curseur : une flèche blanche qui monte le long de l'arc.
    if (u >= 0) { const t = borne(u, 0, 1), a = A(t), vert = zones.some(q => t >= q[0] && t <= q[1]), e = vert ? 1.3 : 1; ctx.translate(x + Math.cos(a) * (r - l * 0.2), y + Math.sin(a) * (r - l * 0.2)); ctx.rotate(a + Math.PI); ctx.scale(e, e); ctx.beginPath(); ctx.moveTo(-l * 0.75, 0); ctx.lineTo(l * 0.95, -l * 0.72); ctx.lineTo(l * 0.95, l * 0.72); ctx.closePath(); ctx.fillStyle = vert ? "#FFFFFF" : C; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(); ctx.fill(); }
    ctx.restore();
  }
  // Le viseur : net, blanc ; vert quand le saut est au sommet ; rouge barré d'une croix quand le mur ou le fantôme prendrait le tir.
  function viseur(ctx, x, y, e, etat) {
    const c = etat === "bloque" ? "#FF5A45" : etat === "vert" ? "#5CF0A0" : "#FFFFFF"; ctx.save(); ctx.lineCap = "round"; for (const [l, k] of [[e * 0.52, N], [e * 0.27, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, e, 0, 6.3); if (etat === "bloque") { const d = e * 0.42; ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); } else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * e * 0.62, y + b * e * 0.62); ctx.lineTo(x + a * e * 1.5, y + b * e * 1.5); } ctx.stroke(); } if (etat !== "bloque") { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, e * 0.26, 0, 6.3); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, e * 0.16, 0, 6.3); ctx.fill(); } ctx.restore();
  }
  /* ================= Les règles illustrées ================= */
  // regles(n) : des scènes de 160 x 120 jouées par les vrais joueurs du jeu, fonctions du seul temps s. Une scène décrit une image (qui est où, dans
  // quelle pose, où sont le ballon et le doigt) ; croquis() la peint. Les places sont resserrées pour tenir dans la carte.
  const APERCUS = {}, marque = { im: null, bal: null, nu: null };
  // Le lieu du niveau, en petit : peint une fois, deux lieux gardés au plus. La vue commence à y = 140.
  function apercu(nom) {
    if (APERCUS[nom]) return APERCUS[nom]; const K = Object.keys(APERCUS); if (K.length > 1) delete APERCUS[K[0]]; const e = 1.3, h = hasard(nom.length * 77 + 5), c = toile(W * e, 330 * e), m = toile(W * e, 210 * e), g = c.getContext("2d"), f = m.getContext("2d"); f.scale(e, e); g.scale(e, e); g.translate(0, -140);
    DECORS[nom](g, h, f); terrain(g, LIEUX[nom], h, nom); if (g._apres) g._apres(); g.beginPath(); g.rect(0, 140, W, basFoule(nom) - 140); g.clip(); g.drawImage(m, 0, 0, W, 210);
    const a = toile(c.width, c.height), q = a.getContext("2d"); q.drawImage(c, 0, 0); q.scale(e, e); q.translate(0, -140); filets({ ctx: q, LI: LIEUX[nom] }, 9, 0, 1); return APERCUS[nom] = { nu: c, but: a };   // sans la cage (le filet bouge), et avec
  }
  // Les joueurs qui ne tiennent pas le ballon : une image par attitude, la course en six temps. Peints une fois, puis reposés à leur place.
  let POUPEES = {}, nPoupees = 0; function poupee(ctx, cle, p, peint) {
    const a = proj(p.x, p.y || 0, p.z), e = 1.9, l = 60, h = 104, b = 22; let f = POUPEES[cle]; if (!f) { if (++nPoupees > 150) { POUPEES = {}; nPoupees = 1; } f = POUPEES[cle] = { c: toile(2 * l * e, (h + b) * e), k: a[2] }; const g = f.c.getContext("2d"); g.setTransform(e, 0, 0, e, (l - a[0]) * e, (h - a[1]) * e); peint(g); }
    const u = a[2] / f.k; ctx.drawImage(f.c, a[0] - l * u, a[1] - h * u, 2 * l * u, (h + b) * u);
  }
  const cuir = () => { if (!marque.im) { marque.im = new Image(); marque.im.onload = () => { marque.pret = 1; }; marque.im.src = ICI + "../../img/menu-pharmacogames.webp"; } return marque.pret ? marque.bal = marque.bal || ballon(marque.im) : marque.nu = marque.nu || ballon(null); };
  const HABIT_G = { butoir: ["#8D93BF", "#FFFFFF"], paravent: ["#46B38E", "#EFFFF7"], ventouse: ["#E5648F", "#FFF0F5"], essuie: ["#4C9BDC", "#EAF6FF"], radar: ["#F0BE2C", N], pieuvre: ["#9464E0", "#F4EAFF"] };
  const va = (t, a, b) => doux((t - a) / (b - a)), entre = (t, a, b) => borne((t - a) / (b - a), 0, 1), VU = "#5CF0A0", FERME = "#FF7A5C";
  // La main droite d'un joueur, donc le ballon qu'il tient.
  const paume = (p, cap, j) => { const c = Math.cos(cap), n = Math.sin(cap); return [p.x + AMPLE * (j[7] * c + j[9] * n), (p.y || 0) + AMPLE * j[8] + 0.05, p.z + AMPLE * (j[7] * n - j[9] * c)]; };
  const attitude = (p, nom, cap, s) => { const j = POSES[nom].slice(); if (p.vx || p.vz) foulee(j, nom, p.vx || 0, p.vz || 0, cap, s * 11); else { const u = Math.sin(s * 4 + p.x) * 0.014; j[0] += u; j[5] += u; j[8] += u; } return j; };
  // o : n niveau ; v vue [x, y, grossissement] ; A vos joueurs { x, z, y, nom, cap, vx, vz, b: tient le ballon } ; D défenseurs [x, z, pose, hauteur, vx, chiffre] ;
  // G gardien [genre, x, z, plongeon] ; b ballon libre et T sa trace ; de : d'où l'on regarde le but ; R anneaux ; M viseur ; F doigt ; ok coche ou croix.
  function croquis(ctx, s, o) {
    const T = tour(o.n), LI = LIEUX[T.lieu], EQ = EQUIPES[T.eq], [cx, cy, k] = o.v || [180, 281, 0.58], E = { ctx, LI, leger: 1, z: k, logo: marque.pret ? marque.im : null }, B2 = cuir(), ici = (x, y, z) => { const p = proj(x, y, z); return [80 + (p[0] - cx) * k, 60 + (p[1] - cy) * k, p[2] * k]; }, L = [];
    ctx.fillStyle = LI.sol[1]; ctx.fillRect(0, 0, 160, 120); ctx.save(); ctx.translate(80, 60); ctx.scale(k, k); ctx.translate(-cx, -cy); ctx.drawImage(apercu(T.lieu)[o.filet ? "nu" : "but"], 0, 140, W, 330);
    const bal = (x, y, z) => { const p = proj(x, y, z), r = Math.max(8.4, p[2] * 0.25); if (o.eclat) { halo(ctx, p[0], p[1], r * 3.6, o.eclat, 0.9); ctx.fillStyle = "rgb(" + o.eclat + ")"; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927 + s, q = i % 2 ? r * 1.1 : r * 1.65; ctx.lineTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q); } ctx.fill(); } if (LI.nuit) halo(ctx, p[0], p[1], r * 3, "190,150,255", 0.5); ctx.drawImage(B2, p[0] - r, p[1] - r, 2 * r, 2 * r); ctx.drawImage(lueur(), p[0] - r, p[1] - r, 2 * r, 2 * r); };
    const sol = (x, z, r, c, bord, l) => { const p = proj(x, 0, z); ctx.beginPath(); ctx.ellipse(p[0], p[1], r * p[2], r * p[2] * 0.62, 0, 0, 6.3); if (c) { ctx.fillStyle = c; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l; ctx.stroke(); } };
    const rond = (x, y, z, d, c, R) => { const p = proj(x, y, z), q = d < 0.04 ? VU : c; for (const [l, e] of [[8, "rgba(38,7,109,.8)"], [4.6, q]]) { ctx.strokeStyle = e; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(p[0], p[1], R || 15, 0, 6.3); ctx.stroke(); if (d > 0.04) { ctx.beginPath(); ctx.arc(p[0], p[1], (R || 15) + 46 * d, 0, 6.3); ctx.stroke(); } } if (d < 0.04) { ctx.fillStyle = "rgba(92,240,160,.45)"; ctx.beginPath(); ctx.arc(p[0], p[1], R || 15, 0, 6.3); ctx.fill(); } };
    if (o.filet) filets(E, ...o.filet);
    const pan2 = (x0, x1, y0, y1) => tracer(ctx, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
    for (const [x0, x1, ht] of o.ombre || []) { pan2(x0, x1, 0, ht); ctx.fillStyle = "rgba(28,4,70,.72)"; ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(255,120,90,.85)"; ctx.lineWidth = 2.4; ctx.beginPath(); for (let x = 60; x < 300; x += 9) { ctx.moveTo(x, 250); ctx.lineTo(x + 70, 180); } ctx.stroke(); ctx.restore(); }
    if (o.zone) { const [x0, x1, y0, y1, t, c] = o.zone, p = proj((x0 + x1) / 2, (y0 + y1) / 2, 0); pan2(x0, x1, y0, y1); ctx.globalAlpha = 0.5 + 0.12 * Math.sin(s * 4); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, t, p[0], p[1] + 1, 19, C); }
    if (o.fant !== undefined) { const p = proj(o.fant, 0, 0), q = proj(o.fant, 1.9, 0), e = 13; ctx.fillStyle = "rgba(255,80,70,.72)"; ctx.strokeStyle = "#FF5A45"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p[0] - e, p[1]); ctx.lineTo(p[0] - e, q[1] + e); ctx.arc(p[0], q[1] + e, e, Math.PI, 0); ctx.lineTo(p[0] + e, p[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C; for (const k of [-5, 5]) { ctx.beginPath(); ctx.arc(p[0] + k, q[1] + e, 3, 0, 6.3); ctx.fill(); } }
    // Le temps d'une attitude : figé au repos, en six temps à la course.
    const cran = p => p.vx || p.vz ? (Math.floor(s * 10.5) % 6 + 0.5) / 10.5 : 0, montre = (cle, p, vif, peint) => vif ? peint(E, s) : poupee(ctx, [cle, T.lieu, cran(p), Math.sign(p.vx || 0), E.logo ? 1 : 0].join(), p, g => peint(Object.assign({}, E, { ctx: g }), cran(p)));
    // La lumière du trou, calculée par le jeu lui-même sur la défense de la scène.
    if (o.de) { const Q = trous({ t: 0, T: { hb: 3 }, D: (o.D || []).map(d => ({ x: d[0], z: d[1], fige: d[2] === "mur" && d[3] ? 9 : -9 })) }, { id: "dc" }, { x: o.de[0], z: o.de[1] }), ouvert = Q.o > 0.3, a = proj(o.de[0], 0, o.de[1]);
      if (ouvert) for (const [u, v] of Q.L) { if (v - u < 0.4) continue; const d = ctx.createLinearGradient(0, 236, 0, a[1]); d.addColorStop(0, "rgba(60,235,140,.85)"); d.addColorStop(1, "rgba(60,235,140,.34)"); plan(ctx, [[o.de[0], 0, o.de[1]], [u, 0, 0], [v, 0, 0]], d); const m = proj(u, BH, 0), q = proj(v, 0, 0); ctx.fillStyle = "rgba(60,235,140,.42)"; ctx.fillRect(m[0], m[1], q[0] - m[0], q[1] - m[1]); }
      else { const g = proj(0, 0, 3.1); for (const [l, c] of [[7, N], [4, FERME]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.moveTo(a[0], a[1] - 6); ctx.lineTo(mel(a[0], g[0], 0.8), mel(a[1], g[1], 0.8)); ctx.stroke(); } ctx.setLineDash([]); } }
    for (const [x, z, c, l] of o.S || []) sol(x, z, 0.62, "rgba(255,251,242,.2)", c || C, l || 3.4); if (o.T) { ctx.fillStyle = "rgba(255,251,242,.95)"; ctx.strokeStyle = N; ctx.lineWidth = 1.6; for (const q of o.T) { const p = proj(q[0], q[1], q[2]); ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, 6.3); ctx.stroke(); ctx.fill(); } }
    const ombre = p => sol(p.x, p.z, 0.44 * (1 - 0.35 * Math.min(1, p.y || 0)), "rgba(" + LI.teinte + ",.4)"); let tenu = null;
    (o.D || []).forEach((d, i) => { const p = { x: d[0], z: d[1], y: d[3] || 0, vx: d[4] || 0 }; ombre(p); L.push([p.z, () => { const nom = d[2] || "def"; montre("d" + T.eq + i + nom, p, 0, (E2, u) => bonhomme(E2, p, Math.PI, attitude(p, nom, Math.PI, u), { a: EQ[1], b: EQ[2], short: EQ[3], peau: PEAUX[(i * 5 + 2) % 4], coif: EQ[2], pied: EQ[3], num: String(2 + (i * 7) % 17), regard: [0, 0.6], fache: 1, K: GABARIT })); if (d[5]) { const [x, y] = proj(p.x, 2.9, p.z); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y - 13, 12, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, d[5], x, y - 12, 18, N); } }]); });
    (o.A || []).forEach((a, i) => { ombre(a); L.push([a.z + 0.01, () => { const cap = a.cap || 0, nom = a.nom || (a.b ? "porte" : "pret"); montre("a" + i + nom + cap + (a.moi || 0), a, a.b, (E2, u) => { const j = attitude(a, nom, cap, u); if (a.b) tenu = paume(a, cap, j); bonhomme(E2, a, cap, j, { a: a.b || a.moi ? O : "#F0925A", b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[(i * 3 + 1) % 4], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: "#26076D", num: String(7 + i * 2), logo: 1, regard: [0, -0.5] }, a.b ? () => bal(...tenu) : null); }); }]); });
    if (o.G) { const [g, x, z, pl] = o.G, E2 = GARDIENS[g], H2 = HABIT_G[g], p = { x: pl ? mel(x, pl[0], pl[2] * 0.4) : x, z: z || E2.av, y: pl ? Math.max(0, pl[1] - 1.55) * 0.55 * pl[2] : 0 }, nom = E2.garde === 1 ? "hauts" : E2.garde === -1 ? "bas" : "garde", kg = AMPLE * GABARIT, plonge = pl && pl[2] > 0; ombre(p); L.push([p.z, () => montre("g" + g, p, plonge || o.oeil, (E3, u) => { const j = attitude(p, nom, Math.PI, u); if (plonge) detendre(j, -(pl[0] - p.x) / kg, (pl[1] - p.y) / kg, pl[2], 0.95); bonhomme(E3, p, Math.PI, j, { a: H2[0], b: H2[1], short: H2[0], bas: H2[0], long: 1, peau: PEAUX[1], coif: H2[1] === N ? "#FFF3B8" : H2[1], chaus: H2[1], pied: "#FFFFFF", gants: "#FFF3B8", num: "1", regard: o.oeil || [0, 0.6], K: GABARIT, masque: "#FFFFFF" }); })]); }
    if (o.b) { sol(o.b[0], Math.max(0, o.b[2]), 0.2, "rgba(" + LI.teinte + ",.5)"); L.push([o.b[2] + 0.02, () => bal(...o.b)]); } L.sort((a, b) => a[0] - b[0]); for (const q of L) q[1]();
    if (o.croix) { const p = proj(o.croix[0], 0, o.croix[1]); for (const [l, c] of [[10, N], [6, FERME]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0] + 14, p[1] - 5); ctx.lineTo(p[0] + 30, p[1] + 11); ctx.moveTo(p[0] + 30, p[1] - 5); ctx.lineTo(p[0] + 14, p[1] + 11); ctx.stroke(); } }
    for (const r of o.R || []) { const p = r[0] === "b" ? tenu : r[0]; if (p) rond(p[0], p[1], p[2], r[1], r[2] || "#FFFFFF", r[3]); }
    if (o.J !== undefined && tenu) { const p = proj(tenu[0], tenu[1], tenu[2]); jauge(ctx, p[0] - 16, p[1] + 26, 52, -1, o.V || [[0.42, 0.62]], o.J, { x2: o.V && o.V.length > 1 }); }
    if (o.M) { const p = proj(o.M[0], o.M[1], 0); viseur(ctx, p[0], p[1], 14, o.M[2] === VU ? "vert" : o.M[2] === FERME ? "bloque" : ""); }
    ctx.restore();
    if (o.gagne) { const p = ici(...o.gagne), u = o.gagne[3]; ctx.strokeStyle = "rgba(255,226,122," + (1 - u) + ")"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4, r = 8 + 14 * u; ctx.moveTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); ctx.lineTo(p[0] + Math.cos(a) * (r + 7), p[1] + Math.sin(a) * (r + 7)); } ctx.stroke(); }
    // Le doigt : clair, cerclé de violet, plus petit quand il appuie, avec sa trace. Une place du terrain ou un point de la carte.
    if (o.F) { const f = o.F, [x, y] = f.z !== undefined ? ici(f.x, f.h || 0.9, f.z) : [f.x, f.y], q = f.de; if (q) { ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(x, y); ctx.stroke(); } if (f.bas) { ctx.fillStyle = "rgba(255,251,242,.36)"; ctx.beginPath(); ctx.arc(x, y, 13 + 2 * Math.sin(s * 7), 0, 6.3); ctx.fill(); } ctx.fillStyle = "rgba(255,251,242," + (f.bas ? 1 : 0.5) + ")"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, f.bas ? 7.5 : 11, 0, 6.3); ctx.fill(); ctx.stroke(); }
    if (o.temps !== undefined) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(12, 3, 104, 11, 5); ctx.fill(); ctx.fillStyle = o.temps > 0.4 ? "#8FE3FF" : FERME; ctx.beginPath(); ctx.roundRect(14, 5.5, Math.max(6, 100 * o.temps), 6, 3); ctx.fill(); }
    if (o.mot) { ctx.fillStyle = N; ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(21, 21, 14, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, o.mot, 21, 22, o.mot.length > 1 ? 13 : 18, Y); }
    if (o.ok !== undefined) { ctx.fillStyle = o.ok ? "#1E8A58" : "#C8402E"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(140, 20, 13, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); if (o.ok) { ctx.moveTo(133.5, 20.5); ctx.lineTo(138.5, 25.5); ctx.lineTo(147, 15); } else { ctx.moveTo(135, 15); ctx.lineTo(145, 25); ctx.moveTo(145, 15); ctx.lineTo(135, 25); } ctx.stroke(); }
  }
  const scene = (n, d, f) => (ctx, L, H2, s) => croquis(ctx, s, Object.assign({ n }, f(s % d)));
  // Une passe de a vers b, u de 0 à 1 ; ses points déjà franchis.
  const enVol = (a, b, u, h) => [mel(a[0], b[0], u), mel(a[1], b[1], u) + 4 * (h || 0.25) * u * (1 - u), mel(a[2], b[2], u)], sillage = (a, b, u, h) => { const Q = []; for (let i = 1; i < 9; i++) if (i / 9 < u - 0.08) Q.push(enVol(a, b, i / 9, h)); return Q; }, torse = a => [a.x + 0.25, 1.4, a.z - 0.1];
  // Des tirs, l'un après l'autre : viser, lever au vert, puis le but ou l'arrêt. X, Y : où ; g : gardien ; gx : sa place au fil du temps ; arret : il l'a ;
  // vise : par où passe le viseur ; quand : l'instant du lâcher sur la jauge (0,52 au sommet) ; genre : lob, roucoulette ; ombre, zone, fant : dans la cage.
  const tirs = (n, Q, sec) => scene(n, Q.length * (sec || 2.4), t0 => {
    const d = sec || 2.4, q = Q[Math.floor(t0 / d) % Q.length], t = t0 % d, a = { x: q.x === undefined ? -0.5 : q.x, z: q.z || 5.4, moi: 1 }, saute = !q.sept, l0 = q.l0 || 0.86, uq = q.quand || 0.52, lob = q.genre === "lob", vol = lob ? 0.5 : 0.4, u = entre(t, l0, l0 + vol), fin = u >= 1, r = { tx: q.X, ty: q.Y, genre: q.genre || "force", cv: q.X > 0 ? 0.8 : -0.8 }, v = q.vise ? va(t, l0 * 0.42, l0 * 0.86) : va(t, 0.1, l0 * 0.72), v0 = q.vise || [0, 1], j = uq * Math.min(1, t / (l0 - 0.06));
    a.y = saute ? (t < l0 ? 0.74 * Math.sin(1.571 * entre(t, 0, l0 / (uq / 0.52))) : Math.max(0, 0.74 - 2.2 * (t - l0))) : 0; a.nom = t < l0 ? (saute ? "saut" : "arme") : t < l0 + 0.42 ? "tir" : q.arret ? "triste" : "joie"; a.b = t < l0; const pm = paume(Object.assign({}, a, { y: saute ? 0.72 : 0 }), 0, POSES[saute ? "saut" : "arme"]); r.o = { x: pm[0], y: pm[1], z: pm[2] }; r.L = Math.hypot(r.tx - r.o.x, r.o.z);
    const p = u > 0 ? pos(r, u) : null, stop = q.mur ? 0.42 : 1, gx = q.gx ? q.gx(Math.min(t, l0)) : 0, pg = q.pl ? [q.pl[0], q.pl[1], va(t, l0 + 0.1, l0 + vol)] : 0, T = []; if (u > 0) for (let i = 1; i < 10; i++) if (i / 10 < Math.min(u, stop) - 0.05) { const w = pos(r, i / 10); T.push([w.x, w.y, w.z]); }
    const m = [mel(v0[0], q.X, v), mel(v0[1], q.Y, v)], ds = [112, 104], gl = w => [ds[0] + w[0] * 16, ds[1] - (w[1] - 1) * 13], bord = q.mur && v > 0.6, or = q.or || "", w = pos(r, stop);
    return { v: q.v || [172, lob || q.haut ? 262 : 270, 0.68], A: [a], D: q.D, G: [q.g, gx, 0, pg], oeil: q.oeil ? [borne(m[0] * 0.8, -1, 1), 0.3] : null, b: p ? q.mur ? u < stop ? [p.x, p.y, p.z] : [w.x - 0.6 * (u - stop), Math.max(0.2, w.y - 3 * (t - l0 - vol * stop)), w.z + 1.2 * (t - l0 - vol * stop)] : q.arret && fin ? [q.pl[0], q.pl[1], GARDIENS[q.g].av + 0.3] : fin ? [q.X * 0.96, Math.max(0.2, r.ty - 3 * Math.pow(Math.max(0, t - l0 - vol), 2)), -0.45] : [p.x, p.y, p.z] : null, T: q.arret && fin ? null : T, filet: fin && !q.arret ? [t - l0 - vol, q.X, r.ty] : 0,
      J: t < l0 ? j : undefined, V: q.V, ombre: q.ombre, zone: q.zone, fant: q.fant ? q.fant(Math.min(t, l0 + vol)) : undefined, eclat: or, M: t < l0 + 0.12 ? [...m, bord ? FERME : t > l0 - 0.1 && !q.quand ? VU : ""] : null,
      F: t < l0 + 0.3 ? (w => ({ x: w[0], y: w[1] - (t < l0 ? 0 : 8), bas: t < l0, de: gl(v0) }))(gl(m)) : null, ok: t > l0 + vol * stop - 0.04 ? !q.arret : undefined, gagne: fin && !q.arret && t < l0 + vol + 0.4 ? [q.X, r.ty, 0, (t - l0 - vol) / 0.4] : null, mot: q.mot };
  });
  const REGLES = [
    n => [
      { titre: "Posez le doigt", texte: "Gardez-le posé : il s'élance, puis il saute.", dessin: scene(n, 2.8, t => { const e = va(t, 0.45, 0.95), w = entre(t, 0.9, 2.05), tire = t > 1.75, u = entre(t, 1.75, 2.1), a = { x: 0.5 - 0.5 * e, z: 7 - 1.5 * e, y: 3.4 * w * (1 - w), vz: t > 0.45 && t < 0.95 ? -4 : 0, b: !tire, moi: 1, nom: tire ? (w < 1 ? "tir" : "joie") : t > 0.9 ? "saut" : t > 0.7 ? "arme" : "porte" }, P0 = [0.4, 2.7, 5.6]; return { v: [176, 283, 0.6], A: [a], D: [[-1.6, 3.3], [1.5, 3.3]], G: ["butoir", 0], b: tire ? u < 1 ? enVol(P0, [1.1, 0.5, 0], u, 0) : [1.1, 0.3, -0.4] : null, filet: u >= 1 ? [t - 2.1, 1.1, 0.5] : 0, F: { x: mel(142, 128, va(t, 0, 0.35)), y: mel(112, 92, va(t, 0, 0.35)), bas: t > 0.4 && !tire } }; }) },
      { titre: "Glissez pour viser", texte: "Le viseur suit votre doigt dans le but.", dessin: tirs(n, [{ g: "butoir", X: 1.12, Y: 1.62, l0: 1.35, vise: [-0.9, 0.6], gx: () => -0.5, pl: [-0.6, 1.3] }, { g: "butoir", X: -1.12, Y: 0.4, l0: 1.35, vise: [0.9, 1.5], gx: () => 0.5, pl: [0.6, 1.3] }], 2.8) },
      { titre: "Levez au vert", texte: "Au sommet, la jauge est verte : levez le doigt.", dessin: tirs(n, [{ g: "butoir", X: 1.12, Y: 1.5, l0: 1.26, gx: () => -0.5, pl: [-0.4, 1.3] }, { g: "butoir", X: 0.9, Y: 1.4, gx: () => -0.2, quand: 0.24, pl: [0.85, 1.35], arret: 1 }], 2.6) },
      { titre: "Passez au joueur vert", texte: "Votre voie est fermée ? Touchez-le, puis tirez.", dessin: scene(n, 3, t => { const a = { x: -1.9, z: 6.1 }, c = { x: 1.8, z: 6.1 }, u = entre(t, 0.95, 1.4), D = [-1.6, -0.6, 0.4].map(x => [x, 3.3, "def"]), pris = u >= 1; a.b = u <= 0; c.b = pris; if (u > 0 && u < 1) a.nom = "passe"; if (!pris) c.nom = "appel"; return { A: [a, c], D, G: ["butoir", 0], S: [[1.8, 6.1, VU, 6]], b: u > 0 && u < 1 ? enVol(torse(a), torse(c), u) : null, T: u > 0 && u < 1 ? sillage(torse(a), torse(c), u) : null, de: u <= 0 ? [a.x, a.z - 0.3] : pris ? [c.x, c.z - 0.3] : null, F: t < 1.6 ? { x: mel(3, 1.9, va(t, 0.2, 0.7)), z: 6.1, h: 0.45, bas: t > 0.75 && t < 1.25 } : null, ok: pris ? true : undefined }; }) }],
    n => [
      { titre: "Visez hors de l'ombre", texte: "Dans l'ombre du mur, le tir est contré.", dessin: tirs(n, [{ g: "paravent", X: -1.05, Y: 1.4, x: 0.3, gx: () => 0.35, ombre: [[0, 1.5, 1.25]], D: [[0.75, 3.3, "mur"], [1.75, 3.3, "mur"]], pl: [0.2, 1.6] }, { g: "paravent", X: 0.75, Y: 0.55, x: 0.3, gx: () => -0.3, ombre: [[0, 1.5, 1.25]], D: [[0.6, 3.3, "mur"], [1.6, 3.3, "mur"]], mur: 1, arret: 1, pl: [-0.3, 1.6] }]) },
      { titre: "Enchaînez deux buts", texte: "Un tir spécial s'arme : il contourne tout le monde.", dessin: tirs(n, [{ g: "paravent", X: 1.1, Y: 1, genre: "roucoulette", or: "143,227,255", pl: [-0.7, 1.2] }, { g: "paravent", X: -0.9, Y: 1.6, genre: "lob", or: "143,227,255", pl: [0.6, 1.4] }]) }],
    n => [
      { titre: "Servez le pivot", texte: "Il est dans la défense : touchez-le, il tire de près.", dessin: scene(n, 3, t => { const a = { x: -2.3, z: 6.3 }, c = { x: 0.35, z: 3.9 }, u = entre(t, 0.7, 1.3), t2 = 1.75, w = entre(t, t2, t2 + 0.3); a.b = u <= 0; if (u > 0) a.nom = "passe"; c.b = u >= 1 && w <= 0; c.nom = w > 0 ? (w < 1 ? "tir" : "joie") : u >= 1 ? "arme" : "appel"; c.cap = u < 1 ? 2.5 : 0; c.moi = 1; return { A: [a, c], D: [[-2.3, 3.2], [-0.95, 3.2], [1.6, 3.2], [2.9, 3.2]], G: ["ventouse", 0, 1], S: [[c.x, c.z, VU, 5]], b: u > 0 && u < 1 ? enVol(torse(a), [0.35, 1.9, 3.9], u, 1) : w > 0 ? w < 1 ? enVol([0.6, 1.9, 3.7], [1.1, 1.3, 0], w, 0) : [1.1, 0.5, -0.4] : null, T: u > 0 && u < 1 ? sillage(torse(a), [0.35, 1.9, 3.9], u, 1) : null, filet: w >= 1 ? [t - t2 - 0.3, 1.1, 1.3] : 0, F: t < 1.35 ? { x: mel(1.6, 0.45, va(t, 0, 0.4)), z: mel(5.6, 4.3, va(t, 0, 0.4)), h: 0.3, bas: t > 0.42 && t < 0.8 } : null, ok: w >= 1 ? true : undefined }; }) },
      { titre: "Lobez Ventouse", texte: "Quand elle sort loin du but, visez haut : c'est un lob.", dessin: tirs(n, [{ g: "ventouse", x: -1.5, X: 0.9, Y: 1.7, genre: "lob", pl: [0.3, 1.9] }, { g: "ventouse", x: -1.5, X: 0.5, Y: 0.7, haut: 1, pl: [-0.2, 1.3], arret: 1 }]) }],
    n => [
      { titre: "Passez au joueur libre", texte: "Trois contre deux : l'un des vôtres est seul.", dessin: scene(n, 2.8, t => { const f = 1.3 * va(t, 0, 2.2), z = 7 - f, A = [-2.7, -0.4, 2.3].map(x => ({ x, z, vz: t < 2.2 ? -5 : 0 })), u = entre(t, 0.75, 1.3), D = [[-1.8, 3.9 - f * 0.6, "monte", 0, 0], [-0.1, 3.9 - f * 0.6, "monte", 0, 0]]; A[1].b = u <= 0; A[2].b = u >= 1; if (u < 1) A[2].nom = "appel"; return { v: [180, 288, 0.54], A, D, G: ["essuie", 0], S: [[2.3, z, VU, 5]], de: t > 0.5 ? [2.3, z - 0.3] : null, b: u > 0 && u < 1 ? enVol(torse(A[1]), torse(A[2]), u) : null, T: u > 0 && u < 1 ? sillage(torse(A[1]), torse(A[2]), u) : null, F: t < 1.5 ? { x: mel(3.4, 2.3, va(t, 0, 0.45)), z, h: 0.5, bas: t > 0.45 && t < 0.85 } : null, ok: u >= 1 ? true : undefined }; }) },
      { titre: "Tirez où il n'est plus", texte: "Essuie-glace balaie le but : visez le côté qu'il quitte.", dessin: tirs(n, [{ g: "essuie", X: -1.15, Y: 0.9, x: 0.4, gx: t => mel(-0.8, 0.75, va(t, 0, 0.62)), pl: [0.75, 1.1] }, { g: "essuie", X: 1.1, Y: 0.9, x: -0.6, gx: t => mel(0.8, -0.75, va(t, 0, 0.62)), pl: [-0.75, 1.1] }]) }],
    n => [
      { titre: "Contournez l'avancé", texte: "Il coupe les passes droites : passez par un autre.", dessin: scene(n, 4, t => { const bon = t < 2.1, q = bon ? t : t - 2.1, A = [{ x: -2.6, z: 5.7 }, { x: 0, z: 7.7 }, { x: 2.6, z: 5.7 }], P1 = A.map(torse), mur = [0, 1.5, 5.6], u = entre(q, 0.35, 0.8), w = entre(q, 0.95, 1.4); A[0].b = u <= 0; if (bon) { A[1].b = u >= 1 && w <= 0; A[2].b = w >= 1; } return { v: [180, 300, 0.49], A, D: [[-1.6, 3], [1.6, 3], [0, 5.3, !bon && u >= 1 ? "joie" : "monte"]], G: ["radar", 0], T: bon ? sillage(P1[0], P1[1], u * 1.1).concat(sillage(P1[1], P1[2], w * 1.1)) : sillage(P1[0], mur, u), b: bon ? u > 0 && u < 1 ? enVol(P1[0], P1[1], u) : w > 0 && w < 1 ? enVol(P1[1], P1[2], w) : null : u > 0 ? u < 1 ? enVol(P1[0], mur, u) : [0.35, 1.9, 5.7] : null, ok: bon ? (q > 0.95 ? true : undefined) : u >= 1 ? false : undefined }; }) },
      { titre: "Trompez Radar", texte: "Il suit le viseur : visez à gauche, finissez à droite.", dessin: tirs(n, [{ g: "radar", X: 1.15, Y: 1.1, x: -0.3, vise: [-1.1, 1.1], gx: t => mel(0, -0.75, va(t, 0, 0.35)), oeil: 1, pl: [0, 1.1] }], 2.4) }],
    n => [
      { titre: "Attendez le 2e vert", texte: "Il vrille : au second vert, le but compte double.", dessin: scene(n, 3.2, t => { const w = entre(t, 0.1, 1.9), l = 1.4, u = entre(t, l, l + 0.35), a = { x: -0.7, z: 5.4, y: 4 * 0.9 * w * (1 - w), cap: 6.283 * va(t, 0.62, 1.12), b: t < l, moi: 1, nom: t < l ? "saut" : t < l + 0.5 ? "tir" : "joie" }, un = Math.abs(t - 0.62) < 0.1, vu = t > 1.24; return { v: [174, 266, 0.68], A: [a], G: ["pieuvre", 0], J: t < l ? 0.8 * t / l : undefined, V: [[0.28, 0.42], [0.69, 0.82]], M: t < l + 0.1 ? [1, 1.6, vu || un ? VU : ""] : null, b: t < l ? null : u < 1 ? enVol([-0.3, 2.9, 5.2], [1, 1.6, 0], u, 0) : [1, Math.max(0.2, 1.6 - 3 * Math.pow(t - l - 0.35, 2)), -0.4], filet: u >= 1 ? [t - l - 0.35, 1, 1.6] : 0, F: { x: 128, y: t < l ? 98 : 90, bas: t < l }, mot: t < 0.8 ? "1" : "2", ok: u >= 1 ? true : undefined, gagne: u >= 1 && t < l + 0.75 ? [1, 1.6, 0, (t - l - 0.35) / 0.4] : null }; }) },
      { titre: "Visez sous la barre", texte: "Pieuvre reste en bas : le haut du but est à vous.", dessin: tirs(n, [{ g: "pieuvre", X: 1.1, Y: 1.72, pl: [0.7, 0.8] }, { g: "pieuvre", X: 0.85, Y: 0.3, pl: [0.85, 0.35], arret: 1 }]) }],
    n => [
      { titre: "Lobez en retombant", texte: "Attaque Lob : le vert arrive après le sommet.", dessin: tirs(n, [{ g: "ventouse", x: -1.2, X: 0.8, Y: 1.6, l0: 1.26, genre: "lob", quand: 0.7, V: [[0.6, 0.8]], pl: [0.2, 1.9] }, { g: "ventouse", x: -1.2, X: 1.1, Y: 0.5, gx: () => -0.3, pl: [0.1, 1.2] }]) },
      { titre: "Feintez le tir", texte: "Levez le doigt pendant l'élan : il saute pour rien.", dessin: scene(n, 3, t => { const e = va(t, 0.35, 0.8), w = entre(t, 0.82, 1.6), a = { x: 0.1, z: 6.9 - 1.1 * e, b: 1, moi: 1, nom: t > 0.6 && t < 1.15 ? "arme" : "porte", vz: t > 0.35 && t < 0.75 ? -4 : 0 }; return { A: [a], D: [[-2.1, 3.3], [0, 3.6, w > 0 && w < 1 ? "mur" : t > 1.6 ? "berne" : "def", w > 0 && w < 1 ? 3.2 * w * (1 - w) + 0.02 : 0], [2.1, 3.3]], G: ["ventouse", 0, 0.8], de: w > 0 && w < 1 ? [a.x, a.z - 0.3] : null, F: { x: 124, y: 94, bas: t > 0.3 && t < 0.8 }, ok: w > 0 ? true : undefined }; }) }],
    n => [
      { titre: "Visez la zone allumée", texte: "Lucarne x 3, coin x 2 : elle change sans arrêt.", dessin: tirs(n, [{ g: "butoir", X: 1.06, Y: 1.55, gx: () => -0.4, zone: [0.62, 1.45, 1.1, 1.92, "x3", "#FFD23E"], pl: [-0.4, 1.4] }, { g: "butoir", X: -1.06, Y: 0.45, gx: () => 0.4, zone: [-1.45, -0.62, 0.05, 0.9, "x2", "#FFD23E"], pl: [0.4, 1.4] }]) },
      { titre: "Regardez le gardien", texte: "Il change à chaque attaque : visez ce qu'il laisse.", dessin: tirs(n, [{ g: "paravent", X: 1.15, Y: 0.25, pl: [0.45, 1.5] }, { g: "pieuvre", X: -1.1, Y: 1.72, x: 0.5, pl: [-0.6, 0.8] }, { g: "ventouse", x: -1.5, X: 0.9, Y: 2.5, lob: 1, pl: [0.5, 1.9] }]) }],
    n => [
      { titre: "Évitez le fantôme", texte: "Il avale le tir : visez le côté qu'il quitte.", dessin: tirs(n, [{ g: "radar", X: -1.1, Y: 1.4, gx: () => 0.1, fant: t => mel(-0.6, 0.95, va(t, 0, 0.8)), pl: [0.3, 1.2] }, { g: "radar", X: 0.95, Y: 1.1, gx: () => -0.4, fant: t => mel(-0.4, 0.95, va(t, 0, 0.8)), pl: [0.4, 1.2], arret: 1 }]) },
      { titre: "Marquez à sept mètres", texte: "Faute sur vous : seul face au gardien, même geste.", dessin: tirs(n, [{ g: "radar", sept: 1, x: -0.3, z: 6, X: -1.15, Y: 0.4, pl: [0.5, 1.2], v: [180, 280, 0.6] }]) }],
    n => [{ titre: "Profitez de l'or", texte: "Ballon d'or : cinq secondes, le but compte double.", dessin: tirs(n, [{ g: "butoir", X: 1.12, Y: 1.5, gx: () => -0.5, or: "255,205,60", pl: [-0.4, 1.3], mot: "x2" }, { g: "essuie", X: -1.12, Y: 0.5, gx: () => 0.5, or: "255,205,60", pl: [0.4, 1.3], mot: "x2" }]) }],
    n => [{ titre: "Suivez 1, 2, 3", texte: "Séquence finie : une attaque de plus.", dessin: tirs(n, [{ g: "pieuvre", X: -1.06, Y: 1.55, zone: [-1.45, -0.62, 1.1, 1.92, "1", "#8FE3FF"], pl: [-0.4, 0.8] }, { g: "pieuvre", X: 1.06, Y: 0.45, gx: () => -0.5, zone: [0.62, 1.45, 0.05, 0.9, "2", "#8FE3FF"], pl: [0.2, 0.7] }, { g: "pieuvre", X: 0, Y: 1.6, gx: () => 0.5, zone: [-0.6, 0.6, 0.05, 1.92, "3", "#8FE3FF"], pl: [0.6, 0.8] }], 1.8) }],
    n => [
      { titre: "Poussez la barre", texte: "Un but vous avance, un raté vous fait reculer.", dessin: (ctx, L, H2, s) => { const t = s % 4.8, b = t < 2.4 ? va(t, 1.2, 1.6) : 1 - va(t, 3.6, 4); tirs(n, [{ g: "butoir", X: 1.12, Y: 1.5, gx: () => -0.5, pl: [-0.4, 1.3] }, { g: "butoir", X: 0.5, Y: 1.2, gx: () => 0.1, quand: 0.24, pl: [0.5, 1.2], arret: 1 }])(ctx, L, H2, s); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(8, 6, 108, 14, 7); ctx.fill(); ctx.fillStyle = O; ctx.beginPath(); ctx.roundRect(10, 8, 40 + 22 * b, 10, 5); ctx.fill(); ctx.fillStyle = VU; ctx.fillRect(108, 6, 4, 14); ctx.drawImage(cuir(), 42 + 22 * b, 5, 16, 16); } },
      { titre: "Évitez le marqué", texte: "Croix rouge à ses pieds : servez quelqu'un d'autre.", dessin: scene(n, 3, t => { const A = [{ x: 0, z: 6.7 }, { x: -2.5, z: 5.7 }, { x: 2.5, z: 5.7 }], u = entre(t, 0.75, 1.3), P1 = A.map(torse); A[0].b = u <= 0; if (u > 0) A[0].nom = "passe"; A[2].b = u >= 1; return { v: [180, 284, 0.55], A, D: [[-2.1, 4.7, "monte"], [-0.6, 3.1], [0.7, 3.1]], G: ["pieuvre", 0], S: [[-2.5, 5.7, FERME, 6], [2.5, 5.7, VU, 5]], croix: [-2.5, 5.7], b: u > 0 && u < 1 ? enVol(P1[0], P1[2], u) : null, T: u > 0 && u < 1 ? sillage(P1[0], P1[2], u) : null, de: u >= 1 ? [2.4, 5.4] : null, F: t < 1.6 ? { x: mel(1.4, 2.5, va(t, 0, 0.45)), z: 5.7, h: 0.4, bas: t > 0.45 && t < 0.85 } : null, ok: u >= 1 ? true : undefined }; }) }],
  ];
  // Au-delà des niveaux dessinés : la première carte du lieu où passe la tournée.
  const regles = n => { n = Math.max(0, Math.floor(n) || 0); return n < REGLES.length ? REGLES[n](n) : REGLES[tour(n).i](n).slice(0, 1); };

  // Le palier d'allègement atteint : le niveau suivant repart un cran au-dessus, pour ne pas ramer de nouveau deux secondes.
  let PALIER = 0;
  function jouer(el, opt) {
    const { cv, ctx: ecran, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, opt.elan), T = s.T, LI = LIEUX[T.lieu], EQ = EQUIPES[T.eq], police = "800 12px 'Bricolage Grotesque'"; let ctx = ecran, DEC = peindre(T.lieu, cv.width / W);   // ctx : l'écran, ou l'image d'un joueur le temps de la peindre
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), acquisGestes = opt.memoire = opt.memoire || {};
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le tir en suspension, handball. " + T.titre + ". " + T.objectif + ". Posez le doigt et gardez-le : élan et saut ; glissez pour viser, levez quand la jauge est verte. Touchez un partenaire pour lui passer le ballon. Au clavier : Espace tenue pour sauter, flèches pour viser, relâcher pour tirer ; flèches gauche et droite pour passer, flèche haut pour le pivot.");
    if (opt.espion) opt.espion(s, (x, y, z) => sous(OPT, () => proj(x, y, z)));   // pour le banc d'essai : l'état de la partie, en lecture
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { delete PEINTS[T.lieu]; if (!arrete) DEC = peindre(T.lieu, cv.width / W); }, () => {});
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, joie = 0, eclat = 0, eclatC = LI.lum, garde = 1, roule = 0, filetT = -9, filetX = 0, filetY = 1, bal = null, leger = Math.max(0, PALIER - 1), lent = 0, nImage = 0, avant = performance.now(), secousse = 0, multT = -9, multV = s.mult, coeurT = 0;
    const grains = [], ondes = [], confettis = [], trace = [], flocons = [], h = hasard(9), touches = {}; for (let i = 0; i < 46; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    let logoPret = false, BAL = ballon(null); const logo = new Image(); logo.onload = () => { logoPret = true; BAL = ballon(logo); }; logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const son = (f, ...a) => { try { if (window.PharmacoBilan && PharmacoBilan[f]) PharmacoBilan[f](...a); } catch (e) { } };
    const pastille = (t, x, y, px, fond, coul) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + px * 1.2; x = borne(x, l / 2 + 4, W - l / 2 - 4); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(x - l / 2, y - px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, x, y + 1, px, coul); };
    // Un mot en grand, cerné de violet, sans cartouche : il se lit sur tous les décors.
    const crier = (t, x, y, px, coul, e) => { ctx.save(); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width; if (l > W - 24) { px *= (W - 24) / l; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; } const m = Math.min(l, W - 24) / 2 + 8; x = borne(x, m, W - m); ctx.translate(x, y); ctx.scale(e || 1, e || 1); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.34; ctx.strokeText(t, 0, 0); ctx.fillStyle = coul; ctx.fillText(t, 0, 0); ctx.restore(); };
    const disque = (x, z, r, coul, bord, l) => { const p = proj(x, 0, z), a = proj(x, 0, z + r)[1], b = proj(x, 0, z - r)[1]; ctx.beginPath(); ctx.ellipse(p[0], (a + b) / 2, r * p[2], Math.max(1, (a - b) / 2), 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], (a + b) / 2, r * p[2], (a - b) / 2]; };

    /* --- La caméra : large pour lire le jeu, derrière le tireur dès l'élan, sur la cage pendant le vol --- */
    const TROISD = !T.qui.includes("ag"), LARGE = TROISD ? { si: 0.6, z1: 10, k0: 43, k1: 62, y0: 214, x: 0 } : { si: 0.6, z1: 10, k0: 37, k1: 54, y0: 208, x: 0 }, cam = Object.assign({}, LARGE), OPT = {}; let pres = 0;   // pres : de 0, vue large, à 1, derrière le tireur
    function cadrer(dt) {
      let v = LARGE, r = 5, p = 0; const a = s.A[s.por];
      if (a && /^(elan|saut|sept)$/.test(s.ph)) { const q = s.elan ? s.elan.p : { x: a.x, z: 7 }, bord = aile(a) && !s.sept, monte = s.ph === "saut" ? Math.exp(-Math.pow((s.tp - justes(s)[0][0]) / 0.2, 2)) : 0; p = 1; r = s.ph === "elan" ? 5.5 : 7; const pv = a.id === "pv" && !s.sept; v = { si: pv ? 0.8 : bord ? 0.66 : 0.5, z1: q.z, k0: (pv ? 57 : bord ? 50 : 63 - 4 * Math.abs(q.x)) + 3 * monte, k1: (bord ? 78 : pv ? 74 : 103 - 5 * Math.abs(q.x)) + 5 * monte, y0: pv ? 192 : bord ? 226 : 224, x: bord ? a.x * 0.6 : q.x * 0.7 }; }
      else if (s.tir && (s.ph === "vol" || s.ph === "res" && s.tp < 0.72)) { const t = s.tir, c = t.res === "contre"; p = 1; r = s.ph === "vol" ? 4.5 : 6; v = { si: 0.45, z1: t.o.z, k0: c ? 66 : 84, k1: c ? 110 : 142, y0: c ? 240 : 284, x: c ? t.bloc.x * 0.6 : t.tx * 0.45 }; }
      const k = 1 - Math.exp(-dt * r); let e = 0; for (const c in cam) { cam[c] += (v[c] - cam[c]) * k; e = Math.max(e, Math.abs(v[c] - cam[c]) * (c[0] === "x" || c === "si" ? 40 : 1)); } if (v === LARGE && e < 0.5) Object.assign(cam, LARGE); pres += (p - pres) * k; objectif(cam, OPT); if (secousse && !calme) OPT.CY += secousse * 5 * Math.sin(tv * 60);
    }
    /* --- Le fond : mur et public à leur place, puis le sol couché en perspective, et ses lignes --- */
    const KM = sous(REF, () => proj(0, 0, ZM)[2]); function mur(f) { const b = proj(0, 0, ZM), k = b[2] / KM, ky = k * OPT.CO / REF.CO; ctx.save(); ctx.translate(180 - OPT.X * b[2] - 180 * k, b[1]); ctx.scale(k, ky); ctx.translate(0, -YM); f(k); ctx.restore(); return b[1]; }
    // Vue large, caméra posée : le fond est gardé en image et recopié tel quel ; il n'est recomposé que lorsque la caméra bouge ou que le public saute.
    let POSE = null; function fondVivant() {
      const dy = calme ? 0 : joie * Math.abs(Math.sin(tv * 8.5)) * 5, fixe = cam.k0 === LARGE.k0 && cam.x === LARGE.x && !dy && !secousse; if (!fixe) { if (POSE) POSE.ok = 0; composer(dy); }
      else { const l = cv.width, ht = cv.height; if (!POSE) POSE = { c: toile(l, ht), ok: 0 }; if (POSE.c.width !== l || POSE.lg !== leger || POSE.dec !== DEC) { POSE.c.width = l; POSE.c.height = ht; POSE.ok = 0; POSE.lg = leger; POSE.dec = DEC; } if (!POSE.ok) { const e = ctx; ctx = POSE.c.getContext("2d", { alpha: false }); ctx.setTransform(l / W, 0, 0, l / W, 0, 0); composer(0); ctx = e; POSE.ok = 1; } ctx.imageSmoothingEnabled = false; ctx.drawImage(POSE.c, 0, 0, W, H); ctx.imageSmoothingEnabled = true; }
      mur(() => animer(calme ? 0 : tv));
    }
    function composer(dy) {
      const cote = (180 - OPT.X * proj(0, 0, ZM)[2]) - 180 * proj(0, 0, ZM)[2] / KM, bords = [cote > 0 ? -1 : 0, cote + 360 * proj(0, 0, ZM)[2] / KM < W ? 1 : 0], ym = mur(() => { for (const c of bords) if (c) { ctx.save(); ctx.translate(c < 0 ? 0 : 2 * W, 0); ctx.scale(-1, 1); ctx.drawImage(DEC.fond, 0, 0, W, DEC.HT); ctx.restore(); } ctx.drawImage(DEC.fond, 0, 0, W, DEC.HT); ctx.drawImage(DEC.foule, 0, -dy, W, DEC.HT); }), hs = leger > 1 ? 5 : leger ? 4 : 2, petit = leger ? DEC.petit || (DEC.petit = moitie(DEC.sol)) : null, SO = petit || DEC.sol, R0 = petit ? SOL.plan / 2 : SOL.plan, O2 = OPT;
      // Bande par bande : à chaque hauteur d'écran, sa profondeur et son échelle.
      const zDe = y => { const t = (O2.CY - y) / O2.F; return O2.ZC - O2.HC * (O2.CO + t * O2.SI) / (O2.SI - t * O2.CO); }; let z0 = zDe(ym); for (let y = ym; y < H; y += hs) { const z1 = zDe(y + hs), k = O2.F / Math.max(1, (O2.ZC - (z0 + z1) / 2) * O2.CO + O2.HC * O2.SI), l = W / k, x = O2.X - l / 2, a = (z0 + 3.2) * R0, b = Math.max(0.5, (z1 - z0) * R0); if (a + b < SO.height) ctx.drawImage(SO, (x + XS) * R0, Math.max(0, a), l * R0, b, 0, y, W, hs + 0.6); else { ctx.fillStyle = LI.tour[1]; ctx.fillRect(0, y, W, hs + 0.6); } z0 = z1; }
      ctx.save(); if (LI.nuit && !leger) { ctx.shadowColor = LI.ligne; ctx.shadowBlur = 14; } ctx.fillStyle = LI.ligne; const l = LI.sable ? 0.06 : 0.045, bande = Q => { ctx.beginPath(); Q.forEach((q, i) => { const p = proj(q[0], 0, q[1] - l); ctx[i ? "lineTo" : "moveTo"](p[0], p[1]); }); for (let i = Q.length - 1; i >= 0; i--) { const p = proj(Q[i][0], 0, Q[i][1] + l); ctx.lineTo(p[0], p[1]); } ctx.fill(); }, L6 = ARC6, lg = (a, b, c, d) => { tracer(ctx, [[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]]); ctx.fill(); };
      bande(L6); for (let i = 0; i < 44; i += 4) bande(L6.slice(i, i + 3).map(q => [q[0], q[1] + 3])); lg(-0.5, 0.5, 7 - l, 7 + l); lg(-0.12, 0.12, 4 - l, 4 + l); lg(-HW, HW, -l, l); lg(-HW - l, -HW + l, 0, 12.6); lg(HW - l, HW + l, 0, 12.6); ctx.restore(); if (!leger && pres < 0.85) faisceaux(0);
    }
    const moitie = c => { const q = toile(c.width / 2, c.height / 2); q.getContext("2d", { alpha: false }).drawImage(c, 0, 0, q.width, q.height); return q; }, ARC6 = arc().map(q => [q[0], q[2]]);

    /* --- Le sol vivant : voie libre, ombres, repères des joueurs --- */
    const VERT = "92,240,160", JAUNE = "255,214,90", ROUGE = "255,120,90", montre = () => T.aide > 0 || s.ph === "saut" || s.ph === "elan";
    // Le sol s'éclaire là où le tir passe, du ballon jusqu'au but ; pointillés rouges quand le mur ferme tout.
    function voie() {
      const a = s.A[s.por]; if (!a || s.vol || s.sept || s.cloche && s.ph !== "jeu" || !/^(jeu|elan|saut|entree)$/.test(s.ph) || !montre()) return; const p = s.elan ? s.elan.p : depart(s, a), Q = trous(s, a, p), ok = Q.o >= VOIE, c = ok ? VERT : Q.o > 0.25 ? JAUNE : ROUGE, n = pres > 0.5 ? 0.85 : 1; s.ouvVu = Q.o;
      ctx.save(); const y0 = proj(0, 0, 0)[1], y1 = proj(0, 0, p.z)[1]; if (ok || Q.o > 0.25) for (const [u, v] of Q.L) { const d = ctx.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, "rgba(" + c + "," + 0.62 * n + ")"); d.addColorStop(1, "rgba(" + c + "," + 0.3 * n + ")"); plan(ctx, [[p.x - 0.16, 0, p.z], [u, 0, 0], [v, 0, 0], [p.x + 0.16, 0, p.z]], d); }
      if (Q.o < VOIE && s.ph !== "entree") { const m = proj(p.x, 0, p.z), g = proj(p.x * 0.75, 0, 6.6); ctx.strokeStyle = "rgba(" + ROUGE + ",.95)"; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(g[0], g[1]); ctx.stroke(); } ctx.restore();
    }
    // L'ombre du mur dans la cage : dedans, le tir est contré. Puis ce que le niveau pose dans la cage : zone allumée, fantôme, séquence.
    function dansCage() {
      const coin = (x0, y0, x1, y1) => { tracer(ctx, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]); }, Z = /entree|jeu|elan|saut|sept/.test(s.ph) ? voulue(s) : null, u = calme ? 0.5 : 0.5 + 0.5 * Math.sin(tv * 3);
      if (Z) { coin(Z[0] + 0.05, Z[2] + 0.05, Z[1] - 0.05, Z[3] - 0.08); ctx.fillStyle = T.seq ? "rgba(143,227,255," + (0.3 + 0.14 * u) + ")" : "rgba(255,214,70," + (0.34 + 0.16 * u) + ")"; ctx.fill(); ctx.strokeStyle = T.seq ? "#8FE3FF" : "#FFE27A"; ctx.lineWidth = 3; ctx.stroke(); const p = proj((Z[0] + Z[1]) / 2, (Z[2] + Z[3]) / 2, 0); crier(T.seq ? String(s.si + 1) : "x" + Z[4], p[0], p[1], 13 + p[2] * 0.14, T.seq ? "#8FE3FF" : "#FFE27A"); }
      const a = s.A[s.por]; if ((s.ph === "saut" || s.ph === "elan") && !s.sept && a && !aile(a) && !s.spe && !s.cloche) { const S = ombres(s, s.elan.p); if (S.length) { ctx.save(); ctx.globalAlpha = pres; ctx.beginPath(); for (const q of S) { const x0 = Math.max(-BL, q[0]), x1 = Math.min(BL, q[1]); if (x1 - x0 < 0.04) continue; const A = proj(x0, 0, 0), B2 = proj(x1, 0, 0), D = proj(x1, q[2], 0), E = proj(x0, q[2], 0); ctx.moveTo(A[0], A[1]); ctx.lineTo(E[0], E[1]); ctx.lineTo(D[0], D[1]); ctx.lineTo(B2[0], B2[1]); ctx.closePath(); } ctx.fillStyle = "rgba(28,4,70,.62)"; ctx.fill(); ctx.clip(); const g0 = proj(-BL, 0, 0), g1 = proj(BL, BH, 0); ctx.strokeStyle = "rgba(255,120,90,.6)"; ctx.lineWidth = 2; ctx.beginPath(); for (let x = g0[0] - 140; x < g1[0]; x += 10) { ctx.moveTo(x, g0[1]); ctx.lineTo(x + 130, g1[1]); } ctx.stroke(); ctx.restore(); } }
      if (T.fantome && !s.sept && /entree|jeu|elan|saut|vol/.test(s.ph)) { const x = fantome(s), p = proj(x, 1.05, 0), e = p[2] * FANTOME, ht = p[2] * 0.95 * OPT.CO; ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = "rgba(255,80,70,.55)"; ctx.strokeStyle = "#FF5A45"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p[0] - e, p[1] + ht); ctx.lineTo(p[0] - e, p[1] - ht * 0.3); ctx.arc(p[0], p[1] - ht * 0.3, e, Math.PI, 0); ctx.lineTo(p[0] + e, p[1] + ht); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(p[0] + e - (i + 0.25) * e / 2, p[1] + ht * 0.68, p[0] + e - (i + 1) * e / 2, p[1] + ht); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C; for (const q of [-0.36, 0.36]) { ctx.beginPath(); ctx.ellipse(p[0] + q * e, p[1] - ht * 0.34, e * 0.2, e * 0.28, 0, 0, 6.3); ctx.fill(); } ctx.restore(); }
    }
    function ombre(p, k) {
      const o = LI.ombre, y0 = p.y || 0, u = 1.7 * k, a = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)), m = proj(p.x + o[0] * (u * 0.55 + y0), 0, p.z + o[1] * (u * 0.55 + y0)); ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + LI.teinte + "," + (LI.nuit ? 0.4 : 0.24) + ")"; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 5) { ctx.lineWidth = a[2] * 0.3 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(m[0], m[1]); ctx.stroke(); ctx.lineWidth = a[2] * 0.46 * k; ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(mel(m[0], b[0], 0.72), mel(m[1], b[1], 0.72)); ctx.stroke(); } disque(p.x, p.z, 0.4 * k * (1 - Math.min(0.45, y0 * 0.4)), "rgba(" + LI.teinte + "," + (0.42 - Math.min(0.2, y0 * 0.16)) + ")");
    }
    function reflet(p, c) { if (!LI.brille || leger) return; const a = proj(p.x, 0, p.z), l = a[2] * 0.5, ht = a[2] * 1.5; ctx.fillStyle = nu(c, 0.2); ctx.globalAlpha = LI.brille * 0.34; ctx.beginPath(); ctx.ellipse(a[0], a[1] + ht * 0.45, l * 0.5, ht * 0.5, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    // Une seule chose verte à la fois : votre voie si elle est libre, sinon le partenaire qui l'a. Une croix rouge : passe coupée ou joueur marqué.
    let LIBRES = []; const croix = (x, y, k) => { ctx.lineCap = "round"; for (const [l, c] of [[7, N], [3.6, "#FF5A45"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); } };
    function socles() {
      const a0 = s.A[s.por]; if (!/^(jeu|entree|elan|saut)$/.test(s.ph) || s.sept) return; const loin = 1 - pres, moi = libre(s, s.por), k = calme ? 1 : 1 + 0.06 * Math.sin(tv * 6); if (s.ph === "jeu" && !s.vol && nImage % 6 === 0 || LIBRES.length !== s.A.length) LIBRES = s.A.map((a, i) => i !== s.por && libre(s, i));
      if (loin > 0.05) { ctx.save(); ctx.globalAlpha = loin; s.A.forEach((a, i) => { if (i === s.por && !s.vol) return; const aide = T.aide === 2 && !s.vol || !!a.ap, vert = aide && !moi && LIBRES[i], danger = !s.vol && (a.colle || T.aide === 2 && !vert && risque(s, i) < T.coupe + 0.1); disque(a.x, a.z, 0.58 * (vert ? k : 1), "rgba(" + (vert ? VERT : "255,251,242") + "," + (vert ? 0.62 : 0.14) + ")", N, vert ? 6 : 3.6); disque(a.x, a.z, 0.58 * (vert ? k : 1), null, vert ? "#37E08B" : "rgba(255,251,242,.85)", vert ? 3.6 : 1.8); if (danger) { const p = proj(a.x + 0.62, 0, a.z); croix(p[0], p[1], 6); } }); ctx.restore(); }
      // Sous le porteur, un anneau qui se vide : le temps de son attaque.
      if (a0 && !s.vol) { const u = borne(1 - s.duree / (s.limite || T.passif), 0, 1), c = u > 0.45 ? "#FFFBF2" : u > 0.2 ? "#FF9A3D" : "#FF5A45", d = disque(a0.x, a0.z, 0.66, "rgba(236,119,57,.34)", N, 7); if (d) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(d[0], d[1], d[2], d[3], 0, -1.57, -1.57 + 6.283 * u); ctx.stroke(); } }
    }

    /* --- Dessiner un joueur --- */
    const pantin = (p, cap, j, o, mainB) => bonhomme({ ctx, LI, leger, z: 1, logo: logoPret ? logo : null }, p, cap, j, o, mainB);
    // Peindre treize joueurs à chaque image pèse sur la cadence : chacun est gardé en image, reposée à sa place à chaque image et repeinte une fois
    // sur trois (sur quatre quand l'appareil peine). Le porteur, le tireur et le gardien qui plonge sont toujours peints en direct. Hors champ : rien.
    const FIGURES = {}; let rang = 0;   // cadre d'une image, à la mesure du joueur : demi-largeur, au-dessus et au-dessous des pieds
    // Sur un appareil qui peine (deuxième palier), chaque pose n'est plus peinte qu'une fois : attitude, foulée, sens, orientation et regard arrondis.
    let POSEES = {}, nPosees = 0; function figurine(cle, p, cap, j, o, direct, pose) {
      const a = proj(p.x, p.y || 0, p.z), LX = Math.ceil(a[2] * (cle[0] === "g" ? 1.35 : 1.22)), HT = Math.ceil(a[2] * 2.6), BS = Math.ceil(a[2] * 0.7); if (a[0] < -LX || a[0] > W + LX || a[1] < 0 || a[1] > H + HT) return { tete: [-99, -99], k: 1 };
      if (direct) return pantin(p, cap, j, o); let e = Math.min(cv.width / W, 3), casier = FIGURES; if (pose) { casier = POSEES; cap = Math.round(cap * 2.5) / 2.5; cle += pose + cap + o.a + (o.gants || "") + (o.regard || "") + logoPret + (a[2] > 78 ? "g" : "p"); } const neuve = !casier[cle]; if (neuve && pose && ++nPosees > 420) { POSEES = casier = {}; nPosees = 1; } const f = casier[cle] || (casier[cle] = { c: toile(8, 8), e: 0, rang: rang++ });
      if (!f.e || !pose && ((nImage + f.rang) % (leger ? 4 : 3) === 0 || a[2] / f.k > 1.25)) { const l = Math.ceil(2 * LX * e), ht = Math.ceil((HT + BS) * e), avantC = ctx; if (f.c.width < l || f.c.height < ht || f.c.width > l * 1.8) { f.c.width = Math.ceil(l * 1.15); f.c.height = Math.ceil(ht * 1.15); } ctx = f.c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.c.width, f.c.height); ctx.setTransform(e, 0, 0, e, (LX - a[0]) * e, (HT - a[1]) * e); const q = pantin(p, cap, j, o); ctx = avantC; f.e = e; f.k = a[2]; f.L = [LX, HT, 2 * LX, HT + BS]; f.tete = [q.tete[0] - a[0], q.tete[1] - a[1]]; }
      const u = a[2] / f.k, [lx, h2, l, ht] = f.L; ctx.drawImage(f.c, 0, 0, l * f.e, ht * f.e, a[0] - lx * u, a[1] - h2 * u, l * u, ht * u); return { tete: [a[0] + f.tete[0] * u, a[1] + f.tete[1] * u], k: a[2] };
    }
    // La pose voulue, adoucie, puis la foulée quand il court. nom : une attitude, ou les seize nombres d'une pose déjà composée.
    function poser(p, nom, dt, vif, cap, posee) {
      let vx = p.vx || 0, vz = p.vz || 0; const faite = typeof nom !== "string", but = faite ? nom : POSES[nom].slice(); p.foul = (p.foul || h() * 6) + dt * (2.4 + Math.hypot(vx, vz) * 3.1); let ph = p.foul; p.poseC = "";
      if (posee && !faite) { const m = Math.hypot(vx, vz), a = Math.round(Math.atan2(vz, vx) / 1.5708); if (m < 0.6) vx = vz = 0; else { vx = 3 * Math.cos(a * 1.5708); vz = 3 * Math.sin(a * 1.5708); } ph = Math.floor(ph * 0.9549) % 6 / 0.9549; p.poseC = nom + (m < 0.6 ? "" : "c" + (a + 4) % 4 + ph.toFixed(1)); }
      const v = Math.hypot(vx, vz);
      if (!faite && v > 0.5 && !(p.y > 0.05) && !/saut|tir|bas/.test(nom)) foulee(but, nom, vx, vz, cap, ph);
      else if (!faite && !calme && !posee && /pret|def|garde|pivot|porte|hauts|bas|monte/.test(nom)) { const u = Math.sin(p.foul * 1.6) * 0.022; but[0] += u; but[5] += u * 1.6; but[8] += u * 1.6; }
      const j = p.j = p.j || but.slice(), k = posee ? 1 : 1 - Math.exp(-dt * (vif || 15)); for (let i = 0; i < 16; i++) j[i] += (but[i] - j[i]) * k; return j;
    }
    const regarder = (p, y) => { const b = proj(s.b.x, s.b.y, s.b.z), q = proj(p.x, 1.8 * AMPLE, p.z), l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, v = [(b[0] - q[0]) / l, (b[1] - q[1]) / l]; return leger > 1 ? [Math.round(v[0]), 0.5] : v; };
    const NUM = { ag: "5", rg: "9", dc: "10", rd: "13", ad: "7", pv: "4" };
    function attaquant(a, i, dt) {
      const por = i === s.por && !s.vol, tireur = i === s.por && /^(elan|saut|vol|res)$/.test(s.ph) && (s.elan || s.tir), marque = s.ph === "res" && s.tir && s.tir.res === "but"; let nom = "pret", vif = 15;
      // Les partenaires s'effacent quand la caméra passe derrière le tireur.
      const voile = i === s.por ? 1 : borne(1 - pres * 1.5, 0, 1); if (voile < 0.04) return;
      if (tireur && !s.tir && s.ph === "elan") { nom = poseElan(Math.min(1, s.tp / s.elan.T), s.tp / s.elan.T * 9.4); vif = 26; } else if (tireur && !s.tir) { nom = poseSaut(s.sept ? Math.min(0.42, s.tp / dureeSaut(s)) : s.tp / dureeSaut(s) / (s.T.vrille ? 1 : 1)); if (s.sept) { nom = POSES.arme.slice(); } vif = 24; }
      else if (tireur && s.tir) { const u = s.tr - (a.tirT || 0); if (a.y > 0.02 || u < 0.3) { nom = u < 0.09 ? TIR.fouet.slice() : melPose(TIR.fouet, TIR.suite, doux((u - 0.09) / 0.16)); vif = u < 0.09 ? 42 : 22; } else if (s.tr - (a.pose_ || 0) < 0.22) { nom = TIR.reception.slice(); vif = 24; } else { nom = marque ? "joie" : s.ph === "res" ? "triste" : "pret"; vif = 12; } }
      else if (por && s.feinte && s.t < s.feinte) { nom = "arme"; vif = 26; } else if (a.pose === "passe") { nom = "passe"; vif = 28; } else if (por && !s.tir) nom = "porte"; else if (a.ap) nom = "appel"; else if (a.id === "pv") nom = "pivot"; if (!tireur && s.ph === "res") { if (marque && s.tp > 0.12) { nom = "joie"; vif = 12; } else if (s.tp > 0.3 && !marque) { nom = "triste"; vif = 8; } }
      // Le porteur et les ailiers regardent le but ; les autres se tournent un peu vers le ballon.
      let cap = aile(a) ? (a.x < 0 ? 0.62 : -0.62) : a.id === "pv" ? (por || s.tir && i === s.por ? 0 : 2.5) : 0; if (!por && !aile(a) && a.id !== "pv" && s.ph === "jeu") cap = borne((s.b.x - a.x) * 0.16, -0.7, 0.7); if (s.sept && !por) cap = 0; const tourne = por && s.ph === "saut" && T.vrille && !s.sept; if (tourne) { const J = justes(s), u = (s.tp - J[0][0] - 0.06) / (J[1][0] - J[0][0] - 0.1); cap = 6.283 * doux(u); } a.cap = a.cap === undefined ? cap : tourne ? cap : a.cap + (cap - a.cap) * (1 - Math.exp(-dt * 11)); a.hop = nom === "joie" && !calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.26 : 0;
      const posee = leger > 1 && i !== s.por, j = poser(a, nom, dt, vif, a.cap, posee), q = { x: a.x, z: a.z, y: a.y + (a.hop || 0) }, vb = por && !s.tir && !s.vol; let bx = s.b.x, by = s.b.y, bz = s.b.z;
      // Le bras armé recule avec le ballon jusqu'au sommet ; ailleurs, la main rejoint le ballon.
      if (vb) { if (s.ph === "saut" && !s.sept) { const u = doux(s.tp / dureeSaut(s) / 0.3); bz += 0.4 * u; by -= 0.06 * u; } else if (s.ph === "elan") { const u = doux(s.tp / s.elan.T); by += 0.35 * u; bz += 0.3 * u; bx += 0.12 * u; } if (!tourne) { const c = Math.cos(a.cap), sn = Math.sin(a.cap), dx = (bx - q.x) / AMPLE, dy = (by - q.y) / AMPLE, dz = (bz - q.z) / AMPLE; j[7] = dx * c + dz * sn; j[8] = dy - 0.03; j[9] = dx * sn - dz * c; } }
      const O2 = { a: i === s.por ? O : "#F0925A", b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[(i * 3 + 1) % 4], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: "#26076D", num: NUM[a.id], logo: i === s.por ? 1.3 : 1, regard: [0, -0.5] }; if (voile < 1) { ctx.save(); ctx.globalAlpha = voile; } if (vb) pantin(q, a.cap, j, O2, () => balle(bx, by, bz, dt)); else figurine("a" + a.id, q, a.cap, j, O2, i === s.por && s.ph !== "jeu", posee && a.poseC); if (voile < 1) ctx.restore();
    }
    let MENACE = null; function defenseur(d, i, dt) {
      const saute = d.sautT !== undefined && s.t - d.sautT < 0.62, u = saute ? (s.t - d.sautT) / 0.62 : 0; d.y = saute ? 4 * 0.42 * u * (1 - u) : 0; const a = s.A[s.por], p = s.elan && s.elan.p, face = p ? Math.abs(mel(p.x, 0, 1 - d.z / Math.max(d.z + 0.1, p.z)) - d.x) : 9; let nom = "def", vif = 15; if (saute) { nom = "mur"; vif = 24; } else if (s.t < d.fige) { nom = "berne"; vif = 14; } else if (/elan|saut|vol/.test(s.ph) && !s.sept && face < 1.6 && a && !aile(a)) { nom = "mur"; vif = 13; } else if (d.prend && s.t - d.prend < 1) nom = "joie"; else if (d.av || d.colle || d.z > zone(d.x) + 1.1) nom = "monte"; if (s.ph === "res" && s.tp > 0.25) nom = s.tir && s.tir.res === "but" ? "triste" : "joie"; if (s.sept) nom = "pret";
      let but = nom; if (nom === "mur" && leger < 2) { but = POSES.mur.slice(); but[5] = but[8] = Math.min(2.08, T.hb / AMPLE / GABARIT); but[7] += (2.08 - but[5]) * 0.8; but[4] = -but[7]; }   // les mains montent aussi haut qu'elles contrent
      const cap = Math.PI + borne((s.b.x - d.x) * -0.09, -0.5, 0.5); d.cap = d.cap === undefined ? cap : d.cap + (cap - d.cap) * (1 - Math.exp(-dt * 9)); const voile = d.z > (p ? p.z : 99) - 0.2 ? borne(1 - pres * 1.5, 0, 1) : 1; if (voile < 0.04) return; const v0 = ctx.globalAlpha; ctx.globalAlpha = voile;
      figurine("d" + d.i, d, d.cap, poser(d, but, dt, vif, d.cap, leger > 1), { a: EQ[1], b: EQ[2], short: EQ[3], peau: PEAUX[(i * 5 + 2) % 4], coif: EQ[2], pied: EQ[3], num: String(2 + (i * 7) % 17), regard: regarder(d), fache: nom === "mur" || nom === "monte", K: GABARIT, gants: MENACE === d ? "#FF5A45" : undefined }, false, d.poseC); ctx.globalAlpha = v0;
      if (d.colle) { const m = proj(d.x, 0, d.z), q = proj(d.colle.x, 0, d.colle.z); ctx.save(); ctx.globalAlpha = 1 - pres; ctx.strokeStyle = "rgba(255,120,90,.9)"; ctx.lineWidth = 3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore(); }
    }
    const HABITS = { butoir: ["#8D93BF", "#FFFFFF"], paravent: ["#46B38E", "#EFFFF7"], ventouse: ["#E5648F", "#FFF0F5"], essuie: ["#4C9BDC", "#EAF6FF"], radar: ["#F0BE2C", N], pieuvre: ["#9464E0", "#F4EAFF"] };
    function gardien(dt) {
      const g = s.G, E = g.E; if (!E) return; const H2 = HABITS[g.k], q = { x: g.x, z: g.z, y: 0, vx: g.plonge ? 0 : g.vx, vz: 0, foul: g.foul, j: g.j }; let nom = E.garde === 1 ? "hauts" : E.garde === -1 ? "bas" : "garde", pl = null; if (g.plonge) { const r = g.plonge, u = doux((s.t - r.t - r.retard) / Math.max(0.09, r.T - r.retard)); pl = { u, r }; const dx = r.x - g.x, k = r.ok ? 1 : 0.62; q.x = g.x + dx * u * 0.5 * k; q.y = u > 0 && u < 1 || s.ph === "vol" ? Math.max(0, (r.y - 1.55)) * u * 0.55 * k : Math.max(0, (r.y - 1.55) * 0.55 * k * (1 - (s.tp || 0) * 3)); }
      const assis = s.ph === "res" && s.tp > 0.75; if (assis) nom = s.tir && s.tir.res === "but" ? "triste" : "joie"; const j = poser(q, nom, dt, 12, Math.PI, leger > 1 && !pl); g.foul = q.foul; g.j = j; let jj = j;
      if (pl && !assis) { jj = j.slice(); const u = pl.u, r = pl.r, K = AMPLE * GABARIT, dx = -(r.x - q.x) / K, dy = (r.y - q.y) / K, k = r.ok ? 1 : 0.86; detendre(jj, dx, dy, u, k); }
      ombre(q, 1.1); figurine("g" + g.k, q, Math.PI, jj, { a: H2[0], b: H2[1], short: H2[0], bas: H2[0], long: 1, peau: PEAUX[1], coif: H2[1] === N ? "#FFF3B8" : H2[1], chaus: H2[1], pied: "#FFFFFF", gants: "#FFF3B8", num: "1", regard: regarder(q), K: GABARIT, masque: "#FFFFFF" }, !!pl, q.poseC);
    }

    /* --- Le ballon --- */
    const eclair = () => s.or > 0 || s.tir && s.tir.or ? "255,205,60" : s.spe || s.tir && s.tir.spe ? "143,227,255" : "";
    function balle(x, y, z, dt) {
      const p = proj(x, y, z), r = Math.max(6.2, p[2] * 0.2), c = eclair(); if (LI.nuit || c) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], r * 3.4, c || "190,150,255", c ? 0.9 : 0.55); ctx.restore(); } if (c) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(calme ? 0 : tv * 1.6); ctx.fillStyle = "rgb(" + c + ")"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 1.12 : r * 1.6, a = i * 0.3927; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
      ctx.save(); ctx.translate(p[0], p[1]); ctx.save(); ctx.rotate(calme ? 0 : roule); ctx.drawImage(BAL, -r, -r, 2 * r, 2 * r); ctx.restore(); ctx.drawImage(lueur(), -r, -r, 2 * r, 2 * r); ctx.restore();
    }
    function balleLibre(dt) {
      if (!(s.vol || s.tir || bal)) { trace.length = 0; return; } const b = bal || s.b, p = proj(b.x, b.y, b.z), q = s.tir && !bal ? s.tir.q : 0; roule += dt * (s.tir ? 16 : 9); trace.push([b.x, b.y, b.z]); if (trace.length > 12) trace.shift(); void p;
      if (!calme && !bal) for (let i = 0; i < trace.length - 1; i++) { const m = proj(...trace[i]), c = s.tir ? eclair() || (q === 2 ? "92,240,160" : "255,190,110") : "255,255,255"; ctx.fillStyle = "rgba(" + c + "," + (s.tir ? 0.07 : 0.04) * i + ")"; ctx.beginPath(); ctx.arc(m[0], m[1], Math.max(6, m[2] * 0.2) * (0.35 + 0.05 * i), 0, 6.3); ctx.fill(); } balle(b.x, b.y, b.z, dt);
    }
    // Après l'arrivée, le ballon vit sa vie : dans le filet, repoussé, ou qui roule.
    function apresTir(dt) { if (!bal) return; bal.vy -= 9.8 * dt; bal.x += bal.vx * dt; bal.y += bal.vy * dt; bal.z += bal.vz * dt; if (bal.filet) { if (bal.z < -0.72) { bal.z = -0.72; bal.vz = 0; bal.vx *= 0.3; } bal.x = borne(bal.x, -BL + 0.2, BL - 0.2); } if (bal.y < 0.14) { bal.y = 0.14; bal.vy = Math.abs(bal.vy) * 0.5; bal.vx *= 0.8; bal.vz *= 0.8; } }
    function ombreBalle() { const b = bal || s.b, k = borne(1 - b.y / 6, 0.35, 1); disque(b.x, b.z, 0.2 * (1.3 - 0.4 * k), "rgba(" + LI.teinte + "," + 0.5 * k + ")"); }

    /* --- Viser, lever --- */
    const zonesV = () => { const d = dureeSaut(s); return justes(s).map(([t, k]) => [(t - REG.parfait * T.fen * k) / d, (t + REG.parfait * T.fen * k) / d]); }, auVert = () => s.ph === "saut" && qualite(s, cherche(s)) === 2;
    function viserJauger() {
      MENACE = null; if (s.ph !== "saut" && s.ph !== "elan") return; const a = s.A[s.por], m = s.cible, vert = auVert(), genre = genreDe(s), o = s.b; ctx.save(); ctx.globalAlpha = borne(pres * 1.6 - 0.3, 0, 1);
      if (!s.sept && !aile(a) && genre === "force") MENACE = coupeur(s, sommet(s), m.x, m.y); const pris = MENACE || T.fantome && !s.sept && Math.abs(m.x - fantome(s)) < FANTOME, r = { o: { x: o.x, y: o.y, z: o.z }, tx: m.x, ty: m.y, genre, zr: 2.6, cv: (m.x > s.G.x ? 1 : -1) * 0.85, L: Math.hypot(m.x - o.x, o.z) };
      // Le trajet promis, en pointillés, puis le viseur.
      if (s.ph === "saut") for (let i = 3; i <= 15; i++) { const w = pos(r, i / 16), p = proj(w.x, w.y, w.z); ctx.fillStyle = pris ? "#FF5A45" : genre === "force" ? "#FFFFFF" : "#8FE3FF"; ctx.strokeStyle = "rgba(38,7,109,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 2.7 - i * 0.05, 0, 6.3); ctx.stroke(); ctx.fill(); }
      const p = proj(m.x, m.y, 0); viseur(ctx, p[0], p[1], 12.5, pris ? "bloque" : vert ? "vert" : ""); if (genre !== "force" && s.spe) pastille({ lob: "lob", ras: "ras de terre", roucoulette: "roucoulette" }[genre], p[0], p[1] - 30, 12, N, "#8FE3FF");
      // La jauge, du côté opposé au ballon.
      const c = proj(a.x, a.y + 1.25, a.z), R0 = Math.min(84, c[2] * 0.8), sens = c[0] < R0 + 24 ? 1 : -1; if (vert && !calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, c[0], c[1], R0 * 1.5, "92,240,160", 0.2); ctx.restore(); } jauge(ctx, c[0] + (sens > 0 ? 30 : -4), c[1], R0, sens, zonesV(), s.ph === "saut" ? s.tp / dureeSaut(s) : 0, { x2: T.vrille });
      if (vert) { const b = proj(o.x, o.y - 0.06, o.z + 0.4); ctx.strokeStyle = "#37E08B"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(12, b[2] * 0.29), 0, 6.3); ctx.stroke(); } ctx.restore();
    }
    // Le multiplicateur, collé au porteur ; il saute quand il monte.
    function multiplicateur() {
      const a = s.A[s.por]; if (!a || s.vol) return; if (s.mult !== multV) { if (s.mult > multV) multT = tv; multV = s.mult; } if (s.mult <= 1 || s.ph === "vol") return; const res = s.ph === "res", p = res ? proj(0, BH + 0.2, 0) : pres > 0.5 ? proj(a.x, 0, a.z + 0.25) : proj(a.x + (a.x > 2 && pres < 0.5 ? -0.85 : 0.85), a.y + 0.55, a.z), e = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - (tv - multT) * 3), t = "x" + String(s.mult).replace(".", ","); crier(t, p[0], res ? proj(0, 0, 0)[1] + 30 : p[1], (15 + 2.4 * (s.mult - 1)) * (pres > 0.5 ? 1.25 : 1), s.mult >= 3 ? "#FFE27A" : "#8FE3FF", e);
    }
    // Un appel de balle : le partenaire lève la main, un chevron le montre.
    function appels() { if (pres > 0.5) return; for (const a of s.A) if (a.ap && !s.vol) { const p = proj(a.x, 2.85, a.z), y = p[1] - (calme ? 0 : 4 * Math.abs(Math.sin(tv * 7))); ctx.fillStyle = "#37E08B"; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(p[0] - 9, y - 10); ctx.lineTo(p[0] + 9, y - 10); ctx.lineTo(p[0], y + 2); ctx.closePath(); ctx.stroke(); ctx.fill(); } }
    // L'aide : un mot et un doigt, jusqu'au premier but, puis plus jamais de la partie.
    function aider() {
      if (clos || s.sept && s.ph !== "sept" || acquisGestes.handballBut && acquisGestes.handballPasse) return; const a = s.A[s.por]; if (!a) return; let t = "", x = 0, y = 0, bas = false;
      if (!acquisGestes.handballBut) { if (/jeu|sept/.test(s.ph) && !s.vol && (s.sept || libre(s, s.por) || T.n === 0)) { const p = proj(a.x, 0, a.z); t = tactile ? "Posez" : "Appuyez"; x = p[0]; y = p[1] + 44; } else if (s.ph === "saut" || s.ph === "elan") { bas = true; x = 250; y = 604; const v = auVert(); t = v ? (tactile ? "Levez !" : "Lâchez !") : s.ph === "saut" && s.tp > justes(s)[0][0] ? "" : "Glissez"; if (t === "Glissez" && !calme) x += 26 * Math.sin(tv * 4); } }
      if (!t && !acquisGestes.handballPasse && T.n > 0 && T.aide && s.ph === "jeu" && !s.vol && !libre(s, s.por)) { let m = -1; s.A.forEach((c, i) => { if (i !== s.por && LIBRES[i] && (m < 0 || c.ap)) m = i; }); if (m >= 0) { const p = proj(s.A[m].x, 0, s.A[m].z); t = "Passez"; x = p[0]; y = p[1] + 34; } } if (!t) return;
      const u = calme ? 0 : Math.abs(Math.sin(tv * 5)), r = bas ? 11 : 12 - 3 * u; ctx.fillStyle = "rgba(255,251,242," + (bas ? 1 : 0.85) + ")"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); crier(t, x, y + 27, 19, "#FFFFFF");
    }

    /* --- La vie du lieu et la lumière --- */
    // Ce qui bouge sur le mur du fond, dessiné à sa place sur le mur.
    function animer(w) {
      if (T.lieu === "neige") { const L = [R, Y, "#5CF0A0", "#8FE3FF", "#FF9AD8"]; ctx.save(); ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 24; i++) { const u = i / 23 * 2 % 1, x = i / 23 * W, y = 63 + 22 * (4 * u * (1 - u)) + 2, a = 0.55 + 0.45 * Math.sin(w * 1.8 + i * 1.7), c = L[i % 5]; ctx.fillStyle = c; ctx.globalAlpha = 0.5 + 0.5 * a; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 6.3); ctx.fill(); ctx.globalAlpha = 0.16 * a; ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.3); ctx.fill(); } ctx.restore(); }
      if (T.lieu === "plage") for (let i = 0; i < 24; i++) { const u = i / 24, y = 148 + u * (YM - 154), l = 14 * (0.5 + u * 1.8), a = 0.4 + 0.4 * Math.sin(w * 2.2 + i * 2.3); ctx.fillStyle = "rgba(255,232,160," + Math.max(0, a) + ")"; ctx.beginPath(); ctx.ellipse(180 + Math.sin(i * 5.1 + w * 0.6) * l * 0.6, y, l * (0.6 + 0.4 * Math.sin(i * 1.7 + w)), 0.8 + u, 0, 0, 6.3); ctx.fill(); }
      if (T.lieu === "toit") { ctx.save(); ctx.translate(76, 151); ctx.strokeStyle = "rgba(60,64,110,.55)"; ctx.lineWidth = 2; const a = Math.cos(w * 1.4); ctx.beginPath(); ctx.moveTo(-46 * a, 0); ctx.lineTo(46 * a, 0); ctx.stroke(); ctx.restore(); ctx.fillStyle = "rgba(255,60,50," + (0.45 + 0.45 * Math.sin(w * 3)) + ")"; ctx.beginPath(); ctx.arc(248, 80, 2.6, 0, 6.3); ctx.fill(); }
      if (T.lieu === "arene") { ctx.fillStyle = "#0A0330"; ctx.strokeStyle = "#7B5CFF"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(116, 120, 128, 34, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(123,92,255,.2)"; for (let y = 123; y < 152; y += 3) ctx.fillRect(119, y, 122, 1); texte(ctx, T.i > 8 ? "GRANDE FINALE" : "FINALE", 180, 137, T.i > 8 ? 9.4 : 11, "#FFE27A"); if (logoPret) for (const x of [131, 229]) { ctx.fillStyle = C; ctx.beginPath(); ctx.arc(x, 137, 9, 0, 6.3); ctx.fill(); ctx.drawImage(logo, x - 8.4, 128.6, 16.8, 16.8); } }
    }
    const cone = (x0, y0, x1, y1, l, c, a) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 3, y0); ctx.lineTo(x0 + 3, y0); ctx.lineTo(x1 + l, y1); ctx.lineTo(x1 - l, y1); ctx.fill(); };
    function lumiere() {
      const w = calme ? 0 : tv; if (eclat > 0.01) { const g = proj(0, 1, 0); ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, g[0], g[1], leger ? 170 : 330, eclatC, 0.24 * eclat); ctx.restore(); } temps(w);
    }
    // Faisceaux et halos du lieu : flous par nature, peints dans une petite image, ils s'ajoutent au fond d'un seul coup, accrochés au mur ; ils s'effacent quand la caméra s'approche.
    let LUM = null; function faisceaux(w) {
      if (!LUM) LUM = toile(W / 2, H / 2); if (!LUM.fait) { const e = ctx; ctx = LUM.getContext("2d"); ctx.setTransform(0.5, 0, 0, 0.5, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = "lighter"; baigner(w); ctx = e; LUM.fait = 1; } ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = borne(1.2 - pres * 1.4, 0, 1); mur(() => ctx.drawImage(LUM, 0, 24, W / 2, 206, 0, 48, W, 412)); ctx.restore();
    }
    function baigner(w) {
      if (T.lieu === "gymnase") for (let i = 0; i < 4; i++) cone(50 + i * 86, 84, 126 + i * 92, 460, 44, "255,240,190", 0.16); if (T.lieu === "quai") for (const x of [66, 184, 302]) cone(x, 60, x + (x - 180) * 0.15, 460, 71, "255,180,80", 0.2);
      if (T.lieu === "arene") for (let i = 0; i < 5; i++) cone(20 + i * 80, 52, 180 + (i - 2) * 50 + 20 * Math.sin(w * 0.5 + i), 460, 42, i % 2 ? "255,240,200" : "190,160,255", 0.14); if (T.lieu === "neon") [["255,60,170", 60], ["70,240,225", 180], ["123,92,255", 300]].forEach(([c, x], i) => cone(x, 52, x + 64 * Math.sin(w * 0.5 + i * 2), 460, 38, c, 0.17));
      if (T.lieu === "plage") halo(ctx, 180, 150, 240, "255,150,70", 0.32); if (T.lieu === "toit") halo(ctx, 322, 140, 250, "255,200,130", 0.34); if (T.lieu === "blanche") halo(ctx, 180, 60, 260, "225,245,255", 0.14);
    }
    function temps(w) {
      if (calme) return; const nb = leger ? 14 : 46;
      if (T.lieu === "neige") { ctx.fillStyle = "rgba(255,255,255,.9)"; const f2 = T.i > 8 ? 3.4 : 1; for (let i = 0; i < nb; i++) { const f = flocons[i]; ctx.beginPath(); ctx.arc((f[0] + w * 26 * (f2 - 1) + 16 * Math.sin(w * 0.8 + f[3]) + W * 9) % W, (f[1] + w * 30 * f[2] * (1 + f2 * 0.2)) % H, f[2] * (T.i > 8 ? 1.2 : 1), 0, 6.3); ctx.fill(); } }
      else if (T.lieu === "quai") { const fort = T.i > 8; ctx.strokeStyle = "rgba(200,220,255," + (fort ? 0.4 : 0.28) + ")"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < nb; i++) { const f = flocons[i], y = (f[1] + w * 620 * (0.7 + f[2] * 0.2)) % H, x = (f[0] + y * (fort ? -0.3 : -0.1) + W) % W; ctx.moveTo(x, y); ctx.lineTo(x - (fort ? 5 : 1.6), y + 15); } ctx.stroke(); }
      else if (T.lieu === "gymnase") { ctx.fillStyle = "rgba(255,246,210,.55)"; for (let i = 0; i < nb; i++) { const f = flocons[i]; ctx.beginPath(); ctx.arc((f[0] + w * 4 * f[2]) % W, 60 + (f[1] * 0.7 + 10 * Math.sin(w * 0.6 + f[3])) % 400, f[2] * 0.55, 0, 6.3); ctx.fill(); } }
      else if (T.lieu === "arene") for (let i = 0; i < 4; i++) { ctx.fillStyle = "rgba(200,180,255,.05)"; ctx.beginPath(); ctx.ellipse((i * 120 + w * 10) % (W + 200) - 100, 220 + i * 60, 110, 22, 0, 0, 6.3); ctx.fill(); }
    }
    function etincelles(dt) {
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.vy -= 7 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.a -= dt / g.d; if (g.a <= 0 || g.y < 0) { grains.splice(i, 1); continue; } const p = proj(g.x, g.y, g.z); ctx.fillStyle = "rgba(" + g.c + "," + Math.min(1, g.a * 1.4) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.7, p[2] * g.r), 0, 6.3); ctx.fill(); }
      for (let i = ondes.length - 1; i >= 0; i--) { const o = ondes[i]; o.t += dt; const u = o.t / o.d; if (u >= 1) { ondes.splice(i, 1); continue; } const p = proj(o.x, o.y, o.z); ctx.strokeStyle = "rgba(" + o.c + "," + (1 - u) * 0.9 + ")"; ctx.lineWidth = 3.2 * (1 - u) + 0.6; if (o.y < 0.2) disque(o.x, o.z, o.r * doux(u) + 0.15, null, ctx.strokeStyle, ctx.lineWidth); else { ctx.beginPath(); ctx.arc(p[0], p[1], p[2] * (0.25 + o.r * doux(u)), 0, 6.3); ctx.stroke(); if (o.etoile) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], p[2] * 1.6, o.c, 0.55 * (1 - u)); ctx.restore(); for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r1 = p[2] * (0.4 + o.r * u), r2 = r1 + p[2] * 0.4 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1); ctx.lineTo(p[0] + Math.cos(a) * r2, p[1] + Math.sin(a) * r2); ctx.stroke(); } } } }
    }
    const gerbe = (x, y, z, n, c, v, d) => { if (calme || leger) n = Math.min(n, 4); for (let i = 0; i < n; i++) { const a = h() * 6.3, w = v * (0.3 + h() * 0.7); grains.push({ x, y: y + 0.05, z, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: 0.8 + h() * v * 1.1, a: 1, d: d || 0.7, r: 0.025 + h() * 0.04, c }); } };

    /* --- En haut : buts et attaques restantes, rien d'autre --- */
    function tableau() {
      ctx.fillStyle = "rgba(28,5,85,.78)"; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 32, 16); ctx.fill(); const ok = s.passe; let x1 = 0;
      if (T.corde) { const x0 = 22, l = 112, n = T.but, v = borne(s.corde, -3, n), X = q => x0 + l * (q + 3) / (n + 3); ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.beginPath(); ctx.roundRect(x0, 18, l, 12, 6); ctx.fill(); ctx.fillStyle = ok ? "#5CF0A0" : v >= 0 ? O : "#FF5A45"; ctx.beginPath(); ctx.roundRect(x0, 18, Math.max(8, X(v) - x0), 12, 6); ctx.fill(); ctx.fillStyle = C; ctx.fillRect(X(0) - 1, 14, 2, 20); ctx.drawImage(BAL, X(v) - 8, 16, 16, 16); x1 = x0 + l + 10; }
      else { ctx.drawImage(BAL, 15, 15, 18, 18); texte(ctx, s.buts + "", 40, 25, 22, ok ? "#5CF0A0" : Y, "left"); ctx.font = "800 22px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(s.buts + "").width; texte(ctx, "/ " + T.but, 45 + l, 26, 14, C, "left"); x1 = 96 + l * 0.5; if (ok) { ctx.strokeStyle = "#5CF0A0"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(x1 - 12, 24); ctx.lineTo(x1 - 7, 29); ctx.lineTo(x1 + 2, 19); ctx.stroke(); x1 += 8; } }
      // Une pastille par attaque : but, perdue, en cours, à venir.
      const n = s.attMax, pas0 = Math.min(18, (W - 26 - x1) / n); for (let i = 0; i < n; i++) { const x = W - 24 - (n - 1 - i) * pas0, f = s.faits[i], r = pas0 * 0.36; ctx.beginPath(); ctx.arc(x, 24, r, 0, 6.3); ctx.fillStyle = f ? f > 1 ? "#FFD23E" : "#5CF0A0" : f === 0 ? "rgba(226,84,63,.9)" : "rgba(255,251,242,.92)"; if (f === undefined && i > s.faits.length) ctx.fillStyle = "rgba(255,251,242,.34)"; ctx.fill(); if (f === undefined && i === s.faits.length) { ctx.strokeStyle = O; ctx.lineWidth = 2.6; ctx.stroke(); } ctx.strokeStyle = N; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); if (f) { ctx.moveTo(x - r * 0.45, 24); ctx.lineTo(x - r * 0.05, 24 + r * 0.42); ctx.lineTo(x + r * 0.5, 24 - r * 0.42); ctx.stroke(); } else if (f === 0) { const k = r * 0.36; ctx.moveTo(x - k, 24 - k); ctx.lineTo(x + k, 24 + k); ctx.moveTo(x + k, 24 - k); ctx.lineTo(x - k, 24 + k); ctx.stroke(); } }
    }
    function motVif() { const m = s.mot; if (!m || clos) return; const t = s.tr - m.t0, d = m.c === 0 ? 0.7 : 1.05; if (t > d) return; const p = proj(m.x, m.y, m.z), e = calme ? 1 : t < 0.12 ? 0.6 + 4.2 * t : 1.1 - Math.min(0.1, (t - 0.12) * 0.8); ctx.save(); ctx.globalAlpha = borne((d - t) * 6, 0, 1); crier(m.t, p[0], borne(p[1] - (calme ? 0 : 10 * t), 64, 590), m.c === 2 ? 32 : m.c < 0 ? 26 : 22, m.c === 2 ? "#FFE27A" : m.c === 1 ? "#5CF0A0" : m.c < 0 ? "#FF9C86" : "#FFFFFF", e); ctx.restore(); }
    // Le ballon d'or : un anneau de cinq secondes autour du ballon.
    function minuteOr() { if (!(s.or > 0) || s.vol || !/entree|jeu|elan/.test(s.ph)) return; const p = proj(s.b.x, s.b.y, s.b.z), r = Math.max(17, p[2] * 0.42); for (const [l, c] of [[7, N], [4, "#FFD23E"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(p[0], p[1], r, -1.57, -1.57 + 6.283 * s.or / 5); ctx.stroke(); } }

    /* --- L'ancienne fiche, pour la page d'essai seulement --- */
    function fiche() { ctx.fillStyle = "rgba(12,2,46,.62)"; ctx.fillRect(0, 0, W, H); const t0 = calme ? 1.2 : tv; REGLES[0](0).slice(0, 4).forEach((c, i) => { const x = 14 + (i % 2) * 170, y = 70 + (i >> 1) * 206; ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, y, 162, 176, 12); ctx.fill(); ctx.save(); ctx.translate(x + 1, y + 1); ctx.beginPath(); ctx.roundRect(0, 0, 160, 120, 11); ctx.clip(); const a = ctx; c.dessin(a, 160, 120, t0); ctx.restore(); texte(ctx, c.titre, x + 81, y + 148, 13, N); }); crier(tactile ? "Touchez : coup d'envoi" : "Clic ou Espace : coup d'envoi", 180, 540, 20, Y); }

    /* --- Les commandes --- */
    let doigt = null; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    // Le partenaire touché : le plus proche du doigt, du pied à la tête, s'il est assez près et plus près que le porteur.
    function partenaire(p) { let m = -1, e = 36; s.A.forEach((a, i) => { const b = sous(OPT, () => proj(a.x, 0, a.z)), c = sous(OPT, () => proj(a.x, 1.9 * AMPLE, a.z)), y = borne(p.y, c[1], b[1]), d = Math.hypot(p.x - b[0], (p.y - y) * 0.9) + (i === s.por && !s.vol ? 2 : 0) + (a.id === "pv" ? 5 : 0); if (d < e) { e = d; m = i; } }); return m === s.por && !s.vol ? -1 : m; }
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos || doigt || e.button > 0) return; if (s.ph === "fiche") { if (tv > 0.4) lancer(s); return; } const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } const i = /^(jeu|entree)$/.test(s.ph) && pres < 0.6 ? partenaire(p) : -1; if (i >= 0) passer(s, i, true); else appuyer(s); doigt = { id: e.pointerId, x: p.x, y: p.y }; };
    // Quarante-huit pixels de glissé pour un mètre dans le but : un coin est à une largeur de pouce.
    const bouge = e => { if (!doigt || doigt.id !== e.pointerId) return; const p = pt(e); if (s.ph === "saut" || s.ph === "elan") viser(s, s.mire.x + (p.x - doigt.x) / 48, s.mire.y - (p.y - doigt.y) / 44); doigt.x = p.x; doigt.y = p.y; };
    const enHaut = e => { if (!doigt || doigt.id !== e.pointerId) return; doigt = null; lacher(s); };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }; let espace = false;
    // Au clavier : le voisin de gauche ou de droite, le pivot, la passe la plus longue.
    function versFleche(k) { const de = s.vol ? s.vol.vers : s.por, a = s.A[de]; if (!a) return; if (k === "ArrowUp") { const i = s.A.findIndex(q => q.id === "pv"); if (i >= 0) passer(s, i); return; } let m = -1, e = k === "ArrowDown" ? 0 : 99; s.A.forEach((q, i) => { if (i === de || q.id === "pv") return; const d = q.x - a.x; if (k === "ArrowDown") { if (Math.abs(d) > e) { e = Math.abs(d); m = i; } } else if ((k === "ArrowLeft" ? -d : d) > 0.2 && Math.abs(d) < e) { e = Math.abs(d); m = i; } }); if (m >= 0) passer(s, m); }
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; if (s.ph === "fiche") { if (esp && tv > 0.4) lancer(s); return; } if (esp) { if (!espace) { espace = true; appuyer(s); } return; } touches[k] = 1; if (/^(jeu|entree)$/.test(s.ph) && !espace) versFleche(k); };
    const leve = e => { delete touches[e.key]; if ((e.key === " " || e.key === "Enter") && espace) { espace = false; lacher(s); } }, lache = () => { for (const k in touches) delete touches[k]; if (doigt || espace) { doigt = null; espace = false; lacher(s); } }, non = e => e.preventDefault();
    const EC = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]], EF = [["keydown", enfonce], ["keyup", leve], ["blur", lache]]; for (const [t, f] of EC) cv.addEventListener(t, f); for (const [t, f] of EF) window.addEventListener(t, f); const retirer = () => { for (const [t, f] of EC) cv.removeEventListener(t, f); for (const [t, f] of EF) window.removeEventListener(t, f); };
    function commandes(dt) { if (s.ph !== "saut" && s.ph !== "elan") return; const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dy = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); if (dx || dy) viser(s, s.mire.x + dx * 2.6 * dt, s.mire.y + dy * 2.2 * dt); }

    /* --- Une image --- */
    function dessiner(dt) {
      nImage++; tv += dt; if (tv > garde) { garde = tv + 1.5; if (POSE && POSE.ok && perdu(POSE.c, 90, 90)) POSE.ok = 0; if (perdu(DEC.fond, 300, DEC.fond.height - 40) || perdu(DEC.sol, 300, 300)) { delete PEINTS[T.lieu]; DEC = peindre(T.lieu, cv.width / W); } if (perdu(BAL, 64, 64)) BAL = ballon(logoPret ? logo : null); if (LUEUR && perdu(LUEUR, 64, 5)) LUEUR = null; } eclat = Math.max(0, eclat - dt * 1.3); joie = Math.max(0, joie - dt * 0.75); secousse = Math.max(0, secousse - dt * 3); cadrer(dt); apresTir(dt); const dj = dt * (s.ph === "saut" ? Math.max(0.6, allure(s)) : 1);
      CAM = OPT; ctx.save(); ctx.fillStyle = LI.tour[1]; ctx.fillRect(0, 0, W, H); fondVivant();
      if (s.A.length) {
        filets({ ctx, LI }, tv - filetT, filetX, filetY); dansCage(); voie(); socles(); for (const d of s.D) { if (pres > 0.5 && (s.elan || s.tir) && d.z > (s.elan ? s.elan.p.z : s.tir.o.z) - 0.2) continue; reflet(d, EQ[1]); ombre(d, 1.05); } s.A.forEach((a, i) => { if (i !== s.por && pres > 0.5) return; reflet(a, O); ombre(a, 1); }); if (s.vol || s.tir || bal) ombreBalle();
        const Q = s.D.map((d, i) => [d.z, () => defenseur(d, i, dj)]).concat(s.A.map((a, i) => [a.z, () => attaquant(a, i, dj)])); Q.push([s.G.z, () => gardien(dj)]); if (s.vol || s.tir || bal) Q.push([(bal || s.b).z, () => balleLibre(dt)]); Q.sort((a, b) => a[0] - b[0]); for (const q of Q) q[1](); etincelles(dt); appels(); minuteOr(); viserJauger();
      }
      ctx.restore(); ctx.save(); lumiere(); const urgent = s.ph === "jeu" && !s.vol && s.limite && s.limite - s.duree < 3 && s.geste; if (urgent || pres > 0.3 && !leger) { const a = urgent ? 0.26 : Math.min(0.3, pres * 0.3), g = ctx.createRadialGradient(180, 320, 190, 180, 320, 400), c = urgent ? "216,64,43" : LI.teinte; g.addColorStop(0, "rgba(" + c + ",0)"); g.addColorStop(1, "rgba(" + c + "," + a + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } if (urgent && tv - coeurT > 1) { coeurT = tv; son("coeur"); }
      if (s.A.length && s.ph !== "fiche") { multiplicateur(); aider(); motVif(); } for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(tv * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(tv * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(tv * 5 + c[4])) + 0.6); ctx.restore(); } ctx.restore();
      if (s.ph === "fiche") { fiche(); return; } tableau(); if (clos) crier(s.reussi ? "Lot libéré !" : "Lot refusé", 180, 180, 38, s.reussi ? "#5CF0A0" : "#FF9C86");
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, x, y, z, q } = e, or = "255,224,110", bl = "255,255,255";
        if (nom === "coup") bal = null; else if (nom === "passe" || nom === "course") { ondes.push({ x, y, z, t: 0, d: 0.4, r: nom === "course" ? 0.8 : 0.5, c: nom === "course" ? "92,240,160" : bl }); vib("tic"); } else if (nom === "recu") { ondes.push({ x, y, z, t: 0, d: 0.3, r: 0.4, c: bl }); acquisGestes.handballPasse = 1; }
        else if (nom === "elan") gerbe(x, 0, z, 4, LI.grain, 1); else if (nom === "saut") { gerbe(x, 0, z, 12, LI.grain, 1.6); ondes.push({ x, y: 0, z, t: 0, d: 0.45, r: 0.8, c: bl }); vib("tic"); } else if (nom === "feinte") { gerbe(x, 0, z, 6, LI.grain, 1.4); vib("ok"); }
        else if (nom === "tir") { trace.length = 0; ondes.push({ x, y, z, t: 0, d: 0.4, r: q === 2 ? 0.8 : 0.5, c: q === 2 ? "92,240,160" : bl, etoile: q === 2 && !calme }); vib("coup"); }
        else if (nom === "but") { const r = s.tir; acquisGestes.handballBut = 1; bal = { x, y, z: 0, vx: (r.tx - r.o.x) * 0.5, vy: 0.5, vz: r.genre === "lob" ? -3.4 : -8, filet: 1 }; filetT = tv; filetX = r.tx; filetY = r.ty; joie = 1; eclat = calme ? 0 : q === 3 ? 0.95 : 0.7; eclatC = q === 3 ? or : LI.lum; ondes.push({ x, y, z: 0, t: 0, d: 0.6, r: 1.1, c: or, etoile: !calme }); gerbe(x, y, 0, q === 3 ? 30 : 16, "255,214,80", 2.6, 0.9); if (!calme) secousse = q === 3 ? 0.5 : 0.25; son("serie", s.serie - 1); vib(q === 3 ? "boum" : "bravo"); }
        else if (/arret|contre|poteau|fantome/.test(nom)) { const sg = x > (nom === "arret" ? s.G.x : 0) ? 1 : -1; bal = { x, y, z: Math.max(z, 0.1), vx: sg * (1.6 + h() * 2), vy: 1.6 + h(), vz: nom === "contre" ? 3.6 : 3 + h() * 2 }; ondes.push({ x, y, z, t: 0, d: 0.45, r: 0.7, c: "255,140,110", etoile: !calme }); if (nom === "poteau") { secousse = calme ? 0 : 0.3; son("note", 1200, 0, 0.3, 0.12, "triangle"); } vib("rate"); }
        else if (nom === "dehors") { const r = s.tir; bal = { x, y, z: -0.2, vx: (r.tx - r.o.x) * 0.8, vy: 0.6, vz: -5 }; vib("rate"); } else if (nom === "coupe") { bal = null; ondes.push({ x, y, z, t: 0, d: 0.45, r: 0.8, c: "255,140,110" }); vib("rate"); } else if (nom === "siffle") { bal = null; vib(s.sept ? "bravo" : "rate"); }
      }
      if (bal && !/res|vol/.test(s.ph)) bal = null;
    }
    // Paliers d'allègement : moins de pixels, ni faisceaux ni reflets, joueurs repeints moins souvent, puis tirés d'une bibliothèque de poses. La taille à l'écran ne change pas.
    const FIN = [9, 1.6, 1.25, 1]; function finesse() { const m = Math.min(FIN[leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ecran.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
    if (!opt.fiche) lancer(s); if (opt.onScore) { direct = 0; opt.onScore(0); }
    // Temps réel : un appareil lent joue à la même vitesse, par petits pas fixes ; sous 40 images par seconde pendant 2 s, le décor s'allège.
    const arret = boucle(() => {
      const t = performance.now(), dt = Math.min(0.5, Math.max(0, (t - avant) / 1000)); avant = t; if (leger < 3 && dt < 0.5) { lent = dt > 0.025 ? lent + dt : Math.max(0, lent - dt * 2); if (lent > (leger ? 1.2 : 2)) { lent = 0; PALIER = ++leger; } } finesse();
      if (!clos) {
        for (let r = dt; r > 0; r -= 1 / 60) { const q = Math.min(r, 1 / 60); commandes(q); pas(s, q); } reagir(); if (opt.onScore) { const v = score(s); if (v > direct) { direct = v; opt.onScore(v); } }
        if (s.fini) {
          clos = true; lache(); const st = s.stats; if (s.reussi) { joie = 1.6; vib("bravo"); if (!calme) for (let i = 0; i < 60; i++) confettis.push([h() * W, -h() * 300 + 40, TENUES[i % 8], 90 + h() * 90, h() * 6.3]); } else vib("fin");
          const detail = [T.vrille ? pl(s.buts, "point", "points") + " en " + s.faits.length + " attaques" : pl(st.buts, "but", "buts") + " en " + s.faits.length + " attaques", st.parfaits ? pl(st.parfaits, "lâcher parfait", "lâchers parfaits") : "", st.coins ? pl(st.coins, "coin ou lucarne", "coins ou lucarnes") : "", st.trompes ? pl(st.trompes, "gardien trompé", "gardiens trompés") : "", st.postes ? pl(st.postes, "but de l'aile ou du pivot", "buts de l'aile ou du pivot") : "", st.serie > 1 ? "série de " + st.serie : ""].filter(Boolean).join(", ");
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); CAM = REF; if (!arrete) opt.onFin({ reussi: s.reussi, score: Math.max(direct, score(s)), detail, stats: Object.assign({}, st) }); }, 1100);
        }
      }
      dessiner(Math.min(dt, 0.1)); CAM = REF;
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); CAM = REF; };
  }
  PharmacoArcadeNiveaux.handball = {
    stats: [{ cle: "buts", nom: "Buts marqués" }, { cle: "parfaits", nom: "Lâchers parfaits" }, { cle: "coins", nom: "Coins et lucarnes" }, { cle: "trompes", nom: "Gardiens trompés" }, { cle: "postes", nom: "Buts de l'aile et du pivot" }, { cle: "serie", nom: "Plus longue série de buts", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    regles, jouer, _coeur: Object.assign(COEUR, { proj, LIEUX, PEINTS, sous }),
  };
})();
