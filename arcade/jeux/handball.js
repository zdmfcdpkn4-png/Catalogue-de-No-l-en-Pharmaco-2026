/* Le tir en suspension : le handball de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Chaque attaque part du rond central et se construit : le porteur monte seul, ses partenaires courent (croisé, une-deux, bloc, renversement...), et la
   bonne passe ouvre le trou. Toucher un partenaire lui passe le ballon. Poser le doigt : le porteur fonce, s'élance et saute ; glisser oriente la course,
   puis le viseur ; lever quand la jauge est verte. Le doigt gardé sur un partenaire le fait tirer dès la réception.
   Le mur porte son ombre dans la cage : ce qui reste clair se marque, et le sol s'éclaire là où la voie est libre. Deux buts de suite arment un tir spécial.
   Le geste du tireur (suspension, hanche, plongeon, pivot, reprise en vol, missile) vient de la situation, la trajectoire vient du viseur.
   Le cœur (règles, défense, gardiens) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/handball-etalon.js).
   Tout est en mètres : x en largeur, y en hauteur, z la distance à la ligne de but (0 au but, 16 au milieu), vu de l'axe, derrière et au-dessus de votre équipe, par une caméra qui ne tourne pas.
   Le terrain est resserré en largeur (10 m au lieu de 20) pour que les joueurs restent grands sur un téléphone ; le but et les sept mètres sont à l'échelle. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const PAS = 1 / 120, HW = 5, BL = 1.5, BH = 2;   // demi-largeur du terrain, demi-largeur et hauteur du but
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // La ligne de zone : six mètres devant la cage, resserrée vers les ailes comme le terrain.
  const zone = x => { const a = Math.abs(x) - BL; return a <= 0 ? 6 : 6 * Math.sqrt(Math.max(0, 1 - a * a / 6.9)); };
  // Réglages communs. parfait, bon : demi-fenêtres du lâcher autour du sommet (s de jeu) ; saut, haut : durée et hauteur du saut ; ral : ralenti au sommet ;
  // bras : hauteur de la main ; vb : vitesse du ballon selon la qualité du lâcher (m/s) ; disp : dispersion (m) ; larg : demi-largeur d'un défenseur ;
  // tir : distance où le porteur lancé prend son élan ; cale : où il attend sans le doigt ; trot, fonce : ses vitesses ; occ : ralenti (s) quand une occasion s'ouvre ;
  // fixe : temps qui fixe la défense ; attend : ce que la première attaque attend, au plus, du premier geste ;
  // spe : buts de suite qui arment un tir spécial ; pts : ce que vaut chaque belle action, multiplié par le multiplicateur.
  const REG = {
    parfait: 0.052, bon: 0.088, saut: 0.8, haut: 0.8, ral: 0.38, bras: 2.1, vb: [11, 17, 24], disp: [0.16, 0.07, 0.02], larg: 0.4, vp: 16,
    fixe: 0.6, feinte: 0.3, dupe: 0.8, res: 1.05, tir: 9.9, cale: 10.2, trot: 2.5, fonce: 4.4, occ: 0.42, poteau: 0.1, attend: 10, spe: 2,
    pts: { parfait: 26, coin: 24, trompe: 24, special: 30, poste: 24, course: 12, construit: 30, volee: 26, plus: 34, vrille: 34, zone: 16, base: 20 }, ech: 4.5,
  };
  // Les postes au coup d'envoi de l'attaque : ailier gauche, arrière gauche, demi-centre, arrière droit, ailier droit, pivot.
  const POSTES = { ag: [-3.9, 11.6], rg: [-2.6, 14.4], dc: [0, 15.6], rd: [2.6, 14.4], ad: [3.9, 11.6], pv: [0.7, 6.4] }, BASE = { ag: [-3.85, 5.1], rg: [-2.5, 9.7], dc: [0, 10.2], rd: [2.5, 9.7], ad: [3.85, 5.1], pv: [0.7, 6.3] };
  // Les combinaisons : pour chaque poste, une suite de courses [instant, x, z, vitesse], à droite ou en miroir ; vole : qui part dans le dos de la défense ;
  // bloc : le pivot retient le défenseur qui sort. min : effectif qu'il faut.
  const COMBIS = {
    croise: { rd: [[0, 2.4, 12.8, 3.2], [1.3, -0.5, 9.5, 4.4]], rg: [[0, -2.7, 12.6, 3], [1.7, -2.6, 9.6, 3.4]], dc: [[0, 0.6, 12, 3], [1.4, 2.2, 9.9, 3.6]] },
    unedeux: { rd: [[0, 1.9, 12.6, 3.6], [1.5, 2.3, 9.7, 3.4]], rg: [[0, -2.2, 13, 3], [1.4, -2.3, 10, 3.2]], dc: [[0, 0.2, 12, 3], [1.5, 0.3, 9.8, 3.6]] },
    decalage: { rd: [[0, 1.6, 13, 3.4], [1.2, 2.7, 9.6, 4]], rg: [[0, -1.8, 12.4, 3.4], [1.3, -0.9, 10, 3]], ad: [[0, 4, 9, 2.6], [1.6, 3.95, 4.9, 3.6]], dc: [[0, 0, 12, 3], [1.4, 0.8, 10, 3]] },
    renverse: { besoin: "ag", rd: [[0, 2.4, 12.4, 3.2], [1.6, 2, 9.8, 3]], rg: [[0, -2.8, 13, 3], [1.8, -2.7, 9.4, 4]], ag: [[0, -4.1, 9, 2.6], [1.9, -3.95, 4.8, 4]], dc: [[0, 0.8, 12, 3], [1.4, 1, 10, 3]] },
    bloc: { besoin: "pv", bloc: 1, rd: [[0, 2.2, 12.6, 3.2], [1.4, 1.4, 9.5, 4]], rg: [[0, -2.4, 12.8, 3], [1.6, -2.4, 9.8, 3]], dc: [[0, 0, 12, 3], [1.4, 0, 9.9, 3.2]] },
    dos: { rd: [[0, 3, 11.4, 4], [1.2, 3.1, 8.4, 4.6], [2, 1.9, 5, 4.8]], vole: "rd", rg: [[0, -2.4, 12.6, 3.2], [1.5, -2.5, 9.7, 3.4]], dc: [[0, -0.4, 12, 3], [1.5, -0.2, 10, 3]] },
    rapide: { rd: [[0, 2.8, 11, 5.4], [0.7, 2.5, 9, 5]], rg: [[0, -2.8, 11, 5.4], [0.7, -2.5, 9, 5]], dc: [[0, 0, 10, 5]] },
  };
  const TOUS = ["ag", "rg", "dc", "rd", "ad", "pv"], SANSPV = ["ag", "rg", "dc", "rd", "ad"], TROIS = ["rg", "dc", "rd"];
  // Les défenses : places en largeur sur la ligne de zone ; av : défenseurs avancés [x, z], qui coupent les passes.
  const DEFENSES = {
    trois: { nom: "à trois", L: [-1.6, 0, 1.6] },
    plage: { nom: "à trois", L: [-1.45, 0, 1.45] },
    cinq: { nom: "à cinq", L: [-2.8, -1.4, 0, 1.4, 2.8] },
    six: { nom: "6-0", L: [-3.1, -1.86, -0.62, 0.62, 1.86, 3.1] },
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
    { titre: "Nuit de pluie sur le quai", lieu: "quai", eq: 2, but: 7, att: 11, qui: TOUS, def: "six", gk: "ventouse", d: 0.7, x: { fen: 1.5, R: 1.4 }, aide: 2, appel: 1, faute: 1, nouveau: "Le pivot dans la défense, et le jet de sept mètres" },
    { titre: "Contre-attaque dans la neige", lieu: "neige", eq: 3, but: 8, att: 12, qui: TROIS, def: "repli", gk: "essuie", d: 2, x: { fen: 1.5, R: 1.3 }, aide: 2, contre: 1, faute: 1, nouveau: "Trois contre deux, lancés : sept secondes par attaque" },
    { titre: "La 5-1 de la Stérilisation", lieu: "blanche", eq: 4, but: 7, att: 10, qui: TOUS, def: "cinqun", gk: "radar", d: 3, x: { fen: 1.1, R: 1.08 }, aide: 2, appel: 1, faute: 1, nouveau: "Un défenseur avancé coupe les passes : contournez-le" },
    { titre: "La vrille de la plage", lieu: "plage", eq: 5, but: 8, att: 11, qui: TROIS, def: "plage", gk: "pieuvre", d: 4, aide: 1, vrille: 1, appel: 1, nouveau: "Sur le sable, un tir en vrille compte double" },
    { titre: "Tendu ou lobé sur le toit", lieu: "toit", eq: 6, but: 8, att: 11, qui: TOUS, def: ["cinq", "six"], gk: "ventouse", d: 5, x: { R: 1.08 }, aide: 1, appel: 1, faute: 1, cloche: 1, nouveau: "Un tir tendu, puis un lob : levez alors plus tard" },
    { titre: "La finale des services", lieu: "arene", eq: 7, but: 7, att: 11, qui: TOUS, def: ["six", "cinqun"], gk: "coffre", d: 6, x: { R: 1.05 }, aide: 1, appel: 1, faute: 1, zones: 1, nouveau: "Des zones s'allument dans la cage : lucarne, points x 3" },
    { titre: "Le gardien fantôme", lieu: "neon", eq: 8, but: 7, att: 13, qui: TOUS, def: "troisdeuxun", gk: "radar", d: 7, x: { R: 0.96, coupe: 0.8 }, aide: 0, appel: 1, faute: 1, fantome: 1, nouveau: "Un fantôme traverse la cage : il avale le tir et du temps" },
    { titre: "Blizzard et ballon d'or", lieu: "neige", eq: 3, but: 8, att: 10, qui: TROIS, def: "replitrois", gk: "coffre", d: 8, aide: 1, contre: 1, faute: 1, or: 1, nouveau: "Ballon d'or : cinq secondes pour un but qui compte double" },
    { titre: "La séquence sous l'orage", lieu: "quai", eq: 2, but: 8, att: 11, qui: TOUS, def: ["cinqun", "six"], gk: "pieuvre", d: 9, aide: 1, appel: 1, faute: 1, seq: 1, nouveau: "Visez dans l'ordre 1, 2, 3 : une attaque de plus" },
    { titre: "La grande finale", lieu: "arene", eq: 7, but: 5, att: 13, qui: TOUS, def: ["cinqun", "six", "troisdeuxun"], gk: "coffre", d: 10, aide: 0, appel: 1, faute: 1, colle: 1, corde: 1, nouveau: "Tir à la corde : un but pousse la barre, un raté la rend" },
  ];
  const COURTS = ["le gymnase", "le Magasin", "le quai", "la neige", "la 5-1", "la plage", "le toit", "la finale", "le fantôme", "le blizzard", "l'orage", "la grande finale"], SUITE = [5, 8, 6, 9, 10, 7, 11];
  // La dureté : valeur au degré zéro, pas par degré, butée. vd : jambes des défenseurs (m/s) ; rd : leur retard sur le ballon ; tire : ce que le
  // ballon attire la défense ; ferme : vitesse à laquelle la voie se referme pendant l'élan ; hb : hauteur du contre, donc de l'ombre du mur dans la cage ;
  // tm : temps avant qu'un défenseur monte ; coupe : portée d'une interception ; R, tr, vg : gardien ; passif : durée d'une attaque ; elan : durée de l'élan ;
  // fen : largeur des fenêtres ; dup : défenseurs pris par une feinte ; aim : force de l'aimant du viseur vers les zones libres.
  const DUR = {
    vd: [1, 0.15, 3.4], rd: [0.42, -0.022, 0.12], tire: [0.78, -0.014, 0.5], hb: [2.62, 0.008, 2.7], ferme: [0.14, 0.02, 0.45], tm: [1.2, -0.05, 0.5], coupe: [0.22, 0.007, 0.34], asp: [0.35, 0.03, 0.65], pas: [1.1, -0.012, 0.98],
    R: [0.55, 0.013, 0.74], tr: [0.24, -0.005, 0.15], vg: [2.3, 0.05, 3.2], passif: [12, -0.3, 8.5], elan: [0.42, -0.005, 0.34], fen: [1.3, -0.04, 0.7], dup: [0.95, -0.03, 0.55], aim: [0.9, -0.06, 0.2],
  };
  function tour(n) {
    n = Math.max(0, Math.floor(n) || 0); const M = NIVEAUX.length, i = n < M ? n : SUITE[(n - M) % SUITE.length], m = NIVEAUX[i], t = Object.assign({}, m), d = n < M ? m.d : 9 + (n - M) * 0.5;
    for (const k in DUR) { const [a, p, z] = DUR[k], v = a + p * d; t[k] = (p < 0 ? Math.max(z, v) : Math.min(z, v)) * (m.x && m.x[k] || 1); }
    if (t.contre) t.passif = 7; t.n = n; t.i = i; t.niv = d;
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
      attMax: T.att, zi: -1, zt: 0, or: 0, si: 0, sup: 0, corde: 0, passe: false, malus: 0, tenu: false, tenuT: 0, geste: false, inactif: 0, mot: null, cote: 1, comb: null, mir: 1, occ: null, lent: 0, lentT: -9, visee: 0, arbitre: 0, evt: [], fini: false, reussi: false, stats: { buts: 0, parfaits: 0, coins: 0, trompes: 0, postes: 0, serie: 0 },
    };
  }
  // Un mot bref, là où l'action se passe ; un seul à la fois. c : 1 beau geste, 2 bravo, -1 faute, 0 neutre.
  const dire = (s, t, c, p) => { s.mot = { t, c: c || 0, x: p.x, y: p.y, z: p.z, t0: s.tr }; }, ev = (s, nom, x, y, z, q) => { s.evt.push({ nom, x, y, z, q }); };
  const phase = (s, p) => { s.ph = p; s.tp = 0; };
  const aile = a => a.id === "ag" || a.id === "ad", arriere = a => a.id === "rg" || a.id === "dc" || a.id === "rd";
  // Une nouvelle attaque : la défense se place, le ballon part d'un arrière.
  function attaquer(s) {
    const T = s.T; if (s.att >= 0) s.inactif = s.touche ? 0 : s.inactif + 1; s.touche = false;
    s.att++; s.sept = false; s.vol = s.tir = s.file = s.feinte = s.elan = null; s.course = 0; s.ta = 0; s.garde = 0; s.dir = 0; s.rejeu = 0; s.septFait = 0; s.duree = 0; s.passes = 0; s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 };
    const nom = Array.isArray(T.def) ? T.def[s.att % T.def.length] : T.def, F = DEFENSES[nom]; s.defense = nom; s.F = F;
    // L'idée du niveau : lob une attaque sur deux, zone allumée, ballon d'or une attaque sur trois.
    s.cloche = !!(T.cloche && s.att % 2); if (T.zones) allumer(s); s.or = T.or && s.att % 3 === 1 ? 5 : 0; if (s.or) dire(s, "Ballon d'or !", 2, { x: 0, y: 3, z: 7 }); if (T.cloche) dire(s, s.cloche ? "Lob !" : "Tendu !", 0, { x: 0, y: 2.7, z: 0 });
    // Le camp de la caméra change d'une attaque à l'autre ; la combinaison aussi. Une attaque sur quatre part d'une récupération, défense encore en retard.
    s.cote = s.att ? -s.cote : alea(s) < 0.5 ? 1 : -1; const C1 = Object.keys(COMBIS).filter(k => T.contre ? k === "rapide" || k === "croise" || k === "dos" && T.niv > 5 : k !== "rapide" && (!COMBIS[k].besoin || T.qui.includes(COMBIS[k].besoin)) && (k !== "dos" || T.niv > 0) && (T.n || k === "unedeux" || k === "decalage" || k === "croise")); let cb; do cb = C1[Math.floor(alea(s) * C1.length)]; while (C1.length > 1 && cb === s.nomComb); s.nomComb = cb; s.comb = COMBIS[cb]; s.mir = alea(s) < 0.5 ? 1 : -1; s.recup = !T.contre && s.att > 0 && alea(s) < 0.25; s.occ = null; s.lent = 0; s.lentT = -9; s.visee = 0; s.arbitre = 0; s.relT = 0; const av = T.contre ? 2 : s.recup ? 3 : 0;
    s.A = T.qui.map(id => { const [x, z] = POSTES[id]; return { id, hx: BASE[id][0], hz: BASE[id][1], x, z: id === "pv" ? z : z - av * (aile({ id }) ? 0.5 : 1), y: 0, vx: 0, vz: id === "pv" ? 0 : -1.5, colle: false }; });
    s.D = F.L.map((x, i) => ({ x, z: zone(x) + 0.42 + (T.contre || s.recup ? 1.8 : 0), sx: x, sz: 0, av: false, fige: -9, vx: 0, vz: 0, i })).concat((F.av || []).map(([x, z], i) => ({ x, z, sx: x, sz: z, av: true, fige: -9, vx: 0, vz: 0, i: 9 + i })));
    if (T.qui.includes("ad")) { const L = s.D.filter(d => !d.av); L[0].ext = -1; L[L.length - 1].ext = 1; }
    if (T.colle) { const L = s.A.filter(a => arriere(a)), a = L[Math.floor(alea(s) * L.length)]; a.colle = true; let m = s.D[0]; for (const d of s.D) if (!d.av && Math.abs(d.x - a.x) < Math.abs(m.x - a.x)) m = d; m.colle = a; }
    { const L = s.A.map((a, i) => i).filter(i => arriere(s.A[i]) && !s.A[i].colle), c = L.filter(i => s.A[i].id === "dc"); s.por = c.length ? c[0] : L[Math.floor(alea(s) * L.length)]; } s.bx = s.A[s.por].x; s.bxH = []; tenir(s);
    s.limite = T.passif * (s.inactif ? 0.5 : 1) - s.malus; s.malus = 0; const g = GARDIENS[T.gk], L2 = g.change; let k = T.gk; if (L2) { do k = L2[Math.floor(alea(s) * L2.length)]; while (k === s.G.k); } const E = GARDIENS[k]; s.G = { x: 0, z: E.av, vx: 0, k, E, sort: E.av < 1.5 || (T.cloche ? s.cloche : alea(s) < 0.5), bal: alea(s) * 6.3, dec: 0, plonge: null }; s.G.cote = (E.cote || 0) * (alea(s) < 0.5 ? -1 : 1); s.G.x = s.G.cote;
    phase(s, "entree"); ev(s, "coup", 0, 0, 8); if (s.recup && !s.or && !T.cloche) dire(s, "Récupération !", 1, { x: 0, y: 3, z: 12 });
  }
  function tenir(s) { const a = s.A[s.por]; s.b.x = a.x + (a.x > 2.9 ? -0.3 : 0.3); s.b.y = a.y + 1.15; s.b.z = a.z - 0.25; }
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
    if (s.sept) return { x: a.x, z: 7 }; if (aile(a)) { const sg = a.x < 0 ? -1 : 1, e = serre(s, a); return { x: sg * (2.6 + 0.8 * e), z: 2.8 }; }
    if (a.id === "pv" || a.z < 6.6) return { x: a.x * 0.88, z: Math.min(4.7, a.z - 0.5) }; let z = Math.max(7.6, a.z - 1.9); for (const d of s.D) if (d.z > z - 0.6 && d.z < a.z && Math.abs(d.x - a.x * 0.95) < 0.75) z = Math.min(a.z - 0.4, d.z + 0.6); return { x: a.x * 0.92, z };
  }
  // À l'aile et au pivot, le défenseur le plus proche ferme l'angle ou tient le maillot : 0 libre, 1 collé.
  const serre = (s, a) => { let m = 9; for (const d of s.D) if (s.t > d.fige) m = Math.min(m, Math.hypot(d.x - a.x, d.z - a.z)); return a.id === "pv" ? borne((1.05 - m) / 0.45, 0, 1) : borne((1.6 - m) / 0.95, 0, 1); };
  // L'ombre que chaque défenseur porte dans la cage pour un tir au sommet du saut : [de, à, hauteur masquée].
  const HMAIN = REG.haut + REG.bras, main0 = s => s.elan && s.elan.style === "hanche" ? 1.75 : HMAIN, courbe = u => 0.35 * u * (1 - u);
  function ombres(s, p) {
    const L = [], Y0 = main0(s); if (s.sept) return L; for (const d of s.D) { if (d.z > p.z - 0.25) continue; const u = 1 - d.z / p.z, k = 1 / u, l = REG.larg * (s.t < d.fige ? 0.35 : 1), h = Math.min(BH, (s.T.hb - courbe(u) - Y0) * k + Y0); if (h > 0.06) L.push([p.x + (d.x - l - p.x) * k, p.x + (d.x + l - p.x) * k, h, d]); } return L;
  }
  // Ce que le mur laisse voir du but depuis ce joueur : parties assez dégagées (L) et part claire de la cage (o).
  const NX = 24; function trous(s, a, p) {
    p = p || depart(s, a); if ((aile(a) || a.id === "pv") && !s.sept) { const o = aile(a) && a.z > 7.4 ? 0 : 0.85 * (1 - serre(s, a)); return { L: o > 0.05 ? [[-BL, BL]] : [], o }; } const S = ombres(s, p), L = []; let clair = 0, de = null;
    for (let i = 0; i < NX; i++) { const x = -BL + (i + 0.5) * 2 * BL / NX; let h = 0; for (const q of S) if (x > q[0] && x < q[1] && q[2] > h) h = q[2]; clair += 1 - h / BH; const ok = h < 0.95; if (ok && de === null) de = x - BL / NX; if (!ok && de !== null) { L.push([de, x - BL / NX]); de = null; } } if (de !== null) L.push([de, BL]);
    return { L: L.filter(q => q[1] - q[0] > 0.2), o: clair / NX };
  }
  // Ce qui menace une passe : la plus courte distance d'un défenseur à la ligne du ballon.
  function risque(s, i) { const a = s.A[s.por], c = s.A[i], dx = c.x - a.x, dz = c.z - a.z, l2 = dx * dx + dz * dz; let m = 9; for (const d of s.D) { if (s.t < d.fige) continue; const u = borne(((d.x - a.x) * dx + (d.z - a.z) * dz) / l2, 0.08, 1); m = Math.min(m, Math.hypot(a.x + dx * u - d.x, a.z + dz * u - d.z)); } return m; }
  const VOIE = 0.55;   // part claire de la cage à partir de laquelle la voie est annoncée libre
  const libre = (s, i) => { const a = s.A[i]; return !a.colle && a.z < 11.2 && trous(s, a).o >= VOIE && (i === s.por || risque(s, i) > s.T.coupe + 0.14); };
  /* --- Vos gestes --- */
  const main = s => s.ph === "jeu" && !s.vol && !(s.feinte && s.t < s.feinte);
  // tenir : le doigt reste posé sur le partenaire, qui tirera dès la réception.
  function passer(s, i, garde) {
    if (s.sept || i === s.por && !s.vol || !s.A[i]) return false; if (s.ph !== "jeu" && s.ph !== "entree") return false; s.geste = s.touche = true; s.tenu = !!garde; s.tenuT = s.tr;
    if (!main(s)) { if (!(s.vol && s.vol.vers === i)) s.file = { passe: i }; return !!s.file; }
    const a = s.A[s.por], c = s.A[i], q = Math.hypot(c.vx, c.vz) > 1.8 ? 2 : 0, haut = c.id === "pv" || c.z < 6.2 && !aile(c);
    const d = Math.hypot(c.x - a.x, c.z - a.z), sur = risque(s, i) > s.T.coupe + 0.14; s.course = q; s.passes++; s.vol = { x0: s.b.x, y0: 1.5, z0: s.b.z, de: s.por, vers: i, t: 0, T: Math.max(0.22, d / REG.vp) * (haut ? 1.3 : 1), h: haut ? 1.3 : 0.15 + Math.max(0, d - 3) * 0.16, haut, sur }; a.appel = { t: 0, x: a.x * 0.55 + (c.x > a.x ? -0.5 : 0.5), z: Math.max(8.9, a.z - 3.4) }; s.occ = null; s.dir = 0; s.feinte = null; s.file = null; a.pose = "passe"; a.fin = s.t + 0.3; if (q) { ev(s, "course", c.x, 1.4, c.z, q); } else ev(s, "passe", a.x, 1.5, a.z); return true;
  }
  // Poser le doigt : l'élan part tout de suite, ou dès que le ballon arrive.
  function appuyer(s) {
    s.geste = s.touche = true; if (s.ph === "fiche" || s.ph === "elan" || s.ph === "saut" || s.ph === "vol") return s.ph !== "fiche"; s.tenu = true; s.tenuT = s.tr;
    if (s.ph === "sept") { if (s.tp > 0.3) partirSept(s); return true; } return true;
  }
  const partirSept = s => { s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 }; s.elan = { q: 1, style: "sept", p: { x: 0, z: 7 } }; s.ouvPress = 1; phase(s, "saut"); };
  // Le geste du tireur vient de la situation : l'aile plonge, le pivot se retourne en tombant, un joueur servi en l'air reprend de volée ; de loin et sans
  // personne devant, c'est un missile ; entre deux défenseurs, un tir à la hanche ; sinon, la suspension au-dessus du mur.
  const STYLES = { suspension: 0.8, hanche: 0.62, plongeon: 0.86, pivot: 0.8, volee: 0.74, missile: 0.86, sept: 0.9 };
  function geste(s, a, p, vole) {
    if (aile(a)) return "plongeon"; if (vole) return "volee"; if (a.id === "pv" || p.z < 5) return "pivot"; let g = 9, d2 = 9, pres = 9; for (const d of s.D) { if (d.z > p.z || s.t < d.fige) continue; const x = d.x - mel(p.x, 0, 1 - d.z / p.z); if (x < 0) g = Math.min(g, -x); else d2 = Math.min(d2, x); pres = Math.min(pres, Math.hypot(d.x - p.x, d.z - p.z)); }
    if (g > REG.larg + 0.1 && d2 > REG.larg + 0.1 && g < 1.25 && d2 < 1.25 && pres < 2.1) return "hanche"; return pres > 1.9 && p.z > 7.5 && s.course ? "missile" : "suspension";
  }
  function partir(s, premiere, vole) {
    const a = s.A[s.por], p = depart(s, a), k = vole ? 0.45 : aile(a) ? 0.8 : a.id === "pv" ? 0.7 : 1; s.file = null; s.mire = { x: 0, y: 1 }; s.cible = { x: 0, y: 1 }; s.ouvPress = trous(s, a).o; s.tireur = a; s.elan = null; const style = geste(s, a, p, vole);
    s.elan = { style, x0: a.x, z0: a.z, x1: aile(a) ? a.x * 0.93 : mel(a.x, p.x, 0.6), z1: aile(a) ? a.z - 0.6 : a.id === "pv" ? a.z - 0.3 : mel(a.z, p.z, 0.62), T: s.T.elan * k * (0.7 + 1.35 * alea(s)) * (s.course === 2 ? 0.75 : premiere ? 0.9 : 1), p }; phase(s, "elan"); ev(s, "elan", a.x, 0, a.z);
  }
  // Lever le doigt : tir pendant le saut, feinte pendant l'élan, rien sinon.
  function lacher(s) { s.tenu = false; s.dir = 0; if (s.ph === "elan") { s.elan = null; phase(s, "jeu"); return feinter(s); } if (s.ph === "saut") return tirer(s); return false; }
  // La feinte de tir : le défenseur le plus proche saute dans le vide. Il ne s'y laisse prendre qu'une fois par attaque.
  function feinter(s) {
    if (s.vol) return false; const a = s.A[s.por]; s.feinte = s.t + REG.feinte; a.pose = "arme"; a.fin = s.t + REG.feinte; let m = null, e = 3.4; for (const d of s.D) { const u = Math.hypot(d.x - a.x * 0.8, (d.z - a.z) * 0.55); if (u < e) { e = u; m = d; } }
    if (m && !m.berne && alea(s) < s.T.dup) { m.berne = 1; m.fige = s.t + REG.feinte + REG.dupe; m.sautT = s.t; ev(s, "feinte", m.x, 1.8, m.z); dire(s, "Feinte !", 1, { x: m.x, y: 2.5, z: m.z }); } else return true;
  }
  // Orienter la course du porteur : de -1 (vers la gauche du but) à 1.
  const orienter = (s, d) => { s.dir = borne(d, -1, 1); };
  function viser(s, x, y) { s.mire.x = borne(x, -1.62, 1.62); s.mire.y = borne(y, 0.05, 2.12); }
  // Le premier défenseur qui couperait un tir parti de o vers (tx, ty).
  function coupeur(s, o, tx, ty) { let m = null; if (s.sept) return m; for (const d of s.D) { if (d.z > o.z - 0.25) continue; const u = 1 - d.z / o.z; if (Math.abs(mel(o.x, tx, u) - d.x) < REG.larg * (s.t < d.fige ? 0.35 : 1) && mel(o.y, ty, u) + courbe(u) < s.T.hb && (!m || d.z > m.z)) m = d; } return m; }
  const sommet = s => ({ x: s.elan.p.x, y: s.sept ? 0.12 + REG.bras : main0(s), z: s.elan.p.z });
  // L'aimant : le viseur glisse vers la zone libre la plus proche, hors de l'ombre du mur, du cadre et des bras du gardien.
  function aimanter(s, dt) {
    const m = s.mire, a = s.A[s.por], o = sommet(s), E = s.G.E, k = s.T.aim; let bx = m.x, by = m.y, e = 9; const lim = BL - 0.17, haut = BH - 0.19;
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const x = m.x + i * 0.14, y = m.y + j * 0.19, hors = Math.max(0, Math.abs(x) - lim, y - haut, 0.17 - y); if (hors > 0.001 && (i || j)) continue; const g = Math.hypot(x - s.G.x, (y - E.yc) * 0.8), c = Math.hypot(i * 0.14, j * 0.19) + (hors > 0 ? 0.55 : 0) + (!aile(a) && !s.spe && !s.cloche && coupeur(s, o, x, y) ? 0.9 : 0) + (s.T.fantome && Math.abs(x - fantome(s)) < FANTOME ? 0.4 : 0) + 0.25 * Math.max(0, 0.6 - g); if (c < e) { e = c; bx = x; by = y; } }
    // Même loin du bord, un viseur sorti du cadre est ramené aux premiers niveaux.
    if (e > 5) { bx = borne(m.x, -lim, lim); by = borne(m.y, 0.17, haut); } const v = Math.min(1, dt * 16); s.cible.x += (mel(m.x, bx, k) - s.cible.x) * v; s.cible.y += (mel(m.y, by, k) - s.cible.y) * v;
  }
  // Les instants justes du saut : le sommet, et sur la plage un second, plus étroit, à la fin de la vrille.
  const dureeSaut = s => STYLES[s.elan ? s.elan.style : "suspension"] * (s.T.vrille && !s.sept ? 1.45 : 1), justes = s => { const d = dureeSaut(s); return s.T.vrille && !s.sept ? [[d * 0.34, 1], [d * 0.76, 0.8]] : [[d * (s.cloche && !s.sept ? 0.7 : 0.52), 1]]; };
  const cherche = s => { let m = null; justes(s).forEach(([t, k], i) => { const e = s.tp - t; if (!m || Math.abs(e) < Math.abs(m.e)) m = { e, k, i }; }); return m; };
  const qualite = (s, J) => { const e = Math.abs(J.e); return e <= REG.parfait * s.T.fen * J.k ? 2 : e <= REG.bon * s.T.fen * J.k ? 1 : 0; };
  // Le temps du saut : vif à l'impulsion et à la chute, ralenti autour de chaque instant juste.
  const allure = s => { let r = 0.95; for (const [t] of justes(s)) { const u = (s.tp - t) / (s.T.vrille ? 0.17 : 0.2); r = Math.min(r, mel(0.95, s.T.vrille ? 0.5 : REG.ral, Math.exp(-u * u))); } return r; };
  const hauteur = s => { const u = s.tp / dureeSaut(s); return s.sept ? 0.12 * Math.sin(Math.PI * borne(u, 0, 1)) : 4 * (s.elan && s.elan.style === "hanche" ? 0.16 : REG.haut) * (s.T.vrille ? 1.15 : 1) * Math.max(0, u * (1 - u)); };
  // Le genre du tir vient du viseur : lob sur un gardien sorti ; armé, le tir spécial devient lob (haut), roucoulette (milieu) ou tir à ras de terre (bas).
  const genreDe = s => { const y = s.cible.y; return s.cloche && !s.sept ? "lob" : s.spe ? y > 1.3 ? "lob" : y < 0.6 ? "ras" : "roucoulette" : s.G.z > 1.4 && y > 1.2 && !s.T.cloche ? "lob" : y < 0.5 && !s.sept ? "rebond" : "force"; };
  function tirer(s) {
    const T = s.T, J = cherche(s), q = qualite(s, J), a = s.A[s.por], o = { x: s.b.x, y: s.b.y, z: s.b.z }, m = s.cible, genre = genreDe(s), spe = s.spe && q > 0, vr = J.i === 1 && q > 0; if (s.spe) s.spe = false;
    const D = REG.disp[q] * (genre === "force" || genre === "rebond" ? 1 : 0.7), tx = m.x + gauss(s) * D, ty = Math.max(0.12, m.y + gauss(s) * D * 0.7);
    const L = Math.hypot(tx - o.x, o.z), v = REG.vb[q] * (genre === "ras" ? 0.9 : s.elan.style === "missile" ? 1.12 : 1), Tv = genre === "lob" ? 0.5 + L * 0.03 : L / v;
    const tir = s.tir = { o, tx, ty, T: Tv, t: 0, q, style: s.elan.style, passes: s.passes, serre: s.recup || T.contre, tot: J.e < 0, genre, vr, zr: 2.6, L, res: "", poste: a.id, sept: s.sept, course: s.course, duree: s.duree, spe, or: s.or > 0, fant: T.fantome && Math.abs(tx - fantome(s)) < FANTOME && !s.sept, cv: (tx > s.G.x ? 1 : -1) * 0.85 };
    // Le mur : un défenseur devant la ligne du tir la coupe, si ses mains montent assez haut. Un tir spécial et un lob le passent.
    const bloc = genre === "lob" && q || spe || aile(a) ? null : coupeur(s, o, tx, ty), G0 = s.G, E = G0.E, u = 1 - G0.z / o.z, gx = mel(o.x, tx, u), gy = Math.max(0.1, genre === "force" || genre === "rebond" ? pos(tir, u).y : ty);
    if (bloc) { tir.res = "contre"; tir.bloc = bloc; tir.fin = 1 - bloc.z / o.z; bloc.sautT = s.t; bloc.fige = Math.max(bloc.fige, s.t + 0.4); }
    else if (tir.fant) { tir.res = "fantome"; tir.fin = 1; }
    else if (Math.abs(tx) > BL - REG.poteau || ty > BH - REG.poteau) { const bord = Math.max(Math.abs(tx) - BL, ty - BH); tir.res = bord < 0.13 ? "poteau" : "dehors"; tir.fin = bord < 0.13 ? 1 : 1.12; }
    else {
      const sorti = genre === "lob" && G0.z > 1.3, retard = T.tr * E.tr + (tir.vr ? 0.05 : 0) + (spe ? 0.2 : 0) + (genre === "rebond" ? 0.05 : 0) + (/plongeon|pivot|volee/.test(tir.style) ? 0.05 : 0) - (s.passes || s.sept ? Math.min(0, 0) - 0.015 * Math.min(3, s.passes) : 0.05), Tg = genre === "lob" ? Tv * 0.7 : Tv * u, allonge = (1 + (tir.serre2 = aile(a) || a.id === "pv" ? 0.3 * serre(s, a) : 0)) * (T.R * E.R + T.vg * E.vg * Math.max(0, Tg - retard)) * (spe ? 0.62 : 1) * (s.passes || s.sept ? 1 : 1.06 + 0.02 * Math.max(0, T.niv)), dist = Math.hypot(gx - G0.x - G0.vx * 0.06, (gy - E.yc) * (E.garde ? 0.95 : 0.8));
      tir.res = sorti && q ? "but" : dist < allonge ? "arret" : "but"; tir.fin = tir.res === "arret" ? u : 1; tir.marge = dist - allonge;
      // Pris à contre-pied : il partait de l'autre côté.
      tir.pied = tir.res === "but" && !sorti && (spe || G0.vx * (gx - G0.x) < -0.12 && Math.abs(G0.vx) > 0.45 || E.lit > 0.4 && G0.dec * tx < 0 && Math.abs(G0.dec) > 0.16);
    }
    const sg = gx > G0.x ? 1 : -1, faux = tir.pied; G0.plonge = { x: faux ? G0.x - sg * 1.05 : gx, y: faux ? 0.9 : Math.min(gy, 2.2), t: s.t, T: Math.max(0.12, Tv * u), ok: tir.res === "arret", retard: Math.min(T.tr * E.tr, Tv * u * 0.6), faux }; dire(s, q === 2 ? "Parfait !" : tir.tot ? (q ? "Un peu tôt" : "Trop tôt") : q ? "Un peu tard" : "Trop tard", q === 2 ? 1 : q ? 0 : -1, { x: a.x, y: a.y + 2.75, z: a.z });
    tir.beau = tir.res === "but" && (spe || tir.vr || /plongeon|volee|pivot/.test(tir.style) || q === 2 && (Math.abs(tx) > 1 && (ty > 1.35 || ty < 0.5) || tir.style === "missile")); a.pose = "tir"; a.style = tir.style; a.tirT = s.tr; a.fin = s.t + 0.5; a.pose_ = 0; a.chute = Object.assign({ t: s.t, y: a.y }, { suspension: { vx: 0, vz: -1.6 }, hanche: { vx: 0, vz: -1.8 }, missile: { vx: 0, vz: -2.4 }, plongeon: { vx: a.x > 0 ? -2.6 : 2.6, vz: -1.2 }, volee: { vx: 0, vz: -3 }, pivot: { vx: 0, vz: -1.4 }, sept: { vx: 0, vz: 0 } }[s.elan.style]); s.tenu = false; phase(s, "vol"); ev(s, "tir", o.x, o.y, o.z, q); return true;
  }
  // La place du ballon sur sa trajectoire, u de 0 (la main) à 1 (la ligne de but).
  function pos(r, u) {
    const o = r.o, x = mel(o.x, r.tx, u), z = o.z * (1 - u); if (r.genre === "lob") { const h = 1.1 + r.L * 0.05; return { x, z, y: mel(o.y, r.ty, u) + 4 * h * u * (1 - u) }; }
    if (r.genre === "ras") { const ur = 1 - r.zr / o.z; return u <= ur ? { x, z, y: mel(o.y, 0.12, Math.pow(u / ur, 1.2)) } : { x, z, y: 0.12 + (r.ty - 0.12) * (u - ur) / (1 - ur) }; }
    if (r.genre === "rebond") { const ur = 0.8; return u <= ur ? { x, z, y: mel(o.y, 0.12, Math.pow(u / ur, 1.25)) } : { x, z, y: 0.12 + (r.ty - 0.12) * Math.sin((u - ur) / (1 - ur) * 1.571) }; }
    if (r.genre === "roucoulette") return { x: x + r.cv * 4 * u * (1 - u), z, y: mel(o.y, r.ty, u) + courbe(u) };
    return { x, z, y: mel(o.y, r.ty, u) + courbe(u) };
  }
  const MOTS = { lob: "Lob !", ras: "Ras de terre !", roucoulette: "Roucoulette !", rebond: "Au rebond !" }, GESTES = { plongeon: "En plongeon !", pivot: "Pivot en or !", volee: "Reprise en vol !", missile: "Missile !", hanche: "À la hanche !" };
  function conclure(s) {
    const r = s.tir, T = s.T, P0 = REG.pts, st = s.stats, p = pos(r, r.fin); s.gain = "";
    if (r.res === "contre" && r.q && T.faute && !s.septFait && s.ouvPress >= VOIE && alea(s) < 0.6) { septMetres(s); return; }
    if (r.res === "but") {
      const v = r.vr || r.or ? 2 : 1, zv = voulue(s), vise = zv && dans(zv, r.tx, r.ty), coin = Math.abs(r.tx) > 1 && (r.ty > 1.4 || r.ty < 0.6), trompe = !!(r.pied || !/force|rebond/.test(r.genre)), po = !r.sept && (r.poste === "pv" || r.poste === "ag" || r.poste === "ad"); let b = P0.base * (r.passes || r.sept ? 1 : 0.4); const plus = (c, k) => { if (c) b += k; };
      s.serie++; plus(r.q === 2, P0.parfait); plus(coin, P0.coin); plus(trompe, P0.trompe); plus(r.spe, P0.special); plus(r.vr, P0.vrille); plus(po, P0.poste); plus(r.course === 2 && !r.sept, P0.course); plus(r.passes > 2 && !r.sept, P0.construit); plus(r.style === "volee", P0.volee); plus(s.passe, P0.plus); if (vise && T.zones) b += P0.zone * (zv[4] - 0.5); if (T.fantome && Math.abs(r.tx - fantome(s)) > 0.9) { b += P0.coin; r.place = 1; } b *= s.mult; s.bonus += b; s.gain = b;
      if (r.q === 2) s.mult = Math.min(4, s.mult + 0.5); if (s.serie % REG.spe === 0) s.spe = true; const avant = acquis(s); s.buts += v; s.corde = Math.min(s.corde + 1, 99); let mieux = ""; if (vise && T.zones) mieux = zv[4] > 1 ? zv[5] + " x " + zv[4] + " !" : ""; if (T.zones) allumer(s); if (vise && T.seq) { mieux = s.si + 1 + " sur 3"; if (++s.si > 2) { s.si = 0; mieux = "Séquence !"; b += 60; s.bonus += 60; if (s.sup < 3) { s.sup++; s.attMax++; mieux = "+ 1 attaque !"; } } }
      st.buts++; if (r.q === 2) st.parfaits++; if (coin) st.coins++; if (trompe) st.trompes++; if (po) st.postes++; st.serie = Math.max(st.serie, s.serie); s.faits.push(v);
      dire(s, avant < T.but && acquis(s) >= T.but && !s.passe ? "Objectif !" : mieux ? mieux : r.or ? "But en or x 2 !" : r.place ? "Tir placé !" : r.vr ? "Vrille x 2 !" : r.spe || r.genre === "lob" ? MOTS[r.genre] : r.passes > 2 && !r.sept ? "Action construite !" : r.style === "volee" || r.style === "plongeon" || r.style === "pivot" ? GESTES[r.style] : r.pied ? "Contre-pied !" : GESTES[r.style] && r.q === 2 ? GESTES[r.style] : r.genre === "rebond" ? MOTS.rebond : coin ? (r.ty > 1 ? "Lucarne !" : "Petit coin !") : "But !", 2, { x: 0, y: BH + 0.75, z: 0 }); ev(s, "but", p.x, p.y, 0, r.spe || r.vr || coin && r.q === 2 ? 3 : 1); suite(s);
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
    const T = s.T, k = 1 + s.n / 2, b = Math.max(0, s.bonus - REG.pts.base * Math.min(s.buts, T.but)) * REG.ech / T.att, v = s.passe || acquis(s) >= T.but ? 1000 + (b < 1250 ? b : 1250 + 750 * (1 - Math.exp((1250 - b) / 2000))) : Math.min(980, 780 * (T.corde ? Math.min(1, s.buts / (T.att * 0.75)) : s.buts / T.but) + 0.12 * b); return Math.round(v * k / 10) * 10;
  }
  /* --- Un pas de temps --- */
  const versP = (p, x, z, v, a, dt) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), w = Math.min(v, d * 7), wx = d > 1e-4 ? dx / d * w : 0, wz = d > 1e-4 ? dz / d * w : 0, ex = wx - p.vx, ez = wz - p.vz, n = Math.hypot(ex, ez), k = n > a * dt ? a * dt / n : 1; p.vx += ex * k; p.vz += ez * k; p.x += p.vx * dt; p.z += p.vz * dt; };
  function defendre(s, dt) {
    const T = s.T, a = s.A[s.por], tir = s.ph === "elan" || s.ph === "saut";
    // Le ballon que voit la défense a un temps de retard.
    s.bxH.push(s.b.x); const r = Math.round(T.rd / PAS * (s.course === 2 ? 1.6 : 1)); while (s.bxH.length > r + 1) s.bxH.shift(); s.bx = s.bxH[0]; if (s.ph === "vol" || s.ph === "res") { for (const d of s.D) { d.vx *= 0.92; d.vz *= 0.92; } return; }
    const fixe = (0.4 + 0.6 * borne(s.garde / REG.fixe, 0, 1)) * borne((14 - s.b.z) / 3, 0.25, 1), recule = T.contre || s.recup ? borne(1 - s.ta / 1.6, 0, 1) * 1.8 : 0; let face = null, e = 9; if (Math.abs(s.bx) < 3.4 && s.b.z < 12.5) for (const d of s.D) if (!d.av && !d.colle) { const u = Math.abs(d.x - s.bx * 0.74) - (d === s.faceA ? 0.25 : 0); if (u < e) { e = u; face = d; } } s.faceA = face;
    const p = tir ? s.elan.p : null; let couvre = null; if (p && !aile(a)) { let m = 9; for (const d of s.D) { if (d.colle || d.z > p.z - 0.3) continue; const u = Math.abs(mel(p.x, 0, 1 - d.z / p.z) - d.x); if (u < m) { m = u; couvre = d; } } }
    for (const d of s.D) {
      if (s.t < d.fige || s.t < d.tenu2) { d.vx = d.vz = 0; continue; } let x, z, v = T.vd;
      if (d.colle) { x = d.colle.x * 0.96; z = d.colle.z - 0.9; v = T.vd * 1.4; }
      else if (d.av) { const c = s.vol ? s.A[s.vol.vers].x : s.bx; x = d.sx + (c - d.sx) * 0.5 + (d.sx ? 0 : 0.4 * Math.sin(s.t * 1.3)); z = d.sz + (Math.abs(c) > 3 ? -0.7 : 0); v = T.vd * 1.15; }
      // Le dernier défenseur de chaque bord tient son ailier ; un arrière qui attaque l'intervalle devant lui l'aspire, et l'aile s'ouvre : c'est le décalage.
      else if (d.ext && (d.asp = borne((d.asp || 0) + (arriere(a) && !s.vol && a.x * d.ext > 0.9 && a.z < 11.4 ? dt / T.asp : -dt / 0.8), 0, 1)) < 0.5) { const w = s.A.find(c => aile(c) && c.x * d.ext > 0); x = w.x * 0.88; z = borne(w.z - 0.35, zone(x) + 0.35, zone(x) + 1.2) + recule; v = Math.max(1.5, T.vd) * 1.15; }
      else { const g = Math.exp(-Math.pow((s.bx - d.sx) / 3.2, 2)); x = d.sx + (s.bx * 0.82 - d.sx) * T.tire * fixe * (0.35 + 0.65 * g); x = borne(x, -3.8, 3.8); z = zone(x) + 0.42 + recule; }
      if (face && face !== d && face.z > 7.1 && !d.av && !d.colle && Math.abs(x - face.x) < T.pas) x = face.x + (d.x > face.x ? T.pas : -T.pas);
      // En face du ballon : il ferme la voie ; au bout d'un moment il monte sur le porteur, et laisse un vide dans son dos.
      if (d === face && !tir) { const pz = depart(s, a).z, monte = a.z < 11.6 && s.garde > T.tm * 0.4 && !T.contre && arriere(a) && !s.vol && !(d.berne2 > s.t) ? Math.min(a.z - 1.3, 8.4) : 0; if (monte > z) { z = monte; v = Math.max(v, 2.4); } x = s.bx * 0.92 * d.z / pz; if (d.z > pz) x = s.bx * 0.92; }
      // Pendant le tir, le défenseur le plus proche de la voie vient la fermer.
      if (d === couvre) { const dz = d.av ? d.z : Math.max(zone(d.x) + 0.42, Math.min(d.z, p.z - 1.1)); x = mel(p.x, 0, 1 - dz / p.z); z = dz; v = T.vd; }
      if (tir) v *= d !== couvre ? 0.1 : T.ferme * (s.ph === "saut" ? (T.vrille ? 0.12 : 0.35) : 1) * (s.course === 2 ? 0.4 : 1);
      versP(d, x, z, v, 14, dt);
      // À l'aile, l'extérieur vient fermer l'angle.
      if (tir && aile(a) && !d.av && Math.abs(d.x - a.x) < 1.9 && d.x * a.x > 0) versP(d, a.x * 0.9, zone(a.x * 0.9) + 0.3, T.vd, 14, dt * 0.6);
    }
    for (let i = 0; i < s.D.length; i++) for (let j = i + 1; j < s.D.length; j++) { const u = s.D[i], w = s.D[j], dx = w.x - u.x, dz = w.z - u.z, l = Math.hypot(dx, dz) || 0.01; if (l < 0.96) { const k = (0.96 - l) / 2 / l; u.x -= dx * k; w.x += dx * k; } }
  }
  function garder(s, dt) {
    const g = s.G, E = g.E; if (g.plonge) return; const o = s.b, vise = s.ph === "saut" ? s.cible.x : 0; g.bal += dt * 2.3; const o2 = Math.abs(o.x) > 2.4 && o.z < 5, cz = s.sept ? 1.3 : o2 && s.ph !== "jeu" ? Math.max(1.05, Math.min(1.4, E.av)) : Math.min(E.av, g.sort ? E.av : 0.7), haut = s.ph === "saut" && s.cible.y > 1.2 && E.av > 1.4 && !s.sept, vz = haut ? 0.45 + 0.12 * s.T.niv : 2.4; g.z += borne((haut ? 0.8 : cz) - g.z, -vz * dt, vz * dt);
    const base = o.x * g.z / Math.max(2, o.z), dec = E.bal ? E.bal * Math.sin(g.bal) : borne(vise * E.lit + (g.cote || 0), -0.75, 0.75), v = E.bal ? 9 : 1.5 + s.T.vg * 0.35, but = borne(base, o2 ? -1.6 : -1.15, o2 ? 1.6 : 1.15); g.dec += borne(dec - g.dec, -v * dt, v * dt); const x = but + g.dec, vx = borne((x - g.x) / dt, -4.5, 4.5); g.vx = mel(g.vx, vx, 0.12); g.x += vx * dt;
  }
  // Où court un partenaire : la combinaison d'abord, puis des croisements tant que l'attaque dure ; après sa passe, chacun repart de l'avant (une-deux).
  function courir(s, a, i, dt) {
    const T = s.T, m = s.mir, id = m < 0 ? ({ rg: "rd", rd: "rg", ag: "ad", ad: "ag" })[a.id] || a.id : a.id, C1 = s.comb[id]; let x = a.hx, z = a.hz, v = 3; a.vole = false;
    if (a.appel) { a.appel.t += dt; if (a.appel.t > 1.7) a.appel = null; else return [a.appel.x, a.appel.z, 4.6]; }
    if (a.id === "pv") {
      // Le pivot : il bloque le défenseur qui sort, ou cherche l'intervalle.
      if (s.comb.bloc && s.faceA && s.faceA.z > 7 && s.ta < 7) { const d = s.faceA; if (Math.hypot(a.x - d.x, a.z - d.z) < 0.95) { d.tenu2 = s.t + 0.25; a.bloque = s.t; } return [d.x - 0.5 * Math.sign(d.x || 1), d.z - 0.45, 4]; }
      if (a.cx === undefined || s.t > a.cxT) { let e0 = -1, bx = a.x; for (let q = -2.2; q <= 2.2; q += 0.4) { let e = 9; for (const d of s.D) if (d.z < 7.4) e = Math.min(e, Math.abs(d.x - q)); e -= 0.12 * Math.abs(q - a.x); if (e > e0) { e0 = e; bx = q; } } a.cx = bx; a.cxT = s.t + 0.3; } return [a.cx, zone(a.cx) + 0.28, 2.1];
    }
    if (C1 && s.ta < 4.6) { for (const [t, x1, z1, v1] of C1) if (s.ta >= t) { x = x1 * m; z = z1; v = v1; } a.vole = s.comb.vole === id && s.ta >= 2; if (T.contre) z -= 0; return [x, z, v]; }
    // Au-delà : les arrières échangent leurs places deux à deux.
    if (arriere(a) && a.but) { x = a.but[0]; z = a.but[1]; v = 3.8; } return [x + 0.15 * Math.sin(s.t * 0.9 + i), z + 0.2 * Math.sin(s.t * 1.2 + i * 2), v];
  }
  // Dès que l'élan part, un partenaire trop près du tireur, ou sur son chemin, s'écarte d'un pas de côté.
  function ecarter(s, a) { const t = s.A[s.por], E = s.elan; if (!E || !t || !/elan|saut/.test(s.ph)) return [a.x, a.z, 1.4]; const cx = mel(t.x, E.p.x, 0.5), d = a.x - cx, z0 = Math.min(t.z, E.p.z) - 2.7, z1 = Math.max(E.z0, t.z) + 2.4; if (Math.abs(d) > 1.6 || a.z < z0 || a.z > z1) return [a.x, a.z, 1.4]; let sg = d < 0 ? -1 : 1; if (Math.abs(cx + sg * 1.2) > 4.7) sg = -sg; return [borne(cx + sg * 1.75, -4.7, 4.7), a.z, 5.5]; }
  // Le tir au buzzer : le dernier du niveau.
  const buzzer = s => s.faits.length >= s.attMax - 1;
  function unPas(s) {
    const T = s.T; if (s.ph === "fiche" || s.fini) return; const dt = PAS * (s.ph === "saut" ? allure(s) : s.ph === "jeu" && s.lent > 0 ? 0.42 : 1); s.tr += PAS; s.t += dt; s.tp += dt; if (s.lent > 0) s.lent -= PAS;
    const jeu = s.ph === "jeu" || s.ph === "entree"; if (s.ph === "attente") { if (s.tp > 0.1) attaquer(s); return; }
    const attend = jeu && !s.geste && s.tr < REG.attend; if (attend) s.duree = 0; else if (s.ph === "jeu" || s.ph === "elan" || s.ph === "saut") s.duree += dt; if (jeu && !(attend && s.ta > 2.6)) s.ta += dt; s.arbitre = s.ph === "jeu" && s.duree > s.limite * 0.62 ? s.arbitre || s.tr : 0; if (T.zones && jeu && s.geste && (s.zt += dt) > 3) allumer(s); if (T.fantome && s.ph !== "vol" && s.ph !== "res") s.ft = (s.ft || 0) + dt * (0.9 + 0.03 * T.niv); if (s.or && s.geste && (s.ph === "jeu" && s.b.z < 12 || s.ph === "elan")) s.or = Math.max(0, s.or - dt);
    if (s.ph === "jeu" && s.ta > 4.6 && (s.relT -= dt) < 0) { s.relT = 1.7; const L = s.A.filter((a, i) => arriere(a) && i !== s.por), P = [[-2.5, 9.7], [0, 10.2], [2.5, 9.7]]; const pris = s.A[s.por]; P.sort((a, b) => Math.abs(b[0] - pris.x) - Math.abs(a[0] - pris.x)); if (L.length > 1 && L[0].but && Math.abs(L[0].but[0] - P[0][0]) < 0.1) L.reverse(); L.forEach((a, k) => { a.but = P[k]; }); }
    s.A.forEach((a, i) => {
      if (s.t > (a.fin || 0)) a.pose = "pret"; if (a.chute) { const u = s.t - a.chute.t; a.y = Math.max(0, a.chute.y - 4.9 * u * u); a.x += a.chute.vx * dt; a.z += a.chute.vz * dt; if (!a.y) { const f = a.style === "plongeon" || a.style === "volee" ? 0.94 : 0.8; a.chute.vx *= f; a.chute.vz *= f; if (!a.pose_) a.pose_ = s.tr; if (Math.abs(a.chute.vx) + Math.abs(a.chute.vz) < 0.1) a.chute = null; } } if (s.sept || s.ph === "res" && i === s.por && s.tir || (s.ph === "elan" || s.ph === "saut" || s.ph === "vol") && i === s.por) return;
      if (i === s.por && !s.vol && jeu) {
        // Le porteur : il trotte vers la zone de tir ; doigt posé, il fonce, et le glissé l'oriente.
        const vite = s.tenu && !(s.feinte && s.t < s.feinte), bas = aile(a) ? 5.1 : a.id === "pv" || a.z < 6.6 ? a.z : REG.cale, v = vite ? REG.fonce : REG.trot, zc = vite ? Math.min(a.z, bas) - 1.2 : bas, xc = aile(a) ? a.hx : borne(a.x + (vite ? s.dir * 2.4 : 0) - (Math.abs(a.x) > 3 ? a.x * 0.2 : 0), -3.4, 3.4);
        if (attend && s.ta > 2.6) return versP(a, a.x, a.z, 1, 16, dt); if (a.z - zc < 0.05 && !vite) return versP(a, a.x * 0.98 + 0.1 * Math.sin(s.t), bas, 1.4, 16, dt); return versP(a, xc, zc, v, 16, dt);
      }
      if (s.vol && s.vol.vers === i) { const c = a.vole ? [a.x + a.vx * 0.3, Math.max(4.6, a.z - 1), 4.6] : [a.x + a.vx * 0.25, Math.max(aile(a) ? 5 : 9, a.z - 0.8), 3]; return versP(a, c[0], c[1], a.id === "pv" ? 0.6 : c[2], 16, dt); }
      const [x, z, v] = jeu ? courir(s, a, i, dt) : ecarter(s, a); if (attend && s.ta > 2.6) return versP(a, a.x, a.z, 1, 16, dt); versP(a, x, z, v, 13, dt);
    });
    // Une occasion s'ouvre chez un partenaire : le temps ralentit un instant, une fois toutes les deux secondes au plus.
    if (s.ph === "jeu" && !s.vol && (s.pasN = (s.pasN || 0) + 1) % 8 === 0) { let m = -1, e = 0; s.A.forEach((a, i) => { if (i !== s.por && libre(s, i)) { const o = trous(s, a).o + (a.vole ? 0.4 : 0) + (s.occ && s.occ.i === i ? 0.15 : 0); if (o > e) { e = o; m = i; } } }); if (m < 0) s.occ = null; else if (!s.occ || s.occ.i !== m) { s.occ = { i: m, t: s.tr }; if (!libre(s, s.por) && s.tr - s.lentT > 2 && s.geste) { s.lent = REG.occ; s.lentT = s.tr; ev(s, "occasion", s.A[m].x, 0, s.A[m].z); } } }
    if (s.ph === "saut" || s.ph === "elan") { const a = s.A[s.por]; if (!s.sept) { const E = s.elan; if (s.ph === "elan") { const u = Math.min(1, s.tp / E.T); a.x = mel(E.x0, E.x1, u); a.z = mel(E.z0, E.z1, u); } else { E.p = aile(a) ? depart(s, { id: a.id, hx: a.hx, x: E.x0, z: E.z0 }) : E.p; const v = s.tp / justes(s)[0][0], u = Math.min(v, 1 + (v - 1) * 0.15); a.x = mel(E.x1, E.p.x - 0.34, u); a.z = mel(E.z1, E.p.z, u); a.y = hauteur(s); } } else a.y = hauteur(s); a.vx = a.vz = 0; }
    if (s.ph !== "sept" && !s.sept) defendre(s, dt); garder(s, dt);
    if (s.ph === "saut") { const a = s.A[s.por]; s.b.x = a.x + 0.34; s.b.y = a.y + (s.elan.style === "hanche" ? 1.59 : REG.bras); s.b.z = a.z; aimanter(s, PAS); } else if (!s.vol && !s.tir) { tenir(s); if (s.ph === "elan") aimanter(s, PAS); if (s.feinte && s.t < s.feinte) s.b.y = 2; }
    switch (s.ph) {
      case "entree": if (s.tp > 0.3) { phase(s, "jeu"); if (s.file && s.file.passe !== undefined) { const f = s.file; s.file = null; passer(s, f.passe, s.tenu); } } break;
      case "jeu": {
        if (s.vol) {
          const v = s.vol, c = s.A[v.vers]; v.t += dt; const u = Math.min(1, v.t / v.T), yc = v.haut ? 2.2 : 1.35; s.b.x = mel(v.x0, c.x + 0.2, u); s.b.z = mel(v.z0, c.z - 0.25, u); s.b.y = mel(v.y0, yc, u) + 4 * v.h * u * (1 - u); s.garde = 0;
          if (u > 0.1) for (const d of s.D) { if (s.t < d.fige || v.sur || v.haut && u < 0.86) continue; if (s.b.y < 2.3 && Math.hypot(d.x - s.b.x, d.z - s.b.z) < T.coupe) { d.prend = s.t; s.vol = null; perdre(s, "Passe coupée !", "coupe"); return; } }
          if (u >= 1) { s.por = v.vers; s.vol = null; s.recu = s.t; c.appel = null; ev(s, "recu", s.b.x, s.b.y, s.b.z, s.course); const f = s.file; s.file = null; if (c.vole && c.z < 6.4) { s.tenuT = s.tr; if (s.tenu) partir(s, true, true); } else if (f && f.passe !== undefined && f.passe !== s.por) passer(s, f.passe, s.tenu); }
        } else { s.garde += dt; const a = s.A[s.por]; if (s.feinte && s.t >= s.feinte) { s.feinte = null; const f = s.file; s.file = null; if (f) passer(s, f.passe, s.tenu); }
          // Doigt posé et porteur dans la zone de tir : il prend son élan.
          if (s.tenu && main(s) && (s.tr - s.tenuT > 0.2 || s.garde > 0.2) && a.z <= (aile(a) ? 6.6 : REG.tir)) partir(s, false, a.vole && a.z < 6.4); if (s.garde > 1.1) s.course = 0; }
        if (s.ph === "jeu" && s.duree > s.limite && !s.vol) perdre(s, T.contre ? "Trop lent !" : "Jeu passif !", "siffle", null, { x: s.b.x, y: 2.8, z: s.b.z });
        break;
      }
      case "elan": if (s.tp >= s.elan.T) { const a = s.A[s.por]; phase(s, "saut"); ev(s, "saut", a.x, 0, a.z); } break;
      case "saut": if (s.tp >= dureeSaut(s) * 0.97) tirer(s); break;   // doigt gardé trop longtemps : un tir mou, en retombant
      case "sept": if (s.tenu && s.tp > 0.45) partirSept(s); else if (s.tp > 4) perdre(s, "Trop lent !", "siffle"); break;
      case "vol": { const r = s.tir; r.t += dt; const u = Math.min(r.fin, r.t / r.T), p = pos(r, u); s.b.x = p.x; s.b.y = p.y; s.b.z = p.z; if (u >= r.fin) { r.u = u; conclure(s); } break; }
      // Le doigt déjà reposé écourte l'attente.
      case "res": if (s.tp > (s.rejeu || REG.res) * (s.dernier ? 1.1 : 1) || s.tenu && s.tp > 0.55) { if (s.dernier) { s.fini = true; s.reussi = s.passe; } else attaquer(s); } break;
    }
  }
  function lancer(s) { if (s.ph === "fiche") phase(s, "attente"); }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  const COEUR = { orienter, geste, STYLES, COMBIS, dureeSaut, septMetres, creer, pas, lancer, tour, score, passer, appuyer, lacher, viser, trous, risque, libre, ombres, coupeur, sommet, depart, justes, cherche, qualite, allure, main, aile, arriere, REG, DUR, NIVEAUX, GARDIENS, DEFENSES, VOIE, ZONES, ORDRE, voulue, fantome, FANTOME, acquis, buzzer };

  /* ================= Le dessin ================= */
  const H = 640;   // hauteur des toiles de fond ; celle du jeu dépend de l'écran
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // La caméra : elle vise le point (tx, ty, tz) à la distance D, tournée de th par rapport à l'axe du but (sg : le côté d'où elle regarde), penchée de ph.
  // F, sa focale ; cx, cy : où le point visé tombe à l'écran. REF, de face et haute, ne sert qu'à peindre les toiles de fond.
  function camera(c, to) { const sn = Math.sin(c.th) * c.sg, cs = Math.cos(c.th), sp = Math.sin(c.ph), cp = Math.cos(c.ph); to = to || {}; to.d = [-sn * cp, -sp, -cs * cp]; to.r = [cs, 0, -sn]; to.u = [-sn * sp, cp, -cs * sp]; to.C = [c.tx - to.d[0] * c.D, c.ty - to.d[1] * c.D, c.tz - to.d[2] * c.D]; to.F = c.F; to.cx = c.cx; to.cy = c.cy; to.sg = c.sg; to.th = c.th; to.ph = c.ph; return to; }
  const REF = { d: [0, -Math.sin(0.77), -Math.cos(0.77)], r: [1, 0, 0], u: [0, Math.cos(0.77), -Math.sin(0.77)], C: [0, 16.2, 19.6], F: 712, cx: 180, cy: 0 };
  let CAM = REF; const PRES = 0.7;   // rien n'est projeté à moins de 70 cm de l'objectif
  const proj = (x, y, z) => { const c = CAM, a = x - c.C[0], b = y - c.C[1], e = z - c.C[2], p = Math.max(PRES, a * c.d[0] + b * c.d[1] + e * c.d[2]), k = c.F / p; return [c.cx + (a * c.r[0] + e * c.r[2]) * k, c.cy - (a * c.u[0] + b * c.u[1] + e * c.u[2]) * k, k, p]; };
  const fond3 = (x, y, z) => (x - CAM.C[0]) * CAM.d[0] + (y - CAM.C[1]) * CAM.d[1] + (z - CAM.C[2]) * CAM.d[2];   // la profondeur, sans butée
  REF.cy = 236 - proj(0, 0, 0)[1]; const sous = (c, f) => { const a = CAM; CAM = c; try { return f(); } finally { CAM = a; } };
  // Cadrer : pour une orientation et un recul donnés, la focale et le décalage qui font tenir ces points dans la boîte [x0, y0, x1, y1] ; kmin et kmax bornent l'échelle au point visé.
  function cadrerSur(v, L, b, kmin, kmax) { const c = camera(Object.assign({ F: 1, cx: 0, cy: 0 }, v)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; sous(c, () => { for (const q of L) { const p = proj(q[0], q[1], q[2]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } }); const F = borne(Math.min((b[2] - b[0]) / Math.max(1e-4, x1 - x0), (b[3] - b[1]) / Math.max(1e-4, y1 - y0)), kmin * v.D, kmax * v.D); return Object.assign({}, v, { F, cx: (b[0] + b[2]) / 2 - (x0 + x1) / 2 * F, cy: (b[1] + b[3]) / 2 - (y0 + y1) / 2 * F }); }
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
  const EQUIPES = [["les Réservistes", "#6FA9E0", "#FFFFFF", "#2D3F87"], ["le Magasin", "#3E9B76", "#D6F3E4", "#1D4F45"], ["la Logistique", "#E9C93D", "#5A3F12", "#3A2B5E"], ["la Garde de nuit", "#A92C6B", "#FFD6EC", "#3B1244"], ["la Stérilisation", "#DDF0F6", "#2C8FB0", "#2C6F92"], ["les Estivants", "#17A398", "#FFF1B8", "#0D5A66"], ["les Urgences", "#F4F4F8", "#D8402B", "#7C8199"], ["le Contrôle qualité", "#E9E4FF", "#B9791A", "#3A2A86"], ["l'Astreinte", "#35C4E6", "#FFFFFF", "#3F66D8"]];
  const TENUES = [O, P, V, "#5FBF97", B, Y, "#F4EEFF", "#D8573F"], PEAUX = ["#F6D3B0", "#E5B58C", "#B97F55", "#7F5136"], CHEVEUX = ["#3A2316", "#8C5A2C", "#1E1420", "#C98B3A", "#6B3A24"];
  function badaud(g, x, y, e, h, sombre) {
    const t = TENUES[Math.floor(h() * TENUES.length)], p = PEAUX[Math.floor(h() * PEAUX.length)], coif = h();
    g.fillStyle = sombre || t; g.beginPath(); g.roundRect(x - e * 0.5, y - e * 0.1, e, e * 1.25, [e * 0.42, e * 0.42, 0, 0]); g.fill(); if (!sombre) { g.fillStyle = "rgba(20,4,70,.25)"; g.fillRect(x + e * 0.12, y, e * 0.38, e * 1.1); }
    g.fillStyle = sombre || p; g.beginPath(); g.arc(x, y - e * 0.42, e * 0.36, 0, 6.3); g.fill(); if (!sombre) { g.fillStyle = coif < 0.4 ? "#A8E3F2" : CHEVEUX[Math.floor(coif * 5)]; g.beginPath(); g.arc(x, y - e * 0.52, e * 0.38, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); }
    if (h() < 0.22) { g.strokeStyle = sombre || p; g.lineWidth = e * 0.2; g.lineCap = "round"; g.beginPath(); g.moveTo(x - e * 0.4, y + e * 0.2); g.lineTo(x - e * 0.62, y - e * 0.7); g.moveTo(x + e * 0.4, y + e * 0.2); g.lineTo(x + e * 0.62, y - e * 0.7); g.stroke(); }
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
  /* --- Le lieu en trois dimensions : sol, lignes, palissade, tribunes, toile de fond --- */
  // Un polygone du monde, coupé au plan proche de l'objectif, tracé sans être peint.
  function face(g, L) { let n = 0; g.beginPath(); for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], u = fond3(a[0], a[1], a[2]) - PRES, v = fond3(b[0], b[1], b[2]) - PRES; if (u >= 0) { const p = proj(a[0], a[1], a[2]); g[n++ ? "lineTo" : "moveTo"](p[0], p[1]); } if (u >= 0 !== v >= 0) { const t = u / (u - v), p = proj(mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)); g[n++ ? "lineTo" : "moveTo"](p[0], p[1]); } } g.closePath(); return n; }
  const sol4 = (g, x0, x1, z0, z1) => face(g, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]), peint = (g, L, c) => { if (face(g, L)) { g.fillStyle = c; g.fill(); } };
  const ZB = -3.3, XB = 6.5, MIL = 16;   // la palissade : derrière le but et le long de la touche ; la ligne du milieu
  const GRAINS = (() => { const h = hasard(31), L = []; for (let i = 0; i < 420; i++) L.push([(h() - 0.5) * 13, h() * 26 - 3, h(), h()]); return L; })();
  // Les lignes, en points du sol : la zone, les neuf mètres, le rond central.
  const L6 = (() => { const L = []; for (let i = 0; i <= 40; i++) { const x = -4.13 + 8.26 * i / 40; L.push([x, zone(x)]); } return L; })(), L9 = (() => { const L = []; for (let i = 0; i <= 44; i++) { const a = Math.PI * i / 44; L.push([-Math.cos(a) * (Math.abs(Math.cos(a)) > 0.4 ? 5.6 : 5.6), 1.4 + 7.6 * Math.sin(a)]); } return L.filter(q => Math.abs(q[0]) < HW); })(), ROND = (() => { const L = []; for (let i = 0; i <= 36; i++) L.push([1.7 * Math.cos(i * 0.17453), MIL + 1.7 * Math.sin(i * 0.17453)]); return L; })();
  function bande(g, Q, l, tirets) { const n = Q.length; for (let i = 0; i < n - 1; i += tirets ? 4 : n) { const P = tirets ? Q.slice(i, i + 3) : Q; if (P.length < 2) continue; const A = [], B2 = []; for (let j = 0; j < P.length; j++) { const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], dx = b[0] - a[0], dz = b[1] - a[1], m = Math.hypot(dx, dz) || 1, nx = -dz / m * l, nz = dx / m * l; A.push([P[j][0] + nx, 0, P[j][1] + nz]); B2.push([P[j][0] - nx, 0, P[j][1] - nz]); } if (face(g, A.concat(B2.reverse()))) g.fill(); } }
  function sol(g, LI, nom, leger) {
    const loin = proj(0, 0, 0)[1], pres = proj(0, 0, 14)[1], grad = L => { const d = g.createLinearGradient(0, Math.min(loin, pres) - 40, 0, Math.max(loin, pres) + 90); L.forEach((c, i) => d.addColorStop(i / (L.length - 1), c)); return d; };
    g.fillStyle = grad(LI.tour); { const y0 = Math.min(proj(-XB, 0, ZB)[1], proj(XB, 0, ZB)[1]) - 6; g.fillRect(-20, Math.max(-60, y0), W + 40, 760); }   // au-dessus du pied de la palissade, le décor couvrira tout
    if (sol4(g, -HW, HW, 0, 2 * MIL)) { g.fillStyle = grad(LI.sol); g.fill(); }
    // La matière : lames du parquet, dalles, grille, ou grains.
    const lignes = (pasX, pasZ, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); const seg = (a, b) => { const u = fond3(...a) - PRES, v = fond3(...b) - PRES; if (u < 0 && v < 0) return; const q = t => [mel(a[0], b[0], t), 0, mel(a[2], b[2], t)], p = proj(...(u < 0 ? q(u / (u - v)) : a)), r = proj(...(v < 0 ? q(u / (u - v)) : b)); g.moveTo(p[0], p[1]); g.lineTo(r[0], r[1]); }; for (let x = -7; x <= 7; x += pasX) seg([x, 0, ZB], [x, 0, 26]); if (pasZ) for (let z = ZB; z < 26; z += pasZ) seg([-7, 0, z], [7, 0, z]); g.stroke(); };
    if (nom === "gymnase" || nom === "arene") { lignes(leger ? 1 : 0.5, 0, "rgba(50,15,0,.16)", 1); if (!leger) for (let i = 0; i < 90; i++) { const q = GRAINS[i], x = Math.round(q[0] / 0.5) * 0.5; if (sol4(g, x, x + 0.5, q[1], q[1] + 2.4)) { g.fillStyle = q[2] < 0.5 ? "rgba(60,20,0," + 0.1 * q[3] + ")" : "rgba(255,255,255," + 0.13 * q[3] + ")"; g.fill(); } } }
    else if (nom === "blanche") lignes(1.6, 1.6, "rgba(60,110,150,.28)", 1); else if (nom === "neon") lignes(1, 1, "rgba(130,80,255,.4)", 1.1);
    if (face(g, L6.map(q => [q[0], 0, q[1]]).concat([[4.13, 0, 0], [-4.13, 0, 0]]))) { g.globalAlpha = LI.sable || nom === "neige" ? 0.6 : 0.92; g.fillStyle = grad(LI.zone); g.fill(); g.globalAlpha = 1; }
    if (LI.sable || /neige|quai|toit/.test(nom)) for (let t = 0; t < 2; t++) { g.fillStyle = t ? "rgba(255,255,255,.34)" : "rgba(" + LI.teinte + ",.2)"; g.beginPath(); for (let i = t; i < (leger ? leger > 2 ? 90 : 200 : 420); i += 2) { const q = GRAINS[i]; if (fond3(q[0], 0, q[1]) < 1) continue; const p = proj(q[0], 0, q[1]), r = p[2] * (0.03 + 0.05 * q[2]) * (/quai|toit/.test(nom) ? 0.5 : 1); g.moveTo(p[0] + r, p[1]); g.ellipse(p[0], p[1], r, r * 0.42, 0, 0, 6.3); } g.fill(); }
    if (nom === "quai") for (const [x, z, r] of [[-3, 9, 0.9], [2.8, 12, 1.2], [-1.2, 14.5, 1.1], [3.4, 5, 0.7]]) { const L = []; for (let i = 0; i < 18; i++) L.push([x + r * Math.cos(i * 0.349) * (1 + 0.12 * Math.sin(i * 3)), 0, z + r * 0.7 * Math.sin(i * 0.349)]); if (face(g, L)) { g.fillStyle = "rgba(10,14,40,.5)"; g.fill(); g.strokeStyle = "rgba(255,200,120,.35)"; g.lineWidth = 1.4; g.stroke(); } }
    if (nom === "toit") { const L = []; for (let i = 0; i <= 30; i++) L.push([2.3 * Math.cos(i * 0.2094), 11 + 2.3 * Math.sin(i * 0.2094)]); g.fillStyle = "rgba(255,236,150,.6)"; bande(g, L, 0.1); for (const [a, b, c, d] of [[-0.9, -0.6, 9.8, 12.2], [0.6, 0.9, 9.8, 12.2], [-0.6, 0.6, 10.85, 11.15]]) if (sol4(g, a, b, c, d)) g.fill(); }
    // Ce que la lumière du lieu pose au sol.
    g.save(); g.globalCompositeOperation = "lighter"; const nappe = (Q, a) => peint(g, Q.map(q => [q[0], 0, q[1]]), "rgba(" + LI.lum + "," + a + ")"); if (nom === "gymnase") for (let i = 0; i < 5; i++) nappe([[-6, -1 + i * 4], [-6, 1 + i * 4], [3.6, 5.4 + i * 4], [3.6, 3 + i * 4]], 0.15); if (nom === "blanche") for (let i = 0; i < 5; i++) nappe([[-4.6 + i * 2.3, -2], [-4 + i * 2.3, -2], [-4 + i * 2.3, 24], [-4.6 + i * 2.3, 24]], 0.3); if (nom === "plage") nappe([[-1, ZB], [1, ZB], [4, 20], [-4, 20]], 0.24); if (nom === "toit") nappe([[7, -3], [7, 9], [-6, 18], [-4, 5]], 0.2);
    if (LI.brille > 0.1 && leger < 3) for (const [x, z] of [[-3, 2], [0, 6], [3, 10], [-2, 14]]) { if (fond3(x, 0, z) < 1.5) continue; const p = proj(x, 0, z), r = p[2] * 1.7; g.save(); g.translate(p[0], p[1]); g.scale(1, 0.3); halo(g, 0, 0, r, nom === "neon" ? "110,80,255" : LI.lum, 0.34 * LI.brille / 0.3); g.restore(); } g.restore();
  }
  // Les lignes, à part : elles restent nettes quand le fond est peint à moindre finesse. La nuit, une bande pâle plus large fait leur halo.
  function lignes3(g, LI, leger) {
    g.save(); g.fillStyle = LI.ligne; if (LI.nuit && !leger) { g.globalAlpha = 0.2; bande(g, L6, 0.17); bande(g, ROND, 0.17); g.globalAlpha = 1; } const l = 0.05; bande(g, L6, l); bande(g, L9, l, 1); bande(g, ROND, l); const lg = (a, b, c, d) => { if (sol4(g, a, b, c, d)) g.fill(); }; lg(-0.5, 0.5, 7 - l, 7 + l); lg(-HW, HW, -l, l); lg(-HW - l, -HW + l, 0, 2 * MIL); lg(HW - l, HW + l, 0, 2 * MIL); lg(-HW, HW, MIL - l, MIL + l); g.restore();
  }
  // Une toile tendue sur un plan vertical, de a à b (points [x, z]) entre deux hauteurs, posée par lés : chacun est une image déformée en parallélogramme.
  function tendre(g, im, a, b, y0, y1, s0, s1, n, part) {
    const hi = im.height * (part || 1);   // part : ce qu'on montre de la toile, depuis le haut
   
    // Des lés de même largeur à l'écran, sur la seule partie visible : à l'écran, l'abscisse avance comme t, la profondeur la redresse.
    const ym = (y0 + y1) / 2, d0 = fond3(a[0], ym, a[1]), d1 = fond3(b[0], ym, b[1]); if (d0 < PRES && d1 < PRES) return; let ua = 0, ub = 1; if (d0 < PRES + 0.2) ua = (PRES + 0.2 - d0) / (d1 - d0); if (d1 < PRES + 0.2) ub = (PRES + 0.2 - d0) / (d1 - d0); const da = mel(d0, d1, ua), db = mel(d0, d1, ub), xg = proj(mel(a[0], b[0], ua), ym, mel(a[1], b[1], ua))[0], xd = proj(mel(a[0], b[0], ub), ym, mel(a[1], b[1], ub))[0]; if (Math.abs(xd - xg) < 1) return; let ta = borne((-40 - xg) / (xd - xg), 0, 1), tb = borne((W + 40 - xg) / (xd - xg), 0, 1); if (ta > tb) { const q = ta; ta = tb; tb = q; } if (tb - ta < 1e-4) return; const en = t => ua + (ub - ua) * t * da / ((1 - t) * db + t * da);
    const T0 = 0; for (let i = 0; i < n; i++) { const u = en(mel(ta, tb, i / n)), v = en(mel(ta, tb, (i + 1) / n)), xa = mel(a[0], b[0], u), za = mel(a[1], b[1], u), xb = mel(a[0], b[0], v), zb = mel(a[1], b[1], v); if (fond3(xa, y0, za) < PRES || fond3(xb, y0, zb) < PRES) continue; const A = proj(xa, y1, za), B1 = proj(xb, y1, zb), C1 = proj(xa, y0, za); if (Math.max(A[0], B1[0]) < -4 || Math.min(A[0], B1[0]) > W + 4) continue; const sx = (s0 + (s1 - s0) * u) * im.width, sw = Math.min((s1 - s0) * (v - u) * im.width, im.width); g.save(); g.transform((B1[0] - A[0] + Math.sign(B1[0] - A[0]) * 0.7) / sw, (B1[1] - A[1]) / sw, (C1[0] - A[0]) / hi, (C1[1] - A[1]) / hi, A[0], A[1]); const m = ((sx % im.width) + im.width) % im.width, l1 = Math.min(sw, im.width - m); g.drawImage(im, m, 0, l1, hi, 0, 0, l1, hi); if (l1 < sw - 0.5) g.drawImage(im, 0, 0, sw - l1, hi, l1, 0, sw - l1, hi); g.restore(); } void T0;
  }
  // Ce que chaque lieu porte autour du terrain : gradins, tissu de la palissade, textes.
  const TOUR = {
    gymnase: { rangs: 2, pal: ["#26076D", "#ECD567"], marche: ["#A56A3B", "#7C4A25"], mots: ["PHARMACOTECHNIE", "SPORT ET SANTÉ", "DOSE DE BUTS"] }, quai: { rangs: 1, pal: ["#ECC230", "#1B1F33"], marche: ["#3B4570", "#232B4D"], mots: ["QUAI DE LIVRAISON", "LOT LIBÉRÉ", "FRAGILE"] },
    neige: { rangs: 1, pal: ["#D8402B", "#FFFFFF"], marche: ["#F4F9FF", "#B9CDF0"], mots: ["CHAÎNE DU FROID", "2 À 8 DEGRÉS", "PHARMACOTECHNIE"] }, blanche: { rangs: 1, pal: ["#2C8FB0", "#FFFFFF"], marche: ["#DCEBF2", "#A9C8D6"], mots: ["CLASSE C", "ATMOSPHÈRE CONTRÔLÉE", "LOT LIBÉRÉ"] },
    plage: { rangs: 1, pal: ["#FFF1B8", "#D8402B"], marche: ["#C98250", "#8A4B3A"], mots: ["SABLE STÉRILE", "BUVETTE", "PHARMACOTECHNIE"] }, toit: { rangs: 1, pal: ["#3F4370", "#FFFBF2"], marche: ["#6E739B", "#4B4F78"], mots: ["HÉLISTATION", "PHARMACOTECHNIE", "VENT FAIBLE"] },
    arene: { rangs: 5, pal: ["#0A0330", "#FFE27A"], marche: ["#2C1874", "#160A44"], mots: ["PHARMACOTECHNIE", "LOT LIBÉRÉ", "SANS UNE BULLE", "FINALE"] }, neon: { rangs: 3, pal: ["#080322", "#4CF3E0"], marche: ["#150D48", "#090528"], mots: ["SECTEUR COUPÉ", "GROUPE EN ROUTE", "PHARMACOTECHNIE"] },
  };
  // Les toiles d'un lieu : fond, public (quatre rangées différentes), palissade. Peintes une fois ; un seul lieu en mémoire.
  const PEINTS = {};
  function peindre(nom) {
    if (PEINTS[nom]) return PEINTS[nom]; for (const k in PEINTS) delete PEINTS[k]; const e = 3, HT = YM + 2, fond = toile(W * e, HT * e), rien = toile(4, 4).getContext("2d"), g = fond.getContext("2d"), h = hasard(nom.length * 77 + 5), To = TOUR[nom]; g.scale(e, e); sous(REF, () => DECORS[nom](g, h, rien));
    const foule = [0, 1, 2].map(r => { const c = toile(1400, 150), f = c.getContext("2d"); for (let x = 20; x < 1400; x += 47) if (h() < 0.93) { f.save(); f.translate(x + (h() - 0.5) * 8, 74 + h() * 10); spectateur(f, 40, h, nom); f.restore(); } return c; });
    const pal = toile(2048, 84), p = pal.getContext("2d"); p.fillStyle = To.pal[0]; p.fillRect(0, 0, 2048, 84); p.fillStyle = "rgba(255,255,255,.16)"; p.fillRect(0, 0, 2048, 7); p.fillStyle = "rgba(0,0,30,.22)"; p.fillRect(0, 70, 2048, 14); const n = To.mots.length; To.mots.forEach((m, i) => { const l = 2048 / n; p.font = "800 48px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const w = p.measureText(m).width; texte(p, m, (i + 0.5) * l, 42, Math.min(48, 48 * (l - 90) / w), To.pal[1]); p.fillStyle = To.pal[1]; p.globalAlpha = 0.5; p.fillRect(i * l - 3, 14, 6, 50); p.globalAlpha = 1; });
    // La même tribune d'un seul tenant : une seule toile à tendre sur un appareil lent.
    const haut = 1.5 + (To.rangs - 1) * 0.62, bloc = toile(2048, haut * 88), b = bloc.getContext("2d"), yb = y => (haut - y) * 88; for (let r = To.rangs - 1; r >= 0; r--) { const y = 0.5 + r * 0.62; b.drawImage(foule[r % 3], 0, 0, 1400, 150, 0, yb(y + 1), 2048, 132); b.fillStyle = To.marche[0]; b.fillRect(0, yb(y - 0.02), 2048, 200); }
    return PEINTS[nom] = { fond, foule, pal, HT, bloc, haut, banc: banc() };
  }
  // Le banc de touche : cinq remplaçants assis, la caisse de flacons, l'entraîneur debout qui montre du bras.
  function banc() {
    const c = toile(700, 218), g = c.getContext("2d"), tube = (L, l, coul) => { for (const [w, k] of [[l + 6, N], [l, coul]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); L.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.stroke(); } }, tete = (x, y, p, i) => { g.lineWidth = 3; g.strokeStyle = N; g.fillStyle = p; g.beginPath(); g.arc(x, y, 17, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#A8E3F2"; g.beginPath(); g.arc(x, y - 4, 18, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); g.stroke(); g.fillStyle = N; g.beginPath(); g.arc(x + 4, y + 2, 2.2, 0, 6.3); g.arc(x + 12, y + 2, 2.2, 0, 6.3); g.fill(); g.lineWidth = 2.4; g.beginPath(); g.arc(x + 8, y + 6, 4.5, 0.3 + (i % 2) * 0.4, 2.8); g.stroke(); };
    g.lineCap = g.lineJoin = "round"; for (const x of [40, 300, 545]) tube([[x, 146], [x, 206]], 7, "#8D93BF"); tube([[24, 142], [562, 142]], 15, "#5B38C4");
    for (let i = 0; i < 5; i++) { const x = 72 + i * 104, p = PEAUX[(i * 3 + 1) % 4], v = i % 3; tube([[x - 6, 136], [x + 26, 140], [x + 30, 192]], 15, "#3B1C8C"); tube([[x + 31, 172], [x + 31, 198], [x + 42, 202]], 10, "#FFFBF2"); tube([[x - 4, 92], [x - 2, 130]], 36, O); if (v === 0) tube([[x + 2, 88], [x + 26, 64], [x + 20, 34]], 10, p); else tube([[x + 2, 90], [x + 24, 112], [x + 32, 132]], 10, p); tete(x, 54, p, i); }
    g.fillStyle = "#3FA9C9"; g.strokeStyle = N; g.lineWidth = 3; g.beginPath(); g.rect(574, 176, 46, 28); g.fill(); g.stroke(); for (let i = 0; i < 3; i++) { g.fillStyle = "#EAF9FF"; g.beginPath(); g.rect(579 + i * 13, 160, 9, 18); g.fill(); g.stroke(); }
    tube([[650, 130], [644, 200], [654, 204]], 13, "#1B1446"); tube([[656, 130], [662, 200], [672, 204]], 13, "#1B1446"); tube([[652, 74], [653, 122]], 34, "#FFF3DC"); tube([[644, 66], [614, 52], [588, 40]], 11, "#FFF3DC"); tete(654, 34, PEAUX[2], 1); return c;
  }
  // Un spectateur en buste, e : sa taille ; bras levés ou non, charlotte, écharpe, foulard ; silhouettes la nuit.
  function spectateur(g, e, h, nom) {
    const nuit = nom === "neon", ombre = nom === "plage", t = nuit ? "#1B1152" : ombre ? "#4A1B50" : TENUES[Math.floor(h() * TENUES.length)], p = nuit ? "#2A1C70" : ombre ? "#5E2A55" : PEAUX[Math.floor(h() * PEAUX.length)], bras = h(), c = h(); g.lineCap = g.lineJoin = "round";
    if (bras < 0.34) { g.strokeStyle = N; g.lineWidth = e * 0.32; g.beginPath(); g.moveTo(-e * 0.36, e * 0.1); g.lineTo(-e * 0.62, -e * 0.55); g.lineTo(-e * 0.5, -e * 1.05); g.moveTo(e * 0.36, e * 0.1); g.lineTo(e * 0.62, -e * 0.55); g.lineTo(e * 0.5, -e * 1.05); g.stroke(); g.strokeStyle = p; g.lineWidth = e * 0.2; g.stroke(); if (nuit) { g.strokeStyle = ["#4CF3E0", "#FF4FB0", "#FFE27A"][Math.floor(c * 3)]; g.lineWidth = e * 0.14; g.beginPath(); g.moveTo(e * 0.46, -e * 1.0); g.lineTo(e * 0.7, -e * 1.55); g.stroke(); } }
    g.fillStyle = t; g.strokeStyle = N; g.lineWidth = e * 0.09; g.beginPath(); g.moveTo(-e * 0.56, e * 1.9); g.lineTo(-e * 0.54, e * 0.3); g.quadraticCurveTo(-e * 0.45, -e * 0.08, 0, -e * 0.08); g.quadraticCurveTo(e * 0.45, -e * 0.08, e * 0.54, e * 0.3); g.lineTo(e * 0.56, e * 1.9); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "rgba(20,4,70,.2)"; g.fillRect(e * 0.14, e * 0.04, e * 0.36, e * 1.8); if (c > 0.72 && !nuit) { g.fillStyle = O; g.fillRect(-e * 0.4, -e * 0.02, e * 0.8, e * 0.2); g.fillStyle = Y; g.fillRect(-e * 0.1, e * 0.1, e * 0.2, e * 0.6); }
    g.fillStyle = p; g.beginPath(); g.arc(0, -e * 0.42, e * 0.36, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = nuit ? "#120A3C" : c < 0.45 ? "#A8E3F2" : CHEVEUX[Math.floor(c * 5) % 5]; g.beginPath(); g.arc(0, -e * 0.5, e * 0.4, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); g.stroke(); if (!nuit && !ombre) { g.fillStyle = N; g.beginPath(); g.arc(-e * 0.13, -e * 0.38, e * 0.045, 0, 6.3); g.arc(e * 0.13, -e * 0.38, e * 0.045, 0, 6.3); g.fill(); g.lineWidth = e * 0.06; g.beginPath(); if (bras < 0.34) g.ellipse(0, -e * 0.21, e * 0.09, e * 0.1, 0, 0, 6.3); else g.arc(0, -e * 0.28, e * 0.11, 0.3, 2.8); g.stroke(); }
  }
  // Le tour du terrain, vu de l'axe : toile de fond, gradins en volume où le public saute rangée par rangée, palissade au fond et sur les deux touches.
  function tour3(g, LI, nom, DEC, t, joie, leger) {
    const To = TOUR[nom], n = To.rangs, haut = 0.55 + n * 0.62, axe = Math.abs(CAM.th || 0) < 0.2, sg = CAM.sg || 1, co = proj(axe ? 0 : -sg * (XB + 0.7 + n * 0.8), haut + 0.95, ZB - 0.7 - n * 0.8), ech = axe ? Math.max(1.02, co[2] / 27) : Math.max(1.9, co[2] / 17), lf = W * ech, yb = co[1] + 10 * ech, dx = 180 - lf / 2 + (axe ? co[0] - 180 : (co[0] - 180) * 0.12); g.imageSmoothingEnabled = true;
    { const pied = proj(axe ? 0 : -sg * XB, 0, ZB)[1] + 6; g.fillStyle = LI.tour[0]; g.fillRect(-40, -60, W + 80, 60 + Math.max(pied, yb + 20 * ech)); } g.drawImage(DEC.fond, borne(dx, W - lf - 14, 14), yb - (YM - 26) * ech, lf, DEC.HT * ech);
    // Une bande faite de trois pans : la touche de gauche, le fond, la touche de droite. Le pan qui serait entre l'objectif et le terrain ne se dessine pas.
    const lon = 27, gauche = CAM.C[0] > -XB + 0.4, droite = CAM.C[0] < XB - 0.4, n1 = leger ? 6 : 9;
    const bandeau = (d, y0, y1, im, s, by, pa) => { const x = XB + d, z = ZB - d; tendre(g, im, [-x, z], [x, z], y0 + by, y1 + by, s, s + 2 * x / 12.3, n1, pa); if (gauche) tendre(g, im, [-x, z + lon], [-x, z], y0 + by, y1 + by, s + 0.4, s + 2.6, n1, pa); if (droite) tendre(g, im, [x, z], [x, z + lon], y0 + by, y1 + by, s + 0.7, s + 2.9, n1, pa); };
    const mur = (d, y0, y1, c) => { const x = XB + d, z = ZB - d; peint(g, [[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]], c[1]); if (gauche) peint(g, [[-x, y0, z + lon], [-x, y0, z], [-x, y1, z], [-x, y1, z + lon]], c[0]); if (droite) peint(g, [[x, y0, z + lon], [x, y0, z], [x, y1, z], [x, y1, z + lon]], c[0]); };
    for (let r = n - 1; r >= 0; r--) { const d = 0.75 + r * 0.8, y = 0.5 + r * 0.62; bandeau(d, y - 0.14, y + 1.0, DEC.foule[r % 3], r * 0.37, joie > 0 ? joie * 0.16 * Math.abs(Math.sin(t * 8 + r * 1.3)) : 0.012 * Math.sin(t * 1.7 + r * 2), 0.76); mur(d - 0.4, y - 0.62, y - 0.02, To.marche); }
    bandeau(0, 0, 0.95, DEC.pal, 0, 0); peint(g, [[-XB, 0, ZB], [XB, 0, ZB], [XB, 0, ZB + 0.5], [-XB, 0, ZB + 0.5]], "rgba(" + LI.teinte + ",.3)");
    if (axe) { peint(g, [[1.95, 0, ZB + 0.95], [6.3, 0, ZB + 0.95], [6.3, 0, ZB + 0.3], [1.95, 0, ZB + 0.3]], "rgba(" + LI.teinte + ",.34)"); tendre(g, DEC.banc, [2, ZB + 0.62], [6.4, ZB + 0.62], 0, 1.42, 0, 1, 2); }
  }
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
  /* --- Les joueurs : un squelette en trois dimensions, vu sous tout angle --- */
  // Une pose : hauteur du bassin, buste penché de côté et en avant, torsion, puis main gauche, main droite, pied gauche, pied droit (droite, haut, avant).
  const AMPLE = 1.2, GABARIT = 1.1;   // les bonshommes, un peu plus grands que nature, pour se lire sur un téléphone
  const plie = (a, b, l, l2, dx, dy, dz) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], L = Math.hypot(vx, vy, vz) || 0.01, t = borne((l * l - l2 * l2 + L * L) / (2 * L * L), 0, 1), k = (dx * vx + dy * vy + dz * vz) / (L * L), px = dx - k * vx, py = dy - k * vy, pz = dz - k * vz, n = Math.hypot(px, py, pz) || 1, h = Math.sqrt(Math.max(0, l * l - t * t * L * L)) / n; return [a[0] + vx * t + px * h, a[1] + vy * t + py * h, a[2] + vz * t + pz * h]; };
  const teinter = (c, k) => { const n = parseInt(c.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; }, NUANCES = {}, nu = (c, k) => { const q = c + k; return NUANCES[q] || (NUANCES[q] = teinter(c, k)); };
  // E : où dessiner (ctx), le lieu (LI), l'allègement (leger) et le logo s'il est chargé. Le jeu et ses règles illustrées partagent ces dessins.
  // p : place, y, cap (0 vers le but, pi vers vous), roule et bascule : le corps entier couché de côté ou en avant ; j : pose ; o : couleurs et accessoires ; mainB : le ballon tenu à droite.
  function bonhomme(E, p, cap, j, o, mainB) {
    const { ctx, LI, leger, logo } = E, K = AMPLE * (o.K || 1), cs = Math.cos(cap), sn = Math.sin(cap), y0 = p.y || 0, ba = p.bascule || 0, ro = p.roule || 0, cb = Math.cos(ba), sb = Math.sin(ba), cr = Math.cos(ro), sr = Math.sin(ro), pivot = 0.95;
    // Du corps au monde : droite, haut, avant ; bascule et roulis autour du bassin.
    const M = q => { let [r, u, f] = q; if (ba || ro) { u -= pivot; const u1 = u * cb - f * sb, f1 = u * sb + f * cb; const r1 = r * cr + u1 * sr; u = -r * sr + u1 * cr + pivot; r = r1; f = f1; } return [p.x + K * (r * cs + f * sn), y0 + K * u, p.z + K * (r * sn - f * cs)]; }, P3 = q => { const w = M(q); return proj(w[0], w[1], w[2]); };
    const tw = j[3], ct = Math.cos(tw) * 0.205, st = Math.sin(tw) * 0.205, hy = j[0], ex = j[1], ef = j[2], sy = hy + 0.49, th = tw * 0.35, hc = Math.cos(th) * 0.105, hs = Math.sin(th) * 0.105;
    const eL = [-ct + ex, sy, ef + st], eR = [ct + ex, sy, ef - st], bL = [-hc, hy, hs], bR = [hc, hy, -hs], mL = [j[4], j[5], j[6]], mR = [j[7], j[8], j[9]], pL = [j[10], j[11] + 0.06, j[12]], pR = [j[13], j[14] + 0.06, j[15]];
    const borner = (a, b, l) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d > l) for (let i = 0; i < 3; i++) b[i] = a[i] + (b[i] - a[i]) * l / d; }; borner(eL, mL, 0.6); borner(eR, mR, 0.6); borner(bL, pL, 0.92); borner(bR, pR, 0.92);
    const cL = plie(eL, mL, 0.3, 0.32, -0.6, -0.8, -0.35), cR = plie(eR, mR, 0.3, 0.32, 0.6, -0.8, -0.35), gL = plie(bL, pL, 0.47, 0.47, -0.22, 0.1, 1), gR = plie(bR, pR, 0.47, 0.47, 0.22, 0.1, 1);
    const [EL, ER, BL2, BR2, ML, MR, PL, PR, CL, CR, GL, GR] = [eL, eR, bL, bR, mL, mR, pL, pR, cL, cR, gL, gR].map(P3), k = proj(p.x, y0 + 1.2, p.z)[2] * K, bord = Math.max(1.1, k * (k < 56 ? 0.042 : 0.03)), L = [], fin = !leger && k > 46;
    // D'où vient le regard, dans le repère du corps : devant (f > 0) ou derrière.
    const c0 = CAM.C, vx = c0[0] - p.x, vy = c0[1] - y0 - 1.2, vz = c0[2] - p.z, vn = Math.hypot(vx, vy, vz) || 1, vr = (vx * cs + vz * sn) / vn, vf = (vx * sn - vz * cs) / vn, lum = LI.cote === undefined ? -1 : LI.cote;
    ctx.lineCap = ctx.lineJoin = "round";
    // Un membre : contour, couleur, puis l'ombre d'un côté et la lumière de l'autre.
    const trace = (pts, w, c, n) => { if (n !== 0) { ctx.strokeStyle = N; ctx.lineWidth = w * k + bord * 2; ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.stroke(); } ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.stroke(); if (fin) { const d = w * k * 0.25; ctx.strokeStyle = "rgba(" + LI.teinte + ",.24)"; ctx.lineWidth = w * k * 0.44; ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0] - lum * d, q[1] + d * 0.3)); ctx.stroke(); ctx.strokeStyle = LI.liser || "rgba(255,255,255,.34)"; ctx.lineWidth = Math.max(0.8, w * k * 0.13); ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0] + lum * d * 1.35, q[1] - d * 0.2)); ctx.stroke(); } };
    const ptm = (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t)], prof = (...q) => q.reduce((s, a) => s + a[3], 0) / q.length;
    const jambe = (B2, G2, Q, c) => () => { trace([B2, G2, Q], 0.15, o.bas || o.peau); trace([ptm(G2, Q, 0.5), Q], 0.135, o.chaus || "#FFFFFF"); if (fin && o.bande) { ctx.strokeStyle = o.bande; ctx.lineWidth = k * 0.04; const a = ptm(G2, Q, 0.52), n = Math.hypot(Q[0] - G2[0], Q[1] - G2[1]) || 1, nx = -(Q[1] - G2[1]) / n * k * 0.06, ny = (Q[0] - G2[0]) / n * k * 0.06; ctx.beginPath(); ctx.moveTo(a[0] - nx, a[1] - ny); ctx.lineTo(a[0] + nx, a[1] + ny); ctx.stroke(); } trace([B2, ptm(B2, G2, 0.66)], 0.215, o.short); ctx.fillStyle = o.genou || N; ctx.beginPath(); ctx.arc(G2[0], G2[1], k * 0.07, 0, 6.3); ctx.fill();
      const t = P3([c[0], c[1] - 0.035, c[2] - 0.07]), f = P3([c[0], c[1] - 0.05, c[2] + 0.16]); trace([t, f], 0.115, o.pied || O); if (fin) { ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = k * 0.03; ctx.beginPath(); ctx.moveTo(t[0], t[1] + k * 0.045); ctx.lineTo(f[0], f[1] + k * 0.045); ctx.stroke(); } };
    const bras = (E2, C2, Q, dr) => () => { trace([E2, C2, Q], 0.105, o.long ? o.a : o.peau); trace([E2, ptm(E2, C2, 0.62)], 0.15, o.a); if (fin && !o.long) { const a = ptm(E2, C2, 0.62), n = Math.hypot(C2[0] - E2[0], C2[1] - E2[1]) || 1, nx = -(C2[1] - E2[1]) / n * k * 0.075, ny = (C2[0] - E2[0]) / n * k * 0.075; ctx.strokeStyle = o.b; ctx.lineWidth = k * 0.035; ctx.beginPath(); ctx.moveTo(a[0] - nx, a[1] - ny); ctx.lineTo(a[0] + nx, a[1] + ny); ctx.stroke(); } ctx.fillStyle = o.gants || o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.arc(Q[0], Q[1], k * (o.gants ? 0.088 : 0.064), 0, 6.3); ctx.fill(); ctx.stroke(); if (dr && mainB) { mainB(); ctx.fillStyle = o.peau; ctx.beginPath(); ctx.arc(Q[0], Q[1] + k * 0.02, k * 0.05, 0, 6.3); ctx.fill(); ctx.lineWidth = bord * 0.7; ctx.stroke(); } };
    L.push([prof(BL2, GL, PL), jambe(BL2, GL, PL, pL)], [prof(BR2, GR, PR), jambe(BR2, GR, PR, pR)], [prof(EL, CL, ML) - 0.02, bras(EL, CL, ML, 0)], [prof(ER, CR, MR) - 0.02 - (mainB ? 0.1 : 0), bras(ER, CR, MR, 1)]);
    // Le buste : un volume aux coins ronds ; pli du maillot, parement, puis numéro ou logo posé à plat sur le dos ou la poitrine.
    const coL = P3([ex, sy + 0.07, ef]), T0 = [EL, ER, BR2, BL2]; L.push([prof(EL, ER, BL2, BR2), () => {
      const poly = d => { ctx.beginPath(); T0.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](q[0], q[1])); ctx.closePath(); void d; }; ctx.strokeStyle = N; ctx.lineWidth = k * 0.175 + bord * 2; poly(); ctx.stroke(); ctx.strokeStyle = o.a; ctx.fillStyle = o.a; ctx.lineWidth = k * 0.175; poly(); ctx.stroke(); ctx.fill(); trace([BL2, BR2], 0.17, o.short, 0);
      const mx = (EL[0] + ER[0] + BL2[0] + BR2[0]) / 4, my = (EL[1] + ER[1] + BL2[1] + BR2[1]) / 4, lx = Math.max(k * 0.16, Math.abs(ER[0] - EL[0]) / 2 + k * 0.08);
      if (!leger) { ctx.save(); ctx.lineWidth = k * 0.16; poly(); ctx.clip(); const g = ctx.createLinearGradient(mx - lx, 0, mx + lx, 0), s1 = "rgba(255,255,255,.3)", s2 = "rgba(" + LI.teinte + ",.36)"; g.addColorStop(0, lum < 0 ? s1 : s2); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, lum < 0 ? s2 : s1); ctx.fillStyle = g; ctx.fillRect(mx - lx * 2, my - k, lx * 4, k * 2); ctx.restore(); if (fin) { ctx.strokeStyle = "rgba(" + LI.teinte + ",.26)"; ctx.lineWidth = k * 0.022; ctx.beginPath(); for (const [a, b, c, d] of [[-0.12, 0.12, -0.02, 0.02], [0.13, 0.16, 0.05, 0.04], [-0.05, 0.08, 0.08, 0.02]]) { const u = P3([a + ex * 0.4, hy + b, ef * 0.3]), v = P3([c + ex * 0.4, hy + d, ef * 0.2]); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); } ctx.stroke(); } }
      // Le motif suit le plan du dos : deux vecteurs, l'épaule et la colonne.
      const dos = vf < 0, d2 = (dos ? 1 : -1), rx = (ER[0] - EL[0]) / 2 * d2, ry = (ER[1] - EL[1]) / 2 * d2, ux = ((EL[0] + ER[0]) - (BL2[0] + BR2[0])) / 2, uy = ((EL[1] + ER[1]) - (BL2[1] + BR2[1])) / 2, n1 = Math.hypot(rx, ry) || 1; if (n1 > k * 0.07) { ctx.save(); ctx.transform(rx / 0.205 / 100, ry / 0.205 / 100, -ux / 0.49 / 100, -uy / 0.49 / 100, mx + ux * 0.06, my + uy * 0.06); if (o.logo && dos && logo && k > 84) { const r = 14.5 * Math.min(1.15, o.logo); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill(); ctx.drawImage(logo, -r * 0.95, -r * 0.95, r * 1.9, r * 1.9); } else texte(ctx, o.num, 0, 1, k < 84 ? o.num.length > 1 ? 32 : 38 : 27, o.b); ctx.restore(); }
    }]);
    // La tête : cou, visage tourné vers son regard, charlotte.
    const T = [ex * 1.25, sy + 0.27, ef * 1.3 + 0.03], q = P3(T); L.push([q[3] - 0.09, () => {
      const r = k * 0.14, tour = o.tourne || 0, ct2 = Math.cos(tour), st2 = Math.sin(tour), X = (a, b, c) => { const w = P3([T[0] + 0.14 * (a * ct2 + c * st2), T[1] + 0.14 * b, T[2] + 0.14 * (c * ct2 - a * st2)]); return w; }, vis = X(0, 0, 1), devant = q[3] - vis[3] > -0.045; trace([coL, q], 0.1, o.peau); ctx.fillStyle = o.peau; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 1.1, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      if (devant) {
        const h = o.humeur || 0; ctx.save(); ctx.beginPath(); ctx.ellipse(q[0], q[1], r * 0.96, r * 1.06, 0, 0, 6.3); ctx.clip(); if (o.masque) { const m = X(0, -0.42, 0.9); ctx.fillStyle = o.masque; ctx.beginPath(); ctx.ellipse(m[0], m[1] + r * 0.1, r * 0.92, r * 0.56, 0, 0, 6.3); ctx.fill(); }
        for (const c of [-0.42, 0.42]) { const e = X(c, 0.08, 0.86); if (e[3] > q[3] + 0.02) continue; ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(e[0], e[1], r * 0.23, r * (h === 2 ? 0.16 : 0.28), 0, 0, 6.3); ctx.fill(); ctx.fillStyle = N; ctx.beginPath(); ctx.arc(e[0] + (vis[0] - q[0]) * 0.1, e[1] + r * 0.04, r * 0.14, 0, 6.3); ctx.fill(); ctx.strokeStyle = N; ctx.lineWidth = bord * 1.1; const s = c > 0 ? 1 : -1, b1 = X(c - 0.24 * s, 0.4 + (o.fache ? -0.12 : h === 1 ? 0.12 : h === 3 ? 0.18 : 0), 0.86), b2 = X(c + 0.26 * s, 0.4 + (o.fache ? 0.12 : h === 3 ? -0.08 : 0.02), 0.8); ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); }
        if (!o.masque) { const m = X(0, -0.46, 0.88); ctx.lineWidth = bord; ctx.strokeStyle = N; ctx.beginPath(); if (h === 1) { ctx.fillStyle = "#7A1F3A"; ctx.arc(m[0], m[1] - r * 0.1, r * 0.3, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke(); } else if (h === 3) { ctx.arc(m[0], m[1] + r * 0.28, r * 0.22, 3.5, 5.9); ctx.stroke(); } else if (h === 2 || o.fache) { ctx.fillStyle = "#FFFFFF"; ctx.roundRect(m[0] - r * 0.26, m[1] - r * 0.12, r * 0.52, r * 0.24, r * 0.1); ctx.fill(); ctx.stroke(); } else { ctx.moveTo(m[0] - r * 0.18, m[1]); ctx.quadraticCurveTo(m[0], m[1] + r * 0.12, m[0] + r * 0.2, m[1] - r * 0.02); ctx.stroke(); } } ctx.restore();
      }
      // La charlotte, bouffante, découvre le visage du côté du regard.
      const a = X(0, 0.34, -0.42), rx = r * 1.13, ry = r * (devant ? 0.86 : 1.04), ay = devant ? a[1] - r * 0.12 : q[1] - r * 0.12; ctx.fillStyle = o.coif; ctx.strokeStyle = N; ctx.lineWidth = bord; ctx.beginPath(); if (devant) { const f = borne((vis[0] - q[0]) / r, -1, 1); ctx.moveTo(q[0] - r * 1.1, q[1] - r * (0.16 - 0.3 * f) + r * 0.05); ctx.bezierCurveTo(q[0] - r * 1.35, q[1] - r * 1.5, q[0] + r * 1.35, q[1] - r * 1.5, q[0] + r * 1.1, q[1] - r * (0.16 + 0.3 * f) + r * 0.05); ctx.quadraticCurveTo(q[0] + f * r * 0.4, q[1] - r * 0.66, q[0] - r * 1.1, q[1] - r * (0.16 - 0.3 * f) + r * 0.05); } else ctx.ellipse(q[0], ay, rx, ry, 0, 0, 6.3); ctx.fill(); ctx.stroke(); if (fin) { ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = bord * 0.7; ctx.beginPath(); for (const b of [-0.5, 0, 0.5]) { ctx.moveTo(q[0] + b * r * 0.9, q[1] - r * 0.55); ctx.lineTo(q[0] + b * r * 0.5, q[1] - r * 1.02); } ctx.stroke(); }
    }]);
    void vr; L.sort((a, b) => b[0] - a[0]); for (const w of L) w[1](); return { tete: P3([0, sy + 0.5, 0]), k };
  }
  // Le but ; u : temps depuis que le ballon a touché le filet en filetX, filetY.
  function filets(E, u, filetX, filetY, vib) {
    const { ctx, LI } = E, e = 0.09, gonfle = u < 0.9 ? Math.exp(-u * 4.5) * Math.cos(u * 17) * 0.75 + 0.12 * (1 - u / 0.9) : 0, pr = (x, y) => { const d = Math.exp(-((x - filetX) * (x - filetX) + (y - filetY) * (y - filetY)) / 0.5); return proj(x, y, -0.95 + 0.35 * y / BH * 0.6 - gonfle * d); }; ctx.save();
    ctx.fillStyle = "rgba(" + LI.teinte + ",.3)"; ctx.beginPath(); for (const [x, y, z] of [[-BL, 0, 0], [BL, 0, 0], [BL, 0, -0.95], [-BL, 0, -0.95]]) { const p = proj(x, y, z); ctx.lineTo(p[0], p[1]); } ctx.fill(); ctx.strokeStyle = LI.nuit ? "rgba(140,250,240,.5)" : "rgba(255,255,255,.72)"; ctx.lineWidth = 0.75; ctx.beginPath();
    const nx = 14, ny = 9; for (let i = 0; i <= nx; i++) { const x = -BL + 2 * BL * i / nx; for (let j = 0; j <= ny; j++) { const p = pr(x, BH * j / ny); ctx[j ? "lineTo" : "moveTo"](p[0], p[1]); } const t = proj(x, BH, 0), q = pr(x, BH); ctx.moveTo(t[0], t[1]); ctx.lineTo(q[0], q[1]); } for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = pr(-BL + 2 * BL * i / nx, BH * j / ny); ctx[i ? "lineTo" : "moveTo"](p[0], p[1]); } for (const sg of [-1, 1]) for (let j = 0; j <= ny; j++) { const p = proj(sg * BL, BH * j / ny, 0), q = pr(sg * BL, BH * j / ny); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.stroke();
    const P0 = [proj(-BL, 0, 0), proj(-BL + (vib || 0), BH, 0), proj(BL + (vib || 0), BH, 0), proj(BL, 0, 0)], k = P0[0][2] * e * 1.5; ctx.lineCap = "butt"; ctx.lineJoin = "miter"; for (const [w, c, ti] of [[k + 2.6, N, 0], [k, "#FFFFFF", 0], [k, R, 1]]) { ctx.lineWidth = w; ctx.strokeStyle = c; if (ti) ctx.setLineDash([6.4, 6.4]); ctx.beginPath(); P0.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.stroke(); } ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P0[1][0], P0[1][1] - k * 0.25); ctx.lineTo(P0[2][0], P0[2][1] - k * 0.25); ctx.stroke(); ctx.restore();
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
    { const T = borne(r * 0.24, 8, 12), R1 = r + l * 0.6 + T * 0.85 + 4; picto(ctx, "hauteur", x + Math.cos(A(0.04)) * R1, y + Math.sin(A(0.04)) * R1, T, C, { fond: true, vif: true }); } // où en est le saut, à l'extérieur du pied de l'arc
    // Le curseur : une flèche blanche qui monte le long de l'arc.
    if (u >= 0) { const t = borne(u, 0, 1), a = A(t), vert = zones.some(q => t >= q[0] && t <= q[1]), e = vert ? 1.3 : 1; ctx.translate(x + Math.cos(a) * (r - l * 0.2), y + Math.sin(a) * (r - l * 0.2)); ctx.rotate(a + Math.PI); ctx.scale(e, e); ctx.beginPath(); ctx.moveTo(-l * 0.75, 0); ctx.lineTo(l * 0.95, -l * 0.72); ctx.lineTo(l * 0.95, l * 0.72); ctx.closePath(); ctx.fillStyle = vert ? "#FFFFFF" : C; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke(); ctx.fill(); }
    ctx.restore();
  }
  // Le viseur : net, blanc ; vert quand le saut est au sommet ; rouge barré d'une croix quand le mur ou le fantôme prendrait le tir.
  function viseur(ctx, x, y, e, etat) {
    const c = etat === "bloque" ? "#FF5A45" : etat === "vert" ? "#5CF0A0" : "#FFFFFF"; ctx.save(); ctx.lineCap = "round"; for (const [l, k] of [[e * 0.52, N], [e * 0.27, c]]) { ctx.strokeStyle = k; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, e, 0, 6.3); if (etat === "bloque") { const d = e * 0.42; ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); } else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + a * e * 0.62, y + b * e * 0.62); ctx.lineTo(x + a * e * 1.5, y + b * e * 1.5); } ctx.stroke(); } if (etat !== "bloque") { ctx.fillStyle = N; ctx.beginPath(); ctx.arc(x, y, e * 0.26, 0, 6.3); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, e * 0.16, 0, 6.3); ctx.fill(); } ctx.restore();
  }
  // Les autres gestes. hanche : bras bas, le long du corps ; plongeon : l'ailier s'allonge ; volee : pris en l'air à deux mains ; pivot : dos au but, il se retourne.
  Object.assign(TIR, {
    hanche: [0.76, 0.16, 0.2, 0.7, -0.5, 1.1, 0.2, 0.5, 0.98, -0.34, -0.3, 0, 0.3, 0.26, 0.02, -0.3], hancheF: [0.8, -0.06, 0.34, -0.7, -0.5, 1.1, -0.2, 0.1, 0.95, 0.62, -0.28, 0, 0.26, 0.3, 0.1, -0.24],
    plonge: [0.96, 0, 0.02, 0.5, -0.4, 1.7, 0.3, 0.34, 1.86, -0.16, -0.12, 0.12, -0.3, 0.14, 0.34, -0.36], plongeF: [0.96, 0, 0.1, -0.3, -0.36, 1.4, 0.36, 0.14, 1.9, 0.3, -0.14, 0.08, -0.2, 0.16, 0.2, -0.4],
    couche: [0.96, 0, 0, 0, -0.42, 1.72, 0.1, 0.42, 1.76, 0.1, -0.16, 0.06, -0.06, 0.18, 0.1, -0.16], volee: [0.98, 0, -0.14, 0.3, -0.3, 1.84, 0.24, 0.34, 1.96, 0.1, -0.16, 0.42, -0.42, 0.16, 0.5, -0.3],
    pivote: [0.78, 0, 0.26, 0.4, -0.4, 1.2, 0.3, 0.4, 1.5, 0, -0.3, 0, 0.1, 0.3, 0.06, -0.12], ecart: [0.34, 0, 0.16, 0, -0.66, 1.0, 0.26, 0.66, 1.0, 0.26, -0.84, 0, 0.1, 0.84, 0, 0.1], cloue: [0.84, 0, -0.16, 0, -0.5, 1.3, 0.3, 0.5, 1.3, 0.3, -0.3, 0, -0.06, 0.3, 0, -0.06],
    poing: [0.92, 0.04, -0.06, 0.3, -0.4, 1.0, 0.1, 0.3, 2.02, 0.14, -0.2, 0, 0.1, 0.2, 0.3, 0.16],
  });
  /* ================= Les règles illustrées ================= */
  // regles(n) : des scènes de 160 x 120 jouées par les vrais joueurs du jeu, fonctions du seul temps s. Une scène décrit une image (qui est où, dans
  // quelle pose, où sont le ballon et le doigt) ; croquis() la peint, avec la caméra du jeu, dans l'axe, réglée une fois pour toute la scène.
  const EC = 0.6, marque = { im: null, bal: null, nu: null };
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
  // La caméra d'une scène : elle fait tenir tout ce qui s'y passe, à tout instant ; le fond, qui ne bouge pas, n'est peint qu'une fois.
  function plateau(n, d, f) { const L = []; for (let i = 0; i < 9; i++) { const o = f(d * i / 9); for (const a of o.A || []) L.push([a.x - 0.5, 0, a.z], [a.x + 0.5, (a.y || 0) + 2.3, a.z]); for (const q of o.D || []) L.push([q[0], 0, q[1]], [q[0], 2.2, q[1]]); L.push([-1.5, 0, 0], [1.5, 0, 0], [1.5, 2.15, 0], [-1.5, 2.15, 0]); if (o.b) L.push(o.b); } const w = 160 / EC, h = 120 / EC, c = camera(cadrerSur({ sg: 1, th: 0, ph: 0.66, D: 26, tx: 0, ty: 1, tz: 4 }, L, [14, 20, w - 14, h - 10], 12, 62)), T = tour(n), im = toile(320, 240), g = im.getContext("2d"); g.scale(2 * EC, 2 * EC); sous(c, () => { sol(g, LIEUX[T.lieu], T.lieu, 1); tour3(g, LIEUX[T.lieu], T.lieu, peindre(T.lieu), 0, 0, 1); }); return { c, im }; }
  function croquis(ctx, s, o, sc) {
    const T = tour(o.n), LI = LIEUX[T.lieu], EQ = EQUIPES[T.eq], E = { ctx, LI, leger: 1, logo: marque.pret ? marque.im : null }, B2 = cuir(), ici = (x, y, z) => { const p = proj(x, y, z); return [p[0] * EC, p[1] * EC, p[2] * EC]; }, L = [];
    ctx.drawImage(sc.im, 0, 0, 160, 120); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 160, 120); ctx.clip(); ctx.scale(EC, EC);
    const bal = (x, y, z) => { const p = proj(x, y, z), r = Math.max(8, p[2] * 0.25); if (o.eclat) { halo(ctx, p[0], p[1], r * 3.6, o.eclat, 0.9); ctx.fillStyle = "rgb(" + o.eclat + ")"; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927 + s, q = i % 2 ? r * 1.1 : r * 1.65; ctx.lineTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q); } ctx.fill(); } if (LI.nuit) halo(ctx, p[0], p[1], r * 3, "190,150,255", 0.5); ctx.drawImage(B2, p[0] - r, p[1] - r, 2 * r, 2 * r); ctx.drawImage(lueur(), p[0] - r, p[1] - r, 2 * r, 2 * r); };
    const sol = (x, z, r, c, bord, l) => { const p = proj(x, 0, z); ctx.beginPath(); ctx.ellipse(p[0], p[1], r * p[2], r * p[2] * 0.42, 0, 0, 6.3); if (c) { ctx.fillStyle = c; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l; ctx.stroke(); } };
    const rond = (x, y, z, d, c, R) => { const p = proj(x, y, z), q = d < 0.04 ? VU : c; for (const [l, e] of [[8, "rgba(38,7,109,.8)"], [4.6, q]]) { ctx.strokeStyle = e; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(p[0], p[1], R || 15, 0, 6.3); ctx.stroke(); if (d > 0.04) { ctx.beginPath(); ctx.arc(p[0], p[1], (R || 15) + 46 * d, 0, 6.3); ctx.stroke(); } } if (d < 0.04) { ctx.fillStyle = "rgba(92,240,160,.45)"; ctx.beginPath(); ctx.arc(p[0], p[1], R || 15, 0, 6.3); ctx.fill(); } };
    filets(E, ...(o.filet || [9, 0, 1]));
    const pan2 = (x0, x1, y0, y1) => tracer(ctx, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
    for (const [x0, x1, ht] of o.ombre || []) { pan2(x0, x1, 0, ht); ctx.fillStyle = "rgba(28,4,70,.72)"; ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(255,120,90,.85)"; ctx.lineWidth = 2.4; ctx.beginPath(); for (let x = -60; x < 300; x += 9) { ctx.moveTo(x, 200); ctx.lineTo(x + 200, 0); } ctx.stroke(); ctx.restore(); }
    if (o.zone) { const [x0, x1, y0, y1, t, c] = o.zone, p = proj((x0 + x1) / 2, (y0 + y1) / 2, 0); pan2(x0, x1, y0, y1); ctx.globalAlpha = 0.5 + 0.12 * Math.sin(s * 4); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, t, p[0], p[1] + 1, 19, C); }
    if (o.fant !== undefined) { const p = proj(o.fant, 0, 0), q = proj(o.fant, 1.9, 0), e = p[2] * 0.36; ctx.fillStyle = "rgba(255,80,70,.72)"; ctx.strokeStyle = "#FF5A45"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p[0] - e, p[1]); ctx.lineTo(p[0] - e, q[1] + e); ctx.arc(p[0], q[1] + e, e, Math.PI, 0); ctx.lineTo(p[0] + e, p[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C; for (const k of [-5, 5]) { ctx.beginPath(); ctx.arc(p[0] + k, q[1] + e, 3, 0, 6.3); ctx.fill(); } }
    // Le temps d'une attitude : figé au repos, en six temps à la course.
    const cran = p => p.vx || p.vz ? (Math.floor(s * 10.5) % 6 + 0.5) / 10.5 : 0, montre = (cle, p, vif, peint) => vif ? peint(E, s) : poupee(ctx, [cle, T.lieu, cran(p), Math.sign(p.vx || 0), E.logo ? 1 : 0].join(), p, g => peint(Object.assign({}, E, { ctx: g }), cran(p)));
    // La lumière du trou, calculée par le jeu lui-même sur la défense de la scène.
    if (o.de) { const Q = trous({ t: 0, T: { hb: 3 }, D: (o.D || []).map(d => ({ x: d[0], z: d[1], fige: d[2] === "mur" && d[3] ? 9 : -9 })) }, { id: "dc" }, { x: o.de[0], z: o.de[1] }), ouvert = Q.o > 0.3, a = proj(o.de[0], 0, o.de[1]);
      if (ouvert) for (const [u, v] of Q.L) { if (v - u < 0.4) continue; const d = ctx.createLinearGradient(0, proj(0, 0, 0)[1], 0, a[1]); d.addColorStop(0, "rgba(60,235,140,.85)"); d.addColorStop(1, "rgba(60,235,140,.34)"); plan(ctx, [[o.de[0], 0, o.de[1]], [u, 0, 0], [v, 0, 0]], d); plan(ctx, [[u, 0, 0], [v, 0, 0], [v, BH, 0], [u, BH, 0]], "rgba(60,235,140,.42)"); }
      else { const g = proj(0, 0, 3.1); for (const [l, c] of [[7, N], [4, FERME]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.moveTo(a[0], a[1] - 6); ctx.lineTo(mel(a[0], g[0], 0.8), mel(a[1], g[1], 0.8)); ctx.stroke(); } ctx.setLineDash([]); } }
    for (const [x, z, c, l] of o.S || []) sol(x, z, 0.62, "rgba(255,251,242,.2)", c || C, l || 3.4); if (o.T) { ctx.fillStyle = "rgba(255,251,242,.95)"; ctx.strokeStyle = N; ctx.lineWidth = 1.6; for (const q of o.T) { const p = proj(q[0], q[1], q[2]); ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, 6.3); ctx.stroke(); ctx.fill(); } }
    const ombre = p => sol(p.x, p.z, 0.44 * (1 - 0.35 * Math.min(1, p.y || 0)), "rgba(" + LI.teinte + ",.4)"); let tenu = null;
    (o.D || []).forEach((d, i) => { const p = { x: d[0], z: d[1], y: d[3] || 0, vx: d[4] || 0 }; ombre(p); L.push([proj(p.x, 1, p.z)[3], () => { const nom = d[2] || "def"; montre("d" + T.eq + i + nom, p, 0, (E2, u) => bonhomme(E2, p, Math.PI, attitude(p, nom, Math.PI, u), { a: EQ[1], b: EQ[2], short: EQ[3], peau: PEAUX[(i * 5 + 2) % 4], coif: EQ[2], pied: EQ[3], num: String(2 + (i * 7) % 17), regard: [0, 0.6], fache: 1, K: GABARIT })); if (d[5]) { const [x, y] = proj(p.x, 2.9, p.z); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y - 13, 12, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, d[5], x, y - 12, 18, N); } }]); });
    (o.A || []).forEach((a, i) => { ombre(a); L.push([proj(a.x, 1, a.z)[3] - 0.01, () => { const cap = a.cap || 0, nom = a.nom || (a.b ? "porte" : "pret"); montre("a" + i + nom + cap + (a.moi || 0), a, a.b, (E2, u) => { const j = attitude(a, nom, cap, u); if (a.b) tenu = paume(a, cap, j); bonhomme(E2, a, cap, j, { a: a.b || a.moi ? O : "#F0925A", b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[(i * 3 + 1) % 4], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", genou: "#26076D", num: String(7 + i * 2), logo: 1, regard: [0, -0.5] }, a.b ? () => bal(...tenu) : null); }); }]); });
    if (o.G) { const [g, x, z, pl] = o.G, E2 = GARDIENS[g], H2 = HABIT_G[g], p = { x: pl ? mel(x, pl[0], pl[2] * 0.4) : x, z: z || E2.av, y: pl ? Math.max(0, pl[1] - 1.55) * 0.55 * pl[2] : 0 }, nom = E2.garde === 1 ? "hauts" : E2.garde === -1 ? "bas" : "garde", kg = AMPLE * GABARIT, plonge = pl && pl[2] > 0; ombre(p); L.push([proj(p.x, 1, p.z)[3], () => montre("g" + g, p, plonge || o.oeil, (E3, u) => { const j = attitude(p, nom, Math.PI, u); if (plonge) detendre(j, -(pl[0] - p.x) / kg, (pl[1] - p.y) / kg, pl[2], 0.95); bonhomme(E3, p, Math.PI, j, { a: H2[0], b: H2[1], short: H2[0], bas: H2[0], long: 1, peau: PEAUX[1], coif: H2[1] === N ? "#FFF3B8" : H2[1], chaus: H2[1], pied: "#FFFFFF", gants: "#FFF3B8", num: "1", regard: o.oeil || [0, 0.6], K: GABARIT, masque: "#FFFFFF" }); })]); }
    if (o.b) { sol(o.b[0], Math.max(0, o.b[2]), 0.2, "rgba(" + LI.teinte + ",.5)"); L.push([proj(o.b[0], 1, o.b[2])[3] - 0.05, () => bal(...o.b)]); } L.sort((a, b) => b[0] - a[0]); for (const q of L) q[1]();
    if (o.croix) { const p = proj(o.croix[0], 0, o.croix[1]); for (const [l, c] of [[10, N], [6, FERME]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0] + 14, p[1] - 5); ctx.lineTo(p[0] + 30, p[1] + 11); ctx.moveTo(p[0] + 30, p[1] - 5); ctx.lineTo(p[0] + 14, p[1] + 11); ctx.stroke(); } }
    for (const r of o.R || []) { const p = r[0] === "b" ? tenu : r[0]; if (p) rond(p[0], p[1], p[2], r[1], r[2] || "#FFFFFF", r[3]); }
    if (o.J !== undefined && tenu) { const p = proj(tenu[0], tenu[1], tenu[2]); jauge(ctx, p[0] - 16, p[1] + 12, 46, -1, o.V || [[0.42, 0.62]], o.J, { x2: o.V && o.V.length > 1 }); }
    if (o.M) { const p = proj(o.M[0], o.M[1], 0); viseur(ctx, p[0], p[1], 14, o.M[2] === VU ? "vert" : o.M[2] === FERME ? "bloque" : ""); }
    ctx.restore();
    if (o.gagne) { const p = ici(...o.gagne), u = o.gagne[3]; ctx.strokeStyle = "rgba(255,226,122," + (1 - u) + ")"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4, r = 8 + 14 * u; ctx.moveTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); ctx.lineTo(p[0] + Math.cos(a) * (r + 7), p[1] + Math.sin(a) * (r + 7)); } ctx.stroke(); }
    // Le doigt : clair, cerclé de violet, plus petit quand il appuie, avec sa trace. Une place du terrain ou un point de la carte.
    if (o.F) { const f = o.F, [x, y] = f.z !== undefined ? ici(f.x, f.h || 0.9, f.z) : [f.x, f.y], q = f.de; if (q) { ctx.strokeStyle = "rgba(255,251,242,.7)"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(x, y); ctx.stroke(); } if (f.bas) { ctx.fillStyle = "rgba(255,251,242,.36)"; ctx.beginPath(); ctx.arc(x, y, 13 + 2 * Math.sin(s * 7), 0, 6.3); ctx.fill(); } ctx.fillStyle = "rgba(255,251,242," + (f.bas ? 1 : 0.5) + ")"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, f.bas ? 7.5 : 11, 0, 6.3); ctx.fill(); ctx.stroke(); }
    if (o.temps !== undefined) { ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(12, 3, 104, 11, 5); ctx.fill(); ctx.fillStyle = o.temps > 0.4 ? "#8FE3FF" : FERME; ctx.beginPath(); ctx.roundRect(14, 5.5, Math.max(6, 100 * o.temps), 6, 3); ctx.fill(); }
    if (o.mot) { ctx.fillStyle = N; ctx.strokeStyle = Y; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(21, 21, 14, 0, 6.3); ctx.fill(); ctx.stroke(); texte(ctx, o.mot, 21, 22, o.mot.length > 1 ? 13 : 18, Y); }
    if (o.ok !== undefined) { ctx.fillStyle = o.ok ? "#1E8A58" : "#C8402E"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(140, 20, 13, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); if (o.ok) { ctx.moveTo(133.5, 20.5); ctx.lineTo(138.5, 25.5); ctx.lineTo(147, 15); } else { ctx.moveTo(135, 15); ctx.lineTo(145, 25); ctx.moveTo(145, 15); ctx.lineTo(135, 25); } ctx.stroke(); }
  }
  const scene = (n, d, f) => { let sc = null; return (ctx, L, H2, s) => { sc = sc || plateau(n, d, f); sous(sc.c, () => croquis(ctx, s, Object.assign({ n }, f(s % d)), sc)); }; };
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
      { titre: "Touchez le joueur vert", texte: "Il court : la passe part vers lui et ouvre le trou.", dessin: scene(n, 3, t => { const v = va(t, 0, 1.6), a = { x: -1.9, z: 7.6, vz: 0 }, c = { x: mel(3, 1.7, v), z: mel(9, 6.2, v), vx: t < 1.6 ? -0.8 : 0, vz: t < 1.6 ? -4 : 0 }, u = entre(t, 0.95, 1.4), D = [-1.6, -0.6, 0.4].map(x => [x, 4, "def"]), pris = u >= 1; a.b = u <= 0; c.b = pris; if (u > 0 && u < 1) a.nom = "passe"; return { A: [a, c], D, G: ["butoir", 0], S: [[c.x, c.z, VU, 6]], b: u > 0 && u < 1 ? enVol(torse(a), torse(c), u) : null, T: u > 0 && u < 1 ? sillage(torse(a), torse(c), u) : null, de: pris ? [c.x, c.z - 0.3] : null, F: t < 1.6 ? { x: mel(3.4, 2.2, va(t, 0.2, 0.8)), z: mel(9, 7.2, va(t, 0.2, 0.8)), h: 0.45, bas: t > 0.8 && t < 1.25 } : null, ok: pris ? true : undefined }; }) },
      { titre: "Posez le doigt", texte: "Gardez-le posé : le porteur fonce, puis il saute.", dessin: scene(n, 2.8, t => { const e = va(t, 0.45, 0.95), w = entre(t, 0.9, 2.05), tire = t > 1.75, u = entre(t, 1.75, 2.1), a = { x: 0.5 - 0.5 * e, z: 7 - 1.5 * e, y: 3.4 * w * (1 - w), vz: t > 0.45 && t < 0.95 ? -4 : 0, b: !tire, moi: 1, nom: tire ? (w < 1 ? "tir" : "joie") : t > 0.9 ? "saut" : t > 0.7 ? "arme" : "porte" }, P0 = [0.4, 2.7, 5.6]; return { v: [176, 283, 0.6], A: [a], D: [[-1.6, 3.3], [1.5, 3.3]], G: ["butoir", 0], b: tire ? u < 1 ? enVol(P0, [1.1, 0.5, 0], u, 0) : [1.1, 0.3, -0.4] : null, filet: u >= 1 ? [t - 2.1, 1.1, 0.5] : 0, F: { x: mel(142, 128, va(t, 0, 0.35)), y: mel(112, 92, va(t, 0, 0.35)), bas: t > 0.4 && !tire } }; }) },
      { titre: "Glissez pour viser", texte: "Le viseur suit votre doigt dans le but.", dessin: tirs(n, [{ g: "butoir", X: 1.12, Y: 1.62, l0: 1.35, vise: [-0.9, 0.6], gx: () => -0.5, pl: [-0.6, 1.3] }, { g: "butoir", X: -1.12, Y: 0.4, l0: 1.35, vise: [0.9, 1.5], gx: () => 0.5, pl: [0.6, 1.3] }], 2.8) },
      { titre: "Levez au vert", texte: "Au sommet, la jauge est verte : levez le doigt.", dessin: tirs(n, [{ g: "butoir", X: 1.12, Y: 1.5, l0: 1.26, gx: () => -0.5, pl: [-0.4, 1.3] }, { g: "butoir", X: 0.9, Y: 1.4, gx: () => -0.2, quand: 0.24, pl: [0.85, 1.35], arret: 1 }], 2.6) }],
    n => [
      { titre: "Visez hors de l'ombre", texte: "Dans l'ombre du mur, le tir est contré.", dessin: tirs(n, [{ g: "paravent", X: -1.05, Y: 1.4, x: 0.3, gx: () => 0.35, ombre: [[0, 1.5, 1.25]], D: [[0.75, 3.3, "mur"], [1.75, 3.3, "mur"]], pl: [0.2, 1.6] }, { g: "paravent", X: 0.75, Y: 0.55, x: 0.3, gx: () => -0.3, ombre: [[0, 1.5, 1.25]], D: [[0.6, 3.3, "mur"], [1.6, 3.3, "mur"]], mur: 1, arret: 1, pl: [-0.3, 1.6] }]) },
      { titre: "Enchaînez trois passes", texte: "Trois passes puis un but : bonus d'action construite.", dessin: scene(n, 3.4, t => { const A = [{ x: -2.4, z: 7 }, { x: 0, z: 8.2 }, { x: 2.4, z: 7 }], P1 = A.map(torse), q = [entre(t, 0.2, 0.6), entre(t, 0.8, 1.2), entre(t, 1.4, 1.8)], w = [[0, 1], [1, 2], [2, 1]], k = q[2] > 0 ? 2 : q[1] > 0 ? 1 : 0, u = q[k], de = w[k][0], vers = w[k][1], l = 2.2, f = entre(t, l, l + 0.36), porte = u <= 0 ? de : u >= 1 ? vers : -1; if (f <= 0 && porte >= 0) A[porte].b = 1; if (f > 0) { A[1].nom = f < 1 ? "tir" : "joie"; } if (t > 1.8 && t < l) A[1].nom = "arme"; const d = mel(-0.6, 0.7, va(t, 0.3, 1.5)); return { A, D: [[-1.4 + d, 4.4], [-0.3 + d, 4.4]], G: ["paravent", 0.3], b: f > 0 ? f < 1 ? enVol([0.4, 2, 7.8], [-1.1, 0.7, 0], f, 0) : [-1.1, 0.4, -0.4] : u > 0 && u < 1 ? enVol(P1[de], P1[vers], u) : null, T: u > 0 && u < 1 ? sillage(P1[de], P1[vers], u) : null, filet: f >= 1 ? [t - l - 0.36, -1.1, 0.7] : 0, mot: String(k + (u >= 1 ? 1 : 0) || 1), ok: f >= 1 ? true : undefined }; }) }],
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
      { titre: "Enchaînez deux buts", texte: "Un tir spécial s'arme : il contourne tout le monde.", dessin: tirs(n, [{ g: "paravent", X: 1.1, Y: 1, genre: "roucoulette", or: "143,227,255", pl: [-0.7, 1.2] }, { g: "paravent", X: -0.9, Y: 1.6, genre: "lob", or: "143,227,255", pl: [0.6, 1.4] }]) }],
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
  // La hauteur du dessin épouse la place : haut et serré sur un téléphone tenu droit, large sur un écran couché, où l'on voit plus de terrain.
  function hauteurPour(el) { const av = el.previousElementSibling, barre = av && (av.tagName === "BUTTON" || av.classList.contains("eg-jbar")) ? av.offsetHeight : 0, vv = window.visualViewport, plein = document.documentElement.classList.contains("eg-plein"), l = plein ? (vv ? vv.width : innerWidth) - 12 : el.clientWidth || 320, h = (plein && vv ? vv.height : innerHeight) - barre - (plein ? 14 : 30); return Math.round(borne(360 * h / Math.max(1, l), 262, 640)); }
  function jouer(el, opt) {
    const H = hauteurPour(el), { cv, ctx: ecran, liberer } = monter(el, H), s = creer(opt.niveau, (Math.random() * 1e9) | 0, opt.elan), T = s.T, LI = LIEUX[T.lieu], EQ = EQUIPES[T.eq], police = "800 12px 'Bricolage Grotesque'"; let ctx = ecran, DEC = peindre(T.lieu);   // ctx : l'écran, ou l'image d'un joueur le temps de la peindre
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = mm("(pointer: coarse)"), calme = mm("(prefers-reduced-motion: reduce)"), acquisGestes = opt.memoire = opt.memoire || {};
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le tir en suspension, handball. " + T.titre + ". " + T.objectif + ". Touchez un partenaire qui court pour lui passer le ballon. Posez le doigt et gardez-le : le porteur fonce, s'élance et saute ; glissez pour l'orienter, puis pour viser ; levez quand la jauge est verte. Au clavier : Espace tenue pour sauter, flèches pour viser, relâcher pour tirer ; flèches gauche et droite pour passer, flèche haut pour le pivot.");
    if (opt.espion) opt.espion(s, (x, y, z) => sous(OPT, () => proj(x, y, z)));   // pour le banc d'essai : l'état de la partie, en lecture
    if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { delete PEINTS[T.lieu]; if (!arrete) DEC = peindre(T.lieu); }, () => {});
    let clos = false, arrete = false, minuterie = 0, tv = 0, direct = -1, joie = 0, eclat = 0, eclatC = LI.lum, garde = 1, roule = 0, filetT = -9, filetX = 0, filetY = 1, bal = null, leger = Math.max(0, PALIER - 1), lent = 0, nImage = 0, avant = performance.now(), secousse = 0, multT = -9, poteauV = 0, multV = s.mult, coeurT = 0;
    const grains = [], ondes = [], confettis = [], trace = [], flocons = [], h = hasard(9), touches = {}; for (let i = 0; i < 46; i++) flocons.push([h() * W, h() * H, 0.6 + h() * 1.5, h() * 6.3]);
    let logoPret = false, BAL = ballon(null); const logo = new Image(); logo.onload = () => { logoPret = true; BAL = ballon(logo); }; logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const son = (f, ...a) => { try { if (window.PharmacoBilan && PharmacoBilan[f]) PharmacoBilan[f](...a); } catch (e) { } };
    const pastille = (t, x, y, px, fond, coul) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width + px * 1.2; x = borne(x, l / 2 + 4, W - l / 2 - 4); ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(x - l / 2, y - px * 0.85, l, px * 1.7, px * 0.85); ctx.fill(); texte(ctx, t, x, y + 1, px, coul); };
    // Un mot en grand, cerné de violet, sans cartouche : il se lit sur tous les décors.
    const crier = (t, x, y, px, coul, e) => { ctx.save(); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(t).width; if (l > W - 24) { px *= (W - 24) / l; ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; } const m = Math.min(l, W - 24) / 2 + 8; x = borne(x, m, W - m); ctx.translate(x, y); ctx.scale(e || 1, e || 1); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = N; ctx.lineWidth = px * 0.34; ctx.strokeText(t, 0, 0); ctx.fillStyle = coul; ctx.fillText(t, 0, 0); ctx.restore(); };
    const disque = (x, z, r, coul, bord, l) => { if (fond3(x, 0, z) < 1) return null; const p = proj(x, 0, z), a = r * p[2], b = a * Math.sin(CAM.ph || 0.4) * 1.02; ctx.beginPath(); ctx.ellipse(p[0], p[1], a, b, 0, 0, 6.3); if (coul) { ctx.fillStyle = coul; ctx.fill(); } if (bord) { ctx.strokeStyle = bord; ctx.lineWidth = l || 2; ctx.stroke(); } return [p[0], p[1], a, b]; };

    /* --- La caméra : dans l'axe, derrière et au-dessus de votre équipe. Elle ne tourne pas ; la cage reste en haut, au milieu --- */
    // PH : l'inclinaison ; DC : le recul, très grand, donc une longue focale : le gardien n'est guère plus petit que le porteur. pres : de 0, vue d'ensemble, à 1, le tir.
    const OPT = {}, couche = H < 400, PH = 44 * Math.PI / 180, DC = 36; let cam = null, pres = 0, rejeu = null;
    const FILM = [];   // les dernières images de l'action, pour le rejeu
    const PT = () => (cv.getBoundingClientRect().width || 360) / 360;   // points de l'écran par unité du dessin
    const CAGE = [[-BL - 0.15, 0, 0.1], [BL + 0.15, 0, 0.1], [-BL - 0.15, BH + 0.3, 0], [BL + 0.15, BH + 0.3, 0]], HAUT = 60;
    // Le cadre d'ensemble : toute la largeur du terrain, de la cage au rond central. Sur un écran debout, il ne bouge pas de toute la construction ;
    // sur un écran couché, il se resserre doucement à mesure que l'équipe monte.
    function ensemble() { let z1 = couche ? Math.max(10.6, s.b.z) : 15.7; for (const a of s.A) z1 = Math.max(z1, a.z); z1 += 0.75; const v = { sg: 1, th: 0, ph: PH, D: DC, tx: 0, ty: 0, tz: 7 }, w = cadrerSur(v, CAGE.concat([[-4.75, 0, z1], [4.75, 0, z1]]), [6, HAUT, 354, H - 20], 0, 99); w.cy += H - 20 - sous(camera(w), () => proj(0, 0, z1))[1]; return w; }
    function cadrer(dt) {
      const a = s.A[s.por]; let w, r = 3, p = 0; if (rejeu) { const q = rejeu.o, e = a || q; w = cadrerSur({ sg: q.x > 0 ? -1 : 1, th: 0.62, ph: 0.2, D: 11, tx: q.x * 0.5, ty: 1, tz: 3 }, CAGE.concat([[q.x, 0, q.z], [q.x, 3, q.z], [e.x, 0, e.z], [e.x, 2, e.z]]), [34, H * 0.24, 326, H * 0.84], 4, 0.2 * H); }
      else {
        w = ensemble(); if (a && (/^(elan|saut|sept|vol)$/.test(s.ph) && !s.vol || s.ph === "res" && s.tir && s.tp < 0.5)) {
          // Le tir : un rapprochement doux. Le tireur et sa jauge, le mur, le gardien et la cage entière restent dans l'image.
          p = 1; r = 5; const q = s.elan ? s.elan.p : s.tir ? s.tir.o : { x: a.x, z: 7 }, zb = Math.max(q.z, s.ph === "res" ? 0 : a.z) + 0.6, xs = [q.x, a.x], L = CAGE.slice(); for (const x of xs) L.push([x - (x < -1.5 ? 0.75 : 1.2), 0, zb], [x + (x > 1.5 ? 0.75 : 1.2), 0, zb]);
          const v0 = { sg: 1, th: 0, ph: PH, D: DC, tx: 0, ty: 0, tz: 7 }, pc = sous(camera(Object.assign({ F: 1, cx: 0, cy: 0 }, v0)), () => proj(0, 0, 0)[2]), mini = 136 / PT() / (2 * BL) / pc, v = cadrerSur(v0, L, [8, HAUT - 2, 352, couche ? H - 14 : H * 0.92], Math.max(w.F, mini) / DC, Math.max(w.F * 1.75, mini) / DC);
          w = v; }
      }
      const saut = !cam || !!rejeu !== !!cam.rj; if (saut) { cam = w; pres = p; } else { const k = 1 - Math.exp(-dt * (w.F < cam.F ? Math.max(r, 9) : r)); for (const c of ["th", "ph", "D", "tx", "ty", "tz", "F", "cx", "cy"]) cam[c] += (w[c] - cam[c]) * k; pres += (p - pres) * k; } cam.rj = !!rejeu; camera(cam, OPT); if (secousse && !calme) OPT.cy += secousse * 4 * Math.sin(tv * 58);
    }
    /* --- Le fond : toile, gradins et palissade autour du sol --- */
    const MARQUES = [];
    // Le lointain est peint dans une toile à part, moins fine que les joueurs (un peu de flou d'air), une image sur deux ou plus rarement ; entre-temps, elle suit la caméra.
    let M0 = 12; const FD = { c: toile(8, 8), n: -9 }, REPERES = [[-5, 0, -3.3], [5, 0, -3.3], [0, 0, 7]], placer = () => REPERES.map(q => proj(q[0], q[1], q[2]));
    function lointain(dt) {
      M0 = leger > 2 ? 34 : 12;
      const e = leger > 1 ? cv.width / W : Math.min(cv.width / W, [1.2, 1][leger]), l = Math.round((W + 2 * M0) * e), ht = Math.round((H + 2 * M0) * e); if (FD.c.width !== l || FD.c.height !== ht) { FD.c.width = l; FD.c.height = ht; FD.n = -9; FD.g = FD.c.getContext("2d", { alpha: false }); }
      const P1 = placer(); let A = 1, B2 = 0, C2 = 0, D2 = 1, E2 = 0, F2 = 0, neuf = nImage - FD.n >= (FD.fixe && !(joie > 0) ? 8 : leger > 2 ? 3 : 2) || FD.sg !== CAM.sg || !FD.P; if (!neuf) {
        // La même vue, vue d'à peine à côté : une transformation affine calée sur trois points du sol suffit pour une image.
        const [a, b, c] = FD.P, [u, v, w] = P1, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 200) neuf = true; else { A = ((v[0] - u[0]) * (c[1] - a[1]) - (w[0] - u[0]) * (b[1] - a[1])) / d; C2 = ((w[0] - u[0]) * (b[0] - a[0]) - (v[0] - u[0]) * (c[0] - a[0])) / d; B2 = ((v[1] - u[1]) * (c[1] - a[1]) - (w[1] - u[1]) * (b[1] - a[1])) / d; D2 = ((w[1] - u[1]) * (b[0] - a[0]) - (v[1] - u[1]) * (c[0] - a[0])) / d; E2 = u[0] - A * a[0] - C2 * a[1]; F2 = u[1] - B2 * a[0] - D2 * a[1]; FD.fixe = Math.abs(A - 1) + Math.abs(D2 - 1) < 0.003 && Math.abs(E2) + Math.abs(F2) < 1.2; if (Math.abs(A - 1) + Math.abs(D2 - 1) + Math.abs(B2) + Math.abs(C2) > (leger > 2 ? 0.09 : 0.05) || Math.abs(leger > 2 ? A * 180 + C2 * H * 0.55 + E2 - 180 : E2) + Math.abs(leger > 2 ? B2 * 180 + D2 * H * 0.55 + F2 - H * 0.55 : F2) > (leger > 2 ? 32 : 16)) { neuf = true; } } }
      if (neuf) { const g = FD.g; FD.n = nImage; FD.P = P1; FD.sg = CAM.sg; A = D2 = 1; B2 = C2 = E2 = F2 = 0; g.setTransform(e, 0, 0, e, M0 * e, M0 * e); const av = ctx; ctx = g; try { peindreLointain(dt); } finally { ctx = av; } }
      // Appareil lent : la toile a la finesse de l'écran et se recopie telle quelle, décalée d'un nombre entier de pixels, ce qui ne coûte presque rien.
      if (leger > 1) { const p = [180, H * 0.55], k = cv.width / W, dx = neuf ? 0 : A * p[0] + C2 * p[1] + E2 - p[0], dy = neuf ? 0 : B2 * p[0] + D2 * p[1] + F2 - p[1]; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(FD.c, Math.round((dx - M0) * k), Math.round((dy - M0) * k)); ctx.restore(); return; }
      ctx.save(); ctx.transform(A, B2, C2, D2, E2, F2); ctx.drawImage(FD.c, -M0, -M0, W + 2 * M0, H + 2 * M0); ctx.restore();
    }
    function fondVivant(dt) {
      lointain(dt); lignes3(ctx, LI, leger); if (MARQUES.length) { ctx.fillStyle = "rgba(" + LI.teinte + ",.26)"; ctx.beginPath(); for (const m of MARQUES) { if (fond3(m[0], 0, m[1]) < 1) continue; const p = proj(m[0], 0, m[1]), r = p[2] * 0.075; ctx.moveTo(p[0] + r, p[1]); ctx.ellipse(p[0], p[1], r, r * 0.45, 0, 0, 6.3); } ctx.fill(); }
    }
    function peindreLointain(dt) {
      sol(ctx, LI, T.lieu, leger); tour3(ctx, LI, T.lieu, DEC, calme ? 0 : tv, calme ? 0 : joie, leger);
      // L'air entre nous et les tribunes, puis la lumière qui tombe du haut.
      if (leger > 2) return;
      const y = proj(0, 0.4, ZB)[1], g = ctx.createLinearGradient(0, 0, 0, Math.max(60, y + 50)), c = LI.lum; g.addColorStop(0, "rgba(" + c + "," + (LI.nuit ? 0.05 : 0.2) + ")"); g.addColorStop(0.7, "rgba(" + c + "," + (LI.nuit ? 0.03 : 0.1) + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(60, y + 50)); void dt;
    }
    /* --- Le sol vivant : voie libre, ombres, repères des joueurs --- */
    const VERT = "92,240,160", JAUNE = "255,214,90", ROUGE = "255,120,90", montre = () => T.aide > 0 || s.ph === "saut" || s.ph === "elan";
    // Le sol s'éclaire là où le tir passe, du ballon jusqu'au but ; pointillés rouges quand le mur ferme tout.
    function voie() {
      const a = s.A[s.por]; if (!a || s.vol || s.sept || s.cloche && s.ph !== "jeu" || !/^(jeu|elan|saut|entree)$/.test(s.ph) || !montre()) return; if (a.z > 11.4 && !s.elan) return; const p = s.elan ? s.elan.p : depart(s, a), Q = trous(s, a, p), ok = Q.o >= VOIE, c = ok ? VERT : Q.o > 0.25 ? JAUNE : ROUGE, n = pres > 0.5 ? 0.85 : 1; s.ouvVu = Q.o;
      ctx.save(); const y0 = proj(0, 0, 0)[1], y1 = proj(0, 0, p.z)[1]; if (ok || Q.o > 0.25) for (const [u, v] of Q.L) { const d = ctx.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, "rgba(" + c + "," + 0.62 * n + ")"); d.addColorStop(1, "rgba(" + c + "," + 0.3 * n + ")"); plan(ctx, [[p.x - 0.16, 0, p.z], [u, 0, 0], [v, 0, 0], [p.x + 0.16, 0, p.z]], d); }
      if (Q.o < VOIE && s.ph !== "entree") { const m = proj(p.x, 0, p.z), g = proj(p.x * 0.75, 0, 6.6); ctx.strokeStyle = "rgba(" + ROUGE + ",.95)"; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(g[0], g[1]); ctx.stroke(); } ctx.restore();
    }
    // L'ombre du mur dans la cage : dedans, le tir est contré. Puis ce que le niveau pose dans la cage : zone allumée, fantôme, séquence.
    function dansCage() {
      const coin = (x0, y0, x1, y1) => { tracer(ctx, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]); }, Z = /entree|jeu|elan|saut|sept/.test(s.ph) ? voulue(s) : null, u = calme ? 0.5 : 0.5 + 0.5 * Math.sin(tv * 3);
      if (Z) { coin(Z[0] + 0.05, Z[2] + 0.05, Z[1] - 0.05, Z[3] - 0.08); ctx.fillStyle = T.seq ? "rgba(143,227,255," + (0.3 + 0.14 * u) + ")" : "rgba(255,214,70," + (0.34 + 0.16 * u) + ")"; ctx.fill(); ctx.strokeStyle = T.seq ? "#8FE3FF" : "#FFE27A"; ctx.lineWidth = 3; ctx.stroke(); const p = proj((Z[0] + Z[1]) / 2, (Z[2] + Z[3]) / 2, 0); crier(T.seq ? String(s.si + 1) : "x" + Z[4], p[0], p[1], 13 + p[2] * 0.14, T.seq ? "#8FE3FF" : "#FFE27A"); }
      const a = s.A[s.por]; if ((s.ph === "saut" || s.ph === "elan") && !s.sept && a && !aile(a) && !s.spe && !s.cloche) { const S = ombres(s, s.elan.p); if (S.length) { ctx.save(); ctx.globalAlpha = pres; ctx.beginPath(); for (const q of S) { const x0 = Math.max(-BL, q[0]), x1 = Math.min(BL, q[1]); if (x1 - x0 < 0.04) continue; const A = proj(x0, 0, 0), B2 = proj(x1, 0, 0), D = proj(x1, q[2], 0), E = proj(x0, q[2], 0); ctx.moveTo(A[0], A[1]); ctx.lineTo(E[0], E[1]); ctx.lineTo(D[0], D[1]); ctx.lineTo(B2[0], B2[1]); ctx.closePath(); } ctx.fillStyle = "rgba(28,4,70,.62)"; ctx.fill(); ctx.clip(); const g0 = proj(-BL, 0, 0), g1 = proj(BL, BH, 0); ctx.strokeStyle = "rgba(255,120,90,.6)"; ctx.lineWidth = 2; ctx.beginPath(); for (let x = g0[0] - 140; x < g1[0]; x += 10) { ctx.moveTo(x, g0[1]); ctx.lineTo(x + 130, g1[1]); } ctx.stroke(); ctx.restore(); } }
      if (T.fantome && !s.sept && /entree|jeu|elan|saut|vol/.test(s.ph)) { const x = fantome(s), p = proj(x, 1.05, 0), e = p[2] * FANTOME, ht = p[2] * 0.95; ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = "rgba(255,80,70,.55)"; ctx.strokeStyle = "#FF5A45"; ctx.lineWidth = 2.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p[0] - e, p[1] + ht); ctx.lineTo(p[0] - e, p[1] - ht * 0.3); ctx.arc(p[0], p[1] - ht * 0.3, e, Math.PI, 0); ctx.lineTo(p[0] + e, p[1] + ht); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(p[0] + e - (i + 0.25) * e / 2, p[1] + ht * 0.68, p[0] + e - (i + 1) * e / 2, p[1] + ht); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C; for (const q of [-0.36, 0.36]) { ctx.beginPath(); ctx.ellipse(p[0] + q * e, p[1] - ht * 0.34, e * 0.2, e * 0.28, 0, 0, 6.3); ctx.fill(); } ctx.restore(); }
    }
    function ombre(p, k) {
      const o = LI.ombre, y0 = p.y || 0, u = 1.7 * k, a = proj(p.x + o[0] * y0, 0, p.z + o[1] * y0), b = proj(p.x + o[0] * (u + y0), 0, p.z + o[1] * (u + y0)), m = proj(p.x + o[0] * (u * 0.55 + y0), 0, p.z + o[1] * (u * 0.55 + y0)); ctx.lineCap = "round"; ctx.strokeStyle = "rgba(" + LI.teinte + "," + (LI.nuit ? 0.4 : 0.24) + ")"; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 5) { ctx.lineWidth = a[2] * 0.3 * k; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(m[0], m[1]); ctx.stroke(); ctx.lineWidth = a[2] * 0.46 * k; ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(mel(m[0], b[0], 0.72), mel(m[1], b[1], 0.72)); ctx.stroke(); } disque(p.x, p.z, 0.4 * k * (1 - Math.min(0.45, y0 * 0.4)), "rgba(" + LI.teinte + "," + (0.42 - Math.min(0.2, y0 * 0.16)) + ")");
    }
    function reflet(p, c) { if (!LI.brille || leger) return; const a = proj(p.x, 0, p.z), l = a[2] * 0.5, ht = a[2] * 1.5; ctx.fillStyle = nu(c, 0.2); ctx.globalAlpha = LI.brille * 0.34; ctx.beginPath(); ctx.ellipse(a[0], a[1] + ht * 0.45, l * 0.5, ht * 0.5, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }
    // Une seule chose verte à la fois : votre voie si elle est libre, sinon le partenaire à servir. Une croix rouge : passe coupée ou joueur marqué.
    const croix = (x, y, k) => { ctx.lineCap = "round"; for (const [l, c] of [[7, N], [3.6, "#FF5A45"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); } };
    // La course d'un partenaire se lit au sol : des pointillés devant lui, une flèche au bout.
    function courses() { if (s.ph !== "jeu" && s.ph !== "entree") return; ctx.save(); ctx.lineCap = "round"; s.A.forEach((a, i) => { if (i === s.por || a.id === "pv") return; const v = Math.hypot(a.vx, a.vz); if (v < 1.6) return; const vert = s.occ && s.occ.i === i, x = a.x + a.vx * 0.75, z = a.z + a.vz * 0.75, p = proj(a.x + a.vx / v * 0.6, 0, a.z + a.vz / v * 0.6), q = proj(x, 0, z), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / n, uy = (q[1] - p[1]) / n; if (n < 12) return; ctx.strokeStyle = vert ? "rgba(55,224,139,.95)" : "rgba(255,251,242,.75)"; ctx.lineWidth = 3.4; ctx.setLineDash([1, 7]); ctx.lineDashOffset = calme ? 0 : -tv * 22; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(q[0] - ux * 8 - uy * 6, q[1] - uy * 8 + ux * 6); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0] - ux * 8 + uy * 6, q[1] - uy * 8 - ux * 6); ctx.stroke(); }); ctx.restore(); }
    // Le trou dans la défense : entre deux défenseurs trop écartés, une bande claire au sol entre deux crochets.
    function breches() {
      if (!/^(jeu|entree)$/.test(s.ph) || s.b.z > 13.5) return; const L = s.D.filter(d => !d.av && s.t >= d.fige).sort((a, b) => a.x - b.x); ctx.save(); ctx.globalAlpha = 1 - pres; ctx.lineCap = "round"; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], e = b.x - a.x; if (e < 1.7 || Math.min(a.z, b.z) < 4) continue; const u = borne((e - 1.7) / 0.7, 0.25, 1), x0 = a.x + 0.5, x1 = b.x - 0.5; plan(ctx, [[x0, 0, a.z + 0.45], [x1, 0, b.z + 0.45], [x1, 0, b.z - 0.55], [x0, 0, a.z - 0.55]], "rgba(" + VERT + "," + 0.34 * u + ")"); for (const [l, c] of [[5, N], [2.6, "#8FF5BE"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); for (const [x, z, sg] of [[x0, a.z, 1], [x1, b.z, -1]]) { const p = proj(x + 0.2 * sg, 0, z - 0.55), q = proj(x, 0, z - 0.55), w = proj(x, 0, z + 0.45), v = proj(x + 0.2 * sg, 0, z + 0.45); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(w[0], w[1]); ctx.lineTo(v[0], v[1]); } ctx.stroke(); } } ctx.restore();
    }
    // Les passes possibles : un trait du porteur vers chaque partenaire que personne ne coupe ; plein et vert vers celui qui est démarqué.
    let DISPO = [], dispoT = -1; const dispo = i => DISPO[i];
    function passes() {
      if (tv - dispoT > 0.1 || s.vol) { dispoT = tv; DISPO = s.A.map((a, i) => i !== s.por && !a.colle && risque(s, i) > T.coupe + 0.14); } if (s.ph !== "jeu" || s.vol || pres > 0.5) return; const a = s.A[s.por]; ctx.save(); ctx.lineCap = "round"; ctx.globalAlpha = 1 - pres;
      s.A.forEach((c, i) => { if (i === s.por || !dispo(i)) return; const vert = s.occ && s.occ.i === i, d = Math.hypot(c.x - a.x, c.z - a.z) || 1, ux = (c.x - a.x) / d, uz = (c.z - a.z) / d, p = proj(a.x + ux * 0.75, 0, a.z + uz * 0.75), q = proj(c.x - ux * 0.7, 0, c.z - uz * 0.7); if (d < 1.6) return; ctx.strokeStyle = vert ? "rgba(38,7,109,.75)" : "rgba(38,7,109,.28)"; ctx.lineWidth = vert ? 6 : 3.4; ctx.setLineDash(vert ? [] : [5, 7]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.strokeStyle = vert ? "#5CF0A0" : "rgba(255,251,242,.6)"; ctx.lineWidth = vert ? 3.2 : 1.8; ctx.stroke(); }); ctx.restore();
    }
    function socles() {
      const a0 = s.A[s.por]; if (!/^(jeu|entree|elan|saut)$/.test(s.ph) || s.sept) return; const loin = 1 - pres, k = calme ? 1 : 1 + 0.07 * Math.sin(tv * 7);
      // Vert : démarqué, prêt à tirer. Clair et épais : la passe est sûre. Fin : la passe serait coupée ; croix rouge : joueur marqué de près.
      if (loin > 0.05) { ctx.save(); ctx.globalAlpha = loin; s.A.forEach((a, i) => { if (i === s.por && !s.vol) return; const vert = !s.vol && s.occ && s.occ.i === i || s.vol && s.vol.vers === i, sur = !s.vol && dispo(i), danger = !s.vol && (a.colle || T.aide === 2 && !vert && a.z < 11 && risque(s, i) < T.coupe + 0.1), R = 0.62 * (vert ? k : 1); disque(a.x, a.z, R, "rgba(" + (vert ? VERT : "255,251,242") + "," + (vert ? 0.62 : sur ? 0.26 : 0.06) + ")", N, vert ? 6.4 : sur ? 5 : 2.4); disque(a.x, a.z, R, null, vert ? "#37E08B" : sur ? "#FFFBF2" : "rgba(255,251,242,.5)", vert ? 3.8 : sur ? 2.6 : 1.2); if (danger) { const p = proj(a.x + 0.62, 0, a.z + 0.3); croix(p[0], p[1], 5); } }); ctx.restore(); }
      // Sous le porteur, un anneau qui se vide : le temps de son attaque.
      if (a0 && !s.vol) { const u = borne(1 - s.duree / (s.limite || T.passif), 0, 1), c = u > 0.45 ? "#FFFBF2" : u > 0.2 ? "#FF9A3D" : "#FF5A45", d = disque(a0.x, a0.z, 0.68, "rgba(236,119,57,.34)", N, 7); if (d) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(d[0], d[1], d[2], d[3], 0, -1.57, -1.57 + 6.283 * u); ctx.stroke(); } }
    }

    /* --- Dessiner un joueur --- */
    const pantin = (p, cap, j, o, mainB) => bonhomme({ ctx, LI, leger, logo: logoPret ? logo : null }, p, cap, j, o, mainB);
    // Peindre quinze joueurs à chaque image pèse sur la cadence : chacun est gardé en image, reposée à sa place à chaque image et repeinte une fois
    // sur trois (sur quatre quand l'appareil peine). Le porteur, le tireur et le gardien qui plonge sont toujours peints en direct. Hors champ : rien.
    const FIGURES = {}; let rang = 0;
    // Sur un appareil qui peine (deuxième palier), chaque pose n'est plus peinte qu'une fois : attitude, foulée, sens et orientation arrondis.
    let POSEES = {}, nPosees = 0; function figurine(cle, p, cap, j, o, direct, pose) {
      const a = proj(p.x, p.y || 0, p.z), LX = Math.ceil(a[2] * 1.06), HT = Math.ceil(a[2] * 2.72), BS = Math.ceil(a[2] * 0.42); if (a[0] < -LX || a[0] > W + LX || a[1] < -20 || a[1] > H + HT || a[3] < 1.4) return;
      if (!leger && !calme && /vol|res/.test(s.ph) && FILM.courant) FILM.courant.push({ p: Object.assign({}, p), cap, j: j.slice(), o, d: cle[0] === "d" || cle[0] === "a" && !direct }); if (direct) return void pantin(p, cap, j, o);
      let e = Math.min(cv.width / W, 3), casier = FIGURES; if (pose) { casier = POSEES; cap = Math.round(cap * 2.5) / 2.5; cle += pose + cap + 1 + o.a + (o.gants || "") + (o.humeur || "") + logoPret + (a[2] > 78 ? "g" : "p"); } const neuve = !casier[cle]; if (neuve && pose && ++nPosees > 420) { POSEES = casier = {}; nPosees = 1; } const f = casier[cle] || (casier[cle] = { c: toile(8, 8), e: 0, rang: rang++ });
      if (!f.e || !pose && ((nImage + f.rang) % (leger ? 4 : 3) === 0 || a[2] / f.k > 1.25 || f.cote !== 1)) { const l = Math.ceil(2 * LX * e), ht = Math.ceil((HT + BS) * e), avantC = ctx; if (f.c.width < l || f.c.height < ht || f.c.width > l * 1.8) { f.c.width = Math.ceil(l * 1.15); f.c.height = Math.ceil(ht * 1.15); } ctx = f.c.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.c.width, f.c.height); ctx.setTransform(e, 0, 0, e, (LX - a[0]) * e, (HT - a[1]) * e); pantin(p, cap, j, o); ctx = avantC; f.e = e; f.k = a[2]; f.cote = 1; f.L = [LX, HT, 2 * LX, HT + BS]; }
      const u = a[2] / f.k, [lx, h2, l, ht] = f.L; if (LI.brille > 0.1 && !leger && (p.y || 0) < 0.05) { ctx.save(); const v0 = ctx.globalAlpha; ctx.globalAlpha = v0 * LI.brille * 0.34; ctx.translate(a[0], a[1]); ctx.scale(1, -0.6); ctx.drawImage(f.c, 0, h2 * f.e * 0.42, l * f.e, h2 * f.e * 0.58, -lx * u, -h2 * 0.58 * u, l * u, h2 * 0.58 * u); ctx.restore(); }
      // À moins de trois centièmes près, la figurine se recopie telle quelle, au pixel : c'est bien moins coûteux que de la remettre à l'échelle.
      if (Math.abs(u - 1) < 0.03 && Math.abs(f.e - cv.width / W) < 0.01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(f.c, 0, 0, Math.ceil(l * f.e), Math.ceil(ht * f.e), Math.round((a[0] - lx) * f.e), Math.round((a[1] - h2) * f.e), Math.ceil(l * f.e), Math.ceil(ht * f.e)); ctx.restore(); } else ctx.drawImage(f.c, 0, 0, l * f.e, ht * f.e, a[0] - lx * u, a[1] - h2 * u, l * u, ht * u);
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
    // Ce qui passe entre l'objectif et la cage s'efface pendant le tir.
    const devant = () => 1;
    // Un effacement se fait en douceur, et l'ombre au sol suit son joueur.
    const fondre = (q, v, dt) => q.vo = q.vo === undefined ? v : q.vo + (v - q.vo) * (1 - Math.exp(-dt * 16));
    // Vers où tourner la tête, par rapport au corps, pour suivre le ballon.
    const suivre = (p, cap) => { let a = Math.atan2(s.b.x - p.x, -(s.b.z - p.z)) - cap; while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; return borne(a, -1.1, 1.1); };
    const tourner = (p, cap, dt, v) => { if (p.cap === undefined) return p.cap = cap; let d = cap - p.cap; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return p.cap += d * (1 - Math.exp(-dt * (v || 10))); };
    const empreinte = (p, dt) => { const v = Math.hypot(p.vx || 0, p.vz || 0); if (v < 1.2 || p.y > 0.05 || !(LI.sable || T.lieu === "neige")) return; p.pasT = (p.pasT || 0) + dt * v; if (p.pasT > 0.75) { p.pasT = 0; p.pied = -(p.pied || 1); MARQUES.push([p.x + 0.13 * p.pied, p.z]); if (MARQUES.length > (leger ? 40 : 110)) MARQUES.shift(); if (!leger && !calme) gerbe(p.x, 0, p.z, 2, LI.grain, 0.9, 0.4); } };
    const NUM = { ag: "5", rg: "9", dc: "10", rd: "13", ad: "7", pv: "4" };
    function attaquant(a, i, dt) {
      const por = i === s.por && !s.vol, tireur = i === s.por && /^(elan|saut|vol|res)$/.test(s.ph) && (s.elan || s.tir), marque = s.ph === "res" && s.tir && s.tir.res === "but", st = s.tir ? a.style : s.elan ? s.elan.style : ""; let nom = "pret", vif = 15, humeur = 0, ba = 0, ro = 0, bas = 0, but0 = null;
      const v = Math.hypot(a.vx, a.vz); empreinte(a, dt);
      // Le tireur, geste par geste.
      if (tireur && !s.tir && s.ph === "elan") { nom = poseElan(Math.min(1, s.tp / s.elan.T), s.tp / s.elan.T * 9.4); vif = 26; humeur = 2; if (st === "pivot") nom = TIR.pivote.slice(); if (st === "hanche") nom = melPose(nom, TIR.hanche, doux(s.tp / s.elan.T)); }
      else if (tireur && !s.tir) {
        const u = s.tp / dureeSaut(s), q = doux(u / 0.4); vif = 24; humeur = 2; nom = st === "hanche" ? TIR.hanche.slice() : st === "plongeon" ? melPose(TIR.appel, TIR.plonge, q) : st === "volee" ? TIR.volee.slice() : st === "pivot" ? melPose(TIR.pivote, TIR.arc, q) : s.sept ? POSES.arme.slice() : poseSaut(u); if (st === "plongeon") { ba = 0.95 * doux(u / 0.75); ro = -0.25 * Math.sign(a.x) * q; } if (st === "pivot") ba = 0.7 * doux((u - 0.3) / 0.6); if (st === "volee") ba = 0.3 * q; if (st === "missile") ba = -0.12 * q; }
      else if (tireur && s.tir) {
        const u = s.tr - (a.tirT || 0), couche = /plongeon|volee|pivot/.test(st), F = st === "hanche" ? TIR.hancheF : st === "plongeon" ? TIR.plongeF : TIR.fouet, G2 = st === "plongeon" ? TIR.couche : TIR.suite, sol = a.y < 0.02, w = a.pose_ ? s.tr - a.pose_ : 0; humeur = 2;
        if (!sol || u < 0.3) { nom = u < 0.09 ? F.slice() : melPose(F, G2, doux((u - 0.09) / 0.16)); vif = u < 0.09 ? 42 : 22; ba = st === "plongeon" ? 1.05 + 0.4 * doux(u / 0.3) : couche ? 0.5 + 0.9 * doux(u / 0.4) : st === "missile" ? 0.28 * doux(u / 0.15) : 0.12; if (couche && sol) bas = 0.8; }
        else if (couche && w < 0.85) { nom = TIR.couche.slice(); vif = 20; ba = 1.5; bas = 0.84; if (LI.sable || T.lieu === "neige") { if (!leger && nImage % 3 === 0 && w < 0.4) gerbe(a.x, 0, a.z - 0.4, 3, LI.grain, 1.6, 0.5); } if (marque && w > 0.45) { nom[7] = 0.5; nom[8] = 1.5; nom[9] = -0.5; humeur = 1; } }
        else if (w < 0.2 && !couche) { nom = TIR.reception.slice(); vif = 24; } else { nom = marque ? TIR.poing.slice() : s.ph === "res" ? "triste" : "pret"; if (marque) nom[8] += calme ? 0 : 0.08 * Math.sin(tv * 14); humeur = marque ? 1 : 3; vif = 13; } }
      else if (por && s.feinte && s.t < s.feinte) { nom = "arme"; vif = 26; } else if (a.pose === "passe") { nom = "passe"; vif = 28; } else if (s.vol && s.vol.vers === i) { nom = s.vol.haut ? "volee0" : "recoit"; vif = 16; } else if (por && !s.tir) nom = "porte"; else if (s.occ && s.occ.i === i && s.ph === "jeu") { nom = "appel"; humeur = 1; } else if (a.id === "pv") nom = "pivot"; if (!tireur && s.ph === "res") { if (marque && s.tp > 0.12) { nom = "joie"; vif = 12; humeur = 1; } else if (s.tp > 0.3 && !marque) { nom = "triste"; vif = 8; humeur = 3; } }
      if (nom === "recoit") { nom = POSES.porte.slice(); nom[4] = -0.14; nom[5] = nom[8] = 1.4; nom[6] = nom[9] = 0.5; nom[7] = 0.16; but0 = 1; } else if (nom === "volee0") { nom = POSES.porte.slice(); nom[4] = -0.16; nom[5] = nom[8] = 1.95; nom[6] = nom[9] = 0.25; nom[7] = 0.18; but0 = 1; } if (but0 && v > 0.6) foulee(nom, "x", a.vx, a.vz, a.cap || 0, (a.foul = (a.foul || 0) + dt * (2.4 + v * 3.1)));
      // Où il regarde : dans sa course, vers le ballon quand il l'attend, vers le but quand il l'a.
      const versB = Math.atan2(s.b.x - a.x, -(s.b.z - a.z)); let cap = 0; if (tireur) cap = st === "pivot" && !s.tir ? Math.PI * (1 - doux((s.ph === "saut" ? s.tp / dureeSaut(s) : 0) / 0.34)) * (a.x > 0 ? 1 : -1) : aile(a) && !s.sept ? -0.5 * Math.sign(a.x) : 0; else if (a.id === "pv") cap = por ? 0 : 2.5 * (a.x > 0 ? 1 : -1); else if (por) cap = borne(a.vx * 0.2, -0.5, 0.5) - a.x * 0.05; else if (s.ph === "jeu" || s.ph === "entree") cap = v > 1.4 ? borne(Math.atan2(a.vx, -a.vz), -1.3, 1.3) * 0.8 : borne(versB, -0.8, 0.8) * 0.5;
      const tourne = tireur && !s.tir && s.ph === "saut" && T.vrille && !s.sept; if (tourne) { const J = justes(s), u = (s.tp - J[0][0] - 0.06) / (J[1][0] - J[0][0] - 0.1); cap += 6.283 * doux(u); a.cap = cap; } else tourner(a, cap, dt, st === "pivot" ? 22 : 11);
      a.hop = nom === "joie" && !calme ? Math.abs(Math.sin(tv * 8 + i)) * 0.26 : 0; a.ba = (a.ba || 0) + (ba - (a.ba || 0)) * (1 - Math.exp(-dt * 16)); a.ro = (a.ro || 0) + (ro - (a.ro || 0)) * (1 - Math.exp(-dt * 16)); a.bas = (a.bas || 0) + (bas - (a.bas || 0)) * (1 - Math.exp(-dt * 14)); const posee = leger > 1 && i !== s.por, j = poser(a, nom, dt, vif, a.cap, posee), q = { x: a.x, z: a.z, y: a.y + (a.hop || 0) - a.bas, bascule: Math.abs(a.ba) > 0.01 ? a.ba : 0, roule: Math.abs(a.ro) > 0.01 ? a.ro : 0 }, vb = por && !s.tir && !s.vol; let bx = s.b.x, by = s.b.y, bz = s.b.z;
      // La main tient le ballon ; bras armé, elle recule avec lui ; pendant un geste couché, le ballon suit la main.
      const suit = vb && (s.ph === "saut" || s.ph === "elan") && (/plongeon|pivot|volee|hanche/.test(st) || tourne); if (vb) { if (suit) { const cs = Math.cos(a.cap), sn = Math.sin(a.cap), cb = Math.cos(q.bascule), sb = Math.sin(q.bascule); let r = j[7], u = j[8] - 0.95, f = j[9]; const u1 = u * cb - f * sb, f1 = u * sb + f * cb, cr = Math.cos(q.roule), sr = Math.sin(q.roule), r1 = r * cr + u1 * sr; u = -r * sr + u1 * cr + 0.95; r = r1; f = f1; bx = q.x + AMPLE * (r * cs + f * sn); by = q.y + AMPLE * u + 0.05; bz = q.z + AMPLE * (r * sn - f * cs); } else { if (s.ph === "saut" && !s.sept) { const u = doux(s.tp / dureeSaut(s) / 0.3); bz += (st === "missile" ? 0.5 : 0.4) * u; by -= 0.06 * u; } else if (s.ph === "elan") { const u = doux(s.tp / s.elan.T); by += 0.35 * u; bz += 0.3 * u; bx += 0.12 * u; } else if (s.ph === "jeu" && v > 0.6 && !(s.feinte && s.t < s.feinte)) { // Il dribble en montant : le ballon tape le sol et revient dans la main.
          const d = Math.abs(Math.sin(a.foul * 0.9)); by = 0.16 + 0.98 * d; bz -= 0.2; } const c = Math.cos(a.cap), sn = Math.sin(a.cap), dx = (bx - q.x) / AMPLE, dy = (Math.max(by, 0.78) - q.y) / AMPLE, dz = (bz - q.z) / AMPLE; j[7] = dx * c + dz * sn; j[8] = dy - 0.03; j[9] = dx * sn - dz * c; } }
      const O2 = { a: O, b: "#FFF3DC", short: "#3B1C8C", peau: PEAUX[(i * 3 + 1) % 4], coif: "#A8E3F2", pied: "#FFFBF2", chaus: "#FFFFFF", bande: O, genou: "#26076D", num: NUM[a.id], logo: 1.1, humeur, tourne: tireur ? 0 : suivre(a, a.cap), masque: T.lieu === "blanche" ? "#CFEFF5" : 0 }, voile = i === s.por ? devant(a, tireur) : fondre(a, /elan|saut|vol/.test(s.ph) && !s.vol && s.A[s.por] && (a.z > s.A[s.por].z - 0.4 || Math.hypot(a.x - s.A[s.por].x, a.z - s.A[s.por].z) < 1.5) ? 1 - 0.86 * pres : 1, dt); if (voile < 0.04) return;
      if (voile < 1) { ctx.save(); ctx.globalAlpha = voile; } if (vb) { const bond = s.ph === "jeu" && v > 0.6 && by < 0.78; if (bond) balle(bx, by, bz); pantin(q, a.cap, j, O2, bond ? null : () => balle(bx, by, bz)); } else figurine("a" + a.id, q, a.cap, j, O2, tireur, posee && a.poseC); if (voile < 1) ctx.restore();
    }
    let MENACE = null; function defenseur(d, i, dt) {
      const saute = d.sautT !== undefined && s.t - d.sautT < 0.62, u = saute ? (s.t - d.sautT) / 0.62 : 0; d.y = saute ? 4 * 0.42 * u * (1 - u) : 0; empreinte(d, dt); const a = s.A[s.por], p = s.elan && s.elan.p, face = p ? Math.abs(mel(p.x, 0, 1 - d.z / Math.max(d.z + 0.1, p.z)) - d.x) : 9; let nom = "def", vif = 15; if (saute) { nom = "mur"; vif = 24; } else if (s.t < d.fige) { nom = "berne"; vif = 14; } else if (s.t < d.tenu2) nom = "monte"; else if (/elan|saut|vol/.test(s.ph) && !s.sept && face < 1.6 && a && !aile(a)) { nom = "mur"; vif = 13; } else if (d.prend && s.t - d.prend < 1) nom = "joie"; else if (d.av || d.colle || d.z > zone(d.x) + 1.1) nom = "monte"; const but = s.ph === "res" && s.tir && s.tir.res === "but"; if (s.ph === "res" && s.tp > 0.25) nom = but ? "triste" : "joie"; if (s.sept) nom = "pret";
      let pose = nom; if (nom === "mur" && leger < 2) { pose = POSES.mur.slice(); pose[5] = pose[8] = Math.min(2.08, T.hb / AMPLE / GABARIT); pose[7] += 0.1 + (2.08 - pose[5]) * 0.7; pose[4] = -pose[7]; }   // les mains montent aussi haut qu'elles contrent
      tourner(d, Math.atan2(s.b.x - d.x, -(s.b.z - d.z)), dt, 8); if (s.ph === "vol" || s.ph === "res") tourner(d, Math.PI, dt, 3);

      // Seul celui qui passe entre vous et le tireur s'efface à moitié.
      const cache = p && s.ph !== "vol" && s.ph !== "res" && d.z > a.z && Math.abs(d.x - a.x) < 1.1, voile = fondre(d, cache ? 0.42 : 1, dt); const v0 = ctx.globalAlpha; ctx.globalAlpha = voile;
      figurine("d" + d.i, d, d.cap, poser(d, pose, dt, vif, d.cap, leger > 1), { a: EQ[1], b: EQ[2], short: EQ[3], peau: PEAUX[(i * 5 + 2) % 4], coif: EQ[2], pied: EQ[3], bande: EQ[1], num: String(2 + (i * 7) % 17), tourne: suivre(d, d.cap), humeur: s.ph === "res" ? but ? 3 : 1 : 0, fache: s.ph !== "res" && (nom === "mur" || nom === "monte"), K: GABARIT, gants: MENACE === d ? "#FF5A45" : undefined, masque: T.lieu === "blanche" ? "#CFEFF5" : 0 }, false, d.poseC); ctx.globalAlpha = v0;
      if (d.colle) { const m = proj(d.x, 0, d.z), q = proj(d.colle.x, 0, d.colle.z); ctx.save(); ctx.globalAlpha = 1 - pres; ctx.strokeStyle = "rgba(255,120,90,.9)"; ctx.lineWidth = 3; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore(); }
    }
    const HABITS = { butoir: ["#8D93BF", "#FFFFFF"], paravent: ["#46B38E", "#EFFFF7"], ventouse: ["#E5648F", "#FFF0F5"], essuie: ["#4C9BDC", "#EAF6FF"], radar: ["#F0BE2C", N], pieuvre: ["#9464E0", "#F4EAFF"] };
    // Le gardien : il plonge de tout son corps, fait le grand écart sur un ballon bas, ou reste cloué sur un missile.
    function gardien(dt) {
      const g = s.G, E = g.E; if (!E) return; const H2 = HABITS[g.k], q = { x: g.x, z: g.z, y: 0, vx: g.plonge ? 0 : g.vx, vz: 0, foul: g.foul, j: g.j }, t = s.tir, but = s.ph === "res" && t && t.res === "but"; let nom = E.garde === 1 ? "hauts" : E.garde === -1 ? "bas" : "garde", direct = false, ro = 0, bas = 0, vif = 12, humeur = 0;
      if (g.plonge) {
        const r = g.plonge, u = doux((s.t - r.t - r.retard) / Math.max(0.1, r.T - r.retard)), dx = r.x - g.x, cloue = t && t.res === "but" && t.style === "missile" && !r.faux, fini = s.ph === "res" && s.tp > 0.95; direct = true; vif = 26; humeur = 2;
        if (cloue) { nom = TIR.cloue.slice(); humeur = 3; } else if (r.y < 0.75 && Math.abs(dx) < 1.15) { nom = melPose(POSES.garde, TIR.ecart, u); nom[dx > 0 ? 4 : 7] = mel(nom[dx > 0 ? 4 : 7], -dx / 1.3, u); nom[dx > 0 ? 5 : 8] = mel(1, 0.4, u); q.x = g.x + dx * 0.3 * u; }
        else { q.x = g.x + dx * u * 0.62; nom = POSES.garde.slice(); const m = dx > 0 ? 4 : 7, n = 11 - m, h = borne((r.y + 0.2) / 1.3, 0.8, 2.1); nom[m] = mel(nom[m], (m === 4 ? -1 : 1) * 0.42, u); nom[m + 1] = mel(nom[m + 1], 1.98, u); nom[n + 1] = mel(nom[n + 1], 1.86, u * 0.8); nom[n] = mel(nom[n], (m === 4 ? -1 : 1) * 0.05, u * 0.8); void h; ro = -Math.sign(dx) * mel(0, borne(Math.abs(dx) * 0.95, 0.35, 1.35) * borne(1.5 - r.y * 0.35, 0.6, 1.2), u); q.y = Math.max(0, r.y - 1.2) * 0.5 * u; const apres = s.ph === "res" ? doux(s.tp / 0.28) : 0; q.y *= 1 - apres; bas = Math.abs(ro) > 0.7 ? 0.62 * apres : 0; if (apres) ro = Math.sign(ro) * mel(Math.abs(ro), 1.45, Math.abs(ro) > 0.7 ? apres : 0); }
        if (fini) { nom = but ? "triste" : "joie"; ro = bas = 0; q.y = 0; humeur = but ? 3 : 1; direct = false; }
      }
      const j = poser(q, nom, dt, vif, Math.PI, leger > 1 && !direct); g.foul = q.foul; g.j = j; g.ro = (g.ro || 0) + (ro - (g.ro || 0)) * (1 - Math.exp(-dt * 22)); q.roule = Math.abs(g.ro) > 0.02 ? g.ro : 0; q.y -= bas;
      ombre(q, 1.1); const c = Math.PI + borne((s.b.x - g.x) * -0.12, -0.6, 0.6); figurine("g" + g.k, q, c, j, { a: H2[0], b: H2[1], short: H2[0], bas: H2[0], long: 1, peau: PEAUX[1], coif: H2[1] === N ? "#FFF3B8" : H2[1], chaus: H2[1], pied: "#FFFFFF", gants: "#FFF3B8", num: "1", humeur, tourne: suivre(q, c), K: GABARIT, masque: T.lieu === "blanche" ? "#FFFFFF" : 0 }, direct, q.poseC);
    }
    // L'arbitre suit le jeu le long de la touche ; il lève le bras avant de siffler le jeu passif.
    const ARB = { x: 0, z: 12, vx: 0, vz: 0 };
    function arbitre(dt) { if (T.lieu === "plage" && leger) return; ARB.vz = 0; ARB.z = -1.3; ARB.x = -3.1; const c = Math.atan2(s.b.x - ARB.x, -(s.b.z - ARB.z)); ARB.cap = c; const j = poser(ARB, s.arbitre ? "appel" : "pret", dt, 12, c, leger > 1), voile = borne(1 - pres * 2, 0, 1); if (voile < 0.05) return; ombre(ARB, 0.9); ctx.save(); ctx.globalAlpha = voile; figurine("arb" + (s.arbitre ? 1 : 0), ARB, c, j, { a: "#F4E04D", b: N, short: "#1B1446", peau: PEAUX[2], coif: "#FFFFFF", num: "", pied: N, K: 0.95, humeur: s.arbitre ? 2 : 0 }, false, ARB.poseC); ctx.restore(); }
    // Jeu passif : le bras levé de l'arbitre, en médaillon, avant la sanction.
    let ARBU = 0; function medaillon(dt) {
      ARBU = borne(ARBU + (s.arbitre && s.ph === "jeu" ? dt * 5 : -dt * 7), 0, 1); if (ARBU < 0.02) return; const x = 1 > 0 ? 46 : W - 46, y = couche ? 74 : 86, r = 32 * doux(ARBU), v = borne((s.duree / s.limite - 0.62) / 0.38, 0, 1); ctx.save(); ctx.fillStyle = "#FFB08A"; ctx.strokeStyle = N; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.clip();
      sous(camera({ sg: 1, th: 0.25, ph: 0.02, D: 9, tx: 0, ty: 1.55, tz: 0, F: 25 * 9, cx: x, cy: y }), () => { const j = POSES.appel.slice(); if (!calme) j[5] += 0.06 * Math.sin(tv * 9); pantin({ x: 0, y: 0, z: 0 }, Math.PI, j, { a: "#F4E04D", b: N, short: "#1B1446", peau: PEAUX[2], coif: "#FFFFFF", num: "", pied: N, K: 1, humeur: 2 }); }); ctx.restore();
      ctx.lineCap = "round"; ctx.strokeStyle = "#FF5A45"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r + 1, -1.57, -1.57 + 6.28 * (1 - v)); ctx.stroke(); if (ARBU > 0.8) crier(T.contre ? "Vite !" : "Passif", x, y + r + 15, 15, "#FFB08A"); ctx.restore();
    }

    /* --- Le ballon --- */
    const eclair = () => s.or > 0 || s.tir && s.tir.or ? "255,205,60" : s.spe || s.tir && s.tir.spe ? "143,227,255" : "";
    let enMain = null; function balle(x, y, z, etire) {
      const p = enMain = proj(x, y, z), r = Math.max(6.2, p[2] * 0.2), c = eclair(); if (LI.nuit || c) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, p[0], p[1], r * 3.4, c || "190,150,255", c ? 0.9 : 0.55); ctx.restore(); } if (c) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(calme ? 0 : tv * 1.6); ctx.fillStyle = "rgb(" + c + ")"; ctx.strokeStyle = N; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 1.12 : r * 1.6, a = i * 0.3927; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
      ctx.save(); ctx.translate(p[0], p[1]); if (etire) { ctx.rotate(etire[0]); ctx.scale(etire[1], 1 / Math.sqrt(etire[1])); ctx.rotate(-etire[0]); } ctx.save(); ctx.rotate(calme ? 0 : roule); ctx.drawImage(BAL, -r, -r, 2 * r, 2 * r); ctx.restore(); ctx.drawImage(lueur(), -r, -r, 2 * r, 2 * r); ctx.restore();
    }
    // En vol, le ballon s'étire dans le sens du tir et laisse une traînée qui s'effile.
    function balleLibre(dt) {
      if (!(s.vol || s.tir || bal)) { trace.length = 0; return; } const b = bal || s.b, q = s.tir && !bal ? s.tir.q : 0, tirV = s.tir && !bal && s.ph === "vol"; roule += dt * (s.tir ? 16 : 9); trace.push([b.x, b.y, b.z]); if (trace.length > (tirV ? 13 : 8)) trace.shift(); let et = null;
      if (!calme && !bal && trace.length > 2) { const P3 = trace.map(m => proj(...m)), c = s.tir ? eclair() || (s.tir.style === "missile" ? "255,150,60" : q === 2 ? "92,240,160" : "255,190,110") : "255,255,255", n = P3.length, G2 = []; ctx.beginPath(); for (let i = 0; i < n; i++) { const m = P3[i], w = P3[Math.min(n - 1, i + 1)], v = P3[Math.max(0, i - 1)], dx = w[0] - v[0], dy = w[1] - v[1], l = Math.hypot(dx, dy) || 1, e = Math.max(5, m[2] * 0.19) * i / n; ctx.lineTo(m[0] - dy / l * e, m[1] + dx / l * e); G2.unshift([m[0] + dy / l * e, m[1] - dx / l * e]); } for (const g of G2) ctx.lineTo(g[0], g[1]); ctx.closePath(); ctx.fillStyle = "rgba(" + c + "," + (s.tir ? 0.55 : 0.3) + ")"; ctx.fill(); if (tirV) { const a = P3[n - 2], d = P3[n - 1], l = Math.hypot(d[0] - a[0], d[1] - a[1]); et = [Math.atan2(d[1] - a[1], d[0] - a[0]), 1 + Math.min(0.55, l * 0.03)]; } } balle(b.x, b.y, b.z, et);
    }
    // Après l'arrivée, le ballon vit sa vie : dans le filet, repoussé, ou qui roule.
    function apresTir(dt) { if (!bal) return; bal.vy -= 9.8 * dt; bal.x += bal.vx * dt; bal.y += bal.vy * dt; bal.z += bal.vz * dt; if (bal.filet) { if (bal.z < -0.72) { bal.z = -0.72; bal.vz = 0; bal.vx *= 0.3; } bal.x = borne(bal.x, -BL + 0.2, BL - 0.2); } if (bal.y < 0.14) { bal.y = 0.14; bal.vy = Math.abs(bal.vy) * 0.5; bal.vx *= 0.8; bal.vz *= 0.8; } }
    function ombreBalle() { const b = bal || s.b, k = borne(1 - b.y / 6, 0.35, 1); disque(b.x, b.z, 0.2 * (1.3 - 0.4 * k), "rgba(" + LI.teinte + "," + 0.5 * k + ")"); }

    /* --- Viser, lever --- */
    const zonesV = () => { const d = dureeSaut(s); return justes(s).map(([t, k]) => [(t - REG.parfait * T.fen * k) / d, (t + REG.parfait * T.fen * k) / d]); }, auVert = () => s.ph === "saut" && qualite(s, cherche(s)) === 2;
    // La jauge reste à côté du tireur, à gauche ou à droite. On lui cherche la place qui ne couvre ni la cage, ni le gardien, ni le viseur, ni le pouce ;
    // elle ne change de place que si la nouvelle est nettement meilleure.
    function placerJauge(c, R0, x) {
      const g0 = proj(-BL, BH + 0.1, 0), g1 = proj(BL, 0, 0), kg = proj(s.G.x, 0, s.G.z), kh = proj(s.G.x, 2.3, s.G.z), vi = proj(s.cible.x, s.cible.y, 0), gene = (a, b, B, m) => a[0] < B[2] + m && a[1] > B[0] - m && b[0] < B[3] + m && b[1] > B[1] - m;
      const note = (sg, dx, dy) => { const cx = c[0] + sg * dx, cy = c[1] + dy, u = cx + sg * R0 * 0.5, v = cx + sg * (R0 + 10), X = [Math.min(u, v), Math.max(u, v)], Y2 = [cy - R0 * 0.9, cy + R0 * 0.9]; if (X[0] < 4 || X[1] > W - 4 || Y2[1] > H - 4) return 1e4; let n = dx + dy * 0.8 + (sg * x > 1 ? 12 : 0); if (gene(X, Y2, [g0[0], g0[1], g1[0], g1[1]], 3)) n += 900; if (gene(X, Y2, [kg[0] - kg[2] * 0.6, kh[1], kg[0] + kg[2] * 0.6, kg[1]], 2)) n += 700; if (gene(X, Y2, [vi[0] - 12, vi[1] - 12, vi[0] + 12, vi[1] + 12], 2)) n += 700; if (doigt && (doigt.x - cx) * sg > -6 && Math.abs(Math.hypot(doigt.x - cx, doigt.y - cy) - R0) * PT() < 30) n += 400; return n; };
      let m = s.placeJ ? note(...s.placeJ) - 60 : 1e5, b = s.placeJ; for (const sg of [-1, 1]) for (const dx of [6, 0.7 * R0, 1.3 * R0]) for (const dy of [0, 0.5 * R0, R0]) { const n = note(sg, dx, dy); if (n < m) { m = n; b = [sg, dx, dy]; } } s.placeJ = b || [x > 0 ? -1 : 1, 6, 0];
    }
    function viserJauger() {
      MENACE = null; if (s.ph !== "saut" && s.ph !== "elan") return; const a = s.A[s.por], m = s.cible, vert = auVert(), genre = genreDe(s), o = s.b; ctx.save(); ctx.globalAlpha = borne(pres * 1.6 - 0.3, 0, 1);
      if (!s.sept && !aile(a) && /force|rebond/.test(genre)) MENACE = coupeur(s, sommet(s), m.x, m.y); const pris = MENACE || T.fantome && !s.sept && Math.abs(m.x - fantome(s)) < FANTOME, r = { o: { x: o.x, y: o.y, z: o.z }, tx: m.x, ty: m.y, genre, zr: 2.6, cv: (m.x > s.G.x ? 1 : -1) * 0.85, L: Math.hypot(m.x - o.x, o.z) };
      const eT = Math.min(1, 1.25 / PT());   // sur un grand écran, les repères gardent leur taille en points
      // Le trajet promis, en pointillés, puis le viseur.
      if (s.ph === "saut") for (let i = 3; i <= 15; i++) { const w = pos(r, i / 16), p = proj(w.x, w.y, w.z); ctx.fillStyle = pris ? "#FF5A45" : genre === "force" ? "#FFFFFF" : "#8FE3FF"; ctx.strokeStyle = "rgba(38,7,109,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], (2.7 - i * 0.05) * Math.max(0.6, eT), 0, 6.3); ctx.stroke(); ctx.fill(); }
      const p = proj(m.x, m.y, 0); viseur(ctx, p[0], p[1], borne(p[2] * 0.2, Math.max(5.5, 8.5 * eT), 13), pris ? "bloque" : vert ? "vert" : ""); if (!/force|rebond/.test(genre) && s.spe) pastille({ lob: "lob", ras: "ras de terre", roucoulette: "roucoulette" }[genre], p[0], p[1] - 30, 12, N, "#8FE3FF");
      // La jauge, vers l'intérieur du terrain, et jamais du côté du pouce quand il est posé près du tireur ; elle ne change pas de côté en l'air.
      const c = proj(a.x, a.y + (/plongeon|pivot|volee/.test(s.elan.style) ? 0.9 : 1.25), a.z), eJ = Math.min(1, 1.25 / PT()), R0 = borne(c[2] * 0.72, 34 * eJ, 74); if (s.ph === "elan" && s.tp < 0.05) s.placeJ = null; placerJauge(c, R0, a.x); const sens = s.placeJ[0], jx = c[0] + sens * s.placeJ[1], jy = c[1] + s.placeJ[2]; if (vert && !calme) { ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, c[0], c[1], R0 * 1.5, "92,240,160", 0.2); ctx.restore(); } s.jauge = [jx, jy, R0, sens]; ctx.save(); ctx.translate(jx, jy); ctx.scale(eJ, eJ); jauge(ctx, 0, 0, R0 / eJ, sens, zonesV(), s.ph === "saut" ? s.tp / dureeSaut(s) : 0, { x2: T.vrille }); ctx.restore();
      if (vert) { const b = enMain || proj(o.x, o.y, o.z); ctx.strokeStyle = "#37E08B"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(12, b[2] * 0.29), 0, 6.3); ctx.stroke(); } ctx.restore();
    }
    // Le multiplicateur, collé au porteur ; il saute quand il monte.
    function multiplicateur() {
      const a = s.A[s.por]; if (!a || s.vol) return; if (s.mult !== multV) { if (s.mult > multV) multT = tv; multV = s.mult; } if (s.mult <= 1 || s.ph === "vol") return; const res = s.ph === "res", p = res ? proj(0, BH + 0.2, 0) : pres > 0.5 ? proj(a.x, 0, a.z) : proj(a.x + 0.8 * 1, 0.1, a.z + 0.6), e = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - (tv - multT) * 3), t = "x" + String(s.mult).replace(".", ","); crier(t, p[0], res ? proj(0, 0, 2.9)[1] + 27 : p[1], (15 + 2.4 * (s.mult - 1)) * (pres > 0.5 ? 1.25 : 1), s.mult >= 3 ? "#FFE27A" : "#8FE3FF", e);
    }
    // L'aide : un mot et un doigt, jusqu'au premier but, puis plus jamais de la partie.
    function aider() {
      if (clos || rejeu || s.sept && s.ph !== "sept" || acquisGestes.handballBut && acquisGestes.handballPasse) return; const a = s.A[s.por]; if (!a) return; let t = "", x = 0, y = 0, bas = false;
      if (!acquisGestes.handballPasse && s.ph === "jeu" && !s.vol && s.occ && T.aide && s.A[s.occ.i]) { const p = proj(s.A[s.occ.i].x, 0, s.A[s.occ.i].z); t = "Passez"; x = p[0]; y = p[1] + 20; }
      else if (!acquisGestes.handballBut) { if (/jeu|sept/.test(s.ph) && !s.vol && !s.tenu && (s.sept || a.z < 11.4)) { const p = proj(a.x, 0, a.z); t = tactile ? "Posez" : "Appuyez"; x = p[0]; y = p[1] + 30; } else if (s.ph === "saut" || s.ph === "elan") { bas = true; x = 1 > 0 ? 240 : 110; y = H - 44; const v = auVert(); t = v ? (tactile ? "Levez !" : "Lâchez !") : s.ph === "saut" && s.tp > justes(s)[0][0] ? "" : "Glissez"; if (t === "Glissez" && !calme) x += 26 * Math.sin(tv * 4); } } if (!t) return;
      x = borne(x, 40, W - 40); y = Math.min(y, H - 40); const u = calme ? 0 : Math.abs(Math.sin(tv * 5)), r = bas ? 11 : 12 - 3 * u; ctx.fillStyle = "rgba(255,251,242," + (bas ? 1 : 0.85) + ")"; ctx.strokeStyle = "#6A48C9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); crier(t, x, y + 25, 18, "#FFFFFF");
    }

    /* --- L'éclat, le temps qu'il fait, les particules --- */
    function lumiere() { if (eclat > 0.01) { const g = proj(0, 1, 0); ctx.save(); ctx.globalCompositeOperation = "lighter"; halo(ctx, g[0], g[1], leger ? 170 : 330, eclatC, 0.24 * eclat); ctx.restore(); } temps(calme ? 0 : tv); }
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
    function motVif() { const m = s.mot; if (!m || clos) return; const t = s.tr - m.t0, d = m.c === 0 ? 0.7 : 1.05; if (t > d) return; const p = proj(m.x, m.y, m.z), e = calme ? 1 : t < 0.12 ? 0.6 + 4.2 * t : 1.1 - Math.min(0.1, (t - 0.12) * 0.8); ctx.save(); ctx.globalAlpha = borne((d - t) * 6, 0, 1); if (s.ph === "res" && s.tir && !s.sept) { const q = proj(0, 0, 2.9); p[0] = q[0]; p[1] = q[1]; } else if (m.c < 2 && s.ph === "vol" && m.y > 2.5) p[1] = proj(m.x, 0, m.z + 1.4)[1] + 16; crier(m.t, p[0], borne(p[1] - (calme ? 0 : 10 * t), 64, H - 50), m.c === 2 ? 30 : m.c < 0 ? 26 : 22, m.c === 2 ? "#FFE27A" : m.c === 1 ? "#5CF0A0" : m.c < 0 ? "#FF9C86" : "#FFFFFF", e); ctx.restore(); }
    // Le ballon d'or : un anneau de cinq secondes autour du ballon.
    function minuteOr() { if (!(s.or > 0) || s.vol || !/entree|jeu|elan/.test(s.ph)) return; const p = proj(s.b.x, s.b.y, s.b.z), r = Math.max(17, p[2] * 0.42); for (const [l, c] of [[7, N], [4, "#FFD23E"]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(p[0], p[1], r, -1.57, -1.57 + 6.283 * s.or / 5); ctx.stroke(); } }

    /* --- L'ancienne fiche, pour la page d'essai seulement --- */
    function fiche() { ctx.fillStyle = "rgba(12,2,46,.62)"; ctx.fillRect(0, 0, W, H); const t0 = calme ? 1.2 : tv; const col = H < 480 ? 4 : 2, ech = col === 4 ? 0.52 : 1; REGLES[0](0).slice(0, 4).forEach((c, i) => { ctx.save(); ctx.translate(col === 4 ? 8 + i * 87 : 0, col === 4 ? 60 : 0); ctx.scale(ech, ech); const x = col === 4 ? 0 : 14 + (i % 2) * 170, y = col === 4 ? 0 : 60 + (i >> 1) * 206; ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(x, y, 162, 176, 12); ctx.fill(); ctx.save(); ctx.translate(x + 1, y + 1); ctx.beginPath(); ctx.roundRect(0, 0, 160, 120, 11); ctx.clip(); const a = ctx; c.dessin(a, 160, 120, t0); ctx.restore(); texte(ctx, c.titre, x + 81, y + 148, 13, N); ctx.restore(); }); crier(tactile ? "Touchez : coup d'envoi" : "Clic ou Espace : coup d'envoi", 180, Math.min(540, H - 24), 20, Y); }

    /* --- Les commandes --- */
    let doigt = null; const pt = e => { const q = cv.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * W, y: (e.clientY - q.top) / q.height * H }; };
    // Le partenaire touché : le plus proche du doigt, du pied à la tête, dans un rayon de 40 points ; le porteur compte aussi, pour ne pas voler l'appui.
    function partenaire(p) { let m = -1, e = Math.max(15, 40 / PT()); s.A.forEach((a, i) => { const b = sous(OPT, () => proj(a.x, 0, a.z)), c = sous(OPT, () => proj(a.x, 1.75 * AMPLE, a.z)), d = Math.hypot(p.x - b[0], p.y - borne(p.y, c[1], b[1])); if (d < e) { e = d; m = i; } }); return m === s.por && !s.vol ? -1 : m; }
    const enBas = e => { e.preventDefault(); cv.focus({ preventScroll: true }); if (clos || doigt || e.button > 0) return; if (s.ph === "fiche") { if (tv > 0.4) lancer(s); return; } const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (_) { } const i = /^(jeu|entree)$/.test(s.ph) && pres < 0.6 ? partenaire(p) : -1; if (i >= 0) passer(s, i, true); else appuyer(s); doigt = { id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y }; if (rejeu) finRejeu(); };
    // Pendant la course, le glissé oriente le porteur, à l'écran comme sur le terrain ; en l'air, quarante-huit pixels valent un mètre dans le but.
    const bouge = e => { if (!doigt || doigt.id !== e.pointerId) return; const p = pt(e); if (s.ph === "jeu" && s.tenu && OPT.r) { const dx = p.x - doigt.x0, dy = p.y - doigt.y0; orienter(s, Math.hypot(dx, dy) < 6 ? 0 : (dx * OPT.r[0] - dy * OPT.d[0] / Math.hypot(OPT.d[0], OPT.d[2])) / 34); } if (s.ph === "saut" || s.ph === "elan") viser(s, s.mire.x + (p.x - doigt.x) / 48, s.mire.y - (p.y - doigt.y) / 44); doigt.x = p.x; doigt.y = p.y; };
    const enHaut = e => { if (!doigt || doigt.id !== e.pointerId) return; doigt = null; lacher(s); };
    const FL = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 }; let espace = false;
    // Au clavier : le voisin de gauche ou de droite, le pivot, la passe la plus longue.
    function versFleche(k) { const de = s.vol ? s.vol.vers : s.por, a = s.A[de]; if (!a) return; if (k === "ArrowUp") { const i = s.A.findIndex(q => q.id === "pv"); if (i >= 0) passer(s, i); return; } let m = -1, e = k === "ArrowDown" ? 0 : 99; s.A.forEach((q, i) => { if (i === de || q.id === "pv") return; const d = q.x - a.x; if (k === "ArrowDown") { if (Math.abs(d) > e) { e = Math.abs(d); m = i; } } else if ((k === "ArrowLeft" ? -d : d) > 0.2 && Math.abs(d) < e) { e = Math.abs(d); m = i; } }); if (m >= 0) passer(s, m); }
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, esp = k === " " || k === "Enter"; if (!esp && !FL[k]) return; e.preventDefault(); if (clos || e.repeat) return; if (s.ph === "fiche") { if (esp && tv > 0.4) lancer(s); return; } if (esp) { if (!espace) { espace = true; appuyer(s); } return; } touches[k] = 1; if (/^(jeu|entree)$/.test(s.ph) && !espace) versFleche(k); };
    const leve = e => { delete touches[e.key]; if ((e.key === " " || e.key === "Enter") && espace) { espace = false; lacher(s); } }, lache = () => { for (const k in touches) delete touches[k]; if (doigt || espace) { doigt = null; espace = false; lacher(s); } }, non = e => e.preventDefault();
    const EC = [["pointerdown", enBas], ["pointermove", bouge], ["pointerup", enHaut], ["pointercancel", enHaut], ["contextmenu", non]], EF = [["keydown", enfonce], ["keyup", leve], ["blur", lache]]; for (const [t, f] of EC) cv.addEventListener(t, f); for (const [t, f] of EF) window.addEventListener(t, f); const retirer = () => { for (const [t, f] of EC) cv.removeEventListener(t, f); for (const [t, f] of EF) window.removeEventListener(t, f); };
    function commandes(dt) { if (s.ph === "jeu" && s.tenu && espace) orienter(s, (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0)); if (s.ph !== "saut" && s.ph !== "elan") return; const dx = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), dy = (touches.ArrowUp ? 1 : 0) - (touches.ArrowDown ? 1 : 0); if (dx || dy) viser(s, s.mire.x + dx * 2.6 * dt, s.mire.y + dy * 2.2 * dt); }

    /* --- Le rejeu du but décisif : l'action filmée d'à côté, une seconde au plus, passée d'un toucher --- */
    const finRejeu = () => { rejeu = null; }; function rejouer(dt) {
      if (!rejeu && s.rejeu && s.ph === "res" && s.tp > 0.6 && s.tp < 0.8 && FILM.length > 12 && !FILM.vu) { rejeu = { t: 0, o: s.tir.o, n: FILM.length }; FILM.vu = 1; } if (!rejeu) return false; rejeu.t += dt; const i = Math.floor(rejeu.t / 0.95 * rejeu.n); if (i >= rejeu.n || s.ph !== "res") { finRejeu(); return false; } return FILM[i];
    }
    /* --- Une image --- */
    function dessiner(dt) {
      nImage++; tv += dt; if (tv > garde) { garde = tv + 1.5; if (perdu(DEC.fond, 300, DEC.fond.height - 40) || perdu(DEC.pal, 60, 40)) { delete PEINTS[T.lieu]; DEC = peindre(T.lieu); } if (perdu(BAL, 64, 64)) BAL = ballon(logoPret ? logo : null); if (LUEUR && perdu(LUEUR, 64, 5)) LUEUR = null; } eclat = Math.max(0, eclat - dt * 1.3); joie = Math.max(0, joie - dt * 0.75); secousse = Math.max(0, secousse - dt * 3); poteauV = Math.max(0, poteauV - dt * 1.6);
      const film = rejouer(dt); cadrer(dt); apresTir(dt); const dj = dt * (s.ph === "saut" ? Math.max(0.6, allure(s)) : s.ph === "jeu" && s.lent > 0 ? 0.42 : 1); CAM = OPT; ctx.save(); fondVivant(dt);
      if (film) {
        filets({ ctx, LI }, film.f, filetX, filetY, 0); const kt = proj(rejeu.o.x, 1, rejeu.o.z)[3], Q = film.filter(f => !f.d || proj(f.p.x, 1, f.p.z)[3] > kt + 0.4).map(f => [proj(f.p.x, 1, f.p.z)[3], () => { ombre(f.p, 1); pantin(f.p, f.cap, f.j, f.o); }]); Q.push([proj(film.b.x, 1, film.b.z)[3], () => balle(film.b.x, film.b.y, film.b.z)]); Q.sort((a, b) => b[0] - a[0]); for (const q of Q) q[1](); ctx.restore(); ctx.fillStyle = "rgba(10,2,40,.8)"; ctx.fillRect(0, 0, W, 6); ctx.fillRect(0, H - 6, W, 6); tableau(); return;
      }
      if (s.A.length) {
        if (/vol|res/.test(s.ph) && s.tir && !leger && !calme && s.tp < 0.6 && !FILM.vu) { FILM.courant = []; FILM.courant.b = Object.assign({}, bal || s.b); FILM.courant.f = tv - filetT; FILM.push(FILM.courant); if (FILM.length > 80) FILM.shift(); } else FILM.courant = null; if (s.ph === "saut") { FILM.length = 0; FILM.vu = 0; }
        filets({ ctx, LI }, tv - filetT, filetX, filetY, calme ? 0 : poteauV * Math.sin(tv * 90)); dansCage(); breches(); voie(); passes(); courses(); socles(); for (const d of s.D) { if (d.vo < 0.04) continue; ctx.globalAlpha = d.vo === undefined ? 1 : d.vo; ombre(d, 1.05); ctx.globalAlpha = 1; } s.A.forEach((a, i) => { if (i !== s.por && a.vo < 0.04) return; ctx.globalAlpha = i === s.por || a.vo === undefined ? 1 : a.vo; ombre(a, 1); ctx.globalAlpha = 1; }); if (s.vol || s.tir || bal) ombreBalle(); else if (s.ph === "jeu") disque(s.b.x, s.b.z - 0.2, 0.17, "rgba(" + LI.teinte + ",.4)");
        const pf = q => proj(q.x, 1, q.z)[3], Q = s.D.map((d, i) => [pf(d), () => defenseur(d, i, dj)]).concat(s.A.map((a, i) => [pf(a), () => attaquant(a, i, dj)])); Q.push([pf(s.G), () => gardien(dj)], [pf(ARB), () => arbitre(dj)]); if (s.vol || s.tir || bal) Q.push([pf(bal || s.b), () => balleLibre(dt)]); Q.sort((a, b) => b[0] - a[0]); for (const q of Q) q[1](); etincelles(dt); minuteOr(); viserJauger();
      }
      ctx.restore(); ctx.save(); lumiere(); const urgent = s.ph === "jeu" && !s.vol && s.limite && s.limite - s.duree < 3 && s.geste; if (s.ph === "jeu" && s.lent > 0 && !calme) { const u = s.lent / REG.occ; ctx.strokeStyle = "rgba(92,240,160," + 0.5 * u + ")"; ctx.lineWidth = 10 * u; ctx.strokeRect(0, 0, W, H); } if (urgent || pres > 0.3 && !leger) { const a = urgent ? 0.26 : Math.min(0.26, pres * 0.26), g = ctx.createRadialGradient(180, H / 2, H * 0.32, 180, H / 2, H * 0.66), c = urgent ? "216,64,43" : LI.teinte; g.addColorStop(0, "rgba(" + c + ",0)"); g.addColorStop(1, "rgba(" + c + "," + a + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } if (urgent && tv - coeurT > 1) { coeurT = tv; son("coeur"); }
      if (s.A.length && s.ph !== "fiche") { multiplicateur(); medaillon(dt); aider(); motVif(); } for (const c of confettis) { c[1] += c[3] * dt; c[0] += Math.sin(tv * 3 + c[4]) * 26 * dt; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(tv * 3 + c[4]); ctx.fillStyle = c[2]; ctx.fillRect(-3, -2, 6, 4 * Math.abs(Math.cos(tv * 5 + c[4])) + 0.6); ctx.restore(); } ctx.restore();
      if (s.ph === "fiche") { fiche(); return; } tableau(); if (clos) crier(s.reussi ? "Lot libéré !" : "Lot refusé", 180, H * 0.32, 36, s.reussi ? "#5CF0A0" : "#FF9C86");
    }
    function reagir() {
      for (const e of s.evt.splice(0)) {
        const { nom, x, y, z, q } = e, or = "255,224,110", bl = "255,255,255"; if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(nom, { combo: s.serie, force: nom === "tir" && s.tir && s.tir.style === "missile" ? 1 : 0.6, cote: (x || 0) / 8 });
        if (nom === "coup") { cam = null; bal = null; MARQUES.length = 0;  } else if (nom === "occasion") { ondes.push({ x, y: 0, z, t: 0, d: 0.5, r: 1.3, c: "92,240,160" }); vib("tic"); son("note", 880, 0, 0.12, 0.07); } else if (nom === "passe" || nom === "course") { ondes.push({ x, y, z, t: 0, d: 0.4, r: nom === "course" ? 0.8 : 0.5, c: nom === "course" ? "92,240,160" : bl }); vib("tic"); } else if (nom === "recu") { ondes.push({ x, y, z, t: 0, d: 0.3, r: 0.4, c: bl }); acquisGestes.handballPasse = 1; }
        else if (nom === "elan") gerbe(x, 0, z, 4, LI.grain, 1); else if (nom === "saut") { gerbe(x, 0, z, 12, LI.grain, 1.6); ondes.push({ x, y: 0, z, t: 0, d: 0.45, r: 0.8, c: bl }); vib("tic"); } else if (nom === "feinte") { gerbe(x, 0, z, 6, LI.grain, 1.4); vib("ok"); }
        else if (nom === "tir") { trace.length = 0; ondes.push({ x, y, z, t: 0, d: 0.4, r: s.tir.style === "missile" ? 1.4 : q === 2 ? 0.9 : 0.5, c: q === 2 ? "92,240,160" : bl, etoile: q === 2 && !calme }); vib("coup"); }
        else if (nom === "but") { const r = s.tir; acquisGestes.handballBut = 1; bal = { x, y, z: 0, vx: (r.tx - r.o.x) * 0.5, vy: 0.5, vz: r.genre === "lob" ? -3.4 : -8, filet: 1 }; filetT = tv; filetX = r.tx; filetY = r.ty; joie = 1; eclat = calme ? 0 : q === 3 ? 0.95 : 0.7; eclatC = q === 3 ? or : LI.lum; ondes.push({ x, y, z: 0, t: 0, d: 0.6, r: 1.1, c: or, etoile: !calme }); gerbe(x, y, 0, q === 3 ? 30 : 16, "255,214,80", 2.6, 0.9); if (!calme) secousse = q === 3 ? 0.5 : 0.25; son("serie", s.serie - 1); if (s.mot && s.mot.t === "Objectif !" || buzzer({ faits: s.faits.slice(1), attMax: s.attMax })) { FILM.beau = 9; } else FILM.beau = (FILM.beau || 0) + (/volee|missile/.test(r.style) || r.spe || r.vr || r.beau && q === 3 ? 4 : r.beau ? 1.5 : 0.5); if (!leger && !calme && FILM.beau >= 4) { FILM.beau = 0; s.rejeu = 1.6; } vib(q === 3 ? "boum" : "bravo"); }
        else if (/arret|contre|poteau|fantome/.test(nom)) { const sg = x > (nom === "arret" ? s.G.x : 0) ? 1 : -1; bal = { x, y, z: Math.max(z, 0.1), vx: sg * (1.6 + h() * 2), vy: 1.6 + h(), vz: nom === "contre" ? 3.6 : 3 + h() * 2 }; ondes.push({ x, y, z, t: 0, d: 0.45, r: 0.7, c: "255,140,110", etoile: !calme }); if (nom === "poteau") { poteauV = 0.09; secousse = calme ? 0 : 0.3; son("note", 1200, 0, 0.3, 0.12, "triangle"); } vib("rate"); }
        else if (nom === "dehors") { const r = s.tir; bal = { x, y, z: -0.2, vx: (r.tx - r.o.x) * 0.8, vy: 0.6, vz: -5 }; vib("rate"); } else if (nom === "coupe") { bal = null; ondes.push({ x, y, z, t: 0, d: 0.45, r: 0.8, c: "255,140,110" }); vib("rate"); } else if (nom === "siffle") { bal = null; vib(s.sept ? "bravo" : "rate"); }
      }
      if (bal && !/res|vol/.test(s.ph)) bal = null;
    }
    // Paliers d'allègement : moins de pixels, ni faisceaux ni reflets, joueurs repeints moins souvent, puis tirés d'une bibliothèque de poses. La taille à l'écran ne change pas.
    const FIN = [9, 1.6, 1.25, 0.93]; function finesse() { const m = Math.min(FIN[leger], cv.width / W); if (cv.width > Math.round(W * m) + 1) { cv.width = Math.round(W * m); cv.height = Math.round(H * m); ecran.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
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
