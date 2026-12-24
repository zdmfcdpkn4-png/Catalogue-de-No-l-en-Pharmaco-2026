/* La tournée des étagères : les rayonnages de la réserve, version salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Le préparateur ramasse les lots posés dans les rayons, trois au plus à la fois, et les porte au passe-plat avant la fin du chrono.
   Dix lieux dessinés, chacun avec sa règle, puis les mêmes en plus dur, sans fin. Le cœur (déplacements, dangers, score) est séparé
   du dessin et exposé sous _coeur pour l'étalon et le banc (outils/arcade/etageres-*.js). Le monde fait 360 de large ; y descend. */
(() => {
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const PAS = 1 / 120, VH = 468, HUD = 40, MAIN = 112;                            // vue du jeu, bandeau du haut, commandes au doigt
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le cœur ================= */
  const REG = { marche: 108, charge: 0.05, grimpe: 96, saut: 278, g: 900, prise: 15, tampon: 0.15, sursis: 0.1, etourdi: 0.6, abri: 2.2, porte: 3,
    casseE: 1.7, repareE: 7, casseP: 0.55, repareP: 3.5, froid: 20, chuteF: 90 };
  // Un plan. duree : le chrono ; tb : bornes du bonus de temps (s) ; sols : [x1, x2, y, genre, vitesse du tapis] ; ech : [x, y du bas, y du haut, 1 si elle casse] ; plates : { l, v, pause, arrets: [[x, y], …] } (x : bord gauche)
  // lots : [x, y, couleur] ; trappes : [x, y, couleur] ; ors : places du lot d'or ; dangers : bobines (src : [x, y, sens]), chariots [x1, x2, y, v],
  // glacons [x, y du plafond, y du sol], vapeurs [x, y, décalage], drones [x1, y1, x2, y2, durée d'un trajet].
  const PLANS = [
    { lieu: "reserve", titre: "La réserve du matin", but: "lots à porter au passe-plat", H: VH, duree: 84, tb: [16, 54], depart: [180, 440],
      sols: [[0, 360, 440], [0, 150, 364], [190, 360, 364], [60, 360, 288], [0, 206, 212], [246, 360, 212], [84, 360, 136]],
      ech: [[112, 440, 364], [300, 440, 364], [84, 364, 288], [232, 364, 288], [150, 288, 212], [322, 288, 212], [112, 212, 136], [276, 212, 136]],
      lots: [[28, 364], [336, 364], [30, 212], [330, 136]], trappes: [[180, 440]], ors: [[92, 136], [200, 136], [190, 212]],
      bobines: { cad: 6.2, v: 58, src: [[360, 288, -1], [0, 364, 1], [360, 136, -1]] } },
    { lieu: "quai", titre: "Le quai au couchant", but: "lots à charger dans le camion", nouveau: "Des tapis roulants et un chariot autoguidé", H: VH, duree: 82, tb: [18, 59], depart: [180, 440],
      sols: [[0, 360, 440], [0, 360, 364, "tapis", -34], [0, 132, 288, "tapis", 34], [172, 360, 288, "tapis", -34], [44, 318, 212, "tapis", 34], [0, 112, 136], [146, 216, 136], [250, 360, 136]],
      ech: [[64, 440, 364], [262, 440, 364], [104, 364, 288], [300, 364, 288], [72, 288, 212], [206, 288, 212], [92, 212, 136], [180, 212, 136], [292, 212, 136]],
      lots: [[330, 288], [28, 288], [300, 212], [332, 136], [28, 136]], trappes: [[330, 440]], ors: [[180, 136], [60, 212], [28, 364]],
      chariots: [[60, 276, 440, 52]], bobines: { cad: 6.6, v: 60, src: [[0, 212, 1], [360, 364, -1]] } },
    { lieu: "froid", titre: "La chambre froide", but: "lots à livrer sans les réchauffer", nouveau: "Ça glisse, ça goutte, et le lot tiédit en main", H: VH, duree: 72, tb: [24, 63], depart: [300, 288], froid: true,
      sols: [[0, 360, 440, "glace"], [0, 122, 364], [162, 360, 364, "glace"], [0, 202, 288, "glace"], [240, 360, 288], [0, 360, 212, "glace"], [0, 160, 136], [198, 360, 136]],
      ech: [[60, 440, 364], [250, 440, 364], [96, 364, 288], [280, 364, 288], [40, 288, 212], [322, 288, 212], [130, 212, 136], [236, 212, 136]],
      lots: [[28, 440], [332, 440], [180, 364], [26, 212], [28, 136], [332, 136]], trappes: [[262, 288]], ors: [[150, 288], [180, 440], [180, 212]],
      glacons: [[90, 146, 212], [200, 222, 288], [180, 146, 212], [300, 146, 212], [110, 298, 364], [210, 298, 364], [310, 298, 364], [140, 374, 440], [220, 374, 440]], cadG: 0.95, drones: [[30, 418, 330, 418, 6.4]] },
    { lieu: "cage", titre: "La cage du monte-charge", but: "lots à livrer d'étage en étage", nouveau: "Deux monte-charge, huit étages, des drones", H: 720, duree: 86, tb: [30, 77], depart: [180, 464],
      sols: [[0, 360, 692], [0, 98, 616], [262, 360, 616], [152, 208, 616], [0, 98, 540], [152, 208, 540], [262, 360, 540], [0, 98, 464], [152, 208, 464], [262, 360, 464], [0, 98, 388], [152, 208, 388], [262, 360, 312], [152, 208, 312], [0, 98, 236], [152, 208, 236], [262, 360, 236], [0, 98, 160], [152, 208, 160], [262, 360, 160]],
      ech: [[180, 692, 616], [180, 540, 464], [180, 388, 312], [40, 464, 388], [320, 540, 464], [320, 312, 236], [180, 236, 160], [40, 616, 540]],
      plates: [{ l: 50, v: 84, pause: 1, arrets: [[100, 692], [100, 616], [100, 540], [100, 464]] }, { l: 50, v: 84, pause: 1, dep: 0.4, arrets: [[100, 388], [100, 236], [100, 160]] },
        { l: 50, v: 84, pause: 1, dep: 0.5, arrets: [[210, 692], [210, 616], [210, 540], [210, 464]] }, { l: 50, v: 84, pause: 1, dep: 0.1, arrets: [[210, 312], [210, 236], [210, 160]] }],
      lots: [[334, 616], [28, 388], [334, 312], [28, 160], [334, 160]], trappes: [[164, 464]], ors: [[334, 692], [28, 692], [28, 236]],
      drones: [[30, 596, 330, 596, 7.4], [30, 444, 330, 444, 8], [330, 216, 30, 216, 7]] },
    { lieu: "nuit", titre: "Le sous-sol, de nuit", but: "lots à retrouver à la frontale", nouveau: "Coupure de courant, vapeur, échelles fatiguées", H: VH, duree: 50, tb: [19, 50], depart: [40, 440], nuit: true,
      sols: [[0, 360, 440], [0, 232, 364], [272, 360, 364], [0, 92, 288], [130, 360, 288], [0, 240, 212], [278, 360, 212], [60, 360, 136]],
      ech: [[130, 440, 364, 1], [316, 440, 364], [36, 364, 288], [190, 364, 288, 1], [300, 364, 288], [66, 288, 212, 1], [214, 288, 212], [330, 288, 212, 1], [100, 212, 136], [306, 212, 136, 1]],
      lots: [[332, 440], [30, 364], [334, 364], [26, 212], [334, 136], [70, 136]], trappes: [[160, 288]], ors: [[200, 136], [230, 440], [26, 288]],
      vapeurs: [[220, 440, 0], [90, 364, 1.4], [260, 288, 2.6], [150, 212, 0.8], [230, 136, 2]], bobines: { cad: 2.1, v: 80, src: [[360, 288, -1], [0, 440, 1], [360, 136, -1]] } },
    { lieu: "verre", titre: "La verrerie", but: "caisses de flacons à livrer entières", nouveau: "Lots fragiles, tablettes qui cèdent sous le pas", H: VH, duree: 72, tb: [27, 74], depart: [320, 440], fragile: true,
      sols: [[0, 360, 440], [0, 110, 364], [110, 170, 364, "cede"], [170, 260, 364], [300, 360, 364], [0, 70, 288], [104, 150, 288], [150, 214, 288, "cede"], [214, 360, 288], [0, 130, 212], [130, 194, 212, "cede"], [194, 296, 212], [44, 128, 136], [162, 226, 136, "cede"], [226, 360, 136]],
      ech: [[40, 440, 364], [230, 440, 364], [326, 440, 364], [30, 364, 288], [128, 364, 288], [326, 364, 288], [54, 288, 212], [246, 288, 212], [84, 212, 136], [270, 212, 136]],
      lots: [[90, 364], [24, 288], [236, 288], [24, 212], [284, 212], [56, 136], [334, 136]], trappes: [[180, 440]], ors: [[194, 136], [334, 288], [250, 364]],
      drones: [[20, 192, 290, 192, 5.6], [340, 344, 180, 344, 5]], bobines: { cad: 3.3, v: 76, src: [[0, 364, 1], [360, 136, -1]] } },
    { lieu: "tri", titre: "Le centre de tri", but: "lots à trier : bleus à gauche, orange à droite", nouveau: "Deux passe-plats, des tapis qui s'inversent", H: VH, duree: 95, tb: [36, 88], depart: [180, 440], inverse: 8,
      sols: [[0, 360, 440], [0, 164, 364, "tapis", 40], [196, 360, 364, "tapis", -40], [40, 320, 288, "tapis", 36], [0, 120, 212, "tapis", -36], [150, 210, 212], [240, 360, 212, "tapis", 36], [0, 360, 136, "tapis", -34]],
      ech: [[90, 440, 364], [270, 440, 364], [60, 364, 288], [300, 364, 288], [150, 364, 288], [104, 288, 212], [180, 288, 212], [256, 288, 212], [40, 212, 136], [180, 212, 136], [320, 212, 136]],
      lots: [[335, 364, "b"], [180, 288, "o"], [28, 212, "o"], [335, 212, "b"], [90, 136, "o"], [270, 136, "b"], [335, 136, "o"], [28, 364, "b"]], trappes: [[26, 440, "b"], [334, 440, "o"]], ors: [[180, 212], [28, 136], [180, 136]],
      chariots: [[90, 270, 440, 46]], bobines: { cad: 5.6, v: 66, src: [[0, 288, 1], [360, 136, -1], [360, 212, -1]] } },
    { lieu: "robot", titre: "Le transstockeur emballé", but: "arrêts d'urgence à enclencher", nouveau: "Le patron : ses fourches frappent où vous êtes", H: VH, duree: 70, tb: [20, 52], depart: [180, 440], patron: 1,
      sols: [[0, 360, 440], [0, 160, 364], [200, 360, 364], [0, 360, 288], [0, 160, 212], [200, 360, 212], [44, 316, 136]],
      ech: [[40, 440, 364], [140, 440, 364], [220, 440, 364], [320, 440, 364], [80, 364, 288], [280, 364, 288], [40, 288, 212], [140, 288, 212], [220, 288, 212], [320, 288, 212], [100, 212, 136], [260, 212, 136]],
      lots: [[26, 364], [334, 288], [26, 212], [300, 136], [334, 440], [180, 288], [26, 440], [334, 212]], trappes: [[180, 440]], ors: [[60, 136], [334, 364], [26, 288]],
      bobines: { cad: 4.6, v: 72, src: [[0, 440, 1], [360, 288, -1]] } },
    { lieu: "toit", titre: "Le toit sous la neige", but: "lots à porter à l'héliport", nouveau: "Des rafales, et des nacelles pour traverser", H: 600, duree: 84, tb: [26, 67], depart: [60, 572], vent: 1,
      sols: [[0, 360, 572], [0, 150, 496], [222, 360, 496], [0, 90, 420], [270, 360, 420], [130, 230, 420], [0, 120, 344], [240, 360, 344], [0, 80, 268], [140, 220, 268], [280, 360, 268], [60, 150, 192], [210, 360, 192], [110, 250, 116]],
      ech: [[120, 572, 496], [250, 572, 496], [40, 496, 420], [310, 496, 420], [70, 420, 344], [290, 420, 344], [30, 344, 268], [328, 344, 268], [320, 268, 192], [70, 268, 192], [130, 192, 116], [230, 192, 116], [180, 420, 268]],
      plates: [{ l: 46, v: 42, pause: 1, arrets: [[122, 344], [192, 344]] }],
      lots: [[334, 572], [26, 496], [334, 420], [26, 344], [334, 344], [26, 268], [336, 192]], trappes: [[180, 116]], ors: [[180, 420], [180, 268], [336, 268]],
      drones: [[20, 476, 340, 476, 6], [340, 172, 60, 172, 5.4], [20, 324, 340, 324, 6.6]], glacons: [[180, 60, 268], [60, 278, 344], [300, 278, 344], [320, 60, 192], [180, 280, 420]], cadG: 1.6 },
    { lieu: "mousse", titre: "La marée de mousse", but: "lots à sauver entre deux marées", nouveau: "La laverie déborde : la mousse monte et descend", H: 640, duree: 112, tb: [42, 97], depart: [180, 232], maree: { bas: 640, haut: 402, T: 19 },
      sols: [[0, 360, 612], [0, 140, 536], [220, 360, 536], [60, 300, 460], [0, 120, 384], [160, 360, 384], [0, 210, 308], [250, 360, 308], [80, 360, 232], [0, 160, 156], [200, 360, 156]],
      ech: [[100, 612, 536], [260, 612, 536], [84, 536, 460], [280, 536, 460], [180, 612, 460], [90, 460, 384], [240, 460, 384], [40, 384, 308], [190, 384, 308], [330, 384, 308], [110, 308, 232], [270, 308, 232], [140, 232, 156], [230, 232, 156]],
      lots: [[28, 612], [334, 612], [28, 536], [334, 536], [180, 460], [26, 384], [336, 384], [28, 156]], trappes: [[334, 156]], ors: [[180, 612], [336, 308], [26, 308]],
      vapeurs: [[80, 308, 0], [220, 232, 1.8], [300, 384, 1]], bobines: { cad: 4.8, v: 74, src: [[360, 232, -1], [0, 308, 1], [0, 156, 1]] } },
  ];
  // Au-delà des dix lieux : les mêmes, en plus vif, sous un autre jour, sans fin.
  const RETOUR = [1, 5, 2, 7, 4, 6, 3, 9, 8, 0], SUITE = ["heure de pointe", "de garde", "double dose", "sans pause"];
  function plan(n) {
    n = Math.max(0, n | 0);
    const tour = n < 10 ? 0 : 1 + Math.floor((n - 10) / 10), i = n < 10 ? n : RETOUR[(n - 10) % 10], b = PLANS[i], p = Object.assign({}, b), dur = n < 10 ? 0 : n - 9;
    p.n = n; p.i = i; p.k = dur ? 1.12 + dur * 0.1 : 1; p.quota = b.lots.length; if (dur) { p.duree = Math.max(b.duree * 0.6, b.duree * (0.92 - dur * 0.028)); p.titre = b.court || COURT[i] + ", " + SUITE[(tour - 1 + n) % 4]; delete p.nouveau; if (n % 3 === 1) p.nouveau = "Le lieu revient, plus vif, avec moins de temps"; }
    p.objectif = p.quota + " " + b.but; return p;
  }
  const COURT = ["Réserve", "Quai", "Chambre froide", "Monte-charge", "Sous-sol", "Verrerie", "Centre de tri", "Transstockeur", "Toit", "Laverie"];

  // Position d'une plate-forme mobile à l'instant t : va-et-vient entre ses arrêts, avec une pause à chacun. Rend x, y, l'arrêt tenu (ou -1) et le temps qu'il reste à quai.
  function plate(q, t, k) {
    const A = q.arrets, m = A.length; if (!q.cyc || q.cycK !== k) { q.cycK = k; q.seg = []; let T = 0; for (let i = 0; i < 2 * (m - 1); i++) { const a = i < m ? i : 2 * (m - 1) - i, i2 = i + 1, b = i2 < m ? i2 : 2 * (m - 1) - i2, d = Math.hypot(A[b][0] - A[a][0], A[b][1] - A[a][1]) / (q.v * k); q.seg.push([T, a, b, d]); T += q.pause + d; } q.cyc = T; }
    let u = (t + (q.dep || 0) * q.cyc) % q.cyc, s = q.seg[0]; for (const z of q.seg) if (z[0] <= u) s = z; u -= s[0];
    if (u < q.pause) return { x: A[s[1]][0], y: A[s[1]][1], a: s[1], reste: q.pause - u, vers: s[2] };
    const f = Math.min(1, (u - q.pause) / s[3]); return { x: mel(A[s[1]][0], A[s[2]][0], f), y: mel(A[s[1]][1], A[s[2]][1], f), a: -1, reste: 0, vers: s[2] };
  }
  const vapeur = (z, t) => { const u = ((t + z[2]) % 4.4 + 4.4) % 4.4; return u < 2.7 ? 0 : u < 3.4 ? 1 : 2; };                 // 0 : rien, 1 : ça siffle, 2 : jet
  const drone = (d, t, k) => { const T = d[4] / k, u = (t % (2 * T)) / T, v = u < 1 ? u : 2 - u; return { x: mel(d[0], d[2], v), y: mel(d[1], d[3], v), d: (u < 1 ? 1 : -1) * Math.sign(d[2] - d[0] || 1) }; };
  const vent = (s, t) => { if (!s.p.vent) return { f: 0, a: 0 }; const u = t % 13, d = u < 6.5 ? 1 : -1, w = u % 6.5; return { d, a: w < 3 ? 0 : w < 4 ? 1 : 2, f: w < 4 ? 0 : d * Math.min(1, (w - 4) * 3, (6.5 - w) * 3) }; };
  const maree = (s, t) => { const m = s.p.maree; if (!m) return 1e9; const u = (t % m.T) / m.T, q = u < 0.42 ? 0 : u < 0.62 ? doux((u - 0.42) / 0.2) : u < 0.78 ? 1 : 1 - doux((u - 0.78) / 0.22); return mel(m.bas, m.haut, q); };
  const vTapis = (s, q) => q[3] === "tapis" ? q[4] * (s.p.inverse && Math.floor(s.t / s.p.inverse) % 2 ? -1 : 1) : 0;

  function creer(p, graine, reserve) {
    const s = { p, t: 0, acc: 0, h: mulberry(graine || 1), cmd: { gx: 0, gy: 0 }, saute: 0, sursis: 0, casques: (p.n < 3 ? 4 : 3) + (reserve ? 1 : 0), casquesMax: (p.n < 3 ? 4 : 3) + (reserve ? 1 : 0), etourdi: 0, abri: 0,
      j: { x: p.depart[0], y: p.depart[1], vx: 0, vy: 0, etat: "air", sol: null, pf: null, ech: null, vu: 1, pas: 0, haut: p.depart[1] },
      lots: p.lots.map((l, i) => ({ i, x: l[0], y: l[1], c: l[2] || "", etat: 0, t: 0, chaud: 0, depuis: 0 })), or: null, orT: p.duree * (p.n ? 0.16 : 0.12), mains: [],
      ech: p.ech.map(() => ({ use: 0, hs: 0 })), sols: p.sols.map(() => ({ use: 0, hs: 0 })), plates: (p.plates || []).map(q => plate(q, 0, p.k)), bobines: [], glaces: [], prochB: 2.4, prochG: 2.5, alerte: null,
      patron: null, faits: 0, groupes: 0, triples: 0, or1: 0, chocs: 0, grpPts: 0, orPts: 0, fini: false, reussi: false, panne: "", evts: [], reste: p.duree };
    if (p.patron) { s.patron = { x: 180, y: 440, etat: "suit", t: 2, coups: 0 }; s.ordre = s.lots.map(l => l.i); for (let i = s.ordre.length - 1; i > 0; i--) { const k = Math.floor(s.h() * (i + 1)); [s.ordre[i], s.ordre[k]] = [s.ordre[k], s.ordre[i]]; } s.actif = s.ordre[0]; s.actifT = 0; }
    return s;
  }
  const dit = (s, k, o) => s.evts.push(Object.assign({ k }, o));
  // Le lot repart à sa place (choc, casse, lot réchauffé).
  const rendre = (s, l, pourquoi) => { l.etat = 0; l.chaud = 0; dit(s, pourquoi, { x: s.j.x, y: s.j.y - 40 }); };
  function choc(s, cause) {
    if (s.abri > 0 || s.fini) return; const j = s.j; s.casques--; s.chocs++; s.etourdi = REG.etourdi; s.abri = REG.abri; dit(s, "choc", { x: j.x, y: j.y - 18, cause });
    s.mains.forEach(l => { l.etat = 0; l.chaud = 0; if (l === s.or) s.or = null; }); s.mains = [];
    if (j.etat === "ech") { j.etat = "air"; j.vy = 0; } else if (j.etat === "sol") { j.etat = "air"; j.sol = j.pf = null; j.vy = -120; } j.haut = j.y;
    if (s.casques <= 0) { s.fini = true; s.panne = "plus de casque"; }
  }
  const tient = (s, i, x, m) => { const q = s.p.sols[i]; return s.sols[i].hs <= 0 && x > q[0] - m && x < q[1] + m; };
  function poser(s, y, i, k) { const j = s.j; j.y = y; j.vy = 0; j.etat = "sol"; j.sol = i; j.pf = k; if (s.p.fragile && y - j.haut > REG.chuteF) { const b = s.mains.filter(l => l !== s.or); if (b.length) { b.forEach(l => rendre(s, l, "casse")); s.mains = s.mains.filter(l => l === s.or); } } j.haut = y; dit(s, "pose", { x: j.x, y }); }
  function livrer(s, tr) {
    const L = s.mains.filter(l => l === s.or || !tr[2] || l.c === tr[2]); if (!L.length) return; const p = s.p, nb = L.filter(l => l !== s.or).length; s.mains = s.mains.filter(l => !L.includes(l));
    for (const l of L) if (l === s.or) { s.or = null; s.or1++; s.orPts = 300; dit(s, "or", { x: tr[0], y: tr[1] }); } else { l.etat = 2; s.faits++; }
    if (L.length > 1) { s.groupes++; if (L.length > 2) s.triples++; }
    if (nb > 1) { const extra = p.quota - Math.ceil(p.quota / 3); s.grpPts = Math.min(600, s.grpPts + 600 / extra * (nb > 2 ? 2 : 0.6)); }
    dit(s, "livre", { x: tr[0], y: tr[1], nb: L.length, c: tr[2] || "" });
  }
  function unPas(s) {
    const p = s.p, dt = PAS, j = s.j, k = p.k; if (s.fini) return; s.t += dt; s.reste = p.duree - s.t;
    if (s.reste <= 0) { s.reste = 0; s.fini = true; s.panne = "temps écoulé"; return; }
    s.saute = Math.max(0, s.saute - dt); s.sursis = Math.max(0, s.sursis - dt); s.abri = Math.max(0, s.abri - dt); s.etourdi = Math.max(0, s.etourdi - dt);
    for (let i = 0; i < s.ech.length; i++) { const e = s.ech[i]; if (e.hs > 0) e.hs -= dt; else if (e.use > 0) { e.use += dt; if (e.use > REG.casseE) { e.use = 0; e.hs = REG.repareE; dit(s, "echelle", { x: p.ech[i][0], y: (p.ech[i][1] + p.ech[i][2]) / 2, i }); if (j.etat === "ech" && j.ech === i) { j.etat = "air"; j.vy = 0; j.haut = j.y; } } } }
    for (let i = 0; i < s.sols.length; i++) { const e = s.sols[i]; if (e.hs > 0) e.hs -= dt; else if (e.use > 0) { e.use += dt; if (e.use > REG.casseP) { e.use = 0; e.hs = REG.repareP; dit(s, "cede", { x: (p.sols[i][0] + p.sols[i][1]) / 2, y: p.sols[i][2], i }); } } }
    const av = s.plates; s.plates = (p.plates || []).map(q => plate(q, s.t, k));
    const libre = s.etourdi <= 0, gx = libre ? s.cmd.gx : 0, gy = libre ? s.cmd.gy : 0, w = vent(s, s.t), vm = REG.marche * (1 - REG.charge * s.mains.length);
    const solG = j.etat === "sol" && j.sol !== null ? p.sols[j.sol] : null, gl = solG && solG[3] === "glace" || j.etat === "air" && j.glisse;
    j.vx += borne(gx * vm - j.vx, -(gl ? 300 : 1500) * dt, (gl ? 300 : 1500) * dt); if (gx) { j.vu = gx; j.pas += dt; }
    const porter = () => { let v = j.vx + w.f * (j.etat === "air" ? 34 : 20); if (solG) v += vTapis(s, solG); j.x = borne(j.x + v * dt, 13, W - 13); };
    if (j.etat === "sol") {
      // Les échelles : pousser vers le haut (ou vers le bas, d'en haut) à moins de quinze points de leur pied.
      let ie = -1, de = 1e9; j.palier = Math.max(0, (j.palier || 0) - dt); if (gy && !j.palier) p.ech.forEach((e, i) => { const d = Math.abs(e[0] - j.x); if (s.ech[i].hs <= 0 && d < de && d <= REG.prise && Math.abs((gy < 0 ? e[1] : e[2]) - j.y) < 3) { de = d; ie = i; } });
      if (ie >= 0) { j.etat = "ech"; j.ech = ie; j.x = p.ech[ie][0]; j.vx = 0; j.sol = j.pf = null; if (p.ech[ie][3] && !s.ech[ie].use) s.ech[ie].use = dt; dit(s, "prise", {}); }
      else {
        if (j.pf !== null) { const q = s.plates[j.pf], o = av[j.pf]; j.x += q.x - o.x; j.y = q.y; } porter(); j.haut = j.y; j.glisse = gl;
        // Ce qui porte : la tablette, sa voisine, ou une plate-forme mobile à portée de pas.
        let tenu = false; const m = 5;
        if (j.pf !== null) { const q = s.plates[j.pf]; tenu = j.x > q.x - 3 && j.x < q.x + p.plates[j.pf].l + 3; if (tenu && gx && s.plates[j.pf].a >= 0) for (let i = 0; i < p.sols.length; i++) if (Math.abs(p.sols[i][2] - j.y) < 1 && tient(s, i, j.x, 0)) { j.sol = i; j.pf = null; break; } }
        else tenu = tient(s, j.sol, j.x, m - 1);
        if (!tenu) for (let i = 0; i < p.sols.length; i++) if (Math.abs(p.sols[i][2] - j.y) <= 12 && tient(s, i, j.x, 0)) { tenu = true; j.sol = i; j.pf = null; j.y = p.sols[i][2]; break; }
        if (j.pf === null || !tenu) for (let i = 0; i < s.plates.length; i++) { const q = s.plates[i], d = q.y - j.y; if (j.x > q.x && j.x < q.x + p.plates[i].l && (tenu ? d < 0.5 && d > -4 : Math.abs(d) <= 12)) { tenu = true; j.pf = i; j.sol = null; j.y = q.y; break; } }
        if (tenu && j.sol !== null && p.sols[j.sol][3] === "cede" && !s.sols[j.sol].use) s.sols[j.sol].use = dt;
        if (!tenu) { j.etat = "air"; j.vy = 0; j.sol = j.pf = null; s.sursis = REG.sursis; }
      }
    } else if (j.etat === "ech") {
      const e = p.ech[j.ech]; j.y += gy * REG.grimpe * dt; if (gy) j.pas += dt; j.haut = j.y;
      if (gx && !gy) { if (j.y - e[2] < 9) j.y = e[2]; else if (e[1] - j.y < 9) j.y = e[1]; }
      const f = j.y <= e[2] ? e[2] : j.y >= e[1] ? e[1] : null;
      if (f !== null) { const i = p.sols.findIndex((q, i) => Math.abs(q[2] - f) < 2 && tient(s, i, e[0], 4)); if (i >= 0) { j.y = f; j.etat = "sol"; j.sol = i; j.pf = null; j.ech = null; j.palier = 0.16; } else { j.y = f; } }
      else if (s.saute > 0) { s.saute = 0; j.etat = "air"; j.ech = null; j.vy = -REG.saut * 0.7; dit(s, "saut", { x: j.x, y: j.y }); }
    }
    if (s.saute > 0 && libre && (j.etat === "sol" || j.etat === "air" && s.sursis > 0)) { s.saute = s.sursis = 0; j.etat = "air"; j.sol = j.pf = null; j.vy = -REG.saut; dit(s, "saut", { x: j.x, y: j.y }); }
    if (j.etat === "air") {
      porter(); const y0 = j.y; j.vy = Math.min(420, j.vy + REG.g * dt); j.y += j.vy * dt; j.haut = Math.min(j.haut, j.y);
      if (j.vy > 0) {
        for (let i = 0; i < p.sols.length; i++) { const y = p.sols[i][2]; if (y0 <= y + 0.01 && j.y >= y && tient(s, i, j.x, 4)) { poser(s, y, i, null); break; } }
        if (j.etat === "air") for (let i = 0; i < s.plates.length; i++) { const q = s.plates[i]; if (y0 <= av[i].y + 1 && j.y >= q.y && j.x > q.x - 4 && j.x < q.x + p.plates[i].l + 4) { poser(s, q.y, null, i); break; } }
        // En tombant devant une échelle, pousser vers le haut la rattrape.
        if (j.etat === "air" && gy < 0) p.ech.forEach((e, i) => { if (j.etat === "air" && s.ech[i].hs <= 0 && Math.abs(e[0] - j.x) < 9 && j.y > e[2] + 6 && j.y < e[1]) { j.etat = "ech"; j.ech = i; j.x = e[0]; j.vx = 0; j.haut = j.y; if (e[3] && !s.ech[i].use) s.ech[i].use = dt; } });
      }
      if (j.y > p.H + 60) { j.x = p.depart[0]; j.y = p.depart[1] - 4; j.vy = 0; }                                                 // jamais vu : une sortie du plan ramène au départ
    }
    // Le ramassage et la livraison, sans bouton.
    if (libre) {
      if (s.patron) { const l = s.lots[s.actif]; s.actifT += dt; if (l && l.etat === 0 && Math.abs(l.x - j.x) < 13 && Math.abs(l.y - j.y) < 8) { l.etat = 2; s.faits++; const q = borne(1.4 - s.actifT / 14, 0, 1); s.grpPts += 600 / p.quota * q; s.patron.etat = "sonne"; s.patron.t = 1.6; s.patron.coups++; if (q > 0.6) s.groupes++; s.actif = s.ordre[s.faits]; s.actifT = 0; dit(s, "arret", { x: l.x, y: l.y, q }); } }
      else for (const l of s.lots) if (l.etat === 0 && s.mains.length < REG.porte && Math.abs(l.x - j.x) < 14 && l.y - j.y < 26 && l.y - j.y > -8) { l.etat = 1; l.chaud = 0; s.mains.push(l); dit(s, "prend", { x: l.x, y: l.y, nb: s.mains.length }); }
      const o = s.or; if (o && o.etat === 0 && s.mains.length < REG.porte && Math.abs(o.x - j.x) < 14 && Math.abs(o.y - 4 - j.y) < 24) { o.etat = 1; s.mains.push(o); dit(s, "prendor", { x: o.x, y: o.y }); }
      if (s.mains.length) for (const tr of p.trappes) if (Math.abs(tr[0] - j.x) < 16 && Math.abs(tr[1] - j.y) < 8) livrer(s, tr);
      if (s.mains.length === REG.porte && !s.plein) { s.plein = 1; dit(s, "plein", {}); } if (s.mains.length < REG.porte) s.plein = 0;
    }
    if (p.froid) for (const l of s.mains.slice()) if (l !== s.or) { l.chaud += dt / REG.froid; if (l.chaud >= 1) { s.mains = s.mains.filter(x => x !== l); rendre(s, l, "tiede"); } }
    if (s.orT > 0) { s.orT -= dt; if (s.orT <= 0) { const q = p.ors[Math.floor(s.h() * p.ors.length)]; s.or = { x: q[0], y: q[1], etat: 0, t: 26, c: "or" }; dit(s, "oree", { x: q[0], y: q[1] }); } }
    if (s.or && s.or.etat === 0) { s.or.t -= dt; if (s.or.t <= 0) s.or = null; }
    if (s.faits >= p.quota) { s.fini = s.reussi = true; return; }
    dangers(s, dt);
  }
  function dangers(s, dt) {
    const p = s.p, j = s.j, k = p.k, tape = (x, y, l, h) => Math.abs(x - j.x) < l + 6 && y > j.y - 27 - h && y < j.y - 1 + h;
    if (p.bobines) {
      const B0 = p.bobines; s.prochB -= dt;
      if (s.prochB < 1.1 && !s.alerte) { const L = B0.src; s.alerte = L[Math.floor(s.h() * L.length)]; dit(s, "alerte", { x: s.alerte[0], y: s.alerte[1] }); }
      if (s.prochB <= 0) { const q = s.alerte; s.alerte = null; s.bobines.push({ x: q[0] ? W + 6 : -6, y: q[1] - 9, sol: q[1], d: q[2], v: B0.v * k * (0.9 + 0.25 * s.h()), vy: 0, air: false, tour: 0, film: s.h() < 0.35, t: 0 }); s.prochB = B0.cad / k * (0.8 + 0.4 * s.h()); }
      for (const b of s.bobines) {
        b.t += dt; let v = b.d * b.v; const i = b.air ? -1 : p.sols.findIndex((q, i) => q[2] === b.sol && tient(s, i, b.x, 4) || q[2] === b.sol && (b.x < 13 || b.x > W - 13)); if (!b.air) { if (i < 0) { b.air = true; b.vy = 0; } else v += vTapis(s, p.sols[i]) * 0.5; }
        b.x += v * dt; b.tour += v * dt / 9;
        if (b.air) { const y0 = b.y; b.vy += 800 * dt; b.y += b.vy * dt; p.sols.forEach((q, i) => { if (b.air && y0 <= q[2] - 9 && b.y >= q[2] - 9 && tient(s, i, b.x, 0)) { b.air = false; b.sol = q[2]; b.y = q[2] - 9; b.vy = 0; if (s.h() < 0.4) b.d = -b.d; } }); }
        if (tape(b.x, b.y, 7, 7)) choc(s, b.film ? "film" : "bobine");
      }
      s.bobines = s.bobines.filter(b => b.x > -16 && b.x < W + 16 && b.t < 16 && b.y < p.H + 30 && b.y < maree(s, s.t) + 6);
    }
    if (p.chariots) for (const c of p.chariots) { const q = drone([c[0], c[2], c[1], c[2], (c[1] - c[0]) / c[3]], s.t, k); if (tape(q.x, c[2] - 7, 12, 6)) choc(s, "chariot"); }
    if (p.drones) for (const d of p.drones) { const q = drone(d, s.t, k); if (tape(q.x, q.y + 4, 8, 4)) choc(s, "drone"); }
    if (p.vapeurs) for (const z of p.vapeurs) if (vapeur(z, s.t * Math.sqrt(k)) === 2 && Math.abs(z[0] - j.x) < 12 && j.y <= z[1] + 2 && j.y > z[1] - 44) choc(s, "vapeur");
    if (p.glacons) {
      s.prochG -= dt; if (s.prochG <= 0) { const L = p.glacons.filter(g => !s.glaces.some(q => q.g === g)), pr = L.filter(g => Math.abs(g[0] - j.x) < 90 && Math.abs(g[2] - j.y) < 90), Z = pr.length && s.h() < 0.6 ? pr : L; if (Z.length) { const g = Z[Math.floor(s.h() * Z.length)]; s.glaces.push({ g, x: g[0], y: g[1], vy: 0, t: 0.95 }); } s.prochG = p.cadG / k * (0.7 + 0.6 * s.h()); }
      for (const q of s.glaces) { if (q.t > 0) { q.t -= dt; continue; } q.vy = Math.min(380, q.vy + 620 * dt); q.y += q.vy * dt; if (q.y > q.g[2] - 4) { q.fin = 1; dit(s, "glace", { x: q.x, y: q.g[2] }); } else if (tape(q.x, q.y, 4, 6)) { q.fin = 1; dit(s, "glace", { x: q.x, y: q.y }); choc(s, "glace"); } }
      s.glaces = s.glaces.filter(q => !q.fin);
    }
    if (p.maree) { const y = maree(s, s.t); if (j.y > y + 12) { const av = s.abri; choc(s, "mousse"); if (!s.fini) { // la mousse rend toujours le préparateur au sec
      const haut = p.sols.filter((q, i) => q[2] < p.maree.haut - 4 && q[0] < j.x + 4 && q[1] > j.x - 4).sort((a, b) => b[2] - a[2])[0]; if (haut) { j.y = haut[2] - 2; j.vy = 0; j.etat = "air"; j.haut = j.y; if (!(av > 0)) dit(s, "repeche", { x: j.x, y: j.y }); } } } }
    const b = s.patron; if (b) {
      const f = (1 + b.coups * 0.09) * k, jy = j.etat === "sol" ? j.y : null; b.t -= dt;
      if (b.etat === "suit") { b.x += borne(j.x - b.x, -100 * f * dt, 100 * f * dt); if (b.t < -2.4) { b.vise = 440 - 76 * Math.floor(s.h() * 5); b.t = 1.1; } else if (jy !== null && b.t < 0.9) b.vise = jy; const c = b.vise || 440; b.y += borne(c - b.y, -170 * f * dt, 170 * f * dt); if (b.t <= 0 && Math.abs(b.y - c) < 1 && Math.abs(b.x - j.x) < 60 && jy === c) { b.etat = "vise"; b.t = 0.72 / Math.sqrt(f); dit(s, "vise", { x: b.x, y: b.y }); } }
      else if (b.etat === "vise") { if (b.t <= 0) { b.etat = "frappe"; b.t = 0.34; dit(s, "frappe", { x: b.x, y: b.y }); } }
      else if (b.etat === "frappe") { if (Math.abs(j.x - b.x) < 78 && j.y > b.y - 19 && j.y < b.y + 24) choc(s, "fourche"); if (b.t <= 0) { b.etat = "suit"; b.t = 0.6 / f; } }
      else if (b.t <= 0) { b.etat = "suit"; b.t = 0.9; }
    }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score : 1 000 points (fois le coefficient du niveau) pour la tournée tout juste bouclée ; puis 600 de livraisons groupées (ou de réflexe face au patron),
  // 300 de lot d'or, 800 de temps gagné (tb : temps qui donne tout, temps qui ne donne plus rien), 300 pour une tournée sans choc (150 avec un seul).
  const coef = n => 1 + n / 2;
  function parts(s) { const p = s.p; return { base: 1000 * s.faits / p.quota, groupe: s.grpPts, or: s.orPts, temps: s.reussi ? 800 * Math.pow(borne((p.tb[1] - s.t) / (p.tb[1] - p.tb[0]), 0, 1), 1.2) : 0, propre: s.reussi ? s.chocs ? s.chocs === 1 ? 150 : 0 : 300 : 0 }; }
  const score = s => { const q = parts(s), v = (q.base + q.groupe + q.or + q.temps + q.propre) * coef(s.p.n); return Math.min(3000 * coef(s.p.n), (s.reussi ? Math.ceil : Math.floor)(v / 10 - 1e-6 * (s.reussi ? 1 : -1)) * 10); };
  const coeur = { REG, PLANS, plan, creer, unPas, pas, score, parts, plate, vapeur, drone, vent, maree, vTapis, tient, PAS, W, VH, coef };
  /* ================= Le dessin : outils ================= */
  const LOGO = typeof Image === "undefined" ? {} : new Image(); if (typeof document !== "undefined") LOGO.src = (() => { const s = document.currentScript && document.currentScript.src; return s ? new URL("../../img/menu-pharmacogames.webp", s).href : "img/menu-pharmacogames.webp"; })();
  const logoOk = () => !!(LOGO.complete && LOGO.naturalWidth);
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const teinte = (c, f) => "rgb(" + rgb(c).map(v => Math.round(borne(f > 0 ? v + (255 - v) * f : v * (1 + f), 0, 255))).join(",") + ")", voile = (c, a) => "rgba(" + rgb(c).join(",") + "," + a + ")";
  const quad = (g, c, ...q) => { g.fillStyle = c; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.fill(); };
  const rect = (g, c, x, y, w, h, r) => { g.fillStyle = c; if (r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
  const lin = (g, x0, y0, x1, y1, ...L) => { const d = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => Array.isArray(c) ? d.addColorStop(c[0], c[1]) : d.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return d; };
  const lueur = (g, x, y, r, c, a) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, voile(c, a)); d.addColorStop(0.45, voile(c, a * 0.36)); d.addColorStop(1, voile(c, 0)); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const cercle = (g, c, x, y, r, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 6.3); g.fill(); };
  const ligne = (g, c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); };
  const FUITE = 0.115;                                                            // profondeur d'un rayon : le fond d'une tablette rapetisse d'autant
  // Projection d'un point du monde : z va de 0 (nez de la tablette) à 1 (fond du rayon). L'œil est au milieu de la vue.
  const proj = hy => (x, y, z) => { const f = 1 / (1 + FUITE * z), d = borne(hy - y, -200, 200); return [180 + (x - 180) * f, y + d * (1 - f), f]; };
  // Une caisse en volume : façade, flanc tourné vers l'axe, dessus ou dessous selon la hauteur de l'œil.
  function boite(g, Q, x, y, w, h, z0, z1, c, o) {
    o = o || {}; const a = Q(x, y, z0), b = Q(x + w, y - h, z0), a2 = Q(x, y, z1), b2 = Q(x + w, y - h, z1);
    if (x + w / 2 > 180) { if (a2[0] < a[0]) quad(g, teinte(c, -0.34), a[0], a[1], a2[0], a2[1], a2[0], b2[1], a[0], b[1]); } else quad(g, teinte(c, -0.34), b[0], a[1], b2[0], a2[1], b2[0], b2[1], b[0], b[1]);
    if (b2[1] < b[1]) quad(g, teinte(c, o.dessus === undefined ? 0.36 : o.dessus), a[0], b[1], b[0], b[1], b2[0], b2[1], a2[0], b2[1]);
    g.fillStyle = lin(g, 0, b[1], 0, a[1], teinte(c, 0.1), teinte(c, -0.14)); g.fillRect(a[0], b[1], b[0] - a[0], a[1] - b[1]); rect(g, "rgba(255,255,255,.3)", a[0], b[1], b[0] - a[0], 0.8);
    return [a[0], b[1], b[0] - a[0], a[1] - b[1], a[2]];
  }

  /* ----- Les lieux ----- */
  // tab : façade, dessus et liseré des tablettes ; pot : montants ; atm : teinte posée sur tout le premier plan, du haut vers le bas ; contre : lumière qui borde le préparateur.
  const LIEUX = {
    reserve: { tab: ["#B98350", "#E0B57E", "#FFE3B4"], pot: ["#3E3A74", "#8D88C4"], stock: ["carton", "bac", "flacons", "boites", "carton"], atm: ["rgba(255,196,110,.2)", "rgba(60,20,90,.22)"], contre: "#FFD890", nez: "#5B3A5E", ciel: "#F7C98B" },
    quai: { tab: ["#D9A326", "#5A5470", "#FFE08A"], pot: ["#6B4A12", "#F2C445"], stock: ["carton", "palette", "carton", "bidon"], atm: ["rgba(255,120,50,.3)", "rgba(60,10,80,.36)"], contre: "#FFB060", nez: "#3B2A48", ciel: "#F08A4A" },
    froid: { tab: ["#A9C3D6", "#E9F5FC", "#FFFFFF"], pot: ["#5F86A4", "#E6F3FA"], stock: ["glaciere", "flacons", "poches", "glaciere"], atm: ["rgba(150,215,255,.18)", "rgba(20,60,130,.26)"], contre: "#DFF6FF", nez: "#3A6284", ciel: "#A8D8EE" },
    cage: { tab: ["#A0482E", "#7B6A72", "#F0A070"], pot: ["#4A1F1C", "#B5583A"], stock: ["carton", "bidon", "palette"], atm: ["rgba(255,180,90,.14)", "rgba(20,8,40,.4)"], contre: "#FFC27A", nez: "#2C1A24", ciel: "#5A2E2A" },
    nuit: { tab: ["#5D6A8C", "#8592B4", "#B9C8F0"], pot: ["#262F52", "#6A7BB0"], stock: ["carton", "bidon", "bac", "palette"], atm: ["rgba(80,110,220,.24)", "rgba(6,6,40,.5)"], contre: "#A9C2FF", nez: "#141A38", ciel: "#101838" },
    verre: { tab: ["#6FB9B4", "#C9F3EC", "#F4FFFC"], pot: ["#7A5A1C", "#E8C66C"], stock: ["verre", "verre", "flacons", "verre"], atm: ["rgba(160,255,230,.14)", "rgba(40,20,100,.3)"], contre: "#D8FFF4", nez: "#23505A", ciel: "#3C8D90", clair: 1 },
    tri: { tab: ["#2F7D5D", "#4B5567", "#A8F0CC"], pot: ["#1D4A3A", "#58C896"], stock: ["bac", "carton", "bac", "boites"], atm: ["rgba(220,255,220,.12)", "rgba(20,30,70,.34)"], contre: "#E6FFE8", nez: "#1E3340", ciel: "#7FA8A8" },
    robot: { tab: ["#2E3B86", "#5162B8", "#6FE9FF"], pot: ["#141B50", "#4C62D0"], stock: ["bac", "carton", "bac", "bac"], atm: ["rgba(120,80,255,.2)", "rgba(6,4,50,.42)"], contre: "#8FF0FF", nez: "#10143E", ciel: "#0E1140", neon: "#5FE6FF" },
    toit: { tab: ["#6D7A99", "#F4F8FF", "#FFFFFF"], pot: ["#333E60", "#8E9CC2"], stock: [], atm: ["rgba(120,140,230,.16)", "rgba(10,10,60,.4)"], contre: "#CFE0FF", nez: "#2A3456", ciel: "#131A45", neige: 1 },
    mousse: { tab: ["#2C8FA6", "#8FE3EA", "#E8FFFF"], pot: ["#125064", "#62CBD8"], stock: ["bidon", "bac", "linge", "bidon"], atm: ["rgba(200,255,250,.16)", "rgba(10,40,100,.32)"], contre: "#E4FFFC", nez: "#0F4658", ciel: "#7CC9CF" },
  };
  const BOIS = ["#C9965C", "#B9854C", "#D6A873", "#A8763F"], VIFS = [O, G, "#7F6FD0", Y, "#C95F9B", "#4F9BD0"];
  // Le stock, au fond des rayons : jamais confondu avec les lots à prendre, plus clairs, au logo, posés devant.
  function stock(g, Q, k, x, y, w, h, rnd, L) {
    const z0 = 0.5, z1 = 1, F = i => VIFS[Math.floor(rnd() * 97 + i) % 6];
    if (k === "carton") { const n = w > 34 ? 2 : 1, l = w / n; for (let i = 0; i < n; i++) { const c = BOIS[Math.floor(rnd() * 4)], H = h * (0.62 + rnd() * 0.38), b = boite(g, Q, x + i * l + 1, y, l - 2, H, z0, z1, c); rect(g, "rgba(90,50,20,.32)", b[0] + b[2] / 2 - 1.5, b[1], 3, b[3]); rect(g, "rgba(255,250,240,.8)", b[0] + 2, b[1] + b[3] * 0.35, b[2] * 0.34, 5.5, 0.6); rect(g, "rgba(40,20,60,.5)", b[0] + 3, b[1] + b[3] * 0.35 + 1.6, b[2] * 0.24, 0.8); rect(g, "rgba(40,20,60,.5)", b[0] + 3, b[1] + b[3] * 0.35 + 3.2, b[2] * 0.16, 0.8); if (H < h * 0.7 && rnd() < 0.6) boite(g, Q, x + i * l + 3, y - H, l - 8, h - H, z0 + 0.1, z1, BOIS[i]); } }
    else if (k === "palette") { boite(g, Q, x - 2, y, w + 4, 5, z0 - 0.1, z1, "#9A7446"); for (let i = 0; i < 3; i++) { const p = Q(x + 3 + i * (w - 10) / 2, y, z0 - 0.1); rect(g, "rgba(30,10,30,.6)", p[0], p[1] - 3.6, 6, 3); } const c = "#C9A06A", b = boite(g, Q, x, y - 5, w, h - 5, z0, z1, c); for (let i = 1; i < 3; i++) rect(g, "rgba(70,40,20,.35)", b[0], b[1] + b[3] * i / 3, b[2], 1); rect(g, "rgba(70,40,20,.35)", b[0] + b[2] / 2, b[1], 1, b[3]); g.fillStyle = "rgba(220,240,255,.16)"; g.fillRect(b[0], b[1], b[2], b[3]); ligne(g, "rgba(255,255,255,.45)", 1, b[0] + b[2] * 0.2, b[1] + 2, b[0] + b[2] * 0.06, b[1] + b[3] - 2); }
    else if (k === "bac") { const c = [B, "#6F8FE0", "#E8A24E", "#6DC29A"][Math.floor(rnd() * 4)], H = h * 0.5, n = rnd() < 0.55 ? 2 : 1; for (let i = 0; i < n; i++) { const b = boite(g, Q, x + 1, y - i * (H + 1), w - 2, H, z0, z1, c, { dessus: -0.5 }); rect(g, teinte(c, 0.4), b[0] - 1, b[1] - 1, b[2] + 2, 2.4, 1); rect(g, "rgba(255,255,255,.85)", b[0] + b[2] / 2 - 6, b[1] + b[3] * 0.4, 12, 5, 0.8); rect(g, "rgba(40,20,60,.45)", b[0] + b[2] / 2 - 4, b[1] + b[3] * 0.4 + 2, 7, 1); } }
    else if (k === "boites") { const m = Math.max(2, Math.floor(h / 8)); for (let i = 0; i < m; i++) { const d = rnd() * 4, c = i % 2 ? "#E6E2F2" : "#F4EEE2", b = boite(g, Q, x + d, y - i * h / m, w - 5, h / m - 0.8, z0, z1, c); rect(g, F(i), b[0], b[1] + 1, 4, b[3] - 1.6); rect(g, "rgba(40,20,60,.35)", b[0] + 7, b[1] + b[3] / 2 - 0.5, b[2] * 0.4, 1); } }
    else if (k === "flacons") { const n = Math.max(2, Math.round(w / 9)); for (let i = 0; i < n; i++) { const p = Q(x + (i + 0.5) * w / n, y, z0 + 0.15), H = h * (0.55 + rnd() * 0.25), r = w / n / 2 - 1, c = F(i); g.fillStyle = lin(g, p[0] - r, 0, p[0] + r, 0, "#8E9CC0", [0.3, "#F6FBFF"], "#9FA8CC"); g.beginPath(); g.roundRect(p[0] - r, p[1] - H, 2 * r, H, [r, r, 1.5, 1.5]); g.fill(); rect(g, voile(c.length === 7 ? c : O, 0.5), p[0] - r + 0.6, p[1] - H * 0.5, 2 * r - 1.2, H * 0.5 - 0.8, 1); rect(g, c, p[0] - r * 0.6, p[1] - H - 3, r * 1.2, 4.4, 1); rect(g, "rgba(255,255,255,.75)", p[0] - r + 1, p[1] - H * 0.68, 1, H * 0.5); } }
    else if (k === "bidon") { const n = Math.max(1, Math.round(w / 22)); for (let i = 0; i < n; i++) { const c = ["#4F7FC8", "#D98A3A", "#5FAE84", "#A7A2BF"][Math.floor(rnd() * 4)], p = Q(x + (i + 0.5) * w / n, y, z0 + 0.1), r = w / n / 2 - 1.5, H = h * (0.75 + rnd() * 0.25); g.fillStyle = lin(g, p[0] - r, 0, p[0] + r, 0, teinte(c, -0.45), [0.35, teinte(c, 0.4)], [0.6, c], teinte(c, -0.5)); g.beginPath(); g.moveTo(p[0] - r, p[1] - H); g.lineTo(p[0] - r, p[1] - 2); g.quadraticCurveTo(p[0], p[1] + 2.4, p[0] + r, p[1] - 2); g.lineTo(p[0] + r, p[1] - H); g.fill(); cercle(g, teinte(c, 0.35), p[0], p[1] - H, r, 2.6); cercle(g, teinte(c, -0.3), p[0], p[1] - H, r * 0.7, 1.6); for (const u of [0.3, 0.68]) rect(g, "rgba(0,0,30,.22)", p[0] - r, p[1] - H * u, 2 * r, 1.4); rect(g, "rgba(255,250,235,.85)", p[0] - r * 0.55, p[1] - H * 0.6, r * 1.1, H * 0.22, 1); } }
    else if (k === "glaciere") { const c = rnd() < 0.5 ? "#5C93C8" : "#DCE9F4", b = boite(g, Q, x + 1, y, w - 2, h * 0.72, z0, z1, c), t = boite(g, Q, x, y - h * 0.72, w, 5, z0 - 0.05, z1, "#F2F8FC"); rect(g, "rgba(255,255,255,.8)", b[0] + b[2] * 0.3, b[1] + 6, b[2] * 0.4, 7, 1); ligne(g, "rgba(255,255,255,.6)", 0.8, b[0] + 2, b[1] + b[3] - 2, b[0] + 7, b[1] + b[3] - 8, b[0] + 10, b[1] + b[3] - 3); rect(g, "rgba(240,250,255,.8)", t[0], t[1] - 1, t[2], 1.6, 1); }
    else if (k === "poches") { const n = Math.max(2, Math.round(w / 11)), a = Q(x, y - h - 6, 0.6), b = Q(x + w, y - h - 6, 0.6); ligne(g, "#8CA6BC", 1.6, a[0], a[1], b[0], b[1]); for (let i = 0; i < n; i++) { const p = Q(x + (i + 0.5) * w / n, y - h - 6, 0.6); ligne(g, "rgba(60,90,120,.6)", 0.8, p[0], p[1], p[0], p[1] + 5); g.fillStyle = lin(g, p[0] - 4, 0, p[0] + 4, 0, "#9CC4DC", "#F4FCFF", "#8FB8D4"); g.beginPath(); g.roundRect(p[0] - 4, p[1] + 5, 8, h * 0.6, 3); g.fill(); rect(g, voile(i % 2 ? Y : "#5FB0E0", 0.55), p[0] - 3.6, p[1] + 5 + h * 0.3, 7.2, h * 0.28, 2.5); ligne(g, "rgba(60,90,120,.5)", 0.8, p[0], p[1] + 5 + h * 0.6, p[0], p[1] + h * 0.8); } }
    else if (k === "verre") {                                                     // ballons, erlenmeyers et colonnes, éclairés par derrière
      const n = Math.max(1, Math.round(w / 19)); for (let i = 0; i < n; i++) { const p = Q(x + (i + 0.5) * w / n, y, z0), r = Math.min(9, w / n / 2 - 1), c = ["#FF8A5C", "#5CE0C8", "#B48CFF", "#FFD65C", "#FF7FB4"][Math.floor(rnd() * 5)], t = Math.floor(rnd() * 3), X = p[0], Yy = p[1]; g.save(); g.lineWidth = 1; g.strokeStyle = "rgba(235,255,252,.8)";
        const forme = () => { g.beginPath(); if (t === 0) { g.arc(X, Yy - r, r, -1.15, 4.3); g.lineTo(X - 2.4, Yy - h * 0.86); g.lineTo(X + 2.4, Yy - h * 0.86); g.closePath(); } else if (t === 1) { g.moveTo(X - r, Yy - 1); g.lineTo(X - 2.6, Yy - h * 0.6); g.lineTo(X - 2.6, Yy - h * 0.82); g.lineTo(X + 2.6, Yy - h * 0.82); g.lineTo(X + 2.6, Yy - h * 0.6); g.lineTo(X + r, Yy - 1); g.closePath(); } else g.roundRect(X - r * 0.55, Yy - h, r * 1.1, h, 2); };
        forme(); g.fillStyle = "rgba(220,255,250,.2)"; g.fill(); g.save(); g.clip(); g.fillStyle = lin(g, 0, Yy - h * 0.42, 0, Yy, voile(c, 0.95), voile(c, 0.6)); g.fillRect(X - r - 1, Yy - h * (0.28 + rnd() * 0.24), 2 * r + 2, h); g.restore(); forme(); g.stroke(); rect(g, "rgba(255,255,255,.75)", X - r * 0.5, Yy - h * 0.34, 1.3, h * 0.22, 0.6); g.globalCompositeOperation = "lighter"; lueur(g, X, Yy - 6, 17, c, 0.24); g.restore(); } }
    else if (k === "linge") { for (let i = 0; i < 4; i++) { const p = Q(x + 2, y - i * h / 4.6, z0), q = Q(x + w - 2, y, z0), c = ["#F2F4FA", "#BFE0EE", "#F2F4FA", "#E8C9DC"][i]; g.fillStyle = lin(g, 0, p[1] - h / 4.6, 0, p[1], teinte(c, 0.2), teinte(c, -0.2)); g.beginPath(); g.roundRect(p[0], p[1] - h / 4.6, q[0] - p[0], h / 4.6 - 0.6, 3); g.fill(); } }
  }

  /* ----- L'arrière-plan de chaque lieu : une vraie pièce, ou un vrai dehors, en perspective ----- */
  // Repère du fond : X et Y comptés depuis l'axe de fuite (180, hv), d de 0 (plan de l'écran) à plus loin. Peint une fois, il glisse un peu moins vite que les rayons.
  function fond(g, lieu, F, r) {
    const L = LIEUX[lieu], hv = F * 0.46, rnd = mulberry(lieu.length * 991 + 5), M = 192, HT = hv + 12, BS = F - hv + 12, R3 = (X, Y, d) => { const s = 1 / (1 + 0.8 * d); return [180 + X * s, hv + Y * s, s]; };
    const plan4 = (c, a, b, e, f) => { const q = [a, b, e, f].map(p => R3(...p)); quad(g, c, q[0][0], q[0][1], q[1][0], q[1][1], q[2][0], q[2][1], q[3][0], q[3][1]); };
    const seg = (c, w, a, b) => { const p = R3(...a), q = R3(...b); ligne(g, c, w, p[0], p[1], q[0], q[1]); };
    const add = f => { g.save(); g.globalCompositeOperation = "lighter"; f(); g.restore(); };
    g.fillStyle = L.ciel; g.fillRect(-14, -14, 390, F + 28);
    // Une pièce : mur du fond, côtés, plafond, sol, carrelage ou lés qui fuient.
    const piece = (D, o) => {
      const c = R3(-M, -HT, D), e = R3(M, BS, D); g.fillStyle = lin(g, 0, c[1], 0, e[1], o.mur[0], o.mur[1]); g.fillRect(c[0], c[1], e[0] - c[0], e[1] - c[1]);
      const cote = s => { const a = R3(s * M, 0, 0)[0], b = R3(s * M, 0, D)[0]; plan4(lin(g, a, 0, b, 0, o.cote[s < 0 ? 0 : 1], o.cote[2]), [s * M, -HT, 0], [s * M, -HT, D], [s * M, BS, D], [s * M, BS, 0]); }; cote(-1); cote(1);
      plan4(lin(g, 0, -12, 0, c[1], o.plaf[0], o.plaf[1]), [-M, -HT, 0], [M, -HT, 0], [M, -HT, D], [-M, -HT, D]); plan4(lin(g, 0, F, 0, e[1], o.sol[0], o.sol[1]), [-M, BS, 0], [M, BS, 0], [M, BS, D], [-M, BS, D]);
      if (o.joint) { const n = o.pas || 6; for (let i = 0; i <= n; i++) { const X = -M + 2 * M * i / n, d = D * i / n; seg(o.joint, 1, [X, BS, 0], [X, BS, D]); seg(o.joint, 1, [-M, BS, d], [M, BS, d]); if (o.carreau) { const Y = -HT + (HT + BS) * i / n; for (const s of [-1, 1]) { seg(o.joint, 0.8, [s * M, Y, 0], [s * M, Y, D]); seg(o.joint, 0.8, [s * M, -HT, d], [s * M, BS, d]); } seg(o.joint, 0.7, [-M, Y, D], [M, Y, D]); seg(o.joint, 0.7, [X, -HT, D], [X, BS, D]); } } }
      for (const s of [-1, 1]) { const x = R3(s * M, 0, D)[0]; g.fillStyle = lin(g, x - 16, 0, x + 16, 0, "rgba(20,5,50,0)", "rgba(20,5,50,.28)", "rgba(20,5,50,0)"); g.fillRect(x - 16, c[1], 32, e[1] - c[1]); } g.fillStyle = lin(g, 0, e[1] - 14, 0, e[1] + 12, "rgba(20,5,50,0)", "rgba(20,5,50,.3)", "rgba(20,5,50,0)"); g.fillRect(c[0], e[1] - 14, e[0] - c[0], 26);
    };
    // Des rayonnages chargés le long d'un côté, qui s'enfoncent vers le fond.
    const allee = (s, D, n, c, o) => { const X = s * (M - 30), et = o.et || 5; for (let i = n - 1; i >= 0; i--) { const d0 = D * i / n, d1 = D * (i + 0.94) / n, noir = 0.1 + 0.5 * (i / n) * (o.nuit || 0.6);
      plan4(teinte(c, o.creux === undefined ? -0.62 : o.creux), [X, -HT * 0.9, d0], [X, -HT * 0.9, d1], [X, BS, d1], [X, BS, d0]);
      for (let k = 0; k < et; k++) { const Y = BS - (BS + HT * 0.9) * k / et, h = (BS + HT * 0.9) / et; let u = d0 + 0.02; while (u < d1 - 0.05) { const l = (d1 - d0) * (0.18 + rnd() * 0.16), H = h * (0.4 + rnd() * 0.4), q = o.objets[Math.floor(rnd() * o.objets.length)]; if (rnd() < 0.84) { plan4(teinte(q, -noir), [X, Y - 2, u], [X, Y - 2, Math.min(d1, u + l * 0.9)], [X, Y - 2 - H, Math.min(d1, u + l * 0.9)], [X, Y - 2 - H, u]); plan4(teinte(q, -noir - 0.25), [X, Y - 2, u], [X + s * 14, Y - 2, u], [X + s * 14, Y - 2 - H, u], [X, Y - 2 - H, u]); } u += l; } plan4(teinte(c, 0.1 - noir * 0.5), [X, Y, d0], [X, Y, d1], [X, Y - 5, d1], [X, Y - 5, d0]); if (o.neon) add(() => seg(voile(o.neon, 0.75), 1.6, [X, Y - 2, d0], [X, Y - 2, d1])); }
      plan4(teinte(c, 0.25 - noir * 0.5), [X, -HT * 0.94, d0], [X, -HT * 0.94, d0 + 0.035], [X, BS, d0 + 0.035], [X, BS, d0]); } };
    if (lieu === "reserve") {
      piece(1.5, { mur: ["#E9C79A", "#B98F86"], cote: ["#8E6A84", "#C99E86", "#D8B08C"], plaf: ["#7E6A8E", "#C9A892"], sol: ["#7A5470", "#D3A27C"], joint: "rgba(90,40,70,.18)" });
      const a = R3(-150, -HT * 0.8, 1.5), b = R3(150, BS * 0.4, 1.5), w = b[0] - a[0], h = b[1] - a[1];                   // la grande verrière, le soleil qui se lève derrière les arbres
      rect(g, "#5B3F62", a[0] - 6, a[1] - 6, w + 12, h + 14, 3); g.save(); g.beginPath(); g.rect(a[0], a[1], w, h); g.clip(); g.fillStyle = lin(g, 0, a[1], 0, b[1], "#8FC2EE", [0.45, "#FBE3B4"], "#FFB56A"); g.fillRect(a[0], a[1], w, h); add(() => { lueur(g, a[0] + w * 0.3, a[1] + h * 0.6, 120, "#FFE08A", 1); lueur(g, a[0] + w * 0.3, a[1] + h * 0.6, 40, "#FFFFFF", 1); }); cercle(g, "#FFF9DC", a[0] + w * 0.3, a[1] + h * 0.6, 11); for (let i = 0; i < 26; i++) { const x = a[0] + i * w / 24 - 4, H = 12 + rnd() * 26; cercle(g, i % 2 ? "#7C7F62" : "#5E6A58", x, b[1] - H * 0.4, 11, H * 0.7); } g.fillStyle = "#4A5648"; g.fillRect(a[0], b[1] - 9, w, 12); g.restore();
      for (let i = 1; i < 5; i++) rect(g, "#5B3F62", a[0] + w * i / 5 - 1.6, a[1], 3.2, h); for (let i = 1; i < 4; i++) rect(g, "#5B3F62", a[0], a[1] + h * i / 4 - 1.2, w, 2.4); rect(g, "#F6DDB4", a[0] - 9, b[1] + 6, w + 18, 5, 1);
      allee(-1, 1.45, 4, "#6A5A92", { objets: ["#D9A66C", "#C48C58", "#E6D8E6", "#7FA8D0", "#E9C98C"] }); allee(1, 1.45, 4, "#7A64A0", { objets: ["#E2B27A", "#C48C58", "#F1E4DC", "#D98F6A", "#8FB0D8"], nuit: 0.4 });
      add(() => { for (let i = 0; i < 5; i++) { const p = R3(-90 + i * 46, BS, 1.4), q = R3(-150 + i * 70, BS, 0.1); quad(g, "rgba(255,206,120,.3)", p[0], p[1], p[0] + 15, p[1], q[0] + 46, q[1], q[0], q[1]); } });
      for (const X of [-80, 80]) { const p = R3(X, -HT, 0.6), q = R3(X, -HT * 0.86, 0.6); ligne(g, "#3E2B4E", 1.6, p[0], p[1], q[0], q[1]); g.fillStyle = "#4F3C68"; g.beginPath(); g.moveTo(q[0] - 7, q[1]); g.lineTo(q[0] + 7, q[1]); g.lineTo(q[0] + 19, q[1] + 11); g.lineTo(q[0] - 19, q[1] + 11); g.fill(); add(() => lueur(g, q[0], q[1] + 12, 46, "#FFE6A8", 0.7)); }
    } else if (lieu === "quai") {
      const ho = F * 0.6; g.fillStyle = lin(g, 0, 0, 0, ho, "#3E2A78", [0.35, "#A8478C"], [0.68, "#F0705A"], [0.9, "#FFB34E"], "#FFE59A"); g.fillRect(-14, -14, 390, ho + 16);
      const sx = 128, sy = ho - 46; add(() => { lueur(g, sx, sy, 210, "#FFC45A", 0.85); lueur(g, sx, sy, 70, "#FFF2B8", 0.9); }); cercle(g, "#FFF8D8", sx, sy, 25);
      for (let i = 0; i < 15; i++) { const y = 20 + rnd() * (ho - 90), x = rnd() * 380 - 20, w = 40 + rnd() * 90; g.fillStyle = lin(g, 0, y - 5, 0, y + 6, "rgba(110,40,120,.42)", y > ho * 0.4 ? "rgba(255,196,110,.75)" : "rgba(240,130,140,.5)"); g.beginPath(); g.ellipse(x, y, w, 3 + rnd() * 5, 0, 0, 6.3); g.fill(); }
      g.fillStyle = "#7A3A66"; g.beginPath(); g.moveTo(-14, ho); for (let i = 0; i <= 20; i++) g.lineTo(-14 + i * 20, ho - 10 - 14 * Math.abs(Math.sin(i * 0.7 + 1)) - rnd() * 4); g.lineTo(390, ho); g.fill(); for (let i = 0; i < 13; i++) { const x = 190 + i * 15, h = 14 + rnd() * 34; rect(g, "#4C2456", x, ho - h, 13, h); for (let k = 0; k < 4; k++) if (rnd() < 0.5) rect(g, "#FFD98A", x + 3 + (k % 2) * 5, ho - h + 5 + (k >> 1) * 8, 2.6, 3.6); }
      g.fillStyle = lin(g, 0, ho, 0, F, "#C06A5A", [0.2, "#7A4468"], "#33234E"); g.fillRect(-14, ho, 390, F - ho + 14); add(() => { for (let i = 0; i < 16; i++) { const u = i / 16, y = ho + 3 + u * u * (F - ho); g.fillStyle = "rgba(255,190,100," + (0.36 * (1 - u)) + ")"; g.fillRect(sx - 14 - u * 34 + rnd() * 10, y, 28 + u * 70 - rnd() * 14, 1.6 + u * 3); } });
      for (let i = -3; i < 5; i++) { const p = [180 + i * 26, ho + 14], q = [180 + i * 150, F + 14]; quad(g, "rgba(255,240,200,.42)", p[0], p[1], p[0] + 1.6, p[1], q[0] + 9, q[1], q[0], q[1]); }
      const cam = (x, y, k, c) => { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "rgba(20,5,40,.45)"; g.beginPath(); g.ellipse(58, 2, 78, 7, 0, 0, 6.3); g.fill(); quad(g, teinte(c, -0.45), 100, -8, 118, -12, 118, -74, 100, -78); g.fillStyle = lin(g, 0, -78, 0, -6, teinte(c, 0.5), teinte(c, -0.12)); g.fillRect(0, -78, 100, 70); for (let i = 1; i < 8; i++) rect(g, "rgba(40,10,60,.14)", i * 12.5, -78, 1, 70); rect(g, "#5D3560", 0, -10, 118, 5); g.fillStyle = lin(g, -34, 0, 0, 0, "#FFF0D0", "#C9847A"); g.beginPath(); g.moveTo(-4, -8); g.lineTo(-36, -8); g.lineTo(-36, -34); g.lineTo(-27, -56); g.lineTo(-4, -56); g.fill(); quad(g, "#5E3B70", -32, -34, -25, -52, -9, -52, -9, -34); quad(g, "rgba(255,210,150,.6)", -30, -36, -24, -51, -19, -51, -25, -36); for (const w of [-22, 22, 84]) { cercle(g, "#1C0F2E", w, -5, 10); cercle(g, "#8E7A98", w, -5, 4.6); } add(() => lueur(g, -36, -16, 16, "#FFE8A0", 0.8)); if (logoOk()) { cercle(g, "#FFFBF2", 50, -44, 23); g.drawImage(LOGO, 28, -66, 44, 44); } g.restore(); };
      cam(228, ho + 44, 0.72, "#E9D8E4"); cam(62, ho + 92, 1.02, "#F2E9F4");
      g.fillStyle = lin(g, 0, -14, 0, 70, "#1D1030", "#432352"); g.fillRect(-14, -14, 390, 46); for (let i = 0; i < 16; i++) quad(g, i % 2 ? "#D8B23C" : "#2A1638", -14 + i * 26, 32, 12 + i * 26, 32, 4 + i * 26, 42, -22 + i * 26, 42); for (const s of [-1, 1]) { const x = 180 + s * 187; g.fillStyle = lin(g, x - 16, 0, x + 16, 0, "#2A1840", s < 0 ? "#B25E58" : "#3B2350", "#1A0E2C"); g.fillRect(x - 16, 0, 32, F + 14); }
    } else if (lieu === "froid") {
      piece(1.35, { mur: ["#D8EEF8", "#8DBAD6"], cote: ["#7FAFD0", "#6E9FC4", "#BFDFF0"], plaf: ["#86B0CC", "#D4EAF6"], sol: ["#5F90B8", "#C4E2F2"], joint: "rgba(40,90,140,.2)", carreau: 0 });
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const d = 1.35 * i / 7; seg("rgba(40,90,140,.3)", 1.4, [s * M, -HT, d], [s * M, BS, d]); seg("rgba(255,255,255,.6)", 0.8, [s * M, -HT, d + 0.012], [s * M, BS, d + 0.012]); }
      const e = R3(-120, -HT * 0.82, 1.35), f = R3(120, -HT * 0.36, 1.35); const w = f[0] - e[0], h = f[1] - e[1]; rect(g, "rgba(20,60,110,.35)", e[0] + 3, e[1] + 5, w, h, 5); g.fillStyle = lin(g, 0, e[1], 0, f[1], "#FFFFFF", "#A9C8DC"); g.beginPath(); g.roundRect(e[0], e[1], w, h, 5); g.fill();       // l'évaporateur et ses trois ventilateurs givrés
      for (let i = 0; i < 3; i++) { const x = e[0] + w * (i + 0.5) / 3, y = e[1] + h / 2, R0 = Math.min(h * 0.42, w / 7); cercle(g, "#35597A", x, y, R0); g.save(); g.translate(x, y); for (let k = 0; k < 5; k++) { g.rotate(1.2566); quad(g, "#7FA6C2", 0, 0, R0 * 0.9, -R0 * 0.32, R0 * 0.8, R0 * 0.24); } g.restore(); cercle(g, "#E8F6FE", x, y, R0 * 0.2); g.strokeStyle = "rgba(240,250,255,.8)"; g.lineWidth = 0.9; for (const q of [0.45, 0.72, 1]) { g.beginPath(); g.arc(x, y, R0 * q, 0, 6.3); g.stroke(); } }
      for (let i = 0; i < 22; i++) { const x = e[0] + 3 + i * (w - 6) / 21, H = 5 + rnd() * 17; quad(g, "rgba(236,249,255,.95)", x - 2.2, f[1] - 1, x + 2.2, f[1] - 1, x, f[1] + H); }
      const p = R3(-46, -HT * 0.1, 1.35), q = R3(46, BS, 1.35); rect(g, "#6E9DBE", p[0] - 5, p[1] - 5, q[0] - p[0] + 10, q[1] - p[1] + 5, 2); g.fillStyle = lin(g, 0, p[1], 0, q[1], "#FFF0C0", "#F6C98A"); g.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); for (let i = 0; i < 6; i++) { const x = p[0] + i * (q[0] - p[0]) / 6; g.fillStyle = lin(g, x, 0, x + 10, 0, "rgba(255,255,255,.75)", "rgba(150,200,230,.5)", "rgba(255,255,255,.65)"); g.fillRect(x, p[1], (q[0] - p[0]) / 6 - 0.6, q[1] - p[1] - 1); }      // le rideau de lanières, la chaleur derrière
      allee(-1, 1.3, 4, "#8FB6D2", { objets: ["#EAF5FB", "#6FA2D0", "#F6FBFF", "#A9CCE4"], nuit: 0.15, creux: -0.32 }); allee(1, 1.3, 4, "#86AECC", { objets: ["#EAF5FB", "#5F95C8", "#F6FBFF", "#BBD8EA"], nuit: 0.15, creux: -0.32 });
      add(() => { for (const X of [-70, 70]) { const a = R3(X - 12, -HT, 0.25), b = R3(X + 12, -HT, 1); lueur(g, (a[0] + b[0]) / 2, a[1] + 16, 90, "#D8F2FF", 0.55); } for (let i = 0; i < 12; i++) lueur(g, rnd() * 360, F - 6 - rnd() * 60, 50 + rnd() * 40, "#CDEBFA", 0.2); });
    } else if (lieu === "cage") {
      piece(1.2, { mur: ["#7E3F33", "#4A2230"], cote: ["#3A1A26", "#43202A", "#6A3430"], plaf: ["#1A0B1A", "#331722"], sol: ["#2A1622", "#5A3032"] });
      const a = R3(-M, -HT, 1.2), b = R3(M, BS, 1.2); for (let y = a[1], i = 0; y < b[1]; y += 9, i++) for (let x = a[0] - (i % 2) * 9; x < b[0]; x += 18) { const k = Math.max(a[0], x + 0.6), v = rnd(); if (v < 0.8) rect(g, ["#9A5040", "#8A4438", "#A85C46", "#74382F"][Math.floor(v * 5)], k, y + 0.6, Math.min(b[0], x + 17.4) - k, 7.8); }                // la brique
      for (const s of [-1, 1]) for (let i = 0; i < F / 24; i++) { const Y = -HT + i * 24 * 1.02; seg("rgba(255,170,120,.1)", 1, [s * M, Y, 0], [s * M, Y, 1.2]); }
      for (const X of [-64, 64]) { const x = R3(X, 0, 1)[0]; for (const u of [-13, 13]) { g.fillStyle = lin(g, x + u - 3, 0, x + u + 3, 0, "#2A1420", "#D08A62", "#3A1C26"); g.fillRect(x + u - 3, -14, 6, F + 28); } for (let y = 0; y < F; y += 30) { ligne(g, "#6A3A38", 2.4, x - 12, y, x + 12, y + 15); ligne(g, "#6A3A38", 2.4, x - 12, y + 30, x + 12, y + 15); } }
      for (let y = 46; y < F; y += 118) { const p = R3(0, y - hv, 1.2); add(() => { lueur(g, p[0], p[1], 96, "#F09A4A", 0.5); lueur(g, p[0], p[1], 18, "#FFF2C8", 0.8); }); rect(g, "#2A1420", p[0] - 6, p[1] - 9, 12, 5, 2); cercle(g, "#FFF6DA", p[0], p[1], 5, 6); }
      const x = 180, y = 22; g.fillStyle = "rgba(10,2,14,.5)"; g.fillRect(-14, -14, 390, 12); cercle(g, "#1D0D18", x, y, 31); cercle(g, "#C2714A", x, y, 28); cercle(g, "#5A2A28", x, y, 22); g.save(); g.translate(x, y); for (let i = 0; i < 6; i++) { g.rotate(1.047); rect(g, "#C2714A", -2.4, 0, 4.8, 24); } g.restore(); cercle(g, "#F0B080", x, y, 6);
    } else if (lieu === "nuit") {
      piece(1.5, { mur: ["#26345E", "#141C3E"], cote: ["#0F1634", "#151E44", "#1E2A54"], plaf: ["#0A0F28", "#18224A"], sol: ["#0B1130", "#26345E"], joint: "rgba(120,150,230,.09)", carreau: 1 });
      const a = R3(-104, -HT * 0.8, 1.5), b = R3(-10, -HT * 0.4, 1.5); rect(g, "#0B1028", a[0] - 4, a[1] - 4, b[0] - a[0] + 8, b[1] - a[1] + 8, 2); g.fillStyle = lin(g, 0, a[1], 0, b[1], "#3C56A8", "#A9C4F6"); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); cercle(g, "#F6FAFF", a[0] + 34, a[1] + 14, 8); cercle(g, "#CADAF6", a[0] + 36, a[1] + 15, 2.4); for (let i = 1; i < 4; i++) rect(g, "#0B1028", a[0] + (b[0] - a[0]) * i / 4 - 1.2, a[1], 2.4, b[1] - a[1]);    // le soupirail et la lune
      add(() => { lueur(g, a[0] + 34, a[1] + 14, 70, "#B8D0FF", 0.7); quad(g, lin(g, a[0], b[1], 240, F, "rgba(150,185,255,.34)", "rgba(150,185,255,0)"), a[0], b[1], b[0], b[1], 330, F, 170, F); });
      const tuyau = (X, Y, e, c) => { const p = R3(X, 0, 0), q = R3(X, 0, 1.5); const f0 = R3(X, Y, 0), f1 = R3(X, Y, 1.5); quad(g, lin(g, 0, f0[1] - e, 0, f0[1] + e, teinte(c, -0.5), teinte(c, 0.45), teinte(c, -0.6)), f0[0], f0[1] - e, f1[0], f1[1] - e * 0.45, f1[0], f1[1] + e * 0.45, f0[0], f0[1] + e); for (let i = 1; i < 5; i++) { const z = R3(X, Y, 1.5 * i / 5); rect(g, teinte(c, 0.1), z[0] - 3 * z[2], z[1] - e * z[2] - 1, 6 * z[2], 2 * e * z[2] + 2, 1); } };
      tuyau(-150, -HT * 0.72, 9, "#4F7A6A"); tuyau(-168, -HT * 0.5, 6, "#8A5A4A"); tuyau(150, -HT * 0.66, 10, "#5A6AA0"); tuyau(172, -HT * 0.36, 7, "#4F7A6A"); tuyau(168, BS * 0.3, 6, "#8A5A4A");
      const t = R3(70, BS, 1.4); rect(g, "#1B2650", t[0] - 34, t[1] - 116, 58, 116, 3); g.fillStyle = lin(g, t[0] - 34, 0, t[0] + 24, 0, "#141C3E", "#4A5F9C", "#1A2448"); g.beginPath(); g.roundRect(t[0] - 30, t[1] - 112, 50, 108, 14); g.fill(); cercle(g, "#0E1530", t[0] - 5, t[1] - 66, 13); cercle(g, "#D8E4FF", t[0] - 5, t[1] - 66, 10); ligne(g, "#D8402B", 1.6, t[0] - 5, t[1] - 66, t[0] + 1, t[1] - 72); add(() => lueur(g, t[0] - 5, t[1] - 26, 34, "#FF7A3C", 0.8)); rect(g, "#FFB060", t[0] - 13, t[1] - 30, 16, 7, 2);
    } else if (lieu === "verre") {
      piece(1.5, { mur: ["#8FE0D4", "#3F7F9A"], cote: ["#2C5F78", "#2A5470", "#58A8AC"], plaf: ["#4FA0A6", "#B8F2E6"], sol: ["#27406A", "#6FB8B8"], joint: "rgba(220,255,250,.14)", carreau: 0 });
      // Verrière de serre : arceaux de laiton, lumière verte, feuillages, vitraux qui colorent le sol.
      for (let i = 0; i < 7; i++) { const d = 1.5 * i / 6, p = R3(-M, -HT * 0.35, d), q = R3(M, -HT * 0.35, d), y = R3(0, -HT * 1.15, d)[1]; g.strokeStyle = "rgba(196,150,60," + (0.95 - i * 0.09) + ")"; g.lineWidth = 6 * p[2]; g.beginPath(); g.moveTo(p[0], R3(0, BS, d)[1]); g.lineTo(p[0], p[1]); g.quadraticCurveTo(p[0], y, 180, y); g.quadraticCurveTo(q[0], y, q[0], q[1]); g.lineTo(q[0], R3(0, BS, d)[1]); g.stroke(); }
      const c = R3(0, -HT * 0.1, 1.5), RV = 58; add(() => lueur(g, c[0], c[1], 150, "#E4FFE8", 0.75)); cercle(g, "#9A7426", c[0], c[1], RV + 5); const COU = ["#FF9A6A", "#FFD76A", "#7FE0B8", "#7FC4F4", "#B99AF4", "#FF9AC4"]; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = COU[i % 6]; g.beginPath(); g.moveTo(c[0], c[1]); g.arc(c[0], c[1], RV, a, a + 0.5); g.fill(); ligne(g, "#7A5A1C", 2, c[0], c[1], c[0] + Math.cos(a) * RV, c[1] + Math.sin(a) * RV); } g.strokeStyle = "#7A5A1C"; g.lineWidth = 2; g.beginPath(); g.arc(c[0], c[1], RV * 0.62, 0, 6.3); g.stroke(); cercle(g, "#FFFBF2", c[0], c[1], RV * 0.42); if (logoOk()) g.drawImage(LOGO, c[0] - RV * 0.42, c[1] - RV * 0.42, RV * 0.84, RV * 0.84);
      for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const p = R3(s * (M - 18 + rnd() * 24), BS - 6 - rnd() * (BS + HT * 0.3), rnd() * 1.2), k = 12 + rnd() * 16; g.save(); g.translate(p[0], p[1]); g.rotate(-s * (0.6 + rnd())); g.fillStyle = lin(g, 0, -k, 0, k, ["#4FBF8A", "#2F8F74", "#6FD0A0"][i % 3], "#1D5A5E"); g.beginPath(); g.ellipse(0, 0, k * 0.36, k * p[2] * 1.4, 0, 0, 6.3); g.fill(); g.restore(); }
      add(() => { for (let i = 0; i < 6; i++) { const p = R3(-90 + i * 30, BS, 1.3), q = R3(-190 + i * 66, BS, 0.05); quad(g, lin(g, 0, p[1], 0, q[1], voile(COU[i], 0.1), voile(COU[i], 0.4)), p[0], p[1], p[0] + 16, p[1], q[0] + 62, q[1], q[0], q[1]); } });
    } else if (lieu === "tri") {
      piece(1.8, { mur: ["#B8D0C8", "#6F929A"], cote: ["#4C6C7C", "#557888", "#8FB0AE"], plaf: ["#3E5668", "#A4C2BE"], sol: ["#3C5266", "#9FBAB4"], joint: "rgba(20,40,70,.16)" });
      for (let i = 0; i < 6; i++) { const d = 0.05 + i * 0.33; plan4("#EAF7EC", [-60, -HT, d], [60, -HT, d], [60, -HT, d + 0.16], [-60, -HT, d + 0.16]); add(() => { const p = R3(0, -HT, d + 0.08); lueur(g, p[0], p[1], 120 * p[2], "#E9FFE9", 0.5); }); seg("#2F4658", 5 / (1 + 0.8 * d), [-M, -HT * 0.92, d], [M, -HT * 0.92, d]); }
      const bande = (X, Y, s, c) => { for (let i = 9; i >= 0; i--) { const d0 = i * 0.18, d1 = d0 + 0.18; plan4(i % 2 ? "#3A4658" : "#445266", [X - 26, Y, d0], [X + 26, Y, d0], [X + 26, Y, d1], [X - 26, Y, d1]); plan4(teinte(c, -0.05 * i), [X + s * 26, Y, d0], [X + s * 26, Y, d1], [X + s * 26, Y + 9, d1], [X + s * 26, Y + 9, d0]); if (i % 3 === 0) seg("#4A5E70", 3 / (1 + 0.8 * d0), [X + s * 22, Y + 9, d0], [X + s * 22, BS, d0]); if (i % 2) { const o = ["#E0A866", "#7FA8E0", "#F0ECE0", "#E88A5A"][(i + X) % 4 | 0] || "#E0A866", p = R3(X - 13, Y, d0 + 0.05), q = R3(X + 13, Y - 21, d0 + 0.05); rect(g, teinte(o, -0.1), p[0], q[1], q[0] - p[0], p[1] - q[1]); rect(g, teinte(o, 0.3), p[0], q[1], q[0] - p[0], 2); rect(g, "rgba(255,255,255,.7)", p[0] + 3, q[1] + 5, (q[0] - p[0]) * 0.4, 4); } } };
      bande(-128, -HT * 0.32, 1, "#58C896"); bande(128, -HT * 0.12, -1, O); bande(-118, BS * 0.42, 1, "#4F8FD8"); bande(116, BS * 0.56, -1, "#58C896");
      const p = R3(-54, -HT * 0.42, 1.8), q = R3(54, BS * 0.1, 1.8); rect(g, "#1E3340", p[0] - 3, p[1] - 3, q[0] - p[0] + 6, q[1] - p[1] + 6, 3); g.fillStyle = lin(g, 0, p[1], 0, q[1], "#0E2A3A", "#174A54"); g.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); for (let i = 0; i < 6; i++) { rect(g, i % 2 ? "#FFC27A" : "#8FF0C8", p[0] + 4, p[1] + 5 + i * (q[1] - p[1] - 8) / 6, 14 + rnd() * 22, 2.6); rect(g, "rgba(255,255,255,.5)", q[0] - 14, p[1] + 5 + i * (q[1] - p[1] - 8) / 6, 10, 2.6); }
    } else if (lieu === "robot") {
      piece(3.2, { mur: ["#3A2F9A", "#1C1860"], cote: ["#0C0E38", "#0C0E38", "#1C1F66"], plaf: ["#080928", "#1E1C62"], sol: ["#0A0B30", "#3A3AA0"], joint: "rgba(110,220,255,.12)" });
      allee(-1, 3.1, 8, "#33409A", { et: 7, objets: ["#4F6AD0", "#8A6AD8", "#C98A5A", "#5FA8D8", "#D8D4F0"], nuit: 0.9, neon: "#4FD8FF" }); allee(1, 3.1, 8, "#33409A", { et: 7, objets: ["#4F6AD0", "#8A6AD8", "#C98A5A", "#5FA8D8", "#D8D4F0"], nuit: 0.9, neon: "#C97AFF" });
      const c = R3(0, 0, 3.2); add(() => { lueur(g, c[0], c[1], 130, "#8A6CFF", 0.8); lueur(g, c[0], c[1], 40, "#E0F4FF", 0.9); for (const X of [-34, 34]) { seg("rgba(120,230,255,.9)", 2.4, [X, BS, 0], [X, BS, 3.2]); seg("rgba(120,230,255,.22)", 9, [X, BS, 0], [X, BS, 3.2]); } for (let i = 0; i < 8; i++) { const d = i * 0.42, p = R3(0, -HT, d + 0.1); seg("rgba(190,170,255,.85)", 3.4 * p[2], [-44, -HT, d + 0.1], [44, -HT, d + 0.1]); lueur(g, p[0], p[1], 70 * p[2], "#A48CFF", 0.5); } });
    } else if (lieu === "toit") {
      g.fillStyle = lin(g, 0, 0, 0, F * 0.8, "#0B1036", [0.5, "#26306E"], [0.85, "#5C5A9A"], "#A98AA8"); g.fillRect(-14, -14, 390, F + 28); for (let i = 0; i < 90; i++) rect(g, "rgba(255,255,255," + (0.3 + rnd() * 0.6) + ")", rnd() * 384 - 12, rnd() * F * 0.5, 0.8 + rnd(), 0.8 + rnd());
      add(() => { lueur(g, 284, 66, 120, "#C9D8FF", 0.5); lueur(g, 284, 66, 34, "#FFFFFF", 0.7); }); cercle(g, "#F8FAFF", 284, 66, 21); cercle(g, "#DCE4F6", 278, 61, 5); cercle(g, "#DCE4F6", 291, 74, 3.6); cercle(g, "#DCE4F6", 289, 57, 2.6);
      const ho = F * 0.66; for (let r0 = 0; r0 < 3; r0++) { const c = ["#3B3F7C", "#2A2D64", "#1B1D4A"][r0]; let x = -16; while (x < 376) { const w = 20 + rnd() * 30, h = 34 + rnd() * (92 - r0 * 16); const y = ho + r0 * 34 - h; g.fillStyle = lin(g, x, 0, x + w, 0, teinte(c, 0.12), teinte(c, -0.18)); g.fillRect(x, y, w, h + 90); rect(g, "#E9F0FF", x - 1, y - 2, w + 2, 3.4, 1.6); for (let yy = y + 7; yy < ho + r0 * 34 + 26; yy += 8) for (let xx = x + 4; xx < x + w - 5; xx += 7) if (rnd() < 0.42) rect(g, rnd() < 0.7 ? "#FFD27A" : "#BFE4FF", xx, yy, 3, 4); x += w + 1; } add(() => { g.fillStyle = lin(g, 0, ho + r0 * 34 - 30, 0, ho + r0 * 34 + 50, "rgba(150,140,220,0)", "rgba(180,150,210,.2)"); g.fillRect(-14, ho + r0 * 34 - 30, 390, 80); }); }
      const e = 92, y = ho - 78; rect(g, "#1D2152", e - 46, y, 92, 200); rect(g, "#F2F6FF", e - 48, y - 3, 96, 5, 2); rect(g, "#FFFBF2", e - 17, y + 12, 34, 34, 5); rect(g, G, e - 5, y + 17, 10, 24, 1); rect(g, G, e - 12, y + 24, 24, 10, 1); add(() => lueur(g, e, y + 29, 60, "#7BE0B0", 0.6)); for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) if (rnd() < 0.7) rect(g, "#FFE0A0", e - 38 + k * 13.5, y + 58 + i * 14, 8, 7);
    } else {                                                                      // la laverie
      piece(1.35, { mur: ["#C4EEF0", "#5FA9BC"], cote: ["#4892AC", "#3F86A2", "#8CCFD8"], plaf: ["#5CA4B8", "#D8F8F8"], sol: ["#2F7490", "#9ADDE2"], joint: "rgba(255,255,255,.3)", pas: 10, carreau: 1 });
      const D = 1.33; for (let k = 0; k < Math.max(1, Math.round(F / 300)) + 1; k++) for (let i = 0; i < 3; i++) { const X = -112 + i * 78, Y = BS - k * 150, p = R3(X, Y, D), q = R3(X + 68, Y - 104, D), w = q[0] - p[0], h = p[1] - q[1], cx = p[0] + w / 2, cy = q[1] + h * 0.56, R0 = w * 0.34; if (q[1] < 0) continue; rect(g, "rgba(10,50,80,.3)", p[0] + 2, q[1] + 4, w, h, 4); g.fillStyle = lin(g, 0, q[1], 0, p[1], "#FFFFFF", "#B8D4DE"); g.beginPath(); g.roundRect(p[0], q[1], w, h, 4); g.fill(); rect(g, "#2C6A84", p[0] + 4, q[1] + 4, w - 8, 7, 2); rect(g, ["#8FF0C8", Y, O][i], p[0] + w - 12, q[1] + 5.6, 5, 3.6, 1); cercle(g, "#7FA4B4", cx, cy, R0 + 3); cercle(g, "#123E58", cx, cy, R0); g.save(); g.beginPath(); g.arc(cx, cy, R0 - 1, 0, 6.3); g.clip(); g.fillStyle = lin(g, 0, cy - 4, 0, cy + R0, "#7FD8F0", "#2C86B4"); g.fillRect(cx - R0, cy - 2 + i, 2 * R0, R0 + 4); for (let z = 0; z < 9; z++) cercle(g, "rgba(255,255,255,.85)", cx - R0 + rnd() * 2 * R0, cy - 3 + i + rnd() * 4, 2 + rnd() * 3); g.restore(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, R0 - 3, 3.5, 4.6); g.stroke(); }
      for (const [X, Y, c] of [[-168, -HT * 0.8, "#E8C66C"], [-152, -HT * 0.68, "#D8E4EC"], [164, -HT * 0.76, "#E8A05C"]]) { const a = R3(X, Y, 0), b = R3(X, Y, D); quad(g, lin(g, 0, a[1] - 8, 0, a[1] + 8, teinte(c, -0.4), teinte(c, 0.5), teinte(c, -0.5)), a[0], a[1] - 8, b[0], b[1] - 4, b[0], b[1] + 4, a[0], a[1] + 8); }
      add(() => { for (const X of [-80, 80]) { const p = R3(X, -HT * 0.96, 0.6); lueur(g, p[0], p[1], 100, "#EFFFFF", 0.6); } });
    }
    // Brume d'éloignement : le fond recule, les rayons ressortent.
    const BRUME = { reserve: ["#4A2A66", 0.1], quai: ["#4A2A66", 0.03], froid: ["#1E4A78", 0.1], cage: ["#0A0828", 0.14], nuit: ["#0A0828", 0], verre: ["#4A2A66", 0.14], tri: ["#1E4A78", 0.16], robot: ["#0A0828", 0.1], toit: ["#0A0828", 0.05], mousse: ["#1E4A78", 0.16] }[lieu]; g.fillStyle = voile(BRUME[0], BRUME[1]); g.fillRect(-14, -14, 390, F + 28);
    const v = g.createRadialGradient(180, F / 2, F * 0.3, 180, F / 2, F * 0.75); v.addColorStop(0, "rgba(10,0,40,0)"); v.addColorStop(1, "rgba(10,0,40,.36)"); g.fillStyle = v; g.fillRect(-14, -14, 390, F + 28);
  }

  /* ----- Le premier plan fixe : tablettes, montants, stock, échelles, passe-plats ----- */
  const COULS = { "": R, b: "#3F86D8", o: "#EE7A2E", or: "#F2C230" }, NOMS = { quai: "CAMION", froid: "SAS", toit: "HÉLIPORT", mousse: "AU SEC", cage: "PASSE-PLAT", robot: "PASSE-PLAT" };
  function tablette(g, Q, L, q, o) {                                              // une tablette en volume ; o.y : autre hauteur ; o.face, o.dessus : autre matière
    o = o || {}; const y = o.y === undefined ? q[2] : o.y, ep = o.ep || 7, a = Q(q[0], y, 1), b = Q(q[1], y, 1), f = o.face || L.tab[0], d = o.dessus || L.tab[1], tapis = q[3] === "tapis", glace = q[3] === "glace", x1 = q[0], w = q[1] - q[0];
    if (a[1] < y) quad(g, lin(g, 0, a[1], 0, y, teinte(tapis ? "#4A4560" : d, -0.3), tapis ? "#5E5878" : d), x1, y, q[1], y, b[0], b[1], a[0], a[1]);
    else quad(g, lin(g, 0, y + ep, 0, a[1] + ep, teinte(f, -0.45), teinte(f, -0.68)), x1, y + ep, q[1], y + ep, b[0], b[1] + ep, a[0], a[1] + ep);
    if (glace && a[1] < y) { quad(g, "rgba(235,250,255,.6)", x1, y, q[1], y, b[0], b[1], a[0], a[1]); for (let x = x1 + 14; x < q[1] - 20; x += 46) quad(g, "rgba(255,255,255,.7)", x, y - 1, x + 16, y - 1, x + 18, a[1] + 2, x + 10, a[1] + 2); }
    g.fillStyle = lin(g, 0, y, 0, y + ep, teinte(f, 0.28), [0.45, f], teinte(f, -0.36)); g.fillRect(x1, y, w, ep); rect(g, L.tab[2], x1, y, w, 1.3);
    if (o.nu) return;
    if (tapis) { rect(g, "rgba(20,10,40,.5)", x1, y + 1.6, w, 3); for (let x = x1 + 5; x < q[1] - 2; x += 11) { cercle(g, "#C9C4DA", x, y + 3.2, 2.3); cercle(g, "#5E5878", x, y + 3.2, 0.9); } }
    else if (!L.clair && !L.neon && !L.neige) for (let x = x1 + 12; x < q[1] - 16; x += 34) { rect(g, "rgba(255,252,240,.85)", x, y + 2.3, 12, 3.2, 0.5); rect(g, VIFS[Math.round(x) % 6], x, y + 2.3, 2.4, 3.2); rect(g, "rgba(30,10,60,.5)", x + 4, y + 3.5, 6, 0.8); }
    if (L.neon) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = lin(g, 0, y - 4, 0, y + 14, voile(L.neon, 0), [0.35, voile(L.neon, 0.5)], voile(L.neon, 0)); g.fillRect(x1, y - 4, w, 18); g.restore(); rect(g, "#DFFBFF", x1, y + 0.4, w, 1.4); }
    if (L.clair) rect(g, "rgba(255,255,255,.55)", x1, y + 3.4, w, 1);
    if (glace) for (let x = x1 + 6; x < q[1] - 4; x += 9 + (x * 7 % 11)) quad(g, "rgba(240,251,255,.92)", x - 1.8, y + ep - 0.5, x + 1.8, y + ep - 0.5, x, y + ep + 3 + (x * 13 % 8));
    if (L.neige) { g.fillStyle = "#F8FBFF"; g.beginPath(); g.moveTo(x1, y + 3.6); for (let x = x1; x < q[1]; x += 12) { const n = Math.min(q[1], x + 12); g.quadraticCurveTo((x + n) / 2, y + 5.4 + (x * 7 % 5) * 0.6, n, y + 3.2); } g.lineTo(q[1], y - 0.6); g.lineTo(x1, y - 0.6); g.fill(); }
  }
  function echelle(g, x, y1, y2, c, bois) {
    g.lineCap = "round"; const h = y2 - 11; for (const u of [-9, 9]) { ligne(g, "rgba(15,5,40,.35)", 3.4, x + u + 3, y1, x + u + 3, h + 3); ligne(g, teinte(c, -0.45), 4.2, x + u, y1, x + u, h); ligne(g, c, 2.4, x + u, y1, x + u, h); ligne(g, teinte(c, 0.6), 0.8, x + u - 0.8, y1, x + u - 0.8, h); }
    for (let y = y1 - 6; y > h + 2; y -= 8.6) { ligne(g, "rgba(15,5,40,.3)", 2.6, x - 7, y + 2.4, x + 8, y + 2.4); ligne(g, teinte(c, -0.4), 3.2, x - 8, y, x + 8, y); ligne(g, teinte(c, 0.35), 1.7, x - 8, y - 0.5, x + 8, y - 0.5); if (bois && Math.round(y) % 3 === 0) ligne(g, "#FFF6DE", 2.2, x - 2, y - 2.4, x + 2, y + 2.4); }
    g.lineCap = "butt";
  }
  function monde(g, p) {
    const L = LIEUX[p.lieu], hy = p.H / 2, Q = proj(hy), rnd = mulberry(p.i * 77 + 3), sols = p.sols.slice().sort((a, b) => b[2] - a[2]), sol = sols[0][2], haut = Math.min(...p.sols.map(q => q[2])) - (L.neige ? 0 : 66);
    if (L.neige) for (const x of [24, 128, 232, 336]) { const a = Q(x, haut, 1), b = Q(x, sol, 1); g.fillStyle = lin(g, a[0] - 2, 0, a[0] + 2, 0, "#3B466C", "#AEBBDC", "#4A567E"); g.fillRect(a[0] - 2, haut - 14, 4, b[1] - haut + 14); if (x < 336) for (let y = haut; y < sol - 40; y += 76) { const c = Q(x + 104, y + 76, 1); ligne(g, "rgba(150,165,205,.5)", 1.6, a[0], y, c[0], y + 76); } }
    // Montants du fond, puis chaque tablette de bas en haut : ombre, dessus, stock, nez.
    if (!L.neige) for (const x of [58, 180, 302]) { const a = Q(x, haut, 1), b = Q(x, sol, 1); g.fillStyle = lin(g, a[0] - 3, 0, a[0] + 3, 0, teinte(L.pot[0], -0.2), L.pot[1], teinte(L.pot[0], -0.3)); g.globalAlpha = 0.75; g.fillRect(a[0] - 2.6, haut, 5.2, b[1] - haut); g.globalAlpha = 1; }
    for (const q of sols) {
      const terre = q[2] === sol, bas = Q(0, q[2], 1)[1] < q[2];
      if (!terre) { g.fillStyle = lin(g, 0, q[2] + 6, 0, q[2] + 30, "rgba(15,4,45,.42)", "rgba(15,4,45,0)"); const a = Q(q[0], q[2], 1), b = Q(q[1], q[2], 1); g.fillRect(Math.max(0, a[0]), q[2] + 6, b[0] - a[0], 24); }
      const poserStock = () => {
        if (!L.stock.length) return; let x = q[0] + 7 + rnd() * 10; const fin = q[1] - 7;
        while (x < fin - 16) { const w = Math.min(fin - x, 20 + rnd() * 34), pris = (u, m) => u > x - m && u < x + w + m; let libre = !p.ech.some(e => pris(e[0], 13) && (e[1] === q[2] || e[2] === q[2])) && !p.lots.some(l => l[1] === q[2] && pris(l[0], 15)) && !p.trappes.some(l => l[1] === q[2] && pris(l[0], 24)); if (!libre || q[3] === "cede" || rnd() < 0.16) { x += 9; continue; } if (w >= 17) stock(g, Q, L.stock[Math.floor(rnd() * L.stock.length)], x, q[2], w, 26 + rnd() * 12, rnd, L); x += w + 3 + rnd() * 12; }
      };
      if (terre) { const a = Q(-30, sol, 1.7), b = Q(390, sol, 1.7); quad(g, lin(g, 0, a[1], 0, sol, teinte(L.nez, 0.2), teinte(L.nez, 0.5)), -30, sol, 390, sol, b[0], b[1], a[0], a[1]); for (let i = -2; i < 12; i++) { const c = Q(i * 40, sol, 0), d = Q(i * 40, sol, 1.7); ligne(g, "rgba(255,255,255,.09)", 1, c[0], c[1], d[0], d[1]); } if (q[3] === "glace") quad(g, "rgba(225,246,255,.6)", -30, sol, 390, sol, b[0], b[1], a[0], a[1]); if (L.neige) quad(g, "rgba(244,248,255,.95)", -30, sol, 390, sol, b[0], b[1], a[0], a[1]);
        poserStock(); g.fillStyle = lin(g, 0, sol, 0, sol + 30, teinte(L.nez, 0.24), teinte(L.nez, -0.4)); g.fillRect(-2, sol, 364, 60); rect(g, L.tab[2], 0, sol, 360, 1.4); for (let i = 0; i < 24; i++) quad(g, i % 2 ? "rgba(236,213,103,.72)" : "rgba(20,8,50,.6)", i * 16 - 8, sol + 3, i * 16 + 8, sol + 3, i * 16 + 3, sol + 9, i * 16 - 13, sol + 9); if (L.neige) { g.fillStyle = "#F8FBFF"; g.beginPath(); g.moveTo(0, sol - 1); g.lineTo(360, sol - 1); g.lineTo(360, sol + 5); for (let x = 360; x > 0; x -= 18) g.quadraticCurveTo(x - 9, sol + 9 + (x * 7 % 5), x - 18, sol + 4); g.fill(); } }
      else if (q[3] === "cede") continue;
      else if (bas) { tablette(g, Q, L, q); poserStock(); } else { poserStock(); tablette(g, Q, L, q); }
    }
    // Les montants de façade et les gaines des monte-charge.
    if (p.i === 3) for (const x of [98, 152, 208, 262]) { g.fillStyle = lin(g, x - 3, 0, x + 3, 0, "#3A1820", "#F0A070", "#5A2A28"); g.fillRect(x - 2, 60, 4, sol - 60); }
    if (!L.neige) for (const x of [0, 353]) { g.fillStyle = lin(g, x, 0, x + 7, 0, teinte(L.pot[0], -0.2), [0.4, L.pot[1]], L.pot[0]); g.fillRect(x, haut, 7, sol - haut); for (let y = haut + 6; y < sol; y += 9) rect(g, "rgba(10,4,40,.55)", x + 2.6, y, 2, 4, 1); }
    p.ech.forEach(e => { if (!e[3]) echelle(g, e[0], e[1], e[2], ["#C9CDE0", "#F2C445", "#E4F2FA", "#E08A5A", "#8FA2D0", "#E8C66C", "#F6E9B0", "#C9D4FF", "#C4D0EA", "#E4FAFF"][p.i]); });
    for (const t of p.trappes) {
      const x = t[0], y = t[1], c = t[2] ? COULS[t[2]] : "#3E9B76"; g.fillStyle = "rgba(10,4,40,.35)"; g.beginPath(); g.roundRect(x - 22, y - 48, 48, 48, 6); g.fill(); g.fillStyle = lin(g, 0, y - 50, 0, y, teinte(c, 0.35), teinte(c, -0.3)); g.beginPath(); g.roundRect(x - 23, y - 50, 46, 50, [8, 8, 0, 0]); g.fill(); g.fillStyle = lin(g, 0, y - 42, 0, y, "#120734", "#33206A"); g.beginPath(); g.roundRect(x - 17, y - 38, 34, 38, [4, 4, 0, 0]); g.fill();
      quad(g, "#5B4A92", x - 17, y, x + 17, y, x + 11, y - 9, x - 11, y - 9); quad(g, "rgba(255,240,190,.2)", x - 11, y - 9, x + 11, y - 9, x + 8, y - 34, x - 8, y - 34); for (let i = 0; i < 4; i++) rect(g, "rgba(190,180,240,.4)", x - 13, y - 36 + i * 3.4, 26, 1.2); rect(g, "#FFFBF2", x - 21, y - 48.6, 42, 8.6, 3); texte(g, NOMS[p.lieu] || "PASSE-PLAT", x, y - 44, 6.4, teinte(c, -0.35));
    }
    g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = lin(g, 0, 0, 0, p.H, L.atm[0], L.atm[1]); g.fillRect(-2, 0, 364, p.H); if (p.lieu === "quai" || p.lieu === "reserve") { g.fillStyle = lin(g, 0, 0, 360, 0, "rgba(255,200,110,.3)", "rgba(255,170,90,.05)", "rgba(50,20,110,.26)"); g.fillRect(-2, 0, 364, p.H); } g.restore();
  }

  /* ----- Le lot : la caisse isotherme au logo ----- */
  function caisseLot(g, c, genre, logo) {                                         // dessinée autour de (0, 0), pied au centre, 22 de large, 17 de haut
    const or = genre === "or", fr = genre === "fragile"; quad(g, teinte(c, -0.42), 11, 0, 15, -3, 15, -20, 11, -17); quad(g, teinte(c, 0.45), -11, -17, 11, -17, 15, -20, -7, -20); g.fillStyle = lin(g, 0, -17, 0, 0, teinte(c, 0.24), teinte(c, -0.2)); g.fillRect(-11, -17, 22, 17); rect(g, "rgba(255,255,255,.6)", -11, -17, 22, 1.2); rect(g, "rgba(20,0,50,.25)", -11, -13.4, 22, 1);
    if (fr) { rect(g, "rgba(215,255,250,.35)", -9, -12, 18, 10, 1.5); for (let i = 0; i < 4; i++) { rect(g, ["#5CE0C8", "#FFD65C", "#FF7FB4", "#B48CFF"][i], -8 + i * 4.3, -7.6, 3, 5, 0.8); rect(g, "#FFFFFF", -7.4 + i * 4.3, -9.6, 1.8, 2.4); } }
    cercle(g, "#FFFFFF", 0, fr ? -12 : -7.2, fr ? 4.4 : 6.6); if (logo) { const r = fr ? 4 : 6.2, y = fr ? -12 : -7.2; g.drawImage(LOGO, -r, y - r, 2 * r, 2 * r); } else texte(g, "P", 0, fr ? -11.6 : -6.8, fr ? 6 : 9, N);
    g.strokeStyle = or ? "#7A5206" : "#1D0B4A"; g.lineWidth = 1.1; g.lineJoin = "round"; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.lineTo(15, -3); g.lineTo(15, -20); g.lineTo(-7, -20); g.lineTo(-11, -17); g.closePath(); g.stroke();
  }

  /* ----- Le préparateur ----- */
  // Pose : m marche (radians), air (-1 monte, 1 tombe), ech (de dos, grimpe), porte (bras levés), sonne. Lumière du lieu sur l'arête.
  function perso(g, o) {
    const T = "#1D0B4A", c = Math.cos(o.m), si = Math.sin(o.m), membre = (c1, w, ...q) => { g.lineCap = g.lineJoin = "round"; ligne(g, T, w + 2, ...q); ligne(g, c1, w, ...q); }, bouge = o.va ? 1 : 0;
    g.save(); if (o.sonne) g.rotate(0.24); if (!o.ech) g.scale(o.vu, 1);
    const reb = o.air ? 0 : bouge * Math.abs(c) * 1.4, by = -reb;
    // jambes : cuisse et mollet
    const jambe = (s, cl) => { let h, k; if (o.ech) { const u = s * si * 3.4; membre(cl, 4.2, s * 3, -13, s * 4.2, -8 - Math.max(0, u), s * 3.2, -2 - Math.max(0, u) * 1.3); cercle(g, T, s * 3.2, -1.4 - Math.max(0, u) * 1.3, 3.2, 2.2); return; } if (o.air) { h = o.air < 0 ? s * 5 : s * 4; k = o.air < 0 ? (s > 0 ? 6 : 1) : 1.5; } else { h = s * si * 7 * bouge + (bouge ? 0 : s * 2.4); k = bouge ? Math.max(0, s * c) * 4.6 : 0; } const px = h, py = -1.6 - k; membre(cl, 4.4, s * 1.2, -13 + by, h * 0.55 + (k ? 2 : 0.8), -7.4 + by * 0.5 - k * 0.3, px, py); g.fillStyle = T; g.beginPath(); g.ellipse(px + 1.4, py + 0.2, 4.4, 2.5, 0, 0, 6.3); g.fill(); g.fillStyle = "#57C39A"; g.beginPath(); g.ellipse(px + 1.3, py - 0.2, 3.3, 1.5, 0, 0, 6.3); g.fill(); };
    jambe(-1, "#6E9CC4"); jambe(1, "#9CC8E6");
    g.translate(0, by);
    const bras = (s, cl) => { let q; if (o.ech) { const u = s * si * 4; q = [s * 6, -23, s * 9.4, -25 - u, s * 7.6, -32 - u]; } else if (o.porte) q = [s * 4.4, -24, s * 9, -31, s * 7, -39]; else if (o.air) q = [s * 3, -23, s * 8, -26, s * 10, -31]; else { const u = -s * si * bouge; q = [0.4 + s, -23, u * 4 - 1.5, -18.4, u * 7 + 2.4, -14.4]; } membre(cl, 3.6, ...q); cercle(g, T, q[4], q[5], 3); cercle(g, "#8FC7F0", q[4], q[5], 2.1); };
    if (!o.ech) bras(-1, "#CFD0E8");
    g.fillStyle = T; g.beginPath(); g.moveTo(-7.6, -10.6); g.lineTo(-7, -23); g.quadraticCurveTo(-6, -27, 0, -27); g.quadraticCurveTo(6, -27, 7, -23); g.lineTo(8.4, -10.6); g.closePath(); g.fill(); g.fillStyle = lin(g, -7, 0, 8, 0, "#B9B8DA", [0.42, "#F4F3FC"], "#FFFFFF"); g.beginPath(); g.moveTo(-6.4, -11.7); g.lineTo(-5.9, -22.8); g.quadraticCurveTo(-5, -25.8, 0, -25.8); g.quadraticCurveTo(5, -25.8, 5.9, -22.8); g.lineTo(7.2, -11.7); g.closePath(); g.fill();
    if (o.ech) { cercle(g, "#FFFFFF", 0, -18.6, 5); if (o.logo) g.drawImage(LOGO, -4.8, -23.4, 9.6, 9.6); } else { ligne(g, "rgba(60,50,120,.4)", 0.9, 2.6, -25, 3.4, -12); cercle(g, "#FFFFFF", -1.2, -18.4, 4); if (o.logo) g.drawImage(LOGO, -5, -22.2, 7.6, 7.6); }
    ligne(g, o.contre, 1.3, 6.4, -22, 7.6, -12.4);
    bras(1, "#FFFFFF"); if (o.ech) bras(-1, "#E2E2F4");
    // tête : charlotte, masque, casque de réserve
    cercle(g, T, 0.4, -32.4, 7.2, 7.4); cercle(g, "#F3C9A8", 0.4, -32.2, 6, 6.2); if (!o.ech) { g.fillStyle = "#EAF6FC"; g.beginPath(); g.moveTo(1, -32); g.lineTo(6.6, -32.6); g.lineTo(5.6, -27.4); g.quadraticCurveTo(2.6, -26, 0.4, -27.2); g.closePath(); g.fill(); ligne(g, "rgba(60,80,140,.5)", 0.7, 1.6, -30, 5.8, -30.4); if (o.sonne) { ligne(g, T, 1.2, 2, -35.4, 4.6, -33); ligne(g, T, 1.2, 4.6, -35.4, 2, -33); } else { cercle(g, T, 3.6, -34, 1.1, o.cligne ? 0.25 : 1.5); cercle(g, "#FFFFFF", 4, -34.6, 0.4); } }
    const cq = lin(g, -7, 0, 8, 0, teinte(o.casque, -0.4), [0.55, o.casque], teinte(o.casque, 0.5)); g.fillStyle = T; g.beginPath(); g.ellipse(0.2, -35, 8.6, 8, 0, Math.PI, 0); g.lineTo(o.ech ? 8.8 : 11.6, -34.4); g.lineTo(-8.6, -34.4); g.fill(); g.fillStyle = cq; g.beginPath(); g.ellipse(0.2, -35.8, 7.4, 6.4, 0, Math.PI, 0); g.lineTo(o.ech ? 7.6 : 10.2, -35.4); g.lineTo(-7.2, -35.4); g.fill(); rect(g, "rgba(255,255,255,.6)", 1.6, -41, 3, 1.4, 0.7); rect(g, teinte(o.casque, -0.3), -1.2, -42.4, 2.2, 6.6, 1);
    if (o.lampe) { cercle(g, "#FFF6C8", 7.4, -38, 2.2); } g.strokeStyle = o.contre; g.lineWidth = 1; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(0.2, -35.6, 7.7, 6.8, 0, -1.2, -0.15); g.stroke(); g.globalAlpha = 1;
    g.restore(); g.lineCap = "butt";
  }

  /* ================= La partie ================= */
  function jouer(el, opt) {
    const p = plan(opt.niveau), mem = opt.memoire || {}, media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)") || navigator.maxTouchPoints > 0 && !media("(hover: hover)"), calme = media("(prefers-reduced-motion: reduce)");
    const H = HUD + VH + (tactile ? MAIN : 0), { cv, ctx, liberer } = monter(el, H), s = creer(p, Math.floor(Math.random() * 1e9), mem.reserve), L = LIEUX[p.lieu], FH = VH + (p.H - VH) * 0.45, haute = p.H > VH + 1;
    cv.style.touchAction = "none"; cv.setAttribute("aria-label", "La tournée des étagères. Flèches ou Z, Q, S, D pour marcher et prendre les échelles, Espace pour sauter. Au doigt : le pouce gauche glisse pour se déplacer, le côté droit saute. Ramassez les lots, trois au plus, et portez-les au passe-plat.");
    let clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, attente = 7, horl = 0, cam = borne(s.j.y - VH * 0.6, 0, p.H - VH), px = 0, couches = null, rC = 0, logoVu = false, dernier = -1, secousse = 0, rouge = 0, tFin = 0, sautT = -9, lent = 0, reduit = 1, mt = 0, eclatC = null, eclatT = -9;
    const bulles = [], bouts = [], ondes = [], poudre = [], sprites = {}, bilan = [];

    /* ----- commandes ----- */
    const touches = new Set(), doigts = new Map(), PX = 82, PY = HUD + VH + 57; let pad = null;
    const maj = () => { const k = n => touches.has(n) ? 1 : 0; let gx = k("d") - k("g"), gy = k("b") - k("h"); if (pad) { gx = pad.gx; gy = pad.gy; } if (fiche || clos) gx = gy = 0; if (gx || gy) attente = 0; s.cmd.gx = gx; s.cmd.gy = gy; };
    const partir = () => { if (!fiche) return false; if (ficheT > 0.6) { fiche = false; attente = 7; vib("tic"); touches.clear(); doigts.clear(); pad = null; } return true; };
    const sauter = () => { if (clos) return; attente = 0; s.saute = REG.tampon; sautT = horl; };
    const TOU = { ArrowUp: "h", ArrowRight: "d", ArrowDown: "b", ArrowLeft: "g", z: "h", w: "h", d: "d", s: "b", q: "g", a: "g", " ": "saut", Spacebar: "saut", Enter: "saut" }, code = e => TOU[e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key];
    const enfonce = e => { const k = code(e); if (!k || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "")) return; e.preventDefault(); if (e.repeat) return; if (partir()) return; if (k === "saut") sauter(); else { touches.add(k); maj(); } };
    const relache = e => { const k = code(e); if (k && k !== "saut") { touches.delete(k); maj(); } }, oubli = () => { touches.clear(); doigts.clear(); pad = null; maj(); };
    // Le pouce : un manche qui naît sous le doigt et le suit, donc jamais perdu ; il change de sens dès que le doigt revient. Tout le côté droit saute.
    const point = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.width * W]; };
    const viser = (d, q) => { let dx = q[0] - d.x, dy = q[1] - d.y, r = Math.hypot(dx, dy); if (r > 34) { d.x = q[0] - dx / r * 34; d.y = q[1] - dy / r * 34; dx = q[0] - d.x; dy = q[1] - d.y; r = 34; } pad = { gx: r < 8 || Math.abs(dx) < r * 0.36 ? 0 : Math.sign(dx), gy: r < 8 || Math.abs(dy) < r * 0.5 ? 0 : Math.sign(dy), x: d.x, y: d.y, qx: q[0], qy: q[1] }; maj(); };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (partir()) return; const q = point(e); if (q[0] < 180) { for (const [id, d] of doigts) if (d !== 1) doigts.delete(id); const d = tactile && Math.hypot(q[0] - PX, q[1] - PY) < 50 ? { x: PX, y: PY } : { x: q[0], y: q[1] }; doigts.set(e.pointerId, d); viser(d, q); } else { doigts.set(e.pointerId, 1); sauter(); } };
    const bouge = e => { const d = doigts.get(e.pointerId); if (d && d !== 1) viser(d, point(e)); }, leve = e => { const d = doigts.get(e.pointerId); if (d && d !== 1) { pad = null; maj(); } doigts.delete(e.pointerId); };
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", bouge); cv.addEventListener("pointerup", leve); cv.addEventListener("pointercancel", leve); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", relache); window.addEventListener("blur", oubli);
    const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", bouge); cv.removeEventListener("pointerup", leve); cv.removeEventListener("pointercancel", leve); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", relache); window.removeEventListener("blur", oubli); };

    /* ----- images préparées ----- */
    const image = (cle, w, h, f, k) => { let q = sprites[cle]; if (!q) { const e = k || Math.min(3, cv.width / W * 1.2); q = sprites[cle] = toile(w * e, h * e); q.w = w; q.h = h; const g = q.getContext("2d"); g.setTransform(e, 0, 0, e, w / 2 * e, h / 2 * e); f(g); } return q; };
    const pose = (q, x, y, k, a) => { k = k || 1; if (a !== undefined) ctx.globalAlpha = a; ctx.drawImage(q, x - q.w * k / 2, y - q.h * k / 2, q.w * k, q.h * k); if (a !== undefined) ctx.globalAlpha = 1; };
    const halo = c => image("h" + c, 100, 100, g => lueur(g, 0, 0, 50, c, 1), 1), briller = (x, y, r, c, a) => { if (a <= 0.01) return; ctx.globalCompositeOperation = "lighter"; pose(halo(c), x, y, r / 50, Math.min(1, a)); ctx.globalCompositeOperation = "source-over"; };
    const lotImg = l => { const or = l.c === "or", ge = or ? "or" : p.fragile ? "fragile" : "", c = or ? COULS.or : p.fragile ? "#4FA8A0" : p.froid ? "#3E8FD0" : COULS[l.c || ""]; return image("lot" + c + ge, 40, 40, g => { g.translate(-2, 11); caisseLot(g, c, ge, logoVu); }); };
    const lotA = (l, x, y, k) => { const q = lotImg(l); ctx.drawImage(q, x - 18 * k, y - 31 * k, 40 * k, 40 * k); };
    function peindre(r) {
      const e = Math.min(r, 2.2), f = toile(384 * e, (FH + 16) * e), g = f.getContext("2d"); g.setTransform(e, 0, 0, e, 12 * e, 8 * e); fond(g, p.lieu, FH, e);
      const m = toile(W * e, p.H * e), h = m.getContext("2d"); h.setTransform(e, 0, 0, e, 0, 0); monde(h, p); return { f, m };
    }
    const nuit = p.nuit ? toile(90, 117) : null, Q = proj(p.H / 2), ombre = (x, y, r, a) => { ctx.fillStyle = "rgba(10,2,40," + a + ")"; ctx.beginPath(); ctx.ellipse(x, y - 0.6, r, r * 0.24, 0, 0, 6.3); ctx.fill(); };
    const annoncer = (t, x, y, c, gros) => { bulles.push({ t: 0, m: t, x, y, c: c || Y, g: gros }); if (bulles.length > 5) bulles.shift(); };
    const gerbe = (x, y, n, v, C0, o) => { if (calme) return; for (let i = 0; i < n * (reduit < 1 ? 0.5 : 1); i++) { const a = -Math.PI * Math.random(), w = v * (0.35 + Math.random() * 0.8); bouts.push(Object.assign({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w, t: 0, d: 0.5 + Math.random() * 0.5, c: C0[i % C0.length], l: 2 + Math.random() * 3, r: Math.random() * 6 }, o)); } if (bouts.length > 90) bouts.splice(0, bouts.length - 90); };
    const FETE = [O, Y, P, V, "#7BE0B0", "#FFFFFF"], CAUSES = { bobine: "Bobine d'étiquettes !", film: "Rouleau de film !", chariot: "Chariot !", drone: "Drone d'inventaire !", vapeur: "Vapeur !", glace: "Glaçon !", mousse: "Dans la mousse !", fourche: "Coup de fourches !" };
    const JOUE = {
      saut: () => vib("tic"), pose: e => { gerbe(e.x, e.y, 3, 40, ["rgba(255,255,255,.7)"], { g: 60, d: 0.3 }); }, prise: () => {}, plein: () => annoncer("Trois lots : direction le passe-plat", s.j.x, s.j.y - 84, "#7BE0B0"),
      prend: e => { ondes.push({ x: e.x, y: e.y - 8, t: 0, c: "#FFFFFF" }); vib("ok"); }, prendor: e => { ondes.push({ x: e.x, y: e.y - 8, t: 0, c: Y }); annoncer("Lot d'or en main", e.x, e.y - 50, Y); vib("bravo"); gerbe(e.x, e.y - 12, 14, 120, [Y, "#FFF6C8"]); },
      livre: e => { const c = e.c ? COULS[e.c] : "#7BE0B0"; ondes.push({ x: e.x, y: e.y - 22, t: 0, c, g: 1 }); eclatC = [e.x, e.y - 22, c]; eclatT = horl; annoncer(e.nb > 2 ? "Livraison triple !" : e.nb > 1 ? "Livraison groupée" : "Livré", e.x, e.y - 58, e.nb > 1 ? Y : "#FFFFFF", e.nb > 2); gerbe(e.x, e.y - 24, 10 + e.nb * 9, 170, FETE); vib(e.nb > 2 ? "bravo" : "ok"); },
      or: e => { annoncer("Lot d'or libéré", e.x, e.y - 76, Y, 1); gerbe(e.x, e.y - 24, 30, 210, [Y, "#FFF6C8", "#F2C230"]); }, oree: e => { annoncer("Un lot d'or, pas longtemps !", e.x, e.y - 40, Y); ondes.push({ x: e.x, y: e.y - 8, t: 0, c: Y, g: 1 }); },
      choc: e => { secousse = 0.3; rouge = 1; annoncer(CAUSES[e.cause] || "Aïe", e.x, e.y - 34, "#FFC9B4"); vib("rate"); gerbe(e.x, e.y, 14, 150, e.cause === "glace" ? ["#E8F8FF", "#A8DCF4"] : e.cause === "mousse" ? ["#FFFFFF"] : ["#FFFFFF", Y, "#E9E4F4"]); },
      casse: e => { annoncer("Cassé ! La caisse repart en rayon", e.x, e.y - 18, "#FFC9B4"); gerbe(e.x, e.y + 14, 18, 150, ["#D8FFF8", "#7FE0D4", "#FF9AC4"]); vib("rate"); }, tiede: e => { annoncer("Réchauffé : il retourne au froid", e.x, e.y - 18, "#FFC9B4"); vib("rate"); },
      echelle: e => { annoncer("L'échelle lâche !", e.x, e.y, O); gerbe(e.x, e.y, 14, 90, ["#C99A5C", "#8A5A2C"], { l: 7, d: 0.9 }); vib("coup"); }, cede: e => { gerbe(e.x, e.y, 12, 70, ["#C9F3EC", "#6FB9B4"], { l: 6, d: 0.8 }); vib("coup"); },
      arret: e => { ondes.push({ x: e.x, y: e.y - 12, t: 0, c: "#7BE0B0", g: 1 }); eclatC = [e.x, e.y - 12, "#7BE0B0"]; eclatT = horl; annoncer(e.q > 0.6 ? "Arrêt enclenché : réflexe !" : "Arrêt enclenché", e.x, e.y - 46, e.q > 0.6 ? Y : "#7BE0B0", 1); gerbe(e.x, e.y - 12, 26, 180, ["#7BE0B0", Y, "#FFFFFF"]); vib("boum"); }, vise: () => vib("tic"), frappe: e => { secousse = Math.max(secousse, 0.12); vib("coup"); },
      glace: e => gerbe(e.x, e.y - 3, 7, 80, ["#E8F8FF", "#A8DCF4"], { d: 0.35 }), alerte: () => {}, repeche: () => annoncer("Repêché au sec", s.j.x, s.j.y - 50, "#7BE0B0"),
    };

    /* ----- ce qui bouge ----- */
    function dTapis() {
      for (const q of p.sols) if (q[3] === "tapis") {
        const v = vTapis(s, q), a = Q(0, q[2], 1), d = ((mt * v) % 24 + 24) % 24, sg = Math.sign(v), haut = a[1], y = q[2], f = a[2]; if (haut < y - 2) { ctx.save(); ctx.beginPath(); const x1 = Q(q[0], y, 1)[0], x2 = Q(q[1], y, 1)[0]; ctx.moveTo(q[0], y); ctx.lineTo(q[1], y); ctx.lineTo(x2, haut); ctx.lineTo(x1, haut); ctx.clip(); ctx.fillStyle = "rgba(236,213,103,.5)"; ctx.beginPath(); for (let x = q[0] - 24 + d; x < q[1] + 24; x += 24) { const X = u => 180 + (u - 180) * f, m = (y + haut) / 2, f2 = (1 + f) / 2, Xm = u => 180 + (u - 180) * f2; ctx.moveTo(x, y); ctx.lineTo(Xm(x + sg * 7), m); ctx.lineTo(X(x), haut); ctx.lineTo(X(x + 4), haut); ctx.lineTo(Xm(x + 4 + sg * 7), m); ctx.lineTo(x + 4, y); } ctx.fill(); ctx.restore(); }
        ctx.fillStyle = s.p.inverse && s.t % s.p.inverse > s.p.inverse - 1.2 && Math.floor(horl * 5) % 2 && !calme ? O : Y; ctx.beginPath(); for (let x = q[0] + 14; x < q[1] - 8; x += 44) { const u = x + sg * ((mt * 18) % 8); ctx.moveTo(u + sg * 4, y + 3.3); ctx.lineTo(u - sg * 3, y + 0.8); ctx.lineTo(u - sg * 3, y + 5.8); } ctx.fill();
      }
    }
    function dSolsQuiCedent() {
      p.sols.forEach((q, i) => { if (q[3] !== "cede") return; const e = s.sols[i]; if (e.hs > REG.repareP - 0.5) { const u = REG.repareP - e.hs; ctx.save(); ctx.globalAlpha = 1 - u / 0.5; ctx.translate((q[0] + q[1]) / 2, q[2] + u * u * 260); ctx.rotate(u * 0.9); ctx.fillStyle = "#8FD8D0"; ctx.fillRect(-(q[1] - q[0]) / 2, 0, q[1] - q[0], 5); ctx.restore(); } if (e.hs > 0.5) { ctx.strokeStyle = "rgba(200,255,248,.35)"; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.2; ctx.strokeRect(q[0] + 2, q[2], q[1] - q[0] - 4, 5); ctx.setLineDash([]); return; }
        const b = e.use && !calme ? Math.sin(horl * 60) * 1.4 : 0; ctx.save(); if (e.hs > 0) ctx.globalAlpha = 1 - e.hs * 2; ctx.translate(b, e.use ? 1.5 : 0); tablette(ctx, Q, L, q, { face: "#B9E8E2", dessus: "#E4FFFA", nu: 1, ep: 5 }); ctx.strokeStyle = e.use ? "#C0392B" : "rgba(30,90,110,.65)"; ctx.lineWidth = 1; ctx.beginPath(); for (let x = q[0] + 8; x < q[1] - 8; x += 17) { ctx.moveTo(x, q[2] - 5); ctx.lineTo(x + 5, q[2] - 1); ctx.lineTo(x + 3, q[2] + 4); } ctx.stroke(); for (const x of [q[0] + 3, q[1] - 7]) rect(ctx, "#E8C66C", x, q[2] - 1, 4, 7, 1); ctx.restore(); });
    }
    // La cabine d'un monte-charge et sa lampe, dessinées une fois : quatre cabines à l'écran pesaient sur la cadence.
    const cabine = l => image("cab" + l, l + 24, 92, g => { g.translate(-l / 2, 34); g.fillStyle = "rgba(255,190,110,.12)"; g.fillRect(4, -56, l - 8, 56); for (const u of [3, l - 6]) rect(g, "#C2714A", u, -60, 3, 60); rect(g, "#8A4030", 1, -63, l - 2, 5, 2); rect(g, "#F0A070", 1, -63, l - 2, 1.2, 1); g.globalCompositeOperation = "lighter"; lueur(g, l / 2, -54, 26, "#FFC878", 0.75); g.globalCompositeOperation = "source-over"; cercle(g, "#FFF2C8", l / 2, -57, 2.4); g.strokeStyle = "rgba(240,160,112,.5)"; g.lineWidth = 0.8; g.beginPath(); for (let u = 9; u < l - 8; u += 7) { g.moveTo(u, -24); g.lineTo(u, 0); } g.stroke(); });
    const hors = y => y < cam - 50 || y > cam + VH + 60;                             // hors de vue : pas la peine de dessiner
    function dPlates() {
      s.plates.forEach((q, i) => { const l = p.plates[i].l, x = q.x, y = q.y, v = p.vent; if (y < cam - 60 || y > cam + VH + 60) { if (!v) { ctx.fillStyle = "#1D0D18"; ctx.fillRect(x + l / 2 - 1, cam, 2, Math.max(0, Math.min(VH, y - cam))); } return; }
        if (v) { ligne(ctx, "#C4D0EA", 1.4, x + 4, y, x + l / 2, y - 62, x + l - 4, y); ligne(ctx, "#8E9CC2", 1.6, 0, y - 66, 360, y - 66); cercle(ctx, "#333E60", x + l / 2, y - 65, 5); cercle(ctx, "#C4D0EA", x + l / 2, y - 65, 2.4); }
        else { ctx.fillStyle = "#1D0D18"; const h = Math.max(60, cam - 10); ctx.fillRect(x + l / 2 - 1.2, h, 2.4, Math.max(0, y - 60 - h)); const c = cabine(l); ctx.drawImage(c, x + l / 2 - c.w / 2, y - 34 - c.h / 2, c.w, c.h); }
        tablette(ctx, Q, L, [x, x + l, y], { face: v ? "#EE7A2E" : "#ECB93A", dessus: v ? "#FFD0A8" : "#C9A35C", nu: 1, ep: 7 }); for (let u = 0; u < l - 6; u += 11) quad(ctx, "#2A1638", x + u + 4, y + 1.6, x + u + 9, y + 1.6, x + u + 5, y + 6.4, x + u, y + 6.4);
        if (q.a >= 0) { const w = Math.sign(p.plates[i].arrets[q.vers][1] - q.y), dx = Math.sign(p.plates[i].arrets[q.vers][0] - q.x), r = 1 - q.reste / p.plates[i].pause; ctx.fillStyle = "#7BE0B0"; const X = x + l / 2, Yy = y - 40; ctx.beginPath(); if (w) { ctx.moveTo(X, Yy + w * 6); ctx.lineTo(X - 6, Yy - w * 3); ctx.lineTo(X + 6, Yy - w * 3); } else { ctx.moveTo(X + dx * 6, Yy); ctx.lineTo(X - dx * 3, Yy - 6); ctx.lineTo(X - dx * 3, Yy + 6); } ctx.fill(); rect(ctx, "rgba(10,4,40,.6)", X - 12, Yy + 10, 24, 3, 1.5); rect(ctx, "#7BE0B0", X - 12, Yy + 10, 24 * r, 3, 1.5); } });
    }
    function dEchelles() { p.ech.forEach((e, i) => { if (!e[3]) return; const q = s.ech[i]; if (q.hs > 0.6) { ctx.globalAlpha = 0.5; ctx.setLineDash([3, 6]); ligne(ctx, "#FFD9A0", 1.4, e[0] - 9, e[1], e[0] - 9, e[2]); ligne(ctx, "#FFD9A0", 1.4, e[0] + 9, e[1], e[0] + 9, e[2]); ctx.setLineDash([]); ctx.globalAlpha = 1; texte(ctx, Math.ceil(q.hs) + " s", e[0], (e[1] + e[2]) / 2, 11, "#FFD9A0"); return; } ctx.save(); if (q.use && !calme) ctx.translate(Math.sin(horl * 55) * (0.5 + q.use), 0); if (q.hs > 0) ctx.globalAlpha = 1 - q.hs / 0.6; echelle(ctx, e[0], e[1], e[2], q.use > 0.9 ? "#E07A3E" : "#C99A5C", 1); ctx.restore(); }); }
    function dLots() {
      for (const t of p.trappes) { const c = t[2] ? COULS[t[2]] : "#7BE0B0", va = s.mains.some(l => l === s.or || !t[2] || l.c === t[2]), b = calme ? 0.6 : 0.5 + 0.5 * Math.sin(horl * 4); briller(t[0], t[1] - 20, 34, c, va ? 0.45 + 0.35 * b : 0.2); if (va) { const y = t[1] - 62 - (calme ? 0 : b * 5); ctx.fillStyle = "#1D0B4A"; ctx.beginPath(); ctx.moveTo(t[0], y + 11); ctx.lineTo(t[0] - 11, y - 3); ctx.lineTo(t[0] + 11, y - 3); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(t[0], y + 7.4); ctx.lineTo(t[0] - 7, y - 1); ctx.lineTo(t[0] + 7, y - 1); ctx.fill(); } }
      for (const l of s.lots) {
        if (s.patron) { const act = l.i === s.actif && l.etat === 0, x = l.x, y = l.y, b = calme ? 0.7 : 0.5 + 0.5 * Math.sin(horl * 6); ombre(x, y, 13, 0.4); rect(ctx, "#1D0B4A", x - 11, y - 20, 22, 20, 3); ctx.fillStyle = lin(ctx, 0, y - 19, 0, y, act ? "#FFE27A" : "#6E6A92", act ? "#D9A020" : "#454066"); ctx.beginPath(); ctx.roundRect(x - 9.8, y - 19, 19.6, 18, 2.4); ctx.fill(); if (act) { briller(x, y - 14, 46, O, 0.35 + 0.4 * b); const u = s.actifT, r = 26 - (u * 14) % 14; if (!calme) { ctx.strokeStyle = voile(Y, 0.8); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y - 12, r, 0, 6.3); ctx.stroke(); } } cercle(ctx, "#4A0D10", x, y - 9.6, 6.8, 5.6); cercle(ctx, act ? "#F0503A" : l.etat ? "#3E9B76" : "#7A4550", x, y - 11 + (l.etat ? 2 : 0), 6.4, 5); cercle(ctx, "rgba(255,255,255,.6)", x - 2, y - 13 + (l.etat ? 2 : 0), 1.9, 1.1); if (act) { const yy = y - 34 - (calme ? 0 : b * 4); ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(x, yy + 8); ctx.lineTo(x - 6, yy); ctx.lineTo(x + 6, yy); ctx.fill(); } continue; }
        if (l.etat || hors(l.y)) continue; const b = calme ? 0 : Math.sin(horl * 3 + l.i) * 1.2; ombre(l.x + 1, l.y, 14, 0.42); briller(l.x, l.y - 10, 30, p.fragile ? "#9FFFF0" : l.c === "b" ? "#8FC7FF" : p.froid ? "#BFE8FF" : "#FFC08A", 0.34 + b * 0.06); lotA(l, l.x, l.y - 1 + Math.min(0, b), 1);
      }
      const o = s.or; if (o && o.etat === 0 && (o.t > 4 || calme || Math.floor(horl * 5) % 2)) { const y = o.y - 5 - (calme ? 0 : 3 + 3 * Math.sin(horl * 3.4)); ombre(o.x, o.y, 12, 0.4); briller(o.x, y - 9, 46, Y, 0.75); if (!calme) { ctx.save(); ctx.translate(o.x, y - 9); ctx.rotate(horl * 0.7); ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 6; i++) { ctx.rotate(1.047); quad(ctx, "rgba(255,226,120,.2)", 0, 0, 34, -5, 34, 5); } ctx.restore(); } lotA(o, o.x, y, 1); rect(ctx, "rgba(10,4,40,.6)", o.x - 13, o.y - 38, 26, 3.4, 1.7); rect(ctx, Y, o.x - 13, o.y - 38, 26 * o.t / 26, 3.4, 1.7); }
    }
    const bobImg = film => image("bob" + film + logoVu, 26, 26, g => { cercle(g, "#1D0B4A", 0, 0, 10.4); g.fillStyle = lin(g, -6, -9, 6, 9, film ? "#E4F6FF" : "#FFF2B4", film ? "#7FBCE0" : "#ECC94A", film ? "#3F7FA8" : "#A8801E"); g.beginPath(); g.arc(0, 0, 9.2, 0, 6.3); g.fill(); for (const r of [8, 7]) { g.strokeStyle = film ? "rgba(40,90,130,.35)" : "rgba(120,80,10,.35)"; g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); } cercle(g, "#FFFFFF", 0, 0, 6); if (logoVu) g.drawImage(LOGO, -5.8, -5.8, 11.6, 11.6); else cercle(g, N, 0, 0, 2); });
    function dDangers() {
      const a = s.alerte; if (a) { const x = a[0] ? 347 : 13, y = a[1] - 14, b = calme || Math.floor(horl * 5) % 2; ctx.fillStyle = "#1D0B4A"; ctx.beginPath(); ctx.roundRect(x - 12, y - 13, 24, 26, 5); ctx.fill(); ctx.fillStyle = b ? O : "#7A3A20"; ctx.beginPath(); ctx.moveTo(x + a[2] * 9, y); ctx.lineTo(x - a[2] * 6, y - 9); ctx.lineTo(x - a[2] * 6, y + 9); ctx.fill(); texte(ctx, "!", x - a[2] * 2, y + 0.6, 11, "#1D0B4A"); if (b) briller(x, y, 30, O, 0.6); }
      for (const b of s.bobines) { if (!b.air) { ombre(b.x + 2, b.sol, 10, 0.45); for (let i = 1; i < 4; i++) { ctx.globalAlpha = 0.8 - i * 0.2; const u = b.x - b.d * (6 + i * 7), w = b.sol - 2.4 - (calme ? 0 : Math.abs(Math.sin(horl * 9 + i)) * 1.6); rect(ctx, b.film ? "#BFE6FA" : "#FFFFFF", u - 3.4, w - 1.2, 6.8, 2.6, 0.6); } ctx.globalAlpha = 1; } ctx.save(); ctx.translate(b.x + 3.4, b.y - 1.4); cercle(ctx, b.film ? "#2F6488" : "#8A6414", 0, 0, 9.4); ctx.translate(-3.4, 1.4); ctx.rotate(b.tour); ctx.drawImage(bobImg(b.film ? 1 : 0), -13, -13, 26, 26); ctx.restore(); cercle(ctx, "rgba(255,255,255,.5)", b.x - 4, b.y - 5.4, 2.4, 1.3); }
      (p.chariots || []).forEach(c => { const q = drone([c[0], c[2], c[1], c[2], (c[1] - c[0]) / c[3]], s.t, p.k), x = q.x, y = c[2]; ombre(x, y, 19, 0.5); boite(ctx, Q, x - 15, y - 3, 30, 10, -0.1, 0.5, "#EE7A2E"); quad(ctx, "#2A1638", x - 13, y - 4, x + 13, y - 4, x + 13, y - 6.6, x - 13, y - 6.6); for (const u of [-9, 9]) { cercle(ctx, "#1D0B4A", x + u, y - 3, 3.6); cercle(ctx, "#A79FC8", x + u, y - 3, 1.5); } const e = x + q.d * 12; cercle(ctx, "#FFF6C8", e, y - 9.6, 2.2); briller(e + q.d * 6, y - 8, 26, "#FFE8A0", 0.7); const b = calme || Math.floor(horl * 4) % 2; rect(ctx, "#1D0B4A", x - 3, y - 19, 6, 6, 2); cercle(ctx, b ? "#FFB03A" : "#8A5A20", x, y - 17, 2.6); if (b) briller(x, y - 17, 22, O, 0.55); });
      (p.drones || []).forEach((d, i) => { const q = drone(d, s.t, p.k); if (hors(q.y)) return; const y = q.y + 4 + (calme ? 0 : Math.sin(horl * 5 + i) * 1.4), x = q.x; let sy = null; p.sols.forEach(z => { if (z[2] > q.y && x > z[0] && x < z[1] && (sy === null || z[2] < sy)) sy = z[2]; }); if (sy !== null) ombre(x, sy, 11, 0.3); ctx.save(); ctx.globalCompositeOperation = "lighter"; quad(ctx, lin(ctx, 0, y, 0, y + 20, "rgba(255,80,70,.5)", "rgba(255,80,70,0)"), x - 2, y + 4, x + 2, y + 4, x + 9, y + 20, x - 9, y + 20); ctx.restore(); for (const u of [-13, 13]) { ligne(ctx, "#1D0B4A", 2.6, x, y, x + u, y - 3); cercle(ctx, "rgba(230,240,255,.55)", x + u, y - 6, calme ? 7 : 5 + 3 * Math.abs(Math.sin(horl * 40 + u)), 1.5); rect(ctx, "#1D0B4A", x + u - 1.2, y - 7, 2.4, 5); } cercle(ctx, "#1D0B4A", x, y, 8.6, 6.6); ctx.fillStyle = lin(ctx, 0, y - 6, 0, y + 6, "#F4F3FC", "#8F8AB4"); ctx.beginPath(); ctx.ellipse(x, y, 7.4, 5.5, 0, 0, 6.3); ctx.fill(); cercle(ctx, "#1D0B4A", x + q.d * 2.6, y + 0.6, 3.4); cercle(ctx, "#FF5A48", x + q.d * 2.9, y + 0.6, 2); briller(x + q.d * 3, y, 15, "#FF5A48", 0.6); });
      (p.vapeurs || []).forEach(z => { const e = vapeur(z, s.t * Math.sqrt(p.k)), x = z[0], y = z[1]; rect(ctx, "#1D0B4A", x - 8, y - 5, 16, 6, 2); rect(ctx, "#8FA2D0", x - 6.6, y - 4, 13.2, 3.4, 1); rect(ctx, e === 1 ? "#FFB03A" : e === 2 ? "#FF5A48" : "#7BE0B0", x - 1.6, y - 3.6, 3.2, 2.4, 1); if (e === 1) { for (let i = 0; i < 3; i++) cercle(ctx, "rgba(235,242,255,.5)", x + Math.sin(horl * 20 + i * 2) * 4, y - 8 - i * 4, 2.6); briller(x, y - 6, 22, "#FFB03A", 0.6); } if (e === 2) { const n = reduit < 1 ? 7 : 12; for (let i = 0; i < n; i++) { const u = calme ? i / n : (i / n + horl * 2.6) % 1; ctx.globalAlpha = (1 - u) * 0.72; cercle(ctx, i % 3 ? "#F4F8FF" : "#C9D6F4", x + Math.sin(i * 9 + horl * 7) * (2 + u * 7), y - 5 - u * 46, 4 + u * 9); } ctx.globalAlpha = 1; briller(x, y - 24, 40, "#CFE0FF", 0.4); } });
      for (const q of s.glaces) { const t = q.t > 0, x = q.x + (t && !calme ? Math.sin(horl * 50) * 1.2 : 0), y = t ? q.g[1] + 6 : q.y, k = t ? Math.min(1, 1.2 - q.t) : 1; ctx.fillStyle = L.neige ? "#F4F8FF" : lin(ctx, x - 5, 0, x + 5, 0, "#8FCBEA", "#FFFFFF", "#7FBCE0"); ctx.strokeStyle = "#2A5A8A"; ctx.lineWidth = 1; ctx.beginPath(); if (L.neige) ctx.ellipse(x, y, 9 * k, 6.4 * k, 0, 0, 6.3); else { ctx.moveTo(x - 6 * k, y - 11 * k); ctx.lineTo(x + 6 * k, y - 11 * k); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x, y + 12 * k); ctx.lineTo(x - 2.4, y + 1); ctx.closePath(); } ctx.fill(); ctx.stroke(); if (t) { const b = 0.25 + 0.35 * (1 - q.t); ctx.fillStyle = "rgba(10,2,40," + b + ")"; ctx.beginPath(); ctx.ellipse(q.x, q.g[2] - 1, 13 * (1.1 - q.t * 0.6), 3, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = "#FF8A5A"; ctx.lineWidth = 1.4; ctx.stroke(); } }
    }
    // Le transstockeur : un mât qui court derrière les rayons, une cabine qui vise, des fourches qui sortent vers nous.
    function dPatron(devant) {
      const b = s.patron; if (!b) return; const x = b.x, y = b.y, sonne = b.etat === "sonne", vis = b.etat === "vise", fr = b.etat === "frappe", c = s.reussi ? "#7BE0B0" : sonne ? "#8FC7F0" : vis || fr ? "#FF5A48" : "#FFB03A";
      if (!devant) {
        for (const u of [-15, 15]) { ctx.fillStyle = lin(ctx, x + u - 4, 0, x + u + 4, 0, "#5A2A10", "#FFB45E", "#7A3A14"); ctx.fillRect(x + u - 4, 62, 8, 380); } ctx.strokeStyle = "#B0602A"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 16; i++) { const yy = 66 + i * 24; ctx.moveTo(x - 12, yy); ctx.lineTo(x + 12, yy + 12); ctx.lineTo(x - 12, yy + 24); } ctx.stroke(); rect(ctx, "#3A1C40", x - 26, 58, 52, 9, 3); rect(ctx, "#3A1C40", x - 30, 428, 60, 11, 4);
        const t = sonne && !calme ? Math.sin(horl * 30) * 2 : 0; ctx.save(); ctx.translate(x + t, y - 30); rect(ctx, "#160A34", -31, -26, 62, 46, 7); ctx.fillStyle = lin(ctx, 0, -24, 0, 18, "#F9A24E", "#C2541E"); ctx.beginPath(); ctx.roundRect(-29, -24, 58, 42, 6); ctx.fill(); rect(ctx, "rgba(255,255,255,.4)", -27, -22.4, 54, 2, 1); rect(ctx, "#1D0B4A", -23, -17, 46, 21, 5);
        for (const u of [-11, 11]) { if (sonne) { ligne(ctx, c, 2.4, u - 4, -10.6, u + 4, -2.6); ligne(ctx, c, 2.4, u + 4, -10.6, u - 4, -2.6); } else { const dx = borne((s.j.x - x) / 30, -2.6, 2.6); cercle(ctx, c, u, -6.6, 6.4, vis || fr ? 4.4 : 6.4); cercle(ctx, "#1D0B4A", u + dx, -6.6, 2.6); } } for (let i = 0; i < 5; i++) quad(ctx, i % 2 ? "#1D0B4A" : Y, -26 + i * 11, 9, -15 + i * 11, 9, -18 + i * 11, 15, -29 + i * 11, 15); cercle(ctx, c, 0, -29, 4.6); ctx.restore(); briller(x, y - 58, 34, c, 0.8); briller(x, y - 36, 54, c, 0.35); return;
      }
      if (vis) { const u = 0.35 + 0.3 * (calme ? 1 : Math.sin(horl * 14)); ctx.fillStyle = "rgba(255,70,50," + u + ")"; ctx.fillRect(x - 78, y - 20, 156, 20); ctx.strokeStyle = "#FFD0C0"; ctx.setLineDash([7, 5]); ctx.lineWidth = 1.6; ctx.strokeRect(x - 78, y - 20, 156, 20); ctx.setLineDash([]); texte(ctx, "SAUTEZ OU FILEZ", x < 90 ? 90 : x > 270 ? 270 : x, y - 28, 9, "#FFE2D8"); }
      if (fr) { const u = doux((0.34 - b.t) / 0.1); for (let i = 0; i < 6; i++) { const X = x - 66 + i * 26.4; quad(ctx, "#1D0B4A", X - 5, y - 13, X + 5, y - 13, X + 7, y - 13 + 13 * u, X - 7, y - 13 + 13 * u); quad(ctx, lin(ctx, X - 6, 0, X + 6, 0, "#A9A4C8", "#FFFFFF", "#8A84B0"), X - 3.6, y - 12, X + 3.6, y - 12, X + 5.4, y - 13 + 12 * u, X - 5.4, y - 13 + 12 * u); } rect(ctx, "#1D0B4A", x - 78, y - 20, 156, 9, 2); rect(ctx, "#F9A24E", x - 76.6, y - 18.8, 153, 6.6, 1.6); }
    }
    function dMousse() {
      const y = maree(s, s.t); if (y > p.H - 20 && y >= p.maree.bas - 1) return; const n = calme ? 0 : horl, haut = Math.max(y, cam - 20); ctx.fillStyle = lin(ctx, 0, y, 0, y + 120, "rgba(250,255,255,.94)", [0.3, "rgba(190,236,244,.86)"], "rgba(90,180,205,.84)"); ctx.fillRect(0, haut, 360, p.H - haut); for (let i = 0; i < 30; i++) { const x = i * 12.6 - 3, r = 9 + (i * 7 % 6), yy = y + 2 + Math.sin(n * 1.6 + i) * 2.4; cercle(ctx, "#FFFFFF", x, yy, r); } for (let i = 0; i < 24; i++) { const x = (i * 53.7) % 360, yy = y + 14 + (i * 31 % 90), r = 3 + i % 5; if (yy > p.H) continue; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, yy + Math.sin(n + i) * 2, r, 0, 6.3); ctx.stroke(); cercle(ctx, "rgba(255,255,255,.7)", x - r * 0.3, yy - r * 0.3 + Math.sin(n + i) * 2, r * 0.25); }
    }
    function dJoueur() {
      const j = s.j; if (clos && !s.reussi && s.casques <= 0) s.etourdi = 1; const sonne = s.etourdi > 0, va = j.etat === "ech" ? s.cmd.gy : s.cmd.gx; let sy = j.y; if (j.etat === "air") { sy = 1e9; p.sols.forEach((q, i) => { if (q[2] >= j.y - 1 && tient(s, i, j.x, 0)) sy = Math.min(sy, q[2]); }); } if (j.etat !== "ech" && sy < 1e8) { const d = Math.min(1, (sy - j.y) / 80); ombre(j.x + 2, sy, 11 - 5 * d, 0.5 - 0.3 * d); }
      briller(j.x, j.y - 22, 36, L.contre, 0.24); if (s.abri > 0 && !sonne && !clos) { ctx.strokeStyle = voile("#BFE8FF", 0.5 + 0.3 * (calme ? 0 : Math.sin(horl * 8))); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(j.x, j.y - 20, 17, 27, 0, 0, 6.3); ctx.stroke(); }
      ctx.save(); ctx.translate(j.x, j.y - 1); if (s.abri > 0 && !sonne && !clos) ctx.globalAlpha = 0.72; perso(ctx, { m: j.pas * 15, va: !!va && !sonne, vu: j.vu, air: j.etat === "air" && s.t > 0 ? j.vy < 0 ? -1 : 1 : 0, ech: j.etat === "ech", porte: s.mains.length > 0 || clos && s.reussi, sonne, contre: L.contre, casque: s.casques > 1 ? Y : O, logo: logoVu, lampe: p.nuit, cligne: horl % 3.4 < 0.12 }); ctx.restore();
      const bal = calme ? 0 : Math.sin(j.pas * 15) * (va ? 0.9 : 0); s.mains.forEach((l, i) => { const y = j.y - 41 - i * 11.6, x = j.x + bal * (i + 1) * 0.6; lotA(l, x - 1, y, 0.68); if (p.froid && l !== s.or) { const u = 1 - l.chaud; rect(ctx, "#1D0B4A", x + 11, y - 11, 4.4, 11, 2); rect(ctx, u > 0.35 ? "#8FE0FF" : "#FF7A4A", x + 12, y - 1 - 9 * u, 2.4, 9 * u, 1); } });
      if (sonne) for (let i = 0; i < 3; i++) { const a = (calme ? 0 : horl * 6) + i * 2.1; texte(ctx, "✦", j.x + Math.cos(a) * 14, j.y - 47 + Math.sin(a) * 4, 10, Y); }
      if (p.nuit && !sonne) { ctx.save(); ctx.globalCompositeOperation = "lighter"; const x = j.x + j.vu * 7, y = j.y - 38; quad(ctx, lin(ctx, x, 0, x + j.vu * 120, 0, "rgba(255,240,190,.34)", "rgba(255,240,190,0)"), x, y - 2, x + j.vu * 120, y - 30, x + j.vu * 120, y + 46, x, y + 3); ctx.restore(); }
    }
    function dNuit() {
      const g = nuit.getContext("2d"), e = 0.25; g.setTransform(e, 0, 0, e, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, VH); g.fillStyle = "rgba(3,4,26,.76)"; g.fillRect(0, 0, W, VH); g.globalCompositeOperation = "destination-out"; const trou = (x, y, r, a) => { const q = g.createRadialGradient(x, y - cam, r * 0.1, x, y - cam, r); q.addColorStop(0, "rgba(0,0,0," + a + ")"); q.addColorStop(0.5, "rgba(0,0,0," + a * 0.7 + ")"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - cam - r, 2 * r, 2 * r); };
      const j = s.j; trou(j.x, j.y - 24, 104, 1); trou(j.x + j.vu * 66, j.y - 26, 92, 0.95); s.lots.forEach(l => { if (!l.etat) trou(l.x, l.y - 8, 30, 0.75); }); p.trappes.forEach(t => trou(t[0], t[1] - 22, 54, 0.9)); if (s.or && !s.or.etat) trou(s.or.x, s.or.y - 12, 58, 1); s.bobines.forEach(b => trou(b.x, b.y, 24, 0.6)); p.vapeurs.forEach(z => trou(z[0], z[1] - 18, vapeur(z, s.t * Math.sqrt(p.k)) ? 46 : 18, 0.7)); if (s.alerte) trou(s.alerte[0] ? 350 : 10, s.alerte[1] - 12, 44, 0.9); if (horl - eclatT < 0.6 && eclatC) trou(eclatC[0], eclatC[1], 220, 1 - (horl - eclatT) / 0.6); if (clos && s.reussi) { g.fillStyle = "rgba(0,0,0," + doux(tFin * 1.6) + ")"; g.fillRect(0, 0, W, VH); }
      ctx.drawImage(nuit, 0, cam, W, VH);
    }
    // L'air du lieu : poussière dans le soleil, givre, étincelles, neige, vent.
    for (let i = 0; i < 46; i++) poudre.push([Math.random() * 360, Math.random() * VH, 0.4 + Math.random()]);
    function dAir(dt) {
      const ne = !!L.neige, w = vent(s, s.t), n = calme ? 0 : reduit < 1 ? 16 : ne ? 46 : 26, c = ne ? "#FFFFFF" : p.froid ? "#EFFAFF" : p.lieu === "mousse" ? "#FFFFFF" : L.contre; ctx.fillStyle = c; for (let i = 0; i < n; i++) { const q = poudre[i]; q[1] += (ne ? 34 : p.lieu === "mousse" ? -9 : p.froid ? 12 : -4) * q[2] * dt; q[0] += (Math.sin(horl * 0.7 + i) * 6 + w.f * 210 * q[2]) * dt; if (q[1] > VH) q[1] = 0; if (q[1] < 0) q[1] = VH; if (q[0] > 362) q[0] = -2; if (q[0] < -2) q[0] = 362; ctx.globalAlpha = (ne ? 0.85 : 0.5) * (0.5 + 0.5 * Math.sin(horl * 1.6 + i * 2)) + (ne ? 0.1 : 0); const r = ne ? 1 + q[2] * 1.5 : 0.7 + q[2] * 0.8; ctx.fillRect(q[0], q[1] + cam, r + Math.abs(w.f) * 9 * q[2], r); } ctx.globalAlpha = 1;
      if (w.a) { const y = cam + 18, b = w.a === 2 || Math.floor(horl * 4) % 2 || calme; if (b) { ctx.fillStyle = "rgba(18,6,54,.82)"; ctx.beginPath(); ctx.roundRect(104, y - 12, 152, 24, 12); ctx.fill(); texte(ctx, w.d > 0 ? w.a === 2 ? "rafale  →" : "le vent se lève  →" : w.a === 2 ? "←  rafale" : "←  le vent se lève", 180, y, 12, w.a === 2 ? "#FFFFFF" : Y); } }
      if (p.maree) { const m = p.maree, u = (s.t % m.T) / m.T; if (u > 0.32 && u < 0.62 && !clos && (calme || Math.floor(horl * 4) % 2)) { const y = cam + 18; ctx.fillStyle = "rgba(18,6,54,.82)"; ctx.beginPath(); ctx.roundRect(110, y - 12, 140, 24, 12); ctx.fill(); texte(ctx, "la mousse monte ↑", 180, y, 12, "#BFF4FF"); } }
      if (reduit === 1 && (p.lieu === "froid" || p.lieu === "cage")) { ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) pose(halo(p.froid ? "#9FD8F4" : "#C06A3A"), 60 + i * 120 + (calme ? 0 : Math.sin(horl * 0.3 + i * 2) * 40), p.H - 24, 2.2, 0.16); ctx.globalCompositeOperation = "source-over"; }
    }
    function reperes() {                                                           // plan plus haut que l'écran : des flèches vers ce qui est hors de vue
      if (!haute) return; const vus = {}; const dire = (x, y, c) => { const h = y - 20 < cam + 4, b = y - 10 > cam + VH; if (!h && !b) return; const cl = (h ? "h" : "b") + Math.round(x / 26); if (vus[cl]) return; vus[cl] = 1; const Yy = h ? cam + 13 : cam + VH - 13, d = h ? -1 : 1; ctx.fillStyle = "rgba(18,6,54,.8)"; ctx.beginPath(); ctx.arc(x, Yy, 9.5, 0, 6.3); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, Yy + d * 6); ctx.lineTo(x - 5.6, Yy - d * 3.4); ctx.lineTo(x + 5.6, Yy - d * 3.4); ctx.fill(); };
      if (s.or && !s.or.etat) dire(s.or.x, s.or.y, Y); if (s.mains.length) p.trappes.forEach(t => dire(t[0], t[1], "#7BE0B0")); s.lots.forEach(l => { if (!l.etat) dire(l.x, l.y, "#FF8A6A"); });
    }

    /* ----- bandeau, commandes, fiche, bilan ----- */
    function bandeau() {
      ctx.fillStyle = lin(ctx, 0, 0, 0, HUD, "#2F0C80", "#1B0550"); ctx.fillRect(0, 0, W, HUD); ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(0, 0, W, 1);
      for (let i = 0; i < s.casquesMax; i++) { const x = 17 + i * 21, on = i < s.casques, c = on ? s.casques === 1 ? O : Y : "#4A2F94"; ctx.fillStyle = on ? "#120334" : "#26076D"; ctx.beginPath(); ctx.ellipse(x, 21, 9, 9, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = on ? lin(ctx, x - 8, 0, x + 8, 0, teinte(c, -0.35), c, teinte(c, 0.5)) : c; ctx.beginPath(); ctx.ellipse(x, 20.4, 7.6, 7.4, 0, Math.PI, 0); ctx.fill(); rect(ctx, on ? teinte(c, -0.25) : "#3A2080", x - 1.4, 12, 2.8, 8, 1.2); rect(ctx, on ? teinte(c, -0.2) : "#3A2080", x - 8.4, 20, 19, 3, 1.5); }
      const n = p.quota, l = Math.min(15, 122 / n), x0 = 192 - n * l / 2; for (let i = 0; i < n; i++) { const x = x0 + i * l + l / 2, on = i < s.faits, en = !s.patron && i < s.faits + s.mains.filter(z => z !== s.or).length; rect(ctx, "#120334", x - 5.6, 8, 11.2, 12, 2.4); rect(ctx, on ? "#7BE0B0" : en ? Y : "#4A2F94", x - 4.4, 9.2, 8.8, 9.6, 1.6); if (on) ligne(ctx, "#0C3A2A", 1.8, x - 2.4, 14, x - 0.6, 16, x + 2.8, 11.6); } texte(ctx, s.faits + " sur " + n + (s.patron ? " arrêts" : s.mains.length ? " · " + s.mains.length + " en main" : " livrés"), 192, 28, 9.4, "#D9CCFA");
      const r = Math.ceil(s.reste), pr = r <= 10 && !clos; texte(ctx, r + " s", 352, 17, pr ? 21 : 19, pr ? "#FF8A5A" : "#FFFBF2", "right"); if (s.orPts) { rect(ctx, COULS.or, 283, 9, 14, 12, 2); rect(ctx, "#FFF6C8", 283, 9, 14, 3, 1); }
      rect(ctx, "rgba(255,255,255,.16)", 8, 34, 344, 3.4, 1.7); rect(ctx, pr ? O : "#7BE0B0", 8, 34, 344 * borne(s.reste / p.duree, 0, 1), 3.4, 1.7);
    }
    function manette() {
      if (!tactile) return; const y0 = HUD + VH; ctx.fillStyle = lin(ctx, 0, y0, 0, H, "#1B0550", "#2F0C80"); ctx.fillRect(0, y0, W, MAIN); rect(ctx, "rgba(255,255,255,.16)", 0, y0, W, 1.4);
      const X = pad ? borne(pad.x, 48, 150) : PX, c = s.cmd; ctx.fillStyle = "#12033A"; ctx.beginPath(); ctx.arc(X, PY + 2, 47, 0, 6.3); ctx.fill(); ctx.fillStyle = lin(ctx, 0, PY - 46, 0, PY + 46, "#5B3FB4", "#341280"); ctx.beginPath(); ctx.arc(X, PY, 45, 0, 6.3); ctx.fill(); for (const [dx, dy, on] of [[1, 0, c.gx > 0], [-1, 0, c.gx < 0], [0, -1, c.gy < 0], [0, 1, c.gy > 0]]) { ctx.save(); ctx.translate(X + dx * 32, PY + dy * 32); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = on ? Y : "#B9A6F0"; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -8); ctx.lineTo(-4, 8); ctx.closePath(); ctx.fill(); ctx.restore(); }
      const kx = X + c.gx * 11, ky = PY + c.gy * 11; cercle(ctx, "rgba(10,2,40,.5)", kx + 1, ky + 4, 19); ctx.fillStyle = lin(ctx, 0, ky - 18, 0, ky + 18, "#F6EFC0", Y, "#B99A2E"); ctx.beginPath(); ctx.arc(kx, ky, 18, 0, 6.3); ctx.fill(); cercle(ctx, "rgba(255,255,255,.55)", kx - 5, ky - 8, 6, 3.4);
      const b = horl - sautT < 0.14 ? 3 : 0; cercle(ctx, "#12033A", 286, PY + 5, 42, 41); cercle(ctx, "#8A3A10", 286, PY + 3, 39); ctx.fillStyle = lin(ctx, 0, PY - 38, 0, PY + 36, "#FFB27A", O, "#C9551C"); ctx.beginPath(); ctx.arc(286, PY - 2 + b, 38, 0, 6.3); ctx.fill(); cercle(ctx, "rgba(255,255,255,.35)", 280, PY - 24 + b, 20, 7); texte(ctx, "SAUT", 286, PY + b, 17, "#26076D");
    }
    const cadre = (x, y, w, h, c) => { ctx.fillStyle = "rgba(18,4,56,.94)"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.strokeStyle = c || Y; ctx.lineWidth = 2; ctx.stroke(); };
    function dFiche() {
      ctx.fillStyle = "rgba(10,2,40,.5)"; ctx.fillRect(0, HUD, W, VH); const y0 = HUD + 24; cadre(16, y0, 328, 420); texte(ctx, "Trois lots, un passe-plat", 180, y0 + 26, 19, Y);
      const V0 = [["Ramassez", ["Passez dessus : trois", "lots au plus en main"], () => { ctx.translate(0, 3); ctx.scale(0.86, 0.86); ctx.save(); ctx.translate(0, 28); perso(ctx, { m: horl * 9, va: 1, vu: 1, porte: 1, contre: "#FFD890", casque: Y, logo: logoVu }); ctx.restore(); for (let i = 0; i < 3; i++) lotA({ c: "" }, 0, -15 - i * 11.6, 0.68); }], ["Montez", ["Poussez vers le haut", "au pied de l'échelle"], () => { echelle(ctx, 0, 28, -22, "#C9CDE0"); ctx.save(); ctx.translate(0, 18); perso(ctx, { m: horl * 9, va: 1, vu: 1, ech: 1, contre: "#FFD890", casque: Y, logo: logoVu }); ctx.restore(); }], ["Sautez", ["Par-dessus ce qui roule :", "un choc coûte un casque"], () => { const u = calme ? 0.5 : horl * 0.7 % 1; ctx.save(); ctx.translate(-4, 26 - Math.sin(u * Math.PI) * 28); perso(ctx, { m: 0, va: 0, vu: 1, air: u < 0.5 ? -1 : 1, contre: "#FFD890", casque: Y, logo: logoVu }); ctx.restore(); ctx.save(); ctx.translate(30 - u * 60, 17); ctx.rotate(-u * 6); ctx.drawImage(bobImg(0), -13, -13, 26, 26); ctx.restore(); }], ["Livrez", ["Au passe-plat, avant", "la fin du chrono"], () => { ctx.save(); ctx.translate(8, 28); rect(ctx, "#3E9B76", -20, -48, 40, 48, 6); rect(ctx, "#1A0A44", -14, -38, 28, 38, 3); ctx.restore(); briller(8, 6, 34, "#7BE0B0", 0.6); lotA({ c: "" }, 6, 26, 0.9); }]];
      V0.forEach((v, i) => { const x = 26 + (i % 2) * 156, y = y0 + 44 + (i >> 1) * 134; rect(ctx, "rgba(255,255,255,.08)", x, y, 152, 126, 12); ctx.save(); ctx.translate(x + 76, y + 40); v[2](); ctx.restore(); texte(ctx, (i + 1) + ". " + v[0], x + 76, y + 82, 14, "#7BE0B0"); texte(ctx, v[1][0], x + 76, y + 98, 11, "#FFFBF2"); texte(ctx, v[1][1], x + 76, y + 112, 11, "#FFFBF2"); });
      texte(ctx, "Pour scorer plus : livrer par trois, attraper le lot d'or,", 180, y0 + 322, 11.4, Y); texte(ctx, "finir vite, garder tous ses casques", 180, y0 + 337, 11.4, Y); texte(ctx, tactile ? "Pouce gauche : bouger. Côté droit : sauter." : "Flèches : bouger. Espace : sauter.", 180, y0 + 356, 11.4, "#D9CCFA"); rect(ctx, Y, 82, y0 + 370, 196, 38, 19); texte(ctx, ficheT < 0.6 ? "…" : tactile ? "Touchez pour partir" : "Cliquez pour partir", 180, y0 + 390, 15.5, N);
    }
    function dBilan() {
      const u = calme ? 1 : doux(tFin / 0.25), n = bilan.length, h = 74 + n * 19, y = HUD + 150; ctx.globalAlpha = u; cadre(48, y, 264, h, s.reussi ? "#7BE0B0" : O); texte(ctx, s.reussi ? s.patron ? "Transstockeur à l'arrêt !" : "Tournée bouclée !" : s.panne === "temps écoulé" ? "Temps écoulé" : "Plus de casque", 180, y + 26, 20, s.reussi ? "#7BE0B0" : O); bilan.forEach((b, i) => { if (!calme && tFin < 0.25 + i * 0.16) return; texte(ctx, b[0], 66, y + 53 + i * 19, 12.4, "#FFFBF2", "left"); texte(ctx, b[1], 294, y + 53 + i * 19, 13, Y, "right"); }); ctx.globalAlpha = 1;
    }

    function dessiner(dt) {
      const r = cv.width / W; if (!LOGO.complete && horl < 0.8 && !couches) { ctx.fillStyle = L.ciel; ctx.fillRect(0, 0, W, H); return; }
      if (logoOk() !== logoVu) { logoVu = logoOk(); rC = 0; for (const k in sprites) if (/^(lot|bob)/.test(k)) delete sprites[k]; } if (!couches || Math.abs(r - rC) > 0.01 && !(reduit < 1)) { couches = peindre(r); rC = r; for (const k in sprites) delete sprites[k]; }
      const but = borne(s.j.y - VH * 0.56, 0, p.H - VH); cam += (but - cam) * Math.min(1, dt * 5); px += ((calme ? 0 : (s.j.x - 180) / 180) - px) * Math.min(1, dt * 3);
      ctx.fillStyle = L.ciel; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.beginPath(); ctx.rect(0, HUD, W, VH); ctx.clip(); ctx.translate(0, HUD); if (secousse > 0 && !calme) ctx.translate(Math.sin(horl * 71) * secousse * 12, Math.cos(horl * 63) * secousse * 8);
      const fy = haute ? cam / (p.H - VH) * (FH - VH) : 0; ctx.drawImage(couches.f, -12 - px * 9, -8 - fy, 384, FH + 16);
      ctx.translate(0, -cam); dPatron(false); { const m = couches.m, e = m.width / W, y = Math.min(cam * e, m.height - 1), h = Math.min(VH * e, m.height - y); ctx.drawImage(m, 0, y, m.width, h, 0, cam, W, h / e); }
      dTapis(); dSolsQuiCedent(); dEchelles(); dPlates(); dLots(); dDangers(); dPatron(true); dJoueur(); if (p.maree) dMousse(); if (nuit) dNuit(); dAir(dt);
      if (eclatC && horl - eclatT < 0.7) { const u = 1 - (horl - eclatT) / 0.7; briller(eclatC[0], eclatC[1], 180, eclatC[2], u * (calme ? 0.22 : 0.5)); briller(eclatC[0], eclatC[1], 44, "#FFFFFF", u * (calme ? 0.15 : 0.32)); }
      for (const o of ondes) { const u = o.t / 0.5; ctx.globalAlpha = 1 - u; ctx.strokeStyle = o.c; ctx.lineWidth = 3 * (1 - u) + 0.6; ctx.beginPath(); ctx.arc(o.x, o.y, 8 + u * (o.g ? 60 : 26), 0, 6.3); ctx.stroke(); } ctx.globalAlpha = 1;
      for (const b of bouts) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - b.t / b.d); ctx.translate(b.x, b.y); ctx.rotate(b.r + b.t * 6); ctx.fillStyle = b.c; ctx.fillRect(-b.l / 2, -b.l / 3, b.l, b.l * 0.66); ctx.restore(); }
      if (attente > 0 && !fiche && !clos) { const y = s.j.y - 74; ctx.fillStyle = "rgba(18,4,56,.9)"; ctx.beginPath(); ctx.roundRect(borne(s.j.x - 84, 6, 186), y - 15, 168, 30, 15); ctx.fill(); texte(ctx, s.patron ? "Visez le bouton allumé" : "Repérez les lots, puis partez", borne(s.j.x, 90, 270), y, 11.6, Y); }
      ctx.lineJoin = "round"; for (const b of bulles) { const u = b.t / 1.3, z = b.g ? 18 : 13.5; ctx.globalAlpha = u > 0.75 ? (1 - u) / 0.25 : 1; ctx.font = "800 " + z + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const m = ctx.measureText(b.m).width / 2 + 5, x = borne(b.x, m, W - m), y = Math.max(cam + (p.vent || p.maree ? 44 : 16), b.y - (calme ? 0 : u * 22)); ctx.strokeStyle = "#160534"; ctx.lineWidth = 4.6; ctx.strokeText(b.m, x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, x, y); } ctx.globalAlpha = 1; reperes();
      ctx.translate(0, cam); if (rouge > 0) { const v = ctx.createRadialGradient(180, VH / 2, 120, 180, VH / 2, 330); v.addColorStop(0, "rgba(216,64,43,0)"); v.addColorStop(1, "rgba(216,64,43," + rouge * (calme ? 0.25 : 0.6) + ")"); ctx.fillStyle = v; ctx.fillRect(-9, -9, 378, VH + 18); }
      ctx.restore(); bandeau(); manette(); if (fiche) dFiche(); if (clos) dBilan();
    }
    function finir() {
      clos = true; oubli(); const q = parts(s), c = coef(p.n), ar = v => "+" + Math.round(v * c / 10) * 10, d = []; vib(s.reussi ? "bravo" : "fin"); mem.reserve = s.reussi && !s.chocs ? 1 : 0;
      bilan.push([s.patron ? pl(s.faits, "arrêt enclenché", "arrêts enclenchés") : pl(s.faits, "lot livré", "lots livrés"), ar(q.base)]); if (q.groupe >= 1) bilan.push([s.patron ? "Réflexe" : "Livraisons groupées", ar(q.groupe)]); if (q.or) bilan.push(["Lot d'or", ar(q.or)]); if (q.temps >= 5) bilan.push(["Temps gagné, " + Math.ceil(s.reste) + " s", ar(q.temps)]); if (q.propre) bilan.push([s.chocs ? "Un seul choc" : "Sans choc", ar(q.propre)]); if (mem.reserve) bilan.push(["Casque de réserve gagné", ""]);
      if (s.reussi) gerbe(180, cam + 170, 60, 260, FETE, { d: 1.2 });
      if (!s.reussi) d.push(s.panne); d.push(bilan[0][0] + " sur " + p.quota); if (s.triples) d.push(pl(s.triples, "livraison triple", "livraisons triples")); if (s.or1) d.push("lot d'or"); d.push(s.chocs ? pl(s.chocs, "choc", "chocs") : "sans choc"); if (s.reussi) d.push(Math.ceil(s.reste) + " s d'avance"); if (mem.reserve) d.push("casque de réserve gagné"); const t = d.join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: t.charAt(0).toUpperCase() + t.slice(1), stats: { lots: s.patron ? 0 : s.faits, triples: s.triples, ors: s.or1, parfaits: s.reussi && !s.chocs ? 1 : 0, patrons: s.patron && s.reussi ? 1 : 0 } }); }, 2400);
    }
    const jouerEv = () => { for (const e of s.evts) if (JOUE[e.k]) JOUE[e.k](e); s.evts.length = 0; };
    const arret = boucle(dt => {
      horl += dt; mt += clos || fiche || attente > 0 ? 0 : dt; secousse -= dt; rouge = Math.max(0, rouge - dt * 2.2);
      // Appareil à la peine : moins de grains, puis un canevas moins fin, sans que le joueur ait rien à régler.
      if (horl > 1) { if (dt > 0.03) lent += dt > 0.045 ? 3 : 1; else if (lent > 0) lent -= 0.25; if (lent > 36 && reduit > 0.45 && couches) { lent = 0; reduit = reduit === 1 ? 0.75 : 0.45; const m = reduit > 0.6 ? 1.5 : 1.15; for (const k of ["f", "m"]) { const a = couches[k], u = m / (a.width / (k === "f" ? 384 : W)); if (u < 0.95) { const c = toile(a.width * u, a.height * u); c.getContext("2d").drawImage(a, 0, 0, c.width, c.height); couches[k] = c; } } for (const k in sprites) delete sprites[k]; } }
      if (reduit < 1) { const m = Math.max(1, (reduit > 0.6 ? 1.5 : 1.15)); if (cv.width / W > m + 0.01) { const h = cv.height / cv.width; cv.width = Math.round(W * m); cv.height = Math.round(W * m * h); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
      if (fiche) ficheT += dt; else if (clos) tFin += dt; else if (couches) { if (attente > 0) attente -= dt; else { pas(s, dt); jouerEv(); const v = score(s); if (v !== dernier && !s.fini) { dernier = v; if (opt.onScore) try { opt.onScore(v); } catch (e) {} } if (s.fini) { finir(); if (opt.onScore) try { opt.onScore(score(s)); } catch (e) {} } } }
      for (const L0 of [bulles, ondes, bouts]) for (const o of L0) o.t += dt; for (const b of bouts) { b.vy += (b.g === undefined ? 420 : b.g) * dt; b.x += b.vx * dt; b.y += b.vy * dt; } while (bulles.length && bulles[0].t > 1.3) bulles.shift(); while (ondes.length && ondes[0].t > 0.5) ondes.shift(); for (let i = bouts.length - 1; i >= 0; i--) if (bouts[i].t > bouts[i].d) bouts.splice(i, 1);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); }; stop.partie = s; stop.vue = () => ({ cam, reduit, attente, fiche, clos, H, HUD, tactile }); return stop;
  }
  PharmacoArcadeNiveaux.etageres = { stats: [{ cle: "lots", nom: "Lots livrés" }, { cle: "triples", nom: "Livraisons triples" }, { cle: "ors", nom: "Lots d'or" }, { cle: "parfaits", nom: "Niveaux sans choc" }, { cle: "patrons", nom: "Transstockeurs arrêtés" }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; }, jouer, _coeur: coeur };
})();
if (typeof module !== "undefined" && module.exports) module.exports = PharmacoArcadeNiveaux.etageres._coeur;
