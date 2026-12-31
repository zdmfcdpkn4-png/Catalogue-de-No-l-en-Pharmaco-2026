/* Le basket du pilulier, version salle d'arcade : douze lieux, puis un circuit qui durcit. Contrat : outils/arcade/CONTRAT.md, finition : outils/arcade/FINITION.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Un seul geste, quatre réglages. Le doigt posé, le joueur fléchit puis saute ; glisser à gauche ou à droite règle le côté, glisser vers le haut ou le bas la profondeur ;
   l'endroit où l'on appuie (tendu, normal, cloche) choisit la hauteur ; lever au sommet du saut donne la juste puissance. Un toucher très bref : la feinte.
   Un niveau est un parcours écrit : les mêmes tirs, dans le même ordre, pour tout le monde. Un geste juste rentre toujours.
   Tout est placé en mètres, dans un vrai espace : joueur, ballon, arceau, planche, défenseurs ; le dessin ne fait que projeter.
   Le cœur (règles, trajectoires, chocs) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/basket-etalon.js).
   Repère : le centre de l'arceau est à la verticale de l'origine, y monte, z va du panneau vers le terrain. */
(() => {
  const { W, monter, boucle, texte, trait, vib, N, C, Y, O, P: ROSE, V, G, R: ROUGE, B } = PharmacoSocle;
  const { picto } = PharmacoSocle;
  const H = 620, PAS = 1 / 240;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const milliers = v => String(v).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le cœur ================= */
  // r : ballon ; hp : hauteur de l'arceau ; y0, lat, av : où le ballon quitte la main, pieds au sol (hauteur, côté du bras, vers l'avant) ; arcs : cambrure du tir tendu, normal, en cloche.
  // eA, eP, eS : rebond sur l'arceau, la planche, le sol ; frot : part du glissement rendue en rotation à chaque choc.
  // saut : hauteur du saut ; monte : secondes de l'envol au sommet ; chute : le joueur retombe tant de secondes après le sommet ; bref : en dessous, c'est une feinte ;
  // part : le bras finit de se tendre avant que le ballon parte ; gain : mètres de visée par pixel glissé, dans les deux sens, après une zone morte (mort) ; ralenti : [demi-durée, allure du monde], au dernier tir et au dunk seulement.
  // part1, tempsMax, vite, fin : les parts du score (points au-dessus de l'objectif, temps gardé, précision moyenne des lâchers, qui départage deux joueurs au même total).
  // pile, coeur : part du vert, au milieu (et borne en s), et écart de visée (m) sous lesquels le lâcher est « pile » : un point de plus, et le multiplicateur monte (multPas, jusqu'à multMax) ; juge : le jugement se recentre sur le retard habituel du doigt [gestes retenus, part, borne en s].
  // hc, cy : hauteur de la caméra et ligne d'horizon ; elan, course : vitesse du tir en course (m/s) et dérive de la visée ; vol : durée d'une passe, reprise : fenêtre pour sauter avant qu'elle arrive ; finT : secondes du dernier tir.
  const REG = {
    g: 9.81, r: 0.12, hp: 3.05, y0: 2.3, lat: 0.1, av: 0.28, arcs: [0.75, 1.3, 2.05], eA: 0.5, eP: 0.66, eS: 0.74, frot: 0.22,
    saut: 0.48, monte: 0.34, chute: 0.42, bref: 0.18, part: 0.06, gain: 0.022, mort: 4, ralenti: [0.13, 0.5], hc: 2, cy: 304, recharge: 0.95, vols: 3, trois: 6.2, feu: 3, cinq: 5,
    attente: 2.6, dep: 0.65, multMax: 3, multPas: 0.25, multPile: 0.5, multRate: 0.5, pile: [0.42, 0.034], coeur: 0.12, juge: [6, 0.7, 0.07], part1: 1.175, fin: 0.06, tempsMax: 0.15, vite: 0.36, ph: 0.9, pb: 2.92, pt: 3.97, ep: 0.05, dunkH: 1.02, dunkM: 0.5, elan: 1.05, course: 0.36, vol: 1, reprise: 0.4, finT: 7,
    esquive: 0.3,
  };
  // Les situations d'une étape, une lettre chacune : b la planche allumée (double), o le dernier ballon en or (double), r le panier roule, m une pile de cartons à lober, l une gaine basse sous laquelle passer,
  // a un monte-charge qui monte et descend, c un contreur, k un tir en course, p une passe à reprendre, v le vent, d une contre-attaque (dunk en esquivant).
  // Les niveaux. E : les étapes, [angle, distance, ballons, situations] ; q : part des points d'un parcours parfait à atteindre ; tA : instant du sommet après l'appui [de, à] ; gv, go : demi-largeurs du vert et de l'orange, en secondes ;
  // va, vo : les mêmes pour la visée, en mètres ; off : écart de côté au départ [de, à] ; ap : part de la trajectoire montrée ; loupe : instant (s avant le sommet) où la loupe de visée s'efface, 9 jamais ;
  // prof : la profondeur se règle ; arcs : la hauteur se choisit ; g, froid ; rival : son nom ; corde : l'avance qui met la corde au bout ; conseil : la touche de hauteur utile bat, tant qu'on apprend ; neuf : la fonction nouvelle ; aide : un ou deux mots, jusqu'au premier panier.
  const NIV = [
    { titre: "Le gymnase de rééducation", court: "le gymnase", lieu: "gym", E: [[0, 3.7, 4], [-12, 3.7, 4], [12, 3.7, 5]], q: 0.55, R: 0.29, tA: [0.85, 1.3], gv: 0.16, go: 0.312, va: 0.25, vo: 0.55, off: [0.14, 0.42], ap: 0.95, loupe: 9, neuf: "côté et puissance", aide: "Appuyez" },
    { titre: "La cour au soleil couchant", court: "la cour", lieu: "cour", E: [[0, 5.4, 3], [-30, 2.4, 3], [30, 5.6, 3], [0, 3.9, 2], [-56, 4.8, 3]], q: 0.55, prof: 1, R: 0.285, tA: [1.05, 1.4], gv: 0.155, go: 0.302, va: 0.24, vo: 0.53, off: [0.08, 0.3], ap: 0.9, loupe: 9, neuf: "la profondeur", nouveau: "La profondeur : glissez vers le haut de loin, le bas de près", aide: "Vers le haut" },
    { titre: "Le quai de livraison, à l'aube", court: "le quai", lieu: "quai", E: [[-40, 4.1, 3, "b"], [0, 2.4, 3], [40, 4.1, 3, "b"], [-20, 5.4, 3], [30, 4.4, 3, "b"]], q: 0.55, prof: 1, R: 0.28, tA: [1.05, 1.4], gv: 0.15, go: 0.292, va: 0.23, vo: 0.51, off: [0.08, 0.3], ap: 0.85, loupe: 9, neuf: "la planche", nouveau: "La planche allumée : visez la cible bleue, points doublés", aide: "Cible bleue" },
    { titre: "Le panier sur rail de la réserve", court: "la réserve", lieu: "reserve", E: [[0, 4.2, 3, "r"], [0, 5.3, 3], [0, 2.5, 3, "r"], [0, 4.4, 3, "bo"], [0, 4.6, 4, "ro"]], q: 0.55, prof: 1, rail: { ax: 0.75, per: 8 }, R: 0.275, tA: [1.05, 1.4], gv: 0.145, go: 0.283, va: 0.22, vo: 0.48, off: [0.06, 0.25], ap: 0.8, loupe: 9, neuf: "le panier qui roule, le ballon d'or", nouveau: "Le panier roule ; le ballon d'or, dernier du chariot, double", aide: "Cercle jaune" },
    { titre: "Le toit, concours à distance", court: "le toit", lieu: "toit", E: [[0, 4.6, 3, "m"], [-29, 5, 3, "l"], [29, 6.5, 3, "o"], [0, 5.4, 3, "m"], [58, 3, 2], [-29, 6.5, 3, "lo"]], q: 0.58, prof: 1, arcs: 1, R: 0.275, tA: [1, 1.35], gv: 0.14, go: 0.273, va: 0.21, vo: 0.46, off: [0.06, 0.28], ap: 0.75, loupe: 9, conseil: 1, neuf: "la hauteur", nouveau: "La hauteur : tendu dessous, cloche par-dessus", aide: "Cloche" },
    { titre: "Un contre un dans la halle", court: "la halle", lieu: "halle", E: [[0, 4.4, 3, "c"], [-22, 5.4, 3, "m"], [22, 4.4, 3, "c"], [0, 2.6, 3, "c"], [22, 6.4, 3, "o"], [-22, 4.4, 3, "co"]], q: 0.6, prof: 1, arcs: 1, def: { z: 1.1, amp: 0.16, per: 3.4, saut: 3.5, reac: 0.62, haut: 2.36, c: 0 }, R: 0.27, tA: [0.95, 1.3], gv: 0.135, go: 0.263, va: 0.2, vo: 0.44, off: [0.06, 0.28], ap: 0.7, loupe: 9, conseil: 1, neuf: "le contreur, la feinte", nouveau: "Le contreur : lobez-le, ou feintez d'un toucher bref", aide: "Cloche ou feinte" },
    { titre: "La chambre froide", court: "la chambre froide", lieu: "froid", E: [[0, 4.4, 3, "k"], [0, 5.2, 3, "k"], [0, 4.6, 3, "r"], [0, 4.6, 3, "kl"], [0, 2.5, 3, "k"], [0, 4.4, 4, "kbo"]], q: 0.6, prof: 1, arcs: 1, rail: { ax: 0.7, per: 7.4 }, froid: 1, R: 0.268, tA: [0.95, 1.3], gv: 0.128, go: 0.25, va: 0.19, vo: 0.42, off: [0, 0.12], ap: 0.65, loupe: 9, neuf: "le tir en course", nouveau: "Tir en course : le ballon garde votre élan, corrigez", aide: "Contre l'élan" },
    { titre: "Le match, jusqu'au buzzer", court: "le match", lieu: "arene", E: [[0, 4.6, 4, "p"], [-35, 5, 3, "pc"], [30, 6.4, 4, "po"], [0, 2.6, 3, "k"], [35, 5, 3, "pm"], [-30, 4.6, 4, "cb"], [0, 6.6, 3, "po"]], q: 0.65, prof: 1, arcs: 1, rival: "Gélule 13", def: { z: 1.1, amp: 0.3, per: 3, saut: 3.4, reac: 0.66, haut: 2.36, c: 1 }, R: 0.265, tA: [0.92, 1.25], gv: 0.12, go: 0.234, va: 0.18, vo: 0.4, off: [0.06, 0.28], ap: 0.6, loupe: 0.45, neuf: "la passe et la reprise, le rival", nouveau: "La passe : sautez avant qu'elle arrive, contre un rival", aide: "Reprise" },
    { titre: "L'hélistation, en plein vent", court: "l'hélistation", lieu: "heli", E: [[0, 4.6, 4, "v"], [-24, 5, 3, "v"], [24, 4.8, 4, "pv"], [0, 5.6, 3, "vl"], [0, 4.4, 3, "pv"], [-24, 2.6, 3, "kv"], [24, 6.4, 3, "vo"], [-24, 4.6, 3, "cv"], [0, 4.8, 3, "vmo"]], q: 0.65, prof: 1, arcs: 1, vent: 1.5, R: 0.265, tA: [0.92, 1.25], gv: 0.113, go: 0.22, va: 0.17, vo: 0.37, off: [0, 0.12], ap: 0.55, loupe: 0.45, neuf: "le vent", nouveau: "Le vent pousse le ballon : visez à côté, ou tirez tendu", aide: "Contre le vent" },
    { titre: "La salle blanche, double verrou", court: "la salle blanche", lieu: "blanche", E: [[0, 4.6, 1, "d"], [0, 4.6, 4, "a"], [-27, 4.5, 4, "b"], [0, 4.6, 1, "d"], [27, 4.5, 4, "ab"], [0, 2.6, 3, "c"], [-16, 5, 4, "kl"], [0, 4.6, 1, "d"], [0, 4.4, 3, "p"], [16, 5, 4, "ao"]], q: 0.7, prof: 1, arcs: 1, def: { z: 1.05, amp: 0.34, per: 2.8, saut: 3.5, reac: 0.6, haut: 2.36, c: 2 }, R: 0.262, tA: [0.9, 1.22], gv: 0.107, go: 0.209, va: 0.165, vo: 0.36, off: [0.06, 0.28], ap: 0.5, loupe: 0.5, neuf: "la contre-attaque, le monte-charge", nouveau: "Contre-attaque : dunk en esquivant ; monte-charge mobile", aide: "Esquivez" },
    { titre: "La station orbitale", court: "la station", lieu: "orbite", E: [[0, 5, 4, "r"], [-24, 5, 3, "p"], [24, 5.4, 4, "m"], [0, 4.6, 1, "d"], [0, 5, 4, "kr"], [-24, 6.4, 3, "ro"], [24, 4.6, 3, "l"], [0, 2.8, 3, "p"], [0, 5, 4, "rbo"]], q: 0.72, prof: 1, arcs: 1, g: 5, rail: { ax: 0.55, az: 0.45, per: 7 }, def: { z: 1.1, amp: 0.3, per: 3, saut: 3.4, reac: 0.66, haut: 2.36, c: 3 }, R: 0.262, tA: [1, 1.35], gv: 0.101, go: 0.197, va: 0.16, vo: 0.35, off: [0, 0.2], ap: 0.45, loupe: 0.55, neuf: "la gravité réduite", nouveau: "Gravité réduite : tout plane, le panier tourne", aide: "Tout plane" },
    { titre: "La grande finale", court: "la finale", lieu: "finale", E: [[0, 4.6, 3, "p"], [-32, 5, 3, "c"], [32, 6.5, 3, "po"], [0, 4.6, 1, "d"], [0, 5, 4, "kr"], [-32, 5, 3, "bm"], [32, 4.6, 3, "pc"], [0, 2.6, 3, "k"], [0, 4.6, 1, "d"], [-30, 5.4, 4, "a"], [0, 6.6, 4, "ro"]], q: 0.75, prof: 1, arcs: 1, rival: "Gélule 1", corde: 60, rail: { ax: 0.45, per: 6 }, def: { z: 1.1, amp: 0.36, per: 2.8, saut: 3.5, reac: 0.6, haut: 2.36, c: 4 }, R: 0.26, tA: [0.9, 1.2], gv: 0.095, go: 0.185, va: 0.15, vo: 0.33, off: [0.05, 0.25], ap: 0.42, loupe: 0.55, neuf: "la corde", nouveau: "Tir à la corde contre un rival, avec tout ce que vous savez", aide: "Tirez la corde" },
  ];
  const SUITE = [4, 5, 6, 8, 7, 9, 10, 11, 3];   // au-delà, le circuit reprend, plus relevé à chaque fois
  const DUR = { q: 0.015, q0: 0.77, serre: 0.93, min: 0.4, vise: 0.96 };
  // Le parcours : un tir par ballon, tiré une fois pour toutes du numéro du niveau. off, le côté au départ ; offF, la profondeur au départ : court de loin, long de près ; w, le vent ; cote, le côté libre d'une esquive ou le sens d'une course.
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); const m = NIV.length, p = Object.assign({ n }, NIV[n < m ? n : SUITE[(n - m) % SUITE.length]]), sup = Math.max(0, n - m + 1), h = hasard(4243 * n + 77);
    p.coef = 1 + n / 2;
    if (sup) {
      p.titre = "Circuit " + sup + " : " + p.court; delete p.nouveau; delete p.neuf; const f = Math.max(DUR.min, 0.095 / p.gv * Math.pow(DUR.serre, sup)); p.gv *= f; p.go *= f; for (const c of ["va", "vo"]) p[c] = Math.min(p[c], c === "va" ? 0.15 : 0.33) * Math.max(0.55, Math.pow(DUR.vise, sup)); p.R = 0.26; p.ap = Math.min(p.ap, 0.42); p.loupe = 0.55; p.q = Math.min(0.92, DUR.q0 + DUR.q * sup);
      p.E = p.E.concat(NIV[SUITE[(n - m + 4) % SUITE.length]].E.slice(1, 3 + Math.min(2, Math.floor(sup / 4))).map(e => [e[0], e[1], e[2], (e[3] || "").replace(/[rvcad]/g, "")]));
      if (sup % 3 === 1) p.nouveau = "Le circuit reprend, plus long, plus serré";
    }
    p.tirs = []; let cote = 1; p.E.forEach((e, i) => { const S = e[3] || "", w = /v/.test(S) ? (i % 2 ? -1 : 1) * p.vent * (0.55 + 0.45 * h()) : 0; for (let j = 0; j < e[2]; j++) { cote = h() < 0.5 ? -1 : 1; const D = e[1], x = { e: i, j, nb: e[2], phi: e[0], D, S, w, cote: /k/.test(S) ? (j % 2 ? -1 : 1) : cote, tA: mel(p.tA[0], p.tA[1], h()), off: (n === 0 && i === 0 && j < 2 ? 0 : cote * mel(p.off[0], p.off[1], h())), offF: p.prof ? borne((3.9 - D) * 0.32, -0.75, 0.5) + (h() - 0.5) * 0.12 : 0, or: /o/.test(S) && j === e[2] - 1 }; for (const [k, c] of [["planche", "b"], ["roule", "r"], ["contreur", "c"], ["course", "k"], ["passe", "p"], ["contre", "d"]]) x[k] = S.includes(c); x.mur = S.includes("m") ? "pile" : S.includes("l") ? "gaine" : S.includes("a") ? "charge" : ""; if (x.contre) { x.off = 0; x.offF = 0; } p.tirs.push(x); } });
    p.tirs[p.tirs.length - 1].fin = true; p.nb = p.tirs.length; p.max = parfait(p); p.but = Math.max(5, Math.round(propre(p, p.q) / 5) * 5); p.pal = [p.but, propre(p, mel(p.q, 1, 0.5)), propre(p, 1), p.max]; for (let i = 1; i < 4; i++) p.pal[i] = Math.max(p.pal[i], p.pal[i - 1] + 6); p.T = Math.round((p.nb * 3.5 + p.tirs.filter(x => x.passe).length * 0.8 + p.E.length * 2.4 + 8) / 5) * 5; if (p.g) p.T += 15;
    // Le rival répond après chaque tir, toujours pareil ; il finit à un point de l'objectif.
    if (p.rival) { p.rep = []; let t = 0; for (let i = 0; i < p.nb; i++) { const v = Math.round((p.but - 1) * (i + 1) / p.nb) - t, k = i % 3 === 1 && i < p.nb - 1 ? 0 : v; p.rep.push(k); t += k; } }
    p.objectif = p.corde ? "Tirer la corde de votre côté en " + p.nb + " tirs" : p.rival ? "Battre " + p.rival + " en " + p.nb + " tirs" : "Marquer " + milliers(1000 * p.coef) + " points en " + p.nb + " tirs";
    return p;
  }
  // Ce que vaut un tir, sans le multiplicateur : 2 points, 3 de loin, 1 de plus sans toucher ou par la planche, 1 de plus sur une reprise ; doublé par la planche allumée, le ballon d'or, le dernier tir. Un dunk : 4.
  const pile = gv => Math.min(gv * REG.pile[0], REG.pile[1]);
  const base = (x, o) => (o.dunk ? o.rate ? 2 : 4 : (x.D >= REG.trois ? 3 : 2) + (o.net ? 1 : 0) + (o.reprise ? 1 : 0) + (o.pile ? 1 : 0)) * (x.planche && o.planche ? 2 : 1) * (x.or ? 2 : 1) * (x.fin ? 2 : 1);
  // Le parcours parfait : chaque lâcher pile au sommet, chaque cible la bonne, un dunk offert tous les cinq paniers.
  function parfait(p) { let m = 1, t = 0, k = 0; const plus = () => { m = Math.min(REG.multMax, m + REG.multPile); k++; }; p.tirs.forEach(x => { t += Math.round(base(x, { dunk: x.contre, net: true, pile: true, planche: x.planche, reprise: x.passe }) * m); plus(); if (k >= REG.cinq && !x.fin) { k = 0; t += Math.round(4 * m); m = Math.min(REG.multMax, m + REG.multPile); } }); return t; }
  // Le parcours propre : une part r des paniers rentre, régulièrement répartie, sans un seul lâcher pile ; un panier sur deux passe sans toucher. L'objectif et les étoiles se lisent sur lui.
  function propre(p, r) { let m = 1, t = 0, k = 0, c = 0; p.tirs.forEach((x, i) => { const a = Math.floor((i + 1) * r + 1e-9) > Math.floor(i * r + 1e-9); if (!a) { m = Math.max(1, m - REG.multRate); c = 0; return; } t += Math.round(base(x, { dunk: x.contre, net: k++ % 2, planche: x.planche && k % 2 }) * m); m = Math.min(REG.multMax, m + REG.multPas); if (++c >= REG.cinq && !x.fin) { c = 0; t += Math.round(4 * m); m = Math.min(REG.multMax, m + REG.multPas); } }); return t; }
  // Une marque au sol : place, axes du tireur (u vers le panier, d à sa droite), cambrure du tir ; sig : le côté de la caméra, donc le bras qui tire (elle reste du côté qui montre le mieux la planche).
  const MARQUES = new Map();
  function marque(phi, D) {
    const cle = phi + "/" + D; let q = MARQUES.get(cle); if (q) return q; const a = phi * Math.PI / 180;
    q = { phi: a, D, sig: phi > 0 ? -1 : 1, x: D * Math.sin(a), z: D * Math.cos(a), ux: -Math.sin(a), uz: -Math.cos(a), dx: Math.cos(a), dz: -Math.sin(a), tan: REG.arcs.map(e => 2 * (REG.hp - REG.y0 - REG.saut) / D + e) };
    MARQUES.set(cle, q); return q;
  }
  // La place du panier à l'instant t : [x, z, vitesse x, vitesse z] ; rk : l'ampleur du rail, qui s'installe et s'arrête en douceur entre deux étapes.
  function posP(p, t) { const q = p.rail, r = p.rk || 0; if (!q || !r) return [0, 0, 0, 0]; const w = 6.2832 / q.per, a = (q.ax || 0) * r, b = (q.az || 0) * r; return b && a ? [a * Math.sin(w * t), b * Math.cos(w * t), a * w * Math.cos(w * t), -b * w * Math.sin(w * t)] : [a * Math.sin(w * t), b * Math.sin(w * t), a * w * Math.cos(w * t), b * w * Math.cos(w * t)]; }
  // t : le temps du monde, qui se retient au dernier tir ; tr : le temps réel, celui du chrono et du doigt. i : le tir en cours ; graine ne sert qu'aux rebonds.
  function creer(n, graine, memoire, elan) {
    const p = plan(n), h = hasard((graine || 1) * 7919 + n), s = {
      n, p, h, t: 0, tr: 0, acc: 0, parti: false, reste: p.T, i: 0, lances: 0, pret: 0.3, dep: 0, balles: [], pts: 0, adv: 0, repondu: 0, serie: 0, rang: 0, mult: elan ? 1.5 : 1, dunk: false,
      g: null, suite: null, veut: null, lx: 0, ly: 0, arc: 1, off: 0, offF: 0, der: 0, tA: 1, cx: 0, cv: 0, vol: 0, vent: 0, sonne: false, evts: [], fini: false, reussi: false, debloques: 0, st: { paniers: 0, directs: 0, planches: 0, claquettes: 0, buzzers: 0, serie: 0 }, dunks: 0, reprises: 0, bloqueR: 0, verdicts: [], retards: memoire && memoire.retards || [], def: [], finT: 0, bonusT: 0, fin: 0, nfin: 0, phC: 1.2,
    };
    installer(s, true); return s;
  }
  // Le tir en cours ; tant que l'étape suivante n'est pas installée (un dunk offert se joue encore ici), c'est l'étape d'avant qui commande le lieu et la situation.
  const suivant = s => s.p.tirs[Math.min(s.i, s.p.nb - 1)], tirDe = s => { const x = suivant(s); return x.e === s.eCour || !s.i ? x : s.p.tirs[s.i - 1]; };
  // Une étape s'installe : rail, vent, contreur ; le premier ballon vient en main.
  function installer(s, dabord) { const x = suivant(s), p = s.p; s.eCour = x.e; s.vent = x.w; if (dabord) p.rk = x.roule ? 1 : 0; const D = p.def || NIV[5].def; s.def = x.contreur || x.contre ? [{ d: D, q: 0, ph: 0.6, y: 0, v: 0, tr: 0, rt: D.reac, rep: 0, feinte: 0, usure: 0, bras: 0, gele: 0, i: 0 }] : []; s.cx = x.course ? -0.9 : 0; s.cv = 0; preparer(s); }
  // Un nouveau ballon en main : l'instant de son sommet, son côté et sa profondeur de départ, écrits dans le parcours.
  function preparer(s) { const x = tirDe(s); s.tA = s.dunk ? 1.2 : x.contre ? 1.25 : x.tA; s.off = s.dunk ? 0 : x.off; s.offF = s.dunk ? 0 : x.offF; s.lx = s.ly = s.der = 0; s.vol = x.passe && !s.dunk ? REG.vol : 0; if (x.fin && !s.dunk) s.finT = REG.finT; }
  const lieuTir = s => { const x = tirDe(s); return marque(x.phi, x.D); };
  const gDe = p => p.g || REG.g;
  const but = s => s.p.but;
  const enJeu = s => s.balles.reduce((a, b) => a + (!b.ok && !b.perdu ? 1 : 0), 0);
  const restants = s => s.p.nb - s.i;
  const estOr = s => !s.dunk && suivant(s).or;
  const libre = s => !s.fini && !s.sonne && s.pret <= 0 && s.dep <= 0 && (s.dunk || restants(s) > 0 && suivant(s).e === s.eCour) && enJeu(s) < REG.vols;
  const peutTirer = s => libre(s) && s.vol <= REG.reprise;

  /* ----- le saut ----- */
  // La hauteur des pieds, e secondes après le sommet : un vrai temps de suspension (le haut de la courbe est plat).
  const hauteur = (e, dunk) => { const m = dunk ? REG.dunkM : REG.monte, u = Math.abs(e) / m; return u >= 1 ? 0 : (dunk ? REG.dunkH : REG.saut) * (1 - Math.pow(u, 2.3)); };
  // Le dunk : le chemin parcouru vers l'arceau, en mètres.
  const course = (e, tA, D) => { const L = D - 0.5, a = tA - REG.dunkM, t = tA + e, k = 0.42 * L; return t <= 0 ? 0 : t < a ? k * doux(t / a * 0.5) * 2 : e < 0 ? mel(k, L, 1 + e / REG.dunkM) : L; };
  const instant = s => s.g ? s.g.t - s.tA : null;
  // arc : 0 tendu, 1 normal, 2 en cloche. Un appui trop tôt attend le ballon.
  function presser(s, arc) { if (s.fini || s.g) return false; s.parti = true; const a = s.p.arcs && arc !== undefined ? arc : 1; if (!peutTirer(s)) { s.veut = a; return false; } s.veut = null; s.arc = a; const x = tirDe(s); s.g = { t: 0, lache: null, part: 0, dunk: s.dunk || x.contre, offert: s.dunk, reprise: x.passe && !s.dunk && s.vol > 0 }; s.suite = null; s.evts.push({ k: "flechit" }); return true; }
  const mort = v => Math.sign(v) * Math.max(0, Math.abs(v) - REG.mort), viser = (s, lx, ly) => { s.lx = lx; s.ly = s.p.prof ? ly || 0 : 0; };
  // Où tombe la visée, en mètres autour du centre du panier au repos : a à droite, f vers la planche.
  const deviation = s => [s.off + s.der + REG.gain * mort(s.lx), s.offF + REG.gain * mort(s.ly)];
  // Le doigt levé : retard, le temps qu'a mis le geste à nous parvenir ; puis le retard habituel du joueur, mesuré sur ses derniers lâchers, est retiré.
  const recentrer = s => { const L = s.retards; if (L.length < 3) return 0; const q = L.slice().sort((a, b) => a - b); return borne(q[q.length >> 1] * REG.juge[1], -REG.juge[2], REG.juge[2]); };
  function lever(s, retard) { s.veut = null; const g = s.g; if (!g || g.lache !== null) return false; const t = g.t - (retard || 0); if (t < REG.bref) { s.g = null; feinter(s); return "feinte"; } const e = t - s.tA; g.lache = e - recentrer(s); if (Math.abs(e) < s.p.go * 1.3) { s.retards.push(e); if (s.retards.length > REG.juge[0]) s.retards.shift(); } g.part = REG.part; return "tir"; }
  const abandonner = s => { s.g = s.g && s.g.lache !== null ? s.g : null; s.veut = null; };
  // La feinte : un toucher bref. Le contreur saute, puis se méfie si on en abuse.
  function feinter(s) { if (s.fini) return false; s.parti = true; let oui = false; for (const d of s.def) if (d.y <= 0 && d.rep <= 0 && d.feinte <= 0) { if (d.usure < 1.5) { d.feinte = 0.08; oui = true; } d.usure = Math.min(2, d.usure + 0.8); } s.evts.push({ k: "feinte", oui }); return oui; }

  /* ----- le tir ----- */
  // D'un point (o) à un point au niveau de l'arceau, avec la cambrure de l'arc : vitesse et durée, vent compris. a, f : écart de côté et en profondeur par rapport au centre du panier, là où il sera.
  function tir(s, m, o, a, f, t0, fixe, arc) {
    const g = gDe(s.p), tan = m.tan[arc === undefined ? 1 : arc]; let T = 1, x = 0, z = 0; t0 = t0 === undefined ? s.t : t0;
    for (let i = 0; i < 5; i++) { const q = fixe || posP(s.p, t0 + T); x = q[0] + a * m.dx + f * m.ux - o.x; z = q[1] + a * m.dz + f * m.uz - o.z; const L = Math.hypot(x, z), dh = REG.hp - o.y; T = Math.sqrt(2 * Math.max(0.12, L * tan - dh) / g); }
    const w = 0.5 * (s.vent || 0) * T; return { v: [x / T - w, (REG.hp - o.y) / T + 0.5 * g * T, z / T], T };
  }
  // Où le ballon quitte la main : au bout du bras tendu ; plus bas si le joueur n'a pas encore décollé ; en course, là où il est.
  function main(s, m, e) { const h = hauteur(e), bas = e < -REG.monte ? 0.32 * borne((-REG.monte - e) / 0.2, 0, 1) : 0, a = REG.lat * m.sig + (s.cx || 0); return { x: m.x + m.ux * REG.av + m.dx * a, y: REG.y0 + h - bas, z: m.z + m.uz * REG.av + m.dz * a }; }
  // La visée en cours : a, f, où passera le ballon ; da, df, son écart à la cible là où elle sera ; pousse, l'effet du vent ; bleu : la visée est plus près de la cible de la planche ; attente : temps avant le lâcher.
  function visee(s, attente) {
    const p = s.p, m = lieuTir(s), x = tirDe(s), att = attente || 0, D = deviation(s), a = D[0] + (x.course && s.g ? Math.sign(s.cv) * REG.course * att : 0), f = D[1], t0 = s.t + att, r = tir(s, m, main(s, m, 0), 0, 0, t0, undefined, s.arc), q = posP(p, t0 + r.T), pousse = 0.5 * s.vent * m.dx * r.T * r.T, J = x.planche ? banque(p, m, s.arc) : null, bleu = !!J && Math.hypot(a - J.a, f - J.f) < Math.hypot(a, f) && Math.hypot(a - J.a, f - J.f) < 0.6;
    return { a, f, da: bleu ? a - J.a : a + pousse, df: bleu ? f - J.f : f, pousse, q, T: r.T, bleu, J };
  }
  const nouveau = (m, o, v) => ({ x: o.x, y: o.y, z: o.z, vx: v[0], vy: v[1], vz: v[2], wx: 13 * m.uz * -1, wy: 0, wz: 13 * m.ux, t: 0, ar: 0, pl: 0, cl: 0, contre: 0, ok: 0, perdu: 0, tf: 0, lent: 0, or: false, m });
  // Un ballon essayé « de tête », sans défenseur : 3 sans toucher, 2 par la planche seule, 1 avec l'arceau, 0 raté ; touche : il a au moins touché quelque chose.
  function essai(s, m, o, v) { const f = { p: s.p, vent: s.vent || 0, evts: [] }, b = nouveau(m, o, v); for (let i = 0; i < 1600 && !(b.y < 2.4 && b.vy < 0 && b.t > 0.4); i++) { if (volBalle(f, b, (s.t || 0) + b.t, PAS)) return { r: b.ar ? 1 : b.pl ? 2 : 3, touche: true, b }; } return { r: 0, touche: !!(b.ar || b.pl), b }; }
  // La planche : le point visé au cœur de la plus grande zone de paniers par la planche seule, bien séparé du tir direct ; ix, iy : l'impact, là où se dessine la cible.
  const BANQUES = new Map();
  function banque(p, m, arc) {
    const cle = [m.phi, m.D, p.R, p.g || 0, p.froid || 0, arc].join("/"); let q = BANQUES.get(cle); if (q !== undefined) return q; const s = { p: Object.assign({}, p, { rail: null }), t: 0 }, o = main(s, m, 0), L = [], Z = [0, 0]; q = null;
    for (let a = -0.8; a <= 0.801; a += 0.05) for (let f = 0; f <= 1.201; f += 0.06) { if (Math.hypot(a, f) < 0.45) continue; const e = essai(s, m, o, tir(s, m, o, a, f, 0, Z, arc).v); if (e.r === 2) L.push([a, f]); }
    let best = 0; for (const x of L) { const v = L.reduce((n, y) => n + Math.max(0, 0.18 - Math.hypot(x[0] - y[0], x[1] - y[1])), 0); if (v > best) { best = v; q = { a: x[0], f: x[1] }; } }
    if (q) { const f = { p: s.p, vent: 0, evts: [] }, b = nouveau(m, o, tir(s, m, o, q.a, q.f, 0, Z, arc).v); for (let i = 0; i < 1200 && !b.pl; i++) volBalle(f, b, 0, PAS); q.ix = b.x; q.iy = b.y; } BANQUES.set(cle, q); return q;
  }
  /* ----- ce qui barre la route : une pile de cartons (à lober), une gaine suspendue (à passer dessous), un monte-charge qui bouge ----- */
  // Rend { x, z, y0, y1 }, vers le milieu du chemin, ou rien. Le monte-charge laisse toujours un passage, et s'arrête dès que le joueur saute : on choisit d'après ce qu'on voit.
  function obstacle(s) { const x = tirDe(s); if (!x.mur || s.dunk) return null; const m = lieuTir(s), f = 0.46 * x.D, H1 = passage(m, f), o = { type: x.mur, f, x: m.x + m.ux * f, z: m.z + m.uz * f, y0: 0, y1: H1[1] + 0.12 }; if (x.mur === "gaine") { o.y0 = (H1[0] + H1[1]) / 2 + 0.06; o.y1 = 9; } else if (x.mur === "charge") { const G = H1[2] - H1[0], e = Math.max(0.1, 0.27 * G - 0.12), c = H1[0] + G * (0.5 + 0.46 * Math.sin(s.phC)); o.y1 = c + e; o.y0 = c - e; } return o; }
  // À quelle hauteur passent, à f mètres du tireur, un tir tendu, normal, en cloche : les obstacles se calent dessus, quelle que soit la distance.
  const passage = (m, f) => m.tan.map(k => { const L = m.D - REG.av, l = f - REG.av, dh = REG.hp - REG.y0 - REG.saut; return REG.y0 + REG.saut + k * l - (L * k - dh) * (l / L) * (l / L); });
  // Le ballon lancé avec cette vitesse heurte-t-il l'obstacle ? Rend l'instant du choc, ou -1.
  function heurte(s, m, o, v) { const ob = obstacle(s); if (!ob) return -1; const g = gDe(s.p); for (let t = 0.05; t < 3; t += 0.012) { const x = o.x + v[0] * t + 0.5 * (s.vent || 0) * t * t, z = o.z + v[2] * t, f = (x - m.x) * m.ux + (z - m.z) * m.uz; if (f > ob.f + 0.32) return -1; if (f < ob.f - 0.26) continue; const y = o.y + v[1] * t - 0.5 * g * t * t; if (y > ob.y0 - REG.r && y < ob.y1 + REG.r) return t; } return -1; }
  // Le tir rattrapé, ou presque : on cherche, autour de l'erreur commise, un vrai rebond d'arceau qui finit dedans (ou dehors).
  function chercher(s, m, o, a, f, dedans) {
    const L = Math.max(0.16, Math.hypot(a, f)), th = Math.atan2(a, f); let r = null;
    for (let i = 0; i < 16; i++) { const l = dedans ? L * mel(1, 0.7, i / 16) + 0.05 * (s.h() - 0.5) : L * (1 + 0.05 * i), b = th + (s.h() - 0.5) * (0.4 + i * 0.12), v = tir(s, m, o, l * Math.sin(b), l * Math.cos(b), undefined, undefined, s.arc).v, e = essai(s, m, o, v); if (dedans ? e.r === 1 || e.r === 2 : !e.r && e.touche) return v; if (!dedans && !e.r) r = v; }
    return r || tir(s, m, o, dedans ? 0 : 2 * a, dedans ? 0 : f < 0 ? -0.5 : 0.62, undefined, undefined, s.arc).v;
  }
  const classe = (v, a, b) => v <= a ? 0 : v <= b ? 1 : 2, marge = (v, a, b) => borne((v - a) / (b - a), 0, 1);
  // Le lâcher : e, l'instant par rapport au sommet. Tout juste : le ballon rentre sans toucher, toujours. Presque : il touche l'arceau et rentre le plus souvent. Sinon il rate, du côté de l'erreur, et le mot dit laquelle.
  function partir(s, e) {
    const p = s.p, m = lieuTir(s), x = tirDe(s), g = s.g, ae = Math.abs(e), K = visee(s, 0), o = main(s, m, e), ct = classe(ae, p.gv, p.go); let da = K.da, df = K.df, v, b, mot = "", pire, bloc = null;
    if (g.dunk) { // l'esquive : il faut partir du côté libre
      const a = REG.gain * mort(s.lx), pris = !g.offert && a * x.cote < REG.esquive; pire = pris ? 2 : ct; mot = pris ? "Contré" : ct ? (ct === 1 ? "Un peu " : "Trop ") + (e < 0 ? "tôt" : "tard") : ""; b = smasher(s, m, e, ct, pris); b.lat = g.offert ? 0 : a;
    } else {
      const ca = classe(Math.abs(da), p.va, p.vo), cf = classe(Math.abs(df), p.va * 1.15, p.vo * 1.15); pire = Math.max(ct, ca, cf);
      const ex = [[ct, ct === 2 ? 1 + ae / p.go : marge(ae, p.gv, p.go), e < 0 ? "tôt" : "tard"], [ca, ca === 2 ? 1 + Math.abs(da) / p.vo : marge(Math.abs(da), p.va, p.vo), da < 0 ? "à gauche" : "à droite"], [cf, cf === 2 ? 1 + Math.abs(df) / p.vo : marge(Math.abs(df), p.va, p.vo), df < 0 ? "court" : "long"]].filter(q => q[0] === pire && pire).sort((q, r) => r[1] - q[1])[0]; if (ex) mot = (pire === 1 ? "Un peu " : "Trop ") + ex[2];
      // Le temps du lâcher et la profondeur s'additionnent : trop tôt, le ballon tombe court.
      const ft = ct === 0 ? 0 : Math.sign(e) * (ct === 1 ? mel(0.17, 0.3, marge(ae, p.gv, p.go)) : mel(0.5, 1.15, borne((ae - p.go) / 0.3, 0, 1))), fv = cf === 0 ? 0.05 * df / p.va : cf === 1 ? Math.sign(df) * mel(0.17, 0.3, marge(Math.abs(df), p.va, p.vo)) : Math.sign(df) * Math.max(0.5, Math.abs(df)), a = ca === 0 ? 0.05 * da / p.va : ca === 1 ? Math.sign(da) * mel(0.16, 0.3, marge(Math.abs(da), p.va, p.vo)) : da, f = Math.abs(ft) > Math.abs(fv) ? ft : fv, nbE = (ct > 0) + (ca > 0) + (cf > 0), chance = tolere(p) * (nbE > 1 ? 0.6 : 1) * mel(1.15, 0.75, ex ? Math.min(1, ex[1]) : 0), A = s.arc, J = K.J;
      if (K.bleu && pire < 2) { v = tir(s, m, o, J.a, J.f, undefined, undefined, A).v; if (pire && s.h() >= chance) v = chercher(s, m, o, a || 0.05, f || 0.2, false); else if (x.roule) v = tir(s, m, o, J.a, J.f, undefined, undefined, A).v; }
      else if (!pire) { let r = -1; for (const [a1, f1] of [[a, f], [0, 0], [0, 0.04], [0, 0.07], [0, -0.04], [0, 0.1]]) { const w = tir(s, m, o, a1, f1, undefined, undefined, A).v, q = essai(s, m, o, w).r; if (q > r) { r = q; v = w; } if (q === 3) break; } }
      else if (pire === 1) v = chercher(s, m, o, a, f, s.h() < chance);
      else { let k = 1; const a2 = K.bleu ? K.a : a, f2 = K.bleu ? K.f : f; do { v = tir(s, m, o, a2 * k, f2 * k, undefined, undefined, A).v; k *= 1.15; } while (essai(s, m, o, v).r && k < 4); }
      // La bonne hauteur choisie, un geste presque bon ne tape pas l'obstacle : seul le choix de la hauteur, ou une vraie faute, l'envoie dedans.
      const parf = main(s, m, 0), cible = K.bleu ? J : { a: 0, f: 0 }, passe = pire < 2 && heurte(s, m, parf, tir(s, m, parf, cible.a, cible.f, undefined, undefined, A).v) < 0;
      if (passe && pire && heurte(s, m, o, v) >= 0) { const dedans = !!essai(s, m, o, v).r; for (let i = 0; i < 6; i++) { const w = chercher(s, m, o, a || 0.05, f || 0.1, dedans); if (heurte(s, m, o, w) < 0) { v = w; break; } } }
      b = nouveau(m, o, v);
      // La route barrée : le contreur en l'air (ou bras levés devant un tir tendu), la pile trop haute, la gaine trop basse.
      if (!passe && heurte(s, m, o, v) >= 0) { const q = obstacle(s); bloc = { f: q.f - 0.32, mot: q.type === "gaine" || q.type === "charge" && s.arc === 2 ? "Trop haut" : "Trop tendu", ob: q }; }
      if (s.arc < 2) for (const d of s.def) if ((d.y > 0.14 || s.arc === 0) && Math.abs(d.q) < 0.45) bloc = { f: d.d.z - 0.45, mot: "Contré", d };
      if (bloc) { pire = 2; mot = bloc.mot; b.bloc = bloc; }
    }
    b.juste = !pire; b.pile = !pire && ae <= pile(p.gv) && (g.dunk || Math.abs(da) <= REG.coeur && Math.abs(df) <= REG.coeur); b.pire = pire; b.mot = mot; b.x_ = x; if (!g.dunk) { s.nfin++; s.fin += 1 - 0.5 * (Math.min(1, ae / p.gv) + Math.min(1, Math.hypot(da, df) / p.va)); } b.offert = g.offert; b.bleu = K.bleu && !g.dunk; b.reprise = g.reprise; b.or = !g.offert && x.or; b.fin1 = !g.offert && x.fin; b.feu = s.serie >= REG.feu; b.n = ++s.lances; s.balles.push(b); s.parti = true; s.pret = g.dunk ? 1.75 : REG.recharge;
    s.verdicts.push([pire, mot, x.e]); s.suite = { e, t: 0, dunk: g.dunk, tA: s.tA, i: s.i, lat: b.lat || 0, cx: s.cx, rate: g.dunk && pire === 2, arc: s.arc }; s.g = null; if (g.offert) s.dunk = false; else s.i++;
    if (b.fin1) { s.sonne = true; s.bonusT = s.reste / p.T; s.evts.push({ k: "buzzer" }); } else if ((s.i < p.nb && suivant(s).e === x.e || s.dunk)) preparer(s); s.evts.push({ k: "lance", b }); return b;
  }
  const tolere = p => Math.max(0.5, 0.9 - 0.022 * p.n);
  // Le dunk : au vert, le ballon est claqué dans le cercle ; presque, il roule dessus et tombe dedans ; sinon il échappe.
  function smasher(s, m, e, ct, pris) {
    const u = posP(s.p, s.t), D = course(e, s.tA, m.D); let b;
    if (ct < 2 && !pris) { b = nouveau(m, { x: u[0], y: REG.hp + 0.2, z: u[1] }, [u[2], ct ? -1.6 : -5, u[3]]); b.ar = ct ? 1 : 0; b.dunk = 1; }
    else { const o = { x: m.x + m.ux * (D + 0.3), y: REG.y0 + hauteur(e, true), z: m.z + m.uz * (D + 0.3) }; b = nouveau(m, o, [-m.ux * 0.8 + m.dx * 1.2, 1.2, -m.uz * 0.8 + m.dz * 1.2]); if (pris) b.contre = 1; }
    return b;
  }
  const claquable = b => !b.ok && !b.perdu && !b.cl && (b.ar || b.pl) && !b.contre && b.y > 2.3;
  // La claquette : on touche le ballon qui ressort de l'arceau, il repart vers le cercle. ecart : 0 (en plein centre) à 1 (au bord du ballon).
  function claquer(s, b, ecart) {
    if (!claquable(b)) return false;
    const T = 0.62 * Math.sqrt(REG.g / gDe(s.p)), q = posP(s.p, s.t + T), a = s.h() * 6.283, e = 0.04 + 0.3 * borne(ecart, 0, 1) * Math.sqrt(s.h());
    b.vx = (q[0] + e * Math.cos(a) - b.x) / T; b.vz = (q[1] + e * Math.sin(a) - b.z) / T; b.vy = (REG.hp + 0.02 - b.y) / T + 0.5 * gDe(s.p) * T; b.vx -= 0.5 * s.vent * T; b.cl = 1; b.ar = b.pl = 0; b.lent = 0; s.evts.push({ k: "claque", b }); return true;
  }
  // La claquette au clavier : juste quand le ballon plafonne ; une touche tapée dans le vide se bloque un moment.
  function claquerTouche(s) { const b = s.balles.find(claquable); if (s.bloqueR > 0 || !b) { s.bloqueR = 0.9; return false; } return claquer(s, b, borne(0.1 + Math.abs(b.vy) / 2.2, 0, 1)); }
  // Un choc : rebond le long de la normale, et le glissement au contact se change en partie en rotation (l'effet rétro du tir plaque le ballon sur la planche).
  function choc(b, nx, ny, nz, pen, ux, uz, e) {
    b.x += nx * pen; b.y += ny * pen; b.z += nz * pen; const vx = b.vx - ux, vz = b.vz - uz, vn = vx * nx + b.vy * ny + vz * nz; if (vn >= 0) return 0;
    const r = REG.r, cx = -r * nx, cy = -r * ny, cz = -r * nz; let gx = vx - vn * nx + b.wy * cz - b.wz * cy, gy = b.vy - vn * ny + b.wz * cx - b.wx * cz, gz = vz - vn * nz + b.wx * cy - b.wy * cx;
    const k = -REG.frot; gx *= k; gy *= k; gz *= k; b.vx += -(1 + e) * vn * nx + gx; b.vy += -(1 + e) * vn * ny + gy; b.vz += -(1 + e) * vn * nz + gz;
    const i = 1.5 / (r * r); b.wx += i * (cy * gz - cz * gy); b.wy += i * (cz * gx - cx * gz); b.wz += i * (cx * gy - cy * gx); return -vn;
  }
  function boiteChoc(b, X, Z, u, x0, x1, y0, y1, z0, z1, e) {
    const x = b.x - X, z = b.z - Z, cx = borne(x, x0, x1), cy = borne(b.y, y0, y1), cz = borne(z, z0, z1), dx = x - cx, dy = b.y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= REG.r * REG.r) return 0;
    if (d2 < 1e-9) return choc(b, 0, 0, 1, REG.r, u[2], u[3], e); const d = Math.sqrt(d2); return choc(b, dx / d, dy / d, dz / d, REG.r - d, u[2], u[3], e);
  }
  // Un ballon, un pas : air, panneau, arceau, filet, sol. Sert au jeu et aux essais « de tête » (jauge, étalon).
  function volBalle(s, b, t, dt) {
    const p = s.p, ay = -gDe(p); const vt = s.vent && !b.ok ? s.vent : 0, avant = b.y; b.t += dt; b.x += (b.vx + 0.5 * vt * dt) * dt; b.y += (b.vy + 0.5 * ay * dt) * dt; b.z += b.vz * dt; b.vy += ay * dt; b.vx += vt * dt;
    const R = p.R, u = posP(p, t), x = b.x - u[0], z = b.z - u[1], eA = p.froid ? 0.24 : REG.eA, eP = p.froid ? 0.52 : REG.eP;
    if (b.y > 2.5 && b.y < 4.3 && Math.abs(x) < 1.2 && z < 0.6 && z > -1.2) {
      let c = boiteChoc(b, u[0], u[1], u, -REG.ph, REG.ph, REG.pb, REG.pt, -R - 0.15 - REG.ep, -R - 0.15, eP); if (c) { if (!b.pl) b.pl = 1; if (c > 0.6) s.evts.push({ k: "planche", b, v: c }); }
      if (b.y < 3.4) { c = boiteChoc(b, u[0], u[1], u, -0.06, 0.06, 2.98, REG.hp, -R - 0.15, -R, eA); if (c > 0.3) b.ar = 1; }
    }
    const ro = Math.hypot(b.x - u[0], b.z - u[1]);
    if (!b.ok && Math.abs(b.y - REG.hp) < 0.16 && ro < R + 0.16 && ro > 0.001) {
      const nx = b.x - u[0], nz = b.z - u[1], cx = nx / ro * R, cz = nz / ro * R, dx = nx - cx, dy = b.y - REG.hp, dz = nz - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), l = REG.r + 0.011;
      if (d < l && d > 1e-6) { const c = choc(b, dx / d, dy / d, dz / d, l - d, u[2], u[3], eA); b.ar = 1; if (c > 0.5) s.evts.push({ k: "arceau", b, v: c }); }
    }
    if (!b.ok && !b.perdu && avant >= REG.hp && b.y < REG.hp && ro < R) { b.ok = 1; b.tf = 0.34; b.force = Math.hypot(b.vx, b.vz); return 1; }
    if (b.tf > 0) { b.tf -= dt; const k = 1 - 9 * dt; b.vx = u[2] + (b.vx - u[2]) * k; b.vz = u[3] + (b.vz - u[3]) * k; b.vx += (u[0] - b.x) * 30 * dt; b.vz += (u[1] - b.z) * 30 * dt; if (b.vy < -2.6) b.vy += 26 * dt; }
    if (b.y < REG.r) { b.y = REG.r; if (b.vy < 0) { const c = -b.vy, e = p.froid ? 0.4 : REG.eS; if (c > 0.8) s.evts.push({ k: "sol", b, v: c }); choc(b, 0, 1, 0, 0, 0, 0, c > 0.5 ? e : 0); } b.vx *= 1 - 0.5 * dt; b.vz *= 1 - 0.5 * dt; }
    if (b.z < -2.5 && b.vz < 0) b.vz *= -0.5;                                    // le fond : tapis, grillage ou bâche
    return 0;
  }
  // Le ballon arrêté en route : arrivé à la hauteur des gants, des cartons ou de la gaine, il repart vers le tireur.
  function contre(s, b) {
    const q = b.bloc, m = b.m, f = (b.x - m.x) * m.ux + (b.z - m.z) * m.uz; if (f < q.f) return;
    b.contre = 1; if (q.d) { q.d.gele = 0.5; q.d.ballon = b.y; } b.vx = -m.ux * 1.6 + m.dx * (s.h() - 0.5) * 2; b.vz = -m.uz * 1.6 + m.dz * (s.h() - 0.5) * 2; b.vy = -1; b.bloc = null; s.evts.push({ k: "contre", b, d: q.d, ob: q.ob });
  }
  function unPasDef(s, d, dt) {
    const q = d.d, x = tirDe(s); d.ph += 6.2832 / q.per * dt; if (d.y <= 0 && d.gele <= 0) d.q += borne(q.amp * Math.sin(d.ph) - d.q, -1.6 * dt, 1.6 * dt); d.gele -= dt; d.usure = Math.max(0, d.usure - 0.22 * dt);
    const vise = !!(s.g && s.g.t > REG.bref) && !x.contre; d.bras += ((vise || d.y > 0 || d.feinte > 0 ? 1 : 0.25) - d.bras) * Math.min(1, 14 * dt);
    if (d.y > 0 || d.v > 0) { d.v -= gDe(s.p) * dt; d.y += d.v * dt; if (d.y <= 0) { d.y = 0; d.v = 0; d.rep = 0.6; d.tr = 0; d.ballon = 0; } return; }
    const sauter = () => { d.v = q.saut * Math.sqrt(gDe(s.p) / REG.g); d.y = 0.001; d.feinte = 0; s.evts.push({ k: "saute", d }); };
    if (d.rep > 0) { d.rep -= dt; return; }
    if (d.feinte > 0) { d.feinte -= dt; if (d.feinte <= 0) sauter(); return; }
    // Il part assez tard pour être en l'air au lâcher, quel que soit le saut.
    if (vise) { d.tr += dt; if (s.g.t > s.tA - 0.28 && d.tr > d.rt * 0.6) sauter(); } else d.tr = Math.max(0, d.tr - 2 * dt);
  }
  // Un panier : sa valeur (base) fois le multiplicateur, qui monte à chaque lâcher pile au sommet. Cinq de suite : le prochain saut est un dunk offert, en plus du parcours.
  function marquer(s, b) {
    const st = s.st, x = b.x_, direct = !b.ar && !b.pl && !b.cl, planche = !!b.pl && !b.ar && !b.cl; s.serie++; s.rang++; st.serie = Math.max(st.serie, s.serie); st.paniers++; if (direct) st.directs++; if (planche) st.planches++; if (b.cl) st.claquettes++; if (b.dunk) s.dunks++; if (b.reprise) s.reprises++; if (b.fin1) st.buzzers++;
    const X = b.offert ? { D: 0 } : x, v = Math.round(base(X, { dunk: b.dunk, rate: b.ar, net: direct || planche, planche: planche, reprise: b.reprise, pile: b.pile && (direct || planche) }) * s.mult), avant = s.mult, deja = s.pts >= but(s); s.pts += v; const g = valeur(s.p, s.pts) - valeur(s.p, s.pts - v); s.mult = Math.min(REG.multMax, s.mult + ((direct || planche) && b.pile ? REG.multPile : REG.multPas));
    const mot = b.fin1 ? "Au buzzer x2" : b.or ? "Ballon d'or x2" : b.dunk ? "Dunk" : planche ? x.planche ? "Planche x2" : "Planche" : b.reprise ? "Reprise" : direct ? "Sans toucher" : b.cl ? "Claquette" : "Rattrapé";
    if (s.rang >= REG.cinq && !b.offert && !s.sonne && restants(s) > 0) { s.rang = 0; s.dunk = true; if (!s.g && s.dep <= 0) preparer(s); s.evts.push({ k: "dunk" }); }
    s.evts.push({ k: "panier", b, v, g, direct, planche, monte: s.mult > avant, mot }); if (!deja && s.pts >= but(s) && !s.p.rival) s.evts.push({ k: "but" });
  }
  // Un raté casse la série ; une vraie faute retire un demi au multiplicateur, un geste presque bon le laisse (demande du pharmacien, 27 décembre : chaque panier compte, un raté ne ruine pas la partie).
  function rater(s, b) { b.perdu = 1; s.serie = s.rang = 0; if (b.pire !== 1) s.mult = Math.max(1, s.mult - REG.multRate); s.evts.push({ k: "rate", b, contre: b.contre, mot: b.cl ? "" : b.mot }); }
  function unPas(s) {
    const dt = PAS, p = s.p, g = s.g, x = tirDe(s), w = dt * (g && (g.dunk || x.fin) && Math.abs(g.t - s.tA) < REG.ralenti[0] ? REG.ralenti[1] : 1); s.tr += dt; s.t += w; if (!s.parti && s.tr > (s.attente || REG.attente)) s.parti = true; s.pret -= dt; s.bloqueR -= dt; if (s.suite) s.suite.t += dt;
    // Entre deux étapes : on court à la marque suivante, le rail se lance ou s'arrête.
    if (s.dep > 0) { s.dep -= dt; p.rk = mel(s.rk0, s.rk1, borne(1 - s.dep / REG.dep, 0, 1)); if (s.dep <= 0) p.rk = s.rk1; }
    else if (!s.fini && !s.sonne && restants(s) > 0 && !s.g && suivant(s).e !== s.eCour && !s.dunk && !enJeu(s) && !(s.suite && s.suite.dunk && s.suite.t < 1.6)) { s.dep = REG.dep; s.rk0 = p.rk || 0; s.rk1 = suivant(s).roule ? 1 : 0; s.pret = Math.max(s.pret, 0.1); s.suite = null; installer(s); s.evts.push({ k: "marque" }); }
    // En course, il va et vient sur sa ligne ; la visée garde son élan.
    if (x.course && !s.dunk && s.dep <= 0 && !s.sonne) { if (!g) { const v = (s.cv || x.cote * REG.elan) > 0 ? 1 : -1, but1 = s.cx > 0.95 ? -1 : s.cx < -0.95 ? 1 : v; s.cv += borne(but1 * REG.elan - s.cv, -6 * dt, 6 * dt); } else { if (g.t > s.tA) s.cv *= 1 - 3 * dt; if (g.lache === null && g.t < s.tA + 0.02) s.der += Math.sign(s.cv || 1) * REG.course * dt; } s.cx = borne(s.cx + s.cv * dt * (g ? 0.8 : 1), -1.9, 1.9); } else if (!x.course || s.dunk) { s.cx *= 1 - 5 * dt; s.cv = 0; }
    if (s.vol > 0 && s.dep <= 0 && s.pret <= 0 && !s.dunk) { const a = s.vol; s.vol -= dt; if (a > REG.reprise && s.vol <= REG.reprise) s.evts.push({ k: "arrive" }); if (s.vol <= 0) { s.vol = 0; s.evts.push({ k: "recu" }); } }
    if (!g && !enJeu(s)) s.phC += 1.3 * dt;
    // Un doigt posé trop tôt : le saut part quand le ballon est là, sans la prime de la reprise.
    if (s.veut !== null && peutTirer(s) && (s.vol <= 0 || !x.passe)) presser(s, s.veut);
    if (g && s.g === g) {
      if (g.lache !== null) { g.part -= dt; if (g.part <= 0) partir(s, g.lache); }
      // Retombé ballon en main : rien n'est perdu, sauf du temps ; il faut lever le doigt et recommencer.
      else { g.t += dt; if (g.t > s.tA + (g.dunk ? REG.dunkM : REG.chute)) { s.suite = { e: g.t - s.tA, t: 0, dunk: g.dunk, tA: s.tA, i: s.i, garde: true, lat: 0, cx: s.cx, arc: s.arc }; s.g = null; s.pret = g.dunk ? 1.2 : 0.3; const f = s.finT; preparer(s); s.vol = 0; if (f) s.finT = f; s.evts.push({ k: "garde" }); } }
    }
    for (const d of s.def) unPasDef(s, d, w);
    if (s.parti && !s.sonne) {
      // Le dernier tir a sa propre horloge ; le saut commencé avant la fin compte.
      if (suivant(s).fin && !s.dunk && restants(s) > 0 && libre(s) && !s.g) { s.finT -= dt; if (s.finT <= 0) { s.sonne = true; s.i = p.nb; s.evts.push({ k: "buzzer" }); } }
      s.reste -= dt; if (s.reste <= 0) { s.reste = 0; if (!s.g) { s.sonne = true; s.evts.push({ k: "buzzer" }); } }
    }
    for (let i = s.balles.length - 1; i >= 0; i--) {
      const b = s.balles[i]; if (b.bloc) contre(s, b);
      if (volBalle(s, b, s.t, w)) marquer(s, b);
      if (!b.ok && !b.perdu) {
        // Coincé entre arceau et planche, ou qui n'en finit pas de tourner : un coup de pouce, visible, en moins de deux secondes.
        const v = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz; b.lent = b.y > 2.4 && (v < 0.5 || b.t > 4.5) ? b.lent + dt : Math.max(0, b.lent - dt); if (b.lent > 0.5) { b.lent = 0; b.vz += 1.5; b.vy += 1.9; b.vx += 1.2 * (s.h() - 0.5); s.debloques++; s.evts.push({ k: "pousse", b }); }
        if (b.y < (b.contre ? 1.2 : 2.15) && b.vy < 0 && b.t > 0.3 || b.t > 7) rater(s, b);
      } else { b.fin = (b.fin || 0) + dt; if (b.fin > 2.2) s.balles.splice(i, 1); }
    }
    // Le rival répond à chaque ballon tombé.
    if (p.rival) { const faits = s.i - s.balles.reduce((a, b) => a + (!b.ok && !b.perdu && !b.offert ? 1 : 0), 0); while (s.repondu < faits) { const v = p.rep[s.repondu++]; if (v) { s.adv += v; s.evts.push({ k: "adverse", v, g: valeur(p, s.adv) - valeur(p, s.adv - v) }); } } }
    if (!s.g && !enJeu(s) && (s.sonne || restants(s) <= 0 && !s.dunk)) { if (p.rival) while (s.repondu < p.nb) s.adv += p.rep[s.repondu++]; s.fini = true; s.reussi = s.pts >= but(s); }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score, le seul que le joueur voit, à l'unité : 1 000 x coefficient à l'objectif (une part q des paniers, sans lâcher pile), 1 500 à mi-chemin du sans-raté, 2 000 si tout rentre, 2 450 si tout rentre pile, temps et précision en plus.
  // valeur : ce que valent tant de paniers, avant comme après l'objectif, sans palier ; le « + » de chaque panier est la différence, au point près. bonus, à la fin d'un niveau réussi : [temps gardé, précision].
  const PAL = [1, 1.5, 2, 2.45], valeur = (p, pts) => { const B = p.pal; let i = 1; while (i < 3 && pts > B[i]) i++; return Math.round((pts < B[0] ? pts / B[0] : PAL[i - 1] + (PAL[i] - PAL[i - 1]) * (pts - B[i - 1]) / (B[i] - B[i - 1])) * 1000 * p.coef); };
  const bonus = s => s.fini && s.reussi ? [REG.tempsMax * borne((s.bonusT - 0.1) / (REG.vite - 0.1), 0, 1.1), REG.fin * s.fin / Math.max(1, s.nfin)].map(u => Math.round(u * 1000 * s.p.coef)) : [0, 0];
  function score(s) { const q = bonus(s); return Math.min(3000 * s.p.coef, valeur(s.p, s.pts) + q[0] + q[1]); }
  // Pour les étoiles : le score, plus la part déjà gagnée du temps gardé et de la précision, versés au dernier ballon.
  const enVue = s => { const v = score(s), p = s.p; if (s.fini) return v; const x = borne(s.i / p.nb, 0, 1) * borne(s.pts / but(s), 0, 1); return v + x * 1000 * p.coef * (0.6 * REG.tempsMax * borne((s.reste / p.T - 0.1) / (REG.vite - 0.1), 0, 1.1) + REG.fin * s.fin / Math.max(1, s.nfin)); };
  const coeur = { enVue, REG, NIV, DUR, PAS, plan, parfait, propre, marque, posP, creer, lieuTir, tirDe, suivant, presser, viser, deviation, lever, abandonner, visee, instant, hauteur, course, main, tir, essai, banque, obstacle, heurte, partir, feinter, claquer, claquable, peutTirer, enJeu, estOr, unPas, pas, score, valeur, bonus, but, gDe, tolere, claquerTouche, restants, recentrer };

  /* ================= Le dessin et les commandes (navigateur seulement) ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // Teinte d'une couleur #rrggbb : v < 0 assombrit, v > 0 éclaircit.
  const TEINTES = new Map();
  const teinte = (c, v) => { const k = c + v; let q = TEINTES.get(k); if (q) return q; const n = c[0] === "#" ? parseInt(c.slice(1), 16) : c.match(/\d+/g).reduce((s, x) => s * 256 + +x, 0), f = x => Math.round(v < 0 ? x * (1 + v) : x + (255 - x) * v); q = "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; if (TEINTES.size > 900) TEINTES.clear(); TEINTES.set(k, q); return q; };
  const voile = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  // L'espace vu : une caméra derrière le tireur, décalée d'un côté (sig) et tournée entre lui et le panier : on le voit de dos, en trois quarts, et le panier reste dégagé.
  // Les verticales restent verticales (chambre d'architecte).
  function espace(ctx0) {
    const E = { g: ctx0, phi: 0, D: 4, F: 560, X: 0, Z: 0, co: 1, si: 0 };
    E.regler = (phi, D, sig) => {
      sig = sig === undefined ? 1 : sig; const rec = 4.1 + 0.5 * (D - 3.7), lat = 1.7 * sig, th = Math.atan2(lat, rec), s0 = Math.sin(phi), c0 = Math.cos(phi); E.F = 122 * Math.hypot(rec, lat); E.D = D; E.phi = phi + th - Math.atan(62 * sig / E.F);
      E.si = Math.sin(E.phi); E.co = Math.cos(E.phi); E.X = (D + rec) * s0 + lat * c0; E.Z = (D + rec) * c0 - lat * s0;
    };
    const cs = (x, y, z) => { const dx = x - E.X, dz = z - E.Z; return [dx * E.co - dz * E.si, y, -(dx * E.si + dz * E.co)]; };
    const ec = q => { const k = E.F / q[2]; return [180 + q[0] * k, REG.cy - (q[1] - REG.hc) * k, k, q[2]]; };
    E.prof = (x, z) => -((x - E.X) * E.si + (z - E.Z) * E.co);
    E.P = (x, y, z) => { const q = cs(x, y, z); if (q[2] < 0.3) q[2] = 0.3; return ec(q); };
    const chemin = pts => {                                                     // un polygone de l'espace, coupé au plan proche
      const Q = pts.map(p => cs(p[0], p[1], p[2])), S = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], A = a[2] >= 0.3, B1 = b[2] >= 0.3; if (A) S.push(ec(a)); if (A !== B1) { const u = (0.3 - a[2]) / (b[2] - a[2]); S.push(ec([mel(a[0], b[0], u), mel(a[1], b[1], u), 0.3])); } }
      if (S.length < 3) return false; const g = E.g; g.beginPath(); S.forEach((s, i) => i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1])); g.closePath(); return true;
    };
    E.poly = (pts, f, tr, lw) => { if (!chemin(pts)) return; if (f) { E.g.fillStyle = f; E.g.fill(); } if (tr) { E.g.strokeStyle = tr; E.g.lineWidth = lw || 1; E.g.lineJoin = "round"; E.g.stroke(); } };
    E.lin = (A, B1, ...p) => { const a = E.P(...A), b = E.P(...B1), q = E.g.createLinearGradient(a[0], a[1], b[0], b[1]); for (let i = 0; i < p.length; i += 2) q.addColorStop(p[i], p[i + 1]); return q; };
    E.trait = (A, B1, c, l) => {                                                // un trait dans l'espace, d'épaisseur l en mètres
      let a = cs(...A), b = cs(...B1); if (a[2] < 0.3 && b[2] < 0.3) return; if (a[2] < 0.3 || b[2] < 0.3) { const u = (0.3 - a[2]) / (b[2] - a[2]), m = [mel(a[0], b[0], u), mel(a[1], b[1], u), 0.3]; if (a[2] < 0.3) a = m; else b = m; }
      const p = ec(a), q = ec(b), g = E.g; g.strokeStyle = c; g.lineWidth = Math.max(0.5, l * Math.min(p[2], q[2])); g.lineCap = "round"; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    };
    E.boite = (x0, x1, y0, y1, z0, z1, c, c2) => {                              // une boîte : les seules faces vues, éclairées chacune à sa façon
      const h = c2 || teinte(c, 0.22); if (REG.hc > y1) E.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], h); if (REG.hc < y0) E.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], teinte(c, -0.5));
      if (E.X > x1) E.poly([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], teinte(c, -0.34)); if (E.X < x0) E.poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], teinte(c, -0.2)); if (E.Z > z1) E.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c);
    };
    E.arc = (R0, a0, a1, zc, l, c) => { const n = 28; for (let i = 0; i < n; i++) { const a = mel(a0, a1, i / n), b = mel(a0, a1, (i + 1.08) / n), f = (r, t) => [r * Math.sin(t), 0, zc + r * Math.cos(t)]; E.poly([f(R0 - l / 2, a), f(R0 + l / 2, a), f(R0 + l / 2, b), f(R0 - l / 2, b)], c); } };
    E.sol = (x0, x1, z0, z1, c) => E.poly([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], c);
    E.disque = (x, z, r, c, y) => { const L = []; for (let i = 0; i < 20; i++) L.push([x + r * Math.cos(i * 0.31416), y || 0, z + r * Math.sin(i * 0.31416)]); E.poly(L, c); };
    E.halo = (x, y, z, r, c, a) => { const p = E.P(x, y, z), g = E.g; if (p[3] <= 0.31) return; const R1 = r * p[2], q = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R1); q.addColorStop(0, voile(c, a)); q.addColorStop(0.35, voile(c, a * 0.4)); q.addColorStop(1, voile(c, 0)); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = q; g.fillRect(p[0] - R1, p[1] - R1, 2 * R1, 2 * R1); g.restore(); };
    E.ombre = (x, z, rx, rz, a) => { const p = E.P(x, 0, z), g = E.g; if (p[3] <= 0.31 || a <= 0.01) return; g.save(); g.translate(p[0], p[1]); g.scale(rx * p[2], Math.max(1, rz * p[2] * REG.hc / p[3])); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, "rgba(12,2,40," + a + ")"); q.addColorStop(0.6, "rgba(12,2,40," + a * 0.6 + ")"); q.addColorStop(1, "rgba(12,2,40,0)"); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 6.3); g.fill(); g.restore(); };
    E.bille = (x, y, z, r, c) => { const p = E.P(x, y, z), g = E.g, R1 = r * p[2]; if (p[3] < 0.5) return; const q = g.createRadialGradient(p[0] - R1 * 0.35, p[1] - R1 * 0.4, R1 * 0.1, p[0], p[1], R1); q.addColorStop(0, teinte(c, 0.6)); q.addColorStop(0.45, c); q.addColorStop(1, teinte(c, -0.5)); g.fillStyle = q; g.beginPath(); g.arc(p[0], p[1], R1, 0, 6.3); g.fill(); };
    // Un texte posé sur un mur : (ax, az) est la direction de lecture, haut la hauteur des lettres en mètres.
    E.texte = (t, x, y, z, ax, az, haut, c, police) => { const p = E.P(x, y, z), a = E.P(x + ax * 0.2, y, z + az * 0.2), b = E.P(x, y + 0.2, z), g = E.g; if (p[3] < 0.6 || a[0] <= p[0]) return; g.save(); g.transform((a[0] - p[0]) * 5, (a[1] - p[1]) * 5, (p[0] - b[0]) * 5, (p[1] - b[1]) * 5, p[0], p[1]); g.scale(haut / 20, haut / 20); g.font = "800 20px " + (police || "'Bricolage Grotesque','Trebuchet MS',sans-serif"); g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 0, 0); g.restore(); };
    E.ciel = (...p) => { const g = E.g, q = g.createLinearGradient(0, 0, 0, REG.cy + 4); for (let i = 0; i < p.length; i += 2) q.addColorStop(p[i], p[i + 1]); g.fillStyle = q; g.fillRect(-300, -100, W + 600, H + 200); };
    E.disqueLum = (x, z, r, c, a) => { const p = E.P(x, 0, z), g = E.g; if (p[3] <= 0.31) return; g.save(); g.globalCompositeOperation = "lighter"; g.translate(p[0], p[1]); g.scale(r * p[2], Math.max(1, r * p[2] * REG.hc / p[3])); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, voile(c, a)); q.addColorStop(0.5, voile(c, a * 0.5)); q.addColorStop(1, voile(c, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 6.3); g.fill(); g.restore(); };
    return E;
  }

  /* ================= Les lieux ================= */
  // Un terrain : sol, raquette, lignes. o : couleurs { sol, sol2, raquette, ligne }, lattes (parquet), L (demi-largeur), fond (z du fond).
  function terrain(E, o) {
    const L = o.L || 12, F0 = o.fond === undefined ? -8 : o.fond, Z1 = 14;
    E.sol(-L, L, F0, Z1, E.lin([0, 0, F0], [0, 0, 8], 0, o.sol2, 1, o.sol));
    if (o.lattes) { for (let x = -L; x < L; x += 0.42) { const i = Math.round(x / 0.42); if (i % 3 === 0) E.sol(x, x + 0.42, F0, Z1, "rgba(60,20,0,.055)"); E.trait([x, 0, F0], [x, 0, Z1], o.lattes, 0.012); } for (let i = 0; i < 90; i++) { const x = -L + ((i * 37) % Math.round(2 * L / 0.42)) * 0.42, z = F0 + (i * 1.73) % (Z1 - F0); E.trait([x, 0, z], [x + 0.42, 0, z], o.lattes, 0.012); } }
    if (o.dalles) for (let v = -L; v <= Math.max(L, Z1); v += o.pas || 1.2) { if (v < L) E.trait([v, 0, F0], [v, 0, Z1], o.dalles, 0.014); if (v > F0) E.trait([-L, 0, v], [L, 0, v], o.dalles, 0.014); }
    if (o.raquette) { E.sol(-1.8, 1.8, -1.2, 4.6, o.raquette); E.poly(Array.from({ length: 17 }, (_, i) => { const a = -1.5708 + i * 3.1416 / 16; return [1.8 * Math.sin(a), 0, 4.6 + 1.8 * Math.cos(a)]; }), o.raquette); }
    if (o.ligne) { const c = o.ligne, l = 0.06; for (const x of [-1.8, 1.8]) E.sol(x - l / 2, x + l / 2, -1.2, 4.6, c); E.sol(-1.8, 1.8, 4.6 - l / 2, 4.6 + l / 2, c); E.sol(-Math.min(L, 7.5), Math.min(L, 7.5), -1.2 - l / 2, -1.2 + l / 2, c); E.arc(1.8, -1.5708, 1.5708, 4.6, l, c); E.arc(1.25, -1.5708, 1.5708, 0, l, c); E.arc(REG.trois + 0.12, -1.35, 1.35, 0, l, c); for (const x of [-1.8, 1.8]) for (let i = 0; i < 4; i++) E.sol(x < 0 ? x - 0.18 : x, x < 0 ? x : x + 0.18, 0.9 + i * 0.95, 0.98 + i * 0.95, c); }
  }
  const suite = a => hasard(a * 977 + 5);
  // Une salle : fond, deux murs, plafond.
  function salle(E, L, F0, HT, fond, cote, plaf) {
    E.poly([[-L, HT, F0], [L, HT, F0], [L, HT, 14], [-L, HT, 14]], plaf); E.poly([[-L, 0, F0], [-L, 0, 14], [-L, HT, 14], [-L, HT, F0]], cote); E.poly([[L, 0, F0], [L, 0, 14], [L, HT, 14], [L, HT, F0]], cote); E.poly([[-L, 0, F0], [L, 0, F0], [L, HT, F0], [-L, HT, F0]], fond);
  }
  // L'ombre des angles : là où deux plans se rejoignent, la lumière manque.
  function angles(E, L, F0, a) { E.sol(-L, L, F0, F0 + 1.6, E.lin([0, 0, F0], [0, 0, F0 + 1.6], 0, "rgba(10,2,40," + a + ")", 1, "rgba(10,2,40,0)")); E.poly([[-L, 0, F0 + 0.01], [L, 0, F0 + 0.01], [L, 1, F0 + 0.01], [-L, 1, F0 + 0.01]], E.lin([0, 0, F0], [0, 1, F0], 0, "rgba(10,2,40," + a * 0.8 + ")", 1, "rgba(10,2,40,0)")); }
  // La ville au loin : des façades plantées en couronne, plusieurs plans, fenêtres allumées.
  function ville(E, R0, graine, h0, h1, coul, fen, dens, larg) {
    const h = suite(graine); for (let a = -2.6; a < 2.6;) { const w = (larg || 0.09) * (0.6 + h() * 0.9), H1 = h0 + h() * h() * (h1 - h0), A = -a + 3.1416, r = R0 * (0.95 + 0.1 * h()), f = (t, y) => [r * Math.sin(t), y, r * Math.cos(t)], t0 = A, t1 = A - w; a += w * (0.85 + 0.4 * h()); const kd = h();
      if (E.prof(...[f(A, 0)[0], f(A, 0)[2]]) < 3 && E.prof(...[f(t1, 0)[0], f(t1, 0)[2]]) < 3) { for (let i = 0; i < 40; i++) h(); continue; }
      E.poly([f(t0, 0), f(t1, 0), f(t1, H1), f(t0, H1)], teinte(coul, (kd - 0.5) * 0.3)); if (!fen) continue; const nx = 5, ny = Math.min(14, Math.floor(H1 / (R0 * 0.022))); for (let i = 0; i < nx; i++) for (let j = 1; j < ny; j++) if (h() < dens) { const u = (i + 0.25) / nx, u2 = (i + 0.7) / nx, y = H1 * j / ny; E.poly([f(mel(t0, t1, u), y), f(mel(t0, t1, u2), y), f(mel(t0, t1, u2), y + H1 / ny * 0.5), f(mel(t0, t1, u), y + H1 / ny * 0.5)], h() < 0.8 ? fen : "#BFE3FF"); } }
  }
  const nuage = (E, a, el, t, c, al) => { const X = 180 + Math.tan(borne(a - E.phi, -1.4, 1.4)) * -E.F, Y0 = REG.cy - el * E.F, g = E.g; if (Math.abs(a - E.phi) > 1.2) return; g.fillStyle = voile(c, al); for (const [x, y, r] of [[-34, 4, 15], [-14, -5, 21], [12, -8, 24], [34, 2, 16], [0, 7, 22]]) { g.beginPath(); g.ellipse(X + x * t, Y0 + y * t, r * t * 1.25, r * t * 0.62, 0, 0, 6.3); g.fill(); } };
  const etoiles = (E, n, graine) => { const h = suite(graine), g = E.g; for (let i = 0; i < n; i++) { const a = -2.2 + h() * 4.4, e = 0.08 + h() * 0.9, r = 0.4 + h() * 0.9, al = 0.35 + h() * 0.6, d = a - E.phi; if (Math.abs(d) > 0.6) continue; g.fillStyle = "rgba(255,250,235," + al + ")"; g.beginPath(); g.arc(180 - Math.tan(d) * E.F, REG.cy - e * E.F, r, 0, 6.3); g.fill(); } };
  // Un flacon, un carton : de quoi meubler les rayons.
  const flacon3 = (E, x, y, z, k, c) => { const p = E.P(x, y, z), g = E.g, u = p[2] * k; if (p[3] < 1 || p[0] < -30 || p[0] > W + 30) return; g.save(); g.translate(p[0], p[1]); g.scale(u, u); g.fillStyle = "rgba(255,255,255,.72)"; g.beginPath(); g.roundRect(-0.09, -0.28, 0.18, 0.28, 0.03); g.fill(); g.fillStyle = c; g.fillRect(-0.09, -0.16, 0.18, 0.15); g.fillStyle = "rgba(20,0,60,.25)"; g.fillRect(0.03, -0.28, 0.06, 0.28); g.fillStyle = "#4A2DA0"; g.fillRect(-0.055, -0.35, 0.11, 0.08); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(-0.07, -0.26, 0.025, 0.22); g.restore(); };
  const PALETTE = [O, Y, "#8FC7E8", "#E5B4D9", "#7DC8A4", "#B9A6F0"];
  function rayonnage(E, x0, x1, z, p, haut, graine, givre) {                    // de face, dos au fond ; p : profondeur
    const h = suite(graine), M = givre ? "#AFC9E0" : "#51618F"; E.poly([[x0, 0, z - p], [x1, 0, z - p], [x1, haut, z - p], [x0, haut, z - p]], givre ? "#7FA6C8" : "#231845");
    for (let y = 0.15; y < haut - 0.3; y += 0.72) {
      E.boite(x0, x1, y - 0.06, y, z - p, z, M); for (let x = x0 + 0.12; x < x1 - 0.3;) { const w = 0.22 + h() * 0.42, hb = 0.24 + h() * 0.32; if (h() < 0.66) { const c = givre ? ["#D8E8F4", "#BFD8EC", "#E8F2FA"][Math.floor(h() * 3)] : ["#C99A5E", "#B98546", "#DDB67C", "#E8E1F4"][Math.floor(h() * 4)]; E.boite(x, Math.min(x1 - 0.06, x + w), y, y + hb, z - p + 0.1, z - 0.08, c); const px = x + w / 2; E.poly([[px - 0.07, y + hb * 0.35, z - 0.07], [px + 0.07, y + hb * 0.35, z - 0.07], [px + 0.07, y + hb * 0.65, z - 0.07], [px - 0.07, y + hb * 0.65, z - 0.07]], PALETTE[Math.floor(h() * 6)]); } else { flacon3(E, x + 0.12, y, z - 0.15, 1, PALETTE[Math.floor(h() * 6)]); } x += w + 0.06; }
    }
    for (const x of [x0, x1 - 0.06]) E.boite(x, x + 0.06, 0, haut, z - 0.07, z, teinte(givre ? "#8FB4D2" : O, -0.05));
  }
  // Le public : des gradins de meeples, du fond vers l'avant.
  function gradins(E, x0, x1, z, sens, rangs, graine, nuit) {
    const h = suite(graine), g = E.g; for (let r = rangs - 1; r >= 0; r--) { const Z = z - sens * r * 0.75, Y0 = 0.5 + r * 0.5; E.boite(x0, x1, 0, Y0, Z - 0.75, Z, nuit ? "#1C0B4A" : "#3A2A78"); for (let x = x0 + 0.25; x < x1; x += 0.5) { const p = E.P(x + (r % 2) * 0.25, Y0, Z - 0.3), c = PALETTE[Math.floor(h() * 6)], d = h(); if (d < 0.08 || p[3] < 1 || p[0] < -20 || p[0] > W + 20) continue; const u = p[2]; g.fillStyle = teinte(c, nuit ? -0.45 : -0.12); g.beginPath(); g.ellipse(p[0], p[1] - 0.24 * u, 0.2 * u, 0.3 * u, 0, 0, 6.3); g.fill(); g.fillStyle = teinte(d < 0.5 ? "#F1C9A5" : "#B97F56", nuit ? -0.35 : 0); g.beginPath(); g.arc(p[0], p[1] - 0.62 * u, 0.14 * u, 0, 6.3); g.fill(); if (d > 0.75) { g.strokeStyle = teinte(c, nuit ? -0.35 : 0); g.lineWidth = 0.07 * u; g.lineCap = "round"; g.beginPath(); g.moveTo(p[0] - 0.16 * u, p[1] - 0.35 * u); g.lineTo(p[0] - 0.26 * u, p[1] - 0.8 * u); g.moveTo(p[0] + 0.16 * u, p[1] - 0.35 * u); g.lineTo(p[0] + 0.26 * u, p[1] - 0.8 * u); g.stroke(); } } }
  }
  const lampeSuspendue = (E, x, y, z, HT, c, r) => { E.trait([x, y + 0.2, z], [x, HT, z], "#1A0B3A", 0.03); const p = E.P(x, y, z), g = E.g, u = p[2]; if (p[3] < 1) return; g.fillStyle = "#2B1A5E"; g.beginPath(); g.moveTo(p[0] - 0.34 * u, p[1]); g.quadraticCurveTo(p[0] - 0.3 * u, p[1] - 0.3 * u, p[0], p[1] - 0.34 * u); g.quadraticCurveTo(p[0] + 0.3 * u, p[1] - 0.3 * u, p[0] + 0.34 * u, p[1]); g.fill(); g.fillStyle = teinte(c, 0.6); g.beginPath(); g.ellipse(p[0], p[1], 0.32 * u, 0.09 * u, 0, 0, 6.3); g.fill(); E.halo(x, y - 0.1, z, r || 2.2, c, 0.6); };
  const cone = (E, x, y, z, r, c, a) => { const p = E.P(x, y, z), q = E.P(x, 0, z), g = E.g, G1 = g.createLinearGradient(0, p[1], 0, q[1]); G1.addColorStop(0, voile(c, a)); G1.addColorStop(1, voile(c, 0)); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = G1; g.beginPath(); g.moveTo(p[0] - 0.25 * p[2], p[1]); g.lineTo(p[0] + 0.25 * p[2], p[1]); g.lineTo(q[0] + r * q[2], q[1]); g.lineTo(q[0] - r * q[2], q[1]); g.fill(); g.restore(); E.disqueLum(x, z, r, c, a * 1.5); };
  // Chaque lieu : peindre (décor fixe, mis en réserve), anime (ce qui bouge derrière le jeu), devant (pluie, neige, brume) ;
  // om : décalage de l'ombre par mètre de hauteur et force ; ton : lumière du lieu sur le ballon ; pan : la planche ; bord : couleur d'ambiance de la vignette.
  const LIEUX = {
    gym: { om: [0.12, 0.1, 0.34], ton: ["#FFE3B0", 0.12], pan: "bois", vig: "60,25,10", peindre(E) {
      const L = 4.7, F0 = -8, HT = 6.6; salle(E, L, F0, HT, E.lin([0, 0, F0], [0, HT, F0], 0, "#E9D3AE", 1, "#CDB58F"), E.lin([-L, 3, F0], [-L, 3, 6], 0, "#D9C29A", 1, "#A98D64"), E.lin([0, HT, F0], [0, HT, 4], 0, "#B99A6C", 1, "#6E5234"));
      for (let z = -7; z < 5; z += 2) { E.boite(-L, L, HT - 0.4, HT, z, z + 0.22, "#8A6238"); for (const x of [-2.4, 2.4]) { E.boite(x - 0.75, x + 0.75, HT - 0.62, HT - 0.52, z + 0.9, z + 1.15, "#FFF7DC", "#FFF7DC"); E.halo(x, HT - 0.62, z + 1, 1.5, "#FFF0C0", 0.28); } }
      // De grandes baies au fond : le jour entre, les arbres du parc derrière.
      for (const x of [-3.05, -1.02, 1.02, 3.05]) { E.poly([[x - 0.88, 3.3, F0], [x + 0.88, 3.3, F0], [x + 0.88, 5.7, F0], [x - 0.88, 5.7, F0]], E.lin([x, 3.3, F0], [x, 5.7, F0], 0, "#D8EFC8", 0.35, "#CFEAF6", 1, "#8CC6EC")); for (let i = 0; i < 4; i++) E.bille(x - 0.7 + i * 0.47, 3.4 + (i * 7 % 3) * 0.16, F0 - 0.1, 0.36, "#7FB36B"); E.poly([[x - 0.95, 3.0, F0], [x + 0.95, 3.0, F0], [x + 0.95, 3.3, F0], [x - 0.95, 3.3, F0]], "#D9C29A"); for (const u of [-0.88, 0, 0.88]) E.trait([x + u, 3.3, F0], [x + u, 5.7, F0], "#F8F0DC", 0.07); for (const y of [3.3, 4.5, 5.7]) E.trait([x - 0.88, y, F0], [x + 0.88, y, F0], "#F8F0DC", 0.07); E.halo(x, 4.6, F0, 2.2, "#FFF6D0", 0.32); }
      // Espaliers, tapis, ballons de rééducation.
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const x = s * (2.35 + k * 1.35); E.poly([[x - 0.55, 0.1, F0 + 0.1], [x + 0.55, 0.1, F0 + 0.1], [x + 0.55, 2.75, F0 + 0.1], [x - 0.55, 2.75, F0 + 0.1]], "rgba(110,70,25,.28)"); for (let y = 0.25; y < 2.7; y += 0.24) E.trait([x - 0.55, y, F0 + 0.14], [x + 0.55, y, F0 + 0.14], "#9A6630", 0.05); for (const u of [-0.55, 0.55]) E.trait([x + u, 0.05, F0 + 0.14], [x + u, 2.8, F0 + 0.14], "#7C4F22", 0.09); }
      E.boite(-1.5, 1.5, 0, 2.1, F0, F0 + 0.18, "#5B3FB0"); for (const x of [-0.5, 0.5]) E.trait([x, 0.05, F0 + 0.19], [x, 2.05, F0 + 0.19], "rgba(20,0,60,.45)", 0.03); E.texte("KINÉ", -0.86, 1.4, F0 + 0.2, 1, 0, 0.3, "#ECD567"); E.texte("SPORT", 0.86, 1.4, F0 + 0.2, 1, 0, 0.3, "#ECD567");
      terrain(E, { L, fond: F0, sol: "#E2AE66", sol2: "#C98F49", lattes: "rgba(90,45,10,.2)", raquette: "rgba(109,72,190,.55)", ligne: "rgba(255,251,242,.92)" });
      for (const x of [-3.05, -1.02, 1.02, 3.05]) { E.poly([[x - 0.7, 0, F0 + 0.4], [x + 0.7, 0, F0 + 0.4], [x * 1.25 + 0.95, 0, -2.2], [x * 1.25 - 0.95, 0, -2.2]], E.lin([x, 0, F0], [x, 0, -2.2], 0, "rgba(255,250,225,.6)", 1, "rgba(255,250,225,0)")); E.poly([[x - 0.8, 5.5, F0 + 0.1], [x + 0.8, 5.5, F0 + 0.1], [x * 1.3 + 1.2, 0, -3], [x * 1.3 - 1.2, 0, -3]], E.lin([x, 5, F0], [x * 1.3, 0, -3], 0, "rgba(255,246,210,.2)", 1, "rgba(255,246,210,0)")); }
      angles(E, L, F0, 0.4); for (const [x, z, r, c] of [[-3.4, -6.4, 0.42, O], [-2.5, -6.9, 0.34, "#8FC7E8"], [3.5, -6.2, 0.46, "#7DC8A4"], [2.6, -6.9, 0.32, "#E5B4D9"]]) { E.ombre(x + 0.1, z, r * 1.1, r * 0.6, 0.4); E.bille(x, r, z, r, c); }
    } },
    cour: { om: [-0.7, 0.95, 0.42], ton: ["#FF9A4A", 0.24], pan: "metal", vig: "70,10,30", peindre(E) {
      // Le soleil se couche derrière l'hôpital, dans l'axe du panier ou presque : contre-jour, ombres longues vers le tireur.
      const g = E.g; E.ciel(0, "#2B1B66", 0.3, "#7A3A86", 0.6, "#E0605A", 0.84, "#FFA24E", 1, "#FFE08A"); etoiles(E, 24, 4); const sx = 180 - Math.tan(-0.17 - E.phi) * E.F, sy = REG.cy - 74; if (Math.abs(-0.17 - E.phi) < 1.2) { const q = g.createRadialGradient(sx, sy, 0, sx, sy, 230); q.addColorStop(0, "rgba(255,248,205,1)"); q.addColorStop(0.11, "rgba(255,236,160,1)"); q.addColorStop(0.14, "rgba(255,190,90,.75)"); q.addColorStop(0.45, "rgba(255,140,70,.3)"); q.addColorStop(1, "rgba(255,120,70,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
      for (const [a, e, t, al] of [[0.42, 0.3, 1.2, 0.34], [-0.2, 0.42, 1.5, 0.26], [0.9, 0.24, 1.3, 0.34], [-0.85, 0.32, 1.4, 0.32], [0.05, 0.2, 1, 0.3]]) nuage(E, a, e, t, "#FF8C7A", al);
      ville(E, 120, 3, 5, 17, "#5B2A62", null, 0); ville(E, 62, 8, 4, 11, "#3A1A4E", "#FFD98A", 0.24, 0.15);
      // L'hôpital : un grand bâtiment, sa croix, ses fenêtres.
      E.boite(-19, -5, 0, 11, -44, -36, "#2A1244"); for (let i = 0; i < 10; i++) for (let j = 1; j < 7; j++) if ((i * 7 + j * 5) % 4) E.poly([[-18.4 + i * 1.35, j * 1.5, -35.9], [-17.6 + i * 1.35, j * 1.5, -35.9], [-17.6 + i * 1.35, j * 1.5 + 0.8, -35.9], [-18.4 + i * 1.35, j * 1.5 + 0.8, -35.9]], (i + j) % 3 ? "#FFCB6B" : "#FFE9B8"); E.boite(-13.4, -10.6, 11, 13.8, -40, -39.6, "#1E0C38"); E.boite(-12.3, -11.7, 11.3, 13.5, -39.5, -39.3, "#6CF0A8"); E.boite(-13.1, -10.9, 12.1, 12.7, -39.5, -39.3, "#6CF0A8"); E.halo(-12, 12.4, -39, 4, "#5CF0A0", 0.6);
      for (const [x, z, r] of [[8.5, -20, 2.4], [12, -17, 3], [-22, -18, 3], [16, -6, 3], [-15, -4, 2.8], [-17, 3, 3.2], [18, 4, 3]]) { E.trait([x, 0, z], [x, 3, z], "#22102E", 0.4); for (const [u, v, k] of [[0, 4, 1], [-0.7, 3.2, 0.75], [0.7, 3.3, 0.8]]) { const p = E.P(x + u * r * 0.7, v * r * 0.42 + 1.6, z); if (p[3] < 1) continue; g.fillStyle = "#2B1238"; g.beginPath(); g.arc(p[0], p[1], r * k * 0.62 * p[2], 0, 6.3); g.fill(); } }
      terrain(E, { L: 40, fond: -16, sol: "#A2545C", sol2: "#D8804F", raquette: "rgba(76,40,130,.75)", ligne: "rgba(255,238,205,.9)" }); E.sol(-40, 40, -16, -9, "rgba(50,20,60,.45)");
      // La lumière rase glisse sur l'enrobé.
      E.poly([[1.6, 0, -14], [3.4, 0, -14], [2.4, 0, 9], [-3, 0, 9]], E.lin([0, 0, -14], [0, 0, 8], 0, "rgba(255,214,130,.6)", 1, "rgba(255,190,110,0)"));
      // Le grillage : poteaux et mailles.
      for (let x = -12; x <= 12; x += 2.4) E.trait([x, 0, -7.6], [x, 3.4, -7.6], "#2A1238", 0.09); for (let x = -12; x < 12.1; x += 0.45) { E.trait([x, 0, -7.6], [x + 1.6, 3.4, -7.6], "rgba(42,18,56,.42)", 0.018); E.trait([x, 0, -7.6], [x - 1.6, 3.4, -7.6], "rgba(42,18,56,.42)", 0.018); } E.trait([-12, 3.4, -7.6], [12, 3.4, -7.6], "#2A1238", 0.09);
      E.boite(-5.2, -3.4, 0.4, 0.5, -7, -6.5, "#7A3B24"); for (const x of [-5, -3.6]) E.boite(x, x + 0.1, 0, 0.4, -6.9, -6.6, "#2A1238");
    }, devant(E, t, g) { const d = -0.17 - E.phi; if (Math.abs(d) > 0.34) return; const sx = 180 - Math.tan(d) * E.F, sy = REG.cy - 74; g.save(); g.globalCompositeOperation = "lighter"; for (const [u, r, c, a] of [[0.5, 22, "#FF9A4A", 0.08], [0.95, 11, "#FFD98A", 0.12], [1.35, 34, "#E5608A", 0.06], [1.7, 15, "#8FC7E8", 0.08]]) { g.fillStyle = voile(c, a); g.beginPath(); g.arc(mel(sx, 180, u), mel(sy, 340, u), r, 0, 6.3); g.fill(); } g.restore(); } },
    quai: { om: [0.05, 0.05, 0.4], ton: ["#7FA8E8", 0.2], pan: "ordo", vig: "4,8,40", peindre(E) {
      const g = E.g; E.ciel(0, "#0C1440", 0.55, "#27408A", 0.85, "#6E7FC0", 1, "#E8A98A"); etoiles(E, 40, 9); ville(E, 90, 5, 4, 12, "#1C2A5E", "#FFD98A", 0.14); ville(E, 48, 6, 3, 7, "#131D48", "#FFD98A", 0.1, 0.16);
      terrain(E, { L: 30, fond: -7, sol: "#39456F", sol2: "#26305A", dalles: "rgba(10,14,50,.5)", pas: 2.4, raquette: "rgba(50,110,170,.38)", ligne: "rgba(236,213,103,.85)" });
      // Le bâtiment et ses quais : rideaux métalliques, butoirs, numéros, lampes au sodium.
      E.boite(-11, 11, 0, 6.2, -10, -7, "#5B6AA0"); for (let y = 0.8; y < 6; y += 0.8) E.trait([-11, y, -6.99], [11, y, -6.99], "rgba(20,26,70,.35)", 0.03);
      for (const [x, k, lum] of [[-6.6, 1, 0], [-2.2, 2, 1], [2.2, 3, 0], [6.6, 4, 1]]) { E.poly([[x - 1.55, 0.9, -6.98], [x + 1.55, 0.9, -6.98], [x + 1.55, 4.1, -6.98], [x - 1.55, 4.1, -6.98]], lum ? E.lin([x, 0.9, -7], [x, 4.1, -7], 0, "#FFE6A8", 1, "#E8A24E") : "#8E9AC6"); if (lum) { for (let i = 0; i < 3; i++) E.boite(x - 1.2 + i * 0.85, x - 0.5 + i * 0.85, 0.9, 1.7 + (i % 2) * 0.6, -7, -6.97, ["#B98546", "#8C5F2E", "#C99A5E"][i]); E.halo(x, 2.6, -6.9, 3.2, "#FFC060", 0.34); } else for (let y = 1.1; y < 4.1; y += 0.22) E.trait([x - 1.55, y, -6.96], [x + 1.55, y, -6.96], "rgba(30,38,90,.4)", 0.035);
        for (const s of [-1, 1]) { const X = x + s * 1.75; for (let i = 0; i < 9; i++) E.poly([[X - 0.12, 0.9 + i * 0.36, -6.96], [X + 0.12, 0.98 + i * 0.36, -6.96], [X + 0.12, 1.16 + i * 0.36, -6.96], [X - 0.12, 1.08 + i * 0.36, -6.96]], i % 2 ? "#161A40" : Y); } E.boite(x - 1.6, x + 1.6, 0, 0.88, -7, -6.7, "#434E80"); for (const s of [-0.9, 0.9]) E.boite(x + s - 0.15, x + s + 0.15, 0.35, 0.85, -6.7, -6.55, "#14183C"); E.texte("QUAI " + k, x, 4.62, -6.9, 1, 0, 0.42, C); }
      for (const x of [-4.4, 0, 4.4]) { E.boite(x - 0.3, x + 0.3, 5.3, 5.45, -6.98, -6.2, "#20285C"); E.halo(x, 5.25, -6.3, 3, "#FFB347", 0.5); cone(E, x, 5.2, -6.2, 2, "#FFB347", 0.2); E.poly([[x - 0.35, 0, -6], [x + 0.35, 0, -6], [x + 0.75, 0, 5], [x - 0.75, 0, 5]], E.lin([x, 0, -6], [x, 0, 5], 0, "rgba(255,190,90,.55)", 1, "rgba(255,190,90,0)")); }
      // Un camion de livraison, feux allumés, de biais au bord du quai.
      E.ombre(-6.7, -3.4, 2.2, 3, 0.5); E.boite(-8.2, -5.4, 0.7, 3.7, -6.6, -2.2, "#E8E4F4"); E.boite(-8.1, -5.5, 0.4, 0.7, -6.6, -2.1, "#20285C"); E.texte("LOT DU JOUR", -6.8, 2.5, -2.15, 1, 0, 0.36, "#4A2DA0"); for (const x of [-7.9, -5.7]) { E.boite(x - 0.12, x + 0.12, 0.75, 1.05, -2.2, -2.12, "#FF3B2E"); E.halo(x, 0.9, -2, 1.3, "#FF3B2E", 0.7); E.poly([[x - 0.15, 0, -1.9], [x + 0.15, 0, -1.9], [x + 0.3, 0, 2], [x - 0.3, 0, 2]], E.lin([x, 0, -1.9], [x, 0, 2], 0, "rgba(255,70,50,.5)", 1, "rgba(255,70,50,0)")); }
      for (const [x, z] of [[6, -4.6], [6.9, -4.2], [6.4, -4.4]]) E.boite(x - 0.45, x + 0.45, z === -4.4 ? 0.9 : 0.12, z === -4.4 ? 1.6 : 0.9, z - 0.45, z + 0.35, z === -4.4 ? "#DDB67C" : "#B98546");
      // Des flaques qui prennent le ciel.
      for (const [x, z, r] of [[-1.8, 2.2, 0.8], [2.6, 0.6, 1], [0.9, 5.6, 0.7], [-3.4, 4.4, 1.1], [3.7, 4.2, 0.8]]) { E.disque(x, z, r, "rgba(150,170,230,.3)", 0.002); E.disque(x + 0.1, z - 0.1, r * 0.6, "rgba(232,180,160,.25)", 0.002); }
    }, devant(E, t, g, s, calme) { g.strokeStyle = "rgba(200,220,255,.34)"; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 46; i++) { const v = 420 + i % 5 * 70, y = ((calme ? 0 : t * v) + i * 97) % 640 - 10, x = (i * 53.7) % 372 - 6; g.moveTo(x, y); g.lineTo(x - 2.5, y + 13 + i % 4 * 3); } g.stroke(); } },
    reserve: { om: [0.1, 0.08, 0.45], ton: ["#FFC77A", 0.14], pan: "bois", vig: "30,8,30", peindre(E) {
      const L = 4.6, F0 = -9, HT = 6.4; salle(E, L, F0, HT, E.lin([0, 0, F0], [0, HT, F0], 0, "#4C3B7A", 1, "#241650"), "#3A2A68", "#1C1040"); for (let z = -8; z < 5; z += 1.8) E.boite(-L, L, HT - 0.25, HT, z, z + 0.15, "#33235E");
      terrain(E, { L, fond: F0, sol: "#8F86A8", sol2: "#6A5F8C", dalles: "rgba(30,15,70,.35)", pas: 1.5, raquette: "rgba(236,119,57,.32)", ligne: "rgba(236,213,103,.9)" });
      rayonnage(E, -4.5, -1.55, -7.2, 0.8, 4.9, 2); rayonnage(E, -1.45, 1.45, -8, 0.8, 4.9, 3); rayonnage(E, 1.55, 4.5, -7.2, 0.8, 4.9, 4);
      // Les rayons des côtés, vus en enfilade.
      const h = suite(12); for (const s of [-1, 1]) for (let z = -6.4; z < 6; z += 0.1) { if (Math.abs(z * 10 % 11) > 0.5) continue; for (let y = 0.2; y < 4.2; y += 0.72) { const x0 = s > 0 ? 3.75 : -4.55, c = ["#C99A5E", "#B98546", "#DDB67C", "#B9A6F0"][Math.floor(h() * 4)]; E.boite(x0, x0 + 0.8, y - 0.06, y, z, z + 1.1, "#4A5A88"); if (h() < 0.75) E.boite(x0 + 0.08, x0 + 0.72, y, y + 0.3 + h() * 0.25, z + 0.15, z + 0.85, c); } const x1 = s > 0 ? 3.75 : -3.81; E.boite(x1, x1 + 0.06, 0, 4.6, z, z + 0.07, O); }
      for (const z of [-5.6, -1.2, 3]) for (const x of [-2.2, 2.2]) { lampeSuspendue(E, x, 4.9, z, HT, "#FFC061", 1.9); E.disqueLum(x, z, 1.9, "#FFC061", 0.42); }
      angles(E, L, F0, 0.5); E.boite(-3.2, -2.3, 0, 0.15, -5.4, -4.5, "#9A7038"); E.boite(-3.1, -2.4, 0.15, 0.75, -5.3, -4.6, "#DDB67C"); E.boite(-3.05, -2.55, 0.75, 1.2, -5.2, -4.7, "#C99A5E");
      E.texte("RÉSERVE", 0, 5.35, -7.9, 1, 0, 0.42, Y);
    } },
    toit: { om: [0.04, 0.06, 0.42], ton: ["#9FB4FF", 0.16], pan: "verre", vig: "5,2,35", peindre(E) {
      const g = E.g; E.ciel(0, "#070524", 0.6, "#1B1656", 0.9, "#4B2F86", 1, "#8A4C94"); etoiles(E, 150, 2); const a = -0.16, mx = 180 - Math.tan(a - E.phi) * E.F, my = 118; if (Math.abs(a - E.phi) < 1) { const q = g.createRadialGradient(mx, my, 0, mx, my, 90); q.addColorStop(0, "rgba(255,250,220,.55)"); q.addColorStop(1, "rgba(200,200,255,0)"); g.fillStyle = q; g.fillRect(mx - 90, my - 90, 180, 180); g.fillStyle = "#FFF6D8"; g.beginPath(); g.arc(mx, my, 24, 0, 6.3); g.fill(); g.fillStyle = "rgba(190,180,200,.4)"; for (const [x, y, r] of [[-8, -5, 5], [6, 4, 6.5], [-3, 10, 3.5], [9, -10, 3]]) { g.beginPath(); g.arc(mx + x, my + y, r, 0, 6.3); g.fill(); } }
      ville(E, 190, 21, 14, 62, "#2A2266", "#FFD98A", 0.3, 0.06); ville(E, 110, 22, 6, 34, "#1B1550", "#FFE3A0", 0.36, 0.09); ville(E, 60, 23, 2, 13, "#100B38", "#FFC76A", 0.4, 0.14);
      terrain(E, { L: 9.4, fond: -7, sol: "#2C6474", sol2: "#1E4A60", dalles: "rgba(8,20,50,.35)", pas: 1.6, raquette: "rgba(217,70,120,.5)", ligne: "rgba(180,240,255,.92)" });
      // L'acrotère, les édicules, l'enseigne à croix verte.
      E.boite(-9.4, 9.4, 0, 1, -7.3, -7, "#4A3F80"); for (const s of [-1, 1]) E.boite(s > 0 ? 9.2 : -9.5, s > 0 ? 9.5 : -9.2, 0, 1, -7.3, 9, "#40366F"); E.boite(-8.8, -5.4, 0, 2.5, -6.9, -5, "#3A3270"); for (let i = 0; i < 5; i++) E.trait([-8.5 + i * 0.7, 0.4, -4.98], [-8.5 + i * 0.7, 2.1, -4.98], "#241C54", 0.12); E.boite(5.6, 7.4, 0, 1.8, -6.8, -5.4, "#453B7E"); E.disque(6.5, -6.1, 0.6, "#1B1448", 1.81);
      E.trait([4, 1, -6.9], [4, 3.6, -6.9], "#1B1448", 0.12); E.boite(3.6, 4.4, 2.5, 4.9, -7, -6.8, "#0E3A2A"); E.boite(2.8, 5.2, 3.3, 4.1, -7, -6.8, "#0E3A2A"); E.boite(3.72, 4.28, 2.62, 4.78, -6.79, -6.76, "#58F0A0"); E.boite(2.92, 5.08, 3.42, 3.98, -6.79, -6.76, "#58F0A0"); E.halo(4, 3.7, -6.7, 3.2, "#4CF09A", 0.55); E.disqueLum(4, -5, 2.6, "#4CF09A", 0.25);
      for (const s of [-1, 1]) { E.trait([s * 7.4, 0, -5], [s * 7.4, 6, -5], "#1B1448", 0.13); E.boite(s * 7.4 - 0.5, s * 7.4 + 0.5, 5.8, 6.4, -5.1, -4.8, "#D8E4FF"); E.halo(s * 7.4, 6.1, -4.7, 3.4, "#CFE0FF", 0.7); cone(E, s * 4.5, 6, -1, 3.6, "#BFD4FF", 0.1); }
      E.disqueLum(0, 1.6, 5.2, "#9FC0FF", 0.3);
      // Une guirlande d'ampoules tendue au-dessus du terrain.
      for (const [z, y] of [[-4.6, 5.4]]) { let av = null; for (let i = 0; i <= 26; i++) { const x = -7.4 + i * 14.8 / 26, u = (i % 9) / 9, Y1 = y - 0.9 * Math.sin(Math.PI * u), q = [x, Y1, z]; if (av) E.trait(av, q, "#130C3A", 0.03); av = q; if (i % 1 === 0) { E.bille(x, Y1 - 0.08, z, 0.07, ["#FFE08A", "#FF9A6A", "#FFD0E8"][i % 3]); E.halo(x, Y1 - 0.08, z, 0.42, "#FFD98A", 0.5); } } }
    }, anime(E, t, g, s, calme) { const a = 0.36 + (calme ? 0 : 0.03 * t % 1.4), d = a - 0.9 - E.phi; if (Math.abs(d) < 0.5) { const x = 180 - Math.tan(d) * E.F, y = 78 + 8 * Math.sin(a * 3); g.fillStyle = Math.sin(t * 5) > 0 || calme ? "#FF6A5A" : "#FFFFFF"; g.beginPath(); g.arc(x, y, 1.5, 0, 6.3); g.fill(); } } },
    halle: { om: [0.08, 0.1, 0.5], ton: ["#FFD9A0", 0.12], pan: "verre", vig: "25,0,40", peindre(E) {
      const g = E.g, F0 = -11; g.fillStyle = "#140638"; g.fillRect(-20, -20, W + 40, H + 40); salle(E, 13, F0, 9.5, E.lin([0, 0, F0], [0, 9.5, F0], 0, "#4B2390", 1, "#1A0848"), "#2A1066", "#0E0430");
      for (let z = -10; z < 8; z += 3) { E.trait([-13, 8.8, z], [13, 8.8, z], "#3B2478", 0.14); E.trait([-13, 8.2, z], [13, 8.2, z], "#3B2478", 0.1); for (let x = -13; x < 13; x += 1.2) E.trait([x, 8.2, z], [x + 0.6, 8.8, z], "#3B2478", 0.06); }
      gradins(E, -12.5, 12.5, -6.4, 1, 6, 5, false); for (const [x, t, c] of [[-4.6, "SERVICE A", O], [0, "TOURNOI INTER-SERVICES", "#5B3FB0"], [4.8, "SERVICE B", G]]) { const w = x ? 1.5 : 2.6; E.poly([[x - w, 4.7, F0 + 0.1], [x + w, 4.7, F0 + 0.1], [x + w, 5.7, F0 + 0.1], [x - w, 5.7, F0 + 0.1]], c); E.texte(t, x, 5.2, F0 + 0.15, 1, 0, x ? 0.44 : 0.33, C); }
      terrain(E, { L: 13, fond: -6.4, sol: "#C4744A", sol2: "#964A3C", lattes: "rgba(50,10,20,.22)", raquette: "rgba(70,25,140,.72)", ligne: "rgba(255,251,242,.95)" });
      E.boite(-12, 12, 0, 0.75, -6.5, -6.3, "#26076D"); for (let i = 0; i < 9; i++) E.texte(["PHARMACOTECHNIE", "FAIR-PLAY STÉRILE", "LOT CONFORME"][i % 3], -10.6 + i * 2.7, 0.38, -6.25, 1, 0, 0.24, [Y, C, ROSE][i % 3]);
      for (const x of [-4.2, 0, 4.2]) { E.boite(x - 0.55, x + 0.55, 7.7, 8, -4.4, -4, "#FFF7DC", "#FFF7DC"); E.halo(x, 7.7, -4, 3, "#FFE9B0", 0.6); cone(E, x, 7.6, -3.4 + Math.abs(x) * 0.2, 2.6, "#FFE9B0", 0.13); E.poly([[x - 0.3, 0, -5.6], [x + 0.3, 0, -5.6], [x + 0.8, 0, 5], [x - 0.8, 0, 5]], E.lin([x, 0, -5.6], [x, 0, 5], 0, "rgba(255,236,190,.4)", 1, "rgba(255,236,190,0)")); } E.disqueLum(0, 2, 4.4, "#FFE9B0", 0.28);
    } },
    froid: { om: [0.05, 0.06, 0.26], ton: ["#BFE6FF", 0.34], pan: "glace", fil: ["rgba(255,255,255,.98)", "rgba(120,160,205,.75)"], vig: "20,70,130", peindre(E) {
      const L = 4.6, F0 = -8.6, HT = 5.8, g = E.g; salle(E, L, F0, HT, E.lin([0, 0, F0], [0, HT, F0], 0, "#EAF7FF", 1, "#9CCBEA"), E.lin([-L, 3, F0], [-L, 3, 6], 0, "#C9E6F8", 1, "#6FA9D4"), E.lin([0, HT, F0], [0, HT, 5], 0, "#B9DCF2", 1, "#5E98C6"));
      for (let x = -L; x < L; x += 1.15) E.trait([x, 0, F0 + 0.02], [x, HT, F0 + 0.02], "rgba(70,130,180,.3)", 0.03); for (const z of [-6, -2.5, 1]) { E.boite(-2.4, 2.4, HT - 0.16, HT - 0.06, z, z + 0.24, "#FFFFFF", "#FFFFFF"); E.halo(0, HT - 0.15, z + 0.1, 2.6, "#E4F5FF", 0.3); }
      // L'évaporateur, ses deux ventilateurs, ses stalactites.
      E.boite(-1.9, 1.9, 4.35, 5.35, F0, F0 + 0.8, "#DCEBF5"); for (const x of [-0.95, 0.95]) { const p = E.P(x, 4.85, F0 + 0.82), u = p[2]; g.fillStyle = "#3B6E96"; g.beginPath(); g.arc(p[0], p[1], 0.4 * u, 0, 6.3); g.fill(); g.strokeStyle = "#F4FBFF"; g.lineWidth = 0.05 * u; g.stroke(); }
      for (let i = 0; i < 26; i++) { const x = -1.85 + i * 0.148, l = 0.16 + ((i * 37) % 11) * 0.045; E.poly([[x, 4.35, F0 + 0.8], [x + 0.11, 4.35, F0 + 0.8], [x + 0.05, 4.35 - l, F0 + 0.8]], "rgba(240,252,255,.92)"); }
      terrain(E, { L, fond: F0, sol: "#A9D2EC", sol2: "#D9F0FC", dalles: "rgba(70,130,180,.2)", pas: 1.4, raquette: "rgba(80,150,215,.34)", ligne: "rgba(255,255,255,.96)" });
      rayonnage(E, -4.5, -2.25, -7.6, 0.8, 3.9, 6, 1); rayonnage(E, 2.25, 4.5, -7.6, 0.8, 3.9, 7, 1); E.poly([[-1.1, 0, F0 + 0.03], [1.1, 0, F0 + 0.03], [1.1, 2.9, F0 + 0.03], [-1.1, 2.9, F0 + 0.03]], "#5E98C6"); for (let i = 0; i < 9; i++) E.poly([[-1.1 + i * 0.245, 0.04, F0 + 0.06], [-0.88 + i * 0.245, 0.04, F0 + 0.06], [-0.88 + i * 0.245, 2.9, F0 + 0.06], [-1.1 + i * 0.245, 2.9, F0 + 0.06]], i % 2 ? "rgba(215,240,255,.6)" : "rgba(180,220,245,.75)"); E.boite(-0.75, 0.75, 3.15, 3.75, F0, F0 + 0.1, "#0B2A4E"); E.texte("- 20 °C", 0, 3.45, F0 + 0.12, 1, 0, 0.4, "#7BE0FF", "'Courier New',monospace");
      // La glace au sol renvoie la lumière ; du givre dans les angles, une congère de chaque côté.
      for (const z of [-6, -2.5]) E.poly([[-1.6, 0, z], [1.6, 0, z], [2.1, 0, z + 3.4], [-2.1, 0, z + 3.4]], E.lin([0, 0, z], [0, 0, z + 3.4], 0, "rgba(255,255,255,.65)", 1, "rgba(255,255,255,0)")); for (let i = 0; i < 12; i++) { const x = ((i * 47) % 80) / 10 - 4, z = ((i * 31) % 100) / 10 - 5; E.trait([x, 0, z], [x + 0.5, 0, z + 0.35], "rgba(255,255,255,.7)", 0.02); E.trait([x + 0.25, 0, z + 0.17], [x + 0.2, 0, z + 0.6], "rgba(255,255,255,.55)", 0.015); }
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = E.P(s * (4.1 + (i % 2) * 0.3), 0, -6 + i * 1.3), u = q[2], r = 0.6 + (i % 3) * 0.16; if (q[3] < 1.5) continue; const d = g.createLinearGradient(0, q[1] - 0.4 * u, 0, q[1]); d.addColorStop(0, "#FFFFFF"); d.addColorStop(1, "#B5DAF0"); g.fillStyle = d; g.beginPath(); g.ellipse(q[0], q[1], r * u, 0.36 * u, 0, 3.1416, 6.2832); g.fill(); }
    }, devant(E, t, g, s, calme) { for (let i = 0; i < 5; i++) { const u = ((calme ? 0.3 : t * 0.03) + i / 5) % 1, x = -60 + u * 480, q = g.createRadialGradient(x, 540 - i % 2 * 40, 0, x, 540 - i % 2 * 40, 130); q.addColorStop(0, "rgba(235,248,255,.2)"); q.addColorStop(1, "rgba(235,248,255,0)"); g.fillStyle = q; g.fillRect(x - 130, 380, 260, 240); } if (calme) return; g.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 38; i++) { const y = (t * (16 + i % 5 * 7) + i * 71) % 580 + 50, x = (i * 57.3 + 14 * Math.sin(t * 0.7 + i)) % 360; g.beginPath(); g.arc((x + 360) % 360, y, 0.8 + i % 3 * 0.7, 0, 6.3); g.fill(); } } },
    arene: { om: [0.06, 0.08, 0.5], ton: ["#FFF0D0", 0.1], pan: "verre", vig: "10,0,30", peindre(E) { arene(E, { sol: "#E0A863", sol2: "#B4783C", raq: "rgba(91,40,170,.8)", fond: "#1A0A4C", bande: "#26076D", lum: "#EAF0FF", or: 0 }); } },
    heli: { om: [-0.35, 0.3, 0.36], ton: ["#FFFFFF", 0.12], pan: "metal", vig: "20,60,120", peindre(E) {
      const g = E.g; E.ciel(0, "#2F7FD0", 0.6, "#8CC8F0", 1, "#E8F6FF"); const sx = 180 - Math.tan(-0.5 - E.phi) * E.F; if (Math.abs(-0.5 - E.phi) < 1) { const q = g.createRadialGradient(sx, 96, 0, sx, 96, 150); q.addColorStop(0, "rgba(255,255,240,1)"); q.addColorStop(0.14, "rgba(255,252,220,.9)"); q.addColorStop(0.4, "rgba(255,250,210,.25)"); q.addColorStop(1, "rgba(255,250,210,0)"); g.fillStyle = q; g.fillRect(sx - 150, -54, 300, 300); }
      // Le bocage, la mer au bout, la ville basse au pied de l'hôpital.
      g.fillStyle = "#4F9BC8"; g.fillRect(0, REG.cy - 3, W, 4); const h = suite(31); g.fillStyle = "#7DAA6A"; g.fillRect(0, REG.cy, W, 90); for (let i = 0; i < 170; i++) { const a = -1.7 + h() * 3.4, r = 90 + h() * h() * 900, w = r * 0.09, x = -r * Math.sin(a), z = -r * Math.cos(a), c = ["#6E9E58", "#8DB86E", "#B9C979", "#5E8E50", "#A5C080"][Math.floor(h() * 5)]; if (E.prof(x, z) < 40) continue; E.poly([[x - w, -28, z - w], [x + w, -28, z - w * 0.8], [x + w * 0.9, -28, z + w], [x - w, -28, z + w * 0.8]], c, "rgba(50,90,50,.5)", 0.7); }
      for (let i = 0; i < 60; i++) { const a = -1.7 + h() * 3.4, r = 60 + h() * 120, x = -r * Math.sin(a), z = -r * Math.cos(a), k = 3 + h() * 4; if (E.prof(x, z) < 30) continue; E.boite(x - k, x + k, -28, -23 + h() * 3, z - k, z + k, "#F2E8DA", "#D8794A"); }
      terrain(E, { L: 9, fond: -8, sol: "#7E8AA0", sol2: "#97A2B5", dalles: "rgba(40,50,90,.16)", pas: 3, raquette: "rgba(62,155,118,.6)", ligne: "rgba(255,255,255,.95)" });
      E.arc(7.2, -3.1416, 3.1416, 1.2, 0.22, "rgba(236,213,103,.95)"); for (const [x0, x1, z0, z1] of [[-3.4, -2.7, 0.2, 4.4], [2.7, 3.4, 0.2, 4.4]]) E.sol(x0, x1, z0, z1, "rgba(255,255,255,.75)");
      for (let x = -9; x <= 9; x += 2.25) E.trait([x, 0, -8], [x, 1, -8], "#D8402B", 0.07); for (const y of [0.55, 1]) E.trait([-9, y, -8], [9, y, -8], "#F4F4F8", 0.06); for (let i = 0; i < 10; i++) { const a = -2.6 + i * 0.58, x = 8 * Math.sin(a), z = 1.2 + 8 * Math.cos(a); if (z > -7.6) { E.boite(x - 0.12, x + 0.12, 0, 0.14, z - 0.12, z + 0.12, "#3E9B76", "#7BF0B8"); } }
      // L'hélicoptère, posé en retrait.
      const X = 4.6, Z = -5.8; E.ombre(X - 0.4, Z + 0.4, 3, 1.4, 0.4); for (const z of [-0.6, 0.6]) { E.trait([X - 1.5, 0.12, Z + z], [X + 1.5, 0.12, Z + z], "#3A3F5C", 0.1); for (const x of [-0.8, 0.8]) E.trait([X + x, 0.12, Z + z], [X + x * 0.7, 0.8, Z + z * 0.5], "#3A3F5C", 0.07); }
      const p = E.P(X, 1.45, Z), u = p[2]; g.save(); g.translate(p[0], p[1]); g.scale(u, u); let q = g.createLinearGradient(0, -0.9, 0, 0.9); q.addColorStop(0, "#FF6A50"); q.addColorStop(0.55, "#D8402B"); q.addColorStop(1, "#8A1E14"); g.fillStyle = "#C23522"; g.beginPath(); g.moveTo(1.1, -0.5); g.lineTo(4.1, -0.55); g.lineTo(4.2, -0.25); g.lineTo(1.1, 0.35); g.fill(); g.beginPath(); g.moveTo(3.7, -0.5); g.lineTo(4.2, -1.3); g.lineTo(4.5, -1.3); g.lineTo(4.3, -0.3); g.fill(); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, 1.75, 0.88, 0, 0, 6.3); g.fill(); g.fillStyle = "#FFFBF2"; g.fillRect(-1.68, 0.1, 3.3, 0.16); q = g.createLinearGradient(-1.6, -0.6, -0.4, 0.2); q.addColorStop(0, "#DFF3FF"); q.addColorStop(1, "#3E7CA8"); g.fillStyle = q; g.beginPath(); g.moveTo(-1.6, 0.02); g.quadraticCurveTo(-1.3, -0.74, -0.35, -0.76); g.lineTo(-0.35, 0.02); g.fill(); g.beginPath(); g.roundRect(-0.15, -0.6, 0.75, 0.58, 0.1); g.fill(); g.fillStyle = C; g.fillRect(0.95, -0.42, 0.14, 0.44); g.fillRect(0.8, -0.27, 0.44, 0.14); g.fillStyle = "#3A3F5C"; g.fillRect(-0.08, -1.15, 0.16, 0.36); g.fillStyle = "rgba(40,46,80,.8)"; g.fillRect(-3.1, -1.2, 6.2, 0.07); g.restore();
    }, anime(E, t, g, s, calme) {
      const w = calme ? 0 : t * 0.006; for (const [a, e, k] of [[0.7, 0.3, 1.5], [0.15, 0.42, 1.2], [-0.35, 0.26, 1.7], [-0.8, 0.38, 1.3], [1.1, 0.2, 1.1]]) { const A = ((a - w + 1.6) % 3.2 + 3.2) % 3.2 - 1.6; nuage(E, A, e, k, "#FFFFFF", 0.62); nuage(E, A, e - 0.018, k * 0.94, "#BFDDF2", 0.25); }
    }, objets(E, t, g, s, calme) {                                              // la manche à air, au bord du terrain, à gauche du panier
      const X = -1.75, Z = -1.2, v = s.vent / 1.5, n = 7; E.trait([X, 0, Z], [X, 3.9, Z], "#F4F4F8", 0.07); let x = X, y = 3.8; const av = Math.min(1, Math.abs(v)), sg = v < 0 ? -1 : 1, tomb = 1.35 * (1 - av) + 0.12; for (let i = 0; i < n; i++) { const a = tomb + (calme ? 0 : 0.14 * Math.sin(t * 6 - i * 0.8) * (0.4 + av)), x2 = x + sg * Math.cos(a) * 0.23, y2 = y - Math.sin(a) * 0.23, r0 = 0.21 - i * 0.018, r1 = r0 - 0.018, nx = Math.sin(a) * sg, ny = Math.cos(a); E.poly([[x + nx * r0, y + ny * r0, Z], [x2 + nx * r1, y2 + ny * r1, Z], [x2 - nx * r1, y2 - ny * r1, Z], [x - nx * r0, y - ny * r0, Z]], i % 2 ? C : O, "rgba(38,7,109,.5)", 0.6); x = x2; y = y2; }
    } },
    blanche: { om: [0.02, 0.03, 0.22], ton: ["#FFFFFF", 0.1], pan: "inox", fil: ["rgba(48,84,150,.95)", "rgba(90,125,180,.6)"], vig: "60,80,130", peindre(E) {
      const L = 4.5, F0 = -8.4, HT = 5.7, g = E.g; salle(E, L, F0, HT, E.lin([0, 0, F0], [0, HT, F0], 0, "#EDF2F8", 1, "#FFFFFF"), E.lin([-L, 3, F0], [-L, 3, 6], 0, "#E4EAF3", 1, "#AEBBD0"), "#D4DDEA");
      for (let z = -7.8; z < 5; z += 1.9) for (let x = -3.9; x < 4; x += 1.98) { E.poly([[x, HT - 0.01, z], [x + 1.6, HT - 0.01, z], [x + 1.6, HT - 0.01, z + 1.5], [x, HT - 0.01, z + 1.5]], (Math.round((x + 3.9) / 1.98) + Math.round((z + 7.8) / 1.9)) % 2 ? "#FFFFFF" : "#EAF4FF"); }
      for (let x = -L + 1.5; x < L; x += 1.5) E.trait([x, 0, F0 + 0.02], [x, HT, F0 + 0.02], "rgba(130,150,185,.32)", 0.025);
      // Une vitre d'observation et ses collègues, un sas à voyants, deux isolateurs.
      E.poly([[-1.9, 1.5, F0 + 0.03], [1.9, 1.5, F0 + 0.03], [1.9, 3.1, F0 + 0.03], [-1.9, 3.1, F0 + 0.03]], E.lin([0, 1.5, F0], [0, 3.1, F0], 0, "#3E6A90", 1, "#8FBAD8"), "#9DAEC6", 2); for (const [x, c] of [[-1.35, "#8FC7E8"], [-0.6, "#7DC8A4"], [0.25, "#E5B4D9"], [1.1, "#8FC7E8"]]) { const p = E.P(x, 1.5, F0 + 0.04), u = p[2]; g.fillStyle = "#F4F8FF"; g.beginPath(); g.ellipse(p[0], p[1] - 0.14 * u, 0.3 * u, 0.42 * u, 0, 3.14, 6.29); g.fill(); g.fillStyle = "#EAC4A0"; g.beginPath(); g.arc(p[0], p[1] - 0.72 * u, 0.18 * u, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1] - 0.76 * u, 0.19 * u, 3.14, 6.29); g.fill(); g.fillRect(p[0] - 0.15 * u, p[1] - 0.68 * u, 0.3 * u, 0.13 * u); } E.poly([[-1.9, 1.5, F0 + 0.05], [-0.9, 1.5, F0 + 0.05], [0.1, 3.1, F0 + 0.05], [-0.9, 3.1, F0 + 0.05]], "rgba(255,255,255,.2)");
      E.texte("ZAC : ZONE À ATMOSPHÈRE CONTRÔLÉE", 0, 3.5, F0 + 0.05, 1, 0, 0.2, "#4A6A94");
      terrain(E, { L, fond: F0, sol: "#B8CBC9", sol2: "#DDE8E6", raquette: "rgba(120,170,215,.4)", ligne: "rgba(62,120,180,.85)" });
      for (let z = -7; z < 6; z += 1.9) for (const x of [-3.1, -1.1, 0.9]) E.poly([[x, 0, z], [x + 1.4, 0, z], [x + 1.5, 0, z + 1.3], [x + 0.1, 0, z + 1.3]], "rgba(255,255,255,.3)"); angles(E, L, F0, 0.16);
      for (const s of [-1, 1]) { const x0 = s > 0 ? 2.5 : -4.3, x1 = x0 + 1.8; E.ombre(s * 3.4, -6.4, 1.2, 0.7, 0.3); for (const x of [x0 + 0.1, x1 - 0.1]) E.boite(x - 0.05, x + 0.05, 0, 0.95, -7.3, -6.5, "#A9B6CA"); E.boite(x0, x1, 0.95, 1.1, -7.4, -6.4, "#C4CEDD"); E.boite(x0, x1, 1.1, 2.3, -7.4, -6.5, "#DDEBF6"); E.poly([[x0 + 0.1, 1.2, -6.48], [x1 - 0.1, 1.2, -6.48], [x1 - 0.1, 2.2, -6.48], [x0 + 0.1, 2.2, -6.48]], "rgba(120,180,220,.5)"); for (const k of [0.45, 0.85, 1.3]) { const p = E.P(x0 + k, 1.55, -6.46); g.fillStyle = "#F4F8FF"; g.beginPath(); g.arc(p[0], p[1], 0.14 * p[2], 0, 6.3); g.fill(); g.fillStyle = "#6B5BD0"; g.beginPath(); g.arc(p[0], p[1], 0.09 * p[2], 0, 6.3); g.fill(); } E.boite(x0, x1, 2.3, 2.75, -7.4, -6.6, "#EEF3FA"); E.boite(x0 + 0.2, x0 + 0.34, 2.45, 2.59, -6.6, -6.57, "#3EC98A"); }
    } },
    orbite: { om: [0, 0, 0.36], ton: ["#9FC6FF", 0.2], pan: "verre", vig: "0,5,35", peindre(E) {
      const g = E.g, F0 = -8; g.fillStyle = "#03041A"; g.fillRect(-20, -20, W + 40, H + 40); etoiles(E, 260, 6);
      // La Terre, immense, derrière la verrière.
      const a = 0.07 - E.phi, ex = 180 - Math.tan(borne(a, -1.2, 1.2)) * E.F, ey = REG.cy - 78, er = 158; if (Math.abs(a) < 1.1) { let q = g.createRadialGradient(ex, ey, er * 0.96, ex, ey, er * 1.16); q.addColorStop(0, "rgba(120,200,255,.75)"); q.addColorStop(1, "rgba(80,160,255,0)"); g.fillStyle = q; g.beginPath(); g.arc(ex, ey, er * 1.16, 0, 6.3); g.fill(); q = g.createRadialGradient(ex - 80, ey - 90, 10, ex, ey, er); q.addColorStop(0, "#8FD6FF"); q.addColorStop(0.45, "#2F7FD0"); q.addColorStop(0.85, "#103A86"); q.addColorStop(1, "#061A4A"); g.save(); g.beginPath(); g.arc(ex, ey, er, 0, 6.3); g.clip(); g.fillStyle = q; g.fillRect(ex - er, ey - er, 2 * er, 2 * er); const h = suite(44); for (let i = 0; i < 13; i++) { const x = ex - 130 + h() * 250, y = ey - 130 + h() * 250, n = 11, r0 = 10 + h() * 22, K = []; for (let k = 0; k < n; k++) { const r = r0 * (0.7 + h() * 0.8); K.push([x + Math.cos(k * 6.283 / n) * r * 1.5, y + Math.sin(k * 6.283 / n) * r]); } g.fillStyle = i % 4 ? "rgba(92,158,98,.78)" : "rgba(196,176,118,.75)"; g.beginPath(); for (let k = 0; k <= n; k++) { const A = K[k % n], B1 = K[(k + 1) % n], c = [(A[0] + B1[0]) / 2, (A[1] + B1[1]) / 2]; k ? g.quadraticCurveTo(A[0], A[1], c[0], c[1]) : g.moveTo(c[0], c[1]); } g.fill(); } for (let i = 0; i < 46; i++) { const x = ex - 160 + h() * 310, y = ey - 140 + h() * 280, w = 14 + h() * 46; g.fillStyle = "rgba(255,255,255," + (0.12 + h() * 0.3) + ")"; g.beginPath(); g.ellipse(x, y, w, 1.6 + h() * 4.5, -0.28 + h() * 0.2, 0, 6.3); g.fill(); } q = g.createLinearGradient(ex - er, ey - er, ex + er, ey + er * 0.7); q.addColorStop(0.45, "rgba(2,4,26,0)"); q.addColorStop(1, "rgba(2,4,26,.9)"); g.fillStyle = q; g.fillRect(ex - er, ey - er, 2 * er, 2 * er); g.restore(); }
      // La verrière : montants d'acier ; le pont : grille et bandes lumineuses.
      for (let x = -10; x <= 10; x += 2.5) { E.trait([x, 0, F0], [x, 6.6, F0], "#2B3358", 0.2); E.trait([x - 0.04, 0, F0], [x - 0.04, 6.6, F0], "#7C8AC0", 0.04); } for (const y of [1.05, 3.9, 6.6]) { E.trait([-10, y, F0], [10, y, F0], "#2B3358", 0.2); E.trait([-10, y + 0.07, F0], [10, y + 0.07, F0], "#7C8AC0", 0.04); } E.boite(-10, 10, 0, 1, F0 - 0.2, F0 + 0.1, "#333C68"); for (let x = -9; x < 10; x += 1.25) { E.boite(x, x + 0.85, 0.3, 0.72, F0 + 0.1, F0 + 0.14, "#1B2248"); E.boite(x + 0.08, x + 0.2, 0.44, 0.56, F0 + 0.14, F0 + 0.16, ["#5CF0A0", "#8FC7E8", "#EC7739"][Math.abs(Math.round(x * 4)) % 3]); }
      E.poly([[-10, 6.7, F0], [10, 6.7, F0], [10, 6.7, 8], [-10, 6.7, 8]], "#10142F"); for (let z = -7; z < 6; z += 2.6) { E.boite(-3.4, 3.4, 6.5, 6.66, z, z + 0.3, "#CFE6FF", "#CFE6FF"); E.halo(0, 6.5, z, 2.6, "#9FCBFF", 0.3); }
      terrain(E, { L: 10, fond: F0, sol: "#3B4674", sol2: "#2A3360", dalles: "rgba(130,180,255,.24)", pas: 1, raquette: "rgba(120,90,230,.45)", ligne: "rgba(120,240,255,.95)" });
      for (const x of [-1.8, 1.8]) { E.poly([[x - 0.35, 0, -1.2], [x + 0.35, 0, -1.2], [x + 0.35, 0, 4.6], [x - 0.35, 0, 4.6]], E.lin([x - 0.35, 0, 1], [x + 0.35, 0, 1], 0, "rgba(90,220,255,0)", 0.5, "rgba(90,220,255,.3)", 1, "rgba(90,220,255,0)")); } E.poly([[-3, 0, F0 + 0.4], [3, 0, F0 + 0.4], [2, 0, -1], [-2, 0, -1]], E.lin([0, 0, F0], [0, 0, -1], 0, "rgba(110,190,255,.45)", 1, "rgba(110,190,255,0)"));
    }, objets(E, t, g, s, calme) {                                              // des gélules échappées, qui flottent
      const T = calme ? 0 : t; for (let i = 0; i < 6; i++) { const x = ((i * 2.3 + T * 0.12 * (i % 2 ? 1 : -1)) % 9 + 9) % 9 - 4.5, y = 1.4 + (i * 1.37) % 3.6 + 0.2 * Math.sin(T * 0.6 + i), p = E.P(x, y, -4.6 - i % 3), u = p[2]; g.save(); g.translate(p[0], p[1]); g.rotate(T * 0.25 * (i % 2 ? 1 : -1) + i); g.scale(u, u); g.fillStyle = PALETTE[i]; g.beginPath(); g.roundRect(-0.24, -0.1, 0.24, 0.2, [0.1, 0, 0, 0.1]); g.fill(); g.fillStyle = "#F4F0FF"; g.beginPath(); g.roundRect(0, -0.1, 0.24, 0.2, [0, 0.1, 0.1, 0]); g.fill(); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(-0.16, -0.07, 0.32, 0.035); g.restore(); }
    } },
    finale: { om: [0.06, 0.08, 0.5], ton: ["#FFE08A", 0.16], pan: "or", vig: "40,15,0", peindre(E) { arene(E, { sol: "#F0C060", sol2: "#C08A2E", raq: "rgba(140,30,70,.78)", fond: "#3A1230", bande: "#5A1024", lum: "#FFE9A8", or: 1 }); } },
  };
  // Le palais des sports : gradins tout autour, écran géant, faisceaux ; en or pour la grande finale.
  function arene(E, o) {
    const g = E.g; g.fillStyle = "#07021C"; g.fillRect(-300, -100, W + 600, H + 200); E.poly([[-24, 0, -20], [24, 0, -20], [24, 13, -20], [-24, 13, -20]], E.lin([0, 0, -20], [0, 13, -20], 0, o.fond, 1, "#07021C"));
    gradins(E, -20, 20, -9.5, 1, 12, 9, true); for (let i = 0; i < 40; i++) { const x = -14 + (i * 7.3) % 28, r = (i * 5) % 11; E.halo(x, 1.2 + r * 0.5, -9.8 - r * 0.75, 0.24, "#DDE8FF", 0.75); }
    terrain(E, { L: 16, fond: -9.4, sol: o.sol, sol2: o.sol2, lattes: "rgba(70,30,5,.2)", raquette: o.raq, ligne: "rgba(255,251,242,.96)" }); E.sol(-16, 16, -9.4, -2.4, "rgba(30,5,50,.32)");
    E.boite(-15, 15, 0, 0.9, -8.6, -8.4, o.bande); for (let i = 0; i < 9; i++) E.texte(o.or ? ["GRANDE FINALE", "LOT LIBÉRÉ", "PHARMACOTECHNIE"][i % 3] : ["LOT LIBÉRÉ", "ALLEZ LA PHARMA", "SANS BULLE"][i % 3], -12.4 + i * 3.1, 0.46, -8.35, 1, 0, 0.32, [Y, C, "#FF9AC8"][i % 3]); E.halo(0, 0.5, -8.2, 7, o.or ? "#FF7A4A" : "#6A4AFF", 0.22);
    // L'écran géant, suspendu.
    E.trait([-1.4, 7.6, -7], [-1.4, 11, -7], "#1C1440", 0.08); E.trait([1.4, 7.6, -7], [1.4, 11, -7], "#1C1440", 0.08); E.boite(-2.1, 2.1, 5.9, 7.6, -7.6, -6.8, "#151034"); E.poly([[-1.95, 6.02, -6.79], [1.95, 6.02, -6.79], [1.95, 7.48, -6.79], [-1.95, 7.48, -6.79]], E.lin([-2, 6, -6.8], [2, 7.5, -6.8], 0, o.or ? "#8A2A10" : "#2A1290", 1, o.or ? "#E8A020" : "#8A3AD0")); E.texte(o.or ? "FINALE" : "MATCH", 0, 6.78, -6.75, 1, 0, 0.62, C);
    for (const x of [-7, -3.5, 3.5, 7]) { E.boite(x - 0.4, x + 0.4, 8.2, 8.6, -6, -5.6, "#F4F6FF", "#F4F6FF"); E.halo(x, 8.2, -5.6, 2.6, o.lum, 0.7); const p = E.P(x, 8.2, -5.6), q = E.P(x * 0.25, 0, 0.4), G1 = g.createLinearGradient(p[0], p[1], q[0], q[1]); G1.addColorStop(0, voile(o.lum, 0.26)); G1.addColorStop(1, voile(o.lum, 0)); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = G1; g.beginPath(); g.moveTo(p[0] - 5, p[1]); g.lineTo(p[0] + 5, p[1]); g.lineTo(q[0] + 90, q[1]); g.lineTo(q[0] - 90, q[1]); g.fill(); g.restore(); }
    E.disqueLum(0, 2, 5.2, o.lum, 0.38); for (const x of [-3.5, -1.2, 1.2, 3.5]) E.poly([[x - 0.25, 0, -7.5], [x + 0.25, 0, -7.5], [x + 0.6, 0, 3], [x - 0.6, 0, 3]], E.lin([x, 0, -7.5], [x, 0, 3], 0, voile(o.lum, 0.34), 1, voile(o.lum, 0)));
    for (const s of [-1, 1]) { E.boite(s * 3.6 - 1, s * 3.6 + 1, 0, 0.5, -6.6, -6.1, "#3A2A78"); if (o.or) { const p = E.P(s * 3.6, 0.5, -6.3), u = p[2]; g.save(); g.translate(p[0], p[1]); g.scale(u, u); const q = g.createLinearGradient(-0.4, 0, 0.4, 0); q.addColorStop(0, "#FFF3B0"); q.addColorStop(0.5, "#E8B923"); q.addColorStop(1, "#8A5A08"); g.fillStyle = q; g.fillRect(-0.28, -0.14, 0.56, 0.14); g.fillRect(-0.07, -0.5, 0.14, 0.4); g.beginPath(); g.moveTo(-0.38, -1.25); g.lineTo(0.38, -1.25); g.quadraticCurveTo(0.36, -0.5, 0, -0.45); g.quadraticCurveTo(-0.36, -0.5, -0.38, -1.25); g.fill(); g.strokeStyle = "#E8B923"; g.lineWidth = 0.08; g.beginPath(); g.arc(-0.42, -1, 0.17, 1, 5.2); g.moveTo(0.52, -1.14); g.arc(0.42, -1, 0.17, -2, 2.1); g.stroke(); g.restore(); E.halo(s * 3.6, 1.4, -6.2, 1.5, "#FFD860", 0.4); } }
  }
  /* ================= Les objets ================= */
  // Dessinés de la même main dans la partie et sur les cartes de règles : ils ne lisent que leurs arguments.
  const FETE = [Y, O, ROSE, "#8FC7E8", C, "#7BE0B0"];
  const EQUIPES = [[O, "#FFE3C2"], ["#D8402B", "#FFD9D0"], ["#3E9B76", "#D6F2E4"], ["#8A5BD6", "#E9DDFB"], ["#E8B923", "#FFF3C8"]];
  let logo = null; const chargerLogo = () => { if (!logo) { logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp"; } };
  const NC = 12, NR = 6;
  function tricot(R) {
    const NF = { x: [], y: [], z: [], a: [], b: [], c: [], L: [] };
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { const u = j / (NR - 1), r = R * (1 - 0.44 * Math.pow(u, 0.75)), a = (i + (j % 2) / 2) * 6.28318 / NC; NF.x.push(r * Math.sin(a)); NF.z.push(r * Math.cos(a)); NF.y.push(REG.hp - 0.44 * u); }
    NF.a = NF.x.slice(); NF.b = NF.y.slice(); NF.c = NF.z.slice(); const lien = (i, j) => NF.L.push([i, j, Math.hypot(NF.x[i] - NF.x[j], NF.y[i] - NF.y[j], NF.z[i] - NF.z[j])]), maille = [];
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC; i++) { const k = j * NC + i, d = (j + 1) * NC, i2 = j % 2 ? (i + 1) % NC : (i + NC - 1) % NC; lien(k, d + i); lien(k, d + i2); maille.push([k, d + i], [k, d + i2]); }
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC; i++) lien(j * NC + i, j * NC + (i + 1) % NC);
    return { NF, maille };
  }
  function fils(E, LI, { NF, maille }, u, devant) { const zc = E.prof(u[0], u[1]), g = E.g; g.lineCap = "round"; const fil = LI.fil || ["rgba(255,255,255,.96)", "rgba(214,208,236,.6)"]; g.strokeStyle = fil[devant ? 0 : 1]; g.lineWidth = Math.max(0.8, 0.016 * E.F / zc); g.beginPath(); for (const [i, j] of maille) { const X = u[0] + (NF.x[i] + NF.x[j]) / 2, Z = u[1] + (NF.z[i] + NF.z[j]) / 2; if ((E.prof(X, Z) < zc) !== devant) continue; const a = E.P(u[0] + NF.x[i], NF.y[i], u[1] + NF.z[i]), b = E.P(u[0] + NF.x[j], NF.y[j], u[1] + NF.z[j]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } if (devant) { g.save(); g.strokeStyle = "rgba(38,7,109,.28)"; g.lineWidth *= 2.1; g.stroke(); g.restore(); } g.stroke(); }
  function cerceau(E, R, u, devant, chaud, bat) {
    const g = E.g, zc = E.prof(u[0], u[1]), k = E.F / zc; g.lineCap = "butt"; const tr = (c, l, dy) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); let on = false; for (let i = 0; i <= 40; i++) { const a = i * 0.15708, X = u[0] + R * Math.sin(a), Z = u[1] + R * Math.cos(a), f = E.prof(X, Z) <= zc + 0.004; if (f !== devant) { on = false; continue; } const q = E.P(X, REG.hp, Z); on ? g.lineTo(q[0], q[1] + dy) : g.moveTo(q[0], q[1] + dy); on = true; } g.stroke(); };
    g.save(); g.translate(0, (bat || 0) * k); tr("#5A1A08", 0.05 * k, 0.6); tr(chaud ? "#FF5A1E" : devant ? "#F0702A" : "#B84A1C", 0.036 * k, 0); tr(chaud ? "#FFE08A" : "rgba(255,214,170,.85)", 0.011 * k, -0.009 * k); g.restore();
  }
  function pied(E, p, LI, u, horl, calme) {
    const X = u[0], Z = u[1] - p.R - 0.15; if (p.lieu === "orbite") { for (const x of [-0.6, 0.6]) { E.boite(X + x - 0.09, X + x + 0.09, 2.72, 2.95, Z - 0.3, Z - 0.1, "#5A689C"); E.halo(X + x, 2.6, Z - 0.2, 0.42 + (calme ? 0 : 0.05 * Math.sin(horl * 9 + x)), "#6AD8FF", 0.75); } return; }
    const r = p.rail, c = LI.pan === "or" ? "#C8961E" : "#3A2A86"; if (r) { if (r.ax) for (const z of [-1.75, -1.25]) E.trait([-r.ax - 0.7, 0.03, z - p.R - 0.15], [r.ax + 0.7, 0.03, z - p.R - 0.15], "#C9CEE2", 0.06); if (r.az) for (const x of [-0.42, 0.42]) E.trait([x, 0.03, -r.az - 2.2], [x, 0.03, r.az - 0.6], "#7FA6C8", 0.06); }
    const o = LI.om; if (Math.abs(o[0]) + Math.abs(o[1]) > 0.4) { const f = (x, y, z) => [x + o[0] * y, 0.002, z + o[1] * y], c2 = "rgba(24,4,50," + o[2] + ")"; E.poly([f(X - 0.11, 0, Z - 1.4), f(X + 0.11, 0, Z - 1.4), f(X + 0.11, 3.1, Z - 1.4), f(X - 0.11, 3.1, Z - 1.4)], c2); E.poly([f(X - REG.ph, REG.pb, Z), f(X + REG.ph, REG.pb, Z), f(X + REG.ph, REG.pt, Z), f(X - REG.ph, REG.pt, Z)], c2); }
    E.ombre(X, Z - 1.35, 0.85, 0.5, 0.45); E.boite(X - 0.5, X + 0.5, 0.12, 0.42, Z - 1.85, Z - 0.95, c); if (r) for (const x of [-0.42, 0.42]) { const q = E.P(X + x, 0.1, Z - 0.94), k = q[2] * (0.11); E.g.fillStyle = "#1A0B3A"; E.g.beginPath(); E.g.arc(q[0], q[1], k, 0, 6.3); E.g.fill(); E.g.fillStyle = "#C9CEE2"; E.g.beginPath(); E.g.arc(q[0], q[1], k * 0.4, 0, 6.3); E.g.fill(); }
    E.boite(X - 0.11, X + 0.11, 0.42, 3.2, Z - 1.5, Z - 1.28, teinte(c, 0.12)); E.boite(X - 0.15, X + 0.15, 0.42, 2, Z - 1.27, Z - 1.16, "#5B3FB0"); E.boite(X - 0.155, X + 0.155, 1.72, 1.86, Z - 1.27, Z - 1.155, "#EC7739"); for (const y of [3.05, 3.55]) E.trait([X, y - 0.1, Z - 1.35], [X, y, Z - 0.06], teinte(c, 0.25), 0.07);
  }
  const PANS = { bois: ["#F4E3BE", "#D9B87E", "#7C4F22"], metal: ["#E9EAF2", "#B9BDD0", "#4A4F78"], verre: ["rgba(232,244,255,.42)", "rgba(190,214,245,.26)", "#F4F6FF"], ordo: ["#FFFDF4", "#EFE8D2", "#4A2DA0"], glace: ["rgba(240,251,255,.66)", "rgba(190,226,248,.5)", "#FFFFFF"], inox: ["rgba(120,165,215,.42)", "rgba(90,130,190,.36)", "#3B5B92"], or: ["rgba(255,246,214,.45)", "rgba(255,222,140,.3)", "#E8B923"] };
  const cadreDe = (E, zz) => (a, b, c, d, l, k) => { E.trait([a, c, zz], [b, c, zz], k, l); E.trait([b, c, zz], [b, d, zz], k, l); E.trait([b, d, zz], [a, d, zz], k, l); E.trait([a, d, zz], [a, c, zz], k, l); };
  function panneau(E, LI, R, u) {
    const x0 = u[0] - REG.ph, x1 = u[0] + REG.ph, y0 = REG.pb, y1 = REG.pt, z = u[1] - R - 0.15, Q = PANS[LI.pan], g = E.g, zz = z + 0.002;
    if (E.X > x1) E.poly([[x1, y0, z - REG.ep], [x1, y0, z], [x1, y1, z], [x1, y1, z - REG.ep]], teinte("#4A3A86", -0.2)); if (E.X < x0) E.poly([[x0, y0, z - REG.ep], [x0, y0, z], [x0, y1, z], [x0, y1, z - REG.ep]], teinte("#4A3A86", 0.1)); E.poly([[x0, y0, z - REG.ep], [x1, y0, z - REG.ep], [x1, y0, z], [x0, y0, z]], "#2B1A5E");
    E.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], E.lin([x0, y1, z], [x1, y0, z], 0, Q[0], 1, Q[1]));
    if (LI.pan === "bois") for (let y = y0 + 0.17; y < y1; y += 0.175) E.trait([x0, y, zz], [x1, y, zz], "rgba(110,66,24,.28)", 0.012); if (LI.pan === "metal") for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const q = E.P(x0 + 0.12 + i * 0.195, y0 + 0.12 + j * 0.2, zz); g.fillStyle = "rgba(50,50,90,.24)"; g.beginPath(); g.arc(q[0], q[1], 0.022 * q[2], 0, 6.3); g.fill(); }
    if (LI.pan === "ordo") { E.texte("ORDONNANCE", u[0], y1 - 0.13, zz, 1, 0, 0.12, "#4A2DA0"); for (const y of [0.68, 0.5]) for (const c of [-1, 1]) E.trait([u[0] + c * 0.45, y0 + y, zz], [u[0] + c * 0.8, y0 + y, zz], "rgba(74,45,160,.3)", 0.018); }
    if (/^(verre|glace|or|inox)$/.test(LI.pan)) { E.poly([[x0 + 0.1, y0, zz], [x0 + 0.42, y0, zz], [x0 + 0.95, y1, zz], [x0 + 0.63, y1, zz]], "rgba(255,255,255,.26)"); E.poly([[x0 + 0.55, y0, zz], [x0 + 0.63, y0, zz], [x0 + 1.16, y1, zz], [x0 + 1.08, y1, zz]], "rgba(255,255,255,.2)"); }
    if (LI.pan === "glace") for (let i = 0; i < 9; i++) E.poly([[x0 + 0.05 + i * 0.2, y0, z], [x0 + 0.17 + i * 0.2, y0, z], [x0 + 0.11 + i * 0.2, y0 - 0.08 - (i * 5 % 4) * 0.045, z]], "rgba(240,252,255,.95)");
    const cadre = cadreDe(E, zz); cadre(u[0] - 0.3, u[0] + 0.3, REG.hp + 0.06, REG.hp + 0.5, 0.045, LI.pan === "or" ? "#FFF3B0" : "#EC5A2A"); cadre(x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, 0.055, Q[2]);
  }
  function boule(E, ton, froid, x, y, r, o, dore, alpha) {
    const g = E.g, vue = (a, b, c) => { const X = o[0] * a + o[1] * b + o[2] * c, Y1 = o[3] * a + o[4] * b + o[5] * c, Z = o[6] * a + o[7] * b + o[8] * c; return [X * E.co - Z * E.si, -Y1, X * E.si + Z * E.co]; };
    g.save(); g.globalAlpha = alpha === undefined ? 1 : alpha; g.translate(x, y); const cuir = dore ? ["#FFF6C2", "#F2C230", "#8A5A08"] : froid ? ["#FFE3CE", "#D98A5E", "#5E3A4E"] : ["#FFB070", "#E2682A", "#7A2A0C"]; let q = g.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.08, 0, 0, r); q.addColorStop(0, cuir[0]); q.addColorStop(0.42, cuir[1]); q.addColorStop(1, cuir[2]); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill();
    g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.clip(); g.strokeStyle = dore ? "rgba(90,50,0,.75)" : "rgba(38,10,30,.85)"; g.lineWidth = Math.max(0.7, r * 0.055); g.lineCap = "round"; const cercle = f => { g.beginPath(); let on = false; for (let i = 0; i <= 28; i++) { const v = f(i * 0.2244); if (v[2] < 0) { on = false; continue; } on ? g.lineTo(v[0] * r, v[1] * r) : g.moveTo(v[0] * r, v[1] * r); on = true; } g.stroke(); };
    cercle(t => vue(Math.cos(t), 0, Math.sin(t))); cercle(t => vue(0, Math.cos(t), Math.sin(t))); if (r > 7) for (const e of [-1, 1]) cercle(t => vue(e * (0.72 - 0.16 * Math.cos(2 * t)), Math.cos(t) * 0.66, Math.sin(t) * 0.66));
    for (const e of [1, -1]) { const v = vue(0, 0, e); if (v[2] < 0.12) continue; const a = vue(e, 0, 0), b = vue(0, -1, 0), k = 0.6 * r; g.save(); g.transform(a[0], a[1], b[0], b[1], v[0] * r * 0.8, v[1] * r * 0.8); g.fillStyle = C; g.beginPath(); g.arc(0, 0, k * 1.04, 0, 6.3); g.fill(); if (logo && logo.complete && logo.naturalWidth) g.drawImage(logo, -k, -k, 2 * k, 2 * k); else { g.strokeStyle = N; g.lineWidth = k * 0.16; g.beginPath(); g.moveTo(-k * 0.6, 0); g.lineTo(k * 0.6, 0); g.stroke(); } g.restore(); }
    q = g.createRadialGradient(-r * 0.36, -r * 0.44, r * 0.05, 0, 0, r * 1.02); q.addColorStop(0, "rgba(255,255,255,.62)"); q.addColorStop(0.28, "rgba(255,255,255,.06)"); q.addColorStop(0.66, "rgba(40,5,40,.06)"); q.addColorStop(1, "rgba(30,2,40,.62)"); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.fillStyle = voile(ton[0], ton[1]); g.fillRect(-r, -r, 2 * r, 2 * r); g.strokeStyle = voile(ton[0], 0.5); g.lineWidth = r * 0.09; g.beginPath(); g.arc(0, 0, r * 0.95, 0.5, 2.1); g.stroke(); g.restore();
  }
  function gelule(E, q, d) {
    const k = q[2], g = E.g, [c1, c2] = EQUIPES[d.d.c], b = d.bras, pli = d.y <= 0 && d.feinte > 0 ? 0.07 : 0, saut = borne(d.y * 3, 0, 1), penche = borne((d.d.amp * Math.sin(d.ph) - d.q) * 0.6, -0.12, 0.12);
    g.save(); g.translate(q[0], q[1]); g.scale(k, k); g.rotate(penche); g.lineJoin = g.lineCap = "round"; const os = (L, c, w) => { for (const [K, l] of [["#1B0550", w + 0.035], [c, w]]) { g.strokeStyle = K; g.lineWidth = l; g.beginPath(); L.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.stroke(); } g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = w * 0.28; g.beginPath(); L.forEach((v, i) => i ? g.lineTo(v[0] - w * 0.22, v[1]) : g.moveTo(v[0] - w * 0.22, v[1])); g.stroke(); };
    for (const e of [-1, 1]) { os([[e * 0.13, -0.62 + pli], [e * (0.2 + pli), -0.32 + pli / 2], [e * (0.17 + 0.05 * saut), -0.09 + 0.1 * saut]], "#F1C9A5", 0.1); g.fillStyle = C; g.strokeStyle = "#1B0550"; g.lineWidth = 0.02; g.beginPath(); g.ellipse(e * (0.2 + 0.05 * saut), -0.05 + 0.1 * saut, 0.13, 0.07, 0, 0, 6.3); g.fill(); g.stroke(); }
    const h1 = d.d.haut; for (const e of [-1, 1]) { const mx = e * mel(0.52, 0.13, b), my = mel(-1.05, -h1 + 0.06, b), cx = e * mel(0.5, 0.44, b), cy = mel(-1.25, -1.86, b); os([[e * 0.27, -1.46 + pli], [cx, cy + pli], [mx, my + pli]], c2, 0.12); g.fillStyle = "#6B5BD0"; g.strokeStyle = "#1B0550"; g.lineWidth = 0.02; g.beginPath(); for (let i = 0; i < 4; i++) { const u = -0.075 + i * 0.05; g.roundRect(mx + u - 0.022, my + pli - 0.16 + Math.abs(i - 1.5) * 0.015, 0.045, 0.16, 0.022); } g.fill(); g.stroke(); g.beginPath(); g.ellipse(mx, my + pli, 0.1, 0.095, 0, 0, 6.3); g.fill(); g.stroke(); }
    // Le corps : deux demi-coques, brillantes, une jointure, un numéro.
    const T0 = -1.86 + pli, T1 = -0.56 + pli, r = 0.33; let q1 = g.createLinearGradient(-r, 0, r, 0); q1.addColorStop(0, teinte(c1, 0.1)); q1.addColorStop(0.3, teinte(c1, 0.42)); q1.addColorStop(0.62, c1); q1.addColorStop(1, teinte(c1, -0.45)); let q2 = g.createLinearGradient(-r, 0, r, 0); q2.addColorStop(0, "#F4EFFC"); q2.addColorStop(0.3, "#FFFFFF"); q2.addColorStop(0.65, "#E9E2F6"); q2.addColorStop(1, "#A99CCB");
    g.fillStyle = q2; g.beginPath(); g.roundRect(-r + 0.015, -1.2 + pli, 2 * r - 0.03, T1 + 1.2 - pli, [0, 0, 0.31, 0.31]); g.fill(); g.fillStyle = q1; g.beginPath(); g.roundRect(-r, T0, 2 * r, -1.14 + pli - T0, [0.33, 0.33, 0.04, 0.04]); g.fill(); g.strokeStyle = "#1B0550"; g.lineWidth = 0.028; g.beginPath(); g.roundRect(-r, T0, 2 * r, T1 - T0, 0.33); g.stroke(); g.beginPath(); g.moveTo(-r, -1.14 + pli); g.lineTo(r, -1.14 + pli); g.stroke(); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.roundRect(-0.23, T0 + 0.12, 0.06, 1, 0.03); g.fill();
    g.fillStyle = C; g.fillRect(-r + 0.01, T0 + 0.17, 2 * r - 0.02, 0.09); g.fillStyle = "#D8402B"; g.fillRect(-0.02, T0 + 0.18, 0.04, 0.07); g.fillRect(-0.035, T0 + 0.195, 0.07, 0.04); const oy = T0 + 0.4, vx = borne(-d.q * 0.08, -0.03, 0.03); for (const e of [-1, 1]) { g.fillStyle = "#FFFFFF"; g.beginPath(); g.ellipse(e * 0.11, oy, 0.07, 0.085, 0, 0, 6.3); g.fill(); g.fillStyle = "#1B0550"; g.beginPath(); g.arc(e * 0.11 + vx, oy + 0.01 - 0.03 * saut, 0.038, 0, 6.3); g.fill(); g.lineWidth = 0.032; g.beginPath(); g.moveTo(e * 0.19, oy - 0.14); g.lineTo(e * 0.05, oy - 0.095); g.stroke(); } g.lineWidth = 0.03; g.beginPath(); if (d.y > 0) { g.fillStyle = "#5A1024"; g.ellipse(0, oy + 0.19, 0.07, 0.055, 0, 0, 6.3); g.fill(); } else { g.arc(0, oy + 0.13, 0.08, 0.5, 2.64); } g.stroke(); g.save(); g.scale(0.012, 0.012); g.font = "800 20px 'Bricolage Grotesque',sans-serif"; g.fillStyle = "#4A2DA0"; g.textAlign = "center"; g.fillText("" + [7, 13, 21, 4, 1][d.d.c], 0, -68 + pli * 80); g.restore();
    if (d.usure > 1.2 && d.y <= 0) { g.fillStyle = Y; g.save(); g.scale(0.014, 0.014); g.font = "800 22px sans-serif"; g.textAlign = "center"; g.fillText("?", 34, -132); g.restore(); } g.restore();
  }

  const tenir = (E, a) => { const c = Math.cos(a), q = Math.sin(a); return [E.co, E.si * q, E.si * c, 0, c, -q, -E.si, E.co * q, E.co * c]; };


  /* ----- le tireur, vu de dos en trois quarts : un squelette placé en mètres (a à sa droite, y en hauteur, f vers le panier), coudes et genoux calculés ----- */
  // Une pose : hauteur du bassin, inclinaison du buste, ballon ou mains, chevilles, pointe des pieds, poignet cassé. Le dessin mélange deux poses.
  const POSE = {
    repos: { hip: 0.93, lean: 0.08, R: [0.32, 0.96, 0.1], L: [-0.32, 0.96, 0.1], fR: [0.14, 0.08, -0.04], fL: [-0.14, 0.08, 0.06], toe: 0, snap: 0 },
    pret: { hip: 0.86, lean: 0.24, b: [0.34, 1.16, 0.3], R: [0.4, 1.0, 0.2], L: [0.2, 1.14, 0.32], fR: [0.17, 0.08, 0.05], fL: [-0.17, 0.08, -0.05], toe: 0, snap: 0 },
    flex: { hip: 0.6, lean: 0.52, b: [0.36, 0.86, 0.38], R: [0.42, 0.7, 0.28], L: [0.22, 0.84, 0.4], fR: [0.18, 0.08, 0.05], fL: [-0.18, 0.08, -0.05], toe: 0, snap: 0 },
    envol: { hip: 0.97, lean: 0.06, b: [0.24, 1.76, 0.28], R: [0.28, 1.58, 0.2], L: [0.1, 1.72, 0.26], fR: [0.12, 0.1, 0.02], fL: [-0.12, 0.1, -0.05], toe: 0.8, snap: 0 },
    arme: { hip: 0.98, lean: -0.05, b: [0.15, 2.08, 0.16], R: [0.2, 1.89, 0.08], L: [0, 2.0, 0.14], fR: [0.12, 0.13, -0.06], fL: [-0.12, 0.1, -0.13], toe: 1, snap: 0 },
    lache: { hip: 0.98, lean: 0.02, b: [0.1, 2.3, 0.28], R: [0.12, 2.1, 0.2], L: [-0.05, 2.02, 0.18], fR: [0.12, 0.1, -0.04], fL: [-0.12, 0.09, -0.12], toe: 1, snap: 0 },
    suivi: { hip: 0.98, lean: 0.05, R: [0.1, 2.12, 0.3], L: [-0.14, 1.84, 0.26], fR: [0.13, 0.1, 0.02], fL: [-0.13, 0.1, -0.04], toe: 0.9, snap: 1 },
    // Le crochet, de près : le ballon part de l'épaule, le bras passe par-dessus la tête.
    crochet: { hip: 0.95, lean: 0.04, b: [0.62, 1.78, 0.02], R: [0.6, 1.62, -0.03], L: [-0.2, 1.5, 0.3], fR: [0.14, 0.3, 0.16], fL: [-0.1, 0.09, -0.06], toe: 0.9, snap: 0 },
    recu: { hip: 0.72, lean: 0.3, R: [0.2, 1.66, 0.42], L: [-0.24, 1.2, 0.36], fR: [0.17, 0.08, 0.05], fL: [-0.17, 0.08, -0.03], toe: 0, snap: 1 },
    plane: { hip: 0.95, lean: 0.12, b: [0.2, 2.12, 0.1], R: [0.22, 1.99, 0.06], L: [-0.34, 1.62, 0.3], fR: [0.14, 0.42, -0.3], fL: [-0.12, 0.3, 0.26], toe: 0.7, snap: 0 },
    claque: { hip: 0.95, lean: 0.3, b: [0.12, 2.18, 0.46], R: [0.12, 2.08, 0.4], L: [-0.36, 1.5, 0.24], fR: [0.14, 0.34, -0.2], fL: [-0.14, 0.3, -0.06], toe: 0.8, snap: 1 },
  };
  const melPose = (A, B1, u) => { const r = {}; for (const k in A) { const a = A[k], b = B1[k]; r[k] = b === undefined ? a : Array.isArray(a) ? a.map((v, i) => mel(v, b[i], u)) : mel(a, b, u); } if (!A.b && B1.b) r.b = u > 0.5 ? B1.b : undefined; if (A.b && !B1.b) r.b = u < 0.5 ? A.b : undefined; return r; };
  const courir = (ph, base) => { const P = Object.assign({}, base); for (const [k, w, e] of [["fR", 0, 1], ["fL", 3.1416, -1]]) { const c = Math.cos(ph + w), q = Math.sin(ph + w); P[k] = [e * 0.11, 0.08 + 0.24 * Math.max(0, q), 0.3 * c]; } P.hip = base.hip - 0.03 + 0.03 * Math.abs(Math.sin(ph)); P.toe = 0.3; if (!P.b) { P.R = [0.27, 1.12, 0.2 * Math.cos(ph + 3.1416) + 0.08]; P.L = [-0.27, 1.12, 0.2 * Math.cos(ph) + 0.08]; } return P; };
  // La pose d'un saut : t depuis l'appui, tA l'instant du sommet ; lache, l'instant du tir par rapport au sommet (null tant que le ballon est tenu), dt depuis ce tir. Rend [pose, hauteur des pieds].
  function poseSaut(t, tA, lache, dt, dunk, style) {
    const ARME = style ? POSE.crochet : POSE.arme;
    if (dunk) {
      const a = tA - REG.dunkM, e = t - tA, h = hauteur(e, true); if (lache !== null) { const u = borne(dt / 0.09, 0, 1); return [dt < 0.5 ? melPose(POSE.plane, POSE.claque, u) : melPose(POSE.claque, POSE.recu, doux((dt - 0.45) / 0.15)), h]; }
      return t < a ? [courir(t * 13, POSE.pret), 0] : [melPose(melPose(POSE.flex, POSE.envol, doux((t - a) / 0.14)), POSE.plane, doux((t - a - 0.06) / 0.26)), h];
    }
    const a = tA - REG.monte, e = t - tA, h = hauteur(e); let P = t < a * 0.6 ? melPose(POSE.pret, POSE.flex, doux(t / (a * 0.6))) : t < a ? melPose(POSE.flex, POSE.envol, Math.pow((t - a * 0.6) / (a * 0.4), 1.6)) : melPose(POSE.envol, ARME, doux((t - a) / 0.2));
    if (lache !== null) { P = dt < REG.part ? melPose(P, POSE.lache, dt / REG.part) : melPose(POSE.lache, POSE.suivi, doux((dt - REG.part) / 0.1)); if (dt >= REG.part) P.b = undefined; if (e > REG.monte) P = melPose(POSE.suivi, POSE.recu, doux((e - REG.monte) / 0.08)); if (e > 0.5) P = melPose(POSE.recu, POSE.repos, doux((e - 0.5) / 0.25)); }
    else if (e > REG.monte) P = melPose(ARME, POSE.flex, doux((e - REG.monte) / 0.08)); return [P, h];
  }
  const TENUE = { blouse: "#7A35E8", bord: "#FFD23E", bas: "#F6F3FF", peau: "#E9B48C", gant: "#4FB6F2", chausse: "#FF7A2E", coiffe: "#BFF0E2", encre: "#1B0550" }, AMI = Object.assign({}, TENUE, { blouse: "#18A58C", bord: "#FFFBF2", chausse: "#4A2DA0", coiffe: "#FFE3A8" });
  // Deux os entre une attache et une extrémité ; le coude (ou le genou) part du côté demandé.
  function plier(A, Z, l1, l2, vers) {
    let dx = Z[0] - A[0], dy = Z[1] - A[1], dz = Z[2] - A[2], d = Math.hypot(dx, dy, dz) || 1e-6; const M = (l1 + l2) * 0.995; if (d > M) { const k = M / d; Z = [A[0] + dx * k, A[1] + dy * k, A[2] + dz * k]; dx *= k; dy *= k; dz *= k; d = M; }
    const c = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), ux = dx / d, uy = dy / d, uz = dz / d, p = vers[0] * ux + vers[1] * uy + vers[2] * uz; let vx = vers[0] - p * ux, vy = vers[1] - p * uy, vz = vers[2] - p * uz; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
    return [[A[0] + ux * c + vx * h, A[1] + uy * c + vy * h, A[2] + uz * c + vz * h], Z];
  }
  // J : x, z (pieds), m (axes de la marque), sig (le bras qui tire), h, P (pose), or, sphere (dessin du ballon), flou (transparence). Rend la place du ballon et de la tête à l'écran.
  function joueur(E, J) {
    const g = E.g, m = J.m, P = J.P, sg = J.sig, K = J.tenue || TENUE, q3 = (a, y, f) => E.P(J.x + m.dx * a * sg + m.ux * f, y + J.h, J.z + m.dz * a * sg + m.uz * f), Q = v => q3(v[0], v[1], v[2]);
    const dos = -0.32 * P.lean, le = Math.sin(P.lean), ce = Math.cos(P.lean), buste = (a, l, f) => [a, P.hip + l * ce - (f || 0) * le, dos + l * le + (f || 0) * ce];
    const contour = (L, c, l) => { g.strokeStyle = K.encre; g.fillStyle = K.encre; for (const [p, r] of L) { g.beginPath(); g.arc(p[0], p[1], r + l, 0, 6.3); g.fill(); } for (let i = 1; i < L.length; i++) tronc(L[i - 1], L[i], l); };
    const tronc = (A, B1, l) => { const [p, r] = A, [q, s] = B1, a = Math.atan2(q[1] - p[1], q[0] - p[0]) + 1.5708, c = Math.cos(a), n = Math.sin(a); g.beginPath(); g.moveTo(p[0] + c * (r + l), p[1] + n * (r + l)); g.lineTo(q[0] + c * (s + l), q[1] + n * (s + l)); g.lineTo(q[0] - c * (s + l), q[1] - n * (s + l)); g.lineTo(p[0] - c * (r + l), p[1] - n * (r + l)); g.fill(); };
    // Un membre : des articulations rondes, des os en fuseau, un contour, puis la chair ou le tissu avec sa lumière.
    const membre = (pts, coul) => { const L = pts.map(([v, r]) => { const p = Q(v); return [p, r * p[2]]; }); contour(L, 0, 1.7); for (let i = 1; i < L.length; i++) { const c = coul[i - 1]; g.fillStyle = c; for (const [p, r] of [L[i - 1], L[i]]) { g.beginPath(); g.arc(p[0], p[1], r, 0, 6.3); g.fill(); } tronc(L[i - 1], L[i], 0); } g.lineCap = "round"; for (let i = 1; i < L.length; i++) { const [p, r] = L[i - 1], [q, s] = L[i]; g.strokeStyle = "rgba(255,255,255,.34)"; g.lineWidth = r * 0.42; g.beginPath(); g.moveTo(p[0] - r * 0.42, p[1]); g.lineTo(q[0] - s * 0.42, q[1]); g.stroke(); g.strokeStyle = "rgba(30,5,80,.2)"; g.lineWidth = r * 0.5; g.beginPath(); g.moveTo(p[0] + r * 0.62, p[1]); g.lineTo(q[0] + s * 0.62, q[1]); g.stroke(); } return L; };
    const main = (poignet, coude, snap) => {                                      // une main gantée : dans l'axe de l'avant-bras, ou cassée vers l'avant et le bas après le tir
      let d = [poignet[0] - coude[0], poignet[1] - coude[1], poignet[2] - coude[2]]; const l = Math.hypot(...d) || 1; d = d.map(v => v / l); const n = [d[0] * (1 - snap) + 0.1 * snap, d[1] * (1 - snap) - 0.8 * snap, d[2] * (1 - snap) + 0.72 * snap], f = k => [poignet[0] + n[0] * k, poignet[1] + n[1] * k, poignet[2] + n[2] * k + 0.02]; membre([[poignet, 0.04], [f(0.075), 0.047], [f(0.14), 0.034]], [K.gant, K.gant]); };
    const bras = (cote, cible, snap) => { const S = buste(cote * 0.2, 0.47, cote * 0.03), haut = borne((cible[1] - P.hip - 0.5) / 0.4, 0, 1), [C1, Z] = plier(S, cible, 0.3, 0.27, [cote * mel(0.7, 0.55, haut), mel(-0.7, -0.15, haut), mel(-0.4, 0.75, haut)]); const mi = [mel(S[0], C1[0], 0.55), mel(S[1], C1[1], 0.55), mel(S[2], C1[2], 0.55)]; membre([[S, 0.066], [C1, 0.046], [Z, 0.037]], [K.peau, K.peau]); membre([[S, 0.076], [mi, 0.066]], [K.blouse]); const b = Q(mi); g.fillStyle = K.bord; g.beginPath(); g.arc(b[0], b[1], 0.045 * b[2], 0, 6.3); g.fill(); main(Z, C1, snap); };
    const jambe = (cote, pied) => {
      const A = [cote * 0.095, P.hip, dos], [G1, Z] = plier(A, pied, 0.46, 0.45, [cote * 0.18, 0, 1]), t = P.toe, bout = [Z[0] + cote * 0.03, Z[1] - 0.045 - 0.13 * t, Z[2] + 0.17 * (1 - 0.6 * t)], talon = [Z[0], Z[1] - 0.04 + 0.03 * t, Z[2] - 0.05];
      membre([[talon, 0.043], [bout, 0.04]], [K.chausse]); membre([[A, 0.1], [G1, 0.07], [Z, 0.05]], [K.bas, K.bas]); const a = Q(A), k = Q(G1), z = Q(Z); g.strokeStyle = K.blouse; g.lineWidth = 0.028 * a[2]; g.lineJoin = "round"; g.beginPath(); g.moveTo(a[0] + sg * 0.07 * a[2], a[1]); g.lineTo(k[0] + sg * 0.045 * k[2], k[1]); g.lineTo(z[0] + sg * 0.03 * z[2], z[1]); g.stroke(); const s = Q(bout), T = Q(talon); g.strokeStyle = C; g.lineWidth = 0.022 * s[2]; g.beginPath(); g.moveTo(T[0], T[1] + 0.035 * T[2]); g.lineTo(s[0], s[1] + 0.032 * s[2]); g.stroke(); };
    g.save(); if (J.flou !== undefined) g.globalAlpha = J.flou; g.lineJoin = g.lineCap = "round";
    // Du plus loin au plus près de l'œil : le bras d'appui, le ballon, la jambe du fond, l'autre, le buste, la tête, le bras qui tire.
    const b = P.b ? Q(P.b) : null, derriere = P.R[1] > 1.5; bras(-1, P.L, 0); if (b && J.sphere) J.sphere(b[0], b[1], REG.r * 1.12 * b[2]); if (!derriere) bras(1, P.R, P.snap);
    jambe(-1, P.fL); jambe(1, P.fR);
    // Le buste : une blouse ajustée, liseré jaune, le logo de la pharmacotechnie dans le dos.
    const o = [buste(-0.2, 0.5), buste(0.2, 0.5), buste(0.155, 0.1), buste(0.165, -0.06), buste(-0.165, -0.06), buste(-0.155, 0.1)].map(Q), k = o[0][2], forme = () => { g.beginPath(); o.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }; const cou = Q(buste(0, 0.56)), tete = Q(buste(0.01, 0.73, 0.03));
    g.strokeStyle = K.encre; g.lineWidth = 0.13 * k + 3.4; g.beginPath(); g.moveTo(cou[0], cou[1]); g.lineTo(tete[0], tete[1]); g.stroke(); g.strokeStyle = K.peau; g.lineWidth = 0.13 * k; g.stroke();
    forme(); g.strokeStyle = K.encre; g.lineWidth = 0.1 * k + 3.4; g.stroke(); const gx = [Math.min(o[0][0], o[1][0]) - 0.05 * k, Math.max(o[0][0], o[1][0]) + 0.05 * k], T = g.createLinearGradient(gx[0], 0, gx[1], 0); T.addColorStop(0, teinte(K.blouse, 0.18)); T.addColorStop(0.35, teinte(K.blouse, 0.1)); T.addColorStop(0.7, K.blouse); T.addColorStop(1, teinte(K.blouse, -0.38)); g.fillStyle = g.strokeStyle = T; g.lineWidth = 0.1 * k; forme(); g.stroke(); g.fill();
    g.strokeStyle = K.bord; g.lineWidth = 0.035 * k; g.beginPath(); const c1 = Q(buste(-0.17, -0.07, -0.05)), c2 = Q(buste(0, -0.1, -0.09)), c3 = Q(buste(0.17, -0.07, -0.05)); g.moveTo(c1[0], c1[1]); g.quadraticCurveTo(c2[0], c2[1], c3[0], c3[1]); g.stroke(); g.beginPath(); const d1 = Q(buste(-0.09, 0.55, -0.02)), d2 = Q(buste(0, 0.5, -0.08)), d3 = Q(buste(0.09, 0.55, -0.02)); g.moveTo(d1[0], d1[1]); g.quadraticCurveTo(d2[0], d2[1], d3[0], d3[1]); g.stroke();
    const p0 = Q(buste(0, 0.27, -0.11)), pa = Q(buste(sg * 0.1, 0.27, -0.11)), py = Q(buste(0, 0.17, -0.11)), r = 0.142; g.save(); g.transform((pa[0] - p0[0]) * 10, (pa[1] - p0[1]) * 10, (py[0] - p0[0]) * 10, (py[1] - p0[1]) * 10, p0[0], p0[1]); g.fillStyle = C; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); g.strokeStyle = K.bord; g.lineWidth = 0.02; g.stroke(); if (logo && logo.complete && logo.naturalWidth) g.drawImage(logo, -r * 0.93, -r * 0.93, r * 1.86, r * 1.86); else { g.strokeStyle = N; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.07, 0); g.lineTo(0.07, 0); g.moveTo(0, -0.07); g.lineTo(0, 0.07); g.stroke(); } g.restore();
    // La tête : nuque, oreille, élastiques du masque, charlotte.
    const R1 = 0.115 * tete[2], X = tete[0], Y1 = tete[1]; g.fillStyle = K.encre; g.beginPath(); g.arc(X, Y1, R1 + 1.7, 0, 6.3); g.fill(); g.fillStyle = K.peau; g.beginPath(); g.arc(X, Y1, R1, 0, 6.3); g.fill(); g.fillStyle = K.encre; g.beginPath(); g.ellipse(X + sg * R1 * 0.86, Y1 + R1 * 0.18, R1 * 0.3, R1 * 0.38, 0, 0, 6.3); g.fill(); g.fillStyle = teinte(K.peau, -0.08); g.beginPath(); g.ellipse(X + sg * R1 * 0.86, Y1 + R1 * 0.18, R1 * 0.2, R1 * 0.28, 0, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = R1 * 0.13; g.beginPath(); g.moveTo(X - R1 * 0.95, Y1 + R1 * 0.2); g.quadraticCurveTo(X, Y1 + R1 * 0.62, X + sg * R1 * 0.75, Y1 + R1 * 0.35); g.stroke();
    g.beginPath(); g.moveTo(X - R1 * 1.16, Y1 + R1 * 0.02); g.bezierCurveTo(X - R1 * 1.5, Y1 - R1 * 1.75, X + R1 * 1.5, Y1 - R1 * 1.75, X + R1 * 1.16, Y1 + R1 * 0.02); g.quadraticCurveTo(X, Y1 + R1 * 0.34, X - R1 * 1.16, Y1 + R1 * 0.02); g.closePath(); g.strokeStyle = K.encre; g.lineWidth = 3.2; g.stroke(); const Tc = g.createRadialGradient(X - R1 * 0.4, Y1 - R1 * 0.8, R1 * 0.1, X, Y1 - R1 * 0.3, R1 * 1.5); Tc.addColorStop(0, "#FFFFFF"); Tc.addColorStop(0.45, K.coiffe); Tc.addColorStop(1, teinte(K.coiffe, -0.3)); g.fillStyle = Tc; g.fill(); g.strokeStyle = "rgba(27,5,80,.28)"; g.lineWidth = 1; for (const v of [-0.55, -0.15, 0.3, 0.7]) { g.beginPath(); g.moveTo(X + v * R1, Y1 + R1 * 0.12); g.quadraticCurveTo(X + v * R1 * 0.9, Y1 - R1 * 0.4, X + v * R1 * 0.5, Y1 - R1 * 0.95); g.stroke(); }
    if (derriere) bras(1, P.R, P.snap); g.restore(); return { b, tete, buste: p0 };
  }
  // Le repère au sol du joueur : un cercle jaune, et son ombre qui rétrécit quand il s'élève.
  function repere(E, x, z, h, a) { E.ombre(x, z, 0.44 * (1 - 0.4 * h), 0.4 * (1 - 0.4 * h), a * (1 - 0.45 * h)); const g = E.g; g.lineJoin = "round"; for (const [r, c, l] of [[0.43, "rgba(27,5,80,.75)", 5], [0.43, TENUE.bord, 2.6]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (let i = 0; i <= 26; i++) { const t = i * 0.24166, p = E.P(x + r * Math.cos(t), 0.004, z + r * Math.sin(t)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.stroke(); } }

  /* ----- la jauge du saut : un arc autour du ballon ; le curseur monte, le vert est en haut, au sommet ----- */
  // o : tA, v (instant du curseur, en secondes après le sommet), c (milieu du vert), gv, go, cache (jauge muette), fige (résultat figé : 0 parfait, 1 presque, 2 raté), a (transparence).
  const VIT = 2.95, TEINTE3 = ["#3BE08A", "#FFA53A", "#FF5A4A"];
  function arc(g, x, y, r, o) {
    const an = e => -1.5708 + VIT * e, seg = (a, b, c, l) => { if (b <= a) return; g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(x, y, r, an(a), an(b)); g.stroke(); }, k = r / 46, d = Math.max(-1.5, -o.tA), f = 0.42, c = o.c || 0, L = 9 * k, pt = (e, R1) => [x + R1 * Math.cos(an(e)), y + R1 * Math.sin(an(e))];
    g.save(); g.globalAlpha *= o.a === undefined ? 1 : o.a; g.lineCap = "round"; seg(d, f, "rgba(20,5,60,.86)", L + 6 * k); g.lineCap = "butt";
    if (o.cache) seg(d, f, "rgba(235,242,255,.28)", L); else {
      seg(d, c - o.go, TEINTE3[2], L * 0.5); seg(c + o.go, f, TEINTE3[2], L * 0.5); seg(Math.max(d, c - o.go), c - o.gv, TEINTE3[1], L * 0.8); seg(c + o.gv, Math.min(f, c + o.go), TEINTE3[1], L * 0.8); seg(c - o.gv, c + o.gv, TEINTE3[0], L * 1.25);
      // Des formes en plus des couleurs : une coche au-dessus du vert, une croix à chaque bout du rouge, un cran au milieu.
      const m1 = pt(c, r + 14 * k); g.lineCap = g.lineJoin = "round"; for (const [w, q] of [[6 * k, "rgba(20,5,60,.9)"], [3 * k, "#7DF5B5"]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(m1[0] - 6 * k, m1[1]); g.lineTo(m1[0] - 1.6 * k, m1[1] + 4.4 * k); g.lineTo(m1[0] + 7 * k, m1[1] - 5 * k); g.stroke(); }
      for (const e of [d + 0.02, f - 0.01]) { const q = pt(e, r); g.strokeStyle = C; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(q[0] - 2.8 * k, q[1] - 2.8 * k); g.lineTo(q[0] + 2.8 * k, q[1] + 2.8 * k); g.moveTo(q[0] + 2.8 * k, q[1] - 2.8 * k); g.lineTo(q[0] - 2.8 * k, q[1] + 2.8 * k); g.stroke(); }
      const p = pile(o.gv); seg(c - p, c + p, "#E9FFF3", L * 0.55);
    }
    { const T = borne(r * 0.25, 8, 12), q = pt(d + 0.24, r + L * 0.7 + T * 0.85 + 3); picto(g, "hauteur", q[0], q[1], T, C, { fond: true, vif: true }); } // où en est le saut, à l'extérieur du pied de l'arc
    if (o.v !== undefined && o.v !== null) { const v = borne(o.v, d, f), z = o.cache ? 1 : Math.abs(v - c) <= o.gv ? 0 : Math.abs(v - c) <= o.go ? 1 : 2, A = pt(v, r - 10 * k), B1 = pt(v, r + 10 * k); g.lineCap = "round"; for (const [w, q] of [[9 * k, "#1B0550"], [5.4 * k, o.cache ? C : z ? C : "#FFFFFF"]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B1[0], B1[1]); g.stroke(); } if (o.fige !== undefined) { g.strokeStyle = TEINTE3[o.fige]; g.lineWidth = 3 * k; g.beginPath(); g.arc(pt(v, r)[0], pt(v, r)[1], (11 + 5 * (o.onde || 0)) * k, 0, 6.3); g.stroke(); } }
    g.restore();
  }
  // Un anneau couché à la hauteur de l'arceau : le point de visée, ou la place qu'aura le panier.
  function anneau(E, x, y, z, r, c, l, tirets) { const g = E.g; g.save(); g.lineJoin = "round"; for (const [q, w] of [["rgba(27,5,80,.85)", l + 2.6], [c, l]]) { g.strokeStyle = q; g.lineWidth = w; if (tirets) g.setLineDash(tirets); g.beginPath(); for (let i = 0; i <= 28; i++) { const t = i * 0.2244, p = E.P(x + r * Math.cos(t), y, z + r * Math.sin(t)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); } g.restore(); }
  // Ce qui barre la route : cartons empilés, gaine qui pend, plateau du monte-charge.
  function dObstacle(E, o) {
    const w = 0.21; if (o.type === "gaine") { const y0 = o.y0, y1 = 7.5; E.boite(o.x - w, o.x + w, y0, y1, o.z - w, o.z + w, "#8FA0C8"); for (let y = y0 + 0.45; y < y1; y += 0.6) E.boite(o.x - w - 0.03, o.x + w + 0.03, y, y + 0.07, o.z - w - 0.03, o.z + w + 0.03, "#5D6C9A"); E.boite(o.x - w - 0.05, o.x + w + 0.05, y0 - 0.07, y0 + 0.1, o.z - w - 0.05, o.z + w + 0.05, "#FF9A4A"); return; }
    E.ombre(o.x, o.z, 0.5, 0.4, 0.45); let y = 0, i = 0; if (o.type === "charge") { for (const a of [-w - 0.09, w + 0.09]) E.boite(o.x + a - 0.035, o.x + a + 0.035, 0, 5.2, o.z - 0.05, o.z + 0.05, "#4A5A92"); y = o.y0; E.boite(o.x - w - 0.1, o.x + w + 0.1, y - 0.1, y, o.z - w, o.z + w, "#FFC93E"); }
    const h = (o.y1 - y) / Math.max(1, Math.round((o.y1 - y) / 0.75)); while (y < o.y1 - 0.05) { const d = ((i * 7) % 3 - 1) * 0.025; E.boite(o.x - w + d, o.x + w + d, y, y + h - 0.015, o.z - w, o.z + w, ["#D8A462", "#C99250", "#E2B478"][i % 3]); E.boite(o.x - 0.05 + d, o.x + 0.05 + d, y, y + h - 0.01, o.z - w - 0.004, o.z + w + 0.004, "#F0D9A8"); y += h; i++; }
  }
  // Le chemin du ballon, tendu, normal ou en cloche, pour les boutons de hauteur : du joueur à l'arceau, en pointillés.
  const TEINTE = ["orange", "jaune", "bleu"], chemin = i => (g, t) => { const l = t * 0.42, h = [0.3, 0.75, 1.35][i] * t, y = [0.12, 0.2, 0.3][i] * t; g.strokeStyle = N; g.lineWidth = t * 0.1; g.lineCap = "round"; g.setLineDash([0.1, t * 0.17]); g.beginPath(); g.moveTo(-l, y); g.quadraticCurveTo(0, y - h, l, y - t * 0.12); g.stroke(); g.setLineDash([]); g.lineWidth = t * 0.075; g.beginPath(); g.ellipse(l, y - t * 0.04, t * 0.16, t * 0.06, 0, 0, 6.3); g.stroke(); };
  /* ================= La partie ================= */
  const HAUT = ["Tendu", "Normal", "Cloche"], TX = [62, 180, 298], TY = 580, TR = 31;   // les trois touches de hauteur, sous le pouce : appuyer là, c'est déjà sauter
  function jouer(el, opt) {
    const n = opt.niveau || 0, mem = opt.memoire || {}, s = creer(n, opt.graine || 1, mem, !!opt.elan), p = s.p, LI = LIEUX[p.lieu], { cv, ctx, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le basket du pilulier, niveau " + (n + 1) + ", " + p.titre + ". " + p.objectif + ". Appuyez : le joueur saute ; levez au sommet pour la juste puissance ; glissez à gauche ou à droite pour le côté" + (p.prof ? ", vers le haut ou le bas pour la profondeur" : "") + (p.arcs ? " ; appuyez sur Tendu, Normal ou Cloche pour la hauteur" : "") + ". Un toucher très bref est une feinte. Au clavier : Espace tenu puis relâché au sommet, flèches pour viser, J tendu, K normal, L cloche, F feinte, R reprise du ballon au rebond.");
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)"), son = (k, v) => { try { if (window.PharmacoBilan && PharmacoBilan[k]) PharmacoBilan[k](v); } catch (e) {} };
    chargerLogo();
    // Le chrono attend le premier geste (vingt secondes au plus, pour qu'une partie finisse toujours).
    s.attente = 20;
    const E = espace(ctx), m0 = lieuTir(s); let avant = 0, lents = 0, allege = false, clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, horl = 0, direct = -1, tFin = 0, zoom = 1, cam = [m0.phi, m0.D, m0.sig], de = cam.slice(), tremble = 0, pan = 0, panC = Y, eclat = 0, eclatC = Y, dernierEclat = -9, affAdv = 0, feinteT = 0, image = 0, bat = 0, gonfleM = 0, fige = null, tenuB = [118, 380], loupeA = 0, monteT = 0, passeT = 0;
    const parts = [], bulles = [], etats = new WeakMap(), traine = []; E.regler(...cam);

    /* ----- le décor en réserve ----- */
    const reserve = document.createElement("canvas"), rg = reserve.getContext("2d"); let cle = "";
    // Les bords assombris, une fois pour toutes dans le décor en réserve : un voile plein écran à chaque image coûtait un tiers du temps de dessin.
    const ombrer = g => { const q = g.createRadialGradient(180, 300, 200, 180, 310, 420); q.addColorStop(0, "rgba(" + LI.vig + ",0)"); q.addColorStop(1, "rgba(" + LI.vig + ",.55)"); g.fillStyle = q; g.fillRect(-10, -10, W + 20, H + 20); };
    function decor() {
      const k = cam.map(v => v.toFixed(4)).join("/") + "/" + cv.width + "/" + s.eCour, bouge = s.dep > 0 && !allege; ctx.fillStyle = "#1B0E44"; ctx.fillRect(-20, -20, W + 40, H + 40);   // fond plein à chaque image : un décor purgé par le navigateur ne laisse pas de traînées
      if (bouge) { E.g = ctx; LI.peindre(E); ombrer(ctx); cle = ""; return; }
      if (k !== cle) { reserve.width = cv.width; reserve.height = cv.height; rg.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); E.g = rg; LI.peindre(E); marques(); ombrer(rg); E.g = ctx; cle = k; } ctx.drawImage(reserve, 0, 0, W, H);
    }
    // Au sol, la marque de l'étape suivante.
    function marques() { const e = p.E[s.eCour + 1], c = p.E[s.eCour]; if (!e || e[0] === c[0] && e[1] === c[1]) return; const q = marque(e[0], e[1]); if (E.prof(q.x, q.z) < 1.5) return; E.disque(q.x, q.z, 0.34, "rgba(255,251,242,.85)", 0.003); E.disque(q.x, q.z, 0.27, "#4A2DA0", 0.004); }

    /* ----- le filet : 12 mailles de tour, 6 rangs, des masses et des fils (intégration de Verlet) ----- */
    const { NF, maille } = tricot(p.R);
    let filAcc = 0, uv = [0, 0];
    function filet(dt) {
      const u = posP(p, s.t), ax = borne((u[2] - uv[0]) / Math.max(dt, 0.004), -12, 12), az = borne((u[3] - uv[1]) / Math.max(dt, 0.004), -12, 12); uv = [u[2], u[3]]; filAcc = Math.min(0.05, filAcc + dt); const h = 1 / 120, G1 = gDe(p);
      while (filAcc >= h) {
        filAcc -= h; for (let i = NC; i < NC * NR; i++) { const vx = (NF.x[i] - NF.a[i]) * 0.965, vy = (NF.y[i] - NF.b[i]) * 0.965, vz = (NF.z[i] - NF.c[i]) * 0.965; NF.a[i] = NF.x[i]; NF.b[i] = NF.y[i]; NF.c[i] = NF.z[i]; NF.x[i] += vx - ax * h * h; NF.y[i] += vy - G1 * h * h; NF.z[i] += vz - az * h * h; }
        for (const b of s.balles) { const X = b.x - u[0], Z = b.z - u[1]; if (b.y > 3.3 || b.y < 2.3 || Math.hypot(X, Z) > 0.6) continue; for (let i = NC; i < NC * NR; i++) { const dx = NF.x[i] - X, dy = NF.y[i] - b.y, dz = NF.z[i] - Z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = REG.r + 0.012; if (d < r && d > 1e-5) { const k = r / d; NF.x[i] = X + dx * k; NF.y[i] = b.y + dy * k; NF.z[i] = Z + dz * k; if (b.ok) NF.b[i] = NF.y[i] + 0.006; } } }
        for (let it = 0; it < 4; it++) for (const q of NF.L) { const i = q[0], j = q[1], dx = NF.x[j] - NF.x[i], dy = NF.y[j] - NF.y[i], dz = NF.z[j] - NF.z[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = (d - q[2]) / d * 0.5, fi = i >= NC, fj = j >= NC; if (fi) { const w = fj ? k : 2 * k; NF.x[i] += dx * w; NF.y[i] += dy * w; NF.z[i] += dz * w; } if (fj) { const w = fi ? k : 2 * k; NF.x[j] -= dx * w; NF.y[j] -= dy * w; NF.z[j] -= dz * w; } }
      }
    }
    const dFilet = (devant, u) => fils(E, LI, { NF, maille }, u, devant);
    const dArceau = (devant, u) => cerceau(E, p.R, u, devant, s.serie >= REG.feu, calme ? 0 : tremble * 0.02 * Math.sin(horl * 70));
    // Le panneau et son pied : un chariot quand il roule, des propulseurs en orbite.
    const petit = (t, x, y, px, c, k) => { ctx.save(); ctx.translate(x, y); if (k) ctx.scale(k, k); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(27,5,80,.95)"; ctx.lineWidth = px * 0.3; ctx.strokeText(t, 0, 0); ctx.fillStyle = c; ctx.fillText(t, 0, 0); ctx.restore(); };
    const cibleBleue = () => { const x = tirDe(s); return x.planche && !s.dunk && s.dep <= 0 ? banque(p, lieuTir(s), s.arc) || banque(p, lieuTir(s), 1) : null; };
    function planche(u) {
      const x0 = u[0] - REG.ph, x1 = u[0] + REG.ph, y0 = REG.pb, y1 = REG.pt, z = u[1] - p.R - 0.15, g = ctx, zz = z + 0.002, pouls = calme ? 0 : Math.sin(horl * 4);
      panneau(E, LI, p.R, u); const cadre = cadreDe(E, zz), or = estOr(s) && s.dep <= 0 && !s.sonne;
      // Le cadre lumineux : il s'allume au panier, se dore pour le ballon d'or, rougit au buzzer.
      if (or) { g.save(); g.globalAlpha = 0.8 + 0.2 * pouls; cadre(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 0.07, "#FFD860"); g.restore(); E.halo(u[0], 3.4, z, 1.9, "#FFD860", 0.4); }
      if (pan > 0.02 || s.sonne) { const c = s.sonne && pan <= 0.3 ? "#FF3B2E" : panC, a = s.sonne ? Math.max(0.85, pan) : pan; g.save(); g.globalAlpha = a; cadre(x0 - 0.01, x1 + 0.01, y0 - 0.01, y1 + 0.01, 0.05, c); g.restore(); E.halo(u[0], 3.4, z, 1.7, c, 0.5 * a); }
      // La planche allumée : sa cible bleue, au point d'impact du bon rebond.
      const J = cibleBleue(); if (J) { const q = E.P(J.ix + u[0], J.iy, zz), k = q[2] * (1.15 + 0.06 * pouls); E.halo(J.ix + u[0], J.iy, zz, 0.55, "#6AC0FF", 0.8); for (const [r, c] of [[0.17, "#2F7FD0"], [0.115, C], [0.06, "#2F7FD0"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(q[0], q[1], r * k * Math.max(0.35, E.co), r * k, 0, 0, 6.3); g.fill(); } }
      for (const b of s.balles) { const d = b.z - z; if (d > 0 && d < 1.3 && Math.abs(b.x - u[0]) < 1 && b.y > y0 - 0.1 && b.y < y1 + 0.2) { const q = E.P(borne(b.x + 0.12 * d, x0, x1), borne(b.y - 0.2 * d, y0, y1), zz), r = REG.r * (1 + d) * q[2]; g.fillStyle = "rgba(20,4,60," + 0.3 * (1 - d / 1.3) + ")"; g.beginPath(); g.ellipse(q[0], q[1], r * Math.max(0.35, E.co), r, 0, 0, 6.3); g.fill(); } }
    }
    // Sur le panier : ce que double ce tir, et l'horloge du dernier.
    function enseigne(u) {
      if (s.dep > 0 || clos) return; const x = suivant(s), z = u[1] - p.R - 0.15, h = E.P(u[0], REG.pt, z), pouls = calme ? 1 : 1 + 0.05 * Math.sin(horl * 4), J = cibleBleue(), g = ctx;
      if (J) { const q = E.P(J.ix + u[0], J.iy, z); petit("x2", q[0], q[1] - 22, 18, "#9CD8FF", pouls); }
      if (x.fin && !s.dunk && !s.sonne && restants(s) > 0) { const al = s.finT < 3; g.fillStyle = "rgba(20,6,60,.92)"; g.strokeStyle = al ? "#FF7A5A" : Y; g.lineWidth = 1.8; g.beginPath(); g.roundRect(h[0] - 34, h[1] - 31, 68, 25, 8); g.fill(); g.stroke(); texte(g, "x2", h[0] - 17, h[1] - 18, 14, Y); texte(g, Math.max(0, s.finT).toFixed(1).replace(".", ","), h[0] + 14, h[1] - 18, 16, al ? "#FF7A5A" : C); }
    }

    /* ----- le ballon : une vraie sphère qui tourne, ses coutures et le logo de la pharmacotechnie sur deux faces ----- */
    const orient = b => { let o = etats.get(b); if (!o) { const m = b.m || lieuTir(s), a = m.phi; o = [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)]; etats.set(b, o); } return o; };
    function tourner(b, dt) { const o = orient(b), w = Math.hypot(b.wx, b.wy, b.wz); if (w < 0.01) return; const a = Math.min(1.2, w * dt), c = Math.cos(a), q = Math.sin(a), x = b.wx / w, y = b.wy / w, z = b.wz / w, t = 1 - c, R1 = [t * x * x + c, t * x * y - q * z, t * x * z + q * y, t * x * y + q * z, t * y * y + c, t * y * z - q * x, t * x * z - q * y, t * y * z + q * x, t * z * z + c], N1 = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) N1.push(R1[i * 3] * o[j] + R1[i * 3 + 1] * o[3 + j] + R1[i * 3 + 2] * o[6 + j]); etats.set(b, N1); }
    const sphere = (x, y, r, o, dore, alpha) => boule(E, LI.ton, p.froid, x, y, r, o, dore, alpha);
    const tenue = a => tenir(E, a);
    // La flamme : plus vive à mesure que le multiplicateur monte.
    const ardeur = () => s.serie >= REG.feu ? borne(0.35 + (s.mult - 1) / 3 * 0.65, 0, 1) : 0;
    const flamme = (x, y, r, a) => { if (a <= 0) return; const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * (1.8 + 0.7 * a)); g.addColorStop(0, "rgba(255,190,80," + 0.7 * a + ")"); g.addColorStop(1, "rgba(255,90,20,0)"); ctx.fillStyle = g; ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2); if (calme) return; for (let i = 0; i < 5; i++) { const t = (horl * 2.2 + i * 0.37) % 1, X = x + r * 0.8 * Math.sin(i * 2.4 + horl * 3); ctx.globalAlpha = a * (1 - t); ctx.fillStyle = t < 0.4 ? "#FFE08A" : "#FF8A2A"; ctx.beginPath(); ctx.arc(X, y - r * (0.5 + 1.5 * t), r * 0.34 * (1 - t * 0.6), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; };
    function dBalle(b) { const q = E.P(b.x, b.y, b.z); if (q[3] < 0.8) return; const a = b.ok || b.perdu ? borne((2.2 - (b.fin || 0)) * 2, 0, 1) : 1, r = REG.r * q[2]; if (b.feu && !b.perdu && !b.fin) flamme(q[0], q[1], r, ardeur()); sphere(q[0], q[1], r, orient(b), b.or, a);
      if (claquable(b) && b.y > 2.4) { ctx.strokeStyle = "#7BE0B0"; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(q[0], q[1], r + 10 + (calme ? 0 : 2 * Math.sin(horl * 12)), 0, 6.3); ctx.stroke(); ctx.setLineDash([]); } }

    /* ----- le contreur : une gélule géante, gants levés ; au contre, ils montent jusqu'au ballon ; en contre-attaque, elle ferme un côté du panier ----- */
    const placeDef = d => { const m = lieuTir(s), x = tirDe(s), f = x.contre ? m.D - 1.35 : d.d.z, q = x.contre ? -x.cote * 0.48 : d.q; return [m.x + m.ux * f + m.dx * q, m.z + m.uz * f + m.dz * q]; };
    const dDef = d => { const q = placeDef(d), x = tirDe(s), f = x.contre ? Object.assign({}, d, { bras: 1 }) : d.ballon && d.y > 0 ? Object.assign({}, d, { bras: 1, d: Object.assign({}, d.d, { haut: Math.max(d.d.haut, d.ballon - d.y + 0.05) }) }) : d; gelule(E, E.P(q[0], d.y, q[1]), f); };

    /* ----- le tireur : où il est, sa pose, ce qu'il tient ----- */
    const axes = (phi, D, sig) => ({ x: D * Math.sin(phi), z: D * Math.cos(phi), ux: -Math.sin(phi), uz: -Math.cos(phi), dx: Math.cos(phi), dz: -Math.sin(phi), D, sig: sig < 0 ? -1 : 1 });
    const enMain = () => !s.sonne && s.dep <= 0 && (s.dunk || restants(s) > 0 && suivant(s).e === s.eCour);
    function corps() {
      const m = axes(...cam), g = s.g, q = s.suite, x = tirDe(s), bat2 = calme ? 0 : Math.sin(horl * 3.2), style = m.D < 3.1 ? 1 : 0; let P = null, h = 0, avance = 0, u = 1, cote = s.cx;
      if (clos && s.reussi) { h = calme ? 0 : 0.2 * Math.abs(Math.sin(tFin * 7)); P = Object.assign({}, POSE.repos, { R: [0.34, 1.98, 0.1], L: [-0.34, 1.98, 0.1], toe: h > 0.05 ? 0.7 : 0 }); }
      else if (s.dep > 0) P = courir(horl * 15, POSE.repos);
      else if (g) { const dt = g.lache === null ? 0 : REG.part - g.part, t = g.t + dt; [P, h] = poseSaut(t, s.tA, g.lache, dt, g.dunk, style); if (g.dunk) { avance = course(t - s.tA, s.tA, m.D); cote = REG.gain * mort(s.lx) * borne(avance / (m.D - 0.5), 0, 1); } else if (x.course && t < s.tA - REG.monte - 0.1) { const R = courir(t * 15, P); P.fR = melPose(R, P, doux(t / (s.tA - 0.5))).fR; P.fL = melPose(R, P, doux(t / (s.tA - 0.5))).fL; } }
      else {
        P = POSE.repos; if (q && s.dep <= 0) {
          const d = q.t, e = q.e + (q.garde ? 0 : REG.part) + d;
          if (q.dunk) { const c = d - (q.garde ? 0 : 0.6); if (c < 0) { [P, h] = poseSaut(q.tA + e, q.tA, q.e, d + REG.part, true); avance = course(Math.max(0, e), q.tA, m.D); cote = q.lat; } else if (c < 0.95) { avance = course(0, q.tA, m.D) * (1 - doux(c / 0.95)); cote = q.lat * (1 - c / 0.95); P = courir(-horl * 15, POSE.repos); } }
          else if (e < 0.75 && !q.garde) [P, h] = poseSaut(q.tA + e, q.tA, q.e, d + REG.part, false, style);
        }
        const sol = h < 0.01 && !(q && q.dunk && q.t < 1.5);
        if (x.course && sol && !s.dunk && !s.sonne) P = courir(horl * 11 * Math.sign(s.cv || 1), P);
        if (enMain() && s.pret <= 0.3 && s.vol <= 0) { u = q && q.garde ? 1 : x.passe && !s.dunk ? 1 : doux(1 - s.pret / 0.3); let T = Object.assign({}, POSE.pret, { lean: POSE.pret.lean + 0.02 * bat2, hip: POSE.pret.hip - 0.012 * bat2 }); if (x.course && !s.dunk) { const R = courir(horl * 11 * Math.sign(s.cv || 1), T); T = Object.assign(R, { b: T.b, R: T.R, L: T.L }); } P = melPose(P, T, u); P.b = T.b; if (feinteT > 0) { const v = Math.sin(borne(feinteT / 0.34, 0, 1) * 3.1416); P = melPose(T, Object.assign({}, POSE.envol, { hip: 0.93, toe: 0.2, fR: POSE.pret.fR, fL: POSE.pret.fL }), v * 0.85); P.b = P.b || T.b; } }
        else if (s.vol > 0 && s.dep <= 0 && s.pret <= 0.3) { P = melPose(P, POSE.pret, 0.8); P.b = undefined; }                                         // les mains prêtes, il attend la passe
      }
      if (g && s.vol > 0) P.b = undefined;
      return { m, P, h, sig: m.sig, x: m.x + m.ux * avance + m.dx * cote, z: m.z + m.uz * avance + m.dz * cote, u, avance };
    }
    // Le chariot de ballons, posé à côté du tireur : ce qu'il reste à l'étape, le dernier en or s'il l'est.
    const etal = K => [K.m.x - K.m.dx * K.m.sig * 0.78 + K.m.ux * 0.1, 0.66, K.m.z - K.m.dz * K.m.sig * 0.78 + K.m.uz * 0.1];
    function dChariot(K) {
      const x = tirDe(s); if (s.dep > 0 || x.passe || x.course || x.contre || clos) return; const m = K.m, c = etal(K), nb = x.nb, reste = Math.max(0, p.tirs.filter((t, i) => t.e === s.eCour && i >= s.i).length - (enMain() && s.pret <= 0.3 && !s.dunk ? 1 : 0)), at = (a, y, f) => [c[0] + m.dx * a + m.ux * f, y, c[2] + m.dz * a + m.uz * f], w = 0.13 * nb;
      const or = p.tirs.some(t => t.e === s.eCour && t.or), h = E.P(...c), k = h[2], l = (w + 0.3) * k; calque("chariot", vueFixe() + "/" + s.eCour + "/" + reste, [h[0] - l, h[1] - 0.3 * k, 2 * l, 1.25 * k], ctx => {
      E.ombre(c[0], c[2], w + 0.1, 0.2, 0.4); for (const a of [-w, w]) { E.trait(at(a, 0.08, 0), at(a, 0.72, 0), "#1B0550", 0.075); E.trait(at(a, 0.08, 0), at(a, 0.72, 0), "#B9A6F0", 0.045); const q = E.P(...at(a, 0.05, 0)); ctx.fillStyle = "#1B0550"; ctx.beginPath(); ctx.arc(q[0], q[1], 0.055 * q[2], 0, 6.3); ctx.fill(); }
      for (const y of [0.5, 0.22]) { E.trait(at(-w, y, 0), at(w, y, 0), "#1B0550", 0.085); E.trait(at(-w, y, 0), at(w, y, 0), "#7A5BE0", 0.05); } for (let i = 0; i < reste; i++) { const q = E.P(...at((i - (nb - 1) / 2) * 0.25 * m.sig, 0.66, 0)); sphere(q[0], q[1], REG.r * q[2], tenue(0.2), or && i === 0); } });
    }
    // Ce qui ne bouge pas d'une image à l'autre se peint une fois sur un petit calque, puis se recopie ; repeint toutes les deux secondes, au cas où le navigateur l'aurait vidé.
    const calques = {};
    function calque(nom, cle, [x0, y0, w, h], peindre, alpha) {
      const k = cv.width / W, x = Math.floor(x0 * k), y = Math.floor(y0 * k), l = Math.ceil(w * k) + 1, t = Math.ceil(h * k) + 1, q = calques[nom] || (calques[nom] = { c: document.createElement("canvas"), cle: "" }), c1 = [cle, x, y, l, t, cv.width, Math.floor(horl / 2)].join("/");
      if (q.cle !== c1) { q.cle = c1; if (q.c.width !== l || q.c.height !== t) { q.c.width = l; q.c.height = t; } const g = q.c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, l, t); g.setTransform(k, 0, 0, k, -x, -y); const av = E.g; E.g = g; peindre(g); E.g = av; }
      ctx.save(); if (alpha !== undefined) ctx.globalAlpha = alpha; ctx.drawImage(q.c, x / k, y / k, l / k, t / k); ctx.restore();
    }
    const vueFixe = () => cam.map(v => v.toFixed(3)).join("/");
    // Le coéquipier : il passe, le tireur peut sauter avant que le ballon arrive.
    const placeAmi = K => { const m = K.m, a = m.sig * 1.75, f = 0.75; return { x: m.x + m.dx * a + m.ux * f, z: m.z + m.dz * a + m.uz * f }; };
    function dAmi(K) {
      const q = placeAmi(K), lance = borne(1 - s.vol / REG.vol, 0, 1), P = s.vol > 0 && s.pret <= 0 ? melPose(POSE.pret, Object.assign({}, POSE.repos, { hip: 0.88, lean: 0.25, R: [-0.35, 1.4, 0.3], L: [-0.5, 1.4, 0.25] }), doux(lance * 4)) : POSE.repos; if (P.b && lance > 0.1) P.b = undefined; const peindre = () => { repere(E, q.x, q.z, 0, 0.3); joueur(E, { x: q.x, z: q.z, m: K.m, sig: K.sig, h: 0, P, tenue: AMI, sphere: (x, y, r) => sphere(x, y, r, tenue(0.3), estOr(s)) }); }; if (P !== POSE.repos) return peindre(); const a = E.P(q.x, 0, q.z), k = a[2]; calque("ami", vueFixe(), [a[0] - 0.75 * k, a[1] - 2.1 * k, 1.5 * k, 2.4 * k], peindre);
    }
    function dPasse(K) { if (s.vol <= 0 || s.pret > 0 || !tirDe(s).passe || s.dunk || s.dep > 0) return; const q = placeAmi(K), u = borne(1.1 - 1.1 * s.vol / REG.vol, 0, 1), a = E.P(q.x, 1.4, q.z), m = K.m, b = E.P(K.x + m.dx * m.sig * 0.3 + m.ux * 0.3, 1.25 + K.h, K.z + m.dz * m.sig * 0.3 + m.uz * 0.3); if (u <= 0.05) return; sphere(mel(a[0], b[0], u), mel(a[1], b[1], u) - 26 * u * (1 - u) * 4 * 0.5, mel(a[2], b[2], u) * REG.r * 1.1, tenue(u * 8), estOr(s)); }
    let K = null;
    function dJoueur() {
      const r = joueur(E, { x: K.x, z: K.z, m: K.m, sig: K.sig, h: K.h, P: K.P, sphere: (x, y, r) => { let X = x, Y1 = y, R1 = r; if (K.u < 1) { const c = etal(K), q = E.P(c[0], c[1], c[2]), k = K.u; X = mel(q[0], x, k); Y1 = mel(q[1], y, k) - 60 * k * (1 - k); R1 = mel(REG.r * q[2], r, k); } if (s.dunk || s.serie >= REG.feu) flamme(X, Y1, R1, Math.max(ardeur(), s.dunk ? 0.6 : 0)); sphere(X, Y1, R1, tenue(s.g ? -0.4 : 0.3), estOr(s)); } });
      if (r.b) tenuB = r.b; K.tete = r.tete; K.buste = r.buste; K.b = r.b;
    }

    /* ----- la visée : le chemin du ballon en pointillés, et la loupe, qui montre le panier vu d'en haut ----- */
    // La hauteur qui passe à cet instant, pour la touche qui bat tant qu'on apprend.
    const bonneHauteur = () => { const x = tirDe(s); if (s.def.length && !x.contre) return 2; if (!x.mur) return 1; const m = lieuTir(s), o = main(s, m, 0), t0 = s.t + (s.g ? Math.max(0, s.tA - s.g.t) : s.tA); for (const a of [1, 2, 0]) if (heurte(s, m, o, tir(s, m, o, 0, 0, t0, undefined, a).v) < 0) return a; return 2; };
    function dVisee(dt) {
      const g = s.g, x = tirDe(s), actif = g && g.lache === null; if (actif && g.dunk) { if (!g.offert) dEsquive(); return; } const vue = actif && (p.loupe > 8 || g.t < s.tA - p.loupe); loupeA += ((vue ? 1 : 0) - loupeA) * Math.min(1, dt * (actif ? 9 : 16)); if (!actif) return;
      const m = lieuTir(s), att = Math.max(0, s.tA - g.t), v = visee(s, att), s0 = { p, t: s.t, vent: 0 }, o = main(s, m, 0), ok = Math.abs(v.da) <= p.va && Math.abs(v.df) <= p.va * 1.15, J = v.J, [a, f] = [v.a, v.f], r = tir(s0, m, o, a, f, s.t + att, undefined, s.arc), choc1 = heurte(s, m, o, tir(s, m, o, 0, 0, s.t + att, undefined, s.arc).v), c = choc1 >= 0 ? "#FF6A5A" : ok ? "#5CF0A6" : "#FFB04A", A = p.ap < 0.6 ? 0.35 + 0.65 * loupeA : 1;
      if (x.roule) anneau(E, v.q[0], REG.hp, v.q[1], p.R + 0.02, "#FFE27A", 3, [6, 5]);
      ctx.save(); ctx.globalAlpha = A; const k = 22, T1 = choc1 >= 0 ? choc1 : r.T * p.ap; for (let i = 1; i <= k; i++) { const t = T1 * i / k, q = E.P(o.x + r.v[0] * t, o.y + r.v[1] * t - 0.5 * gDe(p) * t * t, o.z + r.v[2] * t), R1 = Math.max(1.5, 0.03 * q[2]), al = A * (1 - 0.5 * i / k); ctx.globalAlpha = al * 0.7; ctx.fillStyle = "#26076D"; ctx.beginPath(); ctx.arc(q[0], q[1] + 0.8, R1 + 1.2, 0, 6.3); ctx.fill(); ctx.fillStyle = c; ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(q[0], q[1], R1, 0, 6.3); ctx.fill(); if (i === k && choc1 >= 0) { ctx.globalAlpha = 1; ctx.lineCap = "round"; for (const [z, l] of [["#1B0550", 7], ["#FF6A5A", 4]]) { ctx.strokeStyle = z; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(q[0] - 7, q[1] - 7); ctx.lineTo(q[0] + 7, q[1] + 7); ctx.moveTo(q[0] + 7, q[1] - 7); ctx.lineTo(q[0] - 7, q[1] + 7); ctx.stroke(); } } } ctx.restore();
      if (!v.bleu && choc1 < 0) { ctx.save(); ctx.globalAlpha = A; anneau(E, v.q[0] + a * m.dx + f * m.ux, REG.hp, v.q[1] + a * m.dz + f * m.uz, 0.13, c, 3.2); ctx.restore(); }
      if (loupeA > 0.02) loupe(v, m, ok, c);
    }
    // La loupe : en haut la planche, au centre l'arceau, un point là où tombera le ballon. Le point suit le doigt.
    function loupe(v, m, ok, c) {
      const u = v.q, h = E.P(u[0], REG.hp, u[1]), R1 = 39, X = m.sig > 0 ? W - 46 : 46, Y1 = borne(h[1] - 84, 92, 170), g = ctx, k = 44, [a0, f0] = deviation(s), x = tirDe(s), pt = (a, f) => { let dx = a * k, dy = -f * k; const l = Math.hypot(dx, dy), M = R1 - 7; if (l > M) { dx *= M / l; dy *= M / l; } return [X + dx, Y1 + dy]; };
      g.save(); g.globalAlpha = loupeA; g.fillStyle = "rgba(20,5,60,.9)"; g.strokeStyle = C; g.lineWidth = 2.4; g.beginPath(); g.arc(X, Y1, R1, 0, 6.3); g.fill(); g.stroke(); g.save(); g.beginPath(); g.arc(X, Y1, R1 - 1.5, 0, 6.3); g.clip();
      g.save(); g.translate(X, Y1); g.rotate(m.phi); g.fillStyle = "rgba(255,251,242,.92)"; g.fillRect(-0.62 * k, -(p.R + 0.21) * k, 1.24 * k, 4); g.restore();                                           // la planche, tournée comme elle l'est devant le tireur
      if (!v.J) { g.fillStyle = "rgba(76,240,154,.3)"; g.beginPath(); g.arc(X, Y1, p.va * k, 0, 6.3); g.fill(); } g.strokeStyle = "#FF8A3A"; g.lineWidth = 3.4; g.beginPath(); g.arc(X, Y1, p.R * k, 0, 6.3); g.stroke();
      if (v.J) { const q = pt(v.J.a, v.J.f); for (const [r, z] of [[9, "#2F7FD0"], [6, C], [3, "#2F7FD0"]]) { g.fillStyle = z; g.beginPath(); g.arc(q[0], q[1], r, 0, 6.3); g.fill(); } }
      g.restore(); const q = pt(a0, f0), tr = (A, B1, z, l) => { for (const [w, e] of [["#1B0550", l + 3], [z, l]]) { const an = Math.atan2(B1[1] - A[1], B1[0] - A[0]); g.strokeStyle = w; g.lineWidth = e; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(...A); g.lineTo(...B1); g.moveTo(B1[0] - 6 * Math.cos(an - 0.7), B1[1] - 6 * Math.sin(an - 0.7)); g.lineTo(...B1); g.lineTo(B1[0] - 6 * Math.cos(an + 0.7), B1[1] - 6 * Math.sin(an + 0.7)); g.stroke(); } };
      // Le vent et l'élan : une flèche part du point et montre où il finira.
      const bout = pt(v.a + v.pousse, f0); if (Math.hypot(bout[0] - q[0], bout[1] - q[1]) > 4) tr(q, bout, x.w ? "#CFEBFF" : "#FFD23E", 2.6);
      const z = Math.hypot(bout[0] - q[0], bout[1] - q[1]) > 4 ? bout : q; g.fillStyle = "#1B0550"; g.beginPath(); g.arc(z[0], z[1], 7.5, 0, 6.3); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(z[0], z[1], 5.4, 0, 6.3); g.fill(); if (ok) { g.strokeStyle = "#1B0550"; g.lineWidth = 1.9; g.beginPath(); g.moveTo(z[0] - 2.6, z[1]); g.lineTo(z[0] - 0.6, z[1] + 2.1); g.lineTo(z[0] + 3, z[1] - 2.3); g.stroke(); }
      // Dans quel sens glisser, tant que l'aide est entière.
      if (p.loupe > 8 && !ok) { const vif = calme ? 0 : 2 * Math.sin(horl * 9), fl = (sx, sy) => { const e = R1 - 7 + vif, A = [X + sx * e, Y1 + sy * e]; g.lineCap = g.lineJoin = "round"; for (const [w, l] of [["#1B0550", 7.5], ["#FFB04A", 4]]) { g.strokeStyle = w; g.lineWidth = l; g.beginPath(); g.moveTo(A[0] - 6 * sx + 7 * sy, A[1] - 6 * sy + 7 * sx); g.lineTo(A[0], A[1]); g.lineTo(A[0] - 6 * sx - 7 * sy, A[1] - 6 * sy - 7 * sx); g.stroke(); } }; if (Math.abs(v.da) > p.va) fl(-Math.sign(v.da), 0); if (Math.abs(v.df) > p.va * 1.15) fl(0, Math.sign(v.df)); }
      g.restore();
    }
    // La contre-attaque : des chevrons montrent le côté libre.
    function dEsquive() { const x = tirDe(s), u = posP(p, s.t), h = E.P(u[0], REG.hp, u[1]), a = REG.gain * mort(s.lx) * x.cote, ok = a >= REG.esquive, X = h[0] + x.cote * 46, Y1 = h[1] + 70, d = calme ? 0 : 5 * Math.sin(horl * 8); ctx.lineCap = ctx.lineJoin = "round"; for (const [z, l] of [["#1B0550", 11], [ok ? "#5CF0A6" : "#FFD23E", 6]]) { ctx.strokeStyle = z; ctx.lineWidth = l; ctx.beginPath(); for (const e of [0, 13]) { const Z = X + x.cote * (e + d); ctx.moveTo(Z - x.cote * 7, Y1 - 11); ctx.lineTo(Z + x.cote * 4, Y1); ctx.lineTo(Z - x.cote * 7, Y1 + 11); } ctx.stroke(); } }
    function dJauge() {
      const g = s.g; if (g) arc(ctx, borne(tenuB[0], 58, W - 58), tenuB[1], 46, { tA: s.tA, v: g.lache === null ? g.t - s.tA : g.lache, c: 0, gv: p.gv, go: p.go, a: Math.min(1, g.t * 9) });
      else if (fige && fige.t < 0.6) arc(ctx, fige.x, fige.y, 46, { tA: fige.tA, v: fige.v, c: 0, gv: p.gv, go: p.go, fige: fige.z, onde: calme ? 0 : fige.t * 2, a: borne((0.6 - fige.t) * 5, 0, 1) });
    }
    /* ----- les touches de hauteur : les boutons ronds de la salle, chacun porte le chemin du ballon ; appuyer dessus fait déjà sauter ----- */
    function dTouches() {
      if (!p.arcs || clos) return; const x = tirDe(s), special = !s.dunk && !x.contre && s.dep <= 0 && (x.mur || s.def.length), bonne = special ? bonneHauteur() : 1, montre = special && (p.conseil || !s.passes || !s.passes[x.mur || "c"]), eteint = s.dunk || x.contre;
      TX.forEach((X, i) => { const on = s.g ? s.arc === i : false; const etat = eteint ? "eteint" : montre && i === bonne && !s.g ? "conseille" : "pret"; calque("touche" + i, etat + on, [X - 42, TY - 44, 84, 86], g => PharmacoSocle.pave.bouton(g, X, TY, TR, { mot: HAUT[i], picto: chemin(i), couleur: TEINTE[i], etat }, on), s.g && !on ? 0.5 : 1); });
    }
    /* ----- près du joueur : le multiplicateur, la série ; une aide d'un mot jusqu'au premier panier ----- */
    function autour() {
      if (!K.buste || clos) return; const g = ctx, b = E.P(K.m.x, 1.32, K.m.z), x = borne(b[0] - K.sig * 66, 34, W - 34), y = b[1], chaud = s.serie >= REG.feu, k = 1 + 0.4 * gonfleM, X1 = tirDe(s);
      if (chaud) flamme(x, y + 2, 13, ardeur()); petit("x" + String(s.mult).replace(".", ","), x, y, 23, s.mult >= 4 ? "#FFD860" : s.mult > 1 ? "#FFB84A" : "rgba(255,251,242,.85)", k);
      const y2 = y + 22; if (s.dunk) petit("DUNK", x, y2 + 2, 14, "#FFD860", calme ? 1 : 1 + 0.08 * Math.sin(horl * 8)); else for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(27,5,80,.9)"; g.beginPath(); g.arc(x - 20 + i * 10, y2, 4.6, 0, 6.3); g.fill(); g.fillStyle = i < s.rang ? "#FFB347" : "rgba(255,251,242,.35)"; g.beginPath(); g.arc(x - 20 + i * 10, y2, 3, 0, 6.3); g.fill(); }
      const G1 = s.g; if (n === 0 && s.st.paniers < 2 && G1 && G1.lache === null) { const e = G1.t - s.tA, mot = e < -p.gv ? "Tenez…" : e <= p.gv ? "Levez !" : ""; if (mot) petit(mot, borne(tenuB[0], 60, W - 60), Math.max(76, tenuB[1] - 84), 21, mot === "Levez !" ? "#7DF5B5" : C); }
      if (s.sonne || G1 || s.dep > 0 || s.dunk) return; const V1 = s.passes || {}, sens = n === 1 ? X1.D > 4.3 && !V1.loin ? 1 : X1.D < 3.3 && !V1.pres ? -1 : 0 : 0; if (n === 1 ? !sens : s.st.paniers || s.eCour) return; const X = b[0] + K.sig * 104, Y1 = p.arcs ? 505 : 480; petit(sens < 0 ? "Vers le bas" : p.aide, X, Y1 - (sens > 0 ? 66 : 40), 17, Y); if (n < 2) { const t = calme ? 0.55 : horl % 1.6 / 1.6, a = t < 0.65, d = -26 * sens * doux((t - 0.25) / 0.35); if (a) { g.strokeStyle = "rgba(255,251,242," + (1 - t / 0.65) + ")"; g.lineWidth = 3; g.beginPath(); g.arc(X, Y1 + d, 14 + 30 * t, 0, 6.3); g.stroke(); } g.fillStyle = C; g.strokeStyle = "#5B28AA"; g.lineWidth = 4; g.beginPath(); g.arc(X, Y1 + d, a ? 12 : 16, 0, 6.3); g.fill(); g.stroke(); }
    }
    /* ----- en haut : la marque, le chrono, les étapes ; à la corde, la barre que l'on tire ----- */
    function tableau() {
      const g = ctx, sec = Math.max(0, s.reste), fin = sec <= 5 && s.parti && !s.sonne, b = but(s), ok = s.pts >= b, capsule = (x, w) => { g.fillStyle = "rgba(20,6,60,.84)"; g.beginPath(); g.roundRect(x, 8, w, 34, 17); g.fill(); g.strokeStyle = "rgba(255,251,242,.22)"; g.lineWidth = 1.4; g.stroke(); };
      capsule(258, 90); if (fin) { g.fillStyle = "rgba(255,80,70," + (0.25 + (calme ? 0 : 0.2 * bat)) + ")"; g.fill(); } texte(g, s.sonne ? "Fini" : sec < 10 ? sec.toFixed(1).replace(".", ",") + " s" : Math.ceil(sec) + " s", 303, 26, s.sonne ? 17 : 20, fin || s.sonne ? "#FF9A8A" : C);
      // Le score est dans le bandeau de la salle : ici, le chemin vers l'objectif ; en match, les deux camps et l'écart, dans la même unité que le score.
      const barre = (x, y, l, u, c) => { g.fillStyle = "rgba(255,251,242,.22)"; g.beginPath(); g.roundRect(x, y, l, 7, 3.5); g.fill(); if (u > 0) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, Math.max(7, l * Math.min(1, u)), 7, 3.5); g.fill(); } };
      if (p.rival) { const e = valeur(p, s.pts) - valeur(p, s.adv); capsule(12, 152); g.font = "800 10px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; texte(g, "Vous", 24, 19, 10, C, "left"); texte(g, p.rival.replace("Gélule ", "N° "), 24, 32, 10, affAdv > 0 ? "#FF9A7A" : "rgba(255,251,242,.8)", "left"); barre(54, 15.5, 50, s.pts / b, s.pts > s.adv ? "#7BE0B0" : Y); barre(54, 28.5, 50, s.adv / b, "#FF7A5A"); texte(g, (e > 0 ? "+" : e < 0 ? "-" : "") + milliers(Math.abs(e)), 158, 26, 14, e > 0 ? "#7BE0B0" : e < 0 ? "#FF9A7A" : C, "right"); }
      else { capsule(12, 116); texte(g, ok ? "Objectif atteint" : "Objectif", 70, 18.5, 11, ok ? "#7BE0B0" : C); barre(24, 28, 92, s.pts / b, ok ? "#7BE0B0" : Y); }
      // Les tirs du parcours, groupés par étape : ce qui est fait, ce qui reste.
      const E1 = p.E.length, x0 = p.rival ? 169 : 134, w = (p.rival ? 84 : 118) / E1; p.E.forEach((e, i) => { const X = x0 + i * w, f = s.i > 0 ? borne((s.i - p.tirs.findIndex(t => t.e === i)) / e[2], 0, 1) : 0; g.fillStyle = "rgba(20,6,60,.8)"; g.beginPath(); g.roundRect(X, 21, w - 2, 8, 4); g.fill(); g.fillStyle = i === s.eCour ? "#FFFBF2" : "rgba(255,251,242,.35)"; g.beginPath(); g.roundRect(X + 1.4, 22.4, w - 4.8, 5.2, 2.6); g.fill(); if (f > 0) { g.fillStyle = "#FFB347"; g.beginPath(); g.roundRect(X + 1.4, 22.4, Math.max(3, (w - 4.8) * f), 5.2, 2.6); g.fill(); } });
      if (p.corde) { const d = borne((s.pts - s.adv) / p.corde, -1, 1), x = 180 + 130 * d; g.lineCap = "round"; g.strokeStyle = "rgba(20,6,60,.86)"; g.lineWidth = 15; g.beginPath(); g.moveTo(42, 58); g.lineTo(318, 58); g.stroke(); const c1 = EQUIPES[4][0]; g.lineWidth = 6; g.strokeStyle = TENUE.blouse; g.beginPath(); g.moveTo(44, 58); g.lineTo(x, 58); g.stroke(); g.strokeStyle = c1; g.beginPath(); g.moveTo(x, 58); g.lineTo(316, 58); g.stroke(); g.fillStyle = C; g.fillRect(179, 50, 2, 16); g.fillStyle = Y; g.strokeStyle = N; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, 48); g.lineTo(x + 9, 58); g.lineTo(x, 68); g.lineTo(x - 9, 58); g.closePath(); g.fill(); g.stroke(); }
    }

    /* ----- étincelles, mots, sons ----- */
    const gerbe = (x, y, k, v, tons) => { if (calme) return; for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * 0.35, t: 0, d: 0.7 + Math.random() * 0.5, r: Math.random() * 6, w: (Math.random() - 0.5) * 12, c: (tons || FETE)[i % (tons || FETE).length], f: i % 3 }); } if (parts.length > 140) parts.splice(0, parts.length - 140); };
    const bulle = (x, y, t, c, px) => { bulles.push({ x: borne(x, 70, W - 80), y, t: 0, m: t, c: c || Y, px: px || 16 }); if (bulles.length > 5) bulles.shift(); };
    const illuminer = (c, a) => { pan = 1; panC = c; if (!calme && horl - dernierEclat > 0.4) { dernierEclat = horl; eclat = a; eclatC = c; } };      // jamais plus de trois éclats par seconde
    const ecran = b => E.P(b.x, b.y, b.z), pres = () => [borne(K && K.tete ? K.tete[0] + K.sig * 30 : 150, 80, W - 80), K && K.tete ? K.tete[1] - 34 : 300];
    // Ce que l'étape demande, d'un ou deux mots, au moment où l'on y arrive.
    const annonce = x => x.contre ? "Contre-attaque !" : x.course ? "En course" : x.passe ? "Reprise" : x.contreur ? "Contreur" : x.mur === "pile" ? "Par-dessus" : x.mur === "gaine" ? "Par-dessous" : x.mur === "charge" ? "Monte-charge" : x.w ? "Vent" : x.planche ? "Planche x2" : x.roule ? "Il roule" : x.D >= REG.trois ? "De très loin" : x.D > 5 ? "De loin" : x.D < 3 ? "De près" : "";
    const JOUE = {
      flechit: () => { vib("tic"); if (depart) { depart[0] = depart[4]; depart[1] = depart[5]; } }, garde: () => { const q = pres(); bulle(q[0], q[1], "Trop tard", "#FF9A7A", 19); }, feinte: e => { feinteT = 0.34; if (s.def.length) { const q = pres(); bulle(q[0], q[1], e.oui ? "Feinte !" : "Il se méfie", e.oui ? "#7BE0B0" : O, 17); } }, saute: () => vib("tic"),
      lance: e => { vib("tic"); const v = s.suite.e; fige = { t: 0, x: borne(tenuB[0], 58, W - 58), y: tenuB[1], tA: s.suite.tA, v, z: Math.abs(v) <= p.gv ? 0 : Math.abs(v) <= p.go ? 1 : 2 }; if (e.b.pile && !e.b.bloc) bulle(fige.x, Math.max(84, fige.y - 78), "Pile !", "#7DF5B5", 19); if (e.b.reprise) { const q = pres(); bulle(q[0], q[1] + 30, "Reprise !", "#8FC7E8", 16); } },
      planche: e => { if (e.v > 2) vib("tic"); const q = ecran(e.b); gerbe(q[0], q[1], 4, 60, [C]); }, arceau: e => { if (e.v > 1) vib("tic"); if (e.v > 1.6) tremble = Math.min(1, e.v / 5); },
      contre: e => { const q = ecran(e.b); vib("rate"); gerbe(q[0], q[1], 8, 110, e.ob ? ["#D8A462", C] : [C, O]); }, claque: e => { const q = ecran(e.b); bulle(q[0], q[1] - 24, "Claquette", "#7BE0B0", 16); vib("coup"); gerbe(q[0], q[1], 10, 110, ["#7BE0B0", C]); }, pousse: e => { const q = ecran(e.b); bulle(q[0], q[1] - 20, "Coup de balai", C, 13); },
      panier: e => { const q = ecran(e.b), c = e.b.or || e.b.dunk || e.b.fin1 ? "#FFD860" : e.direct ? "#7BE0B0" : e.planche ? "#8FC7FF" : Y, S = e.b.x_; bulle(q[0], q[1] - 50, "+" + milliers(e.g), c, 30); if (e.mot) bulle(q[0], q[1] - 24, e.mot, C, 16); gerbe(q[0], q[1] + 12, 12 + (e.direct ? 12 : 0) + (e.b.or || e.b.dunk ? 16 : 0) + Math.min(12, s.serie * 2), 170 + 12 * Math.min(8, s.serie)); illuminer(c, e.direct || e.b.or ? 0.9 : 0.55); vib(e.direct || e.b.or ? "bravo" : "ok"); son("serie", s.serie - 1); if (e.monte) gonfleM = 1; if (e.b.dunk) { tremble = 1; vib("boum"); } claquement = 1; if (!e.b.offert) { s.passes = s.passes || {}; s.passes[S.mur || (S.contreur ? "c" : S.D > 4.3 ? "loin" : S.D < 3.3 ? "pres" : "-")] = 1; } },
      dunk: () => { const q = pres(); bulle(q[0], q[1], "Dunk offert !", "#FFD860", 18); }, arrive: () => {}, recu: () => vib("tic"),
      but: () => { bulle(140, 66, "Objectif !", "#7BE0B0", 19); vib("bravo"); }, rate: e => { const u = posP(p, s.t), a = E.P(u[0], REG.hp, u[1]); if (e.mot) bulle(a[0], a[1] - 34, e.mot, e.contre ? "#FF7A5A" : "#FFC0A8", 20); if (!e.contre) vib("rate"); },
      adverse: e => { affAdv = 1.2; bulle(118, 66, "+" + milliers(e.g), "#FF9A7A", 15); }, buzzer: () => { vib("boum"); pan = 1; panC = "#FF3B2E"; }, marque: () => { de = cam.slice(); const t = annonce(suivant(s)); if (t) bulle(180, 104, t, C, 20); },
    };

    /* ----- la fiche de la démonstration : les cartes de règles, deux par deux (la salle les montre elle-même) ----- */
    function dFiche() {
      const g = ctx, L = regles(n); g.fillStyle = "rgba(12,3,48,.8)"; g.fillRect(-20, -20, W + 40, H + 40); L.forEach((c, i) => { const x = L.length > 1 ? 14 + (i % 2) * 170 : 99, y = 96 + Math.floor(i / 2) * 196; g.save(); g.beginPath(); g.roundRect(x, y, 162, 121, 10); g.clip(); g.translate(x + 1, y); c.dessin(g, 160, 120, horl); g.restore(); texte(g, c.titre, x + 81, y + 136, 13, Y); });
      g.fillStyle = Y; g.beginPath(); g.roundRect(90, 500, 180, 44, 22); g.fill(); texte(g, ficheT < 0.6 ? "…" : "Jouer", 180, 523, 18, N);
    }

    /* ----- les commandes : un doigt (ou la souris) posé, glissé dans les deux sens, levé ----- */
    let depart = null, hist = [], clavier = false, claquement = 0; const tc = {};
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const passerFiche = () => { if (fiche && ficheT > 0.6) { fiche = false; vib("ok"); } };
    // Entre deux images, le doigt n'attend pas : l'instant du geste est rapporté à la dernière image vue, moins le retard habituel d'un écran tactile. Le reste, le cœur le mesure sur les derniers lâchers.
    const retard = () => borne(0.03 - (image ? (performance.now() - image) / 1000 : 0), -0.12, 0.05);
    const reprendre = (x, y, rayon) => { let best = null, bd = rayon; for (const b of s.balles) if (claquable(b)) { const q = ecran(b), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = b; } } if (!best) return false; claquer(s, best, borne((bd - 12) / 44, 0, 1)); return true; };
    const arcSous = (x, y) => { return !p.arcs || y < TY - TR - 6 ? 1 : x < 121 ? 0 : x < 239 ? 1 : 2; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (fiche) return passerFiche(); if (clos || depart || s.g) return; clavier = false; const q = pos(e); if (reprendre(q[0], q[1], 52)) { s.parti = true; return; } depart = [q[0], q[1], performance.now(), e.pointerId, q[0], q[1]]; hist = [[depart[2], q[0], q[1]]]; presser(s, arcSous(q[0], q[1])); };
    const glisse = e => { if (!depart || e.pointerId !== depart[3]) return; e.preventDefault(); const q = pos(e); depart[4] = q[0]; depart[5] = q[1]; hist.push([performance.now(), q[0], q[1]]); if (hist.length > 40) hist.shift(); if (s.g && s.g.lache === null) viser(s, q[0] - depart[0], depart[1] - q[1]); };
    // Le doigt qui se lève glisse toujours un peu : on retient la visée d'il y a un vingtième de seconde.
    const lacher = e => { if (!depart || e.pointerId !== depart[3]) return; const t = performance.now(); let q = hist[0]; for (let i = hist.length - 1; i >= 0; i--) { q = hist[i]; if (t - q[0] > 45) break; } if (!clos) { if (s.g && s.g.lache === null) viser(s, q[1] - depart[0], depart[1] - q[2]); lever(s, retard()); } depart = null; };
    const annule = e => { if (depart && e.pointerId === depart[3]) { depart = null; abandonner(s); } };
    const FL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, ARCS = { " ": 1, Enter: 1, j: 0, k: 1, l: 2 }; let touche = "";
    const pousser = (k, v) => { const f = FL[k], d = (z, q) => q ? borne((Math.abs(z) < REG.mort ? q * REG.mort : z) + q * v, -90, 90) : z; viser(s, d(s.lx, f[0]), d(s.ly, f[1])); };
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, tire = ARCS[k] !== undefined; if (!tire && !FL[k] && k !== "f" && k !== "r") return; e.preventDefault(); if (fiche) { if (!e.repeat) passerFiche(); return; } if (clos) return; if (FL[k]) { clavier = true; if (!tc[k]) { tc[k] = 0.0001; pousser(k, 5); } return; } if (e.repeat) return; if (tire) { clavier = true; if (!depart && !touche) { touche = k; presser(s, ARCS[k]); } } else if (k === "f") { if (!s.g) feinter(s); } else claquerTouche(s); };
    const leve = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === touche) { touche = ""; if (!clos && !fiche && !depart) lever(s, retard()); } delete tc[k]; }, lache = () => { for (const k in tc) delete tc[k]; touche = ""; depart = null; abandonner(s); }, non = e => e.preventDefault();
    const ECOUTES = [[cv, "pointerdown", appui], [cv, "pointermove", glisse], [cv, "pointerup", lacher], [cv, "pointercancel", annule], [cv, "contextmenu", non], [window, "keydown", enfonce], [window, "keyup", leve], [window, "blur", lache]]; for (const [o, t, f] of ECOUTES) o.addEventListener(t, f);
    const retirer = () => { for (const [o, t, f] of ECOUTES) o.removeEventListener(t, f); };
    function auClavier(dt) { if (clavier) for (const k in tc) { tc[k] += dt; if (tc[k] > 0.12) pousser(k, (tc[k] < 0.45 ? 55 : 95) * dt); } }

    /* ----- une image ----- */
    function dessiner(dt) {
      const m = lieuTir(s), u = posP(p, s.t), x = tirDe(s); if (s.dep > 0 && !allege) { const k = doux(1 - s.dep / REG.dep); cam = [mel(de[0], m.phi, k), mel(de[1], m.D, k), mel(de[2], m.sig, k)]; } else cam = [m.phi, m.D, m.sig]; E.g = ctx; E.regler(...cam); K = corps();
      const smash = s.g && s.g.dunk && s.g.t > s.tA - 0.5 || s.suite && s.suite.dunk && s.suite.t < 0.6, Z = calme ? 1 : smash ? 1.16 : s.sonne && !clos ? 1.09 : 1; zoom += (Z - zoom) * Math.min(1, dt * 4); const c = E.P(u[0], REG.hp, u[1]); ctx.save(); if (zoom > 1.001) { ctx.translate(c[0], c[1]); ctx.scale(zoom, zoom); ctx.translate(-c[0], -c[1]); }
      decor(); if (LI.anime && !allege) LI.anime(E, horl, ctx, s, calme);
      if (eclat > 0.02) { E.disqueLum(u[0], u[1] + 0.6, 2.6, eclatC, 0.4 * eclat); E.halo(u[0], REG.hp, u[1], 2.4, eclatC, 0.5 * eclat); }
      const om = LI.om; E.ombre(u[0] + om[0] * 3, u[1] + om[1] * 3, p.R * 1.2, p.R * 1.1, om[2] * 0.6); if (s.dep <= 0) for (const d of s.def) { const [X, Zz] = placeDef(d); E.ombre(X + om[0] * d.y, Zz + om[1] * d.y, 0.5, 0.34, om[2] * (1 - d.y * 0.5)); } for (const b of s.balles) { const h = Math.max(0, b.y - REG.r); E.ombre(b.x + om[0] * h, b.z + om[1] * h, REG.r * (1.15 + 0.3 * h), REG.r * (1.05 + 0.3 * h), om[2] * 1.5 * borne(1.05 - h / 5.5, 0.16, 1) * (b.fin ? borne((2.2 - b.fin) * 2, 0, 1) : 1)); }
      repere(E, K.x, K.z, K.h, 0.3 + om[2] * 0.6); if (LI.objets) LI.objets(E, horl, ctx, s, calme);
      // Du plus loin au plus près : pied, planche, moitié arrière du cercle, ballons, moitié avant, obstacle, contreur, coéquipier, chariot, tireur.
      const zp = u[1] - p.R - 0.15, zc = E.prof(u[0], u[1]), LISTE = [[zc + 2.4, () => pied(E, Object.assign({}, p, { rail: p.rk > 0.02 ? p.rail : null }), LI, u, horl, calme)], [zc + p.R + 0.16, () => planche(u)], [zc + p.R * 0.5, () => { dArceau(false, u); dFilet(false, u); }], [zc - p.R * 0.5, () => { dFilet(true, u); dArceau(true, u); }], [E.prof(K.x, K.z), dJoueur], [E.prof(...(q => [q[0], q[2]])(etal(K))), () => dChariot(K)]];
      if (s.dep <= 0) { for (const d of s.def) LISTE.push([E.prof(...placeDef(d)), () => dDef(d)]); const ob = obstacle(s); if (ob) LISTE.push([E.prof(ob.x, ob.z), () => dObstacle(E, ob)]); if (x.passe && !clos) { const q = placeAmi(K); LISTE.push([E.prof(q.x, q.z), () => dAmi(K)]); } }
      for (const b of s.balles) { let z = E.prof(b.x, b.z); if (b.z < zp && Math.abs(b.x - u[0]) < 1.2) z = Math.max(z, zc + p.R + 0.2); else if (b.z >= zp) { z = Math.min(z, zc + p.R + 0.1); const ro = Math.hypot(b.x - u[0], b.z - u[1]); if (ro < p.R && b.y < REG.hp + 0.14 && b.y > 2.5) z = zc; } LISTE.push([z, () => dBalle(b)]); }
      LISTE.sort((a, b) => b[0] - a[0]); for (const q of LISTE) q[1](); dPasse(K);
      for (const q of traine) { ctx.globalAlpha = 0.5 * (1 - q.t / 0.4); ctx.fillStyle = q.t < 0.14 ? "#FFE08A" : q.t < 0.26 ? "#FF9A3A" : "#D8402B"; ctx.beginPath(); ctx.arc(q.x, q.y - q.t * 24, q.r * (1 - q.t / 0.5), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      if (LI.devant && !allege) LI.devant(E, horl, ctx, s, calme);
      enseigne(u); dVisee(dt); if (!clos) dJauge();
      for (const q of parts) { ctx.save(); ctx.globalAlpha = borne((q.d - q.t) * 3, 0, 1); ctx.translate(q.x, q.y); ctx.rotate(q.r + q.w * q.t); ctx.fillStyle = q.c; if (q.f === 0) { ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.3); ctx.fill(); } else if (q.f === 1) { ctx.beginPath(); ctx.roundRect(-5, -2, 5, 4, [2, 0, 0, 2]); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 5, 4, [0, 2, 2, 0]); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -5, 5, 0); ctx.quadraticCurveTo(0, 4, -5, 0); ctx.fill(); } ctx.restore(); }
      ctx.restore(); autour(); dTouches(); tableau();
      for (const b of bulles) { const v = b.t / 1.25; ctx.globalAlpha = v > 0.7 ? (1 - v) / 0.3 : Math.min(1, b.t * 12); petit(b.m, b.x, Math.max(p.corde ? 82 : 62, b.y - (calme ? 0 : 26 * v)), b.px, b.c, calme ? 1 : 1 + 0.35 * Math.max(0, 1 - b.t * 7)); } ctx.globalAlpha = 1;
      if (clos) { const v = calme ? 1 : doux(tFin / 0.3), t = s.reussi ? p.corde ? "Corde gagnée !" : p.rival ? "Victoire !" : "Lot libéré !" : p.rival ? p.rival + " gagne" : s.reste <= 0 ? "Temps écoulé" : "Objectif manqué"; ctx.globalAlpha = v; ctx.fillStyle = "rgba(18,3,58,.93)"; ctx.beginPath(); ctx.roundRect(46, 88, 268, 58, 22); ctx.fill(); ctx.strokeStyle = s.reussi ? "#7BE0B0" : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, t, 180, 118, 24, s.reussi ? "#7BE0B0" : O); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }
    // Le bilan : ce qui a rapporté, puis la seule chose à reprendre, le mot qui est revenu le plus souvent.
    function finir() {
      bonus(s).forEach((v, i) => { if (v) bulle(180, 250 + 34 * i, ["Temps", "Précision"][i] + " +" + milliers(v), "#FFD860", 22); });
      clos = true; depart = null; mem.retards = s.retards; vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = []; if (p.rival) d.push(milliers(valeur(p, s.pts)) + " à " + milliers(valeur(p, s.adv))); d.push(pl(st.paniers, "panier", "paniers") + " sur " + pl(s.lances, "tir", "tirs")); if (st.directs) d.push(st.directs + " sans toucher"); if (s.dunks) d.push(pl(s.dunks, "dunk", "dunks")); if (st.planches) d.push(st.planches + " par la planche"); if (s.reprises) d.push(pl(s.reprises, "reprise", "reprises")); if (st.claquettes) d.push(pl(st.claquettes, "claquette", "claquettes")); if (st.serie > 2) d.push("série de " + st.serie);
      const M = {}; for (const [k, mot] of s.verdicts) if (k) { const q = mot.replace(/^(Un peu|Trop) /, "trop ").toLowerCase(); M[q] = (M[q] || 0) + 1; } const pire = Object.entries(M).sort((a, b) => b[1] - a[1])[0]; if (pire) d.push("à reprendre : " + pire[0] + " (" + pire[1] + ")"); else if (s.lances) d.push("aucune faute : gagnez du temps");
      minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: d.join(", "), stats: Object.assign({}, st) }); }, 1700);
    }
    // Temps réel, et non le pas borné à 50 ms de la boucle commune : sous 20 images par seconde, la partie ralentirait. Le cœur avance toujours par pas de 1/240 s.
    // Sous 28 images par seconde plus d'une seconde, la toile perd un cran de finesse, quatre au plus ; ensuite seulement le décor s'allège : ni pluie ni nuages, changement de marque sans travelling.
    let finesse = 1, largeur = cv.width, pose = cv.width;
    const arret = boucle(pasBorne => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : pasBorne, dt = d > 0.5 ? pasBorne : d; avant = ici; image = ici; lents = d > 0.036 ? lents + dt : Math.max(0, lents - dt); if (lents > 1 && !allege) { lents = 0; if (finesse > 0.46 && largeur * finesse > cv.clientWidth * 1.15) finesse *= 0.82; else allege = stop.allege = true; }
      if (cv.width !== pose) largeur = cv.width;   // l'écran a tourné : la salle a refait la toile
      if (cv.width !== Math.round(largeur * finesse)) { const h = cv.height / cv.width; cv.width = Math.round(largeur * finesse); cv.height = Math.round(cv.width * h); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } pose = cv.width;
      horl += dt; if (fiche) ficheT += dt; else {
        const lent = s.sonne && enJeu(s) && !clos ? 0.62 : 1;                  // le dernier ballon en l'air : le temps se retient
        if (!clos) {
          auClavier(dt); if (!depart && s.g && s.g.lache === null && !clavier) abandonner(s); const av = Math.ceil(s.reste); pas(s, dt * lent); if (s.parti && !s.sonne && s.reste < 5 && Math.ceil(s.reste) < av) { son("coeur"); bat = 1; }
          for (const e of s.evts) { if (JOUE[e.k]) JOUE[e.k](e); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.k === "panier" ? (e.b.dunk ? "smash" : e.b.or || e.b.fin1 ? "parOr" : e.direct ? "net" : e.planche ? "parPlanche" : "panier") : e.k === "feinte" && !e.oui ? "mefie" : e.k, { combo: s.serie, force: /^(arceau|planche|sol)$/.test(e.k) ? (e.v || 3) / 6 : 0.6 }); } s.evts.length = 0; if (window.PharmacoArcadeSon) PharmacoArcadeSon.etat({ chrono: s.fini ? 99 : s.reste });
          const v = score(s), e = Math.round(enVue(s)); if (v !== direct || e !== vue) { direct = v; vue = e; if (opt.onScore) try { opt.onScore(v, e); } catch (e) {} } if (s.fini) finir();
        }
        else { tFin += dt; for (const b of s.balles) { b.fin = (b.fin || 0) + dt; volBalle(s, b, s.t, Math.min(dt, 0.02)); } for (let i = s.balles.length - 1; i >= 0; i--) if (s.balles[i].fin > 2.2) s.balles.splice(i, 1); s.evts.length = 0; }
        for (const b of s.balles) { tourner(b, dt * lent); if (b.feu && !b.fin && !calme && !allege) { const q = ecran(b); traine.push({ x: q[0] + (Math.random() - 0.5) * 5, y: q[1], r: REG.r * q[2] * 0.8, t: 0 }); } } filet(dt * lent);
        // Le filet claque : au panier, les mailles du bas remontent d'un coup.
        if (claquement) { claquement = 0; for (let i = NC * 3; i < NC * NR; i++) NF.b[i] -= 0.013 * Math.floor(i / NC) / NR; }
      }
      for (const q of traine) q.t += dt; while (traine.length && traine[0].t > 0.4) traine.shift(); if (fige) fige.t += dt; feinteT = Math.max(0, feinteT - dt); gonfleM = Math.max(0, gonfleM - 3 * dt); bat = Math.max(0, bat - 2.4 * dt);
      pan = Math.max(0, pan - dt * 1.3); eclat = Math.max(0, eclat - dt * 1.9); tremble = Math.max(0, tremble - dt * 3); affAdv -= dt; for (const q of parts) { q.t += dt; q.vy += 330 * dt; q.vx *= 1 - 1.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].d) parts.splice(i, 1); for (const b of bulles) b.t += dt; for (let i = bulles.length - 1; i >= 0; i--) if (bulles[i].t > 1.25) bulles.splice(i, 1);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.vue = E; stop.allege = allege; stop.tenir = () => { clavier = true; };        // pour le banc d'essai seulement
    return stop;
  }
  /* ================= Les règles illustrées ================= */
  // Cartes de 160 x 120, s secondes en boucle : le vrai lieu, le vrai panier, le vrai ballon ; un geste, son effet. À s = 1,2 l'image se comprend seule.
  const FONDS = new Map(), TRICOT = tricot(0.29);
  // Le décor d'une carte, peint une fois à trois points par pixel puis gardé.
  function toile(lieu, phi, D, ech, dx, dy) {
    const cle = [lieu, phi, D, ech, dx, dy].map(v => typeof v === "number" ? v.toFixed(3) : v).join("/"); let q = FONDS.get(cle); if (q) return q; if (FONDS.size > 11) FONDS.delete(FONDS.keys().next().value);
    q = document.createElement("canvas"); q.width = 480; q.height = 360; const g = q.getContext("2d"), E = espace(g); g.setTransform(3 * ech, 0, 0, 3 * ech, 3 * dx, 3 * dy); E.regler(phi, D); LIEUX[lieu].peindre(E); FONDS.set(cle, q); return q;
  }
  // Une scène : X, Y, la place du cercle au repos sur la carte ; k, l'échelle ; u, le déplacement du panier ; souffle, le filet qu'un ballon gonfle.
  function scene(ctx, o) {
    const LI = LIEUX[o.lieu], phi = o.phi || 0, D = o.D || 3.9, ech = o.k || 0.5, E = espace(ctx); E.regler(phi, D); const c = E.P(0, REG.hp, 0), dx = o.X - c[0] * ech, dy = o.Y - c[1] * ech, u = o.u || [0, 0], R = o.R || 0.29;
    const dans = f => { ctx.save(); ctx.translate(dx, dy); ctx.scale(ech, ech); f(); ctx.restore(); }, b = E.P(u[0], REG.hp, u[1]), v = borne(o.souffle || 0, 0, 1);
    ctx.fillStyle = "#2A1660"; ctx.fillRect(0, 0, 160, 120); ctx.drawImage(toile(o.lieu, phi, D, ech, dx, dy), 0, 0, 160, 120); ctx.fillStyle = "rgba(24,6,70,.2)"; ctx.fillRect(0, 0, 160, 120);
    const T = TRICOT, f = R / 0.29, NF = { x: T.NF.x.slice(), y: T.NF.y.slice(), z: T.NF.z.slice() }; for (let i = 0; i < NF.x.length; i++) { const w = Math.floor(i / NC) / (NR - 1), e = f * (1 + v * 0.55 * Math.sin(w * 2.6)); NF.x[i] *= e; NF.z[i] *= e; NF.y[i] += v * 0.07 * w; }
    dans(() => { if (o.objets && LI.objets) LI.objets(E, o.s || 0, ctx, { vent: o.vent || 0 }, false); pied(E, { R, rail: o.rail, lieu: o.lieu }, LI, u, 0, true); panneau(E, LI, R, u); if (o.sur) o.sur(E, u); cerceau(E, R, u, false, o.chaud); fils(E, LI, { NF, maille: T.maille }, u, false); });
    return { E, LI, dans, u, R, x: b[0] * ech + dx, y: b[1] * ech + dy, r: REG.r * b[2] * ech, en: (x, y, z) => { const p = E.P(x, y, z); return [p[0] * ech + dx, p[1] * ech + dy, REG.r * p[2] * ech]; }, devant: () => dans(() => { fils(E, LI, { NF, maille: T.maille }, u, true); cerceau(E, R, u, true, o.chaud); }) };
  }
  const ballon = (S, x, y, r, tour, dore, alpha) => boule(S.E, S.LI.ton, S.LI === LIEUX.froid, x, y, r, tenir(S.E, 0.2 + (tour || 0)), dore, alpha);
  // Le vol : de la main (x, y, r) au cercle, rapetissant avec la distance ; h, la hauteur de la cloche sur la carte.
  const vol = (A, B, h, u) => { const r = 1 / mel(1 / A[2], 1 / B[2], u), q = A[2] === B[2] ? u : (r - A[2]) / (B[2] - A[2]); return [mel(A[0], B[0], q), mel(A[1], B[1], q) - 4 * h * u * (1 - u), r]; };
  // Le ballon lancé à t = 0, qui arrive à t = d puis traverse le filet : pose la moitié avant du panier au bon moment. dx : à côté du centre.
  function tirer(S, A, t, d, h, o) {
    o = o || {}; const B = [S.x + (o.dx || 0), S.y - S.r * 0.3, S.r]; if (t < 0) { S.devant(); ballon(S, A[0], A[1], A[2], 0, o.or); return; }
    if (t < d) { const p = vol(A, B, h, t / d), f = () => ballon(S, p[0], p[1], p[2], t * 9, o.or); if (t / d > 0.93) { f(); S.devant(); } else { S.devant(); f(); } return; }
    const c = t - d, y = B[1] + 34 * c + 70 * c * c, a = borne(1 - (y - S.y - 42) / 22, 0, 1); if (a > 0) ballon(S, B[0], Math.min(y, S.y + 64), S.r, t * 9, o.or, a); S.devant();
  }
  const gonfle = c => c < 0 || c > 0.7 ? 0 : Math.sin(c / 0.7 * 3.1416);
  // Le doigt : rond clair cerclé de violet, plus petit quand il appuie, sa trace derrière lui ; onde : le toucher bref.
  function doigt(ctx, x, y, appui, de, onde) {
    ctx.save(); ctx.lineCap = "round"; if (de) for (const [c, w] of [["rgba(38,7,109,.55)", 8], ["rgba(255,251,242,.8)", 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(de[0], de[1]); ctx.lineTo(x, y); ctx.stroke(); }
    if (onde > 0 && onde < 1) { ctx.strokeStyle = "rgba(255,251,242," + (1 - onde) + ")"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, 7 + 13 * onde, 0, 6.3); ctx.stroke(); }
    const r = appui ? 7 : 9.5; ctx.fillStyle = "rgba(18,3,58,.35)"; ctx.beginPath(); ctx.arc(x + 1, y + (appui ? 1.2 : 3), r + 1, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.strokeStyle = "#5B28AA"; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function verdict(ctx, x, y, bon, u) {
    const k = calcul(u); if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = bon ? "#1E9A62" : "#D8402B"; ctx.strokeStyle = C; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); if (bon) { ctx.moveTo(-4.6, 0.4); ctx.lineTo(-1.2, 4); ctx.lineTo(5, -3.8); } else { ctx.moveTo(-3.8, -3.8); ctx.lineTo(3.8, 3.8); ctx.moveTo(3.8, -3.8); ctx.lineTo(-3.8, 3.8); } ctx.stroke(); ctx.restore();
  }
  const calcul = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 + 0.25 * Math.sin(u * 3.1416) - (1 - doux(u * 1.6));      // une petite entrée élastique
  function mot(ctx, t, x, y, px, c, u) { const k = u === undefined ? 1 : calcul(u); if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(27,5,80,.95)"; ctx.lineWidth = px * 0.32; ctx.strokeText(t, 0, 0); ctx.fillStyle = c || Y; ctx.fillText(t, 0, 0); ctx.restore(); }
  function fleche(ctx, x0, y0, x1, y1, c, w) { const a = Math.atan2(y1 - y0, x1 - x0), l = w * 1.9; ctx.save(); ctx.lineCap = ctx.lineJoin = "round"; for (const [k, e] of [["rgba(27,5,80,.9)", w + 2.6], [c, w]]) { ctx.strokeStyle = k; ctx.lineWidth = e; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.moveTo(x1 - l * Math.cos(a - 0.7), y1 - l * Math.sin(a - 0.7)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - l * Math.cos(a + 0.7), y1 - l * Math.sin(a + 0.7)); ctx.stroke(); } ctx.restore(); }
  // Deux demi-cartes côte à côte : le mauvais geste, puis le bon.
  function moities(ctx, f) { for (const i of [0, 1]) { ctx.save(); ctx.beginPath(); ctx.rect(i * 80, 0, 80, 120); ctx.clip(); ctx.translate(i * 80 - 40, 0); f(i); ctx.restore(); } ctx.fillStyle = C; ctx.fillRect(79, 0, 2, 120); }
  const garde = (S, x, y, k, d) => gelule(S.E, [x, y - (d.y || 0) * k, k], { y: d.y || 0, bras: d.bras === undefined ? 1 : d.bras, feinte: d.feinte || 0, q: 0, ph: 0, usure: 0, d: { amp: 0, haut: 2.36, c: d.c || 0 } });
  const tapis = (S, x, y, r, a) => { const g = S.E.g; g.fillStyle = "rgba(12,2,40," + a + ")"; g.beginPath(); g.ellipse(x, y, r, r * 0.28, 0, 0, 6.3); g.fill(); };
  // Le chariot : n ballons, il en reste q ; le dernier (en bas) peut être doré.
  function rangee(S, x, y, n, q, or) { const g = S.E.g, h = n * 13 + 6; g.fillStyle = "rgba(20,6,60,.8)"; g.beginPath(); g.roundRect(x - 9, y - h, 18, h, 8); g.fill(); for (let i = 0; i < n; i++) { const Y1 = y - 9.5 - i * 13; if (i < q) ballon(S, x, Y1, 5.4, 0, or && i === 0); else { g.strokeStyle = "rgba(255,251,242,.4)"; g.lineWidth = 1; g.beginPath(); g.arc(x, Y1, 4.8, 0, 6.3); g.stroke(); } } }
  const P01 = (t, a, b) => borne((t - a) / (b - a), 0, 1);

  // Un tir rejoué en petit, avec le vrai geste, le vrai saut et la vraie trajectoire. o : t0, l'appui ; tA, le sommet ; e, le lâcher par rapport au sommet (null : il ne tire pas) ; a, f, l'écart au panier ; h, la hauteur (0 tendu, 1 normal, 2 cloche) ;
  // bleu, par la planche ; arc, la jauge ; vise, le point de visée [côté, profondeur] ; mur, l'obstacle ; stop, le ballon s'y arrête ; cx, le tireur en course ; ou, ce qu'ajoute la carte devant le panier.
  const PZ = { R: 0.29 };
  function obstacleCarte(m, type) { const f = 0.46 * m.D, H1 = passage(m, f); return { type, x: m.x + m.ux * f, z: m.z + m.uz * f, f, y0: type === "gaine" ? (H1[0] + H1[1]) / 2 + 0.06 : type === "charge" ? H1[0] - 0.1 : 0, y1: type === "gaine" ? 9 : type === "charge" ? H1[1] + 0.15 : H1[1] + 0.12 }; }
  function rejouer(c, t, o) {
    const D = o.D || 3.9, m = marque(o.phi || 0, D), z = { p: PZ, t: 0, vent: 0, cx: o.cx || 0 }, tA = o.tA || 0.8, d = t - (o.t0 || 0), H1 = o.h === undefined ? 1 : o.h, lache = o.e !== undefined && o.e !== null && d > tA + o.e ? o.e : null, dt = lache === null ? 0 : d - tA - lache, J = o.bleu ? banque(PZ, m, 1) : null, u0 = o.u ? o.u(t) : [0, 0], T0 = o.cible || [0, 0];
    const Q = main(z, m, o.e || 0), v = o.e === undefined || o.e === null ? null : J ? tir(z, m, Q, J.a, J.f, 0, [0, 0], H1) : tir(z, m, Q, o.a || 0, o.f || 0, 0, T0, H1), vb = (dt - REG.part) * (o.vite || 1), dedans = !(o.a || o.f || o.stop), T1 = v ? v.T : 9, ob = o.mur ? obstacleCarte(m, o.mur) : null, Ts = o.stop ? T1 * (ob ? 0.36 : 0.2) : 9;
    const S = scene(c, Object.assign({ souffle: dedans && dt ? gonfle(vb - T1) : 0 }, o, { k: (o.k || 0.4) * 0.82, Y: o.Y - 17, u: u0, D, phi: m.phi })), E = S.E; let P, h, b = null, q1 = null;
    if (d < 0) { P = POSE.pret; h = 0; } else [P, h] = poseSaut(d, tA, lache, dt, false, D < 3.1 ? 1 : 0); if (lache === null && d > tA + REG.monte + 0.2 && o.e === null) { P = POSE.pret; h = 0; }
    if (o.sansBallon && o.sansBallon(t)) P = Object.assign({}, P, { b: undefined });
    // Le vol : la parabole ; par la planche, elle s'y casse ; arrêté, il retombe ; puis la chute dans le filet, ou à côté.
    if (v && vb > 0) { const g = REG.g, U = Math.min(Ts, J ? T1 * 0.93 : T1), w = Math.min(vb, U), x = [Q.x + v.v[0] * w, Q.y + v.v[1] * w - g * w * w / 2, Q.z + v.v[2] * w]; if (vb > U) { const r = vb - U; if (o.stop) { x[0] -= m.ux * 1.3 * r; x[2] -= m.uz * 1.3 * r; x[1] -= 0.6 * r + 4.9 * r * r; } else if (J) { const k = Math.min(1, r / 0.22); x[0] = mel(x[0], 0, k); x[2] = mel(x[2], 0, k); x[1] = mel(x[1], REG.hp, k) - Math.max(0, r - 0.22) * 3; } else if (dedans) { x[0] = u0[0]; x[2] = u0[1]; x[1] -= 2.6 * r + 3 * r * r; } else { x[0] += v.v[0] * r * 0.6; x[2] += v.v[2] * r * 0.6; x[1] -= 3 * r + 4.9 * r * r; } } b = [x, w >= U && !o.stop]; }
    const balle = () => { if (!b || b[0][1] < 0.15) return; const q = E.P(...b[0]); boule(E, S.LI.ton, S.LI === LIEUX.froid, q[0], q[1], REG.r * 1.25 * q[2], tenir(E, vb * 9), o.or); };
    S.dans(() => { if (b && b[1]) balle(); }); S.devant();
    S.dans(() => {
      if (ob) dObstacle(E, ob); if (b && !b[1]) balle(); if (o.ou) o.ou(S, E, m); const x = m.x + m.dx * z.cx, zz = m.z + m.dz * z.cx; repere(E, x, zz, h, 0.4); q1 = joueur(E, { x, z: zz, m, sig: m.sig, h, P, sphere: (X, y, r) => boule(E, S.LI.ton, S.LI === LIEUX.froid, X, y, r, tenir(E, 0.3), o.or) }); if (q1.b) rejouer.b = q1.b;
      if (o.vise && lache === null && d > 0) { const [wa, wf] = o.vise(t), ok = Math.hypot(wa, wf) < 0.12, col = o.stop ? "#FF6A5A" : ok ? "#5CF0A6" : "#FFB04A"; for (let i = 1; i < 16; i++) { const n = tir(z, m, main(z, m, 0), wa, wf, 0, T0, H1), k = (o.stop ? Ts : n.T * 0.95) * i / 15, q = E.P(Q.x + n.v[0] * k, REG.y0 + REG.saut + n.v[1] * k - REG.g * k * k / 2, Q.z + n.v[2] * k); c.fillStyle = "rgba(27,5,80,.8)"; c.beginPath(); c.arc(q[0], q[1], 5.6, 0, 6.3); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(q[0], q[1], 4, 0, 6.3); c.fill(); } if (!o.stop) anneau(E, T0[0] + wa * m.dx + wf * m.ux, REG.hp, wa * m.dz + wf * m.uz, 0.16, col, 6); }
      if (o.arc && d > 0 && (lache === null || dt < 0.6) && (q1.b || rejouer.b)) { const q = q1.b || rejouer.b; arc(c, q[0], q[1], 54, { tA, v: lache === null ? Math.min(d - tA, 0.4) : lache, c: 0, gv: 0.15, go: 0.29, fige: lache === null ? undefined : Math.abs(lache) < 0.15 ? 0 : 2 }); }
    });
    return { S, vb, T1: Math.min(T1, Ts), d, m, tenu: d > 0 && lache === null, en: (x, y, w) => S.en(x, y, w) };
  }
  // Les trois touches de hauteur en réduction ; i : celle qui est tenue.
  const touchettes = (c, x, y, i, appui) => [0, 1, 2].forEach(j => { c.save(); if (j !== i) c.globalAlpha = 0.5; PharmacoSocle.pave.bouton(c, x + (j - 1) * 25, y, 11, { picto: chemin(j), couleur: TEINTE[j] }, j === i && appui, { nu: true }); c.restore(); });
  const plaque = (c, x, y, w, t, col) => { c.fillStyle = "rgba(20,6,60,.9)"; c.beginPath(); c.roundRect(x - w / 2, y - 11, w, 22, 10); c.fill(); texte(c, t, x, y + 0.5, 14, col || C); };
  // Le mauvais geste à gauche, le bon à droite : le mot de gauche est celui qui s'affichera en jeu.
  const duel = (c, t, o, gauche, droite, mot1, plus) => moities(c, i => { const g = i ? droite : gauche, r = rejouer(c, t, Object.assign({ lieu: "gym", X: 94, Y: 54, k: 0.36, t0: 0.05, tA: 0.8, e: 0, vite: 1.25 }, o, typeof g === "function" ? g(t) : g)); if (plus) plus(i, r); const fin = P01(r.vb, r.T1 * 0.9, r.T1 * 0.9 + 0.12); verdict(c, 53, 108, !!i, fin); if (!i) mot(c, mot1, 80, 14, 11.5, "#FFC0A8", fin); });
  const LOUPE = (c, x, y, r, a, f, bleu) => { c.fillStyle = "rgba(20,5,60,.92)"; c.strokeStyle = C; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.stroke(); const k = r * 1.12; c.fillStyle = C; c.fillRect(x - r * 0.62, y - r * 0.6, r * 1.24, 2.4); c.strokeStyle = "#FF8A3A"; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, 0.29 * k, 0, 6.3); c.stroke(); if (bleu) { c.fillStyle = "#4FA8F0"; c.beginPath(); c.arc(x + bleu[0] * k, y - bleu[1] * k, 4.4, 0, 6.3); c.fill(); } const ok = bleu ? Math.hypot(a - bleu[0], f - bleu[1]) < 0.14 : Math.hypot(a, f) < 0.14; c.fillStyle = N; c.beginPath(); c.arc(x + a * k, y - f * k, 5, 0, 6.3); c.fill(); c.fillStyle = ok ? "#5CF0A6" : "#FFB04A"; c.beginPath(); c.arc(x + a * k, y - f * k, 3.6, 0, 6.3); c.fill(); };

  // Chaque carte : [titre, texte (au doigt ; à la souris et au clavier s'il change), durée, dessin(ctx, t)].
  const CARTES = {
    saute: ["Appuyez, tenez", ["Le joueur fléchit, puis saute avec le ballon.", "Cliquez ou tenez Espace : il fléchit, puis saute."], 2.6, (c, t) => { const r = rejouer(c, t, { lieu: "gym", X: 104, Y: 50, k: 0.32, t0: 0.35, tA: 0.85, e: 0 }); doigt(c, 134, 96, r.tenu, null, P01(t, 0.35, 0.9)); if (r.tenu && t > 0.75) fleche(c, 32, 84, 32, 50, Y, 5); }],
    puissance: ["Levez au sommet", "La puissance : trop tôt, trop court. Au vert, il rentre.", 2.6, (c, t) => duel(c, t, { arc: 1, X: 96 }, { e: -0.42, f: -0.95 }, { e: 0 }, "Trop tôt", (i, r) => doigt(c, 102, 100, r.tenu))],
    cote: ["Glissez de côté", ["Sans corriger, à gauche. Glissez : le point se centre.", "Souris ou flèches : le point au centre de la loupe."], 2.6, (c, t) => { const g = doux(P01(t, 0.25, 0.65)); duel(c, t, { X: 92 }, { a: -0.6, vise: () => [-0.6, 0] }, { vise: () => [mel(-0.6, 0, g), 0] }, "Trop à gauche", (i, r) => { doigt(c, i ? mel(84, 108, g) : 84, 101, r.tenu, i && r.tenu ? [84, 101] : null); LOUPE(c, 107, 40, 13, i ? mel(-0.6, 0, g) : -0.6, 0); }); }],
    pile: ["Lâchez pile", "Chaque panier monte le bonus. Pile, il monte deux fois plus.", 2.8, (c, t) => { const n = Math.min(4, Math.floor(t / 0.62)), u = t / 0.62 % 1, S = scene(c, { lieu: "gym", X: 124, Y: 44, k: 0.36, souffle: 0 }); S.devant(); c.fillStyle = "rgba(20,6,60,.35)"; c.fillRect(0, 0, 160, 120); arc(c, 58, 64, 36, { tA: 0.95, v: n < 4 ? mel(-0.9, 0, Math.min(1, u * 1.5)) : 0, c: 0, gv: 0.15, go: 0.29, fige: n > 3 || u > 0.66 ? 0 : undefined, onde: u > 0.66 ? (u - 0.66) * 3 : 0 }); ballon(S, 58, 64, 15, 0); mot(c, "x" + String(1 + 0.5 * Math.min(4, n + (u > 0.66 ? 1 : 0))).replace(".", ","), 126, 76, 26, "#FFB84A"); }],
    loin: ["Loin : vers le haut", ["Glissez vers le haut : le ballon va plus profond.", "Souris ou flèche haut : le ballon va plus profond."], 2.8, (c, t) => { const g = doux(P01(t, 0.25, 0.65)); duel(c, t, { lieu: "cour", D: 5.4, X: 92, Y: 52, k: 0.36 }, { f: -0.75, vise: () => [0, -0.75] }, { vise: () => [0, mel(-0.75, 0, g)] }, "Trop court", (i, r) => { doigt(c, 106, i ? mel(108, 84, g) : 108, r.tenu, i && r.tenu ? [106, 108] : null); LOUPE(c, 108, 38, 13, 0, i ? mel(-0.75, 0, g) : -0.75); }); }],
    pres: ["Près : vers le bas", ["Le crochet : glissez vers le bas, il s'arrête au panier.", "Le crochet : flèche bas, le ballon s'arrête au panier."], 2.8, (c, t) => { const g = doux(P01(t, 0.25, 0.65)); duel(c, t, { lieu: "cour", D: 2.4, X: 90, Y: 56, k: 0.36 }, { f: 0.7, vise: () => [0, 0.7] }, { vise: () => [0, mel(0.7, 0, g)] }, "Trop long", (i, r) => { doigt(c, 107, i ? mel(80, 104, g) : 80, r.tenu, i && r.tenu ? [107, 80] : null); LOUPE(c, 108, 40, 13, 0, i ? mel(0.7, 0, g) : 0.7); }); }],
    planche: ["Visez la cible bleue", "Planche allumée : le point sur le bleu, points doublés.", 2.8, (c, t) => { const J = banque(PZ, marque(-40, 4.1), 1), g = doux(P01(t, 0.2, 0.7)), r = rejouer(c, t, { lieu: "quai", phi: -40, D: 4.1, X: 88, Y: 64, k: 0.44, t0: 0.05, tA: 0.9, e: 0, bleu: 1, vite: 1.1, sur: (E, u) => { E.halo(J.ix, J.iy, -0.44, 0.7, "#6AC0FF", 0.9); const q = E.P(J.ix, J.iy, -0.44); for (const [a, x] of [[0.2, "#2F7FD0"], [0.135, C], [0.07, "#2F7FD0"]]) { c.fillStyle = x; c.beginPath(); c.arc(q[0], q[1], a * q[2], 0, 6.3); c.fill(); } } }); LOUPE(c, 137, 26, 20, mel(0, J.a, g), mel(-0.2, J.f, g), [J.a, J.f]); doigt(c, mel(128, 112, g), mel(108, 84, g), r.tenu, r.tenu ? [128, 108] : null); mot(c, "x2", 26, 36, 24, "#9CD8FF", P01(r.vb, r.T1, r.T1 + 0.15)); }],
    rebond: ["Rattrapez le rebond", ["Raté ? Touchez vite le ballon cerclé de vert.", "Raté ? Cliquez le ballon cerclé, ou R à son sommet."], 3, (c, t) => {
      const S = scene(c, { lieu: "quai", X: 74, Y: 66, k: 0.62, souffle: gonfle(t - 1.95) }), I = [S.x + 17, S.y - 8, S.r], p = t < 1.3 ? [I[0] + 28 * P01(t, 0, 1.3), I[1] - 130 * P01(t, 0, 1.3) * (1 - P01(t, 0, 1.3) * 0.62), S.r] : null; if (p) { S.devant(); ballon(S, p[0], p[1], p[2], t * 7); c.strokeStyle = "#7BE0B0"; c.lineWidth = 2.8; c.setLineDash([4.5, 3.5]); c.beginPath(); c.arc(p[0], p[1], S.r + 7, 0, 6.3); c.stroke(); c.setLineDash([]); } else tirer(S, [I[0] + 28, I[1] - 49, S.r], t - 1.3, 0.65, 8);
      const q = doux(P01(t, 0.5, 1.05)); if (t < 2) doigt(c, mel(146, I[0] + 32, q), mel(108, I[1] - 40, q), t > 1.05 && t < 1.35, null, P01(t, 1.08, 1.6)); verdict(c, 32, 92, true, P01(t, 2.1, 2.3)); }],
    rail: ["Visez en avance", "Le cercle jaune montre où sera le panier.", 3, (c, t) => { const T = 2.35, x = q => mel(-0.9, 0.55, q / T), g = doux(P01(t, 0.3, 0.9)), r = rejouer(c, t, { lieu: "reserve", X: 84, Y: 54, k: 0.4, rail: { ax: 0.9 }, u: q => [q < T ? x(q) : 0.55, 0], cible: [0.55, 0], t0: 0.2, tA: 1.05, e: 0, vite: 0.95, vise: () => [mel(-0.7, 0, g), 0], ou: (S, E) => { if (t < T) anneau(E, 0.55, REG.hp, 0, 0.32, "#FFE27A", 6, [9, 7]); } }); doigt(c, mel(96, 128, g), 104, r.tenu, r.tenu ? [96, 104] : null); }],
    or: ["Soignez le doré", "Le dernier ballon du chariot est en or : points doublés.", 3, (c, t) => { const r = rejouer(c, t, { lieu: "reserve", D: 4.2, X: 104, Y: 54, k: 0.4, or: true, t0: 0.35, tA: 0.8, e: 0, vite: 1.1, sur: E => { const x = cadreDe(E, -0.436); x(-0.92, 0.92, REG.pb - 0.02, REG.pt + 0.02, 0.09, "#FFD860"); E.halo(0, 3.4, -0.44, 1.8, "#FFD860", 0.5); } }); rangee(r.S, 14, 112, 3, 0, true); mot(c, "x2", 136, 36, 26, "#FFD860", P01(r.vb, r.T1, r.T1 + 0.2)); }],
    cloche: ["Cartons : la cloche", ["Tendu, il tape. Appuyez sur Cloche : il passe dessus.", "Touche L ou bouton Cloche : il passe au-dessus."], 2.8, (c, t) => duel(c, t, { lieu: "toit", D: 4.6, mur: "pile", X: 96, Y: 66, k: 0.34 }, { stop: 1, vise: () => [0, 0] }, { h: 2, vise: () => [0, 0], vite: 1.35 }, "Trop tendu", (i, r) => { touchettes(c, 84, 104, i ? 2 : 1, r.tenu); if (r.tenu) doigt(c, i ? 113 : 88, 112, true); })],
    tendu: ["Gaine basse : tendu", ["Normal, il tape. Appuyez sur Tendu : il passe dessous.", "Touche J ou bouton Tendu : il passe au-dessous."], 2.6, (c, t) => duel(c, t, { lieu: "toit", D: 5, mur: "gaine", X: 96, Y: 62, k: 0.34 }, { stop: 1, vise: () => [0, 0] }, { h: 0, vise: () => [0, 0], vite: 0.9 }, "Trop haut", (i, r) => { touchettes(c, 84, 104, i ? 0 : 1, r.tenu); if (r.tenu) doigt(c, i ? 63 : 88, 112, true); })],
    lob: ["Lobez le contreur", ["Tir normal : contré. En cloche, il passe par-dessus.", "Normal : contré. Touche L, en cloche : il passe."], 2.6, (c, t) => { const j = P01(t, 0.6, 1.3), y = 4 * 0.6 * j * (1 - j); duel(c, t, { lieu: "halle", D: 4.1, X: 98, Y: 62, k: 0.34, ou: (S, E, m) => { const q = E.P(0.1, y, m.z - 1.1); gelule(E, q, { y, bras: t > 0.3 && t < 1.6 ? 1 : 0.3, feinte: 0, q: 0, ph: 0, usure: 0, d: { amp: 0, haut: 2.36, c: 0 } }); } }, { stop: 1 }, { h: 2, vite: 1.35 }, "Contré", (i, r) => { touchettes(c, 84, 104, i ? 2 : 1, r.tenu); if (r.tenu) doigt(c, i ? 113 : 88, 112, true); }); }],
    feinte: ["Ou feintez-le", ["Un toucher bref : il saute. Il retombe : tirez !", "Clic bref ou F : il saute. Il retombe : tirez !"], 3.6, (c, t) => { const j = P01(t, 0.75, 1.55), y = 4 * 0.6 * j * (1 - j), touche = t > 0.45 && t < 0.62; const r = rejouer(c, t, { lieu: "halle", D: 4.1, X: 104, Y: 50, k: 0.38, t0: 1.35, tA: 0.75, e: 0, vite: 1.2, ou: (S, E, m) => { const q = E.P(0.12, y, m.z - 1.1); gelule(E, q, { y, bras: j > 0 && j < 1 ? 1 : 0.3, feinte: t > 0.55 && t < 0.75 ? 0.1 : 0, q: 0, ph: 0, usure: 0, d: { amp: 0, haut: 2.36, c: 0 } }); } }); if (j > 0 && j < 1) fleche(c, 142, 74, 142, 46, "#CFEBFF", 4.5); doigt(c, 128, 102, touche || r.tenu, null, t < 1.3 ? P01(t, 0.5, 1.15) : 0); verdict(c, 142, 40, true, P01(r.vb, r.T1, r.T1 + 0.15)); }],
    course: ["Corrigez l'élan", "En course, le ballon file de côté : glissez à l'opposé.", 2.8, (c, t) => { const g = P01(t, 0.05, 0.85), cx = mel(-0.9, 0.05, g), k = doux(P01(t, 0.3, 0.75)); duel(c, t, { lieu: "froid", D: 4.2, X: 92, Y: 54, k: 0.34, cx }, { a: 0.6, vise: () => [0.6 * g, 0] }, { vise: () => [mel(0.3, 0, k), 0] }, "Trop à droite", (i, r) => { doigt(c, i ? mel(112, 88, k) : 104, 101, r.tenu, i && r.tenu ? [112, 101] : null); if (r.tenu) fleche(c, 50, 90, 66, 90, "#FFD23E", 3.6); }); }],
    passe: ["Reprenez la passe", "Appuyez juste avant qu'elle arrive : un bonus en plus.", 3, (c, t) => { const arrive = 0.95, u = P01(t, 0.15, arrive); const r = rejouer(c, t, { lieu: "arene", D: 4.2, X: 84, Y: 52, k: 0.36, t0: 0.7, tA: 0.85, e: 0, vite: 1.2, sansBallon: q => q < arrive, ou: (S, E, m) => { const x = m.x + m.dx * 1.75 + m.ux * 0.75, z = m.z + m.dz * 1.75 + m.uz * 0.75; joueur(E, { x, z, m, sig: 1, h: 0, P: Object.assign({}, POSE.repos, t < 1.1 ? { R: [-0.35, 1.4, 0.3], L: [-0.5, 1.4, 0.25], lean: 0.25 } : {}), tenue: AMI }); if (u > 0.05 && u < 1) { const a = E.P(x, 1.4, z), b = E.P(m.x + 0.3, 1.2, m.z - 0.3); boule(E, S.LI.ton, false, mel(a[0], b[0], u), mel(a[1], b[1], u) - 60 * u * (1 - u), 17, tenir(E, u * 7)); } } }); doigt(c, 96, 104, r.tenu, null, P01(t, 0.7, 1.1)); mot(c, "Bonus", 32, 38, 17, "#8FC7E8", P01(t, 0.72, 0.9)); }],
    dernier: ["Tirez au buzzer", "Le dernier tir : sept secondes, points doublés.", 3, (c, t) => { const r = rejouer(c, t, { lieu: "arene", X: 104, Y: 58, k: 0.4, t0: 0.4, tA: 0.8, e: 0, vite: 0.95, sur: E => { if (t < 1.2) return; const x = cadreDe(E, -0.436); x(-0.92, 0.92, REG.pb - 0.02, REG.pt + 0.02, 0.08, "#FF3B2E"); E.halo(0, 3.4, -0.44, 1.6, "#FF3B2E", 0.45); } }); plaque(c, 130, 16, 46, Math.max(0, 1.6 - t).toFixed(1).replace(".", ","), t > 0.8 ? "#FF8A7A" : C); mot(c, "x2", 32, 40, 25, Y, P01(r.vb, r.T1, r.T1 + 0.2)); }],
    vent: ["Visez contre le vent", "La flèche montre la poussée : sa pointe au centre.", 3, (c, t) => { const g = doux(P01(t, 0.35, 0.9)), a = mel(0, -0.6, g), r = rejouer(c, t, { lieu: "heli", X: 88, Y: 60, k: 0.42, t0: 0.2, tA: 1, e: 0 }); for (let i = 0; i < 2; i++) { const x = (t * 60 + i * 80) % 170 - 12; fleche(c, x - 14, [14, 84][i], x + 8, [14, 84][i], "#CFEBFF", 3); } if (t < 1.3) { LOUPE(c, 134, 36, 21, a, 0); const k = 21 * 1.12; fleche(c, 134 + a * k + 3, 36, 134 + (a + 0.6) * k, 36, "#CFEBFF", 2.6); } doigt(c, mel(132, 106, g), 104, r.tenu, r.tenu ? [132, 104] : null); }],
    fendre: ["Tendu contre le vent", "Le tir tendu vole moins longtemps : le vent pousse moins.", 2.6, (c, t) => moities(c, i => { const r = rejouer(c, t, { lieu: "heli", X: 94, Y: 58, k: 0.34, t0: 0.05, tA: 0.8, e: 0, h: i ? 0 : 2, vite: i ? 0.95 : 1.3, vise: () => [0, 0] }); touchettes(c, 84, 104, i ? 0 : 2, r.tenu); if (r.tenu) doigt(c, i ? 63 : 113, 112, true); fleche(c, 52, 20, i ? 64 : 100, 20, "#CFEBFF", 4); })],
    esquive: ["Esquivez, dunkez", "Glissez du côté libre, puis levez au sommet.", 3, (c, t) => {
      const D = 4.2, m = marque(0, D), tA = 1.15, d = t - 0.05, e = d - tA, S = scene(c, { lieu: "blanche", X: 92, Y: 42, k: 0.33, souffle: gonfle(e - 0.08) }), l = e > 0 ? 0 : null, [P, h] = poseSaut(Math.max(0, d), tA, l, Math.max(0, e), true), L = course(Math.min(e, 0.4), tA, D), g = doux(P01(t, 0.2, 0.7)), cote = 0.45 * g * borne(L / (D - 0.5), 0, 1); if (e > 0 && e < 0.5) { const q = S.en(0, REG.hp - 3 * e, 0); ballon(S, q[0], q[1], q[2] * 1.2, e * 8); } S.devant();
      S.dans(() => { gelule(S.E, S.E.P(-0.5, 0, 1.35), { y: 0, bras: 1, feinte: 0, q: 0, ph: 0, usure: 0, d: { amp: 0, haut: 2.36, c: 2 } }); const x = m.x + cote, z = m.z - L; repere(S.E, x, z, Math.max(0, h), 0.4); joueur(S.E, { x, z, m, sig: 1, h: Math.max(0, h), P, sphere: (a, b, r) => boule(S.E, S.LI.ton, false, a, b, r, tenir(S.E, 0.3)) }); }); doigt(c, mel(112, 140, g), 104, e < 0, e < 0 ? [112, 104] : null); mot(c, "Dunk", 32, 36, 19, Y, P01(e, 0.05, 0.25)); }],
    charge: ["Lisez le plateau", "Il s'arrête à votre saut : passez dessus ou dessous.", 2.8, (c, t) => { const r = rejouer(c, t, { lieu: "blanche", D: 4.6, mur: "charge", h: 2, X: 100, Y: 70, k: 0.38, t0: 0.1, tA: 0.85, e: 0, vite: 1.35, vise: () => [0, 0] }); touchettes(c, 126, 104, 2, r.tenu); if (r.tenu) doigt(c, 153, 110, true); verdict(c, 142, 40, true, P01(r.vb, r.T1, r.T1 + 0.15)); }],
    orbite: ["Prenez votre temps", "Tout plane : le saut dure, le ballon aussi.", 3, (c, t) => { rejouer(c, t, { lieu: "orbite", D: 4.4, X: 104, Y: 54, k: 0.36, t0: 0.05, tA: 1.2, e: 0, arc: 1, vite: 0.75 }); }],
    corde: ["Tirez la corde", "Vos paniers la tirent vers vous, le rival répond.", 3.2, (c, t) => { const r = rejouer(c, t % 1.6, { lieu: "finale", X: 104, Y: 62, k: 0.36, t0: -0.4, tA: 0.7, e: 0, vite: 1.35 }), k = Math.floor(t / 1.6), v = -0.35 + 0.65 * k + 0.65 * doux(P01(r.vb, r.T1, r.T1 + 0.25)), x = 80 + 58 * Math.min(1, v); c.lineCap = "round"; c.strokeStyle = "rgba(20,6,60,.92)"; c.lineWidth = 17; c.beginPath(); c.moveTo(18, 16); c.lineTo(142, 16); c.stroke(); c.lineWidth = 7; c.strokeStyle = TENUE.blouse; c.beginPath(); c.moveTo(19, 16); c.lineTo(x, 16); c.stroke(); c.strokeStyle = "#E8B923"; c.beginPath(); c.moveTo(x, 16); c.lineTo(141, 16); c.stroke(); c.fillStyle = Y; c.strokeStyle = N; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 9, 16); c.lineTo(x, 26); c.lineTo(x - 9, 16); c.closePath(); c.fill(); c.stroke(); }],
    serrer: ["Lâchez plus juste", "Le vert rétrécit, le parcours s'allonge à chaque circuit.", 2.6, (c, t) => { const u = doux(P01(t, 0.3, 1.1)), S = scene(c, { lieu: "toit", X: 122, Y: 46, k: 0.4 }); S.devant(); c.fillStyle = "rgba(20,6,60,.4)"; c.fillRect(0, 0, 160, 120); arc(c, 64, 68, 38, { tA: 0.95, v: mel(-0.9, 0, P01(t, 0, 1.6)), c: 0, gv: mel(0.15, 0.06, u), go: mel(0.29, 0.12, u) }); ballon(S, 64, 68, 15, 0); }],
  };
  const PAR_NIVEAU = [["saute", "puissance", "cote", "pile"], ["loin", "pres"], ["planche", "rebond"], ["rail", "or"], ["cloche", "tendu"], ["lob", "feinte"], ["course"], ["passe", "dernier"], ["vent", "fendre"], ["esquive", "charge"], ["orbite"], ["corde"]];
  function regles(n) {
    n = Math.max(0, Math.floor(n) || 0); chargerLogo(); const m = NIV.length, sup = Math.max(0, n - m + 1), base1 = PAR_NIVEAU[n < m ? n : SUITE[(n - m) % SUITE.length]], L = !sup ? base1 : sup % 3 === 1 ? ["serrer", base1[0]] : [base1[0]];
    const souris = !(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches); return L.map(k => { const [titre, t, T, f] = CARTES[k]; return { titre, texte: typeof t === "string" ? t : t[souris ? 1 : 0], dessin: (ctx, l, h, s) => { ctx.save(); ctx.scale(l / 160, h / 120); f(ctx, (s % T + T) % T); ctx.restore(); } }; });
  }

  PharmacoArcadeNiveaux.basket = {
    stats: [{ cle: "paniers", nom: "Paniers" }, { cle: "directs", nom: "Sans toucher l'arceau" }, { cle: "planches", nom: "Par la planche" }, { cle: "claquettes", nom: "Claquettes au rebond" }, { cle: "buzzers", nom: "Tirs au buzzer" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles,
    jouer,
    _coeur: coeur,
  };
})();
