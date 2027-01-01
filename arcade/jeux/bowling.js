/* Bowling des flacons, version salle d'arcade : une vraie partie de dix manches par niveau, sur des pistes toutes différentes.
   Contrat : outils/arcade/CONTRAT.md. Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   Règles du jeu de base : dix flacons en triangle, deux lancers, spare et strike à primes, total sur 300 (demande du pharmacien, 24 décembre).
   Les niveaux se distinguent par la longueur de la piste (14 à 60 m) et par les obstacles, propres à chaque lieu, qui changent au fil des manches.
   Cœur du jeu (plans, obstacles, physique, comptage) séparé du dessin : l'étalon outils/arcade/bowling-etalon.js le charge sous Node. */
(() => {
  /* ================= Le cœur ================= */
  // TETE : le premier flacon, toujours au même endroit ; la piste s'allonge vers le joueur (p.depart = TETE + longueur). PAS_M : unités par mètre.
  const W = 360, H = 600, HAUT = 66, GAUCHE = 46, DROITE = 314, TETE = 214, RB = 15, RQ = 11, RC = 7, LQ = 30, COUCHE = Math.PI / 2, FOND = 48, RS = 7, VB = 540, PAS_M = 19, MANCHES = 10;
  // Chocs : elan = vitesse d'un flacon touché par la boule, frein = frottement au sol, relais = part de vitesse transmise d'un flacon à l'autre,
  // seuil = choc qui fait tomber un flacon debout (en dessous, il vacille), courbe = force de l'effet, bande = renvoi des joues.
  // RC, LQ : rayon et longueur d'un flacon couché ; FOND : bord de la fosse.
  const RETARD = .05;                                                          // secondes : au doigt, l'écran montre le curseur un peu en retard ; on fixe là où le joueur l'a vu
  const BASE = { elan: 180, frein: 3.5, relais: 0.85, seuil: 60, courbe: 200, bande: 0.35 };
  const PLACES = (() => { const q = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) q.push({ x: 180 + (i - r / 2) * 37, y: TETE - r * 32, r }); return q; })();
  const pince = (v, a, b) => Math.max(a, Math.min(b, v)), POCHE = 14;   // POCHE : l'écart au flacon de tête qui ouvre le mieux le triangle

  /* Les obstacles. t : horloge de la piste, en secondes ; elle court aussi pendant la visée, on les voit donc bouger avant de lancer.
     porte    { y, per, part, ph, g }     deux vantaux (ou une grille, leve: 1) qui s'ouvrent en rythme : per secondes par cycle, ouverte pendant part du cycle
     chariot  { y, l, e, amp, v, ph }     un engin qui traverse la piste (demi-longueur l, demi-largeur e) et sort de chaque côté
     seringue { y, l, v, ph }             la seringue de garde sur son rail
     plot     { x, y, r }                 la boule y rebondit ; orb: { x, y, R, w, ph } : il tourne autour d'un pivot
     tapis    { y0, y1, v }               tapis roulant : décale la boule de côté, sans changer son angle
     givre    { y0, y1 }                  plaque de givre : l'angle s'y creuse, l'effet n'y mord pas
     pont     { y0, y1, x, l, amp, v }    crevasse à franchir par un pont de demi-largeur l (amp : pont mobile) ; l: 0, pas de pont, il faut voler
     tremplin { x, y, l }                 lance la boule en l'air ; à côté, elle reste au sol
     tunnel   { y0, y1, x, l }            on entre par l'arche ou on revient
     joue     { y0, y1 }                  rigole interrompue : le bord renvoie la boule
     etroit   { y0, y1, e }               la piste se resserre de e de chaque côté
     aimant   { x, y, R, f, per, ph }     attire la boule quand il est allumé */
  const ouvert = (o, t) => { const u = ((t + (o.ph || 0)) / o.per % 1 + 1) % 1, k = .1; return u < o.part ? Math.min(1, u / k, (o.part - u) / k) : 0; };
  const xPorte = (o, t) => ouvert(o, t) * (o.leve ? 1 : o.g || 118);                       // demi-passage des vantaux, ou hauteur de la grille
  const xMobile = (o, t) => 180 + o.amp * Math.sin(t * o.v + (o.ph || 0));
  const xSeringue = (o, t) => 180 + ((DROITE - GAUCHE) / 2 - o.l - RS) * Math.sin(t * o.v + (o.ph || 0));
  const xPont = (o, t) => (o.x || 180) + (o.amp || 0) * Math.sin(t * (o.v || 0) + (o.ph || 0));
  const posPlot = (o, t) => o.orb ? { x: o.orb.x + Math.cos(t * o.orb.w + o.orb.ph) * o.orb.R, y: o.orb.y + Math.sin(t * o.orb.w + o.orb.ph) * o.orb.R } : o;
  const aimante = (o, t) => o.per ? pince(1.6 * Math.sin((t + (o.ph || 0)) * 6.283 / o.per) + .5, 0, 1) : 1;
  // Bords de la piste à la hauteur y : gauche, droite, et s'ils renvoient la boule (joue) au lieu de la perdre.
  function bords(obs, y) {
    let e = 0, joue = false;
    for (const o of obs) { if (o.t === "etroit") e = Math.max(e, o.e * pince(Math.min(y - o.y0 + 60, o.y1 + 60 - y) / 60, 0, 1)); else if (o.t === "joue" && y > o.y0 && y < o.y1) joue = true; }
    return [GAUCHE + e, DROITE - e, joue];
  }
  const plots = (...L) => L.map(([x, y, r]) => ({ t: "plot", x, y, r: r || 13 }));
  const ronde = (x, y, R, w, n, r) => Array.from({ length: n }, (_, i) => ({ t: "plot", r: r || 13, orb: { x, y, R, w, ph: i * 6.2832 / n } }));

  // Les dix niveaux dessinés. lieu : décor, matière et lumière (LIEUX, plus bas). long : longueur en mètres, de la ligne de tir au premier flacon.
  // pente : dérive en px/s². but : points à atteindre sur 300. obs(m, h) : les obstacles de la manche m (0 à 9), h = hâte des mobiles.
  const DESSINES = [
    { titre: "La paillasse", lieu: "paillasse", long: 14, but: 63, obs: () => [] },
    { titre: "La réserve au complet", lieu: "reserve", long: 20, but: 62, nouveau: "20 m, des piles de cartons, puis un transpalette",
      obs: (m, h) => [...plots([88, 420, 16], [272, 420, 16]), ...(m > 3 ? [{ t: "chariot", y: 330, l: 34, e: 13, amp: 205, v: (.9 + .05 * m) * h }] : [])] },
    { titre: "La seringue de garde", lieu: "zac", long: 24, but: 49, nouveau: "24 m, une seringue sur son rail, puis un sas qui bat",
      obs: (m, h) => [{ t: "seringue", y: 372, l: 26, v: 1.4 * (1 + .03 * m) * h }, ...(m > 4 ? [{ t: "porte", y: 520, per: 3.4 / h, part: .7, g: 124 }] : [])] },
    { titre: "Le couloir en pente", lieu: "couloir", long: 34, but: 63, pente: 60, nouveau: "34 m en dévers, des brancards traversent",
      obs: (m, h) => [{ t: "joue", y0: 270, y1: 400 }, { t: "chariot", y: 600, l: 42, e: 14, amp: 215, v: .85 * h }, ...(m > 4 ? [{ t: "chariot", y: 430, l: 42, e: 14, amp: 215, v: 1 * h, ph: 1.6 }] : [])] },
    { titre: "La radiopharmacie", lieu: "radio", long: 26, but: 71, nouveau: "26 m, des pots plombés en chicane, puis un tunnel blindé",
      obs: (m) => [...(m < 3 ? plots([98, 480], [250, 420]) : m < 6 ? plots([250, 490], [110, 430]) : plots([112, 370], [248, 370])), ...(m > 5 ? [{ t: "tunnel", y0: 510, y1: 560, x: 180, l: 84 }] : [])] },
    { titre: "La chambre froide négative", lieu: "froid", long: 40, but: 76, nouveau: "40 m, plaques de givre, un pont sur la crevasse",
      obs: (m, h) => [{ t: "givre", y0: 620, y1: 800 }, { t: "pont", y0: 420, y1: 490, l: m < 4 ? 78 : 68, amp: m < 5 ? 0 : 34, v: 1.1 * h }, ...(m > 7 ? [{ t: "givre", y0: 290, y1: 370 }] : [])] },
    { titre: "Le coffre aux stupéfiants", lieu: "coffre", long: 30, but: 60, nouveau: "30 m resserrés, deux grilles qui se lèvent",
      obs: (m, h) => [{ t: "etroit", y0: 400, y1: 560, e: 28 }, { t: "porte", leve: 1, y: 570, per: 3.4 / h, part: .7 }, ...(m > 2 ? [{ t: "porte", leve: 1, y: 390, per: 3.4 / h, part: .7, ph: m > 6 ? -.7 : -.3 }] : [])] },
    { titre: "Les portoirs tournants", lieu: "labo", long: 36, but: 64, nouveau: "36 m, un manège de portoirs, un agitateur magnétique",
      obs: (m, h) => [...ronde(180, 600, 86, .7 * h * (m % 2 ? -1 : 1), m < 5 ? 2 : 3, 12), { t: "aimant", x: m % 2 ? 330 : 30, y: 400, R: 180, f: 260, per: 3.2 }] },
    { titre: "La garde de nuit", lieu: "nuit", long: 50, but: 76, pente: -42, nouveau: "50 m, un robot, un tunnel, puis une tranchée à sauter",
      obs: (m, h) => [{ t: "chariot", y: 960, l: 26, e: 15, amp: 200, v: .9 * h }, { t: "tunnel", y0: 480, y1: 530, x: 180, l: 82 }, ...(m > 2 ? [{ t: "tremplin", x: 180, y: 800, l: 64 }, { t: "pont", y0: 630, y1: 750, l: 0 }] : []), ...(m > 6 ? [{ t: "chariot", y: 320, l: 26, e: 15, amp: 200, v: 1.1 * h, ph: 2 }] : [])] },
    { titre: "Le grand inventaire", lieu: "cryo", long: 60, but: 72, nouveau: "60 m : tapis roulants, porte cryogénique, pont, givre",
      obs: (m, h) => [{ t: "tapis", y0: 1060, y1: 1180, v: (m % 2 ? -1 : 1) * 90 }, { t: "porte", y: 940, per: 3 / h, part: .62, g: 118 }, { t: "pont", y0: 700, y1: 780, l: 72, amp: m > 4 ? 30 : 0, v: h }, { t: "givre", y0: 420, y1: 580 }, ...(m > 6 ? plots([92, 360], [268, 360]) : [])] },
  ];
  const TOURNEES = [
    { titre: "le toit au couchant", lieu: "toit", long: 44, pente: 40, nouveau: "44 m, un saut d'un toit à l'autre, des tourelles",
      obs: (m, h) => [{ t: "tremplin", x: 180, y: 730, l: 64 }, { t: "pont", y0: 540, y1: 680, l: 0 }, ...(m < 4 ? plots([96, 400], [264, 400]) : ronde(180, 400, 80, .7 * h, 2)), ...(m > 6 ? [{ t: "chariot", y: 880, l: 30, e: 14, amp: 205, v: h }] : [])] },
    { titre: "le grand froid", lieu: "froid", long: 54, nouveau: "54 m, deux crevasses, la seconde se saute",
      obs: (m, h) => [{ t: "givre", y0: 900, y1: 1080 }, { t: "pont", y0: 740, y1: 810, l: 66, amp: 30, v: h }, { t: "tremplin", x: 180, y: 600, l: 60 }, { t: "pont", y0: 420, y1: 550, l: 0 }, ...(m > 4 ? [{ t: "givre", y0: 280, y1: 380 }] : [])] },
    { titre: "les portoirs", lieu: "labo", long: 40, nouveau: "40 m, deux manèges de portoirs, un agitateur",
      obs: (m, h) => [...ronde(180, 780, 86, .7 * h, 2, 12), ...ronde(180, 500, 86, -.7 * h, 2, 12), { t: "aimant", x: m < 5 ? 30 : 330, y: 380, R: 180, f: 360, per: 3 }] },
    { titre: "la nuit", lieu: "nuit", long: 58, pente: -36, nouveau: "58 m, deux tunnels, un, deux, puis trois robots",
      obs: (m, h) => [{ t: "chariot", y: 1120, l: 26, e: 15, amp: 200, v: .9 * h }, { t: "tunnel", y0: 900, y1: 950, x: 180, l: 80 }, { t: "tunnel", y0: 520, y1: 570, x: 180, l: 80 }, ...(m > 2 ? [{ t: "chariot", y: 780, l: 26, e: 15, amp: 200, v: .9 * h, ph: 2 }] : []), ...(m > 6 ? [{ t: "chariot", y: 330, l: 26, e: 15, amp: 200, v: .9 * h, ph: 4 }] : [])] },
  ];
  function plan(n) {
    n = Math.max(0, Math.floor(n) || 0);
    let p, k = 0;
    if (n < DESSINES.length) p = Object.assign({}, DESSINES[n]);
    else {
      k = n - DESSINES.length + 1;                                             // tournées sans fin : même atelier, un peu plus dur à chaque tour
      const t = TOURNEES[(k - 1) % TOURNEES.length], tour = 2 + Math.floor((k - 1) / TOURNEES.length);
      p = Object.assign({}, t, { titre: "Tournée " + tour + " : " + t.titre, but: Math.min(280, 160 + 10 * k) }); if (k > TOURNEES.length) delete p.nouveau;
    }
    p.n = n; p.hate = Math.min(1.6, 1 + .03 * k);                              // les obstacles mobiles pressent le pas, tour après tour
    p.vif = [.66, .72, .78, .86, .94][n] || Math.min(1.4, 1 + .02 * (n - 5));      // et les curseurs de visée, posés au début, vifs ensuite
    const L = p.long * PAS_M; p.depart = TETE + L;
    p.allure = 1 + pince((L - 342) / 1000, 0, .8);                             // sur une piste longue, la boule part plus vite et arrive aux flacons à la vitesse du jeu de base
    p.ampX = 114; p.ampA = Math.min(18, Math.atan(92 / L) * 180 / Math.PI);    // la visée balaie toujours à peu près la largeur du lot, quelle que soit la longueur
    p.regl = Object.assign({}, BASE, p.lieu === "froid" || p.lieu === "cryo" ? { frein: 2.2 } : null);
    p.manches = Array.from({ length: MANCHES }, (_, m) => p.obs(m, p.hate));
    p.temps = 180 + 5 * Math.round(Math.max(0, p.long - 20) / 5);              // secondes de visée seulement : le chrono s'arrête quand la boule roule
    p.objectif = "Total de " + p.but + " sur 300 en dix manches";
    return p;
  }

  /* ----- Le comptage du bowling, repris du jeu de base ----- */
  // feuille[manche] = flacons renversés à chaque lancer (deux, un seul après un strike, jusqu'à trois dans la dixième).
  function cumul(feuille) {
    const tirs = [], debut = []; feuille.forEach((f, i) => { debut[i] = tirs.length; (f || []).forEach(n => tirs.push(n)); });
    const cases = []; let c = 0;
    for (let i = 0; i < MANCHES && feuille[i] && feuille[i].length; i++) {
      const f = feuille[i], d = debut[i]; let pts, attente = false;
      if (i === MANCHES - 1) { pts = f.reduce((a, b) => a + b, 0); attente = !(f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)); }
      else if (f[0] === 10) { pts = 10 + (tirs[d + 1] || 0) + (tirs[d + 2] || 0); attente = tirs[d + 2] == null; }
      else if (f.length === 2 && f[0] + f[1] === 10) { pts = 10 + (tirs[d + 2] || 0); attente = tirs[d + 2] == null; }
      else { pts = f[0] + (f[1] || 0); attente = f.length < 2; }
      c += pts; cases.push({ cumul: c, attente });
    }
    return cases;
  }
  const total = feuille => { const c = cumul(feuille); return c.length ? c[c.length - 1].cumul : 0; };
  function marques(f, derniere) {
    const m = v => v === 10 ? "X" : v || "–";
    if (!f || !f.length) return [];
    if (!derniere) return f[0] === 10 ? ["X"] : [m(f[0])].concat(f.length > 1 ? [f[0] + f[1] === 10 ? "/" : m(f[1])] : []);
    const out = [m(f[0])];
    if (f.length > 1) out.push(f[0] < 10 && f[0] + f[1] === 10 ? "/" : m(f[1]));
    if (f.length > 2) out.push(f[0] === 10 && f[1] < 10 && f[1] + f[2] === 10 ? "/" : m(f[2]));
    return out;
  }
  // La manche est-elle finie, et le lot suivant doit-il être neuf ? (dixième : un lancer de plus après un spare, deux après un strike)
  const mancheFinie = (f, i) => i < MANCHES - 1 ? f[0] === 10 || f.length === 2 : f.length === 3 || (f.length === 2 && f[0] + f[1] < 10);
  const lotNeuf = f => !f.length || f[f.length - 1] === 10 && (f.length < 2 || f[0] === 10) || (f.length === 2 && f[0] + f[1] === 10);
  // Score du niveau sur l'échelle commune, sans palier : 0, l'objectif (1 000 x coefficient), l'argent (1 500), l'or (2 000), le platine (2 450), puis 300 (3 000).
  // Repères par niveau, d'après l'étalon : l'argent est à portée d'un joueur moyen, l'or récompense sa meilleure partie, le platine demande d'enchaîner les strikes.
  const ARGENT = [118, 104, 100, 102, 104, 110, 124, 130, 148, 165], OR = [160, 142, 138, 142, 140, 148, 146, 156, 168, 180], PLATINE = [235, 200, 200, 206, 198, 214, 198, 214, 218, 224];
  // Au premier niveau, la pente reste douce jusqu'à 105 sur 300 : taper au hasard passe parfois l'objectif, mais n'y gagne presque rien de plus. Quand l'objectif monte (tournées), les repères se resserrent dessous 300.
  function courbe(p, pts) {
    const b0 = p.but, i0 = Math.min(p.n, 9), R = 300 - b0, ar = Math.min(Math.max(b0 + 10, ARGENT[i0]), b0 + R * .3), or = Math.min(Math.max(ar + 12, OR[i0]), b0 + R * .6), pl = Math.min(Math.max(or + 12, PLATINE[i0]), b0 + R * .85), P = [[0, 0], [b0, 1000], ...(p.n ? [] : [[105, 1200]]), [ar, 1500], [or, 2000], [pl, 2450], [300, 3000]];
    let i = 1; while (i < P.length - 1 && pts > P[i][0]) i++; const [a, u] = P[i - 1], [b, v] = P[i]; return u + (v - u) * pince((pts - a) / (b - a), 0, 1);
  }
  // La visée d'un lancer, de 0 à 1 : au premier choc, l'écart de la boule à la poche (triangle entier) ou au cœur du flacon touché (second lancer).
  const viser = (plein, dx) => pince(1 - (plein ? Math.abs(Math.abs(dx) - POCHE) / 40 : Math.abs(dx) / (RB + RQ)), 0, 1);
  // Le score après un lancer : avant, celui d'avant ; nb, les flacons tombés ; vise, la somme des visées de la partie, chaque flacon renversé comptant pour celle de son lancer.
  // Le total sur 300 fait le score ; la visée y ajoute jusqu'à deux flacons et demi (un seul avant l'objectif), sans quoi deux parties de même total se confondraient. À l'unité près, et l'écart est le « + » affiché.
  function scorer(p, avant, pts, nb, vise) {
    const c = 1 + p.n / 2; if (!nb) return avant;
    return Math.min(pts < p.but ? 1000 * c - 1 : 3000 * c, Math.max(avant + 1, pts < p.but ? 0 : 1000 * c, Math.round(c * courbe(p, pts + (vise || 0) / (pts < p.but ? 125 : 50)))));
  }

  /* ----- Un lancer ----- */
  // debout[i] : le flacon i est encore là ; t0 : horloge de la piste au départ de la boule.
  function creerLancer(p, m, debout, x, angle, effet, t0) {
    const a = angle * Math.PI / 180;
    return {
      p, obs: p.manches[m], ts: t0 || 0, t: 0, fini: false, ev: [],            // ev : ce qui vient d'arriver, lu par le dessin
      // h, vh : hauteur de la boule au-dessus de la piste (tremplin) ; retour : renvoyée au joueur ; chute : tombée ; cause : ce qui l'a arrêtée
      boule: { x, y: p.depart, vx: Math.sin(a) * VB, vy: -Math.cos(a) * VB, h: 0, vh: 0, rigole: false, sortie: false, retour: false, chute: 0, cause: "", aide: false, lent: 0, tour: 0, effet: effet || 0 },
      // th : inclinaison du flacon (0 debout, PI/2 couché), om : vitesse de bascule, cap : direction de la chute, w : pirouette, roule : tour sur lui-même, vac : vacillement
      quilles: PLACES.map((q, i) => ({ x: q.x, y: q.y, vx: 0, vy: 0, la: debout[i], tombee: false, th: 0, om: 0, cap: 0, w: 0, roule: 0, vac: 0, age: 0, fosse: false })),
    };
  }
  // Un flacon perd l'équilibre : il part à la vitesse (vx, vy), tombe dans ce sens et pirouette selon le frottement du choc.
  function basculer(s, i, vx, vy, pir, fort) {
    const q = s.quilles[i], v = Math.hypot(vx, vy);
    q.tombee = true; q.vx = vx; q.vy = vy; q.cap = Math.atan2(vy, vx) + (i % 3 - 1) * 0.22; q.om = 2.4 + v / 75; q.w = pince(pir, -7, 7); q.th = 0.06;
    s.ev.push({ quoi: "flacon", i, v, fort });
  }
  const renvoyer = (s, cause, o) => { const b = s.boule; if (b.retour) return; b.retour = true; b.cause = cause; b.vy = 220; b.vx *= .3; s.ev.push({ quoi: cause, x: b.x, y: b.y, o }); };
  const tomber = (s, cause, o) => { const b = s.boule; b.chute = .001; b.cause = cause; s.ev.push({ quoi: "chute", x: b.x, y: b.y, o }); };
  function boulePas(s, dt) {
    const b = s.boule, p = s.p, g = p.regl, t = s.ts;
    if (b.chute) { b.chute += dt; b.y += b.vy * .35 * dt; b.x += b.vx * .35 * dt; if (b.chute > .55) b.sortie = true; return; }
    if (b.retour) {                                                            // renvoyée : elle revient vite au joueur, plus rien ne l'arrête
      b.vy = Math.min(1500, b.vy + 2100 * dt); b.vx += ((180 - b.x) * 3 - b.vx) * Math.min(1, 4 * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.h = Math.max(0, b.h - 200 * dt); b.tour -= b.vy * dt / 60;
      if (b.y > p.depart + 40) b.sortie = true; return;
    }
    const al = 1 + (p.allure - 1) * pince((b.y - 330) / 160, 0, 1), d = dt * al;
    if (b.rigole) { b.y += Math.min(b.vy, -VB) * 1.5 * al * dt; b.tour += dt * 14; if (b.y < -30) b.sortie = true; return; }
    const vol = b.h > 2 || b.vh > 0; let givre = false;
    if (vol) { b.h += b.vh * dt; b.vh -= 900 * dt; if (b.h <= 0) { b.h = 0; b.vh = 0; s.ev.push({ quoi: "pose", x: b.x, y: b.y }); } }
    for (let i = 0; i < s.obs.length; i++) {
      const o = s.obs[i];
      if (o.t === "porte") { if (Math.abs(b.y - o.y) < RB + 2) { const u = xPorte(o, t); if (o.leve ? u < .55 : Math.abs(b.x - 180) > u - RB + 5) return renvoyer(s, "porte", i); } }
      else if (o.t === "chariot") { if (b.h < 24) { const x = xMobile(o, t); if (Math.hypot(b.x - pince(b.x, x - o.l, x + o.l), b.y - pince(b.y, o.y - o.e, o.y + o.e)) < RB) return renvoyer(s, "chariot", i); } }
      else if (o.t === "seringue") { const x = xSeringue(o, t); if (Math.hypot(b.x - pince(b.x, x - o.l, x + o.l), b.y - o.y) < RB + RS) return renvoyer(s, "seringue", i); }
      else if (o.t === "plot") {
        if (b.h > 24) continue;
        const q = posPlot(o, t), dx = b.x - q.x, dy = b.y - q.y, r = Math.hypot(dx, dy) || .01;
        if (r < RB + o.r) { const nx = dx / r, ny = dy / r, vn = b.vx * nx + b.vy * ny; if (vn < 0) { s.ev.push({ quoi: "plot", o: i, v: -vn, sens: b.vx * ny - b.vy * nx > 0 ? 1 : -1 }); b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; } b.x = q.x + nx * (RB + o.r); b.y = q.y + ny * (RB + o.r); if (b.vy > -60) return renvoyer(s, "plot", i); }
      }
      else if (o.t === "tremplin") { if (!vol && !b.saut && b.y < o.y && b.y > o.y - 30 && Math.abs(b.x - o.x) < o.l) { b.saut = true; b.vh = 215; b.h = 3; s.ev.push({ quoi: "saut", x: b.x, y: b.y }); } }
      else if (o.t === "tunnel") {
        if (b.y < o.y1 + RB && b.y > o.y1 - 20 && !b["d" + i]) { if (Math.abs(b.x - o.x) > o.l - RB + 6) return renvoyer(s, "tunnel", i); b["d" + i] = 1; }
        else if (b.y > o.y0 && b.y < o.y1 && Math.abs(b.x - o.x) > o.l - RB) { b.x = o.x + (b.x < o.x ? -1 : 1) * (o.l - RB); if ((b.x - o.x) * b.vx > 0) b.vx *= -.6; }
      }
      else if (vol) continue;                                                  // en l'air, le sol ne la concerne plus
      else if (o.t === "tapis") { if (b.y > o.y0 && b.y < o.y1) b.x += o.v * dt * (al * .6 + .4); }
      else if (o.t === "givre") { if (b.y > o.y0 && b.y < o.y1) { givre = true; b.vx *= 1 + 1.5 * dt; } }
      else if (o.t === "pont") { if (b.y > o.y0 && b.y < o.y1 && !(o.l && Math.abs(b.x - xPont(o, t)) < o.l)) return tomber(s, o.l ? "crevasse" : "vide", i); }
      else if (o.t === "aimant") { const dx = o.x - b.x, dy = o.y - b.y, r = Math.hypot(dx, dy); if (r < o.R) b.vx += dx / r * o.f * (1 - r / o.R) * aimante(o, t) * d; }
    }
    if (!vol) { if (b.effet && !givre) { const y1 = Math.min(p.depart, 556); b.vx += b.effet * g.courbe * 2 * pince((y1 - b.y) / (y1 - 232), 0, 1) * dt; } if (p.pente) b.vx += p.pente * d; }
    // Déblocage : une boule qui se traîne plus de 0,4 s est reprise par le souffle de la piste et file vers la fosse.
    if (Math.hypot(b.vx, b.vy) < 170 || b.vy > -40) b.lent += dt; if (b.lent > .4 && !b.aide) { b.aide = true; s.ev.push({ quoi: "aide" }); } if (b.aide) { b.vy = Math.max(-430, b.vy - 1100 * dt); b.vx *= 1 - 2 * dt; }
    b.x += b.vx * d; b.y += b.vy * d; b.tour += d * (9 + 5 * Math.abs(b.effet));
    const [bg, bd, joue] = bords(s.obs, b.y);
    if (b.x < bg + RB - 4 || b.x > bd - RB + 4) {
      const c = b.x < 180 ? 1 : -1;
      if (joue) { b.x = c > 0 ? bg + RB - 4 : bd - RB + 4; if (b.vx * c < 0) { b.vx *= -.7; s.ev.push({ quoi: "joue", x: b.x, y: b.y }); } }
      else { b.rigole = true; b.cause = "rigole"; b.x = c > 0 ? bg - 8 : bd + 8; b.vx = 0; b.h = 0; if (b.vy > -200) b.vy = -200; s.ev.push({ quoi: "rigole" }); return; }
    }
    if (b.y < -30) { b.sortie = true; return; }
    if (b.y > FOND && b.y < TETE + 60) s.quilles.forEach((q, i) => {
      if (!q.la || q.fosse) return;
      const dx = q.x - b.x, dy = q.y - b.y, r = Math.hypot(dx, dy) || 0.01, nx = dx / r, ny = dy / r;
      if (q.tombee) { if (r < RB + RC) { const vn = b.vx * nx + b.vy * ny - q.vx * nx - q.vy * ny; if (vn > 0) { q.vx += nx * vn * .9; q.vy += ny * vn * .9; } } return; }  // déjà couché : la boule le pousse
      if (r < RB + RQ) {
        const k = (b.vx * nx + b.vy * ny) * .3; if (s.vise == null) s.vise = viser(s.quilles.every(o => o.la), s.quilles.every(o => o.la) ? b.x - PLACES[0].x : dx);
        basculer(s, i, nx * g.elan + b.vx * 0.22, ny * g.elan + b.vy * 0.22, (b.vx * ny - b.vy * nx) / 60, true);
        b.vx -= k * nx; b.vy -= k * ny;
      }
    });
  }
  function pasLancer(s, dt) {
    const p = s.p, g = p.regl;
    s.ts += dt; s.t += dt;
    if (!s.boule.sortie) boulePas(s, dt);
    let bouge = false;
    const Q = s.quilles;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i];
      if (!q.la) continue;
      if (q.vac > 0) q.vac = Math.max(0, q.vac - dt * 1.6);
      if (!q.tombee || q.fosse) continue;
      q.age += dt;
      if (q.th < COUCHE || q.om) {                                             // la bascule : la gravité l'accélère, un petit rebond au sol
        q.om += 17 * Math.sin(q.th) * dt; q.th += q.om * dt;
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
        if (p.pente) q.vx += p.pente * 1.4 * (0.5 + 0.4 * lie * Math.abs(uy)) * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.w) { const c = q.w * dt, x = q.x + ux * l / 2, y = q.y + uy * l / 2; q.cap += c; q.x = x - Math.cos(q.cap) * l / 2; q.y = y - Math.sin(q.cap) * l / 2; q.w *= Math.max(0, 1 - g.frein * 0.8 * dt); }
        const x0 = Math.min(q.x, q.x + ux * l), x1 = Math.max(q.x, q.x + ux * l);
        if (x0 < GAUCHE + 4 || x1 > DROITE - 4) { const vers = x0 < GAUCHE + 4 ? 1 : -1; q.x += vers > 0 ? GAUCHE + 4 - x0 : DROITE - 4 - x1; if (q.vx * vers < 0) { q.vx *= -g.bande; q.w = -q.w * 0.6 + vers * uy * v / 60; } }  // les joues renvoient
        if (q.y + uy * l / 2 < FOND) { q.fosse = true; q.vx = q.vy = 0; continue; }                       // tombé dans la fosse
      }
      for (let j = 0; j < Q.length; j++) {
        const o = Q[j];
        if (!o.la || o.tombee) continue;
        const t = pince((o.x - q.x) * ux + (o.y - q.y) * uy, 0, l), dx = o.x - q.x - ux * t, dy = o.y - q.y - uy * t, d = Math.hypot(dx, dy) || 0.01;
        if (d >= RC + RQ) continue;
        const nx = dx / d, ny = dy / d, tete = t * Math.max(0, q.om) * Math.cos(q.th), vn = (q.vx - uy * t * q.w + ux * tete) * nx + (q.vy + ux * t * q.w + uy * tete) * ny;
        if (vn <= 8) continue;
        if (vn < g.seuil) {                                                    // choc trop doux : il vacille et reste debout
          if (!o.vac) s.ev.push({ quoi: "vacille", i: j, v: vn }); o.vac = Math.min(1, Math.max(o.vac, vn / 90));
          const r = q.vx * nx + q.vy * ny; if (r > 0) { q.vx -= 1.2 * r * nx; q.vy -= 1.2 * r * ny; } if (q.om > 0 && t > 8) q.om *= 0.5; continue;
        }
        basculer(s, j, nx * vn * g.relais, ny * vn * g.relais, (q.vx * ny - q.vy * nx) / 40, false);
        q.vx -= nx * vn * g.relais * 0.8; q.vy -= ny * vn * g.relais * 0.8; q.om *= 0.7;
      }
    }
    s.fini = (s.boule.sortie && !bouge) || s.t > 12;
  }
  const tombes = s => s.quilles.filter(q => q.la && q.tombee).length;
  // Le début de la trajectoire, sans flacon ni obstacle : la ligne de visée, courbe et pente comprises.
  function traceLancer(p, x, angle, effet, duree) {
    const s = creerLancer(p, 0, [], x, angle, effet, 0), pts = [[x, p.depart - 20]]; s.obs = [];
    for (let i = 0; i < duree * 120 && !s.boule.rigole; i++) { pasLancer(s, 1 / 120); if (i % 6 === 5 && s.boule.y < p.depart - 20) pts.push([s.boule.x, s.boule.y]); }
    return pts;
  }
  // Le temps que met une boule lancée droit pour arriver à la hauteur y (feu des portes).
  // Le feu d'une porte : la boule, lancée d'ici, avec cet angle et cet effet, la passera-t-elle ? Le vrai lancer est essayé, sans les flacons, maintenant et un dixième de seconde plus tard
  // (le temps que le geste arrive). essais : [x, angle, horloge]. Une boule arrêtée avant la porte ne dit rien : c'est alors l'ouverture au milieu qui répond.
  function feu(p, m, i, essais, effet) {
    const o = p.manches[m][i], rien = PLACES.map(() => false); return essais.every(([x, angle, t0]) => {
      const s = creerLancer(p, m, rien, x, angle, effet, t0), b = s.boule; s.obs = s.obs.map(q => q.t === "porte" && q !== o ? { t: "" } : q); let n = 0; while (!s.fini && n++ < 1500 && !b.retour && !b.chute && !b.rigole && b.y > o.y - RB - 3) pasLancer(s, 1 / 120);
      if (b.cause === "porte") return false; if (b.y <= o.y - RB - 3) return true; const u = xPorte(o, t0 + arrive(p, o.y)); return o.leve ? u > .62 : u > 62;
    });
  }
  function arrive(p, y) { let z = p.depart, t = 0; while (z > y) { z -= VB * (1 + (p.allure - 1) * pince((z - 330) / 160, 0, 1)) / 100; t += .01; } return t; }
  const coeur = { W, H, FOND, GAUCHE, DROITE, TETE, RB, RS, VB, MANCHES, PLACES, plan, cumul, total, marques, mancheFinie, lotNeuf, courbe, scorer, RETARD, ouvert, xPorte, xMobile, xSeringue, xPont, posPlot, aimante, bords, arrive, feu, creerLancer, pasLancer, tombes, traceLancer, DESSINES, TOURNEES };
  if (typeof module !== "undefined" && module.exports) module.exports = coeur;
  if (typeof PharmacoSocle === "undefined" || typeof document === "undefined") return;

  /* ================= Perspective et matières ================= */
  // Le cœur reste à plat (x, y) ; l'image est une perspective : y fuit vers le fond, h monte. g : contexte courant, dev : dévers du sol courant.
  // cam : recul de la caméra (0 : au ras du lot, comme sur une piste ordinaire ; positif : en arrière, sur une piste longue). Le pied du mur du fond reste
  // à la même hauteur d'écran (207), pour que chaque lieu garde son allure. BOUT : bord de la piste côté joueur. dy : décalage d'un pan de matière.
  const { N, C, Y, O, P: ROSE, V, G, B, monter, boucle, texte, trait, vib } = PharmacoSocle;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const COUL = ["#EC6A2A", "#2F9E78", "#D9559F", "#6A4FD0", "#2F9E78", "#EC6A2A", "#6A4FD0", "#D9559F", "#2B8FD6", "#2F9E78", "#D9559F", "#6A4FD0"];
  const S0 = 1.25, MUR = 8, KM = .9, PAN = 592;
  let g = null, dev = 0, cam = 0, BOUT = H, dy = 0, DP = 552, YH = -160, KP = 608;
  const ech = y => S0 * DP / Math.max(70, DP + H + cam - y - dy), incl = s => Math.min(0.96, KP * s / (S0 * DP));
  const cadrer = c => { cam = c; DP = 552 + .35 * Math.max(0, c); const r = DP / (DP + H + cam - MUR); YH = (207 - H * r) / (1 - r); KP = (H - YH) / S0; };
  const P = (x, y, h) => { const s = ech(y); return [180 + (x - 180) * s, YH + KP * s - ((h || 0) - (x - 180) * dev) * s, s]; };
  const deg = (x0, y0, x1, y1, cs) => { const d = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => d.addColorStop(i / (cs.length - 1), c)); return d; };
  const haut = (y0, y1, ...cs) => deg(0, y0, 0, y1, cs), large = (x0, x1, ...cs) => deg(x0, 0, x1, 0, cs);
  const rond = (x, y, r, ...cs) => { const d = g.createRadialGradient(x, y, 0, x, y, r); cs.forEach((c, i) => d.addColorStop(i / (cs.length - 1), c)); return d; };
  const face = (col, ...pts) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1], p[2]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.fillStyle = col; g.fill(); };
  const bande = (x0, x1, y0, y1, col, h) => face(col, [x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]);
  const filet = (a, b, col, w) => { const p = P(...a), q = P(...b); g.strokeStyle = col; g.lineWidth = w || 1; g.lineCap = "butt"; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  const plat = f => { const d = dev; dev = 0; f(); dev = d; };                 // dessiner de niveau, même quand la piste penche
  // Un plan vertical à la distance y : repère local, x compté depuis l'axe de la piste, hauteurs négatives.
  // Le mur du fond, plat, est peint une fois puis agrandi quand la caméra avance ; vu de loin, ses bords sont prolongés.
  let pansMur = null, iMur = 0;
  const plan2 = (y, f) => {
    const s = ech(y), k = y === MUR ? KM * s : s; g.save(); g.translate(180, YH + KP * s); g.scale(k, k);
    if (y !== MUR || !pansMur) f();
    else {
      const M = pansMur.L, i = iMur++, d = pansMur.d; let c = M[i];
      if (!c) { c = M[i] = document.createElement("canvas"); c.width = Math.round(690 * d); c.height = Math.round(420 * d); const av = g, de = dev; g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 345 * d, 350 * d); f(); g = av; dev = de; }
      if (cam > 0 && !pansMur.ciel) { const w = c.width, e = 220; g.drawImage(c, 0, 0, w, 1, -345, -350 - e, 690, e + 1); for (const [sx, x] of [[0, -345 - e], [w - 1, 344]]) { g.drawImage(c, sx, 0, 1, c.height, x, -350, e + 1, 420); g.drawImage(c, sx, 0, 1, 1, x, -350 - e, e + 1, e + 1); } }
      g.drawImage(c, -345, -350, 690, 420);
    }
    g.restore();
  };
  const surMur = (x, h) => P(180 + x * KM, MUR, h * KM);                        // un point du mur du fond, dans le même repère
  const rect = (x, y, l, h, col, r) => { g.fillStyle = col; if (r) { g.beginPath(); g.roundRect(x, y, l, h, r); g.fill(); } else g.fillRect(x, y, l, h); };
  const disque = (x, y, r, col, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, ry == null ? r : ry, 0, 0, 6.3); g.fill(); };
  const rvb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), memo = {};
  const mix = (a, b, u) => { const k = a + b + u; if (memo[k]) return memo[k]; const p = rvb(a), q = rvb(b); return memo[k] = "#" + p.map((v, i) => Math.round(v + (q[i] - v) * u).toString(16).padStart(2, "0")).join(""); };
  const clair = (c, u) => mix(c, "#FFFFFF", u), sombre = (c, u) => mix(c, "#0A0424", u);
  const semis = z => () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Un meuble : dessus, face et côté tourné vers la piste. y1 est le plus proche du joueur.
  function boite(x0, x1, y0, y1, h0, h1, col, dessus) {
    if (y0 > H + cam + 200) return;                                             // derrière la caméra
    if (x1 < 180) face(sombre(col, .28), [x1, y0, h0], [x1, y1, h0], [x1, y1, h1], [x1, y0, h1]); else if (x0 > 180) face(sombre(col, .28), [x0, y0, h0], [x0, y1, h0], [x0, y1, h1], [x0, y0, h1]);
    bande(x0, x1, y0, y1, dessus || clair(col, .25), h1); face(col, [x0, y1, h0], [x1, y1, h0], [x1, y1, h1], [x0, y1, h1]);
  }
  function cylindre(x, y, r, h, col, couv, h0) {
    if (y > H + cam + 200) return;
    const a = P(x, y, h0 || 0), b = P(x, y, (h0 || 0) + h), R = r * a[2], e = R * incl(a[2]);
    g.beginPath(); g.ellipse(a[0], a[1], R, e, 0, 0, Math.PI); g.lineTo(b[0] - R, b[1]); g.ellipse(b[0], b[1], R, e, 0, Math.PI, 0); g.closePath(); g.fillStyle = large(a[0] - R, a[0] + R, sombre(col, .35), clair(col, .45), col, sombre(col, .5)); g.fill();
    disque(b[0], b[1], R, couv || clair(col, .3), e);
  }
  const murs = (bas, hautC, h) => { for (const x of [-30, 390]) { face(haut(230, 600, bas, sombre(bas, .3)), [x, MUR, -70], [x, BOUT, -70], [x, BOUT, h], [x, MUR, h]); face(haut(34, 420, hautC, sombre(hautC, .25)), [x, MUR, h], [x, BOUT, h], [x, BOUT, 560], [x, MUR, 560]); } };
  const cotes = (loin, pres) => { const d = haut(236, 600, loin, pres); bande(-500, GAUCHE - 18, MUR, BOUT + 40, d); bande(DROITE + 18, 860, MUR, BOUT + 40, d); };
  const fiole = (x, y, l, h, col, bou) => { rect(x - l / 2, y - h, l, h, large(x - l / 2, x + l / 2, sombre(col, .3), clair(col, .5), col, sombre(col, .25)), 3); rect(x - l * .22, y - h - 7, l * .44, 8, clair(col, .3)); rect(x - l * .3, y - h - 11, l * .6, 6, bou || N, 1.5); rect(x - l * .36, y - h * .62, l * .72, h * .3, "rgba(255,251,242,.85)", 1); };
  const halo = (x, y, r, c, a, jour) => { g.save(); if (!jour) g.globalCompositeOperation = "lighter"; g.globalAlpha = a == null ? 1 : a; g.fillStyle = rond(x, y, r, c, jour ? c.replace(/,[^,]*\)$/, ",0)") : "rgba(0,0,0,0)"); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  // La piste : rigoles creuses, joues du quai des flacons, fosse. Chaque lieu en donne les teintes et la matière.
  function piste(L) {
    const [rig, bord, joue] = L.bords;
    for (const [a, b] of [[GAUCHE - 18, GAUCHE], [DROITE, DROITE + 18]]) {
      bande(a, b, FOND, BOUT + 40, haut(250, 600, sombre(rig, .45), rig)); bande(a + 5, b - 5, FOND, BOUT + 40, haut(250, 600, sombre(rig, .75), sombre(rig, .5)));
      filet([a === GAUCHE - 18 ? a + 3 : b - 3, FOND], [a === GAUCHE - 18 ? a + 3 : b - 3, BOUT + 40], "rgba(255,255,255,.28)", 1.2);
    }
    bande(GAUCHE, DROITE, FOND, BOUT + 40, haut(258, 600, ...L.sol)); if (L.matiere) { const m = H + cam;       // la matière, pan après pan jusqu'au joueur
      for (let d = 0; FOND + d < BOUT + 40; d += PAN) { if (FOND + d > m + 90) break; g.save(); dy = d; g.beginPath(); [[GAUCHE, FOND], [DROITE, FOND], [DROITE, H + 40], [GAUCHE, H + 40]].forEach((p, i) => { const q = P(p[0], p[1]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.clip(); L.matiere(); g.restore(); dy = 0; } }
    bande(GAUCHE - 24, DROITE + 24, MUR + 2, FOND, haut(238, 262, "#05020F", "#160A38")); filet([GAUCHE, FOND], [DROITE, FOND], "rgba(255,255,255,.55)", 1.4);
    face(haut(212, 244, joue, sombre(joue, .5)), [GAUCHE - 24, MUR + 2, 0], [DROITE + 24, MUR + 2, 0], [DROITE + 24, MUR + 2, 26], [GAUCHE - 24, MUR + 2, 26]);
    for (const x of [GAUCHE - 18, DROITE + 18]) { const e = x < 180 ? -7 : 7; face(sombre(joue, .25), [x, MUR, 0], [x, 246, 0], [x, 246, 20], [x, MUR, 24]); face(clair(joue, .3), [x, MUR, 24], [x, 246, 20], [x + e, 246, 20], [x + e, MUR, 24]); face(joue, [x, 246, 0], [x + e, 246, 0], [x + e, 246, 20], [x, 246, 20]); }
    for (const x of [GAUCHE, DROITE]) filet([x, FOND], [x, BOUT + 40], bord, 2.4);
    for (let k = -2; k <= 2; k++) { const x = 180 + k * 46, y = BOUT - 160 + Math.abs(k) * 15; face(L.fleche || "rgba(236,119,57,.75)", [x, y - 17], [x + 6, y + 6], [x, y + 1], [x - 6, y + 6]); }
    bande(GAUCHE, DROITE, BOUT - 72, BOUT - 69, L.ligne || O);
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
        cotes("#B88B55", "#E0BC86"); const v = semis(12); for (const d of [-1, 1]) for (let k = 0; k < 24; k++) { const x = (d < 0 ? 24 : 336) + d * k * 15; filet([x, MUR], [x + (v() - .5) * 8, BOUT], "rgba(105,65,25," + (.12 + v() * .22) + ")", 1 + v()); }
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
        for (let y = 24; y < BOUT - 130; y += 92) for (const d of [-1, 1]) {           // travées de rayonnage, du fond vers le joueur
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
        for (const x of [-30, 390]) { face(haut(34, 420, "rgba(190,222,232,.75)", "rgba(226,242,247,.5)"), [x, MUR, 0], [x, BOUT, 0], [x, BOUT, 560], [x, MUR, 560]); for (let y = 20; y < BOUT - 120; y += 110) { boite(x < 0 ? x - 5 : x, x < 0 ? x : x + 5, y, y + 8, 0, 500, "#DDEAF0"); face("rgba(255,255,255,.35)", [x, y + 26, 40], [x, y + 46, 40], [x, y + 76, 420], [x, y + 56, 420]); } face("#9DBBC8", [x, MUR, 60], [x, BOUT, 60], [x, BOUT, 67], [x, MUR, 67]); }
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
          const PO = [70, 260]; for (let y = 640; y < BOUT - 100; y += 190) PO.push(y); for (const x of [-30, 390]) for (const y of PO) { face("#C8A97A", [x, y - 4, 0], [x, y + 96, 0], [x, y + 96, 238], [x, y - 4, 238]); face("#8DC0C7", [x, y, 0], [x, y + 92, 0], [x, y + 92, 232], [x, y, 232]); face("#FFF7D6", [x, y + 30, 132], [x, y + 62, 132], [x, y + 62, 196], [x, y + 30, 196]); }
          for (const x of [-30, 390]) { const e = x < 0 ? 8 : -8; for (const [a, b] of [[MUR, 60], [172, 250], [362, 560]].concat(PO.slice(2).map(y => [y + 102, y + 180]))) { face("rgba(20,50,50,.25)", [x, a, 62], [x, b, 62], [x, b, 74], [x, a, 74]); face("#D9A562", [x + e, a, 78], [x + e, b, 78], [x + e, b, 88], [x + e, a, 88]); face("#F0C78A", [x, a, 88], [x, b, 88], [x + e, b, 88], [x + e, a, 88]); } }
        });
        cotes("#B9AE92", "#E2D8BD"); for (const x of [-26, 386]) filet([x, MUR], [x, BOUT], "rgba(90,70,40,.55)", 3);
        plat(() => { const p = dv => { plan2(120, () => { const x = dv; rect(x - 2, -150, 4, 150, "#9AA7AD"); g.save(); g.translate(x, -168); g.rotate(.785); rect(-22, -22, 44, 44, N, 5); rect(-19, -19, 38, 38, Y, 4); g.restore(); g.fillStyle = N; g.beginPath(); g.moveTo(x - 17, -160); g.lineTo(x + 17, -160); g.lineTo(x + (COURS.sens > 0 ? -17 : 17), -174); g.fill(); texte(g, "12 %", x, -180, 9, N); }); }; p(COURS.sens > 0 ? 176 : -176); });
      },
      matiere() {
        for (const [a, b] of [[80, 118], [196, 240], [330, 380], [480, 534]]) bande(GAUCHE, DROITE, a, b, "rgba(255,255,255,.2)");           // reflets des néons
        const h = semis(3); for (let k = 0; k < 130; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552); disque(q[0], q[1], (.6 + h()) * q[2], h() < .5 ? "rgba(20,70,65,.25)" : "rgba(235,255,245,.4)", .7); }
        const d = COURS.sens; bande(180 - d * 134, 180, FOND, H + 40, "rgba(255,255,255,.1)"); bande(180, 180 + d * 134, FOND, H + 40, "rgba(5,40,40,.13)"); face("rgba(5,40,40,.16)", [180 + d * 60, FOND], [180 + d * 134, FOND], [180 + d * 134, H + 40], [180 + d * 60, H + 40]);
        joints(1, 184, "rgba(20,70,65,.3)", 1.4, 60);
      },
      vie(t) { const d = COURS.sens; for (let k = 0; k < 3; k++) { const u = (t * (.16 + k * .03) + k * .37) % 1, y = cam + 300 + k * 78, x = 180 - d * 124 + d * 248 * u * u, a = Math.min(1, 6 * u, 6 * (1 - u)), q = P(x, y, 4); g.globalAlpha = a; ombreSol(x, y, 5, 3, .2); g.save(); g.translate(q[0], q[1]); g.rotate(d * u * u * 40); g.scale(q[2], q[2]); disque(0, 0, 5, "#FFFBF2"); disque(0, 0, 4.2, k % 2 ? O : ROSE); rect(-4, -.8, 8, 1.6, "rgba(255,255,255,.8)"); g.restore(); g.globalAlpha = 1; } },   // des comprimés dévalent la pente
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
        for (const d of [-1, 1]) for (let y = 40; y < BOUT - 180; y += 106) { const a = d < 0 ? -92 : 352, b = a + 100; boite(a, b, y, y + 78, 0, 92, "#5D6377"); boite(a + 6, b - 6, y + 10, y + 70, 92, 118, "#7B8297"); face("#F2C21B", [a, y + 78, 66], [b, y + 78, 66], [b, y + 78, 76], [a, y + 78, 76]); const x = d < 0 ? 64 - 30 : 372; cylindre(d < 0 ? -20 : 380, y + 40, 13, 22, "#8C93A6", null, 118); }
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
        cotes("#8DB9D2", "#D5ECF6"); for (const x of [-30, 390]) { face(haut(34, 430, "#7FB1CC", "#C9E4F0"), [x, MUR, 0], [x, BOUT, 0], [x, BOUT, 560], [x, MUR, 560]); for (let y = 70; y < BOUT - 120; y += 96) face("rgba(20,70,110,.25)", [x, y, 0], [x, y + 5, 0], [x, y + 5, 560], [x, y, 560]); }
        const h = semis(9); for (const d of [-1, 1]) for (let y = 40; y < BOUT - 200; y += 90) { const a = d < 0 ? -30 : 346, b = a + 44; for (const e of [6, 76, 146]) { boite(a, b, y, y + 78, e, e + 4, "#D5E3EA"); for (let k = 0; k < 2; k++) { const l = 32, z = 26 + h() * 20, q = y + 4 + k * 37; boite(a + 5, a + 5 + l, q, q + 32, e + 4, e + 4 + z, h() < .5 ? "#8EB7D3" : "#C7A98B"); bande(a + 4, a + 6 + l, q - 1, q + 33, "rgba(250,254,255,.95)", e + 6 + z); } } }
        for (const d of [-1, 1]) for (let k = 0; k < (BOUT - 180) / 52; k++) { const q = P(d < 0 ? 14 - h() * 40 : 346 + h() * 40, 80 + k * 52); disque(q[0], q[1], 22 * q[2], "rgba(255,255,255,.75)", 7 * q[2]); }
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
        cotes("#5A1526", "#8C2A3D"); for (const x of [6, 354]) { filet([x, MUR], [x, BOUT], "rgba(240,198,90,.7)", 2); }
        for (const d of [-1, 1]) for (let y = 60; y < BOUT - 180; y += 116) { const x = d < 0 ? -8 : 368; cylindre(x, y, 11, 4, "#B88426"); cylindre(x, y, 3.2, 62, "#D9A83A"); cylindre(x, y, 6, 5, "#F0C65A", "#FFF0B8", 62); if (y < BOUT - 310) { const a = P(x, y, 58), b = P(x, y + 116, 58), m = P(x, y + 60, 34); g.strokeStyle = "#A02A42"; g.lineWidth = 5 * a[2]; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1] + 10, b[0], b[1]); g.stroke(); } }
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
        const T = [O, ROSE, Y, "#63F0D6", V, "#E5679F"]; for (const d of [-1, 1]) for (let y = 34; y < BOUT - 170; y += 100) { const a = d < 0 ? -96 : 350, b = a + 106; boite(a, b, y, y + 82, 0, 78, "#C9CBE2", "#EEEFFA"); face("rgba(99,240,214,.9)", [a, y + 82, 70], [b, y + 82, 70], [b, y + 82, 73], [a, y + 82, 73]); for (let j = 0; j < 2; j++) { const z = y + 24 + j * 34; boite(d < 0 ? -34 : 356, d < 0 ? 6 : 396, z - 9, z + 9, 78, 90, "#4B3C86"); for (let k = 0; k < 4; k++) { const x = (d < 0 ? -29 : 361) + k * 10; cylindre(x, z, 3.4, 28, "#DDE3F2", T[(k + j + y) % 6], 84); cylindre(x, z, 3.5, 13, T[(k + j + y) % 6], null, 84); } } }
      },
      matiere() {
        const h = semis(27), T = ["#F4D9EC", "#EC7739", "#ECD567", "#63F0D6", "#2A1D5E", "#FFFBF2"]; for (let k = 0; k < 520; k++) { const q = P(GAUCHE + h() * 268, FOND + h() * 552), r = (1 + h() * 2.6) * q[2]; g.globalAlpha = .5; g.fillStyle = T[Math.floor(h() * 6)]; g.beginPath(); g.ellipse(q[0], q[1], r, r * .6, h() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1;
        for (const x of [GAUCHE, DROITE]) { const s = x < 180 ? 1 : -1; bande(Math.min(x, x + s * 44), Math.max(x, x + s * 44), FOND, H + 40, "rgba(99,240,214,.08)"); bande(Math.min(x, x + s * 16), Math.max(x, x + s * 16), FOND, H + 40, "rgba(99,240,214,.16)"); } reflet(100, 260, .22, "229,103,159"); reflet(160, 196, .4);
      },
      vie(t) { plan2(MUR, () => { [[-272, 98, -182], [-140, 120, -144], [14, 126, -164], [174, 102, -190]].forEach(([x, l, y], j) => { g.strokeStyle = ["#63F0D6", "#ECD567", "#E5679F", "#8FC7E8"][j]; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 24; k++) { const u = k / 24, a = (u + t * .22 + j * .3) % 1, v = Math.exp(-Math.pow((a - .3) * 14, 2)) * 32 + Math.exp(-Math.pow((a - .62) * 18, 2)) * 20; g[k ? "lineTo" : "moveTo"](x + 5 + u * (l - 10), y + 42 - v); } g.stroke(); }); }); for (let k = 0; k < 7; k++) { const y = FOND + ((k * 80 + t * 90) % 560) - cam; for (const x of [GAUCHE, DROITE]) { const q = P(x, H - (y - FOND)); disque(q[0], q[1], 2.6 * q[2], "rgba(225,255,248,.9)"); } } },
    },
    /* Garde de nuit : rampe de livraison sous la pluie, hôpital aux fenêtres allumées, lampadaire, lune */
    nuit: {
      ciel: 1, sol: ["#262C45", "#2C3350", "#3B4468"], bords: ["#12162A", "#E8E3D0", "#565E80"], omb: [16, 14, .5], mir: .3, feu: "255,220,150", trace: "190,215,255", voile: ["4,4,26", .34], ligne: "#E8E3D0", fleche: "rgba(240,235,215,.6)",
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
          for (let y = 110; y < BOUT - 200; y += 140) for (const x of [-4, 364]) { cylindre(x, y, 6, 34, "#E8E3D0"); cylindre(x, y, 6.2, 9, "#D8402B", null, 16); }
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
        for (let k = 0; k < 7; k++) { const u = (t * 1.1 + k * .143) % 1, i = Math.floor(t * 1.1 + k * .143), z = P(60 + (i * 97 + k * 53) % 240, cam + 200 + (i * 61 + k * 89) % 340); g.strokeStyle = "rgba(200,215,255," + .5 * (1 - u) + ")"; g.beginPath(); g.ellipse(z[0], z[1], 9 * u * z[2], 4 * u * z[2], 0, 0, 6.3); g.stroke(); }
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
        for (let y = 62; y < BOUT - 160; y += 123) for (const x of [-22, 382]) { const s = P(x, y); disque(s[0], s[1], 58 * s[2], "rgba(6,4,40,.35)", 34 * s[2]); cylindre(x, y, 44, 128, "#A9B7D8", "#DCE6F6"); cylindre(x, y, 44.6, 7, "#5A689A", null, 92); cylindre(x, y, 22, 12, "#53618E", "#C9D6EE", 128); const q = P(x, y, 134); disque(q[0], q[1], 13 * q[2], "#F4F8FF", 7 * q[2]); }
      },
      matiere() { LIEUX.froid.matiere(); bande(GAUCHE, GAUCHE + 44, FOND, H + 40, "rgba(255,90,200,.2)"); bande(DROITE - 44, DROITE, FOND, H + 40, "rgba(60,220,255,.24)"); reflet(130, 164, .4, "255,150,225"); reflet(196, 230, .4, "130,235,255"); },
      vie(t) {
        const q = surMur(0, 285); halo(80, q[1], 110, "rgba(79,230,255,.4)", .7 + .3 * Math.sin(t)); halo(280, q[1], 110, "rgba(255,123,208,.4)", .7 + .3 * Math.sin(t + 2));
        for (let k = 0; k < 10; k++) { const d = k % 2 ? 1 : -1, u = (t * .07 + k * .137) % 1, z = P(180 + d * (196 - u * 130), cam + 70 + (k * 103) % 470, 6), R = (46 + u * 40) * z[2]; g.fillStyle = rond(z[0], z[1], R, "rgba(240,248,255," + .5 * Math.sin(u * 3.14) + ")", "rgba(240,248,255,0)"); g.save(); g.translate(z[0], z[1]); g.scale(1, .36); g.translate(-z[0], -z[1]); g.fillRect(z[0] - R, z[1] - R, 2 * R, 2 * R); g.restore(); }
      },
    },
    /* Toit-terrasse au couchant : platelage de bois, garde-corps, mer et soleil bas */
    toit: {
      ciel: 1, sol: ["#C9743F", "#D98C52", "#EBAE74"], bords: ["#5A2E3A", "#FFE1B0", "#8A4A3A"], omb: [-6, 44, .3], mir: .08, feu: "255,190,110", trace: "255,235,200", ligne: "#FFF1D0", fleche: "rgba(255,241,208,.7)",
      fond() {
        plat(() => {
          g.save(); g.translate(0, -26); rect(0, 0, 360, 290, haut(34, 200, "#4A2A7A", "#C04E7E", "#F58A4E", "#FFD27A")); for (const [x, y, l] of [[60, 78, 90], [120, 90, 60], [250, 68, 110], [300, 96, 70], [30, 112, 60]]) { disque(x, y, l * .5, "rgba(255,190,150,.4)", 4); disque(x + 12, y + 4, l * .36, "rgba(255,225,170,.5)", 2.6); }
          halo(214, 158, 130, "rgba(255,210,110,.75)"); disque(214, 158, 25, "#FFF3C0"); rect(0, 164, 360, 90, haut(164, 250, "#E98A5A", "#7A3F78")); g.fillStyle = "rgba(255,236,170,.85)"; for (let k = 0; k < 12; k++) { const l = 44 - k * 1.5 + (k * 37) % 22; g.fillRect(214 - l / 2 + (k * 13) % 9 - 4, 167 + k * 6, l, 2.2); }
          g.fillStyle = "#5B2C62"; g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(44, 150, 96, 168); g.lineTo(130, 178); g.lineTo(0, 200); g.fill(); rect(52, 122, 7, 34, "#5B2C62"); rect(50, 116, 11, 7, "#FFD98A"); g.fillStyle = "#3E2050"; for (const [x, l, h] of [[0, 34, 34], [36, 22, 22], [300, 26, 30], [328, 34, 44]]) { g.fillRect(x, 226 - h, l, h + 14); } g.restore();
        });
        cotes("#7A4A4A", "#C08A6A");
        plan2(26, () => { for (const y of [-34, -60, -86]) rect(-345, y, 690, y === -86 ? 7 : 3, y === -86 ? "#FFE1B0" : "#8A4A5A"); for (let x = -320; x <= 320; x += 64) rect(x - 2.5, -86, 5, 88, "#7A3F52"); });
        const CH = [[-26, 120], [386, 90], [388, 280]]; for (let y = 470; y < BOUT - 120; y += 190) CH.push([y % 380 < 190 ? -28 : 388, y]); for (const [x, y] of CH) { boite(x - 34, x + 34, y - 30, y + 30, 0, 60, "#A98A8E", "#FFD9AE"); const q = P(x, y, 60); disque(q[0], q[1], 21 * q[2], "#5A3A4A", 14 * q[2]); disque(q[0], q[1], 17 * q[2], "#2A1830", 11 * q[2]); } cylindre(-18, 290, 20, 30, "#C0603A"); for (let k = 0; k < 7; k++) { const q = P(-18, 290, 34); g.strokeStyle = k % 2 ? "#4F7A4A" : "#35603F"; g.lineWidth = 7 * q[2]; g.lineCap = "round"; g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[0] + (k - 3) * 8, q[1] - 34, q[0] + (k - 3) * 15, q[1] - 26 - (k % 3) * 9); g.stroke(); }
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
      const verre = "rgba(206,228,240,.85)", h = op.casse ? 17 : 25;
      T.push(() => {
        g.beginPath(); g.ellipse(0, 0, R, R * E, 0, 0, Math.PI); g.lineTo(-R, -l(h)); if (op.casse) { for (const [x, y] of [[-6, 21], [-3, 15], [1, 23], [5, 16], [8, 20]]) g.lineTo(x, -l(y)); g.lineTo(R, -l(h)); } else g.ellipse(0, -l(h), R, R * E, 0, Math.PI, 2 * Math.PI); g.closePath();
        g.fillStyle = verre; g.fill(); g.save(); g.clip();
        if (!op.casse) { const y0 = -l(17) * (1 - sh) + (-l(13) * Math.cos(ang) - R * .3) * sh, tan = op.mir ? 0 : Math.sin((q.age || 0) * 17) * .3 * Math.max(0, 1 - (q.age || 0) * .7) * (q.tombee ? 1 : 0); g.save(); if (!op.mir) g.rotate(-ang + tan); g.fillStyle = col; g.fillRect(-60, y0, 120, 120); g.fillStyle = clair(col, .45); g.fillRect(-60, y0 - .6, 120, 3.2 * E + 1); g.restore(); } else tube(R - 1.5, 0, l(5), E, col);
        const n = Math.cos(q.roule || 0), m = Math.sin(q.roule || 0) * R; if (n > -.25 && !op.casse) { g.fillStyle = "#FFFBF2"; g.fillRect(m - R * .82 * Math.max(.25, n), -l(16) + R * E * .6, 1.64 * R * Math.max(.25, n), l(10 - 3 * sh)); g.fillStyle = N; g.fillRect(m - R * .5 * Math.max(.25, n), -l(12) + R * E * .6, R * Math.max(.25, n), l(2.4)); }
        g.fillStyle = degs.verre || (degs.verre = large(-10.4, 10.4, "rgba(16,8,60,.38)", "rgba(255,255,255,.05)", "rgba(255,255,255,.55)", "rgba(255,255,255,0)", "rgba(16,8,60,.34)")); g.fillRect(-R, -l(32) - 4, 2 * R, l(40) + 14); g.restore();
        g.strokeStyle = "rgba(24,10,70,.72)"; g.lineWidth = 1.1; g.stroke();
      });
      if (!op.casse) {
        T.push(() => { g.beginPath(); g.moveTo(-R, -l(h)); g.quadraticCurveTo(-R * .9, -l(30), -5, -l(31)); g.lineTo(5, -l(31)); g.quadraticCurveTo(R * .9, -l(30), R, -l(h)); g.ellipse(0, -l(h), R, R * E, 0, 0, Math.PI); g.fillStyle = "rgba(226,240,248,.95)"; g.fill(); g.strokeStyle = "rgba(24,10,70,.5)"; g.lineWidth = .8; g.stroke(); });
        const b = col; T.push(() => { tube(6.6, l(31), l(36), E, metal("#B9BFCE", 6.6)); tube(6.8, l(36), l(39), E, metal(b, 6.8)); if (bout) { disque(0, -l(39), 6.8, clair(b, .25), 6.8 * E); disque(-1.6, -l(39) - 1, 2.6, "rgba(255,255,255,.55)", 2.2 * E); } });
      }
    }
    if (!bout) T.reverse(); T.forEach(f => f());
    if (!bout) { disque(0, 0, R, q.lest ? "#4E5468" : "rgba(214,232,242,.95)", R * E); disque(0, 0, R * .62, q.lest ? "#6B7187" : clair(col, .4), R * .62 * E); }
    g.restore();
  }
  function trefle(x, y, r, kx, ky) { g.save(); g.translate(x, y); g.scale(kx, ky); g.fillStyle = "#1B1330"; for (let k = 0; k < 3; k++) { const a = -1.57 + 1.047 + k * 2.094; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a - .5, a + .5); g.fill(); } disque(0, 0, r * .3, "#F2C21B"); g.restore(); }

  /* ================= Dessin et commandes ================= */
  const NOMS = { porte: "un sas qui bat", chariot: "un engin traverse", seringue: "la seringue de garde", plot: "des plots", tapis: "un tapis roulant", givre: "du givre", pont: "une crevasse", tremplin: "un tremplin", tunnel: "un tunnel", aimant: "un aimant", etroit: "la piste se resserre", joue: "des bords relevés" };
  const ENGINS = { reserve: "transpalette", couloir: "brancard" };
  const pasDe = x => { x = pince(x, 0, 1); return x * x * (3 - 2 * x); };
  /* ================= Les objets de la partie ================= */
  // Fabrique des dessins, commune au jeu et aux règles illustrées. E : { p, L, calme, logo, choc, t0, phase }, les deux derniers tenus à jour par l'appelant.
  function atelier(E) {
    const { p, L, calme, logo, choc } = E;
    // L'ombre portée d'un objet de hauteur h, dans la direction de la lumière du lieu.
    function ombre(x, y, r, h, fx) { const o = L.omb, a = P(x, y), b = P(x + o[0] * h + (fx ? fx[0] : 0), y + o[1] * h + (fx ? fx[1] : 0)); g.strokeStyle = "rgba(12,4,40," + o[2] + ")"; g.lineCap = "round"; g.lineWidth = 2 * r * a[2] * .82; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + .1, b[1]); g.stroke(); }
    const fosse = f => { const a = P(-300, FOND), b = P(660, FOND); g.save(); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0], 0); g.lineTo(a[0], 0); g.closePath(); g.clip(); f(); g.restore(); };
    function unFlacon(q, i, z) {
      const c = COUL[i % COUL.length];
      if (q.fosse) { const h = -170 * Math.pow(q.chute || 0, 2) + 8; if (h > -60) fosse(() => flacon(q, c, h, {})); return; }
      const sh = Math.sin(q.th); if (!z) ombre(q.x, q.y, 9.5, Math.cos(q.th), [Math.cos(q.cap) * 32 * sh, Math.sin(q.cap) * 32 * sh]); else ombreSol(q.x, q.y, 11, 7, .16);
      if (L.mir && !q.tombee && !z) { g.save(); g.globalAlpha = L.mir; flacon(q, c, 0, { mir: 1 }); g.restore(); }
      flacon(q, c, z, { vac: calme ? 0 : (q.vac || 0) * .24 * Math.sin(E.t0 * 21), casse: q.casse && q.th > 1.5 });
    }

    /* ----- les obstacles ----- */
    const heurt = i => choc[i] || (choc[i] = { a: i, w: 0, k: 0 });
    const hachures = (x0, x1, y0, y1, a, b) => { bande(x0, x1, y0, y1, b); const l = 14; for (let x = x0; x < x1 - 1; x += 2 * l) face(a, [x, y1], [Math.min(x1, x + l), y1], [Math.min(x1, x + l + 6), y0], [Math.min(x1, x + 6), y0]); };
    // À plat sur la piste, avant tout ce qui tient debout.
    function auPlat(o, i, ts) {
      if (o.t === "etroit") for (const d of [-1, 1]) {
        const x0 = d < 0 ? GAUCHE - 2 : DROITE + 2, x1 = d < 0 ? GAUCHE + o.e : DROITE - o.e, y = [o.y1 + 60, o.y1, o.y0, o.y0 - 60];
        face(sombre(L.bords[0], .35), [x0, y[0]], [x1, y[1]], [x1, y[2]], [x0, y[3]]); face(sombre(L.bords[0], .72), [x0, y[0] - 8], [x1 + d * 5, y[1]], [x1 + d * 5, y[2]], [x0, y[3] + 8]);
        for (let k = 0; k < 3; k++) filet([k ? k > 1 ? x1 : x1 : x0, y[k]], [k > 1 ? x0 : x1, y[k + 1]], L.bords[1], 3);
      }
      else if (o.t === "givre") {
        const h = semis(40 + i), B = [], n = 9; for (let k = 0; k <= n; k++) B.push([GAUCHE + 268 * k / n, o.y1 + (h() - .5) * 26]); for (let k = n; k >= 0; k--) B.push([GAUCHE + 268 * k / n, o.y0 + (h() - .5) * 26]);
        face("rgba(88,170,232,.5)", ...B); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2.2; g.lineJoin = "round"; g.stroke();
        for (let k = 0; k < 9; k++) { const x = 60 + h() * 200, y = o.y0 + 16 + h() * (o.y1 - o.y0 - 32), l = 26 + h() * 40; filet([x, y], [x + l, y - l * .5], "rgba(255,255,255," + (.35 + h() * .4) + ")", 1 + h() * 1.6); }
        for (let k = 0; k < 6; k++) { const x = 66 + h() * 228, y = o.y0 + h() * (o.y1 - o.y0), q = P(x, y); etoile(q[0], q[1], (calme ? 5 : 3 + 4 * Math.max(0, Math.sin(E.t0 * 1.6 + k * 2))) * q[2], "rgba(255,255,255,.95)"); }
      }
      else if (o.t === "tapis") {
        bande(GAUCHE, DROITE, o.y0, o.y1, "#1E2338"); const v = Math.sign(o.v), u = calme ? 0 : (ts * Math.abs(o.v)) % 38;
        g.save(); g.beginPath(); [[GAUCHE, o.y0], [DROITE, o.y0], [DROITE, o.y1], [GAUCHE, o.y1]].forEach((p, i) => { const q = P(p[0], p[1]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.clip();
        for (let y = o.y0 + 8, r = 0; y < o.y1 - 8; y += 28, r++) for (let k = -1; k < 9; k++) { const x = 180 + v * (-152 + k * 38 + u + (r % 2) * 19), m = y + 9; face(r % 2 ? "#F2C21B" : "#EC7739", [x, y], [x + v * 9, y], [x + v * 19, m], [x + v * 9, y + 18], [x, y + 18], [x + v * 10, m]); }
        g.restore(); for (const y of [o.y0, o.y1]) { bande(GAUCHE, DROITE, y - 4, y + 4, "#8E97A8", 2); bande(GAUCHE, DROITE, y - 2, y, "#EDF1F6", 2); }
      }
      else if (o.t === "pont") {
        const A = [[GAUCHE - 18, o.y0], [DROITE + 18, o.y0], [DROITE + 18, o.y1], [GAUCHE - 18, o.y1]], x = xPont(o, ts), a = P(180, o.y0), b = P(180, o.y1);
        face(haut(a[1], b[1], "#0B0726", "#02010C"), ...A); g.save(); g.beginPath(); A.forEach((p, i) => { const q = P(p[0], p[1]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.clip();
        face(haut(a[1], a[1] + 40 * a[2], sombre(L.sol[1], .25), sombre(L.sol[1], .85)), [GAUCHE - 18, o.y0, 0], [DROITE + 18, o.y0, 0], [DROITE + 18, o.y0, -46], [GAUCHE - 18, o.y0, -46]); for (let k = 0; k < 9; k++) filet([GAUCHE + k * 34, o.y0, 0], [GAUCHE + k * 34 + (k % 3 - 1) * 9, o.y0, -46], "rgba(0,0,0,.3)", 1.4); g.restore();
        filet([GAUCHE - 18, o.y0], [DROITE + 18, o.y0], "rgba(255,255,255,.8)", 1.6);
        hachures(GAUCHE, DROITE, o.y1 + 1, o.y1 + 11, "#1B1330", "#F2C21B");
        if (o.l) {
          const x0 = x - o.l, x1 = x + o.l; face("rgba(0,0,0,.5)", [x0, o.y1, -10], [x1, o.y1, -10], [x1, o.y1, 0], [x0, o.y1, 0]);
          bande(x0, x1, o.y0 - 10, o.y1 + 12, haut(a[1], b[1], sombre("#C9CFDD", .15), "#EEF1F7")); for (let y = o.y0 - 4; y < o.y1 + 10; y += 11) filet([x0 + 3, y], [x1 - 3, y], "rgba(40,50,90,.4)", 1.3);
          for (const X of [x0, x1]) { bande(X - 3, X + 3, o.y0 - 10, o.y1 + 12, L.bords[1] === "#FFFFFF" ? "#EC7739" : L.bords[1], 3); }
          if (o.amp) for (const d of [-1, 1]) { const X = x + d * (o.l - 14), y = (o.y0 + o.y1) / 2; face("#EC7739", [X, y - 9], [X + d * 9, y], [X, y + 9]); }
        }
      }
      else if (o.t === "joue") for (const [a, b] of [[GAUCHE - 7, GAUCHE], [DROITE, DROITE + 7]]) for (let y = o.y0, k = 0; y < o.y1; y += 26, k++) boite(a, b, y, Math.min(o.y1, y + 26), 0, 11, k % 2 ? "#FFFBF2" : "#EC7739");
      else if (o.t === "tremplin") {
        const y1 = o.y + 40, x0 = o.x - o.l, x1 = o.x + o.l, a = P(180, o.y, 16), b = P(180, y1); ombreSol(o.x, o.y - 6, o.l, 12, .35);
        for (const x of [x0, x1]) face("#7A2F12", [x, y1, 0], [x, o.y, 0], [x, o.y, 16]); face(haut(a[1], b[1], "#FFB27A", "#D9561E"), [x0, y1, 0], [x1, y1, 0], [x1, o.y, 16], [x0, o.y, 16]);
        for (let k = 0; k < 2; k++) { const u = .16 + k * .4, y = y1 - 40 * u, h = 16 * u; face("#FFFBF2", [o.x - 34, y, h], [o.x, y - 12, h + 5], [o.x + 34, y, h], [o.x + 34, y - 8, h + 3], [o.x, y - 20, h + 8], [o.x - 34, y - 8, h + 3]); } filet([x0, o.y, 16], [x1, o.y, 16], "#FFFFFF", 2.4);
      }
      else if (o.t === "aimant") {
        const f = aimante(o, ts); g.save(); g.beginPath(); [[GAUCHE, FOND], [DROITE, FOND], [DROITE, BOUT + 40], [GAUCHE, BOUT + 40]].forEach((p, i) => { const q = P(p[0], p[1]); g[i ? "lineTo" : "moveTo"](q[0], q[1]); }); g.closePath(); g.clip();
        const q = P(o.x, o.y), e = incl(q[2]); for (let k = 0; k < 4; k++) { const u = calme ? (k + .5) / 4 : ((k - E.t0 * .9) % 4 + 4) % 4 / 4, r = (24 + u * (o.R - 40)) * q[2]; g.strokeStyle = "rgba(255,90,120," + (.15 + .75 * f) * (1 - u) + ")"; g.lineWidth = 4 * q[2]; g.beginPath(); g.ellipse(q[0], q[1], r, r * e, 0, 0, 6.3); g.stroke(); } g.restore();
      }
      else if (o.t === "seringue") { bande(GAUCHE - 4, DROITE + 4, o.y - 6, o.y + 6, "rgba(12,4,40,.35)"); bande(GAUCHE - 4, DROITE + 4, o.y - 5, o.y + 4, "#8E97A8"); bande(GAUCHE - 4, DROITE + 4, o.y - 3.5, o.y - 1, "#EDF1F6"); for (const x of [GAUCHE - 9, DROITE + 9]) { boite(x - 6, x + 6, o.y - 9, o.y + 9, 0, 20, "#5C6379"); boite(x - 4, x + 4, o.y - 6, o.y + 6, 20, 24, O); } }
      else if (o.t === "porte") bande(GAUCHE - 4, DROITE + 4, o.y - 3, o.y + 3, "rgba(12,4,40,.45)");
      else if (o.t === "chariot") { for (const y of [o.y - o.e + 3, o.y + o.e - 3]) filet([-60, y], [420, y], "rgba(255,255,255,.35)", 1.4); for (const x of [GAUCHE - 34, DROITE + 34]) { const d = x < 180 ? 1 : -1; face("rgba(242,194,27,.95)", [x, o.y - 10], [x + d * 14, o.y], [x, o.y + 10]); } }
      else if (o.orb && Math.abs(o.orb.ph) < .01) { const q = P(o.orb.x, o.orb.y), r = (o.orb.R + o.r + 5) * q[2], e = incl(q[2]); disque(q[0], q[1], r, "rgba(12,4,40,.32)", r * e); g.strokeStyle = L.bords[1]; g.lineWidth = 2; g.beginPath(); g.ellipse(q[0], q[1], r, r * e, 0, 0, 6.3); g.stroke(); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.2; g.beginPath(); g.ellipse(q[0], q[1], (o.orb.R) * q[2], o.orb.R * q[2] * e, 0, 0, 6.3); g.stroke(); const s = Math.sign(o.orb.w); for (let k = 0; k < 3; k++) { const a = ts * o.orb.w + k * 2.094 + 1, x = o.orb.x + Math.cos(a) * o.orb.R, y = o.orb.y + Math.sin(a) * o.orb.R, c = Math.cos(a + s * 1.571), z = Math.sin(a + s * 1.571); face("rgba(255,255,255,.75)", [x + c * 9, y + z * 9], [x - c * 5 + z * 6, y - z * 5 - c * 6], [x - c * 5 - z * 6, y - z * 5 + c * 6]); } }
    }
    // Les portes : vantaux coulissants ou grille qui se lève. Le feu du linteau dit si une boule lancée maintenant passera ; pendant le tir, si c'est ouvert.
    function porte(o, i, ts) {
      const u = xPorte(o, ts), f = E.phase === "roule" ? u : xPorte(o, ts + arrive(p, o.y)), ok = E.feu ? E.feu(i) : o.leve ? f > .62 : f > 62, hp = 66, c = heurt(i), y = o.y, B = [GAUCHE - 13, DROITE + 13];
      ombre(B[0], y, 6, 1); ombre(B[1], y, 6, 1);
      if (o.leve) { const z = u * 52, V = "#D9A83A"; for (let x = GAUCHE + 6; x < DROITE; x += 18.3) { boite(x - 2, x + 2, y - 2, y + 2, z, hp, V); const q = P(x, y + 2, z); face("#FFE596", [x - 3, y + 2, z + 5], [x + 3, y + 2, z + 5], [x, y + 2, z - 3]); } for (const h of [16, 38]) if (h > z - 2) boite(GAUCHE - 2, DROITE + 2, y - 2, y + 3, h, h + 4, "#B88426"); }
      else for (const d of [-1, 1]) {
        const a = d < 0 ? GAUCHE - 8 : 180 + u, b = d < 0 ? 180 - u : DROITE + 8, froid = L.givre; if (b - a < 2) continue;
        const col = froid ? "rgba(196,216,238,.7)" : "rgba(170,225,235,.55)"; face(col, [a, y, 0], [b, y, 0], [b, y, hp - 4], [a, y, hp - 4]); face("rgba(255,255,255,.4)", [a + (b - a) * .15, y, 0], [a + (b - a) * .32, y, 0], [a + (b - a) * .5, y, hp - 4], [a + (b - a) * .33, y, hp - 4]);
        const e = d < 0 ? b : a; boite(Math.min(e, e - d * -6), Math.max(e, e - d * -6), y - 3, y + 3, 0, hp - 4, "#F2C21B"); face("#5C6379", [a, y, 0], [b, y, 0], [b, y, 5], [a, y, 5]); face("rgba(43,120,160,.8)", [a, y, 30], [b, y, 30], [b, y, 34], [a, y, 34]);
      }
      for (const x of B) boite(x - 6, x + 6, y - 7, y + 7, 0, hp + 4, L.jour ? "#8FA9B5" : "#5C6379"); boite(B[0] - 6, B[1] + 6, y - 7, y + 7, hp, hp + 15, L.jour ? "#5F7484" : "#3B3358");
      const q = P(180, y + 7, hp + 7.5), k = ok ? "#4BE38B" : "#FF5A3C"; face(k, [GAUCHE + 6, y + 7.5, hp + 2], [DROITE - 6, y + 7.5, hp + 2], [DROITE - 6, y + 7.5, hp + 4.5], [GAUCHE + 6, y + 7.5, hp + 4.5]); halo(q[0], q[1], 30 * q[2], ok ? "rgba(75,227,139,.8)" : "rgba(255,90,60,.6)", 1, L.jour); disque(q[0], q[1], 6.6 * q[2], "#12082E"); disque(q[0], q[1], 5.2 * q[2], k);
      g.strokeStyle = "#12082E"; g.lineWidth = 1.7 * q[2]; g.lineCap = "round"; g.beginPath(); const r = 2.4 * q[2]; if (ok) { g.moveTo(q[0] - r, q[1]); g.lineTo(q[0] - r * .2, q[1] + r * .8); g.lineTo(q[0] + r, q[1] - r * .8); } else { g.moveTo(q[0] - r, q[1] - r); g.lineTo(q[0] + r, q[1] + r); g.moveTo(q[0] + r, q[1] - r); g.lineTo(q[0] - r, q[1] + r); } g.stroke();
      if (c.k > .02) halo(q[0], P(180, y, 30)[1], 80 * q[2], "rgba(255,120,80,.7)", c.k);
    }
    function chariot(o, i, ts) {
      const x = xMobile(o, ts), sens = Math.cos(ts * o.v + (o.ph || 0)) * o.amp < 0 ? -1 : 1, c = heurt(i), y = o.y, l = o.l, e = o.e, z = calme ? 0 : c.k * Math.abs(Math.sin(E.t0 * 40)) * 3, genre = ENGINS[p.lieu] || "robot";
      if (x < -150 || x > 510) return; ombre(x - l * .7, y, e * .9, .8, [l * 1.4, 0]);
      const roues = (r, dx) => { for (const X of [x - dx, x + dx]) { const w = P(X, y + e, r); disque(w[0], w[1], r * w[2], "#1B1330"); disque(w[0], w[1], r * .45 * w[2], "#C9CFDD"); } };
      if (genre === "transpalette") {
        boite(x - l, x + l, y - e, y + e, 4 + z, 9 + z, "#C9A36B"); boite(x - l + 2, x - 2, y - e + 1, y + e - 1, 9 + z, 36 + z, "#C08A4E"); boite(x, x + l - 3, y - e + 1, y + e - 1, 9 + z, 30 + z, "#D09B5E"); boite(x - l + 12, x + 14, y - e + 3, y + e - 3, 36 + z, 54 + z, "#B27C42");
        face("rgba(255,240,205,.75)", [x - l + 12, y + e - 1, 9 + z], [x - l + 18, y + e - 1, 9 + z], [x - l + 18, y + e - 1, 36 + z], [x - l + 12, y + e - 1, 36 + z]); const X = x - sens * (l + 3); boite(X - 4, X + 4, y - 6, y + 6, 3, 20, "#D8402B"); filet([X, y, 20], [X - sens * 10, y, 48], "#D8402B", 3.5); filet([X - sens * 10, y - 7, 48], [X - sens * 10, y + 7, 48], "#1B1330", 4); roues(4, l - 8);
      } else if (genre === "brancard") {
        for (const X of [x - l + 7, x + l - 7]) filet([X, y + e, 6], [X * .7 + x * .3, y + e, 24], "#9AA7AD", 2.6); boite(x - l, x + l, y - e, y + e, 22 + z, 26 + z, "#9AA7AD"); boite(x - l + 2, x + l - 2, y - e + 1, y + e - 1, 26 + z, 34 + z, "#FFFBF2"); boite(x - l + 24, x + l - 2, y - e, y + e, 28 + z, 36 + z, "#5B9BD5"); boite(x - l + 4, x - l + 19, y - e + 3, y + e - 3, 34 + z, 40 + z, "#FFFFFF", "#F4F8FF");
        filet([x - l, y + e, 26 + z], [x - l, y + e, 46 + z], "#C9CFDD", 2.6); filet([x + l, y + e, 26 + z], [x + l, y + e, 44 + z], "#C9CFDD", 2.6); filet([x + l - 4, y - e, 34 + z], [x + l - 4, y - e, 78 + z], "#C9CFDD", 2); const q = P(x + l - 4, y - e, 72 + z); rect(q[0] - 5 * q[2], q[1], 10 * q[2], 14 * q[2], "rgba(236,213,103,.9)", 3 * q[2]); roues(5, l - 7);
      } else {
        const q = P(x + sens * l, y, 14 + z); g.save(); if (!L.jour) g.globalCompositeOperation = "lighter"; g.fillStyle = large(q[0], q[0] + sens * 120 * q[2], "rgba(255,240,190,.5)", "rgba(255,240,190,0)"); g.beginPath(); g.moveTo(q[0], q[1] - 3); g.lineTo(q[0] + sens * 120 * q[2], q[1] - 20 * q[2]); g.lineTo(q[0] + sens * 120 * q[2], q[1] + 34 * q[2]); g.lineTo(q[0], q[1] + 5); g.fill(); g.restore();
        boite(x - l, x + l, y - e, y + e, 5 + z, 12 + z, "#3B3358"); boite(x - l + 2, x + l - 2, y - e + 1, y + e - 1, 12 + z, 34 + z, "#EDEFF7"); boite(x - l + 6, x + l - 6, y - e + 4, y + e - 4, 34 + z, 40 + z, "#6E5BB5"); face("#12082E", [x - 15, y + e - 1, 18 + z], [x + 15, y + e - 1, 18 + z], [x + 15, y + e - 1, 30 + z], [x - 15, y + e - 1, 30 + z]);
        for (const X of [-7, 7]) { const w = P(x + X + sens * 2, y + e - 1, 24 + z); disque(w[0], w[1], 2.8 * w[2], c.k > .05 ? "#FF6A4D" : "#63F0D6"); } const a = P(x, y, 50 + z); filet([x, y, 40 + z], [x, y, 50 + z], "#C9CFDD", 1.6); disque(a[0], a[1], 3 * a[2], "#EC7739"); halo(q[0], q[1], 16 * q[2], "rgba(255,245,200,.9)", 1, L.jour); roues(4.5, l - 8);
      }
    }
    // Seringue de garde : grosse seringue de verre sur un chariot, qui court sur un rail d'inox scellé dans la piste.
    function seringue(o, i, ts) {
      const sx = xSeringue(o, ts), l = o.l, SY = o.y, c = heurt(i).k, s = ech(SY), tr = !calme ? Math.sin(E.t0 * 70) * 5 * c : 0, q = P(sx, SY, 17), k = pince(Math.cos(ts * o.v + (o.ph || 0)) * 4, -1, 1) || .05;
      ombre(sx - l * .8, SY, 6, .5, [l * 1.6, 0]); boite(sx - 15, sx + 15, SY - 7, SY + 7, 4, 10, "#4B3C86"); for (const x of [-10, 10]) { const w = P(sx + x, SY + 7, 4); disque(w[0], w[1], 4 * s, "#1B1330"); disque(w[0], w[1], 1.8 * s, "#C9CFDD"); }
      const d = P(sx, SY + 7, 7); disque(d[0], d[1], 2 * s, c > 0 ? "#FF6A4D" : "#5BE38B");
      g.save(); g.translate(q[0], q[1] + tr); g.rotate(tr * .02 + dev); g.scale(s * k, s); const r = 8.5;
      const bar = (a, b, R, c) => { g.beginPath(); g.ellipse(b, 0, R * .35, R, 0, -1.571, 1.571); g.ellipse(a, 0, R * .35, R, 0, 1.571, 4.712); g.closePath(); g.fillStyle = degs["s" + c + R] || (degs["s" + c + R] = haut(-R, R, clair(c, .35), clair(c, .75), c, sombre(c, .4))); g.fill(); };
      g.strokeStyle = "#AEB6C6"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); g.moveTo(l - 14, 0); g.lineTo(l + 1, 0); g.stroke(); g.strokeStyle = "#FFFFFF"; g.lineWidth = .8; g.beginPath(); g.moveTo(l - 14, -.7); g.lineTo(l, -.7); g.stroke();
      bar(-l, -l + 18, 3.4, "#C9CFDD"); bar(-l - 2, -l + 1, 9, "#6E5BB5"); bar(l - 18, l - 12, 4, "#6E5BB5"); g.globalAlpha = .92; bar(-l + 16, l - 18, r, "#DDEFF8"); g.globalAlpha = 1; bar(-l + 30, l - 19, r - 1.8, "#58B6E6"); bar(-l + 26, -l + 31, r - 1.2, "#2A1D5E"); bar(-l + 14, -l + 18, 12, "#6E5BB5");
      g.strokeStyle = "rgba(24,10,70,.6)"; g.lineWidth = 1; g.beginPath(); for (let x = -l + 36; x < l - 20; x += 6) { g.moveTo(x, 2); g.lineTo(x, r - 1); } g.stroke(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-l + 20, -r + 2.4, 2 * l - 42, 1.8); g.restore();
    }
    // Les plots, à l'image du lieu : cartons, pots plombés, portoirs tournants, tourelles d'aération, cuves givrées.
    function plot(o, i, ts) {
      const c = heurt(i), q = posPlot(o, ts), tr = calme ? 0 : c.k * Math.sin(E.t0 * 60) * 2.4, x = q.x + tr, y = q.y, r = o.r;
      ombre(x, y, r, .9); const s = P(x, y); if (c.k > 0) halo(s[0], s[1] - 6, 60 * s[2], "rgba(" + L.feu + ",.8)", c.k, L.jour);
      if (p.lieu === "reserve") { boite(x - r, x + r, y - r, y + r, 0, 24, "#C08A4E"); face("rgba(255,240,205,.8)", [x - 3, y + r, 0], [x + 3, y + r, 0], [x + 3, y + r, 24], [x - 3, y + r, 24]); boite(x - r + 3, x + r - 5, y - r + 3, y + r - 3, 24, 43, "#D09B5E"); face("#FFFBF2", [x - 8, y + r - 3, 28], [x + 3, y + r - 3, 28], [x + 3, y + r - 3, 37], [x - 8, y + r - 3, 37]); }
      else if (p.lieu === "radio") flacon({ x, y, th: 0, cap: 0, roule: .3 + c.a * .2, lest: 1 }, "#7D8499", 0, { vac: calme ? 0 : c.k * .12 * Math.sin(E.t0 * 21) });
      else if (p.lieu === "labo") {
        cylindre(x, y, r + 1, 9, "#33265F", "#4B3C86"); cylindre(x, y, r + 1.4, 3.4, c.k > .05 ? "#FFF3B0" : "#EC7739", null, 3); cylindre(x, y, 2.4, 30, "#C9CFDD", null, 9); const A = c.a + (calme ? 0 : E.t0 * .5);
        [0, 1, 2, 3, 4, 5].map(k => k * 1.0472 + A).sort((a, b) => Math.sin(a) - Math.sin(b)).forEach(a => { const j = Math.round((a - A) / 1.0472), X = x + Math.cos(a) * (r - 3.4), Z = y + Math.sin(a) * (r - 3.4), h = 11 + (calme ? 0 : c.k * 3 * Math.abs(Math.sin(E.t0 * 34 + j))); cylindre(X, Z, 3, 20, "#E6F0F8", null, h); cylindre(X, Z, 3, 10, COUL[j], null, h); cylindre(X, Z, 3.4, 5, COUL[j + 1], null, h + 20); });
        cylindre(x, y, 4, 4, "#EC7739", null, 37);
      } else if (p.lieu === "toit") { cylindre(x, y, r, 20, "#C9CFDD"); cylindre(x, y, r + 2.5, 11, "#A9B4C4", "#EDF1F6", 20); for (let k = 0; k < 5; k++) { const a = (calme ? 0 : E.t0 * 4) + k * 1.257, u = Math.sin(a); if (u < 0) continue; const X = x + Math.cos(a) * (r + 2), w = P(X, y + u * (r + 2), 25.5); rect(w[0] - 1, w[1] - 5 * w[2], 2, 10 * w[2], "rgba(40,20,60,.6)"); } }
      else { cylindre(x, y, r, 34, "#A9B7D8", "#F4F8FF"); cylindre(x, y, r + .6, 4, "#EC7739", null, 22); cylindre(x, y, 5, 5, "#53618E", "#C9D6EE", 34); }
    }
    function tunnel(o, i) {
      const c = heurt(i), a = GAUCHE - 14, b = DROITE + 14, x0 = o.x - o.l, x1 = o.x + o.l, h = 42, H1 = 54, col = p.lieu === "radio" ? "#5D6377" : "#39426E", q = P(180, o.y1, 0);
      boite(a, b, o.y0, o.y1 - .5, h, H1, col, haut(P(180, o.y0, H1)[1], P(180, o.y1, H1)[1], sombre(col, .15), clair(col, .3)));
      face("rgba(4,2,20,.72)", [x0, o.y1, 0], [x1, o.y1, 0], [x1, o.y1, h], [x0, o.y1, h]); const m0 = P(x0, o.y1, 26), m1 = P(x1, o.y1, 26); rect(m0[0], (m0[1] + m1[1]) / 2, m1[0] - m0[0], 22 * m0[2], haut(m0[1], m0[1] + 22 * m0[2], "rgba(" + L.feu + ",0)", "rgba(" + L.feu + ",.28)"));
      for (const [m, n] of [[a, x0], [x1, b]]) { face(haut(P(180, o.y1, H1)[1], q[1], clair(col, .18), sombre(col, .2)), [m, o.y1, 0], [n, o.y1, 0], [n, o.y1, H1], [m, o.y1, H1]); hachures3(m, n, o.y1 + .3, 0, 8); }
      for (const s of [-1, 1]) { const X = o.x + s * o.l; face(sombre(col, .5), [X, o.y1, h], [X - s * 16, o.y1, h], [X, o.y1, h - 16]); }                        // l'arrondi de l'arche
      filet([x0, o.y1, 0], [x0, o.y1, h], "#F2C21B", 2.4); filet([x1, o.y1, 0], [x1, o.y1, h], "#F2C21B", 2.4); filet([x0, o.y1, h], [x1, o.y1, h], "#F2C21B", 2.4);
      for (let k = 0; k < 7; k++) { const e = P(x0 + (k + .5) * 2 * o.l / 7, o.y1 + 1, 48), u = calme ? 1 : .55 + .45 * Math.sin(E.t0 * 2 - k * .8); disque(e[0], e[1], 2.6 * e[2], "rgba(" + (c.k > .05 ? "255,120,80" : "255,226,140") + "," + u + ")"); }
    }
    const hachures3 = (x0, x1, y, h0, h1) => { face("#F2C21B", [x0, y, h0], [x1, y, h0], [x1, y, h1], [x0, y, h1]); for (let x = x0 + 4; x < x1 - 8; x += 16) face("#1B1330", [x, y, h0], [x + 7, y, h0], [x + 11, y, h1], [x + 4, y, h1]); };
    function bobine(o, i, ts) {
      const f = aimante(o, ts), x = o.x < 180 ? GAUCHE - 24 : DROITE + 24, y = o.y, q = P(x, y, 24); ombre(x, y, 13, .8); cylindre(x, y, 15, 6, "#33265F"); cylindre(x, y, 10, 26, "#D8402B", null, 6); for (let k = 0; k < 4; k++) cylindre(x, y, 11.6, 3, k % 2 ? "#F0C65A" : "#C97B2A", null, 9 + k * 5.4); cylindre(x, y, 12, 6, f > .3 ? "#FF7A8E" : "#8E97A8", f > .3 ? "#FFD9DF" : "#C9CFDD", 32); if (f > .05) halo(q[0], q[1], 46 * q[2], "rgba(255,90,120,.8)", f);
    }
    const DEBOUT = { porte, chariot, seringue, plot, tunnel, aimant: bobine };

    // La boule : bille d'ivoire où le logo est incrusté trois fois ; il défile quand elle roule, on le voit toujours.
    function boule(b, x, y, z) {
      const q = P(x, y, RB + z), R = RB * q[2], v = Math.hypot(b.vx || 0, b.vy || 0), cap = v > 5 ? Math.atan2((b.vy || 0) * incl(q[2]), b.vx || 0) + 1.571 : 0;
      g.save(); g.translate(q[0], q[1]); g.fillStyle = rond(-R * .35, -R * .4, R * 1.5, "#FFFFFF", "#F6EFE4", "#B9A9D6"); g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.save(); g.clip(); g.rotate(b.retour ? cap + Math.PI : cap);
      for (let k = 0; k < 3; k++) { const a = (b.tour || 0) + k * 2.0944, c = Math.cos(a); if (c < .08) continue; g.save(); g.translate(0, -Math.sin(a) * R * .86); g.scale(1, c); g.globalAlpha = Math.min(1, c * 2.4); if (logo.complete && logo.naturalWidth) g.drawImage(logo, -R * .84, -R * .84, R * 1.68, R * 1.68); else { g.strokeStyle = N; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, R * .5, 0, 6.3); g.stroke(); } g.restore(); }
      g.restore(); g.fillStyle = rond(-R * .38, -R * .45, R * 1.6, "rgba(255,255,255,.75)", "rgba(255,255,255,0)", "rgba(38,7,109,.22)", "rgba(24,6,70,.7)"); g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.strokeStyle = "rgba(24,6,70,.75)"; g.lineWidth = 1.3; g.stroke();
      g.strokeStyle = "rgba(" + L.feu + ",.75)"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R - 1.8, .5, 2.2); g.stroke(); disque(-R * .4, -R * .5, R * .2, "rgba(255,255,255,.9)", R * .13); g.restore();
    }
    // La ligne de visée.
    const viser = T => { g.lineCap = "round"; T.forEach((q, i) => { if (i % 2 || !i) return; const v = P(q[0], q[1]), w = P(T[i - 1][0], T[i - 1][1]); g.strokeStyle = "rgba(24,6,70,.45)"; g.lineWidth = 6.4 * v[2]; g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(v[0], v[1]); g.stroke(); g.strokeStyle = O; g.lineWidth = 4 * v[2]; g.stroke(); }); };
    return { E, ombre, fosse, unFlacon, heurt, auPlat, DEBOUT, boule, viser };
  }
  // Un bouton d'effet, posé en (x, y) : v = -1 à gauche, 1 à droite.
  function bouton(c, x, y, v, on) {
    c.fillStyle = on ? Y : N; c.beginPath(); c.roundRect(x, y, 88, 34, 17); c.fill(); c.strokeStyle = Y; c.lineWidth = 1.5; c.stroke(); texte(c, "effet", x + 44 + v * 14, y + 17, 13, on ? N : Y);
    const cx = x + 44 - v * 31, cy = y + 21, f = v < 0 ? Math.PI * 1.55 : -Math.PI * .55, ex = cx + v * 7 + Math.cos(f) * 9, ey = cy + Math.sin(-Math.PI * .55) * 9;
    c.strokeStyle = on ? N : Y; c.lineWidth = 2.2; c.lineCap = "round"; c.beginPath(); c.arc(cx + v * 7, cy, 9, v < 0 ? Math.PI : 0, f, v > 0); c.stroke(); c.fillStyle = on ? N : Y; c.beginPath(); c.moveTo(ex + v * 5, ey); c.lineTo(ex - v * 2, ey - 4.5); c.lineTo(ex - v * 2, ey + 4.5); c.fill();
  }
  /* ================= Règles illustrées ================= */
  // Chaque carte rejoue un vrai lancer, avec le cœur et les objets du jeu, sur une piste raccourcie. Le lancer est calculé une fois, puis relu.
  // lieu ; long : longueur de la piste de la carte ; obs : ses obstacles ; bon : [x, angle, effet, horloge au départ] ; mal : même chose, le lancer à éviter ;
  // attend : il faut choisir son moment (croix tant que la voie est prise, coche ensuite) ; part : instant du départ de la boule dans la boucle ; pas : ralenti ; geste : "position", "angle", "effet".
  const TC = 3.4, KC = .52, VERT = "#1F9A5B", ROUGE = "#D8402B", films = {}, fonds = {}, logoR = new Image(); logoR.src = ICI + "../../img/menu-pharmacogames.webp";
  const vueCarte = long => { cam = 0; dy = 0; DP = long * 1.6; const pres = TETE + long; cam = pres - H; YH = 210; KP = (H - YH) / S0; BOUT = pres + 4; };
  function filmer(c, cle, tir) {
    if (films[cle]) return films[cle];
    const p = { depart: TETE + c.long - 16, allure: 1, pente: c.pente || 0, regl: BASE, manches: [c.obs || []], lieu: c.lieu }, s = creerLancer(p, 0, PLACES.map(() => true), tir[0], tir[1], tir[2] || 0, tir[3] || 0), F = [];
    const garder = () => F.push({ b: Object.assign({}, s.boule), q: s.quilles.map(q => ({ x: q.x, y: q.y, th: q.th, cap: q.cap, roule: q.roule, vac: q.vac, age: q.age, tombee: q.tombee, fosse: q.fosse })) });
    garder(); for (let i = 0; i < 150 && !s.fini; i++) { for (let k = 0; k < 4; k++) pasLancer(s, 1 / 240); s.ev.length = 0; garder(); }
    return films[cle] = { p, F };
  }
  // Le sol et le lieu, peints une fois par piste.
  function fondCarte(c) {
    const cle = c.lieu + c.long + (c.pente || 0); if (fonds[cle]) return fonds[cle];
    const t = document.createElement("canvas"), av = g, L = LIEUX[c.lieu]; t.width = 480; t.height = 360; g = t.getContext("2d"); g.setTransform(3 * KC, 0, 0, 3 * KC, 240 - 180 * 3 * KC, 360 - 604 * 3 * KC);
    COURS.sens = c.pente < 0 ? -1 : 1; dev = c.pente ? Math.sign(c.pente) * .13 : 0; g.fillStyle = L.sol[1]; g.fillRect(-100, 0, 600, 700); L.fond(); piste(L); dev = 0; g = av; return fonds[cle] = t;
  }
  const doigt = (x, y, k) => { g.fillStyle = "rgba(38,7,109,.18)"; g.beginPath(); g.arc(x, y + 1.5, 11 - 3 * k, 0, 6.3); g.fill(); if (k > .02) { g.strokeStyle = "rgba(38,7,109," + .55 * k + ")"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 9 + 6 * k, 0, 6.3); g.stroke(); } g.fillStyle = "rgba(255,251,242,.96)"; g.strokeStyle = "#6A4FD0"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 10 - 3 * k, 0, 6.3); g.fill(); g.stroke(); };
  const jeton = (x, y, r, oui) => { disque(x, y, r + 1.6, "#FFFBF2"); disque(x, y, r, oui ? VERT : ROUGE); g.strokeStyle = "#FFFFFF"; g.lineWidth = r * .3; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); const e = r * .42; if (oui) { g.moveTo(x - e * 1.1, y); g.lineTo(x - e * .2, y + e * .85); g.lineTo(x + e * 1.15, y - e * .85); } else { g.moveTo(x - e, y - e); g.lineTo(x + e, y + e); g.moveTo(x + e, y - e); g.lineTo(x - e, y + e); } g.stroke(); };
  const enCarte = (x, y, h) => { const q = P(x, y, h); return [80 + (q[0] - 180) * KC, 120 + (q[1] - 604) * KC, q[2] * KC]; };
  const route = (F, col, tirets, fin) => { g.strokeStyle = "rgba(255,251,242,.85)"; g.lineCap = "round"; g.lineJoin = "round"; for (const w of [5, 2.6]) { g.lineWidth = w; g.setLineDash(tirets); g.beginPath(); for (let i = 0; i < fin; i += 3) { const b = F[i].b; if (b.y < TETE + 12 || b.retour || b.chute || b.rigole && i > 3 && F[i - 3].b.rigole) break; const q = enCarte(b.x, b.y, b.h); g[i ? "lineTo" : "moveTo"](q[0], q[1]); } g.stroke(); g.strokeStyle = col; } g.setLineDash([]); };
  function scene(c, cle) {
    return (ctx, l, h, s) => {
      const av = [g, dev, cam, DP, YH, KP, BOUT]; g = ctx; vueCarte(c.long);
      const u = s % TC, bon = c.bon, part = c.part || .5, pas = c.pas || .75, A = filmer(c, cle, bon), M = c.mal && filmer(c, cle + "m", c.mal), p = A.p, i = Math.max(0, Math.min(A.F.length - 1, Math.round((u - part) * 60 * pas))), roule = u >= part, f = A.F[i], ts = (bon[3] || 0) + (u - part) * pas;
      const E = { p, L: c.L || (c.L = Object.assign({}, LIEUX[c.lieu], { mir: 0 })), calme: false, logo: logoR, choc: {}, t0: s % TC, phase: roule ? "roule" : "position" }, K = c.outils || (c.outils = atelier(E)); K.E.t0 = E.t0; K.E.phase = E.phase;
      g.fillStyle = E.L.sol[1]; g.fillRect(0, 0, l, h); g.drawImage(fondCarte(c), 0, 0, l, h); g.save(); g.translate(80, 120); g.scale(KC, KC); g.translate(-180, -604); dev = c.pente ? Math.sign(c.pente) * .13 : 0;
      const O1 = p.manches[0], Z = [], pose = (y, d) => Z.push([y, d]); O1.forEach((o, j) => K.auPlat(o, j, ts));
      g.restore(); if (M) route(M.F, ROUGE, [2, 6], M.F.length); if (!c.geste || c.geste === "effet") route(A.F, VERT, [7, 5], A.F.length); g.save(); g.translate(80, 120); g.scale(KC, KC); g.translate(-180, -604);
      let b = f.b; const x0 = bon[0];
      if (!roule && c.geste === "position") b = Object.assign({}, b, { x: 180 + (x0 - 180) + 78 * Math.sin((u - part) * 3.4) });
      if (!roule || c.geste) { const a = c.geste === "position" ? 0 : roule ? bon[1] : c.geste === "angle" ? bon[1] + 17 * Math.sin((u - part) * 4) : bon[1]; if (!roule || u < part + .1) K.viser(traceLancer(p, b.x, a, bon[2] || 0, c.geste === "effet" ? .36 : .3)); }
      if (!f.q.some(q => q.tombee)) {                                          // tant que rien n'est tombé, le lot est une image toute prête
        if (!c.lot) { const t = c.lot = document.createElement("canvas"), v = g; t.width = 480; t.height = 360; g = t.getContext("2d"); g.setTransform(3 * KC, 0, 0, 3 * KC, 240 - 180 * 3 * KC, 360 - 604 * 3 * KC); f.q.slice().reverse().forEach((q, j) => K.unFlacon(q, 9 - j, 0)); g = v; }
        pose(TETE, () => g.drawImage(c.lot, 180 - 80 / KC, 604 - 120 / KC, 160 / KC, 120 / KC));
      } else f.q.forEach((q, j) => pose(q.fosse ? -99 : q.y, () => { if (!q.fosse) K.unFlacon(q, j, 0); }));
      O1.forEach((o, j) => { const d = K.DEBOUT[o.t]; if (d) pose(o.t === "tunnel" ? o.y1 : o.t === "plot" ? posPlot(o, ts).y : o.y, () => d(o, j, ts)); });
      if (!b.sortie && b.y > FOND) pose(b.y, () => { const T = O1.find(o => o.t === "tremplin" && !b.saut && b.y < o.y + 40 && b.y > o.y - 4), z = b.h || (T ? 16 * (T.y + 40 - b.y) / 40 : 0); ombreSol(b.x, b.y + 2, 12, 7, .35); K.boule(b, b.x, b.y, z); });
      Z.sort((a, b) => a[0] - b[0]).forEach(z => z[1]()); g.restore();
      if (c.geste === "position" && !roule) { const y = enCarte(180, p.depart, 34); g.strokeStyle = "#FFFBF2"; g.lineCap = "round"; g.lineJoin = "round"; for (const [w, col] of [[5, "#FFFBF2"], [2.6, "#6A4FD0"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(30, y[1]); g.lineTo(130, y[1]); g.moveTo(37, y[1] - 5); g.lineTo(30, y[1]); g.lineTo(37, y[1] + 5); g.moveTo(123, y[1] - 5); g.lineTo(130, y[1]); g.lineTo(123, y[1] + 5); g.stroke(); } }
      if (c.geste === "angle" && !roule) { const q = enCarte(bon[0], p.depart, 14); for (const [w, col] of [[5, "#FFFBF2"], [2.6, "#6A4FD0"]]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.arc(q[0], q[1], 52, -2.05, -.95); for (const [a, d] of [[-2.05, 1], [-.95, -1]]) { const x = q[0] + Math.cos(a) * 52, y = q[1] + Math.sin(a) * 52; g.moveTo(x + d * 7, y - 7); g.lineTo(x, y); g.lineTo(x + d * 8, y + 3); } g.stroke(); } }
      if (M) { const e = M.F.findIndex(z => z.b.retour || z.b.chute || z.b.rigole), z = M.F[e < 0 ? M.F.length - 1 : e].b, q = enCarte(pince(z.x, 60, 300), Math.max(z.y, TETE - 10), 14); jeton(q[0], q[1], 7, false); }
      if (c.bien) jeton(c.bien[0], c.bien[1], 8, true); else if (!c.geste || roule && u > part + .3) { const q = enCarte(180, TETE - 96, 60); jeton(Math.min(146, q[0] + 58), Math.max(14, q[1] + 8), 9, roule || !c.attend); }
      const k = Math.max(0, 1 - Math.abs(u - part) / .28); if (c.geste === "effet") { g.save(); g.translate(5, 93); g.scale(.72, .72); bouton(g, 0, 0, -1, true); g.restore(); doigt(70, 108, k); } else if (u < part + .5 || !c.geste && u > TC - .5) doigt(c.mal && c.mal[0] >= bon[0] ? 24 : 136, 102, k);
      [g, dev, cam, DP, YH, KP, BOUT] = av;
    };
  }
  // Le comptage, sans piste : une case de la feuille de marque, et les lancers suivants qui viennent s'y ajouter.
  function comptage(ctx, l, h, s) {
    const av = g; g = ctx; g.fillStyle = N; g.fillRect(0, 0, l, h); const u = s % TC;
    [["X", 2, 10], ["/", 1, 66]].forEach(([m, nb, y], r) => {
      g.fillStyle = "rgba(236,213,103,.2)"; g.strokeStyle = Y; g.lineWidth = 2; g.beginPath(); g.roundRect(10, y, 46, 44, 7); g.fill(); g.stroke(); texte(g, m, 33, y + 23, 30, O); texte(g, "10", 76, y + 23, 22, C);
      for (let k = 0; k < nb; k++) { const v = pasDe((u - .25 - k * .35) / .4), x = 112 + k * 32 + (1 - v) * 50; texte(g, "+", 95 + k * 32, y + 23, 17, "rgba(236,213,103," + (.25 + .75 * v) + ")"); g.globalAlpha = .15 + .85 * v; disque(x, y + 23, 11, "#F6EFE4"); if (logoR.complete && logoR.naturalWidth) g.drawImage(logoR, x - 9.5, y + 13.5, 19, 19); g.strokeStyle = "rgba(24,6,70,.6)"; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 23, 11, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
    }); g = av;
  }
  const C1 = (titre, texte, c) => ({ titre, texte, c });
  const REGLES = [
    [C1("Fixez la position", "La boule va et vient : touchez pour l'arrêter.", { lieu: "paillasse", long: 190, geste: "position", bon: [188, 0, 0], part: 1.35 }),
      C1("Fixez l'angle", "La ligne balance : touchez, la boule part.", { lieu: "paillasse", long: 190, geste: "angle", bon: [137, 9, 0], part: 1.5 }),
      C1("Courbez le tir", "Bouton effet avant de lancer : la fin du tir tourne.", { lieu: "paillasse", long: 230, geste: "effet", bon: [215, 0, -1], part: .6 }),
      { titre: "Visez strike et spare", texte: "X : 10 + les 2 lancers suivants. / : 10 + le suivant.", dessin: comptage }],
    [C1("Passez entre les piles", "Les cartons renvoient la boule : visez le milieu.", { lieu: "reserve", long: 230, obs: plots([92, 330, 16], [268, 330, 16]), bon: [188, 0, 0], mal: [262, 0, 0] }),
      C1("Laissez passer l'engin", "Dès la manche 5 : lancez quand il s'éloigne.", { lieu: "reserve", long: 230, obs: [{ t: "chariot", y: 325, l: 34, e: 13, amp: 160, v: 1.5 }], bon: [188, 0, 0, .55], attend: 1, part: .8, pas: .6 })],
    [C1("Évitez la seringue", "Elle court sur son rail : lancez quand c'est libre.", { lieu: "zac", long: 230, obs: [{ t: "seringue", y: 325, l: 30, v: 1.8 }], bon: [188, 0, 0, .55], attend: 1, part: .8, pas: .6 }),
      C1("Attendez la coche", "Coche verte sur le sas : lancez, la boule passera.", { lieu: "zac", long: 230, obs: [{ t: "porte", y: 320, per: 3.4, part: .7, g: 124 }], bon: [188, 0, 0, .2], attend: 1, part: .9, pas: .6 })],
    [C1("Compensez la pente", "La boule glisse vers le bas : visez le côté haut.", { lieu: "couloir", long: 260, pente: 330, bon: [170, -10, 0], mal: [205, 0, 0] }),
      C1("Doublez le brancard", "Il traverse la piste : lancez dans son dos.", { lieu: "couloir", long: 230, pente: 60, obs: [{ t: "chariot", y: 325, l: 42, e: 14, amp: 175, v: 1.5 }], bon: [165, 0, 0, .6], attend: 1, part: .8, pas: .6 })],
    [C1("Contournez le plomb", "Trop lourds pour tomber : la boule y rebondit.", { lieu: "radio", long: 230, obs: plots([112, 345], [250, 315]), bon: [178, 0, 0], mal: [118, 0, 0] }),
      C1("Entrez dans l'arche", "Dès la manche 7, un tunnel : évitez ses murs.", { lieu: "radio", long: 240, obs: [{ t: "tunnel", y0: 290, y1: 330, x: 180, l: 74 }], bon: [188, 0, 0], mal: [276, 0, 0] })],
    [C1("Prenez le pont", "À côté, la boule tombe dans la crevasse.", { lieu: "froid", long: 240, obs: [{ t: "pont", y0: 290, y1: 340, l: 62 }], bon: [188, 0, 0], mal: [262, 0, 0] }),
      C1("Filez droit sur glace", "Le givre creuse l'angle : lancez bien droit.", { lieu: "froid", long: 290, obs: [{ t: "givre", y0: 290, y1: 440 }], bon: [188, 0, 0], mal: [188, 13, 0] })],
    [C1("Guettez la grille", "Coche verte : elle sera levée à votre passage.", { lieu: "coffre", long: 230, obs: [{ t: "porte", leve: 1, y: 320, per: 3.4, part: .7 }], bon: [188, 0, 0, .2], attend: 1, part: .9, pas: .6 }),
      C1("Restez au centre", "La piste se resserre : gare aux rigoles.", { lieu: "coffre", long: 260, obs: [{ t: "etroit", y0: 300, y1: 350, e: 48 }], bon: [188, 0, 0], mal: [270, 0, 0] })],
    [C1("Passez entre deux", "Les portoirs tournent : lancez dans l'intervalle.", { lieu: "labo", long: 280, obs: ronde(180, 350, 84, 1.3, 2, 12), bon: [188, 0, 0, 2.2], attend: 1, part: .9, pas: .6 }),
      C1("Écartez-vous", "L'aimant allumé attire la boule : visez plus loin.", { lieu: "labo", long: 270, obs: [{ t: "aimant", x: 330, y: 330, R: 230, f: 1500 }], bon: [140, 0, 0], mal: [225, 0, 0] })],
    [C1("Laissez filer le robot", "Il livre sous la pluie : lancez derrière lui.", { lieu: "nuit", long: 230, pente: -42, obs: [{ t: "chariot", y: 325, l: 26, e: 15, amp: 170, v: 1.5 }], bon: [185, 0, 0, .55], attend: 1, part: .8, pas: .6 }),
      C1("Prenez le tremplin", "Dès la manche 4 : sans lui, la boule tombe.", { lieu: "nuit", long: 330, obs: [{ t: "tremplin", x: 180, y: 440, l: 60 }, { t: "pont", y0: 300, y1: 400, l: 0 }], bon: [188, 0, 0], mal: [268, 0, 0] })],
    [C1("Partez à l'opposé", "Le tapis roulant pousse la boule de côté.", { lieu: "cryo", long: 290, obs: [{ t: "tapis", y0: 310, y1: 420, v: 260 }], bon: [125, 0, 0], mal: [222, 0, 0] }),
      C1("La porte, puis le pont", "Coche verte d'abord, milieu du pont ensuite.", { lieu: "cryo", long: 330, obs: [{ t: "porte", y: 440, per: 3.4, part: .75, g: 124 }, { t: "pont", y0: 290, y1: 350, l: 62 }], bon: [188, 0, 0, .3], attend: 1, part: .8 })],
    [C1("Sautez entre les toits", "Tremplin au centre, puis entre les tourelles.", { lieu: "toit", long: 360, obs: [{ t: "tremplin", x: 180, y: 490, l: 60 }, { t: "pont", y0: 360, y1: 450, l: 0 }, ...plots([98, 300], [262, 300])], bon: [188, 0, 0], mal: [272, 0, 0] })],
    [C1("Le pont, puis le saut", "Deux crevasses : restez au centre de bout en bout.", { lieu: "froid", long: 420, obs: [{ t: "pont", y0: 510, y1: 565, l: 62 }, { t: "tremplin", x: 180, y: 450, l: 58 }, { t: "pont", y0: 320, y1: 410, l: 0 }], bon: [188, 0, 0], mal: [268, 0, 0], pas: 1 })],
    [C1("Percez deux manèges", "Attendez que les deux passages s'ouvrent.", { lieu: "labo", long: 420, obs: [...ronde(180, 510, 84, 1, 2, 12), ...ronde(180, 330, 84, -1, 2, 12)], bon: [188, 0, 0, 2.9], attend: 1, part: .8, pas: .9 })],
    [C1("Enfilez deux tunnels", "Les arches sont alignées : tirez droit.", { lieu: "nuit", long: 420, obs: [{ t: "tunnel", y0: 480, y1: 530, x: 180, l: 76 }, { t: "tunnel", y0: 300, y1: 350, x: 180, l: 76 }], bon: [188, 0, 0], mal: [274, 0, 0], pas: 1 })],
  ];
  REGLES.forEach((R, n) => R.forEach((c, i) => { if (c.c) { c.dessin = scene(c.c, n + "-" + i); delete c.c; } }));
  const regles = n => REGLES[n < REGLES.length ? n : DESSINES.length + (n - DESSINES.length) % TOURNEES.length];

  function jouer(el, opt) {
    const n = opt.niveau || 0, p = plan(n), mem = opt.memoire || {}, { cv, ctx, liberer } = monter(el, H);
    cv.setAttribute("aria-label", "Bowling des flacons, niveau " + (n + 1) + ", " + p.titre + ", piste de " + p.long + " mètres. " + p.objectif + ". Comptage du bowling : un spare vaut 10 plus le lancer suivant, un strike 10 plus les deux suivants. Touchez la piste ou tapez Espace pour fixer la position, puis l'angle. Flèches gauche et droite ou boutons du bas : effet.");
    const calme = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logo = new Image(); logo.src = ICI + "../../img/menu-pharmacogames.webp";
    const L = LIEUX[p.lieu], fondu = document.createElement("canvas"), pente = p.pente ? Math.sign(p.pente) * .13 : 0, LOIN = p.depart + (p.pente ? 68 : 50) - H, PRES = Math.min(0, LOIN);   // LOIN, PRES : reculs de la caméra pendant la visée, et devant le lot
    const feuille = Array.from({ length: opt.manche || 0 }, () => [0, 0]), debout = PLACES.map(() => true);
    let phase = opt.fiche ? "fiche" : "position", manche = opt.manche || 0, t = Math.random() * 6, reste = p.temps, horsTemps = false;
    let posX = 180, angle = 0, effet = 0, sim = null, horloge = 0, score = 0, visees = 0, clos = false, ficheT = 0, minuterie = 0, reliquat = 0, garde = 0, geste = false;   // garde : temps mort après un toucher, contre les doubles appuis
    let fx = null, fxT = 0, fxMot = "", confettis = [], annonce = "", annonceT = 0, apres = null, secousse = 0, t0 = 0, zoom = 1, arrivee = 9, nTir = 0, recul = LOIN, lent = 0, leger = false;   // t0 : horloge du décor ; leger : appareil lent, caméra par plans fixes
    const eclats = [], flaques = [], lueurs = [], poussieres = [], sillage = [], choc = {}, menage = { t: 9, debris: [] };
    const st = { strikes: 0, spares: 0, flacons: 0, partie: 0, serie: 0 };
    let filee = mem.filee || 0;                                               // strikes d'affilée, gardés d'un niveau à l'autre
    const obs = () => p.manches[Math.min(manche, MANCHES - 1)], tirDe = () => (feuille[manche] || []).length + 1;

    /* ----- la scène ----- */   // opt.manche : manche de départ, pour les bancs seulement
    let fondOk = 0, camOk = null, camVu = recul; const pans = { L: [], d: 1, ciel: L.ciel };
    // Le décor est peint dans un canevas hors page, et repeint quand la caméra bouge, quand il change de taille ou s'il revient vide (mémoire purgée).
    // Pendant un travelling il passe par une toile plus légère : le mouvement cache la différence, et l'image reste fluide sur un téléphone.
    const vite = document.createElement("canvas"); let toile = fondu;
    function peindre(c, k) {
      camOk = cam; g = c; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = L.sol[0]; c.fillRect(0, 0, W, H); COURS.sens = pente < 0 ? -1 : 1; dev = pente; pansMur = pans; iMur = 0; L.fond(); pansMur = null; piste(L); dev = 0;
      g.fillStyle = haut(HAUT, HAUT + 36, "rgba(12,4,40,.35)", "rgba(12,4,40,0)"); g.fillRect(0, HAUT, W, 60); const v = g.createRadialGradient(180, 360, 190, 180, 360, 400); v.addColorStop(0, "rgba(12,4,40,0)"); v.addColorStop(1, "rgba(12,4,40,.42)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    function decor() {
      if (fondu.width !== cv.width || fondu.height !== cv.height) { fondu.width = cv.width; fondu.height = cv.height; vite.width = Math.round(cv.width * .5); vite.height = Math.round(cv.height * .5); fondOk = 0; pans.L = []; pans.d = Math.min(1.5, cv.width / W * .62); }
      const c = fondu.getContext("2d"), roule = !calme && !leger && Math.abs(recul - camVu) > .3; camVu = recul;
      if (roule) { peindre(vite.getContext("2d"), vite.width / W); toile = vite; fondOk = 0; }
      else {
        if (fondOk && fondOk < t0 - 2) { try { fondOk = c.getImageData(2, fondu.height - 2, 1, 1).data[3] ? t0 : 0; } catch (e) { fondOk = t0; } if (!fondOk) pans.L = []; }
        if (!fondOk || Math.abs(cam - camOk) > .3) { fondOk = t0 || .01; peindre(c, cv.width / W); } toile = fondu;
      }
      g = ctx; ctx.fillStyle = L.sol[1]; ctx.fillRect(0, 0, W, H); ctx.drawImage(toile, 0, 0, W, H);
    }
    const E = { p, L, calme, logo, choc, t0: 0, phase }, { ombre, fosse, unFlacon, heurt, auPlat, DEBOUT, boule, viser } = atelier(E);
    // Entre deux lancers : une barre pousse les flacons couchés dans la fosse, puis le lot suivant descend. Le joueur vise déjà.
    function balai() { const u = (menage.t - .1) / .6, y = 250 - Math.max(0, Math.min(1, u)) * 200, z = menage.t < .1 ? 60 * (1 - menage.t / .1) : u > 1 ? 60 * (u - 1) * 4 : 0; if (z > 70) return; ombre(GAUCHE + 8, y, 5, .2, [252, 0]); boite(GAUCHE + 3, DROITE - 3, y - 4, y + 4, 3 + z, 24 + z, "#6E5BB5"); boite(GAUCHE + 3, DROITE - 3, y - 4, y + 5, z, 6 + z, "#2A1D5E"); for (let k = 0; k < 9; k++) face(k % 2 ? Y : N, [GAUCHE + 12 + k * 28, y + 4.5, 11 + z], [GAUCHE + 28 + k * 28, y + 4.5, 11 + z], [GAUCHE + 36 + k * 28, y + 4.5, 19 + z], [GAUCHE + 20 + k * 28, y + 4.5, 19 + z]); }

    function briser() { vib("coup"); if (!calme) secousse = .14; }
    // Au sol : le verre ne casse que sur un choc franc de la boule ; sinon le flacon rebondit et roule.
    function auSol(q, i) {
      const c = COUL[i % COUL.length], x = q.x + Math.cos(q.cap) * 18, y = q.y + Math.sin(q.cap) * 18;
      if (q.casse) flaques.push({ x: q.x + Math.cos(q.cap) * 12, y: q.y + Math.sin(q.cap) * 12, r: 9 + (i % 3) * 2, c, t: 0 });
      if (calme || !q.casse) return;
      for (let k = 0; k < 7; k++) { const a = Math.random() * 6.3, v = 25 + Math.random() * 85; eclats.push({ x, y, h: 4, vx: q.vx * .4 + Math.cos(a) * v, vy: q.vy * .4 + Math.sin(a) * v, vh: 60 + Math.random() * 90, t: 0, vie: .5 + Math.random() * .4, c: k % 3 ? "rgba(235,248,255,.9)" : c, l: 1.6 + Math.random() * 2.2, rot: Math.random() * 6, goutte: k % 3 === 0 }); }
    }
    function lancerFx(genre, mot) {
      fx = genre; fxT = 0; fxMot = mot; confettis = []; annonceT = 0; if (genre !== "zero") lueurs.push({ x: 180, y: 160, t: 0, c: L.feu, r: genre === "strike" ? 330 : 210 });
      if (calme || genre === "zero") return;
      const nb = genre === "strike" ? 54 : 24, cols = genre === "strike" ? [Y, O, ROSE, V, C, B] : [Y, C, V];
      for (let i = 0; i < nb; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * (genre === "strike" ? 260 : 170); confettis.push({ x: 180 + (Math.random() - 0.5) * 90, y: 270, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, l: 4 + Math.random() * 5, c: cols[i % cols.length] }); }
    }
    // Le panneau se pose sur le mur du fond : la piste reste visible, on vise déjà le lancer suivant.
    function dessinerFx() {
      if (!fx) return;
      const DU = 1.5, k = fxT / DU, saut = calme ? 1 : 1 + 0.5 * Math.max(0, 1 - fxT / 0.16), fondu = Math.max(0, Math.min(1, (DU - fxT) / 0.3));
      for (const c of confettis) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.l / 2, -c.l / 3, c.l, c.l * 0.66); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = fondu; ctx.translate(180, 116);
      if (fx === "zero") {
        ctx.rotate(-0.07); ctx.scale(saut, saut);
        ctx.fillStyle = "rgba(255,251,242,.95)"; ctx.beginPath(); ctx.roundRect(-118, -33, 236, 66, 10); ctx.fill();
        ctx.strokeStyle = O; ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-112, -27, 224, 54, 7); ctx.stroke();
        texte(ctx, "LOT INTACT", 0, -8, 23, O); texte(ctx, fxMot, 0, 14, 12.5, N);
      } else {
        ctx.scale(saut, saut);
        ctx.fillStyle = fx === "strike" ? "rgba(236,119,57,.96)" : "rgba(38,7,109,.94)"; ctx.beginPath(); ctx.roundRect(-118, -36, 236, 72, 18); ctx.fill();
        ctx.strokeStyle = Y; ctx.lineWidth = 3; ctx.stroke();
        texte(ctx, fx === "strike" ? "STRIKE !" : "SPARE !", 0, -9, fx === "strike" ? 31 : 27, fx === "strike" ? N : Y); texte(ctx, fxMot, 0, 17, 12.5, fx === "strike" ? N : C);
      }
      ctx.restore();
    }
    // La feuille de marque : dix cases (les lancers, puis le cumul), une ligne d'état, et la jauge des points avec le trait de l'objectif.
    function bandeau() {
      const h = 40, lc = 34, x0 = 5, cases = cumul(feuille), pts = total(feuille);
      ctx.fillStyle = N; ctx.fillRect(0, 0, W, HAUT);
      for (let i = 0; i < MANCHES; i++) {
        const der = i === MANCHES - 1, x = x0 + i * lc, l = der ? W - x0 - x : lc, actif = i === manche && phase !== "fin";
        ctx.fillStyle = actif ? "rgba(236,213,103,.24)" : "rgba(255,251,242,.08)"; ctx.beginPath(); ctx.roundRect(x + 1.5, 3, l - 3, h - 5, 4); ctx.fill();
        if (actif) { ctx.strokeStyle = Y; ctx.lineWidth = 1.5; ctx.stroke(); }
        const m = marques(feuille[i], der), pas = der ? 13 : 12, x1 = x + l / 2 - pas * ((der ? 3 : 2) - 1) / 2;
        m.forEach((v, k) => texte(ctx, v, x1 + (!der && v === "X" ? pas / 2 : k * pas), 13, 12, v === "X" || v === "/" ? O : C));
        if (cases[i]) texte(ctx, cases[i].cumul, x + l / 2, 28, 12, cases[i].attente ? "rgba(236,213,103,.55)" : Y);
      }
      texte(ctx, "Manche " + Math.min(MANCHES, manche + 1) + "/" + MANCHES, 8, h + 10, 12, C, "left"); texte(ctx, "total " + pts + " / " + p.but, 186, h + 10, 13, pts >= p.but ? "#7BE0B0" : Y);
      texte(ctx, "visée " + Math.max(0, Math.ceil(reste)) + " s", W - 8, h + 10, 12, reste <= 20 ? O : C, "right");
      ctx.fillStyle = "rgba(255,251,242,.2)"; ctx.fillRect(0, HAUT - 6, W, 6); ctx.fillStyle = pts >= p.but ? G : Y; ctx.fillRect(0, HAUT - 6, W * Math.min(1, pts / 300), 6); ctx.fillStyle = C; ctx.fillRect(W * p.but / 300 - 1, HAUT - 9, 2.4, 9);
    }
    function fiche() {
      ctx.fillStyle = "rgba(38,7,109,.94)"; ctx.fillRect(0, HAUT, W, H - HAUT);
      texte(ctx, "Bowling des flacons", 180, 104, 24, Y);
      const F = [["1", "Un toucher fixe la position"], ["2", "Un second fixe l'angle : la boule part"], ["3", "Boutons du bas : l'effet courbe la fin"], ["4", "Dix manches, dix flacons, deux lancers"]];
      F.forEach((r, i) => { const y = 154 + i * 52; ctx.fillStyle = Y; ctx.beginPath(); ctx.arc(46, y, 17, 0, 6.3); ctx.fill(); texte(ctx, r[0], 46, y + 1, 18, N); texte(ctx, r[1], 74, y, 14.5, C, "left"); });
      texte(ctx, "Spare : 10 plus le lancer suivant.", 180, 364, 13, C); texte(ctx, "Strike : 10 plus les deux suivants. Total sur 300.", 180, 384, 13, C);
      texte(ctx, "Obstacles : feu vert sur une porte, lancez maintenant.", 180, 412, 13, C); texte(ctx, "Le chrono ne compte que la visée : prenez votre temps.", 180, 432, 13, C);
      texte(ctx, "Pour marquer plus : enchaînez strikes et spares.", 180, 458, 13, Y);
      if (ficheT > 0.8) { const a = calme ? 1 : 0.65 + 0.35 * Math.sin(t0 * 4); ctx.globalAlpha = a; ctx.fillStyle = Y; ctx.beginPath(); ctx.roundRect(70, 488, 220, 44, 22); ctx.fill(); texte(ctx, "Touchez pour jouer", 180, 511, 16, N); ctx.globalAlpha = 1; }
    }
    function dessiner() {
      const tremble = secousse > 0 && !calme, dt0 = calme ? 1.3 : t0, ts = sim ? sim.ts : horloge, O1 = obs();
      BOUT = p.depart + 44; E.t0 = t0; E.phase = phase; E.feu = phase === "position" || phase === "angle" ? feuDe : null; cadrer(recul); decor(); dev = pente;
      ctx.save(); ctx.translate(180 * (1 - zoom), 285 * (1 - zoom)); ctx.scale(zoom, zoom);
      if (tremble) ctx.translate((Math.random() - 0.5) * 9 * secousse, (Math.random() - 0.5) * 7 * secousse);
      if (zoom > 1.001 || tremble) ctx.drawImage(toile, 0, 0, W, H);
      L.vie(dt0);
      const vu = y => y < H + cam + 60;                                        // ce qui passe derrière la caméra n'est plus dessiné
      O1.forEach((o, i) => { if (vu(o.y0 != null ? o.y0 : o.orb ? o.orb.y - o.orb.R : o.y)) auPlat(o, i, ts); });
      for (const f of flaques) { const q = P(f.x, f.y), k = Math.min(1, (f.t += .016) * 3), r = f.r * q[2] * (.5 + .5 * k); g.globalAlpha = .62; disque(q[0], q[1], r * 1.5, f.c, r * .85); disque(q[0] + r, q[1] + r * .4, r * .7, f.c, r * .36); g.globalAlpha = 1; disque(q[0] - r * .5, q[1] - r * .25, r * .5, "rgba(255,255,255,.45)", r * .13); }
      for (let k = 1; k < sillage.length; k++) { const a = sillage[k - 1], b = sillage[k]; if (a.n !== b.n || !vu(a.y)) continue; const u = Math.max(0, 1 - a.t / (L.givre ? 2.6 : .5)); if (u > 0) filet([a.x, a.y], [b.x, b.y], "rgba(" + L.trace + "," + (L.givre ? .75 : .4) * u + ")", (L.givre ? 5 : 11 * u) * ech(a.y) * (a.p || 1)); }
      // Tout ce qui tient debout, du fond vers le joueur.
      const Z = [], pose = (y, f) => Z.push([y, f]), m = menage.t;
      if (sim) sim.quilles.forEach((q, i) => { if (q.la) pose(q.fosse ? -99 : q.y, () => unFlacon(q, i, 0)); });
      else if (phase !== "fin") PLACES.forEach((q, i) => { const z = arrivee < 9 ? 190 * (1 - pasDe((arrivee - .5 - q.r * .05) / .34)) : m < 1 ? 50 * (pasDe(m / .14) - pasDe((m - .72) / .2)) : 0; if (debout[i] && z < 185) pose(q.y, () => unFlacon({ x: q.x, y: q.y, th: 0, cap: 0, roule: 0 }, i, z)); });
      menage.debris.forEach(q => pose(q.fosse ? -99 : q.y, () => unFlacon(q, q.i, 0)));
      if (m < 1 && !calme) pose(250 - pasDe((m - .1) / .6) * 200, balai);
      O1.forEach((o, i) => { const f = DEBOUT[o.t], y = o.t === "tunnel" ? o.y1 : o.t === "plot" ? posPlot(o, ts).y : o.y; if (!f || !vu(y)) return; pose(y, () => { const a = pince(1 - (y - H - cam + 30) / 80, 0, 1); if (a < 1) g.globalAlpha = a; f(o, i, ts); g.globalAlpha = 1; }); });
      const b = sim ? sim.boule : { x: posX, y: p.depart, tour: 0, h: 0 };
      if (!sim || !b.sortie) pose(b.y < FOND ? -98 : b.y, () => {
        let h = b.rigole ? -9 : b.h || 0; const T = O1.find(o => o.t === "tremplin" && !b.saut && b.y < o.y + 40 && b.y > o.y - 4 && Math.abs(b.x - o.x) < o.l); if (T && !h) h = 16 * (T.y + 40 - b.y) / 40;
        if (b.chute) { const f = Math.min(1, b.chute / .5); g.globalAlpha = 1 - f * f; boule(b, b.x, b.y, -70 * f * f); g.globalAlpha = 1; return; }
        if (b.y < FOND) { const f = FOND - b.y, yb = Math.max(24, b.y); fosse(() => boule(b, b.x, yb, h - f * .5 - f * f / 16)); return; }
        if (h > 2) { ombreSol(b.x, b.y, 13 - h * .08, 7, .3); boule(b, b.x, b.y, h); return; }
        if (L.mir) { const q = P(b.x, b.y, 0); g.globalAlpha = L.mir; disque(q[0], q[1] + 12 * q[2], 12 * q[2], "#FFFFFF", 9 * q[2]); g.globalAlpha = 1; } ombre(b.x, b.y, RB * .8, .6); ombreSol(b.x, b.y + 2, 11, 6, .35); boule(b, b.x, b.y, h);
      });
      Z.sort((a, b) => a[0] - b[0]).forEach(z => z[1]());
      for (const e of poussieres) { const q = P(e.x, e.y, 6 + e.t * 26); g.globalAlpha = Math.max(0, .5 - e.t); disque(q[0], q[1], e.r * (1 + e.t * 2) * q[2], "rgba(" + L.trace + ",.6)", e.r * (.7 + e.t) * q[2]); } g.globalAlpha = 1;
      for (const e of eclats) { const q = P(e.x, e.y, e.h); g.save(); g.translate(q[0], q[1]); g.scale(q[2], q[2]); g.globalAlpha = Math.max(0, 1 - e.t / e.vie); g.rotate(e.rot); g.fillStyle = e.c; g.beginPath(); if (e.goutte) g.arc(0, 0, e.l * .6, 0, 6.3); else { g.moveTo(-e.l, e.l * .5); g.lineTo(0, -e.l); g.lineTo(e.l, e.l * .6); } g.fill(); g.restore(); }
      if (L.voile) { const v = g.createRadialGradient(180, 300, 110, 180, 330, 340); v.addColorStop(0, "rgba(" + L.voile[0] + ",0)"); v.addColorStop(1, "rgba(" + L.voile[0] + "," + L.voile[1] * 1.7 + ")"); g.fillStyle = v; g.fillRect(-20, 0, W + 40, H); if (!sim || !b.sortie) { const q = P(b.x, b.y, 14); halo(q[0], q[1], 78 * q[2], "rgba(" + L.feu + ",.3)"); } }
      // Lumière à la réussite : une seule montée douce par évènement, jamais de clignotement ; rien en mouvement réduit.
      if (!calme) { for (const l of lueurs) { const q = P(l.x, l.y, 18), u = Math.min(1, l.t / .1) * Math.pow(Math.max(0, 1 - l.t / .9), 1.6); halo(q[0], q[1], l.r * (.7 + .5 * l.t), "rgba(" + l.c + "," + (L.jour ? .8 : .85) + ")", u, L.jour); }
        if (fx === "strike") { g.save(); if (!L.jour) g.globalCompositeOperation = "lighter"; const a = (L.jour ? .55 : .3) * Math.min(1, fxT * 6) * Math.max(0, 1 - fxT / 1.5); for (let k = 0; k < 4; k++) { const x = 180 + Math.sin(fxT * 2.6 + k * 1.571) * 120; g.fillStyle = haut(40, 330, "rgba(" + (k % 2 ? L.feu : "255,255,255") + "," + a + ")", "rgba(" + L.feu + ",0)"); g.beginPath(); g.moveTo(60 + k * 80, 34); g.lineTo(x + 38, 330); g.lineTo(x - 38, 330); g.fill(); } g.restore(); } }
      if (phase === "position" || phase === "angle") {
        const T = traceLancer(p, posX, phase === "angle" ? angle : 0, effet, effet && p.depart < 700 || p.pente ? .6 : .38); viser(T);
      }
      ctx.restore();
      if (phase === "position" || phase === "angle") {
        ctx.fillStyle = N; ctx.beginPath(); ctx.roundRect(100, H - 34, 160, 28, 14); ctx.fill();
        texte(ctx, (phase === "position" ? "Fixez la position" : "Fixez l'angle") + " · tir " + tirDe(), 180, H - 20, 12, Y);
        for (const v of [-1, 1]) {
          const x = v < 0 ? 6 : W - 94, on = effet === v;
          bouton(ctx, x, H - 38, v, on);
        }
      }
      bandeau();
      if (phase === "fiche") fiche(); else dessinerFx();
      if (annonceT > 0 && phase !== "fiche" && !fx) { ctx.font = "800 15px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = Math.max(120, ctx.measureText(annonce).width + 32); ctx.fillStyle = "rgba(38,7,109,.9)"; ctx.beginPath(); ctx.roundRect(180 - l / 2, 84, l, 34, 17); ctx.fill(); texte(ctx, annonce, 180, 101.5, 15, Y); }
    }

    /* ----- commandes ----- */
    const enX = u => 180 + Math.sin(u * 2.5 * p.vif) * p.ampX, enAngle = u => Math.sin(u * 3.6 * p.vif) * p.ampA;
    function agir(doigt) {                                                     // doigt : secondes de retard de l'écran à rendre au joueur
      if (clos || garde > 0) return; if (doigt && phase === "position") posX = enX(t - doigt); else if (doigt && phase === "angle") angle = enAngle(t - doigt); if (phase !== "fiche") geste = true;
      if (phase === "fiche") { if (ficheT > 0.8) { phase = "position"; garde = .2; } }
      else if (phase === "position") { phase = "angle"; t = Math.random() * 6; garde = .16; vib("tic"); }       // l'angle part d'un point au hasard : taper en cadence ne vise rien
      else if (phase === "angle") { sim = creerLancer(p, manche, debout, posX, angle, effet, horloge); nTir++; reliquat = 0; phase = "roule"; vib("tic"); }
    }
    // Le feu de la porte i, pour la boule telle qu'elle partirait : place et angle du moment ; recalculé une image sur deux.
    const feux = {}, feuDe = i => { const f = feux[i] = feux[i] || { n: 0 }; if (f.n++ % 2 === 0 || f.m !== manche || f.ph !== phase) { f.m = manche; f.ph = phase; const x = phase === "angle" ? posX : enX(t), a = d => phase === "angle" ? enAngle(t + d) : 0; f.ok = feu(p, Math.min(manche, MANCHES - 1), i, phase === "angle" ? [0, .05, .1].map(d => [x, a(d - RETARD), horloge + d]) : [[x, 0, horloge]], effet); } return f.ok; };
    const choisirEffet = v => { if (!clos && (phase === "position" || phase === "angle")) { effet = effet === v ? 0 : v; vib("tic"); } };
    const surClic = e => {
      e.preventDefault(); try { cv.focus({ preventScroll: true }); } catch (x) {}
      const c = cv.getBoundingClientRect(), x = (e.clientX - c.left) / c.width * W, y = (e.clientY - c.top) / c.height * H;
      if (phase !== "fiche" && y > H - 44 && x < 100) choisirEffet(-1); else if (phase !== "fiche" && y > H - 44 && x > W - 100) choisirEffet(1); else agir(e.pointerType === "touch" ? RETARD : 0);
    };
    const surTouche = e => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) agir(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); choisirEffet(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); choisirEffet(1); }
    };
    cv.addEventListener("pointerdown", surClic); cv.addEventListener("keydown", surTouche);

    function finir() {
      if (clos) return;
      clos = true; phase = "fin"; mem.filee = filee; const pts = total(feuille), reussi = pts >= p.but; st.partie = pts;
      vib(reussi ? "bravo" : "fin");
      const d = [st.strikes && st.strikes + (st.strikes > 1 ? " strikes" : " strike"), st.spares && st.spares + (st.spares > 1 ? " spares" : " spare"), st.flacons + (st.flacons > 1 ? " flacons" : " flacon"), st.flacons && "visée " + Math.round(100 * visees / st.flacons) + " %", horsTemps && "temps de visée épuisé"].filter(Boolean).join(", ");
      minuterie = setTimeout(() => { arret(); liberer(); opt.onFin({ reussi, score, detail: "Total " + pts + " sur 300 pour " + p.but + " demandés : " + d, stats: st }); }, 1100);
    }
    // Après un lancer : second lancer, manche suivante, ou fin. Dixième : un lancer de plus après un spare, deux après un strike.
    function suite() {
      const f = feuille[manche], fini = mancheFinie(f, manche); phase = "position"; t = Math.random() * 6;
      if (horsTemps || fini && manche === MANCHES - 1) return finir();
      if (fini || lotNeuf(f)) { debout.fill(true); flaques.length = 0; if (!calme) arrivee = 0; }
      if (fini) {
        const av = obs(); manche++; const ap = obs(), types = av.map(o => o.t), neuf = ap.find((o, i) => ap.filter((q, j) => q.t === o.t && j <= i).length > types.filter(q => q === o.t).length);
        for (const k in choc) delete choc[k];
        if (neuf) apres = ["Attention : " + (p.lieu === "coffre" && neuf.t === "porte" ? "une seconde grille" : NOMS[neuf.t]), 1.8]; else if (JSON.stringify(av.filter(o => o.t === "plot" && !o.orb)) !== JSON.stringify(ap.filter(o => o.t === "plot" && !o.orb))) apres = ["La piste change", 1.5];   // dit après les points gagnés, jamais à leur place
      }
    }
    const CAUSES = { seringue: "Piqué au vif par la seringue", porte: p.lieu === "coffre" ? "La grille était baissée" : "Le sas s'est refermé", chariot: { transpalette: "Priorité au transpalette", brancard: "Priorité au brancard" }[ENGINS[p.lieu]] || "Priorité au robot livreur", tunnel: "À côté de l'entrée du tunnel", plot: "Renvoyé à l'expéditeur", crevasse: "Tombé de la passerelle", vide: "Il fallait prendre le tremplin", rigole: "Parti dans la rigole" };
    function bilan() {                                                         // le lancer est fini : la feuille, les statistiques, l'annonce
      const Q = sim.quilles, b = sim.boule; let nb = 0; const vu = sim.vise || 0;
      Q.forEach((q, i) => { if (q.la && q.tombee) { debout[i] = false; nb++; q.i = i; } });
      if (!calme && nb) { menage.t = 0; menage.debris = Q.filter(q => q.la && q.tombee && (!q.fosse || (q.chute || 0) < .6)); }
      horloge = sim.ts; st.flacons += nb; sim = null; (feuille[manche] = feuille[manche] || []).push(nb);
      const m = marques(feuille[manche], manche === MANCHES - 1), v = m[m.length - 1];
      if (v === "X") { st.strikes++; filee++; st.serie = Math.max(st.serie, filee); } else if (v === "/") st.spares++; if (v !== "X") filee = 0;
      const av = score, der = manche === MANCHES - 1; visees += vu * nb; score = scorer(p, av, total(feuille), nb, visees); const gain = "+" + (score - av).toLocaleString("fr-FR") + " points";   // ce que gagne la barre de la salle, au point près
      if (opt.onScore) try { opt.onScore(score); } catch (e) {}
      if (v === "X") { lancerFx("strike", gain + (filee > 1 ? ", " + filee + " strikes d'affilée" : der ? "" : ", 2 lancers en prime")); vib("bravo"); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt("strike", { combo: filee }); }
      else if (v === "/") { lancerFx("spare", gain + (der ? "" : ", 1 lancer en prime")); vib("ok"); if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt("spare"); }
      else if (!nb) { lancerFx("zero", CAUSES[b.cause] || "Aucun flacon touché"); vib("rate"); }
      else { annonce = nb + (nb > 1 ? " flacons  " : " flacon  ") + gain; annonceT = 1.1; if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt("gain", { force: .4 + nb / 25 }); }
      suite();
    }
    // Un pas de jeu, à durée fixe : la partie avance au même rythme sur un appareil lent.
    function avancer(dt) {
      t += dt; t0 += dt; garde -= dt; annonceT -= dt; if (apres && annonceT <= 0 && !fx) { [annonce, annonceT] = apres; apres = null; } secousse -= dt; arrivee = arrivee < 1.2 ? arrivee + dt : 9;
      for (const e of eclats) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.h += e.vh * dt; e.vh -= 420 * dt; if (e.h < 0) { e.h = 0; e.vh *= -.35; e.vx *= .5; e.vy *= .5; } e.rot += dt * 7; }
      for (const e of poussieres) e.t += dt; for (const e of lueurs) e.t += dt; for (const e of sillage) e.t += dt;
      for (const [T, d] of [[eclats, 0], [poussieres, .5], [lueurs, .9], [sillage, 2.6]]) for (let k = T.length - 1; k >= 0; k--) if (T[k].t > (d || T[k].vie)) T.splice(k, 1);
      for (const k in choc) { const c = choc[k]; c.k = Math.max(0, c.k - dt * 1.7); if (!calme) c.a += c.w * dt; c.w *= 1 - 1.4 * dt; }
      if (menage.t < 1) {                                                      // le balai pousse ce qui est couché, la fosse l'avale
        menage.t += dt; const yb = 244 - pasDe((menage.t - .1) / .6) * 200;
        for (const q of menage.debris) { const l = 30 * Math.sin(q.cap), bas = Math.max(q.y, q.y + l); if (!q.fosse && menage.t > .1 && bas > yb - 5) { q.y -= bas - yb + 5; q.roule -= (bas - yb + 5) / RC; } if (q.y + l / 2 < FOND) q.fosse = true; if (q.fosse) q.chute = (q.chute || 0) + dt; }
        if (menage.t >= 1) menage.debris = [];
      }
      if (fx) { fxT += dt; if (fxT > 1.5) { fx = null; confettis = []; } for (const c of confettis) { c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; } }
      if (phase === "fiche") ficheT += dt;
      if (phase === "position" || phase === "angle") {
        horloge += dt; if (geste) reste -= dt;                                 // le chrono ne court que pendant la visée, après le premier toucher
        if (reste <= 0) { reste = 0; horsTemps = true; annonce = "Temps de visée épuisé"; annonceT = 1.2; return finir(); }
        if (phase === "position") posX = enX(t); else angle = enAngle(t);
      } else if (phase === "fiche") horloge += dt;
      else if (phase === "roule") {
        reliquat += dt; while (reliquat >= 1 / 240 && !sim.fini) { reliquat -= 1 / 240; pasLancer(sim, 1 / 240); }
        const Q = sim.quilles, b = sim.boule;
        for (const e of sim.ev) { if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(e.quoi, { force: Math.min(1, (e.v || 200) / 420), cote: (e.x || 180) / 180 - 1 });
          if (e.quoi === "flacon") { const q = Q[e.i]; q.casse = e.fort && e.v > 255; briser(); }
          else if (e.quoi === "sol") auSol(Q[e.i], e.i);
          else if (e.quoi === "plot") { const c = heurt(e.o); c.k = Math.min(1, .35 + (e.v || 200) / 420); c.w = (e.sens || 1) * (3 + (e.v || 200) / 60); vib("coup"); if (!calme) secousse = .12; }
          else if (e.quoi === "pose") { vib("coup"); if (!calme) { secousse = .16; for (let k = 0; k < 8; k++) poussieres.push({ x: e.x + (Math.random() - .5) * 40, y: e.y + (Math.random() - .5) * 12, t: 0, r: 7 }); } }
          else if (e.quoi === "chute") vib("boum");
          else if (e.quoi === "seringue" || e.quoi === "porte" || e.quoi === "chariot" || e.quoi === "tunnel") {
            const c = heurt(e.o); c.k = 1; vib("coup"); if (calme) continue; secousse = .2; lueurs.push({ x: e.x, y: e.y, t: 0, c: e.quoi === "seringue" ? "140,220,255" : "255,170,110", r: 90 });
            for (let k = 0; k < 9; k++) eclats.push({ x: e.x, y: e.y - 14, h: 17, vx: (Math.random() - .5) * 180, vy: 20 + Math.random() * 60, vh: 40 + Math.random() * 90, t: 0, vie: .7, c: e.quoi === "seringue" ? "#58B6E6" : "#FFD98A", l: 2.6, rot: 0, goutte: true });
          }
          else if (e.quoi === "aide" && !calme) for (let k = 0; k < 8; k++) poussieres.push({ x: b.x + (Math.random() - .5) * 34, y: b.y + 14 + Math.random() * 12, t: 0, r: 7 });   // le souffle de la piste relance une boule qui se traîne
        }
        sim.ev.length = 0; Q.forEach(q => { if (q.fosse) q.chute = (q.chute || 0) + dt; });
        if (!b.sortie && !b.rigole && !b.chute && b.h < 2 && b.y > FOND && !calme) sillage.push({ x: b.x, y: b.y, t: 0, n: nTir * 20 });
        if (L.givre && !calme) Q.forEach((q, i) => { if (q.tombee && !q.fosse && Math.hypot(q.vx, q.vy) > 40 && sillage.length < 260) sillage.push({ x: q.x, y: q.y, t: 0, n: nTir * 20 + 1 + i, p: .6 }); });
        if (sim.fini) bilan();
      }
      // La caméra suit la boule, puis revient derrière le joueur. Mouvement réduit ou appareil lent : des plans fixes, sans travelling.
      const suivre = phase === "roule" && sim, cible = suivre ? pince(sim.boule.y + 170 - H, PRES, LOIN) : LOIN;
      if (calme || leger) recul = suivre ? pince(Math.ceil(cible / 280) * 280, PRES, LOIN) : LOIN; else { recul += (cible - recul) * Math.min(1, dt * (suivre ? 9 : 7)); if (Math.abs(cible - recul) < .4) recul = cible; }
      const vise = suivre && sim.boule.y < 440 && !calme ? 1.15 : 1; zoom += (vise - zoom) * Math.min(1, dt * (vise > 1 ? 3.2 : 6));
    }
    let avant = performance.now();
    const arret = boucle(() => {
      const m = performance.now(), reel = Math.min(.25, Math.max(0, (m - avant) / 1000)); avant = m;
      lent = reel > .026 ? lent + reel : Math.max(0, lent - .2 * reel); if (lent > 2) leger = true;      // sous 40 images par seconde pendant 2 s en tout : la caméra passe aux plans fixes
      for (let r = reel; r > 1e-4 && !(clos && phase !== "fin"); r -= 1 / 60) avancer(Math.min(r, 1 / 60));
      dessiner();
    });
    try { cv.focus({ preventScroll: true }); } catch (x) {}
    return () => { clos = true; clearTimeout(minuterie); arret(); liberer(); cv.removeEventListener("pointerdown", surClic); cv.removeEventListener("keydown", surTouche); };
  }

  PharmacoArcadeNiveaux.bowling = {
    stats: [{ cle: "strikes", nom: "Strikes" }, { cle: "spares", nom: "Spares" }, { cle: "flacons", nom: "Flacons renversés" }, { cle: "partie", nom: "Meilleure partie sur 300", max: 1 }, { cle: "serie", nom: "Strikes d'affilée", max: 1 }],
    niveau: n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; },
    regles, jouer,
    _coeur: coeur,
  };
})();
