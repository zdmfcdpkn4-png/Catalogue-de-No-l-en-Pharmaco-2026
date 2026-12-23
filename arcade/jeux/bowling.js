/* Bowling des flacons, version salle d'arcade : des niveaux, des pistes et des lots différents. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Cœur du jeu (plans des niveaux, physique, points) séparé du dessin : l'étalon outils/arcade/bowling-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  const W = 360, H = 600, HAUT = 34, GAUCHE = 46, DROITE = 314, DEPART = 556, TETE = 214, RB = 15, RQ = 11, RS = 7, VB = 540, SY = 372;
  // Chocs : elan = vitesse d'un flacon touché par la boule, frein = frottement des flacons couchés, relais = part de vitesse transmise
  // d'un flacon à l'autre, couche = portée de plus d'un flacon couché, courbe = force de l'effet.
  const BASE = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, couche: 4, courbe: 200 };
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
  // Les dix niveaux dessinés. piste : bois, pente (pente = dérive en px/s²), froid. seringue = cadence de la seringue de garde (0 : aucune).
  // part = part des points de base à marquer pour réussir. Au-delà du dixième, plan() fait tourner les lieux en durcissant doucement.
  const P1 = [{ x: 118, y: 392, r: 13 }, { x: 242, y: 340, r: 13 }], P2 = [{ x: 110, y: 410, r: 13 }, { x: 206, y: 322, r: 13 }, { x: 250, y: 410, r: 13 }];
  const DESSINES = [
    { titre: "La paillasse", piste: "bois", series: ["six", "six", "six", "six"], part: .4 },
    { titre: "Le lot complet", nouveau: "Dix flacons : tout renverser d'un coup paie moitié plus", piste: "bois", series: ["dix", "six", "dix", "dix"], part: .5 },
    { titre: "La seringue de garde", nouveau: "Une seringue balaie la piste : lancez quand c'est libre", piste: "bois", seringue: 2, series: ["dix", "losange", "six", "dix"], part: .5 },
    { titre: "Le couloir en pente", nouveau: "La piste penche : la boule dérive vers le bas", piste: "pente", pente: 110, series: ["six", "dix", "fleche", "dix"], part: .5 },
    { titre: "Les flacons lestés", nouveau: "Flacons lestés : seule la boule les renverse, 20 points", piste: "bois", seringue: 2.2, lest: 1, series: ["losange", "six", "mur", "dix"], part: .42 },
    { titre: "La chambre froide", nouveau: "Sol givré : les flacons glissent loin, l'effet mord moins", piste: "froid", series: ["dix", "ligne", "duo", "dix"], part: .55 },
    { titre: "Le flacon d'or", nouveau: "Flacon d'or : renversé, il double les points de la série", piste: "bois", seringue: 2.5, or: 1, series: ["dix", "couloir", "losange", "dix"], part: .5 },
    { titre: "Les portoirs", nouveau: "Des portoirs barrent la piste : la boule y rebondit", piste: "bois", portoirs: P1, series: ["duo", "mur", "fleche", "dix"], part: .5 },
    { titre: "La garde de nuit", nouveau: "Pente inversée, seringue pressée, flacons lestés", piste: "pente", pente: -130, seringue: 3, lest: 1, nuit: 1, series: ["dix", "losange", "mur", "dix"], part: .45 },
    { titre: "Le grand inventaire", nouveau: "Tout l'atelier à la fois, sur sol givré", piste: "froid", seringue: 2.6, portoirs: P2, lest: 1, or: 1, series: ["dix", "duo", "couloir", "mur", "dix"], part: .45 },
  ];
  const TOURNEES = [
    { titre: "la pente", piste: "pente", pente: 140, seringue: 2.8, or: 1, series: ["dix", "fleche", "mur", "dix"] },
    { titre: "le froid", piste: "froid", seringue: 2.8, lest: 1, portoirs: P1, series: ["dix", "ligne", "losange", "dix"] },
    { titre: "les portoirs", piste: "bois", seringue: 3, portoirs: P2, or: 1, lest: 1, series: ["duo", "couloir", "mur", "dix"] },
    { titre: "la nuit", piste: "pente", pente: -140, seringue: 3, lest: 1, or: 1, nuit: 1, series: ["dix", "losange", "duo", "dix"] },
  ];
  const arr10 = v => Math.round(v / 10) * 10;
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p, k = 0;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      k = n - DESSINES.length + 1;                                             // tournées sans fin : même atelier, un peu plus dur à chaque tour
      const t = TOURNEES[(k - 1) % TOURNEES.length], tour = 2 + Math.floor((k - 1) / TOURNEES.length);
      p = Object.assign({}, t, { titre: "Tournée " + tour + " : " + t.titre, part: Math.min(.74, .5 + .02 * k) });
      p.seringue = Math.min(4.4, p.seringue + .1 * k); if (p.pente) p.pente *= Math.min(1.4, 1 + .03 * k);
    }
    p.n = n; p.vif = Math.min(1.45, 1 + .025 * Math.max(0, n - 4));                      // les curseurs de visée pressent le pas après le cinquième niveau
    p.sl = 36 + Math.min(8, n);                                                // demi-longueur de la seringue
    p.regl = Object.assign({}, BASE, p.piste === "froid" ? { frein: 1.5, courbe: 90, relais: 0.9 } : null);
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
      p, ts: t0 || 0, fini: false, chocs: 0,
      boule: { x, y: DEPART, vx: Math.sin(a) * VB, vy: -Math.cos(a) * VB, rigole: false, sortie: false, bloquee: false, tour: 0, effet: effet || 0 },
      quilles: flacons.map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0, la: !q.tombe, tombee: false, rot: 0, lest: q.lest, or: q.or })),
    };
  }
  function pasLancer(s, dt) {
    const b = s.boule, p = s.p, g = p.regl;
    s.ts += dt * (p.seringue || 0);
    if (p.seringue && !b.sortie && !b.bloquee && !b.rigole) {
      const sx = xSeringue(p, s.ts), px = Math.max(sx - p.sl, Math.min(sx + p.sl, b.x));
      if (Math.hypot(b.x - px, b.y - SY) < RB + RS) { b.bloquee = true; b.vy = Math.abs(b.vy) * 0.45; b.vx *= 0.45; s.chocs++; }
    }
    if (!b.sortie) {
      if (!b.rigole && !b.bloquee) {
        if (b.effet) b.vx += b.effet * g.courbe * 2 * Math.max(0, Math.min(1, (DEPART - b.y) / (DEPART - TETE - 18))) * dt;
        if (p.pente) b.vx += p.pente * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.tour += dt * (9 + 5 * b.effet);
      if (!b.rigole) for (const o of p.portoirs || []) {                      // les portoirs : la boule y rebondit
        const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy);
        if (d < RB + o.r) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; s.chocs++; } b.x = o.x + nx * (RB + o.r); b.y = o.y + ny * (RB + o.r); }
      }
      if (!b.rigole && (b.x < GAUCHE + RB - 4 || b.x > DROITE - RB + 4)) { b.rigole = true; b.x = b.x < 180 ? GAUCHE - 8 : DROITE + 8; b.vx = 0; if (b.vy > -200) b.vy = -200; }
      if (b.y < -30 || b.y > H + 30) b.sortie = true;
      if (!b.rigole) for (const q of s.quilles) {
        if (!q.la || q.tombee) continue;
        const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy);
        if (d < RB + RQ) {
          const nx = dx / d, ny = dy / d, m = q.lest ? 0.4 : 1;                // un flacon lesté part moins vite et freine davantage la boule
          q.tombee = true; q.vx = (nx * g.elan + b.vx * 0.22) * m; q.vy = (ny * g.elan + b.vy * 0.22) * m;
          const k = (b.vx * nx + b.vy * ny) * (q.lest ? 0.55 : 0.3); b.vx -= k * nx; b.vy -= k * ny;
        }
      }
    }
    let bouge = false;
    for (const q of s.quilles) {
      if (!q.la || !q.tombee) continue;
      const v = Math.hypot(q.vx, q.vy);
      if (v < 14) { q.vx = q.vy = 0; continue; }
      bouge = true;
      if (p.pente) q.vx += p.pente * 0.5 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * v / 22;
      const f = Math.max(0, 1 - g.frein * dt); q.vx *= f; q.vy *= f;
      if (q.x < GAUCHE + 4 || q.x > DROITE - 4) { q.vx *= -0.3; q.x = Math.max(GAUCHE + 4, Math.min(DROITE - 4, q.x)); }  // les bords renvoient mollement
      if (v > g.seuil) for (const o of s.quilles) {
        if (!o.la || o.tombee) continue;
        const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy);
        if (d >= RQ * 2 + g.couche) continue;
        const nx = dx / d, ny = dy / d, vn = q.vx * nx + q.vy * ny;
        if (vn <= g.seuil * 0.5) continue;
        if (o.lest) { q.vx -= 1.5 * vn * nx; q.vy -= 1.5 * vn * ny; continue; }  // un flacon lesté ne bronche pas : l'autre rebondit dessus
        o.tombee = true; o.vx = nx * vn * g.relais; o.vy = ny * vn * g.relais;
        q.vx -= nx * vn * g.relais; q.vy -= ny * vn * g.relais;
      }
    }
    s.fini = b.sortie && !bouge;
  }
  // Le début de la trajectoire, sans flacon ni obstacle mobile : la ligne de visée, courbe et pente comprises.
  function traceLancer(p, x, angle, effet, duree) {
    const q = Object.assign({}, p, { seringue: 0, portoirs: [] }), s = creerLancer(q, [], x, angle, effet, 0), pts = [[x, DEPART - 20]];
    for (let i = 0; i < duree * 120 && !s.boule.rigole; i++) { pasLancer(s, 1 / 120); if (i % 6 === 5 && s.boule.y < DEPART - 20) pts.push([s.boule.x, s.boule.y]); }
    return pts;
  }
  const coeur = { W, H, GAUCHE, DROITE, DEPART, TETE, SY, RB, plan, lot, pointsSerie, scoreNiveau, xSeringue, creerLancer, pasLancer, traceLancer, DESSINES, LOTS };
  if (typeof module !== "undefined" && module.exports) module.exports = coeur;
  if (typeof PharmacoSocle === "undefined" || typeof document === "undefined") return;

  /* ================= Dessin et commandes ================= */
  const { N, C, Y, O, P, V, G, B, monter, boucle, texte, trait, vib } = PharmacoSocle;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const COUL = [O, Y, P, V, Y, O, V, P, O, Y, P, V];
  const DECOR = {
    bois: { fond: ["#D2B47A", "#EFD79E", "#FBEBC2"], latte: "rgba(120,78,20,.16)", salle: ["#1B0550", "#3B1C8E"], bord: ["#A79BC8", "#E4DFF0"] },
    pente: { fond: ["#C9A66E", "#E6CB93", "#F4E2B4"], latte: "rgba(120,78,20,.2)", salle: ["#2A0B4E", "#5A2A86"], bord: ["#B8A6C8", "#EADFEF"] },
    froid: { fond: ["#A9CBE4", "#D3E8F6", "#F2FAFF"], latte: "rgba(40,90,140,.16)", salle: ["#06254A", "#1C5D8E"], bord: ["#9DBAD3", "#E3F0FA"] },
  };

  function jouer(el, opt) {
    const n = opt.niveau || 0, p = plan(n), mem = opt.memoire || {}, { cv, ctx, liberer } = monter(el, H);
    cv.setAttribute("aria-label", "Bowling des flacons, niveau " + (n + 1) + ", " + p.titre + ". " + p.objectif + ". Touchez la piste ou tapez Espace pour fixer la position, puis l'angle. Flèches gauche et droite ou boutons du bas : effet.");
    const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const D = DECOR[p.piste];
    let phase = opt.fiche ? "fiche" : "position", iS = 0, tir = 1, flacons = p.lots[0].map(q => Object.assign({ tombe: false }, q)), t = 0, reste = p.temps, horsTemps = false;
    let posX = 180, angle = 0, effet = 0, sim = null, horloge = 0, pts = 0, clos = false, ficheT = 0, minuterie = 0;
    let fx = null, fxT = 0, fxMot = "", confettis = [], annonce = "", annonceT = 0, secousse = 0;
    const ages = [], eclats = [], flaques = [], faits = [];                   // faits[i] = { pts, strike, spare } des séries jouées
    const st = { flacons: 0, strikes: 0, spares: 0, or: 0, serie: 0 };
    let filee = mem.filee || 0;                                               // strikes d'affilée, gardés d'un niveau à l'autre

    /* ----- perspective : la piste fuit vers le fond ; le cœur reste à plat ----- */
    const PF = 0.74, PH = HAUT + 18, PD = PF * (H - HAUT) / (1 - PF), PK = (H - PH) / (1 - PF);
    const proj = (x, y) => { const s = PD / Math.max(60, PD + H - y); return { x: 180 + (x - 180) * s, y: H - PK * (1 - s), s }; };
    const quad = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y1), c = proj(x2, y2), d = proj(x1, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
    const ligne = (x1, y1, x2, y2) => { const a = proj(x1, y1), b = proj(x2, y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const pose = (x, y, f) => { const q = proj(x, y); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s); f(); ctx.restore(); };
    const ombre = (x, y, rx, ry) => pose(x, y, () => { ctx.fillStyle = "rgba(38,7,109,.2)"; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.3); ctx.fill(); });
    const degrade = (y0, y1, cs) => { const g = ctx.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; };

    function piste() {
      ctx.fillStyle = degrade(HAUT, H, D.salle); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = degrade(PH, H, D.bord); quad(-400, HAUT, GAUCHE - 16, H + 40); ctx.fill(); quad(DROITE + 16, HAUT, W + 400, H + 40); ctx.fill();
      ctx.fillStyle = degrade(PH, H, ["#12033A", "#2A0B78"]); quad(GAUCHE - 16, HAUT, GAUCHE, H + 40); ctx.fill(); quad(DROITE, HAUT, DROITE + 16, H + 40); ctx.fill();
      ctx.strokeStyle = "rgba(255,251,242,.35)"; ctx.lineWidth = 1.5; ligne(GAUCHE - 16, HAUT, GAUCHE - 16, H + 40); ligne(DROITE + 16, HAUT, DROITE + 16, H + 40);
      ctx.fillStyle = degrade(PH, H, D.fond); quad(GAUCHE, HAUT, DROITE, H + 40); ctx.fill();
      ctx.strokeStyle = D.latte; ctx.lineWidth = 1;
      for (let k = 1; k < 12; k++) { const x = GAUCHE + k * (DROITE - GAUCHE) / 12; ligne(x, HAUT, x, H + 40); }
      ctx.fillStyle = "rgba(255,251,242,.3)"; quad(GAUCHE, HAUT, DROITE, TETE + 28); ctx.fill();
      ctx.strokeStyle = D.latte; ctx.lineWidth = 1.5; ligne(GAUCHE, TETE + 28, DROITE, TETE + 28);
      if (p.piste === "froid") {                                               // givre : plaques claires et cristaux
        ctx.fillStyle = "rgba(255,255,255,.4)";
        for (let k = 0; k < 7; k++) pose(70 + (k * 83) % 230, 250 + (k * 127) % 290, () => { ctx.beginPath(); ctx.ellipse(0, 0, 26, 7, 0.2 * k, 0, 6.3); ctx.fill(); });
        ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.2;
        for (let k = 0; k < 6; k++) pose(64 + (k * 97) % 240, 240 + (k * 71) % 300, () => { for (let a = 0; a < 3; a++) { ctx.beginPath(); ctx.moveTo(Math.cos(a * 1.05) * 6, Math.sin(a * 1.05) * 6); ctx.lineTo(-Math.cos(a * 1.05) * 6, -Math.sin(a * 1.05) * 6); ctx.stroke(); } });
      } else {
        ctx.fillStyle = "rgba(236,119,57,.6)";                                 // flèches de visée
        for (let k = -2; k <= 2; k++) { const x = 180 + k * 46, y = 440 + Math.abs(k) * 15, a = proj(x, y - 16), b = proj(x - 6, y + 6), c = proj(x + 6, y + 6); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.fill(); }
      }
      if (p.pente) {                                                           // chevrons : ils montrent de quel côté la piste descend
        const sens = p.pente > 0 ? 1 : -1, gl = calme ? 0 : (t * 26) % 40;
        ctx.strokeStyle = "rgba(38,7,109,.28)"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (let y = 250; y < 540; y += 58) for (let x = 78 + gl * (sens > 0 ? 1 : 0) + (sens < 0 ? 40 - gl : 0); x < 290; x += 40) { const a = proj(x - 6 * sens, y - 7), b = proj(x + 2 * sens, y), c = proj(x - 6 * sens, y + 7); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
      }
      const g = ctx.createLinearGradient(0, PH, 0, H); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255," + (p.piste === "froid" ? .45 : .3) + ")"); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; quad(150, HAUT, 206, H + 40); ctx.fill();
      ctx.fillStyle = degrade(PH, PH + 170, ["rgba(27,5,80,.45)", "rgba(27,5,80,0)"]); ctx.fillRect(0, PH, W, 170);
      ctx.fillStyle = "#0E022E"; ctx.fillRect(0, HAUT, W, PH - HAUT);
      ctx.strokeStyle = O; ctx.lineWidth = 3; ligne(GAUCHE, DEPART - 26, DROITE, DEPART - 26);
    }
    // Un flacon : ordinaire, lesté (plus trapu, bague de plomb) ou d'or.
    function flacon(q, coul, brise, rot) {
      ctx.rotate(rot || 0); trait(ctx, q.lest ? 2.8 : 2.2);
      const corps = q.or ? "#FFF3B0" : q.lest ? "#D9D4E6" : C, jus = q.or ? "#E8B923" : q.lest ? "#5B4A9A" : coul;
      if (brise) {
        ctx.fillStyle = corps; ctx.beginPath(); ctx.moveTo(-8, 11); ctx.lineTo(-8, -3); ctx.lineTo(-4.5, 1); ctx.lineTo(-1.5, -5); ctx.lineTo(1.5, 0); ctx.lineTo(5, -6); ctx.lineTo(8, -1); ctx.lineTo(8, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = jus; ctx.beginPath(); ctx.roundRect(-8, 4, 16, 7, [0, 0, 3, 3]); ctx.fill(); ctx.stroke(); return;
      }
      const l = q.lest ? 10 : 8;
      ctx.fillStyle = corps; ctx.beginPath(); ctx.roundRect(-l, -9, 2 * l, 20, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = jus; ctx.beginPath(); ctx.roundRect(-l, q.lest ? -3 : 0, 2 * l, q.lest ? 14 : 11, [0, 0, 4, 4]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = q.or ? "#B8860B" : N; ctx.beginPath(); ctx.roundRect(-6, -14, 12, 6, 2); ctx.fill();
      if (q.lest) { ctx.fillStyle = C; ctx.fillRect(-l + 2, 3, 2 * l - 4, 3); }
      if (q.or) { const e = calme ? 1 : 0.6 + 0.4 * Math.sin(t * 2.2 + q.x); ctx.strokeStyle = "rgba(255,255,255," + e + ")"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(-12, -10); ctx.moveTo(-15, -13); ctx.lineTo(-9, -13); ctx.moveTo(11, -4); ctx.lineTo(11, 0); ctx.moveTo(9, -2); ctx.lineTo(13, -2); ctx.stroke(); }
    }
    function briser(q, i) {
      flaques.push({ x: q.x, y: q.y + 8, r: 5 + Math.random() * 3, c: q.or ? "#E8B923" : q.lest ? "#5B4A9A" : COUL[i % COUL.length] });
      vib(q.or ? "bravo" : "coup");
      if (calme) return;
      secousse = 0.2;
      const cap = Math.atan2(q.vy, q.vx), c0 = flaques[flaques.length - 1].c;
      for (let k = 0; k < 9; k++) { const a = cap + (Math.random() - 0.5) * 3.4, v = 70 + Math.random() * 190; eclats.push({ x: q.x, y: q.y, vx: q.vx * 0.4 + Math.cos(a) * v, vy: q.vy * 0.4 + Math.sin(a) * v, t: 0, vie: 0.45 + Math.random() * 0.45, c: k % 3 === 0 ? c0 : k % 3 === 1 ? "rgba(255,251,242,.95)" : "rgba(143,199,232,.9)", l: 2 + Math.random() * 3.5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 20, goutte: k % 3 === 0 }); }
    }
    function lancerFx(genre, mot) {
      fx = genre; fxT = 0; fxMot = mot; confettis = [];
      if (calme || genre === "zero") return;
      const nb = genre === "strike" ? 54 : 24, cols = genre === "strike" ? [Y, O, P, V, C, B] : [Y, C, V];
      for (let i = 0; i < nb; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * (genre === "strike" ? 260 : 170); confettis.push({ x: 180 + (Math.random() - 0.5) * 90, y: 170, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, l: 4 + Math.random() * 5, c: cols[i % cols.length] }); }
    }
    function dessinerFx() {
      if (!fx) return;
      const DU = 1.5, k = fxT / DU, saut = calme ? 1 : 1 + 0.7 * Math.max(0, 1 - fxT / 0.16), fondu = Math.max(0, Math.min(1, (DU - fxT) / 0.3));
      for (const c of confettis) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.l / 2, -c.l / 3, c.l, c.l * 0.66); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = fondu; ctx.translate(180, 300);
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
      texte(ctx, "Tout renverser d'un coup : moitié plus de points.", 180, 408, 13, C);
      texte(ctx, "Le niveau est réussi quand la jauge passe le trait.", 180, 430, 13, C);
      if (ficheT > 0.8) { const a = calme ? 1 : 0.65 + 0.35 * Math.sin(t * 4); ctx.globalAlpha = a; ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(70, 478, 220, 44, 22); ctx.fill(); texte(ctx, "Touchez pour jouer", 180, 501, 16, N); ctx.globalAlpha = 1; }
    }
    function dessiner() {
      const tremble = secousse > 0 && !calme;
      if (tremble) { ctx.save(); ctx.translate((Math.random() - 0.5) * 5 * secousse / 0.2, (Math.random() - 0.5) * 4 * secousse / 0.2); }
      piste();
      for (const f of flaques) pose(f.x, f.y, () => { ctx.globalAlpha = 0.55; ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, f.r * 1.6, f.r * 0.75, 0, 0, 6.3); ctx.fill(); });
      for (const o of p.portoirs || []) {                                      // les portoirs : un socle rond garni de tubes
        ombre(o.x + 4, o.y + 9, o.r + 3, 6);
        pose(o.x, o.y, () => { trait(ctx, 2.4); ctx.fillStyle = "#6E5BB5"; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, 6.3); ctx.fill(); ctx.stroke(); for (let a = 0; a < 3; a++) { const x = Math.cos(a * 2.1 + 0.5) * 5, y = Math.sin(a * 2.1 + 0.5) * 5; ctx.fillStyle = [B, P, Y][a]; ctx.beginPath(); ctx.roundRect(x - 2.5, y - 9, 5, 12, 2); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke(); } });
      }
      const Q = sim ? sim.quilles : flacons.map(q => ({ x: q.x, y: q.y, la: !q.tombe, tombee: false, rot: 0, lest: q.lest, or: q.or }));
      Q.map((q, i) => [q, i]).filter(e => e[0].la).sort((a, b) => a[0].y - b[0].y).forEach(([q, i]) => {
        ombre(q.x + 3, q.y + 10, q.lest ? 13 : 11, 4.5);
        if (!q.tombee) { pose(q.x, q.y + 11, () => { ctx.scale(1, -0.7); ctx.globalAlpha = 0.16; ctx.translate(0, -11); flacon(q, COUL[i % COUL.length]); }); pose(q.x, q.y, () => flacon(q, COUL[i % COUL.length])); }
        else pose(q.x, q.y, () => { const a = ages[i] || 0, h = calme ? 1 : 1 + 0.45 * Math.sin(Math.PI * Math.min(1, a / 0.38)); ctx.scale(h, h); flacon(q, COUL[i % COUL.length], true, q.rot * 1.8); });
      });
      for (const e of eclats) pose(e.x, e.y, () => {
        ctx.globalAlpha = Math.max(0, 1 - e.t / e.vie); ctx.rotate(e.rot); ctx.fillStyle = e.c;
        if (e.goutte) { ctx.beginPath(); ctx.arc(0, 0, e.l * 0.6, 0, 6.3); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(-e.l, e.l * 0.5); ctx.lineTo(0, -e.l); ctx.lineTo(e.l, e.l * 0.6); ctx.closePath(); ctx.fill(); }
      });
      if (p.seringue) {
        const ts = sim ? sim.ts : horloge, L = p.sl, sx = xSeringue(p, ts);
        ombre(sx + 3, SY + 11, L, 4);
        pose(sx, SY, () => {
          ctx.scale(Math.cos(ts) < 0 ? -1 : 1, 1); trait(ctx, 2.4);
          ctx.beginPath(); ctx.moveTo(L - 16, 0); ctx.lineTo(L, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-L + 2, 0); ctx.lineTo(-L + 14, 0); ctx.moveTo(-L + 2, -RS); ctx.lineTo(-L + 2, RS); ctx.stroke();
          ctx.fillStyle = C; ctx.beginPath(); ctx.roundRect(-L + 12, -RS, 2 * L - 28, 2 * RS, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = B; ctx.beginPath(); ctx.roundRect(-L + 30, -RS, 2 * L - 46, 2 * RS, [0, 3, 3, 0]); ctx.fill(); ctx.stroke();
          ctx.fillStyle = N; ctx.fillRect(-L + 9, -RS - 3, 4, 2 * RS + 6);
        });
      }
      const b = sim ? sim.boule : { x: posX, y: DEPART, tour: 0 };
      if (!sim || !b.sortie) {
        ombre(b.x + 4, b.y + 9, RB, RB * 0.45);
        pose(b.x, b.y, () => {
          ctx.save(); ctx.rotate(b.tour || 0);
          trait(ctx, 3); ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, 0, RB, 0, 6.3); ctx.fill(); ctx.stroke();
          if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, -RB + 1.5, -RB + 1.5, 2 * RB - 3, 2 * RB - 3);
          else { ctx.beginPath(); ctx.moveTo(-RB + 4, 0); ctx.lineTo(RB - 4, 0); ctx.stroke(); }
          ctx.restore();
          const g = ctx.createRadialGradient(-5, -6, 1, 0, 0, RB); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(38,7,109,.28)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, RB - 1.5, 0, 6.3); ctx.fill();
        });
      }
      if (p.nuit) {                                                            // la nuit : la salle s'assombrit hors du faisceau de la boule
        const c = proj(b.x, Math.min(b.y, DEPART) - 150), g = ctx.createRadialGradient(c.x, c.y, 60, c.x, c.y, 330); g.addColorStop(0, "rgba(6,2,30,0)"); g.addColorStop(1, "rgba(6,2,30,.62)");
        ctx.fillStyle = g; ctx.fillRect(0, HAUT, W, H - HAUT);
      }
      if (phase === "position" || phase === "angle") {
        ctx.strokeStyle = O; ctx.lineWidth = 4; ctx.setLineDash([9, 8]);
        ctx.beginPath(); traceLancer(p, posX, phase === "angle" ? angle : 0, effet, effet || p.pente ? 0.6 : 0.3).forEach((q, i) => { const v = proj(q[0], q[1]); if (i) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y); }); ctx.stroke(); ctx.setLineDash([]);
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
      if (tremble) ctx.restore();
      bandeau();
      if (phase === "fiche") fiche(); else dessinerFx();
      if (annonceT > 0) { ctx.fillStyle = "rgba(38,7,109,.86)"; ctx.beginPath(); ctx.roundRect(70, 272, 220, 56, 16); ctx.fill(); texte(ctx, annonce, 180, 301, 22, Y); }
    }

    /* ----- commandes ----- */
    function agir() {
      if (clos) return;
      if (phase === "fiche") { if (ficheT > 0.8) { phase = "position"; t = 0; } }
      else if (phase === "position") { phase = "angle"; t = 0; vib("tic"); }
      else if (phase === "angle") { sim = creerLancer(p, flacons, posX, angle, effet, horloge); ages.length = 0; phase = "roule"; vib("tic"); }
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
      iS++; tir = 1; flacons = p.lots[iS].map(q => Object.assign({ tombe: false }, q)); flaques.length = 0; phase = "position"; t = 0;
    }
    const arret = boucle(dt => {
      t += dt; annonceT -= dt; secousse -= dt;
      for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 1 - 2.5 * dt; e.vy *= 1 - 2.5 * dt; e.rot += e.vr * dt; }
      for (let k = eclats.length - 1; k >= 0; k--) if (eclats[k].t > eclats[k].vie) eclats.splice(k, 1);
      if (fx) { fxT += dt; if (fxT > 1.5) { fx = null; confettis = []; } for (const c of confettis) { c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; } }
      if (phase === "fiche") ficheT += dt;
      else if (phase !== "fin" && !horsTemps) { reste -= dt; if (reste <= 0) { reste = 0; horsTemps = true; annonce = "Temps écoulé"; annonceT = 1.2; if (phase !== "roule") suite(); } }
      if (phase === "position" || phase === "angle") {
        horloge += dt * (p.seringue || 0);
        if (phase === "position") posX = 180 + Math.sin(t * 2.5 * p.vif) * 100; else angle = Math.sin(t * 3.6 * p.vif) * 12;
      } else if (phase === "roule") {
        for (let i = 0; i < 4; i++) pasLancer(sim, dt / 4);
        sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { if (ages[i] == null) { ages[i] = 0; briser(q, i); } else ages[i] += dt; } });
        if (sim.fini) {
          let nb = 0;
          sim.quilles.forEach((q, i) => { if (q.la && q.tombee) { flacons[i].tombe = true; nb++; flaques.push({ x: q.x, y: q.y + 6, r: 7, c: q.or ? "#E8B923" : q.lest ? "#5B4A9A" : COUL[i % COUL.length] }); } });
          const b = sim.boule; horloge = sim.ts; st.flacons += nb; sim = null;
          if (nb === 0 && !horsTemps) { lancerFx("zero", b.bloquee ? "Piqué au vif par la seringue" : b.rigole ? "Parti dans la rigole" : "Aucun flacon touché"); vib("rate"); }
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
