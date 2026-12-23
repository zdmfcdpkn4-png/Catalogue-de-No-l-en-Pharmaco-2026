/* Le tournoi de paillasse : le tennis de la salle d'arcade. Contrat : outils/arcade/CONTRAT.md.
   Un tournoi à élimination : chaque niveau est un match contre un adversaire au style propre, sur une surface qui change le rebond.
   Vrai court vu de dessus : la balle a une hauteur, rebondit une fois, sort ou finit dans le filet ; amorti, lob, volée, service à placer.
   Le cœur (règles, trajectoires, adversaires) est séparé du dessin et exposé sous _coeur pour l'étalon (outils/arcade/tennis-etalon.js). */
(() => {
  const { W, monter, boucle, texte, trait, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle;
  const H = 560, DY = 26, PAS = 1 / 240, GR = 420;   // DY : le court est dessiné 26 px plus bas, sous le tableau d'affichage
  // Le court : lignes de côté XG et XD, ligne de fond adverse YF, filet YN, ligne de fond du joueur YP, lignes de service SF et SP.
  const XG = 50, XD = 310, XC = 180, YF = 84, YN = 262, YP = 440, SF = 162, SP = 362;
  const ZMAX = 62, REACH = 30, VJ = 400;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const pl = (k, un, des) => k + " " + (k > 1 ? des : un);

  /* ================= Le cœur ================= */
  // Surfaces : kv garde plus ou moins de vitesse après le rebond, kh fait rebondir plus ou moins haut, glisse donne de l'inertie aux appuis.
  const SURF = {
    paillasse: { nom: "paillasse", kv: 1, kh: 1, glisse: 0, fond: ["#A9D9BE", "#63B892", "#57AD87"] },
    resine: { nom: "résine de ZAC", kv: 1.16, kh: 0.76, glisse: 0, fond: ["#A8C8EC", "#5C8FD0", "#4F82C4"] },
    kaolin: { nom: "terre battue de kaolin", kv: 0.84, kh: 1.2, glisse: 0, fond: ["#F0C9A4", "#DE8A55", "#D27C48"] },
    mouille: { nom: "carrelage mouillé", kv: 1.08, kh: 0.86, glisse: 1, fond: ["#C9D6DE", "#8FA9B8", "#8099A9"] },
    tapis: { nom: "tapis de bloc", kv: 1.2, kh: 0.72, glisse: 0, fond: ["#9CC7A9", "#3F8F6B", "#36825F"] },
  };
  // Coups : vitesse de vol, hauteur du rebond, part de vitesse gardée après le rebond.
  const COUPS = {
    coup: { v: 360, hb: 26, kv: 0.62 }, volee: { v: 430, hb: 20, kv: 0.6 }, smash: { v: 600, hb: 30, kv: 0.7 },
    amorti: { v: 215, hb: 9, kv: 0.3 }, lob: { v: 0, hb: 56, kv: 0.6 }, lift: { v: 330, hb: 70, kv: 0.8 }, service: { v: 500, hb: 26, kv: 0.75 },
  };
  // Adversaires. vit : course ; avant, arriere : aisance vers le filet et en reculant ; reac : temps de réaction ; sigma : imprécision ;
  // filet : fautes de filet ; base : profondeur de replacement ; monte : envie de filet ; place : écart des balles ; vb : poids de balle.
  const ADV = {
    rodage: { nom: "l'automate en rodage", court: "Rodage", coul: B, vit: 110, avant: 0.8, arriere: 0.8, reac: 0.5, sigma: 32, filet: 0.12, base: 62, monte: 0, place: 0.3, vb: 0.8, lift: 0, amorti: 0, lob: 0, vs: 330 },
    pilulier: { nom: "le pilulier", court: "Pilulier", coul: Y, vit: 200, avant: 0.6, arriere: 1, reac: 0.32, sigma: 15, filet: 0.06, base: 56, monte: 0, place: 0.75, vb: 0.95, lift: 0, amorti: 0, lob: 0.3, vs: 400 },
    bras: { nom: "le bras robotisé", court: "Bras", coul: V, vit: 200, avant: 1.1, arriere: 0.2, reac: 0.3, sigma: 22, filet: 0.07, base: 70, monte: 0.9, place: 0.8, vb: 1, lift: 0, amorti: 0, lob: 0, vs: 420 },
    centri: { nom: "la centrifugeuse", court: "Centri", coul: P, vit: 210, avant: 0.7, arriere: 1, reac: 0.28, sigma: 16, filet: 0.05, base: 58, monte: 0, place: 0.8, vb: 1, lift: 0.75, amorti: 0, lob: 0.4, vs: 420 },
    autoclave: { nom: "l'autoclave", court: "Autoclave", coul: R, vit: 205, avant: 0.7, arriere: 0.9, reac: 0.3, sigma: 26, filet: 0.1, base: 60, monte: 0.15, place: 0.7, vb: 1.3, lift: 0.15, amorti: 0, lob: 0.3, vs: 540 },
    isolateur: { nom: "l'isolateur", court: "Isolateur", coul: C, vit: 225, avant: 0.9, arriere: 0.85, reac: 0.25, sigma: 14, filet: 0.05, base: 60, monte: 0.35, place: 0.8, vb: 1.08, lift: 0.35, amorti: 0.2, lob: 0.6, vs: 480 },
  };
  // Ce qui durcit à chaque niveau (par niveau) ; usure : à quel point l'adversaire craque quand l'échange dure.
  const DUR = { vit: 0.02, reac: 0.025, sigma: 0.03, filet: 0.04, vb: 0.015, usure: 0.5, rythme: 0.09, masters: 3 };
  // Le tableau du tournoi. Au-delà de la finale, un nouveau tournoi reprend les sept tours avec des adversaires qui ont progressé.
  const TOURS = [
    { tour: "Qualifs", adv: "rodage", surf: "paillasse", but: 3 },
    { tour: "1er tour", adv: "pilulier", surf: "paillasse", but: 4, amorti: 1, nouveau: "L'amorti : le pilulier déteste monter au filet" },
    { tour: "2e tour", adv: "bras", surf: "paillasse", but: 4, lob: 1, nouveau: "Le lob : par-dessus le volleyeur collé au filet" },
    { tour: "3e tour", adv: "pilulier", surf: "resine", but: 4, service: 1, nouveau: "Résine rapide, et le service est à vous : placez-le" },
    { tour: "Huitième", adv: "centri", surf: "kaolin", but: 5, nouveau: "Balles liftées : avancez, prenez-les tôt après le rebond" },
    { tour: "Quart", adv: "bras", surf: "mouille", but: 5, nouveau: "Carrelage mouillé : on glisse, anticipez vos appuis" },
    { tour: "Demi", adv: "autoclave", surf: "tapis", but: 5, nouveau: "Frappes lourdes sur tapis rapide : le rebond reste bas" },
    { tour: "Finale", adv: "isolateur", surf: "paillasse", but: 7, decisif: 1, nouveau: "Jeu décisif : 7 points, avec deux points d'écart" },
  ];
  function tour(n) {
    const k = n < 8 ? 0 : 1 + Math.floor((n - 8) / 7), d = n < 8 ? TOURS[n] : TOURS[1 + (n - 8) % 7], a = Object.assign({}, ADV[d.adv]);
    // De tour en tour, puis de tournoi en tournoi, l'adversaire court plus vite, réagit plus tôt, se trompe moins et frappe plus fort.
    const f = Math.min(n + DUR.masters * k, 34);
    a.vit *= 1 + DUR.vit * f; a.reac *= Math.max(0.4, 1 - DUR.reac * f); a.sigma *= Math.max(0.35, 1 - DUR.sigma * f); a.filet *= Math.max(0.3, 1 - DUR.filet * f); a.vb *= 1 + DUR.vb * f; a.vs *= 1 + DUR.vb * f; a.usure = DUR.usure / (1 + n / 6);
    const nom = a.nom, titre = (k ? "Masters " + (k + 1) + ", " + d.tour.toLowerCase() : d.tour) + " : " + nom;
    return {
      k, d, a, surf: SURF[d.surf], but: d.but, decisif: !!d.decisif, amorti: n >= 1, lob: n >= 2, service: n >= 3,
      titre: titre.length <= 34 ? titre : (k ? "Masters " + (k + 1) : d.tour) + " : " + nom,
      objectif: d.decisif ? "Jeu décisif : 7 points, deux d'écart, sur " + SURF[d.surf].nom : "Premier à " + d.but + " points, sur " + SURF[d.surf].nom,
      nouveau: n < 8 ? d.nouveau : n === 8 ? "Nouveau tournoi : tous vos adversaires ont progressé" : (n - 8) % 7 === 0 ? "Encore un tournoi : ils courent et frappent plus fort" : undefined,
    };
  }
  const hasard = graine => { let a = graine | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  function creer(n, graine) {
    const T = tour(n), h = hasard(graine || 20270106 + n * 977), g = () => (h() + h() + h() + h() - 2) * 1.7;
    return {
      n, T, a: T.a, surf: T.surf, h, g, t: 0, acc: 0, phase: "attente", att: 1.1, pour: 0, contre: 0, serveur: 0, essai: 1, joues: 0,
      pj: { x: XC, y: 456, vx: 0, vy: 0, cx: XC, cy: 456 }, ad: { x: XC, y: T.a.base, vx: 0, vy: 0, cx: XC, cy: T.a.base, reac: 0, plan: null, arrive: 0, maison: T.a.base },
      balle: null, arme: null, tap: false, curseur: { x: XC, sens: 1 }, echange: 0, touchesAdv: 0, msg: "", msgT: -9, frappe: [-9, -9], fini: false, gagne: false,
      journal: [], stats: { points: 0, aces: 0, amortis: 0, lobs: 0, volees: 0, echange: 0 },
    };
  }
  // Une balle frappée : elle vole jusqu'à son point de chute (tx, ty), rebondit, puis file jusqu'à son second rebond.
  function balle(s, par, x0, y0, z0, tx, ty, type, vm, filet) {
    const c = COUPS[type], d = Math.hypot(tx - x0, ty - y0) || 1;
    // L'échange s'emballe : chaque frappe va un peu plus vite que la précédente (sauf lob et amorti, coups de toucher).
    const T = type === "lob" ? 1.1 + d / 900 : d / (c.v * (vm || 1) * (type === "amorti" ? 1 : 1 + DUR.rythme * Math.min(s.echange, 16)));
    const hb = c.hb * s.surf.kh, vz2 = Math.sqrt(2 * GR * hb), T2 = 2 * vz2 / GR, ux = (tx - x0) / d, uy = (ty - y0) / d, v2 = d / T * c.kv * s.surf.kv;
    return { par, type, x: x0, y: y0, z: z0, x0, y0, z0, tx, ty, T, vz0: (0.5 * GR * T * T - z0) / T, t: 0, seg: 1, ux, uy, v2, vz2, T2, filet: !!filet, dprev: null };
  }
  // Où sera la balle b dans tt secondes (tt compté depuis maintenant) ? Rend null après son second rebond.
  function futur(b, tt) {
    let t = b.t + tt, seg = b.seg;
    if (seg === 1 && t >= b.T) { t -= b.T; seg = 2; }
    if (seg === 1) return { x: b.x0 + (b.tx - b.x0) * t / b.T, y: b.y0 + (b.ty - b.y0) * t / b.T, z: b.z0 + b.vz0 * t - 0.5 * GR * t * t, seg };
    return t > b.T2 ? null : { x: b.tx + b.ux * b.v2 * t, y: b.ty + b.uy * b.v2 * t, z: b.vz2 * t - 0.5 * GR * t * t, seg };
  }
  const dedans = b => b.tx >= XG - 2 && b.tx <= XD + 2 && (b.type === "service" ? (b.par ? b.ty >= YN && b.ty <= SP + 2 : b.ty <= YN && b.ty >= SF - 2) : (b.par ? b.ty > YN && b.ty <= YP + 2 : b.ty < YN && b.ty >= YF - 2));
  // Où un joueur m (0 : vous, 1 : l'adversaire) peut-il prendre la balle ? On essaie des instants de sa trajectoire : il faut qu'elle soit de son
  // côté, à hauteur de raquette, et qu'il ait le temps d'y courir. pref : la profondeur où il aime frapper. Rend le meilleur rendez-vous.
  function planifier(s, b, qui, m, vit, avant, arriere, retard, pref) {
    let mieux = null;
    const fin = (b.seg === 1 ? b.T - b.t : -b.t) + b.T2;
    for (let i = 1; i <= 28; i++) {
      const tt = fin * i / 28 - 0.02, p = tt > 0 && futur(b, tt);
      if (!p || p.z > ZMAX - 8 || (b.type === "service" && p.seg === 1)) continue;
      if (qui ? p.y > YN - 24 || p.y < 44 : p.y < YN + 24 || p.y > 488) continue;
      const dy = p.y - m.y, versFilet = qui ? dy > 0 : dy < 0, ky = versFilet ? avant : arriere, marge = tt - retard - Math.hypot(p.x - m.x, dy / ky) / vit;
      const note = marge >= 0.06 ? 1000 - Math.abs(p.y - pref) : marge;
      if (!mieux || note > mieux.note) mieux = { x: p.x, y: p.y, t: tt, marge, note };
    }
    return mieux;
  }
  // La visée du joueur : u dit où la balle touche la spatule (-1 bord gauche, 1 bord droit). Tout au bord, la balle part dehors.
  function viseJoueur(u, type, py) {
    const tx = XC + borne(u * 1.12, -1.2, 1.2) * 130;
    return [tx, type === "amorti" ? YN - 26 - Math.max(0, py - 390) * 0.55 : type === "lob" ? YF + 24 : type === "volee" ? YF + 46 : type === "smash" ? YF + 64 : YF + 34];
  }
  function annonce(s, m) { s.msg = m; s.msgT = s.t; }
  function point(s, gagnant, raison) {
    const b = s.balle, st = s.stats;
    s.balle = null; s.joues++;
    s.journal.push((gagnant ? "perdu" : "gagné") + " " + raison + " " + b.type + (b.par ? " de l'adversaire" : " du joueur"));
    if (gagnant === 0) {
      s.pour++; st.points++;
      const net = raison === "gagnant";
      if (net && b.type === "service" && !s.touchesAdv) { st.aces++; annonce(s, "Ace !"); }
      // L'adversaire apprend : amorti une fois, il se replace plus près du filet ; lobé, il y monte moins volontiers.
      else if (net && b.type === "amorti") { st.amortis++; s.a.base = Math.min(118, s.a.base + 20); annonce(s, "Amorti gagnant"); }
      else if (net && b.type === "lob") { st.lobs++; s.a.monte *= 0.6; annonce(s, "Lob gagnant"); }
      else if (net && (b.type === "volee" || b.type === "smash")) { st.volees++; annonce(s, b.type === "smash" ? "Smash gagnant" : "Volée gagnante"); }
      else annonce(s, net ? "Coup gagnant" : raison === "filet" ? "Il met la balle dans le filet" : "Il sort la balle");
    } else {
      s.contre++;
      annonce(s, raison === "double" ? "Double faute" : raison === "filet" ? "Dans le filet" : raison === "faute" ? "Dehors" : "Point pour " + s.a.nom);
    }
    st.echange = Math.max(st.echange, s.echange);
    const but = s.T.but, m = Math.max(s.pour, s.contre), e = Math.abs(s.pour - s.contre);
    if (s.T.decisif ? (m >= but && e >= 2) || m >= 12 : m >= but) { s.fini2 = true; s.gagne = s.pour > s.contre; }
    // Le service change à chaque point ; en jeu décisif, tous les deux points après le premier.
    s.serveur = s.T.decisif ? Math.floor((s.joues + 1) / 2) % 2 : s.joues % 2;
    s.essai = 1; s.phase = "point"; s.att = s.fini2 ? 1.4 : 1.1; s.arme = null;
  }
  function servir(s) {
    const a = s.a;
    s.echange = 0; s.touchesAdv = 0;
    if (s.serveur) {
      const cote = s.h() < 0.5 ? -1 : 1;
      s.balle = balle(s, 1, s.ad.x, YF - 2, 58, XC + cote * (30 + s.h() * a.place * 95), SP - 24 + s.g() * 5, "service", a.vs / 500);
      s.frappe[1] = s.t; s.phase = "echange";
    } else if (s.T.service) { s.phase = "curseur"; s.curseur.x = XC + (s.h() - 0.5) * 120; s.tap = false; }
    else { s.balle = balle(s, 0, s.pj.x, s.pj.y, 50, XC + s.g() * 34, SF + 30, "service", 0.8); s.frappe[0] = s.t; s.phase = "echange"; viserAdv(s); }
  }
  // L'adversaire choisit son rendez-vous avec la balle, après son temps de réaction.
  function viserAdv(s) {
    const a = s.a, m = s.ad;
    // Au retour de service, il est sur ses appuis : il part deux fois plus tôt.
    const reac = s.balle.type === "service" ? a.reac / 2 : a.reac;
    m.plan = planifier(s, s.balle, 1, m, a.vit, a.avant, a.arriere, reac, m.y > 170 ? m.y : a.base);
    m.reac = reac; m.arrive = 0;
  }
  function frappeJoueur(s, b) {
    const m = s.pj, u = borne((b.x - m.x) / REACH, -1, 1), volee = b.seg === 1;
    const type = s.arme || (volee ? (b.z > 52 ? "smash" : "volee") : "coup"), v = viseJoueur(u, type, m.y);
    s.balle = balle(s, 0, b.x, m.y, borne(b.z, 12, 50), v[0], v[1], type, 1);
    s.arme = null; s.echange++; s.frappe[0] = s.t;
    viserAdv(s);
  }
  function frappeAdv(s, b) {
    const a = s.a, m = s.ad, pj = s.pj, h = s.h, auFilet = m.y > 170;
    // Pris de vitesse (arrivé tard sur la balle), il vise moins juste et fait plus de fautes. Plus l'échange dure, plus il craque.
    const stress = m.arrive ? 1 - borne((s.t - m.arrive) / 0.22, 0, 1) : 1;
    let type = b.seg === 1 ? (b.z > 52 ? "smash" : "volee") : "coup";
    if (b.seg === 2) { if (pj.y < 345 && h() < a.lob) type = "lob"; else if (pj.y > 452 && h() < a.amorti) type = "amorti"; else if (h() < a.lift) type = "lift"; }
    const cote = Math.abs(pj.x - XC) < 22 ? (h() < 0.5 ? -1 : 1) : pj.x < XC ? 1 : -1, flou = a.sigma * (1 + 1.6 * stress);
    const tx = XC + cote * a.place * 118 + s.g() * flou;
    const ty = (type === "amorti" ? YN + 30 : type === "lob" ? YP - 26 : type === "lift" ? YP - 92 : type === "volee" ? YP - 62 : type === "smash" ? YP - 72 : YP - 36) + s.g() * flou * 0.5;
    s.balle = balle(s, 1, b.x, m.y, borne(b.z, 12, 50), tx, ty, type, a.vb, h() < a.filet * (0.35 + 1.4 * stress) * (1 + a.usure * s.echange));
    s.echange++; s.touchesAdv++; s.frappe[1] = s.t;
    // Replacement : au centre, sur sa ligne ; le volleyeur suit sa balle au filet quand elle est assez profonde.
    m.maison = a.monte && type !== "lob" && type !== "amorti" && h() < a.monte ? 214 : a.base;
    m.plan = null; m.cx = XC + (tx - XC) * 0.12; m.cy = m.maison; m.arrive = 0;
  }
  function bouger(m, vmax, dt, glisse, x0, x1, y0, y1, avant, arriere, versHaut) {
    const dx = borne(m.cx, x0, x1) - m.x, dy = borne(m.cy, y0, y1) - m.y, d = Math.hypot(dx, dy);
    let vx = 0, vy = 0;
    if (d > 0.01) {
      const ky = (dy < 0) === versHaut ? avant : arriere, v = Math.min(vmax / Math.hypot(dx / d, dy / d / ky), d / dt);
      vx = dx / d * v; vy = dy / d * v;
    }
    if (glisse) { const A = 3400 * dt; m.vx += borne(vx - m.vx, -A, A); m.vy += borne(vy - m.vy, -A, A); } else { m.vx = vx; m.vy = vy; }
    m.x = borne(m.x + m.vx * dt, x0, x1); m.y = borne(m.y + m.vy * dt, y0, y1);
    return d;
  }
  function unPas(s) {
    const dt = PAS, a = s.a, pj = s.pj, ad = s.ad;
    s.t += dt;
    bouger(pj, VJ, dt, s.surf.glisse, 18, 342, YN + 22, 488, 1, 1, true);
    if (ad.plan) { ad.reac -= dt; if (ad.reac <= 0) { ad.cx = ad.plan.x; ad.cy = ad.plan.y; } }
    const reste = bouger(ad, a.vit, dt, s.surf.glisse, 18, 342, 44, YN - 22, a.avant, a.arriere, false);
    if (ad.plan && ad.reac <= 0 && reste < 3 && !ad.arrive) ad.arrive = s.t;
    if (s.phase === "attente" || s.phase === "point") {
      s.att -= dt;
      if (s.att <= 0) { if (s.fini2) { s.fini = true; return; } ad.plan = null; ad.cx = XC; ad.cy = ad.maison = a.base; servir(s); }
      return;
    }
    if (s.phase === "curseur") {
      const c = s.curseur, v = (s.essai === 1 ? 300 : 190) * (1 + 0.04 * Math.min(s.T.k, 6));
      c.x += c.sens * v * dt;
      if (c.x > XD + 26) { c.x = XD + 26; c.sens = -1; } else if (c.x < XG - 26) { c.x = XG - 26; c.sens = 1; }
      if (s.tap) {
        s.tap = false;
        s.balle = balle(s, 0, pj.x, pj.y, 58, c.x, SF + 28, "service", s.essai === 1 ? 1.04 : 0.84);
        s.frappe[0] = s.t; s.phase = "echange"; viserAdv(s);
      }
      return;
    }
    const b = s.balle;
    b.t += dt;
    if (b.seg === 1) {
      const k = b.t / b.T;
      b.x = b.x0 + (b.tx - b.x0) * k; b.y = b.y0 + (b.ty - b.y0) * k; b.z = b.z0 + b.vz0 * b.t - 0.5 * GR * b.t * b.t;
      if (b.filet && (b.par ? b.y >= YN - 3 : b.y <= YN + 3)) return point(s, 1 - b.par, "filet");
      if (b.t >= b.T) {
        if (!dedans(b)) {
          if (b.type === "service" && !b.par && s.essai === 1) { s.essai = 2; s.balle = null; s.phase = "curseur"; s.tap = false; annonce(s, "Faute : deuxième balle"); return; }
          return point(s, 1 - b.par, b.type === "service" && !b.par ? "double" : "faute");
        }
        b.seg = 2; b.t -= b.T; b.rebond = s.t;
      }
    }
    if (b.seg === 2) {
      b.x = b.tx + b.ux * b.v2 * b.t; b.y = b.ty + b.uy * b.v2 * b.t; b.z = Math.max(0, b.vz2 * b.t - 0.5 * GR * b.t * b.t);
      if (b.t >= b.T2) return point(s, b.par, "gagnant");
    }
    // La frappe : la balle passe à la profondeur du receveur, à portée de raquette et pas trop haut. Un service doit d'abord rebondir.
    const rec = 1 - b.par, m = rec ? ad : pj, cote = rec ? b.y < YN - 4 : b.y > YN + 4, d = b.y - m.y;
    if (cote && b.dprev !== null && d * b.dprev <= 0 && Math.abs(b.x - m.x) <= REACH && b.z <= ZMAX && (b.seg === 2 || b.type !== "service")) return rec ? frappeAdv(s, b) : frappeJoueur(s, b);
    b.dprev = cote ? d : null;
  }
  function pas(s, dt) { s.acc += dt; while (s.acc >= PAS && !s.fini) { s.acc -= PAS; unPas(s); } }
  // Le score : 1 000 points (fois le coefficient du niveau) pour une victoire au plus juste, davantage avec de l'écart et de beaux points.
  function score(s) {
    const st = s.stats, coef = 1 + s.n / 2;
    // Tant que le match n'est pas gagné, seuls les points marqués comptent : c'est aussi le score annoncé en direct à la salle.
    const brut = s.gagne ? Math.min(3000, 1000 + 200 * (s.pour - s.contre - 1) + 120 * (st.aces + st.amortis + st.lobs + st.volees) + 20 * Math.min(10, st.echange)) : Math.min(900, 150 * s.pour);
    return Math.round(brut * coef / 10) * 10;
  }

  /* ================= Dessin et commandes (navigateur seulement) ================= */
  function jouer(el, opt) {
    const { cv, ctx, xDe, liberer } = monter(el, H + DY), s = creer(opt.niveau, (Math.random() * 1e9) | 0), T = s.T, su = s.surf;
    cv.style.touchAction = "none";
    cv.setAttribute("aria-label", "Le tournoi de paillasse. Déplacez votre spatule au doigt, à la souris ou aux flèches. Touche A : amorti. Touche L : lob. Espace : servir.");
    const tactile = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    const yDe = e => { const q = cv.getBoundingClientRect(); return (e.clientY - q.top) / q.height * (H + DY) - DY; };
    let clos = false, arrete = false, minuterie = 0, fiche = !!opt.fiche;
    if (opt.espion) opt.espion(s);   // pour le banc d'essai : l'état du match, en lecture
    const touches = {}, doigts = new Map();
    const armer = t => { if (t === "amorti" ? T.amorti : T.lob) { s.arme = s.arme === t ? null : t; vib(8); } };
    const suivre = e => { s.pj.cx = xDe(e); s.pj.cy = yDe(e) - (e.pointerType === "touch" ? 34 : 0); };
    const appui = e => {
      e.preventDefault(); cv.focus({ preventScroll: true });
      const x = xDe(e), y = yDe(e), debut = fiche;
      fiche = false;   // le doigt qui ferme la fiche des règles pilote déjà la spatule
      if (!debut && y > 500 && (T.amorti || T.lob)) { armer(x < W / 2 ? "amorti" : "lob"); return; }
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      doigts.set(e.pointerId, 1); suivre(e);
      if (s.phase === "curseur") s.tap = true;
    };
    const glisse = e => { if (fiche) return; if (e.pointerType === "mouse" ? yDe(e) <= 500 || doigts.has(e.pointerId) : doigts.has(e.pointerId)) suivre(e); };
    const relache = e => doigts.delete(e.pointerId);
    const clavier = (e, v) => {
      const k = e.key, f = { ArrowLeft: "g", ArrowRight: "d", ArrowUp: "h", ArrowDown: "b" }[k];
      if (v && (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName || ""))) return;
      if (f) { touches[f] = v; if (v) e.preventDefault(); return; }
      if (!v || e.repeat) return;
      if (k === " " || k === "Enter") { e.preventDefault(); if (fiche) fiche = false; else if (s.phase === "curseur") s.tap = true; }
      else if (k === "a" || k === "A") armer("amorti"); else if (k === "l" || k === "L") armer("lob");
    };
    const enfonce = e => clavier(e, true), leve = e => clavier(e, false), lache = () => { for (const k in touches) touches[k] = false; doigts.clear(); };
    cv.addEventListener("pointerdown", appui); cv.addEventListener("pointermove", glisse); cv.addEventListener("pointerup", relache); cv.addEventListener("pointercancel", relache);
    window.addEventListener("keydown", enfonce); window.addEventListener("keyup", leve); window.addEventListener("blur", lache);
    const retirer = () => {
      cv.removeEventListener("pointerdown", appui); cv.removeEventListener("pointermove", glisse); cv.removeEventListener("pointerup", relache); cv.removeEventListener("pointercancel", relache);
      window.removeEventListener("keydown", enfonce); window.removeEventListener("keyup", leve); window.removeEventListener("blur", lache);
    };
    // Une spatule vue de dessus : la lame fait raquette, le manche part vers l'arrière.
    function spatule(x, y, sens, coul, vif) {
      trait(ctx, 2.4);
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(x - 4.5, sens > 0 ? y + 3 : y - 22, 9, 19, 4); ctx.fill();
      ctx.fillStyle = vif ? Y : coul; ctx.beginPath(); ctx.roundRect(x - REACH, y - 5.5, REACH * 2, 11, 5.5); ctx.fill(); ctx.stroke();
    }
    function bouton(x, nom, touche, actif, dispo) {
      if (!dispo) return;
      ctx.fillStyle = actif ? Y : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.roundRect(x, 506, 164, 46, 14); ctx.fill();
      if (!actif) { ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 2; ctx.stroke(); }
      texte(ctx, nom, x + 82, tactile ? 530 : 524, 16, actif ? N : C);
      if (!tactile) texte(ctx, "touche " + touche, x + 82, 542, 10, actif ? N : "rgba(255,251,242,.7)");
    }
    function dessiner() {
      const f = su.fond, b = s.balle, pj = s.pj, ad = s.ad;
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, H + DY);
      ctx.save(); ctx.translate(0, DY);
      ctx.fillStyle = f[0]; ctx.fillRect(6, 14, W - 12, 484);                                                // les dégagements
      ctx.fillStyle = f[1]; ctx.fillRect(XG, YF, XD - XG, YP - YF);                                           // le court
      ctx.fillStyle = f[2]; ctx.fillRect(XG, SF, XD - XG, SP - SF);                                           // les carrés de service
      if (su.glisse) { ctx.strokeStyle = "rgba(255,251,242,.22)"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = 6; x < W; x += 44) { ctx.moveTo(x, 14); ctx.lineTo(x, 498); } for (let y = 14; y < 498; y += 44) { ctx.moveTo(6, y); ctx.lineTo(W - 6, y); } ctx.stroke(); }
      ctx.strokeStyle = C; ctx.lineWidth = 3; ctx.lineJoin = "miter"; ctx.lineCap = "butt"; ctx.beginPath();
      ctx.rect(XG, YF, XD - XG, YP - YF); ctx.moveTo(XG, SF); ctx.lineTo(XD, SF); ctx.moveTo(XG, SP); ctx.lineTo(XD, SP); ctx.moveTo(XC, SF); ctx.lineTo(XC, SP);
      ctx.moveTo(XC, YF); ctx.lineTo(XC, YF + 8); ctx.moveTo(XC, YP - 8); ctx.lineTo(XC, YP); ctx.stroke();
      texte(ctx, su.nom.toUpperCase(), 14, 488, 9, "rgba(38,7,109,.5)", "left");
      // Le filet : une réglette graduée, entre ses deux poteaux.
      trait(ctx, 2); ctx.fillStyle = C; ctx.beginPath(); ctx.rect(XG - 18, YN - 5, XD - XG + 36, 10); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 1; i * 8 < XD - XG + 36; i++) { ctx.moveTo(XG - 18 + i * 8, YN - 5); ctx.lineTo(XG - 18 + i * 8, i % 5 ? YN - 2 : YN + 1); } ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.arc(XG - 18, YN, 5, 0, 6.3); ctx.arc(XD + 18, YN, 5, 0, 6.3); ctx.fill();
      // Le service à placer : un repère glisse sur le carré adverse ; au-delà des lignes, c'est faute.
      if (s.phase === "curseur" && !clos) {
        ctx.fillStyle = "rgba(216,64,43,.35)"; ctx.fillRect(XG - 26, SF, 26, YN - 6 - SF); ctx.fillRect(XD, SF, 26, YN - 6 - SF);
        const x = s.curseur.x, ok = x >= XG && x <= XD;
        ctx.strokeStyle = ok ? Y : R; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, SF + 28, 12, 0, 6.3); ctx.moveTo(x - 18, SF + 28); ctx.lineTo(x + 18, SF + 28); ctx.moveTo(x, SF + 10); ctx.lineTo(x, SF + 46); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(50, 388, 260, 30, 15); ctx.fill();
        texte(ctx, (s.essai === 2 ? "2e balle : " : "") + (tactile ? "touchez pour servir" : "clic ou Espace pour servir"), XC, 404, 13, Y);
      }
      // La visée : là où partirait votre frappe si la balle arrivait maintenant sur votre spatule.
      if (b && b.par === 1 && s.phase === "echange") {
        let p = null; for (let i = 0; i < 60 && !p; i++) { const q = futur(b, i * 0.03); if (!q) break; if (q.y >= pj.y && q.z <= ZMAX && q.y > YN) p = q; }
        if (p && Math.abs(p.x - pj.x) <= REACH) {
          const type = s.arme || (p.seg === 1 ? "volee" : "coup"), v = viseJoueur((p.x - pj.x) / REACH, type, pj.y), dehors = v[0] < XG || v[0] > XD;
          ctx.strokeStyle = dehors ? R : "rgba(255,251,242,.9)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(v[0], v[1], 7, 0, 6.3); ctx.stroke();
        }
      }
      // L'adversaire : un automate, sa spatule devant lui.
      const vifA = s.t - s.frappe[1] < 0.12, vifJ = s.t - s.frappe[0] < 0.12;
      spatule(ad.x, ad.y, -1, s.a.coul, vifA);
      trait(ctx, 2.2); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(ad.x - 13, ad.y - 30, 26, 15, 5); ctx.fill();
      ctx.fillStyle = vifA ? Y : G; ctx.beginPath(); ctx.arc(ad.x - 5, ad.y - 22.5, 2.4, 0, 6.3); ctx.arc(ad.x + 5, ad.y - 22.5, 2.4, 0, 6.3); ctx.fill();
      spatule(pj.x, pj.y, 1, O, vifJ);
      // La balle : un comprimé sécable. Son ombre reste au sol, elle grossit en montant.
      if (b) {
        const r = 6.5 + Math.min(9, b.z / 16);
        ctx.fillStyle = "rgba(38,7,109,.22)"; ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.12, b.y + b.z * 0.1, 6.5, 4.2, 0, 0, 6.3); ctx.fill();
        trait(ctx, 2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.42, r, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.x - r + 2.5, b.y - b.z * 0.42); ctx.lineTo(b.x + r - 2.5, b.y - b.z * 0.42); ctx.stroke();
      }
      ctx.restore();
      // Le tableau d'affichage.
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, 40);
      texte(ctx, "Vous", 12, 13, 11, "rgba(255,251,242,.75)", "left"); texte(ctx, String(s.pour), 12, 28, 17, Y, "left");
      texte(ctx, s.a.court, W - 12, 13, 11, "rgba(255,251,242,.75)", "right"); texte(ctx, String(s.contre), W - 12, 28, 17, Y, "right");
      texte(ctx, T.decisif ? "Jeu décisif" : "Premier à " + T.but, XC, 13, 11, "rgba(255,251,242,.75)");
      texte(ctx, s.phase === "curseur" ? "à vous de servir" : s.phase === "echange" && s.echange === 0 ? (s.serveur ? "service adverse" : "votre service") : "", XC, 28, 11, C);
      ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(s.serveur ? W - 34 - (s.contre > 9 ? 8 : 0) : 34 + (s.pour > 9 ? 8 : 0), 28, 3.5, 0, 6.3); ctx.fill();
      // Les deux coups à armer avant la frappe.
      ctx.save(); ctx.translate(0, DY);
      ctx.fillStyle = N; ctx.fillRect(0, 498, W, H - 498);
      bouton(10, "AMORTI", "A", s.arme === "amorti", T.amorti); bouton(186, "LOB", "L", s.arme === "lob", T.lob);
      if (!T.amorti && !T.lob) texte(ctx, tactile ? "Glissez le doigt : la spatule suit" : "Souris ou flèches : la spatule suit", XC, 529, 13, "rgba(255,251,242,.8)");
      if (!clos && !fiche && s.t - s.msgT < 1.15) { ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(50, 196, 260, 36, 14); ctx.fill(); texte(ctx, s.msg, XC, 215, 15, Y); }
      if (clos) { ctx.fillStyle = "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(40, 212, 280, 96, 18); ctx.fill(); texte(ctx, s.gagne ? "Match gagné" : "Match perdu", XC, 244, 26, Y); texte(ctx, s.pour + " à " + s.contre, XC, 280, 17, C); }
      if (fiche) {
        ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(22, 96, 316, 330, 18); ctx.fill();
        texte(ctx, "Le tournoi de paillasse", XC, 126, 19, Y);
        const L = [tactile ? "Glissez le doigt : votre spatule suit," : "Souris ou flèches : votre spatule suit,", "en largeur comme en profondeur.", "La balle part du côté où elle touche", "la spatule. Tout au bord : dehors.", "Elle ne rebondit qu'une fois : avancez", "sur les balles courtes.", "Plus tard : AMORTI, LOB et service", "à placer, annoncés avant chaque match."];
        L.forEach((t, i) => texte(ctx, t, XC, 160 + i * 24 + Math.floor(i / 2) * 8, 13, C));
        ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(80, 380, 200, 32, 16); ctx.fill(); texte(ctx, tactile ? "Touchez pour jouer" : "Clic ou Espace pour jouer", XC, 397, 13, N);
      }
      ctx.restore();
    }
    const arret = boucle(dt => {
      if (!clos && !fiche) {
        const pj = s.pj, kx = (touches.d ? 1 : 0) - (touches.g ? 1 : 0), ky = (touches.b ? 1 : 0) - (touches.h ? 1 : 0);
        if (kx || ky) { pj.cx = borne(pj.x + kx * 70, 18, 342); pj.cy = borne(pj.y + ky * 70, YN + 22, 488); }
        const f0 = s.frappe[0], j0 = s.joues;
        pas(s, dt);
        if (s.frappe[0] !== f0) vib(10);
        if (s.joues !== j0 && opt.onScore) opt.onScore(score(s));   // un point vient de se jouer : la salle met sa barre à jour
        if (s.fini) {
          clos = true; lache();
          const st = s.stats, beaux = st.aces + st.amortis + st.lobs + st.volees;
          const detail = (s.gagne ? "Victoire " : "Défaite ") + s.pour + " à " + s.contre + " contre " + s.a.nom + (beaux ? ", " + pl(beaux, "beau point", "beaux points") : "") + ", plus long échange : " + pl(st.echange, "frappe", "frappes");
          minuterie = setTimeout(() => { arret(); liberer(); retirer(); if (!arrete) opt.onFin({ reussi: s.gagne, score: score(s), detail, stats: Object.assign({}, st) }); }, 1300);
        }
      }
      dessiner();
    });
    cv.focus({ preventScroll: true });
    return () => { arrete = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
  }
  PharmacoArcadeNiveaux.tennis = {
    stats: [{ cle: "points", nom: "Points gagnés" }, { cle: "aces", nom: "Aces" }, { cle: "amortis", nom: "Amortis gagnants" }, { cle: "lobs", nom: "Lobs gagnants" }, { cle: "volees", nom: "Volées gagnantes" }, { cle: "echange", nom: "Plus long échange", max: 1 }],
    niveau: n => { const t = tour(n), r = { titre: t.titre, objectif: t.objectif }; if (t.nouveau) r.nouveau = t.nouveau; return r; },
    jouer,
    _coeur: { creer, pas, score, tour, DUR, planifier, futur, viseJoueur, ADV, SURF, COUPS, REACH, ZMAX, VJ, XG, XD, XC, YN, YP, YF, SF, SP },
  };
})();
