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
  const ICI = typeof document !== "undefined" ? (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "") : "";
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

  /* ================= Dessins communs au jeu et aux règles illustrées ================= */
  // La balle porte le logo de la pharmacotechnie ; tant que l'image n'est pas là (ou si elle manque), c'est un comprimé sécable.
  const logo = typeof Image === "function" ? new Image() : null; if (logo) logo.src = ICI + "../../img/menu-pharmacogames.webp";
  const lame = (ctx, coul, vif) => { trait(ctx, 2.4); ctx.fillStyle = vif ? Y : coul; ctx.beginPath(); ctx.roundRect(-REACH, -5.5, REACH * 2, 11, 5.5); ctx.fill(); ctx.stroke(); };
  const yeux = (ctx, x, y, e, vif) => { ctx.fillStyle = vif ? Y : G; ctx.beginPath(); ctx.arc(x - e, y, 2.3, 0, 6.3); ctx.arc(x + e, y, 2.3, 0, 6.3); ctx.fill(); };
  // Chaque adversaire a sa silhouette, dessinée autour de l'origine : pilulier, bras robotisé, centrifugeuse, autoclave, isolateur, automate en rodage.
  function silhouette(ctx, qui, coul, vif, angle, c) {
    trait(ctx, 2.2);
    ctx.fillStyle = N; ctx.fillRect(-4, -14, 8, 12);
    if (qui === "pilulier") {                     // un semainier : quatre cases à couvercle
      ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-24, -36, 48, 22, 5); ctx.fill(); ctx.stroke();
      [Y, O, P, V].forEach((t, i) => { ctx.fillStyle = t; ctx.beginPath(); ctx.roundRect(-22 + i * 11, -34, 10, 8, 2); ctx.fill(); ctx.stroke(); });
      yeux(ctx, 0, -21, 6, vif);
    } else if (qui === "bras") {                  // un bras articulé : socle, coude, poignet
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-13, -40, 26, 9, 3); ctx.fill();
      for (const [w, t] of [[9, N], [4.5, coul]]) { ctx.strokeStyle = t; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(c * 17, -22); ctx.lineTo(0, -8); ctx.stroke(); }
      ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(0, -34, 3, 0, 6.3); ctx.arc(c * 17, -22, 3, 0, 6.3); ctx.fill(); yeux(ctx, 0, -41, 5, vif);
    } else if (qui === "centri") {                // un rotor et ses tubes, qui tournent
      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, -29, 17, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(0, -29, 12, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = N; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(Math.cos(angle + i * 1.047) * 8, -29 + Math.sin(angle + i * 1.047) * 8, 2.2, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = vif ? Y : G; ctx.beginPath(); ctx.arc(0, -29, 2.6, 0, 6.3); ctx.fill();
    } else if (qui === "autoclave") {             // une cuve couchée, son volant de porte et son manomètre
      ctx.fillStyle = "#D5D9E2"; ctx.beginPath(); ctx.roundRect(-24, -40, 48, 26, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(-6, -27, 9, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, -27); ctx.lineTo(3, -27); ctx.moveTo(-6, -36); ctx.lineTo(-6, -18); ctx.stroke();
      ctx.fillStyle = vif ? Y : C; ctx.beginPath(); ctx.arc(14, -30, 5, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(14, -30); ctx.lineTo(17, -33); ctx.stroke();
      if (vif) { ctx.fillStyle = "rgba(255,251,242,.85)"; ctx.beginPath(); ctx.arc(-18, -46, 4, 0, 6.3); ctx.arc(-12, -51, 3, 0, 6.3); ctx.fill(); }
    } else if (qui === "isolateur") {             // une enceinte vitrée et ses deux ronds de gants
      ctx.fillStyle = "#D5D9E2"; ctx.beginPath(); ctx.roundRect(-25, -44, 50, 30, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-21, -41, 42, 13, 2); ctx.fill(); ctx.stroke(); yeux(ctx, 0, -35, 6, vif);
      ctx.fillStyle = V; ctx.beginPath(); ctx.arc(-10, -21, 5, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(10, -21, 5, 0, 6.3); ctx.fill(); ctx.stroke();
    } else {                                      // l'automate en rodage : une tête, une antenne
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-14, -32, 28, 18, 5); ctx.fill(); yeux(ctx, 0, -23, 5.5, vif);
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, -40); ctx.stroke(); ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(0, -41, 3, 0, 6.3); ctx.fill();
    }
    lame(ctx, coul, vif);
  }
  // Vous : une spatule tenue par une main gantée de nitrile.
  function main(ctx, vif) {
    trait(ctx, 2.2);
    ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-4.5, 3, 9, 15, 4); ctx.fill();
    ctx.fillStyle = B; ctx.beginPath(); ctx.arc(0, 20, 8, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, 25); ctx.lineTo(6, 25); ctx.stroke();
    lame(ctx, O, vif);
  }
  // La balle : le logo de l'unité sur un jeton clair.
  function jeton(ctx, r) {
    trait(ctx, 2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.fill(); ctx.stroke();
    if (logo && logo.complete && logo.naturalWidth) ctx.drawImage(logo, -r + 1.2, -r + 1.2, 2 * r - 2.4, 2 * r - 2.4);
    else { ctx.beginPath(); ctx.moveTo(-r + 2.5, 0); ctx.lineTo(r - 2.5, 0); ctx.stroke(); }
  }

  /* ================= Règles illustrées : des cartes animées de 160 x 120, une série par niveau ================= */
  // Le court d'une carte, vu comme dans le jeu : fond en haut (y = 16), filet en RN, votre ligne de fond en bas (y = 112).
  const RN = 58, rw = y => 46 + 22 * (y - 16) / 96, lis = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), entre = (v, a, b) => borne((v - a) / (b - a), 0, 1);
  const VIOLET = "#7A4FE0";
  function rCourt(c, surf) {
    const f = SURF[surf].fond, q = (y0, y1) => { c.beginPath(); c.moveTo(80 - rw(y0), y0); c.lineTo(80 + rw(y0), y0); c.lineTo(80 + rw(y1), y1); c.lineTo(80 - rw(y1), y1); c.closePath(); };
    c.fillStyle = f[0]; c.fillRect(0, 0, 160, 120);
    c.fillStyle = f[1]; q(16, 112); c.fill(); c.fillStyle = f[2]; q(36, 84); c.fill();
    if (surf === "mouille") {                     // joints du carrelage et flaques
      c.strokeStyle = "rgba(255,251,242,.34)"; c.lineWidth = 0.8; c.beginPath(); for (let x = 8; x < 160; x += 18) { c.moveTo(80 + (x - 80) * 0.8, 0); c.lineTo(x, 120); } for (let y = 10; y < 120; y += 16) { c.moveTo(0, y); c.lineTo(160, y); } c.stroke();
      for (const [x, y, r] of [[40, 98, 15], [122, 74, 11], [64, 28, 9]]) { c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.ellipse(x, y, r, r * 0.36, 0, 0, 6.3); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.ellipse(x - r * 0.3, y - 1, r * 0.3, 1, 0, 0, 6.3); c.fill(); }
    } else if (surf === "resine") {               // reflet d'un plafonnier
      c.fillStyle = "rgba(255,255,255,.13)"; c.beginPath(); c.moveTo(96, 0); c.lineTo(122, 0); c.lineTo(92, 120); c.lineTo(52, 120); c.closePath(); c.fill();
    } else if (surf === "kaolin") {               // traces de balai
      c.strokeStyle = "rgba(255,240,220,.26)"; c.lineWidth = 2.5; c.beginPath(); for (const y of [28, 50, 74, 100]) { c.moveTo(4, y); c.quadraticCurveTo(80, y + 8, 156, y - 2); } c.stroke();
    } else if (surf === "tapis") {                // trame du tapis
      c.strokeStyle = "rgba(0,0,0,.09)"; c.lineWidth = 0.7; c.beginPath(); for (let y = 3; y < 120; y += 4) { c.moveTo(0, y); c.lineTo(160, y); } c.stroke();
    }
    c.strokeStyle = C; c.lineWidth = 1.6; c.lineJoin = "round"; q(16, 112); c.stroke();
    c.beginPath(); c.moveTo(80 - rw(36), 36); c.lineTo(80 + rw(36), 36); c.moveTo(80 - rw(84), 84); c.lineTo(80 + rw(84), 84); c.moveTo(80, 36); c.lineTo(80, 84); c.stroke();
  }
  function rFilet(c) {
    const g = 80 - rw(RN) - 7, d = 80 + rw(RN) + 7;
    c.fillStyle = "rgba(38,7,109,.16)"; c.fillRect(g, RN, d - g, 4);
    c.strokeStyle = "rgba(38,7,109,.4)"; c.lineWidth = 0.6; c.beginPath(); for (let x = g + 4; x < d; x += 4) { c.moveTo(x, RN - 7); c.lineTo(x, RN); } c.moveTo(g, RN); c.lineTo(d, RN); c.stroke();
    c.fillStyle = C; c.strokeStyle = N; c.lineWidth = 1; c.beginPath(); c.rect(g, RN - 10, d - g, 3.6); c.fill(); c.stroke();
    c.fillStyle = N; c.beginPath(); c.roundRect(g - 2, RN - 12, 3.6, 14, 1.6); c.roundRect(d - 1.6, RN - 12, 3.6, 14, 1.6); c.fill();
  }
  const pose = (c, x, y, k, f) => { c.save(); c.translate(x, y); c.scale(k, k); f(); c.restore(); };
  const rSol = (c, x, y, rx) => { c.fillStyle = "rgba(38,7,109,.2)"; c.beginPath(); c.ellipse(x, y + 5, rx, 2.8, 0, 0, 6.3); c.fill(); };
  const rAdv = (c, qui, x, y, vif, s, sens) => { rSol(c, x, y, 17); pose(c, x, y, 0.55, () => silhouette(c, qui, ADV[qui].coul, vif, s * 5, sens || 1)); };
  const rMoi = (c, x, y, vif) => { rSol(c, x, y, 17); pose(c, x, y, 0.55, () => main(c, vif)); };
  // La balle d'une carte : p = [x, y au sol, hauteur]. Comme dans le jeu, elle monte à l'écran et grossit, son ombre reste au sol.
  function rBalle(c, p, s) {
    c.fillStyle = "rgba(38,7,109,.26)"; c.beginPath(); c.ellipse(p[0] + p[2] * 0.1, p[1] + p[2] * 0.05, 4.2, 2.5, 0, 0, 6.3); c.fill();
    pose(c, p[0], p[1] - p[2] * 0.42, 0.55, () => { c.rotate(s * 4); jeton(c, 9 + Math.min(8, p[2] / 9)); });
  }
  // Un vol de a vers b (k de 0 à 1), en cloche de hauteur h, parti de la hauteur z0.
  const rVol = (k, a, b, h, z0) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (z0 || 0) * (1 - k) + 4 * h * k * (1 - k)];
  const rFantome = (c, a, b, h) => { c.fillStyle = C; for (let i = 1; i < 9; i++) { const p = rVol(i / 9, a, b, h); c.beginPath(); c.arc(p[0], p[1] - p[2] * 0.42, 1.8, 0, 6.3); c.fill(); } };
  const rRebond = (c, p) => { c.strokeStyle = C; c.lineWidth = 1.3; c.beginPath(); c.ellipse(p[0], p[1], 6, 3.4, 0, 0, 6.3); c.stroke(); };
  // Le doigt : un rond clair cerclé de violet, plus petit quand il appuie ; sa trace suit le chemin f sur les derniers instants.
  function rDoigt(c, x, y, appui) { c.fillStyle = "rgba(255,251,242,.94)"; c.strokeStyle = VIOLET; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, appui ? 6 : 8, 0, 6.3); c.fill(); c.stroke(); }
  function rTrace(c, f, v, n) { for (let i = n; i >= 1; i--) { const p = f(v - i * 0.02); c.fillStyle = "rgba(122,79,224," + (0.55 * (1 - i / (n + 1))).toFixed(2) + ")"; c.beginPath(); c.arc(p[0], p[1], 3.4, 0, 6.3); c.fill(); } }
  // Coche verte ou croix rouge : la forme dit le bon et le mauvais geste, pas la couleur seule.
  function rMarque(c, x, y, ok, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.fillStyle = ok ? G : R; c.strokeStyle = C; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 9, 0, 6.3); c.fill(); c.stroke();
    c.lineWidth = 2.8; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
    if (ok) { c.moveTo(x - 4.6, y + 0.4); c.lineTo(x - 1.2, y + 3.8); c.lineTo(x + 4.8, y - 3.4); } else { c.moveTo(x - 3.8, y - 3.8); c.lineTo(x + 3.8, y + 3.8); c.moveTo(x + 3.8, y - 3.8); c.lineTo(x - 3.8, y + 3.8); }
    c.stroke(); c.restore();
  }
  // Les boutons du bas de l'écran, comme dans le jeu.
  function rBoutons(c, actif, lob) {
    c.fillStyle = N; c.fillRect(0, 99, 160, 21);
    [["AMORTI", 4], ["LOB", 82]].forEach(([nom, x], i) => {
      if (i && !lob) return;
      const on = actif === nom; c.fillStyle = on ? Y : "rgba(255,251,242,.14)"; c.beginPath(); c.roundRect(x, 102, 74, 15, 5); c.fill();
      if (!on) { c.strokeStyle = "rgba(255,251,242,.5)"; c.lineWidth = 1; c.stroke(); }
      texte(c, nom, x + 37, 110, 8.5, on ? N : C);
    });
  }
  const rFilees = (c, p, n) => { c.strokeStyle = "rgba(255,251,242,.85)"; c.lineWidth = 1.4; c.lineCap = "round"; c.beginPath(); for (let i = 0; i < n; i++) { const x = p[0] + (i - (n - 1) / 2) * 4.5; c.moveTo(x, p[1] - p[2] * 0.42 - 9); c.lineTo(x, p[1] - p[2] * 0.42 - 17 - (i % 2) * 4); } c.stroke(); };
  const CARTES = {
    // Niveau 1 : la spatule suit le doigt, en largeur comme en profondeur.
    glisser(c, s) {
      const v = (s % 4) / 4, f = w => [80 + 42 * Math.sin(w * 6.283), 100 + 8 * Math.cos(w * 6.283)], p = f(v);
      rCourt(c, "paillasse"); rAdv(c, "rodage", 80, 36, false, s); rFilet(c); rMoi(c, p[0], p[1] - 20, false); rTrace(c, f, v, 12); rDoigt(c, p[0], p[1], true);
    },
    // Niveau 1 : la balle part du côté où elle touche la spatule ; tout au bord, elle sort.
    viser(c, s) {
      const mal = s % 4 >= 2, v = (s % 2) / 2, px = 66, T = [px + (mal ? 15 : 7), 90, 0], but = mal ? [140, 30, 0] : [104, 30, 0];
      rCourt(c, "paillasse");
      if (mal) { c.fillStyle = "rgba(216,64,43,.45)"; c.beginPath(); c.moveTo(80 + rw(16), 16); c.lineTo(160, 16); c.lineTo(160, RN - 2); c.lineTo(80 + rw(RN - 2), RN - 2); c.closePath(); c.fill(); }
      rAdv(c, "rodage", 86, 36, v < 0.06, s);
      c.strokeStyle = mal ? R : C; c.lineWidth = 1.6; c.beginPath(); c.ellipse(but[0], but[1], 6.5, 4, 0, 0, 6.3); c.stroke();
      if (v >= 0.3) { c.strokeStyle = "rgba(255,251,242,.9)"; c.lineWidth = 1.2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(T[0], T[1] - 4); c.lineTo(but[0], but[1]); c.stroke(); c.setLineDash([]); }
      rFilet(c); rMoi(c, px, 90, v >= 0.3 && v < 0.42);
      c.fillStyle = Y; c.strokeStyle = N; c.lineWidth = 1; c.beginPath(); c.moveTo(T[0], 95); c.lineTo(T[0] - 3.5, 101); c.lineTo(T[0] + 3.5, 101); c.closePath(); c.fill(); c.stroke();   // où la balle touche la spatule
      rBalle(c, v < 0.3 ? rVol(v / 0.3, [86, 36], T, 16) : v < 0.55 ? rVol((v - 0.3) / 0.25, T, but, 14) : but, s);
      rDoigt(c, px, 111, true); rMarque(c, but[0] + (mal ? 8 : 14), but[1] - 13, !mal, entre(v, 0.55, 0.62));
    },
    // Niveau 1 : un seul rebond, on avance sur les balles courtes.
    monter(c, s) {
      const v = ((s + 0.6) % 3.5) / 3.5, R1 = [88, 70, 0], f = w => [89, 114 - 16 * lis(entre(w, 0.06, 0.34))], d = f(v), py = d[1] - 20;
      rCourt(c, "paillasse"); rAdv(c, "rodage", 80, 36, v < 0.06, s);
      if (v >= 0.25) { rRebond(c, R1); texte(c, "1", R1[0] + 11, R1[1], 9, C); }
      rFilet(c); rMoi(c, 89, py, v >= 0.37 && v < 0.47);
      rBalle(c, v < 0.25 ? rVol(v / 0.25, [80, 36], R1, 16) : v < 0.37 ? rVol((v - 0.25) / 0.3, R1, [91, 90], 9) : v < 0.62 ? rVol((v - 0.37) / 0.25, [89.2, 78, 0], [58, 26], 14, 8) : [58, 26, 0], s);
      rTrace(c, f, v, 14); rDoigt(c, d[0], d[1], true); rMarque(c, 122, 84, true, entre(v, 0.4, 0.47));
    },
    // Niveau 2 : l'amorti, armé avant la frappe, meurt derrière le filet ; le pilulier reste au fond.
    amorti(c, s) {
      const v = ((s + 1.8) % 4) / 4, D = [75, 47, 0], k = lis(entre(v, 0.36, 0.7));
      rCourt(c, "paillasse"); rAdv(c, "pilulier", 80 - 3 * k, 30 + 7 * k, v < 0.05, s);
      rFilet(c); rMoi(c, 80, 82, v >= 0.3 && v < 0.4); rBoutons(c, v >= 0.1 && v < 0.94 ? "AMORTI" : "", false);
      rBalle(c, v < 0.3 ? rVol(v / 0.3, [80, 30], [80, 82], 16) : v < 0.55 ? rVol((v - 0.3) / 0.25, [80, 82], D, 12, 6) : v < 0.68 ? rVol((v - 0.55) / 0.13, D, [74, 43], 3) : [74, 43, 0], s);
      rDoigt(c, 68, 112, v >= 0.1 && v < 0.2); rMarque(c, 104, 42, true, entre(v, 0.66, 0.73));
    },
    // Niveau 3 : le lob passe au-dessus du bras robotisé, collé au filet.
    lob(c, s) {
      const v = ((s + 2) % 4) / 4, D = [84, 24, 0];
      rCourt(c, "paillasse"); rAdv(c, "bras", 80, 50, v < 0.05, s, v > 0.5 ? -1 : 1);
      rFilet(c); rMoi(c, 80, 84, v >= 0.25 && v < 0.35); rBoutons(c, v >= 0.08 && v < 0.94 ? "LOB" : "", true);
      rBalle(c, v < 0.25 ? rVol(v / 0.25, [80, 50], [80, 84], 6, 8) : v < 0.7 ? rVol((v - 0.25) / 0.45, [80, 84], D, 62, 6) : v < 0.84 ? rVol((v - 0.7) / 0.14, D, [85, 15], 7) : [85, 15, 0], s);
      rDoigt(c, 146, 112, v >= 0.08 && v < 0.18); rMarque(c, 114, 26, true, entre(v, 0.7, 0.77));
    },
    // Niveau 4 : le service à placer, on touche quand le repère est dans le court.
    service(c, s) {
      const v = ((s + 2) % 4) / 4, x = 80 + 62 * Math.cos(6.283 * 1.25 * Math.min(v, 0.5)), y = 40, ok = Math.abs(x - 80) <= rw(y), D = [x, y, 0];
      rCourt(c, "resine");
      c.fillStyle = "rgba(216,64,43,.5)"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(80 + k * rw(36), 36); c.lineTo(80 + k * (rw(36) + 14), 36); c.lineTo(80 + k * (rw(RN - 3) + 14), RN - 3); c.lineTo(80 + k * rw(RN - 3), RN - 3); c.closePath(); c.fill(); }
      rAdv(c, "pilulier", 100, 30, false, s);
      rFilet(c); rMoi(c, 80, 92, v >= 0.5 && v < 0.6);
      c.strokeStyle = ok ? Y : R; c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, 6.5, 0, 6.3); c.moveTo(x - 10, y); c.lineTo(x + 10, y); c.moveTo(x, y - 10); c.lineTo(x, y + 10); c.stroke();
      if (v >= 0.5) rBalle(c, v < 0.75 ? rVol((v - 0.5) / 0.25, [80, 92], D, 12, 22) : v < 0.95 ? rVol((v - 0.75) / 0.2, D, [24, 24], 6) : [24, 24, 0], s);
      rDoigt(c, 118, 106, v >= 0.47 && v < 0.6); rMarque(c, x + 16, y - 14, true, entre(v, 0.75, 0.82));
    },
    // Niveau 4 : sur la résine, le rebond est plus bas et plus long que sur la paillasse (en pointillé).
    resine(c, s) {
      const v = ((s + 0.6) % 3) / 3, R1 = [96, 70, 0], f = w => [96, 100 + 12 * lis(entre(w, 0.05, 0.38))], d = f(v), p = v < 0.3 ? rVol(v / 0.3, [96, 30], R1, 14) : v < 0.48 ? rVol((v - 0.3) / 0.3, R1, [96, 114], 5) : v < 0.72 ? rVol((v - 0.48) / 0.24, [96, 96, 0], [104, 26], 14, 5) : [104, 26, 0];
      rCourt(c, "resine"); rAdv(c, "pilulier", 96, 30, v < 0.06, s);
      if (v >= 0.3) rRebond(c, R1);
      rFantome(c, R1, [96, 96], 15); rFilet(c); rMoi(c, 96, d[1] - 16, v >= 0.48 && v < 0.58);
      if (v >= 0.3 && v < 0.48) rFilees(c, p, 3);
      rBalle(c, p, s); rTrace(c, f, v, 12); rDoigt(c, d[0], d[1], true); rMarque(c, 132, 92, true, entre(v, 0.5, 0.57));
    },
    // Niveau 5 : la balle liftée rebondit très haut (en pointillé) ; on avance pour la prendre tôt.
    lift(c, s) {
      const v = ((s + 0.7) % 3.5) / 3.5, R1 = [96, 70, 0], f = w => [96, 114 - 12 * lis(entre(w, 0.05, 0.3))], d = f(v);
      rCourt(c, "kaolin"); rAdv(c, "centri", 96, 32, v < 0.06, s);
      if (v >= 0.28) rRebond(c, R1);
      rFantome(c, R1, [96, 116], 44); rFilet(c); rMoi(c, 96, d[1] - 20, v >= 0.384 && v < 0.48);
      rBalle(c, v < 0.28 ? rVol(v / 0.28, [96, 32], R1, 22) : v < 0.384 ? rVol((v - 0.28) / 0.4, R1, [96, 116], 44) : v < 0.62 ? rVol((v - 0.384) / 0.236, [96, 82, 0], [58, 26], 12, 30) : [58, 26, 0], s);
      rTrace(c, f, v, 13); rDoigt(c, d[0], d[1], true); rMarque(c, 132, 90, true, entre(v, 0.4, 0.47));
    },
    // Niveau 6 : sur le carrelage mouillé, la spatule continue de glisser quand le doigt s'arrête.
    glisse(c, s) {
      const v = ((s + 0.55) % 3.5) / 3.5, f = w => [46 + 50 * lis(entre(w, 0.1, 0.4)), 106], d = f(v), k = entre(v, 0.4, 0.72), x = v < 0.4 ? d[0] - 5 * Math.sin(3.1416 * entre(v, 0.1, 0.4)) : 96 + 19 * Math.sin(3.1416 * Math.sqrt(k));
      rCourt(c, "mouille"); rAdv(c, "bras", 80, 36, false, s); rFilet(c);
      if (v >= 0.4 && k < 1) { c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 1.5; c.lineCap = "round"; c.beginPath(); for (const y of [93, 97]) { c.moveTo(97, y); c.lineTo(x - 3, y); } c.stroke(); }
      if (v >= 0.4) { c.strokeStyle = VIOLET; c.lineWidth = 1.3; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(96, 100); c.lineTo(96, 76); c.stroke(); c.setLineDash([]); }   // là où le doigt s'est arrêté
      rMoi(c, x, 86, false); rTrace(c, f, v, 12); rDoigt(c, d[0], d[1], true);
    },
    // Niveau 7 : l'autoclave frappe lourd, la balle fuse au ras du tapis ; un pas en arrière.
    lourd(c, s) {
      const v = ((s + 0.6) % 3) / 3, R1 = [96, 78, 0], f = w => [96, 98 + 12 * lis(entre(w, 0, 0.22))], d = f(v), p = v < 0.2 ? rVol(v / 0.2, [96, 34], R1, 10) : v < 0.3 ? rVol((v - 0.2) / 0.25, R1, [96, 118], 4) : v < 0.56 ? rVol((v - 0.3) / 0.26, [96, 94, 0], [60, 26], 14, 4) : [60, 26, 0];
      rCourt(c, "tapis"); rAdv(c, "autoclave", 96, 34, v < 0.3, s);
      if (v >= 0.2) rRebond(c, R1);
      rFilet(c); rMoi(c, 96, d[1] - 16, v >= 0.3 && v < 0.4);
      if (v < 0.3) rFilees(c, p, 5);
      rBalle(c, p, s); rTrace(c, f, v, 12); rDoigt(c, d[0], d[1], true); rMarque(c, 132, 92, true, entre(v, 0.33, 0.4));
    },
    // Niveau 8 : le jeu décisif. 7 à 6 ne suffit pas, il faut deux points d'écart.
    decisif(c, s) {
      const v = (s % 3) / 3, bas = v >= 0.5, bat = 0.5 + 0.5 * Math.sin(s * 6.283);
      rCourt(c, "paillasse"); rFilet(c);
      c.fillStyle = "rgba(38,7,109,.93)"; c.beginPath(); c.roundRect(14, 8, 132, 104, 10); c.fill();
      pose(c, 58, 22, 0.42, () => main(c, false)); pose(c, 96, 34, 0.42, () => silhouette(c, "isolateur", ADV.isolateur.coul, false, 0, 1));
      [[62, "7", false], [91, "8", true]].forEach(([y, a, ok]) => {
        const ici = ok === bas;
        if (ici) { c.strokeStyle = ok ? Y : R; c.lineWidth = 1.6 + bat; c.beginPath(); c.roundRect(22, y - 13, 116, 26, 8); c.stroke(); }
        texte(c, a, 58, y + 1, 21, Y); texte(c, "6", 96, y + 1, 21, C); rMarque(c, 124, y, ok, 1);
      });
    },
    // Au-delà : les mêmes adversaires, plus rapides ; l'échange dure.
    masters(c, s, d) {
      const v = (s % 3) / 3, ax = 80 + 30 * Math.sin(6.283 * (v - 0.25)), f = w => [80 - 26 * Math.cos(6.283 * w), 108], p = f(v), A = [54, 88, 0], Z = [110, 34, 0];
      rCourt(c, d.surf); rAdv(c, d.adv, ax, 34, Math.abs(v - 0.5) < 0.05, s, Math.cos(6.283 * (v - 0.25)) < 0 ? -1 : 1);
      const sens = Math.cos(6.283 * (v - 0.25)) < 0 ? 1 : -1; c.strokeStyle = "rgba(255,251,242,.85)"; c.lineWidth = 1.4; c.lineCap = "round"; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(ax + sens * 21, 20 + i * 6); c.lineTo(ax + sens * (29 + (i % 2) * 5), 20 + i * 6); } c.stroke();
      rFilet(c); rMoi(c, p[0], 88, v < 0.05 || v > 0.95);
      rBalle(c, v < 0.5 ? rVol(v / 0.5, A, Z, 14, 4) : rVol((v - 0.5) / 0.5, Z, A, 14, 4), s); rTrace(c, f, v, 10); rDoigt(c, p[0], p[1], true);
    },
  };
  // Les cartes d'un niveau : trois gestes au premier, puis ce qui change à chaque tour du tournoi.
  function regles(n) {
    const d = tour(n).d, doigt = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    const carte = (titre, texte, nom) => ({ titre, texte, dessin: (c, L, H, s) => CARTES[nom](c, s, d) });
    if (n >= 8) return [carte("Tenez l'échange", "Nouveau tournoi : ils courent et frappent plus fort.", "masters")];
    return [
      [carte("Glissez la spatule", doigt ? "Elle suit votre doigt, en largeur et en profondeur." : "Elle suit la souris ou les flèches, dans tous les sens.", "glisser"),
        carte("Visez avec le bord", "La balle part du côté touché. Tout au bord : dehors.", "viser"),
        carte("Montez sur les courtes", "Un seul rebond permis : avancez avant le second.", "monter")],
      [carte("Armez l'AMORTI", (doigt ? "Touchez AMORTI" : "Touche A") + " avant de frapper : la balle meurt au filet.", "amorti")],
      [carte("Lobez le volleyeur", "Il colle au filet : " + (doigt ? "touchez LOB" : "touche L") + ", la balle passe au-dessus.", "lob")],
      [carte("Placez le service", (doigt ? "Touchez" : "Clic ou Espace") + " quand le repère est dans le court.", "service"),
        carte("Reculez sur la résine", "La balle rebondit bas et file vite.", "resine")],
      [carte("Prenez la balle tôt", "Balle liftée : elle rebondit haut. Avancez la cueillir.", "lift")],
      [carte("Freinez plus tôt", "Carrelage mouillé : la spatule glisse avant de s'arrêter.", "glisse")],
      [carte("Reculez d'un pas", "Frappes lourdes : la balle fuse au ras du tapis.", "lourd")],
      [carte("Gagnez de 2 points", "Jeu décisif : 7 points, avec deux points d'écart.", "decisif")],
    ][n];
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
    // Le doigt vise un point de l'écran : on le ramène dans le repère à plat du jeu (inverse de la perspective).
    const suivre = e => { const y = borne(yDe(e) - (e.pointerType === "touch" ? 34 : 0), YN + 22, 488); s.pj.cy = y; s.pj.cx = XC + (xDe(e) - XC) / (0.8 + 0.2 * (y - 14) / 484); };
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
    // Perspective légère : le fond du court est dessiné plus étroit que le devant. Seul l'affichage change, le jeu calcule à plat.
    const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ech = y => 0.8 + 0.2 * borne((y - 14) / 484, 0, 1), X = (x, y) => XC + (x - XC) * ech(y);
    const quad = (c, x0, x1, y0, y1) => { c.beginPath(); c.moveTo(X(x0, y0), y0); c.lineTo(X(x1, y0), y0); c.lineTo(X(x1, y1), y1); c.lineTo(X(x0, y1), y1); c.closePath(); };
    const ligne = (c, x0, y0, x1, y1) => { c.moveTo(X(x0, y0), y0); c.lineTo(X(x1, y1), y1); };
    // Le décor ne bouge pas : il est peint une fois dans une image, redessinée à chaque image du jeu (fluide sur téléphone).
    let fond = null;
    function decor() {
      if (fond && fond.width === cv.width && fond.height === cv.height) return fond;
      fond = document.createElement("canvas"); fond.width = cv.width; fond.height = cv.height;
      const c = fond.getContext("2d"), f = su.fond, h = hasard(11), nom = T.d.surf;
      c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
      c.fillStyle = N; c.fillRect(0, 0, W, H + DY); c.translate(0, DY);
      // La salle autour : des gradins sobres de chaque côté, garnis de flacons spectateurs.
      c.fillStyle = "#3A2187"; c.fillRect(0, 14, W, 484);
      const TEINTES = [P, V, Y, B, O, C];
      for (let r = 0; r < 3; r++) for (let y = 30; y < 430; y += 19) for (const cote of [-1, 1]) {
        const x = XC + cote * (ech(y) * 174 + 9 + r * 12); if (x < 5 || x > W - 5) continue;
        c.globalAlpha = 0.5 + 0.12 * r; c.fillStyle = TEINTES[Math.floor(h() * 6)]; c.beginPath(); c.roundRect(x - 3.5, y - 3 + (r % 2) * 9, 7, 9, 2); c.fill();
        c.fillStyle = N; c.fillRect(x - 2.5, y - 6 + (r % 2) * 9, 5, 3);
      }
      c.globalAlpha = 1;
      // Le sol : dégagements, court, carrés de service.
      c.fillStyle = f[0]; quad(c, 6, 354, 14, 498); c.fill();
      c.save(); c.clip();
      c.fillStyle = f[1]; quad(c, XG, XD, YF, YP); c.fill(); c.fillStyle = f[2]; quad(c, XG, XD, SF, SP); c.fill();
      // La matière de chaque surface.
      if (nom === "kaolin") {                       // terre battue : grain et traces de balai
        for (let i = 0; i < 420; i++) { const y = 16 + h() * 480; c.fillStyle = h() < 0.5 ? "rgba(120,50,20,.2)" : "rgba(255,240,220,.22)"; c.fillRect(X(8 + h() * 344, y), y, 1.6, 1.6); }
        c.strokeStyle = "rgba(255,240,220,.16)"; c.lineWidth = 5; for (let i = 0; i < 7; i++) { const y = 60 + i * 62; c.beginPath(); c.moveTo(X(10, y), y); c.quadraticCurveTo(XC, y + 16, X(350, y), y - 4); c.stroke(); }
      } else if (nom === "resine") {                // résine : reflets des plafonniers
        c.fillStyle = "rgba(255,255,255,.1)"; for (const x of [40, 150, 260]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 46, 14); c.lineTo(x + 6, 498); c.lineTo(x - 60, 498); c.closePath(); c.fill(); }
        c.fillStyle = "rgba(255,255,255,.14)"; for (const y of [120, 300, 420]) { c.beginPath(); c.ellipse(XC, y, 60 * ech(y), 7, 0, 0, 6.3); c.fill(); }
      } else if (nom === "mouille") {               // carrelage : joints en perspective, flaques
        c.strokeStyle = "rgba(255,251,242,.3)"; c.lineWidth = 1.5; c.beginPath(); for (let x = 4; x <= 356; x += 32) ligne(c, x, 14, x, 498); for (let y = 30; y < 498; y += 32) ligne(c, 6, y, 354, y); c.stroke();
        for (let i = 0; i < 6; i++) { const y = 60 + h() * 400, x = X(40 + h() * 280, y), rx = 16 + h() * 22; c.fillStyle = "rgba(255,255,255,.2)"; c.beginPath(); c.ellipse(x, y, rx, rx * 0.35, 0, 0, 6.3); c.fill(); c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(x - rx * 0.3, y - 1.5, rx * 0.3, 1.6, 0, 0, 6.3); c.fill(); }
      } else if (nom === "tapis") {                 // tapis : trame serrée et lés cousus
        c.strokeStyle = "rgba(0,0,0,.07)"; c.lineWidth = 1; c.beginPath(); for (let y = 16; y < 498; y += 5) ligne(c, 6, y, 354, y); c.stroke();
        c.strokeStyle = "rgba(255,251,242,.14)"; c.lineWidth = 2; c.beginPath(); for (const x of [93, 180, 267]) ligne(c, x, 14, x, 498); c.stroke();
      } else {                                      // paillasse : bandes alternées, comme un plan de travail lustré
        c.fillStyle = "rgba(255,255,255,.07)"; for (let y = YF; y < YP; y += 89) { quad(c, XG, XD, y, Math.min(YP, y + 44.5)); c.fill(); }
      }
      c.restore();
      // La paillasse du fond, avec son matériel.
      c.fillStyle = "#F7E7B8"; quad(c, 6, 354, 14, 27); c.fill(); c.strokeStyle = N; c.lineWidth = 2; c.beginPath(); ligne(c, 6, 27, 354, 27); c.stroke();
      [[48, B], [74, P], [112, C], [250, Y], [286, V], [316, O]].forEach(([x, t], i) => { const sx = X(x, 20); c.fillStyle = t; c.strokeStyle = N; c.lineWidth = 1.5; c.beginPath(); if (i % 3 === 2) { c.moveTo(sx - 3, 15); c.lineTo(sx + 3, 15); c.lineTo(sx + 7, 26); c.lineTo(sx - 7, 26); c.closePath(); } else c.roundRect(sx - 5, 16 - (i % 2) * 2, 10, 10 + (i % 2) * 2, 2); c.fill(); c.stroke(); });
      // Les lignes.
      c.strokeStyle = C; c.lineWidth = 3; c.lineJoin = "round"; c.lineCap = "butt"; quad(c, XG, XD, YF, YP); c.stroke();
      c.beginPath(); ligne(c, XG, SF, XD, SF); ligne(c, XG, SP, XD, SP); ligne(c, XC, SF, XC, SP); ligne(c, XC, YF, XC, YF + 8); ligne(c, XC, YP - 8, XC, YP); c.stroke();
      c.fillStyle = "rgba(38,7,109,.16)"; quad(c, XG - 20, XD + 20, YN, YN + 8); c.fill();                    // l'ombre du filet
      texte(c, su.nom.toUpperCase(), X(16, 488), 488, 9, "rgba(38,7,109,.5)", "left");
      return fond;
    }
    // Le filet en volume : deux poteaux, des mailles, et la réglette graduée en bande supérieure.
    function filet() {
      const g = X(XG - 18, YN), d = X(XD + 18, YN), h = 15;
      ctx.strokeStyle = "rgba(38,7,109,.38)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = g + 6; x < d; x += 7) { ctx.moveTo(x, YN - h); ctx.lineTo(x, YN); } ctx.moveTo(g, YN - 5); ctx.lineTo(d, YN - 5); ctx.moveTo(g, YN); ctx.lineTo(d, YN); ctx.stroke();
      trait(ctx, 1.8); ctx.fillStyle = C; ctx.beginPath(); ctx.rect(g, YN - h - 4, d - g, 7); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; g + i * 7 < d; i++) { ctx.moveTo(g + i * 7, YN - h - 4); ctx.lineTo(g + i * 7, YN - h - (i % 5 ? 2 : 0)); } ctx.stroke();
      ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(g - 4, YN - h - 7, 7, h + 10, 3); ctx.roundRect(d - 3, YN - h - 7, 7, h + 10, 3); ctx.fill();
    }
    const ombre = (x, y, rx) => { ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.beginPath(); ctx.ellipse(X(x, y), y + 9 * ech(y), rx * ech(y), 5 * ech(y), 0, 0, 6.3); ctx.fill(); };
    // Chaque adversaire a sa silhouette : on reconnaît le pilulier, le bras robotisé, la centrifugeuse, l'autoclave et l'isolateur.
    function automate(m, vif) {
      ombre(m.x, m.y, 32);
      ctx.save(); ctx.translate(X(m.x, m.y), m.y); ctx.scale(ech(m.y), ech(m.y)); silhouette(ctx, T.d.adv, s.a.coul, vif, calme ? 0.4 : s.t * 5, m.vx < -5 ? -1 : 1); ctx.restore();
    }
    function joueur(m, vif) {
      ombre(m.x, m.y, 32);
      ctx.save(); ctx.translate(X(m.x, m.y), m.y); ctx.scale(ech(m.y), ech(m.y)); main(ctx, vif); ctx.restore();
    }
    // La balle tourne sur elle-même. Son ombre reste au sol, elle grossit en montant.
    function comprime(b) {
      const e = ech(b.y), r = (9 + Math.min(8, b.z / 16)) * e, x = X(b.x, b.y), y = b.y - b.z * 0.42;
      ctx.fillStyle = "rgba(38,7,109,.24)"; ctx.beginPath(); ctx.ellipse(x + b.z * 0.1, b.y + b.z * 0.08, 7.5 * e, 4.5 * e, 0, 0, 6.3); ctx.fill();
      ctx.save(); ctx.translate(x, y); if (!calme) ctx.rotate((b.seg === 1 ? b.t : b.T + b.t) * (b.ux < 0 ? -4 : 4)); jeton(ctx, r); ctx.restore();
    }
    function bouton(x, nom, touche, actif, dispo) {
      if (!dispo) return;
      ctx.fillStyle = actif ? Y : "rgba(255,251,242,.14)"; ctx.beginPath(); ctx.roundRect(x, 506, 164, 46, 14); ctx.fill();
      if (!actif) { ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 2; ctx.stroke(); }
      texte(ctx, nom, x + 82, tactile ? 530 : 524, 16, actif ? N : C);
      if (!tactile) texte(ctx, "touche " + touche, x + 82, 542, 10, actif ? N : "rgba(255,251,242,.7)");
    }
    function dessiner() {
      const b = s.balle, pj = s.pj, ad = s.ad;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(decor(), 0, 0); ctx.restore();
      ctx.save(); ctx.translate(0, DY);
      // Le service à placer : un repère glisse sur le carré adverse ; au-delà des lignes, c'est faute.
      if (s.phase === "curseur" && !clos) {
        ctx.fillStyle = "rgba(216,64,43,.35)"; quad(ctx, XG - 26, XG, SF, YN - 6); ctx.fill(); quad(ctx, XD, XD + 26, SF, YN - 6); ctx.fill();
        const y = SF + 28, x = X(s.curseur.x, y), ok = s.curseur.x >= XG && s.curseur.x <= XD;
        ctx.strokeStyle = ok ? Y : R; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.3); ctx.moveTo(x - 18, y); ctx.lineTo(x + 18, y); ctx.moveTo(x, y - 18); ctx.lineTo(x, y + 18); ctx.stroke();
        ctx.fillStyle = "rgba(38,7,109,.88)"; ctx.beginPath(); ctx.roundRect(50, 388, 260, 30, 15); ctx.fill();
        texte(ctx, (s.essai === 2 ? "2e balle : " : "") + (tactile ? "touchez pour servir" : "clic ou Espace pour servir"), XC, 404, 13, Y);
      }
      // La visée : là où partirait votre frappe si la balle arrivait maintenant sur votre spatule.
      if (b && b.par === 1 && s.phase === "echange") {
        let p = null; for (let i = 0; i < 60 && !p; i++) { const q = futur(b, i * 0.03); if (!q) break; if (q.y >= pj.y && q.z <= ZMAX && q.y > YN) p = q; }
        if (p && Math.abs(p.x - pj.x) <= REACH) {
          const type = s.arme || (p.seg === 1 ? "volee" : "coup"), v = viseJoueur((p.x - pj.x) / REACH, type, pj.y), dehors = v[0] < XG || v[0] > XD;
          ctx.strokeStyle = dehors ? R : "rgba(255,251,242,.9)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(X(v[0], v[1]), v[1], 7, 5, 0, 0, 6.3); ctx.stroke();
        }
      }
      // De l'arrière vers l'avant : l'adversaire, la balle tant qu'elle est basse de son côté, le filet, vous, puis la balle.
      const loin = b && b.y < YN && b.z < 30;
      automate(ad, s.t - s.frappe[1] < 0.12);
      if (loin) comprime(b);
      filet();
      joueur(pj, s.t - s.frappe[0] < 0.12);
      if (b && !loin) comprime(b);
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
        const f0 = s.frappe[0], j0 = s.joues, p0 = s.pour;
        pas(s, dt);
        if (s.frappe[0] !== f0) { vib(10); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt("frappe", { cote: pj.x / 180 - 1 }); }
        if (s.joues !== j0 && window.PharmacoArcadeSon) PharmacoArcadeSon.evt(s.pour > p0 ? "pour" : "perdu"), PharmacoArcadeSon.etat({ ecart: (s.pour - s.contre) / 5 });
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
    regles, jouer,
    _coeur: { creer, pas, score, tour, DUR, planifier, futur, viseJoueur, ADV, SURF, COUPS, REACH, ZMAX, VJ, XG, XD, XC, YN, YP, YF, SF, SP },
  };
})();
