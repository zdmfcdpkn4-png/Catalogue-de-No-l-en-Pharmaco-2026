/* La borne souvenir : le bowling des niveaux 2 à 10 (demande du pharmacien, 30 décembre, d'après une note de conseils qu'il a jointe). Le niveau 1 reste le
   jeu du concours ; ici, les mêmes gestes (fixer la position, puis l'angle ; deux boutons d'effet), les mêmes flacons et le même comptage sur 300, mais :
   une piste qui s'allonge de 20 à 46 m, des obstacles propres à chaque décor qui se compliquent au fil des dix séries, des sols qui changent la course de la
   boule, des dispositions de flacons de plus en plus ouvertes, une ligne de visée de plus en plus courte. Après deux séries ratées, la visée s'allonge un peu ;
   après deux séries pleines, elle raccourcit (entre deux séries seulement). Aucun hasard dans la course de la boule ni dans les chocs.
   Le cœur (pistes, obstacles, physique) est séparé du dessin : node outils/arcade/souvenir-etalon.js bowling. jeux.js n'est pas modifié ; son comptage
   (_coeur.cumulBowling, marquesBowling, brutBowling, noteBowling) est repris tel quel.
   PharmacoSouvenirBowling.jouer(n, coeur) : n de 1 à 9 ; rend une fonction (element, { duree, onFin }) qui démarre la partie et rend sa fonction d'arrêt. */
(() => {
  /* ================= Le cœur ================= */
  const W = 360, HB = 574, B_HAUT = 66, GAUCHE = 46, DROITE = 314, TETE = 180, RB = 15, RQ = 11, RS = 7, PX_M = 346 / 18, NS = 10, SERIES = 10;
  // Chocs entre flacons : les valeurs du concours.
  const R = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, courbe: 200, couche: 4 };
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), rac = (x, y) => Math.sqrt(x * x + y * y);
  // Les dispositions : toujours dix flacons, le premier au plus près. ecart : ce qu'il reste à couvrir quand on vise le milieu, du plus serré au plus ouvert.
  const POSES = {
    triangle: [[180, 180], [161.5, 148], [198.5, 148], [143, 116], [180, 116], [217, 116], [124.5, 84], [161.5, 84], [198.5, 84], [235.5, 84]],
    sapin: [[180, 186], [166, 162], [194, 162], [150, 138], [180, 138], [210, 138], [164, 112], [196, 112], [166, 86], [194, 86]],
    losange: [[180, 186], [158, 160], [202, 160], [125, 134], [162, 134], [198, 134], [235, 134], [158, 108], [202, 108], [180, 82]],
    fleche: [[180, 186], [156, 164], [204, 164], [132, 142], [228, 142], [180, 142], [108, 120], [252, 120], [180, 114], [180, 88]],
    rangs: [[121, 176], [150, 176], [180, 176], [210, 176], [239, 176], [121, 120], [150, 120], [180, 120], [210, 120], [239, 120]],
    couronne: [[180, 184], [142, 172], [218, 172], [118, 142], [242, 142], [118, 108], [242, 108], [146, 82], [214, 82], [180, 128]],
    couloir: [[146, 180], [214, 180], [136, 152], [224, 152], [146, 124], [214, 124], [132, 98], [228, 98], [160, 82], [200, 82]],
    ailes: [[128, 178], [232, 178], [106, 154], [150, 154], [210, 154], [254, 154], [128, 128], [232, 128], [106, 102], [254, 102]],
    diagonale: [[104, 184], [122, 162], [146, 188], [140, 140], [160, 164], [178, 142], [178, 118], [202, 122], [218, 98], [238, 80]],
  };
  // Les obstacles. u : place sur la piste, 0 à la ligne de tir, 1 au premier flacon ; t : horloge, qui court aussi pendant la visée.
  //   seringue { u, l, v, ph }          la seringue de garde du concours : touchée, la boule est perdue
  //   plot { x, u, r, g }               la boule y rebondit ; amp, v, ph : il va et vient ; orb [rayon, vitesse, phase] : il tourne
  //   engin { u, l, e, amp, v, ph, g }  un corps allongé qui traverse la piste
  //   porte { u, per, part, ph, g }     deux vantaux ; ouverte pendant « part » de la période
  //   glace { a, b }                    l'effet n'y mord pas ; sable { a, b } : freine, l'effet y mord deux fois ; turbo { a, b } : accélère
  //   courant { a, b, f, per, ph }      pousse de côté ; à période, il s'inverse
  //   bord { a, b }                     rigole couverte : le bord renvoie la boule ; etroit { a, b, e } : la piste perd e de chaque côté
  //   puits { x, u, r, f }              attire la boule ; portail { x, u, x2, u2 } : on entre ici, on ressort là
  const plots = (g, r, ...L) => L.map(([x, u]) => ({ t: "plot", x, u, r, g }));
  // m : série, de 0 à 9 ; tard(k) : vrai à partir de la série k + 1.
  const PISTES = [
    { long: 20, aide: 0.75, dit: ["Une plaque de verglas : l'effet n'y prend pas", "La rigole est couverte près des flacons"], poses: ["triangle"],
      obs: m => [{ t: "glace", a: 0.3, b: 0.62 }, { t: "bord", a: 0.55, b: 1.3 }, { t: "seringue", u: m < 5 ? 0.7 : 0.76, l: 30, v: 1.7 + 0.05 * m }] },
    { long: 22, aide: 0.68, dit: ["Un crabe traverse la piste", "Le sable freine, et l'effet y mord deux fois plus"], poses: ["triangle", "triangle", "sapin"],
      obs: m => [{ t: "sable", a: 0.34, b: 0.56 }, { t: "engin", g: "crabe", u: 0.72, l: 14, e: 12, amp: 128, v: 1 + 0.05 * m }, ...(m > 2 ? [{ t: "engin", g: "crabe", u: 0.24, l: 14, e: 12, amp: 128, v: 1.15, ph: 2 }] : [])] },
    { long: 25, aide: 0.62, dit: ["Des souches : la boule y rebondit", "Les flacons changent de disposition"], poses: ["triangle", "losange", "triangle", "fleche"],
      obs: m => [...(m < 4 ? plots("souche", 15, [96, 0.45], [264, 0.45]) : m < 7 ? plots("souche", 15, [104, 0.3], [256, 0.62]) : plots("souche", 15, [180, 0.42], [84, 0.68], [276, 0.68])), ...(m > 2 ? [{ t: "seringue", u: 0.8, l: 30, v: 1.5 }] : [])] },
    { long: 28, aide: 0.56, dit: ["Un courant pousse la boule de côté, puis s'inverse", "Des méduses montent et descendent"], poses: ["losange", "triangle", "couronne", "triangle"],
      obs: m => [{ t: "courant", a: 0.22, b: 0.6, f: 150 + 8 * m, per: 6 }, { t: "plot", g: "meduse", x: 108, u: 0.72, r: 14, amp: 0, orb: [22, 1.5, 0] }, { t: "plot", g: "meduse", x: 252, u: 0.72, r: 14, orb: [22, -1.5, 1] }, ...(m > 5 ? [{ t: "plot", g: "meduse", x: 180, u: 0.8, r: 13, orb: [34, 1.2, 2] }] : [])] },
    { long: 31, aide: 0.5, dit: ["Le vent de sable souffle par rafales", "Les flacons s'écartent : visez d'abord un côté"], poses: ["triangle", "rangs", "couronne", "triangle", "ailes"],
      obs: m => [{ t: "courant", a: 0.1, b: 0.9, f: 50 + 4 * m, per: 4.6 }, { t: "sable", a: 0.4, b: 0.58 }, ...(m < 5 ? plots("cactus", 13, [120, 0.72], [240, 0.72]) : plots("cactus", 13, [180, 0.3], [112, 0.74], [248, 0.74]))] },
    { long: 34, aide: 0.44, dit: ["Un tapis turbo, et des voitures qui croisent", "Une barrière bat au bout de la rue"], poses: ["rangs", "triangle", "couloir", "losange"],
      obs: m => [{ t: "turbo", a: 0.08, b: 0.26 }, { t: "engin", g: "auto", u: 0.44, l: 24, e: 11, amp: 185, v: 0.95 + 0.03 * m }, ...(m > 0 ? [{ t: "engin", g: "auto", u: 0.6, l: 24, e: 11, amp: 185, v: 1.1, ph: 2.2 }] : []), ...(m > 2 ? [{ t: "porte", u: 0.8, per: 3.4, part: 0.62 }] : [])] },
    { long: 38, aide: 0.38, dit: ["La lave ronge les bords : la piste se resserre", "Des bombes de lave tournent au milieu"], poses: ["triangle", "fleche", "couloir", "triangle", "couronne"],
      obs: m => [{ t: "etroit", a: 0.28, b: 0.66, e: m < 5 ? 22 : 32 }, { t: "plot", g: "lave", x: 180, u: 0.78, r: 13, orb: [74, 1.1, 0] }, ...(m > 3 ? [{ t: "plot", g: "lave", x: 180, u: 0.78, r: 13, orb: [74, 1.1, 3.1416] }] : []), ...(m > 6 ? [{ t: "seringue", u: 0.18, l: 30, v: 1.4 }] : [])] },
    { long: 42, aide: 0.32, dit: ["Des planètes attirent la boule", "Un passage : on entre d'un côté, on ressort plus loin"], poses: ["couloir", "triangle", "diagonale", "ailes"],
      obs: m => [{ t: "puits", g: "planete", x: m % 2 ? 40 : 320, u: 0.42, r: 200, f: 400 }, ...(m > 2 ? [{ t: "portail", x: m % 2 ? 250 : 110, u: 0.5, x2: 180, u2: 0.78 }] : []), { t: "plot", g: "asteroide", x: 180, u: 0.66, r: 13, amp: 110, v: 1.2, ph: 0 }, ...(m > 3 ? [{ t: "plot", g: "asteroide", x: 180, u: 0.26, r: 13, amp: 110, v: 1.4, ph: 2 }] : [])] },
    { long: 46, aide: 0.26, dit: ["Tout se mêle : verglas, traîneaux, barrière", "Dix séries, neuf dispositions de flacons"], poses: ["triangle", "ailes", "couronne", "couloir", "diagonale", "rangs", "fleche", "losange", "sapin"],
      obs: m => [{ t: "glace", a: 0.3, b: 0.46 }, { t: "engin", g: "traineau", u: 0.2, l: 26, e: 12, amp: 190, v: 0.9 + 0.03 * m }, ...(m > 1 ? [{ t: "porte", u: 0.56, per: 3.2, part: 0.62 }] : []), ...(m > 3 ? [{ t: "seringue", u: 0.8, l: 34, v: 1.8 }] : []), ...(m > 6 ? plots("cadeau", 13, [100, 0.68], [260, 0.68]) : [])] },
  ];
  // Une piste prête : longueurs, vitesse (elle monte un peu avec la longueur), curseurs de visée.
  function piste(n) {
    const P = PISTES[n - 1], L = P.long * PX_M, k = (n - 1) / 8, vb = 540 * (1 + 0.42 * (L / 346 - 1)), T = L / vb;
    return { n, L, vb, dep: TETE + L, long: P.long, dit: P.dit, aide: P.aide, wp: 2.5 * (1 + 0.16 * k), wa: 3.6 * (1 + 0.16 * k), amp: 12 - 4 * k, courbe: R.courbe * Math.min(1, 0.95 * (0.64 / T) ** 1.5), pose: m => POSES[P.poses[m % P.poses.length]],
      obs: m => P.obs(m).map(o => { const y = u => TETE + L * (1 - u), q = Object.assign({}, o); if (o.u !== undefined) q.y = y(o.u); if (o.a !== undefined) { q.y1 = y(o.a); q.y0 = y(o.b); } if (o.u2 !== undefined) q.y2 = y(o.u2); return q; }) };
  }
  const xSeringue = (o, t) => 180 + ((DROITE - GAUCHE) / 2 - o.l - RS) * Math.sin(t * o.v + (o.ph || 0)), va = (o, t) => (o.amp || 0) * Math.sin(t * (o.v || 0) + (o.ph || 0));
  const placePlot = (o, t) => (o.orb ? [o.x + Math.cos(t * o.orb[1] + o.orb[2]) * o.orb[0], o.y + Math.sin(t * o.orb[1] + o.orb[2]) * o.orb[0] * (o.g === "meduse" ? 2 : 1)] : [o.x + va(o, t), o.y]);
  const xEngin = (o, t) => 180 + va(o, t), force = (o, t) => (o.per ? borne(1.7 * Math.sin(6.2832 * (t + (o.ph || 0)) / o.per), -1, 1) : 1) * o.f;
  const ouverte = (o, t) => { const u = (((t + (o.ph || 0)) / o.per) % 1 + 1) % 1; return u < o.part ? borne(Math.min(u, o.part - u) / 0.09, 0, 1) : 0; };        // 0 fermée, 1 grande ouverte
  const bouge = o => o.t === "seringue" || o.t === "engin" || o.t === "porte" || o.v || o.orb || o.per;
  function lancer(P, obs, x, angle, effet, pose, debout, t) {
    const a = angle * Math.PI / 180;
    return { P, obs, t, t0: t, boule: { x, y: P.dep, vx: Math.sin(a) * P.vb, vy: -Math.cos(a) * P.vb, tour: 0, effet: effet || 0, rigole: false, sortie: false, bloquee: false, heurts: 0, sas: 0 }, quilles: pose.map((p, i) => ({ x: p[0], y: p[1], vx: 0, vy: 0, la: debout[i], tombee: false, rot: 0 })), fini: false, par: "" };
  }
  // Un choc contre un corps dont le point le plus proche est (cx, cy), animé de la vitesse latérale w.
  function heurt(s, cx, cy, w, dist, e, g) {
    const b = s.boule, dx = b.x - cx, dy = b.y - cy, d = rac(dx, dy); if (d >= dist || d === 0) return; const nx = dx / d, ny = dy / d, vn = (b.vx - w) * nx + b.vy * ny; b.x = cx + nx * dist; b.y = cy + ny * dist; if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.heurts++; s.par = g; }
  }
  function pas(s, dt) {
    const b = s.boule, P = s.P; s.t += dt; const t = s.t;
    if (!b.sortie) {
      let mord = 1, e = 0, bord = false, frein = 0;
      if (!b.rigole) for (const o of s.obs) {
        const dans = o.y0 !== undefined && b.y > o.y0 && b.y < o.y1;
        if (o.t === "glace") { if (dans) mord = 0; } else if (o.t === "sable") { if (dans) { mord = 2; frein = 0.75; } } else if (o.t === "turbo") { if (dans) b.vy -= 620 * dt; }
        else if (o.t === "courant") { if (dans) b.vx += force(o, t) * dt; } else if (o.t === "bord") { if (dans) bord = true; } else if (o.t === "etroit") { if (dans) e = Math.max(e, o.e * borne(Math.min(b.y - o.y0, o.y1 - b.y) / 70, 0, 1)); }
        else if (o.t === "seringue") { if (!b.bloquee) { const sx = xSeringue(o, t), px = borne(b.x, sx - o.l, sx + o.l); if (rac(b.x - px, b.y - o.y) < RB + RS) { b.bloquee = true; s.par = "seringue"; b.vy = Math.abs(b.vy) * 0.45; b.vx = b.vx * 0.45 + (xSeringue(o, t) - xSeringue(o, t - dt)) / dt * 0.5; } } }
        else if (o.t === "plot") { const [x, y] = placePlot(o, t), [x1] = placePlot(o, t - dt); heurt(s, x, y, (x - x1) / dt * 0.6, RB + o.r, 0.75, o.g); }
        else if (o.t === "engin") { const x = xEngin(o, t); heurt(s, borne(b.x, x - o.l, x + o.l), o.y, (x - xEngin(o, t - dt)) / dt * 0.6, RB + o.e, 0.6, o.g); }
        else if (o.t === "porte") { const g = 134 * ouverte(o, t); if (Math.abs(b.y - o.y) < RB + 5) { if (b.x < 180 - g + RB) heurt(s, Math.min(b.x, 180 - g), o.y, 0, RB + 5, 0.5, "porte"); else if (b.x > 180 + g - RB) heurt(s, Math.max(b.x, 180 + g), o.y, 0, RB + 5, 0.5, "porte"); } }
        else if (o.t === "puits") { const dx = o.x - b.x, dy = o.y - b.y, d = rac(dx, dy); if (d < o.r && d > 8) { const k = o.f * (1 - d / o.r) * 1.6 / d; b.vx += dx * k * dt; b.vy += dy * k * dt * 0.4; } }
        else if (o.t === "portail") { if (!b.sas && rac(b.x - o.x, b.y - o.y) < 20) { b.sas = 1; b.x = o.x2; b.y = o.y2; } }
      }
      if (b.effet && !b.rigole && !b.bloquee) b.vx += b.effet * P.courbe * 2 * mord * borne((P.dep - b.y) / (P.dep - 208), 0, 1) * dt;
      if (frein) { const k = Math.max(0, 1 - frein * dt); if (rac(b.vx, b.vy) > 300) { b.vx *= k; b.vy *= k; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * (9 + 5 * b.effet);
      if (!b.rigole) { const g = GAUCHE + e, d = DROITE - e;
        if (bord) { if (b.x < g + RB) { b.x = g + RB; if (b.vx < 0) b.vx *= -0.55; } else if (b.x > d - RB) { b.x = d - RB; if (b.vx > 0) b.vx *= -0.55; } }
        else if (b.x < g + RB - 4 || b.x > d - RB + 4) { b.rigole = true; b.lave = e > 0; if (!e) b.x = b.x < 180 ? GAUCHE - 8 : DROITE + 8; b.vx = 0; } }
      if (b.y < -30 || b.y > P.dep + 80 || s.t - s.t0 > 7) b.sortie = true;
      if (!b.rigole) for (const q of s.quilles) { if (!q.la || q.tombee) continue; const dx = q.x - b.x, dy = q.y - b.y, d = rac(dx, dy); if (d < RB + RQ) { const nx = dx / d, ny = dy / d; q.tombee = true; const v = Math.min(1, 540 / Math.max(300, rac(b.vx, b.vy))); q.vx = nx * R.elan + b.vx * 0.22 * v; q.vy = ny * R.elan + b.vy * 0.22 * v; const k = (b.vx * nx + b.vy * ny) * 0.3; b.vx -= k * nx; b.vy -= k * ny; } }
    }
    let mu = false;
    for (const q of s.quilles) {
      if (!q.la || !q.tombee) continue; const v = rac(q.vx, q.vy); if (v < NS + 4) { q.vx = q.vy = 0; continue; } mu = true; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * v / 22; const f = Math.max(0, 1 - R.frein * dt); q.vx *= f; q.vy *= f;
      if (v > R.seuil) for (const o of s.quilles) { if (!o.la || o.tombee) continue; const dx = o.x - q.x, dy = o.y - q.y, d = rac(dx, dy); if (d >= RQ * 2 + R.couche || d === 0) continue; const nx = dx / d, ny = dy / d, vn = q.vx * nx + q.vy * ny; if (vn <= R.seuil * 0.5) continue; o.tombee = true; o.vx = nx * vn * R.relais; o.vy = ny * vn * R.relais; q.vx -= nx * vn * R.relais; q.vy -= ny * vn * R.relais; }
    }
    s.fini = b.sortie && !mu;
  }
  const tombees = s => s.quilles.filter(q => q.la && q.tombee).length;
  // La ligne de visée : la course de la boule sur une part de la piste, sans les flacons ni ce qui bouge.
  function trace(P, obs, x, angle, effet, part) { const s = lancer(P, obs.filter(o => !bouge(o) || o.t === "courant" && !o.per), x, angle, effet, POSES.triangle, Array(10).fill(false), 0), pts = [[x, P.dep - 20]], fin = P.dep - P.L * part; for (let i = 0; i < 400 && s.boule.y > fin && !s.boule.heurts && !s.boule.rigole && !s.boule.sortie; i++) { pas(s, 1 / 120); if (i % 5 === 4 && s.boule.y < P.dep - 20) pts.push([s.boule.x, s.boule.y]); } return pts; }

  /* ================= Le dessin (navigateur) ================= */
  const MOTS = { seringue: "Piqué au vif par la seringue", crabe: "Renvoyé d'un coup de pince", souche: "La souche n'a pas bougé", meduse: "Renvoyé par la méduse", cactus: "Le cactus n'a pas aimé", auto: "Priorité à droite", porte: "Barrière fermée", lave: "Renvoyé par la lave", asteroide: "Dévié par un astéroïde", traineau: "Le traîneau passait", cadeau: "Paquet solide" };
  function jouer(n, coeur) {
    const { monter, boucle, texte, vib, garder, N, C, Y, O, P: ROSE, V, G, R: ROUGE, B } = PharmacoSocle, P = piste(n), { cumulBowling, marquesBowling, brutBowling, noteBowling } = coeur;
    return (el, opt) => {
      const rendre = garder(el), duree = opt.duree || 150, { cv, ctx, liberer } = monter(el, HB), calme = matchMedia("(prefers-reduced-motion:reduce)").matches, trait = w => { ctx.strokeStyle = N; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = "round"; };
      cv.setAttribute("aria-label", "Bowling des flacons, piste de " + P.long + " mètres. " + P.dit.join(". ") + ". Appuyez ou tapez Espace pour fixer la position, puis l'angle. Flèches gauche et droite, ou boutons du bas : effet.");
      const COUL = [O, Y, ROSE, V, Y, O, V, ROSE, O, Y], debout = Array(10).fill(true), feuille = [], flaques = [], eclats = [], ages = [], logo = new Image(); logo.src = "img/menu-pharmacogames.webp";
      let phase = "fiche", serie = 1, aTerre = 0, t = 0, reste = duree, posX = 180, angle = 0, effet = 0, sim = null, annonce = "", annonceT = 0, clos = false, horsTemps = false, horloge = 0, obs = P.obs(0), pose = P.pose(0), secousse = 0, pique0 = 0, aide = 0, bilanS = 0, fx = null, fxT = 0, fxMot = "", confettis = [], min = 0;
      const actif = () => phase === "position" || phase === "angle";
      function agir() {
        if (clos) return; if (phase === "fiche") { if (t > 0.5) { phase = "position"; t = 0; vib("tic"); } return; }
        if (phase === "position") { phase = "angle"; t = 0; vib("tic"); } else if (phase === "angle") { sim = lancer(P, obs, posX, angle, effet, pose, debout, horloge); ages.length = 0; pique0 = 0; phase = "roule"; vib("tic"); }
      }
      const choisir = v => { if (!clos && actif()) effet = effet === v ? 0 : v; };
      const surClic = e => { e.preventDefault(); cv.focus({ preventScroll: true }); const c = cv.getBoundingClientRect(), x = (e.clientX - c.left) / c.width * W, y = (e.clientY - c.top) / c.height * HB; if (phase !== "fiche" && y > HB - 38 && x < 96) choisir(-1); else if (phase !== "fiche" && y > HB - 38 && x > W - 96) choisir(1); else agir(); };
      const surTouche = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) agir(); } else if (e.key === "ArrowLeft") { e.preventDefault(); choisir(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); choisir(1); } };
      cv.addEventListener("pointerdown", surClic); cv.addEventListener("keydown", surTouche);
      function finir() { if (clos) return; clos = true; phase = "fin"; min = setTimeout(() => { arret(); liberer(); rendre(); const p = brutBowling(feuille); opt.onFin(noteBowling(p), p + " points sur 300", p); }, 1100); }

      // La perspective du concours, tirée pour une piste plus longue : le plan reste plat, seul le dessin est projeté.
      const loin = (P.long - 18) / 28, PD = 1446 * (P.L / 346) ** 0.4, HW = P.dep + 48 + 30 * loin, PH = B_HAUT + 14, HT = 66 - 36 * loin, PF = PD / (PD + HW - HT), PK = (HB - PH) / (1 - PF);
      const proj = (x, y) => { const s = PD / Math.max(60, PD + HW - y); return { x: 180 + (x - 180) * s, y: HB - PK * (1 - s), s }; };
      const quad = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y1), c = proj(x2, y2), d = proj(x1, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
      const ligne = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
      const pose3 = (x, y, f) => { const q = proj(x, y); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s); f(); ctx.restore(); };
      const ombre = (x, y, rx, ry) => pose3(x, y, () => { ctx.fillStyle = "rgba(38,7,109,.24)"; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill(); });
      const disque = (x, y, r, c, w) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); if (w) { trait(w); ctx.stroke(); } };
      const BAS = HW + 40;
      function sol() {
        let g = ctx.createLinearGradient(0, B_HAUT, 0, HB); g.addColorStop(0, "#1B0550"); g.addColorStop(1, "#3B1C8E"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HB);
        g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#A79BC8"); g.addColorStop(1, "#E4DFF0"); ctx.fillStyle = g; quad(-700, HT, GAUCHE - 16, BAS); ctx.fill(); quad(DROITE + 16, HT, W + 700, BAS); ctx.fill();
        g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#12033A"); g.addColorStop(1, "#2A0B78"); ctx.fillStyle = g; quad(GAUCHE - 16, HT, GAUCHE, BAS); ctx.fill(); quad(DROITE, HT, DROITE + 16, BAS); ctx.fill();
        ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 1.5; ligne(GAUCHE - 16, HT, GAUCHE - 16, BAS); ligne(DROITE + 16, HT, DROITE + 16, BAS);
        g = ctx.createLinearGradient(0, PH, 0, HB); g.addColorStop(0, "#D2B47A"); g.addColorStop(0.45, "#EFD79E"); g.addColorStop(1, "#FBEBC2"); ctx.fillStyle = g; quad(GAUCHE, HT, DROITE, BAS); ctx.fill();
        ctx.strokeStyle = "rgba(120,78,20,.16)"; ctx.lineWidth = 1; for (let k = 1; k < 12; k++) { const x = GAUCHE + k * (DROITE - GAUCHE) / 12; ligne(x, HT, x, BAS); }
        ctx.fillStyle = "rgba(255,251,242,.3)"; quad(GAUCHE, HT, DROITE, 208); ctx.fill(); ctx.strokeStyle = "rgba(120,78,20,.3)"; ctx.lineWidth = 1.5; ligne(GAUCHE, 208, DROITE, 208);
        // Un repère tous les cinq mètres : on voit la piste s'allonger.
        for (let m = 5; m < P.long; m += 5) { const y = P.dep - m * PX_M; ctx.strokeStyle = "rgba(120,78,20,.26)"; ctx.lineWidth = 1.5; ligne(GAUCHE, y, GAUCHE + 16, y); ligne(DROITE - 16, y, DROITE, y); }
        ctx.fillStyle = "rgba(236,119,57,.6)"; for (let k = -2; k <= 2; k++) { const x = 180 + k * 46, y = P.dep - 104 + Math.abs(k) * 15, a = proj(x, y - 16), b = proj(x - 6, y + 6), c = proj(x + 6, y + 6); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.fill(); }
        g = ctx.createLinearGradient(0, PH, 0, PH + 170); g.addColorStop(0, "rgba(27,5,80,.4)"); g.addColorStop(1, "rgba(27,5,80,0)"); ctx.fillStyle = g; ctx.fillRect(0, PH, W, 170);
        ctx.fillStyle = "#0E022E"; ctx.fillRect(0, B_HAUT, W, PH - B_HAUT); ctx.strokeStyle = O; ctx.lineWidth = 3; ligne(GAUCHE, P.dep - 26, DROITE, P.dep - 26);
      }
      // Les sols qui changent la course, puis les bords.
      function zones(h) {
        for (const o of obs) {
          if (o.t === "glace") { ctx.fillStyle = "rgba(190,232,255,.86)"; quad(GAUCHE, o.y0, DROITE, o.y1); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ligne(GAUCHE, o.y0, DROITE, o.y0); ligne(GAUCHE, o.y1, DROITE, o.y1); for (let i = 0; i < 7; i++) { const x = 66 + i * 33, y = o.y0 + 14 + (i * 41) % Math.max(20, o.y1 - o.y0 - 40); ligne(x, y + 16, x + 20, y); } }
          else if (o.t === "sable") { ctx.fillStyle = "rgba(233,190,110,.92)"; quad(GAUCHE, o.y0, DROITE, o.y1); ctx.fill(); ctx.strokeStyle = "rgba(140,88,30,.42)"; ctx.lineWidth = 1.6; for (let y = o.y0 + 10; y < o.y1 - 4; y += 15) { ctx.beginPath(); for (let i = 0; i <= 16; i++) { const q = proj(GAUCHE + 6 + i * 16, y + 3 * Math.sin(i * 1.3 + y)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke(); } }
          else if (o.t === "turbo") { ctx.fillStyle = "rgba(95,227,240,.55)"; quad(GAUCHE, o.y0, DROITE, o.y1); ctx.fill(); ctx.strokeStyle = "#FFFBF2"; ctx.lineWidth = 3.5; const f = calme ? 0 : (h * 70) % 40; for (let y = o.y1 - f; y > o.y0 + 8; y -= 40) for (const x of [100, 180, 260]) { const a = proj(x - 13, y + 8), b = proj(x, y - 6), c = proj(x + 13, y + 8); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); } }
          else if (o.t === "courant") { const f = force(o, h), k = f / o.f, w = Math.sign(k) || 1; ctx.fillStyle = "rgba(143,199,232," + (0.14 + 0.2 * Math.abs(k)) + ")"; quad(GAUCHE, o.y0, DROITE, o.y1); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242," + (0.25 + 0.7 * Math.abs(k)) + ")"; ctx.lineWidth = 2.6; const gl = calme ? 0 : ((h * 60 * k) % 54 + 54) % 54; for (let y = o.y0 + 16, j = 0; y < o.y1 - 6; y += 38, j++) for (let x = GAUCHE + 14 + (j % 2) * 26 + gl; x < DROITE - 10; x += 54) { const a = proj(x - 7 * w, y - 7), b = proj(x + 5 * w, y), c = proj(x - 7 * w, y + 7); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); } }
          else if (o.t === "bord") { ctx.strokeStyle = G; ctx.lineWidth = 6; ligne(GAUCHE - 1, Math.max(HT, o.y0), GAUCHE - 1, o.y1); ligne(DROITE + 1, Math.max(HT, o.y0), DROITE + 1, o.y1); }
          else if (o.t === "etroit") for (const c of [-1, 1]) { const X = c < 0 ? GAUCHE : DROITE, pts = []; for (let i = 0; i <= 14; i++) { const y = o.y0 + (o.y1 - o.y0) * i / 14, e = o.e * borne(Math.min(y - o.y0, o.y1 - y) / 70, 0, 1) + (i % 14 ? 3 * Math.sin(i * 2.1) : 0); pts.push(proj(X - c * e, y)); } const a = proj(X, o.y0), b = proj(X, o.y1); ctx.fillStyle = "#F0581E"; ctx.beginPath(); ctx.moveTo(a.x, a.y); pts.forEach(q => ctx.lineTo(q.x, q.y)); ctx.lineTo(b.x, b.y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#FFD76A"; ctx.lineWidth = 3; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); }
          else if (o.t === "puits") { const q = proj(o.x, o.y), r = o.r * q.s, g = ctx.createRadialGradient(q.x, q.y, 6, q.x, q.y, r); g.addColorStop(0, "rgba(120,80,230,.6)"); g.addColorStop(1, "rgba(120,80,230,0)"); ctx.save(); quad(GAUCHE, HT, DROITE, BAS); ctx.clip(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.3); ctx.fill(); ctx.strokeStyle = "rgba(255,251,242,.5)"; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const u = 1 - ((i / 3 + (calme ? 0 : h * 0.25)) % 1); ctx.globalAlpha = Math.sin(Math.PI * u); ctx.beginPath(); ctx.ellipse(q.x, q.y, r * u, r * u * 0.8, 0, 0, 6.3); ctx.stroke(); } ctx.restore(); }
          else if (o.t === "portail") for (const [x, y, c] of [[o.x, o.y, O], [o.x2, o.y2, V]]) pose3(x, y, () => { ctx.scale(1, 0.6); disque(0, 0, 22, "#1B0B4A"); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = "rgba(255,251,242,.85)"; ctx.lineWidth = 2; for (let j = 0; j < 3; j++) { const a = (calme ? 0 : h * 2) + j * 2.1; ctx.beginPath(); ctx.arc(0, 0, 6 + j * 4, a, a + 2.2); ctx.stroke(); } });
        }
      }
      const OBJ = {
        souche: r => { disque(0, 0, r, "#8A5A34", 2.4); disque(0, -2, r * 0.72, "#E3B87C"); ctx.strokeStyle = "rgba(110,66,30,.7)"; ctx.lineWidth = 1.5; for (const k of [0.5, 0.26]) { ctx.beginPath(); ctx.arc(0, -2, r * k, 0, 6.3); ctx.stroke(); } },
        cactus: r => { trait(2.4); ctx.fillStyle = "#3E9B76"; for (const [x, y, l, h] of [[-15, -14, 8, 15], [7, -20, 8, 17], [-6, -32, 12, 42]]) { ctx.beginPath(); ctx.roundRect(x, y, l, h, 5); ctx.fill(); ctx.stroke(); } disque(0, -32, 3.6, "#F58FB0"); },
        meduse: (r, h) => { ctx.strokeStyle = "#C98AE0"; ctx.lineWidth = 2.4; for (const x of [-8, -3, 3, 8]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 4 * Math.sin(h * 4 + x), 8, x, 17); ctx.stroke(); } trait(2.4); ctx.fillStyle = "#EFC4F5"; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); disque(-4, -4, 1.6, N); disque(4, -4, 1.6, N); },
        lave: r => { disque(0, 0, r + 4, "rgba(255,150,50,.4)"); disque(0, 0, r, "#5A1A12", 2); disque(-3, -3, r * 0.5, "#FF7A30"); disque(-3, -3, r * 0.24, "#FFE07A"); },
        asteroide: (r, h) => { ctx.rotate(h * 0.8); trait(2.4); ctx.fillStyle = "#9A8FC0"; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.698, q = r * (i % 2 ? 0.86 : 1.06); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.stroke(); disque(-3, 2, 3.4, "#6A5F96"); disque(4, -4, 2.4, "#6A5F96"); },
        cadeau: r => { trait(2.4); ctx.fillStyle = ROUGE; ctx.beginPath(); ctx.roundRect(-r, -r, 2 * r, 2 * r, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = Y; ctx.fillRect(-3, -r + 1, 6, 2 * r - 2); ctx.fillRect(-r + 1, -3, 2 * r - 2, 6); },
        planete: () => { ctx.save(); ctx.rotate(-0.3); disque(0, 0, 17, "#F0925C", 2.4); ctx.strokeStyle = "#FFD9A0"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 28, 8, 0, 0, 6.3); ctx.stroke(); ctx.restore(); },
        crabe: (o, h) => { trait(2.4); for (const c of [-1, 1]) { for (const k of [0, 1, 2]) { const y = -2 + k * 5; ctx.beginPath(); ctx.moveTo(c * 10, y); ctx.lineTo(c * (19 + (calme ? 0 : 2 * Math.sin(h * 12 + k))), y + 4); ctx.stroke(); } disque(c * 18, -11, 5.5, "#F0713A", 2.2); } ctx.fillStyle = "#F0713A"; ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, 6.3); ctx.fill(); ctx.stroke(); disque(-5, -11, 3.4, C, 1.6); disque(5, -11, 3.4, C, 1.6); disque(-5, -11, 1.4, N); disque(5, -11, 1.4, N); },
        auto: (o, h, w) => { ctx.scale(w, 1); trait(2.4); ctx.fillStyle = o.ph ? "#5FE3F0" : "#FF6FB4"; ctx.beginPath(); ctx.roundRect(-o.l - 8, -9, 2 * o.l + 16, 17, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#CFEFFA"; ctx.beginPath(); ctx.roundRect(-14, -18, 28, 11, [7, 7, 0, 0]); ctx.fill(); ctx.stroke(); disque(-17, 9, 5.5, N); disque(17, 9, 5.5, N); disque(o.l + 6, -2, 3, Y); },
        traineau: (o, h, w) => { ctx.scale(w, 1); trait(3); ctx.beginPath(); ctx.moveTo(-34, 11); ctx.lineTo(28, 11); ctx.quadraticCurveTo(38, 11, 36, 2); ctx.stroke(); trait(2.4); ctx.fillStyle = ROUGE; ctx.beginPath(); ctx.moveTo(-32, -10); ctx.quadraticCurveTo(-22, 0, -4, -3); ctx.quadraticCurveTo(18, -2, 28, -8); ctx.lineTo(24, 7); ctx.lineTo(-28, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); for (const [x, c] of [[-20, Y], [-6, G], [7, B]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x - 6, -14, 12, 11, 2); ctx.fill(); ctx.stroke(); } },
      };
      function seringue(o, h) {
        const x = xSeringue(o, h), L = o.l; ombre(x + 3, o.y + 11, L, 4); pose3(x, o.y, () => { ctx.scale(Math.cos(h * o.v + (o.ph || 0)) < 0 ? -1 : 1, 1); trait(2.4); ctx.beginPath(); ctx.moveTo(L - 16, 0); ctx.lineTo(L, 0); ctx.moveTo(-L + 2, 0); ctx.lineTo(-L + 14, 0); ctx.moveTo(-L + 2, -RS); ctx.lineTo(-L + 2, RS); ctx.stroke(); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-L + 12, -RS, 2 * L - 28, 2 * RS, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-L + 30, -RS, 2 * L - 46, 2 * RS, [0, 3, 3, 0]); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.fillRect(-L + 9, -RS - 3, 4, 2 * RS + 6); });
      }
      function porte(o, h) {
        const g = 134 * ouverte(o, h), a = proj(GAUCHE - 8, o.y), b = proj(DROITE + 8, o.y); for (const c of [-1, 1]) { const x1 = 180 + c * g, x2 = c < 0 ? GAUCHE : DROITE; if (g < 128) { const p = proj(x1, o.y), q = proj(x2, o.y); trait(13 * p.s); ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.strokeStyle = C; ctx.lineWidth = 9 * p.s; ctx.stroke(); ctx.strokeStyle = ROUGE; ctx.setLineDash([9 * p.s, 9 * p.s]); ctx.stroke(); ctx.setLineDash([]); } }
        for (const q of [a, b]) { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s); trait(2.4); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, -26, 12, 34, 3); ctx.fill(); disque(0, -19, 4, ouverte(o, h) > 0.5 ? "#5FD39A" : ROUGE); ctx.restore(); }
      }
      function flacon(coul) { trait(2.4); ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-8, -9, 16, 20, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(-8, 0, 16, 11, [0, 0, 4, 4]); ctx.fill(); ctx.stroke(); ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(-6, -14, 12, 6, 2); ctx.fill(); }
      function brise(rot, coul) { ctx.rotate(rot); trait(2.2); ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(-8, 11); ctx.lineTo(-8, -3); ctx.lineTo(-4.5, 1); ctx.lineTo(-1.5, -5); ctx.lineTo(1.5, 0); ctx.lineTo(5, -6); ctx.lineTo(8, -1); ctx.lineTo(8, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(-8, 4, 16, 7, [0, 0, 3, 3]); ctx.fill(); ctx.stroke(); }
      function casser(q, i) { vib("coup"); flaques.push({ x: q.x, y: q.y + 8, r: 6, c: COUL[i] }); if (calme) return; secousse = 0.2; const cap = Math.atan2(q.vy, q.vx); for (let k = 0; k < 9; k++) { const a = cap + (Math.random() - 0.5) * 3.4, v = 70 + Math.random() * 190; eclats.push({ x: q.x, y: q.y, vx: q.vx * 0.4 + Math.cos(a) * v, vy: q.vy * 0.4 + Math.sin(a) * v, t: 0, vie: 0.45 + Math.random() * 0.45, c: k % 3 === 0 ? COUL[i] : k % 3 === 1 ? "rgba(255,251,242,.95)" : "rgba(143,199,232,.9)", l: 2 + Math.random() * 3.5 }); } }
      function marque() {
        const h = 40, lc = 34; ctx.fillStyle = N; ctx.fillRect(0, 0, W, B_HAUT - 4); const cases = cumulBowling(feuille);
        for (let i = 0; i < SERIES; i++) { const der = i === SERIES - 1, x = 5 + i * lc, l = der ? W - 5 - x : lc, ici = i === serie - 1 && phase !== "fin"; ctx.fillStyle = ici ? "rgba(236,213,103,.24)" : "rgba(255,251,242,.08)"; ctx.beginPath(); ctx.roundRect(x + 1.5, 3, l - 3, h - 5, 4); ctx.fill(); if (ici) { ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke(); } const m = marquesBowling(feuille[i] || [], der), pa = der ? 13 : 12, x1 = x + l / 2 - pa * ((der ? 3 : 2) - 1) / 2; m.forEach((v, k) => texte(ctx, v, x1 + (!der && v === "X" ? pa / 2 : k * pa), 13, 12, v === "X" || v === "/" ? O : C)); if (cases[i]) texte(ctx, cases[i].cumul, x + l / 2, 28, 12, cases[i].attente ? "rgba(236,213,103,.5)" : Y); }
        const pts = brutBowling(feuille); texte(ctx, "Série " + serie + "/" + SERIES, 8, h + 11, 12, C, "left"); texte(ctx, "piste de " + P.long + " m", 138, h + 11, 12, C); texte(ctx, pts + (pts > 1 ? " pts" : " pt"), 236, h + 11, 13, Y); texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 8, h + 11, 13, reste <= 10 ? O : C, "right");
        ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, B_HAUT - 4, W, 4); ctx.fillStyle = reste <= 10 ? O : Y; ctx.fillRect(0, B_HAUT - 4, W * Math.max(0, reste / duree), 4);
      }
      const couper = (m, px, l) => { ctx.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const L = [""]; for (const w of m.split(" ")) { const e = L[L.length - 1] + (L[L.length - 1] ? " " : "") + w; if (ctx.measureText(e).width > l) L.push(w); else L[L.length - 1] = e; } return L; };
      function dessiner() {
        const h = sim ? sim.t : horloge, tremble = secousse > 0 && !calme; if (tremble) { ctx.save(); ctx.translate((Math.random() - 0.5) * 5 * secousse / 0.2, (Math.random() - 0.5) * 4 * secousse / 0.2); }
        sol(); zones(h); for (const f of flaques) pose3(f.x, f.y, () => { ctx.globalAlpha = 0.55; ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, f.r * 1.6, f.r * 0.75, 0, 0, 6.3); ctx.fill(); });
        // Tout ce qui se tient debout, du fond vers nous.
        const D = [], Q = sim ? sim.quilles : pose.map((p, i) => ({ x: p[0], y: p[1], la: debout[i], tombee: false, rot: 0 })), b = sim ? sim.boule : { x: posX, y: P.dep, tour: 0 };
        Q.forEach((q, i) => { if (q.la) D.push([q.y, () => { ombre(q.x + 3, q.y + 10, 11, 4.5); pose3(q.x, q.y, () => { if (!q.tombee) return flacon(COUL[i]); const a = ages[i] || 0, k = calme ? 1 : 1 + 0.45 * Math.sin(Math.PI * Math.min(1, a / 0.38)); ctx.scale(k, k); brise(q.rot * 1.8, COUL[i]); }); }]); });
        for (const o of obs) { if (o.t === "seringue") D.push([o.y, () => seringue(o, h)]); else if (o.t === "porte") D.push([o.y, () => porte(o, h)]); else if (o.t === "plot") { const [x, y] = placePlot(o, h); D.push([y, () => { ombre(x + 2, y + o.r * 0.7, o.r * 1.1, o.r * 0.45); pose3(x, y, () => OBJ[o.g](o.r, h)); }]); } else if (o.t === "engin") { const x = xEngin(o, h), w = xEngin(o, h + 0.02) < x ? -1 : 1; D.push([o.y, () => { ombre(x, o.y + 11, o.l + 8, 5); pose3(x, o.y, () => OBJ[o.g](o, h, w)); }]); } else if (o.t === "puits") D.push([o.y, () => pose3(o.x, o.y, () => OBJ.planete())]); }
        if (!sim || !b.sortie) D.push([b.y, () => { ombre(b.x + 4, b.y + 9, RB, RB * 0.45); pose3(b.x, b.y, () => { ctx.save(); ctx.rotate(b.tour || 0); disque(0, 0, RB, C, 3); if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -RB + 1.5, -RB + 1.5, 2 * RB - 3, 2 * RB - 3); ctx.restore(); const g = ctx.createRadialGradient(-5, -6, 1, 0, 0, RB); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(38,7,109,.28)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, RB - 1.5, 0, 6.3); ctx.fill(); }); }]);
        D.sort((a, c) => a[0] - c[0]).forEach(d => d[1]());
        for (const e of eclats) pose3(e.x, e.y, () => { ctx.globalAlpha = Math.max(0, 1 - e.t / e.vie); ctx.fillStyle = e.c; ctx.beginPath(); ctx.moveTo(-e.l, e.l * 0.5); ctx.lineTo(0, -e.l); ctx.lineTo(e.l, e.l * 0.6); ctx.closePath(); ctx.fill(); });
        if (actif()) {
          ctx.strokeStyle = O; ctx.lineWidth = 4; ctx.setLineDash([9, 8]); ctx.beginPath(); trace(P, obs, posX, phase === "angle" ? angle : 0, effet, borne(P.aide + aide, 0.2, 0.9)).forEach((q, i) => { const v = proj(q[0], q[1]); if (i) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y); }); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(100, HB - 30, 160, 24, 12); ctx.fill(); texte(ctx, phase === "position" ? "Fixez la position" : "Fixez l'angle", 180, HB - 18, 13, Y);
          for (const v of [-1, 1]) { const x = v < 0 ? 6 : W - 94, on = effet === v; ctx.fillStyle = on ? Y : N; ctx.beginPath(); ctx.roundRect(x, HB - 32, 88, 28, 14); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke(); texte(ctx, v < 0 ? "‹ effet" : "effet ›", x + 44, HB - 18, 13, on ? N : Y); }
        }
        if (tremble) ctx.restore(); marque();
        if (fx && phase !== "fin") { const k = fxT / 1.5, fondu = Math.min(1, (1.5 - fxT) / 0.3), saut = calme ? 1 : 1 + 0.7 * Math.max(0, 1 - fxT / 0.16); for (const c of confettis) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.l / 2, -c.l / 3, c.l, c.l * 0.66); ctx.restore(); } ctx.save(); ctx.globalAlpha = Math.max(0, fondu); ctx.translate(180, 284); if (fx === "zero") ctx.rotate(-0.08); ctx.scale(saut, saut); ctx.fillStyle = fx === "strike" ? "rgba(236,119,57,.96)" : fx === "spare" ? "rgba(38,7,109,.92)" : "rgba(255,251,242,.94)"; ctx.beginPath(); ctx.roundRect(-122, -36, 244, 72, 16); ctx.fill(); ctx.strokeStyle = fx === "zero" ? O : Y; ctx.lineWidth = 3; ctx.stroke(); texte(ctx, fx === "strike" ? "STRIKE !" : fx === "spare" ? "SPARE !" : "LOT INTACT", 0, -8, fx === "strike" ? 30 : 25, fx === "strike" ? N : fx === "spare" ? Y : O); texte(ctx, fxMot, 0, 18, 13, fx === "zero" ? N : C); ctx.restore(); }
        if (annonceT > 0 && phase !== "fin") { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(100, 254, 160, 52, 16); ctx.fill(); texte(ctx, annonce, 180, 281, 24, Y); }
        if (phase === "fiche") { ctx.fillStyle = "rgba(38,7,109,.93)"; ctx.beginPath(); ctx.roundRect(26, 168, 308, 218, 20); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2.5; ctx.stroke(); texte(ctx, "Piste de " + P.long + " mètres", 180, 200, 24, Y); let y = 236; for (const m of P.dit) { couper(m, 15, 262).forEach((l, i) => { texte(ctx, l, 180, y, 15, C); y += 20; }); y += 12; } if (t > 0.5) { ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(84, 340, 192, 32, 16); ctx.fill(); texte(ctx, "Touchez pour jouer", 180, 357, 15, N); } }
        if (phase === "fin") { ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(50, 230, 260, 100, 18); ctx.fill(); texte(ctx, brutBowling(feuille) + " points", 180, 268, 36, Y); texte(ctx, horsTemps ? "Temps écoulé" : "Dix séries jouées, sur 300", 180, 306, 15, C); }
      }
      const fete = (g, mot) => { fx = g; fxT = 0; fxMot = mot; confettis = []; if (calme || g === "zero") return; const cols = [Y, O, ROSE, V, C, B]; for (let i = 0; i < (g === "strike" ? 54 : 24); i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * 250; confettis.push({ x: 180 + (Math.random() - 0.5) * 90, y: 150, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, l: 4 + Math.random() * 5, c: cols[i % 6] }); } };
      // La suite : second tir, série suivante (nouveaux obstacles, nouvelle disposition), ou fin. L'aide à la visée ne bouge qu'ici.
      function suite() {
        const f = feuille[serie - 1], der = serie === SERIES, redresser = () => { aTerre = 0; debout.fill(true); flaques.length = 0; }; if (horsTemps) return finir();
        if (!der) { if (!(aTerre < 10 && f.length === 1)) { bilanS = aTerre === 10 ? Math.max(1, bilanS + 1) : aTerre < 6 ? Math.min(-1, bilanS - 1) : 0; if (bilanS <= -2) { aide = Math.min(0.24, aide + 0.12); bilanS = 0; } else if (bilanS >= 2) { aide = Math.max(-0.08, aide - 0.06); bilanS = 0; } serie++; redresser(); obs = P.obs(serie - 1); pose = P.pose(serie - 1); } }
        else { if (f.length === 3 || (f.length === 2 && f[0] < 10 && f[0] + f[1] < 10)) return finir(); if (aTerre === 10) redresser(); }
        phase = "position"; t = 0;
      }
      const arret = boucle(dt => {
        t += dt; annonceT -= dt; secousse -= dt; for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 1 - 2.5 * dt; e.vy *= 1 - 2.5 * dt; } for (let k = eclats.length - 1; k >= 0; k--) if (eclats[k].t > eclats[k].vie) eclats.splice(k, 1);
        if (fx) { fxT += dt; if (fxT > 1.5) { fx = null; confettis = []; } for (const c of confettis) { c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; } }
        if (phase === "fiche") horloge += dt; else if (phase !== "fin" && !horsTemps) { reste -= dt; if (reste <= 0) { reste = 0; horsTemps = true; if (phase !== "roule") finir(); } }
        if (actif()) { horloge += dt; if (phase === "position") posX = 180 + Math.sin(t * P.wp) * 100; else angle = Math.sin(t * P.wa) * P.amp; }
        else if (phase === "roule") {
          for (let i = 0; i < 6; i++) pas(sim, dt / 6); const b = sim.boule; if (b.heurts + b.bloquee > pique0) { pique0 = b.heurts + b.bloquee; vib("coup"); }
          sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { if (ages[i] == null) { ages[i] = 0; casser(q, i); } else ages[i] += dt; } });
          if (sim.fini) {
            const n = tombees(sim), s = sim; s.quilles.forEach((q, i) => { if (q.la && q.tombee) debout[i] = false; }); horloge = s.t; aTerre += n; sim = null; (feuille[serie - 1] = feuille[serie - 1] || []).push(n); const m = marquesBowling(feuille[serie - 1], serie === SERIES), v = m[m.length - 1];
            if (!horsTemps) { if (v === "X") { vib("bravo"); fete("strike", "Lot libéré d'un seul geste"); } else if (v === "/") { vib("ok"); fete("spare", "Lot rattrapé au second tir"); } else if (!n) { vib("rate"); fete("zero", s.par && MOTS[s.par] || (s.boule.lave ? "Tombé dans la lave" : s.boule.rigole ? "Parti dans la rigole" : "Aucun flacon touché")); } else { annonce = "+" + n; annonceT = 0.9; } }
            suite();
          }
        }
        dessiner();
      });
      cv.focus({ preventScroll: true }); if (typeof opt.espion === "function") opt.espion({ aller: (k, m) => { serie = m + 1; obs = P.obs(m); pose = P.pose(m); if (phase === "fiche") phase = "position"; }, etat: () => ({ phase, serie, reste, points: brutBowling(feuille), aide }) });
      return () => { clearTimeout(min); arret(); liberer(); rendre(); };
    };
  }
  window.PharmacoSouvenirBowling = { jouer, piste, lancer, pas, tombees, trace, PISTES, POSES, bouge, SERIES };
})();
