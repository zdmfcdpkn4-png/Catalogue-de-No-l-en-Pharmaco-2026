/* Le basket du pilulier, version salle d'arcade : douze lieux, puis un circuit qui durcit. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Tout est placé en mètres, dans un vrai espace : ballon, arceau, planche, défenseurs ; le dessin ne fait que projeter.
   Le cœur (règles, trajectoires, chocs) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/basket-etalon.js).
   Repère : le centre de l'arceau est à la verticale de l'origine, y monte, z va du panneau vers le terrain. */
(() => {
  const { W, monter, boucle, texte, trait, vib, N, C, Y, O, P: ROSE, V, G, R: ROUGE, B } = PharmacoSocle;
  const H = 620, PAS = 1 / 240;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mel = (a, b, u) => a + (b - a) * u, doux = u => { u = borne(u, 0, 1); return u * u * (3 - 2 * u); };
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  const hasard = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ================= Le cœur ================= */
  // r : ballon ; hp : hauteur de l'arceau ; y0 : hauteur du lâcher ; v = V0 + G x glissé : la dose (px vers m/s) ; entree : pente d'arrivée au cercle.
  // eA, eP, eS : rebond sur l'arceau, la planche, le sol ; frot : part du glissement rendue en rotation à chaque choc.
  // Rien ne se gagne en martelant (le tableau est commun) : dec, décalage de la dose tiré pour chaque ballon (px) ; pas, pas de côté du tireur (m) ;
  // presse : visée plus courte (s), tir précipité, dévié de devie (px) et sans aide ; hatif : ballon lâché moins de tant de secondes après l'avoir en main, sans aide, et son raté compte double ; rates, souffle : tant de ratés d'affilée, tant de secondes à ramasser les ballons ; bref : au niveau muet, durée d'affichage de la dose ; clav : vitesse de la jauge au clavier (px/s), Espace tenu.
  // rec, hc, cy : la caméra, derrière le tireur (recul, hauteur, horizon) ; elle est ici parce que le geste vise ce que l'œil voit.
  const REG = {
    g: 9.81, r: 0.12, hp: 3.05, y0: 1.45, V0: 5.9, G: 0.018, lmin: 34, lmax: 265, entree: 1.05, eA: 0.5, eP: 0.66, eS: 0.74, frot: 0.22,
    rec: 2.6, hc: 2.4, cy: 318, recharge: 1.15, vol: 3, presse: 0.28, devie: 45, dec: [-48, 95], doseMax: 252, pas: 0.42, hatif: 0.55, rates: 3, souffle: 5, bref: 0.8, clav: [175, 240], trois: 6.2, chaud: 3, cinq: 5, bonusT: 3, attente: 2.6, dep: 0.55, ph: 0.9, pb: 2.92, pt: 3.97, ep: 0.05,
  };
  // Les niveaux. T : secondes ; but : points à marquer ; exc : points d'une partie exceptionnelle (score triple) ; M : marques au sol [angle, distance] ;
  // rack : ballons par marque ; R : rayon de l'arceau ; ap : part de la trajectoire montrée ; rail : va-et-vient du panier (ax de côté, az en profondeur) ;
  // def : défenseurs ; vent, g, froid ; adv : points de l'équipe adverse ; poss : secondes pour tirer ; or : dernier ballon du chariot doublé ; muette : jauge sans repère.
  const NIV = [
    { titre: "Le gymnase de rééducation", court: "le gymnase", lieu: "gym", T: 60, but: 21, exc: 165, M: [[0, 3.7]], R: 0.29, ap: 0.6, conseil: "Le vert bouge à chaque ballon : lâchez dedans" },
    { titre: "La cour au soleil couchant", court: "la cour", lieu: "cour", T: 50, but: 14, exc: 114, M: [[0, 4.1], [-30, 4], [-56, 3.9], [30, 4], [56, 3.9]], rack: 3, R: 0.28, ap: 0.55, nouveau: "Cinq marques au sol, trois ballons à chacune", conseil: "Trois ballons, puis on change d'angle" },
    { titre: "Le quai de livraison, à l'aube", court: "le quai", lieu: "quai", T: 50, but: 27, exc: 117, M: [[-40, 4.1], [40, 4.1]], rack: 4, planche: 3, R: 0.28, ap: 0.55, nouveau: "Par la planche, sans toucher l'arceau : 3 points de plus", conseil: "Zone bleue et cible sur la planche : + 3" },
    { titre: "Le panier sur rail de la réserve", court: "la réserve", lieu: "reserve", T: 50, but: 19, exc: 119, M: [[0, 4.2]], rail: { ax: 0.75, per: 8 }, R: 0.275, ap: 0.5, nouveau: "Le panier se promène ; ballon raté, touchez-le au rebond", conseil: "Visez là où sera le panier" },
    { titre: "Le toit, concours à distance", court: "le toit", lieu: "toit", T: 62, but: 50, exc: 120, M: [[-58, 6.4], [-29, 6.5], [0, 6.6], [29, 6.5], [58, 6.4]], rack: 5, balles: 25, or: 1, R: 0.275, ap: 0.45, nouveau: "À trois points : cinq chariots, le ballon d'or double", conseil: "Vingt-cinq ballons, le doré compte double" },
    { titre: "Un contre un dans la halle", court: "la halle", lieu: "halle", T: 55, but: 23, exc: 88, M: [[0, 4.4], [-22, 4.4], [22, 4.4]], rack: 4, def: [{ z: 1.1, amp: 0.16, per: 3.4, saut: 3.5, reac: 0.75, haut: 2.36, c: 0 }], R: 0.27, ap: 0.45, nouveau: "Un défenseur : un toucher bref, et il saute dans le vide", conseil: "Toucher bref : il saute. Il retombe : tirez !" },
    { titre: "La chambre froide", court: "la chambre froide", lieu: "froid", T: 50, but: 28, exc: 96, M: [[0, 4.6]], rail: { az: 0.7, per: 6.4 }, froid: 1, R: 0.265, ap: 0.45, nouveau: "Le panier avance et recule, le ballon gelé rebondit peu", conseil: "La bonne dose suit le panier" },
    { titre: "Le match, jusqu'au buzzer", court: "le match", lieu: "arene", T: 60, adv: 22, poss: 7, exc: 88, M: [[0, 4.6], [-35, 5], [30, 6.4], [0, 6.6], [35, 5], [-30, 6.4]], rack: 2, def: [{ z: 1.1, amp: 0.3, per: 3, saut: 3.4, reac: 0.9, haut: 2.36, c: 1 }], R: 0.265, ap: 0.42, nouveau: "Un adversaire au tableau, sept secondes pour tirer", conseil: "Tir lâché avant le buzzer : il compte double" },
    { titre: "L'hélistation, en plein vent", court: "l'hélistation", lieu: "heli", T: 52, but: 19, exc: 79, M: [[-24, 4.8], [0, 5], [24, 4.8]], rack: 4, vent: 1.5, R: 0.265, ap: 0.4, nouveau: "Le vent pousse le ballon : lisez la manche à air", conseil: "Visez du côté d'où vient le vent" },
    { titre: "La salle blanche, double verrou", court: "la salle blanche", lieu: "blanche", T: 55, but: 23, exc: 79, M: [[0, 4.5], [-16, 4.6], [16, 4.6]], rack: 3, muette: 1, def: [{ z: 1.05, amp: 0.34, per: 2.8, saut: 3.5, reac: 0.7, haut: 2.36, c: 2 }, { z: 1.75, amp: 0.5, per: 4.1, saut: 3.7, reac: 0.95, haut: 2.42, c: 3 }], R: 0.262, ap: 0.4, nouveau: "Deux défenseurs, et une jauge qui ne parle qu'un instant", conseil: "Le vert s'affiche un instant : retenez-le" },
    { titre: "La station orbitale", court: "la station", lieu: "orbite", T: 55, but: 24, exc: 76, M: [[0, 5], [-24, 5], [24, 5]], rack: 4, g: 5, rail: { ax: 0.55, az: 0.45, per: 7 }, R: 0.262, ap: 0.38, nouveau: "Gravité réduite : le ballon plane, le panier tourne", conseil: "Tout est plus lent : anticipez" },
    { titre: "La grande finale", court: "la finale", lieu: "finale", T: 62, adv: 40, poss: 6, exc: 111, or: 1, M: [[0, 4.6], [-32, 5], [32, 5], [0, 6.6], [-30, 6.5], [30, 6.5]], rack: 3, rail: { ax: 0.4, per: 5 }, def: [{ z: 1.1, amp: 0.36, per: 2.8, saut: 3.5, reac: 0.72, haut: 2.36, c: 4 }], R: 0.26, ap: 0.36, nouveau: "Rail, défenseur, ballon d'or et adversaire à la fois", conseil: "Tout ce que vous savez faire, en même temps" },
  ];
  const SUITE = [4, 5, 6, 8, 7, 9, 10, 11, 3];   // au-delà, le circuit reprend, plus relevé à chaque fois
  const DUR = { but: 0.18, R: 0.003, Rmin: 0.235, reac: 0.95 };
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0); const m = NIV.length, p = Object.assign({ n }, NIV[n < m ? n : SUITE[(n - m) % SUITE.length]]), sup = Math.max(0, n - m + 1);
    p.coef = 1 + n / 2; p.def = (p.def || []).map(d => Object.assign({}, d, { reac: d.reac * Math.pow(DUR.reac, sup) }));
    if (sup) {
      p.titre = "Circuit " + sup + " : " + p.court; delete p.nouveau; const k = 1.5 + DUR.but * sup;
      if (p.adv) p.adv = Math.round(p.adv * k); else p.but = Math.round(p.but * k); p.exc = Math.round(p.exc * Math.max(1, k * 0.75)); p.R = Math.max(DUR.Rmin, p.R - DUR.R * sup); if (p.rail) p.rail = Object.assign({}, p.rail, { per: p.rail.per * Math.max(0.7, 1 - 0.03 * sup) });
      if (sup % 3 === 1) p.nouveau = "Le circuit reprend, plus relevé, l'arceau se resserre";
    }
    p.objectif = p.adv ? "Mener au score quand le buzzer retentit" : p.balles ? "Marquer " + p.but + " points avec " + p.balles + " ballons" : "Marquer " + p.but + " points en " + p.T + " s";
    return p;
  }
  // Une marque au sol : place, axes du tireur (u vers le panier, d à sa droite), pente du tir, focale, et k, qui fait partir le ballon là où pointe le doigt.
  const MARQUES = new Map();
  function marque(phi, D) {
    const cle = phi + "/" + D; let q = MARQUES.get(cle); if (q) return q;
    const a = phi * Math.PI / 180, tan = 2 * (REG.hp - REG.y0) / D + REG.entree, th = Math.atan(tan), F = 560 * Math.pow((D + REG.rec) / 7.2, 0.6);
    const dy = (REG.hp - REG.hc) * F / (D + REG.rec) + (REG.hc - REG.y0) * F / REG.rec;
    q = { phi: a, D, x: D * Math.sin(a), z: D * Math.cos(a), ux: -Math.sin(a), uz: -Math.cos(a), dx: Math.cos(a), dz: -Math.sin(a), tan, c: Math.cos(th), s: Math.sin(th), F, k: 0.85 * dy * (D + REG.rec) / (F * D) };
    MARQUES.set(cle, q); return q;
  }
  // La place du panier à l'instant t : [x, z, vitesse x, vitesse z].
  function posP(p, t) { const q = p.rail; if (!q) return [0, 0, 0, 0]; const w = 6.2832 / q.per, a = q.ax || 0, b = q.az || 0; return b && a ? [a * Math.sin(w * t), b * Math.cos(w * t), a * w * Math.cos(w * t), -b * w * Math.sin(w * t)] : [a * Math.sin(w * t), b * Math.sin(w * t), a * w * Math.cos(w * t), b * w * Math.cos(w * t)]; }
  function creer(n, graine, memoire) {
    const p = plan(n), h = hasard((graine || 1) * 7919 + n), s = {
      n, p, h, t: 0, acc: 0, parti: false, reste: p.T, ajout: 0, mi: 0, dansRack: 0, lances: 0, pret: 0.3, dep: 0, balles: [], pts: 0, adv: 0, advT: [], poss: p.poss || 0, serie: Math.max(0, memoire && memoire.serie || 0), vise: 0,
      vent: 0, ventB: 0, ventT: 0, sonne: false, dernier: 0, evts: [], fini: false, reussi: false, debloques: 0, visee: null, st: { paniers: 0, directs: 0, planches: 0, claquettes: 0, buzzers: 0, serie: 0 }, dec: 0, off: 0, vu: 0, manques: 0, clav: null, bloqueR: 0,
      def: p.def.map((d, i) => ({ d, q: 0, ph: h() * 6.28, y: 0, v: 0, tr: 0, rt: d.reac, rep: 0, feinte: 0, usure: 0, bras: 0, gele: 0, i })),
    };
    // Les paniers adverses, d'avance : le dernier tombe trois secondes avant la fin.
    if (p.adv) { let a = 0; while (a < p.adv) { const k = Math.min(p.adv - a, h() < 0.3 ? 3 : 2); s.advT.push([0, k]); a += k; } s.advT.forEach((x, i) => { x[0] = (p.T - 3) * (i + 1 - 0.5 * h()) / s.advT.length; }); }
    if (p.vent) { s.ventB = (h() < 0.5 ? -1 : 1) * p.vent * 0.7; s.vent = s.ventB; s.ventT = 7; }
    preparer(s); return s;
  }
  // Un nouveau ballon en main : sa dose, la place du tireur, et pour le clavier une jauge et une direction de départ jamais justes.
  function preparer(s) { const h = s.h; s.dec = 0; s.off = 0; const v = (s.p.planche && jauge(s.p, lieuTir(s)).pl || ideal(s, lieuTir(s))).ly; s.dec = mel(REG.dec[0], Math.min(REG.dec[1], REG.doseMax - v), h()); if (!s.p.planche) s.off = (2 * h() - 1) * REG.pas; s.vu = 0; s.clav = { on: false, veut: !!(s.clav && s.clav.veut), ly: 20, sens: 1, t: 0, v: mel(REG.clav[0], REG.clav[1], h()), lx: (h() < 0.5 ? -1 : 1) * (12 + 14 * h()) }; }
  const lieuTir = s => { const M = s.p.M[s.mi % s.p.M.length]; return marque(M[0], M[1]); };
  const gDe = p => p.g || REG.g;
  const but = s => s.p.adv ? s.adv + 1 : s.p.but;
  const enJeu = s => s.balles.reduce((a, b) => a + (!b.ok && !b.perdu ? 1 : 0), 0);
  const restants = s => s.p.balles ? s.p.balles - s.lances : Infinity;
  const estOr = s => !!(s.p.or && s.p.rack && s.dansRack === s.p.rack - 1);
  const peutTirer = s => !s.fini && !s.sonne && s.pret <= 0 && s.dep <= 0 && restants(s) > 0 && enJeu(s) < REG.vol && !(s.p.rack && s.dansRack >= s.p.rack);
  // Du glissé (lx de côté, ly vers le haut, en px) à la vitesse du ballon, et l'inverse.
  function vitesse(s, m, lx, ly) {
    ly = borne(ly - (s.dec || 0), 20, REG.lmax); const v = (REG.V0 + REG.G * ly) * Math.sqrt(gDe(s.p) / REG.g), t = borne(m.k * lx / ly, -0.8, 0.8), c = 1 / Math.hypot(1, t), h = v * m.c;
    return [h * c * (m.ux + t * m.dx), v * m.s, h * c * (m.uz + t * m.dz)];
  }
  // Le geste qui met le ballon au centre de l'arceau, là où il sera (rail et vent compris). ecart : [côté, profondeur] en mètres, pour viser ailleurs.
  function ideal(s, m, ecart, t0) {
    const g = gDe(s.p); let T = 1.1, r = null; t0 = t0 === undefined ? s.t : t0;
    for (let i = 0; i < 5; i++) {
      const q = posP(s.p, t0 + T), w = -0.5 * s.vent * T * T, x = q[0] + w - m.x, z = q[1] - m.z, a = x * m.dx + z * m.dz - (s.off || 0) + (ecart ? ecart[0] : 0), d = x * m.ux + z * m.uz + (ecart ? ecart[1] : 0.03), L = Math.hypot(a, d);
      const v = Math.sqrt(g * L * L / (2 * m.c * m.c * (L * m.tan - (REG.hp - REG.y0)))); T = L / (v * m.c); const ly = (v / Math.sqrt(g / REG.g) - REG.V0) / REG.G; r = { lx: a / d * ly / m.k, ly: ly + (s.dec || 0), T };
    }
    return r;
  }
  // L'arceau accueillant : un tir un peu à côté est ramené en partie vers l'idéal (jamais dans la zone « sans toucher », qui reste au joueur) ; l'aide s'efface de niveau en niveau.
  const ramener = (e, a) => { const v = Math.abs(e); return e - Math.sign(e) * a * borne(v - 4, 0, 14) * borne((34 - v) / 16, 0, 1); };
  const aideDe = p => Math.max(0, 0.5 - 0.045 * p.n);
  const parPlanche = (s, m) => { const j = jauge(s.p, m).pl; return j && Object.assign({}, j, { ly: j.ly + s.dec }); };
  function corriger(s, m, lx, ly) { const a = aideDe(s.p); if (!a) return [lx, ly]; const j = s.p.planche ? parPlanche(s, m) : null; let i = ideal(s, m); if (j && Math.abs(ly - j.ly) < Math.abs(ly - i.ly)) i = j; return [i.lx + ramener(lx - i.lx, a), i.ly + ramener(ly - i.ly, a)]; }
  const nouveau = (s, m, v) => ({ x: m.x + (s.off || 0) * m.dx, y: REG.y0, z: m.z + (s.off || 0) * m.dz, x0: m.x + (s.off || 0) * m.dx, z0: m.z + (s.off || 0) * m.dz, vx: v[0], vy: v[1], vz: v[2], wx: 13 * m.uz * -1, wy: 0, wz: 13 * m.ux, t: 0, ar: 0, pl: 0, cl: 0, contre: 0, ok: 0, perdu: 0, tf: 0, lent: 0, or: false, trois: m.D >= REG.trois, m });
  function lancer(s, lx, ly, duree) {
    if (!peutTirer(s) || ly < REG.lmin) return false;
    const m = lieuTir(s), presse = duree !== undefined && duree < REG.presse, hatif = s.vu < REG.hatif, de = () => (s.h() + s.h() + s.h() + s.h() - 2) * 1.732 * REG.devie; if (presse) { lx += de(); ly += de(); s.evts.push({ k: "presse" }); } else if (!hatif) [lx, ly] = corriger(s, m, lx, ly);
    const b = nouveau(s, m, vitesse(s, m, lx, ly)); b.hatif = hatif; b.or = estOr(s); b.n = ++s.lances; s.dernier = b.n; s.dansRack++; s.balles.push(b); s.pret = REG.recharge; s.parti = true; s.vise = 0; if (s.p.poss) s.poss = s.p.poss;
    for (const d of s.def) if (d.y <= 0 && d.rep <= 0) d.feinte = 0.22;          // il réagit au départ du ballon, trop tard
    preparer(s); s.evts.push({ k: "lance", b }); return true;
  }
  // Le clavier : Espace tenu, la jauge monte puis redescend ; relâché, le ballon part avec la dose et la direction du moment.
  const armer = s => { s.clav.veut = true; }, desarmer = s => { s.clav.veut = s.clav.on = false; s.clav.ly = 20; s.clav.sens = 1; s.clav.t = 0; };
  function relacher(s) { const c = s.clav, on = c.on, ly = c.ly, t = c.t; desarmer(s); return on && ly >= REG.lmin ? lancer(s, c.lx, ly) : false; }
  // La feinte : un toucher bref. Le défenseur saute presque toujours, puis se méfie si on en abuse.
  function feinter(s) { if (s.fini || !s.def.length) return false; s.parti = true; let oui = false; for (const d of s.def) if (d.y <= 0 && d.rep <= 0 && d.feinte <= 0) { if (s.h() < 0.95 - 0.35 * d.usure) { d.feinte = 0.1 + 0.05 * d.i; oui = true; } d.usure = Math.min(2, d.usure + 0.7); } s.evts.push({ k: "feinte", oui }); return oui; }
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
    const p = s.p, ay = -gDe(p); b.t += dt; b.vy += ay * dt; if (s.vent && !b.ok) b.vx += s.vent * dt; const avant = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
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
  // Le défenseur sur la route du ballon : un corps, deux bras levés, les gants joints en haut.
  function contre(s, d, b) {
    const m = lieuTir(s), X = m.x + m.ux * d.d.z + m.dx * d.q, Z = m.z + m.uz * d.d.z + m.dz * d.q, x = b.x - X, z = b.z - Z, a = x * m.dx + z * m.dz, f = x * m.ux + z * m.uz; if (Math.abs(f) > 0.45 || Math.abs(a) > 0.75) return;
    const seg = (ax, y0, y1, r) => { const cy = borne(b.y, y0 + d.y, y1 + d.y), da = a - ax, dy = b.y - cy, D = Math.sqrt(da * da + dy * dy + f * f), l = REG.r + r; if (D >= l || D < 1e-6) return; const na = da / D, ny = dy / D, nf = f / D, c = choc(b, na * m.dx + nf * m.ux, ny, na * m.dz + nf * m.uz, l - D, 0, 0, 0.35); if (c > 0.3 && !b.contre) { b.contre = 1; d.gele = 0.5; s.evts.push({ k: "contre", b }); } };
    seg(0, 0.6, 1.72, 0.26); if (d.bras > 0.5) { seg(-0.26, 1.5, 2, 0.1); seg(0.26, 1.5, 2, 0.1); seg(0, 1.95, d.d.haut, 0.2); }
  }
  function unPasDef(s, d, dt) {
    const q = d.d; d.ph += 6.2832 / q.per * dt; if (d.y <= 0 && d.gele <= 0) d.q += borne(q.amp * Math.sin(d.ph) - d.q, -1.6 * dt, 1.6 * dt); d.gele -= dt; d.usure = Math.max(0, d.usure - 0.22 * dt);
    const vise = s.vise > REG.lmin || s.clav.on && s.clav.ly > REG.lmin; d.bras += ((vise || d.y > 0 || d.feinte > 0 ? 1 : 0.25) - d.bras) * Math.min(1, 14 * dt);
    if (d.y > 0 || d.v > 0) { d.v -= gDe(s.p) * dt; d.y += d.v * dt; if (d.y <= 0) { d.y = 0; d.v = 0; d.rep = 0.55; d.tr = 0; d.rt = q.reac * (0.8 + 0.5 * s.h()); } return; }
    const sauter = () => { d.v = q.saut * Math.sqrt(gDe(s.p) / REG.g); d.y = 0.001; d.feinte = 0; s.evts.push({ k: "saute", d }); };
    if (d.rep > 0) { d.rep -= dt; return; }
    if (d.feinte > 0) { d.feinte -= dt; if (d.feinte <= 0) sauter(); return; }
    if (vise) { d.tr += dt; if (d.tr > d.rt) sauter(); } else d.tr = Math.max(0, d.tr - dt);
  }
  function marquer(s, b) {
    const st = s.st, direct = !b.ar && !b.pl && !b.cl, planche = b.pl && !b.ar && !b.cl; s.serie++; s.manques = 0; st.serie = Math.max(st.serie, s.serie); st.paniers++;
    let v = b.trois && !b.cl ? 3 : 2; const mots = []; if (direct) { v++; st.directs++; mots.push("Sans toucher"); } else if (planche) { v += s.p.planche || 1; st.planches++; mots.push("Planche"); } else if (b.cl) { st.claquettes++; mots.push("Claquette"); }
    const chaud = s.serie >= REG.chaud; if (chaud) v++; let x = 1; if (b.or) { x *= 2; mots.push("Ballon d'or"); } if (s.sonne && b.n === s.dernier) { x *= 2; st.buzzers++; mots.push("Au buzzer"); }
    v *= x; const deja = s.pts >= but(s); s.pts += v; if (s.serie % REG.cinq === 0 && !s.sonne && s.ajout < 12) { s.ajout += REG.bonusT; s.reste += REG.bonusT; s.evts.push({ k: "temps", v: REG.bonusT }); }
    s.evts.push({ k: "panier", b, v, direct, planche, chaud, mot: mots.join(", ") }); if (!deja && s.pts >= but(s) && !s.p.adv) s.evts.push({ k: "but" });
  }
  function unPas(s) {
    const dt = PAS, p = s.p; s.t += dt; if (!s.parti && s.t > (s.attente || REG.attente)) s.parti = true; s.pret -= dt; s.bloqueR -= dt;
    if (peutTirer(s)) s.vu += dt; const c = s.clav; if (c.veut && !c.on && peutTirer(s)) c.on = true; if (c.on) { c.t += dt; c.ly += c.sens * c.v * dt; if (c.ly > REG.lmax - 5) c.sens = -1; else if (c.ly < 20) c.sens = 1; }
    if (p.vent) { s.ventT -= dt; if (s.ventT <= 0) { s.ventT = 6 + 3 * s.h(); s.ventB = (s.h() < 0.65 ? -Math.sign(s.ventB) : Math.sign(s.ventB)) * p.vent * (0.45 + 0.55 * s.h()); s.evts.push({ k: "vent" }); } s.vent += (s.ventB - s.vent) * Math.min(1, 1.6 * dt); }
    if (s.dep > 0) { s.dep -= dt; if (s.dep <= 0 && s.p.poss) s.poss = p.poss; }
    for (const d of s.def) unPasDef(s, d, dt);
    if (s.parti && !s.sonne) {
      s.reste -= dt; while (s.advT.length && p.T - s.reste + s.ajout >= s.advT[0][0]) { const x = s.advT.shift(); s.adv += x[1]; s.evts.push({ k: "adverse", v: x[1] }); }
      if (p.poss && s.dep <= 0 && peutTirer(s)) { s.poss -= dt; if (s.poss <= 0) { s.poss = p.poss; s.adv += 2; s.serie = 0; s.dansRack++; s.vise = 0; s.evts.push({ k: "possession" }); } }
      if (s.reste <= 0) { s.reste = 0; s.sonne = true; s.evts.push({ k: "buzzer" }); }
    }
    for (let i = s.balles.length - 1; i >= 0; i--) {
      const b = s.balles[i]; if (!b.ok && !b.perdu && !b.contre && b.t < 0.7) for (const d of s.def) contre(s, d, b);
      if (volBalle(s, b, s.t, dt)) marquer(s, b);
      if (!b.ok && !b.perdu) {
        // Coincé entre arceau et planche, ou qui n'en finit pas de tourner : un coup de pouce, visible, en moins de deux secondes.
        const v = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz; b.lent = b.y > 2.4 && (v < 0.5 || b.t > 4.5) ? b.lent + dt : Math.max(0, b.lent - dt); if (b.lent > 0.5) { b.lent = 0; b.vz += 1.5; b.vy += 1.9; b.vx += 1.2 * (s.h() - 0.5); s.debloques++; s.evts.push({ k: "pousse", b }); }
        if (b.y < 2.15 && b.vy < 0 && b.t > 0.35 || b.t > 7) { b.perdu = 1; s.serie = 0; s.manques += b.hatif ? 2 : 1; if (s.manques >= REG.rates && !s.sonne) { s.manques = 0; s.pret = Math.max(s.pret, REG.souffle); s.evts.push({ k: "souffle" }); } s.evts.push({ k: "rate", b, contre: b.contre, air: !b.ar && !b.pl && !b.contre }); }
      } else { b.fin = (b.fin || 0) + dt; if (b.fin > 2.2) s.balles.splice(i, 1); }
    }
    // Le chariot vide : on attend la fin des ballons en l'air, puis on change de marque.
    if (p.rack && s.dansRack >= p.rack && !enJeu(s) && !s.sonne && restants(s) > 0) { s.dansRack = 0; const a = s.mi; s.mi = (s.mi + 1) % p.M.length; s.dep = p.M.length > 1 ? REG.dep : 0.1; s.pret = Math.max(s.pret, 0.1); if (a !== s.mi) { preparer(s); s.evts.push({ k: "marque" }); } }
    if (!enJeu(s) && (s.sonne || restants(s) <= 0)) { s.fini = true; s.reussi = s.pts >= but(s); }
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score (en match, contre le total que l'adversaire aura au buzzer) : l'échelle commune quand l'objectif est tout juste atteint, le triple pour une partie exceptionnelle, par dizaines.
  function score(s) { const b = s.p.adv ? Math.max(s.p.adv, s.adv) + 1 : s.p.but, c = 1000 * s.p.coef, exc = Math.max(b + 12, s.p.exc); let u = s.pts < b ? s.pts / b : 1 + 2 * (s.pts - b) / (exc - b); return Math.round(Math.min(3, u) * c / 10) * 10; }
  // Un ballon essayé « de tête », sans défenseur : 3 sans toucher, 2 par la planche seule, 1 avec l'arceau, 0 raté.
  function essayer(p, m, lx, ly) { const f = { p, vent: 0, evts: [] }, b = nouveau(f, m, vitesse(f, m, lx, ly)); for (let i = 0; i < 960 && !(b.y < 2.4 && b.vy < 0 && b.t > 0.4); i++) { if (volBalle(f, b, 0, PAS)) return b.ar ? 1 : b.pl ? 2 : 3; } return 0; }
  // La jauge d'une marque, panier au repos : demi-largeurs de la zone « sans toucher » (d0, d1) et de la zone « ça rentre » (r0, r1), en px autour de l'idéal.
  const JAUGES = new Map();
  function jauge(p, m) {
    const cle = [m.phi, m.D, p.R, p.g, p.froid, p.planche].join("/"); let q = JAUGES.get(cle); if (q) return q; const f = Object.assign({}, p, { rail: null }), i = ideal({ p: f, vent: 0, t: 0 }, m); q = { d0: 0, d1: 0, r0: 0, r1: 0, pl: null };
    for (let k = 1; k < 34; k++) if (essayer(f, m, 0, i.ly - k) === 3) q.d0 = k; else break; for (let k = 1; k < 34; k++) if (essayer(f, m, 0, i.ly + k) === 3) q.d1 = k; else break;
    q.r0 = q.d0; q.r1 = q.d1; for (let k = q.d0 + 1; k < 34; k++) if (essayer(f, m, 0, i.ly - k)) q.r0 = k; else break; for (let k = q.d1 + 1; k < 34; k++) if (essayer(f, m, 0, i.ly + k)) q.r1 = k; else break;
    // La planche : le geste au cœur de la plus grande zone de paniers par la planche seule.
    if (p.planche) { const L = []; for (let a = -34; a <= 34; a += 2) for (let l = 4; l <= 60; l += 2) if (essayer(f, m, i.lx + a, i.ly + l) === 2) L.push([a, l]); let best = 0; for (const x of L) { const v = L.reduce((n, y) => n + Math.max(0, 9 - Math.hypot(x[0] - y[0], x[1] - y[1])), 0); if (v > best) { best = v; q.pl = { lx: i.lx + x[0], ly: i.ly + x[1] }; } } if (q.pl) { let a = 0, b = 0; while (a < 18 && essayer(f, m, q.pl.lx, q.pl.ly - a - 1) === 2) a++; while (b < 18 && essayer(f, m, q.pl.lx, q.pl.ly + b + 1) === 2) b++; q.pl.d0 = a; q.pl.d1 = b; } }
    JAUGES.set(cle, q); return q;
  }
  const coeur = { REG, NIV, DUR, PAS, plan, marque, posP, creer, lieuTir, vitesse, ideal, lancer, feinter, claquer, claquable, peutTirer, enJeu, estOr, unPas, pas, score, but, essayer, jauge, gDe, aideDe, corriger, parPlanche, armer, desarmer, relacher, claquerTouche };

  /* ================= Le dessin et les commandes (navigateur seulement) ================= */
  const ICI = (typeof document !== "undefined" && document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  // Teinte d'une couleur #rrggbb : v < 0 assombrit, v > 0 éclaircit.
  const TEINTES = new Map();
  const teinte = (c, v) => { const k = c + v; let q = TEINTES.get(k); if (q) return q; const n = c[0] === "#" ? parseInt(c.slice(1), 16) : c.match(/\d+/g).reduce((s, x) => s * 256 + +x, 0), f = x => Math.round(v < 0 ? x * (1 + v) : x + (255 - x) * v); q = "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")"; if (TEINTES.size > 900) TEINTES.clear(); TEINTES.set(k, q); return q; };
  const voile = (c, a) => { const n = parseInt(c.slice(1), 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };
  // L'espace vu : une caméra derrière le tireur, tournée vers le panier. Les verticales restent verticales (chambre d'architecte).
  function espace(ctx0) {
    const E = { g: ctx0, phi: 0, D: 4, F: 560, X: 0, Z: 0, co: 1, si: 0 };
    E.regler = (phi, D) => { E.phi = phi; E.D = D; E.F = 560 * Math.pow((D + REG.rec) / 7.2, 0.6); E.si = Math.sin(phi); E.co = Math.cos(phi); E.X = (D + REG.rec) * E.si; E.Z = (D + REG.rec) * E.co; };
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
    E.ciel = (...p) => { const g = E.g, q = g.createLinearGradient(0, 0, 0, REG.cy + 4); for (let i = 0; i < p.length; i += 2) q.addColorStop(p[i], p[i + 1]); g.fillStyle = q; g.fillRect(-20, -20, W + 40, H + 40); };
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
    const g = E.g; g.fillStyle = "#07021C"; g.fillRect(-20, -20, W + 40, H + 40); E.poly([[-24, 0, -20], [24, 0, -20], [24, 13, -20], [-24, 13, -20]], E.lin([0, 0, -20], [0, 13, -20], 0, o.fond, 1, "#07021C"));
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


  /* ================= La partie ================= */
  function jouer(el, opt) {
    const n = opt.niveau || 0, mem = opt.memoire || {}, s = creer(n, Math.floor(Math.random() * 1e9), mem), p = s.p, LI = LIEUX[p.lieu], { cv, ctx, liberer } = monter(el, H);
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le basket du pilulier, niveau " + (n + 1) + ", " + p.titre + ". " + p.objectif + ". Glissez vers le haut puis lâchez : la longueur donne la dose, la direction donne l'angle. Au clavier : flèches gauche et droite pour viser, Espace tenu pour doser et relâché pour tirer, F pour feinter, R pour reprendre le ballon au rebond quand il plafonne.");
    const mm = q => typeof matchMedia === "function" && matchMedia(q).matches, calme = mm("(prefers-reduced-motion: reduce)"), tactile = mm("(pointer: coarse)");
    chargerLogo();
    // Le chrono attend le premier geste (vingt secondes au plus, pour qu'une partie finisse toujours).
    s.attente = 20; const premierGeste = () => { s.attente = Math.min(s.attente, s.t + REG.attente); };
    const E = espace(ctx); let offAv = 0, avant = 0, lents = 0, allege = false, clos = false, minuterie = 0, fiche = !!opt.fiche, ficheT = 0, horl = 0, direct = -1, tFin = 0, zoom = 1, m0 = lieuTir(s), cam = [m0.phi, m0.D], de = cam.slice(), tremble = 0, pan = 0, panC = Y, eclat = 0, eclatC = Y, dernierEclat = -9, main = 1, arme = 0, conseilT = 0, affAdv = 0;
    const parts = [], bulles = [], etats = new WeakMap(), traine = []; E.regler(cam[0], cam[1]);

    /* ----- le décor en réserve ----- */
    const reserve = document.createElement("canvas"), rg = reserve.getContext("2d"); let cle = "";
    function decor() {
      const k = cam[0].toFixed(4) + "/" + cam[1].toFixed(3) + "/" + cv.width, bouge = s.dep > 0 && p.M.length > 1 && !allege; ctx.fillStyle = "#1B0E44"; ctx.fillRect(-20, -20, W + 40, H + 40);   // fond plein à chaque image : un décor purgé par le navigateur ne laisse pas de traînées
      if (bouge) { E.g = ctx; LI.peindre(E); cle = ""; return; }
      if (k !== cle) { reserve.width = cv.width; reserve.height = cv.height; rg.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); E.g = rg; LI.peindre(E); marques(rg); E.g = ctx; cle = k; } ctx.drawImage(reserve, 0, 0, W, H);
    }
    function marques() { if (p.M.length < 2) return; p.M.forEach((M, i) => { const q = marque(M[0], M[1]); if (E.prof(q.x, q.z) < 2.75) return; E.disque(q.x, q.z, 0.34, "rgba(255,251,242,.85)", 0.003); E.disque(q.x, q.z, 0.27, i === s.mi ? O : "#4A2DA0", 0.004); }); }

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
    const dArceau = (devant, u) => cerceau(E, p.R, u, devant, s.serie >= REG.chaud, calme ? 0 : tremble * 0.02 * Math.sin(horl * 70));
    // Le panneau et son pied : un chariot quand il roule, des propulseurs en orbite.
    let cible = null, cibleM = null;
    function planche(u) {
      const x0 = u[0] - REG.ph, x1 = u[0] + REG.ph, y0 = REG.pb, y1 = REG.pt, z = u[1] - p.R - 0.15, g = ctx, zz = z + 0.002;
      panneau(E, LI, p.R, u); const cadre = cadreDe(E, zz);
      // Le cadre lumineux : il s'allume au panier, rougit au buzzer.
      if (pan > 0.02 || s.sonne) { const c = s.sonne && pan <= 0.3 ? "#FF3B2E" : panC, a = s.sonne ? Math.max(0.85, pan) : pan; g.save(); g.globalAlpha = a; cadre(x0 - 0.01, x1 + 0.01, y0 - 0.01, y1 + 0.01, 0.05, c); g.restore(); E.halo(u[0], 3.4, z, 1.7, c, 0.5 * a); }
      // Par la planche : la cible, au point d'impact du bon rebond.
      if (p.planche && !s.dep) { const M = lieuTir(s); if (cibleM !== M) { cibleM = M; const J = jauge(p, M).pl, f = { p, vent: 0, evts: [] }, b = J && nouveau(f, M, vitesse(f, M, J.lx, J.ly)); cible = null; for (let i = 0; b && i < 700; i++) { volBalle(f, b, 0, PAS); if (b.pl) { cible = [b.x, b.y]; break; } } } if (cible) { const q = E.P(cible[0], cible[1], zz), k = q[2] * (1 + (calme ? 0 : 0.08 * Math.sin(horl * 4))); for (const [r, c] of [[0.17, "#2F7FD0"], [0.115, C], [0.06, "#2F7FD0"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(q[0], q[1], r * k * Math.max(0.35, E.co), r * k, 0, 0, 6.3); g.fill(); } } }
      for (const b of s.balles) { const d = b.z - z; if (d > 0 && d < 1.3 && Math.abs(b.x - u[0]) < 1 && b.y > y0 - 0.1 && b.y < y1 + 0.2) { const q = E.P(borne(b.x + 0.12 * d, x0, x1), borne(b.y - 0.2 * d, y0, y1), zz), r = REG.r * (1 + d) * q[2]; g.fillStyle = "rgba(20,4,60," + 0.3 * (1 - d / 1.3) + ")"; g.beginPath(); g.ellipse(q[0], q[1], r * Math.max(0.35, E.co), r, 0, 0, 6.3); g.fill(); } }
    }

    /* ----- le ballon : une vraie sphère qui tourne, ses coutures et le logo de la pharmacotechnie sur deux faces ----- */
    const orient = b => { let o = etats.get(b); if (!o) { const m = b.m || lieuTir(s), a = m.phi; o = [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)]; etats.set(b, o); } return o; };
    function tourner(b, dt) { const o = orient(b), w = Math.hypot(b.wx, b.wy, b.wz); if (w < 0.01) return; const a = Math.min(1.2, w * dt), c = Math.cos(a), q = Math.sin(a), x = b.wx / w, y = b.wy / w, z = b.wz / w, t = 1 - c, R1 = [t * x * x + c, t * x * y - q * z, t * x * z + q * y, t * x * y + q * z, t * y * y + c, t * y * z - q * x, t * x * z - q * y, t * y * z + q * x, t * z * z + c], N1 = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) N1.push(R1[i * 3] * o[j] + R1[i * 3 + 1] * o[3 + j] + R1[i * 3 + 2] * o[6 + j]); etats.set(b, N1); }
    const sphere = (x, y, r, o, dore, alpha) => boule(E, LI.ton, p.froid, x, y, r, o, dore, alpha);
    function dBalle(b) { const q = E.P(b.x, b.y, b.z); if (q[3] < 0.8) return; if (b.t < 0.2 && !b.cl) q[2] *= mel(1.32, 1, b.t / 0.2); const a = b.ok || b.perdu ? borne((2.2 - (b.fin || 0)) * 2, 0, 1) : 1, r = REG.r * q[2]; if (b.feu && !b.perdu && !calme) { const g = ctx.createRadialGradient(q[0], q[1], r * 0.6, q[0], q[1], r * 2.3); g.addColorStop(0, "rgba(255,190,80,.6)"); g.addColorStop(1, "rgba(255,90,20,0)"); ctx.fillStyle = g; ctx.fillRect(q[0] - r * 2.4, q[1] - r * 2.4, r * 4.8, r * 4.8); } sphere(q[0], q[1], r, orient(b), b.or, a);
      if (claquable(b) && b.y > 2.4) { ctx.strokeStyle = "#7BE0B0"; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(q[0], q[1], r + 9 + (calme ? 0 : 2 * Math.sin(horl * 12)), 0, 6.3); ctx.stroke(); ctx.setLineDash([]); } }

    /* ----- le défenseur : une gélule géante, gants levés ----- */
    const dDef = d => { const m = lieuTir(s); gelule(E, E.P(m.x + m.ux * d.d.z + m.dx * d.q, d.y, m.z + m.uz * d.d.z + m.dz * d.q), d); };

    /* ----- les mains du préparateur, gantées, de part et d'autre du ballon tenu ----- */
    function mains(pret) {
      const g = ctx, F = E.F / REG.rec, r = REG.r * F * 1.32, x = 180 + F * (pret ? s.off : offAv), y0 = REG.cy + (REG.hc - REG.y0) * F, tir = main < 0 ? Math.sin(-main * 3.1416) : 0, y = pret ? y0 + 6 + arme * 12 + (1 - doux(main)) * 170 : y0 + 60 - 120 * tir; if (!pret && tir <= 0) return;
      const os = (L, c, w) => { for (const [K, l] of [["#1B0550", w + 3], [c, w]]) { g.strokeStyle = K; g.lineWidth = l; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(...L[0]); L.length > 2 ? g.quadraticCurveTo(...L[1], ...L[2]) : g.lineTo(...L[1]); g.stroke(); } };
      for (const e of [-1, 1]) {
        const X = x + e * (pret ? r * 1.02 : r * 1.1), Y1 = y + r * (pret ? 0.5 : 0.2);                                                             // le poignet, sous le flanc du ballon
        os([[x + e * 122, H + 46], [X + e * 30, Y1 + 62], [X + e * 9, Y1 + 30]], "#F2EEFA", 34); g.strokeStyle = "rgba(120,100,170,.32)"; g.lineWidth = 9; g.beginPath(); g.moveTo(x + e * 131, H + 46); g.quadraticCurveTo(X + e * 40, Y1 + 64, X + e * 18, Y1 + 34); g.stroke(); os([[X + e * 12, Y1 + 34], [X + e * 5, Y1 + 20]], "#5A48C0", 28);
        for (let i = 3; i >= 0; i--) { const a = (pret ? [-0.95, -0.55, -0.16, 0.2] : [-1.5, -1.25, -1, -0.75])[i], R1 = r * (pret ? 1.1 : 1.35), f = pret ? [x + e * Math.cos(a) * R1, y + Math.sin(a) * R1] : [X + e * Math.cos(a) * 34, Y1 + Math.sin(a) * 40]; os([[X + e * 3, Y1 + 8], [pret ? x + e * R1 * 1.22 : (X + f[0]) / 2 + e * 5, (Y1 + f[1]) / 2], f], i % 2 ? "#7B6BE0" : "#8778E8", 10.5); g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo((X + f[0]) / 2 + e * 4, (Y1 + f[1]) / 2); g.lineTo(f[0] + e * 1.5, f[1]); g.stroke(); }
        g.fillStyle = "#7B6BE0"; g.strokeStyle = "#1B0550"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(X + e * 1, Y1 + 11, 15, 17, e * -0.5, 0, 6.3); g.fill(); g.stroke();
      }
      if (pret) { sphere(x, y, r * (1 + 0.05 * arme), tenue(0.2 + 0.3 * arme), estOr(s)); for (const e of [-1, 1]) os([[x + e * r * 1.02, y + r * 0.86], [x + e * r * 0.72, y + r * 1.02], [x + e * r * 0.36, y + r * 0.66]], "#8778E8", 11.5); }
    }
    // Le ballon tenu : le logo face au joueur, un peu basculé vers l'arrière quand il arme son tir.
    const tenue = a => tenir(E, a);

    /* ----- la visée et la jauge ----- */
    let depart = null, hist = [], vise = null, clavier = false; const tc = {};
    function trajectoire() {
      if (!peutTirer(s)) return; const m = lieuTir(s);
      if (clavier) { const i = ideal(s, m).ly, a = Math.atan2(s.clav.lx, i), F = E.F / REG.rec, x = 180 + s.off * F, y = REG.cy + (REG.hc - REG.y0) * F, g = ctx; g.save(); g.translate(x, y); g.rotate(a); g.lineCap = "round"; for (const [c, l] of [["rgba(27,5,80,.85)", 7], [Y, 3.4]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -84); g.moveTo(-6, -76); g.lineTo(0, -85); g.lineTo(6, -76); g.stroke(); } g.restore(); }
      if (!vise || vise.ly < REG.lmin || depart && performance.now() - depart[2] < REG.presse * 1000) return; const [a, b] = corriger(s, m, vise.lx, vise.ly), v = vitesse(s, m, a, b), G1 = gDe(p), T = ideal(s, m).T * p.ap, k = 15; for (let i = 2; i <= k; i++) { const t = T * i / k, x = m.x + s.off * m.dx + v[0] * t + 0.5 * s.vent * t * t, y = REG.y0 + v[1] * t - 0.5 * G1 * t * t, z = m.z + s.off * m.dz + v[2] * t, q = E.P(x, y, z), r = Math.max(1.4, 0.034 * q[2]), al = 1 - 0.75 * i / k; ctx.fillStyle = "rgba(38,7,109," + al * 0.6 + ")"; ctx.beginPath(); ctx.arc(q[0], q[1] + 1, r + 1.2, 0, 6.3); ctx.fill(); ctx.fillStyle = "rgba(255,238,150," + al + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.3); ctx.fill(); const o = E.P(x, 0, z); if (o[1] < H) { ctx.fillStyle = "rgba(20,4,60," + al * 0.3 + ")"; ctx.beginPath(); ctx.ellipse(o[0], o[1], r * 1.3, r * 0.5, 0, 0, 6.3); ctx.fill(); } }
    }
    const JX = 333, JB = 572, JH = 226, yJ = ly => JB - (borne(ly, 20, REG.lmax) - 20) / (REG.lmax - 20) * JH;
    function dJauge() {
      const g = ctx, m = lieuTir(s), pret = peutTirer(s); g.save(); g.lineJoin = "round"; g.fillStyle = "rgba(20,6,60,.72)"; g.beginPath(); g.roundRect(JX - 21, JB - JH - 30, 42, JH + 62, 16); g.fill(); g.fillStyle = "rgba(235,242,255,.24)"; g.beginPath(); g.roundRect(JX - 9, JB - JH - 6, 18, JH + 12, 7); g.fill();
      const zone = (a, b, c) => { const h = yJ(a) - yJ(b); g.fillStyle = c; g.fillRect(JX - 9, yJ(b), 18, h); }; let bon = 0; const ly = vise ? vise.ly : 0;
      const visible = !p.muette || s.vu < REG.bref; if (visible) { const i = ideal(s, m), J = Object.assign({}, jauge(p, m), { pl: p.planche ? parPlanche(s, m) : null }), a = aideDe(p), el = r => r > 4 ? 4 + (r - 4) / (1 - a) : r; zone(i.ly - el(J.r0), i.ly + el(J.r1), "rgba(123,224,176,.42)"); zone(i.ly - J.d0, i.ly + J.d1, "#4CF09A"); if (J.pl) { zone(J.pl.ly - el(J.pl.d0), J.pl.ly + el(J.pl.d1), "#5AA8FF"); if (Math.abs(ly - J.pl.ly) < 7) bon = 2; } if (ly > i.ly - J.d0 && ly < i.ly + J.d1) bon = 1; } else { g.fillStyle = "rgba(255,251,242,.5)"; for (let k = 0; k < 4; k++) texte(g, "?", JX, JB - 34 - k * 52, 13, "rgba(255,251,242,.55)"); }
      if (ly > 20) { const y = yJ(ly); g.fillStyle = "rgba(185,166,240,.6)"; g.beginPath(); g.roundRect(JX - 5, y, 10, JB - y + 3, 4); g.fill(); g.fillStyle = bon === 1 ? "#4CF09A" : bon === 2 ? "#8FC7FF" : Y; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.roundRect(JX - 14, y - 3.5, 28, 7, 3.5); g.fill(); g.stroke(); }
      g.strokeStyle = "rgba(255,251,242,.6)"; g.lineWidth = 1; g.beginPath(); for (let v = 20; v <= REG.lmax; v += 24.5) { g.moveTo(JX + 9, yJ(v)); g.lineTo(JX + 14, yJ(v)); } g.stroke(); g.strokeStyle = bon ? "#4CF09A" : "rgba(255,251,242,.75)"; g.lineWidth = bon ? 2.4 : 1.4; g.beginPath(); g.roundRect(JX - 9, JB - JH - 6, 18, JH + 12, 7); g.stroke(); texte(g, "DOSE", JX, JB - JH - 17, 9.5, C); texte(g, pret ? "prêt" : s.pret > 1 ? Math.ceil(s.pret) + " s" : "…", JX, JB + 19, 9.5, pret ? "#7BE0B0" : "rgba(255,251,242,.6)"); g.restore();
    }
    // Le chariot de ballons, à gauche ; le vent, sous le tableau.
    function dChariot() {
      const g = ctx; if (p.rack) { const n1 = p.rack - s.dansRack, h = p.rack * 21 + 14; g.fillStyle = "rgba(20,6,60,.66)"; g.beginPath(); g.roundRect(8, 584 - h, 30, h, 13); g.fill(); for (let i = 0; i < p.rack; i++) { const y = 584 - 17 - i * 21, or = p.or && i === 0; if (i < n1) sphere(23, y, 8.6, tenue(0.2), or); else { g.strokeStyle = "rgba(255,251,242,.3)"; g.lineWidth = 1.2; g.beginPath(); g.arc(23, y, 7.5, 0, 6.3); g.stroke(); } } if (p.balles) texte(g, restants(s) + "", 23, 584 - h - 10, 13, C); }
      if (p.vent) { const v = s.vent / 1.5, x = 180, y = 72; g.fillStyle = "rgba(20,6,60,.72)"; g.beginPath(); g.roundRect(x - 62, y - 11, 124, 22, 11); g.fill(); texte(g, "vent", x - 38, y + 0.5, 11, C); const l = borne(v, -1.2, 1.2) * 30, X = x + 18; g.strokeStyle = g.fillStyle = Math.abs(v) > 0.75 ? O : "#8FC7E8"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(X - l * 0.8, y); g.lineTo(X + l * 0.6, y); g.stroke(); const e = Math.sign(l); g.beginPath(); g.moveTo(X + l * 0.6 + 9 * e, y); g.lineTo(X + l * 0.6 - e, y - 6); g.lineTo(X + l * 0.6 - e, y + 6); g.fill(); }
      if (p.poss && s.parti && !s.sonne) { const u = borne(s.poss / p.poss, 0, 1), x = 28, y = 80; g.fillStyle = "rgba(20,6,60,.8)"; g.beginPath(); g.arc(x, y, 18, 0, 6.3); g.fill(); g.strokeStyle = s.poss < 2.5 ? O : "#8FC7E8"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, 14.5, -1.571, -1.571 + 6.283 * u); g.stroke(); texte(g, Math.ceil(Math.max(0, s.poss)) + "", x, y + 0.5, 14, s.poss < 2.5 ? O : C); }
    }

    /* ----- le tableau d'affichage ----- */
    function tableau() {
      const g = ctx, q = g.createLinearGradient(0, 0, 0, 54); q.addColorStop(0, "#1A0650"); q.addColorStop(1, "#0E0230"); g.fillStyle = q; g.beginPath(); g.roundRect(-4, -10, W + 8, 64, 14); g.fill(); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(0, 0, W, 16); const b = but(s), ok = s.pts >= b;
      const boite = (x, w) => { g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.roundRect(x, 5, w, 32, 7); g.fill(); }; boite(7, 122); boite(136, 88); boite(231, 122);
      if (p.adv) { texte(g, "VOUS", 14, 13, 8.5, "rgba(255,251,242,.7)", "left"); texte(g, s.pts + "", 14, 27, 19, ok ? "#7BE0B0" : Y, "left"); texte(g, "EUX", 122, 13, 8.5, "rgba(255,251,242,.7)", "right"); texte(g, s.adv + "", 122, 27, 19, affAdv > 0 ? "#FF7A5A" : C, "right"); texte(g, ":", 68, 25, 16, C); }
      else { texte(g, "POINTS", 14, 13, 8.5, "rgba(255,251,242,.7)", "left"); texte(g, s.pts + "", 14, 27, 19, ok ? "#7BE0B0" : Y, "left"); texte(g, "sur " + b, 122, 27, 13, C, "right"); }
      const sec = Math.max(0, s.reste), al = sec < 10 && s.parti; texte(g, s.sonne ? "BUZZER" : sec < 10 ? sec.toFixed(1).replace(".", ",") : Math.ceil(sec) + " s", 180, 22, s.sonne ? 16 : 23, al ? "#FF7A5A" : C);
      const chaud = s.serie >= REG.chaud; texte(g, chaud ? "MAIN CHAUDE" : "SÉRIE", 238, 13, 8.5, chaud ? "#FFB347" : "rgba(255,251,242,.7)", "left"); texte(g, s.serie + "", 346, 22, 19, chaud ? "#FFB347" : C, "right"); for (let i = 0; i < 5; i++) { const on = s.serie && (s.serie - 1) % 5 >= i, x = 244 + i * 15, y = 28; g.fillStyle = on ? chaud ? "#FF8A2A" : Y : "rgba(255,251,242,.2)"; g.beginPath(); g.moveTo(x, y - 7); g.quadraticCurveTo(x + 7, y + 1, x, y + 5); g.quadraticCurveTo(x - 7, y + 1, x, y - 7); g.fill(); }
      // La marge : la barre va jusqu'à la partie exceptionnelle, le trait dit l'objectif.
      const b2 = p.adv ? Math.max(p.adv, s.adv) + 1 : b, M = Math.max(p.exc, b2 + 12), uB = 0.34, u = s.pts < b2 ? uB * s.pts / b2 : uB + (1 - uB) * Math.min(1, (s.pts - b2) / (M - b2)); g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.roundRect(8, 42, 344, 6, 3); g.fill(); if (u > 0) { g.fillStyle = s.pts >= b2 ? "#5CE0A0" : Y; g.beginPath(); g.roundRect(8, 42, Math.max(6, 344 * u), 6, 3); g.fill(); } g.fillStyle = C; g.fillRect(8 + 344 * uB - 1, 40, 2, 10);
    }

    /* ----- étincelles, mots, messages ----- */
    const gerbe = (x, y, k, v, tons) => { if (calme) return; for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, w = v * (0.35 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w - v * 0.35, t: 0, d: 0.7 + Math.random() * 0.5, r: Math.random() * 6, w: (Math.random() - 0.5) * 12, c: (tons || FETE)[i % (tons || FETE).length], f: i % 3 }); } if (parts.length > 140) parts.splice(0, parts.length - 140); };
    const bulle = (x, y, t, c, px) => { bulles.push({ x: borne(x, 70, W - 80), y, t: 0, m: t, c: c || Y, px: px || 16 }); if (bulles.length > 5) bulles.shift(); };
    const illuminer = (c, a) => { pan = 1; panC = c; if (!calme && horl - dernierEclat > 0.4) { dernierEclat = horl; eclat = a; eclatC = c; } };      // jamais plus de trois éclats par seconde
    const ecran = b => E.P(b.x, b.y, b.z);
    const JOUE = {
      lance: e => { const M = e.b.m; offAv = (e.b.x0 - M.x) * M.dx + (e.b.z0 - M.z) * M.dz; vib("tic"); main = -0.001; e.b.feu = s.serie >= REG.chaud; }, presse: () => bulle(180, 440, "Trop pressé : tir dévié", "#FF9A7A", 15), souffle: () => { bulle(180, 410, "On ramasse les ballons, sans se presser", "#8FC7E8", 15); }, feinte: e => { main = 1; arme = 1; bulle(180, 470, e.oui ? "Feinte !" : "Il se méfie", e.oui ? "#7BE0B0" : O, 15); vib("tic"); }, saute: () => vib("tic"),
      planche: e => { if (e.v > 2) vib("tic"); const q = ecran(e.b); gerbe(q[0], q[1], 4, 60, [C]); }, arceau: e => { if (e.v > 1) vib("tic"); if (e.v > 1.6) tremble = Math.min(1, e.v / 5); }, sol: () => {},
      contre: e => { const q = ecran(e.b); bulle(q[0], q[1] - 20, "Contré !", "#FF7A5A", 18); vib("rate"); gerbe(q[0], q[1], 8, 110, [C, O]); }, claque: e => { const q = ecran(e.b); bulle(q[0], q[1] - 24, "Claquette", "#7BE0B0", 15); vib("coup"); gerbe(q[0], q[1], 10, 110, ["#7BE0B0", C]); }, pousse: e => { const q = ecran(e.b); bulle(q[0], q[1] - 20, "Un coup de balai", C, 13); },
      panier: e => { const q = ecran(e.b), c = e.b.or ? "#FFD860" : e.direct ? "#7BE0B0" : e.planche ? "#8FC7FF" : Y; bulle(q[0], q[1] - 46, "+ " + e.v, c, 27); if (e.mot) bulle(q[0], q[1] - 22, e.mot, C, 14); gerbe(q[0], q[1] + 12, 12 + (e.direct ? 12 : 0) + (e.b.or ? 14 : 0) + Math.min(12, s.serie * 2), 170 + 12 * Math.min(8, s.serie)); illuminer(c, e.direct || e.b.or ? 0.9 : 0.55); vib(e.direct || e.b.or ? "bravo" : "ok"); if (s.serie === REG.chaud) bulle(180, 150, "Main chaude : + 1 par panier", "#FFB347", 16); },
      temps: e => bulle(180, 86, "+ " + e.v + " s", "#8FC7E8", 20), but: () => { bulle(180, 178, "Objectif atteint : tout compte encore", "#7BE0B0", 15); vib("bravo"); }, rate: e => { if (e.air && !e.contre) { const q = ecran(e.b); bulle(q[0], q[1], "À côté", "#FFD0C0", 13); } },
      adverse: e => { affAdv = 1.2; bulle(96, 84, "Eux : + " + e.v, "#FF9A7A", 14); }, possession: () => { bulle(180, 440, "Trop tard : ballon rendu", "#FF7A5A", 15); vib("rate"); vise = null; depart = null; }, vent: () => bulle(180, 100, "Le vent tourne", "#8FC7E8", 13), buzzer: () => { vib("boum"); pan = 1; panC = "#FF3B2E"; }, marque: () => { de = cam.slice(); vise = null; depart = null; },
    };

    /* ----- la fiche : le jeu en quatre lignes ----- */
    function dFiche() {
      const g = ctx; g.fillStyle = "rgba(12,3,48,.74)"; g.fillRect(-20, -20, W + 40, H + 40); trait(g, 3); g.fillStyle = C; g.beginPath(); g.roundRect(20, 62, 320, 500, 22); g.fill(); g.stroke(); texte(g, "Le basket du pilulier", 180, 92, 21, N);
      const L = [["Le geste", tactile ? "Glissez vers le haut, puis lâchez" : "Glissez à la souris ; ou tenez Espace", O], ["La dose", "Lâchez dans le vert : il bouge à chaque ballon", G], ["Les points", "Panier 2, de loin 3 ; sans toucher : + 1", Y], ["La main chaude", "Dès 3 d'affilée : + 1 ; tous les 5 : + 3 s", "#FF9A4A"], ["Le rebond", tactile ? "Raté ? Touchez le ballon cerclé de vert" : "Raté ? Cliquez le ballon cerclé (ou R)", V]];
      L.forEach(([a, b, c], i) => { const y = 142 + i * 71; g.save(); g.fillStyle = c; g.strokeStyle = N; g.lineWidth = 2; g.beginPath(); g.arc(60, y, 27, 0, 6.3); g.fill(); g.stroke(); g.translate(60, y); const u = calme ? 0.6 : (horl * 0.7) % 1; g.lineCap = "round";
        if (i === 0) { sphere(0, 11 - 14 * doux(u * 1.3), 9, tenue(0.2)); g.strokeStyle = N; g.lineWidth = 2.6; g.beginPath(); g.moveTo(15, 12); g.lineTo(15, -10); g.moveTo(10, -5); g.lineTo(15, -11); g.lineTo(20, -5); g.stroke(); } else if (i === 1) { g.fillStyle = C; g.beginPath(); g.roundRect(-6, -19, 12, 38, 5); g.fill(); g.fillStyle = "#4CF09A"; g.fillRect(-6, -9, 12, 9); g.stroke(); g.fillStyle = N; g.fillRect(-11, 16 - 21 * Math.min(1, u * 1.4), 22, 4); } else if (i === 2) { g.strokeStyle = "#D85A20"; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 1, 17, 6, 0, 0, 6.3); g.stroke(); sphere(0, -13 + 17 * u, 8, tenue(u * 3)); g.strokeStyle = "#D85A20"; g.beginPath(); g.ellipse(0, 1, 17, 6, 0, 0, 3.15); g.stroke(); } else if (i === 3) { g.fillStyle = "#D8402B"; g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(18, 0, 9, 14); g.quadraticCurveTo(0, 22, -9, 14); g.quadraticCurveTo(-18, 0, 0, -20); g.fill(); g.fillStyle = Y; g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(9, 7, 0, 15); g.quadraticCurveTo(-9, 7, 0, -5); g.fill(); } else { sphere(0, 0, 10, tenue(0.2)); g.strokeStyle = "#1E7A54"; g.lineWidth = 2.6; g.setLineDash([5, 4]); g.beginPath(); g.arc(0, 0, 18, 0, 6.3); g.stroke(); g.setLineDash([]); }
        g.restore(); texte(g, a, 100, y - 11, 16.5, N, "left"); g.font = "800 12.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; g.fillStyle = "#4A3A86"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(b, 100, y + 11, 230); });
      g.fillStyle = N; g.beginPath(); g.roundRect(70, 502, 220, 42, 21); g.fill(); texte(g, ficheT < 0.6 ? "…" : tactile ? "Touchez pour jouer" : "Cliquez pour jouer", 180, 524, 16.5, Y);
    }

    /* ----- les commandes ----- */
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const passerFiche = () => { if (fiche && ficheT > 0.6) { fiche = false; vib("ok"); } };
    // Le doigt qui se lève glisse toujours un peu : on retient la visée d'il y a un vingtième de seconde.
    const retenue = () => { const t = performance.now(); let q = hist[hist.length - 1]; for (let i = hist.length - 1; i >= 0; i--) { q = hist[i]; if (t - q[0] > 45) break; } return q; };
    const mesurer = (x, y) => { vise = { lx: x - depart[0], ly: depart[1] - y }; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (_) {} if (fiche) return passerFiche(); if (clos || depart) return; premierGeste(); clavier = false; const q = pos(e); depart = [q[0], q[1], performance.now(), e.pointerId]; hist = [[depart[2], q[0], q[1]]]; vise = { lx: 0, ly: 0 }; };
    const glisse = e => { if (!depart || e.pointerId !== depart[3]) return; e.preventDefault(); const q = pos(e); hist.push([performance.now(), q[0], q[1]]); if (hist.length > 40) hist.shift(); mesurer(q[0], q[1]); };
    const reprendre = (x, y, rayon) => { let best = null, bd = rayon; for (const b of s.balles) if (claquable(b)) { const q = ecran(b), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = b; } } if (!best) return false; claquer(s, best, borne((bd - 10) / 40, 0, 1)); return true; };
    const lacher = e => { if (!depart || e.pointerId !== depart[3]) return; const q = pos(e), d0 = depart, court = performance.now() - d0[2] < 260 && Math.hypot(q[0] - d0[0], q[1] - d0[1]) < 14; if (court) { depart = vise = null; if (!clos && !reprendre(q[0], q[1], 58)) feinter(s); return; } hist.push([performance.now(), q[0], q[1]]); const r = retenue(); mesurer(r[1], r[2]); if (!clos && vise.ly >= REG.lmin) lancer(s, vise.lx, vise.ly, (performance.now() - d0[2]) / 1000); depart = vise = null; };
    const annule = e => { if (depart && e.pointerId === depart[3]) depart = vise = null; };
    const FL = { ArrowLeft: 1, ArrowRight: 1 };
    const enfonce = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target && e.target.tagName || "")) return; const k = e.key, tir = k === " " || k === "Enter"; if (!tir && !FL[k] && !/^[fFrR]$/.test(k)) return; e.preventDefault(); if (fiche) { if (!e.repeat) passerFiche(); return; } if (clos) return; premierGeste(); if (FL[k]) { clavier = true; if (!tc[k]) { tc[k] = 0.0001; s.clav.lx += k === "ArrowLeft" ? -1 : 1; } return; } if (e.repeat) return; if (tir) { clavier = true; armer(s); } else if (/f/i.test(k)) feinter(s); else claquerTouche(s); };
    const leve = e => { if (e.key === " " || e.key === "Enter") { if (!clos && !fiche && s.clav.veut) relacher(s); } delete tc[e.key]; }, lache = () => { for (const k in tc) delete tc[k]; desarmer(s); depart = null; vise = null; }, non = e => e.preventDefault();
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", lacher); cv.addEventListener("pointercancel", annule); cv.addEventListener("contextmenu", non); window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => { cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", lacher); cv.removeEventListener("pointercancel", annule); cv.removeEventListener("contextmenu", non); window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache); };
    function auClavier(dt) { if (!clavier) return; const c = s.clav; for (const k in tc) { tc[k] += dt; c.lx += (k === "ArrowLeft" ? -1 : 1) * (tc[k] < 0.22 ? 0 : tc[k] < 0.6 ? 26 : 62) * dt; } c.lx = borne(c.lx, -120, 120); vise = c.on ? { lx: c.lx, ly: c.ly } : null; }

    /* ----- une image ----- */
    let vignette = null, vR = 0;
    function dessiner(dt) {
      const m = lieuTir(s), u = posP(p, s.t); if (s.dep > 0 && p.M.length > 1 && !allege) { const k = doux(1 - s.dep / REG.dep); cam = [mel(de[0], m.phi, k), mel(de[1], m.D, k)]; } else cam = [m.phi, m.D]; E.g = ctx; E.regler(cam[0], cam[1]);
      const vol = s.balles.some(b => !b.ok && !b.perdu && b.t > 0.25), Z = calme ? 1 : vol || s.sonne && !clos ? 1.09 : 1; zoom += (Z - zoom) * Math.min(1, dt * 3.2); const c = E.P(u[0], REG.hp, u[1]); ctx.save(); if (zoom > 1.001) { ctx.translate(c[0], c[1]); ctx.scale(zoom, zoom); ctx.translate(-c[0], -c[1]); }
      decor(); if (LI.anime && !allege) LI.anime(E, horl, ctx, s, calme);
      if (eclat > 0.02) { E.disqueLum(u[0], u[1] + 0.6, 2.6, eclatC, 0.4 * eclat); E.halo(u[0], REG.hp, u[1], 2.4, eclatC, 0.5 * eclat); }
      const om = LI.om; E.ombre(u[0] + om[0] * 3, u[1] + om[1] * 3, p.R * 1.2, p.R * 1.1, om[2] * 0.6); for (const d of s.def) { const X = m.x + m.ux * d.d.z + m.dx * d.q, Zz = m.z + m.uz * d.d.z + m.dz * d.q; E.ombre(X + om[0] * d.y, Zz + om[1] * d.y, 0.5, 0.34, om[2] * (1 - d.y * 0.5)); } for (const b of s.balles) { const h = Math.max(0, b.y - REG.r); E.ombre(b.x + om[0] * h, b.z + om[1] * h, REG.r * (1.15 + 0.3 * h), REG.r * (1.05 + 0.3 * h), om[2] * 1.5 * borne(1.05 - h / 5.5, 0.16, 1) * (b.fin ? borne((2.2 - b.fin) * 2, 0, 1) : 1)); }
      if (LI.objets) LI.objets(E, horl, ctx, s, calme);
      // Du plus loin au plus près : pied, planche, moitié arrière du cercle, ballons, moitié avant, défenseurs.
      const zp = u[1] - p.R - 0.15, zc = E.prof(u[0], u[1]), LISTE = [[zc + 2.4, () => pied(E, p, LI, u, horl, calme)], [zc + p.R + 0.16, () => planche(u)], [zc + p.R * 0.5, () => { dArceau(false, u); dFilet(false, u); }], [zc - p.R * 0.5, () => { dFilet(true, u); dArceau(true, u); }]];
      for (const d of s.def) LISTE.push([E.prof(m.x + m.ux * d.d.z + m.dx * d.q, m.z + m.uz * d.d.z + m.dz * d.q), () => dDef(d)]);
      for (const b of s.balles) { let z = E.prof(b.x, b.z); if (b.z < zp && Math.abs(b.x - u[0]) < 1.2) z = Math.max(z, zc + p.R + 0.2); else if (b.z >= zp) { z = Math.min(z, zc + p.R + 0.1); const ro = Math.hypot(b.x - u[0], b.z - u[1]); if (ro < p.R && b.y < REG.hp + 0.14 && b.y > 2.5) z = zc; } LISTE.push([z, () => dBalle(b)]); }
      LISTE.sort((a, b) => b[0] - a[0]); for (const q of LISTE) q[1]();
      for (const q of traine) { ctx.globalAlpha = 0.5 * (1 - q.t / 0.4); ctx.fillStyle = q.t < 0.14 ? "#FFE08A" : q.t < 0.26 ? "#FF9A3A" : "#D8402B"; ctx.beginPath(); ctx.arc(q.x, q.y - q.t * 24, q.r * (1 - q.t / 0.5), 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
      if (LI.devant && !allege) LI.devant(E, horl, ctx, s, calme); trajectoire();
      for (const q of parts) { ctx.save(); ctx.globalAlpha = borne((q.d - q.t) * 3, 0, 1); ctx.translate(q.x, q.y); ctx.rotate(q.r + q.w * q.t); ctx.fillStyle = q.c; if (q.f === 0) { ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.3); ctx.fill(); } else if (q.f === 1) { ctx.beginPath(); ctx.roundRect(-5, -2, 5, 4, [2, 0, 0, 2]); ctx.fill(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(0, -2, 5, 4, [0, 2, 2, 0]); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -5, 5, 0); ctx.quadraticCurveTo(0, 4, -5, 0); ctx.fill(); } ctx.restore(); }
      ctx.restore();
      if (vR !== cv.width) { vR = cv.width; vignette = ctx.createRadialGradient(180, 300, 200, 180, 310, 420); vignette.addColorStop(0, "rgba(" + LI.vig + ",0)"); vignette.addColorStop(1, "rgba(" + LI.vig + ",.62)"); } ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
      const peut = !s.sonne && restants(s) > 0 && enJeu(s) < REG.vol && !(p.rack && s.dansRack >= p.rack) && s.dep <= 0; if (!clos) { mains(peut && s.pret < 0.36 && main >= 0); dJauge(); dChariot(); }
      tableau(); ctx.lineJoin = "round"; for (const b of bulles) { const v = b.t / 1.25; ctx.globalAlpha = v > 0.7 ? (1 - v) / 0.3 : Math.min(1, b.t * 12); const e = calme ? 1 : 1 + 0.35 * Math.max(0, 1 - b.t * 7); ctx.save(); ctx.translate(b.x, Math.max(70, b.y - (calme ? 0 : 26 * v))); ctx.scale(e, e); ctx.font = "800 " + b.px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const l = ctx.measureText(b.m).width / 2, k = Math.min(1, 168 / l); ctx.scale(k, k); ctx.strokeStyle = "rgba(27,5,80,.95)"; ctx.lineWidth = b.px * 0.32; ctx.strokeText(b.m, 0, 0); ctx.fillStyle = b.c; ctx.fillText(b.m, 0, 0); ctx.restore(); } ctx.globalAlpha = 1;
      if (!fiche && !clos && conseilT < 5 && p.conseil && s.lances < 1) { ctx.globalAlpha = Math.min(1, conseilT * 4, (5 - conseilT) * 3); ctx.fillStyle = "rgba(20,6,60,.88)"; ctx.beginPath(); ctx.roundRect(26, 104, 308, 34, 17); ctx.fill(); ctx.font = "800 13.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.fillStyle = Y; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.conseil, 180, 121.5, 290); ctx.globalAlpha = 1; }
      if (clos) { const v = calme ? 1 : doux(tFin / 0.3), t = s.reussi ? p.adv ? "Victoire !" : "Lot libéré !" : p.adv ? "Battu au buzzer" : p.balles && !s.sonne ? "Chariots vides" : "Temps écoulé"; ctx.globalAlpha = v; ctx.fillStyle = "rgba(18,3,58,.93)"; ctx.beginPath(); ctx.roundRect(44, 236, 272, 98, 22); ctx.fill(); ctx.strokeStyle = s.reussi ? "#7BE0B0" : O; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, t, 180, 270, 26, s.reussi ? "#7BE0B0" : O); texte(ctx, p.adv ? s.pts + " à " + s.adv : pl(s.pts, "point", "points") + " pour " + p.but, 180, 304, 17, C); ctx.globalAlpha = 1; }
      if (fiche) dFiche();
    }
    function finir() {
      clos = true; depart = vise = null; mem.serie = s.serie; vib(s.reussi ? "bravo" : "fin"); const st = s.st, d = []; if (p.adv) d.push(s.pts + " à " + s.adv); d.push(pl(st.paniers, "panier", "paniers") + " sur " + pl(s.lances, "tir", "tirs")); if (st.directs) d.push(st.directs + " sans toucher"); if (st.planches) d.push(st.planches + " par la planche"); if (st.claquettes) d.push(pl(st.claquettes, "claquette", "claquettes")); if (st.serie > 2) d.push("série de " + st.serie); if (st.buzzers) d.push("tir au buzzer");
      if (s.reussi && !st.buzzers && !p.balles && n < 6) d.push("astuce : le tir en l'air au buzzer compte double"); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: d.join(", "), stats: Object.assign({}, st) }); }, 1700);
    }
    // Temps réel, et non le pas borné à 50 ms de la boucle commune : sous 20 images par seconde, la partie ralentirait. Le cœur avance toujours par pas de 1/240 s.
    // Sous 40 images par seconde pendant deux secondes, le décor seul s'allège : ni pluie ni nuages, changement de marque sans travelling.
    const arret = boucle(pasBorne => {
      const ici = performance.now(), d = avant ? (ici - avant) / 1000 : pasBorne, dt = d > 0.5 ? pasBorne : d; avant = ici; lents = d > 0.025 ? lents + dt : Math.max(0, lents - 2 * dt); if (lents > 2 && !allege) allege = stop.allege = true;
      horl += dt; if (fiche) ficheT += dt; else {
        conseilT += dt; if (!clos) { auClavier(dt); s.vise = vise && depart ? vise.ly : 0; } const lent = s.sonne && enJeu(s) && !clos ? 0.62 : 1;                  // le ballon parti au buzzer : le temps se retient
        if (!clos) { pas(s, dt * lent); for (const e of s.evts) if (JOUE[e.k]) JOUE[e.k](e); s.evts.length = 0; const v = score(s); if (v !== direct) { direct = v; if (opt.onScore) try { opt.onScore(v); } catch (e) {} } if (s.fini) finir(); }
        else { tFin += dt; for (const b of s.balles) { b.fin = (b.fin || 0) + dt; volBalle(s, b, s.t, Math.min(dt, 0.02)); } for (let i = s.balles.length - 1; i >= 0; i--) if (s.balles[i].fin > 2.2) s.balles.splice(i, 1); s.evts.length = 0; }
        for (const b of s.balles) { tourner(b, dt * lent); if (b.feu && !b.fin && !calme && !allege) { const q = ecran(b); traine.push({ x: q[0] + (Math.random() - 0.5) * 5, y: q[1], r: REG.r * q[2] * 0.8, t: 0 }); } } filet(dt * lent);
      }
      for (const q of traine) q.t += dt; while (traine.length && traine[0].t > 0.4) traine.shift();
      if (main < 0) { main -= dt * 3.4; if (main < -1) main = 0; } else if (main < 1 && s.pret < 0.36) main = Math.min(1, main + dt * 4.2); arme += ((vise && vise.ly > 12 ? Math.min(1, vise.ly / 120) : 0) - arme) * Math.min(1, dt * 12);
      pan = Math.max(0, pan - dt * 1.3); eclat = Math.max(0, eclat - dt * 1.9); tremble = Math.max(0, tremble - dt * 3); affAdv -= dt; for (const q of parts) { q.t += dt; q.vy += 330 * dt; q.vx *= 1 - 1.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].d) parts.splice(i, 1); for (const b of bulles) b.t += dt; for (let i = bulles.length - 1; i >= 0; i--) if (bulles[i].t > 1.25) bulles.splice(i, 1);
      dessiner(dt);
    });
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.vue = E; stop.allege = allege;                                               // pour le banc d'essai seulement
    return stop;
  }

  /* ================= Les règles illustrées ================= */
  // Cartes de 160 x 120, s secondes en boucle : le vrai lieu, le vrai panier, le vrai ballon ; un geste, son effet. À s = 1,2 l'image se comprend seule.
  const VERT = "#4CF09A", BLEU = "#5AA8FF", FONDS = new Map(), TRICOT = tricot(0.29);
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
    return { E, LI, x: b[0] * ech + dx, y: b[1] * ech + dy, r: REG.r * b[2] * ech, en: (x, y, z) => { const p = E.P(x, y, z); return [p[0] * ech + dx, p[1] * ech + dy, REG.r * p[2] * ech]; }, devant: () => dans(() => { fils(E, LI, { NF, maille: T.maille }, u, true); cerceau(E, R, u, true, o.chaud); }) };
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
  function pointille(ctx, A, B, h, u0, u1, c) { for (let i = 1; i < 14; i++) { const u = i / 14; if (u < u0 || u > u1) continue; const p = vol(A, B, h, u), r = Math.max(1.1, p[2] * 0.2); ctx.fillStyle = "rgba(38,7,109,.7)"; ctx.beginPath(); ctx.arc(p[0], p[1] + 0.4, r + 0.8, 0, 6.3); ctx.fill(); ctx.fillStyle = c || "#FFEE96"; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.3); ctx.fill(); } }
  // Les gants, de part et d'autre du ballon tenu.
  function gants(ctx, x, y, r, a) { ctx.save(); ctx.globalAlpha = a === undefined ? 1 : a; ctx.lineCap = "round"; for (const e of [-1, 1]) { for (const [c, w] of [["#1B0550", 0.86], ["#F2EEFA", 0.7]]) { ctx.strokeStyle = c; ctx.lineWidth = r * w; ctx.beginPath(); ctx.moveTo(x + e * r * 2.5, y + r * 3.2); ctx.lineTo(x + e * r * 1.25, y + r * 1.05); ctx.stroke(); } for (let i = 0; i < 3; i++) { const v = -0.5 + i * 0.52; for (const [c, w] of [["#1B0550", 0.42], ["#8778E8", 0.3]]) { ctx.strokeStyle = c; ctx.lineWidth = r * w; ctx.beginPath(); ctx.moveTo(x + e * r * 1.18, y + r * 0.7); ctx.lineTo(x + e * r * Math.cos(v) * 1.02, y + r * Math.sin(v) * 1.02); ctx.stroke(); } } } ctx.restore(); }
  // Le doigt : rond clair cerclé de violet, plus petit quand il appuie, sa trace derrière lui ; onde : le toucher bref.
  function doigt(ctx, x, y, appui, de, onde) {
    ctx.save(); ctx.lineCap = "round"; if (de) for (const [c, w] of [["rgba(38,7,109,.55)", 8], ["rgba(255,251,242,.8)", 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(de[0], de[1]); ctx.lineTo(x, y); ctx.stroke(); }
    if (onde > 0 && onde < 1) { ctx.strokeStyle = "rgba(255,251,242," + (1 - onde) + ")"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, 7 + 13 * onde, 0, 6.3); ctx.stroke(); }
    const r = appui ? 7 : 9.5; ctx.fillStyle = "rgba(18,3,58,.35)"; ctx.beginPath(); ctx.arc(x + 1, y + (appui ? 1.2 : 3), r + 1, 0, 6.3); ctx.fill(); ctx.fillStyle = C; ctx.strokeStyle = "#5B28AA"; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  // La jauge : vert, [bas, haut] ; v, le curseur ; bleu, la zone de la planche ; tout de 0 à 1.
  function dose(ctx, x, y, w, h, vert, v, bleu, muette) {
    const Y1 = q => y + h - q * h; ctx.save(); ctx.fillStyle = "rgba(20,6,60,.84)"; ctx.beginPath(); ctx.roundRect(x - w * 0.5 - 4, y - 5, w + 8, h + 10, 6); ctx.fill(); ctx.fillStyle = "rgba(235,242,255,.3)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, h, 4); ctx.fill();
    if (muette) for (let i = 0; i < 3; i++) texte(ctx, "?", x, y + h * (0.2 + 0.3 * i), 11, C); else if (vert) { ctx.fillStyle = VERT; ctx.fillRect(x - w / 2, Y1(vert[1]), w, (vert[1] - vert[0]) * h); } if (bleu) { ctx.fillStyle = BLEU; ctx.fillRect(x - w / 2, Y1(bleu[1]), w, (bleu[1] - bleu[0]) * h); }
    if (v > 0) { const q = Y1(v); ctx.fillStyle = "rgba(200,184,250,.8)"; ctx.beginPath(); ctx.roundRect(x - w * 0.22, q, w * 0.44, y + h - q, 2); ctx.fill(); ctx.fillStyle = Y; ctx.strokeStyle = N; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(x - w * 0.5 - 4, q - 2.4, w + 8, 4.8, 2.4); ctx.fill(); ctx.stroke(); } ctx.restore();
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
  const MAIN = [56, 99, 12.5], P01 = (t, a, b) => borne((t - a) / (b - a), 0, 1);

  // Chaque carte : [titre, texte (au doigt ; à la souris et au clavier s'il change), durée, dessin(ctx, t)].
  const CARTES = {
    geste: ["Glissez, puis lâchez", ["Le doigt monte, le ballon part vers le panier.", "Glissez vers le haut, ou tenez Espace, puis lâchez."], 3.2, (c, t) => {
      const g = doux(P01(t, 0.25, 1.15)), S = scene(c, { lieu: "gym", X: 56, Y: 47, souffle: gonfle(t - 2.05) }), B = [S.x, S.y, S.r]; if (t < 1.35 && t > 0.5) pointille(c, MAIN, B, 34, 0.12, g * 0.95); gants(c, ...MAIN, 1 - P01(t, 1.35, 1.6)); tirer(S, MAIN, t - 1.35, 0.7, 34);
      const y = mel(100, 38, g); if (t < 1.35) fleche(c, 143, 96, 143, 40, Y, 4); doigt(c, 118, y, t > 0.2 && t < 1.35, [118, 100]); verdict(c, 88, 62, true, P01(t, 2.15, 2.4));
    }],
    dose: ["Lâchez dans le vert", ["Trop court, il tombe. Dans le vert, il rentre.", "Trop court, il tombe. Dans le vert, il rentre."], 3, (c, t) => moities(c, i => {
      const v = i ? 0.68 : 0.32, g = doux(P01(t, 0.15, 0.65)), a = t - 0.7, S = scene(c, { lieu: "gym", X: 66, Y: 44, k: 0.36, souffle: i ? gonfle(a - 0.45) : 0 }), M = [66, 102, 9.5]; gants(c, ...M, 1 - P01(a, 0, 0.2));
      if (i) tirer(S, M, a, 0.45, 26); else { S.devant(); if (a < 0) ballon(S, ...M); else { const u = Math.min(1, a / 0.5), p = vol(M, [S.x, S.y + 24, S.r], 14, u), q = Math.min(1, Math.max(0, a - 0.5) * 2.5); ballon(S, p[0] + q * 5, p[1] + 9 * q * q, p[2], a * 9, false); } }
      dose(c, 104, 22, 11, 78, [0.58, 0.8], g * v); verdict(c, 66, 74, !!i, P01(a, 0.4, 0.62));
    })],
    viser: ["Visez le panier", ["Penchez votre geste du côté de l'anneau.", "Penchez votre geste, ou flèches gauche et droite."], 3.2, (c, t) => {
      const g = doux(P01(t, 0.25, 1.1)), S = scene(c, { lieu: "gym", X: 112, Y: 45, souffle: gonfle(t - 2) }), M = [40, 99, 12.5], B = [S.x, S.y, S.r]; c.save(); c.setLineDash([3, 4]); c.strokeStyle = "rgba(255,251,242,.75)"; c.lineWidth = 2; c.beginPath(); c.moveTo(40, 82); c.lineTo(40, 40); c.stroke(); c.restore(); if (t < 1.3) pointille(c, M, B, 30, 0.12, g * 0.95);
      verdict(c, 40, 30, false, P01(t, 0.3, 0.5)); gants(c, ...M, 1 - P01(t, 1.3, 1.55)); tirer(S, M, t - 1.3, 0.7, 30); const x = mel(84, 128, g), y = mel(108, 72, g); doigt(c, x, y, t > 0.2 && t < 1.3, [84, 108]); verdict(c, 145, 57, true, P01(t, 2.1, 2.35));
    }],
    rebond: ["Rattrapez le rebond", ["Raté ? Touchez vite le ballon cerclé de vert.", "Raté ? Cliquez le ballon cerclé, ou R à son sommet."], 3.4, (c, t) => {
      const a = t - 0.45, S = scene(c, { lieu: "gym", X: 76, Y: 66, k: 0.6, souffle: gonfle(t - 2.05) }), I = [S.x + 19, S.y - 7, S.r]; let p = null;                                 // touche l'arceau à 0,45 s ; le doigt à 1,2 s
      if (a < 0) p = vol([60, 118, 15], I, 26, 1 + a / 0.55); else if (t < 1.3) { const u = a / 0.85; p = [I[0] + 27 * u, I[1] - 72 * u * (1 - u * 0.52), S.r]; }
      if (t > 0.95 && t < 1.6) pointille(c, [I[0] + 27, I[1] - 34.6, S.r], [S.x, S.y, S.r], 12, 0.12, 0.95);
      if (p) { S.devant(); ballon(S, p[0], p[1], p[2], t * 7); if (a > 0.05) { c.save(); c.strokeStyle = "#7BE0B0"; c.lineWidth = 2.6; c.setLineDash([4.5, 3.5]); c.beginPath(); c.arc(p[0], p[1], S.r + 6, 0, 6.3); c.stroke(); c.restore(); } if (a > 0 && a < 0.2) { c.strokeStyle = Y; c.lineWidth = 2; for (const e of [-0.5, 0.3, 1.1]) { c.beginPath(); c.moveTo(I[0] - 4 + 5 * Math.cos(e), S.y + 5 * Math.sin(e)); c.lineTo(I[0] - 4 + 11 * Math.cos(e), S.y + 11 * Math.sin(e)); c.stroke(); } } }
      else tirer(S, [I[0] + 27, I[1] - 34.6, S.r], t - 1.3, 0.72, 10); const q = doux(P01(t, 0.6, 1.08)); if (t < 2.2) doigt(c, mel(150, I[0] + 26 + 9, q), mel(104, I[1] - 32 + 11, q), t > 1.08 && t < 1.32, null, P01(t, 1.1, 1.6)); verdict(c, 34, 92, true, P01(t, 2.1, 2.35));
    }],
    angles: ["Changez d'angle", "Trois ballons par marque, puis on passe à la suivante.", 3.6, (c, t) => {
      const S = scene(c, { lieu: "cour", X: 80, Y: -90 }), F = [80, 26], q = i => { const a = -1.12 + i * 0.56; return [80 + 62 * Math.sin(a), 30 + 66 * Math.cos(a)]; }, m = t < 1.5 ? 0 : 1, dep = doux(P01(t, 1.5, 1.85)), A = q(0), A2 = q(1), M = [mel(A[0], A2[0], dep), mel(A[1], A2[1], dep)];   // la cour vue d'en haut
      const g = c.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, "#B4557A"); g.addColorStop(1, "#8A3A6A"); c.fillStyle = g; c.fillRect(0, 0, 160, 120); c.strokeStyle = "rgba(255,251,242,.85)"; c.lineWidth = 1.6; c.strokeRect(60, 10, 40, 48); c.beginPath(); c.arc(80, 58, 20, 0, 3.1416); c.stroke(); c.beginPath(); c.arc(80, 24, 84, 0.15, 2.99); c.stroke(); c.fillStyle = C; c.fillRect(62, 13, 36, 4); c.fillStyle = "#4A2DA0"; c.fillRect(62, 10, 36, 3); c.strokeStyle = "#F0702A"; c.lineWidth = 3.4; c.beginPath(); c.arc(F[0], F[1], 8.5, 0, 6.3); c.stroke();
      for (let i = 0; i < 5; i++) { const p = q(i), on = i === m; c.fillStyle = C; c.beginPath(); c.arc(p[0], p[1], 10.5, 0, 6.3); c.fill(); c.fillStyle = on ? O : i < m ? "#1E9A62" : "#4A2DA0"; c.beginPath(); c.arc(p[0], p[1], 8.5, 0, 6.3); c.fill(); }
      if (m === 0 && t > 0.9 || m && dep < 1) fleche(c, A[0] + 5, A[1] + 15, A2[0] - 15, A2[1] + 5, Y, 3.4); const n = m ? t > 1.95 ? Math.floor((t - 1.95) / 0.45) : -1 : Math.floor((t - 0.1) / 0.45), u = (m ? t - 1.95 : t - 0.1) % 0.45 / 0.4;
      if (n >= 0 && n < 3 && u < 1 && u >= 0) { const x = mel(M[0], F[0], u), y = mel(M[1], F[1], u); tapis(S, x + 3 + 8 * u * (1 - u), y + 4 + 20 * u * (1 - u), 5, 0.3); ballon(S, x, y, 6 + 12 * u * (1 - u), u * 3); } for (let i = 0; i < 3; i++) { const p = [M[0] - 11 + 11 * i, M[1] - 14]; if (i > n) ballon(S, p[0], p[1], 4.6, 0); }
    }],
    serie: ["Enchaînez les paniers", "Dès trois d'affilée, chaque panier vaut un point de plus.", 3.4, (c, t) => {
      const n = [0.35, 0.75, 1.1, 2.1].filter(x => t > x).length, d = [0.35, 0.75, 1.1, 2.1].map(x => t - x), S = scene(c, { lieu: "cour", X: 80, Y: 42, chaud: n >= 3, souffle: Math.max(...d.map(gonfle)) }); if (n >= 3) { const g = c.createRadialGradient(S.x, S.y, 4, S.x, S.y, 46); g.addColorStop(0, "rgba(255,170,60,.55)"); g.addColorStop(1, "rgba(255,120,30,0)"); c.fillStyle = g; c.fillRect(30, 0, 100, 90); }
      const B = [S.x, S.y, S.r]; for (const x of d) if (x > 0 && x < 0.45) ballon(S, S.x, S.y - 1 + 60 * x, S.r, x * 9, false, 1 - x * 1.6); S.devant(); for (const x of d) if (x > -0.35 && x <= 0) { const p = vol([80, 116, 13], B, 26, 1 + x / 0.35); ballon(S, p[0], p[1], p[2], x * 9); }
      c.fillStyle = "rgba(20,6,60,.84)"; c.beginPath(); c.roundRect(24, 88, 112, 28, 14); c.fill(); for (let i = 0; i < 4; i++) { const x = 41 + i * 26, on = i < n; if (i > 1 && on) { c.fillStyle = "#FF7A2A"; c.beginPath(); c.moveTo(x, 84); c.quadraticCurveTo(x + 15, 98, x + 8, 110); c.quadraticCurveTo(x, 117, x - 8, 110); c.quadraticCurveTo(x - 15, 98, x, 84); c.fill(); } if (on) ballon(S, x, 102, 8, 0); else { c.strokeStyle = "rgba(255,251,242,.5)"; c.lineWidth = 1.6; c.beginPath(); c.arc(x, 102, 7.5, 0, 6.3); c.stroke(); } }
      mot(c, "+1", 124, 52, 21, Y, P01(t, 1.02, 1.18));
    }],
    planche: ["Visez la cible bleue", "Par la planche, sans toucher l'anneau : 3 points de plus.", 3.2, (c, t) => {
      const S = scene(c, { lieu: "quai", X: 74, Y: 62, k: 0.62, souffle: gonfle(t - 1.45), sur: (E, u) => { const q = E.P(0.2, 3.52, -0.43), k = q[2] * (1 + 0.1 * Math.sin(t * 5)); for (const [r, x] of [[0.2, "#2F7FD0"], [0.135, C], [0.07, "#2F7FD0"]]) { c.fillStyle = x; c.beginPath(); c.arc(q[0], q[1], r * k, 0, 6.3); c.fill(); } } }), Q = S.en(0.2, 3.52, -0.32), M = [96, 110, 13], B = [S.x, S.y, S.r], g = doux(P01(t, 0.05, 0.5));
      if (t < 1.15) pointille(c, M, Q, 14, 0.1, 0.95, "#BFE0FF"); gants(c, ...M, 1 - P01(t, 0.6, 0.8)); if (t < 0.6) { S.devant(); ballon(S, ...M); } else if (t < 1.15) { S.devant(); const p = vol(M, Q, 14, (t - 0.6) / 0.55); ballon(S, p[0], p[1], p[2], t * 9); } else tirer(S, Q, t - 1.15, 0.3, 1.5);
      if (t > 1.1) { const u = P01(t, 1.1, 1.5); if (u < 1) { c.strokeStyle = "rgba(255,255,255," + (1 - u) + ")"; c.lineWidth = 2.4; c.beginPath(); c.arc(Q[0], Q[1], 6 + 16 * u, 0, 6.3); c.stroke(); } } dose(c, 146, 26, 10, 78, [0.36, 0.5], g * 0.75, [0.68, 0.82]); mot(c, "+3", 26, 70, 23, "#9CD0FF", P01(t, 1.12, 1.35));
    }],
    rail: ["Visez en avance", "Le panier roule : tirez là où il va arriver.", 3.4, (c, t) => {
      const w = u => -0.95 + 1.75 * u, k = P01(t, 0, 1.85), x = t < 1.85 ? w(k) : 0.8 - 0.35 * P01(t, 1.85, 3.4), S = scene(c, { lieu: "reserve", X: 74, Y: 44, k: 0.46, u: [x, 0], rail: { ax: 1.1 }, souffle: gonfle(t - 1.85) }), B = S.en(0.8, REG.hp, 0), M = [60, 101, 12], g = doux(P01(t, 0.15, 0.7));
      if (t < 1.85) { const q = S.en(0.8 + 0.29, REG.hp, 0)[0] - B[0]; c.save(); c.setLineDash([3.5, 3]); c.strokeStyle = Y; c.lineWidth = 2.4; c.beginPath(); c.ellipse(B[0], B[1], q + 2, q * 0.45 + 2, 0, 0, 6.3); c.stroke(); c.restore(); if (t < 1.45) fleche(c, S.x + 14, S.y + 20, Math.max(S.x + 26, Math.min(B[0], S.x + 40)), S.y + 20, O, 4); pointille(c, M, B, 26, 0.12, 0.95 * g); }
      gants(c, ...M, 1 - P01(t, 0.85, 1.1)); const a = t - 0.85; if (a < 0) { S.devant(); ballon(S, ...M); } else if (a < 1) { S.devant(); const p = vol(M, B, 26, a); ballon(S, p[0], p[1], p[2], a * 9); } else tirer(S, M, a, 1, 26); if (t < 0.95) doigt(c, mel(104, 122, g), mel(112, 82, g), t > 0.1 && t < 0.85, [104, 112]); verdict(c, 24, 74, true, P01(t, 1.95, 2.2));
    }],
    direct: ["Rentrez sans toucher", "L'anneau touché : 2 points. Sans le toucher : 3.", 3, (c, t) => moities(c, i => {
      const a = t - 0.2, S = scene(c, { lieu: "reserve", X: 80, Y: 58, k: 0.52, souffle: gonfle(a - (i ? 0.55 : 0.85)) }), M = [80, 128, 14]; if (i || a < 0) tirer(S, M, a, 0.55, 26);
      else { const I = [S.x + 13, S.y - 5, S.r]; if (a < 0.5) { S.devant(); const p = vol(M, I, 26, a / 0.5); ballon(S, p[0], p[1], p[2], a * 9); } else { tirer(S, I, a - 0.5, 0.35, 10); if (a < 0.8) { c.strokeStyle = "#FF6A4A"; c.lineWidth = 2.6; c.lineCap = "round"; for (const e of [-0.7, 0, 0.7, 1.4]) { c.beginPath(); c.moveTo(S.x + 13 + 7 * Math.cos(e), S.y + 7 * Math.sin(e)); c.lineTo(S.x + 13 + 13 * Math.cos(e), S.y + 13 * Math.sin(e)); c.stroke(); } } } }
      mot(c, i ? "3" : "2", 80, 103, i ? 30 : 23, i ? Y : C, P01(a, i ? 0.6 : 0.75, i ? 0.8 : 0.95));
    })],
    loin: ["Allongez le geste", "De loin, un panier vaut 3 points : 25 ballons en tout.", 3.4, (c, t) => {
      const g = doux(P01(t, 0.15, 0.85)), S = scene(c, { lieu: "toit", X: 72, Y: 50, k: 0.44, D: 6.6, souffle: gonfle(t - 1.95) }), M = [72, 101, 13], B = [S.x, S.y, S.r]; if (t < 1) pointille(c, M, B, 40, 0.1, 0.95 * g); gants(c, ...M, 1 - P01(t, 1, 1.2)); tirer(S, M, t - 1, 0.95, 40); rangee(S, 15, 114, 5, t < 1 ? 5 : 4, true);
      if (t < 1.3) doigt(c, 122, mel(110, 20, g), t > 0.1 && t < 1, [122, 110]); dose(c, 147, 16, 10, 92, [0.8, 0.95], g * 0.88); mot(c, "3", 104, 66, 28, Y, P01(t, 2, 2.25));
    }],
    dore: ["Soignez le ballon doré", "Le dernier de chaque chariot compte double.", 3.2, (c, t) => {
      const S = scene(c, { lieu: "toit", X: 88, Y: 44, D: 5, souffle: gonfle(t - 1.75) }), M = [88, 98, 13], a = t - 0.95; rangee(S, 17, 112, 5, t < 0.45 ? 1 : 0, true); const e = doux(P01(t, 0.35, 0.75)); if (t < 0.75) { S.devant(); if (t > 0.35) ballon(S, mel(17, 88, e), mel(103, 98, e) - 20 * e * (1 - e), mel(5.4, 13, e), 0, true); } else { const g = c.createRadialGradient(88, 90, 4, 88, 90, 40); g.addColorStop(0, "rgba(255,224,110," + 0.45 * (1 - P01(a, 0.1, 0.4)) + ")"); g.addColorStop(1, "rgba(255,224,110,0)"); c.fillStyle = g; c.fillRect(40, 48, 96, 72); gants(c, ...M, 1 - P01(a, 0, 0.2)); tirer(S, M, a, 0.8, 34, { or: true }); }
      mot(c, "x 2", 134, 66, 23, Y, P01(t, 0.85, 1.1));
    }],
    feinte: ["Feintez la gélule", ["Un toucher bref : elle saute. Elle retombe : tirez !", "Clic bref ou F : elle saute. Elle retombe : tirez !"], 3.8, (c, t) => feinte(c, t, "halle", [[84, 0]])],
    deux: ["Feintez les deux", ["Un toucher bref : elles sautent. Elles retombent : tirez !", "Clic bref ou F : elles sautent. Elles retombent : tirez !"], 3.8, (c, t) => feinte(c, t, "blanche", [[62, 3], [92, 2]])],
    final: ["Feintez, puis visez", "Elle retombe : tirez devant le panier qui roule.", 3.8, (c, t) => feinte(c, t, "finale", [[70, 4]], u => -0.6 + 1.25 * u)],
    froid: ["Suivez le panier", "Il recule : dosez plus. Il avance : dosez moins.", 3.4, (c, t) => moities(c, i => {
      const S = scene(c, { lieu: "froid", X: 66, Y: i ? 50 : 40, k: 0.4, D: i ? 3.4 : 5.6, souffle: gonfle(t - 1.3) }), M = [66, 102, 9.5], v = i ? 0.42 : 0.82, g = doux(P01(t, 0.15, 0.7)); gants(c, ...M, 1 - P01(t, 0.8, 1)); tirer(S, M, t - 0.8, 0.5, i ? 16 : 26); dose(c, 105, 20, 11, 84, [v - 0.1, v + 0.1], g * v); const b = 3 * Math.sin(t * 5); if (i) fleche(c, 88, 68 + b, 88, 88 + b, "#8FD8FF", 4); else fleche(c, 88, 88 + b, 88, 68 + b, "#8FD8FF", 4);
    })],
    horloge: ["Tirez avant 7 secondes", "Trop tard : l'adversaire marque deux points.", 3.2, (c, t) => moities(c, i => {
      const S = scene(c, { lieu: "arene", X: 80, Y: 50, k: 0.4, souffle: i ? gonfle(t - 1.05) : 0 }), M = [80, 104, 10], r = i ? Math.max(3, 7 - t * 7) : Math.max(0, 7 - t * 7), x = 58, y = 18; gants(c, ...M, i ? 1 - P01(t, 0.6, 0.8) : 1); if (i) tirer(S, M, t - 0.6, 0.45, 20); else { S.devant(); ballon(S, ...M); }
      c.fillStyle = "rgba(20,6,60,.88)"; c.beginPath(); c.arc(x, y, 15, 0, 6.3); c.fill(); c.strokeStyle = r < 2.5 ? "#FF6A4A" : "#8FC7E8"; c.lineWidth = 3.6; c.beginPath(); c.arc(x, y, 11.8, -1.571, -1.571 + 6.283 * r / 7); c.stroke(); texte(c, Math.ceil(r) + "", x, y + 0.5, 13, r < 2.5 ? "#FF8A6A" : C); if (!i && t > 1) { garde(S, 60, 86, 17, { y: 0.25 * Math.abs(Math.sin(t * 6)), c: 1 }); mot(c, "+2", 101, 70, 21, "#FF8A6A", P01(t, 1, 1.18)); } verdict(c, i ? 104 : 104, i ? 72 : 22, !!i, P01(t, 1, 1.2));
    })],
    buzzer: ["Tirez au buzzer", "Ballon en l'air quand ça sonne : le panier vaut double.", 3.4, (c, t) => {
      const son = t > 1.05, S = scene(c, { lieu: "arene", X: 76, Y: 58, k: 0.54, souffle: gonfle(t - 1.75), sur: (E, u) => { if (!son) return; const z = -0.438, x = cadreDe(E, z); x(-0.92, 0.92, REG.pb - 0.02, REG.pt + 0.02, 0.08, "#FF3B2E"); E.halo(0, 3.4, z, 1.6, "#FF3B2E", 0.45); } }), M = [76, 106, 13], r = Math.max(0, 1.05 - t); gants(c, ...M, 1 - P01(t, 0.75, 0.95)); tirer(S, M, t - 0.75, 1, 32);
      c.fillStyle = "rgba(20,6,60,.9)"; c.beginPath(); c.roundRect(116, 6, 40, 22, 7); c.fill(); c.strokeStyle = son ? "#FF3B2E" : "rgba(255,251,242,.5)"; c.lineWidth = 1.8; c.stroke(); texte(c, r.toFixed(1).replace(".", ","), 136, 17.5, 15, son ? "#FF7A5A" : C); if (son && t < 2.2) { c.strokeStyle = "#FF8A6A"; c.lineWidth = 2.2; c.lineCap = "round"; for (const e of [6, 11]) { c.beginPath(); c.arc(136, 28, e + 2, 0.7, 2.44); c.stroke(); } } mot(c, "x 2", 134, 72, 23, Y, P01(t, 1.8, 2.05));
    }],
    vent: ["Visez contre le vent", "Il pousse le ballon : visez du côté d'où il vient.", 3.4, (c, t) => {
      const g = doux(P01(t, 0.15, 0.7)), S = scene(c, { lieu: "heli", X: 98, Y: 46, k: 0.46, objets: 1, vent: 1.4, s: t, souffle: gonfle(t - 1.9) }), M = [92, 102, 12], B = [S.x, S.y, S.r], a = t - 0.85, courbe = u => { const p = vol(M, B, 26, u); return [p[0] - 74 * u * (1 - u), p[1], p[2]]; };
      for (let i = 0; i < 3; i++) { const x = (t * 60 + i * 47) % 150 - 12, y = [16, 64, 82][i]; c.globalAlpha = 0.9 * borne(Math.min(x + 12, 138 - x) / 22, 0, 1); fleche(c, x - 14, y, x + 10, y, "#CFEBFF", 3); c.globalAlpha = 1; }
      if (t < 1.9) for (let i = 1; i < 14; i++) { const u = i / 14; if (u > g) break; const p = courbe(u); c.fillStyle = "rgba(38,7,109,.7)"; c.beginPath(); c.arc(p[0], p[1], Math.max(1.1, p[2] * 0.2) + 0.8, 0, 6.3); c.fill(); c.fillStyle = "#FFEE96"; c.beginPath(); c.arc(p[0], p[1], Math.max(1.1, p[2] * 0.2), 0, 6.3); c.fill(); }
      gants(c, ...M, 1 - P01(a, 0, 0.25)); if (a > 0 && a < 0.98) { const p = courbe(a); S.devant(); ballon(S, p[0], p[1], p[2], a * 9); } else tirer(S, M, a, 1, 26); if (t < 1.4) doigt(c, mel(140, 118, g), mel(110, 78, g), t > 0.1 && t < 0.85, [140, 110]); verdict(c, 134, 60, true, P01(t, 2, 2.25));
    }],
    muet: ["Retenez le vert", "Il se cache vite : lâchez là où vous l'avez vu.", 3.8, (c, t) => {
      const vu = t < 0.85, g = doux(P01(t, 1.35, 2)), S = scene(c, { lieu: "blanche", X: 52, Y: 46, souffle: gonfle(t - 2.85) }), M = [52, 100, 12.5]; gants(c, ...M, 1 - P01(t, 2.2, 2.4)); tirer(S, M, t - 2.2, 0.65, 32); dose(c, 142, 24, 13, 84, [0.55, 0.74], g * 0.645, null, !vu);
      if (!vu && t < 2.9) { const a = P01(t, 0.85, 1.05); c.globalAlpha = a; c.fillStyle = C; c.strokeStyle = "#5B28AA"; c.lineWidth = 2; for (const [x, y, r] of [[80, 86, 3], [87, 76, 4.6]]) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.stroke(); } c.beginPath(); c.ellipse(103, 47, 21, 27, 0, 0, 6.3); c.fill(); c.stroke(); dose(c, 103, 30, 9, 34, [0.55, 0.74], 0); c.globalAlpha = 1; c.setLineDash([3, 3]); c.strokeStyle = VERT; c.lineWidth = 1.8; const y = 24 + 84 * (1 - 0.645); c.beginPath(); c.moveTo(114, 41); c.lineTo(131, y); c.stroke(); c.setLineDash([]); }
      verdict(c, 92, 62, true, P01(t, 2.9, 3.1));
    }],
    orbite: ["Laissez-le planer", "Le ballon flotte longtemps : visez loin devant le panier.", 4, (c, t) => {
      const T = 2.7, w = u => [1.05 * Math.sin(-1.5 + 2.9 * u), 0.8 * Math.cos(-1.5 + 2.9 * u) - 0.3], k = Math.min(1, t / T), p = w(k), S = scene(c, { lieu: "orbite", X: 80, Y: 58, k: 0.44, u: p, rail: { ax: 1 }, objets: 1, s: t, souffle: gonfle(t - T) }), F = w(1), B = S.en(F[0], REG.hp, F[1]), M = [46, 103, 12], a = t - 0.6;
      c.save(); c.setLineDash([3, 3.4]); c.strokeStyle = "rgba(150,235,255,.9)"; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i <= 20; i++) { const u = w(i / 20), q = S.en(u[0], REG.hp - 0.62, u[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); if (t < T) { c.strokeStyle = Y; c.lineWidth = 2.4; c.beginPath(); c.ellipse(B[0], B[1], 13, 6.5, 0, 0, 6.3); c.stroke(); } c.restore();
      if (t < T) pointille(c, M, B, 46, 0.1, 0.95 * P01(t, 0.05, 0.5)); gants(c, ...M, 1 - P01(a, 0, 0.25)); if (a > 0 && a < T - 0.6 - 0.12) { S.devant(); const q = vol(M, B, 46, a / (T - 0.6)); ballon(S, q[0], q[1], q[2], a * 3); } else tirer(S, M, a, T - 0.6, 46); verdict(c, 146, 92, true, P01(t, T + 0.1, T + 0.35));
    }],
    mener: ["Menez à la sonnerie", "Un point d'avance au buzzer suffit pour gagner.", 3.4, (c, t) => {
      const S = scene(c, { lieu: "finale", X: 80, Y: 64, k: 0.46, D: 4.6, souffle: gonfle(t - 0.95), chaud: 0 }), ok = t > 1, fin = t > 1.9, r = Math.max(0, 1.9 - t); gants(c, 80, 110, 11, 1 - P01(t, 0.3, 0.5)); tirer(S, [80, 110, 11], t - 0.3, 0.65, 30);
      c.fillStyle = "rgba(18,3,58,.93)"; c.beginPath(); c.roundRect(6, 4, 148, 28, 9); c.fill(); if (fin) { c.strokeStyle = "#7BE0B0"; c.lineWidth = 2.4; c.stroke(); } ballon(S, 20, 18, 8, 0); texte(c, ok ? "42" : "40", 45, 18.5, 20, ok ? "#7BE0B0" : Y); texte(c, r.toFixed(1).replace(".", ","), 80, 18.5, 13, fin ? "#FF7A5A" : C); texte(c, "41", 115, 18.5, 20, C); garde(S, 140, 33, 13, { bras: 0.2, c: 1 }); if (ok && t < 1.9) fleche(c, 45, 56, 45, 38, "#7BE0B0", 4); verdict(c, 45, 50, true, P01(t, 1.95, 2.2));
    }],
    serrer: ["Visez plus serré", "L'anneau rétrécit, l'objectif monte à chaque circuit.", 3, (c, t) => {
      const u = doux(P01(t, 0.3, 1)), R = mel(0.36, 0.22, u), S = scene(c, { lieu: "toit", X: 80, Y: 62, k: 0.78, R, souffle: gonfle(t - 1.75) }); if (t < 1.35) { const e = mel(46, 32, u); fleche(c, 80 - e - 15, S.y, 80 - e, S.y, Y, 4); fleche(c, 80 + e + 15, S.y, 80 + e, S.y, Y, 4); } tirer(S, [80, 130, 16], t - 1.05, 0.7, 44); verdict(c, 134, 92, true, P01(t, 1.85, 2.1));
    }],
  };
  // La feinte : le doigt touche, la gélule saute (au plus haut à 1,2 s), retombe, et le ballon passe au-dessus. w : le panier roule aussi.
  function feinte(c, t, lieu, G1, w) {
    const j = P01(t, 0.8, 1.6), h = 4 * 0.42 * j * (1 - j), k = w ? w(P01(t, 0, 3)) : 0, S = scene(c, { lieu, X: 80, Y: 38, k: 0.42, u: [k, 0], rail: w && { ax: 0.9 }, souffle: gonfle(t - 2.95) }), M = [30, 104, 12], B = w ? S.en(w(0.985), REG.hp, 0) : [S.x, S.y, S.r], g = doux(P01(t, 1.65, 2.1)), a = t - 2.2, vise = t > 1.7 && t < 2.6;
    const gardes = () => G1.forEach(([x, e], i) => { tapis(S, x, 117, 14 - 12 * h, 0.4); garde(S, x, 117 - i * 3, 30, { y: h, c: e, bras: j > 0 && j < 1 || vise ? 1 : 0.25, feinte: t > 0.6 && t < 0.8 ? 0.1 : 0 }); });
    if (w && t > 1.7 && t < 2.95) { c.save(); c.setLineDash([3.5, 3]); c.strokeStyle = Y; c.lineWidth = 2.4; c.beginPath(); c.ellipse(B[0], B[1], 13, 6.5, 0, 0, 6.3); c.stroke(); c.restore(); }
    if (a > 0.55) { gardes(); if (a < 0.7) { S.devant(); const p = vol(M, B, 34, a / 0.75); ballon(S, p[0], p[1], p[2], a * 9); } else tirer(S, M, a, 0.75, 34); } else { S.devant(); gardes(); gants(c, ...M, 1 - P01(a, 0, 0.2)); const p = a < 0 ? M : vol(M, B, 34, a / 0.75); ballon(S, p[0], p[1], p[2], a > 0 ? a * 9 : 0); }
    if (j > 0 && j < 1) fleche(c, G1[G1.length - 1][0] + 22, 84, G1[G1.length - 1][0] + 22, 58, "#CFEBFF", 4); if (t < 1.55) doigt(c, 136, 92, t > 0.5 && t < 0.72, null, P01(t, 0.6, 1.5)); else if (a < 0.25) doigt(c, 136, mel(106, 50, g), a < 0, [136, 106]); verdict(c, 140, 62, true, P01(t, 3.05, 3.3));
  }
  const PAR_NIVEAU = [["geste", "dose", "viser", "rebond"], ["angles", "serie"], ["planche"], ["rail", "direct"], ["loin", "dore"], ["feinte"], ["froid"], ["horloge", "buzzer"], ["vent"], ["muet", "deux"], ["orbite"], ["final", "mener"]];
  function regles(n) {
    n = Math.max(0, Math.floor(n) || 0); chargerLogo(); const m = NIV.length, sup = Math.max(0, n - m + 1), base = PAR_NIVEAU[n < m ? n : SUITE[(n - m) % SUITE.length]], L = !sup ? base : sup % 3 === 1 ? ["serrer", base[0]] : [base[0]];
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
