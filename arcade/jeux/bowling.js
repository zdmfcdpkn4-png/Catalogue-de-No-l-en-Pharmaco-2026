/* Bowling des flacons, version salle d'arcade : des niveaux, des pistes et des lots différents. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Onze lieux dessinés en perspective (LIEUX), chacun avec sa matière, sa lumière et son arrière-plan ; flacons, boule, seringue et portoirs en volume.
   Cœur du jeu (plans des niveaux, physique, points) séparé du dessin : l'étalon outils/arcade/bowling-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const W = 360, H = 600, HAUT = 34, GAUCHE = 46, DROITE = 314, DEPART = 556, TETE = 214, RB = 15, RQ = 11, RL = 13, RC = 7, LQ = 30, COUCHE = Math.PI / 2, FOND = 48, RS = 7, VB = 540, SY = 372;
  // Chocs : elan = vitesse d'un flacon touché par la boule, frein = frottement au sol, relais = part de vitesse transmise d'un flacon à l'autre,
  // seuil = choc qui fait tomber un flacon debout (en dessous, il vacille), couche = jeu de contact, courbe = force de l'effet, bande = renvoi des joues.
  // RQ, RL : rayon d'un flacon, d'un flacon lesté ; RC, LQ : rayon et longueur d'un flacon couché ; FOND : bord de la fosse.
  const BASE = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, couche: 0, courbe: 200, bande: 0.35 };
  // Les lots : [décalage en largeur (x 37), rangée (x 32, 0 = devant)].
  const tri = k => { const q = []; for (let r = 0; r < k; r++) for (let i = 0; i <= r; i++) q.push([i - r / 2, r]); return q; };
  const LOTS = {
    six: tri(3), dix: tri(4),
    losange: [[0, 0], [-.5, 1], [.5, 1], [-1, 2], [0, 2], [1, 2], [-.5, 3], [.5, 3], [0, 4]],
    ligne: [[-2.4, 1], [-1.2, 1], [0, 1], [1.2, 1], [2.4, 1]],
    duo: [[-2, 0], [-2.5, 1], [-1.5, 1], [2, 0], [1.5, 1], [2.5, 1]],
    mur: [[-1.5, 1], [-.5, 1], [.5, 1], [1.5, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2]],
    fleche: [[0, 0], [-.6, 1], [.6, 1], [-1.2, 2], [1.2, 2], [-1.8, 3], [1.8, 3]],
    couloir: [[0, 0], [0, 1], [0, 2], [0, 3], [-1.2, 1.5], [1.2, 1.5]],
  };
  // Les dix niveaux dessinés. lieu : décor, matière et lumière (LIEUX, plus bas). piste : bois, pente (pente = dérive en px/s²), froid.
  // seringue = cadence de la seringue de garde (0 : aucune). part = part des points de base à marquer pour réussir.
  // Au-delà du dixième, plan() fait tourner les lieux en durcissant doucement.
  const P1 = [{ x: 118, y: 392, r: 13 }, { x: 242, y: 340, r: 13 }], P2 = [{ x: 110, y: 410, r: 13 }, { x: 206, y: 322, r: 13 }, { x: 250, y: 410, r: 13 }];
  const DESSINES = [
    { titre: "La paillasse", lieu: "paillasse", piste: "bois", series: ["six", "six", "six", "six"], part: .4 },
    { titre: "La réserve au complet", lieu: "reserve", nouveau: "Dix flacons : tout renverser d'un coup paie moitié plus", piste: "bois", series: ["dix", "six", "dix", "dix"], part: .5 },
    { titre: "La seringue de garde", lieu: "zac", nouveau: "Une seringue court sur son rail : lancez quand c'est libre", piste: "bois", seringue: 2, series: ["dix", "losange", "six", "dix"], part: .47 },
    { titre: "Le couloir en pente", lieu: "couloir", nouveau: "Le sol penche : la boule et les flacons roulent vers le bas", piste: "pente", pente: 110, series: ["six", "dix", "fleche", "dix"], part: .54 },
    { titre: "La radiopharmacie", lieu: "radio", nouveau: "Pots plombés : seule la boule les renverse, 20 points", piste: "bois", seringue: 2.2, lest: 1, series: ["losange", "six", "mur", "dix"], part: .34 },
    { titre: "La chambre froide négative", lieu: "froid", nouveau: "Sol verglacé : les flacons glissent loin, l'effet mord moins", piste: "froid", series: ["dix", "ligne", "duo", "dix"], part: .61 },
    { titre: "Le coffre aux stupéfiants", lieu: "coffre", nouveau: "Flacon d'or : renversé, il double les points de la série", piste: "bois", seringue: 2.5, or: 1, series: ["dix", "couloir", "losange", "dix"], part: .5 },
    { titre: "Les portoirs tournants", lieu: "labo", nouveau: "Des portoirs barrent la piste : la boule y rebondit", piste: "bois", portoirs: P1, series: ["duo", "mur", "fleche", "dix"], part: .43 },
    { titre: "La garde de nuit", lieu: "nuit", nouveau: "Rampe sous la pluie, seringue pressée, pots plombés", piste: "pente", pente: -130, seringue: 3, lest: 1, series: ["dix", "losange", "mur", "dix"], part: .4 },
    { titre: "Le grand inventaire", lieu: "cryo", nouveau: "La cryobanque : tout l'atelier à la fois, sur le givre", piste: "froid", seringue: 2.6, portoirs: P2, lest: 1, or: 1, series: ["dix", "duo", "couloir", "mur", "dix"], part: .39 },
  ];
  const TOURNEES = [
    { titre: "le toit au couchant", lieu: "toit", dur: .07, piste: "pente", pente: 140, seringue: 2.8, or: 1, series: ["dix", "fleche", "mur", "dix"] },
    { titre: "le grand froid", lieu: "froid", dur: -.13, piste: "froid", seringue: 2.8, lest: 1, portoirs: P1, series: ["dix", "ligne", "losange", "dix"] },
    { titre: "les portoirs", lieu: "labo", dur: -.11, piste: "bois", seringue: 3, portoirs: P2, or: 1, lest: 1, series: ["duo", "couloir", "mur", "dix"] },
    { titre: "la nuit", lieu: "nuit", dur: .01, piste: "pente", pente: -140, seringue: 3, lest: 1, or: 1, series: ["dix", "losange", "duo", "dix"] },
  ];
  const arr10 = v => Math.round(v / 10) * 10;
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p, k = 0;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      k = n - DESSINES.length + 1;                                             // tournées sans fin : même atelier, un peu plus dur à chaque tour
      const t = TOURNEES[(k - 1) % TOURNEES.length], tour = 2 + Math.floor((k - 1) / TOURNEES.length);
      p = Object.assign({}, t, { titre: "Tournée " + tour + " : " + t.titre, part: Math.min(1.1, .5 + t.dur + .021 * k + .016 * Math.max(0, k - 5)) });
      p.seringue = Math.min(4.4, p.seringue + .1 * k); if (p.pente) p.pente *= Math.min(1.4, 1 + .03 * k);
    }
    p.n = n; p.vif = Math.min(1.45, 1 + .025 * Math.max(0, n - 4));                      // les curseurs de visée pressent le pas après le cinquième niveau
    p.sl = 36 + Math.min(8, n);                                                // demi-longueur de la seringue
    p.regl = Object.assign({}, BASE, p.piste === "froid" ? { frein: 1.3, courbe: 90, relais: 0.9, bande: 0.6 } : null);
    p.lots = p.series.map((nom, i) => lot(nom, p, i));
    p.base = p.lots.reduce((s, L) => s + L.reduce((a, q) => a + q.val, 0), 0);
    p.max = p.lots.reduce((s, L) => s + pointsSerie(L.map(q => Object.assign({}, q, { tombe: 1 })), 1), 0);
    p.but = arr10(p.part * p.base);
    p.temps = 16 + 12 * p.series.length;                                       // secondes, chrono réel ; un strike rend 3 s
    p.objectif = "Marquer " + p.but + " points en " + p.series.length + " séries de deux lancers";
    return p;
  }
  // Un lot posé : les flacons d'une série. Lestés un sur trois quand le niveau en a ; le flacon d'or est celui du fond, au centre.
  function lot(nom, p, i) {
    const L = LOTS[nom].map(([dx, r]) => ({ x: 180 + dx * 37, y: TETE - r * 32, val: 10, lest: false, or: false, r }));
    if (p.lest) L.forEach((q, j) => { if ((j + i) % 3 === 1) { q.lest = true; q.val = 20; } });
    if (p.or) { let m = 0; L.forEach((q, j) => { if (q.r > L[m].r || (q.r === L[m].r && Math.abs(q.x - 180) < Math.abs(L[m].x - 180))) m = j; }); L[m].or = true; L[m].lest = false; L[m].val = 10; }
    return L;
  }
  // Points d'une série : 10 par flacon (20 lesté), doublés si le flacon d'or est tombé, puis moitié plus pour un lot renversé
  // d'un seul lancer (strike), un cinquième de plus en deux lancers (spare). tirs = nombre de lancers joués.
  function pointsSerie(flacons, tirs) {
    let s = 0, or = false, tout = true;
    for (const q of flacons) { if (q.tombe) { s += q.val; if (q.or) or = true; } else tout = false; }
    if (or) s *= 2;
    return arr10(s * (tout ? (tirs === 1 ? 1.5 : 1.2) : 1));
  }
  // Score du niveau sur l'échelle commune : 1 000 x (1 + niveau / 2) à l'objectif tout juste atteint, trois fois plus au maximum.
  function scoreNiveau(p, pts) {
    const f = pts < p.but ? pts / p.but : 1 + 2 * Math.min(1, (pts - p.but) / Math.max(10, p.max - p.but));
    return arr10(1000 * (1 + p.n / 2) * f);
  }
  const xSeringue = (p, t) => 180 + ((DROITE - GAUCHE) / 2 - p.sl - RS) * Math.sin(t);
  // Un lancer : flacons = ceux du lot (x, y, tombe), t0 = horloge de la seringue (elle avance de p.seringue par seconde).
  function creerLancer(p, flacons, x, angle, effet, t0) {
    const a = angle * Math.PI / 180;
    return {
      p, ts: t0 || 0, t: 0, fini: false, chocs: 0, ev: [],                   // ev : ce qui vient d'arriver, lu par le dessin (choc, chute au sol, déblocage)
      boule: { x, y: DEPART, vx: Math.sin(a) * VB, vy: -Math.cos(a) * VB, rigole: false, sortie: false, bloquee: false, aide: false, lent: 0, tour: 0, effet: effet || 0 },
      // th : inclinaison du flacon (0 debout, PI/2 couché), om : vitesse de bascule, cap : direction de la chute, w : pirouette, roule : tour sur lui-même, vac : vacillement
      quilles: flacons.map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0, la: !q.tombe, tombee: false, lest: q.lest, or: q.or, th: 0, om: 0, cap: 0, w: 0, roule: 0, vac: 0, age: 0, fosse: false })),
    };
  }
  const rayon = q => q.lest ? RL : RQ;
  // Un flacon perd l'équilibre : il part à la vitesse (vx, vy), tombe dans ce sens et pirouette selon le frottement du choc.
  function basculer(s, i, vx, vy, pir, fort) {
    const q = s.quilles[i], v = Math.hypot(vx, vy);
    q.tombee = true; q.vx = vx; q.vy = vy; q.cap = Math.atan2(vy, vx) + (i % 3 - 1) * 0.22; q.om = q.lest ? 1.6 + v / 120 : 2.4 + v / 75; q.w = Math.max(-7, Math.min(7, pir)) * (q.lest ? 0.4 : 1); q.th = 0.06;
    s.ev.push({ quoi: "flacon", i, v, fort });
  }
  function pasLancer(s, dt) {
    const b = s.boule, p = s.p, g = p.regl;
    s.ts += dt * (p.seringue || 0); s.t += dt;
    if (p.seringue && !b.sortie && !b.bloquee && !b.rigole) {
      const sx = xSeringue(p, s.ts), px = Math.max(sx - p.sl, Math.min(sx + p.sl, b.x));
      if (Math.hypot(b.x - px, b.y - SY) < RB + RS) { b.bloquee = true; b.vy = Math.max(170, Math.abs(b.vy) * 0.45); b.vx *= 0.45; s.chocs++; s.ev.push({ quoi: "seringue", x: b.x }); }
    }
    if (!b.sortie) {
      if (!b.rigole && !b.bloquee) {
        if (b.effet) b.vx += b.effet * g.courbe * 2 * Math.max(0, Math.min(1, (DEPART - b.y) / (DEPART - TETE - 18))) * dt;
        if (p.pente) b.vx += p.pente * dt;
      }
      // Déblocage : une boule qui se traîne plus de 0,4 s est reprise par le souffle de la piste et file vers la fosse ; renvoyée par un portoir, elle revient au joueur.
      if (!b.rigole && (b.bloquee || (b.vy > 0 && !b.aide))) { b.vy = Math.min(300, b.vy + 420 * dt); b.retour = true; }
      else if (!b.rigole) { if (Math.hypot(b.vx, b.vy) < 170) b.lent += dt; if (b.lent > 0.4 && !b.aide) { b.aide = true; s.ev.push({ quoi: "aide" }); } if (b.aide) { b.vy = Math.max(-430, b.vy - 1100 * dt); b.vx *= 1 - 2 * dt; } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * (b.retour ? -6 : 9 + 5 * Math.abs(b.effet));
      if (!b.rigole && !b.aide) (p.portoirs || []).forEach((o, i) => {           // les portoirs : la boule y rebondit
        const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < RB + o.r) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; if (vn < 0) { s.ev.push({ quoi: "portoir", i, v: -vn, sens: b.vx * ny - b.vy * nx > 0 ? 1 : -1 }); b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; s.chocs++; } b.x = o.x + nx * (RB + o.r); b.y = o.y + ny * (RB + o.r); }
      });
      if (!b.rigole && (b.x < GAUCHE + RB - 4 || b.x > DROITE - RB + 4)) { b.rigole = true; b.x = b.x < 180 ? GAUCHE - 8 : DROITE + 8; b.vx = 0; if (b.vy > -200) b.vy = b.retour ? 240 : -200; s.ev.push({ quoi: "rigole" }); }
      if (b.y < -30 || b.y > H + 30) b.sortie = true;
      if (!b.rigole && b.y > FOND) s.quilles.forEach((q, i) => {
        if (!q.la || q.fosse) return;
        const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 0.01, nx = dx / d, ny = dy / d;
        if (q.tombee) { if (d < RB + RC) { const vn = b.vx * nx + b.vy * ny - q.vx * nx - q.vy * ny; if (vn > 0) { q.vx += nx * vn * (q.lest ? 0.5 : 0.9); q.vy += ny * vn * (q.lest ? 0.5 : 0.9); } } return; }  // déjà couché : la boule le pousse
        if (d < RB + rayon(q)) {
          const m = q.lest ? 0.4 : 1, k = (b.vx * nx + b.vy * ny) * (q.lest ? 0.55 : 0.3);  // un flacon lesté part moins vite et freine davantage la boule
          basculer(s, i, (nx * g.elan + b.vx * 0.22) * m, (ny * g.elan + b.vy * 0.22) * m, (b.vx * ny - b.vy * nx) / 60, true);
          b.vx -= k * nx; b.vy -= k * ny;
        }
      });
    }
    let bouge = false;
    const Q = s.quilles;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i];
      if (!q.la) continue;
      if (q.vac > 0) q.vac = Math.max(0, q.vac - dt * 1.6);
      if (!q.tombee || q.fosse) continue;
      q.age += dt;
      if (q.th < COUCHE || q.om) {                                             // la bascule : la gravité l'accélère, un petit rebond au sol
        q.om += (q.lest ? 13 : 17) * Math.sin(q.th) * dt; q.th += q.om * dt;
        if (q.th >= COUCHE) { q.th = COUCHE; const f = q.om; q.om = q.om > 2.6 ? -q.om * 0.2 : 0; if (f > 2.6) s.ev.push({ quoi: "sol", i, v: f }); }
        bouge = true;
      }
      let v = Math.hypot(q.vx, q.vy);
      const ux = Math.cos(q.cap), uy = Math.sin(q.cap), l = LQ * Math.sin(q.th);
      if (v < 14 || q.age > 2.2) { q.vx = q.vy = 0; q.w = 0; v = 0; if (q.th >= COUCHE && !q.om) continue; }
      else {
        bouge = true;
        // Couché, il roule en travers de son axe bien plus volontiers qu'il ne glisse dans sa longueur (sur le givre, tout glisse).
        const pa = q.vx * ux + q.vy * uy, pe = -q.vx * uy + q.vy * ux, lie = Math.sin(q.th), fa = Math.max(0, 1 - g.frein * (1 + 0.35 * lie) * dt), fe = Math.max(0, 1 - g.frein * (1 - 0.3 * lie) * dt), a = pa * fa, e = pe * fe;
        q.vx = a * ux - e * uy; q.vy = a * uy + e * ux; q.roule += e / RC * dt * lie;
        if (p.pente) q.vx += p.pente * (0.5 + 0.4 * lie * Math.abs(uy)) * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.w) { const c = q.w * dt, x = q.x + ux * l / 2, y = q.y + uy * l / 2; q.cap += c; q.x = x - Math.cos(q.cap) * l / 2; q.y = y - Math.sin(q.cap) * l / 2; q.w *= Math.max(0, 1 - g.frein * 0.8 * dt); }
        const x0 = Math.min(q.x, q.x + ux * l), x1 = Math.max(q.x, q.x + ux * l);
        if (x0 < GAUCHE + 4 || x1 > DROITE - 4) { const vers = x0 < GAUCHE + 4 ? 1 : -1; q.x += vers > 0 ? GAUCHE + 4 - x0 : DROITE - 4 - x1; if (q.vx * vers < 0) { q.vx *= -g.bande; q.w = -q.w * 0.6 + vers * uy * v / 60; } }  // les joues renvoient
        if (q.y + uy * l / 2 < FOND) { q.fosse = true; q.vx = q.vy = 0; continue; }                       // tombé dans la fosse
      }
      for (let j = 0; j < Q.length; j++) {
        const o = Q[j];
        if (!o.la || o.tombee) continue;
        const t = Math.max(0, Math.min(l, (o.x - q.x) * ux + (o.y - q.y) * uy)), dx = o.x - q.x - ux * t, dy = o.y - q.y - uy * t, d = Math.hypot(dx, dy) || 0.01;
        if (d >= RC + rayon(o) + g.couche) continue;
        const nx = dx / d, ny = dy / d, tete = t * Math.max(0, q.om) * Math.cos(q.th), vn = (q.vx - uy * t * q.w + ux * tete) * nx + (q.vy + ux * t * q.w + uy * tete) * ny;
        if (vn <= 8) continue;
        if (o.lest || vn < g.seuil) {                                          // trop lourd, ou choc trop doux : il vacille et reste debout
          if (!o.vac) s.ev.push({ quoi: "vacille", i: j, v: vn }); o.vac = Math.min(1, Math.max(o.vac, vn / (o.lest ? 260 : 90)));
          const r = q.vx * nx + q.vy * ny; if (r > 0) { const e = o.lest ? 1.5 : 1.2; q.vx -= e * r * nx; q.vy -= e * r * ny; } if (q.om > 0 && t > 8) q.om *= 0.5; continue;
        }
        basculer(s, j, nx * vn * g.relais, ny * vn * g.relais, (q.vx * ny - q.vy * nx) / 40, false);
        q.vx -= nx * vn * g.relais * 0.8; q.vy -= ny * vn * g.relais * 0.8; q.om *= 0.7;
      }
    }
    s.fini = (b.sortie && !bouge) || s.t > 9;
  }
  // Le début de la trajectoire, sans flacon ni obstacle mobile : la ligne de visée, courbe et pente comprises.
  function traceLancer(p, x, angle, effet, duree) {
    const q = Object.assign({}, p, { seringue: 0, portoirs: [] }), s = creerLancer(q, [], x, angle, effet, 0), pts = [[x, DEPART - 20]];
    for (let i = 0; i < duree * 120 && !s.boule.rigole; i++) { pasLancer(s, 1 / 120); if (i % 6 === 5 && s.boule.y < DEPART - 20) pts.push([s.boule.x, s.boule.y]); }
    return pts;
  }
  const coeur = { W, H, FOND, GAUCHE, DROITE, DEPART, TETE, SY, RB, plan, lot, pointsSerie, scoreNiveau, xSeringue, creerLancer, pasLancer, traceLancer, DESSINES, LOTS };
  if (typeof module !== "undefined" && module.exports) module.exports = coeur;
  if (typeof PharmacoSocle === "undefined" || typeof document === "undefined") return;

  /* ================= Perspective et matières ================= */
  // Le cœur reste à plat (x, y) ; l'image est une perspective : y fuit vers le fond, h monte. g : contexte courant, dev : dévers du sol courant.
  const { N, C, Y, O, P: ROSE, V, G, B, monter, boucle, texte, trait, vib } = PharmacoSocle;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const COUL = ["#EC6A2A", "#2F9E78", "#D9559F", "#6A4FD0", "#2F9E78", "#EC6A2A", "#6A4FD0", "#D9559F", "#2B8FD6", "#2F9E78", "#D9559F", "#6A4FD0"], OR = "#F2B91D";
  const S0 = 1.25, DP = 552, YH = -160, KP = 608, MUR = 8, KM = .9;
  let g = null, dev = 0;
  const ech = y => S0 * DP / Math.max(70, DP + H - y), incl = s => Math.min(0.96, KP * s / (S0 * DP));
  const P = (x, y, h) => { const s = ech(y); return [180 + (x - 180) * s, YH + KP * s - ((h || 0) - (x - 180) * dev) * s, s]; };
  const deg = (x0, y0, x1, y1, cs) => { const d = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => d.addColorStop(i / (cs.length - 1), c)); return d; };
  const haut = (y0, y1, ...cs) => deg(0, y0, 0, y1, cs), large = (x0, x1, ...cs) => deg(x0, 0, x1, 0, cs);
  const rond = (x, y, r, ...cs) => { const d = g.createRadialGradient(x, y, 0, x, y, r); cs.forEach((c, i) => d.addColorStop(i / (cs.length - 1), c)); return d; };
  const face = (col, ...pts) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1], p[2]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.fillStyle = col; g.fill(); };
  const bande = (x0, x1, y0, y1, col, h) => face(col, [x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]);
  const filet = (a, b, col, w) => { const p = P(...a), q = P(...b); g.strokeStyle = col; g.lineWidth = w || 1; g.lineCap = "butt"; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  const plat = f => { const d = dev; dev = 0; f(); dev = d; };                 // dessiner de niveau, même quand la piste penche
  // Un plan vertical à la distance y : repère local, x compté depuis l'axe de la piste, hauteurs négatives.
  const plan2 = (y, f) => { const s = ech(y), k = y === MUR ? KM * s : s; g.save(); g.translate(180, YH + KP * s); g.scale(k, k); f(); g.restore(); };
  const surMur = (x, h) => P(180 + x * KM, MUR, h * KM);                        // un point du mur du fond, dans le même repère
  const rect = (x, y, l, h, col, r) => { g.fillStyle = col; if (r) { g.beginPath(); g.roundRect(x, y, l, h, r); g.fill(); } else g.fillRect(x, y, l, h); };
  const disque = (x, y, r, col, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, ry == null ? r : ry, 0, 0, 6.3); g.fill(); };
  const rvb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), memo = {};
  const mix = (a, b, u) => { const k = a + b + u; if (memo[k]) return memo[k]; const p = rvb(a), q = rvb(b); return memo[k] = "#" + p.map((v, i) => Math.round(v + (q[i] - v) * u).toString(16).padStart(2, "0")).join(""); };
  const clair = (c, u) => mix(c, "#FFFFFF", u), sombre = (c, u) => mix(c, "#0A0424", u);
  const semis = z => () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Un meuble : dessus, face et côté tourné vers la piste. y1 est le plus proche du joueur.
  function boite(x0, x1, y0, y1, h0, h1, col, dessus) {
    if (x1 < 180) face(sombre(col, .28), [x1, y0, h0], [x1, y1, h0], [x1, y1, h1], [x1, y0, h1]); else if (x0 > 180) face(sombre(col, .28), [x0, y0, h0], [x0, y1, h0], [x0, y1, h1], [x0, y0, h1]);
    bande(x0, x1, y0, y1, dessus || clair(col, .25), h1); face(col, [x0, y1, h0], [x1, y1, h0], [x1, y1, h1], [x0, y1, h1]);
  }
  function cylindre(x, y, r, h, col, couv, h0) {
    const a = P(x, y, h0 || 0), b = P(x, y, (h0 || 0) + h), R = r * a[2], e = R * incl(a[2]);
    g.beginPath(); g.ellipse(a[0], a[1], R, e, 0, 0, Math.PI); g.lineTo(b[0] - R, b[1]); g.ellipse(b[0], b[1], R, e, 0, Math.PI, 0); g.closePath(); g.fillStyle = large(a[0] - R, a[0] + R, sombre(col, .35), clair(col, .45), col, sombre(col, .5)); g.fill();
    disque(b[0], b[1], R, couv || clair(col, .3), e);
  }
  const murs = (bas, hautC, h) => { for (const x of [-30, 390]) { face(haut(230, 600, bas, sombre(bas, .3)), [x, MUR, -70], [x, H, -70], [x, H, h], [x, MUR, h]); face(haut(34, 420, hautC, sombre(hautC, .25)), [x, MUR, h], [x, H, h], [x, H, 560], [x, MUR, 560]); } };
  const cotes = (loin, pres) => { const d = haut(236, 600, loin, pres); bande(-500, GAUCHE - 18, MUR, H + 40, d); bande(DROITE + 18, 860, MUR, H + 40, d); };
  const fiole = (x, y, l, h, col, bou) => { rect(x - l / 2, y - h, l, h, large(x - l / 2, x + l / 2, sombre(col, .3), clair(col, .5), col, sombre(col, .25)), 3); rect(x - l * .22, y - h - 7, l * .44, 8, clair(col, .3)); rect(x - l * .3, y - h - 11, l * .6, 6, bou || N, 1.5); rect(x - l * .36, y - h * .62, l * .72, h * .3, "rgba(255,251,242,.85)", 1); };
  const halo = (x, y, r, c, a, jour) => { g.save(); if (!jour) g.globalCompositeOperation = "lighter"; g.globalAlpha = a == null ? 1 : a; g.fillStyle = rond(x, y, r, c, jour ? c.replace(/,[^,]*\)$/, ",0)") : "rgba(0,0,0,0)"); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  // La piste : rigoles creuses, joues du quai des flacons, fosse. Chaque lieu en donne les teintes et la matière.
  function piste(L) {
    const [rig, bord, joue] = L.bords;
    for (const [a, b] of [[GAUCHE - 18, GAUCHE], [DROITE, DROITE + 18]]) {
      bande(a, b, FOND, H + 40, haut(250, 600, sombre(rig, .45), rig)); bande(a + 5, b - 5, FOND, H + 40, haut(250, 600, sombre(rig, .75), sombre(rig, .5)));
      filet([a === GAUCHE - 18 ? a + 3 : b - 3, FOND], [a === GAUCHE - 18 ? a + 3 : b - 3, H + 40], "rgba(255,255,255,.28)", 1.2);
    }
    bande(GAUCHE, DROITE, FOND, H + 40, haut(258, 600, ...L.sol)); if (L.matiere) { g.save(); g.beginPath(); [[GAUCHE, FOND], [DROITE, FOND], [DROITE, H + 40], [GAUCHE, H + 40]].forEach((p, i) => { const q = P(p[0], p[1]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.clip(); L.matiere(); g.restore(); }
    bande(GAUCHE - 24, DROITE + 24, MUR + 2, FOND, haut(238, 262, "#05020F", "#160A38")); filet([GAUCHE, FOND], [DROITE, FOND], "rgba(255,255,255,.55)", 1.4);
    face(haut(212, 244, joue, sombre(joue, .5)), [GAUCHE - 24, MUR + 2, 0], [DROITE + 24, MUR + 2, 0], [DROITE + 24, MUR + 2, 26], [GAUCHE - 24, MUR + 2, 26]);
    for (const x of [GAUCHE - 18, DROITE + 18]) { const e = x < 180 ? -7 : 7; face(sombre(joue, .25), [x, MUR, 0], [x, 246, 0], [x, 246, 20], [x, MUR, 24]); face(clair(joue, .3), [x, MUR, 24], [x, 246, 20], [x + e, 246, 20], [x + e, MUR, 24]); face(joue, [x, 246, 0], [x + e, 246, 0], [x + e, 246, 20], [x, 246, 20]); }
    for (const x of [GAUCHE, DROITE]) filet([x, FOND], [x, H + 40], bord, 2.4);
    for (let k = -2; k <= 2; k++) { const x = 180 + k * 46, y = 440 + Math.abs(k) * 15; face(L.fleche || "rgba(236,119,57,.75)", [x, y - 17], [x + 6, y + 6], [x, y + 1], [x - 6, y + 6]); }
    bande(GAUCHE, DROITE, DEPART - 28, DEPART - 25, L.ligne || O);
  }
  const joints = (n, pas, col, w, dec) => { for (let k = 1; k < n; k++) { const x = GAUCHE + k * (DROITE - GAUCHE) / n; filet([x, FOND], [x, H + 40], col, w); } if (pas) for (let y = FOND + (dec || 0); y < H; y += pas) filet([GAUCHE, y], [DROITE, y], col, w * ech(y)); };
  const reflet = (x0, x1, a, c) => { c = c || "255,255,255"; a /= 4; for (let k = 0; k < 5; k++) { const m = (x1 - x0) * (k * .13 - .12); bande(x0 + m, x1 - m, FOND, H + 40, haut(228, 600, "rgba(" + c + "," + a + ")", "rgba(" + c + "," + a * .5 + ")", "rgba(" + c + ",0)")); } };   // lueur étirée, aux bords fondus

  /* ================= Les lieux ================= */
  // sol : dégradé du fond vers le joueur ; bords : rigole, liseré, joues ; omb : ombre portée [x, y, force] ; mir : reflet des flacons ; voile : pénombre [couleur, force] ;
  // trace : sillage de la boule ; feu : couleur de la lumière à la réussite ; fond() et matiere() sont peints une fois, vie(t) à chaque image.
  const LIEUX = {
    /* Paillasse de laboratoire, grès blanc, fenêtre au matin */
    paillasse: {
      sol: ["#E9EDEB", "#F7F6F0", "#FFFDF6"], bords: ["#7D8C99", "#5F7484", "#9FB2BD"], omb: [26, 9, .2], mir: .16, jour: 1, feu: "255,196,70", trace: "150,175,185", ligne: "#2E8C8C", fleche: "rgba(46,140,140,.65)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#F3E7CB", "#E9EEE6")); g.strokeStyle = "rgba(120,130,130,.28)"; g.lineWidth = 1; g.beginPath(); for (let y = -120, k = 0; y < 0; y += 20, k++) { g.moveTo(-330, y); g.lineTo(330, y); for (let x = -330 + (k % 2) * 20; x < 330; x += 40) { g.moveTo(x, y); g.lineTo(x, y + 20); } } g.stroke();
          rect(-282, -322, 208, 190, "#FFFFFF", 4); rect(-274, -314, 192, 174, haut(-314, -140, "#8FCBEA", "#D8EEF2", "#FFE9BE")); disque(-118, -262, 17, "#FFF6D0"); g.fillStyle = "rgba(255,255,255,.85)"; for (const [x, y] of [[-236, -282], [-222, -288], [-208, -281], [-160, -238], [-148, -242]]) { g.beginPath(); g.arc(x, y, 9, 0, 6.3); g.fill(); }
          g.fillStyle = "#8FB59A"; g.beginPath(); g.moveTo(-274, -170); g.quadraticCurveTo(-220, -205, -170, -172); g.quadraticCurveTo(-120, -196, -82, -176); g.lineTo(-82, -140); g.lineTo(-274, -140); g.fill(); for (const [x, r] of [[-250, 14], [-232, 18], [-104, 15]]) { rect(x - 2, -160, 4, 20, "#6B5138"); disque(x, -168, r, "#4F8A63"); disque(x - 4, -173, r * .6, "#6FA97F"); }
          rect(-181, -314, 6, 174, "#FFFFFF"); rect(-274, -232, 192, 6, "#FFFFFF"); rect(-290, -136, 224, 10, "#E4DAC2"); rect(-290, -126, 224, 5, "rgba(80,70,60,.25)");
          for (const [y, L] of [[-216, [["#B4632A", 26, 46], ["#C98A3A", 20, 36], ["#7FB8C9", 30, 52], ["#B4632A", 22, 40], ["#6E5BB5", 20, 34], ["#B4632A", 26, 48]]], [-132, [["#7FB8C9", 24, 40], ["#3E9B76", 20, 44], ["#B4632A", 28, 50], ["#E5B4D9", 22, 34], ["#C98A3A", 24, 46]]]]) { rect(24, y, 262, 8, "#C9A36B"); rect(24, y + 8, 262, 6, "rgba(70,50,30,.22)"); let x = 46; for (const [c, l, h] of L) { fiole(x, y, l, h, c, "#FFFBF2"); x += 42; } }
        });
        cotes("#B88B55", "#E0BC86"); const v = semis(12); for (const d of [-1, 1]) for (let k = 0; k < 24; k++) { const x = (d < 0 ? 24 : 336) + d * k * 15; filet([x, MUR], [x + (v() - .5) * 8, H], "rgba(105,65,25," + (.12 + v() * .22) + ")", 1 + v()); }
        plan2(24, () => {                                                     // au second plan : microscope, bec, béchers
          g.fillStyle = "rgba(60,70,80,.2)"; for (const x of [-214, 196]) { g.beginPath(); g.ellipse(x + 14, 2, 52, 9, 0, 0, 6.3); g.fill(); }
          rect(-250, -10, 66, 11, "#2F3E52", 4); rect(-206, -96, 13, 88, large(-206, -193, "#51647D", "#2F3E52"), 5); g.save(); g.translate(-206, -92); g.rotate(-.5); rect(-9, -40, 18, 60, large(-9, 9, "#EDEFF4", "#A9B4C4"), 5); rect(-6, -52, 12, 14, "#2F3E52", 2); rect(-5, 20, 10, 12, "#C9A24A", 2); g.restore(); rect(-248, -44, 50, 6, "#51647D", 2);
          for (const [x, l, h, c] of [[172, 40, 54, O], [226, 30, 40, "#5B9BD5"]]) { rect(x - l / 2, -h, l, h, "rgba(255,255,255,.55)", 4); rect(x - l / 2 + 2, -h * .55, l - 4, h * .55 - 2, c, 3); rect(x - l / 2 + 2, -h * .55, l - 4, 4, "rgba(255,255,255,.5)"); g.strokeStyle = "rgba(60,80,100,.55)"; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - l / 2, -h, l, h, 4); g.stroke(); rect(x - l / 2 + 5, -h + 4, 3, h - 10, "rgba(255,255,255,.8)"); }
        });
      },
      matiere() {
        joints(4, 67, "rgba(70,95,110,.34)", 1.6, 10); joints(4, 67, "rgba(255,255,255,.8)", .8, 12);
        for (const [x, y] of [[70, 170], [150, 330]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) face("rgba(255,214,120,.34)", [x + i * 46 + j * 26, y + j * 66], [x + i * 46 + 40 + j * 26, y + j * 66], [x + i * 46 + 62 + j * 26, y + j * 66 + 56], [x + i * 46 + 22 + j * 26, y + j * 66 + 56]);   // le soleil par la fenêtre
      },
      vie(t) { g.save(); g.globalCompositeOperation = "lighter"; g.beginPath(); g.moveTo(24, 60); g.lineTo(118, 60); g.lineTo(290, 480); g.lineTo(96, 480); g.fillStyle = haut(60, 480, "rgba(255,226,150,.16)", "rgba(255,226,150,0)"); g.fill(); g.restore(); for (let k = 0; k < 14; k++) { const u = (k * .137 + t * .02) % 1, x = 60 + k * 13 + Math.sin(t * .5 + k) * 9; disque(x + u * 40, 90 + u * 320, 1.1, "rgba(255,240,190," + (.6 * Math.sin(u * 3.14)) + ")"); } },
    },
    /* Réserve : béton, rayonnages de cartons, rideau métallique, suspensions d'atelier */
    reserve: {
      sol: ["#8F8A86", "#B0AAA2", "#C9C2B6"], bords: ["#4E4A52", "#E9B824", "#7A5A34"], omb: [4, 20, .3], mir: .05, feu: "255,190,90", trace: "255,240,210", ligne: "#E9B824", fleche: "rgba(233,184,36,.85)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#3B3440", "#6C5F5E")); rect(-150, -276, 300, 276, "#2A2530"); for (let y = -270; y < 0; y += 13) rect(-142, y, 284, 11, haut(y, y + 11, "#A9AFB8", "#6F7680")); rect(-160, -300, 320, 26, "#E9B824", 3); for (let k = 0; k < 11; k++) { g.fillStyle = "#241C2E"; g.beginPath(); g.moveTo(-156 + k * 30, -274); g.lineTo(-142 + k * 30, -274); g.lineTo(-128 + k * 30, -300); g.lineTo(-142 + k * 30, -300); g.fill(); }
          rect(-56, -232, 112, 30, "#26076D", 4); texte(g, "RÉCEPTION", 0, -216, 16, Y); rect(-20, -40, 40, 6, "#3A3F48", 3);
        });
        cotes("#746E6C", "#A39C93");
        const h = semis(5), K = ["#C08A4E", "#D09B5E", "#B27C42", "#C99559", "#A9723B"];
        for (let y = 24; y < 470; y += 92) for (const d of [-1, 1]) {           // travées de rayonnage, du fond vers le joueur
          const a = d < 0 ? -112 : 372, b = a + 100;
          for (const e of [0, 74, 148]) { boite(a, b, y, y + 84, e + 6, e + 11, "#E0672A"); for (let k = 0; k < 2; k++) { const l = 34 + h() * 10, z = 34 + h() * 24, x = d < 0 ? b - 6 - l - k * 45 : a + 6 + k * 45, c = K[Math.floor(h() * 5)], q = y + 22 + h() * 12; if (h() < .9) { boite(x, x + l, q, y + 78, e + 11, e + 11 + z, c); face("rgba(255,240,205,.6)", [x + l * .4, y + 78, e + 11], [x + l * .58, y + 78, e + 11], [x + l * .58, y + 78, e + 11 + z], [x + l * .4, y + 78, e + 11 + z]); if (h() < .5) face("#FFFBF2", [x + 4, y + 78, e + 18], [x + 13, y + 78, e + 18], [x + 13, y + 78, e + 26], [x + 4, y + 78, e + 26]); } } }
          for (const x of [a, b - 5]) boite(x, x + 5, y + 80, y + 85, 0, 214, "#2F5FA8");
        }
        for (const x of [-120, 120]) { plan2(60, () => { rect(x - 1, -400, 2, 116, "#1D1724"); g.fillStyle = large(x - 30, x + 30, "#26303C", "#7D8A99", "#26303C"); g.beginPath(); g.moveTo(x - 9, -292); g.lineTo(x + 9, -292); g.lineTo(x + 32, -262); g.lineTo(x - 32, -262); g.fill(); disque(x, -262, 24, "#FFF3C4", 5); }); const q = P(180 + x, 60, 262); halo(q[0], q[1], 70, "rgba(255,206,120,.55)"); }
      },
      matiere() {
        const h = semis(11); for (let k = 0; k < 260; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552); disque(q[0], q[1], (.5 + h() * 1.3) * q[2], h() < .5 ? "rgba(50,40,40,.16)" : "rgba(255,250,235,.2)", .8); }
        for (let k = 0; k < 6; k++) { const q = P(70 + h() * 220, 130 + h() * 420); g.save(); g.translate(q[0], q[1]); g.scale(1, .5); g.fillStyle = rond(0, 0, 40, "rgba(60,48,44,.2)", "rgba(60,48,44,0)"); g.fillRect(-40, -40, 80, 80); g.restore(); }
        g.lineJoin = "round"; for (const F of [[[60, 300], [96, 312], [118, 340], [150, 344]], [[310, 420], [272, 432], [256, 462]]]) for (let i = 1; i < F.length; i++) filet(F[i - 1], F[i], "rgba(45,36,40,.4)", 1.3);
        filet([GAUCHE, 330], [DROITE, 330], "rgba(50,42,44,.35)", 1.6); for (const x of [60, 296]) bande(x, x + 5, FOND, H + 40, "rgba(233,184,36,.75)"); for (const x of [110, 250]) { const q = P(x, 190); g.fillStyle = rond(q[0], q[1], 120, "rgba(255,214,140,.34)", "rgba(255,214,140,0)"); g.fillRect(0, 240, 360, 220); }
      },
      vie(t) { g.save(); g.globalCompositeOperation = "lighter"; for (const [x, k] of [[-120, 0], [120, 1.7]]) { const q = P(180 + x, 60, 262), b = Math.sin(t * .8 + k) * 8; g.fillStyle = haut(q[1], 400, "rgba(255,206,120,.2)", "rgba(255,206,120,0)"); g.beginPath(); g.moveTo(q[0] - 14, q[1]); g.lineTo(q[0] + 14, q[1]); g.lineTo(q[0] + 92 + b, 400); g.lineTo(q[0] - 92 + b, 400); g.fill(); } g.restore(); },
    },
    /* Zone à atmosphère contrôlée : résine blanche brillante, cloisons vitrées, isolateur éclairé */
    zac: {
      sol: ["#CFE3EC", "#E8F2F6", "#FAFDFE"], bords: ["#7FA5B8", "#2BA7B8", "#BFD6E0"], omb: [0, 15, .16], mir: .22, jour: 1, feu: "90,225,225", trace: "120,200,215", ligne: "#2BA7B8", fleche: "rgba(43,167,184,.7)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#B9D3DE", "#E3EFF3")); for (const x of [-330, -200, 200]) { rect(x, -350, 130, 360, "rgba(255,255,255,.22)"); rect(x + 126, -350, 4, 360, "#9DBBC8"); }
          rect(-168, -40, 336, 42, haut(-40, 2, "#8FA9B5", "#56707E"), 4); for (const x of [-150, 130]) rect(x, -14, 20, 16, "#3F5561", 3);
          rect(-176, -214, 352, 176, haut(-214, -38, "#F4FBFD", "#C4D8E0"), 12); rect(-162, -196, 324, 132, haut(-196, -64, "#CFFBF6", "#6FCFD8"), 8);
          for (const [x, h, c] of [[-128, 40, "#B4632A"], [-100, 30, ROSE], [-20, 46, V], [12, 34, O], [104, 40, Y]]) fiole(x, -66, 20, h, c); for (const x of [54, 70]) { rect(x, -188, 2, 34, "#7E97A3"); rect(x - 9, -156, 20, 32, "rgba(255,255,255,.8)", 5); rect(x - 8, -142, 18, 16, "rgba(236,213,103,.8)", 4); }
          rect(-162, -196, 324, 132, "rgba(255,255,255,.16)", 8); g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.moveTo(-140, -196); g.lineTo(-96, -196); g.lineTo(-142, -64); g.lineTo(-162, -64); g.lineTo(-162, -130); g.fill();
          for (const x of [-116, -44, 44, 116]) { disque(x, -86, 25, "#7E97A3"); disque(x, -86, 21, "#26404E"); g.fillStyle = "#F2F5F0"; g.beginPath(); g.ellipse(x, -78, 13, 17, 0, 0, 6.3); g.fill(); g.fillStyle = "rgba(38,64,78,.25)"; g.fillRect(x - 9, -84, 18, 2); g.fillRect(x - 10, -77, 20, 2); }
          rect(-60, -240, 120, 22, "#17323E", 5); texte(g, "ISOLATEUR 1", -12, -228.5, 11, "#8CF5E8"); disque(46, -229, 5, "#5BE38B"); for (const x of [-240, 240]) { rect(x - 26, -300, 52, 80, "#EAF4F7", 6); disque(x, -272, 17, "#FFFFFF"); g.strokeStyle = "#2BA7B8"; g.lineWidth = 3; g.beginPath(); g.arc(x, -272, 14, 2.4, 6.2); g.stroke(); rect(x - 16, -244, 32, 14, "#17323E", 2); texte(g, x < 0 ? "+45" : "+30", x, -236.5, 10, "#8CF5E8"); }
        });
        cotes("#9DBECC", "#CFE2E9");
        for (const x of [-30, 390]) { face(haut(34, 420, "rgba(190,222,232,.75)", "rgba(226,242,247,.5)"), [x, MUR, 0], [x, H, 0], [x, H, 560], [x, MUR, 560]); for (let y = 20; y < 480; y += 110) { boite(x < 0 ? x - 5 : x, x < 0 ? x : x + 5, y, y + 8, 0, 500, "#DDEAF0"); face("rgba(255,255,255,.35)", [x, y + 26, 40], [x, y + 46, 40], [x, y + 76, 420], [x, y + 56, 420]); } face("#9DBBC8", [x, MUR, 60], [x, H, 60], [x, H, 67], [x, MUR, 67]); }
        const q = surMur(0, 130); halo(q[0], q[1], 190, "rgba(120,235,235,.35)");
      },
      matiere() { reflet(96, 264, .75, "150,240,240"); reflet(150, 210, .8); for (const x of [70, 290]) reflet(x - 6, x + 6, .7); joints(1, 134, "rgba(80,130,150,.22)", 1.2, 40); bande(GAUCHE + 6, GAUCHE + 10, FOND, H + 40, "rgba(43,167,184,.45)"); bande(DROITE - 10, DROITE - 6, FOND, H + 40, "rgba(43,167,184,.45)"); },
      vie(t) { const q = surMur(46, 229); disque(q[0], q[1], 3.4, "rgba(150,255,190," + (.5 + .5 * Math.sin(t * 2)) + ")"); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = .5; for (let k = 0; k < 9; k++) { const u = (t * .12 + k / 9) % 1; g.fillStyle = "rgba(170,245,245," + .28 * Math.sin(u * 3.14) + ")"; g.fillRect(85 + k * 23, 125 + u * 55, 1.6, 15); } g.restore(); },
    },
    /* Couloir en pente : linoléum, main courante, portes battantes ; murs d'aplomb, sol qui penche */
    couloir: {
      sol: ["#4E9A8C", "#6DB5A4", "#9AD0BF"], bords: ["#2F5F5A", "#F0E2B8", "#B98A54"], omb: [0, 17, .24], mir: .2, feu: "255,240,190", trace: "220,255,240", ligne: "#F0E2B8", fleche: "rgba(255,244,205,.7)",
      fond() {
        plat(() => {
          plan2(MUR, () => {
            rect(-345, -350, 690, 420, haut(-350, 0, "#F6E7C4", "#E3D2A8")); rect(-345, -86, 690, 140, haut(-86, 40, "#3F8F88", "#2C6B68"));
            rect(-112, -236, 224, 280, "#C8A97A", 3); for (const x of [-104, 4]) { rect(x, -228, 100, 270, large(x, x + 100, "#7FB5BD", "#A6D3D8", "#76A9B2")); disque(x + 50, -164, 27, "#D7DDE0"); disque(x + 50, -164, 22, "#FFF7D6"); disque(x + 42, -172, 8, "rgba(255,255,255,.9)"); rect(x, -72, 100, 26, "#C9D3D6"); rect(x + (x < 0 ? 84 : 8), -128, 8, 38, "#EEF2F3", 3); }
            rect(-52, -276, 104, 30, "#1F9A5B", 4); texte(g, "SORTIE", 10, -260, 17, "#FFFFFF"); g.strokeStyle = "#FFFFFF"; g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); g.arc(-36, -269, 2, 0, 6.3); g.moveTo(-36, -263); g.lineTo(-38, -256); g.lineTo(-44, -250); g.moveTo(-38, -256); g.lineTo(-31, -251); g.stroke();
          });
          murs("#3F8F88", "#F3E3BC", 86);
          for (const x of [-30, 390]) for (const y of [70, 260]) { face("#C8A97A", [x, y - 4, 0], [x, y + 96, 0], [x, y + 96, 238], [x, y - 4, 238]); face("#8DC0C7", [x, y, 0], [x, y + 92, 0], [x, y + 92, 232], [x, y, 232]); face("#FFF7D6", [x, y + 30, 132], [x, y + 62, 132], [x, y + 62, 196], [x, y + 30, 196]); }
          for (const x of [-30, 390]) { const e = x < 0 ? 8 : -8; for (const [a, b] of [[MUR, 60], [172, 250], [362, 560]]) { face("rgba(20,50,50,.25)", [x, a, 62], [x, b, 62], [x, b, 74], [x, a, 74]); face("#D9A562", [x + e, a, 78], [x + e, b, 78], [x + e, b, 88], [x + e, a, 88]); face("#F0C78A", [x, a, 88], [x, b, 88], [x + e, b, 88], [x + e, a, 88]); } }
        });
        cotes("#B9AE92", "#E2D8BD"); for (const x of [-26, 386]) filet([x, MUR], [x, H], "rgba(90,70,40,.55)", 3);
        plat(() => { const p = dv => { plan2(120, () => { const x = dv; rect(x - 2, -150, 4, 150, "#9AA7AD"); g.save(); g.translate(x, -168); g.rotate(.785); rect(-22, -22, 44, 44, N, 5); rect(-19, -19, 38, 38, Y, 4); g.restore(); g.fillStyle = N; g.beginPath(); g.moveTo(x - 17, -160); g.lineTo(x + 17, -160); g.lineTo(x + (COURS.sens > 0 ? -17 : 17), -174); g.fill(); texte(g, "12 %", x, -180, 9, N); }); }; p(COURS.sens > 0 ? 176 : -176); });
      },
      matiere() {
        for (const [a, b] of [[80, 118], [196, 240], [330, 380], [480, 534]]) bande(GAUCHE, DROITE, a, b, "rgba(255,255,255,.2)");           // reflets des néons
        const h = semis(3); for (let k = 0; k < 130; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552); disque(q[0], q[1], (.6 + h()) * q[2], h() < .5 ? "rgba(20,70,65,.25)" : "rgba(235,255,245,.4)", .7); }
        const d = COURS.sens; bande(180 - d * 134, 180, FOND, H + 40, "rgba(255,255,255,.1)"); bande(180, 180 + d * 134, FOND, H + 40, "rgba(5,40,40,.13)"); face("rgba(5,40,40,.16)", [180 + d * 60, FOND], [180 + d * 134, FOND], [180 + d * 134, H + 40], [180 + d * 60, H + 40]);
        joints(1, 184, "rgba(20,70,65,.3)", 1.4, 60);
      },
      vie(t) { const d = COURS.sens; for (let k = 0; k < 3; k++) { const u = (t * (.16 + k * .03) + k * .37) % 1, y = 300 + k * 78, x = 180 - d * 124 + d * 248 * u * u, a = Math.min(1, 6 * u, 6 * (1 - u)), q = P(x, y, 4); g.globalAlpha = a; ombreSol(x, y, 5, 3, .2); g.save(); g.translate(q[0], q[1]); g.rotate(d * u * u * 40); g.scale(q[2], q[2]); disque(0, 0, 5, "#FFFBF2"); disque(0, 0, 4.2, k % 2 ? O : ROSE); rect(-4, -.8, 8, 1.6, "rgba(255,255,255,.8)"); g.restore(); g.globalAlpha = 1; } },   // des comprimés dévalent la pente
    },
    /* Radiopharmacie : briques de plomb, hublot au verre plombé, sol sombre à bandes de sécurité */
    radio: {
      sol: ["#3A3F52", "#4C5268", "#676E86"], bords: ["#1C2030", "#F2C21B", "#6B7186"], omb: [0, 18, .42], mir: .22, feu: "255,205,60", trace: "255,220,120", voile: ["8,6,20", .3], ligne: "#F2C21B", fleche: "rgba(242,194,27,.75)",
      fond() {
        const brique = (x, y, l, h, k) => { rect(x + 1, y + 1, l - 2, h - 2, haut(y, y + h, mix("#8C93A6", "#5F6579", k), mix("#6D7387", "#474C5F", k)), 2); rect(x + 3, y + 2, l - 6, 2, "rgba(255,255,255,.22)"); };
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, "#262A3A"); const h = semis(8); for (let y = -350, k = 0; y < 0; y += 30, k++) for (let x = -350 + (k % 2) * 32; x < 330; x += 64) brique(x, y, 64, 30, h());
          rect(-104, -222, 208, 122, "#3A3F52", 8); rect(-94, -212, 188, 102, haut(-212, -110, "#FFE489", "#D98E1E"), 5); rect(-94, -212, 188, 102, "rgba(80,40,0,.18)", 5); g.fillStyle = "rgba(70,34,0,.55)"; for (const [x, l, z] of [[-70, 22, 34], [-36, 16, 50], [30, 40, 28], [66, 14, 46]]) g.fillRect(x, -110 - z, l, z); g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(-70, -212); g.lineTo(-30, -212); g.lineTo(-74, -110); g.lineTo(-94, -110); g.lineTo(-94, -160); g.fill();
          for (const x of [-94, 82]) for (const y of [-218, -108]) disque(x + 6, y + 2, 3, "#B9BFCE");
          for (const x of [-222, 222]) { g.fillStyle = N; g.beginPath(); g.moveTo(x, -262); g.lineTo(x + 52, -172); g.lineTo(x - 52, -172); g.closePath(); g.fill(); g.fillStyle = "#FFD21F"; g.beginPath(); g.moveTo(x, -252); g.lineTo(x + 43, -177); g.lineTo(x - 43, -177); g.closePath(); g.fill(); g.fillStyle = "#1B1330"; for (let k = 0; k < 3; k++) { const a = -1.57 + 1.047 + k * 2.094; g.beginPath(); g.arc(x, -200, 19, a - .52, a + .52); g.arc(x, -200, 7, a + .52, a - .52, true); g.fill(); } disque(x, -200, 4.4, "#1B1330"); }
        });
        cotes("#2A2E3E", "#4A5066");
        for (const d of [-1, 1]) for (let y = 40; y < 420; y += 106) { const a = d < 0 ? -92 : 352, b = a + 100; boite(a, b, y, y + 78, 0, 92, "#5D6377"); boite(a + 6, b - 6, y + 10, y + 70, 92, 118, "#7B8297"); face("#F2C21B", [a, y + 78, 66], [b, y + 78, 66], [b, y + 78, 76], [a, y + 78, 76]); const x = d < 0 ? 64 - 30 : 372; cylindre(d < 0 ? -20 : 380, y + 40, 13, 22, "#8C93A6", null, 118); }
        const q = surMur(0, 160); halo(q[0], q[1], 170, "rgba(255,180,50,.4)");
      },
      matiere() {
        for (const x of [GAUCHE, DROITE - 16]) for (let y = FOND, k = 0; y < H; y += 17, k++) face(k % 2 ? "#F2C21B" : "#1B1330", [x, y], [x + 16, y + 9], [x + 16, y + 26], [x, y + 17]);
        const h = semis(21); for (let k = 0; k < 170; k++) { const q = P(64 + h() * 232, FOND + h() * 552); disque(q[0], q[1], (.5 + h() * .9) * q[2], h() < .6 ? "rgba(200,208,230,.2)" : "rgba(10,8,24,.35)", .7); }
        reflet(112, 248, .5, "255,190,70"); reflet(160, 200, .35, "255,235,170");
      },
      vie(t) { for (const x of [-222, 222]) { const q = surMur(x, 292); disque(q[0], q[1], 5, "#5A1F12"); const a = .5 + .5 * Math.sin(t * 1.6 + (x > 0 ? 3.14 : 0)); disque(q[0], q[1], 4, "rgba(255,150,40," + (.3 + .7 * a) + ")"); halo(q[0], q[1], 34, "rgba(255,140,30,.7)", a); } },
    },
    /* Chambre froide : panneaux inox givrés, évaporateur, stalactites, sol verglacé */
    froid: {
      sol: ["#8FC4E2", "#C2E3F3", "#EAF7FD"], bords: ["#5D93B5", "#FFFFFF", "#B5D5E6"], omb: [0, 14, .17], mir: .27, jour: 1, feu: "120,200,255", trace: "255,255,255", givre: 1, ligne: "#2F78B0", fleche: "rgba(47,120,176,.5)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#5F96B8", "#B9DCEC")); for (let x = -330; x < 330; x += 82) { rect(x, -350, 78, 360, large(x, x + 78, "rgba(255,255,255,.3)", "rgba(255,255,255,.02)", "rgba(20,70,110,.16)")); rect(x + 78, -350, 4, 360, "rgba(20,70,110,.35)"); }
          rect(-170, -330, 340, 112, haut(-330, -218, "#F1F7FA", "#A9C3D1"), 8); for (const x of [-84, 84]) { disque(x, -276, 45, "#7F9FB1"); disque(x, -276, 41, "#12324A"); } rect(-170, -222, 340, 8, "#7F9FB1", 3);
          g.fillStyle = "rgba(240,251,255,.95)"; const h = semis(4); for (let x = -166; x < 164; x += 9) { const l = 8 + h() * 34; g.beginPath(); g.moveTo(x, -216); g.lineTo(x + 9, -216); g.lineTo(x + 4.5, -216 + l); g.fill(); }
          rect(-36, -186, 72, 34, "#0A2740", 5); texte(g, "-20 °C", 0, -168, 17, "#7FE3FF"); for (const x of [-250, 190]) { rect(x, -190, 60, 192, "rgba(225,243,250,.8)", 3); for (let k = 0; k < 4; k++) rect(x + 5 + k * 13, -186, 11, 186, large(x + 5 + k * 13, x + 16 + k * 13, "rgba(255,255,255,.75)", "rgba(140,190,215,.55)")); }
        });
        cotes("#8DB9D2", "#D5ECF6"); for (const x of [-30, 390]) { face(haut(34, 430, "#7FB1CC", "#C9E4F0"), [x, MUR, 0], [x, H, 0], [x, H, 560], [x, MUR, 560]); for (let y = 70; y < 480; y += 96) face("rgba(20,70,110,.25)", [x, y, 0], [x, y + 5, 0], [x, y + 5, 560], [x, y, 560]); }
        const h = semis(9); for (const d of [-1, 1]) for (let y = 40; y < 400; y += 90) { const a = d < 0 ? -30 : 346, b = a + 44; for (const e of [6, 76, 146]) { boite(a, b, y, y + 78, e, e + 4, "#D5E3EA"); for (let k = 0; k < 2; k++) { const l = 32, z = 26 + h() * 20, q = y + 4 + k * 37; boite(a + 5, a + 5 + l, q, q + 32, e + 4, e + 4 + z, h() < .5 ? "#8EB7D3" : "#C7A98B"); bande(a + 4, a + 6 + l, q - 1, q + 33, "rgba(250,254,255,.95)", e + 6 + z); } } }
        for (const d of [-1, 1]) for (let k = 0; k < 8; k++) { const q = P(d < 0 ? 14 - h() * 40 : 346 + h() * 40, 80 + k * 52); disque(q[0], q[1], 22 * q[2], "rgba(255,255,255,.75)", 7 * q[2]); }
      },
      matiere() {
        reflet(60, 300, .45); reflet(120, 170, .6); reflet(210, 226, .55); const h = semis(31); g.lineCap = "round";
        for (let k = 0; k < 7; k++) { let x = 60 + h() * 240, y = 90 + h() * 420, a = h() * 6; for (let i = 0; i < 5; i++) { const X = x + Math.cos(a) * 26, Z = y + Math.sin(a) * 26; filet([x, y], [X, Z], "rgba(255,255,255,.75)", 1.4 - i * .2); if (i % 2) filet([x, y], [x + Math.cos(a + 1) * 14, y + Math.sin(a + 1) * 14], "rgba(255,255,255,.5)", .8); x = X; y = Z; a += (h() - .5) * 1.3; } }
        for (const x of [GAUCHE, DROITE]) for (let y = 52; y < 600; y += 5) { const q = P(x + (h() - .5) * 8, y); disque(q[0], q[1], (3 + Math.pow(h(), 3) * 30) * q[2], "rgba(255,255,255,.34)", (2 + h() * 4) * q[2]); }
        for (let k = 0; k < 9; k++) { const q = P(66 + h() * 226, 100 + h() * 430); g.fillStyle = rond(q[0], q[1], 34, "rgba(255,255,255,.5)", "rgba(255,255,255,0)"); g.save(); g.translate(q[0], q[1]); g.scale(1, .4); g.translate(-q[0], -q[1]); g.fillRect(q[0] - 34, q[1] - 34, 68, 68); g.restore(); }
      },
      vie(t) {
        plan2(MUR, () => { for (const x of [-84, 84]) { g.save(); g.translate(x, -276); g.rotate(t * 5 * (x < 0 ? 1 : -1)); g.fillStyle = "rgba(170,205,225,.85)"; for (let k = 0; k < 4; k++) { g.rotate(1.571); g.beginPath(); g.moveTo(3, 0); g.quadraticCurveTo(20, -18, 37, -8); g.quadraticCurveTo(26, 6, 3, 4); g.fill(); } disque(0, 0, 7, "#E9F2F6"); g.restore(); g.strokeStyle = "rgba(230,242,248,.6)"; g.lineWidth = 1.2; for (const r of [14, 27, 40]) { g.beginPath(); g.arc(x, -276, r, 0, 6.3); g.stroke(); } } });
        for (let k = 0; k < 5; k++) { const u = (t * .05 + k * .2) % 1, x = -60 + u * 480, y = 268 + (k * 47) % 190; g.fillStyle = rond(x, y, 74, "rgba(255,255,255," + .3 * Math.sin(u * 3.14) + ")", "rgba(255,255,255,0)"); g.save(); g.translate(x, y); g.scale(1, .32); g.translate(-x, -y); g.fillRect(x - 74, y - 74, 148, 148); g.restore(); }
        for (let k = 0; k < 22; k++) { const u = (t * (.06 + (k % 4) * .02) + k * .217) % 1; disque((k * 53 + Math.sin(t + k) * 14) % 360, 60 + u * 480, .8 + (k % 3) * .6, "rgba(255,255,255," + .85 * Math.sin(u * 3.14) + ")"); }
      },
    },
    /* Coffre des stupéfiants : marbre noir veiné d'or, porte ronde, casiers de laiton */
    coffre: {
      sol: ["#1B1524", "#2A2034", "#40324A"], bords: ["#0E0A16", "#D9A83A", "#7C1F33"], omb: [0, 18, .5], mir: .24, feu: "255,214,90", trace: "255,215,120", voile: ["10,4,12", .32], ligne: "#D9A83A", fleche: "rgba(242,200,90,.75)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#3A1420", "#5E2030")); for (const d of [-1, 1]) for (let y = -330; y < -10; y += 36) for (let k = 0; k < 3; k++) { const x = d < 0 ? -300 + k * 46 : 162 + k * 46; rect(x, y, 43, 33, haut(y, y + 33, "#C79A45", "#7B5820"), 2); rect(x + 2, y + 2, 39, 3, "rgba(255,240,190,.45)"); disque(x + 34, y + 17, 3, "#3B2A10"); rect(x + 7, y + 13, 15, 8, "#F0DDA5", 1); }
          disque(0, -152, 142, "#2A1118"); disque(0, -152, 134, large(-134, 134, "#5F6673", "#DDE2E9", "#8D95A3", "#4A505C")); disque(0, -152, 112, large(-112, 112, "#9AA2AF", "#F2F4F7", "#A7AFBB")); disque(0, -152, 84, large(-84, 84, "#6D7481", "#C9CFD8", "#7C8491"));
          for (let k = 0; k < 16; k++) { const a = k * .3927; disque(Math.cos(a) * 123, -152 + Math.sin(a) * 123, 6, "#4A505C"); disque(Math.cos(a) * 123 - 1.5, -153.5 + Math.sin(a) * 123, 3.6, "#E8ECF1"); }
          g.lineCap = "round"; for (let k = 0; k < 5; k++) { const a = k * 1.2566 - .3; g.strokeStyle = "#6E4A12"; g.lineWidth = 12; g.beginPath(); g.moveTo(0, -150); g.lineTo(Math.cos(a) * 60, -150 + Math.sin(a) * 60); g.stroke(); g.strokeStyle = "#F0C65A"; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -153); g.lineTo(Math.cos(a) * 60, -153 + Math.sin(a) * 60); g.stroke(); disque(Math.cos(a) * 62, -152 + Math.sin(a) * 62, 9, "#D9A83A"); disque(Math.cos(a) * 62 - 2, -155 + Math.sin(a) * 62, 4, "#FFF0B8"); } disque(0, -152, 20, "#B88426"); disque(-3, -156, 12, "#FFE596");
          rect(-66, -314, 132, 24, "#160A12", 4); texte(g, "STUPÉFIANTS", 0, -301, 14, "#F0C65A");
        });
        cotes("#5A1526", "#8C2A3D"); for (const x of [6, 354]) { filet([x, MUR], [x, H], "rgba(240,198,90,.7)", 2); }
        for (const d of [-1, 1]) for (let y = 60; y < 420; y += 116) { const x = d < 0 ? -8 : 368; cylindre(x, y, 11, 4, "#B88426"); cylindre(x, y, 3.2, 62, "#D9A83A"); cylindre(x, y, 6, 5, "#F0C65A", "#FFF0B8", 62); if (y < 290) { const a = P(x, y, 58), b = P(x, y + 116, 58), m = P(x, y + 60, 34); g.strokeStyle = "#A02A42"; g.lineWidth = 5 * a[2]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1] + 10, b[0], b[1]); g.stroke(); } }
      },
      matiere() {
        const h = semis(17); for (let k = 0; k < 13; k++) { let x = GAUCHE + h() * 268, y = FOND + h() * 520, a = .6 + h() * .8; for (let i = 0; i < 9; i++) { const X = x + Math.cos(a) * 17, Z = y + Math.sin(a) * 17; filet([x, y], [X, Z], k % 3 ? "rgba(217,168,58,.4)" : "rgba(235,225,240,.3)", k % 3 ? 1.5 : .9); x = X; y = Z; a += (h() - .5) * 1.1; } }
        joints(2, 134, "rgba(217,168,58,.45)", 1.2, 20); reflet(118, 242, .34, "255,214,120"); reflet(165, 195, .4, "255,245,215");
      },
      vie(t) { const q = surMur(0, 152); for (let k = 0; k < 4; k++) { const a = k * 1.7 + 1, r = 52 + (k % 2) * 22, e = Math.max(0, Math.sin(t * 1.3 + k * 1.9)); etoile(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, 5 * e, "rgba(255,248,215," + e + ")"); } },
    },
    /* Laboratoire de contrôle : granito, automates à écrans, tubes, lisières lumineuses */
    labo: {
      sol: ["#3D2E73", "#574694", "#7B6BB8"], bords: ["#1C1246", "#63F0D6", "#4B3C86"], omb: [0, 16, .34], mir: .24, feu: "120,255,225", trace: "120,255,225", voile: ["8,3,32", .2], ligne: "#63F0D6", fleche: "rgba(99,240,214,.65)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#1A0F44", "#3A2A78")); rect(-345, -268, 690, 5, "#63F0D6"); rect(-345, -263, 690, 34, haut(-263, -229, "rgba(99,240,214,.35)", "rgba(99,240,214,0)"));
          for (const [x, l, h, c] of [[-282, 118, 196, "#D9DCEC"], [-150, 140, 158, "#EEF0F8"], [4, 146, 178, "#DDE1F0"], [164, 122, 204, "#EDEFF7"]]) { rect(x, -h, l, h, haut(-h, 0, c, mix(c, "#5B4E96", .55)), 8); rect(x + 10, -h + 14, l - 20, 54, "#0C0626", 5); rect(x + 10, -h + 78, l - 20, 5, "#E5679F", 2); rect(x + 14, -h + 96, l - 28, h - 112, mix(c, "#2A1D62", .5), 5); for (let k = 0; k < 5; k++) { const w = (l - 40) / 5, X = x + 20 + k * w; rect(X, -h + 104, w - 5, Math.max(12, h - 130), "rgba(255,255,255,.3)", 3); rect(X, -Math.max(20, (h - 126) * .55) - 10, w - 5, Math.max(8, (h - 130) * .5), [O, ROSE, Y, "#63F0D6", V][k], 3); } }
        });
        cotes("#2A1D5E", "#51418F");
        const T = [O, ROSE, Y, "#63F0D6", V, "#E5679F"]; for (const d of [-1, 1]) for (let y = 34; y < 430; y += 100) { const a = d < 0 ? -96 : 350, b = a + 106; boite(a, b, y, y + 82, 0, 78, "#C9CBE2", "#EEEFFA"); face("rgba(99,240,214,.9)", [a, y + 82, 70], [b, y + 82, 70], [b, y + 82, 73], [a, y + 82, 73]); for (let j = 0; j < 2; j++) { const z = y + 24 + j * 34; boite(d < 0 ? -34 : 356, d < 0 ? 6 : 396, z - 9, z + 9, 78, 90, "#4B3C86"); for (let k = 0; k < 4; k++) { const x = (d < 0 ? -29 : 361) + k * 10; cylindre(x, z, 3.4, 28, "#DDE3F2", T[(k + j + y) % 6], 84); cylindre(x, z, 3.5, 13, T[(k + j + y) % 6], null, 84); } } }
      },
      matiere() {
        const h = semis(27), T = ["#F4D9EC", "#EC7739", "#ECD567", "#63F0D6", "#2A1D5E", "#FFFBF2"]; for (let k = 0; k < 520; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552), r = (1 + h() * 2.6) * q[2]; g.globalAlpha = .5; g.fillStyle = T[Math.floor(h() * 6)]; g.beginPath(); g.ellipse(q[0], q[1], r, r * .6, h() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1;
        for (const x of [GAUCHE, DROITE]) { const s = x < 180 ? 1 : -1; bande(Math.min(x, x + s * 44), Math.max(x, x + s * 44), FOND, H + 40, "rgba(99,240,214,.08)"); bande(Math.min(x, x + s * 16), Math.max(x, x + s * 16), FOND, H + 40, "rgba(99,240,214,.16)"); } reflet(100, 260, .22, "229,103,159"); reflet(160, 196, .4);
      },
      vie(t) { plan2(MUR, () => { [[-272, 98, -182], [-140, 120, -144], [14, 126, -164], [174, 102, -190]].forEach(([x, l, y], j) => { g.strokeStyle = ["#63F0D6", "#ECD567", "#E5679F", "#8FC7E8"][j]; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 24; k++) { const u = k / 24, a = (u + t * .22 + j * .3) % 1, v = Math.exp(-Math.pow((a - .3) * 14, 2)) * 32 + Math.exp(-Math.pow((a - .62) * 18, 2)) * 20; g[k ? "lineTo" : "moveTo"](x + 5 + u * (l - 10), y + 42 - v); } g.stroke(); }); }); for (let k = 0; k < 7; k++) { const y = FOND + ((k * 80 + t * 90) % 560); for (const x of [GAUCHE, DROITE]) { const q = P(x, H - (y - FOND)); disque(q[0], q[1], 2.6 * q[2], "rgba(225,255,248,.9)"); } } },
    },
    /* Garde de nuit : rampe de livraison sous la pluie, hôpital aux fenêtres allumées, lampadaire, lune */
    nuit: {
      sol: ["#262C45", "#2C3350", "#3B4468"], bords: ["#12162A", "#E8E3D0", "#565E80"], omb: [16, 14, .5], mir: .3, feu: "255,220,150", trace: "190,215,255", voile: ["4,4,26", .34], ligne: "#E8E3D0", fleche: "rgba(240,235,215,.6)",
      fond() {
        plat(() => {
          rect(0, 0, 360, 300, haut(34, 240, "#070A24", "#1A2350", "#3A3F73")); const h = semis(2); for (let k = 0; k < 46; k++) disque(h() * 360, 36 + h() * 90, .5 + h() * .8, "rgba(255,255,255," + (.35 + h() * .6) + ")"); halo(292, 78, 62, "rgba(210,220,255,.4)"); disque(292, 78, 17, "#F4F1DC"); disque(287, 74, 4, "rgba(170,170,160,.35)"); disque(297, 84, 3, "rgba(170,170,160,.35)");
          g.fillStyle = "#141A3C"; g.beginPath(); g.moveTo(0, 190); for (const [x, y] of [[20, 168], [44, 176], [60, 150], [84, 150], [84, 176], [250, 176], [262, 158], [300, 158], [306, 140], [330, 140], [336, 170], [360, 164]]) g.lineTo(x, y); g.lineTo(360, 250); g.lineTo(0, 250); g.fill(); for (let k = 0; k < 26; k++) rect(h() * 356, 170 + h() * 22, 2, 2, "rgba(255,220,140,.75)");
          plan2(MUR, () => {
            rect(-206, -218, 412, 226, haut(-218, 0, "#2C3464", "#1D244C")); rect(-212, -226, 424, 10, "#414A80"); rect(-60, -262, 120, 40, "#2C3464"); rect(-20, -258, 40, 32, "#FFFFFF", 4); rect(-15, -245, 30, 6, "#D8402B"); rect(-3, -256, 6, 28, "#D8402B");
            for (let y = 0; y < 3; y++) for (let k = 0; k < 9; k++) { const x = -190 + k * 43, a = h(); rect(x, -206 + y * 50, 32, 32, a < .55 ? haut(-206 + y * 50, -174 + y * 50, "#FFE3A0", "#F2B24E") : "#10163A", 2); rect(x + 15, -206 + y * 50, 2, 32, "#1D244C"); if (a < .16) { disque(x + 9, -186 + y * 50, 4, "#5A3A1E"); rect(x + 4, -183 + y * 50, 10, 9, "#5A3A1E", 3); } }
            rect(-66, -62, 132, 70, "#FFD98A"); rect(-66, -62, 132, 12, "#D8402B"); texte(g, "PHARMACIE", 0, -55.5, 10, "#FFFFFF"); rect(-2, -50, 4, 58, "#7A5A2A");
          });
          cotes("#1B2140", "#2B3358");
          plan2(40, () => { rect(118, -66, 128, 58, haut(-66, -8, "#F3F4F8", "#9AA3BE"), 7); rect(210, -58, 30, 24, "#203060", 4); rect(118, -36, 128, 8, "#2F62C9"); rect(118, -10, 128, 8, "#22284A", 3); for (const x of [146, 218]) { disque(x, -4, 13, "#0C1024"); disque(x, -4, 6, "#8790AC"); } rect(146, -74, 26, 9, "#2F62C9", 3); g.fillStyle = "#D8402B"; g.fillRect(172, -56, 5, 15); g.fillRect(167, -51, 15, 5); });
          plan2(150, () => { rect(-196, -8, 26, 9, "#2A3154", 3); rect(-186, -300, 6, 296, large(-186, -180, "#56608C", "#20274C")); g.strokeStyle = "#56608C"; g.lineWidth = 5; g.beginPath(); g.moveTo(-183, -298); g.quadraticCurveTo(-178, -326, -128, -320); g.stroke(); rect(-142, -322, 40, 10, "#39426E", 4); disque(-122, -311, 16, "#FFF1C2", 4); });
          for (const y of [110, 250, 390]) for (const x of [-4, 364]) { cylindre(x, y, 6, 34, "#E8E3D0"); cylindre(x, y, 6.2, 9, "#D8402B", null, 16); }
        });
      },
      matiere() {
        const h = semis(13); for (let k = 0; k < 420; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552); disque(q[0], q[1], (.5 + h()) * q[2], h() < .5 ? "rgba(10,12,30,.5)" : "rgba(150,165,210,.28)", .7); }
        for (const [x, c, l] of [[96, "255,214,130", 34], [180, "255,205,120", 46], [262, "120,160,255", 22], [140, "255,226,160", 12], [228, "255,190,110", 14]]) reflet(x - l / 2, x + l / 2, .42, c);   // les lumières se noient dans le sol mouillé
        for (const [x, y, r] of [[96, 420, 34], [262, 330, 28], [206, 505, 30]]) { const q = P(x, y), R = r * q[2]; for (const [a, b, c, e] of [[0, 0, 1, .4], [.55, .14, .6, .24], [-.6, -.1, .5, .22]]) disque(q[0] + a * R, q[1] + b * R, c * R, "rgba(96,116,186,.26)", e * R); disque(q[0] - R * .2, q[1] - R * .12, R * .5, "rgba(255,214,130,.22)", R * .12); }
      },
      vie(t) {
        const l = [0, 0]; plat(() => { l.splice(0, 2, ...P(180 - 122, 150, 311)); }); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = haut(l[1], 390, "rgba(255,226,150,.2)", "rgba(255,226,150,0)"); g.beginPath(); g.moveTo(l[0] - 10, l[1]); g.lineTo(l[0] + 10, l[1]); g.lineTo(282, 350); g.lineTo(60, 390); g.fill(); g.restore(); halo(l[0], l[1], 40, "rgba(255,226,150,.8)");
        const q = [0, 0]; plat(() => { q.splice(0, 2, ...P(180 + 159, 40, 74)); }); const a = Math.pow(.5 + .5 * Math.sin(t * 2.6), 2); halo(q[0], q[1], 60, "rgba(80,140,255,.9)", a); disque(q[0], q[1], 3, "rgba(200,225,255," + (.3 + .7 * a) + ")");
        g.strokeStyle = "rgba(190,210,255,.38)"; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 46; k++) { const u = (t * (1.5 + (k % 5) * .12) + k * .173) % 1, x = (k * 71) % 400 - 10, y = 30 + u * 560; g.moveTo(x - u * 26, y); g.lineTo(x - u * 26 - 2.4, y + 15); } g.stroke();
        for (let k = 0; k < 7; k++) { const u = (t * 1.1 + k * .143) % 1, i = Math.floor(t * 1.1 + k * .143), z = P(60 + (i * 97 + k * 53) % 240, 200 + (i * 61 + k * 89) % 340); g.strokeStyle = "rgba(200,215,255," + .5 * (1 - u) + ")"; g.beginPath(); g.ellipse(z[0], z[1], 9 * u * z[2], 4 * u * z[2], 0, 0, 6.3); g.stroke(); }
      },
    },
    /* Cryobanque : cuves d'azote, givre, brume au ras du sol, néons cyan et magenta */
    cryo: {
      sol: ["#5D8FC4", "#8FBCE2", "#C9E2F5"], bords: ["#1B2A5C", "#FF7BD0", "#3B4F8F"], omb: [0, 15, .28], mir: .26, feu: "255,140,220", trace: "240,250,255", givre: 1, voile: ["10,6,50", .16], ligne: "#FF7BD0", fleche: "rgba(255,123,208,.6)",
      fond() {
        plan2(MUR, () => {
          rect(-345, -350, 690, 360, haut(-350, 0, "#0E1240", "#28327A")); for (let x = -330; x < 330; x += 66) rect(x, -350, 2, 360, "rgba(140,160,240,.22)"); g.lineCap = "round"; for (const [y, c] of [[-300, "#4FE6FF"], [-286, "#FF7BD0"]]) { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(-320, y); g.lineTo(-90, y); g.lineTo(-60, y + 30); g.lineTo(60, y + 30); g.lineTo(90, y); g.lineTo(320, y); g.stroke(); }
          for (const [x, l, h] of [[-96, 84, 196], [12, 84, 196]]) { rect(x, -h, l, h, large(x, x + l, "#53618E", "#EEF3FB", "#A9B7D8", "#4A5784"), 20); for (const y of [-h + 34, -h + 40, -46]) rect(x, y, l, 3, "rgba(40,50,100,.45)"); disque(x + l / 2, -h + 78, 17, "#1B2450"); disque(x + l / 2, -h + 78, 14, "#F4F8FF"); g.strokeStyle = "#D8402B"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + l / 2, -h + 78); g.lineTo(x + l / 2 - 8, -h + 86); g.stroke(); rect(x + 16, -h + 108, l - 32, 24, "#26076D", 3); texte(g, "AZOTE", x + l / 2, -h + 120.5, 13, "#8CEBFF"); g.fillStyle = "rgba(250,254,255,.8)"; g.beginPath(); g.moveTo(x, -30); g.quadraticCurveTo(x + l / 2, -52, x + l, -30); g.lineTo(x + l, 0); g.lineTo(x, 0); g.fill(); }
        });
        cotes("#2A3A7A", "#6F93CC");
        for (const y of [62, 176, 300, 430]) for (const x of [-22, 382]) { const s = P(x, y); disque(s[0], s[1], 58 * s[2], "rgba(6,4,40,.35)", 34 * s[2]); cylindre(x, y, 44, 128, "#A9B7D8", "#DCE6F6"); cylindre(x, y, 44.6, 7, "#5A689A", null, 92); cylindre(x, y, 22, 12, "#53618E", "#C9D6EE", 128); const q = P(x, y, 134); disque(q[0], q[1], 13 * q[2], "#F4F8FF", 7 * q[2]); }
      },
      matiere() { LIEUX.froid.matiere(); bande(GAUCHE, GAUCHE + 44, FOND, H + 40, "rgba(255,90,200,.2)"); bande(DROITE - 44, DROITE, FOND, H + 40, "rgba(60,220,255,.24)"); reflet(130, 164, .4, "255,150,225"); reflet(196, 230, .4, "130,235,255"); },
      vie(t) {
        const q = surMur(0, 285); halo(80, q[1], 110, "rgba(79,230,255,.4)", .7 + .3 * Math.sin(t)); halo(280, q[1], 110, "rgba(255,123,208,.4)", .7 + .3 * Math.sin(t + 2));
        for (let k = 0; k < 10; k++) { const d = k % 2 ? 1 : -1, u = (t * .07 + k * .137) % 1, z = P(180 + d * (196 - u * 130), 70 + (k * 103) % 470, 6), R = (46 + u * 40) * z[2]; g.fillStyle = rond(z[0], z[1], R, "rgba(240,248,255," + .5 * Math.sin(u * 3.14) + ")", "rgba(240,248,255,0)"); g.save(); g.translate(z[0], z[1]); g.scale(1, .36); g.translate(-z[0], -z[1]); g.fillRect(z[0] - R, z[1] - R, 2 * R, 2 * R); g.restore(); }
      },
    },
    /* Toit-terrasse au couchant : platelage de bois, garde-corps, mer et soleil bas */
    toit: {
      sol: ["#C9743F", "#D98C52", "#EBAE74"], bords: ["#5A2E3A", "#FFE1B0", "#8A4A3A"], omb: [-6, 44, .3], mir: .08, feu: "255,190,110", trace: "255,235,200", ligne: "#FFF1D0", fleche: "rgba(255,241,208,.7)",
      fond() {
        plat(() => {
          g.save(); g.translate(0, -26); rect(0, 0, 360, 290, haut(34, 200, "#4A2A7A", "#C04E7E", "#F58A4E", "#FFD27A")); for (const [x, y, l] of [[60, 78, 90], [120, 90, 60], [250, 68, 110], [300, 96, 70], [30, 112, 60]]) { disque(x, y, l * .5, "rgba(255,190,150,.4)", 4); disque(x + 12, y + 4, l * .36, "rgba(255,225,170,.5)", 2.6); }
          halo(214, 158, 130, "rgba(255,210,110,.75)"); disque(214, 158, 25, "#FFF3C0"); rect(0, 164, 360, 90, haut(164, 250, "#E98A5A", "#7A3F78")); g.fillStyle = "rgba(255,236,170,.85)"; for (let k = 0; k < 12; k++) { const l = 44 - k * 1.5 + (k * 37) % 22; g.fillRect(214 - l / 2 + (k * 13) % 9 - 4, 167 + k * 6, l, 2.2); }
          g.fillStyle = "#5B2C62"; g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(44, 150, 96, 168); g.lineTo(130, 178); g.lineTo(0, 200); g.fill(); rect(52, 122, 7, 34, "#5B2C62"); rect(50, 116, 11, 7, "#FFD98A"); g.fillStyle = "#3E2050"; for (const [x, l, h] of [[0, 34, 34], [36, 22, 22], [300, 26, 30], [328, 34, 44]]) { g.fillRect(x, 226 - h, l, h + 14); } g.restore();
        });
        cotes("#7A4A4A", "#C08A6A");
        plan2(26, () => { for (const y of [-34, -60, -86]) rect(-345, y, 690, y === -86 ? 7 : 3, y === -86 ? "#FFE1B0" : "#8A4A5A"); for (let x = -320; x <= 320; x += 64) rect(x - 2.5, -86, 5, 88, "#7A3F52"); });
        for (const [x, y] of [[-26, 120], [386, 90], [388, 280]]) { boite(x - 34, x + 34, y - 30, y + 30, 0, 60, "#A98A8E", "#FFD9AE"); const q = P(x, y, 60); disque(q[0], q[1], 21 * q[2], "#5A3A4A", 14 * q[2]); disque(q[0], q[1], 17 * q[2], "#2A1830", 11 * q[2]); } cylindre(-18, 290, 20, 30, "#C0603A"); for (let k = 0; k < 7; k++) { const q = P(-18, 290, 34); g.strokeStyle = k % 2 ? "#4F7A4A" : "#35603F"; g.lineWidth = 7 * q[2]; g.lineCap = "round"; g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[0] + (k - 3) * 8, q[1] - 34, q[0] + (k - 3) * 15, q[1] - 26 - (k % 3) * 9); g.stroke(); }
      },
      matiere() {
        const h = semis(6), n = 11, l = 268 / n; for (let k = 0; k < n; k++) { bande(GAUCHE + k * l, GAUCHE + (k + 1) * l, FOND, H + 40, h() < .5 ? "rgba(90,35,20," + h() * .2 + ")" : "rgba(255,225,180," + h() * .2 + ")"); for (let i = 0; i < 3; i++) { const x = GAUCHE + (k + .2 + h() * .6) * l, y = 60 + h() * 480; filet([x, y], [x + (h() - .5) * 3, y + 40 + h() * 60], "rgba(90,35,20,.28)", .9); } const y = 90 + h() * 420; filet([GAUCHE + k * l, y], [GAUCHE + (k + 1) * l, y], "rgba(70,25,20,.55)", 1.4); for (const e of [.25, .75]) { const q = P(GAUCHE + (k + e) * l, y - 6); disque(q[0], q[1], 1.3, "rgba(70,25,20,.6)"); } }
        joints(n, 0, "rgba(70,25,20,.6)", 1.8); reflet(182, 246, .5, "255,225,140"); reflet(202, 226, .5, "255,245,200");
      },
      vie(t) { g.save(); g.globalCompositeOperation = "lighter"; for (let k = 0; k < 16; k++) { const a = Math.max(0, Math.sin(t * 1.7 + k * 2.3)); g.fillStyle = "rgba(255,225,150," + .8 * a + ")"; g.fillRect(196 + (k * 17) % 40, 142 + (k * 11) % 56, 9, 1.4); } g.restore(); g.strokeStyle = "rgba(60,25,60,.8)"; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const x = (t * 9 + k * 46) % 420 - 30, y = 70 + k * 13 + Math.sin(t + k) * 4, b = 3 + 2 * Math.sin(t * 5 + k); g.beginPath(); g.moveTo(x - 7, y - b); g.quadraticCurveTo(x - 3, y - 1, x, y + 1); g.quadraticCurveTo(x + 3, y - 1, x + 7, y - b); g.stroke(); } },
    },
  };
  const COURS = { sens: 1 };  // sens de la pente du lieu en cours de dessin
  const ombreSol = (x, y, rx, ry, a) => { const q = P(x, y); disque(q[0], q[1], rx * q[2], "rgba(12,4,40," + a + ")", ry * q[2]); };
  const etoile = (x, y, r, col) => { if (r < .4) return; g.fillStyle = col; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * .785, l = k % 2 ? r * .22 : r; g[k ? "lineTo" : "moveTo"](x + Math.cos(a) * l, y + Math.sin(a) * l); } g.fill(); };
  const BRUME = ["#FFFFFF", "#D9F3FF"];
  // Un tronçon de cylindre vu en perspective, dans le repère de l'objet : axe vers le haut (y négatif), r rayon, e aplatissement des cercles.
  const degs = {}, metal = (c, r) => { const k = c + r; return degs[k] || (degs[k] = large(-r, r, sombre(c, .42), clair(c, .12), clair(c, .55), c, sombre(c, .5))); };
  const tube = (r, a, b, e, col) => { g.beginPath(); g.ellipse(0, -a, r, r * e, 0, 0, Math.PI); g.lineTo(-r, -b); g.ellipse(0, -b, r, r * e, 0, Math.PI, 2 * Math.PI); g.closePath(); g.fillStyle = col; g.fill(); };
  // Le flacon à sertir, en volume dans toutes les positions : debout, en bascule, couché, roulant. Le liquide reste de niveau.
  // q : état du cœur ; col : couleur du liquide ; z : hauteur au-dessus du sol ; op : { vac, casse, mir }
  function flacon(q, col, z, op) {
    const p = P(q.x, q.y, z), s = p[2], r1 = incl(s), c1 = Math.sqrt(1 - r1 * r1), th = op.mir ? 0 : q.th + (op.vac || 0), sh = Math.sin(th), ah = Math.cos(th), ax = Math.cos(q.cap) * sh + dev * ah, ay = Math.sin(q.cap) * sh;
    const R = q.lest ? 13.5 : 10.4, vx = ax, vy = ay * r1 - ah * .95, len = Math.hypot(vx, vy), e = Math.max(-.96, Math.min(.96, ay * c1 + ah * r1)), E = Math.max(.06, Math.abs(e)), ang = Math.atan2(vy, vx) + Math.PI / 2;
    const l = v => v * len, bout = e >= 0;                                      // bout : c'est le bouchon qui regarde le joueur
    g.save(); g.translate(p[0], p[1] - R * sh * s * .9); g.rotate(ang); g.scale(s, op.mir ? -s : s);
    const T = [];
    if (q.lest) {                                                              // pot plombé : fût épais, couvercle vissé, trèfle
      T.push(() => { tube(R, 0, l(29), E, metal("#7D8499", R)); tube(R, l(9), l(20), E, metal("#F2C21B", R)); g.lineWidth = 1; g.strokeStyle = "rgba(20,16,40,.5)"; g.beginPath(); g.ellipse(0, -l(4), R, R * E, 0, 0, Math.PI); g.stroke(); trefle(Math.sin(q.roule || 0) * R * .55, -l(14.5) + R * E * .8, 4.4, Math.max(.2, Math.cos(q.roule || 0)), Math.max(.35, len)); });
      T.push(() => { tube(R + 1.2, l(29), l(36), E, metal("#5C6379", R + 1.2)); if (bout) disque(0, -l(36), R + 1.2, "#9AA2B8", (R + 1.2) * E); });
      T.push(() => { tube(4.6, l(36), l(40), E, metal("#8C93A6", 4.6)); if (bout) disque(0, -l(40), 4.6, "#C9CFDD", 4.6 * E); });
    } else {
      const verre = q.or ? "rgba(255,226,130,.92)" : "rgba(206,228,240,.85)", h = op.casse ? 17 : 25;
      T.push(() => {
        g.beginPath(); g.ellipse(0, 0, R, R * E, 0, 0, Math.PI); g.lineTo(-R, -l(h)); if (op.casse) { for (const [x, y] of [[-6, 21], [-3, 15], [1, 23], [5, 16], [8, 20]]) g.lineTo(x, -l(y)); g.lineTo(R, -l(h)); } else g.ellipse(0, -l(h), R, R * E, 0, Math.PI, 2 * Math.PI); g.closePath();
        g.fillStyle = verre; g.fill(); g.save(); g.clip();
        if (!op.casse) { const y0 = -l(17) * (1 - sh) + (-l(13) * Math.cos(ang) - R * .3) * sh, tan = op.mir ? 0 : Math.sin((q.age || 0) * 17) * .3 * Math.max(0, 1 - (q.age || 0) * .7) * (q.tombee ? 1 : 0); g.save(); if (!op.mir) g.rotate(-ang + tan); g.fillStyle = col; g.fillRect(-60, y0, 120, 120); g.fillStyle = clair(col[0] === "#" ? col : OR, .45); g.fillRect(-60, y0 - .6, 120, 3.2 * E + 1); g.restore(); } else tube(R - 1.5, 0, l(5), E, col);
        const n = Math.cos(q.roule || 0), m = Math.sin(q.roule || 0) * R; if (n > -.25 && !op.casse) { g.fillStyle = q.or ? "#FFFBE6" : "#FFFBF2"; g.fillRect(m - R * .82 * Math.max(.25, n), -l(16) + R * E * .6, 1.64 * R * Math.max(.25, n), l(10 - 3 * sh)); g.fillStyle = q.or ? "#B8860B" : N; g.fillRect(m - R * .5 * Math.max(.25, n), -l(12) + R * E * .6, R * Math.max(.25, n), l(2.4)); }
        g.fillStyle = degs.verre || (degs.verre = large(-10.4, 10.4, "rgba(16,8,60,.38)", "rgba(255,255,255,.05)", "rgba(255,255,255,.55)", "rgba(255,255,255,0)", "rgba(16,8,60,.34)")); g.fillRect(-R, -l(32) - 4, 2 * R, l(40) + 14); g.restore();
        g.strokeStyle = "rgba(24,10,70,.72)"; g.lineWidth = 1.1; g.stroke();
      });
      if (!op.casse) {
        T.push(() => { g.beginPath(); g.moveTo(-R, -l(h)); g.quadraticCurveTo(-R * .9, -l(30), -5, -l(31)); g.lineTo(5, -l(31)); g.quadraticCurveTo(R * .9, -l(30), R, -l(h)); g.ellipse(0, -l(h), R, R * E, 0, 0, Math.PI); g.fillStyle = q.or ? "#FFEFB0" : "rgba(226,240,248,.95)"; g.fill(); g.strokeStyle = "rgba(24,10,70,.5)"; g.lineWidth = .8; g.stroke(); });
        const b = q.or ? "#D99A12" : col; T.push(() => { tube(6.6, l(31), l(36), E, metal(q.or ? "#F0C65A" : "#B9BFCE", 6.6)); tube(6.8, l(36), l(39), E, metal(b, 6.8)); if (bout) { disque(0, -l(39), 6.8, clair(b, .25), 6.8 * E); disque(-1.6, -l(39) - 1, 2.6, "rgba(255,255,255,.55)", 2.2 * E); } });
      }
    }
    if (!bout) T.reverse(); T.forEach(f => f());
    if (!bout) { disque(0, 0, R, q.lest ? "#4E5468" : q.or ? "#E0B040" : "rgba(214,232,242,.95)", R * E); disque(0, 0, R * .62, q.lest ? "#6B7187" : clair(q.or ? OR : col, .4), R * .62 * E); }
    g.restore();
  }
  function trefle(x, y, r, kx, ky) { g.save(); g.translate(x, y); g.scale(kx, ky); g.fillStyle = "#1B1330"; for (let k = 0; k < 3; k++) { const a = -1.57 + 1.047 + k * 2.094; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a - .5, a + .5); g.fill(); } disque(0, 0, r * .3, "#F2C21B"); g.restore(); }

  /* ================= Dessin et commandes ================= */
  function jouer(el, opt) {
    const n = opt.niveau || 0, p = plan(n), mem = opt.memoire || {}, { cv, ctx, liberer } = monter(el, H);
    cv.setAttribute("aria-label", "Bowling des flacons, niveau " + (n + 1) + ", " + p.titre + ". " + p.objectif + ". Touchez la piste ou tapez Espace pour fixer la position, puis l'angle. Flèches gauche et droite ou boutons du bas : effet.");
    const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp";
    let phase = opt.fiche ? "fiche" : "position", iS = 0, tir = 1, flacons = p.lots[0].map(q => Object.assign({ tombe: false }, q)), t = 0, reste = p.temps, horsTemps = false;
    let posX = 180, angle = 0, effet = 0, sim = null, horloge = 0, pts = 0, clos = false, ficheT = 0, minuterie = 0;
    let fx = null, fxT = 0, fxMot = "", confettis = [], annonce = "", annonceT = 0, secousse = 0, t0 = 0, zoom = 1, arrivee = 9, nTir = 0;   // t0 : horloge du décor
    const eclats = [], flaques = [], lueurs = [], poussieres = [], sillage = [], faits = [], choc = { seringue: 0, portoirs: [] }, menage = { t: 9, debris: [] };   // faits[i] = { pts, strike, spare } des séries jouées
    const st = { flacons: 0, strikes: 0, spares: 0, or: 0, serie: 0 };
    let filee = mem.filee || 0;                                               // strikes d'affilée, gardés d'un niveau à l'autre

    /* ----- la scène ----- */
    const L = LIEUX[p.lieu], fondu = document.createElement("canvas"), pente = p.pente ? Math.sign(p.pente) * .13 : 0; let fondOk = 0;
    // Le décor fixe est peint une fois dans un canevas hors page ; s'il change de taille ou revient vide (mémoire purgée), il est repeint.
    function decor() {
      if (fondu.width !== cv.width || fondu.height !== cv.height) { fondu.width = cv.width; fondu.height = cv.height; fondOk = 0; }
      const c = fondu.getContext("2d");
      if (fondOk && fondOk < t0 - 2) { try { fondOk = c.getImageData(2, fondu.height - 2, 1, 1).data[3] ? t0 : 0; } catch (e) { fondOk = t0; } }
      if (!fondOk) { fondOk = t0 || .01; g = c; c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); c.fillStyle = L.sol[0]; c.fillRect(0, 0, W, H); COURS.sens = pente < 0 ? -1 : 1; dev = pente; L.fond(); piste(L); dev = 0; g.fillStyle = haut(HAUT, HAUT + 36, "rgba(12,4,40,.35)", "rgba(12,4,40,0)"); g.fillRect(0, HAUT, W, 60); const v = g.createRadialGradient(180, 360, 190, 180, 360, 400); v.addColorStop(0, "rgba(12,4,40,0)"); v.addColorStop(1, "rgba(12,4,40,.42)"); g.fillStyle = v; g.fillRect(0, 0, W, H); }
      g = ctx; ctx.fillStyle = L.sol[1]; ctx.fillRect(0, 0, W, H); ctx.drawImage(fondu, 0, 0, W, H);
    }
    // L'ombre portée d'un objet de hauteur h, dans la direction de la lumière du lieu.
    function ombre(x, y, r, h, fx) { const o = L.omb, a = P(x, y), b = P(x + o[0] * h + (fx ? fx[0] : 0), y + o[1] * h + (fx ? fx[1] : 0)); g.strokeStyle = "rgba(12,4,40," + o[2] + ")"; g.lineCap = "round"; g.lineWidth = 2 * r * a[2] * .82; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + .1, b[1]); g.stroke(); }
    const fosse = f => { const a = P(-300, FOND), b = P(660, FOND); g.save(); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0], 0); g.lineTo(a[0], 0); g.closePath(); g.clip(); f(); g.restore(); };
    const teinteDe = (q, i) => q.or ? OR : q.lest ? "#7D8499" : COUL[i % COUL.length];
    function unFlacon(q, i, z) {
      const c = teinteDe(q, i);
      if (q.fosse) { const h = -170 * Math.pow(q.chute || 0, 2) + 8; if (h > -60) fosse(() => flacon(q, c, h, {})); return; }
      const sh = Math.sin(q.th), k = q.lest ? 34 : 32; if (!z) ombre(q.x, q.y, q.lest ? 12 : 9.5, Math.cos(q.th), [Math.cos(q.cap) * k * sh, Math.sin(q.cap) * k * sh]); else ombreSol(q.x, q.y, 11, 7, .16);
      if (q.or && !q.tombee) { const s = P(q.x, q.y, 20 + z); halo(s[0], s[1], 40 * s[2] * (1 + (calme ? 0 : .12 * Math.sin(t0 * 2.4))), "rgba(255,206,70,.75)"); }
      if (L.mir && !q.tombee && !z) { g.save(); g.globalAlpha = L.mir; flacon(q, c, 0, { mir: 1 }); g.restore(); }
      flacon(q, c, z, { vac: calme ? 0 : (q.vac || 0) * .24 * Math.sin(t0 * 21), casse: q.casse && q.th > 1.5 });
      if (q.or) { const s = P(q.x, q.y, 34 + z), a = calme ? 1 : .5 + .5 * Math.sin(t0 * 2.6); etoile(s[0] + 9, s[1] - 2, 5 + 3 * a, "rgba(255,255,240," + (.5 + .5 * a) + ")"); }
    }
    // Seringue de garde : grosse seringue de verre sur un chariot, qui court sur un rail d'inox scellé dans la piste.
    function rail() { bande(GAUCHE - 4, DROITE + 4, SY - 6, SY + 6, "rgba(12,4,40,.35)"); bande(GAUCHE - 4, DROITE + 4, SY - 5, SY + 4, "#8E97A8"); bande(GAUCHE - 4, DROITE + 4, SY - 3.5, SY - 1, "#EDF1F6"); for (const x of [GAUCHE - 9, DROITE + 9]) { boite(x - 6, x + 6, SY - 9, SY + 9, 0, 20, "#5C6379"); boite(x - 4, x + 4, SY - 6, SY + 6, 20, 24, O); } }
    function seringue(sx, sens) {
      const l = p.sl, s = ech(SY), tr = choc.seringue > 0 && !calme ? Math.sin(t0 * 70) * 5 * choc.seringue : 0, q = P(sx, SY, 17), k = Math.max(-1, Math.min(1, sens * 4)) || .05;
      ombre(sx - l * .8, SY, 6, .5, [l * 1.6, 0]); boite(sx - 15, sx + 15, SY - 7, SY + 7, 4, 10, "#4B3C86"); for (const x of [-10, 10]) { const w = P(sx + x, SY + 7, 4); disque(w[0], w[1], 4 * s, "#1B1330"); disque(w[0], w[1], 1.8 * s, "#C9CFDD"); }
      const d = P(sx, SY + 7, 7); disque(d[0], d[1], 2 * s, choc.seringue > 0 ? "#FF6A4D" : "#5BE38B");
      g.save(); g.translate(q[0], q[1] + tr); g.rotate(tr * .02 + dev); g.scale(s * k, s); const r = 8.5;
      const bar = (a, b, R, c) => { g.beginPath(); g.ellipse(b, 0, R * .35, R, 0, -1.571, 1.571); g.ellipse(a, 0, R * .35, R, 0, 1.571, 4.712); g.closePath(); g.fillStyle = degs["s" + c + R] || (degs["s" + c + R] = haut(-R, R, clair(c, .35), clair(c, .75), c, sombre(c, .4))); g.fill(); };
      g.strokeStyle = "#AEB6C6"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); g.moveTo(l - 14, 0); g.lineTo(l + 1, 0); g.stroke(); g.strokeStyle = "#FFFFFF"; g.lineWidth = .8; g.beginPath(); g.moveTo(l - 14, -.7); g.lineTo(l, -.7); g.stroke();
      bar(-l, -l + 18, 3.4, "#C9CFDD"); bar(-l - 2, -l + 1, 9, "#6E5BB5"); bar(l - 18, l - 12, 4, "#6E5BB5"); g.globalAlpha = .92; bar(-l + 16, l - 18, r, "#DDEFF8"); g.globalAlpha = 1; bar(-l + 30, l - 19, r - 1.8, "#58B6E6"); bar(-l + 26, -l + 31, r - 1.2, "#2A1D5E"); bar(-l + 14, -l + 18, 12, "#6E5BB5");
      g.strokeStyle = "rgba(24,10,70,.6)"; g.lineWidth = 1; g.beginPath(); for (let x = -l + 36; x < l - 20; x += 6) { g.moveTo(x, 2); g.lineTo(x, r - 1); } g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-l + 20, -r + 2.4, 2 * l - 42, 1.8); g.restore();
    }
    // Portoir tournant : carrousel de tubes sur pied caoutchouté ; le choc le fait tourner, vibrer et s'éclairer.
    function portoir(o, i) {
      const c = choc.portoirs[i] || (choc.portoirs[i] = { a: i, w: 0, k: 0 }), tr = calme ? 0 : c.k * Math.sin(t0 * 60) * 2.4, x = o.x + tr;
      ombre(o.x, o.y, o.r, .9); const s = P(x, o.y); if (c.k > 0) halo(s[0], s[1] - 6, 60 * s[2], "rgba(" + L.feu + ",.8)", c.k);
      cylindre(x, o.y, o.r + 1, 9, "#33265F", "#4B3C86"); cylindre(x, o.y, o.r + 1.4, 3.4, c.k > .05 ? "#FFF3B0" : "#EC7739", null, 3); cylindre(x, o.y, 2.4, 30, "#C9CFDD", null, 9);
      [0, 1, 2, 3, 4, 5].map(k => k * 1.0472 + c.a).sort((a, b) => Math.sin(a) - Math.sin(b)).forEach(a => { const j = Math.round((a - c.a) / 1.0472), X = x + Math.cos(a) * (o.r - 3.4), Z = o.y + Math.sin(a) * (o.r - 3.4), h = 11 + (calme ? 0 : c.k * 3 * Math.abs(Math.sin(t0 * 34 + j))); cylindre(X, Z, 3, 20, "#E6F0F8", null, h); cylindre(X, Z, 3, 10, COUL[j], null, h); cylindre(X, Z, 3.4, 5, COUL[j + 1], null, h + 20); });
      cylindre(x, o.y, 4, 4, "#EC7739", null, 37);
    }
    // La boule : bille d'ivoire où le logo est incrusté trois fois ; il défile quand elle roule, on le voit toujours.
    function boule(b, x, y, z) {
      const q = P(x, y, RB + z), R = RB * q[2], v = Math.hypot(b.vx || 0, b.vy || 0), cap = v > 5 ? Math.atan2((b.vy || 0) * incl(q[2]), b.vx || 0) + 1.571 : 0;
      g.save(); g.translate(q[0], q[1]); g.fillStyle = rond(-R * .35, -R * .4, R * 1.5, "#FFFFFF", "#F6EFE4", "#B9A9D6"); g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.save(); g.clip(); g.rotate(b.retour ? cap + Math.PI : cap);
      for (let k = 0; k < 3; k++) { const a = (b.tour || 0) + k * 2.0944, c = Math.cos(a); if (c < .08) continue; g.save(); g.translate(0, -Math.sin(a) * R * .86); g.scale(1, c); g.globalAlpha = Math.min(1, c * 2.4); if (logo.complete && logo.naturalWidth) g.drawImage(logo, -R * .84, -R * .84, R * 1.68, R * 1.68); else { g.strokeStyle = N; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, R * .5, 0, 6.3); g.stroke(); } g.restore(); }
      g.restore(); g.fillStyle = rond(-R * .38, -R * .45, R * 1.6, "rgba(255,255,255,.75)", "rgba(255,255,255,0)", "rgba(38,7,109,.22)", "rgba(24,6,70,.7)"); g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.strokeStyle = "rgba(24,6,70,.75)"; g.lineWidth = 1.3; g.stroke();
      g.strokeStyle = "rgba(" + L.feu + ",.75)"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R - 1.8, .5, 2.2); g.stroke(); disque(-R * .4, -R * .5, R * .2, "rgba(255,255,255,.9)", R * .13); g.restore();
    }
    // Entre deux lancers : une barre pousse les flacons couchés dans la fosse, puis le lot suivant descend. Le joueur vise déjà.
    function balai() { const u = (menage.t - .1) / .6, y = 250 - Math.max(0, Math.min(1, u)) * 200, z = menage.t < .1 ? 60 * (1 - menage.t / .1) : u > 1 ? 60 * (u - 1) * 4 : 0; if (z > 70) return; ombre(GAUCHE + 8, y, 5, .2, [252, 0]); boite(GAUCHE + 3, DROITE - 3, y - 4, y + 4, 3 + z, 24 + z, "#6E5BB5"); boite(GAUCHE + 3, DROITE - 3, y - 4, y + 5, z, 6 + z, "#2A1D5E"); for (let k = 0; k < 9; k++) face(k % 2 ? Y : N, [GAUCHE + 12 + k * 28, y + 4.5, 11 + z], [GAUCHE + 28 + k * 28, y + 4.5, 11 + z], [GAUCHE + 36 + k * 28, y + 4.5, 19 + z], [GAUCHE + 20 + k * 28, y + 4.5, 19 + z]); }

    function briser(q, i) {
      vib(q.or ? "bravo" : "coup"); if (q.or) lueurs.push({ x: q.x, y: q.y, t: 0, c: "255,200,70", r: 115 });
      if (calme) return;
      secousse = q.lest ? .26 : .14;
    }
    // Au sol : le verre ne casse que sur un choc franc de la boule ; sinon le flacon rebondit et roule. Un pot plombé fait trembler la piste.
    function auSol(q, i) {
      const c = teinteDe(q, i), x = q.x + Math.cos(q.cap) * 18, y = q.y + Math.sin(q.cap) * 18;
      if (q.casse) flaques.push({ x: q.x + Math.cos(q.cap) * 12, y: q.y + Math.sin(q.cap) * 12, r: 9 + (i % 3) * 2, c, t: 0 });
      if (calme) return;
      if (q.lest) { secousse = .3; for (let k = 0; k < 6; k++) poussieres.push({ x: x + (Math.random() - .5) * 26, y: y + 6, t: 0, r: 7 + Math.random() * 6 }); return; }
      for (let k = 0; k < (q.casse ? 7 : q.or ? 9 : 0); k++) { const a = Math.random() * 6.3, v = 25 + Math.random() * 85; eclats.push({ x, y, h: 4, vx: q.vx * .4 + Math.cos(a) * v, vy: q.vy * .4 + Math.sin(a) * v, vh: 60 + Math.random() * 90, t: 0, vie: .5 + Math.random() * .4, c: q.or ? "rgba(255,226,120,.95)" : k % 3 ? "rgba(235,248,255,.9)" : c, l: 1.6 + Math.random() * 2.2, rot: Math.random() * 6, goutte: !q.or && k % 3 === 0 }); }
    }
    function lancerFx(genre, mot) {
      fx = genre; fxT = 0; fxMot = mot; confettis = []; if (genre !== "zero") lueurs.push({ x: 180, y: 160, t: 0, c: L.feu, r: genre === "strike" ? 330 : 210 });
      if (calme || genre === "zero") return;
      const nb = genre === "strike" ? 54 : 24, cols = genre === "strike" ? [Y, O, P, V, C, B] : [Y, C, V];
      for (let i = 0; i < nb; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * (genre === "strike" ? 260 : 170); confettis.push({ x: 180 + (Math.random() - 0.5) * 90, y: 270, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, l: 4 + Math.random() * 5, c: cols[i % cols.length] }); }
    }
    function dessinerFx() {
      if (!fx) return;
      const DU = 1.5, k = fxT / DU, saut = calme ? 1 : 1 + 0.7 * Math.max(0, 1 - fxT / 0.16), fondu = Math.max(0, Math.min(1, (DU - fxT) / 0.3));
      for (const c of confettis) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.l / 2, -c.l / 3, c.l, c.l * 0.66); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = fondu; ctx.translate(180, 408);
      if (fx === "zero") {
        ctx.rotate(-0.12); ctx.scale(saut, saut);
        ctx.fillStyle = "rgba(255,251,242,.94)"; ctx.beginPath(); ctx.roundRect(-112, -36, 224, 72, 10); ctx.fill();
        ctx.strokeStyle = O; ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-105, -29, 210, 58, 7); ctx.stroke();
        texte(ctx, "LOT INTACT", 0, -8, 25, O); texte(ctx, fxMot, 0, 16, 13, N);
      } else {
        ctx.scale(saut, saut);
        ctx.fillStyle = fx === "strike" ? "rgba(236,119,57,.96)" : "rgba(38,7,109,.92)"; ctx.beginPath(); ctx.roundRect(-118, -38, 236, 76, 18); ctx.fill();
        ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.stroke();
        texte(ctx, fx === "strike" ? "STRIKE !" : "SPARE !", 0, -9, fx === "strike" ? 32 : 28, fx === "strike" ? N : Y); texte(ctx, fxMot, 0, 18, 13, C);
      }
      ctx.restore();
    }
    // Bandeau du haut : une pastille par série, la jauge des points vers l'objectif, le chrono.
    function bandeau() {
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, HAUT - 4);
      p.lots.forEach((L, i) => {
        const x = 12 + i * 19, f = faits[i];
        ctx.beginPath(); ctx.arc(x, 15, 7, 0, 6.3); ctx.fillStyle = f ? (f.strike ? O : f.spare ? Y : V) : i === iS && phase !== "fin" ? "rgba(236,213,103,.3)" : "rgba(255,251,242,.14)"; ctx.fill();
        if (i === iS && phase !== "fin") { ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke(); }
        if (f) texte(ctx, f.strike ? "X" : f.spare ? "/" : "", x, 15.5, 10, N);
      });
      const x0 = 18 + p.lots.length * 19, l = W - x0 - 58, part = Math.min(1, pts / p.max), xb = x0 + l * Math.min(1, p.but / p.max);
      ctx.fillStyle = "rgba(255,251,242,.16)"; ctx.beginPath(); ctx.roundRect(x0, 9, l, 12, 6); ctx.fill();
      if (part > 0) { ctx.fillStyle = pts >= p.but ? G : Y; ctx.beginPath(); ctx.roundRect(x0, 9, Math.max(10, l * part), 12, 6); ctx.fill(); }
      ctx.strokeStyle = C; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xb, 5); ctx.lineTo(xb, 25); ctx.stroke();       // le trait de l'objectif
      texte(ctx, pts + " / " + p.but, x0 + l / 2, 15.5, 10.5, pts >= p.but && part > .55 ? C : part > .55 ? N : C);
      texte(ctx, Math.max(0, Math.ceil(reste)) + " s", W - 8, 15.5, 14, reste <= 10 ? O : C, "right");
      ctx.fillStyle = "rgba(255,251,242,.25)"; ctx.fillRect(0, HAUT - 4, W, 4);
      ctx.fillStyle = reste <= 10 ? O : Y; ctx.fillRect(0, HAUT - 4, W * Math.max(0, Math.min(1, reste / p.temps)), 4);
    }
    function fiche() {
      ctx.fillStyle = "rgba(38,7,109,.93)"; ctx.fillRect(0, HAUT, W, H - HAUT);
      texte(ctx, "Bowling des flacons", 180, 92, 24, Y);
      const L = [["1", "Un toucher fixe la position"], ["2", "Un second fixe l'angle : la boule part"], ["3", "Boutons du bas : l'effet courbe le tir"], ["4", "Deux lancers par série de flacons"]];
      L.forEach((r, i) => { const y = 150 + i * 62; ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(52, y, 17, 0, 6.3); ctx.fill(); texte(ctx, r[0], 52, y + 1, 18, N); texte(ctx, r[1], 80, y, 14.5, C, "left"); });
      texte(ctx, "Pour marquer plus : le strike (moitié plus, 3 s rendues),", 180, 402, 12.5, C);
      texte(ctx, "puis le flacon d'or, qui double la série avant le strike.", 180, 420, 12.5, C); texte(ctx, "Niveau réussi quand la jauge passe le trait.", 180, 446, 13, Y);
      if (ficheT > 0.8) { const a = calme ? 1 : 0.65 + 0.35 * Math.sin(t * 4); ctx.globalAlpha = a; ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(70, 478, 220, 44, 22); ctx.fill(); texte(ctx, "Touchez pour jouer", 180, 501, 16, N); ctx.globalAlpha = 1; }
    }
    function dessiner() {
      const tremble = secousse > 0 && !calme, dt0 = calme ? 1.3 : t0;
      decor(); dev = pente;
      ctx.save(); ctx.translate(180 * (1 - zoom), 285 * (1 - zoom)); ctx.scale(zoom, zoom);
      if (tremble) ctx.translate((Math.random() - 0.5) * 9 * secousse, (Math.random() - 0.5) * 7 * secousse);
      if (zoom > 1.001 || tremble) ctx.drawImage(fondu, 0, 0, W, H);
      L.vie(dt0);
      for (const f of flaques) { const q = P(f.x, f.y), k = Math.min(1, (f.t += .016) * 3), r = f.r * q[2] * (.5 + .5 * k); g.globalAlpha = .62; disque(q[0], q[1], r * 1.5, f.c, r * .85); disque(q[0] + r, q[1] + r * .4, r * .7, f.c, r * .36); g.globalAlpha = 1; disque(q[0] - r * .5, q[1] - r * .25, r * .5, "rgba(255,255,255,.45)", r * .13); }
      for (let k = 1; k < sillage.length; k++) { const a = sillage[k - 1], b = sillage[k]; if (a.n !== b.n) continue; const u = Math.max(0, 1 - a.t / (L.givre ? 2.6 : .5)); if (u > 0) filet([a.x, a.y], [b.x, b.y], "rgba(" + L.trace + "," + (L.givre ? .75 : .4) * u + ")", (L.givre ? 5 : 11 * u) * ech(a.y) * (a.p || 1)); }
      if (p.seringue) rail();
      // Tout ce qui tient debout, du fond vers le joueur.
      const Z = [], pose = (y, f) => Z.push([y, f]), m = menage.t, lisse = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      if (sim) sim.quilles.forEach((q, i) => { if (q.la) pose(q.fosse ? -99 : q.y, () => unFlacon(q, i, 0)); });
      else if (phase !== "fin") flacons.forEach((q, i) => { const z = arrivee < 9 ? 190 * (1 - lisse((arrivee - .5 - q.r * .05) / .34)) : m < 1 ? 50 * (lisse(m / .14) - lisse((m - .72) / .2)) : 0; if (!q.tombe && z < 185) pose(q.y, () => unFlacon({ x: q.x, y: q.y, th: 0, cap: 0, roule: 0, lest: q.lest, or: q.or }, i, z)); });
      menage.debris.forEach(q => pose(q.fosse ? -99 : q.y, () => unFlacon(q, q.i, 0)));
      if (m < 1 && !calme) pose(250 - lisse((m - .1) / .6) * 200, balai);
      (p.portoirs || []).forEach((o, i) => pose(o.y, () => portoir(o, i)));
      if (p.seringue) { const ts = sim ? sim.ts : horloge; pose(SY, () => seringue(xSeringue(p, ts), Math.cos(ts))); }
      const b = sim ? sim.boule : { x: posX, y: DEPART, tour: 0 };
      if (!sim || !b.sortie) pose(b.y < FOND ? -98 : b.y, () => { const h = b.rigole ? -9 : 0; if (b.y < FOND) { const f = FOND - b.y, yb = Math.max(24, b.y); fosse(() => boule(b, b.x, yb, h - f * .5 - f * f / 16)); } else { if (L.mir) { const q = P(b.x, b.y, 0); g.globalAlpha = L.mir; disque(q[0], q[1] + 12 * q[2], 12 * q[2], "#FFFFFF", 9 * q[2]); g.globalAlpha = 1; } ombre(b.x, b.y, RB * .8, .6); ombreSol(b.x, b.y + 2, 11, 6, .35); boule(b, b.x, b.y, h); } });
      Z.sort((a, b) => a[0] - b[0]).forEach(z => z[1]());
      for (const e of poussieres) { const q = P(e.x, e.y, 6 + e.t * 26); g.globalAlpha = Math.max(0, .5 - e.t); disque(q[0], q[1], e.r * (1 + e.t * 2) * q[2], "rgba(" + L.trace + ",.6)", e.r * (.7 + e.t) * q[2]); } g.globalAlpha = 1;
      for (const e of eclats) { const q = P(e.x, e.y, e.h); g.save(); g.translate(q[0], q[1]); g.scale(q[2], q[2]); g.globalAlpha = Math.max(0, 1 - e.t / e.vie); g.rotate(e.rot); g.fillStyle = e.c; g.beginPath(); if (e.goutte) g.arc(0, 0, e.l * .6, 0, 6.3); else { g.moveTo(-e.l, e.l * .5); g.lineTo(0, -e.l); g.lineTo(e.l, e.l * .6); } g.fill(); g.restore(); }
      if (L.voile) { const v = g.createRadialGradient(180, 300, 110, 180, 330, 340); v.addColorStop(0, "rgba(" + L.voile[0] + ",0)"); v.addColorStop(1, "rgba(" + L.voile[0] + "," + L.voile[1] * 1.7 + ")"); g.fillStyle = v; g.fillRect(-20, 0, W + 40, H); if (!sim || !b.sortie) { const q = P(b.x, b.y, 14); halo(q[0], q[1], 78 * q[2], "rgba(" + L.feu + ",.3)"); } }
      // Lumière à la réussite : une seule montée douce par évènement, jamais de clignotement ; rien en mouvement réduit.
      if (!calme) { for (const l of lueurs) { const q = P(l.x, l.y, 18), u = Math.min(1, l.t / .1) * Math.pow(Math.max(0, 1 - l.t / .9), 1.6); halo(q[0], q[1], l.r * (.7 + .5 * l.t), "rgba(" + l.c + "," + (L.jour ? .8 : .85) + ")", u, L.jour); }
        if (fx === "strike") { g.save(); if (!L.jour) g.globalCompositeOperation = "lighter"; const a = (L.jour ? .55 : .3) * Math.min(1, fxT * 6) * Math.max(0, 1 - fxT / 1.5); for (let k = 0; k < 4; k++) { const x = 180 + Math.sin(fxT * 2.6 + k * 1.571) * 120; g.fillStyle = haut(40, 330, "rgba(" + (k % 2 ? L.feu : "255,255,255") + "," + a + ")", "rgba(" + L.feu + ",0)"); g.beginPath(); g.moveTo(60 + k * 80, 34); g.lineTo(x + 38, 330); g.lineTo(x - 38, 330); g.fill(); } g.restore(); } }
      if (phase === "position" || phase === "angle") {
        const T = traceLancer(p, posX, phase === "angle" ? angle : 0, effet, effet || p.pente ? 0.6 : 0.34); g.lineCap = "round";
        T.forEach((q, i) => { if (i % 2 || !i) return; const v = P(q[0], q[1]), w = P(T[i - 1][0], T[i - 1][1]); g.strokeStyle = "rgba(24,6,70,.45)"; g.lineWidth = 6.4 * v[2]; g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(v[0], v[1]); g.stroke(); g.strokeStyle = O; g.lineWidth = 4 * v[2]; g.stroke(); });
      }
      ctx.restore();
      if (phase === "position" || phase === "angle") {
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(100, H - 34, 160, 28, 14); ctx.fill();
        texte(ctx, (phase === "position" ? "Fixez la position" : "Fixez l'angle") + " · tir " + tir + "/2", 180, H - 20, 11.5, Y);
        for (const v of [-1, 1]) {
          const x = v < 0 ? 6 : W - 94, on = effet === v;
          ctx.fillStyle = on ? Y : N; ctx.beginPath(); ctx.roundRect(x, H - 38, 88, 34, 17); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke();
          texte(ctx, "effet", x + 44 + v * 14, H - 21, 13, on ? N : Y);
          const cx = x + 44 - v * 31, cy = H - 17;
          ctx.strokeStyle = on ? N : Y; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx + v * 7, cy, 9, v < 0 ? Math.PI : 0, v < 0 ? Math.PI * 1.55 : -Math.PI * 0.55, v > 0); ctx.stroke();
          const ex = cx + v * 7 + Math.cos(v < 0 ? Math.PI * 1.55 : -Math.PI * 0.55) * 9, ey = cy + Math.sin(-Math.PI * 0.55) * 9;
          ctx.fillStyle = on ? N : Y; ctx.beginPath(); ctx.moveTo(ex + v * 5, ey); ctx.lineTo(ex - v * 2, ey - 4.5); ctx.lineTo(ex - v * 2, ey + 4.5); ctx.fill();
        }
      }
      bandeau();
      if (phase === "fiche") fiche(); else dessinerFx();
      if (annonceT > 0) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(80, 388, 200, 44, 16); ctx.fill(); texte(ctx, annonce, 180, 411, 20, Y); }
    }

    /* ----- commandes ----- */
    function agir() {
      if (clos) return;
      if (phase === "fiche") { if (ficheT > 0.8) { phase = "position"; t = 0; } }
      else if (phase === "position") { phase = "angle"; t = 0; vib("tic"); }
      else if (phase === "angle") { sim = creerLancer(p, flacons, posX, angle, effet, horloge); nTir++; phase = "roule"; vib("tic"); }
    }
    const choisirEffet = v => { if (!clos && (phase === "position" || phase === "angle")) { effet = effet === v ? 0 : v; vib("tic"); } };
    const surClic = e => {
      e.preventDefault(); try { cv.focus({ preventScroll: true }); } catch (x) {}
      const c = cv.getBoundingClientRect(), x = (e.clientX - c.left) / c.width * W, y = (e.clientY - c.top) / c.height * H;
      if (phase !== "fiche" && y > H - 44 && x < 100) choisirEffet(-1); else if (phase !== "fiche" && y > H - 44 && x > W - 100) choisirEffet(1); else agir();
    };
    const surTouche = e => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); agir(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); choisirEffet(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); choisirEffet(1); }
    };
    cv.addEventListener("pointerdown", surClic); cv.addEventListener("keydown", surTouche);

    function finir() {
      if (clos) return;
      clos = true; phase = "fin"; mem.filee = filee;
      const reussi = pts >= p.but;
      vib(reussi ? "bravo" : "fin");
      const d = st.flacons + (st.flacons > 1 ? " flacons" : " flacon") + (st.strikes ? ", " + st.strikes + (st.strikes > 1 ? " strikes" : " strike") : "") + (st.spares ? ", " + st.spares + (st.spares > 1 ? " spares" : " spare") : "") + (st.or ? ", " + st.or + (st.or > 1 ? " flacons d'or" : " flacon d'or") : "") + (horsTemps ? ", temps écoulé" : "");
      minuterie = setTimeout(() => { arret(); liberer(); opt.onFin({ reussi, score: scoreNiveau(p, pts), detail: pts + " points pour " + p.but + " demandés : " + d, stats: st }); }, 900);
    }
    // Après un lancer : second tir sur ce qui reste, série suivante, ou fin du niveau.
    function suite() {
      const L = flacons, tout = L.every(q => q.tombe);
      if (!tout && tir === 1 && !horsTemps) { tir = 2; phase = "position"; t = 0; return; }
      const gain = pointsSerie(L, tir), strike = tout && tir === 1, spare = tout && tir === 2;
      pts += gain; faits[iS] = { pts: gain, strike, spare };
      if (opt.onScore) try { opt.onScore(scoreNiveau(p, pts)); } catch (e) {}       // la barre de la salle suit le score en direct
      if (strike) { st.strikes++; filee++; st.serie = Math.max(st.serie, filee); reste = Math.min(p.temps + 12, reste + 3); } else filee = 0;
      if (spare) st.spares++;
      if (L.some(q => q.or && q.tombe)) st.or++;
      if (!horsTemps) {
        if (strike) lancerFx("strike", "+" + gain + " points, 3 secondes rendues");
        else if (spare) lancerFx("spare", "+" + gain + " points");
        else { annonce = "+" + gain + " points"; annonceT = 0.9; }
      }
      if (horsTemps || iS === p.lots.length - 1) return finir();
      iS++; tir = 1; flacons = p.lots[iS].map(q => Object.assign({ tombe: false }, q)); flaques.length = 0; phase = "position"; t = 0; if (!calme) arrivee = 0;
    }
    const arret = boucle(dt => {
      t += dt; t0 = Math.max(0, t0 + dt); annonceT -= dt; secousse -= dt; arrivee = arrivee < 1.2 ? arrivee + dt : 9;
      for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.h += e.vh * dt; e.vh -= 420 * dt; if (e.h < 0) { e.h = 0; e.vh *= -.35; e.vx *= .5; e.vy *= .5; } e.rot += dt * 7; }
      for (const e of poussieres) e.t += dt; for (const e of lueurs) e.t += dt; for (const e of sillage) e.t += dt;
      for (const [T, d] of [[eclats, 0], [poussieres, .5], [lueurs, .9], [sillage, 2.6]]) for (let k = T.length - 1; k >= 0; k--) if (T[k].t > (d || T[k].vie)) T.splice(k, 1);
      choc.seringue = Math.max(0, choc.seringue - dt * 1.5); for (const c of choc.portoirs) if (c) { c.k = Math.max(0, c.k - dt * 1.7); if (!calme) c.a += c.w * dt; c.w *= 1 - 1.4 * dt; }
      if (menage.t < 1) {                                                      // le balai pousse ce qui est couché, la fosse l'avale
        menage.t += dt; const u = Math.max(0, Math.min(1, (menage.t - .1) / .6)), yb = 244 - u * u * (3 - 2 * u) * 200;
        for (const q of menage.debris) { const l = 30 * Math.sin(q.cap), bas = Math.max(q.y, q.y + l); if (!q.fosse && menage.t > .1 && bas > yb - 5) { q.y -= bas - yb + 5; q.roule -= (bas - yb + 5) / RC; } if (q.y + l / 2 < FOND) q.fosse = true; if (q.fosse) q.chute = (q.chute || 0) + dt; }
        if (menage.t >= 1) menage.debris = [];
      }
      const vise = phase === "roule" && sim && sim.boule.y < 440 && !calme ? 1.15 : 1; zoom += (vise - zoom) * Math.min(1, dt * (vise > 1 ? 3.2 : 6));
      if (fx) { fxT += dt; if (fxT > 1.5) { fx = null; confettis = []; } for (const c of confettis) { c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; } }
      if (phase === "fiche") ficheT += dt;
      else if (phase !== "fin" && !horsTemps) { reste -= dt; if (reste <= 0) { reste = 0; horsTemps = true; annonce = "Temps écoulé"; annonceT = 1.2; if (phase !== "roule") suite(); } }
      if (phase === "position" || phase === "angle") {
        horloge += dt * (p.seringue || 0);
        if (phase === "position") posX = 180 + Math.sin(t * 2.5 * p.vif) * 100; else angle = Math.sin(t * 3.6 * p.vif) * 12;
      } else if (phase === "roule") {
        for (let i = 0; i < 4; i++) pasLancer(sim, dt / 4);
        const Q = sim.quilles, b = sim.boule;
        for (const e of sim.ev) {
          if (e.quoi === "flacon") { const q = Q[e.i]; q.casse = e.fort && !q.lest && !q.or && e.v > 255; briser(q, e.i); }
          else if (e.quoi === "sol") auSol(Q[e.i], e.i);
          else if (e.quoi === "seringue") { choc.seringue = 1; vib("coup"); if (!calme) { secousse = .2; lueurs.push({ x: e.x, y: SY, t: 0, c: "140,220,255", r: 90 }); const sx = xSeringue(p, sim.ts), c = Math.cos(sim.ts) < 0 ? -1 : 1; for (let k = 0; k < 9; k++) eclats.push({ x: sx + c * p.sl, y: SY, h: 17, vx: c * (40 + Math.random() * 90), vy: (Math.random() - .5) * 60, vh: 40 + Math.random() * 90, t: 0, vie: .7, c: "#58B6E6", l: 2.6, rot: 0, goutte: true }); } }
          else if (e.quoi === "portoir") { const c = choc.portoirs[e.i]; if (c) { c.k = Math.min(1, .35 + e.v / 420); c.w = e.sens * (3 + e.v / 60); } vib("coup"); if (!calme) secousse = .12; }
          else if (e.quoi === "aide" && !calme) for (let k = 0; k < 8; k++) poussieres.push({ x: b.x + (Math.random() - .5) * 34, y: b.y + 14 + Math.random() * 12, t: 0, r: 7 });   // le souffle de la piste relance une boule qui se traîne
        }
        sim.ev.length = 0; Q.forEach(q => { if (q.fosse) q.chute = (q.chute || 0) + dt; });
        if (!b.sortie && !b.rigole && b.y > FOND && !calme) sillage.push({ x: b.x, y: b.y, t: 0, n: nTir * 20 });
        if (L.givre && !calme) Q.forEach((q, i) => { if (q.tombee && !q.fosse && Math.hypot(q.vx, q.vy) > 40 && sillage.length < 260) sillage.push({ x: q.x, y: q.y, t: 0, n: nTir * 20 + 1 + i, p: .6 }); });
        if (sim.fini) {
          let nb = 0;
          sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { flacons[i].tombe = true; nb++; q.i = i; } });
          if (!calme) { menage.t = 0; menage.debris = Q.filter(q => q.la && q.tombee && (!q.fosse || (q.chute || 0) < .6)); }
          horloge = sim.ts; st.flacons += nb; sim = null;
          if (nb === 0 && !horsTemps) { lancerFx("zero", b.bloquee ? "Piqué au vif par la seringue" : b.retour ? "Renvoyé par le portoir" : b.rigole ? "Parti dans la rigole" : "Aucun flacon touché"); vib("rate"); }
          suite();
        }
      }
      dessiner();
    });
    try { cv.focus({ preventScroll: true }); } catch (x) {}
    return () => { clos = true; clearTimeout(minuterie); arret(); liberer(); cv.removeEventListener("pointerdown", surClic); cv.removeEventListener("keydown", surTouche); };
  }

  PharmacoArcadeNiveaux.bowling = {
    stats: [{ cle: "flacons", nom: "Flacons renversés" }, { cle: "strikes", nom: "Strikes" }, { cle: "spares", nom: "Spares" }, { cle: "or", nom: "Flacons d'or" }, { cle: "serie", nom: "Strikes d'affilée", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    jouer,
    _coeur: coeur,
  };
})();
